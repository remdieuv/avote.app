"use client";

import { Fragment, useState } from "react";
import { getEventUxState } from "@/lib/eventUxState";
import { resolvePublicationVisibilityStatus } from "@/lib/eventDiscoverMeta";
import { EventParticipationModeBadge } from "@/components/admin/EventParticipationModeBadge";
import {
  OrganizedEventActions,
  OrganizedEventTitleLink,
} from "@/components/admin/OrganizedEventShared";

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
        whiteSpace: "nowrap",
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
        whiteSpace: "nowrap",
        background: ux.color.bg,
        color: ux.color.color,
        border: `1px solid ${ux.color.border}`,
      }}
    >
      {ux.label}
    </span>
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

function OrganizedEventListRow({
  ev,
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
  const [moreOpen, setMoreOpen] = useState(false);
  return (
    <article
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
        <OrganizedEventTitleLink
          event={ev}
          as="h2"
          style={{ fontSize: "0.98rem", flex: "1 1 12rem" }}
        />
        <div style={{ display: "flex", flexWrap: "wrap", gap: "0.3rem" }}>
          <EventParticipationModeBadge event={ev} />
          <VisibilityChip event={ev} organizerProfiles={organizerProfiles} />
          <StatusChip event={ev} />
        </div>
      </div>
      <EventMetaLine event={ev} formatDate={formatDate} />
      <OrganizedEventActions
        event={ev}
        newLeadCount={newLeadCounts[ev.id] || 0}
        actionBusy={actionEventId === ev.id}
        exchangesAdminAvailable={exchangesAdminAvailable}
        onDuplicate={onDuplicate}
        onSaveAsTemplate={onSaveAsTemplate}
        onDelete={onDelete}
        onRename={onRename}
        moreOpen={moreOpen}
        onToggleMore={() => setMoreOpen((v) => !v)}
      />
    </article>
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
        <OrganizedEventListRow
          key={ev.id}
          ev={ev}
          featuredId={featuredId}
          formatDate={formatDate}
          newLeadCounts={newLeadCounts}
          actionEventId={actionEventId}
          exchangesAdminAvailable={exchangesAdminAvailable}
          organizerProfiles={organizerProfiles}
          onDuplicate={onDuplicate}
          onSaveAsTemplate={onSaveAsTemplate}
          onDelete={onDelete}
          onRename={onRename}
        />
      ))}
    </div>
  );
}

const TABLE_COLGROUP = (
  <colgroup>
    <col style={{ width: "16%" }} />
    <col style={{ width: "12%" }} />
    <col style={{ width: "7%" }} />
    <col style={{ width: "6%" }} />
    <col style={{ width: "10%" }} />
    <col style={{ width: "9%" }} />
    <col style={{ width: "8%" }} />
    <col style={{ width: "32%" }} />
  </colgroup>
);

const tableCell = {
  padding: "0.42rem 0.5rem",
  verticalAlign: "middle",
  whiteSpace: "nowrap",
};

function OrganizedEventTableRows({
  ev,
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
  const [moreOpen, setMoreOpen] = useState(false);
  const { votes, participants } = eventCounts(ev);
  const rowBg = ev.id === featuredId ? "#f8fbff" : "#fff";
  return (
    <Fragment>
      <tr
        data-testid="organized-event-table-row"
        style={{ borderTop: "1px solid #e2e8f0", background: rowBg }}
      >
        <td style={{ ...tableCell, fontWeight: 800, color: "#0f172a", maxWidth: 0 }}>
          <OrganizedEventTitleLink event={ev} nowrap />
        </td>
        <td style={{ ...tableCell, fontSize: "0.78rem", color: "#475569", fontWeight: 600 }}>
          {formatDate(ev.startsAt || ev.createdAt, ev._localOnly ? "Date locale" : null)}
        </td>
        <td style={{ ...tableCell, fontSize: "0.8rem", fontWeight: 700 }}>{participants ?? "—"}</td>
        <td style={{ ...tableCell, fontSize: "0.8rem", fontWeight: 700 }}>{votes ?? "—"}</td>
        <td style={tableCell}>
          <VisibilityChip event={ev} organizerProfiles={organizerProfiles} />
        </td>
        <td style={tableCell}>
          <StatusChip event={ev} />
        </td>
        <td style={tableCell}>
          <EventParticipationModeBadge event={ev} />
        </td>
        <td style={{ ...tableCell, whiteSpace: "nowrap" }}>
          <OrganizedEventActions
            event={ev}
            newLeadCount={newLeadCounts[ev.id] || 0}
            actionBusy={actionEventId === ev.id}
            exchangesAdminAvailable={exchangesAdminAvailable}
            onDuplicate={onDuplicate}
            onSaveAsTemplate={onSaveAsTemplate}
            onDelete={onDelete}
            onRename={onRename}
            moreOpen={moreOpen}
            onToggleMore={() => setMoreOpen((v) => !v)}
            showExtra={false}
            layout="table"
          />
        </td>
      </tr>
      {moreOpen ? (
        <tr
          data-testid="organized-event-table-more-row"
          style={{ background: rowBg }}
        >
          <td
            colSpan={8}
            style={{
              padding: "0.45rem 0.6rem 0.7rem",
              borderTop: "1px dashed #e2e8f0",
            }}
          >
            <OrganizedEventActions
              event={ev}
              newLeadCount={newLeadCounts[ev.id] || 0}
              actionBusy={actionEventId === ev.id}
              exchangesAdminAvailable={exchangesAdminAvailable}
              onDuplicate={onDuplicate}
              onSaveAsTemplate={onSaveAsTemplate}
              onDelete={onDelete}
              onRename={onRename}
              moreOpen
              onToggleMore={() => setMoreOpen(false)}
              extraOnly
            />
          </td>
        </tr>
      ) : null}
    </Fragment>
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
    <div
      data-testid="organized-events-table"
      style={{ width: "100%", overflowX: "auto" }}
    >
      <table
        className="organized-events-table"
        style={{
          width: "100%",
          minWidth: "1080px",
          tableLayout: "fixed",
          borderCollapse: "collapse",
          background: "#fff",
          border: "1px solid #e2e8f0",
          borderRadius: "12px",
        }}
      >
        {TABLE_COLGROUP}
        <thead>
          <tr style={{ textAlign: "left", background: "#f8fafc" }}>
            {["Événement", "Date", "Participants", "Votes", "Visibilité", "Statut", "Mode", "Actions"].map((label) => (
              <th
                key={label}
                style={{
                  padding: "0.42rem 0.5rem",
                  fontSize: "0.7rem",
                  fontWeight: 800,
                  color: "#64748b",
                  letterSpacing: "0.04em",
                  textTransform: "uppercase",
                  whiteSpace: "nowrap",
                }}
              >
                {label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {events.map((ev) => (
            <OrganizedEventTableRows
              key={ev.id}
              ev={ev}
              featuredId={featuredId}
              formatDate={formatDate}
              newLeadCounts={newLeadCounts}
              actionEventId={actionEventId}
              exchangesAdminAvailable={exchangesAdminAvailable}
              organizerProfiles={organizerProfiles}
              onDuplicate={onDuplicate}
              onSaveAsTemplate={onSaveAsTemplate}
              onDelete={onDelete}
              onRename={onRename}
            />
          ))}
        </tbody>
      </table>
      <style>{`
        @media (max-width: 1100px) {
          .organized-events-table th,
          .organized-events-table td {
            padding-left: 0.4rem;
            padding-right: 0.4rem;
          }
        }
      `}</style>
    </div>
  );
}
