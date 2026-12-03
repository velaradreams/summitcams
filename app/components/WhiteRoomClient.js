"use client";

import { useState, useEffect, useMemo, useCallback, useRef } from "react";
import { CAMS, proxySrc } from "../cams";
import { loadPrefs, useLiveData, useVisibleInterval } from "../lib/client";
import Lightbox from "./Lightbox";
import { FullscreenIcon } from "./Icons";

const mono = "var(--font-mono), monospace";
const MUTED = "#8d96a5";
const LAYOUT_KEY = "sc:tv:layout:v1";

const PASSES = [
  ["all", "All"],
  ["epic", "Epic"],
  ["ikon", "Ikon"],
  ["independent", "Independent"],
];

const LAYOUTS = [
  ["spotlight", "Spotlight"],
  ["quad", "Quad"],
  ["wall", "3×3"],
];

const CYCLE_MS = {
  spotlight: 12000,
  quad: 16000,
  wall: 20000,
};

const isPhotoCam = (c) => c.type === "image" || c.type === "timecam";

// Build TV roster: live photo snow stakes only (no tap-to-play video buttons
// that sit dead when cast to a TV). Pinned favorites come first, followed by
// Denver-local default order.
function buildTvCams({ favs, hidden }, statuses, clientFailed, passFilter) {
  const byId = Object.fromEntries(CAMS.map((c) => [c.id, c]));
  const isLivePhoto = (c) =>
    c &&
    isPhotoCam(c) &&
    !hidden.includes(c.id) &&
    (statuses[c.id]?.state || "ok") === "ok" &&
    !clientFailed.has(c.id) &&
    (passFilter === "all" || c.pass === passFilter);

  const seen = new Set();
  const list = [];
  const push = (id) => {
    const c = byId[id];
    if (!c || seen.has(id) || !isLivePhoto(c)) return;
    seen.add(id);
    list.push(c);
  };
  favs.forEach(push);
  CAMS.forEach((c) => push(c.id));
  return list;
}

function TvClock() {
  const [time, setTime] = useState("");
  useEffect(() => {
    const update = () =>
      setTime(
        new Date().toLocaleTimeString("en-US", {
          hour: "numeric",
          minute: "2-digit",
          timeZone: "America/Denver",
          timeZoneName: "short",
        })
      );
    update();
    const t = setInterval(update, 15000);
    return () => clearInterval(t);
  }, []);
  return (
    <span style={{ fontFamily: mono, fontVariantNumeric: "tabular-nums", color: MUTED }}>
      {time}
    </span>
  );
}

