/**
 * LOT-1 / LOT-7 — continuum participant (Salle permanente `/join`).
 * Pure helpers : pas de second moteur d’état — consomme resolveLiveUxState / LIVE_UX_*.
 */

import {
  LIVE_UX_LOCAL,
  LIVE_UX_STATE,
  getLiveStateLabel,
} from "./liveStateUx.js";

/** Préavis lead avant choix (F-A). */
export const PARTICIPANT_LEAD_NOTICE =
  "On te demandera ton prénom et ton téléphone après ton choix.";

/** Préavis concours avant choix (F-A). */
export const PARTICIPANT_CONTEST_NOTICE =
  "Après ton choix, on te demandera tes coordonnées pour le tirage.";

/**
 * Phase Page événement `/e` pour hiérarchie CTA.
 * @typedef {'before'|'during'|'after'} EventLandingPhase
 */

/**
 * @param {{
 *   liveState?: string | null;
 *   voteState?: string | null;
 *   displayState?: string | null;
 * }} input
 * @returns {EventLandingPhase}
 */
export function resolveEventLandingPhase(input = {}) {
  const ls = String(input.liveState ?? "").toLowerCase();
  const vs = String(input.voteState ?? "").toLowerCase();
  const ds = String(input.displayState ?? "").toLowerCase();

  if (ls === "finished") return "after";

  if (
    ls === "voting" ||
    ls === "results" ||
    ls === "paused" ||
    vs === "open" ||
    ds === "question" ||
    ds === "results" ||
    ds === "black"
  ) {
    return "during";
  }

  // CLOSED UX (vote fermé, pas encore RESULTS) = encore pendant le live
  if (vs === "closed" && (ds === "question" || ls === "closed")) {
    return "during";
  }

  return "before";
}

/**
 * Salle complète : mapper codes API existants → présentation FULL (pas d’enum Prisma).
 * @param {{
 *   isLocked?: boolean | null;
 *   limitReached?: boolean | null;
 *   errorCode?: string | null;
 * }} input
 */
export function isParticipantRoomFull(input = {}) {
  if (input.isLocked === true) return true;
  if (input.limitReached === true) return true;
  const code = String(input.errorCode ?? "").toUpperCase();
  return code === "LIMIT_REACHED" || code === "EVENT_LOCKED" || code === "FULL";
}

/**
 * Afficher l’UI FULL côté participant.
 * FINISHED n’est jamais FULL : le backend peut poser `isLocked` au « Terminer »
 * (événement réel consommé) sans que ce soit une limite de capacité.
 *
 * @param {{
 *   isLocked?: boolean | null;
 *   limitReached?: boolean | null;
 *   errorCode?: string | null;
 *   uxState?: string | null;
 * }} input
 */
export function shouldShowParticipantFullUi(input = {}) {
  const ux = String(input.uxState ?? "").toUpperCase();
  if (ux === LIVE_UX_STATE.FINISHED) return false;
  return isParticipantRoomFull(input);
}

/**
 * @param {unknown} errBodyOrMessage
 * @returns {string | null} code normalisé ou null
 */
export function extractParticipantErrorCode(errBodyOrMessage) {
  if (errBodyOrMessage == null) return null;
  if (typeof errBodyOrMessage === "string") {
    const s = errBodyOrMessage.trim().toUpperCase();
    if (
      s === "LIMIT_REACHED" ||
      s === "EVENT_LOCKED" ||
      s === "FULL" ||
      s.includes("LIMIT_REACHED")
    ) {
      if (s.includes("EVENT_LOCKED")) return "EVENT_LOCKED";
      if (s.includes("LIMIT_REACHED") || s === "FULL") return "LIMIT_REACHED";
    }
    return null;
  }
  if (typeof errBodyOrMessage === "object") {
    const err = /** @type {Record<string, unknown>} */ (errBodyOrMessage);
    const code = String(err.error ?? err.code ?? "").toUpperCase();
    if (code === "LIMIT_REACHED" || code === "EVENT_LOCKED" || code === "FULL") {
      return code === "FULL" ? "LIMIT_REACHED" : code;
    }
    if (err.limitReached === true) return "LIMIT_REACHED";
    if (err.locked === true) return "EVENT_LOCKED";
  }
  return null;
}

/**
 * Libellé FULL (P-E8).
 */
export function getParticipantFullLabel() {
  return getLiveStateLabel(LIVE_UX_LOCAL.FULL);
}

/**
 * Libellé OFFLINE (P-E9).
 */
export function getParticipantOfflineLabel() {
  return getLiveStateLabel(LIVE_UX_LOCAL.OFFLINE);
}

/**
 * Surface vote/confirmation/CLOSED/RESULTS à afficher DANS la Salle `/join`
 * (pas de navigation vers `/p`).
 *
 * @param {{
 *   uxState?: string | null;
 *   isFull?: boolean;
 *   loading?: boolean;
 * }} input
 * @returns {boolean}
 */
export function shouldEmbedPollSurfaceInRoom(input = {}) {
  if (input.loading) return false;
  if (input.isFull) return false;
  const ux = String(input.uxState ?? "").toUpperCase();
  return (
    ux === LIVE_UX_STATE.VOTING ||
    ux === LIVE_UX_STATE.CLOSED ||
    ux === LIVE_UX_STATE.RESULTS
  );
}

/**
 * Le parcours Salle standard ne doit jamais auto-naviguer vers `/p`.
 * Toujours false — gardé pour tests de non-régression explicites.
 * @returns {false}
 */
export function shouldAutoNavigateJoinToPollPath() {
  return false;
}

/**
 * En Salle (`embedded`), PollExperience réutilise le socket Join — pas de 2ᵉ `io()`.
 * Fiche archive `/p?poll=` : résultats via GET HTTP — pas de socket temps réel.
 * En standalone `/p` live, Poll ouvre sa propre connexion.
 * @param {{ embedded?: boolean; archiveLookup?: boolean }} input
 */
