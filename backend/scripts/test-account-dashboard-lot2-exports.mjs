/**
 * Lot 2 — Tableau de bord organisateur : exports Excel / CSV.
 * Exécution : npm run test:account-dashboard-lot2
 */
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { readFileSync } from "node:fs";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, "..");
const require = createRequire(import.meta.url);
const ExcelJS = require("exceljs");

const {
  computeAccountAnalyticsPayload,
  averageParticipationPct,
  contactCollectionPct,
} = require(join(root, "lib/accountAnalytics.js"));
const {
  buildAccountAnalyticsCsv,
  EVENT_COMPARE_HEADERS,
} = require(join(root, "lib/accountAnalyticsExportCsv.js"));
const {
  buildAccountAnalyticsExcelWorkbook,
} = require(join(root, "lib/accountAnalyticsExportExcel.js"));
const {
  accountAnalyticsQueryHasFilters,
  buildAccountAnalyticsExportFilename,
  formatActivityPeriodExportFr,
  parisDateStamp,
  parseCsvRow,
  sanitizeExportCell,
} = require(join(root, "lib/accountAnalyticsExportShared.js"));

function test(name, fn) {
  const run = async () => {
    try {
      await fn();
      console.log(`ok — ${name}`);
    } catch (e) {
      console.error(`FAIL — ${name}`);
      throw e;
    }
  };
  return run();
}

function read(rel) {
  return readFileSync(join(root, rel), "utf8");
}

function samplePayload(overrides = {}) {
  const base = computeAccountAnalyticsPayload({
    events: [
      {
        id: "e1",
        title: '=CMD() Soirée "VIP"',
        createdAt: "2026-04-01T10:00:00.000Z",
        polls: [
          { id: "p1", type: "SINGLE" },
          { id: "p2", type: "QUIZ" },
        ],
      },
      {
        id: "e2",
        title: "Atelier",
        createdAt: "2026-05-15T14:00:00.000Z",
        polls: [{ id: "p3", type: "LEAD", leadEnabled: true }],
      },
    ],
    votes: [
      { pollId: "p1", voterSessionId: "s1", createdAt: "2026-04-02T10:00:00.000Z" },
      { pollId: "p1", voterSessionId: "s2", createdAt: "2026-04-03T10:00:00.000Z" },
      { pollId: "p2", voterSessionId: "s1", createdAt: "2026-04-02T11:00:00.000Z" },
    ],
    leads: [
      { eventId: "e1", voterSessionId: "s1", createdAt: "2026-04-02T12:00:00.000Z" },
      { eventId: "e2", voterSessionId: "s9", createdAt: "2026-05-16T09:00:00.000Z" },
    ],
    range: {
      preset: "all",
      from: null,
      to: null,
      fromYmd: null,
      toYmd: null,
    },
    ...overrides,
  });
  return {
    ...base,
    scope: {
      ...(base.scope || {}),
      eventId: null,
      eventTitle: null,
      eventLabel: "Tous les événements",
      ...(overrides.scope || {}),
    },
  };
}

await test("filtres query — détection scope", () => {
  assert.equal(accountAnalyticsQueryHasFilters({ preset: "all" }), false);
  assert.equal(accountAnalyticsQueryHasFilters({ preset: "30d" }), true);
  assert.equal(accountAnalyticsQueryHasFilters({ eventId: "e1" }), true);
  assert.equal(
    accountAnalyticsQueryHasFilters({ preset: "all", from: new Date() }),
    true,
  );
});

await test("filename — Paris + filtres", () => {
  const stamp = parisDateStamp(new Date("2026-06-15T22:30:00.000Z"));
  assert.equal(stamp, "2026-06-16");
  const name = buildAccountAnalyticsExportFilename({
    kind: "xlsx",
    filtered: true,
    generatedAt: new Date("2026-03-10T12:00:00.000Z"),
  });
  assert.equal(name, "avote-tableau-de-bord-2026-03-10-filtres.xlsx");
});

await test("période activité FR", () => {
  assert.equal(formatActivityPeriodExportFr("2026-03-10", "day"), "10/03/2026");
  assert.equal(formatActivityPeriodExportFr("2026-03", "month"), "mars 2026");
});

await test("sanitize formules", () => {
  assert.equal(sanitizeExportCell("=CMD()"), "'=CMD()");
  assert.equal(sanitizeExportCell("+1"), "'+1");
  assert.equal(sanitizeExportCell(12.5), 12.5);
});

