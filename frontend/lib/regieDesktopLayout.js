/**
 * LOT-3 — Architecture régie desktop (Questions | Pilotage | Partage).
 * Helpers purs : libellés métier + CTA primaire contextuel (V1.1 §2.6).
 * LOT-3 QA : numérotation playlist, sélection ≠ antenne, CTA post-Suivante.
 */

/**
 * @param {{ type?: string | null; leadEnabled?: boolean | null }} poll
 */
export function isRegieContestPoll(poll = {}) {
  return String(poll.type ?? "").toUpperCase() === "CONTEST_ENTRY";
}

/**
 * @param {{ type?: string | null; leadEnabled?: boolean | null }} poll
 */
export function isRegieLeadPoll(poll = {}) {
  return Boolean(poll.leadEnabled) && !isRegieContestPoll(poll);
}

/**
 * Type lisible (pas de jargon Prisma).
 * @param {{ type?: string | null; leadEnabled?: boolean | null }} poll
 */
export function resolveRegiePollType(poll = {}) {
  const direct = String(poll.type ?? "").trim().toUpperCase();
  if (direct) return direct;
  if (poll.rankingResults && typeof poll.rankingResults === "object") return "RANKING";
  if (
    (poll.ratingResults && typeof poll.ratingResults === "object") ||
    poll.ratingScale
  ) {
    return "RATING";
  }
  return "";
}

export function getRegiePollTypeLabel(poll = {}) {
  const t = resolveRegiePollType(poll);
  if (t === "CONTEST_ENTRY") return "Concours";
  if (poll.leadEnabled === true && t !== "CONTEST_ENTRY") return "Lead";
  if (t === "QUIZ") return "Quiz";
  if (t === "MULTIPLE_CHOICE") return "Multiple";
  if (t === "SINGLE_CHOICE") return "Sondage";
  if (t === "RATING") return "Échelle de notation";
  if (t === "RANKING") return "Classement par préférence";
  if (t === "OPEN_TEXT") return "Texte libre";
  if (t === "WORD_CLOUD") return "Nuage de mots";
  return "Question";
}

/**
 * Tri playlist par `order` réel (réorganisation respectée).
 * Ne remonte jamais l’antenne en tête — la numérotation reste stable.
 * @param {Array<{ order?: number | null }> | null | undefined} polls
 */
export function sortPollsByPlaylistOrder(polls) {
  const list = Array.isArray(polls) ? [...polls] : [];
  return list.sort((a, b) => (a.order || 0) - (b.order || 0));
}

/**
 * Libellé « Question N/Total » (1-indexé).
 * @param {number} indexZeroBased
 * @param {number} total
 */
export function getRegieQuestionNumberLabel(indexZeroBased, total) {
  const t = Math.max(0, Number(total) || 0);
  const n = Math.max(1, (Number(indexZeroBased) || 0) + 1);
  if (t <= 0) return "Question —";
  return `Question ${Math.min(n, t)}/${t}`;
}

/**
 * Sélection playlist (consultation) ≠ question à l’antenne (pilotage live).
 * @param {string | null | undefined} selectedPollId
 * @param {string | null | undefined} activePollId
 */
export function isRegieConsultSelectionOnly(selectedPollId, activePollId) {
  const sel = String(selectedPollId || "").trim();
  const ant = String(activePollId || "").trim();
  if (!sel) return false;
  if (!ant) return true;
  return sel !== ant;
}

/**
 * Bandeau consultation du pilotage (réutilise eventFinished existant).
 * Événement terminé : libellé fixe, pas de « Retour au direct ».
 * @param {{
 *   eventFinished?: boolean;
 *   selectedQuestionNumberLabel?: string | null;
 *   activeQuestionIndex?: number;
 *   totalQuestions?: number;
 * }} [input]
 * @returns {{ title: string; showReturnToLive: boolean }}
 */
