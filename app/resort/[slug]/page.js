import { notFound } from "next/navigation";
import JsonLd from "../../components/JsonLd";
import ResortCamViewer from "../../components/ResortCamViewer";
import { TvIcon } from "../../components/Icons";
import { getInitialPageData } from "../../lib/server-data";
import {
  RESORTS,
  getResortBySlug,
  getNearbyResorts,
  resortSummaryParagraph,
} from "../../lib/resorts";
import { buildResortMetadata, resortJsonLd } from "../../lib/seo";

export const revalidate = 60;

export function generateStaticParams() {
  return RESORTS.map((r) => ({ slug: r.slug }));
}

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const resort = getResortBySlug(slug);
  if (!resort) return {};
  return buildResortMetadata(resort);
}

const mono = "var(--font-mono), monospace";
const MUTED = "#8d96a5";

function formatForecast(val) {
  const rounded = Math.round(val || 0);
  if (rounded >= 1) return `~${rounded}" est.`;
  if ((val || 0) >= 0.2) return `<1" est.`;
  return `0" est.`;
}

export default async function ResortPage({ params }) {
  const { slug } = await params;
  const resort = getResortBySlug(slug);
  if (!resort) notFound();

  const initialData = await getInitialPageData();
  const primaryCam = resort.cams[0];
  const sensor = resort.cams.map((c) => initialData.snotel?.[c.id]).find(Boolean) || null;
  const snow24Raw = Math.max(...resort.cams.map((c) => initialData.snow?.[c.id] || 0));
  const snow24 = Math.round(snow24Raw);
  const next24Raw = Math.max(...resort.cams.map((c) => initialData.forecast?.[c.id] || 0));
  const next24 = Math.round(next24Raw);
  const nearby = getNearbyResorts(resort, 6);
  const summary = resortSummaryParagraph(resort);

  const facts = [
    {
      label: "Pass",
      value: (
        <>
          <a href={`/${resort.pass}`} className="inline-link">
            {resort.pass === "independent" ? "Independent" : `${resort.passLabel} Pass`}
          </a>
          {resort.passNote && <span style={{ color: MUTED, fontWeight: 400 }}> (7-day partner)</span>}
        </>
      ),
    },
    {
      label: "Stake elevation",
      value: <span style={{ fontFamily: mono, fontVariantNumeric: "tabular-nums" }}>{resort.elevation}</span>,
    },
    {
      label: "Daily clear time",
      value: resort.stakeClear ? (
        <span style={{ fontFamily: mono, fontVariantNumeric: "tabular-nums" }}>{resort.stakeClear} MT</span>
      ) : (
        <span style={{ color: MUTED }}>Not published</span>
      ),
    },
    {
      label: sensor ? "24h snowfall (SNOTEL)" : "24h snowfall (est.)",
      value: (
        <span
          style={{
            fontFamily: mono,
            fontVariantNumeric: "tabular-nums",
            color: snow24 >= 1 ? "#7dd3fc" : "#f4f6f9",
          }}
        >
          {sensor ? `+${sensor.delta24h}"` : snow24 >= 1 ? `~${snow24}"` : `0"`}
          {sensor ? ` · ${sensor.depth}" base` : ""}
        </span>
      ),
    },
    {
      label: "Next 24h forecast",
      value: (
        <span
          style={{
            fontFamily: mono,
            fontVariantNumeric: "tabular-nums",
            color: next24 >= 1 ? "#7dd3fc" : "#f4f6f9",
          }}
        >
          {formatForecast(next24Raw)}
        </span>
      ),
    },
    {
      label: "Snow station",
      value: resort.snotel ? (
        <span style={{ fontFamily: mono, fontVariantNumeric: "tabular-nums" }}>
          {resort.snotel.name} ({resort.snotel.elev})
        </span>
      ) : (
        <span style={{ color: MUTED }}>Open-Meteo elevation model</span>
      ),
    },
  ];

  return (
    <div style={{ minHeight: "100vh", background: "#0b0d10", color: "#f4f6f9" }}>
      <JsonLd data={resortJsonLd(resort)} />
      <style>{`
        @keyframes resort-shimmer {
          0% { background-position: 200% 0; }
          100% { background-position: -200% 0; }
        }
        .resort-shimmer {
          position: absolute;
          inset: 0;
          background: linear-gradient(90deg, #111419 25%, #1a1f27 50%, #111419 75%);
          background-size: 200% 100%;
          animation: resort-shimmer 1.6s ease-in-out infinite;
          pointer-events: none;
        }
        .r-wrap { max-width: 1040px; margin: 0 auto; padding: 0 16px; box-sizing: border-box; }
        .resort-cam-single { max-width: 880px; }
        .resort-cam-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 16px; }
        .fact-grid {
          display: grid;
          grid-template-columns: repeat(3, 1fr);
          gap: 1px;
          background: #222730;
          border: 1px solid #222730;
          border-radius: 8px;
          overflow: hidden;
          margin: 0;
        }
        .fact-cell {
          background: #13161c;
          padding: 12px 14px;
        }
        .nearby-grid {
          display: grid;
          grid-template-columns: repeat(2, 1fr);
          gap: 1px;
          background: #222730;
          border: 1px solid #222730;
          border-radius: 8px;
          overflow: hidden;
        }
        .nearby-row {
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 12px;
          padding: 12px 14px;
          background: #13161c;
          text-decoration: none;
          color: #f4f6f9;
        }
        .nearby-row:hover { background: #191d25; }
        .inline-link { color: #f4f6f9; text-decoration: none; }
        .inline-link:hover { text-decoration: underline; }
        .crumb-link { color: ${MUTED}; text-decoration: none; }
        .crumb-link:hover { color: #f4f6f9; text-decoration: underline; }
        .wr-link {
          font-size: 13px; font-weight: 500;
          color: #f4f6f9; background: #15181e;
          border: 1px solid #252a33; border-radius: 999px;
          padding: 6px 12px; text-decoration: none;
          display: inline-flex; align-items: center; gap: 6px;
          white-space: nowrap;
        }
        .wr-link:hover { background: #1c2028; border-color: #363e4b; }
        .btn-primary {
          display: inline-flex; align-items: center; justify-content: center;
          background: #f4f6f9; color: #0b0d10;
          border: 1px solid #f4f6f9; border-radius: 999px;
          padding: 9px 16px; font-size: 13px; font-weight: 600;
          text-decoration: none; white-space: nowrap;
        }
        .btn-primary:hover { background: #e2e8f0; }
        .btn-secondary {
          display: inline-flex; align-items: center; justify-content: center;
          background: transparent; color: #cbd5e1;
          border: 1px solid #252a33; border-radius: 999px;
          padding: 9px 15px; font-size: 13px; font-weight: 500;
          text-decoration: none; white-space: nowrap;
        }
        .btn-secondary:hover { color: #f4f6f9; border-color: #3a4250; background: #15181e; }
        .footer-link { color: #cbd5e1; text-decoration: none; }
        .footer-link:hover { color: #f4f6f9; text-decoration: underline; }
        a:focus-visible, button:focus-visible { outline: 2px solid #f4f6f9; outline-offset: 2px; border-radius: 4px; }
        @media (max-width: 760px) {
          .resort-cam-grid { grid-template-columns: 1fr; }
          .fact-grid { grid-template-columns: repeat(2, 1fr); }
          .nearby-grid { grid-template-columns: 1fr; }
        }
        @media (max-width: 480px) {
          .r-wrap { padding: 0 12px; }
        }
        @media (prefers-reduced-motion: reduce) {
          .resort-shimmer { animation: none; }
        }
      `}</style>

      {/* Top header */}
      <header style={{ borderBottom: "1px solid #1a1e25" }}>
        <div
          className="r-wrap"
          style={{
            paddingTop: 12,
            paddingBottom: 12,
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 10,
          }}
        >
          <a
            href="/"
            style={{
              fontSize: 20,
              fontWeight: 700,
              letterSpacing: "-0.025em",
              color: "#f4f6f9",
              textDecoration: "none",
              lineHeight: 1.1,
            }}
          >
            SummitCams
          </a>
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <a href="/resorts" className="crumb-link" style={{ fontSize: 13 }}>
              Directory
            </a>
            <a href={`/whiteroom?pass=${resort.pass}`} className="wr-link">
              <TvIcon size={14} />
              TV View
            </a>
          </div>
        </div>
      </header>

      <main className="r-wrap" style={{ paddingTop: 18, paddingBottom: 56 }}>
        {/* Breadcrumb */}
        <nav aria-label="Breadcrumb" style={{ fontSize: 12, color: MUTED, marginBottom: 10 }}>
          <a href="/" className="crumb-link">
            All cams
          </a>
          <span style={{ margin: "0 6px" }}>/</span>
          <a href={`/${resort.pass}`} className="crumb-link">
            {resort.pass === "independent" ? "Independent" : `${resort.passLabel} Pass`}
          </a>
          <span style={{ margin: "0 6px" }}>/</span>
          <span style={{ color: "#cbd5e1" }}>{resort.name}</span>
        </nav>

        {/* Title */}
        <div style={{ marginBottom: 16 }}>
          <h1
            style={{
              fontSize: 30,
              fontWeight: 700,
              letterSpacing: "-0.025em",
              lineHeight: 1.15,
              margin: 0,
              color: "#f4f6f9",
            }}
          >
            {resort.name} snow stake cam
          </h1>
          <p
            style={{
              fontSize: 14,
              color: MUTED,
              margin: "6px 0 0",
              lineHeight: 1.4,
            }}
          >
            {resort.region}, Colorado ·{" "}
            <span style={{ fontFamily: mono, fontVariantNumeric: "tabular-nums" }}>{resort.elevation}</span>
            {resort.stakeClear ? ` · Cleared ${resort.stakeClear} MT` : ""}
          </p>
        </div>

        {/* Live snow stake(s) right at the top */}
        <section aria-label={`${resort.name} live snow stake`}>
          <ResortCamViewer
            cams={resort.cams}
            forecast={initialData.forecast}
            snotel={initialData.snotel}
          />
          {primaryCam.type === "image" && (
            <p style={{ fontSize: 12, color: MUTED, margin: "8px 0 0" }}>
              Tap the photo for full resolution. Frames refresh automatically every 3 minutes.
            </p>
          )}
        </section>

        {/* Extractable telemetry strip */}
        <section aria-label={`${resort.name} snow stake facts`} style={{ marginTop: 22 }}>
          <dl className="fact-grid">
            {facts.map((item) => (
              <div key={item.label} className="fact-cell">
                <dt
                  style={{
                    fontSize: 11,
                    fontWeight: 500,
                    color: MUTED,
                    textTransform: "uppercase",
                    letterSpacing: "0.04em",
                    marginBottom: 5,
                  }}
                >
                  {item.label}
                </dt>
                <dd style={{ margin: 0, fontSize: 14, fontWeight: 600, color: "#f4f6f9", lineHeight: 1.35 }}>
                  {item.value}
                </dd>
              </div>
            ))}
          </dl>
        </section>

        {/* Concise factual paragraph + actions */}
        <section style={{ marginTop: 20, maxWidth: 740 }}>
          <p style={{ fontSize: 15, color: "#cbd5e1", lineHeight: 1.65, margin: 0 }}>{summary}</p>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 10, marginTop: 18 }}>
            <a href="/" className="btn-primary">
              All 23 Colorado snow stakes
            </a>
            <a href={`/${resort.pass}`} className="btn-secondary">
              {resort.pass === "independent" ? "Independent resorts" : `${resort.passLabel} Pass stakes`}
            </a>
            {resort.website && (
              <a
                href={resort.website}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-secondary"
              >
                Official {resort.name} site ↗
              </a>
            )}
          </div>
        </section>

        {/* Nearby Colorado snow stakes */}
        <section aria-label="Nearby Colorado snow stakes" style={{ marginTop: 38 }}>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "baseline",
              gap: 12,
              marginBottom: 12,
            }}
          >
            <h2
              style={{
                fontSize: 17,
                fontWeight: 600,
                letterSpacing: "-0.015em",
                margin: 0,
                color: "#f4f6f9",
              }}
            >
              Nearby Colorado snow stakes
            </h2>
            <a href="/resorts" className="crumb-link" style={{ fontSize: 13 }}>
              Full directory →
            </a>
          </div>

          <div className="nearby-grid">
            {nearby.map((other) => {
              const otherSnow = Math.round(
                Math.max(...other.cams.map((c) => initialData.snow?.[c.id] || 0))
              );
              const otherHasSnotel = other.cams.some((c) => Boolean(initialData.snotel?.[c.id]));
              return (
                <a key={other.slug} href={`/resort/${other.slug}`} className="nearby-row">
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: 14, fontWeight: 600, color: "#f4f6f9" }}>
                      {other.name}
                      {otherSnow >= 1 && (
                        <span
                          style={{
                            marginLeft: 8,
                            fontSize: 12,
                            fontFamily: mono,
                            fontVariantNumeric: "tabular-nums",
                            color: "#7dd3fc",
                          }}
                        >
                          {otherHasSnotel ? `+${otherSnow}"` : `~${otherSnow}"`}
                        </span>
                      )}
                    </div>
                    <div style={{ fontSize: 12, color: MUTED, marginTop: 2 }}>
                      {other.passLabel} · {other.elevation}
                      {other.stakeClear ? ` · Cleared ${other.stakeClear}` : ""}
                    </div>
                  </div>
                  <span
                    style={{
                      fontSize: 12,
                      color: MUTED,
                      fontFamily: mono,
                      fontVariantNumeric: "tabular-nums",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {other.distanceMiles} mi
                  </span>
                </a>
              );
            })}
          </div>
        </section>

        {/* Footer */}
        <footer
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
            <a href="/" className="footer-link">
              All live cams
            </a>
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
    </div>
  );
}
