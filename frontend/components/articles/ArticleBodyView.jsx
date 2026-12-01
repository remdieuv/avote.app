"use client";

import {
  ARTICLE_QUESTION_NODE,
  articleQuestionDisplayTitle,
  normalizeArticleQuestionPollId,
} from "@/lib/articleEditor";

/**
 * Rendu sécurisé d’un document TipTap JSON (allowlist V1 + articleQuestion).
 * Aucun HTML libre. Surfaces publiques : passer showQuestionBlocks=false
 * (le serveur Lot 1 retire déjà les nœuds du bodyDoc public).
 *
 * @param {{
 *   doc?: unknown;
 *   className?: string;
 *   showQuestionBlocks?: boolean;
 *   pollById?: Map<string, object> | Record<string, object> | null;
 *   questionPreviewMode?: boolean;
 * }} props
 */
export function ArticleBodyView({
  doc,
  className,
  showQuestionBlocks = false,
  pollById = null,
  questionPreviewMode = false,
}) {
  if (!doc || typeof doc !== "object") {
    return (
      <p style={{ color: "#94a3b8", fontStyle: "italic", margin: 0 }}>
        Aucun contenu.
      </p>
    );
  }
  const root = /** @type {Record<string, unknown>} */ (doc);
  const children = Array.isArray(root.content) ? root.content : [];
  return (
    <div
      className={className}
      data-testid="article-body-view"
      style={{
        fontSize: "1.05rem",
        lineHeight: 1.65,
        color: "#334155",
      }}
    >
      {children.map((node, i) => (
        <ArticleNode
          key={i}
          node={node}
          showQuestionBlocks={showQuestionBlocks}
          pollById={pollById}
          questionPreviewMode={questionPreviewMode}
        />
      ))}
    </div>
  );
}

/**
 * @param {{
 *   node: unknown;
 *   showQuestionBlocks?: boolean;
 *   pollById?: Map<string, object> | Record<string, object> | null;
 *   questionPreviewMode?: boolean;
 * }} props
 */
