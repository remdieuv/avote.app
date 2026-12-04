/**
 * AV-216 — Moments (EventLandingPhoto) dans le Journal public + journalPreview.
 * Exécution : node backend/scripts/test-mini-site-journal-moments.mjs
 */
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const {
  buildMinisiteJournal,
  mapPublicJournalMoment,
  shouldIncludeJournalMoments,
} = require("../lib/miniSiteJournal.js");
const { buildLandingFeedItems } = require("../lib/landingFeed.js");

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");
const server = readFileSync(join(root, "server.js"), "utf8");

let failed = 0;
/** @param {string} name @param {() => void | Promise<void>} fn */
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

const PHOTO = {
  id: "ph1",
  url: "https://res.cloudinary.com/x/lp-1.jpg",
  cloudinaryPublicId: "avote/events/e/lp-1",
  caption: "  Café entre habitants  ",
  createdAt: new Date("2026-12-04T14:50:15.599Z"),
};

/**
 * @param {{ photos?: object[]; messages?: object[]; articles?: object[]; polls?: object[] }} [rows]
 */
function makeDb(rows = {}) {
  const calls = { photo: 0, photoWhere: null };
  const db = {
    eventLandingMessage: { findMany: async () => rows.messages || [] },
    eventArticle: { findMany: async () => rows.articles || [] },
    poll: { findMany: async () => rows.polls || [] },
    eventLandingPhoto: {
      findMany: async ({ where, select }) => {
        calls.photo += 1;
        calls.photoWhere = where;
        assert.equal(select.cloudinaryPublicId, true);
        assert.equal(select.caption, true);
        return rows.photos || [];
      },
    },
  };
  return { db, calls };
}

const ctx = { slug: "demo" };

await test("pendant l’événement : Moment présent (même si conservation désactivée)", async () => {
  const { db, calls } = makeDb({ photos: [PHOTO] });
  const built = await buildMinisiteJournal(
    db,
    { id: "e1", isLiveConsumed: true, liveState: "voting", landingKeepPhotosAfter: false },
    ctx,
  );
  assert.equal(calls.photo, 1);
  assert.deepEqual(calls.photoWhere, { eventId: "e1" });
  assert.equal(built.items.length, 1);
  const item = built.items[0];
  assert.equal(item.type, "photo");
  assert.equal(item.id, "photo:ph1");
  assert.equal(item.occurredAt, "2026-12-04T14:50:15.599Z");
  assert.deepEqual(item.photo, {
    id: "ph1",
    url: PHOTO.url,
    caption: "Café entre habitants",
    createdAt: "2026-12-04T14:50:15.599Z",
  });
});

await test("après clôture + conservation activée : Moment présent", async () => {
  for (const keep of [true, undefined, null]) {
    const { db } = makeDb({ photos: [PHOTO] });
    const built = await buildMinisiteJournal(
      db,
      { id: "e1", liveState: "finished", isLocked: true, landingKeepPhotosAfter: keep },
      ctx,
    );
    assert.equal(built.items.filter((i) => i.type === "photo").length, 1, `keep=${keep}`);
  }
});

await test("après clôture + conservation désactivée : Moment masqué, pas de requête", async () => {
  const { db, calls } = makeDb({
    photos: [PHOTO],
    messages: [
      { id: "m1", title: "News", body: "b", imageUrl: null, createdAt: new Date("2026-12-01T10:00:00Z") },
    ],
  });
  const built = await buildMinisiteJournal(
    db,
    { id: "e1", liveState: "FINISHED", landingKeepPhotosAfter: false },
    ctx,
  );
  assert.equal(calls.photo, 0);
  assert.equal(built.items.some((i) => i.type === "photo"), false);
  assert.equal(built.items.length, 1);
  assert.equal(built.items[0].type, "news");
});

await test("shouldIncludeJournalMoments aligné sur la règle du fil hybride", () => {
  const cases = [
    [{ liveState: "draft", landingKeepPhotosAfter: false }, true],
    [{ liveState: "voting", landingKeepPhotosAfter: false }, true],
    [{ liveState: "finished", landingKeepPhotosAfter: true }, true],
    [{ liveState: "finished" }, true],
    [{ liveState: "finished", landingKeepPhotosAfter: false }, false],
  ];
  for (const [event, expected] of cases) {
    assert.equal(shouldIncludeJournalMoments(event), expected, JSON.stringify(event));
    const feed = buildLandingFeedItems({
      event,
      photos: [{ id: "p", url: "u", createdAt: new Date() }],
      afterLive: String(event.liveState).toLowerCase() === "finished",
    });
    assert.equal(feed.some((i) => i.type === "photo"), expected, `feed ${JSON.stringify(event)}`);
  }
});

