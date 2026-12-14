import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { cardImage, getDeck } from "../api.js";
import { saveMyDeck } from "../myDecks.js";
import ColorDots from "../components/ColorDots.jsx";

const TYPE_LABELS = { CHARACTER: "Characters", EVENT: "Events", STAGE: "Stages" };

export default function DeckPage() {
  const { id } = useParams();
  const [deck, setDeck] = useState(null);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState("");
  const [view, setView] = useState("cards"); // "cards" | "list"
  const [selected, setSelected] = useState(null); // card shown in the popup

  useEffect(() => {
    getDeck(id)
      .then((d) => {
        setDeck(d);
        // Opening a shared link also adds it to "My Decks".
        saveMyDeck({ id: d.id, leaderName: d.leader.name, prompt: d.prompt, createdAt: d.created_at });
      })
      .catch((err) => setError(err.message));
  }, [id]);

  // Close the popup with Escape
  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && setSelected(null);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  if (error) return <p className="error center">{error} <Link to="/">Build a new deck</Link></p>;
  if (!deck) return <p className="muted center">Loading deck…</p>;

  const total = deck.cards.reduce((sum, c) => sum + c.count, 0);
  const countOf = (type) => deck.cards.filter((c) => c.card_type === type).reduce((s, c) => s + c.count, 0);
  const avgCost = (deck.cards.reduce((s, c) => s + (c.cost || 0) * c.count, 0) / total).toFixed(1);
  const counterTotal = deck.cards.reduce((s, c) => s + (c.counter || 0) * c.count, 0);

  // Group cards by cost: { 1: [...], 2: [...] }
  const byCost = {};
  for (const c of deck.cards) (byCost[c.cost ?? 0] ||= []).push(c);
  const costs = Object.keys(byCost).map(Number).sort((a, b) => a - b);
  const maxCost = Math.max(...costs, 0);
  const curve = costs.reduce((m, k) => ({ ...m, [k]: byCost[k].reduce((s, c) => s + c.count, 0) }), {});
  const tallest = Math.max(...Object.values(curve), 1);

  async function copy(text, label) {
    await navigator.clipboard.writeText(text);
    setCopied(label);
    setTimeout(() => setCopied(""), 2000);
  }

  // Common import format for online simulators: "1xOP01-001" per line, leader first.
  const decklistText = [`1x${deck.leader.code}`, ...deck.cards.map((c) => `${c.count}x${c.code}`)].join("\n");

  return (
    <>
      {/* ---------- Header ---------- */}
      <section className="deck-hero center-col">
        
        <div className="leader-feature">
          {deck.leader.image_url
            ? <img src={cardImage(deck.leader.code)} alt={deck.leader.name} />
            : <div className="card-fallback big">{deck.leader.name}</div>}
        </div>
        <h1 className="headline small">
          {deck.leader.name} <ColorDots colors={deck.leader.colors} />
        </h1>
        <p className="mono muted">{deck.leader.code} · {total} cards</p>
        <p className="prompt-quote">“{deck.prompt}”</p>
        <p className="lede">{deck.summary}</p>

        <div className="action-pill">
          <button onClick={() => copy(window.location.href, "link")}>{copied === "link" ? "Copied ✓" : "Share link"}</button>
          <button onClick={() => copy(decklistText, "list")}>{copied === "list" ? "Copied ✓" : "Copy decklist"}</button>
          <Link to="/#build" className="dark">Build another →</Link>
        </div>
      </section>

      {/* ---------- Stats ---------- */}
      <section className="stats center-col">
        <div className="stat-grid">
          <Stat label="Characters" value={countOf("CHARACTER")} />
          <Stat label="Events" value={countOf("EVENT")} />
          <Stat label="Stages" value={countOf("STAGE")} />
          <Stat label="Avg cost" value={avgCost} />
          <Stat label="Counter" value={`+${(counterTotal / 1000).toFixed(0)}k`} />
        </div>

        <div className="glass curve-card">
          <p className="eyebrow">Cost curve</p>
          <div className="curve">
            {Array.from({ length: maxCost + 1 }, (_, cost) => (
              <div key={cost} className="curve-col">
                <span className="curve-count">{curve[cost] || ""}</span>
                <div className="curve-bar" style={{ height: `${((curve[cost] || 0) / tallest) * 100}%` }} />
                <span className="curve-label mono">{cost}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ---------- Cards ---------- */}
      <section className="center-col wide">
        <div className="view-toggle">
          <button className={view === "cards" ? "active" : ""} onClick={() => setView("cards")}>Cards</button>
          <button className={view === "list" ? "active" : ""} onClick={() => setView("list")}>List</button>
        </div>
        <p className="muted small center">Tap a card to see its effect and why it's in the deck.</p>

        {view === "cards" ? (
          costs.map((cost) => (
            <div key={cost} className="cost-group">
              <div className="cost-heading">
                <span className="cost-badge">{cost}</span>
                <span>Cost {cost}</span>
                <span className="muted mono">{curve[cost]} cards</span>
              </div>
              <div className="card-grid">
                {byCost[cost].map((c) => (
                  <button key={c.code} className="card-tile" onClick={() => setSelected(c)}>
                    {c.image_url
                      ? <img src={cardImage(c.code)} alt={c.name} loading="lazy" />
                      : <div className="card-fallback">{c.name}</div>}
                    <span className="copies">×{c.count}</span>
                    <span className="card-tile-name">{c.name}</span>
                  </button>
                ))}
              </div>
            </div>
          ))
        ) : (
          Object.keys(TYPE_LABELS).map((type) => {
            const cards = deck.cards.filter((c) => c.card_type === type);
            if (!cards.length) return null;
            return (
              <div key={type} className="glass list-group">
                <p className="eyebrow">{TYPE_LABELS[type]} · {countOf(type)}</p>
                {cards.map((c) => (
                  <button key={c.code} className="list-row" onClick={() => setSelected(c)}>
                    <span className="copies inline">×{c.count}</span>
                    {c.image_url ? <img src={cardImage(c.code)} alt="" loading="lazy" /> : <div className="card-fallback tiny" />}
                    <span className="list-name">
                      <strong>{c.name}</strong>
                      <span className="muted mono small">{c.code} · cost {c.cost ?? "-"}{c.power != null ? ` · ${c.power}` : ""}{c.counter ? ` · +${c.counter}` : ""}</span>
                    </span>
                    <span className="muted small list-reason">{c.reason}</span>
                  </button>
                ))}
              </div>
            );
          })
        )}
      </section>

      {/* ---------- Card popup ---------- */}
      {selected && (
        <div className="modal-backdrop" onClick={() => setSelected(null)}>
          <div className="modal glass" onClick={(e) => e.stopPropagation()}>
            <button className="modal-close" onClick={() => setSelected(null)} aria-label="Close">×</button>
            {selected.image_url
              ? <img src={cardImage(selected.code)} alt={selected.name} />
              : <div className="card-fallback big">{selected.name}</div>}
            <div className="modal-body">
              <p className="eyebrow">{selected.card_type} · ×{selected.count} in deck</p>
              <h2>{selected.name} <ColorDots colors={selected.colors} /></h2>
              <p className="mono muted small">
                {selected.code} · cost {selected.cost ?? "-"}
                {selected.power != null ? ` · ${selected.power} power` : ""}
                {selected.counter ? ` · +${selected.counter} counter` : ""}
              </p>
              {selected.types?.length > 0 && <p className="muted small">{`{${selected.types.join(" / ")}}`}</p>}
              {selected.effect && <p className="effect">{selected.effect}</p>}
              {selected.trigger_text && <p className="effect"><strong>[Trigger]</strong> {selected.trigger_text}</p>}
              <div className="why">
                <p className="eyebrow accent">Why it's in the deck</p>
                <p>{selected.reason}</p>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

function Stat({ label, value }) {
  return (
    <div className="glass stat">
      <span className="stat-value">{value}</span>
      <span className="stat-label">{label}</span>
    </div>
  );
}
