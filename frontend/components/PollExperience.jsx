"use client";

import Link from "next/link";
import dynamic from "next/dynamic";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { flushSync } from "react-dom";
import { io } from "socket.io-client";
import { getOrCreateVoterSessionId } from "@/lib/votes/voter-session";
const RankingBallot = dynamic(
  () =>
    import("@/components/participant/RankingBallot").then(
      (mod) => mod.RankingBallot,
    ),
  { ssr: false },
);
const OpenContributionBallot = dynamic(
  () =>
    import("@/components/participant/OpenContributionBallot").then(
      (mod) => mod.OpenContributionBallot,
    ),
  { ssr: false },
);
const RatingScaleBallot = dynamic(
  () =>
    import("@/components/participant/RatingScaleBallot").then(
      (mod) => mod.RatingScaleBallot,
    ),
  { ssr: false },
);
const RankingResultsBlock = dynamic(
  () =>
    import("@/components/results/LotAResults").then(
      (mod) => mod.RankingResultsBlock,
    ),
  { ssr: false },
);
const RatingResultsBlock = dynamic(
  () =>
    import("@/components/results/LotAResults").then(
      (mod) => mod.RatingResultsBlock,
    ),
  { ssr: false },
);
const OpenTextResultsBlock = dynamic(
  () =>
    import("@/components/results/LotBResults").then(
      (mod) => mod.OpenTextResultsBlock,
    ),
  { ssr: false },
);
const WordCloudResultsBlock = dynamic(
  () =>
    import("@/components/results/LotBResults").then(
      (mod) => mod.WordCloudResultsBlock,
    ),
  { ssr: false },
);
import { isRankingType, isRatingType } from "@/lib/ratingRanking";
import {
  chronoRestantSecondes,
  formatCountdownVerbose,
  syncQuestionTimerClockOffset,
} from "@/lib/chronoFormat";
import {
  buildJoinRoomShellStyle,
  createJoinRoomPalette,
  glassPanelStyle,
  joinRoomAccent,
  joinRoomOverlayAlpha,
  resolveJoinRoomIsDark,
} from "@/lib/joinRoomVisual";
import {
  estPollNotation,
  optionsNotationOrdonnees,
} from "@/lib/notationPoll";
import { resolveApiAssetUrlNullable } from "@/lib/assetUrl";
import { API_URL, SOCKET_URL } from "@/lib/config";
import { recordAccountParticipationAfterAcceptedVote } from "@/lib/accountEventParticipation";
import {
  refreshAuthSession,
  useAuthMe,
} from "@/components/navigation/useAuthMe";
import {
  LIVE_UX_BODY_POLL_NO_POLL_SLUG,
  LIVE_UX_BODY_POLL_WAITING,
  LIVE_UX_LABEL_VOTE_CONFIRMED,
  LIVE_UX_STATE,
  getClosedParticipantTitle,
  getLiveStateLabel,
  getLiveStatePresentation,
  getLiveStateTone,
} from "@/lib/liveStateUx";
import {
  normalizeLiveAxes,
  normalizePollJson,
} from "@/lib/normalizeLivePayload";
import {
  extractParticipantErrorCode,
  formatQuizRevealParticipantFeedback,
  getParticipantFormNotice,
  getParticipantFullLabel,
  getParticipantOfflineLabel,
  formatAutoRevealCountdownLabel,
  getAutoRevealCountdownSec,
  getParticipantResultsBlockTitle,
  getParticipantResultsOptionBadgeLabel,
  getResultsLeadTieInfo,
  isAutoRevealCountdownPending,
  isParticipantVoteSessionOpen,
  mergePollJsonPreservingQuizReveal,
  resolveParticipantTopStripLabel,
  shouldApplyEventLivePollToExperience,
  shouldApplySocketLiveUpdateToArchiveLookup,
  shouldAwaitPinnedArchivePoll,
  shouldClearPollLoadingAfterFetch,
  shouldPollApplyParentPollSnapshot,
  shouldPollFetchEventMetaBranding,
  shouldPollOpenOwnSocket,
  shouldShowPollOfflineBanner,
  shouldPollShowStandaloneArchiveResults,
  shouldRevealQuizAnswerToParticipant,
  shouldShowActiveVotingInstruction,
  shouldShowParticipantFullUi,
  shouldShowParticipantLiveResultsBlock,
  shouldShowParticipantResultStats,
} from "@/lib/participantLiveFlow";
import {
  CONTEST_AWAITING_DRAW_LABEL,
  CONTEST_PUBLIC_WINNERS_ANNOUNCE_TITLE,
  CONTEST_WINNER_SELF_CONGRATS,
  LEAD_COLLECTION_CLOSED_MESSAGE,
  LEAD_SUBMIT_SUCCESS_MESSAGE,
  canSubmitLeadCapture,
  getContestParticipantPhaseLabel,
  getLeadClosedParticipantMessage,
  isLeadCrmPoll,
  leadDraftStorageKey,
  leadSubmittedStorageKey,
  shouldShowClosedAwaitingResultsCard,
  shouldShowLeadCaptureForm,
} from "@/lib/leadContestLiveFlow";
import {
  emptyAnswersForDefinition,
  parseAnswersDraft,
  resolveParticipantFormDefinition,
  serializeAnswersDraft,
  validateFormAnswers,
} from "@/lib/forms";
const FormRenderer = dynamic(
  () => import("@/components/forms/FormRenderer").then((mod) => mod.FormRenderer),
  { ssr: false },
);
import { PollQuestionDescription } from "@/components/PollQuestionDescription";
import {
  clearParticipantRepetitionMarkers,
  collectStartRealPollIds,
  readStoredEventMode,
  shouldClearParticipantMarkersAfterEventMode,
  readParticipationResetPollId,
  shouldReconcileLocalMarkersWithServer,
  votedOptionsLocalStorageKey,
  votedPollLocalStorageKey,
  writeStoredEventMode,
} from "@/lib/startRealResetClient";
import {
  buildJoinPollCardSurfaces,
  getLiveStateVisualTokens,
  mergeCardBorderWithAccent,
  stateBadgeTypography,
} from "@/lib/liveStateVisual";
import { ExperienceHeader } from "@/components/navigation/ExperienceHeader";
import { PublicTestWaitingPanel } from "@/components/PublicTestWaitingPanel";
import { formatTestModeVoteCountLabel } from "@/lib/testModeResultsMask";
import { useEventMode } from "@/lib/useEventMode";
import {
  exchangeRehearsalAccess,
  isPublicTestLockedHttpResponse,
  participantFetchInit,
  resolveRehearsalTokenForSlug,
} from "@/lib/publicTestParticipation";

const API_POLLS = `${API_URL}/polls`;

/**
 * Enregistrement compte après vote accepté — hors chemin critique du vote.
 * @param {{
 *   authReady: boolean;
 *   isAuthed: boolean;
 *   userId?: string | null;
 *   pollId: string;
 *   voterSessionId: string;
 *   eventId?: string | null;
 * }} input
 */
function scheduleAccountParticipationAfterAcceptedVote(input) {
  void (async () => {
    let isAuthed = Boolean(input.isAuthed);
    let userId =
      typeof input.userId === "string" && input.userId.trim()
        ? input.userId.trim()
        : "";
    if (!input.authReady) {
      try {
        const snap = await refreshAuthSession();
        isAuthed = Boolean(snap?.user);
        userId =
          snap?.user && typeof snap.user.id === "string"
            ? snap.user.id.trim()
            : "";
      } catch {
        return;
      }
    }
    if (!isAuthed) return;
    await recordAccountParticipationAfterAcceptedVote({
      isAuthed: true,
      userId,
      pollId: input.pollId,
      voterSessionId: input.voterSessionId,
      eventId: input.eventId,
    });
  })();
}

/** @param {number | null | undefined} x */
function formatNotationMoyenneUneDecimale(x) {
  if (x == null || Number.isNaN(x)) return "—";
  return x.toLocaleString("fr-FR", {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });
}

/** @param {string} pollId */
function cleVotePourPoll(pollId) {
  return votedPollLocalStorageKey(pollId);
}
/** @param {string} pollId */
function cleOptionsVotePourPoll(pollId) {
  return votedOptionsLocalStorageKey(pollId);
}

function contestEligibleCountFromPoll(poll) {
  const opts = Array.isArray(poll?.options) ? poll.options : [];
  const triggerId = String(poll?.leadTriggerOptionId || "");
  if (!triggerId) return 0;
  const trigger = opts.find((o) => String(o?.id || "") === triggerId);
  return Number(trigger?.voteCount ?? trigger?.votes ?? 0) || 0;
}

/**
 * Normalise liveState API/socket (ne collapse plus en finished|voting|waiting).
 * @param {string | null | undefined} liveState
 */
function normalizeLiveScene(liveState) {
  const ls = String(liveState || "").toLowerCase().trim();
  return ls || null;
}

/**
 * Carte « vote clos, résultats pas encore à la salle » — teintée par l’accent événement.
 * Merci uniquement si le participant a voté (A2).
 * Concours : « Tirage au sort à venir » (pas « résultats »).
 * @param {{
 *   accent: string;
 *   isDark: boolean;
 *   hasVoted?: boolean;
 *   awaitingLabel?: string | null;
 * }} props
 */
function CarteVoteTermineAttenteResultats({
  accent,
  isDark,
  hasVoted = false,
  awaitingLabel = null,
  confirmedLabel = LIVE_UX_LABEL_VOTE_CONFIRMED,
  closedTitle = null,
  finishedLabel = "VOTE TERMINÉ",
  /** Secondes restantes (SoT autoRevealShowResultsAt) — null = attente soft sans décompte. */
  countdownSec = null,
}) {
  const a = joinRoomAccent(accent);
  const isContestAwait = Boolean(awaitingLabel);
  const hasCountdown =
    typeof countdownSec === "number" && Number.isFinite(countdownSec);
  const title = hasCountdown
    ? finishedLabel
    : isContestAwait
      ? hasVoted
        ? confirmedLabel
        : awaitingLabel
      : hasVoted
        ? confirmedLabel
        : closedTitle || getClosedParticipantTitle(false);
  const body = hasCountdown
    ? formatAutoRevealCountdownLabel(countdownSec)
    : isContestAwait
      ? hasVoted
        ? awaitingLabel
        : null
      : "Les résultats s’afficheront ici quand ce sera le moment";
  return (
    <>
      <style>
        {`
          @keyframes avote-attente-pulse {
            0%, 100% { opacity: 1; box-shadow: 0 0 0 0 color-mix(in srgb, ${a} 40%, transparent); }
            50% { opacity: 0.97; box-shadow: 0 0 0 8px transparent; }
          }
          @keyframes avote-dot-fade {
            0%, 80%, 100% { opacity: 0.25; }
            40% { opacity: 1; }
          }
        `}
      </style>
      <div
        role="status"
        aria-live="polite"
        style={{
          marginBottom: "1.25rem",
          padding: "1.35rem 1.5rem",
          borderRadius: "16px",
          border: `1px solid color-mix(in srgb, ${a} 42%, transparent)`,
          background: isDark
            ? `color-mix(in srgb, ${a} 22%, rgba(15, 23, 42, 0.88))`
            : `color-mix(in srgb, ${a} 16%, #ffffff)`,
          animation: "avote-attente-pulse 2.4s ease-in-out infinite",
        }}
      >
        {hasCountdown && hasVoted ? (
          <p
            style={{
              margin: "0 0 0.55rem 0",
              fontSize: "0.92rem",
              fontWeight: 700,
              color: isDark ? "rgba(187, 247, 208, 0.95)" : "#166534",
            }}
          >
            {confirmedLabel}
          </p>
        ) : null}
        <h3
          style={{
            margin: "0 0 0.5rem 0",
            fontSize: "1.2rem",
            fontWeight: 800,
            color: a,
            letterSpacing: "-0.02em",
          }}
        >
          {title}
        </h3>
        {body ? (
        <p
          style={{
            margin: 0,
            fontSize: hasCountdown ? "1.15rem" : "0.98rem",
            color: isDark ? "rgba(226, 232, 240, 0.92)" : "#334155",
            fontWeight: hasCountdown ? 800 : 500,
            lineHeight: 1.45,
            fontVariantNumeric: hasCountdown ? "tabular-nums" : undefined,
          }}
        >
          {body}
          {!isContestAwait && !hasCountdown ? (
          <span
            aria-hidden
            style={{
              display: "inline-block",
              marginLeft: "0.15em",
              fontWeight: 800,
            }}
          >
            <span
              style={{
                animation: "avote-dot-fade 1.2s ease-in-out infinite",
              }}
            >
              .
            </span>
            <span
              style={{
                animation: "avote-dot-fade 1.2s ease-in-out infinite",
                animationDelay: "0.2s",
              }}
            >
              .
            </span>
            <span
              style={{
                animation: "avote-dot-fade 1.2s ease-in-out infinite",
                animationDelay: "0.4s",
              }}
            >
              .
            </span>
          </span>
          ) : null}
        </p>
        ) : null}
      </div>
    </>
  );
}

/** @param {Record<string, unknown> | null | undefined} tm */
/**
 * @param {{
 *   getPollUrl: () => string;
 *   titrePage: string;
 *   retourHref?: string;
 *   retourLabel?: string;
 *   slugPublic?: string | null;
 *   embedded?: boolean — Salle `/join` : panneau sans shell ni navigation
 *   archiveLookup?: boolean — `/p?poll=` consultation historique / fiche résultat
 *   parentSocketOnline?: boolean | null — connectivité Join (embedded)
 *   parentLiveRevision?: number — bump Join à chaque event_live / reconnect
 *   parentPollSnapshot?: object | null — poll_updated relayé par le socket Join
 *   parentPollRevision?: number — bump quand un snapshot peer arrive
 *   pinnedPollId?: string | null — id attendu (SS / `/p?poll=`) ; refuse snapshots étrangers
 *   parentEventId?: string | null;
 *   parentLiveState?: string | null;
 *   parentVoteState?: string | null;
 *   parentDisplayState?: string | null;
 *   parentIsLocked?: boolean | null;
 *   parentPrimaryColor?: string | null;
 *   parentThemeMode?: string | null;
 *   parentOverlayStrength?: string | null;
 *   suppressResults?: boolean — V1.1 article embed : jamais de barres / archive / révélation (V1.2)
 *   variant?: "default" | "article" — styles / clôture densifiés (Journal uniquement)
 *   siblingResultsAvailable?: boolean — article : un bloc résultats public existe pour ce poll
 *   onUnavailable?: (() => void) | null — article : masquer le bloc si poll non exposable / 404
 *   onDeferToSiblingResults?: (() => void) | null — article : clôturée + résultats → masque le wrapper
 * }} props
 */
