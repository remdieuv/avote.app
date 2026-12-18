"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  deleteOrgaCommentBlock,
  fetchExchangesOrgaSettings,
  fetchOrgaCommentBlocks,
  fetchOrgaCommentReports,
  fetchOrgaModerationComments,
  patchArticleCommentsClosed,
  patchPhotoCommentsClosed,
  postOrgaCommentBlock,
  postOrgaModerationAction,
  postOrgaOfficialComment,
  postOrgaOfficialReply,
  postOrgaPin,
  postOrgaReportReview,
} from "@/lib/exchangesOrgaApi";
import { landingAdminHref } from "@/lib/landingAdminSections";
import { adminContentShellStyle } from "@/lib/adminLayout";
import {
  commentStatusLabel,
  moderationAuthorInitials,
  moderationAuthorLabel,
  reportStatusLabel,
} from "@/lib/exchangesStatus";

const STATUS_FILTERS = [
  { value: "ALL", label: "Tous statuts" },
  { value: "PUBLISHED", label: "Publiés" },
  { value: "PENDING", label: "En attente" },
  { value: "REJECTED", label: "Refusés" },
  { value: "HIDDEN", label: "Masqués" },
  { value: "DELETED", label: "Supprimés" },
];

const CONTEXT_FILTERS = [
  { value: "ALL", label: "Tous contextes" },
  { value: "EVENT", label: "Discussion générale" },
  { value: "ARTICLE", label: "Articles" },
  { value: "PHOTO", label: "Moments" },
];

const REJECT_REASONS = [
  "Contenu inapproprié",
  "Hors sujet",
  "Spam",
  "Autre",
];

/**
 * @param {{ eventId: string; eventTitle?: string; eventSlug?: string | null }} props
 */
