import { NavLink, Outlet } from "react-router-dom";
import { useAuth } from "../auth/AuthProvider.jsx";
import { useTheme } from "../theme/ThemeProvider.jsx";

const LINKS = [
  { to: "/", label: "Overview", icon: "◧", end: true },
  { to: "/alerts", label: "Live Alerts", icon: "⚡" },
  { to: "/incidents", label: "Incidents", icon: "⬣" },
  { to: "/response", label: "Response Center", icon: "⛨" },
  { to: "/analyst", label: "AI Analyst", icon: "✦" },
  { to: "/admins", label: "Admins", icon: "☰", adminOnly: true },
];

export default function Layout() {
  const { user, logout } = useAuth();
  const { theme, toggle } = useTheme();

  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="brand gradient-text">ThreatMind</div>
        <div className="brand-sub">Autonomous security monitoring</div>

        <nav style={{ marginTop: 28, display: "grid", gap: 4 }}>
          {LINKS.filter((l) => !l.adminOnly || user.role === "admin").map((l) => (
            <NavLink key={l.to} to={l.to} end={l.end} className="nav-link">
              <span aria-hidden="true">{l.icon}</span>
              {l.label}
            </NavLink>
          ))}
        </nav>
      </aside>

      <div style={{ minWidth: 0 }}>
        <header className="topbar">
          <span className="badge low">● Live</span>
          <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
            <span style={{ color: "var(--muted)", fontSize: 14 }}>
              {user.username} · {user.role}
            </span>
            <button className="btn" onClick={toggle}>
              {theme === "dark" ? "☀ Light" : "🌙 Dark"}
            </button>
            <button className="btn" onClick={logout}>Log out</button>
          </div>
        </header>
        <main className="content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}