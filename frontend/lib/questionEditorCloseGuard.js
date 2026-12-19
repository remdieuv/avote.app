/**
 * GQ.2.1.2 — détection des modifications non enregistrées de l’éditeur régie.
 * Compare l’état courant à l’état initial. Les valeurs par défaut inchangées
 * ne sont pas des modifications.
 */

/**
 * @param {unknown} value
 * @returns {unknown}
 */
function stableValue(value) {
  if (value == null) return null;
  if (Array.isArray(value)) return value.map((item) => stableValue(item));
  if (typeof value === "object") {
    /** @type {Record<string, unknown>} */
    const out = {};
    for (const key of Object.keys(value).sort()) {
      out[key] = stableValue(/** @type {Record<string, unknown>} */ (value)[key]);
    }
    return out;
  }
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "boolean") return value;
  return String(value);
}

/**
 * @param {Record<string, unknown> | null | undefined} draft
 */
export function snapshotQuestionEditorDraft(draft) {
  const options = Array.isArray(draft?.options)
    ? draft.options.map((row) => String(row ?? ""))
    : [];
  return {
    type: String(draft?.type || ""),
    question: String(draft?.question ?? ""),
    description: String(draft?.description ?? ""),
    options,
    quizCorrectOrder: Number(draft?.quizCorrectOrder) || 0,
    leadTriggerOrder: Number(draft?.leadTriggerOrder) || 0,
    contestPrize: String(draft?.contestPrize ?? ""),
    contestWinnerCount: Number(draft?.contestWinnerCount) || 0,
    formTemplateKey:
      draft?.formTemplateKey == null || draft.formTemplateKey === ""
        ? null
        : String(draft.formTemplateKey),
    formDefinition: stableValue(draft?.formDefinition ?? null),
  };
}

/**
 * @param {unknown} baseline
 * @param {unknown} current
 */
export function questionEditorDraftsEqual(baseline, current) {
  try {
    return (
      JSON.stringify(snapshotQuestionEditorDraft(/** @type {any} */ (baseline))) ===
      JSON.stringify(snapshotQuestionEditorDraft(/** @type {any} */ (current)))
    );
  } catch {
    return false;
  }
}

/**
 * @param {unknown} baseline
 * @param {unknown} current
 */
export function isQuestionEditorDraftDirty(baseline, current) {
  if (baseline == null) return false;
  return !questionEditorDraftsEqual(baseline, current);
}

export const QUESTION_EDITOR_UNSAVED_MESSAGE =
  "Des modifications n'ont pas été enregistrées. Voulez-vous vraiment quitter cet éditeur ?";
