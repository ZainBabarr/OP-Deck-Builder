import { Link } from "react-router-dom";
import { loadMyDecks } from "../myDecks.js";
import Layout, { MenuBlock } from "../components/Layout.jsx";

export default function MyDecks() {
  const decks = loadMyDecks();

  const menu = (
    <MenuBlock title="My decks">
      <p className="muted small">Decks you made or opened on this device. Each one has a link you can share.</p>
      <Link to="/" className="btn primary">New deck</Link>
    </MenuBlock>
  );

  return (
    <Layout menu={menu}>
      <div className="content-head">
        <h1>My decks</h1>
        <span className="muted small">{decks.length} saved</span>
      </div>

      {decks.length === 0 ? (
        <p className="empty">No decks yet.</p>
      ) : (
        <ul className="deck-list">
          {decks.map((d) => (
            <li key={d.id}>
              <Link to={`/deck/${d.id}`} className="deck-row">
                <strong>{d.leaderName}</strong>
                <span className="muted">“{d.prompt}”</span>
                <span className="muted small">
                  {d.createdAt ? new Date(d.createdAt).toLocaleDateString(undefined, { month: "short", day: "numeric" }) : ""}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Layout>
  );
}
