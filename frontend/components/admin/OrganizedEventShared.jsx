"use client";

import Link from "next/link";
import { useState } from "react";
import { getEventUxState } from "@/lib/eventUxState";
import { landingAdminHref } from "@/lib/landingAdminSections";
import { EVENT_PAGE_NAV_SHORT_EMOJI } from "@/lib/eventPageLabels";
import { LiveMicroLabel } from "@/components/admin/LiveMicroIcon";
import {
  TelecommandeIcon,
  TelecommandeQrModal,
} from "@/components/admin/TelecommandeQrModal";
import { TELECOMMANDE_QR_COPY } from "@/lib/telecommandeQr";

export const ORGANIZED_EVENT_ACTION_LABELS = {
  regie: "Ouvrir la régie",
  questions: "Gestion des questions",
  configuration: "Configuration",
  contacts: "Contacts",
  stats: "Statistiques",
  comments: "Commentaires",
  packs: "Packs participants",
  rename: "Renommer",
  duplicate: "Dupliquer",
  template: "En modèle",
  delete: "Supprimer",
  more: "Plus",
  less: "Moins",
};

const actionBtn = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  gap: "0.32rem",
  minHeight: "36px",
  padding: "0.38rem 0.65rem",
  fontSize: "0.76rem",
  fontWeight: 700,
  borderRadius: "8px",
  textDecoration: "none",
  boxSizing: "border-box",
  whiteSpace: "nowrap",
};

export function organizedEventGeneralHref(eventId) {
  return landingAdminHref(eventId, "general");
}

