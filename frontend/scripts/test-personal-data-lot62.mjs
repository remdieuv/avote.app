/**
 * V1A Lot 6.2 — UI Mes données personnelles + nav + politique.
 * Exécution : npm run test:personal-data-lot62
 */
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");

const {
  ACCOUNT_HEADER_MENU_ITEMS,
  ACCOUNT_NAV_ITEMS,
} = await import(pathToFileURL(join(root, "lib/accountNav.js")).href);

let failed = 0;
/** @param {string} name @param {() => void} fn */
function test(name, fn) {
  try {
    fn();
    console.log(`ok — ${name}`);
  } catch (e) {
    failed += 1;
    console.error(`FAIL — ${name}`);
    console.error(e);
  }
}

/** @param {string} rel */
function read(rel) {
  return readFileSync(join(root, rel), "utf8");
}

test("nav + menu : Mes données personnelles avant Aide", () => {
  const navIds = ACCOUNT_NAV_ITEMS.map((i) => i.id);
  const helpIdx = navIds.indexOf("help");
  const dataIdx = navIds.indexOf("personal-data");
  assert.ok(dataIdx >= 0);
  assert.ok(helpIdx >= 0);
  assert.ok(dataIdx < helpIdx, "personal-data doit précéder help");
  const item = ACCOUNT_NAV_ITEMS[dataIdx];
  assert.equal(item.href, "/admin/account/donnees");
  assert.equal(item.label, "Mes données personnelles");
  assert.equal(item.iconId, "personalData");

  const menuLabels = ACCOUNT_HEADER_MENU_ITEMS.map((i) => i.label);
  const mHelp = menuLabels.indexOf("Aide et assistance");
  const mData = menuLabels.indexOf("Mes données personnelles");
  assert.ok(mData >= 0 && mHelp >= 0 && mData < mHelp);
  assert.equal(
    ACCOUNT_HEADER_MENU_ITEMS[mData].href,
    "/admin/account/donnees",
  );
});

test("icône personalData dans AccountNavIcons", () => {
  const icons = read("components/account/AccountNavIcons.jsx");
  assert.match(icons, /IconAccountPersonalData/);
  assert.match(icons, /personalData:\s*IconAccountPersonalData/);
});

test("page + panel : export, consentements, suppression manuelle", () => {
  assert.ok(existsSync(join(root, "app/admin/account/donnees/page.jsx")));
  const page = read("app/admin/account/donnees/page.jsx");
  assert.match(page, /AccountShell/);
  assert.match(page, /AccountPersonalDataPanel/);
  assert.match(page, /Mes données personnelles/);

  const panel = read("components/account/AccountPersonalDataPanel.jsx");
  assert.match(panel, /ACCOUNT_CARD/);
  assert.match(panel, /ADMIN_CONTENT_MAX_FORM_NARROW/);
  assert.match(panel, /\/me\/personal-data\/export\.zip/);
  assert.match(panel, /\/me\/personal-data\/consents/);
  assert.match(panel, /\/me\/personal-data\/deletion-request/);
  assert.match(panel, /Télécharger mon export ZIP/);
  assert.match(panel, /supprimer mon compte/);
  assert.match(panel, /manuellement/);
  assert.match(panel, /contact@avote\.app/);
  assert.match(panel, /politique-de-confidentialite/);
  assert.match(panel, /factures/);
  assert.match(panel, /activations non utilisées|Activations non utilisées/i);
  assert.match(panel, /ADMIN_CONTENT_MAX_FORM_NARROW/);
  assert.doesNotMatch(panel, /notification push|Stripe Checkout/i);
});

test("politique confidentialité : passages Lot 6.2, plus d’obsolète libre-service absent", () => {
  const src = read("app/politique-de-confidentialite/page.jsx");
  assert.match(src, /\/admin\/account\/donnees/);
  assert.match(src, /Mes données personnelles/);
  assert.match(src, /export ZIP/);
  assert.match(src, /demande de suppression de compte/);
  assert.match(src, /manuellement/);
  assert.match(src, /obligations légales/);
  assert.doesNotMatch(
    src,
    /ne propose pas d’interface en libre-service de\s+suppression de compte/,
  );
  assert.doesNotMatch(src, /À valider/);
});

if (failed) {
  console.error(`\n${failed} test(s) échoué(s)`);
  process.exit(1);
}
console.log("\nLot 6.2 FE personal-data OK");
