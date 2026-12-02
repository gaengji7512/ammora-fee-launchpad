"use client";

import { Header } from "@/components/Header";
import { LaunchPanel } from "@/components/LaunchPanel";
import { TradePanel } from "@/components/TradePanel";
import { VaultPanel } from "@/components/VaultPanel";
import { ProtocolPanel } from "@/components/ProtocolPanel";
import { PreflightPanel } from "@/components/PreflightPanel";
import { useAppState } from "@/lib/app-state";
import { useI18n } from "@/lib/i18n";
import { Banner } from "@/components/ui";

export default function Home() {
  const { tab } = useAppState();
  const { t } = useI18n();

  return (
    <div className="min-h-dvh">
      <Header />
      <main className="mx-auto max-w-7xl px-4 py-7 sm:px-6 lg:px-8">
        <div className="mb-6 flex flex-col gap-3 rounded-2xl border border-white/[0.06] bg-ink-900/40 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
          <div>
            <h1 className="text-lg font-semibold tracking-tight text-mist-100 sm:text-xl">
              <span className="gradient-text">{t("app.name")}</span> · {t("app.tagline")}
            </h1>
            <p className="mt-1 max-w-3xl text-[12.5px] leading-relaxed text-mist-500">{t("app.subtitle")}</p>
          </div>
          <div className="hidden shrink-0 items-center gap-2 sm:flex">
            <div className="rounded-xl border border-white/[0.06] bg-ink-950/60 px-3 py-2 text-center">
              <div className="text-[10px] uppercase tracking-[0.16em] text-mist-500">creator</div>
              <div className="font-mono text-[12px] text-violet-400">70 / 30</div>
            </div>
            <div className="rounded-xl border border-white/[0.06] bg-ink-950/60 px-3 py-2 text-center">
              <div className="text-[10px] uppercase tracking-[0.16em] text-mist-500">vault</div>
              <div className="font-mono text-[12px] text-mint-400">2–5 wallets</div>
            </div>
          </div>
        </div>

        {tab === "launch" ? <LaunchPanel /> : null}
        {tab === "trade" ? <TradePanel /> : null}
        {tab === "vault" ? <VaultPanel /> : null}
        {tab === "protocol" ? <ProtocolPanel /> : null}

        <div className="mt-6">
          <PreflightPanel />
        </div>

        <div className="mt-6 grid gap-3 sm:grid-cols-3">
          <Banner tone="info" title="SDK plans, wallet signs">
            Every state change in this app goes through an Ammora planner, is simulated against GIWA state, and only
            then reaches your wallet.
          </Banner>
          <Banner tone="warn" title="Testnet">
            GIWA Sepolia only. Do not reuse these addresses or the demo policy on mainnet.
          </Banner>
          <Banner tone="ok" title="Immutable splits">
            Fee ratios live inside the Config and the vault. Changing a split means deploying a new Config or vault.
          </Banner>
        </div>

        <footer className="mt-8 flex flex-col items-start justify-between gap-2 border-t border-white/[0.06] pt-4 text-[11px] text-mist-500 sm:flex-row sm:items-center">
          <span>
            Splitpad · built for the Ammora Season 2 builder mission · @ammora-protocol/sdk 0.3.9
          </span>
          <span className="font-mono">GIWA Sepolia · chain 91342 · v4-auto-route</span>
        </footer>
      </main>
    </div>
  );
}
