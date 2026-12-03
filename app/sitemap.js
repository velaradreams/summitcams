import { SITE_URL, PASS_KEYS, RESORTS } from "./lib/resorts";

export default function sitemap() {
  return [
    { url: `${SITE_URL}/`, changeFrequency: "hourly", priority: 1 },
    { url: `${SITE_URL}/resorts`, changeFrequency: "daily", priority: 0.9 },
    ...PASS_KEYS.map((key) => ({
      url: `${SITE_URL}/${key}`,
      changeFrequency: "hourly",
      priority: 0.9,
    })),
    ...RESORTS.map((r) => ({
      url: `${SITE_URL}/resort/${r.slug}`,
      changeFrequency: "hourly",
      priority: 0.8,
    })),
    { url: `${SITE_URL}/whiteroom`, changeFrequency: "hourly", priority: 0.6 },
  ];
}
