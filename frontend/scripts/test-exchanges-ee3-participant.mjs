/**
 * EE.3 — intégration participant (structure FE + helpers + exclusions).
 * Exécution : node frontend/scripts/test-exchanges-ee3-participant.mjs
 */
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  EXCHANGES_BODY_MAX,
  exchangesUnicodeLength,
} from "../lib/exchangesUnicode.js";
import {
  buildExchangesReturnPath,
  exchangesDraftKey,
  sanitizeExchangesReturnPath,
  EXCHANGES_DRAFT_TTL_MS,
} from "../lib/exchangesDraft.js";
import { exchangesErrorMessage } from "../lib/exchangesErrors.js";
import { readOwnerPublicIdentity } from "../lib/publicIdentity.js";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");

/** @param {string} rel */
function read(rel) {
  return readFileSync(join(root, rel), "utf8");
}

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

test("fichiers EE.3 présents", () => {
  const paths = [
    "lib/exchangesApi.js",
    "lib/exchangesUnicode.js",
    "lib/exchangesDraft.js",
    "lib/exchangesErrors.js",
    "lib/useExchangesContributor.js",
    "components/minisite/exchanges/ExchangesComposeForm.jsx",
    "components/minisite/exchanges/ExchangesIdentityGate.jsx",
    "components/minisite/exchanges/ExchangesContributionPanel.jsx",
    "components/minisite/exchanges/ExchangesCommentActions.jsx",
  ];
  for (const p of paths) {
    assert.ok(existsSync(join(root, p)), `manquant: ${p}`);
  }
});

test("unicode : accents / emoji / limite 500", () => {
  assert.equal(exchangesUnicodeLength("été"), 3);
  assert.equal(exchangesUnicodeLength("a😀b"), 3);
  assert.equal(EXCHANGES_BODY_MAX, 500);
  assert.ok(exchangesUnicodeLength("é".repeat(500)) === 500);
  assert.ok(exchangesUnicodeLength("é".repeat(501)) === 501);
});

test("brouillon : clé contexte + TTL + sanitization redirect", () => {
  assert.ok(EXCHANGES_DRAFT_TTL_MS > 0);
  assert.equal(
    exchangesDraftKey({
      slug: "demo",
      context: "EVENT",
      parentId: null,
    }),
    "avote:exchanges-draft:v1:demo|EVENT|||root",
  );
  assert.equal(sanitizeExchangesReturnPath("https://evil.com"), null);
  assert.equal(sanitizeExchangesReturnPath("//evil.com"), null);
  assert.equal(sanitizeExchangesReturnPath("/e/demo/echanges"), "/e/demo/echanges");
  assert.equal(
    buildExchangesReturnPath({ slug: "demo", context: "EVENT" }),
    "/e/demo/echanges",
  );
  assert.equal(
    buildExchangesReturnPath({
      slug: "demo",
      context: "ARTICLE",
      returnPath: "/e/demo/journal/msg1",
    }),
    "/e/demo/journal/msg1",
  );
});

test("messages d’erreur : codes mappés, pas de code brut exposé par défaut", () => {
  assert.equal(
    exchangesErrorMessage({ code: "EMAIL_NOT_VERIFIED" }),
    "Vérifiez votre adresse e-mail pour pouvoir participer aux échanges.",
  );
  assert.equal(
    exchangesErrorMessage({ code: "CONTRIBUTION_RULES_REQUIRED" }).includes(
      "règles",
    ),
    true,
  );
  assert.doesNotMatch(
    exchangesErrorMessage({ code: "EVENT_COMMENT_BLOCKED" }),
    /EVENT_COMMENT_BLOCKED/,
  );
});

const api = read("lib/exchangesApi.js");
const compose = read("components/minisite/exchanges/ExchangesComposeForm.jsx");
const gate = read("components/minisite/exchanges/ExchangesIdentityGate.jsx");
const panel = read("components/minisite/exchanges/ExchangesContributionPanel.jsx");
const contributor = read("lib/useExchangesContributor.js");
const actions = read("components/minisite/exchanges/ExchangesCommentActions.jsx");
const discussion = read("components/minisite/exchanges/ExchangesDiscussion.jsx");
const item = read("components/minisite/exchanges/ExchangesCommentItem.jsx");
const latest = read("components/minisite/exchanges/MiniSiteLatestExchanges.jsx");
const caps = read("lib/exchangesCapabilities.js");

test("API write : publish / reply / edit / delete / report / rules / identity", () => {
  assert.match(api, /publishExchangesComment/);
  assert.match(api, /replyExchangesComment/);
  assert.match(api, /editExchangesComment/);
  assert.match(api, /deleteExchangesComment/);
  assert.match(api, /reportExchangesComment/);
  assert.match(api, /contribution-rules\/accept/);
  assert.match(api, /request-verification/);
  assert.match(api, /asOfficial:\s*false/);
  assert.match(api, /website:/);
});

