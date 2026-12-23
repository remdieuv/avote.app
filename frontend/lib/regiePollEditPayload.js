/**
 * Construction du payload PATCH « Modifier la question » (testable).
 */
import {
  CONTEST_DEFAULT_OPTIONS,
  LEAD_DEFAULT_OPTIONS,
} from "./createEventForm.js";
import { validateQuestionFormBuilder } from "./forms/formBuilder.js";
import { regieFormPollKind } from "./forms/formUsage.js";
import { getRegiePollEditGuardState } from "./regiePollEditGuards.js";
import {
  DESCRIPTION_OPEN_VOTE_ERROR,
  isPollDescriptionUnchangedClient,
  isPollOpenForVotesClient,
  validatePollDescriptionClient,
} from "./pollDescription.js";
import { pollTypeAllowsOptionEdit } from "./pollOptionsForm.js";
import {
  prepareQuestionOptions,
  sameJsonValue,
  sameOptionLabels,
  validateContestPrize,
  validateQuestionText,
} from "./questionEditor.js";

/**
 * @param {{
 *   poll?: {
 *     id?: unknown;
 *     type?: unknown;
 *     leadEnabled?: unknown;
 *     voteCount?: unknown;
 *     quizRevealed?: unknown;
 *     options?: unknown;
 *   } | null;
 *   isLocked?: unknown;
 *   isLiveConsumed?: unknown;
 *   question?: unknown;
 *   description?: unknown;
 *   draftType?: unknown;
 *   optionLabels?: unknown;
 *   quizCorrectOrder?: unknown;
 *   leadTriggerOrder?: unknown;
 *   contestPrize?: unknown;
 *   contestWinnerCount?: unknown;
 *   formDefinition?: unknown;
 *   formTemplateKey?: unknown;
 *   consultationMode?: unknown;
 *   voteState?: unknown;
 *   activePollId?: unknown;
 *   selfServiceOpen?: unknown;
 *   normalizeContestWinnerCount?: (v: unknown) => number;
 * }} input
 * @returns {{
 *   ok: boolean;
 *   error: string | null;
 *   payload: Record<string, unknown> | null;
 *   guard: ReturnType<typeof getRegiePollEditGuardState>;
 *   descriptionChanging?: boolean;
 *   requiresDescriptionVotesConfirm?: boolean;
 * }}
 */
