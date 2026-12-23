import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter, Routes, Route, Link } from "react-router-dom";
import Home from "./pages/Home.jsx";
import DeckPage from "./pages/DeckPage.jsx";
import MyDecks from "./pages/MyDecks.jsx";
import Layout from "./components/Layout.jsx";
import "./styles.css";

function NotFound() {
  return (
    <Layout menu={<Link to="/" className="btn">Go home</Link>}>
      <p className="empty">Page not found.</p>
    </Layout>
  );
}

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/deck/:id" element={<DeckPage />} />
        <Route path="/decks" element={<MyDecks />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </BrowserRouter>
  );
}

ReactDOM.createRoot(document.getElementById("root")).render(<App />);
