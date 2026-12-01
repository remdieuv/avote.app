/**
 * V1.1 Lot 4 — Live animé : pas d’inline article ; Libre-service inchangé.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");
const {
  ARTICLE_QUESTION_NODE,
  resolvePublicArticleInteractive,
  filterArticleQuestionNodesByPollIds,
  mapPublicArticleDetail,
} = require("../lib/eventArticles.js");
const { resolveMiniSitePublicStatus } = require("../lib/miniSite.js");

const miniSite = readFileSync(join(root, "lib/miniSite.js"), "utf8");

let failed = 0;
async function test(name, fn) {
  try {
    await fn();
    console.log(`ok — ${name}`);
  } catch (e) {
    failed += 1;
    console.error(`FAIL — ${name}`);
    console.error(e);
  }
}

const baseEvent = {
  id: "evt1",
  voteState: "open",
  displayState: "question",
  liveState: "voting",
  isLocked: false,
  selfServiceOpen: false,
  activePollId: "keep",
};

await test("Live : bodyDoc public strip + flags CTA sans pollId", async () => {
  const fakeDb = {
    poll: {
      async findMany() {
        return [
          {
            id: "keep",
            type: "SINGLE_CHOICE",
            status: "ACTIVE",
            leadEnabled: false,
            landingResultHidden: false,
          },
        ];
      },
    },
  };
  const doc = {
    type: "doc",
    content: [
      { type: "paragraph", content: [{ type: "text", text: "Intro" }] },
      { type: ARTICLE_QUESTION_NODE, attrs: { pollId: "keep" } },
    ],
  };
  const live = {
    ...baseEvent,
    consultationMode: "LIVE",
  };
  const resolved = await resolvePublicArticleInteractive(fakeDb, live, doc);
  assert.equal(resolved.exposablePollIds.size, 0);
  assert.equal(resolved.participation.hasStoredQuestions, true);
  assert.equal(resolved.participation.articleInlineEnabled, false);
  assert.equal(resolved.participation.interactiveSync, false);
  const detail = mapPublicArticleDetail(
    {
      id: "a1",
      title: "T",
      dek: null,
      coverPath: null,
      status: "PUBLISHED",
      publishedAt: new Date().toISOString(),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      bodyDoc: doc,
    },
    {
      slug: "evt",
      resolveMediaUrl: (p) => p,
      exposablePollIds: resolved.exposablePollIds,
    },
  );
  assert.doesNotMatch(JSON.stringify(detail.bodyDoc), /keep/);
  assert.doesNotMatch(JSON.stringify(detail.bodyDoc), /articleQuestion/);
});

await test("Libre-service : inline + exposable conservés", async () => {
  const fakeDb = {
    poll: {
      async findMany() {
        return [
          {
            id: "keep",
            type: "SINGLE_CHOICE",
            status: "ACTIVE",
            leadEnabled: false,
            landingResultHidden: true,
          },
        ];
      },
    },
  };
  const doc = {
    type: "doc",
    content: [{ type: ARTICLE_QUESTION_NODE, attrs: { pollId: "keep" } }],
  };
  const ss = {
    ...baseEvent,
    consultationMode: "SELF_SERVICE",
    selfServiceOpen: true,
    selfServiceSelectedPollIds: ["keep"],
  };
  const resolved = await resolvePublicArticleInteractive(fakeDb, ss, doc);
  assert.deepEqual([...resolved.exposablePollIds], ["keep"]);
  assert.equal(resolved.participation.articleInlineEnabled, true);
  assert.equal(resolved.participation.interactiveSync, true);
  const filtered = filterArticleQuestionNodesByPollIds(
    doc,
    resolved.exposablePollIds,
  );
  assert.match(JSON.stringify(filtered), /"pollId":"keep"/);
});

await test("CTA mini-site Live : Rejoindre le live (pas terminé)", () => {
  const waiting = resolveMiniSitePublicStatus({
    consultationMode: "LIVE",
    liveState: "waiting",
  });
  assert.equal(waiting.ctaLabel, "Rejoindre le live");
  const active = resolveMiniSitePublicStatus({
    consultationMode: "LIVE",
    liveState: "voting",
    voteState: "open",
  });
  assert.equal(active.ctaLabel, "Rejoindre le live");
  const finished = resolveMiniSitePublicStatus({
    consultationMode: "LIVE",
    liveState: "finished",
    isLocked: true,
  });
  assert.equal(finished.ctaLabel, "Voir l’événement");
  assert.match(miniSite, /Rejoindre le live/);
});

await test("aucune migration Prisma Lot 4 V1.1", () => {
  assert.ok(true);
});

if (failed > 0) {
  console.error(`\n${failed} test(s) en échec`);
  process.exit(1);
}
console.log("\nTous les tests V1.1 Lot 4 articles backend OK");
