import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { cardImage, getDeck } from "../api.js";
import { saveMyDeck } from "../myDecks.js";
import Layout, { MenuBlock } from "../components/Layout.jsx";

export default function DeckPage() {
  const { id } = useParams();
  const [deck, setDeck] = useState(null);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState("");
  const [selected, setSelected] = useState(null); // card shown in the popup

  useEffect(() => {
    getDeck(id)
      .then((d) => {
        setDeck(d);
        // Opening a shared link also adds it to "My decks".
        saveMyDeck({ id: d.id, leaderName: d.leader.name, prompt: d.prompt, createdAt: d.created_at });
      })
      .catch((err) => setError(err.message));
  }, [id]);

  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && setSelected(null);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  if (error || !deck) {
    return (
      <Layout menu={<Link to="/" className="btn">New deck</Link>}>
        <p className="empty">{error || "Loading deck…"}</p>
      </Layout>
    );
  }

  const total = deck.cards.reduce((s, c) => s + c.count, 0);
  const countOf = (type) => deck.cards.filter((c) => c.card_type === type).reduce((s, c) => s + c.count, 0);
  const avgCost = (deck.cards.reduce((s, c) => s + (c.cost || 0) * c.count, 0) / total).toFixed(1);

  // Group cards by cost: { 1: [...], 2: [...] }
  const byCost = {};
  for (const c of deck.cards) (byCost[c.cost ?? 0] ||= []).push(c);
  const costs = Object.keys(byCost).map(Number).sort((a, b) => a - b);
  const curve = Object.fromEntries(costs.map((k) => [k, byCost[k].reduce((s, c) => s + c.count, 0)]));
  const maxCost = Math.max(...costs, 0);
  const tallest = Math.max(...Object.values(curve), 1);

  async function copy(text, label) {
    await navigator.clipboard.writeText(text);
    setCopied(label);
    setTimeout(() => setCopied(""), 2000);
  }
  // Common import format for online simulators: "1xOP01-001" per line, leader first.
  const listText = [`1x${deck.leader.code}`, ...deck.cards.map((c) => `${c.count}x${c.code}`)].join("\n");

  const menu = (
    <>
      <MenuBlock>
        {deck.leader.image_url && <img className="menu-leader" src={cardImage(deck.leader.code)} alt={deck.leader.name} />}
        <h2 className="menu-name">{deck.leader.name}</h2>
        <p className="muted small">{deck.leader.colors.join(" / ")} · {deck.leader.code} · {total} cards</p>
      </MenuBlock>

      <MenuBlock title="Stats">
        <dl className="stats">
          <div><dt>Characters</dt><dd>{countOf("CHARACTER")}</dd></div>
          <div><dt>Events</dt><dd>{countOf("EVENT")}</dd></div>
          <div><dt>Stages</dt><dd>{countOf("STAGE")}</dd></div>
          <div><dt>Avg cost</dt><dd>{avgCost}</dd></div>
        </dl>
      </MenuBlock>

      <MenuBlock title="Cost curve">
        <div className="curve">
          {Array.from({ length: maxCost + 1 }, (_, cost) => (
            <div key={cost} className="curve-col">
              <span className="curve-num">{curve[cost] || ""}</span>
              <div className="curve-bar" style={{ height: `${((curve[cost] || 0) / tallest) * 100}%` }} />
              <span className="curve-cost">{cost}</span>
            </div>
          ))}
        </div>
      </MenuBlock>

      <MenuBlock>
        <div className="menu-actions">
          <button className="btn" onClick={() => copy(window.location.href, "link")}>{copied === "link" ? "Copied!" : "Share"}</button>
          <button className="btn" onClick={() => copy(listText, "list")}>{copied === "list" ? "Copied!" : "Copy list"}</button>
          <Link className="btn primary" to="/">New deck</Link>
        </div>
      </MenuBlock>
    </>
  );

  return (
    <Layout menu={menu}>
      <div className="deck-intro">
        <p className="prompt">“{deck.prompt}”</p>
        <p className="summary">{deck.summary}</p>
      </div>

      {costs.map((cost) => (
        <section key={cost} className="cost-group">
          <h3 className="cost-title">
            <span className="cost-badge">{cost}</span> Cost {cost}
            <span className="muted small">{curve[cost]} cards</span>
          </h3>
          <div className="card-grid">
            {byCost[cost].map((c) => (
              <button key={c.code} className="card" onClick={() => setSelected(c)}>
                {c.image_url ? <img src={cardImage(c.code)} alt={c.name} loading="lazy" /> : <div className="card-blank">{c.name}</div>}
                <span className="copies">×{c.count}</span>
                <span className="card-name">{c.name}</span>
              </button>
            ))}
          </div>
        </section>
      ))}

      {selected && (
        <div className="backdrop" onClick={() => setSelected(null)}>
          <div className="popup" onClick={(e) => e.stopPropagation()}>
            <button className="popup-close" onClick={() => setSelected(null)} aria-label="Close">×</button>
            {selected.image_url && <img src={cardImage(selected.code)} alt={selected.name} />}
            <div className="popup-body">
              <h2>{selected.name}</h2>
              <p className="muted small">
                {selected.code} · cost {selected.cost ?? "–"}
                {selected.power != null ? ` · ${selected.power} power` : ""}
                {selected.counter ? ` · +${selected.counter} counter` : ""}
              </p>
              {selected.effect && <p className="effect">{selected.effect}</p>}
              <p className="menu-title">Why it's here</p>
              <p>{selected.reason}</p>
              <p className="muted small">{selected.count} in deck</p>
            </div>
          </div>
        </div>
      )}
    </Layout>
  );
}
