"use client";

import { useState, useEffect, useLayoutEffect, useMemo, useRef, useCallback } from "react";
import { CAMS, proxySrc } from "../cams";
import { PREFS_KEY, loadPrefs, useLiveData, useVisibleInterval } from "../lib/client";
import { PASS_META, slugForCam } from "../lib/resorts";
import Lightbox from "./Lightbox";
import { PlayIcon, StarIcon, TvIcon } from "./Icons";

const mono = "var(--font-mono), monospace";
const MUTED = "#8d96a5";
const SUBTLE = "#6b7482";
const UNDO_MS = 6000;
const COLS_KEY = "sc:cols:v1";

const isPhotoCam = (c) => c.type === "image" || c.type === "timecam";
const isVideoCam = (c) => c.type === "youtube" || c.type === "iframe";

const frameStyle = (bg, aspect = "16/9") => ({
  position: "relative",
  width: "100%",
  aspectRatio: aspect,
  background: bg,
  borderRadius: 8,
  overflow: "hidden",
});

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
        gap: 2,
        pointerEvents: "none",
      }}
    >
      {ageText && (
        <span
          style={{
            fontSize: compact ? 10 : 11,
            fontFamily: mono,
            fontVariantNumeric: "tabular-nums",
            color: stale ? "#f59e0b" : "#f4f6f9",
            background: "rgba(11, 13, 16, 0.82)",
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
            fontVariantNumeric: "tabular-nums",
            color: "#cbd5e1",
            background: "rgba(11, 13, 16, 0.78)",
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

function SnowOverlay({ fcstIn, compact }) {
  const next = Math.round(fcstIn || 0);
  if (next < 1) return null;
  return (
    <div
      style={{
        position: "absolute",
        zIndex: 2,
        left: compact ? 5 : 8,
        top: compact ? 5 : 8,
        pointerEvents: "none",
      }}
    >
      <span
        style={{
          fontSize: compact ? 10 : 11,
          fontWeight: 600,
          fontFamily: mono,
          fontVariantNumeric: "tabular-nums",
          color: "#7dd3fc",
          background: "rgba(11, 13, 16, 0.84)",
          borderRadius: 5,
          padding: compact ? "2px 5px" : "2px 7px",
          display: "inline-block",
        }}
      >
        {compact ? `Next ~${next}" est.` : `Next 24h: ~${next}" est.`}
      </span>
    </div>
  );
}

function PhotoFeed({ cam, bucket, eager, compact, fcstIn, onOpenLightbox, onLoadFail }) {
  const imgRef = useRef(null);
  const retryTimer = useRef(null);
  const [loaded, setLoaded] = useState(false);
  const [frameAt, setFrameAt] = useState(null);
  const [retryCount, setRetryCount] = useState(0);
  const [retrying, setRetrying] = useState(false);
  const targetSrc = proxySrc(cam, bucket);
  const [displaySrc, setDisplaySrc] = useState(targetSrc);

  useEffect(() => {
    setRetryCount(0);
    setRetrying(false);
    clearTimeout(retryTimer.current);
  }, [displaySrc]);

  useEffect(() => () => clearTimeout(retryTimer.current), []);

  useEffect(() => {
    const img = imgRef.current;
    if (img && img.complete && img.naturalWidth > 0) {
      setLoaded(true);
      setFrameAt(readFrameTime(img.currentSrc || displaySrc));
    }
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

  return (
    <div
      className={compact ? "cam-box-compact" : "cam-box"}
      style={frameStyle("#111419", compact ? "16/9" : cam.aspect)}
    >
      {(!loaded || retrying) && <div className="cam-shimmer" aria-hidden="true" />}
      {!retrying && (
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
            key={`${cam.id}-${retryCount}`}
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
            onError={handleImgError}
          />
        </button>
      )}
      <TopRightOverlay
        at={loaded ? frameAt : null}
        stakeClear={cam.stakeClear}
        pos={cam.agePos || "right"}
        compact={compact}
      />
      <SnowOverlay fcstIn={fcstIn} compact={compact} />
    </div>
  );
}

function CamFeed({ cam, bucket, eager, compact, fcstIn, onOpenLightbox, onLoadFail }) {
  const wrapRef = useRef(null);
  const isPhoto = isPhotoCam(cam);
  const [seen, setSeen] = useState(Boolean(eager || isPhoto));
  const [playing, setPlaying] = useState(false);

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

  if (isPhoto) {
    return (
      <PhotoFeed
        cam={cam}
        bucket={bucket}
        eager={eager}
        compact={compact}
        fcstIn={fcstIn}
        onOpenLightbox={onOpenLightbox}
        onLoadFail={onLoadFail}
      />
    );
  }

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
            aria-label={`Play ${cam.resort} live video`}
            style={{
              position: "relative",
              width: "100%",
              height: "100%",
              padding: 0,
              border: "none",
              cursor: "pointer",
              background: "#111419",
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
                  gap: 7,
                  padding: compact ? "6px 10px" : "9px 15px",
                  borderRadius: 999,
                  background: "rgba(11, 13, 16, 0.86)",
                  border: "1px solid #303744",
                  color: "#f4f6f9",
                  fontSize: compact ? 11 : 13,
                  fontWeight: 600,
                }}
              >
                <PlayIcon size={compact ? 10 : 12} />
                {compact ? "Live" : "Play live video"}
              </span>
            </span>
          </button>
        )}
        {!playing && <TopRightOverlay at={null} stakeClear={cam.stakeClear} compact={compact} />}
        {!playing && <SnowOverlay fcstIn={fcstIn} compact={compact} />}
      </div>
    );
  }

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
            background: "#111419",
            color: "#f4f6f9",
            fontSize: compact ? 11 : 13,
            fontWeight: 500,
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            gap: 7,
          }}
        >
          <PlayIcon size={compact ? 10 : 12} />
          {compact ? "Live" : "Tap to play live video"}
        </button>
      )}
      {!show && <TopRightOverlay at={null} stakeClear={cam.stakeClear} compact={compact} />}
      {!show && <SnowOverlay fcstIn={fcstIn} compact={compact} />}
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
        minWidth: 38,
        minHeight: 38,
        padding: 0,
        margin: "-7px -4px",
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        cursor: "pointer",
        color: active ? "#f4f6f9" : SUBTLE,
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
  hasSnotel,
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
  const snow24 = Math.round(snowIn || 0);

  return (
    <article className="cam-entry" id={`cam-${cam.id}`}>
      <div className={compact ? "cam-meta-compact" : "cam-meta"}>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 6,
            marginBottom: compact ? 4 : 5,
          }}
        >
          <div style={{ display: "flex", alignItems: "baseline", gap: 7, minWidth: 0, overflow: "hidden" }}>
            <a
              href={`/resort/${slugForCam(cam)}`}
              className="resort-link"
              title={`${cam.resort} snow stake details and SNOTEL`}
              style={{
                fontSize: compact ? 13 : 15,
                fontWeight: 600,
                color: "#f4f6f9",
                textDecoration: "none",
                whiteSpace: "nowrap",
                overflow: "hidden",
                textOverflow: "ellipsis",
              }}
            >
              {cam.resort}
            </a>
            {snow24 >= 1 && (
              <span
                title={hasSnotel ? "Measured 24h snowfall at nearby SNOTEL station" : "Estimated 24h snowfall"}
                style={{
                  fontSize: compact ? 11 : 12,
                  fontWeight: 600,
                  fontFamily: mono,
                  fontVariantNumeric: "tabular-nums",
                  color: "#7dd3fc",
                  whiteSpace: "nowrap",
                  flexShrink: 0,
                }}
              >
                {hasSnotel ? `+${snow24}"` : `~${snow24}"`}
                {compact ? "" : " 24h"}
              </span>
            )}
            {subLabel && (
              <span
                style={{
                  fontSize: 12,
                  color: MUTED,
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
              <StarIcon filled={favIndex >= 0} size={compact ? 14 : 16} />
            </CtrlButton>
          </div>
        </div>
      </div>

      <CamFeed
        cam={cam}
        bucket={bucket}
        eager={eager}
        compact={compact}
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
        height: Math.min(recent.height || 80, 110),
        display: "flex",
        alignItems: "center",
        gap: 12,
        padding: "0 16px",
        borderRadius: 8,
        border: "1px dashed #252a33",
        fontSize: 13,
        color: MUTED,
        boxSizing: "border-box",
      }}
    >
      <span>
        {recent.resort} · {text}
      </span>
      <button
        onClick={onUndo}
        style={{
          background: "#15181e",
          border: "1px solid #303744",
          borderRadius: 999,
          color: "#f4f6f9",
          fontSize: 12,
          fontWeight: 500,
          padding: "5px 12px",
          cursor: "pointer",
        }}
      >
        Undo
      </button>
    </div>
  );
}

