import { CAMS, elevationMeters } from "../cams";
import { fetchSnotel } from "./snotel";

// Conservative Colorado powder adjustment on Open-Meteo's snowfall (which assumes
// a flat ~7:1 wet-snow ratio). Only scales when Open-Meteo already predicts snow
// (snowfall > 0), so borderline rain is never turned into snow.
function coloradoScale(tempF) {
  if (!Number.isFinite(tempF)) return 1.2;
  if (tempF <= 19) return 1.5;
  if (tempF <= 29) return 1.3;
  return 1.0;
}

// Combines:
// 1. USDA SNOTEL measured 24h snow depth (where a nearby station exists) -> used
//    silently for accurate storm sorting and shown inside the tap-to-zoom lightbox.
// 2. Open-Meteo hourly forecast with Colorado temperature-adjusted snow ratio ->
//    powers Next 24h forecast pills and acts as fallback for sorting.
export async function fetchSnow() {
  const cams = CAMS.filter((c) => Number.isFinite(c.lat) && Number.isFinite(c.lon));
  const elevations = cams.map((c) => elevationMeters(c) ?? "nan");
  const url =
    `https://api.open-meteo.com/v1/forecast?latitude=${cams.map((c) => c.lat).join(",")}` +
    `&longitude=${cams.map((c) => c.lon).join(",")}&elevation=${elevations.join(",")}` +
    `&hourly=snowfall,temperature_2m&past_days=1&forecast_days=2` +
    `&precipitation_unit=inch&temperature_unit=fahrenheit&timezone=UTC`;

  const [snotel, meteo] = await Promise.all([
    fetchSnotel(),
    fetch(url, { signal: AbortSignal.timeout(8000), cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null),
  ]);

  const nowMs = Date.now();
  const pastCutoff = nowMs - 24 * 3600 * 1000;
  const futureCutoff = nowMs + 24 * 3600 * 1000;
  const snow = {};
  const forecast = {};

  if (meteo) {
    const locations = Array.isArray(meteo) ? meteo : [meteo];
    cams.forEach((cam, i) => {
      const loc = locations[i];
      if (!loc?.hourly?.time) return;
      let past = 0;
      let next = 0;
      loc.hourly.time.forEach((t, j) => {
        const ms = Date.parse(t + "Z");
        const raw = loc.hourly.snowfall?.[j] || 0;
        if (raw <= 0) return;
        const scaled = raw * coloradoScale(loc.hourly.temperature_2m?.[j]);
        if (ms > pastCutoff && ms <= nowMs) past += scaled;
        else if (ms > nowMs && ms <= futureCutoff) next += scaled;
      });
      snow[cam.id] = Math.round(past * 10) / 10;
      forecast[cam.id] = Math.round(next * 10) / 10;
    });
  }

  // Prefer real measured SNOTEL 24h snowfall for sorting wherever a close station exists.
  for (const [id, reading] of Object.entries(snotel)) {
    snow[id] = reading.delta24h;
  }

  return {
    snow,
    forecast,
    snotel,
    fetchedAt: new Date(nowMs).toISOString(),
    ...(meteo ? {} : { error: "open-meteo unavailable" }),
  };
}
