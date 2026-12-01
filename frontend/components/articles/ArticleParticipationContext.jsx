"use client";

import { createContext, useContext, useMemo } from "react";

/**
 * Contexte mutualisé page article (Lot 2).
 * Lot 3 branchera Socket.IO ici (un seul io), sans un socket par bloc.
 */

const ArticleParticipationContext = createContext(
  /** @type {{
   *   slug: string;
   *   eventId: string | null;
   *   voteState: string | null;
   *   displayState: string | null;
   *   liveState: string | null;
   *   isLocked: boolean;
   *   consultationMode: string | null;
   *   selfServiceOpen: boolean | null;
   *   activePollId: string | null;
   *   primaryColor: string | null;
   *   parentSocketOnline: boolean | null;
   *   parentLiveRevision: number;
   *   parentPollSnapshot: object | null;
   *   parentPollRevision: number;
   * } | null} */ (null),
);

/**
 * @param {{
 *   slug: string;
 *   participation?: Record<string, unknown> | null;
 *   primaryColor?: string | null;
 *   children: import("react").ReactNode;
 * }} props
 */
export function ArticleParticipationProvider({
  slug,
  participation = null,
  primaryColor = null,
  children,
}) {
  const value = useMemo(() => {
    const p =
      participation && typeof participation === "object" ? participation : {};
    return {
      slug: String(slug || ""),
      eventId:
        typeof p.eventId === "string" && p.eventId.trim()
          ? p.eventId.trim()
          : null,
      voteState:
        typeof p.voteState === "string" && p.voteState.trim()
          ? p.voteState.trim().toLowerCase()
          : null,
      displayState:
        typeof p.displayState === "string" && p.displayState.trim()
          ? p.displayState.trim().toLowerCase()
          : null,
      liveState:
        typeof p.liveState === "string" && p.liveState.trim()
          ? p.liveState.trim().toLowerCase()
          : null,
      isLocked: Boolean(p.isLocked),
      consultationMode:
        typeof p.consultationMode === "string" && p.consultationMode.trim()
          ? p.consultationMode.trim().toLowerCase()
          : null,
      selfServiceOpen:
        p.selfServiceOpen == null ? null : Boolean(p.selfServiceOpen),
      activePollId:
        typeof p.activePollId === "string" && p.activePollId.trim()
          ? p.activePollId.trim()
          : null,
      primaryColor:
        typeof primaryColor === "string" && primaryColor.trim()
          ? primaryColor.trim()
          : null,
      // Lot 2 : pas de Socket.IO page — Lot 3 branchera ici.
      parentSocketOnline: null,
      parentLiveRevision: 0,
      parentPollSnapshot: null,
      parentPollRevision: 0,
    };
  }, [slug, participation, primaryColor]);

  return (
    <ArticleParticipationContext.Provider value={value}>
      {children}
    </ArticleParticipationContext.Provider>
  );
}

export function useArticleParticipation() {
  return useContext(ArticleParticipationContext);
}
