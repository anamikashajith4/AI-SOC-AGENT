import { KeyRound, Trash2, UserCheck, UserX } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { apiFetch } from "../api.js";
import { useAuth } from "../auth/AuthProvider.jsx";
import { useToast } from "../components/Toast.jsx";

export default function Admins() {
  const { user } = useAuth();
  const toast = useToast();
  const [users, setUsers] = useState([]);
  const [error, setError] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState("analyst");
  const [creating, setCreating] = useState(false);
  const [dialog, setDialog] = useState(null);
  const [newPw, setNewPw] = useState("");
  const [working, setWorking] = useState(false);

  const load = useCallback(() => {
    apiFetch("/users").then((l) => { setUsers(l); setError(""); }).catch((e) => setError(e.message));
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

  async function change(u, body, message) {
    try {
      await apiFetch(`/users/${u.id}`, { method: "PATCH", body: JSON.stringify(body) });
      toast(message);
      load();
    } catch (e) {
      toast(e.message, "error");
    }
  }

  async function create(e) {
    e.preventDefault();
    setCreating(true);
    try {
      const made = await apiFetch("/users", {
        method: "POST",
        body: JSON.stringify({ username: username.trim(), password, role }),
      });
      toast(`Account '${made.username}' created as ${made.role}`);
      setUsername("");
      setPassword("");
      load();
    } catch (err) {
      toast(err.message, "error");
    } finally {
      setCreating(false);
    }
  }

  async function confirmDialog() {
    setWorking(true);
    try {
      if (dialog.type === "delete") {
        await apiFetch(`/users/${dialog.u.id}`, { method: "DELETE" });
        toast(`Account '${dialog.u.username}' deleted`);
      } else {
        await apiFetch(`/users/${dialog.u.id}/reset-password`, {
          method: "POST",
          body: JSON.stringify({ password: newPw }),
        });
        toast(`Password reset for '${dialog.u.username}'`);
      }
      setDialog(null);
      setNewPw("");
      load();
    } catch (err) {
      toast(err.message, "error");
    } finally {
      setWorking(false);
    }
  }

  const tooShort = password.length > 0 && password.length < 8;

  return (
    <div>
      <h2 style={{ margin: "0 0 16px" }}>Admins</h2>
      {error && <div className="badge critical" role="alert" style={{ marginBottom: 12 }}>{error}</div>}

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(340px, 1fr))", gap: 16, alignItems: "start" }}>
        <div className="glass" style={{ overflowX: "auto", gridColumn: "span 2" }}>
          <table className="table">
            <thead>
              <tr><th>Username</th><th>Role</th><th>Status</th><th>Created</th><th>Actions</th></tr>
            </thead>
            <tbody>
              {users.map((u) => {
                const me = u.username === user.username;
                return (
                  <tr key={u.id} style={{ opacity: u.is_active ? 1 : 0.55 }}>
                    <td>
                      {u.username}
                      {me && <span className="badge" style={{ marginLeft: 8, color: "var(--brand)" }}>You</span>}
                    </td>
                    <td>
                      <select className="input" style={{ width: 120, padding: "6px 8px" }} value={u.role}
                              disabled={me} aria-label={`Role for ${u.username}`}
                              onChange={(e) => change(u, { role: e.target.value }, `${u.username} is now ${e.target.value}`)}>
                        <option value="analyst">analyst</option>
                        <option value="admin">admin</option>
                      </select>
                    </td>
                    <td>
                      <span className="badge" style={{ color: u.is_active ? "var(--safe)" : "var(--muted)" }}>
                        {u.is_active ? "Active" : "Disabled"}
                      </span>
                    </td>
                    <td className="mono">{new Date(u.created_at).toLocaleDateString()}</td>
                    <td>
                      <div style={{ display: "flex", gap: 6 }}>
                        <button className="btn icon-btn" disabled={me}
                                title={u.is_active ? "Disable account" : "Enable account"}
                                aria-label={u.is_active ? "Disable account" : "Enable account"}
                                onClick={() => change(u, { is_active: !u.is_active },
                                  u.is_active ? `${u.username} disabled` : `${u.username} enabled`)}>
                          {u.is_active ? <UserX /> : <UserCheck />}
                        </button>
                        <button className="btn icon-btn" title="Reset password" aria-label="Reset password"
                                onClick={() => { setNewPw(""); setDialog({ type: "reset", u }); }}>
                          <KeyRound />
                        </button>
                        <button className="btn icon-btn danger" disabled={me} title="Delete account"
                                aria-label="Delete account" onClick={() => setDialog({ type: "delete", u })}>
                          <Trash2 />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <form onSubmit={create} className="glass" style={{ padding: 24 }}>
          <h3 style={{ margin: 0 }}>Create account</h3>

          <label className="label" htmlFor="nu">Username</label>
          <input id="nu" className="input" value={username} onChange={(e) => setUsername(e.target.value)} />

          <label className="label" htmlFor="np">Password (8+ characters)</label>
          <input id="np" className="input" type="password" value={password}
                 onChange={(e) => setPassword(e.target.value)} />
          {tooShort && <div style={{ color: "var(--warn)", fontSize: 12, marginTop: 6 }}>Needs at least 8 characters</div>}

          <label className="label" htmlFor="nr">Role</label>
          <select id="nr" className="input" value={role} onChange={(e) => setRole(e.target.value)}>
            <option value="analyst">Analyst (can review and resolve)</option>
            <option value="admin">Admin (can also manage accounts)</option>
          </select>

          <button className="btn primary" type="submit"
                  disabled={creating || username.trim().length < 3 || password.length < 8}
                  style={{ width: "100%", marginTop: 20 }}>
            {creating ? "Creating…" : "Create account"}
          </button>
        </form>
      </div>

      {dialog && (
        <div className="modal-wrap" onClick={() => setDialog(null)}>
          <div className="glass modal" role="dialog" onClick={(e) => e.stopPropagation()}>
            {dialog.type === "delete" ? (
              <>
                <h3 style={{ margin: 0 }}>Delete {dialog.u.username}?</h3>
                <p style={{ color: "var(--muted)", fontSize: 14 }}>
                  This removes the account permanently. If the account has approval history, it can't be deleted, and you should disable it instead.
                </p>
              </>
            ) : (
              <>
                <h3 style={{ margin: 0 }}>Reset password for {dialog.u.username}</h3>
                <label className="label" htmlFor="rp">New password (8+ characters)</label>
                <input id="rp" className="input" type="password" value={newPw} autoFocus
                       onChange={(e) => setNewPw(e.target.value)} />
              </>
            )}
            <div style={{ display: "flex", gap: 8, justifyContent: "flex-end", marginTop: 20 }}>
              <button className="btn" onClick={() => setDialog(null)}>Cancel</button>
              <button className={`btn ${dialog.type === "delete" ? "danger" : "primary"}`}
                      disabled={working || (dialog.type === "reset" && newPw.length < 8)}
                      onClick={confirmDialog}>
                {working ? "Working…" : dialog.type === "delete" ? "Delete account" : "Reset password"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}