/**
 * REGIE.1.3 — « Actions sur le direct » d’une question, consultée ou à l’antenne.
 * Helpers purs : les règles restent celles du serveur.
 */

import { isRegieContestPoll, isRegieLeadPoll } from "./regieDesktopLayout.js";
import {
  getReplayTestPollBlockedLabel,
  isPollAlreadyPlayedForReplay,
} from "./testModeReplayPoll.js";

const CONTEST_DRAWN_LABEL =
  "Concours déjà tiré : le vote ne peut pas être rouvert.";

export function isRegieContestDrawn(poll) {
  if (!poll || !isRegieContestPoll(poll)) return false;
  return (
    Number(poll.contestDrawsCount) > 0 ||
    Number(poll.contestWinnersCount) > 0 ||
    Number(poll._count?.contestWinners) > 0 ||
    (Array.isArray(poll.contestWinners) && poll.contestWinners.length > 0)
  );
}

/** Ouvrir une question déjà fermée ou ayant des participations est une réouverture. */
export function isRegieVoteReopen(poll) {
  return isPollAlreadyPlayedForReplay(poll || {});
}

/**
 * @param {{ returnsToInterrupted?: boolean }} [input]
 */
export function getRegieReopenVoteConfirmMessage(input = {}) {
  const base =
    "Rouvrir le vote de cette question ?\n\nLes votes déjà enregistrés sont conservés. Les participants ayant déjà voté ne pourront pas revoter.";
  return input.returnsToInterrupted
    ? `${base} Le direct reviendra ensuite à la question interrompue.`
    : base;
}

/**
 * À l’antenne, `POST /polls/:id/reproject-results` est refusé par le serveur
 * (« Cette question est déjà à l’antenne. ») : la reprojection n’est proposée
 * qu’en consultation.
 *
 * @param {{
 *   poll?: object | null;
 *   onAir?: boolean;
 *   inTestMode?: boolean;
 *   busy?: boolean;
 *   eventFinished?: boolean;
 *   eventLocked?: boolean;
 *   voteState?: string | null;
 *   resultsDisplayed?: boolean;
 *   primaryAction?: string | null;
 *   replayGate?: { ok: boolean; reason: string | null };
 * }} input
 */
export function getRegieQuestionActions(input = {}) {
  const poll = input.poll;
  if (!poll) return null;
  const onAir = input.onAir === true;
  const voteOpen = String(input.voteState ?? "").toLowerCase() === "open";

  if (onAir) {
    if (voteOpen || input.eventFinished) return null;
    if (!input.resultsDisplayed && !isPollAlreadyPlayedForReplay(poll)) return null;
  }

  const blocked =
    input.busy || input.eventFinished || input.eventLocked
      ? "Action indisponible."
      : voteOpen
        ? "Fermez d’abord le vote en cours."
        : !onAir && String(poll.status || "").toUpperCase() !== "CLOSED"
          ? "Cette question n’a pas encore été jouée."
          : null;

  let reproject = null;
  if (!onAir) {
    const enabled =
      !blocked && !isRegieLeadPoll(poll) && !isRegieContestPoll(poll);
    reproject = {
      enabled,
      title: enabled
        ? "Affiche à nouveau les résultats de cette question, sans modifier les votes."
        : blocked || "Indisponible pour ce type de question.",
    };
  }

  // À l’antenne, le bouton principal « Ouvrir le vote » fait déjà la même chose.
  let reopen = null;
  if (!onAir || input.primaryAction !== "open") {
    const drawn = isRegieContestDrawn(poll);
    const enabled = !blocked && !drawn;
    reopen = {
      enabled,
      title: enabled
        ? "Rouvre le vote en conservant les votes déjà enregistrés."
        : drawn
          ? CONTEST_DRAWN_LABEL
          : blocked,
    };
  }

  let replay = null;
  if (input.inTestMode) {
    const enabled = !blocked && input.replayGate?.ok === true;
    replay = {
      enabled,
      title: enabled
        ? "Efface les données TEST de cette question puis la remet en attente d’ouverture."
        : blocked || getReplayTestPollBlockedLabel(input.replayGate?.reason ?? null),
    };
  }

  if (!reproject && !reopen && !replay) return null;
  return { onAir, blocked, reproject, reopen, replay };
}
