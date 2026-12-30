import Link from "next/link";
import { LandingHeader } from "@/components/landing/LandingHeader";
import { PublicSiteFooter } from "@/components/landing/PublicSiteFooter";
import { PricingLaunchOffers } from "@/components/billing/PricingLaunchOffers";
import { CreateEventCta } from "@/components/auth/CreateEventCta";
import { marketingContentShellStyle } from "@/lib/marketingLayout";
import { canonicalUrl } from "@/lib/siteSeo";

const PRICING_TITLE = "Tarifs Avote | Vote interactif en direct";
const PRICING_DESCRIPTION =
  "Offre gratuite permanente (10 participants) et cinq packs payants. Toutes les fonctionnalités incluses. Recharges cumulatives. Offre sur devis au-delà de 1 000 participants.";
const PRICING_CANONICAL = canonicalUrl("/pricing");

export const metadata = {
  title: PRICING_TITLE,
  description: PRICING_DESCRIPTION,
  alternates: { canonical: PRICING_CANONICAL },
  openGraph: {
    title: PRICING_TITLE,
    description: PRICING_DESCRIPTION,
    type: "website",
    url: PRICING_CANONICAL,
    siteName: "AVOTE",
    locale: "fr_FR",
  },
  twitter: {
    card: "summary",
    title: PRICING_TITLE,
    description: PRICING_DESCRIPTION,
  },
};

const shell = {
  fontFamily: "system-ui, sans-serif",
  lineHeight: 1.55,
  color: "#0f172a",
  minHeight: "100vh",
  display: "flex",
  flexDirection: "column",
  background: "linear-gradient(180deg, #f1f5f9 0%, #ffffff 38%, #faf5ff 100%)",
};

const inner = marketingContentShellStyle();

const sectionY = {
  paddingTop: "clamp(2.8rem, 7vw, 4.4rem)",
  paddingBottom: "clamp(2.8rem, 7vw, 4.4rem)",
};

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

