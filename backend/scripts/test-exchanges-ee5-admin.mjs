/**
 * EE.5 — Administration AVOTE, modération globale et RGPD.
 * Structurel + unitaire mémoire (pas de prod, pas de purge destructive).
 * Exécution : node scripts/test-exchanges-ee5-admin.mjs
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
const admin = require("../lib/eventCommentsAdmin.js");

const libSrc = fs.readFileSync(path.join(root, "lib/eventComments.js"), "utf8");
const adminSrc = fs.readFileSync(
  path.join(root, "lib/eventCommentsAdmin.js"),
  "utf8",
);
const routesSrc = fs.readFileSync(
  path.join(root, "lib/eventCommentsRoutes.js"),
  "utf8",
);
const schemaSrc = fs.readFileSync(
  path.join(root, "prisma/schema.prisma"),
  "utf8",
);
const exportSrc = fs.readFileSync(
  path.join(root, "lib/personalDataExport.js"),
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

/** Prisma mémoire minimal pour EE.5 */
function createMemoryPrisma(seed = {}) {
  const users = { ...(seed.users || {}) };
  const events = { ...(seed.events || {}) };
  const commentsDb = { ...(seed.comments || {}) };
  const reports = { ...(seed.reports || {}) };
  const illicit = { ...(seed.illicit || {}) };
  const decisions = { ...(seed.decisions || {}) };
  const appeals = { ...(seed.appeals || {}) };
  const comms = { ...(seed.comms || {}) };
  const logs = [];
  const blocks = { ...(seed.blocks || {}) };

  function applyWhere(row, where) {
    if (!where) return true;
    for (const [k, v] of Object.entries(where)) {
      if (k === "AND") {
        if (!v.every((c) => applyWhere(row, c))) return false;
        continue;
      }
      if (k === "OR") {
        if (!v.some((c) => applyWhere(row, c))) return false;
        continue;
      }
      if (v && typeof v === "object" && !Array.isArray(v)) {
        if ("not" in v) {
          if (v.not === null) {
            if (row[k] == null) return false;
          } else if (row[k] === v.not) return false;
          continue;
        }
        if ("in" in v) {
          if (!v.in.includes(row[k])) return false;
          continue;
        }
        if ("gte" in v || "lte" in v || "lt" in v || "gt" in v) {
          const t = row[k] instanceof Date ? row[k].getTime() : new Date(row[k]).getTime();
          if ("gte" in v && t < new Date(v.gte).getTime()) return false;
          if ("lte" in v && t > new Date(v.lte).getTime()) return false;
          if ("lt" in v && t >= new Date(v.lt).getTime()) return false;
          if ("gt" in v && t <= new Date(v.gt).getTime()) return false;
          continue;
        }
        if ("some" in v) {
          // handled by relation filters in findMany
          continue;
        }
        if ("contains" in v) {
          const hay = String(row[k] || "").toLowerCase();
          if (!hay.includes(String(v.contains).toLowerCase())) return false;
          continue;
        }
      }
      if (row[k] !== v) return false;
    }
    return true;
  }

  return {
    user: {
      async findUnique({ where, select }) {
        const u = users[where.id];
        if (!u) return null;
        if (!select) return { ...u };
        const out = {};
        for (const k of Object.keys(select)) if (select[k]) out[k] = u[k];
        return out;
      },
      async update({ where, data, select }) {
        const u = users[where.id];
        Object.assign(u, data);
        if (!select) return { ...u };
        const out = {};
        for (const k of Object.keys(select)) if (select[k]) out[k] = u[k];
        return out;
      },
      async count({ where }) {
        return Object.values(users).filter((u) => applyWhere(u, where)).length;
      },
      async findMany({ where, orderBy, skip = 0, take = 50, select }) {
        let rows = Object.values(users).filter((u) => applyWhere(u, where));
        if (orderBy?.contributionsSuspendedAt === "desc") {
          rows.sort(
            (a, b) =>
              (b.contributionsSuspendedAt?.getTime?.() || 0) -
              (a.contributionsSuspendedAt?.getTime?.() || 0),
          );
        }
        rows = rows.slice(skip, skip + take);
        return rows.map((u) => {
          if (!select) return { ...u };
          const out = {};
          for (const k of Object.keys(select)) if (select[k]) out[k] = u[k];
          return out;
        });
      },
    },
    event: {
      async findUnique({ where, select }) {
        const e = events[where.id];
        if (!e) return null;
        if (!select) return { ...e };
        const out = {};
        for (const k of Object.keys(select)) if (select[k]) out[k] = e[k];
        return out;
      },
      async update({ where, data, select }) {
        const e = events[where.id];
        Object.assign(e, data);
        if (!select) return { ...e };
        const out = {};
        for (const k of Object.keys(select)) if (select[k]) out[k] = e[k];
        return out;
      },
    },
    eventComment: {
      async findUnique({ where, select, include }) {
        const c = commentsDb[where.id];
        if (!c) return null;
        let out = { ...c };
        if (include?.author) out.author = users[c.authorUserId] || null;
        if (select) {
          const s = {};
          for (const k of Object.keys(select)) if (select[k]) s[k] = out[k];
          return s;
        }
        return out;
      },
      async findMany({ where, orderBy, skip = 0, take = 50, include, select }) {
        let rows = Object.values(commentsDb).filter((c) => {
          if (where?.eventId && c.eventId !== where.eventId) return false;
          if (where?.authorUserId && c.authorUserId !== where.authorUserId) return false;
          if (where?.status && c.status !== where.status) return false;
          if (where?.context && c.context !== where.context) return false;
          if (where?.reports?.some) {
            const has = Object.values(reports).some(
              (r) =>
                r.commentId === c.id &&
                (!where.reports.some.status ||
                  r.status === where.reports.some.status),
            );
            if (!has) return false;
          }
          if (where?.updatedAt?.lt) {
            const t = c.updatedAt?.getTime?.() || 0;
            if (t >= new Date(where.updatedAt.lt).getTime()) return false;
          }
          return true;
        });
        if (orderBy?.createdAt === "desc") {
          rows.sort((a, b) => b.createdAt - a.createdAt);
        }
        const total = rows.length;
        rows = rows.slice(skip, skip + take);
        return rows.map((c) => {
          const out = { ...c };
          if (include) {
            out.author = users[c.authorUserId] || null;
            out._count = {
              reports: Object.values(reports).filter(
                (r) => r.commentId === c.id && r.status === "OPEN",
              ).length,
              replies: Object.values(commentsDb).filter(
                (x) => x.parentId === c.id,
              ).length,
            };
            out.reports = Object.values(reports).filter(
              (r) => r.commentId === c.id && r.status === "OPEN",
            );
          }
          if (select) {
            const s = {};
            for (const k of Object.keys(select)) if (select[k]) s[k] = out[k];
            return s;
          }
          return out;
        });
      },
      async count({ where }) {
        return Object.values(commentsDb).filter((c) => {
          if (where?.status && c.status !== where.status) return false;
          if (where?.authorUserId && c.authorUserId !== where.authorUserId)
            return false;
          if (where?.updatedAt?.lt) {
            const t = c.updatedAt?.getTime?.() || 0;
            if (t >= new Date(where.updatedAt.lt).getTime()) return false;
          }
          return true;
        }).length;
      },
      async update({ where, data, include }) {
        const c = commentsDb[where.id];
        Object.assign(c, data);
        const out = { ...c, author: users[c.authorUserId] || null };
        if (include) {
          out._count = { replies: 0, reports: 0 };
        }
        return out;
      },
      async groupBy() {
        return [];
      },
    },
    eventCommentReport: {
      async count({ where }) {
        return Object.values(reports).filter((r) => applyWhere(r, where)).length;
      },
      async findMany({ where, select, distinct, orderBy, skip = 0, take = 50, include }) {
        let rows = Object.values(reports).filter((r) => applyWhere(r, where));
        if (where?.comment?.eventId) {
          rows = rows.filter(
            (r) => commentsDb[r.commentId]?.eventId === where.comment.eventId,
          );
        }
        if (distinct?.includes("commentId")) {
          const seen = new Set();
          rows = rows.filter((r) => {
            if (seen.has(r.commentId)) return false;
            seen.add(r.commentId);
            return true;
          });
        }
        if (orderBy?.createdAt === "desc") {
          rows.sort((a, b) => b.createdAt - a.createdAt);
        }
        rows = rows.slice(skip, skip + take);
        return rows.map((r) => {
          const out = { ...r };
          if (include?.comment) {
            out.comment = commentsDb[r.commentId]
              ? { ...commentsDb[r.commentId] }
              : null;
          }
          if (select) {
            const s = {};
            for (const k of Object.keys(select)) if (select[k]) s[k] = out[k];
            return s;
          }
          return out;
        });
      },
    },
    eventCommentModerationLog: {
      async create({ data }) {
        const row = { id: cuid("log"), ...data, createdAt: new Date() };
        logs.push(row);
        return row;
      },
      async count({ where }) {
        return logs.filter((l) => applyWhere(l, where)).length;
      },
    },
    eventCommentBlock: {
      async findMany({ where, orderBy, select }) {
        let rows = Object.values(blocks).filter((b) => applyWhere(b, where));
        return rows.map((b) => {
          if (!select) return { ...b };
          const out = {};
          for (const k of Object.keys(select)) if (select[k]) out[k] = b[k];
          return out;
        });
      },
    },
    eventIllicitContentReport: {
      async findFirst({ where }) {
        return (
          Object.values(illicit).find((r) => applyWhere(r, where)) || null
        );
      },
      async count({ where }) {
        return Object.values(illicit).filter((r) => applyWhere(r, where)).length;
      },
      async create({ data }) {
        const row = {
          id: cuid("ill"),
          createdAt: new Date(),
          updatedAt: new Date(),
          status: "RECEIVED",
          ...data,
        };
        illicit[row.id] = row;
        return row;
      },
      async findUnique({ where, include }) {
        const row =
          illicit[where.id] ||
          Object.values(illicit).find((r) => r.reference === where.reference);
        if (!row) return null;
        const out = { ...row };
        if (include?.comment && row.commentId) {
          out.comment = commentsDb[row.commentId]
            ? { ...commentsDb[row.commentId] }
            : null;
        }
        if (include?.decisions) out.decisions = [];
        if (include?.communications) out.communications = [];
        return out;
      },
      async findMany({ where, orderBy, skip = 0, take = 50, include }) {
        let rows = Object.values(illicit).filter((r) => applyWhere(r, where));
        if (orderBy?.createdAt === "desc") {
          rows.sort((a, b) => b.createdAt - a.createdAt);
        }
        rows = rows.slice(skip, skip + take);
        return rows.map((r) => {
          const out = { ...r };
          if (include?.comment && r.commentId) {
            out.comment = commentsDb[r.commentId]
              ? { ...commentsDb[r.commentId] }
              : null;
          }
          return out;
        });
      },
      async update({ where, data }) {
        const row = illicit[where.id];
        Object.assign(row, data, { updatedAt: new Date() });
        return { ...row };
      },
    },
    moderationDecision: {
      async create({ data }) {
        const row = {
          id: cuid("dec"),
          createdAt: new Date(),
          ...data,
        };
        decisions[row.id] = row;
        return row;
      },
      async findUnique({ where }) {
        return decisions[where.id] || null;
      },
      async findMany({ where, orderBy, select }) {
        let rows = Object.values(decisions).filter((d) => applyWhere(d, where));
        if (orderBy?.createdAt === "desc") {
          rows.sort((a, b) => b.createdAt - a.createdAt);
        }
        return rows.map((d) => {
          if (!select) return { ...d };
          const out = {};
          for (const k of Object.keys(select)) if (select[k]) out[k] = d[k];
          return out;
        });
      },
    },
    moderationAppeal: {
      async findFirst({ where }) {
        return Object.values(appeals).find((a) => applyWhere(a, where)) || null;
      },
      async create({ data }) {
        const row = {
          id: cuid("apl"),
          createdAt: new Date(),
          updatedAt: new Date(),
          status: "OPEN",
          ...data,
        };
        appeals[row.id] = row;
        return row;
      },
      async findUnique({ where, include }) {
        const row = appeals[where.id];
        if (!row) return null;
        const out = { ...row };
        if (include?.decision) out.decision = decisions[row.decisionId] || null;
        return out;
      },
      async findMany({ where, orderBy, skip = 0, take = 50, include }) {
        let rows = Object.values(appeals).filter((a) => applyWhere(a, where));
        if (orderBy?.createdAt === "desc") {
          rows.sort((a, b) => b.createdAt - a.createdAt);
        }
        rows = rows.slice(skip, skip + take);
        return rows.map((a) => {
          const out = { ...a };
          if (include?.decision) out.decision = decisions[a.decisionId] || null;
          return out;
        });
      },
      async count({ where }) {
        return Object.values(appeals).filter((a) => applyWhere(a, where)).length;
      },
      async update({ where, data }) {
        const row = appeals[where.id];
        Object.assign(row, data, { updatedAt: new Date() });
        return { ...row };
      },
    },
    moderationCommunicationLog: {
      async create({ data }) {
        const row = { id: cuid("com"), createdAt: new Date(), ...data };
        comms[row.id] = row;
        return row;
      },
    },
    _state: { users, events, commentsDb, reports, illicit, decisions, appeals, logs },
  };
}

