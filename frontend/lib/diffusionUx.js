/**
 * LOT-2 — Diffusion Screen / Overlay : décisions UX pures (pas de moteur live concurrent).
 * États logiques : `resolveLiveUxState` (socle). Présentation Screen ≠ labels Participant.
 */

import {
  CONTEST_AWAITING_DRAW_LABEL,
  isContestEntryPoll,
  isLeadCrmPoll,
} from "./leadContestLiveFlow.js";
import {
  isLastQuestionProgress,
  isWaitingBetweenQuestions,
  isWaitingLastQuestionReady,
  resolveLiveUxState,
} from "./liveStateUx.js";

/** WAITING Screen — avant la première question. */
export const SCREEN_WAITING_LABEL_START = "ÇA VA BIENTÔT COMMENCER";

/** WAITING Screen — entre deux questions (PRÉPARÉ après Suivante, pas la dernière). */
export const SCREEN_WAITING_LABEL_BETWEEN = "PROCHAINE QUESTION BIENTÔT";

/**
 * WAITING Screen — dernière question préparée (N/N après Q jouée).
 * Jamais « PROCHAINE… » ni l’accueil « ÇA VA BIENTÔT COMMENCER ».
 */
export const SCREEN_WAITING_LABEL_LAST = "DERNIÈRE QUESTION BIENTÔT";

/** CLOSED Screen — vote fermé, suite encore possible. */
export const SCREEN_CLOSED_LABEL = "VOTE TERMINÉ";

/**
 * CLOSED Screen — dernière question fermée, événement encore actif
 * (≠ FINISHED ; l’organisateur doit Terminer / Afficher / Suivante).
 */
export const SCREEN_CLOSED_AWAITING_ORGANIZER_LABEL =
  "VOTE TERMINÉ — EN ATTENTE DE L'ORGANISATEUR";

/**
 * Libellé WAITING grand écran — 3 états :
 * START (avant Q1) · BETWEEN (intermédiaire) · LAST (N/N prête).
 * Jamais « PROCHAINE… » sur la dernière ; jamais START si N/N après jeu.
 * @param {Parameters<typeof isWaitingBetweenQuestions>[0]} [input]
 */
export function getScreenWaitingDiffusionLabel(input = {}) {
  if (isWaitingBetweenQuestions(input)) return SCREEN_WAITING_LABEL_BETWEEN;
  if (isWaitingLastQuestionReady(input)) return SCREEN_WAITING_LABEL_LAST;
  return SCREEN_WAITING_LABEL_START;
}

/**
 * Libellé CLOSED grand écran.
 * Dernière Q fermée + event actif → attente organisateur (pas « prochaine », pas FINISHED).
 * @param {{
 *   pollsProgress?: { current?: number; total?: number } | null;
 *   questionProgress?: { current?: number; total?: number } | null;
 *   eventFinished?: boolean;
 * }} [input]
 */
export function getScreenClosedDiffusionLabel(input = {}) {
  if (input.eventFinished === true) return SCREEN_CLOSED_LABEL;
  const progress = input.questionProgress ?? input.pollsProgress ?? null;
  if (isLastQuestionProgress(progress)) {
    return SCREEN_CLOSED_AWAITING_ORGANIZER_LABEL;
  }
  return SCREEN_CLOSED_LABEL;
}

/**
 * Libellés grand écran (salle / TV / vidéoprojecteur) — très courts, lisibles à distance.
 * Ne pas réutiliser aveuglément les textes Participant (`getLiveStateLabel`).
 *
 * @param {string | null | undefined} uxState — sortie resolveLiveUxState
 * @param {Parameters<typeof isWaitingBetweenQuestions>[0] & {
 *   questionProgress?: { current?: number; total?: number } | null;
 *   eventFinished?: boolean;
 * }} [waitingCtx]
 * @returns {string}
 */
