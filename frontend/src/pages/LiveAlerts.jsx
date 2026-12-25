import { useEffect, useRef, useState } from "react";
import { apiFetch, getToken, WS_BASE } from "../api.js";
import SeverityBadge from "../components/SeverityBadge.jsx";
import EmptyState from "../components/EmptyState.jsx";

const MAX_ROWS = 200;
const FILTERS = ["all", "critical", "high", "medium", "low"];

const STATUS = {
  connecting: ["medium", "Connecting…"],
  live: ["low", "Live"],
  reconnecting: ["medium", "Reconnecting…"],
  expired: ["critical", "Session expired, please sign in again"],
};

export default function LiveAlerts() {
  const [rows, setRows] = useState([]);
  const [status, setStatus] = useState("connecting");
  const [paused, setPaused] = useState(false);
  const [filter, setFilter] = useState("all");
  const [loaded, setLoaded] = useState(false);
  const [showLabels, setShowLabels] = useState(false);
  const pausedRef = useRef(false);

  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);

  useEffect(() => {
    let socket;
    let retry;
    let stopped = false;

    apiFetch("/events?limit=50")
      .then((list) =>
        setRows((prev) => {
          const seen = new Set(prev.map((r) => r.event_id));
          return [...prev, ...list.filter((r) => !seen.has(r.event_id))].slice(0, MAX_ROWS);
        })
      )
      .catch(() => {})
      .finally(() => setLoaded(true));

    function connect() {
      socket = new WebSocket(`${WS_BASE}/ws/events?token=${getToken()}`);
      socket.onopen = () => setStatus("live");
      socket.onmessage = (msg) => {
        const ev = JSON.parse(msg.data);
        if (!ev.is_malicious || pausedRef.current) return;
        setRows((prev) =>
          prev.some((r) => r.event_id === ev.event_id) ? prev : [ev, ...prev].slice(0, MAX_ROWS)
        );
      };
      socket.onclose = (e) => {
        if (stopped) return;
        if (e.code === 1008) {
          setStatus("expired");
          return;
        }
        setStatus("reconnecting");
        retry = setTimeout(connect, 3000);
      };
    }

    connect();
    return () => {
      stopped = true;
      clearTimeout(retry);
      socket?.close();
    };
  }, []);

  const shown = filter === "all" ? rows : rows.filter((r) => r.severity === filter);
  const [statusLevel, statusText] = STATUS[status];

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12 }}>
        <h2 style={{ margin: 0 }}>Live Alerts</h2>
        <span className={`badge ${statusLevel}`}>{statusText}</span>
      </div>

      <div style={{ display: "flex", gap: 8, margin: "16px 0", flexWrap: "wrap" }}>
        {FILTERS.map((f) => (
          <button key={f} className={`btn ${filter === f ? "active" : ""}`} onClick={() => setFilter(f)}>
            {f === "all" ? "All" : f[0].toUpperCase() + f.slice(1)}
          </button>
        ))}
        <span style={{ flex: 1 }} />
        <button className={`btn ${showLabels ? "active" : ""}`} onClick={() => setShowLabels((s) => !s)}
                title="Shows the simulator's hidden label next to each alert. For demonstration only.">
          Demo labels
        </button>
        <button className="btn" onClick={() => setPaused((p) => !p)}>
          {paused ? "▶ Resume" : "⏸ Pause"}
        </button>
        <button className="btn" onClick={() => setRows([])}>Clear</button>
      </div>

      <div className="glass table-scroll">
        {!loaded ? (
          <div style={{ display: "grid", gap: 8, padding: 16 }}>
            {[0, 1, 2, 3, 4, 5].map((i) => <div key={i} className="skeleton" style={{ height: 40 }} />)}
          </div>
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th>Time</th>
                <th>Severity</th>
                <th>Source</th>
                <th>Protocol / Service</th>
                <th>Flag</th>
                <th>Bytes in / out</th>
                <th>Failed logins</th>
                <th>Score</th>
                {showLabels && <th>Simulated type</th>}
              </tr>
            </thead>
            <tbody>
              {shown.map((r) => (
                <tr key={r.event_id}>
                  <td className="mono">{new Date(r.timestamp).toLocaleTimeString()}</td>
                  <td><SeverityBadge level={r.severity} /></td>
                  <td className="mono">{r.src_ip}</td>
                  <td className="mono">{r.protocol} / {r.service}</td>
                  <td className="mono">{r.flag}</td>
                  <td className="mono">{r.src_bytes.toLocaleString()} / {r.dst_bytes.toLocaleString()}</td>
                  <td className="mono">{r.num_failed_logins}</td>
                  <td className="mono">{r.anomaly_score.toFixed(4)}</td>
                  {showLabels && <td className="mono" style={{ color: "var(--muted)" }}>{r.sim_label ?? "-"}</td>}
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {loaded && shown.length === 0 && (
          <div style={{ padding: 32, color: "var(--muted)" }}>
            <EmptyState title="No alerts yet" text="New flagged events appear here as they are detected." />
          </div>
        )}
      </div>
    </div>
  );
}