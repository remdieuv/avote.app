"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { io } from "socket.io-client";
import {
  buildJoinRoomShellStyle,
  createJoinRoomPalette,
  joinRoomAccent,
  joinRoomOverlayAlpha,
  resolveJoinRoomIsDark,
} from "@/lib/joinRoomVisual";
import { resolveApiAssetUrlNullable } from "@/lib/assetUrl";
import { API_URL, SOCKET_URL } from "@/lib/config";
import {
  LIVE_UX_BODY_JOIN_PAUSED,
  LIVE_UX_BODY_JOIN_WAITING,
  LIVE_UX_STATE,
  getLiveStatePresentation,
  getLiveStateTone,
} from "@/lib/liveStateUx";
import {
  normalizeLiveAxes,
  normalizePollJson,
} from "@/lib/normalizeLivePayload";
import {
  getParticipantFullLabel,
  getParticipantOfflineLabel,
  resolveJoinContestStatusPollIds,
  resolveJoinFinishedCardContent,
  resolveJoinHasParticipatedFromLocalMarkers,
  resolveJoinHistoriqueQuestions,
  resolveJoinSocketOnlineTransition,
  resolveJoinPollRoomAfterEventLive,
  shouldEmbedPollSurfaceInRoom,
  shouldJoinApplyEventLivePollSnapshot,
  shouldJoinApplySocketLiveAxesImmediately,
  shouldJoinSocketJoinActivePoll,
  shouldShowJoinOfflineBanner,
  shouldShowParticipantFullUi,
} from "@/lib/participantLiveFlow";
import {
  buildJoinPollCardSurfaces,
  getLiveStateVisualTokens,
} from "@/lib/liveStateVisual";
import { ExperienceHeader } from "@/components/navigation/ExperienceHeader";
import { PollExperience } from "@/components/PollExperience";
import { PublicTestWaitingPanel } from "@/components/PublicTestWaitingPanel";
import { SelfServiceJoinCatalog } from "@/components/SelfServiceJoinCatalog";
import { AdvancedQuizParticipantPlay } from "@/components/AdvancedQuizParticipantPlay";
import {
  leadDraftStorageKey,
  leadSubmittedStorageKey,
  shouldShowJoinHistoriqueResultsLink,
} from "@/lib/leadContestLiveFlow";
import {
  clearParticipantRepetitionMarkers,
  collectStartRealPollIds,
  readStoredEventMode,
  shouldClearParticipantMarkersAfterEventMode,
  shouldClearParticipantMarkersOnStartReal,
  didTestPollParticipationWipe,
  shouldReconcileLocalMarkersWithServer,
  votedPollLocalStorageKey,
  writeStoredEventMode,
} from "@/lib/startRealResetClient";
import { getOrCreateVoterSessionId } from "@/lib/votes/voter-session";
import {
  chunkJoinParticipationPollIds,
  createJoinMetaReconcileController,
  joinCatalogPollIds,
  planJoinParticipationChecks,
  readJoinParticipationBatch,
  shouldApplyJoinMetaResponse,
  shouldApplyJoinParticipationResponse,
  shouldJoinFetchMetaOnLiveEvent,
  shouldJoinFetchMetaOnSocketConnect,
  shouldKeepJoinLiveAxesFromSocket,
} from "@/lib/joinParticipantSync";
import {
  isSelfServiceMode,
  normalizeConsultationModeUi,
} from "@/lib/consultationMode";
import {
  PUBLIC_TEST_PARTICIPATION_LOCKED_CODE,
  exchangeRehearsalAccess,
  isPublicTestLockedHttpResponse,
  participantFetchInit,
  resolveRehearsalTokenForSlug,
} from "@/lib/publicTestParticipation";

/**
 * @param {{ accent: string; pulseAllowed: boolean }} props
 */
function AttenteAnimee({ accent, pulseAllowed }) {
  const barGrad = `linear-gradient(90deg, transparent, color-mix(in srgb, ${accent} 80%, white), transparent)`;
  const track = `color-mix(in srgb, ${accent} 14%, rgba(148, 163, 184, 0.22))`;
  const dotColor = `color-mix(in srgb, ${accent} 38%, #94a3b8)`;
  return (
    <>
      <style>{`
        @keyframes join-hub-bar {
          0% { transform: translateX(-100%); }
          100% { transform: translateX(100%); }
        }
        @keyframes join-hub-dot {
          0%, 80%, 100% { opacity: 0.2; transform: translateY(0); }
          40% { opacity: 1; transform: translateY(-2px); }
        }
      `}</style>
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: "1.25rem",
          width: "100%",
        }}
      >
        <div
          aria-hidden
          style={{
            width: "min(12rem, 70vw)",
            height: "4px",
            borderRadius: "999px",
            background: track,
            overflow: "hidden",
          }}
        >
          <div
            style={{
              width: "40%",
              height: "100%",
              borderRadius: "999px",
              background: barGrad,
              animation: pulseAllowed
                ? "join-hub-bar 1.85s ease-in-out infinite"
                : "none",
              opacity: pulseAllowed ? 1 : 0.45,
            }}
          />
        </div>
        <div
          style={{
            display: "flex",
            gap: "0.35rem",
            fontSize: "2rem",
            fontWeight: 800,
            color: dotColor,
            letterSpacing: "0.02em",
          }}
        >
          {[0, 1, 2].map((i) => (
            <span
              key={i}
              style={{
                animation: pulseAllowed
                  ? "join-hub-dot 1.25s ease-in-out infinite"
                  : "none",
                animationDelay: pulseAllowed ? `${i * 0.18}s` : undefined,
                opacity: pulseAllowed ? undefined : 0.35,
              }}
            >
              ·
            </span>
          ))}
        </div>
      </div>
    </>
  );
}

/**
 * Salle live permanente `/join/[slug]` — le contenu évolue (WAITING→…→FINISHED)
 * sans navigation automatique vers `/p`.
 * @param {{ slug: string }} props
 */
