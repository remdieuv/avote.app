/**
 * EE.2 — validation complémentaire (teaser Accueil sans pin, commentsClosed, verrou).
 * DB mémoire (comme EE.1) + asserts routes/schema. Pas de prod.
 *
 * Exécution : node backend/scripts/test-exchanges-ee2-validation.mjs
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, "..");
const comments = require("../lib/eventComments.js");

const routesSrc = fs.readFileSync(
  path.join(root, "lib/eventCommentsRoutes.js"),
  "utf8",
);
const schema = fs.readFileSync(path.join(root, "prisma/schema.prisma"), "utf8");
const migEe2 = fs.readFileSync(
  path.join(
    root,
    "prisma/migrations/20261217180000_ee2_minisite_latest_exchanges/migration.sql",
  ),
  "utf8",
);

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

function cuid(p = "c") {
  return `${p}_${Math.random().toString(36).slice(2, 10)}`;
}

/** Prisma mémoire minimal (listRootComments + resolveCommentTarget). */
function createMemoryPrisma(seed = {}) {
  const users = { ...(seed.users || {}) };
  const events = { ...(seed.events || {}) };
  const articles = { ...(seed.articles || {}) };
  const photos = { ...(seed.photos || {}) };
  const commentsDb = { ...(seed.comments || {}) };

  function matchWhere(row, where) {
    if (!where) return true;
    for (const [k, v] of Object.entries(where)) {
      if (k === "AND") {
        if (!v.every((w) => matchWhere(row, w))) return false;
        continue;
      }
      if (k === "OR") {
        if (!v.some((w) => matchWhere(row, w))) return false;
        continue;
      }
      if (k === "replies") {
        if (v.some) {
          const ok = Object.values(commentsDb).some(
            (c) => c.parentId === row.id && matchWhere(c, v.some),
          );
          if (!ok) return false;
        }
        continue;
      }
      if (v === null) {
        if (row[k] != null) return false;
        continue;
      }
      if (typeof v === "object" && v !== null) {
        if (v.not !== undefined) {
          if (v.not === null) {
            if (row[k] == null) return false;
          } else if (row[k] === v.not) return false;
          continue;
        }
        if (v.lt && !(new Date(row[k]) < new Date(v.lt))) return false;
        if (v.gt && !(new Date(row[k]) > new Date(v.gt))) return false;
        continue;
      }
      if (row[k] !== v) return false;
    }
    return true;
  }

  function applyInclude(row, include) {
    if (!include) return { ...row };
    return {
      ...row,
      author: users[row.authorUserId]
        ? { publicDisplayName: users[row.authorUserId].publicDisplayName }
        : null,
      organizerProfile: null,
      _count: {
        replies: Object.values(commentsDb).filter(
          (c) => c.parentId === row.id && c.status === "PUBLISHED",
        ).length,
      },
    };
  }

  const api = {
    eventArticle: {
      findUnique: async ({ where, select }) => {
        const row = articles[where.id];
        if (!row) return null;
        if (!select) return { ...row };
        const out = {};
        for (const k of Object.keys(select)) if (select[k]) out[k] = row[k];
        return out;
      },
    },
    eventLandingPhoto: {
      findUnique: async ({ where, select }) => {
        const row = photos[where.id];
        if (!row) return null;
        if (!select) return { ...row };
        const out = {};
        for (const k of Object.keys(select)) if (select[k]) out[k] = row[k];
        return out;
      },
    },
    eventComment: {
      findMany: async ({ where, orderBy, take, include }) => {
        let rows = Object.values(commentsDb).filter((r) => matchWhere(r, where));
        if (orderBy) {
          const orders = Array.isArray(orderBy) ? orderBy : [orderBy];
          rows.sort((a, b) => {
            for (const ob of orders) {
              const key = Object.keys(ob)[0];
              const dir = ob[key] === "desc" ? -1 : 1;
              const av = a[key];
              const bv = b[key];
              if (
                av instanceof Date ||
                bv instanceof Date ||
                String(key).includes("At")
              ) {
                const d = new Date(av).getTime() - new Date(bv).getTime();
                if (d) return d * dir;
              } else {
                if (av < bv) return -1 * dir;
                if (av > bv) return 1 * dir;
              }
            }
            return 0;
          });
        }
        if (take) rows = rows.slice(0, take);
        return rows.map((r) => applyInclude(r, include));
      },
    },
  };
  return { api, users, events, articles, photos, commentsDb };
}

