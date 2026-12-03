import JsonLd from "../components/JsonLd";
import { TvIcon } from "../components/Icons";
import { getInitialPageData } from "../lib/server-data";
import {
  SITE_URL,
  RESORTS,
  PASS_META,
  PASS_KEYS,
  NO_STAKE_RESORTS,
  RESORTS_FAQS,
} from "../lib/resorts";
import { resortsDirectoryJsonLd } from "../lib/seo";
import { CAMS } from "../cams";

export const revalidate = 60;

export const metadata = {
  title: "Colorado Snow Stake Directory & Clear Times | SummitCams",
  description:
    "Complete table of all 21 Colorado ski resorts with live snow stake webcams: pass access, elevation, daily stake clear times, nearest USDA SNOTEL stations, and resorts without snow stakes.",
  alternates: {
    canonical: "/resorts",
  },
  openGraph: {
    title: "Colorado Snow Stake Directory & Clear Times | SummitCams",
    description:
      "Every Colorado ski resort with a live snow stake webcam: pass access, elevation, daily clear times, and paired USDA SNOTEL stations.",
    url: `${SITE_URL}/resorts`,
    siteName: "SummitCams",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Colorado Snow Stake Directory & Clear Times | SummitCams",
    description:
      "Every Colorado ski resort with a live snow stake webcam: pass access, elevation, daily clear times, and paired USDA SNOTEL stations.",
  },
};

const mono = "var(--font-mono), monospace";
const MUTED = "#8d96a5";
const SUBTLE = "#6b7482";

