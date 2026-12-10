/**
 * Lot 1 bis Contacts — largeur, fiche LeadCapture, consentement 3 états, UI.
 * Exécution : npm run test:contacts-lot1-bis
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, "..");

const {
  leadDetailRows,
  leadDetailSections,
} = await import(pathToFileURL(join(root, "lib/forms/leadsCrm.js")).href);

const {
  marketingConsentStatus,
  marketingConsentStatusLabel,
  formatContactName,
} = await import(pathToFileURL(join(root, "lib/forms/contactsList.js")).href);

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

test("fiche — HabitantFictif82 : LeadCapture + answers vides", () => {
  const lead = {
    firstName: "HabitantFictif82",
    lastName: "Dupont",
    phone: "0612345678",
    email: "h@example.com",
    answers: {},
    answersDisplay: [
      { fieldId: "fld_firstName", label: "Prénom", value: "" },
      { fieldId: "fld_phone", label: "Téléphone", value: "" },
      { fieldId: "fld_email", label: "E-mail", value: "" },
      { fieldId: "fld_city", label: "Ville", value: "" },
    ],
    formDefinition: {
      fields: [
        { id: "fld_firstName", label: "Prénom", slot: "firstName", type: "short_text" },
        { id: "fld_phone", label: "Téléphone", slot: "phone", type: "phone" },
        { id: "fld_email", label: "E-mail", slot: "email", type: "email" },
        { id: "fld_city", label: "Ville", slot: null, type: "short_text" },
      ],
    },
  };
  const { primary, complementary } = leadDetailSections(lead);
  assert.ok(primary.some((r) => r.value === "HabitantFictif82"));
  assert.ok(primary.some((r) => r.label === "Téléphone" && r.value === "0612345678"));
  assert.equal(complementary.length, 0, "pas de lignes vides complémentaires");
  const rows = leadDetailRows(lead);
  assert.ok(rows.every((r) => String(r.value || "").trim()));
  assert.ok(!rows.some((r) => r.value === "—"));
});

test("fiche — complémentaires réelles sans doublon slot", () => {
  const { primary, complementary } = leadDetailSections({
    firstName: "Ada",
    phone: "0600000000",
    answersDisplay: [
      { fieldId: "fld_firstName", label: "Prénom", value: "Ada" },
      { fieldId: "fld_city", label: "Ville", value: "Lyon" },
    ],
    formDefinition: {
      fields: [
        { id: "fld_firstName", label: "Prénom", slot: "firstName", type: "short_text" },
        { id: "fld_city", label: "Ville", slot: null, type: "short_text" },
      ],
    },
  });
  assert.equal(primary.filter((r) => r.label === "Prénom").length, 1);
  assert.ok(complementary.some((r) => r.label === "Ville" && r.value === "Lyon"));
  assert.ok(!complementary.some((r) => r.label === "Prénom"));
});

test("consentement — 3 états distincts", () => {
  assert.equal(marketingConsentStatus(null), "not_collected");
  assert.equal(marketingConsentStatus({}), "not_collected");
  assert.equal(
    marketingConsentStatus({ marketing: { accepted: true } }),
    "accepted",
  );
  assert.equal(
    marketingConsentStatus({ marketing: { accepted: false } }),
    "refused",
  );
  assert.equal(marketingConsentStatusLabel("accepted"), "Accord");
  assert.equal(marketingConsentStatusLabel("refused"), "Refus");
  assert.equal(marketingConsentStatusLabel("not_collected"), "Non recueilli");
});

test("formatContactName", () => {
  assert.equal(formatContactName("Ada", "Lovelace"), "Ada Lovelace");
  assert.equal(formatContactName("Ada", ""), "Ada");
  assert.equal(formatContactName("", null), "");
});

test("ContactsWorkspace — largeur centrée + UI Lot 1 bis", () => {
  const src = read("components/admin/contacts/ContactsWorkspace.jsx");
  assert.match(src, /adminContentMaxWidth/);
  assert.match(src, /av-contacts-kpi-value/);
  assert.match(src, /filtersOpen|Plus de filtres/);
  assert.match(src, /formatContactName/);
  assert.match(src, /av-contacts-event-link/);
  assert.ok(!src.includes(">\n                          Événement\n                        </Link>"));
  assert.ok(!/className=\"av-contacts-link\"\s*>\s*Événement\s*</.test(src));
  assert.match(src, /Non recueilli/);
  assert.match(src, /Accord/);
  assert.match(src, /Refus/);
  assert.match(src, /max-width: \$\{adminContentMaxWidth/);
  assert.doesNotMatch(src, /max-width:\s*100%/);
});

test("analytics — largeur centrée (layout only)", () => {
  const src = read("app/admin/event/[eventId]/analytics/page.jsx");
  assert.match(src, /adminContentMaxWidth\("workspace"\)/);
  assert.match(src, /margin:\s*["']0 auto["']/);
});

test("LeadAnswersDetail — sections Coordonnées / complémentaires", () => {
  const src = read("components/admin/LeadAnswersDetail.jsx");
  assert.match(src, /leadDetailSections/);
  assert.match(src, /Coordonnées/);
  assert.match(src, /Réponses complémentaires/);
  assert.match(src, /Consentement/);
  assert.match(src, /marketingConsentStatusLabel/);
});

console.log("\nOK — contacts lot1 bis");
