/**
 * V1G.5.2 — la colonne de création reste visible pendant le défilement.
 * Mesure réelle dans Chrome, sans nouvelle dépendance.
 * node scripts/test-v1g52-colonne-persistante.mjs
 */
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const page = readFileSync(join(root, "app/admin/page.js"), "utf8");
const globals = readFileSync(join(root, "app/globals.css"), "utf8");

const styleMatch = page.match(/<style>\{`([\s\S]*?)`\}<\/style>/);
assert.ok(styleMatch, "feuille de style de /admin introuvable");
const pageCss = styleMatch[1]
  .replaceAll('${adminContentMaxWidth("workspace")}', "1440px")
  .replaceAll("${ADMIN_CONTENT_PADDING}", "24px clamp(16px, 3.2vw, 28px) 40px")
  .replaceAll("${AVOTE_ACCENT}", "#7c3aed");

assert.match(pageCss, /html:has\(\.admin-create-page\)/);
assert.match(pageCss, /overflow-x:\s*clip/);
assert.match(pageCss, /align-self:\s*stretch/);
assert.match(pageCss, /position:\s*sticky/);

const chrome =
  ["/usr/bin/google-chrome", "/usr/local/bin/google-chrome", "google-chrome"].find(
    (bin) => spawnSync(bin, ["--version"], { encoding: "utf8" }).status === 0,
  ) || null;

if (!chrome) {
  console.error("Chrome local introuvable : mesure de défilement impossible.");
  process.exit(1);
}

const dir = mkdtempSync(join(tmpdir(), "avote-sticky-"));
const htmlPath = join(dir, "admin-create.html");
writeFileSync(
  htmlPath,
  `<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="utf-8" />
  <title>pending</title>
  <style>${globals}</style>
  <style>${pageCss}</style>
  <style>
    .app-header { position: sticky; top: 0; min-height: 56px; background: #fff; }
    .measure-q { height: 420px; background: #fff; border: 1px solid #e9e0ff; }
    .measure-card { min-height: 140px; }
  </style>
</head>
<body>
  <div style="min-height:100vh;display:flex;flex-direction:column;width:100%">
    <header class="app-header">AVOTE</header>
    <div style="flex:1;min-width:0">
      <main class="admin-create-page">
        <div class="admin-create-shell">
          <div style="height:72px">Créer un événement</div>
          <div class="admin-create-grid" data-mobile-panel="form">
            <form class="admin-create-form">
              <div class="measure-q">Q1</div>
              <div class="measure-q">Q2</div>
              <div class="measure-q">Q3</div>
              <div class="measure-q" id="last">Dernière question</div>
            </form>
            <aside class="admin-side-panel">
              <div class="admin-side-sticky" id="sticky">
                <div class="admin-side-scroll">
                  <div class="admin-side-card measure-card">Checklist</div>
                  <div class="admin-side-card measure-card">Résumé</div>
                  <div class="admin-side-card measure-card">Aperçu</div>
                  <div class="admin-side-card measure-card">Ce qui sera créé</div>
                </div>
                <button class="admin-create-cta desktop" id="cta">Créer l’événement</button>
              </div>
            </aside>
          </div>
        </div>
      </main>
    </div>
  </div>
  <script>
    const sticky = document.getElementById("sticky");
    const cta = document.getElementById("cta");
    document.getElementById("last").scrollIntoView({ block: "start" });
    const stickyBox = sticky.getBoundingClientRect();
    const ctaBox = cta.getBoundingClientRect();
    const bodyStyle = getComputedStyle(document.body);
    const stickyStyle = getComputedStyle(sticky);
    document.title = JSON.stringify({
      width: window.innerWidth,
      height: window.innerHeight,
      scrollY: window.scrollY,
      bodyOverflowX: bodyStyle.overflowX,
      bodyOverflowY: bodyStyle.overflowY,
      stickyPosition: stickyStyle.position,
      stickyTop: Math.round(stickyBox.top),
      stickyBottom: Math.round(stickyBox.bottom),
      ctaTop: Math.round(ctaBox.top),
      ctaBottom: Math.round(ctaBox.bottom),
      ctaDisplay: getComputedStyle(cta).display,
    });
  </script>
</body>
</html>`,
);

function measure(width, height) {
  const profile = mkdtempSync(join(tmpdir(), "avote-chrome-"));
  const result = spawnSync(
    "timeout",
    [
      "15",
      chrome,
      "--headless=new",
      "--no-sandbox",
      "--disable-gpu",
      "--disable-dev-shm-usage",
      `--user-data-dir=${profile}`,
      `--window-size=${width},${height}`,
      "--virtual-time-budget=3000",
      "--dump-dom",
      `file://${htmlPath}`,
    ],
    { encoding: "utf8" },
  );
  const match = result.stdout.match(/<title>(.*?)<\/title>/s);
  assert.ok(match, `mesure Chrome absente (${width}x${height})`);
  return JSON.parse(match[1]);
}

const desktop = measure(1280, 800);
assert.equal(desktop.stickyPosition, "sticky");
assert.equal(desktop.bodyOverflowY, "visible");
assert.ok(desktop.scrollY > 200, "le formulaire doit avoir défilé");
assert.ok(desktop.stickyTop >= 0, `colonne sortie par le haut: ${desktop.stickyTop}`);
assert.ok(
  desktop.stickyBottom <= desktop.height,
  `colonne sortie par le bas: ${desktop.stickyBottom} > ${desktop.height}`,
);
assert.notEqual(desktop.ctaDisplay, "none");
assert.ok(desktop.ctaTop >= 0, `bouton sorti par le haut: ${desktop.ctaTop}`);
assert.ok(
  desktop.ctaBottom <= desktop.height,
  `bouton sorti par le bas: ${desktop.ctaBottom} > ${desktop.height}`,
);

const shortScreen = measure(1280, 640);
assert.equal(shortScreen.stickyPosition, "sticky");
assert.ok(shortScreen.stickyTop >= 0);
assert.ok(shortScreen.stickyBottom <= shortScreen.height);
assert.ok(shortScreen.ctaTop >= 0);
assert.ok(shortScreen.ctaBottom <= shortScreen.height);

const mobile = measure(500, 800);
assert.equal(mobile.stickyPosition, "static");
assert.equal(mobile.ctaDisplay, "none");

console.log("ok — colonne visible après défilement bureau", desktop);
console.log("ok — bouton visible sur écran bas", shortScreen);
console.log("ok — présentation mobile inchangée", {
  width: mobile.width,
  stickyPosition: mobile.stickyPosition,
  ctaDisplay: mobile.ctaDisplay,
});
console.log("\nAll V1G.5.2 sticky measurements passed.");