// ——— Structure ———
await test("schema EE.5 models + enums + mode restriction", () => {
  assert.match(schemaSrc, /model EventIllicitContentReport/);
  assert.match(schemaSrc, /model ModerationDecision/);
  assert.match(schemaSrc, /model ModerationAppeal/);
  assert.match(schemaSrc, /model ModerationCommunicationLog/);
  assert.match(schemaSrc, /exchangesAdminRestrictedAt/);
  assert.match(schemaSrc, /exchangesAdminRestrictionMode/);
  assert.match(schemaSrc, /enum EventExchangesAdminRestrictionMode/);
  assert.match(schemaSrc, /enum IllicitContentReportStatus/);
  assert.match(schemaSrc, /enum ModerationAppealStatus/);
});

await test("migrations EE.5 additive présentes", () => {
  const mig1900 = fs.readFileSync(
    path.join(root, "prisma/migrations/20261217190000_ee5_admin_moderation_rgpd/migration.sql"),
    "utf8",
  );
  const mig2000 = fs.readFileSync(
    path.join(
      root,
      "prisma/migrations/20261217200000_ee5_admin_restriction_mode/migration.sql",
    ),
    "utf8",
  );
  assert.match(mig1900, /CREATE TABLE IF NOT EXISTS "ModerationDecision"/);
  assert.doesNotMatch(mig1900, /DROP TABLE|DELETE FROM/i);
  assert.match(mig2000, /EventExchangesAdminRestrictionMode/);
  assert.match(mig2000, /ADD COLUMN IF NOT EXISTS "exchangesAdminRestrictionMode"/);
  assert.doesNotMatch(mig2000, /DROP TABLE|DELETE FROM/i);
});