export function getScreenDiffusionLabel(uxState, waitingCtx = {}) {
  const k = String(uxState ?? "").toUpperCase();
  switch (k) {
    case "WAITING":
      return getScreenWaitingDiffusionLabel(waitingCtx);
    case "VOTING":
      return "VOTE OUVERT";
    case "CLOSED":
      return getScreenClosedDiffusionLabel(waitingCtx);
    case "RESULTS":
      return "RÉSULTATS";
    case "PAUSED":
      return "PAUSE";
    case "FINISHED":
      return "MERCI POUR VOTRE PARTICIPATION !";
    default:
      return SCREEN_WAITING_LABEL_START;
  }
}

/** CTA QR WAITING (rejoindre la Salle). */
export const SCREEN_QR_CTA_JOIN = "SCANNER POUR REJOINDRE";

/** CTA QR VOTING (retardataires). */
export const SCREEN_QR_CTA_VOTE = "Scannez pour voter";

/** Sous-titre clôture Screen A/B (FINISHED). */
export const SCREEN_FINISHED_SUBTITLE =
  "L’événement est maintenant terminé.";

/**
 * FINISHED écrase WAITING / absence de poll / forçage B (sauf chargement / erreur).
 * @param {{
 *   liveScene?: string | null;
 *   uxState?: string | null;
 * }} [input]
 */
export function shouldRenderScreenFinished(input = {}) {
  const live = String(input.liveScene ?? "")
    .trim()
    .toLowerCase();
  const ux = String(input.uxState ?? "")
    .trim()
    .toUpperCase();
  return live === "finished" || ux === "FINISHED";
}

/**
 * Progression Question x/y depuis l’ordre réel des polls.
 * Préférer `pollsProgress` (GET /events/slug) ; fallback sur `poll.order` + total connu.
 *
 * @param {{
 *   pollsProgress?: { current?: number; total?: number } | null;
 *   pollOrder?: number | null;
 *   pollsTotal?: number | null;
 * }} input
 * @returns {{ current: number; total: number } | null}
 */
export function resolveScreenQuestionProgress(input) {
  const pp = input?.pollsProgress;
  const curPp = Number(pp?.current);
  const totPp = Number(pp?.total);
  if (
    Number.isFinite(curPp) &&
    Number.isFinite(totPp) &&
    curPp >= 1 &&
    totPp >= 1
  ) {
    return { current: Math.floor(curPp), total: Math.floor(totPp) };
  }

  const order = input?.pollOrder;
  const total = Number(input?.pollsTotal);
  if (typeof order === "number" && Number.isFinite(order) && order >= 0) {
    const current = Math.floor(order) + 1;
    if (Number.isFinite(total) && total >= current) {
      return { current, total: Math.floor(total) };
    }
    return { current, total: current };
  }
  return null;
}

/**
 * Libellé progression grand écran.
 * @param {{ current: number; total: number } | null | undefined} progress
 * @param {"voting" | "closed" | "results"} phase
 * @returns {string | null}
 */
export function formatScreenQuestionProgressLabel(progress, phase = "voting") {
  if (!progress || !(progress.current >= 1) || !(progress.total >= 1)) {
    return null;
  }
  const base = `QUESTION ${progress.current}/${progress.total}`;
  if (phase === "results") return `RÉSULTATS — ${base}`;
  return base;
}

/**
 * Compteur « votes reçus » pour le Screen pendant VOTING.
 * Priorité : `poll.votersCount` = participants distincts (voterSessionId).
 * Fallback : somme des options (approx. OK en SINGLE_CHOICE uniquement).
 *
 * Règle métier : même en MULTIPLE_CHOICE, afficher le nombre de participants
 * ayant voté — pas le total des sélections d’options.
 *
 * @param {{
 *   options?: Array<{ votes?: unknown; voteCount?: unknown }> | null;
 *   type?: string | null;
 *   votersCount?: unknown;
 * } | null | undefined} poll
 * @returns {{ count: number; isMultipleChoice: boolean; label: string; source: "votersCount" | "optionsSum" }}
 */