export function getRegieConsultBannerState(input = {}) {
  if (input.eventFinished === true) {
    return {
      title: "Événement terminé",
      showReturnToLive: false,
    };
  }
  const qLabel = input.selectedQuestionNumberLabel || "une question";
  const antennaLabel =
    typeof input.activeQuestionIndex === "number" &&
    input.activeQuestionIndex >= 0
      ? getRegieQuestionNumberLabel(
          input.activeQuestionIndex,
          input.totalQuestions ?? 0,
        )
      : "l’antenne";
  return {
    title: `Vous consultez ${qLabel} — le direct reste sur ${antennaLabel}.`,
    showReturnToLive: true,
  };
}

/**
 * Statut métier de la carte question (pas ACTIVE / CLOSED bruts).
 * @param {{
 *   pollStatus?: string | null;
 *   isActive?: boolean;
 *   voteState?: string | null;
 *   displayState?: string | null;
 *   pollType?: string | null;
 *   leadEnabled?: boolean | null;
 * }} input
 */
export function getRegiePollStatusLabel(input = {}) {
  const ps = String(input.pollStatus ?? "").toUpperCase();
  if (ps === "ARCHIVED") return "Terminée";
  if (ps === "DRAFT" || ps === "SCHEDULED") return "Prête";

  if (!input.isActive) {
    if (ps === "CLOSED") return "Fermée";
    return "Prête";
  }

  const vs = String(input.voteState ?? "").toLowerCase();
  const ds = String(input.displayState ?? "").toLowerCase();
  if (vs === "open") return "En cours";
  if (ds === "results") {
    if (
      isRegieContestPoll({
        type: input.pollType,
        leadEnabled: input.leadEnabled,
      })
    ) {
      return "Tirage";
    }
    if (
      isRegieLeadPoll({
        type: input.pollType,
        leadEnabled: input.leadEnabled,
      })
    ) {
      return "Fermée";
    }
    return "Résultats";
  }
  // Antenne préparée (Suivante / next-poll) : ACTIVE × vote fermé × waiting
  if (ps === "ACTIVE" && (vs === "closed" || vs === "") && ds !== "results") {
    return "En attente d'ouverture";
  }
  if (vs === "closed" || ps === "CLOSED") return "Fermée";
  return "Prête";
}

/**
 * CTA primaire unique du Pilotage (V1.1 §2.6 + correctifs QA LOT-3).
 *
 * Distingue WAITING préparée (poll ACTIVE après Suivante → Ouvrir)
 * de CLOSED après Fermer (poll CLOSED → Afficher / Tirage / Suivante).
 *
 * @param {{
 *   voteState?: string | null;
 *   displayState?: string | null;
 *   pollStatus?: string | null;
 *   pollType?: string | null;
 *   leadEnabled?: boolean | null;
 *   contestQuotaReached?: boolean;
 *   eventFinished?: boolean;
 *   hasActivePoll?: boolean;
 *   hasNextPoll?: boolean;
 * }} input
 * @returns {"open"|"close"|"show-results"|"draw"|"next"|"finish"|null}
 */
export function getRegiePrimaryLiveAction(input = {}) {
  if (input.eventFinished === true) return null;
  if (input.hasActivePoll === false) return "finish";

  const vs = String(input.voteState ?? "").toLowerCase();
  const ds = String(input.displayState ?? "").toLowerCase();
  const ps = String(input.pollStatus ?? "").toUpperCase();
  const contest = isRegieContestPoll({
    type: input.pollType,
    leadEnabled: input.leadEnabled,
  });
  const lead = isRegieLeadPoll({
    type: input.pollType,
    leadEnabled: input.leadEnabled,
  });

  // VOTING
  if (vs === "open") return "close";

  // RESULTS
  if (ds === "results") {
    if (contest && input.contestQuotaReached !== true) return "draw";
    if (input.hasNextPoll === false) return "finish";
    return "next";
  }

  // CLOSED après Fermer (poll.status CLOSED) — parcours Afficher / Tirage / Suivante
  if (ps === "CLOSED") {
    if (contest) return "draw";
    // Dernière question Lead : Terminer (pas « Question suivante » ambiguë).
    if (lead) {
      if (input.hasNextPoll === false) return "finish";
      return "next";
    }
    return "show-results";
  }

  // WAITING / question préparée (ACTIVE après Suivante ou premier passage)
  if (ps === "ACTIVE" || ps === "DRAFT" || ps === "SCHEDULED" || ps === "") {
    return "open";
  }

  // Fallback vote fermé sans statut clair
  if (vs === "closed" || vs === "") {
    if (contest) return "draw";
    if (lead) {
      if (input.hasNextPoll === false) return "finish";
      return "next";
    }
    return "show-results";
  }
  return "open";
}