export function shouldPollOpenOwnSocket(input = {}) {
  if (input.embedded === true) return false;
  if (input.archiveLookup === true) return false;
  return true;
}

/**
 * Join (un seul `io`) doit aussi `join_poll` pour recevoir `poll_updated` (votes peers).
 * @param {{ activePollId?: string | null }} input
 */
export function shouldJoinSocketJoinActivePoll(input = {}) {
  return (
    typeof input.activePollId === "string" &&
    Boolean(input.activePollId.trim())
  );
}

/**
 * Poll embedded applique un snapshot `poll_updated` relayé par Join (pas de 2ᵉ socket).
 * Si `expectedPollId` est fourni, le snapshot doit correspondre (Libre-service).
 * @param {{
 *   embedded?: boolean;
 *   parentPollRevision?: number;
 *   snapshotPollId?: string | null;
 *   expectedPollId?: string | null;
 * }} input
 */
export function shouldPollApplyParentPollSnapshot(input = {}) {
  if (input.embedded !== true) return false;
  if (!(Number(input.parentPollRevision || 0) > 0)) return false;
  const expected =
    typeof input.expectedPollId === "string" && input.expectedPollId.trim()
      ? input.expectedPollId.trim()
      : null;
  if (!expected) return true;
  const snap =
    typeof input.snapshotPollId === "string" && input.snapshotPollId.trim()
      ? input.snapshotPollId.trim()
      : null;
  return Boolean(snap && snap === expected);
}

/**
 * Libre-service : n’écraser le poll embed Join avec `event_live_updated.poll`
 * que si l’id correspond à la sélection participant (pas `activePollId` Live).
 * Live animé : conserver l’application du poll antenne.
 *
 * @param {{
 *   consultationMode?: unknown;
 *   selectedSelfServicePollId?: string | null;
 *   payloadPollId?: string | null;
 * }} input
 */
export function shouldJoinApplyEventLivePollSnapshot(input = {}) {
  const mode = String(input.consultationMode || "")
    .trim()
    .toLowerCase()
    .replace(/-/g, "_");
  const isSs = mode === "self_service" || mode === "selfservice";
  if (!isSs) return true;
  const selected =
    typeof input.selectedSelfServicePollId === "string" &&
    input.selectedSelfServicePollId.trim()
      ? input.selectedSelfServicePollId.trim()
      : null;
  if (!selected) return false;
  const payloadId =
    typeof input.payloadPollId === "string" && input.payloadPollId.trim()
      ? input.payloadPollId.trim()
      : null;
  return Boolean(payloadId && payloadId === selected);
}

/**
 * Room poll à rejoindre après `event_live_updated` : en Libre-service la
 * sélection participant prime sur `activePollId`.
 *
 * @param {{
 *   consultationMode?: unknown;
 *   selectedSelfServicePollId?: string | null;
 *   activePollId?: string | null;
 * }} input
 * @returns {string | null}
 */
export function resolveJoinPollRoomAfterEventLive(input = {}) {
  const mode = String(input.consultationMode || "")
    .trim()
    .toLowerCase()
    .replace(/-/g, "_");
  const isSs = mode === "self_service" || mode === "selfservice";
  if (isSs) {
    const selected =
      typeof input.selectedSelfServicePollId === "string" &&
      input.selectedSelfServicePollId.trim()
        ? input.selectedSelfServicePollId.trim()
        : null;
    return selected;
  }
  const ap =
    typeof input.activePollId === "string" && input.activePollId.trim()
      ? input.activePollId.trim()
      : null;
  return ap;
}

/**
 * `/p` et PollExperience : n’appliquer `event_live_updated.poll` que s’il
 * correspond au poll épinglé (query `?poll=` ou sélection SS).
 * Sans épinglage (Live antenne) → appliquer.
 *
 * @param {{
 *   pinnedPollId?: string | null;
 *   payloadPollId?: string | null;
 * }} input
 */
export function shouldApplyEventLivePollToExperience(input = {}) {
  const pinned =
    typeof input.pinnedPollId === "string" && input.pinnedPollId.trim()
      ? input.pinnedPollId.trim()
      : null;
  if (!pinned) return true;
  const payloadId =
    typeof input.payloadPollId === "string" && input.payloadPollId.trim()
      ? input.payloadPollId.trim()
      : null;
  return Boolean(payloadId && payloadId === pinned);
}

/** Join applique les axes live du socket avant le round-trip `fetchMeta`. */
export function shouldJoinApplySocketLiveAxesImmediately() {
  return true;
}

/**
 * Un seul bandeau OFFLINE : celui de Join en Salle ; Poll le gère en `/p` live.
 * Fiche archive `/p?poll=` : jamais — les résultats archivés ne dépendent pas du socket.
 * @param {{ embedded?: boolean; archiveLookup?: boolean }} input
 */
export function shouldPollRenderOfflineBanner(input = {}) {
  if (input.embedded === true) return false;
  if (input.archiveLookup === true) return false;
  return true;
}

/**
 * AV-232 — cause du flash « Connexion interrompue » sur `/p?poll=` :
 * à la création du client Socket.IO, `socket.connected` est encore false et
 * l’ancien code posait `socketOnline=false` → bandeau offline jusqu’au `connect`.
 * Sur fiche archive, le GET suffit ; le bandeau ne doit jamais s’afficher.
 *
 * @param {{
 *   embedded?: boolean;
 *   archiveLookup?: boolean;
 *   socketOnline?: boolean | null;
 *   parentSocketOnline?: boolean | null;
 *   loading?: boolean;
 * }} input
 */
export function shouldShowPollOfflineBanner(input = {}) {
  if (!shouldPollRenderOfflineBanner(input)) return false;
  if (input.loading === true) return false;
  const online =
    input.embedded === true ? input.parentSocketOnline : input.socketOnline;
  return online === false;
}

/**
 * Transitions `socketOnline` Join (`null` = init, pas encore de verdict).
 * Ne force jamais `false` à la création du client — sinon flash « Connexion interrompue » au refresh.
 *
 * @param {boolean | null | undefined} prev
 * @param {'socket_created' | 'connect' | 'disconnect' | 'connect_error'} event
 * @returns {boolean | null}
 */
