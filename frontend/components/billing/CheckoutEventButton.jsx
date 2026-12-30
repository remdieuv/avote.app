"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { adminFetch, apiBaseBrowser } from "@/lib/config";
import {
  buildCheckoutLoginHref,
  consumeCheckoutAuthIntent,
  resolveCheckoutResumeForPack,
  saveCheckoutAuthIntent,
} from "@/lib/checkoutAuthIntent";
import { parseParticipantPackSize } from "@/lib/participantPacks";
import {
  CHECKOUT_QTY_MAX,
  CHECKOUT_QTY_MIN,
  clampCheckoutQuantity,
  formatEurosFromCents,
  totalAmountTtcCents,
} from "@/lib/checkoutQuantity";
import { CURRENT_CGV_VERSION } from "@/lib/cgvAcceptance";
import { CheckoutConfirmModal } from "@/components/billing/CheckoutConfirmModal";

/**
 * Achat activations (qty ≥ 1). Prix unitaire = catalogue API (centimes).
 * Clic → modale de confirmation + CGV, puis Stripe Checkout.
 * Visiteur non connecté / session expirée → login (pack+qty conservés).
 * @param {{
 *   label: string;
 *   loadingLabel?: string;
 *   pack: 50 | 100 | 250 | 500 | 1000;
 *   unitAmountTtcCents?: number;
 *   unitPriceLabel?: string;
 *   showQuantity?: boolean;
 *   style?: React.CSSProperties;
 *   className?: string;
 * }} props
 */
