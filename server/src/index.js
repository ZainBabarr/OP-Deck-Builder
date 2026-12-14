import "dotenv/config";
import crypto from "node:crypto";
import express from "express";
import cors from "cors";
import { pool, query } from "./db.js";
import { getUsage, hashIp, tryStart, finish } from "./limit.js";
import { getCandidates, generateDeck } from "./deckGenerator.js";

const app = express();
app.set("trust proxy", 1); // so req.ip is the visitor's IP behind Render/Vercel
app.use(express.json({ limit: "10kb" }));
app.use(cors({ origin: (process.env.FRONTEND_ORIGIN || "http://localhost:5173").split(",") }));

const MAX_PROMPT_LENGTH = 300;
const newDeckId = () => crypto.randomBytes(6).toString("base64url"); // 8 chars, e.g. "kX3_a9Qp"

app.get("/api/health", (req, res) => res.json({ ok: true }));

// All leaders, for the picker on the home page.
app.get("/api/leaders", async (req, res, next) => {
  try {
    const { rows } = await query(
      `SELECT code, name, colors, life, power, types, effect, image_url
       FROM cards WHERE card_type = 'LEADER' ORDER BY code`
    );
    res.json(rows);
  } catch (err) { next(err); }
});

// How many generations this visitor has left today.
app.get("/api/usage", async (req, res, next) => {
  try {
    res.json(await getUsage(hashIp(req.ip)));
  } catch (err) { next(err); }
});

// Generate a deck: check limit -> retrieve cards -> ask Claude -> validate -> save.
app.post("/api/decks", async (req, res, next) => {
  const leaderCode = String(req.body?.leaderCode || "").trim();
  const prompt = String(req.body?.prompt || "").trim();
  if (!leaderCode) return res.status(400).json({ error: "Pick a leader first." });
  if (!prompt) return res.status(400).json({ error: "Describe the play style you want." });
  if (prompt.length > MAX_PROMPT_LENGTH)
    return res.status(400).json({ error: `Keep the prompt under ${MAX_PROMPT_LENGTH} characters.` });

  const ipHash = hashIp(req.ip);
  if (!tryStart(ipHash))
    return res.status(429).json({ error: "You already have a deck generating. Wait for it to finish." });

  try {
    const usage = await getUsage(ipHash);
    if (usage.remaining <= 0)
      return res.status(429).json({ error: "You've used all your decks for today. Come back tomorrow!", ...usage });

    const { rows } = await query(`SELECT * FROM cards WHERE code = $1 AND card_type = 'LEADER'`, [leaderCode]);
    const leader = rows[0];
    if (!leader) return res.status(404).json({ error: "That leader doesn't exist." });

    const candidates = await getCandidates(leader);
    const deck = await generateDeck({ leader, candidates, prompt });

    // Save the deck and its cards together (all or nothing).
    const id = newDeckId();
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      await client.query(
        `INSERT INTO decks (id, leader_code, prompt, summary, ip_hash) VALUES ($1, $2, $3, $4, $5)`,
        [id, leader.code, prompt, deck.strategy_summary, ipHash]
      );
      for (const c of deck.cards) {
        await client.query(
          `INSERT INTO deck_cards (deck_id, card_code, count, reason) VALUES ($1, $2, $3, $4)`,
          [id, c.code, c.count, c.reason]
        );
      }
      await client.query("COMMIT");
    } catch (err) {
      await client.query("ROLLBACK");
      throw err;
    } finally {
      client.release();
    }

    res.status(201).json({ id, remaining: usage.remaining - 1, limit: usage.limit });
  } catch (err) {
    next(err);
  } finally {
    finish(ipHash);
  }
});

// Fetch a saved deck by its share id.
app.get("/api/decks/:id", async (req, res, next) => {
  try {
    const { rows: decks } = await query(
      `SELECT d.id, d.prompt, d.summary, d.created_at,
              json_build_object('code', l.code, 'name', l.name, 'colors', l.colors, 'life', l.life,
                                'power', l.power, 'effect', l.effect, 'image_url', l.image_url) AS leader
       FROM decks d JOIN cards l ON l.code = d.leader_code
       WHERE d.id = $1`,
      [req.params.id]
    );
    if (!decks[0]) return res.status(404).json({ error: "Deck not found." });

    const { rows: cards } = await query(
      `SELECT c.code, c.name, c.card_type, c.cost, c.power, c.counter, c.colors, c.image_url,
              dc.count, dc.reason
       FROM deck_cards dc JOIN cards c ON c.code = dc.card_code
       WHERE dc.deck_id = $1
       ORDER BY c.cost NULLS LAST, c.code`,
      [req.params.id]
    );
    res.json({ ...decks[0], cards });
  } catch (err) { next(err); }
});

// Card images: Bandai blocks their images on other sites, so the server
// fetches each image itself and passes it to the browser.
app.get("/api/card-image/:code", async (req, res, next) => {
  try {
    const { rows } = await query(`SELECT image_url FROM cards WHERE code = $1`, [req.params.code]);
    if (!rows[0]?.image_url) return res.status(404).end();
    const upstream = await fetch(rows[0].image_url, {
      headers: {
        Referer: "https://en.onepiece-cardgame.com/cardlist/",
        "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36",
      },
    });
    if (!upstream.ok) return res.status(502).end();
    res.set("Content-Type", upstream.headers.get("content-type") || "image/png");
    res.set("Cache-Control", "public, max-age=604800"); // browsers keep it for a week
    res.send(Buffer.from(await upstream.arrayBuffer()));
  } catch (err) { next(err); }
});

// One place that turns errors into friendly JSON.
app.use((err, req, res, next) => {
  console.error(err);
  const msg = String(err?.message || "");
  if (err?.status === 400 && /credit/i.test(msg))
    return res.status(503).json({ error: "Deck generation is paused right now (AI credits ran out)." });
  if (/legal deck/.test(msg))
    return res.status(502).json({ error: "The AI couldn't build a legal deck. Try rewording your prompt." });
  res.status(500).json({ error: "Something went wrong. Please try again." });
});

const port = Number(process.env.PORT || 3001);
app.listen(port, () => console.log(`API running on http://localhost:${port}`));
