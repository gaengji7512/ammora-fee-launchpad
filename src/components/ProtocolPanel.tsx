"use client";

import { useEffect, useState } from "react";
import { ammoraLaunchConfigRegistryV4Abi } from "@ammora-protocol/sdk";
import { useI18n } from "@/lib/i18n";
import {
  BLOCKED_CONFIG,
  CONTRACTS,
  CONFIG_REGISTRY,
  DEPLOYMENT_META,
  SDK_MATH_VERSION,
  SDK_VERSION,
} from "@/lib/ammora";
import { publicClient } from "@/lib/chain";
import { shortHash } from "@/lib/format";
import { AddressRow, Banner, JsonView, Kpi, SectionTitle } from "@/components/ui";

export function ProtocolPanel() {
  const { t } = useI18n();
  const [nextConfigId, setNextConfigId] = useState<bigint | null>(null);

  useEffect(() => {
    let active = true;
    publicClient
      .readContract({
        address: CONFIG_REGISTRY,
        abi: ammoraLaunchConfigRegistryV4Abi,
        functionName: "nextConfigId",
      })
      .then((value) => {
        if (active) setNextConfigId(value as bigint);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="space-y-5">
      <SectionTitle eyebrow="Integration" title={t("protocol.title")} subtitle={t("protocol.notAudited")} />

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <section className="card p-4 sm:p-5">
          <div className="grid grid-cols-2 gap-2">
            <Kpi label={t("protocol.sdk")} value={`${SDK_VERSION}`} hint={`math ${SDK_MATH_VERSION}`} />
            <Kpi label={t("protocol.chain")} value="GIWA Sepolia · 91342" />
            <Kpi label={t("protocol.deployment")} value={DEPLOYMENT_META.slot} />
            <Kpi label={t("protocol.startBlock")} value={DEPLOYMENT_META.startBlock.toString()} />
          </div>
          <div className="mt-3 space-y-0">
            <div className="row">
              <span className="text-mist-500">environment</span>
              <span className="font-mono text-[12px]">{DEPLOYMENT_META.environment}</span>
            </div>
            <div className="row">
              <span className="text-mist-500">sourceCommit</span>
              <span className="font-mono text-[12px]">{shortHash(DEPLOYMENT_META.sourceCommit, 8)}</span>
            </div>
            <div className="row">
              <span className="text-mist-500">registry.nextConfigId</span>
              <span className="font-mono text-[12px]">{nextConfigId !== null ? nextConfigId.toString() : "…"}</span>
            </div>
          </div>

          <h3 className="mt-5 mb-2 text-[12px] font-semibold uppercase tracking-[0.16em] text-mist-300">
            {t("protocol.contracts")}
          </h3>
          <div className="space-y-0">
            {CONTRACTS.map((contract) => (
              <AddressRow key={contract.role} label={contract.role} address={contract.address} />
            ))}
          </div>
        </section>

        <div className="space-y-5">
          <section className="card p-4 sm:p-5">
            <h3 className="mb-2 text-[12px] font-semibold uppercase tracking-[0.16em] text-mist-300">
              {t("protocol.flow")}
            </h3>
            <ol className="space-y-2 text-[12px] leading-relaxed text-mist-500">
              {[t("protocol.flow1"), t("protocol.flow2"), t("protocol.flow3"), t("protocol.flow4"), t("protocol.flow5")].map(
                (step, index) => (
                  <li key={step} className="flex gap-2">
                    <span className="mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded-full border border-violet-500/40 text-[9px] text-violet-400">
                      {index + 1}
                    </span>
                    <span>{step}</span>
                  </li>
                ),
              )}
            </ol>
          </section>

          <section className="card border-rose-400/20 p-4 sm:p-5">
            <h3 className="mb-2 text-[12px] font-semibold uppercase tracking-[0.16em] text-rose-400">
              {t("protocol.blocked")}
            </h3>
            <p className="mb-3 text-[12px] leading-relaxed text-mist-500">{t("protocol.blockedText")}</p>
            <JsonView
              value={{
                chainId: BLOCKED_CONFIG.chainId,
                registry: BLOCKED_CONFIG.registry,
                configId: BLOCKED_CONFIG.configId,
                configHash: BLOCKED_CONFIG.configHash,
                status: BLOCKED_CONFIG.note,
              }}
            />
          </section>

          <Banner tone="warn" title={t("app.testnet")}>
            {t("app.testnetNote")}
          </Banner>
        </div>
      </div>
    </div>
  );
}
