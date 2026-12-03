"use client";

import { useState, useEffect, useLayoutEffect, useMemo, useRef, useCallback } from "react";
import { CAMS, proxySrc } from "../cams";
import { PREFS_KEY, loadPrefs, useLiveData, useVisibleInterval } from "../lib/client";
import Lightbox from "./Lightbox";

const mono = "var(--font-mono), monospace";
const STATUS_TEXT = "#94a3b8";
const DIM_TEXT = "#7b8798";
const UNDO_MS = 6000;

const minuteBucket = () => Math.floor(Date.now() / 60000);
const isPhotoCam = (c) => c.type === "image" || c.type === "timecam";
const isVideoCam = (c) => c.type === "youtube" || c.type === "iframe";

const frameStyle = (bg, aspect = "16/9") => ({
  position: "relative",
  width: "100%",
  aspectRatio: aspect,
  background: bg,
  borderRadius: 10,
  overflow: "hidden",
});

// Capture time the proxy sent for this image (Server-Timing "frame"), or null.
function readFrameTime(src) {
  try {
    const url = new URL(src, window.location.href).href;
    const entry = performance.getEntriesByName(url).pop();
    const st = entry?.serverTiming?.find((t) => t.name === "frame");
    const ms = st ? Date.parse(st.description) : NaN;
    if (performance.getEntriesByType("resource").length > 200) performance.clearResourceTimings();
    return Number.isFinite(ms) ? ms : null;
  } catch {
    return null;
  }
}

function TopRightOverlay({ at, stakeClear, pos = "right", compact }) {
  const showAge = Boolean(at);
  const showClear = Boolean(stakeClear && !compact);
  if (!showAge && !showClear) return null;

  let ageText = null;
  let stale = false;
  if (showAge) {
    const mins = Math.max(0, Math.round((Date.now() - at) / 60000));
    stale = mins >= 60;
    const age =
      mins < 1
        ? "just now"
        : mins < 60
        ? `${mins}m ago`
        : `${Math.floor(mins / 60)}h ${mins % 60}m`;
    ageText = compact ? age : `Stake · ${age}`;
  }

  return (
    <div
      style={{
        position: "absolute",
        zIndex: 2,
        [pos === "left" ? "left" : "right"]: compact ? 5 : 8,
        top: compact ? 5 : 8,
        display: "flex",
        flexDirection: "column",
        alignItems: pos === "left" ? "flex-start" : "flex-end",
        gap: 3,
        pointerEvents: "none",
      }}
    >
      {ageText && (
        <span
          style={{
            fontSize: compact ? 10 : 11,
            fontFamily: mono,
            color: stale ? "#fbbf24" : "#e2e8f0",
            background: "rgba(6,10,19,0.74)",
            backdropFilter: "blur(4px)",
            WebkitBackdropFilter: "blur(4px)",
            borderRadius: 5,
            padding: compact ? "2px 5px" : "2px 7px",
          }}
        >
          {ageText}
        </span>
      )}
      {showClear && (
        <span
          style={{
            fontSize: 10,
            fontFamily: mono,
            color: "#cbd5e1",
            background: "rgba(6,10,19,0.72)",
            backdropFilter: "blur(4px)",
            WebkitBackdropFilter: "blur(4px)",
            borderRadius: 5,
            padding: "2px 6px",
          }}
        >
          Cleared {stakeClear}
        </span>
      )}
    </div>
  );
}

function SnowOverlay({ snowIn, fcstIn, compact }) {
  const past = snowIn > 0 ? snowIn : 0;
  const next = Math.round(fcstIn || 0);
  if (!past && next < 1) return null;
  return (
    <div
      style={{
        position: "absolute",
        zIndex: 2,
        left: compact ? 5 : 8,
        top: compact ? 5 : 8,
        display: "flex",
        flexDirection: "column",
        alignItems: "flex-start",
        gap: compact ? 3 : 4,
        pointerEvents: "none",
      }}
    >
      {past > 0 && (
        <span
          style={{
            fontSize: compact ? 10 : 11,
            fontWeight: 700,
            fontFamily: mono,
            color: "#7dd3fc",
            background: "rgba(6,10,19,0.78)",
            backdropFilter: "blur(4px)",
            WebkitBackdropFilter: "blur(4px)",
            border: "1px solid rgba(125,211,252,0.28)",
            borderRadius: 6,
            padding: compact ? "2px 5px" : "3px 7px",
          }}
        >
          {compact ? `Last ~${past}" est.` : `Last 24h: ~${past}" est.`}
        </span>
      )}
      {next >= 1 && (
        <span
          style={{
            fontSize: compact ? 10 : 11,
            fontWeight: 700,
            fontFamily: mono,
            color: "#c4b5fd",
            background: "rgba(6,10,19,0.78)",
            backdropFilter: "blur(4px)",
            WebkitBackdropFilter: "blur(4px)",
            border: "1px solid rgba(196,181,253,0.28)",
            borderRadius: 6,
            padding: compact ? "2px 5px" : "3px 7px",
          }}
        >
          {compact ? `Next ~${next}" est.` : `Next 24h: ~${next}" est.`}
        </span>
      )}
    </div>
  );
}

