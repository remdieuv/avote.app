/**
 * Lot 4 — Finitions mini-site public (Accueil espacement, Participer terminé,
 * Journal filtres/tri). Diagnostic graphique = fichier dédié backend.
 * Exécution : node frontend/scripts/test-mini-site-public-lot4-finitions.mjs
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");
const require = createRequire(import.meta.url);

const evenement = readFileSync(
  join(root, "components/event/LandingEvenementPresentation.jsx"),
  "utf8",
);
const participate = readFileSync(
  join(root, "components/minisite/MiniSiteParticipate.jsx"),
  "utf8",
);
const journal = readFileSync(
  join(root, "components/minisite/MiniSiteJournal.jsx"),
  "utf8",
);
const gallery = readFileSync(
  join(root, "components/minisite/MiniSiteGallery.jsx"),
  "utf8",
);
const about = readFileSync(
  join(root, "components/minisite/MiniSiteAbout.jsx"),
  "utf8",
);
const charts = readFileSync(
  join(root, "components/minisite/MiniSiteResultsCharts.jsx"),
  "utf8",
);
const resultDetail = readFileSync(
  join(root, "components/minisite/MiniSiteResultDetail.jsx"),
  "utf8",
);

const {
  JOURNAL_CONTENT_FILTERS,
  filterAndSortJournalItems,
  parseJournalContentFilter,
  parseJournalSortOrder,
} = require(join(root, "lib/miniSiteJournalFilters.js"));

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

test("Accueil : espacement Programme → Merci aligné sur les autres blocs (1.1rem)", () => {
  assert.match(evenement, /\.ev-evenement-body\s*\{[^}]*margin:\s*0\s+0\s+1\.1rem/s);
  assert.match(evenement, /\.ev-evenement-story\s*\{[^}]*margin:\s*0\s+0\s+1\.1rem/s);
  assert.match(evenement, /\.ev-evenement-meta\s*\{[^}]*margin:\s*0\s+0\s+1\.1rem/s);
  assert.match(evenement, /landing-evenement-program/);
  assert.match(evenement, /Merci à tous/);
});

test("Participer terminé : texte adapté + CTA résultats conditionnel + retour accueil", () => {
  assert.match(
    participate,
    /La participation est désormais terminée\. Retrouvez les questions proposées lors de cet événement\./,
  );
  assert.match(participate, /Consulter les résultats/);
  assert.match(participate, /resolveVisibleMiniSiteTabs/);
  assert.match(participate, /Retour à l’accueil|Retour à l'accueil/);
  assert.match(participate, /statusKey === "finished"/);
  // Les événements actifs/en attente conservent le texte « à votre rythme ».
  assert.match(participate, /Répondez à votre rythme aux questions proposées\./);
  assert.match(participate, /Questions proposées/);
});

test("Journal : barre filtres + tri chronologique combinables", () => {
  assert.match(journal, /minisite-journal-filters/);
  assert.match(journal, /filterAndSortJournalItems/);
  assert.match(journal, /Du plus récent au plus ancien/);
  assert.match(journal, /Du plus ancien au plus récent/);
  assert.match(journal, /minisite-journal-empty-filter/);
  assert.deepEqual(
    JOURNAL_CONTENT_FILTERS.map((f) => f.label),
    ["Tous", "Articles", "Actualités", "Moments", "Résultats"],
  );
});

test("helpers Journal : filtre + tri sans toucher aux items masqués (entrée déjà filtrée)", () => {
  const sample = [
    { id: "1", type: "news", occurredAt: "2026-12-05T12:00:00.000Z" },
    { id: "2", type: "article", occurredAt: "2026-12-05T10:00:00.000Z" },
    { id: "3", type: "photo", occurredAt: "2026-12-05T11:00:00.000Z" },
    { id: "4", type: "auto_result", occurredAt: "2026-12-05T09:00:00.000Z" },
    { id: "5", type: "auto_question", occurredAt: "2026-12-05T13:00:00.000Z" },
  ];
  assert.equal(parseJournalContentFilter("photo"), "photo");
  assert.equal(parseJournalContentFilter("nope"), "all");
  assert.equal(parseJournalSortOrder("oldest"), "oldest");
  assert.equal(parseJournalSortOrder(""), "newest");

  const articlesNewest = filterAndSortJournalItems(sample, {
    contentFilter: "article",
    sortOrder: "newest",
  });
  assert.deepEqual(
    articlesNewest.map((i) => i.id),
    ["2"],
  );

  const allOldest = filterAndSortJournalItems(sample, {
    contentFilter: "all",
    sortOrder: "oldest",
  });
  assert.deepEqual(
    allOldest.map((i) => i.id),
    ["4", "2", "3", "1", "5"],
  );

  const results = filterAndSortJournalItems(sample, {
    contentFilter: "auto_result",
    sortOrder: "newest",
  });
  assert.deepEqual(
    results.map((i) => i.id),
    ["4"],
  );

  // Filtre Moments n’expose pas auto_question.
  const moments = filterAndSortJournalItems(sample, {
    contentFilter: "photo",
  });
  assert.deepEqual(
    moments.map((i) => i.id),
    ["3"],
  );
});

test("Périmètre : Galerie / À propos / graphique non modifiés dans ce lot", () => {
  // Garde-fous structurels : fichiers hors périmètre d’édition restent stables
  // (pas de hooks filtres journal / CTA Participer Lot 4).
  assert.doesNotMatch(gallery, /minisite-journal-filters|Consulter les résultats/);
  assert.doesNotMatch(about, /minisite-journal-filters|Consulter les résultats/);
  assert.match(resultDetail, /Granularité/);
  assert.match(charts, /VolumeHistoryChart/);
});

if (failed > 0) {
  console.error(`\n${failed} test(s) failed.`);
  process.exit(1);
}
console.log("\nAll test-mini-site-public-lot4-finitions tests passed.");
