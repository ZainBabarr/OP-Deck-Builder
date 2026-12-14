import { Link } from "react-router-dom";
import { loadMyDecks } from "../myDecks.js";

export default function MyDecks() {
  const decks = loadMyDecks();

  return (
    <section className="center-col">
      
      <h1 className="headline small">My Decks</h1>
      <p className="muted center">Saved in this browser. Every deck also has its own share link.</p>

      {decks.length === 0 ? (
        <div className="glass empty-state">
          <p>No decks yet.</p>
          <Link to="/#build" className="btn primary">Build your first deck →</Link>
        </div>
      ) : (
        <ul className="deck-history">
          {decks.map((d) => (
            <li key={d.id}>
              <Link to={`/deck/${d.id}`} className="glass history-row">
                <strong>{d.leaderName}</strong>
                <span className="muted">“{d.prompt}”</span>
                <span className="mono muted">/deck/{d.id} →</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
