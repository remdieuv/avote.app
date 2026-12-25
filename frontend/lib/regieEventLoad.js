/**
 * Chargement régie `/admin/event/[id]` — course silent/socket vs GET initial.
 */

/**
 * Après `fetchEvent` : lever le spinner si cette génération est encore la courante.
 * Un `silent` (socket `event_live_updated` / post start-real) qui abort le GET
 * initial ne doit pas laisser `loading=true` → page entièrement vide
 * (`!loading && eventData` faux alors que les données sont déjà là).
 *
 * @param {{ generation?: number; currentGeneration?: number }} input
 */
export function shouldClearRegieEventLoadingAfterFetch(input = {}) {
  return Number(input.generation) === Number(input.currentGeneration);
}

/**
 * `poll_updated` : le merge local des options / voteCount suffit.
 * Un GET /events/:id complet après chaque vote surcharge la régie (~3 s).
 * @returns {boolean}
 */
export function shouldRefetchRegieAfterPollUpdated() {
  return false;
}

/**
 * Debounce (ms) du silent refetch après `event_live_updated`
 * (réconciliation axes / participantsUsed sans saturer).
 */
export const REGIE_LIVE_REFETCH_DEBOUNCE_MS = 1200;

/**
 * Clé stable des rooms poll à rejoindre (évite reconnect io à chaque tick).
 * @param {{
 *   consultationMode?: unknown;
 *   activePollId?: string | null;
 *   polls?: Array<{ id?: unknown }> | null;
 * }} input
 */
export function resolveRegieSocketPollIdsKey(input = {}) {
  const mode = String(input.consultationMode || "")
    .trim()
    .toLowerCase()
    .replace(/-/g, "_");
  const isSs = mode === "self_service" || mode === "selfservice";
  if (isSs) {
    const ids = (Array.isArray(input.polls) ? input.polls : [])
      .map((p) => (p?.id != null ? String(p.id) : ""))
      .filter(Boolean)
      .sort();
    return ids.join(",");
  }
  const ap =
    typeof input.activePollId === "string" && input.activePollId.trim()
      ? input.activePollId.trim()
      : "";
  return ap;
}

/**
 * Conserve le détail déjà chargé lorsqu’une réponse live l’omet.
 * @param {unknown} prevPolls
 * @param {unknown} nextPolls
 */
export function mergeLivePollsPreservingDetails(prevPolls, nextPolls) {
  if (!Array.isArray(nextPolls)) {
    return Array.isArray(prevPolls) ? prevPolls : nextPolls;
  }
  const prevById = new Map(
    (Array.isArray(prevPolls) ? prevPolls : [])
      .filter((poll) => poll && typeof poll === "object" && poll.id != null)
      .map((poll) => [String(poll.id), poll]),
  );
  return nextPolls.map((poll) => {
    if (!poll || typeof poll !== "object" || poll.id == null) return poll;
    const prev = prevById.get(String(poll.id));
    if (!prev || typeof prev !== "object") return poll;
    return {
      ...prev,
      ...poll,
      rankingResults:
        poll.rankingResults !== undefined
          ? poll.rankingResults
          : prev.rankingResults,
      openTextResults:
        poll.openTextResults !== undefined
          ? poll.openTextResults
          : prev.openTextResults,
      wordCloudResults:
        poll.wordCloudResults !== undefined
          ? poll.wordCloudResults
          : prev.wordCloudResults,
      articleReferenced:
        poll.articleReferenced !== undefined
          ? poll.articleReferenced
          : prev.articleReferenced,
    };
  });
}

/**
 * Conserve les questions déjà chargées si la réponse live ne les renvoie pas.
 * @param {unknown} prevQuizzes
 * @param {unknown} nextQuizzes
 */
export function mergeLiveQuizzesPreservingQuestions(prevQuizzes, nextQuizzes) {
  if (!Array.isArray(nextQuizzes)) {
    return Array.isArray(prevQuizzes) ? prevQuizzes : nextQuizzes;
  }
  const prevById = new Map(
    (Array.isArray(prevQuizzes) ? prevQuizzes : [])
      .filter((quiz) => quiz && typeof quiz === "object" && quiz.id != null)
      .map((quiz) => [String(quiz.id), quiz]),
  );
  return nextQuizzes.map((quiz) => {
    if (!quiz || typeof quiz !== "object" || quiz.id == null) return quiz;
    const prev = prevById.get(String(quiz.id));
    if (!prev || typeof prev !== "object") return quiz;
    const nextHasQuestions = Array.isArray(quiz.questions);
    return {
      ...prev,
      ...quiz,
      questions: nextHasQuestions ? quiz.questions : prev.questions,
    };
  });
}

/**
 * Merge silent `scope=live` : ne pas écraser les blocs landing déjà en mémoire.
 * @param {Record<string, unknown> | null | undefined} prev
 * @param {Record<string, unknown> | null | undefined} next
 */
