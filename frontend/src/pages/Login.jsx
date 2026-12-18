import { useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { useAuth } from "../auth/AuthProvider.jsx";
import { useTheme } from "../theme/ThemeProvider.jsx";

export default function Login() {
  const { user, login } = useAuth();
  const { theme, toggle } = useTheme();
  const navigate = useNavigate();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to="/" replace />;

  async function submit(e) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      await login(username, password);
      navigate("/", { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 24 }}>
      <button className="btn" onClick={toggle} style={{ position: "fixed", top: 20, right: 20 }}>
        {theme === "dark" ? "☀ Light" : "🌙 Dark"}
      </button>

      <form onSubmit={submit} className="glass" style={{ width: 380, padding: 32 }}>
        <h1 className="gradient-text" style={{ fontSize: 36, margin: 0 }}>ThreatMind</h1>
        <p style={{ color: "var(--muted)", marginTop: 4 }}>Autonomous security monitoring</p>

        <label className="label">Username</label>
        <input className="input" value={username} autoFocus
               onChange={(e) => setUsername(e.target.value)} />

        <label className="label">Password</label>
        <input className="input" type="password" value={password}
               onChange={(e) => setPassword(e.target.value)} />

        {error && (
          <div className="badge critical" style={{ marginTop: 16 }} role="alert">⬣ {error}</div>
        )}

        <button className="btn primary" type="submit" disabled={busy || !username || !password}
                style={{ width: "100%", marginTop: 20 }}>
          {busy ? "Signing in…" : "Sign in"}
        </button>
      </form>
    </div>
  );
}