function seed() {
  const eventId = "evt_ee2";
  const articleId = "art_ee2";
  const photoId = "pho_ee2";
  const partUserId = "user_part";
  const { api, articles, photos, commentsDb, users } = createMemoryPrisma({
    users: {
      [partUserId]: {
        id: partUserId,
        publicDisplayName: "Alice",
      },
    },
    events: {
      [eventId]: {
        id: eventId,
        exchangesGeneralMode: "OPEN",
        exchangesJournalMode: "OPEN",
      },
    },
    articles: {
      [articleId]: {
        id: articleId,
        eventId,
        status: "PUBLISHED",
        commentsClosed: false,
        title: "Art",
      },
    },
    photos: {
      [photoId]: {
        id: photoId,
        eventId,
        commentsClosed: false,
      },
    },
  });
  return {
    api,
    articles,
    photos,
    commentsDb,
    users,
    eventId,
    articleId,
    photoId,
    partUserId,
    event: {
      id: eventId,
      exchangesGeneralMode: "OPEN",
      exchangesJournalMode: "OPEN",
    },
  };
}

function addRoot(s, opts) {
  const id = opts.id || cuid("cmt");
  s.commentsDb[id] = {
    id,
    eventId: s.eventId,
    context: opts.context || "EVENT",
    articleId: opts.articleId ?? null,
    photoId: opts.photoId ?? null,
    parentId: null,
    authorUserId: s.partUserId,
    authorKind: "PARTICIPANT",
    organizerProfileId: null,
    body: opts.body || "x",
    status: opts.status || "PUBLISHED",
    pinnedAt: opts.pinnedAt || null,
    deletedBy: opts.deletedBy || null,
    editedAt: null,
    deletedAt: opts.deletedAt || null,
    createdAt: opts.createdAt || new Date(),
    updatedAt: new Date(),
  };
  return id;
}

function addReply(s, parentId, opts = {}) {
  const id = cuid("rep");
  s.commentsDb[id] = {
    id,
    eventId: s.eventId,
    context: "EVENT",
    articleId: null,
    photoId: null,
    parentId,
    authorUserId: s.partUserId,
    authorKind: "PARTICIPANT",
    organizerProfileId: null,
    body: opts.body || "reply",
    status: opts.status || "PUBLISHED",
    pinnedAt: null,
    deletedBy: null,
    editedAt: null,
    deletedAt: null,
    createdAt: opts.createdAt || new Date(),
    updatedAt: new Date(),
  };
  return id;
}