export function resolveJoinSocketOnlineTransition(prev, event) {
  const cur = prev === true || prev === false ? prev : null;
  switch (event) {
    case "socket_created":
      return cur;
    case "connect":
      return true;
    case "disconnect":
    case "connect_error":
      return false;
    default:
      return cur;
  }
}

/**
 * Bandeau OFFLINE `/join` : uniquement offline **connu** (`false`), jamais pendant init (`null`).
 * @param {{ socketOnline?: boolean | null; loading?: boolean }} input
 */
export function shouldShowJoinOfflineBanner(input = {}) {
  return input.socketOnline === false && !input.loading;
}

/**
 * Meta branding slug déjà portée par Join — inutile en embedded.
 * @param {{ embedded?: boolean }} input
 */
export function shouldPollFetchEventMetaBranding(input = {}) {
  return input.embedded !== true;
}

/**
 * Lot 6 — cause du flash `/join` → `/p?poll=` :
 * les axes live de l’événement (WAITING/FINISHED) étaient appliqués via le GET
 * meta slug / socket **avant** le GET du poll épinglé, ce qui rendait un état
 * intermédiaire (attente / clôture) pendant quelques dixièmes de seconde.
 *
 * Garder le spinner tant que la fiche archive n’a pas son poll.
 *
 * @param {{
 *   embedded?: boolean;
 *   archiveLookup?: boolean;
 *   hasPoll?: boolean;
 *   loading?: boolean;
 *   error?: boolean;
 *   pollFetch404?: boolean;
 * }} input
 */
export function shouldAwaitPinnedArchivePoll(input = {}) {
  if (input.embedded === true) return false;
  if (input.archiveLookup !== true) return false;
  if (input.hasPoll === true) return false;
  if (input.error === true || input.pollFetch404 === true) return false;
  return true;
}

/**
 * Lot 6 — sur fiche archive, ignorer un `event_live_updated` qui ne porte pas
 * le poll épinglé (évite abort + setLoading(false) prématuré).
 *
 * @param {{
 *   archiveLookup?: boolean;
 *   pinnedPollId?: string | null;
 *   payloadPollId?: string | null;
 * }} input
 */
export function shouldApplySocketLiveUpdateToArchiveLookup(input = {}) {
  if (input.archiveLookup !== true) return true;
  const pinned =
    typeof input.pinnedPollId === "string" && input.pinnedPollId.trim()
      ? input.pinnedPollId.trim()
      : "";
  if (!pinned) return false;
  const payloadId =
    typeof input.payloadPollId === "string" && input.payloadPollId.trim()
      ? input.payloadPollId.trim()
      : "";
  return Boolean(payloadId && payloadId === pinned);
}

/**
 * Après `loadPoll` : lever le spinner si cette génération est encore la courante.
 * Inclut les fetches `silent` — un silent qui abort le GET initial ne doit pas
 * laisser « Chargement... » bloqué jusqu’à une action régie / snapshot socket.
 * @param {{ generation?: number; currentGeneration?: number }} input
 */
export function shouldClearPollLoadingAfterFetch(input = {}) {
  return Number(input.generation) === Number(input.currentGeneration);
}

/**
 * Fiche résultats standalone `/p` : afficher les barres pour une question CLOSE
 * (historique salle, lien direct, événement terminé) — sans fuite avant RESULTS live.
 *
 * Ne change pas le modèle de comptage : pure condition d’affichage UI.
 *
 * @param {{
 *   embedded?: boolean;
 *   pollStatus?: string | null;
 *   liveScene?: string | null;
 *   displayState?: string | null;
 *   isPastPollLookup?: boolean;
 * }} input
 * @returns {boolean}
 */
export function shouldPollShowStandaloneArchiveResults(input = {}) {
  if (input.embedded === true) return false;
  const status = String(input.pollStatus ?? "").toUpperCase();
  if (status !== "CLOSED") return false;

  // Consultation explicite d’une question (?poll=id) = fiche résultat historique.
  if (input.isPastPollLookup === true) return true;

  const live = String(input.liveScene ?? "").toLowerCase();
  if (live === "finished") return true;

  const display = String(input.displayState ?? "").toLowerCase();
  if (display === "results") return true;

  return false;
}

/**
 * Session de vote ouverte — même règle que le `voteOuvert` historique de `/p` (prod).
 * Fallback `liveScene === voting` si eventVoteState absent (payload partiel / embed).
 *
 * @param {{
 *   voteState?: string | null;
 *   pollStatus?: string | null;
 *   liveScene?: string | null;
 * }} input
 * @returns {boolean}
 */
export function isParticipantVoteSessionOpen(input = {}) {
  const status = String(input.pollStatus ?? "").toUpperCase();
  if (status !== "ACTIVE") return false;
  /** Libre-service : le vote ne dépend plus de event.voteState. */
  if (input.selfServiceVotable === true) return true;
  const vs = String(input.voteState ?? "").toLowerCase().trim();
  if (vs === "open") return true;
  if (!vs && String(input.liveScene ?? "").toLowerCase() === "voting") {
    return true;
  }
  return false;
}

/**
 * Vote fermé côté participant (axes vote / statut poll) — indépendant de RESULTS.
 * @param {{
 *   voteState?: string | null;
 *   pollStatus?: string | null;
 * }} input
 * @returns {boolean}
 */
export function isParticipantVoteClosed(input = {}) {
  const vs = String(input.voteState ?? "").toLowerCase().trim();
  if (vs === "closed") return true;
  return String(input.pollStatus ?? "").toUpperCase() === "CLOSED";
}

/**
 * SoT temporelle auto-reveal : `Event.autoRevealShowResultsAt` (ISO absolu).
 * Pas de 2ᵉ timer — lecture seule côté client.
 * @param {string | null | undefined} iso
 * @param {number} [nowMs]
 * @returns {boolean}
 */
