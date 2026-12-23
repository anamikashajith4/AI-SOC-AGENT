import { animate } from "framer-motion";
import { useEffect, useRef, useState } from "react";

export default function CountUp({ value }) {
  const [shown, setShown] = useState(0);
  const from = useRef(0);

  useEffect(() => {
    const controls = animate(from.current, value, {
      duration: 0.9,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (v) => {
        from.current = v;
        setShown(v);
      },
    });
    return () => controls.stop();
  }, [value]);

  return <>{Math.round(shown).toLocaleString()}</>;
}