import crypto from "node:crypto";
import { query } from "./db.js";

export const DAILY_LIMIT = Number(process.env.DAILY_DECK_LIMIT || 10);

// We never store raw IPs, only a salted hash, which is enough to count requests.
export function hashIp(ip) {
  return crypto
    .createHash("sha256")
    .update(`${ip}:${process.env.IP_SALT || ""}`)
    .digest("hex");
}

// How many decks this visitor generated in the last 24 hours.
// The decks table doubles as the usage log, so the limit survives server restarts.
export async function getUsage(ipHash) {
  const { rows } = await query(
    `SELECT count(*)::int AS used FROM decks
     WHERE ip_hash = $1 AND created_at > now() - interval '24 hours'`,
    [ipHash]
  );
  const used = rows[0].used;
  return { used, limit: DAILY_LIMIT, remaining: Math.max(0, DAILY_LIMIT - used) };
}

// Stops one visitor from firing many requests at once to get around the limit.
const inFlight = new Set();
export const tryStart = (ipHash) => (inFlight.has(ipHash) ? false : (inFlight.add(ipHash), true));
export const finish = (ipHash) => inFlight.delete(ipHash);
