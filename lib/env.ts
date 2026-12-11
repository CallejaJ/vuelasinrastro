import { z } from "zod";

const schema = z.object({
  DATABASE_URL: z.string().url(),
  TRAVELPAYOUTS_TOKEN: z.string().min(1),
  SERPAPI_KEY: z.string().min(1).optional(),
  SERPAPI_MONTHLY_CAP: z.coerce.number().int().positive().default(250),
  SERPAPI_DAILY_CAP: z.coerce.number().int().positive().default(8),
  /** SerpApi searches each crawler run may spend. */
  SERPAPI_CRAWL_PER_RUN: z.coerce.number().int().nonnegative().default(2),
  TELEGRAM_BOT_TOKEN: z.string().min(1).optional(),
  TELEGRAM_CHAT_ID: z.string().min(1).optional(),
  ALERT_LANG: z.enum(["es", "en"]).default("es"),
  /** Minimum Travelpayouts cache lifetime when a response has no expires_at. */
  TRAVELPAYOUTS_CACHE_MINUTES: z.coerce.number().int().positive().default(120),
});

export type Env = z.infer<typeof schema>;

let cached: Env | undefined;

/** Reads and validates the environment the first time it is needed, so builds work without secrets. */
export function env(): Env {
  if (!cached) {
    const parsed = schema.safeParse(process.env);
    if (!parsed.success) {
      const invalid = parsed.error.issues.map((i) => i.path.join(".")).join(", ");
      throw new Error(`Missing or invalid environment variables: ${invalid}`);
    }
    cached = parsed.data;
  }
  return cached;
}
