/**
 * EE.4 — config + modération orga (structurel + unitaire mémoire).
 * Exécution : node scripts/test-exchanges-ee4-orga.mjs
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

const libSrc = fs.readFileSync(path.join(root, "lib/eventComments.js"), "utf8");
const routesSrc = fs.readFileSync(
  path.join(root, "lib/eventCommentsRoutes.js"),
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

function createMemoryPrisma(seed = {}) {
  const users = { ...(seed.users || {}) };
  const events = { ...(seed.events || {}) };
  const articles = { ...(seed.articles || {}) };
  const photos = { ...(seed.photos || {}) };
  const commentsDb = { ...(seed.comments || {}) };
  const reports = { ...(seed.reports || {}) };
  const blocks = { ...(seed.blocks || {}) };
  const logs = [];

  function applySelect(row, select) {
    if (!row) return null;
    if (!select) return { ...row };
    const out = {};
    for (const [k, v] of Object.entries(select)) {
      if (!v) continue;
      if (k === "author" && typeof v === "object") {
        out.author = users[row.authorUserId]
          ? applySelect(users[row.authorUserId], v.select || v)
          : null;
      } else if (k === "user" && typeof v === "object") {
        out.user = users[row.userId]
          ? applySelect(users[row.userId], v.select || v)
          : null;
      } else if (k === "article" && typeof v === "object") {
        out.article = articles[row.articleId]
          ? applySelect(articles[row.articleId], v.select || v)
          : null;
      } else if (k === "photo" && typeof v === "object") {
        out.photo = photos[row.photoId]
          ? applySelect(photos[row.photoId], v.select || v)
          : null;
      } else if (k === "organizerProfile" && typeof v === "object") {
        out.organizerProfile = row.organizerProfileId
          ? events[row.eventId]?.organizerProfile || null
          : null;
      } else if (k === "comment" && typeof v === "object") {
        out.comment = commentsDb[row.commentId]
          ? applySelect(commentsDb[row.commentId], v.select || v)
          : null;
      } else if (k === "_count" && typeof v === "object") {
        const countSel = v.select || {};
        out._count = {};
        if (countSel.replies) {
          out._count.replies = Object.values(commentsDb).filter(
            (c) => c.parentId === row.id,
          ).length;
        }
        if (countSel.reports) {
          const where = countSel.reports.where || {};
          out._count.reports = Object.values(reports).filter((r) => {
            if (r.commentId !== row.id) return false;
            if (where.status && r.status !== where.status) return false;
            return true;
          }).length;
        }
      } else if (typeof v === "object") {
        out[k] = row[k];
      } else {
        out[k] = row[k];
      }
    }
    return out;
  }

  function matchWhere(row, where) {
    if (!where) return true;
    for (const [k, v] of Object.entries(where)) {
      if (k === "OR") {
        if (!v.some((clause) => matchWhere(row, clause))) return false;
        continue;
      }
      if (k === "AND") {
        if (!v.every((clause) => matchWhere(row, clause))) return false;
        continue;
      }
      if (k === "reports" && v?.some) {
        const ok = Object.values(reports).some((r) => {
          if (r.commentId !== row.id) return false;
          return matchWhere(r, v.some);
        });
        if (!ok) return false;
        continue;
      }
      if (k === "comment" && typeof v === "object") {
        const c = commentsDb[row.commentId];
        if (!c || !matchWhere(c, v)) return false;
        continue;
      }
      if (k === "author" && typeof v === "object") {
        const a = users[row.authorUserId];
        if (!a) return false;
        if (v.publicDisplayName?.contains) {
          const needle = String(v.publicDisplayName.contains).toLowerCase();
          if (!String(a.publicDisplayName || "").toLowerCase().includes(needle))
            return false;
        }
        continue;
      }
      if (k === "article" && typeof v === "object") {
        const a = articles[row.articleId];
        if (!a) return false;
        if (v.title?.contains) {
          const needle = String(v.title.contains).toLowerCase();
          if (!String(a.title || "").toLowerCase().includes(needle)) return false;
        }
        continue;
      }
      if (k === "photo" && typeof v === "object") {
        const p = photos[row.photoId];
        if (!p) return false;
        if (v.caption?.contains) {
          const needle = String(v.caption.contains).toLowerCase();
          if (!String(p.caption || "").toLowerCase().includes(needle))
            return false;
        }
        continue;
      }
      if (k === "organizerProfile" && typeof v === "object") continue;
      if (k === "body" && v?.contains) {
        const needle = String(v.contains).toLowerCase();
        if (!String(row.body || "").toLowerCase().includes(needle)) return false;
        continue;
      }
      if (v && typeof v === "object" && "lt" in v) {
        if (!(new Date(row[k]).getTime() < new Date(v.lt).getTime())) return false;
        continue;
      }
      if (v && typeof v === "object" && Array.isArray(v.in)) {
        if (!v.in.includes(row[k])) return false;
        continue;
      }
      if (row[k] !== v) return false;
    }
    return true;
  }

  return {
    user: {
      findUnique: async ({ where, select }) =>
        applySelect(users[where.id], select),
    },
    event: {
      findUnique: async ({ where, select }) =>
        applySelect(events[where.id], select),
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
        if (include) {
          return {
            ...row,
            ...applySelect(row, include),
            author: applySelect(users[row.authorUserId], include.author?.select),
            organizerProfile: row.organizerProfileId
              ? events[row.eventId]?.organizerProfile || null
              : null,
            article: articles[row.articleId] || null,
            photo: photos[row.photoId] || null,
            _count: applySelect(row, { _count: include._count })?._count,
          };
        }
        return applySelect(row, select);
      },
      findMany: async ({ where, orderBy, take, include }) => {
        let rows = Object.values(commentsDb).filter((r) => matchWhere(r, where));
        if (orderBy) {
          const orders = Array.isArray(orderBy) ? orderBy : [orderBy];
          rows.sort((a, b) => {
            for (const ob of orders) {
              const key = Object.keys(ob)[0];
              const dir = ob[key] === "desc" ? -1 : 1;
              const d =
                new Date(a[key]).getTime() - new Date(b[key]).getTime();
              if (d) return d * dir;
              if (a[key] < b[key]) return -1 * dir;
              if (a[key] > b[key]) return 1 * dir;
            }
            return 0;
          });
        }
        if (take) rows = rows.slice(0, take);
        return rows.map((r) => {
          if (!include) return { ...r };
          return {
            ...r,
            author: applySelect(users[r.authorUserId], include.author?.select),
            organizerProfile: r.organizerProfileId
              ? events[r.eventId]?.organizerProfile || null
              : null,
            article: articles[r.articleId]
              ? applySelect(articles[r.articleId], include.article?.select)
              : null,
            photo: photos[r.photoId]
              ? applySelect(photos[r.photoId], include.photo?.select)
              : null,
            _count: applySelect(r, { _count: include._count })?._count,
          };
        });
      },
      count: async ({ where }) =>
        Object.values(commentsDb).filter((r) => matchWhere(r, where)).length,
      groupBy: async ({ by, where, _count }) => {
        const rows = Object.values(commentsDb).filter((r) =>
          matchWhere(r, where),
        );
        /** @type {Record<string, number>} */
        const map = {};
        for (const r of rows) {
          const key = String(r[by[0]]);
          map[key] = (map[key] || 0) + 1;
        }
        return Object.entries(map).map(([status, n]) => ({
          [by[0]]: status,
          _count: { _all: n },
        }));
      },
      update: async ({ where, data, include }) => {
        Object.assign(commentsDb[where.id], data);
        const row = commentsDb[where.id];
        if (include) {
          return {
            ...row,
            author: applySelect(users[row.authorUserId], include.author?.select),
            organizerProfile: row.organizerProfileId
              ? events[row.eventId]?.organizerProfile || null
              : null,
            _count: { replies: 0, reports: 0 },
          };
        }
        return row;
      },
      updateMany: async () => ({ count: 0 }),
    },
    eventCommentReport: {
      findMany: async ({ where, select, distinct, orderBy }) => {
        let rows = Object.values(reports).filter((r) => matchWhere(r, where));
        if (distinct?.includes("commentId")) {
          const seen = new Set();
          rows = rows.filter((r) => {
            if (seen.has(r.commentId)) return false;
            seen.add(r.commentId);
            return true;
          });
        }
        if (orderBy) {
          rows.sort(
            (a, b) =>
              new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
          );
        }
        return rows.map((r) => applySelect(r, select) || r);
      },
      findUnique: async ({ where, select }) =>
        applySelect(reports[where.id], select),
      update: async ({ where, data, select }) => {
        Object.assign(reports[where.id], data);
        return applySelect(reports[where.id], select);
      },
      create: async ({ data }) => {
        const id = data.id || cuid("rep");
        reports[id] = { id, createdAt: new Date(), ...data };
        return reports[id];
      },
    },
    eventCommentBlock: {
      findMany: async ({ where, orderBy, select }) => {
        let rows = Object.values(blocks).filter((r) => matchWhere(r, where));
        if (orderBy) {
          rows.sort(
            (a, b) =>
              new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
          );
        }
        return rows.map((r) => ({
          ...applySelect(r, select),
          user: users[r.userId]
            ? { publicDisplayName: users[r.userId].publicDisplayName }
            : null,
        }));
      },
      findUnique: async ({ where }) => {
        if (where.eventId_userId) {
          return (
            Object.values(blocks).find(
              (b) =>
                b.eventId === where.eventId_userId.eventId &&
                b.userId === where.eventId_userId.userId,
            ) || null
          );
        }
        return blocks[where.id] || null;
      },
      create: async ({ data }) => {
        const id = data.id || cuid("blk");
        blocks[id] = { id, createdAt: new Date(), liftedAt: null, ...data };
        return blocks[id];
      },
      update: async ({ where, data }) => {
        const row = blocks[where.id];
        Object.assign(row, data);
        return row;
      },
    },
    eventCommentModerationLog: {
      create: async ({ data }) => {
        logs.push(data);
        return data;
      },
    },
    $queryRaw: async () => [{ id: "x" }],
    _logs: logs,
    _reports: reports,
    _blocks: blocks,
    _comments: commentsDb,
  };
}

