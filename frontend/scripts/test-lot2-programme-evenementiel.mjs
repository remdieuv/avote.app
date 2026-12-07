/**
 * Lot 2 — Programme événementiel (Accueil mini-site).
 * Exécution : node frontend/scripts/test-lot2-programme-evenementiel.mjs
 */
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  parseProgramBulkLine,
  parseProgramBulkText,
  sortLandingProgramItems,
  timeInputValueToLabel,
  timeLabelToInputValue,
} from "../lib/landingEventPresentation.js";
import { getLandingEvenementLead } from "../lib/landingFeedCopy.js";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");
const require = createRequire(import.meta.url);
const backendHelpers = require(
  join(root, "../backend/lib/landingEventPresentation.js"),
);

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

const sample = `18h00 - Accueil des participants
18h15 - Présentation de la démarche citoyenne
18:30 - Consultation interactive
19:00 — Mobilité et environnement
19h30 Vote pour le projet phare
Restitution des premières tendances
Conclusion et échanges
`;

test("parser bulk : formats mixtes + lignes vides ignorées", () => {
  const parsed = parseProgramBulkText(sample);
  assert.equal(parsed.items.length, 7);
  assert.equal(parsed.items[0].timeLabel, "18h00");
  assert.equal(parsed.items[2].timeLabel, "18h30");
  assert.equal(parsed.items[3].timeLabel, "19h00");
  assert.equal(parsed.items[4].title, "Vote pour le projet phare");
  assert.equal(parsed.items[5].timeLabel, "");
  assert.equal(parsed.items[6].timeLabel, "");
  assert.equal(parsed.invalidLines.length, 0);
  assert.ok(parsed.emptySkipped >= 1);
  const be = backendHelpers.parseProgramBulkText(sample);
  assert.equal(be.items.length, 7);
});

test("parser bulk : lignes invalides (heure seule / heure impossible)", () => {
  assert.equal(parseProgramBulkLine("18h00").status, "invalid");
  assert.equal(parseProgramBulkLine("99h99 - Foo").status, "invalid");
  assert.equal(parseProgramBulkLine("   ").status, "empty");
});

test("sélecteurs heure 24h ↔ libellé stocké", () => {
  assert.equal(timeInputValueToLabel("18:30"), "18h30");
  assert.equal(timeLabelToInputValue("19h05"), "19:05");
  assert.equal(timeInputValueToLabel(""), "");
  assert.equal(timeLabelToInputValue(""), "");
});

test("ordre : sortOrder manuel prioritaire", () => {
  const sorted = sortLandingProgramItems([
    { id: "b", title: "B", timeLabel: "10h00", sortOrder: 1 },
    { id: "a", title: "A", timeLabel: "20h00", sortOrder: 0 },
  ]);
  assert.equal(sorted[0].id, "a");
  assert.equal(sorted[1].id, "b");
});

test("API backend : heure facultative + bulk + reorder", () => {
  const server = read("../backend/server.js");
  assert.match(server, /landing\/program\/bulk/);
  assert.match(server, /landing\/program\/reorder/);
  assert.match(server, /normalizeProgramTimeLabelInput/);
  assert.doesNotMatch(
    server,
    /data\.sortOrder = programSortOrderFromTimeLabel\(timeLabel\)/,
  );
});

test("admin Accueil : panel programme + infos complémentaires", () => {
  const page = read("app/admin/events/[eventId]/customization/page.jsx");
  const panel = read("components/admin/LandingProgramAdminPanel.jsx");
  assert.match(page, /LandingProgramAdminPanel/);
  assert.match(page, /Format/);
  assert.match(page, /landing-format-select|getLandingFormatSelectOptions/);
  assert.doesNotMatch(page, /Horaires \(facultatifs\)/);
  assert.match(panel, /Ajouter plusieurs étapes/);
  assert.match(panel, /Prévisualiser les étapes/);
  assert.match(panel, /Ajouter les \{bulkPreview\.items\.length\}/);
  assert.match(panel, /type="time"/);
  assert.match(panel, /Retirer l’heure|Retirer l&apos;heure/);
  assert.match(panel, /landing-program-move-up/);
  assert.match(panel, /landing-program-move-down/);
  assert.match(panel, /Places insuffisantes/);
});

test("public : heure absente non affichée + lead + infos complémentaires", () => {
  const evenement = read("components/event/LandingEvenementPresentation.jsx");
  assert.match(evenement, /label="Format"/);
  assert.match(evenement, /function IconFormat/);
  assert.doesNotMatch(evenement, /label="Horaires"/);
  assert.match(evenement, /if \(!stepTitle\) return null/);
  assert.match(evenement, /time \? \(/);
  assert.equal(
    getLandingEvenementLead({ phase: "after" }),
    "Retrouvez les informations pratiques et le programme de l’événement.",
  );
});

test("pas de migration Prisma requise (timeLabel String + sortOrder)", () => {
  const schema = read("../backend/prisma/schema.prisma");
  assert.match(schema, /model EventLandingProgramItem/);
  assert.match(schema, /timeLabel\s+String/);
  assert.match(schema, /sortOrder\s+Int/);
});

if (failed > 0) {
  console.error(`\n${failed} test(s) en échec`);
  process.exit(1);
}
console.log("\nTous les tests Lot 2 programme événementiel OK");
