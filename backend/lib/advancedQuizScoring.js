/**
 * V1I — barème serveur du Quiz avancé.
 * 100 points par défaut, 0 si faux / ignoré / expiré, ensemble exact,
 * bonus de rapidité ≤ 50 % uniquement si juste, arrondi à l’entier.
 */

const DEFAULT_POINTS = 100;
const SPEED_BONUS_RATIO = 0.5;
const TIMER_PRESETS_SEC = Object.freeze([10, 15, 20, 30, 45, 60, 90, 120]);
const TIMER_CUSTOM_MIN_SEC = 5;
const TIMER_CUSTOM_MAX_SEC = 600;
const POINTS_MIN = 1;
const POINTS_MAX = 10000;
const SS_FINALIZE_GRACE_MS = 15 * 60 * 1000;

/**
 * @param {unknown} value
 * @returns {string[]}
 */
function normalizeIdSet(value) {
  const list = Array.isArray(value) ? value : [];
  return [...new Set(list.map((id) => String(id || "").trim()).filter(Boolean))].sort();
}

/**
 * Correspondance exacte des ensembles, sans point partiel.
 * @param {unknown} selectedIds
 * @param {unknown} correctIds
 * @returns {boolean}
 */
function exactAnswerSetMatch(selectedIds, correctIds) {
  const selected = normalizeIdSet(selectedIds);
  const correct = normalizeIdSet(correctIds);
  if (correct.length === 0) return false;
  if (selected.length !== correct.length) return false;
  return selected.every((id, index) => id === correct[index]);
}

/**
 * @param {unknown} raw
 * @param {number} [fallback]
 * @returns {number}
 */
function normalizePoints(raw, fallback = DEFAULT_POINTS) {
  const n = Math.trunc(Number(raw));
  if (!Number.isFinite(n)) return fallback;
  return Math.min(POINTS_MAX, Math.max(POINTS_MIN, n));
}

/**
 * @param {unknown} raw
 * @returns {{ ok: true, seconds: number } | { ok: false, error: string }}
 */
function validateTimerSeconds(raw) {
  const n = Math.trunc(Number(raw));
  if (!Number.isFinite(n)) {
    return { ok: false, error: "Durée de chronomètre invalide." };
  }
  if (TIMER_PRESETS_SEC.includes(n)) return { ok: true, seconds: n };
  if (n < TIMER_CUSTOM_MIN_SEC || n > TIMER_CUSTOM_MAX_SEC) {
    return {
      ok: false,
      error: `Durée personnalisée : entre ${TIMER_CUSTOM_MIN_SEC} et ${TIMER_CUSTOM_MAX_SEC} secondes.`,
    };
  }
  return { ok: true, seconds: n };
}

/**
 * @param {{
 *   correct?: boolean;
 *   expired?: boolean;
 *   ignored?: boolean;
 *   playMode?: unknown;
 *   basePoints?: unknown;
 *   durationSec?: unknown;
 *   elapsedMs?: unknown;
 * }} input
 * @returns {{ correct: boolean; points: number; bonus: number; basePoints: number }}
 */
function scoreAdvancedQuizAnswer(input = {}) {
  const basePoints = normalizePoints(input.basePoints, DEFAULT_POINTS);
  const expired = Boolean(input.expired);
  const ignored = Boolean(input.ignored);
  const correct = Boolean(input.correct) && !expired && !ignored;
  if (!correct) {
    return { correct: false, points: 0, bonus: 0, basePoints };
  }
  const playMode = String(input.playMode || "").toUpperCase();
  const durationSec = Math.trunc(Number(input.durationSec));
  let bonus = 0;
  if (
    playMode === "COMPETITION" &&
    Number.isFinite(durationSec) &&
    durationSec > 0
  ) {
    const elapsedMs = Math.max(0, Math.trunc(Number(input.elapsedMs) || 0));
    const totalMs = durationSec * 1000;
    const remainingMs = Math.max(0, totalMs - elapsedMs);
    bonus = Math.round(basePoints * SPEED_BONUS_RATIO * (remainingMs / totalMs));
    const cap = Math.round(basePoints * SPEED_BONUS_RATIO);
    if (bonus > cap) bonus = cap;
    if (bonus < 0) bonus = 0;
  }
  return {
    correct: true,
    points: basePoints + bonus,
    bonus,
    basePoints,
  };
}

/**
 * @param {unknown} playMode
 * @returns {{ timerEnabled: boolean; speedBonus: boolean }}
 */
function playModeDefaults(playMode) {
  const mode = String(playMode || "").toUpperCase();
  if (mode === "COMPETITION") return { timerEnabled: true, speedBonus: true };
  if (mode === "TIMED") return { timerEnabled: true, speedBonus: false };
  return { timerEnabled: false, speedBonus: false };
}

module.exports = {
  DEFAULT_POINTS,
  SPEED_BONUS_RATIO,
  TIMER_PRESETS_SEC,
  TIMER_CUSTOM_MIN_SEC,
  TIMER_CUSTOM_MAX_SEC,
  POINTS_MIN,
  POINTS_MAX,
  SS_FINALIZE_GRACE_MS,
  normalizeIdSet,
  exactAnswerSetMatch,
  normalizePoints,
  validateTimerSeconds,
  scoreAdvancedQuizAnswer,
  playModeDefaults,
};
