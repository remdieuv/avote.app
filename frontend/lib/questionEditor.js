/**
 * GQ.2.1 — validation et préparation communes des questions.
 * Création, ajout régie et modification régie.
 * Les lignes vides sont ignorées ; les index quiz / déclencheur sont recalculés.
 * Aucune troncature silencieuse.
 */

import {
  isDisallowedDemoQuestionText,
  isLeadLikeQuestionType,
  normalizeContestWinnerCount,
} from "./createEventForm.js";
import { validateQuestionFormBuilder } from "./forms/formBuilder.js";
import { validatePollDescriptionClient } from "./pollDescription.js";
import { POLL_OPTIONS_MAX, POLL_OPTIONS_MIN } from "./pollOptionsForm.js";

export const QUESTION_TEXT_MAX_LENGTH = 2000;
export const CONTEST_PRIZE_MAX_LENGTH = 240;

export const QUESTION_TEXT_LABEL = "Texte de la question";
export const QUESTION_TEXT_HELP =
  "Formulez une question claire pour vos participants.";

/**
 * @param {unknown} rows
 * @returns {string[]}
 */
export function optionDraftRows(rows) {
  if (!Array.isArray(rows)) return [];
  return rows.map((row) => String(row ?? ""));
}

/**
 * Ignore les lignes vides et recalcule un index choisi dans le brouillon.
 * @param {unknown} rows
 * @param {unknown} draftOrder
 * @param {string} emptyPointerError
 * @returns {{ ok: true, labels: string[], order: number } | { ok: false, error: string, labels: string[], order: null }}
 */
export function remapDraftOrder(rows, draftOrder, emptyPointerError) {
  const list = optionDraftRows(rows);
  /** @type {string[]} */
  const labels = [];
  /** @type {number[]} */
  const map = [];
  for (let i = 0; i < list.length; i += 1) {
    const label = list[i].trim();
    if (!label) {
      map[i] = -1;
      continue;
    }
    map[i] = labels.length;
    labels.push(label);
  }
  const idx = Math.floor(Number(draftOrder));
  if (!Number.isFinite(idx) || idx < 0 || idx >= list.length) {
    return {
      ok: false,
      error: emptyPointerError,
      labels,
      order: null,
    };
  }
  if (map[idx] < 0) {
    return {
      ok: false,
      error: emptyPointerError,
      labels,
      order: null,
    };
  }
  return { ok: true, labels, order: map[idx] };
}

/**
 * @param {unknown} rows
 * @returns {string[]}
 */
export function labelsIgnoringEmptyRows(rows) {
  return optionDraftRows(rows)
    .map((row) => row.trim())
    .filter(Boolean);
}

/**
 * @param {unknown} question
 * @param {{ allowUnchangedHistorical?: boolean, previousQuestion?: unknown }} [opts]
 * @returns {{ ok: true, value: string } | { ok: false, error: string }}
 */
export function validateQuestionText(question, opts = {}) {
  const value = String(question ?? "").trim();
  if (!value) {
    return { ok: false, error: "Saisissez le texte de la question." };
  }
  const previous = String(opts.previousQuestion ?? "").trim();
  const unchangedHistorical =
    opts.allowUnchangedHistorical === true &&
    previous.length > QUESTION_TEXT_MAX_LENGTH &&
    value === previous;
  if (!unchangedHistorical && value.length > QUESTION_TEXT_MAX_LENGTH) {
    return {
      ok: false,
      error: `Le texte de la question ne peut pas dépasser ${QUESTION_TEXT_MAX_LENGTH} caractères.`,
    };
  }
  if (!unchangedHistorical && isDisallowedDemoQuestionText(value)) {
    return {
      ok: false,
      error:
        "Remplacez ce texte de démonstration par une vraie question pour vos participants.",
    };
  }
  return { ok: true, value };
}

/**
 * @param {unknown} prize
 * @param {{ required?: boolean, previousPrize?: unknown }} [opts]
 */
export function validateContestPrize(prize, opts = {}) {
  const value = String(prize ?? "").trim();
  const previous = String(opts.previousPrize ?? "").trim();
  if (!value) {
    if (opts.required === false && !previous) {
      return { ok: true, value: null };
    }
    if (opts.required === false && previous) {
      return {
        ok: false,
        error:
          "Précisez le lot à gagner pour rendre le concours clair pour les participants.",
      };
    }
    if (opts.required !== false) {
      return {
        ok: false,
        error:
          "Précisez le lot à gagner pour rendre le concours clair pour les participants.",
      };
    }
  }
  if (value.length > CONTEST_PRIZE_MAX_LENGTH) {
    return {
      ok: false,
      error: `Le lot ne peut pas dépasser ${CONTEST_PRIZE_MAX_LENGTH} caractères.`,
    };
  }
  return { ok: true, value: value || null };
}

