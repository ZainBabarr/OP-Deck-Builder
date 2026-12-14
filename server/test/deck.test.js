// Run with: npm test   (no database or API key needed)
import { test } from "node:test";
import assert from "node:assert/strict";
import { validateDeck, autoFixDeck } from "../src/deckRules.js";
import { generateDeck, rankCandidates } from "../src/deckGenerator.js";

const leader = { code: "OP01-001", name: "Roronoa Zoro", colors: ["Red"], life: 5, power: 5000, types: ["Straw Hat Crew"], effect: "" };
const candidates = Array.from({ length: 20 }, (_, i) => ({
  code: `OP01-${String(i + 10).padStart(3, "0")}`, name: `Card ${i}`, card_type: "CHARACTER",
  cost: (i % 7) + 1, power: 3000, counter: 1000, colors: ["Red"], types: [], effect: "",
}));
const legal = new Set(candidates.map((c) => c.code));
const deckOf = (n) => candidates.slice(0, n).map((c) => ({ code: c.code, count: 4, reason: "test" }));
// 12 cards x 4 copies + 1 x 2 copies = 50
const validDeck = [...deckOf(12), { code: candidates[12].code, count: 2, reason: "test" }];

test("accepts a legal 50-card deck", () => {
  assert.deepEqual(validateDeck(validDeck, legal), []);
});

test("rejects wrong size, too many copies, and unknown cards", () => {
  const errors = validateDeck([{ code: "FAKE-001", count: 5 }, ...deckOf(3)], legal);
  assert.ok(errors.some((e) => e.includes("FAKE-001 is not in the list")));
  assert.ok(errors.some((e) => e.includes("count 5")));
  assert.ok(errors.some((e) => e.includes("exactly 50")));
});

test("rejects duplicate entries", () => {
  const errors = validateDeck([...validDeck, validDeck[0]], legal);
  assert.ok(errors.some((e) => e.includes("more than once")));
});

test("sends rule errors back to the model and accepts the fixed deck", async () => {
  const calls = [];
  const fakeModel = async ({ messages }) => {
    calls.push(structuredClone(messages));
    // first try: 48 cards plus a made-up card, so it needs a real repair round
    const cards = calls.length === 1 ? [...deckOf(12), { code: "FAKE-001", count: 2, reason: "x" }] : validDeck;
    return { content: [{ type: "tool_use", id: `t${calls.length}`, name: "submit_deck", input: { strategy_summary: "Go wide.", cards } }] };
  };
  const deck = await generateDeck({ leader, candidates, prompt: "aggro", callModel: fakeModel });
  assert.equal(deck.attempts, 2);
  const feedback = calls[1].at(-1).content[0];
  assert.equal(feedback.type, "tool_result");
  assert.match(feedback.content, /FAKE-001/);
});

test("auto-fixes the deck in code if the AI keeps breaking the rules", async () => {
  const badModel = async () => ({ content: [{ type: "tool_use", id: "x", name: "submit_deck", input: { strategy_summary: "", cards: deckOf(2) } }] });
  const deck = await generateDeck({ leader, candidates, prompt: "x", callModel: badModel });
  assert.equal(deck.autoFixed, true);
  assert.deepEqual(validateDeck(deck.cards, legal), []);
});

test("fixes a slightly-off total right away without another AI call", async () => {
  let calls = 0;
  const model = async () => (calls++, { content: [{ type: "tool_use", id: "x", name: "submit_deck", input: { strategy_summary: "", cards: [...deckOf(12), { code: candidates[12].code, count: 4, reason: "" }] } }] });
  const deck = await generateDeck({ leader, candidates, prompt: "x", callModel: model }); // 52 cards
  assert.equal(calls, 1);
  assert.equal(deck.cards.reduce((s, c) => s + c.count, 0), 50);
});

test("autoFixDeck drops fake cards, merges duplicates and clamps counts", () => {
  const fixed = autoFixDeck([{ code: "FAKE-1", count: 4 }, { code: candidates[0].code, count: 9 }, { code: candidates[0].code, count: 2 }], candidates);
  assert.ok(!fixed.some((c) => c.code === "FAKE-1"));
  assert.equal(fixed.filter((c) => c.code === candidates[0].code).length, 1);
  assert.deepEqual(validateDeck(fixed, legal), []);
});

test("gives up when there aren't enough legal cards to make 50", async () => {
  const few = candidates.slice(0, 5); // 5 x 4 = 20 cards max
  const badModel = async () => ({ content: [{ type: "tool_use", id: "x", name: "submit_deck", input: { strategy_summary: "", cards: [] } }] });
  await assert.rejects(generateDeck({ leader, candidates: few, prompt: "x", callModel: badModel }), /legal deck/);
});

test("ranks cards sharing the leader's type first", () => {
  const ranked = rankCandidates(leader, [
    { code: "OP09-001", types: ["Navy"] },
    { code: "OP01-050", types: ["Straw Hat Crew"] },
  ]);
  assert.equal(ranked[0].code, "OP01-050");
});
