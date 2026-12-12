/**
 * Admin Landing/Live — contrat aperçu.
 * Landing Lot 1 : plus d’iframe permanente (shell pleine largeur).
 * Live : split-scroll desktop conservé.
 * Exécution : node frontend/scripts/test-landing-admin-preview-sticky.mjs
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");
const page = readFileSync(
  join(root, "app/admin/events/[eventId]/customization/page.jsx"),
  "utf8",
);
const publicLanding = readFileSync(
  join(root, "app/e/[slug]/EventLandingPageClient.jsx"),
  "utf8",
);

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

/** Extrait le bloc CSS desktop (min-width: 901px). */
function desktopCssBlock() {
  const m = page.match(
    /@media \(min-width: 901px\) \{([\s\S]*?)\n\s*\}[\s\n]*@media \(max-width: 900px\)/,
  );
  assert.ok(m, "bloc @media desktop introuvable");
  return m[1];
}

test("Landing : shell sans aperçu permanent", () => {
  assert.match(page, /LandingAdminShell/);
  assert.match(page, /landing-admin-root/);
  const shell = readFileSync(
    join(root, "components/admin/LandingAdminShell.jsx"),
    "utf8",
  );
  assert.match(shell, /landing-admin-view-public|EVENT_PAGE_VIEW_CTA/);
});

test("desktop Live : contrat split-scroll (pas de sticky)", () => {
  const css = desktopCssBlock();
  assert.match(css, /\.customization-shell\s*\{[^}]*height:\s*100dvh/s);
  assert.match(css, /\.customization-shell\s*\{[^}]*overflow:\s*hidden/s);
  assert.match(css, /\.customization-layout\s*\{[^}]*overflow:\s*hidden/s);
  assert.match(css, /\.customization-layout\s*\{[^}]*align-items:\s*stretch/s);
  assert.match(css, /\.customization-form-col\s*\{[^}]*overflow-y:\s*auto/s);
  assert.match(
    css,
    /\.customization-preview-col\s*\{[^}]*overflow:\s*hidden/s,
  );
  assert.match(
    css,
    /\.customization-preview-card\s*\{[^}]*position:\s*static/s,
  );
  assert.doesNotMatch(css, /position:\s*sticky/);
  assert.doesNotMatch(
    page,
    /\.customization-preview-(?:card|col)\s*\{[^}]*position:\s*sticky/s,
  );
});

test("structure DOM Live : colonnes + actions ; Landing : shell", () => {
  assert.match(page, /className=\{isLandingPage \? "landing-admin-root" : "customization-shell"\}|landing-admin-root/);
  assert.match(page, /className="customization-shell-inner"/);
  assert.match(page, /className="customization-form-col"/);
  assert.match(page, /className="customization-preview-col"/);
  assert.match(page, /LandingAdminShell/);
});

test("surface publique /e inchangée par ce fichier admin", () => {
  assert.match(publicLanding, /MiniSiteHome|useMiniSiteLanding/);
  assert.doesNotMatch(page, /resolveEventLandingPhase/);
});

if (failed) {
  console.error(`\n${failed} test(s) échoué(s)`);
  process.exit(1);
}
console.log("\nTous les tests preview/sticky admin OK");
