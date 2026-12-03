"use client";

import { useEffect, useRef, useState } from "react";
import { proxySrc } from "../cams";
import { useVisibleInterval } from "../lib/client";
import Lightbox from "./Lightbox";
import { PlayIcon } from "./Icons";

const mono = "var(--font-mono), monospace";

function readFrameTime(src) {
  try {
    const url = new URL(src, window.location.href).href;
    const entry = performance.getEntriesByName(url).pop();
    const st = entry?.serverTiming?.find((t) => t.name === "frame");
    const ms = st ? Date.parse(st.description) : NaN;
    return Number.isFinite(ms) ? ms : null;
  } catch {
    return null;
  }
}

function SinglePhotoStake({ cam, bucket, fcstIn, onZoom }) {
  const imgRef = useRef(null);
  const retryTimer = useRef(null);
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const [retryCount, setRetryCount] = useState(0);
  const [retrying, setRetrying] = useState(false);
  const [frameAt, setFrameAt] = useState(null);
  const targetSrc = proxySrc(cam, bucket);
  const [displaySrc, setDisplaySrc] = useState(targetSrc);

  useEffect(() => {
    setRetryCount(0);
    setRetrying(false);
    setFailed(false);
    clearTimeout(retryTimer.current);
  }, [displaySrc]);

  useEffect(() => () => clearTimeout(retryTimer.current), []);

  useEffect(() => {
    const onOnline = () => {
      setFailed(false);
      setRetryCount(0);
    };
    window.addEventListener("online", onOnline);
    return () => window.removeEventListener("online", onOnline);
  }, []);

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

  const handleError = () => {
    if (retryCount === 0) {
      setLoaded(false);
      setRetrying(true);
      clearTimeout(retryTimer.current);
      retryTimer.current = setTimeout(() => {
        setRetryCount(1);
        setRetrying(false);
      }, 2000);
    } else {
      setFailed(true);
    }
  };

  let ageLabel = null;
  let stale = false;
  if (loaded && frameAt) {
    const mins = Math.max(0, Math.round((Date.now() - frameAt) / 60000));
    stale = mins >= 60;
    ageLabel =
      mins < 1
        ? "Stake · just now"
        : mins < 60
        ? `Stake · ${mins}m ago`
        : `Stake · ${Math.floor(mins / 60)}h ${mins % 60}m`;
  }

  const nextIn = Math.round(fcstIn || 0);

  return (
    <div
      style={{
        position: "relative",
        width: "100%",
        aspectRatio: cam.aspect || "16/9",
        background: "#111419",
        borderRadius: 8,
        overflow: "hidden",
        border: "1px solid #222730",
      }}
    >
      {(!loaded || retrying) && !failed && <div className="resort-shimmer" aria-hidden="true" />}

      {failed ? (
        <div
          style={{
            position: "absolute",
            inset: 0,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            gap: 10,
            padding: 20,
            textAlign: "center",
          }}
        >
          <span style={{ fontSize: 13, color: "#f59e0b", fontFamily: mono }}>
            Camera feed temporarily offline
          </span>
          {cam.website && (
            <a
              href={cam.website}
              target="_blank"
              rel="noopener noreferrer"
              style={{
                fontSize: 13,
                color: "#f4f6f9",
                background: "#15181e",
                border: "1px solid #303744",
                borderRadius: 999,
                padding: "7px 14px",
                textDecoration: "none",
              }}
            >
              Check {cam.resort} site
            </a>
          )}
        </div>
      ) : (
        !retrying && (
          <button
            type="button"
            onClick={onZoom}
            aria-label={`Open full-size ${cam.resort} snow stake`}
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
              alt={`${cam.resort} live snow stake webcam (${cam.elevation})`}
              fetchPriority="high"
              decoding="sync"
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
              onError={handleError}
            />
          </button>
        )
      )}

      {(ageLabel || cam.stakeClear) && !failed && (
        <div
          style={{
            position: "absolute",
            zIndex: 2,
            right: 10,
            top: 10,
            display: "flex",
            flexDirection: "column",
            alignItems: "flex-end",
            gap: 3,
            pointerEvents: "none",
          }}
        >
          {ageLabel && (
            <span
              style={{
                fontSize: 11,
                fontFamily: mono,
                fontVariantNumeric: "tabular-nums",
                color: stale ? "#f59e0b" : "#f4f6f9",
                background: "rgba(11, 13, 16, 0.84)",
                borderRadius: 5,
                padding: "2px 7px",
              }}
            >
              {ageLabel}
            </span>
          )}
          {cam.stakeClear && (
            <span
              style={{
                fontSize: 10,
                fontFamily: mono,
                fontVariantNumeric: "tabular-nums",
                color: "#cbd5e1",
                background: "rgba(11, 13, 16, 0.8)",
                borderRadius: 5,
                padding: "2px 6px",
              }}
            >
              Cleared {cam.stakeClear}
            </span>
          )}
        </div>
      )}

      {nextIn >= 1 && !failed && (
        <div
          style={{
            position: "absolute",
            zIndex: 2,
            left: 10,
            top: 10,
            pointerEvents: "none",
          }}
        >
          <span
            style={{
              fontSize: 11,
              fontWeight: 600,
              fontFamily: mono,
              fontVariantNumeric: "tabular-nums",
              color: "#7dd3fc",
              background: "rgba(11, 13, 16, 0.84)",
              borderRadius: 5,
              padding: "2px 7px",
              display: "inline-block",
            }}
          >
            Next 24h: ~{nextIn}&quot; est.
          </span>
        </div>
      )}
    </div>
  );
}

