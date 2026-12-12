/**
 * Lot 2 bis — Correctifs programme (persistance sans horaire + validations).
 * Exécution : node frontend/scripts/test-lot2-bis-correctifs-programme.mjs
 */
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  isValidProgramTitle,
  normalizeProgramTimeLabelInput,
  parseProgramBulkLine,
  parseProgramBulkText,
  parseProgramTimeToMinutes,
} from "../lib/landingEventPresentation.js";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");
const require = createRequire(import.meta.url);
const be = require(join(root, "../backend/lib/landingEventPresentation.js"));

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

test("cause fix : admin + public ne filtrent plus timeLabel truthy", () => {
  const page = read("app/admin/events/[eventId]/customization/page.jsx");
  const publicPage = read("app/e/[slug]/EventLandingPageClient.jsx");
  assert.doesNotMatch(
    page,
    /filter\(\(step\) => step\.id && step\.timeLabel && step\.title\)/,
  );
  assert.match(page, /filter\(\(step\) => step\.id && step\.title\)/);
  assert.doesNotMatch(
    publicPage,
    /timeLabel \|\| ""\)\.trim\(\) && String\(step\?\.title/,
  );
  assert.match(
    publicPage,
    /filter\(\(step\) => String\(step\?\.title \|\| ""\)\.trim\(\)\)/,
  );
});

test("validation horaires 00–23 / minutes 00–59", () => {
  assert.equal(parseProgramBulkLine("09h00 - Accueil").status, "ok");
  assert.equal(parseProgramBulkLine("25h00 - Présentation").status, "invalid");
  assert.equal(parseProgramBulkLine("25h00 - Présentation").reason, "heure");
  assert.equal(parseProgramBulkLine("10h75 - Consultation").status, "invalid");
  assert.equal(parseProgramBulkLine("11h00 -").status, "invalid");
  assert.equal(parseProgramBulkLine("Conclusion de la journée").status, "ok");
  assert.equal(parseProgramBulkLine("Conclusion de la journée").timeLabel, "");
  assert.equal(parseProgramTimeToMinutes("25h00"), null);
  assert.equal(parseProgramTimeToMinutes("23h59"), 23 * 60 + 59);
  assert.equal(normalizeProgramTimeLabelInput("25h00"), undefined);
  assert.equal(normalizeProgramTimeLabelInput(""), "");
  assert.equal(normalizeProgramTimeLabelInput("09:05"), "09h05");
  assert.equal(be.parseProgramBulkLine("25h00 - X").status, "invalid");
});

test("validation titres", () => {
  assert.equal(isValidProgramTitle(""), false);
  assert.equal(isValidProgramTitle("   "), false);
  assert.equal(isValidProgramTitle("-"), false);
  assert.equal(isValidProgramTitle("—"), false);
  assert.equal(isValidProgramTitle("---"), false);
  assert.equal(isValidProgramTitle("Accueil"), true);
  assert.equal(parseProgramBulkLine("-").status, "invalid");
});

test("bulk : lignes invalides bloquent la confirmation UI", () => {
  const panel = read("components/admin/LandingProgramAdminPanel.jsx");
  assert.match(panel, /invalidLines\.length === 0/);
  assert.match(panel, /bulkInvalidReasonLabel/);
  assert.match(
    panel,
    /aucune étape[\s\S]*ne sera ajoutée|Des lignes sont invalides/,
  );
  const mixed = parseProgramBulkText(`09h00 - Accueil
25h00 - Bad
Conclusion`);
  assert.equal(mixed.items.length, 2);
  assert.equal(mixed.invalidLines.length, 1);
});

test("API backend : normalizeProgramTimeLabelInput + titre strict", () => {
  const server = read("../backend/server.js");
  assert.match(server, /normalizeProgramTimeLabelInput/);
  assert.match(server, /isValidProgramTitle/);
  assert.match(server, /PROGRAM_BULK_INVALID/);
});

test("pas de migration Prisma", () => {
  const schema = read("../backend/prisma/schema.prisma");
  assert.match(schema, /timeLabel\s+String/);
  assert.match(schema, /sortOrder\s+Int/);
});

if (failed > 0) {
  console.error(`\n${failed} test(s) en échec`);
  process.exit(1);
}
console.log("\nTous les tests Lot 2 bis correctifs programme OK");
