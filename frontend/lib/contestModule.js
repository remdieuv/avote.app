/**
 * V1J.A — helpers UI du module Concours.
 */

import { defaultFormStateForPollKind } from "./forms/formBuilder.js";

export const CONTEST_MODULE_TYPE = "CONTEST_MODULE";

export const CONTEST_QUESTION_MODES = Object.freeze([
  { id: "NONE", label: "Sans question", helpKey: "questionNone" },
  { id: "WITH_QUESTIONS", label: "Avec questions", helpKey: "questionWith" },
]);

export const CONTEST_SELECTION_MODES = Object.freeze([
  { id: "FULL_DRAW", label: "Tirage intégral", helpKey: "selectionFullDraw" },
  { id: "MIN_SCORE", label: "Tirage selon un score minimum", helpKey: "selectionMinScore" },
  { id: "RANKING", label: "Classement", helpKey: "selectionRanking" },
]);

export const CONTEST_RULES_DISCLAIMER =
  "Ce modèle est une aide à la rédaction. Il n’est pas un règlement juridiquement certifié. L’organisateur reste responsable du texte publié.";

export function contestStatusLabel(contest) {
  const status = String(contest?.status || "DRAFT").toUpperCase();
  if (status === "READY") return "Prêt";
  return "Brouillon";
}

export function emptyContestDraft() {
  const form = defaultFormStateForPollKind("CONTEST_ENTRY");
  return {
    title: "",
    description: "",
    status: "DRAFT",
    questionMode: "NONE",
    selectionMode: "FULL_DRAW",
    minScore: "",
    participationMode: "SINGLE",
    maxParticipations: 1,
    identityMode: "NOMINATIVE",
    collectContacts: true,
    scheduleMode: "MANUAL",
    scheduledOpenAt: "",
    scheduledCloseAt: "",
    eligibilityText: "",
    eligibilityMinAge: "",
    onePrizePerWinner: true,
    formTemplateKey: form.formTemplateKey,
    formDefinition: form.formDefinition,
    rulesSource: "GENERATED",
    rulesText: "",
    retentionDays: 90,
    prizes: [],
    questions: [],
    locked: false,
  };
}

export function emptyPrizeDraft() {
  return {
    name: "",
    quantity: 1,
    description: "",
    imageUrl: "",
    valueEuros: "",
    attributionOrder: 0,
    substituteCount: 0,
  };
}

export function emptyQuestionDraft() {
  return {
    question: "",
    description: "",
    points: 1,
    options: [
      { id: "opt_1", label: "", isCorrect: false },
      { id: "opt_2", label: "", isCorrect: false },
    ],
  };
}

export function nextPrizeAttributionOrder(prizes) {
  const list = Array.isArray(prizes) ? prizes : [];
  let max = 0;
  for (const prize of list) {
    const order = Number(prize?.attributionOrder);
    if (Number.isFinite(order) && order > max) max = order;
  }
  return max + 1;
}

export function contestMaxScore(questions) {
  const list = Array.isArray(questions) ? questions : [];
  return list.reduce((sum, question) => {
    const points = Number(question?.points);
    return sum + (Number.isFinite(points) && points > 0 ? points : 1);
  }, 0);
}

export function contestMinScoreChoices(questions) {
  const list = Array.isArray(questions) ? questions : [];
  const max = contestMaxScore(list);
  const unit =
    list.length > 0 &&
    list.every((question) => {
      const points = Number(question?.points);
      return !Number.isFinite(points) || points === 1;
    });
  const choices = [];
  for (let score = 1; score <= max; score += 1) {
    const percent = max > 0 ? Math.round((score / max) * 100) : 0;
    choices.push({
      score,
      label: unit
        ? `Au moins ${score} bonne${score > 1 ? "s" : ""} réponse${score > 1 ? "s" : ""} sur ${list.length} (${percent} %)`
        : `Au moins ${score} point${score > 1 ? "s" : ""} sur ${max} (${percent} %)`,
    });
  }
  return choices;
}

export const CONTEST_BULK_QUESTIONS_HELP =
  "Une question par bloc, séparée par une ligne vide. Première ligne : l’intitulé. Lignes suivantes : les propositions. Une bonne réponse commence par *.";

