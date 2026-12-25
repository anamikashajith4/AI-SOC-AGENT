import { motion } from "framer-motion";
import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { apiFetch } from "../api.js";
import ForensicsPanel from "../components/ForensicsPanel.jsx";
import SeverityBadge from "../components/SeverityBadge.jsx";
import EmptyState from "../components/EmptyState.jsx";
import { useToast } from "../components/Toast.jsx";
import { timeAgo } from "../utils/time.js";

const EASE = [0.22, 1, 0.36, 1];

const RESOLUTIONS = [
  ["threat_handled", "Threat handled (blocked / contained)"],
  ["false_positive", "False positive"],
  ["no_action_needed", "No action needed"],
];

const STATUS_LABEL = {
  new: "New",
  investigating: "Investigating",
  awaiting_approval: "Awaiting approval",
  resolved: "Resolved",
};

function StatusBadge({ status }) {
  const done = status === "resolved";
  return (
    <span className="badge" style={{ color: done ? "var(--safe)" : "var(--brand)" }}>
      <span aria-hidden="true">{done ? "✓" : "○"}</span>
      {STATUS_LABEL[status] ?? status}
    </span>
  );
}

function Review({ id, onClose, onChanged }) {
  const toast = useToast();
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [resolution, setResolution] = useState("threat_handled");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    apiFetch(`/incidents/${id}`).then(setData).catch((e) => setError(e.message));
  }, [id]);

  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  async function resolve() {
    setBusy(true);
    setError("");
    try {
      await apiFetch(`/incidents/${id}/resolve`, {
        method: "POST",
        body: JSON.stringify({ resolution, note: note.trim() || null }),
      });
      setData(await apiFetch(`/incidents/${id}`));
      toast(`INC-${id} resolved`);
      onChanged();
    } catch (e) {
      setError(e.message);
      toast(e.message, "error");
    } finally {
      setBusy(false);
    }
  }

  const resolved = data?.status === "resolved";

  return (
    <motion.div className="backdrop" onClick={onClose}
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.25 }}>
      <motion.aside className="drawer glass" role="dialog" aria-label="Incident review"
        onClick={(e) => e.stopPropagation()}
        initial={{ x: 90, opacity: 0 }} animate={{ x: 0, opacity: 1 }}
        transition={{ duration: 0.4, ease: EASE }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "start" }}>
          <div>
            <h2 style={{ margin: 0 }}>INC-{id}</h2>
            {data && <div style={{ color: "var(--muted)", marginTop: 4 }}>{data.title}</div>}
          </div>
          <button className="btn" onClick={onClose} aria-label="Close review">✕</button>
        </div>

        {error && <div className="badge critical" style={{ marginTop: 16 }} role="alert">⬣ {error}</div>}
        {!data && !error && (
          <div style={{ display: "grid", gap: 10, marginTop: 20 }}>
            {[0, 1, 2, 3].map((i) => <div key={i} className="skeleton" style={{ height: 36 }} />)}
          </div>
        )}

        {data && (
          <>
            <div style={{ display: "flex", gap: 8, margin: "16px 0", flexWrap: "wrap" }}>
              <SeverityBadge level={data.severity} />
              <StatusBadge status={data.status} />
            </div>

            <div className="facts">
              <div><span>Source</span><b className="mono">{data.src_ip}</b></div>
              <div><span>Related alerts</span><b className="mono">{data.alert_count}</b></div>
              <div><span>Worst anomaly score</span><b className="mono">{data.worst_score.toFixed(4)}</b></div>
              <div><span>First seen</span><b className="mono">{new Date(data.first_seen).toLocaleString()}</b></div>
              <div><span>Last seen</span><b className="mono">{new Date(data.last_seen).toLocaleString()}</b></div>
            </div>

            <ForensicsPanel incidentId={id} onChanged={onChanged} />

            <h3 style={{ margin: "24px 0 8px" }}>Resolution</h3>
            {resolved ? (
              <div className="glass" style={{ padding: 16 }}>
                <div>
                  <b>{RESOLUTIONS.find((r) => r[0] === data.resolution)?.[1] ?? data.resolution}</b>
                </div>
                <div style={{ color: "var(--muted)", fontSize: 13, marginTop: 4 }}>
                  by {data.resolved_by} · {new Date(data.resolved_at).toLocaleString()}
                </div>
                {data.resolution_note && <p style={{ marginBottom: 0 }}>{data.resolution_note}</p>}
              </div>
            ) : (
              <>
                <label className="label" htmlFor="res">Outcome</label>
                <select id="res" className="input" value={resolution} onChange={(e) => setResolution(e.target.value)}>
                  {RESOLUTIONS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                </select>

                <label className="label" htmlFor="note">Note (optional)</label>
                <textarea id="note" className="input" rows={3} maxLength={1000} value={note}
                          onChange={(e) => setNote(e.target.value)} />

                <button className="btn primary" disabled={busy} onClick={resolve}
                        style={{ width: "100%", marginTop: 16 }}>
                  {busy ? "Saving…" : "Resolve incident"}
                </button>
              </>
            )}

            <h3 style={{ margin: "28px 0 8px" }}>Related events</h3>
            <div style={{ overflowX: "auto", maxHeight: 280, overflowY: "auto" }}>
              <table className="table">
                <thead>
                  <tr><th>Time</th><th>Severity</th><th>Service</th><th>Flag</th><th>Failed logins</th><th>Score</th></tr>
                </thead>
                <tbody>
                  {data.events.slice(0, 100).map((e) => (
                    <tr key={e.event_id}>
                      <td className="mono">{new Date(e.timestamp).toLocaleTimeString()}</td>
                      <td><SeverityBadge level={e.severity} /></td>
                      <td className="mono">{e.protocol} / {e.service}</td>
                      <td className="mono">{e.flag}</td>
                      <td className="mono">{e.num_failed_logins}</td>
                      <td className="mono">{e.anomaly_score.toFixed(4)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </motion.aside>
    </motion.div>
  );
}

export default function Incidents() {
  const [rows, setRows] = useState([]);
  const [error, setError] = useState("");
  const [loaded, setLoaded] = useState(false);
  const [view, setView] = useState("open");
  const [severity, setSeverity] = useState("all");
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState(null);

  const [params, setParams] = useSearchParams();

  useEffect(() => {
    const open = Number(params.get("open"));
    if (open) {
      setSelected(open);
      setParams({}, { replace: true });
    }
  }, [params, setParams]);

  const load = useCallback(() => {
    apiFetch("/incidents?limit=100")
      .then((list) => { setRows(list); setError(""); })
      .catch((e) => setError(e.message))
      .finally(() => setLoaded(true));
  }, []);

  useEffect(() => {
    load();
    const timer = setInterval(load, 5000);
    return () => clearInterval(timer);
  }, [load]);

  const close = useCallback(() => setSelected(null), []);

  const q = query.trim().toLowerCase();
  const shown = rows.filter((r) => {
    if (view === "open" && r.status === "resolved") return false;
    if (view === "resolved" && r.status !== "resolved") return false;
    if (severity !== "all" && r.severity !== severity) return false;
    if (q && !(`inc-${r.id}`.includes(q) || r.src_ip.includes(q) || r.title.toLowerCase().includes(q))) return false;
    return true;
  });

  return (
    <div>
      <h2 style={{ margin: "0 0 16px" }}>Incidents</h2>
      {error && <div className="badge critical" role="alert">⬣ {error}</div>}

      <div style={{ display: "flex", gap: 8, margin: "16px 0", flexWrap: "wrap", alignItems: "center" }}>
        {[["open", "Open"], ["resolved", "Resolved"], ["all", "All"]].map(([v, l]) => (
          <button key={v} className={`btn ${view === v ? "active" : ""}`} onClick={() => setView(v)}>{l}</button>
        ))}
        <span style={{ flex: 1 }} />
        <input className="input" style={{ width: 230 }} placeholder="Search ID, IP or title"
               value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Search incidents" />
        <select className="input" style={{ width: 160 }} value={severity}
                onChange={(e) => setSeverity(e.target.value)} aria-label="Filter by severity">
          <option value="all">All severities</option>
          <option value="critical">Critical</option>
          <option value="high">High</option>
          <option value="medium">Medium</option>
          <option value="low">Low</option>
        </select>
      </div>

      <div className="glass table-scroll">
        {!loaded ? (
          <div style={{ display: "grid", gap: 8, padding: 16 }}>
            {[0, 1, 2, 3, 4].map((i) => <div key={i} className="skeleton" style={{ height: 40 }} />)}
          </div>
        ) : (
          <table className="table">
            <thead>
              <tr><th>ID</th><th>Title</th><th>Severity</th><th>Status</th><th>Alerts</th><th>Worst score</th><th>Last seen</th><th></th></tr>
            </thead>
            <tbody>
              {shown.map((r) => (
                <tr key={r.id}>
                  <td className="mono">INC-{r.id}</td>
                  <td>{r.title}</td>
                  <td><SeverityBadge level={r.severity} /></td>
                  <td><StatusBadge status={r.status} /></td>
                  <td className="mono">{r.alert_count}</td>
                  <td className="mono">{r.worst_score.toFixed(4)}</td>
                  <td className="mono" title={new Date(r.last_seen).toLocaleString()}>{timeAgo(r.last_seen)}</td>
                  <td><button className="btn" onClick={() => setSelected(r.id)}>Review</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {loaded && shown.length === 0 && (
          <EmptyState title="No incidents match" text="Try another filter, or wait for new alerts to arrive." />
        )}
      </div>

      {selected && <Review id={selected} onClose={close} onChanged={load} />}
    </div>
  );
}