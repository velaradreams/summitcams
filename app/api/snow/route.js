import { fetchSnow } from "../../lib/snow";

// Cached 30 min at the CDN.
export async function GET() {
  const data = await fetchSnow();
  const hasError = Boolean(data.error);
  return new Response(JSON.stringify(data), {
    status: 200,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": hasError
        ? "public, s-maxage=300"
        : "public, max-age=300, s-maxage=1800, stale-while-revalidate=3600",
    },
  });
}

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
