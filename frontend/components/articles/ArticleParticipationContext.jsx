"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { io } from "socket.io-client";
import { adminFetch, apiBaseBrowser, SOCKET_URL } from "@/lib/config";
import { collectArticleQuestionPollIds } from "@/lib/articleEditor";
import { normalizeLiveAxes, normalizePollJson } from "@/lib/normalizeLivePayload";
import { readParticipationResetPollId } from "@/lib/startRealResetClient";
import {
  ARTICLE_LIVE_MODE_POLL_MS,
  ARTICLE_LIVE_RESYNC_DEBOUNCE_MS,
  resolveArticleSocketPollIds,
  resolveJoinSocketOnlineTransition,
  shouldArticleApplyPollSnapshot,
  shouldArticleOpenLiveSocket,
  shouldArticleResyncPublicBodyOnLiveEvent,
  shouldJoinApplySocketLiveAxesImmediately,
  shouldShowArticleJoinLiveCta,
} from "@/lib/participantLiveFlow";

/**
 * Contexte mutualisé page article (Lot 2 + Lot 3 Socket.IO unique).
 * Un seul `io()` pour tous les ArticleQuestionBlock — jamais en preview.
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
 *   interactiveSync: boolean;
 *   hasStoredQuestions: boolean;
 *   articleInlineEnabled: boolean;
 *   showJoinLiveCta: boolean;
 * } | null} */ (null),
);

/**
 * @param {Record<string, unknown> | null | undefined} participation
 */
function readParticipationAxes(participation) {
  const p =
    participation && typeof participation === "object" ? participation : {};
  return {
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
    interactiveSync: p.interactiveSync === true,
    hasStoredQuestions: p.hasStoredQuestions === true,
    articleInlineEnabled: p.articleInlineEnabled === true,
  };
}

/**
 * @param {{
 *   slug: string;
 *   messageId?: string | null;
 *   participation?: Record<string, unknown> | null;
 *   primaryColor?: string | null;
 *   bodyDoc?: unknown;
 *   onPublicArticleResync?: ((payload: {
 *     article?: Record<string, unknown> | null;
 *     participation?: Record<string, unknown> | null;
 *     articleResults?: Record<string, object> | null;
 *     inaccessible?: boolean;
 *     error?: string | null;
 *     code?: string | null;
 *   }) => void) | null;
 *   children: import("react").ReactNode;
 * }} props
 */
