// Public URL of the dashboard. Override with NEXT_PUBLIC_SITE_URL when a custom domain is used.
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://vuelasinrastro.vercel.app").replace(/\/$/, "");

export const SITE_NAME = "Vuela sin rastro";
// Brand split for the header: the second part is painted in --accent.
export const BRAND = { lead: "Vuela ", accent: "sin rastro" };
export const VERSION = "0.1.0";
export const AUTHOR = { name: "Jorge Calleja", url: "https://jorgecalleja.dev" };
