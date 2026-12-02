"use client";

import { useState } from "react";
import { useI18n } from "@/lib/i18n";
import { useAppState } from "@/lib/app-state";
import { AddressLink, JsonView, Pill } from "@/components/ui";
import { shortHash } from "@/lib/format";

type PlanShape = {
  transaction?: { to?: string; data?: string; value?: bigint };
  estimatedGasUnits?: bigint;
  status?: string;
  expectedConfigId?: bigint;
  simulatedConfigHash?: string;
  predictedToken?: string;
  predictedCurve?: string;
};

export function PreflightPanel() {
  const { t } = useI18n();
  const { preflight } = useAppState();
  const [tab, setTab] = useState<"plan" | "calldata" | "config">("plan");

  const plan = (preflight?.plan ?? null) as PlanShape | null;
  const data = plan?.transaction?.data;

  return (
    <section className="card p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-[13px] font-semibold uppercase tracking-[0.16em] text-mist-300">{t("preflight.title")}</h3>
          <p className="mt-1 max-w-xl text-[11.5px] leading-relaxed text-mist-500">{t("preflight.philosophy")}</p>
        </div>
        <div className="flex items-center gap-1 rounded-lg border border-white/10 bg-ink-950/60 p-1">
          {(["plan", "calldata", "config"] as const).map((value) => (
            <button
              key={value}
              type="button"
              onClick={() => setTab(value)}
              className={`rounded-md px-2.5 py-1 text-[11px] transition ${
                tab === value ? "bg-white/10 text-mist-100" : "text-mist-500 hover:text-mist-100"
              }`}
            >
              {value === "plan" ? t("preflight.tabPlan") : value === "calldata" ? t("preflight.tabCalldata") : t("preflight.tabConfig")}
            </button>
          ))}
        </div>
      </div>

      {!preflight ? (
        <p className="mt-4 rounded-xl border border-dashed border-white/10 px-3 py-6 text-center text-[12px] text-mist-500">
          {t("preflight.empty")}
        </p>
      ) : (
        <div className="mt-4 space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <Pill state="ok">{t("launch.simulated")}</Pill>
            <span className="chip">{preflight.title}</span>
            <span className="chip">{preflight.kind}</span>
            {plan?.status ? <span className="chip">{plan.status}</span> : null}
          </div>

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <div className="kpi">
              <div className="kpi-label">{t("preflight.to")}</div>
              <div className="kpi-value !text-[12px]">
                {plan?.transaction?.to ? <AddressLink address={plan.transaction.to} /> : "—"}
              </div>
            </div>
            <div className="kpi">
              <div className="kpi-label">{t("preflight.value")}</div>
              <div className="kpi-value !text-[12px]">{plan?.transaction?.value ? plan.transaction.value.toString() : "0"}</div>
            </div>
            <div className="kpi">
              <div className="kpi-label">{t("preflight.dataSize")}</div>
              <div className="kpi-value !text-[12px]">{data ? `${Math.floor((data.length - 2) / 2)} bytes` : "—"}</div>
            </div>
            <div className="kpi">
              <div className="kpi-label">{t("preflight.gasUnits")}</div>
              <div className="kpi-value !text-[12px]">
                {plan?.estimatedGasUnits ? Number(plan.estimatedGasUnits).toLocaleString("en-US") : "—"}
              </div>
            </div>
          </div>

          {plan?.expectedConfigId ? (
            <div className="flex flex-wrap items-center gap-3 text-[11.5px] text-mist-500">
              <span>
                {t("launch.expectedConfigId")}:{" "}
                <span className="font-mono text-mist-100">{plan.expectedConfigId.toString()}</span>
              </span>
              {plan.simulatedConfigHash ? (
                <span>
                  {t("launch.configHash")}:{" "}
                  <span className="font-mono text-mist-100">{shortHash(plan.simulatedConfigHash)}</span>
                </span>
              ) : null}
            </div>
          ) : null}

          {tab === "plan" ? <JsonView value={preflight.plan} /> : null}
          {tab === "calldata" ? (
            <div>
              <div className="mb-2 flex items-center justify-between">
                <span className="text-[11px] uppercase tracking-[0.14em] text-mist-500">{t("preflight.tabCalldata")}</span>
                <button
                  type="button"
                  className="btn-ghost !px-2 !py-1 text-[11px]"
                  onClick={() => void navigator.clipboard.writeText(data ?? "")}
                >
                  {t("preflight.copyCalldata")}
                </button>
              </div>
              <pre className="max-h-[420px] overflow-auto rounded-xl border border-white/[0.06] bg-ink-950/80 p-3 font-mono text-[10.5px] leading-relaxed text-mist-300 break-all whitespace-pre-wrap">
                {data ?? "—"}
              </pre>
            </div>
          ) : null}
          {tab === "config" ? <JsonView value={preflight.extra ?? {}} /> : null}
        </div>
      )}
    </section>
  );
}