export function ArticleParticipationProvider({
  slug,
  messageId = null,
  participation = null,
  primaryColor = null,
  bodyDoc = null,
  onPublicArticleResync = null,
  children,
}) {
  const initial = readParticipationAxes(participation);
  const [eventId, setEventId] = useState(initial.eventId);
  const [voteState, setVoteState] = useState(initial.voteState);
  const [displayState, setDisplayState] = useState(initial.displayState);
  const [liveState, setLiveState] = useState(initial.liveState);
  const [isLocked, setIsLocked] = useState(initial.isLocked);
  const [consultationMode, setConsultationMode] = useState(
    initial.consultationMode,
  );
  const [selfServiceOpen, setSelfServiceOpen] = useState(
    initial.selfServiceOpen,
  );
  const [activePollId, setActivePollId] = useState(initial.activePollId);
  const [interactiveSync, setInteractiveSync] = useState(
    initial.interactiveSync,
  );
  const [hasStoredQuestions, setHasStoredQuestions] = useState(
    initial.hasStoredQuestions,
  );
  const [articleInlineEnabled, setArticleInlineEnabled] = useState(
    initial.articleInlineEnabled,
  );

  const [socketOnline, setSocketOnline] = useState(
    /** @type {boolean | null} */ (null),
  );
  const [liveSyncRevision, setLiveSyncRevision] = useState(0);
  const [participationRecheckRevision, setParticipationRecheckRevision] =
    useState(0);
  const articleHadSocketRef = useRef(false);
  const [parentPollSnapshot, setParentPollSnapshot] = useState(
    /** @type {object | null} */ (null),
  );
  const [parentPollRevision, setParentPollRevision] = useState(0);

  const socketRef = useRef(
    /** @type {import("socket.io-client").Socket | null} */ (null),
  );
  const joinedPollIdsRef = useRef(/** @type {Set<string>} */ (new Set()));
  const exposablePollIdsRef = useRef(/** @type {string[]} */ ([]));
  const resyncTimerRef = useRef(/** @type {ReturnType<typeof setTimeout> | null} */ (null));
  const onResyncRef = useRef(onPublicArticleResync);
  const slugRef = useRef(String(slug || ""));
  const messageIdRef = useRef(
    typeof messageId === "string" && messageId.trim() ? messageId.trim() : null,
  );

  useEffect(() => {
    onResyncRef.current = onPublicArticleResync;
  }, [onPublicArticleResync]);

  useEffect(() => {
    slugRef.current = String(slug || "");
  }, [slug]);

  useEffect(() => {
    messageIdRef.current =
      typeof messageId === "string" && messageId.trim()
        ? messageId.trim()
        : null;
  }, [messageId]);

  /** Sync props participation → state (chargement initial / resync parent). */
  useEffect(() => {
    const next = readParticipationAxes(participation);
    setEventId(next.eventId);
    setVoteState(next.voteState);
    setDisplayState(next.displayState);
    setLiveState(next.liveState);
    setIsLocked(next.isLocked);
    setConsultationMode(next.consultationMode);
    setSelfServiceOpen(next.selfServiceOpen);
    setActivePollId(next.activePollId);
    setInteractiveSync(next.interactiveSync);
    setHasStoredQuestions(next.hasStoredQuestions);
    setArticleInlineEnabled(next.articleInlineEnabled);
  }, [participation]);

  const exposablePollIds = useMemo(
    () => collectArticleQuestionPollIds(bodyDoc),
    [bodyDoc],
  );

  useEffect(() => {
    exposablePollIdsRef.current = exposablePollIds;
  }, [exposablePollIds]);

  const enableSocket = shouldArticleOpenLiveSocket({
    eventId,
    interactiveSync,
    articleInlineEnabled,
    consultationMode,
    exposablePollIds,
    previewMode: false,
  });

  const applyParticipationAxes = useCallback((axesLike) => {
    const axes = normalizeLiveAxes(axesLike);
    if (axes.liveState) setLiveState(axes.liveState);
    if (axes.voteState) setVoteState(axes.voteState);
    if (axes.displayState) setDisplayState(axes.displayState);
    if (axes.isLocked != null) setIsLocked(Boolean(axes.isLocked));
    if (axes.activePollId !== undefined && axesLike?.activePollId != null) {
      setActivePollId(axes.activePollId);
    } else if (
      axesLike &&
      typeof axesLike === "object" &&
      "activePollId" in /** @type {object} */ (axesLike) &&
      (/** @type {Record<string, unknown>} */ (axesLike).activePollId == null ||
        /** @type {Record<string, unknown>} */ (axesLike).activePollId === "")
    ) {
      setActivePollId(null);
    }
    const p =
      axesLike && typeof axesLike === "object"
        ? /** @type {Record<string, unknown>} */ (axesLike)
        : {};
    if (p.consultationMode != null) {
      const mode = String(p.consultationMode).trim().toLowerCase();
      setConsultationMode(mode || null);
    }
    if (typeof p.selfServiceOpen === "boolean") {
      setSelfServiceOpen(p.selfServiceOpen);
    }
    if (typeof p.interactiveSync === "boolean") {
      setInteractiveSync(p.interactiveSync);
    }
    if (typeof p.hasStoredQuestions === "boolean") {
      setHasStoredQuestions(p.hasStoredQuestions);
    }
    if (typeof p.articleInlineEnabled === "boolean") {
      setArticleInlineEnabled(p.articleInlineEnabled);
    }
    if (typeof p.eventId === "string" && p.eventId.trim()) {
      setEventId(p.eventId.trim());
    }
  }, []);

  const resyncPublicArticle = useCallback(async () => {
    const s = slugRef.current;
    const mid = messageIdRef.current;
    if (!s || !mid) return;
    try {
      const res = await adminFetch(
        `${apiBaseBrowser()}/events/slug/${encodeURIComponent(s)}/landing/journal/${encodeURIComponent(mid)}`,
        { cache: "no-store" },
      );
      const body = await res.json().catch(() => ({}));
      if (res.status === 401 && body?.code === "INVITE_REQUIRED") {
        onResyncRef.current?.({
          inaccessible: true,
          code: "INVITE_REQUIRED",
          error: "Code d’accès requis.",
          article: null,
          participation: null,
        });
        if (typeof window !== "undefined") {
          window.location.replace(
            body.invitePath || `/invite/${encodeURIComponent(s)}`,
          );
        }
        return;
      }
      if (
        res.status === 404 &&
        (body?.code === "MINISITE_JOURNAL_DISABLED" ||
          body?.code === "JOURNAL_ENTRY_NOT_FOUND" ||
          body?.code === "ARTICLE_NOT_FOUND")
      ) {
        onResyncRef.current?.({
          inaccessible: true,
          code: String(body.code),
          error:
            typeof body?.error === "string"
              ? body.error
              : "Article inaccessible.",
          article: null,
          participation: null,
        });
        return;
      }
      if (!res.ok || body?.kind !== "article" || !body.article) {
        onResyncRef.current?.({
          inaccessible: true,
          code: typeof body?.code === "string" ? body.code : "ARTICLE_UNAVAILABLE",
          error:
            typeof body?.error === "string"
              ? body.error
              : "Article inaccessible.",
          article: null,
          participation: null,
        });
        return;
      }
      const nextParticipation =
        body.participation && typeof body.participation === "object"
          ? body.participation
          : null;
      if (nextParticipation) {
        applyParticipationAxes(nextParticipation);
      }
      onResyncRef.current?.({
        inaccessible: false,
        article: body.article,
        participation: nextParticipation,
        articleResults:
          body.articleResults && typeof body.articleResults === "object"
            ? body.articleResults
            : null,
        error: null,
        code: null,
      });
    } catch {
      // Resync best-effort : ne pas casser la page sur erreur réseau ponctuelle.
    }
  }, [applyParticipationAxes]);

  const scheduleResync = useCallback(() => {
    if (!shouldArticleResyncPublicBodyOnLiveEvent()) return;
    if (resyncTimerRef.current) clearTimeout(resyncTimerRef.current);
    resyncTimerRef.current = setTimeout(() => {
      resyncTimerRef.current = null;
      void resyncPublicArticle();
    }, ARTICLE_LIVE_RESYNC_DEBOUNCE_MS);
  }, [resyncPublicArticle]);

  const syncPollRooms = useCallback((socket, pollIds) => {
    if (!socket) return;
    const next = new Set(resolveArticleSocketPollIds({ exposablePollIds: pollIds }));
    const prev = joinedPollIdsRef.current;
    for (const id of prev) {
      if (!next.has(id)) {
        socket.emit("leave_poll", id);
      }
    }
    for (const id of next) {
      if (!prev.has(id)) {
        socket.emit("join_poll", id);
      }
    }
    joinedPollIdsRef.current = next;
  }, []);

  /** Socket mutualisé — un seul io() pour la page article interactive. */
  useEffect(() => {
    if (!enableSocket || !eventId) {
      setSocketOnline(null);
      return undefined;
    }

    const socket = io(SOCKET_URL, {
      transports: ["websocket", "polling"],
    });
    socketRef.current = socket;

    function onConnect() {
      setSocketOnline((prev) =>
        resolveJoinSocketOnlineTransition(prev, "connect"),
      );
      if (articleHadSocketRef.current) {
        setParticipationRecheckRevision((n) => n + 1);
      }
      articleHadSocketRef.current = true;
      socket.emit("join_event", eventId);
      syncPollRooms(socket, exposablePollIdsRef.current);
      setLiveSyncRevision((n) => n + 1);
      scheduleResync();
    }

    function onDisconnect() {
      setSocketOnline((prev) =>
        resolveJoinSocketOnlineTransition(prev, "disconnect"),
      );
    }

    function onConnectError() {
      setSocketOnline((prev) =>
        resolveJoinSocketOnlineTransition(prev, "connect_error"),
      );
    }

    /** @param {any} payload */
    function onEventLive(payload) {
      if (
        payload?.eventId != null &&
        String(payload.eventId) !== String(eventId)
      ) {
        return;
      }
      if (shouldJoinApplySocketLiveAxesImmediately()) {
        applyParticipationAxes(payload);
        if (payload?.poll && typeof payload.poll === "object") {
          const pollNorm = normalizePollJson(payload.poll);
          const pollId =
            typeof pollNorm?.id === "string" ? pollNorm.id : null;
          if (
            shouldArticleApplyPollSnapshot({
              pollId,
              exposablePollIds: exposablePollIdsRef.current,
            })
          ) {
            setParentPollSnapshot(pollNorm);
            setParentPollRevision((n) => n + 1);
          }
        }
      }
      if (readParticipationResetPollId(payload)) {
        setParticipationRecheckRevision((n) => n + 1);
      }
      setLiveSyncRevision((n) => n + 1);
      scheduleResync();
    }

    /** @param {any} payload */
    function onPollUpdated(payload) {
      if (!payload || typeof payload !== "object" || !payload.id) return;
      if (readParticipationResetPollId(payload)) {
        setParticipationRecheckRevision((n) => n + 1);
      }
      const pollId = String(payload.id);
      if (
        !shouldArticleApplyPollSnapshot({
          pollId,
          exposablePollIds: exposablePollIdsRef.current,
        })
      ) {
        return;
      }
      const pollNorm = normalizePollJson(payload);
      setParentPollSnapshot(pollNorm);
      setParentPollRevision((n) => n + 1);
      const axes = normalizeLiveAxes(pollNorm);
      if (axes.liveState) setLiveState(axes.liveState);
      if (axes.voteState) setVoteState(axes.voteState);
      if (axes.displayState) setDisplayState(axes.displayState);
      if (typeof payload?.selfServiceOpen === "boolean") {
        setSelfServiceOpen(payload.selfServiceOpen);
      }
      if (payload?.consultationMode != null) {
        setConsultationMode(
          String(payload.consultationMode).trim().toLowerCase() || null,
        );
      }
    }

    socket.on("connect", onConnect);
    socket.on("disconnect", onDisconnect);
    socket.on("connect_error", onConnectError);
    if (socket.connected) onConnect();
    else {
      setSocketOnline((prev) =>
        resolveJoinSocketOnlineTransition(prev, "socket_created"),
      );
    }
    socket.on("event_live_updated", onEventLive);
    socket.on("poll_updated", onPollUpdated);

    return () => {
      if (resyncTimerRef.current) {
        clearTimeout(resyncTimerRef.current);
        resyncTimerRef.current = null;
      }
      for (const id of joinedPollIdsRef.current) {
        socket.emit("leave_poll", id);
      }
      joinedPollIdsRef.current = new Set();
      socket.emit("leave_event", eventId);
      socket.off("connect", onConnect);
      socket.off("disconnect", onDisconnect);
      socket.off("connect_error", onConnectError);
      socket.off("event_live_updated", onEventLive);
      socket.off("poll_updated", onPollUpdated);
      socket.disconnect();
      socketRef.current = null;
      setSocketOnline(null);
    };
  }, [
    enableSocket,
    eventId,
    applyParticipationAxes,
    scheduleResync,
    syncPollRooms,
  ]);

  /** Met à jour les rooms poll quand le set exposable change (après resync). */
  useEffect(() => {
    const socket = socketRef.current;
    if (!socket?.connected) return;
    syncPollRooms(socket, exposablePollIds);
  }, [exposablePollIds, syncPollRooms]);

  /**
   * Lot 4 — Live animé : pas de Socket article.
   * Poll HTTP léger pour détecter un basculement vers Libre-service.
   */
  useEffect(() => {
    if (enableSocket) return undefined;
    if (!hasStoredQuestions) return undefined;
    if (!messageIdRef.current || !slugRef.current) return undefined;
    const tick = () => {
      void resyncPublicArticle();
    };
    const onVis = () => {
      if (typeof document !== "undefined" && document.visibilityState === "visible") {
        tick();
      }
    };
    const intervalId = setInterval(tick, ARTICLE_LIVE_MODE_POLL_MS);
    if (typeof document !== "undefined") {
      document.addEventListener("visibilitychange", onVis);
    }
    return () => {
      clearInterval(intervalId);
      if (typeof document !== "undefined") {
        document.removeEventListener("visibilitychange", onVis);
      }
    };
  }, [enableSocket, hasStoredQuestions, resyncPublicArticle]);

  const showJoinLiveCta = shouldShowArticleJoinLiveCta({
    articleInlineEnabled,
    consultationMode,
    hasStoredQuestions,
    liveState,
    isLocked,
  });

  const value = useMemo(
    () => ({
      slug: String(slug || ""),
      eventId,
      voteState,
      displayState,
      liveState,
      isLocked,
      consultationMode,
      selfServiceOpen,
      activePollId,
      primaryColor:
        typeof primaryColor === "string" && primaryColor.trim()
          ? primaryColor.trim()
          : null,
      parentSocketOnline: enableSocket ? socketOnline : null,
      parentLiveRevision: liveSyncRevision,
      parentParticipationRecheckRevision: participationRecheckRevision,
      parentPollSnapshot,
      parentPollRevision,
      interactiveSync,
      hasStoredQuestions,
      articleInlineEnabled,
      showJoinLiveCta,
    }),
    [
      slug,
      eventId,
      voteState,
      displayState,
      liveState,
      isLocked,
      consultationMode,
      selfServiceOpen,
      activePollId,
      primaryColor,
      enableSocket,
      socketOnline,
      liveSyncRevision,
      participationRecheckRevision,
      parentPollSnapshot,
      parentPollRevision,
      interactiveSync,
      hasStoredQuestions,
      articleInlineEnabled,
      showJoinLiveCta,
    ],
  );

  return (
    <ArticleParticipationContext.Provider value={value}>
      {children}
    </ArticleParticipationContext.Provider>
  );
}

export function useArticleParticipation() {
  return useContext(ArticleParticipationContext);
}