function CamFeed({ cam, bucket, eager, compact, snowIn, fcstIn, onOpenLightbox, onLoadFail }) {
  const wrapRef = useRef(null);
  const imgRef = useRef(null);
  const isPhoto = isPhotoCam(cam);
  // Photo cams are tiny WebP frames (~35-55 KB); mount all of them immediately
  // (top 3 high priority, rest low priority) so fast scrolling never hits spinners.
  const [seen, setSeen] = useState(Boolean(eager || isPhoto));
  const [loaded, setLoaded] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [frameAt, setFrameAt] = useState(null);

  useEffect(() => {
    if (seen) return;
    const el = wrapRef.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      setSeen(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setSeen(true);
          io.disconnect();
        }
      },
      { rootMargin: "1200px 0px" }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [seen]);

  if (cam.type === "youtube") {
    return (
      <div ref={wrapRef} className={compact ? "cam-box-compact" : "cam-box"} style={frameStyle("#000")}>
        {seen && playing ? (
          <iframe
            src={`https://www.youtube-nocookie.com/embed/${cam.videoId}?autoplay=1&mute=1&controls=1&modestbranding=1&rel=0`}
            style={{ width: "100%", height: "100%", border: "none" }}
            allow="autoplay; encrypted-media"
            allowFullScreen
            title={`${cam.resort} live snow stake`}
          />
        ) : (
          <button
            onClick={() => setPlaying(true)}
            aria-label={`Play ${cam.resort} YouTube live stream`}
            style={{
              position: "relative",
              width: "100%",
              height: "100%",
              padding: 0,
              border: "none",
              cursor: "pointer",
              background: "#0a0f1a",
              display: "block",
            }}
          >
            {seen && (
              <img
                src={`https://i.ytimg.com/vi/${cam.videoId}/hqdefault.jpg`}
                alt={`${cam.resort} live stream preview`}
                loading="lazy"
                style={{
                  width: "100%",
                  height: "100%",
                  objectFit: "cover",
                  opacity: 0.78,
                  display: "block",
                }}
              />
            )}
            <span
              style={{
                position: "absolute",
                inset: 0,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <span
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 6,
                  padding: compact ? "6px 10px" : "10px 16px",
                  borderRadius: 999,
                  background: "rgba(6,10,19,0.86)",
                  border: "1px solid rgba(239,68,68,0.5)",
                  color: "#fff",
                  fontFamily: mono,
                  fontSize: compact ? 10 : 12,
                  fontWeight: 700,
                  letterSpacing: "0.06em",
                }}
              >
                <span style={{ width: 6, height: 6, borderRadius: "50%", background: "#ef4444" }} />
                {compact ? "▶ LIVE" : "▶ PLAY LIVE VIDEO"}
              </span>
            </span>
          </button>
        )}
        {!playing && <SnowOverlay snowIn={snowIn} fcstIn={fcstIn} compact={compact} />}
      </div>
    );
  }

  if (cam.type === "iframe") {
    const show = seen && playing;
    return (
      <div ref={wrapRef} className={compact ? "cam-box-compact" : "cam-box"} style={frameStyle("#000")}>
        {show ? (
          <iframe
            src={cam.src}
            style={{ width: "100%", height: "100%", border: "none" }}
            allow="autoplay; encrypted-media"
            allowFullScreen
            title={`${cam.resort} live snow stake`}
          />
        ) : (
          <button
            onClick={() => setPlaying(true)}
            aria-label={`Play ${cam.resort} live video`}
            style={{
              width: "100%",
              height: "100%",
              border: "none",
              cursor: "pointer",
              background: "linear-gradient(135deg, #0c1220 0%, #111827 100%)",
              color: "#e2e8f0",
              fontFamily: mono,
              fontSize: compact ? 10 : 12,
              fontWeight: 600,
              letterSpacing: "0.08em",
            }}
          >
            {compact ? "▶ LIVE" : "▶ LIVE VIDEO — TAP TO PLAY"}
          </button>
        )}
        {!show && <SnowOverlay snowIn={snowIn} fcstIn={fcstIn} compact={compact} />}
      </div>
    );
  }

  const targetSrc = proxySrc(cam, bucket);
  const [displaySrc, setDisplaySrc] = useState(targetSrc);

  // If SSR rendered the <img> and the browser finished loading it before React
  // hydrated, onLoad will never fire — detect that immediately on mount.
  useEffect(() => {
    const img = imgRef.current;
    if (img && img.complete && img.naturalWidth > 0) {
      setLoaded(true);
      setFrameAt(readFrameTime(img.currentSrc || displaySrc));
    }
  }, [displaySrc]);

  // Flicker-free background refresh: preload the new frame offscreen and only
  // swap once decoded so cards never blank out mid-view.
  useEffect(() => {
    if (targetSrc === displaySrc) return;
    if (!loaded) {
      setDisplaySrc(targetSrc);
      return;
    }
    let cancelled = false;
    const pre = new Image();
    pre.onload = () => {
      if (!cancelled) {
        setDisplaySrc(targetSrc);
        setTimeout(() => setFrameAt(readFrameTime(targetSrc)), 50);
      }
    };
    pre.src = targetSrc;
    return () => {
      cancelled = true;
    };
  }, [targetSrc, displaySrc, loaded]);

  return (
    <div
      ref={wrapRef}
      className={compact ? "cam-box-compact" : "cam-box"}
      style={frameStyle("#0a0f1a", compact ? "16/9" : cam.aspect)}
    >
      {!loaded && <div className="cam-shimmer" aria-hidden="true" />}
      {seen && (
        <button
          type="button"
          onClick={() => onOpenLightbox(cam.id)}
          aria-label={`Zoom ${cam.resort} snow stake`}
          style={{
            position: "relative",
            zIndex: 1,
            display: "block",
            width: "100%",
            height: "100%",
            padding: 0,
            border: "none",
            background: "transparent",
            cursor: "zoom-in",
          }}
        >
          <img
            ref={imgRef}
            src={displaySrc}
            alt={`${cam.resort} live snow stake`}
            fetchPriority={eager ? "high" : "low"}
            decoding={eager ? "sync" : "async"}
            style={{
              width: "100%",
              height: "100%",
              objectFit: "contain",
              display: "block",
            }}
            onLoad={(e) => {
              setLoaded(true);
              const current = e.currentTarget.currentSrc || displaySrc;
              setTimeout(() => setFrameAt(readFrameTime(current)), 50);
            }}
            onError={() => onLoadFail(cam.id)}
          />
        </button>
      )}
      <TopRightOverlay at={loaded ? frameAt : null} stakeClear={cam.stakeClear} pos={cam.agePos || "right"} compact={compact} />
      <SnowOverlay snowIn={snowIn} fcstIn={fcstIn} compact={compact} />
    </div>
  );
}