/**
 * @param {unknown} rows
 * @param {{ maxOptions?: number }} [opts]
 */
export function validatePreparedOptions(rows, opts = {}) {
  const labels = labelsIgnoringEmptyRows(rows);
  const maxOptions = Number.isFinite(Number(opts.maxOptions))
    ? Math.max(POLL_OPTIONS_MAX, Math.floor(Number(opts.maxOptions)))
    : POLL_OPTIONS_MAX;
  if (labels.length < POLL_OPTIONS_MIN) {
    return {
      ok: false,
      error: "Ajoutez au moins deux réponses non vides.",
      labels,
    };
  }
  if (labels.length > maxOptions) {
    return {
      ok: false,
      error:
        maxOptions > POLL_OPTIONS_MAX
          ? `Cette question historique compte déjà ${maxOptions} réponses. Vous pouvez les conserver, sans en ajouter.`
          : "Maximum 32 réponses.",
      labels,
    };
  }
  return { ok: true, error: null, labels };
}

/**
 * Prépare options + index après suppression des lignes vides.
 * @param {{
 *   type?: unknown,
 *   options?: unknown,
 *   quizCorrectOrder?: unknown,
 *   leadTriggerOrder?: unknown,
 *   maxOptions?: number,
 * }} input
 */
export function prepareQuestionOptions(input = {}) {
  const type = String(input.type || "").toUpperCase();
  if (type === "OPEN_TEXT" || type === "WORD_CLOUD") {
    return {
      ok: true,
      error: null,
      labels: [],
      quizCorrectOrder: null,
      leadTriggerOrder: 0,
    };
  }
  const prepared = validatePreparedOptions(input.options, {
    maxOptions: input.maxOptions,
  });
  if (!prepared.ok) {
    return {
      ok: false,
      error: prepared.error,
      labels: prepared.labels,
      quizCorrectOrder: null,
      leadTriggerOrder: 0,
    };
  }
  let quizCorrectOrder = null;
  if (type === "QUIZ") {
    const remapped = remapDraftOrder(
      input.options,
      input.quizCorrectOrder,
      "Sélectionnez la bonne réponse du quiz parmi les réponses renseignées.",
    );
    if (!remapped.ok || remapped.order == null) {
      return {
        ok: false,
        error:
          remapped.error || "Sélectionnez la bonne réponse du quiz.",
        labels: prepared.labels,
        quizCorrectOrder: null,
        leadTriggerOrder: 0,
      };
    }
    quizCorrectOrder = remapped.order;
  }
  let leadTriggerOrder = 0;
  if (isLeadLikeQuestionType(type)) {
    const remapped = remapDraftOrder(
      input.options,
      input.leadTriggerOrder ?? 0,
      "Le déclencheur du formulaire doit correspondre à une réponse renseignée.",
    );
    if (!remapped.ok || remapped.order == null) {
      return {
        ok: false,
        error:
          remapped.error ||
          "Le déclencheur du formulaire doit correspondre à une réponse renseignée.",
        labels: prepared.labels,
        quizCorrectOrder,
        leadTriggerOrder: 0,
      };
    }
    leadTriggerOrder = remapped.order;
  }
  return {
    ok: true,
    error: null,
    labels: prepared.labels,
    quizCorrectOrder,
    leadTriggerOrder,
  };
}

/**
 * Validation commune d’un brouillon (création / ajout).
 * @param {Record<string, unknown>} draft
 */