export function countScreenVotesReceived(poll) {
  const isMultipleChoice =
    String(poll?.type || "").toUpperCase() === "MULTIPLE_CHOICE";
  const fromVoters = Number(poll?.votersCount);
  if (Number.isFinite(fromVoters) && fromVoters >= 0) {
    const n = Math.max(0, Math.floor(fromVoters));
    const label = n === 1 ? "1 vote reçu" : `${n} votes reçus`;
    return { count: n, isMultipleChoice, label, source: "votersCount" };
  }
  const opts = Array.isArray(poll?.options) ? poll.options : [];
  const count = opts.reduce(
    (sum, o) => sum + (Number(o?.voteCount ?? o?.votes ?? 0) || 0),
    0,
  );
  const n = Math.max(0, Math.floor(count));
  const label = n === 1 ? "1 vote reçu" : `${n} votes reçus`;
  return { count: n, isMultipleChoice, label, source: "optionsSum" };
}

/**
 * Lettre d’option A, B, C… depuis l’index (ordre déjà trié).
 * @param {number} index
 * @returns {string}
 */
export function screenOptionLetter(index) {
  const i = Math.max(0, Math.floor(Number(index) || 0));
  if (i < 26) return String.fromCharCode(65 + i);
  return String(i + 1);
}

/**
 * Ligne option grand écran : « B — Paris ».
 * @param {string} letter
 * @param {string} label
 */
export function formatScreenOptionLine(letter, label) {
  const L = String(letter || "").trim() || "?";
  const text = String(label || "").trim() || "Option";
  return `${L} — ${text}`;
}

/**
 * Quiz révélé sur Screen pendant CLOSED (pas RESULTS) : highlight bonne réponse.
 * @param {{ type?: string | null; quizRevealed?: unknown } | null | undefined} poll
 */
export function isScreenQuizAnswerRevealed(poll) {
  return (
    String(poll?.type || "").toUpperCase() === "QUIZ" &&
    Boolean(poll?.quizRevealed)
  );
}

/**
 * Décompte auto-reveal (« Résultats dans N… ») sur Screen A / B sync.
 * Prioritaire sur ds=WAITING après Fermer (display WAITING + autoRevealShowResultsAt).
 * B indépendant : ne pas forcer — garder Attente / Question / Noir / Résultats choisis.
 *
 * Si poll CLOSED dispo : préférer ScreenQuestion (Q+R + bandeau VOTE TERMINÉ +
 * décompte en footer) — pas la scène countdown seule (C1).
 *
 * @param {{
 *   pendingAutoReveal?: boolean;
 *   displayState?: string | null;
 *   screenId?: string | null;
 *   independent?: boolean;
 *   uxState?: string | null;
 *   hasPoll?: boolean;
 * }} [input]
 */
export function shouldRenderScreenAutoRevealWait(input = {}) {
  if (input.pendingAutoReveal !== true) return false;
  const ds = String(input.displayState ?? "")
    .trim()
    .toLowerCase();
  if (ds === "black" || ds === "results") return false;
  const sid = String(input.screenId ?? "")
    .trim()
    .toLowerCase();
  if (sid === "b" && input.independent === true) return false;
  /** C1 — garder question + réponses sur CLOSED plutôt que la scène countdown. */
  if (
    input.hasPoll === true &&
    String(input.uxState ?? "")
      .trim()
      .toUpperCase() === "CLOSED"
  ) {
    return false;
  }
  return true;
}

/**
 * G13 — axes projection après fermeture de vote (fin chrono OU « Fermer le vote »).
 * Les deux chemins backend doivent produire exactement cet état Screen CLOSED.
 * Un `screenDisplayState=RESULTS` collant est effacé (BLACK préservé côté serveur).
 * @param {Partial<{
 *   liveScene: string;
 *   displayState: string;
 *   voteState: string;
 *   pollStatus: string;
 *   hasActivePoll: boolean;
 *   screenDisplayState: string | null;
 * }>} [overrides]
 */
