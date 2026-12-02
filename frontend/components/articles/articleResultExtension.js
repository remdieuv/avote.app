import { Node, mergeAttributes } from "@tiptap/core";
import { ReactNodeViewRenderer } from "@tiptap/react";
import { ArticleResultNodeView } from "@/components/articles/ArticleResultNodeView";
import { ARTICLE_RESULT_NODE } from "@/lib/articleEditor";

/**
 * Nœud TipTap atomique : référence stable pollId (résultats).
 * Lot 1 — pas de données de résultats dans le doc.
 */
export const ArticleResultExtension = Node.create({
  name: ARTICLE_RESULT_NODE,
  group: "block",
  atom: true,
  draggable: true,
  selectable: true,
  isolating: true,

  addAttributes() {
    return {
      pollId: {
        default: null,
        parseHTML: (element) => element.getAttribute("data-poll-id"),
        renderHTML: (attributes) => {
          if (!attributes.pollId) return {};
          return { "data-poll-id": attributes.pollId };
        },
      },
    };
  },

  parseHTML() {
    return [{ tag: `div[data-type="${ARTICLE_RESULT_NODE}"]` }];
  },

  renderHTML({ HTMLAttributes }) {
    return [
      "div",
      mergeAttributes(HTMLAttributes, {
        "data-type": ARTICLE_RESULT_NODE,
      }),
    ];
  },

  addCommands() {
    return {
      insertArticleResult:
        (attrs) =>
        ({ commands }) => {
          const pollId =
            attrs && typeof attrs.pollId === "string" ? attrs.pollId.trim() : "";
          if (!pollId) return false;
          return commands.insertContent({
            type: this.name,
            attrs: { pollId },
          });
        },
    };
  },

  addNodeView() {
    return ReactNodeViewRenderer(ArticleResultNodeView);
  },
});
