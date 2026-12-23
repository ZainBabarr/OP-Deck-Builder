import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { cardImage, createDeck, getLeaders, getUsage } from "../api.js";
import { saveMyDeck } from "../myDecks.js";
import Layout, { MenuBlock } from "../components/Layout.jsx";

const COLORS = ["Red", "Green", "Blue", "Purple", "Black", "Yellow"];
const EXAMPLES = ["Fast and aggressive", "Lots of blockers", "Cheap cards only"];

export default function Home() {
  const navigate = useNavigate();
  const [leaders, setLeaders] = useState([]);
  const [search, setSearch] = useState("");
  const [color, setColor] = useState("");
  const [leader, setLeader] = useState(null);
  const [prompt, setPrompt] = useState("");
  const [usage, setUsage] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    getLeaders().then(setLeaders).catch(() => setError("Can't reach the server. Try again in a minute."));
    getUsage().then(setUsage).catch(() => {});
  }, []);

  // Newest sets first, then filter by search and colour.
  const shown = useMemo(() => {
    const q = search.toLowerCase().trim();
    return [...leaders]
      .sort((a, b) => b.code.localeCompare(a.code))
      .filter((l) => !color || l.colors.includes(color))
      .filter((l) => !q || l.name.toLowerCase().includes(q) || l.code.toLowerCase().includes(q));
  }, [leaders, search, color]);

  async function makeDeck(e) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const result = await createDeck(leader.code, prompt);
      saveMyDeck({ id: result.id, leaderName: leader.name, prompt, createdAt: new Date().toISOString() });
      navigate(`/deck/${result.id}`);
    } catch (err) {
      setError(err.message);
      if (err.data?.remaining !== undefined) setUsage(err.data);
    } finally {
      setLoading(false);
    }
  }

  const noneLeft = usage && usage.remaining <= 0;

  const menu = (
    <>
      <MenuBlock title="Find a leader">
        <input className="input" placeholder="Search" value={search} onChange={(e) => setSearch(e.target.value)} />
        <div className="color-list">
          <button className={!color ? "on" : ""} onClick={() => setColor("")}>All colours</button>
          {COLORS.map((c) => (
            <button key={c} className={color === c ? "on" : ""} onClick={() => setColor(color === c ? "" : c)}>
              {c}
            </button>
          ))}
        </div>
      </MenuBlock>

      <MenuBlock title="Your deck">
        <form onSubmit={makeDeck} className="deck-form">
          {leader ? (
            <div className="picked">
              {leader.image_url && <img src={cardImage(leader.code)} alt="" />}
              <div>
                <strong>{leader.name}</strong>
                <span className="muted small">{leader.code}</span>
              </div>
            </div>
          ) : (
            <p className="muted small">Pick a leader first.</p>
          )}

          <textarea
            className="input"
            rows={3}
            maxLength={300}
            placeholder="How do you want to play?"
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
          />
          <div className="chips">
            {EXAMPLES.map((ex) => (
              <button type="button" key={ex} onClick={() => setPrompt(ex)}>{ex}</button>
            ))}
          </div>

          <button className="btn primary" disabled={!leader || !prompt.trim() || loading || noneLeft}>
            {loading ? "Making your deck…" : "Make deck"}
          </button>
          {loading && <p className="muted small">This takes about 20 seconds.</p>}
          {usage && <p className={`small ${noneLeft ? "warn" : "muted"}`}>Decks left today: {usage.remaining}/{usage.limit}</p>}
          {error && <p className="error">{error}</p>}
        </form>
      </MenuBlock>
    </>
  );

  return (
    <Layout menu={menu}>
      <div className="content-head">
        <h1>Pick a leader</h1>
        <span className="muted small">{shown.length} {shown.length === 1 ? "leader" : "leaders"}</span>
      </div>

      <div className="leader-grid">
        {shown.map((l) => (
          <button
            key={l.code}
            className={`leader ${leader?.code === l.code ? "on" : ""}`}
            onClick={() => setLeader(l)}
            title={l.effect || l.name}
          >
            {l.image_url ? <img src={cardImage(l.code)} alt={l.name} loading="lazy" /> : <div className="card-blank">{l.name}</div>}
            <span className="leader-name">{l.name}</span>
            <span className="leader-meta">{l.colors.join(" / ")} · {l.code}</span>
          </button>
        ))}
      </div>
      {leaders.length > 0 && shown.length === 0 && <p className="empty">No leaders found.</p>}
    </Layout>
  );
}
