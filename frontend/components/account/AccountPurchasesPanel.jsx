"use client";

import { useEffect, useState } from "react";
import {
  ACCOUNT_CARD,
  ACCOUNT_CARD_TITLE,
} from "@/components/account/AccountShell";
import { adminFetch, apiBaseBrowser } from "@/lib/config";

/**
 * @typedef {{
 *   id: string;
 *   amount: number;
 *   credits: number;
 *   createdAt: string;
 *   kind: string;
 *   quantity: number;
 *   packSize: number | null;
 *   capacity: number | null;
 *   currency: string;
 *   status: string;
 *   eventId: string | null;
 *   eventTitle: string | null;
 *   paymentRef: string | null;
 * }} PurchaseRow
 */

/** @param {string} kind */
function purchaseTypeLabel(kind) {
  if (kind === "topup") return "Recharge capacité";
  if (kind === "activation") return "Achat activations";
  return "Paiement";
}

/** @param {PurchaseRow} p */
function packLine(p) {
  const n = Number(p.capacity ?? p.packSize);
  if (!Number.isFinite(n) || n <= 0) return null;
  return `Pack ${n} participants`;
}

/**
 * Historique paiements (snapshots Lot 4.2/4.3 — pas de tarifs catalogue actuels).
 * Pas de PDF / factures (Lot 4.4).
 */
