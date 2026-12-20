/**
 * Lot 2 — LiveAdminShell / aperçu hybride / non-régression save isolation.
 * Exécution : node frontend/scripts/test-live-admin-shell-lot2.mjs
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  LIVE_ADMIN_DEFAULT_SECTION,
  LIVE_ADMIN_SECTIONS,
  liveAdminPreviewDefault,
  parseLiveAdminSection,
} from "../lib/liveAdminSections.js";
import {
  LANDING_SAVE_KEYS,
  buildCustomizationSavePayload,
} from "../lib/customizationSavePayload.js";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");
const page = readFileSync(
  join(root, "app/admin/events/[eventId]/customization/page.jsx"),
  "utf8",
);
const shell = readFileSync(
  join(root, "components/admin/LiveAdminShell.jsx"),
  "utf8",
);
const liveEntry = readFileSync(
  join(root, "app/admin/events/[eventId]/live/page.jsx"),
  "utf8",
);
const landingShell = readFileSync(
  join(root, "components/admin/LandingAdminShell.jsx"),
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

test("live route mode=live inchangé", () => {
  assert.match(liveEntry, /EventCustomizationEditor/);
  assert.match(liveEntry, /mode=["']live["']/);
});

test("LiveAdminShell dédié (pas LandingAdminShell en mode live)", () => {
  assert.match(shell, /live-admin-shell/);
  assert.match(shell, /live-admin-sidebar/);
  assert.match(shell, /Ouvrir la salle publiée/);
  assert.match(page, /<LiveAdminShell/);
  // Landing shell toujours présent pour le mode landing
  assert.match(page, /<LandingAdminShell/);
  assert.match(landingShell, /landing-admin-shell/);
});

test("trois rubriques + parse/preview defaults", () => {
  assert.equal(LIVE_ADMIN_SECTIONS.length, 3);
  assert.equal(LIVE_ADMIN_DEFAULT_SECTION, "identite");
  assert.equal(parseLiveAdminSection("apparence"), "apparence");
  assert.equal(parseLiveAdminSection("nope"), "identite");
  assert.equal(liveAdminPreviewDefault("identite"), false);
  assert.equal(liveAdminPreviewDefault("infos"), false);
  assert.equal(liveAdminPreviewDefault("apparence"), true);
});

test("navigation latérale + switch d’univers + save bar", () => {
  assert.match(shell, /live-admin-nav-\$\{s\.id\}/);
  assert.match(page, /onSectionChange=\{setLiveSection\}/);
  assert.match(page, /EditorModeSwitch eventId=\{eventId\} current="live"/);
  assert.match(page, /live-admin-save-bar/);
  assert.match(page, /buildCustomizationSavePayload/);
});

test("pas d’accordéons CollapsibleSection en live", () => {
  assert.doesNotMatch(page, /CollapsibleSection title="Identité"/);
  assert.doesNotMatch(page, /CollapsibleSection title="Apparence"/);
  assert.doesNotMatch(page, /CollapsibleSection\s*\n?\s*title="Infos/);
});

test("aperçu hybride : toggle + iframe stable + mobile tabs", () => {
  assert.match(page, /live-admin-toggle-preview/);
  assert.match(page, /setLivePreviewOpen/);
  assert.match(page, /live-admin-workspace/);
  assert.match(page, /data-preview=\{livePreviewOpen/);
  assert.match(page, /preview_customization|postPreviewToIframe/);
  assert.match(page, /live-admin-mobile-tabs/);
  // key iframe ne dépend pas de la rubrique (évite reload)
  assert.match(page, /key=\{`live-\$\{slug \?\? "preview"\}-\$\{previewNonce\}`\}/);
  assert.doesNotMatch(page, /key=\{`\$\{mode\}-\$\{slug/);
});

test("identité partagée / salle propres mentionnés", () => {
  assert.match(page, /Partagé avec le mini-site/);
  assert.match(page, /Propre à la salle/);
  assert.match(page, /Couleur de fond \(salle\)/);
  assert.match(page, /Couleur principale \(partagée\)/);
});

test("non-régression isolation save PR #134", () => {
  const state = {
    description: "x",
    logoUrl: "https://cdn.example/a.png",
    backgroundUrl: "",
    primaryColor: "#2563eb",
    roomBackgroundColor: "",
    themeMode: "auto",
    backgroundOverlayStrength: "medium",
    infoSectionTitle: "",
    infoSectionText: "",
    infoPrimaryCtaLabel: "",
    infoPrimaryCtaUrl: "",
    infoSecondaryCtaLabel: "",
    infoSecondaryCtaUrl: "",
    infoShowOnFinished: true,
    landingEnabled: true,
    miniSiteShowKeyStats: true,
    miniSiteTabResults: false,
    miniSiteTabJournal: false,
    miniSiteTabGallery: false,
    miniSiteTabAbout: false,
    aboutOrganizerName: "",
    aboutBio: "",
    aboutWebsite: "",
    aboutEmail: "",
    aboutPhone: "",
    aboutSocialFacebook: "",
    aboutSocialInstagram: "",
    aboutSocialLinkedin: "",
    aboutSocialX: "",
    landingCoverUrl: "",
    landingTitle: "Ancien",
    landingDescription: "",
    landingEventDate: "",
    landingVenue: "",
    landingHours: "",
    landingIntroTitle: "",
    landingIntroBody: "",
    landingIntroPhotoIds: [],
    landingThanksTitle: "",
    landingThanksBody: "",
    landingThanksPhotoIds: [],
    landingKeepPhotosAfter: true,
    landingKeepResultsAfter: true,
    landingKeepMessagesAfter: true,
  };
  const baseline = { ...state, description: "old", landingTitle: "Ancien" };
  const payload = buildCustomizationSavePayload({
    mode: "live",
    state: { ...state, description: "Nouvelle" },
    baseline,
    limits: {
      aboutNameMax: 120,
      aboutBioMax: 4000,
      aboutEmailMax: 200,
      aboutPhoneMax: 40,
      landingMetaDateMax: 120,
      landingMetaVenueMax: 200,
      landingMetaHoursMax: 120,
      landingMessageTitleMax: 200,
      landingMessageBodyMax: 4000,
      landingMessagePhotosMax: 8,
    },
  });
  for (const key of LANDING_SAVE_KEYS) {
    assert.equal(Object.prototype.hasOwnProperty.call(payload, key), false);
  }
  assert.equal(payload.description, "Nouvelle");
});

test("LandingAdminShell non modifié structurellement (garde-fous)", () => {
  assert.match(landingShell, /groupLandingAdminSections|Administration du mini-site/);
  assert.match(landingShell, /landing-admin-nav-list/);
  assert.doesNotMatch(landingShell, /LiveAdminShell/);
});

if (failed > 0) {
  console.error(`\n${failed} test(s) en échec`);
  process.exit(1);
}
console.log("\nTous les tests LiveAdminShell Lot 2 OK");
