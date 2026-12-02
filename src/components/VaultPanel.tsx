"use client";

import { useCallback, useMemo, useState } from "react";
import { AFSClient, AFSFactoryClient, planERC20Approvals } from "@ammora-protocol/sdk";
import type { DFSRecipientShare } from "@ammora-protocol/sdk";
import { erc20Abi, getAddress, isAddress, type Address } from "viem";
import { useI18n } from "@/lib/i18n";
import { useWallet } from "@/lib/wallet";
import { useAppState } from "@/lib/app-state";
import { CLIENT_OPTIONS, FEE_SHARING_FACTORY, WETH } from "@/lib/ammora";
import { explorerTx, publicClient } from "@/lib/chain";
import { errorMessage, formatAmount, parseDecimalToRaw, shortAddress, shortHash } from "@/lib/format";
import { AddressLink, AddressRow, Banner, Kpi, Pill, SectionTitle, Spinner } from "@/components/ui";

type VaultState = Awaited<ReturnType<AFSClient["getState"]>>;

type Row = { id: string; recipient: string; weight: string };

const randomSalt = () => {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return `0x${Array.from(bytes)
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("")}` as `0x${string}`;
};

export function VaultPanel() {
  const { t } = useI18n();
  const { address, sendPlan } = useWallet();
  const { launch, publishPreflight } = useAppState();

  const [mode, setMode] = useState<"create" | "manage">("create");

  // Create state
  const [feeToken, setFeeToken] = useState<string>(WETH);
  const [baseToken, setBaseToken] = useState<string>(launch?.token ?? WETH);
  const [rows, setRows] = useState<Row[]>([
    { id: "a", recipient: "", weight: "50" },
    { id: "b", recipient: "", weight: "50" },
  ]);
  const [salt, setSalt] = useState<`0x${string}`>(randomSalt);
  const [preflight, setPreflight] = useState<Awaited<ReturnType<AFSFactoryClient["planCreateVault"]>> | null>(null);
  const [createdVault, setCreatedVault] = useState<string | null>(null);
  const [createBusy, setCreateBusy] = useState<null | "preflight" | "create">(null);
  const [createError, setCreateError] = useState<string | null>(null);

  // Manage state
  const [vaultInput, setVaultInput] = useState(launch ? "" : "");
  const [vault, setVault] = useState<VaultState | null>(null);
  const [vaultAddress, setVaultAddress] = useState<Address | null>(null);
  const [manageBusy, setManageBusy] = useState<null | "load" | "fund" | "claim">(null);
  const [manageError, setManageError] = useState<string | null>(null);
  const [fundAmount, setFundAmount] = useState("0.01");
  const [claimPreview, setClaimPreview] = useState<bigint | null>(null);
  const [manageTx, setManageTx] = useState<string | null>(null);

  const totalWeight = useMemo(
    () => rows.reduce((sum, row) => sum + (Number.isFinite(Number(row.weight)) ? Number(row.weight) : 0), 0),
    [rows],
  );

  const addRow = () => {
    if (rows.length >= 5) return;
    setRows((current) => [
      ...current,
      { id: crypto.randomUUID(), recipient: "", weight: "10" },
    ]);
    setPreflight(null);
  };

  const removeRow = (id: string) => {
    if (rows.length <= 2) return;
    setRows((current) => current.filter((row) => row.id !== id));
    setPreflight(null);
  };

  const updateRow = (id: string, patch: Partial<Row>) => {
    setRows((current) => current.map((row) => (row.id === id ? { ...row, ...patch } : row)));
    setPreflight(null);
  };

  const runCreatePreflight = async () => {
    setCreateError(null);
    if (!address) {
      setCreateError(t("launch.needWallet"));
      return;
    }
    if (!isAddress(feeToken) || !isAddress(baseToken)) {
      setCreateError(t("vault.recipientsError"));
      return;
    }
    const shares: DFSRecipientShare[] = [];
    for (const row of rows) {
      if (!isAddress(row.recipient)) {
        setCreateError(t("vault.recipientsError"));
        return;
      }
      const weight = Number(row.weight);
      if (!Number.isInteger(weight) || weight <= 0) {
        setCreateError(t("vault.weightsError"));
        return;
      }
      shares.push({ recipient: getAddress(row.recipient.toLowerCase()), share: BigInt(weight) });
    }
    if (shares.length < 2 || shares.length > 5) {
      setCreateError(t("vault.recipientsError"));
      return;
    }
    setCreateBusy("preflight");
    try {
      const factory = new AFSFactoryClient(publicClient, FEE_SHARING_FACTORY, CLIENT_OPTIONS);
      const plan = await factory.planCreateVault({
        owner: address,
        token: getAddress(feeToken.toLowerCase()),
        base: getAddress(baseToken.toLowerCase()),
        recipients: shares,
        userSalt: salt,
      });
      setPreflight(plan);
      publishPreflight({
        id: `vault-create-${Date.now()}`,
        kind: "vault-create",
        title: "AFS · Vault creation",
        plan,
        extra: {
          recipients: shares.map((share) => ({ recipient: share.recipient, weight: share.share.toString() })),
          token: feeToken,
          base: baseToken,
          userSalt: salt,
        },
      });
    } catch (caught) {
      setCreateError(errorMessage(caught));
    } finally {
      setCreateBusy(null);
    }
  };

  const createVault = async () => {
    if (!preflight) return;
    if (!preflight.ready) {
      setCreateError(preflight.issues.join(" · ") || t("common.notReady"));
      return;
    }
    setCreateBusy("create");
    setCreateError(null);
    try {
      const { hash } = await sendPlan(preflight.transaction);
      setCreatedVault(preflight.predictedVault);
      setVaultInput(preflight.predictedVault);
      setManageTx(hash);
    } catch (caught) {
      setCreateError(errorMessage(caught));
    } finally {
      setCreateBusy(null);
    }
  };

  const loadVault = useCallback(async () => {
    if (!isAddress(vaultInput)) {
      setManageError("Enter a valid vault address.");
      return;
    }
    const target = getAddress(vaultInput.toLowerCase());
    setManageBusy("load");
    setManageError(null);
    setClaimPreview(null);
    try {
      const client = new AFSClient(publicClient, target, CLIENT_OPTIONS);
      const state = await client.getState();
      setVault(state);
      setVaultAddress(target);
    } catch (caught) {
      setVault(null);
      setVaultAddress(null);
      setManageError(errorMessage(caught));
    } finally {
      setManageBusy(null);
    }
  }, [vaultInput]);

  const tokenDecimals = 18;

  const fundVault = async () => {
    if (!vaultAddress || !address) return;
    const amountRaw = parseDecimalToRaw(fundAmount, tokenDecimals);
    if (!amountRaw || amountRaw <= 0n) {
      setManageError(t("launch.invalidTarget"));
      return;
    }
    setManageBusy("fund");
    setManageError(null);
    setManageTx(null);
    try {
      const client = new AFSClient(publicClient, vaultAddress, CLIENT_OPTIONS);
      const plan = await client.planCappedDirectFundingWithApproval(amountRaw);
      publishPreflight({
        id: `vault-fund-${Date.now()}`,
        kind: "vault-fund",
        title: "AFS · Capped funding",
        plan,
        extra: { vault: vaultAddress, amountRaw: amountRaw.toString() },
      });
      const approvals = await planERC20Approvals(publicClient, address, plan.approvalRequirements);
      for (const approval of approvals) {
        for (const transaction of approval.transactions) {
          await sendPlan(transaction);
        }
      }
      const { hash } = await sendPlan(plan.transaction);
      setManageTx(hash);
      await loadVault();
    } catch (caught) {
      setManageError(errorMessage(caught));
    } finally {
      setManageBusy(null);
    }
  };

  const previewClaim = async () => {
    if (!vaultAddress || !address || !vault) return;
    const index = vault.recipients.findIndex(
      (recipient) => recipient.recipient.toLowerCase() === address.toLowerCase(),
    );
    if (index < 0) {
      setManageError(t("vault.recipientNotYou"));
      return;
    }
    setManageBusy("claim");
    setManageError(null);
    try {
      const client = new AFSClient(publicClient, vaultAddress, CLIENT_OPTIONS);
      const preview = await client.getClaimPreview(index);
      setClaimPreview(preview.grossAmount);
      const transaction = client.planClaim(index, address);
      publishPreflight({
        id: `vault-claim-${Date.now()}`,
        kind: "vault-claim",
        title: "AFS · Claim",
        plan: transaction,
        extra: { vault: vaultAddress, index, grossAmount: preview.grossAmount.toString() },
      });
      if (preview.grossAmount === 0n) {
        setManageError(t("vault.claimZero"));
        return;
      }
      const { hash } = await sendPlan(transaction);
      setManageTx(hash);
      await loadVault();
    } catch (caught) {
      setManageError(errorMessage(caught));
    } finally {
      setManageBusy(null);
    }
  };

  const myIndex = vault && address
    ? vault.recipients.findIndex((recipient) => recipient.recipient.toLowerCase() === address.toLowerCase())
    : -1;

  return (
    <div className="space-y-5">
      <SectionTitle eyebrow="AFS · immutable fee vault" title={t("vault.title")} subtitle={t("vault.subtitle")} />

      <div className="flex gap-1 rounded-xl border border-white/[0.06] bg-ink-900/40 p-1">
        <button
          type="button"
          className={`tab ${mode === "create" ? "tab-active" : ""}`}
          onClick={() => setMode("create")}
        >
          {t("vault.create")}
        </button>
        <button
          type="button"
          className={`tab ${mode === "manage" ? "tab-active" : ""}`}
          onClick={() => setMode("manage")}
        >
          {t("vault.manage")}
        </button>
      </div>

      <Banner tone="info">{t("vault.sourceNote")}</Banner>

      {mode === "create" ? (
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)]">
          <section className="card p-4 sm:p-5">
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="label" htmlFor="fee-token">
                  {t("vault.feeToken")}
                </label>
                <input
                  id="fee-token"
                  className="field-mono"
                  value={feeToken}
                  onChange={(event) => {
                    setFeeToken(event.target.value);
                    setPreflight(null);
                  }}
                />
              </div>
              <div>
                <label className="label" htmlFor="base-token">
                  {t("vault.baseToken")}
                </label>
                <input
                  id="base-token"
                  className="field-mono"
                  value={baseToken}
                  onChange={(event) => {
                    setBaseToken(event.target.value);
                    setPreflight(null);
                  }}
                />
              </div>
            </div>
            <p className="mt-1.5 text-[11px] text-mist-500">{t("vault.baseTokenHint")}</p>
            {launch ? (
              <button
                type="button"
                className="mt-1 text-[11px] text-violet-400 hover:text-violet-300"
                onClick={() => {
                  setBaseToken(launch.token);
                  setPreflight(null);
                }}
              >
                {t("launch.resultToken")}: {launch.symbol} →
              </button>
            ) : null}

            <div className="mt-5 flex items-center justify-between">
              <h4 className="text-[12px] font-semibold uppercase tracking-[0.16em] text-mist-300">
                {t("vault.recipients")}
              </h4>
              <div className="flex items-center gap-2">
                <span className="text-[11px] text-mist-500">
                  {t("vault.totalWeight")}: <span className="font-mono text-mist-300">{totalWeight}</span>
                </span>
                <button type="button" className="btn-ghost !px-2 !py-1 text-[11px]" onClick={addRow} disabled={rows.length >= 5}>
                  + {t("vault.addRecipient")}
                </button>
              </div>
            </div>

            <div className="mt-3 space-y-2">
              {rows.map((row, index) => (
                <div key={row.id} className="flex items-center gap-2">
                  <span className="w-5 text-center font-mono text-[11px] text-mist-500">{index}</span>
                  <input
                    className="field font-mono text-[12px]"
                    placeholder="0x…"
                    value={row.recipient}
                    onChange={(event) => updateRow(row.id, { recipient: event.target.value })}
                  />
                  <input
                    className="field-mono !w-24 text-center"
                    value={row.weight}
                    inputMode="numeric"
                    onChange={(event) => updateRow(row.id, { weight: event.target.value })}
                  />
                  <button
                    type="button"
                    className="btn-ghost !px-2 !py-1 text-[11px] text-mist-500"
                    onClick={() => removeRow(row.id)}
                    disabled={rows.length <= 2}
                    title={t("vault.removeRecipient")}
                  >
                    ✕
                  </button>
                </div>
              ))}
            </div>
            <p className="mt-2 text-[11px] text-mist-500">
              {rows.length}/5 · {t("vault.recipients")}
            </p>

            <div className="mt-4 flex items-center justify-between gap-2">
              <span className="mono-xs">salt {shortHash(salt, 6)}</span>
              <button
                type="button"
                className="btn-ghost !px-2 !py-1 text-[11px]"
                onClick={() => {
                  setSalt(randomSalt());
                  setPreflight(null);
                }}
              >
                ↻ salt
              </button>
            </div>

            <div className="mt-4 flex flex-wrap gap-2">
              <button
                type="button"
                className="btn-primary"
                onClick={() => void runCreatePreflight()}
                disabled={!address || createBusy !== null}
              >
                {createBusy === "preflight" ? <Spinner /> : null}
                {t("vault.createPreflight")}
              </button>
              <button
                type="button"
                className="btn-mint"
                onClick={() => void createVault()}
                disabled={!preflight?.ready || createBusy !== null || Boolean(createdVault)}
              >
                {createBusy === "create" ? <Spinner /> : null}
                {t("vault.createSign")}
              </button>
            </div>

            {createError ? (
              <div className="mt-3">
                <Banner tone="error">{createError}</Banner>
              </div>
            ) : null}
          </section>

          <section className="card p-4 sm:p-5">
            <h3 className="mb-3 text-[13px] font-semibold uppercase tracking-[0.16em] text-mist-300">
              {t("common.preflight")}
            </h3>
            {!preflight ? (
              <p className="rounded-xl border border-dashed border-white/10 px-3 py-6 text-center text-[12px] text-mist-500">
                {t("preflight.empty")}
              </p>
            ) : (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-2">
                  <Pill state={preflight.ready ? "ok" : "warn"}>
                    {preflight.ready ? t("common.ready") : t("common.notReady")}
                  </Pill>
                  <span className="chip">
                    {t("vault.policySupported")}: {preflight.tokenPolicy.supported ? "yes" : "no"}
                  </span>
                  <span className="chip">
                    {t("vault.policyKind")}: {preflight.tokenPolicy.kind}
                  </span>
                </div>
                <div className="space-y-0">
                  <AddressRow label={t("vault.predicted")} address={preflight.predictedVault} />
                  <AddressRow label={t("vault.existing")} address={preflight.existingVault} />
                  <AddressRow label={t("common.recipient")} address={preflight.expectedSender} />
                </div>
                {preflight.issues.length > 0 ? (
                  <Banner tone="warn" title={t("common.issues")}>
                    <ul className="list-disc pl-4">
                      {preflight.issues.map((issue) => (
                        <li key={issue}>{issue}</li>
                      ))}
                    </ul>
                  </Banner>
                ) : null}
                {createdVault ? (
                  <div className="rounded-xl border border-mint-500/20 bg-mint-500/[0.06] px-3 py-2 text-[12px] text-mint-300">
                    <div className="flex items-center justify-between gap-2">
                      <span>{t("common.done")}</span>
                      <AddressLink address={createdVault} />
                    </div>
                    {manageTx ? (
                      <a className="mt-1 block text-[11px] text-mint-400 hover:underline" href={explorerTx(manageTx)} target="_blank" rel="noreferrer">
                        {shortHash(manageTx)} ↗
                      </a>
                    ) : null}
                    <button
                      type="button"
                      className="mt-2 text-[11px] text-violet-400 hover:text-violet-300"
                      onClick={() => {
                        setVaultInput(createdVault);
                        setMode("manage");
                        setManageError(null);
                      }}
                    >
                      {t("vault.manage")} →
                    </button>
                  </div>
                ) : null}
              </div>
            )}
          </section>
        </div>
      ) : (
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <section className="card p-4 sm:p-5">
            <label className="label" htmlFor="vault-address">
              {t("vault.vaultAddress")}
            </label>
            <div className="flex gap-2">
              <input
                id="vault-address"
                className="field-mono"
                placeholder="0x…"
                value={vaultInput}
                onChange={(event) => setVaultInput(event.target.value)}
              />
              <button type="button" className="btn" onClick={() => void loadVault()} disabled={manageBusy !== null}>
                {manageBusy === "load" ? <Spinner /> : null}
                {t("vault.load")}
              </button>
            </div>

            {vault ? (
              <div className="mt-4 space-y-2.5">
                <div className="grid grid-cols-2 gap-2">
                  <Kpi label={t("vault.totalFunded")} value={formatAmount(vault.totalFunded, tokenDecimals, 4)} />
                  <Kpi label={t("vault.totalClaimed")} value={formatAmount(vault.totalClaimed, tokenDecimals, 4)} />
                  <Kpi label={t("vault.liability")} value={formatAmount(vault.liveLiability, tokenDecimals, 4)} />
                  <Kpi label={t("vault.totalWeight")} value={vault.totalShare.toString()} />
                </div>
                <div className="space-y-0">
                  <AddressRow label={t("vault.owner")} address={vault.owner} />
                  <AddressRow label={t("vault.feeToken")} address={vault.token} />
                  <AddressRow label={t("vault.baseToken")} address={vault.base} />
                </div>
                {myIndex >= 0 ? <Pill state="ok">#{myIndex} · {t("common.you")}</Pill> : null}
              </div>
            ) : (
              <p className="mt-4 text-[12px] text-mist-500">{t("common.empty")}</p>
            )}
          </section>

          <section className="card p-4 sm:p-5">
            <h3 className="mb-3 text-[13px] font-semibold uppercase tracking-[0.16em] text-mist-300">
              {t("common.share")}
            </h3>
            {vault ? (
              <>
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-[12px]">
                    <thead>
                      <tr className="text-left text-[10px] uppercase tracking-[0.14em] text-mist-500">
                        <th className="py-2 pr-2">{t("vault.index")}</th>
                        <th className="py-2 pr-2">{t("common.recipient")}</th>
                        <th className="py-2 pr-2 text-right">{t("common.weight")}</th>
                        <th className="py-2 pr-2 text-right">{t("common.share")}</th>
                        <th className="py-2 text-right">{t("common.claimable")}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {vault.recipients.map((recipient) => {
                        const sharePct = vault.totalShare > 0n
                          ? Number((recipient.share * 10_000n) / vault.totalShare) / 100
                          : 0;
                        const mine = address && recipient.recipient.toLowerCase() === address.toLowerCase();
                        return (
                          <tr key={recipient.index} className={`border-t border-white/[0.05] ${mine ? "bg-white/[0.03]" : ""}`}>
                            <td className="py-2 pr-2 font-mono text-mist-500">{recipient.index}</td>
                            <td className="py-2 pr-2">
                              <span className="font-mono text-mist-300">{shortAddress(recipient.recipient)}</span>
                            </td>
                            <td className="py-2 pr-2 text-right font-mono text-mist-300">{recipient.share.toString()}</td>
                            <td className="py-2 pr-2 text-right font-mono text-mist-300">{sharePct.toFixed(2)}%</td>
                            <td className="py-2 text-right font-mono text-mint-400">
                              {formatAmount(recipient.claimable, tokenDecimals, 6)}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                <div className="mt-4 grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto]">
                  <div>
                    <label className="label" htmlFor="fund-amount">
                      {t("vault.fund")}
                    </label>
                    <input
                      id="fund-amount"
                      className="field-mono"
                      value={fundAmount}
                      inputMode="decimal"
                      onChange={(event) => setFundAmount(event.target.value)}
                    />
                    <p className="mt-1 text-[11px] text-mist-500">{t("vault.fundHint")}</p>
                  </div>
                  <div className="flex items-end">
                    <button
                      type="button"
                      className="btn-primary w-full"
                      onClick={() => void fundVault()}
                      disabled={!address || manageBusy !== null}
                    >
                      {manageBusy === "fund" ? <Spinner /> : null}
                      {t("vault.fundSign")}
                    </button>
                  </div>
                </div>

                <button
                  type="button"
                  className="btn-mint mt-3 w-full"
                  onClick={() => void previewClaim()}
                  disabled={!address || manageBusy !== null || myIndex < 0}
                >
                  {manageBusy === "claim" ? <Spinner /> : null}
                  {t("vault.claim")}
                </button>
                {claimPreview !== null ? (
                  <p className="mt-2 text-[11.5px] text-mist-500">
                    {t("vault.claimPreview")}:{" "}
                    <span className="font-mono text-mint-400">{formatAmount(claimPreview, tokenDecimals, 6)}</span>
                  </p>
                ) : null}
                {myIndex < 0 ? <p className="mt-2 text-[11.5px] text-amber-400">{t("vault.recipientNotYou")}</p> : null}
              </>
            ) : (
              <p className="rounded-xl border border-dashed border-white/10 px-3 py-6 text-center text-[12px] text-mist-500">
                {t("common.empty")}
              </p>
            )}

            {manageTx ? (
              <div className="mt-3 rounded-xl border border-mint-500/20 bg-mint-500/[0.06] px-3 py-2 text-[12px] text-mint-300">
                <a href={explorerTx(manageTx)} target="_blank" rel="noreferrer" className="hover:underline">
                  {t("common.done")} · {shortHash(manageTx)} ↗
                </a>
              </div>
            ) : null}
            {manageError ? (
              <div className="mt-3">
                <Banner tone="error">{manageError}</Banner>
              </div>
            ) : null}
          </section>
        </div>
      )}
    </div>
  );
}