export function isAutoRevealCountdownPending(iso, nowMs = Date.now()) {
  if (typeof iso !== "string" || !iso.trim()) return false;
  const t = new Date(iso).getTime();
  if (!Number.isFinite(t)) return false;
  // Tolérance 800 ms (alignée Screen) pour éviter un flash à l’échéance.
  return t > nowMs - 800;
}

/**
 * Secondes restantes jusqu’à `autoRevealShowResultsAt` (ceil, ≥ 0).
 * @param {string | null | undefined} iso
 * @param {number} [nowMs]
 * @returns {number | null} null si pas de décompte actif
 */
export function getAutoRevealCountdownSec(iso, nowMs = Date.now()) {
  if (!isAutoRevealCountdownPending(iso, nowMs)) return null;
  const t = new Date(/** @type {string} */ (iso)).getTime();
  return Math.max(0, Math.ceil((t - nowMs) / 1000));
}

/**
 * Libellé décompte synchronisé (participant / régie / Screen).
 * @param {number} sec
 * @returns {string}
 */
export function formatAutoRevealCountdownLabel(sec) {
  const n = Math.max(0, Math.floor(Number(sec) || 0));
  return `Résultats dans ${n} seconde${n !== 1 ? "s" : ""}`;
}

/**
 * Bloc barres participant (continuité VOTING → CLOSED → RESULTS) :
 * - révélation publique RESULTS, OU
 * - fiche archive standalone `/p`, OU
 * - après mon vote : session ouverte (live) **ou** vote fermé (finaux),
 *   sauf décompte auto-reveal pending (`autoRevealShowResultsAt`) → barres masquées.
 *
 * Quiz : mêmes barres qu’un sondage ; révélation bonne réponse / verdict
 * via `shouldRevealQuizAnswerToParticipant` (RESULTS uniquement).
 *
 * @param {{
 *   hasPoll?: boolean;
 *   affichageResultatsPublic?: boolean;
 *   archiveResultsStandalone?: boolean;
 *   hasVoted?: boolean;
 *   voteState?: string | null;
 *   pollStatus?: string | null;
 *   liveScene?: string | null;
 *   pollType?: string | null;
 *   leadEnabled?: boolean | null;
 *   autoRevealShowResultsAt?: string | null;
 *   nowMs?: number;
 * }} input
 * @returns {boolean}
 */
export function shouldShowParticipantLiveResultsBlock(input = {}) {
  if (input.hasPoll !== true) return false;
  // LOT-2 — Lead CRM : jamais de barres / répartition publiques (collecte uniquement).
  // Concours : le bloc reste (lot / gagnants), sans barres classiques.
  const pollType = String(input.pollType ?? "").toUpperCase();
  if (input.leadEnabled === true && pollType !== "CONTEST_ENTRY") return false;
  if (input.affichageResultatsPublic === true) return true;
  if (input.archiveResultsStandalone === true) return true;
  // Décompte auto-reveal en cours : masquer les barres (même si déjà voté).
  if (
    isAutoRevealCountdownPending(
      input.autoRevealShowResultsAt,
      input.nowMs ?? Date.now(),
    )
  ) {
    return false;
  }
  if (input.hasVoted !== true) return false;
  if (
    isParticipantVoteSessionOpen({
      voteState: input.voteState,
      pollStatus: input.pollStatus,
      liveScene: input.liveScene,
    })
  ) {
    return true;
  }
  // Continuité manuelle (autoReveal OFF) : garder les barres quand le vote ferme.
  return isParticipantVoteClosed({
    voteState: input.voteState,
    pollStatus: input.pollStatus,
  });
}

/**
 * Titre du bloc résultats Salle / embed.
 * VOTING (session ouverte) → « Résultats en direct » ;
 * Libre-service en pause → « Résultats actuels » ;
 * CLOSED / RESULTS / archive → « Résultats finaux ».
 *
 * @param {{
 *   voteSessionOpen?: boolean;
 *   consultationPaused?: boolean;
 *   selfServiceMode?: boolean;
 * }} input
 * @returns {"Résultats en direct" | "Résultats actuels" | "Résultats finaux"}
 */
export function getParticipantResultsBlockTitle(input = {}) {
  if (input.voteSessionOpen === true) return "Résultats en direct";
  // Pause SS (votes fermés temporairement) ≠ fin d’événement.
  if (input.consultationPaused === true) return "Résultats actuels";
  return "Résultats finaux";
}

/**
 * Révélation Quiz participant : bonne réponse + verdict juste/faux.
 * Uniquement en RESULTS (pas pendant VOTING ni CLOSED).
 *
 * @param {{
 *   isQuiz?: boolean;
 *   quizRevealed?: boolean;
 *   affichageResultatsPublic?: boolean;
 * }} input
 * @returns {boolean}
 */
export function shouldRevealQuizAnswerToParticipant(input = {}) {
  return (
    input.isQuiz === true &&
    input.quizRevealed === true &&
    input.affichageResultatsPublic === true
  );
}

/**
 * Régie — action unique « Afficher les résultats » : pour un Quiz dont le vote
 * est fermé, show-results doit aussi passer `quizRevealed` (pas de 2ᵉ bouton).
 * Vote encore ouvert → projection RESULTS sans révélation (résultats en direct).
 *
 * @param {{
 *   pollType?: string | null;
 *   quizRevealed?: boolean;
 *   voteState?: string | null;
 * }} input
 * @returns {boolean}
 */
export function shouldRevealQuizWhenShowingResults(input = {}) {
  return (
    String(input.pollType ?? "").toUpperCase() === "QUIZ" &&
    input.quizRevealed !== true &&
    String(input.voteState ?? "").toLowerCase().trim() === "closed"
  );
}

/**
 * Afficher (RESULTS) puis Fermer : révéler le Quiz sans l’avoir exposé pendant
 * le vote ouvert. Ne s’applique pas au parcours Fermer → Afficher (déjà couvert
 * par `shouldRevealQuizWhenShowingResults`).
 *
 * @param {{
 *   pollType?: string | null;
 *   quizRevealed?: boolean;
 *   displayState?: string | null;
 * }} input
 * @returns {boolean}
 */
