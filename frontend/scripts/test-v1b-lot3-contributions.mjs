/**
 * V1B Lot 3 — contributions, identité publique, compteurs, recours, navigation.
 */
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");
const {
  PARTICIPANT_NAV_ITEMS,
  PARTICIPANT_HEADER_MENU_ITEMS,
  ACCOUNT_NAV_ITEMS,
  ACCOUNT_HEADER_MENU_ITEMS,
} = await import(pathToFileURL(join(root, "lib/accountNav.js")).href);
const { siteNavItems } = await import(
  pathToFileURL(join(root, "lib/siteNav.js")).href
);
const { filterParticipantContributions } = await import(
  pathToFileURL(join(root, "lib/participantContributions.js")).href
);
const { readOwnerPublicIdentity } = await import(
  pathToFileURL(join(root, "lib/publicIdentity.js")).href
);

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
function read(rel) {
  return readFileSync(join(root, rel), "utf8");
}

test("navigation participant : contributions et recours", () => {
  const labels = PARTICIPANT_NAV_ITEMS.map((i) => i.label);
  assert.ok(labels.includes("Mes contributions"));
  assert.ok(labels.includes("Recours de modération"));
  assert.equal(
    PARTICIPANT_NAV_ITEMS.find((i) => i.id === "contributions")?.href,
    "/participant/contributions",
  );
  assert.equal(
    PARTICIPANT_NAV_ITEMS.find((i) => i.id === "moderation-appeals")?.href,
    "/admin/account/recours",
  );
  const menu = PARTICIPANT_HEADER_MENU_ITEMS.map((i) => i.label);
  assert.ok(menu.includes("Mes contributions"));
  assert.ok(menu.includes("Recours de modération"));
  assert.ok(ACCOUNT_NAV_ITEMS.some((i) => i.label === "Recours de modération"));
  assert.ok(
    ACCOUNT_HEADER_MENU_ITEMS.some((i) => i.label === "Recours de modération"),
  );
  assert.deepEqual(
    siteNavItems(true, "PARTICIPANT").map((i) => i.label),
    [
      "Les événements",
      "Mes favoris",
      "Mes participations",
      "Mes invitations",
    ],
  );
  assert.deepEqual(
    siteNavItems(true, "ORGANIZER").map((i) => i.label),
    [
      "Les événements",
      "Tarifs",
      "Mes événements",
      "Mes contacts",
      "Tableau de bord",
      "Créer",
    ],
  );
});

test("page contributions réutilise le moteur existant", () => {
  assert.ok(existsSync(join(root, "app/participant/contributions/page.jsx")));
  const page = read("app/participant/contributions/page.jsx");
  assert.match(page, /\/me\/contributions/);
  assert.match(page, /editExchangesComment/);
  assert.match(page, /deleteExchangesComment/);
  assert.match(page, /canEdit/);
  assert.match(page, /canDelete/);
  assert.match(page, /publicationPath/);
  assert.match(page, /commentStatusLabel/);
  assert.match(page, /commentContextLabel/);
  assert.match(page, /Tous les événements/);
  assert.match(page, /AccountShell/);
  assert.doesNotMatch(page, /voterSessionId/);
  assert.doesNotMatch(page, /Nouveau système/);
});

test("filtres contributions par événement et statut", () => {
  const rows = [
    { id: "1", status: "PUBLISHED", event: { id: "e1" } },
    { id: "2", status: "PENDING", event: { id: "e1" } },
    { id: "3", status: "PUBLISHED", event: { id: "e2" } },
  ];
  assert.equal(filterParticipantContributions(rows, {}).length, 3);
  assert.deepEqual(
    filterParticipantContributions(rows, { eventId: "e1" }).map((r) => r.id),
    ["1", "2"],
  );
  assert.deepEqual(
    filterParticipantContributions(rows, { status: "PENDING" }).map((r) => r.id),
    ["2"],
  );
});

test("identité publique dans Mes informations, sans données privées publiques", () => {
  const panel = read("components/account/AccountPersonalInfoPanel.jsx");
  const section = read("components/account/AccountPublicIdentitySection.jsx");
  assert.match(panel, /AccountPublicIdentitySection/);
  assert.match(section, /Identité publique/);
  assert.match(section, /fetchPublicIdentity/);
  assert.match(section, /updatePublicIdentity/);
  assert.match(section, /requestEmailVerification/);
  assert.match(section, /30 jours/);
  assert.match(section, /profils organisateurs restent distincts/);
  assert.doesNotMatch(section, /firstName/);
  assert.doesNotMatch(section, /lastName/);
  const identity = readOwnerPublicIdentity({
    identity: {
      publicDisplayName: "Camille",
      canChangePublicDisplayName: false,
      nextPublicDisplayNameChangeAt: "2027-01-18T12:00:00.000Z",
    },
    emailVerified: true,
  });
  assert.equal(identity.publicDisplayName, "Camille");
  assert.equal(identity.canChangePublicDisplayName, false);
  assert.equal(identity.emailVerified, true);
});

test("vue d’ensemble : cinq compteurs réels et dernières contributions", () => {
  const overview = read("app/participant/page.jsx");
  assert.match(overview, /\/me\/favorites/);
  assert.match(overview, /\/me\/following/);
  assert.match(overview, /\/me\/participations/);
  assert.match(overview, /\/me\/invitations/);
  assert.match(overview, /\/me\/contributions/);
  assert.match(overview, /Contributions/);
  assert.match(overview, /Mes dernières contributions/);
  assert.match(overview, /\/participant\/contributions/);
  assert.match(overview, /upcomingParticipantEvents/);
  assert.doesNotMatch(overview, /fakeCount|demoCount|42/);
});

test("recours : page existante, deux espaces", () => {
  const recours = read("app/admin/account/recours/page.jsx");
  assert.match(recours, /me\/moderation-appeals/);
  assert.match(recours, /me\/moderation-decisions/);
  assert.match(recours, /AccountShell/);
  const nav = read("lib/accountNav.js");
  assert.match(nav, /\/admin\/account\/recours/);
});

if (failed) process.exit(1);
console.log("\nTous les tests V1B Lot 3 UI OK");
