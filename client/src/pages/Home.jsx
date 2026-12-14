import { useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { cardImage, createDeck, getLeaders, getUsage } from "../api.js";
import { saveMyDeck } from "../myDecks.js";
import ColorDots from "../components/ColorDots.jsx";

const COLORS = ["Red", "Green", "Blue", "Purple", "Black", "Yellow"];
const EXAMPLES = [
  "Aggressive rush that pressures early",
  "Control with removal and blockers",
  "Budget build, mostly commons",
];

export default function Home() {
  const navigate = useNavigate();
  const location = useLocation();
  const buildRef = useRef(null);
  const promptRef = useRef(null);

  const [leaders, setLeaders] = useState([]);
  const [search, setSearch] = useState("");
  const [color, setColor] = useState("");
  const [leader, setLeader] = useState(null);
  const [prompt, setPrompt] = useState("");
  const [usage, setUsage] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    getLeaders().then(setLeaders).catch(() => setError("Couldn't load leaders. Is the API running?"));
    getUsage().then(setUsage).catch(() => {});
  }, []);

  // "New deck" in the nav links to /#build
  useEffect(() => {
    if (location.hash === "#build") buildRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [location]);

  // Newest sets first, then filter by search text and colour.
  const filtered = useMemo(() => {
    const q = search.toLowerCase().trim();
    return [...leaders]
      .sort((a, b) => b.code.localeCompare(a.code))
      .filter((l) => !color || l.colors.includes(color))
      .filter((l) => !q || l.name.toLowerCase().includes(q) || l.code.toLowerCase().includes(q));
  }, [leaders, search, color]);

  function pickLeader(l) {
    setLeader(l);
    setTimeout(() => promptRef.current?.focus({ preventScroll: true }), 0);
  }

  async function handleGenerate(e) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const result = await createDeck(leader.code, prompt);
      setUsage((u) => ({ ...u, remaining: result.remaining }));
      saveMyDeck({ id: result.id, leaderName: leader.name, prompt, createdAt: new Date().toISOString() });
      navigate(`/deck/${result.id}`);
    } catch (err) {
      setError(err.message);
      if (err.data?.remaining !== undefined) setUsage(err.data);
    } finally {
      setLoading(false);
    }
  }

  const outOfDecks = usage && usage.remaining <= 0;

  return (
    <>
      {/* ---------- Hero ---------- */}
      <section className="hero center-col">
        
        <h1 className="headline">
          Build a tournament-legal deck from one sentence.
        </h1>
        <p className="lede">
          Pick a leader, describe how you want to play, and get a legal 50-card deck with a reason for every card.
        </p>
        <button className="btn primary big" onClick={() => buildRef.current?.scrollIntoView({ behavior: "smooth" })}>
          Start building →
        </button>
      </section>

      {/* ---------- Step 1: leader ---------- */}
      <section ref={buildRef} id="build" className="center-col step">
        <p className="step-label"><span>01</span> Choose your leader</p>

        <div className="toolbar">
          <input
            className="search"
            placeholder="Search leaders (e.g. Luffy, OP05)"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <div className="color-filter">
            <button type="button" className={`pill ${!color ? "active" : ""}`} onClick={() => setColor("")}>All</button>
            {COLORS.map((c) => (
              <button key={c} type="button" className={`pill ${color === c ? "active" : ""}`} onClick={() => setColor(color === c ? "" : c)}>
                <ColorDots colors={[c]} /> {c}
              </button>
            ))}
          </div>
        </div>

        <div className="glass leader-shelf">
          <div className="leader-grid">
            {filtered.map((l) => (
              <button
                key={l.code}
                type="button"
                className={`leader-tile ${leader?.code === l.code ? "selected" : ""}`}
                onClick={() => pickLeader(l)}
                title={l.effect || l.name}
              >
                {l.image_url ? (
                  <img src={cardImage(l.code)} alt={l.name} loading="lazy" />
                ) : (
                  <div className="card-fallback">{l.name}</div>
                )}
                <span className="leader-name">{l.name}</span>
                <span className="leader-meta"><ColorDots colors={l.colors} /> <span className="mono">{l.code}</span></span>
              </button>
            ))}
            {leaders.length > 0 && filtered.length === 0 && <p className="muted center span-all">No leaders match.</p>}
          </div>
          <p className="shelf-count muted mono">{filtered.length} leaders</p>
        </div>
      </section>

      {/* ---------- Step 2: prompt ---------- */}
      <section className="center-col step">
        <p className="step-label"><span>02</span> Describe your play style</p>

        <form className="glass composer" onSubmit={handleGenerate}>
          <div className="composer-leader">
            {leader ? (
              <>
                {leader.image_url ? <img src={cardImage(leader.code)} alt={leader.name} /> : <div className="card-fallback" />}
                <div>
                  <p className="eyebrow">Leader</p>
                  <strong>{leader.name}</strong>
                  <p className="muted mono small">{leader.code}</p>
                </div>
              </>
            ) : (
              <p className="muted">Pick a leader above ↑</p>
            )}
          </div>

          <textarea
            ref={promptRef}
            rows={3}
            maxLength={300}
            placeholder="e.g. Aggressive deck that swarms the board with cheap Straw Hats"
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
          />

          <div className="examples">
            {EXAMPLES.map((ex) => (
              <button key={ex} type="button" className="pill" onClick={() => setPrompt(ex)}>{ex}</button>
            ))}
          </div>

          <div className="composer-footer">
            {usage && (
              <span className={`usage mono ${outOfDecks ? "empty" : ""}`}>
                {usage.remaining}/{usage.limit} decks left today
              </span>
            )}
            <button className="btn primary" disabled={!leader || !prompt.trim() || loading || outOfDecks}>
              {loading ? "Charting a course…" : "Generate deck →"}
            </button>
          </div>
          {loading && <p className="muted small center">Claude is reading every legal card. This takes 10–30 seconds.</p>}
          {error && <p className="error">{error}</p>}
        </form>
      </section>
    </>
  );
}
