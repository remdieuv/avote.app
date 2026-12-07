/**
 * Lot 6 — finitions ergonomiques (mini-site + salle publique).
 * Exécution : node frontend/scripts/test-lot6-finitions-ergonomiques.mjs
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  buildIntegerYTicks,
  formatHistoryBucketAxis,
  historyBucketsShareSameDay,
  pickHistoryXTickIndexes,
} from "../lib/miniSiteHistoryGranularity.js";
import {
  JOIN_FINISHED_TITLE_PARTICIPATED,
  JOIN_FINISHED_TITLE_VISITOR,
  resolveJoinFinishedCardContent,
  resolveJoinHasParticipatedFromLocalMarkers,
  shouldApplySocketLiveUpdateToArchiveLookup,
  shouldAwaitPinnedArchivePoll,
} from "../lib/participantLiveFlow.js";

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

const participerPanel = read("components/admin/LandingParticiperPanel.jsx");
const customization = read("app/admin/events/[eventId]/customization/page.jsx");
const feedAdmin = read("components/event/LandingFeedAdminPanel.jsx");
const evenement = read("components/event/LandingEvenementPresentation.jsx");
const participate = read("components/minisite/MiniSiteParticipate.jsx");
const resultsList = read("components/minisite/MiniSiteResultsList.jsx");
const resultsDetail = read("components/minisite/MiniSiteResultDetail.jsx");
const charts = read("components/minisite/MiniSiteResultsCharts.jsx");
const journal = read("components/minisite/MiniSiteJournal.jsx");
const newsDetail = read("components/minisite/MiniSiteNewsDetail.jsx");
const pollPage = read("app/p/[slug]/page.js");
const pollExp = read("components/PollExperience.jsx");
const joinHub = read("components/JoinLiveHub.jsx");

test("1. Admin : bouton Voir la page Participer", () => {
  assert.match(participerPanel, /Voir la page Participer/);
  assert.match(participerPanel, /\/e\/\$\{encodeURIComponent\(slug\.trim\(\)\)\}\/participer/);
  assert.match(customization, /slug=\{slug\}/);
});

test("2. Terminologie mini-site (plus de « Résultats dans le fil » visible)", () => {
  assert.match(feedAdmin, /Publication des résultats/);
  assert.doesNotMatch(feedAdmin, /Résultats dans le fil/);
  assert.match(customization, /Conservation des résultats des questions sur le mini-site/);
  assert.match(customization, /Conservation des messages organisateur sur le mini-site/);
});

test("3–4. Accueil : pas de max-width 36rem + label Format", () => {
  assert.doesNotMatch(evenement, /max-width:\s*36rem/);
  assert.match(evenement, /label="Format"/);
  assert.doesNotMatch(evenement, /Informations complémentaires/);
  assert.match(evenement, /IconFormat|function IconFormat/);
});

test("5–6. Participer : pas de surtitre + Voir les résultats conditionnel", () => {
  assert.doesNotMatch(
    participate,
    /letterSpacing:\s*"0\.14em"[\s\S]{0,120}Participer/,
  );
  assert.match(participate, /Voir les résultats/);
  assert.match(participate, /shouldShowJoinHistoriqueResultsLink/);
  assert.doesNotMatch(participate, />\s*Lecture\s*</);
});

test("7–11. Résultats : cartes + winners + graphiques ≥ 2 périodes", () => {
  assert.match(resultsList, /ms-r-card/);
  assert.match(resultsDetail, /ms-rd-card/);
  assert.match(charts, /getParticipantResultsOptionBadgeLabel/);
  assert.match(charts, /getResultsLeadTieInfo/);
  assert.match(resultsDetail, /historyPoints\.length >= 2/);
  assert.match(resultsDetail, /showHistoryCharts/);
});

test("12–14. Graphiques : ticks Y entiers + axe X adaptatif", () => {
  assert.deepEqual(buildIntegerYTicks(10), [0, 2, 4, 6, 8, 10]);
  assert.deepEqual(buildIntegerYTicks(5), [0, 1, 2, 3, 4, 5]);
  const ticks = buildIntegerYTicks(7);
  assert.ok(ticks.every((t) => Number.isInteger(t)));
  assert.equal(new Set(ticks).size, ticks.length);
  assert.ok(ticks[0] === 0);
  assert.ok(ticks[ticks.length - 1] >= 7);

  const sameDayBuckets = [
    "2026-03-07T10:00:00.000Z",
    "2026-03-07T10:05:00.000Z",
    "2026-03-07T10:10:00.000Z",
  ];
  assert.equal(historyBucketsShareSameDay(sameDayBuckets), true);
  const axis = formatHistoryBucketAxis(sameDayBuckets[0], "1m", {
    sameDay: true,
  });
  assert.doesNotMatch(axis, /·/);

  const idxsNarrow = pickHistoryXTickIndexes(20, {
    chartWidthPx: 320,
    narrow: true,
  });
  assert.ok(idxsNarrow.length <= 6);
  assert.equal(idxsNarrow[0], 0);
  assert.equal(idxsNarrow[idxsNarrow.length - 1], 19);

  assert.match(charts, /pickHistoryXTickIndexes|buildIntegerYTicks/);
  assert.match(charts, /ResizeObserver|chartWidthPx/);
  assert.match(charts, /overflow-wrap:\s*anywhere/);
});

test("15. Journal : object-fit cover restauré (Lot 6 bis)", () => {
  // Lot 6 bis : le contain du Lot 6 est refusé — couverture pleine largeur.
  assert.match(journal, /objectFit:\s*"cover"/);
  assert.match(newsDetail, /objectFit:\s*"cover"/);
  assert.doesNotMatch(journal, /objectFit:\s*"contain"/);
  assert.doesNotMatch(newsDetail, /objectFit:\s*"contain"/);
});

test("16. Clôture différenciée participant / visiteur", () => {
  assert.equal(
    resolveJoinFinishedCardContent({ hasParticipated: true }).title,
    JOIN_FINISHED_TITLE_PARTICIPATED,
  );
  assert.equal(
    resolveJoinFinishedCardContent({ hasParticipated: false }).title,
    JOIN_FINISHED_TITLE_VISITOR,
  );
  assert.equal(
    resolveJoinFinishedCardContent({}).title,
    JOIN_FINISHED_TITLE_VISITOR,
  );
  const store = {
    getItem(k) {
      if (k === "avote_voted_poll_p1") return "true";
      return null;
    },
  };
  assert.equal(
    resolveJoinHasParticipatedFromLocalMarkers({
      pollIds: ["p1", "p2"],
      localStorage: store,
    }),
    true,
  );
  assert.equal(
    resolveJoinHasParticipatedFromLocalMarkers({
      pollIds: ["p2"],
      localStorage: store,
    }),
    false,
  );
  assert.equal(
    resolveJoinHasParticipatedFromLocalMarkers({ pollIds: [] }),
    null,
  );
  assert.match(joinHub, /resolveJoinHasParticipatedFromLocalMarkers/);
});

test("17–18. Flash navigation : cause + garde archive", () => {
  assert.equal(
    shouldAwaitPinnedArchivePoll({
      archiveLookup: true,
      hasPoll: false,
      loading: true,
    }),
    true,
  );
  assert.equal(
    shouldAwaitPinnedArchivePoll({
      archiveLookup: true,
      hasPoll: true,
    }),
    false,
  );
  assert.equal(
    shouldApplySocketLiveUpdateToArchiveLookup({
      archiveLookup: true,
      pinnedPollId: "a",
      payloadPollId: "b",
    }),
    false,
  );
  assert.equal(
    shouldApplySocketLiveUpdateToArchiveLookup({
      archiveLookup: true,
      pinnedPollId: "a",
      payloadPollId: "a",
    }),
    true,
  );
  assert.match(pollExp, /awaitingPinnedArchivePoll|archiveLookup/);
  assert.match(pollExp, /!archiveLookup/);
  assert.match(pollPage, /poll-page-suspense-fallback/);
  assert.doesNotMatch(
    pollPage,
    /linear-gradient\(165deg, #0b1120/,
  );
});

test("pas de migration Prisma dans le lot", () => {
  assert.doesNotMatch(customization, /prisma\/migrations/);
});

if (failed > 0) {
  console.error(`\n${failed} test(s) failed`);
  process.exit(1);
}
console.log("\nAll Lot 6 finitions checks passed.");
