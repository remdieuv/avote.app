/**
 * Lot 1 — RegieAdminShell / EventSpacesNav / thème vert / intégration page.
 * Exécution : node frontend/scripts/test-regie-admin-shell-lot1.mjs
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  EVENT_SPACES,
  EVENT_SPACES_EVENTS_HREF,
  eventSpaceHref,
  eventSpacesAnalyticsHref,
  eventSpacesLandingHref,
  eventSpacesLiveHref,
  eventSpacesRegieHref,
  parseEventSpace,
} from "../lib/eventSpacesNav.js";
import {
  REGIE_ADMIN_GREEN,
  REGIE_ADMIN_PAGE_BG,
  REGIE_ADMIN_SIDEBAR_WIDTH,
  REGIE_ADMIN_DANGER,
} from "../lib/regieAdminTheme.js";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");

const page = readFileSync(
  join(root, "app/admin/event/[eventId]/page.jsx"),
  "utf8",
);
const shell = readFileSync(
  join(root, "components/admin/RegieAdminShell.jsx"),
  "utf8",
);
const spacesNav = readFileSync(
  join(root, "components/admin/EventSpacesNav.jsx"),
  "utf8",
);
const topBar = readFileSync(
  join(root, "components/admin/RegieTopBar.jsx"),
  "utf8",
);
const modeSelector = readFileSync(
  join(root, "components/admin/RegieModeSelector.jsx"),
  "utf8",
);
const liveShell = readFileSync(
  join(root, "components/admin/LiveAdminShell.jsx"),
  "utf8",
);
const landingShell = readFileSync(
  join(root, "components/admin/LandingAdminShell.jsx"),
  "utf8",
);
const livePage = readFileSync(
  join(root, "app/admin/events/[eventId]/live/page.jsx"),
  "utf8",
);
const landingPage = readFileSync(
  join(root, "app/admin/events/[eventId]/landing/page.jsx"),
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

test("thème régie : accent vert + fond clair + danger conservé", () => {
  assert.equal(REGIE_ADMIN_GREEN, "#15803d");
  assert.match(REGIE_ADMIN_PAGE_BG, /^#/);
  assert.equal(REGIE_ADMIN_SIDEBAR_WIDTH, "16.5rem");
  assert.equal(REGIE_ADMIN_DANGER, "#be123c");
});

test("EventSpacesNav : 4 espaces + hrefs stables", () => {
  assert.equal(EVENT_SPACES.length, 4);
  assert.equal(parseEventSpace("live"), "live");
  assert.equal(parseEventSpace("nope"), "regie");
  assert.equal(EVENT_SPACES_EVENTS_HREF, "/admin/events");
  const id = "evt-1";
  assert.equal(eventSpacesLiveHref(id), "/admin/events/evt-1/live");
  assert.equal(eventSpacesLandingHref(id), "/admin/events/evt-1/landing");
  assert.equal(eventSpacesRegieHref(id), "/admin/event/evt-1");
  assert.equal(eventSpacesAnalyticsHref(id), "/admin/event/evt-1/analytics");
  assert.equal(eventSpaceHref(id, "regie"), eventSpacesRegieHref(id));
});

test("RegieAdminShell dédié (pas fusion Live/Landing)", () => {
  assert.match(shell, /regie-admin-shell/);
  assert.match(shell, /regie-admin-sidebar/);
  assert.match(shell, /regie-admin-workspace/);
  assert.match(shell, /regie-admin-share/);
  assert.match(shell, /EventSpacesNav/);
  assert.doesNotMatch(shell, /import\s+\{?\s*LiveAdminShell/);
  assert.doesNotMatch(shell, /import\s+\{?\s*LandingAdminShell/);
  assert.doesNotMatch(shell, /<LiveAdminShell/);
  assert.doesNotMatch(shell, /<LandingAdminShell/);
  assert.match(spacesNav, /event-spaces-link-\$\{s\.id\}/);
  assert.match(spacesNav, /event-spaces-back/);
});

test("page régie intègre le shell sans toucher live/landing admin", () => {
  assert.match(page, /<RegieAdminShell/);
  assert.match(page, /<\/RegieAdminShell>/);
  assert.match(page, /REGIE_ADMIN_PAGE_BG/);
  assert.match(page, /sharePanel=\{/);
  assert.match(page, /sidebarExtras=\{/);
  assert.match(page, /regie-shell-add-question/);
  // Télécommande masquée en Libre-service (shell + pilotage)
  assert.match(page, /!isSelfServiceRegie \? \(/);
  assert.match(page, /desktop && !isSelfServiceRegie/);
  // Télécommande chrome mobile préservé
  assert.match(page, /useTelecommandeChrome/);
  assert.match(page, /<RegieTelecommande/);
  // Workspaces existants toujours montés
  assert.match(page, /SelfServiceRegieWorkspace/);
  assert.match(page, /regie-live-only/);
  assert.match(page, /RegieTopBar/);
  // Admins validés non modifiés
  assert.match(livePage, /EventCustomizationEditor/);
  assert.match(landingPage, /EventCustomizationEditor/);
  assert.match(liveShell, /live-admin-shell/);
  assert.match(landingShell, /landing-admin-shell/);
  assert.doesNotMatch(liveShell, /EventSpacesNav/);
  assert.doesNotMatch(landingShell, /EventSpacesNav/);
});

test("TopBar / ModeSelector : identité claire + vert", () => {
  assert.match(topBar, /REGIE_ADMIN_GREEN/);
  assert.match(topBar, /#ffffff/);
  assert.doesNotMatch(topBar, /#1e1b4b/);
  assert.match(modeSelector, /REGIE_ADMIN_GREEN/);
  assert.match(modeSelector, /Live animé/);
  assert.match(modeSelector, /Libre-service/);
});

test("socket / modes / projection toujours dans la page", () => {
  assert.match(page, /event_live_updated/);
  assert.match(page, /poll_updated/);
  assert.match(page, /screen:presence/);
  assert.match(page, /setConsultationModeUi/);
  assert.match(page, /modeDisabled=\{busy \|\| eventLocked\}/);
  assert.match(page, /question-timer/);
  assert.match(page, /\/overlay\//);
  assert.match(page, /\/screen\//);
  assert.match(page, /REGIE_ZONE_PROJECTION_AVANCEE/);
});

if (failed > 0) {
  console.error(`\n${failed} test(s) échoué(s)`);
  process.exit(1);
}
console.log("\nTous les tests Lot 1 régie shell OK");
