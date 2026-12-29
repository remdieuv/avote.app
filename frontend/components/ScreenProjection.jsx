"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useSearchParams } from "next/navigation";
import { io } from "socket.io-client";
import { ScreenAutoRevealWait } from "./ScreenAutoRevealWait";
import { ScreenFinished, ScreenWaiting } from "./ScreenLiveScenes";
import { ScreenQuestion } from "./ScreenQuestion";
import { ScreenResults } from "./ScreenResults";
import { ModeBanner } from "./ModeBanner";
import { resolveApiAssetUrlNullable } from "@/lib/assetUrl";
import {
  chronoRestantSecondes,
  syncQuestionTimerClockOffset,
} from "@/lib/chronoFormat";
import { API_URL, SOCKET_URL } from "@/lib/config";
import { resolveIsTestMode } from "@/lib/eventParticipationMode";
import { SCREEN_UNIT } from "@/lib/screenLayout";
import {
  getScreenClosedDiffusionLabel,
  getScreenDiffusionLabel,
  resolveScreenQuestionProgress,
  shouldRenderScreenAutoRevealWait,
  shouldRenderScreenFinished,
  shouldShowScreenCornerQr,
} from "@/lib/diffusionUx";
import {
  LIVE_UX_LOCAL,
  LIVE_UX_STATE,
  getLiveStateLabel,
  getLiveStatePresentation,
  getLiveStateTone,
} from "@/lib/liveStateUx";
import {
  getLiveStateVisualTokens,
  screenShellTopBorderStyle,
  screenStateTitleFontSizeClamp,
} from "@/lib/liveStateVisual";
import { normalizeConsultationModeUi } from "@/lib/consultationMode";
import {
  exchangeRehearsalAccess,
  isPublicTestLockedHttpResponse,
  participantFetchInit,
  resolveRehearsalTokenForSlug,
} from "@/lib/publicTestParticipation";
import {
  applyMainDisplayToClientState,
  applyScreenBModeToClientState,
  applyScreenUpdateToClientState,
  clearScreenBDisplayState,
  normalizeScreenDisplayState,
  readScreenBDisplayState,
  resolveScreenBIndependentMode,
  resolveScreenClientDisplayState,
  screenFollowsMainDisplay,
  screenPayloadMatchesClient,
  withScreenBIndepQuery,
  writeScreenBDisplayState,
  writeScreenBIndependent,
} from "@/lib/screenBFollowMode";

function wrapWithBlackout(blackout, node) {
  return (
    <>
      {node}
      {blackout ? (
        <div
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 2147483647,
            background: "#000",
          }}
          aria-hidden
        />
      ) : null}
    </>
  );
}

/**
 * Scène plein écran : le bandeau TEST et la mention automatique réservent leur
 * hauteur, la projection occupe le reste sans chevauchement.
 */
function ScreenStage({ testMode, showModeAuto, corner, children }) {
  return (
    <div
      data-testid="screen-stage"
      style={{
        position: "relative",
        zIndex: 1,
        height: "100dvh",
        overflow: "hidden",
        display: "flex",
        flexDirection: "column",
        fontSize: SCREEN_UNIT,
      }}
    >
      {testMode ? <ModeBanner mode="test" variant="screen" /> : null}
      <div
        style={{
          position: "relative",
          flex: "1 1 0",
          minHeight: 0,
          display: "flex",
          flexDirection: "column",
        }}
      >
        {corner}
        {children}
      </div>
      {showModeAuto ? (
        <div
          style={{
            flexShrink: 0,
            padding: "0.3em 0",
            textAlign: "center",
            fontFamily: 'system-ui, "Segoe UI", Roboto, sans-serif',
            background: "#0c1222",
          }}
        >
          <span
            style={{
              fontSize: "0.85em",
              fontWeight: 700,
              letterSpacing: "0.16em",
              textTransform: "uppercase",
              color: "rgba(226, 232, 240, 0.6)",
            }}
          >
            Mode automatique
          </span>
        </div>
      ) : null}
    </div>
  );
}

/** VOTABLE vert, RÉSULTATS bleu, attente / autres gris */
function accentEcranLive(scene) {
  const s = String(scene || "").toLowerCase();
  if (s === "voting" || s === "question") return "#22c55e";
  if (s === "results") return "#3b82f6";
  return "#64748b";
}

/** @param {string | null | undefined} live */
function deriveDisplayFromLive(live) {
  const s = String(live || "").toLowerCase();
  if (s === "results") return "results";
  if (s === "voting") return "question";
  if (s === "paused") return "black";
  if (s === "finished") return "waiting";
  if (s === "waiting") return "waiting";
  return "waiting";
}

function roomOverlayAlpha(strength) {
  const s = String(strength || "").toLowerCase();
  if (s === "low") return 0.3;
  if (s === "strong") return 0.65;
  return 0.48;
}

/**
 * Projection salle : même flux live que /p/[slug], sans vote.
 * @param {{
 *   slugPublic: string;
 *   screenId?: string | null;
 *   getPollUrl: () => string;
 *   onSurfaceChange?: (surface: "question" | "results" | "other") => void;
 *   onAllowCornerQrChange?: (allow: boolean) => void;
 * }} props
 */