function buildApi(seed) {
  const api = createMemoryPrisma(seed);
  api.$transaction = async (fn) => fn(api);
  return api;
}

function seedBase() {
  const eventId = "evt_ee4";
  const orgUserId = "u_org";
  const userId = "u_part";
  const otherUserId = "u_other";
  const articleId = "art1";
  const photoId = "ph1";
  const users = {
    [orgUserId]: {
      id: orgUserId,
      publicDisplayName: "Orga",
      emailVerifiedAt: new Date(),
      contributionRulesAcceptedVersion: "ee1-v1-draft",
      contributionsSuspendedAt: null,
      role: "USER",
    },
    [userId]: {
      id: userId,
      publicDisplayName: "Alice",
      emailVerifiedAt: new Date(),
      contributionRulesAcceptedVersion: "ee1-v1-draft",
      contributionsSuspendedAt: null,
      role: "USER",
    },
    [otherUserId]: {
      id: otherUserId,
      publicDisplayName: "Bob",
      emailVerifiedAt: new Date(),
      contributionRulesAcceptedVersion: "ee1-v1-draft",
      contributionsSuspendedAt: null,
      role: "USER",
    },
  };
  const events = {
    [eventId]: {
      id: eventId,
      slug: "ee4",
      userId: orgUserId,
      landingEnabled: true,
      inviteEnabled: false,
      inviteCodeHash: null,
      visibility: "PUBLIC",
      exchangesGeneralMode: "OPEN",
      exchangesJournalMode: "OPEN",
      exchangesRequirePremoderation: false,
      miniSiteShowLatestExchanges: false,
      organizerProfile: {
        id: "op1",
        displayName: "Mairie",
        slug: "mairie",
        type: "ORGANIZATION",
        imageUrl: null,
        userId: orgUserId,
      },
    },
  };
  const articles = {
    [articleId]: {
      id: articleId,
      eventId,
      title: "Budget 2026",
      commentsClosed: false,
    },
  };
  const photos = {
    [photoId]: {
      id: photoId,
      eventId,
      caption: "Place du marché",
      commentsClosed: false,
    },
  };
  const now = new Date("2026-03-01T10:00:00Z");
  const commentsSeed = {
    c_pub: {
      id: "c_pub",
      eventId,
      context: "EVENT",
      articleId: null,
      photoId: null,
      authorUserId: userId,
      authorKind: "PARTICIPANT",
      organizerProfileId: null,
      parentId: null,
      body: "Bonjour tout le monde",
      status: "PUBLISHED",
      pinnedAt: null,
      editedAt: null,
      deletedAt: null,
      deletedBy: null,
      createdAt: now,
      updatedAt: now,
    },
    c_pend: {
      id: "c_pend",
      eventId,
      context: "ARTICLE",
      articleId,
      photoId: null,
      authorUserId: otherUserId,
      authorKind: "PARTICIPANT",
      organizerProfileId: null,
      parentId: null,
      body: "Question budget",
      status: "PENDING",
      pinnedAt: null,
      editedAt: null,
      deletedAt: null,
      deletedBy: null,
      createdAt: new Date("2026-03-01T11:00:00Z"),
      updatedAt: now,
    },
    c_photo: {
      id: "c_photo",
      eventId,
      context: "PHOTO",
      articleId: null,
      photoId,
      authorUserId: userId,
      authorKind: "PARTICIPANT",
      organizerProfileId: null,
      parentId: null,
      body: "Belle photo",
      status: "PUBLISHED",
      pinnedAt: null,
      editedAt: null,
      deletedAt: null,
      deletedBy: null,
      createdAt: new Date("2026-03-01T12:00:00Z"),
      updatedAt: now,
    },
    c_reply: {
      id: "c_reply",
      eventId,
      context: "EVENT",
      articleId: null,
      photoId: null,
      authorUserId: otherUserId,
      authorKind: "PARTICIPANT",
      organizerProfileId: null,
      parentId: "c_pub",
      body: "Réponse budget unique",
      status: "PENDING",
      pinnedAt: null,
      editedAt: null,
      deletedAt: null,
      deletedBy: null,
      createdAt: new Date("2026-03-01T10:30:00Z"),
      updatedAt: now,
    },
  };
  const reports = {
    r1: {
      id: "r1",
      commentId: "c_pub",
      reporterUserId: otherUserId,
      reason: "Spam",
      status: "OPEN",
      createdAt: now,
      reviewedAt: null,
    },
    r2: {
      id: "r2",
      commentId: "c_pub",
      reporterUserId: orgUserId,
      reason: "Hors sujet",
      status: "OPEN",
      createdAt: now,
      reviewedAt: null,
    },
  };
  const api = buildApi({
    users,
    events,
    articles,
    photos,
    comments: commentsSeed,
    reports,
  });
  return {
    api,
    eventId,
    orgUserId,
    userId,
    otherUserId,
    articleId,
    photoId,
    event: events[eventId],
    users,
  };
}