export default function PricingPage() {
  return (
    <div style={shell}>
      <LandingHeader />

      <main style={{ ...inner, flex: 1 }}>
        <section style={sectionY} className="pricing-hero">
          <div className="pricing-hero-wrap">
            <p className="pricing-eyebrow">Tarifs Avote</p>
            <h1 className="pricing-title">Des tarifs simples pour vos événements en direct</h1>
            <p className="pricing-subtitle">
              Démarrez gratuitement (10 participants), puis choisissez un pack si besoin.
              <br />
              Toutes les fonctionnalités sont incluses — recharges possibles à tout moment.
              Au-delà de 1&nbsp;000 participants, contactez-nous pour une offre sur devis.
            </p>
            <p className="pricing-micro-reassurance">
              Aucun abonnement requis pour démarrer. Paiement sécurisé avec Stripe pour les packs.
            </p>
            <div className="pricing-hero-cta">
              <div style={{ display: "grid", gap: "0.55rem", justifyItems: "center" }}>
                <CreateEventCta style={btnPrimary}>
                  Démarrer gratuitement
                </CreateEventCta>
                <Link href="#pricing-packs" style={btnSecondary}>
                  Voir toutes les offres
                </Link>
                <p
                  style={{
                    margin: 0,
                    fontSize: "0.78rem",
                    color: "#94a3b8",
                    fontWeight: 800,
                  }}
                >
                  10 participants offerts • Sans carte • Recharges cumulatives
                </p>
              </div>
            </div>
          </div>
        </section>

        <PricingLaunchOffers />

        <section style={{ ...sectionY, paddingTop: "1rem", paddingBottom: "1rem" }}>
          <div className="pricing-bottom-reassurance">
            <span>Aucun engagement</span>
            <span>Paiement sécurisé avec Stripe</span>
            <span>Gratuit pour commencer, évolutif selon vos besoins</span>
            <span>Fonctionne sans application</span>
          </div>
        </section>
      </main>

      <PublicSiteFooter />

      <style>{`
        .pricing-hero-wrap {
          border-radius: 24px;
          border: 1px solid #ddd6fe;
          background:
            radial-gradient(820px 240px at 14% -12%, rgba(124, 58, 237, 0.12), transparent 60%),
            linear-gradient(160deg, #ffffff 0%, #f8fafc 52%, #faf5ff 100%);
          box-shadow: 0 18px 48px rgba(76, 29, 149, 0.08);
          padding: clamp(1.35rem, 3.8vw, 2.4rem);
          text-align: center;
        }
        .pricing-eyebrow {
          margin: 0 0 0.48rem;
          font-size: 0.72rem;
          font-weight: 700;
          letter-spacing: 0.11em;
          text-transform: uppercase;
          color: #7c3aed;
        }
        .pricing-title {
          margin: 0;
          font-size: clamp(1.5rem, 4.4vw, 2.5rem);
          line-height: 1.08;
          letter-spacing: -0.03em;
          font-weight: 900;
          color: #0f172a;
        }
        .pricing-subtitle {
          margin: 0.9rem auto 0;
          max-width: 64ch;
          font-size: clamp(0.95rem, 2.2vw, 1.05rem);
          color: #64748b;
        }
        .pricing-micro-reassurance {
          margin: 0.55rem auto 0;
          max-width: 62ch;
          font-size: 0.8rem;
          color: #94a3b8;
        }
        .pricing-hero-cta {
          display: flex;
          gap: 0.7rem;
          justify-content: center;
          flex-wrap: wrap;
          margin-top: 1.2rem;
        }
        .pricing-count-wrap {
          border-radius: 18px;
          border: 1px solid #e2e8f0;
          background: #fff;
          box-shadow: 0 10px 28px rgba(15, 23, 42, 0.06);
          padding: 1rem;
        }
        .pricing-count-text {
          margin: -0.1rem auto 0.85rem;
          text-align: center;
          color: #475569;
          font-size: 0.9rem;
        }
        .pricing-count-grid {
          display: grid;
          grid-template-columns: 1fr;
          gap: 0.75rem;
        }
        .pricing-count-card {
          border-radius: 12px;
          border: 1px solid #e2e8f0;
          background: linear-gradient(180deg, #ffffff 0%, #f8fafc 100%);
          padding: 0.75rem 0.8rem;
        }
        .pricing-count-card-title {
          margin: 0;
          font-size: 0.8rem;
          color: #334155;
          font-weight: 700;
        }
        .pricing-count-card-value {
          margin: 0.25rem 0 0;
          font-size: 0.92rem;
          color: #5b21b6;
          font-weight: 800;
        }
        .pricing-count-note {
          margin: 0.8rem auto 0;
          text-align: center;
          color: #64748b;
          font-size: 0.78rem;
        }
        .section-title {
          margin: 0 0 1rem;
          text-align: center;
          font-size: clamp(1.2rem, 3vw, 1.7rem);
          font-weight: 850;
          letter-spacing: -0.02em;
          color: #0f172a;
        }
        .pricing-mode-grid {
          display: grid;
          grid-template-columns: 1fr;
          gap: 0.9rem;
        }
        .pricing-mode-card {
          border-radius: 16px;
          border: 1px solid #e2e8f0;
          background: #fff;
          box-shadow: 0 8px 24px rgba(15, 23, 42, 0.06);
          padding: 1rem;
          display: flex;
          flex-direction: column;
          gap: 0.5rem;
        }
        .pricing-mode-card.featured {
          border-color: #c4b5fd;
          background:
            radial-gradient(220px 120px at 90% -16%, rgba(196, 181, 253, 0.28), transparent 60%),
            linear-gradient(160deg, #ffffff 0%, #faf5ff 100%);
          box-shadow: 0 14px 30px rgba(124, 58, 237, 0.12);
        }
        .pricing-mode-card h3 {
          margin: 0;
          font-size: 1rem;
          font-weight: 850;
          letter-spacing: -0.02em;
          color: #0f172a;
        }
        .pricing-mode-text {
          margin: 0;
          color: #64748b;
          font-size: 0.84rem;
          line-height: 1.45;
        }
        .pricing-mode-card ul {
          margin: 0.1rem 0 0;
          padding: 0;
          list-style: none;
          display: grid;
          gap: 0.3rem;
          font-size: 0.8rem;
          color: #334155;
          flex: 1;
        }
        .pricing-mode-card li {
          display: flex;
          gap: 0.45rem;
        }
        .pricing-mode-card li::before {
          content: "•";
          color: #7c3aed;
          font-weight: 900;
        }
        .pricing-grid {
          display: grid;
          grid-template-columns: 1fr;
          gap: 0.9rem;
        }
        .pricing-grid.pricing-grid-fun-event {
          width: 100%;
          max-width: none;
          margin: 0;
        }
        .pricing-offer-desc {
          margin: 0.62rem 0 0;
          font-size: 0.86rem;
          line-height: 1.46;
          color: #64748b;
          font-weight: 600;
        }
        .pricing-card-offer .pricing-price-box {
          margin-top: 0.28rem;
        }
        .pricing-section-subtitle {
          margin: -0.15rem auto 1rem;
          max-width: 62ch;
          text-align: center;
          color: #64748b;
          font-size: 0.9rem;
        }
        .pricing-monthly-subtitle {
          margin: -0.15rem auto 1rem;
          max-width: 62ch;
          text-align: center;
          color: #64748b;
          font-size: 0.9rem;
        }
        .pricing-monthly-grid {
          display: grid;
          grid-template-columns: 1fr;
          gap: 0.9rem;
        }
        .pricing-card-wrap {
          display: flex;
          flex-direction: column;
        }
        .pricing-card {
          border-radius: 18px;
          border: 1px solid #e2e8f0;
          background: #fff;
          box-shadow: 0 10px 28px rgba(15, 23, 42, 0.06);
          padding: 1rem 1rem 0.95rem;
          display: flex;
          flex-direction: column;
          min-height: 100%;
          transition: transform 0.2s ease, box-shadow 0.2s ease, border-color 0.2s ease;
        }
        .pricing-card.monthly {
          background: linear-gradient(180deg, #ffffff 0%, #f8fafc 100%);
        }
        .pricing-card:hover {
          transform: translateY(-2px);
          border-color: #c4b5fd;
          box-shadow: 0 16px 34px rgba(124, 58, 237, 0.12);
        }
        .pricing-card.featured {
          border-color: #a78bfa;
          background:
            radial-gradient(220px 120px at 85% -10%, rgba(167, 139, 250, 0.24), transparent 60%),
            linear-gradient(160deg, #ffffff 0%, #faf5ff 100%);
          box-shadow: 0 18px 40px rgba(124, 58, 237, 0.16);
        }
        .pricing-card-head {
          display: flex;
          justify-content: flex-start;
          gap: 0.6rem;
          align-items: center;
          min-height: 1.7rem;
        }
        .pricing-card-badge-row {
          min-height: 1.7rem;
          display: flex;
          justify-content: flex-end;
          align-items: center;
          margin-bottom: 0.15rem;
        }
        .pricing-card-badge-row.external {
          margin-bottom: 0.35rem;
        }
        .pricing-card-top {
          border: 1px solid #ede9fe;
          background: linear-gradient(180deg, #ffffff 0%, #faf8ff 100%);
          border-radius: 12px;
          padding: 0.7rem 0.72rem 0.68rem;
          min-height: 10.6rem;
        }
        .pricing-card.featured .pricing-card-top {
          border-color: #d8b4fe;
          background:
            radial-gradient(220px 90px at 85% -20%, rgba(167, 139, 250, 0.14), transparent 70%),
            linear-gradient(180deg, #ffffff 0%, #f8f2ff 100%);
        }
        .pricing-plan-name {
          margin: 0;
          font-size: 0.78rem;
          font-weight: 800;
          letter-spacing: 0.08em;
          color: #475569;
        }
        .pricing-plan-badge {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          padding: 0.24rem 0.5rem;
          border-radius: 999px;
          font-size: 0.68rem;
          font-weight: 800;
          color: #5b21b6;
          border: 1px solid #c4b5fd;
          background: #f5f3ff;
          white-space: nowrap;
        }
        .pricing-plan-badge-placeholder {
          display: inline-flex;
          visibility: hidden;
          min-width: 1px;
          min-height: 1.2rem;
        }
        .pricing-plan-label {
          margin: 0.35rem 0 0;
          font-size: 0.88rem;
          color: #64748b;
          min-height: 2.2em;
        }
        .pricing-plan-sublabel {
          margin: 0.3rem 0 0;
          font-size: 0.76rem;
          color: #64748b;
          line-height: 1.4;
          min-height: 2.2em;
        }
        .pricing-price {
          margin: 0;
          display: flex;
          align-items: flex-end;
          gap: 0.28rem;
        }
        .pricing-price-box {
          margin: 0.72rem 0 0;
          min-height: 4.15rem;
          border-radius: 12px;
          border: 1px solid #ddd6fe;
          background: linear-gradient(180deg, #ffffff 0%, #faf5ff 100%);
          padding: 0.65rem 0.75rem;
          display: flex;
          align-items: center;
        }
        .pricing-price strong {
          font-size: 1.6rem;
          letter-spacing: -0.03em;
          color: #0f172a;
          font-weight: 900;
        }
        .pricing-price span {
          font-size: 0.8rem;
          color: #64748b;
        }
        .pricing-features {
          margin: 0.85rem 0 0;
          padding: 0;
          list-style: none;
          display: grid;
          gap: 0.42rem;
          color: #334155;
          font-size: 0.83rem;
          line-height: 1.45;
          flex: 1;
        }
        .pricing-features li {
          display: flex;
          gap: 0.45rem;
        }
        .pricing-features li::before {
          content: "•";
          color: #7c3aed;
          font-weight: 900;
        }
        .pricing-card-cta {
          margin-top: 0.9rem;
          display: flex;
        }
        .pricing-card-cta a,
        .pricing-card-cta button {
          width: 100%;
        }
        .pricing-card-cta {
          margin-top: auto;
          padding-top: 0.9rem;
        }
        .pricing-quote-banner {
          margin-top: 1.15rem;
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          justify-content: space-between;
          gap: 1rem;
          border-radius: 18px;
          border: 1px solid #ddd6fe;
          background:
            radial-gradient(420px 140px at 8% -20%, rgba(124, 58, 237, 0.12), transparent 60%),
            linear-gradient(160deg, #ffffff 0%, #faf5ff 100%);
          box-shadow: 0 12px 32px rgba(76, 29, 149, 0.08);
          padding: 1.15rem 1.25rem;
        }
        .pricing-quote-copy h3 {
          margin: 0;
          font-size: 1.08rem;
          font-weight: 850;
          letter-spacing: -0.02em;
          color: #0f172a;
        }
        .pricing-quote-copy p {
          margin: 0.4rem 0 0;
          max-width: 58ch;
          color: #64748b;
          font-size: 0.9rem;
          line-height: 1.45;
        }
        .pricing-quote-coords {
          font-weight: 750;
        }
        .pricing-quote-coords a {
          color: #6d28d9;
          text-decoration: none;
        }
        .pricing-quote-cta {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          padding: 0.75rem 1.2rem;
          border-radius: 10px;
          border: 1px solid #6d28d9;
          background: linear-gradient(180deg, #8b5cf6 0%, #7c3aed 55%, #6d28d9 100%);
          color: #fff;
          text-decoration: none;
          font-size: 0.95rem;
          font-weight: 800;
          box-shadow: 0 10px 24px rgba(109, 40, 217, 0.2);
          white-space: nowrap;
        }
        @media (max-width: 639px) {
          .pricing-quote-banner {
            flex-direction: column;
            align-items: stretch;
            text-align: center;
          }
          .pricing-quote-copy p {
            margin-left: auto;
            margin-right: auto;
          }
        }
        .pricing-pro-discovery-tag {
          margin: 0.52rem 0 0;
          font-size: 0.72rem;
          font-weight: 700;
          color: #6b7280;
          text-align: center;
          min-height: 1.15rem;
        }
        .pricing-social-proof {
          margin: 0.9rem auto 0;
          max-width: 760px;
          text-align: center;
          font-size: 0.8rem;
          color: #64748b;
        }
        .pricing-payment-note {
          margin: 0.32rem auto 0;
          max-width: 760px;
          text-align: center;
          font-size: 0.74rem;
          color: #94a3b8;
        }
        .pricing-sub-plan {
          margin: 0 auto;
          max-width: 760px;
          border-radius: 14px;
          border: 1px solid #c4b5fd;
          background: linear-gradient(150deg, #f5f3ff 0%, #ffffff 100%);
          padding: 0.95rem 1rem;
          box-shadow: 0 10px 30px rgba(124, 58, 237, 0.1);
        }
        .pricing-sub-plan-title {
          margin: 0;
          font-size: 0.86rem;
          font-weight: 800;
          color: #334155;
        }
        .pricing-sub-plan-text {
          margin: 0.35rem 0 0;
          color: #64748b;
          font-size: 0.8rem;
          line-height: 1.45;
        }
        .pricing-table-wrap {
          overflow-x: auto;
          border: 1px solid #e2e8f0;
          border-radius: 16px;
          background: #fff;
        }
        .pricing-table {
          width: 100%;
          min-width: 680px;
          border-collapse: collapse;
          font-size: 0.82rem;
        }
        .pricing-table th,
        .pricing-table td {
          text-align: left;
          padding: 0.68rem 0.75rem;
          border-bottom: 1px solid #f1f5f9;
        }
        .pricing-table th {
          font-size: 0.75rem;
          text-transform: uppercase;
          letter-spacing: 0.07em;
          color: #475569;
          background: #f8fafc;
          position: sticky;
          top: 0;
          z-index: 1;
        }
        .pricing-table td:first-child {
          font-weight: 700;
          color: #1e293b;
        }
        .pricing-reassure-grid {
          display: grid;
          grid-template-columns: 1fr;
          gap: 0.7rem;
          margin-top: 1rem;
        }
        .pricing-reassure-grid p {
          margin: 0;
          border: 1px solid #e2e8f0;
          border-radius: 12px;
          background: #fff;
          box-shadow: 0 6px 18px rgba(15, 23, 42, 0.05);
          text-align: center;
          font-weight: 700;
          color: #334155;
          background: linear-gradient(180deg, #ffffff 0%, #f8fafc 100%);
          font-size: 0.82rem;
          padding: 0.72rem 0.8rem;
        }
        .pricing-final {
          border: 1px solid #ddd6fe;
          border-radius: 20px;
          text-align: center;
          background: linear-gradient(135deg, #ede9fe 0%, #fae8ff 100%);
          padding: clamp(1.4rem, 3.5vw, 2.4rem);
        }
        .pricing-final h2 {
          margin: 0;
          font-size: clamp(1.14rem, 2.6vw, 1.45rem);
          color: #4c1d95;
          letter-spacing: -0.02em;
        }
        .pricing-final-sub {
          margin: 0.5rem auto 0;
          max-width: 48ch;
          color: #6b7280;
          font-size: 0.86rem;
        }
        .pricing-final-cta {
          display: flex;
          flex-wrap: wrap;
          gap: 0.7rem;
          justify-content: center;
          margin-top: 1rem;
        }
        .pricing-bottom-reassurance {
          border-top: 1px solid #e2e8f0;
          border-bottom: 1px solid #e2e8f0;
          padding: 0.85rem 0.4rem;
          display: grid;
          grid-template-columns: 1fr;
          gap: 0.4rem;
          text-align: center;
          color: #64748b;
          font-size: 0.79rem;
          font-weight: 700;
        }
        @media (min-width: 640px) {
          .pricing-count-grid {
            grid-template-columns: repeat(3, minmax(0, 1fr));
          }
          .pricing-mode-grid {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }
          .pricing-grid {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }
          .pricing-grid.pricing-grid-fun-event {
            grid-template-columns: repeat(2, minmax(0, 1fr));
            max-width: none;
          }
          .pricing-monthly-grid {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }
          .pricing-bottom-reassurance {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }
          .pricing-card {
            padding: 1.08rem 1.08rem 1rem;
          }
        }
        @media (min-width: 1040px) {
          .pricing-grid {
            grid-template-columns: repeat(4, minmax(0, 1fr));
            align-items: stretch;
          }
          /* Six offres : 3 colonnes desktop (gratuit + 5 packs → 3+3) */
          .pricing-grid.pricing-grid-fun-event {
            grid-template-columns: repeat(3, minmax(0, 1fr));
            max-width: none;
            margin-inline: 0;
          }
          .pricing-monthly-grid {
            grid-template-columns: repeat(3, minmax(0, 1fr));
          }
          .pricing-reassure-grid {
            grid-template-columns: repeat(4, minmax(0, 1fr));
          }
          .pricing-bottom-reassurance {
            grid-template-columns: repeat(4, minmax(0, 1fr));
          }
        }
      `}</style>
    </div>
  );
}
