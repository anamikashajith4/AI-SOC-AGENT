import { useEffect, useState } from "react";
import { apiFetch } from "../api.js";
import SeverityBadge from "../components/SeverityBadge.jsx";

const FILTERS = ["all", "critical", "high", "medium", "low"];

export default function AIAnalyst() {
  const [reports, setReports] = useState([]);
  const [filter, setFilter] = useState("all");
  const [error, setError] = useState("");
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    const load = () =>
      apiFetch("/reports?limit=100")
        .then((r) => { setReports(r); setError(""); setLoaded(true); })
        .catch((e) => setError(e.message));
    load();
    const timer = setInterval(load, 5000);
    return () => clearInterval(timer);
  }, []);

  const shown = filter === "all" ? reports : reports.filter((r) => r.severity === filter);

  return (
    <div>
      <h2 style={{ margin: "0 0 8px" }}>AI Analyst</h2>
      <p style={{ margin: "0 0 16px", color: "var(--muted)" }}>
        Assessments written by the Forensics agent. Each one is an assessment for an analyst to verify.
      </p>
      {error && <div className="badge critical" role="alert">⬣ {error}</div>}

      <div style={{ display: "flex", gap: 8, margin: "16px 0", flexWrap: "wrap" }}>
        {FILTERS.map((f) => (
          <button key={f} className={`btn ${filter === f ? "active" : ""}`} onClick={() => setFilter(f)}>
            {f === "all" ? "All" : f[0].toUpperCase() + f.slice(1)}
          </button>
        ))}
      </div>

      {loaded && shown.length === 0 && (
        <div className="glass" style={{ padding: 32, color: "var(--muted)" }}>
          No assessments yet. Open an incident on the Incidents screen and click Investigate.
        </div>
      )}

      <div style={{ display: "grid", gap: 12 }}>
        {shown.map((r) => {
          const pct = Math.round(r.confidence * 100);
          return (
            <article key={r.id} className="glass" style={{ padding: 18 }}>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap", alignItems: "center" }}>
                <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                  <SeverityBadge level={r.severity} />
                  <b>{r.attack_type.replaceAll("_", " ")}</b>
                  <span className="mono" style={{ color: "var(--muted)" }}>INC-{r.incident_id} · {r.src_ip}</span>
                </div>
                <span className="mono" style={{ color: "var(--muted)", fontSize: 13 }}>
                  {new Date(r.created_at).toLocaleString()}
                </span>
              </div>

              <p style={{ margin: "12px 0", lineHeight: 1.5 }}>{r.summary}</p>

              <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
                <span className="badge" style={{ color: "var(--brand)" }}>
                  {r.writer === "template" ? "Rule-based report" : `AI report (${r.writer})`}
                </span>
                <div style={{ flex: 1, minWidth: 160 }}>
                  <div style={{ fontSize: 12, color: "var(--muted)", marginBottom: 4 }}>
                    Event agreement {pct}%
                  </div>
                  <div style={{ height: 6, borderRadius: 3, background: "var(--border)" }}>
                    <div style={{ height: "100%", width: `${pct}%`, borderRadius: 3, background: "var(--brand)" }} />
                  </div>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}