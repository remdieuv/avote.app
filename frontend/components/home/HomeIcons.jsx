/**
 * Icônes homogènes HOME.5 — trait unique, couleur héritée.
 * @param {{ name: string }} props
 */
export function HomeIcon({ name }) {
  const common = {
    width: 22,
    height: 22,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.8,
    strokeLinecap: "round",
    strokeLinejoin: "round",
    "aria-hidden": true,
  };

  if (name === "quiz") {
    return (
      <svg {...common}>
        <circle cx="12" cy="12" r="9" />
        <path d="M9.5 9.5a2.5 2.5 0 1 1 3.6 2.2c-.7.4-1.1.9-1.1 1.8" />
        <circle cx="12" cy="17" r="0.7" fill="currentColor" stroke="none" />
      </svg>
    );
  }
  if (name === "contest") {
    return (
      <svg {...common}>
        <path d="M8 4h8v3a4 4 0 0 1-8 0V4z" />
        <path d="M8 5H5a2 2 0 0 0 2 3" />
        <path d="M16 5h3a2 2 0 0 1-2 3" />
        <path d="M12 11v3" />
        <path d="M9 20h6" />
        <path d="M10 14h4v3a1 1 0 0 1-1 1h-2a1 1 0 0 1-1-1v-3z" />
      </svg>
    );
  }
  if (name === "lead") {
    return (
      <svg {...common}>
        <path d="M16 21v-2a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v2" />
        <circle cx="9.5" cy="7" r="3.5" />
        <path d="M19 8v6" />
        <path d="M22 11h-6" />
      </svg>
    );
  }
  if (name === "exchanges") {
    return (
      <svg {...common}>
        <path d="M21 12a8 8 0 0 1-8 8H7l-4 3V12a8 8 0 0 1 8-8h2a8 8 0 0 1 8 8z" />
      </svg>
    );
  }
  if (name === "vote") {
    return (
      <svg {...common}>
        <path d="M9 11l2 2 4-4" />
        <path d="M5 5h14v14H5z" />
      </svg>
    );
  }
  return (
    <svg {...common}>
      <path d="M4 19V9" />
      <path d="M10 19V5" />
      <path d="M16 19v-7" />
      <path d="M22 19V8" />
    </svg>
  );
}