export function projectionAxesAfterVoteClose(overrides = {}) {
  return {
    liveScene: "waiting",
    displayState: "waiting",
    voteState: "closed",
    pollStatus: "CLOSED",
    hasActivePoll: true,
    screenDisplayState: null,
    ...overrides,
  };
}

/**
 * Règle `voteOuvert` Screen (alignée ScreenProjection) — QR « Scannez pour voter » si true.
 * @param {{ displayState?: string | null; eventVoteState?: string | null }} input
 */
export function isScreenProjectionVoteOpen(input = {}) {
  return (
    String(input.displayState ?? "").toLowerCase() === "question" &&
    String(input.eventVoteState ?? "").toLowerCase() === "open"
  );
}

/**
 * Surface Screen attendue après fermeture : `closed` (pas WAITING / VOTING).
 * @param {Parameters<typeof projectionAxesAfterVoteClose>[0]} [axes]
 * @returns {"closed" | "waiting" | "voting" | string}
 */
export function resolveScreenSurfaceAfterVoteClose(axes) {
  const a = projectionAxesAfterVoteClose(axes);
  const ux = resolveLiveUxState(a);
  const voteOpen = isScreenProjectionVoteOpen({
    displayState: a.displayState,
    eventVoteState: a.voteState,
  });
  if (ux === "CLOSED" && !voteOpen && a.hasActivePoll) return "closed";
  if (ux === "WAITING") return "waiting";
  if (ux === "VOTING" || voteOpen) return "voting";
  return String(ux).toLowerCase();
}

/**
 * Footer Screen CLOSED : après reveal Quiz → scores ; sinon résultats.
 * Lead / Concours : libellés dédiés (pas « résultats arrivent »).
 * @param {{
 *   quizAnswerRevealed?: boolean;
 *   pollType?: string | null;
 *   leadEnabled?: boolean | null;
 * }} [input]
 * @returns {string | null}
 */
export function getScreenClosedAwaitingResultsLabel(input = {}) {
  if (
    isContestEntryPoll({
      pollType: input.pollType,
    })
  ) {
    return CONTEST_AWAITING_DRAW_LABEL;
  }
  if (
    isLeadCrmPoll({
      pollType: input.pollType,
      leadEnabled: input.leadEnabled,
    })
  ) {
    return null;
  }
  if (input.quizAnswerRevealed === true) {
    return "Les scores arrivent bientôt";
  }
  return "Les résultats arrivent bientôt";
}

/**
 * CLOSED Screen : afficher compteur + texte d’attente (les deux).
 * @param {{ voteOuvert?: boolean }} input
 */
export function shouldShowScreenClosedVoteCount(input = {}) {
  return input.voteOuvert !== true;
}

/**
 * Options triées pour affichage Screen (ordre métier).
 * @param {Array<Record<string, unknown>> | null | undefined} options
 * @returns {Array<Record<string, unknown>>}
 */
export function sortScreenOptions(options) {
  const opts = Array.isArray(options) ? [...options] : [];
  opts.sort(
    (a, b) => (Number(a?.order) || 0) - (Number(b?.order) || 0),
  );
  return opts;
}

/**
 * QR coin /screen : uniquement si l’événement est accessible et l’état le justifie.
 * Anti-pattern P8 : jamais de QR si introuvable / erreur / chargement / fin / noir.
 *
 * WAITING → QR héros dans la scène (pas de coin).
 * VOTING → QR secondaire dans ScreenQuestion (pas de coin).
 * CLOSED / RESULTS / FINISHED → pas de QR coin (focus contenu).
 *
 * @param {{
 *   loading?: boolean;
 *   error?: string | null;
 *   eventInvalid?: boolean;
 *   liveScene?: string | null;
 *   displayState?: string | null;
 *   surface?: "question" | "results" | "other" | string | null;
 *   projectionMode?: string | null;
 *   uxState?: string | null;
 * }} input
 * @returns {boolean}
 */
