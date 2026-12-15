/**
 * Lot 4.2 bis — conserver pack + quantité lors d’une redirection login
 * (visiteur non connecté / session expirée).
 */

import {
  CHECKOUT_QTY_MIN,
  clampCheckoutQuantity,
} from "./checkoutQuantity.js";
import { parseParticipantPackSize } from "./participantPacks.js";

export const CHECKOUT_AUTH_INTENT_KEY = "avote.checkout.intent";

/**
 * @param {unknown} path
 * @returns {string}
 */
export function sanitizeCheckoutReturnPath(path) {
  const raw = String(path || "").trim();
  if (!raw.startsWith("/") || raw.startsWith("//")) return "/pricing";
  // Évite les URLs login/register en boucle.
  if (raw.startsWith("/login") || raw.startsWith("/register")) return "/pricing";
  return raw.split("?")[0] || "/pricing";
}

/**
 * @param {{
 *   pack: number;
 *   quantity: number;
 *   returnPath?: string;
 * }} opts
 */
export function buildCheckoutLoginHref(opts) {
  const pack = parseParticipantPackSize(opts.pack);
  const quantity = clampCheckoutQuantity(opts.quantity);
  const returnPath = sanitizeCheckoutReturnPath(opts.returnPath);
  if (!pack) {
    return `/login?next=${encodeURIComponent(returnPath)}`;
  }
  const next = `${returnPath}?pack=${pack}&qty=${quantity}&buy=1`;
  return `/login?next=${encodeURIComponent(next)}`;
}

/**
 * Persiste l’intention d’achat (sessionStorage) — complément à `next` URL.
 * @param {{
 *   pack: number;
 *   quantity: number;
 *   returnPath?: string;
 * }} opts
 */
export function saveCheckoutAuthIntent(opts) {
  if (typeof window === "undefined") return;
  const pack = parseParticipantPackSize(opts.pack);
  if (!pack) return;
  const quantity = clampCheckoutQuantity(opts.quantity);
  const returnPath = sanitizeCheckoutReturnPath(opts.returnPath);
  try {
    window.sessionStorage.setItem(
      CHECKOUT_AUTH_INTENT_KEY,
      JSON.stringify({
        pack,
        quantity,
        returnPath,
        savedAt: Date.now(),
      }),
    );
  } catch {
    /* private mode / quota — next URL reste la source */
  }
}

/**
 * @returns {{ pack: number; quantity: number; returnPath: string } | null}
 */
export function readCheckoutAuthIntent() {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(CHECKOUT_AUTH_INTENT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    const pack = parseParticipantPackSize(parsed?.pack);
    if (!pack) return null;
    return {
      pack,
      quantity: clampCheckoutQuantity(parsed?.quantity ?? CHECKOUT_QTY_MIN),
      returnPath: sanitizeCheckoutReturnPath(parsed?.returnPath),
    };
  } catch {
    return null;
  }
}

/**
 * Lit et efface l’intention stockée.
 * @returns {{ pack: number; quantity: number; returnPath: string } | null}
 */
export function consumeCheckoutAuthIntent() {
  const intent = readCheckoutAuthIntent();
  if (typeof window !== "undefined") {
    try {
      window.sessionStorage.removeItem(CHECKOUT_AUTH_INTENT_KEY);
    } catch {
      /* ignore */
    }
  }
  return intent;
}

/**
 * Fusionne query URL + intent session pour un pack donné.
 * @param {{
 *   pack: number | null;
 *   searchParams?: URLSearchParams | null;
 *   consumeStorage?: boolean;
 * }} opts
 * @returns {{ quantity: number; autoBuy: boolean } | null}
 */
export function resolveCheckoutResumeForPack(opts) {
  const pack = parseParticipantPackSize(opts.pack);
  if (!pack) return null;

  const sp = opts.searchParams;
  const urlPack = parseParticipantPackSize(sp?.get?.("pack"));
  const urlQtyRaw = sp?.get?.("qty") ?? sp?.get?.("quantity");
  const urlBuy = sp?.get?.("buy") === "1" || sp?.get?.("buy") === "true";

  if (urlPack === pack && urlQtyRaw != null && urlQtyRaw !== "") {
    return {
      quantity: clampCheckoutQuantity(urlQtyRaw),
      autoBuy: urlBuy,
    };
  }

  const intent = opts.consumeStorage
    ? consumeCheckoutAuthIntent()
    : readCheckoutAuthIntent();
  if (intent && intent.pack === pack) {
    return {
      quantity: intent.quantity,
      autoBuy: true,
    };
  }
  return null;
}