function CtrlButton({ onClick, label, pressed, active, children }) {
  return (
    <button
      onClick={onClick}
      title={label}
      aria-label={label}
      aria-pressed={pressed}
      className="ctrl"
      style={{
        background: "none",
        border: "none",
        minWidth: 40,
        minHeight: 40,
        padding: 0,
        margin: "-8px -4px",
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        cursor: "pointer",
        fontSize: 17,
        lineHeight: 1,
        color: active ? "#6ee7b7" : DIM_TEXT,
        fontFamily: mono,
      }}
    >
      {children}
    </button>
  );
}

function opensLabel(opens) {
  if (!opens) return null;
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "America/Denver" });
  if (opens <= today) return null;
  const d = new Date(opens + "T12:00:00");
  return `opens ${d.toLocaleDateString("en-US", { month: "short", day: "numeric" })}`;
}

const fmtDenver = (iso) =>
  new Date(iso).toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: "America/Denver",
  });

function brokenReason(status) {
  if (!status) return "feed unavailable";
  if (status.reason === "stale" && status.frameAt) return `stuck · last ${fmtDenver(status.frameAt)}`;
  if (status.reason === "ended") return "stream ended";
  return "feed offline";
}

function CamCard({
  cam,
  bucket,
  snowIn,
  fcstIn,
  prefs,
  actions,
  isFav,
  favCount,
  eager,
  compact,
  onOpenLightbox,
  onLoadFail,
}) {
  const favIndex = prefs.favs.indexOf(cam.id);
  const subLabel = !compact && cam.cam && cam.cam !== "Snow Stake" ? cam.cam : null;

  return (
    <article className="cam-entry" id={`cam-${cam.id}`}>
      <div className={compact ? "cam-meta-compact" : "cam-meta"}>
        {/* Single clean header line */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 6,
            marginBottom: compact ? 3 : 4,
          }}
        >
          <div style={{ display: "flex", alignItems: "baseline", gap: 7, minWidth: 0, overflow: "hidden" }}>
            {cam.website ? (
              <a
                href={cam.website}
                target="_blank"
                rel="noopener noreferrer"
                className="resort-link"
                title={`${cam.resort} official site`}
                style={{
                  fontSize: compact ? 13 : 15,
                  fontWeight: 700,
                  color: "#f1f5f9",
                  textDecoration: "none",
                  whiteSpace: "nowrap",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                }}
              >
                {cam.resort}
              </a>
            ) : (
              <span style={{ fontSize: compact ? 13 : 15, fontWeight: 700, color: "#f1f5f9" }}>{cam.resort}</span>
            )}
            {subLabel && (
              <span
                style={{
                  fontSize: 12,
                  color: DIM_TEXT,
                  whiteSpace: "nowrap",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                }}
              >
                {subLabel}
              </span>
            )}
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 2, flexShrink: 0 }}>
            {!compact && isFav && favCount > 1 && (
              <>
                <CtrlButton label={`Move ${cam.resort} up`} onClick={() => actions.moveFav(cam.id, -1)}>
                  ↑
                </CtrlButton>
                <CtrlButton label={`Move ${cam.resort} down`} onClick={() => actions.moveFav(cam.id, 1)}>
                  ↓
                </CtrlButton>
              </>
            )}
            <CtrlButton
              label={favIndex >= 0 ? `Unpin ${cam.resort} from favorites` : `Pin ${cam.resort} to the top`}
              pressed={favIndex >= 0}
              active={favIndex >= 0}
              onClick={(e) => actions.toggleFav(cam.id, e)}
            >
              {favIndex >= 0 ? "★" : "☆"}
            </CtrlButton>
          </div>
        </div>
      </div>

      <CamFeed
        cam={cam}
        bucket={bucket}
        eager={eager}
        compact={compact}
        snowIn={snowIn}
        fcstIn={fcstIn}
        onOpenLightbox={onOpenLightbox}
        onLoadFail={onLoadFail}
      />
    </article>
  );
}

