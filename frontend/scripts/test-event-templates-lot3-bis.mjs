/**
 * V1A Lot 3 bis — ergonomie UI modèles (bloc haut création + modale save-as-template).
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, "..");

let failed = 0;
function test(name, fn) {
  try {
    fn();
    console.log(`ok — ${name}`);
  } catch (e) {
    failed += 1;
    console.error(`FAIL — ${name}`, e);
  }
}

/** @param {string} rel */
function read(rel) {
  return fs.readFileSync(path.join(root, rel), "utf8");
}

test("création : infos événement avant visibilité et organisateur", () => {
  const page = read("app/admin/page.js");
  assert.match(page, /create-event-organizer-template/);
  assert.match(page, /Visibilité et organisateur/);
  assert.match(page, /EventOrganizerTemplateFields/);
  assert.match(page, /includeOrganizerTemplate=\{false\}/);

  const infoIdx = page.indexOf('data-testid="create-event-info"');
  const visIdx = page.indexOf('data-testid="create-event-visibility"');
  const orgIdx = page.indexOf("create-event-organizer-template");
  assert.ok(infoIdx > 0 && visIdx > infoIdx && orgIdx > visIdx, "infos, puis visibilité, puis organisateur");

  const fields = read("components/admin/EventOrganizerTemplateFields.jsx");
  assert.match(fields, /profil organisateur/i);
  assert.match(fields, /Créer un profil organisateur/);
  assert.match(fields, /compatibleTemplates\.length > 0/);
  assert.match(fields, /isDefault/);
  assert.match(fields, /onEventTemplateChange/);
  assert.match(fields, /create-organizer-profile-select/);
  assert.match(fields, /create-event-template-select/);
});

test("EventStructuredInfoFields : orga/modèle optionnel (édition conserve)", () => {
  const fields = read("components/admin/EventStructuredInfoFields.jsx");
  assert.match(fields, /includeOrganizerTemplate/);
  assert.match(fields, /Profil organisateur/);
});

test("modale AVOTE save-as-template : pas de prompt natif", () => {
  const modal = read("components/admin/SaveEventAsTemplateModal.jsx");
  assert.match(modal, /SaveEventAsTemplateModal/);
  assert.match(modal, /Enregistrer comme modèle/);
  assert.match(modal, /Annuler/);
  assert.match(modal, /Enregistrer/);
  assert.match(modal, /AVOTE_ACCENT|AVOTE_GRADIENT/);
  assert.match(modal, /save-event-as-template-modal/);
  assert.match(modal, /defaultName|eventTitle/);

  const events = read("app/admin/events/page.js");
  assert.match(events, /SaveEventAsTemplateModal/);
  assert.match(events, /confirmSaveAsTemplate/);
  assert.match(events, /Modèle enregistré/);
  assert.doesNotMatch(events, /window\.prompt/);
});

test("pas de migration Prisma / pas de règle métier backend dans ce lot", () => {
  assert.doesNotMatch(
    read("app/admin/page.js"),
    /prisma|migrate/i,
  );
  assert.ok(
    !fs.existsSync(
      path.join(
        root,
        "../backend/prisma/migrations/20261215110000_event_templates_lot3_bis",
      ),
    ),
  );
});

if (failed > 0) {
  console.error(`\n${failed} test(s) en échec`);
  process.exit(1);
}
console.log("\nTous les tests frontend Lot 3 bis OK");
