import { motion } from "framer-motion";
import {
  Activity, LayoutDashboard, LogOut, Moon, Search, ShieldAlert, ShieldCheck, Sparkles, Sun, Users,
} from "lucide-react";
import { useEffect, useState } from "react";
import { NavLink, Outlet, useLocation } from "react-router-dom";
import { API_BASE } from "../api.js";
import { useAuth } from "../auth/AuthProvider.jsx";
import { useTheme } from "../theme/ThemeProvider.jsx";
import CommandPalette from "./CommandPalette.jsx";
import Logo from "./Logo.jsx";

const LINKS = [
  { to: "/", label: "Overview", Icon: LayoutDashboard, end: true },
  { to: "/alerts", label: "Live Alerts", Icon: Activity },
  { to: "/incidents", label: "Incidents", Icon: ShieldAlert },
  { to: "/response", label: "Response Center", Icon: ShieldCheck },
  { to: "/analyst", label: "AI Analyst", Icon: Sparkles },
  { to: "/admins", label: "Admins", Icon: Users, adminOnly: true },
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
  const [palette, setPalette] = useState(false);

  useEffect(() => {
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPalette((p) => !p);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="brand-row">
          <Logo size={32} />
          <div>
            <div className="brand gradient-text" style={{ fontSize: 22, lineHeight: 1.1 }}>ThreatMind</div>
            <div className="brand-sub">Security operations</div>
          </div>
        </div>

        <nav style={{ marginTop: 28, display: "grid", gap: 4 }}>
          {LINKS.filter((l) => !l.adminOnly || user.role === "admin").map((l) => (
            <NavLink key={l.to} to={l.to} end={l.end} className="nav-link">
              {({ isActive }) => (
                <>
                  {isActive && (
                    <motion.span layoutId="nav-pill" className="nav-pill"
                      transition={{ type: "spring", stiffness: 380, damping: 32 }} />
                  )}
                  <span className="nav-content">
                    <l.Icon aria-hidden="true" />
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
            <span className={`live-dot ${online ? "" : "off"}`} />
            {online ? "Live" : "Backend offline"}
          </span>

          <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
            <button className="btn search-btn" onClick={() => setPalette(true)} aria-label="Open search">
              <Search aria-hidden="true" /> Search <kbd>Ctrl K</kbd>
            </button>

            <button className="btn icon-btn" onClick={toggle}
                    aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
                    title={theme === "dark" ? "Light mode" : "Dark mode"}>
              {theme === "dark" ? <Sun /> : <Moon />}
            </button>

            <div style={{ display: "flex", alignItems: "center", gap: 10, paddingLeft: 6 }}>
              <span className="avatar" aria-hidden="true">{user.username[0].toUpperCase()}</span>
              <div style={{ lineHeight: 1.2 }}>
                <div style={{ fontSize: 14, fontWeight: 600 }}>{user.username}</div>
                <div style={{ fontSize: 12, color: "var(--muted)", textTransform: "capitalize" }}>{user.role}</div>
              </div>
            </div>

            <button className="btn icon-btn" onClick={logout} aria-label="Sign out" title="Sign out">
              <LogOut />
            </button>
          </div>
        </header>

        <main className="content">
          <motion.div key={location.pathname} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}>
            <Outlet />
          </motion.div>
        </main>
      </div>

      <CommandPalette open={palette} onClose={() => setPalette(false)} />
    </div>
  );
}