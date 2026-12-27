"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { getEventUxState } from "@/lib/eventUxState";
import { usePrefersReducedMotion } from "@/hooks/usePrefersReducedMotion";
import { LiveMicroLabel } from "@/components/admin/LiveMicroIcon";
import {
  TelecommandeIcon,
  TelecommandeQrModal,
} from "@/components/admin/TelecommandeQrModal";
import { EVENT_PAGE_NAV_SHORT_EMOJI } from "@/lib/eventPageLabels";
import { resolvePublicationVisibilityStatus } from "@/lib/eventDiscoverMeta";
import { landingAdminHref } from "@/lib/landingAdminSections";
import { TELECOMMANDE_QR_COPY } from "@/lib/telecommandeQr";
import { EventParticipationModeBadge } from "@/components/admin/EventParticipationModeBadge";

/**
 * @param {{
 *   event: {
 *     id: string;
 *     title: string;
 *     slug: string;
 *     createdAt?: string;
 *     liveState?: string;
 *     displayState?: string;
 *     voteState?: string;
 *     pollCount?: number;
 *     voteCount?: number;
 *     participantCount?: number;
 *     participantsUsed?: number | null;
 *     participantsLimit?: number | null;
 *     isLiveConsumed?: boolean;
 *     isLocked?: boolean;
 *     landingEnabled?: boolean;
 *     visibility?: string;
 *     organizerProfileId?: string | null;
 *     city?: string | null;
 *     startsAt?: string | null;
 *     primaryThemeId?: string | null;
 *     secondaryThemeId?: string | null;
 *     discoverEligible?: boolean;
 *     _localOnly?: boolean;
 *   };
 *   featured?: boolean;
 *   newLeadCount?: number;
 *   formatDate: (iso: string | undefined, fallback?: string | null) => string;
 *   actionBusy?: boolean;
 *   onDuplicate?: (eventId: string) => void;
 *   onSaveAsTemplate?: (eventId: string) => void;
 *   onDelete?: (eventId: string) => void;
 *   onRename?: (eventId: string, title: string) => Promise<void>;
 *   organizerProfiles?: Array<{ id?: string; isPublic?: boolean } | null> | null;
 *   exchangesAdminAvailable?: boolean;
 * }} props
 */
const EVENT_TITLE_MAX_LEN = 200;

