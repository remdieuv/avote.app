"use client";

import Link from "next/link";
import { ContextualHelp } from "@/components/help/ContextualHelp";
import {
  EVENT_MODE_FILTERS,
  MES_EVENTS_MODE_HELP,
} from "@/lib/eventParticipationMode";

const fieldLabel = {
  display: "block",
  fontSize: "0.68rem",
  fontWeight: 800,
  color: "#64748b",
  textTransform: "uppercase",
  letterSpacing: "0.06em",
  marginBottom: "0.35rem",
};

const controlBase = {
  width: "100%",
  minHeight: "42px",
  padding: "0.58rem 0.7rem",
  fontSize: "0.88rem",
  fontWeight: 600,
  color: "#0f172a",
  borderRadius: "10px",
  border: "1px solid #cbd5e1",
  background: "#fff",
  boxSizing: "border-box",
  minWidth: 0,
  outline: "none",
};

const createBtnStyle = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  minHeight: "44px",
  padding: "0.72rem 1.1rem",
  fontSize: "0.88rem",
  fontWeight: 800,
  borderRadius: "10px",
  textDecoration: "none",
  border: "1px solid #1e40af",
  background: "linear-gradient(180deg, #2563eb, #1d4ed8)",
  color: "#fff",
  boxShadow: "0 4px 16px rgba(37, 99, 235, 0.28)",
  boxSizing: "border-box",
  whiteSpace: "nowrap",
  width: "100%",
  textAlign: "center",
};

/**
 * @param {{
 *   searchValue: string;
 *   onSearchChange: (v: string) => void;
 *   statusValue: string;
 *   onStatusChange: (v: string) => void;
 *   sortValue: string;
 *   onSortChange: (v: string) => void;
 *   statusOptions: { value: string; label: string }[];
 *   sortOptions: { value: string; label: string }[];
 *   modeValue?: string;
 *   onModeChange?: (v: string) => void;
 *   showCreate?: boolean;
 *   finishedFilterHint?: string | null;
 * }} props
 */
export function AdminEventsToolbar({
  searchValue,
  onSearchChange,
  statusValue,
  onStatusChange,
  sortValue,
  onSortChange,
  statusOptions,
  sortOptions,
  modeValue = "all",
  onModeChange = null,
  showCreate = true,
  finishedFilterHint = null,
}) {
  const finishedActive = statusValue === "finished";
  const statusControlStyle = finishedActive
    ? {
        ...controlBase,
        border: "1px solid #475569",
        background: "#f1f5f9",
        fontWeight: 800,
        color: "#0f172a",
      }
    : controlBase;

  return (
    <div className="admin-events-toolbar">
      <div className="admin-events-toolbar-search-wrap">
        <label htmlFor="admin-events-search" className="admin-events-toolbar-sr-only">
          Rechercher par nom ou identifiant (slug)
        </label>
        <input
          id="admin-events-search"
          type="search"
          value={searchValue}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="Rechercher un événement…"
          autoComplete="off"
          style={{
            ...controlBase,
            padding: "0.62rem 0.85rem",
          }}
        />
      </div>

      <div className="admin-events-toolbar-filters">
        <div>
          <label htmlFor="admin-events-status" style={fieldLabel}>
            Statut{finishedActive ? " · Terminés" : ""}
          </label>
          <select
            id="admin-events-status"
            value={statusValue}
            onChange={(e) => onStatusChange(e.target.value)}
            aria-label={
              finishedActive
                ? "Statut : Terminés (événements clôturés)"
                : "Filtrer par statut"
            }
            data-avote-status-filter={statusValue}
            style={statusControlStyle}
          >
            {statusOptions.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </div>
        {typeof onModeChange === "function" ? (
          <div>
            <label htmlFor="admin-events-mode" style={{ ...fieldLabel, display: "flex", alignItems: "center", gap: "0.3rem" }}>
              Mode
              <ContextualHelp
                label="Différence entre MODE TEST et MODE RÉEL"
                text={MES_EVENTS_MODE_HELP}
              />
            </label>
            <select
              id="admin-events-mode"
              value={modeValue}
              onChange={(e) => onModeChange(e.target.value)}
              aria-label="Filtrer par mode TEST ou RÉEL"
              data-testid="admin-events-mode-filter"
              style={controlBase}
            >
              {EVENT_MODE_FILTERS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </div>
        ) : null}
        <div>
          <label htmlFor="admin-events-sort" style={fieldLabel}>
            Tri
          </label>
          <select
            id="admin-events-sort"
            value={sortValue}
            onChange={(e) => onSortChange(e.target.value)}
            style={controlBase}
          >
            {sortOptions.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {showCreate ? (
        <div className="admin-events-toolbar-create-wrap">
          <span style={{ ...fieldLabel, visibility: "hidden", marginBottom: "0.35rem" }} aria-hidden>
            .
          </span>
          <Link href="/admin" className="admin-events-toolbar-create" style={createBtnStyle}>
            + Créer un événement
          </Link>
        </div>
      ) : null}

      {finishedActive && finishedFilterHint ? (
        <p
          className="admin-events-toolbar-finished-hint"
          role="status"
          style={{
            gridColumn: "1 / -1",
            margin: 0,
            padding: "0.55rem 0.75rem",
            borderRadius: 10,
            border: "1px solid #cbd5e1",
            background: "#f8fafc",
            color: "#334155",
            fontSize: "0.82rem",
            fontWeight: 650,
            lineHeight: 1.45,
          }}
        >
          {finishedFilterHint}
        </p>
      ) : null}

      <style>{`
        .admin-events-toolbar {
          display: grid;
          gap: 14px;
          margin-bottom: 0.75rem;
          width: 100%;
          min-width: 0;
        }
        .admin-events-toolbar-search-wrap {
          min-width: 0;
        }
        .admin-events-toolbar-filters {
          display: grid;
          grid-template-columns: 1fr;
          gap: 12px;
          min-width: 0;
        }
        @media (min-width: 640px) {
          .admin-events-toolbar-filters {
            grid-template-columns: 1fr 1fr 1fr;
          }
        }
        .admin-events-toolbar-create-wrap {
          min-width: 0;
        }
        @media (min-width: 900px) {
          .admin-events-toolbar {
            grid-template-columns: minmax(0, 1fr) minmax(120px, 150px) minmax(130px, 160px) minmax(140px, 170px) auto;
            align-items: end;
            gap: 14px 16px;
          }
          .admin-events-toolbar-filters {
            display: contents;
          }
          .admin-events-toolbar-create {
            width: auto !important;
            align-self: end;
          }
          .admin-events-toolbar-finished-hint {
            grid-column: 1 / -1;
          }
        }
        #admin-events-search:focus-visible,
        #admin-events-status:focus-visible,
        #admin-events-sort:focus-visible,
        #admin-events-mode:focus-visible {
          border-color: #93c5fd;
          box-shadow: 0 0 0 3px rgba(59, 130, 246, 0.14);
        }
        .admin-events-toolbar-create:hover {
          box-shadow: 0 6px 20px rgba(37, 99, 235, 0.32) !important;
          transform: translateY(-1px);
        }
      `}</style>
    </div>
  );
}
