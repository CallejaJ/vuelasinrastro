/** IATA airport or city code in upper case, e.g. "MAD". */
export type Iata = string;

/** ISO date "YYYY-MM-DD". */
export type IsoDate = string;

/** ISO month "YYYY-MM". */
export type IsoMonth = string;

export interface FlightQuery {
  origin: Iata;
  /** No destination means "anywhere". */
  destination?: Iata;
  /** A single day or a whole month. */
  departure: IsoDate | IsoMonth;
  returnDate?: IsoDate;
  oneWay: boolean;
  directOnly: boolean;
}

/** Cached fare from a data source, not a live quote. */
export interface Offer {
  origin: Iata;
  destination: Iata;
  departDate: IsoDate;
  returnDate?: IsoDate;
  priceEur: number;
  /** IATA airline code, e.g. "V7". */
  airline?: string;
  /** Airline name for display, e.g. "Volotea". */
  airlineName?: string;
  /** Destination city and country for display; the code alone (MIL) says little. */
  destinationName?: PlaceName;
  transfers?: number;
  bookingUrl?: string;
  /** Day the fare was found by an Aviasales user; cached fares can be a few days old. */
  seenOn?: IsoDate;
}

/** Why a SerpApi search cannot be spent right now. */
export type QuotaBlockReason = "not_configured" | "monthly_cap" | "daily_cap" | "provider_empty" | "run_budget";

/** Result of checking a fare live on Google Flights through SerpApi. */
export type Verification =
  | { status: "verified"; priceEur: number; airline?: string; url?: string }
  | { status: "no_flights" }
  | { status: "quota_exhausted"; reason: QuotaBlockReason };

export type PriceSource = "travelpayouts" | "serpapi";

/** Cheapest fare the crawler last saw for a rule, matching or not. */
export interface LastPrice {
  priceEur: number;
  source: PriceSource;
  /** ISO timestamp. */
  at: string;
}

export interface AlertRule {
  id: number;
  origin: Iata;
  destination: Iata | null;
  /** Travel month; null with no departDate means the current and next month. */
  month: IsoMonth | null;
  /** Exact travel day; when set, month is null. */
  departDate: IsoDate | null;
  maxPriceEur: number;
  oneWay: boolean;
  directOnly: boolean;
  active: boolean;
  lastPrice: LastPrice | null;
  /** Day of the last live check (Madrid time), or null. */
  lastLiveCheckOn: IsoDate | null;
}

export type NewAlertRule = Omit<AlertRule, "id" | "active" | "lastPrice" | "lastLiveCheckOn">;

export interface QuotaStatus {
  usedToday: number;
  dailyCap: number;
  usedThisMonth: number;
  monthlyCap: number;
  /** Searches left according to SerpApi, or null when it could not be read. */
  providerRemaining: number | null;
}

/** City or airport suggested while typing an origin or destination. */
export interface Place {
  code: Iata;
  name: string;
  type: "city" | "airport";
  /** City of an airport; null for cities. */
  city: string | null;
  country: string | null;
}

/** Display names for an IATA city or airport code, in Spanish and English. */
export interface PlaceName {
  city: { es: string; en: string };
  country: { es: string; en: string } | null;
  /** English airport name when the code is an airport, e.g. "Palma de Mallorca Airport". */
  airport: string | null;
}

/** A direct destination with no recent cached fare: it can still be checked live. */
export interface UnpricedDestination {
  code: Iata;
  name?: PlaceName;
}
