/**
 * GQ.3.1 — consultation des questions dans l’admin événement.
 * Helpers purs : compteurs, recherche, types, états. Aucune mutation.
 */

import { QUESTION_TYPE_META } from "./createEventForm.js";
import {
  isSelfServiceCatalogType,
  normalizeConsultationModeUi,
} from "./consultationMode.js";
import { isPollOpenForVotesClient } from "./pollDescription.js";

const HISTORICAL_TYPE_LABELS = Object.freeze({
  YES_NO: "Oui / Non",
  RATING: "Échelle de notation",
  RANKING: "Classement par préférence",
  OPEN_TEXT: "Texte libre",
  WORD_CLOUD: "Nuage de mots",
});

/**
 * @param {unknown} value
 * @returns {string}
 */
export function foldLandingQuestionSearch(value) {
  return String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

/**
 * @param {unknown} raw
 * @returns {string[]}
 */
export function normalizeLandingQuestionIds(raw) {
  if (!Array.isArray(raw)) return [];
  return raw.map((x) => String(x || "").trim()).filter(Boolean);
}

/**
 * @param {unknown} poll
 * @returns {string}
 */
export function resolveLandingQuestionTypeKey(poll) {
  const type = String(poll?.type || "")
    .trim()
    .toUpperCase();
  if (type === "CONTEST_ENTRY") return "CONTEST_ENTRY";
  if (type === "LEAD") return "LEAD";
  if (Boolean(poll?.leadEnabled) && type !== "CONTEST_ENTRY") return "LEAD";
  return type;
}

/**
 * @param {unknown} poll
 * @returns {string}
 */
export function getLandingQuestionTypeLabel(poll) {
  const key = resolveLandingQuestionTypeKey(poll);
  const meta = QUESTION_TYPE_META.find((item) => item.type === key);
  if (meta) return meta.label;
  if (HISTORICAL_TYPE_LABELS[key]) return HISTORICAL_TYPE_LABELS[key];
  if (key) return "Type historique";
  return "Type non renseigné";
}

/**
 * @param {unknown} polls
 * @returns {Array<Record<string, unknown> & { landingPosition: number }>}
 */
export function orderedLandingQuestions(polls) {
  const list = Array.isArray(polls) ? polls : [];
  return list
    .map((poll, index) => ({ poll, index }))
    .sort((a, b) => {
      const ao = Number(a.poll?.order);
      const bo = Number(b.poll?.order);
      const aOk = Number.isFinite(ao);
      const bOk = Number.isFinite(bo);
      if (aOk && bOk && ao !== bo) return ao - bo;
      return a.index - b.index;
    })
    .map((row, positionIndex) => ({
      ...(row.poll && typeof row.poll === "object" ? row.poll : {}),
      landingPosition: positionIndex + 1,
    }));
}

/**
 * @param {unknown} polls
 * @returns {{ total: number; withoutVotes: number; withVotes: number }}
 */
export function countLandingQuestions(polls) {
  const list = Array.isArray(polls) ? polls : [];
  let withoutVotes = 0;
  let withVotes = 0;
  for (const poll of list) {
    const n = Number(poll?.voteCount);
    if (!Number.isFinite(n)) continue;
    if (n > 0) withVotes += 1;
    else withoutVotes += 1;
  }
  return { total: list.length, withoutVotes, withVotes };
}

export const LANDING_QUESTION_FILTER_ALL = "ALL";

/**
 * @param {unknown} filters
 * @returns {{ type: string; status: string; votes: string }}
 */
export function normalizeLandingQuestionFilters(filters) {
  const raw = filters && typeof filters === "object" ? filters : {};
  const type = String(raw.type || LANDING_QUESTION_FILTER_ALL)
    .trim()
    .toUpperCase();
  const status = String(raw.status || LANDING_QUESTION_FILTER_ALL)
    .trim()
    .toUpperCase();
  const votes = String(raw.votes || LANDING_QUESTION_FILTER_ALL)
    .trim()
    .toUpperCase();
  return {
    type: type || LANDING_QUESTION_FILTER_ALL,
    status: status === "OPEN" || status === "CLOSED" ? status : LANDING_QUESTION_FILTER_ALL,
    votes: votes === "WITH" || votes === "WITHOUT" ? votes : LANDING_QUESTION_FILTER_ALL,
  };
}

/**
 * @param {unknown} filters
 */
export function landingQuestionFiltersAreDefault(filters) {
  const normalized = normalizeLandingQuestionFilters(filters);
  return (
    normalized.type === LANDING_QUESTION_FILTER_ALL &&
    normalized.status === LANDING_QUESTION_FILTER_ALL &&
    normalized.votes === LANDING_QUESTION_FILTER_ALL
  );
}

/**
 * @param {unknown} query
 * @param {unknown} filters
 */
export function landingQuestionsViewIsFiltered(query, filters) {
  return (
    String(query || "").trim().length > 0 ||
    !landingQuestionFiltersAreDefault(filters)
  );
}

/**
 * Même règle que les compteurs : un voteCount fini strictement positif.
 * @param {unknown} poll
 */
export function landingQuestionHasVotes(poll) {
  const n = Number(poll?.voteCount);
  return Number.isFinite(n) && n > 0;
}

/**
 * Même règle que le compteur « Sans vote » : voteCount fini et non positif.
 * @param {unknown} poll
 */
export function landingQuestionWithoutVotes(poll) {
  const n = Number(poll?.voteCount);
  return Number.isFinite(n) && n <= 0;
}

/**
 * Types officiels issus de QUESTION_TYPE_META, plus un type historique
 * seulement s’il est déjà présent dans la liste.
 * @param {unknown} polls
 * @returns {Array<{ type: string; label: string; count: number }>}
 */
export function countLandingQuestionsByType(polls) {
  const list = Array.isArray(polls) ? polls : [];
  /** @type {Map<string, number>} */
  const counts = new Map(QUESTION_TYPE_META.map((item) => [item.type, 0]));
  /** @type {string[]} */
  const extras = [];
  for (const poll of list) {
    const key = resolveLandingQuestionTypeKey(poll);
    if (!key) continue;
    if (counts.has(key)) {
      counts.set(key, (counts.get(key) || 0) + 1);
      continue;
    }
    if (!extras.includes(key)) extras.push(key);
    counts.set(key, (counts.get(key) || 0) + 1);
  }
  const official = QUESTION_TYPE_META.map((item) => ({
    type: item.type,
    label: item.label,
    count: counts.get(item.type) || 0,
  }));
  const historical = extras.map((type) => ({
    type,
    label: getLandingQuestionTypeLabel({ type }),
    count: counts.get(type) || 0,
  }));
  return [...official, ...historical];
}

/**
 * Conserve l’ordre réel et la position d’origine.
 * Les filtres se cumulent entre eux et avec la recherche.
 * @param {unknown} polls
 * @param {unknown} query
 * @param {unknown} [filters]
 * @param {unknown} [event]
 */
export function filterLandingQuestions(polls, query, filters = {}, event = {}) {
  const ordered = orderedLandingQuestions(polls);
  const needle = foldLandingQuestionSearch(query);
  const normalized = normalizeLandingQuestionFilters(filters);
  return ordered.filter((poll) => {
    if (needle) {
      const title = foldLandingQuestionSearch(poll.question || poll.title || "");
      const description = foldLandingQuestionSearch(poll.description || "");
      if (!title.includes(needle) && !description.includes(needle)) return false;
    }
    if (
      normalized.type !== LANDING_QUESTION_FILTER_ALL &&
      resolveLandingQuestionTypeKey(poll) !== normalized.type
    ) {
      return false;
    }
    if (normalized.status !== LANDING_QUESTION_FILTER_ALL) {
      const open = describeLandingQuestionState(poll, event || {}).openForVotes;
      if (normalized.status === "OPEN" && !open) return false;
      if (normalized.status === "CLOSED" && open) return false;
    }
    if (normalized.votes === "WITH" && !landingQuestionHasVotes(poll)) return false;
    if (normalized.votes === "WITHOUT" && !landingQuestionWithoutVotes(poll)) {
      return false;
    }
    return true;
  });
}

/**
 * @param {unknown} polls
 */
export function closedLandingPollsFromEventPolls(polls) {
  const list = Array.isArray(polls) ? polls : [];
  return list
    .filter((p) => String(p?.status || "").toUpperCase() === "CLOSED")
    .map((p) => ({
      id: String(p.id),
      question: typeof p.question === "string" ? p.question : "",
      title: typeof p.title === "string" ? p.title : "",
      status: String(p.status || ""),
      type: typeof p.type === "string" ? p.type : "",
      leadEnabled: Boolean(p.leadEnabled),
      landingResultHidden: Boolean(p.landingResultHidden),
    }))
    .filter((p) => p.id);
}

/**
 * @param {unknown} value
 * @returns {number | null}
 */
export function readLandingQuestionVoteCount(value) {
  const n = Number(value);
  return Number.isFinite(n) ? Math.max(0, Math.trunc(n)) : null;
}

/**
 * @param {unknown} poll
 * @returns {number | null}
 */
export function readLandingQuestionOptionCount(poll) {
  if (!Array.isArray(poll?.options)) return null;
  return poll.options.length;
}

/**
 * États d’affichage uniquement — aucun nouvel état métier.
 * CLOSED n’est jamais interprété comme une diffusion historique.
 *
 * @param {Record<string, unknown> | null | undefined} poll
 * @param {{
 *   consultationMode?: unknown;
 *   activePollId?: unknown;
 *   voteState?: unknown;
 *   isLocked?: unknown;
 *   selfServiceOpen?: unknown;
 *   selfServiceSelectedPollIds?: unknown;
 * }} [event]
 */
export function describeLandingQuestionState(poll, event = {}) {
  const status = String(poll?.status || "")
    .trim()
    .toUpperCase();
  const pollId = String(poll?.id || "").trim();
  const mode = normalizeConsultationModeUi(event.consultationMode);
  const locked = Boolean(event.isLocked);
  const selectedIds = normalizeLandingQuestionIds(
    event.selfServiceSelectedPollIds,
  );
  const selected = Boolean(pollId) && selectedIds.includes(pollId);
  const onAntenna =
    mode === "live" &&
    Boolean(pollId) &&
    String(event.activePollId || "") === pollId;
  const voteState = String(event.voteState || "")
    .trim()
    .toLowerCase();

  const liveOpen = isPollOpenForVotesClient({
    isLocked: locked,
    consultationMode: event.consultationMode,
    voteState: event.voteState,
    activePollId: event.activePollId,
    pollId,
    pollStatus: status,
    selfServiceOpen: event.selfServiceOpen,
  });
  const selfServiceOpenForVotes =
    mode === "self_service" &&
    !locked &&
    Boolean(event.selfServiceOpen) &&
    selected &&
    status === "ACTIVE" &&
    isSelfServiceCatalogType(poll?.type);
  const openForVotes =
    mode === "self_service" ? selfServiceOpenForVotes : liveOpen;

  /** @type {string[]} */
  const badges = [];
  if (mode === "live" && onAntenna) badges.push("À l’antenne");
  if (mode === "self_service" && selected) badges.push("Sélectionnée");

  let primaryLabel = "État non renseigné";
  if (!status) {
    primaryLabel = "État non renseigné";
  } else if (status === "ARCHIVED") {
    primaryLabel = "Archivée";
  } else if (openForVotes) {
    primaryLabel = "Ouverte au vote";
  } else if (mode === "live" && onAntenna) {
    primaryLabel = "À l’antenne";
    if (voteState === "closed" || status === "CLOSED") {
      badges.push("Vote fermé");
    }
  } else if (status === "CLOSED") {
    primaryLabel = "Vote fermé";
  } else if (status === "DRAFT" || status === "SCHEDULED") {
    primaryLabel = "Non ouverte au vote";
  } else if (status === "ACTIVE") {
    primaryLabel = "Non ouverte au vote";
  }

  return {
    primaryLabel,
    badges: [...new Set(badges.filter((label) => label !== primaryLabel))],
    openForVotes,
    onAntenna,
    selected,
    status,
  };
}
