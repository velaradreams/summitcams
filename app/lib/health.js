import { CAMS, upstreamUrl, upstreamHeaders, isSummer } from "../cams";

const HOUR = 3600 * 1000;
// Runs in cached background revalidation (never blocks visitors), so give slow
// international cam hosts like watch.hdrelay.io enough headroom to avoid false downs.
const TIMEOUT_MS = 7500;

// Denver wall-clock pieces for the season and stuck-camera rules.
function denverNow() {
  const now = new Date();
  const hour = Number(
    now.toLocaleString("en-US", { timeZone: "America/Denver", hour: "numeric", hourCycle: "h23" })
  );
  const date = now.toLocaleDateString("en-CA", { timeZone: "America/Denver" }); // YYYY-MM-DD
  return { hour, date };
}

// Is this frame from a camera that has stopped? Many cams pause after dark and
// pick up again in the morning, so an overnight gap is normal: only call it
// stuck if it's more than 18 hours old, or more than 4 hours old in the middle
// of the day (10 AM–4 PM Denver), when every working cam should be updating.
function isStuck(ageMs) {
  if (ageMs > 18 * HOUR) return true;
  const { hour } = denverNow();
  return hour >= 10 && hour < 16 && ageMs > 4 * HOUR;
}

// YouTube liveness from the watch page. Returns "live", "ended" (the stream is
// over for good — this video id will never come back), or "unknown".
// Conservative: bot walls / fetch failures / pages we can't read are "unknown",
// which the caller treats as ok.
async function youtubeState(videoId) {
  try {
    const res = await fetch(`https://www.youtube.com/watch?v=${videoId}`, {
      headers: upstreamHeaders("www.youtube.com"),
      signal: AbortSignal.timeout(TIMEOUT_MS),
      cache: "no-store",
    });
    if (!res.ok) {
      res.body?.cancel();
      return "unknown";
    }
    const html = await res.text();
    if (!html.includes('"videoDetails"')) return "unknown";
    if (html.includes('"isLiveNow":true') || html.includes('"isLive":true')) return "live";
    if (html.includes('"endTimestamp"')) return "ended";
    return "notlive";
  } catch {
    return "unknown";
  }
}

// A dark cam: off-season during May–November for seasonal cams, otherwise down.
// Once a resort's announced opening day (`opens`) has passed, a dark cam is
// down, not off-season — the mountain is open.
function darkState(cam, extra) {
  const opened = cam.opens && cam.opens <= denverNow().date;
  const state = cam.seasonal && isSummer() && !opened ? "offseason" : "down";
  return { state, ...extra };
}

// Check every cam's upstream. Image/timecam cams are fetched with the proxy's
// headers; YouTube cams are checked for live status; iframe cams can't be
// checked and report "ok". States: ok | offseason | down (with a reason).
export async function checkAllCams() {
  const checks = CAMS.map(async (cam) => {
    // verification: "validated" = eyeballed as a real snow-stake view;
    // "untested" = serves an image but not yet confirmed. Promote after a look.
    const v = cam.verification || "untested";
    if (cam.type === "youtube") {
      const yt = await youtubeState(cam.videoId);
      if (yt === "live" || yt === "unknown") return [cam.id, { state: "ok", verification: v }];
      // An ended stream never comes back: flag it in any month so the id gets replaced.
      if (yt === "ended")
        return [cam.id, { state: "down", reason: "ended", verification: v }];
      return [cam.id, { ...darkState(cam, { reason: "offline" }), verification: v }];
    }
    const url = upstreamUrl(cam);
    if (!url) return [cam.id, { state: "ok", verification: v }];
    const probe = async () => {
      const res = await fetch(url, {
        headers: upstreamHeaders(new URL(url).hostname),
        signal: AbortSignal.timeout(TIMEOUT_MS),
        cache: "no-store",
      });
      // Some hosts (brownrice) return 200 text/html for nonexistent cam names, and
      // HDRelay occasionally returns 200 with a 0-byte body when a cam stalls.
      // Verify it's an image and at least 1 byte arrives before cancelling the stream.
      const isImage = (res.headers.get("content-type") || "").startsWith("image/");
      const cl = res.headers.get("content-length");
      if (!res.ok || !isImage || cl === "0") {
        res.body?.cancel();
        return { ...darkState(cam, { reason: "offline", httpStatus: res.status }), verification: v };
      }
      let hasBytes = true;
      if (res.body) {
        const reader = res.body.getReader();
        const first = await reader.read();
        hasBytes = !first.done && (first.value?.byteLength || 0) > 0;
        reader.cancel().catch(() => {});
      }
      if (!hasBytes) {
        return { ...darkState(cam, { reason: "offline", httpStatus: res.status }), verification: v };
      }
      // A camera that stopped often keeps serving its last frame with a 200.
      const lastModified = Date.parse(res.headers.get("last-modified") || "");
      if (cam.freshness !== "none" && Number.isFinite(lastModified) && isStuck(Date.now() - lastModified)) {
        const frameAt = new Date(lastModified).toISOString();
        return { ...darkState(cam, { reason: "stale", frameAt }), verification: v };
      }
      return { state: "ok", verification: v };
    };

    try {
      return [cam.id, await probe()];
    } catch {
      // Retry once on transient network/timeout hiccups before flagging offline.
      try {
        return [cam.id, await probe()];
      } catch {
        return [cam.id, { ...darkState(cam, { reason: "offline", httpStatus: 0 }), verification: v }];
      }
    }
  });
  const entries = await Promise.all(checks);
  return Object.fromEntries(entries);
}
