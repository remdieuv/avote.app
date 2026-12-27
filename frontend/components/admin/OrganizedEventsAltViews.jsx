"use client";

import Link from "next/link";
import { useState } from "react";
import { getEventUxState } from "@/lib/eventUxState";
import { resolvePublicationVisibilityStatus } from "@/lib/eventDiscoverMeta";
import { landingAdminHref } from "@/lib/landingAdminSections";
import { EVENT_PAGE_NAV_SHORT_EMOJI } from "@/lib/eventPageLabels";
import { LiveMicroLabel } from "@/components/admin/LiveMicroIcon";
import { EventParticipationModeBadge } from "@/components/admin/EventParticipationModeBadge";
import {
  TelecommandeIcon,
  TelecommandeQrModal,
} from "@/components/admin/TelecommandeQrModal";
import { TELECOMMANDE_QR_COPY } from "@/lib/telecommandeQr";

const actionBtn = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  minHeight: "36px",
  padding: "0.38rem 0.65rem",
  fontSize: "0.76rem",
  fontWeight: 700,
  borderRadius: "8px",
  textDecoration: "none",
  boxSizing: "border-box",
  whiteSpace: "nowrap",
};

function eventCounts(ev) {
  const votes =
    typeof ev.voteCount === "number" && !Number.isNaN(ev.voteCount)
      ? ev.voteCount
      : null;
  const participants =
    typeof ev.participantsUsed === "number" && !Number.isNaN(ev.participantsUsed)
      ? ev.participantsUsed
      : typeof ev.participantCount === "number" && !Number.isNaN(ev.participantCount)
        ? ev.participantCount
        : null;
  return { votes, participants };
}

function VisibilityChip({ event, organizerProfiles }) {
  const publication = resolvePublicationVisibilityStatus({
    visibility: event.visibility,
    startsAt: event.startsAt,
    primaryThemeId: event.primaryThemeId,
    organizerProfileId: event.organizerProfileId,
    profiles: organizerProfiles,
    discoverEligible: event.discoverEligible,
  });
  const incomplete = publication.key === "public-incomplete";
  const isPublic = publication.key !== "private";
  return (
    <span
      data-testid="event-card-visibility-badge"
      style={{
        display: "inline-flex",
        alignItems: "center",
        fontSize: "0.66rem",
        fontWeight: 800,
        letterSpacing: "0.05em",
        textTransform: "uppercase",
        padding: "0.26rem 0.5rem",
        borderRadius: "999px",
        border: incomplete
          ? "1px solid rgba(245, 158, 11, 0.45)"
          : isPublic
            ? "1px solid rgba(22, 163, 74, 0.35)"
            : "1px solid rgba(100, 116, 139, 0.35)",
        background: incomplete
          ? "rgba(245, 158, 11, 0.14)"
          : isPublic
            ? "rgba(22, 163, 74, 0.12)"
            : "rgba(100, 116, 139, 0.12)",
        color: incomplete ? "#92400e" : isPublic ? "#166534" : "#475569",
      }}
    >
      {publication.label}
    </span>
  );
}

function StatusChip({ event }) {
  const ux = getEventUxState(event);
  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        fontSize: "0.66rem",
        fontWeight: 800,
        letterSpacing: "0.05em",
        textTransform: "uppercase",
        padding: "0.26rem 0.5rem",
        borderRadius: "999px",
        background: ux.color.bg,
        color: ux.color.color,
        border: `1px solid ${ux.color.border}`,
      }}
    >
      {ux.label}
    </span>
  );
}

