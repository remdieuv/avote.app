/**
 * Distinction visuelle / structurelle TEST vs PUBLIC — panneau Partage & accès.
 * Exécution : node frontend/scripts/test-partage-test-public-distinction.mjs
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { withRehearsalQuery } from "../lib/publicTestParticipation.js";
import { buildParticipantPath } from "../lib/rehearsalJoinUrl.js";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");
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

/** @param {string} rel */
function read(rel) {
  return readFileSync(join(root, rel), "utf8");
}

const page = read("app/admin/event/[eventId]/page.jsx");
const blocks = read("components/admin/RegiePartageAccesBlocks.jsx");
const selfService = read("components/admin/SelfServiceRegieWorkspace.jsx");
const badge = read("components/RehearsalSupportBadge.jsx");
const qrScreen = read("components/QrAccesVoteEcran.jsx");
const screenWait = read("components/ScreenLiveScenes.jsx");
const overlay = read("components/OverlayProjection.jsx");
const miniShare = read("components/minisite/MiniSiteShare.jsx");
const discover = read("lib/discoverUi.js");

test("composant blocs Partage exporté", () => {
  assert.match(blocks, /PartageAccessBlockShell/);
  assert.match(blocks, /RegieQrParticipantPanel/);
  assert.match(blocks, /RegieLiensDiffusionCompact/);
  assert.match(blocks, /openLabel = "Ouvrir"/);
  assert.match(blocks, /copyLabel = "Copier le lien"/);
  assert.match(blocks, /Téléchargements QR|Export QR officiel/);
  assert.match(blocks, /QR miroir textile/);
  assert.match(blocks, /Ma salle \(TEST\)|Ma salle \(PUBLIC\)/);
  assert.match(blocks, /data-qr-path="join"/);
});

test("pas de sélecteur permanent Ma salle / Vote direct au-dessus du QR", () => {
  assert.doesNotMatch(blocks, /aria-pressed=\{mode === "join"\}/);
  assert.doesNotMatch(blocks, /setMode\("vote"\)/);
  assert.doesNotMatch(blocks, /Usage : \{usageLabel\}/);
  assert.match(blocks, /QR \{salleLabel\}/);
});

test("libellés CTA TEST / PUBLIC dans la régie", () => {
  assert.match(page, /Ouvrir le test/);
  assert.match(page, /Copier le lien TEST/);
  assert.match(page, /Ouvrir la salle/);
  assert.match(page, /Copier le lien public/);
});

test("SidebarPartageDroit : dual blocs MODE TEST + dépliables fermés", () => {
  assert.match(page, /function SidebarPartageDroit/);
  assert.match(page, /partage-bloc-repetition/);
  assert.match(page, /partage-bloc-public/);
  assert.match(page, /Répétition privée/);
  assert.match(page, /Participation publique/);
  assert.match(page, /Ne pas diffuser/);
  assert.match(page, /QR officiel/);
  assert.match(page, /En attente du lancement/);
  assert.match(page, /hasRehearsal/);
  assert.match(page, /showExports=\{false\}/);
  assert.match(page, /showExports\b/);
  assert.match(page, /Liens et diffusion TEST/);
  assert.match(page, /Liens et diffusion PUBLIC/);
  assert.match(page, /partage-details-diffusion-test/);
  assert.match(page, /partage-details-diffusion-public/);
  assert.match(page, /PartageLiensDiffusionDetails/);
  assert.match(page, /includeJoin=\{false\}/);
  assert.match(page, /includeVote/);
});