export function ChevronIcon({ open, size = 12 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      style={{
        transform: open ? "rotate(180deg)" : "none",
        flexShrink: 0,
      }}
    >
      <path
        d="M6 9l6 6 6-6"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function GearIcon({ size = 13 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      style={{ flexShrink: 0 }}
    >
      <circle cx="12" cy="12" r="3" stroke="currentColor" strokeWidth="1.9" />
      <path
        d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/**
 * Nom d’événement cliquable vers la configuration générale.
 * @param {{
 *   event: { id: string; title?: string; _localOnly?: boolean };
 *   as?: "h2" | "span";
 *   style?: Record<string, unknown>;
 *   nowrap?: boolean;
 * }} props
 */
export function OrganizedEventTitleLink({
  event,
  as = "span",
  style = {},
  nowrap = false,
}) {
  const title = event?.title || "—";
  const textStyle = {
    margin: 0,
    fontWeight: 800,
    color: "#0f172a",
    letterSpacing: "-0.02em",
    lineHeight: 1.3,
    minWidth: 0,
    ...(nowrap
      ? {
          whiteSpace: "nowrap",
          overflow: "hidden",
          textOverflow: "ellipsis",
          display: "block",
        }
      : { overflowWrap: "anywhere" }),
    ...style,
  };
  const canLink = Boolean(event?.id) && !event?._localOnly;
  const inner = canLink ? (
    <Link
      href={organizedEventGeneralHref(event.id)}
      data-testid="event-title-config-link"
      title="Ouvrir la configuration générale"
      style={{
        color: "inherit",
        textDecoration: "none",
        fontWeight: "inherit",
        ...(nowrap
          ? {
              display: "block",
              overflow: "hidden",
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
            }
          : null),
      }}
    >
      {title}
    </Link>
  ) : (
    title
  );
  if (as === "h2") {
    return <h2 style={textStyle}>{inner}</h2>;
  }
  return <span style={textStyle}>{inner}</span>;
}

/**
 * @param {{
 *   open: boolean;
 *   onToggle: () => void;
 *   testId?: string;
 * }} props
 */
export function OrganizedEventMoreToggle({
  open,
  onToggle,
  compact = false,
}) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-expanded={open}
      data-testid="event-card-toggle"
      style={{
        ...actionBtn,
        ...(compact
          ? { minHeight: "32px", padding: "0.28rem 0.48rem", fontSize: "0.72rem" }
          : null),
        border: "1px solid #cbd5e1",
        background: "#fff",
        color: "#334155",
        cursor: "pointer",
      }}
    >
      {open ? ORGANIZED_EVENT_ACTION_LABELS.less : ORGANIZED_EVENT_ACTION_LABELS.more}
      <ChevronIcon open={open} />
    </button>
  );
}

/**
 * Actions communes Grille / Liste / Tableau.
 * @param {{
 *   event: Record<string, any>;
 *   newLeadCount?: number;
 *   actionBusy?: boolean;
 *   exchangesAdminAvailable?: boolean;
 *   onDuplicate?: (eventId: string) => void;
 *   onSaveAsTemplate?: (eventId: string) => void;
 *   onDelete?: (eventId: string) => void;
 *   onRename?: (eventId: string, title: string) => Promise<void> | void;
 *   onStartRename?: () => void;
 *   moreOpen: boolean;
 *   onToggleMore: () => void;
 *   showExtra?: boolean;
 *   extraOnly?: boolean;
 *   layout?: "row" | "card" | "table";
 * }} props
 */
export function OrganizedEventActions({
  event,
  newLeadCount = 0,
  actionBusy = false,
  exchangesAdminAvailable = false,
  onDuplicate,
  onSaveAsTemplate,
  onDelete,
  onRename,
  onStartRename,
  moreOpen,
  onToggleMore,
  showExtra = true,
  extraOnly = false,
  layout = "row",
}) {
  const [qrOpen, setQrOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const ux = getEventUxState(event);
  const questionsHref = landingAdminHref(event.id, "questions");
  const generalHref = organizedEventGeneralHref(event.id);
  const canTopup =
    !event._localOnly && event.isLiveConsumed === true && ux.key !== "finished";
  const stacked = layout === "card";
  const table = layout === "table";
  const tableBtn = table
    ? { minHeight: "32px", padding: "0.28rem 0.48rem", fontSize: "0.72rem" }
    : null;
  const regieLabel = table ? "Régie" : ORGANIZED_EVENT_ACTION_LABELS.regie;
  const questionsLabel = table
    ? "Questions"
    : ORGANIZED_EVENT_ACTION_LABELS.questions;

  async function saveTitle() {
    const trimmed = draft.trim();
    if (!trimmed || !onRename) return;
    await onRename(event.id, trimmed);
    setEditing(false);
  }

  const extra = moreOpen && showExtra ? (
    <div
      data-testid="event-alt-more-actions"
      style={{ display: "flex", flexWrap: "wrap", gap: "0.35rem" }}
    >
      {!event._localOnly ? (
        <>
          <Link
            href={generalHref}
            data-testid="event-card-configuration"
            style={{
              ...actionBtn,
              border: "1px solid #e2e8f0",
              background: "#f8fafc",
              color: "#1d4ed8",
            }}
          >
            <GearIcon />
            {ORGANIZED_EVENT_ACTION_LABELS.configuration}
          </Link>
          <Link
            href={`/admin/event/${event.id}/leads`}
            style={{
              ...actionBtn,
              border: "1px solid #bbf7d0",
              background: "#f0fdf4",
              color: "#166534",
            }}
          >
            {ORGANIZED_EVENT_ACTION_LABELS.contacts}
            {newLeadCount > 0 ? (
              <span
                aria-label={`${newLeadCount} nouveaux contacts`}
                title={`${newLeadCount} nouveaux contacts`}
              >
                {` (${newLeadCount > 99 ? "99+" : newLeadCount})`}
              </span>
            ) : null}
          </Link>
          <Link
            href={`/admin/event/${event.id}/analytics`}
            style={{
              ...actionBtn,
              border: "1px solid #bfdbfe",
              background: "#eff6ff",
              color: "#1d4ed8",
            }}
          >
            {ORGANIZED_EVENT_ACTION_LABELS.stats}
          </Link>
          {exchangesAdminAvailable ? (
            <Link
              href={`/admin/event/${event.id}/comments`}
              data-testid="event-card-comments-link"
              style={{
                ...actionBtn,
                border: "1px solid #fde68a",
                background: "#fffbeb",
                color: "#92400e",
              }}
            >
              {ORGANIZED_EVENT_ACTION_LABELS.comments}
            </Link>
          ) : null}
          {canTopup ? (
            <Link
              href={`/admin/event/${encodeURIComponent(event.id)}?topup=open`}
              data-testid="event-card-packs-participants"
              style={{
                ...actionBtn,
                border: "1px solid #c4b5fd",
                background: "#7c3aed",
                color: "#fff",
              }}
            >
              {ORGANIZED_EVENT_ACTION_LABELS.packs}
            </Link>
          ) : null}
          <button
            type="button"
            onClick={() => setQrOpen(true)}
            aria-label={TELECOMMANDE_QR_COPY.triggerAria}
            data-testid="event-card-telecommande-qr"
            style={{
              ...actionBtn,
              border: "1px solid rgba(15, 118, 110, 0.28)",
              background: "rgba(20, 184, 166, 0.08)",
              color: "#0f766e",
              cursor: "pointer",
            }}
          >
            <TelecommandeIcon size={14} />
          </button>
          {onRename || onStartRename ? (
            editing && onRename && !onStartRename ? (
              <span style={{ display: "inline-flex", gap: "0.3rem", alignItems: "center" }}>
                <input
                  value={draft}
                  maxLength={200}
                  onChange={(e) => setDraft(e.target.value)}
                  aria-label="Nouveau titre de l’événement"
                  style={{
                    minHeight: "36px",
                    borderRadius: "8px",
                    border: "1px solid #93c5fd",
                    padding: "0.3rem 0.45rem",
                  }}
                />
                <button
                  type="button"
                  onClick={() => void saveTitle()}
                  style={{ ...actionBtn, cursor: "pointer" }}
                >
                  OK
                </button>
              </span>
            ) : (
              <button
                type="button"
                disabled={actionBusy}
                onClick={() => {
                  if (typeof onStartRename === "function") {
                    onStartRename();
                    return;
                  }
                  setDraft(String(event.title || ""));
                  setEditing(true);
                }}
                style={{
                  ...actionBtn,
                  border: "1px solid #e2e8f0",
                  background: "#fff",
                  cursor: "pointer",
                }}
              >
                {ORGANIZED_EVENT_ACTION_LABELS.rename}
              </button>
            )
          ) : null}
          <button
            type="button"
            disabled={actionBusy}
            onClick={() => onDuplicate?.(event.id)}
            style={{
              ...actionBtn,
              border: "1px solid #cbd5e1",
              background: "#fff",
              cursor: "pointer",
            }}
          >
            {ORGANIZED_EVENT_ACTION_LABELS.duplicate}
          </button>
          {typeof onSaveAsTemplate === "function" ? (
            <button
              type="button"
              disabled={actionBusy}
              onClick={() => onSaveAsTemplate(event.id)}
              style={{
                ...actionBtn,
                border: "1px solid #ddd6fe",
                background: "#f5f3ff",
                color: "#5b21b6",
                cursor: "pointer",
              }}
            >
              {ORGANIZED_EVENT_ACTION_LABELS.template}
            </button>
          ) : null}
          <button
            type="button"
            disabled={actionBusy}
            onClick={() => onDelete?.(event.id)}
            style={{
              ...actionBtn,
              border: "1px solid #fecaca",
              background: "#fff5f5",
              color: "#b91c1c",
              cursor: "pointer",
            }}
          >
            {ORGANIZED_EVENT_ACTION_LABELS.delete}
          </button>
        </>
      ) : (
        <span
          style={{
            display: "inline-flex",
            alignItems: "center",
            padding: "0.38rem 0.65rem",
            fontSize: "0.76rem",
            fontWeight: 600,
            color: "#94a3b8",
          }}
        >
          Configuration indisponible
        </span>
      )}
    </div>
  ) : null;

  if (extraOnly) {
    return (
      <>
        {extra}
        {!event._localOnly ? (
          <TelecommandeQrModal
            open={qrOpen}
            onClose={() => setQrOpen(false)}
            eventId={event.id}
            eventTitle={event.title}
          />
        ) : null}
      </>
    );
  }

  return (
    <div
      className="avote-event-card-actions"
      data-testid="event-card-primary-actions"
      style={{ display: "grid", gap: "0.4rem", minWidth: 0 }}
    >
      <div
        data-testid="event-card-universe-actions"
        data-layout={layout}
        style={{
          display: "flex",
          flexWrap: table ? "nowrap" : "wrap",
          gap: table ? "0.28rem" : "0.35rem",
          alignItems: "center",
        }}
      >
        <Link
          href={`/admin/event/${event.id}`}
          data-testid="event-card-regie"
          style={{
            ...actionBtn,
            ...tableBtn,
            border: "1px solid #1e40af",
            background: "#1d4ed8",
            color: "#fff",
            ...(stacked ? { minHeight: "40px", fontWeight: 800 } : null),
          }}
        >
          {regieLabel}
        </Link>
        {!event._localOnly ? (
          <>
            <Link
              href={`/admin/events/${event.id}/live`}
              data-testid="event-card-salle-live"
              style={{
                ...actionBtn,
                ...tableBtn,
                border: "1px solid rgba(59, 130, 246, 0.24)",
                background: "rgba(59, 130, 246, 0.12)",
                color: "#1e3a8a",
              }}
            >
              <LiveMicroLabel />
            </Link>
            <Link
              href={`/admin/events/${event.id}/landing`}
              data-testid="event-card-minisite"
              style={{
                ...actionBtn,
                ...tableBtn,
                border: "1px solid rgba(168, 85, 247, 0.24)",
                background: "rgba(168, 85, 247, 0.12)",
                color: "#6d28d9",
              }}
            >
              {table ? "Mini-site" : EVENT_PAGE_NAV_SHORT_EMOJI}
            </Link>
            <Link
              href={questionsHref}
              data-testid="event-card-questions"
              style={{
                ...actionBtn,
                ...tableBtn,
                border: "1px solid rgba(109, 40, 217, 0.22)",
                background: "#fff",
                color: "#6d28d9",
              }}
            >
              {questionsLabel}
            </Link>
          </>
        ) : null}
        <OrganizedEventMoreToggle
          open={moreOpen}
          onToggle={onToggleMore}
          compact={table}
        />
      </div>
      {extra}
      {!event._localOnly ? (
        <TelecommandeQrModal
          open={qrOpen}
          onClose={() => setQrOpen(false)}
          eventId={event.id}
          eventTitle={event.title}
        />
      ) : null}
    </div>
  );
}
