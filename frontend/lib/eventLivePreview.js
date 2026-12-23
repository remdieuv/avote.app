/**
 * GQ.1.2 — normalisation des questions pour l’aperçu en direct (/admin).
 * Extrait pour tests de régression sans rendu React.
 */

/**
 * @param {unknown} q
 * @param {number} idx
 */
export function mapQuestionForLivePreview(q, idx) {
  const item = q && typeof q === "object" ? q : {};
  return {
    id: typeof item.id === "string" && item.id ? item.id : `q-${idx}`,
    question: typeof item.question === "string" ? item.question.trim() : "",
    /** Conservé tel quel (retours ligne) ; PollQuestionDescription gère trim bords + vide. */
    description: typeof item.description === "string" ? item.description : "",
    type: String(item.type || "SINGLE_CHOICE").toUpperCase(),
    options: Array.isArray(item.options)
      ? item.options.map((x) => String(x ?? ""))
      : [],
    leadTriggerOrder: Number(item.leadTriggerOrder ?? 0) || 0,
    quizCorrectOrder: Number(item.quizCorrectOrder ?? 0) || 0,
    ...(Array.isArray(item.quizCorrectOrders)
      ? {
          quizCorrectOrders: item.quizCorrectOrders
            .map((order) => Math.floor(Number(order)))
            .filter((order) => Number.isFinite(order) && order >= 0),
          quizMultiCorrect: true,
        }
      : {}),
    formDefinition: item.formDefinition ?? null,
    formTemplateKey:
      typeof item.formTemplateKey === "string" ? item.formTemplateKey : "",
  };
}

/**
 * @param {unknown} questions
 */
export function mapQuestionsForLivePreview(questions) {
  if (!Array.isArray(questions)) return [];
  return questions.map((q, idx) => mapQuestionForLivePreview(q, idx));
}

/**
 * Description affichable dans l’aperçu (null = aucun nœud).
 * Aligné sur PollQuestionDescription (trim bords uniquement).
 * @param {unknown} description
 * @returns {string | null}
 */
export function previewDescriptionText(description) {
  const text =
    typeof description === "string"
      ? description.replace(/^\s+/, "").replace(/\s+$/, "")
      : "";
  return text || null;
}
