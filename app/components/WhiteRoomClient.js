"use client";

import { useState, useEffect, useMemo, useCallback, useRef } from "react";
import { CAMS, proxySrc } from "../cams";
import { loadPrefs, useLiveData, useVisibleInterval } from "../lib/client";
import Lightbox from "./Lightbox";
import { FullscreenIcon } from "./Icons";

const mono = "var(--font-mono), monospace";
const MUTED = "#8d96a5";

const PASSES = [
  ["all", "All"],
  ["epic", "Epic"],
  ["ikon", "Ikon"],
  ["independent", "Independent"],
];

const isPhotoCam = (c) => c.type === "image" || c.type === "timecam";

// Build TV roster: live photo snow stakes only (no tap-to-play video buttons
// that sit dead when cast to a TV). User's pinned favorites come first,
// followed by Denver-local default order.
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

function TvTile({ cam, bucket, snowIn, hasSnotel, fcstIn, tileIndex, onOpenLightbox, onLoadFail }) {
  const targetSrc = proxySrc(cam, bucket);
  const [displaySrc, setDisplaySrc] = useState(targetSrc);
  const [loaded, setLoaded] = useState(false);
  const imgRef = useRef(null);

  useEffect(() => {
    const img = imgRef.current;
    if (img && img.complete && img.naturalWidth > 0) setLoaded(true);
  }, [displaySrc]);

  // Flicker-free offscreen preload on 2-minute TV refresh.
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

  const snow24 = Math.round(snowIn || 0);
  const next24 = Math.round(fcstIn || 0);
  // Subtle diagonal wave stagger (row + col) when cycling pages on TV.
  const delayMs = ((Math.floor(tileIndex / 3) + (tileIndex % 3)) * 55);

  return (
    <button
      type="button"
      onClick={() => onOpenLightbox(cam.id)}
      aria-label={`Zoom ${cam.resort} snow stake`}
      className="tv-tile tv-tile-enter"
      style={{
        position: "relative",
        width: "100%",
        height: "100%",
        padding: 0,
        border: "1px solid #1e232b",
        borderRadius: 6,
        background: "#111419",
        overflow: "hidden",
        cursor: "zoom-in",
        display: "block",
        textAlign: "left",
        animationDelay: `${delayMs}ms`,
      }}
    >
      <img
        ref={imgRef}
        src={displaySrc}
        alt={`${cam.resort} live snow stake`}
        onLoad={() => setLoaded(true)}
        onError={() => onLoadFail(cam.id)}
        style={{
          width: "100%",
          height: "100%",
          objectFit: "cover",
          display: "block",
        }}
      />

      {/* 10-foot legible top-left resort + 24h snow badge */}
      <div
        style={{
          position: "absolute",
          top: 8,
          left: 8,
          display: "inline-flex",
          alignItems: "baseline",
          gap: 7,
          padding: "4px 9px",
          borderRadius: 6,
          background: "rgba(11, 13, 16, 0.84)",
          maxWidth: "calc(100% - 16px)",
          pointerEvents: "none",
        }}
      >
        <span
          style={{
            fontSize: 14,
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
              fontSize: 12,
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

      {/* Top-right forecast badge when snow is incoming */}
      {next24 >= 1 && (
        <span
          style={{
            position: "absolute",
            top: 8,
            right: 8,
            padding: "4px 8px",
            borderRadius: 6,
            background: "rgba(11, 13, 16, 0.84)",
            fontSize: 11,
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

const CYCLE_MS = 20000;

export default function WhiteRoomClient({ initialData }) {
  const { statuses, snow, forecast, snotel } = useLiveData(initialData);
  const [bucket, setBucket] = useState(0);
  const [prefs, setPrefs] = useState({ favs: [], hidden: [] });
  const [passFilter, setPassFilter] = useState("all");
  const [clientFailed, setClientFailed] = useState(() => new Set());
  const [lightboxId, setLightboxId] = useState(null);
  const [hudVisible, setHudVisible] = useState(true);
  const [cycleAll, setCycleAll] = useState(true);
  const [pageIdx, setPageIdx] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const hudTimer = useRef(null);

  useEffect(() => {
    setPrefs(loadPrefs());
    const p = new URLSearchParams(window.location.search).get("pass")?.toLowerCase();
    if (p && PASSES.some(([k]) => k === p)) setPassFilter(p);
  }, []);

  // Screen Wake Lock so a laptop/iPad casting via AirPlay or Chromecast stays awake.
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

  // Auto-hide HUD after 4 seconds of inactivity so 100% of the TV is snow stakes.
  const bumpHud = useCallback(() => {
    setHudVisible(true);
    clearTimeout(hudTimer.current);
    hudTimer.current = setTimeout(() => setHudVisible(false), 4000);
  }, []);

  useEffect(() => {
    bumpHud();
    const onMove = () => bumpHud();
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    window.addEventListener("mousemove", onMove, { passive: true });
    window.addEventListener("touchstart", onMove, { passive: true });
    window.addEventListener("keydown", onMove);
    document.addEventListener("fullscreenchange", onFs);
    return () => {
      clearTimeout(hudTimer.current);
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("touchstart", onMove);
      window.removeEventListener("keydown", onMove);
      document.removeEventListener("fullscreenchange", onFs);
    };
  }, [bumpHud]);

  // Refresh frames every 2 minutes while visible.
  useVisibleInterval(() => {
    setBucket(Math.floor(Date.now() / 120000));
    setClientFailed((prev) => (prev.size > 0 ? new Set() : prev));
  }, 120000);

  const handlePassChange = (nextPass) => {
    setPassFilter(nextPass);
    setPageIdx(0);
    bumpHud();
    try {
      const url = new URL(window.location.href);
      if (nextPass === "all") url.searchParams.delete("pass");
      else url.searchParams.set("pass", nextPass);
      window.history.replaceState({}, "", url.toString());
    } catch {}
  };

  const toggleFullscreen = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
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

  const allCams = useMemo(
    () => buildTvCams(prefs, statuses, clientFailed, passFilter),
    [prefs, statuses, clientFailed, passFilter]
  );

  const pageCount = Math.max(1, Math.ceil(allCams.length / 9));

  // 20-second auto-cycle when there are more than 9 matching cams.
  useEffect(() => {
    if (!cycleAll || pageCount <= 1) {
      setPageIdx(0);
      return;
    }
    const t = setInterval(() => setPageIdx((p) => (p + 1) % pageCount), CYCLE_MS);
    return () => clearInterval(t);
  }, [cycleAll, pageCount]);

  const start = (pageIdx % pageCount) * 9;
  const visibleCams = useMemo(() => {
    const slice = allCams.slice(start, start + 9);
    // If the last page has fewer than 9 when cycling All, pad cleanly from the top so the TV grid stays full.
    if (cycleAll && pageCount > 1 && slice.length < 9 && allCams.length >= 9) {
      return slice.concat(allCams.slice(0, 9 - slice.length));
    }
    return slice;
  }, [allCams, start, cycleAll, pageCount]);

  // Fit grid dimensions to tile count on 16:9 TVs (5-6 cams -> 3x2, 7-9 -> 3x3, <=4 -> 2x2).
  const gridClass =
    visibleCams.length <= 4 ? "tv-wall tv-2x2" : visibleCams.length <= 6 ? "tv-wall tv-3x2" : "tv-wall tv-3x3";

  const lightboxIndex = lightboxId ? allCams.findIndex((c) => c.id === lightboxId) : -1;

  return (
    <div className="tv-root" style={{ background: "#0b0d10", color: "#f4f6f9" }}>
      <style>{`
        @keyframes tvTileIn {
          from { opacity: 0; transform: scale(0.985); }
          to { opacity: 1; transform: scale(1); }
        }
        @keyframes tvProgress {
          from { transform: scaleX(0); }
          to { transform: scaleX(1); }
        }
        .tv-tile-enter {
          animation: tvTileIn 420ms cubic-bezier(0.22, 1, 0.36, 1) both;
        }
        .tv-progress {
          position: fixed;
          left: 0;
          right: 0;
          bottom: 0;
          height: 2px;
          background: rgba(244, 246, 249, 0.28);
          transform-origin: left center;
          animation: tvProgress ${CYCLE_MS}ms linear forwards;
          pointer-events: none;
          z-index: 15;
        }
        @media (prefers-reduced-motion: reduce) {
          .tv-tile-enter, .tv-progress { animation: none; }
        }
        .tv-root { height: 100dvh; width: 100vw; overflow: hidden; position: relative; box-sizing: border-box; padding: 6px; }
        .tv-wall { width: 100%; height: 100%; display: grid; gap: 6px; }
        .tv-3x3 { grid-template-columns: repeat(3, 1fr); grid-template-rows: repeat(3, 1fr); }
        .tv-3x2 { grid-template-columns: repeat(3, 1fr); grid-template-rows: repeat(2, 1fr); }
        .tv-2x2 { grid-template-columns: repeat(2, 1fr); grid-template-rows: repeat(2, 1fr); }
        @media (max-width: 760px) {
          .tv-root { height: auto; min-height: 100dvh; overflow: auto; padding: 56px 8px 20px; }
          .tv-wall { height: auto; grid-template-columns: 1fr !important; grid-template-rows: none !important; gap: 10px; }
          .tv-tile { aspect-ratio: 16/9; height: auto !important; }
        }
        .tv-hud {
          position: fixed;
          top: 10px;
          left: 50%;
          transform: translateX(-50%);
          z-index: 20;
          display: flex;
          align-items: center;
          gap: 10px;
          flex-wrap: wrap;
          justify-content: center;
          max-width: calc(100vw - 20px);
          padding: 6px 12px;
          border-radius: 999px;
          background: rgba(11, 13, 16, 0.92);
          border: 1px solid #252a33;
          transition: opacity 0.25s ease;
        }
        .seg { display: inline-flex; background: #15181e; border: 1px solid #252a33; border-radius: 999px; padding: 2px; }
        .seg button {
          font-size: 12px; font-weight: 500;
          color: ${MUTED}; background: transparent; border: none; border-radius: 999px;
          padding: 0 11px; height: 28px; cursor: pointer; white-space: nowrap;
        }
        .seg button[aria-pressed="true"] { color: #0b0d10; background: #f4f6f9; font-weight: 600; }
        .hud-btn {
          display: inline-flex; align-items: center; gap: 5px;
          font-size: 12px; font-weight: 500;
          color: #f4f6f9; background: #15181e; border: 1px solid #252a33;
          border-radius: 999px; padding: 0 11px; height: 32px; cursor: pointer; white-space: nowrap;
        }
        .hud-btn[aria-pressed="true"] { color: #0b0d10; background: #f4f6f9; border-color: #f4f6f9; font-weight: 600; }
        @media (max-width: 760px) {
          .tv-hud { opacity: 1 !important; pointer-events: auto !important; top: 6px; border-radius: 12px; }
          .hide-sm { display: none; }
        }
        a, button { -webkit-tap-highlight-color: transparent; }
      `}</style>

      {/* Auto-hiding TV HUD */}
      <header
        className="tv-hud"
        style={{
          opacity: hudVisible ? 1 : 0,
          pointerEvents: hudVisible ? "auto" : "none",
        }}
      >
        <a
          href="/"
          style={{ fontSize: 12, fontWeight: 500, color: MUTED, textDecoration: "none", whiteSpace: "nowrap" }}
        >
          ← SummitCams
        </a>

        <span className="hide-sm" style={{ fontSize: 12, color: "#cbd5e1", whiteSpace: "nowrap" }}>
          TV View · Cast via AirPlay or Chromecast
        </span>

        <div role="group" aria-label="Filter TV View by ski pass" className="seg">
          {PASSES.map(([key, label]) => (
            <button key={key} aria-pressed={passFilter === key} onClick={() => handlePassChange(key)}>
              {label}
            </button>
          ))}
        </div>

        {pageCount > 1 && (
          <button
            type="button"
            className="hud-btn"
            aria-pressed={cycleAll}
            onClick={() => {
              setCycleAll((c) => !c);
              bumpHud();
            }}
            title="Auto-rotate through all snow stakes every 20 seconds"
          >
            {cycleAll ? `Cycling · ${(pageIdx % pageCount) + 1}/${pageCount}` : "Paused"}
          </button>
        )}

        <button
          type="button"
          className="hud-btn hide-sm"
          onClick={toggleFullscreen}
          title={isFullscreen ? "Exit fullscreen" : "Enter fullscreen for TV casting"}
        >
          <FullscreenIcon size={13} />
          {isFullscreen ? "Exit" : "Fullscreen"}
        </button>
      </header>

      {/* Full-bleed TV wall */}
      <main className={gridClass}>
        {visibleCams.map((cam, idx) => (
          <TvTile
            key={`${pageIdx}-${cam.id}`}
            cam={cam}
            tileIndex={idx}
            bucket={bucket}
            snowIn={snow[cam.id]}
            hasSnotel={Boolean(snotel?.[cam.id])}
            fcstIn={forecast[cam.id]}
            onOpenLightbox={setLightboxId}
            onLoadFail={onLoadFail}
          />
        ))}
      </main>

      {cycleAll && pageCount > 1 && <div key={`prog-${pageIdx}-${passFilter}`} className="tv-progress" />}

      {visibleCams.length === 0 && (
        <div
          style={{
            position: "absolute",
            inset: 0,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontSize: 14,
            color: MUTED,
          }}
        >
          No live snow stakes for this pass right now.
        </div>
      )}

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