await test("verrou OFF — availability false + continuité dossiers", () => {
  const prev = process.env.AVOTE_EE1_EXCHANGES_ENABLED;
  delete process.env.AVOTE_EE1_EXCHANGES_ENABLED;
  const off = admin.mapModerationAdminAvailability();
  assert.equal(off.available, false);
  assert.equal(off.dossierContinuity, true);
  assert.equal(off.showModerationNav, true);
  process.env.AVOTE_EE1_EXCHANGES_ENABLED = "true";
  const on = admin.mapModerationAdminAvailability();
  assert.equal(on.available, true);
  assert.equal(on.dossierContinuity, true);
  if (prev === undefined) delete process.env.AVOTE_EE1_EXCHANGES_ENABLED;
  else process.env.AVOTE_EE1_EXCHANGES_ENABLED = prev;
});

await test("routes internes + public illicit + recours + deletion", () => {
  assert.match(routesSrc, /\/internal\/moderation\/availability/);
  assert.match(routesSrc, /\/internal\/moderation\/counters/);
  assert.match(routesSrc, /\/public\/illicit-content-reports/);
  assert.match(routesSrc, /\/me\/moderation-appeals/);
  assert.match(routesSrc, /\/me\/moderation-decisions/);
  assert.match(routesSrc, /exchanges-deletion-preview/);
  assert.match(routesSrc, /exchanges-deletion-execute/);
  assert.match(routesSrc, /recordOrganizerRestrictiveDecision/);
  assert.match(routesSrc, /requireAdmin/);
  assert.match(routesSrc, /EXCHANGES_RUNTIME_DISABLED/);
  assert.match(routesSrc, /Continuité dossiers/);
});

