/**
 * JUR.4.3 — purge sessions/jetons, registre, version CGU.
 * Pas de DATABASE_URL requis pour les contrôles source / mock.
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

await test("version CGU additive et archives intactes", () => {
  assert.equal(CURRENT_CGU_VERSION, "cgu-2026-12-31-2");
  assert.match(CGU_DOCUMENT_CONTENT, /cgu-2026-12-31-2/);
  assert.match(CGU_DOCUMENT_CONTENT, /articles 32 à 36/);
  assert.match(CGU_DOCUMENT_CONTENT, /sous-traitant ultérieur/);
  assert.match(CGU_DOCUMENT_CONTENT_2026_12_29, /cgu-2026-12-29/);
  assert.match(CGU_DOCUMENT_CONTENT_2026_12_29, /press@avote\.app/);
  assert.match(CGU_DOCUMENT_CONTENT_2026_12_30, /cgu-2026-12-30/);
  assert.match(CGU_DOCUMENT_CONTENT_2026_12_30, /n’est pas encore proposé/);
  assert.match(CGU_DOCUMENT_CONTENT_2026_12_31, /cgu-2026-12-31/);
  assert.doesNotMatch(CGU_DOCUMENT_CONTENT_2026_12_31, /Contenus, échanges et modération/);
  assert.doesNotMatch(CGU_DOCUMENT_CONTENT, /n’est pas encore proposé/);
});

await test("documents internes RGPD présents, sans invention", () => {
  const registre = fs.readFileSync(
    path.join(repo, "docs/rgpd/registre-traitements.md"),
    "utf8",
  );
  const procedure = fs.readFileSync(
    path.join(repo, "docs/rgpd/procedure-demandes-violations.md"),
    "utf8",
  );
  const verifs = fs.readFileSync(
    path.join(repo, "docs/rgpd/verifications-prestataires.md"),
    "utf8",
  );
  assert.match(registre, /Aucun délégué à la protection des données n’est désigné/);
  assert.match(registre, /90 jours/);
  assert.match(registre, /10 ans/);
  assert.match(procedure, /un mois/);
  assert.match(verifs, /à vérifier en console/);
  assert.match(verifs, /SMTP_URL/);
  assert.match(verifs, /RESEND_API_KEY/);
  assert.doesNotMatch(verifs, /Hostinger/);
  assert.match(verifs, /Aucun DPA signé/);
  assert.match(verifs, /Ne nommer aucun prestataire SMTP/);
});

await test("purge : sessions révoquées et jetons expirés ou utilisés", async () => {
  const src = fs.readFileSync(path.join(root, "lib/authRetention.js"), "utf8");
  assert.match(src, /revokedAt: \{ not: null \}/);
  assert.match(src, /expiresAt: \{ lt: at \}/);
  assert.match(src, /usedAt: \{ not: null \}/);
  assert.doesNotMatch(src, /lastActiveAt/);
  const security = fs.readFileSync(path.join(root, "lib/securityActivity.js"), "utf8");
  assert.match(security, /pruneExpiredAuthSecrets/);
  const sessions = fs.readFileSync(path.join(root, "lib/authSession.js"), "utf8");
  assert.match(sessions, /pruneExpiredAuthSecrets/);
  const server = fs.readFileSync(path.join(root, "server.js"), "utf8");
  assert.match(server, /pruneExpiredAuthSecrets\(\{ force: true \}\)/);

  const calls = [];
  const fakePrisma = {
    authSession: {
      deleteMany: async (args) => {
        calls.push(["authSession", args]);
        return { count: 2 };
      },
    },
    passwordResetToken: {
      deleteMany: async (args) => {
        calls.push(["passwordResetToken", args]);
        return { count: 1 };
      },
    },
    emailActionToken: {
      deleteMany: async (args) => {
        calls.push(["emailActionToken", args]);
        return { count: 3 };
      },
    },
  };

  const prismaPath = require.resolve("../lib/prisma");
  const retentionPath = require.resolve("../lib/authRetention");
  require.cache[prismaPath] = {
    id: prismaPath,
    filename: prismaPath,
    loaded: true,
    exports: { prisma: fakePrisma },
  };
  delete require.cache[retentionPath];
  const {
    pruneExpiredAuthSecrets,
    resetAuthRetentionThrottleForTests,
  } = require("../lib/authRetention");
  resetAuthRetentionThrottleForTests();
  const result = await pruneExpiredAuthSecrets({ force: true });
  assert.equal(result.sessions, 2);
  assert.equal(result.passwordResetTokens, 1);
  assert.equal(result.emailActionTokens, 3);
  assert.equal(calls.length, 3);
  assert.deepEqual(calls[0][1], { where: { revokedAt: { not: null } } });
  assert.ok(calls[1][1].where.OR.some((c) => c.usedAt && c.usedAt.not === null));
  assert.ok(calls[2][1].where.OR.some((c) => c.expiresAt && c.expiresAt.lt instanceof Date));
});

if (failed > 0) {
  console.error(`\n${failed} test(s) failed`);
  process.exit(1);
}
console.log("\nJUR.4.3 backend checks passed");
