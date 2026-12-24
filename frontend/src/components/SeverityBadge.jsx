import { Circle, Diamond, OctagonAlert, TriangleAlert } from "lucide-react";

const ICONS = { low: Circle, medium: TriangleAlert, high: Diamond, critical: OctagonAlert };
const LABELS = { low: "Low", medium: "Medium", high: "High", critical: "Critical" };

export default function SeverityBadge({ level }) {
  const Icon = ICONS[level] ?? Circle;
  return (
    <span className={`badge ${level}`}>
      <Icon aria-hidden="true" />
      {LABELS[level] ?? level}
    </span>
  );
}