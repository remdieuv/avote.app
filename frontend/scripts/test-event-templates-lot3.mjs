/**
 * V1A Lot 3 — UI modèles d’événements (nav + création + cartes).
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  ACCOUNT_HEADER_MENU_ITEMS,
  ACCOUNT_NAV_ITEMS,
} from "../lib/accountNav.js";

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

test("nav + menu : entrée Mes modèles", () => {
  const navItem = ACCOUNT_NAV_ITEMS.find((i) => i.id === "templates");
  assert.ok(navItem);
  assert.equal(navItem.href, "/admin/account/templates");
  assert.match(navItem.label, /modèles/i);
  assert.equal(navItem.iconId, "templates");

  const menuItem = ACCOUNT_HEADER_MENU_ITEMS.find((i) =>
    /modèles/i.test(i.label),
  );
  assert.ok(menuItem);
  assert.equal(menuItem.href, "/admin/account/templates");
  assert.equal(menuItem.iconId, "templates");

  const ids = ACCOUNT_NAV_ITEMS.map((i) => i.id);
  const profilesIdx = ids.indexOf("profiles");
  const templatesIdx = ids.indexOf("templates");
  assert.ok(profilesIdx >= 0 && templatesIdx === profilesIdx + 1);
});

test("page + panel + icône présents", () => {
  assert.ok(
    fs.existsSync(path.join(root, "app/admin/account/templates/page.jsx")),
  );
  const panel = fs.readFileSync(
    path.join(root, "components/account/EventTemplatesPanel.jsx"),
    "utf8",
  );
  assert.match(panel, /EventTemplatesPanel/);
  assert.match(panel, /Nouveau modèle/);
  assert.match(panel, /Dupliquer/);
  assert.match(panel, /Définir par défaut/);

  const icons = fs.readFileSync(
    path.join(root, "components/account/AccountNavIcons.jsx"),
    "utf8",
  );
  assert.match(icons, /function IconAccountTemplates|IconAccountTemplates/);
  assert.match(icons, /templates:\s*IconAccountTemplates/);
});

test("création événement : sélection modèle + défaut profil", () => {
  const fields = fs.readFileSync(
    path.join(root, "components/admin/EventOrganizerTemplateFields.jsx"),
    "utf8",
  );
  assert.match(fields, /compatibleTemplates/);
  assert.match(fields, /création standard/);
  assert.match(fields, /isDefault/);

  const createPage = fs.readFileSync(
    path.join(root, "app/admin/page.js"),
    "utf8",
  );
  assert.match(createPage, /eventTemplateId:\s*createEventTemplateId/);
  assert.match(createPage, /setEventTemplates/);
  assert.match(createPage, /EventOrganizerTemplateFields/);
});

test("Mes événements : enregistrer comme modèle", () => {
  const events = fs.readFileSync(
    path.join(root, "app/admin/events/page.js"),
    "utf8",
  );
  assert.match(events, /save-as-template/);
  assert.match(events, /onSaveAsTemplate=\{openSaveAsTemplate\}/);
  assert.match(events, /SaveEventAsTemplateModal/);
  assert.doesNotMatch(events, /window\.prompt/);

  const card = fs.readFileSync(
    path.join(root, "components/admin/EventDashboardCard.jsx"),
    "utf8",
  );
  const shared = fs.readFileSync(
    path.join(root, "components/admin/OrganizedEventShared.jsx"),
    "utf8",
  );
  assert.match(card, /onSaveAsTemplate/);
  assert.match(shared, /En modèle/);
});

if (failed > 0) {
  console.error(`\n${failed} test(s) en échec`);
  process.exit(1);
}
console.log("\nTous les tests frontend Lot 3 modèles OK");
