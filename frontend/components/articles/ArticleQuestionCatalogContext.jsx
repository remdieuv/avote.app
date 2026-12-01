"use client";

import { createContext, useContext, useMemo } from "react";

/** @typedef {{
 *   id: string;
 *   question?: string | null;
 *   title?: string | null;
 *   type?: string | null;
 *   leadEnabled?: boolean;
 *   status?: string | null;
 * }} ArticleQuestionPoll
 */

const ArticleQuestionCatalogContext = createContext(
  /** @type {{ byId: Map<string, ArticleQuestionPoll>; polls: ArticleQuestionPoll[] } | null} */ (
    null
  ),
);

/**
 * @param {{
 *   polls?: ArticleQuestionPoll[] | null;
 *   children: import("react").ReactNode;
 * }} props
 */
export function ArticleQuestionCatalogProvider({ polls, children }) {
  const value = useMemo(() => {
    /** @type {Map<string, ArticleQuestionPoll>} */
    const byId = new Map();
    const list = Array.isArray(polls) ? polls : [];
    for (const p of list) {
      if (!p || typeof p.id !== "string" || !p.id.trim()) continue;
      byId.set(p.id.trim(), p);
    }
    return { byId, polls: list };
  }, [polls]);

  return (
    <ArticleQuestionCatalogContext.Provider value={value}>
      {children}
    </ArticleQuestionCatalogContext.Provider>
  );
}

export function useArticleQuestionCatalog() {
  return useContext(ArticleQuestionCatalogContext);
}
