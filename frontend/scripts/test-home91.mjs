/**
 * HOME.9.1 — bloc « Ce que vivent vos participants ».
 * Exécution : node frontend/scripts/test-home91.mjs
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  HOME_PARTICIPANT_DEFAULT_TAB,
  HOME_PARTICIPANT_TABS,
  HOME_WORD_CLOUD_RESULTS,
} from "../lib/homeParticipantExperiences.js";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");

let failed = 0;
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

function read(rel) {
  return readFileSync(join(root, rel), "utf8");
}

test("quatre onglets, premier ouvert par défaut", () => {
  assert.equal(HOME_PARTICIPANT_DEFAULT_TAB, "vote");
  assert.deepEqual(
    HOME_PARTICIPANT_TABS.map((tab) => tab.label),
    ["Voter et décider", "S’exprimer et contribuer", "Animer et engager", "Quiz avancé"],
  );
  assert.deepEqual(HOME_PARTICIPANT_TABS[0].items, [
    "Choix unique",
    "Choix multiple",
    "Classement par préférence",
    "Échelle de notation",
  ]);
  assert.deepEqual(HOME_PARTICIPANT_TABS[1].items, ["Texte libre", "Nuage de mots"]);
  assert.deepEqual(HOME_PARTICIPANT_TABS[2].items, ["Quiz", "Formulaire de contact", "Concours"]);
  assert.deepEqual(HOME_PARTICIPANT_TABS[3].items, ["Connaissances", "Défi chronométré", "Compétition"]);
});

test("la page d’accueil ne garde que le nouveau bloc participants", () => {
  const page = read("app/page.js");
  const ui = read("components/home/HomeParticipantExperiences.jsx");
  assert.match(page, /HomeParticipantExperiences/);
  assert.doesNotMatch(page, /LiveQuestionPreviewCard|LiveContestPreviewCard|LiveLeadCapturePreviewCard|LiveQuizPreviewCard/);
  assert.doesNotMatch(page, /les 4 usages/);
  assert.match(page, /Faites participer votre public|HERO_TITLE_LINE_1/);
  assert.match(page, /HomeMiniDiscover/);
  assert.match(page, /HOME_MINISITE_IMAGE_SRC/);
  assert.match(page, /HOME_USE_CASES/);
  assert.match(ui, /useState\(HOME_PARTICIPANT_DEFAULT_TAB\)/);
  assert.match(ui, /Exemple fictif/);
  assert.match(ui, /RatingScaleBallot/);
  assert.match(ui, /RankingBallot/);
  assert.match(ui, /OpenContributionBallot/);
  assert.match(ui, /WordCloudResultsBlock/);
  assert.match(ui, /FormRenderer/);
  assert.match(ui, /disabled/);
  assert.match(ui, /preview/);
  assert.doesNotMatch(ui, /fetch\(|adminFetch|\/api\//);
});

test("conformité des modes annoncés", () => {
  const ui = read("components/home/HomeParticipantExperiences.jsx");
  const cloud = ui.slice(ui.indexOf('data-preview="nuage"'), ui.indexOf("function AnimatePanel"));
  assert.match(cloud, /Disponible en Live animé/);
  assert.doesNotMatch(cloud, /Libre-service/);
  const contest = ui.slice(ui.indexOf('data-preview="concours"'), ui.indexOf("function AdvancedModeCard"));
  assert.match(contest, /Disponible en Live animé/);
  assert.doesNotMatch(contest, /Libre-service/);
  const advanced = ui.slice(ui.indexOf("function AdvancedPanel"));
  assert.match(advanced, /Libre-service/);
  assert.doesNotMatch(advanced, /Live animé/);
  assert.ok(HOME_WORD_CLOUD_RESULTS.terms.every((term) => term.status === "APPROVED"));
});

if (failed > 0) {
  console.error(`\n${failed} test(s) failed`);
  process.exit(1);
}
console.log("\nAll HOME.9.1 tests passed");
