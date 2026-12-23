/**
 * Régie — guards UI « Modifier la question » (miroir logique PATCH).
 */

/**
 * @param {unknown} n
 * @returns {number}
 */
function asNonNegInt(n) {
  const v = Math.max(0, Math.trunc(Number(n) || 0));
  return Number.isFinite(v) ? v : 0;
}

/**
 * @param {{
 *   isLocked?: unknown;
 *   isLiveConsumed?: unknown;
 *   voteCount?: unknown;
 *   leadsCount?: unknown;
 *   quizRevealed?: unknown;
 *   isQuiz?: unknown;
 *   allowsOptionEdit?: unknown;
 * }} [input]
 * @returns {{
 *   eventLocked: boolean;
 *   inTestMode: boolean;
 *   inRealMode: boolean;
 *   voteCount: number;
 *   leadsCount: number;
 *   canEditSoftFields: boolean;
 *   canEditOptions: boolean;
 *   canChangeType: boolean;
 *   typeChangeBlockedReason: string | null;
 *   canEditQuizCorrect: boolean;
 *   softWarning: string | null;
 *   optionsBlockedReason: string | null;
 *   quizHint: string | null;
 *   quizBlockedReason: string | null;
 *   lockedReason: string | null;
 *   editActionLabel: "Modifier" | "Consulter";
 * }}
 */
export function getRegiePollEditGuardState(input = {}) {
  const eventLocked = Boolean(input.isLocked);
  const inTestMode = input.isLiveConsumed === false;
  const inRealMode = input.isLiveConsumed === true;
  const voteCount = asNonNegInt(input.voteCount);
  const leadsCount = asNonNegInt(input.leadsCount);
  const quizRevealed = Boolean(input.quizRevealed);
  const isQuiz = Boolean(input.isQuiz);
  const allowsOptionEdit = input.allowsOptionEdit !== false;
  const pollOpenForVotes = Boolean(input.pollOpenForVotes);
  const pollType = String(input.pollType || "").toUpperCase();
  const contributionType = pollType === "OPEN_TEXT" || pollType === "WORD_CLOUD";

  const lockedReason = eventLocked
    ? "Événement verrouillé : aucune modification n’est possible."
    : null;

  const canEditSoftFields = !eventLocked;
  /** Description : soft field, mais bloquée si vote ouvert (GQ.1). */
  const canEditDescription = !eventLocked && !pollOpenForVotes;
  const descriptionBlockedReason = eventLocked
    ? lockedReason
    : pollOpenForVotes
      ? contributionType
        ? "La description ne peut pas être modifiée tant que cette question est ouverte aux contributions."
        : "La description ne peut pas être modifiée tant que cette question est ouverte aux votes."
      : null;
  /** Type modifiable uniquement sans vote et sans contact collecté. */
  const canChangeType = !eventLocked && voteCount === 0 && leadsCount === 0;
  const typeChangeBlockedReason = eventLocked
    ? lockedReason
    : voteCount > 0
      ? contributionType
        ? "Le type de question ne peut plus être modifié après la première contribution."
        : "Le type de question ne peut plus être modifié après le premier vote."
      : leadsCount > 0
        ? "Le type de question ne peut plus être modifié : des contacts ou inscriptions ont déjà été collectés."
        : null;

  let canEditOptions = !eventLocked && allowsOptionEdit && voteCount === 0;
  let optionsBlockedReason = null;
  if (!eventLocked && allowsOptionEdit && voteCount > 0) {
    canEditOptions = false;
    optionsBlockedReason = inTestMode
      ? "Mode test : des votes existent. Utilisez « Rejouer cette question » avant de modifier les réponses."
      : "Mode réel : les réponses ne peuvent plus être modifiées après des votes.";
  } else if (!eventLocked && !allowsOptionEdit) {
    optionsBlockedReason = "Les réponses de ce type de question ne sont pas modifiables ici.";
  }

  let canEditQuizCorrect = !eventLocked && isQuiz;
  let quizBlockedReason = null;
  if (canEditQuizCorrect && inRealMode && (voteCount > 0 || quizRevealed)) {
    // Si on peut encore réécrire les options (0 vote), la bonne réponse suit les options.
    if (!(canEditOptions && voteCount === 0)) {
      canEditQuizCorrect = false;
      quizBlockedReason =
        voteCount > 0
          ? "Mode réel : la bonne réponse est verrouillée car cette question a déjà reçu des votes."
          : "Mode réel : la bonne réponse est verrouillée car elle a déjà été révélée.";
    }
  }
  // Si options éditables, le sélecteur bonne réponse doit suivre les libellés brouillon.
  if (canEditOptions && isQuiz) {
    canEditQuizCorrect = true;
    quizBlockedReason = null;
  }

  const softWarning =
    !eventLocked && voteCount > 0
      ? contributionType
        ? "Cette question a déjà reçu des contributions."
        : "Cette question a déjà des votes. Les modifications de texte / lot ne changent pas les résultats enregistrés."
      : null;

  const quizHint =
    !eventLocked &&
    inTestMode &&
    isQuiz &&
    voteCount > 0 &&
    canEditQuizCorrect &&
    !canEditOptions
      ? "Mode test : pour repartir à zéro avant de changer la bonne réponse, utilisez « Rejouer cette question »."
      : null;

  return {
    eventLocked,
    inTestMode,
    inRealMode,
    voteCount,
    leadsCount,
    canEditSoftFields,
    canEditDescription,
    descriptionBlockedReason,
    canEditOptions,
    canChangeType,
    typeChangeBlockedReason,
    canEditQuizCorrect,
    softWarning,
    optionsBlockedReason,
    quizHint,
    quizBlockedReason,
    lockedReason,
    pollOpenForVotes,
    editActionLabel: eventLocked ? "Consulter" : "Modifier",
  };
}
