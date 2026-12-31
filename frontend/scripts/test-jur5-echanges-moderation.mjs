/**
 * JUR.5 — CGU additive, signalement public, règles de contribution, admin.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  CURRENT_CGU_VERSION,
  CGU_UPDATED_AT,
  ILLICIT_REPORT_NAV_ITEM,
  LEGAL_NAV_ITEMS,
} from "../lib/legalSite.js";
import { CURRENT_CGU_VERSION as FE_CGU } from "../lib/cguAcceptance.js";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const repo = join(root, "..");

function read(rel) {
  return readFileSync(join(root, rel), "utf8");
}

assert.equal(CURRENT_CGU_VERSION, "cgu-2026-12-31-2");
assert.equal(FE_CGU, CURRENT_CGU_VERSION);
assert.equal(CGU_UPDATED_AT, "31 décembre 2026");
assert.equal(ILLICIT_REPORT_NAV_ITEM.href, "/signaler-contenu-illicite");
assert.equal(LEGAL_NAV_ITEMS.length, 4);

const cgu = read("app/cgu/page.jsx");
assert.match(cgu, /Contenus, échanges et modération/);
assert.match(cgu, /signaler-contenu-illicite/);
assert.match(cgu, /contact@avote\.app|o\.email/);
assert.match(cgu, /examen\s+humain/);
assert.match(cgu, /uniquement de façon automatique/);
assert.match(cgu, /admin\/account\/recours/);
assert.match(cgu, /sans surveillance générale/);
assert.doesNotMatch(cgu, /JUR\./);
assert.doesNotMatch(cgu, /article 20/);

const backendCgu = readFileSync(join(repo, "backend/lib/cguAcceptance.js"), "utf8");
assert.match(backendCgu, /cgu-2026-12-31-2/);
assert.match(backendCgu, /CGU_DOCUMENT_CONTENT_2026_12_31/);
assert.match(backendCgu, /CGU_DOCUMENT_CONTENT_2026_12_30/);
assert.match(backendCgu, /CGU_DOCUMENT_CONTENT_2026_12_29/);

const footer = read("components/landing/PublicSiteFooter.jsx");
assert.match(footer, /ILLICIT_REPORT_NAV_ITEM/);
const shell = read("components/legal/LegalDocumentShell.jsx");
assert.match(shell, /ILLICIT_REPORT_NAV_ITEM/);

const mentions = read("app/mentions-legales/page.jsx");
assert.match(mentions, /Point de contact/);
assert.match(mentions, /signaler-contenu-illicite/);
assert.match(mentions, /français/);

const privacy = read("app/politique-de-confidentialite/page.jsx");
assert.match(privacy, /signaler-contenu-illicite/);

const form = read("app/signaler-contenu-illicite/page.jsx");
assert.match(form, /minorAbuseException/);
assert.match(form, /abus sexuel sur mineur/);
assert.match(form, /Nom \(requis\)/);
assert.match(form, /E-mail de contact \(requis/);
assert.match(form, /commentaire concerné ou une/);
assert.match(form, /localisation précise du contenu/);

const gate = read("components/minisite/exchanges/ExchangesIdentityGate.jsx");
assert.doesNotMatch(gate, /non juridiquement validée/);
assert.match(gate, /Conditions générales d’utilisation/);

const illicitAdmin = read("app/admin-internal/moderation/illicit/page.jsx");
assert.match(illicitAdmin, /contentLocator/);
assert.match(illicitAdmin, /eventId/);
assert.match(illicitAdmin, /Dépublier/);

const eventAdmin = read("app/admin-internal/events/[eventId]/page.jsx");
assert.match(eventAdmin, /unpublishEventAdmin/);
assert.match(eventAdmin, /hideArticleAdmin/);
assert.match(eventAdmin, /hidePhotoAdmin/);
assert.match(eventAdmin, /hideContributionAdmin/);

const userAdmin = read("app/admin-internal/users/[userId]/page.jsx");
assert.match(userAdmin, /mini-sites du compte/);

console.log("JUR.5 frontend — tous les tests OK");
