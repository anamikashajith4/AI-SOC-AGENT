import { motion } from "framer-motion";
import { useEffect, useState } from "react";
import { NavLink, Outlet, useLocation } from "react-router-dom";
import { API_BASE } from "../api.js";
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

function useBackendOnline() {
  const [online, setOnline] = useState(true);
  useEffect(() => {
    let stopped = false;
    const check = () =>
      fetch(`${API_BASE}/health`)
        .then((r) => !stopped && setOnline(r.ok))
        .catch(() => !stopped && setOnline(false));
    check();
    const timer = setInterval(check, 8000);
    return () => {
      stopped = true;
      clearInterval(timer);
    };
  }, []);
  return online;
}

export default function Layout() {
  const { user, logout } = useAuth();
  const { theme, toggle } = useTheme();
  const location = useLocation();
  const online = useBackendOnline();

  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="brand gradient-text">ThreatMind</div>
        <div className="brand-sub">Autonomous security monitoring</div>

        <nav style={{ marginTop: 28, display: "grid", gap: 4 }}>
          {LINKS.filter((l) => !l.adminOnly || user.role === "admin").map((l) => (
            <NavLink key={l.to} to={l.to} end={l.end} className="nav-link">
              {({ isActive }) => (
                <>
                  {isActive && (
                    <motion.span
                      layoutId="nav-pill"
                      className="nav-pill"
                      transition={{ type: "spring", stiffness: 380, damping: 32 }}
                    />
                  )}
                  <span className="nav-content">
                    <span aria-hidden="true">{l.icon}</span>
                    {l.label}
                  </span>
                </>
              )}
            </NavLink>
          ))}
        </nav>
      </aside>

      <div style={{ minWidth: 0 }}>
        <header className="topbar">
          <span className={`badge ${online ? "low" : "critical"}`}>
            {online ? "● Live" : "○ Backend offline"}
          </span>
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
          <motion.div
            key={location.pathname}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
          >
            <Outlet />
          </motion.div>
        </main>
      </div>
    </div>
  );
}