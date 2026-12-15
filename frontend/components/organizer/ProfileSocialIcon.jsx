/**
 * Icônes réseaux (mêmes tracés que mini-site À propos) — Lot 2 bis.
 * @param {{ network: string; size?: number }} props
 */
export function ProfileSocialIcon({ network, size = 18 }) {
  const key = String(network || "")
    .trim()
    .toLowerCase();
  const common = {
    width: size,
    height: size,
    viewBox: "0 0 24 24",
    fill: "currentColor",
    "aria-hidden": true,
  };
  switch (key) {
    case "facebook":
      return (
        <svg {...common}>
          <path d="M14.5 8.5V7.2c0-.7.5-1.2 1.2-1.2H17V3.5h-2.1C12.6 3.5 11 5 11 7.2v1.3H9V11h2v9.5h3.5V11H17l.5-2.5h-3Z" />
        </svg>
      );
    case "instagram":
      return (
        <svg {...common} fill="none" stroke="currentColor" strokeWidth="1.75">
          <rect x="4" y="4" width="16" height="16" rx="4.5" />
          <circle cx="12" cy="12" r="3.6" />
          <circle cx="17.2" cy="6.8" r="1" fill="currentColor" stroke="none" />
        </svg>
      );
    case "linkedin":
      return (
        <svg {...common}>
          <path d="M6.4 9.2H3.7V20h2.7V9.2ZM5.05 4A1.55 1.55 0 1 0 5.06 7.1 1.55 1.55 0 0 0 5.05 4ZM20.3 20h-2.7v-5.5c0-1.55-.55-2.4-1.75-2.4-1.05 0-1.65.7-1.9 1.35-.1.25-.1.6-.1.95V20H11.1s.05-9.6 0-10.8h2.7v1.75c.45-.7 1.25-1.95 3.2-1.95 2.25 0 3.3 1.45 3.3 4.35V20Z" />
        </svg>
      );
    case "x":
      return (
        <svg {...common}>
          <path d="M17.6 3.5h2.6l-5.7 6.5 6.7 10.5h-5.3l-4.1-6.3-4.8 6.3H4.4l6.1-7L3.9 3.5h5.4l3.7 5.7 4.6-5.7Zm-.9 15.3h1.4L7.4 5.1H5.9l10.8 13.7Z" />
        </svg>
      );
    case "youtube":
      return (
        <svg {...common}>
          <path d="M21.5 8.1a2.7 2.7 0 0 0-1.9-1.9C17.8 5.8 12 5.8 12 5.8s-5.8 0-7.6.4A2.7 2.7 0 0 0 2.5 8.1 28.4 28.4 0 0 0 2.1 12a28.4 28.4 0 0 0 .4 3.9 2.7 2.7 0 0 0 1.9 1.9c1.8.4 7.6.4 7.6.4s5.8 0 7.6-.4a2.7 2.7 0 0 0 1.9-1.9 28.4 28.4 0 0 0 .4-3.9 28.4 28.4 0 0 0-.4-3.9ZM10.2 15.1V8.9L15.5 12l-5.3 3.1Z" />
        </svg>
      );
    case "tiktok":
      return (
        <svg {...common}>
          <path d="M16.4 4.2c.6 1.6 1.8 2.8 3.4 3.3v2.5c-1.3-.05-2.5-.4-3.6-1.05v5.4c0 3.2-2.6 5.7-5.8 5.7S4.6 17.55 4.6 14.4s2.6-5.7 5.8-5.7c.3 0 .6 0 .9.1v2.7c-.3-.1-.6-.15-.9-.15-1.7 0-3.1 1.4-3.1 3.05s1.4 3.05 3.1 3.05 3.1-1.35 3.1-3.05V4.2h2.9Z" />
        </svg>
      );
    default:
      return (
        <svg {...common} fill="none" stroke="currentColor" strokeWidth="1.75">
          <circle cx="12" cy="12" r="8.25" />
          <path d="M3.75 12h16.5M12 3.75c2.4 2.6 2.4 13.9 0 16.5M12 3.75c-2.4 2.6-2.4 13.9 0 16.5" />
        </svg>
      );
  }
}
