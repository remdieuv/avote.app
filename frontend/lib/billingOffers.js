/**
 * Lot 4.1 — lecture catalogue tarifaire (API `/billing/packs`).
 * Les constantes participantPacks restent un fallback d’affichage transition.
 */

import { adminFetch, apiBaseBrowser, API_URL } from "./config.js";
import {
  PARTICIPANT_PACK_SIZES,
  PARTICIPANT_PACKS,
} from "./participantPacks.js";
import {
  FREE_OFFER_LABEL,
  FREE_OFFER_PRICE_LABEL,
  FREE_PARTICIPANTS_LIMIT,
} from "./freeOffer.js";

/**
 * @typedef {{
 *   pack: number | null;
 *   capacity: number;
 *   label: string;
 *   priceLabel: string;
 *   eurosTtc: number;
 *   amountTtcCents: number;
 *   kind: string;
 *   code: string;
 *   priceConfigured?: boolean;
 * }} BillingOffer
 */

/**
 * Fallback local (transition) — aligné grille lancement.
 * @param {"FREE"|"ACTIVATION"|"TOPUP"|Array<"FREE"|"ACTIVATION"|"TOPUP">} kind
 * @returns {BillingOffer[]}
 */
export function bootstrapBillingOffers(kind = ["FREE", "ACTIVATION"]) {
  const kinds = Array.isArray(kind) ? kind : [kind];
  /** @type {BillingOffer[]} */
  const out = [];
  if (kinds.includes("FREE")) {
    out.push({
      pack: null,
      capacity: FREE_PARTICIPANTS_LIMIT,
      label: FREE_OFFER_LABEL,
      priceLabel: FREE_OFFER_PRICE_LABEL,
      eurosTtc: 0,
      amountTtcCents: 0,
      kind: "FREE",
      code: "FREE",
      priceConfigured: true,
    });
  }
  if (kinds.includes("ACTIVATION") || kinds.includes("TOPUP")) {
    const offerKind = kinds.includes("TOPUP") && !kinds.includes("ACTIVATION")
      ? "TOPUP"
      : "ACTIVATION";
    for (const size of PARTICIPANT_PACK_SIZES) {
      const meta = PARTICIPANT_PACKS[size];
      out.push({
        pack: size,
        capacity: size,
        label:
          offerKind === "TOPUP" ? `Recharge — ${meta.label}` : meta.label,
        priceLabel: meta.priceLabel,
        eurosTtc: meta.eurosTtc,
        amountTtcCents: Math.round(meta.eurosTtc * 100),
        kind: offerKind,
        code: `${offerKind === "TOPUP" ? "TOPUP" : "ACT"}_${size}`,
        priceConfigured: true,
      });
    }
  }
  return out;
}

/**
 * @param {unknown} raw
 * @returns {BillingOffer | null}
 */
function normalizeOffer(raw) {
  if (!raw || typeof raw !== "object") return null;
  const kind = String(/** @type {any} */ (raw).kind || "").toUpperCase();
  const capacity = Math.trunc(Number(/** @type {any} */ (raw).capacity));
  if (!Number.isFinite(capacity) || capacity <= 0) return null;
  const packRaw = /** @type {any} */ (raw).pack;
  const pack =
    packRaw == null || kind === "FREE"
      ? null
      : Math.trunc(Number(packRaw));
  const amountTtcCents = Math.max(
    0,
    Math.trunc(Number(/** @type {any} */ (raw).amountTtcCents) || 0),
  );
  const eurosTtc =
    typeof /** @type {any} */ (raw).eurosTtc === "number"
      ? /** @type {any} */ (raw).eurosTtc
      : amountTtcCents / 100;
  const priceLabel =
    typeof /** @type {any} */ (raw).priceLabel === "string" &&
    /** @type {any} */ (raw).priceLabel.trim()
      ? /** @type {any} */ (raw).priceLabel.trim()
      : eurosTtc === 0
        ? "0 €"
        : `${String(eurosTtc).replace(".", ",")} €`;
  return {
    pack,
    capacity,
    label: String(/** @type {any} */ (raw).label || "").trim() || `${capacity}`,
    priceLabel,
    eurosTtc,
    amountTtcCents,
    kind: kind || "ACTIVATION",
    code: String(/** @type {any} */ (raw).code || ""),
    priceConfigured: Boolean(/** @type {any} */ (raw).priceConfigured),
  };
}

/**
 * @param {string} [kindQuery]
 * @param {{ ssr?: boolean }} [opts]
 * @returns {Promise<{ offers: BillingOffer[]; packs: BillingOffer[]; ok: boolean }>}
 */
export async function fetchBillingOffers(kindQuery = "", opts = {}) {
  const q = kindQuery ? `?kind=${encodeURIComponent(kindQuery)}` : "";
  const base = opts.ssr ? API_URL : apiBaseBrowser();
  try {
    const res = opts.ssr
      ? await fetch(`${base.replace(/\/$/, "")}/billing/packs${q}`, {
          cache: "no-store",
        })
      : await adminFetch(`${base}/billing/packs${q}`, { cache: "no-store" });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) {
      return {
        offers: bootstrapBillingOffers(
          kindQuery === "TOPUP" ? "TOPUP" : ["FREE", "ACTIVATION"],
        ),
        packs: bootstrapBillingOffers("ACTIVATION").filter((o) => o.pack != null),
        ok: false,
      };
    }
    const offersRaw = Array.isArray(body?.offers) ? body.offers : [];
    const packsRaw = Array.isArray(body?.packs) ? body.packs : [];
    const offers = offersRaw.map(normalizeOffer).filter(Boolean);
    const packs = packsRaw.map(normalizeOffer).filter(Boolean);
    if (!offers.length && !packs.length) {
      return {
        offers: bootstrapBillingOffers(
          kindQuery === "TOPUP" ? "TOPUP" : ["FREE", "ACTIVATION"],
        ),
        packs: bootstrapBillingOffers("ACTIVATION").filter((o) => o.pack != null),
        ok: false,
      };
    }
    return {
      offers: /** @type {BillingOffer[]} */ (offers),
      packs: /** @type {BillingOffer[]} */ (
        packs.length
          ? packs
          : offers.filter((o) => o && o.kind === "ACTIVATION" && o.pack != null)
      ),
      ok: true,
    };
  } catch {
    return {
      offers: bootstrapBillingOffers(
        kindQuery === "TOPUP" ? "TOPUP" : ["FREE", "ACTIVATION"],
      ),
      packs: bootstrapBillingOffers("ACTIVATION").filter((o) => o.pack != null),
      ok: false,
    };
  }
}

/**
 * @param {BillingOffer[] | null | undefined} offers
 * @param {number} size
 */
export function offerMetaForPack(offers, size) {
  const list = Array.isArray(offers) ? offers : [];
  const hit = list.find((o) => Number(o.pack) === Number(size));
  if (hit) return hit;
  const boot = PARTICIPANT_PACKS[/** @type {50|100|250|500|1000} */ (size)];
  if (!boot) return null;
  return {
    pack: size,
    capacity: size,
    label: boot.label,
    priceLabel: boot.priceLabel,
    eurosTtc: boot.eurosTtc,
    amountTtcCents: Math.round(Number(boot.eurosTtc) * 100),
    kind: "ACTIVATION",
    code: `ACT_${size}`,
    priceConfigured: true,
  };
}
