"use client";

import { useState } from "react";
import type { ReactNode } from "react";
import { useI18n } from "@/lib/i18n";
import { shortAddress } from "@/lib/format";
import { explorerAddress } from "@/lib/chain";

export function SectionTitle({ eyebrow, title, subtitle }: { eyebrow?: string; title: string; subtitle?: string }) {
  return (
    <div className="mb-5">
      {eyebrow ? (
        <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-violet-400">{eyebrow}</div>
      ) : null}
      <h2 className="text-xl font-semibold tracking-tight text-mist-100">{title}</h2>
      {subtitle ? <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-mist-500">{subtitle}</p> : null}
    </div>
  );
}

export function Kpi({ label, value, hint }: { label: string; value: ReactNode; hint?: string }) {
  return (
    <div className="kpi">
      <div className="kpi-label">{label}</div>
      <div className="kpi-value break-all">{value}</div>
      {hint ? <div className="mt-1 text-[10px] text-mist-500/80">{hint}</div> : null}
    </div>
  );
}

export function CopyButton({ value, label }: { value: string; label: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      className="btn-ghost !px-2 !py-1 text-[11px] text-mist-500 hover:text-mist-100"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value);
          setCopied(true);
          window.setTimeout(() => setCopied(false), 1400);
        } catch {
          setCopied(false);
        }
      }}
    >
      {copied ? "✓" : "⧉"} {copied ? "" : ""}
      <span className="sr-only">{label}</span>
    </button>
  );
}

export function AddressLink({ address, size = 4 }: { address: string; size?: number }) {
  return (
    <a
      href={explorerAddress(address)}
      target="_blank"
      rel="noreferrer"
      className="font-mono text-[12px] text-violet-400 underline decoration-violet-500/30 underline-offset-4 hover:text-violet-300"
      title={address}
    >
      {shortAddress(address, size)}
    </a>
  );
}

export function AddressRow({ label, address }: { label: string; address: string | null }) {
  const { t } = useI18n();
  return (
    <div className="row">
      <span className="text-mist-500">{label}</span>
      <span className="flex items-center gap-1.5">
        {address ? (
          <>
            <span className="font-mono text-[12px] text-mist-100">{shortAddress(address)}</span>
            <CopyButton value={address} label={t("common.copy")} />
          </>
        ) : (
          <span className="text-mist-500">—</span>
        )}
      </span>
    </div>
  );
}

export function JsonView({ value }: { value: unknown }) {
  const text = JSON.stringify(
    value,
    (_key, val: unknown) => (typeof val === "bigint" ? val.toString() : val),
    2,
  );
  return (
    <pre className="max-h-[420px] overflow-auto rounded-xl border border-white/[0.06] bg-ink-950/80 p-3 font-mono text-[11px] leading-relaxed text-mist-300">
      {text ?? "null"}
    </pre>
  );
}

type PillState = "idle" | "pending" | "ok" | "warn" | "error";

const pillStyles: Record<PillState, string> = {
  idle: "border-white/10 bg-white/[0.03] text-mist-500",
  pending: "border-amber-400/30 bg-amber-400/10 text-amber-400",
  ok: "border-mint-500/30 bg-mint-500/10 text-mint-400",
  warn: "border-rose-400/30 bg-rose-400/10 text-rose-400",
  error: "border-rose-400/30 bg-rose-400/10 text-rose-400",
};

export function Pill({ state, children }: { state: PillState; children: ReactNode }) {
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium ${pillStyles[state]}`}>
      {state === "pending" ? <Spinner /> : null}
      {children}
    </span>
  );
}

export function Spinner() {
  return (
    <span className="inline-block h-3 w-3 animate-spin rounded-full border-2 border-current border-t-transparent align-[-1px]" />
  );
}

export function Banner({
  tone = "info",
  title,
  children,
}: {
  tone?: "info" | "warn" | "error" | "ok";
  title?: string;
  children: ReactNode;
}) {
  const tones = {
    info: "border-violet-500/20 bg-violet-500/[0.07] text-mist-300",
    warn: "border-amber-400/25 bg-amber-400/[0.07] text-amber-100/90",
    error: "border-rose-400/25 bg-rose-400/[0.07] text-rose-100/90",
    ok: "border-mint-500/25 bg-mint-500/[0.07] text-mint-100/90",
  } as const;
  return (
    <div className={`rounded-xl border px-3.5 py-3 text-[12.5px] leading-relaxed ${tones[tone]}`}>
      {title ? <div className="mb-1 font-semibold">{title}</div> : null}
      {children}
    </div>
  );
}

export function Segmented<T extends string>({
  options,
  value,
  onChange,
}: {
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (next: T) => void;
}) {
  return (
    <div className="inline-flex rounded-xl border border-white/10 bg-ink-950/60 p-1">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          onClick={() => onChange(option.value)}
          className={`rounded-lg px-3 py-1.5 text-[12px] font-medium transition ${
            value === option.value ? "bg-white/10 text-mist-100" : "text-mist-500 hover:text-mist-100"
          }`}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

export function Bar({ segments }: { segments: { value: number; className: string; label: string }[] }) {
  const total = segments.reduce((sum, segment) => sum + segment.value, 0) || 1;
  return (
    <div>
      <div className="flex h-3 w-full overflow-hidden rounded-full border border-white/5 bg-ink-950">
        {segments.map((segment) => (
          <div
            key={segment.label}
            className={segment.className}
            style={{ width: `${(segment.value / total) * 100}%` }}
            title={`${segment.label} ${(segment.value / total * 100).toFixed(1)}%`}
          />
        ))}
      </div>
      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
        {segments.map((segment) => (
          <span key={segment.label} className="inline-flex items-center gap-1.5 text-[11px] text-mist-500">
            <span className={`h-2 w-2 rounded-full ${segment.className}`} />
            {segment.label}
            <span className="font-mono text-mist-300">{((segment.value / total) * 100).toFixed(1)}%</span>
          </span>
        ))}
      </div>
    </div>
  );
}
