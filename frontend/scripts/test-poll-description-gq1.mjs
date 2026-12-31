/**
 * GQ.1 — helpers FE description + payload régie.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  POLL_DESCRIPTION_MAX_LENGTH,
  DESCRIPTION_OPEN_VOTE_ERROR,
  normalizePollDescriptionClient,
  validatePollDescriptionClient,
  isPollDescriptionUnchangedClient,
  isPollOpenForVotesClient,
} from "../lib/pollDescription.js";
import { getRegiePollEditGuardState } from "../lib/regiePollEditGuards.js";
import { buildRegiePollEditPayload } from "../lib/regiePollEditPayload.js";
import { createBlankQuestion, duplicateQuestion } from "../lib/createEventForm.js";

const here = dirname(fileURLToPath(import.meta.url));

let failed = 0;

/** @param {string} name @param {() => void} fn */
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

test("normalize / validate client", () => {
  assert.equal(normalizePollDescriptionClient("  a\nb  "), "a\nb");
  assert.equal(normalizePollDescriptionClient("   "), null);
  const over = validatePollDescriptionClient("x".repeat(POLL_DESCRIPTION_MAX_LENGTH + 1));
  assert.equal(over.ok, false);
  const ok = validatePollDescriptionClient("ok");
  assert.equal(ok.ok, true);
  assert.equal(ok.value, "ok");
});

test("duplication locale conserve description", () => {
  const q = createBlankQuestion("q-1");
  q.description = "Précision\nimportante";
  const copy = duplicateQuestion(q, "q-2");
  assert.equal(copy.description, "Précision\nimportante");
  assert.equal(copy.id, "q-2");
});

test("isPollOpenForVotesClient Live / SS", () => {
  assert.equal(
    isPollOpenForVotesClient({
      consultationMode: "live",
      voteState: "open",
      activePollId: "a",
      pollId: "a",
      pollStatus: "ACTIVE",
    }),
    true,
  );
  assert.equal(
    isPollOpenForVotesClient({
      consultationMode: "self_service",
      selfServiceVotable: true,
      pollId: "a",
      pollStatus: "ACTIVE",
    }),
    true,
  );
});

test("guard FE : description bloquée si vote ouvert", () => {
  const g = getRegiePollEditGuardState({
    isLocked: false,
    pollOpenForVotes: true,
    voteCount: 0,
  });
  assert.equal(g.canEditDescription, false);
  assert.match(String(g.descriptionBlockedReason), /ouverte/);
});

test("payload : description absente du body si inchangée", () => {
  const built = buildRegiePollEditPayload({
    poll: {
      id: "p1",
      type: "SINGLE_CHOICE",
      description: "Déjà là",
      status: "CLOSED",
      voteCount: 0,
      options: [
        { id: "o1", label: "A" },
        { id: "o2", label: "B" },
      ],
    },
    isLocked: false,
    isLiveConsumed: false,
    question: "Q ?",
    description: "Déjà là",
    draftType: "SINGLE_CHOICE",
    optionLabels: ["A", "B"],
    voteState: "CLOSED",
    activePollId: null,
  });
  assert.equal(built.ok, true, built.error);
  assert.equal(built.descriptionChanging, false);
  assert.equal(
    Object.prototype.hasOwnProperty.call(built.payload, "description"),
    false,
  );
});

test("payload : suppression description + confirm votes", () => {
  const built = buildRegiePollEditPayload({
    poll: {
      id: "p1",
      type: "SINGLE_CHOICE",
      description: "Ancienne",
      status: "CLOSED",
      voteCount: 3,
      options: [
        { id: "o1", label: "A" },
        { id: "o2", label: "B" },
      ],
    },
    isLocked: false,
    isLiveConsumed: true,
    question: "Q ?",
    description: "",
    draftType: "SINGLE_CHOICE",
    optionLabels: ["A", "B"],
    voteState: "CLOSED",
    activePollId: "other",
  });
  assert.equal(built.ok, true, built.error);
  assert.equal(built.descriptionChanging, true);
  assert.equal(built.requiresDescriptionVotesConfirm, true);
  assert.equal(built.payload.description, null);
});