export function shouldShowScreenCornerQr(input) {
  const loading = input?.loading === true;
  const eventInvalid = input?.eventInvalid === true;
  const error =
    typeof input?.error === "string" && input.error.trim().length > 0;
  if (loading || eventInvalid || error) return false;

  const live = String(input?.liveScene ?? "").toLowerCase();
  const ds = String(input?.displayState ?? "").toLowerCase();
  const ux = String(input?.uxState ?? "").toUpperCase();
  if (live === "finished" || live === "paused" || ds === "black") return false;
  if (ux === "FINISHED" || ux === "PAUSED" || ux === "CLOSED" || ux === "RESULTS") {
    return false;
  }

  const surface = String(input?.surface ?? "other").toLowerCase();
  if (surface === "question" || surface === "results") return false;

  const pm = String(input?.projectionMode ?? "standard")
    .trim()
    .toLowerCase();
  if (pm === "results_focus") return false;

  // WAITING / idle : QR héros dans la scène, pas le coin.
  if (ds === "waiting" || ux === "WAITING" || live === "waiting") return false;

  return false;
}

/**
 * Overlay OBS : panneau verre (glass) interdit pour ces cas — fond transparent obligatoire.
 *
 * @param {{
 *   loading?: boolean;
 *   error?: string | null;
 *   eventInvalid?: boolean;
 *   noPollIdle?: boolean;
 *   effectivePanel?: string | null;
 *   displayState?: string | null;
 * }} input
 * @returns {boolean}
 */
export function overlayMustStayTransparent(input) {
  if (input?.loading === true) return true;
  if (input?.eventInvalid === true) return true;
  if (typeof input?.error === "string" && input.error.trim()) return true;
  if (input?.noPollIdle === true) return true;
  const panel = String(input?.effectivePanel ?? "").toLowerCase();
  if (panel === "empty") return true;
  const ds = String(input?.displayState ?? "").toLowerCase();
  if (ds === "black") return true;
  return false;
}

/** Micro-distinction régie (Screen ≠ Overlay). */
export const DIFFUSION_SCREEN_VS_OVERLAY_HINT =
  "Écran = salle / TV · Overlay = fond transparent OBS";

/** Guide OBS 3 gestes (micro-copy, pas un tutoriel). */
export const OBS_GUIDE_STEPS = [
  "Copier l’URL Overlay (preset Stream compact)",
  "Ajouter une Source Navigateur dans OBS",
  "Coller l’URL et vérifier la transparence (pas de rectangle blanc)",
];

/**
 * SCREEN.1.2.A — Compteur affiché sur Screen pendant le vote ou le vote fermé.
 * Contributions : jamais de chiffre pour une collecte privée ; pour une collecte
 * publique ou un nuage, seul le nombre déjà publié (approuvé) arrive au Screen.
 *
 * @param {Record<string, unknown> | null | undefined} poll
 * @returns {string}
 */
export function getScreenParticipationCountLabel(poll) {
  const type = String(poll?.type || "").toUpperCase();
  if (type === "OPEN_TEXT" && poll?.openTextPublic !== true) {
    return "Contributions privées";
  }
  if (type === "OPEN_TEXT" || type === "WORD_CLOUD") {
    const published = Math.max(0, Math.floor(Number(poll?.votersCount)) || 0);
    if (published <= 0) {
      return type === "OPEN_TEXT"
        ? "Contributions en cours"
        : "Propositions en cours";
    }
    if (type === "OPEN_TEXT") {
      return published === 1
        ? "1 contribution publiée"
        : `${published} contributions publiées`;
    }
    return published === 1 ? "1 proposition publiée" : `${published} propositions publiées`;
  }
  return countScreenVotesReceived(poll).label;
}

/**
 * SCREEN.1.2.A — Texte « résultats à venir » après fermeture du vote.
 * Une collecte privée n’aura pas de résultats publics : message dédié.
 *
 * @param {{ quizAnswerRevealed?: boolean; pollType?: string | null; leadEnabled?: boolean | null; openTextPublic?: boolean | null }} input
 * @returns {string | null}
 */