export function shouldRevealQuizWhenClosingAfterLiveResults(input = {}) {
  return (
    String(input.pollType ?? "").toUpperCase() === "QUIZ" &&
    input.quizRevealed !== true &&
    String(input.displayState ?? "").toUpperCase() === "RESULTS"
  );
}

/**
 * Contrat unique bouton manuel « Afficher les résultats » et affichage automatique
 * après délai. Auto et manuel doivent produire les mêmes effets (pas deux chemins).
 * `screenDisplayState: RESULTS` uniquement au moment Afficher/auto — les transitions
 * close / open / Suivante doivent le nettoyer (voir `resolveScreenDisplayAfterLiveTransition`).
 *
 * @param {{
 *   pollType?: string | null;
 *   quizRevealed?: boolean;
 *   voteState?: string | null;
 * }} input
 * @returns {{
 *   displayState: "RESULTS";
 *   screenDisplayState: "RESULTS";
 *   clearAutoRevealSchedule: true;
 *   revealQuiz: boolean;
 * }}
 */
export function resolveShowResultsEventPatch(input = {}) {
  return {
    displayState: "RESULTS",
    screenDisplayState: "RESULTS",
    clearAutoRevealSchedule: true,
    revealQuiz: shouldRevealQuizWhenShowingResults(input),
  };
}

/**
 * LOT-1 — nettoyage contrôlé de `screenDisplayState` (Screen ≠ Salle).
 * BLACK (projection avancée) est préservé. RESULTS collant est effacé hors Afficher.
 *
 * @param {string | null | undefined} currentScreenDisplayState
 * @param {"close" | "prepare" | "open" | "show-results"} intent
 * @returns {"RESULTS" | "BLACK" | null | undefined}
 *   `undefined` = ne pas modifier le champ
 */
export function resolveScreenDisplayAfterLiveTransition(
  currentScreenDisplayState,
  intent,
) {
  const sds = String(currentScreenDisplayState ?? "").toUpperCase();
  if (intent === "show-results") return "RESULTS";
  if (sds === "BLACK") return undefined;
  if (intent === "prepare" || intent === "open") return null;
  if (intent === "close" && sds === "RESULTS") return null;
  return undefined;
}

/**
 * LOT-1 — Suivante → PRÉPARÉ (jamais ouverture automatique du vote).
 *
 * @returns {{
 *   voteState: "CLOSED";
 *   displayState: "WAITING";
 *   liveState: "WAITING";
 *   clearAutoRevealSchedule: true;
 *   openVote: false;
 * }}
 */
export function resolveNextPollPrepareEventPatch() {
  return {
    voteState: "CLOSED",
    displayState: "WAITING",
    liveState: "WAITING",
    clearAutoRevealSchedule: true,
    openVote: false,
  };
}

/**
 * LOT-1 / LOT-2 — Fermer (manuel ou chrono) : axes Salle + clear sticky Screen RESULTS.
 * Auto-reveal skip Lead CRM / Concours.
 * Quiz déjà en RESULTS (affichés pendant vote ouvert) : garde RESULTS + révèle.
 *
 * @param {{
 *   autoReveal?: boolean;
 *   screenDisplayState?: string | null;
 *   displayState?: string | null;
 *   pollType?: string | null;
 *   leadEnabled?: boolean | null;
 *   quizRevealed?: boolean;
 * }} [input]
 */
export function resolveEventPatchAfterVoteClose(input = {}) {
  const type = String(input.pollType ?? "").toUpperCase();
  const revealQuizAfterLiveResults =
    shouldRevealQuizWhenClosingAfterLiveResults({
      pollType: type,
      quizRevealed: input.quizRevealed,
      displayState: input.displayState,
    });
  if (revealQuizAfterLiveResults) {
    return {
      voteState: "CLOSED",
      displayState: "RESULTS",
      liveState: "RESULTS",
      screenDisplayState: "RESULTS",
      schedulesAutoReveal: false,
      revealQuiz: true,
    };
  }

  const screenDisplayState = resolveScreenDisplayAfterLiveTransition(
    input.screenDisplayState,
    "close",
  );
  const leadCrm =
    input.leadEnabled === true && type !== "CONTEST_ENTRY";
  const skipAuto =
    type === "CONTEST_ENTRY" || leadCrm === true;
  /** @type {Record<string, unknown>} */
  const patch = {
    voteState: "CLOSED",
    displayState: "WAITING",
    liveState: "WAITING",
    schedulesAutoReveal: input.autoReveal === true && !skipAuto,
    revealQuiz: false,
  };
  if (screenDisplayState !== undefined) {
    patch.screenDisplayState = screenDisplayState;
  }
  return patch;
}

/**
 * Empêche un GET `/p` silencieux périmé d’effacer `quizRevealed` / `isCorrect`
 * déjà reçus via `poll_updated` (Screen applique le socket directement ; la Salle
 * peut perdre la révélation si un fetch antérieur se termine après).
 *
 * @param {Record<string, unknown> | null | undefined} prevPoll
 * @param {Record<string, unknown> | null | undefined} nextPoll
 * @returns {Record<string, unknown> | null | undefined}
 */
export function mergePollJsonPreservingQuizReveal(prevPoll, nextPoll) {
  if (!nextPoll || typeof nextPoll !== "object") return nextPoll;
  if (!prevPoll || typeof prevPoll !== "object") return nextPoll;
  if (String(prevPoll.id || "") !== String(nextPoll.id || "")) return nextPoll;
  if (prevPoll.quizRevealed !== true || nextPoll.quizRevealed === true) {
    return nextPoll;
  }

  const prevOpts = Array.isArray(prevPoll.options) ? prevPoll.options : [];
  const correctById = new Map();
  for (const opt of prevOpts) {
    if (!opt || typeof opt !== "object") continue;
    const id = String(/** @type {{ id?: unknown }} */ (opt).id || "");
    if (!id) continue;
    if (/** @type {{ isCorrect?: unknown }} */ (opt).isCorrect === true) {
      correctById.set(id, true);
    }
  }

  const nextOpts = Array.isArray(nextPoll.options) ? nextPoll.options : [];
  const options = nextOpts.map((opt) => {
    if (!opt || typeof opt !== "object") return opt;
    const id = String(/** @type {{ id?: unknown }} */ (opt).id || "");
    if (correctById.has(id)) {
      return { ...opt, isCorrect: true };
    }
    return opt;
  });

  return {
    ...nextPoll,
    quizRevealed: true,
    options,
  };
}

