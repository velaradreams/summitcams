"use client";

import { useState, useEffect, useMemo, useCallback } from "react";
import { CAMS, WHITE_ROOM_DEFAULT, proxySrc } from "../cams";
import { loadPrefs, useLiveData, useVisibleInterval } from "../lib/client";
import Lightbox from "./Lightbox";

const mono = "var(--font-mono), monospace";
const DIM_TEXT = "#7b8798";

const PASSES = [
  ["all", "All"],
  ["epic", "Epic"],
  ["ikon", "Ikon"],
  ["independent", "Indep."],
];

const isPhotoCam = (c) => c.type === "image" || c.type === "timecam";

// Roster: favorites first, then default nine, then other live cams.
// Photo stakes first, YouTube/video stakes after, capped at 9.
function buildRoster({ favs, hidden }, statuses, clientFailed, passFilter) {
  const byId = Object.fromEntries(CAMS.map((c) => [c.id, c]));
  const isLive = (id) => (statuses[id]?.state || "ok") === "ok" && !clientFailed.has(id);
  const inPass = (c) => passFilter === "all" || c.pass === passFilter;
  const seen = new Set();
  const pool = [];
  const push = (id) => {
    const c = byId[id];
    if (!c || seen.has(id) || hidden.includes(id) || !isLive(id) || !inPass(c)) return;
    seen.add(id);
    pool.push(c);
  };
  favs.forEach(push);
  WHITE_ROOM_DEFAULT.forEach(push);
  CAMS.forEach((c) => push(c.id));

  // Keep photo cams ahead of video/YouTube embeds unless explicitly favorited first.
  const photos = pool.filter(isPhotoCam);
  const videos = pool.filter((c) => !isPhotoCam(c));
  return photos.concat(videos).slice(0, 9);
}

function Tile({ cam, bucket, snowIn, onOpenLightbox, onLoadFail }) {
  const [playing, setPlaying] = useState(false);

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        background: "#0a0f1a",
        borderRadius: 8,
        overflow: "hidden",
        border: "1px solid #131c2e",
      }}
    >
      {/* Slim label bar ABOVE the frame so it never covers the snow ruler */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: 8,
          padding: "6px 9px",
          borderBottom: "1px solid #131c2e",
          background: "#0c1220",
        }}
      >
        <a
          href={cam.website}
          target="_blank"
          rel="noopener noreferrer"
          style={{
            fontSize: 12,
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
        {Math.round(snowIn || 0) >= 1 && (
          <span
            style={{ fontSize: 11, fontWeight: 700, color: "#c4b5fd", fontFamily: mono, whiteSpace: "nowrap" }}
            title="Forecast snowfall for the next 24 hours"
          >
            Next 24h: ~{Math.round(snowIn)}&quot; est.
          </span>
        )}
      </div>

      {/* Feed */}
      <div style={{ position: "relative", aspectRatio: "16/9", background: "#060a13" }}>
        {cam.type === "youtube" ? (
          playing ? (
            <iframe
              src={`https://www.youtube-nocookie.com/embed/${cam.videoId}?autoplay=1&mute=1&controls=0&modestbranding=1&rel=0`}
              style={{ width: "100%", height: "100%", border: "none" }}
              allow="autoplay; encrypted-media"
              title={cam.resort}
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
                background: "#060a13",
              }}
            >
              <img
                src={`https://i.ytimg.com/vi/${cam.videoId}/hqdefault.jpg`}
                alt={cam.resort}
                loading="lazy"
                style={{ width: "100%", height: "100%", objectFit: "cover", opacity: 0.78, display: "block" }}
              />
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
                    padding: "6px 12px",
                    borderRadius: 999,
                    background: "rgba(6,10,19,0.85)",
                    border: "1px solid rgba(239,68,68,0.5)",
                    color: "#fff",
                    fontSize: 11,
                    fontFamily: mono,
                    fontWeight: 700,
                  }}
                >
                  ▶ PLAY LIVE
                </span>
              </span>
            </button>
          )
        ) : cam.type === "iframe" ? (
          playing ? (
            <iframe
              src={cam.src}
              style={{ width: "100%", height: "100%", border: "none" }}
              allow="autoplay; encrypted-media"
              title={cam.resort}
            />
          ) : (
            <button
              onClick={() => setPlaying(true)}
              style={{
                width: "100%",
                height: "100%",
                border: "none",
                cursor: "pointer",
                background: "#0c1220",
                color: "#e2e8f0",
                fontFamily: mono,
                fontSize: 11,
              }}
            >
              ▶ TAP TO PLAY
            </button>
          )
        ) : (
          <button
            type="button"
            onClick={() => onOpenLightbox(cam.id)}
            aria-label={`Zoom ${cam.resort} snow stake`}
            style={{
              width: "100%",
              height: "100%",
              padding: 0,
              border: "none",
              background: "transparent",
              cursor: "zoom-in",
              display: "block",
            }}
          >
            <img
              src={proxySrc(cam, bucket)}
              alt={`${cam.resort} snow stake`}
              style={{ width: "100%", height: "100%", objectFit: "contain", display: "block" }}
              onError={() => onLoadFail(cam.id)}
            />
          </button>
        )}
      </div>
    </div>
  );
}

