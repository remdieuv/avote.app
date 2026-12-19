"use client";

import Link from "next/link";
import { useState } from "react";
import { ExchangesComposeForm } from "@/components/minisite/exchanges/ExchangesComposeForm";
import { ExchangesContributionPanel } from "@/components/minisite/exchanges/ExchangesContributionPanel";
import {
  deleteExchangesComment,
  editExchangesComment,
  reportExchangesComment,
} from "@/lib/exchangesApi";
import { exchangesErrorMessage } from "@/lib/exchangesErrors";
import { useAuthMe } from "@/components/navigation/useAuthMe";
import {
  buildExchangesReturnPath,
  saveExchangesReturnPath,
} from "@/lib/exchangesDraft";

/**
 * Actions participant : Répondre / Modifier / Supprimer / Signaler.
 * @param {{
 *   comment: Record<string, unknown>;
 *   slug: string;
 *   context: 'EVENT' | 'ARTICLE' | 'PHOTO';
 *   articleId?: string | null;
 *   photoId?: string | null;
 *   returnPath?: string | null;
 *   accent?: string;
 *   canReply?: boolean;
 *   isReply?: boolean;
 *   onChanged?: (comment: any | null, action: 'edit' | 'delete' | 'reply') => void;
 * }} props
 */
export function ExchangesCommentActions({
  comment,
  slug,
  context,
  articleId = null,
  photoId = null,
  returnPath = null,
  accent = "#0f766e",
  canReply = false,
  isReply = false,
  onChanged,
}) {
  const { isAuthed } = useAuthMe();
  const [mode, setMode] = useState(
    /** @type {null | 'reply' | 'edit' | 'delete' | 'report'} */ (null),
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(/** @type {string | null} */ (null));
  const [reportReason, setReportReason] = useState("");
  const [reportOk, setReportOk] = useState(false);

  const commentId = typeof comment?.id === "string" ? comment.id : "";
  const canEdit = comment?.canEdit === true;
  const canDelete = comment?.canDelete === true;
  const isOwn = comment?.isOwnComment === true;
  const deleted = String(comment?.status || "") === "DELETED";
  const bodyText = typeof comment?.body === "string" ? comment.body : "";

  if (!commentId || deleted) return null;

  async function saveEdit({ body }) {
    setBusy(true);
    setError(null);
    try {
      const { res, body: resBody } = await editExchangesComment(slug, commentId, {
        body,
      });
      if (!res.ok || resBody?.ok === false) {
        setError(exchangesErrorMessage(resBody, "Modification impossible."));
        return;
      }
      setMode(null);
      onChanged?.(resBody.comment, "edit");
    } catch {
      setError("Erreur réseau. Réessayez.");
    } finally {
      setBusy(false);
    }
  }

  async function confirmDelete() {
    setBusy(true);
    setError(null);
    try {
      const { res, body: resBody } = await deleteExchangesComment(
        slug,
        commentId,
      );
      if (!res.ok || resBody?.ok === false) {
        setError(exchangesErrorMessage(resBody, "Suppression impossible."));
        return;
      }
      setMode(null);
      onChanged?.(resBody.comment || null, "delete");
    } catch {
      setError("Erreur réseau. Réessayez.");
    } finally {
      setBusy(false);
    }
  }

  async function submitReport(e) {
    e.preventDefault();
    if (!isAuthed) {
      const path = buildExchangesReturnPath({
        slug,
        context,
        articleId,
        photoId,
        parentId: isReply ? null : commentId,
        returnPath,
      });
      if (path) {
        saveExchangesReturnPath(path);
        window.location.assign(`/login?next=${encodeURIComponent(path)}`);
      }
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const { res, body: resBody } = await reportExchangesComment(
        slug,
        commentId,
        { reason: reportReason },
      );
      if (!res.ok) {
        setError(exchangesErrorMessage(resBody, "Signalement impossible."));
        return;
      }
      setReportOk(true);
      setReportReason("");
    } catch {
      setError("Erreur réseau. Réessayez.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      data-testid="exchanges-comment-actions"
      style={{ marginTop: "0.55rem", minWidth: 0, maxWidth: "100%" }}
    >
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          gap: "0.55rem",
          minWidth: 0,
          maxWidth: "100%",
        }}
      >
        {canReply && !isReply ? (
          <button
            type="button"
            data-testid="exchanges-reply-btn"
            onClick={() => {
              setMode(mode === "reply" ? null : "reply");
              setError(null);
            }}
            style={linkBtn(accent)}
          >
            Répondre
          </button>
        ) : null}
        {canEdit ? (
          <button
            type="button"
            data-testid="exchanges-edit-btn"
            onClick={() => {
              setMode(mode === "edit" ? null : "edit");
              setError(null);
            }}
            style={linkBtn(accent)}
          >
            Modifier
          </button>
        ) : null}
        {canDelete ? (
          <button
            type="button"
            data-testid="exchanges-delete-btn"
            onClick={() => {
              setMode(mode === "delete" ? null : "delete");
              setError(null);
            }}
            style={linkBtn("#b91c1c")}
          >
            Supprimer
          </button>
        ) : null}
        {!isOwn ? (
          <button
            type="button"
            data-testid="exchanges-report-btn"
            onClick={() => {
              setMode(mode === "report" ? null : "report");
              setError(null);
              setReportOk(false);
            }}
            style={linkBtn("#64748b")}
          >
            Signaler
          </button>
        ) : null}
        <Link
          href={`/signaler-contenu-illicite?commentId=${encodeURIComponent(commentId)}`}
          data-testid="exchanges-illicit-report-link"
          style={{
            ...linkBtn("#64748b"),
            textDecoration: "none",
            display: "inline",
            maxWidth: "100%",
            whiteSpace: "normal",
            overflowWrap: "anywhere",
            textAlign: "left",
          }}
        >
          Signaler un contenu potentiellement illicite
        </Link>
      </div>

      {mode === "reply" ? (
        <ExchangesContributionPanel
          slug={slug}
          context={context}
          articleId={articleId}
          photoId={photoId}
          parentId={commentId}
          returnPath={returnPath}
          accent={accent}
          enabled
          mode="reply"
          onCancel={() => setMode(null)}
          onPublished={(c) => {
            setMode(null);
            onChanged?.(c, "reply");
          }}
        />
      ) : null}

      {mode === "edit" ? (
        <ExchangesComposeForm
          context={context}
          mode="edit"
          initialValue={bodyText}
          accent={accent}
          busy={busy}
          onSubmit={saveEdit}
          onCancel={() => setMode(null)}
          error={error}
        />
      ) : null}

      {mode === "delete" ? (
        <div
          data-testid="exchanges-delete-confirm"
          style={{
            marginTop: "0.55rem",
            padding: "0.75rem 0.85rem",
            borderRadius: 12,
            background: "#fef2f2",
            border: "1px solid #fecaca",
            display: "grid",
            gap: "0.5rem",
          }}
        >
          <p style={{ margin: 0, fontSize: "0.88rem", color: "#7f1d1d", fontWeight: 650 }}>
            Voulez-vous supprimer ce commentaire ? Cette action est définitive.
          </p>
          <div style={{ display: "flex", gap: "0.45rem", flexWrap: "wrap" }}>
            <button
              type="button"
              data-testid="exchanges-delete-confirm-btn"
              disabled={busy}
              onClick={() => void confirmDelete()}
              style={{
                border: "none",
                background: "#b91c1c",
                color: "#fff",
                borderRadius: 999,
                padding: "0.45rem 0.9rem",
                fontWeight: 740,
                fontSize: "0.84rem",
                cursor: busy ? "wait" : "pointer",
              }}
            >
              {busy ? "Suppression…" : "Supprimer définitivement"}
            </button>
            <button
              type="button"
              onClick={() => setMode(null)}
              disabled={busy}
              style={{
                border: "1px solid rgba(15,23,42,0.12)",
                background: "#fff",
                borderRadius: 999,
                padding: "0.45rem 0.9rem",
                fontWeight: 700,
                fontSize: "0.84rem",
                cursor: "pointer",
              }}
            >
              Annuler
            </button>
          </div>
          {error ? (
            <p role="alert" style={{ margin: 0, color: "#b91c1c", fontSize: "0.86rem" }}>
              {error}
            </p>
          ) : null}
        </div>
      ) : null}

      {mode === "report" ? (
        <form
          data-testid="exchanges-report-form"
          onSubmit={(e) => void submitReport(e)}
          style={{
            marginTop: "0.55rem",
            padding: "0.75rem 0.85rem",
            borderRadius: 12,
            background: "#f8fafc",
            border: "1px solid rgba(15,23,42,0.08)",
            display: "grid",
            gap: "0.5rem",
          }}
        >
          {reportOk ? (
            <p role="status" style={{ margin: 0, color: "#166534", fontWeight: 650, fontSize: "0.88rem" }}>
              Votre signalement a bien été transmis.
            </p>
          ) : (
            <>
              <label style={{ display: "grid", gap: "0.3rem", fontSize: "0.84rem", fontWeight: 700, color: "#334155" }}>
                Motif du signalement
                <textarea
                  data-testid="exchanges-report-reason"
                  value={reportReason}
                  onChange={(ev) => setReportReason(ev.target.value)}
                  rows={3}
                  required
                  minLength={3}
                  maxLength={500}
                  placeholder="Décrivez brièvement le problème…"
                  style={{
                    width: "100%",
                    boxSizing: "border-box",
                    borderRadius: 10,
                    border: "1px solid rgba(15,23,42,0.12)",
                    padding: "0.55rem 0.65rem",
                    fontFamily: "inherit",
                    fontSize: "0.9rem",
                  }}
                />
              </label>
              <div style={{ display: "flex", gap: "0.45rem", flexWrap: "wrap" }}>
                <button
                  type="submit"
                  data-testid="exchanges-report-submit"
                  disabled={busy}
                  style={{
                    border: "none",
                    background: accent,
                    color: "#fff",
                    borderRadius: 999,
                    padding: "0.45rem 0.9rem",
                    fontWeight: 740,
                    fontSize: "0.84rem",
                    cursor: busy ? "wait" : "pointer",
                  }}
                >
                  {busy ? "Envoi…" : isAuthed ? "Transmettre" : "Se connecter pour signaler"}
                </button>
                <button
                  type="button"
                  onClick={() => setMode(null)}
                  style={{
                    border: "1px solid rgba(15,23,42,0.12)",
                    background: "#fff",
                    borderRadius: 999,
                    padding: "0.45rem 0.9rem",
                    fontWeight: 700,
                    fontSize: "0.84rem",
                    cursor: "pointer",
                  }}
                >
                  Annuler
                </button>
              </div>
            </>
          )}
          {error ? (
            <p role="alert" style={{ margin: 0, color: "#b91c1c", fontSize: "0.86rem" }}>
              {error}
            </p>
          ) : null}
        </form>
      ) : null}
    </div>
  );
}

/** @param {string} color */
function linkBtn(color) {
  return {
    border: "none",
    background: "transparent",
    color,
    fontWeight: 720,
    fontSize: "0.84rem",
    cursor: "pointer",
    padding: 0,
  };
}
