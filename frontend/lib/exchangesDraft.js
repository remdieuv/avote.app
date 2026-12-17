/**
 * EE.3 — brouillon temporaire (sessionStorage), lié au contexte exact.
 * Pas d’auth secrets, pas d’URL, pas d’Analytics.
 */

const PREFIX = "avote:exchanges-draft:v1:";
/** Conservation limitée (2 h). */
export const EXCHANGES_DRAFT_TTL_MS = 2 * 60 * 60 * 1000;

/**
 * @param {{
 *   slug: string;
 *   context: 'EVENT' | 'ARTICLE' | 'PHOTO';
 *   articleId?: string | null;
 *   photoId?: string | null;
 *   parentId?: string | null;
 * }} ctx
 */
export function exchangesDraftKey(ctx) {
  const slug = String(ctx.slug || "").trim();
  const context = String(ctx.context || "").trim().toUpperCase();
  const articleId = ctx.articleId ? String(ctx.articleId).trim() : "";
  const photoId = ctx.photoId ? String(ctx.photoId).trim() : "";
  const parentId = ctx.parentId ? String(ctx.parentId).trim() : "root";
  return `${PREFIX}${slug}|${context}|${articleId}|${photoId}|${parentId}`;
}

/**
 * @param {{
 *   slug: string;
 *   context: 'EVENT' | 'ARTICLE' | 'PHOTO';
 *   articleId?: string | null;
 *   photoId?: string | null;
 *   parentId?: string | null;
 *   text: string;
 *   userId?: string | null;
 * }} opts
 */
export function saveExchangesDraft(opts) {
  if (typeof window === "undefined") return;
  const text = typeof opts.text === "string" ? opts.text : "";
  if (!text.trim()) {
    clearExchangesDraft(opts);
    return;
  }
  const key = exchangesDraftKey(opts);
  const now = Date.now();
  const payload = {
    text,
    userId:
      typeof opts.userId === "string" && opts.userId.trim()
        ? opts.userId.trim()
        : null,
    savedAt: now,
    expiresAt: now + EXCHANGES_DRAFT_TTL_MS,
    slug: String(opts.slug || "").trim(),
    context: String(opts.context || "").trim().toUpperCase(),
    articleId: opts.articleId ? String(opts.articleId).trim() : null,
    photoId: opts.photoId ? String(opts.photoId).trim() : null,
    parentId: opts.parentId ? String(opts.parentId).trim() : null,
  };
  try {
    window.sessionStorage.setItem(key, JSON.stringify(payload));
  } catch {
    /* quota / private mode */
  }
}

/**
 * @param {{
 *   slug: string;
 *   context: 'EVENT' | 'ARTICLE' | 'PHOTO';
 *   articleId?: string | null;
 *   photoId?: string | null;
 *   parentId?: string | null;
 *   currentUserId?: string | null;
 * }} opts
 * @returns {string | null}
 */
export function loadExchangesDraft(opts) {
  if (typeof window === "undefined") return null;
  const key = exchangesDraftKey(opts);
  try {
    const raw = window.sessionStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") {
      window.sessionStorage.removeItem(key);
      return null;
    }
    const expiresAt = Number(parsed.expiresAt) || 0;
    if (!expiresAt || Date.now() > expiresAt) {
      window.sessionStorage.removeItem(key);
      return null;
    }
    const draftUser =
      typeof parsed.userId === "string" && parsed.userId.trim()
        ? parsed.userId.trim()
        : null;
    const current =
      typeof opts.currentUserId === "string" && opts.currentUserId.trim()
        ? opts.currentUserId.trim()
        : null;
    // Ne pas restaurer un brouillon lié à un autre compte.
    if (draftUser && current && draftUser !== current) {
      return null;
    }
    if (draftUser && !current) {
      // Brouillon d’un compte identifié : ne pas l’afficher en anonyme.
      return null;
    }
    return typeof parsed.text === "string" ? parsed.text : null;
  } catch {
    return null;
  }
}

/**
 * @param {{
 *   slug: string;
 *   context: 'EVENT' | 'ARTICLE' | 'PHOTO';
 *   articleId?: string | null;
 *   photoId?: string | null;
 *   parentId?: string | null;
 * }} ctx
 */
export function clearExchangesDraft(ctx) {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.removeItem(exchangesDraftKey(ctx));
  } catch {
    /* ignore */
  }
}

/** Clé retour post-identification (chemin relatif sûr uniquement). */
const RETURN_KEY = "avote:exchanges-return:v1";

/**
 * @param {string} path
 */
export function saveExchangesReturnPath(path) {
  if (typeof window === "undefined") return;
  const safe = sanitizeExchangesReturnPath(path);
  if (!safe) return;
  try {
    window.sessionStorage.setItem(
      RETURN_KEY,
      JSON.stringify({ path: safe, savedAt: Date.now() }),
    );
  } catch {
    /* ignore */
  }
}

/** @returns {string | null} */
export function loadExchangesReturnPath() {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(RETURN_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    const path = sanitizeExchangesReturnPath(parsed?.path);
    const savedAt = Number(parsed?.savedAt) || 0;
    if (!path || !savedAt || Date.now() - savedAt > EXCHANGES_DRAFT_TTL_MS) {
      window.sessionStorage.removeItem(RETURN_KEY);
      return null;
    }
    return path;
  } catch {
    return null;
  }
}

export function clearExchangesReturnPath() {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.removeItem(RETURN_KEY);
  } catch {
    /* ignore */
  }
}

/**
 * Empêche les redirections ouvertes.
 * @param {unknown} raw
 * @returns {string | null}
 */
export function sanitizeExchangesReturnPath(raw) {
  if (typeof raw !== "string") return null;
  const path = raw.trim();
  if (!path.startsWith("/")) return null;
  if (path.startsWith("//")) return null;
  if (path.includes("://")) return null;
  if (/[\u0000-\u001F]/.test(path)) return null;
  // Limite aux chemins mini-site / pages AVOTE internes.
  if (
    !(
      path.startsWith("/e/") ||
      path.startsWith("/invite/") ||
      path.startsWith("/confirm-email") ||
      path.startsWith("/login")
    )
  ) {
    return null;
  }
  return path.slice(0, 2000);
}

/**
 * Construit un chemin de retour vers la discussion.
 * Préférer `returnPath` fourni par le parent (URL exacte article / journal).
 * @param {{
 *   slug: string;
 *   context: 'EVENT' | 'ARTICLE' | 'PHOTO';
 *   articleId?: string | null;
 *   photoId?: string | null;
 *   parentId?: string | null;
 *   returnPath?: string | null;
 * }} ctx
 */
export function buildExchangesReturnPath(ctx) {
  if (ctx.returnPath) {
    return sanitizeExchangesReturnPath(ctx.returnPath);
  }
  const slug = encodeURIComponent(String(ctx.slug || "").trim());
  if (!slug) return null;
  const context = String(ctx.context || "").toUpperCase();
  if (context === "EVENT") {
    return sanitizeExchangesReturnPath(`/e/${slug}/echanges`);
  }
  // ARTICLE / PHOTO : sans returnPath parent, repli Journal (pas de deep-link messageId).
  if (context === "ARTICLE" || context === "PHOTO") {
    return sanitizeExchangesReturnPath(`/e/${slug}/journal`);
  }
  return sanitizeExchangesReturnPath(`/e/${slug}/echanges`);
}