export function buildRegiePollEditPayload(input = {}) {
  const poll = input.poll || {};
  const currentType = String(poll.type || "").toUpperCase();
  const currentLogicalType =
    currentType === "CONTEST_ENTRY"
      ? "CONTEST_ENTRY"
      : currentType === "LEAD" || Boolean(poll.leadEnabled)
        ? "LEAD"
        : currentType;
  const draftTypeRaw = String(input.draftType || currentLogicalType || "")
    .trim()
    .toUpperCase();
  const draftType = draftTypeRaw || currentLogicalType;
  const typeChanged = draftType !== currentLogicalType;
  const effectivePoll = typeChanged
    ? {
        ...poll,
        type: draftType,
        leadEnabled: draftType === "LEAD",
      }
    : poll;
  const isContest = draftType === "CONTEST_ENTRY";
  const isQuiz = draftType === "QUIZ";
  const formKind = regieFormPollKind(effectivePoll);
  const allowsOptionEdit = pollTypeAllowsOptionEdit(draftType, {
    leadEnabled: effectivePoll.leadEnabled,
  });
  const pollOpenForVotes = isPollOpenForVotesClient({
    isLocked: input.isLocked,
    consultationMode:
      input.consultationMode ?? poll.consultationMode ?? poll.eventConsultationMode,
    voteState: input.voteState ?? poll.eventVoteState ?? poll.voteState,
    activePollId: input.activePollId ?? poll.eventActivePollId,
    pollId: poll.id,
    pollStatus: poll.status,
    selfServiceOpen: input.selfServiceOpen ?? poll.selfServiceOpen,
    selfServiceVotable: poll.selfServiceVotable,
  });
  const guard = getRegiePollEditGuardState({
    isLocked: input.isLocked,
    isLiveConsumed: input.isLiveConsumed,
    voteCount: poll.voteCount,
    pollType: input.draftType || poll.type,
    leadsCount: poll.leadsCount ?? poll.leads?.length,
    quizRevealed: poll.quizRevealed,
    isQuiz,
    allowsOptionEdit,
    pollOpenForVotes,
  });

  if (!guard.canEditSoftFields) {
    return {
      ok: false,
      error: guard.lockedReason || "Modification impossible pour cet événement.",
      payload: null,
      guard,
      descriptionChanging: false,
      requiresDescriptionVotesConfirm: false,
    };
  }

  if (typeChanged && !guard.canChangeType) {
    return {
      ok: false,
      error:
        guard.typeChangeBlockedReason ||
        "Le type de question n’est pas modifiable.",
      payload: null,
      guard,
      descriptionChanging: false,
      requiresDescriptionVotesConfirm: false,
    };
  }

  const previousQuestion = String(poll.question || poll.title || "");
  const textCheck = validateQuestionText(input.question, {
    allowUnchangedHistorical: true,
    previousQuestion,
  });
  if (!textCheck.ok) {
    return {
      ok: false,
      error: textCheck.error || "Texte de question requis.",
      payload: null,
      guard,
      descriptionChanging: false,
      requiresDescriptionVotesConfirm: false,
    };
  }
  const question = textCheck.value;

  const descCheck = validatePollDescriptionClient(input.description);
  if (!descCheck.ok) {
    return {
      ok: false,
      error: descCheck.error || "Description invalide.",
      payload: null,
      guard,
      descriptionChanging: false,
      requiresDescriptionVotesConfirm: false,
    };
  }
  const descriptionChanging = !isPollDescriptionUnchangedClient(
    poll.description,
    input.description,
  );
  if (descriptionChanging && !guard.canEditDescription) {
    return {
      ok: false,
      error: guard.descriptionBlockedReason || DESCRIPTION_OPEN_VOTE_ERROR,
      payload: null,
      guard,
      descriptionChanging: true,
      requiresDescriptionVotesConfirm: false,
    };
  }

  /** @type {Record<string, unknown>} */
  const payload = { question };
  if (descriptionChanging) {
    payload.description = descCheck.value;
  }
  if (typeChanged) {
    payload.type = draftType;
  }

  if (isContest) {
    const norm =
      typeof input.normalizeContestWinnerCount === "function"
        ? input.normalizeContestWinnerCount
        : (v) => Math.max(1, Math.floor(Number(v) || 1));
    const previousPrize = String(poll.contestPrize || "").trim();
    const prizeCheck = validateContestPrize(input.contestPrize, {
      required: typeChanged || Boolean(previousPrize),
      previousPrize,
    });
    if (!prizeCheck.ok) {
      return {
        ok: false,
        error: prizeCheck.error,
        payload: null,
        guard,
      };
    }
    if (prizeCheck.value || previousPrize || typeChanged) {
      payload.contestPrize = prizeCheck.value;
    }
    payload.contestWinnerCount = norm(input.contestWinnerCount);
  }

  const currentLabels = (Array.isArray(poll.options) ? poll.options : []).map(
    (opt) => String(opt?.label ?? opt ?? "").trim(),
  );
  const historicalMax = Math.max(32, currentLabels.length);

  // L6 — n’envoyer le formulaire que s’il change, pour ne pas le réécrire inutilement.
  if (formKind && input.formDefinition != null) {
    const formCheck = validateQuestionFormBuilder({
      type: formKind,
      formDefinition: input.formDefinition,
      formTemplateKey:
        typeof input.formTemplateKey === "string"
          ? input.formTemplateKey
          : undefined,
    });
    if (!formCheck.ok) {
      return {
        ok: false,
        error: formCheck.error || "Formulaire invalide.",
        payload: null,
        guard,
      };
    }
    const formChanged =
      typeChanged ||
      !sameJsonValue(poll.formDefinition, input.formDefinition) ||
      String(poll.formTemplateKey || "") !==
        String(input.formTemplateKey || poll.formTemplateKey || "");
    if (formChanged) {
      payload.formDefinition = input.formDefinition;
      payload.formTemplateKey =
        (typeof input.formTemplateKey === "string" &&
          input.formTemplateKey.trim()) ||
        (input.formDefinition &&
        typeof input.formDefinition === "object" &&
        typeof /** @type {{ templateKey?: unknown }} */ (input.formDefinition)
          .templateKey === "string"
          ? /** @type {{ templateKey: string }} */ (input.formDefinition)
              .templateKey
          : formKind === "CONTEST_ENTRY"
            ? "contest"
            : "contact");
    }
  }

  const currentTrigger = (() => {
    const opts = Array.isArray(poll.options) ? poll.options : [];
    const idx = opts.findIndex(
      (opt) => String(opt?.id || "") === String(poll.leadTriggerOptionId || ""),
    );
    return idx >= 0 ? idx : 0;
  })();
  const currentQuiz = (() => {
    const opts = Array.isArray(poll.options) ? poll.options : [];
    const idx = opts.findIndex((opt) => opt?.isCorrect === true);
    return idx >= 0 ? idx : 0;
  })();

  if (typeChanged && isContest) {
    payload.options = [...CONTEST_DEFAULT_OPTIONS];
    payload.leadTriggerOrder = 0;
  } else if (guard.canEditOptions && allowsOptionEdit) {
    const draftRows = Array.isArray(input.optionLabels)
      ? input.optionLabels
      : typeChanged && draftType === "LEAD"
        ? [...LEAD_DEFAULT_OPTIONS]
        : [];
    const prepared = prepareQuestionOptions({
      type: draftType,
      options: draftRows,
      quizCorrectOrder: input.quizCorrectOrder,
      leadTriggerOrder: input.leadTriggerOrder,
      maxOptions: historicalMax,
    });
    if (!prepared.ok) {
      return {
        ok: false,
        error: prepared.error || "Réponses invalides.",
        payload: null,
        guard,
      };
    }
    const labelsChanged = typeChanged || !sameOptionLabels(prepared.labels, currentLabels);
    if (labelsChanged) {
      payload.options = prepared.labels;
    }
    if (draftType === "RATING") {
      payload.ratingMinLabel = input.ratingMinLabel || "";
      payload.ratingMaxLabel = input.ratingMaxLabel || "";
      if (input.ratingScale) {
        payload.ratingScale = input.ratingScale;
        payload.options =
          payload.ratingScale === "1_10"
            ? ["1", "2", "3", "4", "5", "6", "7", "8", "9", "10"]
            : payload.ratingScale === "0_10"
              ? ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9", "10"]
              : ["1", "2", "3", "4", "5"];
      }
    }
    if (draftType === "RANKING") {
      payload.rankingShuffle = input.rankingShuffle !== false;
    }
    if (draftType === "OPEN_TEXT") {
      payload.openTextPublic = input.openTextPublic === true;
      payload.options = [];
    }
    if (draftType === "WORD_CLOUD") {
      payload.options = [];
    }
    if (Boolean(effectivePoll.leadEnabled) || draftType === "LEAD") {
      if (labelsChanged || prepared.leadTriggerOrder !== currentTrigger) {
        payload.leadTriggerOrder = prepared.leadTriggerOrder;
      }
    }
    if (isQuiz && (labelsChanged || prepared.quizCorrectOrder !== currentQuiz)) {
      payload.quizCorrectOrder = prepared.quizCorrectOrder;
    }
  } else if (isContest) {
    const contestRows = Array.isArray(input.optionLabels) && input.optionLabels.length
      ? input.optionLabels
      : [...CONTEST_DEFAULT_OPTIONS];
    const prepared = prepareQuestionOptions({
      type: "CONTEST_ENTRY",
      options: contestRows,
      leadTriggerOrder: input.leadTriggerOrder,
    });
    if (!prepared.ok) {
      return {
        ok: false,
        error: prepared.error || "Déclencheur invalide.",
        payload: null,
        guard,
      };
    }
    if (guard.voteCount === 0 && prepared.leadTriggerOrder !== currentTrigger) {
      payload.leadTriggerOrder = prepared.leadTriggerOrder;
    }
  } else if (isQuiz && guard.canEditQuizCorrect) {
    const quizOpts = Array.isArray(poll.options) ? poll.options : [];
    const max = Math.max(0, quizOpts.length - 1);
    const idx = Number(input.quizCorrectOrder);
    if (!Number.isFinite(idx) || idx < 0 || idx > max || quizOpts.length < 2) {
      return {
        ok: false,
        error: "Sélectionnez la bonne réponse du quiz.",
        payload: null,
        guard,
      };
    }
    if (idx !== currentQuiz) {
      payload.quizCorrectOrder = idx;
    }
  }

  if (String(draftType || "").toUpperCase() === "RATING") {
    const nextMin = input.ratingMinLabel || "";
    const nextMax = input.ratingMaxLabel || "";
    if (String(poll.ratingMinLabel || "") !== String(nextMin)) {
      payload.ratingMinLabel = nextMin;
    }
    if (String(poll.ratingMaxLabel || "") !== String(nextMax)) {
      payload.ratingMaxLabel = nextMax;
    }
  }

  return {
    ok: true,
    error: null,
    payload,
    guard,
    descriptionChanging,
    requiresDescriptionVotesConfirm:
      descriptionChanging && guard.voteCount > 0,
  };
}

