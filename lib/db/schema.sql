-- Idempotent schema: `npm run db:migrate` can apply it any number of times.

-- Observed fares (Travelpayouts results and SerpApi price checks).
CREATE TABLE IF NOT EXISTS price_snapshots (
  id            BIGSERIAL PRIMARY KEY,
  source        TEXT        NOT NULL CHECK (source IN ('travelpayouts', 'serpapi')),
  origin        CHAR(3)     NOT NULL,
  destination   CHAR(3)     NOT NULL,
  depart_date   DATE        NOT NULL,
  return_date   DATE,
  price_eur     NUMERIC(10, 2) NOT NULL,
  airline       TEXT,
  transfers     SMALLINT,
  link          TEXT,
  observed_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS price_snapshots_route_idx
  ON price_snapshots (origin, destination, depart_date, observed_at DESC);

-- Travelpayouts responses, reused until they expire.
CREATE TABLE IF NOT EXISTS provider_cache (
  cache_key   TEXT PRIMARY KEY,
  payload     JSONB       NOT NULL,
  expires_at  TIMESTAMPTZ NOT NULL
);

-- Alert rules. NULL destination means "anywhere"; NULL month means the current and next month.
CREATE TABLE IF NOT EXISTS alert_rules (
  id             SERIAL PRIMARY KEY,
  origin         CHAR(3)     NOT NULL,
  destination    CHAR(3),
  month          CHAR(7) CHECK (month ~ '^\d{4}-\d{2}$'),
  max_price_eur  NUMERIC(10, 2) NOT NULL CHECK (max_price_eur > 0),
  one_way        BOOLEAN     NOT NULL DEFAULT TRUE,
  direct_only    BOOLEAN     NOT NULL DEFAULT FALSE,
  active         BOOLEAN     NOT NULL DEFAULT TRUE,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Offers each rule already handled: alerted (verified or not) or rejected by a price check.
-- price_eur is the Travelpayouts price, so the next run compares like with like.
CREATE TABLE IF NOT EXISTS offer_checks (
  id           BIGSERIAL PRIMARY KEY,
  rule_id      INTEGER     NOT NULL REFERENCES alert_rules (id) ON DELETE CASCADE,
  destination  CHAR(3)     NOT NULL,
  depart_date  DATE        NOT NULL,
  price_eur    NUMERIC(10, 2) NOT NULL,
  outcome      TEXT        NOT NULL CHECK (outcome IN ('verified', 'unverified', 'rejected')),
  checked_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS offer_checks_offer_idx
  ON offer_checks (rule_id, destination, depart_date, checked_at DESC);

-- One row per SerpApi search spent: the daily and monthly quota counter.
CREATE TABLE IF NOT EXISTS serpapi_usage (
  id       BIGSERIAL PRIMARY KEY,
  purpose  TEXT        NOT NULL CHECK (purpose IN ('manual', 'crawl')),
  used_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS serpapi_usage_used_at_idx ON serpapi_usage (used_at);

-- Exact-day rules and the last price seen for each rule (added after the first release).
ALTER TABLE alert_rules ADD COLUMN IF NOT EXISTS depart_date DATE;
ALTER TABLE alert_rules ADD COLUMN IF NOT EXISTS last_price_eur NUMERIC(10, 2);
ALTER TABLE alert_rules ADD COLUMN IF NOT EXISTS last_price_source TEXT CHECK (last_price_source IN ('travelpayouts', 'serpapi'));
ALTER TABLE alert_rules ADD COLUMN IF NOT EXISTS last_price_at TIMESTAMPTZ;
-- Day (Madrid time) of the last live SerpApi check, so an exact-day rule spends at most one a day.
ALTER TABLE alert_rules ADD COLUMN IF NOT EXISTS last_live_check_on DATE;