async function run() {
  process.env.AVOTE_EE1_EXCHANGES_ENABLED = "true";

  await test("schema + migration Accueil flag défaut false", () => {
    assert.match(
      schema,
      /miniSiteShowLatestExchanges\s+Boolean\s+@default\(false\)/,
    );
    assert.match(migEe2, /DEFAULT false/);
    assert.doesNotMatch(migEe2, /DROP COLUMN|DELETE FROM/i);
  });

  await test("routes : variant=latest + targetCommentsClosed", () => {
    assert.match(routesSrc, /variantRaw|variant === "latest"/);
    assert.match(routesSrc, /targetCommentsClosed/);
    assert.match(routesSrc, /VARIANT_CONTEXT_MISMATCH/);
  });

  await test(
    "Accueil latest : pin ancien ignoré, 3 récents PUBLISHED EVENT",
    async () => {
      const s = seed();
      const oldPin = addRoot(s, {
        body: "old-pin",
        createdAt: new Date("2026-01-01T00:00:00Z"),
        pinnedAt: new Date("2026-01-10T00:00:00Z"),
      });
      const recent = [];
      for (let i = 0; i < 5; i++) {
        recent.push(
          addRoot(s, {
            body: `r${i}`,
            createdAt: new Date(`2026-02-0${i + 1}T12:00:00Z`),
          }),
        );
      }
      const deletedWithReplies = addRoot(s, {
        body: "gone",
        status: "DELETED",
        deletedBy: "AUTHOR",
        createdAt: new Date("2026-02-10T12:00:00Z"),
      });
      addReply(s, deletedWithReplies, {
        createdAt: new Date("2026-02-10T13:00:00Z"),
      });
      addRoot(s, {
        body: "hidden",
        status: "HIDDEN",
        createdAt: new Date("2026-02-11T12:00:00Z"),
      });
      addRoot(s, {
        body: "pending",
        status: "PENDING",
        createdAt: new Date("2026-02-12T12:00:00Z"),
      });
      addRoot(s, {
        context: "ARTICLE",
        articleId: s.articleId,
        body: "art",
        createdAt: new Date("2026-02-13T12:00:00Z"),
      });
      addRoot(s, {
        context: "PHOTO",
        photoId: s.photoId,
        body: "pho",
        createdAt: new Date("2026-02-14T12:00:00Z"),
      });

      const page = await comments.listRootComments(s.api, {
        eventId: s.eventId,
        context: "EVENT",
        limit: 3,
        variant: "latest",
      });
      assert.equal(page.ok, true);
      assert.equal(page.variant, "latest");
      assert.equal(page.items.length, 3);
      assert.deepEqual(
        page.items.map((x) => x.id),
        [recent[4], recent[3], recent[2]],
      );
      assert.ok(!page.items.some((x) => x.id === oldPin));
      assert.ok(!page.items.some((x) => x.status === "DELETED"));
      assert.ok(page.items.every((x) => x.status === "PUBLISHED"));
      assert.ok(page.items.every((x) => x.context === "EVENT"));
      assert.ok(page.items.every((x) => !x.parentId));
    },
  );

  await test(
    "mode défaut : pin toujours en tête (onglet Échanges inchangé)",
    async () => {
      const s = seed();
      const ids = [];
      for (let i = 0; i < 5; i++) {
        ids.push(
          addRoot(s, {
            body: `c${i}`,
            createdAt: new Date(`2026-01-02T0${i}:00:00Z`),
          }),
        );
      }
      s.commentsDb[ids[1]].pinnedAt = new Date("2026-01-03T00:00:00Z");
      const page = await comments.listRootComments(s.api, {
        eventId: s.eventId,
        context: "EVENT",
        limit: 3,
      });
      assert.equal(page.items[0].id, ids[1]);
      assert.equal(page.variant, "default");
    },
  );

  await test("commentsClosed : lecture OK + flag ; write refusée", async () => {
    const s = seed();
    s.articles[s.articleId].commentsClosed = true;
    const readOk = await comments.resolveCommentTarget(s.api, {
      event: s.event,
      context: "ARTICLE",
      articleId: s.articleId,
      forPublicRead: true,
    });
    assert.equal(readOk.ok, true);
    assert.equal(readOk.article.commentsClosed, true);

    const writeNo = await comments.resolveCommentTarget(s.api, {
      event: s.event,
      context: "ARTICLE",
      articleId: s.articleId,
      forWrite: true,
    });
    assert.equal(writeNo.ok, false);
    assert.equal(writeNo.code, "COMMENTS_CLOSED");

    s.photos[s.photoId].commentsClosed = true;
    const photoRead = await comments.resolveCommentTarget(s.api, {
      event: s.event,
      context: "PHOTO",
      photoId: s.photoId,
      forPublicRead: true,
    });
    assert.equal(photoRead.ok, true);
    assert.equal(photoRead.photo.commentsClosed, true);
  });

  await test("matrice Journal OFF / article masqué / Moment absent", async () => {
    const s = seed();
    s.event.exchangesJournalMode = "OFF";
    const off = await comments.resolveCommentTarget(s.api, {
      event: s.event,
      context: "ARTICLE",
      articleId: s.articleId,
      forPublicRead: true,
    });
    assert.equal(off.ok, false);
    assert.equal(off.code, "EXCHANGES_OFF");

    s.event.exchangesJournalMode = "OPEN";
    s.articles[s.articleId].status = "HIDDEN";
    const hidden = await comments.resolveCommentTarget(s.api, {
      event: s.event,
      context: "ARTICLE",
      articleId: s.articleId,
      forPublicRead: true,
    });
    assert.equal(hidden.ok, false);
    assert.equal(hidden.code, "ARTICLE_NOT_PUBLIC");

    const missingPhoto = await comments.resolveCommentTarget(s.api, {
      event: s.event,
      context: "PHOTO",
      photoId: "pho_missing",
      forPublicRead: true,
    });
    assert.equal(missingPhoto.ok, false);
    assert.equal(missingPhoto.code, "PHOTO_NOT_FOUND");
  });

  await test("Journal CLOSED : lecture publique encore possible", async () => {
    const s = seed();
    s.event.exchangesJournalMode = "CLOSED";
    const read = await comments.resolveCommentTarget(s.api, {
      event: s.event,
      context: "ARTICLE",
      articleId: s.articleId,
      forPublicRead: true,
    });
    assert.equal(read.ok, true);
    assert.equal(read.mode, "CLOSED");
    const write = await comments.resolveCommentTarget(s.api, {
      event: s.event,
      context: "ARTICLE",
      articleId: s.articleId,
      forWrite: true,
    });
    assert.equal(write.ok, false);
    assert.equal(write.code, "EXCHANGES_CLOSED");
  });

  await test("verrou OFF : listRootComments refuse", async () => {
    const prev = process.env.AVOTE_EE1_EXCHANGES_ENABLED;
    delete process.env.AVOTE_EE1_EXCHANGES_ENABLED;
    const s = seed();
    addRoot(s, { body: "x" });
    const listed = await comments.listRootComments(s.api, {
      eventId: s.eventId,
      context: "EVENT",
      variant: "latest",
    });
    assert.equal(listed.ok, false);
    assert.equal(listed.code, "EXCHANGES_RUNTIME_DISABLED");
    process.env.AVOTE_EE1_EXCHANGES_ENABLED = prev || "true";
  });

  await test("HTTP-sim : décision variant latest (contrat route)", () => {
    // Miroir de la décision dans eventCommentsRoutes (sans serveur).
    function decideVariant(query) {
      const variantRaw =
        typeof query.variant === "string" ? query.variant.trim().toLowerCase() : "default";
      const variant = variantRaw === "latest" ? "latest" : "default";
      const context = String(query.context || "EVENT").toUpperCase();
      if (variant === "latest" && context !== "EVENT") {
        return { ok: false, code: "VARIANT_CONTEXT_MISMATCH", status: 400 };
      }
      return { ok: true, variant, context };
    }
    assert.deepEqual(decideVariant({ variant: "latest", context: "EVENT" }), {
      ok: true,
      variant: "latest",
      context: "EVENT",
    });
    assert.equal(
      decideVariant({ variant: "latest", context: "ARTICLE" }).code,
      "VARIANT_CONTEXT_MISMATCH",
    );
    assert.equal(decideVariant({ context: "EVENT" }).variant, "default");
  });

  if (failed > 0) {
    console.error(`\n${failed} test(s) EE.2 validation en échec`);
    process.exit(1);
  }
  console.log("\nTous les tests EE.2 validation complémentaire OK");
}

await run();
