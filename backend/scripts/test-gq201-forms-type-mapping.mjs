/**
 * GQ.2.0.1 — restitution formulaires régie + mapping PATCH des types.
 *
 * Distingue :
 * - tests exécutés : mapRegieEventPollJson, pollTypeMapping, guards, soft lock ;
 * - simulation du contrat PATCH (pas un serveur HTTP+DB) ;
 * - vérifications source server.js / page régie.
 *
 * Pas de base réelle : docker/psql/DATABASE_URL de test absents.
 *
 * Exécution : node backend/scripts/test-gq201-forms-type-mapping.mjs
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");

const { mapRegieEventPollJson } = require("../lib/regieEventPollJson.js");
const {
  PRISMA_POLL_TYPES,
  pollLogicalType,
  persistPollLogicalType,
  resolvePatchPollTypeChange,
  typeChangePersistencePatch,
} = require("../lib/pollTypeMapping.js");
const { evaluatePollPatchGuards } = require("../lib/pollPatchGuards.js");
const {
  buildContactDefinition,
  buildContestDefinition,
  evaluateFormDefinitionSoftLock,
  sanitizeClientFormDefinition,
} = require("../lib/forms/formCapture.js");

const serverSrc = readFileSync(join(root, "server.js"), "utf8");
const adminSrc = readFileSync(
  join(root, "../frontend/app/admin/event/[eventId]/page.jsx"),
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

const customForm = {
  version: 1,
  templateKey: "contact",
  title: "Formulaire de contact",
  rules: { requireFirstName: false, requireEmailOrPhone: false },
  fields: [
    {
      id: "fld_firstName",
      type: "short_text",
      label: "Prénom personnalisé",
      required: true,
      order: 0,
      slot: "firstName",
    },
    {
      id: "fld_city",
      type: "short_text",
      label: "Ville",
      required: false,
      order: 1,
      slot: null,
    },
    {
      id: "fld_email",
      type: "email",
      label: "E-mail",
      required: true,
      order: 2,
      slot: "email",
    },
  ],
};

function storedLeadPoll(overrides = {}) {
  return {
    id: "poll_lead",
    title: "Contact",
    question: "Souhaitez-vous être recontacté ?",
    description: "Merci de préciser",
    type: "SINGLE_CHOICE",
    leadEnabled: true,
    leadTriggerOptionId: "o1",
    formDefinition: customForm,
    formTemplateKey: "contact",
    formSchemaVersion: 1,
    contestPrize: null,
    contestWinnerCount: 1,
    quizRevealed: false,
    order: 0,
    status: "DRAFT",
    landingResultHidden: false,
    options: [
      { id: "o1", label: "Oui", order: 0 },
      { id: "o2", label: "Non", order: 1 },
    ],
    _count: { votes: 0, contestWinners: 0, leads: 2 },
    ...overrides,
  };
}

test("exécuté — JSON régie restitue formDefinition personnalisé (ordre, required)", () => {
  const api = mapRegieEventPollJson(storedLeadPoll(), {});
  assert.equal(api.formTemplateKey, "contact");
  assert.equal(api.formSchemaVersion, 1);
  assert.ok(api.formDefinition);
  assert.equal(api.formDefinition.fields.length, 3);
  assert.deepEqual(
    api.formDefinition.fields.map((f) => f.id),
    ["fld_firstName", "fld_city", "fld_email"],
  );
  assert.equal(api.formDefinition.fields[0].label, "Prénom personnalisé");
  assert.equal(api.formDefinition.fields[1].required, false);
  assert.equal(api.formDefinition.fields[2].required, true);
});

test("exécuté — JSON régie ne reconstruit pas un template si formDefinition null", () => {
  const api = mapRegieEventPollJson(
    storedLeadPoll({ formDefinition: null, formTemplateKey: null }),
    {},
  );
  assert.equal(api.formDefinition, null);
  assert.equal(api.formTemplateKey, null);
});

test("exécuté — JSON régie restitue leadsCount sans données personnelles", () => {
  const api = mapRegieEventPollJson(storedLeadPoll(), {});
  assert.equal(api.leadsCount, 2);
  assert.equal(Object.prototype.hasOwnProperty.call(api, "leads"), false);
  assert.equal(Object.prototype.hasOwnProperty.call(api, "email"), false);
});

test("exécuté — templates standards contact / concours restitués tels quels", () => {
  const contact = buildContactDefinition();
  const contest = buildContestDefinition();
  const leadApi = mapRegieEventPollJson(
    storedLeadPoll({
      formDefinition: contact,
      formTemplateKey: contact.templateKey,
    }),
    {},
  );
  const contestApi = mapRegieEventPollJson(
    storedLeadPoll({
      type: "CONTEST_ENTRY",
      leadEnabled: true,
      formDefinition: contest,
      formTemplateKey: contest.templateKey,
    }),
    {},
  );
  assert.equal(leadApi.formTemplateKey, contact.templateKey);
  assert.equal(leadApi.formDefinition.templateKey, contact.templateKey);
  assert.equal(contestApi.formTemplateKey, contest.templateKey);
});

test("exécuté — modification texte/description n’entre pas dans formDefinition JSON", () => {
  const before = mapRegieEventPollJson(storedLeadPoll(), {});
  const after = mapRegieEventPollJson(
    storedLeadPoll({
      question: "Nouveau texte",
      description: "Nouvelle description",
    }),
    {},
  );
  assert.deepEqual(after.formDefinition, before.formDefinition);
  assert.equal(after.formTemplateKey, before.formTemplateKey);
});

test("exécuté — soft lock : enregistrer le même formulaire personnalisé est autorisé", () => {
  const sanitized = sanitizeClientFormDefinition(customForm, "LEAD");
  assert.ok(sanitized);
  assert.equal(sanitized.fields.length, 3);
  const lock = evaluateFormDefinitionSoftLock(customForm, sanitized, {
    usedFieldIds: ["fld_firstName"],
    usedOptionIdsByField: {},
  });
  assert.equal(lock.ok, true);
});

test("exécuté — soft lock : retirer un champ déjà utilisé est refusé", () => {
  const next = {
    ...customForm,
    fields: customForm.fields.filter((f) => f.id !== "fld_firstName"),
  };
  const lock = evaluateFormDefinitionSoftLock(customForm, next, {
    usedFieldIds: ["fld_firstName"],
    usedOptionIdsByField: {},
  });
  assert.equal(lock.ok, false);
});

test("source — GET /events/:id compte les leads et passe le poll complet au mapper", () => {
  assert.match(
    serverSrc,
    /_count:\s*\{\s*select:\s*\{\s*votes:\s*true,\s*contestWinners:\s*true,\s*contestDraws:\s*true,\s*leads:\s*true,?\s*\}/,
  );
  assert.match(
    serverSrc,
    /mapRegieEventPollJson\(\s*\{[\s\S]*?\.\.\.p,[\s\S]*?optionVoteCounts,/,
  );
});

test("source — régie recharge formDefinition depuis le poll GET", () => {
  assert.match(
    adminSrc,
    /if \(src\?\.formDefinition && typeof src\.formDefinition === "object"\)/,
  );
  assert.match(adminSrc, /leadsCount: poll\.leadsCount/);
});

const LOGICAL = [
  "SINGLE_CHOICE",
  "MULTIPLE_CHOICE",
  "QUIZ",
  "LEAD",
  "CONTEST_ENTRY",
];

test("exécuté — mapping persisté des 5 types, jamais LEAD Prisma", () => {
  assert.deepEqual(persistPollLogicalType("LEAD"), {
    prismaType: "SINGLE_CHOICE",
    leadEnabled: true,
  });
  assert.deepEqual(persistPollLogicalType("CONTEST_ENTRY"), {
    prismaType: "CONTEST_ENTRY",
    leadEnabled: true,
  });
  assert.deepEqual(persistPollLogicalType("SINGLE_CHOICE"), {
    prismaType: "SINGLE_CHOICE",
    leadEnabled: false,
  });
  assert.equal(persistPollLogicalType("QUIZ").prismaType, "QUIZ");
  assert.equal(persistPollLogicalType("MULTIPLE_CHOICE").leadEnabled, false);
  for (const t of LOGICAL) {
    const p = persistPollLogicalType(t);
    assert.ok(PRISMA_POLL_TYPES.includes(p.prismaType));
    assert.notEqual(p.prismaType, "LEAD");
  }
});

test("exécuté — pollLogicalType LEAD = SINGLE_CHOICE + leadEnabled", () => {
  assert.equal(
    pollLogicalType({ type: "SINGLE_CHOICE", leadEnabled: true }),
    "LEAD",
  );
  assert.equal(
    pollLogicalType({ type: "SINGLE_CHOICE", leadEnabled: false }),
    "SINGLE_CHOICE",
  );
  assert.equal(
    pollLogicalType({ type: "CONTEST_ENTRY", leadEnabled: true }),
    "CONTEST_ENTRY",
  );
});

test("exécuté — SINGLE_CHOICE → LEAD", () => {
  const r = resolvePatchPollTypeChange({
    poll: { type: "SINGLE_CHOICE", leadEnabled: false },
    bodyHasType: true,
    bodyType: "LEAD",
  });
  assert.equal(r.wantsTypeChange, true);
  assert.equal(r.nextLogicalType, "LEAD");
  assert.equal(r.prismaType, "SINGLE_CHOICE");
  assert.equal(r.leadEnabled, true);
  const patch = typeChangePersistencePatch("LEAD");
  assert.equal(patch.type, "SINGLE_CHOICE");
  assert.equal(patch.leadEnabled, true);
});

test("exécuté — LEAD → SINGLE_CHOICE détecté", () => {
  const r = resolvePatchPollTypeChange({
    poll: { type: "SINGLE_CHOICE", leadEnabled: true },
    bodyHasType: true,
    bodyType: "SINGLE_CHOICE",
  });
  assert.equal(r.currentLogicalType, "LEAD");
  assert.equal(r.wantsTypeChange, true);
  assert.equal(r.prismaType, "SINGLE_CHOICE");
  assert.equal(r.leadEnabled, false);
  const patch = typeChangePersistencePatch("SINGLE_CHOICE");
  assert.equal(patch.formDefinition, null);
  assert.equal(patch.leadEnabled, false);
});

test("exécuté — LEAD → LEAD n’est pas un changement de type", () => {
  const r = resolvePatchPollTypeChange({
    poll: { type: "SINGLE_CHOICE", leadEnabled: true },
    bodyHasType: true,
    bodyType: "LEAD",
  });
  assert.equal(r.wantsTypeChange, false);
  assert.equal(r.nextLogicalType, "LEAD");
});

test("exécuté — transitions vers / depuis CONTEST_ENTRY + leadEnabled", () => {
  const toContest = resolvePatchPollTypeChange({
    poll: { type: "SINGLE_CHOICE", leadEnabled: false },
    bodyHasType: true,
    bodyType: "CONTEST_ENTRY",
  });
  assert.equal(toContest.wantsTypeChange, true);
  assert.equal(toContest.prismaType, "CONTEST_ENTRY");
  assert.equal(toContest.leadEnabled, true);
  const fromContest = resolvePatchPollTypeChange({
    poll: { type: "CONTEST_ENTRY", leadEnabled: true },
    bodyHasType: true,
    bodyType: "QUIZ",
  });
  assert.equal(fromContest.wantsTypeChange, true);
  assert.equal(fromContest.prismaType, "QUIZ");
  assert.equal(fromContest.leadEnabled, false);
  const contestPatch = typeChangePersistencePatch("CONTEST_ENTRY");
  assert.equal(contestPatch.leadEnabled, true);
  assert.equal(
    Object.prototype.hasOwnProperty.call(contestPatch, "contestPrize"),
    false,
  );
});

test("exécuté — PATCH sans champ type : aucun changement", () => {
  const r = resolvePatchPollTypeChange({
    poll: { type: "QUIZ", leadEnabled: false },
    bodyHasType: false,
  });
  assert.equal(r.wantsTypeChange, false);
  assert.equal(r.nextLogicalType, "QUIZ");
});

test("exécuté — type inconnu refusé", () => {
  const r = resolvePatchPollTypeChange({
    poll: { type: "SINGLE_CHOICE", leadEnabled: false },
    bodyHasType: true,
    bodyType: "WORD_CLOUD",
  });
  assert.equal(r.ok, false);
  assert.equal(r.status, 400);
});

test("exécuté — transitions paramétrées 5×5 : persist Prisma toujours valide", () => {
  for (const from of LOGICAL) {
    const poll =
      from === "LEAD"
        ? { type: "SINGLE_CHOICE", leadEnabled: true }
        : from === "CONTEST_ENTRY"
          ? { type: "CONTEST_ENTRY", leadEnabled: true }
          : { type: from, leadEnabled: false };
    for (const to of LOGICAL) {
      const r = resolvePatchPollTypeChange({
        poll,
        bodyHasType: true,
        bodyType: to,
      });
      assert.equal(r.ok, true, `${from}→${to}`);
      assert.equal(r.wantsTypeChange, from !== to, `${from}→${to}`);
      const persist = persistPollLogicalType(r.nextLogicalType);
      assert.ok(PRISMA_POLL_TYPES.includes(persist.prismaType));
    }
  }
});

test("exécuté — guards : type après votes 409 ; lock 403", () => {
  const votes = evaluatePollPatchGuards({
    isLocked: false,
    isLiveConsumed: true,
    voteCount: 1,
    wantsTypeChange: true,
  });
  assert.equal(votes.ok, false);
  assert.equal(votes.status, 409);
  const locked = evaluatePollPatchGuards({
    isLocked: true,
    voteCount: 0,
    wantsTypeChange: true,
  });
  assert.equal(locked.ok, false);
  assert.equal(locked.status, 403);
});

test("exécuté — 0 vote + 0 contact : changement de type autorisé", () => {
  const g = evaluatePollPatchGuards({
    isLocked: false,
    voteCount: 0,
    leadsCount: 0,
    wantsTypeChange: true,
  });
  assert.equal(g.ok, true);
});

test("exécuté — 0 vote + contact : changement de type refusé, formulaire intact", () => {
  const stored = storedLeadPoll({ _count: { votes: 0, contestWinners: 0, leads: 1 } });
  const g = evaluatePollPatchGuards({
    isLocked: false,
    voteCount: stored._count.votes,
    leadsCount: stored._count.leads,
    wantsTypeChange: true,
  });
  assert.equal(g.ok, false);
  assert.equal(g.status, 409);
  assert.match(String(g.error), /contacts ou inscriptions/i);
  const api = mapRegieEventPollJson(stored, {});
  assert.deepEqual(api.formDefinition, customForm);
  assert.equal(api.leadsCount, 1);
});

test("exécuté — contacts : texte/description sans changement de type autorisés", () => {
  const g = evaluatePollPatchGuards({
    isLocked: false,
    voteCount: 0,
    leadsCount: 3,
    wantsTypeChange: false,
  });
  assert.equal(g.ok, true);
});

test("simulation PATCH — détection type logique puis persist (pas HTTP réel)", () => {
  const poll = { type: "SINGLE_CHOICE", leadEnabled: true };
  const body = { type: "LEAD", question: "Texte seul" };
  const r = resolvePatchPollTypeChange({
    poll,
    bodyHasType: true,
    bodyType: body.type,
  });
  assert.equal(r.wantsTypeChange, false);
  const guards = evaluatePollPatchGuards({
    isLocked: false,
    isLiveConsumed: false,
    voteCount: 0,
    wantsTypeChange: r.wantsTypeChange,
  });
  assert.equal(guards.ok, true);
});

test("source — PATCH utilise resolvePatchPollTypeChange et n’écrit plus type=LEAD", () => {
  const patchIdx = serverSrc.indexOf('app.patch("/polls/:pollId"');
  assert.ok(patchIdx > 0);
  const nextRoute = serverSrc.indexOf("\napp.", patchIdx + 10);
  const slice = serverSrc.slice(
    patchIdx,
    nextRoute > patchIdx ? nextRoute : patchIdx + 30000,
  );
  assert.match(slice, /resolvePatchPollTypeChange/);
  assert.match(slice, /typeChangePersistencePatch/);
  assert.doesNotMatch(slice, /data\.type = nextType/);
  assert.doesNotMatch(slice, /data\.leadEnabled = nextType === "LEAD"/);
  assert.match(slice, /evaluatePollPatchGuards/);
  assert.match(slice, /evaluateFormDefinitionSoftLock/);
  assert.match(slice, /leads: true/);
  assert.match(slice, /freshTypeState/);
  const guardsSrc = readFileSync(join(root, "lib/pollPatchGuards.js"), "utf8");
  assert.match(guardsSrc, /contacts ou inscriptions/);
});

if (failed > 0) {
  console.error(`\n${failed} test(s) en échec`);
  process.exit(1);
}
console.log("\nTous les tests GQ.2.0.1 OK");
