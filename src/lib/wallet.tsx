"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { ReactNode } from "react";
import { createWalletClient, custom } from "viem";
import type { Address, Hash, TransactionReceipt } from "viem";
import type { AmmoraTransaction } from "@ammora-protocol/sdk";
import { GIWA_CHAIN_ID, GIWA_CHAIN_ID_HEX, GIWA_RPC_PUBLIC, GIWA_SEPOLIA, GIWA_EXPLORER, publicClient } from "./chain";

type InjectedProvider = {
  request: (args: { method: string; params?: unknown }) => Promise<unknown>;
  on?: (event: string, handler: (...args: unknown[]) => void) => void;
  removeListener?: (event: string, handler: (...args: unknown[]) => void) => void;
};

type WalletContextValue = {
  address: Address | null;
  chainId: number | null;
  balance: bigint | null;
  isConnecting: boolean;
  isCorrectChain: boolean;
  providerAvailable: boolean;
  connect: () => Promise<void>;
  disconnect: () => void;
  switchNetwork: () => Promise<void>;
  refreshBalance: () => Promise<void>;
  sendPlan: (transaction: AmmoraTransaction) => Promise<{ hash: Hash; receipt: TransactionReceipt }>;
};

const WalletContext = createContext<WalletContextValue | null>(null);

function getProvider(): InjectedProvider | null {
  if (typeof window === "undefined") return null;
  const candidate = (window as unknown as { ethereum?: InjectedProvider }).ethereum;
  return candidate && typeof candidate.request === "function" ? candidate : null;
}

const USER_REJECTED = "Request rejected in the wallet.";

function isRejection(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const code = (error as { code?: number | string }).code;
  return code === 4001 || code === "ACTION_REJECTED";
}