/** Message clôture : participant ayant réellement voté / répondu. */
export const JOIN_FINISHED_TITLE_PARTICIPATED = "Merci d’avoir participé !";

/** Message clôture : visiteur sans participation connue. */
export const JOIN_FINISHED_TITLE_VISITOR = "Cet événement est terminé.";

/**
 * G15 / Lot 6 — contenu de la carte FINISHED sur `/join`.
 *
 * Cause historique du triple affichage :
 * 1. eyebrow = getLiveStateLabel(FINISHED) (« Merci… »)
 * 2. titre corps = joinPres.title (même libellé)
 * 3. sous-texte = LIVE_UX_BODY_FINISHED_MERCI (encore le même)
 *
 * Contrat : un seul message visible, pas d’eyebrow, pas de body redondant.
 * Participation fiable uniquement (`true` / `false`) ; sinon message neutre.
 *
 * @param {{
 *   hasParticipated?: boolean | null;
 * }} [input]
 * @returns {{
 *   showEyebrow: false;
 *   title: string;
 *   body: null;
 * }}
 */
export function resolveJoinFinishedCardContent(input = {}) {
  const participated = input.hasParticipated;
  let title = JOIN_FINISHED_TITLE_VISITOR;
  if (participated === true) {
    title = JOIN_FINISHED_TITLE_PARTICIPATED;
  } else if (participated === false) {
    title = JOIN_FINISHED_TITLE_VISITOR;
  }
  return {
    showEyebrow: false,
    title,
    body: null,
  };
}

/**
 * Participation détectable côté `/join` via marqueurs locaux des questions
 * historiques. `null` = indéterminable (pas de stockage / pas d’ids).
 *
 * Aligné sur `votedPollLocalStorageKey` (`avote_voted_poll_<id>`).
 *
 * @param {{
 *   pollIds?: Array<string | null | undefined> | null;
 *   localStorage?: Storage | null;
 *   storageKeyForPollId?: ((pollId: string) => string) | null;
 * }} input
 * @returns {boolean | null}
 */
export function resolveJoinHasParticipatedFromLocalMarkers(input = {}) {
  const ids = Array.isArray(input.pollIds)
    ? [
        ...new Set(
          input.pollIds
            .map((id) => (typeof id === "string" ? id.trim() : ""))
            .filter(Boolean),
        ),
      ]
    : [];
  if (ids.length === 0) return null;
  const ls = input.localStorage;
  if (!ls || typeof ls.getItem !== "function") return null;
  const keyFn =
    typeof input.storageKeyForPollId === "function"
      ? input.storageKeyForPollId
      : (pollId) => `avote_voted_poll_${String(pollId || "").trim()}`;
  try {
    for (const id of ids) {
      if (ls.getItem(keyFn(id)) === "true") return true;
    }
    return false;
  } catch {
    return null;
  }
}

/**
 * Compte combien de fois le libellé FINISHED « Merci… » apparaîtrait.
 * Utilisé pour verrouiller G15 (au plus 1 surface Merci).
 *
 * @param {{
 *   showEyebrow?: boolean;
 *   eyebrowText?: string | null;
 *   title?: string | null;
 *   body?: string | null;
 * }} content
 * @returns {number}
 */
export function countJoinFinishedMerciMessages(content = {}) {
  const merci = JOIN_FINISHED_TITLE_PARTICIPATED;
  let n = 0;
  if (content.showEyebrow === true) {
    const eyebrow = content.eyebrowText ?? null;
    if (eyebrow === merci) n += 1;
  }
  if (content.title === merci) n += 1;
  if (content.body === merci) n += 1;
  return n;
}

/**
 * Préavis lead / concours avant les choix.
 * @param {{ pollType?: string | null; leadEnabled?: boolean | null }} input
 * @returns {string | null}
 */
export function getParticipantFormNotice(input = {}) {
  const type = String(input.pollType ?? "").toUpperCase();
  if (type === "CONTEST_ENTRY") return PARTICIPANT_CONTEST_NOTICE;
  if (input.leadEnabled === true) return PARTICIPANT_LEAD_NOTICE;
  return null;
}

/**
 * Historique « questions déjà passées » pour `/join`.
 * Source exclusive : `pastPolls` API — ne jamais préfixer la question active
 * (une copie jamais lancée a pastPolls=[] même si activePollId pointe Q1 ACTIVE).
 *
 * Conserve `type` / `leadEnabled` quand l’API les expose (récap Lead vs résultats).
 *
 * @param {unknown} pastPolls
 * @returns {{
 *   id: string;
 *   label: string;
 *   type?: string | null;
 *   leadEnabled?: boolean;
 * }[]}
 */
export function resolveJoinHistoriqueQuestions(pastPolls) {
  if (!Array.isArray(pastPolls)) return [];
  return pastPolls
    .filter(
      (x) =>
        x &&
        typeof x === "object" &&
        typeof /** @type {{ id?: unknown }} */ (x).id === "string" &&
        String(/** @type {{ id: string }} */ (x).id).trim() &&
        typeof /** @type {{ label?: unknown }} */ (x).label === "string" &&
        String(/** @type {{ label: string }} */ (x).label).trim(),
    )
    .map((x) => {
      const row =
        /** @type {{
         *   id: string;
         *   label: string;
         *   type?: unknown;
         *   leadEnabled?: unknown;
         * }} */ (x);
      /** @type {{
       *   id: string;
       *   label: string;
       *   type?: string | null;
       *   leadEnabled?: boolean;
       * }} */
      const out = { id: row.id.trim(), label: row.label.trim() };
      if (typeof row.type === "string" && row.type.trim()) {
        out.type = row.type.trim();
      }
      if (typeof row.leadEnabled === "boolean") {
        out.leadEnabled = row.leadEnabled;
      }
      return out;
    });
}

