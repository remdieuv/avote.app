/**
 * JUR.4.3 — pages légales, formulaires RGPD, version CGU.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { CURRENT_CGU_VERSION, CGU_UPDATED_AT, PRIVACY_UPDATED_AT } from "../lib/legalSite.js";
import { CURRENT_CGU_VERSION as FE_CGU } from "../lib/cguAcceptance.js";
import { FORM_RGPD_INFO_TEXT } from "../lib/forms/formConstants.js";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const repo = join(root, "..");

function read(rel) {
  return readFileSync(join(root, rel), "utf8");
}

assert.equal(CURRENT_CGU_VERSION, "cgu-2026-12-31-2");
assert.equal(FE_CGU, CURRENT_CGU_VERSION);
assert.equal(CGU_UPDATED_AT, "31 décembre 2026");
assert.equal(PRIVACY_UPDATED_AT, "31 décembre 2026");

const privacy = read("app/politique-de-confidentialite/page.jsx");
assert.match(privacy, /PRIVACY_UPDATED_AT/);
assert.match(privacy, /file\s+administrative/);
assert.match(privacy, /délai d’un mois/);
assert.match(privacy, /prolongation/);
assert.match(privacy, /dépubliés/);
assert.match(privacy, /agrégats anonymes/);
assert.match(privacy, /supprimer un contact/);
assert.match(privacy, /acceptation, le refus/);
assert.match(privacy, /sessions déjà révoquées/);
assert.doesNotMatch(privacy, /lot ultérieur/);
assert.doesNotMatch(privacy, /JUR\./);
assert.doesNotMatch(privacy, /n’est pas encore opérationnelle/);

const cgu = read("app/cgu/page.jsx");
assert.match(cgu, /articles 32 à 36/);
assert.match(cgu, /sous-traitant ultérieur/);
assert.match(cgu, /supprimer unitairement un contact/);
assert.match(cgu, /délai d’un mois/);
assert.doesNotMatch(cgu, /n’est pas encore proposé/);
assert.doesNotMatch(cgu, /JUR\./);

const renderer = read("components/forms/FormRenderer.jsx");
assert.match(renderer, /FORM_RGPD_INFO_TEXT/);
assert.match(renderer, /politique-de-confidentialite/);
assert.equal(renderer.includes("FORM_RGPD_INFO_SHORT"), false);
assert.match(FORM_RGPD_INFO_TEXT, /AVOTE les héberge/);
assert.match(FORM_RGPD_INFO_TEXT, /refus/);

const registre = readFileSync(join(repo, "docs/rgpd/registre-traitements.md"), "utf8");
assert.match(registre, /Registre interne des traitements/);

console.log("ok — JUR.4.3 frontend checks passed");
