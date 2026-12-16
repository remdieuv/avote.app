/**
 * Lot 7 — page publique /aide (FAQ) + entrées footer / espace perso.
 * Exécution : node frontend/scripts/test-aide-lot7.mjs
 */
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  HELP_CONTACT_EMAIL,
  HELP_FAQ_CATEGORIES,
  HELP_FOOTER_ITEM,
  HELP_PATH,
  helpFaqItemCount,
} from "../lib/helpFaq.js";
import {
  ACCOUNT_HEADER_MENU_ITEMS,
  ACCOUNT_NAV_ITEMS,
} from "../lib/accountNav.js";
import { FREE_PARTICIPANTS_LIMIT } from "../lib/freeOffer.js";
import { PARTICIPANT_PACK_SIZES } from "../lib/participantPacks.js";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");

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

/** @param {string} rel */
function read(rel) {
  return readFileSync(join(root, rel), "utf8");
}

const EXPECTED_CATEGORY_IDS = [
  "premiers-pas",
  "mode-anime",
  "mode-libre-service",
  "creation-config",
  "participation-votes",
  "minisites",
  "stats-resultats",
  "activations-achats",
  "compte-securite",
];

test("Route /aide et modules présents", () => {
  assert.equal(HELP_PATH, "/aide");
  assert.ok(existsSync(join(root, "app/aide/page.jsx")));
  assert.ok(existsSync(join(root, "components/help/HelpDocumentShell.jsx")));
  assert.ok(existsSync(join(root, "lib/helpFaq.js")));
});

test("9 catégories FAQ (modes Live + Libre-service) + contact", () => {
  assert.equal(HELP_CONTACT_EMAIL, "contact@avote.app");
  assert.deepEqual(
    HELP_FAQ_CATEGORIES.map((c) => c.id),
    EXPECTED_CATEGORY_IDS,
  );
  assert.equal(HELP_FAQ_CATEGORIES.length, 9);
  assert.ok(helpFaqItemCount() >= 30);
  for (const cat of HELP_FAQ_CATEGORIES) {
    assert.ok(cat.title.length > 3, cat.id);
    assert.ok(cat.items.length >= 2, `${cat.id} trop court`);
    for (const item of cat.items) {
      assert.ok(item.question.length > 5, item.id);
      assert.ok(item.answerHtml.includes("<p>"), item.id);
      assert.doesNotMatch(item.answerHtml, /À valider|TODO|FIXME/i);
    }
  }
  const modeAnime = HELP_FAQ_CATEGORIES.find((c) => c.id === "mode-anime");
  const modeSs = HELP_FAQ_CATEGORIES.find((c) => c.id === "mode-libre-service");
  assert.ok(modeAnime?.introHtml?.includes("Live animé"));
  assert.ok(modeSs?.introHtml?.includes("Libre-service"));
  assert.equal(
    HELP_FAQ_CATEGORIES.some((c) => c.id === "regie-diffusion"),
    false,
    "catégorie Régie fusionnée dans Mode animé",
  );
});