function EventActions({
  event,
  newLeadCount,
  actionBusy,
  exchangesAdminAvailable,
  organizerProfiles,
  onDuplicate,
  onSaveAsTemplate,
  onDelete,
  onRename,
  compact = false,
}) {
  const [open, setOpen] = useState(false);
  const [qrOpen, setQrOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const ux = getEventUxState(event);
  const questionsHref = landingAdminHref(event.id, "questions");
  const generalHref = landingAdminHref(event.id, "general");
  const canTopup =
    !event._localOnly && event.isLiveConsumed === true && ux.key !== "finished";

  async function saveTitle() {
    const trimmed = draft.trim();
    if (!trimmed || !onRename) return;
    await onRename(event.id, trimmed);
    setEditing(false);
  }

  return (
    <div style={{ display: "grid", gap: "0.4rem", minWidth: 0 }}>
      <div style={{ display: "flex", flexWrap: "wrap", gap: "0.35rem" }}>
        <Link
          href={`/admin/event/${event.id}`}
          data-testid="event-card-regie"
          style={{
            ...actionBtn,
            border: "1px solid #1e40af",
            background: "#1d4ed8",
            color: "#fff",
          }}
        >
          Régie
        </Link>
        {!event._localOnly ? (
          <>
            <Link
              href={`/admin/events/${event.id}/live`}
              data-testid="event-card-salle-live"
              style={{
                ...actionBtn,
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
                border: "1px solid rgba(168, 85, 247, 0.24)",
                background: "rgba(168, 85, 247, 0.12)",
                color: "#6d28d9",
              }}
            >
              {EVENT_PAGE_NAV_SHORT_EMOJI}
            </Link>
            <Link
              href={questionsHref}
              data-testid="event-card-questions"
              style={{
                ...actionBtn,
                border: "1px solid rgba(109, 40, 217, 0.22)",
                background: "#fff",
                color: "#6d28d9",
              }}
            >
              Questions
            </Link>
          </>
        ) : null}
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          style={{
            ...actionBtn,
            border: "1px solid #cbd5e1",
            background: "#fff",
            color: "#334155",
            cursor: "pointer",
          }}
        >
          {open ? "Moins" : "Plus"}
        </button>
      </div>
      {open ? (
        <div
          data-testid="event-alt-more-actions"
          style={{ display: "flex", flexWrap: "wrap", gap: "0.35rem" }}
        >
          {!event._localOnly ? (
            <>
              <Link href={generalHref} style={{ ...actionBtn, border: "1px solid #e2e8f0", background: "#f8fafc", color: "#1d4ed8" }}>
                Informations
              </Link>
              <Link href={`/admin/event/${event.id}/leads`} style={{ ...actionBtn, border: "1px solid #bbf7d0", background: "#f0fdf4", color: "#166534" }}>
                Contacts{newLeadCount > 0 ? ` (${newLeadCount > 99 ? "99+" : newLeadCount})` : ""}
              </Link>
              <Link href={`/admin/event/${event.id}/analytics`} style={{ ...actionBtn, border: "1px solid #bfdbfe", background: "#eff6ff", color: "#1d4ed8" }}>
                Statistiques
              </Link>
              {exchangesAdminAvailable ? (
                <Link href={`/admin/event/${event.id}/comments`} data-testid="event-card-comments-link" style={{ ...actionBtn, border: "1px solid #fde68a", background: "#fffbeb", color: "#92400e" }}>
                  Commentaires
                </Link>
              ) : null}
              {canTopup ? (
                <Link href={`/admin/event/${encodeURIComponent(event.id)}?topup=open`} data-testid="event-card-packs-participants" style={{ ...actionBtn, border: "1px solid #c4b5fd", background: "#7c3aed", color: "#fff" }}>
                  Packs participants
                </Link>
              ) : null}
              <button type="button" onClick={() => setQrOpen(true)} aria-label={TELECOMMANDE_QR_COPY.triggerAria} style={{ ...actionBtn, border: "1px solid rgba(15, 118, 110, 0.28)", background: "rgba(20, 184, 166, 0.08)", color: "#0f766e", cursor: "pointer" }}>
                <TelecommandeIcon size={14} />
              </button>
              {onRename ? (
                editing ? (
                  <span style={{ display: "inline-flex", gap: "0.3rem", alignItems: "center" }}>
                    <input
                      value={draft}
                      maxLength={200}
                      onChange={(e) => setDraft(e.target.value)}
                      aria-label="Nouveau titre de l’événement"
                      style={{ minHeight: "36px", borderRadius: "8px", border: "1px solid #93c5fd", padding: "0.3rem 0.45rem" }}
                    />
                    <button type="button" onClick={() => void saveTitle()} style={{ ...actionBtn, cursor: "pointer" }}>
                      OK
                    </button>
                  </span>
                ) : (
                  <button
                    type="button"
                    disabled={actionBusy}
                    onClick={() => {
                      setDraft(String(event.title || ""));
                      setEditing(true);
                    }}
                    style={{ ...actionBtn, border: "1px solid #e2e8f0", background: "#fff", cursor: "pointer" }}
                  >
                    Renommer
                  </button>
                )
              ) : null}
              <button type="button" disabled={actionBusy} onClick={() => onDuplicate?.(event.id)} style={{ ...actionBtn, border: "1px solid #cbd5e1", background: "#fff", cursor: "pointer" }}>
                Dupliquer
              </button>
              {typeof onSaveAsTemplate === "function" ? (
                <button type="button" disabled={actionBusy} onClick={() => onSaveAsTemplate(event.id)} style={{ ...actionBtn, border: "1px solid #ddd6fe", background: "#f5f3ff", color: "#5b21b6", cursor: "pointer" }}>
                  En modèle
                </button>
              ) : null}
              <button type="button" disabled={actionBusy} onClick={() => onDelete?.(event.id)} style={{ ...actionBtn, border: "1px solid #fecaca", background: "#fff5f5", color: "#b91c1c", cursor: "pointer" }}>
                Supprimer
              </button>
            </>
          ) : null}
        </div>
      ) : null}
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

function EventMetaLine({ event, formatDate }) {
  const { votes, participants } = eventCounts(event);
  const date = formatDate(event.startsAt || event.createdAt, event._localOnly ? "Date locale" : null);
  const bits = [date];
  if (participants !== null) bits.push(`${participants} participant${participants !== 1 ? "s" : ""}`);
  if (votes !== null) bits.push(`${votes} vote${votes !== 1 ? "s" : ""}`);
  return (
    <p style={{ margin: 0, fontSize: "0.78rem", color: "#64748b", fontWeight: 600 }}>
      {bits.join(" · ")}
    </p>
  );
}

export function OrganizedEventsList({
  events,
  featuredId,
  formatDate,
  newLeadCounts,
  actionEventId,
  exchangesAdminAvailable,
  organizerProfiles,
  onDuplicate,
  onSaveAsTemplate,
  onDelete,
  onRename,
}) {
  return (
    <div data-testid="organized-events-list" style={{ display: "grid", gap: "0.65rem", width: "100%" }}>
      {events.map((ev) => (
        <article
          key={ev.id}
          data-testid="organized-event-list-row"
          style={{
            display: "grid",
            gap: "0.55rem",
            padding: "0.85rem 0.95rem",
            borderRadius: "12px",
            border: ev.id === featuredId ? "1px solid #93c5fd" : "1px solid #e2e8f0",
            background: "#fff",
            minWidth: 0,
          }}
        >
          <div style={{ display: "flex", flexWrap: "wrap", gap: "0.4rem", alignItems: "center", justifyContent: "space-between" }}>
            <h2 style={{ margin: 0, fontSize: "0.98rem", fontWeight: 800, color: "#0f172a", overflowWrap: "anywhere" }}>
              {ev.title}
            </h2>
            <div style={{ display: "flex", flexWrap: "wrap", gap: "0.3rem" }}>
              <EventParticipationModeBadge event={ev} />
              <VisibilityChip event={ev} organizerProfiles={organizerProfiles} />
              <StatusChip event={ev} />
            </div>
          </div>
          <EventMetaLine event={ev} formatDate={formatDate} />
          <EventActions
            event={ev}
            newLeadCount={newLeadCounts[ev.id] || 0}
            actionBusy={actionEventId === ev.id}
            exchangesAdminAvailable={exchangesAdminAvailable}
            organizerProfiles={organizerProfiles}
            onDuplicate={onDuplicate}
            onSaveAsTemplate={onSaveAsTemplate}
            onDelete={onDelete}
            onRename={onRename}
          />
        </article>
      ))}
    </div>
  );
}

export function OrganizedEventsTable({
  events,
  featuredId,
  formatDate,
  newLeadCounts,
  actionEventId,
  exchangesAdminAvailable,
  organizerProfiles,
  onDuplicate,
  onSaveAsTemplate,
  onDelete,
  onRename,
}) {
  return (
    <div data-testid="organized-events-table" style={{ width: "100%", overflowX: "hidden" }}>
      <table style={{ width: "100%", borderCollapse: "collapse", background: "#fff", border: "1px solid #e2e8f0", borderRadius: "12px" }}>
        <thead>
          <tr style={{ textAlign: "left", background: "#f8fafc" }}>
            {["Événement", "Date", "Participants", "Votes", "Visibilité", "Statut", "Mode", "Actions"].map((label) => (
              <th key={label} style={{ padding: "0.55rem 0.6rem", fontSize: "0.7rem", fontWeight: 800, color: "#64748b", letterSpacing: "0.04em", textTransform: "uppercase" }}>
                {label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {events.map((ev) => {
            const { votes, participants } = eventCounts(ev);
            return (
              <tr key={ev.id} data-testid="organized-event-table-row" style={{ borderTop: "1px solid #e2e8f0", background: ev.id === featuredId ? "#f8fbff" : "#fff", verticalAlign: "top" }}>
                <td style={{ padding: "0.6rem", fontWeight: 800, color: "#0f172a", overflowWrap: "anywhere" }}>{ev.title}</td>
                <td style={{ padding: "0.6rem", fontSize: "0.78rem", color: "#475569", fontWeight: 600 }}>
                  {formatDate(ev.startsAt || ev.createdAt, ev._localOnly ? "Date locale" : null)}
                </td>
                <td style={{ padding: "0.6rem", fontSize: "0.8rem", fontWeight: 700 }}>{participants ?? "—"}</td>
                <td style={{ padding: "0.6rem", fontSize: "0.8rem", fontWeight: 700 }}>{votes ?? "—"}</td>
                <td style={{ padding: "0.6rem" }}>
                  <VisibilityChip event={ev} organizerProfiles={organizerProfiles} />
                </td>
                <td style={{ padding: "0.6rem" }}>
                  <StatusChip event={ev} />
                </td>
                <td style={{ padding: "0.6rem" }}>
                  <EventParticipationModeBadge event={ev} />
                </td>
                <td style={{ padding: "0.55rem", minWidth: "12rem" }}>
                  <EventActions
                    event={ev}
                    newLeadCount={newLeadCounts[ev.id] || 0}
                    actionBusy={actionEventId === ev.id}
                    exchangesAdminAvailable={exchangesAdminAvailable}
                    organizerProfiles={organizerProfiles}
                    onDuplicate={onDuplicate}
                    onSaveAsTemplate={onSaveAsTemplate}
                    onDelete={onDelete}
                    onRename={onRename}
                    compact
                  />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
