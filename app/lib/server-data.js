import { unstable_cache } from "next/cache";
import { checkAllCams } from "./health";
import { fetchSnow } from "./snow";

// Cached server-side lookups so SSR / ISR renders the full cam list on the
// first byte without blocking visitors on 20+ upstream checks or Open-Meteo.
const cachedStatuses = unstable_cache(
  async () => checkAllCams(),
  ["summitcams-statuses-v1"],
  { revalidate: 180 }
);

const cachedSnow = unstable_cache(
  async () => fetchSnow(),
  ["summitcams-snow-v2"],
  { revalidate: 1800 }
);

export async function getInitialPageData() {
  // Race against a tight ceiling on cold builds so a slow upstream never hangs SSR.
  const withTimeout = (p, fallback, ms) =>
    Promise.race([p.catch(() => fallback), new Promise((r) => setTimeout(() => r(fallback), ms))]);

  const [statuses, snowData] = await Promise.all([
    withTimeout(cachedStatuses(), {}, 4500),
    withTimeout(cachedSnow(), { snow: {}, forecast: {}, snotel: {} }, 3500),
  ]);

  return {
    statuses,
    snow: snowData.snow || {},
    forecast: snowData.forecast || {},
    snotel: snowData.snotel || {},
    initialBucket: Math.floor(Date.now() / 60000),
  };
}
