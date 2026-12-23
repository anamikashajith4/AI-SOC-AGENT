import { motion } from "framer-motion";
import { useEffect } from "react";

const EASE = [0.22, 1, 0.36, 1];
const DURATION = 5200;

export default function Intro({ onDone }) {
  useEffect(() => {
    const timer = setTimeout(onDone, DURATION);
    const onKey = () => onDone();
    window.addEventListener("keydown", onKey);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("keydown", onKey);
    };
  }, [onDone]);

  return (
    <motion.div
      className="intro"
      initial={{ opacity: 1 }}
      exit={{ opacity: 0, scale: 1.04, filter: "blur(8px)" }}
      transition={{ duration: 0.7, ease: EASE }}
      onClick={onDone}
    >
      <div className="intro-grid" />
      <div className="intro-glow" />

      <button className="btn intro-skip"
              onClick={(e) => { e.stopPropagation(); onDone(); }}>
        Skip
      </button>

      <div className="intro-center">
        <svg width="132" height="132" viewBox="0 0 120 120" aria-hidden="true" style={{ overflow: "visible" }}>
          <defs>
            <linearGradient id="tm-grad" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#38bdf8" />
              <stop offset="100%" stopColor="#8b5cf6" />
            </linearGradient>
          </defs>

          {[0, 1, 2].map((i) => (
            <motion.circle key={i} cx="60" cy="60" r="14" fill="none"
              stroke="url(#tm-grad)" strokeWidth="1.5"
              initial={{ r: 14, opacity: 0 }}
              animate={{ r: 58, opacity: [0, 0.55, 0] }}
              transition={{ duration: 3.2, repeat: Infinity, delay: 1.4 + i * 1.05, ease: "easeOut" }}
            />
          ))}

          <motion.path
            d="M60 8 L104 33 L104 87 L60 112 L16 87 L16 33 Z"
            fill="none" stroke="url(#tm-grad)" strokeWidth="3" strokeLinejoin="round"
            initial={{ pathLength: 0, opacity: 0 }}
            animate={{ pathLength: 1, opacity: 1 }}
            transition={{ duration: 1.5, ease: EASE }}
          />
          <motion.circle cx="60" cy="60" r="12" fill="url(#tm-grad)"
            initial={{ scale: 0, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ delay: 0.9, duration: 0.7, ease: EASE }}
            style={{ transformOrigin: "60px 60px" }}
          />
        </svg>

        <motion.h1
          className="intro-name gradient-text"
          initial={{ opacity: 0, y: 14, filter: "blur(12px)", letterSpacing: "0.35em" }}
          animate={{ opacity: 1, y: 0, filter: "blur(0px)", letterSpacing: "-0.02em" }}
          transition={{ delay: 0.9, duration: 1.3, ease: EASE }}
        >
          ThreatMind
        </motion.h1>

        <motion.p className="intro-tag"
          initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 1.9, duration: 0.8, ease: EASE }}>
          Autonomous security monitoring
        </motion.p>

        <motion.div className="intro-chips"
          initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 2.6, duration: 0.8, ease: EASE }}>
          <span className="badge" style={{ color: "var(--brand)" }}>◉ Detect</span>
          <span className="badge" style={{ color: "var(--brand-2)" }}>✦ Explain</span>
          <span className="badge" style={{ color: "var(--safe)" }}>⛨ Respond</span>
        </motion.div>

        <motion.div className="intro-hint"
          initial={{ opacity: 0 }} animate={{ opacity: [0, 1, 0.5, 1] }}
          transition={{ delay: 3.4, duration: 1.6 }}>
          Click or press any key to continue
        </motion.div>
      </div>

      <motion.div className="intro-progress"
        initial={{ scaleX: 0 }} animate={{ scaleX: 1 }}
        transition={{ duration: DURATION / 1000, ease: "linear" }} />
    </motion.div>
  );
}