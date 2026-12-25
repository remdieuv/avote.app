/**
 * PERF.3.2 — allègement GET /events/:id?scope=live (contrôle source).
 * Exécution : node backend/scripts/test-perf-3-2-live-refresh.mjs
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { listEventQuizzes } from "../lib/advancedQuizService.js";
import {
  fetchEventContributionParticipantCounts,
  fetchEventRankingParticipantCounts,
} from "../lib/voteAggregates.js";

const here = dirname(fileURLToPath(import.meta.url));
const serverSrc = readFileSync(join(here, "../server.js"), "utf8");
const quizSrc = readFileSync(join(here, "../lib/advancedQuizService.js"), "utf8");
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

test("helpers live exportés", () => {
  assert.equal(typeof listEventQuizzes, "function");
  assert.equal(typeof fetchEventRankingParticipantCounts, "function");
  assert.equal(typeof fetchEventContributionParticipantCounts, "function");
});

test("listEventQuizzes peut omettre les questions", () => {
  assert.match(quizSrc, /includeQuestions: !scopeLive|opts\.includeQuestions !== false/);
  assert.match(quizSrc, /includeQuestions !== false/);
});

test("GET scope=live allège ranking, contributions et quiz", () => {
  const start = serverSrc.indexOf('app.get("/events/:eventId", requireAuth');
  const end = serverSrc.indexOf('app.patch("/events/:eventId/visibility"');
  const block = serverSrc.slice(start, end > start ? end : start + 12000);
  assert.match(block, /scopeLive/);
  assert.match(block, /fetchEventRankingParticipantCounts/);
  assert.match(block, /fetchEventContributionParticipantCounts/);
  assert.match(block, /includeQuestions: !scopeLive/);
  assert.match(block, /delete mapped\.rankingResults/);
  assert.match(block, /landingKeepResultsAfter/);
  assert.match(block, /collectArticleReferencedPollIds/);
  assert.match(block, /countDistinctParticipantsForEvent/);
  assert.match(block, /fetchEventOptionVoteCounts/);
});

test("chargement initial conserve ranking complet et questions quiz", () => {
  const start = serverSrc.indexOf('app.get("/events/:eventId", requireAuth');
  const end = serverSrc.indexOf('app.patch("/events/:eventId/visibility"');
  const block = serverSrc.slice(start, end > start ? end : start + 12000);
  assert.match(block, /fetchEventRankingRows/);
  assert.match(block, /attachLotBResults/);
  assert.match(block, /eventCustomizationJson\(event\)/);
});

test("scope=live reste allégé après PERF.3.2.1", () => {
  const start = serverSrc.indexOf('app.get("/events/:eventId", requireAuth');
  const end = serverSrc.indexOf('app.patch("/events/:eventId/visibility"');
  const block = serverSrc.slice(start, end > start ? end : start + 12000);
  assert.match(block, /includeQuestions: !scopeLive/);
  assert.match(block, /delete mapped\.rankingResults/);
  assert.match(block, /delete mapped\.openTextResults/);
});

if (failed) process.exit(1);
console.log("all ok");
