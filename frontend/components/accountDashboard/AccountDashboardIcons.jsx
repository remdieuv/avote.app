/** Icônes SVG cohérentes AVOTE — tableau de bord organisateur. */

const stroke = {
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.8,
  strokeLinecap: "round",
  strokeLinejoin: "round",
};

export function IconEvents({ size = 20 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden>
      <rect x="3.5" y="5" width="17" height="15" rx="2.5" {...stroke} />
      <path d="M8 3.5v3M16 3.5v3M3.5 9.5h17" {...stroke} />
      <path d="M8 13h3M13 13h3M8 16.5h3" {...stroke} />
    </svg>
  );
}

export function IconParticipants({ size = 20 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden>
      <circle cx="9" cy="8" r="3" {...stroke} />
      <path d="M3.5 19c.6-3.2 2.8-5 5.5-5s4.9 1.8 5.5 5" {...stroke} />
      <circle cx="17" cy="9" r="2.4" {...stroke} />
      <path d="M14.8 19c.35-2.1 1.6-3.4 3.5-3.4 1 .05 1.9.45 2.5 1.2" {...stroke} />
    </svg>
  );
}

export function IconVotes({ size = 20 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden>
      <path d="M9 11.5 11 14l4.5-5.5" {...stroke} />
      <rect x="4" y="4" width="16" height="16" rx="3" {...stroke} />
    </svg>
  );
}

export function IconContacts({ size = 20 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden>
      <rect x="5" y="3.5" width="14" height="17" rx="2.5" {...stroke} />
      <circle cx="12" cy="9" r="2.4" {...stroke} />
      <path d="M8.2 16.5c.7-1.7 2-2.6 3.8-2.6s3.1.9 3.8 2.6" {...stroke} />
    </svg>
  );
}

export function IconParticipationRate({ size = 20 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden>
      <path d="M4.5 16.5 9 11l3.2 3.2L19.5 7" {...stroke} />
      <path d="M14.5 7H19.5V12" {...stroke} />
    </svg>
  );
}

export function IconCollectionRate({ size = 20 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden>
      <circle cx="12" cy="12" r="8" {...stroke} />
      <path d="M12 8.2v7.6M9.2 10.2c.6-.8 1.5-1.2 2.8-1.2 1.6 0 2.7.8 2.7 2.1 0 1.2-.9 1.9-2.5 2.3l-1.2.3c-1.5.35-2.4 1.1-2.4 2.4 0 1.4 1.2 2.3 3.1 2.3 1.4 0 2.4-.5 3-.1.4" {...stroke} />
    </svg>
  );
}

export function IconShareLink({ size = 20 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden>
      <circle cx="18" cy="5.5" r="2.4" {...stroke} />
      <circle cx="6" cy="12" r="2.4" {...stroke} />
      <circle cx="18" cy="18.5" r="2.4" {...stroke} />
      <path d="M8.2 10.9 15.7 6.7M8.2 13.1l7.5 4.2" {...stroke} />
    </svg>
  );
}

export function IconExpand({ size = 18 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden>
      <path d="M9 4.5H4.5V9M15 4.5h4.5V9M9 19.5H4.5V15M15 19.5h4.5V15" {...stroke} />
    </svg>
  );
}

export function IconClose({ size = 18 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden>
      <path d="M6.5 6.5 17.5 17.5M17.5 6.5 6.5 17.5" {...stroke} />
    </svg>
  );
}

export const ACCOUNT_KPI_ICON_MAP = Object.freeze({
  events: IconEvents,
  participants: IconParticipants,
  votes: IconVotes,
  contacts: IconContacts,
  participation: IconParticipationRate,
  collection: IconCollectionRate,
});
