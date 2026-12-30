/**
 * V1C.3.01A — navigation administrative définitive.
 * Exécution : node frontend/scripts/test-v1c-301a-admin-nav.mjs
 */
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  INTERNAL_ADMIN_NAV_GROUPS,
  internalAdminActiveHref,
  internalAdminNavItems,
} from "../lib/internalAdminNav.js";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");

let failed = 0;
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

test("groupes et libellés définitifs, sans Leads", () => {
  assert.deepEqual(
    INTERNAL_ADMIN_NAV_GROUPS.map((g) => g.label),
    ["Pilotage", "Gestion", "Plateforme"],
  );
  const labels = internalAdminNavItems(true).map((i) => i.label);
  assert.deepEqual(labels, [
    "Tableau de bord",
    "Statistiques",
    "Utilisateurs",
    "Organisateurs",
    "Événements",
    "Achats et activations",
    "Modération",
    "Configuration générale",
    "Données personnelles — RGPD",
    "Journal administratif",
  ]);
  assert.equal(labels.includes("Leads"), false);
  assert.equal(internalAdminNavItems(false).some((i) => i.label === "Modération"), false);
});

test("chaque lien a une page", () => {
  const pages = {
    "/admin-internal": "app/admin-internal/page.jsx",
    "/admin-internal/statistiques": "app/admin-internal/statistiques/page.jsx",
    "/admin-internal/users": "app/admin-internal/users/page.jsx",
    "/admin-internal/organisateurs": "app/admin-internal/organisateurs/page.jsx",
    "/admin-internal/events": "app/admin-internal/events/page.jsx",
    "/admin-internal/achats-activations": "app/admin-internal/achats-activations/page.jsx",
    "/admin-internal/moderation": "app/admin-internal/moderation/page.jsx",
    "/admin-internal/configuration": "app/admin-internal/configuration/page.jsx",
    "/admin-internal/donnees-personnelles": "app/admin-internal/donnees-personnelles/page.jsx",
    "/admin-internal/journal": "app/admin-internal/journal/page.jsx",
  };
  for (const item of internalAdminNavItems(true)) {
    assert.equal(existsSync(join(root, pages[item.href])), true, item.href);
  }
  assert.equal(existsSync(join(root, "app/admin-internal/leads/page.jsx")), false);
});

test("rubrique active, y compris sous-pages", () => {
  const items = internalAdminNavItems(true);
  assert.equal(internalAdminActiveHref("/admin-internal", items), "/admin-internal");
  assert.equal(internalAdminActiveHref("/admin-internal/events/abc", items), "/admin-internal/events");
  assert.equal(
    internalAdminActiveHref("/admin-internal/moderation/comments", items),
    "/admin-internal/moderation",
  );
  assert.equal(internalAdminActiveHref("/admin-internal/journal", items), "/admin-internal/journal");
});

test("pages transitoires et journal en lecture seule", () => {
  for (const rel of [
    "app/admin-internal/statistiques/page.jsx",
    "app/admin-internal/achats-activations/page.jsx",
    "app/admin-internal/configuration/page.jsx",
  ]) {
    const src = readFileSync(join(root, rel), "utf8");
    assert.match(src, /sera disponible prochainement|InternalAdminComingSoon/);
  }
  const journal = readFileSync(join(root, "app/admin-internal/journal/page.jsx"), "utf8");
  assert.match(journal, /\/internal\/admin-journal/);
  assert.match(journal, /lecture seule/);
  assert.doesNotMatch(journal, /method:\s*"(PATCH|PUT|DELETE)"/);
  const shell = readFileSync(join(root, "components/internal-admin/InternalAdminShell.jsx"), "utf8");
  assert.doesNotMatch(shell, /\/admin-internal\/leads/);
  assert.match(shell, /ADMIN_CONTENT_MAX_WORKSPACE/);
});

if (failed) {
  console.error(`\n${failed} test(s) échoué(s)`);
  process.exit(1);
}
console.log("\nV1C.3.01A navigation — tous les tests OK");