export function validateQuestionDraft(draft = {}) {
  const type = String(draft.type || "SINGLE_CHOICE").toUpperCase();
  const text = validateQuestionText(draft.question);
  if (!text.ok) return { ok: false, error: text.error, field: "question" };

  const desc = validatePollDescriptionClient(draft.description);
  if (!desc.ok) {
    return {
      ok: false,
      error: desc.error || "Description invalide.",
      field: "description",
    };
  }

  if (type === "CONTEST_ENTRY") {
    const prize = validateContestPrize(draft.contestPrize, { required: true });
    if (!prize.ok) {
      return { ok: false, error: prize.error, field: "contestPrize" };
    }
    if (normalizeContestWinnerCount(draft.contestWinnerCount) < 1) {
      return {
        ok: false,
        error: "Le nombre de gagnants doit être au minimum de 1.",
        field: "contestWinnerCount",
      };
    }
  }

  const options = prepareQuestionOptions({
    type,
    options:
      type === "RATING" && draft.ratingScale
        ? draft.ratingScale === "1_10"
          ? ["1", "2", "3", "4", "5", "6", "7", "8", "9", "10"]
          : draft.ratingScale === "0_10"
            ? ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9", "10"]
            : ["1", "2", "3", "4", "5"]
        : draft.options,
    quizCorrectOrder: draft.quizCorrectOrder,
    leadTriggerOrder: draft.leadTriggerOrder,
    maxOptions: type === "RANKING" ? 10 : draft.maxOptions,
  });
  if (!options.ok) {
    return { ok: false, error: options.error, field: "options" };
  }

  if (isLeadLikeQuestionType(type)) {
    const formCheck = validateQuestionFormBuilder({
      type,
      formDefinition: draft.formDefinition,
      formTemplateKey:
        typeof draft.formTemplateKey === "string"
          ? draft.formTemplateKey
          : undefined,
    });
    if (!formCheck.ok) {
      return {
        ok: false,
        error: formCheck.error || "Formulaire invalide.",
        field: "formDefinition",
      };
    }
  }

  return {
    ok: true,
    error: null,
    field: null,
    question: text.value,
    description: desc.value,
    labels: options.labels,
    quizCorrectOrder: options.quizCorrectOrder,
    leadTriggerOrder: options.leadTriggerOrder,
  };
}

/**
 * Payload POST création / ajout live, après validation.
 * @param {Record<string, unknown>} draft
 */
export function buildQuestionWritePayload(draft = {}) {
  const checked = validateQuestionDraft(draft);
  if (!checked.ok) {
    return { ok: false, error: checked.error, payload: null };
  }
  const type = String(draft.type || "SINGLE_CHOICE").toUpperCase();
  /** @type {Record<string, unknown>} */
  const payload = {
    question: checked.question,
    description: checked.description,
    type,
    options: checked.labels,
    leadTriggerOrder: isLeadLikeQuestionType(type)
      ? checked.leadTriggerOrder
      : 0,
    quizCorrectOrder: type === "QUIZ" ? checked.quizCorrectOrder : null,
    ratingScale:
      type === "RATING" ? draft.ratingScale || undefined : undefined,
    ratingMinLabel: type === "RATING" ? draft.ratingMinLabel || "" : undefined,
    ratingMaxLabel: type === "RATING" ? draft.ratingMaxLabel || "" : undefined,
    rankingShuffle: type === "RANKING" ? draft.rankingShuffle !== false : undefined,
    openTextPublic: type === "OPEN_TEXT" ? draft.openTextPublic === true : undefined,
  };
  if (type === "CONTEST_ENTRY") {
    const prize = validateContestPrize(draft.contestPrize, { required: true });
    payload.contestPrize = prize.value;
    payload.contestWinnerCount = normalizeContestWinnerCount(
      draft.contestWinnerCount,
    );
  } else {
    payload.contestPrize = null;
    payload.contestWinnerCount = 1;
  }
  if (isLeadLikeQuestionType(type) && draft.formDefinition) {
    payload.formDefinition = draft.formDefinition;
    payload.formTemplateKey =
      (typeof draft.formTemplateKey === "string" &&
        draft.formTemplateKey.trim()) ||
      (draft.formDefinition &&
      typeof draft.formDefinition === "object" &&
      typeof draft.formDefinition.templateKey === "string"
        ? draft.formDefinition.templateKey
        : type === "CONTEST_ENTRY"
          ? "contest"
          : "contact");
  }
  return { ok: true, error: null, payload };
}

/**
 * Compare deux listes de libellés déjà normalisés.
 * @param {unknown} a
 * @param {unknown} b
 */
export function sameOptionLabels(a, b) {
  if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) {
    return false;
  }
  return a.every((label, i) => String(label ?? "") === String(b[i] ?? ""));
}

/**
 * @param {unknown} a
 * @param {unknown} b
 */
export function sameJsonValue(a, b) {
  try {
    return JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
  } catch {
    return false;
  }
}
