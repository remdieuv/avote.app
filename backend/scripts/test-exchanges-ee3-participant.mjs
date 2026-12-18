/**
 * EE.3 — backend : plafond verify 5/h + non-régression socle + exclusions.
 * Exécution : node scripts/test-exchanges-ee3-participant.mjs
 * (pas de require emailActions — évite prisma si node_modules partiel)
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, "..");

const comments = require("../lib/eventComments.js");
const { EMAIL_VERIFY_OBSERVED } = require("../lib/publicIdentity.js");

const emailSrc = fs.readFileSync(path.join(root, "lib/emailActions.js"), "utf8");
const routesSrc = fs.readFileSync(
  path.join(root, "lib/eventCommentsRoutes.js"),
  "utf8",
);
const commentsSrc = fs.readFileSync(
  path.join(root, "lib/eventComments.js"),
  "utf8",
);

let failed = 0;
/** @param {string} name @param {() => void | Promise<void>} fn */
function test(name, fn) {
  try {
    const ret = fn();
    if (ret && typeof ret.then === "function") {
      return ret
        .then(() => console.log(`ok — ${name}`))
        .catch((e) => {
          failed += 1;
          console.error(`FAIL — ${name}`);
          console.error(e);
        });
    }
    console.log(`ok — ${name}`);
  } catch (e) {
    failed += 1;
    console.error(`FAIL — ${name}`);
    console.error(e);
  }
}

test("constantes verify : cooldown 60s + plafond 5/h (source + observabilité)", () => {
  assert.match(emailSrc, /VERIFY_COOLDOWN_MS\s*=\s*60\s*\*\s*1000/);
  assert.match(emailSrc, /VERIFY_MAX_PER_HOUR\s*=\s*5/);
  assert.match(emailSrc, /EMAIL_VERIFY_HOUR_LIMIT/);
  assert.match(emailSrc, /sentLastHour\s*>=\s*VERIFY_MAX_PER_HOUR/);
  assert.equal(EMAIL_VERIFY_OBSERVED.maxPerHourPerAccount, 5);
  assert.deepEqual(EMAIL_VERIFY_OBSERVED.gapsVsBrief, []);
});

test("règles contribution restent provisoires (pas legallyEffective)", () => {
  assert.equal(comments.CURRENT_CONTRIBUTION_RULES_VERSION, "ee1-v1-draft");
  assert.equal(comments.CONTRIBUTION_RULES_LEGALLY_EFFECTIVE, false);
  assert.match(routesSrc, /legallyEffective:\s*CONTRIBUTION_RULES_LEGALLY_EFFECTIVE/);
  assert.match(routesSrc, /provisional:\s*!CONTRIBUTION_RULES_LEGALLY_EFFECTIVE/);
});

test("EE.6 — plus de verrou global ; modes OFF par défaut", () => {
  assert.equal(typeof comments.isExchangesRuntimeEnabled, "undefined");
  assert.doesNotMatch(commentsSrc, /AVOTE_EE1_EXCHANGES_ENABLED/);
  assert.doesNotMatch(routesSrc, /AVOTE_EE1_EXCHANGES_ENABLED/);
  const schema = fs.readFileSync(
    path.join(root, "prisma/schema.prisma"),
    "utf8",
  );
  assert.match(schema, /exchangesGeneralMode\s+EventExchangesMode\s+@default\(OFF\)/);
});

test("EE.6.1 — GET /me/public-identity imbrique identity", () => {
  const serverSrc = fs.readFileSync(path.join(root, "server.js"), "utf8");
  const start = serverSrc.indexOf('app.get("/me/public-identity"');
  assert.ok(start > 0);
  const chunk = serverSrc.slice(start, start + 900);
  assert.match(chunk, /identity:\s*mapPublicIdentityOwnerJson\(user\)/);
  assert.match(chunk, /emailVerified:\s*Boolean\(user\.emailVerifiedAt\)/);
  const patchStart = serverSrc.indexOf('app.patch("/me/public-identity"');
  assert.ok(patchStart > 0);
  const patchChunk = serverSrc.slice(patchStart, patchStart + 900);
  assert.match(patchChunk, /identity:\s*result\.identity/);
});

test("routes participant write présentes", () => {
  assert.match(routesSrc, /\/events\/slug\/:slug\/comments/);
  assert.match(routesSrc, /\/comments\/:commentId\/replies/);
  assert.match(routesSrc, /\/comments\/:commentId\/report/);
  assert.match(routesSrc, /\/me\/contribution-rules\/accept/);
  assert.match(commentsSrc, /honeypot/);
  assert.match(commentsSrc, /AUTHOR_DELETED_PLACEHOLDER/);
});

test("report : e-mail non requis côté moteur (auth seule)", () => {
  const start = commentsSrc.indexOf("async function reportComment");
  assert.ok(start > 0);
  const chunk = commentsSrc.slice(start, start + 1200);
  assert.doesNotMatch(chunk, /assertCanPublishComment|EMAIL_NOT_VERIFIED|PUBLIC_IDENTITY/);
});

test("unicodeLength aligné 500", () => {
  assert.equal(comments.unicodeLength("a😀b"), 3);
  const over = comments.normalizeCommentBody("x".repeat(501));
  assert.equal(over.ok, false);
  assert.equal(over.code, "BODY_TOO_LONG");
});

test("pas de rapprochement Vote / voterSessionId dans moteur commentaires", () => {
  // Mentions documentaires OK ; aucune lecture/écriture runtime.
  assert.doesNotMatch(
    commentsSrc,
    /voterSessionId\s*[=:]|req\..*voterSessionId|voterSessionId\s*,/,
  );
  assert.doesNotMatch(commentsSrc, /claimParticipantSlot\s*\(/);
  assert.ok(comments.EE1_ISOLATION.forbids.includes("voterSessionId"));
});

if (failed > 0) {
  console.error(`\n${failed} test(s) EE.3 backend en échec`);
  process.exit(1);
}
console.log("\nTous les tests EE.3 participant backend OK");
