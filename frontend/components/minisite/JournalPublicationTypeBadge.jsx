"use client";

import { CameraIcon } from "@/components/event/LandingHybridFeed";
import { journalPublicationTypeMeta } from "@/lib/miniSiteJournalPublicationTypes";

const stroke = {
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.75,
  strokeLinecap: "round",
  strokeLinejoin: "round",
};

/**
 * Icône journal, trait aligné sur les SVG AVOTE existants.
 * @param {{ size?: number; children: import("react").ReactNode }} props
 */
function JournalTypeSvg({ size = 14, children }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

/** @param {{ size?: number }} props */
function NewspaperIcon({ size = 14 }) {
  return (
    <JournalTypeSvg size={size}>
      <path
        d="M4.2 6.2h11.4A1.6 1.6 0 0 1 17.2 7.8v10.4c0 .8-.6 1.4-1.4 1.4H6.4A2.2 2.2 0 0 1 4.2 17.4V6.2Z"
        {...stroke}
      />
      <path
        d="M17.2 8.6h1.5A1.7 1.7 0 0 1 20.4 10.3v7.1A2.2 2.2 0 0 1 18.2 19.6"
        {...stroke}
      />
      <path d="M7.2 9.4h6.6M7.2 12.2h6.6M7.2 15h4.4" {...stroke} />
    </JournalTypeSvg>
  );
}

/** @param {{ size?: number }} props */
function MegaphoneIcon({ size = 14 }) {
  return (
    <JournalTypeSvg size={size}>
      <path
        d="M4.4 10.4v3.2c0 .9.7 1.6 1.6 1.6h1.2l1.5 3.5c.3.7 1.3.7 1.6 0L11 15.2"
        {...stroke}
      />
      <path d="M7.2 8.6 18.4 5v14l-11.2-3.6V8.6Z" {...stroke} />
      <path d="M18.4 9.4c1.4.5 2.3 1.6 2.3 2.6s-.9 2.1-2.3 2.6" {...stroke} />
    </JournalTypeSvg>
  );
}

/** @param {{ size?: number }} props */
function ChartIcon({ size = 14 }) {
  return (
    <JournalTypeSvg size={size}>
      <path d="M4.5 19.2h15" {...stroke} />
      <path d="M8 16.4v-5.2" {...stroke} />
      <path d="M12 16.4V6.8" {...stroke} />
      <path d="M16 16.4v-3.6" {...stroke} />
    </JournalTypeSvg>
  );
}

/** Point d’interrogation dans un cercle — CircleHelp. */
function CircleHelpIcon({ size = 14 }) {
  return (
    <JournalTypeSvg size={size}>
      <circle cx="12" cy="12" r="8.2" {...stroke} />
      <path d="M9.6 9.4a2.4 2.4 0 0 1 4.5.9c0 1.4-1.4 2-2.1 2.5" {...stroke} />
      <circle cx="12" cy="16.2" r="0.85" fill="currentColor" stroke="none" />
    </JournalTypeSvg>
  );
}

const JOURNAL_TYPE_ICONS = Object.freeze({
  Newspaper: NewspaperIcon,
  Megaphone: MegaphoneIcon,
  Camera: CameraIcon,
  Chart: ChartIcon,
  CircleHelp: CircleHelpIcon,
});

/**
 * Badge type + icône + libellé. Rien si le type n’est pas dans la charte.
 * @param {{ type: unknown }} props
 */
export function JournalPublicationTypeBadge({ type }) {
  const meta = journalPublicationTypeMeta(type);
  if (!meta) return null;
  const Icon = JOURNAL_TYPE_ICONS[meta.icon];
  return (
    <span
      data-testid={`journal-publication-type-${meta.id}`}
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: "0.32rem",
        maxWidth: "100%",
        background: meta.background,
        borderRadius: "999px",
        padding: "0.2rem 0.55rem 0.2rem 0.4rem",
        lineHeight: 1.2,
      }}
    >
      <span
        style={{
          color: meta.color,
          display: "inline-flex",
          flexShrink: 0,
        }}
      >
        {Icon ? <Icon size={14} /> : null}
      </span>
      <span
        style={{
          color: meta.labelColor,
          fontSize: "0.74rem",
          fontWeight: 750,
          letterSpacing: "0.01em",
          whiteSpace: "nowrap",
        }}
      >
        {meta.label}
      </span>
    </span>
  );
}

/**
 * En-tête de carte : type (si charte) puis date.
 * @param {{ type: unknown; dateLabel?: string }} props
 */
export function JournalCardTypeHeader({ type, dateLabel = "" }) {
  const meta = journalPublicationTypeMeta(type);
  if (!meta) return null;
  return (
    <div
      style={{
        display: "flex",
        flexWrap: "wrap",
        alignItems: "center",
        gap: "0.4rem 0.6rem",
      }}
    >
      <JournalPublicationTypeBadge type={type} />
      {dateLabel ? (
        <span
          style={{
            fontSize: "0.78rem",
            fontWeight: 650,
            color: "#64748b",
          }}
        >
          {dateLabel}
        </span>
      ) : null}
    </div>
  );
}
