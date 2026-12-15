"use client";

import { useEffect, useState } from "react";
import { CheckoutEventButton } from "@/components/billing/CheckoutEventButton";
import {
  ACCOUNT_CARD,
  ACCOUNT_CARD_TITLE,
} from "@/components/account/AccountShell";
import {
  computeActivationBalance,
  formatDisponibles,
} from "@/lib/activationBalance";
import { adminFetch, apiBaseBrowser } from "@/lib/config";
import {
  bootstrapBillingOffers,
  fetchBillingOffers,
  offerMetaForPack,
} from "@/lib/billingOffers";
import { PARTICIPANT_PACK_SIZES } from "@/lib/participantPacks";
import {
  ACCOUNT_ACTIVATIONS_INTRO,
  getAccountActivationExplain,
} from "@/lib/testModeActivationCopy";

const PLAN_BTN_PRIMARY = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  width: "100%",
  minHeight: "46px",
  padding: "0.72rem 1rem",
  borderRadius: "12px",
  border: "1px solid #7c3aed",
  background: "linear-gradient(180deg, #8b5cf6 0%, #7c3aed 58%, #6d28d9 100%)",
  color: "#fff",
  fontWeight: 850,
  fontSize: "0.9rem",
  textDecoration: "none",
  boxShadow: "0 12px 24px rgba(124,58,237,0.26)",
};

const PLAN_BTN_SECONDARY = {
  ...PLAN_BTN_PRIMARY,
  border: "1px solid #d8b4fe",
  background: "#fff",
  color: "#5b21b6",
  boxShadow: "none",
};