export function getScreenClosedAwaitingResultsLabelForPoll(input = {}) {
  if (
    String(input.pollType || "").toUpperCase() === "OPEN_TEXT" &&
    input.openTextPublic !== true
  ) {
    return "Contributions privées — consultables uniquement par l’organisateur";
  }
  return getScreenClosedAwaitingResultsLabel(input);
}

/**
 * SCREEN.1.2.A — Contenu public d’une question Texte libre pour Screen et OBS.
 * Défense en profondeur : aucun texte si la collecte est privée.
 *
 * @param {Record<string, unknown> | null | undefined} poll
 * @returns {{ isPrivate: boolean; count: number; items: Array<{ id: string; text: string }>; featuredText: string | null }}
 */
export function getPublicOpenTextView(poll) {
  const results = poll?.openTextResults;
  const isPrivate =
    poll?.openTextPublic !== true || !results || results.publicEnabled === false;
  if (isPrivate) {
    return { isPrivate: true, count: 0, items: [], featuredText: null };
  }
  const items = (Array.isArray(results.items) ? results.items : [])
    .map((item) => ({
      id: String(item?.id || item?.text || ""),
      text: String(item?.text || "").trim(),
    }))
    .filter((item) => item.text);
  const featuredText =
    typeof results.featuredText === "string" && results.featuredText.trim()
      ? results.featuredText.trim()
      : null;
  return {
    isPrivate: false,
    count: Math.max(0, Math.floor(Number(results.contributionCount)) || 0),
    items,
    featuredText,
  };
}

/**
 * SCREEN.1.2.A — Termes publiés d’un nuage de mots, du plus cité au moins cité.
 *
 * @param {Record<string, unknown> | null | undefined} poll
 * @returns {Array<{ term: string; displayText: string; count: number }>}
 */
export function getPublicWordCloudTerms(poll) {
  const terms = Array.isArray(poll?.wordCloudResults?.terms)
    ? poll.wordCloudResults.terms
    : [];
  return terms
    .filter((term) => !term?.status || term.status === "APPROVED")
    .map((term) => ({
      term: String(term?.term || term?.displayText || ""),
      displayText: String(term?.displayText || term?.term || ""),
      count: Math.max(0, Math.floor(Number(term?.count)) || 0),
    }))
    .filter((term) => term.displayText)
    .sort((a, b) => b.count - a.count || a.term.localeCompare(b.term, "fr"));
}

/**
 * SCREEN.1.2.A — Classement par préférence prêt pour l’affichage.
 *
 * @param {Record<string, unknown> | null | undefined} poll
 * @returns {{ participantCount: number; ranking: Array<Record<string, unknown>> }}
 */
export function getPublicRankingView(poll) {
  const results = poll?.rankingResults;
  const ranking = Array.isArray(results?.ranking) ? [...results.ranking] : [];
  ranking.sort((a, b) => (Number(a?.rank) || 0) - (Number(b?.rank) || 0));
  return {
    participantCount: Math.max(0, Math.floor(Number(results?.participantCount)) || 0),
    ranking,
  };
}

function ratingValueFromLabel(label, index) {
  const n = Number(String(label ?? "").trim().replace(",", "."));
  return Number.isFinite(n) ? n : index + 1;
}

/**
 * SCREEN.1.2.A — Échelle de notation : distribution complète (y compris notes sans vote),
 * moyenne, nombre de réponses et libellés d’extrémité.
 *
 * @param {Record<string, unknown> | null | undefined} poll
 * @returns {{
 *   responseCount: number;
 *   mean: number | null;
 *   median: number | null;
 *   minLabel: string | null;
 *   maxLabel: string | null;
 *   rows: Array<{ value: number; count: number; percent: number }>;
 *   maxCount: number;
 * }}
 */
