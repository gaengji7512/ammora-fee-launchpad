"use client";

import { createContext, useCallback, useContext, useMemo, useState } from "react";
import type { ReactNode } from "react";
import type { Address } from "viem";

export type AppTab = "launch" | "trade" | "vault" | "protocol";

export type LaunchRecord = {
  name: string;
  symbol: string;
  token: Address;
  curve: Address;
  configId: bigint;
  metadataURI: string;
  createdAt: number;
};

export type PreflightEntry = {
  id: string;
  title: string;
  kind: "config-registration" | "launch" | "swap" | "approval" | "vault-create" | "vault-fund" | "vault-claim";
  at: number;
  plan: unknown;
  extra?: Record<string, unknown>;
};

type AppStateValue = {
  tab: AppTab;
  setTab: (tab: AppTab) => void;
  launch: LaunchRecord | null;
  setLaunch: (launch: LaunchRecord | null) => void;
  preflight: PreflightEntry | null;
  publishPreflight: (entry: Omit<PreflightEntry, "at">) => void;
  clearPreflight: () => void;
};

const AppStateContext = createContext<AppStateValue | null>(null);

export function AppStateProvider({ children }: { children: ReactNode }) {
  const [tab, setTab] = useState<AppTab>("launch");
  const [launch, setLaunch] = useState<LaunchRecord | null>(null);
  const [preflight, setPreflight] = useState<PreflightEntry | null>(null);

  const publishPreflight = useCallback((entry: Omit<PreflightEntry, "at">) => {
    setPreflight({ ...entry, at: Date.now() });
  }, []);

  const clearPreflight = useCallback(() => setPreflight(null), []);

  const value = useMemo(
    () => ({ tab, setTab, launch, setLaunch, preflight, publishPreflight, clearPreflight }),
    [clearPreflight, launch, preflight, publishPreflight, tab],
  );

  return <AppStateContext.Provider value={value}>{children}</AppStateContext.Provider>;
}

export function useAppState(): AppStateValue {
  const context = useContext(AppStateContext);
  if (!context) throw new Error("useAppState must be used inside AppStateProvider");
  return context;
}
