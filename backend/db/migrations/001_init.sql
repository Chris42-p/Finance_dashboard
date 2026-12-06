-- 001_init: core schema. PostGIS is supported on Amazon RDS for PostgreSQL.
CREATE EXTENSION IF NOT EXISTS postgis;
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Where a value came from. 'fake' and 'guess' must render purple with a label.
CREATE TYPE provenance AS ENUM ('live', 'fake', 'guess', 'unknown');

CREATE TABLE users (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  cognito_sub text UNIQUE NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now()
);

-- ---------- Market data (shared, not per user) ----------
CREATE TABLE funds (
  ticker     text PRIMARY KEY,
  name       text NOT NULL,
  industry   text,
  market     text,
  mer_pct    numeric(6,3),
  source     text NOT NULL,
  as_of      date NOT NULL,
  provenance provenance NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE fund_prices (
  ticker     text NOT NULL REFERENCES funds(ticker),
  price_date date NOT NULL,
  close      numeric(14,4) NOT NULL CHECK (close > 0),
  source     text NOT NULL,
  provenance provenance NOT NULL,
  fetched_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (ticker, price_date)
);

CREATE TABLE fund_distributions (
  ticker     text NOT NULL REFERENCES funds(ticker),
  ex_date    date NOT NULL,
  pay_date   date,
  amount     numeric(14,6) NOT NULL CHECK (amount >= 0),
  source     text NOT NULL,
  provenance provenance NOT NULL,
  PRIMARY KEY (ticker, ex_date)
);

-- ---------- GIS: points of interest for proximity ----------
CREATE TABLE pois (
  id         bigserial PRIMARY KEY,
  kind       text NOT NULL CHECK (kind IN ('park', 'school', 'food', 'transit', 'other')),
  name       text,
  geom       geography(Point, 4326) NOT NULL,
  source     text NOT NULL,          -- e.g. 'openstreetmap'
  licence    text NOT NULL,          -- e.g. 'ODbL-1.0'
  source_id  text,                   -- id in the source, for dedup
  as_of      date NOT NULL,
  UNIQUE (source, source_id)
);
CREATE INDEX pois_geom_gix ON pois USING gist (geom);
CREATE INDEX pois_kind_idx ON pois (kind);

-- ---------- Ingest bookkeeping ----------
CREATE TABLE ingest_runs (
  id          bigserial PRIMARY KEY,
  source      text NOT NULL,
  started_at  timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz,
  status      text NOT NULL DEFAULT 'running' CHECK (status IN ('running', 'ok', 'failed')),
  accepted    int NOT NULL DEFAULT 0,
  rejected    int NOT NULL DEFAULT 0,
  error       text
);

CREATE TABLE ingest_rejects (
  run_id  bigint NOT NULL REFERENCES ingest_runs(id) ON DELETE CASCADE,
  reason  text NOT NULL,
  row_ref text            -- pointer to the row, never personal data
);

-- ---------- User-owned data (row-level security) ----------
CREATE TABLE research_properties (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  label      text NOT NULL,
  listing_url text CHECK (listing_url IS NULL OR listing_url ~* '^https?://'),
  geom       geography(Point, 4326),
  price      numeric(14,2) CHECK (price >= 0),
  rent       numeric(14,2) CHECK (rent >= 0),
  tax        numeric(14,2) NOT NULL DEFAULT 0,
  insurance  numeric(14,2) NOT NULL DEFAULT 0,
  repairs    numeric(14,2) NOT NULL DEFAULT 0,
  vacancy_pct numeric(5,2) NOT NULL DEFAULT 5,
  down_pct   numeric(5,2) NOT NULL DEFAULT 20,
  rate_pct   numeric(5,3) NOT NULL DEFAULT 5,
  years      int NOT NULL DEFAULT 25 CHECK (years BETWEEN 1 AND 40),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX research_properties_user_idx ON research_properties (user_id);
CREATE INDEX research_properties_geom_gix ON research_properties USING gist (geom);

CREATE TABLE portfolio_lots (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  ticker     text NOT NULL REFERENCES funds(ticker),
  shares     numeric(18,6) NOT NULL CHECK (shares > 0),
  cost_per_share numeric(14,4) NOT NULL CHECK (cost_per_share >= 0),
  bought_on  date CHECK (bought_on <= current_date),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX portfolio_lots_user_idx ON portfolio_lots (user_id);

-- The API connects as a non-owner role so RLS applies. Policies read the
-- per-transaction setting app.user_id, set by withUser() in the API.
-- No setting = no rows (fails closed).
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['research_properties', 'portfolio_lots'] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format(
      'CREATE POLICY %I ON %I USING (user_id = nullif(current_setting(''app.user_id'', true), '''')::uuid)
         WITH CHECK (user_id = nullif(current_setting(''app.user_id'', true), '''')::uuid)',
      t || '_owner', t);
  END LOOP;
END $$;