function UndoStub({ recent, onUndo }) {
  const text = { hide: "Hidden", pin: "Pinned to top", unpin: "Removed from favorites" }[recent.kind];
  return (
    <div
      data-undo-stub
      style={{
        height: Math.min(recent.height || 84, 120),
        display: "flex",
        alignItems: "center",
        gap: 12,
        padding: "0 16px",
        borderRadius: 10,
        border: "1px dashed #1e293b",
        fontSize: 12,
        color: STATUS_TEXT,
        fontFamily: mono,
        boxSizing: "border-box",
      }}
    >
      <span>
        {recent.resort} · {text}
      </span>
      <button
        onClick={onUndo}
        style={{
          background: "none",
          border: "1px solid #334155",
          borderRadius: 999,
          color: "#6ee7b7",
          fontFamily: mono,
          fontSize: 12,
          padding: "6px 14px",
          cursor: "pointer",
        }}
      >
        Undo
      </button>
    </div>
  );
}

function SnowStrip({ cams, snow }) {
  const top = cams
    .filter((c) => (snow[c.id] || 0) >= 1)
    .sort((a, b) => snow[b.id] - snow[a.id])
    .slice(0, 5);
  if (top.length === 0) return null;
  return (
    <section aria-label="Estimated snowfall in the past 24 hours" className="navrow-wrap">
      <div
        className="navrow"
        style={{ display: "flex", alignItems: "center", gap: 6, overflowX: "auto", paddingRight: 20 }}
      >
        <span
          style={{
            fontSize: 11,
            color: DIM_TEXT,
            fontFamily: mono,
            whiteSpace: "nowrap",
            flexShrink: 0,
          }}
        >
          Last 24h (est.):
        </span>
        {top.map((c) => (
          <button
            key={c.id}
            className="chip"
            style={{ color: "#7dd3fc", padding: "4px 10px" }}
            onClick={() => document.getElementById(`cam-${c.id}`)?.scrollIntoView({ block: "start" })}
          >
            {c.resort} ~{snow[c.id]}&quot;
          </button>
        ))}
      </div>
    </section>
  );
}

const PASSES = [
  ["all", "All"],
  ["epic", "Epic"],
  ["ikon", "Ikon"],
  ["independent", "Independent"],
];

function PassFilter({ value, onChange }) {
  return (
    <div role="group" aria-label="Filter by ski pass" className="seg">
      {PASSES.map(([key, label]) => (
        <button key={key} aria-pressed={value === key} onClick={() => onChange(key)} aria-label={label}>
          {key === "independent" ? (
            <>
              INDEP<span className="hide-xs">ENDENT</span>
              <span className="show-xs">.</span>
            </>
          ) : (
            label.toUpperCase()
          )}
        </button>
      ))}
    </div>
  );
}

function ColsToggle({ cols, onChange }) {
  return (
    <div role="group" aria-label="Mobile grid columns" className="seg mobile-only">
      <button aria-pressed={cols === 1} onClick={() => onChange(1)} aria-label="1 column">
        1×
      </button>
      <button aria-pressed={cols === 2} onClick={() => onChange(2)} aria-label="2 columns">
        2×
      </button>
    </div>
  );
}

const sectionHeader = (label) => (
  <h2
    style={{
      fontSize: 11,
      fontWeight: 700,
      color: DIM_TEXT,
      letterSpacing: "0.16em",
      fontFamily: mono,
      margin: "6px 2px 0",
    }}
  >
    {label}
  </h2>
);

const COLS_KEY = "sc:cols:v1";

