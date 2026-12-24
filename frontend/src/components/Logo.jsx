export default function Logo({ size = 30 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 120 120" aria-hidden="true">
      <defs>
        <linearGradient id="logo-grad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#38bdf8" />
          <stop offset="100%" stopColor="#8b5cf6" />
        </linearGradient>
      </defs>
      <path d="M60 8 L104 33 L104 87 L60 112 L16 87 L16 33 Z" fill="none"
            stroke="url(#logo-grad)" strokeWidth="8" strokeLinejoin="round" />
      <circle cx="60" cy="60" r="14" fill="url(#logo-grad)" />
    </svg>
  );
}