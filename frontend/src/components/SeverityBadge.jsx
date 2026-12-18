const ICONS = { low: "●", medium: "▲", high: "◆", critical: "⬣" };
const LABELS = { low: "Low", medium: "Medium", high: "High", critical: "Critical" };

export default function SeverityBadge({ level }) {
  return (
    <span className={`badge ${level}`}>
      <span aria-hidden="true">{ICONS[level] ?? "●"}</span>
      {LABELS[level] ?? level}
    </span>
  );
}