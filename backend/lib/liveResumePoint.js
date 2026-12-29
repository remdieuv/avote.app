/**
 * REGIE.1 — Retour sur une question passée en Live animé.
 * Point de reprise persisté sur Event.liveResumePoint (JSON facultatif), règles
 * serveur des actions « Reprojeter les résultats » / « Rouvrir le vote » et
 * restauration de l’état interrompu. Aucune donnée de participation modifiée.
 */

const { Prisma } = require("@prisma/client");

const RESUME_VOTE_STATES = new Set(["OPEN", "CLOSED"]);
const RESUME_DISPLAY_STATES = new Set(["WAITING", "QUESTION", "RESULTS", "BLACK"]);
const RESUME_POLL_STATUSES = new Set(["ACTIVE", "CLOSED"]);
const CONTEST_DRAWN_REOPEN_ERROR =
  "Ce concours a déjà été tiré : son vote ne peut pas être rouvert.";

function upper(value) {
  return String(value ?? "").trim().toUpperCase();
}

/**
 * Valide la structure lue en base. Toute forme inattendue est ignorée (null).
 * @param {unknown} raw
 * @returns {{ pollId: string; voteState: string; displayState: string; screenDisplayState: string | null; pollStatus?: string } | null}
 */
function parseLiveResumePoint(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const pollId = typeof raw.pollId === "string" ? raw.pollId.trim() : "";
  const voteState = upper(raw.voteState);
  const displayState = upper(raw.displayState);
  if (!pollId || !RESUME_VOTE_STATES.has(voteState)) return null;
  if (!RESUME_DISPLAY_STATES.has(displayState)) return null;
  let screenDisplayState = null;
  if (raw.screenDisplayState != null) {
    const s = upper(raw.screenDisplayState);
    if (!RESUME_DISPLAY_STATES.has(s)) return null;
    screenDisplayState = s;
  }
  const pollStatus = upper(raw.pollStatus);
  return {
    pollId,
    voteState,
    displayState,
    screenDisplayState,
    ...(RESUME_POLL_STATUSES.has(pollStatus) ? { pollStatus } : {}),
  };
}

/**
 * Capture l’état courant du direct. Un vote ouvert est mémorisé comme QUESTION :
 * la reprise ne rouvre jamais un vote automatiquement.
 * @param {{ activePollId?: string | null; voteState?: unknown; displayState?: unknown; screenDisplayState?: unknown }} event
 * @param {unknown} [pollStatus] statut de la question à l’antenne
 */
function buildLiveResumePoint(event, pollStatus) {
  const pollId = String(event?.activePollId || "").trim();
  if (!pollId) return null;
  const voteOpen = upper(event?.voteState) === "OPEN";
  const display = upper(event?.displayState);
  const screen = event?.screenDisplayState == null ? null : upper(event.screenDisplayState);
  return {
    pollId,
    voteState: voteOpen ? "OPEN" : "CLOSED",
    displayState: voteOpen
      ? "QUESTION"
      : RESUME_DISPLAY_STATES.has(display)
        ? display
        : "WAITING",
    screenDisplayState:
      screen && RESUME_DISPLAY_STATES.has(screen) ? screen : null,
    ...(RESUME_POLL_STATUSES.has(upper(pollStatus))
      ? { pollStatus: upper(pollStatus) }
      : {}),
  };
}

/**
 * Statut de la question restaurée : un vote déjà ouvert revient fermé (CLOSED),
 * une question jamais ouverte reste préparée (ACTIVE). Les points de reprise
 * sans `pollStatus` sont déduits de la participation.
 * @param {NonNullable<ReturnType<typeof parseLiveResumePoint>>} point
 * @param {{ quizRevealed?: boolean | null; _count?: Record<string, number> } | null | undefined} poll
 */
function resolveResumePollStatus(point, poll) {
  if (point.voteState === "OPEN") return "CLOSED";
  if (point.pollStatus) return point.pollStatus;
  const played =
    point.displayState === "RESULTS" ||
    poll?.quizRevealed === true ||
    Object.values(poll?._count || {}).some((n) => Number(n) > 0);
  return played ? "CLOSED" : "ACTIVE";
}

/**
 * Le point de reprise ne vaut que si sa question existe encore dans la file Live.
 * @param {unknown} raw
 * @param {Array<{ id?: unknown; status?: unknown }>} polls
 */
