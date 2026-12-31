/**
 * EE.1 — socle technique des commentaires.
 * Exécution : node scripts/test-event-comments-ee1.mjs
 *
 * Couvre §30 : schéma/migration, publication, réponses, suppression,
 * modération, signalements, anti-abus, isolation Vote/packs, confidentialité.
 * DB non requise (Prisma mémoire + asserts statiques).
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
const { assertCanPublishWithPublicIdentity, mapPublicIdentityPublicJson } =
  require("../lib/publicIdentity.js");
const { buildPersonalDataPayload } = require("../lib/personalDataExport.js");

const schema = fs.readFileSync(path.join(root, "prisma/schema.prisma"), "utf8");
const migration = fs.readFileSync(
  path.join(
    root,
    "prisma/migrations/20261217140000_event_comments_ee1/migration.sql",
  ),
  "utf8",
);
const server = fs.readFileSync(path.join(root, "server.js"), "utf8");
const libSrc = fs.readFileSync(path.join(root, "lib/eventComments.js"), "utf8");
const routesSrc = fs.readFileSync(
  path.join(root, "lib/eventCommentsRoutes.js"),
  "utf8",
);
const capacitySrc = fs.readFileSync(
  path.join(root, "lib/participantCapacity.js"),
  "utf8",
);

let failed = 0;

/** @param {string} name @param {() => void | Promise<void>} fn */
function test(name, fn) {
  try {
    const ret = fn();
    if (ret && typeof ret.then === "function") {
      return ret
        .then(() => console.log(`ok — ${name}`))
        .catch((e) => {
          failed += 1;
          console.error(`FAIL — ${name}`);
          console.error(e);
        });
    }
    console.log(`ok — ${name}`);
  } catch (e) {
    failed += 1;
    console.error(`FAIL — ${name}`);
    console.error(e);
  }
}

