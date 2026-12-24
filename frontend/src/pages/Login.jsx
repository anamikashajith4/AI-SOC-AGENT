import { motion } from "framer-motion";
import { useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { useAuth } from "../auth/AuthProvider.jsx";
import { useTheme } from "../theme/ThemeProvider.jsx";

const EASE = [0.22, 1, 0.36, 1];

const FEATURES = [
  ["◉", "Detect", "Anomaly scoring with Isolation Forest, learned from normal traffic only."],
  ["✦", "Explain", "SHAP evidence and clear incident reports for every alert."],
  ["⛨", "Respond", "Actions are proposed by the system and approved by a person."],
];

export default function Login() {
  const { user, login } = useAuth();
  const { theme, toggle } = useTheme();
  const navigate = useNavigate();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice] = useState(() => sessionStorage.getItem("session_notice") || "");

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
    <div className="login-page">
      <button className="btn" onClick={toggle} style={{ position: "fixed", top: 20, right: 20, zIndex: 10 }}>
        {theme === "dark" ? "☀ Light" : "🌙 Dark"}
      </button>

      <section className="login-left">
        <motion.div initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.8, ease: EASE }}>
          <h1 className="gradient-text" style={{ fontSize: 56, margin: 0, fontWeight: 700 }}>ThreatMind</h1>
          <p style={{ color: "var(--muted)", fontSize: 18, margin: "8px 0 0", maxWidth: 440 }}>
            A multi-agent security operations assistant that detects, investigates and responds to network threats.
          </p>
        </motion.div>

        {FEATURES.map(([icon, title, text], i) => (
          <motion.div key={title} className="login-feature"
            initial={{ opacity: 0, x: -18 }} animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.3 + i * 0.15, duration: 0.7, ease: EASE }}>
            <span className="login-icon" aria-hidden="true">{icon}</span>
            <div>
              <div style={{ fontWeight: 600 }}>{title}</div>
              <div style={{ color: "var(--muted)", fontSize: 14, maxWidth: 380 }}>{text}</div>
            </div>
          </motion.div>
        ))}

        <div style={{ color: "var(--muted)", fontSize: 12 }}>
          Demonstration system · simulated NSL-KDD network traffic
        </div>
      </section>

      <section className="login-right">
        <motion.form onSubmit={submit} className="glass"
          style={{ width: "min(400px, 100%)", padding: 32 }}
          initial={{ opacity: 0, y: 24, scale: 0.98 }}
          animate={error ? { opacity: 1, y: 0, scale: 1, x: [0, -8, 8, -6, 6, 0] } : { opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: error ? 0.4 : 0.7, ease: EASE }}>
          <h2 style={{ margin: 0, fontSize: 24 }}>Sign in</h2>
          <p style={{ color: "var(--muted)", margin: "4px 0 0", fontSize: 14 }}>
            Use your analyst or administrator account.
          </p>

          <label className="label" htmlFor="u">Username</label>
          <input id="u" className="input" value={username} autoFocus autoComplete="username"
                 onChange={(e) => setUsername(e.target.value)} />

          <label className="label" htmlFor="p">Password</label>
          <div className="pw-wrap">
            <input id="p" className="input" type={show ? "text" : "password"} value={password}
                   autoComplete="current-password" style={{ paddingRight: 56 }}
                   onChange={(e) => setPassword(e.target.value)} />
            <button type="button" className="pw-toggle" onClick={() => setShow((s) => !s)}>
              {show ? "Hide" : "Show"}
            </button>
          </div>
          {notice && !error && (
            <div className="badge medium" style={{ marginTop: 16 }} role="status">{notice}</div>
          )}
          {error && (
            <div className="badge critical" style={{ marginTop: 16 }} role="alert">⬣ {error}</div>
          )}

          <button className="btn primary" type="submit" disabled={busy || !username || !password}
                  style={{ width: "100%", marginTop: 22, padding: "11px 14px" }}>
            {busy ? "Signing in…" : "Sign in"}
          </button>
        </motion.form>
      </section>
    </div>
  );
}