/**
 * Lot 1 Contacts — helpers query + contrats API server.js.
 * Exécution : npm run test:organizer-contacts-lot1
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, "..");
const require = createRequire(import.meta.url);

const {
  PAGE_SIZES,
  DEFAULT_PAGE_SIZE,
  EXPORT_MAX,
  parseLeadsListQuery,
  buildLeadsWhere,
  marketingAcceptedWhere,
  mapLeadRow,
} = require(join(root, "lib/organizerLeadsQuery.js"));

function test(name, fn) {
  try {
    fn();
    console.log(`ok — ${name}`);
  } catch (e) {
    console.error(`FAIL — ${name}`);
    throw e;
  }
}

test("pagination — défaut 50, tailles 25/50/100", () => {
  assert.equal(DEFAULT_PAGE_SIZE, 50);
  assert.deepEqual([...PAGE_SIZES], [25, 50, 100]);
  const d = parseLeadsListQuery({});
  assert.equal(d.limit, 50);
  assert.equal(d.page, 1);
  assert.equal(d.exportMode, false);
  assert.equal(parseLeadsListQuery({ limit: "25" }).limit, 25);
  assert.equal(parseLeadsListQuery({ limit: "100" }).limit, 100);
  assert.equal(parseLeadsListQuery({ limit: "999" }).limit, 50);
  assert.equal(parseLeadsListQuery({ page: "3" }).page, 3);
});

test("export / all — EXPORT_MAX sans page", () => {
  assert.ok(EXPORT_MAX >= 1000);
  const exp = parseLeadsListQuery({ export: "1" });
  assert.equal(exp.exportMode, true);
  assert.equal(exp.limit, EXPORT_MAX);
  const all = parseLeadsListQuery({ all: "1" });
  assert.equal(all.allMode, true);
  assert.equal(all.exportMode, false);
  assert.equal(all.limit, EXPORT_MAX);
});

test("filtres — source, consent, q, questionId, dates", () => {
  const p = parseLeadsListQuery({
    source: "contest",
    consent: "accepted",
    q: " Dupont ",
    questionId: "poll_1",
    from: "2026-01-01",
    to: "2026-01-31",
    eventId: "ev_1",
  });
  assert.equal(p.sourceFilter, "contest");
  assert.equal(p.consentFilter, "accepted");
  assert.equal(p.qRaw, "Dupont");
  assert.equal(p.questionId, "poll_1");
  assert.ok(p.fromDate instanceof Date);
  assert.ok(p.toDate instanceof Date);
  assert.equal(p.eventIdFilter, "ev_1");
});

test("where global — exclut TEST + lastName searchable", () => {
  const where = buildLeadsWhere({
    userId: "u1",
    excludeTestEvents: true,
    qRaw: "marie",
    sourceFilter: "lead",
    consentFilter: "accepted",
  });
  assert.equal(where.event.userId, "u1");
  assert.equal(where.event.isLiveConsumed, true);
  assert.ok(Array.isArray(where.AND));
  const qOr = where.AND.find((x) => Array.isArray(x.OR));
  assert.ok(qOr.OR.some((c) => c.lastName));
  assert.ok(where.AND.some((x) => x.poll && x.poll.NOT));
  assert.deepEqual(
    where.AND.find((x) => x.consents)?.consents || marketingAcceptedWhere().consents,
    marketingAcceptedWhere().consents,
  );
});

test("where event — questionId + onlyTestEvents helper", () => {
  const where = buildLeadsWhere({
    eventId: "ev9",
    questionId: "p2",
  });
  assert.equal(where.eventId, "ev9");
  assert.ok(where.AND.some((x) => x.pollId === "p2"));

  const testOnly = buildLeadsWhere({
    userId: "u1",
    onlyTestEvents: true,
  });
  assert.equal(testOnly.event.isLiveConsumed, false);
});

test("mapLeadRow — marketingConsentAccepted + event optionnel", () => {
  const resolveDef = () => ({ templateKey: "contact", fields: [] });
  const resolveDisplay = () => [];
  const row = mapLeadRow(
    {
      id: "l1",
      eventId: "e1",
      pollId: "p1",
      firstName: "Ada",
      lastName: "Lovelace",
      phone: "0600000000",
      email: "a@b.c",
      answers: null,
      consents: { marketing: { accepted: true } },
      createdAt: new Date("2026-01-02T12:00:00.000Z"),
      poll: { order: 0, question: "Q?", type: "LEAD", formTemplateKey: "contact" },
      event: { title: "Demo" },
    },
    resolveDef,
    resolveDisplay,
    { includeEvent: true },
  );
  assert.equal(row.marketingConsentAccepted, true);
  assert.equal(row.eventTitle, "Demo");
  assert.equal(row.lastName, "Lovelace");
  assert.match(row.createdAt, /^2026-01-02/);
});

test("server.js — me/leads + event leads Lot 1 contrats", () => {
  const src = readFileSync(join(root, "server.js"), "utf8");
  assert.ok(src.includes('require("./lib/organizerLeadsQuery")'));
  assert.ok(src.includes("excludeTestEvents: true"));
  assert.ok(src.includes("excludedTestCount"));
  assert.ok(src.includes("EXPORT_BLOCKED_TEST_MODE"));
  assert.ok(src.includes("computeLeadsKpis"));
  assert.ok(src.includes("exportAllowed"));
  const meIdx = src.indexOf('app.get("/me/leads"');
  const evIdx = src.indexOf('app.get("/events/:eventId/leads"');
  assert.ok(meIdx > 0 && evIdx > meIdx);
  const meBlock = src.slice(meIdx, evIdx);
  assert.ok(meBlock.includes("excludeTestEvents: true"));
  assert.ok(meBlock.includes("kpis"));
  const evBlock = src.slice(evIdx, evIdx + 4500);
  assert.ok(evBlock.includes("EXPORT_BLOCKED_TEST_MODE"));
  assert.ok(evBlock.includes("exportMode"));
});

console.log("\nOK — organizer contacts lot1");
