/**
 * Lot 6 bis — finalisation et corrections (10 points).
 * Exécution : node frontend/scripts/test-lot6-bis-corrections.mjs
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  getLandingFormatSelectOptions,
  resolveLandingFormatKind,
} from "../lib/landingEventPresentation.js";
import {
  expandHistoryPointsToTimeGrid as expandVolume,
  expandProportionsHistoryToTimeGrid as expandProps,
  historyTimeScaleRatio as timeRatio,
} from "../lib/miniSiteHistoryGranularity.js";
import {
  resolveJoinFinishedCardContent,
  shouldAwaitPinnedArchivePoll,
} from "../lib/participantLiveFlow.js";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");
const backendRoot = join(here, "../../backend");

const customization = readFileSync(
  join(root, "app/admin/events/[eventId]/customization/page.jsx"),
  "utf8",
);
const participate = readFileSync(
  join(root, "components/minisite/MiniSiteParticipate.jsx"),
  "utf8",
);
const resultsList = readFileSync(
  join(root, "components/minisite/MiniSiteResultsList.jsx"),
  "utf8",
);
const charts = readFileSync(
  join(root, "components/minisite/MiniSiteResultsCharts.jsx"),
  "utf8",
);
const journal = readFileSync(
  join(root, "components/minisite/MiniSiteJournal.jsx"),
  "utf8",
);
const newsDetail = readFileSync(
  join(root, "components/minisite/MiniSiteNewsDetail.jsx"),
  "utf8",
);
const joinHub = readFileSync(
  join(root, "components/JoinLiveHub.jsx"),
  "utf8",
);
const pollExp = readFileSync(
  join(root, "components/PollExperience.jsx"),
  "utf8",
);
const ssWorkspace = readFileSync(
  join(root, "components/admin/SelfServiceRegieWorkspace.jsx"),
  "utf8",
);
const regiePage = readFileSync(
  join(root, "app/admin/event/[eventId]/page.jsx"),
  "utf8",
);
const evenement = readFileSync(
  join(root, "components/event/LandingEvenementPresentation.jsx"),
  "utf8",
);
const consultationModeLib = readFileSync(
  join(backendRoot, "lib/consultationMode.js"),
  "utf8",
);
const serverSrc = readFileSync(join(backendRoot, "server.js"), "utf8");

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

test("01 — Format : select admin + icônes adaptées + rétrocompat", () => {
  assert.match(customization, /landing-format-select/);
  assert.match(customization, /getLandingFormatSelectOptions/);
  assert.doesNotMatch(customization, /Informations complémentaires \(facultatif\)/);
  assert.match(evenement, /FormatMetaIcon|IconFormatPresentiel|IconFormatDistanciel/);
  assert.equal(resolveLandingFormatKind("Présentiel"), "presentiel");
  assert.equal(resolveLandingFormatKind("Distanciel"), "distanciel");
  assert.equal(resolveLandingFormatKind("Hybride"), "hybride");
  assert.equal(resolveLandingFormatKind(""), "empty");
  assert.equal(resolveLandingFormatKind("Entrée libre"), "legacy");
  const opts = getLandingFormatSelectOptions("Entrée libre");
  assert.ok(opts.some((o) => o.value === "Entrée libre"));
  assert.ok(opts.some((o) => o.value === "Présentiel"));
  assert.ok(opts.some((o) => o.value === ""));
});

test("02 — Participer : intro sans maxWidth 36rem", () => {
  assert.doesNotMatch(participate, /maxWidth:\s*"36rem"/);
  assert.match(participate, /maxWidth:\s*"100%"/);
});

test("03 — Participer : résultats → /e/.../resultats/{id}", () => {
  assert.match(
    participate,
    /\/e\/\$\{encodeURIComponent\(slug\)\}\/resultats\/\$\{encodeURIComponent\(id\)\}/,
  );
  // Salle publique inchangée dans JoinLiveHub
  assert.match(joinHub, /\/p\/\$\{encodeURIComponent\(slug\)\}\?poll=/);
});

test("04 — FINISHED prioritaire sur pause (join + régie + poll)", () => {
  assert.match(joinHub, /!selfServiceHub \|\| isFinishedUx/);
  assert.match(joinHub, /selfServiceHub &&\s*\n?\s*!roomIsFull &&\s*\n?\s*!isFinishedUx/);
  assert.match(regiePage, /Événement terminé/);
  assert.match(ssWorkspace, /Événement terminé/);
  assert.match(pollExp, /!archiveLookup/);
  assert.match(pollExp, /eventIsFinishedEarly/);
  assert.match(consultationModeLib, /FINISHED/);
  assert.match(serverSrc, /app\.post\("\/events\/:eventId\/finish"/);
  const finished = resolveJoinFinishedCardContent({ hasParticipated: true });
  assert.match(finished.title, /Merci/);
});

test("05 — Libre-service : bouton Terminer + modal existante", () => {
  assert.match(ssWorkspace, /self-service-finish-event/);
  assert.match(ssWorkspace, /onRequestFinish/);
  assert.match(ssWorkspace, /Terminer l’événement/);
  assert.match(regiePage, /onRequestFinish=\{\(\) => setFinishModalOpen\(true\)\}/);
  assert.match(regiePage, /RegieFinishEventModal/);
});

test("06 — Résultats liste : titres sans max-width 40rem", () => {
  assert.doesNotMatch(resultsList, /max-width:\s*40rem/);
  assert.match(resultsList, /max-width:\s*none/);
});

test("07 — Graphiques mobile : échelle de police réelle", () => {
  assert.match(charts, /tickFontPx|tickXFontPx/);
  assert.match(charts, /chartWidthPx/);
  assert.match(charts, /narrow \? 420 : 720/);
});

test("08 — Échelle temporelle proportionnelle + trous", () => {
  assert.match(charts, /historyTimeScaleRatio|expandHistoryPointsToTimeGrid/);
  const sparse = [
    {
      bucketStart: "2026-03-07T16:44:00.000Z",
      periodRespondents: 2,
      periodAnswers: 2,
      cumulativeRespondents: 2,
      cumulativeAnswers: 2,
    },
    {
      bucketStart: "2026-03-07T16:45:00.000Z",
      periodRespondents: 1,
      periodAnswers: 1,
      cumulativeRespondents: 3,
      cumulativeAnswers: 3,
    },
    {
      bucketStart: "2026-03-07T16:48:00.000Z",
      periodRespondents: 4,
      periodAnswers: 4,
      cumulativeRespondents: 7,
      cumulativeAnswers: 7,
    },
    {
      bucketStart: "2026-03-07T16:49:00.000Z",
      periodRespondents: 1,
      periodAnswers: 1,
      cumulativeRespondents: 8,
      cumulativeAnswers: 8,
    },
  ];
  const period = expandVolume(sparse, "1m", {
    mode: "period",
    valueKeys: [
      "periodRespondents",
      "periodAnswers",
      "cumulativeRespondents",
      "cumulativeAnswers",
    ],
  });
  assert.equal(period.length, 6);
  const gap = period.find((p) => p.bucketStart.startsWith("2026-03-07T16:46"));
  assert.ok(gap);
  assert.equal(gap.periodRespondents, 0);
  assert.equal(gap.periodAnswers, 0);

  const cum = expandVolume(sparse, "1m", {
    mode: "cumulative",
    valueKeys: [
      "periodRespondents",
      "periodAnswers",
      "cumulativeRespondents",
      "cumulativeAnswers",
    ],
  });
  const gapCum = cum.find((p) => p.bucketStart.startsWith("2026-03-07T16:46"));
  assert.equal(gapCum.cumulativeRespondents, 3);
  assert.equal(gapCum.cumulativeAnswers, 3);

  const buckets = sparse.map((p) => p.bucketStart);
  const r01 = timeRatio(buckets, 1);
  const r12 = timeRatio(buckets, 2);
  // 16:44→16:45 = 1 min ; 16:44→16:48 = 4 min → ratio index2 ≈ 4/5
  assert.ok(Math.abs(r01 - 1 / 5) < 0.001);
  assert.ok(Math.abs(r12 - 4 / 5) < 0.001);

  const props = expandProps(
    [
      {
        bucketStart: "2026-03-07T16:44:00.000Z",
        options: [{ optionId: "a", cumulativePercent: 50 }],
      },
      {
        bucketStart: "2026-03-07T16:46:00.000Z",
        options: [{ optionId: "a", cumulativePercent: 70 }],
      },
    ],
    "1m",
  );
  assert.equal(props.length, 3);
  assert.equal(props[1].options[0].cumulativePercent, 50);
});

test("09 — Journal : cover restauré (pas contain)", () => {
  assert.match(journal, /objectFit:\s*"cover"/);
  assert.match(newsDetail, /objectFit:\s*"cover"/);
  assert.doesNotMatch(journal, /objectFit:\s*"contain"/);
  assert.doesNotMatch(newsDetail, /objectFit:\s*"contain"/);
});

test("10 — Flash archive : chargement neutre + pas de pause + pas d’offline socket", () => {
  assert.match(pollExp, /poll-archive-neutral-loading/);
  assert.match(pollExp, /archiveLookup && showPollLoading/);
  assert.match(pollExp, /shouldShowPollOfflineBanner/);
  assert.match(
    pollExp,
    /shouldPollOpenOwnSocket\(\{\s*embedded,\s*archiveLookup\s*\}\)/,
  );
  assert.equal(
    shouldAwaitPinnedArchivePoll({
      archiveLookup: true,
      hasPoll: false,
    }),
    true,
  );
});

test("aucune migration Prisma dans ce lot", () => {
  assert.doesNotMatch(customization, /prisma\/migrations/);
  assert.doesNotMatch(ssWorkspace, /prisma\/migrations/);
});

if (failed > 0) {
  console.error(`\n${failed} test(s) failed`);
  process.exit(1);
}
console.log("\nAll Lot 6 bis correction checks passed.");
