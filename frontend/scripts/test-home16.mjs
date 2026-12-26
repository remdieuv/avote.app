/**
 * HOME.16 — démonstration interactive locale.
 * Exécution : node frontend/scripts/test-home16.mjs
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  JOIN_DEMO_ADVANCED_QUESTIONS,
  JOIN_DEMO_FAMILIES,
  JOIN_DEMO_FICTIONAL_CONTACT,
  JOIN_DEMO_TITLE,
  addChoiceVotes,
  addWordCloudTerm,
  buildRankingResults,
  buildRatingResults,
  scoreAdvancedDemoAnswer,
} from "../lib/joinDemo.js";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");

let failed = 0;
function test(name, fn) {
  try {
    fn();
    console.log(`ok — ${name}`);
  } catch (error) {
    failed += 1;
    console.error(`FAIL — ${name}`);
    console.error(error);
  }
}

function read(rel) {
  return readFileSync(join(root, rel), "utf8");
}

test("douze expériences, sans parcours imposé", () => {
  assert.equal(JOIN_DEMO_TITLE, "Essayez AVOTE comme votre public.");
  assert.deepEqual(
    JOIN_DEMO_FAMILIES.map((family) => family.label),
    ["Voter et décider", "S’exprimer et contribuer", "Animer et engager", "Quiz avancé"],
  );
  assert.deepEqual(
    JOIN_DEMO_FAMILIES.flatMap((family) => family.activities.map((activity) => activity.label)),
    [
      "Choix unique",
      "Choix multiple",
      "Classement par préférence",
      "Échelle de notation",
      "Texte libre",
      "Nuage de mots",
      "Quiz",
      "Formulaire de contact",
      "Concours",
      "Connaissances",
      "Défi chronométré",
      "Compétition",
    ],
  );
  assert.equal(JOIN_DEMO_ADVANCED_QUESTIONS.length, 3);
});

test("les résultats fictifs réagissent à la réponse du visiteur", () => {
  const before = addChoiceVotes([{ id: "a", label: "A", count: 3 }, { id: "b", label: "B", count: 1 }], null);
  const after = addChoiceVotes([{ id: "a", label: "A", count: 3 }, { id: "b", label: "B", count: 1 }], "b");
  assert.equal(before.find((row) => row.id === "b").count, 1);
  assert.equal(after.find((row) => row.id === "b").count, 2);
  const hero = addChoiceVotes(
    [
      { id: "quiz", label: "Quiz en équipe", count: 60 },
      { id: "blind", label: "Blind test", count: 40 },
      { id: "defi", label: "Défi surprise", count: 25 },
    ],
    "blind",
  );
  assert.equal(hero.find((row) => row.id === "blind").count, 41);
  assert.equal(hero.find((row) => row.id === "quiz").percent, 47.6);
  const rating = buildRatingResults({ 1: 0, 2: 0, 3: 0, 4: 1, 5: 1 }, 5);
  assert.equal(rating.responseCount, 3);
  assert.equal(rating.distribution.find((row) => row.value === 5).count, 2);
  const ranking = buildRankingResults(["bilan", "atelier", "accueil"], { accueil: 3, atelier: 2, bilan: 1 }, {
    accueil: "Accueil",
    atelier: "Atelier",
    bilan: "Bilan",
  });
  assert.equal(ranking.ranking.find((row) => row.optionId === "bilan").points, 4);
  assert.equal(ranking.participantCount, 19);
  const cloud = addWordCloudTerm([{ term: "rire", displayText: "Rire", count: 5, status: "APPROVED" }], "Rire");
  assert.equal(cloud[0].count, 6);
});

test("barème local du Quiz avancé", () => {
  assert.deepEqual(
    scoreAdvancedDemoAnswer({ playMode: "KNOWLEDGE", correct: true, elapsedMs: 1000, durationSec: 20 }),
    { correct: true, points: 100, bonus: 0, basePoints: 100 },
  );
  assert.equal(
    scoreAdvancedDemoAnswer({ playMode: "TIMED", correct: true, elapsedMs: 1000, durationSec: 20 }).points,
    100,
  );
  const fast = scoreAdvancedDemoAnswer({ playMode: "COMPETITION", correct: true, elapsedMs: 0, durationSec: 20 });
  assert.equal(fast.bonus, 50);
  assert.equal(fast.points, 150);
  assert.equal(
    scoreAdvancedDemoAnswer({ playMode: "COMPETITION", correct: false, elapsedMs: 0, durationSec: 20 }).points,
    0,
  );
});

test("la démo reste locale et les deux routes sont harmonisées", () => {
  const ui = read("components/JoinDemoExperience.jsx");
  const joinPage = read("app/join/demo/page.js");
  const pollPage = read("app/p/demo/page.js");
  const home = read("app/page.js");
  const screen = read("components/ScreenDemoExperience.jsx");
  const lib = read("lib/joinDemo.js");
  assert.match(joinPage, /JoinDemoExperience/);
  assert.match(pollPage, /JoinDemoExperience/);
  assert.match(pollPage, /variant=["']poll["']/);
  assert.match(ui, /RatingScaleBallot/);
  assert.match(ui, /RankingBallot/);
  assert.match(ui, /OpenContributionBallot/);
  assert.match(ui, /CreateEventCta/);
  assert.match(ui, /Créer mon événement gratuitement/);
  assert.match(ui, /Retour à l’accueil/);
  assert.match(ui, /QRCodeSVG/);
  assert.match(ui, /Recommencer cette expérience/);
  assert.match(lib, /example\.com/);
  assert.match(ui, /JOIN_DEMO_FICTIONAL_CONTACT/);
  assert.match(ui, /from ["']@\/components\/landing\/LandingHeader["']/);
  assert.match(ui, /<LandingHeader\s*\/>/);
  assert.doesNotMatch(ui, /join-demo-brand|join-demo-top|join-demo-back|← Accueil/);
  assert.match(read("components/landing/LandingHeader.jsx"), /SiteHeader/);
  assert.match(read("components/navigation/SiteHeader.jsx"), /\/avote-wordmark\.png/);
  assert.match(read("app/page.js"), /<LandingHeader\s*\/>/);
  assert.match(ui, /Quelle animation préférez-vous \?/);
  assert.match(ui, /Quiz en équipe/);
  assert.match(ui, /Blind test/);
  assert.match(ui, /Défi surprise/);
  assert.doesNotMatch(ui, /Quel projet lancer en premier dans le quartier/);
  assert.equal(JOIN_DEMO_FICTIONAL_CONTACT.email.endsWith("@example.com"), true);
  assert.doesNotMatch(ui, /fetch\s*\(|API_URL|socket\.io|adminFetch|PollExperience|AdvancedQuizParticipantPlay/);
  assert.match(home, /href="\/join\/demo"/);
  assert.match(screen, /Quelle fonctionnalité préférez-vous \?/);
  assert.doesNotMatch(ui, /Pour un moment privé|choix préalable/);
});

if (failed > 0) {
  console.error(`\n${failed} test(s) failed`);
  process.exit(1);
}
console.log("\nAll HOME.16 tests passed");