test("Contenu calé sur features réelles (pas d’invention)", () => {
  const blob = HELP_FAQ_CATEGORIES.map((c) =>
    [
      c.introHtml || "",
      ...c.items.map((i) => i.answerHtml),
    ].join(" "),
  ).join(" ");
  assert.match(blob, new RegExp(String(FREE_PARTICIPANTS_LIMIT)));
  assert.match(blob, /MODE TEST/);
  assert.match(blob, /Choix unique/);
  assert.match(blob, /Quiz/);
  assert.match(blob, /Concours/);
  assert.match(blob, /Live animé/);
  assert.match(blob, /Libre-service/);
  assert.match(blob, /catalogue/i);
  assert.match(blob, /Ouvrir la consultation/);
  assert.match(blob, /Mettre en pause/);
  assert.match(blob, /\/join\//);
  assert.match(blob, /\/screen\//);
  assert.match(blob, /\/overlay\//);
  assert.match(blob, /télécommande|telecommande/i);
  assert.match(blob, /\/e\/\[slug\]/);
  assert.match(blob, /Excel|\.xlsx|CSV|PDF/);
  assert.match(blob, /Stripe/);
  assert.match(blob, /MODE TEST Stripe/);
  for (const size of PARTICIPANT_PACK_SIZES) {
    // 1000 s’affiche « 1 000 » dans le libellé produit
    const pattern =
      size >= 1000
        ? /1[\s\u00a0]?000/
        : new RegExp(String(size));
    assert.match(blob, pattern, `pack ${size} attendu dans la FAQ`);
  }
  // Ne pas présenter Google login comme disponible
  assert.doesNotMatch(blob, /connexion Google (est |reste )?disponible/i);
  assert.match(blob, /connexion Google n’est pas disponible|Google n’est pas disponible/i);
});

test("Page + shell : marketing 1440, intros modes, pas de ticket/chatbot", () => {
  const page = read("app/aide/page.jsx");
  assert.match(page, /HelpDocumentShell/);
  assert.match(page, /HELP_FAQ_CATEGORIES/);
  assert.match(page, /HELP_CONTACT_EMAIL/);
  assert.match(page, /canonicalUrl\(HELP_PATH\)/);
  assert.match(page, /introHtml/);
  assert.match(page, /av-help-category-intro/);
  assert.doesNotMatch(page, /ticket|chatbot|zendesk|intercom/i);

  const shell = read("components/help/HelpDocumentShell.jsx");
  assert.match(shell, /marketingContentShellStyle/);
  assert.match(shell, /LandingHeader/);
  assert.match(shell, /PublicSiteFooter/);
  assert.match(shell, /max-width:\s*none/);
  assert.match(shell, /av-help-category-intro/);
  assert.doesNotMatch(shell, /max-width:\s*46rem|max-width:\s*720px|max-width:\s*48rem/);
  assert.match(shell, /contact@avote\.app|HELP_CONTACT_EMAIL/);
});

test("Footer public : lien Aide", () => {
  assert.equal(HELP_FOOTER_ITEM.href, "/aide");
  assert.equal(HELP_FOOTER_ITEM.label, "Aide");
  const footer = read("components/landing/PublicSiteFooter.jsx");
  assert.match(footer, /HELP_FOOTER_ITEM/);
  assert.match(footer, /Aide et documents légaux/);
});

test("Espace personnel : rubrique Aide et assistance", () => {
  const help = ACCOUNT_NAV_ITEMS.find((i) => i.id === "help");
  assert.ok(help);
  assert.equal(help.href, "/aide");
  assert.equal(help.label, "Aide et assistance");
  assert.equal(help.iconId, "help");
  const icons = read("components/account/AccountNavIcons.jsx");
  assert.match(icons, /help:\s*IconAccountHelp/);
});

test("Menu Mon compte : Aide et assistance après Mes données personnelles", () => {
  const labels = ACCOUNT_HEADER_MENU_ITEMS.map((i) => i.label);
  const followingIdx = labels.indexOf("Organisateurs suivis");
  const dataIdx = labels.indexOf("Mes données personnelles");
  const helpIdx = labels.indexOf("Aide et assistance");
  assert.ok(followingIdx >= 0);
  assert.equal(dataIdx, followingIdx + 1);
  assert.equal(helpIdx, dataIdx + 1);
  const help = ACCOUNT_HEADER_MENU_ITEMS[helpIdx];
  assert.equal(help.href, "/aide");
  assert.equal(help.iconId, "help");
});

test("Sitemap inclut /aide", () => {
  const sitemap = read("app/sitemap.js");
  assert.match(sitemap, /\/aide/);
});

if (failed > 0) {
  console.error(`\n${failed} test(s) failed`);
  process.exit(1);
}
console.log("\nAll Lot 7 aide checks passed");
