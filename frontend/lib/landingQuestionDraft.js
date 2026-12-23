/**
 * GQ.3.2.2 — conversion d’une question API vers le brouillon de l’éditeur commun.
 * La duplication copie la configuration, jamais les identifiants ni les données collectées.
 */

import {
  CONTEST_WINNER_COUNT_DEFAULT,
  normalizeContestWinnerCount,
} from "./createEventForm.js";
import { defaultFormStateForPollKind } from "./forms/formBuilder.js";
import { regieFormPollKind } from "./forms/formUsage.js";
import { QUESTION_TEXT_MAX_LENGTH } from "./questionEditor.js";
import { inferRatingScaleFromLabels } from "./ratingRanking.js";

/**
 * @param {unknown} poll
 * @returns {Array<Record<string, unknown>>}
 */
function orderedOptions(poll) {
  const options = Array.isArray(poll?.options) ? [...poll.options] : [];
  return options.sort((a, b) => {
    const ao = Number(a?.order);
    const bo = Number(b?.order);
    if (Number.isFinite(ao) && Number.isFinite(bo) && ao !== bo) return ao - bo;
    return 0;
  });
}

/**
 * @param {unknown} value
 * @returns {unknown}
 */
function cloneJson(value) {
  if (value == null) return value;
  return JSON.parse(JSON.stringify(value));
}

/**
 * @param {Record<string, unknown> | null | undefined} poll
 */
export function pollToQuestionEditorDraft(poll) {
  const src = poll && typeof poll === "object" ? poll : {};
  const options = orderedOptions(src);
  const labels = options.map((option) => String(option?.label ?? ""));
  const triggerIdx = options.findIndex(
    (option) => String(option?.id || "") === String(src.leadTriggerOptionId || ""),
  );
  const correctIdx = options.findIndex((option) => option?.isCorrect === true);
  const formKind = regieFormPollKind(src);
  const type =
    formKind === "LEAD"
      ? "LEAD"
      : String(src.type || "").toUpperCase() || "SINGLE_CHOICE";

  let formDefinition = null;
  let formTemplateKey = null;
  if (formKind) {
    if (src.formDefinition && typeof src.formDefinition === "object") {
      formDefinition = cloneJson(src.formDefinition);
      formTemplateKey =
        typeof src.formTemplateKey === "string" && src.formTemplateKey
          ? src.formTemplateKey
          : src.formDefinition.templateKey || null;
    } else {
      const defaults = defaultFormStateForPollKind(formKind);
      formDefinition = defaults.formDefinition;
      formTemplateKey = defaults.formTemplateKey;
    }
  }

  return {
    question: String(src.question || src.title || ""),
    description: typeof src.description === "string" ? src.description : "",
    type,
    options: labels.length >= 2 ? labels : ["", ""],
    leadTriggerOrder: triggerIdx >= 0 ? triggerIdx : 0,
    quizCorrectOrder: correctIdx >= 0 ? correctIdx : 0,
    contestPrize: String(src.contestPrize || ""),
    contestWinnerCount: normalizeContestWinnerCount(
      src.contestWinnerCount ?? CONTEST_WINNER_COUNT_DEFAULT,
    ),
    contestQuestionCustomized: true,
    formTemplateKey,
    formDefinition,
    historicalOptionCount: labels.length,
    ratingScale:
      src.ratingScale ||
      inferRatingScaleFromLabels(labels) ||
      "",
    ratingMinLabel: src.ratingMinLabel || "",
    ratingMaxLabel: src.ratingMaxLabel || "",
    rankingShuffle: src.rankingShuffle !== false,
    openTextPublic: src.openTextPublic === true,
  };
}

/**
 * Préfixe « Copie de » sans tronquer le texte source.
 * @param {unknown} question
 * @returns {string}
 */
export function buildDuplicateQuestionText(question) {
  const source = String(question || "");
  const prefixed = `Copie de ${source}`;
  if (prefixed.length <= QUESTION_TEXT_MAX_LENGTH) return prefixed;
  return source;
}

/**
 * Brouillon de copie : configuration seulement, sans identifiant persistant.
 * @param {Record<string, unknown> | null | undefined} poll
 */
export function buildDuplicateQuestionDraft(poll) {
  const draft = pollToQuestionEditorDraft(poll);
  return {
    ...draft,
    question: buildDuplicateQuestionText(draft.question),
  };
}

/**
 * Indique si la recherche active masque une question.
 * @param {unknown} query
 * @param {Record<string, unknown> | null | undefined} poll
 * @param {(polls: unknown, query: unknown) => unknown[]} filterFn
 */
export function isQuestionHiddenBySearch(query, poll, filterFn) {
  const needle = String(query || "").trim();
  if (!needle || !poll) return false;
  const visible = filterFn([poll], needle);
  return !Array.isArray(visible) || visible.length === 0;
}