await test("CSV — BOM, `;`, FR, sans IDs, formules", () => {
  const payload = samplePayload();
  const csv = buildAccountAnalyticsCsv(payload, { filtered: true });
  assert.equal(csv.headers.join(";"), EVENT_COMPARE_HEADERS.join(";"));
  assert.match(csv.body, /^\ufeff/);
  assert.match(csv.filename, /-filtres\.csv$/);
  const lines = csv.body.replace(/^\ufeff/, "").split("\n");
  const header = parseCsvRow(lines[0]);
  assert.deepEqual(header, [...EVENT_COMPARE_HEADERS]);
  assert.doesNotMatch(csv.body, /event_id|e1;|contact_participants|collection_scope/);
  const row1 = parseCsvRow(lines[1]);
  // titre sanitizé (préfixe ') + échappé CSV
  assert.match(row1[0], /^'=CMD\(\) Soirée "VIP"$/);
  assert.match(row1[1], /^\d{2}\/\d{2}\/\d{4}$/);
  // cohérent avec moteur dashboard
  const e1 = payload.events.find((e) => String(e.title).includes("Soirée"));
  assert.ok(e1);
  assert.equal(Number(row1[2]), e1.pollCount);
  assert.equal(Number(row1[3]), e1.participants);
  assert.equal(Number(row1[4]), e1.voteCount);
  assert.equal(Number(row1[5]), e1.contactsCount);
  assert.equal(Number(row1[6]), e1.participationPct);
  assert.equal(Number(row1[7]), e1.collectionPct);
});

await test("Excel — 4 onglets + KPI + granularité", async () => {
  const from = new Date("2026-04-01T00:00:00.000Z");
  const to = new Date("2026-04-07T23:59:59.999Z");
  const payload = samplePayload({
    requireActivityInPeriod: true,
    range: {
      preset: "7d",
      from,
      to,
      fromYmd: "2026-04-01",
      toYmd: "2026-04-07",
    },
    votes: [
      { pollId: "p1", voterSessionId: "s1", createdAt: "2026-04-02T10:00:00.000Z" },
      { pollId: "p2", voterSessionId: "s1", createdAt: "2026-04-02T11:00:00.000Z" },
    ],
    leads: [
      { eventId: "e1", voterSessionId: "s1", createdAt: "2026-04-02T12:00:00.000Z" },
    ],
  });
  assert.equal(payload.activityGranularity, "day");
  assert.equal(payload.summary.totalEvents, 1);

  const xlsx = await buildAccountAnalyticsExcelWorkbook(payload, {
    filtered: true,
    generatedAt: new Date("2026-04-08T10:00:00.000Z"),
  });
  assert.deepEqual(xlsx.sheets, [
    "Synthèse",
    "Événements",
    "Évolution de l'activité",
    "Analyse par type",
  ]);
  assert.match(xlsx.filename, /\.xlsx$/);

  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(xlsx.buffer);
  assert.equal(wb.worksheets.length, 4);
  assert.equal(wb.getWorksheet("Synthèse").getCell("B9").value, payload.summary.totalEvents);
  assert.equal(
    wb.getWorksheet("Synthèse").getCell("B10").value,
    payload.summary.totalParticipants,
  );
  const evSheet = wb.getWorksheet("Événements");
  assert.equal(evSheet.getCell("A1").value, "Événement");
  assert.equal(evSheet.getCell("G1").value, "Taux participation (%)");
  // % natif Excel
  assert.ok(typeof evSheet.getCell("G2").value === "number");
  const evo = wb.getWorksheet("Évolution de l'activité");
  assert.equal(evo.getCell("A1").value, "Période");
  assert.equal(evo.getCell("B1").value, "Participants");
  // jour affiché FR
  assert.match(String(evo.getCell("A2").value || ""), /\d{2}\/\d{2}\/\d{4}/);
  const types = wb.getWorksheet("Analyse par type");
  assert.equal(types.getCell("A1").value, "Type");
  assert.equal(types.getCell("E1").value, "Participation moyenne (%)");
});

await test("calculs export = dashboard (formules inchangées)", () => {
  assert.equal(
    averageParticipationPct([{ participants: 5 }, { participants: 2 }], 10),
    35,
  );
  assert.equal(contactCollectionPct(1, 2), 50);
  const payload = samplePayload();
  const csv = buildAccountAnalyticsCsv(payload);
  for (const ev of payload.events) {
    assert.match(csv.body, new RegExp(String(ev.participationPct).replace(".", "\\.")));
  }
});

await test("pas de PII dans exports", async () => {
  const payload = samplePayload();
  const csv = buildAccountAnalyticsCsv(payload);
  assert.doesNotMatch(csv.body, /email|phone|firstName|lastName|@/i);
  const xlsx = await buildAccountAnalyticsExcelWorkbook(payload);
  const asText = xlsx.buffer.toString("utf8");
  assert.doesNotMatch(asText, /@example\.com|firstName|lastName/);
});

await test("server — routes export + scope complet", () => {
  const src = read("server.js");
  assert.match(src, /accountAnalyticsExportCsv/);
  assert.match(src, /accountAnalyticsExportExcel/);
  assert.match(src, /\/analytics\/account\/export\.csv/);
  assert.match(src, /\/analytics\/account\/export\.xlsx/);
  assert.match(src, /resolveAccountAnalyticsExportFilters/);
  assert.match(src, /scope.*complet/);
  assert.match(src, /isLiveConsumed:\s*true/);
  // Pas de PDF compte (PDF event analytics hors périmètre Lot 2).
  assert.doesNotMatch(src, /\/analytics\/account\/export\.pdf/);
});

await test("accountAnalytics — plus de CSV rudimentaire inline", () => {
  const src = read("lib/accountAnalytics.js");
  assert.doesNotMatch(src, /event_id.*event_title.*created_at/);
  assert.doesNotMatch(src, /function buildAccountAnalyticsCsv/);
});

console.log("\nAll account-dashboard-lot2 backend tests passed.");
