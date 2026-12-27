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
 * Plafond d’attente de la réconciliation live.
 * 2 500 ms : au-dessus du debounce 1 200 ms pour coalescer une rafale courte,
 * et dans la fourchette 2–3 s pour qu’un flux continu ne reporte pas sans fin.
 */
export const REGIE_LIVE_REFETCH_MAX_WAIT_MS = 2500;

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
 * Vue organisateur du texte libre : totaux + compteurs de modération.
 * Le `poll_updated` public n’envoie pas `pendingCount` et peut annuler `contributionCount`.
 * @param {unknown} results
 */
export function isOrganizerOpenTextResults(results) {
  return Boolean(
    results &&
      typeof results === "object" &&
      results.contributionCount != null &&
      Number.isFinite(Number(results.contributionCount)) &&
      typeof results.pendingCount === "number",
  );
}

/**
 * Vue organisateur du nuage : `approvedTermCount` ou `termPage`.
 * La vue publique expose aussi `pendingCount`, donc ce champ seul ne suffit pas.
 * @param {unknown} results
 */
export function isOrganizerWordCloudResults(results) {
  return Boolean(
    results &&
      typeof results === "object" &&
      (typeof results.approvedTermCount === "number" ||
        Array.isArray(results.termPage)),
  );
}

/**
 * `poll_updated` contribution en vue publique : conserver les agrégats organisateur
 * et signaler au panneau de modération qu’il doit se rafraîchir.
 * @param {Record<string, unknown>} prevPoll
 * @param {Record<string, unknown>} data
 * @param {string} type
 */
function mergePublicContributionSignal(prevPoll, data, type) {
  const nextSeq = (Number(prevPoll?.contributionLiveSeq) || 0) + 1;
  /** @type {Record<string, unknown>} */
  const next = {
    ...prevPoll,
    contributionLiveSeq: nextSeq,
  };
  if (type === "OPEN_TEXT") {
    const incoming = data?.openTextResults;
    const prevResults = prevPoll?.openTextResults;
    if (prevResults && typeof prevResults === "object") {
      next.openTextResults = {
        ...prevResults,
        featuredText:
          incoming &&
          typeof incoming === "object" &&
          incoming.featuredText !== undefined
            ? incoming.featuredText
            : prevResults.featuredText,
        publicEnabled:
          incoming &&
          typeof incoming === "object" &&
          typeof incoming.publicEnabled === "boolean"
            ? incoming.publicEnabled
            : prevResults.publicEnabled,
      };
    }
  }
  if (type === "WORD_CLOUD") {
    const incoming = data?.wordCloudResults;
    const prevResults = prevPoll?.wordCloudResults;
    if (prevResults && typeof prevResults === "object") {
      next.wordCloudResults = {
        ...prevResults,
        terms:
          incoming &&
          typeof incoming === "object" &&
          Array.isArray(incoming.terms)
            ? incoming.terms
            : prevResults.terms,
        approvedOccurrences:
          incoming &&
          typeof incoming === "object" &&
          incoming.approvedOccurrences != null
            ? incoming.approvedOccurrences
            : prevResults.approvedOccurrences,
        pendingCount:
          incoming &&
          typeof incoming === "object" &&
          typeof incoming.pendingCount === "number"
            ? incoming.pendingCount
            : prevResults.pendingCount,
        hiddenCount:
          incoming &&
          typeof incoming === "object" &&
          typeof incoming.hiddenCount === "number"
            ? incoming.hiddenCount
            : prevResults.hiddenCount,
      };
    }
  }
  return next;
}

/**
 * Fusion locale d’un `poll_updated` dans un poll régie.
 * Couvre votes, notes, classements, texte libre et nuages.
 *
 * @param {Record<string, unknown>} prevPoll
 * @param {Record<string, unknown>} data
 * @param {(options: unknown) => Array<{ voteCount?: number; votes?: number }>} normalizeOptions
 * @param {(opt: unknown) => number} optionCount
 */
