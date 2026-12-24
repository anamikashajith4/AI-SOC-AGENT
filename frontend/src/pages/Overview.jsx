import { motion } from "framer-motion";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { apiFetch } from "../api.js";
import CountUp from "../components/CountUp.jsx";
import NetworkGraph from "../components/NetworkGraph.jsx";
import SeverityBadge from "../components/SeverityBadge.jsx";
import { timeAgo } from "../utils/time.js";

const EASE = [0.22, 1, 0.36, 1];
const SEV_ORDER = ["critical", "high", "medium", "low"];
const SEV_COLOR = { critical: "var(--danger)", high: "var(--high)", medium: "var(--warn)", low: "var(--safe)" };
const grid = (min) => ({ display: "grid", gridTemplateColumns: `repeat(auto-fit, minmax(${min}px, 1fr))`, gap: 16 });

function Card({ index = 0, title, right, children, style }) {
  return (
    <motion.section className="glass" style={{ padding: 20, ...style }}
      initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.07, duration: 0.6, ease: EASE }}>
      {(title || right) && (
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14, gap: 8 }}>
          <h3 style={{ margin: 0, fontSize: 15 }}>{title}</h3>
          {right}
        </div>
      )}
      {children}
    </motion.section>
  );
}

function Kpi({ index, label, value, sub, to }) {
  const navigate = useNavigate();
  const clickable = Boolean(to);
  return (
    <motion.section
      className={`glass ${clickable ? "card-link" : ""}`}
      style={{ padding: 20 }}
      initial={{ opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.07, duration: 0.6, ease: EASE }}
      {...(clickable
        ? { role: "link", tabIndex: 0, onClick: () => navigate(to),
            onKeyDown: (e) => e.key === "Enter" && navigate(to) }
        : {})}
    >
      <div style={{ color: "var(--muted)", fontSize: 13 }}>{label}</div>
      <div style={{ fontSize: 34, fontWeight: 650, marginTop: 6, letterSpacing: "-0.02em" }}>
        <CountUp value={value} />
      </div>
      <div style={{ color: "var(--muted)", fontSize: 12, marginTop: 2, minHeight: 18 }}>
        {sub}{clickable && " · View →"}
      </div>
    </motion.section>
  );
}

function FlaggedChart({ buckets, windowMinutes = 15 }) {
  const [hover, setHover] = useState(null);
  const W = 640, H = 190, P = 6;
  const max = Math.max(3, ...buckets.map((b) => b.flagged));
  const pts = buckets.map((b, i) => [
    P + (i / (buckets.length - 1)) * (W - 2 * P),
    H - P - (b.flagged / max) * (H - 2 * P),
  ]);
  const line = pts.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join(" ");
  const area = `${line} L${pts[pts.length - 1][0].toFixed(1)} ${H - P} L${pts[0][0].toFixed(1)} ${H - P} Z`;
  const secPerBucket = (windowMinutes * 60) / buckets.length;

  function onMove(e) {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * W;
    const i = Math.round(((x - P) / (W - 2 * P)) * (buckets.length - 1));
    setHover(Math.min(buckets.length - 1, Math.max(0, i)));
  }

  const ago = hover === null ? 0 : ((buckets.length - 1 - hover) * secPerBucket) / 60;

  return (
    <div style={{ position: "relative" }}>
      <svg viewBox={`0 0 ${W} ${H}`} style={{ width: "100%", height: "auto", display: "block" }}
           role="img" aria-label="Flagged events over the last 15 minutes"
           onMouseMove={onMove} onMouseLeave={() => setHover(null)}>
        <defs>
          <linearGradient id="flagArea" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" style={{ stopColor: "var(--brand)", stopOpacity: 0.4 }} />
            <stop offset="100%" style={{ stopColor: "var(--brand)", stopOpacity: 0 }} />
          </linearGradient>
        </defs>
        {[0.25, 0.5, 0.75].map((f) => (
          <line key={f} x1="0" x2={W} y1={H * f} y2={H * f} style={{ stroke: "var(--border)" }} strokeDasharray="4 6" />
        ))}
        <path d={area} fill="url(#flagArea)" />
        <motion.path d={line} fill="none" style={{ stroke: "var(--brand)" }} strokeWidth="2.5"
          strokeLinejoin="round" strokeLinecap="round"
          initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1.4, ease: EASE }} />
        {hover !== null && (
          <>
            <line x1={pts[hover][0]} x2={pts[hover][0]} y1="0" y2={H} style={{ stroke: "var(--muted)" }} strokeDasharray="3 4" />
            <circle cx={pts[hover][0]} cy={pts[hover][1]} r="5" style={{ fill: "var(--brand)", stroke: "var(--bg)" }} strokeWidth="2" />
          </>
        )}
      </svg>
      {hover !== null && (
        <div className="chart-tip" style={{ left: `${(pts[hover][0] / W) * 100}%` }}>
          <b>{buckets[hover].flagged}</b> flagged of {buckets[hover].total} events
          <div style={{ color: "var(--muted)" }}>{ago < 0.3 ? "now" : `${ago.toFixed(1)} min ago`}</div>
        </div>
      )}
    </div>
  );
}

function Empty({ text }) {
  return <div style={{ color: "var(--muted)", padding: "24px 0" }}>{text}</div>;
}