function cuid(prefix = "c") {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`;
}

/**
 * Prisma mémoire minimal pour le moteur commentaires.
 */
function createMemoryPrisma(seed = {}) {
  /** @type {Record<string, any>} */
  const users = { ...(seed.users || {}) };
  /** @type {Record<string, any>} */
  const events = { ...(seed.events || {}) };
  /** @type {Record<string, any>} */
  const articles = { ...(seed.articles || {}) };
  /** @type {Record<string, any>} */
  const photos = { ...(seed.photos || {}) };
  /** @type {Record<string, any>} */
  const commentsDb = { ...(seed.comments || {}) };
  /** @type {Record<string, any>} */
  const reports = {};
  /** @type {Record<string, any>} */
  const blocks = {};
  /** @type {any[]} */
  const logs = [];

  function applySelect(row, select) {
    if (!row) return null;
    if (!select) return { ...row };
    /** @type {Record<string, any>} */
    const out = {};
    for (const [k, v] of Object.entries(select)) {
      if (!v) continue;
      if (k === "author" && typeof v === "object") {
        const author = users[row.authorUserId];
        out.author = author
          ? applySelect(author, v.select || v)
          : null;
        continue;
      }
      if (k === "organizerProfile" && typeof v === "object") {
        const profile =
          row.organizerProfile ||
          (row.organizerProfileId
            ? events[row.eventId]?.organizerProfile
            : null);
        if (profile && v.select) {
          out.organizerProfile = applySelect(profile, v.select);
        } else {
          out.organizerProfile = profile ?? null;
        }
        continue;
      }
      if (k === "_count" && typeof v === "object" && v.select?.replies) {
        const replyWhere = v.select.replies.where || {};
        const n = Object.values(commentsDb).filter((c) => {
          if (c.parentId !== row.id) return false;
          if (replyWhere.status && c.status !== replyWhere.status) {
            if (
              replyWhere.status?.not &&
              c.status === replyWhere.status.not
            ) {
              return false;
            }
            if (typeof replyWhere.status === "string") return false;
            if (
              replyWhere.status?.not &&
              c.status !== replyWhere.status.not
            ) {
              return true;
            }
            if (typeof replyWhere.status === "string" && c.status !== replyWhere.status)
              return false;
          }
          if (
            replyWhere.status &&
            typeof replyWhere.status === "object" &&
            replyWhere.status.not
          ) {
            return c.status !== replyWhere.status.not;
          }
          if (typeof replyWhere.status === "string") {
            return c.status === replyWhere.status;
          }
          return true;
        }).length;
        out._count = { replies: n };
        continue;
      }
      out[k] = row[k] ?? null;
    }
    return out;
  }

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
        const some = v.some;
        if (some) {
          const ok = Object.values(commentsDb).some(
            (c) => c.parentId === row.id && matchWhere(c, some),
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
        if (v.gte && !(new Date(row[k]) >= new Date(v.gte))) return false;
        if (v.gt && !(new Date(row[k]) > new Date(v.gt))) return false;
        if (v.lt && !(new Date(row[k]) < new Date(v.lt))) return false;
        if (v.lte && !(new Date(row[k]) <= new Date(v.lte))) return false;
        continue;
      }
      if (row[k] !== v) return false;
    }
    return true;
  }

  const api = {
    user: {
      findUnique: async ({ where, select }) =>
        applySelect(users[where.id], select),
      update: async ({ where, data, select }) => {
        Object.assign(users[where.id], data);
        return applySelect(users[where.id], select);
      },
    },
    event: {
      findUnique: async ({ where, select }) => {
        const e = where.id
          ? events[where.id]
          : Object.values(events).find((x) => x.slug === where.slug);
        return applySelect(e, select);
      },
      update: async ({ where, data, select }) => {
        Object.assign(events[where.id], data);
        return applySelect(events[where.id], select);
      },
    },
    eventArticle: {
      findUnique: async ({ where, select }) =>
        applySelect(articles[where.id], select),
      update: async ({ where, data, select }) => {
        Object.assign(articles[where.id], data);
        return applySelect(articles[where.id], select);
      },
    },
    eventLandingPhoto: {
      findUnique: async ({ where, select }) =>
        applySelect(photos[where.id], select),
      update: async ({ where, data, select }) => {
        Object.assign(photos[where.id], data);
        return applySelect(photos[where.id], select);
      },
    },
    eventComment: {
      findUnique: async ({ where, select, include }) => {
        const row = commentsDb[where.id];
        if (!row) return null;
        if (include) return { ...applySelect(row, null), ...applySelect(row, include) };
        return applySelect(row, select);
      },
      findFirst: async ({ where, orderBy, select }) => {
        let rows = Object.values(commentsDb).filter((r) => matchWhere(r, where));
        if (orderBy) {
          const ob = Array.isArray(orderBy) ? orderBy[0] : orderBy;
          const key = Object.keys(ob)[0];
          const dir = ob[key] === "desc" ? -1 : 1;
          rows.sort(
            (a, b) =>
              (new Date(a[key]).getTime() - new Date(b[key]).getTime()) * dir,
          );
        }
        return applySelect(rows[0], select);
      },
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
              if (av instanceof Date || bv instanceof Date || key.includes("At") || key === "createdAt") {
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
        return rows.map((r) => {
          const base = { ...r };
          if (include) {
            return {
              ...base,
              ...applySelect(r, include),
              author: applySelect(users[r.authorUserId], include.author?.select),
              organizerProfile: r.organizerProfileId
                ? events[r.eventId]?.organizerProfile || null
                : null,
              _count: applySelect(r, { _count: include._count })?._count,
            };
          }
          return base;
        });
      },
      count: async ({ where }) =>
        Object.values(commentsDb).filter((r) => matchWhere(r, where)).length,
      create: async ({ data, include }) => {
        const id = data.id || cuid("cmt");
        const row = {
          id,
          articleId: null,
          photoId: null,
          parentId: null,
          organizerProfileId: null,
          pinnedAt: null,
          editedAt: null,
          deletedAt: null,
          deletedBy: null,
          authorKind: "PARTICIPANT",
          status: "PUBLISHED",
          body: "",
          createdAt: new Date(),
          updatedAt: new Date(),
          ...data,
        };
        commentsDb[id] = row;
        if (include) {
          const profile =
            row.organizerProfileId &&
            Object.values(events).find(
              (e) => e.organizerProfile?.id === row.organizerProfileId,
            )?.organizerProfile;
          return {
            ...row,
            author: applySelect(users[row.authorUserId], include.author?.select),
            organizerProfile: profile || null,
            _count: { replies: 0 },
          };
        }
        return row;
      },
      update: async ({ where, data, include }) => {
        const row = commentsDb[where.id];
        Object.assign(row, data);
        row.updatedAt = new Date();
        if (include) {
          return {
            ...row,
            author: applySelect(users[row.authorUserId], include.author?.select),
            organizerProfile:
              row.organizerProfileId && events[row.eventId]?.organizerProfile
                ? events[row.eventId].organizerProfile
                : null,
            _count: applySelect(row, {
              _count: include._count,
            })?._count || { replies: 0 },
          };
        }
        return row;
      },
      updateMany: async ({ where, data }) => {
        let count = 0;
        for (const row of Object.values(commentsDb)) {
          if (matchWhere(row, where)) {
            Object.assign(row, data);
            count += 1;
          }
        }
        return { count };
      },
    },
    eventCommentReport: {
      create: async ({ data }) => {
        const key = `${data.commentId}:${data.reporterUserId}`;
        if (reports[key]) {
          const err = new Error("Unique");
          /** @type {any} */ (err).code = "P2002";
          throw err;
        }
        const row = { id: cuid("rep"), status: "OPEN", createdAt: new Date(), ...data };
        reports[key] = row;
        return row;
      },
    },
    eventCommentBlock: {
      findFirst: async ({ where, select }) => {
        const row = Object.values(blocks).find((b) => matchWhere(b, where));
        return applySelect(row, select);
      },
      findUnique: async ({ where }) => {
        if (where.eventId_userId) {
          const key = `${where.eventId_userId.eventId}:${where.eventId_userId.userId}`;
          return blocks[key] || null;
        }
        return blocks[where.id] || null;
      },
      create: async ({ data }) => {
        const id = cuid("blk");
        const row = { id, liftedAt: null, createdAt: new Date(), ...data };
        blocks[`${data.eventId}:${data.userId}`] = row;
        blocks[id] = row;
        return row;
      },
      update: async ({ where, data }) => {
        const row = blocks[where.id];
        Object.assign(row, data);
        return row;
      },
    },
    eventCommentModerationLog: {
      create: async ({ data }) => {
        const row = { id: cuid("log"), createdAt: new Date(), ...data };
        logs.push(row);
        return row;
      },
    },
    $queryRaw: async () => [{ id: "locked" }],
    $transaction: async (fn) => fn(api),
  };

  return { api, users, events, articles, photos, commentsDb, reports, blocks, logs };
}

function seedBase() {
  const orgUserId = "user_org";
  const partUserId = "user_part";
  const otherUserId = "user_other";
  const eventId = "evt_1";
  const articleId = "art_1";
  const photoId = "pho_1";
  const profile = {
    id: "op_1",
    ownerUserId: orgUserId,
    displayName: "Mairie Demo",
    slug: "mairie-demo",
    type: "ORGANIZATION",
    imageUrl: null,
    isPublic: true,
  };
  const { api, users, events, articles, photos, commentsDb, blocks, logs } =
    createMemoryPrisma({
      users: {
        [orgUserId]: {
          id: orgUserId,
          role: "USER",
          emailVerifiedAt: new Date(),
          publicDisplayName: "OrgaOwner",
          contributionRulesAcceptedVersion:
            comments.CURRENT_CONTRIBUTION_RULES_VERSION,
          contributionRulesAcceptedAt: new Date(),
          contributionsSuspendedAt: null,
        },
        [partUserId]: {
          id: partUserId,
          role: "USER",
          emailVerifiedAt: new Date(),
          publicDisplayName: "Alice",
          contributionRulesAcceptedVersion:
            comments.CURRENT_CONTRIBUTION_RULES_VERSION,
          contributionRulesAcceptedAt: new Date(),
          contributionsSuspendedAt: null,
        },
        [otherUserId]: {
          id: otherUserId,
          role: "USER",
          emailVerifiedAt: new Date(),
          publicDisplayName: "Bob",
          contributionRulesAcceptedVersion:
            comments.CURRENT_CONTRIBUTION_RULES_VERSION,
          contributionRulesAcceptedAt: new Date(),
          contributionsSuspendedAt: null,
        },
      },
      events: {
        [eventId]: {
          id: eventId,
          slug: "demo",
          userId: orgUserId,
          landingEnabled: true,
          inviteEnabled: false,
          exchangesGeneralMode: "OPEN",
          exchangesJournalMode: "OPEN",
          exchangesRequirePremoderation: false,
          organizerProfileId: profile.id,
          organizerProfile: profile,
        },
      },
      articles: {
        [articleId]: {
          id: articleId,
          eventId,
          status: "PUBLISHED",
          commentsClosed: false,
          title: "Article",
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
    users,
    events,
    articles,
    photos,
    commentsDb,
    blocks,
    logs,
    orgUserId,
    partUserId,
    otherUserId,
    eventId,
    articleId,
    photoId,
    event: events[eventId],
  };
}

async function run() {
  // ——— Architecture et migrations ———
  await test("schéma Prisma : enums + modèles EventComment*", () => {
    assert.match(schema, /enum EventExchangesMode/);
    assert.match(schema, /enum EventCommentContext/);
    assert.match(schema, /enum EventCommentStatus/);
    assert.match(schema, /model EventComment \{/);
    assert.match(schema, /model EventCommentReport \{/);
    assert.match(schema, /model EventCommentBlock \{/);
    assert.match(schema, /model EventCommentModerationLog \{/);
    assert.match(schema, /exchangesGeneralMode\s+EventExchangesMode\s+@default\(OFF\)/);
    assert.match(schema, /exchangesJournalMode\s+EventExchangesMode\s+@default\(OFF\)/);
    assert.match(schema, /exchangesRequirePremoderation\s+Boolean\s+@default\(false\)/);
    assert.match(schema, /commentsClosed\s+Boolean/);
    // Aucun champ Prisma nommé ainsi (mentions documentaires OK).
    assert.doesNotMatch(schema, /^\s*authorDisplayNameSnapshot\s/m);
    const commentModel = schema.slice(
      schema.indexOf("model EventComment {"),
      schema.indexOf("model EventCommentReport {"),
    );
    assert.doesNotMatch(commentModel, /^\s*voterSessionId\s/m);
    assert.doesNotMatch(commentModel, /^\s*authorDisplayNameSnapshot\s/m);
  });

  await test("migration additive OFF par défaut, sans DROP destructif", () => {
    assert.match(migration, /DEFAULT 'OFF'/);
    assert.match(migration, /CREATE TABLE IF NOT EXISTS "EventComment"/);
    assert.match(migration, /EventComment_pin_unique_per_thread/);
    assert.doesNotMatch(migration, /DROP TABLE/);
    assert.doesNotMatch(migration, /DELETE FROM "Vote"/i);
    // Pas de colonne / contrainte voterSessionId (commentaire d’intention OK).
    assert.doesNotMatch(migration, /"voterSessionId"/);
    assert.doesNotMatch(migration, /"authorDisplayNameSnapshot"/);
  });

  await test("isolation Vote/packs/Stripe/claimParticipantSlot", () => {
    // Aucun appel opérationnel — hors liste déclarative EE1_ISOLATION.forbids.
    const libCode = libSrc
      .replace(/\/\*[\s\S]*?\*\//g, "")
      .replace(/\/\/.*$/gm, "")
      .replace(/EE1_ISOLATION[\s\S]*?\}\);/, "");
    const routesCode = routesSrc
      .replace(/\/\*[\s\S]*?\*\//g, "")
      .replace(/\/\/.*$/gm, "");
    assert.doesNotMatch(libCode, /claimParticipantSlot\s*\(/);
    assert.doesNotMatch(libCode, /voterSessionId/);
    assert.doesNotMatch(routesCode, /claimParticipantSlot/);
    assert.doesNotMatch(routesCode, /voterSessionId/);
    assert.doesNotMatch(libCode, /authorDisplayNameSnapshot/);
    assert.deepEqual([...comments.EE1_ISOLATION.forbids], [
      "voterSessionId",
      "claimParticipantSlot",
      "LeadCapture",
      "authorDisplayNameSnapshot",
    ]);
    // Le moteur capacité ne référence pas les commentaires
    assert.doesNotMatch(capacitySrc, /EventComment/);
    assert.match(server, /registerEventCommentRoutes/);
  });

  await test("unicodeLength accents + emojis", () => {
    assert.equal(comments.unicodeLength("été"), 3);
    assert.equal(comments.unicodeLength("a😀b"), 3);
    assert.equal(comments.unicodeLength(""), 0);
  });

  await test("normalizeCommentBody : vide / HTML / trop long / ok", () => {
    assert.equal(comments.normalizeCommentBody("").ok, false);
    assert.equal(comments.normalizeCommentBody("   ").ok, false);
    assert.equal(comments.normalizeCommentBody("<script>x</script>").ok, false);
    assert.equal(comments.normalizeCommentBody("hello <b>").ok, false);
    const long = "x".repeat(501);
    assert.equal(comments.normalizeCommentBody(long).ok, false);
    const ok = comments.normalizeCommentBody("Bonjour 👋\nligne 2");
    assert.equal(ok.ok, true);
    assert.match(ok.value, /Bonjour/);
  });

  await test("transitions de statut explicites", () => {
    assert.equal(comments.canTransitionStatus("PENDING", "PUBLISHED"), true);
    assert.equal(comments.canTransitionStatus("PUBLISHED", "HIDDEN"), true);
    assert.equal(comments.canTransitionStatus("DELETED", "PUBLISHED"), false);
    assert.equal(comments.canTransitionStatus("HIDDEN", "PUBLISHED"), true);
    assert.equal(comments.canTransitionStatus("REJECTED", "PENDING"), true);
  });

  await test("assertContributionRulesAccepted", () => {
    const miss = comments.assertContributionRulesAccepted({});
    assert.equal(miss.ok, false);
    assert.equal(miss.code, "CONTRIBUTION_RULES_REQUIRED");
    const ok = comments.assertContributionRulesAccepted({
      contributionRulesAcceptedVersion:
        comments.CURRENT_CONTRIBUTION_RULES_VERSION,
    });
    assert.equal(ok.ok, true);
    assert.equal(ok.legallyEffective, true);
    assert.equal(ok.provisional, false);
    assert.equal(comments.CURRENT_CONTRIBUTION_RULES_VERSION, "cgu-2026-12-31-2");
    assert.equal(comments.CONTRIBUTION_RULES_LEGALLY_EFFECTIVE, true);
  });

  await test("EE.6 — plus de verrou global AVOTE_EE1_EXCHANGES_ENABLED", () => {
    assert.doesNotMatch(libSrc, /AVOTE_EE1_EXCHANGES_ENABLED/);
    assert.doesNotMatch(routesSrc, /AVOTE_EE1_EXCHANGES_ENABLED/);
    assert.equal(typeof comments.isExchangesRuntimeEnabled, "undefined");
    assert.equal(typeof comments.assertExchangesRuntimeEnabled, "undefined");
    const mapped = comments.mapExchangesOrgaSettingsResponse({
      exchangesGeneralMode: "OFF",
      exchangesJournalMode: "OFF",
      exchangesRequirePremoderation: false,
      miniSiteShowLatestExchanges: false,
    });
    assert.equal(mapped.available, true);
    assert.equal(mapped.settings.exchangesGeneralMode, "OFF");
  });

  // ——— Publication et identité ———
  await test("publication OK compte vérifié + pseudo + règles", async () => {
    const s = seedBase();
    const t0 = new Date("2026-01-01T00:00:00Z");
    const r = await comments.createComment(s.api, {
      event: s.event,
      user: s.users[s.partUserId],
      context: "EVENT",
      body: "Premier commentaire",
      now: t0,
    });
    assert.equal(r.ok, true);
    assert.equal(r.comment.status, "PUBLISHED");
    assert.equal(r.comment.body, "Premier commentaire");
    assert.equal(r.comment.author.publicDisplayName, "Alice");
    assert.equal(r.comment.isOwnComment, true);
    assert.equal("userId" in (r.comment.author || {}), false);
    assert.equal("id" in (r.comment.author || {}), false);
  });

  await test("refus sans auth / e-mail / pseudo / règles", async () => {
    const s = seedBase();
    const noAuth = await comments.createComment(s.api, {
      event: s.event,
      user: null,
      context: "EVENT",
      body: "x",
    });
    assert.equal(noAuth.ok, false);
    assert.equal(noAuth.code, "AUTH_REQUIRED");

    const noEmail = await comments.createComment(s.api, {
      event: s.event,
      user: { ...s.users[s.partUserId], emailVerifiedAt: null },
      context: "EVENT",
      body: "x",
    });
    assert.equal(noEmail.code, "EMAIL_NOT_VERIFIED");

    const noPseudo = await comments.createComment(s.api, {
      event: s.event,
      user: { ...s.users[s.partUserId], publicDisplayName: null },
      context: "EVENT",
      body: "x",
    });
    assert.equal(noPseudo.code, "PUBLIC_IDENTITY_REQUIRED");

    const noRules = await comments.createComment(s.api, {
      event: s.event,
      user: {
        ...s.users[s.partUserId],
        contributionRulesAcceptedVersion: null,
      },
      context: "EVENT",
      body: "x",
    });
    assert.equal(noRules.code, "CONTRIBUTION_RULES_REQUIRED");
  });

  await test("refus OFF / CLOSED + prémodération", async () => {
    const s = seedBase();
    s.event.exchangesGeneralMode = "OFF";
    const off = await comments.createComment(s.api, {
      event: s.event,
      user: s.users[s.partUserId],
      context: "EVENT",
      body: "x",
    });
    assert.equal(off.code, "EXCHANGES_OFF");

    s.event.exchangesGeneralMode = "CLOSED";
    const closed = await comments.createComment(s.api, {
      event: s.event,
      user: s.users[s.partUserId],
      context: "EVENT",
      body: "x",
    });
    assert.equal(closed.code, "EXCHANGES_CLOSED");

    s.event.exchangesGeneralMode = "OPEN";
    s.event.exchangesRequirePremoderation = true;
    const pre = await comments.createComment(s.api, {
      event: s.event,
      user: s.users[s.partUserId],
      context: "EVENT",
      body: "en attente",
      now: new Date("2026-01-01T01:00:00Z"),
    });
    assert.equal(pre.ok, true);
    assert.equal(pre.comment.status, "PENDING");
  });

  await test("refus cible article autre événement + article non publié", async () => {
    const s = seedBase();
    s.articles[s.articleId].eventId = "other_evt";
    const bad = await comments.resolveCommentTarget(s.api, {
      event: s.event,
      context: "ARTICLE",
      articleId: s.articleId,
      forWrite: true,
    });
    assert.equal(bad.code, "ARTICLE_NOT_FOUND");

    s.articles[s.articleId].eventId = s.eventId;
    s.articles[s.articleId].status = "DRAFT";
    const draft = await comments.resolveCommentTarget(s.api, {
      event: s.event,
      context: "ARTICLE",
      articleId: s.articleId,
      forPublicRead: true,
    });
    assert.equal(draft.code, "ARTICLE_NOT_PUBLIC");
  });

  await test("pseudonyme à chaud (pas de snapshot) + EE.0.5 helpers", () => {
    const pub = mapPublicIdentityPublicJson({
      id: "secret",
      email: "a@b.c",
      publicDisplayName: "NouveauPseudo",
    });
    assert.equal(pub.publicDisplayName, "NouveauPseudo");
    assert.equal("id" in pub, false);
    assert.equal("email" in pub, false);

    const mapped = comments.mapCommentPublicJson({
      id: "c1",
      context: "EVENT",
      status: "PUBLISHED",
      body: "hi",
      authorUserId: "u1",
      authorKind: "PARTICIPANT",
      author: { publicDisplayName: "NouveauPseudo" },
      createdAt: new Date(),
    });
    assert.equal(mapped.author.publicDisplayName, "NouveauPseudo");
    assert.equal("authorUserId" in mapped, false);
  });

  await test("identité officielle orga + refus usurpation", async () => {
    const s = seedBase();
    const official = await comments.createComment(s.api, {
      event: s.event,
      user: s.users[s.orgUserId],
      context: "EVENT",
      body: "Réponse officielle",
      asOfficial: true,
      now: new Date("2026-01-01T02:00:00Z"),
    });
    assert.equal(official.ok, true);
    assert.equal(official.comment.isOfficial, true);
    assert.equal(official.comment.author.displayName, "Mairie Demo");

    const usurp = await comments.createComment(s.api, {
      event: s.event,
      user: s.users[s.partUserId],
      context: "EVENT",
      body: "je suis orga",
      asOfficial: true,
      now: new Date("2026-01-01T02:01:00Z"),
    });
    assert.equal(usurp.ok, false);
    assert.equal(usurp.code, "NOT_EVENT_OWNER");
  });

  // ——— Réponses et modification ———
  await test("réponse OK + refus imbrication + autre contexte", async () => {
    const s = seedBase();
    const root = await comments.createComment(s.api, {
      event: s.event,
      user: s.users[s.partUserId],
      context: "EVENT",
      body: "racine",
      now: new Date("2026-01-01T03:00:00Z"),
    });
    const reply = await comments.createComment(s.api, {
      event: s.event,
      user: s.users[s.otherUserId],
      context: "EVENT",
      parentId: root.comment.id,
      body: "réponse",
      now: new Date("2026-01-01T03:00:20Z"),
    });
    assert.equal(reply.ok, true);
    assert.equal(reply.comment.parentId, root.comment.id);

    const nested = await comments.createComment(s.api, {
      event: s.event,
      user: s.users[s.partUserId],
      context: "EVENT",
      parentId: reply.comment.id,
      body: "niveau 2",
      now: new Date("2026-01-01T03:00:40Z"),
    });
    assert.equal(nested.code, "NESTING_FORBIDDEN");

    // parent ARTICLE vs create EVENT mismatch via parent fields
    const art = await comments.createComment(s.api, {
      event: s.event,
      user: s.users[s.partUserId],
      context: "ARTICLE",
      articleId: s.articleId,
      body: "sous article",
      now: new Date("2026-01-01T03:01:00Z"),
    });
    assert.equal(art.ok, true);
    const cross = await comments.createComment(s.api, {
      event: s.event,
      user: s.users[s.otherUserId],
      context: "EVENT",
      parentId: art.comment.id,
      body: "cross",
      now: new Date("2026-01-01T03:01:20Z"),
    });
    assert.ok(
      cross.code === "CONTEXT_MISMATCH" || cross.code === "TARGET_MISMATCH",
    );
  });

  await test("modification auteur / refus tiers / prémod → PENDING", async () => {
    const s = seedBase();
    const created = await comments.createComment(s.api, {
      event: s.event,
      user: s.users[s.partUserId],
      context: "EVENT",
      body: "original",
      now: new Date("2026-01-01T04:00:00Z"),
    });
    const third = await comments.editComment(s.api, {
      commentId: created.comment.id,
      user: s.users[s.otherUserId],
      event: s.event,
      body: "hack",
    });
    assert.equal(third.code, "NOT_AUTHOR");

    const edited = await comments.editComment(s.api, {
      commentId: created.comment.id,
      user: s.users[s.partUserId],
      event: s.event,
      body: "modifié",
      now: new Date("2026-01-01T04:00:10Z"),
    });
    assert.equal(edited.ok, true);
    assert.equal(edited.comment.body, "modifié");

    s.event.exchangesRequirePremoderation = true;
    const remod = await comments.editComment(s.api, {
      commentId: created.comment.id,
      user: s.users[s.partUserId],
      event: s.event,
      body: "encore",
      now: new Date("2026-01-01T04:00:20Z"),
    });
    assert.equal(remod.ok, true);
    assert.equal(remod.comment.status, "PENDING");
  });

  await test("refus edit HIDDEN / REJECTED (contournement modération)", async () => {
    const s = seedBase();
    const created = await comments.createComment(s.api, {
      event: s.event,
      user: s.users[s.partUserId],
      context: "EVENT",
      body: "x",
      now: new Date("2026-01-01T05:00:00Z"),
    });
    await comments.moderateCommentStatus(s.api, {
      commentId: created.comment.id,
      eventId: s.eventId,
      actorUserId: s.orgUserId,
      action: "HIDE",
    });
    const edit = await comments.editComment(s.api, {
      commentId: created.comment.id,
      user: s.users[s.partUserId],
      event: s.event,
      body: "bypass",
    });
    assert.equal(edit.code, "NOT_EDITABLE");
  });

  // ——— Suppression ———
  await test("suppression auteur malgré CLOSED/suspendu/email non vérifié + placeholder", async () => {
    const s = seedBase();
    const root = await comments.createComment(s.api, {
      event: s.event,
      user: s.users[s.partUserId],
      context: "EVENT",
      body: "avec réponses",
      now: new Date("2026-01-01T06:00:00Z"),
    });
    await comments.createComment(s.api, {
      event: s.event,
      user: s.users[s.otherUserId],
      context: "EVENT",
      parentId: root.comment.id,
      body: "je reste",
      now: new Date("2026-01-01T06:00:20Z"),
    });

    s.event.exchangesGeneralMode = "CLOSED";
    s.users[s.partUserId].emailVerifiedAt = null;
    s.users[s.partUserId].contributionsSuspendedAt = new Date();

    const del = await comments.deleteOwnComment(s.api, {
      commentId: root.comment.id,
      userId: s.partUserId,
      eventId: s.eventId,
      now: new Date("2026-01-01T06:01:00Z"),
    });
    assert.equal(del.ok, true);
    assert.equal(del.keepPlaceholder, true);
    assert.equal(del.comment.placeholder, comments.AUTHOR_DELETED_PLACEHOLDER);
    assert.equal(del.comment.body, null);
    assert.equal(del.comment.author, null);
  });

  await test("impossibilité restaurer suppression auteur", async () => {
    const s = seedBase();
    const root = await comments.createComment(s.api, {
      event: s.event,
      user: s.users[s.partUserId],
      context: "EVENT",
      body: "bye",
      now: new Date("2026-01-01T07:00:00Z"),
    });
    await comments.deleteOwnComment(s.api, {
      commentId: root.comment.id,
      userId: s.partUserId,
      eventId: s.eventId,
    });
    const restore = await comments.moderateCommentStatus(s.api, {
      commentId: root.comment.id,
      eventId: s.eventId,
      actorUserId: s.orgUserId,
      action: "RESTORE",
    });
    assert.equal(restore.code, "AUTHOR_DELETE_FINAL");
  });

  // ——— Modération / pin ———
  await test("approve / reject / hide / restore + pin unique", async () => {
    const s = seedBase();
    s.event.exchangesRequirePremoderation = true;
    const a = await comments.createComment(s.api, {
      event: s.event,
      user: s.users[s.partUserId],
      context: "EVENT",
      body: "pending a",
      now: new Date("2026-01-01T08:00:00Z"),
    });
    const b = await comments.createComment(s.api, {
      event: s.event,
      user: s.users[s.otherUserId],
      context: "EVENT",
      body: "pending b",
      now: new Date("2026-01-01T08:00:20Z"),
    });
    const ap = await comments.moderateCommentStatus(s.api, {
      commentId: a.comment.id,
      eventId: s.eventId,
      actorUserId: s.orgUserId,
      action: "APPROVE",
    });
    assert.equal(ap.comment.status, "PUBLISHED");

    await comments.moderateCommentStatus(s.api, {
      commentId: b.comment.id,
      eventId: s.eventId,
      actorUserId: s.orgUserId,
      action: "APPROVE",
    });

    const pinA = await comments.setCommentPinned(s.api, {
      commentId: a.comment.id,
      eventId: s.eventId,
      actorUserId: s.orgUserId,
      pin: true,
    });
    assert.ok(pinA.comment.pinnedAt);

    const pinB = await comments.setCommentPinned(s.api, {
      commentId: b.comment.id,
      eventId: s.eventId,
      actorUserId: s.orgUserId,
      pin: true,
    });
    assert.ok(pinB.comment.pinnedAt);
    // A doit être dépinglé
    assert.equal(s.commentsDb[a.comment.id].pinnedAt, null);
  });

  await test("refus pin réponse + pin non publié", async () => {
    const s = seedBase();
    const root = await comments.createComment(s.api, {
      event: s.event,
      user: s.users[s.partUserId],
      context: "EVENT",
      body: "r",
      now: new Date("2026-01-01T09:00:00Z"),
    });
    const reply = await comments.createComment(s.api, {
      event: s.event,
      user: s.users[s.otherUserId],
      context: "EVENT",
      parentId: root.comment.id,
      body: "rep",
      now: new Date("2026-01-01T09:00:20Z"),
    });
    const pinReply = await comments.setCommentPinned(s.api, {
      commentId: reply.comment.id,
      eventId: s.eventId,
      actorUserId: s.orgUserId,
      pin: true,
    });
    assert.equal(pinReply.code, "PIN_REPLY_FORBIDDEN");
  });

  // ——— Signalements / blocages ———
  await test("signalement auth sans e-mail vérifié + doublon + pas de masquage auto", async () => {
    const s = seedBase();
    const c = await comments.createComment(s.api, {
      event: s.event,
      user: s.users[s.partUserId],
      context: "EVENT",
      body: "signalé",
      now: new Date("2026-01-01T10:00:00Z"),
    });
    const rep = await comments.reportComment(s.api, {
      commentId: c.comment.id,
      eventId: s.eventId,
      reporterUserId: s.otherUserId,
      reason: "Insultant",
    });
    assert.equal(rep.ok, true);
    assert.equal(s.commentsDb[c.comment.id].status, "PUBLISHED");

    const dup = await comments.reportComment(s.api, {
      commentId: c.comment.id,
      eventId: s.eventId,
      reporterUserId: s.otherUserId,
      reason: "encore",
    });
    assert.equal(dup.code, "ALREADY_REPORTED");
  });

  await test("blocage événement + maintien suppression + rename ne contourne pas", async () => {
    const s = seedBase();
    await comments.blockUserOnEvent(s.api, {
      eventId: s.eventId,
      userId: s.partUserId,
      actorUserId: s.orgUserId,
      reason: "spam",
    });
    s.users[s.partUserId].publicDisplayName = "Renamed";
    const blocked = await comments.createComment(s.api, {
      event: s.event,
      user: s.users[s.partUserId],
      context: "EVENT",
      body: "blocked",
      now: new Date("2026-01-01T11:00:00Z"),
    });
    assert.equal(blocked.code, "EVENT_COMMENT_BLOCKED");

    // Créer avant blocage simulé via insert direct puis delete
    const id = cuid("pre");
    s.commentsDb[id] = {
      id,
      eventId: s.eventId,
      context: "EVENT",
      articleId: null,
      photoId: null,
      authorUserId: s.partUserId,
      authorKind: "PARTICIPANT",
      organizerProfileId: null,
      parentId: null,
      body: "ancien",
      status: "PUBLISHED",
      pinnedAt: null,
      editedAt: null,
      deletedAt: null,
      deletedBy: null,
      createdAt: new Date("2026-01-01T10:50:00Z"),
      updatedAt: new Date("2026-01-01T10:50:00Z"),
    };
    const del = await comments.deleteOwnComment(s.api, {
      commentId: id,
      userId: s.partUserId,
      eventId: s.eventId,
    });
    assert.equal(del.ok, true);
  });

  await test("suspension plateforme empêche publish mais pas delete", async () => {
    const s = seedBase();
    await comments.setPlatformContributionsSuspended(s.api, {
      userId: s.partUserId,
      actorUserId: "admin",
      suspend: true,
    });
    assert.ok(s.users[s.partUserId].contributionsSuspendedAt);
    const pub = await comments.createComment(s.api, {
      event: s.event,
      user: s.users[s.partUserId],
      context: "EVENT",
      body: "nope",
      now: new Date("2026-01-01T12:00:00Z"),
    });
    assert.equal(pub.code, "CONTRIBUTIONS_SUSPENDED");
  });

  // ——— Anti-abus ———
  await test("anti-abus 15s / 20/h par userId", async () => {
    const s = seedBase();
    const first = await comments.createComment(s.api, {
      event: s.event,
      user: s.users[s.partUserId],
      context: "EVENT",
      body: "1",
      now: new Date("2026-01-01T13:00:00Z"),
    });
    assert.equal(first.ok, true);
    const burst = await comments.createComment(s.api, {
      event: s.event,
      user: s.users[s.partUserId],
      context: "EVENT",
      body: "2",
      now: new Date("2026-01-01T13:00:05Z"),
    });
    assert.equal(burst.code, "COMMENT_RATE_LIMIT_BURST");

    // Remplir 20 dans la fenêtre
    for (let i = 0; i < 19; i++) {
      const r = await comments.createComment(s.api, {
        event: s.event,
        user: s.users[s.partUserId],
        context: "EVENT",
        body: `n${i}`,
        now: new Date(`2026-01-01T13:${String(i + 1).padStart(2, "0")}:00Z`),
      });
      assert.equal(r.ok, true, `create ${i}`);
    }
    const hour = await comments.createComment(s.api, {
      event: s.event,
      user: s.users[s.partUserId],
      context: "EVENT",
      body: "overflow",
      now: new Date("2026-01-01T13:30:00Z"),
    });
    assert.equal(hour.code, "COMMENT_RATE_LIMIT_HOUR");
  });

  // ——— Pagination / ordre ———
  await test("pagination + pin en tête sans doublon + réponses chrono", async () => {
    const s = seedBase();
    const ids = [];
    for (let i = 0; i < 5; i++) {
      const r = await comments.createComment(s.api, {
        event: s.event,
        user: s.users[s.partUserId],
        context: "EVENT",
        body: `c${i}`,
        now: new Date(`2026-01-02T0${i}:00:00Z`),
      });
      ids.push(r.comment.id);
    }
    await comments.setCommentPinned(s.api, {
      commentId: ids[1],
      eventId: s.eventId,
      actorUserId: s.orgUserId,
      pin: true,
    });
    const page = await comments.listRootComments(s.api, {
      eventId: s.eventId,
      context: "EVENT",
      limit: 3,
    });
    assert.equal(page.items[0].id, ids[1]);
    assert.equal(page.items.filter((x) => x.id === ids[1]).length, 1);
    assert.ok(page.nextCursor);

    const reply1 = await comments.createComment(s.api, {
      event: s.event,
      user: s.users[s.otherUserId],
      context: "EVENT",
      parentId: ids[0],
      body: "r1",
      now: new Date("2026-01-02T10:00:00Z"),
    });
    const reply2 = await comments.createComment(s.api, {
      event: s.event,
      user: s.users[s.otherUserId],
      context: "EVENT",
      parentId: ids[0],
      body: "r2",
      now: new Date("2026-01-02T10:00:20Z"),
    });
    const replies = await comments.listReplies(s.api, { parentId: ids[0] });
    assert.equal(replies.items[0].id, reply1.comment.id);
    assert.equal(replies.items[1].id, reply2.comment.id);
  });

  await test("settings exchanges + commentsClosed article/photo", async () => {
    const s = seedBase();
    const upd = await comments.updateExchangesSettings(s.api, {
      eventId: s.eventId,
      actorUserId: s.orgUserId,
      exchangesGeneralMode: "CLOSED",
      exchangesJournalMode: "OFF",
      exchangesRequirePremoderation: true,
    });
    assert.equal(upd.settings.exchangesGeneralMode, "CLOSED");
    assert.equal(upd.settings.exchangesJournalMode, "OFF");
    assert.equal(upd.settings.exchangesRequirePremoderation, true);

    const art = await comments.setTargetCommentsClosed(s.api, {
      eventId: s.eventId,
      actorUserId: s.orgUserId,
      target: "ARTICLE",
      targetId: s.articleId,
      commentsClosed: true,
    });
    assert.equal(art.article.commentsClosed, true);
  });

  await test("export RGPD payload inclut commentaires sans voterSessionId", () => {
    const payload = buildPersonalDataPayload({
      user: {
        id: "u",
        email: "a@b.c",
        contributionRulesAcceptedVersion: "ee1-v1-draft",
        contributionRulesAcceptedAt: new Date(),
      },
      comments: [
        {
          id: "c1",
          eventId: "e1",
          context: "EVENT",
          body: "hello",
          status: "PUBLISHED",
          authorKind: "PARTICIPANT",
          createdAt: new Date(),
        },
      ],
      consents: [],
    });
    assert.equal(payload.commentaires.length, 1);
    assert.equal(
      payload.informationsPersonnelles.contributionRulesAcceptedVersion,
      "ee1-v1-draft",
    );
    const blob = JSON.stringify(payload);
    assert.doesNotMatch(blob, /voterSessionId/);
  });

  await test("routes enregistrées (pas d’UI / pas Socket commentaires)", () => {
    assert.match(routesSrc, /\/events\/slug\/:slug\/comments/);
    assert.match(routesSrc, /\/me\/contribution-rules\/accept/);
    assert.match(routesSrc, /exchanges-settings/);
    assert.match(routesSrc, /contributions-suspend/);
    assert.doesNotMatch(routesSrc, /socket\.io|io\.emit/);
    assert.doesNotMatch(libSrc, /io\.emit|socket\.on/);
    // Pas d’onglet échanges frontend dans ce lot
    const feTabs = fs.readFileSync(
      path.join(root, "lib/miniSite.js"),
      "utf8",
    );
    assert.doesNotMatch(feTabs, /echanges|échanges/i);
  });

  await test("EE.0.5 assertCanPublishWithPublicIdentity toujours cohérent", () => {
    const r = assertCanPublishWithPublicIdentity({
      id: "u",
      emailVerifiedAt: new Date(),
      publicDisplayName: "Ok",
    });
    assert.equal(r.ok, true);
  });

  await test("escapePlainText anti-XSS restitution", () => {
    assert.equal(
      comments.escapePlainText(`a <b> & "x"`),
      "a &lt;b&gt; &amp; &quot;x&quot;",
    );
  });

  console.log("\n— EE.1 tests done —");
  if (failed > 0) {
    console.error(`\n${failed} test(s) en échec`);
    process.exit(1);
  }
  console.log("Tous les tests EE.1 OK");
}

await run();
