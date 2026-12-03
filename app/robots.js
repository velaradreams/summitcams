import { SITE_URL } from "./lib/resorts";

const ALLOW = ["/", "/api/cam"];
const DISALLOW = ["/api/status", "/api/snow", "/api/health"];

const BOTS = [
  "*",
  "Googlebot",
  "Bingbot",
  "OAI-SearchBot",
  "GPTBot",
  "ClaudeBot",
  "PerplexityBot",
];

export default function robots() {
  return {
    rules: BOTS.map((userAgent) => ({
      userAgent,
      allow: ALLOW,
      disallow: DISALLOW,
    })),
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