/**
 * Poll IDs éligibles au GET `/p/:slug/contest-status`.
 * La route backend n’accepte que `CONTEST_ENTRY` — les autres types renvoient 404.
 * Filtre l’historique Join pour ne sonder que les concours (actif ou terminé).
 *
 * @param {unknown} historiqueQuestions — sortie de `resolveJoinHistoriqueQuestions`
 * @returns {string[]}
 */
export function resolveJoinContestStatusPollIds(historiqueQuestions) {
  if (!Array.isArray(historiqueQuestions)) return [];
  const ids = [];
  for (const row of historiqueQuestions) {
    if (!row || typeof row !== "object") continue;
    const id = String(/** @type {{ id?: unknown }} */ (row).id || "").trim();
    if (!id || id === "__active__") continue;
    const type = String(
      /** @type {{ type?: unknown }} */ (row).type || "",
    ).toUpperCase();
    if (type !== "CONTEST_ENTRY") continue;
    ids.push(id);
  }
  return ids;
}

/**
 * Barres / stats Salle : uniquement quand la régie a projeté RESULTS.
 * Jamais dès « j’ai voté » pendant VOTING (évite révélation prématurée).
 * @param {{ affichageResultatsPublic?: boolean }} input
 */
export function shouldShowParticipantResultStats(input = {}) {
  return input.affichageResultatsPublic === true;
}

/**
 * Instruction active « Choisis ta réponse » : seulement si vote ouvert et pas encore voté.
 * @param {{ voteOuvert?: boolean; hasVoted?: boolean }} input
 */
export function shouldShowActiveVotingInstruction(input = {}) {
  return input.voteOuvert === true && input.hasVoted !== true;
}

/**
 * Lot 4 — le bandeau accent porte déjà « Choisis ta réponse » :
 * le petit strip au-dessus ne doit pas le dupliquer.
 * @param {{ voteOuvert?: boolean; hasVoted?: boolean }} input
 */
export function shouldSuppressVotingTopStripDuplicate(input = {}) {
  return shouldShowActiveVotingInstruction(input);
}

/**
 * Feedback Quiz après /reveal (CLOSED, pas RESULTS) — nomme la bonne réponse.
 * @param {{
 *   correctLabel?: string | null;
 *   answeredCorrectly?: boolean | null;
 *   hasVoted?: boolean;
 * }} input
 * @returns {string | null}
 */
export function formatQuizRevealParticipantFeedback(input = {}) {
  const name = String(input.correctLabel ?? "").trim();
  if (!name) return null;
  if (input.hasVoted !== true) {
    return `Bonne réponse : ${name}`;
  }
  if (input.answeredCorrectly === true) {
    return `Bonne réponse : ${name} ✅ — ton choix était correct`;
  }
  return `Mauvaise réponse ❌ — la bonne était : ${name}`;
}

/**
 * Strip supérieur Salle.
 * - VOTING après vote : `null` (strip masqué) — Merci reste dans le bloc principal.
 * - CLOSED : titre d’état (jamais Merci ; la carte CLOSED le porte).
 * @param {{
 *   hasVoted?: boolean;
 *   voteOuvert?: boolean;
 *   voteConfirmedLabel?: string;
 *   stateTitle?: string;
 * }} input
 * @returns {string | null}
 */
export function resolveParticipantTopStripLabel(input = {}) {
  // Confirmation déjà dans le bandeau / carte principale — ne pas la répéter.
  if (input.hasVoted === true && input.voteOuvert === true) {
    return null;
  }
  // Lot 4 — doublon « Choisis ta réponse » : garder le bandeau, masquer le strip.
  if (
    shouldSuppressVotingTopStripDuplicate({
      voteOuvert: input.voteOuvert,
      hasVoted: input.hasVoted,
    })
  ) {
    return null;
  }
  return input.stateTitle ?? "";
}

/**
 * Compte les surfaces Salle qui affichent la confirmation « Merci ! Ton vote… ».
 * Strip + (bandeau VOTING | titre carte CLOSED). Cible : exactement 1 après vote.
 * @param {{
 *   hasVoted?: boolean;
 *   voteOuvert?: boolean;
 *   merciPourVote?: boolean;
 *   closedWaitCardVisible?: boolean;
 *   voteConfirmedLabel?: string;
 *   stateTitle?: string;
 * }} input
 */
export function countParticipantVoteConfirmedSurfaces(input = {}) {
  const confirmed =
    input.voteConfirmedLabel ?? "Merci ! Ton vote est pris en compte";
  let n = 0;
  const strip = resolveParticipantTopStripLabel({
    hasVoted: input.hasVoted,
    voteOuvert: input.voteOuvert,
    voteConfirmedLabel: confirmed,
    stateTitle: input.stateTitle,
  });
  if (strip === confirmed) n += 1;
  if (input.merciPourVote === true && input.voteOuvert === true) n += 1;
  if (
    input.closedWaitCardVisible === true &&
    input.hasVoted === true &&
    input.voteOuvert !== true
  ) {
    n += 1;
  }
  return n;
}

/**
 * Nombre d’options à égalité en tête (votes = max, max > 0).
 * @param {Array<{ voteCount?: unknown; votes?: unknown } | null | undefined> | null | undefined} options
 * @returns {{ maxVotes: number; tiedCount: number }}
 */
export function getResultsLeadTieInfo(options) {
  const opts = Array.isArray(options) ? options : [];
  let maxVotes = 0;
  for (const o of opts) {
    const n = Number(o?.voteCount ?? o?.votes ?? 0) || 0;
    if (n > maxVotes) maxVotes = n;
  }
  if (maxVotes <= 0) return { maxVotes: 0, tiedCount: 0 };
  let tiedCount = 0;
  for (const o of opts) {
    const n = Number(o?.voteCount ?? o?.votes ?? 0) || 0;
    if (n === maxVotes) tiedCount += 1;
  }
  return { maxVotes, tiedCount };
}

