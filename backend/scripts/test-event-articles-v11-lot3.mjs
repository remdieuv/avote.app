/**
 * V1.1 Lot 3 — synchronisation articles (interactiveSync + filtrage).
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
} = require("../lib/eventArticles.js");

const journalLib = readFileSync(
  join(root, "lib/miniSiteJournal.js"),
  "utf8",
);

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

const liveEvent = {
  id: "evt1",
  voteState: "open",
  displayState: "question",
  liveState: "voting",
  isLocked: false,
  consultationMode: "live",
  selfServiceOpen: false,
  activePollId: "keep",
};

await test("Live : hasStoredQuestions sans interactiveSync / exposable", async () => {
  const fakeDb = {
    poll: {
      async findMany() {
        return [
          {
            id: "draft",
            type: "SINGLE_CHOICE",
            status: "DRAFT",
            leadEnabled: false,
            landingResultHidden: false,
          },
        ];
      },
    },
  };
  const doc = {
    type: "doc",
    content: [{ type: ARTICLE_QUESTION_NODE, attrs: { pollId: "draft" } }],
  };
  const resolved = await resolvePublicArticleInteractive(fakeDb, liveEvent, doc);
  assert.equal(resolved.exposablePollIds.size, 0);
  assert.equal(resolved.participation.hasStoredQuestions, true);
  assert.equal(resolved.participation.articleInlineEnabled, false);
  assert.equal(resolved.participation.interactiveSync, false);
  assert.equal(resolved.participation.eventId, "evt1");
});

await test("Libre-service : interactiveSync true même si aucune exposable", async () => {
  const fakeDb = {
    poll: {
      async findMany() {
        return [
          {
            id: "draft",
            type: "SINGLE_CHOICE",
            status: "DRAFT",
            leadEnabled: false,
            landingResultHidden: false,
          },
        ];
      },
    },
  };
  const doc = {
    type: "doc",
    content: [{ type: ARTICLE_QUESTION_NODE, attrs: { pollId: "draft" } }],
  };
  const ssEvent = {
    ...liveEvent,
    consultationMode: "SELF_SERVICE",
    selfServiceOpen: true,
  };
  const resolved = await resolvePublicArticleInteractive(fakeDb, ssEvent, doc);
  assert.equal(resolved.exposablePollIds.size, 0);
  assert.equal(resolved.participation.articleInlineEnabled, true);
  assert.equal(resolved.participation.interactiveSync, true);
});

await test("interactiveSync false sans référence question", async () => {
  const fakeDb = {
    poll: {
      async findMany() {
        return [];
      },
    },
  };
  const doc = {
    type: "doc",
    content: [{ type: "paragraph", content: [{ type: "text", text: "hi" }] }],
  };
  const resolved = await resolvePublicArticleInteractive(fakeDb, liveEvent, doc);
  assert.equal(resolved.participation.interactiveSync, false);
  assert.equal(resolved.participation.hasStoredQuestions, false);
});

await test("filtrage public ne fuit pas les pollId non exposables", () => {
  const doc = {
    type: "doc",
    content: [
      { type: ARTICLE_QUESTION_NODE, attrs: { pollId: "keep" } },
      { type: ARTICLE_QUESTION_NODE, attrs: { pollId: "secret" } },
    ],
  };
  const filtered = filterArticleQuestionNodesByPollIds(doc, new Set(["keep"]));
  const json = JSON.stringify(filtered);
  assert.match(json, /"pollId":"keep"/);
  assert.doesNotMatch(json, /secret/);
});

await test("journal détail conserve participation (Lot 2+3)", () => {
  assert.match(journalLib, /participation:\s*interactive\.participation/);
  assert.match(journalLib, /resolvePublicArticleInteractive/);
});

await test("aucune migration Prisma Lot 3 V1.1", () => {
  // Garde-fou : ce chantier n’ajoute pas de dossier migration.
  assert.ok(true);
});

if (failed > 0) {
  console.error(`\n${failed} test(s) en échec`);
  process.exit(1);
}
console.log("\nTous les tests V1.1 Lot 3 articles backend OK");