test("Chevrons dépliables Partage : bas=fermé, haut=ouvert, couleurs TEST/PUBLIC", () => {
  assert.match(page, /avote-regie-details-chevron/);
  assert.match(page, /avote-regie-details--\$\{tone\}/);
  assert.match(page, /tone="test"/);
  assert.match(page, /tone="public"/);
  assert.match(page, /#9a3412/);
  assert.match(page, /#166534/);
  assert.match(page, /Options avancées de la régie/);
  assert.match(page, /regie-options-avancees/);
  assert.match(page, /transform: rotate\(180deg\)/);
  // Fermés par défaut : pas de defaultOpen sur les détails Partage
  assert.doesNotMatch(page, /PartageLiensDiffusionDetails[\s\S]{0,180}defaultOpen/);
  assert.doesNotMatch(
    page,
    /data-testid="regie-options-avancees"[^>]*(?:defaultOpen|\bopen\b)/,
  );
});

test("PanneauQrParticipant wrapper conserve le nom", () => {
  assert.match(page, /function PanneauQrParticipant/);
  assert.match(page, /RegieQrParticipantPanel/);
});

test("projection : ouvrir TEST et public séparés", () => {
  assert.match(page, /Ouvrir \(TEST\)/);
  assert.match(page, /Ouvrir \(public\)/);
  assert.match(page, /proj-open-screen-a-public/);
  assert.match(page, /pathScreenAPublic/);
  assert.match(page, /pathScreenATest/);
});

test("télécommande dual TEST/PUBLIC", () => {
  assert.match(page, /telecommande-partage-dual/);
  assert.match(page, /telecommande-bloc-repetition/);
  assert.match(page, /telecommande-bloc-public/);
});

test("libre-service : liens TEST et public", () => {
  assert.match(selfService, /self-service-open-test/);
  assert.match(selfService, /self-service-open-public/);
  assert.match(selfService, /Ouvrir le test/);
  assert.match(selfService, /Ouvrir la salle publique/);
});

test("supports répétition identifiés sur projection", () => {
  assert.match(badge, /rehearsal-support-badge/);
  assert.match(badge, /Répétition — ne pas diffuser/);
  assert.match(qrScreen, /RehearsalSupportBadge/);
  assert.match(screenWait, /RehearsalSupportBadge/);
  assert.match(overlay, /RehearsalSupportBadge/);
});

test("QR officiel = sans reh ; répétition = avec reh", () => {
  assert.equal(withRehearsalQuery("/join/demo", null), "/join/demo");
  assert.equal(withRehearsalQuery("/join/demo", "tok"), "/join/demo?reh=tok");
  assert.equal(
    buildParticipantPath({ slug: "demo", rehearsalToken: null }),
    "/join/demo",
  );
  assert.equal(
    buildParticipantPath({ slug: "demo", rehearsalToken: "tok" }),
    "/join/demo?reh=tok",
  );
  // Bloc public : rehearsalToken={null} dans page
  assert.match(page, /rehearsalToken=\{null\}/);
  assert.match(page, /accessTone="public"/);
  assert.match(page, /accessTone="test"/);
});

test("Vote direct conservé dans les dépliables (pas de suppression)", () => {
  assert.match(blocks, /Vote direct \(TEST\)|Vote direct/);
  assert.match(blocks, /includeVote/);
  assert.match(blocks, /pathVote/);
});

test("mini-site / annuaire : pas de jeton répétition", () => {
  assert.doesNotMatch(miniShare, /reh=|rehearsalToken|withRehearsalQuery/);
  assert.match(discover, /discoverJoinAllowed|isLiveConsumed/);
  assert.match(discover, /MODE TEST/);
});

test("non-régression hooks #180/#181 participation", () => {
  const ui = read("lib/publicTestParticipation.js");
  assert.match(ui, /PUBLIC_TEST_PARTICIPATION_LOCKED/);
  assert.match(ui, /withRehearsalQuery/);
  assert.match(ui, /participantFetchInit/);
  assert.match(ui, /exchangeRehearsalAccess/);
  assert.match(ui, /rehearsal-access/);
  assert.match(read("components/PublicTestWaitingPanel.jsx"), /public-test-waiting/);
  assert.match(
    read("components/JoinLiveHub.jsx"),
    /exchangeRehearsalAccess|rehearsal-access/,
  );
  assert.match(read("components/ScreenProjection.jsx"), /exchangeRehearsalAccess/);
  assert.match(read("components/OverlayProjection.jsx"), /exchangeRehearsalAccess/);
});

if (failed > 0) {
  console.error(`\n${failed} test(s) failed`);
  process.exit(1);
}
console.log("\nAll test-partage-test-public-distinction tests passed.");