await test("NONE | CLOSED | OFF + max restrictif orga/admin", () => {
  const none = {
    exchangesGeneralMode: "OPEN",
    exchangesJournalMode: "OPEN",
    exchangesAdminRestrictedAt: null,
    exchangesAdminRestrictionLiftedAt: null,
  };
  assert.equal(comments.resolveExchangesModeForContext(none, "EVENT"), "OPEN");

  const closed = {
    exchangesGeneralMode: "OPEN",
    exchangesJournalMode: "OFF",
    exchangesAdminRestrictedAt: new Date(),
    exchangesAdminRestrictionScope: "ALL",
    exchangesAdminRestrictionMode: "CLOSED",
    exchangesAdminRestrictionLiftedAt: null,
  };
  assert.equal(comments.resolveExchangesModeForContext(closed, "EVENT"), "CLOSED");
  // Journal déjà OFF orga : max restrictif reste OFF (admin CLOSED ne « relève » pas).
  assert.equal(comments.resolveExchangesModeForContext(closed, "ARTICLE"), "OFF");

  const off = {
    ...closed,
    exchangesAdminRestrictionMode: "OFF",
    exchangesJournalMode: "OPEN",
  };
  assert.equal(comments.resolveExchangesModeForContext(off, "EVENT"), "OFF");
  assert.equal(comments.resolveExchangesModeForContext(off, "ARTICLE"), "OFF");

  assert.equal(comments.mostRestrictiveExchangesMode("OPEN", "CLOSED"), "CLOSED");
  assert.equal(comments.mostRestrictiveExchangesMode("CLOSED", "OFF"), "OFF");
  assert.equal(comments.mostRestrictiveExchangesMode("OPEN", "OFF"), "OFF");
});