/** Stock + achat packs (logique métier inchangée). */
export function AccountActivationsPanel() {
  const [eventCredits, setEventCredits] = useState(/** @type {number | null} */ (null));
  const [activationsAvailable, setActivationsAvailable] = useState(
    /** @type {Record<string, number> | null} */ (null),
  );
  const [packOffers, setPackOffers] = useState(() =>
    bootstrapBillingOffers("ACTIVATION").filter((o) => o.pack != null),
  );

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [meRes, catalog] = await Promise.all([
          adminFetch(`${apiBaseBrowser()}/auth/me`, { cache: "no-store" }),
          fetchBillingOffers("ACTIVATION"),
        ]);
        if (!cancelled && catalog.packs?.length) {
          setPackOffers(catalog.packs);
        }
        const body = await meRes.json().catch(() => ({}));
        if (!meRes.ok || cancelled) return;
        const raw =
          typeof body?.eventCredits === "number"
            ? body.eventCredits
            : typeof body?.user?.eventCredits === "number"
              ? body.user.eventCredits
              : null;
        if (!cancelled) {
          setEventCredits(raw == null ? null : Math.max(0, Number(raw)));
          const avail =
            body?.activationsByPack ??
            body?.activationsAvailable ??
            body?.user?.activationsByPack ??
            body?.user?.activationsAvailable ??
            null;
          if (avail && typeof avail === "object") {
            /** @type {Record<string, number>} */
            const next = {};
            for (const size of PARTICIPANT_PACK_SIZES) {
              const n = Number(avail[String(size)]);
              next[String(size)] = Number.isFinite(n)
                ? Math.max(0, Math.trunc(n))
                : 0;
            }
            if (Object.values(next).every((n) => n === 0)) {
              const funRaw = Number(avail.FUN);
              const eventRaw = Number(avail.EVENT);
              if (Number.isFinite(funRaw) && funRaw > 0) {
                next["100"] = Math.trunc(funRaw);
              }
              if (Number.isFinite(eventRaw) && eventRaw > 0) {
                next["500"] = Math.trunc(eventRaw);
              }
            }
            setActivationsAvailable(next);
          } else {
            setActivationsAvailable(null);
          }
        }
      } catch {
        if (!cancelled) {
          setEventCredits(null);
          setActivationsAvailable(null);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const balance = computeActivationBalance(eventCredits, activationsAvailable);
  const {
    byPack,
    legacyCredits,
    totalAvailable,
    typedLoaded: activationsLoaded,
  } = balance;
  const hasNoActivation =
    activationsLoaded && totalAvailable !== null && totalAvailable === 0;
  const activationExplain = getAccountActivationExplain({
    hasActivation: hasNoActivation ? false : activationsLoaded ? true : null,
  });

  return (
    <article style={ACCOUNT_CARD} id="account-activations-panel">
      <h2 style={ACCOUNT_CARD_TITLE}>Packs participants</h2>
      <div
        style={{
          margin: "0 0 0.45rem",
          display: "grid",
          gap: "0.35rem",
          fontSize: "0.86rem",
          fontWeight: 800,
        }}
      >
        <p
          style={{
            margin: 0,
            color: hasNoActivation ? "#1e3a5f" : "#0f172a",
            padding: "0.38rem 0.48rem",
            borderRadius: "9px",
            border: hasNoActivation ? "1px solid #bfdbfe" : "1px solid #e2e8f0",
            background: hasNoActivation ? "#eff6ff" : "#f8fafc",
          }}
        >
          {!activationsLoaded
            ? "Activations en cours de chargement..."
            : activationExplain.title}
        </p>
        {activationsLoaded && hasNoActivation ? (
          <p
            style={{
              margin: 0,
              color: "#475569",
              padding: "0 0.48rem",
              fontSize: "0.82rem",
              fontWeight: 600,
              lineHeight: 1.45,
            }}
          >
            {activationExplain.body}
          </p>
        ) : null}
        {activationsLoaded && !hasNoActivation ? (
          <>
            {PARTICIPANT_PACK_SIZES.map((size) => {
              const n = Number(byPack?.[String(size)] || 0);
              if (n <= 0) return null;
              const meta = offerMetaForPack(packOffers, size);
              return (
                <p
                  key={size}
                  style={{ margin: 0, color: "#334155", padding: "0 0.48rem" }}
                >
                  <span style={{ color: "#64748b", fontWeight: 700 }}>
                    {meta?.label || `${size} participants`} :{" "}
                  </span>
                  {formatDisponibles(n)}
                </p>
              );
            })}
            {legacyCredits > 0 ? (
              <p style={{ margin: 0, color: "#334155", padding: "0 0.48rem" }}>
                <span style={{ color: "#64748b", fontWeight: 700 }}>
                  Crédits non typés :{" "}
                </span>
                {formatDisponibles(legacyCredits)}
              </p>
            ) : null}
          </>
        ) : null}
      </div>
      <p
        style={{
          margin: "0 0 0.85rem",
          color: "#64748b",
          fontSize: "0.86rem",
          fontWeight: 700,
        }}
      >
        {activationsLoaded
          ? ACCOUNT_ACTIVATIONS_INTRO
          : "Choisissez un pack selon votre événement."}
      </p>
      <div className="account-plan-grid">
        {PARTICIPANT_PACK_SIZES.map((size, index) => {
          const meta = offerMetaForPack(packOffers, size);
          const featured = size === 250 || size === 500;
          return (
            <div
              key={size}
              className={
                featured
                  ? "account-plan-card account-plan-card-featured"
                  : "account-plan-card"
              }
            >
              <p className="account-plan-name">
                {meta?.label || `${size} participants`} — {meta?.priceLabel || ""}
              </p>
              <p className="account-plan-detail">
                Toutes fonctionnalités • paiement unique
              </p>
              <div className="buy-activation-cta">
                <CheckoutEventButton
                  pack={size}
                  unitAmountTtcCents={meta?.amountTtcCents}
                  unitPriceLabel={meta?.priceLabel}
                  label={`Acheter`}
                  style={
                    featured || index === 2 ? PLAN_BTN_PRIMARY : PLAN_BTN_SECONDARY
                  }
                />
              </div>
            </div>
          );
        })}
      </div>
      <p
        style={{
          margin: "0.55rem 0 0",
          color: "#64748b",
          fontSize: "0.8rem",
          fontWeight: 700,
        }}
      >
        Paiement sécurisé • Sans abonnement
      </p>
      <style>{`
        #account-activations-panel .account-plan-grid {
          display: grid;
          grid-template-columns: 1fr;
          gap: 0.75rem;
        }
        #account-activations-panel .account-plan-card {
          border: 1px solid #e2e8f0;
          border-radius: 12px;
          background: linear-gradient(180deg, #ffffff 0%, #f8fafc 100%);
          padding: 0.85rem 0.9rem;
        }
        #account-activations-panel .account-plan-card-featured {
          border-color: #c4b5fd;
          background:
            radial-gradient(220px 120px at 90% -16%, rgba(196, 181, 253, 0.28), transparent 60%),
            linear-gradient(160deg, #ffffff 0%, #faf5ff 100%);
        }
        #account-activations-panel .account-plan-name {
          margin: 0;
          font-size: 0.95rem;
          font-weight: 850;
          color: #0f172a;
        }
        #account-activations-panel .account-plan-detail {
          margin: 0.28rem 0 0.72rem;
          font-size: 0.82rem;
          font-weight: 700;
          color: #64748b;
        }
        @media (min-width: 640px) {
          #account-activations-panel .account-plan-grid {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }
        }
      `}</style>
    </article>
  );
}
