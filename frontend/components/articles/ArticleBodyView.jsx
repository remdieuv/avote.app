"use client";

import {
  ARTICLE_QUESTION_NODE,
  ARTICLE_RESULT_NODE,
  articleQuestionDisplayTitle,
  buildArticleResultViewModelFromPoll,
  normalizeArticleQuestionPollId,
} from "@/lib/articleEditor";
import { ArticleQuestionBlock } from "@/components/articles/ArticleQuestionBlock";
import { ArticleResultBlock } from "@/components/articles/ArticleResultBlock";
import { useArticleParticipation } from "@/components/articles/ArticleParticipationContext";

/**
 * Rendu sécurisé d’un document TipTap JSON (allowlist V1 + articleQuestion + articleResult).
 * Aucun HTML libre.
 * - preview privée : showQuestionBlocks + questionPreviewMode + showResultBlocks
 * - public Lot 2 : interactiveQuestions (PollExperience embed) + articleResults
 * - V1.2 Lot 2 : articleResult = graphiques réels (public + preview)
 *
 * @param {{
 *   doc?: unknown;
 *   className?: string;
 *   showQuestionBlocks?: boolean;
 *   showResultBlocks?: boolean;
 *   pollById?: Map<string, object> | Record<string, object> | null;
 *   questionPreviewMode?: boolean;
 *   interactiveQuestions?: boolean;
 *   articleResults?: Record<string, object> | Map<string, object> | null;
 *   resultAccent?: string | null;
 * }} props
 */
export function ArticleBodyView({
  doc,
  className,
  showQuestionBlocks = false,
  showResultBlocks = false,
  pollById = null,
  questionPreviewMode = false,
  interactiveQuestions = false,
  articleResults = null,
  resultAccent = null,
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
      data-interactive={interactiveQuestions ? "true" : "false"}
      style={{
        fontSize: "0.875rem",
        lineHeight: 1.6,
        color: "#334155",
        width: "100%",
      }}
    >
      {children.map((node, i) => (
        <ArticleNode
          key={i}
          node={node}
          showQuestionBlocks={showQuestionBlocks || interactiveQuestions}
          showResultBlocks={showResultBlocks}
          pollById={pollById}
          questionPreviewMode={questionPreviewMode}
          interactiveQuestions={interactiveQuestions}
          articleResults={articleResults}
          resultAccent={resultAccent}
        />
      ))}
    </div>
  );
}

/**
 * @param {Map<string, object> | Record<string, object> | null | undefined} store
 * @param {string} pollId
 * @returns {object | null}
 */
function lookupByPollId(store, pollId) {
  if (!store || !pollId) return null;
  if (store instanceof Map) return store.get(pollId) || null;
  if (typeof store === "object") {
    return /** @type {Record<string, object>} */ (store)[pollId] || null;
  }
  return null;
}

/**
 * @param {{
 *   node: unknown;
 *   showQuestionBlocks?: boolean;
 *   showResultBlocks?: boolean;
 *   pollById?: Map<string, object> | Record<string, object> | null;
 *   questionPreviewMode?: boolean;
 *   interactiveQuestions?: boolean;
 *   articleResults?: Record<string, object> | Map<string, object> | null;
 *   resultAccent?: string | null;
 * }} props
 */
function ArticleNode({
  node,
  showQuestionBlocks = false,
  showResultBlocks = false,
  pollById = null,
  questionPreviewMode = false,
  interactiveQuestions = false,
  articleResults = null,
  resultAccent = null,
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
    if (!pollId) return null;

    if (interactiveQuestions && !questionPreviewMode) {
      return (
        <ArticleQuestionBlock
          pollId={pollId}
          siblingResultsAvailable={Boolean(lookupByPollId(articleResults, pollId))}
        />
      );
    }

    /** @type {object | null} */
    const poll = lookupByPollId(pollById, pollId);
    const orphan = !poll;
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
          width: "100%",
          boxSizing: "border-box",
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

  if (type === ARTICLE_RESULT_NODE) {
    const attrs =
      raw.attrs && typeof raw.attrs === "object"
        ? /** @type {Record<string, unknown>} */ (raw.attrs)
        : {};
    const pollId = normalizeArticleQuestionPollId(attrs.pollId);
    if (!pollId) return null;

    const fromPayload = lookupByPollId(articleResults, pollId);
    const poll = lookupByPollId(pollById, pollId);
    const fromPoll =
      !fromPayload && showResultBlocks && poll
        ? buildArticleResultViewModelFromPoll(poll, {
            isTestMode: poll.isLiveConsumed === false,
          })
        : null;
    const result = fromPayload || fromPoll;

    // Public : nœud déjà filtré serveur — si payload manquant, masquer.
    // Preview privée : afficher même orphelin / non exposable.
    if (!result && !showResultBlocks) return null;

    return (
      <ArticleResultBlockWithAccent
        result={result}
        poll={poll}
        orphan={!result}
        resultAccent={resultAccent}
      />
    );
  }

  const childProps = {
    showQuestionBlocks,
    showResultBlocks,
    pollById,
    questionPreviewMode,
    interactiveQuestions,
    articleResults,
    resultAccent,
  };

  if (type === "paragraph") {
    return (
      <p style={{ margin: "0 0 12px" }}>
        {content.length === 0 ? <br /> : content.map((c, i) => (
          <ArticleNode key={i} node={c} {...childProps} />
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
            margin: "16px 0 8px",
            fontSize: "1rem",
            fontWeight: 600,
            letterSpacing: "-0.015em",
            color: "#0f172a",
            lineHeight: 1.35,
          }
        : {
            margin: "20px 0 10px",
            fontSize: "1.125rem",
            fontWeight: 700,
            letterSpacing: "-0.02em",
            color: "#0f172a",
            lineHeight: 1.3,
          };
    return (
      <Tag style={style}>
        {content.map((c, i) => (
          <ArticleNode key={i} node={c} {...childProps} />
        ))}
      </Tag>
    );
  }

  if (type === "bulletList") {
    return (
      <ul style={{ margin: "0 0 12px", paddingLeft: "1.25rem", fontSize: "0.875rem" }}>
        {content.map((c, i) => (
          <ArticleNode key={i} node={c} {...childProps} />
        ))}
      </ul>
    );
  }

  if (type === "orderedList") {
    return (
      <ol style={{ margin: "0 0 12px", paddingLeft: "1.25rem", fontSize: "0.875rem" }}>
        {content.map((c, i) => (
          <ArticleNode key={i} node={c} {...childProps} />
        ))}
      </ol>
    );
  }

  if (type === "listItem") {
    return (
      <li style={{ marginBottom: "0.3rem", lineHeight: 1.6 }}>
        {content.map((c, i) => (
          <ArticleNode key={i} node={c} {...childProps} />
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

/**
 * Accent : prop explicite, sinon primaryColor du contexte article public.
 * @param {{
 *   result: object | null;
 *   poll: object | null;
 *   orphan: boolean;
 *   resultAccent?: string | null;
 * }} props
 */
function ArticleResultBlockWithAccent({
  result,
  poll,
  orphan,
  resultAccent = null,
}) {
  const ctx = useArticleParticipation();
  const accent =
    (typeof resultAccent === "string" && resultAccent.trim()) ||
    (typeof ctx?.primaryColor === "string" && ctx.primaryColor.trim()) ||
    "#0f766e";
  return (
    <ArticleResultBlock
      result={result}
      poll={poll}
      orphan={orphan}
      accent={accent}
    />
  );
}
