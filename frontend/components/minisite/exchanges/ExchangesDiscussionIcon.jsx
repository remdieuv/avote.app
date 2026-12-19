/**
 * Icône de discussion, trait aligné sur les icônes du mini-site.
 * @param {{ size?: number }} props
 */
export function ExchangesDiscussionIcon({ size = 18 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M5 6.5h14a1.5 1.5 0 0 1 1.5 1.5v7a1.5 1.5 0 0 1-1.5 1.5H10l-4 3v-3H5A1.5 1.5 0 0 1 3.5 15V8A1.5 1.5 0 0 1 5 6.5Z"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/**
 * Cadre commun des espaces de discussion.
 * @param {string} accent
 */
export function exchangesDiscussionFrameStyle(accent = "#0f766e") {
  return {
    marginTop: "0.85rem",
    padding: "0.85rem 0.9rem 1rem",
    minWidth: 0,
    maxWidth: "100%",
    boxSizing: "border-box",
    borderRadius: 16,
    border: `1px solid color-mix(in srgb, ${accent} 22%, rgba(15,23,42,0.08))`,
    background: `color-mix(in srgb, ${accent} 6%, #fff)`,
  };
}