function SingleVideoStake({ cam, fcstIn }) {
  const [playing, setPlaying] = useState(false);
  const nextIn = Math.round(fcstIn || 0);

  return (
    <div
      style={{
        position: "relative",
        width: "100%",
        aspectRatio: "16/9",
        background: "#111419",
        borderRadius: 8,
        overflow: "hidden",
        border: "1px solid #222730",
      }}
    >
      {playing ? (
        <iframe
          src={
            cam.type === "youtube"
              ? `https://www.youtube-nocookie.com/embed/${cam.videoId}?autoplay=1&mute=1&controls=1&modestbranding=1&rel=0`
              : cam.src
          }
          style={{ width: "100%", height: "100%", border: "none" }}
          allow="autoplay; encrypted-media"
          allowFullScreen
          title={`${cam.resort} live snow stake`}
        />
      ) : (
        <button
          type="button"
          onClick={() => setPlaying(true)}
          aria-label={`Play ${cam.resort} live video snow stake`}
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
          {cam.type === "youtube" && (
            <img
              src={`https://i.ytimg.com/vi/${cam.videoId}/hqdefault.jpg`}
              alt={`${cam.resort} live snow stake preview`}
              style={{
                width: "100%",
                height: "100%",
                objectFit: "cover",
                opacity: 0.8,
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
                padding: "9px 16px",
                borderRadius: 999,
                background: "rgba(11, 13, 16, 0.88)",
                border: "1px solid #303744",
                color: "#f4f6f9",
                fontSize: 13,
                fontWeight: 600,
              }}
            >
              <PlayIcon size={12} />
              Play live video
            </span>
          </span>
        </button>
      )}

      {!playing && cam.stakeClear && (
        <div style={{ position: "absolute", zIndex: 2, right: 10, top: 10, pointerEvents: "none" }}>
          <span
            style={{
              fontSize: 10,
              fontFamily: mono,
              fontVariantNumeric: "tabular-nums",
              color: "#cbd5e1",
              background: "rgba(11, 13, 16, 0.8)",
              borderRadius: 5,
              padding: "2px 6px",
              display: "inline-block",
            }}
          >
            Cleared {cam.stakeClear}
          </span>
        </div>
      )}

      {!playing && nextIn >= 1 && (
        <div style={{ position: "absolute", zIndex: 2, left: 10, top: 10, pointerEvents: "none" }}>
          <span
            style={{
              fontSize: 11,
              fontWeight: 600,
              fontFamily: mono,
              fontVariantNumeric: "tabular-nums",
              color: "#7dd3fc",
              background: "rgba(11, 13, 16, 0.84)",
              borderRadius: 5,
              padding: "2px 7px",
              display: "inline-block",
            }}
          >
            Next 24h: ~{nextIn}&quot; est.
          </span>
        </div>
      )}
    </div>
  );
}

export default function ResortCamViewer({ cams, forecast, snotel }) {
  const [bucket, setBucket] = useState(0);
  const [lightboxIndex, setLightboxIndex] = useState(-1);

  useVisibleInterval(() => {
    setBucket(Math.floor(Date.now() / 180000));
  }, 180000);

  const photoCams = cams.filter((c) => c.type === "image" || c.type === "timecam");
  const multi = cams.length > 1;

  return (
    <>
      <div className={multi ? "resort-cam-grid" : "resort-cam-single"}>
        {cams.map((cam) => {
          const isPhoto = cam.type === "image" || cam.type === "timecam";
          const photoIdx = photoCams.findIndex((c) => c.id === cam.id);
          return (
            <div key={cam.id}>
              {multi && (
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "baseline",
                    gap: 8,
                    marginBottom: 6,
                  }}
                >
                  <span style={{ fontSize: 14, fontWeight: 600, color: "#f4f6f9" }}>{cam.resort}</span>
                  <span style={{ fontSize: 12, color: "#8d96a5", fontFamily: mono }}>
                    {cam.elevation}
                  </span>
                </div>
              )}
              {isPhoto ? (
                <SinglePhotoStake
                  cam={cam}
                  bucket={bucket}
                  fcstIn={forecast?.[cam.id]}
                  onZoom={() => setLightboxIndex(photoIdx)}
                />
              ) : (
                <SingleVideoStake cam={cam} fcstIn={forecast?.[cam.id]} />
              )}
            </div>
          );
        })}
      </div>

      {lightboxIndex >= 0 && photoCams.length > 0 && (
        <Lightbox
          cams={photoCams}
          index={lightboxIndex}
          bucket={bucket}
          forecast={forecast}
          snotel={snotel}
          onClose={() => setLightboxIndex(-1)}
          onSelect={(idx) => setLightboxIndex(idx)}
        />
      )}
    </>
  );
}
