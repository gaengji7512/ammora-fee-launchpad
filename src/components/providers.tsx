"use client";

import type { ReactNode } from "react";
import { I18nProvider } from "@/lib/i18n";
import { WalletProvider } from "@/lib/wallet";
import { AppStateProvider } from "@/lib/app-state";

export function Providers({ children }: { children: ReactNode }) {
  return (
    <I18nProvider>
      <WalletProvider>
        <AppStateProvider>{children}</AppStateProvider>
      </WalletProvider>
    </I18nProvider>
  );
}
