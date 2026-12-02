import { createPublicClient, defineChain, http } from "viem";

export const GIWA_CHAIN_ID = 91342;
export const GIWA_CHAIN_ID_HEX = "0x164ce";
export const GIWA_RPC_PUBLIC = "https://sepolia-rpc.giwa.io";
export const GIWA_EXPLORER = "https://sepolia-explorer.giwa.io";

export const GIWA_SEPOLIA = defineChain({
  id: GIWA_CHAIN_ID,
  name: "GIWA Sepolia",
  nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 },
  rpcUrls: { default: { http: ["/api/rpc"] } },
  blockExplorers: { default: { name: "GIWA Explorer", url: GIWA_EXPLORER } },
  testnet: true,
});

/** Ammora's reviewed read window on GIWA: state is read twelve blocks behind head. */
export const FINALITY_CONFIRMATIONS = 12n;

/**
 * Browser reader. It goes through the same-origin JSON-RPC proxy at /api/rpc so the
 * public endpoint never needs CORS permission and stays configurable server-side.
 * The URL is absolute in the browser because viem's HTTP transport expects one.
 */
const rpcProxyUrl =
  typeof window === "undefined" ? "/api/rpc" : `${window.location.origin}/api/rpc`;

export const publicClient = createPublicClient({
  chain: GIWA_SEPOLIA,
  transport: http(rpcProxyUrl, { retryCount: 0, timeout: 60_000 }),
});

export const explorerAddress = (address: string) => `${GIWA_EXPLORER}/address/${address}`;

export const explorerTx = (hash: string) => `${GIWA_EXPLORER}/tx/${hash}`;

export const explorerBlock = (block: bigint | number) => `${GIWA_EXPLORER}/block/${block}`;
