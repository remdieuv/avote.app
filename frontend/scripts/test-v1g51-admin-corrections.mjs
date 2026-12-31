/**
 * V1G.5.1 — colonne persistante et brouillon avant profil organisateur.
 * node scripts/test-v1g51-admin-corrections.mjs
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  CREATE_EVENT_DRAFT_KEY,
  createBlankQuestion,
  loadCreateEventDraft,
  saveCreateEventDraft,
} from "../lib/createEventForm.js";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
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

function memoryStore(initial = {}) {
  const data = { ...initial };
  return {
    getItem(key) {
      return Object.prototype.hasOwnProperty.call(data, key) ? data[key] : null;
    },
    setItem(key, value) {
      data[key] = String(value);
    },
    removeItem(key) {
      delete data[key];
    },
  };
}

test("sauvegarde du brouillon : succès et échec", () => {
  const draft = {
    eventTitle: "Soirée",
    eventDescription: "",
    visibilityIntent: "private",
    questions: [
      {
        ...createBlankQuestion("q-1"),
        question: "Question ?",
        options: ["Oui", "Non"],
      },
    ],
  };
  const store = memoryStore();
  assert.equal(saveCreateEventDraft(store, draft), true);
  assert.equal(loadCreateEventDraft(store)?.eventTitle, "Soirée");

  const failing = {
    getItem() {
      return null;
    },
    setItem() {
      throw new Error("quota");
    },
  };
  assert.equal(saveCreateEventDraft(failing, draft), false);
  assert.equal(saveCreateEventDraft(null, draft), false);
  assert.equal(store.getItem(CREATE_EVENT_DRAFT_KEY) != null, true);
});

test("création : colonne étirée, sticky et bouton hors défilement", () => {
  const src = readFileSync(join(root, "app/admin/page.js"), "utf8");
  assert.match(src, /align-items: start/);
  assert.match(src, /align-self: stretch/);
  assert.match(src, /position: sticky/);
  assert.match(src, /className="admin-side-scroll"/);
  assert.match(src, /\.admin-side-scroll \{[\s\S]*overflow: auto/);
  assert.match(src, /max-height: calc\(100vh - 6rem\)/);
  const scrollOpen = src.indexOf('className="admin-side-scroll"');
  const checklist = src.indexOf("<CreateEventPrepChecklist");
  const nextStep = src.indexOf("Prochaine étape");
  const created = src.indexOf("Ce qui sera créé");
  const scrollClose = src.indexOf("</div>", created);
  const desktopCta = src.indexOf('className="admin-create-cta desktop"');
  assert.ok(scrollOpen > 0 && checklist > scrollOpen && nextStep > checklist);
  assert.ok(created > nextStep && scrollClose > created && desktopCta > scrollClose);
  assert.equal(src.indexOf("<EventLivePreview"), -1);
  assert.match(src, /Brouillon récupéré automatiquement/);
  assert.match(src, /Continuer/);
  assert.match(src, /Repartir de zéro/);
});

test("profil organisateur : sauvegarde avant navigation, alerte si échec", () => {
  const page = readFileSync(join(root, "app/admin/page.js"), "utf8");
  const fields = readFileSync(
    join(root, "components/admin/EventOrganizerTemplateFields.jsx"),
    "utf8",
  );
  assert.match(fields, /onCreateProfileClick/);
  assert.match(fields, /href="\/admin\/account\/profiles"/);
  assert.match(page, /handleCreateOrganizerProfileClick/);
  assert.match(page, /persistCreateEventDraftNow/);
  assert.match(page, /allowSavedProfileNavigationRef/);
  assert.match(page, /window\.location\.assign\("\/admin\/account\/profiles"\)/);
  assert.match(page, /beforeunload/);
  assert.match(
    page,
    /if \(allowSavedProfileNavigationRef\.current\) return;/,
  );
  assert.match(page, /if \(!saved\)/);
  assert.match(page, /loadCreateEventDraft/);
});

if (failed > 0) {
  console.error(`\n${failed} test(s) failed`);
  process.exit(1);
}
console.log("\nAll V1G.5.1 tests passed.");