export function PollExperience({
  getPollUrl,
  titrePage,
  retourHref = "/",
  retourLabel = "← Retour",
  slugPublic = null,
  embedded = false,
  archiveLookup = false,
  pinnedPollId = null,
  parentSocketOnline = null,
  parentLiveRevision = 0,
  parentParticipationRecheckRevision = 0,
  parentPollSnapshot = null,
  parentPollRevision = 0,
  parentEventId = null,
  parentLiveState = null,
  parentVoteState = null,
  parentDisplayState = null,
  parentIsLocked = null,
  parentPrimaryColor = null,
  parentThemeMode = null,
  parentOverlayStrength = null,
  suppressResults = false,
  variant = "default",
  siblingResultsAvailable = false,
  onUnavailable = null,
  onDeferToSiblingResults = null,
}) {
  const isArticleVariant = variant === "article";
  const [poll, setPoll] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  /**
   * Salle embedded : Join a déjà échangé ?reh=. Standalone /p : attendre
   * exchangeRehearsalAccess avant le 1er GET (évite 403 flash cookie-only).
   */
  const [rehearsalReady, setRehearsalReady] = useState(() => Boolean(embedded));
  const [pollFetch404Slug, setPollFetch404Slug] = useState(false);
  const [participationLocked, setParticipationLocked] = useState(false);
  const [waitingStartsAt, setWaitingStartsAt] = useState(
    /** @type {string | null} */ (null),
  );
  const [waitingMessage, setWaitingMessage] = useState(
    /** @type {string | null} */ (null),
  );
  const [activePollIdFromSlug, setActivePollIdFromSlug] = useState(
    /** @type {string | null} */ (null),
  );
  /** voting | results | waiting | finished | paused | null */
  const [liveScene, setLiveScene] = useState(null);
  const [eventId, setEventId] = useState(null);
  /** Contexte événement quand le JSON poll manque (ex. socket sans payload.poll après fin de chrono) */
  const [eventVoteStateUi, setEventVoteStateUi] = useState(null);
  const [eventDisplayStateUi, setEventDisplayStateUi] = useState(null);

  const [voteError, setVoteError] = useState(null);
  /** SINGLE_CHOICE */
  const [selectedOptionId, setSelectedOptionId] = useState(null);
  /** MULTIPLE_CHOICE */
  const [selectedOptionIds, setSelectedOptionIds] = useState([]);
  const [voteSubmitting, setVoteSubmitting] = useState(false);
  const [aDejaVoteEnStockage, setADejaVoteEnStockage] = useState(false);
  const [participationRecheckRevision, setParticipationRecheckRevision] =
    useState(0);
  const standaloneHadSocketRef = useRef(false);
  const testMarkerCheckedPollIdRef = useRef(/** @type {string | null} */ (null));
  const [votedOptionIdsEnStockage, setVotedOptionIdsEnStockage] = useState([]);
  const [merciPourVote, setMerciPourVote] = useState(false);
  const [showLeadForm, setShowLeadForm] = useState(false);
  /** @type {[Record<string, unknown>, Function]} */
  const [leadAnswers, setLeadAnswers] = useState({});
  /** @type {[Record<string, string>, Function]} */
  const [leadFieldErrors, setLeadFieldErrors] = useState({});
  const [leadSubmitting, setLeadSubmitting] = useState(false);
  const [leadSuccess, setLeadSuccess] = useState(false);
  const [leadError, setLeadError] = useState(null);
  const [contestPublicWinners, setContestPublicWinners] = useState([]);
  const [isContestWinnerMe, setIsContestWinnerMe] = useState(false);
  const [storageVerifie, setStorageVerifie] = useState(false);
  /** Barres résultats : anim 0% → % après paint */
  const [resultsBarsAnimated, setResultsBarsAnimated] = useState(false);
  const [chronoTick, setChronoTick] = useState(0);
  /** Tick 1 s pour le décompte auto-reveal (SoT autoRevealShowResultsAt). */
  const [autoRevealTick, setAutoRevealTick] = useState(0);

  /** Identité salle /join (continuité visuelle sur /p) */
  const [eventTitleFromApi, setEventTitleFromApi] = useState(null);
  const [roomLogoUrl, setRoomLogoUrl] = useState(null);
  const [roomBackgroundUrl, setRoomBackgroundUrl] = useState(null);
  const [roomPrimaryColor, setRoomPrimaryColor] = useState(null);
  const [roomThemeMode, setRoomThemeMode] = useState(null);
  const [roomOverlayStrength, setRoomOverlayStrength] = useState(null);
  const [roomSolidBackgroundColor, setRoomSolidBackgroundColor] =
    useState(null);
  const [prefersDark, setPrefersDark] = useState(true);

  const [eventModeUi, setEventModeUi] = useState({
    isLiveConsumed: null,
    isLocked: null,
  });
  /** null = pas encore branché ; false = drop socket */
  const [socketOnline, setSocketOnline] = useState(/** @type {boolean | null} */ (null));
  /** FULL local après LIMIT_REACHED / EVENT_LOCKED sur vote */
  const [roomFullLocal, setRoomFullLocal] = useState(false);
  const prevIsLiveConsumedPollRef = useRef(/** @type {boolean | null} */ (null));

  const eventMode = useEventMode(poll);
  const eventModeFromSocket = useEventMode(eventModeUi);
  const isTestModeEffective = eventMode.isTestMode || eventModeFromSocket.isTestMode;

  const { ready: authReady, isAuthed, user: authUser } = useAuthMe();
  const voteLockRef = useRef(false);
  /** True si GET /events/slug a renvoyé 404 — évite d’écraser l’erreur avec un message « en attente » */
  const evenementInvalideRef = useRef(false);
  /** Annule le fetch GET /p/:slug si la régie (socket) a déjà poussé un état plus récent → évite flicker 404→poll */
  const loadPollAbortRef = useRef(/** @type {AbortController | null} */ (null));
  /** Invalide les réponses GET périmées (y compris silent) face à poll_updated / snapshot Join. */
  const loadPollGenerationRef = useRef(0);
  const finChronoRefetchEffectueRef = useRef(false);
  const chronoClockSlotRef = useRef({
    offsetMs: 0,
    serverNow: /** @type {string | null} */ (null),
    startedAt: /** @type {string | null} */ (null),
  });
  const pollId = poll?.id ?? null;

  const loadEventMetaForBranding = useCallback(async () => {
    const slugToFetch =
      (typeof slugPublic === "string" && slugPublic.trim()) ||
      (typeof poll?.eventSlug === "string" && poll.eventSlug.trim()) ||
      null;

    if (!slugToFetch) {
      if (!slugPublic) evenementInvalideRef.current = false;
      return;
    }

    if (slugPublic) evenementInvalideRef.current = false;

    try {
      const reh =
        typeof window !== "undefined"
          ? resolveRehearsalTokenForSlug(
              slugToFetch,
              window.location.search,
            )
          : null;
      const res = await fetch(
        `${API_URL}/events/slug/${encodeURIComponent(slugToFetch)}`,
        participantFetchInit(reh, { cache: "no-store" }),
      );

      if (res.status === 404) {
        if (slugPublic) {
          evenementInvalideRef.current = true;
          setError("Événement introuvable.");
          setEventId(null);
          setActivePollIdFromSlug(null);
        }
        return;
      }
      if (res.status === 403) {
        const lockedBody = await res.json().catch(() => ({}));
        if (isPublicTestLockedHttpResponse(res.status, lockedBody)) {
          setParticipationLocked(true);
          setWaitingStartsAt(
            typeof lockedBody.startsAt === "string"
              ? lockedBody.startsAt
              : null,
          );
          setWaitingMessage(
            typeof lockedBody.message === "string"
              ? lockedBody.message
              : typeof lockedBody.error === "string"
                ? lockedBody.error
                : null,
          );
          setError(null);
          setPoll(null);
          return;
        }
        if (slugPublic) setError(`Erreur ${res.status}`);
        return;
      }
      if (!res.ok) {
        if (slugPublic) setError(`Erreur ${res.status}`);
        return;
      }
      const meta = await res.json();
      if (meta.participationLocked === true) {
        setParticipationLocked(true);
        setWaitingStartsAt(
          typeof meta.startsAt === "string" ? meta.startsAt : null,
        );
        setWaitingMessage(
          typeof meta.message === "string" ? meta.message : null,
        );
        setError(null);
        setPoll(null);
        if (meta.id) setEventId(meta.id);
        return;
      }
      setParticipationLocked(false);
      setWaitingStartsAt(null);
      setWaitingMessage(null);
      setEventId(meta.id);
      if (typeof meta.activePollId === "string" && meta.activePollId.trim()) {
        setActivePollIdFromSlug(meta.activePollId.trim());
      } else {
        setActivePollIdFromSlug(null);
      }
      /**
       * Lot 6 — fiche `/p?poll=` : ne pas appliquer les axes live de l’événement
       * courant (WAITING / FINISHED) avant le GET poll ciblé — cause du flash
       * d’état intermédiaire (« Ça va bientôt commencer » / clôture) avant les résultats.
       */
      if (!archiveLookup) {
        setLiveScene(meta.liveState ?? null);
        setEventVoteStateUi(
          typeof meta.voteState === "string"
            ? meta.voteState.toLowerCase()
            : null,
        );
        setEventDisplayStateUi(
          typeof meta.displayState === "string"
            ? meta.displayState.toLowerCase()
            : null,
        );
      }
      if (typeof meta.isLocked === "boolean" && !archiveLookup) {
        setEventModeUi((prev) => ({
          ...prev,
          isLocked: meta.isLocked,
        }));
        setRoomFullLocal(Boolean(meta.isLocked));
      }

      setEventTitleFromApi(
        typeof meta.title === "string" && meta.title.trim()
          ? meta.title.trim()
          : null,
      );
      const lu = meta.logoUrl;
      setRoomLogoUrl(
        typeof lu === "string" && lu.trim()
          ? resolveApiAssetUrlNullable(lu.trim())
          : null,
      );
      const bu = meta.backgroundUrl;
      setRoomBackgroundUrl(
        typeof bu === "string" && bu.trim()
          ? resolveApiAssetUrlNullable(bu.trim())
          : null,
      );
      const pc = meta.primaryColor;
      setRoomPrimaryColor(
        typeof pc === "string" && /^#[0-9A-Fa-f]{6}$/.test(pc.trim())
          ? pc.trim()
          : null,
      );
      const tm = meta.themeMode;
      setRoomThemeMode(
        typeof tm === "string" && tm.trim() ? tm.trim().toLowerCase() : null,
      );
      const os = meta.backgroundOverlayStrength;
      setRoomOverlayStrength(
        typeof os === "string" && os.trim() ? os.trim().toLowerCase() : null,
      );
      const rbc = meta.roomBackgroundColor;
      setRoomSolidBackgroundColor(
        typeof rbc === "string" && /^#[0-9A-Fa-f]{6}$/.test(rbc.trim())
          ? rbc.trim()
          : null,
      );
    } catch {
      if (slugPublic) {
        setError("Impossible de joindre l’API (port 4000 ?).");
      }
    }
  }, [slugPublic, poll?.eventSlug, archiveLookup]);

  useEffect(() => {
    if (!shouldPollFetchEventMetaBranding({ embedded })) return;
    void loadEventMetaForBranding();
  }, [embedded, loadEventMetaForBranding]);

  /** Article embed : poll 404 / non exposable → masquer le bloc (pas d’erreur visuelle). */
  useEffect(() => {
    if (typeof onUnavailable !== "function") return;
    if (!suppressResults) return;
    if (loading) return;
    if (pollFetch404Slug || (!poll && error)) {
      onUnavailable();
    }
  }, [
    onUnavailable,
    suppressResults,
    loading,
    pollFetch404Slug,
    poll,
    error,
  ]);

  /** Salle : branding + axes live fournis par Join — pas de 2ᵉ GET slug. */
  useEffect(() => {
    if (!embedded) return;
    if (typeof parentEventId === "string" && parentEventId.trim()) {
      setEventId(parentEventId.trim());
    }
    if (parentLiveState != null) {
      setLiveScene(normalizeLiveScene(parentLiveState));
    }
    if (typeof parentVoteState === "string") {
      setEventVoteStateUi(parentVoteState.toLowerCase());
    } else if (parentVoteState == null) {
      /* keep */
    }
    if (typeof parentDisplayState === "string") {
      setEventDisplayStateUi(parentDisplayState.toLowerCase());
    }
    if (typeof parentIsLocked === "boolean") {
      setEventModeUi((prev) => ({ ...prev, isLocked: parentIsLocked }));
      setRoomFullLocal(parentIsLocked);
    }
    if (
      typeof parentPrimaryColor === "string" &&
      /^#[0-9A-Fa-f]{6}$/.test(parentPrimaryColor.trim())
    ) {
      setRoomPrimaryColor(parentPrimaryColor.trim());
    }
    if (typeof parentThemeMode === "string" && parentThemeMode.trim()) {
      setRoomThemeMode(parentThemeMode.trim().toLowerCase());
    }
    if (
      typeof parentOverlayStrength === "string" &&
      parentOverlayStrength.trim()
    ) {
      setRoomOverlayStrength(parentOverlayStrength.trim().toLowerCase());
    }
  }, [
    embedded,
    parentEventId,
    parentLiveState,
    parentVoteState,
    parentDisplayState,
    parentIsLocked,
    parentPrimaryColor,
    parentThemeMode,
    parentOverlayStrength,
    parentLiveRevision,
  ]);

  useEffect(() => {
    if (typeof window === "undefined") return undefined;
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const fn = () => setPrefersDark(mq.matches);
    fn();
    mq.addEventListener("change", fn);
    return () => mq.removeEventListener("change", fn);
  }, []);

  useEffect(() => {
    setMerciPourVote(false);
    setVotedOptionIdsEnStockage([]);
    setShowLeadForm(false);
    setLeadSuccess(false);
    setLeadError(null);
    setLeadAnswers({});
    setLeadFieldErrors({});
    if (!pollId) {
      setStorageVerifie(true);
      return;
    }
    try {
      if (typeof window !== "undefined") {
        const marqueur = window.localStorage.getItem(cleVotePourPoll(pollId));
        const aVote = marqueur === "true" || marqueur === "1";
        setADejaVoteEnStockage(aVote);
        if (!aVote) {
          const sessionId = getOrCreateVoterSessionId();
          if (sessionId) {
            const rehSlug =
              (typeof slugPublic === "string" && slugPublic.trim()) || null;
            const reh =
              rehSlug
                ? resolveRehearsalTokenForSlug(rehSlug, window.location.search)
                : null;
            void fetch(
              `${API_POLLS}/${encodeURIComponent(pollId)}/participation-status?voterSessionId=${encodeURIComponent(sessionId)}`,
              participantFetchInit(reh, { cache: "no-store" }),
            )
              .then((res) => (res.ok ? res.json() : null))
              .then((body) => {
                if (!body?.participated) return;
                try {
                  window.localStorage.setItem(cleVotePourPoll(pollId), "true");
                } catch {
                  // ignore
                }
                setADejaVoteEnStockage(true);
              })
              .catch(() => {});
          }
        }
        const rawOpts = window.localStorage.getItem(cleOptionsVotePourPoll(pollId));
        const parsed = rawOpts ? JSON.parse(rawOpts) : [];
        /** @type {string[]} */
        let ids = [];
        if (Array.isArray(parsed)) {
          ids = parsed
            .map((x) => String(x || "").trim())
            .filter(Boolean);
          setVotedOptionIdsEnStockage(ids);
          setSelectedOptionIds(ids);
          setSelectedOptionId(ids[0] || null);
        }
        const voterSessionId = getOrCreateVoterSessionId();
        const submittedKey = leadSubmittedStorageKey(pollId, voterSessionId || "");
        const alreadySubmitted =
          window.sessionStorage.getItem(submittedKey) === "1";
        if (alreadySubmitted) {
          setLeadSuccess(true);
          setShowLeadForm(false);
        } else {
          // Draft chargé après résolution définition (effet dédié ci-dessous).
        }
      }
    } catch {
      // navigation privée, etc.
    } finally {
      setStorageVerifie(true);
    }
  }, [pollId]);

  useEffect(() => {
    if (!pollId || typeof window === "undefined") return undefined;
    const storedMode = readStoredEventMode(eventId, window.localStorage);
    const legacyReconcile = shouldReconcileLocalMarkersWithServer({
      isLiveConsumedNow: eventModeUi.isLiveConsumed,
      storedMode,
    });
    const replayOrReconnect =
      parentParticipationRecheckRevision > 0 || participationRecheckRevision > 0;
    let localMarker = false;
    try {
      const rawMarker = window.localStorage.getItem(cleVotePourPoll(pollId));
      localMarker = rawMarker === "true" || rawMarker === "1";
    } catch {
      localMarker = false;
    }
    const testReloadCheck =
      eventModeUi.isLiveConsumed === false &&
      testMarkerCheckedPollIdRef.current !== pollId &&
      localMarker;
    if (!legacyReconcile && !replayOrReconnect && !testReloadCheck) {
      return undefined;
    }
    if (testReloadCheck) {
      testMarkerCheckedPollIdRef.current = pollId;
    }
    const sessionId = getOrCreateVoterSessionId();
    if (!sessionId) return undefined;
    const rehSlug =
      (typeof slugPublic === "string" && slugPublic.trim()) || null;
    const reh = rehSlug
      ? resolveRehearsalTokenForSlug(rehSlug, window.location.search)
      : null;
    let cancelled = false;
    void fetch(
      `${API_POLLS}/${encodeURIComponent(pollId)}/participation-status?voterSessionId=${encodeURIComponent(sessionId)}`,
      participantFetchInit(reh, { cache: "no-store" }),
    )
      .then((res) => (res.ok ? res.json() : null))
      .then((body) => {
        if (cancelled || !body) return;
        if (body.participated) {
          try {
            window.localStorage.setItem(cleVotePourPoll(pollId), "true");
          } catch {
            // ignore
          }
          setADejaVoteEnStockage(true);
          return;
        }
        if (body.participated === false) {
          clearParticipantRepetitionMarkers({
            pollIds: [pollId],
            voterSessionId: sessionId,
            localStorage: window.localStorage,
            sessionStorage: window.sessionStorage,
            leadDraftKeyFn: leadDraftStorageKey,
            leadSubmittedKeyFn: leadSubmittedStorageKey,
          });
          setADejaVoteEnStockage(false);
          setVotedOptionIdsEnStockage([]);
          setMerciPourVote(false);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
      if (testReloadCheck && testMarkerCheckedPollIdRef.current === pollId) {
        testMarkerCheckedPollIdRef.current = null;
      }
    };
  }, [
    pollId,
    parentParticipationRecheckRevision,
    participationRecheckRevision,
    eventModeUi.isLiveConsumed,
    slugPublic,
    eventId,
  ]);

  // LOT-2 — rouvre le form Lead après refresh si vote déclencheur + pas encore soumis.
  useEffect(() => {
    if (!poll || !storageVerifie) return;
    if (!poll.leadEnabled || !poll.leadTriggerOptionId) return;
    if (leadSuccess) return;
    const triggerId = String(poll.leadTriggerOptionId);
    const hasTrigger = votedOptionIdsEnStockage.includes(triggerId);
    if (
      shouldShowLeadCaptureForm({
        leadEnabled: true,
        hasVotedTrigger: hasTrigger,
        leadSubmitted: leadSuccess,
      })
    ) {
      setShowLeadForm(true);
      setMerciPourVote(true);
    }
  }, [
    poll?.id,
    poll?.leadEnabled,
    poll?.leadTriggerOptionId,
    votedOptionIdsEnStockage,
    leadSuccess,
    storageVerifie,
  ]);

  const participantFormDefinition = useMemo(
    () =>
      poll?.leadEnabled ||
      String(poll?.type || "").toUpperCase() === "CONTEST_ENTRY"
        ? resolveParticipantFormDefinition(poll)
        : null,
    [
      poll?.id,
      poll?.type,
      poll?.leadEnabled,
      poll?.formDefinition,
      poll?.formTemplateKey,
    ],
  );

  // Init / restore draft answers when form definition is known.
  useEffect(() => {
    if (!pollId || !participantFormDefinition || leadSuccess) return;
    if (typeof window === "undefined") return;
    try {
      const voterSessionId = getOrCreateVoterSessionId();
      const raw = window.sessionStorage.getItem(
        leadDraftStorageKey(pollId, voterSessionId || ""),
      );
      setLeadAnswers(parseAnswersDraft(raw, participantFormDefinition));
      setLeadFieldErrors({});
    } catch {
      setLeadAnswers(emptyAnswersForDefinition(participantFormDefinition));
    }
  }, [pollId, participantFormDefinition, leadSuccess]);

  // Draft Lead en sessionStorage (refresh même onglet) — pas de localStorage durable.
  useEffect(() => {
    if (!pollId || !showLeadForm || leadSuccess) return;
    if (typeof window === "undefined") return;
    try {
      const voterSessionId = getOrCreateVoterSessionId();
      if (!voterSessionId) return;
      window.sessionStorage.setItem(
        leadDraftStorageKey(pollId, voterSessionId),
        serializeAnswersDraft(leadAnswers),
      );
    } catch {
      // ignore
    }
  }, [pollId, showLeadForm, leadSuccess, leadAnswers]);

  useEffect(() => {
    const type = String(poll?.type || "").toUpperCase();
    if (type === "RANKING") {
      void import("@/components/participant/RankingBallot");
      void import("@/components/results/LotAResults");
    } else if (type === "RATING") {
      void import("@/components/participant/RatingScaleBallot");
      void import("@/components/results/LotAResults");
    } else if (type === "OPEN_TEXT" || type === "WORD_CLOUD") {
      void import("@/components/participant/OpenContributionBallot");
      void import("@/components/results/LotBResults");
    }
    if (poll?.leadEnabled) {
      void import("@/components/forms/FormRenderer");
    }
  }, [poll?.type, poll?.leadEnabled]);

  useEffect(() => {
    setSelectedOptionId(null);
    setSelectedOptionIds([]);
  }, [pollId]);

  const loadPoll = useCallback(
    async (opts = {}) => {
      const silent = opts.silent === true;
      const generation = ++loadPollGenerationRef.current;

      // Toujours abort + generation : un GET silent périmé ne doit pas écraser
      // quizRevealed / RESULTS déjà appliqués depuis poll_updated (bug Salle vs Screen).
      loadPollAbortRef.current?.abort();
      const ac = new AbortController();
      loadPollAbortRef.current = ac;
      const signal = ac.signal;

      if (!silent) {
        setError(null);
        setPollFetch404Slug(false);
        setLoading(true);
      }

      try {
        const rehSlug =
          (typeof slugPublic === "string" && slugPublic.trim()) ||
          null;
        const reh =
          typeof window !== "undefined" && rehSlug
            ? resolveRehearsalTokenForSlug(
                rehSlug,
                window.location.search,
              )
            : null;
        const res = await fetch(
          getPollUrl(),
          participantFetchInit(reh, { cache: "no-store", signal }),
        );

        if (signal.aborted || generation !== loadPollGenerationRef.current) {
          return;
        }

        if (res.status === 404) {
          setPoll(null);
          if (slugPublic && evenementInvalideRef.current) {
            return;
          }
          if (slugPublic) {
            setError(null);
            setPollFetch404Slug(true);
          } else {
            setError("Ce sondage n’existe pas ou n’est plus actif.");
          }
          return;
        }
        if (res.status === 403) {
          const lockedBody = await res.json().catch(() => ({}));
          if (isPublicTestLockedHttpResponse(res.status, lockedBody)) {
            setParticipationLocked(true);
            setWaitingStartsAt(
              typeof lockedBody.startsAt === "string"
                ? lockedBody.startsAt
                : null,
            );
            setWaitingMessage(
              typeof lockedBody.message === "string"
                ? lockedBody.message
                : typeof lockedBody.error === "string"
                  ? lockedBody.error
                  : null,
            );
            setError(null);
            setPoll(null);
            setPollFetch404Slug(false);
            return;
          }
          throw new Error(`Erreur ${res.status}`);
        }
        if (!res.ok) {
          throw new Error(`Erreur ${res.status}`);
        }
        setParticipationLocked(false);
        setWaitingStartsAt(null);
        setWaitingMessage(null);
        const data = normalizePollJson(await res.json());

        if (signal.aborted || generation !== loadPollGenerationRef.current) {
          return;
        }

        const axes = normalizeLiveAxes(data);
        setLiveScene(normalizeLiveScene(axes.liveState));
        if (data.eventId) {
          setEventId(data.eventId);
        }
        if (axes.voteState) {
          setEventVoteStateUi(axes.voteState);
        }
        if (axes.displayState) {
          setEventDisplayStateUi(axes.displayState);
        }
        if (typeof axes.isLiveConsumed === "boolean") {
          setEventModeUi((prev) => ({
            ...prev,
            isLiveConsumed: axes.isLiveConsumed,
          }));
        }
        const applyPoll = () => {
          setPoll((prev) =>
            /** @type {any} */ (
              mergePollJsonPreservingQuizReveal(
                prev && typeof prev === "object"
                  ? /** @type {Record<string, unknown>} */ (prev)
                  : null,
                /** @type {Record<string, unknown>} */ (data),
              )
            ),
          );
          setVoteError(null);
        };
        if (silent) {
          flushSync(applyPoll);
        } else {
          applyPoll();
        }
        setPollFetch404Slug(false);
      } catch (e) {
        if (e?.name === "AbortError") {
          return;
        }
        if (generation !== loadPollGenerationRef.current) {
          return;
        }
        setPoll(null);
        setError(
          e.message ||
            "Impossible de charger le sondage (API sur le port 4000 ?)",
        );
      } finally {
        // Silent ou non : la génération courante doit toujours lever le spinner.
        // Sinon un load silent (bump Join) qui abort le 1er GET laisse « Chargement... ».
        if (
          shouldClearPollLoadingAfterFetch({
            generation,
            currentGeneration: loadPollGenerationRef.current,
          })
        ) {
          setLoading(false);
        }
      }
    },
    [getPollUrl, slugPublic],
  );

  /** Échange ?reh= avant le 1er GET /p (standalone) ; embedded = déjà fait par Join. */
  useEffect(() => {
    if (embedded) {
      setRehearsalReady(true);
      return;
    }
    let cancelled = false;
    setRehearsalReady(false);
    setLoading(true);
    (async () => {
      const slug =
        typeof slugPublic === "string" && slugPublic.trim()
          ? slugPublic.trim()
          : "";
      if (slug) {
        await exchangeRehearsalAccess(slug);
      }
      if (!cancelled) setRehearsalReady(true);
    })();
    return () => {
      cancelled = true;
    };
  }, [embedded, slugPublic]);

  useEffect(() => {
    if (!rehearsalReady) return;
    void loadPoll();
  }, [rehearsalReady, loadPoll]);

  /** Salle : sync question via GET /p quand Join bump la révision live (pas de 2ᵉ socket). */
  useEffect(() => {
    if (!embedded) return;
    if (!parentLiveRevision) return;
    void loadPoll({ silent: true });
  }, [embedded, parentLiveRevision, loadPoll]);

  /**
   * Salle : applique `poll_updated` relayé par Join (même io, join_poll) —
   * totaux peers en direct sans second socket ni attendre event_live.
   */
  useEffect(() => {
    if (!parentPollSnapshot || typeof parentPollSnapshot !== "object") return;
    const snap = normalizePollJson(
      /** @type {Record<string, unknown>} */ (parentPollSnapshot),
    );
    if (!snap?.id) return;
    if (
      !shouldPollApplyParentPollSnapshot({
        embedded,
        parentPollRevision,
        snapshotPollId: snap.id,
        expectedPollId: pinnedPollId,
      })
    ) {
      return;
    }
    // Snapshot socket = source plus fraîche que les GET silent en vol.
    loadPollGenerationRef.current += 1;
    loadPollAbortRef.current?.abort();
    const axes = normalizeLiveAxes(snap);
    setPoll((prev) =>
      /** @type {any} */ (
        mergePollJsonPreservingQuizReveal(
          prev && typeof prev === "object"
            ? /** @type {Record<string, unknown>} */ (prev)
            : null,
          /** @type {Record<string, unknown>} */ (snap),
        )
      ),
    );
    setLoading(false);
    setError(null);
    setPollFetch404Slug(false);
    if (axes.liveState) {
      setLiveScene(normalizeLiveScene(axes.liveState));
    }
    if (axes.voteState) {
      setEventVoteStateUi(axes.voteState);
    }
    if (axes.displayState) {
      setEventDisplayStateUi(axes.displayState);
    }
    if (typeof snap.eventId === "string" && snap.eventId.trim()) {
      setEventId(String(snap.eventId).trim());
    }
    if (axes.isLiveConsumed != null || axes.isLocked != null) {
      if (typeof axes.isLiveConsumed === "boolean") {
        const eid =
          typeof snap.eventId === "string" && snap.eventId.trim()
            ? snap.eventId.trim()
            : eventId;
        const storedMode =
          typeof window !== "undefined"
            ? readStoredEventMode(eid, window.localStorage)
            : null;
        if (
          shouldClearParticipantMarkersAfterEventMode({
            wasTestMode: prevIsLiveConsumedPollRef.current === false,
            storedMode,
            isLiveConsumedNow: axes.isLiveConsumed,
          })
        ) {
          clearParticipantRepetitionMarkers({
            pollIds: collectStartRealPollIds({
              extraIds: [pollId, pinnedPollId],
            }),
            voterSessionId: getOrCreateVoterSessionId(),
            localStorage:
              typeof window !== "undefined" ? window.localStorage : null,
            sessionStorage:
              typeof window !== "undefined" ? window.sessionStorage : null,
            leadDraftKeyFn: leadDraftStorageKey,
            leadSubmittedKeyFn: leadSubmittedStorageKey,
          });
          setADejaVoteEnStockage(false);
          setVotedOptionIdsEnStockage([]);
        }
        prevIsLiveConsumedPollRef.current = axes.isLiveConsumed;
        if (
          typeof window !== "undefined" &&
          eid &&
          !(
            axes.isLiveConsumed === true &&
            shouldReconcileLocalMarkersWithServer({
              isLiveConsumedNow: true,
              storedMode,
            })
          )
        ) {
          writeStoredEventMode(eid, axes.isLiveConsumed, window.localStorage);
        }
      }
      setEventModeUi((prev) => ({
        isLiveConsumed:
          axes.isLiveConsumed != null ? axes.isLiveConsumed : prev.isLiveConsumed,
        isLocked: axes.isLocked != null ? axes.isLocked : prev.isLocked,
      }));
    }
  }, [embedded, parentPollRevision, parentPollSnapshot, pinnedPollId]);

  useEffect(() => {
    return () => {
      loadPollAbortRef.current?.abort();
      loadPollAbortRef.current = null;
    };
  }, []);

  useEffect(() => {
    finChronoRefetchEffectueRef.current = false;
  }, [pollId]);

  const chronometreApi = poll?.questionTimer;
  useEffect(() => {
    if (!chronometreApi?.running || chronometreApi.isPaused) return;
    const id = setInterval(() => setChronoTick((k) => k + 1), 1000);
    return () => clearInterval(id);
  }, [
    chronometreApi?.running,
    chronometreApi?.isPaused,
    chronometreApi?.startedAt,
  ]);

  const secondesChronoVote = useMemo(() => {
    void chronoTick;
    const offset = syncQuestionTimerClockOffset(
      chronometreApi ?? null,
      chronoClockSlotRef.current,
    );
    return chronoRestantSecondes(chronometreApi ?? null, Date.now(), offset);
  }, [chronometreApi, chronoTick]);

  useEffect(() => {
    const sessionVoteOuverte =
      (typeof poll?.eventVoteState === "string"
        ? poll.eventVoteState.toLowerCase() === "open"
        : liveScene === "voting") && poll?.status === "ACTIVE";
    if (!sessionVoteOuverte) return;
    if (secondesChronoVote == null) return;
    if (secondesChronoVote >= 1) return;
    if (finChronoRefetchEffectueRef.current) return;
    finChronoRefetchEffectueRef.current = true;
    void loadPoll({ silent: true });
  }, [liveScene, poll?.eventVoteState, poll?.status, secondesChronoVote, loadPoll]);

  /**
   * Socket autonome : uniquement `/p` standalone.
   * En Salle (`embedded`), Join possède le seul `io()` ; Poll se sync via parentLiveRevision + GET /p.
   */
  useEffect(() => {
    if (!shouldPollOpenOwnSocket({ embedded, archiveLookup })) {
      setSocketOnline(
        typeof parentSocketOnline === "boolean" ? parentSocketOnline : null,
      );
      return undefined;
    }

    const eid = eventId;
    const pid = pollId;

    if (!eid && !pid) return undefined;

    const socket = io(SOCKET_URL, {
      transports: ["websocket", "polling"],
    });

    function rejoindreSalles() {
      setSocketOnline(true);
      if (standaloneHadSocketRef.current) {
        setParticipationRecheckRevision((n) => n + 1);
      }
      standaloneHadSocketRef.current = true;
      if (eid) socket.emit("join_event", eid);
      if (pid) socket.emit("join_poll", pid);
    }

    function onDisconnect() {
      setSocketOnline(false);
    }

    function onEventLiveUpdated(payload) {
      if (!payload || !eid || String(payload.eventId) !== String(eid)) {
        return;
      }
      /**
       * Lot 6 — fiche archive `/p?poll=` : ne pas abort le GET ciblé ni lever le
       * spinner tant que le poll épinglé n’est pas chargé (évite flash WAITING/FINISHED).
       */
      const payloadPollIdEarly =
        payload.poll && typeof payload.poll === "object"
          ? String(
              /** @type {{ id?: unknown }} */ (payload.poll).id || "",
            ).trim()
          : "";
      if (
        !shouldApplySocketLiveUpdateToArchiveLookup({
          archiveLookup,
          pinnedPollId,
          payloadPollId: payloadPollIdEarly || null,
        })
      ) {
        // Fiche archive : laisser le GET ?poll= terminer (pas d’abort / spinner off).
        return;
      }
      /** Priorité régie : coupe un GET /p/:slug obsolète + retire le spinner tout de suite */
      loadPollAbortRef.current?.abort();
      setLoading(false);

      const eventAxes = normalizeLiveAxes(payload);
      setLiveScene(normalizeLiveScene(eventAxes.liveState));

      if (eventAxes.isLiveConsumed != null || eventAxes.isLocked != null) {
        if (typeof eventAxes.isLiveConsumed === "boolean") {
          const storedMode =
            typeof window !== "undefined"
              ? readStoredEventMode(eventId, window.localStorage)
              : null;
          if (
            shouldClearParticipantMarkersAfterEventMode({
              wasTestMode: prevIsLiveConsumedPollRef.current === false,
              storedMode,
              isLiveConsumedNow: eventAxes.isLiveConsumed,
            })
          ) {
            clearParticipantRepetitionMarkers({
              pollIds: collectStartRealPollIds({
                extraIds: [pollId, payload?.poll?.id, payload?.activePollId],
              }),
              voterSessionId: getOrCreateVoterSessionId(),
              localStorage:
                typeof window !== "undefined" ? window.localStorage : null,
              sessionStorage:
                typeof window !== "undefined" ? window.sessionStorage : null,
              leadDraftKeyFn: leadDraftStorageKey,
              leadSubmittedKeyFn: leadSubmittedStorageKey,
            });
            setMerciPourVote(false);
            setADejaVoteEnStockage(false);
            setVotedOptionIdsEnStockage([]);
            setSelectedOptionId(null);
            setSelectedOptionIds([]);
            setLeadSuccess(false);
            setShowLeadForm(false);
          }
          prevIsLiveConsumedPollRef.current = eventAxes.isLiveConsumed;
          if (
            typeof window !== "undefined" &&
            eventId &&
            !(
              eventAxes.isLiveConsumed === true &&
              shouldReconcileLocalMarkersWithServer({
                isLiveConsumedNow: true,
                storedMode,
              })
            )
          ) {
            writeStoredEventMode(
              eventId,
              eventAxes.isLiveConsumed,
              window.localStorage,
            );
          }
        }
        setEventModeUi((prev) => ({
          isLiveConsumed:
            eventAxes.isLiveConsumed != null
              ? eventAxes.isLiveConsumed
              : prev.isLiveConsumed,
          isLocked:
            eventAxes.isLocked != null ? eventAxes.isLocked : prev.isLocked,
        }));
      }
      if (eventAxes.voteState) {
        setEventVoteStateUi(eventAxes.voteState);
      }
      if (eventAxes.displayState) {
        setEventDisplayStateUi(eventAxes.displayState);
      }

      if (readParticipationResetPollId(payload)) {
        setParticipationRecheckRevision((n) => n + 1);
      }
      if (payload.poll) {
        const pollNorm = normalizePollJson(payload.poll);
        const pinned =
          typeof pinnedPollId === "string" && pinnedPollId.trim()
            ? pinnedPollId.trim()
            : pollId;
        if (
          !shouldApplyEventLivePollToExperience({
            pinnedPollId: pinned,
            payloadPollId: pollNorm?.id,
          })
        ) {
          // Axes événement déjà appliqués ; ne pas écraser le poll épinglé.
          return;
        }
        const pollAxes = normalizeLiveAxes(pollNorm);
        loadPollGenerationRef.current += 1;
        loadPollAbortRef.current?.abort();
        setPoll((prev) =>
          /** @type {any} */ (
            mergePollJsonPreservingQuizReveal(
              prev && typeof prev === "object"
                ? /** @type {Record<string, unknown>} */ (prev)
                : null,
              /** @type {Record<string, unknown>} */ (pollNorm),
            )
          ),
        );
        setLiveScene(
          normalizeLiveScene(pollAxes.liveState ?? eventAxes.liveState),
        );
        if (pollAxes.voteState) setEventVoteStateUi(pollAxes.voteState);
        if (pollAxes.displayState) setEventDisplayStateUi(pollAxes.displayState);
        setError(null);
        setPollFetch404Slug(false);
        if (payload.activePollId != null && String(payload.activePollId).trim()) {
          setActivePollIdFromSlug(String(payload.activePollId).trim());
        } else if (pollNorm?.id) {
          setActivePollIdFromSlug(String(pollNorm.id));
        }
      } else {
        const ls = String(eventAxes.liveState ?? "").toLowerCase();
        if (ls === "waiting") {
          setPollFetch404Slug(false);
        }
        if (payload.activePollId != null && String(payload.activePollId).trim()) {
          setActivePollIdFromSlug(String(payload.activePollId).trim());
        } else {
          setActivePollIdFromSlug(null);
        }
        /** Ne pas vider le poll : le socket peut omettre poll alors que GET /p/:slug le renvoie encore (vote fermé). */
        if (slugPublic) {
          void loadPoll({ silent: true });
        } else {
          setPoll(null);
        }
      }
    }

    function onCustomizationUpdated(payload) {
      if (!payload?.eventId || !eid || String(payload.eventId) !== String(eid)) {
        return;
      }
      void loadEventMetaForBranding();
    }

    function onPollUpdated(data) {
      if (!data?.id) return;
      const contributionType = String(data.type || "").toUpperCase();
      if (contributionType === "OPEN_TEXT" || contributionType === "WORD_CLOUD") {
        void loadPoll({ silent: true });
      }
      if (
        eid &&
        data.eventId != null &&
        String(data.eventId) !== String(eid)
      ) {
        return;
      }
      const norm = normalizePollJson(data);
      const axes = normalizeLiveAxes(norm);
      if (readParticipationResetPollId(data)) {
        setParticipationRecheckRevision((n) => n + 1);
      }
      loadPollGenerationRef.current += 1;
      loadPollAbortRef.current?.abort();
      setPoll((prev) => {
        const accept =
          (prev && String(prev.id) === String(norm.id)) ||
          (pid && String(pid) === String(norm.id)) ||
          (!prev &&
            (norm.eventId == null || String(norm.eventId) === String(eid)));
        if (!accept) return prev;
        return /** @type {any} */ (
          mergePollJsonPreservingQuizReveal(
            prev && typeof prev === "object"
              ? /** @type {Record<string, unknown>} */ (prev)
              : null,
            /** @type {Record<string, unknown>} */ (norm),
          )
        );
      });
      if (axes.liveState) {
        setLiveScene(normalizeLiveScene(axes.liveState));
      }
      if (axes.voteState) setEventVoteStateUi(axes.voteState);
      if (axes.displayState) setEventDisplayStateUi(axes.displayState);
      if (axes.isLiveConsumed != null || axes.isLocked != null) {
        setEventModeUi((prev) => ({
          isLiveConsumed:
            axes.isLiveConsumed != null
              ? axes.isLiveConsumed
              : prev.isLiveConsumed,
          isLocked: axes.isLocked != null ? axes.isLocked : prev.isLocked,
        }));
      }
    }

    socket.on("connect", rejoindreSalles);
    socket.on("disconnect", onDisconnect);
    socket.on("connect_error", onDisconnect);
    // AV-232 / Join : ne pas forcer false à la création (flash « Connexion interrompue »).
    // null = pas encore de verdict ; false seulement après disconnect / connect_error.
    if (socket.connected) {
      rejoindreSalles();
    }

    socket.on("event_live_updated", onEventLiveUpdated);
    socket.on("event:customization_updated", onCustomizationUpdated);
    socket.on("poll_updated", onPollUpdated);

    return () => {
      if (eid) {
        socket.emit("leave_event", eid);
      }
      if (pid) {
        socket.emit("leave_poll", pid);
      }
      socket.off("connect", rejoindreSalles);
      socket.off("disconnect", onDisconnect);
      socket.off("connect_error", onDisconnect);
      socket.off("event_live_updated", onEventLiveUpdated);
      socket.off("event:customization_updated", onCustomizationUpdated);
      socket.off("poll_updated", onPollUpdated);
      socket.disconnect();
    };
  }, [
    embedded,
    parentSocketOnline,
    eventId,
    pollId,
    pinnedPollId,
    archiveLookup,
    slugPublic,
    loadPoll,
    loadEventMetaForBranding,
  ]);

  const voteStateParticipant = String(
    poll?.eventVoteState ?? poll?.voteState ?? eventVoteStateUi ?? "",
  ).toLowerCase();
  const displayStateParticipant = String(
    (typeof poll?.eventDisplayState === "string" && poll.eventDisplayState.trim()
      ? poll.eventDisplayState
      : eventDisplayStateUi) ?? "",
  ).toLowerCase();
  /**
   * Résultats publics salle = RESULTS (display / live).
   * Union poll + axes parent Join : un poll stale (eventDisplayState waiting)
   * ne doit pas masquer un parentDisplayState / liveScene déjà RESULTS.
   */
  const affichageResultatsPublicRaw =
    displayStateParticipant === "results" ||
    String(eventDisplayStateUi || "").toLowerCase() === "results" ||
    String(parentDisplayState || "").toLowerCase() === "results" ||
    String(liveScene || "").toLowerCase() === "results" ||
    String(parentLiveState || "").toLowerCase() === "results";
  /** Articles V1.1 : aucun résultat intégré (réservé V1.2). */
  const affichageResultatsPublic = suppressResults
    ? false
    : affichageResultatsPublicRaw;

  /** Fiche `/p` archive : barres pour question CLOSE (historique / FINISHED). */
  const archiveResultsStandalone = suppressResults
    ? false
    : shouldPollShowStandaloneArchiveResults({
        embedded,
        pollStatus: poll?.status,
        liveScene,
        displayState: displayStateParticipant,
        isPastPollLookup: archiveLookup,
      });

  /**
   * Session vote ouverte — même règle que `/p` prod (eventVoteState open,
   * fallback liveScene voting si axe vote absent).
   */
  const selfServiceVotable = Boolean(poll?.selfServiceVotable);
  const selfServiceModePoll =
    String(poll?.consultationMode || "").toLowerCase() === "self_service";
  const voteSessionOpen = isParticipantVoteSessionOpen({
    voteState: voteStateParticipant,
    pollStatus: poll?.status,
    liveScene,
    selfServiceVotable,
  });
  /**
   * Articles (suppressResults) : jamais de bandeau « Consultation en pause »
   * ni invitation à consulter les résultats — les résultats éditoriaux sont
   * dans les blocs articleResult (V1.2 Lot 2). Sans régression salle.
   */
  const eventIsFinishedEarly =
    String(liveScene || "").toLowerCase() === "finished" ||
    String(poll?.liveState || "").toLowerCase() === "finished" ||
    eventModeUi?.isLocked === true;
  /**
   * Pause temporaire ≠ clôture définitive.
   * Jamais de bandeau pause sur fiche archive `/p?poll=` ni si FINISHED.
   */
  const consultationPausedSsEarly =
    !suppressResults &&
    !archiveLookup &&
    !eventIsFinishedEarly &&
    selfServiceModePoll &&
    poll?.selfServiceOpen === false &&
    !voteSessionOpen;

  /**
   * Bloc résultats : RESULTS, archive `/p`, ou après mon vote en VOTING **et** CLOSED
   * (continuité manuelle). Pendant décompte auto-reveal : barres masquées.
   */
  const showBlocResultatsEnDirect = suppressResults
    ? false
    : shouldShowParticipantLiveResultsBlock({
        hasPoll: !!poll,
        affichageResultatsPublic,
        archiveResultsStandalone,
        hasVoted: Boolean(merciPourVote || aDejaVoteEnStockage),
        voteState: voteStateParticipant,
        pollStatus: poll?.status,
        liveScene,
        pollType: poll?.type,
        leadEnabled: poll?.leadEnabled,
        autoRevealShowResultsAt: poll?.autoRevealShowResultsAt ?? null,
      });

  const autoRevealUntilIso =
    typeof poll?.autoRevealShowResultsAt === "string"
      ? poll.autoRevealShowResultsAt
      : null;
  const pendingAutoRevealCountdown =
    !affichageResultatsPublic &&
    isAutoRevealCountdownPending(autoRevealUntilIso);

  useEffect(() => {
    if (!pendingAutoRevealCountdown) return;
    const id = setInterval(() => setAutoRevealTick((k) => k + 1), 1000);
    return () => clearInterval(id);
  }, [pendingAutoRevealCountdown, autoRevealUntilIso]);

  const autoRevealCountdownSec = useMemo(() => {
    void autoRevealTick;
    return getAutoRevealCountdownSec(autoRevealUntilIso);
  }, [autoRevealUntilIso, autoRevealTick]);

  const resultsBlockTitle = getParticipantResultsBlockTitle({
    voteSessionOpen,
    consultationPaused: consultationPausedSsEarly,
  });

  /** Fiche résultat autonome : header / eyebrow / CTA adaptés (pas de 2ᵉ logique de totaux). */
  const isStandaloneResultsSheet =
    !embedded &&
    !!poll &&
    (archiveResultsStandalone || affichageResultatsPublic);

  /**
   * Lot 6 — rester en chargement sur `/p?poll=` tant que le sondage ciblé
   * n’est pas résolu (évite l’état WAITING/FINISHED furtif).
   */
  const awaitingPinnedArchivePoll = shouldAwaitPinnedArchivePoll({
    embedded,
    archiveLookup,
    hasPoll: Boolean(poll),
    loading,
    error: Boolean(error),
    pollFetch404: Boolean(pollFetch404Slug),
  });
  const showPollLoading = loading || awaitingPinnedArchivePoll;

  const optionsPourVote = useMemo(() => {
    return [...(poll?.options ?? [])].sort(
      (a, b) => (Number(a.order) || 0) - (Number(b.order) || 0),
    );
  }, [poll?.options]);

  const optionsPourResultatsTriees = useMemo(() => {
    if (!showBlocResultatsEnDirect) return [];
    return [...(poll?.options ?? [])].sort(
      (a, b) =>
        (Number(b.voteCount ?? b.votes ?? 0) || 0) -
        (Number(a.voteCount ?? a.votes ?? 0) || 0),
    );
  }, [poll?.options, showBlocResultatsEnDirect]);

  const resultsVoteSignature =
    showBlocResultatsEnDirect && poll
      ? (poll.options || [])
          .map(
            (o) =>
              `${String(o.id)}:${Number(o.voteCount ?? o.votes ?? 0) || 0}`,
          )
          .join("|")
      : "";

  const pollEstNotation = useMemo(() => {
    if (!poll) return false;
    if (String(poll.type ?? "").toUpperCase() === "MULTIPLE_CHOICE") {
      return false;
    }
    return estPollNotation(poll);
  }, [poll]);

  const notationResultStats = useMemo(() => {
    if (!poll || !pollEstNotation) {
      return { total: 0, moyenne: null };
    }
    const ord = optionsNotationOrdonnees(poll.options ?? []);
    const total = ord.reduce(
      (sum, { opt }) =>
        sum + (Number(opt.voteCount ?? opt.votes ?? 0) || 0),
      0,
    );
    if (total === 0) return { total: 0, moyenne: null };
    let s = 0;
    for (const { opt, valeur } of ord) {
      s += valeur * (Number(opt.voteCount ?? opt.votes ?? 0) || 0);
    }
    return { total, moyenne: s / total };
  }, [poll, pollEstNotation, resultsVoteSignature]);

  const [notationMoyennePulse, setNotationMoyennePulse] = useState(0);
  const prevNotationSigRef = useRef(/** @type {string | null} */ (null));

  useEffect(() => {
    prevNotationSigRef.current = null;
  }, [pollId]);

  useEffect(() => {
    if (!pollEstNotation || !showBlocResultatsEnDirect) return;
    const sig = resultsVoteSignature;
    if (
      prevNotationSigRef.current !== null &&
      prevNotationSigRef.current !== sig
    ) {
      setNotationMoyennePulse((n) => n + 1);
    }
    prevNotationSigRef.current = sig;
  }, [
    resultsVoteSignature,
    pollEstNotation,
    showBlocResultatsEnDirect,
  ]);

  useEffect(() => {
    if (!showBlocResultatsEnDirect) {
      setResultsBarsAnimated(false);
      return;
    }
    setResultsBarsAnimated(false);
    let id2;
    const id1 = requestAnimationFrame(() => {
      id2 = requestAnimationFrame(() => {
        setResultsBarsAnimated(true);
      });
    });
    return () => {
      cancelAnimationFrame(id1);
      if (id2 != null) cancelAnimationFrame(id2);
    };
  }, [showBlocResultatsEnDirect, pollId, resultsVoteSignature]);

  const resultsAnchorRef = useRef(null);
  const leadFormAnchorRef = useRef(null);
  const prevMerciRef = useRef(false);
  useEffect(() => {
    if (merciPourVote && !prevMerciRef.current) {
      requestAnimationFrame(() => {
        if (showLeadForm) {
          leadFormAnchorRef.current?.scrollIntoView({
            behavior: "smooth",
            block: "center",
          });
        } else {
          resultsAnchorRef.current?.scrollIntoView({
            behavior: "smooth",
            block: "start",
          });
        }
      });
    }
    prevMerciRef.current = merciPourVote;
  }, [merciPourVote, showLeadForm]);

  const isMultipleChoice = poll?.type === "MULTIPLE_CHOICE";
  const isRatingPoll = isRatingType(poll?.type);
  const isRankingPoll = isRankingType(poll?.type);
  const isOpenTextPoll = String(poll?.type || "").toUpperCase() === "OPEN_TEXT";
  const isWordCloudPoll = String(poll?.type || "").toUpperCase() === "WORD_CLOUD";
  const isContributionPoll = isOpenTextPoll || isWordCloudPoll;
  const isContestEntry = String(poll?.type || "").toUpperCase() === "CONTEST_ENTRY";
  /** Lead / Concours : autoriser un changement NON→OUI (ou inverse) tant que le vote est ouvert. */
  const canAmendLeadContestVote =
    !isMultipleChoice &&
    (Boolean(poll?.leadEnabled) || isContestEntry) &&
    voteSessionOpen;
  const formNotice = getParticipantFormNotice({
    pollType: poll?.type,
    leadEnabled: Boolean(poll?.leadEnabled),
  });
  const roomIsFull = shouldShowParticipantFullUi({
    isLocked: eventModeUi.isLocked === true || eventMode.isLocked === true,
    errorCode: roomFullLocal ? "LIMIT_REACHED" : null,
    uxState: liveScene,
  });
  const showOfflineBanner = shouldShowPollOfflineBanner({
    embedded,
    archiveLookup,
    socketOnline,
    parentSocketOnline,
    loading,
  });

  useEffect(() => {
    if (suppressResults) {
      setContestPublicWinners([]);
      setIsContestWinnerMe(false);
      return;
    }
    if (!poll?.id || !isContestEntry || !poll?.eventSlug) {
      setContestPublicWinners([]);
      setIsContestWinnerMe(false);
      return;
    }
    const voterSessionId = getOrCreateVoterSessionId();
    const qs = new URLSearchParams();
    qs.set("pollId", String(poll.id));
    if (voterSessionId) qs.set("voterSessionId", voterSessionId);
    let cancelled = false;
    (async () => {
      try {
        const reh =
          typeof window !== "undefined"
            ? resolveRehearsalTokenForSlug(
                poll.eventSlug,
                window.location.search,
              )
            : null;
        const res = await fetch(
          `${API_URL}/p/${encodeURIComponent(poll.eventSlug)}/contest-status?${qs.toString()}`,
          participantFetchInit(reh, { cache: "no-store" }),
        );
        if (!res.ok) return;
        const data = await res.json().catch(() => null);
        if (!data || cancelled) return;
        setContestPublicWinners(Array.isArray(data.winners) ? data.winners : []);
        setIsContestWinnerMe(Boolean(data.isCurrentVoterWinner));
      } catch {
        // silent
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [
    suppressResults,
    poll?.id,
    poll?.eventSlug,
    isContestEntry,
    resultsVoteSignature,
    poll?.contestWinnersCount,
  ]);

  function toggleOptionMultiple(optionId) {
    if (
      voteLockRef.current ||
      (!canAmendLeadContestVote &&
        (aDejaVoteEnStockage || merciPourVote)) ||
      !storageVerifie ||
      voteSubmitting
    ) {
      return;
    }
    setSelectedOptionIds((prev) =>
      prev.includes(optionId)
        ? prev.filter((x) => x !== optionId)
        : [...prev, optionId],
    );
  }

  async function submitVote() {
    const sessionOuverte = isParticipantVoteSessionOpen({
      voteState: poll?.eventVoteState ?? poll?.voteState ?? eventVoteStateUi,
      pollStatus: poll?.status,
      liveScene,
      selfServiceVotable: Boolean(poll?.selfServiceVotable),
    });
    const amendOk =
      !isMultipleChoice &&
      (Boolean(poll?.leadEnabled) ||
        String(poll?.type || "").toUpperCase() === "CONTEST_ENTRY") &&
      sessionOuverte;
    if (
      !pollId ||
      !sessionOuverte ||
      voteLockRef.current ||
      (!amendOk && (aDejaVoteEnStockage || merciPourVote)) ||
      !storageVerifie
    ) {
      return;
    }

    const optionIds = isMultipleChoice
      ? selectedOptionIds
      : selectedOptionId
        ? [selectedOptionId]
        : [];

    if (isMultipleChoice && optionIds.length === 0) {
      setVoteError("Sélectionne au moins une réponse.");
      return;
    }
    if (!isMultipleChoice && optionIds.length === 0) {
      setVoteError("Sélectionne une réponse.");
      return;
    }

    const sessionId = getOrCreateVoterSessionId();
    if (!sessionId) {
      setVoteError("Session votant indisponible (navigateur).");
      return;
    }

    voteLockRef.current = true;
    setVoteSubmitting(true);
    setVoteError(null);
    try {
      const rehSlug =
        (typeof slugPublic === "string" && slugPublic.trim()) ||
        (typeof poll?.eventSlug === "string" && poll.eventSlug.trim()) ||
        null;
      const reh =
        typeof window !== "undefined" && rehSlug
          ? resolveRehearsalTokenForSlug(rehSlug, window.location.search)
          : null;
      const res = await fetch(
        `${API_POLLS}/${pollId}/vote`,
        participantFetchInit(reh, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            optionIds,
            voterSessionId: sessionId,
          }),
        }),
      );
      if (!res.ok) {
        const errBody = await res.json().catch(() => ({}));
        const code = extractParticipantErrorCode(errBody);
        if (isPublicTestLockedHttpResponse(res.status, errBody)) {
          setParticipationLocked(true);
          setWaitingStartsAt(
            typeof errBody.startsAt === "string" ? errBody.startsAt : null,
          );
          setWaitingMessage(
            typeof errBody.message === "string"
              ? errBody.message
              : typeof errBody.error === "string"
                ? errBody.error
                : null,
          );
          throw new Error(
            errBody.message ||
              errBody.error ||
              "L’événement n’a pas encore commencé.",
          );
        }
        if (code === "LIMIT_REACHED" || code === "EVENT_LOCKED") {
          setRoomFullLocal(true);
          throw new Error(code);
        }
        if (
          code === "CONSULTATION_CLOSED" ||
          String(errBody.error || "") === "CONSULTATION_CLOSED"
        ) {
          throw new Error(
            "La consultation libre-service est fermée. Revenez plus tard ou choisissez une autre question.",
          );
        }
        throw new Error(errBody.error || `Erreur ${res.status}`);
      }

      const pollAfterVote = await res.json().catch(() => null);

      scheduleAccountParticipationAfterAcceptedVote({
        authReady,
        isAuthed,
        userId: authUser?.id,
        pollId,
        voterSessionId: sessionId,
        eventId:
          (typeof pollAfterVote?.eventId === "string" &&
            pollAfterVote.eventId) ||
          (typeof poll?.eventId === "string" && poll.eventId) ||
          eventId,
      });

      try {
        if (typeof window !== "undefined") {
          window.localStorage.setItem(cleVotePourPoll(pollId), "true");
          window.localStorage.setItem(
            cleOptionsVotePourPoll(pollId),
            JSON.stringify(optionIds),
          );
        }
      } catch {
        // ignore
      }
      setVotedOptionIdsEnStockage(optionIds);

      const leadTriggered =
        Boolean(pollAfterVote?.leadEnabled) &&
        typeof pollAfterVote?.leadTriggerOptionId === "string" &&
        optionIds.includes(pollAfterVote.leadTriggerOptionId);

      // Totaux + flags voté immédiatement (Salle embed = même rendu /p prod).
      flushSync(() => {
        if (pollAfterVote && typeof pollAfterVote === "object") {
          const pollNorm = normalizePollJson(
            /** @type {Record<string, unknown>} */ (pollAfterVote),
          );
          setPoll(/** @type {any} */ (pollNorm));
          const axes = normalizeLiveAxes(pollNorm);
          if (axes.liveState) {
            setLiveScene(normalizeLiveScene(axes.liveState));
          }
          if (axes.voteState) setEventVoteStateUi(axes.voteState);
          if (axes.displayState) setEventDisplayStateUi(axes.displayState);
        }
        // Lead/Concours amendable : garder la sélection pour pouvoir modifier.
        if (amendOk) {
          setSelectedOptionId(optionIds[0] || null);
          setSelectedOptionIds(optionIds);
        } else {
          setSelectedOptionId(null);
          setSelectedOptionIds([]);
        }
        setMerciPourVote(true);
        setADejaVoteEnStockage(true);
        setShowLeadForm(leadTriggered);
        // Hors déclencheur : le backend a retiré le LeadCapture — reset local.
        if (!leadTriggered) {
          setLeadSuccess(false);
          try {
            if (typeof window !== "undefined") {
              const sid = getOrCreateVoterSessionId();
              if (sid) {
                window.sessionStorage.removeItem(
                  leadSubmittedStorageKey(pollId, sid),
                );
              }
            }
          } catch {
            // ignore
          }
        }
        setLeadError(null);
      });

      // Réconciliation peers / chrono sans effacer le flag voté.
      await loadPoll({ silent: true });
    } catch (e) {
      const code = extractParticipantErrorCode(e?.message);
      if (code === "LIMIT_REACHED" || code === "EVENT_LOCKED") {
        setRoomFullLocal(true);
        setVoteError(getParticipantFullLabel());
      } else {
        setVoteError(
          e.message || "Impossible d’enregistrer ton vote. Réessaie plus tard.",
        );
      }
    } finally {
      voteLockRef.current = false;
      setVoteSubmitting(false);
    }
  }

  async function submitRanking(orderedOptionIds) {
    if (!pollId || voteLockRef.current) return;
    const sessionId = getOrCreateVoterSessionId();
    if (!sessionId) {
      setVoteError("Session votant indisponible (navigateur).");
      return;
    }
    voteLockRef.current = true;
    setVoteSubmitting(true);
    setVoteError(null);
    try {
      const res = await fetch(
        `${API_POLLS}/${pollId}/ranking`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ orderedOptionIds, voterSessionId: sessionId }),
        },
      );
      if (!res.ok) {
        const errBody = await res.json().catch(() => ({}));
        setVoteError(errBody.error || errBody.message || "Classement refusé.");
        return;
      }
      try {
        if (typeof window !== "undefined") {
          window.localStorage.setItem(cleVotePourPoll(pollId), "true");
        }
      } catch {
        // ignore
      }
      setMerciPourVote(true);
      setADejaVoteEnStockage(true);
      await loadPoll({ silent: true });
    } catch (e) {
      setVoteError(e.message || "Impossible d’enregistrer ton classement.");
    } finally {
      voteLockRef.current = false;
      setVoteSubmitting(false);
    }
  }

  async function submitContribution(text) {
    if (!pollId || voteLockRef.current) return;
    const sessionId = getOrCreateVoterSessionId();
    if (!sessionId) {
      setVoteError("Session participant indisponible (navigateur).");
      return;
    }
    voteLockRef.current = true;
    setVoteSubmitting(true);
    setVoteError(null);
    try {
      const res = await fetch(`${API_POLLS}/${pollId}/contribution`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text, voterSessionId: sessionId }),
      });
      if (!res.ok) {
        const errBody = await res.json().catch(() => ({}));
        setVoteError(errBody.error || errBody.message || "Contribution refusée.");
        return;
      }
      try {
        if (typeof window !== "undefined") {
          window.localStorage.setItem(cleVotePourPoll(pollId), "true");
        }
      } catch {
        // ignore
      }
      setMerciPourVote(true);
      setADejaVoteEnStockage(true);
      await loadPoll({ silent: true });
    } catch (e) {
      setVoteError(e.message || "Impossible d’enregistrer ta contribution.");
    } finally {
      voteLockRef.current = false;
      setVoteSubmitting(false);
    }
  }

  async function submitLead() {
    if (!pollId || !participantFormDefinition) return;
    const voterSessionId = getOrCreateVoterSessionId();
    if (!voterSessionId) return;
    if (
      !canSubmitLeadCapture({
        hasVotedTrigger: true,
        leadSubmitted: leadSuccess,
      })
    ) {
      return;
    }
    const pollKind =
      String(poll?.type || "").toUpperCase() === "CONTEST_ENTRY"
        ? "CONTEST_ENTRY"
        : "LEAD";
    const validated = validateFormAnswers(
      participantFormDefinition,
      leadAnswers,
      { pollKind },
    );
    if (!validated.ok) {
      setLeadFieldErrors(validated.fieldErrors || {});
      setLeadError(validated.errors?.[0] || "Formulaire invalide.");
      return;
    }
    setLeadSubmitting(true);
    setLeadError(null);
    setLeadFieldErrors({});
    try {
      const rehSlug =
        (typeof slugPublic === "string" && slugPublic.trim()) ||
        (typeof poll?.eventSlug === "string" && poll.eventSlug.trim()) ||
        null;
      const reh =
        typeof window !== "undefined" && rehSlug
          ? resolveRehearsalTokenForSlug(rehSlug, window.location.search)
          : null;
      const res = await fetch(
        `${API_POLLS}/${pollId}/leads`,
        participantFetchInit(reh, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            voterSessionId,
            answers: validated.answers,
            consents: validated.consents,
            // Dual-write legacy (compat API / colonnes projetées).
            firstName: validated.projected?.firstName ?? null,
            lastName: validated.projected?.lastName ?? null,
            phone: validated.projected?.phone ?? null,
            email: validated.projected?.email ?? null,
          }),
        }),
      );
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error || `Erreur ${res.status}`);
      try {
        window.sessionStorage.setItem(
          leadSubmittedStorageKey(pollId, voterSessionId),
          "1",
        );
        window.sessionStorage.removeItem(
          leadDraftStorageKey(pollId, voterSessionId),
        );
      } catch {
        // ignore
      }
      setLeadSuccess(true);
      setShowLeadForm(false);
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          resultsAnchorRef.current?.scrollIntoView({
            behavior: "smooth",
            block: "start",
          });
        });
      });
    } catch (e) {
      setLeadError(e?.message || "Lead non enregistré.");
    } finally {
      setLeadSubmitting(false);
    }
  }

  const voteOuvert = voteSessionOpen;
  const hasSelectionValide = isMultipleChoice
    ? selectedOptionIds.length > 0
    : !!selectedOptionId;
  const votesBloques =
    roomIsFull ||
    !voteOuvert ||
    (!canAmendLeadContestVote &&
      (aDejaVoteEnStockage || merciPourVote)) ||
    !storageVerifie ||
    voteSubmitting;
  /** Mode lecture seule après vote — pas pour Lead/Concours encore ouverts. */
  const enModeDejaVote =
    voteOuvert &&
    (aDejaVoteEnStockage || merciPourVote) &&
    !canAmendLeadContestVote;
  const optionsDejaVote = useMemo(() => {
    if (!enModeDejaVote) return optionsPourVote;
    const setIds = new Set(
      (isMultipleChoice
        ? selectedOptionIds
        : selectedOptionId
          ? [selectedOptionId]
          : []
      ).filter(Boolean),
    );
    if (setIds.size === 0) {
      votedOptionIdsEnStockage.forEach((id) => setIds.add(String(id)));
    }
    return optionsPourVote.filter((opt) => setIds.has(String(opt.id)));
  }, [
    enModeDejaVote,
    isMultipleChoice,
    optionsPourVote,
    selectedOptionId,
    selectedOptionIds,
    votedOptionIdsEnStockage,
  ]);
  const hasAlreadyVotedLeadContest =
    canAmendLeadContestVote && (aDejaVoteEnStockage || merciPourVote);
  const selectionChangedFromStoredVote =
    hasAlreadyVotedLeadContest &&
    (() => {
      const stored = (votedOptionIdsEnStockage || []).map(String).sort();
      const current = (
        isMultipleChoice
          ? selectedOptionIds
          : selectedOptionId
            ? [selectedOptionId]
            : []
      )
        .map(String)
        .sort();
      if (stored.length === 0) return hasSelectionValide;
      if (stored.length !== current.length) return true;
      return stored.some((id, i) => id !== current[i]);
    })();
  const isQuiz = String(poll?.type || "").toUpperCase() === "QUIZ";
  const quizRevealed = Boolean(poll?.quizRevealed);
  /** Participant : révélation + verdict uniquement en RESULTS (pas VOTING/CLOSED). */
  const showQuizAnswerReveal = suppressResults
    ? false
    : shouldRevealQuizAnswerToParticipant({
        isQuiz,
        quizRevealed,
        affichageResultatsPublic,
      });
  const quizCorrectOptionIds = useMemo(() => {
    if (!showQuizAnswerReveal) return [];
    return (Array.isArray(poll?.options) ? poll.options : [])
      .filter((opt) => Boolean(opt?.isCorrect))
      .map((opt) => String(opt.id));
  }, [showQuizAnswerReveal, poll?.options]);
  const quizVotedOptionIds = useMemo(() => {
    const ids = (votedOptionIdsEnStockage || []).map((id) => String(id));
    if (ids.length > 0) return ids;
    if (selectedOptionId) return [String(selectedOptionId)];
    return (selectedOptionIds || []).map((id) => String(id));
  }, [votedOptionIdsEnStockage, selectedOptionId, selectedOptionIds]);
  const quizAnsweredCorrectly =
    showQuizAnswerReveal &&
    quizCorrectOptionIds.length === 1 &&
    quizVotedOptionIds.includes(quizCorrectOptionIds[0]);
  const quizCorrectLabel = useMemo(() => {
    if (!showQuizAnswerReveal || quizCorrectOptionIds.length === 0) {
      return null;
    }
    const opt = (Array.isArray(poll?.options) ? poll.options : []).find(
      (o) => String(o?.id) === String(quizCorrectOptionIds[0]),
    );
    return typeof opt?.label === "string" && opt.label.trim()
      ? opt.label.trim()
      : null;
  }, [showQuizAnswerReveal, quizCorrectOptionIds, poll?.options]);
  const quizRevealFeedback = useMemo(
    () =>
      showQuizAnswerReveal
        ? formatQuizRevealParticipantFeedback({
            correctLabel: quizCorrectLabel,
            answeredCorrectly: quizAnsweredCorrectly,
            hasVoted: quizVotedOptionIds.length > 0,
          })
        : null,
    [
      showQuizAnswerReveal,
      quizCorrectLabel,
      quizAnsweredCorrectly,
      quizVotedOptionIds.length,
    ],
  );

  const pollOptions = poll?.options ?? [];
  const totalVotesResults = showBlocResultatsEnDirect
    ? pollOptions.reduce(
        (sum, o) => sum + (Number(o.voteCount ?? o.votes ?? 0) || 0),
        0,
      )
    : 0;

  const leadTieInfo = showBlocResultatsEnDirect
    ? getResultsLeadTieInfo(pollOptions)
    : { maxVotes: 0, tiedCount: 0 };
  const maxVotesResults = showBlocResultatsEnDirect
    ? leadTieInfo.maxVotes
    : -1;
  const resultsLeadIsTie = leadTieInfo.tiedCount >= 2;

  const chronoVoteActif =
    voteOuvert &&
    chronometreApi &&
    typeof chronometreApi.totalSec === "number";
  const chronoVoteUrgent =
    chronoVoteActif &&
    secondesChronoVote !== null &&
    !chronometreApi?.isPaused &&
    secondesChronoVote <= 10;

  const evtVoteState = String(poll?.eventVoteState ?? "").toLowerCase();
  /** En libre-service votable, event.voteState LIVE ne ferme pas la session. */
  const voteFerme =
    poll?.selfServiceVotable === true ? false : evtVoteState === "closed";
  const liveSceneNorm = String(liveScene || "").toLowerCase();
  const consultationPausedSs = consultationPausedSsEarly;
  /**
   * Carte « résultats bientôt » : uniquement si le vote est fermé, pas encore RESULTS,
   * et qu’on n’affiche pas déjà le bloc barres (continuité votant VOTING→CLOSED).
   * Lead CRM : jamais (pas de mention de résultats à venir).
   */
      /** Libre-service : jamais le message Live « Vote fermé — résultats bientôt ». */
  const attenteProjectionResultats =
    !suppressResults &&
    !selfServiceModePoll &&
    voteFerme &&
    !affichageResultatsPublic &&
    !showBlocResultatsEnDirect &&
    liveSceneNorm !== "finished" &&
    liveSceneNorm !== "paused" &&
    shouldShowClosedAwaitingResultsCard({
      pollType: poll?.type,
      leadEnabled: Boolean(poll?.leadEnabled),
    });

  /** Article embed : clôture sans résultats — statut poll CLOSED uniquement
   * (pas event.voteState : évite de confondre pause Libre-service / attente Live). */
  const articleQuestionClosed =
    suppressResults &&
    !!poll &&
    String(poll.status || "").toUpperCase() === "CLOSED";

  /**
   * Article + résultats publics déjà rendus à côté : masquer le bloc vote
   * (évite double titre / messages de participation inutiles).
   */
  const articleDeferToResults =
    isArticleVariant && articleQuestionClosed && siblingResultsAvailable;

  useEffect(() => {
    if (!articleDeferToResults) return;
    if (typeof onDeferToSiblingResults !== "function") return;
    onDeferToSiblingResults();
  }, [articleDeferToResults, onDeferToSiblingResults]);

  const closedAwaitingLabel = isContestEntry
    ? CONTEST_AWAITING_DRAW_LABEL
    : null;

  /** Même intent que attenteProjectionResultats, mais quand le socket a vidé le poll avant refetch */
  const sansPollMaisVoteFermeSansResultatsSalle =
    !poll &&
    slugPublic &&
    String(eventVoteStateUi || "").toLowerCase() === "closed" &&
    String(eventDisplayStateUi || "").toLowerCase() !== "results";

  const voteStateForUx = useMemo(() => {
    /** Libre-service votable : présenter comme vote ouvert (indépendant de event.voteState LIVE). */
    if (poll?.selfServiceVotable === true) return "open";
    if (
      poll &&
      typeof poll.eventVoteState === "string" &&
      poll.eventVoteState.trim()
    ) {
      return poll.eventVoteState.toLowerCase();
    }
    return eventVoteStateUi;
  }, [poll, eventVoteStateUi]);
  const displayStateForUx = useMemo(() => {
    if (
      poll &&
      typeof poll.eventDisplayState === "string" &&
      poll.eventDisplayState.trim()
    ) {
      return poll.eventDisplayState.toLowerCase();
    }
    if (
      typeof eventDisplayStateUi === "string" &&
      eventDisplayStateUi.trim()
    ) {
      return eventDisplayStateUi.toLowerCase();
    }
    return null;
  }, [poll, eventDisplayStateUi]);
  const liveStateForUx = useMemo(() => {
    return normalizeLiveScene(liveScene);
  }, [liveScene]);

  const pollUxCtx = useMemo(
    () => ({
      liveScene: liveStateForUx,
      displayState: displayStateForUx,
      voteState: voteStateForUx,
      pollStatus: poll?.status ?? null,
      hasActivePoll: Boolean(poll?.id ?? activePollIdFromSlug),
      autoReveal: Boolean(poll?.autoReveal),
      autoRevealShowResultsAt: poll?.autoRevealShowResultsAt ?? null,
    }),
    [
      liveStateForUx,
      displayStateForUx,
      voteStateForUx,
      poll?.id,
      poll?.status,
      poll?.autoReveal,
      poll?.autoRevealShowResultsAt,
      activePollIdFromSlug,
    ],
  );

  const pollUxPres = useMemo(
    () => getLiveStatePresentation(pollUxCtx),
    [pollUxCtx],
  );
  const sceneParticipant = String(
    pollUxPres.ux || LIVE_UX_STATE.WAITING,
  ).toLowerCase();
  /** Libellés canoniques resolveLiveUxState — pas getUxState (ignore pollStatus). */
  const votingLabel = isContributionPoll
    ? "Partage ta contribution"
    : getLiveStateLabel(LIVE_UX_STATE.VOTING);
  const voteTakenLabel = isContributionPoll
    ? "Merci ! Ta contribution est prise en compte"
    : LIVE_UX_LABEL_VOTE_CONFIRMED;
  const hasVotedLocal = Boolean(merciPourVote || aDejaVoteEnStockage);
  const isLeadCrm = isLeadCrmPoll({
    pollType: poll?.type,
    leadEnabled: Boolean(poll?.leadEnabled),
  });
  /**
   * C2 — Lead fermé : jamais « Les résultats arrivent bientôt ».
   * Soumis → confirmation ; sinon « Collecte terminée » (sauf form encore ouvert).
   */
  const leadClosedMessage = isLeadCrm
    ? getLeadClosedParticipantMessage({
        pollType: poll?.type,
        leadEnabled: true,
        leadSubmitted: leadSuccess,
      })
    : null;
  const participantStateTitle = selfServiceModePoll
    ? pollUxPres.ux === LIVE_UX_STATE.CLOSED
      ? hasVotedLocal
        ? voteTakenLabel
        : consultationPausedSs
          ? "Consultation en pause"
          : null
      : pollUxPres.title
    : pollUxPres.ux === LIVE_UX_STATE.CLOSED && isLeadCrm
      ? leadSuccess
        ? LEAD_SUBMIT_SUCCESS_MESSAGE
        : showLeadForm
          ? hasVotedLocal
            ? voteTakenLabel
            : "Vote fermé"
          : LEAD_COLLECTION_CLOSED_MESSAGE
      : isContributionPoll && pollUxPres.ux === LIVE_UX_STATE.CLOSED
        ? "Contributions fermées — les résultats arrivent bientôt"
        : isContributionPoll && pollUxPres.ux === LIVE_UX_STATE.VOTING
          ? votingLabel
          : pollUxPres.title;
  /**
   * Strip : masqué en VOTING après vote (Merci dans le bloc principal).
   * CLOSED : titre d’état ; Merci uniquement sur la carte.
   * Lead fermé (succès ou collecte terminée) : strip masqué — message unique corps.
   */
  const topUxLabel =
    isLeadCrm && !voteOuvert && (leadSuccess || !showLeadForm)
      ? null
      : resolveParticipantTopStripLabel({
          hasVoted: hasVotedLocal,
          voteOuvert,
          voteConfirmedLabel: voteTakenLabel,
          stateTitle: participantStateTitle,
        });

  const pollUxTone = getLiveStateTone(pollUxPres.ux);
  const pollVisualTokens = useMemo(
    () => getLiveStateVisualTokens(pollUxTone, "poll"),
    [pollUxTone],
  );

  const isDark = resolveJoinRoomIsDark(roomThemeMode, prefersDark);
  const accent = useMemo(
    () => joinRoomAccent(roomPrimaryColor),
    [roomPrimaryColor],
  );
  const palette = useMemo(
    () => createJoinRoomPalette(isDark, accent),
    [isDark, accent],
  );
  const overlayAlpha = joinRoomOverlayAlpha(roomOverlayStrength);
  const shellStyle = useMemo(
    () =>
      buildJoinRoomShellStyle({
        hasBackgroundImage: !!roomBackgroundUrl,
        roomSolidColor: roomSolidBackgroundColor,
        isDark,
        fg: palette.fg,
      }),
    [roomBackgroundUrl, roomSolidBackgroundColor, isDark, palette.fg],
  );
  const pollPanelSurfaces = useMemo(
    () =>
      buildJoinPollCardSurfaces({
        palette,
        isDark,
        accent,
        tokens: pollVisualTokens,
      }),
    [palette, isDark, accent, pollVisualTokens],
  );

  const panelStyle = useMemo(
    () => ({
      ...glassPanelStyle({ palette, isDark, textAlign: "left" }),
      // Articles : ne pas hériter du plafond 42rem de la salle.
      ...(suppressResults ? { maxWidth: "100%" } : null),
      border: isArticleVariant
        ? `1px solid ${palette.cardBorder}`
        : pollPanelSurfaces.border,
      background: isArticleVariant
        ? isDark
          ? "rgba(15, 23, 42, 0.35)"
          : "rgba(248, 250, 252, 0.95)"
        : pollPanelSurfaces.background,
      boxShadow: isArticleVariant ? "none" : pollPanelSurfaces.boxShadow,
      ...(isArticleVariant
        ? {
            padding: "0.75rem 0.85rem 0.9rem",
            borderRadius: 12,
          }
        : null),
    }),
    [palette, isDark, pollPanelSurfaces, suppressResults, isArticleVariant],
  );

  const pollCtaGradient = useMemo(
    () =>
      `linear-gradient(135deg, ${accent}, color-mix(in srgb, ${accent} 55%, ${isDark ? "#0f172a" : "#ffffff"}))`,
    [accent, isDark],
  );

  const pollBadgeEtat = useMemo(
    () => ({
      ...stateBadgeTypography(pollVisualTokens),
      fontSize: "0.82rem",
    }),
    [pollVisualTokens],
  );

  const resultsLook = pollUxPres.ux === LIVE_UX_STATE.RESULTS;

  const resultsCardTokens = useMemo(
    () =>
      getLiveStateVisualTokens(
        resultsLook ? getLiveStateTone(LIVE_UX_STATE.RESULTS) : pollUxTone,
        "poll",
      ),
    [resultsLook, pollUxTone],
  );

  const resultsBlockSurfaces = useMemo(
    () =>
      buildJoinPollCardSurfaces({
        palette,
        isDark,
        accent,
        tokens: resultsCardTokens,
      }),
    [palette, isDark, accent, resultsCardTokens],
  );

  const ShellTag = embedded ? "div" : "main";

  if (articleDeferToResults) {
    return null;
  }

  /**
   * Lot 6 bis — fiche archive `/p?poll=` : chargement neutre uniquement.
   * Cause résiduelle du flash : la coque salle (thème / header / panel live)
   * s’affichait avant la fiche résultats, avec parfois un bandeau pause.
   */
  if (!embedded && archiveLookup && showPollLoading) {
    return (
      <main
        data-testid="poll-archive-neutral-loading"
        style={{
          minHeight: "100vh",
          margin: 0,
          padding: "2rem clamp(1rem, 4vw, 2rem)",
          boxSizing: "border-box",
          background: "#f8fafc",
          color: "#64748b",
          fontFamily:
            'system-ui, "Segoe UI", Roboto, "Helvetica Neue", sans-serif',
        }}
      >
        <p style={{ margin: 0 }}>Chargement…</p>
      </main>
    );
  }

  return (
    <>
      {!embedded && roomBackgroundUrl ? (
        <>
          <div
            aria-hidden
            style={{
              position: "fixed",
              inset: 0,
              zIndex: 0,
              backgroundImage: `url(${roomBackgroundUrl})`,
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
      <ShellTag
        className={
          !embedded && (eventMode.isTestMode || eventModeFromSocket.isTestMode)
            ? "poll-mode-test-shell"
            : undefined
        }
        style={
          embedded
            ? {
                width: "100%",
                // Articles (suppressResults) : pleine largeur du corps article.
                // Salle /join : largeur alignée sur la zone de participation (48rem).
                maxWidth: suppressResults ? "100%" : "min(48rem, 100%)",
                lineHeight: 1.5,
                boxSizing: "border-box",
              }
            : {
                ...shellStyle,
                lineHeight: 1.5,
              }
        }
      >
        <style>{`
          @media (max-width: 640px) {
            .poll-mode-test-shell .experience-header-inner {
              padding-top: 1.85rem;
            }
            .poll-live-zone {
              padding: 0.8rem 0.8rem max(1.35rem, env(safe-area-inset-bottom, 0px)) !important;
            }
            .poll-live-panel {
              max-width: 100% !important;
              padding: 1rem 0.9rem !important;
              border-radius: 16px !important;
            }
            .poll-live-submit {
              max-width: 100% !important;
              min-height: 50px !important;
              font-size: 1rem !important;
            }
            .poll-live-embedded .poll-live-zone {
              padding: 0 !important;
            }
          }
        `}</style>
        {!embedded ? (
          <ExperienceHeader
            backHref={retourHref}
            backLabel={retourLabel}
            title={eventTitleFromApi ?? titrePage}
            logoUrl={roomLogoUrl}
            palette={palette}
            isDark={isDark}
            badgeText={isStandaloneResultsSheet ? "Résultats" : null}
            badgeColor={accent}
          />
        ) : null}

        {eventMode.isTestMode || eventModeFromSocket.isTestMode ? (
          <div
            style={{
              position: "fixed",
              top: "max(14px, env(safe-area-inset-top, 0px))",
              left: "50%",
              transform: "translateX(-50%)",
              zIndex: 2147483647,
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
            aria-hidden
          >
            MODE TEST
          </div>
        ) : null}

        <div
          className={embedded ? "poll-live-zone poll-live-embedded" : "poll-live-zone"}
          style={{
            flex: 1,
            width: "100%",
            display: "flex",
            justifyContent: "center",
            alignItems: "flex-start",
            padding: embedded
              ? 0
              : isStandaloneResultsSheet
                ? "clamp(0.75rem, 3vw, 1.15rem) clamp(0.9rem, 4vw, 1.5rem) max(1.25rem, env(safe-area-inset-bottom, 0px))"
                : "clamp(1rem, 4vw, 1.75rem) clamp(1rem, 5vw, 2rem) max(2rem, env(safe-area-inset-bottom, 0px))",
            boxSizing: "border-box",
          }}
        >
          <div className="poll-live-panel" style={panelStyle}>
      {showOfflineBanner ? (
        <div
          role="status"
          style={{
            marginBottom: "1rem",
            padding: "0.85rem 1rem",
            borderRadius: "12px",
            border: isDark
              ? "1px solid rgba(251, 191, 36, 0.4)"
              : "1px solid rgba(217, 119, 6, 0.35)",
            background: isDark
              ? "rgba(120, 53, 15, 0.35)"
              : "rgba(254, 243, 199, 0.95)",
            color: isDark ? "#fde68a" : "#92400e",
            textAlign: "center",
          }}
        >
          <p style={{ margin: 0, fontWeight: 700 }}>{getParticipantOfflineLabel()}</p>
          <button
            type="button"
            onClick={() => {
              void loadPoll({ silent: true });
              void loadEventMetaForBranding();
            }}
            style={{
              marginTop: "0.6rem",
              minHeight: "44px",
              padding: "0.5rem 1rem",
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

      {roomIsFull && !showPollLoading ? (
        <div
          role="status"
          style={{
            marginBottom: "1rem",
            padding: "1rem 1.15rem",
            borderRadius: "14px",
            border: `1px solid ${palette.cardBorder}`,
            background: isDark ? "rgba(15, 23, 42, 0.45)" : "rgba(255,255,255,0.6)",
            color: palette.fg2,
            textAlign: "center",
          }}
        >
          <h2
            style={{
              margin: "0 0 0.5rem 0",
              fontSize: "clamp(1.15rem, 3.5vw, 1.35rem)",
              fontWeight: 800,
              color: palette.fg,
            }}
          >
            {getParticipantFullLabel()}
          </h2>
          <p style={{ margin: 0, lineHeight: 1.5, color: palette.muted }}>
            {isContributionPoll
              ? "Impossible d’envoyer une contribution pour le moment. Garde cet écran ou reviens plus tard."
              : "Impossible de voter pour le moment. Garde cet écran ou reviens plus tard."}
          </p>
        </div>
      ) : null}

      {!showPollLoading &&
      !participationLocked &&
      !error &&
      !roomIsFull &&
      !isStandaloneResultsSheet &&
      topUxLabel ? (
        <div
          className="text-center text-sm opacity-80 mb-2"
          style={{
            textAlign: "center",
            fontSize: "0.86rem",
            opacity: 0.82,
            marginBottom: "0.6rem",
            color: palette.muted,
          }}
        >
          {topUxLabel}
        </div>
      ) : null}
      {!showPollLoading &&
      !error &&
      !isStandaloneResultsSheet &&
      !archiveLookup &&
      !eventIsFinishedEarly &&
      consultationPausedSs ? (
        <div
          role="status"
          data-testid="poll-consultation-paused"
          style={{
            marginBottom: "1rem",
            padding: "0.85rem 1rem",
            borderRadius: "12px",
            border: `1px solid ${palette.cardBorder}`,
            background: palette.cardBg,
            color: palette.fg,
            textAlign: "center",
          }}
        >
          <p style={{ margin: 0, fontWeight: 700, color: palette.fg }}>
            Consultation en pause
          </p>
          <p
            style={{
              margin: "0.35rem 0 0",
              fontSize: "0.9rem",
              color: palette.muted,
              lineHeight: 1.45,
            }}
          >
            Les votes sont temporairement fermés. Vous pouvez consulter les
            résultats actuels.
          </p>
        </div>
      ) : null}
      {showPollLoading && !participationLocked && (
        <p style={{ color: palette.muted, marginTop: 0 }}>Chargement...</p>
      )}

      {!showPollLoading && participationLocked ? (
        <PublicTestWaitingPanel
          startsAt={waitingStartsAt}
          message={waitingMessage}
          accent={accent}
          compact={Boolean(embedded)}
        />
      ) : null}

      {!showPollLoading && !participationLocked && error && (
        <p
          style={{
            color: isDark ? "#fecaca" : "#991b1b",
            margin: "0 0 1rem",
            padding: "0.75rem 1rem",
            background: isDark
              ? "rgba(127, 29, 29, 0.35)"
              : "rgba(254, 242, 242, 0.95)",
            borderRadius: "12px",
            border: isDark
              ? "1px solid rgba(248, 113, 113, 0.35)"
              : "1px solid #fecaca",
          }}
          role="alert"
        >
          {error}
        </p>
      )}

      {!showPollLoading &&
        !participationLocked &&
        !error &&
        !poll &&
        !archiveLookup &&
        (sansPollMaisVoteFermeSansResultatsSalle ||
          sceneParticipant === "waiting" ||
          pollFetch404Slug) && (
          <div
            style={{
              marginBottom: "1.25rem",
              padding: sansPollMaisVoteFermeSansResultatsSalle
                ? 0
                : "1rem 1.15rem",
              background: sansPollMaisVoteFermeSansResultatsSalle
                ? "transparent"
                : isDark
                  ? "rgba(15, 23, 42, 0.45)"
                  : "rgba(255,255,255,0.55)",
              borderRadius: sansPollMaisVoteFermeSansResultatsSalle
                ? 0
                : "14px",
              border: sansPollMaisVoteFermeSansResultatsSalle
                ? "none"
                : `1px solid ${palette.cardBorder}`,
              color: palette.fg2,
            }}
          >
            {sansPollMaisVoteFermeSansResultatsSalle ? (
              <CarteVoteTermineAttenteResultats
                accent={accent}
                isDark={isDark}
                hasVoted={Boolean(merciPourVote || aDejaVoteEnStockage)}
                confirmedLabel={voteTakenLabel}
                closedTitle={isContributionPoll ? "Contributions fermées — les résultats arrivent bientôt" : null}
                finishedLabel={isContributionPoll ? "CONTRIBUTIONS TERMINÉES" : "VOTE TERMINÉ"}
                awaitingLabel={null}
                countdownSec={
                  pendingAutoRevealCountdown ? autoRevealCountdownSec : null
                }
              />
            ) : sceneParticipant === "waiting" ||
              pollFetch404Slug ? (
              <>
                <h2
                  style={{
                    margin: "0 0 0.65rem 0",
                    fontSize: "clamp(1.15rem, 3.5vw, 1.35rem)",
                    fontWeight: 800,
                    color: palette.fg,
                    letterSpacing: "-0.02em",
                  }}
                >
                  {pollUxPres.title}
                </h2>
                {pollFetch404Slug ? (
                  <p style={{ margin: "0 0 0.65rem 0", lineHeight: 1.55 }}>
                    {LIVE_UX_BODY_POLL_NO_POLL_SLUG}
                  </p>
                ) : null}
                <p
                  style={{
                    margin: 0,
                    fontSize: "0.9rem",
                    color: palette.muted,
                    lineHeight: 1.5,
                  }}
                >
                  {pollFetch404Slug
                    ? "La salle attend une question active. Reviens dès l’ouverture du vote."
                    : LIVE_UX_BODY_POLL_WAITING}
                </p>
              </>
            ) : null}
          </div>
        )}

      {!showPollLoading && !participationLocked && poll && (
        <>
          {voteOuvert && !roomIsFull && (
            <div style={{ marginBottom: "1rem" }}>
              {shouldShowActiveVotingInstruction({
                voteOuvert,
                hasVoted: hasVotedLocal,
              }) ? (
                <p
                  style={{
                    margin: 0,
                    padding: "0.55rem 0.85rem",
                    background: `color-mix(in srgb, ${accent} ${14 + pollVisualTokens.borderAccentMixPct * 0.28}%, transparent)`,
                    borderRadius: "10px",
                    border: mergeCardBorderWithAccent(
                      palette.cardBorder,
                      accent,
                      Math.min(52, 26 + pollVisualTokens.borderAccentMixPct * 0.55),
                    ),
                    color: isDark ? palette.fg : palette.fg2,
                    ...pollBadgeEtat,
                    textTransform: "none",
                    letterSpacing: "0.04em",
                  }}
                >
                  {votingLabel}
                </p>
              ) : null}
              {chronoVoteActif ? (
                <p
                  style={{
                    margin: "0.5rem 0 0 0",
                    padding: "0.6rem 0.9rem",
                    background: isDark
                      ? "rgba(15, 23, 42, 0.5)"
                      : "rgba(255,255,255,0.7)",
                    borderRadius: "10px",
                    border: `1px solid ${palette.cardBorder}`,
                    color: palette.fg2,
                    fontSize: "0.95rem",
                    fontWeight: 600,
                  }}
                >
                  {chronometreApi?.isPaused ? (
                    <>
                      Chrono en pause
                      {secondesChronoVote !== null ? (
                        <>
                          {" "}
                          <span
                            style={{
                              color: palette.muted,
                              fontWeight: 500,
                            }}
                          >
                            ·
                          </span>{" "}
                          <span
                            style={{
                              fontVariantNumeric: "tabular-nums",
                              fontWeight: 700,
                              color: accent,
                            }}
                          >
                            {formatCountdownVerbose(secondesChronoVote)}
                          </span>
                        </>
                      ) : null}
                    </>
                  ) : secondesChronoVote !== null ? (
                    <>
                      Temps restant{" "}
                      <span
                        style={{ color: palette.muted, fontWeight: 500 }}
                      >
                        ·
                      </span>{" "}
                      <span
                        style={{
                          fontVariantNumeric: "tabular-nums",
                          fontWeight: 800,
                          color: chronoVoteUrgent ? "#f87171" : accent,
                        }}
                      >
                        {formatCountdownVerbose(secondesChronoVote)}
                      </span>
                    </>
                  ) : (
                    "Chrono actif"
                  )}
                </p>
              ) : null}
            </div>
          )}

          {isArticleVariant && articleQuestionClosed ? (
            <div
              role="status"
              data-testid="article-question-closed"
              style={{
                marginBottom: 0,
                padding: 0,
              }}
            >
              <div
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  alignItems: "baseline",
                  gap: "0.4rem 0.65rem",
                  marginBottom: "0.25rem",
                }}
              >
                <h2
                  style={{
                    margin: 0,
                    fontSize: "1rem",
                    fontWeight: 600,
                    color: palette.fg,
                    letterSpacing: "-0.015em",
                    lineHeight: 1.35,
                  }}
                >
                  {poll.title}
                </h2>
                <span
                  style={{
                    fontSize: "0.68rem",
                    fontWeight: 700,
                    letterSpacing: "0.06em",
                    textTransform: "uppercase",
                    color: "#64748b",
                  }}
                >
                  Clôturé
                </span>
              </div>
              {poll.question && poll.question !== poll.title ? (
                <p
                  style={{
                    margin: 0,
                    color: palette.fg2,
                    fontSize: "0.875rem",
                    lineHeight: 1.5,
                  }}
                >
                  {poll.question}
                </p>
              ) : null}
              <PollQuestionDescription
                description={poll.description}
                variant="compact"
                style={{ color: palette.fg2, marginTop: "0.35rem" }}
              />
            </div>
          ) : (
            <section
              style={
                isArticleVariant
                  ? {
                      border: "none",
                      borderRadius: 0,
                      padding: 0,
                      marginBottom: voteOuvert ? "0.65rem" : "0.5rem",
                      background: "transparent",
                      boxShadow: "none",
                    }
                  : {
                      border: voteOuvert
                        ? mergeCardBorderWithAccent(
                            palette.cardBorder,
                            accent,
                            Math.min(
                              48,
                              18 + pollVisualTokens.borderAccentMixPct * 0.65,
                            ),
                          )
                        : `1px solid ${palette.cardBorder}`,
                      borderRadius: "16px",
                      padding: isStandaloneResultsSheet
                        ? "1rem 1.1rem"
                        : "1.25rem 1.35rem",
                      marginBottom: isStandaloneResultsSheet
                        ? "0.75rem"
                        : "1rem",
                      background: voteOuvert
                        ? isDark
                          ? `color-mix(in srgb, ${accent} ${4 + pollVisualTokens.cardAccentTintPct * 0.9}%, rgba(15, 23, 42, 0.4))`
                          : `color-mix(in srgb, ${accent} ${2.5 + pollVisualTokens.cardAccentTintPct * 0.55}%, rgba(255,255,255,0.55))`
                        : isDark
                          ? "rgba(15, 23, 42, 0.4)"
                          : "rgba(255,255,255,0.55)",
                      boxShadow: voteOuvert
                        ? isDark
                          ? `0 ${Math.round(12 * pollVisualTokens.shadowScale)}px ${Math.round(28 * pollVisualTokens.shadowScale)}px rgba(0,0,0,${0.22 + pollVisualTokens.shadowScale * 0.04})`
                          : `0 ${Math.round(10 * pollVisualTokens.shadowScale)}px ${Math.round(24 * pollVisualTokens.shadowScale)}px rgba(15,23,42,${0.06 + pollVisualTokens.shadowScale * 0.02})`
                        : undefined,
                    }
              }
            >
              {isStandaloneResultsSheet ? (
                <p
                  style={{
                    margin: "0 0 0.45rem 0",
                    fontSize: "0.7rem",
                    fontWeight: 800,
                    letterSpacing: "0.12em",
                    textTransform: "uppercase",
                    color: accent,
                  }}
                >
                  Question
                </p>
              ) : null}
              <h2
                style={{
                  fontSize: isArticleVariant
                    ? "1rem"
                    : `clamp(${1.15 * (voteOuvert ? pollVisualTokens.titleClampMul : 1)}rem, 4vw, ${1.5 * (voteOuvert ? pollVisualTokens.titleClampMul : 1)}rem)`,
                  fontWeight: isArticleVariant ? 600 : 800,
                  margin: isArticleVariant ? "0 0 0.35rem 0" : "0 0 0.5rem 0",
                  color: palette.fg,
                  letterSpacing: "-0.02em",
                  lineHeight: 1.3,
                }}
              >
                {poll.title}
              </h2>
              {poll.question && poll.question !== poll.title ? (
                <p
                  style={{
                    margin: isArticleVariant ? "0 0 0.35rem 0" : "0 0 0.35rem 0",
                    color: palette.fg2,
                    fontSize: isArticleVariant ? "0.875rem" : "1.02rem",
                    lineHeight: 1.45,
                  }}
                >
                  {poll.question}
                </p>
              ) : null}
              <PollQuestionDescription
                description={poll.description}
                variant={isArticleVariant ? "compact" : "participant"}
                style={{
                  color: palette.fg2,
                  marginBottom: isArticleVariant ? "0.35rem" : "0.65rem",
                }}
              />
            </section>
          )}

          {!isArticleVariant && articleQuestionClosed ? (
            <div
              role="status"
              data-testid="article-question-closed"
              style={{
                marginBottom: "1rem",
                padding: "0.95rem 1.05rem",
                borderRadius: 14,
                border: `1px solid color-mix(in srgb, ${accent} 35%, transparent)`,
                background: isDark
                  ? "rgba(15, 23, 42, 0.55)"
                  : "color-mix(in srgb, #f8fafc 88%, white)",
              }}
            >
              <p
                style={{
                  margin: 0,
                  fontWeight: 800,
                  color: accent,
                  fontSize: "1.02rem",
                }}
              >
                Cette question est clôturée.
              </p>
              {merciPourVote || aDejaVoteEnStockage || leadSuccess ? (
                <p
                  style={{
                    margin: "0.4rem 0 0",
                    color: palette.fg2,
                    fontSize: "0.92rem",
                    fontWeight: 600,
                  }}
                >
                  Votre participation a bien été enregistrée.
                </p>
              ) : null}
            </div>
          ) : null}

          {attenteProjectionResultats ? (
            <CarteVoteTermineAttenteResultats
              accent={accent}
              isDark={isDark}
              hasVoted={
                // Après envoi Lead/Concours : une seule confirmation (pas Merci vote + Merci form).
                leadSuccess
                  ? false
                  : Boolean(merciPourVote || aDejaVoteEnStockage)
              }
              awaitingLabel={closedAwaitingLabel}
              confirmedLabel={voteTakenLabel}
              closedTitle={isContributionPoll ? "Contributions fermées — les résultats arrivent bientôt" : null}
              finishedLabel={isContributionPoll ? "CONTRIBUTIONS TERMINÉES" : "VOTE TERMINÉ"}
              countdownSec={
                pendingAutoRevealCountdown ? autoRevealCountdownSec : null
              }
            />
          ) : null}

          {voteSubmitting && voteOuvert && (
            <p style={{ color: accent, marginBottom: "0.75rem", fontWeight: 600 }}>
              Envoi du vote...
            </p>
          )}

          {!(isArticleVariant && articleQuestionClosed) &&
            (merciPourVote ||
              showLeadForm ||
              leadSuccess ||
              (isLeadCrm && !voteOuvert && !showLeadForm)) && (
            <>
              {(merciPourVote || aDejaVoteEnStockage) &&
              !showLeadForm &&
              !leadSuccess &&
              // Lead fermé : message « Collecte terminée » (pas Merci vote seul).
              !(isLeadCrm && !voteOuvert) &&
              // Carte décompte auto-reveal porte déjà la confirmation.
              !(attenteProjectionResultats && pendingAutoRevealCountdown) ? (
              <p
                style={{
                  marginBottom: "1rem",
                  padding: "0.75rem 1rem",
                  background: `color-mix(in srgb, ${accent} 18%, transparent)`,
                  borderRadius: "12px",
                  border: `1px solid color-mix(in srgb, ${accent} 35%, transparent)`,
                  color: palette.fg,
                  fontWeight: 600,
                }}
              >
                {voteTakenLabel}
              </p>
              ) : null}
              {leadSuccess ? (
                <p
                  style={{
                    marginBottom: "1rem",
                    padding: "0.75rem 1rem",
                    background: isDark
                      ? "rgba(22, 163, 74, 0.18)"
                      : "rgba(220, 252, 231, 0.9)",
                    borderRadius: "12px",
                    border: "1px solid rgba(34, 197, 94, 0.35)",
                    color: isDark ? "#bbf7d0" : "#166534",
                    fontWeight: 600,
                  }}
                >
                  {LEAD_SUBMIT_SUCCESS_MESSAGE}
                </p>
              ) : null}
              {isLeadCrm &&
              !voteOuvert &&
              !showLeadForm &&
              !leadSuccess ? (
                <p
                  style={{
                    marginBottom: "1rem",
                    padding: "0.75rem 1rem",
                    background: isDark
                      ? "rgba(51, 65, 85, 0.45)"
                      : "rgba(241, 245, 249, 0.95)",
                    borderRadius: "12px",
                    border: `1px solid ${palette.cardBorder}`,
                    color: palette.fg,
                    fontWeight: 600,
                  }}
                  role="status"
                >
                  {leadClosedMessage || LEAD_COLLECTION_CLOSED_MESSAGE}
                </p>
              ) : null}
              {showLeadForm &&
              participantFormDefinition &&
              canSubmitLeadCapture({
                hasVotedTrigger: true,
                leadSubmitted: leadSuccess,
              }) ? (
                <div
                  ref={leadFormAnchorRef}
                  style={{
                    marginBottom: "1rem",
                    padding: "0.9rem",
                    borderRadius: "12px",
                    border: `1px solid ${palette.cardBorder}`,
                    background: palette.card,
                  }}
                >
                  <FormRenderer
                    definition={participantFormDefinition}
                    answers={leadAnswers}
                    onChange={(fieldId, value) => {
                      setLeadAnswers((prev) => ({ ...prev, [fieldId]: value }));
                      setLeadFieldErrors((prev) => {
                        if (!prev[fieldId]) return prev;
                        const next = { ...prev };
                        delete next[fieldId];
                        return next;
                      });
                      if (leadError) setLeadError(null);
                    }}
                    fieldErrors={leadFieldErrors}
                    pollKind={
                      String(poll?.type || "").toUpperCase() === "CONTEST_ENTRY"
                        ? "CONTEST_ENTRY"
                        : "LEAD"
                    }
                    notice={
                      !voteOuvert
                        ? "Le vote est fermé — tu peux encore envoyer ce formulaire."
                        : null
                    }
                    submitting={leadSubmitting}
                    onSubmit={submitLead}
                    error={leadError}
                    accent={accent}
                    textColor={palette.fg}
                    mutedColor={palette.muted}
                    inputStyle={{
                      background: isDark ? "rgba(15,23,42,0.55)" : "#fff",
                      color: palette.fg,
                      border: `1px solid ${palette.cardBorder}`,
                    }}
                  />
                </div>
              ) : null}
            </>
          )}

          {!merciPourVote &&
            aDejaVoteEnStockage &&
            storageVerifie &&
            voteOuvert &&
            !isArticleVariant && (
              <p
                style={{
                  marginBottom: "1rem",
                  padding: "0.75rem 1rem",
                  background: isDark
                    ? "rgba(15, 23, 42, 0.45)"
                    : "rgba(255,255,255,0.6)",
                  borderRadius: "12px",
                  border: `1px solid ${palette.cardBorder}`,
                  color: palette.fg2,
                  fontWeight: 500,
                }}
              >
                {isContributionPoll
                  ? "Tu as déjà envoyé ta contribution pour cette question."
                  : "Tu as déjà voté pour ce sondage."}
              </p>
            )}
          {showQuizAnswerReveal && quizRevealFeedback ? (
            <p
              style={{
                marginBottom: "1rem",
                padding: "0.75rem 1rem",
                background:
                  quizVotedOptionIds.length === 0
                    ? (isDark ? "rgba(22, 163, 74, 0.2)" : "rgba(220, 252, 231, 0.9)")
                    : quizAnsweredCorrectly
                      ? (isDark ? "rgba(22, 163, 74, 0.24)" : "rgba(220, 252, 231, 0.9)")
                      : (isDark ? "rgba(239, 68, 68, 0.22)" : "rgba(254, 226, 226, 0.92)"),                borderRadius: "12px",
                border:
                  quizVotedOptionIds.length === 0 || quizAnsweredCorrectly
                    ? (isDark
                        ? "1px solid rgba(74, 222, 128, 0.45)"
                        : "1px solid rgba(22, 163, 74, 0.35)")
                    : (isDark
                        ? "1px solid rgba(248, 113, 113, 0.4)"
                        : "1px solid rgba(239, 68, 68, 0.35)"),
                color:
                  quizVotedOptionIds.length === 0 || quizAnsweredCorrectly
                    ? (isDark ? "#bbf7d0" : "#166534")
                    : (isDark ? "#fecaca" : "#991b1b"),
                fontWeight: 700,
                fontSize: "0.92rem",
              }}
            >
              {quizRevealFeedback}            </p>
          ) : null}

          {voteError && (
            <p
              style={{
                color: isDark ? "#fecaca" : "#991b1b",
                marginBottom: "1rem",
                padding: "0.75rem",
                background: isDark
                  ? "rgba(127, 29, 29, 0.35)"
                  : "rgba(254, 242, 242, 0.95)",
                borderRadius: "12px",
                border: isDark
                  ? "1px solid rgba(248, 113, 113, 0.35)"
                  : "1px solid #fecaca",
              }}
              role="alert"
            >
              {voteError}
            </p>
          )}

          {voteOuvert && !roomIsFull ? (
            <div
              style={{
                opacity: merciPourVote ? 0.58 : 1,
                transition: "opacity 0.35s ease",
                marginBottom: showBlocResultatsEnDirect ? "1.75rem" : 0,
                paddingBottom: showBlocResultatsEnDirect ? "1.25rem" : 0,
                borderBottom: showBlocResultatsEnDirect
                  ? `1px solid ${palette.cardBorder}`
                  : "none",
              }}
            >
              {!isArticleVariant ? (
                <h3
                  style={{
                    fontSize: "0.78rem",
                    fontWeight: 800,
                    letterSpacing: "0.1em",
                    textTransform: "uppercase",
                    marginBottom: "0.75rem",
                    color: accent,
                  }}
                >
                  {isContributionPoll
                    ? "Ta contribution"
                    : isRankingPoll
                      ? "Ton classement"
                      : "Ton choix"}
                </h3>
              ) : null}
              {!votesBloques && formNotice ? (
                <p
                  style={{
                    fontSize: isArticleVariant ? "0.8125rem" : "0.88rem",
                    color: palette.muted2,
                    marginBottom: isArticleVariant ? "0.55rem" : "0.75rem",
                    lineHeight: 1.45,
                    padding: isArticleVariant ? "0.45rem 0.55rem" : "0.65rem 0.75rem",
                    borderRadius: "10px",
                    background: isDark
                      ? "rgba(15, 23, 42, 0.4)"
                      : "rgba(255,255,255,0.55)",
                    border: `1px solid ${palette.cardBorder}`,
                  }}
                >
                  {formNotice}
                </p>
              ) : null}
              {!votesBloques && !isArticleVariant ? (
                <p
                  style={{
                    fontSize: "0.88rem",
                    color: palette.muted,
                    marginBottom: "0.85rem",
                    lineHeight: 1.45,
                  }}
                >
                  {isContributionPoll
                    ? "Envoie une seule contribution pour cette question."
                    : isRankingPoll
                    ? "Réorganise les propositions, puis confirme ton classement."
                    : isRatingPoll
                      ? "Choisis une note, puis valide."
                      : isMultipleChoice
                        ? "Coche une ou plusieurs réponses, puis valide."
                        : "Choisis une réponse, puis valide."}
                </p>
              ) : null}
              {enModeDejaVote ? (
                <p
                  style={{
                    margin: "0 0 0.85rem 0",
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "0.4rem",
                    padding: "0.34rem 0.62rem",
                    borderRadius: "9999px",
                    fontSize: "0.76rem",
                    fontWeight: 700,
                    letterSpacing: "0.04em",
                    textTransform: "uppercase",
                    color: isDark ? "#bbf7d0" : "#166534",
                    background: isDark
                      ? "rgba(22, 163, 74, 0.22)"
                      : "rgba(34, 197, 94, 0.16)",
                    border: isDark
                      ? "1px solid rgba(34, 197, 94, 0.45)"
                      : "1px solid rgba(22, 163, 74, 0.35)",
                  }}
                >
                  {isContributionPoll
                    ? "Contribution enregistrée"
                    : isRankingPoll
                      ? "Classement enregistré"
                      : "Choix valide"}
                </p>
              ) : null}
              {isContributionPoll && !enModeDejaVote ? (
                <OpenContributionBallot
                  type={poll?.type}
                  disabled={votesBloques || voteSubmitting}
                  onSubmit={(text) => {
                    void submitContribution(text);
                  }}
                />
              ) : isRankingPoll && !enModeDejaVote ? (
                <RankingBallot
                  pollId={pollId}
                  options={poll?.options || []}
                  sessionId={
                    typeof window !== "undefined" ? getOrCreateVoterSessionId() : ""
                  }
                  shuffle={poll?.rankingShuffle !== false}
                  disabled={votesBloques}
                  onConfirm={(orderedOptionIds) => {
                    void submitRanking(orderedOptionIds);
                  }}
                />
              ) : isRatingPoll && !enModeDejaVote ? (
                <RatingScaleBallot
                  options={poll?.options || []}
                  minLabel={poll?.ratingMinLabel}
                  maxLabel={poll?.ratingMaxLabel}
                  selectedOptionId={selectedOptionId}
                  disabled={votesBloques}
                  mutedColor={palette.muted}
                  onSelect={setSelectedOptionId}
                />
              ) : enModeDejaVote && optionsDejaVote.length === 0 ? (
                <p
                  style={{
                    margin: 0,
                    fontSize: "0.9rem",
                    color: palette.muted,
                  }}
                >
                  {isContributionPoll
                    ? "Ta contribution est bien enregistrée."
                    : "Ton vote est bien enregistré."}
                </p>
              ) : (
                <ul style={{ listStyle: "none", padding: 0, margin: 0 }}>
                {optionsDejaVote.map((opt) => (
                  <li
                    key={opt.id}
                    style={{
                      marginBottom: isArticleVariant ? "0.45rem" : "0.75rem",
                      display: "flex",
                      flexWrap: "wrap",
                      alignItems: "flex-start",
                      gap: isArticleVariant ? "0.5rem" : "0.65rem",
                      padding: isArticleVariant ? "0.65rem 0.75rem" : "0.85rem 1rem",
                      minHeight: isArticleVariant ? 44 : undefined,
                      borderRadius: isArticleVariant ? 10 : "14px",
                      border: mergeCardBorderWithAccent(
                        palette.cardBorder,
                        accent,
                        Math.min(42, 12 + pollVisualTokens.borderAccentMixPct * 0.5),
                      ),
                      background: isDark
                        ? `color-mix(in srgb, ${accent} ${2.5 + pollVisualTokens.cardAccentTintPct * 0.5}%, rgba(15, 23, 42, 0.35))`
                        : `color-mix(in srgb, ${accent} ${1.5 + pollVisualTokens.cardAccentTintPct * 0.35}%, rgba(255,255,255,0.65))`,
                      boxSizing: "border-box",
                    }}
                  >
                    {isMultipleChoice ? (
                      <label
                        style={{
                          display: "flex",
                          alignItems: "flex-start",
                          gap: "0.5rem",
                          cursor: votesBloques ? "not-allowed" : "pointer",
                          flex: 1,
                          minWidth: 0,
                        }}
                      >
                        <input
                          type="checkbox"
                          checked={selectedOptionIds.includes(opt.id)}
                          disabled={votesBloques}
                          onChange={() => toggleOptionMultiple(opt.id)}
                          style={{ marginTop: "0.25rem" }}
                        />
                        <span
                          style={{
                            color: palette.fg,
                            fontSize: isArticleVariant ? "0.875rem" : undefined,
                            fontWeight: isArticleVariant ? 500 : undefined,
                            lineHeight: 1.4,
                          }}
                        >
                          {isArticleVariant ? (
                            opt.label
                          ) : (
                            <strong>{opt.label}</strong>
                          )}
                        </span>
                      </label>
                    ) : (
                      <label
                        style={{
                          display: "flex",
                          alignItems: "flex-start",
                          gap: "0.5rem",
                          cursor: votesBloques ? "not-allowed" : "pointer",
                          flex: 1,
                          minWidth: 0,
                        }}
                      >
                        <input
                          type="radio"
                          name={`avote-poll-${pollId}`}
                          checked={selectedOptionId === opt.id}
                          disabled={votesBloques}
                          onChange={() => setSelectedOptionId(opt.id)}
                          style={{ marginTop: "0.25rem" }}
                        />
                        <span
                          style={{
                            color: palette.fg,
                            fontSize: isArticleVariant ? "0.875rem" : undefined,
                            fontWeight: isArticleVariant ? 500 : undefined,
                            lineHeight: 1.4,
                          }}
                        >
                          {isArticleVariant ? (
                            opt.label
                          ) : (
                            <strong>{opt.label}</strong>
                          )}
                        </span>
                      </label>
                    )}
                  </li>
                ))}
              </ul>
              )}
              {!enModeDejaVote && !isRankingPoll && !isContributionPoll ? (
                <div style={{ marginTop: isArticleVariant ? "0.75rem" : "1.15rem" }}>
                {hasAlreadyVotedLeadContest ? (
                  <p
                    style={{
                      margin: "0 0 0.65rem 0",
                      fontSize: isArticleVariant ? "0.8125rem" : "0.84rem",
                      color: palette.muted,
                      fontWeight: 600,
                    }}
                  >
                    Tu peux modifier ta réponse tant que le vote est ouvert.
                  </p>
                ) : null}
                <button
                  className="poll-live-submit"
                  type="button"
                  onClick={submitVote}
                  disabled={
                    votesBloques ||
                    !hasSelectionValide ||
                    (hasAlreadyVotedLeadContest && !selectionChangedFromStoredVote)
                  }
                  style={{
                    width: "100%",
                    maxWidth: isArticleVariant ? "100%" : "22rem",
                    minHeight: isArticleVariant ? 44 : undefined,
                    padding: isArticleVariant
                      ? "0.7rem 1rem"
                      : `${1.05 * pollVisualTokens.ctaScale}rem ${1.4 * pollVisualTokens.ctaScale}rem`,
                    fontSize: isArticleVariant
                      ? "0.875rem"
                      : `clamp(${1 * pollVisualTokens.ctaScale}rem, 3.5vw, ${1.1 * pollVisualTokens.ctaScale}rem)`,
                    borderRadius: isArticleVariant ? 10 : "14px",
                    border: "none",
                    background:
                      votesBloques ||
                      !hasSelectionValide ||
                      (hasAlreadyVotedLeadContest &&
                        !selectionChangedFromStoredVote)
                        ? isDark
                          ? "rgba(148, 163, 184, 0.35)"
                          : "#94a3b8"
                        : pollCtaGradient,
                    color: "#fff",
                    cursor:
                      votesBloques ||
                      !hasSelectionValide ||
                      (hasAlreadyVotedLeadContest &&
                        !selectionChangedFromStoredVote)
                        ? "not-allowed"
                        : "pointer",
                    fontWeight: isArticleVariant ? 700 : 800,
                    boxShadow:
                      votesBloques ||
                      !hasSelectionValide ||
                      (hasAlreadyVotedLeadContest &&
                        !selectionChangedFromStoredVote) ||
                      isArticleVariant
                        ? "none"
                        : `0 ${Math.round(8 * pollVisualTokens.shadowScale)}px ${Math.round(30 * pollVisualTokens.shadowScale)}px rgba(0, 0, 0, ${isDark ? 0.3 : 0.2})`,
                  }}
                >
                  {voteSubmitting
                    ? "Envoi…"
                    : hasAlreadyVotedLeadContest
                      ? "Modifier ma réponse"
                      : "Valider mon vote"}
                </button>
              </div>
              ) : null}
            </div>
          ) : null}

          {showBlocResultatsEnDirect ? (
            <section
              ref={resultsAnchorRef}
              style={{
                marginTop: voteOuvert ? 0 : isStandaloneResultsSheet ? 0 : "0.5rem",
                padding: isStandaloneResultsSheet
                  ? "1rem 1.1rem"
                  : "1.25rem 1.35rem",
                borderRadius: "16px",
                border: resultsBlockSurfaces.border,
                background: resultsBlockSurfaces.background,
                boxShadow: resultsBlockSurfaces.boxShadow,
                backdropFilter: "blur(10px)",
              }}
            >
              <h3
                style={{
                  fontSize: `clamp(${1 * resultsCardTokens.titleClampMul}rem, 2.8vw, ${1.12 * resultsCardTokens.titleClampMul}rem)`,
                  margin: "0 0 0.35rem 0",
                  color: palette.fg,
                  fontWeight: resultsCardTokens.stateBadgeWeight,
                  letterSpacing: "-0.02em",
                }}
              >
                {isContestEntry
                  ? getContestParticipantPhaseLabel({
                      hasWinners:
                        contestPublicWinners.length > 0 ||
                        affichageResultatsPublic,
                    })
                  : isStandaloneResultsSheet
                    ? "Résultats"
                    : resultsBlockTitle}
              </h3>
              {isContestEntry ? (
                <p
                  style={{
                    margin: "0 0 1rem 0",
                    fontSize: "0.82rem",
                    color: palette.muted,
                  }}
                >
                  {contestPublicWinners.length > 0 || affichageResultatsPublic
                    ? "Les gagnants sont affichés ci-dessous."
                    : "Le tirage est piloté par l’organisateur."}
                </p>
              ) : isOpenTextPoll && poll?.openTextPublic !== true ? (
                <p
                  style={{
                    margin: "0 0 1rem 0",
                    fontSize: "0.82rem",
                    color: palette.muted,
                  }}
                >
                  Les contributions sont privées. Seuls les organisateurs autorisés peuvent les consulter.
                </p>
              ) : voteOuvert ? (
                <p
                  style={{
                    margin: "0 0 1rem 0",
                    fontSize: "0.82rem",
                    color: palette.muted,
                  }}
                >
                  {isContributionPoll
                    ? "Les contributions publiées se mettent à jour après modération."
                    : "Totaux mis à jour en temps réel pendant le vote."}
                </p>
              ) : (
                <p
                  style={{
                    margin: "0 0 0.85rem 0",
                    fontSize: "0.82rem",
                    color: palette.muted,
                  }}
                >
                  {isContributionPoll
                    ? "Contributions publiées pour cette question."
                    : isRatingPoll
                    ? "Répartition des notes, de la plus basse à la plus haute."
                    : isRankingPoll
                      ? "Position collective selon les points et le rang moyen."
                      : isStandaloneResultsSheet && totalVotesResults > 0
                        ? `${totalVotesResults} vote${totalVotesResults !== 1 ? "s" : ""} au total`
                        : "Classement par nombre de votes."}
                </p>
              )}
              {isContestEntry ? (
                <div
                  style={{
                    borderRadius: "12px",
                    border: `1px solid ${palette.cardBorder}`,
                    background: isDark
                      ? "rgba(15, 23, 42, 0.45)"
                      : "rgba(255,255,255,0.6)",
                    padding: "0.9rem 1rem",
                  }}
                >
                  <p style={{ margin: 0, fontSize: "0.82rem", color: palette.muted }}>
                    Lot à gagner
                  </p>
                  <p
                    style={{
                      margin: "0.22rem 0 0 0",
                      fontSize: "1rem",
                      fontWeight: 800,
                      color: accent,
                      overflowWrap: "anywhere",
                    }}
                  >
                    {String(poll?.contestPrize || "").trim() || "Lot à gagner non précisé"}
                  </p>
                  <p
                    style={{
                      margin: "0.75rem 0 0 0",
                      fontSize: "0.86rem",
                      color: palette.fg2,
                      fontWeight: 700,
                    }}
                  >
                    Participants inscrits : {contestEligibleCountFromPoll(poll)}
                  </p>
                  <p style={{ margin: "0.35rem 0 0 0", fontSize: "0.8rem", color: palette.muted }}>
                    Les gagnants seront annoncés par l’organisateur.
                  </p>
                  {isContestWinnerMe ? (
                    <p
                      style={{
                        margin: "0.65rem 0 0 0",
                        fontSize: "0.86rem",
                        fontWeight: 800,
                        color: "#16a34a",
                      }}
                    >
                      {CONTEST_WINNER_SELF_CONGRATS}
                    </p>
                  ) : contestPublicWinners.length > 0 ? (
                    <p
                      style={{
                        margin: "0.65rem 0 0 0",
                        fontSize: "0.86rem",
                        fontWeight: 700,
                        color: palette.fg2,
                      }}
                    >
                      {CONTEST_PUBLIC_WINNERS_ANNOUNCE_TITLE}
                    </p>
                  ) : null}
                  {contestPublicWinners.length > 0 ? (
                    <div
                      style={{
                        marginTop: "0.75rem",
                        borderTop: `1px solid ${palette.cardBorder}`,
                        paddingTop: "0.65rem",
                      }}
                    >
                      <p
                        style={{
                          margin: 0,
                          fontSize: "0.74rem",
                          fontWeight: 800,
                          letterSpacing: "0.06em",
                          textTransform: "uppercase",
                          color: palette.muted,
                        }}
                      >
                        {CONTEST_PUBLIC_WINNERS_ANNOUNCE_TITLE}
                      </p>
                      <ul style={{ margin: "0.45rem 0 0 1rem", padding: 0, color: palette.fg2 }}>
                        {contestPublicWinners.map((w) => (
                          <li key={String(w.id)} style={{ marginBottom: "0.28rem" }}>
                            {String(w.displayName || "Gagnant")}
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : null}
                </div>
              ) : isRankingPoll ? (
                <RankingResultsBlock results={poll?.rankingResults} />
              ) : isRatingPoll ? (
                <RatingResultsBlock results={poll?.ratingResults} />
              ) : isOpenTextPoll ? (
                poll?.openTextPublic === true ? (
                  <OpenTextResultsBlock results={poll?.openTextResults} pollId={poll?.id} />
                ) : null
              ) : isWordCloudPoll ? (
                <WordCloudResultsBlock results={poll?.wordCloudResults} pollId={poll?.id} />
              ) : pollEstNotation ? (
                <>
                  <style>{`
                    @keyframes avote-poll-moyenne-pulse {
                      0% { transform: scale(1.06); opacity: 0.75; }
                      100% { transform: scale(1); opacity: 1; }
                    }
                  `}</style>
                  <div
                    style={{
                      marginBottom: "1.15rem",
                      padding:
                        "clamp(1rem, 2.5vw, 1.35rem) clamp(1.1rem, 3vw, 1.5rem)",
                      borderRadius: "16px",
                      background: isDark
                        ? "linear-gradient(165deg, rgba(13, 148, 136, 0.2) 0%, rgba(15, 23, 42, 0.75) 100%)"
                        : "linear-gradient(165deg, rgba(13, 148, 136, 0.14) 0%, rgba(255, 255, 255, 0.92) 100%)",
                      border: isDark
                        ? "1px solid rgba(45, 212, 191, 0.35)"
                        : "1px solid rgba(45, 212, 191, 0.45)",
                    }}
                  >
                    <p
                      style={{
                        margin: 0,
                        fontSize: "0.72rem",
                        fontWeight: 800,
                        letterSpacing: "0.14em",
                        textTransform: "uppercase",
                        color: isDark ? "#99f6e4" : "#0d9488",
                      }}
                    >
                      MOYENNE
                    </p>
                    <p
                      key={notationMoyennePulse}
                      style={{
                        margin: "0.4rem 0 0 0",
                        fontSize: "clamp(2.35rem, 11vw, 3.85rem)",
                        fontWeight: 900,
                        fontVariantNumeric: "tabular-nums",
                        lineHeight: 1,
                        color: isDark ? "#f0fdfa" : "#0f172a",
                        letterSpacing: "-0.04em",
                        animation:
                          notationMoyennePulse > 0
                            ? "avote-poll-moyenne-pulse 0.48s cubic-bezier(0.33, 1, 0.68, 1)"
                            : "none",
                      }}
                    >
                      {formatNotationMoyenneUneDecimale(
                        notationResultStats.moyenne,
                      )}
                    </p>
                    <p
                      style={{
                        margin: "0.65rem 0 0 0",
                        fontSize: "0.92rem",
                        fontWeight: 600,
                        color: palette.muted,
                      }}
                    >
                      {notationResultStats.total} vote
                      {notationResultStats.total !== 1 ? "s" : ""} au total
                    </p>
                  </div>
                </>
              ) : null}
              {!isContestEntry && !isRatingPoll && !isRankingPoll && !isContributionPoll ? (
                <ul style={{ listStyle: "none", padding: 0, margin: 0 }}>
                {optionsPourResultatsTriees.map((opt) => {
                  const optVotes =
                    Number(opt.voteCount ?? opt.votes ?? 0) || 0;
                  const percentRaw =
                    totalVotesResults > 0
                      ? (optVotes / totalVotesResults) * 100
                      : 0;
                  const percentRounded = Math.round(percentRaw * 10) / 10;
                  const percentLabel =
                    percentRounded === 0
                      ? "0"
                      : Number.isInteger(percentRounded)
                        ? String(percentRounded)
                        : percentRounded.toFixed(1);
                  const isQuizCorrect =
                    showQuizAnswerReveal && Boolean(opt?.isCorrect);
                  // Leader populaire + bonne réponse Quiz peuvent coexister (badges distincts).
                  const isWinner =
                    maxVotesResults > 0 && optVotes === maxVotesResults;
                  const badgeLeaderLabel = getParticipantResultsOptionBadgeLabel({
                    voteOuvert,
                    isQuiz,
                    quizRevealed: showQuizAnswerReveal,
                    isCorrect: Boolean(opt?.isCorrect),
                    isWinner,
                    isTie: isWinner && resultsLeadIsTie,
                  });
                  const highlightRow = isWinner || isQuizCorrect;
                  const barWidthPct = resultsBarsAnimated
                    ? Math.min(100, percentRaw)
                    : 0;

                  return (
                    <li
                      key={opt.id}
                      style={{
                        marginBottom: isStandaloneResultsSheet
                          ? "0.75rem"
                          : "1rem",
                        display: "block",
                        ...(highlightRow
                          ? {
                              padding: "0.65rem 0.75rem",
                              marginLeft: "-0.25rem",
                              marginRight: "-0.25rem",
                              background: isQuizCorrect
                                ? isDark
                                  ? "rgba(22, 163, 74, 0.16)"
                                  : "rgba(220, 252, 231, 0.85)"
                                : `color-mix(in srgb, ${accent} 14%, transparent)`,
                              borderRadius: "10px",
                              borderLeft: `4px solid ${
                                isQuizCorrect ? "#16a34a" : accent
                              }`,
                            }
                          : {}),
                      }}
                    >
                      <div
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          gap: "0.75rem",
                          marginBottom: "0.35rem",
                          fontSize: "0.875rem",
                          lineHeight: 1.4,
                        }}
                      >
                        <span
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: "0.5rem",
                            minWidth: 0,
                            flexWrap: "wrap",
                          }}
                        >
                          <strong>{opt.label}</strong>
                          {badgeLeaderLabel ? (
                            <span
                              style={{
                                fontSize: "0.7rem",
                                fontWeight: 700,
                                textTransform: "uppercase",
                                letterSpacing: "0.02em",
                                color: "#fff",
                                background: isQuizCorrect ? "#16a34a" : accent,
                                padding: "0.15rem 0.45rem",
                                borderRadius: "9999px",
                              }}
                            >
                              {badgeLeaderLabel}
                            </span>
                          ) : null}
                        </span>
                        <span
                          style={{
                            color: palette.muted,
                            whiteSpace: "nowrap",
                            flexShrink: 0,
                          }}
                        >
                          {isTestModeEffective ? (
                            formatTestModeVoteCountLabel(optVotes)
                          ) : (
                            <>
                              {percentLabel}% ({optVotes} vote
                              {optVotes !== 1 ? "s" : ""})
                            </>
                          )}
                        </span>
                      </div>
                      <div
                        style={{
                          width: "100%",
                          height: "8px",
                          background: isDark
                            ? "rgba(148, 163, 184, 0.25)"
                            : "rgba(15, 23, 42, 0.1)",
                          borderRadius: "9999px",
                          overflow: "hidden",
                        }}
                      >
                        <div
                          style={{
                            width: `${barWidthPct}%`,
                            height: "100%",
                            background: isQuizCorrect
                              ? "#16a34a"
                              : isWinner
                                ? accent
                                : `color-mix(in srgb, ${accent} 82%, ${isDark ? "#0f172a" : "#94a3b8"})`,
                            borderRadius: "9999px",
                            transition: "width 0.5s ease",
                          }}
                        />
                      </div>
                    </li>
                  );
                })}
                </ul>
              ) : null}
            </section>
          ) : null}

          {/* Fallback liste textuelle FINISHED — jamais en articles (suppressResults). */}
          {!suppressResults &&
          !voteOuvert &&
          !showBlocResultatsEnDirect &&
          !attenteProjectionResultats &&
          String(liveScene || "").toLowerCase() === "finished" ? (
            <>
              <h3
                style={{
                  fontSize: "1rem",
                  marginBottom: "0.75rem",
                  color: palette.fg,
                  fontWeight: 800,
                }}
              >
                {isContestEntry
                  ? getContestParticipantPhaseLabel({
                      hasWinners:
                        contestPublicWinners.length > 0 ||
                        affichageResultatsPublic,
                    })
                  : "Résultats"}
              </h3>
              {isContestEntry ? (
                <div
                  style={{
                    borderRadius: "12px",
                    border: `1px solid ${palette.cardBorder}`,
                    background: isDark
                      ? "rgba(15, 23, 42, 0.45)"
                      : "rgba(255,255,255,0.6)",
                    padding: "0.85rem 0.95rem",
                  }}
                >
                  <p style={{ margin: 0, fontSize: "0.82rem", color: palette.muted }}>
                    Lot à gagner
                  </p>
                  <p
                    style={{
                      margin: "0.22rem 0 0 0",
                      fontSize: "0.98rem",
                      fontWeight: 800,
                      color: accent,
                      overflowWrap: "anywhere",
                    }}
                  >
                    {String(poll?.contestPrize || "").trim() || "Lot à gagner non précisé"}
                  </p>
                  <p
                    style={{
                      margin: "0.7rem 0 0 0",
                      color: palette.fg2,
                      fontSize: "0.86rem",
                      fontWeight: 700,
                    }}
                  >
                    Participants inscrits : {contestEligibleCountFromPoll(poll)}
                  </p>
                  {isContestWinnerMe ? (
                    <p
                      style={{
                        margin: "0.6rem 0 0 0",
                        fontSize: "0.86rem",
                        fontWeight: 800,
                        color: "#16a34a",
                      }}
                    >
                      {CONTEST_WINNER_SELF_CONGRATS}
                    </p>
                  ) : null}
                </div>
              ) : isRankingPoll ? (
                <RankingResultsBlock results={poll?.rankingResults} />
              ) : isRatingPoll ? (
                <RatingResultsBlock results={poll?.ratingResults} />
              ) : isOpenTextPoll ? (
                poll?.openTextPublic === true ? (
                  <OpenTextResultsBlock results={poll?.openTextResults} pollId={poll?.id} />
                ) : (
                  <p style={{ margin: 0, color: palette.muted }}>
                    Les contributions sont privées. Seuls les organisateurs autorisés peuvent les consulter.
                  </p>
                )
              ) : isWordCloudPoll ? (
                <WordCloudResultsBlock results={poll?.wordCloudResults} pollId={poll?.id} />
              ) : (
              <ul style={{ listStyle: "none", padding: 0, margin: 0 }}>
                {optionsPourVote.map((opt) => {
                  const optVotes =
                    Number(opt.voteCount ?? opt.votes ?? 0) || 0;
                  return (
                    <li
                      key={opt.id}
                      style={{ marginBottom: "0.85rem" }}
                    >
                      <span style={{ color: palette.fg }}>
                        <strong>{opt.label}</strong>{" "}
                        <span
                          style={{
                            color: palette.muted,
                            fontSize: "0.9rem",
                          }}
                        >
                          — {optVotes} vote{optVotes !== 1 ? "s" : ""}
                        </span>
                      </span>
                    </li>
                  );
                })}
              </ul>
              )}
            </>
          ) : null}
        </>
      )}
          </div>
        </div>
        {!embedded ? (
          <footer
            style={{
              flexShrink: 0,
              padding: "0.9rem clamp(1rem, 4vw, 1.5rem) max(1rem, env(safe-area-inset-bottom, 0px))",
              borderTop: `1px solid ${palette.headerBorder}`,
              background: palette.footerBg,
              backdropFilter: "blur(8px)",
              textAlign: "center",
            }}
          >
            <Link
              href={retourHref}
              style={
                isStandaloneResultsSheet
                  ? {
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      minHeight: "48px",
                      padding: "0.65rem 1.35rem",
                      borderRadius: "12px",
                      background: pollCtaGradient,
                      color: "#fff",
                      fontSize: "0.95rem",
                      fontWeight: 800,
                      textDecoration: "none",
                      boxShadow: `0 8px 24px rgba(0, 0, 0, ${isDark ? 0.28 : 0.16})`,
                    }
                  : {
                      color: palette.muted,
                      fontSize: "0.82rem",
                      fontWeight: 600,
                      textDecoration: "none",
                    }
              }
            >
              {isStandaloneResultsSheet
                ? "Retour à la salle"
                : retourLabel}
            </Link>
          </footer>
        ) : null}
      </ShellTag>
    </>
  );
}
