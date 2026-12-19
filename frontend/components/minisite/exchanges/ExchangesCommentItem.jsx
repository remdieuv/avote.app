"use client";

import { ExchangesCommentAuthor } from "@/components/minisite/exchanges/ExchangesCommentAuthor";
import { ExchangesCommentActions } from "@/components/minisite/exchanges/ExchangesCommentActions";
import { ExchangesCommentReplies } from "@/components/minisite/exchanges/ExchangesCommentReplies";
import { ExchangesPlainBody } from "@/components/minisite/exchanges/ExchangesPlainBody";
import { ExchangesDiscussionIcon } from "@/components/minisite/exchanges/ExchangesDiscussionIcon";
import { resolveApiAssetUrlNullable } from "@/lib/assetUrl";
import Link from "next/link";

/**
 * Commentaire individuel (racine ou réponse).
 * @param {{
 *   comment: Record<string, unknown>;
 *   slug: string;
 *   context?: 'EVENT' | 'ARTICLE' | 'PHOTO';
 *   articleId?: string | null;
 *   photoId?: string | null;
 *   returnPath?: string | null;
 *   accent?: string;
 *   isReply?: boolean;
 *   canReply?: boolean;
 *   showContext?: boolean;
 *   onChanged?: (comment: any | null, action: 'edit' | 'delete' | 'reply') => void;
 * }} props
 */
export function ExchangesCommentItem({
  comment,
  slug,
  context = "EVENT",
  articleId = null,
  photoId = null,
  returnPath = null,
  accent = "#0f766e",
  isReply = false,
  canReply = false,
  showContext = false,
  onChanged,
}) {
  const deleted = String(comment?.status || "") === "DELETED";
  const placeholder =
    typeof comment?.placeholder === "string" ? comment.placeholder : null;
  const pinned = Boolean(comment?.pinnedAt) && !isReply && !deleted;
  const official =
    !deleted &&
    (comment?.isOfficial === true || comment?.authorKind === "ORGANIZER");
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
        minWidth: 0,
        maxWidth: "100%",
        width: "100%",
        boxSizing: "border-box",
        padding: isReply ? "0.45rem 0.55rem" : "0.8rem 0.9rem",
        borderRadius: isReply ? 10 : 12,
        border: isReply
          ? official
            ? `1px solid color-mix(in srgb, ${accent} 28%, rgba(15,23,42,0.08))`
            : "1px solid transparent"
          : "1px solid rgba(15,23,42,0.06)",
        background: official
          ? `color-mix(in srgb, ${accent} 8%, #fff)`
          : isReply
            ? "transparent"
            : pinned
              ? `color-mix(in srgb, ${accent} 6%, #fff)`
              : "#fff",
        boxShadow: "none",
      }}
    >
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "flex-start",
          justifyContent: "space-between",
          gap: "0.45rem 0.75rem",
          minWidth: 0,
          maxWidth: "100%",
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
            minWidth: 0,
            maxWidth: "100%",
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
                whiteSpace: "normal",
                overflowWrap: "anywhere",
              }}
            >
              {dateLabel}
              {edited ? " · modifié" : ""}
            </time>
          ) : null}
        </div>
      </div>

      {showContext && !isReply ? (
        <ExchangesCommentContext comment={comment} accent={accent} />
      ) : null}
      <ExchangesPlainBody
        text={typeof comment?.body === "string" ? comment.body : null}
        placeholder={placeholder}
        muted={deleted}
      />

      <ExchangesCommentActions
        comment={comment}
        slug={slug}
        context={context}
        articleId={articleId}
        photoId={photoId}
        returnPath={returnPath}
        accent={accent}
        canReply={canReply && !deleted}
        isReply={isReply}
        onChanged={onChanged}
      />

      {!isReply && !deleted ? (
        <ExchangesCommentReplies
          slug={slug}
          parentId={String(comment?.id || "")}
          context={context}
          articleId={articleId}
          photoId={photoId}
          returnPath={returnPath}
          initialReplyCount={replyCount}
          accent={accent}
          canReply={canReply}
          enabled={Boolean(comment?.id) && replyCount > 0}
          onChanged={onChanged}
        />
      ) : !isReply && deleted && replyCount > 0 ? (
        <ExchangesCommentReplies
          slug={slug}
          parentId={String(comment?.id || "")}
          context={context}
          articleId={articleId}
          photoId={photoId}
          returnPath={returnPath}
          initialReplyCount={replyCount}
          accent={accent}
          canReply={false}
          enabled={Boolean(comment?.id)}
          onChanged={onChanged}
        />
      ) : null}
    </article>
  );
}

function ExchangesCommentContext({ comment, accent }) {
  const target =
    comment?.contextTarget && typeof comment.contextTarget === "object"
      ? comment.contextTarget
      : null;
  const kind = String(target?.kind || comment?.context || "EVENT");
  const image =
    typeof target?.imageUrl === "string"
      ? resolveApiAssetUrlNullable(target.imageUrl.trim())
      : null;
  const label =
    kind === "ARTICLE"
      ? target?.title || "Article"
      : kind === "PHOTO"
        ? target?.caption || "Moment"
        : "Discussion générale";
  const href = typeof target?.href === "string" ? target.href : null;
  const body = (
    <span
      style={{
        display: "inline-flex",
        alignItems: "flex-start",
        gap: "0.4rem",
        marginTop: "0.45rem",
        minWidth: 0,
        maxWidth: "100%",
        color: "#475569",
        fontSize: "0.78rem",
        fontWeight: 700,
      }}
    >
      <span style={{ color: accent, display: "inline-flex", flexShrink: 0 }}>
        <ExchangesDiscussionIcon size={14} />
      </span>
      {image ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={image}
          alt=""
          style={{
            width: 28,
            height: 28,
            objectFit: "cover",
            borderRadius: 6,
            background: "#e2e8f0",
            flexShrink: 0,
          }}
        />
      ) : null}
      <span style={{ minWidth: 0, overflowWrap: "anywhere", whiteSpace: "normal" }}>
        {label}
      </span>
    </span>
  );
  if (!href || kind === "EVENT") return body;
  return (
    <Link href={href} style={{ textDecoration: "none" }}>
      {body}
    </Link>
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
