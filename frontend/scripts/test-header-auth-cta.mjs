/**
 * Bouton droit header pages classiques — Se connecter / Mon compte.
 * Exécution : node frontend/scripts/test-header-auth-cta.mjs
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");
let failed = 0;

/** @param {string} rel */
function read(rel) {
  return readFileSync(join(root, rel), "utf8");
}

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

test("HeaderAuthCta : libellés et cibles", () => {
  const src = read("components/navigation/HeaderAuthCta.jsx");
  assert.match(src, /Se connecter/);
  assert.match(src, /Mon compte/);
  assert.match(src, /Se déconnecter/);
  assert.doesNotMatch(src, /max-width:\s*4\.8rem/);
  assert.doesNotMatch(src, /max-width:\s*6\.5rem/);
  assert.match(src, /\$\{className\}-label[\s\S]*white-space:\s*nowrap/);
  assert.match(src, /accountHeaderMenuItemsForSpace/);
  assert.match(src, /ACCOUNT_NAV_ICON_MAP/);
  assert.match(src, /\/login\?next=/);
  assert.doesNotMatch(src, /useAuthMe/);
  assert.match(src, /\+ Créer un événement/);
  assert.match(src, /menu-create/);
  assert.match(src, /href="\/admin"/);
  const nav = read("lib/accountNav.js");
  assert.match(nav, /href:\s*"\/admin\/account"/);
  assert.match(nav, /label:\s*"Aide et assistance"/);
  assert.match(nav, /href:\s*"\/aide"/);
});

test("LandingHeader : SiteHeader unifié", () => {
  const src = read("components/landing/LandingHeader.jsx");
  assert.match(src, /SiteHeader/);
  assert.doesNotMatch(src, /Créer un événement|landing-header-cta/);
});

test("EventLandingNav : SiteHeader", () => {
  const src = read("components/event/EventLandingNav.jsx");
  assert.match(src, /SiteHeader/);
  assert.match(src, /accountVariant=["']subtle["']/);
});

test("AdminAccountBar : SiteHeader (nav publique + perso)", () => {
  const bar = read("components/admin/AdminAccountBar.jsx");
  assert.match(bar, /SiteHeader/);
  assert.match(bar, /ADMIN_CONTENT_MAX_WORKSPACE/);
  assert.doesNotMatch(bar, /mobileQuickItem/);
});

test("Régie non touchée", () => {
  const regie = read("app/admin/event/[eventId]/page.jsx");
  assert.doesNotMatch(regie, /HeaderAuthCta|LandingHeader|SiteHeader/);
});

if (failed > 0) {
  console.error(`\n${failed} test(s) en échec`);
  process.exit(1);
}
console.log("\nOK — header auth CTA");