export function summarizeContestPrizes(prizes) {
  const list = Array.isArray(prizes) ? prizes : [];
  let prizeCount = 0;
  let complete = list.length > 0;
  let total = 0;
  for (const prize of list) {
    const quantity = Math.max(0, Number(prize?.quantity) || 0);
    prizeCount += quantity;
    const raw =
      prize?.valueEuros != null && prize.valueEuros !== ""
        ? Number(String(prize.valueEuros).replace(",", "."))
        : prize?.valueCents != null
          ? Number(prize.valueCents) / 100
          : null;
    if (raw == null || !Number.isFinite(raw) || raw < 0) complete = false;
    else total += raw * quantity;
  }
  return {
    prizeCount,
    prizeLotCount: list.length,
    totalValueEuros: complete ? total : null,
    totalValueComplete: complete,
  };
}

export function contestConfigPayload(config) {
  const prizes = (Array.isArray(config?.prizes) ? config.prizes : []).map(
    (prize, index) => ({
      name: String(prize?.name || "").trim(),
      quantity: Number(prize?.quantity) || 1,
      description: String(prize?.description || "").trim(),
      imageUrl: String(prize?.imageUrl || "").trim(),
      valueEuros:
        prize?.valueEuros != null && String(prize.valueEuros).trim() !== ""
          ? String(prize.valueEuros).trim()
          : prize?.valueCents != null
            ? String(Number(prize.valueCents) / 100)
            : "",
      attributionOrder: Number.isFinite(Number(prize?.attributionOrder))
        ? Number(prize.attributionOrder)
        : index,
      substituteCount: Number(prize?.substituteCount) || 0,
    }),
  );
  return {
    title: String(config?.title || "").trim(),
    description: String(config?.description || "").trim(),
    questionMode: config?.questionMode || "NONE",
    selectionMode:
      config?.questionMode === "WITH_QUESTIONS"
        ? config?.selectionMode || "FULL_DRAW"
        : "FULL_DRAW",
    minScore:
      config?.selectionMode === "MIN_SCORE" && config?.minScore !== ""
        ? Number(config.minScore)
        : null,
    participationMode: config?.participationMode || "SINGLE",
    maxParticipations:
      config?.participationMode === "MULTIPLE"
        ? Number(config?.maxParticipations) || 2
        : 1,
    identityMode: config?.identityMode || "NOMINATIVE",
    collectContacts:
      config?.identityMode === "NOMINATIVE" ? true : Boolean(config?.collectContacts),
    scheduleMode: config?.scheduleMode || "MANUAL",
    scheduledOpenAt: config?.scheduledOpenAt || null,
    scheduledCloseAt: config?.scheduledCloseAt || null,
    eligibilityText: String(config?.eligibilityText || "").trim(),
    eligibilityMinAge:
      config?.eligibilityMinAge === "" || config?.eligibilityMinAge == null
        ? null
        : Number(config.eligibilityMinAge),
    onePrizePerWinner: config?.onePrizePerWinner !== false,
    formTemplateKey: config?.formTemplateKey || "contest",
    formDefinition: config?.formDefinition || null,
    rulesSource: config?.rulesSource || "GENERATED",
    rulesText: String(config?.rulesText || "").trim(),
    retentionDays: Number(config?.retentionDays) || 90,
    prizes,
  };
}

export function snapshotContestConfig(config) {
  return JSON.stringify(contestConfigPayload(config));
}

export function isContestConfigDirty(baseline, current) {
  return String(baseline || "") !== snapshotContestConfig(current);
}

export function contestMatchesSearch(contest, query) {
  const q = String(query || "")
    .trim()
    .toLowerCase();
  if (!q) return true;
  const hay = `${contest?.title || ""} ${contest?.description || ""}`.toLowerCase();
  return hay.includes(q);
}

export function prizeDraftFromServer(prize, index) {
  return {
    id: prize?.id,
    name: prize?.name || "",
    quantity: Number(prize?.quantity) || 1,
    description: prize?.description || "",
    imageUrl: prize?.imageUrl || "",
    valueEuros:
      prize?.valueCents == null ? "" : String(Number(prize.valueCents) / 100),
    attributionOrder:
      prize?.attributionOrder == null ? index : Number(prize.attributionOrder),
    substituteCount: Number(prize?.substituteCount) || 0,
  };
}