export function WalletProvider({ children }: { children: ReactNode }) {
  const [address, setAddress] = useState<Address | null>(null);
  const [chainId, setChainId] = useState<number | null>(null);
  const [balance, setBalance] = useState<bigint | null>(null);
  const [isConnecting, setIsConnecting] = useState(false);
  const [providerAvailable, setProviderAvailable] = useState(false);
  const providerRef = useRef<InjectedProvider | null>(null);

  const readBalance = useCallback(async (account: Address) => {
    try {
      const value = await publicClient.getBalance({ address: account });
      setBalance(value);
    } catch {
      setBalance(null);
    }
  }, []);

  const syncAccounts = useCallback(
    async (accounts: unknown) => {
      const list = Array.isArray(accounts) ? (accounts as string[]) : [];
      const first = list[0];
      if (first && /^0x[0-9a-fA-F]{40}$/.test(first)) {
        setAddress(first as Address);
        await readBalance(first as Address);
      } else {
        setAddress(null);
        setBalance(null);
      }
    },
    [readBalance],
  );

  useEffect(() => {
    const provider = getProvider();
    providerRef.current = provider;
    setProviderAvailable(Boolean(provider));
    if (!provider) return;

    let active = true;

    provider
      .request({ method: "eth_chainId" })
      .then((result) => {
        if (active && typeof result === "string") setChainId(Number.parseInt(result, 16));
      })
      .catch(() => undefined);

    provider
      .request({ method: "eth_accounts" })
      .then((accounts) => {
        if (active) void syncAccounts(accounts);
      })
      .catch(() => undefined);

    const onAccounts = (...args: unknown[]) => {
      void syncAccounts(args[0]);
    };
    const onChain = (...args: unknown[]) => {
      const value = args[0];
      if (typeof value === "string") setChainId(Number.parseInt(value, 16));
    };

    provider.on?.("accountsChanged", onAccounts);
    provider.on?.("chainChanged", onChain);
    return () => {
      active = false;
      provider.removeListener?.("accountsChanged", onAccounts);
      provider.removeListener?.("chainChanged", onChain);
    };
  }, [syncAccounts]);

  const switchNetwork = useCallback(async () => {
    const provider = providerRef.current ?? getProvider();
    if (!provider) throw new Error("No injected wallet found.");
    try {
      await provider.request({
        method: "wallet_switchEthereumChain",
        params: [{ chainId: GIWA_CHAIN_ID_HEX }],
      });
    } catch (error) {
      const code = (error as { code?: number }).code;
      if (code === 4902 || code === -32603) {
        await provider.request({
          method: "wallet_addEthereumChain",
          params: [
            {
              chainId: GIWA_CHAIN_ID_HEX,
              chainName: "GIWA Sepolia",
              nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 },
              rpcUrls: [GIWA_RPC_PUBLIC],
              blockExplorerUrls: [GIWA_EXPLORER],
            },
          ],
        });
        await provider.request({
          method: "wallet_switchEthereumChain",
          params: [{ chainId: GIWA_CHAIN_ID_HEX }],
        });
      } else if (isRejection(error)) {
        throw new Error(USER_REJECTED);
      } else {
        throw error;
      }
    }
    const updated = await provider.request({ method: "eth_chainId" });
    if (typeof updated === "string") setChainId(Number.parseInt(updated, 16));
  }, []);

  const connect = useCallback(async () => {
    const provider = providerRef.current ?? getProvider();
    if (!provider) throw new Error("No injected wallet found.");
    setIsConnecting(true);
    try {
      const accounts = await provider.request({ method: "eth_requestAccounts" });
      await syncAccounts(accounts);
      await switchNetwork();
    } catch (error) {
      if (isRejection(error)) throw new Error(USER_REJECTED);
      throw error;
    } finally {
      setIsConnecting(false);
    }
  }, [switchNetwork, syncAccounts]);

  const disconnect = useCallback(() => {
    setAddress(null);
    setBalance(null);
  }, []);

  const refreshBalance = useCallback(async () => {
    if (address) await readBalance(address);
  }, [address, readBalance]);

  const sendPlan = useCallback(
    async (transaction: AmmoraTransaction) => {
      const provider = providerRef.current ?? getProvider();
      if (!provider) throw new Error("No injected wallet found.");
      if (!address) throw new Error("Connect a wallet first.");
      if (chainId !== GIWA_CHAIN_ID) {
        await switchNetwork();
      }
      const walletClient = createWalletClient({
        account: address,
        chain: GIWA_SEPOLIA,
        transport: custom(provider),
      });
      // Simulate the exact request first; a wallet prompt never replaces preflight.
      await publicClient.call({
        account: address,
        to: transaction.to,
        data: transaction.data,
        value: transaction.value ?? 0n,
      });
      const hash = await walletClient.sendTransaction({
        account: address,
        chain: GIWA_SEPOLIA,
        to: transaction.to,
        data: transaction.data,
        value: transaction.value ?? 0n,
      });
      const receipt = await publicClient.waitForTransactionReceipt({
        hash,
        confirmations: 1,
        timeout: 180_000,
        pollingInterval: 3_000,
      });
      if (receipt.status !== "success") {
        throw new Error(`Transaction reverted: ${hash}`);
      }
      await readBalance(address);
      return { hash, receipt };
    },
    [address, chainId, readBalance, switchNetwork],
  );

  const value = useMemo<WalletContextValue>(
    () => ({
      address,
      chainId,
      balance,
      isConnecting,
      isCorrectChain: chainId === GIWA_CHAIN_ID,
      providerAvailable,
      connect,
      disconnect,
      switchNetwork,
      refreshBalance,
      sendPlan,
    }),
    [
      address,
      balance,
      chainId,
      connect,
      disconnect,
      isConnecting,
      providerAvailable,
      refreshBalance,
      sendPlan,
      switchNetwork,
    ],
  );

  return <WalletContext.Provider value={value}>{children}</WalletContext.Provider>;
}

export function useWallet(): WalletContextValue {
  const context = useContext(WalletContext);
  if (!context) throw new Error("useWallet must be used inside WalletProvider");
  return context;
}
