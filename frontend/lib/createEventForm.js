/**
 * Helpers création d’événement (`/admin`) — validation, brouillon, types, reorder.
 * Aucune dépendance React / API.
 */

import {
  blankEventStructuredInfo,
  listDiscoverEligibilityGaps,
  normalizeStructuredInfoForm,
} from "./eventDiscoverMeta.js";
import {
  defaultFormStateForPollKind,
  validateQuestionFormBuilder,
} from "./forms/formBuilder.js";
import { cloneFormDefinition } from "./forms/formTemplates.js";

export const CREATE_EVENT_DRAFT_KEY = "avote_create_event_draft_v1";
export const CONTEST_DEFAULT_QUESTION =
  "Souhaitez-vous participer au tirage au sort ?";
export const CONTEST_DEFAULT_OPTIONS = ["Oui", "Non"];
export const CONTEST_PRIZE_PLACEHOLDER =
  "Ex : un iPhone 15 / une carte cadeau de 200€ / un week-end";
export const CONTEST_WINNER_COUNT_DEFAULT = 1;
export const LEAD_DEFAULT_OPTIONS = ["Oui", "Non"];

/** @typedef {"SINGLE_CHOICE"|"MULTIPLE_CHOICE"|"LEAD"|"CONTEST_ENTRY"|"QUIZ"|"RATING"|"RANKING"|"OPEN_TEXT"|"WORD_CLOUD"} CreateQuestionType */

/**
 * @typedef {{
 *   id: string;
 *   question: string;
 *   type: CreateQuestionType;
 *   options: string[];
 *   leadTriggerOrder: number;
 *   quizCorrectOrder: number;
 *   contestPrize: string;
 *   contestWinnerCount: number;
 *   contestQuestionCustomized: boolean;
 *   formTemplateKey: string | null;
 *   formDefinition: import("./forms/formTemplates.js").FormDefinition | null;
 * }} CreateQuestion
 */

/** @typedef {"private" | "public"} CreateVisibilityIntent */

/**
 * Intention initiale du formulaire de création (événement neuf, hors brouillon).
 * Public ≠ publié : la confirmation explicite reste obligatoire avant PATCH PUBLIC.
 */
export const DEFAULT_CREATE_VISIBILITY_INTENT =
  /** @type {CreateVisibilityIntent} */ ("public");

/**
 * Normalise une intention enregistrée (brouillon / payload).
 * Valeur absente ou inconnue → private : les anciens brouillons sans champ
 * restent privés (ne pas rétro-publier une intention manquante).
 *
 * @param {unknown} raw
 * @returns {CreateVisibilityIntent}
 */
export function normalizeCreateVisibilityIntent(raw) {
  const s = String(raw || "")
    .trim()
    .toLowerCase();
  return s === "public" ? "public" : "private";
}

/**
 * Écarts pour apparaître dans « Les événements » (Discover).
 * La visibilité PUBLIC peut être posée sans eux ; Discover exige le reste.
 * Délègue à `listDiscoverEligibilityGaps` (mêmes règles création / édition).
 *
 * @param {{
 *   profiles?: Array<{ id?: string; isPublic?: boolean; displayName?: string } | null> | null;
 *   hasTheme?: boolean;
 *   hasStartsAt?: boolean;
 *   startsAtLocal?: unknown;
 *   primaryThemeId?: unknown;
 *   organizerProfileId?: unknown;
 * }} args
 * @returns {string[]}
 */
export function listCreatePublicDiscoverGaps(args) {
  const primaryThemeId =
    args?.primaryThemeId != null
      ? args.primaryThemeId
      : args?.hasTheme === true
        ? "set"
        : "";
  const startsAtLocal =
    args?.startsAtLocal != null
      ? args.startsAtLocal
      : args?.hasStartsAt === true
        ? "2099-01-01T12:00"
        : "";
  return listDiscoverEligibilityGaps({
    profiles: args?.profiles,
    primaryThemeId,
    startsAtLocal,
    organizerProfileId: args?.organizerProfileId,
  });
}

