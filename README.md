# Vuela sin rastro

<div align="left">
    <img src="https://img.shields.io/badge/Next.js-16.5-000000?style=for-the-badge&logo=nextdotjs" alt="Next.js" />
    <img src="https://img.shields.io/badge/React-19.3-61DAFB?style=for-the-badge&logo=react&logoColor=black" alt="React" />
    <img src="https://img.shields.io/badge/TypeScript-5-3178C6?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript" />
    <img src="https://img.shields.io/badge/PostgreSQL-Neon-4169E1?style=for-the-badge&logo=postgresql&logoColor=white" alt="PostgreSQL" />
    <img src="https://img.shields.io/badge/Zod-4-3E67B1?style=for-the-badge&logo=zod&logoColor=white" alt="Zod" />
    <img src="https://img.shields.io/badge/Jest-30-C21325?style=for-the-badge&logo=jest&logoColor=white" alt="Jest" />
    <img src="https://img.shields.io/badge/GitHub_Actions-Cron-2088FF?style=for-the-badge&logo=githubactions&logoColor=white" alt="GitHub Actions" />
    <img src="https://img.shields.io/badge/Telegram-Bot_API-26A5E4?style=for-the-badge&logo=telegram&logoColor=white" alt="Telegram" />
    <img src="https://img.shields.io/badge/Vercel-Hosting-000000?style=for-the-badge&logo=vercel" alt="Vercel" />
</div>

<p align="left">
    <i>Private dashboard and crawler that finds cheap European flights from cached fare data, so searching never touches airline sites from the browser or influences their prices.</i>
</p>

## Data Sources

Fares come from two providers with different costs and freshness. **Travelpayouts** is the free, unlimited primary source; **SerpApi** (Google Flights) is a scarce live check used only to confirm a candidate before it is trusted.

| Source | Role | Data | Limit | Freshness |
|---|---|---|---|---|
| **Travelpayouts Data API** | Primary search and crawling | Aviasales `prices_for_dates` cached fares | Unlimited, free | Reused until the response's `expires_at` |
| **SerpApi Google Flights** | Price verification | Live cheapest fare for one route and date | 250 searches per month, capped at 8 per day | Live at request time |

## Alert Rules

A rule describes a fare worth hearing about. A null destination means "anywhere"; a rule watches either an exact day or a month, and with neither it watches the current and next month. Each rule keeps the last price the crawler saw and where it came from.

| Field | Type | Meaning |
|---|---|---|
| **origin** | IATA code | Departure airport |
| **destination** | IATA code or null | Arrival airport, or any destination |
| **month** | `YYYY-MM` or null | Travel month, or the current and next month |
| **depart_date** | `YYYY-MM-DD` or null | Exact travel day; replaces the month when set |
| **max_price_eur** | Number | Price ceiling that triggers an alert |
| **one_way** | Boolean | One-way or return fares |
| **direct_only** | Boolean | Excludes fares with transfers |
| **active** | Boolean | Paused rules are skipped by the crawler |

## Price Verification and Quota

SerpApi searches are the only metered resource, so every search is reserved in the `serpapi_usage` table before it runs. `canSpendSearch` in `lib/domain/quota.ts` blocks a search when the daily cap, the monthly cap or SerpApi's own remaining count is reached. When the quota is exhausted, alerts still arrive, marked as an unverified price.

| Outcome | Stored as | Effect |
|---|---|---|
| **Verified** | `offer_checks.outcome = 'verified'` | Alert shows the live Google Flights price |
| **Unverified** | `offer_checks.outcome = 'unverified'` | Alert sent without a live check (quota or run budget spent) |
| **Rejected** | `offer_checks.outcome = 'rejected'` | Live price is above the rule; no alert, and no more quota spent on it |

## Crawler

`runCrawl` in `lib/services/crawl.ts` has three triggers, because GitHub skips scheduled runs on quiet repositories: a **GitHub Actions** workflow (`.github/workflows/crawl.yml`) every four hours, an external pinger calling the protected `/api/cron/crawl` endpoint on Vercel, and **Vercel Cron** once a day as a backstop. Provider requests retry with backoff, and each rule is evaluated on its own, so one failing source is logged and the run continues. Each distinct Travelpayouts query runs once per run, even when several rules share it, and an offer is only reconsidered when it is new or at least 5 % cheaper than the last check.

| Step | Function | Purpose |
|---|---|---|
| **Collect queries** | `queriesForRule` | Expands every active rule into day or month queries |
| **Fetch fares** | `searchOffers` | Reads Travelpayouts through the database cache |
| **Filter candidates** | `offerMatchesRule`, `isWorthChecking` | Keeps matching offers that are new or cheaper |
| **Verify best offer** | `verifyOffer` | Spends at most `SERPAPI_CRAWL_PER_RUN` searches per run |
| **Live day check** | `needsLiveCheck`, `liveCheckDay` | When an exact-day rule has no cached fare, asks Google Flights once a day |
| **Notify** | `sendTelegram` | Sends up to three offers per rule to the Telegram chat |