await test("EE.6 — orga settings always available (même modes OFF)", () => {
  const s = seedBase();
  s.event.exchangesGeneralMode = "OFF";
  s.event.exchangesJournalMode = "OFF";
  const off = comments.mapExchangesOrgaSettingsResponse(s.event);
  assert.equal(off.available, true);
  assert.equal(off.settings.exchangesGeneralMode, "OFF");

  const s2 = seedBase();
  const mapped = comments.mapExchangesOrgaSettingsResponse(s2.event);
  assert.equal(mapped.available, true);
  assert.equal(mapped.settings.miniSiteShowLatestExchanges, false);
  assert.equal(mapped.settings.exchangesGeneralMode, "OPEN");
});

await test("update settings teaser + modes", async () => {
  const s = seedBase();
  const upd = await comments.updateExchangesSettings(s.api, {
    eventId: s.eventId,
    actorUserId: s.orgUserId,
    exchangesGeneralMode: "CLOSED",
    exchangesJournalMode: "OPEN",
    exchangesRequirePremoderation: true,
    miniSiteShowLatestExchanges: true,
  });
  assert.equal(upd.ok, true);
  assert.equal(upd.settings.exchangesGeneralMode, "CLOSED");
  assert.equal(upd.settings.miniSiteShowLatestExchanges, true);
  assert.equal(upd.settings.exchangesRequirePremoderation, true);
});

