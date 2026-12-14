# Grand Line Decks: AI One Piece TCG Deck Builder

Pick a leader, describe how you want to play ("aggressive Straw Hat rush"), and the app builds a legal
50-card deck with a reason for every card. Each deck gets a random share link (`/deck/kX3_a9Qp`).

**Stack:** React (Vite) · Node + Express · PostgreSQL · Claude Haiku 5.5 · Python scraper

```
optcg-deck-ai/
├── db/schema.sql          # cards, decks, deck_cards tables
├── scraper/               # pulls the official card list into Postgres
├── server/                # Express API + deck generation
│   ├── src/index.js         routes
│   ├── src/deckGenerator.js retrieve → generate → validate/repair
│   ├── src/deckRules.js     official deck rules, checked in code
│   ├── src/limit.js         10 decks per visitor per day
│   └── test/                unit tests (no DB or API key needed)
└── client/                # React app (home page + deck page)
```

## How deck generation works

1. **Retrieve.** The server loads every card that shares a colour with the leader, ranks cards that share
   the leader's types (e.g. {Straw Hat Crew}) first, and keeps the top 350.
2. **Generate.** Claude gets the leader, the rules, and that card list. It has to answer by calling a
   `submit_deck` tool, so the reply is structured JSON (`code`, `count`, `reason`) rather than free text.
3. **Validate.** Plain code checks the rules: exactly 50 cards, at most 4 copies, only cards from the list.
4. **Repair.** If the deck breaks a rule, the errors are sent back to Claude as a tool result and it tries
   again (up to 3 attempts in total).
5. **Save.** The deck and its cards are written in one transaction under a random 8-character id.

The AI can only pick cards that exist in the database, and the code enforces the rules, so it can't hand you a
made-up card or an illegal deck.

## Cost controls

- **Anthropic:** load $5 of prepaid credit with auto-reload **off**. One deck costs about $0.0035, so that's
  roughly 1,400 decks. When the credit runs out, the app shows "Deck generation is paused."
- **Per visitor:** 10 decks per IP address per 24 hours, enforced on the server. IPs are stored only as
  salted hashes. The counter on the site displays the number the server returns.

## Run it locally

You need Node 20+, Python 3.10+, and a Postgres database (a free Supabase project works, or Postgres installed
locally).

```bash
# 1. Database
psql "$DATABASE_URL" -f db/schema.sql

# 2. Cards (re-run whenever a new set releases; it's an upsert, so it's safe to repeat)
cd scraper
pip install -r requirements.txt
DATABASE_URL="postgresql://..." python scrape_cards.py
#   one set only:   python scrape_cards.py --series 569101
#   save to a file: python scrape_cards.py --json cards.json

# 3. API
cd ../server
cp .env.example .env        # fill in DATABASE_URL and ANTHROPIC_API_KEY
npm install
npm test                    # unit tests
npm run dev                 # http://localhost:3001

# 4. Frontend (in another terminal)
cd ../client
npm install
npm run dev                 # http://localhost:5173 (forwards /api to the server)
```

> **Scraper note:** this was written against the structure of Bandai's card list page (`dl.modalCol` blocks with
> `<h3>` labels). If the scraper finds 0 cards, Bandai has probably changed their HTML. Open a card list page,
> inspect one card, and update the selectors in `parse_card()`. Nothing else in the project needs to change.

## Deploy (free tiers)

| Part | Where | Notes |
|---|---|---|
| Database | Supabase | Run `db/schema.sql` in the SQL editor; copy the connection string. |
| API | Render (Web Service) | Root dir `server`, start `npm start`, add the `.env` values as environment variables. Set `FRONTEND_ORIGIN` to your Vercel URL. |
| Frontend | Vercel | Root dir `client`, framework Vite, set `VITE_API_URL` to your Render URL. `vercel.json` makes `/deck/:id` links work on refresh. |
| Card sync | Your laptop, or a GitHub Actions cron | Run the scraper when a new set drops. |

Render's free services sleep when idle, so the first request after a while takes a few seconds.

## API

| Method | Route | What it does |
|---|---|---|
| GET | `/api/leaders` | All leader cards |
| GET | `/api/usage` | `{ used, limit, remaining }` for this visitor |
| POST | `/api/decks` | `{ leaderCode, prompt }` → `{ id, remaining }` |
| GET | `/api/decks/:id` | Saved deck with its leader and cards |

## Ideas for later

- Accounts (Supabase Auth) so decks follow you across devices; attach existing deck ids to the user.
- "Only use cards I own" mode backed by a collection table.
- Ban list table, filtered out in `getCandidates()`.
- Tweak a deck with a follow-up prompt ("more blockers").
