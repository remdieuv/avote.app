/**
 * Tests locaux du seed démo (dry-run / cohérence plan) — aucune DB.
 * node backend/scripts/test-seed-demo-ma-ville-de-demain.mjs
 */
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { readFileSync } from "node:fs";

const here = dirname(fileURLToPath(import.meta.url));
const script = join(here, "seed-demo-ma-ville-de-demain.mjs");
const src = readFileSync(script, "utf8");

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

test("garde-fous présents dans le script", () => {
  assert.match(src, /ma-ville-de-demain-demo/);
  assert.match(src, /DRY-RUN/);
  assert.match(src, /--apply/);
  assert.match(src, /\$transaction/);
  assert.match(src, /isLocked:\s*true/);
  assert.match(src, /FINISHED/);
  assert.match(src, /SELF_SERVICE/);
  assert.match(src, /articleQuestion/);
  assert.match(src, /articleResult interdit|articleResult détecté|articleResult/);
  assert.match(src, /PARTICIPANT_COUNT = 250/);
  assert.doesNotMatch(src, /require\(["']stripe["']\)|sendMail|nodemailer/i);
  assert.match(src, /Aucun e-mail/);
});

test("dry-run réussit sans DATABASE_URL", () => {
  const env = { ...process.env };
  delete env.DATABASE_URL;
  delete env.DIRECT_URL;
  const r = spawnSync(process.execPath, [script], {
    env,
    encoding: "utf8",
  });
  assert.equal(r.status, 0, r.stderr || r.stdout);
  assert.match(r.stdout, /DRY-RUN OK/);
  assert.match(r.stdout, /250 participants/);
  assert.match(r.stdout, /10 questions/);
  assert.match(r.stdout, /0 articleResult/);
  assert.doesNotMatch(r.stdout, /APPLY OK/);
});

test("--apply sans owner / sans URL échoue proprement", () => {
  const env = { ...process.env };
  delete env.DATABASE_URL;
  delete env.DIRECT_URL;
  delete env.DEMO_OWNER_EMAIL;
  const r = spawnSync(process.execPath, [script, "--apply"], {
    env,
    encoding: "utf8",
  });
  assert.notEqual(r.status, 0);
  assert.match(`${r.stderr}${r.stdout}`, /owner-email|DEMO_OWNER_EMAIL|DIRECT_URL|DATABASE_URL/);
});

if (failed > 0) {
  console.error(`\n${failed} test(s) en échec`);
  process.exit(1);
}
console.log("\nTous les tests seed démo Ma ville de demain OK");
