import { ImageResponse } from "next/og";

// Social link-preview card.
export const alt = "SummitCams — Colorado snow stake webcams";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          padding: "0 90px",
          background: "#0b0d10",
          color: "#f4f6f9",
        }}
      >
        <div style={{ display: "flex", fontSize: 92, fontWeight: 700, letterSpacing: -2 }}>
          SummitCams
        </div>
        <div style={{ fontSize: 38, color: "#8d96a5", marginTop: 22 }}>
          Colorado snow stake webcams, live on one page.
        </div>
        <div style={{ fontSize: 28, color: "#7dd3fc", marginTop: 40 }}>
          Copper · A-Basin · Breck · Vail · Keystone · Loveland · Winter Park · Steamboat
        </div>
      </div>
    ),
    size
  );
}