function resolveLiveResumePoint(raw, polls) {
  const point = parseLiveResumePoint(raw);
  if (!point) return null;
  const list = Array.isArray(polls) ? polls : [];
  const poll = list.find((p) => String(p?.id) === point.pollId);
  if (!poll || upper(poll.status) === "ARCHIVED") return null;
  return point;
}

function isContestPoll(poll) {
  return upper(poll?.type) === "CONTEST_ENTRY";
}

function isLeadPoll(poll) {
  return poll?.leadEnabled === true && !isContestPoll(poll);
}

/**
 * Garde commune : Live animé, événement non terminé, vote courant fermé,
 * question déjà jouée.
 * @param {{ event: any; poll: any; selfService: boolean }} input
 */
function evaluatePastPollReturnGate({ event, poll, selfService }) {
  if (selfService) {
    return { ok: false, status: 409, error: "Action indisponible en Libre-service." };
  }
  if (!event || !poll) {
    return { ok: false, status: 404, error: "Sondage introuvable." };
  }
  if (event.isLocked || upper(event.liveState) === "FINISHED") {
    return { ok: false, status: 403, error: "Cet événement est terminé." };
  }
  if (upper(event.voteState) === "OPEN") {
    return {
      ok: false,
      status: 409,
      error: "Fermez d’abord le vote en cours avant de revenir sur une question passée.",
    };
  }
  if (String(event.activePollId || "") === String(poll.id)) {
    return { ok: false, status: 409, error: "Cette question est déjà à l’antenne." };
  }
  if (upper(poll.status) !== "CLOSED") {
    return {
      ok: false,
      status: 409,
      error: "Seule une question déjà jouée peut être remise à l’antenne.",
    };
  }
  return { ok: true };
}

/**
 * « Reprojeter les résultats » : question fermée, hors Lead et concours.
 */
function evaluateReprojectResultsGate(input) {
  const base = evaluatePastPollReturnGate(input);
  if (!base.ok) return base;
  if (isLeadPoll(input.poll) || isContestPoll(input.poll)) {
    return {
      ok: false,
      status: 409,
      error: "Les résultats de cette question ne se reprojettent pas.",
    };
  }
  return { ok: true };
}

/**
 * « Rouvrir le vote » : jamais un concours déjà tiré.
 * @param {{ event: any; poll: any; selfService: boolean; contestDrawCount?: number }} input
 */
function evaluateReopenVoteGate(input) {
  const base = evaluatePastPollReturnGate(input);
  if (!base.ok) return base;
  if (isContestPoll(input.poll) && Number(input.contestDrawCount || 0) > 0) {
    return { ok: false, status: 409, error: CONTEST_DRAWN_REOPEN_ERROR };
  }
  return { ok: true };
}

/**
 * Données d’événement pour restaurer le point de reprise, sans rouvrir de vote.
 * Un Quiz déjà révélé reste en résultats révélés.
 * @param {ReturnType<typeof parseLiveResumePoint>} point
 * @param {{ quizRevealed?: boolean | null; type?: unknown }} poll
 * @param {(voteState: string, displayState: string) => string} computeLiveState
 */
function buildResumeRestoreData(point, poll, computeLiveState) {
  const quizRevealed =
    upper(poll?.type) === "QUIZ" && poll?.quizRevealed === true;
  const displayState = quizRevealed ? "RESULTS" : point.displayState === "BLACK" ? "WAITING" : point.displayState;
  const screenDisplayState = quizRevealed
    ? "RESULTS"
    : point.screenDisplayState === "BLACK"
      ? "BLACK"
      : point.screenDisplayState;
  return {
    activePollId: point.pollId,
    voteState: "CLOSED",
    displayState,
    screenDisplayState,
    liveState: computeLiveState("CLOSED", displayState),
    autoRevealShowResultsAt: null,
    liveResumePoint: Prisma.DbNull,
  };
}

/** Vue API du point de reprise (régie uniquement). */
function liveResumePointApiField(event, polls) {
  const point = resolveLiveResumePoint(event?.liveResumePoint, polls);
  return { liveResumePoint: point };
}

module.exports = {
  CONTEST_DRAWN_REOPEN_ERROR,
  resolveResumePollStatus,
  parseLiveResumePoint,
  buildLiveResumePoint,
  resolveLiveResumePoint,
  evaluatePastPollReturnGate,
  evaluateReprojectResultsGate,
  evaluateReopenVoteGate,
  buildResumeRestoreData,
  liveResumePointApiField,
};
