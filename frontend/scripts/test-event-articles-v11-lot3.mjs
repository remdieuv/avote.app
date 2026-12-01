/**
 * V1.1 Lot 3 — synchronisation temps réel articles (Socket mutualisé).
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  ARTICLE_LIVE_RESYNC_DEBOUNCE_MS,
  resolveArticleSocketPollIds,
  shouldArticleApplyPollSnapshot,
  shouldArticleOpenLiveSocket,
  shouldArticleResyncPublicBodyOnLiveEvent,
  shouldPollOpenOwnSocket,
} from "../lib/participantLiveFlow.js";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");
const read = (rel) => readFileSync(join(root, rel), "utf8");

const provider = read("components/articles/ArticleParticipationContext.jsx");
const block = read("components/articles/ArticleQuestionBlock.jsx");
const detail = read("components/minisite/MiniSiteNewsDetail.jsx");
const preview = read(
  "app/admin/events/[eventId]/articles/[articleId]/preview/page.jsx",
);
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

test("helpers : socket article seulement si Libre-service + sync/exposable", () => {
  assert.equal(
    shouldArticleOpenLiveSocket({
      eventId: "e1",
      interactiveSync: true,
      articleInlineEnabled: true,
      consultationMode: "self_service",
      exposablePollIds: [],
    }),
    true,
  );
  assert.equal(
    shouldArticleOpenLiveSocket({
      eventId: "e1",
      interactiveSync: false,
      articleInlineEnabled: true,
      consultationMode: "self_service",
      exposablePollIds: ["p1"],
    }),
    true,
  );
  assert.equal(
    shouldArticleOpenLiveSocket({
      eventId: "e1",
      interactiveSync: true,
      articleInlineEnabled: false,
      consultationMode: "live",
      exposablePollIds: ["p1"],
    }),
    false,
  );
  assert.equal(
    shouldArticleOpenLiveSocket({
      eventId: "e1",
      interactiveSync: false,
      exposablePollIds: [],
    }),
    false,
  );
  assert.equal(
    shouldArticleOpenLiveSocket({
      eventId: null,
      interactiveSync: true,
    }),
    false,
  );
  assert.equal(
    shouldArticleOpenLiveSocket({
      eventId: "e1",
      interactiveSync: true,
      previewMode: true,
    }),
    false,
  );
});

test("helpers : rooms poll = exposables uniquement (max 10, triés)", () => {
  assert.deepEqual(
    resolveArticleSocketPollIds({
      exposablePollIds: ["b", "a", "a", ""],
    }),
    ["a", "b"],
  );
  const many = Array.from({ length: 12 }, (_, i) => `p${i}`);
  assert.equal(resolveArticleSocketPollIds({ exposablePollIds: many }).length, 10);
});

test("helpers : snapshot poll seulement si exposable connu", () => {
  assert.equal(
    shouldArticleApplyPollSnapshot({
      pollId: "keep",
      exposablePollIds: ["keep"],
    }),
    true,
  );
  assert.equal(
    shouldArticleApplyPollSnapshot({
      pollId: "secret",
      exposablePollIds: ["keep"],
    }),
    false,
  );
  assert.equal(shouldArticleResyncPublicBodyOnLiveEvent(), true);
  assert.ok(ARTICLE_LIVE_RESYNC_DEBOUNCE_MS >= 100);
});

test("embedded PollExperience n’ouvre pas son propre socket", () => {
  assert.equal(shouldPollOpenOwnSocket({ embedded: true }), false);
  assert.equal(shouldPollOpenOwnSocket({ embedded: false }), true);
});

test("Provider : un seul socket.io-client + join_event / leave_event", () => {
  assert.match(provider, /from \"socket\.io-client\"/);
  assert.match(provider, /io\(SOCKET_URL/);
  assert.match(provider, /join_event/);
  assert.match(provider, /leave_event/);
  assert.match(provider, /event_live_updated/);
  assert.match(provider, /poll_updated/);
  assert.match(provider, /shouldArticleOpenLiveSocket/);
  assert.match(provider, /scheduleResync|resyncPublicArticle/);
  assert.match(provider, /ARTICLE_LIVE_RESYNC_DEBOUNCE_MS/);
  // Un seul client Socket.IO créé (pas un io par bloc).
  const ioCalls = provider.match(/\bio\s*\(\s*SOCKET_URL/g) || [];
  assert.equal(ioCalls.length, 1);
});

test("ArticleQuestionBlock : pas de socket propre ; suit parentLiveRevision", () => {
  assert.doesNotMatch(block, /socket\.io-client|\bio\s*\(/);
  assert.match(block, /parentLiveRevision/);
  assert.match(block, /suppressResults/);
  assert.match(block, /onUnavailable/);
});

test("Détail Journal : resync bodyDoc + messageId ; preview sans socket", () => {
  assert.match(detail, /onPublicArticleResync/);
  assert.match(detail, /messageId=\{messageId\}/);
  assert.match(detail, /bodyDoc=\{bodyDoc\}/);
  assert.doesNotMatch(preview, /interactiveQuestions|socket\.io|ArticleParticipationProvider/);
});

test("PollExperience : suppressResults inchangé (pas de résultats via socket)", () => {
  assert.match(pollExp, /suppressResults/);
  assert.match(pollExp, /showBlocResultatsEnDirect = suppressResults/);
});

if (failed > 0) {
  console.error(`\n${failed} test(s) en échec`);
  process.exit(1);
}
console.log("\nTous les tests V1.1 Lot 3 articles frontend OK");
