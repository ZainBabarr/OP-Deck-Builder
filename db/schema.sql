-- One Piece TCG AI Deck Builder — database schema (PostgreSQL)
-- Run once:  psql "$DATABASE_URL" -f db/schema.sql

-- Every card from Bandai's official card list (base printings only;
-- parallels / alt arts share the same code and play identically).
CREATE TABLE IF NOT EXISTS cards (
  code         TEXT PRIMARY KEY,              -- e.g. OP01-016
  name         TEXT NOT NULL,
  card_type    TEXT NOT NULL,                 -- LEADER | CHARACTER | EVENT | STAGE
  rarity       TEXT,
  colors       TEXT[] NOT NULL,               -- e.g. {Red} or {Red,Green}
  cost         INT,                           -- null for leaders
  life         INT,                           -- leaders only
  power        INT,
  counter      INT,
  attribute    TEXT,                          -- Slash, Strike, ...
  types        TEXT[] NOT NULL DEFAULT '{}',  -- e.g. {Straw Hat Crew,Supernovas}
  effect       TEXT,
  trigger_text TEXT,
  set_name     TEXT,
  image_url    TEXT,
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS cards_colors_idx ON cards USING GIN (colors);
CREATE INDEX IF NOT EXISTS cards_type_idx   ON cards (card_type);

-- A generated deck. The id is a short random string used in share links (/deck/:id).
CREATE TABLE IF NOT EXISTS decks (
  id          TEXT PRIMARY KEY,
  leader_code TEXT NOT NULL REFERENCES cards(code),
  prompt      TEXT NOT NULL,
  summary     TEXT,
  ip_hash     TEXT NOT NULL,                  -- hashed IP, used for the daily limit
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS decks_ip_time_idx ON decks (ip_hash, created_at);

-- The 50 cards in a deck (one row per distinct card).
CREATE TABLE IF NOT EXISTS deck_cards (
  deck_id   TEXT NOT NULL REFERENCES decks(id) ON DELETE CASCADE,
  card_code TEXT NOT NULL REFERENCES cards(code),
  count     INT  NOT NULL CHECK (count BETWEEN 1 AND 4),
  reason    TEXT,
  PRIMARY KEY (deck_id, card_code)
);
