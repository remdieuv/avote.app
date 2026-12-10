/**
 * Lot 2 Contacts — exports Excel / CSV + garde TEST + fixture 1000.
 * Exécution : npm run test:organizer-contacts-lot2
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, "..");
const require = createRequire(import.meta.url);
const ExcelJS = require("exceljs");

const {
  buildContactsExportFilename,
  buildContactsExportHeaders,
  buildContactsExportRowValues,
  consentLabelFromLead,
  contactSourceLabel,
  leadsQueryHasFilters,
  parisDateStamp,
  phoneAsExportText,
  parseCsvRow,
  BASE_HEADERS,
} = require(join(root, "lib/organizerContactsExportShared.js"));
const { buildContactsCsv } = require(join(root, "lib/organizerContactsExportCsv.js"));
const {
  buildContactsExcelWorkbook,
} = require(join(root, "lib/organizerContactsExportExcel.js"));
const {
  parseLeadsListQuery,
  buildLeadsScopeWhere,
  EXPORT_MAX,
} = require(join(root, "lib/organizerLeadsQuery.js"));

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

function fixtureLead(i, opts = {}) {
  const phone = `06${String(10000000 + (i % 89999999)).padStart(8, "0")}`;
  return {
    id: `l${i}`,
    pollId: opts.pollId || (i % 3 === 0 ? "p2" : "p1"),
    pollOrder: opts.pollOrder ?? (i % 3 === 0 ? 1 : 0),
    pollQuestion: opts.pollQuestion || (i % 3 === 0 ? "Concours" : "Formulaire Q"),
    pollType: opts.pollType || (i % 5 === 0 ? "CONTEST_ENTRY" : "LEAD"),
    firstName: opts.firstName || `Prenom${i}`,
    lastName: opts.lastName || `Nom${i}`,
    phone: opts.phone ?? phone,
    email: opts.email ?? `user${i}@example.com`,
    eventTitle: opts.eventTitle || "Soirée Paris",
    eventId: "ev1",
    consents:
      opts.consents !== undefined
        ? opts.consents
        : i % 4 === 0
          ? { marketing: { accepted: true } }
          : i % 4 === 1
            ? { marketing: { accepted: false } }
            : null,
    marketingConsentStatus:
      opts.marketingConsentStatus ||
      (i % 4 === 0 ? "accepted" : i % 4 === 1 ? "refused" : "not_collected"),
    createdAt: new Date(Date.UTC(2026, 0, 1 + (i % 28), 10, i % 60)).toISOString(),
    formDefinition: {
      fields: [
        { id: "fld_firstName", label: "Prénom", slot: "firstName", type: "short_text" },
        { id: "fld_city", label: "Ville", slot: null, type: "short_text" },
      ],
    },
    answers: opts.answers ?? { fld_city: i % 7 === 0 ? "Lyon" : "" },
    answersDisplay: opts.answersDisplay ?? [
      { fieldId: "fld_firstName", label: "Prénom", value: opts.firstName || `Prenom${i}` },
      {
        fieldId: "fld_city",
        label: "Ville",
        value: i % 7 === 0 ? "Lyon" : "",
      },
    ],
  };
}

await test("labels — source + consentement", () => {
  assert.equal(contactSourceLabel("LEAD"), "Formulaire");
  assert.equal(contactSourceLabel("CONTEST_ENTRY"), "Concours");
  assert.equal(consentLabelFromLead(null), "Non recueilli");
  assert.equal(consentLabelFromLead({ marketing: { accepted: true } }), "Accord");
  assert.equal(consentLabelFromLead({ marketing: { accepted: false } }), "Refus");
});

await test("filename — Europe/Paris + slug + filtres", () => {
  const stamp = parisDateStamp(new Date("2026-06-15T22:30:00.000Z"));
  // 15 juin 22:30 UTC = 16 juin Europe/Paris (CEST)
  assert.equal(stamp, "2026-06-16");
  const global = buildContactsExportFilename({ kind: "csv" });
  assert.match(global, /^avote-contacts-\d{4}-\d{2}-\d{2}\.csv$/);
  const ev = buildContactsExportFilename({
    kind: "xlsx",
    eventTitle: "Soirée d'été !",
    filtered: true,
    generatedAt: new Date("2026-03-10T12:00:00.000Z"),
  });
  assert.match(ev, /^avote-contacts-soiree-d-ete-2026-03-10-filtres\.xlsx$/);
});

await test("phoneAsExportText — zéros + formules", () => {
  assert.equal(phoneAsExportText("0612345678"), "0612345678");
  assert.equal(phoneAsExportText("=CMD()"), "'=CMD()");
  assert.equal(phoneAsExportText("+33601020304"), "'+33601020304");
});

await test("CSV — BOM, `;`, consentement, LeadCapture coords", () => {
  const rows = [
    fixtureLead(1, {
      firstName: "HabitantFictif82",
      phone: "0612345678",
      answers: {},
      answersDisplay: [
        { fieldId: "fld_firstName", label: "Prénom", value: "" },
        { fieldId: "fld_city", label: "Ville", value: "" },
      ],
      consents: { marketing: { accepted: true } },
      marketingConsentStatus: "accepted",
    }),
    fixtureLead(2, {
      pollType: "CONTEST_ENTRY",
      consents: null,
      marketingConsentStatus: "not_collected",
      answersDisplay: [
        { fieldId: "fld_city", label: "Ville", value: "Nantes" },
      ],
    }),
  ];
  const csv = buildContactsCsv(rows, { eventTitle: "Soirée", filtered: true });
  assert.equal(csv.body.charCodeAt(0), 0xfeff);
  assert.match(csv.filename, /-filtres\.csv$/);
  const lines = csv.body.replace(/^\uFEFF/, "").split("\n");
  const headers = parseCsvRow(lines[0]);
  assert.deepEqual(headers.slice(0, BASE_HEADERS.length), [...BASE_HEADERS]);
  assert.ok(headers.includes("Consentement"));
  assert.ok(lines[1].includes("HabitantFictif82"));
  assert.ok(lines[1].includes("0612345678"));
  assert.ok(lines[1].includes("Accord"));
  assert.ok(lines[1].includes("Formulaire"));
  assert.ok(lines[2].includes("Concours"));
  assert.ok(lines[2].includes("Non recueilli"));
  assert.ok(lines[2].includes("Nantes"));
  // sanitize formule
  const evil = buildContactsCsv([
    fixtureLead(9, { firstName: "=1+1", email: "+hack@x.com" }),
  ]);
  assert.match(evil.body, /'=1\+1/);
});

await test("Excel — feuille Contacts, freeze, autofilter, tél texte", async () => {
  const rows = [
    fixtureLead(1, { phone: "0611223344" }),
    fixtureLead(2, { phone: "0700000001", pollType: "CONTEST_ENTRY" }),
  ];
  const xlsx = await buildContactsExcelWorkbook(rows, {
    eventTitle: "Forum",
    filtered: false,
  });
  assert.deepEqual(xlsx.sheets, ["Contacts"]);
  assert.match(xlsx.filename, /^avote-contacts-forum-\d{4}-\d{2}-\d{2}\.xlsx$/);
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(xlsx.buffer);
  const ws = wb.getWorksheet("Contacts");
  assert.ok(ws);
  assert.equal(ws.getRow(1).getCell(1).value, "Date");
  assert.equal(ws.getRow(1).getCell(9).value, "Consentement");
  assert.equal(ws.views?.[0]?.state, "frozen");
  assert.ok(ws.autoFilter);
  const phoneCell = ws.getRow(2).getCell(7);
  assert.equal(String(phoneCell.value), "0611223344");
  assert.equal(phoneCell.numFmt, "@");
});

await test("fixture 1000 contacts — CSV + Excel sous plafond", async () => {
  assert.ok(EXPORT_MAX >= 1000);
  const rows = Array.from({ length: 1000 }, (_, i) => fixtureLead(i));
  const t0 = Date.now();
  const csv = buildContactsCsv(rows, { eventTitle: "Charge" });
  const xlsx = await buildContactsExcelWorkbook(rows, { eventTitle: "Charge" });
  const elapsed = Date.now() - t0;
  const lines = csv.body.replace(/^\uFEFF/, "").split("\n");
  assert.equal(lines.length, 1001);
  assert.equal(csv.rowCount, 1000);
  assert.equal(xlsx.rowCount, 1000);
  assert.ok(xlsx.buffer.length > 20_000);
  assert.ok(xlsx.buffer.length < 8_000_000);
  console.log(
    `    volume1000: ${elapsed}ms · xlsx=${xlsx.buffer.length}B · csv=${Buffer.byteLength(csv.body)}B`,
  );
  assert.ok(elapsed < 30_000, `export 1000 trop lent: ${elapsed}ms`);
});

await test("headers / row values — colonnes harmonisées", () => {
  const rows = [fixtureLead(1), fixtureLead(2, { pollId: "p2", pollOrder: 1 })];
  const headers = buildContactsExportHeaders(rows);
  assert.ok(headers[0] === "Date");
  assert.ok(headers.includes("Événement"));
  assert.ok(headers.includes("Consentement"));
  const vals = buildContactsExportRowValues(rows[0], headers.slice(BASE_HEADERS.length), {
    multiPoll: true,
  });
  assert.equal(vals.length, headers.length);
});

await test("leadsQueryHasFilters + scope where", () => {
  assert.equal(leadsQueryHasFilters(parseLeadsListQuery({})), false);
  assert.equal(
    leadsQueryHasFilters(parseLeadsListQuery({ source: "lead" })),
    true,
  );
  assert.equal(leadsQueryHasFilters(parseLeadsListQuery({ q: "x" })), true);
  const scope = buildLeadsScopeWhere({ userId: "u1", excludeTestEvents: true });
  assert.equal(scope.event.userId, "u1");
  assert.equal(scope.event.isLiveConsumed, true);
  assert.equal(scope.AND, undefined);
});

await test("routes server — auth, owner, TEST, no PII logs", () => {
  const server = read("server.js");
  for (const path of [
    "/me/leads/export.csv",
    "/me/leads/export.xlsx",
    "/events/:eventId/leads/export.csv",
    "/events/:eventId/leads/export.xlsx",
  ]) {
    assert.ok(server.includes(`"${path}"`), path);
  }
  assert.match(server, /loadOrganizerContactsExportPayload/);
  assert.match(server, /EXPORT_BLOCKED_TEST_MODE/);
  assert.match(server, /buildContactsExcelWorkbook/);
  assert.match(server, /buildContactsCsv/);
  assert.match(server, /scopeTotal/);
  // Pas de console.log des rows
  assert.doesNotMatch(
    server.slice(server.indexOf("loadOrganizerContactsExportPayload")),
    /console\.(log|info)\([^)]*rows/,
  );
});

await test("Stats exports — non-régression présence libs", () => {
  assert.ok(read("lib/eventAnalyticsExportExcel.js").includes("buildExcelWorkbook"));
  assert.ok(read("lib/eventAnalyticsExportCsv.js").includes("buildResultsCsv"));
  assert.ok(read("lib/eventAnalyticsExportShared.js").includes("sanitizeExportCell"));
  const server = read("server.js");
  assert.match(server, /analytics\/export\.xlsx/);
  assert.match(server, /analytics\/export\.csv/);
});

console.log("\nOK — contacts lot2 exports");
