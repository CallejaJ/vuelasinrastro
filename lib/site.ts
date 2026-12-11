// Public URL of the dashboard. Override with NEXT_PUBLIC_SITE_URL when a custom domain is used.
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://flight-tracker.vercel.app").replace(/\/$/, "");

export const SITE_NAME = "FlightTracker";
// Brand split for the header: the second part is painted in --accent.
export const BRAND = { lead: "Flight", accent: "Tracker" };
export const VERSION = "0.1.0";
export const AUTHOR = { name: "Jorge Calleja", url: "https://jorgecalleja.dev" };

// Breadcrumb trail shown under the header (Jorge Calleja › FlightTracker).
export const BREADCRUMBS = [
  { name: AUTHOR.name, url: AUTHOR.url },
  { name: SITE_NAME, url: `${SITE_URL}/` },
];
