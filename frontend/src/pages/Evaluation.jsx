import { motion } from "framer-motion";
import { useEffect, useState } from "react";
import { apiFetch } from "../api.js";

const EASE = [0.22, 1, 0.36, 1];
const pct = (v) => `${v.toFixed(1)}%`;

function Card({ index = 0, title, text, children }) {
  return (
    <motion.section className="glass" style={{ padding: 20, marginTop: 16 }}
      initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.07, duration: 0.6, ease: EASE }}>
      <h3 style={{ margin: 0, fontSize: 16 }}>{title}</h3>
      {text && <p style={{ margin: "6px 0 14px", color: "var(--muted)", fontSize: 14, maxWidth: 820 }}>{text}</p>}
      {children}
    </motion.section>
  );
}

function Deployed() {
  return <span className="badge" style={{ color: "var(--brand)", marginLeft: 8 }}>Used in this dashboard</span>;
}

export default function Evaluation() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [setup, setSetup] = useState("B");

  useEffect(() => {
    apiFetch("/evaluation").then(setData).catch((e) => setError(e.message));
  }, []);

  if (error) return <div className="badge critical" role="alert">⬣ {error}</div>;
  if (!data) {
    return (
      <div style={{ display: "grid", gap: 12 }}>
        {[0, 1, 2].map((i) => <div key={i} className="skeleton" style={{ height: 120 }} />)}
      </div>
    );
  }

  const s = data.setups[setup];

  return (
    <div>
      <h2 style={{ margin: 0, fontSize: 26 }}>Evaluation</h2>
      <p style={{ margin: "4px 0 0", color: "var(--muted)", fontSize: 14 }}>
        Measured results, each with the test it came from. NSL-KDD data, single run.
      </p>

      <div style={{ display: "flex", gap: 8, marginTop: 18, flexWrap: "wrap" }}>
        {Object.entries(data.setups).map(([k, v]) => (
          <button key={k} className={`btn ${setup === k ? "active" : ""}`} onClick={() => setSetup(k)}>
            {v.title}
          </button>
        ))}
      </div>

      <Card title={s.title} text={s.description}>
        <div style={{ overflowX: "auto" }}>
          <table className="table">
            <thead>
              <tr><th>Detector</th><th>Accuracy</th><th>Precision</th><th>Recall</th><th>F1</th><th>False alarms on normal traffic</th></tr>
            </thead>
            <tbody>
              {s.rows.map((r) => (
                <tr key={r.name}>
                  <td>{r.name}{r.deployed && <Deployed />}</td>
                  <td className="mono">{pct(r.accuracy)}</td>
                  <td className="mono">{pct(r.precision)}</td>
                  <td className="mono">{pct(r.recall)}</td>
                  <td className="mono">{pct(r.f1)}</td>
                  <td className="mono">{pct(r.fpr)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Card index={1} title={data.tuning.title} text={data.tuning.description}>
        <div style={{ overflowX: "auto" }}>
          <table className="table">
            <thead>
              <tr><th>Configuration (KDDTest+)</th><th>Accuracy</th><th>Precision</th><th>Recall</th><th>False alarms</th></tr>
            </thead>
            <tbody>
              {data.tuning.rows.map((r) => (
                <tr key={r.name}>
                  <td>{r.name}</td>
                  <td className="mono">{pct(r.accuracy)}</td>
                  <td className="mono">{pct(r.precision)}</td>
                  <td className="mono">{pct(r.recall)}</td>
                  <td className="mono">{pct(r.fpr)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Card index={2} title={data.speed.title} text={data.speed.description}>
        <div style={{ overflowX: "auto" }}>
          <table className="table">
            <thead>
              <tr><th>Detector</th><th>Whole test set at once (ms/event)</th><th>One event at a time (ms/event)</th></tr>
            </thead>
            <tbody>
              {data.speed.rows.map((r) => (
                <tr key={r.name}>
                  <td>{r.name}</td>
                  <td className="mono">{r.batch}</td>
                  <td className="mono">{r.single}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Card index={3} title={data.forensics.title} text={data.forensics.description}>
        <div style={{ overflowX: "auto" }}>
          <table className="table">
            <thead>
              <tr><th>Records graded</th><th>All scored attack types</th><th>Excluding SYN floods</th></tr>
            </thead>
            <tbody>
              {data.forensics.rows.map((r) => (
                <tr key={r.name}>
                  <td>{r.name}</td>
                  <td className="mono">{r.all}</td>
                  <td className="mono">{r.excluding_neptune}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p style={{ margin: "14px 0 0", color: "var(--muted)", fontSize: 13 }}>▲ {data.forensics.note}</p>
      </Card>

      <Card index={4} title="Limitations">
        <ul style={{ margin: 0, paddingLeft: 18, lineHeight: 1.7, color: "var(--muted)", fontSize: 14 }}>
          {data.limitations.map((l) => <li key={l}>{l}</li>)}
        </ul>
        <p style={{ margin: "14px 0 0", fontSize: 12, color: "var(--muted)" }}>{data.source}</p>
      </Card>
    </div>
  );
}