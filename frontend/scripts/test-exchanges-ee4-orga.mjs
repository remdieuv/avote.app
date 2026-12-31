/**
 * EE.4 — structure FE config/modération orga (EE.6 : plus de verrou global).
 * Exécution : node frontend/scripts/test-exchanges-ee4-orga.mjs
 */
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");

/** @param {string} rel */
function read(rel) {
  return readFileSync(join(root, rel), "utf8");
}

let failed = 0;
/** @param {string} name @param {() => void | Promise<void>} fn */
function test(name, fn) {
  try {
    const ret = fn();
    if (ret && typeof ret.then === "function") {
      return ret
        .then(() => console.log(`ok — ${name}`))
        .catch((e) => {
          failed += 1;
          console.error(`FAIL — ${name}`);
          console.error(e);
        });
    }
    console.log(`ok — ${name}`);
  } catch (e) {
    failed += 1;
    console.error(`FAIL — ${name}`);
    console.error(e);
  }
}

await test("fichiers EE.4 présents", () => {
  const files = [
    "lib/exchangesOrgaApi.js",
    "lib/landingAdminSections.js",
    "components/admin/exchanges/ExchangesConfigSection.jsx",
    "components/admin/exchanges/EventCommentsWorkspace.jsx",
    "app/admin/event/[eventId]/comments/page.jsx",
  ];
  for (const f of files) {
    assert.ok(existsSync(join(root, f)), `manquant: ${f}`);
  }
});

await test("section Échanges dans landingAdminSections + filtre available", async () => {
  const mod = await import(
    pathToFileURL(join(root, "lib/landingAdminSections.js")).href
  );
  assert.ok(mod.LANDING_ADMIN_SECTIONS.some((s) => s.id === "echanges"));
  const off = mod.landingAdminSectionsForOrga(false);
  assert.ok(!off.some((s) => s.id === "echanges"));
  const on = mod.landingAdminSectionsForOrga(true);
  assert.ok(on.some((s) => s.id === "echanges"));
  assert.equal(mod.parseLandingAdminSection("echanges"), "echanges");
  assert.equal(
    mod.parseLandingAdminSection("echanges", { sections: off }),
    mod.LANDING_ADMIN_DEFAULT_SECTION,
  );
});

await test("API orga sans lecture env FE", () => {
  const api = read("lib/exchangesOrgaApi.js");
  assert.doesNotMatch(api, /AVOTE_EE1_EXCHANGES_ENABLED|process\.env/);
  assert.match(api, /exchanges-settings/);
  assert.match(api, /comments\/moderation/);
  assert.match(api, /comment-blocks/);
  assert.match(api, /comments\/official/);
  assert.match(api, /comments-closed/);
});

await test("config + workspace branchés available API", () => {
  const config = read("components/admin/exchanges/ExchangesConfigSection.jsx");
  const workspace = read(
    "components/admin/exchanges/EventCommentsWorkspace.jsx",
  );
  const page = read("app/admin/events/[eventId]/customization/page.jsx");
  const shell = read("components/admin/LandingAdminShell.jsx");
  const card = read("components/admin/EventDashboardCard.jsx");
  const shared = read("components/admin/OrganizedEventShared.jsx");
  const eventsPage = read("app/admin/events/page.js");
  const commentsPage = read("app/admin/event/[eventId]/comments/page.jsx");

  assert.match(config, /exchanges-config-section/);
  assert.match(config, /exchangesGeneralMode|exchanges-general-mode/);
  assert.match(config, /miniSiteShowLatestExchanges|exchanges-home-latest/);
  assert.match(workspace, /event-comments-workspace/);
  assert.match(workspace, /event-comments-locked/);
  assert.match(workspace, /event-comments-counters/);
  assert.match(workspace, /NO_ORGANIZER_PROFILE|profileHint/);
  assert.match(workspace, /moderate-delete|approve|reject/);
  assert.match(page, /ExchangesConfigSection/);
  assert.match(page, /landingAdminSectionsForOrga/);
  assert.match(page, /exchangesAdminAvailable/);
  assert.match(shell, /sections\s*=/);
  assert.match(card, /exchangesAdminAvailable/);
  assert.match(shared, /\/comments/);
  assert.match(eventsPage, /exchangesAdminAvailable/);
  assert.match(commentsPage, /EventCommentsWorkspace/);
});

await test("EE.6.2 — nom public, fils, statuts français, actions contextuelles", () => {
  const workspace = read(
    "components/admin/exchanges/EventCommentsWorkspace.jsx",
  );
  assert.match(workspace, /moderationAuthorLabel/);
  assert.doesNotMatch(workspace, /Contributeur/);
  assert.match(workspace, /event-comments-replies/);
  assert.match(workspace, /event-comments-thread-toggle/);
  assert.match(workspace, /canReplyToComment/);
  assert.match(workspace, /canRestoreComment/);
  assert.match(workspace, /commentsClosed/);
  assert.match(workspace, /event-comments-reply-reports/);
  assert.match(workspace, /reviewReport\(r\.id, "REVIEWED"\)/);
  assert.match(workspace, /reviewReport\(r\.id, "DISMISSED"\)/);
  assert.doesNotMatch(workspace, /Fermer discussion article[\s\S]{0,400}Rouvrir discussion article/);
  const labels = read("lib/exchangesStatus.js");
  assert.match(labels, /PUBLISHED: "Publié"/);
  assert.match(labels, /PENDING: "En attente"/);
  assert.match(labels, /publicDisplayName/);
  assert.doesNotMatch(labels, /email|firstName|lastName/);
});

await test("pas de contournement env dans composants EE.4", () => {
  const config = read("components/admin/exchanges/ExchangesConfigSection.jsx");
  const workspace = read(
    "components/admin/exchanges/EventCommentsWorkspace.jsx",
  );
  assert.doesNotMatch(config, /AVOTE_EE1_EXCHANGES_ENABLED|process\.env/);
  assert.doesNotMatch(workspace, /AVOTE_EE1_EXCHANGES_ENABLED|process\.env/);
});

if (failed) {
  console.error(`\n${failed} test(s) échoué(s)`);
  process.exit(1);
}
console.log("\nTous les tests EE.4 FE orga OK");
