import Image from "next/image";
import Link from "next/link";
import { LandingHeader } from "@/components/landing/LandingHeader";
import { PublicSiteFooter } from "@/components/landing/PublicSiteFooter";
import {
  HERO_EYEBROW,
  HERO_FEATURE_CATEGORIES,
  HERO_SUPPORT_TEXT,
  HERO_TITLE_LINE_1,
  HERO_TITLE_LINE_2,
} from "@/lib/landingHero";
import { marketingContentShellStyle } from "@/lib/marketingLayout";
import { CreateEventCta } from "@/components/auth/CreateEventCta";
import { HomeMiniDiscover } from "@/components/home/HomeMiniDiscover";
import { HomeParticipantExperiences } from "@/components/home/HomeParticipantExperiences";
import {
  HOME_FINAL_CTA_LABEL,
  HOME_FINAL_CTA_TITLE,
  HOME_MINISITE_DEMO_PATH,
  HOME_MINISITE_IMAGE_HEIGHT,
  HOME_MINISITE_IMAGE_SRC,
  HOME_MINISITE_IMAGE_WIDTH,
  HOME_MINISITE_MOMENTS,
  HOME_MINISITE_SPACES,
  HOME_USE_CASE_IMAGE_HEIGHT,
  HOME_USE_CASE_IMAGE_WIDTH,
  HOME_USE_CASES,
} from "@/lib/homePageContent";
import { fetchHomeDiscoverHub } from "@/lib/homePublicEvents";
import {
  canonicalUrl,
  DEFAULT_SITE_DESCRIPTION,
  DEFAULT_SITE_TITLE,
} from "@/lib/siteSeo";

const HOME_TITLE = DEFAULT_SITE_TITLE;
const HOME_DESCRIPTION = DEFAULT_SITE_DESCRIPTION;
const HOME_CANONICAL = canonicalUrl("/");

