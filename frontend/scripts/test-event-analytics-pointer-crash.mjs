/**
 * Non-régression — crash prod analytics après PR #157.
 *
 * Cause exacte : dans OverviewTab, style objet avec `cursor: pointer`
 * (identifiant JS non déclaré) → Uncaught ReferenceError: pointer is not defined
 * dès le rendu de l’onglet Vue d’ensemble (défaut).
 *
 * Exécution : node frontend/scripts/test-event-analytics-pointer-crash.mjs
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import React from "react";
import { renderToString } from "react-dom/server";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");
const src = readFileSync(
  join(root, "app/admin/event/[eventId]/analytics/page.jsx"),
  "utf8",
);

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

test("repro runtime : cursor: pointer (bare) lève ReferenceError", () => {
  function BrokenButton() {
    // Même forme que le bug #157 (identifiant non déclaré).
    // eslint-disable-next-line no-undef
    return React.createElement("button", { style: { cursor: pointer } }, "x");
  }
  assert.throws(
    () => renderToString(React.createElement(BrokenButton)),
    (err) =>
      err instanceof ReferenceError &&
      String(err.message).includes("pointer is not defined"),
  );
});

test("fix runtime : cursor: \"pointer\" se rend", () => {
  function FixedButton() {
    return React.createElement(
      "button",
      { style: { cursor: "pointer" } },
      "Voir tous les résultats",
    );
  }
  const html = renderToString(React.createElement(FixedButton));
  assert.match(html, /Voir tous les résultats/);
  assert.match(html, /cursor:\s*pointer/);
});

test("page analytics : pas de cursor bare dans style={{ }}", () => {
  assert.doesNotMatch(
    src,
    /style=\{\{[\s\S]*?\bcursor:\s*pointer\s*[,}]/,
    "cursor doit être quoté dans les objets style React",
  );
});

test("page analytics : bouton aperçu correctement quoté", () => {
  const idx = src.indexOf("Voir tous les résultats");
  assert.ok(idx > 0, "libellé bouton aperçu présent");
  const before = src.slice(Math.max(0, idx - 450), idx);
  assert.match(before, /cursor:\s*"pointer"/);
  assert.doesNotMatch(before, /cursor:\s*pointer\s*,/);
});

test("UI Lot 1 préservée (4 onglets)", () => {
  assert.match(src, /Vue d'ensemble/);
  assert.match(src, /Participation/);
  assert.match(src, /Résultats/);
  assert.match(src, /Analyse/);
  assert.match(src, /CountHistoryChart/);
  assert.match(src, /ResultBarsChart/);
});

if (failed > 0) {
  console.error(`\n${failed} test(s) failed`);
  process.exit(1);
}
console.log("\nAll event-analytics-pointer-crash tests passed.");
