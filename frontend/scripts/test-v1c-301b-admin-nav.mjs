/**
 * V1C.3.01B — navigation latérale administrative.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const shell = readFileSync(join(root, "components/internal-admin/InternalAdminShell.jsx"), "utf8");

assert.match(shell, /avote-admin-side/);
assert.match(shell, /@media \(max-width: 860px\)/);
assert.match(shell, /Menu/);
assert.match(shell, /InternalAdminMfaPanel/);
assert.match(shell, /ADMIN_CONTENT_MAX_WORKSPACE/);
assert.doesNotMatch(shell, /\/admin-internal\/leads/);
console.log("ok — navigation latérale et garde MFA");
