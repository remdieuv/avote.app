/**
 * REGIE.1.3 — mêmes actions sur les questions, consultées ou à l’antenne.
 * Exécution : node frontend/scripts/test-regie13-actions-questions.mjs
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  getRegieQuestionActions,
  getRegieReopenVoteConfirmMessage,
  isRegieContestDrawn,
  isRegieVoteReopen,
} from "../lib/regieQuestionActions.js";
import { getRegiePrimaryLiveAction } from "../lib/regieDesktopLayout.js";
import { canOfferReplayTestPoll } from "../lib/testModeReplayPoll.js";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const page = readFileSync(join(root, "app/admin/event/[eventId]/page.jsx"), "utf8");
let failed = 0;

function test(name, fn) {
  try {
    fn();
    console.log(`ok — ${name}`);
  } catch (e) {
    failed += 1;
    console.error(`FAIL — ${name}`);
    console.error(e);
  }
}

/**
 * Reproduit les entrées calculées par la régie pour une question donnée.
 */
function actionsFor({
  poll = { type: "SINGLE_CHOICE", status: "CLOSED", voteCount: 2 },
  onAir = true,
  inTestMode = true,
  voteState = "closed",
  displayState = "results",
  hasNextPoll = true,
  busy = false,
  eventFinished = false,
  eventLocked = false,
} = {}) {
  const primaryAction = getRegiePrimaryLiveAction({
    voteState,
    displayState,
    pollStatus: poll.status,
    pollType: poll.type,
    leadEnabled: poll.leadEnabled,
    hasActivePoll: true,
    hasNextPoll,
  });
  return getRegieQuestionActions({
    poll,
    onAir,
    inTestMode,
    busy,
    eventFinished,
    eventLocked,
    voteState,
    resultsDisplayed: displayState === "results",
    primaryAction,
    replayGate: canOfferReplayTestPoll({
      isTestMode: inTestMode,
      voteState,
      eventFinished,
      eventLocked,
      busy,
      poll,
    }),
  });
}

const enabled = (actions) => ({
  reproject: actions?.reproject ? actions.reproject.enabled : null,
  reopen: actions?.reopen ? actions.reopen.enabled : null,
  replay: actions?.replay ? actions.replay.enabled : null,
});

test("consultation d’une question jouée : trois actions, deux en MODE RÉEL", () => {
  assert.deepEqual(enabled(actionsFor({ onAir: false })), {
    reproject: true,
    reopen: true,
    replay: true,
  });
  assert.deepEqual(enabled(actionsFor({ onAir: false, inTestMode: false })), {
    reproject: true,
    reopen: true,
    replay: null,
  });
});

test("à l’antenne, résultats affichés : première, intermédiaire et dernière identiques", () => {
  for (const hasNextPoll of [true, false]) {
    const actions = actionsFor({ hasNextPoll });
    assert.deepEqual(enabled(actions), {
      reproject: null,
      reopen: true,
      replay: true,
    });
  }
  assert.deepEqual(enabled(actionsFor({ inTestMode: false, hasNextPoll: false })), {
    reproject: null,
    reopen: true,
    replay: null,
  });
});

test("à l’antenne, vote fermé avant résultats : réouverture et rejeu directs", () => {
  assert.deepEqual(enabled(actionsFor({ displayState: "waiting" })), {
    reproject: null,
    reopen: true,
    replay: true,
  });
});

test("à l’antenne : rien pendant le vote, avant le premier vote ou après la fin", () => {
  assert.equal(
    actionsFor({ voteState: "open", displayState: "question", poll: { status: "ACTIVE", voteCount: 3 } }),
    null,
  );
  assert.equal(
    actionsFor({ displayState: "waiting", poll: { status: "ACTIVE", voteCount: 0 } }),
    null,
  );
  assert.equal(actionsFor({ eventFinished: true }), null);
});

