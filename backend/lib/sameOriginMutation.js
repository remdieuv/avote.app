/**
 * Anti-CSRF léger pour mutations authentifiées par cookie :
 * exige Origin/Referer aligné sur CLIENT_URL (ou localhost hors prod).
 * Les appels Bearer restent autorisés (clients non navigateur).
 */

const { TOKEN_COOKIE } = require("./auth");

/**
 * @returns {string[]}
 */
function allowedOrigins() {
  const out = new Set();
  const client = String(process.env.CLIENT_URL || "")
    .trim()
    .replace(/\/$/, "");
  if (client) out.add(client);
  if (process.env.NODE_ENV !== "production") {
    out.add("http://localhost:3000");
    out.add("http://127.0.0.1:3000");
  }
  return [...out];
}

/**
 * @param {import("express").Request} req
 * @returns {{ ok: true } | { ok: false; status: number; error: string }}
 */
function assertSameOriginMutation(req) {
  const hasCookie =
    req.cookies && typeof req.cookies[TOKEN_COOKIE] === "string";
  const auth = req.headers.authorization;
  const hasBearer =
    typeof auth === "string" && auth.startsWith("Bearer ") && auth.length > 10;
  // Bearer-only : pas de CSRF navigateur via cookie
  if (hasBearer && !hasCookie) return { ok: true };
  if (!hasCookie) return { ok: true };

  const origins = allowedOrigins();
  if (origins.length === 0) {
    // Prod mal configurée : refuse plutôt que d’ouvrir
    if (process.env.NODE_ENV === "production") {
      return { ok: false, status: 403, error: "Origine non autorisée." };
    }
    return { ok: true };
  }

  const originHeader =
    typeof req.headers.origin === "string" ? req.headers.origin.trim() : "";
  let refererOrigin = "";
  const referer =
    typeof req.headers.referer === "string" ? req.headers.referer.trim() : "";
  if (referer) {
    try {
      refererOrigin = new URL(referer).origin;
    } catch {
      refererOrigin = "";
    }
  }
  const candidate = originHeader || refererOrigin;
  if (!candidate) {
    return { ok: false, status: 403, error: "Origine manquante." };
  }
  const normalized = candidate.replace(/\/$/, "");
  if (!origins.some((o) => o === normalized)) {
    return { ok: false, status: 403, error: "Origine non autorisée." };
  }
  return { ok: true };
}

module.exports = { assertSameOriginMutation, allowedOrigins };
