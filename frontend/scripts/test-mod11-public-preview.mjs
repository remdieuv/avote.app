/**
 * MOD.1.1 — aperçu des résultats publics du nuage en régie.
 * Exécution : node frontend/scripts/test-mod11-public-preview.mjs
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { organizerPublicWordCloudTerms } from "../lib/contributionModeration.js";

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

test("aperçu public : uniquement les termes approuvés", () => {
  const pendingOnly = organizerPublicWordCloudTerms(
    { terms: [], approvedTermCount: 0 },
    {
      approvedTermCount: 0,
      publicTerms: [],
      terms: [
        {
          term: "interactivité",
          displayText: "Interactivité",
          count: 1,
          status: "PENDING",
        },
      ],
      termPage: [
        {
          term: "interactivité",
          displayText: "Interactivité",
          count: 1,
          status: "PENDING",
        },
      ],
    },
  );
  assert.deepEqual(pendingOnly, []);

  const afterApprove = organizerPublicWordCloudTerms(
    { terms: [], approvedTermCount: 0 },
    {
      approvedTermCount: 1,
      publicTerms: [
        {
          term: "interactivité",
          displayText: "Interactivité",
          count: 1,
          status: "APPROVED",
        },
      ],
      terms: [
        {
          term: "interactivité",
          displayText: "Interactivité",
          count: 1,
          status: "APPROVED",
        },
      ],
    },
  );
  assert.equal(afterApprove.length, 1);
  assert.equal(afterApprove[0].displayText, "Interactivité");

  const afterHide = organizerPublicWordCloudTerms(
    {
      terms: [
        {
          term: "interactivité",
          displayText: "Interactivité",
          count: 1,
          status: "APPROVED",
        },
      ],
    },
    {
      approvedTermCount: 0,
      publicTerms: [],
      terms: [
        {
          term: "interactivité",
          displayText: "Interactivité",
          count: 1,
          status: "HIDDEN",
        },
      ],
    },
  );
  assert.deepEqual(afterHide, []);

  const mixedPage = organizerPublicWordCloudTerms(null, {
    publicTerms: [
      { term: "ok", displayText: "OK", status: "APPROVED", count: 2 },
      { term: "no", displayText: "Non", status: "PENDING", count: 3 },
    ],
  });
  assert.equal(mixedPage.length, 1);
  assert.equal(mixedPage[0].term, "ok");
});

test("ouverture : l’aperçu reprend les termes déjà approuvés du GET événement", () => {
  const opened = organizerPublicWordCloudTerms(
    {
      terms: [
        {
          term: "interactivité",
          displayText: "Interactivité",
          count: 1,
          status: "APPROVED",
        },
      ],
    },
    null,
  );
  assert.equal(opened.length, 1);
});

test("la page de modération ne sert pas d’aperçu public", () => {
  const leaked = organizerPublicWordCloudTerms(
    { terms: [] },
    {
      terms: [
        {
          term: "interactivité",
          displayText: "Interactivité",
          status: "PENDING",
          count: 1,
        },
      ],
    },
  );
  assert.deepEqual(leaked, []);
});

test("sources : aperçu branché sur publicTerms, texte libre privé inchangé", () => {
  const panel = readFileSync(join(root, "components/results/LotBResults.jsx"), "utf8");
  assert.match(panel, /organizerPublicWordCloudTerms/);
  assert.match(panel, /publicPreviewTerms/);
  assert.match(panel, /Résultats publics/);
  assert.match(panel, /Collecte privée/);
  const start = panel.indexOf("export function OpenContributionRegiePanel");
  const wordCloudBlock = panel.slice(start, panel.indexOf("return (", start + 800));
  void wordCloudBlock;
  assert.equal(
    panel.includes("<WordCloudResultsBlock results={results} />"),
    false,
  );

  const server = readFileSync(join(root, "../backend/server.js"), "utf8");
  assert.match(server, /publicTerms: Array.isArray\(aggregates.wordCloudResults\?\.terms\)/);

  const live = readFileSync(join(root, "app/admin/event/[eventId]/page.jsx"), "utf8");
  assert.match(live, /data.publicTerms/);
  assert.match(live, /fetchEvent\(\{ silent: true \}\)/);
});

if (failed) {
  console.error(`\n${failed} test(s) en échec`);
  process.exit(1);
}
console.log("\nMOD.1.1 — tests ciblés OK");
