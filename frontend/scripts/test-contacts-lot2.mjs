/**
 * Lot 2 Contacts — menu Exporter, fiche consentement, libellé D7.
 * Exécution : npm run test:contacts-lot2
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, "..");

const { normalizeLeadsListResponse } = await import(
  pathToFileURL(join(root, "lib/forms/contactsList.js")).href
);
const { buildLeadsCsv } = await import(
  pathToFileURL(join(root, "lib/forms/leadsCrm.js")).href
);
const { consentsProofDetailRows } = await import(
  pathToFileURL(join(root, "lib/forms/rgpdConsent.js")).href
);

function test(name, fn) {
  try {
    fn();
    console.log(`ok — ${name}`);
  } catch (e) {
    console.error(`FAIL — ${name}`);
    throw e;
  }
}

function read(rel) {
  return readFileSync(join(root, rel), "utf8");
}

test("normalize — scopeTotal", () => {
  const n = normalizeLeadsListResponse({
    leads: [],
    total: 12,
    scopeTotal: 40,
  });
  assert.equal(n.total, 12);
  assert.equal(n.scopeTotal, 40);
  const arr = normalizeLeadsListResponse([{ id: "1" }]);
  assert.equal(arr.scopeTotal, 1);
});

test("CSV client — colonnes harmonisées + Consentement", () => {
  const csv = buildLeadsCsv(
    [
      {
        createdAt: "2026-01-01T10:00:00.000Z",
        pollType: "LEAD",
        pollQuestion: "Q1",
        firstName: "Ada",
        lastName: "L",
        phone: "0612345678",
        email: "a@b.c",
        eventTitle: "Ev",
        marketingConsentStatus: "accepted",
      },
    ],
    { bom: false },
  );
  const header = csv.split("\n")[0];
  assert.match(header, /Date;Événement;Source;Question;Prénom;Nom;Téléphone;E-mail;Consentement/);
  assert.match(csv, /Accord/);
  assert.match(csv, /Formulaire/);
});

test("fiche — statut consentement + libellé D7", () => {
  const detail = read("components/admin/LeadAnswersDetail.jsx");
  assert.match(detail, /Consentement/);
  assert.match(detail, /marketingConsentStatusLabel/);
  const rows = consentsProofDetailRows({
    neverPrechecked: true,
    marketing: { accepted: false },
  });
  const pre = rows.find((r) => r.label === "Cases précochées");
  assert.equal(
    pre?.value,
    "Les cases de consentement n'étaient pas précochées.",
  );
  assert.doesNotMatch(pre?.value || "", /Non \(conforme D7\)/);
});

test("ContactsWorkspace — menu Exporter style Stats", () => {
  const src = read("components/admin/contacts/ContactsWorkspace.jsx");
  assert.match(src, /exporting \? "Export…" : "Exporter"/);
  assert.doesNotMatch(src, /Exporter CSV/);
  assert.match(src, /av-contacts-export-menu/);
  assert.match(src, /Correspondant aux filtres/);
  assert.match(src, /Tous \(/);
  assert.match(src, /Excel \(\.xlsx\)/);
  assert.match(src, /CSV \(\.csv\)/);
  assert.match(src, /\/me\/leads\/export\.\$\{kind\}/);
  assert.match(src, /leads\/export\.\$\{kind\}/);
  assert.match(src, /scopeTotal/);
  assert.match(src, /downloadExport/);
  assert.doesNotMatch(src, /buildLeadsCsv/);
  // Largeur Lot 1 bis intacte
  assert.match(src, /adminContentMaxWidth\("workspace"\)/);
  assert.doesNotMatch(src, /max-width:\s*100%/);
});

test("analytics Stats — menu Exporter non régressé", () => {
  const page = read("app/admin/event/[eventId]/analytics/page.jsx");
  assert.match(page, /downloadExport/);
  assert.match(page, /Rapport Excel \(\.xlsx\)/);
  assert.match(page, /export\.xlsx/);
});

console.log("\nOK — contacts lot2");
