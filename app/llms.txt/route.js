import { CAMS } from "../cams";
import { SITE_URL, RESORTS, PASS_KEYS, PASS_META, NO_STAKE_RESORTS } from "../lib/resorts";

export const dynamic = "force-static";

export function GET() {
  const lines = [
    "# SummitCams",
    "",
    `> Live snow stake webcams from ${RESORTS.length} Colorado ski resorts (${CAMS.length} cameras total) on one fast page, paired with hourly USDA SNOTEL snowfall readings, daily stake clear times, and elevation-adjusted 24-hour forecasts.`,
    "",
    "## Core Pages",
    "",
    `- [All Colorado Snow Stake Cams](${SITE_URL}/): Live feed of all ${CAMS.length} snow stake cameras ordered by Denver-local popularity.`,
    `- [Colorado Snow Stake Directory & Clear Times](${SITE_URL}/resorts): Full comparison table of all ${RESORTS.length} resorts with pass access, elevation, daily clear times, paired SNOTEL stations, resorts without snow stakes, and FAQs.`,
    ...PASS_KEYS.map(
      (key) =>
        `- [${PASS_META[key].name} Colorado Snow Stakes](${SITE_URL}${PASS_META[key].path}): ${PASS_META[key].subtitle}`
    ),
    `- [TV View](${SITE_URL}/whiteroom): Full-screen castable snow stake wall for Apple TV, AirPlay, and Chromecast.`,
    "",
    "## Colorado Resort Snow Stakes",
    "",
    ...RESORTS.map((r) => {
      const details = [
        `${r.passLabel} Pass${r.passNote ? " (7-day partner)" : ""}`,
        r.region,
        r.elevation,
        r.stakeClear ? `Cleared ${r.stakeClear} MT` : "Clear time not published",
        r.snotel ? `SNOTEL: ${r.snotel.name} (${r.snotel.elev})` : "Open-Meteo model",
      ];
      return `- [${r.name} Snow Stake Cam](${SITE_URL}/resort/${r.slug}): ${details.join(" | ")}`;
    }),
    "",
    "## Colorado Ski Areas Without a Snow Stake Webcam",
    "",
    ...NO_STAKE_RESORTS.map((r) => `- ${r.name} (${r.region}): ${r.reason}`),
    "",
  ];

  return new Response(lines.join("\n"), {
    status: 200,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=3600, s-maxage=86400",
    },
  });
}
