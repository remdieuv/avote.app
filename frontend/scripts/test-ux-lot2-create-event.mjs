/**
 * Lot 2 UX — création d’événement (libellés, dates FR, checklist).
 * Exécution : node frontend/scripts/test-ux-lot2-create-event.mjs
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  buildCreateEventPrepChecklist,
  createBlankQuestion,
} from "../lib/createEventForm.js";
import {
  EVENT_PAGE_LABEL,
  EVENT_PAGE_NAV_EMOJI,
  EVENT_PAGE_VIEW_CTA,
} from "../lib/eventPageLabels.js";
import {
  formatDatetimeLocalFr,
  frDateTimeToDatetimeLocal,
  parseFrDateParts,
  parseFrTimeParts,
  splitDatetimeLocalFr,
} from "../lib/frDateTime.js";
import {
  PUBLISH_PUBLIC_WARNING_LINES,
  UNPUBLISH_PRIVATE_WARNING_LINES,
} from "../lib/eventVisibility.js";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");
let failed = 0;

/** @param {string} rel */
function read(rel) {
  return readFileSync(join(root, rel), "utf8");
}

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

test("dates FR : format + parse roundtrip", () => {
  assert.deepEqual(splitDatetimeLocalFr("2026-12-15T19:30"), {
    dateFr: "15/12/2026",
    timeFr: "19:30",
  });
  assert.equal(formatDatetimeLocalFr("2026-12-15T19:30"), "15/12/2026 19:30");
  assert.equal(formatDatetimeLocalFr(""), "");
  assert.ok(parseFrDateParts("15/12/2026"));
  assert.equal(parseFrDateParts("32/12/2026"), null);
  assert.ok(parseFrTimeParts("19:30"));
  assert.equal(parseFrTimeParts("25:00"), null);
  assert.equal(frDateTimeToDatetimeLocal("15/12/2026", "19:30"), "2026-12-15T19:30");
  assert.equal(frDateTimeToDatetimeLocal("", ""), null);
  assert.equal(frDateTimeToDatetimeLocal("15/12/2026", ""), undefined);
  assert.doesNotMatch(formatDatetimeLocalFr("2026-12-15T19:30"), /PM|AM/i);
});

test("checklist non bloquante et progressive", () => {
  const empty = buildCreateEventPrepChecklist({});
  assert.equal(empty.length, 3);
  /** Sans intent passé : normalize → private (brouillon legacy), donc done. */
  assert.equal(empty.filter((i) => i.done).length, 1);
  assert.ok(empty.some((i) => i.id === "after" && i.optional === true && !i.done));
  assert.equal(empty.some((i) => i.id === "questions"), false);

  const q = createBlankQuestion("q-1");
  q.question = "Priorité 2027 ?";
  q.options = ["Innovation", "Croissance"];
  const filled = buildCreateEventPrepChecklist({
    eventTitle: "Soirée test",
    questions: [q],
    visibilityIntent: "private",
  });
  assert.equal(filled.find((i) => i.id === "title")?.done, true);
  assert.equal(filled.find((i) => i.id === "visibility")?.done, true);
  assert.equal(filled.find((i) => i.id === "after")?.done, false);
  assert.match(
    String(filled.find((i) => i.id === "visibility")?.label || ""),
    /privé/i,
  );
  assert.doesNotMatch(
    String(filled.find((i) => i.id === "visibility")?.label || ""),
    /par défaut/i,
  );

  const pub = buildCreateEventPrepChecklist({
    eventTitle: "Pub",
    questions: [q],
    visibilityIntent: "public",
    publicConfirmed: false,
  });
  assert.equal(pub.find((i) => i.id === "visibility")?.done, false);

  const pubOk = buildCreateEventPrepChecklist({
    eventTitle: "Pub",
    questions: [q],
    visibilityIntent: "public",
    publicConfirmed: true,
  });
  assert.equal(pubOk.find((i) => i.id === "visibility")?.done, true);
});

test("libellés Mini-site (plus de Landing UI clé)", () => {
  assert.match(EVENT_PAGE_LABEL, /Mini-site de l’événement|Mini-site de l'événement|Page de l’événement|Page de l'événement/);
  assert.match(EVENT_PAGE_NAV_EMOJI, /Mini-site|Page/);
  assert.match(EVENT_PAGE_VIEW_CTA, /mini-site|page/i);
  assert.doesNotMatch(EVENT_PAGE_LABEL, /Landing/i);

  for (const line of PUBLISH_PUBLIC_WARNING_LINES) {
    assert.doesNotMatch(line, /\bLanding\b/);
  }
  for (const line of UNPUBLISH_PRIVATE_WARNING_LINES) {
    assert.doesNotMatch(line, /\bLanding\b/);
  }

  const createPage = read("app/admin/page.js");
  assert.match(createPage, /buildCreateEventPrepChecklist/);
  assert.match(createPage, /CreateEventPrepChecklist/);
  assert.doesNotMatch(createPage, /create-event-questions/);
  assert.match(createPage, /Gestion des questions/);
  assert.match(createPage, /EVENT_PAGE_ROLE_HINT/);

  const fields = read("components/admin/EventStructuredInfoFields.jsx");
  assert.match(fields, /FrDatetimeLocalField/);
  assert.match(fields, /EVENT_PAGE_STRUCTURED_HINT/);
  assert.match(fields, /page de l’événement|page de l'événement/i);
  assert.doesNotMatch(fields, /textes libres de la Landing/);

  const card = read("components/admin/EventDashboardCard.jsx");
  const shared = read("components/admin/OrganizedEventShared.jsx");
  assert.match(shared, /EVENT_PAGE_VIEW_CTA|EVENT_PAGE_NAV_SHORT_EMOJI/);
  assert.doesNotMatch(card, />Voir la landing</);
  assert.doesNotMatch(shared, />Voir la landing</);
  assert.doesNotMatch(card, />✨ Landing</);

  // Routes/API inchangées
  assert.match(shared, /\/admin\/events\/\$\{event\.id\}\/landing/);
  assert.match(createPage, /landingAdminHref\(eventId, "questions"\)/);
});

test("FrDatetimeLocalField + checklist composants présents", () => {
  const frField = read("components/admin/FrDatetimeLocalField.jsx");
  assert.match(frField, /type=["']date["']/);
  assert.match(frField, /type=["']time["']/);
  assert.match(frField, /step=\{60\}/);
  assert.match(frField, /lang=["']fr-FR["']/);
  assert.match(frField, /splitDatetimeLocalFr/);
  assert.match(frField, /showIncomplete/);
  assert.match(frField, /onBlur=\{handleBlur\}/);
  const checklist = read("components/admin/CreateEventPrepChecklist.jsx");
  assert.match(checklist, /create-event-prep-checklist/);
  assert.match(checklist, /Rien\s+n[’']est bloqué/);
});

if (failed > 0) {
  console.error(`\n${failed} test(s) failed`);
  process.exit(1);
}
console.log("\nAll test-ux-lot2-create-event tests passed.");