test("formulaire : compteur 500 + honeypot + pas HTML", () => {
  assert.match(compose, /exchanges-char-count/);
  assert.match(compose, /EXCHANGES_BODY_MAX|500/);
  assert.match(compose, /exchanges-honeypot|honeypot/);
  assert.doesNotMatch(compose, /dangerouslySetInnerHTML/);
});

test("parcours identification : étapes + pas de publication auto + règles publiées", () => {
  assert.match(gate, /data-step/);
  assert.match(gate, /email|pseudonym|rules|auth/);
  assert.match(panel, /aucune publication automatique/i);
  assert.match(gate, /Conditions générales d’utilisation/);
  assert.doesNotMatch(gate, /non juridiquement validée/);
  assert.match(gate, /rulesChecked/);
  assert.doesNotMatch(gate, /checked=\{true\}|defaultChecked/);
});

test("actions : reply / edit / delete confirm / report ; permissions serveur", () => {
  assert.match(actions, /canEdit/);
  assert.match(actions, /canDelete/);
  assert.match(actions, /Signaler/);
  assert.match(actions, /Voulez-vous supprimer ce commentaire/);
  assert.match(actions, /Votre signalement a bien été transmis/);
  assert.match(item, /ExchangesCommentActions/);
  assert.match(discussion, /ExchangesContributionPanel/);
});

test("prémodération : message PENDING ; teaser Accueil sans write", () => {
  assert.match(
    panel,
    /sera visible après validation par l['’]organisateur/,
  );
  assert.doesNotMatch(latest, /ExchangesContributionPanel|ExchangesComposeForm/);
  assert.doesNotMatch(caps, /AVOTE_EE1_EXCHANGES_ENABLED|process\.env/);
});

test("pas de second système auth / ParticipantAccount / asOfficial true", () => {
  assert.doesNotMatch(panel + gate + actions, /ParticipantAccount/);
  assert.doesNotMatch(api, /asOfficial:\s*true/);
  assert.doesNotMatch(discussion + item + actions, /voterSessionId/);
});

test("EE.6.1 — GET identité lit identity.publicDisplayName (réponse imbriquée)", () => {
  const nested = {
    identity: {
      publicDisplayName: "Rémi",
      publicAvatarInitials: "RÉ",
      hasPublicIdentity: true,
    },
    emailVerified: true,
  };
  // Anomalie : lire la racine ignore le nom réellement enregistré.
  assert.equal(nested.publicDisplayName, undefined);
  const parsed = readOwnerPublicIdentity(nested);
  assert.equal(parsed.publicDisplayName, "Rémi");
  assert.equal(parsed.publicAvatarInitials, "RÉ");
  assert.equal(parsed.hasPublicIdentity, true);
  assert.equal(parsed.emailVerified, true);

  const patch = {
    ok: true,
    unchanged: false,
    identity: { publicDisplayName: "Rémi", publicAvatarInitials: "RÉ" },
  };
  assert.equal(readOwnerPublicIdentity(patch).publicDisplayName, "Rémi");

  const empty = readOwnerPublicIdentity({
    identity: { publicDisplayName: null, publicAvatarInitials: null },
    emailVerified: true,
  });
  assert.equal(empty.publicDisplayName, null);
  assert.equal(empty.emailVerified, true);
});

test("EE.6.1 — parcours nom public : hook, confirmation PATCH, gate non démonté", () => {
  assert.match(contributor, /readOwnerPublicIdentity/);
  assert.doesNotMatch(contributor, /idBody\.publicDisplayName/);
  assert.match(gate, /readOwnerPublicIdentity/);
  assert.match(gate, /votre saisie est conservée/);
  assert.doesNotMatch(gate, /setPseudo\(\s*["']{2}\s*\)/);
  assert.match(panel, /gateStep/);
  assert.match(
    panel,
    /contributor\.missingStep === "loading" \? null : contributor\.missingStep/,
  );
  assert.doesNotMatch(
    panel,
    /showGate[\s\S]{0,180}missing !== "loading"/,
  );
  assert.match(discussion, /ExchangesContributionPanel/);
  assert.match(discussion, /context/);
});

test("EE.6 — capacities côté payload (pas d’env FE / pas de verrou)", () => {
  assert.doesNotMatch(discussion, /AVOTE_EE1_EXCHANGES_ENABLED/);
  assert.doesNotMatch(panel, /AVOTE_EE1_EXCHANGES_ENABLED/);
  assert.doesNotMatch(api, /process\.env/);
  assert.doesNotMatch(discussion, /EXCHANGES_RUNTIME_DISABLED/);
});

if (failed > 0) {
  console.error(`\n${failed} test(s) EE.3 frontend en échec`);
  process.exit(1);
}
console.log("\nTous les tests EE.3 participant frontend OK");
