// The official deck rules, checked in plain code (never trusted to the AI):
//  - exactly 50 cards (the leader is separate)
//  - at most 4 copies of any card number
//  - every card shares at least one colour with the leader
//    (guaranteed here because the AI may only pick from the candidate list,
//     which is already filtered by colour)
export const DECK_SIZE = 50;
export const MAX_COPIES = 4;

export function validateDeck(cards, legalCodes) {
  const errors = [];
  const seen = new Set();
  let total = 0;

  if (!Array.isArray(cards)) return ["`cards` must be an array."];

  for (const { code, count } of cards) {
    if (!legalCodes.has(code)) errors.push(`${code} is not in the list of legal cards for this leader.`);
    if (seen.has(code)) errors.push(`${code} appears more than once; combine it into one entry.`);
    if (!Number.isInteger(count) || count < 1 || count > MAX_COPIES)
      errors.push(`${code} has count ${count}; it must be a whole number from 1 to ${MAX_COPIES}.`);
    seen.add(code);
    total += Number.isInteger(count) ? count : 0;
  }

  if (total !== DECK_SIZE) errors.push(`The deck has ${total} cards; it must have exactly ${DECK_SIZE}.`);
  return errors;
}

// Safety net: repairs a nearly-legal deck in code instead of giving up.
//  - drops cards that aren't in the legal list, merges duplicates, clamps counts to 1-4
//  - too many cards: trims copies from the end of the list (the AI lists key cards first)
//  - too few cards: tops up existing picks to 4 copies, then adds the best-ranked unused cards
export function autoFixDeck(cards, candidates) {
  const legal = new Set(candidates.map((c) => c.code));
  const counts = new Map();
  const reasons = new Map();

  for (const c of Array.isArray(cards) ? cards : []) {
    if (!legal.has(c.code)) continue;
    const n = Math.max(1, Math.min(MAX_COPIES, Math.round(Number(c.count) || 1)));
    counts.set(c.code, Math.min(MAX_COPIES, (counts.get(c.code) || 0) + n));
    if (!reasons.has(c.code)) reasons.set(c.code, c.reason || "");
  }

  let total = [...counts.values()].reduce((a, b) => a + b, 0);
  const order = [...counts.keys()];

  for (let i = order.length - 1; total > DECK_SIZE && i >= 0; ) {
    const code = order[i];
    counts.set(code, counts.get(code) - 1);
    total--;
    if (counts.get(code) === 0) { counts.delete(code); i--; }
  }

  for (const code of order) {
    while (total < DECK_SIZE && counts.has(code) && counts.get(code) < MAX_COPIES) {
      counts.set(code, counts.get(code) + 1);
      total++;
    }
  }

  for (const { code } of candidates) {
    if (total >= DECK_SIZE) break;
    if (counts.has(code)) continue;
    const n = Math.min(MAX_COPIES, DECK_SIZE - total);
    counts.set(code, n);
    reasons.set(code, "Added automatically to complete the 50-card deck.");
    total += n;
  }

  return [...counts].map(([code, count]) => ({ code, count, reason: reasons.get(code) || "" }));
}
