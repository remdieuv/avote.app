/**
 * Auth des commandes Socket.IO de projection (régie / télécommande).
 * Réutilise le JWT compte versionné et la propriété d’événement.
 * Les connexions publiques (join / screen:join) restent anonymes.
 */

const { TOKEN_COOKIE } = require("./auth");
const { resolveAccountToken } = require("./authSession");
const { assertEventOwnedBy } = require("./eventAccess");

/**
 * @param {unknown} cookieHeader
 * @param {string} name
 * @returns {string | null}
 */
function readCookieValue(cookieHeader, name) {
  if (typeof cookieHeader !== "string" || !cookieHeader) return null;
  const parts = cookieHeader.split(";");
  for (const part of parts) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    if (key !== name) continue;
    const raw = part.slice(idx + 1).trim();
    if (!raw) return null;
    try {
      return decodeURIComponent(raw);
    } catch {
      return raw;
    }
  }
  return null;
}

/**
 * Jeton compte depuis le handshake Socket.IO :
 * auth.token, Authorization Bearer, puis cookie avote_token.
 * @param {import("socket.io").Socket | { handshake?: Record<string, unknown> }} socket
 * @returns {string | null}
 */
function readSocketAccountToken(socket) {
  const handshake = socket && socket.handshake ? socket.handshake : null;
  if (!handshake || typeof handshake !== "object") return null;

  const auth = handshake.auth;
  if (auth && typeof auth === "object" && typeof auth.token === "string") {
    const fromAuth = auth.token.trim();
    if (fromAuth) return fromAuth;
  }

  const headers =
    handshake.headers && typeof handshake.headers === "object"
      ? handshake.headers
      : {};
  const authorization =
    typeof headers.authorization === "string" ? headers.authorization : "";
  if (authorization.startsWith("Bearer ")) {
    const fromBearer = authorization.slice(7).trim();
    if (fromBearer) return fromBearer;
  }

  return readCookieValue(headers.cookie, TOKEN_COOKIE);
}

/**
 * @param {import("socket.io").Socket} socket
 * @param {string} eventId
 * @returns {Promise<boolean>}
 */
async function authorizeProjectionSocketCommand(socket, eventId) {
  const id = String(eventId || "").trim();
  if (!id) return false;
  const token = readSocketAccountToken(socket);
  const auth = await resolveAccountToken(token);
  if (!auth.ok) return false;
  const owned = await assertEventOwnedBy(id, auth.userId);
  return owned.ok === true;
}

/**
 * File par socket : conserve l’ordre des commandes après le contrôle d’accès.
 * @param {import("socket.io").Socket} socket
 * @param {() => unknown | Promise<unknown>} task
 */
function enqueueProjectionSocketCommand(socket, task) {
  const prev =
    socket.data && socket.data.projectionCmdChain
      ? socket.data.projectionCmdChain
      : Promise.resolve();
  const next = prev.then(task, task);
  if (socket.data) {
    socket.data.projectionCmdChain = next.catch(() => {});
  }
  return next;
}

module.exports = {
  readCookieValue,
  readSocketAccountToken,
  authorizeProjectionSocketCommand,
  enqueueProjectionSocketCommand,
};
