/**
 * V1G — inscription, vérif e-mail auto, SEO accueil.
 * node scripts/test-v1g-inscription-conversion.mjs
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  buildCreateEventLoginHref,
  buildProtectedRouteLoginHref,
  isCreateEventAdminPath,
} from "../lib/createEventAuth.js";
import {
  DEFAULT_SITE_DESCRIPTION,
  DEFAULT_SITE_TITLE,
} from "../lib/siteSeo.js";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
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

test("createEventAuth : CTA → inscription avec next /admin", () => {
  const href = buildCreateEventLoginHref("/admin");
  assert.match(href, /^\/login\?/);
  assert.match(href, /mode=register/);
  assert.match(href, /next=%2Fadmin/);
});

test("createEventAuth : route protégée /admin → register", () => {
  assert.equal(isCreateEventAdminPath("/admin"), true);
  assert.equal(isCreateEventAdminPath("/admin/events"), false);
  const href = buildProtectedRouteLoginHref("/admin/events");
  assert.doesNotMatch(href, /mode=register/);
  assert.match(href, /next=%2Fadmin%2Fevents/);
});

test("login page : mode=register depuis query", () => {
  const src = readFileSync(join(root, "app/login/page.jsx"), "utf8");
  assert.match(src, /searchParams\.get\("mode"\)/);
  assert.match(src, /mode === "register"/);
});

test("CTA marketing : composant session-aware sur l’accueil", () => {
  const home = readFileSync(join(root, "app/page.js"), "utf8");
  const landing = readFileSync(join(root, "components/home/HomeLanding.jsx"), "utf8");
  const cta = readFileSync(join(root, "components/auth/CreateEventCta.jsx"), "utf8");
  assert.match(home, /HomeLanding/);
  assert.match(landing, /CreateEventCta/);
  assert.doesNotMatch(home, /href="\/admin"/);
  assert.doesNotMatch(landing, /href="\/admin"/);
  assert.match(cta, /isAuthed \? next : buildCreateEventLoginHref/);
});

test("login : session active redirigée via /auth/me", () => {
  const src = readFileSync(join(root, "app/login/page.jsx"), "utf8");
  assert.match(src, /\/auth\/me/);
  assert.match(src, /resolvePostAuthPath/);
  assert.match(src, /router\.replace\(nextPath\)/);
});

test("SEO : titre et description V1G.3", () => {
  assert.match(DEFAULT_SITE_TITLE, /Plateforme événementielle participative/);
  assert.match(DEFAULT_SITE_DESCRIPTION, /événements participatifs/);
  const layout = readFileSync(join(root, "app/layout.js"), "utf8");
  const page = readFileSync(join(root, "app/page.js"), "utf8");
  assert.match(layout, /DEFAULT_SITE_TITLE/);
  assert.match(page, /openGraph/);
  assert.match(page, /twitter/);
});

test("backend register : envoi auto vérification e-mail", () => {
  const server = readFileSync(
    join(root, "..", "backend", "server.js"),
    "utf8",
  );
  const block = server.slice(
    server.indexOf('app.post("/auth/register"'),
    server.indexOf('app.post("/auth/login"'),
  );
  assert.match(block, /requestEmailVerification\(user\.id\)/);
});

test("compte : bannière e-mail non vérifié", () => {
  const shell = readFileSync(
    join(root, "components/account/AccountShell.jsx"),
    "utf8",
  );
  assert.match(shell, /AccountEmailVerifyBanner/);
});

if (failed > 0) {
  console.error(`\n${failed} test(s) failed`);
  process.exit(1);
}
console.log("\nAll V1G inscription/conversion tests passed.");