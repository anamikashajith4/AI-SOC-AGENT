export default function Placeholder({ title, note }) {
  return (
    <div>
      <h2 style={{ margin: "0 0 16px" }}>{title}</h2>
      <div className="glass" style={{ padding: 32, color: "var(--muted)" }}>
        {note}
      </div>
    </div>
  );
}