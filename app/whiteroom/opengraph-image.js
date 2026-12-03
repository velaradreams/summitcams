import { ImageResponse } from "next/og";

export const alt = "SummitCams TV View — Live Colorado snow stake wall";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function WhiteRoomOpengraphImage() {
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
        <div style={{ display: "flex", flexDirection: "column", maxWidth: 640 }}>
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
            TV View
          </div>
          <div
            style={{
              display: "flex",
              fontSize: 82,
              fontWeight: 700,
              letterSpacing: -3,
              lineHeight: 1.04,
              color: "#f4f6f9",
            }}
          >
            Cast Live Snow Stakes
          </div>
          <div
            style={{
              display: "flex",
              fontSize: 32,
              fontWeight: 400,
              color: "#8d96a5",
              marginTop: 28,
            }}
          >
            Apple TV · AirPlay · Chromecast
          </div>
        </div>

        {/* Minimalist Spotlight TV wireframe graphic */}
        <div
          style={{
            display: "flex",
            width: 320,
            height: 210,
            borderRadius: 18,
            background: "#13171d",
            border: "3px solid #2a313c",
            padding: 12,
            gap: 10,
          }}
        >
          <div
            style={{
              display: "flex",
              flex: 2.6,
              borderRadius: 10,
              background: "#1d2430",
              border: "1px solid #334155",
              alignItems: "flex-end",
              justifyContent: "center",
              paddingBottom: 14,
            }}
          >
            <div style={{ width: 14, height: 90, background: "#f4f6f9", borderRadius: 3 }} />
          </div>
          <div style={{ display: "flex", flex: 1, flexDirection: "column", gap: 8 }}>
            <div style={{ flex: 1, borderRadius: 6, background: "#1d2430" }} />
            <div style={{ flex: 1, borderRadius: 6, background: "#1d2430" }} />
            <div style={{ flex: 1, borderRadius: 6, background: "#1d2430" }} />
          </div>
        </div>
      </div>
    ),
    size
  );
}