export default function WhiteRoomClient({ initialData }) {
  const { statuses, forecast, snotel } = useLiveData(initialData);
  const [bucket, setBucket] = useState(0);
  const [prefs, setPrefs] = useState({ favs: [], hidden: [] });
  const [passFilter, setPassFilter] = useState("all");
  const [clientFailed, setClientFailed] = useState(() => new Set());
  const [lightboxId, setLightboxId] = useState(null);

  useEffect(() => {
    setPrefs(loadPrefs());
    const p = new URLSearchParams(window.location.search).get("pass")?.toLowerCase();
    if (p && PASSES.some(([k]) => k === p)) setPassFilter(p);
  }, []);

  useVisibleInterval(() => {
    setBucket(Math.floor(Date.now() / 180000));
    setClientFailed((prev) => (prev.size > 0 ? new Set() : prev));
  }, 180000);

  const onLoadFail = useCallback((id) => {
    setClientFailed((prev) => {
      if (prev.has(id)) return prev;
      const next = new Set(prev);
      next.add(id);
      return next;
    });
  }, []);

  const roster = useMemo(
    () => buildRoster(prefs, statuses, clientFailed, passFilter),
    [prefs, statuses, clientFailed, passFilter]
  );

  const photoRoster = useMemo(() => roster.filter(isPhotoCam), [roster]);
  const lightboxIndex = lightboxId ? photoRoster.findIndex((c) => c.id === lightboxId) : -1;

  return (
    <div style={{ minHeight: "100vh", background: "#060a13", color: "#e2e8f0" }}>
      <style>{`
        :root { --wr-gutter: 14px; }
        @media (max-width: 480px) { :root { --wr-gutter: 10px; } }
        a, button { -webkit-tap-highlight-color: transparent; }
        .wall { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; }
        @media (max-width: 900px) { .wall { grid-template-columns: repeat(2, 1fr); } }
        @media (max-width: 560px) { .wall { grid-template-columns: 1fr; } }
        .seg { display: inline-flex; border: 1px solid #1e293b; border-radius: 999px; overflow: hidden; }
        .seg button {
          font-family: var(--font-mono), monospace; font-size: 11px; letter-spacing: 0.04em;
          color: ${DIM_TEXT}; background: #0c1220; border: none; padding: 0 11px;
          height: 32px; cursor: pointer; white-space: nowrap;
        }
        .seg button + button { border-left: 1px solid #1e293b; }
        .seg button[aria-pressed="true"] { color: #060a13; background: #6ee7b7; font-weight: 700; }
      `}</style>

      {/* Header */}
      <header
        style={{
          padding: "12px var(--wr-gutter) 8px",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: 10,
          maxWidth: 1400,
          margin: "0 auto",
        }}
      >
        <a href="/" style={{ fontSize: 12, color: DIM_TEXT, fontFamily: mono, textDecoration: "none" }}>
          ← summitcams
        </a>
        <h1 style={{ fontSize: 13, fontWeight: 800, letterSpacing: "0.2em", color: "#fff", margin: 0 }}>
          THE WHITE<span style={{ color: "#6ee7b7" }}> ROOM</span>
        </h1>
        <span style={{ fontSize: 11, color: DIM_TEXT, fontFamily: mono }}>{roster.length} LIVE</span>
      </header>

      {/* Pass filter */}
      <div
        style={{
          padding: "0 var(--wr-gutter) 12px",
          maxWidth: 1400,
          margin: "0 auto",
          display: "flex",
          justifyContent: "center",
        }}
      >
        <div role="group" aria-label="Filter White Room by ski pass" className="seg">
          {PASSES.map(([key, label]) => (
            <button key={key} aria-pressed={passFilter === key} onClick={() => setPassFilter(key)}>
              {label.toUpperCase()}
            </button>
          ))}
        </div>
      </div>

      <main style={{ padding: "0 var(--wr-gutter) 40px", maxWidth: 1400, margin: "0 auto" }}>
        <div className="wall">
          {roster.map((cam) => (
            <Tile
              key={cam.id}
              cam={cam}
              bucket={bucket}
              snowIn={forecast[cam.id]}
              onOpenLightbox={setLightboxId}
              onLoadFail={onLoadFail}
            />
          ))}
        </div>

        {roster.length === 0 && (
          <div style={{ textAlign: "center", padding: "64px 0", fontSize: 12, color: DIM_TEXT, fontFamily: mono }}>
            No live cams for this pass right now.{" "}
            <a href="/" style={{ color: "#6ee7b7" }}>
              See the full list
            </a>
          </div>
        )}

        <div
          style={{
            marginTop: 22,
            textAlign: "center",
            fontSize: 11,
            color: DIM_TEXT,
            fontFamily: mono,
            lineHeight: 1.8,
          }}
        >
          Pin favorites on the home page to pick your 9 · Tap any photo to zoom
          <br />
          Snow data:{" "}
          <a href="https://open-meteo.com/" target="_blank" rel="noopener noreferrer" style={{ color: "#94a3b8" }}>
            Open-Meteo
          </a>
        </div>
      </main>

      {lightboxIndex >= 0 && (
        <Lightbox
          cams={photoRoster}
          index={lightboxIndex}
          bucket={bucket}
          forecast={forecast}
          snotel={snotel}
          isFav={prefs.favs.includes(photoRoster[lightboxIndex].id)}
          onClose={() => setLightboxId(null)}
          onSelect={(nextIdx) => setLightboxId(photoRoster[nextIdx]?.id || null)}
        />
      )}
    </div>
  );
}