export function mergeRegieLiveScopeEvent(prev, next) {
  if (!next || typeof next !== "object") return prev ?? null;
  if (!prev || typeof prev !== "object") return next;
  const merged = {
    ...prev,
    ...next,
    landingPhotos: Array.isArray(prev.landingPhotos)
      ? prev.landingPhotos
      : next.landingPhotos,
    landingShowcasePhotos: Array.isArray(prev.landingShowcasePhotos)
      ? prev.landingShowcasePhotos
      : next.landingShowcasePhotos,
    landingProgramItems: Array.isArray(prev.landingProgramItems)
      ? prev.landingProgramItems
      : next.landingProgramItems,
    aboutPartners: Array.isArray(prev.aboutPartners)
      ? prev.aboutPartners
      : next.aboutPartners,
  };
  if (Array.isArray(next.polls) || Array.isArray(prev.polls)) {
    merged.polls = mergeLivePollsPreservingDetails(prev.polls, next.polls);
  }
  if (Array.isArray(next.advancedQuizzes) || Array.isArray(prev.advancedQuizzes)) {
    merged.advancedQuizzes = mergeLiveQuizzesPreservingQuestions(
      prev.advancedQuizzes,
      next.advancedQuizzes,
    );
  }
  return merged;
}

/**
 * File d’actualisation live : une requête à la fois, puis une réconciliation
 * finale si un autre changement est arrivé pendant le GET.
 * Le debounce coalesce les rafales, sans ignorer une notification.
 *
 * @param {{
 *   debounceMs?: number;
 *   runFetch: () => Promise<void> | void;
 * }} opts
 */
export function createLiveReconcileController(opts) {
  const debounceMs = Number(opts?.debounceMs) || 0;
  const runFetch = opts.runFetch;
  let dirty = false;
  let inFlight = false;
  /** @type {ReturnType<typeof setTimeout> | null} */
  let timer = null;

  async function flush() {
    timer = null;
    if (inFlight || !dirty) return;
    dirty = false;
    inFlight = true;
    try {
      await runFetch();
    } finally {
      inFlight = false;
      if (dirty) {
        void flush();
      }
    }
  }

  function schedule() {
    dirty = true;
    if (inFlight) return;
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => {
      void flush();
    }, debounceMs);
  }

  function cancel() {
    if (timer) {
      clearTimeout(timer);
      timer = null;
    }
  }

  return { schedule, cancel, flush };
}

/**
 * Afficher le corps régie dès qu’on a des données — ne pas exiger `!loading`
 * (évite blank si spinner reste coincé après abort).
 * @param {{ eventData?: unknown; loading?: boolean }} input
 */
export function shouldRenderRegieEventBody(input = {}) {
  return input.eventData != null && typeof input.eventData === "object";
}

/**
 * Après start-real : axes attendus pour non-régression régie.
 * @param {{
 *   isLiveConsumed?: boolean | null;
 *   liveState?: string | null;
 *   voteState?: string | null;
 *   displayState?: string | null;
 *   activePollId?: string | null;
 *   polls?: Array<{ id?: string | null; order?: number | null; status?: string | null }> | null;
 *   questionTimerTotalSec?: number | null;
 *   questionTimerAccumulatedSec?: number | null;
 *   questionTimerStartedAt?: string | null;
 *   questionTimerIsPaused?: boolean | null;
 * }} event
 */
export function assertRegieUsableAfterStartReal(event = {}) {
  const polls = Array.isArray(event.polls) ? event.polls : [];
  const playable = polls
    .filter((p) => String(p?.status || "").toUpperCase() !== "ARCHIVED")
    .slice()
    .sort((a, b) => Number(a?.order || 0) - Number(b?.order || 0));
  const firstId = playable[0]?.id ? String(playable[0].id) : null;
  const errors = [];
  if (event.isLiveConsumed !== true) {
    errors.push("isLiveConsumed must be true");
  }
  if (String(event.liveState || "").toLowerCase() !== "waiting") {
    errors.push("liveState must be waiting");
  }
  if (String(event.voteState || "").toLowerCase() !== "closed") {
    errors.push("voteState must be closed");
  }
  if (String(event.displayState || "").toLowerCase() !== "waiting") {
    errors.push("displayState must be waiting");
  }
  if (!firstId) {
    errors.push("event must keep at least one playable poll");
  } else if (String(event.activePollId || "") !== firstId) {
    errors.push("activePollId must be question 1");
  }
  const q1 = playable[0];
  if (q1 && String(q1.status || "").toUpperCase() !== "ACTIVE") {
    errors.push("question 1 status must be ACTIVE");
  }
  for (let i = 1; i < playable.length; i++) {
    if (String(playable[i].status || "").toUpperCase() !== "DRAFT") {
      errors.push(`poll ${playable[i].id} status must be DRAFT`);
    }
  }
  if (Number(event.questionTimerAccumulatedSec || 0) !== 0) {
    errors.push("chrono accumulated must be 0");
  }
  if (event.questionTimerStartedAt != null) {
    errors.push("chrono startedAt must be null");
  }
  if (event.questionTimerIsPaused !== true && event.questionTimerTotalSec != null) {
    errors.push("chrono must be paused when configured");
  }
  return { ok: errors.length === 0, errors, firstPollId: firstId };
}
