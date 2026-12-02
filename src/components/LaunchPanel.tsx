"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AmmoraPortableLaunchPlanner,
  AmmoraPortableLifecyclePlanner,
  decodeAmmoraPortableLifecycleEvents,
  getAmmoraV4ConfigAtBlock,
  verifyAmmoraPortableDeploymentAtBlock,
} from "@ammora-protocol/sdk";
import type { AmmoraPortableCreatePlan, AmmoraV4ConfigSnapshot } from "@ammora-protocol/sdk";
import { getAddress, isAddress, type Address } from "viem";
import { useI18n } from "@/lib/i18n";
import { useWallet } from "@/lib/wallet";
import { useAppState } from "@/lib/app-state";
import {
  ATOMIC_DEPLOYMENT,
  ATOMIC_TARGETS,
  BLOCKED_CONFIG,
  CONFIG_REGISTRY,
  CONFIG_TEMPLATES,
  GRADUATION_ADAPTER,
  LAUNCH_FACTORY,
  FIRST_BUY_EXECUTOR,
  ZERO_ADDRESS,
} from "@/lib/ammora";
import { FINALITY_CONFIRMATIONS, explorerAddress, explorerTx, publicClient } from "@/lib/chain";
import { LAUNCH_PRESETS, deriveConfig, feeSplit, graduatedSplit } from "@/lib/launch";
import type { DerivedLaunch } from "@/lib/launch";
import {
  errorMessage,
  formatAmount,
  formatBps,
  formatPrice,
  humanPrice,
  parseDecimalToRaw,
  shortAddress,
  shortHash,
} from "@/lib/format";
import { AddressLink, Bar, Banner, Kpi, Pill, SectionTitle, Spinner } from "@/components/ui";

type ConfigPlan = Awaited<ReturnType<AmmoraPortableLifecyclePlanner["planConfigRegistration"]>>;

type DeriveState =
  | { ok: true; value: DerivedLaunch }
  | { ok: false; error: string }
  | null;

const FEE_SAMPLE = 10n ** 18n;

function toAddress(value: string): Address | null {
  const trimmed = value.trim();
  if (!trimmed || !isAddress(trimmed)) return null;
  return getAddress(trimmed.toLowerCase());
}

function buildMetadataUri(name: string, symbol: string, description: string): string {
  const json = JSON.stringify({ name, symbol, description, platform: "Splitpad", chainId: 91342 });
  const bytes = new TextEncoder().encode(json);
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return `data:application/json;base64,${window.btoa(binary)}`;
}

