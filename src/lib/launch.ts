import {
  AmmoraV4MigrationMode,
  assertAmmoraV4Config,
  buildSingleSegmentCurve,
  concentratedDepositQuote,
  previewAmmoraGraduatedFeeDistribution,
  previewAmmoraLaunchFeeDistribution,
} from "@ammora-protocol/sdk";
import type { AmmoraV4Config, AmmoraV4ConfigSnapshot, AmmoraV4Segment } from "@ammora-protocol/sdk";
import type { Address } from "viem";

export type DeriveOptions = {
  saleSupplyRaw: bigint;
  quoteThresholdRaw: bigint;
  creatorShareOfNonProtocolBps: number;
  partnerRecipient: Address;
  leftoverReceiver: Address;
};

export type LaunchEconomics = {
  saleAllocationRaw: bigint;
  grossMigrationBaseRaw: bigint;
  grossMigrationQuoteRaw: bigint;
  migrationQuoteFeeRaw: bigint;
  quoteSurplusToProtocolRaw: bigint;
  lockedBaseRaw: bigint;
  totalSupplyRaw: bigint;
};

export type DerivedLaunch = {
  config: AmmoraV4Config;
  curve: AmmoraV4Segment[];
  economics: LaunchEconomics;
};

/**
 * Derives a complete, registry-valid V4 Config from an on-chain template.
 *
 * A launch Config has dozens of coupled fields. Following Ammora's own launchpad
 * example, the app exposes a small policy editor (supply, graduation target,
 * split, recipients) and derives the remaining coordinates from a reviewed
 * template instead of letting a user type contract numbers. The curve is rebuilt
 * from the template start price, the chosen sale supply and the graduation
 * target, then the destination liquidity is recomputed from post-fee quote so the
 * migration budget stays reconciled with the curve.
 */
export function deriveConfig(
  template: Pick<AmmoraV4ConfigSnapshot, "config">,
  options: DeriveOptions,
): DerivedLaunch {
  const { saleSupplyRaw, quoteThresholdRaw } = options;
  if (saleSupplyRaw <= 0n || quoteThresholdRaw <= 0n) {
    throw new RangeError("Sale supply and graduation target must be positive.");
  }
  if (template.config.migrationMode !== AmmoraV4MigrationMode.Concentrated) {
    throw new RangeError(
      "This template graduates with a compounding pool; pick a concentrated template instead of rewriting its reserves.",
    );
  }

  const baseDecimals = template.config.tokenDecimals;
  const quoteDecimals = 18;

  const curve = buildSingleSegmentCurve(
    template.config.startSqrtPrice,
    saleSupplyRaw,
    quoteThresholdRaw,
  ) as AmmoraV4Segment[];
  const segment = curve[0];
  if (!segment) throw new Error("Single-segment curve construction returned no segment.");

  const range = {
    sqrtPriceX64: segment.upperSqrtPrice,
    sqrtMinPriceX64: segment.lowerSqrtPrice,
    sqrtMaxPriceX64: segment.upperSqrtPrice * 2n,
  };
  const quoteFee = (quoteThresholdRaw * BigInt(template.config.migrationQuoteFeeBps)) / 10_000n;
  const quoteAfterFee = quoteThresholdRaw - quoteFee;
  // Fund the destination from post-fee quote, then derive the coupled base amount.
  const destination = concentratedDepositQuote(range, { quoteAmount: quoteAfterFee });

  const vesting = template.config.lockedBaseVesting;
  const lockedBase =
    vesting.cliffUnlockAmount + vesting.amountPerPeriod * BigInt(vesting.numberOfPeriods);
  if (lockedBase > 0n && template.config.lockedBaseVesting.numberOfPeriods === 0) {
    throw new RangeError("Template locked-base vesting is malformed.");
  }

  const config: AmmoraV4Config = {
    ...template.config,
    // Re-authored per launch. The template's immutable fee/LP policy is inherited.
    partnerRecipient: options.partnerRecipient,
    leftoverReceiver: options.leftoverReceiver,
    liquidityDistribution: {
      ...template.config.liquidityDistribution,
      partner: options.partnerRecipient,
    },
    creatorShareOfNonProtocolBps: options.creatorShareOfNonProtocolBps,
    totalSupply: saleSupplyRaw + destination.baseAmount + lockedBase,
    migrationQuoteThreshold: quoteThresholdRaw,
    migrationBaseThreshold: destination.baseAmount,
    postMigrationSqrtMinPrice: range.sqrtMinPriceX64,
    postMigrationSqrtMaxPrice: range.sqrtMaxPriceX64,
    postMigrationLiquidity: destination.liquidity,
    tokenDecimals: baseDecimals,
  };

  // Throws on any fee, recipient, vesting, curve or migration policy violation.
  assertAmmoraV4Config(config, curve);

  return {
    config,
    curve,
    economics: {
      saleAllocationRaw: saleSupplyRaw,
      grossMigrationBaseRaw: destination.baseAmount,
      grossMigrationQuoteRaw: destination.quoteAmount,
      migrationQuoteFeeRaw: quoteFee,
      quoteSurplusToProtocolRaw: quoteAfterFee - destination.quoteAmount,
      lockedBaseRaw: lockedBase,
      totalSupplyRaw: config.totalSupply,
    },
  };
}

export type LaunchPreset = {
  id: "starter" | "standard";
  saleTokens: string;
  targetWeth: string;
};

/** Presets validated against the SDK builder and the GIWA planner. */
export const LAUNCH_PRESETS: readonly LaunchPreset[] = [
  { id: "starter", saleTokens: "1000000", targetWeth: "0.01" },
  { id: "standard", saleTokens: "2000000", targetWeth: "0.04" },
];

export type FeeSplit = {
  totalFee: bigint;
  protocolFee: bigint;
  creatorFee: bigint;
  partnerFee: bigint;
  referralFee: bigint;
};

/** Pre-graduation trading-fee split for a 1 WETH fee sample (SDK integer math). */
export function feeSplit(totalFee: bigint, creatorShareOfNonProtocolBps: number, hasReferral = false): FeeSplit {
  const preview = previewAmmoraLaunchFeeDistribution(totalFee, creatorShareOfNonProtocolBps, hasReferral);
  return {
    totalFee: preview.totalFee,
    protocolFee: preview.protocolFeeGross,
    creatorFee: preview.creatorFee,
    partnerFee: preview.partnerFee,
    referralFee: preview.referralFee,
  };
}

/** Post-graduation fees stay with the LP position created at migration. */
export function graduatedSplit(totalFee: bigint, compoundingBps = 0) {
  return previewAmmoraGraduatedFeeDistribution(totalFee, compoundingBps, false);
}
