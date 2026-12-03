import { CAMS } from "../cams";

// Fetch hourly snow depth (SNWD) for all mapped Colorado SNOTEL stations in one
// single batched NRCS AWDB REST API request. Uses 3-hour median smoothing to
// reject ultrasonic wind spikes, and compares the peak of the last 12 hours
// against the 24h-ago baseline so midday settling doesn't erase overnight dumps.
// Strict 2.5s timeout + silent empty fallback so NRCS hiccups never slow SSR.

function median(arr) {
  const s = [...arr].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

function smooth3(vals) {
  return vals.map((_, i) => {
    const win = vals.slice(Math.max(0, i - 1), Math.min(vals.length, i + 2));
    return median(win);
  });
}

function fmtMountainDate(ms) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Denver",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(ms));
  const get = (t) => parts.find((p) => p.type === t)?.value || "00";
  return `${get("year")}-${get("month")}-${get("day")} ${get("hour")}:00`;
}

export async function fetchSnotel() {
  const mapped = CAMS.filter((c) => c.snotel?.id);
  const uniqueIds = [...new Set(mapped.map((c) => c.snotel.id))];
  if (uniqueIds.length === 0) return {};

  const now = Date.now();
  const begin = fmtMountainDate(now - 26 * 3600 * 1000);
  const end = fmtMountainDate(now + 2 * 3600 * 1000);
  const url =
    `https://wcc.sc.egov.usda.gov/awdbRestApi/services/v1/data` +
    `?stationTriplets=${encodeURIComponent(uniqueIds.join(","))}` +
    `&elements=SNWD&duration=HOURLY` +
    `&beginDate=${encodeURIComponent(begin)}&endDate=${encodeURIComponent(end)}`;

  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(2500), cache: "no-store" });
    if (!res.ok) return {};
    const stations = await res.json();
    if (!Array.isArray(stations)) return {};

    const byTriplet = {};
    for (const s of stations) {
      const raw = (s.data?.[0]?.values || [])
        .map((v) => v.value)
        .filter((v) => typeof v === "number" && Number.isFinite(v) && v >= 0 && v < 400);
      if (raw.length < 4) continue;
      const smoothed = smooth3(raw);
      const baseline = smoothed[0];
      const recent12 = smoothed.slice(-Math.min(12, smoothed.length));
      const peakRecent = Math.max(...recent12);
      const latest = smoothed[smoothed.length - 1];
      const delta24h = Math.max(0, Math.round(peakRecent - baseline));
      byTriplet[s.stationTriplet] = { delta24h, depth: Math.round(latest) };
    }

    const out = {};
    for (const cam of mapped) {
      const reading = byTriplet[cam.snotel.id];
      if (!reading) continue;
      out[cam.id] = {
        ...reading,
        name: cam.snotel.name,
        elev: cam.snotel.elev,
      };
    }
    return out;
  } catch {
    return {};
  }
}
