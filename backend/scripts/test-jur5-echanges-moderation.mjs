/**
 * JUR.5 — CGU additive, signalement, décisions, leviers admin.
 * Contrôles source + unitaires mémoire. Pas de production.
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const root = path.dirname(require.resolve("../package.json"));
const repo = path.dirname(root);

const {
  CURRENT_CGU_VERSION,
  CGU_DOCUMENT_CONTENT,
  CGU_DOCUMENT_CONTENT_2026_12_29,
  CGU_DOCUMENT_CONTENT_2026_12_30,
  CGU_DOCUMENT_CONTENT_2026_12_31,
} = require("../lib/cguAcceptance");
const comments = require("../lib/eventComments");
const admin = require("../lib/eventCommentsAdmin");
const contentMod = require("../lib/adminContentModeration");

let failed = 0;
async function test(name, fn) {
  try {
    await fn();
    console.log(`ok — ${name}`);
  } catch (e) {
    failed += 1;
    console.error(`FAIL — ${name}`, e);
  }
}

await test("CGU additive et archives intactes", () => {
  assert.equal(CURRENT_CGU_VERSION, "cgu-2026-12-31-2");
  assert.match(CGU_DOCUMENT_CONTENT, /cgu-2026-12-31-2/);
  assert.match(CGU_DOCUMENT_CONTENT, /Contenus, échanges et modération/);
  assert.match(CGU_DOCUMENT_CONTENT, /signaler-contenu-illicite/);
  assert.match(CGU_DOCUMENT_CONTENT, /examen humain/);
  assert.match(CGU_DOCUMENT_CONTENT_2026_12_29, /cgu-2026-12-29/);
  assert.match(CGU_DOCUMENT_CONTENT_2026_12_30, /cgu-2026-12-30/);
  assert.match(CGU_DOCUMENT_CONTENT_2026_12_31, /Version : cgu-2026-12-31/);
  assert.doesNotMatch(CGU_DOCUMENT_CONTENT_2026_12_31, /Contenus, échanges et modération/);
  assert.doesNotMatch(CGU_DOCUMENT_CONTENT, /JUR\./);
});

await test("règles de contribution publiées, ancienne version encore acceptée", () => {
  assert.equal(comments.CURRENT_CONTRIBUTION_RULES_VERSION, "cgu-2026-12-31-2");
  assert.equal(comments.CONTRIBUTION_RULES_LEGALLY_EFFECTIVE, true);
  assert.equal(
    comments.assertContributionRulesAccepted({
      contributionRulesAcceptedVersion: "ee1-v1-draft",
    }).ok,
    true,
  );
  assert.equal(
    comments.assertContributionRulesAccepted({
      contributionRulesAcceptedVersion: "cgu-2026-12-31-2",
    }).ok,
    true,
  );
});

await test("décisions sans formules de validation juridique", () => {
  const adminSrc = fs.readFileSync(path.join(root, "lib/eventCommentsAdmin.js"), "utf8");
  assert.doesNotMatch(adminSrc, /validation juridique/);
  assert.doesNotMatch(adminSrc, /Fondement à confirmer/);
  assert.doesNotMatch(adminSrc, /fondement juridique définitif non affirmé/);
  assert.match(adminSrc, /contact@avote\.app/);
  assert.match(adminSrc, /recours juridictionnels/);
});

await test("signalement : nom et e-mail requis hors exception mineurs", async () => {
  const prisma = {
    eventComment: { findUnique: async () => null },
    eventIllicitContentReport: {
      findFirst: async () => null,
      count: async () => 0,
      create: async ({ data }) => ({ id: "r1", ...data }),
    },
    eventCommentModerationLog: { create: async () => ({}) },
    moderationCommunicationLog: { create: async ({ data }) => ({ id: "c1", ...data }) },
  };
  const missing = await admin.submitIllicitContentReport(prisma, {
    contentLocator: "https://example.test/contenu",
    explanation: "Contenu potentiellement illicite détaillé ici.",
    declareGoodFaith: true,
  });
  assert.equal(missing.ok, false);
  assert.equal(missing.code, "CONTACT_NAME_REQUIRED");

  const exception = await admin.submitIllicitContentReport(prisma, {
    contentLocator: "https://example.test/contenu",
    explanation: "Contenu potentiellement illicite détaillé ici.",
    declareGoodFaith: true,
    minorAbuseException: true,
  });
  assert.equal(exception.ok, true);

  const complete = await admin.submitIllicitContentReport(prisma, {
    contentLocator: "https://example.test/autre",
    explanation: "Contenu potentiellement illicite détaillé ici.",
    declareGoodFaith: true,
    contactName: "Alice Martin",
    contactEmail: "alice@example.com",
  });
  assert.equal(complete.ok, true);
});

await test("leviers admin de dépublication et masquage présents", () => {
  const routes = fs.readFileSync(path.join(root, "lib/eventCommentsRoutes.js"), "utf8");
  const directory = fs.readFileSync(path.join(root, "lib/adminDirectory.js"), "utf8");
  assert.match(routes, /\/internal\/moderation\/events\/:eventId\/unpublish/);
  assert.match(routes, /\/internal\/moderation\/articles\/:articleId\/hide/);
  assert.match(routes, /\/internal\/moderation\/messages\/:messageId\/hide/);
  assert.match(routes, /\/internal\/moderation\/photos\/:photoId\/hide/);
  assert.match(routes, /\/internal\/moderation\/contributions\/:contributionId\/hide/);
  assert.equal(typeof contentMod.unpublishEvent, "function");
  assert.equal(typeof contentMod.hidePhoto, "function");
  assert.doesNotMatch(directory, /ACTIVE_EVENT/);
  assert.match(directory, /unpublishEventsForUser/);
});

await test("note interne autorités présente, non publiée comme page", () => {
  const note = fs.readFileSync(
    path.join(repo, "docs/moderation/procedure-autorites.md"),
    "utf8",
  );
  assert.match(note, /Document interne/);
  assert.match(note, /Rémi DUVAL/);
  assert.match(note, /article 18/);
  assert.match(note, /contact@avote\.app/);
  assert.doesNotMatch(note, /micro\/petite entreprise comme vérifié/);
});

if (failed) {
  console.error(`\n${failed} test(s) échoué(s)`);
  process.exit(1);
}
console.log("\nJUR.5 backend — tous les tests OK");
