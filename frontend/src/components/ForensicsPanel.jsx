import { useCallback, useEffect, useState } from "react";
import { apiFetch } from "../api.js";
import SeverityBadge from "./SeverityBadge.jsx";

const ACTION_LABEL = {
  block_ip: "Block source IP",
  isolate_host: "Isolate host",
  notify: "Notify administrator",
  log_only: "Log for monitoring",
};

const ACTION_STATUS = {
  proposed: "Awaiting approval",
  approved: "Approved, not yet executed",
  rejected: "Rejected",
  executed: "Executed (sandbox)",
  rolled_back: "Rolled back",
  expired: "Expired",
};

function ShapBars({ features }) {
  const max = Math.max(...features.map((f) => Math.abs(f.mean_shap)), 0.0001);
  return (
    <div style={{ display: "grid", gap: 8 }}>
      {features.map((f) => {
        const anomalous = f.mean_shap < 0;
        return (
          <div key={f.feature}>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13 }}>
              <span className="mono">{f.feature} = {String(f.example_value)}</span>
              <span style={{ color: "var(--muted)" }}>
                {anomalous ? "◀ toward anomalous" : "toward normal ▶"} ({f.mean_shap.toFixed(2)})
              </span>
            </div>
            <div style={{ height: 8, borderRadius: 4, background: "var(--border)", marginTop: 4 }}>
              <div
                style={{
                  height: "100%",
                  width: `${(Math.abs(f.mean_shap) / max) * 100}%`,
                  borderRadius: 4,
                  background: anomalous ? "var(--danger)" : "var(--brand)",
                }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}

export default function ForensicsPanel({ incidentId, onChanged }) {
  const [report, setReport] = useState(null);
  const [actions, setActions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [aiError, setAiError] = useState("");

  const load = useCallback(async () => {
    try {
      setReport(await apiFetch(`/incidents/${incidentId}/report`));
      setError("");
    } catch (e) {
      if (String(e.message).startsWith("No report")) setReport(null);
      else setError(e.message);
    }
    try {
      setActions(await apiFetch(`/incidents/${incidentId}/actions`));
    } catch (e) {
      setError(e.message);
    }
    setLoading(false);
  }, [incidentId]);

  useEffect(() => {
    load();
  }, [load]);

  async function run(path, label) {
    setBusy(label);
    setError("");
    try {
      await apiFetch(path, { method: "POST" });
      await load();
      onChanged?.();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy("");
    }
  }

  async function explainWithAI() {
    setBusy("ai");
    setAiError("");
    try {
      const updated = await apiFetch(`/incidents/${incidentId}/explain-ai`, { method: "POST" });
      setReport(updated);
    } catch (e) {
      setAiError(e.message);
    } finally {
      setBusy("");
    }
  }

  if (loading) return <p style={{ color: "var(--muted)" }}>Loading analysis…</p>;

  const latest = actions[0];
  const open = actions.find((a) => a.status === "proposed" || a.status === "approved");

  return (
    <div style={{ marginTop: 24 }}>
      <h3 style={{ margin: "0 0 8px" }}>Investigation</h3>
      {error && <div className="badge critical" role="alert" style={{ marginBottom: 12 }}>⬣ {error}</div>}

      {!report ? (
        <div className="glass" style={{ padding: 16 }}>
          <p style={{ margin: "0 0 12px", color: "var(--muted)" }}>
            No investigation yet. The Forensics agent will examine the evidence and write a report.
          </p>
          <button className="btn primary" disabled={!!busy}
                  onClick={() => run(`/incidents/${incidentId}/investigate`, "investigate")}>
            {busy === "investigate" ? "Investigating…" : "Investigate"}
          </button>
        </div>
      ) : (
        <div className="glass" style={{ padding: 16 }}>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
            <span className="badge" style={{ color: "var(--brand)" }}>Forensics analysis</span>
            <SeverityBadge level={report.severity} />
            <span className="mono" style={{ fontSize: 13, color: "var(--muted)" }}>
              Event agreement {(report.confidence * 100).toFixed(0)}%
            </span>
          </div>

          <h4 style={{ margin: "14px 0 6px" }}>{report.attack_type.replaceAll("_", " ")}</h4>
          <p style={{ margin: 0, lineHeight: 1.5 }}>{report.summary}</p>

          {report.mitre_techniques.length > 0 && (
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 12 }}>
              {report.mitre_techniques.map((t) => (
                <span key={t.id} className="badge" style={{ color: "var(--brand-2)" }}>
                  MITRE {t.id} · {t.name}
                </span>
              ))}
            </div>
          )}

          {report.top_features.length > 0 && (
            <>
              <h4 style={{ margin: "18px 0 8px" }}>Why it was flagged (SHAP)</h4>
              <ShapBars features={report.top_features} />
            </>
          )}

          <h4 style={{ margin: "18px 0 6px" }}>Evidence</h4>
          <ul style={{ margin: 0, paddingLeft: 18, fontSize: 13 }}>
            {report.evidence.map((e) => (
              <li key={e.event_id} className="mono" style={{ marginBottom: 4 }}>
                event {e.event_id}: {e.text}
              </li>
            ))}
          </ul>

          <h4 style={{ margin: "18px 0 6px" }}>Recommended steps</h4>
          <ul style={{ margin: 0, paddingLeft: 18 }}>
            {report.recommended_actions.map((a) => <li key={a}>{a}</li>)}
          </ul>

          {report.uncertainty_notes && (
            <details style={{ marginTop: 16, fontSize: 13, color: "var(--muted)" }}>
              <summary style={{ cursor: "pointer" }}>Confidence and limitations</summary>
              <p style={{ margin: "8px 0 0" }}>{report.uncertainty_notes}</p>
            </details>
          )}

          <div style={{ marginTop: 18, paddingTop: 14, borderTop: "1px solid var(--border)" }}>
            <h4 style={{ margin: "0 0 8px" }}>AI explanation</h4>
            

            {report.ai_explanation ? (
              <div style={{ border: "1px solid var(--brand-2)", borderRadius: 12, padding: 14 }}>
                <span className="badge" style={{ color: "var(--brand-2)" }}>
                  ✦ AI-written · {report.ai_model}
                </span>
                <p style={{ margin: "10px 0 0", lineHeight: 1.55 }}>{report.ai_explanation}</p>
                {report.ai_next_steps?.length > 0 && (
                  <ul style={{ margin: "10px 0 0", paddingLeft: 18 }}>
                    {report.ai_next_steps.map((s) => <li key={s}>{s}</li>)}
                  </ul>
                )}
                <p style={{ margin: "12px 0 0", fontSize: 12, color: "var(--muted)" }}>
                  ▲ AI-generated from the evidence above · requested by {report.ai_requested_by}
                  {report.ai_generated_at && ` on ${new Date(report.ai_generated_at).toLocaleString()}`}.
                  Verify before acting.
                </p>
              </div>
            ) : (
              <div>
                <button className="btn" disabled={!!busy} onClick={explainWithAI}>
                  {busy === "ai" ? "Asking the AI…" : "✦ Explain with AI"}
                </button>
                <span style={{ marginLeft: 10, fontSize: 13, color: "var(--muted)" }}>
                  Optional. Uses a free AI service once, and the answer is saved.
                </span>
              </div>
            )}

            {aiError && (
              <div className="badge critical" role="alert" style={{ marginTop: 10 }}>
                ⬣ {aiError}. The rule-based report above is still valid.
              </div>
            )}
          </div>

          <div style={{ marginTop: 18, paddingTop: 14, borderTop: "1px solid var(--border)" }}>
            <h4 style={{ margin: "0 0 8px" }}>Response</h4>
            {latest && (
              <div style={{ marginBottom: 10 }}>
                <b>{ACTION_LABEL[latest.action_type] ?? latest.action_type}</b> on{" "}
                <span className="mono">{latest.target}</span> ·{" "}
                <span className="badge" style={{ color: "var(--brand)" }}>
                  {ACTION_STATUS[latest.status] ?? latest.status}
                </span>
                <div style={{ color: "var(--muted)", fontSize: 13, marginTop: 4 }}>{latest.reason}</div>
              </div>
            )}
            {!open && (
              <button className="btn" disabled={!!busy}
                      onClick={() => run(`/incidents/${incidentId}/propose-action`, "propose")}>
                {busy === "propose" ? "Proposing…" : "Propose response"}
              </button>
            )}
            {open && (
              <div style={{ fontSize: 13, color: "var(--muted)" }}>
                Approve or reject this action in the Response Center.
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}