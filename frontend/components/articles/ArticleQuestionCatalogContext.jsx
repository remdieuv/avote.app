"use client";

import { createContext, useContext, useMemo } from "react";
import { isArticleResultSelectablePoll } from "@/lib/articleEditor";

/** @typedef {{
 *   id: string;
 *   question?: string | null;
 *   title?: string | null;
 *   type?: string | null;
 *   leadEnabled?: boolean;
 *   status?: string | null;
 *   landingResultHidden?: boolean;
 * }} ArticleQuestionPoll
 */

/** @typedef {{
 *   liveState?: string | null;
 *   isLocked?: boolean;
 *   isLiveConsumed?: boolean | null;
 *   consultationMode?: string | null;
 *   landingKeepResultsAfter?: boolean | null;
 *   selfServiceSelectedPollIds?: string[] | null;
 * } | null} ArticleEventMeta
 */

const ArticleQuestionCatalogContext = createContext(
  /** @type {{
   *   byId: Map<string, ArticleQuestionPoll>;
   *   polls: ArticleQuestionPoll[];
   *   eventMeta: ArticleEventMeta;
   *   isResultSelectable: (poll: ArticleQuestionPoll | null | undefined) => boolean;
   * } | null} */ (null),
);

/**
 * @param {{
 *   polls?: ArticleQuestionPoll[] | null;
 *   eventMeta?: ArticleEventMeta;
 *   children: import("react").ReactNode;
 * }} props
 */
export function ArticleQuestionCatalogProvider({
  polls,
  eventMeta = null,
  children,
}) {
  const value = useMemo(() => {
    /** @type {Map<string, ArticleQuestionPoll>} */
    const byId = new Map();
    const list = Array.isArray(polls) ? polls : [];
    for (const p of list) {
      if (!p || typeof p.id !== "string" || !p.id.trim()) continue;
      byId.set(p.id.trim(), p);
    }
    const meta = eventMeta && typeof eventMeta === "object" ? eventMeta : null;
    return {
      byId,
      polls: list,
      eventMeta: meta,
      isResultSelectable: (poll) =>
        isArticleResultSelectablePoll({ event: meta || {}, poll }),
    };
  }, [polls, eventMeta]);

  return (
    <ArticleQuestionCatalogContext.Provider value={value}>
      {children}
    </ArticleQuestionCatalogContext.Provider>
  );
}

export function useArticleQuestionCatalog() {
  return useContext(ArticleQuestionCatalogContext);
}