// Single camera tile used in Quad, Wall, and Spotlight sidebar.
// Pure object-fit: contain on #0b0d10 charcoal so 4:3 snow stakes never crop.
function TvTile({ cam, bucket, snowIn, hasSnotel, fcstIn, size = "quad", onClick, onLoadFail }) {
  const targetSrc = proxySrc(cam, bucket);
  const [displaySrc, setDisplaySrc] = useState(targetSrc);
  const [loaded, setLoaded] = useState(false);
  const [retryCount, setRetryCount] = useState(0);
  const [retrying, setRetrying] = useState(false);
  const imgRef = useRef(null);
  const retryTimer = useRef(null);

  useEffect(() => {
    setRetryCount(0);
    setRetrying(false);
    clearTimeout(retryTimer.current);
  }, [displaySrc]);

  useEffect(() => () => clearTimeout(retryTimer.current), []);

  useEffect(() => {
    const img = imgRef.current;
    if (img && img.complete && img.naturalWidth > 0) setLoaded(true);
  }, [displaySrc, retryCount]);

  useEffect(() => {
    if (targetSrc === displaySrc) return;
    if (!loaded) {
      setDisplaySrc(targetSrc);
      return;
    }
    let cancelled = false;
    const pre = new Image();
    pre.onload = () => {
      if (!cancelled) setDisplaySrc(targetSrc);
    };
    pre.src = targetSrc;
    return () => {
      cancelled = true;
    };
  }, [targetSrc, displaySrc, loaded]);

  const handleImgError = () => {
    if (retryCount === 0) {
      setLoaded(false);
      setRetrying(true);
      clearTimeout(retryTimer.current);
      retryTimer.current = setTimeout(() => {
        setRetryCount(1);
        setRetrying(false);
      }, 2000);
    } else {
      onLoadFail(cam.id);
    }
  };

  const snow24 = Math.round(snowIn || 0);
  const next24 = Math.round(fcstIn || 0);
  const titleSize = size === "quad" ? 19 : size === "sidebar" ? 15 : 14;
  const badgeSize = size === "quad" ? 15 : size === "sidebar" ? 13 : 12;

  return (
    <button
      type="button"
      onClick={() => onClick(cam.id)}
      aria-label={size === "sidebar" ? `Show ${cam.resort} in spotlight` : `Zoom ${cam.resort} snow stake`}
      className="tv-tile"
      style={{
        position: "relative",
        width: "100%",
        height: "100%",
        padding: 0,
        border: "1px solid #1e232b",
        borderRadius: 8,
        background: "#0b0d10",
        overflow: "hidden",
        cursor: "pointer",
        display: "block",
        textAlign: "left",
      }}
    >
      {!retrying && (
        <img
          key={`${cam.id}-${retryCount}`}
          ref={imgRef}
          src={displaySrc}
          alt={`${cam.resort} live snow stake`}
          onLoad={() => setLoaded(true)}
          onError={handleImgError}
          style={{
            width: "100%",
            height: "100%",
            objectFit: "contain",
            display: "block",
          }}
        />
      )}

      {/* Top-left resort + 24h snow badge */}
      <div
        style={{
          position: "absolute",
          top: 8,
          left: 8,
          display: "inline-flex",
          alignItems: "baseline",
          gap: 8,
          padding: size === "quad" ? "5px 11px" : "4px 9px",
          borderRadius: 6,
          background: "rgba(11, 13, 16, 0.86)",
          maxWidth: "calc(100% - 16px)",
          pointerEvents: "none",
        }}
      >
        <span
          style={{
            fontSize: titleSize,
            fontWeight: 600,
            color: "#f4f6f9",
            whiteSpace: "nowrap",
            overflow: "hidden",
            textOverflow: "ellipsis",
          }}
        >
          {cam.resort}
        </span>
        {snow24 >= 1 && (
          <span
            style={{
              fontSize: badgeSize,
              fontWeight: 600,
              fontFamily: mono,
              fontVariantNumeric: "tabular-nums",
              color: "#7dd3fc",
              whiteSpace: "nowrap",
            }}
          >
            {hasSnotel ? `+${snow24}"` : `~${snow24}"`}
          </span>
        )}
      </div>

      {/* Top-right forecast badge (omitted in compact sidebar to keep queue clean) */}
      {size !== "sidebar" && next24 >= 1 && (
        <span
          style={{
            position: "absolute",
            top: 8,
            right: 8,
            padding: size === "quad" ? "5px 10px" : "4px 8px",
            borderRadius: 6,
            background: "rgba(11, 13, 16, 0.86)",
            fontSize: size === "quad" ? 13 : 11,
            fontWeight: 600,
            fontFamily: mono,
            fontVariantNumeric: "tabular-nums",
            color: "#7dd3fc",
            pointerEvents: "none",
          }}
        >
          Next ~{next24}&quot;
        </span>
      )}
    </button>
  );
}

