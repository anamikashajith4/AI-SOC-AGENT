import { useTheme } from "./theme/ThemeProvider.jsx";

const SEV = { low: "● Low", medium: "▲ Medium", high: "▲ High", critical: "⬣ Critical" };

export default function Preview() {
  const { theme, toggle } = useTheme();
  return (
    <div style={{ maxWidth: 900, margin: "0 auto", padding: 32 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <h1 className="gradient-text" style={{ fontSize: 40, margin: 0 }}>ThreatMind</h1>
        <button className="btn" onClick={toggle}>
          {theme === "dark" ? "☀ Light mode" : "🌙 Dark mode"}
        </button>
      </div>
      <p style={{ color: "var(--muted)" }}>Autonomous security monitoring</p>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 16, marginTop: 24 }}>
        {[["Logs processed", "3,422"], ["Flagged", "899"], ["Open incidents", "26"]].map(([k, v]) => (
          <div key={k} className="glass" style={{ padding: 20 }}>
            <div style={{ color: "var(--muted)", fontSize: 13 }}>{k}</div>
            <div className="mono" style={{ fontSize: 30, marginTop: 6 }}>{v}</div>
          </div>
        ))}
      </div>

      <div className="glass" style={{ padding: 20, marginTop: 16, display: "flex", gap: 10 }}>
        {Object.entries(SEV).map(([k, label]) => (
          <span key={k} className={`badge ${k}`}>{label}</span>
        ))}
      </div>
    </div>
  );
}