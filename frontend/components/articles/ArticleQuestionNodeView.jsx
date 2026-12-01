"use client";

import { NodeViewWrapper } from "@tiptap/react";
import { useArticleQuestionCatalog } from "@/components/articles/ArticleQuestionCatalogContext";
import { articleQuestionDisplayTitle } from "@/lib/articleEditor";

/**
 * Bloc compact dans l’éditeur TipTap (atomique, non votable).
 * @param {{
 *   node: { attrs?: { pollId?: string } };
 *   deleteNode?: () => void;
 *   selected?: boolean;
 * }} props
 */
export function ArticleQuestionNodeView({ node, deleteNode, selected }) {
  const catalog = useArticleQuestionCatalog();
  const pollId =
    typeof node?.attrs?.pollId === "string" ? node.attrs.pollId.trim() : "";
  const poll = pollId && catalog?.byId ? catalog.byId.get(pollId) : null;
  const orphan = Boolean(pollId) && !poll;
  const title = orphan
    ? "Question introuvable ou supprimée"
    : articleQuestionDisplayTitle(poll);

  return (
    <NodeViewWrapper
      as="div"
      data-testid="article-question-block"
      data-poll-id={pollId || undefined}
      data-orphan={orphan ? "true" : "false"}
      className="avote-article-question-node"
      style={{
        margin: "0.85rem 0",
        padding: "0.75rem 0.85rem",
        borderRadius: 12,
        border: orphan
          ? "1.5px dashed #f59e0b"
          : selected
            ? "1.5px solid #0f766e"
            : "1px solid #cbd5e1",
        background: orphan ? "#fffbeb" : selected ? "#f0fdfa" : "#f8fafc",
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "flex-start",
          gap: "0.65rem",
          justifyContent: "space-between",
        }}
      >
        <div style={{ minWidth: 0, flex: 1 }}>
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
              margin: "0.35rem 0 0",
              fontSize: "0.95rem",
              fontWeight: 650,
              color: orphan ? "#92400e" : "#0f172a",
              lineHeight: 1.4,
              wordBreak: "break-word",
            }}
          >
            {title}
          </p>
          {orphan ? (
            <p
              style={{
                margin: "0.35rem 0 0",
                fontSize: "0.78rem",
                color: "#a16207",
              }}
            >
              Retirez ce bloc pour continuer — la question originale n’existe
              plus.
            </p>
          ) : null}
        </div>
        <button
          type="button"
          data-testid="article-question-remove"
          onClick={() => {
            if (typeof deleteNode === "function") deleteNode();
          }}
          style={{
            flexShrink: 0,
            border: "1px solid #cbd5e1",
            background: "#fff",
            color: "#64748b",
            borderRadius: 8,
            padding: "0.35rem 0.55rem",
            fontSize: "0.75rem",
            fontWeight: 700,
            cursor: "pointer",
            fontFamily: "inherit",
          }}
        >
          Retirer
        </button>
      </div>
    </NodeViewWrapper>
  );
}