export function mergeRegiePollUpdated(
  prevPoll,
  data,
  normalizeOptions,
  optionCount,
) {
  const opts = normalizeOptions(data?.options);
  const type = String(data?.type || prevPoll?.type || "").toUpperCase();
  const ranking = type === "RANKING";
  const contribution = type === "OPEN_TEXT" || type === "WORD_CLOUD";
  let voteCount = opts.reduce((sum, opt) => sum + optionCount(opt), 0);
  let openTextResults = data?.openTextResults ?? prevPoll?.openTextResults;
  let wordCloudResults = data?.wordCloudResults ?? prevPoll?.wordCloudResults;
  let contributionLiveSeq = prevPoll?.contributionLiveSeq;
  if (ranking) {
    voteCount = Math.max(
      0,
      Number(
        data?.votersCount ?? data?.rankingResults?.participantCount ?? 0,
      ) || 0,
    );
  } else if (contribution) {
    const organizerOpen =
      type === "OPEN_TEXT" && isOrganizerOpenTextResults(data?.openTextResults);
    const organizerCloud =
      type === "WORD_CLOUD" &&
      isOrganizerWordCloudResults(data?.wordCloudResults);
    if (organizerOpen) {
      voteCount = Math.max(
        0,
        Number(data.openTextResults.contributionCount) || 0,
      );
      openTextResults = data.openTextResults;
      contributionLiveSeq = (Number(prevPoll?.contributionLiveSeq) || 0) + 1;
    } else if (organizerCloud) {
      voteCount = Math.max(
        0,
        Number(data.wordCloudResults.participantCount) || 0,
      );
      wordCloudResults = data.wordCloudResults;
      contributionLiveSeq = (Number(prevPoll?.contributionLiveSeq) || 0) + 1;
    } else {
      const signaled = mergePublicContributionSignal(prevPoll, data, type);
      voteCount = Math.max(0, Number(prevPoll?.voteCount) || 0);
      openTextResults = signaled.openTextResults ?? prevPoll?.openTextResults;
      wordCloudResults = signaled.wordCloudResults ?? prevPoll?.wordCloudResults;
      contributionLiveSeq = signaled.contributionLiveSeq;
    }
  }
  return {
    ...prevPoll,
    type: data?.type || prevPoll?.type,
    options: opts,
    quizRevealed:
      typeof data?.quizRevealed === "boolean"
        ? data.quizRevealed
        : prevPoll?.quizRevealed,
    ratingScale: data?.ratingScale ?? prevPoll?.ratingScale,
    ratingMinLabel: data?.ratingMinLabel ?? prevPoll?.ratingMinLabel,
    ratingMaxLabel: data?.ratingMaxLabel ?? prevPoll?.ratingMaxLabel,
    rankingShuffle:
      typeof data?.rankingShuffle === "boolean"
        ? data.rankingShuffle
        : prevPoll?.rankingShuffle,
    ratingResults: data?.ratingResults ?? prevPoll?.ratingResults,
    rankingResults: data?.rankingResults ?? prevPoll?.rankingResults,
    openTextResults,
    wordCloudResults,
    contributionLiveSeq,
    voteCount,
    contestWinnersCount:
      data?.contestWinnersCount != null
        ? Math.max(0, Number(data.contestWinnersCount) || 0)
        : prevPoll?.contestWinnersCount,
  };
}

/**
 * Si un événement socket/mutation est arrivé après le départ du GET live,
 * conserve les champs déjà plus frais dans l’état courant.
 *
 * @param {Record<string, unknown> | null | undefined} prev
 * @param {Record<string, unknown> | null | undefined} merged
 * @param {{
 *   fetchStartedAt?: number;
 *   eventTouchedAt?: number;
 *   pollTouchedAt?: Record<string, number> | Map<string, number>;
 * }} marks
 */