function SnowStrip({ cams, forecast }) {
  const top = cams
    .filter((c) => Math.round(forecast[c.id] || 0) >= 1)
    .sort((a, b) => (forecast[b.id] || 0) - (forecast[a.id] || 0))
    .slice(0, 5);
  if (top.length === 0) return null;
  return (
    <section aria-label="Forecast snowfall for the next 24 hours" className="navrow-wrap">
      <div
        className="navrow"
        style={{ display: "flex", alignItems: "center", gap: 6, overflowX: "auto", paddingRight: 20 }}
      >
        <span
          style={{
            fontSize: 12,
            color: MUTED,
            whiteSpace: "nowrap",
            flexShrink: 0,
          }}
        >
          Next 24h (est.):
        </span>
        {top.map((c) => (
          <button
            key={c.id}
            className="chip"
            style={{ color: "#7dd3fc", padding: "4px 10px" }}
            onClick={() => document.getElementById(`cam-${c.id}`)?.scrollIntoView({ block: "start" })}
          >
            {c.resort}{" "}
            <span style={{ fontFamily: mono, fontVariantNumeric: "tabular-nums" }}>
              ~{Math.round(forecast[c.id])}&quot;
            </span>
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
      {PASSES.map(([key, label]) => {
        const href = key === "all" ? "/" : `/${key}`;
        return (
          <a
            key={key}
            href={href}
            aria-current={value === key ? "page" : undefined}
            aria-label={label}
            onClick={(e) => {
              if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
              e.preventDefault();
              onChange(key);
            }}
          >
            {key === "independent" ? (
              <>
                Indep<span className="hide-xs">endent</span>
                <span className="show-xs">.</span>
              </>
            ) : (
              label
            )}
          </a>
        );
      })}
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
      fontSize: 12,
      fontWeight: 600,
      color: MUTED,
      letterSpacing: "0.02em",
      margin: "6px 2px 0",
    }}
  >
    {label}
  </h2>
);

export default function HomeClient({ initialData, initialPass = "all", passRoute = false }) {
  const { statuses, snow, forecast, snotel } = useLiveData(initialData);
  const [bucket, setBucket] = useState(0);
  const [prefs, setPrefs] = useState({ favs: [], hidden: [] });
  const [prefsLoaded, setPrefsLoaded] = useState(false);
  const [showHidden, setShowHidden] = useState(false);
  const [recent, setRecent] = useState(null);
  const [passFilter, setPassFilter] = useState(initialPass);
  const [cols, setCols] = useState(1);
  const [clientFailed, setClientFailed] = useState(() => new Set());
  const [lightboxId, setLightboxId] = useState(null);
  const anchorRef = useRef(null);

  useVisibleInterval(() => {
    setBucket(Math.floor(Date.now() / 180000));
    setClientFailed((prev) => (prev.size > 0 ? new Set() : prev));
  }, 180000);

  // Automatically recover any cams that failed during a brief cell drop (e.g. I-70 tunnel).
  useEffect(() => {
    const onOnline = () => {
      setClientFailed((prev) => (prev.size > 0 ? new Set() : prev));
      setBucket(Math.floor(Date.now() / 180000));
    };
    window.addEventListener("online", onOnline);
    return () => window.removeEventListener("online", onOnline);
  }, []);

  useEffect(() => {
    setPrefs(loadPrefs());
    setPrefsLoaded(true);
    try {
      const savedCols = Number(localStorage.getItem(COLS_KEY));
      if (savedCols === 1 || savedCols === 2) setCols(savedCols);
    } catch {}
    if (initialPass === "all") {
      const p = new URLSearchParams(window.location.search).get("pass")?.toLowerCase();
      if (p && PASSES.some(([k]) => k === p)) setPassFilter(p);
    }
  }, [initialPass]);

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
      const nextPath = nextPass === "all" ? "/" : `/${nextPass}`;
      window.history.replaceState({}, "", nextPath);
      document.title =
        nextPass === "all"
          ? "SummitCams | Live Colorado Snow Stake Webcams"
          : PASS_META[nextPass]?.title || "SummitCams";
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

  const brokenCams = visibleCams.filter((c) => effectiveState(c.id) === "down");
  const offseasonCams = visibleCams.filter((c) => effectiveState(c.id) === "offseason");
  const liveCams = visibleCams.filter((c) => effectiveState(c.id) === "ok");

  const favCams = prefs.favs
    .map((id) => byId[id])
    .filter((c) => c && !prefs.hidden.includes(c.id) && inPass(c) && effectiveState(c.id) === "ok");
  const favSet = new Set(favCams.map((c) => c.id));

  const remainingLive = liveCams.filter((c) => !favSet.has(c.id));
  const photoLiveCams = remainingLive.filter(isPhotoCam);
  const videoLiveCams = remainingLive.filter(isVideoCam);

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

  const orderedPhotoCams = useMemo(
    () => favCams.filter(isPhotoCam).concat(photoLiveCams),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [favCams, photoLiveCams]
  );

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
        hasSnotel={Boolean(snotel?.[cam.id])}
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
    <div style={{ minHeight: "100vh", background: "#0b0d10", color: "#f4f6f9" }}>
      <style>{`
        @keyframes shimmer {
          0% { background-position: 200% 0; }
          100% { background-position: -200% 0; }
        }
        .cam-shimmer {
          position: absolute;
          inset: 0;
          background: linear-gradient(90deg, #111419 25%, #1a1f27 50%, #111419 75%);
          background-size: 200% 100%;
          animation: shimmer 1.6s ease-in-out infinite;
          pointer-events: none;
        }
        .cam-entry { scroll-margin-top: 60px; }
        .chip {
          font-size: 12px; font-weight: 500;
          color: ${MUTED}; background: #15181e;
          border: 1px solid #252a33; border-radius: 999px;
          padding: 5px 11px; cursor: pointer; white-space: nowrap;
        }
        .chip:hover { color: #f4f6f9; border-color: #3a4250; }
        .wrap { max-width: 1320px; margin: 0 auto; padding-left: 16px; padding-right: 16px; box-sizing: border-box; }
        .main-wrap { max-width: 1320px; margin: 0 auto; padding-left: 16px; padding-right: 16px; box-sizing: border-box; }
        .cam-stack, .cam-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 16px; }
        .cam-meta, .cam-meta-compact { padding: 0 2px; }
        .section-pad { padding: 0; }
        @media (min-width: 641px) {
          .mobile-only { display: none !important; }
          .cam-box, .cam-box-compact { aspect-ratio: 16/9 !important; }
        }
        @media (max-width: 1023px) and (min-width: 641px) {
          .cam-stack, .cam-grid { grid-template-columns: repeat(2, 1fr); gap: 14px; }
        }
        @media (max-width: 640px) {
          .wrap { padding-left: 10px; padding-right: 10px; }
          .main-wrap { padding-left: 0; padding-right: 0; }
          .cam-stack { display: flex; flex-direction: column; gap: 16px; }
          .cam-grid { display: grid; grid-template-columns: repeat(2, 1fr); padding: 0 8px; gap: 8px; }
          .cam-meta { padding: 0 10px; }
          .section-pad { padding: 0 10px; }
          .cam-box { border-radius: 0 !important; }
          .cam-box-compact { border-radius: 6px !important; }
        }
        .show-xs { display: none; }
        .seg {
          display: inline-flex;
          background: #15181e;
          border: 1px solid #252a33;
          border-radius: 999px;
          padding: 2px;
          flex-shrink: 0;
        }
        .seg a, .seg button {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          text-decoration: none;
          font-size: 13px; font-weight: 500;
          color: ${MUTED}; background: transparent; border: none; border-radius: 999px;
          padding: 0 12px; height: 30px; cursor: pointer; white-space: nowrap;
        }
        .seg a[aria-current="page"], .seg button[aria-pressed="true"] { color: #0b0d10; background: #f4f6f9; font-weight: 600; }
        @media (max-width: 380px) {
          .hide-xs { display: none; }
          .show-xs { display: inline; }
          .seg a, .seg button { padding: 0 9px; font-size: 12px; }
        }
        .navrow-wrap { position: relative; }
        .navrow-wrap::after {
          content: ""; position: absolute; top: 0; right: 0; bottom: 0; width: 24px;
          background: linear-gradient(90deg, transparent, #0b0d10);
          pointer-events: none;
        }
        .wr-link {
          font-size: 13px; font-weight: 500;
          color: #f4f6f9; background: #15181e;
          border: 1px solid #252a33; border-radius: 999px;
          padding: 6px 12px; text-decoration: none;
          display: inline-flex; align-items: center; gap: 6px;
          white-space: nowrap; flex-shrink: 0;
        }
        .wr-link:hover { background: #1c2028; border-color: #363e4b; }
        a, button { -webkit-tap-highlight-color: transparent; }
        html { -webkit-text-size-adjust: 100%; scroll-behavior: smooth; }
        .navrow { scrollbar-width: none; }
        .navrow::-webkit-scrollbar { display: none; }
        .ctrl:hover { color: #f4f6f9 !important; }
        .resort-link:hover { text-decoration: underline !important; }
        .footer-link { color: #cbd5e1; text-decoration: none; }
        .footer-link:hover { color: #f4f6f9; text-decoration: underline; }
        button:focus-visible, a:focus-visible { outline: 2px solid #f4f6f9; outline-offset: 2px; border-radius: 4px; }
        @media (prefers-reduced-motion: reduce) {
          html { scroll-behavior: auto; }
          .cam-shimmer { animation: none; }
        }
      `}</style>

      {/* Header */}
      <header
        className="wrap"
        style={{
          paddingTop: 12,
          paddingBottom: 8,
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: 10,
        }}
      >
        {passRoute && passFilter !== "all" ? (
          <div
            style={{
              fontSize: 20,
              fontWeight: 700,
              letterSpacing: "-0.025em",
              color: "#f4f6f9",
              margin: 0,
              lineHeight: 1.1,
            }}
          >
            <a href="/" style={{ color: "inherit", textDecoration: "none" }}>
              SummitCams
            </a>
          </div>
        ) : (
          <h1
            style={{
              fontSize: 20,
              fontWeight: 700,
              letterSpacing: "-0.025em",
              color: "#f4f6f9",
              margin: 0,
              lineHeight: 1.1,
            }}
          >
            <a
              href="#top"
              onClick={(e) => {
                e.preventDefault();
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
              style={{ color: "inherit", textDecoration: "none" }}
            >
              SummitCams
            </a>
          </h1>
        )}
        <a
          href={passFilter === "all" ? "/whiteroom" : `/whiteroom?pass=${passFilter}`}
          className="wr-link"
          title="TV View, cast to Apple TV or Chromecast"
        >
          <TvIcon size={14} />
          TV View
        </a>
      </header>

      {/* Sticky pass filter + mobile 1x/2x toggle */}
      <nav
        aria-label="Filters"
        style={{
          position: "sticky",
          top: 0,
          zIndex: 5,
          background: "#0b0d10",
          borderBottom: "1px solid #1a1e25",
        }}
      >
        <div
          className="wrap"
          style={{
            paddingTop: 8,
            paddingBottom: 8,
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
      <main className="main-wrap" style={{ paddingTop: 12, paddingBottom: 48 }}>
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          {passRoute && passFilter !== "all" && PASS_META[passFilter] && (
            <div className="section-pad" style={{ paddingTop: 2 }}>
              <h1
                style={{
                  fontSize: 18,
                  fontWeight: 600,
                  letterSpacing: "-0.02em",
                  color: "#f4f6f9",
                  margin: 0,
                  lineHeight: 1.25,
                }}
              >
                {PASS_META[passFilter].heading}
              </h1>
              <p style={{ fontSize: 13, color: MUTED, margin: "4px 0 0", lineHeight: 1.5 }}>
                {PASS_META[passFilter].subtitle}
                {PASS_META[passFilter].note ? ` ${PASS_META[passFilter].note}` : ""}
              </p>
            </div>
          )}
          <div className="section-pad">
            <SnowStrip cams={liveCams} forecast={forecast} />
          </div>

          {liveCams.length === 0 && (
            <div className="section-pad" style={{ fontSize: 13, color: MUTED, paddingTop: 16 }}>
              No live {PASSES.find(([k]) => k === passFilter)?.[1]} snow stake cams right now.
            </div>
          )}

          {/* 1. Favorites */}
          {showFavSection && (
            <>
              <div className="section-pad">{sectionHeader("Pinned")}</div>
              <div className={listClass}>{renderList(favCams, "fav", true)}</div>
            </>
          )}

          {/* 2. Working Photo Snow Stakes */}
          {photoLiveCams.length > 0 && (
            <div className={listClass}>{renderList(photoLiveCams, "photos", false)}</div>
          )}

          {/* 3. Live Video / YouTube Stakes */}
          {videoLiveCams.length > 0 && (
            <div
              id="section-live-video"
              style={{ display: "flex", flexDirection: "column", gap: 12, scrollMarginTop: 60, marginTop: 8 }}
            >
              <div className="section-pad">{sectionHeader("Live video stakes")}</div>
              <div className={listClass}>{renderList(videoLiveCams, "video", false)}</div>
            </div>
          )}

          {/* 4. Broken / Offline Stakes */}
          {brokenCams.length > 0 && (
            <div className="section-pad" style={{ marginTop: 8 }}>
              {sectionHeader("Currently offline")}
              <div
                style={{
                  marginTop: 8,
                  border: "1px solid #222730",
                  borderRadius: 8,
                  overflow: "hidden",
                  background: "#111419",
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
                      borderTop: i > 0 ? "1px solid #1e232b" : "none",
                    }}
                  >
                    <a
                      href={`/resort/${slugForCam(cam)}`}
                      className="resort-link"
                      style={{ fontSize: 13, fontWeight: 500, color: "#cbd5e1", textDecoration: "none" }}
                    >
                      {cam.resort}
                    </a>
                    <span
                      style={{
                        fontSize: 11,
                        color: "#f59e0b",
                        fontFamily: mono,
                        fontVariantNumeric: "tabular-nums",
                        whiteSpace: "nowrap",
                      }}
                    >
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
              {sectionHeader("Off-season")}
              <div
                style={{
                  marginTop: 8,
                  border: "1px solid #222730",
                  borderRadius: 8,
                  overflow: "hidden",
                  background: "#111419",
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
                      borderTop: i > 0 ? "1px solid #1e232b" : "none",
                    }}
                  >
                    <a
                      href={`/resort/${slugForCam(cam)}`}
                      className="resort-link"
                      style={{ fontSize: 13, fontWeight: 500, color: "#cbd5e1", textDecoration: "none" }}
                    >
                      {cam.resort}
                    </a>
                    <span
                      style={{
                        fontSize: 12,
                        color: opensLabel(cam.opens) ? "#f4f6f9" : MUTED,
                        fontFamily: mono,
                        fontVariantNumeric: "tabular-nums",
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
                  ? "Collapse hidden"
                  : `${hiddenCams.length} hidden cam${hiddenCams.length > 1 ? "s" : ""} · show`}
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
                        fontSize: 13,
                        color: MUTED,
                      }}
                    >
                      <span>{cam.resort}</span>
                      <button
                        className="chip"
                        onClick={() => actions.unhide(cam.id)}
                        style={{ color: "#f4f6f9", padding: "4px 10px" }}
                      >
                        Unhide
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
            marginTop: 48,
            paddingTop: 18,
            borderTop: "1px solid #1a1e25",
            textAlign: "center",
          }}
        >
          <nav
            aria-label="Site links"
            style={{
              display: "flex",
              flexWrap: "wrap",
              justifyContent: "center",
              gap: "6px 14px",
              fontSize: 12,
              marginBottom: 8,
            }}
          >
            <a href="/resorts" className="footer-link">
              Directory &amp; clear times
            </a>
            <a href="/epic" className="footer-link">
              Epic Pass
            </a>
            <a href="/ikon" className="footer-link">
              Ikon Pass
            </a>
            <a href="/independent" className="footer-link">
              Independent
            </a>
            <a href="/whiteroom" className="footer-link">
              TV View
            </a>
          </nav>
          <div style={{ fontSize: 12, color: MUTED, lineHeight: 1.9 }}>
            summitcams.live · Colorado snow stake webcams · Snow data:{" "}
            <a href="https://open-meteo.com/" target="_blank" rel="noopener noreferrer" className="footer-link">
              Open-Meteo
            </a>{" "}
            &amp; USDA SNOTEL ·{" "}
            <a href="mailto:aj@summitcams.live" className="footer-link">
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
          forecast={forecast}
          snotel={snotel}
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
