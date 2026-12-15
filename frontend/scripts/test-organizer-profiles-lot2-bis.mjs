/**
 * V1A Lot 2 bis — UI profils organisateurs (liste, formulaires, page publique).
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  mapOrganizerEventForDiscoverCard,
  organizerPublicProfileUrl,
} from "../lib/organizerProfileUi.js";
import {
  formatPublicLocationLine,
  residenceCountryLabel,
} from "../lib/residenceCountries.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, "..");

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

test("localisation FR : Rennes · France (pas FR)", () => {
  assert.equal(residenceCountryLabel("FR"), "France");
  assert.equal(
    formatPublicLocationLine({ city: "Rennes", countryCode: "FR" }),
    "Rennes · France",
  );
  assert.doesNotMatch(
    formatPublicLocationLine({ city: "Rennes", countryCode: "FR" }) || "",
    /\bFR\b/,
  );
});

test("URL publique profil", () => {
  assert.equal(
    organizerPublicProfileUrl("studio-nord", { origin: "https://avote.app" }),
    "https://avote.app/organizers/studio-nord",
  );
});

test("carte Discover : payload API isLiveConsumed + discoverCategory (MODE TEST)", () => {
  /** Payload orga public après resolveDiscoverCategory serveur (TEST → pas live). */
  const testMode = mapOrganizerEventForDiscoverCard({
    id: "e-test",
    discoverCategory: null,
    isLiveConsumed: false,
    joinPath: "/join/x",
  });
  assert.equal(testMode.discoverCategory, null);
  assert.equal(testMode.isLiveConsumed, false);

  const realLive = mapOrganizerEventForDiscoverCard({
    id: "e-live",
    discoverCategory: "live",
    isLiveConsumed: true,
    joinPath: "/join/y",
  });
  assert.equal(realLive.discoverCategory, "live");
  assert.equal(realLive.isLiveConsumed, true);

  const finished = mapOrganizerEventForDiscoverCard({
    id: "e1",
    discoverCategory: "finished",
    isLiveConsumed: true,
    joinPath: "/join/x",
  });
  assert.equal(finished.discoverCategory, "finished");
});

test("panel : sections, violet AVOTE, pas de troncature ellipsis nom", () => {
  const panel = fs.readFileSync(
    path.join(root, "components/admin/OrganizerProfilesPanel.jsx"),
    "utf8",
  );
  assert.match(panel, /Identité/);
  assert.match(panel, /Coordonnées publiques/);
  assert.match(panel, /Réseaux sociaux/);
  assert.match(panel, /Adresse du profil/);
  assert.match(panel, /Visibilité/);
  assert.match(panel, /#7c3aed|AVOTE_ACCENT|AVOTE_GRADIENT/);
  assert.match(panel, /Copier/);
  assert.match(panel, /av-op-card-name/);
  assert.doesNotMatch(panel, /textOverflow:\s*["']ellipsis["']/);
  assert.match(panel, /ProfileSocialIcon/);
  assert.match(panel, /overflow-wrap:\s*anywhere/);
});

test("page publique : DiscoverEventCard + Profil introuvable + France", () => {
  const page = fs.readFileSync(
    path.join(root, "app/organizers/[slug]/page.jsx"),
    "utf8",
  );
  assert.match(page, /DiscoverEventCard/);
  assert.match(page, /Profil introuvable/);
  assert.match(page, /formatPublicLocationLine/);
  assert.match(page, /Ne plus suivre|Suivre/);
  assert.match(page, /ProfileSocialIcon/);
  assert.match(page, /n.?est pas disponible|introuvable/i);
  assert.doesNotMatch(page, /\[profile\.city,\s*profile\.countryCode\]/);
});

test("icône sociale partagée présente", () => {
  const icon = fs.readFileSync(
    path.join(root, "components/organizer/ProfileSocialIcon.jsx"),
    "utf8",
  );
  assert.match(icon, /facebook/);
  assert.match(icon, /instagram/);
});

if (failed) process.exit(1);
console.log("\nUI Lot 2 bis organizer profiles OK");