export function getPublicRatingView(poll) {
  const options = Array.isArray(poll?.options) ? [...poll.options] : [];
  options.sort((a, b) => (Number(a?.order) || 0) - (Number(b?.order) || 0));
  const results = poll?.ratingResults;
  const countByValue = new Map();
  if (Array.isArray(results?.distribution)) {
    for (const row of results.distribution) {
      countByValue.set(
        ratingValueFromLabel(row?.value, 0),
        Math.max(0, Math.floor(Number(row?.count)) || 0),
      );
    }
  } else {
    options.forEach((opt, i) => {
      countByValue.set(
        ratingValueFromLabel(opt?.label, i),
        Math.max(0, Math.floor(Number(opt?.voteCount ?? opt?.votes)) || 0),
      );
    });
  }
  const values = options.length
    ? options.map((opt, i) => ratingValueFromLabel(opt?.label, i))
    : [...countByValue.keys()].sort((a, b) => a - b);
  const responseCount = values.reduce((sum, v) => sum + (countByValue.get(v) || 0), 0);
  const rows = values.map((value) => {
    const count = countByValue.get(value) || 0;
    return {
      value,
      count,
      percent: responseCount > 0 ? Math.round((count / responseCount) * 1000) / 10 : 0,
    };
  });
  let mean = results?.mean != null && Number.isFinite(Number(results.mean))
    ? Number(results.mean)
    : null;
  if (mean == null && responseCount > 0) {
    mean =
      rows.reduce((sum, row) => sum + row.value * row.count, 0) / responseCount;
  }
  const minLabel =
    typeof poll?.ratingMinLabel === "string" && poll.ratingMinLabel.trim()
      ? poll.ratingMinLabel.trim()
      : null;
  const maxLabel =
    typeof poll?.ratingMaxLabel === "string" && poll.ratingMaxLabel.trim()
      ? poll.ratingMaxLabel.trim()
      : null;
  return {
    responseCount,
    mean: responseCount > 0 ? mean : null,
    median:
      responseCount > 0 && results?.median != null && Number.isFinite(Number(results.median))
        ? Number(results.median)
        : null,
    minLabel,
    maxLabel,
    rows,
    maxCount: rows.reduce((max, row) => Math.max(max, row.count), 0),
  };
}

/**
 * SCREEN.1.2.A — OBS : réponses triées par votes ; au-delà de `max` lignes visibles,
 * les suivantes sont regroupées dans « Autres réponses » sans perdre de votes.
 * L’ordre d’origine départage les égalités. `totalVotes` compte toutes les réponses.
 *
 * @param {Array<Record<string, unknown>> | null | undefined} options
 * @param {number} max
 * @returns {{
 *   visible: Array<Record<string, unknown>>;
 *   others: { count: number; votes: number; percent: number } | null;
 *   totalVotes: number;
 * }}
 */
export function groupOverlayResultsOptions(options, max = 8) {
  const list = Array.isArray(options) ? [...options] : [];
  const votesOf = (o) => Math.max(0, Number(o?.voteCount ?? o?.votes) || 0);
  const totalVotes = list.reduce((sum, o) => sum + votesOf(o), 0);
  const sorted = list
    .map((opt, index) => ({ opt, index }))
    .sort((a, b) => votesOf(b.opt) - votesOf(a.opt) || a.index - b.index)
    .map(({ opt }) => opt);
  const limit = Math.max(1, Math.floor(Number(max)) || 8);
  if (sorted.length <= limit) {
    return { visible: sorted, others: null, totalVotes };
  }
  const visible = sorted.slice(0, limit - 1);
  const rest = sorted.slice(limit - 1);
  const votes = rest.reduce((sum, o) => sum + votesOf(o), 0);
  return {
    visible,
    others: {
      count: rest.length,
      votes,
      percent: totalVotes > 0 ? Math.round((votes / totalVotes) * 1000) / 10 : 0,
    },
    totalVotes,
  };
}
