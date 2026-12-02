/**
 * Same-origin JSON-RPC proxy to GIWA Sepolia.
 *
 * The browser talks to this route instead of the public RPC directly, so the app
 * works without CORS surprises and the upstream endpoint stays configurable
 * server-side (GIWA_RPC_URL). It forwards JSON-RPC bodies only, never credentials.
 */
export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const UPSTREAM = process.env.GIWA_RPC_URL?.trim() || "https://sepolia-rpc.giwa.io";

const MAX_BODY_BYTES = 128 * 1024;

export async function POST(request: Request) {
  const raw = await request.text();
  if (raw.length > MAX_BODY_BYTES) {
    return Response.json({ error: "request body too large" }, { status: 413 });
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return Response.json({ error: "invalid JSON body" }, { status: 400 });
  }

  const isBatch = Array.isArray(parsed);
  const entries = isBatch ? (parsed as unknown[]) : [parsed];
  const valid = entries.every(
    (entry) =>
      typeof entry === "object" &&
      entry !== null &&
      typeof (entry as { method?: unknown }).method === "string",
  );
  if (!valid) {
    return Response.json({ error: "not a JSON-RPC request" }, { status: 400 });
  }

  try {
    const upstream = await fetch(UPSTREAM, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: raw,
      cache: "no-store",
      signal: AbortSignal.timeout(45_000),
    });
    const text = await upstream.text();
    return new Response(text, {
      status: upstream.status,
      headers: {
        "content-type": "application/json",
        "Cache-Control": "no-store",
      },
    });
  } catch {
    return Response.json(
      { jsonrpc: "2.0", id: null, error: { code: -32603, message: "GIWA RPC unavailable" } },
      { status: 502, headers: { "Cache-Control": "no-store" } },
    );
  }
}

export async function GET() {
  try {
    const started = Date.now();
    const upstream = await fetch(UPSTREAM, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "eth_chainId", params: [] }),
      cache: "no-store",
      signal: AbortSignal.timeout(15_000),
    });
    const payload = (await upstream.json()) as { result?: string; error?: { message?: string } };
    const chainId = payload.result ? Number.parseInt(payload.result, 16) : null;
    return Response.json(
      { upstream: new URL(UPSTREAM).host, chainId, latencyMs: Date.now() - started, error: payload.error?.message ?? null },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    return Response.json({ upstream: "unreachable", chainId: null }, { status: 502 });
  }
}
