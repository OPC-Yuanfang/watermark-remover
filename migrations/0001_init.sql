-- Watermark Remover — initial schema. Applied to each environment's own D1
-- database with:
--   npx wrangler d1 migrations apply DB --env preview --remote
--   npx wrangler d1 migrations apply DB --env production --remote
-- Preview and production bind separate databases, so QA's test rows never
-- reach visitors' data.

-- Analytics events (owner-accounts.md "Events"): task_start, task_complete,
-- export, checkout, purchase, page_view. purchase is written by the payment
-- webhook handler itself. Rows older than 90 days are deleted.
CREATE TABLE IF NOT EXISTS shipsite_events (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  path TEXT NOT NULL,
  props TEXT NOT NULL DEFAULT '{}',
  occurred_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_shipsite_events_occurred_at
  ON shipsite_events (occurred_at);

-- Contact form messages (owner-accounts.md, the contact route). The owner's
-- inbox reads production's table.
CREATE TABLE IF NOT EXISTS shipsite_contact_messages (
  id TEXT PRIMARY KEY,
  path TEXT NOT NULL,
  payload TEXT NOT NULL,
  created_at TEXT NOT NULL
);

-- Accounts. Google sign-in creates the user on first sign-in; purchases hang
-- off sub.
CREATE TABLE IF NOT EXISTS shipsite_users (
  sub TEXT PRIMARY KEY,
  email TEXT NOT NULL,
  display_name TEXT,
  provider_customer TEXT,
  created_at TEXT NOT NULL
);

-- Sign-in sessions (owner-accounts.md "Sign in, then pay"): the cookie holds
-- the raw token, this table its SHA-256 hash.
CREATE TABLE IF NOT EXISTS shipsite_sessions (
  id TEXT PRIMARY KEY,
  token_hash TEXT NOT NULL UNIQUE,
  user_sub TEXT NOT NULL,
  user_email TEXT NOT NULL,
  expires_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_shipsite_sessions_user
  ON shipsite_sessions (user_sub);

-- What a caller has bought. One row per grant; subscription rows are updated
-- in place by the webhook (status, period_end) as the provider reports.
CREATE TABLE IF NOT EXISTS shipsite_entitlements (
  id TEXT PRIMARY KEY,
  user_sub TEXT NOT NULL,
  tier TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active',
  provider TEXT,
  provider_customer TEXT,
  provider_subscription TEXT,
  provider_order TEXT,
  period_start TEXT,
  period_end TEXT,
  granted_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_shipsite_entitlements_user
  ON shipsite_entitlements (user_sub, status);

-- Cloud-restoration usage. Monthly tiers count a calendar window keyed by its
-- start; a pass keeps its own window from purchase, so a 80-image pass is 80
-- uses in total, never 80 a calendar month.
CREATE TABLE IF NOT EXISTS shipsite_usage (
  user_sub TEXT NOT NULL,
  window_start TEXT NOT NULL,
  window_kind TEXT NOT NULL DEFAULT 'month',
  used INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (user_sub, window_start)
);

-- Provider event ids already applied, so a webhook replay changes nothing.
CREATE TABLE IF NOT EXISTS shipsite_applied_events (
  provider TEXT NOT NULL,
  event_id TEXT NOT NULL,
  applied_at TEXT NOT NULL,
  PRIMARY KEY (provider, event_id)
);
