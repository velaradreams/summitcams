import { ImageResponse } from "next/og";
import { CAMS } from "./cams";

export const alt = "SummitCams — Live Colorado snow stakes";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const TICKS = [
  { label: '24"', wide: true },
  { label: "", wide: false },
  { label: '18"', wide: true },
  { label: "", wide: false },
  { label: '12"', wide: true },
  { label: "", wide: false },
  { label: '6"', wide: true },
];

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "80px 96px",
          background: "#0b0d10",
          color: "#f4f6f9",
          fontFamily: "sans-serif",
        }}
      >
        {/* Left: clean non-duplicative headline legible at ~300px iMessage bubble size */}
        <div style={{ display: "flex", flexDirection: "column", maxWidth: 680 }}>
          <div
            style={{
              display: "flex",
              fontSize: 28,
              fontWeight: 600,
              color: "#7dd3fc",
              letterSpacing: 3,
              textTransform: "uppercase",
              marginBottom: 20,
            }}
          >
            Colorado
          </div>
          <div
            style={{
              display: "flex",
              fontSize: 88,
              fontWeight: 700,
              letterSpacing: -3,
              lineHeight: 1.02,
              color: "#f4f6f9",
            }}
          >
            {CAMS.length} Live Snow Stakes
          </div>
          <div
            style={{
              display: "flex",
              fontSize: 34,
              fontWeight: 400,
              color: "#8d96a5",
              marginTop: 28,
            }}
          >
            Epic · Ikon · Independent
          </div>
        </div>

        {/* Right: minimalist alpine snow-stake ruler illustration */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "flex-end",
            width: 260,
            height: 440,
            borderRadius: 24,
            background: "#13171d",
            border: "2px solid #252a33",
            padding: "36px 28px 0",
            overflow: "hidden",
          }}
        >
          {/* Ruler post + tick marks */}
          <div style={{ display: "flex", alignItems: "stretch", flex: 1 }}>
            <div
              style={{
                width: 22,
                background: "#f4f6f9",
                borderTopLeftRadius: 6,
                borderTopRightRadius: 6,
              }}
            />
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                justifyContent: "space-between",
                paddingTop: 14,
                paddingBottom: 22,
                marginLeft: 2,
              }}
            >
              {TICKS.map((t, i) => (
                <div key={i} style={{ display: "flex", alignItems: "center", height: 24 }}>
                  <div
                    style={{
                      width: t.wide ? 32 : 16,
                      height: t.wide ? 5 : 4,
                      background: t.wide ? "#7dd3fc" : "#4b5563",
                      borderRadius: 2,
                    }}
                  />
                  {t.label && (
                    <div
                      style={{
                        display: "flex",
                        marginLeft: 12,
                        fontSize: 22,
                        fontWeight: 700,
                        color: "#cbd5e1",
                      }}
                    >
                      {t.label}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Fresh snow pile sitting on the board */}
          <div
            style={{
              width: 260,
              height: 86,
              background: "#f4f6f9",
              borderTopLeftRadius: 36,
              borderTopRightRadius: 36,
              marginTop: -12,
            }}
          />
        </div>
      </div>
    ),
    size
  );
}