/**
 * Validation intention Public à la création (confirmation obligatoire).
 * @param {{
 *   visibilityIntent?: unknown;
 *   publicConfirmed?: unknown;
 * }} args
 * @returns {{ ok: true } | { ok: false; formError: string; fieldErrors: Record<string, string> }}
 */
export function validateCreateVisibilityIntent(args) {
  const intent = normalizeCreateVisibilityIntent(args?.visibilityIntent);
  if (intent !== "public") return { ok: true };
  if (args?.publicConfirmed === true) return { ok: true };
  return {
    ok: false,
    formError:
      "Pour un événement public, confirmez la publication (case à cocher) — comme pour « Rendre public » sur Mes événements.",
    fieldErrors: {
      publicConfirmed:
        "Confirmation requise avant de demander la publication.",
    },
  };
}

export const QUESTION_TYPE_META = [
  {
    type: "SINGLE_CHOICE",
    label: "Choix unique",
    help: "Une seule réponse par participant.",
    category: "vote",
  },
  {
    type: "MULTIPLE_CHOICE",
    label: "Choix multiple",
    help: "Plusieurs réponses possibles.",
    category: "vote",
  },
  {
    type: "RANKING",
    label: "Classement par préférence",
    help: "Les participants classent toutes les propositions.",
    category: "vote",
  },
  {
    type: "RATING",
    label: "Échelle de notation",
    help: "Une note sur une échelle prédéfinie.",
    category: "vote",
  },
  {
    type: "OPEN_TEXT",
    label: "Texte libre",
    help: "Une contribution écrite, privée par défaut.",
    category: "express",
  },
  {
    type: "WORD_CLOUD",
    label: "Nuage de mots",
    help: "Un mot ou une expression courte, modéré avant publication.",
    category: "express",
  },
  {
    type: "QUIZ",
    label: "Quiz",
    help: "Une bonne réponse à révéler après le vote.",
    category: "animate",
  },
  {
    type: "LEAD",
    label: "Formulaire de contact",
    help: "Oui/Non + formulaire de contact après le déclencheur.",
    category: "animate",
  },
  {
    type: "CONTEST_ENTRY",
    label: "Concours",
    help: "Participation au tirage avec lot et gagnants.",
    category: "animate",
  },
];

export const QUESTION_TYPE_CATEGORIES = [
  { id: "vote", label: "Voter et décider" },
  { id: "express", label: "S'exprimer et contribuer" },
  { id: "animate", label: "Animer et engager" },
];

export function isLeadLikeQuestionType(type) {
  return type === "LEAD" || type === "CONTEST_ENTRY";
}

export function isContestEntryQuestion(type) {
  return type === "CONTEST_ENTRY";
}

export function isQuizQuestion(type) {
  return type === "QUIZ";
}

export function buildContestQuestion(prizeRaw) {
  const prize = typeof prizeRaw === "string" ? prizeRaw.trim() : "";
  if (!prize) return CONTEST_DEFAULT_QUESTION;
  return `Souhaitez-vous participer au tirage au sort pour gagner ${prize} ?`;
}

export function normalizeContestWinnerCount(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return CONTEST_WINNER_COUNT_DEFAULT;
  return Math.max(1, Math.floor(n));
}

/** Options toutes vides (ou absentes). */
export function optionsAreBlank(options) {
  if (!Array.isArray(options) || options.length === 0) return true;
  return options.every((o) => !String(o ?? "").trim());
}

/**
 * @param {string} id
 * @returns {CreateQuestion}
 */
export function createBlankQuestion(id) {
  return {
    id,
    question: "",
    description: "",
    type: "SINGLE_CHOICE",
    options: ["", ""],
    leadTriggerOrder: 0,
    quizCorrectOrder: 0,
    contestPrize: "",
    contestWinnerCount: CONTEST_WINNER_COUNT_DEFAULT,
    contestQuestionCustomized: false,
    formTemplateKey: null,
    formDefinition: null,
    ratingScale: "1_5",
    ratingMinLabel: "",
    ratingMaxLabel: "",
    rankingShuffle: true,
    openTextPublic: false,
  };
}

/**
 * Textes de démo / filler indésirables (jamais préremplis par l’app).
 * Blocage à la validation création uniquement — ne touche pas aux questions déjà en base.
 */
