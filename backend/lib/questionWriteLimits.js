/**
 * GQ.2.1 — limites d’écriture des questions. Rejet explicite, sans troncature.
 */

const QUESTION_TEXT_MAX_LENGTH = 2000;
const POLL_OPTIONS_MAX = 32;
const CONTEST_PRIZE_MAX_LENGTH = 240;

/**
 * @param {unknown} question
 * @returns {{ ok: true, value: string } | { ok: false, error: string }}
 */
function validateQuestionTextLength(question) {
  const value = typeof question === "string" ? question.trim() : "";
  if (!value || value.length > QUESTION_TEXT_MAX_LENGTH) {
    return {
      ok: false,
      error: "question requise (1 à 2000 caractères).",
    };
  }
  return { ok: true, value };
}

/**
 * Recalcule un index choisi lorsque les lignes vides sont ignorées.
 * @param {unknown} raw
 * @param {unknown} draftOrder
 * @returns {{ ok: true, labels: string[], order: number } | { ok: false, labels: string[], order: null, error: string }}
 */
function remapOrderIgnoringEmptyRows(raw, draftOrder) {
  const rows = Array.isArray(raw) ? raw : [];
  /** @type {string[]} */
  const labels = [];
  /** @type {number[]} */
  const map = [];
  for (let i = 0; i < rows.length; i += 1) {
    const row = rows[i];
    const label =
      typeof row === "string"
        ? row.trim()
        : row && typeof row === "object" && typeof row.label === "string"
          ? row.label.trim()
          : "";
    if (!label) {
      map[i] = -1;
      continue;
    }
    map[i] = labels.length;
    labels.push(label);
  }
  const idx = Math.floor(Number(draftOrder));
  if (!Number.isFinite(idx) || idx < 0 || idx >= rows.length || map[idx] < 0) {
    return {
      ok: false,
      labels,
      order: null,
      error: "L’index choisi doit correspondre à une réponse renseignée.",
    };
  }
  return { ok: true, labels, order: map[idx], error: null };
}

function optionRowsHaveEmpty(raw) {
  if (!Array.isArray(raw)) return false;
  return raw.some((row) => {
    const label =
      typeof row === "string"
        ? row.trim()
        : row && typeof row === "object" && typeof row.label === "string"
          ? row.label.trim()
          : "";
    return !label;
  });
}

/**
 * @param {unknown} labels
 * @param {{ maxOptions?: number }} [opts]
 */
function validateOptionCount(labels, opts = {}) {
  const list = Array.isArray(labels) ? labels : [];
  const maxOptions = Number.isFinite(Number(opts.maxOptions))
    ? Math.max(POLL_OPTIONS_MAX, Math.floor(Number(opts.maxOptions)))
    : POLL_OPTIONS_MAX;
  if (list.length > maxOptions) {
    return {
      ok: false,
      error:
        maxOptions > POLL_OPTIONS_MAX
          ? `Cette question historique compte déjà ${maxOptions} réponses. Vous pouvez les conserver, sans en ajouter.`
          : "Maximum 32 réponses.",
    };
  }
  return { ok: true, error: null };
}

/**
 * @param {unknown} raw
 * @param {{ required?: boolean }} [opts]
 */
function validateContestPrizeInput(raw, opts = {}) {
  if (raw == null || raw === "") {
    if (opts.required) {
      return {
        ok: false,
        error:
          "Précisez le lot à gagner pour rendre le concours clair pour les participants.",
        value: null,
      };
    }
    return { ok: true, error: null, value: null };
  }
  if (typeof raw !== "string") {
    return { ok: false, error: "Le lot doit être un texte.", value: null };
  }
  const value = raw.trim();
  if (!value) {
    if (opts.required) {
      return {
        ok: false,
        error:
          "Précisez le lot à gagner pour rendre le concours clair pour les participants.",
        value: null,
      };
    }
    return { ok: true, error: null, value: null };
  }
  if (value.length > CONTEST_PRIZE_MAX_LENGTH) {
    return {
      ok: false,
      error: `Le lot ne peut pas dépasser ${CONTEST_PRIZE_MAX_LENGTH} caractères.`,
      value: null,
    };
  }
  return { ok: true, error: null, value };
}

module.exports = {
  QUESTION_TEXT_MAX_LENGTH,
  POLL_OPTIONS_MAX,
  CONTEST_PRIZE_MAX_LENGTH,
  validateQuestionTextLength,
  validateOptionCount,
  validateContestPrizeInput,
  remapOrderIgnoringEmptyRows,
  optionRowsHaveEmpty,
};