export function LaunchPanel() {
  const { t } = useI18n();
  const { address, isCorrectChain, sendPlan } = useWallet();
  const { publishPreflight, setTab, setLaunch, launch } = useAppState();

  const [name, setName] = useState("Splitpad Demo");
  const [symbol, setSymbol] = useState("SPLIT");
  const [description, setDescription] = useState("A fee-split demo token launched from Splitpad on GIWA Sepolia.");
  const [templateId, setTemplateId] = useState<bigint>(CONFIG_TEMPLATES[0].id);
  const [saleSupply, setSaleSupply] = useState(LAUNCH_PRESETS[0].saleTokens);
  const [target, setTarget] = useState(LAUNCH_PRESETS[0].targetWeth);
  const [creatorBps, setCreatorBps] = useState(7000);
  const [partner, setPartner] = useState("");
  const [leftover, setLeftover] = useState("");

  const [snapshot, setSnapshot] = useState<{ snapshot: AmmoraV4ConfigSnapshot; block: bigint } | null>(null);
  const [templateBusy, setTemplateBusy] = useState(false);
  const [templateError, setTemplateError] = useState<string | null>(null);

  const [configPlan, setConfigPlan] = useState<ConfigPlan | null>(null);
  const [configTx, setConfigTx] = useState<string | null>(null);
  const [configId, setConfigId] = useState<bigint | null>(null);
  const [launchPlan, setLaunchPlan] = useState<AmmoraPortableCreatePlan | null>(null);
  const [launchTx, setLaunchTx] = useState<string | null>(null);
  const [events, setEvents] = useState<string[]>([]);
  const [busy, setBusy] = useState<null | "config" | "register" | "launch" | "launching">(null);
  const [error, setError] = useState<string | null>(null);

  const loadTemplate = useCallback(async () => {
    setTemplateBusy(true);
    setTemplateError(null);
    setConfigPlan(null);
    try {
      const head = await publicClient.getBlockNumber();
      const block = head - FINALITY_CONFIRMATIONS;
      const result = await getAmmoraV4ConfigAtBlock(publicClient, CONFIG_REGISTRY, templateId, block);
      setSnapshot({ snapshot: result, block });
    } catch (caught) {
      setTemplateError(errorMessage(caught));
      setSnapshot(null);
    } finally {
      setTemplateBusy(false);
    }
  }, [templateId]);

  useEffect(() => {
    void loadTemplate();
  }, [loadTemplate]);

  const partnerAddress = toAddress(partner) ?? address ?? null;
  const leftoverAddress = toAddress(leftover) ?? address ?? null;
  const tokenDecimals = snapshot?.snapshot.config.tokenDecimals ?? 9;

  const saleRaw = parseDecimalToRaw(saleSupply, tokenDecimals);
  const targetRaw = parseDecimalToRaw(target, 18);

  const derived: DeriveState = useMemo(() => {
    if (!snapshot) return null;
    if (!saleRaw || saleRaw <= 0n) return { ok: false, error: t("launch.invalidSupply") };
    if (!targetRaw || targetRaw <= 0n) return { ok: false, error: t("launch.invalidTarget") };
    if (!partnerAddress || !leftoverAddress) return { ok: false, error: t("launch.needWallet") };
    try {
      const value = deriveConfig(snapshot.snapshot, {
        saleSupplyRaw: saleRaw,
        quoteThresholdRaw: targetRaw,
        creatorShareOfNonProtocolBps: creatorBps,
        partnerRecipient: partnerAddress,
        leftoverReceiver: leftoverAddress,
      });
      return { ok: true, value };
    } catch (caught) {
      return { ok: false, error: errorMessage(caught) };
    }
  }, [creatorBps, leftoverAddress, partnerAddress, saleRaw, snapshot, t, targetRaw]);

  const split = useMemo(() => feeSplit(FEE_SAMPLE, creatorBps), [creatorBps]);
  const graduated = useMemo(() => graduatedSplit(FEE_SAMPLE, 0), []);

  const startPrice = derived?.ok ? humanPrice(derived.value.config.startSqrtPrice, tokenDecimals, 18) : null;
  const graduationPrice = derived?.ok
    ? humanPrice(
        derived.value.curve[derived.value.curve.length - 1].upperSqrtPrice,
        tokenDecimals,
        18,
      )
    : null;

  const resetPlans = () => {
    setConfigPlan(null);
    setLaunchPlan(null);
    setConfigId(null);
    setConfigTx(null);
    setLaunchTx(null);
    setEvents([]);
    setError(null);
  };

  const applyPreset = (index: number) => {
    setSaleSupply(LAUNCH_PRESETS[index].saleTokens);
    setTarget(LAUNCH_PRESETS[index].targetWeth);
    resetPlans();
  };

  const runConfigPreflight = async () => {
    setError(null);
    if (!address) {
      setError(t("launch.needWallet"));
      return;
    }
    if (!name.trim() || !symbol.trim()) {
      setError(t("launch.emptyName"));
      return;
    }
    if (!derived?.ok) {
      setError(derived?.error ?? t("launch.invalidSupply"));
      return;
    }
    setBusy("config");
    setConfigPlan(null);
    try {
      const head = await publicClient.getBlockNumber();
      const block = head - FINALITY_CONFIRMATIONS;
      const context = await verifyAmmoraPortableDeploymentAtBlock(publicClient, ATOMIC_DEPLOYMENT, block);
      const planner = new AmmoraPortableLifecyclePlanner(context, ATOMIC_TARGETS);
      const gasPrice = await publicClient.getGasPrice();
      const plan = await planner.planConfigRegistration({
        account: address,
        configOwner: address,
        config: derived.value.config,
        segments: derived.value.curve,
        gas: { maxFeePerGasNativeRaw: gasPrice * 2n, safetyMarginBps: 2000n },
      });
      setConfigPlan(plan);
      publishPreflight({
        id: `config-${Date.now()}`,
        kind: "config-registration",
        title: "ALC · Config registration",
        plan,
        extra: {
          config: plan.config,
          segments: plan.segments,
          expectedConfigId: plan.expectedConfigId,
          simulatedConfigHash: plan.simulatedConfigHash,
          template: templateId.toString(),
          readBlock: block.toString(),
        },
      });
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setBusy(null);
    }
  };

  const registerConfig = async () => {
    if (!configPlan) return;
    setBusy("register");
    setError(null);
    try {
      const { hash, receipt } = await sendPlan(configPlan.transaction);
      setConfigTx(hash);
      setConfigId(configPlan.expectedConfigId);
      try {
        const decoded = decodeAmmoraPortableLifecycleEvents({
          chainId: 91342,
          receipt,
          emitters: {
            configRegistry: CONFIG_REGISTRY,
            launchFactory: LAUNCH_FACTORY,
            graduationAdapter: GRADUATION_ADAPTER,
            firstBuyExecutor: FIRST_BUY_EXECUTOR,
            exactOutputRouter: ZERO_ADDRESS,
          },
        });
        setEvents(decoded.map((event) => `${event.source}·${event.name}`));
      } catch {
        setEvents([]);
      }
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setBusy(null);
    }
  };

  const runLaunchPreflight = async () => {
    if (!address || !configId || !derived?.ok) return;
    if (!name.trim() || !symbol.trim()) {
      setError(t("launch.emptyName"));
      return;
    }
    setBusy("launch");
    setError(null);
    setLaunchPlan(null);
    try {
      const head = await publicClient.getBlockNumber();
      const block = head - FINALITY_CONFIRMATIONS;
      const context = await verifyAmmoraPortableDeploymentAtBlock(publicClient, ATOMIC_DEPLOYMENT, block);
      const planner = new AmmoraPortableLaunchPlanner(context);
      const gasPrice = await publicClient.getGasPrice();
      const metadataURI = buildMetadataUri(name.trim(), symbol.trim(), description.trim());
      const plan = await planner.planCreate({
        account: address,
        configId,
        launch: {
          name: name.trim(),
          symbol: symbol.trim(),
          metadataURI,
          creatorMetadataURI: metadataURI,
          tokenDecimals: derived.value.config.tokenDecimals,
        },
        expectedPoolCreationFeeNativeRaw: derived.value.config.poolCreationFee,
        gas: { maxFeePerGasNativeRaw: gasPrice * 2n, safetyMarginBps: 2000n },
      });
      setLaunchPlan(plan);
      publishPreflight({
        id: `launch-${Date.now()}`,
        kind: "launch",
        title: "ALC · Token launch",
        plan,
        extra: {
          configId: configId.toString(),
          tokenDecimals: derived.value.config.tokenDecimals,
          metadataURI,
          predictedToken: plan.predictedToken,
          predictedCurve: plan.predictedCurve,
          readBlock: block.toString(),
        },
      });
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setBusy(null);
    }
  };

  const createLaunch = async () => {
    if (!launchPlan || !configId) return;
    setBusy("launching");
    setError(null);
    try {
      const { hash } = await sendPlan(launchPlan.transaction);
      setLaunchTx(hash);
      const record = {
        name: name.trim(),
        symbol: symbol.trim(),
        token: launchPlan.predictedToken as Address,
        curve: launchPlan.predictedCurve as Address,
        configId,
        metadataURI: buildMetadataUri(name.trim(), symbol.trim(), description.trim()),
        createdAt: Date.now(),
      };
      setLaunch(record);
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setBusy(null);
    }
  };

  const activeRecord = launch;

  return (
    <div className="space-y-5">
      <SectionTitle eyebrow="ALC + fee split" title={t("launch.title")} subtitle={t("launch.subtitle")} />

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
        <div className="space-y-5">
          {/* Token */}
          <section className="card p-4 sm:p-5">
            <h3 className="mb-4 text-[13px] font-semibold uppercase tracking-[0.16em] text-mist-300">
              {t("launch.tokenSection")}
            </h3>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="label" htmlFor="token-name">
                  {t("launch.name")}
                </label>
                <input
                  id="token-name"
                  className="field"
                  value={name}
                  maxLength={48}
                  placeholder={t("launch.namePlaceholder")}
                  onChange={(event) => {
                    setName(event.target.value);
                    resetPlans();
                  }}
                />
              </div>
              <div>
                <label className="label" htmlFor="token-symbol">
                  {t("launch.symbol")}
                </label>
                <input
                  id="token-symbol"
                  className="field font-mono"
                  value={symbol}
                  maxLength={12}
                  placeholder={t("launch.symbolPlaceholder")}
                  onChange={(event) => {
                    setSymbol(event.target.value.toUpperCase());
                    resetPlans();
                  }}
                />
              </div>
            </div>
            <div className="mt-3">
              <label className="label" htmlFor="token-description">
                {t("launch.description")}
              </label>
              <textarea
                id="token-description"
                className="field min-h-[74px] resize-y"
                value={description}
                maxLength={280}
                onChange={(event) => {
                  setDescription(event.target.value);
                  resetPlans();
                }}
              />
              <p className="mt-1.5 text-[11px] text-mist-500">{t("launch.metadataNote")}</p>
            </div>
          </section>

          {/* Economics */}
          <section className="card p-4 sm:p-5">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-[13px] font-semibold uppercase tracking-[0.16em] text-mist-300">
                {t("launch.economicsSection")}
              </h3>
              {templateBusy ? <Spinner /> : null}
            </div>

            <div className="mb-3">
              <label className="label" htmlFor="template">
                {t("launch.template")}
              </label>
              <select
                id="template"
                className="field"
                value={templateId.toString()}
                onChange={(event) => {
                  setTemplateId(BigInt(event.target.value));
                  resetPlans();
                }}
              >
                {CONFIG_TEMPLATES.map((template) => (
                  <option key={template.id.toString()} value={template.id.toString()}>
                    #{template.id.toString()} · {t(template.titleKey)}
                  </option>
                ))}
              </select>
              <p className="mt-1.5 text-[11px] leading-relaxed text-mist-500">{t("launch.templateHint")}</p>
              {templateError ? (
                <div className="mt-2">
                  <Banner tone="warn">{templateError}</Banner>
                </div>
              ) : null}
            </div>

            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <span className="label !mb-0">{t("launch.preset")}</span>
              <div className="flex gap-1.5">
                {LAUNCH_PRESETS.map((preset, index) => (
                  <button
                    key={preset.id}
                    type="button"
                    className="chip hover:border-violet-500/40 hover:text-mist-100"
                    onClick={() => applyPreset(index)}
                  >
                    {preset.targetWeth} WETH
                  </button>
                ))}
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="label" htmlFor="sale-supply">
                  {t("launch.saleSupply")}
                </label>
                <input
                  id="sale-supply"
                  className="field font-mono"
                  value={saleSupply}
                  inputMode="decimal"
                  onChange={(event) => {
                    setSaleSupply(event.target.value);
                    resetPlans();
                  }}
                />
              </div>
              <div>
                <label className="label" htmlFor="target">
                  {t("launch.targetWeth")}
                </label>
                <input
                  id="target"
                  className="field font-mono"
                  value={target}
                  inputMode="decimal"
                  onChange={(event) => {
                    setTarget(event.target.value);
                    resetPlans();
                  }}
                />
              </div>
            </div>
            <p className="mt-1.5 text-[11px] text-mist-500">{t("launch.presetHint")}</p>
          </section>

          {/* Split */}
          <section className="card p-4 sm:p-5">
            <h3 className="mb-1 text-[13px] font-semibold uppercase tracking-[0.16em] text-mist-300">
              {t("launch.splitSection")}
            </h3>
            <p className="mb-4 text-[11.5px] leading-relaxed text-mist-500">{t("launch.splitHint")}</p>

            <div className="mb-2 flex items-baseline justify-between">
              <span className="label !mb-0">{t("launch.creatorShare")}</span>
              <span className="font-mono text-lg text-mist-100">{(creatorBps / 100).toFixed(1)}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={10000}
              step={100}
              value={creatorBps}
              className="w-full bg-gradient-to-r from-violet-500 via-violet-400 to-mint-400"
              aria-label={t("launch.creatorShare")}
              onChange={(event) => {
                setCreatorBps(Number(event.target.value));
                resetPlans();
              }}
            />
            <div className="mt-2 flex items-center justify-between text-[11px] text-mist-500">
              <span>0% · Partner 100%</span>
              <div className="flex gap-1.5">
                {[5000, 7000, 9000].map((value) => (
                  <button
                    key={value}
                    type="button"
                    className={`chip ${creatorBps === value ? "!border-violet-500/50 !text-mist-100" : ""}`}
                    onClick={() => {
                      setCreatorBps(value);
                      resetPlans();
                    }}
                  >
                    {value / 100}/{100 - value / 100}
                  </button>
                ))}
              </div>
              <span>100% · Creator</span>
            </div>

            <div className="mt-4 rounded-xl border border-white/[0.06] bg-ink-950/50 p-3.5">
              <div className="mb-2.5 flex items-center justify-between">
                <span className="text-[11px] uppercase tracking-[0.14em] text-mist-500">{t("launch.feePreview")}</span>
                <span className="font-mono text-[11px] text-mist-500">1.0000 WETH</span>
              </div>
              <Bar
                segments={[
                  { label: t("launch.protocol"), value: Number(split.protocolFee) / 1e16, className: "bg-mist-500" },
                  { label: t("launch.creator"), value: Number(split.creatorFee) / 1e16, className: "bg-violet-500" },
                  { label: t("launch.partner"), value: Number(split.partnerFee) / 1e16, className: "bg-mint-400" },
                ]}
              />
              <p className="mt-3 text-[11px] leading-relaxed text-mist-500">
                {t("launch.afterGraduation")} <span className="font-mono text-mist-300">{formatAmount(graduated.lpFee, 18, 4)} WETH</span>
              </p>
            </div>

            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <div>
                <label className="label" htmlFor="partner">
                  {t("launch.partnerWallet")}
                </label>
                <input
                  id="partner"
                  className="field font-mono text-[12px]"
                  placeholder={address ?? "0x…"}
                  value={partner}
                  onChange={(event) => {
                    setPartner(event.target.value);
                    resetPlans();
                  }}
                />
                <button
                  type="button"
                  className="mt-1 text-[11px] text-violet-400 hover:text-violet-300"
                  onClick={() => setPartner(address ?? "")}
                >
                  {t("launch.sameAsCreator")} →
                </button>
              </div>
              <div>
                <label className="label" htmlFor="leftover">
                  {t("launch.leftoverWallet")}
                </label>
                <input
                  id="leftover"
                  className="field font-mono text-[12px]"
                  placeholder={address ?? "0x…"}
                  value={leftover}
                  onChange={(event) => {
                    setLeftover(event.target.value);
                    resetPlans();
                  }}
                />
                <button
                  type="button"
                  className="mt-1 text-[11px] text-violet-400 hover:text-violet-300"
                  onClick={() => setLeftover(address ?? "")}
                >
                  {t("launch.sameAsCreator")} →
                </button>
              </div>
            </div>
          </section>
        </div>

        {/* Right column */}
        <div className="space-y-5">
          <section className="card p-4 sm:p-5">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-[13px] font-semibold uppercase tracking-[0.16em] text-mist-300">
                {t("launch.econPreview")}
              </h3>
              {derived?.ok ? <Pill state="ok">{t("common.ready")}</Pill> : derived ? <Pill state="warn">{t("common.notReady")}</Pill> : null}
            </div>

            {derived && !derived.ok ? (
              <Banner tone="warn">{derived.error}</Banner>
            ) : derived?.ok ? (
              <div className="space-y-2.5">
                <div className="grid grid-cols-2 gap-2">
                  <Kpi
                    label={t("launch.totalSupply")}
                    value={formatAmount(derived.value.config.totalSupply, tokenDecimals, 2)}
                  />
                  <Kpi label={t("launch.creatorShareBps")} value={formatBps(derived.value.config.creatorShareOfNonProtocolBps)} />
                  <Kpi
                    label={t("launch.startPrice")}
                    value={`${formatPrice(startPrice ?? 0)} WETH`}
                  />
                  <Kpi
                    label={t("launch.gradPrice")}
                    value={`${formatPrice(graduationPrice ?? 0)} WETH`}
                  />
                </div>
                <div className="space-y-0">
                  <div className="row">
                    <span className="text-mist-500">{t("launch.migrationBase")}</span>
                    <span className="font-mono text-[12px]">
                      {formatAmount(derived.value.economics.grossMigrationBaseRaw, tokenDecimals, 2)} {symbol || "tokens"}
                    </span>
                  </div>
                  <div className="row">
                    <span className="text-mist-500">{t("launch.migrationQuote")}</span>
                    <span className="font-mono text-[12px]">
                      {formatAmount(derived.value.economics.grossMigrationQuoteRaw, 18, 6)} WETH
                    </span>
                  </div>
                  <div className="row">
                    <span className="text-mist-500">{t("launch.tokenDecimals")}</span>
                    <span className="font-mono text-[12px]">{tokenDecimals}</span>
                  </div>
                  <div className="row">
                    <span className="text-mist-500">{t("preflight.block")}</span>
                    <span className="font-mono text-[12px]">{snapshot?.block.toString() ?? "—"}</span>
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-2 text-[12px] text-mist-500">
                <Spinner /> {templateBusy ? t("rpc.checking") : t("common.empty")}
              </div>
            )}
          </section>

          <section className="card p-4 sm:p-5">
            <h3 className="mb-3 text-[13px] font-semibold uppercase tracking-[0.16em] text-mist-300">
              {t("launch.stepConfig")}
            </h3>
            <p className="mb-3 text-[11.5px] leading-relaxed text-mist-500">{t("launch.stepConfigNote")}</p>

            {!address ? <Banner tone="info">{t("launch.needWallet")}</Banner> : null}
            {address && !isCorrectChain ? <Banner tone="warn">{t("wallet.wrongNetwork")}</Banner> : null}

            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                className="btn-primary"
                onClick={() => void runConfigPreflight()}
                disabled={!address || busy !== null || !derived?.ok}
              >
                {busy === "config" ? <Spinner /> : null}
                {t("launch.preflightConfig")}
              </button>
              <button
                type="button"
                className="btn-mint"
                onClick={() => void registerConfig()}
                disabled={!configPlan || busy !== null || Boolean(configId)}
              >
                {busy === "register" ? <Spinner /> : null}
                {t("launch.register")}
              </button>
            </div>

            {configPlan ? (
              <div className="mt-3 space-y-2 rounded-xl border border-white/[0.06] bg-ink-950/50 p-3">
                <div className="flex items-center justify-between text-[12px]">
                  <span className="text-mist-500">{t("launch.expectedConfigId")}</span>
                  <span className="font-mono">{configPlan.expectedConfigId.toString()}</span>
                </div>
                <div className="flex items-center justify-between text-[12px]">
                  <span className="text-mist-500">{t("common.gas")}</span>
                  <span className="font-mono">{Number(configPlan.estimatedGasUnits).toLocaleString("en-US")}</span>
                </div>
                <div className="flex items-center justify-between text-[12px]">
                  <span className="text-mist-500">{t("launch.configHash")}</span>
                  <span className="font-mono" title={configPlan.simulatedConfigHash}>
                    {shortHash(configPlan.simulatedConfigHash)}
                  </span>
                </div>
                {configTx ? (
                  <a className="text-[11.5px] text-mint-400 hover:underline" href={explorerTx(configTx)} target="_blank" rel="noreferrer">
                    {t("common.explorer")} · {shortHash(configTx)} ↗
                  </a>
                ) : null}
              </div>
            ) : null}

            {configId !== null ? (
              <div className="mt-4 border-t border-white/[0.06] pt-4">
                <div className="mb-2 flex items-center gap-2">
                  <Pill state="ok">Config #{configId.toString()}</Pill>
                  {events.length > 0 ? <span className="mono-xs">{events.slice(0, 2).join(" · ")}</span> : null}
                </div>
                <h3 className="mb-1 text-[13px] font-semibold uppercase tracking-[0.16em] text-mist-300">
                  {t("launch.stepLaunch")}
                </h3>
                <p className="mb-3 text-[11.5px] leading-relaxed text-mist-500">{t("launch.stepLaunchNote")}</p>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    className="btn-primary"
                    onClick={() => void runLaunchPreflight()}
                    disabled={busy !== null || !derived?.ok}
                  >
                    {busy === "launch" ? <Spinner /> : null}
                    {t("launch.preflightLaunch")}
                  </button>
                  <button
                    type="button"
                    className="btn-mint"
                    onClick={() => void createLaunch()}
                    disabled={!launchPlan || busy !== null || Boolean(launchTx)}
                  >
                    {busy === "launching" ? <Spinner /> : null}
                    {t("launch.createLaunch")}
                  </button>
                </div>

                {launchPlan ? (
                  <div className="mt-3 space-y-2 rounded-xl border border-white/[0.06] bg-ink-950/50 p-3">
                    <div className="flex items-center justify-between text-[12px]">
                      <span className="text-mist-500">{t("launch.predictedToken")}</span>
                      <AddressLink address={launchPlan.predictedToken} />
                    </div>
                    <div className="flex items-center justify-between text-[12px]">
                      <span className="text-mist-500">{t("launch.predictedCurve")}</span>
                      <AddressLink address={launchPlan.predictedCurve} />
                    </div>
                    <div className="flex items-center justify-between text-[12px]">
                      <span className="text-mist-500">{t("common.gas")}</span>
                      <span className="font-mono">{Number(launchPlan.estimatedGasUnits).toLocaleString("en-US")}</span>
                    </div>
                    {launchTx ? (
                      <a className="text-[11.5px] text-mint-400 hover:underline" href={explorerTx(launchTx)} target="_blank" rel="noreferrer">
                        {t("common.explorer")} · {shortHash(launchTx)} ↗
                      </a>
                    ) : null}
                  </div>
                ) : null}
              </div>
            ) : null}

            {error ? (
              <div className="mt-3">
                <Banner tone="error">{error}</Banner>
              </div>
            ) : null}
          </section>

          {activeRecord ? (
            <section className="card border-mint-500/20 p-4 sm:p-5">
              <div className="mb-3 flex items-center justify-between">
                <h3 className="text-[13px] font-semibold uppercase tracking-[0.16em] text-mint-400">
                  {t("launch.resultTitle")}
                </h3>
                <Pill state="ok">{activeRecord.symbol}</Pill>
              </div>
              <div className="space-y-0">
                <div className="row">
                  <span className="text-mist-500">{t("launch.resultToken")}</span>
                  <AddressLink address={activeRecord.token} />
                </div>
                <div className="row">
                  <span className="text-mist-500">{t("launch.resultCurve")}</span>
                  <AddressLink address={activeRecord.curve} />
                </div>
                <div className="row">
                  <span className="text-mist-500">{t("launch.resultConfig")}</span>
                  <span className="font-mono text-[12px]">#{activeRecord.configId.toString()}</span>
                </div>
                <div className="row">
                  <span className="text-mist-500">{t("common.address")}</span>
                  <a
                    className="font-mono text-[11px] text-violet-400 hover:underline"
                    href={explorerAddress(activeRecord.token)}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {shortAddress(activeRecord.token, 6)} ↗
                  </a>
                </div>
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                <button type="button" className="btn-primary !py-2 !text-[12px]" onClick={() => setTab("trade")}>
                  {t("launch.tradeNow")}
                </button>
                <button type="button" className="btn !py-2 !text-[12px]" onClick={() => setTab("vault")}>
                  {t("launch.vaultNow")}
                </button>
              </div>
            </section>
          ) : null}

          <div className="rounded-xl border border-white/[0.06] bg-ink-900/40 p-3.5">
            <div className="text-[10px] font-semibold uppercase tracking-[0.16em] text-mist-500">{t("protocol.blocked")}</div>
            <p className="mt-1 text-[11px] leading-relaxed text-mist-500">{t("protocol.blockedText")}</p>
            <div className="mt-2 font-mono text-[10px] text-mist-500/80">
              #{BLOCKED_CONFIG.configId.toString()} · {shortHash(BLOCKED_CONFIG.configHash, 8)} · {shortAddress(BLOCKED_CONFIG.registry)}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
