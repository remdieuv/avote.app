/**
 * REGIE.1.2 — la régie ne doit pas lire un `const` avant son initialisation
 * pendant le rendu. `next build` ne détecte pas cette erreur : en production
 * elle devient « Cannot access '…' before initialization » et la page reste blanche.
 *
 * Exécution : node frontend/scripts/test-regie-render-tdz.mjs
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { parse } from "@babel/parser";

const here = dirname(fileURLToPath(import.meta.url));
const source = readFileSync(
  join(here, "../app/admin/event/[eventId]/page.jsx"),
  "utf8",
);

const ast = parse(source, { sourceType: "module", plugins: ["jsx"] });

function walk(node, visit) {
  if (!node || typeof node !== "object") return;
  if (Array.isArray(node)) {
    for (const child of node) walk(child, visit);
    return;
  }
  if (!node.type) return;
  visit(node);
  for (const key of Object.keys(node)) {
    if (key === "loc" || key === "start" || key === "end") continue;
    walk(node[key], visit);
  }
}

/** Fonction de la page régie : celle qui calcule le texte « Prochaine action ». */
let pageFn = null;
walk(ast, (node) => {
  if (pageFn) return;
  if (
    node.type !== "FunctionDeclaration" &&
    node.type !== "FunctionExpression" &&
    node.type !== "ArrowFunctionExpression"
  ) {
    return;
  }
  const body = node.body;
  if (body?.type !== "BlockStatement") return;
  const text = source.slice(body.start, body.end);
  if (text.includes("const liveFlowNextHint") && text.includes("const resumeIsNextAction")) {
    pageFn = node;
  }
});

assert.ok(pageFn, "fonction de rendu de la régie introuvable");

const statements = pageFn.body.body;
/** @type {Map<string, number>} */
const declaredAt = new Map();
statements.forEach((stmt, index) => {
  if (stmt.type !== "VariableDeclaration") return;
  if (stmt.kind !== "const" && stmt.kind !== "let") return;
  for (const decl of stmt.declarations) {
    if (decl.id.type === "Identifier" && !declaredAt.has(decl.id.name)) {
      declaredAt.set(decl.id.name, index);
    }
  }
});

function isFunction(node) {
  return (
    node.type === "FunctionDeclaration" ||
    node.type === "FunctionExpression" ||
    node.type === "ArrowFunctionExpression"
  );
}

/**
 * Lectures faites pendant le rendu.
 * Les fonctions imbriquées ne sont pas exécutées, sauf useMemo.
 */
function readsDuringRender(node, parent, out) {
  if (!node || typeof node !== "object") return;
  if (Array.isArray(node)) {
    for (const child of node) readsDuringRender(child, node, out);
    return;
  }
  if (!node.type) return;
  if (isFunction(node) || node.type === "ClassDeclaration" || node.type === "ClassExpression") {
    return;
  }
  if (node.type === "Identifier") {
    const member =
      (parent?.type === "MemberExpression" || parent?.type === "OptionalMemberExpression") &&
      parent.property === node &&
      !parent.computed;
    const key =
      parent?.type === "ObjectProperty" &&
      parent.key === node &&
      !parent.computed &&
      !parent.shorthand;
    if (!member && !key) out.push(node);
    return;
  }
  if (
    node.type === "CallExpression" &&
    node.callee?.type === "Identifier" &&
    node.callee.name === "useMemo"
  ) {
    const memo = node.arguments?.[0];
    if (memo && isFunction(memo)) readsDuringRender(memo.body, memo, out);
    for (const arg of (node.arguments || []).slice(1)) readsDuringRender(arg, node, out);
    return;
  }
  for (const key of Object.keys(node)) {
    if (key === "loc" || key === "start" || key === "end") continue;
    readsDuringRender(node[key], node, out);
  }
}

const failures = [];
statements.forEach((stmt, index) => {
  const reads = [];
  if (stmt.type === "VariableDeclaration") {
    for (const decl of stmt.declarations) readsDuringRender(decl.init, decl, reads);
  } else if (stmt.type !== "FunctionDeclaration") {
    readsDuringRender(stmt, null, reads);
  }
  for (const read of reads) {
    const declIndex = declaredAt.get(read.name);
    if (declIndex == null) continue;
    if (declIndex > index) {
      failures.push(
        `${read.name} lu ligne ${read.loc.start.line} avant sa déclaration (instruction ${declIndex + 1} du rendu)`,
      );
    }
  }
});

if (failures.length) {
  for (const failure of [...new Set(failures)]) console.error(`FAIL — ${failure}`);
  process.exit(1);
}

const resumeAt = declaredAt.get("resumeIsNextAction");
const hintStmt = statements.findIndex(
  (stmt) =>
    stmt.type === "VariableDeclaration" &&
    stmt.declarations.some((d) => d.id.type === "Identifier" && d.id.name === "liveFlowNextHint"),
);
assert.notEqual(resumeAt, undefined, "resumeIsNextAction doit être déclaré dans le rendu");
assert.ok(hintStmt >= 0, "liveFlowNextHint doit être déclaré dans le rendu");
assert.ok(
  resumeAt < hintStmt,
  "resumeIsNextAction doit être déclaré avant liveFlowNextHint",
);

console.log("ok — le rendu de la régie ne lit aucun const/let avant initialisation");
console.log("ok — resumeIsNextAction est déclaré avant liveFlowNextHint");