await test("protection médias : resolveMediaUrl reçoit url + cloudinaryPublicId", async () => {
  const seen = [];
  const { db } = makeDb({
    photos: [{ ...PHOTO, url: "protected://avote/events/e/lp-1" }],
  });
  const built = await buildMinisiteJournal(
    db,
    { id: "e1", liveState: "finished", landingKeepPhotosAfter: true },
    {
      slug: "demo",
      resolveMediaUrl: (u, publicId) => {
        seen.push([u, publicId]);
        return `https://signed.example/${publicId}`;
      },
    },
  );
  assert.deepEqual(seen, [["protected://avote/events/e/lp-1", "avote/events/e/lp-1"]]);
  assert.equal(built.items[0].photo.url, "https://signed.example/avote/events/e/lp-1");
  assert.doesNotMatch(JSON.stringify(built.items), /protected:\/\//);
});

await test("Moment non livrable (URL non résolue) : ignoré", () => {
  assert.equal(mapPublicJournalMoment(PHOTO, { resolveMediaUrl: () => null }), null);
  const m = mapPublicJournalMoment({ ...PHOTO, caption: "   " });
  assert.equal(m.caption, null);
});

await test("tri chronologique : Moments mêlés aux actualités, articles et auto", async () => {
  const { db } = makeDb({
    photos: [
      { ...PHOTO, id: "ph-new", createdAt: new Date("2026-12-04T15:00:00Z") },
      { ...PHOTO, id: "ph-mid", createdAt: new Date("2026-12-02T09:00:00Z") },
    ],
    messages: [
      { id: "m1", title: "News", body: "b", imageUrl: null, createdAt: new Date("2026-12-03T10:00:00Z") },
    ],
    articles: [
      {
        id: "a1",
        title: "Article",
        dek: null,
        bodyText: "t",
        status: "PUBLISHED",
        coverUrl: null,
        coverCloudinaryPublicId: null,
        publishedAt: new Date("2026-12-02T12:00:00Z"),
        createdAt: new Date("2026-11-01T10:00:00Z"),
      },
    ],
    polls: [
      {
        id: "p1",
        title: "T",
        question: "Q ?",
        type: "YES_NO",
        status: "CLOSED",
        leadEnabled: false,
        landingResultHidden: false,
        quizRevealed: false,
        createdAt: new Date("2026-12-01T08:00:00Z"),
        updatedAt: new Date("2026-12-01T09:00:00Z"),
        options: [
          { id: "y", label: "Oui", order: 0, isCorrect: false },
          { id: "n", label: "Non", order: 1, isCorrect: false },
        ],
        votes: [{ optionId: "y", voterSessionId: "v1" }],
      },
    ],
  });
  const built = await buildMinisiteJournal(
    db,
    { id: "e1", consultationMode: "LIVE", isLiveConsumed: true, liveState: "finished", landingKeepPhotosAfter: true },
    ctx,
  );
  assert.deepEqual(
    built.items.map((i) => i.id),
    [
      "photo:ph-new",
      "news:m1",
      "article:a1",
      "photo:ph-mid",
      "auto_result:p1",
      "auto_question:p1",
    ],
  );
  assert.equal(built.totalCount, 6);
});

await test("aperçu Accueil (limit 3) : Moment récent inclus, totalCount complet", async () => {
  const { db } = makeDb({
    photos: [{ ...PHOTO, createdAt: new Date("2026-12-04T15:00:00Z") }],
    messages: [1, 2, 3].map((n) => ({
      id: `m${n}`,
      title: `N${n}`,
      body: "b",
      imageUrl: null,
      createdAt: new Date(`2026-12-0${n}T10:00:00Z`),
    })),
  });
  const built = await buildMinisiteJournal(
    db,
    { id: "e1", liveState: "finished", landingKeepPhotosAfter: true },
    { slug: "demo", limit: 3 },
  );
  assert.deepEqual(built.items.map((i) => i.id), ["photo:ph1", "news:m3", "news:m2"]);
  assert.equal(built.totalCount, 4);
});

await test("non-régression : autres types inchangés, pas de données de like exposées", async () => {
  const { db } = makeDb({
    photos: [PHOTO],
    messages: [
      { id: "m1", title: null, body: "x", imageUrl: null, createdAt: new Date("2026-12-01T10:00:00Z") },
    ],
  });
  const built = await buildMinisiteJournal(db, { id: "e1", liveState: "voting" }, ctx);
  const news = built.items.find((i) => i.type === "news");
  assert.equal(news.news.title, "Actualité");
  assert.equal(news.news.sharePath, "/e/demo/journal/m1");
  const photo = built.items.find((i) => i.type === "photo");
  assert.equal("likeCount" in photo.photo, false);
  assert.equal("likedByMe" in photo.photo, false);
  assert.equal("cloudinaryPublicId" in photo.photo, false);
});

await test("server : route Journal charge landingKeepPhotosAfter ; journalPreview via buildMinisiteJournal", () => {
  const gate = server.slice(
    server.indexOf("async function resolveMinisiteJournalAccess"),
    server.indexOf('"/events/slug/:slug/landing/journal"'),
  );
  assert.match(gate, /landingKeepPhotosAfter:\s*true/);
  assert.match(gate, /mediaProtectionEnabled:\s*true/);
  assert.match(server, /journalPreview:\s*event\.miniSiteTabJournal[\s\S]{0,80}buildMinisiteJournal/);
});

if (failed > 0) {
  console.error(`\n${failed} test(s) échoué(s)`);
  process.exit(1);
}
console.log("\nTous les tests AV-216 Moments Journal backend OK");