export function protectLiveMergeAgainstStaleGet(prev, merged, marks = {}) {
  if (!merged || typeof merged !== "object") return merged;
  if (!prev || typeof prev !== "object") return merged;
  const fetchStartedAt = Number(marks.fetchStartedAt) || 0;
  const eventTouchedAt = Number(marks.eventTouchedAt) || 0;
  const pollTouchedAt = marks.pollTouchedAt;
  const readPollTouch = (id) => {
    if (!pollTouchedAt) return 0;
    if (typeof pollTouchedAt.get === "function") {
      return Number(pollTouchedAt.get(String(id))) || 0;
    }
    return Number(pollTouchedAt[String(id)]) || 0;
  };
  const eventStale = eventTouchedAt > fetchStartedAt;
  const next = { ...merged };
  if (eventStale) {
    const axisKeys = [
      "liveState",
      "voteState",
      "displayState",
      "screenDisplayState",
      "activePollId",
      "consultationMode",
      "selfServiceOpen",
      "selfServiceSelectedPollIds",
      "questionTimer",
      "autoReveal",
      "autoRevealDelaySec",
      "autoRevealShowResultsAt",
      "participantsUsed",
      "isLiveConsumed",
      "isLocked",
    ];
    for (const key of axisKeys) {
      if (prev[key] !== undefined) next[key] = prev[key];
    }
  }
  if (Array.isArray(merged.polls)) {
    const prevPolls = new Map(
      (Array.isArray(prev.polls) ? prev.polls : [])
        .filter((poll) => poll && typeof poll === "object" && poll.id != null)
        .map((poll) => [String(poll.id), poll]),
    );
    next.polls = merged.polls.map((poll) => {
      if (!poll || typeof poll !== "object" || poll.id == null) return poll;
      const current = prevPolls.get(String(poll.id));
      if (!current) return poll;
      const pollStale = readPollTouch(poll.id) > fetchStartedAt;
      if (!pollStale && !eventStale) return poll;
      return {
        ...poll,
        status: eventStale ? current.status ?? poll.status : poll.status,
        voteCount: pollStale ? current.voteCount ?? poll.voteCount : poll.voteCount,
        options: pollStale ? current.options ?? poll.options : poll.options,
        ratingResults: pollStale
          ? current.ratingResults ?? poll.ratingResults
          : poll.ratingResults,
        rankingResults: pollStale
          ? current.rankingResults ?? poll.rankingResults
          : poll.rankingResults,
        openTextResults: pollStale
          ? current.openTextResults ?? poll.openTextResults
          : poll.openTextResults,
        wordCloudResults: pollStale
          ? current.wordCloudResults ?? poll.wordCloudResults
          : poll.wordCloudResults,
        contributionLiveSeq: pollStale
          ? current.contributionLiveSeq ?? poll.contributionLiveSeq
          : poll.contributionLiveSeq,
      };
    });
  }
  if (Array.isArray(merged.advancedQuizzes) && eventStale) {
    const prevQuizzes = new Map(
      (Array.isArray(prev.advancedQuizzes) ? prev.advancedQuizzes : [])
        .filter((quiz) => quiz && typeof quiz === "object" && quiz.id != null)
        .map((quiz) => [String(quiz.id), quiz]),
    );
    next.advancedQuizzes = merged.advancedQuizzes.map((quiz) => {
      if (!quiz || typeof quiz !== "object" || quiz.id == null) return quiz;
      const current = prevQuizzes.get(String(quiz.id));
      if (!current) return quiz;
      return {
        ...quiz,
        status: current.status ?? quiz.status,
        participationOpen:
          current.participationOpen ?? quiz.participationOpen,
        selfServiceVisible:
          current.selfServiceVisible ?? quiz.selfServiceVisible,
        startedAttempts: current.startedAttempts ?? quiz.startedAttempts,
        completedAttempts:
          current.completedAttempts ?? quiz.completedAttempts,
      };
    });
  }
  return next;
}

/**
 * File d’actualisation live : une requête à la fois, puis une réconciliation
 * finale si un autre changement est arrivé pendant le GET.
 * Le debounce coalesce les rafales, sans ignorer une notification.
 * maxWaitMs empêche un flux continu de reporter la réconciliation sans fin.
 *
 * @param {{
 *   debounceMs?: number;
 *   maxWaitMs?: number;
 *   runFetch: () => Promise<void> | void;
 *   now?: () => number;
 * }} opts
 */
export function createLiveReconcileController(opts) {
  const debounceMs = Number(opts?.debounceMs) || 0;
  const maxWaitMs = Math.max(
    debounceMs,
    Number(opts?.maxWaitMs) || debounceMs,
  );
  const runFetch = opts.runFetch;
  const now = typeof opts?.now === "function" ? opts.now : () => Date.now();
  let dirty = false;
  let inFlight = false;
  let burstStartedAt = 0;
  /** @type {ReturnType<typeof setTimeout> | null} */
  let timer = null;

  async function flush() {
    timer = null;
    burstStartedAt = 0;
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
    const t = now();
    if (!burstStartedAt) burstStartedAt = t;
    if (timer) clearTimeout(timer);
    const elapsed = Math.max(0, t - burstStartedAt);
    const remainingMax = Math.max(0, maxWaitMs - elapsed);
    const delay = Math.min(debounceMs, remainingMax);
    timer = setTimeout(() => {
      void flush();
    }, delay);
  }

  function cancel() {
    if (timer) {
      clearTimeout(timer);
      timer = null;
    }
    burstStartedAt = 0;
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
