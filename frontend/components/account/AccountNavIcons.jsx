/** Icônes homogènes espace personnel (sidebar, rail, menu Mon compte). */

const stroke = {
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.8,
  strokeLinecap: "round",
  strokeLinejoin: "round",
};

function Svg({ size = 18, children }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden>
      {children}
    </svg>
  );
}

export function IconAccountOverview({ size = 18 }) {
  return (
    <Svg size={size}>
      <rect x="3.5" y="3.5" width="7.5" height="7.5" rx="1.8" {...stroke} />
      <rect x="13" y="3.5" width="7.5" height="7.5" rx="1.8" {...stroke} />
      <rect x="3.5" y="13" width="7.5" height="7.5" rx="1.8" {...stroke} />
      <rect x="13" y="13" width="7.5" height="7.5" rx="1.8" {...stroke} />
    </Svg>
  );
}

export function IconAccountInfo({ size = 18 }) {
  return (
    <Svg size={size}>
      <circle cx="12" cy="8" r="3.2" {...stroke} />
      <path d="M5.5 19.2c.9-3.4 3.1-5.1 6.5-5.1s5.6 1.7 6.5 5.1" {...stroke} />
    </Svg>
  );
}

export function IconAccountProfiles({ size = 18 }) {
  return (
    <Svg size={size}>
      <circle cx="9" cy="9" r="3" {...stroke} />
      <path d="M3.8 19c.55-3 2.6-4.6 5.2-4.6" {...stroke} />
      <circle cx="16.5" cy="9.2" r="2.4" {...stroke} />
      <path d="M13.2 19c.4-2.2 1.8-3.5 3.8-3.5 1.1 0 2.1.4 2.8 1.1" {...stroke} />
    </Svg>
  );
}

export function IconAccountActivations({ size = 18 }) {
  return (
    <Svg size={size}>
      <path d="M13 3.5 6.5 13.2h5.2L11 20.5 17.5 10.8h-5.2L13 3.5Z" {...stroke} />
    </Svg>
  );
}

export function IconAccountPurchases({ size = 18 }) {
  return (
    <Svg size={size}>
      <rect x="4" y="5.5" width="16" height="13" rx="2.2" {...stroke} />
      <path d="M4 10h16" {...stroke} />
      <path d="M8 14.2h3.2" {...stroke} />
    </Svg>
  );
}

export function IconAccountSecurity({ size = 18 }) {
  return (
    <Svg size={size}>
      <rect x="7" y="11" width="10" height="8.5" rx="1.8" {...stroke} />
      <path d="M9 11V8.2a3 3 0 0 1 6 0V11" {...stroke} />
      <circle cx="12" cy="15.2" r="1.1" {...stroke} />
    </Svg>
  );
}

export function IconAccountFavorites({ size = 18 }) {
  return (
    <Svg size={size}>
      <path d="M12 19.2 5.8 13.4a4.1 4.1 0 0 1 5.8-5.8L12 8l.4-.4a4.1 4.1 0 0 1 5.8 5.8L12 19.2Z" {...stroke} />
    </Svg>
  );
}

export function IconAccountParticipations({ size = 18 }) {
  return (
    <Svg size={size}>
      <rect x="4" y="5" width="16" height="14" rx="2" {...stroke} />
      <path d="M8 10.2h8M8 13.8h5.5" {...stroke} />
    </Svg>
  );
}

export function IconAccountInvitations({ size = 18 }) {
  return (
    <Svg size={size}>
      <rect x="3.5" y="6" width="17" height="12" rx="2" {...stroke} />
      <path d="M4.2 7.2 12 12.4 19.8 7.2" {...stroke} />
    </Svg>
  );
}

export function IconAccountContributions({ size = 18 }) {
  return (
    <Svg size={size}>
      <path d="M5 6.5h14v9.2H9.2L5 19.2V6.5Z" {...stroke} />
      <path d="M8.2 10.2h7.6M8.2 13h5" {...stroke} />
    </Svg>
  );
}

export function IconAccountFollowing({ size = 18 }) {
  return (
    <Svg size={size}>
      <path
        d="M12 4.4 13.9 9l4.9.4-3.7 3.2 1.1 4.8L12 15.3 7.8 17.4l1.1-4.8L5.2 9.4 10.1 9 12 4.4Z"
        {...stroke}
      />
    </Svg>
  );
}

export function IconAccountTemplates({ size = 18 }) {
  return (
    <Svg size={size}>
      <rect x="4" y="3.5" width="11" height="14" rx="1.8" {...stroke} />
      <path d="M15 7.5h5v12.2a1.8 1.8 0 0 1-1.8 1.8H9" {...stroke} />
      <path d="M7 8h5M7 11.5h5M7 15h3.5" {...stroke} />
    </Svg>
  );
}

export function IconAccountHelp({ size = 18 }) {
  return (
    <Svg size={size}>
      <circle cx="12" cy="12" r="8.2" {...stroke} />
      <path d="M9.6 9.4a2.4 2.4 0 0 1 4.5.9c0 1.4-1.4 2-2.1 2.5" {...stroke} />
      <circle cx="12" cy="16.2" r="0.85" fill="currentColor" stroke="none" />
    </Svg>
  );
}

export function IconAccountPersonalData({ size = 18 }) {
  return (
    <Svg size={size}>
      <path
        d="M14.2 3.5H8.2A1.8 1.8 0 0 0 6.4 5.3v13.4a1.8 1.8 0 0 0 1.8 1.8h7.6a1.8 1.8 0 0 0 1.8-1.8V7.2L14.2 3.5Z"
        {...stroke}
      />
      <path d="M14 3.6V7h3.4" {...stroke} />
      <path d="M9.2 11.2h5.6M9.2 14.2h5.6M9.2 17.2h3.4" {...stroke} />
    </Svg>
  );
}

/** @type {Record<string, (p: { size?: number }) => import("react").ReactNode>} */
export const ACCOUNT_NAV_ICON_MAP = Object.freeze({
  overview: IconAccountOverview,
  info: IconAccountInfo,
  profiles: IconAccountProfiles,
  templates: IconAccountTemplates,
  activations: IconAccountActivations,
  purchases: IconAccountPurchases,
  security: IconAccountSecurity,
  favorites: IconAccountFavorites,
  participations: IconAccountParticipations,
  invitations: IconAccountInvitations,
  contributions: IconAccountContributions,
  following: IconAccountFollowing,
  personalData: IconAccountPersonalData,
  help: IconAccountHelp,
  /** Alias menu header « Mon espace personnel » */
  space: IconAccountOverview,
});