test("point de reprise restauré (ACTIVE, vote fermé) : pas de doublon avec « Ouvrir le vote »", () => {
  const poll = { type: "SINGLE_CHOICE", status: "ACTIVE", voteCount: 2 };
  assert.deepEqual(enabled(actionsFor({ poll, displayState: "question" })), {
    reproject: null,
    reopen: null,
    replay: true,
  });
  assert.equal(actionsFor({ poll, displayState: "question", inTestMode: false }), null);
  assert.deepEqual(enabled(actionsFor({ poll, displayState: "results" })), {
    reproject: null,
    reopen: true,
    replay: true,
  });
});

test("Lead et concours : pas de reprojection en consultation, concours tiré jamais rouvert", () => {
  const lead = { type: "SINGLE_CHOICE", leadEnabled: true, status: "CLOSED", voteCount: 1 };
  assert.equal(actionsFor({ onAir: false, poll: lead }).reproject.enabled, false);
  const contest = { type: "CONTEST_ENTRY", status: "CLOSED", voteCount: 4 };
  assert.equal(actionsFor({ poll: contest, displayState: "waiting" }).reopen.enabled, true);
  const drawn = { ...contest, contestDrawsCount: 1, contestWinnersCount: 1 };
  assert.equal(isRegieContestDrawn(drawn), true);
  for (const onAir of [true, false]) {
    const actions = actionsFor({ poll: drawn, onAir });
    assert.equal(actions.reopen.enabled, false);
    assert.match(actions.reopen.title, /Concours déjà tiré/);
    assert.equal(actions.replay.enabled, true);
  }
});

test("protections : vote ouvert, question non jouée, verrouillage, opération en cours", () => {
  const open = actionsFor({ onAir: false, voteState: "open", displayState: "question" });
  assert.equal(open.blocked, "Fermez d’abord le vote en cours.");
  assert.deepEqual(enabled(open), { reproject: false, reopen: false, replay: false });

  const unplayed = actionsFor({ onAir: false, poll: { status: "ACTIVE", voteCount: 0 } });
  assert.equal(unplayed.blocked, "Cette question n’a pas encore été jouée.");

  for (const flags of [{ eventLocked: true }, { busy: true }]) {
    const actions = actionsFor(flags);
    assert.equal(actions.blocked, "Action indisponible.");
    assert.deepEqual(enabled(actions), { reproject: null, reopen: false, replay: false });
  }
});

test("confirmation de réouverture : retour au direct annoncé seulement s’il existe", () => {
  assert.match(getRegieReopenVoteConfirmMessage(), /ne pourront pas revoter/);
  assert.doesNotMatch(getRegieReopenVoteConfirmMessage(), /question interrompue/);
  assert.match(
    getRegieReopenVoteConfirmMessage({ returnsToInterrupted: true }),
    /question interrompue/,
  );
});

test("page : un seul bloc partagé, plus de doublons dans les options avancées", () => {
  assert.equal((page.match(/\{questionActionsBlock\}/g) || []).length, 2);
  assert.equal((page.match(/<RegieQuestionActions/g) || []).length, 1);
  assert.doesNotMatch(page, />\s*Rejouer la question\s*</);
  assert.doesNotMatch(page, /openVoteButtonCopy\.label\}/);
  assert.equal((page.match(/onReplay=\{/g) || []).length, 1);
});

test("page : replay et confirmations existants conservés", () => {
  assert.match(page, /window\.confirm\(getReplayTestPollConfirmMessage\(selectedPoll\)\)/);
  assert.match(page, /!voteIsOpen &&\s*!isRegieContestDrawn\(activePoll\)/);
});

test("REGIE.1.4 : toute réouverture confirmée, pas la première ouverture", () => {
  assert.equal(isRegieVoteReopen({ status: "ACTIVE", voteCount: 0 }), false);
  assert.equal(isRegieVoteReopen({ status: "DRAFT" }), false);
  assert.equal(isRegieVoteReopen({ status: "CLOSED", voteCount: 0 }), true);
  assert.equal(isRegieVoteReopen({ status: "ACTIVE", voteCount: 2 }), true);
  assert.equal((page.match(/if \(!confirmVoteReopen\(\)\) return;/g) || []).length, 2);
});

if (failed > 0) {
  console.error(`\n${failed} test(s) en échec`);
  process.exit(1);
}
console.log("\nOK — REGIE.1.3 harmonisation des actions sur les questions");
