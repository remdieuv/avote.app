"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { CheckoutEventButton } from "@/components/billing/CheckoutEventButton";
import {
  bootstrapBillingOffers,
  fetchBillingOffers,
} from "@/lib/billingOffers";
import { PARTICIPANT_PACK_SIZES } from "@/lib/participantPacks";
import {
  FREE_OFFER_LABEL,
  FREE_OFFER_PRICE_LABEL,
  FREE_PARTICIPANTS_LIMIT,
} from "@/lib/freeOffer";
import { CreateEventCta } from "@/components/auth/CreateEventCta";
import { CheckoutPrecontractualNotice } from "@/components/billing/CheckoutPrecontractualNotice";

const btnPrimary = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  padding: "0.75rem 1.2rem",
  borderRadius: "10px",
  border: "1px solid #6d28d9",
  background: "linear-gradient(180deg, #8b5cf6 0%, #7c3aed 55%, #6d28d9 100%)",
  color: "#fff",
  textDecoration: "none",
  fontSize: "0.95rem",
  fontWeight: 800,
  boxShadow: "0 10px 24px rgba(109, 40, 217, 0.2)",
};

const btnSecondary = {
  ...btnPrimary,
  background: "#fff",
  border: "1px solid #d8b4fe",
  color: "#5b21b6",
  boxShadow: "none",
};

/**
 * Grille offres lancement (FREE + activations) — source API catalogue.
 */
export function PricingLaunchOffers() {
  const [offers, setOffers] = useState(() =>
    bootstrapBillingOffers(["FREE", "ACTIVATION"]),
  );

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { offers: next } = await fetchBillingOffers("");
      if (!cancelled && Array.isArray(next) && next.length) {
        setOffers(next);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const free =
    offers.find((o) => o.kind === "FREE") ||
    bootstrapBillingOffers("FREE")[0];
  const paid = PARTICIPANT_PACK_SIZES.map((size) => {
    const hit = offers.find(
      (o) => o.kind === "ACTIVATION" && Number(o.pack) === size,
    );
    return (
      hit ||
      bootstrapBillingOffers("ACTIVATION").find((o) => o.pack === size)
    );
  }).filter(Boolean);

  return (
    <section
      id="pricing-packs"
      style={{
        paddingTop: "clamp(2.8rem, 7vw, 4.4rem)",
        paddingBottom: "clamp(2.8rem, 7vw, 4.4rem)",
      }}
      aria-labelledby="pricing-packs-title"
    >
      <h2 id="pricing-packs-title" className="section-title">
        Offres de participants
      </h2>
      <p className="pricing-section-subtitle">
        Six offres, un même produit. L’événement gratuit peut être rechargé à
        tout moment avec les packs payants.
      </p>
      <CheckoutPrecontractualNotice />
      <div className="pricing-grid pricing-grid-fun-event">
        <div className="pricing-card-wrap" key="free">
          <article className="pricing-card pricing-card-offer featured">
            <div className="pricing-card-top">
              <div className="pricing-card-head">
                <p className="pricing-plan-name">
                  {free?.label || FREE_OFFER_LABEL}
                </p>
              </div>
              <div className="pricing-price-box">
                <p className="pricing-price">
                  <strong>{free?.priceLabel || FREE_OFFER_PRICE_LABEL}</strong>
                </p>
              </div>
            </div>
            <ul className="pricing-features pricing-offer-features">
              <li>
                Jusqu’à {free?.capacity || FREE_PARTICIPANTS_LIMIT} participants
                uniques
              </li>
              <li>Événements illimités, sans durée</li>
              <li>Toutes les fonctionnalités incluses</li>
              <li>Sans carte bancaire ni abonnement</li>
              <li>Recharge possible à tout moment</li>
            </ul>
            <div className="pricing-card-cta">
              <CreateEventCta style={btnPrimary}>
                Démarrer gratuitement
              </CreateEventCta>
            </div>
          </article>
        </div>
        {paid.map((meta, index) => {
          const featured = meta.pack === 250 || meta.pack === 500;
          return (
            <div className="pricing-card-wrap" key={meta.code || meta.pack}>
              <article
                className={
                  featured
                    ? "pricing-card pricing-card-offer featured"
                    : "pricing-card pricing-card-offer"
                }
              >
                <div className="pricing-card-top">
                  <div className="pricing-card-head">
                    <p className="pricing-plan-name">{meta.label}</p>
                  </div>
                  <div className="pricing-price-box">
                    <p className="pricing-price">
                      <strong>{meta.priceLabel}</strong>
                      <span> TTC</span>
                    </p>
                  </div>
                </div>
                <ul className="pricing-features pricing-offer-features">
                  <li>Jusqu’à {meta.capacity} participants uniques</li>
                  <li>Toutes les fonctionnalités incluses</li>
                  <li>QR, votes live, projection, stats</li>
                  <li>Recharge possible pendant l’événement</li>
                </ul>
                <div className="pricing-card-cta">
                  <CheckoutEventButton
                    pack={/** @type {50|100|250|500|1000} */ (meta.pack)}
                    unitAmountTtcCents={meta.amountTtcCents}
                    unitPriceLabel={meta.priceLabel}
                    label={`Choisir ${meta.priceLabel}`}
                    style={
                      featured || index === 2 ? btnPrimary : btnSecondary
                    }
                  />
                </div>
              </article>
            </div>
          );
        })}
      </div>
    </section>
  );
}