/** Canonical www explicite — GSC exige une URL déclarée (pas seulement sitemap). */
export const metadata = {
  title: HOME_TITLE,
  description: HOME_DESCRIPTION,
  alternates: { canonical: HOME_CANONICAL },
  openGraph: {
    title: HOME_TITLE,
    description: HOME_DESCRIPTION,
    type: "website",
    url: HOME_CANONICAL,
    siteName: "AVOTE",
    locale: "fr_FR",
  },
  twitter: {
    card: "summary",
    title: HOME_TITLE,
    description: HOME_DESCRIPTION,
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

const btnPrimary = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  padding: "0.75rem 1.25rem",
  fontSize: "1rem",
  fontWeight: 600,
  borderRadius: "10px",
  border: "none",
  background: "#7c3aed",
  color: "#fff",
  textDecoration: "none",
  cursor: "pointer",
  boxShadow: "0 2px 12px rgba(124, 58, 237, 0.25)",
};

const btnSecondary = {
  ...btnPrimary,
  background: "#fff",
  color: "#5b21b6",
  border: "2px solid #ddd6fe",
  boxShadow: "none",
};

const sectionY = {
  paddingTop: "clamp(3.1rem, 8vw, 5rem)",
  paddingBottom: "clamp(3.1rem, 8vw, 5rem)",
};


/** Icônes SVG compactes du bandeau catégories Hero (décoratif). */
function HeroCategoryIcon({ name }) {
  const common = {
    width: 16,
    height: 16,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 2,
    strokeLinecap: "round",
    strokeLinejoin: "round",
    "aria-hidden": true,
  };
  if (name === "quiz") {
    return (
      <svg {...common}>
        <circle cx="12" cy="12" r="9" />
        <path d="M9.5 9.5a2.5 2.5 0 1 1 3.6 2.2c-.7.4-1.1.9-1.1 1.8" />
        <circle cx="12" cy="17" r="0.8" fill="currentColor" stroke="none" />
      </svg>
    );
  }
  if (name === "contest") {
    return (
      <svg {...common}>
        <path d="M8 4h8v3a4 4 0 0 1-8 0V4z" />
        <path d="M8 5H5a2 2 0 0 0 2 3" />
        <path d="M16 5h3a2 2 0 0 1-2 3" />
        <path d="M12 11v3" />
        <path d="M9 20h6" />
        <path d="M10 14h4v3a1 1 0 0 1-1 1h-2a1 1 0 0 1-1-1v-3z" />
      </svg>
    );
  }
  if (name === "lead") {
    return (
      <svg {...common}>
        <path d="M16 21v-2a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v2" />
        <circle cx="9.5" cy="7" r="3.5" />
        <path d="M19 8v6" />
        <path d="M22 11h-6" />
      </svg>
    );
  }
  // poll / sondages
  return (
    <svg {...common}>
      <path d="M4 19V9" />
      <path d="M10 19V5" />
      <path d="M16 19v-7" />
      <path d="M22 19V8" />
    </svg>
  );
}

function HeroFeatureStrip() {
  if (HERO_FEATURE_CATEGORIES.length === 0) return null;
  return (
    <ul className="hero-feature-strip" aria-label="Types d’interactions disponibles">
      {HERO_FEATURE_CATEGORIES.map((item) => (
        <li key={item.id} className="hero-feature-chip">
          <span className="hero-feature-icon">
            <HeroCategoryIcon name={item.icon} />
          </span>
          <span className="hero-feature-label">{item.label}</span>
        </li>
      ))}
    </ul>
  );
}

const HERO_POLL_OPTIONS = [
  { label: "Quiz en équipe", pct: 48 },
  { label: "Blind test", pct: 32 },
  { label: "Défi surprise", pct: 20 },
];

/** QR décoratif : motif figé, non destiné au scan. */
function HeroQrMark() {
  const modules = [
    "111111101001010111111",
    "100000100110100100001",
    "101110101001110101101",
    "101110100111001101101",
    "101110101100110101101",
    "100000101011010100001",
    "111111101010101111111",
    "000000001101100000000",
    "101101110010011011010",
    "010010001101100100101",
    "110101101011010111001",
    "001011010100101001110",
    "111000111001110010011",
    "000000001010011101000",
    "111111101101010011101",
    "100000100111001100110",
    "101110101001110101001",
    "101110100110101011010",
    "101110101011001100101",
    "100000101100110011010",
    "111111100101011101101",
  ];

  return (
    <svg
      className="hero-qr-mark"
      viewBox="0 0 25 25"
      aria-hidden="true"
      focusable="false"
    >
      <rect width="25" height="25" rx="2" fill="#ffffff" />
      {modules.flatMap((row, y) =>
        [...row].map((cell, x) =>
          cell === "1" ? (
            <rect
              key={`${x}-${y}`}
              x={x + 2}
              y={y + 2}
              width="0.92"
              height="0.92"
              rx="0.18"
              fill={
                (x < 7 && y < 7) || (x > 13 && y < 7) || (x < 7 && y > 13)
                  ? "#5b21b6"
                  : "#1e1b4b"
              }
            />
          ) : null,
        ),
      )}
    </svg>
  );
}

function HeroMockup() {
  return (
    <div className="hero-mockup-wrap" aria-hidden="true">
      <div className="hero-mockup-glow hero-mockup-glow-a" />
      <div className="hero-mockup-glow hero-mockup-glow-b" />

      <div className="hero-qr-card">
        <HeroQrMark />
        <span className="hero-qr-caption">Sans application</span>
      </div>

      <div className="hero-phone">
        <span className="hero-phone-btn hero-phone-btn-silent" />
        <span className="hero-phone-btn hero-phone-btn-vol" />
        <span className="hero-phone-btn hero-phone-btn-power" />
        <div className="hero-phone-screen">
          <div className="hero-phone-status">
            <span>9:41</span>
            <span className="hero-phone-island" />
            <span className="hero-phone-status-icons">
              <i />
              <i />
              <i />
            </span>
          </div>
          <div className="hero-phone-brand">
            <span className="hero-phone-logo">AVOTE</span>
            <span className="hero-phone-live-chip">
              <span className="hero-live-dot" />
              En direct
            </span>
          </div>
          <p className="hero-phone-kicker">Sondage</p>
          <p className="hero-phone-question">
            Quelle animation préférez-vous ?
          </p>
          <div className="hero-phone-choices">
            {HERO_POLL_OPTIONS.map((option, index) => (
              <div
                key={option.label}
                className={
                  index === 0
                    ? "hero-choice hero-choice-active"
                    : "hero-choice"
                }
              >
                <span className="hero-choice-radio" />
                <span>{option.label}</span>
              </div>
            ))}
          </div>
          <p className="hero-phone-saved">
            <span className="hero-phone-saved-icon">✓</span>
            Vote enregistré
          </p>
        </div>
      </div>

      <div className="hero-live-anchor">
        <div className="hero-live-card">
          <div className="hero-live-head">
            <span className="hero-live-kicker">
              <span className="hero-live-dot" />
              LIVE
            </span>
            <span className="hero-live-count">125 participants</span>
          </div>
          {HERO_POLL_OPTIONS.map((row, index) => (
            <div
              key={row.label}
              className="hero-live-row"
              style={{ "--hero-bar-delay": `${0.28 + index * 0.12}s` }}
            >
              <div className="hero-live-line">
                <span>{row.label}</span>
                <span>{row.pct} %</span>
              </div>
              <div className="hero-live-track">
                <div
                  className="hero-live-fill"
                  style={{ width: `${row.pct}%` }}
                />
              </div>
            </div>
          ))}
          <p className="hero-live-note">Exemple fictif</p>
        </div>
      </div>
    </div>
  );
}

/** Illustration de présentation du mini-site (devices). */
function EventPublicPageMockup() {
  return (
    <figure className="event-page-mockup-wrap">
      <Image
        src={HOME_MINISITE_IMAGE_SRC}
        alt="Illustration de présentation du mini-site AVOTE : consultation citoyenne sur ordinateur, vote sur smartphone et résultats en direct sur tablette"
        width={HOME_MINISITE_IMAGE_WIDTH}
        height={HOME_MINISITE_IMAGE_HEIGHT}
        className="event-page-mockup-img"
        sizes="(max-width: 900px) 92vw, 850px"
        loading="lazy"
      />
      <figcaption className="event-page-mockup-caption">
        Illustration de présentation
      </figcaption>
    </figure>
  );
}

function LiveResultsCardCompact() {
  const rows = [
    { label: "Option A — Lever de rideau", pct: 58, w: "58%" },
    { label: "Option B — Table ronde", pct: 34, w: "34%" },
    { label: "Option C — Networking", pct: 8, w: "8%" },
  ];

  return (
    <div
      style={{
        borderRadius: "16px",
        border: "1px solid #e2e8f0",
        background: "#fff",
        padding: "1.2rem 1.25rem",
        boxShadow: "0 14px 32px rgba(15, 23, 42, 0.08)",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", marginBottom: "0.95rem" }}>
        <span
          style={{
            width: "8px",
            height: "8px",
            borderRadius: "50%",
            background: "#22c55e",
            boxShadow: "0 0 0 4px rgba(34, 197, 94, 0.2)",
          }}
        />
        <h3 style={{ margin: 0, fontSize: "1rem", fontWeight: 700, color: "#0f172a" }}>
          Résultats en direct
        </h3>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
        {rows.map((r) => (
          <div key={r.label}>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                fontSize: "0.8rem",
                color: "#475569",
                marginBottom: "0.3rem",
              }}
            >
              <span>{r.label}</span>
              <span style={{ fontWeight: 700, color: "#7c3aed" }}>{r.pct}%</span>
            </div>
            <div
              style={{
                height: "9px",
                borderRadius: "99px",
                background: "#f1f5f9",
                overflow: "hidden",
              }}
            >
              <div
                style={{
                  width: r.w,
                  height: "100%",
                  borderRadius: "99px",
                  background: "linear-gradient(90deg, #8b5cf6 0%, #7c3aed 60%, #6d28d9 100%)",
                }}
              />
            </div>
          </div>
        ))}
      </div>
      <p style={{ margin: "0.85rem 0 0", fontSize: "0.76rem", color: "#94a3b8", textAlign: "center" }}>
        Aperçu décoratif — vos vrais chiffres s’affichent pendant l’événement
      </p>
    </div>
  );
}

export default async function HomePage() {
  const hub = await fetchHomeDiscoverHub();

  return (
    <div style={shell} className="home-page">
      <LandingHeader />

      <main style={{ ...inner, flex: 1 }}>
        {/* Hero */}
        <section id="hero" className="landing-hero" style={{ ...sectionY }}>
          <div className="landing-hero-text">
            <span className="hero-eyebrow">{HERO_EYEBROW}</span>
            <h1 className="hero-title">
              <span className="hero-title-line">{HERO_TITLE_LINE_1}</span>
              <span className="hero-title-accent">{HERO_TITLE_LINE_2}</span>
            </h1>
            <HeroFeatureStrip />
            <p className="hero-subtitle">{HERO_SUPPORT_TEXT}</p>
            <div className="hero-cta-row">
              <CreateEventCta style={btnPrimary} className="hero-cta-primary">
                Créer un événement gratuit
              </CreateEventCta>
              <Link href="/join/demo" style={btnSecondary} className="hero-cta-secondary">
                Tester en live
              </Link>
            </div>
            <p className="hero-reassurance">
              Sans application. Sans inscription pour voter.
            </p>
          </div>
          <div className="landing-hero-visual">
            <HeroMockup />
          </div>
        </section>

        <HomeMiniDiscover hub={hub} />

        <section style={sectionY} aria-labelledby="landing-live-results-heading">
          <div className="results-dedicated-wrap">
            <div className="results-dedicated-copy">
              <p className="results-eyebrow">Lecture instantanée</p>
              <h2 id="landing-live-results-heading" className="results-title">
                Vos résultats parlent en temps réel
              </h2>
              <p className="results-slogan">
                Un vote, un impact visuel immédiat.
              </p>
              <p className="results-explain">
                En Live animé, dès qu’un participant répond, les barres s’actualisent
                en direct. Régie, participants et écran voient la même dynamique au
                même moment — idéal pour rythmer une session.
              </p>
            </div>
            <div className="results-dedicated-visual">
              <LiveResultsCardCompact />
            </div>
          </div>
        </section>

        {/* Comment ça marche */}
        <section id="how" style={sectionY}>
          <div className="how-premium-wrap">
            <div className="how-premium-head">
              <p className="how-eyebrow">Comment ça marche</p>
              <h2 className="how-title">De la question au résultat, en quelques secondes.</h2>
              <p className="how-subtitle">
                Créez votre événement, partagez un QR code, puis faites participer
                votre public en Live animé ou en Libre-service, et affichez les
                résultats.
              </p>
            </div>

            <div className="how-timeline" aria-hidden />

            <div className="how-grid">
              {[
                {
                  step: "01",
                  title: "Créez votre événement",
                  line: "Préparez vos questions et votre session avant le live.",
                },
                {
                  step: "02",
                  title: "Partagez le QR code",
                  line: "Votre audience rejoint l’expérience en un scan, sans application à installer.",
                },
                {
                  step: "03",
                  title: "Les participants votent",
                  line: "Réponse rapide sur mobile, en direct, depuis n’importe quel appareil.",
                },
                {
                  step: "04",
                  title: "Affichez les résultats",
                  line: "Les réponses apparaissent instantanément sur écran ou en projection.",
                },
              ].map((step) => (
                <article key={step.title} className="how-card">
                  <div className="how-card-top">
                    <span className="how-step">{step.step}</span>
                  </div>
                  <h3 className="how-card-title">{step.title}</h3>
                  <p className="how-card-line">{step.line}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* Page publique événement — cycle avant / pendant / après */}
        <section
          id="event-page"
          style={sectionY}
          aria-labelledby="event-page-heading"
        >
          <div className="event-page-wrap">
            <div className="event-page-head">
              <p className="event-page-eyebrow">Votre événement, visible</p>
              <h2 id="event-page-heading" className="event-page-title">
                Votre événement mérite son propre mini-site.
              </h2>
              <p className="event-page-subtitle">
                Un espace personnalisé pour informer, faire participer votre public
                et partager vos résultats.
              </p>
            </div>

            <div className="event-page-spaces" role="list">
              {HOME_MINISITE_SPACES.map((space) => (
                <article key={space.title} className="event-page-space" role="listitem">
                  <h3 className="event-page-space-title">{space.title}</h3>
                  <p className="event-page-space-line">{space.line}</p>
                </article>
              ))}
            </div>

            <div className="event-page-mockup-slot">
              <EventPublicPageMockup />
            </div>

            <div className="event-page-steps" role="list">
              {HOME_MINISITE_MOMENTS.map((step) => (
                <article key={step.title} className="event-page-step" role="listitem">
                  <span className="event-page-step-icon" aria-hidden>
                    {step.icon}
                  </span>
                  <h3 className="event-page-step-title">{step.title}</h3>
                  <p className="event-page-step-line">{step.line}</p>
                </article>
              ))}
            </div>

            <div className="event-page-cta-block">
              <p className="event-page-cta-lead">
                Explorez un mini-site événementiel complet et découvrez
                concrètement comment AVOTE prolonge l&apos;expérience de vos
                participants, même après l&apos;événement.
              </p>
              <Link
                href={HOME_MINISITE_DEMO_PATH}
                className="event-page-cta-demo"
                style={btnPrimary}
              >
                Découvrir un événement de démonstration
              </Link>
              <p className="event-page-cta-note">
                Événement fictif de démonstration
              </p>
            </div>
          </div>
        </section>

        {/* Pensé pour le live — version premium */}
        <section id="live" style={sectionY}>
          <div className="live-premium-wrap">
            <div className="live-premium-head">
              <p className="live-eyebrow">Fiabilité produit</p>
              <h2 className="live-title">Pensé pour le live</h2>
              <p className="live-subtitle">
                Animez en Live animé pour le temps réel, ou laissez votre public
                participer en autonomie avec le Libre-service — sans friction.
              </p>
            </div>

            <div className="live-grid">
              {[
                {
                  icon: "⚡",
                  title: "Live animé",
                  micro: "Interactions en temps réel, pilotées depuis la régie",
                },
                {
                  icon: "🔗",
                  title: "Libre-service",
                  micro: "Consultations et participation autonome, à son rythme",
                },
                {
                  icon: "✨",
                  title: "Aucune installation",
                  micro: "Accès direct via lien ou QR code",
                },
              ].map((item, idx) => (
                <article key={item.title} className="live-card">
                  <div className="live-card-top">
                    <span className="live-icon" aria-hidden>
                      {item.icon}
                    </span>
                    <span className="live-badge">
                      {idx === 0 ? "Live" : idx === 1 ? "Libre" : "Simple"}
                    </span>
                  </div>
                  <h3 className="live-card-title">{item.title}</h3>
                  <div className="live-mini" aria-hidden>
                    {idx === 0 ? (
                      <span className="live-pulse" />
                    ) : idx === 1 ? (
                      <span className="live-links" />
                    ) : (
                      <span className="live-check" />
                    )}
                  </div>
                  <p className="live-card-micro">{item.micro}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <HomeParticipantExperiences style={sectionY} />

        {/* Cas d’usage */}
        <section style={sectionY} aria-labelledby="home-usecases-heading">
          <div className="usecases-wrap">
            <div className="usecases-head">
              <p className="usecases-eyebrow">Cas d’usage</p>
              <h2 id="home-usecases-heading" className="usecases-title">
                Des grands événements aux petits moments de la vie.
              </h2>
              <p className="usecases-subtitle">
                Un anniversaire, un mariage, une soirée entre amis, une
                conférence ou une consultation citoyenne : AVOTE s’adapte à
                toutes vos occasions de vous rassembler.
              </p>
            </div>
            <div className="usecases-photo-grid">
              {HOME_USE_CASES.map((item) => (
                <article key={item.id} className="usecase-photo-card">
                  <div className="usecase-photo-media">
                    <Image
                      src={item.imageSrc}
                      alt={item.imageAlt}
                      width={HOME_USE_CASE_IMAGE_WIDTH}
                      height={HOME_USE_CASE_IMAGE_HEIGHT}
                      className="usecase-photo-img"
                      sizes="(max-width: 699px) 92vw, (max-width: 1099px) 46vw, 23vw"
                      loading="lazy"
                    />
                  </div>
                  <div className="usecase-photo-copy">
                    <h3>{item.title}</h3>
                    <p>{item.line}</p>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* CTA final */}
        <section
          className="home-section home-final-cta"
          aria-labelledby="home-final-heading"
        >
          <h2 id="home-final-heading">{HOME_FINAL_CTA_TITLE}</h2>
          <div className="home-final-cta-row">
            <CreateEventCta
              style={{
                ...btnPrimary,
                padding: "0.9rem 1.75rem",
                fontSize: "1.05rem",
              }}
            >
              {HOME_FINAL_CTA_LABEL}
            </CreateEventCta>
          </div>
        </section>
      </main>

      <PublicSiteFooter />

      <style>{`
        .landing-hero {
          display: grid;
          grid-template-columns: 1fr;
          gap: clamp(2rem, 5vw, 3rem);
          align-items: center;
        }
        .landing-hero-text {
          text-align: left;
        }
        .hero-eyebrow {
          display: inline-flex;
          align-items: center;
          padding: 0.28rem 0.68rem;
          border-radius: 999px;
          border: 1px solid #ddd6fe;
          background: rgba(255, 255, 255, 0.9);
          color: #6d28d9;
          font-size: 0.72rem;
          font-weight: 700;
          letter-spacing: 0.06em;
          text-transform: uppercase;
          margin-bottom: 0.95rem;
        }
        .hero-title {
          margin: 0;
          display: flex;
          flex-direction: column;
          gap: 0.08em;
          font-size: clamp(1.85rem, 4.8vw, 2.85rem);
          line-height: 1.1;
          letter-spacing: -0.04em;
          font-weight: 830;
          color: #0f172a;
          max-width: 16ch;
        }
        .hero-title-line {
          color: #0f172a;
        }
        .hero-title-accent {
          color: #7c3aed;
        }
        .hero-feature-strip {
          list-style: none;
          margin: 1.05rem 0 0;
          padding: 0;
          display: flex;
          flex-wrap: wrap;
          gap: 0.45rem;
          max-width: 36rem;
        }
        .hero-feature-chip {
          display: inline-flex;
          align-items: center;
          gap: 0.35rem;
          padding: 0.32rem 0.62rem;
          border-radius: 999px;
          border: 1px solid #ddd6fe;
          background: rgba(255, 255, 255, 0.92);
          color: #5b21b6;
          font-size: 0.78rem;
          font-weight: 650;
          line-height: 1.2;
          box-shadow: 0 1px 2px rgba(91, 33, 182, 0.04);
        }
        .hero-feature-icon {
          display: inline-flex;
          color: #7c3aed;
          flex-shrink: 0;
        }
        .hero-feature-label {
          white-space: nowrap;
        }
        .hero-subtitle {
          margin: 1rem 0 0;
          max-width: 44ch;
          font-size: clamp(1.02rem, 2vw, 1.16rem);
          color: #475569;
          line-height: 1.6;
        }
        .hero-cta-row {
          display: flex;
          flex-wrap: wrap;
          gap: 0.75rem;
          margin-top: 1.95rem;
        }
        .hero-cta-primary {
          padding: 1rem 1.75rem !important;
          font-size: 1.03rem !important;
          font-weight: 720 !important;
          box-shadow: 0 14px 30px rgba(124, 58, 237, 0.34) !important;
        }
        .hero-cta-secondary {
          padding: 0.92rem 1.3rem !important;
        }
        .hero-reassurance {
          margin: 1.3rem 0 0;
          font-size: 0.9rem;
          color: #64748b;
          font-weight: 520;
        }
        /* Homepage only — bouton auth bleu → violet AVOTE */
        .home-page .header-auth-cta--primary {
          border-color: #7c3aed !important;
          background: linear-gradient(180deg, #8b5cf6, #7c3aed) !important;
          box-shadow: 0 8px 22px rgba(124, 58, 237, 0.24) !important;
        }
        .home-page .header-auth-cta--primary:focus-visible {
          outline-color: #c4b5fd !important;
        }
        .home-page .header-auth-cta--pending.header-auth-cta--primary {
          border-color: #ddd6fe !important;
          background: #ede9fe !important;
        }
        .landing-hero-visual {
          width: 100%;
          min-width: 0;
        }
        .hero-mockup-wrap {
          position: relative;
          min-height: 492px;
          width: min(100%, 520px);
          margin-left: auto;
          margin-right: auto;
          display: flex;
          align-items: center;
          justify-content: flex-start;
          isolation: isolate;
          overflow: visible;
          padding: 12px 0 8px;
        }
        .hero-mockup-glow {
          position: absolute;
          border-radius: 999px;
          pointer-events: none;
          z-index: 0;
        }
        .hero-mockup-glow-a {
          width: 78%;
          aspect-ratio: 1 / 1;
          background: radial-gradient(circle, rgba(167, 139, 250, 0.34), rgba(237, 233, 254, 0.08) 58%, transparent 72%);
          filter: blur(10px);
        }
        .hero-mockup-glow-b {
          width: 46%;
          aspect-ratio: 1 / 1;
          right: 4%;
          bottom: 8%;
          background: radial-gradient(circle, rgba(196, 181, 253, 0.42), transparent 70%);
          filter: blur(16px);
        }
        .hero-phone {
          position: relative;
          z-index: 2;
          width: 248px;
          margin-left: 92px;
          border-radius: 2.15rem;
          padding: 0.52rem 0.48rem 0.58rem;
          background:
            linear-gradient(180deg, rgba(255, 255, 255, 0.16), transparent 22%),
            linear-gradient(160deg, #1e1b4b 0%, #0f172a 48%, #312e81 100%);
          box-shadow:
            0 28px 50px rgba(49, 46, 129, 0.28),
            0 8px 18px rgba(15, 23, 42, 0.16),
            0 0 0 1px rgba(255, 255, 255, 0.16) inset;
          animation: heroRise 0.7s ease-out both;
        }
        .hero-phone-btn {
          position: absolute;
          background: #312e81;
          border-radius: 2px;
        }
        .hero-phone-btn-silent {
          left: -2px;
          top: 78px;
          width: 3px;
          height: 18px;
        }
        .hero-phone-btn-vol {
          left: -2px;
          top: 108px;
          width: 3px;
          height: 36px;
        }
        .hero-phone-btn-power {
          right: -2px;
          top: 118px;
          width: 3px;
          height: 48px;
        }
        .hero-phone-screen {
          position: relative;
          border-radius: 1.62rem;
          background: linear-gradient(180deg, #ffffff 0%, #faf8ff 100%);
          padding: 0.72rem 0.78rem 0.82rem;
          min-height: 368px;
          display: flex;
          flex-direction: column;
          box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.7) inset;
        }
        .hero-phone-status {
          display: grid;
          grid-template-columns: 1fr auto 1fr;
          align-items: center;
          margin-bottom: 0.62rem;
          color: #312e81;
          font-size: 0.62rem;
          font-weight: 740;
        }
        .hero-phone-island {
          width: 72px;
          height: 16px;
          border-radius: 999px;
          background: #0f172a;
        }
        .hero-phone-status-icons {
          display: inline-flex;
          justify-content: flex-end;
          gap: 3px;
        }
        .hero-phone-status-icons i {
          display: block;
          width: 4px;
          height: 4px;
          border-radius: 999px;
          background: #7c3aed;
          opacity: 0.7;
        }
        .hero-phone-brand {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 0.4rem;
        }
        .hero-phone-logo {
          font-size: 0.68rem;
          font-weight: 820;
          letter-spacing: 0.08em;
          color: #6d28d9;
        }
        .hero-phone-live-chip {
          display: inline-flex;
          align-items: center;
          gap: 0.28rem;
          padding: 0.14rem 0.42rem;
          border-radius: 999px;
          background: #f5f3ff;
          color: #6d28d9;
          font-size: 0.58rem;
          font-weight: 760;
        }
        .hero-phone-kicker {
          margin: 0.72rem 0 0;
          font-size: 0.62rem;
          font-weight: 760;
          letter-spacing: 0.06em;
          text-transform: uppercase;
          color: #7c3aed;
        }
        .hero-phone-question {
          margin: 0.22rem 0 0;
          font-size: 0.98rem;
          line-height: 1.28;
          font-weight: 760;
          color: #0f172a;
        }
        .hero-phone-choices {
          margin-top: 0.78rem;
          display: grid;
          gap: 0.42rem;
        }
        .hero-choice {
          display: flex;
          align-items: center;
          gap: 0.48rem;
          width: 100%;
          text-align: left;
          border: 1px solid #e2e8f0;
          background: #f8fafc;
          color: #475569;
          border-radius: 12px;
          padding: 0.52rem 0.58rem;
          font-size: 0.78rem;
          font-weight: 650;
        }
        .hero-choice-radio {
          width: 14px;
          height: 14px;
          border-radius: 999px;
          border: 2px solid #cbd5e1;
          background: #fff;
          flex-shrink: 0;
        }
        .hero-choice-active {
          border: 2px solid #7c3aed;
          background: #f5f3ff;
          color: #5b21b6;
          font-weight: 740;
          padding: 0.48rem 0.54rem;
        }
        .hero-choice-active .hero-choice-radio {
          border-color: #7c3aed;
          background: #7c3aed;
          box-shadow: inset 0 0 0 2.5px #f5f3ff;
        }
        .hero-phone-saved {
          margin: auto 0 0;
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 0.38rem;
          border-radius: 999px;
          border: 1px solid #ddd6fe;
          background: #f5f3ff;
          color: #5b21b6;
          padding: 0.48rem 0.7rem;
          font-size: 0.76rem;
          font-weight: 740;
        }
        .hero-phone-saved-icon {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          width: 16px;
          height: 16px;
          border-radius: 999px;
          background: #7c3aed;
          color: #fff;
          font-size: 0.62rem;
          line-height: 1;
        }
        .hero-live-anchor {
          position: absolute;
          right: 0;
          bottom: 22px;
          z-index: 3;
          width: 186px;
          animation: heroRise 0.75s ease-out 0.12s both;
        }
        .hero-live-card {
          border-radius: 18px;
          background: rgba(255, 255, 255, 0.94);
          border: 1px solid rgba(221, 214, 254, 0.95);
          box-shadow:
            0 22px 42px rgba(76, 29, 149, 0.16),
            0 0 0 1px rgba(255, 255, 255, 0.55) inset;
          backdrop-filter: blur(12px);
          padding: 0.78rem 0.82rem 0.7rem;
          animation: heroFloat 5.4s ease-in-out 0.9s infinite;
        }
        .hero-live-head {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 0.4rem;
          margin-bottom: 0.58rem;
        }
        .hero-live-kicker {
          display: inline-flex;
          align-items: center;
          gap: 0.32rem;
          font-size: 0.62rem;
          font-weight: 800;
          color: #6d28d9;
          letter-spacing: 0.08em;
        }
        .hero-live-count {
          font-size: 0.62rem;
          font-weight: 680;
          color: #64748b;
          white-space: nowrap;
        }
        .hero-live-dot {
          width: 7px;
          height: 7px;
          border-radius: 50%;
          background: #ef4444;
          box-shadow: 0 0 0 0 rgba(239, 68, 68, 0.4);
          animation: heroPulse 2.6s ease-out infinite;
        }
        .hero-live-row {
          margin-bottom: 0.42rem;
        }
        .hero-live-line {
          display: flex;
          justify-content: space-between;
          align-items: baseline;
          gap: 0.4rem;
          margin-bottom: 4px;
          font-size: 0.68rem;
          font-weight: 640;
          color: #475569;
        }
        .hero-live-track {
          height: 7px;
          border-radius: 999px;
          background: #ede9fe;
          overflow: hidden;
        }
        .hero-live-fill {
          height: 100%;
          border-radius: 999px;
          background: linear-gradient(90deg, #c4b5fd 0%, #7c3aed 100%);
          transform-origin: left center;
          animation: heroBars 0.9s cubic-bezier(0.22, 1, 0.36, 1) both;
          animation-delay: var(--hero-bar-delay, 0.28s);
        }
        .hero-live-note {
          margin: 0.15rem 0 0;
          font-size: 0.58rem;
          font-weight: 640;
          letter-spacing: 0.04em;
          text-transform: uppercase;
          color: #94a3b8;
        }
        .hero-qr-card {
          position: absolute;
          left: 0;
          top: 42px;
          z-index: 4;
          width: 96px;
          border-radius: 18px;
          border: 1px solid #ede9fe;
          background: #fff;
          box-shadow:
            0 16px 32px rgba(76, 29, 149, 0.12),
            0 2px 6px rgba(15, 23, 42, 0.04);
          padding: 0.48rem 0.48rem 0.42rem;
          animation: heroRise 0.7s ease-out 0.08s both;
        }
        .hero-qr-mark {
          display: block;
          width: 100%;
          height: auto;
          border-radius: 10px;
        }
        .hero-qr-caption {
          display: block;
          margin-top: 0.32rem;
          text-align: center;
          font-size: 0.56rem;
          font-weight: 720;
          letter-spacing: 0.03em;
          color: #6d28d9;
        }
        @keyframes heroPulse {
          0% { box-shadow: 0 0 0 0 rgba(239, 68, 68, 0.42); }
          70% { box-shadow: 0 0 0 6px rgba(239, 68, 68, 0); }
          100% { box-shadow: 0 0 0 0 rgba(239, 68, 68, 0); }
        }
        @keyframes heroFloat {
          0%, 100% { transform: translateY(0); }
          50% { transform: translateY(-6px); }
        }
        @keyframes heroBars {
          from { transform: scaleX(0); }
          to { transform: scaleX(1); }
        }
        @keyframes heroRise {
          from { opacity: 0; transform: translateY(12px); }
          to { opacity: 1; transform: translateY(0); }
        }
        @media (prefers-reduced-motion: reduce) {
          .hero-phone,
          .hero-qr-card,
          .hero-live-anchor,
          .hero-live-card,
          .hero-live-fill,
          .hero-live-dot {
            animation: none !important;
          }
          .hero-phone,
          .hero-qr-card,
          .hero-live-anchor {
            opacity: 1;
            transform: none;
          }
          .hero-live-fill {
            transform: none;
          }
        }
        @media (min-width: 980px) {
          .landing-hero {
            grid-template-columns: minmax(0, 1fr) minmax(420px, 520px);
            gap: clamp(2.4rem, 4vw, 3.6rem);
          }
        }
        @media (max-width: 979px) {
          .landing-hero {
            text-align: left;
          }
          .hero-title {
            max-width: 18ch;
          }
        }
        @media (max-width: 760px) {
          .landing-hero {
            display: flex;
            flex-direction: column;
            gap: 2rem;
          }
          .hero-title,
          .hero-subtitle,
          .hero-reassurance {
            text-align: left;
          }
          .hero-feature-strip {
            max-width: 100%;
          }
          .hero-feature-chip {
            font-size: 0.74rem;
            padding: 0.28rem 0.55rem;
          }
          .hero-cta-row {
            justify-content: flex-start;
          }
          .hero-mockup-wrap {
            min-height: 0;
            width: 100%;
            max-width: 360px;
            display: grid;
            grid-template-columns: 108px minmax(0, 1fr);
            grid-template-areas:
              "phone phone"
              "qr live";
            gap: 0.75rem 0.7rem;
            align-items: start;
            padding: 0.2rem 0 0.1rem;
          }
          .hero-mockup-glow-a {
            width: 86%;
            top: 4%;
          }
          .hero-mockup-glow-b {
            display: none;
          }
          .hero-phone {
            grid-area: phone;
            width: min(78vw, 268px);
            margin-left: 0;
            justify-self: center;
          }
          .hero-phone-screen {
            min-height: 0;
          }
          .hero-qr-card {
            position: relative;
            grid-area: qr;
            left: auto;
            top: auto;
            width: 100%;
            align-self: center;
            display: flex;
            flex-direction: column;
            justify-content: center;
          }
          .hero-live-anchor {
            position: relative;
            grid-area: live;
            right: auto;
            bottom: auto;
            width: 100%;
          }
          .hero-live-card {
            animation: none;
          }
          .hero-live-count {
            white-space: normal;
            text-align: right;
          }
        }
        .how-premium-wrap {
          position: relative;
          border-radius: 22px;
          border: 1px solid #ddd6fe;
          background:
            radial-gradient(760px 220px at 50% -8%, rgba(124, 58, 237, 0.1), transparent 62%),
            linear-gradient(160deg, #fafcff 0%, #ffffff 50%, #faf5ff 100%);
          padding: clamp(1.3rem, 3.4vw, 2rem);
          box-shadow: 0 18px 42px rgba(76, 29, 149, 0.07);
          overflow: hidden;
        }
        .how-premium-head {
          text-align: center;
          max-width: 760px;
          margin: 0 auto;
        }
        .how-eyebrow {
          margin: 0 0 0.5rem;
          font-size: 0.7rem;
          font-weight: 700;
          letter-spacing: 0.1em;
          text-transform: uppercase;
          color: #7c3aed;
        }
        .how-title {
          margin: 0;
          font-size: clamp(1.3rem, 3vw, 1.8rem);
          line-height: 1.16;
          letter-spacing: -0.03em;
          font-weight: 800;
          color: #0f172a;
        }
        .how-subtitle {
          margin: 0.8rem auto 0;
          max-width: 62ch;
          font-size: clamp(0.95rem, 2vw, 1.02rem);
          line-height: 1.55;
          color: #64748b;
        }
        .how-timeline {
          margin: clamp(1rem, 2.4vw, 1.35rem) auto 0;
          width: min(880px, 92%);
          height: 1px;
          background: linear-gradient(90deg, rgba(196,181,253,0) 0%, rgba(196,181,253,0.75) 20%, rgba(196,181,253,0.75) 80%, rgba(196,181,253,0) 100%);
        }
        .how-grid {
          margin-top: clamp(1rem, 2.8vw, 1.45rem);
          display: grid;
          gap: 0.9rem;
          grid-template-columns: 1fr;
        }
        .how-card {
          position: relative;
          border-radius: 16px;
          border: 1px solid #e9d5ff;
          background: rgba(255, 255, 255, 0.92);
          box-shadow:
            0 8px 22px rgba(15, 23, 42, 0.05),
            inset 0 1px 0 rgba(255, 255, 255, 0.95);
          padding: clamp(0.95rem, 2.2vw, 1.15rem);
          min-height: 170px;
          display: flex;
          flex-direction: column;
          transition: transform .22s ease, box-shadow .22s ease, border-color .22s ease;
        }
        .how-card:hover {
          transform: translateY(-3px);
          border-color: #c4b5fd;
          box-shadow:
            0 14px 34px rgba(91, 33, 182, 0.12),
            inset 0 1px 0 rgba(255, 255, 255, 0.95);
        }
        .how-card-top {
          display: flex;
          align-items: center;
          justify-content: flex-start;
          gap: 0.45rem;
          margin-bottom: 0.75rem;
        }
        .how-step {
          display: inline-block;
          border-radius: 999px;
          border: 1px solid #d8b4fe;
          background: #faf5ff;
          padding: 0.22rem 0.52rem;
          font-size: 0.68rem;
          font-weight: 800;
          color: #7c3aed;
          letter-spacing: 0.06em;
        }
        .how-icon {
          display: none;
        }
        .how-card-title {
          margin: 0 0 0.35rem;
          font-size: 1rem;
          line-height: 1.3;
          font-weight: 760;
          color: #111827;
        }
        .how-card-line {
          margin: 0;
          font-size: 0.92rem;
          line-height: 1.5;
          color: #64748b;
        }
        .how-micro,
        .how-micro-compose,
        .how-micro-qr,
        .how-micro-bars,
        .how-card-micro {
          display: none;
        }
        @media (min-width: 1200px) {
          .how-grid {
            grid-template-columns: repeat(4, 1fr);
            gap: 0.95rem;
          }
        }
        @media (min-width: 760px) and (max-width: 1199px) {
          .how-grid {
            grid-template-columns: repeat(2, 1fr);
            gap: 0.95rem;
          }
        }
        .event-page-wrap {
          position: relative;
          border-radius: 22px;
          border: 1px solid #ddd6fe;
          background:
            radial-gradient(820px 240px at 50% 0%, rgba(124, 58, 237, 0.11), transparent 58%),
            linear-gradient(165deg, #fafcff 0%, #ffffff 48%, #f5f3ff 100%);
          padding: clamp(1.35rem, 3.6vw, 2.15rem);
          box-shadow: 0 20px 44px rgba(76, 29, 149, 0.08);
          overflow: hidden;
        }
        .event-page-head {
          text-align: center;
          max-width: 720px;
          margin: 0 auto;
        }
        .event-page-eyebrow {
          margin: 0 0 0.5rem;
          font-size: 0.7rem;
          font-weight: 700;
          letter-spacing: 0.1em;
          text-transform: uppercase;
          color: #7c3aed;
        }
        .event-page-title {
          margin: 0;
          font-size: clamp(1.28rem, 3.1vw, 1.85rem);
          line-height: 1.14;
          letter-spacing: -0.03em;
          font-weight: 800;
          color: #0f172a;
        }
        .event-page-subtitle {
          margin: 0.85rem auto 0;
          max-width: 52ch;
          font-size: clamp(0.95rem, 2vw, 1.05rem);
          line-height: 1.55;
          color: #64748b;
        }
        .event-page-spaces {
          margin-top: clamp(1.1rem, 2.8vw, 1.45rem);
          display: grid;
          gap: 0.65rem;
          grid-template-columns: 1fr 1fr;
        }
        .event-page-space {
          border-radius: 14px;
          border: 1px solid #e9d5ff;
          background: rgba(255, 255, 255, 0.9);
          padding: 0.75rem 0.8rem;
          box-shadow:
            0 6px 16px rgba(15, 23, 42, 0.04),
            inset 0 1px 0 rgba(255, 255, 255, 0.95);
        }
        .event-page-space-title {
          margin: 0 0 0.2rem;
          font-size: 0.9rem;
          font-weight: 760;
          color: #111827;
          line-height: 1.25;
        }
        .event-page-space-line {
          margin: 0;
          font-size: 0.8rem;
          line-height: 1.4;
          color: #64748b;
        }
        @media (min-width: 900px) {
          .event-page-spaces {
            grid-template-columns: repeat(3, minmax(0, 1fr));
            gap: 0.75rem;
          }
        }
        .event-page-mockup-slot {
          margin-top: clamp(1rem, 2.4vw, 1.35rem);
          margin-bottom: clamp(0.35rem, 1vw, 0.55rem);
          display: flex;
          justify-content: center;
        }
        .event-page-mockup-wrap {
          position: relative;
          width: min(100%, 850px);
          margin: 0 auto;
          display: flex;
          flex-direction: column;
          align-items: center;
          isolation: isolate;
        }
        .event-page-mockup-img {
          display: block;
          width: auto;
          max-width: 100%;
          height: auto;
          max-height: min(46vw, 400px);
        }
        .event-page-mockup-caption {
          margin: 0.4rem 0 0;
          font-size: 0.72rem;
          line-height: 1.35;
          color: #94a3b8;
          font-weight: 500;
          text-align: center;
        }
        @media (max-width: 759px) {
          .event-page-mockup-img {
            max-height: min(52vw, 260px);
          }
        }
        .event-page-steps {
          margin-top: clamp(1.25rem, 3vw, 1.65rem);
          display: grid;
          gap: 0.85rem;
          grid-template-columns: 1fr;
        }
        .event-page-step {
          border-radius: 16px;
          border: 1px solid #e9d5ff;
          background: rgba(255, 255, 255, 0.9);
          padding: clamp(0.95rem, 2.2vw, 1.1rem);
          box-shadow:
            0 8px 20px rgba(15, 23, 42, 0.04),
            inset 0 1px 0 rgba(255, 255, 255, 0.95);
          transition: transform 0.22s ease, border-color 0.22s ease, box-shadow 0.22s ease;
        }
        .event-page-step:hover {
          transform: translateY(-2px);
          border-color: #c4b5fd;
          box-shadow: 0 12px 28px rgba(91, 33, 182, 0.1);
        }
        .event-page-step-icon {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          width: 2.1rem;
          height: 2.1rem;
          border-radius: 12px;
          background: #f5f3ff;
          border: 1px solid #ede9fe;
          font-size: 1rem;
          margin-bottom: 0.55rem;
        }
        .event-page-step-title {
          margin: 0 0 0.32rem;
          font-size: 0.98rem;
          font-weight: 760;
          color: #111827;
          line-height: 1.25;
        }
        .event-page-step-line {
          margin: 0;
          font-size: 0.9rem;
          line-height: 1.48;
          color: #64748b;
        }
        .event-page-cta-block {
          margin-top: clamp(1.2rem, 2.8vw, 1.55rem);
          display: flex;
          flex-direction: column;
          align-items: center;
          text-align: center;
          gap: 0.75rem;
          max-width: 36rem;
          margin-left: auto;
          margin-right: auto;
        }
        .event-page-cta-lead {
          margin: 0;
          font-size: clamp(0.92rem, 2.2vw, 1.02rem);
          line-height: 1.55;
          color: #475569;
          font-weight: 500;
        }
        .event-page-cta-demo {
          width: min(100%, 26rem);
          min-height: 2.85rem;
          padding: 0.78rem 1.2rem !important;
          font-size: 0.95rem !important;
          font-weight: 700 !important;
          text-align: center;
          box-sizing: border-box;
        }
        .event-page-cta-demo:hover {
          filter: brightness(1.05);
        }
        .event-page-cta-note {
          margin: 0;
          font-size: 0.72rem;
          line-height: 1.35;
          color: #94a3b8;
          font-weight: 500;
        }
        @media (min-width: 900px) {
          .event-page-steps {
            grid-template-columns: repeat(3, minmax(0, 1fr));
            gap: 0.95rem;
          }
        }
        .live-premium-wrap {
          position: relative;
          border-radius: 24px;
          border: 1px solid #ddd6fe;
          background:
            radial-gradient(900px 260px at 50% -10%, rgba(124, 58, 237, 0.12), transparent 62%),
            linear-gradient(160deg, #faf5ff 0%, #ffffff 52%, #f8fafc 100%);
          padding: clamp(1.45rem, 3.8vw, 2.3rem);
          box-shadow: 0 22px 48px rgba(76, 29, 149, 0.08);
        }
        .live-premium-head {
          text-align: center;
          max-width: 640px;
          margin: 0 auto;
        }
        .live-eyebrow {
          margin: 0 0 0.45rem;
          font-size: 0.72rem;
          font-weight: 700;
          letter-spacing: 0.12em;
          text-transform: uppercase;
          color: #7c3aed;
        }
        .live-title {
          margin: 0;
          font-size: clamp(1.35rem, 3.2vw, 1.85rem);
          font-weight: 800;
          letter-spacing: -0.03em;
          line-height: 1.15;
          color: #4c1d95;
        }
        .live-subtitle {
          margin: 0.75rem auto 0;
          max-width: 48ch;
          font-size: clamp(0.95rem, 2.2vw, 1.05rem);
          color: #64748b;
        }
        .live-grid {
          margin-top: clamp(1.2rem, 3.4vw, 1.8rem);
          display: grid;
          gap: 0.95rem;
          grid-template-columns: 1fr;
        }
        .live-card {
          border-radius: 18px;
          border: 1px solid #e9d5ff;
          background: rgba(255, 255, 255, 0.9);
          box-shadow:
            0 10px 28px rgba(15, 23, 42, 0.06),
            inset 0 1px 0 rgba(255, 255, 255, 0.95);
          padding: clamp(1rem, 2.4vw, 1.2rem);
          min-height: 172px;
          display: flex;
          flex-direction: column;
          transition: transform .22s ease, box-shadow .22s ease, border-color .22s ease;
        }
        .live-card:hover {
          transform: translateY(-3px);
          border-color: #c4b5fd;
          box-shadow:
            0 18px 40px rgba(91, 33, 182, 0.14),
            inset 0 1px 0 rgba(255, 255, 255, 0.95);
        }
        .live-card-top {
          display: flex;
          align-items: center;
          justify-content: space-between;
          margin-bottom: 0.72rem;
        }
        .live-icon {
          width: 2.2rem;
          height: 2.2rem;
          border-radius: 11px;
          display: grid;
          place-items: center;
          border: 1px solid #ddd6fe;
          background: #faf5ff;
          font-size: 1.06rem;
        }
        .live-badge {
          font-size: 0.7rem;
          font-weight: 800;
          letter-spacing: 0.08em;
          text-transform: uppercase;
          padding: 0.16rem 0.48rem;
          border-radius: 999px;
          border: 1px solid #c4b5fd;
          background: #f5f3ff;
          color: #6d28d9;
        }
        .live-card-title {
          margin: 0;
          font-size: 1rem;
          line-height: 1.34;
          font-weight: 750;
          color: #1f2937;
        }
        .live-mini {
          margin-top: 0.8rem;
          border-radius: 10px;
          border: 1px solid #ede9fe;
          background: #f8fafc;
          min-height: 34px;
          display: flex;
          align-items: center;
          padding: 0.45rem 0.6rem;
        }
        .live-pulse,
        .live-links,
        .live-check {
          display: block;
          width: 100%;
          height: 8px;
          border-radius: 999px;
          background: linear-gradient(90deg, #a78bfa 0%, #7c3aed 100%);
        }
        .live-pulse {
          width: 68%;
          box-shadow: 0 0 0 4px rgba(167, 139, 250, 0.22);
        }
        .live-links {
          width: 84%;
          background:
            linear-gradient(90deg, #a78bfa 0 30%, transparent 30% 36%, #8b5cf6 36% 64%, transparent 64% 70%, #7c3aed 70% 100%);
        }
        .live-check {
          width: 46%;
          background: linear-gradient(90deg, #7c3aed 0%, #4f46e5 100%);
          position: relative;
        }
        .live-check::after {
          content: "✓";
          position: absolute;
          right: -1.35rem;
          top: -0.48rem;
          font-size: 0.92rem;
          color: #7c3aed;
          font-weight: 800;
        }
        .live-card-micro {
          margin: auto 0 0;
          padding-top: 0.72rem;
          font-size: 0.73rem;
          font-weight: 600;
          color: #7c3aed;
        }
        @media (min-width: 820px) {
          .live-grid {
            grid-template-columns: repeat(3, 1fr);
            gap: 1.05rem;
          }
        }
        .results-dedicated-wrap {
          border-radius: 22px;
          border: 1px solid #ddd6fe;
          background:
            radial-gradient(680px 220px at 20% -10%, rgba(124, 58, 237, 0.1), transparent 62%),
            linear-gradient(155deg, #ffffff 0%, #f8fafc 54%, #faf5ff 100%);
          box-shadow: 0 20px 46px rgba(76, 29, 149, 0.08);
          padding: clamp(1.2rem, 3.5vw, 2rem);
          display: grid;
          gap: 1rem;
          grid-template-columns: 1fr;
          align-items: center;
        }
        .results-eyebrow {
          margin: 0 0 0.45rem;
          font-size: 0.72rem;
          font-weight: 700;
          letter-spacing: 0.12em;
          text-transform: uppercase;
          color: #7c3aed;
        }
        .results-title {
          margin: 0;
          font-size: clamp(1.2rem, 2.8vw, 1.7rem);
          font-weight: 800;
          line-height: 1.16;
          letter-spacing: -0.03em;
          color: #0f172a;
        }
        .results-slogan {
          margin: 0.55rem 0 0;
          font-size: 0.95rem;
          font-weight: 700;
          color: #5b21b6;
        }
        .results-explain {
          margin: 0.65rem 0 0;
          max-width: 52ch;
          font-size: 0.95rem;
          line-height: 1.55;
          color: #64748b;
        }
        .results-dedicated-visual {
          width: 100%;
          max-width: 460px;
          margin: 0 auto;
        }
        @media (min-width: 920px) {
          .results-dedicated-wrap {
            grid-template-columns: minmax(0, 1.15fr) minmax(0, 0.85fr);
            gap: 1.25rem;
          }
          .results-dedicated-copy {
            padding-right: 0.5rem;
          }
        }
        .usecase-scenarios-wrap {
          border-radius: 24px;
          border: 1px solid #e2e8f0;
          background:
            radial-gradient(720px 200px at 12% -8%, rgba(124, 58, 237, 0.08), transparent 60%),
            linear-gradient(165deg, #ffffff 0%, #f8fafc 50%, #faf5ff 100%);
          box-shadow: 0 18px 44px rgba(15, 23, 42, 0.06);
          padding: clamp(1.35rem, 3.8vw, 2.1rem);
        }
        .usecase-scenarios-head {
          text-align: center;
          max-width: 640px;
          margin: 0 auto 1.25rem;
        }
        .usecase-scenarios-eyebrow {
          margin: 0 0 0.45rem;
          font-size: 0.72rem;
          font-weight: 700;
          letter-spacing: 0.12em;
          text-transform: uppercase;
          color: #7c3aed;
        }
        .usecase-scenarios-title {
          margin: 0;
          font-size: clamp(1.25rem, 3vw, 1.85rem);
          font-weight: 800;
          line-height: 1.15;
          letter-spacing: -0.03em;
          color: #0f172a;
        }
        .usecase-scenarios-subtitle {
          margin: 0.75rem auto 0;
          max-width: 48ch;
          font-size: clamp(0.88rem, 2vw, 0.98rem);
          line-height: 1.55;
          color: #64748b;
        }
        .usecase-scenarios-grid {
          display: grid;
          gap: 1rem;
          grid-template-columns: 1fr;
        }
        @media (min-width: 640px) {
          .usecase-scenarios-grid {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }
        }
        @media (min-width: 1100px) {
          .usecase-scenarios-grid {
            grid-template-columns: repeat(4, minmax(0, 1fr));
            gap: 1.05rem;
          }
        }
        .usecase-scen-card {
          border-radius: 16px;
          border: 1px solid #e2e8f0;
          background: #ffffff;
          padding: 1rem 1rem 0.95rem;
          display: flex;
          flex-direction: column;
          gap: 0.55rem;
          min-height: 100%;
          transition: border-color 0.2s ease, box-shadow 0.2s ease, transform 0.2s ease;
        }
        .usecase-scen-card:hover {
          border-color: #c4b5fd;
          box-shadow: 0 12px 28px rgba(124, 58, 237, 0.1);
          transform: translateY(-2px);
        }
        .usecase-scen-card-top {
          display: flex;
          align-items: center;
          gap: 0.55rem;
        }
        .usecase-scen-icon {
          font-size: 1.35rem;
          line-height: 1;
        }
        .usecase-scen-card-title {
          margin: 0;
          font-size: 1rem;
          font-weight: 800;
          color: #0f172a;
          letter-spacing: -0.02em;
        }
        .usecase-scen-card-text {
          margin: 0;
          font-size: 0.84rem;
          line-height: 1.5;
          color: #64748b;
          flex: 1;
        }
        .usecase-scen-ui {
          margin-top: 0.35rem;
          padding-top: 0.65rem;
          border-top: 1px solid #f1f5f9;
        }
        .usecase-scen-ui-bars .usecase-scen-ui-row {
          display: flex;
          justify-content: space-between;
          font-size: 0.68rem;
          font-weight: 700;
          color: #475569;
          margin-bottom: 0.2rem;
        }
        .usecase-scen-ui-bars .usecase-scen-ui-row + .usecase-scen-track {
          margin-bottom: 0.45rem;
        }
        .usecase-scen-track {
          height: 6px;
          border-radius: 999px;
          background: #f1f5f9;
          overflow: hidden;
        }
        .usecase-scen-fill {
          height: 100%;
          border-radius: 999px;
          background: linear-gradient(90deg, #7c3aed, #a78bfa);
        }
        .usecase-scen-fill-soft {
          background: linear-gradient(90deg, #94a3b8, #cbd5e1);
        }
        .usecase-scen-ui-vote {
          display: flex;
          flex-wrap: wrap;
          gap: 0.35rem;
        }
        .usecase-scen-pill {
          font-size: 0.65rem;
          font-weight: 700;
          padding: 0.28rem 0.55rem;
          border-radius: 999px;
          border: 1px solid #e2e8f0;
          color: #64748b;
          background: #f8fafc;
        }
        .usecase-scen-pill-on {
          border-color: #a78bfa;
          background: #f5f3ff;
          color: #5b21b6;
        }
        .usecase-scen-pill-muted {
          opacity: 0.65;
        }
        .usecase-scen-q {
          font-size: 0.68rem;
          font-weight: 700;
          color: #475569;
          margin-bottom: 0.4rem;
        }
        .usecase-scen-qopts {
          display: flex;
          gap: 0.35rem;
        }
        .usecase-scen-qopt {
          width: 1.65rem;
          height: 1.65rem;
          border-radius: 8px;
          border: 1px solid #e2e8f0;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 0.72rem;
          font-weight: 800;
          color: #64748b;
          background: #f8fafc;
        }
        .usecase-scen-qopt-ok {
          border-color: #86efac;
          background: #ecfdf5;
          color: #166534;
        }
        .usecase-scen-live-badge {
          display: inline-flex;
          align-items: center;
          gap: 0.35rem;
          font-size: 0.62rem;
          font-weight: 800;
          letter-spacing: 0.06em;
          color: #b91c1c;
          margin-bottom: 0.45rem;
        }
        .usecase-scen-live-dot {
          width: 6px;
          height: 6px;
          border-radius: 50%;
          background: #ef4444;
          box-shadow: 0 0 0 3px rgba(239, 68, 68, 0.25);
        }
        .usecase-scen-live-caption {
          margin: 0.35rem 0 0;
          font-size: 0.65rem;
          color: #94a3b8;
        }
        .usecase-scenarios-cta {
          display: flex;
          flex-wrap: wrap;
          gap: 0.65rem;
          justify-content: center;
          margin-top: 1.35rem;
        }
        .usecases-wrap {
          border-radius: 24px;
          border: 1px solid #ddd6fe;
          background:
            radial-gradient(780px 220px at 50% -10%, rgba(124, 58, 237, 0.12), transparent 65%),
            linear-gradient(160deg, #f8fafc 0%, #ffffff 55%, #faf5ff 100%);
          box-shadow: 0 22px 52px rgba(76, 29, 149, 0.08);
          padding: clamp(1.35rem, 3.8vw, 2.2rem);
        }
        .usecases-head {
          text-align: center;
          max-width: 690px;
          margin: 0 auto;
        }
        .usecases-eyebrow {
          margin: 0 0 0.48rem;
          font-size: 0.72rem;
          font-weight: 700;
          letter-spacing: 0.12em;
          text-transform: uppercase;
          color: #7c3aed;
        }
        .usecases-title {
          margin: 0;
          font-size: clamp(1.4rem, 3.2vw, 1.95rem);
          line-height: 1.15;
          letter-spacing: -0.03em;
          font-weight: 800;
          color: #0f172a;
        }
        .usecases-subtitle {
          margin: 0.8rem auto 0;
          max-width: 50ch;
          font-size: clamp(0.9rem, 2.2vw, 1rem);
          color: #64748b;
          line-height: 1.55;
        }
        .usecases-highlight {
          margin: 1rem auto 0;
          max-width: 760px;
          border: 1px solid #d8b4fe;
          border-radius: 14px;
          background: linear-gradient(135deg, #faf5ff 0%, #fff 100%);
          padding: 0.8rem 0.95rem;
          display: flex;
          align-items: flex-start;
          gap: 0.7rem;
        }
        .usecases-highlight p {
          margin: 0;
          color: #4b5563;
          font-size: 0.87rem;
          line-height: 1.45;
        }
        .usecases-highlight-pill {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          padding: 0.22rem 0.52rem;
          border-radius: 999px;
          background: #f5f3ff;
          border: 1px solid #c4b5fd;
          color: #6d28d9;
          font-size: 0.66rem;
          font-weight: 800;
          letter-spacing: 0.08em;
          text-transform: uppercase;
          flex-shrink: 0;
        }
        .usecases-grid {
          margin-top: 1.1rem;
          display: grid;
          gap: 0.9rem;
          grid-template-columns: 1fr;
        }
        .usecase-card {
          border-radius: 16px;
          border: 1px solid #e9d5ff;
          background: rgba(255, 255, 255, 0.9);
          box-shadow:
            0 10px 30px rgba(15, 23, 42, 0.06),
            inset 0 1px 0 rgba(255, 255, 255, 0.95);
          padding: 0.95rem 1rem;
          transition: transform .22s ease, box-shadow .22s ease, border-color .22s ease;
        }
        .usecase-card:hover {
          transform: translateY(-2px);
          border-color: #c4b5fd;
          box-shadow:
            0 18px 42px rgba(91, 33, 182, 0.14),
            inset 0 1px 0 rgba(255, 255, 255, 0.95);
        }
        .usecase-card-top {
          display: flex;
          align-items: center;
          gap: 0.58rem;
          margin-bottom: 0.6rem;
        }
        .usecase-icon {
          width: 1.95rem;
          height: 1.95rem;
          border-radius: 10px;
          display: grid;
          place-items: center;
          border: 1px solid #ddd6fe;
          background: #faf5ff;
          font-size: 0.95rem;
          flex-shrink: 0;
        }
        .usecase-title {
          margin: 0;
          font-size: 0.94rem;
          line-height: 1.3;
          font-weight: 760;
          color: #111827;
        }
        .usecase-points {
          margin: 0;
          padding: 0 0 0 1.05rem;
          display: grid;
          gap: 0.28rem;
          color: #64748b;
          font-size: 0.82rem;
          line-height: 1.45;
        }
        .usecase-points li::marker {
          color: #8b5cf6;
        }
        @media (min-width: 700px) {
          .usecases-grid {
            grid-template-columns: 1fr 1fr;
          }
        }
        @media (min-width: 1040px) {
          .usecases-grid {
            grid-template-columns: repeat(4, 1fr);
          }
        }
        .home-section {
          padding-top: clamp(1.7rem, 4.2vw, 2.6rem);
          padding-bottom: clamp(1.7rem, 4.2vw, 2.6rem);
          scroll-margin-top: 5.5rem;
        }
        .home-mini-discover {
          border-radius: 22px;
          border: 1px solid #ddd6fe;
          background:
            radial-gradient(760px 220px at 12% -8%, rgba(124, 58, 237, 0.1), transparent 62%),
            linear-gradient(165deg, #ffffff 0%, #f8fafc 52%, #faf5ff 100%);
          box-shadow: 0 18px 42px rgba(76, 29, 149, 0.07);
          padding: clamp(1.15rem, 3vw, 1.7rem);
        }
        .home-mini-discover-head {
          text-align: center;
          max-width: 40rem;
          margin: 0 auto 1rem;
        }
        .home-mini-discover-title {
          margin: 0;
          font-size: clamp(1.25rem, 3vw, 1.7rem);
          font-weight: 800;
          letter-spacing: -0.03em;
          color: #0f172a;
        }
        .home-mini-discover-lead {
          margin: 0.55rem auto 0;
          color: #64748b;
          font-size: 0.95rem;
          line-height: 1.5;
        }
        .home-mini-discover-search {
          display: grid;
          gap: 0.6rem;
          margin-bottom: 0.85rem;
        }
        @media (min-width: 760px) {
          .home-mini-discover-search {
            grid-template-columns: minmax(0, 1.7fr) minmax(0, 1fr);
          }
        }
        .home-mini-discover-search label {
          position: relative;
          display: block;
        }
        .home-mini-discover-search input {
          width: 100%;
          min-height: 44px;
          padding: 0.5rem 0.85rem 0.5rem 2.35rem;
          border-radius: 999px;
          border: 1px solid #ddd6fe;
          background: #fff;
          font-size: 0.92rem;
          color: #0f172a;
          box-sizing: border-box;
        }
        .home-mini-discover-search input:focus {
          outline: 2px solid rgba(124, 58, 237, 0.35);
          outline-offset: 1px;
        }
        .home-mini-discover-icon {
          position: absolute;
          left: 0.8rem;
          top: 50%;
          transform: translateY(-50%);
          color: #94a3b8;
          display: inline-flex;
          pointer-events: none;
        }
        .home-mini-discover-tabs {
          display: grid;
          grid-template-columns: repeat(4, minmax(0, 1fr));
          border-bottom: 1px solid #e2e8f0;
          margin-bottom: 0.95rem;
        }
        .home-mini-discover-tab {
          min-width: 0;
          padding: 0.62rem 0.2rem;
          border: none;
          background: transparent;
          color: #64748b;
          font-weight: 800;
          font-size: clamp(0.72rem, 2.6vw, 0.88rem);
          cursor: pointer;
          border-bottom: 2px solid transparent;
          margin-bottom: -1px;
        }
        .home-mini-discover-tab.is-active {
          color: #7c3aed;
          border-bottom-color: #7c3aed;
        }
        .home-mini-discover-grid {
          display: grid;
          grid-template-columns: 1fr;
          gap: 0.9rem;
        }
        @media (min-width: 700px) {
          .home-mini-discover-grid {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }
        }
        @media (min-width: 1024px) {
          .home-mini-discover-grid {
            grid-template-columns: repeat(3, minmax(0, 1fr));
          }
        }
        .home-mini-discover-card {
          position: relative;
          min-width: 0;
        }
        .home-mini-discover-demo {
          display: inline-flex;
          margin: 0 0 0.4rem;
          padding: 0.18rem 0.5rem;
          border-radius: 999px;
          border: 1px solid #c4b5fd;
          background: #f5f3ff;
          color: #6d28d9;
          font-size: 0.7rem;
          font-weight: 800;
          letter-spacing: 0.04em;
          text-transform: uppercase;
        }
        .home-mini-discover-empty {
          border: 1px dashed #ddd6fe;
          border-radius: 14px;
          padding: 1.15rem 1rem;
          background: rgba(255, 255, 255, 0.86);
          text-align: center;
        }
        .home-mini-discover-empty-title {
          margin: 0 0 0.3rem;
          font-weight: 800;
          color: #1e293b;
        }
        .home-mini-discover-empty-body {
          margin: 0 auto;
          max-width: 36rem;
          color: #64748b;
          line-height: 1.5;
          font-size: 0.92rem;
        }
        .home-mini-discover-status {
          margin: 0.4rem 0 0;
          color: #64748b;
          font-size: 0.9rem;
        }
        .home-mini-discover-error {
          margin: 0.4rem 0 0;
          color: #b91c1c;
          font-weight: 700;
        }
        .home-mini-discover-cta {
          display: flex;
          justify-content: center;
          margin-top: 1rem;
        }
        .home-mini-discover-all {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          min-height: 2.7rem;
          padding: 0.65rem 1.15rem;
          border-radius: 10px;
          border: 2px solid #ddd6fe;
          background: #fff;
          color: #5b21b6;
          font-weight: 700;
          text-decoration: none;
        }
        .usecases-photo-grid {
          margin-top: 1.15rem;
          display: grid;
          gap: 0.95rem;
          grid-template-columns: 1fr;
        }
        .usecase-photo-card {
          overflow: hidden;
          border-radius: 16px;
          border: 1px solid #e9d5ff;
          background: rgba(255, 255, 255, 0.94);
          box-shadow:
            0 10px 28px rgba(15, 23, 42, 0.05),
            inset 0 1px 0 rgba(255, 255, 255, 0.95);
          display: flex;
          flex-direction: column;
          min-width: 0;
        }
        .usecase-photo-media {
          position: relative;
          width: 100%;
          aspect-ratio: 4 / 3;
          background: #f5f3ff;
          overflow: hidden;
        }
        .usecase-photo-img {
          display: block;
          width: 100%;
          height: 100%;
          object-fit: cover;
        }
        .usecase-photo-copy {
          padding: 0.95rem 1.05rem 1.1rem;
        }
        .usecase-photo-copy h3 {
          margin: 0 0 0.35rem;
          font-size: 0.98rem;
          line-height: 1.3;
          font-weight: 760;
          color: #111827;
        }
        .usecase-photo-copy p {
          margin: 0;
          color: #64748b;
          font-size: 0.86rem;
          line-height: 1.5;
        }
        @media (min-width: 700px) {
          .usecases-photo-grid {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }
        }
        @media (min-width: 1100px) {
          .usecases-photo-grid {
            grid-template-columns: repeat(4, minmax(0, 1fr));
          }
        }
        .home-final-cta {
          text-align: center;
          padding: clamp(2rem, 5vw, 3rem) 1.25rem;
          border-radius: 20px;
          background: linear-gradient(135deg, #ede9fe 0%, #fae8ff 100%);
          border: 1px solid #ddd6fe;
          margin-bottom: 0.4rem;
        }
        .home-final-cta h2 {
          font-size: clamp(1.2rem, 2.6vw, 1.55rem);
          font-weight: 800;
          margin: 0 0 1.15rem;
          color: #4c1d95;
          letter-spacing: -0.03em;
        }
        .home-final-cta-row {
          display: flex;
          flex-wrap: wrap;
          gap: 0.75rem;
          justify-content: center;
        }
        .home-visually-hidden {
          position: absolute;
          width: 1px;
          height: 1px;
          padding: 0;
          margin: -1px;
          overflow: hidden;
          clip: rect(0, 0, 0, 0);
          white-space: nowrap;
          border: 0;
        }
      `}</style>
    </div>
  );
}
