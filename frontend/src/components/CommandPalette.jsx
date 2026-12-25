import { AnimatePresence, motion } from "framer-motion";
import {
  Activity, LayoutDashboard, LogOut, Moon, Search, ShieldAlert, ShieldCheck, Sparkles, Sun, Users,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../auth/AuthProvider.jsx";
import { useTheme } from "../theme/ThemeProvider.jsx";

export default function CommandPalette({ open, onClose }) {
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const { theme, toggle } = useTheme();
  const [query, setQuery] = useState("");
  const [index, setIndex] = useState(0);
  const inputRef = useRef(null);

  useEffect(() => {
    if (open) {
      setQuery("");
      setIndex(0);
      setTimeout(() => inputRef.current?.focus(), 30);
    }
  }, [open]);

  const items = useMemo(() => {
    const go = (to) => () => navigate(to);
    const all = [
      { label: "Overview", hint: "Page", Icon: LayoutDashboard, run: go("/") },
      { label: "Live Alerts", hint: "Page", Icon: Activity, run: go("/alerts") },
      { label: "Incidents", hint: "Page", Icon: ShieldAlert, run: go("/incidents") },
      { label: "Response Center", hint: "Page", Icon: ShieldCheck, run: go("/response") },
      { label: "AI Analyst", hint: "Page", Icon: Sparkles, run: go("/analyst") },
      { label: "Admins", hint: "Page", Icon: Users, run: go("/admins"), adminOnly: true },
      { label: theme === "dark" ? "Switch to light mode" : "Switch to dark mode", hint: "Action",
        Icon: theme === "dark" ? Sun : Moon, run: toggle },
      { label: "Sign out", hint: "Action", Icon: LogOut, run: logout },
    ].filter((i) => !i.adminOnly || user.role === "admin");

    const q = query.trim().toLowerCase();
    const found = all.filter((i) => i.label.toLowerCase().includes(q));
    const m = q.match(/^(?:inc-?)?(\d+)$/);
    if (m) found.unshift({ label: `Open INC-${m[1]}`, hint: "Incident", Icon: ShieldAlert, run: go(`/incidents?open=${m[1]}`) });
    return found;
  }, [query, theme, user.role, navigate, toggle, logout]);

  function choose(item) {
    onClose();
    item?.run();
  }

  function onKeyDown(e) {
    if (e.key === "ArrowDown") { e.preventDefault(); setIndex((i) => Math.min(i + 1, items.length - 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setIndex((i) => Math.max(i - 1, 0)); }
    else if (e.key === "Enter") { e.preventDefault(); choose(items[index]); }
    else if (e.key === "Escape") { onClose(); }
  }

  return (
    <AnimatePresence>
      {open && (
        <motion.div className="palette-wrap" onClick={onClose}
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }}>
          <motion.div className="glass palette" role="dialog" aria-label="Command palette"
            onClick={(e) => e.stopPropagation()}
            initial={{ opacity: 0, y: -14, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}>
            <div className="palette-input">
              <Search size={18} aria-hidden="true" />
              <input ref={inputRef} value={query} placeholder="Search pages, actions, or type an incident number"
                     onChange={(e) => { setQuery(e.target.value); setIndex(0); }} onKeyDown={onKeyDown} />
              <kbd>Esc</kbd>
            </div>
            <div style={{ maxHeight: 320, overflowY: "auto", padding: "6px 0" }}>
              {items.length === 0 && <div style={{ padding: 20, color: "var(--muted)" }}>No results</div>}
              {items.map((item, i) => (
                <div key={item.label} className={`palette-item ${i === index ? "active" : ""}`}
                     onMouseEnter={() => setIndex(i)} onClick={() => choose(item)}>
                  <item.Icon aria-hidden="true" />
                  <span style={{ flex: 1 }}>{item.label}</span>
                  <span style={{ fontSize: 12, color: "var(--muted)" }}>{item.hint}</span>
                </div>
              ))}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}