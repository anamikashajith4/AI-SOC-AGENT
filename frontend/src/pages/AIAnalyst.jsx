import { motion } from "framer-motion";
import { ArrowUpRight, Sparkles } from "lucide-react";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { apiFetch } from "../api.js";
import EmptyState from "../components/EmptyState.jsx";
import SeverityBadge from "../components/SeverityBadge.jsx";
import { timeAgo } from "../utils/time.js";

const EASE = [0.22, 1, 0.36, 1];
const FILTERS = ["all", "critical", "high", "medium", "low"];

function MiniShap({ features }) {
  const top = (features || []).slice(0, 3);
  if (top.length === 0) return null;
  const max = Math.max(...top.map((f) => Math.abs(f.mean_shap)), 0.0001);
  return (
    <div style={{ marginTop: 14 }}>
      <div style={{ fontSize: 12, color: "var(--muted)", marginBottom: 6 }}>Why it was flagged (SHAP)</div>
      <div style={{ display: "grid", gap: 6 }}>
        {top.map((f) => (
          <div key={f.feature} style={{ display: "grid", gridTemplateColumns: "150px 1fr", gap: 10, alignItems: "center", fontSize: 12 }}>
            <span className="mono" style={{ color: "var(--muted)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
              {f.feature}
            </span>
            <div style={{ height: 6, borderRadius: 3, background: "var(--border)" }}>
              <div style={{
                height: "100%", width: `${(Math.abs(f.mean_shap) / max) * 100}%`, borderRadius: 3,
                background: f.mean_shap < 0 ? "var(--danger)" : "var(--brand)",
              }} />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function AIAnalyst() {
  const navigate = useNavigate();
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
      {error && <div className="badge critical" role="alert">{error}</div>}

      <div style={{ display: "flex", gap: 8, margin: "16px 0", flexWrap: "wrap" }}>
        {FILTERS.map((f) => (
          <button key={f} className={`btn ${filter === f ? "active" : ""}`} onClick={() => setFilter(f)}>
            {f === "all" ? "All" : f[0].toUpperCase() + f.slice(1)}
          </button>
        ))}
      </div>

      {!loaded && (
        <div style={{ display: "grid", gap: 12 }}>
          {[0, 1, 2].map((i) => <div key={i} className="skeleton" style={{ height: 130 }} />)}
        </div>
      )}

      {loaded && shown.length === 0 && (
        <div className="glass">
          <EmptyState Icon={Sparkles} title="No assessments yet"
            text="Open an incident on the Incidents screen and click Investigate. Its assessment will appear here."
            action={<button className="btn primary" style={{ marginTop: 14 }} onClick={() => navigate("/incidents")}>Go to Incidents</button>} />
        </div>
      )}

      <div style={{ display: "grid", gap: 12 }}>
        {shown.map((r, i) => {
          const pct = Math.round(r.confidence * 100);
          return (
            <motion.article key={r.id} className="glass" style={{ padding: 18 }}
              initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }}
              transition={{ delay: Math.min(i, 8) * 0.04, duration: 0.5, ease: EASE }}>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap", alignItems: "center" }}>
                <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                  <SeverityBadge level={r.severity} />
                  <b>{r.attack_type.replaceAll("_", " ")}</b>
                  <span className="mono" style={{ color: "var(--muted)" }}>INC-{r.incident_id} · {r.src_ip}</span>
                </div>
                <span className="mono" style={{ color: "var(--muted)", fontSize: 13 }}
                      title={new Date(r.created_at).toLocaleString()}>
                  {timeAgo(r.created_at)}
                </span>
              </div>

              <p style={{ margin: "12px 0 0", lineHeight: 1.55 }}>{r.summary}</p>
              <MiniShap features={r.top_features} />

              <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap", marginTop: 14 }}>
                <span className="badge" style={{ color: "var(--brand)" }}>
                  {r.writer === "template" ? "Forensics analysis" : `AI report (${r.writer})`}
                </span>
                <div style={{ flex: 1, minWidth: 160 }}>
                  <div style={{ fontSize: 12, color: "var(--muted)", marginBottom: 4 }}>Event agreement {pct}%</div>
                  <div style={{ height: 6, borderRadius: 3, background: "var(--border)" }}>
                    <div style={{ height: "100%", width: `${pct}%`, borderRadius: 3, background: "var(--brand)" }} />
                  </div>
                </div>
                <button className="btn" onClick={() => navigate(`/incidents?open=${r.incident_id}`)}>
                  Open incident <ArrowUpRight size={14} style={{ verticalAlign: -2 }} />
                </button>
              </div>
            </motion.article>
          );
        })}
      </div>
    </div>
  );
}