function ArticleNode({
  node,
  showQuestionBlocks = false,
  pollById = null,
  questionPreviewMode = false,
}) {
  if (!node || typeof node !== "object") return null;
  const raw = /** @type {Record<string, unknown>} */ (node);
  const type = typeof raw.type === "string" ? raw.type : "";
  const content = Array.isArray(raw.content) ? raw.content : [];

  if (type === ARTICLE_QUESTION_NODE) {
    if (!showQuestionBlocks) return null;
    const attrs =
      raw.attrs && typeof raw.attrs === "object"
        ? /** @type {Record<string, unknown>} */ (raw.attrs)
        : {};
    const pollId = normalizeArticleQuestionPollId(attrs.pollId);
    /** @type {object | null} */
    let poll = null;
    if (pollId && pollById) {
      if (pollById instanceof Map) poll = pollById.get(pollId) || null;
      else if (typeof pollById === "object") {
        poll = /** @type {Record<string, object>} */ (pollById)[pollId] || null;
      }
    }
    const orphan = Boolean(pollId) && !poll;
    return (
      <div
        data-testid="article-question-preview-block"
        data-preview-only={questionPreviewMode ? "true" : "false"}
        data-orphan={orphan ? "true" : "false"}
        style={{
          margin: "1.1rem 0",
          padding: "0.85rem 1rem",
          borderRadius: 12,
          border: orphan ? "1.5px dashed #f59e0b" : "1px solid #99f6e4",
          background: orphan ? "#fffbeb" : "#f0fdfa",
        }}
      >
        <p
          style={{
            margin: 0,
            fontSize: "0.68rem",
            fontWeight: 800,
            letterSpacing: "0.08em",
            textTransform: "uppercase",
            color: orphan ? "#b45309" : "#0f766e",
          }}
        >
          Question interactive
        </p>
        <p
          style={{
            margin: "0.4rem 0 0",
            fontSize: "1.02rem",
            fontWeight: 700,
            color: orphan ? "#92400e" : "#0f172a",
            lineHeight: 1.4,
          }}
        >
          {orphan
            ? "Question introuvable ou supprimée"
            : articleQuestionDisplayTitle(poll)}
        </p>
        {questionPreviewMode ? (
          <p
            style={{
              margin: "0.45rem 0 0",
              fontSize: "0.8rem",
              color: "#64748b",
              fontWeight: 600,
            }}
          >
            Aperçu privé — participation désactivée (aucun vote).
          </p>
        ) : null}
      </div>
    );
  }

  if (type === "paragraph") {
    return (
      <p style={{ margin: "0 0 1rem" }}>
        {content.length === 0 ? <br /> : content.map((c, i) => (
          <ArticleNode
            key={i}
            node={c}
            showQuestionBlocks={showQuestionBlocks}
            pollById={pollById}
            questionPreviewMode={questionPreviewMode}
          />
        ))}
      </p>
    );
  }

  if (type === "heading") {
    const attrs =
      raw.attrs && typeof raw.attrs === "object"
        ? /** @type {Record<string, unknown>} */ (raw.attrs)
        : {};
    const level = Number(attrs.level) === 3 ? 3 : 2;
    const Tag = level === 3 ? "h3" : "h2";
    const style =
      level === 3
        ? {
            margin: "1.35rem 0 0.55rem",
            fontSize: "1.15rem",
            fontWeight: 750,
            letterSpacing: "-0.02em",
            color: "#0f172a",
            lineHeight: 1.3,
          }
        : {
            margin: "1.55rem 0 0.65rem",
            fontSize: "1.35rem",
            fontWeight: 780,
            letterSpacing: "-0.025em",
            color: "#0f172a",
            lineHeight: 1.25,
          };
    return (
      <Tag style={style}>
        {content.map((c, i) => (
          <ArticleNode
            key={i}
            node={c}
            showQuestionBlocks={showQuestionBlocks}
            pollById={pollById}
            questionPreviewMode={questionPreviewMode}
          />
        ))}
      </Tag>
    );
  }

  if (type === "bulletList") {
    return (
      <ul style={{ margin: "0 0 1rem", paddingLeft: "1.35rem" }}>
        {content.map((c, i) => (
          <ArticleNode
            key={i}
            node={c}
            showQuestionBlocks={showQuestionBlocks}
            pollById={pollById}
            questionPreviewMode={questionPreviewMode}
          />
        ))}
      </ul>
    );
  }

  if (type === "orderedList") {
    return (
      <ol style={{ margin: "0 0 1rem", paddingLeft: "1.35rem" }}>
        {content.map((c, i) => (
          <ArticleNode
            key={i}
            node={c}
            showQuestionBlocks={showQuestionBlocks}
            pollById={pollById}
            questionPreviewMode={questionPreviewMode}
          />
        ))}
      </ol>
    );
  }

  if (type === "listItem") {
    return (
      <li style={{ marginBottom: "0.35rem" }}>
        {content.map((c, i) => (
          <ArticleNode
            key={i}
            node={c}
            showQuestionBlocks={showQuestionBlocks}
            pollById={pollById}
            questionPreviewMode={questionPreviewMode}
          />
        ))}
      </li>
    );
  }

  if (type === "hardBreak") {
    return <br />;
  }

  if (type === "text") {
    const text = typeof raw.text === "string" ? raw.text : "";
    const marks = Array.isArray(raw.marks) ? raw.marks : [];
    let el = /** @type {import("react").ReactNode} */ (text);
    for (const mark of marks) {
      if (!mark || typeof mark !== "object") continue;
      const m = /** @type {Record<string, unknown>} */ (mark);
      if (m.type === "bold") {
        el = <strong>{el}</strong>;
      } else if (m.type === "italic") {
        el = <em>{el}</em>;
      } else if (m.type === "link") {
        const attrs =
          m.attrs && typeof m.attrs === "object"
            ? /** @type {Record<string, unknown>} */ (m.attrs)
            : {};
        const href =
          typeof attrs.href === "string" &&
          /^https?:\/\//i.test(attrs.href.trim())
            ? attrs.href.trim()
            : null;
        if (href) {
          el = (
            <a
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              style={{ color: "#0f766e", fontWeight: 650 }}
            >
              {el}
            </a>
          );
        }
      }
    }
    return <>{el}</>;
  }

  // Types non autorisés : ignorés (défense en profondeur).
  return null;
}