export default function HomeClient({ initialData }) {
  const { statuses, snow, forecast } = useLiveData(initialData);
  // Start at rev=0 so initial load hits the shared Edge CDN cache immediately.
  const [bucket, setBucket] = useState(0);
  const [prefs, setPrefs] = useState({ favs: [], hidden: [] });
  const [prefsLoaded, setPrefsLoaded] = useState(false);
  const [showHidden, setShowHidden] = useState(false);
  const [recent, setRecent] = useState(null);
  const [passFilter, setPassFilter] = useState("all");
  const [cols, setCols] = useState(1);
  const [clientFailed, setClientFailed] = useState(() => new Set());
  const [lightboxId, setLightboxId] = useState(null);
  const anchorRef = useRef(null);

  // Refresh frames every 3 minutes while tab is visible (and retry any client-failed cams).
  useVisibleInterval(() => {
    setBucket(Math.floor(Date.now() / 180000));
    setClientFailed((prev) => (prev.size > 0 ? new Set() : prev));
  }, 180000);

  useEffect(() => {
    setPrefs(loadPrefs());
    setPrefsLoaded(true);
    try {
      const savedCols = Number(localStorage.getItem(COLS_KEY));
      if (savedCols === 1 || savedCols === 2) setCols(savedCols);
    } catch {}
    // Support shareable ?pass=ikon|epic|independent links.
    const p = new URLSearchParams(window.location.search).get("pass")?.toLowerCase();
    if (p && PASSES.some(([k]) => k === p)) setPassFilter(p);
  }, []);

  const handleColsChange = (nextCols) => {
    setCols(nextCols);
    try {
      localStorage.setItem(COLS_KEY, String(nextCols));
    } catch {}
  };

  useEffect(() => {
    if (!prefsLoaded) return;
    try {
      localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
    } catch {}
  }, [prefs, prefsLoaded]);

  useEffect(() => {
    if (!recent) return;
    const t = setTimeout(() => setRecent(null), UNDO_MS);
    return () => clearTimeout(t);
  }, [recent]);

  useLayoutEffect(() => {
    if (!recent || anchorRef.current == null) return;
    const stub = document.querySelector("[data-undo-stub]");
    if (stub) window.scrollBy({ top: stub.getBoundingClientRect().top - anchorRef.current, behavior: "instant" });
    anchorRef.current = null;
  }, [recent]);

  const handlePassChange = (nextPass) => {
    setPassFilter(nextPass);
    try {
      const url = new URL(window.location.href);
      if (nextPass === "all") url.searchParams.delete("pass");
      else url.searchParams.set("pass", nextPass);
      window.history.replaceState({}, "", url.toString());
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

  const byId = useMemo(() => Object.fromEntries(CAMS.map((c) => [c.id, c])), []);
  const effectiveState = useCallback(
    (id) => {
      const s = statuses[id]?.state || "ok";
      if (s === "offseason") return "offseason";
      if (s === "down" || clientFailed.has(id)) return "down";
      return "ok";
    },
    [statuses, clientFailed]
  );

  const inPass = (c) => passFilter === "all" || c.pass === passFilter;
  const hiddenCams = CAMS.filter((c) => prefs.hidden.includes(c.id));
  const visibleCams = CAMS.filter((c) => !prefs.hidden.includes(c.id) && inPass(c));

  // Broken cams always go to the bottom (even if pinned).
  const brokenCams = visibleCams.filter((c) => effectiveState(c.id) === "down");
  const offseasonCams = visibleCams.filter((c) => effectiveState(c.id) === "offseason");
  const liveCams = visibleCams.filter((c) => effectiveState(c.id) === "ok");

  // Favorites: live pinned cams only (photo stakes first, video stakes after).
  const favCams = prefs.favs
    .map((id) => byId[id])
    .filter((c) => c && !prefs.hidden.includes(c.id) && inPass(c) && effectiveState(c.id) === "ok");
  const favSet = new Set(favCams.map((c) => c.id));

  // Remaining live cams: photo stakes grouped by region, YouTube/video stakes at the bottom.
  const remainingLive = liveCams.filter((c) => !favSet.has(c.id));
  const bySnowDesc = (a, b) => (snow[b.id] || 0) - (snow[a.id] || 0);
  const photoLiveCams = remainingLive.filter(isPhotoCam).sort(bySnowDesc);
  const videoLiveCams = remainingLive.filter(isVideoCam).sort(bySnowDesc);

  const placeOf = (id) => {
    const fi = favCams.findIndex((c) => c.id === id);
    if (fi >= 0) return { section: "fav", index: fi };
    const pi = photoLiveCams.findIndex((c) => c.id === id);
    if (pi >= 0) return { section: "photos", index: pi };
    const vi = videoLiveCams.findIndex((c) => c.id === id);
    if (vi >= 0) return { section: "video", index: vi };
    return null;
  };

  const act = (kind, id, e) => {
    const place = placeOf(id);
    const card = document.getElementById(`cam-${id}`);
    const wasFavIndex = prefs.favs.indexOf(id);
    const wasHidden = prefs.hidden.includes(id);
    setPrefs((p) => {
      if (kind === "hide")
        return { favs: p.favs.filter((f) => f !== id), hidden: [...p.hidden.filter((h) => h !== id), id] };
      if (kind === "pin") return { ...p, favs: [...p.favs, id] };
      return { ...p, favs: p.favs.filter((f) => f !== id) };
    });
    if (place && card && e) {
      anchorRef.current = card.getBoundingClientRect().top;
      setRecent({
        kind,
        id,
        resort: byId[id].resort,
        height: card.offsetHeight,
        wasFavIndex,
        wasHidden,
        ...place,
      });
    }
  };

  const undo = () => {
    if (!recent) return;
    const { id, wasFavIndex, wasHidden } = recent;
    setPrefs((p) => {
      const favs = p.favs.filter((f) => f !== id);
      if (wasFavIndex >= 0) favs.splice(Math.min(wasFavIndex, favs.length), 0, id);
      const hidden = p.hidden.filter((h) => h !== id);
      if (wasHidden) hidden.push(id);
      return { favs, hidden };
    });
    setRecent(null);
  };

  const actions = {
    toggleFav: (id, e) => act(prefs.favs.includes(id) ? "unpin" : "pin", id, e),
    toggleHide: (id, e) => act("hide", id, e),
    unhide: (id) => setPrefs((p) => ({ ...p, hidden: p.hidden.filter((h) => h !== id) })),
    moveFav: (id, dir) =>
      setPrefs((p) => {
        const favs = [...p.favs];
        const i = favs.indexOf(id);
        const j = i + dir;
        if (i < 0 || j < 0 || j >= favs.length) return p;
        [favs[i], favs[j]] = [favs[j], favs[i]];
        return { ...p, favs };
      }),
  };

  // Ordered list of all live photo cams for the in-page lightbox swipe/arrows.
  const orderedPhotoCams = useMemo(
    () => favCams.filter(isPhotoCam).concat(photoLiveCams),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [favCams, photoLiveCams]
  );

  // First 3 photo cams load eagerly at high priority (zero IntersectionObserver delay).
  const eagerIds = useMemo(
    () => new Set(orderedPhotoCams.slice(0, 3).map((c) => c.id)),
    [orderedPhotoCams]
  );

  const lightboxIndex = lightboxId ? orderedPhotoCams.findIndex((c) => c.id === lightboxId) : -1;
  const compact = cols === 2;

  const renderList = (cams, section, isFav) => {
    const items = cams.map((cam) => (
      <CamCard
        key={cam.id}
        cam={cam}
        bucket={bucket}
        snowIn={snow[cam.id]}
        fcstIn={forecast[cam.id]}
        prefs={prefs}
        actions={actions}
        isFav={isFav}
        favCount={favCams.length}
        eager={eagerIds.has(cam.id)}
        compact={compact}
        onOpenLightbox={setLightboxId}
        onLoadFail={onLoadFail}
      />
    ));
    if (recent && recent.section === section) {
      const at = Math.min(recent.index, items.length);
      items.splice(at, 0, <UndoStub key={`undo-${recent.id}`} recent={recent} onUndo={undo} />);
    }
    return items;
  };

  const showFavSection = favCams.length > 0 || recent?.section === "fav";
  const listClass = compact ? "cam-grid" : "cam-stack";

  return (
    <div style={{ minHeight: "100vh", background: "#060a13", color: "#e2e8f0" }}>
      <style>{`
        @keyframes shimmer {
          0% { background-position: 200% 0; }
          100% { background-position: -200% 0; }
        }
        @keyframes pulse { 0%, 100% { opacity: 1; } 50% { opacity: 0.3; } }
        .cam-shimmer {
          position: absolute;
          inset: 0;
          background: linear-gradient(90deg, #0a0f1a 25%, #111b2e 50%, #0a0f1a 75%);
          background-size: 200% 100%;
          animation: shimmer 1.6s ease-in-out infinite;
          pointer-events: none;
        }
        .brand-dot { animation: pulse 2.5s ease-in-out infinite; }
        .cam-entry { scroll-margin-top: 60px; }
        .chip {
          font-family: var(--font-mono), monospace;
          font-size: 12px; letter-spacing: 0.04em;
          color: ${DIM_TEXT}; background: #0c1220;
          border: 1px solid #1e293b; border-radius: 999px;
          padding: 6px 11px; cursor: pointer; white-space: nowrap;
        }
        .chip:hover { color: #6ee7b7; border-color: #334155; }
        .wrap { max-width: 1320px; margin: 0 auto; padding-left: 16px; padding-right: 16px; box-sizing: border-box; }
        .main-wrap { max-width: 1320px; margin: 0 auto; padding-left: 16px; padding-right: 16px; box-sizing: border-box; }
        /* Desktop defaults to 3-column grid; tablet 2-column; mobile 1-column full-bleed (with 2x toggle) */
        .cam-stack, .cam-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 14px; }
        .cam-meta, .cam-meta-compact { padding: 0 2px; }
        .section-pad { padding: 0; }
        @media (min-width: 641px) {
          .mobile-only { display: none !important; }
          .cam-box, .cam-box-compact { aspect-ratio: 16/9 !important; }
        }
        @media (max-width: 1023px) and (min-width: 641px) {
          .cam-stack, .cam-grid { grid-template-columns: repeat(2, 1fr); gap: 12px; }
        }
        @media (max-width: 640px) {
          .wrap { padding-left: 10px; padding-right: 10px; }
          .main-wrap { padding-left: 0; padding-right: 0; }
          .cam-stack { display: flex; flex-direction: column; gap: 16px; }
          .cam-grid { display: grid; grid-template-columns: repeat(2, 1fr); padding: 0 8px; gap: 8px; }
          .cam-meta { padding: 0 10px; }
          .section-pad { padding: 0 10px; }
          .cam-box { border-radius: 0 !important; }
          .cam-box-compact { border-radius: 8px !important; }
        }
        @media (max-width: 400px) { .hide-narrow { display: none; } }
        .show-xs { display: none; }
        .sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
        .seg { display: inline-flex; border: 1px solid #1e293b; border-radius: 999px; overflow: hidden; flex-shrink: 0; }
        .seg button {
          font-family: var(--font-mono), monospace; font-size: 12px; letter-spacing: 0.04em;
          color: ${DIM_TEXT}; background: #0c1220; border: none; padding: 0 11px;
          height: 34px; cursor: pointer; white-space: nowrap;
        }
        .seg button + button { border-left: 1px solid #1e293b; }
        .seg button[aria-pressed="true"] { color: #060a13; background: #6ee7b7; font-weight: 700; }
        @media (max-width: 380px) {
          .hide-xs { display: none; }
          .show-xs { display: inline; }
          .seg button { padding: 0 8px; font-size: 11px; }
        }
        .navrow-wrap { position: relative; }
        .navrow-wrap::after {
          content: ""; position: absolute; top: 0; right: 0; bottom: 0; width: 24px;
          background: linear-gradient(90deg, transparent, #060a13);
          pointer-events: none;
        }
        a, button, select { -webkit-tap-highlight-color: transparent; }
        html { -webkit-text-size-adjust: 100%; scroll-behavior: smooth; }
        .navrow { scrollbar-width: none; }
        .navrow::-webkit-scrollbar { display: none; }
        .ctrl:hover { color: #6ee7b7 !important; }
        .resort-link:hover { color: #6ee7b7 !important; text-decoration: underline !important; }
        button:focus-visible, a:focus-visible, select:focus-visible { outline: 2px solid #6ee7b7; outline-offset: 2px; border-radius: 4px; }
        @media (prefers-reduced-motion: reduce) {
          html { scroll-behavior: auto; }
          .brand-dot, .cam-shimmer { animation: none; }
        }
      `}</style>

      {/* Header */}
      <header
        className="wrap"
        style={{
          paddingTop: 10,
          paddingBottom: 6,
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: 10,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 8, minWidth: 0 }}>
          <div
            className="brand-dot"
            style={{
              width: 8,
              height: 8,
              borderRadius: "50%",
              background: "#6ee7b7",
              boxShadow: "0 0 8px rgba(110,231,183,0.5)",
              flexShrink: 0,
            }}
          />
          <h1 style={{ fontSize: 19, fontWeight: 800, letterSpacing: "0.01em", color: "#fff", margin: 0, lineHeight: 1.1 }}>
            SUMMIT<span style={{ color: "#6ee7b7" }}>CAMS</span>
          </h1>
        </div>
        <a
          href="/whiteroom"
          style={{
            fontSize: 12,
            fontWeight: 700,
            letterSpacing: "0.08em",
            fontFamily: mono,
            color: "#6ee7b7",
            background: "rgba(110,231,183,0.08)",
            border: "1px solid rgba(110,231,183,0.35)",
            borderRadius: 999,
            padding: "6px 11px",
            textDecoration: "none",
            whiteSpace: "nowrap",
            flexShrink: 0,
          }}
        >
          ❄ <span className="hide-narrow">THE </span>WHITE ROOM
        </a>
      </header>

      {/* Sticky pass filter + 1x/2x toggle */}
      <nav
        aria-label="Filters"
        style={{
          position: "sticky",
          top: 0,
          zIndex: 5,
          background: "rgba(6,10,19,0.95)",
          backdropFilter: "blur(6px)",
          WebkitBackdropFilter: "blur(6px)",
          borderBottom: "1px solid #0f172a",
        }}
      >
        <div
          className="wrap"
          style={{
            paddingTop: 7,
            paddingBottom: 7,
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 8,
          }}
        >
          <PassFilter value={passFilter} onChange={handlePassChange} />
          <ColsToggle cols={cols} onChange={handleColsChange} />
        </div>
      </nav>

      {/* Main feed */}
      <main className="main-wrap" style={{ paddingTop: 10, paddingBottom: 48 }}>
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <div className="section-pad">
            <SnowStrip cams={liveCams} snow={snow} />
          </div>

          {liveCams.length === 0 && (
            <div className="section-pad" style={{ fontSize: 13, color: STATUS_TEXT, fontFamily: mono, paddingTop: 16 }}>
              No live {PASSES.find(([k]) => k === passFilter)?.[1]} snow stake cams right now.
            </div>
          )}

          {/* 1. Favorites */}
          {showFavSection && (
            <>
              <div className="section-pad">{sectionHeader("★ FAVORITES")}</div>
              <div className={listClass}>{renderList(favCams, "fav", true)}</div>
            </>
          )}

          {/* 2. Working Photo Snow Stakes */}
          {photoLiveCams.length > 0 && (
            <div className={listClass}>{renderList(photoLiveCams, "photos", false)}</div>
          )}

          {/* 3. Live Video / YouTube Stakes (always below photo stakes) */}
          {videoLiveCams.length > 0 && (
            <div
              id="section-live-video"
              style={{ display: "flex", flexDirection: "column", gap: 12, scrollMarginTop: 60, marginTop: 6 }}
            >
              <div className="section-pad">{sectionHeader("▶ LIVE VIDEO STAKES")}</div>
              <div className={listClass}>{renderList(videoLiveCams, "video", false)}</div>
            </div>
          )}

          {/* 4. Broken / Offline Stakes (always compact at the bottom) */}
          {brokenCams.length > 0 && (
            <div className="section-pad" style={{ marginTop: 8 }}>
              {sectionHeader("⚠ CURRENTLY OFFLINE")}
              <div
                style={{
                  marginTop: 8,
                  border: "1px solid #131c2e",
                  borderRadius: 10,
                  overflow: "hidden",
                  background: "#0a0f1a",
                }}
              >
                {brokenCams.map((cam, i) => (
                  <div
                    key={cam.id}
                    id={`cam-${cam.id}`}
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      gap: 10,
                      padding: "10px 14px",
                      borderTop: i > 0 ? "1px solid #131c2e" : "none",
                    }}
                  >
                    <a
                      href={cam.website}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="resort-link"
                      style={{ fontSize: 13, fontWeight: 600, color: STATUS_TEXT, textDecoration: "none" }}
                    >
                      {cam.resort}
                    </a>
                    <span style={{ fontSize: 11, color: "#fbbf24", fontFamily: mono, whiteSpace: "nowrap" }}>
                      {brokenReason(statuses[cam.id])}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 5. Off-season */}
          {offseasonCams.length > 0 && (
            <div className="section-pad" style={{ marginTop: 8 }}>
              {sectionHeader("❄ OFF-SEASON")}
              <div
                style={{
                  marginTop: 8,
                  border: "1px solid #131c2e",
                  borderRadius: 10,
                  overflow: "hidden",
                }}
              >
                {offseasonCams.map((cam, i) => (
                  <div
                    key={cam.id}
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      padding: "10px 14px",
                      borderTop: i > 0 ? "1px solid #0c1220" : "none",
                    }}
                  >
                    <a
                      href={cam.website}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="resort-link"
                      style={{ fontSize: 13, fontWeight: 600, color: STATUS_TEXT, textDecoration: "none" }}
                    >
                      {cam.resort}
                    </a>
                    <span
                      style={{
                        fontSize: 12,
                        color: opensLabel(cam.opens) ? "#6ee7b7" : DIM_TEXT,
                        fontFamily: mono,
                        whiteSpace: "nowrap",
                      }}
                    >
                      {opensLabel(cam.opens) || cam.elevation}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 6. Hidden */}
          {hiddenCams.length > 0 && (
            <div className="section-pad" style={{ textAlign: "center", marginTop: 4 }}>
              <button className="chip" onClick={() => setShowHidden((s) => !s)}>
                {showHidden
                  ? "COLLAPSE HIDDEN"
                  : `${hiddenCams.length} HIDDEN CAM${hiddenCams.length > 1 ? "S" : ""} — SHOW`}
              </button>
              {showHidden && (
                <div style={{ marginTop: 10 }}>
                  {hiddenCams.map((cam) => (
                    <div
                      key={cam.id}
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        padding: "8px 14px",
                        fontSize: 12,
                        color: STATUS_TEXT,
                      }}
                    >
                      <span>{cam.resort}</span>
                      <button
                        className="chip"
                        onClick={() => actions.unhide(cam.id)}
                        style={{ color: "#6ee7b7", padding: "4px 10px" }}
                      >
                        unhide
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <footer
          className="section-pad"
          style={{
            marginTop: 44,
            paddingTop: 18,
            borderTop: "1px solid rgba(255,255,255,0.05)",
            textAlign: "center",
          }}
        >
          <div style={{ fontSize: 12, color: DIM_TEXT, fontFamily: mono, lineHeight: 1.9 }}>
            summitcams.live — Colorado snow stake webcams
            <br />
            Snow data:{" "}
            <a href="https://open-meteo.com/" target="_blank" rel="noopener noreferrer" style={{ color: STATUS_TEXT }}>
              Open-Meteo
            </a>{" "}
            ·{" "}
            <a href="mailto:aj@summitcams.live" style={{ color: STATUS_TEXT }}>
              aj@summitcams.live
            </a>
          </div>
        </footer>
      </main>

      {/* Tap-to-zoom Lightbox */}
      {lightboxIndex >= 0 && (
        <Lightbox
          cams={orderedPhotoCams}
          index={lightboxIndex}
          bucket={bucket}
          snow={snow}
          forecast={forecast}
          isFav={prefs.favs.includes(orderedPhotoCams[lightboxIndex].id)}
          onClose={() => setLightboxId(null)}
          onSelect={(nextIdx) => setLightboxId(orderedPhotoCams[nextIdx]?.id || null)}
          onToggleFav={(id) => actions.toggleFav(id)}
          onHide={(id) => actions.toggleHide(id)}
        />
      )}
    </div>
  );
}
