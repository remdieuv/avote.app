/**
 * Journal articles publics — typographie + questions ouvertes / clôturées.
 * Isolation des styles via variant="article" (PollExperience / ResultBarsChart).
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");
const read = (rel) => readFileSync(join(root, rel), "utf8");

const newsDetail = read("components/minisite/MiniSiteNewsDetail.jsx");
const bodyView = read("components/articles/ArticleBodyView.jsx");
const questionBlock = read("components/articles/ArticleQuestionBlock.jsx");
const resultBlock = read("components/articles/ArticleResultBlock.jsx");
const pollExp = read("components/PollExperience.jsx");
const charts = read("components/minisite/MiniSiteResultsCharts.jsx");
const participate = read("components/minisite/MiniSiteParticipate.jsx");
const joinHub = read("components/JoinLiveHub.jsx");
const resultsList = read("components/minisite/MiniSiteResultsList.jsx");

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

test("ArticleDetailView : titre 22–26px / 700, chapô 15px", () => {
  const idx = newsDetail.indexOf("function ArticleDetailView");
  assert.ok(idx > 0);
  const end = newsDetail.indexOf("function ArticleBodyInteractiveOrLiveCta", idx);
  const snippet = newsDetail.slice(idx, end > idx ? end : idx + 12000);
  assert.match(snippet, /clamp\(1\.375rem,\s*2\.8vw,\s*1\.625rem\)/);
  assert.match(snippet, /fontWeight:\s*700/);
  assert.match(snippet, /fontSize:\s*"0\.9375rem"/);
  // Date publication inchangée (0.72rem) sur le bandeau Article.
  assert.match(snippet, /fontSize:\s*"0\.72rem"/);
});

test("ArticleBodyView : corps 14px, interligne 1.6, H2/H3 cibles", () => {
  assert.match(bodyView, /fontSize:\s*"0\.875rem"/);
  assert.match(bodyView, /lineHeight:\s*1\.6/);
  assert.match(bodyView, /margin:\s*"0 0 12px"/);
  assert.match(bodyView, /fontSize:\s*"1\.125rem"/);
  assert.match(bodyView, /fontWeight:\s*700/);
  assert.match(bodyView, /margin:\s*"20px 0 10px"/);
  assert.match(bodyView, /fontSize:\s*"1rem"/);
  assert.match(bodyView, /fontWeight:\s*600/);
  assert.match(bodyView, /margin:\s*"16px 0 8px"/);
});

test("ArticleQuestionBlock : variant article + siblingResults", () => {
  assert.match(questionBlock, /variant="article"/);
  assert.match(questionBlock, /siblingResultsAvailable/);
  assert.match(questionBlock, /onDeferToSiblingResults/);
  assert.match(questionBlock, /suppressResults/);
  assert.match(bodyView, /siblingResultsAvailable=\{Boolean\(lookupByPollId\(articleResults/);
});

test("PollExperience : isolation variant article (défaut inchangé)", () => {
  assert.match(pollExp, /variant\s*=\s*"default"/);
  assert.match(pollExp, /isArticleVariant/);
  assert.match(pollExp, /articleDeferToResults/);
  assert.match(pollExp, /onDeferToSiblingResults/);
  // Clôturé compact article
  assert.match(pollExp, /Clôturé/);
  // Message legacy conservé hors variante article
  assert.match(pollExp, /Cette question est clôturée/);
  assert.match(pollExp, /!isArticleVariant && articleQuestionClosed/);
  // Pas de résultats inline articles
  assert.match(pollExp, /showBlocResultatsEnDirect = suppressResults/);
});

test("Question clôturée + résultats : masque le bloc vote", () => {
  assert.match(pollExp, /articleDeferToResults/);
  assert.match(pollExp, /if \(articleDeferToResults\) \{\s*return null;/);
  assert.match(resultBlock, /article-result-closed-badge/);
  assert.match(resultBlock, /Clôturé/);
});

test("Question clôturée sans résultats : indication compacte, sans merci", () => {
  assert.match(
    pollExp,
    /isArticleVariant && articleQuestionClosed \? \(/,
  );
  assert.match(
    pollExp,
    /!\(isArticleVariant && articleQuestionClosed\) &&/,
  );
});

test("ResultBarsChart : variant article densifie les libellés (13px)", () => {
  assert.match(charts, /variant\s*=\s*"default"/);
  assert.match(charts, /ms-r-bars--article/);
  assert.match(charts, /font-size:\s*0\.8125rem/);
  assert.match(resultBlock, /variant="article"/);
});

test("Surfaces hors article : pas de variant article forcé", () => {
  assert.doesNotMatch(participate, /variant=["']article["']/);
  assert.doesNotMatch(joinHub, /variant=["']article["']/);
  assert.doesNotMatch(resultsList, /variant=["']article["']/);
  // Appels PollExperience hors ArticleQuestionBlock restent sans variant=article
  const joinCalls = [...joinHub.matchAll(/<PollExperience[\s\S]*?\/>/g)].map(
    (m) => m[0],
  );
  for (const call of joinCalls) {
    assert.doesNotMatch(call, /variant=["']article["']/);
  }
});

test("Moteur vote / résultats non dupliqué", () => {
  assert.match(questionBlock, /PollExperience/);
  assert.match(resultBlock, /ResultBarsChart/);
  assert.doesNotMatch(questionBlock, /submitVote\s*=/);
  assert.doesNotMatch(resultBlock, /fetchPollVoteAggregates|\$queryRaw/);
});

if (failed > 0) {
  console.error(`\n${failed} test(s) en échec`);
  process.exit(1);
}
console.log("\nTous les tests Journal typo / questions articles OK");
