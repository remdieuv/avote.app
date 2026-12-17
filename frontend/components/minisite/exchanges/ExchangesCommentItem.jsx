"use client";

import { ExchangesCommentAuthor } from "@/components/minisite/exchanges/ExchangesCommentAuthor";
import { ExchangesCommentReplies } from "@/components/minisite/exchanges/ExchangesCommentReplies";
import { ExchangesPlainBody } from "@/components/minisite/exchanges/ExchangesPlainBody";

/**
 * Commentaire individuel (racine ou réponse).
 * @param {{
 *   comment: Record<string, unknown>;
 *   slug: string;
 *   accent?: string;
 *   isReply?: boolean;
 * }} props
 */
export function ExchangesCommentItem({
  comment,
  slug,
  accent = "#0f766e",
  isReply = false,
}) {
  const deleted = String(comment?.status || "") === "DELETED";
  const placeholder =
    typeof comment?.placeholder === "string" ? comment.placeholder : null;
  const pinned = Boolean(comment?.pinnedAt) && !isReply && !deleted;
  const edited = Boolean(comment?.editedAt) && !deleted;
  const createdAt =
    typeof comment?.createdAt === "string" ? comment.createdAt : null;
  const dateLabel = createdAt ? formatCommentDate(createdAt) : "";
  const replyCount =
    typeof comment?.replyCount === "number" ? comment.replyCount : 0;

  return (
    <article
      data-testid={isReply ? "exchanges-reply-item" : "exchanges-comment-item"}
      data-pinned={pinned ? "true" : "false"}
      style={{
        padding: isReply ? "0.15rem 0" : "0.95rem 1.05rem",
        borderRadius: isReply ? 0 : 14,
        border: isReply ? "none" : "1px solid rgba(15,23,42,0.06)",
        background: isReply
          ? "transparent"
          : pinned
            ? `color-mix(in srgb, ${accent} 6%, #fff)`
            : "#fff",
        boxShadow: isReply ? "none" : "0 6px 18px rgba(15,23,42,0.04)",
      }}
    >
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "flex-start",
          justifyContent: "space-between",
          gap: "0.45rem 0.75rem",
        }}
      >
        {deleted ? (
          <p
            style={{
              margin: 0,
              fontSize: "0.88rem",
              fontWeight: 650,
              color: "#94a3b8",
            }}
          >
            Commentaire retiré
          </p>
        ) : (
          <ExchangesCommentAuthor
            author={
              comment?.author && typeof comment.author === "object"
                ? /** @type {Record<string, unknown>} */ (comment.author)
                : null
            }
            authorKind={
              typeof comment?.authorKind === "string" ? comment.authorKind : null
            }
            isOfficial={comment?.isOfficial === true}
            accent={accent}
          />
        )}
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: "0.35rem",
            alignItems: "center",
          }}
        >
          {pinned ? (
            <span
              data-testid="exchanges-pinned-badge"
              style={{
                fontSize: "0.66rem",
                fontWeight: 800,
                letterSpacing: "0.06em",
                textTransform: "uppercase",
                color: accent,
                background: `color-mix(in srgb, ${accent} 12%, #fff)`,
                borderRadius: 999,
                padding: "0.22rem 0.55rem",
              }}
            >
              Épinglé
            </span>
          ) : null}
          {dateLabel ? (
            <time
              dateTime={createdAt || undefined}
              style={{
                fontSize: "0.78rem",
                color: "#94a3b8",
                fontWeight: 600,
              }}
            >
              {dateLabel}
              {edited ? " · modifié" : ""}
            </time>
          ) : null}
        </div>
      </div>

      <ExchangesPlainBody
        text={typeof comment?.body === "string" ? comment.body : null}
        placeholder={placeholder}
        muted={deleted}
      />

      {!isReply && !deleted ? (
        <ExchangesCommentReplies
          slug={slug}
          parentId={String(comment?.id || "")}
          initialReplyCount={replyCount}
          accent={accent}
          enabled={Boolean(comment?.id) && replyCount > 0}
        />
      ) : !isReply && deleted && replyCount > 0 ? (
        <ExchangesCommentReplies
          slug={slug}
          parentId={String(comment?.id || "")}
          initialReplyCount={replyCount}
          accent={accent}
          enabled={Boolean(comment?.id)}
        />
      ) : null}
    </article>
  );
}

/** @param {string} iso */
function formatCommentDate(iso) {
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "";
    return new Intl.DateTimeFormat("fr-FR", {
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(d);
  } catch {
    return "";
  }
}
