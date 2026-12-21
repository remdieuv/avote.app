/**
 * GQ.3.3 — actualisation coalescée de Gestion des questions.
 * Une seule requête à la fois ; une notification reçue pendant la requête
 * relance ensuite une actualisation. Une réponse plus ancienne est ignorée.
 */

/** Aligné sur le debounce régie : les votes émettent aussi event_live_updated. */
export const LANDING_QUESTIONS_SYNC_DEBOUNCE_MS = 1200;

/**
 * @param {unknown} poll
 */
export function landingQuestionEditorialFingerprint(poll) {
  const options = Array.isArray(poll?.options) ? poll.options.slice() : [];
  options.sort((a, b) => Number(a?.order || 0) - Number(b?.order || 0));
  return JSON.stringify({
    question: String(poll?.question || poll?.title || ""),
    description: typeof poll?.description === "string" ? poll.description : "",
    type: String(poll?.type || "").toUpperCase(),
    leadEnabled: Boolean(poll?.leadEnabled),
    leadTriggerOptionId:
      poll?.leadTriggerOptionId == null ? null : String(poll.leadTriggerOptionId),
    contestPrize: poll?.contestPrize == null ? null : String(poll.contestPrize),
    contestWinnerCount: Number(poll?.contestWinnerCount || 1),
    formTemplateKey:
      typeof poll?.formTemplateKey === "string" ? poll.formTemplateKey : null,
    formDefinition: poll?.formDefinition ?? null,
    options: options.map((option) => ({
      id: String(option?.id || ""),
      label: String(option?.label || ""),
      order: Number(option?.order || 0),
      isCorrect: Boolean(option?.isCorrect),
    })),
  });
}

/**
 * @param {unknown} previousPoll
 * @param {unknown} nextPoll
 */
export function landingQuestionEditorialChanged(previousPoll, nextPoll) {
  return (
    landingQuestionEditorialFingerprint(previousPoll) !==
    landingQuestionEditorialFingerprint(nextPoll)
  );
}

/**
 * @template T
 * @param {(token: number) => Promise<T>} fetchOnce
 */
export function createLandingQuestionsRefreshController(fetchOnce) {
  let generation = 0;
  let running = false;
  let dirty = false;
  let latest = /** @type {T | null} */ (null);
  /** @type {Array<(value: T | null) => void>} */
  let waiters = [];

  async function run() {
    const token = ++generation;
    const result = await fetchOnce(token);
    if (token !== generation) return latest;
    latest = result;
    return result;
  }

  async function refresh() {
    if (running) {
      dirty = true;
      return new Promise((resolve) => {
        waiters.push(resolve);
      });
    }
    running = true;
    let result = latest;
    try {
      do {
        dirty = false;
        result = await run();
      } while (dirty);
      return result;
    } finally {
      running = false;
      const pending = waiters;
      waiters = [];
      for (const resolve of pending) resolve(result);
    }
  }

  return {
    refresh,
    isCurrent(token) {
      return token === generation;
    },
    getGeneration() {
      return generation;
    },
  };
}

/**
 * @param {number} delayMs
 * @param {() => void} onFire
 */
export function createLandingQuestionsDebounce(delayMs, onFire) {
  let timer = /** @type {ReturnType<typeof setTimeout> | null} */ (null);
  return {
    notify() {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        timer = null;
        onFire();
      }, delayMs);
    },
    cancel() {
      if (timer) clearTimeout(timer);
      timer = null;
    },
  };
}
