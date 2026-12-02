-- Migration: subscriber profile and saved shows
-- Purpose: optional first/last name and the shows a subscriber saved, kept
--   with their email address only after they ticked the consent box on
--   /my-shows (functions/api/subscribe.js). Unconfirmed requests and orphaned
--   rows are swept after 30 days; /api/my-data erases everything for an address.
-- The same SQL runs idempotently from functions/_subscriber.js on first use.

CREATE TABLE IF NOT EXISTS subscriber_profiles (
  email TEXT PRIMARY KEY,
  first_name TEXT,
  last_name TEXT,
  shows_consent_text TEXT,
  shows_consent_at TEXT,
  source_path TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS subscriber_saved_shows (
  email TEXT NOT NULL,
  event_id TEXT NOT NULL,
  artist_slug TEXT NOT NULL,
  saved_at TEXT NOT NULL,
  PRIMARY KEY (email, event_id)
);