export function AccountPurchasesPanel() {
  const [payments, setPayments] = useState(
    /** @type {PurchaseRow[] | null} */ (null),
  );
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await adminFetch(`${apiBaseBrowser()}/billing/payments`, {
          cache: "no-store",
        });
        const body = await res.json().catch(() => []);
        if (!res.ok || cancelled || !Array.isArray(body)) {
          if (!cancelled) {
            setPayments(null);
            setLoadError(true);
          }
          return;
        }
        const rows = body
          .map((x) => {
            const credits = Number(x?.credits);
            const kind = String(
              x?.kind || x?.purchaseType || (credits > 0 ? "activation" : "other"),
            );
            const qtyRaw = Number(x?.quantity);
            const quantity =
              Number.isFinite(qtyRaw) && qtyRaw > 0
                ? Math.trunc(qtyRaw)
                : Math.max(0, credits) || 1;
            return {
              id: String(x?.id || ""),
              amount: Number(x?.amount || 0),
              credits: Number.isFinite(credits) ? credits : 0,
              createdAt: String(x?.createdAt || ""),
              kind,
              quantity,
              packSize:
                x?.packSize == null ? null : Number(x.packSize) || null,
              capacity:
                x?.capacity == null ? null : Number(x.capacity) || null,
              currency: String(x?.currency || "EUR"),
              status: String(x?.status || "paid"),
              eventId: x?.eventId ? String(x.eventId) : null,
              eventTitle: x?.eventTitle ? String(x.eventTitle) : null,
              paymentRef: x?.paymentRef ? String(x.paymentRef) : null,
            };
          })
          .filter((x) => x.id && x.createdAt && Number.isFinite(x.credits));
        if (!cancelled) {
          setPayments(rows);
          setLoadError(false);
        }
      } catch {
        if (!cancelled) {
          setPayments(null);
          setLoadError(true);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const totalCreditsBought =
    payments == null
      ? null
      : payments.reduce((sum, p) => sum + Math.max(0, Number(p.credits || 0)), 0);

  return (
    <article style={ACCOUNT_CARD} id="account-purchases-panel">
      <h2 style={ACCOUNT_CARD_TITLE}>Achats et factures</h2>
      <p
        style={{
          margin: "0 0 0.65rem",
          color: "#64748b",
          fontSize: "0.82rem",
          fontWeight: 600,
          lineHeight: 1.45,
        }}
      >
        Retrouvez l'historique de vos achats et paiements.
      </p>
      {loadError || payments == null ? (
        <p style={{ margin: 0, color: "#64748b", fontSize: "0.86rem", fontWeight: 600 }}>
          {loadError
            ? "Historique temporairement indisponible."
            : "Chargement…"}
        </p>
      ) : (
        <>
          {totalCreditsBought != null && totalCreditsBought > 0 ? (
            <p
              style={{
                margin: "0 0 0.6rem",
                color: "#334155",
                fontSize: "0.84rem",
                fontWeight: 800,
              }}
            >
              Total activations achetées : {totalCreditsBought}
            </p>
          ) : null}
          {payments.length === 0 ? (
            <p
              style={{
                margin: 0,
                color: "#64748b",
                fontSize: "0.86rem",
                fontWeight: 600,
              }}
            >
              Aucun achat pour le moment.
            </p>
          ) : (
            <div className="account-payments-grid">
              {payments.map((p) => {
                const pack = packLine(p);
                const currency = (p.currency || "EUR").toUpperCase();
                return (
                  <div
                    key={p.id}
                    className={
                      p.kind === "topup"
                        ? "account-payment-card account-payment-card-topup"
                        : "account-payment-card"
                    }
                  >
                    <div className="account-payment-date">
                      {new Date(p.createdAt).toLocaleDateString("fr-FR")}
                    </div>
                    <div className="account-payment-type">
                      {purchaseTypeLabel(p.kind)}
                      <span className="account-payment-status">
                        {p.status === "paid" ? "Payé" : p.status}
                      </span>
                    </div>
                    {pack ? (
                      <div className="account-payment-pack">
                        {pack}
                        {p.kind === "activation" || Number(p.credits) > 0
                          ? ` · ×${p.quantity}`
                          : ""}
                      </div>
                    ) : Number(p.credits) > 0 ? (
                      <div className="account-payment-pack">
                        {p.credits} activation{p.credits > 1 ? "s" : ""}
                      </div>
                    ) : null}
                    {p.eventTitle ? (
                      <div className="account-payment-event">
                        Événement : {p.eventTitle}
                      </div>
                    ) : null}
                    <div className="account-payment-amount">
                      {new Intl.NumberFormat("fr-FR", {
                        style: "currency",
                        currency:
                          currency === "EUR" || currency.length === 3
                            ? currency
                            : "EUR",
                      }).format(Math.max(0, Number(p.amount || 0)) / 100)}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}
      <style>{`
        #account-purchases-panel .account-payments-grid {
          display: grid;
          grid-template-columns: minmax(0, 1fr);
          gap: 0.6rem;
        }
        #account-purchases-panel .account-payment-card {
          border: 1px solid #e6ebf3;
          border-radius: 12px;
          background: #f8fafc;
          padding: 0.7rem 0.75rem;
        }
        #account-purchases-panel .account-payment-card-topup {
          border-color: #fde68a;
          background: linear-gradient(180deg, #fffbeb 0%, #fefce8 100%);
        }
        #account-purchases-panel .account-payment-date {
          font-size: 0.76rem;
          font-weight: 700;
          color: #64748b;
        }
        #account-purchases-panel .account-payment-type {
          margin-top: 0.22rem;
          font-size: 0.83rem;
          color: #334155;
          font-weight: 750;
          display: flex;
          flex-wrap: wrap;
          gap: 0.35rem 0.55rem;
          align-items: center;
        }
        #account-purchases-panel .account-payment-status {
          font-size: 0.7rem;
          font-weight: 800;
          color: #166534;
          background: #ecfdf5;
          border: 1px solid #a7f3d0;
          border-radius: 999px;
          padding: 0.1rem 0.45rem;
        }
        #account-purchases-panel .account-payment-pack {
          margin-top: 0.2rem;
          font-size: 0.8rem;
          font-weight: 700;
          color: #475569;
        }
        #account-purchases-panel .account-payment-event {
          margin-top: 0.18rem;
          font-size: 0.78rem;
          font-weight: 650;
          color: #64748b;
        }
        #account-purchases-panel .account-payment-amount {
          margin-top: 0.28rem;
          font-size: 0.95rem;
          color: #0f172a;
          font-weight: 850;
        }
        @media (min-width: 980px) {
          #account-purchases-panel .account-payments-grid {
            grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
          }
        }
      `}</style>
    </article>
  );
}
