"use client";

import { useCallback, useEffect, useState } from "react";
import { useI18n } from "@/lib/i18n";
import { useWallet } from "@/lib/wallet";
import { useAppState } from "@/lib/app-state";
import type { AppTab } from "@/lib/app-state";
import { publicClient } from "@/lib/chain";
import { formatAmount, shortAddress } from "@/lib/format";
import { Pill, Spinner } from "@/components/ui";

const TABS: { id: AppTab; key: "nav.launch" | "nav.trade" | "nav.vault" | "nav.protocol" }[] = [
  { id: "launch", key: "nav.launch" },
  { id: "trade", key: "nav.trade" },
  { id: "vault", key: "nav.vault" },
  { id: "protocol", key: "nav.protocol" },
];

function useRpcStatus() {
  const [block, setBlock] = useState<bigint | null>(null);
  const [latency, setLatency] = useState<number | null>(null);
  const [online, setOnline] = useState<boolean | null>(null);

  const refresh = useCallback(async () => {
    const started = Date.now();
    try {
      const number = await publicClient.getBlockNumber();
      setBlock(number);
      setLatency(Date.now() - started);
      setOnline(true);
    } catch {
      setOnline(false);
      setLatency(null);
    }
  }, []);

  useEffect(() => {
    void refresh();
    const timer = window.setInterval(() => void refresh(), 25_000);
    return () => window.clearInterval(timer);
  }, [refresh]);

  return { block, latency, online, refresh };
}

export function Header() {
  const { t, lang, toggle } = useI18n();
  const { tab, setTab } = useAppState();
  const { address, balance, connect, disconnect, isConnecting, isCorrectChain, switchNetwork, providerAvailable } =
    useWallet();
  const rpc = useRpcStatus();
  const [walletBusy, setWalletBusy] = useState(false);
  const [walletError, setWalletError] = useState<string | null>(null);

  const handleConnect = async () => {
    setWalletError(null);
    setWalletBusy(true);
    try {
      await connect();
    } catch (error) {
      setWalletError(error instanceof Error ? error.message : String(error));
    } finally {
      setWalletBusy(false);
    }
  };

  return (
    <header className="sticky top-0 z-30 border-b border-white/[0.06] bg-ink-950/80 backdrop-blur-xl">
      <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-3 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-violet-500 to-mint-500 text-[15px] font-black text-ink-950 shadow-glow">
              S
            </div>
            <div className="leading-tight">
              <div className="flex items-center gap-2">
                <span className="text-[15px] font-semibold tracking-tight text-mist-100">{t("app.name")}</span>
                <span className="chip !py-0.5 !text-[10px]">
                  <span className="h-1.5 w-1.5 rounded-full bg-mint-400" />
                  GIWA Sepolia · 91342
                </span>
              </div>
              <p className="text-[11px] text-mist-500">{t("app.tagline")}</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="hidden items-center gap-2 rounded-xl border border-white/[0.06] bg-ink-900/60 px-3 py-1.5 md:flex">
              <span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-mist-500">{t("rpc.label")}</span>
              {rpc.online === null ? (
                <Spinner />
              ) : rpc.online ? (
                <>
                  <span className="h-1.5 w-1.5 rounded-full bg-mint-400 shadow-[0_0_8px_rgba(52,211,153,0.8)]" />
                  <span className="font-mono text-[11px] text-mist-300">
                    {rpc.block !== null ? rpc.block.toString() : "—"}
                  </span>
                  <span className="font-mono text-[10px] text-mist-500">{rpc.latency}ms</span>
                </>
              ) : (
                <>
                  <span className="h-1.5 w-1.5 rounded-full bg-rose-400" />
                  <span className="text-[11px] text-rose-400">{t("rpc.down")}</span>
                </>
              )}
            </div>

            <button type="button" className="btn-ghost !px-2.5 !py-1.5 text-[11px] uppercase" onClick={toggle}>
              {lang === "en" ? "KO" : "EN"}
            </button>

            {!providerAvailable ? (
              <span className="chip !border-amber-400/30 !text-amber-400" title={t("wallet.noProvider")}>
                {t("wallet.noProvider").slice(0, 28)}…
              </span>
            ) : !address ? (
              <button type="button" className="btn-primary !py-2 !text-[13px]" onClick={handleConnect} disabled={isConnecting || walletBusy}>
                {isConnecting || walletBusy ? <Spinner /> : null}
                {isConnecting || walletBusy ? t("wallet.connecting") : t("wallet.connect")}
              </button>
            ) : !isCorrectChain ? (
              <button
                type="button"
                className="btn !border-amber-400/40 !bg-amber-400/10 !py-2 !text-[13px] !text-amber-300"
                onClick={async () => {
                  try {
                    await switchNetwork();
                  } catch (error) {
                    setWalletError(error instanceof Error ? error.message : String(error));
                  }
                }}
              >
                {t("wallet.wrongNetwork")}
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <div className="hidden text-right leading-tight sm:block">
                  <div className="font-mono text-[12px] text-mist-100">{shortAddress(address)}</div>
                  <div className="font-mono text-[10px] text-mist-500">
                    {balance !== null ? `${formatAmount(balance, 18, 4)} ETH` : "—"}
                  </div>
                </div>
                <button type="button" className="btn-ghost !px-2 !py-1 text-[11px] text-mist-500" onClick={disconnect}>
                  {t("wallet.disconnect")}
                </button>
              </div>
            )}
          </div>
        </div>

        <div className="flex items-center justify-between gap-3">
          <nav className="flex flex-wrap items-center gap-1 rounded-xl border border-white/[0.06] bg-ink-900/40 p-1">
            {TABS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`tab !py-1.5 ${tab === item.id ? "tab-active" : ""}`}
              >
                {t(item.key)}
              </button>
            ))}
          </nav>
          <div className="hidden items-center gap-2 lg:flex">
            <Pill state="warn">{t("app.testnet")}</Pill>
            <span className="text-[11px] text-mist-500">@ammora-protocol/sdk 0.3.9</span>
          </div>
        </div>

        {walletError ? (
          <div className="rounded-lg border border-rose-400/30 bg-rose-400/10 px-3 py-2 text-[11px] text-rose-200">
            {walletError}
          </div>
        ) : null}
      </div>
    </header>
  );
}
