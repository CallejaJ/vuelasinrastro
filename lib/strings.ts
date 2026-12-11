// Interface strings for every language. Kept free of React so server code (alerts, metadata) can import it.
// Every key must exist in both languages; the `es` type enforces it.

import type { QuotaBlockReason } from "./domain/types";

export type Lang = "en" | "es";

const quotaReasonsEn: Record<QuotaBlockReason, string> = {
  not_configured: "SerpApi is not configured",
  monthly_cap: "monthly quota used up",
  daily_cap: "daily limit reached",
  provider_empty: "SerpApi reports no searches left in the plan",
  run_budget: "budget for this run used up",
};

const quotaReasonsEs: Record<QuotaBlockReason, string> = {
  not_configured: "SerpApi no está configurado",
  monthly_cap: "cupo mensual agotado",
  daily_cap: "tope diario alcanzado",
  provider_empty: "SerpApi indica que no quedan búsquedas en el plan",
  run_budget: "presupuesto de esta pasada agotado",
};

export const en = {
  legend:
    "Cheap flights across Europe from cached fares that never touch an airline, so searching does not push prices up. Live checks on Google Flights only spend the free SerpApi quota.",
  footerBeta: "Beta version",
  themeLight: "Switch to light mode",
  themeDark: "Switch to dark mode",
  language: "Language",
  loading: "Loading…",

  searchTitle: "Search deals",
  searchSub: "Cached Travelpayouts fares: no airline is queried, so prices do not move.",
  origin: "Origin",
  destinationAny: "Destination (empty = anywhere)",
  placePlaceholder: "City, airport or code",
  placeNoMatches: "No matching city or airport.",
  placePickHint: "Pick a suggestion or type a 3-letter code.",
  departure: "Month or day",
  exactDay: "Exact day",
  oneWay: "One way",
  directOnly: "Direct only",
  search: "Search",
  searching: "Searching…",
  noResults: "No cached fares for that search, nor in the next few months.",
  otherMonths: "No cached fares for that date. These are the cheapest in the next few months:",
  colPrice: "Price",
  colRoute: "Route",
  colDate: "Date",
  colAirline: "Airline",
  colStops: "Stops",
  verifyPrice: "Verify price",
  verifying: "Verifying…",
  createAlert: "Create alert",
  googlePrice: "Google Flights:",
  open: "open",
  noFlights: "Google Flights finds no flights that day.",
  quotaBlocked: (reason: QuotaBlockReason) => `No quota: ${quotaReasonsEn[reason]}.`,
  errorInvalidInput: "Check the form:",
  errorProvider: "The data source failed:",
  errorDatabase: "Could not read the database. Check DATABASE_URL and run npm run db:migrate.",

  newAlertTitle: "New alert",
  travelMonth: "Travel month",
  anyMonth: "Any date (next 2 months)",
  maxPrice: "Max price (€)",
  saving: "Saving…",
  ruleCreated: "Alert created.",

  alertsTitle: "Alerts",
  noAlerts: "No alerts yet. Create one above or from a search result.",
  pause: "Pause",
  activate: "Activate",
  remove: "Delete",
  oneWayShort: "one way",
  roundTripShort: "return",
  directShort: "direct",
  ruleSummary: (origin: string, destination: string | null, month: string | null, max: number) =>
    `${origin} → ${destination ?? "anywhere"}${month ? ` in ${month}` : ""} under ${max} €`,

  quotaTitle: "Price check quota (SerpApi)",
  today: "Today",
  thisMonth: "This month",
  freeOf: (cap: number) => `of ${cap} left`,
  providerUnknown: "Could not read the balance from SerpApi.",
  providerRemaining: (n: number) => `SerpApi reports ${n} searches left in the plan.`,

  alertVerified: "verified on Google Flights",
  alertUnverified: "price not verified",
  alertOpen: "open",
};

export type Key = keyof typeof en;

const es: { [K in Key]: (typeof en)[K] } = {
  legend:
    "Vuelos baratos por Europa a partir de precios cacheados que nunca consultan a una aerolínea, así que buscar no sube los precios. Las verificaciones en Google Flights solo gastan el cupo gratuito de SerpApi.",
  footerBeta: "Versión beta",
  themeLight: "Activar modo claro",
  themeDark: "Activar modo oscuro",
  language: "Idioma",
  loading: "Cargando…",

  searchTitle: "Buscar ofertas",
  searchSub: "Precios cacheados de Travelpayouts: no se consulta a ninguna aerolínea, así que no mueven el precio.",
  origin: "Origen",
  destinationAny: "Destino (vacío = cualquiera)",
  placePlaceholder: "Ciudad, aeropuerto o código",
  placeNoMatches: "Ninguna ciudad ni aeropuerto coincide.",
  placePickHint: "Elige una sugerencia o escribe un código de 3 letras.",
  departure: "Mes o día",
  exactDay: "Día exacto",
  oneWay: "Solo ida",
  directOnly: "Solo directos",
  search: "Buscar",
  searching: "Buscando…",
  noResults: "Sin precios en caché para esa búsqueda ni para los próximos meses.",
  otherMonths: "No hay precios en caché para esa fecha. Estos son los más baratos de los próximos meses:",
  colPrice: "Precio",
  colRoute: "Ruta",
  colDate: "Fecha",
  colAirline: "Aerolínea",
  colStops: "Escalas",
  verifyPrice: "Verificar precio",
  verifying: "Verificando…",
  createAlert: "Crear alerta",
  googlePrice: "Google Flights:",
  open: "abrir",
  noFlights: "Google Flights no encuentra vuelos ese día.",
  quotaBlocked: (reason: QuotaBlockReason) => `Sin cupo: ${quotaReasonsEs[reason]}.`,
  errorInvalidInput: "Revisa el formulario:",
  errorProvider: "La fuente de datos falló:",
  errorDatabase: "No se pudo leer la base de datos. Revisa DATABASE_URL y ejecuta npm run db:migrate.",

  newAlertTitle: "Nueva alerta",
  travelMonth: "Mes del viaje",
  anyMonth: "Cualquier fecha (próximos 2 meses)",
  maxPrice: "Precio máximo (€)",
  saving: "Guardando…",
  ruleCreated: "Alerta creada.",

  alertsTitle: "Alertas",
  noAlerts: "Aún no hay alertas. Crea una arriba o desde un resultado de búsqueda.",
  pause: "Pausar",
  activate: "Activar",
  remove: "Borrar",
  oneWayShort: "ida",
  roundTripShort: "ida y vuelta",
  directShort: "directo",
  ruleSummary: (origin: string, destination: string | null, month: string | null, max: number) =>
    `${origin} → ${destination ?? "cualquier sitio"}${month ? ` en ${month}` : ""} por menos de ${max} €`,

  quotaTitle: "Cupo de verificación (SerpApi)",
  today: "Hoy",
  thisMonth: "Este mes",
  freeOf: (cap: number) => `de ${cap} libres`,
  providerUnknown: "No se pudo consultar el saldo en SerpApi.",
  providerRemaining: (n: number) => `SerpApi indica ${n} búsquedas restantes en el plan.`,

  alertVerified: "verificado en Google Flights",
  alertUnverified: "precio sin verificar",
  alertOpen: "ver",
};

export const STRINGS = { en, es };