// Spotlight Hero with dual-layer 650ms crossfade + seamless full-res (&full=1) upgrade.
function SpotlightHero({ cam, prevCam, bucket, snow, forecast, snotel, onTogglePause, onLoadFail }) {
  const [fullReadyId, setFullReadyId] = useState(null);
  const previewSrc = proxySrc(cam, bucket);
  const fullSrc = `${previewSrc}&full=1`;
  const prevSrc = prevCam ? proxySrc(prevCam, bucket) : null;

  useEffect(() => {
    setFullReadyId(null);
    let cancelled = false;
    const hi = new Image();
    hi.onload = () => {
      if (!cancelled) setFullReadyId(cam.id);
    };
    hi.src = fullSrc;
    return () => {
      cancelled = true;
    };
  }, [cam.id, fullSrc]);

  const snow24 = Math.round(snow[cam.id] || 0);
  const hasSnotel = Boolean(snotel?.[cam.id]);
  const next24 = Math.round(forecast[cam.id] || 0);

  return (
    <div
      onClick={onTogglePause}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onTogglePause();
        }
      }}
      aria-label={`${cam.resort} spotlight snow stake — click to pause or resume`}
      style={{
        position: "relative",
        width: "100%",
        height: "100%",
        border: "1px solid #1e232b",
        borderRadius: 10,
        background: "#0b0d10",
        overflow: "hidden",
        cursor: "pointer",
      }}
    >
      {/* Outgoing frame stays underneath during crossfade -> zero black flash */}
      {prevSrc && prevCam?.id !== cam.id && (
        <img
          src={prevSrc}
          alt=""
          aria-hidden="true"
          style={{
            position: "absolute",
            inset: 0,
            width: "100%",
            height: "100%",
            objectFit: "contain",
            display: "block",
          }}
        />
      )}

      {/* Incoming frame crossfades in cleanly, then swaps to full-res */}
      <img
        key={cam.id}
        src={fullReadyId === cam.id ? fullSrc : previewSrc}
        alt={`${cam.resort} live snow stake`}
        className="tv-fade-in"
        onError={() => onLoadFail(cam.id)}
        style={{
          position: "absolute",
          inset: 0,
          width: "100%",
          height: "100%",
          objectFit: "contain",
          display: "block",
        }}
      />

      {/* 10-foot Hero header (top-left) */}
      <div className="tv-hero-header">
        <span className="tv-hero-title">{cam.resort}</span>
        {snow24 >= 1 && (
          <span className="tv-hero-snow">
            {hasSnotel ? `+${snow24}" 24h` : `~${snow24}" 24h`}
          </span>
        )}
      </div>

      {/* Top-right forecast + clear time */}
      {(next24 >= 1 || cam.stakeClear) && (
        <div className="tv-hero-right">
          {next24 >= 1 && <span className="tv-hero-fcst">Next 24h: ~{next24}&quot; est.</span>}
          {cam.stakeClear && <span className="tv-hero-clear">Cleared {cam.stakeClear}</span>}
        </div>
      )}
    </div>
  );
}

