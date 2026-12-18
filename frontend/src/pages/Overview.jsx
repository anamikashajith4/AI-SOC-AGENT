import { useEffect, useState } from "react";
import { apiFetch } from "../api.js";

export default function Overview() {
  const [stats, setStats] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    const load = () =>
      apiFetch("/stats").then((s) => { setStats(s); setError(""); }).catch((e) => setError(e.message));
    load();
    const timer = setInterval(load, 5000); // refresh every 5 seconds
    return () => clearInterval(timer);
  }, []);

  const cards = stats && [
    ["Logs processed", stats.logs_processed],
    ["Flagged by AI", stats.events_flagged],
    ["Critical alerts", stats.critical_alerts],
    ["Open incidents", stats.open_incidents],
  ];

  return (
    <div>
      <h2 style={{ margin: "0 0 16px" }}>Overview</h2>
      {error && <div className="badge critical" role="alert">⬣ {error}</div>}

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))", gap: 16 }}>
        {(cards || []).map(([k, v]) => (
          <div key={k} className="glass" style={{ padding: 20 }}>
            <div style={{ color: "var(--muted)", fontSize: 13 }}>{k}</div>
            <div className="mono" style={{ fontSize: 30, marginTop: 6 }}>{v.toLocaleString()}</div>
          </div>
        ))}
        {stats && (
          <div className="glass" style={{ padding: 20 }}>
            <div style={{ color: "var(--muted)", fontSize: 13 }}>Simulated attacks caught</div>
            <div className="mono" style={{ fontSize: 30, marginTop: 6 }}>
              {stats.simulated_attacks_caught.toLocaleString()} / {stats.simulated_attacks_total.toLocaleString()}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}