export function JoinLiveHub({ slug }) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [eventId, setEventId] = useState(null);
  const [eventTitle, setEventTitle] = useState(null);
  /** @type {string | null} */
  const [liveState, setLiveState] = useState(null);
  /** @type {string | null} */
  const [voteState, setVoteState] = useState(null);
  /** @type {string | null} */
  const [displayState, setDisplayState] = useState(null);
  /** @type {string | null} */
  const [autoRevealShowResultsAt, setAutoRevealShowResultsAt] =
    useState(null);
  /** @type {Record<string, unknown> | null} */
  const [questionTimer, setQuestionTimer] = useState(null);
  /** @type {string | null} */
  const [activePollId, setActivePollId] = useState(null);
  /** ACTIVE | CLOSED | DRAFT | … — pour resolveLiveUxState (copie jamais lancée ≠ CLOSED UX). */
  /** @type {string | null} */
  const [activePollStatus, setActivePollStatus] = useState(null);
  /** @type {{ current: number; total: number } | null} */
  const [pollsProgress, setPollsProgress] = useState(null);
  /** @type {{ id: string; label: string }[]} */
  const [pastPolls, setPastPolls] = useState([]);
  /** @type {Record<string, boolean>} */
  const [contestWinByPollId, setContestWinByPollId] = useState({});
  const [isLocked, setIsLocked] = useState(false);
  /** false = MODE TEST (répétition) ; true = RÉEL — conception §5.2 */
  const [isLiveConsumed, setIsLiveConsumed] = useState(
    /** @type {boolean | null} */ (null),
  );
  /** PUBLIC + TEST sans jeton répétition : écran d’attente visiteurs. */
  const [participationLocked, setParticipationLocked] = useState(false);
  const [waitingStartsAt, setWaitingStartsAt] = useState(
    /** @type {string | null} */ (null),
  );
  const [waitingMessage, setWaitingMessage] = useState(
    /** @type {string | null} */ (null),
  );
  /** null = pas encore de socket ; true/false = statut connexion */
  const [socketOnline, setSocketOnline] = useState(/** @type {boolean | null} */ (null));
  /** Bump pour sync PollExperience embedded (un seul socket Join). */
  const [liveSyncRevision, setLiveSyncRevision] = useState(0);
  /** Remount Poll après clear localStorage TEST→RÉEL. */
  const [storageResetRevision, setStorageResetRevision] = useState(0);
  const prevIsLiveConsumedRef = useRef(/** @type {boolean | null} */ (null));
  const pendingLegacyMarkerReconcileRef = useRef(false);
  const pollVotersSnapshotRef = useRef(
    /** @type {{ pollId: string; votersCount: number } | null} */ (null),
  );
  const catalogParticipationSnapshotRef = useRef(/** @type {Map<string, number>} */ (new Map()));
  const joinHadSocketRef = useRef(false);
  const [participationRecheckRevision, setParticipationRecheckRevision] =
    useState(0);
  const pastPollIdsRef = useRef(/** @type {string[]} */ ([]));
  /** Snapshot `poll_updated` relayé (peers) — même io Join, pas de 2ᵉ socket. */
  const [embeddedPollSnapshot, setEmbeddedPollSnapshot] = useState(
    /** @type {object | null} */ (null),
  );
  const [embeddedPollRevision, setEmbeddedPollRevision] = useState(0);
  const socketRef = useRef(/** @type {import("socket.io-client").Socket | null} */ (null));
  const activePollIdRef = useRef(/** @type {string | null} */ (null));
  const joinedPollIdRef = useRef(/** @type {string | null} */ (null));
  const selectedSelfServicePollIdRef = useRef(/** @type {string | null} */ (null));
  const consultationModeRef = useRef(/** @type {string} */ ("live"));
  /** Personnalisation salle (/admin/.../customization) */
  const [roomDescription, setRoomDescription] = useState(null);
  const [logoUrl, setLogoUrl] = useState(null);
  const [backgroundUrl, setBackgroundUrl] = useState(null);
  const [primaryColor, setPrimaryColor] = useState(null);
  const [themeMode, setThemeMode] = useState(null);
  const [backgroundOverlayStrength, setBackgroundOverlayStrength] =
    useState(null);
  /** Fond uni /join si pas d’image (#RRGGBB ou null côté API). */
  const [roomBackgroundColor, setRoomBackgroundColor] = useState(null);
  const [infoSectionTitle, setInfoSectionTitle] = useState(null);
  const [infoSectionText, setInfoSectionText] = useState(null);
  const [infoPrimaryCtaLabel, setInfoPrimaryCtaLabel] = useState(null);
  const [infoPrimaryCtaUrl, setInfoPrimaryCtaUrl] = useState(null);
  const [infoSecondaryCtaLabel, setInfoSecondaryCtaLabel] = useState(null);
  const [infoSecondaryCtaUrl, setInfoSecondaryCtaUrl] = useState(null);
  const [infoShowOnFinished, setInfoShowOnFinished] = useState(true);
  /** Landing `/e/[slug]` activée (lien discret vers vitrine). */
  const [landingEnabled, setLandingEnabled] = useState(false);
  /** live | self_service */
  const [consultationMode, setConsultationMode] = useState("live");
  consultationModeRef.current = consultationMode;
  const [selfServiceOpen, setSelfServiceOpen] = useState(false);
  /** @type {Array<{ id: string; label: string; type?: string; open?: boolean; votable?: boolean }>} */
  const [catalogPolls, setCatalogPolls] = useState([]);
  const [catalogQuizzes, setCatalogQuizzes] = useState([]);
  /** Question choisie dans le catalogue libre-service (null = vue catalogue). */
  const [selectedSelfServicePollId, setSelectedSelfServicePollId] =
    useState(/** @type {string | null} */ (null));
  const [selectedSelfServiceQuizId, setSelectedSelfServiceQuizId] =
    useState(/** @type {string | null} */ (null));
  const [votedPollIdsTick, setVotedPollIdsTick] = useState(0);
  const [prefersDark, setPrefersDark] = useState(true);
  /**
   * Surcharge visuelle depuis la page admin (iframe + postMessage), non persistée.
   * @type {null | {
   *   description: string | null;
   *   logoUrl: string | null;
   *   backgroundUrl: string | null;
   *   primaryColor: string | null;
   *   themeMode: string | null;
   *   backgroundOverlayStrength: string | null;
   *   roomBackgroundColor: string | null;
 *   infoSectionTitle: string | null;
 *   infoSectionText: string | null;
 *   infoPrimaryCtaLabel: string | null;
 *   infoPrimaryCtaUrl: string | null;
 *   infoSecondaryCtaLabel: string | null;
 *   infoSecondaryCtaUrl: string | null;
 *   infoShowOnFinished: boolean;
   * }}
   */
  const [previewCustomization, setPreviewCustomization] = useState(null);
  const metaFetchGenerationRef = useRef(0);
  const liveTouchedAtRef = useRef(0);
  const metaReconcileRef = useRef(
    /** @type {ReturnType<typeof createJoinMetaReconcileController> | null} */ (
      null
    ),
  );
  const participationSessionRef = useRef("");
  const participationCheckedRef = useRef(/** @type {Set<string>} */ (new Set()));
  const participationFailedRef = useRef(/** @type {Set<string>} */ (new Set()));
  const participationInvalidatedRef = useRef(false);
  const participationFetchGenerationRef = useRef(0);
  const catalogPollIdsRef = useRef(/** @type {string[]} */ ([]));
  const [participationEpoch, setParticipationEpoch] = useState(0);

  const fetchMeta = useCallback(async () => {
    const generation = ++metaFetchGenerationRef.current;
    const fetchStartedAt = Date.now();
    const reh =
      typeof window !== "undefined"
        ? resolveRehearsalTokenForSlug(slug, window.location.search)
        : null;
    const sessionId = getOrCreateVoterSessionId();
    const slugQuery = sessionId
      ? `?voterSessionId=${encodeURIComponent(sessionId)}`
      : "";
    const res = await fetch(
      `${API_URL}/events/slug/${encodeURIComponent(slug)}${slugQuery}`,
      participantFetchInit(reh, { cache: "no-store" }),
    );
    if (
      !shouldApplyJoinMetaResponse({
        generation,
        currentGeneration: metaFetchGenerationRef.current,
      })
    ) {
      return;
    }
    const keepSocketAxes = shouldKeepJoinLiveAxesFromSocket({
      fetchStartedAt,
      liveTouchedAt: liveTouchedAtRef.current,
    });
    if (res.status === 404) {
      setError("Événement introuvable.");
      setEventId(null);
      setParticipationLocked(false);
      setWaitingStartsAt(null);
      setWaitingMessage(null);
      setEventTitle(null);
      setLiveState(null);
      setVoteState(null);
      setDisplayState(null);
      setAutoRevealShowResultsAt(null);
      setQuestionTimer(null);
      setActivePollId(null);
      setActivePollStatus(null);
      setPollsProgress(null);
      setPastPolls([]);
      setRoomDescription(null);
      setLogoUrl(null);
      setBackgroundUrl(null);
      setPrimaryColor(null);
      setThemeMode(null);
      setBackgroundOverlayStrength(null);
      setRoomBackgroundColor(null);
      setInfoSectionTitle(null);
      setInfoSectionText(null);
      setInfoPrimaryCtaLabel(null);
      setInfoPrimaryCtaUrl(null);
      setInfoSecondaryCtaLabel(null);
      setInfoSecondaryCtaUrl(null);
      setInfoShowOnFinished(true);
      setLandingEnabled(false);
      setIsLocked(false);
      setConsultationMode("live");
      setSelfServiceOpen(false);
      setCatalogPolls([]);
      setSelectedSelfServicePollId(null);
      setPreviewCustomization(null);
      return;
    }
    if (res.status === 403) {
      const lockedBody = await res.json().catch(() => ({}));
      if (
        isPublicTestLockedHttpResponse(res.status, lockedBody) ||
        lockedBody?.code === PUBLIC_TEST_PARTICIPATION_LOCKED_CODE ||
        lockedBody?.participationLocked === true
      ) {
        setError(null);
        setParticipationLocked(true);
        setWaitingStartsAt(
          typeof lockedBody.startsAt === "string" && lockedBody.startsAt.trim()
            ? lockedBody.startsAt.trim()
            : null,
        );
        setWaitingMessage(
          typeof lockedBody.message === "string" && lockedBody.message.trim()
            ? lockedBody.message.trim()
            : typeof lockedBody.error === "string" && lockedBody.error.trim()
              ? lockedBody.error.trim()
              : null,
        );
        if (typeof lockedBody.id === "string") setEventId(lockedBody.id);
        if (typeof lockedBody.title === "string" && lockedBody.title.trim()) {
          setEventTitle(lockedBody.title.trim());
        }
        return;
      }
      setError(`Erreur ${res.status}`);
      return;
    }
    if (!res.ok) {
      setError(`Erreur ${res.status}`);
      return;
    }
    const data = await res.json();
    if (
      !shouldApplyJoinMetaResponse({
        generation,
        currentGeneration: metaFetchGenerationRef.current,
      })
    ) {
      return;
    }
    const axes = normalizeLiveAxes(data);
    setError(null);
    const locked = data.participationLocked === true;
    setParticipationLocked(locked);
    setWaitingStartsAt(
      typeof data.startsAt === "string" && data.startsAt.trim()
        ? data.startsAt.trim()
        : null,
    );
    setWaitingMessage(
      typeof data.message === "string" && data.message.trim()
        ? data.message.trim()
        : null,
    );
    if (!keepSocketAxes) {
      setIsLocked(
        axes.isLocked != null ? Boolean(axes.isLocked) : Boolean(data.isLocked),
      );
      const nextLiveConsumed =
        typeof data.isLiveConsumed === "boolean"
          ? data.isLiveConsumed
          : typeof axes.isLiveConsumed === "boolean"
            ? axes.isLiveConsumed
            : null;
      if (typeof nextLiveConsumed === "boolean") {
        const eventKey =
          typeof data.id === "string" && data.id.trim() ? data.id.trim() : "";
        const storedMode =
          typeof window !== "undefined"
            ? readStoredEventMode(eventKey, window.localStorage)
            : null;
        if (
          shouldClearParticipantMarkersAfterEventMode({
            wasTestMode: prevIsLiveConsumedRef.current === false,
            storedMode,
            isLiveConsumedNow: nextLiveConsumed,
          })
        ) {
          const pollIds = collectStartRealPollIds({
            catalogPolls: Array.isArray(data.catalogPolls)
              ? data.catalogPolls
              : catalogPolls,
            pastPolls: Array.isArray(data.pastPolls) ? data.pastPolls : pastPolls,
            extraIds: [
              activePollIdRef.current,
              data.activePollId,
              ...catalogPollIdsRef.current,
            ],
          });
          clearParticipantRepetitionMarkers({
            pollIds,
            voterSessionId: getOrCreateVoterSessionId(),
            localStorage:
              typeof window !== "undefined" ? window.localStorage : null,
            sessionStorage:
              typeof window !== "undefined" ? window.sessionStorage : null,
            leadDraftKeyFn: leadDraftStorageKey,
            leadSubmittedKeyFn: leadSubmittedStorageKey,
          });
          participationCheckedRef.current = new Set();
          participationFailedRef.current = new Set();
          participationInvalidatedRef.current = true;
          setParticipationEpoch((n) => n + 1);
          setStorageResetRevision((n) => n + 1);
        }
        prevIsLiveConsumedRef.current = nextLiveConsumed;
        setIsLiveConsumed(nextLiveConsumed);
        if (
          shouldReconcileLocalMarkersWithServer({
            isLiveConsumedNow: nextLiveConsumed,
            storedMode,
          }) &&
          nextLiveConsumed === true
        ) {
          pendingLegacyMarkerReconcileRef.current = true;
          participationInvalidatedRef.current = true;
          setParticipationEpoch((n) => n + 1);
        } else if (typeof window !== "undefined" && eventKey) {
          writeStoredEventMode(eventKey, nextLiveConsumed, window.localStorage);
        }
      }
    }
    setEventId(data.id ?? null);
    setEventTitle(
      typeof data.title === "string" && data.title.trim()
        ? data.title.trim()
        : null,
    );
    if (!keepSocketAxes) {
      setLiveState(axes.liveState);
      setVoteState(axes.voteState);
      setDisplayState(axes.displayState);
      const nextMode = normalizeConsultationModeUi(data.consultationMode);
      setConsultationMode(nextMode);
      if (nextMode !== "self_service") {
        setSelectedSelfServicePollId(null);
        selectedSelfServicePollIdRef.current = null;
        setSelectedSelfServiceQuizId(null);
      }
      setSelfServiceOpen(Boolean(data.selfServiceOpen));
    }
    if (Array.isArray(data.catalogPolls)) {
      setCatalogPolls(
        data.catalogPolls
          .filter((x) => x && typeof x.id === "string" && x.id.trim())
          .map((x) => ({
            id: x.id.trim(),
            label:
              typeof x.label === "string" && x.label.trim()
                ? x.label.trim()
                : "Question",
            type: typeof x.type === "string" ? x.type : undefined,
            open: Boolean(x.open),
            votable: Boolean(x.votable),
            order: Number.isFinite(Number(x.order)) ? Number(x.order) : 0,
            participationCount: Math.max(0, Number(x.participationCount) || 0),
          })),
      );
    } else {
      setCatalogPolls([]);
    }
    if (Array.isArray(data.catalogQuizzes)) {
      setCatalogQuizzes(
        data.catalogQuizzes
          .filter((x) => x && typeof x.id === "string" && x.id.trim())
          .map((x) => ({
            id: x.id.trim(),
            title:
              typeof x.title === "string" && x.title.trim()
                ? x.title.trim()
                : "Quiz",
            questionCount: Number(x.questionCount) || 0,
            playModeLabel:
              typeof x.playModeLabel === "string" ? x.playModeLabel : "",
            participationOpen: Boolean(x.participationOpen),
            catalogStatus:
              typeof x.catalogStatus === "string" ? x.catalogStatus : "",
            participationMessage:
              typeof x.participationMessage === "string"
                ? x.participationMessage
                : "",
            attemptsMax: Number(x.attemptsMax) || 1,
            attemptsUsed: Number(x.attemptsUsed) || 0,
            canStart: Boolean(x.canStart),
            canResume: Boolean(x.canResume),
            canConsultResult: Boolean(x.canConsultResult),
            lastScore: typeof x.lastScore === "number" ? x.lastScore : null,
            maxPoints: typeof x.maxPoints === "number" ? x.maxPoints : null,
            status: typeof x.status === "string" ? x.status : "",
            order: Number.isFinite(Number(x.order ?? x.playlistOrder))
              ? Number(x.order ?? x.playlistOrder)
              : 0,
            playlistOrder: Number.isFinite(Number(x.playlistOrder ?? x.order))
              ? Number(x.playlistOrder ?? x.order)
              : 0,
          })),
      );
    } else {
      setCatalogQuizzes([]);
    }
    if (!keepSocketAxes) {
      setAutoRevealShowResultsAt(
        typeof data.autoRevealShowResultsAt === "string"
          ? data.autoRevealShowResultsAt
          : null,
      );
      setQuestionTimer(
        data.questionTimer &&
          typeof data.questionTimer === "object" &&
          data.questionTimer !== null
          ? data.questionTimer
          : null,
      );
      setActivePollId(
        typeof data.activePollId === "string" && data.activePollId.trim()
          ? data.activePollId.trim()
          : null,
      );
      const aps = data.activePollStatus;
      setActivePollStatus(
        typeof aps === "string" && aps.trim()
          ? String(aps).trim().toUpperCase()
          : null,
      );
    }
    const pp = data.pollsProgress;
    if (
      pp &&
      typeof pp.current === "number" &&
      typeof pp.total === "number" &&
      pp.total > 0 &&
      pp.current >= 1
    ) {
      setPollsProgress({ current: pp.current, total: pp.total });
    } else {
      setPollsProgress(null);
    }
    if (Array.isArray(data.pastPolls)) {
      const nextPast = data.pastPolls
        .filter(
          (x) =>
            x &&
            typeof x.id === "string" &&
            x.id.trim() &&
            typeof x.label === "string" &&
            x.label.trim(),
        )
        .map((x) => {
          /** @type {{ id: string; label: string; type?: string; leadEnabled?: boolean }} */
          const row = { id: x.id.trim(), label: x.label.trim() };
          if (typeof x.type === "string" && x.type.trim()) {
            row.type = x.type.trim();
          }
          if (typeof x.leadEnabled === "boolean") {
            row.leadEnabled = x.leadEnabled;
          }
          return row;
        });
      pastPollIdsRef.current = nextPast.map((p) => p.id);
      setPastPolls(nextPast);
    } else {
      pastPollIdsRef.current = [];
      setPastPolls([]);
    }

    const rd = data.description;
    setRoomDescription(
      typeof rd === "string" && rd.trim() ? rd.trim() : null,
    );
    const lu = data.logoUrl;
    setLogoUrl(
      typeof lu === "string" && lu.trim()
        ? resolveApiAssetUrlNullable(lu.trim())
        : null,
    );
    const bu = data.backgroundUrl;
    setBackgroundUrl(
      typeof bu === "string" && bu.trim()
        ? resolveApiAssetUrlNullable(bu.trim())
        : null,
    );
    const pc = data.primaryColor;
    setPrimaryColor(
      typeof pc === "string" && /^#[0-9A-Fa-f]{6}$/.test(pc.trim())
        ? pc.trim()
        : null,
    );
    const tm = data.themeMode;
    setThemeMode(typeof tm === "string" && tm.trim() ? tm.trim() : null);
    const os = data.backgroundOverlayStrength;
    setBackgroundOverlayStrength(
      typeof os === "string" && os.trim() ? os.trim() : null,
    );
    const rbc = data.roomBackgroundColor;
    setRoomBackgroundColor(
      typeof rbc === "string" && /^#[0-9A-Fa-f]{6}$/.test(rbc.trim())
        ? rbc.trim()
        : null,
    );
    const ist = data.infoSectionTitle;
    const isx = data.infoSectionText;
    const ipcl = data.infoPrimaryCtaLabel;
    const ipcu = data.infoPrimaryCtaUrl;
    const iscl = data.infoSecondaryCtaLabel;
    const iscu = data.infoSecondaryCtaUrl;
    const isof = data.infoShowOnFinished;
    setInfoSectionTitle(
      typeof ist === "string" && ist.trim() ? ist.trim() : null,
    );
    setInfoSectionText(typeof isx === "string" && isx.trim() ? isx.trim() : null);
    setInfoPrimaryCtaLabel(
      typeof ipcl === "string" && ipcl.trim() ? ipcl.trim() : null,
    );
    setInfoPrimaryCtaUrl(
      typeof ipcu === "string" && /^https?:\/\/\S+$/i.test(ipcu.trim())
        ? ipcu.trim()
        : null,
    );
    setInfoSecondaryCtaLabel(
      typeof iscl === "string" && iscl.trim() ? iscl.trim() : null,
    );
    setInfoSecondaryCtaUrl(
      typeof iscu === "string" && /^https?:\/\/\S+$/i.test(iscu.trim())
        ? iscu.trim()
        : null,
    );
    setInfoShowOnFinished(typeof isof === "boolean" ? isof : true);
    setLandingEnabled(Boolean(data.landingEnabled));
    if (participationFailedRef.current.size > 0) {
      setParticipationEpoch((n) => n + 1);
    }
  }, [slug]);
  const fetchMetaRef = useRef(fetchMeta);
  fetchMetaRef.current = fetchMeta;
  if (!metaReconcileRef.current) {
    metaReconcileRef.current = createJoinMetaReconcileController(() =>
      fetchMetaRef.current(),
    );
  }

  useEffect(() => {
    if (typeof window === "undefined") return undefined;
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const fn = () => setPrefersDark(mq.matches);
    fn();
    mq.addEventListener("change", fn);
    return () => mq.removeEventListener("change", fn);
  }, []);

  /** Brouillon personnalisation (aperçu admin uniquement, même origine + parent). */
  useEffect(() => {
    if (typeof window === "undefined") return undefined;

    function onMessage(ev) {
      if (ev.origin !== window.location.origin) return;
      if (window.parent === window) return;
      if (ev.source !== window.parent) return;
      const d = ev.data;
      if (!d || d.type !== "preview_customization") return;
      if (d.payload == null) {
        setPreviewCustomization(null);
        return;
      }
      const p = d.payload;
      if (typeof p !== "object") return;
      setPreviewCustomization({
        description:
          p.description === undefined
            ? null
            : typeof p.description === "string"
              ? p.description
              : p.description == null
                ? null
                : String(p.description),
        logoUrl:
          p.logoUrl === undefined || p.logoUrl === ""
            ? null
            : typeof p.logoUrl === "string"
              ? resolveApiAssetUrlNullable(p.logoUrl)
              : null,
        backgroundUrl:
          p.backgroundUrl === undefined || p.backgroundUrl === ""
            ? null
            : typeof p.backgroundUrl === "string"
              ? resolveApiAssetUrlNullable(p.backgroundUrl)
              : null,
        primaryColor:
          p.primaryColor === undefined || p.primaryColor === ""
            ? null
            : typeof p.primaryColor === "string" &&
                /^#[0-9A-Fa-f]{6}$/.test(p.primaryColor)
              ? p.primaryColor
              : null,
        themeMode:
          p.themeMode === undefined || p.themeMode === ""
            ? null
            : typeof p.themeMode === "string"
              ? p.themeMode.toLowerCase()
              : null,
        backgroundOverlayStrength:
          p.backgroundOverlayStrength === undefined ||
          p.backgroundOverlayStrength === ""
            ? null
            : typeof p.backgroundOverlayStrength === "string"
              ? p.backgroundOverlayStrength.toLowerCase()
              : null,
        roomBackgroundColor:
          p.roomBackgroundColor === undefined || p.roomBackgroundColor === ""
            ? null
            : typeof p.roomBackgroundColor === "string" &&
                /^#[0-9A-Fa-f]{6}$/.test(p.roomBackgroundColor)
              ? p.roomBackgroundColor
              : null,
        infoSectionTitle:
          p.infoSectionTitle === undefined
            ? null
            : typeof p.infoSectionTitle === "string"
              ? p.infoSectionTitle
              : p.infoSectionTitle == null
                ? null
                : String(p.infoSectionTitle),
        infoSectionText:
          p.infoSectionText === undefined
            ? null
            : typeof p.infoSectionText === "string"
              ? p.infoSectionText
              : p.infoSectionText == null
                ? null
                : String(p.infoSectionText),
        infoPrimaryCtaLabel:
          p.infoPrimaryCtaLabel === undefined
            ? null
            : typeof p.infoPrimaryCtaLabel === "string"
              ? p.infoPrimaryCtaLabel
              : p.infoPrimaryCtaLabel == null
                ? null
                : String(p.infoPrimaryCtaLabel),
        infoPrimaryCtaUrl:
          p.infoPrimaryCtaUrl === undefined || p.infoPrimaryCtaUrl === ""
            ? null
            : typeof p.infoPrimaryCtaUrl === "string" &&
                /^https?:\/\/\S+$/i.test(p.infoPrimaryCtaUrl.trim())
              ? p.infoPrimaryCtaUrl.trim()
              : null,
        infoSecondaryCtaLabel:
          p.infoSecondaryCtaLabel === undefined
            ? null
            : typeof p.infoSecondaryCtaLabel === "string"
              ? p.infoSecondaryCtaLabel
              : p.infoSecondaryCtaLabel == null
                ? null
                : String(p.infoSecondaryCtaLabel),
        infoSecondaryCtaUrl:
          p.infoSecondaryCtaUrl === undefined || p.infoSecondaryCtaUrl === ""
            ? null
            : typeof p.infoSecondaryCtaUrl === "string" &&
                /^https?:\/\/\S+$/i.test(p.infoSecondaryCtaUrl.trim())
              ? p.infoSecondaryCtaUrl.trim()
              : null,
        infoShowOnFinished:
          typeof p.infoShowOnFinished === "boolean"
            ? p.infoShowOnFinished
            : true,
      });
    }

    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      setError(null);
      try {
        await exchangeRehearsalAccess(slug);
        await fetchMeta();
      } catch {
        if (!cancelled) setError("Impossible de joindre le serveur.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [fetchMeta, slug]);

  useEffect(() => {
    activePollIdRef.current = activePollId;
  }, [activePollId]);

  useEffect(() => {
    if (!eventId || participationLocked) return;

    const socket = io(SOCKET_URL, {
      transports: ["websocket", "polling"],
    });
    socketRef.current = socket;

    function syncPollRoom(pollId) {
      const next =
        typeof pollId === "string" && pollId.trim() ? pollId.trim() : null;
      const prev = joinedPollIdRef.current;
      if (prev && prev !== next) {
        socket.emit("leave_poll", prev);
      }
      if (next && shouldJoinSocketJoinActivePoll({ activePollId: next })) {
        socket.emit("join_poll", next);
        joinedPollIdRef.current = next;
      } else {
        joinedPollIdRef.current = null;
      }
    }

    function onConnect() {
      setSocketOnline((prev) =>
        resolveJoinSocketOnlineTransition(prev, "connect"),
      );
      if (joinHadSocketRef.current) {
        setParticipationRecheckRevision((n) => n + 1);
      }
      joinHadSocketRef.current = true;
      socket.emit("join_event", eventId);
      syncPollRoom(activePollIdRef.current);
      setLiveSyncRevision((n) => n + 1);
      // Le snapshot join_event suit et porte la réconciliation catalogue / quiz.
      if (shouldJoinFetchMetaOnSocketConnect()) {
        void metaReconcileRef.current?.schedule();
      }
    }

    function onDisconnect() {
      setSocketOnline((prev) =>
        resolveJoinSocketOnlineTransition(prev, "disconnect"),
      );
    }

    /** Échec handshake / serveur injoignable — offline connu (pas un délai cosmétique). */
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
      liveTouchedAtRef.current = Date.now();
      // A8 — axes live immédiats, puis réconciliation fetchMeta (activePollStatus, pastPolls…).
      if (shouldJoinApplySocketLiveAxesImmediately()) {
        const axes = normalizeLiveAxes(payload);
        if (axes.liveState) setLiveState(axes.liveState);
        if (axes.voteState) setVoteState(axes.voteState);
        if (axes.displayState) setDisplayState(axes.displayState);
        if (axes.isLocked != null) setIsLocked(Boolean(axes.isLocked));
        if (payload?.activePollId != null) {
          const ap =
            typeof payload.activePollId === "string" &&
            payload.activePollId.trim()
              ? payload.activePollId.trim()
              : null;
          setActivePollId(ap);
          activePollIdRef.current = ap;
          const modeNow =
            payload?.consultationMode ?? consultationModeRef.current;
          const roomPollId = resolveJoinPollRoomAfterEventLive({
            consultationMode: modeNow,
            selectedSelfServicePollId: selectedSelfServicePollIdRef.current,
            activePollId: ap,
          });
          syncPollRoom(roomPollId);
        }
        if (typeof payload?.autoRevealShowResultsAt === "string") {
          setAutoRevealShowResultsAt(payload.autoRevealShowResultsAt);
        } else if (payload && "autoRevealShowResultsAt" in payload) {
          setAutoRevealShowResultsAt(null);
        }
        if (payload?.questionTimer && typeof payload.questionTimer === "object") {
          setQuestionTimer(payload.questionTimer);
        }
        if (payload?.poll && typeof payload.poll === "object") {
          const pollNorm = normalizePollJson(payload.poll);
          const st = pollNorm?.status;
          if (typeof st === "string" && st.trim()) {
            setActivePollStatus(String(st).trim().toUpperCase());
          }
          const modeNow =
            payload?.consultationMode ?? consultationModeRef.current;
          const applyEmbedPoll = shouldJoinApplyEventLivePollSnapshot({
            consultationMode: modeNow,
            selectedSelfServicePollId: selectedSelfServicePollIdRef.current,
            payloadPollId: pollNorm?.id,
          });
          if (applyEmbedPoll) {
            setEmbeddedPollSnapshot(pollNorm);
            setEmbeddedPollRevision((n) => n + 1);
          }
        } else if (
          String(axes.displayState || "").toLowerCase() === "waiting" &&
          String(axes.voteState || "").toLowerCase() === "closed" &&
          payload?.activePollId &&
          !isSelfServiceMode({
            consultationMode:
              payload?.consultationMode ?? consultationModeRef.current,
          })
        ) {
          // LOT-5 — Suivante sans poll nested : éviter CLOSED stale → faux embed.
          // Libre-service : ne pas vider le snapshot de la question choisie.
          setActivePollStatus("ACTIVE");
          setEmbeddedPollSnapshot(null);
        }
        if (payload?.consultationMode != null) {
          setConsultationMode(
            normalizeConsultationModeUi(payload.consultationMode),
          );
        }
        if (typeof payload?.selfServiceOpen === "boolean") {
          setSelfServiceOpen(payload.selfServiceOpen);
        }
        if (typeof payload?.isLiveConsumed === "boolean") {
          const storedMode =
            typeof window !== "undefined"
              ? readStoredEventMode(eventId, window.localStorage)
              : null;
          if (
            shouldClearParticipantMarkersAfterEventMode({
              wasTestMode: prevIsLiveConsumedRef.current === false,
              storedMode,
              isLiveConsumedNow: payload.isLiveConsumed,
            }) ||
            shouldClearParticipantMarkersOnStartReal({
              wasTestMode: prevIsLiveConsumedRef.current === false,
              isLiveConsumedNow: payload.isLiveConsumed,
            })
          ) {
            const pollIds = collectStartRealPollIds({
              catalogPolls,
              pastPolls,
              extraIds: [
                activePollIdRef.current,
                ...pastPollIdsRef.current,
                ...catalogPollIdsRef.current,
                payload?.poll?.id,
                payload?.activePollId,
              ],
            });
            clearParticipantRepetitionMarkers({
              pollIds,
              voterSessionId: getOrCreateVoterSessionId(),
              localStorage:
                typeof window !== "undefined" ? window.localStorage : null,
              sessionStorage:
                typeof window !== "undefined" ? window.sessionStorage : null,
              leadDraftKeyFn: leadDraftStorageKey,
              leadSubmittedKeyFn: leadSubmittedStorageKey,
            });
            pastPollIdsRef.current = [];
            setPastPolls([]);
            setStorageResetRevision((n) => n + 1);
            participationCheckedRef.current = new Set();
            participationFailedRef.current = new Set();
            participationInvalidatedRef.current = true;
            setParticipationEpoch((n) => n + 1);
          }
          prevIsLiveConsumedRef.current = payload.isLiveConsumed;
          setIsLiveConsumed(payload.isLiveConsumed);
          if (
            shouldReconcileLocalMarkersWithServer({
              isLiveConsumedNow: payload.isLiveConsumed,
              storedMode,
            }) &&
            payload.isLiveConsumed === true
          ) {
            pendingLegacyMarkerReconcileRef.current = true;
            participationInvalidatedRef.current = true;
            setParticipationEpoch((n) => n + 1);
          } else if (typeof window !== "undefined" && eventId) {
            writeStoredEventMode(eventId, payload.isLiveConsumed, window.localStorage);
          }
          const livePoll = payload?.poll && typeof payload.poll === "object"
            ? payload.poll
            : null;
          const nextPollId =
            typeof livePoll?.id === "string" ? livePoll.id : "";
          const nextVoters = Math.max(0, Number(livePoll?.votersCount) || 0);
          const prevSnap = pollVotersSnapshotRef.current;
          if (
            didTestPollParticipationWipe({
              isTestMode: payload.isLiveConsumed === false,
              previousPollId: prevSnap?.pollId,
              nextPollId,
              previousVotersCount: prevSnap?.votersCount,
              nextVotersCount: nextVoters,
            })
          ) {
            participationInvalidatedRef.current = true;
            setParticipationEpoch((n) => n + 1);
            setParticipationRecheckRevision((n) => n + 1);
          }
          if (nextPollId) {
            pollVotersSnapshotRef.current = {
              pollId: nextPollId,
              votersCount: nextVoters,
            };
          }
        }
      }
      setLiveSyncRevision((n) => n + 1);
      if (shouldJoinFetchMetaOnLiveEvent()) {
        void metaReconcileRef.current?.schedule();
      }
    }

    /** A3 — votes peers via room poll, sans second io(). */
    /** @param {any} payload */
    function onPollUpdated(payload) {
      if (!payload || typeof payload !== "object" || !payload.id) return;
      const current = activePollIdRef.current;
      const ssSelected = selectedSelfServicePollIdRef.current;
      const matchesLive = current && String(payload.id) === String(current);
      const matchesSs =
        ssSelected && String(payload.id) === String(ssSelected);
      if (!matchesLive && !matchesSs) return;
      const pollNorm = normalizePollJson(payload);
      const axes = normalizeLiveAxes(pollNorm);
      const nextVoters = Math.max(0, Number(pollNorm?.votersCount) || 0);
      const prevSnap = pollVotersSnapshotRef.current;
      if (
        didTestPollParticipationWipe({
          isTestMode:
            pollNorm?.eventIsLiveConsumed === false || isLiveConsumed === false,
          previousPollId: prevSnap?.pollId,
          nextPollId: pollNorm?.id,
          previousVotersCount: prevSnap?.votersCount,
          nextVotersCount: nextVoters,
        })
      ) {
        participationInvalidatedRef.current = true;
        setParticipationEpoch((n) => n + 1);
        setParticipationRecheckRevision((n) => n + 1);
      }
      if (pollNorm?.id) {
        pollVotersSnapshotRef.current = {
          pollId: String(pollNorm.id),
          votersCount: nextVoters,
        };
      }
      setEmbeddedPollSnapshot(pollNorm);
      setEmbeddedPollRevision((n) => n + 1);
      const contributionType = String(payload.type || "").toUpperCase();
      if (contributionType === "OPEN_TEXT" || contributionType === "WORD_CLOUD") {
        setLiveSyncRevision((n) => n + 1);
      }
      if (typeof pollNorm?.status === "string" && pollNorm.status.trim()) {
        setActivePollStatus(String(pollNorm.status).trim().toUpperCase());
      }
      if (axes.liveState) setLiveState(axes.liveState);
      if (axes.voteState) setVoteState(axes.voteState);
      if (axes.displayState) setDisplayState(axes.displayState);
      if (payload?.consultationMode != null) {
        setConsultationMode(
          normalizeConsultationModeUi(payload.consultationMode),
        );
      }
      if (typeof payload?.selfServiceOpen === "boolean") {
        setSelfServiceOpen(payload.selfServiceOpen);
      }
    }

    /** @param {any} payload */
    function onCustomizationUpdated(payload) {
      if (
        !payload?.eventId ||
        String(payload.eventId) !== String(eventId)
      ) {
        return;
      }
      setLiveSyncRevision((n) => n + 1);
      liveTouchedAtRef.current = Date.now();
      void metaReconcileRef.current?.schedule();
    }

    socket.on("connect", onConnect);
    socket.on("disconnect", onDisconnect);
    socket.on("connect_error", onConnectError);
    // Init : rester à null tant que ni connect ni erreur — ne pas forcer false (flash bandeau).
    if (socket.connected) onConnect();
    else {
      setSocketOnline((prev) =>
        resolveJoinSocketOnlineTransition(prev, "socket_created"),
      );
    }
    socket.on("event_live_updated", onEventLive);
    socket.on("poll_updated", onPollUpdated);
    socket.on("event:customization_updated", onCustomizationUpdated);

    return () => {
      const prevPoll = joinedPollIdRef.current;
      if (prevPoll) socket.emit("leave_poll", prevPoll);
      joinedPollIdRef.current = null;
      socket.emit("leave_event", eventId);
      socket.off("connect", onConnect);
      socket.off("disconnect", onDisconnect);
      socket.off("connect_error", onConnectError);
      socket.off("event_live_updated", onEventLive);
      socket.off("poll_updated", onPollUpdated);
      socket.off("event:customization_updated", onCustomizationUpdated);
      socket.disconnect();
      socketRef.current = null;
    };
  }, [eventId, fetchMeta]);

  /** Quand activePollId / sélection SS change, rejoindre la room poll sur le même io. */
  useEffect(() => {
    const socket = socketRef.current;
    if (!socket?.connected) return;
    const ssMode = isSelfServiceMode({ consultationMode });
    const next = ssMode
      ? typeof selectedSelfServicePollId === "string" &&
        selectedSelfServicePollId.trim()
        ? selectedSelfServicePollId.trim()
        : null
      : typeof activePollId === "string" && activePollId.trim()
        ? activePollId.trim()
        : null;
    selectedSelfServicePollIdRef.current = ssMode
      ? next
      : selectedSelfServicePollId;
    const prev = joinedPollIdRef.current;
    if (prev && prev !== next) {
      socket.emit("leave_poll", prev);
    }
    if (
      next &&
      (ssMode || shouldJoinSocketJoinActivePoll({ activePollId: next }))
    ) {
      socket.emit("join_poll", next);
      joinedPollIdRef.current = next;
    } else if (!next) {
      joinedPollIdRef.current = null;
    }
  }, [activePollId, selectedSelfServicePollId, consultationMode]);

  const sceneRaw = String(liveState || "").toLowerCase();
  const vs = String(voteState || "").toLowerCase();
  /** displayState API/socket réel — ne pas reconstruire depuis un collapse 3 états */
  const ds =
    typeof displayState === "string" && displayState.trim()
      ? displayState.toLowerCase()
      : null;

  const joinUxContextBase = useMemo(
    () => ({
      liveScene: sceneRaw || null,
      displayState: ds,
      voteState: vs || null,
      // Statut réel du poll pointé (ACTIVE sur une copie jamais lancée → WAITING, pas CLOSED).
      pollStatus: activePollStatus,
      hasActivePoll: Boolean(activePollId),
      // WAITING : « Ça va bientôt commencer » vs « Prochaine question bientôt ».
      pastPolls,
      pollsProgress,
    }),
    [sceneRaw, ds, vs, activePollStatus, activePollId, pastPolls, pollsProgress],
  );

  const joinPresCore = useMemo(
    () => getLiveStatePresentation(joinUxContextBase),
    [joinUxContextBase],
  );

  /** Scène UX canonique (6 états) via resolveLiveUxState — plus de finished|voting|waiting seul */
  const scene = String(joinPresCore.ux || LIVE_UX_STATE.WAITING).toLowerCase();
  /** G15 — double ancrage (scene + ux) pour ne jamais rerendre le triple Merci. */
  const isFinishedUx =
    scene === "finished" ||
    String(joinPresCore.ux || "").toUpperCase() === LIVE_UX_STATE.FINISHED;

  const enAttenteRevealAuto = useMemo(() => {
    if (vs !== "closed") return false;
    if (String(ds || "").toLowerCase() === "results") return false;
    if (scene === "results" || scene === "finished") return false;
    if (typeof autoRevealShowResultsAt !== "string") return false;
    return (
      new Date(autoRevealShowResultsAt).getTime() > Date.now() - 500
    );
  }, [vs, ds, scene, autoRevealShowResultsAt]);

  const joinUxContext = useMemo(
    () => ({
      ...joinUxContextBase,
      autoReveal: enAttenteRevealAuto,
      autoRevealShowResultsAt,
    }),
    [joinUxContextBase, enAttenteRevealAuto, autoRevealShowResultsAt],
  );

  const joinPres = useMemo(
    () => getLiveStatePresentation(joinUxContext),
    [joinUxContext],
  );

  /** isLocked peut être true après Terminer (réel) — ne pas confondre avec FULL. */
  const roomIsFull = shouldShowParticipantFullUi({
    isLocked,
    uxState: scene,
  });
  const showOfflineBanner = shouldShowJoinOfflineBanner({
    socketOnline,
    loading,
  });

  const selfServiceHub = isSelfServiceMode({ consultationMode });

  /** Vote / confirmation / CLOSED / RESULTS — dans la Salle, sans quitter `/join`. */
  const embedPollSurface =
    !participationLocked &&
    !selfServiceHub &&
    shouldEmbedPollSurfaceInRoom({
      uxState: scene,
      isFull: roomIsFull,
      loading: loading || !!error || !eventId,
    });

  const embedSelfServicePoll =
    !participationLocked &&
    selfServiceHub &&
    !roomIsFull &&
    Boolean(selectedSelfServicePollId) &&
    !selectedSelfServiceQuizId &&
    !loading &&
    !error &&
    Boolean(eventId);
  const embedSelfServiceQuiz =
    !participationLocked &&
    selfServiceHub &&
    !roomIsFull &&
    Boolean(selectedSelfServiceQuizId) &&
    !loading &&
    !error &&
    Boolean(eventId);

  const getPollUrlForRoom = useCallback(() => {
    const base = `${API_URL}/p/${encodeURIComponent(slug)}`;
    const pollId = selfServiceHub
      ? selectedSelfServicePollId
      : activePollId;
    if (pollId) {
      return `${base}?poll=${encodeURIComponent(pollId)}`;
    }
    return base;
  }, [slug, activePollId, selectedSelfServicePollId, selfServiceHub]);

  const votedPollIds = useMemo(() => {
    void votedPollIdsTick;
    const set = new Set();
    if (typeof window === "undefined") return set;
    for (const p of catalogPolls) {
      try {
        if (window.localStorage.getItem(votedPollLocalStorageKey(p.id)) === "true") {
          set.add(p.id);
        }
      } catch {
        // ignore
      }
    }
    return set;
  }, [catalogPolls, votedPollIdsTick]);

  const catalogPollIdsKey = joinCatalogPollIds(catalogPolls).slice().sort().join(",");
  catalogPollIdsRef.current = joinCatalogPollIds(catalogPolls);
  const catalogParticipationKey = (Array.isArray(catalogPolls) ? catalogPolls : [])
    .map((p) => `${p.id}:${Math.max(0, Number(p.participationCount) || 0)}`)
    .sort()
    .join(",");

  useEffect(() => {
    if (isLiveConsumed !== false) return undefined;
    const previous = catalogParticipationSnapshotRef.current;
    const next = new Map();
    let wiped = false;
    for (const poll of Array.isArray(catalogPolls) ? catalogPolls : []) {
      const id = typeof poll?.id === "string" ? poll.id : "";
      if (!id) continue;
      const count = Math.max(0, Number(poll.participationCount) || 0);
      next.set(id, count);
      if (
        didTestPollParticipationWipe({
          isTestMode: true,
          previousPollId: id,
          nextPollId: id,
          previousVotersCount: previous.get(id) || 0,
          nextVotersCount: count,
        })
      ) {
        wiped = true;
      }
    }
    catalogParticipationSnapshotRef.current = next;
    if (wiped) {
      participationInvalidatedRef.current = true;
      setParticipationEpoch((n) => n + 1);
      setParticipationRecheckRevision((n) => n + 1);
    }
    return undefined;
  }, [catalogParticipationKey, catalogPolls, isLiveConsumed]);

  useEffect(() => {
    if (typeof window === "undefined") return undefined;
    if (!eventId) return undefined;
    if (!selfServiceHub && !pendingLegacyMarkerReconcileRef.current) return undefined;
    const sessionId = getOrCreateVoterSessionId();
    if (!sessionId) return undefined;
    const pollIdsForCheck = selfServiceHub
      ? joinCatalogPollIds(catalogPolls)
      : collectStartRealPollIds({
          catalogPolls,
          pastPolls,
          extraIds: [activePollId, ...pastPollIdsRef.current],
        });
    const locallyVotedPollIds = [];
    const storedMode =
      typeof window !== "undefined"
        ? readStoredEventMode(eventId, window.localStorage)
        : null;
    const reconcileLocal = shouldReconcileLocalMarkersWithServer({
      isLiveConsumedNow: isLiveConsumed,
      storedMode,
    }) || pendingLegacyMarkerReconcileRef.current;
    // RÉEL déjà mémorisé : PERF.4.2, les questions déjà marquées ne repartent pas.
    // TEST, ou RÉEL sans clé de mode : le lot serveur corrige les anciens marqueurs.
    if (!reconcileLocal) {
      for (const pollId of pollIdsForCheck) {
        try {
          if (window.localStorage.getItem(votedPollLocalStorageKey(pollId)) === "true") {
            locallyVotedPollIds.push(pollId);
          }
        } catch {
          // ignore
        }
      }
    }
    const sessionChanged =
      Boolean(participationSessionRef.current) &&
      participationSessionRef.current !== sessionId;
    const invalidated = participationInvalidatedRef.current || sessionChanged;
    if (invalidated) {
      participationCheckedRef.current = new Set();
      participationFailedRef.current = new Set();
    }
    const needed = planJoinParticipationChecks({
      sessionId,
      previousSessionId: participationSessionRef.current,
      pollIds: pollIdsForCheck,
      checkedPollIds: participationCheckedRef.current,
      failedPollIds: participationFailedRef.current,
      locallyVotedPollIds,
      invalidated,
    });
    participationSessionRef.current = sessionId;
    participationInvalidatedRef.current = false;
    if (needed.length === 0) {
      if (
        pendingLegacyMarkerReconcileRef.current &&
        isLiveConsumed === true &&
        pollIdsForCheck.length > 0
      ) {
        pendingLegacyMarkerReconcileRef.current = false;
        writeStoredEventMode(eventId, true, window.localStorage);
      }
      return undefined;
    }
    const generation = ++participationFetchGenerationRef.current;
    let cancelled = false;
    void (async () => {
      for (const chunk of chunkJoinParticipationPollIds(needed)) {
        try {
          const res = await fetch(
            `${API_URL}/events/${encodeURIComponent(eventId)}/participation-status`,
            {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                voterSessionId: sessionId,
                pollIds: chunk,
              }),
              cache: "no-store",
            },
          );
          if (
            cancelled ||
            !shouldApplyJoinParticipationResponse({
              generation,
              currentGeneration: participationFetchGenerationRef.current,
            })
          ) {
            return;
          }
          if (!res.ok) {
            for (const pollId of chunk) participationFailedRef.current.add(pollId);
            continue;
          }
          const body = await res.json().catch(() => null);
          if (
            cancelled ||
            !shouldApplyJoinParticipationResponse({
              generation,
              currentGeneration: participationFetchGenerationRef.current,
            })
          ) {
            return;
          }
          const parsed = readJoinParticipationBatch({
            requestedPollIds: chunk,
            statuses: body?.statuses,
          });
          for (const pollId of parsed.failedPollIds) {
            participationFailedRef.current.add(pollId);
          }
          for (const pollId of parsed.checkedPollIds) {
            participationFailedRef.current.delete(pollId);
            participationCheckedRef.current.add(pollId);
          }
          for (const pollId of parsed.participatedPollIds) {
            window.localStorage.setItem(votedPollLocalStorageKey(pollId), "true");
          }
          if (reconcileLocal) {
            const participated = new Set(parsed.participatedPollIds);
            const staleIds = parsed.checkedPollIds.filter(
              (pollId) => !participated.has(pollId),
            );
            if (staleIds.length) {
              clearParticipantRepetitionMarkers({
                pollIds: staleIds,
                voterSessionId: sessionId,
                localStorage: window.localStorage,
                sessionStorage: window.sessionStorage,
                leadDraftKeyFn: leadDraftStorageKey,
                leadSubmittedKeyFn: leadSubmittedStorageKey,
              });
            }
          }
        } catch {
          if (
            cancelled ||
            !shouldApplyJoinParticipationResponse({
              generation,
              currentGeneration: participationFetchGenerationRef.current,
            })
          ) {
            return;
          }
          for (const pollId of chunk) participationFailedRef.current.add(pollId);
        }
      }
      if (
        !cancelled &&
        shouldApplyJoinParticipationResponse({
          generation,
          currentGeneration: participationFetchGenerationRef.current,
        })
      ) {
        setVotedPollIdsTick((n) => n + 1);
        if (
          pendingLegacyMarkerReconcileRef.current &&
          isLiveConsumed === true &&
          participationFailedRef.current.size === 0
        ) {
          pendingLegacyMarkerReconcileRef.current = false;
          writeStoredEventMode(eventId, true, window.localStorage);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [selfServiceHub, eventId, catalogPollIdsKey, participationEpoch, isLiveConsumed, activePollId]);

  const handleSelectSelfServicePoll = useCallback((pollId) => {
    setSelectedSelfServiceQuizId(null);
    setSelectedSelfServicePollId(pollId);
    selectedSelfServicePollIdRef.current = pollId;
    setEmbeddedPollSnapshot(null);
    setVotedPollIdsTick((n) => n + 1);
  }, []);

  const handleSelectSelfServiceQuiz = useCallback((quizId) => {
    setSelectedSelfServicePollId(null);
    selectedSelfServicePollIdRef.current = null;
    setSelectedSelfServiceQuizId(quizId);
    setEmbeddedPollSnapshot(null);
  }, []);

  const handleBackToSelfServiceCatalog = useCallback(() => {
    setSelectedSelfServicePollId(null);
    selectedSelfServicePollIdRef.current = null;
    setSelectedSelfServiceQuizId(null);
    setEmbeddedPollSnapshot(null);
    setVotedPollIdsTick((n) => n + 1);
  }, []);

  /** Question consultée masquée côté régie → retour catalogue (sans F5). */
  useEffect(() => {
    if (!selfServiceHub) return;
    const current =
      typeof selectedSelfServicePollId === "string"
        ? selectedSelfServicePollId.trim()
        : "";
    if (!current) return;
    const stillVisible = (catalogPolls || []).some(
      (p) => p && String(p.id) === current,
    );
    if (!stillVisible) {
      handleBackToSelfServiceCatalog();
    }
  }, [
    selfServiceHub,
    selectedSelfServicePollId,
    catalogPolls,
    handleBackToSelfServiceCatalog,
  ]);

  const progressionLigne = useMemo(() => {
    if (selfServiceHub) {
      const total = Array.isArray(catalogPolls) ? catalogPolls.length : 0;
      if (total < 1) return null;
      const answered = Math.min(total, votedPollIds.size);
      return `${answered} question${answered !== 1 ? "s" : ""} répondue${answered !== 1 ? "s" : ""} sur ${total}`;
    }
    if (!pollsProgress) return null;
    const { current, total } = pollsProgress;
    const rest = total - current;
    if (rest > 0) {
      return `Question ${current} sur ${total} · ${rest} restante${rest > 1 ? "s" : ""}`;
    }
    return `Question ${current} sur ${total}`;
  }, [selfServiceHub, catalogPolls, votedPollIds, pollsProgress]);
  /** pastPolls API uniquement — pas de préfixe de la question active (isolation copie). */
  const historiqueQuestions = useMemo(
    () => resolveJoinHistoriqueQuestions(pastPolls),
    [pastPolls],
  );
  const finishedParticipation = useMemo(() => {
    if (!isFinishedUx) return null;
    const ids = [
      ...historiqueQuestions.map((p) => p.id),
      ...(Array.isArray(catalogPolls) ? catalogPolls.map((p) => p?.id) : []),
      activePollId,
    ];
    if (typeof window === "undefined") return null;
    return resolveJoinHasParticipatedFromLocalMarkers({
      pollIds: ids,
      localStorage: window.localStorage,
      storageKeyForPollId: votedPollLocalStorageKey,
    });
  }, [
    isFinishedUx,
    historiqueQuestions,
    catalogPolls,
    activePollId,
    votedPollIdsTick,
  ]);
  const finishedCardContent = isFinishedUx
    ? resolveJoinFinishedCardContent({
        hasParticipated: finishedParticipation,
      })
    : null;
  const winningContestPolls = useMemo(
    () =>
      historiqueQuestions.filter(
        (p) => p?.id && p.id !== "__active__" && Boolean(contestWinByPollId[p.id]),
      ),
    [historiqueQuestions, contestWinByPollId],
  );

  useEffect(() => {
    // contest-status = CONTEST_ENTRY uniquement (sinon 404 serveur). Historique
    // conservé pour toutes les questions ; seul le sondage gagnant est filtré.
    const pollIds = resolveJoinContestStatusPollIds(historiqueQuestions);
    if (!slug || pollIds.length === 0) {
      setContestWinByPollId({});
      return;
    }
    const voterSessionId = getOrCreateVoterSessionId();
    if (!voterSessionId) {
      setContestWinByPollId({});
      return;
    }
    let cancelled = false;
    (async () => {
      const next = {};
      for (const pollId of pollIds) {
        try {
          const qs = new URLSearchParams({
            pollId,
            voterSessionId,
          });
          const reh =
            typeof window !== "undefined"
              ? resolveRehearsalTokenForSlug(slug, window.location.search)
              : null;
          const res = await fetch(
            `${API_URL}/p/${encodeURIComponent(slug)}/contest-status?${qs.toString()}`,
            participantFetchInit(reh, { cache: "no-store" }),
          );
          if (!res.ok) continue;
          const body = await res.json().catch(() => null);
          if (!body) continue;
          if (Boolean(body.isCurrentVoterWinner)) {
            next[pollId] = true;
          }
        } catch {
          // Réseau / parse — ne pas masquer un 404 attendu (déjà filtré)
        }
      }
      if (!cancelled) {
        setContestWinByPollId(next);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [historiqueQuestions, slug]);

  const effectiveDescription = previewCustomization
    ? previewCustomization.description
    : roomDescription;
  const effectiveLogoUrl = previewCustomization
    ? previewCustomization.logoUrl
    : logoUrl;
  const effectiveBackgroundUrl = previewCustomization
    ? previewCustomization.backgroundUrl
    : backgroundUrl;
  const effectivePrimaryColor = previewCustomization
    ? previewCustomization.primaryColor
    : primaryColor;
  const effectiveThemeMode = previewCustomization
    ? previewCustomization.themeMode
    : themeMode;
  const effectiveOverlayStrength = previewCustomization
    ? previewCustomization.backgroundOverlayStrength
    : backgroundOverlayStrength;
  const effectiveRoomBackgroundColor = previewCustomization
    ? previewCustomization.roomBackgroundColor
    : roomBackgroundColor;
  const effectiveInfoSectionTitle = previewCustomization
    ? previewCustomization.infoSectionTitle
    : infoSectionTitle;
  const effectiveInfoSectionText = previewCustomization
    ? previewCustomization.infoSectionText
    : infoSectionText;
  const effectiveInfoPrimaryCtaLabel = previewCustomization
    ? previewCustomization.infoPrimaryCtaLabel
    : infoPrimaryCtaLabel;
  const effectiveInfoPrimaryCtaUrl = previewCustomization
    ? previewCustomization.infoPrimaryCtaUrl
    : infoPrimaryCtaUrl;
  const effectiveInfoSecondaryCtaLabel = previewCustomization
    ? previewCustomization.infoSecondaryCtaLabel
    : infoSecondaryCtaLabel;
  const effectiveInfoSecondaryCtaUrl = previewCustomization
    ? previewCustomization.infoSecondaryCtaUrl
    : infoSecondaryCtaUrl;
  const effectiveInfoShowOnFinished = previewCustomization
    ? previewCustomization.infoShowOnFinished
    : infoShowOnFinished;
  const showInfoSection =
    !loading &&
    !error &&
    (scene !== "finished" || effectiveInfoShowOnFinished) &&
    (effectiveInfoSectionTitle ||
      effectiveInfoSectionText ||
      (effectiveInfoPrimaryCtaLabel && effectiveInfoPrimaryCtaUrl) ||
      (effectiveInfoSecondaryCtaLabel && effectiveInfoSecondaryCtaUrl));

  const isDark = resolveJoinRoomIsDark(effectiveThemeMode, prefersDark);
  const accent = joinRoomAccent(effectivePrimaryColor);
  const palette = useMemo(
    () => createJoinRoomPalette(isDark, accent),
    [isDark, accent],
  );

  const joinCardTone = useMemo(() => {
    if (loading || error || !eventId) return "neutral";
    return getLiveStateTone(joinPres.ux);
  }, [loading, error, eventId, joinPres.ux]);

  const joinVisualTokens = useMemo(
    () => getLiveStateVisualTokens(joinCardTone, "join"),
    [joinCardTone],
  );

  const joinCardSurfaces = useMemo(
    () =>
      buildJoinPollCardSurfaces({
        palette,
        isDark,
        accent,
        tokens: joinVisualTokens,
      }),
    [palette, isDark, accent, joinVisualTokens],
  );

  const overlayAlpha = joinRoomOverlayAlpha(effectiveOverlayStrength);

  const shell = useMemo(
    () =>
      buildJoinRoomShellStyle({
        hasBackgroundImage: !!effectiveBackgroundUrl,
        roomSolidColor: effectiveRoomBackgroundColor,
        isDark,
        fg: palette.fg,
      }),
    [effectiveBackgroundUrl, effectiveRoomBackgroundColor, isDark, palette.fg],
  );

  const zoneMain = useMemo(
    () => ({
      flex: 1,
      display: "flex",
      flexDirection: "column",
      justifyContent: "center",
      alignItems: "center",
      width: "100%",
      padding:
        "clamp(1rem, 4vw, 2rem) clamp(1rem, 5vw, 2.5rem) max(2rem, env(safe-area-inset-bottom, 0px))",
      boxSizing: "border-box",
    }),
    [],
  );

  const carteCentral = useMemo(
    () => ({
      width: "100%",
      maxWidth: "min(48rem, 100%)",
      padding: "clamp(1.35rem, 4vw, 2.35rem) clamp(1.1rem, 4vw, 2rem)",
      borderRadius: "20px",
      border: joinCardSurfaces.border,
      background: joinCardSurfaces.background,
      boxShadow: joinCardSurfaces.boxShadow,
      textAlign: "center",
      boxSizing: "border-box",
    }),
    [joinCardSurfaces],
  );

  const participationMaxWidth = "min(48rem, 100%)";

  const infoSectionBlock = showInfoSection ? (
    <section
      data-testid="join-info-section"
      style={{
        width: "100%",
        maxWidth: participationMaxWidth,
        marginTop: "1rem",
        borderRadius: "12px",
        border: `1px solid ${palette.headerBorder}`,
        background: palette.cardBg,
        padding: "0.75rem 0.85rem",
        boxSizing: "border-box",
      }}
    >
      {effectiveInfoSectionTitle ? (
        <p
          style={{
            margin: 0,
            fontSize: "0.78rem",
            fontWeight: 800,
            color: palette.fg2,
          }}
        >
          {effectiveInfoSectionTitle}
        </p>
      ) : null}
      {effectiveInfoSectionText ? (
        <p
          style={{
            margin: effectiveInfoSectionTitle ? "0.32rem 0 0" : "0",
            fontSize: "0.8rem",
            lineHeight: 1.45,
            color: palette.muted,
            whiteSpace: "pre-wrap",
          }}
        >
          {effectiveInfoSectionText}
        </p>
      ) : null}
      <div
        style={{
          marginTop:
            effectiveInfoSectionTitle || effectiveInfoSectionText
              ? "0.58rem"
              : 0,
          display: "flex",
          flexWrap: "wrap",
          gap: "0.5rem",
        }}
      >
        {effectiveInfoPrimaryCtaLabel && effectiveInfoPrimaryCtaUrl ? (
          <a
            href={effectiveInfoPrimaryCtaUrl}
            target="_blank"
            rel="noopener noreferrer"
            style={{
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              padding: "0.45rem 0.68rem",
              borderRadius: "9px",
              textDecoration: "none",
              fontSize: "0.78rem",
              fontWeight: 700,
              color: "#fff",
              background: accent,
            }}
          >
            ↗ {effectiveInfoPrimaryCtaLabel}
          </a>
        ) : null}
        {effectiveInfoSecondaryCtaLabel && effectiveInfoSecondaryCtaUrl ? (
          <a
            href={effectiveInfoSecondaryCtaUrl}
            target="_blank"
            rel="noopener noreferrer"
            style={{
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              padding: "0.45rem 0.68rem",
              borderRadius: "9px",
              textDecoration: "none",
              fontSize: "0.78rem",
              fontWeight: 700,
              color: palette.fg2,
              border: `1px solid ${palette.headerBorder}`,
              background: palette.cardBg,
            }}
          >
            ↗ {effectiveInfoSecondaryCtaLabel}
          </a>
        ) : null}
      </div>
    </section>
  ) : null;

  const progressionBlock =
    !loading && !error && progressionLigne && !embedSelfServiceQuiz ? (
      <p
        data-testid="join-progress-counter"
        style={{
          margin: "0 0 0.65rem 0",
          width: "100%",
          maxWidth: participationMaxWidth,
          fontSize: "0.8rem",
          fontWeight: 600,
          letterSpacing: "0.06em",
          textTransform: "uppercase",
          color: palette.muted,
          textAlign: "center",
          boxSizing: "border-box",
        }}
      >
        {progressionLigne}
      </p>
    ) : null;

  const piedEncouragement =
    roomIsFull || embedPollSurface || embedSelfServicePoll || selfServiceHub
      ? null
      : scene === "finished"
        ? null
        : "Garde cette page ouverte : la session continue en direct.";

  let corps = null;

  if (!loading && !error && participationLocked) {
    corps = (
      <PublicTestWaitingPanel
        startsAt={waitingStartsAt}
        message={waitingMessage}
        accent={accent}
        compact
      />
    );
  } else if (
    !loading &&
    !error &&
    eventId &&
    !embedPollSurface &&
    // FINISHED prioritaire : même en Libre-service, afficher la carte de clôture
    // (pas le catalogue « Consultation en pause »).
    (!selfServiceHub || isFinishedUx)
  ) {
    if (roomIsFull) {
      corps = (
        <>
          <p
            style={{
              margin: 0,
              fontSize: `clamp(${1.2 * joinVisualTokens.titleClampMul}rem, ${4.2 * joinVisualTokens.titleClampMul}vw, ${1.75 * joinVisualTokens.titleClampMul}rem)`,
              fontWeight: joinVisualTokens.stateBadgeWeight,
              lineHeight: 1.35,
              color: palette.fg,
            }}
          >
            {getParticipantFullLabel()}
          </p>
          <p
            style={{
              margin: "0.85rem 0 0 0",
              fontSize: "clamp(0.98rem, 3.1vw, 1.12rem)",
              fontWeight: 500,
              color: palette.muted,
              lineHeight: 1.55,
              maxWidth: "26rem",
              marginLeft: "auto",
              marginRight: "auto",
            }}
          >
            Impossible de rejoindre le vote pour le moment. Réessaie plus tard ou demande à l’organisateur.
          </p>
        </>
      );
    } else if (isFinishedUx) {
      // G15 — contrat resolveJoinFinishedCardContent : 1 seul « Merci… », pas eyebrow/body.
      corps = (
        <p
          style={{
            margin: 0,
            fontSize: `clamp(${1.2 * joinVisualTokens.titleClampMul}rem, ${4 * joinVisualTokens.titleClampMul}vw, ${1.65 * joinVisualTokens.titleClampMul}rem)`,
            fontWeight: joinVisualTokens.stateBadgeWeight,
            lineHeight: 1.4,
            color: palette.fg,
            letterSpacing: "-0.02em",
          }}
        >
          {finishedCardContent.title}
        </p>
      );
    } else if (scene === "paused") {      corps = (
        <>
          <p
            style={{
              margin: 0,
              fontSize: `clamp(${1.2 * joinVisualTokens.titleClampMul}rem, ${4.2 * joinVisualTokens.titleClampMul}vw, ${1.75 * joinVisualTokens.titleClampMul}rem)`,
              fontWeight: joinVisualTokens.stateBadgeWeight,
              color: palette.muted2,
              letterSpacing: "-0.02em",
            }}
          >
            {joinPres.title}
          </p>
          <p
            style={{
              margin: "0.85rem 0 0 0",
              fontSize: "clamp(1rem, 3.2vw, 1.15rem)",
              color: palette.muted,
              lineHeight: 1.5,
            }}
          >
            {LIVE_UX_BODY_JOIN_PAUSED}
          </p>
          <div style={{ marginTop: "1.35rem" }}>
            <AttenteAnimee
              accent={accent}
              pulseAllowed={joinVisualTokens.pulseAllowed}
            />
          </div>
        </>
      );
    } else {
      corps = (
        <>
          <p
            style={{
              margin: 0,
              fontSize: `clamp(${1.45 * joinVisualTokens.titleClampMul}rem, ${5.5 * joinVisualTokens.titleClampMul}vw, ${2.35 * joinVisualTokens.titleClampMul}rem)`,
              fontWeight: joinVisualTokens.stateBadgeWeight,
              lineHeight: 1.25,
              color: palette.fg,
            }}
          >
            {joinPres.title}
          </p>
          <p
            style={{
              margin: "0.9rem 0 0 0",
              fontSize: "clamp(0.98rem, 3.1vw, 1.12rem)",
              fontWeight: 500,
              color: palette.muted,
              lineHeight: 1.55,
              maxWidth: "26rem",
              marginLeft: "auto",
              marginRight: "auto",
            }}
          >
            {LIVE_UX_BODY_JOIN_WAITING}
          </p>
          <div style={{ marginTop: "1.5rem" }}>
            <AttenteAnimee
              accent={accent}
              pulseAllowed={joinVisualTokens.pulseAllowed}
            />
          </div>
        </>
      );
    }
  }

  return (
    <>
      {effectiveBackgroundUrl ? (
        <>
          <div
            aria-hidden
            style={{
              position: "fixed",
              inset: 0,
              zIndex: 0,
              backgroundImage: `url(${effectiveBackgroundUrl})`,
              backgroundSize: "cover",
              backgroundPosition: "center",
              backgroundRepeat: "no-repeat",
            }}
          />
          <div
            aria-hidden
            style={{
              position: "fixed",
              inset: 0,
              zIndex: 0,
              background: `rgba(0, 0, 0, ${overlayAlpha})`,
            }}
          />
        </>
      ) : null}
      <main
        style={shell}
        className={!loading && !error && isLiveConsumed === false ? "join-mode-test-shell" : undefined}
      >
      <style>{`
        @keyframes join-hub-glow {
          0%, 100% { opacity: 0.55; }
          50% { opacity: 1; }
        }
        @media (max-width: 640px) {
          .join-mode-test-shell .experience-header-inner {
            padding-top: 1.85rem;
          }
          .join-live-zone {
            padding: 0.75rem 0.8rem max(1.25rem, env(safe-area-inset-bottom, 0px)) !important;
          }
          .join-live-card {
            max-width: 100% !important;
            padding: 1rem 0.9rem !important;
            border-radius: 16px !important;
          }
          .join-landing-link-label-long {
            display: none !important;
          }
          .join-landing-link-label-short {
            display: inline !important;
          }
        }
        .join-landing-link-label-short {
          display: none;
        }
      `}</style>

      {!loading && !error && isLiveConsumed === false ? (
        <div
          style={{
            position: "fixed",
            top: "max(14px, env(safe-area-inset-top, 0px))",
            left: "50%",
            transform: "translateX(-50%)",
            zIndex: 2147483646,
            pointerEvents: "none",
            background: "rgba(0,0,0,0.55)",
            color: "#f8fafc",
            border: "1px solid rgba(148,163,184,0.35)",
            borderRadius: 9999,
            padding: "0.35rem 0.8rem",
            fontWeight: 900,
            letterSpacing: "0.14em",
            textTransform: "uppercase",
            fontSize: "0.78rem",
          }}
          aria-label="Mode test"
        >
          MODE TEST
        </div>
      ) : null}

      <ExperienceHeader
        backHref="/"
        backLabel="← Accueil"
        title={eventTitle || "Événement live"}
        subtitle={!loading && !error ? effectiveDescription : null}
        logoUrl={effectiveLogoUrl}
        palette={palette}
        isDark={isDark}
      >
        {!loading && !error && landingEnabled ? (
          <div style={{ marginTop: "0.5rem" }}>
            <Link
              href={`/e/${encodeURIComponent(slug)}`}
              style={{
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                minHeight: "2.1rem",
                padding: "0.45rem 0.75rem",
                borderRadius: "10px",
                border: `1px solid ${palette.headerBorder}`,
                background: isDark
                  ? "rgba(255,255,255,0.1)"
                  : "rgba(255,255,255,0.82)",
                color: palette.fg2,
                textDecoration: "none",
                fontSize: "0.82rem",
                fontWeight: 700,
                backdropFilter: "blur(6px)",
                WebkitBackdropFilter: "blur(6px)",
              }}
            >
              <span className="join-landing-link-label-long">
                Mini-site de l&apos;événement
              </span>
              <span className="join-landing-link-label-short">
                Mini-site de l&apos;événement
              </span>
            </Link>
          </div>
        ) : null}
      </ExperienceHeader>

      <div className="join-live-zone" style={zoneMain}>
        {progressionBlock}
        {showOfflineBanner ? (
          <div
            role="status"
            style={{
              width: "100%",
              maxWidth: participationMaxWidth,
              marginBottom: "0.85rem",
              padding: "0.85rem 1rem",
              borderRadius: "14px",
              border: isDark
                ? "1px solid rgba(251, 191, 36, 0.4)"
                : "1px solid rgba(217, 119, 6, 0.35)",
              background: isDark
                ? "rgba(120, 53, 15, 0.35)"
                : "rgba(254, 243, 199, 0.95)",
              color: isDark ? "#fde68a" : "#92400e",
              boxSizing: "border-box",
              textAlign: "center",
            }}
          >
            <p style={{ margin: 0, fontWeight: 700, fontSize: "0.95rem" }}>
              {getParticipantOfflineLabel()}
            </p>
            <button
              type="button"
              onClick={() => {
                void metaReconcileRef.current?.schedule();
              }}
              style={{
                marginTop: "0.65rem",
                minHeight: "44px",
                padding: "0.55rem 1.1rem",
                borderRadius: "10px",
                border: "none",
                fontWeight: 700,
                cursor: "pointer",
                background: accent,
                color: "#fff",
              }}
            >
              Réessayer
            </button>
          </div>
        ) : null}

        {loading ? (
          <div className="join-live-card" style={carteCentral}>
            <p
              style={{
                margin: 0,
                color: palette.muted,
                fontSize: "1.05rem",
                animation: "join-hub-glow 1.4s ease-in-out infinite",
              }}
            >
              Connexion au live…
            </p>
          </div>
        ) : null}

        {error ? (
          <div className="join-live-card" style={carteCentral}>
            <p style={{ margin: 0, color: "#fca5a5" }} role="alert">
              {error}
            </p>
          </div>
        ) : null}

        {!loading && !error && embedPollSurface ? (
          <div
            style={{
              width: "100%",
              display: "flex",
              justifyContent: "center",
              boxSizing: "border-box",
            }}
          >
            <PollExperience
              key={`room-poll-${activePollId || "live"}-sr${storageResetRevision}`}
              getPollUrl={getPollUrlForRoom}
              titrePage={eventTitle || "Salle live"}
              slugPublic={slug}
              embedded
              parentSocketOnline={socketOnline}
              parentLiveRevision={liveSyncRevision}
              parentParticipationRecheckRevision={participationRecheckRevision}
              parentPollSnapshot={embeddedPollSnapshot}
              parentPollRevision={embeddedPollRevision}
              parentEventId={eventId}
              parentLiveState={liveState}
              parentVoteState={voteState}
              parentDisplayState={displayState}
              parentIsLocked={isLocked}
              parentPrimaryColor={effectivePrimaryColor}
              parentThemeMode={effectiveThemeMode}
              parentOverlayStrength={effectiveOverlayStrength}
            />
          </div>
        ) : null}

        {!loading &&
        !error &&
        selfServiceHub &&
        !roomIsFull &&
        !isFinishedUx ? (
          <div
            style={{
              width: "100%",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              boxSizing: "border-box",
              gap: "0.75rem",
            }}
          >
            {embedSelfServiceQuiz ? (
              <AdvancedQuizParticipantPlay
                slug={slug}
                quizId={selectedSelfServiceQuizId}
                rehearsalToken={
                  typeof window !== "undefined"
                    ? resolveRehearsalTokenForSlug(slug, window.location.search)
                    : null
                }
                accent={accent}
                isDark={isDark}
                palette={palette}
                liveRevision={liveSyncRevision}
                onBack={handleBackToSelfServiceCatalog}
              />
            ) : embedSelfServicePoll ? (
              <>
                <button
                  type="button"
                  onClick={handleBackToSelfServiceCatalog}
                  style={{
                    alignSelf: "flex-start",
                    maxWidth: participationMaxWidth,
                    width: "100%",
                    margin: "0 auto",
                    padding: "0.55rem 0.85rem",
                    borderRadius: "10px",
                    border: `1px solid ${palette.headerBorder}`,
                    background: palette.cardBg,
                    color: palette.fg2,
                    fontWeight: 700,
                    fontSize: "0.88rem",
                    cursor: "pointer",
                    boxSizing: "border-box",
                  }}
                >
                  ← Retour aux questions
                </button>
                <div
                  style={{
                    width: "100%",
                    display: "flex",
                    justifyContent: "center",
                    boxSizing: "border-box",
                  }}
                >
                  <PollExperience
                    key={`ss-poll-${selectedSelfServicePollId}-sr${storageResetRevision}`}
                    getPollUrl={getPollUrlForRoom}
                    titrePage={eventTitle || "Libre-service"}
                    slugPublic={slug}
                    embedded
                    pinnedPollId={selectedSelfServicePollId}
                    parentSocketOnline={socketOnline}
                    parentLiveRevision={liveSyncRevision}
                    parentParticipationRecheckRevision={participationRecheckRevision}
                    parentPollSnapshot={embeddedPollSnapshot}
                    parentPollRevision={embeddedPollRevision}
                    parentEventId={eventId}
                    parentLiveState={liveState}
                    parentVoteState={voteState}
                    parentDisplayState={displayState}
                    parentIsLocked={isLocked}
                    parentPrimaryColor={effectivePrimaryColor}
                    parentThemeMode={effectiveThemeMode}
                    parentOverlayStrength={effectiveOverlayStrength}
                  />
                </div>
                <button
                  type="button"
                  onClick={handleBackToSelfServiceCatalog}
                  style={{
                    alignSelf: "flex-start",
                    maxWidth: participationMaxWidth,
                    width: "100%",
                    margin: "0 auto",
                    padding: "0.55rem 0.85rem",
                    borderRadius: "10px",
                    border: `1px solid ${palette.headerBorder}`,
                    background: palette.cardBg,
                    color: palette.fg2,
                    fontWeight: 700,
                    fontSize: "0.88rem",
                    cursor: "pointer",
                    boxSizing: "border-box",
                  }}
                >
                  ← Retour aux questions
                </button>
              </>
            ) : (
              <div
                className="join-live-card"
                style={{
                  ...carteCentral,
                  textAlign: "left",
                }}
              >
                <SelfServiceJoinCatalog
                  eventTitle={null}
                  consultationOpen={Boolean(selfServiceOpen)}
                  catalogPolls={catalogPolls}
                  votedPollIds={votedPollIds}
                  slug={slug}
                  accent={accent}
                  isDark={isDark}
                  palette={palette}
                  onSelectPoll={handleSelectSelfServicePoll}
                  selectedPollId={selectedSelfServicePollId}
                  catalogQuizzes={catalogQuizzes}
                  onSelectQuiz={handleSelectSelfServiceQuiz}
                />
              </div>
            )}
          </div>
        ) : null}

        {!loading &&
        !error &&
        !embedPollSurface &&
        (!selfServiceHub || isFinishedUx) &&
        corps ? (
          <div className="join-live-card" style={carteCentral}>
            {/*
              G15 — l’eyebrow reprenait le même libellé FINISHED au-dessus du corps
              (titre + ancien sous-texte redondant identique).
              En FINISHED : jamais d’eyebrow (contrat resolveJoinFinishedCardContent).
            */}
            {!isFinishedUx && !participationLocked ? (
              <div
                className="text-center text-sm opacity-80 mb-2"
                style={{
                  textAlign: "center",
                  fontSize: "0.86rem",
                  opacity: 0.82,
                  marginBottom: "0.5rem",
                  color: palette.muted,
                }}
              >
                {joinPres.title}
              </div>
            ) : null}
            {corps}
          </div>
        ) : null}

        {!loading &&
        !error &&
        (!selfServiceHub || isFinishedUx) &&
        historiqueQuestions.length > 0 ? (
          scene === "finished" || isFinishedUx ? (
            <section
              style={{
                width: "100%",
                maxWidth: participationMaxWidth,
                marginTop: "1rem",
                textAlign: "left",
                borderRadius: "14px",
                border: `1px solid ${palette.headerBorder}`,
                background: palette.cardBg,
                boxShadow: isDark
                  ? "0 8px 28px rgba(0,0,0,0.28)"
                  : "0 8px 28px rgba(15,23,42,0.08)",
                padding: "0.85rem 0.95rem",
                boxSizing: "border-box",
              }}
            >
              <p
                style={{
                  margin: "0 0 0.5rem 0",
                  fontSize: "0.78rem",
                  fontWeight: 800,
                  color: palette.fg,
                }}
              >
                Historique des questions ({historiqueQuestions.length})
              </p>
              <ol
                style={{
                  margin: 0,
                  paddingLeft: "1.1rem",
                  color: palette.muted,
                  fontSize: "0.8rem",
                  lineHeight: 1.45,
                  listStylePosition: "outside",
                }}
              >
                {historiqueQuestions.map((p) => (
                  <li key={p.id} style={{ marginBottom: "0.5rem" }}>
                    <span style={{ display: "block", marginBottom: "0.22rem" }}>
                      {p.label}
                    </span>
                    {p.id !== "__active__" &&
                    shouldShowJoinHistoriqueResultsLink({
                      pollType: p.type,
                      leadEnabled: p.leadEnabled,
                    }) ? (
                      <Link
                        href={`/p/${encodeURIComponent(slug)}?poll=${encodeURIComponent(p.id)}`}
                        style={{
                          display: "inline-block",
                          color: palette.link,
                          fontSize: "0.76rem",
                          fontWeight: 600,
                          textDecoration: "underline",
                          textUnderlineOffset: "3px",
                        }}
                      >
                        Voir les résultats
                      </Link>
                    ) : null}
                  </li>
                ))}
              </ol>
              {winningContestPolls.length > 0 ? (
                <div
                  style={{
                    marginTop: "0.75rem",
                    borderTop: `1px solid ${palette.headerBorder}`,
                    paddingTop: "0.68rem",
                  }}
                >
                  <p
                    style={{
                      margin: 0,
                      fontSize: "0.78rem",
                      fontWeight: 800,
                      color: "#16a34a",
                    }}
                  >
                    🎉 Félicitations, vous avez été tiré au sort !
                  </p>
                  <Link
                    href={`/p/${encodeURIComponent(slug)}?poll=${encodeURIComponent(
                      winningContestPolls[0].id,
                    )}`}
                    style={{
                      display: "inline-block",
                      marginTop: "0.3rem",
                      color: palette.link,
                      fontSize: "0.78rem",
                      fontWeight: 700,
                      textDecoration: "underline",
                      textUnderlineOffset: "3px",
                    }}
                  >
                    Voir le résultat du tirage
                  </Link>
                </div>
              ) : null}
            </section>
          ) : (
            <details
              style={{
                width: "100%",
                maxWidth: participationMaxWidth,
                marginTop: "1.25rem",
                textAlign: "left",
              }}
            >
              <summary
                style={{
                  cursor: "pointer",
                  color: palette.link,
                  fontSize: "0.84rem",
                  fontWeight: 600,
                  listStyle: "none",
                }}
              >
                Questions déjà passées ({historiqueQuestions.length})
              </summary>
              <ol
                style={{
                  margin: "0.65rem 0 0 0",
                  paddingLeft: "1.2rem",
                  color: palette.muted,
                  fontSize: "0.8rem",
                  lineHeight: 1.45,
                  listStylePosition: "outside",
                }}
              >
                {historiqueQuestions.map((p) => (
                  <li key={p.id} style={{ marginBottom: "0.75rem" }}>
                    <span style={{ display: "block", marginBottom: "0.3rem" }}>
                      {p.label}
                    </span>
                    {p.id !== "__active__" &&
                    shouldShowJoinHistoriqueResultsLink({
                      pollType: p.type,
                      leadEnabled: p.leadEnabled,
                    }) ? (
                      <Link
                        href={`/p/${encodeURIComponent(slug)}?poll=${encodeURIComponent(p.id)}`}
                        style={{
                          display: "inline-block",
                          color: palette.link,
                          fontSize: "0.78rem",
                          fontWeight: 600,
                          textDecoration: "underline",
                          textUnderlineOffset: "3px",
                        }}
                      >
                        Voir le sondage (résultats)
                      </Link>
                    ) : null}
                  </li>
                ))}
              </ol>
              {winningContestPolls.length > 0 ? (
                <div
                  style={{
                    marginTop: "0.72rem",
                    borderTop: `1px solid ${palette.headerBorder}`,
                    paddingTop: "0.62rem",
                  }}
                >
                  <p
                    style={{
                      margin: 0,
                      fontSize: "0.78rem",
                      fontWeight: 800,
                      color: "#16a34a",
                    }}
                  >
                    🎉 Félicitations, vous avez été tiré au sort !
                  </p>
                  <Link
                    href={`/p/${encodeURIComponent(slug)}?poll=${encodeURIComponent(
                      winningContestPolls[0].id,
                    )}`}
                    style={{
                      display: "inline-block",
                      marginTop: "0.3rem",
                      color: palette.link,
                      fontSize: "0.78rem",
                      fontWeight: 700,
                      textDecoration: "underline",
                      textUnderlineOffset: "3px",
                    }}
                  >
                    Voir le résultat du tirage
                  </Link>
                </div>
              ) : null}
            </details>
          )
        ) : null}

        {infoSectionBlock}
      </div>

      {!loading && !error && eventId && scene !== "finished" ? (
        <footer
          style={{
            flexShrink: 0,
            padding: "1rem clamp(1rem, 4vw, 2rem) 1.35rem",
            textAlign: "center",
            borderTop: `1px solid ${palette.headerBorder}`,
            background: palette.footerBg,
            backdropFilter: "blur(8px)",
          }}
        >
          <p
            style={{
              margin: 0,
              fontSize: "clamp(0.88rem, 2.8vw, 1rem)",
              fontWeight: 500,
              color: palette.muted,
              lineHeight: 1.5,
              maxWidth: "28rem",
              marginLeft: "auto",
              marginRight: "auto",
            }}
          >
            {piedEncouragement}
          </p>
        </footer>
      ) : null}
    </main>
    </>
  );
}