export function ScreenProjection({
  slugPublic,
  screenId = null,
  getPollUrl,
  onSurfaceChange,
  onAllowCornerQrChange,
}) {
  const searchParams = useSearchParams();
  const normalizedScreenId =
    typeof screenId === "string" && /^[A-Za-z0-9_-]{1,24}$/.test(screenId)
      ? screenId.trim().toLowerCase()
      : null;
  const screenIdLabel = normalizedScreenId ? normalizedScreenId.toUpperCase() : null;
  /**
   * Écran B : sync avec A (défaut) ou indépendant.
   * URL `indep` > socket régie > localStorage > défaut sync.
   */
  const indepParam = searchParams?.get("indep") ?? searchParams?.get("independent");
  const initialBMode = resolveScreenBIndependentMode({
    slug: slugPublic,
    searchParam: indepParam,
  });
  const initialBDisplay =
    normalizedScreenId === "b" && initialBMode.independent
      ? readScreenBDisplayState(slugPublic)
      : null;
  const [poll, setPoll] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  /**
   * false tant que l’échange ?reh= (cookie + sessionStorage) n’est pas tenté.
   * Évite un 403 transitoire GET /p avant l’autorisation répétition.
   */
  const [rehearsalReady, setRehearsalReady] = useState(false);
  /** Slug événement introuvable / inaccessible — jamais de QR trompeur (P8). */
  const [eventInvalid, setEventInvalid] = useState(false);
  /** GET /p/:slug → 404 alors que le slug événement est valide (contenu pas encore servi). */
  const [noPollFromHttp404, setNoPollFromHttp404] = useState(false);
  const [eventActivePollId, setEventActivePollId] = useState(
    /** @type {string | null} */ (null),
  );
  const [liveScene, setLiveScene] = useState(null);
  /** question | results | black | waiting — prioritaire sur liveScene legacy */
  const [displayState, setDisplayState] = useState(
    /** @type {string | null} */ (initialBDisplay),
  );
  const [eventId, setEventId] = useState(null);
  /** UI.1 — bandeau TEST, y compris sur les scènes sans question. */
  const [eventLiveConsumed, setEventLiveConsumed] = useState(
    /** @type {boolean | null} */ (null),
  );
  /** Titre événement (meta slug) — scène FINISHED. */
  const [eventTitle, setEventTitle] = useState(
    /** @type {string | null} */ (null),
  );
  /** live | self_service — écran neutre en libre-service (pas de question courante trompeuse). */
  const [consultationMode, setConsultationMode] = useState("live");
  const [resultsBarsAnimated, setResultsBarsAnimated] = useState(false);
  /** Rafraîchit l’affichage du chrono chaque seconde quand il est actif */
  const [chronoTick, setChronoTick] = useState(0);
  /** Synchro régie : affichage discret sur /screen */
  const [modeAutoProjection, setModeAutoProjection] = useState(false);
  const [screenBIndependent, setScreenBIndependent] = useState(
    () =>
      normalizedScreenId === "b" ? initialBMode.independent : false,
  );
  const screenBIndependentRef = useRef(screenBIndependent);
  screenBIndependentRef.current = screenBIndependent;
  /**
   * Si un écran ciblé indépendant reçoit une commande dédiée, on évite qu'un event global l'écrase.
   * Restauré depuis localStorage au F5 (repli si la mémoire process serveur est vide).
   */
  const targetedDisplayRef = useRef(
    /** @type {string | null} */ (initialBDisplay),
  );
  /** Dernier display rendu — pour ne pas retomber sur A si indep sans cible. */
  const displayStateRef = useRef(/** @type {string | null} */ (initialBDisplay));
  /** Branding salle (GET /events/slug + socket event:customization_updated) */
  const [roomCustomization, setRoomCustomization] = useState(null);
  /** Vote / auto-reveal événement quand le JSON poll n’est pas affiché (socket, meta slug). */
  const [eventVoteState, setEventVoteState] = useState(
    /** @type {string | null} */ (null),
  );
  const [eventAutoReveal, setEventAutoReveal] = useState(false);
  const [eventAutoRevealAt, setEventAutoRevealAt] = useState(
    /** @type {string | null} */ (null),
  );
  /** Progression Question x/y (GET /events/slug → pollsProgress). */
  const [pollsProgress, setPollsProgress] = useState(
    /** @type {{ current: number; total: number } | null} */ (null),
  );

  const evenementInvalideRef = useRef(false);
  const loadPollAbortRef = useRef(null);
  const finChronoRefetchEffectueRef = useRef(false);
  const chronoClockSlotRef = useRef({
    offsetMs: 0,
    serverNow: /** @type {string | null} */ (null),
    startedAt: /** @type {string | null} */ (null),
  });
  const pollId = poll?.id ?? null;
  /** QUESTION → RESULTS : séquence fade → interstice → résultats */
  const prevDsRef = useRef(/** @type {string | null} */ (null));
  const barTransitionDelayMsRef = useRef(0);
  const [qToRPhase, setQToRPhase] = useState(
    /** @type {null | "fadeQ" | "inter" | "fadeR"} */ (null),
  );
  const [questionFadeOp, setQuestionFadeOp] = useState(1);
  const [resultsFadeOp, setResultsFadeOp] = useState(1);
  const projectionMode = useMemo(() => {
    const raw = String(searchParams?.get("pm") || "standard")
      .trim()
      .toLowerCase();
    if (raw === "xlarge_qr" || raw === "qr_fullscreen" || raw === "results_focus") return raw;
    return "standard";
  }, [searchParams]);
  const projectionModeHint =
    projectionMode === "qr_fullscreen"
      ? "Mode: QR plein écran"
      :
    projectionMode === "xlarge_qr"
      ? "Mode: Grande salle"
      : projectionMode === "results_focus"
        ? "Mode: Résultats focus"
        : null;
  const isModeQrFullscreen = projectionMode === "qr_fullscreen";
  const isModeXlargeQr = projectionMode === "xlarge_qr";
  const isModeResultsFocus = projectionMode === "results_focus";

  const applyEventSlugMeta = useCallback((meta) => {
    setEventId(meta.id);
    setEventLiveConsumed(
      typeof meta.isLiveConsumed === "boolean" ? meta.isLiveConsumed : null,
    );
    setLiveScene(meta.liveState ?? null);
    setConsultationMode(normalizeConsultationModeUi(meta.consultationMode));
    if (typeof meta.title === "string" && meta.title.trim()) {
      setEventTitle(meta.title.trim());
    } else {
      setEventTitle(null);
    }
    const mainDs =
      typeof meta.screenDisplayState === "string"
        ? meta.screenDisplayState.toLowerCase()
        : typeof meta.displayState === "string"
          ? meta.displayState.toLowerCase()
          : deriveDisplayFromLive(meta.liveState);
    const resolved = resolveScreenClientDisplayState({
      screenId: normalizedScreenId,
      independent: screenBIndependentRef.current,
      mainDisplay: mainDs,
      targetedDisplay: targetedDisplayRef.current,
      currentDisplay: displayStateRef.current,
    });
    if (resolved) {
      displayStateRef.current = resolved;
      setDisplayState(resolved);
    }
    setRoomCustomization({
      description: meta.description ?? null,
      logoUrl: resolveApiAssetUrlNullable(meta.logoUrl),
      backgroundUrl: resolveApiAssetUrlNullable(meta.backgroundUrl),
      primaryColor: meta.primaryColor ?? null,
      themeMode: meta.themeMode ?? null,
      backgroundOverlayStrength: meta.backgroundOverlayStrength ?? null,
    });
    if (typeof meta.voteState === "string" && meta.voteState.trim()) {
      setEventVoteState(meta.voteState.toLowerCase());
    }
    if (typeof meta.autoReveal === "boolean") {
      setEventAutoReveal(meta.autoReveal);
    }
    if (meta.autoRevealShowResultsAt != null) {
      setEventAutoRevealAt(
        typeof meta.autoRevealShowResultsAt === "string"
          ? meta.autoRevealShowResultsAt
          : null,
      );
    } else {
      setEventAutoRevealAt(null);
    }
    if (typeof meta.activePollId === "string" && meta.activePollId.trim()) {
      setEventActivePollId(meta.activePollId.trim());
    } else {
      setEventActivePollId(null);
    }
    const pp = meta.pollsProgress;
    if (
      pp &&
      typeof pp === "object" &&
      Number(pp.current) >= 1 &&
      Number(pp.total) >= 1
    ) {
      setPollsProgress({
        current: Math.floor(Number(pp.current)),
        total: Math.floor(Number(pp.total)),
      });
    } else if (String(meta.liveState || "").toLowerCase() === "finished") {
      setPollsProgress(null);
    }
  }, [normalizedScreenId]);

  const fetchEventSlugMeta = useCallback(
    async (opts = {}) => {
      const silent = opts.silent === true;
      if (!slugPublic) return;
      try {
        const reh =
          typeof window !== "undefined"
            ? resolveRehearsalTokenForSlug(slugPublic, window.location.search)
            : null;
        const res = await fetch(
          `${API_URL}/events/slug/${encodeURIComponent(slugPublic)}`,
          participantFetchInit(reh, { cache: "no-store" }),
        );
        if (res.status === 404) {
          evenementInvalideRef.current = true;
          setEventInvalid(true);
          if (!silent) {
            setError(getLiveStateLabel(LIVE_UX_LOCAL.ERROR));
          }
          setEventId(null);
          setEventLiveConsumed(null);
          setEventTitle(null);
          setRoomCustomization(null);
          setEventVoteState(null);
          setEventAutoReveal(false);
          setEventAutoRevealAt(null);
          setEventActivePollId(null);
          setPollsProgress(null);
          setLoading(false);
          return;
        }
        if (!res.ok) {
          if (!silent) {
            setError(`Erreur ${res.status}`);
          }
          return;
        }
        evenementInvalideRef.current = false;
        setEventInvalid(false);
        const meta = await res.json();
        applyEventSlugMeta(meta);
      } catch {
        if (!silent) {
          setError("Impossible de joindre l’API (port 4000 ?).");
        }
      }
    },
    [slugPublic, applyEventSlugMeta],
  );

  useEffect(() => {
    let cancelled = false;
    setRehearsalReady(false);
    setLoading(true);
    (async () => {
      if (slugPublic) {
        await exchangeRehearsalAccess(slugPublic);
      }
      if (!cancelled) setRehearsalReady(true);
    })();
    return () => {
      cancelled = true;
    };
  }, [slugPublic]);

  useEffect(() => {
    if (!rehearsalReady) return;
    if (!slugPublic) {
      evenementInvalideRef.current = false;
      setEventInvalid(false);
      return;
    }
    evenementInvalideRef.current = false;
    setEventInvalid(false);
    void fetchEventSlugMeta();
  }, [rehearsalReady, slugPublic, fetchEventSlugMeta]);

  const loadPoll = useCallback(
    async (opts = {}) => {
      const silent = opts.silent === true;
      let signal = undefined;

      if (!silent) {
        loadPollAbortRef.current?.abort();
        const ac = new AbortController();
        loadPollAbortRef.current = ac;
        signal = ac.signal;

        // Ne pas effacer une erreur d’événement invalide (course meta vs /p).
        if (!evenementInvalideRef.current) {
          setError(null);
        }
        setNoPollFromHttp404(false);
        setLoading(true);
      }

      try {
        const reh =
          typeof window !== "undefined" && slugPublic
            ? resolveRehearsalTokenForSlug(slugPublic, window.location.search)
            : null;
        const res = await fetch(
          getPollUrl(),
          participantFetchInit(reh, { cache: "no-store", signal }),
        );

        if (signal?.aborted) return;

        if (res.status === 404) {
          setPoll(null);
          if (slugPublic && evenementInvalideRef.current) {
            setEventInvalid(true);
            setError((prev) => prev || getLiveStateLabel(LIVE_UX_LOCAL.ERROR));
            return;
          }
          if (slugPublic) {
            if (!evenementInvalideRef.current) {
              setError(null);
            }
            setNoPollFromHttp404(true);
          } else {
            setError("Ce sondage n’existe pas ou n’est plus actif.");
          }
          return;
        }
        if (res.status === 403) {
          const lockedBody = await res.json().catch(() => ({}));
          if (isPublicTestLockedHttpResponse(res.status, lockedBody)) {
            throw new Error(
              (typeof lockedBody.message === "string" && lockedBody.message) ||
                (typeof lockedBody.error === "string" && lockedBody.error) ||
                "Accès répétition refusé.",
            );
          }
          throw new Error(`Erreur ${res.status}`);
        }
        if (!res.ok) {
          throw new Error(`Erreur ${res.status}`);
        }
        const data = await res.json();

        if (signal?.aborted) return;

        if (data.eventLiveState) {
          setLiveScene(data.eventLiveState);
        } else if (data.status === "ACTIVE") {
          setLiveScene("voting");
        } else {
          setLiveScene("results");
        }
        // Écran B sync (ou A) : suivre le display global.
        // B indépendant avec commande ciblée / F5 : ne pas écraser.
        const mainFromPoll =
          typeof data.eventScreenDisplayState === "string"
            ? data.eventScreenDisplayState.toLowerCase()
            : typeof data.eventDisplayState === "string"
              ? data.eventDisplayState.toLowerCase()
              : deriveDisplayFromLive(data.eventLiveState);
        const resolvedPollDs = resolveScreenClientDisplayState({
          screenId: normalizedScreenId,
          independent: screenBIndependentRef.current,
          mainDisplay: mainFromPoll,
          targetedDisplay: targetedDisplayRef.current,
          currentDisplay: displayStateRef.current,
        });
        if (resolvedPollDs) {
          displayStateRef.current = resolvedPollDs;
          setDisplayState(resolvedPollDs);
        }
        if (data.eventId) {
          setEventId(data.eventId);
        }
        setPoll(data);
        if (typeof data.eventVoteState === "string" && data.eventVoteState.trim()) {
          setEventVoteState(data.eventVoteState.toLowerCase());
        }
        if (typeof data.autoReveal === "boolean") {
          setEventAutoReveal(data.autoReveal);
        }
        if (data.autoRevealShowResultsAt != null) {
          setEventAutoRevealAt(
            typeof data.autoRevealShowResultsAt === "string"
              ? data.autoRevealShowResultsAt
              : null,
          );
        } else {
          setEventAutoRevealAt(null);
        }
        setNoPollFromHttp404(false);
      } catch (e) {
        if (e?.name === "AbortError") {
          return;
        }
        setPoll(null);
        if (evenementInvalideRef.current) {
          setEventInvalid(true);
          setError((prev) => prev || getLiveStateLabel(LIVE_UX_LOCAL.ERROR));
        } else {
          const msg = String(e?.message || "");
          const network =
            !msg ||
            /failed to fetch|networkerror|load failed|network request failed/i.test(
              msg,
            );
          setError(
            network
              ? "Impossible de joindre l’API (port 4000 ?)."
              : msg ||
                  "Impossible de charger le sondage (API sur le port 4000 ?)",
          );
        }
      } finally {
        if (!silent) {
          setLoading(false);
        }
      }
    },
    [getPollUrl, slugPublic, normalizedScreenId],
  );

  useEffect(() => {
    if (!rehearsalReady) return;
    void loadPoll();
  }, [rehearsalReady, loadPoll]);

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

  const ds = displayState ?? deriveDisplayFromLive(liveScene);
  /**
   * SCREEN.1.2.A — écran B indépendant : l’affichage « Résultats » de l’événement
   * ne doit pas remplacer l’état choisi pour B (Attente, Question, Noir).
   * B synchronisé et écran principal inchangés.
   */
  const ecranBIndependentActif =
    normalizedScreenId === "b" && screenBIndependent;
  const liveScenePourUx =
    ecranBIndependentActif &&
    String(liveScene || "").toLowerCase() === "results" &&
    ds !== "results"
      ? null
      : liveScene;

  const voteStatePourAttente = useMemo(() => {
    const p = poll?.eventVoteState;
    if (typeof p === "string" && p.trim()) return p.toLowerCase();
    if (typeof eventVoteState === "string" && eventVoteState.trim()) {
      return eventVoteState.toLowerCase();
    }
    /** Si l’API / socket omet eventVoteState, le statut du sondage suffit après fin de chrono (CLOSED). */
    const st = poll?.status;
    if (typeof st === "string") {
      const u = st.toUpperCase();
      if (u === "CLOSED") return "closed";
      if (u === "ACTIVE") return "open";
    }
    return null;
  }, [poll?.eventVoteState, poll?.status, eventVoteState]);

  const autoRevealUntilIso = useMemo(() => {
    if (poll && typeof poll.autoRevealShowResultsAt === "string") {
      return poll.autoRevealShowResultsAt;
    }
    if (!poll && eventAutoReveal && typeof eventAutoRevealAt === "string") {
      return eventAutoRevealAt;
    }
    return null;
  }, [poll, poll?.autoRevealShowResultsAt, eventAutoReveal, eventAutoRevealAt]);

  const projectionUxCtx = useMemo(
    () => ({
      liveScene: liveScenePourUx,
      displayState: ds,
      voteState: voteStatePourAttente,
      pollStatus: poll?.status ?? null,
      hasActivePoll: Boolean(poll?.id ?? eventActivePollId),
      autoReveal: poll ? Boolean(poll.autoReveal) : eventAutoReveal,
      autoRevealShowResultsAt: autoRevealUntilIso,
    }),
    [
      liveScenePourUx,
      ds,
      voteStatePourAttente,
      poll?.id,
      poll?.status,
      poll?.autoReveal,
      eventActivePollId,
      eventAutoReveal,
      autoRevealUntilIso,
    ],
  );

  const projectionPres = useMemo(
    () => getLiveStatePresentation(projectionUxCtx),
    [projectionUxCtx],
  );

  const questionProgress = useMemo(
    () =>
      resolveScreenQuestionProgress({
        pollsProgress,
        pollOrder: typeof poll?.order === "number" ? poll.order : null,
        pollsTotal: pollsProgress?.total ?? null,
      }),
    [pollsProgress, poll?.order],
  );

  const screenTone = getLiveStateTone(projectionPres.ux);
  const screenTok = useMemo(
    () => getLiveStateVisualTokens(screenTone, "screen"),
    [screenTone],
  );

  const screenTitleStyle = useMemo(
    () => ({
      ...screenStateTitleFontSizeClamp(screenTok),
      fontWeight:
        screenTone === "soft"
          ? 600
          : screenTone === "dynamic" || screenTone === "highlight"
            ? 800
            : 700,
      lineHeight: 1.2,
      maxWidth: "22ch",
      margin: "0 auto",
      color:
        screenTone === "highlight"
          ? "#f8fafc"
          : screenTone === "soft"
            ? "#94a3b8"
            : "#e2e8f0",
    }),
    [screenTok, screenTone],
  );

  const enAttenteAutoReveal =
    ds !== "black" &&
    ds !== "results" &&
    String(voteStatePourAttente ?? "").toLowerCase() === "closed" &&
    typeof autoRevealUntilIso === "string" &&
    new Date(autoRevealUntilIso).getTime() > Date.now() - 800;

  useEffect(() => {
    if (!enAttenteAutoReveal) return;
    const id = setInterval(() => setChronoTick((k) => k + 1), 1000);
    return () => clearInterval(id);
  }, [enAttenteAutoReveal]);

  useEffect(() => {
    const prev = prevDsRef.current;
    if (
      poll &&
      prev === "question" &&
      ds === "results"
    ) {
      barTransitionDelayMsRef.current = 600;
      setQToRPhase("fadeQ");
      const t1 = setTimeout(() => setQToRPhase("inter"), 200);
      const t2 = setTimeout(() => setQToRPhase("fadeR"), 600);
      const t3 = setTimeout(() => {
        setQToRPhase(null);
        prevDsRef.current = "results";
      }, 900);
      /** Ne pas mettre prevDsRef à results avant la fin : sinon au re-run Strict Mode, prev !== question et la séquence ne redémarre pas, qToRPhase reste sur fadeQ avec opacité 0 (page blanche). */
      return () => {
        clearTimeout(t1);
        clearTimeout(t2);
        clearTimeout(t3);
        setQToRPhase(null);
      };
    }
    if (ds !== "results") {
      setQToRPhase(null);
    }
    prevDsRef.current = ds;
  }, [ds, poll]);

  useLayoutEffect(() => {
    if (qToRPhase === "fadeQ") {
      setQuestionFadeOp(1);
      const id = requestAnimationFrame(() => {
        requestAnimationFrame(() => setQuestionFadeOp(0));
      });
      return () => cancelAnimationFrame(id);
    }
    setQuestionFadeOp(1);
  }, [qToRPhase]);

  useLayoutEffect(() => {
    if (qToRPhase === "fadeR") {
      setResultsFadeOp(0);
      const id = requestAnimationFrame(() => {
        requestAnimationFrame(() => setResultsFadeOp(1));
      });
      return () => cancelAnimationFrame(id);
    }
    if (qToRPhase === null && ds === "results") {
      setResultsFadeOp(1);
    }
  }, [qToRPhase, ds]);

  useEffect(() => {
    if (!onSurfaceChange) return;
    if (loading || error || eventInvalid) {
      onSurfaceChange("other");
      return;
    }
    if (enAttenteAutoReveal) {
      onSurfaceChange("other");
      return;
    }
    const surface =
      ds === "results"
        ? "results"
        : ds === "question"
          ? "question"
          : "other";
    onSurfaceChange(surface);
  }, [
    ds,
    onSurfaceChange,
    enAttenteAutoReveal,
    loading,
    error,
    eventInvalid,
  ]);

  const allowCornerQr = shouldShowScreenCornerQr({
    loading,
    error,
    eventInvalid,
    liveScene,
    displayState: ds,
    surface:
      ds === "results" ? "results" : ds === "question" ? "question" : "other",
    projectionMode,
    uxState: projectionPres.ux,
  });

  useEffect(() => {
    onAllowCornerQrChange?.(allowCornerQr);
  }, [allowCornerQr, onAllowCornerQrChange]);

  useEffect(() => {
    finChronoRefetchEffectueRef.current = false;
  }, [pollId]);

  useEffect(() => {
    if (ds !== "question" || poll?.status !== "ACTIVE") return;
    if (secondesChronoVote == null) return;
    if (secondesChronoVote >= 1) return;
    if (finChronoRefetchEffectueRef.current) return;
    finChronoRefetchEffectueRef.current = true;
    void loadPoll({ silent: true });
  }, [ds, poll?.status, secondesChronoVote, loadPoll]);

  useEffect(() => {
    return () => {
      loadPollAbortRef.current?.abort();
      loadPollAbortRef.current = null;
    };
  }, []);

  useEffect(() => {
    const eid = eventId;
    const pid = pollId;
    const sid = normalizedScreenId;

    if (!eid && !pid) return;

    const socket = io(SOCKET_URL, {
      transports: ["websocket", "polling"],
    });

    function rejoindreSalles() {
      if (eid) {
        socket.emit("screen:join", { eventId: eid, screenId: sid });
        socket.emit("join_event", eid);
      }
      if (pid) socket.emit("join_poll", pid);
    }

    function payloadMatchesScreen(payloadScreenId) {
      return screenPayloadMatchesClient({
        localScreenId: sid,
        payloadScreenId,
        independent: screenBIndependentRef.current,
      });
    }

    function mainDisplayFromLivePayload(payload) {
      if (typeof payload?.screenDisplayState === "string") {
        return payload.screenDisplayState.toLowerCase();
      }
      if (typeof payload?.displayState === "string") {
        return payload.displayState.toLowerCase();
      }
      if (payload?.liveState != null) {
        return deriveDisplayFromLive(payload.liveState);
      }
      return null;
    }

    function mainDisplayFromPollData(data) {
      if (typeof data?.eventScreenDisplayState === "string") {
        return data.eventScreenDisplayState.toLowerCase();
      }
      if (typeof data?.eventDisplayState === "string") {
        return data.eventDisplayState.toLowerCase();
      }
      return null;
    }

    function applyMainDisplaySafe(mainDisplay) {
      if (!mainDisplay) return;
      const resolved = applyMainDisplayToClientState({
        screenId: sid,
        independent: screenBIndependentRef.current,
        displayState: displayStateRef.current,
        targetedDisplay: targetedDisplayRef.current,
        mainDisplay,
      });
      if (resolved) {
        displayStateRef.current = resolved;
        setDisplayState(resolved);
      }
    }

    function clientFollowsMain() {
      return screenFollowsMainDisplay({
        screenId: sid,
        independent: screenBIndependentRef.current,
      });
    }

    function onScreenUpdate(payload) {
      if (!payload || !eid || String(payload.eventId) !== String(eid)) return;
      const next = applyScreenUpdateToClientState({
        localScreenId: sid,
        independent: screenBIndependentRef.current,
        displayState: displayStateRef.current,
        targetedDisplay: targetedDisplayRef.current,
        payloadScreenId: payload.screenId,
        payloadDisplayState: payload.displayState,
      });
      if (!next.accepted) return;

      const wasIndependent = screenBIndependentRef.current;
      screenBIndependentRef.current = next.independent;
      if (next.independent !== wasIndependent) {
        setScreenBIndependent(next.independent);
      }
      targetedDisplayRef.current = next.targetedDisplay;
      displayStateRef.current = next.displayState;
      if (next.displayState) {
        setDisplayState(next.displayState);
      }
      if (sid === "b") {
        if (next.independent) {
          writeScreenBIndependent(slugPublic, true);
        }
        if (next.targetedDisplay) {
          writeScreenBDisplayState(slugPublic, next.targetedDisplay);
        } else {
          clearScreenBDisplayState(slugPublic);
        }
      }

      const dsNow = String(next.displayState || "").toLowerCase();
      // Contenu poll : utile en question/résultats. B indépendant en waiting/black
      // n’a pas besoin d’un refetch qui croisait autrefois le verrou display.
      if (dsNow !== "black" && (clientFollowsMain() || dsNow === "question" || dsNow === "results")) {
        void loadPoll({ silent: true });
      }
    }

    function onEventLiveUpdated(payload) {
      if (!payload || !eid || String(payload.eventId) !== String(eid)) {
        return;
      }
      loadPollAbortRef.current?.abort();
      setLoading(false);

      if (typeof payload.voteState === "string" && payload.voteState.trim()) {
        setEventVoteState(payload.voteState.toLowerCase());
      }
      if (typeof payload.autoReveal === "boolean") {
        setEventAutoReveal(payload.autoReveal);
      }
      if (payload.autoRevealShowResultsAt != null) {
        setEventAutoRevealAt(
          typeof payload.autoRevealShowResultsAt === "string"
            ? payload.autoRevealShowResultsAt
            : null,
        );
      } else {
        setEventAutoRevealAt(null);
      }

      setLiveScene(payload.liveState ?? null);
      if (payload.consultationMode != null) {
        setConsultationMode(
          normalizeConsultationModeUi(payload.consultationMode),
        );
      }
      applyMainDisplaySafe(mainDisplayFromLivePayload(payload));
      // Progression Question x/y (pollsProgress) — refetch meta, pas un 2e socket.
      // applyEventSlugMeta respecte indep + targeted (ne retombe plus sur A).
      void fetchEventSlugMeta({ silent: true });

      if (payload.poll) {
        setPoll(payload.poll);
        // L2 : aligner current sur poll.order tout de suite (évite flash START
        // tant que GET /events/slug n’a pas renvoyé le nouveau pollsProgress).
        if (typeof payload.poll.order === "number" && Number.isFinite(payload.poll.order)) {
          setPollsProgress((prev) => {
            const total = Number(prev?.total);
            const current = Math.floor(payload.poll.order) + 1;
            if (Number.isFinite(total) && total >= 1) {
              return { current, total: Math.floor(total) };
            }
            return { current, total: Math.max(current, 1) };
          });
        }
        if (payload.poll.eventLiveState) {
          setLiveScene(payload.poll.eventLiveState);
        }
        applyMainDisplaySafe(mainDisplayFromPollData(payload.poll));
        setError(null);
        setNoPollFromHttp404(false);
        if (payload.activePollId != null && String(payload.activePollId).trim()) {
          setEventActivePollId(String(payload.activePollId).trim());
        } else if (payload.poll?.id) {
          setEventActivePollId(String(payload.poll.id));
        }
      } else {
        setPoll(null);
        setNoPollFromHttp404(false);
        if (payload.activePollId != null && String(payload.activePollId).trim()) {
          setEventActivePollId(String(payload.activePollId).trim());
        } else {
          setEventActivePollId(null);
        }
      }
    }

    function onPollUpdated(data) {
      if (!data?.id) return;
      setPoll((prev) => {
        if (prev && String(prev.id) === String(data.id)) {
          return data;
        }
        if (pid && String(pid) === String(data.id)) {
          return data;
        }
        return prev;
      });
      if (data.eventLiveState) {
        setLiveScene(data.eventLiveState);
      }
      applyMainDisplaySafe(mainDisplayFromPollData(data));
      if (typeof data.eventVoteState === "string" && data.eventVoteState.trim()) {
        setEventVoteState(data.eventVoteState.toLowerCase());
      }
      if (typeof data.autoReveal === "boolean") {
        setEventAutoReveal(data.autoReveal);
      }
      if (data.autoRevealShowResultsAt != null) {
        setEventAutoRevealAt(
          typeof data.autoRevealShowResultsAt === "string"
            ? data.autoRevealShowResultsAt
            : null,
        );
      } else {
        setEventAutoRevealAt(null);
      }
    }

    socket.on("connect", rejoindreSalles);
    if (socket.connected) {
      rejoindreSalles();
    }

    function onScreenAutoRotate(payload) {
      if (!eid || String(payload?.eventId) !== String(eid)) return;
      if (!payloadMatchesScreen(payload?.screenId)) return;
      setModeAutoProjection(Boolean(payload?.enabled));
    }

    function onScreenBMode(payload) {
      if (!eid || String(payload?.eventId) !== String(eid)) return;
      if (sid !== "b") return;
      const next = applyScreenBModeToClientState({
        independent: Boolean(payload?.independent),
        displayState: displayStateRef.current,
        targetedDisplay: targetedDisplayRef.current,
        syncDisplayState: payload?.syncDisplayState,
      });
      screenBIndependentRef.current = next.independent;
      setScreenBIndependent(next.independent);
      writeScreenBIndependent(slugPublic, next.independent);
      targetedDisplayRef.current = next.targetedDisplay;
      if (next.displayState) {
        displayStateRef.current = next.displayState;
        setDisplayState(next.displayState);
      }
      if (next.independent) {
        if (next.targetedDisplay) {
          writeScreenBDisplayState(slugPublic, next.targetedDisplay);
        } else if (!targetedDisplayRef.current) {
          const stored = readScreenBDisplayState(slugPublic);
          if (stored) {
            targetedDisplayRef.current = stored;
            displayStateRef.current = stored;
            setDisplayState(stored);
          }
        }
      } else {
        clearScreenBDisplayState(slugPublic);
        // Filet : si syncDisplayState absent, reprendre A via meta/poll.
        if (!normalizeScreenDisplayState(payload?.syncDisplayState)) {
          void loadPoll({ silent: true });
          void fetchEventSlugMeta({ silent: true });
        }
      }
      // F5 : l’URL ne doit plus forcer indep=1 après un décochage régie.
      if (typeof window !== "undefined") {
        const patched = withScreenBIndepQuery(
          window.location.href,
          next.independent,
        );
        if (patched) {
          window.history.replaceState(
            window.history.state,
            "",
            patched,
          );
        }
      }
    }

    function onCustomizationUpdated(payload) {
      if (!payload?.eventId || String(payload.eventId) !== String(eid)) {
        return;
      }
      void fetchEventSlugMeta({ silent: true });
    }

    socket.on("event_live_updated", onEventLiveUpdated);
    socket.on("poll_updated", onPollUpdated);
    socket.on("screen:update", onScreenUpdate);
    socket.on("screen:auto_rotate", onScreenAutoRotate);
    socket.on("screen:b_mode", onScreenBMode);
    socket.on("event:customization_updated", onCustomizationUpdated);

    return () => {
      if (eid) {
        socket.emit("screen:leave", { eventId: eid, screenId: sid });
        socket.emit("leave_event", eid);
      }
      if (pid) socket.emit("leave_poll", pid);
      socket.off("connect", rejoindreSalles);
      socket.off("event_live_updated", onEventLiveUpdated);
      socket.off("poll_updated", onPollUpdated);
      socket.off("screen:update", onScreenUpdate);
      socket.off("screen:auto_rotate", onScreenAutoRotate);
      socket.off("screen:b_mode", onScreenBMode);
      socket.off("event:customization_updated", onCustomizationUpdated);
      socket.disconnect();
    };
  }, [eventId, pollId, normalizedScreenId, loadPoll, fetchEventSlugMeta, slugPublic]);

  const resultsVoteSignature =
    ds === "results" && poll
      ? (poll.options || [])
          .map(
            (o) =>
              `${String(o.id)}:${Number(o.voteCount ?? o.votes ?? 0) || 0}`,
          )
          .join("|")
      : "";

  useEffect(() => {
    if (ds !== "results") {
      setResultsBarsAnimated(false);
      return;
    }
    const voteOpenLive =
      String(poll?.eventVoteState ?? "").toLowerCase() === "open";
    if (!voteOpenLive) {
      setResultsBarsAnimated(true);
      return;
    }
    setResultsBarsAnimated(false);
    const delayMs = barTransitionDelayMsRef.current;
    barTransitionDelayMsRef.current = 0;
    const t = setTimeout(() => {
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          setResultsBarsAnimated(true);
        });
      });
    }, delayMs);
    return () => clearTimeout(t);
  }, [ds, pollId, resultsVoteSignature, poll?.eventVoteState]);

  const voteOuvert =
    ds === "question" &&
    String(poll?.eventVoteState ?? "").toLowerCase() === "open";
  const voteOuvertResultats =
    String(poll?.eventVoteState ?? "").toLowerCase() === "open";

  const barreEtat = accentEcranLive(ds === "question" ? "voting" : ds);

  const roomTopAccent = useMemo(() => {
    const pc = roomCustomization?.primaryColor;
    if (typeof pc === "string" && /^#[0-9A-Fa-f]{6}$/.test(pc)) {
      return pc;
    }
    return barreEtat;
  }, [roomCustomization?.primaryColor, barreEtat]);

  const shell = useMemo(
    () => ({
      flex: "1 1 0",
      height: "100%",
      minHeight: 0,
      margin: 0,
      boxSizing: "border-box",
      padding: "2.2em 3em",
      fontFamily:
        'system-ui, "Segoe UI", Roboto, "Helvetica Neue", sans-serif',
      background: "#0c1222",
      color: "#e2e8f0",
      display: "flex",
      flexDirection: "column",
      alignItems: "stretch",
      ...screenShellTopBorderStyle(roomTopAccent, screenTok),
      overflow: "hidden",
      position: "relative",
      zIndex: 1,
      transition: "border-color 0.35s ease, border-width 0.35s ease",
    }),
    [roomTopAccent, screenTok],
  );

  const ambientBg = useMemo(() => {
    const url = roomCustomization?.backgroundUrl;
    if (!url || typeof url !== "string" || !url.trim()) return null;
    const oa = roomOverlayAlpha(roomCustomization?.backgroundOverlayStrength);
    return (
      <>
        <div
          aria-hidden
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 0,
            backgroundImage: `url(${url.trim()})`,
            backgroundSize: "cover",
            backgroundPosition: "center",
            transition: "opacity 0.35s ease",
          }}
        />
        <div
          aria-hidden
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 0,
            background: `rgba(0,0,0,${oa})`,
            transition: "opacity 0.35s ease",
          }}
        />
      </>
    );
  }, [
    roomCustomization?.backgroundUrl,
    roomCustomization?.backgroundOverlayStrength,
  ]);

  const testMode = resolveIsTestMode(
    poll?.eventIsLiveConsumed,
    eventLiveConsumed,
  );

  const cornerBadgeStyle = {
    fontSize: "clamp(0.62rem, 1.05vw, 1.4rem)",
    fontWeight: 800,
    letterSpacing: "0.05em",
    padding: "0.2em 0.6em",
    borderRadius: "999px",
    pointerEvents: "none",
  };

  const corner =
    projectionModeHint || screenIdLabel ? (
      <div
        style={{
          position: "absolute",
          top: "0.7em",
          right: "0.9em",
          zIndex: 92,
          display: "flex",
          flexDirection: "column",
          alignItems: "flex-end",
          gap: "0.3em",
          pointerEvents: "none",
          fontFamily: 'system-ui, "Segoe UI", Roboto, sans-serif',
        }}
      >
        {projectionModeHint ? (
          <span
            style={{
              ...cornerBadgeStyle,
              fontWeight: 700,
              color: "rgba(226, 232, 240, 0.92)",
              background: "rgba(15, 23, 42, 0.34)",
              border: "1px solid rgba(148, 163, 184, 0.26)",
            }}
          >
            {projectionModeHint}
          </span>
        ) : null}
        {screenIdLabel ? (
          <span
            style={{
              ...cornerBadgeStyle,
              color: "rgba(226, 232, 240, 0.95)",
              background: "rgba(91, 33, 182, 0.52)",
              border: "1px solid rgba(196, 181, 253, 0.45)",
              textTransform: "uppercase",
            }}
          >
            Écran {screenIdLabel}
          </span>
        ) : null}
      </div>
    ) : null;

  const wrapOut = (blackoutFlag, node) => (
    <>
      {ambientBg}
      <ScreenStage
        testMode={testMode}
        showModeAuto={modeAutoProjection}
        corner={corner}
      >
        {wrapWithBlackout(blackoutFlag, node)}
      </ScreenStage>
    </>
  );

  if (loading) {
    return wrapOut(
      ds === "black",
      <main style={shell}>
        <p style={{ fontSize: "2.4em", color: "#94a3b8" }}>
          {getLiveStateLabel(LIVE_UX_LOCAL.LOADING)}
        </p>
      </main>,
    );
  }

  if (error || eventInvalid) {
    return wrapOut(
      ds === "black",
      <main style={shell}>
        <p
          style={{
            fontSize: "2em",
            color: "#fca5a5",
          }}
          role="alert"
        >
          {error || getLiveStateLabel(LIVE_UX_LOCAL.ERROR)}
        </p>
      </main>,
    );
  }

  /**
   * Libre-service : pas de « question courante » trompeuse sur /screen.
   * Catalogue projection dédié prévu ultérieurement — affichage neutre + QR salle.
   */
  if (consultationMode === "self_service") {
    return wrapOut(
      false,
      <ScreenWaiting
        shell={shell}
        joinSlug={slugPublic}
        pollsProgress={null}
        waitingTitle={
          eventTitle
            ? `${eventTitle} — Libre-service`
            : "Libre-service en cours"
        }
        waitingBody="Les participants choisissent et votent depuis leur téléphone. Scannez le QR pour rejoindre la salle."
      />,
    );
  }

  /**
   * FINISHED prioritaire absolue : avant no-poll WAITING, ds=waiting, BLACK forcé
   * et B indépendant — A/B + F5 (meta liveState=finished).
   */
  if (
    shouldRenderScreenFinished({
      liveScene,
      uxState: projectionPres.ux,
    })
  ) {
    return wrapOut(
      false,
      <ScreenFinished shell={shell} eventTitle={eventTitle} />,
    );
  }

  if (!poll && noPollFromHttp404) {
    if (ds === "black") {
      return wrapOut(
        true,
        <main style={{ ...shell, background: "#000" }} aria-hidden />,
      );
    }
    return wrapOut(
      false,
      <ScreenWaiting
        shell={shell}
        joinSlug={slugPublic}
        pollsProgress={questionProgress ?? pollsProgress}
      />,
    );
  }

  /** BLACK projection indépendante — prioritaire sur auto-reveal / scènes. */
  if (ds === "black") {
    return wrapOut(
      true,
      <main style={{ ...shell, background: "#000" }} aria-hidden />,
    );
  }

  /**
   * Auto-reveal countdown (« Résultats dans N… ») — avant ds=WAITING.
   * Après Fermer, le backend pose display WAITING + autoRevealShowResultsAt :
   * sans cette priorité, A/B sync affichaient « ÇA VA BIENTÔT COMMENCER ».
   * B indépendant : état choisi respecté (pas de forçage).
   */
  if (
    shouldRenderScreenAutoRevealWait({
      pendingAutoReveal: enAttenteAutoReveal,
      displayState: ds,
      screenId: normalizedScreenId,
      independent: screenBIndependent,
      uxState: projectionPres.ux,
      hasPoll: Boolean(poll),
    })
  ) {
    const autoAccent = `color-mix(in srgb, #14b8a6 50%, ${roomTopAccent})`;
    const shellAuto = {
      ...shell,
      ...screenShellTopBorderStyle(autoAccent, screenTok),
    };
    return wrapOut(
      false,
      <ScreenAutoRevealWait
        shell={shellAuto}
        untilIso={autoRevealUntilIso}
        chronoTick={chronoTick}
        questionProgress={questionProgress}
      />,
    );
  }

  /**
   * WAITING explicite (Attente / QR) — prioritaire sur VOTING dérivé de liveScene
   * tant que le vote reste OPEN (Screen A forçage + Screen B indépendant).
   * Post-Fermer (G13) : display WAITING × poll CLOSED → UX CLOSED — ne pas
   * écraser avec le QR « bientôt commencer » / « prochaine question ».
   * Fermeture ≠ fin d’événement (FINISHED déjà traité plus haut).
   */
  if (
    ds === "waiting" &&
    projectionPres.ux !== LIVE_UX_STATE.CLOSED
  ) {
    return wrapOut(
      false,
      <ScreenWaiting
        shell={shell}
        joinSlug={slugPublic}
        pollsProgress={questionProgress ?? pollsProgress}
      />,
    );
  }

  if (liveScene === "paused" || projectionPres.ux === "PAUSED") {
    return wrapOut(
      false,
      <main
        style={{
          ...shell,
          justifyContent: "center",
          textAlign: "center",
        }}
      >
        <p style={{ ...screenTitleStyle, fontSize: "4.5em" }}>
          {getScreenDiffusionLabel("PAUSED")}
        </p>
      </main>,
    );
  }

  /** WAITING — QR héros pour rejoindre la Salle. */
  if (
    projectionPres.ux === "WAITING" ||
    (!poll && (ds === "waiting" || noPollFromHttp404))
  ) {
    return wrapOut(
      false,
      <ScreenWaiting
        shell={shell}
        joinSlug={slugPublic}
        pollsProgress={questionProgress ?? pollsProgress}
      />,
    );
  }

  /** CLOSED : question + options visibles, sans résultats ni QR participation. */
  if (projectionPres.ux === "CLOSED" && poll) {
    const shellVote = {
      ...shell,
      ...screenShellTopBorderStyle(
        roomTopAccent,
        getLiveStateVisualTokens("neutral", "screen"),
      ),
    };
    const closedBannerLabel = getScreenClosedDiffusionLabel({
      questionProgress,
      pollsProgress,
      eventFinished: false,
    });
    return wrapOut(
      false,
      <ScreenQuestion
        shell={shellVote}
        poll={poll}
        chronometreApi={chronometreApi}
        chronoTick={chronoTick}
        voteOuvert={false}
        joinSlug={slugPublic}
        questionProgress={questionProgress}
        closedBannerLabel={closedBannerLabel}
        autoRevealUntilIso={
          enAttenteAutoReveal && typeof autoRevealUntilIso === "string"
            ? autoRevealUntilIso
            : null
        }
        qrScale={isModeQrFullscreen ? 2 : isModeXlargeQr ? 1.35 : isModeResultsFocus ? 1.42 : 1}
        compactQuestionText={isModeQrFullscreen || isModeXlargeQr}
        fullScreenQr={isModeQrFullscreen}
        compactChrono={isModeResultsFocus || isModeQrFullscreen}
      />,
    );
  }

  if (!poll) {
    return wrapOut(
      false,
      <ScreenWaiting
        shell={shell}
        joinSlug={slugPublic}
        pollsProgress={questionProgress ?? pollsProgress}
      />,
    );
  }

  if (poll && ds === "results" && qToRPhase === "fadeQ") {
    const shellVote = {
      ...shell,
      ...screenShellTopBorderStyle(
        roomTopAccent,
        getLiveStateVisualTokens("dynamic", "screen"),
      ),
    };
    return wrapOut(
      false,
      <div
        style={{
          opacity: questionFadeOp,
          transition: "opacity 200ms ease-out",
          flex: "1 1 0",
          minHeight: 0,
          width: "100%",
          display: "flex",
          flexDirection: "column",
        }}
      >
        <ScreenQuestion
          shell={shellVote}
          poll={poll}
          chronometreApi={chronometreApi}
          chronoTick={chronoTick}
          voteOuvert={
            poll?.status === "ACTIVE" &&
            (ds === "question" || qToRPhase === "fadeQ")
          }
          joinSlug={slugPublic}
          questionProgress={questionProgress}
          qrScale={isModeQrFullscreen ? 2 : isModeXlargeQr ? 1.35 : isModeResultsFocus ? 1.42 : 1}
          compactQuestionText={isModeQrFullscreen || isModeXlargeQr}
          fullScreenQr={isModeQrFullscreen}
          compactChrono={isModeResultsFocus || isModeQrFullscreen}
        />
      </div>,
    );
  }

  if (poll && qToRPhase === "inter") {
    return wrapOut(
      false,
      <main
        style={{
          ...shell,
          justifyContent: "center",
          alignItems: "center",
          textAlign: "center",
        }}
      >
        <p
          style={{
            margin: 0,
            fontSize: "3.6em",
            fontWeight: 700,
            color: "#94a3b8",
            letterSpacing: "-0.02em",
          }}
        >
          Calcul des résultats…
        </p>
      </main>,
    );
  }

  if (ds === "results" || projectionPres.ux === "RESULTS") {
    const fadeResults =
      qToRPhase === "fadeR"
        ? {
            opacity: resultsFadeOp,
            transition: "opacity 300ms ease-out",
          }
        : {};
    return wrapOut(
      false,
      <div
        style={{
          flex: "1 1 0",
          minHeight: 0,
          width: "100%",
          display: "flex",
          flexDirection: "column",
          ...fadeResults,
        }}
      >
        <ScreenResults
          shell={shell}
          poll={poll}
          chronometreApi={chronometreApi}
          chronoTick={chronoTick}
          voteOuvertResultats={voteOuvertResultats}
          barsAnimated={resultsBarsAnimated}
          questionProgress={questionProgress}
        />
      </div>,
    );
  }

  return wrapOut(
    false,
    <ScreenQuestion
      shell={shell}
      poll={poll}
      chronometreApi={chronometreApi}
      chronoTick={chronoTick}
      voteOuvert={voteOuvert}
      joinSlug={slugPublic}
      questionProgress={questionProgress}
      qrScale={isModeQrFullscreen ? 2 : isModeXlargeQr ? 1.35 : isModeResultsFocus ? 1.42 : 1}
      compactQuestionText={isModeQrFullscreen || isModeXlargeQr}
      fullScreenQr={isModeQrFullscreen}
      compactChrono={isModeResultsFocus || isModeQrFullscreen}
    />,
  );
}