/**
 * Badge option résultats (Salle / Screen) — vocabulaire par type :
 * - Sondage : « En tête » (seule en tête) ou « Égalité » (plusieurs)
 * - Quiz : « Plus votée » / « Égalité » ; « Bonne réponse » si correcte révélée
 * - Concours (personnes tirées) : « Gagnant » reste hors de ce helper
 * @param {{
 *   voteOuvert?: boolean;
 *   isQuiz?: boolean;
 *   quizRevealed?: boolean;
 *   isCorrect?: boolean;
 *   isWinner?: boolean;
 *   isTie?: boolean;
 * }} input
 * @returns {string | null}
 */
export function getParticipantResultsOptionBadgeLabel(input = {}) {
  if (
    input.isQuiz === true &&
    input.quizRevealed === true &&
    input.isCorrect === true
  ) {
    return "Bonne réponse";
  }
  if (input.isWinner !== true) return null;
  if (input.isTie === true) return "Égalité";
  // Quiz : populaire ≠ correct — ne jamais dire « Gagnant » sur une option.
  if (input.isQuiz === true) return "Plus votée";
  // Sondage classique (SINGLE / MULTIPLE / LEAD…) : leader = « En tête ».
  return "En tête";
}

/* -------------------------------------------------------------------------- */
/* V1.1 Lot 3 — articles interactifs (Socket mutualisé + resync public)       */
/* -------------------------------------------------------------------------- */

/** Debounce resync HTTP bodyDoc public après `event_live_updated` / reconnect. */
export const ARTICLE_LIVE_RESYNC_DEBOUNCE_MS = 400;

/**
 * Ouvrir l’unique `io()` page article : jamais en preview, jamais sans eventId,
 * jamais en Live animé (Lot 4) — uniquement Libre-service + sync/interactif.
 *
 * @param {{
 *   eventId?: string | null;
 *   interactiveSync?: boolean | null;
 *   articleInlineEnabled?: boolean | null;
 *   consultationMode?: string | null;
 *   exposablePollIds?: string[] | null;
 *   previewMode?: boolean;
 * }} input
 */
export function shouldArticleOpenLiveSocket(input = {}) {
  if (input.previewMode === true) return false;
  const eventId =
    typeof input.eventId === "string" && input.eventId.trim()
      ? input.eventId.trim()
      : "";
  if (!eventId) return false;
  // Lot 4 — jamais de Socket article en Live animé.
  if (input.articleInlineEnabled === false) return false;
  const mode = String(input.consultationMode || "")
    .trim()
    .toLowerCase()
    .replace(/-/g, "_");
  if (mode === "live") return false;
  if (input.interactiveSync === true) return true;
  const inlineOk =
    input.articleInlineEnabled === true ||
    mode === "self_service" ||
    mode === "selfservice";
  if (!inlineOk) return false;
  const ids = Array.isArray(input.exposablePollIds)
    ? input.exposablePollIds.filter(
        (x) => typeof x === "string" && Boolean(x.trim()),
      )
    : [];
  return ids.length > 0;
}

/** Intervalle HTTP pour détecter Live → Libre-service sans Socket article. */
export const ARTICLE_LIVE_MODE_POLL_MS = 20_000;

/**
 * Afficher le CTA unique « Rejoindre le live » (article Live, questions stockées).
 * @param {{
 *   articleInlineEnabled?: boolean | null;
 *   consultationMode?: string | null;
 *   hasStoredQuestions?: boolean | null;
 *   liveState?: string | null;
 *   isLocked?: boolean | null;
 * }} input
 */
export function shouldShowArticleJoinLiveCta(input = {}) {
  const mode = String(input.consultationMode || "")
    .trim()
    .toLowerCase()
    .replace(/-/g, "_");
  const isSs =
    input.articleInlineEnabled === true ||
    mode === "self_service" ||
    mode === "selfservice";
  if (isSs) return false;
  if (input.hasStoredQuestions !== true) return false;
  if (input.isLocked === true) return false;
  if (String(input.liveState || "").toLowerCase() === "finished") return false;
  return true;
}

/**
 * Rooms `join_poll` : uniquement les pollId déjà exposables (bodyDoc public filtré).
 * Jamais de pollId non exposable « en avance ».
 *
 * @param {{ exposablePollIds?: string[] | Set<string> | null }} input
 * @returns {string[]}
 */
export function resolveArticleSocketPollIds(input = {}) {
  /** @type {string[]} */
  const raw = [];
  if (input.exposablePollIds instanceof Set) {
    for (const id of input.exposablePollIds) {
      if (typeof id === "string" && id.trim()) raw.push(id.trim());
    }
  } else if (Array.isArray(input.exposablePollIds)) {
    for (const id of input.exposablePollIds) {
      if (typeof id === "string" && id.trim()) raw.push(id.trim());
    }
  }
  return [...new Set(raw)].sort().slice(0, 10);
}

/**
 * Appliquer un snapshot `poll_updated` / `event_live.poll` seulement s’il
 * correspond à un pollId déjà présent dans le bodyDoc public (exposable).
 *
 * @param {{
 *   pollId?: string | null;
 *   exposablePollIds?: string[] | Set<string> | null;
 * }} input
 */
export function shouldArticleApplyPollSnapshot(input = {}) {
  const pollId =
    typeof input.pollId === "string" && input.pollId.trim()
      ? input.pollId.trim()
      : "";
  if (!pollId) return false;
  const allowed = resolveArticleSocketPollIds({
    exposablePollIds: input.exposablePollIds,
  });
  return allowed.includes(pollId);
}

/**
 * Resync HTTP du détail Journal après changement live (réapparition sécurisée).
 * @returns {true}
 */
export function shouldArticleResyncPublicBodyOnLiveEvent() {
  return true;
}