export default async function ResortsDirectoryPage() {
  const initialData = await getInitialPageData();
  const confirmedClears = RESORTS.filter((r) => Boolean(r.stakeClear)).length;

  return (
    <div style={{ minHeight: "100vh", background: "#0b0d10", color: "#f4f6f9" }}>
      <JsonLd data={resortsDirectoryJsonLd()} />
      <style>{`
        .d-wrap { max-width: 1180px; margin: 0 auto; padding: 0 16px; box-sizing: border-box; }
        .table-scroll {
          overflow-x: auto;
          border: 1px solid #222730;
          border-radius: 8px;
          background: #13161c;
          -webkit-overflow-scrolling: touch;
        }
        table.dir-table {
          width: 100%;
          border-collapse: collapse;
          font-size: 13px;
          text-align: left;
        }
        table.dir-table th {
          padding: 10px 12px;
          font-size: 11px;
          font-weight: 600;
          color: ${MUTED};
          text-transform: uppercase;
          letter-spacing: 0.04em;
          background: #15181e;
          border-bottom: 1px solid #222730;
          white-space: nowrap;
        }
        table.dir-table td {
          padding: 11px 12px;
          border-top: 1px solid #1d222b;
          vertical-align: middle;
          white-space: nowrap;
        }
        table.dir-table tbody tr:first-child td { border-top: none; }
        table.dir-table tbody tr:hover td { background: #181c24; }
        table.dir-table td.wrap-cell { white-space: normal; min-width: 240px; }
        .pill-link {
          display: inline-flex; align-items: center; gap: 6px;
          font-size: 13px; font-weight: 500;
          color: #cbd5e1; background: #15181e;
          border: 1px solid #252a33; border-radius: 999px;
          padding: 6px 13px; text-decoration: none; white-space: nowrap;
        }
        .pill-link:hover { color: #f4f6f9; border-color: #3a4250; background: #1c2028; }
        .pill-primary {
          color: #0b0d10; background: #f4f6f9; border-color: #f4f6f9; font-weight: 600;
        }
        .pill-primary:hover { color: #0b0d10; background: #e2e8f0; border-color: #e2e8f0; }
        .resort-anchor { color: #f4f6f9; font-weight: 600; text-decoration: none; }
        .resort-anchor:hover { text-decoration: underline; }
        .pass-anchor { color: #cbd5e1; text-decoration: none; }
        .pass-anchor:hover { color: #f4f6f9; text-decoration: underline; }
        .wr-link {
          font-size: 13px; font-weight: 500;
          color: #f4f6f9; background: #15181e;
          border: 1px solid #252a33; border-radius: 999px;
          padding: 6px 12px; text-decoration: none;
          display: inline-flex; align-items: center; gap: 6px;
          white-space: nowrap;
        }
        .wr-link:hover { background: #1c2028; border-color: #363e4b; }
        .footer-link { color: #cbd5e1; text-decoration: none; }
        .footer-link:hover { color: #f4f6f9; text-decoration: underline; }
        a:focus-visible { outline: 2px solid #f4f6f9; outline-offset: 2px; border-radius: 4px; }
        @media (max-width: 640px) {
          .d-wrap { padding: 0 12px; }
          table.dir-table th, table.dir-table td { padding: 9px 10px; font-size: 12px; }
        }
      `}</style>

      {/* Header */}
      <header style={{ borderBottom: "1px solid #1a1e25" }}>
        <div
          className="d-wrap"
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
            <a href="/" className="pass-anchor" style={{ fontSize: 13 }}>
              Live feed
            </a>
            <a href="/whiteroom" className="wr-link">
              <TvIcon size={14} />
              TV View
            </a>
          </div>
        </div>
      </header>

      <main className="d-wrap" style={{ paddingTop: 24, paddingBottom: 60 }}>
        {/* Page title & quick pass links */}
        <div style={{ maxWidth: 760, marginBottom: 22 }}>
          <h1
            style={{
              fontSize: 32,
              fontWeight: 700,
              letterSpacing: "-0.025em",
              lineHeight: 1.15,
              margin: 0,
              color: "#f4f6f9",
            }}
          >
            Colorado snow stake directory &amp; clear times
          </h1>
          <p style={{ fontSize: 15, color: MUTED, lineHeight: 1.55, margin: "10px 0 0" }}>
            {CAMS.length} live snow stake webcams across {RESORTS.length} Colorado ski resorts, with pass
            access, stake elevation, {confirmedClears} published daily clear times, and nearest USDA SNOTEL
            stations.
          </p>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 16 }}>
            <a href="/" className="pill-link pill-primary">
              Open live cam wall ({CAMS.length})
            </a>
            {PASS_KEYS.map((key) => (
              <a key={key} href={PASS_META[key].path} className="pill-link">
                {PASS_META[key].label} ({PASS_META[key].camCount})
              </a>
            ))}
          </div>
        </div>

        {/* Main 21-resort reference table */}
        <section aria-label="Colorado ski resorts with live snow stake webcams">
          <div className="table-scroll">
            <table className="dir-table">
              <thead>
                <tr>
                  <th scope="col">Resort</th>
                  <th scope="col">Region</th>
                  <th scope="col">Pass</th>
                  <th scope="col">Elevation</th>
                  <th scope="col">Daily clear time</th>
                  <th scope="col">Nearest SNOTEL</th>
                  <th scope="col">24h / Base</th>
                  <th scope="col">Feed</th>
                </tr>
              </thead>
              <tbody>
                {RESORTS.map((r) => {
                  const sensor = r.cams.map((c) => initialData.snotel?.[c.id]).find(Boolean) || null;
                  const snow24 = Math.round(Math.max(...r.cams.map((c) => initialData.snow?.[c.id] || 0)));
                  return (
                    <tr key={r.slug}>
                      <td>
                        <a href={`/resort/${r.slug}`} className="resort-anchor">
                          {r.name}
                        </a>
                        {r.cams.length > 1 && (
                          <span style={{ marginLeft: 6, fontSize: 11, color: MUTED }}>
                            ({r.cams.length} stakes)
                          </span>
                        )}
                      </td>
                      <td style={{ color: "#cbd5e1" }}>{r.region}</td>
                      <td>
                        <a href={`/${r.pass}`} className="pass-anchor">
                          {r.passLabel}
                        </a>
                        {r.passNote && (
                          <span style={{ marginLeft: 5, fontSize: 11, color: MUTED }}>(7-day)</span>
                        )}
                      </td>
                      <td style={{ fontFamily: mono, fontVariantNumeric: "tabular-nums", color: "#cbd5e1" }}>
                        {r.elevation}
                      </td>
                      <td
                        style={{
                          fontFamily: mono,
                          fontVariantNumeric: "tabular-nums",
                          color: r.stakeClear ? "#f4f6f9" : SUBTLE,
                          fontWeight: r.stakeClear ? 500 : 400,
                        }}
                      >
                        {r.stakeClear ? `${r.stakeClear} MT` : "Not published"}
                      </td>
                      <td style={{ color: r.snotel ? "#cbd5e1" : SUBTLE }}>
                        {r.snotel ? (
                          <>
                            {r.snotel.name}{" "}
                            <span style={{ fontFamily: mono, fontSize: 12, color: MUTED }}>
                              ({r.snotel.elev})
                            </span>
                          </>
                        ) : (
                          "Open-Meteo model"
                        )}
                      </td>
                      <td
                        style={{
                          fontFamily: mono,
                          fontVariantNumeric: "tabular-nums",
                          color: snow24 >= 1 ? "#7dd3fc" : MUTED,
                        }}
                      >
                        {sensor ? (
                          <>
                            +{sensor.delta24h}&quot;{" "}
                            <span style={{ color: MUTED }}>/ {sensor.depth}&quot;</span>
                          </>
                        ) : snow24 >= 1 ? (
                          `~${snow24}" est.`
                        ) : (
                          `0"`
                        )}
                      </td>
                      <td style={{ color: MUTED }}>{r.feedType}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p style={{ fontSize: 12, color: MUTED, margin: "10px 0 0" }}>
            All clear times are Mountain Time. 24-hour SNOTEL readings use hourly USDA NRCS snow-depth
            telemetry smoothed over 3 hours.
          </p>
        </section>

        {/* Resorts without snow stakes */}
        <section aria-label="Colorado ski areas without snow stake webcams" style={{ marginTop: 44 }}>
          <h2
            style={{
              fontSize: 20,
              fontWeight: 600,
              letterSpacing: "-0.02em",
              margin: "0 0 8px",
              color: "#f4f6f9",
            }}
          >
            Colorado ski areas without a snow stake cam
          </h2>
          <p style={{ fontSize: 14, color: MUTED, lineHeight: 1.6, margin: "0 0 16px", maxWidth: 740 }}>
            Six active Colorado ski areas do not publish a dedicated snow stake webcam. SummitCams tracks
            calibrated snow stakes only and excludes scenic base or lift cameras, so these mountains are
            not listed on the live wall.
          </p>
          <div className="table-scroll" style={{ maxWidth: 860 }}>
            <table className="dir-table">
              <thead>
                <tr>
                  <th scope="col">Ski area</th>
                  <th scope="col">Region</th>
                  <th scope="col">Snow stake status</th>
                </tr>
              </thead>
              <tbody>
                {NO_STAKE_RESORTS.map((item) => (
                  <tr key={item.name}>
                    <td style={{ fontWeight: 600, color: "#f4f6f9" }}>{item.name}</td>
                    <td style={{ color: "#cbd5e1" }}>{item.region}</td>
                    <td className="wrap-cell" style={{ color: MUTED }}>
                      {item.reason}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* FAQ section (verbatim match with FAQPage JSON-LD) */}
        <section aria-label="Frequently asked questions" style={{ marginTop: 48, maxWidth: 780 }}>
          <h2
            style={{
              fontSize: 20,
              fontWeight: 600,
              letterSpacing: "-0.02em",
              margin: "0 0 16px",
              color: "#f4f6f9",
            }}
          >
            Frequently asked questions
          </h2>
          <div style={{ borderTop: "1px solid #1e232b" }}>
            {RESORTS_FAQS.map((faq) => (
              <div
                key={faq.question}
                style={{
                  padding: "16px 0",
                  borderBottom: "1px solid #1e232b",
                }}
              >
                <h3
                  style={{
                    fontSize: 15,
                    fontWeight: 600,
                    color: "#f4f6f9",
                    margin: "0 0 6px",
                    lineHeight: 1.35,
                  }}
                >
                  {faq.question}
                </h3>
                <p style={{ fontSize: 14, color: "#cbd5e1", lineHeight: 1.6, margin: 0 }}>
                  {faq.answer}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Footer */}
        <footer
          style={{
            marginTop: 52,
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