/**
 * Libellés FR des CTA Pilotage (maquette régie simplifiée — un seul bouton visible).
 * Pendant le décompte auto-reveal : « Afficher les résultats maintenant ».
 * @param {ReturnType<typeof getRegiePrimaryLiveAction>} action
 * @param {{ pendingAutoReveal?: boolean }} [opts]
 */
export function getRegiePrimaryLiveActionLabel(action, opts = {}) {
  switch (action) {
    case "open":
      return "Ouvrir le vote";
    case "close":
      return "Fermer le vote";
    case "show-results":
      return opts.pendingAutoReveal === true
        ? "Afficher les résultats maintenant"
        : "Afficher les résultats";
    case "draw":
      return "Tirer au sort";
    case "next":
      return "Question suivante";
    case "finish":
      return "Terminer l’événement";
    default:
      return "";
  }
}

/**
 * Libellé d’étape métier affiché au centre (pas de jargon Prisma).
 * Aligné Screen : attente d’ouverture / vote ouvert / vote|collecte fermé(e).
 * @param {{
 *   voteState?: string | null;
 *   displayState?: string | null;
 *   pollStatus?: string | null;
 *   pollType?: string | null;
 *   leadEnabled?: boolean | null;
 *   eventFinished?: boolean;
 * }} input
 */
export function getRegiePilotageStepLabel(input = {}) {
  if (input.eventFinished === true) return "Événement terminé";
  const vs = String(input.voteState ?? "").toLowerCase();
  const ds = String(input.displayState ?? "").toLowerCase();
  const ps = String(input.pollStatus ?? "").toUpperCase();
  const contest = isRegieContestPoll({
    type: input.pollType,
    leadEnabled: input.leadEnabled,
  });
  const lead = isRegieLeadPoll({
    type: input.pollType,
    leadEnabled: input.leadEnabled,
  });
  if (vs === "open") return "Vote ouvert";
  if (ds === "results") {
    if (contest) return "Tirage";
    if (lead) return "Collecte fermée";
    return "Résultats affichés";
  }
  if (ps === "CLOSED") {
    if (contest) return "Prêt pour le tirage";
    if (lead) return "Collecte fermée";
    return "Vote fermé";
  }
  if (ps === "ACTIVE" || ps === "DRAFT" || ps === "SCHEDULED" || ps === "") {
    return "En attente d'ouverture";
  }
  return "Prêt";
}

/**
 * Bandeau état live Régie (cohérent Screen) — pas de « En attente » générique
 * après Fermer (poll CLOSED) alors que la salle voit CLOSED.
 * @param {{
 *   voteState?: string | null;
 *   displayState?: string | null;
 *   pollStatus?: string | null;
 *   pollType?: string | null;
 *   leadEnabled?: boolean | null;
 *   eventFinished?: boolean;
 *   hasActivePoll?: boolean;
 *   fallbackLabel?: string | null;
 * }} input
 */
export function getRegieLiveBannerLabel(input = {}) {
  if (input.eventFinished === true) return "Terminé";
  if (input.hasActivePoll === false) {
    return input.fallbackLabel || "En attente";
  }
  const vs = String(input.voteState ?? "").toLowerCase();
  const ds = String(input.displayState ?? "").toLowerCase();
  const ps = String(input.pollStatus ?? "").toUpperCase();
  const contest = isRegieContestPoll({
    type: input.pollType,
    leadEnabled: input.leadEnabled,
  });
  const lead = isRegieLeadPoll({
    type: input.pollType,
    leadEnabled: input.leadEnabled,
  });

  if (vs === "open") return "Vote ouvert";
  if (ds === "results") {
    if (contest) return "Tirage";
    if (lead) return "Collecte fermée";
    return "Résultats";
  }
  if (ps === "CLOSED") {
    if (lead) return "Collecte fermée";
    return "Vote fermé";
  }
  if (ps === "ACTIVE" || ps === "DRAFT" || ps === "SCHEDULED" || ps === "") {
    return "En attente d'ouverture";
  }
  return input.fallbackLabel || "En attente";
}

