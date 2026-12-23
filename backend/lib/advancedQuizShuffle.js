/**
 * V1I — mélange stable par tentative. Reprise et actualisation conservent l’ordre.
 */

/**
 * @param {string} seed
 * @returns {() => number}
 */
function mulberry32(seed) {
  let h = 2166136261;
  const text = String(seed || "");
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  let state = h >>> 0;
  return function next() {
    state += 0x6d2b79f5;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * @template T
 * @param {T[]} items
 * @param {string} seed
 * @returns {T[]}
 */
function shuffleStable(items, seed) {
  const list = Array.isArray(items) ? items.slice() : [];
  const rand = mulberry32(seed);
  for (let i = list.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    const tmp = list[i];
    list[i] = list[j];
    list[j] = tmp;
  }
  return list;
}

/**
 * @param {{
 *   questionIds: string[];
 *   shuffleQuestions?: boolean;
 *   consultationMode?: unknown;
 *   seed: string;
 * }} input
 * @returns {string[]}
 */
function buildAttemptQuestionOrder(input) {
  const ids = Array.isArray(input.questionIds) ? input.questionIds.map(String) : [];
  const mode = String(input.consultationMode || "").toUpperCase();
  const allowShuffle =
    Boolean(input.shuffleQuestions) && mode === "SELF_SERVICE";
  if (!allowShuffle) return ids;
  return shuffleStable(ids, `${input.seed}:questions`);
}

/**
 * @param {{
 *   optionIds: string[];
 *   shuffleAnswers?: boolean;
 *   seed: string;
 *   questionId: string;
 * }} input
 * @returns {string[]}
 */
function buildAttemptOptionOrder(input) {
  const ids = Array.isArray(input.optionIds) ? input.optionIds.map(String) : [];
  if (!input.shuffleAnswers) return ids;
  return shuffleStable(ids, `${input.seed}:options:${input.questionId}`);
}

module.exports = {
  shuffleStable,
  buildAttemptQuestionOrder,
  buildAttemptOptionOrder,
};
