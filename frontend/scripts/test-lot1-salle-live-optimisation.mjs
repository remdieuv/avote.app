/**
 * Lot 1 — Optimisation salle live (/join + Identité admin + cohérence aperçu).
 * Exécution : node frontend/scripts/test-lot1-salle-live-optimisation.mjs
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  createJoinRoomPalette,
  glassPanelStyle,
} from "../lib/joinRoomVisual.js";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");

/** @param {string} rel */
function read(rel) {
  return readFileSync(join(root, rel), "utf8");
}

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

const joinHub = read("components/JoinLiveHub.jsx");
const header = read("components/navigation/ExperienceHeader.jsx");
const catalog = read("components/SelfServiceJoinCatalog.jsx");
const poll = read("components/PollExperience.jsx");
const visual = read("lib/joinRoomVisual.js");
const customization = read(
  "app/admin/events/[eventId]/customization/page.jsx",
);

test("Admin Identité : hint Configuration générale + lien landingAdminHref", () => {
  assert.match(
    customization,
    /Le titre est partagé avec le mini-site/,
  );
  assert.match(
    customization,
    /landingAdminHref\(eventId,\s*["']general["']\)/,
  );
  assert.match(
    customization,
    /Modifier dans Configuration générale/,
  );
  assert.doesNotMatch(
    customization,
    /Défini à la création de l’événement\. Ouvrir la régie/,
  );
  assert.doesNotMatch(
    customization,
    /Défini à la création de l'événement\. Ouvrir la régie/,
  );
});

test("Logo en-tête : 56–64 px (clamp 3.5–4rem) + object-fit contain", () => {
  assert.match(header, /clamp\(3\.5rem,\s*12vw,\s*4rem\)/);
  assert.match(header, /objectFit:\s*["']contain["']/);
  assert.match(header, /data-testid="experience-header-logo"/);
});

test("Description + Infos & liens : white-space pre-wrap (texte sécurisé)", () => {
  assert.match(header, /whiteSpace:\s*["']pre-wrap["']/);
  assert.match(header, /data-testid="experience-header-subtitle"/);
  const infoIdx = joinHub.indexOf('data-testid="join-info-section"');
  assert.ok(infoIdx > 0);
  const infoSnippet = joinHub.slice(infoIdx, infoIdx + 900);
  assert.match(infoSnippet, /whiteSpace:\s*["']pre-wrap["']/);
});

test("En-tête : contenu centré max 48rem", () => {
  assert.match(header, /experience-header-inner/);
  assert.match(header, /maxWidth:\s*["']min\(48rem,\s*100%\)["']/);
});

test("Titre non dupliqué dans le catalogue libre-service sous l’en-tête", () => {
  assert.match(joinHub, /eventTitle=\{null\}/);
  assert.match(catalog, /\{eventTitle \? \(/);
});

test("Zone de participation élargie à 48rem (join + poll embedded)", () => {
  assert.match(joinHub, /participationMaxWidth\s*=\s*["']min\(48rem,\s*100%\)["']/);
  assert.match(joinHub, /maxWidth:\s*["']min\(48rem,\s*100%\)["']/);
  assert.match(
    poll,
    /maxWidth:\s*suppressResults\s*\?\s*["']100%["']\s*:\s*["']min\(48rem,\s*100%\)["']/,
  );
  const glass = glassPanelStyle({
    palette: createJoinRoomPalette(false, "#168B78"),
    isDark: false,
  });
  assert.equal(glass.maxWidth, "min(48rem, 100%)");
});

test("Infos & liens sous la participation (pas dans ExperienceHeader)", () => {
  assert.match(joinHub, /const infoSectionBlock = showInfoSection \?/);
  assert.match(joinHub, /\{infoSectionBlock\}/);
  const headerClose = joinHub.indexOf("</ExperienceHeader>");
  assert.ok(headerClose > 0);
  const headerBlock = joinHub.slice(
    joinHub.lastIndexOf("<ExperienceHeader", headerClose),
    headerClose,
  );
  assert.doesNotMatch(headerBlock, /join-info-section/);
  assert.doesNotMatch(headerBlock, /infoSectionBlock/);
  // Affiché après la zone questions / historique
  const infoRender = joinHub.indexOf("{infoSectionBlock}");
  const historique = joinHub.indexOf("historiqueQuestions");
  assert.ok(infoRender > historique);
});

test("Pas de conteneur Infos vide si non renseigné", () => {
  assert.match(joinHub, /const showInfoSection =/);
  assert.match(
    joinHub,
    /effectiveInfoSectionTitle \|\|[\s\S]*effectiveInfoSectionText \|\|[\s\S]*effectiveInfoPrimaryCtaLabel/,
  );
  assert.match(joinHub, /infoSectionBlock = showInfoSection \?/);
});

test("Compteur de progression dans la zone de participation", () => {
  assert.match(joinHub, /data-testid="join-progress-counter"/);
  assert.match(joinHub, /const progressionBlock =/);
  assert.match(joinHub, /\{progressionBlock\}/);
  const headerClose = joinHub.indexOf("</ExperienceHeader>");
  const headerBlock = joinHub.slice(
    joinHub.lastIndexOf("<ExperienceHeader", headerClose),
    headerClose,
  );
  assert.doesNotMatch(headerBlock, /join-progress-counter/);
  assert.doesNotMatch(headerBlock, /progressionBlock/);
  const zoneIdx = joinHub.indexOf('className="join-live-zone"');
  const progressRender = joinHub.indexOf("{progressionBlock}");
  assert.ok(zoneIdx > 0 && progressRender > zoneIdx);
});

test("Couleur principale : accents / liens sans bleu clair figé en sombre", () => {
  const dark = createJoinRoomPalette(true, "#168B78");
  assert.doesNotMatch(String(dark.link), /#93c5fd/i);
  assert.match(String(dark.link), /color-mix|168B78/i);
  assert.doesNotMatch(visual, /link:\s*isDark\s*\?\s*["']#93c5fd["']/);
  assert.match(poll, /color-mix\(in srgb, \$\{accent\} 55%/);
  assert.doesNotMatch(
    poll,
    /color-mix\(in srgb, \$\{accent\} 75%, #6366f1\)/,
  );
  assert.match(catalog, /color-mix\(in srgb, \$\{accent\} 12%, #ffffff\)/);
  assert.doesNotMatch(catalog, /optionBgSelected =[\s\S]*#eff6ff/);
});

test("Aperçu brouillon : postMessage preview_customization conservé", () => {
  assert.match(customization, /type:\s*["']preview_customization["']/);
  assert.match(joinHub, /previewCustomization/);
  assert.match(joinHub, /preview_customization/);
});

test("Isolation live / mini-site : pas de changement payload partagé hors Identité UI", () => {
  const save = read("lib/customizationSavePayload.js");
  assert.match(save, /SHARED_IDENTITY_SAVE_KEYS/);
  assert.match(save, /buildCustomizationSavePayload/);
  assert.doesNotMatch(joinHub, /prisma/i);
});

if (failed > 0) {
  console.error(`\n${failed} test(s) en échec`);
  process.exit(1);
}
console.log("\nTous les tests Lot 1 optimisation salle live OK");