test("payload : bloqué si vote Live ouvert + description change", () => {
  const built = buildRegiePollEditPayload({
    poll: {
      id: "p1",
      type: "SINGLE_CHOICE",
      description: null,
      status: "ACTIVE",
      voteCount: 0,
      options: [
        { id: "o1", label: "A" },
        { id: "o2", label: "B" },
      ],
    },
    isLocked: false,
    isLiveConsumed: false,
    question: "Q ?",
    description: "Nouvelle",
    draftType: "SINGLE_CHOICE",
    optionLabels: ["A", "B"],
    consultationMode: "LIVE",
    voteState: "OPEN",
    activePollId: "p1",
  });
  assert.equal(built.ok, false);
  assert.equal(built.error, DESCRIPTION_OPEN_VOTE_ERROR);
});

test("unchanged helper", () => {
  assert.equal(isPollDescriptionUnchangedClient("x", "x"), true);
  assert.equal(isPollDescriptionUnchangedClient("x", " y "), false);
});

test("trois éditeurs exposent PollDescriptionField", () => {
  const create = readFileSync(join(here, "../app/admin/page.js"), "utf8");
  const live = readFileSync(
    join(here, "../components/AjouterQuestionLiveModal.jsx"),
    "utf8",
  );
  const regie = readFileSync(
    join(here, "../app/admin/event/[eventId]/page.jsx"),
    "utf8",
  );
  assert.equal(
    create.includes("QuestionEditorFields") || create.includes("PollDescriptionField"),
    false,
  );
  assert.ok(live.includes("QuestionEditorFields") || live.includes("PollDescriptionField"));
  assert.ok(regie.includes("RegieEditQuestionModal") || regie.includes("PollDescriptionField"));
  const shared = readFileSync(
    join(here, "../components/question-editor/QuestionEditorFields.jsx"),
    "utf8",
  );
  assert.ok(shared.includes("PollDescriptionField"));
  assert.ok(regie.includes("pollDescriptionConfirmForType"));
  assert.ok(
    readFileSync(join(here, "../lib/pollDescription.js"), "utf8").includes(
      "POLL_DESCRIPTION_VOTES_CONFIRM",
    ),
  );
});

test("GQ.1.1 — régie merge description seule + init depuis poll.description", () => {
  const regie = readFileSync(
    join(here, "../app/admin/event/[eventId]/page.jsx"),
    "utf8",
  );
  assert.match(regie, /descriptionInBody/);
  assert.match(
    regie,
    /setEditDescriptionText\(\s*typeof src\?\.description === "string" \? src\.description : ""/,
  );
});

test("surfaces d’affichage : PollQuestionDescription", () => {
  const pe = readFileSync(join(here, "../components/PollExperience.jsx"), "utf8");
  const sq = readFileSync(join(here, "../components/ScreenQuestion.jsx"), "utf8");
  const sr = readFileSync(join(here, "../components/ScreenResults.jsx"), "utf8");
  const ov = readFileSync(join(here, "../components/OverlayProjection.jsx"), "utf8");
  const ms = readFileSync(
    join(here, "../components/minisite/MiniSiteResultDetail.jsx"),
    "utf8",
  );
  const mj = readFileSync(
    join(here, "../components/minisite/MiniSiteJournal.jsx"),
    "utf8",
  );
  const ar = readFileSync(
    join(here, "../components/articles/ArticleResultBlock.jsx"),
    "utf8",
  );
  const ss = readFileSync(
    join(here, "../components/admin/SelfServiceResultsModal.jsx"),
    "utf8",
  );
  assert.ok(pe.includes("PollQuestionDescription"));
  assert.ok(sq.includes("PollQuestionDescription"));
  assert.ok(sr.includes("PollQuestionDescription"));
  assert.equal((sr.match(/PollQuestionDescription/g) || []).length >= 4, true);
  assert.ok(ov.includes("PollQuestionDescription"));
  assert.ok(ms.includes("PollQuestionDescription"));
  assert.ok(mj.includes("PollQuestionDescription"));
  assert.ok(ar.includes("PollQuestionDescription"));
  assert.ok(ss.includes("PollQuestionDescription"));
});

if (failed > 0) {
  console.error(`\n${failed} test(s) en échec`);
  process.exit(1);
}
console.log("\nTous les tests FE GQ.1 poll-description OK");
