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

test("aperçus participants au vouvoiement", () => {
  const ui = read("components/home/HomeParticipantExperiences.jsx");
  const ranking = read("components/participant/RankingBallot.jsx");
  const contribution = read("components/participant/OpenContributionBallot.jsx");
  assert.match(ui, /vous convient-elle/);
  assert.match(ui, /Souhaitez-vous être recontacté/);
  assert.match(ui, /Souhaitez-vous participer au tirage/);
  assert.match(ranking, /Réorganisez les propositions, de votre préférence principale à la dernière/);
  assert.match(ranking, /Utilisez les flèches ou le glisser-déposer/);
  assert.doesNotMatch(ranking, /Réorganise les propositions|de ta préférence|Utilise les flèches/);
  assert.match(contribution, /Écrivez votre contribution/);
  assert.match(contribution, /Écrivez un mot ou une expression courte/);
  assert.doesNotMatch(ui, /\b(ton |ta |tes |tu )\b/);
});

test("onglets participants accessibles au clavier", () => {
  const ui = read("components/home/HomeParticipantExperiences.jsx");
  assert.match(ui, /role="tablist"/);
  assert.match(ui, /role="tab"/);
  assert.match(ui, /tabIndex=\{selected \? 0 : -1\}/);
  assert.match(ui, /ArrowRight/);
  assert.match(ui, /ArrowLeft/);
  assert.match(ui, /Home/);
  assert.match(ui, /End/);
  assert.match(ui, /\.home-participant-tab:focus-visible/);
  assert.match(ui, /outline: 2px solid #7c3aed/);
});

test("légendes et textes secondaires renforcés", () => {
  const page = read("app/page.js");
  const ui = read("components/home/HomeParticipantExperiences.jsx");
  assert.match(page, /Aperçu décoratif — vos vrais chiffres s’affichent pendant l’événement/);
  assert.doesNotMatch(page, /color: #94a3b8;\n        Aperçu décoratif/);
  assert.match(page, /\.event-page-mockup-caption \{[\s\S]*?color: #475569;/);
  assert.match(page, /\.event-page-cta-note \{[\s\S]*?color: #475569;/);
  assert.match(page, /\.usecase-scen-live-caption \{[\s\S]*?color: #475569;/);
  assert.match(page, /\.hero-reassurance \{[\s\S]*?color: #475569;/);
  assert.doesNotMatch(page, /color: #64748b;/);
  assert.doesNotMatch(ui, /color: "#64748b"/);
  assert.match(ui, /mutedColor="#475569"/);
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