## System Architecture

| Component | Role |
|---|---|
| **Dashboard (`app/`, `components/`)** | Search form, "Verify price" button, quota card and rule management, rendered by Next.js. |
| **Server Actions (`app/actions.ts`)** | Run every provider call on the server, so the browser never contacts a fare source. |
| **Session Proxy (`proxy.ts`, `lib/auth/`)** | Requires a signed session cookie for every API route and server action; without it the page shows a blurred dashboard with sample data under a login form. |
| **Domain Logic (`lib/domain/`)** | Framework-free rule matching, query expansion and quota decisions. |
| **Providers (`lib/providers/`)** | Travelpayouts and SerpApi HTTP clients. |
| **Database (`lib/db/`)** | Neon Postgres for price history, provider cache, rules, checks and quota usage. |
| **Crawler (`tools/scripts/crawl.ts`, `/api/cron/crawl`)** | Scheduled job that evaluates rules and sends alerts, from GitHub Actions or Vercel. |
| **Notifier (`lib/notify/`)** | Formats HTML alerts and posts them through the Telegram Bot API. |

## Technology Stack

- **Frontend**: Next.js 16.5 (App Router), React 19.3, Motion 12, global CSS with design tokens
- **Backend/API**: Next.js Server Actions, Node.js 24, Zod 4 for environment validation
- **Storage**: Neon Postgres via `postgres` 4.3, idempotent SQL schema in `lib/db/schema.sql`
- **Authentication**: login form with an HMAC-signed, `httpOnly` session cookie checked in the Next.js proxy, with `noindex` metadata and `robots.ts`
- **External Services**: Travelpayouts Data API, SerpApi Google Flights, Telegram Bot API
- **Testing**: Jest 30 with `ts-jest`
- **Deployment**: Vercel (dashboard, cron endpoint), GitHub Actions (crawler and tests)

## Key Features

1. **Anonymous searching** — all fare lookups run server-side against cached data, so no airline or agency sees repeated searches from the user.
2. **Live price check on demand** — one click confirms a cached fare against Google Flights before booking.
3. **Quota guard** — the remaining SerpApi searches are shown on the dashboard and enforced per day and per month in the database.
4. **Telegram alerts** — the crawler messages the user when a rule's price ceiling is met, marking each fare as verified or not.
5. **Rules from results** — any search result can become an alert rule with its route and price prefilled.
6. **Zero running cost** — every service used runs on a free tier.
7. **Private by default** — the dashboard stays blurred behind a login form, never renders real data without a session, and is not indexed by search engines.

## Testing Strategy

Unit tests in `lib/__tests__/` cover the framework-free logic with **Jest**: rule matching, month query expansion, the 5 % price-drop threshold, offer deduplication, quota decisions and Telegram message formatting with HTML escaping. Provider clients and database repositories are kept thin so the logic they call stays testable without network or database access. The `test.yml` workflow runs the suite on every pull request and every push to `main`.

## Localization

The dashboard is available in **Spanish** and **English**, switched from the header toggle. Every UI string lives in `lib/strings.ts` under both languages, and a key missing from one language is a type error. Telegram alerts use the language set in `ALERT_LANG`.

## Project Setup

1. Install dependencies:

   ```bash
   npm install
   ```

2. Create `.env.local` (see `.env.example`):

   ```env
   # Database (Neon pooled connection string)
   DATABASE_URL=postgres://user:password@host/db?sslmode=require

   # Travelpayouts
   TRAVELPAYOUTS_TOKEN=your_travelpayouts_token
   TRAVELPAYOUTS_CACHE_MINUTES=120

   # SerpApi
   SERPAPI_KEY=your_serpapi_key
   SERPAPI_MONTHLY_CAP=250
   SERPAPI_DAILY_CAP=8
   SERPAPI_CRAWL_PER_RUN=2

   # Telegram
   TELEGRAM_BOT_TOKEN=your_bot_token
   TELEGRAM_CHAT_ID=your_chat_id
   ALERT_LANG=es

   # Crawler endpoint
   CRON_SECRET=a_long_random_string

   # Dashboard
   DASHBOARD_USER=your_user
   DASHBOARD_PASSWORD=your_password
   NEXT_PUBLIC_SITE_URL=http://localhost:3000
   ```

3. Create the database tables:

   ```bash
   npm run db:migrate
   ```

4. Start the development server:

   ```bash
   npm run dev
   ```

5. Visit `http://localhost:3000`

6. Run the crawler once by hand, or add the same variables as GitHub Actions secrets to schedule it:

   ```bash
   npm run crawl
   ```

---

Built for personal flight deal hunting across Europe.