await test("EE.6 — activation settings sans verrou global", async () => {
  const s = seedBase();
  s.event.exchangesGeneralMode = "OFF";
  const ok = await comments.updateExchangesSettings(s.api, {
    eventId: s.eventId,
    actorUserId: s.orgUserId,
    exchangesGeneralMode: "OPEN",
  });
  assert.equal(ok.ok, true);
  assert.equal(ok.settings.exchangesGeneralMode, "OPEN");
  assert.doesNotMatch(libSrc, /AVOTE_EE1_EXCHANGES_ENABLED/);
});

await test("compteurs dédupliqués signalés", async () => {
  const s = seedBase();
  const counters = await comments.getModerationCounters(s.api, {
    eventId: s.eventId,
  });
  assert.equal(counters.total, 4);
  assert.equal(counters.published, 2);
  assert.equal(counters.pending, 2);
  // 2 reports sur le même commentaire → reported = 1
  assert.equal(counters.reported, 1);
});

await test("listModerationComments filtres + recherche", async () => {
  const s = seedBase();
  const all = await comments.listModerationComments(s.api, {
    eventId: s.eventId,
    status: "ALL",
  });
  assert.equal(all.ok, true);
  assert.equal(all.items.length, 3);
  assert.equal(all.items.some((i) => i.id === "c_reply"), false);
  assert.equal(all.counters.reported, 1);

  const pending = await comments.listModerationComments(s.api, {
    eventId: s.eventId,
    status: "PENDING",
  });
  assert.equal(pending.items.length, 2);
  assert.ok(pending.items.some((i) => i.id === "c_pend" && i.status === "PENDING"));

  const articles = await comments.listModerationComments(s.api, {
    eventId: s.eventId,
    context: "ARTICLE",
  });
  assert.equal(articles.items.length, 1);

  const reported = await comments.listModerationComments(s.api, {
    eventId: s.eventId,
    reported: true,
  });
  assert.equal(reported.items.length, 1);
  assert.equal(reported.items[0].id, "c_pub");
  assert.ok(reported.items[0].openReportsCount >= 1);

  const search = await comments.listModerationComments(s.api, {
    eventId: s.eventId,
    q: "budget",
  });
  assert.ok(search.items.some((i) => i.id === "c_pend"));
  assert.equal(all.items[0].author.publicDisplayName, "Alice");
  assert.equal(
    Object.prototype.hasOwnProperty.call(all.items[0].author, "email"),
    false,
  );
});