export default function WhiteRoomClient({ initialData }) {
  const { statuses, snow, forecast, snotel } = useLiveData(initialData);
  const [bucket, setBucket] = useState(0);
  const [prefs, setPrefs] = useState({ favs: [], hidden: [] });
  const [passFilter, setPassFilter] = useState("all");
  const [layout, setLayout] = useState("spotlight");
  const [clientFailed, setClientFailed] = useState(() => new Set());
  const [lightboxId, setLightboxId] = useState(null);
  const [controlsOpen, setControlsOpen] = useState(false);
  const [paused, setPaused] = useState(false);
  const [stepIdx, setStepIdx] = useState(0);
  const [prevStepIdx, setPrevStepIdx] = useState(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const idleTimer = useRef(null);

  useEffect(() => {
    setPrefs(loadPrefs());
    const p = new URLSearchParams(window.location.search).get("pass")?.toLowerCase();
    if (p && PASSES.some(([k]) => k === p)) setPassFilter(p);
    try {
      const saved = localStorage.getItem(LAYOUT_KEY);
      if (saved && LAYOUTS.some(([k]) => k === saved)) setLayout(saved);
    } catch {}
  }, []);

  // Screen Wake Lock so a device AirPlaying/Chromecasting to a TV stays awake.
  useEffect(() => {
    let lock = null;
    const acquire = async () => {
      try {
        if ("wakeLock" in navigator && !document.hidden) {
          lock = await navigator.wakeLock.request("screen");
        }
      } catch {}
    };
    acquire();
    const onVis = () => {
      if (!document.hidden) acquire();
    };
    document.addEventListener("visibilitychange", onVis);
    return () => {
      document.removeEventListener("visibilitychange", onVis);
      lock?.release?.().catch?.(() => {});
    };
  }, []);

  const allCams = useMemo(
    () => buildTvCams(prefs, statuses, clientFailed, passFilter),
    [prefs, statuses, clientFailed, passFilter]
  );

  // Build pages for Quad (4) or Wall (9), or individual items for Spotlight (1).
  const pageSize = layout === "spotlight" ? 1 : layout === "quad" ? 4 : 9;
  const pages = useMemo(() => {
    if (allCams.length === 0) return [];
    if (pageSize === 1) return allCams.map((c) => [c]);
    const out = [];
    for (let i = 0; i < allCams.length; i += pageSize) {
      let slice = allCams.slice(i, i + pageSize);
      if (allCams.length > pageSize && slice.length < pageSize) {
        slice = slice.concat(allCams.slice(0, pageSize - slice.length));
      }
      out.push(slice);
    }
    return out;
  }, [allCams, pageSize]);

  const totalSteps = pages.length;
  const activeIdx = totalSteps > 0 ? stepIdx % totalSteps : 0;
  const cycleDuration = CYCLE_MS[layout] || 15000;

  const advanceTo = useCallback(
    (nextIdx) => {
      if (totalSteps <= 1) return;
      setPrevStepIdx(activeIdx);
      setStepIdx(((nextIdx % totalSteps) + totalSteps) % totalSteps);
    },
    [activeIdx, totalSteps]
  );

  // Preload the next step's images offscreen so every crossfade is instant.
  useEffect(() => {
    if (totalSteps <= 1) return;
    const nextPage = pages[(activeIdx + 1) % totalSteps] || [];
    nextPage.forEach((cam) => {
      const img = new Image();
      img.src = proxySrc(cam, bucket);
    });
  }, [activeIdx, pages, totalSteps, bucket]);

  // Unified bottom bar swaps from quiet broadcast strip -> interactive controls on activity.
  const wakeControls = useCallback(() => {
    setControlsOpen(true);
    clearTimeout(idleTimer.current);
    idleTimer.current = setTimeout(() => setControlsOpen(false), 4000);
  }, []);

  const toggleFullscreen = useCallback(async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {}
  }, []);

  useEffect(() => {
    const onMove = () => wakeControls();
    const onKey = (e) => {
      wakeControls();
      if (lightboxId) return;
      if (e.key === "ArrowRight") advanceTo(activeIdx + 1);
      else if (e.key === "ArrowLeft") advanceTo(activeIdx - 1);
      else if (e.key === " ") {
        e.preventDefault();
        setPaused((p) => !p);
      } else if (e.key === "f" || e.key === "F") {
        toggleFullscreen();
      }
    };
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    window.addEventListener("mousemove", onMove, { passive: true });
    window.addEventListener("touchstart", onMove, { passive: true });
    window.addEventListener("keydown", onKey);
    document.addEventListener("fullscreenchange", onFs);
    return () => {
      clearTimeout(idleTimer.current);
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("touchstart", onMove);
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("fullscreenchange", onFs);
    };
  }, [wakeControls, lightboxId, advanceTo, activeIdx, toggleFullscreen]);

  // Auto-cycle timer.
  useEffect(() => {
    if (paused || totalSteps <= 1 || lightboxId) return;
    const t = setInterval(() => advanceTo(activeIdx + 1), cycleDuration);
    return () => clearInterval(t);
  }, [paused, totalSteps, lightboxId, advanceTo, activeIdx, cycleDuration]);

  // Flicker-free 2-minute live frame refresh + automatic recovery on Wi-Fi reconnect.
  useVisibleInterval(() => {
    setBucket(Math.floor(Date.now() / 120000));
    setClientFailed((prev) => (prev.size > 0 ? new Set() : prev));
  }, 120000);

  useEffect(() => {
    const onOnline = () => {
      setClientFailed((prev) => (prev.size > 0 ? new Set() : prev));
      setBucket(Math.floor(Date.now() / 120000));
    };
    window.addEventListener("online", onOnline);
    return () => window.removeEventListener("online", onOnline);
  }, []);

  const handlePassChange = (nextPass) => {
    setPassFilter(nextPass);
    setPrevStepIdx(null);
    setStepIdx(0);
    wakeControls();
    try {
      const url = new URL(window.location.href);
      if (nextPass === "all") url.searchParams.delete("pass");
      else url.searchParams.set("pass", nextPass);
      window.history.replaceState({}, "", url.toString());
    } catch {}
  };

  const handleLayoutChange = (nextLayout) => {
    setLayout(nextLayout);
    setPrevStepIdx(null);
    setStepIdx(0);
    wakeControls();
    try {
      localStorage.setItem(LAYOUT_KEY, nextLayout);
    } catch {}
  };

  const onLoadFail = useCallback((id) => {
    setClientFailed((prev) => {
      if (prev.has(id)) return prev;
      const next = new Set(prev);
      next.add(id);
      return next;
    });
  }, []);

  // Top 4 snow leaders for the quiet bottom broadcast strip.
  const leaders = useMemo(() => {
    return allCams
      .filter((c) => Math.round(snow[c.id] || 0) >= 1)
      .sort((a, b) => (snow[b.id] || 0) - (snow[a.id] || 0))
      .slice(0, 4);
  }, [allCams, snow]);

  // Spotlight hero + next 4 sidebar mountains.
  const heroCam = allCams[activeIdx] || null;
  const prevHeroCam = prevStepIdx != null ? allCams[prevStepIdx % Math.max(1, allCams.length)] : null;
  const sidebarCams = useMemo(() => {
    if (layout !== "spotlight" || allCams.length <= 1) return [];
    const count = Math.min(4, allCams.length - 1);
    const list = [];
    for (let i = 1; i <= count; i++) {
      list.push({ cam: allCams[(activeIdx + i) % allCams.length], targetIdx: (activeIdx + i) % allCams.length });
    }
    return list;
  }, [layout, allCams, activeIdx]);

  const activeGridCams = pages[activeIdx] || [];
  const prevGridCams = prevStepIdx != null && pages[prevStepIdx] ? pages[prevStepIdx] : null;
  const gridClass = layout === "quad" ? "tv-grid tv-2x2" : "tv-grid tv-3x3";
  const lightboxIndex = lightboxId ? allCams.findIndex((c) => c.id === lightboxId) : -1;

  return (
    <div className="tv-root" style={{ background: "#0b0d10", color: "#f4f6f9" }}>
      <style>{`
        @keyframes tvFadeIn {
          from { opacity: 0; }
          to { opacity: 1; }
        }
        @keyframes tvProgress {
          from { transform: scaleX(0); }
          to { transform: scaleX(1); }
        }
        .tv-fade-in {
          animation: tvFadeIn 650ms cubic-bezier(0.22, 1, 0.36, 1) both;
        }
        /* TV overscan safe area: 16px top/sides, unified 52px bottom broadcast bar */
        .tv-root {
          height: 100dvh;
          width: 100vw;
          overflow: hidden;
          display: flex;
          flex-direction: column;
          padding: 16px 20px 12px;
          gap: 10px;
          box-sizing: border-box;
        }
        .tv-stage {
          flex: 1;
          min-height: 0;
          position: relative;
        }
        .tv-spotlight {
          width: 100%;
          height: 100%;
          display: grid;
          grid-template-columns: minmax(0, 3.1fr) minmax(240px, 1fr);
          gap: 12px;
        }
        .tv-sidebar {
          display: grid;
          grid-template-rows: repeat(4, minmax(0, 1fr));
          gap: 8px;
          min-height: 0;
        }
        .tv-layer {
          position: absolute;
          inset: 0;
        }
        .tv-grid {
          width: 100%;
          height: 100%;
          display: grid;
          gap: 10px;
        }
        .tv-2x2 { grid-template-columns: repeat(2, 1fr); grid-template-rows: repeat(2, 1fr); }
        .tv-3x3 { grid-template-columns: repeat(3, 1fr); grid-template-rows: repeat(3, 1fr); }
        /* Unified bottom bar: crossfades cleanly between quiet broadcast strip and controls */
        .tv-bar {
          position: relative;
          height: 46px;
          flex-shrink: 0;
          border-radius: 10px;
          background: #13161c;
          border: 1px solid #222730;
          overflow: hidden;
        }
        .tv-bar-layer {
          position: absolute;
          inset: 0;
          padding: 0 16px;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          transition: opacity 220ms ease;
        }
        .tv-bar-progress {
          position: absolute;
          left: 0;
          right: 0;
          bottom: 0;
          height: 2px;
          background: rgba(244, 246, 249, 0.35);
          transform-origin: left center;
          animation: tvProgress ${cycleDuration}ms linear forwards;
          pointer-events: none;
        }
        .seg { display: inline-flex; background: #0b0d10; border: 1px solid #252a33; border-radius: 999px; padding: 2px; }
        .seg button {
          font-size: 12px; font-weight: 500;
          color: ${MUTED}; background: transparent; border: none; border-radius: 999px;
          padding: 0 11px; height: 28px; cursor: pointer; white-space: nowrap;
        }
        .seg button[aria-pressed="true"] { color: #0b0d10; background: #f4f6f9; font-weight: 600; }
        .hud-btn {
          display: inline-flex; align-items: center; gap: 5px;
          font-size: 12px; font-weight: 500;
          color: #f4f6f9; background: #0b0d10; border: 1px solid #252a33;
          border-radius: 999px; padding: 0 11px; height: 30px; cursor: pointer; white-space: nowrap;
        }
        .hud-btn[aria-pressed="true"] { color: #0b0d10; background: #f4f6f9; border-color: #f4f6f9; font-weight: 600; }
        .tv-hero-header {
          position: absolute; top: 14px; left: 14px; z-index: 2;
          display: inline-flex; align-items: baseline; gap: 12px;
          padding: 8px 16px; border-radius: 8px;
          background: rgba(11, 13, 16, 0.86); pointer-events: none;
        }
        .tv-hero-title { font-size: 26px; font-weight: 700; letter-spacing: -0.02em; color: #f4f6f9; }
        .tv-hero-snow { font-size: 20px; font-weight: 600; font-family: var(--font-mono), monospace; font-variant-numeric: tabular-nums; color: #7dd3fc; }
        .tv-hero-right {
          position: absolute; top: 14px; right: 14px; z-index: 2;
          display: flex; flex-direction: column; align-items: flex-end; gap: 5px; pointer-events: none;
        }
        .tv-hero-fcst {
          padding: 6px 12px; border-radius: 7px; background: rgba(11, 13, 16, 0.86);
          font-size: 15px; font-weight: 600; font-family: var(--font-mono), monospace;
          font-variant-numeric: tabular-nums; color: #7dd3fc;
        }
        .tv-hero-clear {
          padding: 4px 10px; border-radius: 6px; background: rgba(11, 13, 16, 0.82);
          font-size: 13px; font-family: var(--font-mono), monospace;
          font-variant-numeric: tabular-nums; color: #cbd5e1;
        }
        .portrait-hint { display: none; }
        /* Landscape phone (iPhone rotated sideways for AirPlay / Screen Mirroring) */
        @media (orientation: landscape) and (max-height: 520px) {
          .tv-root {
            padding: 8px max(10px, env(safe-area-inset-right)) max(8px, env(safe-area-inset-bottom)) max(10px, env(safe-area-inset-left));
            gap: 6px;
          }
          .tv-spotlight { grid-template-columns: minmax(0, 2.7fr) minmax(170px, 1fr); gap: 8px; }
          .tv-sidebar { grid-template-rows: repeat(2, minmax(0, 1fr)); gap: 6px; }
          .tv-sidebar > :nth-child(n+3) { display: none; }
          .tv-hero-header { top: 8px; left: 8px; gap: 8px; padding: 4px 10px; border-radius: 6px; }
          .tv-hero-title { font-size: 16px; }
          .tv-hero-snow { font-size: 13px; }
          .tv-hero-right { top: 8px; right: 8px; gap: 3px; }
          .tv-hero-fcst { padding: 3px 8px; font-size: 11px; }
          .tv-hero-clear { padding: 2px 7px; font-size: 10px; }
          .tv-bar { height: 36px; border-radius: 8px; }
          .tv-bar-layer { padding: 0 10px; gap: 8px; }
          .seg button { height: 24px; padding: 0 8px; font-size: 11px; }
          .hud-btn { height: 26px; padding: 0 9px; font-size: 11px; }
        }
        /* Portrait phone: clean vertical scroll + rotate-to-AirPlay hint */
        @media (orientation: portrait) and (max-width: 820px) {
          .portrait-hint {
            display: block; text-align: center; font-size: 12px; color: ${MUTED};
            background: #13161c; border: 1px solid #222730; border-radius: 8px;
            padding: 7px 10px; flex-shrink: 0;
          }
          .tv-root { height: auto; min-height: 100dvh; overflow: auto; padding: 10px 10px 72px; }
          .tv-stage { min-height: 0; }
          .tv-spotlight { display: flex; flex-direction: column; height: auto; }
          .tv-spotlight > div:first-child { aspect-ratio: 16/9; height: auto; }
          .tv-hero-header { top: 8px; left: 8px; gap: 8px; padding: 4px 10px; }
          .tv-hero-title { font-size: 16px; }
          .tv-hero-snow { font-size: 13px; }
          .tv-hero-right { top: 8px; right: 8px; gap: 3px; }
          .tv-hero-fcst { padding: 3px 8px; font-size: 11px; }
          .tv-hero-clear { padding: 2px 7px; font-size: 10px; }
          .tv-sidebar { grid-template-columns: repeat(2, 1fr); grid-template-rows: none; }
          .tv-sidebar .tv-tile { aspect-ratio: 16/9; height: auto !important; }
          .tv-layer { position: static; }
          .tv-grid { height: auto; grid-template-columns: 1fr !important; grid-template-rows: none !important; }
          .tv-tile { aspect-ratio: 16/9; height: auto !important; }
          .tv-bar { position: fixed; left: 8px; right: 8px; bottom: max(8px, env(safe-area-inset-bottom)); z-index: 20; height: auto; min-height: 44px; }
          .tv-bar-layer { position: static; padding: 8px 10px; flex-wrap: wrap; justify-content: center; }
          .tv-bar-idle { display: none !important; }
          .tv-bar-controls { opacity: 1 !important; pointer-events: auto !important; }
          .hide-sm { display: none !important; }
        }
        @media (prefers-reduced-motion: reduce) {
          .tv-fade-in, .tv-bar-progress { animation: none; }
        }
        a, button { -webkit-tap-highlight-color: transparent; }
      `}</style>

      <div className="portrait-hint">Rotate sideways &amp; AirPlay to fill your TV</div>

      {/* Main TV stage */}
      <main className="tv-stage">
        {allCams.length === 0 ? (
          <div
            style={{
              height: "100%",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: 15,
              color: MUTED,
            }}
          >
            No live snow stakes for this pass right now.
          </div>
        ) : layout === "spotlight" && heroCam ? (
          <div className="tv-spotlight">
            <SpotlightHero
              cam={heroCam}
              prevCam={prevHeroCam}
              bucket={bucket}
              snow={snow}
              forecast={forecast}
              snotel={snotel}
              onTogglePause={() => {
                setPaused((p) => !p);
                wakeControls();
              }}
              onLoadFail={onLoadFail}
            />
            {sidebarCams.length > 0 && (
              <aside className="tv-sidebar" aria-label="Up next snow stakes">
                {sidebarCams.map(({ cam, targetIdx }) => (
                  <TvTile
                    key={cam.id}
                    cam={cam}
                    bucket={bucket}
                    snowIn={snow[cam.id]}
                    hasSnotel={Boolean(snotel?.[cam.id])}
                    fcstIn={forecast[cam.id]}
                    size="sidebar"
                    onClick={() => advanceTo(targetIdx)}
                    onLoadFail={onLoadFail}
                  />
                ))}
              </aside>
            )}
          </div>
        ) : (
          <>
            {/* Outgoing page stays underneath during 650ms crossfade */}
            {prevGridCams && prevStepIdx !== activeIdx && (
              <div className="tv-layer hide-sm" aria-hidden="true">
                <div className={gridClass}>
                  {prevGridCams.map((cam, idx) => (
                    <TvTile
                      key={`prev-${prevStepIdx}-${cam.id}-${idx}`}
                      cam={cam}
                      bucket={bucket}
                      snowIn={snow[cam.id]}
                      hasSnotel={Boolean(snotel?.[cam.id])}
                      fcstIn={forecast[cam.id]}
                      size={layout}
                      onClick={setLightboxId}
                      onLoadFail={onLoadFail}
                    />
                  ))}
                </div>
              </div>
            )}
            <div key={`active-${layout}-${passFilter}-${activeIdx}`} className="tv-layer tv-fade-in">
              <div className={gridClass}>
                {activeGridCams.map((cam, idx) => (
                  <TvTile
                    key={`cur-${activeIdx}-${cam.id}-${idx}`}
                    cam={cam}
                    bucket={bucket}
                    snowIn={snow[cam.id]}
                    hasSnotel={Boolean(snotel?.[cam.id])}
                    fcstIn={forecast[cam.id]}
                    size={layout}
                    onClick={setLightboxId}
                    onLoadFail={onLoadFail}
                  />
                ))}
              </div>
            </div>
          </>
        )}
      </main>

      {/* Unified 46px bottom bar: quiet broadcast strip when idle, controls on hover/tap */}
      <footer className="tv-bar">
        {/* Idle broadcast strip */}
        <div
          className="tv-bar-layer tv-bar-idle"
          style={{
            opacity: controlsOpen ? 0 : 1,
            pointerEvents: controlsOpen ? "none" : "auto",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 12, whiteSpace: "nowrap" }}>
            <span style={{ fontSize: 15, fontWeight: 700, letterSpacing: "-0.02em", color: "#f4f6f9" }}>
              SummitCams
            </span>
            <TvClock />
          </div>

          {leaders.length > 0 && (
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 14,
                fontSize: 13,
                color: "#cbd5e1",
                overflow: "hidden",
                whiteSpace: "nowrap",
              }}
            >
              {leaders.map((c) => (
                <span key={c.id}>
                  {c.resort}{" "}
                  <span style={{ color: "#7dd3fc", fontFamily: mono, fontWeight: 600 }}>
                    {snotel?.[c.id] ? `+${Math.round(snow[c.id])}"` : `~${Math.round(snow[c.id])}"`}
                  </span>
                </span>
              ))}
            </div>
          )}

          <div
            style={{
              fontSize: 13,
              color: MUTED,
              fontFamily: mono,
              fontVariantNumeric: "tabular-nums",
              whiteSpace: "nowrap",
            }}
          >
            {paused ? "Paused · " : ""}
            {totalSteps > 0 ? `${activeIdx + 1} / ${totalSteps}` : ""}
          </div>
        </div>

        {/* Interactive control bar */}
        <div
          className="tv-bar-layer tv-bar-controls"
          style={{
            opacity: controlsOpen ? 1 : 0,
            pointerEvents: controlsOpen ? "auto" : "none",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <a
              href="/"
              style={{ fontSize: 13, fontWeight: 500, color: MUTED, textDecoration: "none", whiteSpace: "nowrap" }}
            >
              ← SummitCams
            </a>
            <div role="group" aria-label="Filter TV View by ski pass" className="seg">
              {PASSES.map(([key, label]) => (
                <button key={key} aria-pressed={passFilter === key} onClick={() => handlePassChange(key)}>
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <div role="group" aria-label="TV layout" className="seg hide-sm">
              {LAYOUTS.map(([key, label]) => (
                <button key={key} aria-pressed={layout === key} onClick={() => handleLayoutChange(key)}>
                  {label}
                </button>
              ))}
            </div>

            {totalSteps > 1 && (
              <button
                type="button"
                className="hud-btn"
                aria-pressed={paused}
                onClick={() => {
                  setPaused((p) => !p);
                  wakeControls();
                }}
              >
                {paused ? "Resume" : "Pause"}
              </button>
            )}

            <button type="button" className="hud-btn hide-sm" onClick={toggleFullscreen}>
              <FullscreenIcon size={13} />
              {isFullscreen ? "Exit" : "Fullscreen"}
            </button>
          </div>
        </div>

        {!paused && totalSteps > 1 && !lightboxId && (
          <div key={`prog-${layout}-${passFilter}-${activeIdx}`} className="tv-bar-progress" />
        )}
      </footer>

      {lightboxIndex >= 0 && (
        <Lightbox
          cams={allCams}
          index={lightboxIndex}
          bucket={bucket}
          forecast={forecast}
          snotel={snotel}
          isFav={prefs.favs.includes(allCams[lightboxIndex].id)}
          onClose={() => setLightboxId(null)}
          onSelect={(nextIdx) => setLightboxId(allCams[nextIdx]?.id || null)}
        />
      )}
    </div>
  );
}
