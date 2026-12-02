import { formatUnits } from "viem";

/** Formats a raw token amount with grouping and a bounded number of decimals. */
export function formatAmount(value: bigint, decimals: number, maxFractionDigits = 6): string {
  const raw = formatUnits(value, decimals);
  const negative = raw.startsWith("-");
  const unsigned = negative ? raw.slice(1) : raw;
  const [whole, fraction = ""] = unsigned.split(".");
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  if (!fraction) return `${negative ? "-" : ""}${grouped}`;
  const trimmed = fraction.slice(0, maxFractionDigits).replace(/0+$/, "");
  return `${negative ? "-" : ""}${grouped}${trimmed ? `.${trimmed}` : ""}`;
}

/** Compact display for very large or very small numbers (prices). */
export function formatPrice(value: number): string {
  if (!Number.isFinite(value) || value === 0) return "0";
  if (value >= 1000) return value.toLocaleString("en-US", { maximumFractionDigits: 2 });
  if (value >= 1) return value.toFixed(4);
  if (value >= 0.0001) return value.toFixed(8);
  return value.toExponential(3);
}

export function formatBps(bps: number): string {
  return `${(bps / 100).toFixed(2).replace(/\.00$/, "")}%`;
}

export function shortAddress(address: string, size = 4): string {
  if (!address) return "";
  return `${address.slice(0, 2 + size)}…${address.slice(-size)}`;
}

export function shortHash(hash: string, size = 6): string {
  return `${hash.slice(0, 2 + size)}…${hash.slice(-size)}`;
}

export function formatDateTime(timestampMs: number): string {
  return new Date(timestampMs).toLocaleTimeString([], { hour12: false });
}

export const deadlineFromNow = (seconds = 900) => BigInt(Math.floor(Date.now() / 1000) + seconds);

export function parseDecimalToRaw(input: string, decimals: number): bigint | null {
  const trimmed = input.trim().replace(/,/g, "");
  if (!/^\d*(\.\d*)?$/.test(trimmed) || trimmed === "" || trimmed === ".") return null;
  const [whole, fraction = ""] = trimmed.split(".");
  if (fraction.length > decimals) return null;
  const padded = fraction.padEnd(decimals, "0");
  try {
    return BigInt(`${whole || "0"}${padded}`);
  } catch {
    return null;
  }
}

export function errorMessage(error: unknown): string {
  if (typeof error === "string") return error;
  if (error && typeof error === "object") {
    const candidate = error as { shortMessage?: string; message?: string; details?: string };
    const text = candidate.shortMessage || candidate.message || candidate.details;
    if (text) return text.split("\n")[0].slice(0, 240);
  }
  return "Unexpected error";
}

/** Human price (quote per whole base token) from a Q64.64 sqrt price, for display only. */
export function humanPrice(sqrtPriceX64: bigint, baseDecimals: number, quoteDecimals: number): number {
  const sqrt = Number(sqrtPriceX64) / 2 ** 64;
  const rawPrice = sqrt * sqrt;
  return rawPrice * 10 ** (baseDecimals - quoteDecimals);
}