await test("EE.6.2 — fils : réponse groupée, filtre conserve le parent", async () => {
  const s = seedBase();
  const search = await comments.listModerationComments(s.api, {
    eventId: s.eventId,
    q: "Réponse budget unique",
  });
  assert.equal(search.ok, true);
  const thread = search.items.find((i) => i.id === "c_pub");
  assert.ok(thread);
  assert.equal(thread.author.publicDisplayName, "Alice");
  assert.equal(thread.author.publicAvatarInitials, "AL");
  assert.ok(thread.replies.some((r) => r.id === "c_reply"));
  assert.equal(thread.replies[0].author.publicDisplayName, "Bob");
  assert.equal(
    search.items.some((i) => i.parentId),
    false,
  );

  const pending = await comments.listModerationComments(s.api, {
    eventId: s.eventId,
    status: "PENDING",
  });
  const parent = pending.items.find((i) => i.id === "c_pub");
  assert.ok(parent);
  assert.equal(parent.contextOnly, true);
  assert.ok(parent.replies.some((r) => r.id === "c_reply" && r.status === "PENDING"));
});

await test("approve / reject / hide / restore transitions", async () => {
  const s = seedBase();
  const approved = await comments.moderateCommentStatus(s.api, {
    commentId: "c_pend",
    eventId: s.eventId,
    actorUserId: s.orgUserId,
    action: "APPROVE",
  });
  assert.equal(approved.ok, true);
  assert.equal(approved.comment.status, "PUBLISHED");

  const hidden = await comments.moderateCommentStatus(s.api, {
    commentId: "c_pend",
    eventId: s.eventId,
    actorUserId: s.orgUserId,
    action: "HIDE",
  });
  assert.equal(hidden.comment.status, "HIDDEN");

  const restored = await comments.moderateCommentStatus(s.api, {
    commentId: "c_pend",
    eventId: s.eventId,
    actorUserId: s.orgUserId,
    action: "RESTORE",
  });
  assert.equal(restored.comment.status, "PUBLISHED");
});

