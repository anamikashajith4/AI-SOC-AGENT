import { useEffect, useState } from "react";
import { apiFetch } from "../api.js";
import { useAuth } from "../auth/AuthProvider.jsx";
import { useTheme } from "../theme/ThemeProvider.jsx";

export default function Home() {
  const { user, logout } = useAuth();
  const { theme, toggle } = useTheme();
  const [stats, setStats] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    apiFetch("/stats").then(setStats).catch((e) => setError(e.message));
  }, []);

  const cards = stats && [
    ["Logs processed", stats.logs_processed],
    ["Flagged", stats.events_flagged],
    ["Critical alerts", stats.critical_alerts],
    ["Open incidents", stats.open_incidents],
  ];

  return (
    <div style={{ maxWidth: 1000, margin: "0 auto", padding: 32 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <h1 className="gradient-text" style={{ margin: 0 }}>ThreatMind</h1>
        <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
          <span style={{ color: "var(--muted)" }}>{user.username} · {user.role}</span>
          <button className="btn" onClick={toggle}>{theme === "dark" ? "☀ Light" : "🌙 Dark"}</button>
          <button className="btn" onClick={logout}>Log out</button>
        </div>
      </div>

      {error && <div className="badge critical" style={{ marginTop: 20 }}>⬣ {error}</div>}

      <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 16, marginTop: 24 }}>
        {(cards || []).map(([k, v]) => (
          <div key={k} className="glass" style={{ padding: 20 }}>
            <div style={{ color: "var(--muted)", fontSize: 13 }}>{k}</div>
            <div className="mono" style={{ fontSize: 30, marginTop: 6 }}>{v.toLocaleString()}</div>
          </div>
        ))}
      </div>
    </div>
  );
}