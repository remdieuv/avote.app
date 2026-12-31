/**
 * Lot 1 Contacts — UI commune, terminologie, CSV Formulaire, API helpers.
 * Exécution : npm run test:contacts-lot1
 */
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, "..");

const {
  CONTACTS_PAGE_SIZES,
  CONTACTS_DEFAULT_PAGE_SIZE,
  contactSourceLabel,
  normalizeLeadsListResponse,
  leadsRowsFromResponse,
} = await import(pathToFileURL(join(root, "lib/forms/contactsList.js")).href);

const { buildLeadsCsv, leadSourceFromPollType } = await import(
  pathToFileURL(join(root, "lib/forms/leadsCrm.js")).href
);

function test(name, fn) {
  try {
    fn();
    console.log(`ok — ${name}`);
  } catch (e) {
    console.error(`FAIL — ${name}`);
    throw e;
  }
}

function read(rel) {
  return readFileSync(join(root, rel), "utf8");
}

test("helpers — page sizes + source labels", () => {
  assert.equal(CONTACTS_DEFAULT_PAGE_SIZE, 50);
  assert.deepEqual([...CONTACTS_PAGE_SIZES], [25, 50, 100]);
  assert.equal(contactSourceLabel("LEAD"), "Formulaire");
  assert.equal(contactSourceLabel("CONTEST_ENTRY"), "Concours");
  assert.equal(leadSourceFromPollType("CONTEST_ENTRY"), "contest");
});

test("normalizeLeadsListResponse — objet Lot 1 + rétrocompat tableau", () => {
  const fromArr = normalizeLeadsListResponse([{ id: "a" }, { id: "b" }]);
  assert.equal(fromArr.leads.length, 2);
  assert.equal(fromArr.total, 2);

  const fromObj = normalizeLeadsListResponse({
    leads: [{ id: "1" }],
    total: 42,
    page: 2,
    limit: 25,
    pageCount: 2,
    kpis: { collected: 42 },
    exportAllowed: false,
    isTestMode: true,
    excludedTestCount: 3,
    events: [{ id: "e", title: "T" }],
    questions: [{ id: "q", label: "Q" }],
    eventTitle: "Soirée",
  });
  assert.equal(fromObj.total, 42);
  assert.equal(fromObj.page, 2);
  assert.equal(fromObj.exportAllowed, false);
  assert.equal(fromObj.isTestMode, true);
  assert.equal(fromObj.excludedTestCount, 3);
  assert.equal(fromObj.eventTitle, "Soirée");
  assert.equal(leadsRowsFromResponse(fromObj).length, 1);
});

test("CSV — source Formulaire / Concours (plus Lead)", () => {
  const csv = buildLeadsCsv(
    [
      {
        createdAt: "2026-01-01T10:00:00.000Z",
        pollType: "LEAD",
        pollQuestion: "Q1",
        firstName: "Ada",
        lastName: "L",
        phone: "06",
        email: "a@b.c",
        eventTitle: "Ev",
      },
      {
        createdAt: "2026-01-01T11:00:00.000Z",
        pollType: "CONTEST_ENTRY",
        pollQuestion: "Q2",
        firstName: "Bob",
        phone: "07",
      },
    ],
    { includeEventTitle: true, separator: ";", bom: false },
  );
  assert.match(csv, /Formulaire/);
  assert.match(csv, /Concours/);
  assert.doesNotMatch(csv.split("\n")[1] || "", /(^|;)Lead(;|$)/);
});

test("pages — wrappers ContactsWorkspace + routes conservées", () => {
  const globalPage = read("app/admin/leads/page.jsx");
  const eventPage = read("app/admin/event/[eventId]/leads/page.jsx");
  assert.ok(globalPage.includes("ContactsWorkspace"));
  assert.ok(globalPage.includes('scope="global"'));
  assert.ok(eventPage.includes("ContactsWorkspace"));
  assert.ok(eventPage.includes('scope="event"'));
  assert.ok(
    existsSync(join(root, "components/admin/contacts/ContactsWorkspace.jsx")),
  );
});

test("ContactsWorkspace — terminologie + filtres + export", () => {
  const src = read("components/admin/contacts/ContactsWorkspace.jsx");
  assert.match(src, /Mes contacts/);
  assert.match(src, /Contacts de l’événement|Contacts de l'événement/);
  assert.match(src, /Formulaire/);
  assert.match(src, /Concours/);
  assert.match(src, /Consentement marketing/);
  assert.match(src, /excludedTestCount/);
  assert.match(src, /export\.xlsx|downloadExport/);
  assert.match(src, /adminContentMaxWidth|max-width/);
  assert.match(src, /Contact|formatContactName/);
  assert.match(src, /lastName|formatContactName/);
  assert.doesNotMatch(src, />\s*Lead\s*</);
});

test("nav + carte événement — Mes contacts / Contacts", () => {
  assert.match(read("lib/siteNav.js"), /Mes contacts/);
  assert.doesNotMatch(read("lib/siteNav.js"), /Mes leads/);
  const shared = read("components/admin/OrganizedEventShared.jsx");
  assert.match(shared, /ORGANIZED_EVENT_ACTION_LABELS\.contacts/);
  assert.match(shared, /nouveaux contacts/);
});

test("régie — tuile Contacts + Voir les contacts", () => {
  const regie = read("app/admin/event/[eventId]/page.jsx");
  assert.match(regie, /Contacts de l&apos;événement|Contacts de l'événement/);
  assert.match(regie, /regie-universe-tile--contacts/);
  assert.match(regie, /\/leads/);
  assert.match(regie, /Voir les contacts/);
  assert.doesNotMatch(regie, /Voir les leads/);
});

test("fiche LeadAnswersDetail — Fiche contact + Formulaire", () => {
  const src = read("components/admin/LeadAnswersDetail.jsx");
  assert.match(src, /Fiche contact/);
  assert.match(src, /Formulaire/);
  assert.match(src, /lastName/);
});

test("appelants API — body.leads (plus tableau brut seul)", () => {
  const eventsPage = read("app/admin/events/page.js");
  assert.match(eventsPage, /body\?\.leads/);
  const regie = read("app/admin/event/[eventId]/page.jsx");
  assert.match(regie, /body\?\.leads/);
  assert.match(regie, /all=1/);
});

console.log("\nOK — contacts lot1");