export default function Overview() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const navigate = useNavigate();

  useEffect(() => {
    const load = () =>
      apiFetch("/stats/overview").then((d) => { setData(d); setError(""); }).catch((e) => setError(e.message));
    load();
    const timer = setInterval(load, 4000);
    return () => clearInterval(timer);
  }, []);

  const d = data;
  const maxSev = d ? Math.max(1, ...Object.values(d.severity)) : 1;
  const maxSrc = d ? Math.max(1, ...d.top_sources.map((s) => s.flagged)) : 1;
  const recent = d ? d.timeline.slice(-5, -1) : [];
  const perMinute = recent.length ? Math.round(recent.reduce((n, b) => n + b.total, 0) / (recent.length * 0.5)) : 0;

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12 }}>
        <div>
          <h2 style={{ margin: 0, fontSize: 26 }}>Overview</h2>
          <div style={{ color: "var(--muted)", fontSize: 13, marginTop: 2 }}>
            Last {d?.window_minutes ?? 15} minutes
          </div>
        </div>
        <span className="badge" style={{ color: "var(--brand)" }}>Simulated NSL-KDD traffic</span>
      </div>

      {error && <div className="badge critical" role="alert" style={{ marginTop: 12 }}>{error}</div>}

      {!d && !error && (
        <div style={{ ...grid(210), marginTop: 20 }}>
          {[0, 1, 2, 3].map((i) => <div key={i} className="skeleton" style={{ height: 112 }} />)}
        </div>
      )}

      {d && (
        <>
          <div style={{ ...grid(210), marginTop: 20 }}>
          <Kpi index={0} label="Events per minute" value={perMinute} sub="Live ingest rate" to="/alerts" />
          <Kpi index={1} label="Flagged by the detector" value={d.flagged_window}
           sub={`${(d.flag_rate * 100).toFixed(1)}% of events`} to="/alerts" />
          <Kpi index={2} label="Open incidents" value={d.open_incidents} sub="Grouped by source" to="/incidents" />
          <Kpi index={3} label="Awaiting approval" value={d.pending_approvals}
           sub={`${d.active_blocks} active sandbox block${d.active_blocks === 1 ? "" : "s"}`} to="/response" />
        
          </div>

          <div style={{ ...grid(340), marginTop: 16 }}>
            <Card index={4} title="Flagged events over time">
              {d.events_window === 0 ? (
                <Empty text="No traffic in this window. Check that the backend is running." />
              ) : (
                <>
                  <FlaggedChart buckets={d.timeline} windowMinutes={d.window_minutes} />
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, color: "var(--muted)" }}>
                    <span>{d.window_minutes} min ago</span>
                    <span>now</span>
                  </div>
                </>
              )}
            </Card>

            <Card index={5} title="Open incidents by severity">
              <div style={{ display: "grid", gap: 14 }}>
                {SEV_ORDER.map((s) => (
                  <div key={s}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <SeverityBadge level={s} />
                      <span className="mono">{d.severity[s].toLocaleString()}</span>
                    </div>
                    <div style={{ height: 6, borderRadius: 3, background: "var(--border)", marginTop: 6 }}>
                      <motion.div initial={{ width: 0 }}
                        animate={{ width: `${(d.severity[s] / maxSev) * 100}%` }}
                        transition={{ duration: 0.9, ease: EASE }}
                        style={{ height: "100%", borderRadius: 3, background: SEV_COLOR[s] }} />
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          </div>

          <div style={{ ...grid(340), marginTop: 16 }}>
            <Card index={6} title="Network activity"
                  right={<span style={{ fontSize: 12, color: "var(--muted)" }}>Last 5 minutes · pulses mark flagged traffic</span>}>
              {d.graph.length === 0 ? <Empty text="No hosts seen yet." /> : <NetworkGraph sources={d.graph} />}
            </Card>

            <Card index={7} title="Top sources of flagged traffic">
              {d.top_sources.length === 0 ? (
                <Empty text="Nothing flagged in this window." />
              ) : (
                <div style={{ display: "grid", gap: 14 }}>
                  {d.top_sources.map((s) => (
                    <div key={s.ip}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                        <span className="mono">{s.ip}</span>
                        <span style={{ display: "flex", gap: 10, alignItems: "center" }}>
                          <span className="mono" style={{ color: "var(--muted)" }}>{s.flagged}</span>
                          <SeverityBadge level={s.worst} />
                        </span>
                      </div>
                      <div style={{ height: 6, borderRadius: 3, background: "var(--border)", marginTop: 6 }}>
                        <motion.div initial={{ width: 0 }}
                          animate={{ width: `${(s.flagged / maxSrc) * 100}%` }}
                          transition={{ duration: 0.9, ease: EASE }}
                          style={{ height: "100%", borderRadius: 3, background: "var(--brand)" }} />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>

          <Card index={8} title="Recent incidents" style={{ marginTop: 16, padding: 0 }}
                right={<button className="btn" style={{ marginRight: 16 }} onClick={() => navigate("/incidents")}>View all</button>}>
            <div style={{ overflowX: "auto" }}>
              <table className="table">
                <thead>
                  <tr><th>ID</th><th>Source</th><th>Severity</th><th>Status</th><th>Alerts</th><th>Last seen</th></tr>
                </thead>
                <tbody>
                  {d.recent_incidents.map((i) => (
                    <tr key={i.id} style={{ cursor: "pointer" }} onClick={() => navigate("/incidents")}>
                      <td className="mono">INC-{i.id}</td>
                      <td className="mono">{i.src_ip}</td>
                      <td><SeverityBadge level={i.severity} /></td>
                      <td>{i.status.replaceAll("_", " ")}</td>
                      <td className="mono">{i.alert_count}</td>
                      <td className="mono" title={new Date(i.last_seen).toLocaleString()}>{timeAgo(i.last_seen)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {d.recent_incidents.length === 0 && <div style={{ padding: 20, color: "var(--muted)" }}>No incidents yet.</div>}
            </div>
          </Card>
        </>
      )}
    </div>
  );
}