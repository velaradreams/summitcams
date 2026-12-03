export const metadata = {
  title: "TV View — SummitCams",
  description: "Full-screen Colorado snow stake wall built for Apple TV, AirPlay, and Chromecast.",
  alternates: {
    canonical: "/whiteroom",
  },
  openGraph: {
    title: "SummitCams TV View — Live Colorado Snow Stakes",
    description: "Full-screen Colorado snow stake wall built for Apple TV, AirPlay, and Chromecast.",
    siteName: "SummitCams",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "SummitCams TV View — Live Colorado Snow Stakes",
    description: "Full-screen Colorado snow stake wall built for Apple TV, AirPlay, and Chromecast.",
  },
};

// Scoped strictly to /whiteroom so iPhone landscape AirPlay gets real
// env(safe-area-inset-*) margins without affecting the home page's sticky bar.
export const viewport = {
  themeColor: "#0b0d10",
  viewportFit: "cover",
};

export default function WhiteRoomLayout({ children }) {
  return children;
}