export const DISALLOWED_DEMO_QUESTION_TEXTS = Object.freeze([
  "placeholder question",
  "placeholder",
  "test question",
  "lorem ipsum",
]);

/**
 * @param {unknown} raw
 * @returns {boolean}
 */
export function isDisallowedDemoQuestionText(raw) {
  const v = String(raw || "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
  if (!v) return false;
  return DISALLOWED_DEMO_QUESTION_TEXTS.includes(v);
}

/**
 * Texte question par défaut pour un type (vide hors concours).
 * @param {CreateQuestionType} type
 * @param {string} [contestPrize]
 */
export function defaultQuestionTextForType(type, contestPrize = "") {
  if (type === "CONTEST_ENTRY") return buildContestQuestion(contestPrize);
  return "";
}

/**
 * True si le texte actuel est celui auto-généré du concours (non personnalisé).
 * @param {Pick<CreateQuestion, "type"|"question"|"contestPrize"|"contestQuestionCustomized">} item
 */
export function isAutoGeneratedQuestionText(item) {
  if (item?.type !== "CONTEST_ENTRY") return false;
  if (item.contestQuestionCustomized) return false;
  const current = String(item.question ?? "").trim();
  const auto = buildContestQuestion(item.contestPrize).trim();
  return current === auto;
}

/**
 * Texte à conserver / appliquer lors d’un changement de type.
 * Ne remplace que le texte auto ; une saisie personnalisée est toujours conservée.
 * @param {CreateQuestion} item
 * @param {CreateQuestionType} nextType
 * @returns {{ question: string; contestQuestionCustomized: boolean }}
 */
export function resolveQuestionTextOnTypeChange(item, nextType) {
  const current = String(item?.question ?? "");
  const currentTrim = current.trim();
  const wasAuto = isAutoGeneratedQuestionText(item);

  if (nextType === "CONTEST_ENTRY") {
    const auto = buildContestQuestion(item?.contestPrize ?? "");
    if (!currentTrim || wasAuto) {
      return { question: auto, contestQuestionCustomized: false };
    }
    if (currentTrim === auto.trim()) {
      return { question: auto, contestQuestionCustomized: false };
    }
    return { question: current, contestQuestionCustomized: true };
  }

  if (wasAuto) {
    return {
      question: defaultQuestionTextForType(nextType),
      contestQuestionCustomized: false,
    };
  }

  return {
    question: current,
    contestQuestionCustomized: Boolean(item?.contestQuestionCustomized),
  };
}

/**
 * Applique le type avec les règles métier (concours forcé, Lead Oui/Non si vide).
 * @param {CreateQuestion} item
 * @param {CreateQuestionType} type
 * @returns {CreateQuestion}
 */
export function applyQuestionType(item, type) {
  const textPatch = resolveQuestionTextOnTypeChange(item, type);
  const leavingRating =
    String(item?.type || "").toUpperCase() === "RATING" && type !== "RATING";
  if (leavingRating) {
    const stash = item.stashedPropositionOptions;
    item = {
      ...item,
      options:
        Array.isArray(stash) && !optionsAreBlank(stash) ? [...stash] : ["", ""],
    };
  }

  if (type === "CONTEST_ENTRY") {
    const contestPrize = item.contestPrize ?? "";
    const contestWinnerCount = normalizeContestWinnerCount(
      item.contestWinnerCount,
    );
    const formState = defaultFormStateForPollKind("CONTEST_ENTRY");
    return {
      ...item,
      type,
      question: textPatch.question,
      options: [...CONTEST_DEFAULT_OPTIONS],
      leadTriggerOrder: 0,
      quizCorrectOrder: 0,
      contestPrize,
      contestWinnerCount,
      contestQuestionCustomized: textPatch.contestQuestionCustomized,
      formTemplateKey: formState.formTemplateKey,
      formDefinition: formState.formDefinition,
    };
  }
  if (type === "LEAD") {
    const nextOptions = optionsAreBlank(item.options)
      ? [...LEAD_DEFAULT_OPTIONS]
      : [...item.options];
    const formState = defaultFormStateForPollKind("LEAD");
    return {
      ...item,
      type,
      question: textPatch.question,
      options: nextOptions,
      leadTriggerOrder: 0,
      quizCorrectOrder: 0,
      contestQuestionCustomized: textPatch.contestQuestionCustomized,
      formTemplateKey: formState.formTemplateKey,
      formDefinition: formState.formDefinition,
    };
  }
  if (type === "QUIZ") {
    return {
      ...item,
      type,
      question: textPatch.question,
      leadTriggerOrder: 0,
      quizCorrectOrder: 0,
      contestQuestionCustomized: textPatch.contestQuestionCustomized,
      formTemplateKey: null,
      formDefinition: null,
    };
  }
  if (type === "RATING") {
    const scale = item.ratingScale || "1_5";
    const labels = [];
    const min = scale === "0_10" ? 0 : 1;
    const max = scale === "1_5" ? 5 : 10;
    for (let n = min; n <= max; n += 1) labels.push(String(n));
    const fromRating = String(item.type || "").toUpperCase() === "RATING";
    const stash =
      !fromRating && !optionsAreBlank(item.options) && String(item.type || "").toUpperCase() !== "CONTEST_ENTRY"
        ? [...item.options]
        : item.stashedPropositionOptions;
    return {
      ...item,
      type,
      question: textPatch.question,
      options: labels,
      ratingScale: scale,
      stashedPropositionOptions: stash,
      leadTriggerOrder: 0,
      quizCorrectOrder: 0,
      formTemplateKey: null,
      formDefinition: null,
    };
  }
  if (type === "RANKING") {
    const fromRating = String(item.type || "").toUpperCase() === "RATING";
    const source = fromRating
      ? Array.isArray(item.stashedPropositionOptions) &&
        !optionsAreBlank(item.stashedPropositionOptions)
        ? item.stashedPropositionOptions
        : ["", ""]
      : item.options;
    const options = optionsAreBlank(source) ? ["", ""] : [...source];
    return {
      ...item,
      type,
      question: textPatch.question,
      options: options.slice(0, 10),
      rankingShuffle: item.rankingShuffle !== false,
      leadTriggerOrder: 0,
      quizCorrectOrder: 0,
      formTemplateKey: null,
      formDefinition: null,
    };
  }
  if (type === "OPEN_TEXT" || type === "WORD_CLOUD") {
    return {
      ...item,
      type,
      question: textPatch.question,
      options: [],
      openTextPublic: type === "OPEN_TEXT" ? item.openTextPublic === true : false,
      leadTriggerOrder: 0,
      quizCorrectOrder: 0,
      formTemplateKey: null,
      formDefinition: null,
    };
  }
  return {
    ...item,
    type,
    question: textPatch.question,
    leadTriggerOrder: 0,
    contestQuestionCustomized: textPatch.contestQuestionCustomized,
    formTemplateKey: null,
    formDefinition: null,
  };
}

/**
 * @param {CreateQuestion} item
 * @param {string} newId
 * @returns {CreateQuestion}
 */
export function duplicateQuestion(item, newId) {
  return {
    ...item,
    id: newId,
    description: typeof item.description === "string" ? item.description : "",
    options: Array.isArray(item.options) ? [...item.options] : ["", ""],
    contestPrize: item.contestPrize ?? "",
    contestWinnerCount: normalizeContestWinnerCount(item.contestWinnerCount),
    contestQuestionCustomized: Boolean(item.contestQuestionCustomized),
    leadTriggerOrder: Number(item.leadTriggerOrder ?? 0) || 0,
    quizCorrectOrder: Number(item.quizCorrectOrder ?? 0) || 0,
    formTemplateKey:
      typeof item.formTemplateKey === "string" ? item.formTemplateKey : null,
    formDefinition: cloneFormDefinition(item.formDefinition),
  };
}

/**
 * @template T
 * @param {T[]} list
 * @param {number} fromIndex
 * @param {number} toIndex
 * @returns {T[]}
 */
export function moveItem(list, fromIndex, toIndex) {
  if (!Array.isArray(list)) return [];
  const len = list.length;
  if (
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= len ||
    toIndex >= len ||
    fromIndex === toIndex
  ) {
    return [...list];
  }
  const next = [...list];
  const [item] = next.splice(fromIndex, 1);
  next.splice(toIndex, 0, item);
  return next;
}

/**
 * @param {{
 *   eventTitle: string;
 *   questions: CreateQuestion[];
 * }} input
 * @returns {{
 *   ok: boolean;
 *   formError: string | null;
 *   fieldErrors: {
 *     eventTitle?: string;
 *     questions: Record<string, {
 *       question?: string;
 *       options?: string;
 *       contestPrize?: string;
 *       contestWinnerCount?: string;
 *       quizCorrectOrder?: string;
 *       formDefinition?: string;
 *     }>;
 *   };
 *   firstErrorQuestionId: string | null;
 * }}
 */
export function validateCreateEventForm(input) {
  /** @type {ReturnType<typeof validateCreateEventForm>["fieldErrors"]} */
  const fieldErrors = { questions: {} };
  let formError = null;
  let firstErrorQuestionId = null;

  const titre = String(input?.eventTitle ?? "").trim();
  if (!titre) {
    fieldErrors.eventTitle = "Indique un titre pour l’événement.";
    formError = fieldErrors.eventTitle;
  }

  const questions = Array.isArray(input?.questions) ? input.questions : [];

  for (let i = 0; i < questions.length; i++) {
    const x = questions[i];
    const qid = x?.id || `q-${i}`;
    /** @type {Record<string, string>} */
    const qErr = {};
    const qi = String(x?.question ?? "").trim();
    if (!qi) {
      qErr.question = "Saisis le texte de la question.";
      formError =
        formError || `Question ${i + 1} : saisis le texte de la question.`;
    } else if (qi.length > 2000) {
      qErr.question = "Le texte de la question ne peut pas dépasser 2000 caractères.";
      formError =
        formError ||
        `Question ${i + 1} : le texte de la question ne peut pas dépasser 2000 caractères.`;
    } else if (isDisallowedDemoQuestionText(qi)) {
      qErr.question =
        "Remplace ce texte de démonstration par une vraie question pour vos participants.";
      formError =
        formError ||
        `Question ${i + 1} : remplace le texte de démonstration par une vraie question.`;
    }
    const descRaw = typeof x?.description === "string" ? x.description : "";
    if (descRaw.length > 1000) {
      qErr.description = "Maximum 1000 caractères.";
      formError =
        formError ||
        `Question ${i + 1} : la description ne peut pas dépasser 1000 caractères.`;
    }
    if (isContestEntryQuestion(x?.type) && !(x?.contestPrize || "").trim()) {
      qErr.contestPrize =
        "Précisez le lot à gagner pour rendre le concours clair pour les participants.";
      formError =
        formError ||
        `Question ${i + 1} : précisez le lot à gagner pour rendre le concours clair pour les participants.`;
    }
    if (
      isContestEntryQuestion(x?.type) &&
      normalizeContestWinnerCount(x?.contestWinnerCount) < 1
    ) {
      qErr.contestWinnerCount =
        "Le nombre de gagnants doit être au minimum de 1.";
      formError =
        formError ||
        `Question ${i + 1} : le nombre de gagnants doit être au minimum de 1.`;
    }
    const rawOptions = Array.isArray(x?.options) ? x.options : [];
    const opts = rawOptions
      .map((s) => String(s ?? "").trim())
      .filter(Boolean);
    if (x?.type === "RATING") {
      /* Les valeurs sont générées depuis l’échelle. */
    } else if (x?.type === "OPEN_TEXT" || x?.type === "WORD_CLOUD") {
      /* Aucune proposition. */
    } else if (x?.type === "RANKING" && (opts.length < 2 || opts.length > 10)) {
      qErr.options = "Un classement accepte de 2 à 10 propositions.";
      formError =
        formError ||
        `Question ${i + 1} : un classement accepte de 2 à 10 propositions.`;
    } else if (opts.length < 2) {
      const slice = qi.slice(0, 40);
      qErr.options = "Au moins 2 réponses non vides.";
      formError =
        formError ||
        `Question ${i + 1} (« ${slice}${qi.length > 40 ? "…" : ""} ») : au moins 2 réponses non vides.`;
    } else if (opts.length > 32) {
      qErr.options = "Maximum 32 réponses.";
      formError = formError || `Question ${i + 1} : maximum 32 réponses.`;
    }
    if (isContestEntryQuestion(x?.type) && String(x?.contestPrize || "").trim().length > 240) {
      qErr.contestPrize = "Le lot ne peut pas dépasser 240 caractères.";
      formError =
        formError || `Question ${i + 1} : le lot ne peut pas dépasser 240 caractères.`;
    }
    if (isQuizQuestion(x?.type)) {
      const idx = Math.floor(Number(x?.quizCorrectOrder));
      const selected = Number.isFinite(idx) ? String(rawOptions[idx] ?? "").trim() : "";
      if (!selected) {
        qErr.quizCorrectOrder = "Sélectionnez la bonne réponse du quiz.";
        formError =
          formError ||
          `Question ${i + 1} : sélectionnez la bonne réponse du quiz.`;
      }
    }
    if (isLeadLikeQuestionType(x?.type)) {
      const idx = Math.floor(Number(x?.leadTriggerOrder ?? 0));
      const selected = Number.isFinite(idx) ? String(rawOptions[idx] ?? "").trim() : "";
      if (!selected) {
        qErr.options =
          qErr.options ||
          "Le déclencheur du formulaire doit correspondre à une réponse renseignée.";
        formError =
          formError ||
          `Question ${i + 1} : le déclencheur du formulaire doit correspondre à une réponse renseignée.`;
      }
    }
    if (isLeadLikeQuestionType(x?.type)) {
      const formCheck = validateQuestionFormBuilder(x);
      if (!formCheck.ok) {
        qErr.formDefinition = formCheck.error || "Formulaire invalide.";
        formError =
          formError ||
          `Question ${i + 1} : ${formCheck.error || "formulaire invalide."}`;
      }
    }
    if (Object.keys(qErr).length > 0) {
      fieldErrors.questions[qid] = qErr;
      if (!firstErrorQuestionId) firstErrorQuestionId = qid;
    }
  }

  return {
    ok: !formError,
    formError,
    fieldErrors,
    firstErrorQuestionId,
  };
}

/**
 * @param {unknown} raw
 * @returns {{
 *   eventTitle: string;
 *   eventDescription: string;
 *   questions: CreateQuestion[];
 *   visibilityIntent: CreateVisibilityIntent;
 *   structuredInfo: import("./eventDiscoverMeta.js").EventStructuredInfoForm;
 * } | null}
 */
export function parseCreateEventDraft(raw) {
  if (raw == null) return null;
  let data = raw;
  if (typeof raw === "string") {
    try {
      data = JSON.parse(raw);
    } catch {
      return null;
    }
  }
  if (!data || typeof data !== "object") return null;
  const eventTitle =
    typeof data.eventTitle === "string" ? data.eventTitle : "";
  const eventDescription =
    typeof data.eventDescription === "string" ? data.eventDescription : "";
  const visibilityIntent = normalizeCreateVisibilityIntent(
    data.visibilityIntent,
  );
  const structuredInfo = normalizeStructuredInfoForm(
    data.structuredInfo || blankEventStructuredInfo(),
  );
  const rawQuestions = Array.isArray(data.questions) ? data.questions : [];

  const questions = [];
  for (let i = 0; i < rawQuestions.length; i++) {
    const q = rawQuestions[i];
    if (!q || typeof q !== "object") continue;
    const id =
      typeof q.id === "string" && q.id.trim() ? q.id.trim() : `q-${i + 1}`;
    const typeRaw = String(q.type || "SINGLE_CHOICE").toUpperCase();
    const knownTypes = new Set(QUESTION_TYPE_META.map((t) => t.type));
    const type = knownTypes.has(typeRaw) ? typeRaw : "SINGLE_CHOICE";
    const options = Array.isArray(q.options)
      ? q.options.map((o) => String(o ?? ""))
      : type === "OPEN_TEXT" || type === "WORD_CLOUD"
        ? []
        : ["", ""];
    /** @type {CreateQuestion} */
    const base = {
      id,
      question: typeof q.question === "string" ? q.question : "",
      description: typeof q.description === "string" ? q.description : "",
      type,
      options:
        type === "OPEN_TEXT" || type === "WORD_CLOUD"
          ? []
          : options.length >= 2
            ? options
            : ["", ""],
      leadTriggerOrder: Number(q.leadTriggerOrder ?? 0) || 0,
      quizCorrectOrder: Number(q.quizCorrectOrder ?? 0) || 0,
      contestPrize: typeof q.contestPrize === "string" ? q.contestPrize : "",
      contestWinnerCount: normalizeContestWinnerCount(q.contestWinnerCount),
      contestQuestionCustomized: Boolean(q.contestQuestionCustomized),
      formTemplateKey: null,
      formDefinition: null,
      ratingScale: typeof q.ratingScale === "string" ? q.ratingScale : "1_5",
      ratingMinLabel:
        typeof q.ratingMinLabel === "string" ? q.ratingMinLabel : "",
      ratingMaxLabel:
        typeof q.ratingMaxLabel === "string" ? q.ratingMaxLabel : "",
      rankingShuffle: q.rankingShuffle !== false,
      openTextPublic: q.openTextPublic === true,
    };
    if (type === "LEAD" || type === "CONTEST_ENTRY") {
      const cloned = cloneFormDefinition(q.formDefinition);
      if (cloned) {
        base.formDefinition = cloned;
        base.formTemplateKey =
          typeof q.formTemplateKey === "string" && q.formTemplateKey.trim()
            ? q.formTemplateKey.trim()
            : cloned.templateKey || null;
      } else {
        const fresh = defaultFormStateForPollKind(
          type === "CONTEST_ENTRY" ? "CONTEST_ENTRY" : "LEAD",
        );
        base.formTemplateKey = fresh.formTemplateKey;
        base.formDefinition = fresh.formDefinition;
      }
    }
    questions.push(base);
  }
  return {
    eventTitle,
    eventDescription,
    questions,
    visibilityIntent,
    structuredInfo,
  };
}

/**
 * @param {{
 *   eventTitle: string;
 *   eventDescription: string;
 *   questions: CreateQuestion[];
 *   visibilityIntent?: CreateVisibilityIntent;
 *   structuredInfo?: import("./eventDiscoverMeta.js").EventStructuredInfoForm;
 * }} draft
 * @returns {string}
 */
export function serializeCreateEventDraft(draft) {
  return JSON.stringify({
    v: 1,
    savedAt: Date.now(),
    eventTitle: draft.eventTitle ?? "",
    eventDescription: draft.eventDescription ?? "",
    visibilityIntent: normalizeCreateVisibilityIntent(draft.visibilityIntent),
    structuredInfo: normalizeStructuredInfoForm(
      draft.structuredInfo || blankEventStructuredInfo(),
    ),
    questions: Array.isArray(draft.questions) ? draft.questions : [],
  });
}

/**
 * @param {Storage | null | undefined} storage
 * @returns {{
 *   eventTitle: string;
 *   eventDescription: string;
 *   questions: CreateQuestion[];
 *   visibilityIntent: CreateVisibilityIntent;
 *   structuredInfo: import("./eventDiscoverMeta.js").EventStructuredInfoForm;
 * } | null}
 */
export function loadCreateEventDraft(storage) {
  if (!storage || typeof storage.getItem !== "function") return null;
  try {
    const raw = storage.getItem(CREATE_EVENT_DRAFT_KEY);
    return parseCreateEventDraft(raw);
  } catch {
    return null;
  }
}

/**
 * @param {Storage | null | undefined} storage
 * @param {{
 *   eventTitle: string;
 *   eventDescription: string;
 *   questions: CreateQuestion[];
 *   visibilityIntent?: CreateVisibilityIntent;
 *   structuredInfo?: import("./eventDiscoverMeta.js").EventStructuredInfoForm;
 * }} draft
 */
export function saveCreateEventDraft(storage, draft) {
  if (!storage || typeof storage.setItem !== "function") return false;
  try {
    const payload = serializeCreateEventDraft(draft);
    storage.setItem(CREATE_EVENT_DRAFT_KEY, payload);
    return storage.getItem(CREATE_EVENT_DRAFT_KEY) === payload;
  } catch {
    /* quota / private mode */
    return false;
  }
}

/**
 * @param {Storage | null | undefined} storage
 */
export function clearCreateEventDraft(storage) {
  if (!storage || typeof storage.removeItem !== "function") return;
  try {
    storage.removeItem(CREATE_EVENT_DRAFT_KEY);
  } catch {
    /* ignore */
  }
}

/**
 * Brouillon « non vide » (sinon inutile de proposer reprise).
 * @param {{ eventTitle?: string; eventDescription?: string; questions?: CreateQuestion[] } | null} draft
 */
export function isCreateEventDraftMeaningful(draft) {
  if (!draft) return false;
  if (String(draft.eventTitle ?? "").trim()) return true;
  if (String(draft.eventDescription ?? "").trim()) return true;
  const qs = Array.isArray(draft.questions) ? draft.questions : [];
  return qs.some((q) => isCreateQuestionPrepared(q));
}

/**
 * Question de brouillon déjà commencée (hors carte vide par défaut).
 * @param {CreateQuestion | null | undefined} q
 */
export function isCreateQuestionPrepared(q) {
  if (!q) return false;
  if (String(q.question ?? "").trim()) return true;
  if ((q.options || []).some((o) => String(o ?? "").trim())) return true;
  if (q.type && q.type !== "SINGLE_CHOICE") return true;
  if (String(q.contestPrize ?? "").trim()) return true;
  if (String(q.description ?? "").trim()) return true;
  return false;
}

/**
 * Questions d’un brouillon à rattacher à l’événement créé.
 * Les cartes vides héritées de l’ancien formulaire sont ignorées.
 * @param {CreateQuestion[] | null | undefined} questions
 * @returns {CreateQuestion[]}
 */
export function listPreparedCreateQuestions(questions) {
  const list = Array.isArray(questions) ? questions : [];
  return list.filter((q) => isCreateQuestionPrepared(q));
}

/**
 * Compteurs résumé (Quiz séparé du choix unique).
 * @param {CreateQuestion[]} questions
 */
export function summarizeQuestionTypes(questions) {
  const list = Array.isArray(questions) ? questions : [];
  let single = 0;
  let multiple = 0;
  let lead = 0;
  let contest = 0;
  let quiz = 0;
  for (const q of list) {
    switch (q?.type) {
      case "MULTIPLE_CHOICE":
        multiple += 1;
        break;
      case "LEAD":
        lead += 1;
        break;
      case "CONTEST_ENTRY":
        contest += 1;
        break;
      case "QUIZ":
        quiz += 1;
        break;
      default:
        single += 1;
    }
  }
  return {
    totalQuestions: list.length,
    totalOptions: list.reduce(
      (sum, q) => sum + (Array.isArray(q?.options) ? q.options.length : 0),
      0,
    ),
    single,
    multiple,
    lead,
    contest,
    quiz,
  };
}

/**
 * Checklist discrète de préparation (non bloquante).
 * @param {{
 *   eventTitle?: unknown;
 *   questions?: CreateQuestion[] | null;
 *   visibilityIntent?: unknown;
 *   publicConfirmed?: unknown;
 * }} args
 * @returns {Array<{ id: string; label: string; done: boolean; optional?: boolean }>}
 */
export function buildCreateEventPrepChecklist(args = {}) {
  const titleDone = String(args?.eventTitle ?? "").trim().length > 0;
  const intent = normalizeCreateVisibilityIntent(args?.visibilityIntent);
  const visibilityDone =
    intent === "private" || args?.publicConfirmed === true;

  return [
    {
      id: "title",
      label: "Titre de l’événement",
      done: titleDone,
    },
    {
      id: "visibility",
      label:
        intent === "public"
          ? "Visibilité public confirmée"
          : "Visibilité choisie (privé)",
      done: visibilityDone,
    },
    {
      id: "after",
      label:
        "Après création : préparez les questions, puis répétez en MODE TEST",
      done: false,
      optional: true,
    },
  ];
}
