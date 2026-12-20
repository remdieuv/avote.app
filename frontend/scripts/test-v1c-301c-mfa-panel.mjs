/**
 * V1C.3.01C — finitions de l’écran MFA.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const src = readFileSync(join(root, "components/internal-admin/InternalAdminMfaPanel.jsx"), "utf8");

assert.match(src, /QRCodeSVG/);
assert.match(src, /qrcode\.react/);
assert.match(src, /value=\{otpauth\}/);
assert.doesNotMatch(src, />\{otpauth\}</);
assert.match(src, /Copier la clé secrète/);
assert.match(src, /Copier les codes/);
assert.match(src, /Télécharger les codes/);
assert.match(src, /J’ai sauvegardé ces codes/);
assert.doesNotMatch(src, /localStorage|sessionStorage/);
assert.match(src, /\/internal\/mfa\/enroll\/start/);
assert.match(src, /\/internal\/mfa\/verify/);
console.log("ok — QR local, clé manuelle et codes de récupération");
