import { useCallback, useEffect, useState } from "react";
import { apiFetch } from "../api.js";
import { useAuth } from "../auth/AuthProvider.jsx";

export default function Admins() {
  const { user } = useAuth();
  const [users, setUsers] = useState([]);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState("analyst");
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    apiFetch("/users").then(setUsers).catch((e) => setError(e.message));
  }, []);

  useEffect(() => {
    if (user.role === "admin") load();
  }, [load, user.role]);

  if (user.role !== "admin") {
    return (
      <div>
        <h2 style={{ margin: "0 0 16px" }}>Admins</h2>
        <div className="glass" style={{ padding: 32, color: "var(--muted)" }}>
          Only administrators can manage accounts.
        </div>
      </div>
    );
  }

  async function submit(e) {
    e.preventDefault();
    setError("");
    setMessage("");
    setBusy(true);
    try {
      const created = await apiFetch("/users", {
        method: "POST",
        body: JSON.stringify({ username: username.trim(), password, role }),
      });
      setMessage(`Account '${created.username}' created as ${created.role}.`);
      setUsername("");
      setPassword("");
      load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  const tooShort = password.length > 0 && password.length < 8;

  return (
    <div>
      <h2 style={{ margin: "0 0 16px" }}>Admins</h2>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))", gap: 16, alignItems: "start" }}>
        <div className="glass" style={{ overflowX: "auto" }}>
          <table className="table">
            <thead>
              <tr><th>Username</th><th>Role</th><th>Status</th><th>Created</th></tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id}>
                  <td>
                    {u.username}
                    {u.username === user.username && (
                      <span className="badge" style={{ marginLeft: 8, color: "var(--brand)" }}>You</span>
                    )}
                  </td>
                  <td className="mono">{u.role}</td>
                  <td>
                    <span className="badge" style={{ color: u.is_active ? "var(--safe)" : "var(--muted)" }}>
                      <span aria-hidden="true">{u.is_active ? "●" : "○"}</span>
                      {u.is_active ? "Active" : "Disabled"}
                    </span>
                  </td>
                  <td className="mono">{new Date(u.created_at).toLocaleDateString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <form onSubmit={submit} className="glass" style={{ padding: 24 }}>
          <h3 style={{ margin: 0 }}>Create account</h3>

          <label className="label" htmlFor="nu">Username</label>
          <input id="nu" className="input" value={username} onChange={(e) => setUsername(e.target.value)} />

          <label className="label" htmlFor="np">Password (8+ characters)</label>
          <input id="np" className="input" type="password" value={password}
                 onChange={(e) => setPassword(e.target.value)} />
          {tooShort && <div style={{ color: "var(--warn)", fontSize: 12, marginTop: 6 }}>▲ Needs at least 8 characters</div>}

          <label className="label" htmlFor="nr">Role</label>
          <select id="nr" className="input" value={role} onChange={(e) => setRole(e.target.value)}>
            <option value="analyst">Analyst (can review and resolve)</option>
            <option value="admin">Admin (can also manage accounts)</option>
          </select>

          {error && <div className="badge critical" style={{ marginTop: 16 }} role="alert">⬣ {error}</div>}
          {message && <div className="badge low" style={{ marginTop: 16 }} role="status">✓ {message}</div>}

          <button className="btn primary" type="submit"
                  disabled={busy || username.trim().length < 3 || password.length < 8}
                  style={{ width: "100%", marginTop: 20 }}>
            {busy ? "Creating…" : "Create account"}
          </button>
        </form>
      </div>
    </div>
  );
}