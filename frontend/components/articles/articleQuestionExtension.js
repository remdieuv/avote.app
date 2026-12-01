import { Node, mergeAttributes } from "@tiptap/core";
import { ReactNodeViewRenderer } from "@tiptap/react";
import { ArticleQuestionNodeView } from "@/components/articles/ArticleQuestionNodeView";
import { ARTICLE_QUESTION_NODE } from "@/lib/articleEditor";

/**
 * Nœud TipTap atomique : référence stable pollId uniquement.
 */
export const ArticleQuestionExtension = Node.create({
  name: ARTICLE_QUESTION_NODE,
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
    return [{ tag: `div[data-type="${ARTICLE_QUESTION_NODE}"]` }];
  },

  renderHTML({ HTMLAttributes }) {
    return [
      "div",
      mergeAttributes(HTMLAttributes, {
        "data-type": ARTICLE_QUESTION_NODE,
      }),
    ];
  },

  addCommands() {
    return {
      insertArticleQuestion:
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
    return ReactNodeViewRenderer(ArticleQuestionNodeView);
  },
});
