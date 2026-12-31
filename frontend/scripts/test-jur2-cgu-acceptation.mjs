/**
 * JUR.2 — CGU, acceptation inscription, garde comptes existants.
 * node frontend/scripts/test-jur2-cgu-acceptation.mjs
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  CURRENT_CGU_VERSION as FE_VERSION,
  CGU_ACCEPTANCE_LABEL,
  isCguAcceptanceExemptPath,
  liveSurfaceEventId,
  shouldDeferCguAcceptanceGate,
} from "../lib/cguAcceptance.js";
import {
  CGU_UPDATED_AT,
  CURRENT_CGU_VERSION,
  LEGAL_DOCUMENTS_UPDATED_AT,
} from "../lib/legalSite.js";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");
const repo = join(root, "..");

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
function read(rel) {
  return readFileSync(join(root, rel), "utf8");
}

test("libellé exact et version stable", () => {
  assert.equal(
    CGU_ACCEPTANCE_LABEL,
    "J'ai lu et j'accepte les Conditions générales d'utilisation d'AVOTE.",
  );
  assert.equal(CURRENT_CGU_VERSION, "cgu-2026-12-31-2");
  assert.equal(FE_VERSION, CURRENT_CGU_VERSION);
  assert.equal(CGU_UPDATED_AT, "31 décembre 2026");
  assert.equal(LEGAL_DOCUMENTS_UPDATED_AT, "30 décembre 2026");
});

test("inscription : case non précochée, CGU nouvel onglet, confidentialité séparée", () => {
  const login = read("app/login/page.jsx");
  const fields = read("components/legal/CguAcceptanceFields.jsx");
  assert.match(login, /useState\(false\)/);
  assert.match(login, /CguAcceptanceFields/);
  assert.match(login, /cguAccepted: true/);
  assert.match(login, /mode === "register" && !cguAccepted/);
  assert.doesNotMatch(login, /En créant un compte, vous acceptez les/);
  assert.match(fields, /CGU_ACCEPTANCE_LABEL/);
  assert.match(fields, /checked=\{checked\}/);
  assert.doesNotMatch(fields, /defaultChecked/);
  assert.match(fields, /href="\/cgu"/);
  assert.match(fields, /target="_blank"/);
  assert.match(fields, /politique-de-confidentialite/);
  assert.match(fields, /ne vaut pas consentement/);
});

test("comptes existants : garde, données perso, live/régie", () => {
  const shell = read("components/admin/AdminAuthShell.jsx");
  const gate = read("components/legal/CguAcceptanceGate.jsx");
  const internal = read("components/internal-admin/InternalAdminShell.jsx");
  assert.match(shell, /CguAcceptanceGate/);
  assert.match(shell, /shouldDeferCguAcceptanceGate/);
  assert.match(internal, /CguAcceptanceGate/);
  assert.match(gate, /\/auth\/cgu\/accept/);
  assert.match(gate, /\/admin\/account\/donnees/);
  assert.match(gate, /Déconnexion/);
  assert.equal(isCguAcceptanceExemptPath("/admin/account/donnees"), true);
  assert.equal(isCguAcceptanceExemptPath("/admin/events"), false);
  assert.equal(liveSurfaceEventId("/admin/event/evt_live"), "evt_live");
  assert.equal(
    liveSurfaceEventId("/admin/events/evt_live/live"),
    "evt_live",
  );
  assert.equal(
    shouldDeferCguAcceptanceGate({
      pathname: "/admin/event/evt_live",
      liveEventIds: ["evt_live"],
    }),
    true,
  );
  assert.equal(
    shouldDeferCguAcceptanceGate({
      pathname: "/admin/event/evt_draft",
      liveEventIds: ["evt_live"],
    }),
    false,
  );
});

test("participants sans compte : /join et /p inchangés", () => {
  const join = read("app/join/[slug]/page.js");
  const poll = read("app/p/[slug]/page.js");
  const joinLayout = read("app/join/layout.js");
  assert.doesNotMatch(join, /CguAcceptance|cguAccepted/);
  assert.doesNotMatch(poll, /CguAcceptance|cguAccepted/);
  assert.doesNotMatch(joinLayout, /AdminAuthShell|CguAcceptance/);
});

test("backend : register exige l’acceptation, Google reste reporté", () => {
  const server = readFileSync(join(repo, "backend/server.js"), "utf8");
  const lib = readFileSync(join(repo, "backend/lib/cguAcceptance.js"), "utf8");
  const block = server.slice(
    server.indexOf('app.post("/auth/register"'),
    server.indexOf('app.post("/auth/login"'),
  );
  assert.match(block, /parseCguAcceptanceInput/);
  assert.match(block, /recordCguAcceptance/);
  assert.match(server, /app\.post\("\/auth\/cgu\/accept"/);
  assert.match(server, /GOOGLE_AUTH_DEFERRED/);
  assert.match(lib, /cgu-2026-12-31/);
  assert.match(lib, /cgu-2026-12-30/);
  assert.match(lib, /cgu-2026-12-29/);
  assert.doesNotMatch(lib, /contributionRulesAcceptedVersion\s*:/);
});

if (failed > 0) {
  console.error(`\n${failed} test(s) failed`);
  process.exit(1);
}
console.log("\nAll JUR.2 CGU checks passed");
