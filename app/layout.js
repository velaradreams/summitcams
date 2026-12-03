import { IBM_Plex_Sans, IBM_Plex_Mono } from "next/font/google";
import { Analytics } from "@vercel/analytics/next";
import { CAMS } from "./cams";

const plexSans = IBM_Plex_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

const plexMono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  display: "swap",
  variable: "--font-mono",
});

const resorts = [...new Set(CAMS.map((c) => c.resort.replace(/ (Mid-Mountain|Summit|Blue Sky Basin)$/, "")))];

export const metadata = {
  metadataBase: new URL("https://www.summitcams.live"),
  title: "SummitCams — Live Colorado Snow Stakes",
  description: `Live snow stake webcams from ${resorts.length} Colorado ski resorts on one page: ${resorts.join(", ")}.`,
  alternates: {
    canonical: "/",
  },
  openGraph: {
    title: "SummitCams — Live Colorado Snow Stakes",
    description: "Live snow stake webcams from Colorado ski resorts, all on one page.",
    siteName: "SummitCams",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "SummitCams — Live Colorado Snow Stakes",
    description: "Live snow stake webcams from Colorado ski resorts, all on one page.",
  },
  appleWebApp: { capable: true, title: "SummitCams", statusBarStyle: "black" },
};

export const viewport = {
  themeColor: "#0b0d10",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={plexMono.variable}>
      <head>
        <link rel="preconnect" href="https://i.ytimg.com" />
      </head>
      <body
        className={plexSans.className}
        style={{
          margin: 0,
          padding: 0,
          background: "#0b0d10",
          color: "#f4f6f9",
          minHeight: "100vh",
          WebkitFontSmoothing: "antialiased",
        }}
      >
        {children}
        <Analytics />
      </body>
    </html>
  );
}