export function EventDashboardCard({
  event,
  featured,
  newLeadCount = 0,
  formatDate,
  actionBusy = false,
  onDuplicate,
  onSaveAsTemplate,
  onDelete,
  onRename,
  organizerProfiles = null,
  exchangesAdminAvailable = false,
}) {
  const ev = event;
  const ux = getEventUxState(ev);
  const badge = { label: ux.label, ...ux.color };
  const reducedMotion = usePrefersReducedMotion();
  const prevUxKeyRef = useRef(
    /** @type {string | undefined} */ (undefined),
  );
  const [badgeStatusEnter, setBadgeStatusEnter] = useState(false);
  const [cardStatusFlash, setCardStatusFlash] = useState(false);
  const [editingTitle, setEditingTitle] = useState(false);
  const [draftTitle, setDraftTitle] = useState("");
  const [renameError, setRenameError] = useState("");
  const [renameSaving, setRenameSaving] = useState(false);
  const [telecommandeQrOpen, setTelecommandeQrOpen] = useState(false);
  /** Cartes repliées par défaut — dépliage indépendant, état local conservé */
  const [detailsOpen, setDetailsOpen] = useState(false);
  const titleInputRef = useRef(/** @type {HTMLInputElement | null} */ (null));
  const skipBlurSaveRef = useRef(false);

  const isLiveUx = ux.key === "voting";
  const canRename = Boolean(onRename) && !ev._localOnly && Boolean(ev.id);
  const canShowTelecommandeQr = !ev._localOnly && Boolean(ev.id);
  const publication = resolvePublicationVisibilityStatus({
    visibility: ev.visibility,
    startsAt: ev.startsAt,
    primaryThemeId: ev.primaryThemeId,
    organizerProfileId: ev.organizerProfileId,
    profiles: organizerProfiles,
    discoverEligible: ev.discoverEligible,
  });
  const isPublic = publication.key !== "private";
  const isPublicIncomplete = publication.key === "public-incomplete";
  const visibilityLabel = publication.label;
  const generalConfigHref = landingAdminHref(ev.id, "general");
  const questionsAdminHref = landingAdminHref(ev.id, "questions");
  /** Aligné backend create-topup-session : réel + non terminé (avant/après saturation). */
  const canTopupCapacity =
    !ev._localOnly &&
    ev.isLiveConsumed === true &&
    ux.key !== "finished";
  const packsHref = `/admin/event/${encodeURIComponent(ev.id)}?topup=open`;

  useEffect(() => {
    const prev = prevUxKeyRef.current;
    const changed = prev !== undefined && prev !== ux.key;
    prevUxKeyRef.current = ux.key;
    if (!changed) return undefined;
    if (reducedMotion) return undefined;
    setBadgeStatusEnter(true);
    const tBadge = window.setTimeout(() => setBadgeStatusEnter(false), 420);
    let tFlash;
    if (featured) {
      setCardStatusFlash(true);
      tFlash = window.setTimeout(() => setCardStatusFlash(false), 680);
    }
    return () => {
      clearTimeout(tBadge);
      if (tFlash) clearTimeout(tFlash);
    };
  }, [ux.key, featured, reducedMotion]);

  useEffect(() => {
    if (!editingTitle) return;
    const t = window.setTimeout(() => titleInputRef.current?.focus(), 0);
    return () => window.clearTimeout(t);
  }, [editingTitle]);

  function startTitleEdit() {
    if (!canRename || actionBusy || renameSaving) return;
    setRenameError("");
    setDraftTitle(String(ev.title || "").trim());
    setEditingTitle(true);
  }

  function cancelTitleEdit() {
    skipBlurSaveRef.current = true;
    setEditingTitle(false);
    setDraftTitle("");
    setRenameError("");
  }

  async function commitTitleEdit() {
    if (!editingTitle || !onRename) return;
    const trimmed = draftTitle.trim();
    if (!trimmed) {
      setRenameError("Le titre ne peut pas être vide.");
      return;
    }
    if (trimmed.length > EVENT_TITLE_MAX_LEN) {
      setRenameError(`Maximum ${EVENT_TITLE_MAX_LEN} caractères.`);
      return;
    }
    if (trimmed === String(ev.title || "").trim()) {
      cancelTitleEdit();
      return;
    }
    setRenameSaving(true);
    setRenameError("");
    try {
      await onRename(ev.id, trimmed);
      setEditingTitle(false);
      setDraftTitle("");
    } catch (e) {
      setRenameError(e?.message || "Enregistrement impossible.");
    } finally {
      setRenameSaving(false);
    }
  }

  function handleTitleKeyDown(e) {
    if (e.key === "Enter") {
      e.preventDefault();
      skipBlurSaveRef.current = true;
      void commitTitleEdit();
    } else if (e.key === "Escape") {
      e.preventDefault();
      cancelTitleEdit();
    }
  }

  async function handleTitleBlur() {
    if (skipBlurSaveRef.current) {
      skipBlurSaveRef.current = false;
      return;
    }
    await commitTitleEdit();
  }

  const pc =
    typeof ev.pollCount === "number" && !Number.isNaN(ev.pollCount)
      ? ev.pollCount
      : null;
  const vc =
    typeof ev.voteCount === "number" && !Number.isNaN(ev.voteCount)
      ? ev.voteCount
      : null;
  const partRaw =
    typeof ev.participantsUsed === "number" && !Number.isNaN(ev.participantsUsed)
      ? ev.participantsUsed
      : typeof ev.participantCount === "number" && !Number.isNaN(ev.participantCount)
        ? ev.participantCount
        : null;
  const part = partRaw !== null ? Math.max(0, partRaw) : null;
  const participantsUsed =
    typeof ev.participantsUsed === "number" && !Number.isNaN(ev.participantsUsed)
      ? Math.max(0, ev.participantsUsed)
      : null;
  const participantsLimit =
    typeof ev.participantsLimit === "number" && !Number.isNaN(ev.participantsLimit)
      ? Math.max(1, ev.participantsLimit)
      : null;
  const hasParticipantsLimit = participantsLimit !== null;
  const safeParticipantsUsed = participantsUsed ?? 0;
  const participantsProgressRatio = hasParticipantsLimit
    ? safeParticipantsUsed / participantsLimit
    : null;
  const participantsProgressPercent = participantsProgressRatio !== null
    ? Math.max(0, Math.min(100, Math.round(participantsProgressRatio * 100)))
    : 0;
  const participantsTone =
    participantsProgressRatio === null || participantsProgressRatio < 0.8
      ? "neutral"
      : participantsProgressRatio < 1
        ? "soft"
        : "strong";
  const participantsLine =
    participantsLimit === null
      ? "Participants non disponibles"
      : `${safeParticipantsUsed} / ${participantsLimit} participants`;
  const participantsHint =
    participantsProgressRatio === null || participantsProgressRatio < 0.8
      ? ""
      : participantsProgressRatio < 1
        ? `⚠️ Plus que ${Math.max(0, participantsLimit - safeParticipantsUsed)} places restantes`
        : "🚫 Limite atteinte — nouveaux participants bloqués";
  const participantsTrackColor =
    participantsTone === "strong"
      ? "#fecaca"
      : participantsTone === "soft"
        ? "#fde68a"
        : "#dbeafe";
  const participantsFillColor =
    participantsTone === "strong"
      ? "#dc2626"
      : participantsTone === "soft"
        ? "#d97706"
        : "#2563eb";

  const metaParts = [];
  if (pc !== null) {
    metaParts.push(`${pc} question${pc !== 1 ? "s" : ""}`);
  }
  if (vc !== null) {
    metaParts.push(`${vc} vote${vc !== 1 ? "s" : ""}`);
  }
  if (part !== null) {
    metaParts.push(`${part} participant${part !== 1 ? "s" : ""}`);
  }
  const metaLine = metaParts.join(" · ");

  const dateSummary = formatDate(
    ev.startsAt || ev.createdAt,
    ev._localOnly ? "Date locale" : null,
  );
  const votesSummary =
    vc !== null ? `${vc} vote${vc !== 1 ? "s" : ""}` : null;
  const participantsSummary =
    part !== null
      ? `${part} participant${part !== 1 ? "s" : ""}`
      : participantsLimit !== null
        ? `${safeParticipantsUsed} / ${participantsLimit} participants`
        : null;

  const cardClass = [
    "avote-event-card",
    detailsOpen ? "avote-event-card--expanded" : "avote-event-card--collapsed",
    featured && (isLiveUx ? "avote-event-card--featured-live" : "avote-event-card--featured"),
    cardStatusFlash && "avote-event-card--flash",
    reducedMotion && "avote-event-card--reduced-motion",
  ]
    .filter(Boolean)
    .join(" ");

  const badgeClass = [
    "avote-event-badge",
    badgeStatusEnter && !reducedMotion && "avote-event-badge--enter",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <article
      className={cardClass}
      data-testid="event-dashboard-card"
      data-expanded={detailsOpen ? "true" : "false"}
    >
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "flex-start",
          justifyContent: "space-between",
          gap: "0.65rem",
          marginBottom: detailsOpen ? "0.65rem" : "0.45rem",
        }}
      >
        <div
          style={{
            flex: "1 1 12rem",
            minWidth: 0,
            display: "flex",
            flexDirection: "column",
            gap: "0.28rem",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "flex-start",
              gap: "0.35rem",
              minWidth: 0,
            }}
          >
            <button
              type="button"
              className="avote-event-card-toggle"
              aria-expanded={detailsOpen}
              aria-label={
                detailsOpen
                  ? "Replier les détails de l’événement"
                  : "Déplier les détails de l’événement"
              }
              data-testid="event-card-toggle"
              onClick={() => setDetailsOpen((v) => !v)}
              style={{
                flexShrink: 0,
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                width: "2rem",
                height: "2rem",
                padding: 0,
                borderRadius: "8px",
                border: "1px solid #e2e8f0",
                background: "#f8fafc",
                color: "#334155",
                fontSize: "0.85rem",
                fontWeight: 800,
                cursor: "pointer",
              }}
            >
              {detailsOpen ? "▾" : "▸"}
            </button>
            {editingTitle ? (
              <input
                ref={titleInputRef}
                type="text"
                value={draftTitle}
                maxLength={EVENT_TITLE_MAX_LEN}
                disabled={renameSaving || actionBusy}
                onChange={(e) => {
                  setDraftTitle(e.target.value);
                  if (renameError) setRenameError("");
                }}
                onKeyDown={handleTitleKeyDown}
                onBlur={() => void handleTitleBlur()}
                aria-label="Nouveau titre de l’événement"
                style={{
                  flex: "1 1 auto",
                  minWidth: 0,
                  margin: 0,
                  padding: "0.38rem 0.5rem",
                  fontSize: "1rem",
                  fontWeight: 800,
                  color: "#0f172a",
                  letterSpacing: "-0.02em",
                  lineHeight: 1.3,
                  borderRadius: "8px",
                  border: "1px solid #93c5fd",
                  background: "#fff",
                  boxShadow: "0 0 0 3px rgba(59, 130, 246, 0.12)",
                  boxSizing: "border-box",
                }}
              />
            ) : (
              <h2
                style={{
                  margin: 0,
                  fontSize: "1.08rem",
                  fontWeight: 800,
                  color: "#0f172a",
                  letterSpacing: "-0.02em",
                  lineHeight: 1.3,
                  flex: "1 1 auto",
                  minWidth: 0,
                }}
              >
                {ev.title}
              </h2>
            )}
            {!editingTitle && detailsOpen && canRename ? (
              <button
                type="button"
                onClick={startTitleEdit}
                disabled={actionBusy || renameSaving}
                aria-label="Renommer l’événement"
                title="Renommer"
                style={{
                  flexShrink: 0,
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  width: "2rem",
                  height: "2rem",
                  padding: 0,
                  borderRadius: "8px",
                  border: "1px solid #e2e8f0",
                  background: "#f8fafc",
                  color: "#475569",
                  fontSize: "0.9rem",
                  cursor: actionBusy || renameSaving ? "not-allowed" : "pointer",
                  opacity: actionBusy || renameSaving ? 0.55 : 1,
                }}
              >
                ✏️
              </button>
            ) : null}
            {!editingTitle && detailsOpen && canShowTelecommandeQr ? (
              <button
                type="button"
                onClick={() => setTelecommandeQrOpen(true)}
                disabled={actionBusy}
                aria-label={TELECOMMANDE_QR_COPY.triggerAria}
                title={TELECOMMANDE_QR_COPY.triggerButton}
                data-testid="event-card-telecommande-qr"
                style={{
                  flexShrink: 0,
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  width: "2rem",
                  height: "2rem",
                  padding: 0,
                  borderRadius: "8px",
                  border: "1px solid rgba(15, 118, 110, 0.28)",
                  background: "rgba(20, 184, 166, 0.08)",
                  color: "#0f766e",
                  cursor: actionBusy ? "not-allowed" : "pointer",
                  opacity: actionBusy ? 0.55 : 1,
                }}
              >
                <TelecommandeIcon size={16} />
              </button>
            ) : null}
          </div>
          {editingTitle ? (
            <p
              style={{
                margin: 0,
                fontSize: "0.68rem",
                color: "#64748b",
                fontWeight: 600,
              }}
            >
              {renameSaving
                ? "Enregistrement…"
                : `Entrée pour enregistrer · Échap pour annuler · ${draftTitle.trim().length}/${EVENT_TITLE_MAX_LEN}`}
            </p>
          ) : null}
          {renameError ? (
            <p
              role="alert"
              style={{
                margin: 0,
                fontSize: "0.72rem",
                color: "#b91c1c",
                fontWeight: 700,
              }}
            >
              {renameError}
            </p>
          ) : null}
        </div>
        <div
          style={{
            flexShrink: 0,
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            justifyContent: "flex-end",
            gap: "0.35rem",
          }}
        >
          <EventParticipationModeBadge event={ev} />
          <span
            className="avote-event-visibility-badge"
            data-testid="event-card-visibility-badge"
            data-visibility={
              publication.key === "private"
                ? "private"
                : publication.key === "public-incomplete"
                  ? "public-incomplete"
                  : "public"
            }
            data-publication-status={publication.key}
            title={
              isPublicIncomplete
                ? "Public — conditions annuaire à compléter"
                : visibilityLabel
            }
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "0.28rem",
              fontSize: "0.68rem",
              fontWeight: 800,
              letterSpacing: "0.06em",
              textTransform: "uppercase",
              padding: "0.32rem 0.58rem",
              borderRadius: "999px",
              border: isPublicIncomplete
                ? "1px solid rgba(245, 158, 11, 0.45)"
                : isPublic
                  ? "1px solid rgba(22, 163, 74, 0.35)"
                  : "1px solid rgba(100, 116, 139, 0.35)",
              background: isPublicIncomplete
                ? "rgba(245, 158, 11, 0.14)"
                : isPublic
                  ? "rgba(22, 163, 74, 0.12)"
                  : "rgba(100, 116, 139, 0.12)",
              color: isPublicIncomplete
                ? "#92400e"
                : isPublic
                  ? "#166534"
                  : "#475569",
            }}
          >
            {isPublic ? <GlobeIcon /> : <LockIcon />}
            {visibilityLabel}
          </span>
          <span
            className={badgeClass}
            style={{
              fontSize: "0.68rem",
              fontWeight: 800,
              letterSpacing: "0.06em",
              textTransform: "uppercase",
              padding: "0.32rem 0.65rem",
              borderRadius: "999px",
              background: badge.bg,
              color: badge.color,
              border: `1px solid ${badge.border}`,
            }}
          >
            {isLiveUx ? (
              <span
                className={
                  reducedMotion
                    ? "avote-event-badge-live-dot avote-event-badge-live-dot--static"
                    : "avote-event-badge-live-dot"
                }
                aria-hidden
              />
            ) : null}
            {badge.label}
          </span>
        </div>
      </div>

      {!detailsOpen ? (
        <div
          className="avote-event-card-summary"
          data-testid="event-card-collapsed-summary"
          style={{
            display: "grid",
            gap: "0.2rem",
            marginBottom: "0.75rem",
          }}
        >
          <p
            style={{
              margin: 0,
              fontSize: "0.8rem",
              color: "#64748b",
              fontWeight: 600,
              lineHeight: 1.35,
            }}
          >
            {dateSummary}
          </p>
          {isPublicIncomplete && !ev._localOnly ? (
            <div
              data-testid="event-card-publish-gaps-collapsed"
              style={{
                marginTop: "0.2rem",
                padding: "0.45rem 0.55rem",
                borderRadius: "8px",
                border: "1px solid rgba(245, 158, 11, 0.4)",
                background: "rgba(255, 251, 235, 0.9)",
              }}
            >
              <p
                style={{
                  margin: "0 0 0.25rem",
                  fontSize: "0.74rem",
                  fontWeight: 750,
                  color: "#92400e",
                }}
              >
                Pour l’annuaire, il manque :
              </p>
              <ul
                style={{
                  margin: "0 0 0.4rem",
                  paddingLeft: "1rem",
                  fontSize: "0.72rem",
                  color: "#92400e",
                  lineHeight: 1.35,
                }}
              >
                {publication.gaps.map((g) => (
                  <li key={g}>{g}</li>
                ))}
              </ul>
              <Link
                href={generalConfigHref}
                data-testid="event-card-edit-info-link-collapsed"
                style={{
                  fontSize: "0.74rem",
                  fontWeight: 750,
                  color: "#b45309",
                  textDecoration: "underline",
                }}
              >
                Compléter dans la config
              </Link>
            </div>
          ) : null}
          {participantsSummary || votesSummary ? (
            <p
              style={{
                margin: 0,
                fontSize: "0.8rem",
                color: "#475569",
                fontWeight: 600,
                lineHeight: 1.35,
              }}
            >
              {[participantsSummary, votesSummary].filter(Boolean).join(" · ")}
            </p>
          ) : null}
        </div>
      ) : null}

      {/* Toujours monté : conserve renommage / réglages en cours au repli */}
      <div hidden={!detailsOpen} data-testid="event-card-details">
      <p
        style={{
          margin: "0 0 0.35rem",
          fontSize: "0.84rem",
          color: "#64748b",
          fontWeight: 500,
        }}
      >
        {formatDate(
          ev.createdAt,
          ev._localOnly ? "Date locale" : null,
        )}
      </p>

      {!ev._localOnly ? (
        <div
          data-testid="event-card-info-redirect"
          style={{
            margin: "0 0 0.85rem",
            padding: "0.7rem 0.75rem 0.75rem",
            borderRadius: "10px",
            border: isPublicIncomplete
              ? "1px solid rgba(245, 158, 11, 0.4)"
              : "1px solid #e2e8f0",
            background: isPublicIncomplete
              ? "rgba(255, 251, 235, 0.85)"
              : "#f8fafc",
          }}
        >
          <h3
            style={{
              margin: "0 0 0.4rem",
              fontSize: "0.78rem",
              fontWeight: 800,
              letterSpacing: "0.04em",
              textTransform: "uppercase",
              color: "#475569",
            }}
          >
            Informations de l’événement
          </h3>
          <p
            style={{
              margin: "0 0 0.55rem",
              fontSize: "0.8rem",
              color: "#475569",
              lineHeight: 1.45,
              fontWeight: 500,
            }}
          >
            Retrouvez les informations générales et les paramètres de visibilité
            de votre événement dans la configuration du mini-site.
          </p>
          {isPublicIncomplete ? (
            <div
              data-testid="event-card-publish-gaps"
              style={{
                margin: "0 0 0.55rem",
                fontSize: "0.74rem",
                color: "#92400e",
              }}
            >
              <p style={{ margin: "0 0 0.25rem", fontWeight: 750 }}>
                Pour apparaître dans l’annuaire AVOTE, il manque :
              </p>
              <ul style={{ margin: 0, paddingLeft: "1rem" }}>
                {publication.gaps.map((g) => (
                  <li key={g}>{g}</li>
                ))}
              </ul>
            </div>
          ) : null}
          <Link
            href={generalConfigHref}
            data-testid="event-card-edit-info-link"
            style={{
              display: "inline-flex",
              alignItems: "center",
              fontSize: "0.8rem",
              fontWeight: 750,
              color: isPublicIncomplete ? "#b45309" : "#1d4ed8",
              textDecoration: "none",
            }}
          >
            {isPublicIncomplete
              ? "Compléter la configuration"
              : "Modifier les informations de l’événement"}
          </Link>
        </div>
      ) : null}

      {metaLine ? (
        <p
          style={{
            margin: "0 0 0.5rem",
            fontSize: "0.8rem",
            color: "#475569",
            fontWeight: 600,
          }}
        >
          {metaLine}
        </p>
      ) : null}
      <p
        style={{
          margin: metaLine ? "0 0 0.8rem" : "0.1rem 0 0.8rem",
          fontSize: "0.8rem",
          color: "#334155",
          fontWeight: 700,
        }}
      >
        {participantsLine}
      </p>
      {hasParticipantsLimit ? (
        <div style={{ margin: "-0.45rem 0 0.55rem" }}>
          <div
            style={{
              width: "100%",
              height: "7px",
              borderRadius: "999px",
              background: participantsTrackColor,
              overflow: "hidden",
            }}
            aria-hidden
          >
            <div
              style={{
                width: `${participantsProgressPercent}%`,
                height: "100%",
                borderRadius: "999px",
                background: participantsFillColor,
                transition: "width 220ms ease",
              }}
            />
          </div>
          {participantsHint ? (
            <p
              style={{
                margin: "0.38rem 0 0",
                fontSize: "0.72rem",
                fontWeight: 700,
                color: participantsTone === "strong" ? "#b91c1c" : "#92400e",
                lineHeight: 1.3,
              }}
            >
              {participantsHint}
            </p>
          ) : null}
          {canTopupCapacity ? (
            <Link
              href={packsHref}
              data-testid="event-card-packs-participants"
              style={{
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                marginTop: "0.55rem",
                padding: "0.42rem 0.85rem",
                borderRadius: "999px",
                border: "1px solid #c4b5fd",
                background: "linear-gradient(180deg, #8b5cf6 0%, #7c3aed 100%)",
                color: "#fff",
                fontSize: "0.76rem",
                fontWeight: 800,
                textDecoration: "none",
                whiteSpace: "nowrap",
              }}
            >
              Packs participants
            </Link>
          ) : null}
        </div>
      ) : canTopupCapacity ? (
        <div style={{ margin: "0 0 0.75rem" }}>
          <Link
            href={packsHref}
            data-testid="event-card-packs-participants"
            style={{
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              padding: "0.42rem 0.85rem",
              borderRadius: "999px",
              border: "1px solid #c4b5fd",
              background: "linear-gradient(180deg, #8b5cf6 0%, #7c3aed 100%)",
              color: "#fff",
              fontSize: "0.76rem",
              fontWeight: 800,
              textDecoration: "none",
              whiteSpace: "nowrap",
            }}
          >
            Packs participants
          </Link>
        </div>
      ) : null}

      {!ev._localOnly && ev.slug ? (
        <p
          style={{
            margin: "0 0 1rem",
            fontSize: "0.72rem",
            color: "#94a3b8",
            fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
            letterSpacing: "-0.02em",
          }}
        >
          {ev.slug}
        </p>
      ) : ev._localOnly ? (
        <p
          style={{
            margin: "0 0 1rem",
            fontSize: "0.78rem",
            color: "#94a3b8",
            fontWeight: 500,
          }}
        >
          Enregistré sur cet appareil — créez l’événement sur le serveur pour la
          régie complète.
        </p>
      ) : (
        <div style={{ marginBottom: "1rem" }} />
      )}

      <div
        style={{
          display: "flex",
          flexDirection: "column",
          gap: "0.55rem",
          marginBottom: "0.55rem",
        }}
        className="avote-event-card-secondary-actions"
      >
        {ev._localOnly ? (
          <span
            title="Créez l’événement sur le serveur pour personnaliser la salle."
            style={{
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              padding: "0.55rem 0.95rem",
              fontSize: "0.84rem",
              fontWeight: 600,
              borderRadius: "10px",
              border: "1px solid #e2e8f0",
              background: "#f8fafc",
              color: "#94a3b8",
              cursor: "not-allowed",
              textAlign: "center",
            }}
          >
            Configuration indisponible
          </span>
        ) : (
          <>
            <div
              style={{
                marginTop: "0.1rem",
                fontSize: "0.62rem",
                fontWeight: 700,
                letterSpacing: "0.08em",
                textTransform: "uppercase",
                color: "rgba(148, 163, 184, 0.82)",
              }}
            >
              Configuration
            </div>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
                gap: "0.45rem",
              }}
            >
              <Link
                href={`/admin/event/${ev.id}/leads`}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  padding: "0.55rem 0.95rem",
                  fontSize: "0.84rem",
                  fontWeight: 700,
                  borderRadius: "10px",
                  textDecoration: "none",
                  border: "1px solid #bbf7d0",
                  background: "#f0fdf4",
                  color: "#166534",
                  textAlign: "center",
                }}
              >
                Contacts
                {newLeadCount > 0 ? (
                  <span
                    style={{
                      marginLeft: "0.35rem",
                      display: "inline-flex",
                      minWidth: "1.1rem",
                      height: "1.1rem",
                      borderRadius: "999px",
                      alignItems: "center",
                      justifyContent: "center",
                      padding: "0 0.3rem",
                      background: "#dcfce7",
                      border: "1px solid #86efac",
                      color: "#166534",
                      fontSize: "0.66rem",
                      fontWeight: 800,
                      lineHeight: 1,
                    }}
                    aria-label={`${newLeadCount} nouveaux contacts`}
                    title={`${newLeadCount} nouveaux contacts`}
                  >
                    {newLeadCount > 99 ? "99+" : newLeadCount}
                  </span>
                ) : null}
              </Link>
              <Link
                href={`/admin/event/${ev.id}/analytics`}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  padding: "0.55rem 0.95rem",
                  fontSize: "0.84rem",
                  fontWeight: 700,
                  borderRadius: "10px",
                  textDecoration: "none",
                  border: "1px solid #bfdbfe",
                  background: "#eff6ff",
                  color: "#1d4ed8",
                  textAlign: "center",
                }}
              >
                Statistiques
              </Link>
              {exchangesAdminAvailable ? (
                <Link
                  href={`/admin/event/${ev.id}/comments`}
                  data-testid="event-card-comments-link"
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    padding: "0.55rem 0.95rem",
                    fontSize: "0.84rem",
                    fontWeight: 700,
                    borderRadius: "10px",
                    textDecoration: "none",
                    border: "1px solid #fde68a",
                    background: "#fffbeb",
                    color: "#92400e",
                    textAlign: "center",
                    gridColumn: "1 / -1",
                  }}
                >
                  Commentaires
                </Link>
              ) : null}
            </div>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "1fr 1fr",
                gap: "0.45rem",
              }}
            >
              <button
                type="button"
                disabled={actionBusy}
                onClick={() => onDuplicate?.(ev.id)}
                style={{
                  padding: "0.5rem 0.75rem",
                  fontSize: "0.8rem",
                  fontWeight: 700,
                  borderRadius: "9px",
                  border: "1px solid #cbd5e1",
                  background: "#fff",
                  color: actionBusy ? "#94a3b8" : "#334155",
                  cursor: actionBusy ? "not-allowed" : "pointer",
                }}
              >
                {actionBusy ? "..." : "Dupliquer"}
              </button>
              {typeof onSaveAsTemplate === "function" ? (
                <button
                  type="button"
                  disabled={actionBusy}
                  onClick={() => onSaveAsTemplate(ev.id)}
                  style={{
                    padding: "0.5rem 0.75rem",
                    fontSize: "0.8rem",
                    fontWeight: 700,
                    borderRadius: "9px",
                    border: "1px solid #ddd6fe",
                    background: "#f5f3ff",
                    color: actionBusy ? "#c4b5fd" : "#5b21b6",
                    cursor: actionBusy ? "not-allowed" : "pointer",
                  }}
                >
                  {actionBusy ? "..." : "En modèle"}
                </button>
              ) : null}
              <button
                type="button"
                disabled={actionBusy}
                onClick={() => onDelete?.(ev.id)}
                style={{
                  padding: "0.5rem 0.75rem",
                  fontSize: "0.8rem",
                  fontWeight: 700,
                  borderRadius: "9px",
                  border: "1px solid #fecaca",
                  background: "#fff5f5",
                  color: actionBusy ? "#fda4af" : "#b91c1c",
                  cursor: actionBusy ? "not-allowed" : "pointer",
                  gridColumn: typeof onSaveAsTemplate === "function" ? "1 / -1" : undefined,
                }}
              >
                {actionBusy ? "..." : "Supprimer"}
              </button>
            </div>
          </>
        )}
      </div>
      </div>

      <div
        style={{
          marginTop: "auto",
          display: "flex",
          flexDirection: "column",
          gap: "0.55rem",
        }}
        className="avote-event-card-actions"
        data-testid="event-card-primary-actions"
      >
        <Link
          href={`/admin/event/${ev.id}`}
          data-testid="event-card-regie"
          style={{
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            minHeight: "44px",
            padding: "0.72rem 1rem",
            fontSize: "0.88rem",
            fontWeight: 800,
            borderRadius: "10px",
            textDecoration: "none",
            border: "1px solid #1e40af",
            background: "linear-gradient(180deg, #2563eb, #1d4ed8)",
            color: "#fff",
            boxShadow: "0 2px 10px rgba(37, 99, 235, 0.32)",
            boxSizing: "border-box",
            textAlign: "center",
          }}
        >
          Ouvrir la régie
        </Link>

        {!ev._localOnly ? (
          <div
            className="avote-event-card-universe-row"
            data-testid="event-card-universe-actions"
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
              gap: "0.45rem",
            }}
          >
            <Link
              href={`/admin/events/${ev.id}/live`}
              className="avote-universe-link avote-universe-link--live"
              data-testid="event-card-salle-live"
              style={{
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                minHeight: "40px",
                padding: "0.55rem 0.95rem",
                fontSize: "0.84rem",
                fontWeight: 600,
                borderRadius: "10px",
                textDecoration: "none",
                border: "1px solid rgba(59, 130, 246, 0.24)",
                background: "rgba(59, 130, 246, 0.12)",
                color: "#1e3a8a",
                textAlign: "center",
                boxSizing: "border-box",
              }}
            >
              <LiveMicroLabel />
            </Link>
            <Link
              href={`/admin/events/${ev.id}/landing`}
              className="avote-universe-link avote-universe-link--landing"
              data-testid="event-card-minisite"
              style={{
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                minHeight: "40px",
                padding: "0.55rem 0.95rem",
                fontSize: "0.84rem",
                fontWeight: 700,
                borderRadius: "10px",
                textDecoration: "none",
                border: "1px solid rgba(168, 85, 247, 0.24)",
                background: "rgba(168, 85, 247, 0.12)",
                color: "#6d28d9",
                textAlign: "center",
                boxSizing: "border-box",
              }}
            >
              {EVENT_PAGE_NAV_SHORT_EMOJI}
            </Link>
          </div>
        ) : null}

        {!ev._localOnly ? (
          <Link
            href={questionsAdminHref}
            data-testid="event-card-questions"
            style={{
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              minHeight: "40px",
              padding: "0.5rem 0.9rem",
              fontSize: "0.82rem",
              fontWeight: 700,
              borderRadius: "10px",
              textDecoration: "none",
              border: "1px solid rgba(109, 40, 217, 0.22)",
              background: "#fff",
              color: "#6d28d9",
              textAlign: "center",
              boxSizing: "border-box",
            }}
          >
            Gestion des questions
          </Link>
        ) : null}

        {canShowTelecommandeQr ? (
          <TelecommandeQrModal
            open={telecommandeQrOpen}
            onClose={() => setTelecommandeQrOpen(false)}
            eventId={ev.id}
            eventTitle={ev.title}
          />
        ) : null}
      </div>

      <style>{`
        .avote-event-card {
          position: relative;
          display: flex;
          flex-direction: column;
          padding: 1.25rem 1.35rem;
          border-radius: 14px;
          border: 1px solid #e8ecf1;
          background: #fff;
          box-shadow: 0 2px 8px rgba(15, 23, 42, 0.06);
          box-sizing: border-box;
          min-height: 0;
          width: 100%;
          max-width: 100%;
          transition:
            transform 0.2s ease-out,
            box-shadow 0.2s ease-out,
            border-color 0.22s ease-out,
            background 0.22s ease-out;
        }
        .avote-event-card--collapsed {
          padding: 1rem 1.15rem;
        }
        .avote-event-card--featured {
          border: 1px solid color-mix(in srgb, #2563eb 38%, #e2e8f0);
          background: linear-gradient(165deg, rgba(239, 246, 255, 0.72) 0%, #ffffff 38%);
          box-shadow:
            0 14px 44px rgba(37, 99, 235, 0.1),
            0 4px 14px rgba(15, 23, 42, 0.06);
        }
        .avote-event-card--featured-live {
          border: 1px solid color-mix(in srgb, #16a34a 40%, #e2e8f0);
          background: linear-gradient(165deg, rgba(240, 253, 244, 0.78) 0%, #ffffff 42%);
          box-shadow:
            0 14px 40px rgba(22, 163, 74, 0.14),
            0 4px 16px rgba(15, 23, 42, 0.07);
          transform: scale(1.005);
        }
        .avote-event-card--flash.avote-event-card--featured,
        .avote-event-card--flash.avote-event-card--featured-live {
          border-color: color-mix(in srgb, #22c55e 55%, #e2e8f0);
          box-shadow:
            0 16px 48px rgba(22, 163, 74, 0.16),
            0 6px 18px rgba(15, 23, 42, 0.08);
        }
        .avote-event-badge {
          display: inline-flex;
          align-items: center;
          gap: 0.35rem;
          transition:
            background-color 0.22s ease-out,
            border-color 0.22s ease-out,
            color 0.22s ease-out,
            transform 0.22s ease-out,
            opacity 0.22s ease-out;
        }
        .avote-event-badge--enter {
          animation: avoteBadgeStatusIn 0.42s ease-out 1;
        }
        @keyframes avoteBadgeStatusIn {
          from {
            opacity: 0.92;
            transform: scale(0.97);
          }
          to {
            opacity: 1;
            transform: scale(1);
          }
        }
        .avote-event-badge-live-dot {
          width: 6px;
          height: 6px;
          border-radius: 50%;
          background: #16a34a;
          flex-shrink: 0;
          animation: avoteLiveDotPulse 2.6s ease-in-out infinite;
        }
        .avote-event-badge-live-dot--static {
          animation: none;
          opacity: 0.9;
        }
        .avote-universe-link {
          transition:
            background-color 0.18s ease,
            border-color 0.18s ease,
            color 0.18s ease;
        }
        @keyframes avoteLiveDotPulse {
          0%,
          100% {
            opacity: 0.78;
            transform: scale(1);
          }
          50% {
            opacity: 1;
            transform: scale(1.1);
          }
        }
        @media (min-width: 768px) and (hover: hover) {
          .avote-event-card:hover {
            transform: translateY(-2px);
            box-shadow:
              0 10px 32px rgba(15, 23, 42, 0.1),
              0 4px 12px rgba(15, 23, 42, 0.06);
          }
          .avote-universe-link--live:hover {
            background: rgba(59, 130, 246, 0.18) !important;
            border-color: rgba(59, 130, 246, 0.32) !important;
          }
          .avote-universe-link--landing:hover {
            background: rgba(168, 85, 247, 0.18) !important;
            border-color: rgba(168, 85, 247, 0.32) !important;
          }
          .avote-event-card--featured:hover {
            transform: translateY(-2px);
            box-shadow:
              0 18px 52px rgba(37, 99, 235, 0.14),
              0 8px 22px rgba(15, 23, 42, 0.08);
          }
          .avote-event-card--featured-live:hover {
            transform: translateY(-2px) scale(1.005);
            box-shadow:
              0 20px 52px rgba(22, 163, 74, 0.16),
              0 8px 22px rgba(15, 23, 42, 0.08);
          }
        }
        @media (max-width: 520px) {
          .avote-event-card-universe-row {
            grid-template-columns: 1fr;
          }
        }
        @media (prefers-reduced-motion: reduce) {
          .avote-event-card,
          .avote-universe-link,
          .avote-event-badge {
            transition-duration: 0.05s;
          }
          .avote-event-badge--enter {
            animation: none;
          }
          .avote-event-badge-live-dot {
            animation: none;
          }
          .avote-event-card--featured-live {
            transform: none;
          }
          @media (min-width: 768px) and (hover: hover) {
            .avote-event-card--featured-live:hover {
              transform: translateY(-2px);
            }
          }
        }
        .avote-event-card--reduced-motion.avote-event-card--featured-live {
          transform: none;
        }
        .avote-event-card--reduced-motion .avote-event-badge--enter {
          animation: none;
        }
        .avote-event-card--reduced-motion .avote-event-badge-live-dot {
          animation: none;
        }
        @media (min-width: 768px) and (hover: hover) {
          .avote-event-card--reduced-motion.avote-event-card--featured-live:hover {
            transform: translateY(-2px);
          }
        }
      `}</style>
    </article>
  );
}

function GlobeIcon() {
  return (
    <svg
      width="12"
      height="12"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18" />
      <path d="M12 3a14 14 0 0 1 0 18" />
      <path d="M12 3a14 14 0 0 0 0 18" />
    </svg>
  );
}

function LockIcon() {
  return (
    <svg
      width="12"
      height="12"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <rect x="5" y="11" width="14" height="10" rx="2" />
      <path d="M8 11V8a4 4 0 0 1 8 0v3" />
    </svg>
  );
}
