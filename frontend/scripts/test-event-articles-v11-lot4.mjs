/**
 * V1.1 Lot 4 — Live animé vs Libre-service + doublon « Choisis ta réponse ».
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  resolveParticipantTopStripLabel,
  shouldArticleOpenLiveSocket,
  shouldShowActiveVotingInstruction,
  shouldShowArticleJoinLiveCta,
  shouldSuppressVotingTopStripDuplicate,
} from "../lib/participantLiveFlow.js";
import { getLiveStateLabel, LIVE_UX_STATE } from "../lib/liveStateUx.js";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");
const read = (rel) => readFileSync(join(root, rel), "utf8");

const provider = read("components/articles/ArticleParticipationContext.jsx");
const detail = read("components/minisite/MiniSiteNewsDetail.jsx");
const participate = read("components/minisite/MiniSiteParticipate.jsx");
const pollExp = read("components/PollExperience.jsx");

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

test("Live : pas de Socket article ; SS : Socket autorisé", () => {
  assert.equal(
    shouldArticleOpenLiveSocket({
      eventId: "e1",
      consultationMode: "live",
      articleInlineEnabled: false,
      interactiveSync: false,
      hasStoredQuestions: true,
      exposablePollIds: ["p1"],
    }),
    false,
  );
  assert.equal(
    shouldArticleOpenLiveSocket({
      eventId: "e1",
      consultationMode: "self_service",
      articleInlineEnabled: true,
      interactiveSync: true,
    }),
    true,
  );
});

test("CTA Rejoindre le live : Live + questions stockées + non terminé", () => {
  assert.equal(
    shouldShowArticleJoinLiveCta({
      articleInlineEnabled: false,
      consultationMode: "live",
      hasStoredQuestions: true,
      liveState: "voting",
      isLocked: false,
    }),
    true,
  );
  assert.equal(
    shouldShowArticleJoinLiveCta({
      articleInlineEnabled: false,
      hasStoredQuestions: true,
      liveState: "finished",
    }),
    false,
  );
  assert.equal(
    shouldShowArticleJoinLiveCta({
      articleInlineEnabled: true,
      consultationMode: "self_service",
      hasStoredQuestions: true,
    }),
    false,
  );
  assert.equal(
    shouldShowArticleJoinLiveCta({
      articleInlineEnabled: false,
      hasStoredQuestions: false,
      liveState: "waiting",
    }),
    false,
  );
});

test("Doublon Choisis ta réponse : strip masqué, bandeau conservé", () => {
  assert.equal(
    shouldShowActiveVotingInstruction({ voteOuvert: true, hasVoted: false }),
    true,
  );
  assert.equal(
    shouldSuppressVotingTopStripDuplicate({
      voteOuvert: true,
      hasVoted: false,
    }),
    true,
  );
  assert.equal(
    resolveParticipantTopStripLabel({
      voteOuvert: true,
      hasVoted: false,
      stateTitle: getLiveStateLabel(LIVE_UX_STATE.VOTING),
    }),
    null,
  );
  assert.match(pollExp, /shouldShowActiveVotingInstruction/);
  assert.match(pollExp, /votingLabel/);
});

test("UI article : CTA Live + interactiveQuestions conditionnel", () => {
  assert.match(detail, /article-join-live-cta/);
  assert.match(detail, /Rejoindre le live/);
  assert.match(detail, /interactiveQuestions=\{inline\}/);
  assert.match(provider, /ARTICLE_LIVE_MODE_POLL_MS/);
  assert.match(provider, /showJoinLiveCta/);
  assert.match(provider, /articleInlineEnabled/);
});

test("Onglet Participer : CTA Rejoindre le live en mode Live", () => {
  assert.match(participate, /Rejoindre le live/);
  assert.doesNotMatch(participate, /Rejoindre la salle"/);
});

if (failed > 0) {
  console.error(`\n${failed} test(s) en échec`);
  process.exit(1);
}
console.log("\nTous les tests V1.1 Lot 4 articles frontend OK");
