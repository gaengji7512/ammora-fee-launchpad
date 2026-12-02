"use client";

import { useCallback, useEffect, useState } from "react";
import { AmmoraV4LaunchCurveClient, planERC20Approvals } from "@ammora-protocol/sdk";
import type { AmmoraV4LaunchCurveState } from "@ammora-protocol/sdk";
import { erc20Abi, getAddress, isAddress, type Address } from "viem";
import { useI18n } from "@/lib/i18n";
import { useWallet } from "@/lib/wallet";
import { useAppState } from "@/lib/app-state";
import { FEE_POLICY, LAUNCH_FACTORY, WETH } from "@/lib/ammora";
import { FINALITY_CONFIRMATIONS, explorerTx, publicClient } from "@/lib/chain";
import { deadlineFromNow, errorMessage, formatAmount, formatBps, formatPrice, humanPrice, parseDecimalToRaw, shortHash } from "@/lib/format";
import { AddressLink, Banner, Kpi, Pill, SectionTitle, Segmented, Spinner } from "@/components/ui";

type Side = "buy" | "sell";

type QuoteShape = {
  fee: bigint;
  amountIn: bigint;
  amountOut: bigint;
  amountLeft: bigint;
  nextSqrtPrice: bigint;
};

export function TradePanel() {
  const { t } = useI18n();
  const { address, sendPlan } = useWallet();
  const { launch, publishPreflight } = useAppState();

  const [curveInput, setCurveInput] = useState(launch?.curve ?? "");
  const [side, setSide] = useState<Side>("buy");
  const [amount, setAmount] = useState("0.001");
  const [slippage, setSlippage] = useState("100");
  const [state, setState] = useState<AmmoraV4LaunchCurveState | null>(null);
  const [progress, setProgress] = useState<{ progressBps: number; ready: boolean; migrated: boolean } | null>(null);
  const [baseDecimals, setBaseDecimals] = useState(launch ? 9 : 9);
  const [symbol, setSymbol] = useState(launch?.symbol ?? "");
  const [quote, setQuote] = useState<QuoteShape | null>(null);
  const [busy, setBusy] = useState<null | "state" | "quote" | "swap">(null);
  const [error, setError] = useState<string | null>(null);
  const [txHash, setTxHash] = useState<string | null>(null);

  useEffect(() => {
    if (launch?.curve) setCurveInput(launch.curve);
  }, [launch?.curve]);

  const curveAddress: Address | null = isAddress(curveInput) ? getAddress(curveInput.toLowerCase()) : null;

  const makeClient = useCallback((curve: Address) => {
    if (!FEE_POLICY) throw new Error("This deployment has no reviewed fee policy address.");
    return new AmmoraV4LaunchCurveClient(publicClient, curve, {
      launchFactory: LAUNCH_FACTORY,
      feePolicy: FEE_POLICY,
    });
  }, []);

  const loadState = useCallback(async () => {
    if (!curveAddress) {
      setError(t("trade.needCurve"));
      return;
    }
    setBusy("state");
    setError(null);
    setQuote(null);
    try {
      const client = makeClient(curveAddress);
      const next = await client.getState();
      setState(next);
      const head = await publicClient.getBlockNumber();
      const migration = await client.getMigrationProgressAtBlock(head - FINALITY_CONFIRMATIONS);
      setProgress({ progressBps: migration.progressBps, ready: migration.ready, migrated: migration.migrated });
      try {
        const decimals = await publicClient.readContract({
          address: next.baseToken,
          abi: erc20Abi,
          functionName: "decimals",
        });
        setBaseDecimals(Number(decimals));
      } catch {
        setBaseDecimals(9);
      }
      try {
        const tokenSymbol = await publicClient.readContract({
          address: next.baseToken,
          abi: erc20Abi,
          functionName: "symbol",
        });
        setSymbol(String(tokenSymbol));
      } catch {
        setSymbol("");
      }
    } catch (caught) {
      setState(null);
      setProgress(null);
      setError(errorMessage(caught));
    } finally {
      setBusy(null);
    }
  }, [curveAddress, makeClient, t]);

  useEffect(() => {
    if (launch?.curve) {
      void loadState();
    }
    // Only on the first mount of a launched curve; manual loads use the button.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const inputDecimals = side === "buy" ? 18 : baseDecimals;

  const runQuote = async () => {
    if (!curveAddress) {
      setError(t("trade.needCurve"));
      return;
    }
    const amountRaw = parseDecimalToRaw(amount, inputDecimals);
    if (!amountRaw || amountRaw <= 0n) {
      setError(t("launch.invalidTarget"));
      return;
    }
    setBusy("quote");
    setError(null);
    try {
      const client = makeClient(curveAddress);
      const result = await client.quoteExactInput(amountRaw, side === "sell");
      setQuote({
        fee: result.fee,
        amountIn: result.amountIn,
        amountOut: result.amountOut,
        amountLeft: result.amountLeft,
        nextSqrtPrice: result.nextSqrtPrice,
      });
    } catch (caught) {
      setQuote(null);
      setError(errorMessage(caught));
    } finally {
      setBusy(null);
    }
  };

  const execute = async () => {
    if (!curveAddress || !address) {
      setError(t("launch.needWallet"));
      return;
    }
    const amountRaw = parseDecimalToRaw(amount, inputDecimals);
    const slippageBps = Number(slippage);
    if (!amountRaw || amountRaw <= 0n) {
      setError(t("launch.invalidTarget"));
      return;
    }
    if (!Number.isInteger(slippageBps) || slippageBps < 0 || slippageBps > 5000) {
      setError("Slippage must be between 0 and 5000 bps.");
      return;
    }
    setBusy("swap");
    setError(null);
    setTxHash(null);
    try {
      const client = makeClient(curveAddress);
      const parameters = {
        includedAmountIn: amountRaw,
        baseForQuote: side === "sell",
        allowPartialFill: false,
        slippageBps,
        recipient: address,
        deadline: deadlineFromNow(900),
      } as const;
      let plan = await client.planSwapExactInput(parameters);
      publishPreflight({
        id: `swap-${Date.now()}`,
        kind: "swap",
        title: `ALC · ${side === "buy" ? "Buy" : "Sell"}`,
        plan,
        extra: { quote: plan.quote, side, curve: curveAddress },
      });

      const approvals = await planERC20Approvals(publicClient, address, plan.approvalRequirements);
      let approved = false;
      for (const approval of approvals) {
        for (const transaction of approval.transactions) {
          await sendPlan(transaction);
          approved = true;
        }
      }
      if (approved) {
        // Re-plan after the allowance changed: the quote and constraints must be fresh.
        plan = await client.planSwapExactInput(parameters);
      }
      const { hash } = await sendPlan(plan.transaction);
      setTxHash(hash);
      await loadState();
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setBusy(null);
    }
  };

  const statusLabel = (value: number) =>
    value === 0
      ? t("trade.status0")
      : value === 1
        ? t("trade.status1")
        : value === 2
          ? t("trade.status2")
          : t("trade.status3");

  const tradeable = state ? state.status === 0 || state.status === 1 : false;
  const spotPrice = state ? humanPrice(state.sqrtPrice, baseDecimals, 18) : null;
  const minimumOut = quote
    ? (quote.amountOut * BigInt(10_000 - Number(slippage || 0))) / 10_000n
    : null;

  return (
    <div className="space-y-5">
      <SectionTitle eyebrow="ALC curve" title={t("trade.title")} subtitle={t("trade.subtitle")} />

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <section className="card p-4 sm:p-5">
          <label className="label" htmlFor="curve">
            {t("trade.curve")}
          </label>
          <div className="flex gap-2">
            <input
              id="curve"
              className="field-mono"
              placeholder="0x…"
              value={curveInput}
              onChange={(event) => setCurveInput(event.target.value)}
            />
            <button type="button" className="btn" onClick={() => void loadState()} disabled={busy !== null}>
              {busy === "state" ? <Spinner /> : null}
              {t("vault.load")}
            </button>
          </div>
          {launch ? (
            <button
              type="button"
              className="mt-1.5 text-[11px] text-violet-400 hover:text-violet-300"
              onClick={() => setCurveInput(launch.curve)}
            >
              {t("launch.resultCurve")}: {launch.symbol} · {shortHash(launch.curve, 4)}
            </button>
          ) : null}

          {state ? (
            <div className="mt-4 space-y-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <Pill state={tradeable ? "ok" : "warn"}>{statusLabel(state.status)}</Pill>
                <span className="chip">fee {formatBps(state.currentFeeBps)}</span>
                {state.currentDynamicFeeBps > 0 ? (
                  <span className="chip">dyn {formatBps(state.currentDynamicFeeBps)}</span>
                ) : null}
                {symbol ? <span className="chip">{symbol}</span> : null}
              </div>

              <div className="grid grid-cols-2 gap-2">
                <Kpi label={t("trade.price")} value={`${formatPrice(spotPrice ?? 0)} WETH`} />
                <Kpi label={t("trade.progress")} value={`${(progress?.progressBps ?? 0) / 100}%`} />
                <Kpi label={t("trade.baseReserve")} value={formatAmount(state.baseReserve, baseDecimals, 2)} />
                <Kpi label={t("trade.quoteReserve")} value={`${formatAmount(state.quoteReserve, 18, 4)} WETH`} />
              </div>

              <div className="h-2 w-full overflow-hidden rounded-full bg-ink-950">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-violet-500 to-mint-400"
                  style={{ width: `${Math.min(100, (progress?.progressBps ?? 0) / 100)}%` }}
                />
              </div>

              <div className="space-y-0 pt-1">
                <div className="row">
                  <span className="text-mist-500">{t("launch.resultToken")}</span>
                  <AddressLink address={state.baseToken} />
                </div>
                <div className="row">
                  <span className="text-mist-500">{t("preflight.to")} (quote)</span>
                  <AddressLink address={state.quoteToken} />
                </div>
                <div className="row">
                  <span className="text-mist-500">feeVault</span>
                  <AddressLink address={state.feeVault} />
                </div>
              </div>

              {!tradeable ? (
                <Banner tone="warn">{t("trade.notTradeable")}</Banner>
              ) : null}
            </div>
          ) : (
            <p className="mt-4 text-[12px] text-mist-500">{t("trade.needCurve")}</p>
          )}
        </section>

        <section className="card p-4 sm:p-5">
          <div className="mb-4 flex items-center justify-between">
            <Segmented<Side>
              options={[
                { value: "buy", label: t("trade.buy") },
                { value: "sell", label: t("trade.sell") },
              ]}
              value={side}
              onChange={(next) => {
                setSide(next);
                setQuote(null);
                setAmount(next === "buy" ? "0.001" : "1000");
              }}
            />
            <span className="text-[11px] text-mist-500">
              {side === "buy" ? "WETH → token" : "token → WETH"}
            </span>
          </div>

          <label className="label" htmlFor="amount-in">
            {t("trade.amountIn")}
          </label>
          <div className="relative">
            <input
              id="amount-in"
              className="field-mono !pr-16"
              value={amount}
              inputMode="decimal"
              onChange={(event) => {
                setAmount(event.target.value);
                setQuote(null);
              }}
            />
            <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[12px] text-mist-500">
              {side === "buy" ? "WETH" : symbol || "token"}
            </span>
          </div>

          <div className="mt-3 grid grid-cols-2 gap-2">
            <div>
              <label className="label" htmlFor="slippage">
                {t("trade.slippage")} (bps)
              </label>
              <input
                id="slippage"
                className="field-mono"
                value={slippage}
                inputMode="numeric"
                onChange={(event) => {
                  setSlippage(event.target.value);
                  setQuote(null);
                }}
              />
            </div>
            <div className="flex items-end">
              <button type="button" className="btn w-full" onClick={() => void runQuote()} disabled={busy !== null || !curveAddress}>
                {busy === "quote" ? <Spinner /> : null}
                {busy === "quote" ? t("trade.quoting") : t("trade.quote")}
              </button>
            </div>
          </div>

          {quote ? (
            <div className="mt-4 space-y-2 rounded-xl border border-white/[0.06] bg-ink-950/50 p-3.5">
              <div className="row !border-0 !py-1">
                <span className="text-mist-500">{t("trade.amountOut")}</span>
                <span className="font-mono text-[13px] text-mist-100">
                  {formatAmount(quote.amountOut, side === "buy" ? baseDecimals : 18, 6)}{" "}
                  {side === "buy" ? symbol || "token" : "WETH"}
                </span>
              </div>
              <div className="row !border-0 !py-1">
                <span className="text-mist-500">{t("trade.minReceived")}</span>
                <span className="font-mono text-[13px] text-mint-400">
                  {minimumOut !== null ? formatAmount(minimumOut, side === "buy" ? baseDecimals : 18, 6) : "-"}{" "}
                  {side === "buy" ? symbol || "token" : "WETH"}
                </span>
              </div>
              <div className="row !border-0 !py-1">
                <span className="text-mist-500">{t("trade.fee")}</span>
                <span className="font-mono text-[12px]">{formatAmount(quote.fee, inputDecimals, 6)}</span>
              </div>
              {quote.amountLeft > 0n ? (
                <p className="text-[11px] text-amber-400">Unfilled input at the curve boundary: {quote.amountLeft.toString()}</p>
              ) : null}
            </div>
          ) : null}

          <button
            type="button"
            className="btn-primary mt-4 w-full"
            onClick={() => void execute()}
            disabled={busy !== null || !curveAddress || !address || !tradeable}
          >
            {busy === "swap" ? <Spinner /> : null}
            {t("trade.execute")}
          </button>
          <p className="mt-2 text-[11px] leading-relaxed text-mist-500">{t("trade.approveFirst")}</p>

          {txHash ? (
            <div className="mt-3 rounded-xl border border-mint-500/20 bg-mint-500/[0.06] px-3 py-2 text-[12px] text-mint-300">
              <a href={explorerTx(txHash)} target="_blank" rel="noreferrer" className="hover:underline">
                {t("common.done")} · {shortHash(txHash)} ↗
              </a>
            </div>
          ) : null}

          {error ? (
            <div className="mt-3">
              <Banner tone="error">{error}</Banner>
            </div>
          ) : null}
        </section>
      </div>
    </div>
  );
}
