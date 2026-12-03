"use client";

import { useEffect, useRef, useState } from "react";
import { proxySrc } from "../cams";

const mono = "var(--font-mono), monospace";

export default function Lightbox({
  cams,
  index,
  bucket,
  forecast,
  snotel,
  isFav,
  onClose,
  onSelect,
  onToggleFav,
  onHide,
}) {
  const touchX = useRef(null);
  const cam = cams[index];
  const [fullLoadedId, setFullLoadedId] = useState(null);

  useEffect(() => {
    setFullLoadedId(null);
  }, [cam?.id]);

  useEffect(() => {
    if (!cam) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e) => {
      if (e.key === "Escape") onClose();
      else if (e.key === "ArrowRight" && cams.length > 1) onSelect((index + 1) % cams.length);
      else if (e.key === "ArrowLeft" && cams.length > 1) onSelect((index - 1 + cams.length) % cams.length);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [cam, index, cams.length, onClose, onSelect]);

  if (!cam) return null;

  const previewUrl = proxySrc(cam, bucket);
  const fullUrl = `${previewUrl}&full=1`;
  const nextIn = Math.round(forecast?.[cam.id] || 0);
  const sensor = snotel?.[cam.id] || null;
  const hasMultiple = cams.length > 1;

  const handleTouchStart = (e) => {
    touchX.current = e.touches?.[0]?.clientX ?? null;
  };
  const handleTouchEnd = (e) => {
    if (touchX.current == null || !hasMultiple) return;
    const dx = (e.changedTouches?.[0]?.clientX ?? touchX.current) - touchX.current;
    touchX.current = null;
    if (Math.abs(dx) > 48) {
      onSelect(dx < 0 ? (index + 1) % cams.length : (index - 1 + cams.length) % cams.length);
    }
  };

  const btnStyle = {
    background: "#0f172a",
    border: "1px solid #1e293b",
    borderRadius: 999,
    color: "#e2e8f0",
    fontFamily: mono,
    fontSize: 12,
    padding: "8px 13px",
    minHeight: 40,
    cursor: "pointer",
    textDecoration: "none",
    display: "inline-flex",
    alignItems: "center",
    gap: 6,
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${cam.resort} full-size snow stake`}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 100,
        background: "rgba(3, 6, 12, 0.96)",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        padding: "12px 14px max(16px, env(safe-area-inset-bottom))",
        boxSizing: "border-box",
      }}
    >
      {/* Top bar */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
        <div style={{ minWidth: 0 }}>
          <div style={{ fontSize: 16, fontWeight: 700, color: "#fff", lineHeight: 1.2 }}>
            {cam.resort}
          </div>
          <div style={{ fontSize: 12, color: "#94a3b8", fontFamily: mono, marginTop: 2 }}>
            {cam.elevation}
            {cam.stakeClear ? ` · cleared ${cam.stakeClear}` : ""}
            {hasMultiple ? ` · ${index + 1}/${cams.length}` : ""}
          </div>
        </div>
        <button
          onClick={onClose}
          aria-label="Close full-screen view"
          style={{
            ...btnStyle,
            minWidth: 44,
            minHeight: 44,
            justifyContent: "center",
            padding: 0,
            fontSize: 16,
          }}
        >
          ✕
        </button>
      </div>

      {/* Full-res photo (cached preview renders immediately, full-res swaps in seamlessly) */}
      <div
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
        style={{
          flex: 1,
          minHeight: 0,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          padding: "10px 0",
          position: "relative",
        }}
      >
        <img
          key={`${cam.id}-preview`}
          src={previewUrl}
          alt={`${cam.resort} snow stake`}
          style={{
            maxWidth: "100%",
            maxHeight: "100%",
            objectFit: "contain",
            borderRadius: 8,
            background: "#0a0f1a",
            display: fullLoadedId === cam.id ? "none" : "block",
          }}
        />
        <img
          key={`${cam.id}-full`}
          src={fullUrl}
          alt={`${cam.resort} snow stake full resolution`}
          onLoad={() => setFullLoadedId(cam.id)}
          style={{
            maxWidth: "100%",
            maxHeight: "100%",
            objectFit: "contain",
            borderRadius: 8,
            background: "#0a0f1a",
            display: fullLoadedId === cam.id ? "block" : "none",
          }}
        />
      </div>

      {/* Bottom info + thumb controls */}
      <div style={{ display: "flex", flexDirection: "column", gap: 10, alignItems: "center" }}>
        {(sensor || nextIn >= 1) && (
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", justifyContent: "center" }}>
            {sensor && (
              <span
                style={{
                  fontSize: 12,
                  fontFamily: mono,
                  fontWeight: 600,
                  color: "#7dd3fc",
                  background: "rgba(125,211,252,0.08)",
                  border: "1px solid rgba(125,211,252,0.22)",
                  borderRadius: 999,
                  padding: "4px 10px",
                }}
              >
                {sensor.name} SNOTEL ({sensor.elev}): +{sensor.delta24h}&quot; (24h) · {sensor.depth}&quot; base
              </span>
            )}
            {nextIn >= 1 && (
              <span
                style={{
                  fontSize: 12,
                  fontFamily: mono,
                  fontWeight: 700,
                  color: "#c4b5fd",
                  background: "rgba(196,181,253,0.1)",
                  border: "1px solid rgba(196,181,253,0.25)",
                  borderRadius: 999,
                  padding: "4px 10px",
                }}
              >
                Next 24h: ~{nextIn}&quot; est.
              </span>
            )}
          </div>
        )}

        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", justifyContent: "center" }}>
          {hasMultiple && (
            <button
              onClick={() => onSelect((index - 1 + cams.length) % cams.length)}
              style={btnStyle}
              aria-label="Previous camera"
            >
              ‹ Prev
            </button>
          )}
          {onToggleFav && (
            <button
              onClick={() => onToggleFav(cam.id)}
              style={{
                ...btnStyle,
                color: isFav ? "#6ee7b7" : "#e2e8f0",
                borderColor: isFav ? "rgba(110,231,183,0.4)" : "#1e293b",
              }}
            >
              {isFav ? "★ Pinned" : "☆ Pin"}
            </button>
          )}
          {cam.website && (
            <a href={cam.website} target="_blank" rel="noopener noreferrer" style={btnStyle}>
              Site ↗
            </a>
          )}
          {onHide && (
            <button
              onClick={() => {
                onHide(cam.id);
                onClose();
              }}
              style={{ ...btnStyle, color: "#94a3b8" }}
            >
              Hide
            </button>
          )}
          {hasMultiple && (
            <button
              onClick={() => onSelect((index + 1) % cams.length)}
              style={btnStyle}
              aria-label="Next camera"
            >
              Next ›
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
