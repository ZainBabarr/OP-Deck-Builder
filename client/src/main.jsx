import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter, Routes, Route, Link, NavLink } from "react-router-dom";
import Home from "./pages/Home.jsx";
import DeckPage from "./pages/DeckPage.jsx";
import MyDecks from "./pages/MyDecks.jsx";
import "./styles.css";

function Nav() {
  return (
    <header className="nav-wrap">
      <nav className="nav-pill">
        <Link to="/" className="nav-logo">
          <span className="logo-mark">OP</span> Deck Builder
        </Link>
        <NavLink to="/" end className="nav-link">Build</NavLink>
        <NavLink to="/decks" className="nav-link">My Decks</NavLink>
        <Link to="/#build" className="nav-cta">New deck</Link>
      </nav>
    </header>
  );
}

function App() {
  return (
    <BrowserRouter>
      <Nav />
      <main className="page">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/deck/:id" element={<DeckPage />} />
          <Route path="/decks" element={<MyDecks />} />
          <Route path="*" element={<p className="center muted">Page not found. <Link to="/">Go home</Link></p>} />
        </Routes>
      </main>
      <footer className="footer">
        Card data and images © Eiichiro Oda / Shueisha, Toei Animation, Bandai.
      </footer>
    </BrowserRouter>
  );
}

ReactDOM.createRoot(document.getElementById("root")).render(<App />);