export function CheckoutEventButton({
  label,
  loadingLabel = "Redirection...",
  pack: packProp,
  unitAmountTtcCents: unitCentsProp,
  unitPriceLabel,
  showQuantity = true,
  style,
  className,
}) {
  const pathname = usePathname() || "/pricing";
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [quantity, setQuantity] = useState(CHECKOUT_QTY_MIN);
  const [modalOpen, setModalOpen] = useState(false);
  const [cgvAccepted, setCgvAccepted] = useState(false);
  const pack = parseParticipantPackSize(packProp);
  const resumeDoneRef = useRef(false);

  const unitCents = useMemo(() => {
    const n = Math.trunc(Number(unitCentsProp));
    return Number.isFinite(n) && n > 0 ? n : 0;
  }, [unitCentsProp]);

  const totalCents = totalAmountTtcCents(unitCents, quantity);
  const unitLabel =
    unitPriceLabel ||
    (unitCents > 0 ? formatEurosFromCents(unitCents) : "");
  const totalLabel = unitCents > 0 ? formatEurosFromCents(totalCents) : "";

  function redirectToLogin(qty) {
    const returnPath = pathname.startsWith("/admin/account")
      ? "/admin/account/activations"
      : pathname.startsWith("/pricing")
        ? "/pricing"
        : pathname || "/pricing";
    saveCheckoutAuthIntent({
      pack,
      quantity: qty,
      returnPath,
    });
    window.location.href = buildCheckoutLoginHref({
      pack,
      quantity: qty,
      returnPath,
    });
  }

  function openConfirmModal() {
    if (loading || !pack) {
      if (!pack) setError("Pack invalide.");
      return;
    }
    setError("");
    setCgvAccepted(false);
    setModalOpen(true);
  }

  function closeConfirmModal() {
    if (loading) return;
    setModalOpen(false);
    setCgvAccepted(false);
    setError("");
  }

  async function startCheckout(qty) {
    if (loading || !pack) return;
    if (!cgvAccepted) {
      setError("Veuillez accepter les Conditions générales de vente.");
      return;
    }
    setLoading(true);
    setError("");
    try {
      const res = await adminFetch(
        `${apiBaseBrowser()}/billing/create-checkout-session`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            pack,
            quantity: qty,
            cgvAccepted: true,
            cgvVersion: CURRENT_CGV_VERSION,
          }),
        },
      );
      const body = await res.json().catch(() => ({}));
      if (res.status === 401) {
        redirectToLogin(qty);
        return;
      }
      if (
        res.status === 503 &&
        (body?.error === "STRIPE_PRICE_MISSING" ||
          body?.error === "OFFER_PRICE_MISSING" ||
          body?.error === "STRIPE_PRICE_AMOUNT_MISMATCH")
      ) {
        throw new Error("PRICE_MISSING");
      }
      if (res.status === 400 && body?.error === "INVALID_QUANTITY") {
        throw new Error("INVALID_QUANTITY");
      }
      if (res.status === 400 && body?.error === "INVALID_PACK") {
        throw new Error("INVALID_PACK");
      }
      if (
        res.status === 400 &&
        (body?.error === "CGV_ACCEPTANCE_REQUIRED" ||
          body?.code === "CGV_ACCEPTANCE_REQUIRED")
      ) {
        throw new Error("CGV_ACCEPTANCE_REQUIRED");
      }
      if (!res.ok || typeof body?.url !== "string" || !body.url) {
        throw new Error("CHECKOUT_FAILED");
      }
      window.location.href = body.url;
    } catch (e) {
      const msg = e?.message;
      setError(
        msg === "PRICE_MISSING"
          ? "Paiement temporairement indisponible (configuration Stripe)."
          : msg === "INVALID_QUANTITY"
            ? `Quantité invalide (${CHECKOUT_QTY_MIN}–${CHECKOUT_QTY_MAX}).`
            : msg === "INVALID_PACK"
              ? "Offre invalide."
              : msg === "CGV_ACCEPTANCE_REQUIRED"
                ? "Veuillez accepter les Conditions générales de vente."
                : "Impossible de lancer le paiement. Réessayez.",
      );
      setLoading(false);
    }
  }

  async function handleConfirm() {
    if (loading) return;
    await startCheckout(clampCheckoutQuantity(quantity));
  }

  useEffect(() => {
    if (!pack || resumeDoneRef.current || typeof window === "undefined") return;
    const searchParams = new URLSearchParams(window.location.search);
    const resume = resolveCheckoutResumeForPack({
      pack,
      searchParams,
      consumeStorage: false,
    });
    if (!resume) return;
    resumeDoneRef.current = true;
    setQuantity(resume.quantity);
    if (resume.autoBuy) {
      consumeCheckoutAuthIntent();
      setCgvAccepted(false);
      setModalOpen(true);
    }
    // one-shot reprise post-login (pack+qty)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pack]);

  function bump(delta) {
    setQuantity((q) => clampCheckoutQuantity(q + delta));
  }

  return (
    <div style={{ width: "100%" }}>
      {showQuantity ? (
        <div
          className="checkout-qty-row"
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "0.55rem",
            marginBottom: "0.55rem",
            flexWrap: "wrap",
          }}
        >
          <label
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "0.35rem",
              fontSize: "0.78rem",
              fontWeight: 750,
              color: "#475569",
            }}
          >
            Quantité
            <span
              style={{
                display: "inline-flex",
                alignItems: "center",
                border: "1px solid #e2e8f0",
                borderRadius: "10px",
                overflow: "hidden",
                background: "#fff",
              }}
            >
              <button
                type="button"
                aria-label="Diminuer la quantité"
                disabled={loading || quantity <= CHECKOUT_QTY_MIN}
                onClick={() => bump(-1)}
                style={qtyBtnStyle}
              >
                −
              </button>
              <input
                type="number"
                inputMode="numeric"
                min={CHECKOUT_QTY_MIN}
                max={CHECKOUT_QTY_MAX}
                value={quantity}
                disabled={loading}
                onChange={(e) =>
                  setQuantity(clampCheckoutQuantity(e.target.value))
                }
                aria-label="Nombre d’activations"
                style={{
                  width: "2.6rem",
                  border: "none",
                  textAlign: "center",
                  fontWeight: 800,
                  fontSize: "0.88rem",
                  color: "#0f172a",
                  padding: "0.35rem 0",
                }}
              />
              <button
                type="button"
                aria-label="Augmenter la quantité"
                disabled={loading || quantity >= CHECKOUT_QTY_MAX}
                onClick={() => bump(1)}
                style={qtyBtnStyle}
              >
                +
              </button>
            </span>
          </label>
          {unitCents > 0 ? (
            <div
              style={{
                textAlign: "right",
                fontSize: "0.76rem",
                fontWeight: 700,
                color: "#64748b",
                lineHeight: 1.35,
              }}
            >
              <div>{unitLabel} / activation</div>
              <div
                style={{ color: "#0f172a", fontWeight: 850, fontSize: "0.88rem" }}
              >
                Total {totalLabel}
              </div>
            </div>
          ) : null}
        </div>
      ) : null}
      <button
        type="button"
        onClick={openConfirmModal}
        disabled={loading || !pack}
        style={{
          ...style,
          cursor: loading || !pack ? "not-allowed" : "pointer",
          opacity: loading ? 0.92 : 1,
          width: style?.width || "100%",
        }}
        className={className}
        aria-label={
          pack
            ? `${label} — ${quantity} activation${quantity > 1 ? "s" : ""}`
            : label
        }
      >
        {loading ? loadingLabel : label}
      </button>
      {error && !modalOpen ? (
        <p
          role="alert"
          style={{
            margin: "0.42rem 0 0",
            fontSize: "0.76rem",
            fontWeight: 700,
            color: "#b91c1c",
            textAlign: "center",
          }}
        >
          {error}
        </p>
      ) : null}
      <CheckoutConfirmModal
        open={modalOpen}
        offerLabel={pack ? `${pack} participants` : label}
        packSize={pack || ""}
        quantity={quantity}
        unitPriceLabel={unitLabel}
        totalPriceLabel={totalLabel}
        cgvAccepted={cgvAccepted}
        onCgvAcceptedChange={setCgvAccepted}
        onClose={closeConfirmModal}
        onConfirm={() => void handleConfirm()}
        loading={loading}
        error={error}
        idPrefix={`cgv-activation-${pack || "pack"}`}
      />
    </div>
  );
}

const qtyBtnStyle = {
  border: "none",
  background: "#f8fafc",
  color: "#334155",
  width: "2rem",
  height: "2rem",
  fontWeight: 900,
  fontSize: "1rem",
  cursor: "pointer",
  lineHeight: 1,
};
