import {
  createAmmoraDeploymentSource,
  giwaSepoliaAtomicLaunchDeployment,
  giwaSepoliaAtomicLaunchTargets,
  giwaSepoliaAutoRouteDeployment,
} from "@ammora-protocol/sdk";
import type { Address, Hex } from "viem";

/**
 * The reviewed GIWA Sepolia generation this app targets.
 *
 * Ammora's default path on GIWA is the V4 `auto-route` generation. On that
 * generation the ALC launch curve is served by `AmmoraV4LaunchCurveClient`, and
 * Config registration plus token creation are planned by the portable lifecycle
 * planners with the built-in atomic launch deployment.
 */
export const AMMORA = giwaSepoliaAutoRouteDeployment;
export const ATOMIC_DEPLOYMENT = giwaSepoliaAtomicLaunchDeployment;
export const ATOMIC_TARGETS = giwaSepoliaAtomicLaunchTargets;

/** Explicit deployment source: no client may fall back to another chain's catalog. */
export const CLIENT_OPTIONS = {
  deploymentSource: createAmmoraDeploymentSource([AMMORA]),
};

export const SDK_VERSION = "0.3.9";
export const SDK_MATH_VERSION = "0.3.0";

export const WETH = AMMORA.contracts.tokens.wrappedNative;
export const WETH_DECIMALS = 18;

export const CONFIG_REGISTRY: Address = AMMORA.contracts.launch.configRegistry;
export const LAUNCH_FACTORY: Address = AMMORA.contracts.launch.factory;
export const FEE_POLICY: Address = AMMORA.contracts.launch.feePolicy;
export const FEE_SHARING_FACTORY: Address = AMMORA.contracts.feeSharing.factory;
export const GRADUATION_ADAPTER: Address = AMMORA.contracts.launch.graduationAdapter;
export const FIRST_BUY_EXECUTOR: Address = ATOMIC_TARGETS.firstBuyExecutor ?? AMMORA.contracts.launch.firstBuyExecutor;
export const TOKEN_POLICY_REGISTRY: Address = AMMORA.contracts.policy.tokenPolicyRegistry;

/**
 * The quarantined legacy Config. Ammora's graduation-readiness notice blocks
 * chain 91342 / this registry / Config 6 / this hash for new launches even if it is
 * enabled: its full curve can sell the whole inventory and fail migration.
 * We verified on-chain that configId 6 is currently disabled and carries this hash.
 */
export const BLOCKED_CONFIG = {
  chainId: 91342,
  registry: CONFIG_REGISTRY,
  configId: 6n,
  configHash: "0x6048908774397e0691bb0e19f72dabb790eb0d892d6081d3622b39e7f738e667" as Hex,
  note: "blocked-for-new-launches",
} as const;

export type TemplateId = 10n | 4n | 2n;

export type ConfigTemplate = {
  id: TemplateId;
  titleKey: "template.testObservation" | "template.smallTest" | "template.largeTest";
  creatorShareBps: number;
  quoteThreshold: string;
};

/**
 * On-chain Config templates used as the immutable fee/LP policy source. The app
 * derives a NEW Config from one of them (supply, curve, threshold, recipients and
 * the Creator/Partner split are re-authored) and never points launches at a
 * template Config itself.
 */
export const CONFIG_TEMPLATES: readonly ConfigTemplate[] = [
  { id: 10n, titleKey: "template.testObservation", creatorShareBps: 8000, quoteThreshold: "0.0005 WETH" },
  { id: 4n, titleKey: "template.smallTest", creatorShareBps: 8000, quoteThreshold: "0.0005 WETH" },
  { id: 2n, titleKey: "template.largeTest", creatorShareBps: 8000, quoteThreshold: "1,000,000 WETH" },
];

export const CONTRACTS = [
  { role: "launch.factory", address: LAUNCH_FACTORY },
  { role: "launch.configRegistry", address: CONFIG_REGISTRY },
  { role: "launch.feePolicy", address: FEE_POLICY },
  { role: "launch.graduationAdapter", address: GRADUATION_ADAPTER },
  { role: "launch.firstBuyExecutor", address: FIRST_BUY_EXECUTOR },
  { role: "feeSharing.factory (AFS)", address: FEE_SHARING_FACTORY },
  { role: "policy.tokenPolicyRegistry", address: TOKEN_POLICY_REGISTRY },
  { role: "tokens.wrappedNative (WETH)", address: WETH },
] as const;

export const DEPLOYMENT_META = {
  slot: AMMORA.slot,
  environment: AMMORA.environment,
  sourceCommit: AMMORA.sourceCommit,
  startBlock: AMMORA.startBlock,
  chainName: AMMORA.chain.name,
  explorer: AMMORA.chain.blockExplorerUrl,
} as const;

export const ZERO_ADDRESS: Address = "0x0000000000000000000000000000000000000000";