/**
 * Actions Live autorisées selon l’état métier (désactive les incompatibles).
 * « Suivante » reste une commande explicite de préparation (hors vote ouvert).
 * @param {{
 *   voteState?: string | null;
 *   displayState?: string | null;
 *   pollStatus?: string | null;
 *   pollType?: string | null;
 *   leadEnabled?: boolean | null;
 *   eventFinished?: boolean;
 *   hasActivePoll?: boolean;
 * }} input
 * @returns {{
 *   open: boolean;
 *   close: boolean;
 *   showResults: boolean;
 *   next: boolean;
 *   finish: boolean;
 *   draw: boolean;
 * }}
 */
export function getRegieAllowedLiveActions(input = {}) {
  const finished = input.eventFinished === true;
  const hasActive = input.hasActivePoll !== false && !finished;
  const vs = String(input.voteState ?? "").toLowerCase();
  const ds = String(input.displayState ?? "").toLowerCase();
  const ps = String(input.pollStatus ?? "").toUpperCase();
  const contest = isRegieContestPoll({
    type: input.pollType,
    leadEnabled: input.leadEnabled,
  });
  const lead = isRegieLeadPoll({
    type: input.pollType,
    leadEnabled: input.leadEnabled,
  });
  const voteOpen = vs === "open";
  const showingResults = ds === "results";
  /** Après Fermer : poll CLOSED — Afficher est pertinent (sondage / quiz). */
  const closedAfterVote = hasActive && !voteOpen && !showingResults && ps === "CLOSED";

  return {
    open: hasActive && !voteOpen && !showingResults,
    close: hasActive && voteOpen,
    showResults:
      hasActive && !voteOpen && !showingResults && !lead && !contest && closedAfterVote,
    /** Commande explicite conservée ; désactivée pendant le vote ouvert. */
    next: !finished && !voteOpen,
    finish: !finished,
    draw: hasActive && contest && !voteOpen,
  };
}

/**
 * LOT-5 — Libellé / titre du bouton Ouvrir vs réouverture vs Rejouer TEST.
 * Ne change pas la règle métier : open ne wipe jamais ; rejeu TEST efface.
 * @param {{ pollStatus?: string | null }} input
 * @returns {{ label: string; title: string; isReopenWithoutWipe: boolean }}
 */
export function getRegieOpenVoteButtonCopy(input = {}) {
  const closed = String(input.pollStatus ?? "").toUpperCase() === "CLOSED";
  if (closed) {
    return {
      label: "Rouvrir le vote",
      title:
        "Réouvre le vote sans effacer les votes déjà enregistrés. Pour effacer les données TEST de cette question, utilisez « Rejouer la question ».",
      isReopenWithoutWipe: true,
    };
  }
  return {
    label: "Ouvrir le vote",
    title: "Ouvre le vote sur la question à l’antenne (aucune donnée effacée).",
    isReopenWithoutWipe: false,
  };
}

/**
 * Badge playlist régie en Libre-service — visibilité publique (sélection).
 * ACTIVE = cochée / visible ; sinon masquée (votes conservés).
 * @param {{ pollStatus?: string | null; selected?: boolean | null }} input
 * @returns {"Visible"|"Masquée"|"Terminée"}
 */
export function getRegieSelfServicePlaylistBadge(input = {}) {
  const ps = String(input.pollStatus ?? "").toUpperCase();
  if (ps === "ARCHIVED") return "Terminée";
  if (typeof input.selected === "boolean") {
    return input.selected ? "Visible" : "Masquée";
  }
  return ps === "ACTIVE" ? "Visible" : "Masquée";
}

/** Zones desktop LOT-3. */
export const REGIE_ZONE_QUESTIONS = "Questions";
export const REGIE_ZONE_PILOTAGE = "Pilotage du direct";
export const REGIE_ZONE_PARTAGE = "Partage & accès";
export const REGIE_ZONE_PROJECTION_AVANCEE = "Projection avancée";
