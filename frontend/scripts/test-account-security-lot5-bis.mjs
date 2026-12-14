/**
 * V1A Lot 5 bis — UI + proxy UA (sans Computer Use).
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");

let failed = 0;
function test(name, fn) {
  try {
    fn();
    console.log(`ok — ${name}`);
  } catch (e) {
    failed += 1;
    console.error(`FAIL — ${name}`, e);
  }
}

function read(rel) {
  return readFileSync(join(root, rel), "utf8");
}

test("proxy forward user-agent (allowlist source — pas un transit live)", () => {
  const proxy = read("app/api/backend/[...path]/route.js");
  assert.match(proxy, /BACKEND_PROXY_FORWARD_HEADERS/);
  assert.match(proxy, /["']user-agent["']/);
  assert.match(proxy, /["']origin["']/);
  assert.match(proxy, /["']referer["']/);
  assert.match(proxy, /Lot 5 bis|sessions compte/i);
  // Périmètre : assertion source, sans navigateur ni hit Express.
  assert.doesNotMatch(proxy, /playwright|puppeteer|Computer Use/i);
});

test("panneau : pending renvoi/annulation + couleurs + activité 5", () => {
  const src = read("components/account/AccountSecurityPanel.jsx");
  assert.match(src, /account-security-pending-email/);
  assert.match(src, /\/auth\/email\/change\/resend/);
  assert.match(src, /\/auth\/email\/change\/cancel/);
  assert.match(src, /Renvoyer le lien/);
  assert.match(src, /Annuler le changement/);
  assert.match(src, /#c2410c/); // orange attente / avertissement
  assert.match(src, /#b91c1c/); // rouge échec
  assert.match(src, /#166534/); // vert succès
  assert.match(src, /mailOk === false/);
  assert.match(src, /ACTIVITY_PAGE_SIZE\s*=\s*5/);
  assert.match(src, /activity-show-more/);
  assert.match(src, /activity-reduce/);
  assert.match(src, /Voir plus/);
  assert.match(src, /Réduire/);
  assert.match(src, /ordre décroissant/i);
  assert.match(src, /EMAIL_CHANGE_RESENT/);
  assert.match(src, /EMAIL_CHANGE_CANCELLED/);
  assert.match(src, /flexWrap:\s*"wrap"/);
  assert.doesNotMatch(src, /fingerprint|geoloc|Computer Use/i);
});

test("AccountShell responsive inchangé (non-régression)", () => {
  const shell = read("components/account/AccountShell.jsx");
  assert.match(shell, /@media \(max-width: 430px\)/);
  assert.match(shell, /account-mobile-rail/);
});

if (failed) process.exit(1);
console.log("\nUI Lot 5 bis OK");
