"use client";

import { useEffect, useState } from "react";
import {
  ACCOUNT_CARD,
  ACCOUNT_CARD_TITLE,
} from "@/components/account/AccountShell";
import { adminFetch, apiBaseBrowser } from "@/lib/config";

/**
 * Historique paiements existant (sans PDF / factures inventées).
 * Affiche credits tel que stocké (0 autorisé — pas de Math.max(1)).
 */
export function AccountPurchasesPanel() {
  const [payments, setPayments] = useState(
    /** @type {{ id: string; amount: number; credits: number; createdAt: string }[] | null} */ (
      null
    ),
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
          .map((x) => ({
            id: String(x?.id || ""),
            amount: Number(x?.amount || 0),
            credits: Number(x?.credits),
            createdAt: String(x?.createdAt || ""),
          }))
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
        Historique des paiements enregistrés. Les factures PDF automatiques
        arriveront dans un prochain lot — aucun document inventé ici.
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
                const credits = Number(p.credits);
                const label =
                  credits > 0
                    ? `${credits} activation${credits > 1 ? "s" : ""}`
                    : "Paiement hors activation";
                return (
                  <div
                    key={p.id}
                    style={{
                      border: "1px solid #e6ebf3",
                      borderRadius: "12px",
                      background: "#f8fafc",
                      padding: "0.7rem 0.75rem",
                    }}
                  >
                    <div
                      style={{
                        fontSize: "0.76rem",
                        fontWeight: 700,
                        color: "#64748b",
                      }}
                    >
                      {new Date(p.createdAt).toLocaleDateString("fr-FR")}
                    </div>
                    <div
                      style={{
                        marginTop: "0.22rem",
                        fontSize: "0.83rem",
                        color: "#334155",
                        fontWeight: 700,
                      }}
                    >
                      {label}
                    </div>
                    <div
                      style={{
                        marginTop: "0.16rem",
                        fontSize: "0.95rem",
                        color: "#0f172a",
                        fontWeight: 850,
                      }}
                    >
                      {new Intl.NumberFormat("fr-FR", {
                        style: "currency",
                        currency: "EUR",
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
        @media (min-width: 980px) {
          #account-purchases-panel .account-payments-grid {
            grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
          }
        }
      `}</style>
    </article>
  );
}
