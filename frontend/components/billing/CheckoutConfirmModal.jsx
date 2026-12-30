"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { CgvAcceptanceFields } from "@/components/legal/CgvAcceptanceFields";
import { CheckoutPrecontractualNotice } from "@/components/billing/CheckoutPrecontractualNotice";

const overlayStyle = {
  position: "fixed",
  inset: 0,
  zIndex: 10020,
  background: "rgba(15, 23, 42, 0.48)",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  padding: "1rem",
  boxSizing: "border-box",
};

const panelStyle = {
  width: "100%",
  maxWidth: "28rem",
  maxHeight: "min(92vh, 40rem)",
  overflowY: "auto",
  borderRadius: "16px",
  background: "#fff",
  border: "1px solid #ddd6fe",
  boxShadow: "0 24px 60px rgba(76, 29, 149, 0.22)",
  padding: "1.15rem 1.2rem 1.2rem",
};

const rowStyle = {
  display: "flex",
  justifyContent: "space-between",
  gap: "0.75rem",
  fontSize: "0.86rem",
  color: "#334155",
  lineHeight: 1.4,
};

const payBtnStyle = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  width: "100%",
  minHeight: "46px",
  padding: "0.75rem 1.1rem",
  borderRadius: "10px",
  border: "1px solid #6d28d9",
  background: "linear-gradient(180deg, #8b5cf6 0%, #7c3aed 55%, #6d28d9 100%)",
  color: "#fff",
  fontSize: "0.95rem",
  fontWeight: 800,
  boxShadow: "0 10px 24px rgba(109, 40, 217, 0.2)",
};

/**
 * Modale unique de confirmation avant Stripe Checkout.
 * Case CGV obligatoire et non précochée.
 */
export function CheckoutConfirmModal({
  open,
  title = "Confirmer la commande",
  offerLabel,
  packSize,
  quantity = 1,
  unitPriceLabel,
  totalPriceLabel,
  cgvAccepted,
  onCgvAcceptedChange,
  onClose,
  onConfirm,
  loading = false,
  error = "",
  idPrefix = "cgv-checkout",
}) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!open) return undefined;
    function onKey(ev) {
      if (ev.key === "Escape" && !loading) onClose?.();
    }
    window.addEventListener("keydown", onKey);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = previousOverflow;
    };
  }, [open, loading, onClose]);

  if (!open || !mounted) return null;

  const payLabel = totalPriceLabel
    ? `Commander et payer ${totalPriceLabel}`
    : "Commander et payer";
  const canPay = Boolean(cgvAccepted) && !loading;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={`${idPrefix}-title`}
      style={overlayStyle}
      onClick={(e) => {
        if (e.target === e.currentTarget && !loading) onClose?.();
      }}
    >
      <div style={panelStyle}>
        <h3
          id={`${idPrefix}-title`}
          style={{
            margin: 0,
            fontSize: "1.08rem",
            fontWeight: 850,
            color: "#0f172a",
            letterSpacing: "-0.02em",
          }}
        >
          {title}
        </h3>

        <div
          style={{
            marginTop: "0.9rem",
            display: "grid",
            gap: "0.42rem",
            padding: "0.8rem 0.85rem",
            borderRadius: "12px",
            border: "1px solid #ede9fe",
            background: "linear-gradient(180deg, #ffffff 0%, #faf8ff 100%)",
          }}
        >
          <div style={rowStyle}>
            <span>Offre sélectionnée</span>
            <strong style={{ color: "#0f172a", textAlign: "right" }}>
              {offerLabel}
            </strong>
          </div>
          <div style={rowStyle}>
            <span>Participants par activation</span>
            <strong style={{ color: "#0f172a" }}>{packSize}</strong>
          </div>
          <div style={rowStyle}>
            <span>Quantité</span>
            <strong style={{ color: "#0f172a" }}>{quantity}</strong>
          </div>
          <div style={rowStyle}>
            <span>Prix unitaire</span>
            <strong style={{ color: "#0f172a" }}>{unitPriceLabel}</strong>
          </div>
          <div
            style={{
              ...rowStyle,
              marginTop: "0.2rem",
              paddingTop: "0.45rem",
              borderTop: "1px solid #ede9fe",
              fontSize: "0.95rem",
            }}
          >
            <span style={{ fontWeight: 800, color: "#0f172a" }}>Montant total</span>
            <strong style={{ color: "#5b21b6" }}>{totalPriceLabel}</strong>
          </div>
        </div>

        <CheckoutPrecontractualNotice compact />

        <div style={{ marginTop: "0.85rem" }}>
          <CgvAcceptanceFields
            idPrefix={idPrefix}
            checked={cgvAccepted}
            onCheckedChange={onCgvAcceptedChange}
          />
        </div>

        <button
          type="button"
          onClick={onConfirm}
          disabled={!canPay}
          style={{
            ...payBtnStyle,
            marginTop: "0.95rem",
            cursor: canPay ? "pointer" : "not-allowed",
            opacity: canPay ? 1 : 0.55,
          }}
        >
          {loading ? "Redirection..." : payLabel}
        </button>
        <p
          style={{
            margin: "0.5rem 0 0",
            textAlign: "center",
            fontSize: "0.76rem",
            fontWeight: 700,
            color: "#64748b",
          }}
        >
          Paiement sécurisé par Stripe
        </p>
        {error ? (
          <p
            role="alert"
            style={{
              margin: "0.5rem 0 0",
              fontSize: "0.78rem",
              fontWeight: 700,
              color: "#b91c1c",
              textAlign: "center",
            }}
          >
            {error}
          </p>
        ) : null}
        <button
          type="button"
          disabled={loading}
          onClick={onClose}
          style={{
            marginTop: "0.7rem",
            width: "100%",
            padding: "0.4rem 0.65rem",
            border: "none",
            background: "transparent",
            color: "#64748b",
            fontSize: "0.82rem",
            fontWeight: 700,
            cursor: loading ? "not-allowed" : "pointer",
          }}
        >
          Annuler
        </button>
      </div>
    </div>,
    document.body,
  );
}
