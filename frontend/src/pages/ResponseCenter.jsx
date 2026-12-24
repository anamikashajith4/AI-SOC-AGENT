import { Check, Play, Undo2, X } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { apiFetch } from "../api.js";
import { useToast } from "../components/Toast.jsx";

const ACTION_LABEL = {
  block_ip: "Block source IP",
  isolate_host: "Isolate host",
  notify: "Notify administrator",
  log_only: "Log for monitoring",
};

const DONE = {
  approve: "Action approved",
  reject: "Action rejected",
  execute: "Executed in the sandbox",
  rollback: "Action rolled back",
};

function Section({ title, count, children }) {
  return (
    <section style={{ marginTop: 28 }}>
      <h3 style={{ margin: "0 0 12px" }}>
        {title} <span style={{ color: "var(--muted)", fontWeight: 400 }}>({count})</span>
      </h3>
      {children}
    </section>
  );
}

function Empty({ text }) {
  return <div className="glass" style={{ padding: 20, color: "var(--muted)" }}>{text}</div>;
}

function ActionCard({ a, buttons }) {
  return (
    <div className="glass" style={{ padding: 16, display: "flex", justifyContent: "space-between", gap: 16, flexWrap: "wrap", alignItems: "center" }}>
      <div style={{ minWidth: 0 }}>
        <div>
          <b>{ACTION_LABEL[a.action_type] ?? a.action_type}</b> on{" "}
          <span className="mono">{a.target}</span>
          <span style={{ color: "var(--muted)" }}> · INC-{a.incident_id}</span>
        </div>
        <div style={{ color: "var(--muted)", fontSize: 13, marginTop: 4 }}>{a.reason}</div>
      </div>
      <div style={{ display: "flex", gap: 8 }}>{buttons}</div>
    </div>
  );
}

export default function ResponseCenter() {
  const toast = useToast();
  const [actions, setActions] = useState([]);
  const [blocked, setBlocked] = useState([]);
  const [audit, setAudit] = useState([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(null);

  const load = useCallback(async () => {
    try {
      const [a, b, l] = await Promise.all([
        apiFetch("/actions?limit=200"),
        apiFetch("/sandbox/blocked"),
        apiFetch("/audit?limit=50"),
      ]);
      setActions(a);
      setBlocked(b);
      setAudit(l);
      setError("");
    } catch (e) {
      setError(e.message);
    }
  }, []);

  useEffect(() => {
    load();
    const timer = setInterval(load, 5000);
    return () => clearInterval(timer);
  }, [load]);

  async function act(id, verb) {
    setBusy(`${id}:${verb}`);
    try {
      await apiFetch(`/actions/${id}/${verb}`, { method: "POST", body: "{}" });
      toast(DONE[verb]);
      await load();
    } catch (e) {
      toast(e.message, "error");
    } finally {
      setBusy(null);
    }
  }

  const pending = actions.filter((a) => a.status === "proposed");
  const approved = actions.filter((a) => a.status === "approved");

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12 }}>
        <h2 style={{ margin: 0 }}>Response Center</h2>
        <span className="badge" style={{ color: "var(--warn)" }}>Sandbox mode: no real systems are changed</span>
      </div>
      {error && <div className="badge critical" role="alert" style={{ marginTop: 12 }}>⬣ {error}</div>}

      <Section title="Awaiting your decision" count={pending.length}>
        {pending.length === 0 ? (
          <Empty text="Nothing is waiting. Propose a response from an incident review." />
        ) : (
          <div style={{ display: "grid", gap: 10 }}>
            {pending.map((a) => (
              <ActionCard key={a.id} a={a} buttons={
                <>
                  <button className="btn primary" disabled={busy !== null} onClick={() => act(a.id, "approve")}>
                    <Check size={15} style={{ verticalAlign: -3, marginRight: 4 }} />
                    {busy === `${a.id}:approve` ? "…" : "Approve"}
                  </button>
                  <button className="btn" disabled={busy !== null} onClick={() => act(a.id, "reject")}>
                    <X size={15} style={{ verticalAlign: -3, marginRight: 4 }} />
                    {busy === `${a.id}:reject` ? "…" : "Reject"}
                  </button>
                </>
              } />
            ))}
          </div>
        )}
      </Section>

      <Section title="Approved, ready to execute" count={approved.length}>
        {approved.length === 0 ? (
          <Empty text="No approved actions are waiting to run." />
        ) : (
          <div style={{ display: "grid", gap: 10 }}>
            {approved.map((a) => (
              <ActionCard key={a.id} a={a} buttons={
                <button className="btn primary" disabled={busy !== null} onClick={() => act(a.id, "execute")}>
                  <Play size={15} style={{ verticalAlign: -3, marginRight: 4 }} />
                  {busy === `${a.id}:execute` ? "…" : "Execute (sandbox)"}
                </button>
              } />
            ))}
          </div>
        )}
      </Section>

      <Section title="Active blocks (sandbox)" count={blocked.length}>
        {blocked.length === 0 ? (
          <Empty text="No active blocks." />
        ) : (
          <div className="glass" style={{ overflowX: "auto" }}>
            <table className="table">
              <thead>
                <tr><th>Action</th><th>Target</th><th>Incident</th><th>Executed</th><th>Expires</th><th></th></tr>
              </thead>
              <tbody>
                {blocked.map((b) => (
                  <tr key={b.action_id}>
                    <td>{ACTION_LABEL[b.action_type] ?? b.action_type}</td>
                    <td className="mono">{b.target}</td>
                    <td className="mono">INC-{b.incident_id}</td>
                    <td className="mono">{new Date(b.executed_at).toLocaleTimeString()}</td>
                    <td className="mono">{new Date(b.expires_at).toLocaleTimeString()}</td>
                    <td>
                      <button className="btn" disabled={busy !== null} onClick={() => act(b.action_id, "rollback")}>
                        <Undo2 size={15} style={{ verticalAlign: -3, marginRight: 4 }} />
                        {busy === `${b.action_id}:rollback` ? "…" : "Roll back"}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Section>

      <Section title="Audit trail" count={audit.length}>
        {audit.length === 0 ? (
          <Empty text="No audit entries yet." />
        ) : (
          <div className="glass table-scroll">
            <table className="table">
              <thead>
                <tr><th>Time</th><th>Who</th><th>Event</th><th>Item</th><th>Details</th></tr>
              </thead>
              <tbody>
                {audit.map((r) => (
                  <tr key={r.id}>
                    <td className="mono">{new Date(r.timestamp).toLocaleTimeString()}</td>
                    <td>{r.actor}</td>
                    <td className="mono">{r.event_type}</td>
                    <td className="mono">{r.entity_type} {r.entity_id ?? ""}</td>
                    <td className="mono" style={{ color: "var(--muted)", maxWidth: 360, overflow: "hidden", textOverflow: "ellipsis" }}>
                      {JSON.stringify(r.details)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Section>
    </div>
  );
}