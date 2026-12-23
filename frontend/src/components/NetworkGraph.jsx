import { motion } from "framer-motion";

const W = 620;
const H = 380;
const HUB = { x: W / 2, y: H / 2 };
const COLOR = {
  critical: "var(--danger)",
  high: "var(--high)",
  medium: "var(--warn)",
  low: "var(--safe)",
};

export default function NetworkGraph({ sources }) {
  const sorted = [...sources].sort((a, b) => a.ip.localeCompare(b.ip));
  const n = sorted.length;
  const nodes = sorted.map((s, i) => {
    const angle = (i / Math.max(n, 1)) * Math.PI * 2 - Math.PI / 2;
    return {
      ...s,
      x: HUB.x + Math.cos(angle) * W * 0.36,
      y: HUB.y + Math.sin(angle) * H * 0.34,
    };
  });

  return (
    <svg viewBox={`0 0 ${W} ${H}`} style={{ width: "100%", height: "auto", display: "block" }}
         role="img" aria-label="Hosts seen in the last five minutes, with pulses on flagged traffic">
      {nodes.map((nd) => (
        <line key={`l-${nd.ip}`} x1={nd.x} y1={nd.y} x2={HUB.x} y2={HUB.y}
              style={{ stroke: "var(--border)" }} strokeWidth="1.5" />
      ))}

      {nodes.filter((nd) => nd.flagged > 0).flatMap((nd, i) =>
        [0, 1].map((k) => (
          <motion.circle key={`p-${nd.ip}-${k}`} r="3.5" style={{ fill: COLOR[nd.worst] }}
            initial={{ cx: nd.x, cy: nd.y, opacity: 0 }}
            animate={{ cx: [nd.x, HUB.x], cy: [nd.y, HUB.y], opacity: [0, 1, 1, 0] }}
            transition={{ duration: 2.2, repeat: Infinity, delay: (i % 5) * 0.35 + k * 1.1, ease: "easeIn" }} />
        ))
      )}

      <motion.circle cx={HUB.x} cy={HUB.y} style={{ stroke: "var(--brand)", fill: "none" }}
        strokeWidth="1.5"
        initial={{ r: 26, opacity: 0.6 }} animate={{ r: 48, opacity: 0 }}
        transition={{ duration: 2.6, repeat: Infinity, ease: "easeOut" }} />
      <circle cx={HUB.x} cy={HUB.y} r="26" style={{ fill: "var(--brand)", opacity: 0.18 }} />
      <circle cx={HUB.x} cy={HUB.y} r="14" style={{ fill: "var(--brand)" }} />
      <text x={HUB.x} y={HUB.y + 46} textAnchor="middle" fontSize="11"
            style={{ fill: "var(--muted)" }}>Protected network</text>

      {nodes.map((nd) => {
        const r = 7 + Math.min(nd.flagged, 12) * 0.6;
        return (
          <g key={nd.ip}>
            <circle cx={nd.x} cy={nd.y} r={r}
              style={{ fill: nd.flagged > 0 ? COLOR[nd.worst] : "var(--muted)", opacity: nd.flagged > 0 ? 1 : 0.55 }} />
            <text x={nd.x} y={nd.y + r + 13} textAnchor="middle" fontSize="10" className="mono"
                  style={{ fill: "var(--muted)" }}>
              {nd.ip}{nd.flagged > 0 ? ` · ${nd.flagged} flagged` : ""}
            </text>
          </g>
        );
      })}
    </svg>
  );
}