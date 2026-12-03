import { CAMS } from "../cams";

export const SITE_URL = "https://www.summitcams.live";

export const PASS_KEYS = ["epic", "ikon", "independent"];

export const PASS_LABELS = {
  epic: "Epic",
  ikon: "Ikon",
  independent: "Independent",
};

export function resortNameForCam(cam) {
  return cam.resort.replace(/ (Mid-Mountain|Summit|Blue Sky Basin)$/, "");
}

export function slugForResortName(name) {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export function slugForCam(cam) {
  return slugForResortName(resortNameForCam(cam));
}

function parseElevationFt(str) {
  const n = parseInt(String(str || "").replace(/[^0-9]/g, ""), 10);
  return Number.isFinite(n) && n > 0 ? n : 0;
}

function formatElevations(cams) {
  const unique = [...new Set(cams.map((c) => c.elevation).filter(Boolean))];
  return unique.join(" / ");
}

function feedTypeForCams(cams) {
  const hasPhoto = cams.some((c) => c.type === "image" || c.type === "timecam");
  const hasVideo = cams.some((c) => c.type === "youtube" || c.type === "iframe");
  if (hasPhoto && hasVideo) return "Photo & video";
  if (hasVideo) return cams.length > 1 ? "2 live videos" : "Live video";
  return cams.length > 1 ? `${cams.length} photo stakes` : "Photo snapshot";
}

// Build the 21 unique Colorado resorts in the same Denver-local order as CAMS.
function buildResorts() {
  const bySlug = new Map();
  for (const cam of CAMS) {
    const name = resortNameForCam(cam);
    const slug = slugForResortName(name);
    let entry = bySlug.get(slug);
    if (!entry) {
      entry = {
        slug,
        name,
        pass: cam.pass,
        passLabel: PASS_LABELS[cam.pass] || cam.pass,
        region: cam.region,
        website: cam.website,
        cams: [],
        stakeClear: null,
        snotel: null,
        lat: cam.lat,
        lon: cam.lon,
        passNote: slug === "telluride" ? "7-day Epic Pass partner" : null,
      };
      bySlug.set(slug, entry);
    }
    entry.cams.push(cam);
    if (!entry.stakeClear && cam.stakeClear) entry.stakeClear = cam.stakeClear;
    if (!entry.snotel && cam.snotel) entry.snotel = cam.snotel;
  }

  return [...bySlug.values()].map((r) => ({
    ...r,
    elevation: formatElevations(r.cams),
    elevationFt: Math.max(...r.cams.map((c) => parseElevationFt(c.elevation))),
    feedType: feedTypeForCams(r.cams),
  }));
}

export const RESORTS = buildResorts();

const RESORT_BY_SLUG = Object.fromEntries(RESORTS.map((r) => [r.slug, r]));

export function getResortBySlug(slug) {
  return RESORT_BY_SLUG[slug] || null;
}

export function getResortsByPass(passKey) {
  return RESORTS.filter((r) => r.pass === passKey);
}

export function getCamsByPass(passKey) {
  return CAMS.filter((c) => c.pass === passKey);
}

function haversineMiles(lat1, lon1, lat2, lon2) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 3958.8;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

export function getNearbyResorts(resort, limit = 6) {
  return RESORTS.filter((r) => r.slug !== resort.slug)
    .map((r) => ({
      ...r,
      distanceMiles: haversineMiles(resort.lat, resort.lon, r.lat, r.lon),
    }))
    .sort((a, b) => a.distanceMiles - b.distanceMiles)
    .slice(0, limit);
}

function joinNames(names) {
  if (names.length <= 1) return names[0] || "";
  if (names.length === 2) return `${names[0]} and ${names[1]}`;
  return `${names.slice(0, -1).join(", ")}, and ${names[names.length - 1]}`;
}

function buildPassMeta() {
  const defs = {
    epic: {
      key: "epic",
      label: "Epic",
      name: "Epic Pass",
      path: "/epic",
      title: "Epic Pass Colorado Snow Stake Webcams | SummitCams",
      heading: "Epic Pass Colorado snow stakes",
      note: "Telluride is a 7-day Epic Pass partner.",
    },
    ikon: {
      key: "ikon",
      label: "Ikon",
      name: "Ikon Pass",
      path: "/ikon",
      title: "Ikon Pass Colorado Snow Stake Webcams | SummitCams",
      heading: "Ikon Pass Colorado snow stakes",
      note: null,
    },
    independent: {
      key: "independent",
      label: "Independent",
      name: "Independent",
      path: "/independent",
      title: "Independent Colorado Snow Stake Webcams | SummitCams",
      heading: "Independent Colorado snow stakes",
      note: null,
    },
  };

  for (const key of PASS_KEYS) {
    const resorts = getResortsByPass(key);
    const cams = getCamsByPass(key);
    const names = joinNames(resorts.map((r) => r.name));
    defs[key].resortCount = resorts.length;
    defs[key].camCount = cams.length;
    defs[key].resortNames = names;
    defs[key].description = `Live ${defs[key].name} Colorado snow stake webcams (${cams.length} cams across ${resorts.length} resorts): ${names}. Updated every few minutes with USDA SNOTEL snowfall readings.`;
    defs[key].subtitle = `${cams.length} live snow stake cams across ${resorts.length} Colorado resorts: ${names}.`;
  }

  return defs;
}

export const PASS_META = buildPassMeta();

// Active Colorado ski areas confirmed to have no dedicated public snow stake webcam.
export const NO_STAKE_RESORTS = [
  {
    name: "Wolf Creek",
    region: "Southern Colorado",
    reason: "Operates base area and Treasure lift scenic webcams, no snow stake cam.",
  },
  {
    name: "Granby Ranch",
    region: "Front Range / Grand County",
    reason: "Operates base and chairlift webcams only, no calibrated snow stake cam.",
  },
  {
    name: "Echo Mountain",
    region: "Front Range",
    reason: "Operates base and terrain park webcams only, no snow stake cam.",
  },
  {
    name: "Silverton Mountain",
    region: "San Juan Mountains",
    reason: "No public snow stake webcam.",
  },
  {
    name: "Kendall Mountain",
    region: "San Juan Mountains",
    reason: "No public snow stake webcam.",
  },
  {
    name: "Howelsen Hill",
    region: "Steamboat Springs",
    reason: "No dedicated snow stake webcam.",
  },
];

// Single source of truth for both visible FAQ text on /resorts and FAQPage JSON-LD.
export const RESORTS_FAQS = [
  {
    question: "Which Colorado ski resorts have live snow stake webcams?",
    answer:
      "21 Colorado ski resorts operate 23 live snow stake cameras tracked on SummitCams, including Breckenridge, Copper Mountain, Keystone, Arapahoe Basin, Vail (two stakes), Beaver Creek, Eldora, Loveland, Snowmass, Aspen Mountain, Aspen Highlands, Buttermilk, Crested Butte, Monarch, Telluride, Sunlight, Powderhorn, Purgatory, Winter Park, Steamboat (two stakes), and Ski Cooper.",
  },
  {
    question: "What time do Colorado ski resorts clear their snow stakes?",
    answer:
      "Among resorts with published schedules, Copper Mountain clears its snow stake at 4 AM, Arapahoe Basin, Breckenridge, and Ski Cooper clear around 5 AM, Monarch clears at 5:30 AM, Crested Butte clears at 5:45 AM, and Winter Park clears around 12 PM Mountain Time. Loveland, Sunlight, Snowmass, Aspen Mountain, Aspen Highlands, and Buttermilk clear at 4 PM, and Eldora clears at 4:30 PM. Other resorts do not publish a fixed daily clear time.",
  },
  {
    question: "Does Wolf Creek have a snow stake webcam?",
    answer:
      "No. Wolf Creek Ski Area runs scenic base-area and Treasure lift cameras rather than a calibrated snow stake cam. SummitCams lists dedicated snow stake cameras only, so Wolf Creek is excluded along with Granby Ranch, Echo Mountain, Silverton Mountain, Kendall Mountain, and Howelsen Hill.",
  },
  {
    question: "Which Colorado snow stake cams are on the Ikon Pass vs. Epic Pass?",
    answer:
      "Ikon Pass covers 9 resorts with 10 snow stake cams: Copper Mountain, Arapahoe Basin, Eldora, Snowmass, Aspen Mountain, Aspen Highlands, Buttermilk, Winter Park, and Steamboat (two stakes). Epic Pass covers 6 resorts with 7 snow stake cams: Breckenridge, Keystone, Vail (two stakes), Beaver Creek, Crested Butte, and Telluride (7-day partner). Six independent Colorado resorts also run snow stakes: Loveland, Monarch, Sunlight, Powderhorn, Purgatory, and Ski Cooper.",
  },
  {
    question: "How does SummitCams measure 24-hour snowfall and forecasts?",
    answer:
      "Measured 24-hour snowfall and snowpack depth come from hourly USDA NRCS SNOTEL stations paired with 16 of the cameras, using 3-hour median smoothing to filter wind spikes. Next-24-hour snowfall estimates come from elevation-adjusted Open-Meteo forecasts scaled for cold Colorado snow ratios.",
  },
  {
    question: "How often do Colorado snow stake webcams update?",
    answer:
      "Most photo snow stakes refresh every 1 to 10 minutes depending on the resort camera host. Winter Park, Steamboat, and Ski Cooper stream live video instead of still frames. SummitCams caches photo frames for 2 minutes and displays the camera timestamp age on every photo card.",
  },
];

export function resortSummaryParagraph(resort) {
  const parts = [];
  if (resort.cams.length > 1) {
    const labels = resort.cams.map((c) => `${c.resort} (${c.elevation})`).join(" and ");
    parts.push(
      `${resort.name} operates ${resort.cams.length} live snow stake cameras in ${resort.region}, Colorado: ${labels}.`
    );
  } else {
    const feedWord = resort.cams[0].type === "image" ? "photo snow stake webcam" : "live video snow stake webcam";
    parts.push(
      `Live ${feedWord} at ${resort.name} in ${resort.region}, Colorado, positioned at ${resort.elevation} elevation.`
    );
  }

  if (resort.stakeClear) {
    parts.push(`The resort clears this snow stake daily at ${resort.stakeClear} Mountain Time.`);
  } else {
    parts.push(`${resort.name} does not publish a fixed daily snow stake clear time.`);
  }

  if (resort.snotel) {
    parts.push(
      `24-hour snowfall and snowpack depth are paired with the nearby USDA ${resort.snotel.name} SNOTEL station (${resort.snotel.elev}).`
    );
  } else {
    parts.push(`24-hour snowfall and forecast estimates use elevation-adjusted Open-Meteo data.`);
  }

  if (resort.passNote) {
    parts.push(`${resort.name} is a ${resort.passNote}.`);
  }

  return parts.join(" ");
}
