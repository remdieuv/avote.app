/**
 * Lot 1 — Isolation des enregistrements live / landing.
 * Scénarios A–F (payload PATCH isolé + identité partagée dirty-only).
 * Exécution : node frontend/scripts/test-customization-save-isolation.mjs
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  LANDING_SAVE_KEYS,
  LIVE_SAVE_KEYS,
  SHARED_IDENTITY_SAVE_KEYS,
  buildCustomizationSavePayload,
  isSharedIdentityDirty,
} from "../lib/customizationSavePayload.js";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");
const page = readFileSync(
  join(root, "app/admin/events/[eventId]/customization/page.jsx"),
  "utf8",
);
const backend = readFileSync(
  join(root, "..", "backend", "server.js"),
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

const limits = {
  aboutNameMax: 120,
  aboutBioMax: 4000,
  aboutEmailMax: 200,
  aboutPhoneMax: 40,
  landingMetaDateMax: 120,
  landingMetaVenueMax: 200,
  landingMetaHoursMax: 120,
  landingMessageTitleMax: 120,
  landingMessageBodyMax: 4000,
  landingMessagePhotosMax: 8,
};

function baseState(over = {}) {
  return {
    description: "Desc live",
    logoUrl: "https://cdn.example/logo-a.png",
    backgroundUrl: "https://cdn.example/bg.png",
    primaryColor: "#2563eb",
    roomBackgroundColor: "#e5e7eb",
    themeMode: "dark",
    backgroundOverlayStrength: "medium",
    infoSectionTitle: "Infos",
    infoSectionText: "Texte",
    infoPrimaryCtaLabel: "Programme",
    infoPrimaryCtaUrl: "https://example.com/p",
    infoSecondaryCtaLabel: "",
    infoSecondaryCtaUrl: "",
    infoShowOnFinished: true,
    landingEnabled: true,
    miniSiteShowKeyStats: true,
    miniSiteTabResults: false,
    miniSiteTabJournal: true,
    miniSiteTabGallery: false,
    miniSiteTabAbout: false,
    aboutOrganizerName: "Orga",
    aboutBio: "Bio",
    aboutWebsite: "https://orga.example",
    aboutEmail: "a@b.c",
    aboutPhone: "",
    aboutSocialFacebook: "",
    aboutSocialInstagram: "",
    aboutSocialLinkedin: "",
    aboutSocialX: "",
    landingCoverUrl: "https://cdn.example/cover.png",
    landingTitle: "Titre landing",
    landingDescription: "Accroche",
    landingEventDate: "12 mars",
    landingVenue: "Paris",
    landingHours: "18h",
    landingIntroTitle: "",
    landingIntroBody: "",
    landingIntroPhotoIds: [],
    landingThanksTitle: "",
    landingThanksBody: "",
    landingThanksPhotoIds: [],
    landingKeepPhotosAfter: true,
    landingKeepResultsAfter: true,
    landingKeepMessagesAfter: true,
    ...over,
  };
}

function baseBaseline(state) {
  return {
    description: state.description,
    logoUrl: state.logoUrl,
    backgroundUrl: state.backgroundUrl,
    primaryColor: state.primaryColor,
    roomBackgroundColor: state.roomBackgroundColor,
    themeMode: state.themeMode,
    backgroundOverlayStrength: state.backgroundOverlayStrength,
    infoSectionTitle: state.infoSectionTitle,
    infoSectionText: state.infoSectionText,
    infoPrimaryCtaLabel: state.infoPrimaryCtaLabel,
    infoPrimaryCtaUrl: state.infoPrimaryCtaUrl,
    infoSecondaryCtaLabel: state.infoSecondaryCtaLabel,
    infoSecondaryCtaUrl: state.infoSecondaryCtaUrl,
    infoShowOnFinished: state.infoShowOnFinished,
    landingEnabled: state.landingEnabled,
    miniSiteShowKeyStats: state.miniSiteShowKeyStats,
    miniSiteTabResults: state.miniSiteTabResults,
    miniSiteTabJournal: state.miniSiteTabJournal,
    miniSiteTabGallery: state.miniSiteTabGallery,
    miniSiteTabAbout: state.miniSiteTabAbout,
    aboutOrganizerName: state.aboutOrganizerName,
    aboutBio: state.aboutBio,
    aboutWebsite: state.aboutWebsite,
    aboutEmail: state.aboutEmail,
    aboutPhone: state.aboutPhone,
    aboutSocialFacebook: state.aboutSocialFacebook,
    aboutSocialInstagram: state.aboutSocialInstagram,
    aboutSocialLinkedin: state.aboutSocialLinkedin,
    aboutSocialX: state.aboutSocialX,
    landingCoverUrl: state.landingCoverUrl,
    landingTitle: state.landingTitle,
    landingDescription: state.landingDescription,
    landingEventDate: state.landingEventDate,
    landingVenue: state.landingVenue,
    landingHours: state.landingHours,
    landingIntroTitle: state.landingIntroTitle,
    landingIntroBody: state.landingIntroBody,
    landingIntroPhotoIds: [...state.landingIntroPhotoIds],
    landingThanksTitle: state.landingThanksTitle,
    landingThanksBody: state.landingThanksBody,
    landingThanksPhotoIds: [...state.landingThanksPhotoIds],
    landingKeepPhotosAfter: state.landingKeepPhotosAfter,
    landingKeepResultsAfter: state.landingKeepResultsAfter,
    landingKeepMessagesAfter: state.landingKeepMessagesAfter,
  };
}

test("page utilise buildCustomizationSavePayload (isolation)", () => {
  assert.match(page, /buildCustomizationSavePayload/);
  assert.match(page, /from "@\/lib\/customizationSavePayload"/);
  assert.match(page, /mode: isLandingPage \? "landing" : "live"/);
});

test("PATCH backend ignore les champs absents (hasOwnProperty)", () => {
  assert.match(
    backend,
    /app\.patch\("\/events\/:eventId\/customization"/,
  );
  assert.match(
    backend,
    /Object\.prototype\.hasOwnProperty\.call\(body, "landingEnabled"\)/,
  );
  assert.match(
    backend,
    /Object\.prototype\.hasOwnProperty\.call\(body, "description"\)/,
  );
});

test("A — save live n’inclut aucun champ landing (préserve mini-site parallèle)", () => {
  const state = baseState({
    description: "Nouvelle desc",
    // état landing local obsolète vs autre onglet
    landingEnabled: true,
    landingTitle: "Ancien titre",
  });
  const baseline = baseBaseline({
    ...state,
    description: "Desc live",
  });
  const payload = buildCustomizationSavePayload({
    mode: "live",
    state: { ...state, description: "Nouvelle desc" },
    baseline,
    limits,
  });
  for (const key of LANDING_SAVE_KEYS) {
    assert.equal(
      Object.prototype.hasOwnProperty.call(payload, key),
      false,
      `live payload ne doit pas contenir ${key}`,
    );
  }
  assert.equal(payload.description, "Nouvelle desc");
  assert.equal(Object.prototype.hasOwnProperty.call(payload, "logoUrl"), false);
  assert.equal(
    Object.prototype.hasOwnProperty.call(payload, "primaryColor"),
    false,
  );
});

test("B — save landing n’inclut aucun champ live exclusif", () => {
  const state = baseState({ landingTitle: "Nouveau titre" });
  const baseline = baseBaseline({
    ...state,
    landingTitle: "Titre landing",
  });
  const payload = buildCustomizationSavePayload({
    mode: "landing",
    state: { ...state, landingTitle: "Nouveau titre" },
    baseline,
    limits,
  });
  for (const key of LIVE_SAVE_KEYS) {
    assert.equal(
      Object.prototype.hasOwnProperty.call(payload, key),
      false,
      `landing payload ne doit pas contenir ${key}`,
    );
  }
  assert.equal(payload.landingTitle, "Nouveau titre");
  assert.equal(payload.landingEnabled, true);
});

test("C — logo / couleur dirty → inclus depuis live et landing", () => {
  const stateLive = baseState({
    logoUrl: "https://cdn.example/logo-new.png",
    primaryColor: "#ff0000",
  });
  const baseline = baseBaseline(baseState());
  const livePayload = buildCustomizationSavePayload({
    mode: "live",
    state: stateLive,
    baseline,
    limits,
  });
  assert.equal(livePayload.logoUrl, "https://cdn.example/logo-new.png");
  assert.equal(livePayload.primaryColor, "#ff0000");

  const landingPayload = buildCustomizationSavePayload({
    mode: "landing",
    state: stateLive,
    baseline,
    limits,
  });
  assert.equal(landingPayload.logoUrl, "https://cdn.example/logo-new.png");
  assert.equal(landingPayload.primaryColor, "#ff0000");
});

test("D — identité partagée non modifiée → omise (pas d’écrasement)", () => {
  const state = baseState();
  const baseline = baseBaseline(state);
  const livePayload = buildCustomizationSavePayload({
    mode: "live",
    state: { ...state, description: "x" },
    baseline,
    limits,
  });
  const landingPayload = buildCustomizationSavePayload({
    mode: "landing",
    state: { ...state, landingTitle: "y" },
    baseline,
    limits,
  });
  for (const key of SHARED_IDENTITY_SAVE_KEYS) {
    assert.equal(Object.prototype.hasOwnProperty.call(livePayload, key), false);
    assert.equal(
      Object.prototype.hasOwnProperty.call(landingPayload, key),
      false,
    );
  }
});

test("E — suppressions volontaires (null) transmises", () => {
  const baseline = baseBaseline(baseState());
  const liveClear = buildCustomizationSavePayload({
    mode: "live",
    state: baseState({
      logoUrl: "",
      backgroundUrl: "",
      roomBackgroundColor: "",
      description: "",
      infoSectionTitle: "",
    }),
    baseline,
    limits,
  });
  assert.equal(liveClear.logoUrl, null);
  assert.equal(liveClear.backgroundUrl, null);
  assert.equal(liveClear.roomBackgroundColor, null);
  assert.equal(liveClear.description, null);
  assert.equal(liveClear.infoSectionTitle, null);

  const landingClear = buildCustomizationSavePayload({
    mode: "landing",
    state: baseState({
      logoUrl: "",
      landingCoverUrl: "",
      landingTitle: "",
      aboutOrganizerName: "",
    }),
    baseline,
    limits,
  });
  assert.equal(landingClear.logoUrl, null);
  assert.equal(landingClear.landingCoverUrl, null);
  assert.equal(landingClear.landingTitle, null);
  assert.equal(landingClear.aboutOrganizerName, null);
});

test("F — dirty partagé + validation couleur / baseline absent", () => {
  assert.equal(isSharedIdentityDirty(null, "logoUrl", ""), true);
  assert.equal(
    isSharedIdentityDirty({ logoUrl: "a" }, "logoUrl", "a"),
    false,
  );
  assert.equal(
    isSharedIdentityDirty({ logoUrl: "a" }, "logoUrl", "b"),
    true,
  );

  const baseline = baseBaseline(baseState());
  const invalidPrimary = buildCustomizationSavePayload({
    mode: "live",
    state: baseState({ primaryColor: "not-a-color" }),
    baseline,
    limits,
  });
  assert.equal(invalidPrimary.primaryColor, null);

  // Sans baseline : identité partagée incluse (défensif)
  const noBase = buildCustomizationSavePayload({
    mode: "live",
    state: baseState(),
    baseline: null,
    limits,
  });
  assert.equal(noBase.logoUrl, "https://cdn.example/logo-a.png");
  assert.equal(noBase.primaryColor, "#2563eb");
});

test("live payload contient toutes les clés live exclusives", () => {
  const state = baseState();
  const payload = buildCustomizationSavePayload({
    mode: "live",
    state,
    baseline: baseBaseline(state),
    limits,
  });
  for (const key of LIVE_SAVE_KEYS) {
    assert.equal(
      Object.prototype.hasOwnProperty.call(payload, key),
      true,
      `manque ${key}`,
    );
  }
});

test("landing payload contient toutes les clés landing exclusives", () => {
  const state = baseState();
  const payload = buildCustomizationSavePayload({
    mode: "landing",
    state,
    baseline: baseBaseline(state),
    limits,
  });
  for (const key of LANDING_SAVE_KEYS) {
    assert.equal(
      Object.prototype.hasOwnProperty.call(payload, key),
      true,
      `manque ${key}`,
    );
  }
});

if (failed > 0) {
  console.error(`\n${failed} test(s) en échec`);
  process.exit(1);
}
console.log("\nTous les tests isolation save OK");