await test("signalements orga sans identité déclarant + review", async () => {
  const s = seedBase();
  const listed = await comments.listCommentReportsForOrga(s.api, {
    eventId: s.eventId,
    commentId: "c_pub",
  });
  assert.equal(listed.ok, true);
  assert.equal(listed.items.length, 2);
  const blob = JSON.stringify(listed);
  assert.doesNotMatch(blob, /reporterUserId|email|Alice|Bob/);

  const reviewed = await comments.reviewCommentReport(s.api, {
    eventId: s.eventId,
    reportId: "r1",
    actorUserId: s.orgUserId,
    status: "REVIEWED",
  });
  assert.equal(reviewed.ok, true);
  assert.equal(reviewed.report.status, "REVIEWED");
});

await test("block / unblock event-scoped", async () => {
  const s = seedBase();
  const blocked = await comments.blockUserOnEvent(s.api, {
    eventId: s.eventId,
    userId: s.userId,
    actorUserId: s.orgUserId,
    reason: "Spam",
  });
  assert.equal(blocked.ok, true);
  const listed = await comments.listEventCommentBlocks(s.api, {
    eventId: s.eventId,
  });
  assert.equal(listed.items.length, 1);
  assert.equal(listed.items[0].userId, s.userId);
  assert.equal(listed.items[0].displayName, "Alice");

  const unblocked = await comments.unblockUserOnEvent(s.api, {
    eventId: s.eventId,
    userId: s.userId,
    actorUserId: s.orgUserId,
  });
  assert.equal(unblocked.ok, true);
});

await test("routes EE.4 présentes (orga config/modération)", () => {
  assert.match(routesSrc, /comments\/moderation\/counters/);
  assert.match(routesSrc, /comment-reports\/:reportId\/review/);
  assert.match(routesSrc, /comments\/official/);
  assert.match(routesSrc, /official-reply/);
  assert.match(routesSrc, /mapExchangesOrgaSettingsResponse/);
  assert.match(routesSrc, /miniSiteShowLatestExchanges/);
  assert.match(libSrc, /getModerationCounters/);
  assert.match(libSrc, /listModerationComments/);
  assert.match(libSrc, /listEventCommentBlocks/);
  assert.match(libSrc, /openReportsCount/);
  // Pas de Socket commentaires
  assert.doesNotMatch(routesSrc, /io\.emit|socket\.on/);
});

await test("pas de rapprochement votes / packs", () => {
  // Mentions dans commentaires d’interdiction OK ; pas d’usage opérationnel.
  assert.doesNotMatch(libSrc, /voterSessionId\s*[:=]|claimParticipantSlot\s*\(/);
  assert.ok(comments.EE1_ISOLATION.forbids.includes("voterSessionId"));
  assert.ok(comments.EE1_ISOLATION.forbids.includes("LeadCapture"));
});

await test("règles juridiques alignées sur les CGU", () => {
  assert.equal(comments.CURRENT_CONTRIBUTION_RULES_VERSION, "cgu-2026-12-31-2");
  assert.equal(comments.CONTRIBUTION_RULES_LEGALLY_EFFECTIVE, true);
});

if (failed) {
  console.error(`\n${failed} test(s) échoué(s)`);
  process.exit(1);
}
console.log("\nTous les tests EE.4 orga OK");