await test("orga settings exposent adminRestriction", () => {
  const settings = comments.mapExchangesSettingsPublic({
    exchangesGeneralMode: "OPEN",
    exchangesJournalMode: "OPEN",
    exchangesRequirePremoderation: false,
    miniSiteShowLatestExchanges: false,
    exchangesAdminRestrictedAt: new Date(),
    exchangesAdminRestrictionScope: "GENERAL",
    exchangesAdminRestrictionReason: "abus",
    exchangesAdminRestrictionLiftedAt: null,
  });
  assert.equal(settings.adminRestriction.active, true);
  assert.equal(settings.exchangesGeneralMode, "OPEN");
});

await test("règles contribution restent provisoires", () => {
  assert.equal(comments.CURRENT_CONTRIBUTION_RULES_VERSION, "ee1-v1-draft");
  assert.equal(comments.CONTRIBUTION_RULES_LEGALLY_EFFECTIVE, false);
});

await test("export RGPD étendu EE.5", () => {
  assert.match(exportSrc, /echanges-moderation\.json/);
  assert.match(exportSrc, /collectExchangesPersonalData/);
  assert.match(exportSrc, /echangesModeration/);
});

await test("pas de purge auto / cron dans admin", () => {
  assert.match(adminSrc, /automaticPurgeEnabled:\s*false/);
  assert.match(adminSrc, /destructive:\s*false/);
  assert.doesNotMatch(adminSrc, /node-cron|setInterval\s*\(\s*simulateRetention/);
  assert.match(adminSrc, /dryRun/);
});

await test("isolation votes / voterSessionId", () => {
  assert.doesNotMatch(adminSrc, /voterSessionId/);
  assert.match(libSrc, /EE1_ISOLATION/);
});

// ——— Unitaire mémoire ———
process.env.AVOTE_EE1_EXCHANGES_ENABLED = "true";
process.env.MAIL_ALLOW_LOG = "1";

await test("compteurs plateforme distinguent signalements / commentaires", async () => {
  const uid = cuid("u");
  const eid = cuid("e");
  const cid1 = cuid("cm");
  const cid2 = cuid("cm");
  const prisma = createMemoryPrisma({
    users: {
      [uid]: { id: uid, email: "a@test", contributionsSuspendedAt: new Date() },
    },
    events: { [eid]: { id: eid, userId: uid, exchangesGeneralMode: "OPEN" } },
    comments: {
      [cid1]: { id: cid1, eventId: eid, status: "PUBLISHED", authorUserId: uid, createdAt: new Date(), updatedAt: new Date() },
      [cid2]: { id: cid2, eventId: eid, status: "PUBLISHED", authorUserId: uid, createdAt: new Date(), updatedAt: new Date() },
    },
    reports: {
      r1: { id: "r1", commentId: cid1, status: "OPEN", reason: "spam", createdAt: new Date(), reporterUserId: uid },
      r2: { id: "r2", commentId: cid1, status: "OPEN", reason: "insult", createdAt: new Date(), reporterUserId: null },
      r3: { id: "r3", commentId: cid2, status: "OPEN", reason: "x", createdAt: new Date(), reporterUserId: uid },
    },
  });
  const counters = await admin.getPlatformModerationCounters(prisma);
  assert.equal(counters.openOrdinaryReports, 3);
  assert.equal(counters.reportedCommentsNeedingReview, 2);
  assert.equal(counters.suspendedContributionAccounts, 1);
});

await test("restriction admin + levée préserve modes orga", async () => {
  const actor = cuid("adm");
  const orga = cuid("org");
  const eid = cuid("e");
  const prisma = createMemoryPrisma({
    users: {
      [actor]: { id: actor, email: "admin@t", role: "ADMIN" },
      [orga]: { id: orga, email: "orga@t", role: "USER" },
    },
    events: {
      [eid]: {
        id: eid,
        userId: orga,
        exchangesGeneralMode: "OPEN",
        exchangesJournalMode: "CLOSED",
        exchangesAdminRestrictedAt: null,
        exchangesAdminRestrictionLiftedAt: null,
      },
    },
  });
  const set = await admin.setEventExchangesAdminRestriction(prisma, {
    eventId: eid,
    actorUserId: actor,
    scope: "GENERAL",
    mode: "CLOSED",
    reason: "Incident de sécurité",
    notifyOrganizer: false,
  });
  assert.equal(set.ok, true);
  assert.equal(set.preservedSettings.exchangesGeneralMode, "OPEN");
  assert.equal(set.adminRestriction.mode, "CLOSED");
  const event = prisma._state.events[eid];
  assert.equal(
    comments.resolveExchangesModeForContext(event, "EVENT"),
    "CLOSED",
  );
  // Orga « change » OPEN en base — surcharge admin reste.
  event.exchangesGeneralMode = "OPEN";
  assert.equal(
    comments.resolveExchangesModeForContext(event, "EVENT"),
    "CLOSED",
  );
  const setOff = await admin.setEventExchangesAdminRestriction(prisma, {
    eventId: eid,
    actorUserId: actor,
    scope: "ALL",
    mode: "OFF",
    reason: "Désactivation administrative",
    notifyOrganizer: false,
  });
  assert.equal(setOff.ok, true);
  assert.equal(setOff.adminRestriction.mode, "OFF");
  assert.equal(
    comments.resolveExchangesModeForContext(prisma._state.events[eid], "EVENT"),
    "OFF",
  );
  // Journal orga CLOSED : levée ne doit pas « activer » — reste CLOSED.
  prisma._state.events[eid].exchangesJournalMode = "OFF";
  const lift = await admin.liftEventExchangesAdminRestriction(prisma, {
    eventId: eid,
    actorUserId: actor,
    notifyOrganizer: false,
  });
  assert.equal(lift.ok, true);
  assert.equal(
    comments.resolveExchangesModeForContext(prisma._state.events[eid], "EVENT"),
    "OPEN",
  );
  assert.equal(
    comments.resolveExchangesModeForContext(
      prisma._state.events[eid],
      "ARTICLE",
    ),
    "OFF",
  );
});

await test("décision organisateur → ModerationDecision", async () => {
  const orga = cuid("org");
  const author = cuid("au");
  const eid = cuid("e");
  const cid = cuid("cm");
  const prisma = createMemoryPrisma({
    users: {
      [orga]: { id: orga, email: "o@t" },
      [author]: { id: author, email: "a@t" },
    },
    events: { [eid]: { id: eid, userId: orga } },
    comments: {
      [cid]: {
        id: cid,
        eventId: eid,
        authorUserId: author,
        status: "PUBLISHED",
        body: "x",
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    },
  });
  const recorded = await admin.recordOrganizerRestrictiveDecision(prisma, {
    actorUserId: orga,
    eventId: eid,
    commentId: cid,
    subjectUserId: author,
    nature: "HIDE",
    reason: "Hors sujet",
    notify: false,
  });
  assert.ok(recorded.decision?.reference);
  assert.equal(recorded.decision.authority, "ORGANIZER");
  assert.equal(recorded.decision.nature, "HIDE");
  assert.equal(recorded.decision.subjectUserId, author);

  const block = await admin.recordOrganizerRestrictiveDecision(prisma, {
    actorUserId: orga,
    eventId: eid,
    subjectUserId: author,
    nature: "EVENT_COMMENT_BLOCK",
    reason: "Abus",
    targetType: "USER_EVENT_BLOCK",
    targetId: author,
    notify: false,
  });
  assert.ok(block.decision?.reference);
  assert.equal(block.decision.nature, "EVENT_COMMENT_BLOCK");
});

await test("signalement illicite sans compte + honeypot + ack", async () => {
  const eid = cuid("e");
  const cid = cuid("cm");
  const prisma = createMemoryPrisma({
    events: { [eid]: { id: eid, userId: cuid("u") } },
    comments: {
      [cid]: {
        id: cid,
        eventId: eid,
        context: "EVENT",
        status: "PUBLISHED",
        body: "x",
        authorUserId: cuid("a"),
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    },
  });
  const honey = await admin.submitIllicitContentReport(prisma, {
    commentId: cid,
    explanation: "Contenu potentiellement illicite détaillé ici.",
    declareGoodFaith: true,
    honeypot: "http://spam",
    contactEmail: "x@y.z",
  });
  assert.equal(honey.ok, true);
  assert.equal(honey.honeypot, true);
  assert.equal(Object.keys(prisma._state.illicit).length, 0);

  const ok = await admin.submitIllicitContentReport(prisma, {
    commentId: cid,
    explanation: "Contenu potentiellement illicite détaillé ici.",
    declareGoodFaith: true,
    contactEmail: "reporter@example.com",
    ip: "1.2.3.4",
  });
  assert.equal(ok.ok, true);
  assert.ok(ok.reference.startsWith("ILL-"));
  assert.equal(Object.keys(prisma._state.illicit).length, 1);
});

await test("suspension globale exige motif + décision", async () => {
  const actor = cuid("adm");
  const target = cuid("u");
  const prisma = createMemoryPrisma({
    users: {
      [actor]: { id: actor, email: "a@t" },
      [target]: {
        id: target,
        email: "t@t",
        contributionsSuspendedAt: null,
      },
    },
  });
  const bad = await admin.platformSetContributionsSuspended(prisma, {
    userId: target,
    actorUserId: actor,
    suspend: true,
    reason: "",
    notify: false,
  });
  assert.equal(bad.ok, false);
  assert.equal(bad.code, "REASON_REQUIRED");

  const ok = await admin.platformSetContributionsSuspended(prisma, {
    userId: target,
    actorUserId: actor,
    suspend: true,
    reason: "Abus répétés",
    notify: false,
  });
  assert.equal(ok.ok, true);
  assert.ok(ok.contributionsSuspendedAt);
  assert.ok(ok.decision?.reference);

  const restored = await admin.platformSetContributionsSuspended(prisma, {
    userId: target,
    actorUserId: actor,
    suspend: false,
    reason: "Fin de suspension",
    notify: false,
  });
  assert.equal(restored.ok, true);
  assert.equal(restored.contributionsSuspendedAt, null);
});

await test("recours n’auto-restaure pas", async () => {
  const user = cuid("u");
  const actor = cuid("adm");
  const prisma = createMemoryPrisma({
    users: {
      [user]: { id: user, email: "u@t" },
      [actor]: { id: actor, email: "a@t" },
    },
  });
  const dec = await admin.createModerationDecision(prisma, {
    authority: "PLATFORM",
    actorUserId: actor,
    targetType: "USER_CONTRIBUTIONS",
    targetId: user,
    subjectUserId: user,
    nature: "SUSPEND_CONTRIBUTIONS",
    reason: "Test",
  });
  const filed = await admin.fileModerationAppeal(prisma, {
    decisionId: dec.decision.id,
    appellantUserId: user,
    motive: "Je conteste cette décision pour motif X",
  });
  assert.equal(filed.ok, true);
  const reviewed = await admin.reviewModerationAppeal(prisma, {
    appealId: filed.appeal.id,
    actorUserId: actor,
    status: "OVERTURNED",
    finalDecisionNote: "Infirmation enregistrée sans restauration auto",
    notify: false,
  });
  assert.equal(reviewed.ok, true);
  assert.match(reviewed.note, /Aucune restauration automatique/);
});

await test("simulation retention non destructive", async () => {
  const prisma = createMemoryPrisma({});
  const sim = await admin.simulateRetentionPurge(prisma);
  assert.equal(sim.destructive, false);
  assert.equal(sim.automaticPurgeEnabled, false);
  assert.equal(sim.hypotheses.rejectedCommentsDays, 30);
});

await test("préparation suppression compte dry-run + confirmPhrase", async () => {
  const uid = cuid("u");
  const eid = cuid("e");
  const cid = cuid("cm");
  const prisma = createMemoryPrisma({
    users: {
      [uid]: {
        id: uid,
        email: "u@t",
        publicDisplayName: "Pseudo",
      },
    },
    comments: {
      [cid]: {
        id: cid,
        eventId: eid,
        authorUserId: uid,
        status: "PUBLISHED",
        body: "hello",
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    },
  });
  const preview = await admin.prepareAccountExchangesDeletion(prisma, {
    userId: uid,
    dryRun: true,
  });
  assert.equal(preview.ok, true);
  assert.equal(preview.dryRun, true);
  assert.equal(preview.plan.triggeredByUserDeletionRequestAlone, false);
  assert.equal(prisma._state.commentsDb[cid].status, "PUBLISHED");
  assert.equal(prisma._state.commentsDb[cid].body, "hello");

  const refused = await admin.prepareAccountExchangesDeletion(prisma, {
    userId: uid,
    dryRun: false,
    confirmPhrase: "mauvaise phrase",
  });
  assert.equal(refused.ok, false);
  assert.equal(refused.code, "CONFIRM_REQUIRED");
  assert.equal(prisma._state.commentsDb[cid].status, "PUBLISHED");

  const applied = await admin.prepareAccountExchangesDeletion(prisma, {
    userId: uid,
    dryRun: false,
    confirmPhrase: admin.EXCHANGES_DELETION_CONFIRM_PHRASE,
  });
  assert.equal(applied.ok, true);
  assert.equal(applied.dryRun, false);
  assert.equal(prisma._state.commentsDb[cid].status, "DELETED");
  assert.equal(prisma._state.commentsDb[cid].body, "");
  assert.equal(prisma._state.users[uid].publicDisplayName, null);
});

await test("recours : refus tiers + listMyDecisions", async () => {
  const subject = cuid("s");
  const stranger = cuid("x");
  const actor = cuid("adm");
  const prisma = createMemoryPrisma({
    users: {
      [subject]: { id: subject, email: "s@t" },
      [stranger]: { id: stranger, email: "x@t" },
      [actor]: { id: actor, email: "a@t" },
    },
  });
  const dec = await admin.createModerationDecision(prisma, {
    authority: "PLATFORM",
    actorUserId: actor,
    targetType: "USER_CONTRIBUTIONS",
    targetId: subject,
    subjectUserId: subject,
    nature: "SUSPEND_CONTRIBUTIONS",
    reason: "Test",
  });
  const forbidden = await admin.fileModerationAppeal(prisma, {
    decisionId: dec.decision.id,
    appellantUserId: stranger,
    motive: "Je tente un recours sur un dossier tiers",
  });
  assert.equal(forbidden.ok, false);
  assert.equal(forbidden.code, "FORBIDDEN");

  const mine = await admin.listMyModerationDecisions(prisma, { userId: subject });
  assert.equal(mine.ok, true);
  assert.equal(mine.decisions.length, 1);
  assert.equal(mine.decisions[0].id, dec.decision.id);
});

await test("illicite refusé si verrou OFF", async () => {
  const prev = process.env.AVOTE_EE1_EXCHANGES_ENABLED;
  delete process.env.AVOTE_EE1_EXCHANGES_ENABLED;
  const prisma = createMemoryPrisma({});
  const r = await admin.submitIllicitContentReport(prisma, {
    contentLocator: "https://example/x",
    explanation: "Contenu potentiellement illicite détaillé ici.",
    declareGoodFaith: true,
  });
  assert.equal(r.ok, false);
  assert.equal(r.code, "EXCHANGES_RUNTIME_DISABLED");
  if (prev === undefined) delete process.env.AVOTE_EE1_EXCHANGES_ENABLED;
  else process.env.AVOTE_EE1_EXCHANGES_ENABLED = prev;
});

if (failed) {
  console.error(`\n${failed} test(s) échoué(s)`);
  process.exit(1);
}
console.log("\nEE.5 admin — tous les tests OK");
