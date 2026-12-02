"use client";

import { NodeViewWrapper } from "@tiptap/react";
import { useArticleQuestionCatalog } from "@/components/articles/ArticleQuestionCatalogContext";
import { articleQuestionDisplayTitle } from "@/lib/articleEditor";

/**
 * Bloc compact résultats dans l’éditeur TipTap (atomique, sans graphiques Lot 1).
 * @param {{
 *   node: { attrs?: { pollId?: string } };
 *   deleteNode?: () => void;
 *   selected?: boolean;
 * }} props
 */
export function ArticleResultNodeView({ node, deleteNode, selected }) {
  const catalog = useArticleQuestionCatalog();
  const pollId =
    typeof node?.attrs?.pollId === "string" ? node.attrs.pollId.trim() : "";
  const poll = pollId && catalog?.byId ? catalog.byId.get(pollId) : null;
  const orphan = Boolean(pollId) && !poll;
  const unavailable =
    !orphan &&
    typeof catalog?.isResultSelectable === "function" &&
    !catalog.isResultSelectable(poll);
  const title = orphan
    ? "Question introuvable ou supprimée"
    : articleQuestionDisplayTitle(poll);
  const warn = orphan || unavailable;

  return (
    <NodeViewWrapper
      as="div"
      data-testid="article-result-block"
      data-poll-id={pollId || undefined}
      data-orphan={orphan ? "true" : "false"}
      data-unavailable={unavailable ? "true" : "false"}
      className="avote-article-result-node"
      style={{
        margin: "0.85rem 0",
        padding: "0.75rem 0.85rem",
        borderRadius: 12,
        border: warn
          ? "1.5px dashed #f59e0b"
          : selected
            ? "1.5px solid #1d4ed8"
            : "1px solid #cbd5e1",
        background: warn ? "#fffbeb" : selected ? "#eff6ff" : "#f8fafc",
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
              color: warn ? "#b45309" : "#1d4ed8",
            }}
          >
            Résultats
          </p>
          <p
            style={{
              margin: "0.35rem 0 0",
              fontSize: "0.95rem",
              fontWeight: 650,
              color: warn ? "#92400e" : "#0f172a",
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
          ) : unavailable ? (
            <p
              style={{
                margin: "0.35rem 0 0",
                fontSize: "0.78rem",
                color: "#a16207",
              }}
            >
              Résultats non exposables publiquement pour cette question. La
              référence reste dans votre article privé.
            </p>
          ) : (
            <p
              style={{
                margin: "0.35rem 0 0",
                fontSize: "0.78rem",
                color: "#64748b",
              }}
            >
              Affichage des graphiques à venir (prévisualisation Lot 2).
            </p>
          )}
        </div>
        <button
          type="button"
          data-testid="article-result-remove"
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
