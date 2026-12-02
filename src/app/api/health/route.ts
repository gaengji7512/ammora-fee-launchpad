export const dynamic = "force-dynamic";

export async function GET() {
  return Response.json(
    { status: "ok", app: "splitpad", sdk: "0.3.9", chainId: 91342 },
    { headers: { "Cache-Control": "no-store" } },
  );
}
