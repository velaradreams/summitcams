import {
  SITE_URL,
  RESORTS,
  PASS_META,
  RESORTS_FAQS,
  getResortsByPass,
  resortSummaryParagraph,
} from "./resorts";

export function buildPassMetadata(passKey) {
  const meta = PASS_META[passKey];
  return {
    title: meta.title,
    description: meta.description,
    alternates: {
      canonical: meta.path,
    },
    openGraph: {
      title: meta.title,
      description: meta.description,
      url: `${SITE_URL}${meta.path}`,
      siteName: "SummitCams",
      type: "website",
    },
    twitter: {
      card: "summary_large_image",
      title: meta.title,
      description: meta.description,
    },
  };
}

export function buildResortMetadata(resort) {
  const title = `${resort.name} Snow Stake Cam (${resort.elevation}) | SummitCams`;
  const clearPart = resort.stakeClear ? ` Cleared daily at ${resort.stakeClear} MT.` : "";
  const snotelPart = resort.snotel
    ? ` Paired with USDA ${resort.snotel.name} SNOTEL readings and 24-hour forecast.`
    : " Paired with elevation-adjusted 24-hour snowfall estimates.";
  const description = `Live ${resort.name} snow stake webcam in ${resort.region}, Colorado (${resort.passLabel} Pass, ${resort.elevation}).${clearPart}${snotelPart}`;
  const path = `/resort/${resort.slug}`;

  return {
    title,
    description,
    alternates: {
      canonical: path,
    },
    openGraph: {
      title: `${resort.name} Live Snow Stake Cam | SummitCams`,
      description,
      url: `${SITE_URL}${path}`,
      siteName: "SummitCams",
      type: "website",
    },
    twitter: {
      card: "summary_large_image",
      title: `${resort.name} Live Snow Stake Cam | SummitCams`,
      description,
    },
  };
}

export function homeJsonLd() {
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebApplication",
        name: "SummitCams",
        url: `${SITE_URL}/`,
        description:
          "Live snow stake webcams from 21 Colorado ski resorts on one page with USDA SNOTEL snowfall readings, daily stake clear times, and 24-hour forecasts.",
        applicationCategory: "WeatherApplication",
        operatingSystem: "Any",
        isAccessibleForFree: true,
        offers: {
          "@type": "Offer",
          price: "0",
          priceCurrency: "USD",
        },
        areaServed: {
          "@type": "State",
          name: "Colorado",
        },
      },
      {
        "@type": "ItemList",
        name: "Colorado Ski Resort Snow Stake Webcams",
        numberOfItems: RESORTS.length,
        itemListElement: RESORTS.map((r, i) => ({
          "@type": "ListItem",
          position: i + 1,
          name: `${r.name} Snow Stake Cam`,
          url: `${SITE_URL}/resort/${r.slug}`,
        })),
      },
    ],
  };
}

export function passJsonLd(passKey) {
  const meta = PASS_META[passKey];
  const resorts = getResortsByPass(passKey);
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "CollectionPage",
        name: meta.heading,
        url: `${SITE_URL}${meta.path}`,
        description: meta.description,
        isPartOf: {
          "@type": "WebSite",
          name: "SummitCams",
          url: `${SITE_URL}/`,
        },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: "SummitCams",
            item: `${SITE_URL}/`,
          },
          {
            "@type": "ListItem",
            position: 2,
            name: `${meta.label} Pass`,
            item: `${SITE_URL}${meta.path}`,
          },
        ],
      },
      {
        "@type": "ItemList",
        name: `${meta.name} Colorado Snow Stake Webcams`,
        numberOfItems: resorts.length,
        itemListElement: resorts.map((r, i) => ({
          "@type": "ListItem",
          position: i + 1,
          name: `${r.name} Snow Stake Cam`,
          url: `${SITE_URL}/resort/${r.slug}`,
        })),
      },
    ],
  };
}

export function resortJsonLd(resort) {
  const url = `${SITE_URL}/resort/${resort.slug}`;
  const photoCam = resort.cams.find((c) => c.type === "image" || c.type === "timecam");
  const summary = resortSummaryParagraph(resort);

  const webPage = {
    "@type": "WebPage",
    name: `${resort.name} Snow Stake Cam`,
    url,
    description: summary,
    isPartOf: {
      "@type": "WebSite",
      name: "SummitCams",
      url: `${SITE_URL}/`,
    },
    about: {
      "@type": "SkiResort",
      name: resort.name,
      url: resort.website,
      address: {
        "@type": "PostalAddress",
        addressRegion: "CO",
        addressCountry: "US",
      },
      geo: {
        "@type": "GeoCoordinates",
        latitude: resort.lat,
        longitude: resort.lon,
        elevation: resort.elevation,
      },
    },
  };

  if (photoCam) {
    webPage.primaryImageOfPage = {
      "@type": "ImageObject",
      url: `${SITE_URL}/api/cam?id=${encodeURIComponent(photoCam.id)}`,
      caption: `${resort.name} live snow stake webcam (${resort.elevation})`,
    };
  }

  return {
    "@context": "https://schema.org",
    "@graph": [
      webPage,
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: "SummitCams",
            item: `${SITE_URL}/`,
          },
          {
            "@type": "ListItem",
            position: 2,
            name: "Colorado Resorts",
            item: `${SITE_URL}/resorts`,
          },
          {
            "@type": "ListItem",
            position: 3,
            name: resort.name,
            item: url,
          },
        ],
      },
    ],
  };
}

export function resortsDirectoryJsonLd() {
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebPage",
        name: "Colorado Snow Stake Directory & Clear Times",
        url: `${SITE_URL}/resorts`,
        description:
          "Complete directory of 21 Colorado ski resorts with live snow stake webcams, pass access, elevations, daily clear times, and nearest USDA SNOTEL stations.",
        isPartOf: {
          "@type": "WebSite",
          name: "SummitCams",
          url: `${SITE_URL}/`,
        },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: "SummitCams",
            item: `${SITE_URL}/`,
          },
          {
            "@type": "ListItem",
            position: 2,
            name: "Colorado Snow Stake Directory",
            item: `${SITE_URL}/resorts`,
          },
        ],
      },
      {
        "@type": "ItemList",
        name: "Colorado Ski Resorts with Snow Stake Webcams",
        numberOfItems: RESORTS.length,
        itemListElement: RESORTS.map((r, i) => ({
          "@type": "ListItem",
          position: i + 1,
          name: `${r.name} Snow Stake Cam`,
          url: `${SITE_URL}/resort/${r.slug}`,
        })),
      },
      {
        "@type": "FAQPage",
        mainEntity: RESORTS_FAQS.map((f) => ({
          "@type": "Question",
          name: f.question,
          acceptedAnswer: {
            "@type": "Answer",
            text: f.answer,
          },
        })),
      },
    ],
  };
}
