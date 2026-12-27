"use client";

import {
  MES_EVENTS_VIEW_GRID,
  MES_EVENTS_VIEW_LIST,
  MES_EVENTS_VIEW_TABLE,
} from "@/lib/eventParticipationMode";

const OPTIONS = [
  { id: MES_EVENTS_VIEW_GRID, label: "Grille" },
  { id: MES_EVENTS_VIEW_LIST, label: "Liste" },
  { id: MES_EVENTS_VIEW_TABLE, label: "Tableau" },
];

function GridIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="3" y="3" width="7" height="7" rx="1.4" stroke="currentColor" strokeWidth="1.8" />
      <rect x="14" y="3" width="7" height="7" rx="1.4" stroke="currentColor" strokeWidth="1.8" />
      <rect x="3" y="14" width="7" height="7" rx="1.4" stroke="currentColor" strokeWidth="1.8" />
      <rect x="14" y="14" width="7" height="7" rx="1.4" stroke="currentColor" strokeWidth="1.8" />
    </svg>
  );
}

function ListIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M8 6h13M8 12h13M8 18h13" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      <circle cx="4" cy="6" r="1.2" fill="currentColor" />
      <circle cx="4" cy="12" r="1.2" fill="currentColor" />
      <circle cx="4" cy="18" r="1.2" fill="currentColor" />
    </svg>
  );
}

function TableIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="3" y="4" width="18" height="16" rx="2" stroke="currentColor" strokeWidth="1.8" />
      <path d="M3 9h18M3 14h18M9 9v11" stroke="currentColor" strokeWidth="1.8" />
    </svg>
  );
}

const ICONS = {
  grid: GridIcon,
  list: ListIcon,
  table: TableIcon,
};

/**
 * @param {{ value: string; onChange: (view: string) => void }} props
 */
export function MesEventsViewSwitcher({ value, onChange }) {
  return (
    <div
      role="group"
      aria-label="Mode d’affichage"
      data-testid="mes-events-view-switcher"
      style={{ display: "inline-flex", gap: "0.3rem", flexWrap: "wrap" }}
    >
      {OPTIONS.map((option) => {
        const active = value === option.id;
        const Icon = ICONS[option.id];
        return (
          <button
            key={option.id}
            type="button"
            aria-pressed={active}
            data-testid={`mes-events-view-${option.id}`}
            onClick={() => onChange(option.id)}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "0.32rem",
              minHeight: "36px",
              padding: "0.32rem 0.62rem",
              borderRadius: "9px",
              border: active ? "1px solid #1d4ed8" : "1px solid #cbd5e1",
              background: active ? "#eff6ff" : "#fff",
              color: active ? "#1d4ed8" : "#334155",
              fontSize: "0.78rem",
              fontWeight: 800,
              cursor: "pointer",
            }}
          >
            <Icon />
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
