import { Link, NavLink } from "react-router-dom";

// Page frame: header on top, menu on the left, content on the right, footer at the bottom.
export default function Layout({ menu, children }) {
  return (
    <div className="frame">
      <header className="header">
        <Link to="/" className="brand">
          <img src="/logo.svg" alt="" className="brand-logo" />
          <span>Deck Builder</span>
        </Link>
        <nav className="header-nav">
          <NavLink to="/" end>Build</NavLink>
          <NavLink to="/decks">My decks</NavLink>
        </nav>
      </header>

      <aside className="menu">{menu}</aside>

      <main className="content">{children}</main>

      <footer className="footer">
        Fan project. Card data and images © Bandai.
      </footer>
    </div>
  );
}

// A titled block inside the menu.
export function MenuBlock({ title, children }) {
  return (
    <div className="menu-block">
      {title && <p className="menu-title">{title}</p>}
      {children}
    </div>
  );
}