/**
 * Vérifie que la réponse PATCH a bien persisté les options envoyées.
 * @param {unknown} responseBody
 * @param {unknown} sentOptions
 * @returns {{ ok: boolean; error: string | null; labels: string[] }}
 */
export function assertPollEditOptionsPersisted(responseBody, sentOptions) {
  if (!Array.isArray(sentOptions)) {
    return { ok: true, error: null, labels: [] };
  }
  const expected = sentOptions.map((x) => String(x ?? "").trim());
  const rawOpts =
    responseBody &&
    typeof responseBody === "object" &&
    Array.isArray(/** @type {{ options?: unknown }} */ (responseBody).options)
      ? /** @type {{ options: Array<{ label?: unknown }> }} */ (responseBody)
          .options
      : null;
  if (!rawOpts) {
    return {
      ok: false,
      error: "Enregistrement incomplet : les réponses n’ont pas été renvoyées par le serveur.",
      labels: [],
    };
  }
  const got = rawOpts.map((o) => String(o?.label ?? "").trim());
  if (got.length !== expected.length) {
    return {
      ok: false,
      error: `Enregistrement incomplet : ${got.length} réponse(s) en base au lieu de ${expected.length}.`,
      labels: got,
    };
  }
  for (let i = 0; i < expected.length; i += 1) {
    if (got[i] !== expected[i]) {
      return {
        ok: false,
        error: `Enregistrement incomplet : la réponse ${i + 1} ne correspond pas.`,
        labels: got,
      };
    }
  }
  return { ok: true, error: null, labels: got };
}