export function EventCommentsWorkspace({
  eventId,
  eventTitle = "Événement",
  eventSlug = null,
}) {
  const [available, setAvailable] = useState(/** @type {boolean | null} */ (null));
  const [items, setItems] = useState(/** @type {any[]} */ ([]));
  const [counters, setCounters] = useState(/** @type {Record<string, number> | null} */ (null));
  const [nextCursor, setNextCursor] = useState(/** @type {string | null} */ (null));
  const [status, setStatus] = useState("ALL");
  const [context, setContext] = useState("ALL");
  const [reportedOnly, setReportedOnly] = useState(false);
  const [q, setQ] = useState("");
  const [qDraft, setQDraft] = useState("");
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState(/** @type {string | null} */ (null));
  const [busyId, setBusyId] = useState(/** @type {string | null} */ (null));
  const [expandedReports, setExpandedReports] = useState(
    /** @type {Record<string, any[]>} */ ({}),
  );
  const [blocks, setBlocks] = useState(/** @type {any[]} */ ([]));
  const [showBlocks, setShowBlocks] = useState(false);
  const [composeOpen, setComposeOpen] = useState(false);
  const [composeBody, setComposeBody] = useState("");
  const [composeOfficial, setComposeOfficial] = useState(true);
  const [replyFor, setReplyFor] = useState(/** @type {string | null} */ (null));
  const [replyBody, setReplyBody] = useState("");
  const [replyOfficial, setReplyOfficial] = useState(true);
  const [profileHint, setProfileHint] = useState(/** @type {string | null} */ (null));
  const [flash, setFlash] = useState(/** @type {string | null} */ (null));
  const [settings, setSettings] = useState(/** @type {any} */ (null));
  const [openThreads, setOpenThreads] = useState(
    /** @type {Record<string, boolean>} */ ({}),
  );

  const loadBlocks = useCallback(async () => {
    const { res, body } = await fetchOrgaCommentBlocks(eventId);
    if (res.ok && Array.isArray(body?.items)) setBlocks(body.items);
  }, [eventId]);

  const loadPage = useCallback(
    async ({ append = false, cursor = null } = {}) => {
      if (append) setLoadingMore(true);
      else setLoading(true);
      setError(null);
      const { res, body } = await fetchOrgaModerationComments(eventId, {
        status,
        context,
        reported: reportedOnly,
        q: q || undefined,
        cursor,
      });
      if (!res.ok || body?.available === false) {
        setError(
          typeof body?.error === "string"
            ? body.error
            : "Chargement impossible.",
        );
        setLoading(false);
        setLoadingMore(false);
        return;
      }
      setAvailable(true);
      const nextItems = Array.isArray(body.items) ? body.items : [];
      setItems((prev) => (append ? [...prev, ...nextItems] : nextItems));
      setNextCursor(typeof body.nextCursor === "string" ? body.nextCursor : null);
      if (body.counters && typeof body.counters === "object") {
        setCounters(body.counters);
      }
      setLoading(false);
      setLoadingMore(false);
    },
    [eventId, status, context, reportedOnly, q],
  );

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { res, body } = await fetchExchangesOrgaSettings(eventId);
      if (cancelled) return;
      if (!res.ok || body?.available !== true) {
        setAvailable(false);
        setLoading(false);
        return;
      }
      setSettings(body.settings || null);
      setAvailable(true);
      await loadPage({ append: false });
      await loadBlocks();
    })();
    return () => {
      cancelled = true;
    };
  }, [eventId]); // eslint-disable-line react-hooks/exhaustive-deps -- bootstrap once

  useEffect(() => {
    if (available !== true) return;
    void loadPage({ append: false });
  }, [status, context, reportedOnly, q, available, loadPage]);

  const countersRow = useMemo(() => {
    if (!counters) return null;
    return [
      { label: "Total", value: counters.total ?? 0 },
      { label: "Publiés", value: counters.published ?? 0 },
      { label: "En attente", value: counters.pending ?? 0 },
      { label: "Signalés", value: counters.reported ?? 0 },
    ];
  }, [counters]);

  async function runAction(commentId, action, payload = {}) {
    setBusyId(commentId);
    setFlash(null);
    setProfileHint(null);
    const { res, body } = await postOrgaModerationAction(
      eventId,
      commentId,
      action,
      payload,
    );
    setBusyId(null);
    if (!res.ok) {
      setError(
        typeof body?.error === "string" ? body.error : "Action impossible.",
      );
      return;
    }
    setFlash("Action enregistrée.");
    await loadPage({ append: false });
  }

  async function togglePin(comment) {
    if (!comment?.id) return;
    setBusyId(comment.id);
    const { res, body } = await postOrgaPin(eventId, comment.id, !comment.pinnedAt);
    setBusyId(null);
    if (!res.ok) {
      setError(typeof body?.error === "string" ? body.error : "Épinglage impossible.");
      return;
    }
    await loadPage({ append: false });
  }

  async function loadReports(commentId) {
    if (expandedReports[commentId]) {
      setExpandedReports((prev) => {
        const next = { ...prev };
        delete next[commentId];
        return next;
      });
      return;
    }
    const { res, body } = await fetchOrgaCommentReports(eventId, commentId);
    if (!res.ok) {
      setError(
        typeof body?.error === "string" ? body.error : "Signalements indisponibles.",
      );
      return;
    }
    setExpandedReports((prev) => ({
      ...prev,
      [commentId]: Array.isArray(body.items) ? body.items : [],
    }));
  }

  async function reviewReport(reportId, nextStatus) {
    const { res, body } = await postOrgaReportReview(eventId, reportId, nextStatus);
    if (!res.ok) {
      setError(
        typeof body?.error === "string" ? body.error : "Traitement impossible.",
      );
      return;
    }
    await loadPage({ append: false });
    setExpandedReports({});
  }

  async function blockAuthor(comment) {
    const userId = comment?.authorUserId;
    if (!userId) {
      setError("Identifiant contributeur indisponible.");
      return;
    }
    if (
      !window.confirm(
        "Bloquer ce compte pour les contributions sur cet événement uniquement ?",
      )
    ) {
      return;
    }
    setBusyId(comment.id);
    const { res, body } = await postOrgaCommentBlock(eventId, { userId });
    setBusyId(null);
    if (!res.ok) {
      setError(typeof body?.error === "string" ? body.error : "Blocage impossible.");
      return;
    }
    setFlash("Compte bloqué sur cet événement.");
    await loadBlocks();
  }

  async function unblock(userId) {
    const { res, body } = await deleteOrgaCommentBlock(eventId, userId);
    if (!res.ok) {
      setError(typeof body?.error === "string" ? body.error : "Déblocage impossible.");
      return;
    }
    setFlash("Blocage levé.");
    await loadBlocks();
  }

  async function publishOfficial(asReply) {
    setProfileHint(null);
    setError(null);
    const bodyText = asReply ? replyBody : composeBody;
    if (!bodyText.trim()) {
      setError("Le message ne peut pas être vide.");
      return;
    }
    const asOfficial = asReply ? replyOfficial : composeOfficial;
    const { res, body } = asReply
      ? await postOrgaOfficialReply(eventId, String(replyFor), {
          body: bodyText,
          asOfficial,
        })
      : await postOrgaOfficialComment(eventId, {
          body: bodyText,
          context: "EVENT",
          asOfficial,
        });
    if (!res.ok) {
      if (body?.code === "NO_ORGANIZER_PROFILE") {
        setProfileHint(
          "Aucun profil organisateur rattaché à cet événement. Configurez-le dans les informations de l’événement.",
        );
      }
      setError(
        typeof body?.error === "string" ? body.error : "Publication impossible.",
      );
      return;
    }
    setComposeBody("");
    setReplyBody("");
    setComposeOpen(false);
    setReplyFor(null);
    setFlash(asOfficial ? "Message officiel publié." : "Message publié.");
    await loadPage({ append: false });
  }

  async function toggleTargetClosed(comment, closed) {
    if (comment.context === "ARTICLE" && comment.articleId) {
      const { res, body } = await patchArticleCommentsClosed(
        eventId,
        comment.articleId,
        closed,
      );
      if (!res.ok) {
        setError(typeof body?.error === "string" ? body.error : "Action impossible.");
        return;
      }
      setFlash(closed ? "Discussion article fermée." : "Discussion article rouverte.");
      await loadPage({ append: false });
      return;
    }
    if (comment.context === "PHOTO" && comment.photoId) {
      const { res, body } = await patchPhotoCommentsClosed(
        eventId,
        comment.photoId,
        closed,
      );
      if (!res.ok) {
        setError(typeof body?.error === "string" ? body.error : "Action impossible.");
        return;
      }
      setFlash(closed ? "Discussion Moment fermée." : "Discussion Moment rouverte.");
      await loadPage({ append: false });
    }
  }

  if (available === false) {
    return (
      <div
        style={adminContentShellStyle()}
        data-testid="event-comments-locked"
      >
        <p style={{ color: "#64748b", fontWeight: 600 }}>
          L’espace Commentaires n’est pas disponible pour le moment.
        </p>
        <Link href="/admin/events" style={{ color: "#4f46e5", fontWeight: 700 }}>
          ← Retour aux événements
        </Link>
      </div>
    );
  }

  if (available === null && loading) {
    return (
      <p style={{ ...adminContentShellStyle(), color: "#64748b" }}>
        Chargement…
      </p>
    );
  }

  return (
    <div
      data-testid="event-comments-workspace"
      style={adminContentShellStyle()}
    >
      <header style={{ marginBottom: "1rem" }}>
        <Link
          href="/admin/events"
          style={{
            fontSize: "0.8rem",
            fontWeight: 700,
            color: "#64748b",
            textDecoration: "none",
          }}
        >
          ← Retour aux événements
        </Link>
        <h1
          style={{
            margin: "0.45rem 0 0.2rem",
            fontSize: "1.35rem",
            fontWeight: 800,
            color: "#0f172a",
            letterSpacing: "-0.02em",
          }}
        >
          Commentaires
        </h1>
        <p style={{ margin: 0, color: "#64748b", fontSize: "0.88rem" }}>
          {eventTitle}
          {eventSlug ? (
            <>
              {" · "}
              <Link
                href={`/e/${encodeURIComponent(eventSlug)}/echanges`}
                style={{ color: "#4f46e5" }}
              >
                Voir les échanges publics
              </Link>
            </>
          ) : null}
        </p>
      </header>

      {countersRow ? (
        <div
          data-testid="event-comments-counters"
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(7.5rem, 1fr))",
            gap: "0.55rem",
            marginBottom: "0.9rem",
          }}
        >
          {countersRow.map((c) => (
            <div
              key={c.label}
              style={{
                background: "#fff",
                border: "1px solid #e8e4f2",
                borderRadius: 12,
                padding: "0.65rem 0.75rem",
              }}
            >
              <div
                style={{
                  fontSize: "0.68rem",
                  fontWeight: 800,
                  letterSpacing: "0.06em",
                  textTransform: "uppercase",
                  color: "#94a3b8",
                }}
              >
                {c.label}
              </div>
              <div
                style={{
                  fontSize: "1.25rem",
                  fontWeight: 800,
                  color: "#0f172a",
                  marginTop: "0.15rem",
                }}
              >
                {c.value}
              </div>
            </div>
          ))}
        </div>
      ) : null}

      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          gap: "0.5rem",
          marginBottom: "0.75rem",
          alignItems: "center",
        }}
      >
        <input
          type="search"
          placeholder="Rechercher (contenu, pseudo, contexte)"
          value={qDraft}
          onChange={(e) => setQDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") setQ(qDraft.trim());
          }}
          data-testid="event-comments-search"
          style={{
            flex: "1 1 14rem",
            minWidth: "12rem",
            padding: "0.45rem 0.6rem",
            borderRadius: 8,
            border: "1px solid #ddd6fe",
          }}
        />
        <button
          type="button"
          onClick={() => setQ(qDraft.trim())}
          style={btnSecondary}
        >
          Rechercher
        </button>
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          data-testid="event-comments-filter-status"
          style={selectStyle}
        >
          {STATUS_FILTERS.map((f) => (
            <option key={f.value} value={f.value}>
              {f.label}
            </option>
          ))}
        </select>
        <select
          value={context}
          onChange={(e) => setContext(e.target.value)}
          data-testid="event-comments-filter-context"
          style={selectStyle}
        >
          {CONTEXT_FILTERS.map((f) => (
            <option key={f.value} value={f.value}>
              {f.label}
            </option>
          ))}
        </select>
        <label
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "0.35rem",
            fontSize: "0.8rem",
            fontWeight: 600,
            color: "#334155",
          }}
        >
          <input
            type="checkbox"
            checked={reportedOnly}
            onChange={(e) => setReportedOnly(e.target.checked)}
            data-testid="event-comments-filter-reported"
          />
          Signalés
        </label>
        <button
          type="button"
          onClick={() => setComposeOpen((v) => !v)}
          style={btnPrimary}
          data-testid="event-comments-compose-toggle"
        >
          Publier
        </button>
        <button
          type="button"
          onClick={() => {
            setShowBlocks((v) => !v);
            void loadBlocks();
          }}
          style={btnSecondary}
        >
          Bloqués ({blocks.length})
        </button>
        <Link
          href={landingAdminHref(eventId, "echanges")}
          style={{ ...btnSecondary, textDecoration: "none" }}
        >
          Config Échanges
        </Link>
      </div>

      {composeOpen ? (
        <div
          style={{
            background: "#fff",
            border: "1px solid #e8e4f2",
            borderRadius: 12,
            padding: "0.85rem",
            marginBottom: "0.85rem",
          }}
          data-testid="event-comments-compose"
        >
          <textarea
            value={composeBody}
            onChange={(e) => setComposeBody(e.target.value)}
            maxLength={500}
            rows={3}
            placeholder="Message dans la discussion générale…"
            style={{
              width: "100%",
              boxSizing: "border-box",
              borderRadius: 8,
              border: "1px solid #ddd6fe",
              padding: "0.5rem",
              resize: "vertical",
            }}
          />
          <label
            style={{
              display: "inline-flex",
              gap: "0.4rem",
              alignItems: "center",
              fontSize: "0.8rem",
              marginTop: "0.45rem",
            }}
          >
            <input
              type="checkbox"
              checked={composeOfficial}
              onChange={(e) => setComposeOfficial(e.target.checked)}
            />
            Publier en tant qu’organisateur officiel
          </label>
          <div style={{ marginTop: "0.55rem", display: "flex", gap: "0.45rem" }}>
            <button
              type="button"
              style={btnPrimary}
              onClick={() => void publishOfficial(false)}
            >
              Publier
            </button>
            <button
              type="button"
              style={btnSecondary}
              onClick={() => setComposeOpen(false)}
            >
              Annuler
            </button>
          </div>
          {profileHint ? (
            <p style={{ margin: "0.55rem 0 0", color: "#b45309", fontSize: "0.8rem" }}>
              {profileHint}{" "}
              <Link href={landingAdminHref(eventId, "general")}>
                Ouvrir la configuration
              </Link>
            </p>
          ) : null}
        </div>
      ) : null}

      {showBlocks ? (
        <div
          style={{
            background: "#fff",
            border: "1px solid #e8e4f2",
            borderRadius: 12,
            padding: "0.85rem",
            marginBottom: "0.85rem",
          }}
          data-testid="event-comments-blocks"
        >
          <h2 style={{ margin: "0 0 0.55rem", fontSize: "0.95rem" }}>
            Comptes bloqués sur cet événement
          </h2>
          {blocks.length === 0 ? (
            <p style={{ margin: 0, color: "#64748b", fontSize: "0.85rem" }}>
              Aucun blocage actif.
            </p>
          ) : (
            <ul style={{ margin: 0, padding: 0, listStyle: "none" }}>
              {blocks.map((b) => (
                <li
                  key={b.id}
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    gap: "0.5rem",
                    padding: "0.4rem 0",
                    borderTop: "1px solid #f1f5f9",
                    fontSize: "0.85rem",
                  }}
                >
                  <span>
                    {b.displayName || "Participant"}{" "}
                    <code style={{ fontSize: "0.72rem", color: "#94a3b8" }}>
                      {b.userId}
                    </code>
                  </span>
                  <button
                    type="button"
                    style={btnSecondary}
                    onClick={() => void unblock(b.userId)}
                  >
                    Débloquer
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : null}

      {flash ? (
        <p role="status" style={{ color: "#15803d", fontWeight: 600, fontSize: "0.85rem" }}>
          {flash}
        </p>
      ) : null}
      {error ? (
        <p role="alert" style={{ color: "#b91c1c", fontWeight: 600, fontSize: "0.85rem" }}>
          {error}
        </p>
      ) : null}

      {loading ? (
        <p style={{ color: "#64748b" }}>Chargement des commentaires…</p>
      ) : items.length === 0 ? (
        <p
          data-testid="event-comments-empty"
          style={{ color: "#64748b", fontWeight: 600 }}
        >
          Aucun commentaire pour ces filtres.
        </p>
      ) : (
        <ul style={{ listStyle: "none", margin: 0, padding: 0 }}>
          {items.map((c) => {
            const replies = Array.isArray(c.replies) ? c.replies : [];
            const replyCount =
              typeof c.replyCount === "number" ? c.replyCount : replies.length;
            const filterActive =
              status !== "ALL" || Boolean(q) || reportedOnly || context !== "ALL";
            const threadOpen =
              openThreads[c.id] ?? (filterActive && replyCount > 0);
            return (
            <li
              key={c.id}
              data-testid="event-comments-item"
              style={{
                background: "#fff",
                border: "1px solid #e8e4f2",
                borderRadius: 12,
                padding: "0.85rem",
                marginBottom: "0.65rem",
              }}
            >
              <div
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  gap: "0.45rem",
                  alignItems: "center",
                  marginBottom: "0.35rem",
                }}
              >
                {moderationAuthorInitials(c) ? (
                  <span
                    aria-hidden
                    style={{
                      width: 24,
                      height: 24,
                      borderRadius: "50%",
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      background: "#f1f5f9",
                      color: "#334155",
                      fontSize: "0.65rem",
                      fontWeight: 800,
                    }}
                  >
                    {moderationAuthorInitials(c)}
                  </span>
                ) : null}
                <strong style={{ fontSize: "0.9rem", color: "#0f172a" }}>
                  {moderationAuthorLabel(c)}
                </strong>
                {c.contextOnly ? (
                  <span style={{ fontSize: "0.72rem", color: "#64748b", fontWeight: 700 }}>
                    Contexte
                  </span>
                ) : null}
                {c.isOfficial ? (
                  <span
                    style={{
                      fontSize: "0.68rem",
                      fontWeight: 800,
                      color: "#5b21b6",
                      background: "#f5f3ff",
                      border: "1px solid #ddd6fe",
                      borderRadius: 999,
                      padding: "0.1rem 0.45rem",
                    }}
                  >
                    Officiel
                  </span>
                ) : null}
                <StatusBadge status={c.status} />
                {c.pinnedAt ? (
                  <span style={{ fontSize: "0.72rem", color: "#b45309", fontWeight: 700 }}>
                    Épinglé
                  </span>
                ) : null}
                {Number(c.openReportsCount) > 0 ? (
                  <span style={{ fontSize: "0.72rem", color: "#b91c1c", fontWeight: 700 }}>
                    {c.openReportsCount} signalement
                    {Number(c.openReportsCount) > 1 ? "s" : ""}
                  </span>
                ) : null}
              </div>
              <p
                style={{
                  margin: "0 0 0.45rem",
                  whiteSpace: "pre-wrap",
                  color: c.placeholder ? "#94a3b8" : "#1e293b",
                  fontSize: "0.9rem",
                  lineHeight: 1.45,
                }}
              >
                {c.placeholder || c.body || "—"}
              </p>
              <p style={{ margin: "0 0 0.55rem", fontSize: "0.75rem", color: "#94a3b8" }}>
                {contextLabel(c)}
                {c.editedAt ? " · Modifié" : ""}
                {c.createdAt
                  ? ` · ${new Date(c.createdAt).toLocaleString("fr-FR")}`
                  : ""}
                {typeof c.replyCount === "number" ? ` · ${c.replyCount} réponse(s)` : ""}
                {c.deletedBy ? ` · suppress. ${c.deletedBy}` : ""}
              </p>

              <div
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  gap: "0.35rem",
                }}
              >
                {c.status === "PENDING" ? (
                  <>
                    <ActionBtn
                      busy={busyId === c.id}
                      onClick={() => void runAction(c.id, "approve")}
                      label="Approuver"
                    />
                    <ActionBtn
                      busy={busyId === c.id}
                      onClick={() => {
                        const reason =
                          window.prompt(
                            `Motif du refus (${REJECT_REASONS.join(" / ")})`,
                            REJECT_REASONS[0],
                          ) || "";
                        if (!reason.trim()) return;
                        void runAction(c.id, "reject", { reason: reason.trim() });
                      }}
                      label="Refuser"
                      danger
                    />
                  </>
                ) : null}
                {c.status === "PUBLISHED" ? (
                  <ActionBtn
                    busy={busyId === c.id}
                    onClick={() => {
                      if (!window.confirm("Masquer ce commentaire ?")) return;
                      void runAction(c.id, "hide");
                    }}
                    label="Masquer"
                  />
                ) : null}
                {canRestoreComment(c) ? (
                  <ActionBtn
                    busy={busyId === c.id}
                    onClick={() => void runAction(c.id, "restore")}
                    label="Restaurer"
                  />
                ) : null}
                {c.status !== "DELETED" ? (
                  <ActionBtn
                    busy={busyId === c.id}
                    onClick={() => {
                      if (
                        !window.confirm(
                          "Supprimer ce commentaire (modération) ? Le contenu sera effacé.",
                        )
                      ) {
                        return;
                      }
                      void runAction(c.id, "moderate-delete");
                    }}
                    label="Supprimer"
                    danger
                  />
                ) : null}
                {c.status === "PUBLISHED" && !c.parentId ? (
                  <ActionBtn
                    busy={busyId === c.id}
                    onClick={() => void togglePin(c)}
                    label={c.pinnedAt ? "Désépingler" : "Épingler"}
                  />
                ) : null}
                {canReplyToComment(c, settings) ? (
                  <ActionBtn
                    busy={busyId === c.id}
                    onClick={() => {
                      setReplyFor(c.id);
                      setReplyBody("");
                      setReplyOfficial(true);
                    }}
                    label="Répondre"
                  />
                ) : null}
                {c.authorUserId && !c.isOfficial ? (
                  <ActionBtn
                    busy={busyId === c.id}
                    onClick={() => void blockAuthor(c)}
                    label="Bloquer"
                    danger
                  />
                ) : null}
                <ActionBtn
                  busy={false}
                  onClick={() => void loadReports(c.id)}
                  label={
                    expandedReports[c.id] ? "Masquer signalements" : "Signalements"
                  }
                />
                {c.context === "ARTICLE" && c.articleId && !c.parentId ? (
                  <ActionBtn
                    busy={false}
                    onClick={() => void toggleTargetClosed(c, !c.commentsClosed)}
                    label={
                      c.commentsClosed
                        ? "Rouvrir discussion article"
                        : "Fermer discussion article"
                    }
                  />
                ) : null}
                {c.context === "PHOTO" && c.photoId && !c.parentId ? (
                  <ActionBtn
                    busy={false}
                    onClick={() => void toggleTargetClosed(c, !c.commentsClosed)}
                    label={
                      c.commentsClosed
                        ? "Rouvrir discussion Moment"
                        : "Fermer discussion Moment"
                    }
                  />
                ) : null}
                {c.context === "ARTICLE" && c.articleId ? (
                  <Link
                    href={`/admin/events/${encodeURIComponent(eventId)}/articles/${encodeURIComponent(c.articleId)}`}
                    style={{ ...btnSecondary, textDecoration: "none", fontSize: "0.75rem" }}
                  >
                    Ouvrir l’article
                  </Link>
                ) : null}
              </div>

              {replyFor === c.id ? (
                <div style={{ marginTop: "0.65rem" }}>
                  <textarea
                    value={replyBody}
                    onChange={(e) => setReplyBody(e.target.value)}
                    maxLength={500}
                    rows={2}
                    placeholder="Votre réponse…"
                    style={{
                      width: "100%",
                      boxSizing: "border-box",
                      borderRadius: 8,
                      border: "1px solid #ddd6fe",
                      padding: "0.45rem",
                    }}
                  />
                  <label
                    style={{
                      display: "inline-flex",
                      gap: "0.35rem",
                      fontSize: "0.78rem",
                      marginTop: "0.35rem",
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={replyOfficial}
                      onChange={(e) => setReplyOfficial(e.target.checked)}
                    />
                    Réponse officielle
                  </label>
                  <div style={{ display: "flex", gap: "0.4rem", marginTop: "0.4rem" }}>
                    <button
                      type="button"
                      style={btnPrimary}
                      onClick={() => void publishOfficial(true)}
                    >
                      Envoyer
                    </button>
                    <button
                      type="button"
                      style={btnSecondary}
                      onClick={() => setReplyFor(null)}
                    >
                      Annuler
                    </button>
                  </div>
                </div>
              ) : null}

              {expandedReports[c.id] ? (
                <div
                  style={{
                    marginTop: "0.65rem",
                    paddingTop: "0.55rem",
                    borderTop: "1px solid #f1f5f9",
                  }}
                >
                  {expandedReports[c.id].length === 0 ? (
                    <p style={{ margin: 0, fontSize: "0.8rem", color: "#64748b" }}>
                      Aucun signalement.
                    </p>
                  ) : (
                    expandedReports[c.id].map((r) => (
                      <div
                        key={r.id}
                        style={{
                          fontSize: "0.8rem",
                          marginBottom: "0.45rem",
                          color: "#334155",
                        }}
                      >
                        <strong>{reportStatusLabel(r.status)}</strong> — {r.reason}
                        {r.createdAt
                          ? ` · ${new Date(r.createdAt).toLocaleString("fr-FR")}`
                          : ""}
                        {r.status === "OPEN" ? (
                          <span style={{ marginLeft: "0.45rem" }}>
                            <button
                              type="button"
                              style={btnSecondary}
                              onClick={() => void reviewReport(r.id, "REVIEWED")}
                            >
                              Traité
                            </button>{" "}
                            <button
                              type="button"
                              style={btnSecondary}
                              onClick={() => void reviewReport(r.id, "DISMISSED")}
                            >
                              Ignorer
                            </button>
                          </span>
                        ) : null}
                      </div>
                    ))
                  )}
                </div>
              ) : null}

              {replyCount > 0 ? (
                <div style={{ marginTop: "0.7rem" }}>
                  <button
                    type="button"
                    data-testid="event-comments-thread-toggle"
                    onClick={() =>
                      setOpenThreads((prev) => ({
                        ...prev,
                        [c.id]: !threadOpen,
                      }))
                    }
                    style={{
                      border: "none",
                      background: "transparent",
                      color: "#4f46e5",
                      fontWeight: 700,
                      fontSize: "0.8rem",
                      cursor: "pointer",
                      padding: 0,
                    }}
                  >
                    {threadOpen
                      ? "Réduire le fil"
                      : replyCount === 1
                        ? "Voir 1 réponse"
                        : `Voir ${replyCount} réponses`}
                  </button>
                  {threadOpen ? (
                    <ul
                      data-testid="event-comments-replies"
                      style={{
                        listStyle: "none",
                        margin: "0.55rem 0 0",
                        padding: "0 0 0 0.85rem",
                        borderLeft: "2px solid #e8e4f2",
                      }}
                    >
                      {replies.map((reply) => (
                        <li
                          key={reply.id}
                          data-testid="event-comments-reply"
                          style={{
                            marginTop: "0.55rem",
                            padding: "0.65rem 0.7rem",
                            borderRadius: 10,
                            background: reply.isOfficial ? "#f8f7ff" : "#f8fafc",
                            border: reply.isOfficial
                              ? "1px solid #ddd6fe"
                              : "1px solid #f1f5f9",
                          }}
                        >
                          <div
                            style={{
                              display: "flex",
                              flexWrap: "wrap",
                              gap: "0.4rem",
                              alignItems: "center",
                              marginBottom: "0.3rem",
                            }}
                          >
                            {moderationAuthorInitials(reply) ? (
                              <span
                                aria-hidden
                                style={{
                                  width: 22,
                                  height: 22,
                                  borderRadius: "50%",
                                  display: "inline-flex",
                                  alignItems: "center",
                                  justifyContent: "center",
                                  background: "#e2e8f0",
                                  color: "#334155",
                                  fontSize: "0.62rem",
                                  fontWeight: 800,
                                }}
                              >
                                {moderationAuthorInitials(reply)}
                              </span>
                            ) : null}
                            <strong style={{ fontSize: "0.86rem" }}>
                              {moderationAuthorLabel(reply)}
                            </strong>
                            {reply.isOfficial ? (
                              <span
                                style={{
                                  fontSize: "0.66rem",
                                  fontWeight: 800,
                                  color: "#5b21b6",
                                }}
                              >
                                Organisateur
                              </span>
                            ) : null}
                            <StatusBadge status={reply.status} />
                          </div>
                          <p
                            style={{
                              margin: "0 0 0.4rem",
                              whiteSpace: "pre-wrap",
                              fontSize: "0.86rem",
                              color: reply.placeholder ? "#94a3b8" : "#1e293b",
                            }}
                          >
                            {reply.placeholder || reply.body || "—"}
                          </p>
                          <div
                            style={{
                              display: "flex",
                              flexWrap: "wrap",
                              gap: "0.35rem",
                            }}
                          >
                            {reply.status === "PENDING" ? (
                              <>
                                <ActionBtn
                                  busy={busyId === reply.id}
                                  onClick={() => void runAction(reply.id, "approve")}
                                  label="Approuver"
                                />
                                <ActionBtn
                                  busy={busyId === reply.id}
                                  onClick={() => {
                                    const reason =
                                      window.prompt(
                                        `Motif du refus (${REJECT_REASONS.join(" / ")})`,
                                        REJECT_REASONS[0],
                                      ) || "";
                                    if (!reason.trim()) return;
                                    void runAction(reply.id, "reject", {
                                      reason: reason.trim(),
                                    });
                                  }}
                                  label="Refuser"
                                  danger
                                />
                              </>
                            ) : null}
                            {reply.status === "PUBLISHED" ? (
                              <ActionBtn
                                busy={busyId === reply.id}
                                onClick={() => {
                                  if (!window.confirm("Masquer ce commentaire ?")) return;
                                  void runAction(reply.id, "hide");
                                }}
                                label="Masquer"
                              />
                            ) : null}
                            {canRestoreComment(reply) ? (
                              <ActionBtn
                                busy={busyId === reply.id}
                                onClick={() => void runAction(reply.id, "restore")}
                                label="Restaurer"
                              />
                            ) : null}
                            {reply.status !== "DELETED" ? (
                              <ActionBtn
                                busy={busyId === reply.id}
                                onClick={() => {
                                  if (
                                    !window.confirm(
                                      "Supprimer ce commentaire (modération) ? Le contenu sera effacé.",
                                    )
                                  ) {
                                    return;
                                  }
                                  void runAction(reply.id, "moderate-delete");
                                }}
                                label="Supprimer"
                                danger
                              />
                            ) : null}
                            {reply.authorUserId && !reply.isOfficial ? (
                              <ActionBtn
                                busy={busyId === reply.id}
                                onClick={() => void blockAuthor(reply)}
                                label="Bloquer"
                                danger
                              />
                            ) : null}
                            <ActionBtn
                              busy={false}
                              onClick={() => void loadReports(reply.id)}
                              label={
                                expandedReports[reply.id]
                                  ? "Masquer signalements"
                                  : "Signalements"
                              }
                            />
                          </div>
                          {expandedReports[reply.id] ? (
                            <div
                              data-testid="event-comments-reply-reports"
                              style={{ marginTop: "0.5rem" }}
                            >
                              {expandedReports[reply.id].length === 0 ? (
                                <p style={{ margin: 0, fontSize: "0.78rem", color: "#64748b" }}>
                                  Aucun signalement.
                                </p>
                              ) : (
                                expandedReports[reply.id].map((r) => (
                                  <div
                                    key={r.id}
                                    style={{
                                      fontSize: "0.78rem",
                                      marginBottom: "0.35rem",
                                      color: "#334155",
                                    }}
                                  >
                                    <strong>{reportStatusLabel(r.status)}</strong> — {r.reason}
                                    {r.createdAt
                                      ? ` · ${new Date(r.createdAt).toLocaleString("fr-FR")}`
                                      : ""}
                                    {r.status === "OPEN" ? (
                                      <span style={{ marginLeft: "0.45rem" }}>
                                        <button
                                          type="button"
                                          style={btnSecondary}
                                          onClick={() => void reviewReport(r.id, "REVIEWED")}
                                        >
                                          Traité
                                        </button>{" "}
                                        <button
                                          type="button"
                                          style={btnSecondary}
                                          onClick={() => void reviewReport(r.id, "DISMISSED")}
                                        >
                                          Ignorer
                                        </button>
                                      </span>
                                    ) : null}
                                  </div>
                                ))
                              )}
                            </div>
                          ) : null}
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </div>
              ) : null}
            </li>
            );
          })}
        </ul>
      )}

      {nextCursor ? (
        <button
          type="button"
          disabled={loadingMore}
          onClick={() => void loadPage({ append: true, cursor: nextCursor })}
          style={{ ...btnSecondary, marginTop: "0.5rem" }}
          data-testid="event-comments-load-more"
        >
          {loadingMore ? "Chargement…" : "Charger plus"}
        </button>
      ) : null}
    </div>
  );
}

function StatusBadge({ status }) {
  const colors = {
    PUBLISHED: { bg: "#ecfdf5", color: "#047857", border: "#a7f3d0" },
    PENDING: { bg: "#fffbeb", color: "#b45309", border: "#fde68a" },
    REJECTED: { bg: "#fef2f2", color: "#b91c1c", border: "#fecaca" },
    HIDDEN: { bg: "#f8fafc", color: "#475569", border: "#e2e8f0" },
    DELETED: { bg: "#f1f5f9", color: "#64748b", border: "#cbd5e1" },
  };
  const c = colors[status] || colors.HIDDEN;
  return (
    <span
      style={{
        fontSize: "0.68rem",
        fontWeight: 800,
        color: c.color,
        background: c.bg,
        border: `1px solid ${c.border}`,
        borderRadius: 999,
        padding: "0.1rem 0.45rem",
        letterSpacing: "0.02em",
      }}
    >
      {commentStatusLabel(status)}
    </span>
  );
}

/** @param {any} comment */
function canRestoreComment(comment) {
  if (comment?.status === "HIDDEN" || comment?.status === "REJECTED") return true;
  return (
    comment?.status === "DELETED" &&
    comment?.deletedBy &&
    comment.deletedBy !== "AUTHOR"
  );
}

/**
 * @param {any} comment
 * @param {any} settings
 */
function canReplyToComment(comment, settings) {
  if (!comment || comment.parentId) return false;
  if (comment.status !== "PUBLISHED") return false;
  if (comment.commentsClosed) return false;
  const context = String(comment.context || "");
  const base =
    context === "EVENT"
      ? String(settings?.exchangesGeneralMode || "OPEN")
      : String(settings?.exchangesJournalMode || "OPEN");
  let mode = base;
  const restriction = settings?.adminRestriction;
  if (restriction?.active) {
    const scope = String(restriction.scope || "ALL").toUpperCase();
    const applies =
      scope === "ALL" ||
      (scope === "GENERAL" && context === "EVENT") ||
      (scope === "JOURNAL" && (context === "ARTICLE" || context === "PHOTO"));
    if (applies) mode = String(restriction.mode || "CLOSED");
  }
  return mode === "OPEN";
}

function contextLabel(c) {
  if (c.context === "EVENT") return "Discussion générale";
  if (c.context === "ARTICLE") {
    return c.articleTitle
      ? `Article · ${c.articleTitle}`
      : "Article";
  }
  if (c.context === "PHOTO") {
    return c.photoCaption ? `Moment · ${c.photoCaption}` : "Moment";
  }
  return c.context || "—";
}

function ActionBtn({ label, onClick, busy, danger }) {
  return (
    <button
      type="button"
      disabled={busy}
      onClick={onClick}
      style={{
        ...btnSecondary,
        fontSize: "0.72rem",
        padding: "0.28rem 0.5rem",
        color: danger ? "#b91c1c" : "#334155",
        borderColor: danger ? "#fecaca" : "#e2e8f0",
        cursor: busy ? "wait" : "pointer",
      }}
    >
      {label}
    </button>
  );
}

const btnPrimary = {
  padding: "0.42rem 0.7rem",
  fontSize: "0.8rem",
  fontWeight: 700,
  borderRadius: 8,
  border: "1px solid #4f46e5",
  background: "#4f46e5",
  color: "#fff",
  cursor: "pointer",
};

const btnSecondary = {
  padding: "0.42rem 0.7rem",
  fontSize: "0.8rem",
  fontWeight: 700,
  borderRadius: 8,
  border: "1px solid #e2e8f0",
  background: "#fff",
  color: "#334155",
  cursor: "pointer",
};

const selectStyle = {
  padding: "0.42rem 0.55rem",
  borderRadius: 8,
  border: "1px solid #ddd6fe",
  background: "#fff",
  fontSize: "0.8rem",
};
