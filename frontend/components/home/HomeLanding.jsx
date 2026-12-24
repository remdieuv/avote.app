import Image from "next/image";
import Link from "next/link";
import { CreateEventCta } from "@/components/auth/CreateEventCta";
import { HomeHeroVisual } from "@/components/home/HomeHeroVisual";
import { HomeMiniDiscover } from "@/components/home/HomeMiniDiscover";
import {
  HomeParticipantPreviews,
  LiveResultsCardCompact,
} from "@/components/home/HomeParticipantPreviews";
import {
  HOME_FINAL_CTA_LABEL,
  HOME_FINAL_CTA_TITLE,
  HOME_HOW_STEPS,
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
import {
  HERO_CTA_CREATE,
  HERO_CTA_DISCOVER,
  HERO_REASSURANCE,
  HERO_SIGNATURE,
  HERO_SUPPORT_TEXT,
  HERO_TITLE,
} from "@/lib/landingHero";
import { marketingContentShellStyle } from "@/lib/marketingLayout";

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

/**
 * @param {{
 *   hub?: {
 *     liveNow?: Array<Record<string, any>>;
 *     events?: Array<Record<string, any>>;
 *   };
 * }} props
 */
export function HomeLanding({ hub = { liveNow: [], events: [] } }) {
  return (
    <>
      <section
        id="hero"
        className="landing-hero-photo"
        aria-labelledby="home-hero-title"
      >
        <HomeHeroVisual />
        <div className="landing-hero-photo-shade" aria-hidden />
        <div className="landing-hero-photo-inner">
          <div className="landing-hero-text">
            <span className="hero-eyebrow">Particuliers et organisateurs</span>
            <h1 id="home-hero-title" className="hero-title">
              <span className="hero-title-line">{HERO_TITLE}</span>
              <span className="hero-title-accent">{HERO_SIGNATURE}</span>
            </h1>
            <p className="hero-subtitle">{HERO_SUPPORT_TEXT}</p>
            <div className="hero-cta-row">
              <Link
                href="/discover"
                className="hero-cta-primary"
                style={btnPrimary}
              >
                {HERO_CTA_DISCOVER}
              </Link>
              <CreateEventCta
                className="hero-cta-secondary"
                style={{
                  ...btnPrimary,
                  background: "#fff",
                  color: "#5b21b6",
                  border: "2px solid #ddd6fe",
                  boxShadow: "none",
                }}
              >
                {HERO_CTA_CREATE}
              </CreateEventCta>
            </div>
            <p className="hero-reassurance">{HERO_REASSURANCE}</p>
          </div>
        </div>
      </section>

      <div
        className="home-main"
        style={marketingContentShellStyle({
          paddingTop: "0.35rem",
          paddingBottom: "2.2rem",
        })}
      >
      <HomeMiniDiscover hub={hub} />

      <section
        className="home-section"
        aria-labelledby="landing-live-results-heading"
      >
        <div className="results-dedicated-wrap">
          <div className="results-dedicated-copy">
            <p className="results-eyebrow">Lecture instantanée</p>
            <h2 id="landing-live-results-heading" className="results-title">
              Vos résultats parlent en temps réel
            </h2>
            <p className="results-slogan">Un vote, un impact visuel immédiat.</p>
            <p className="results-explain">
              En Live animé, dès qu’un participant répond, les barres
              s’actualisent en direct. Régie, participants et écran voient la
              même dynamique au même moment — idéal pour rythmer une session.
            </p>
          </div>
          <div className="results-dedicated-visual">
            <LiveResultsCardCompact />
          </div>
        </div>
      </section>

      <section
        id="comment-ca-marche"
        className="home-section"
        aria-labelledby="home-how-heading"
      >
        <div className="how-premium-wrap">
          <div className="how-premium-head">
            <p className="how-eyebrow">Comment ça marche</p>
            <h2 id="home-how-heading" className="how-title">
              De la question au résultat, en quelques secondes.
            </h2>
            <p className="how-subtitle">
              Créez votre événement, partagez un QR code, puis faites participer
              votre public en Live animé ou en Libre-service, et affichez les
              résultats.
            </p>
          </div>
          <div className="how-timeline" aria-hidden />
          <div className="how-grid">
            {HOME_HOW_STEPS.map((step) => (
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

      <section
        id="mini-sites"
        className="home-section"
        aria-labelledby="event-page-heading"
      >
        <div className="event-page-wrap">
          <div className="event-page-head">
            <p className="event-page-eyebrow">Votre événement, visible</p>
            <h2 id="event-page-heading" className="event-page-title">
              Votre événement mérite son propre mini-site.
            </h2>
            <p className="event-page-subtitle">
              Un espace personnalisé pour informer, faire participer votre
              public et partager vos résultats.
            </p>
          </div>

          <div className="event-page-spaces" role="list">
            {HOME_MINISITE_SPACES.map((space) => (
              <article
                key={space.title}
                className="event-page-space"
                role="listitem"
              >
                <h3 className="event-page-space-title">{space.title}</h3>
                <p className="event-page-space-line">{space.line}</p>
              </article>
            ))}
          </div>

          <div className="event-page-mockup-slot">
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
          </div>

          <div className="event-page-steps" role="list">
            {HOME_MINISITE_MOMENTS.map((step) => (
              <article
                key={step.title}
                className="event-page-step"
                role="listitem"
              >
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

      <section id="live" className="home-section">
        <div className="live-premium-wrap">
          <div className="live-premium-head">
            <p className="live-eyebrow">Fiabilité produit</p>
            <h2 className="live-title">
              Deux façons de faire participer votre public
            </h2>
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
                badge: "Live",
                mini: "live-pulse",
              },
              {
                icon: "🔗",
                title: "Libre-service",
                micro: "Consultations et participation autonome, à son rythme",
                badge: "Libre",
                mini: "live-links",
              },
              {
                icon: "✨",
                title: "Aucune installation",
                micro: "Accès direct via lien ou QR code",
                badge: "Simple",
                mini: "live-check",
              },
            ].map((item) => (
              <article key={item.title} className="live-card">
                <div className="live-card-top">
                  <span className="live-icon" aria-hidden>
                    {item.icon}
                  </span>
                  <span className="live-badge">{item.badge}</span>
                </div>
                <h3 className="live-card-title">{item.title}</h3>
                <div className="live-mini" aria-hidden>
                  <span className={item.mini} />
                </div>
                <p className="live-card-micro">{item.micro}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section
        id="fonctionnalites"
        className="home-section"
        aria-labelledby="landing-proof-heading"
      >
        <h2
          id="landing-proof-heading"
          style={{
            fontSize: "clamp(1.1rem, 2.6vw, 1.35rem)",
            fontWeight: 800,
            textAlign: "center",
            margin: "0 0 0.45rem",
            color: "#1e293b",
            letterSpacing: "-0.02em",
          }}
        >
          Ce que vivent vos participants
        </h2>
        <p
          style={{
            margin: "0 auto 1.25rem",
            maxWidth: "42ch",
            textAlign: "center",
            fontSize: "0.92rem",
            color: "#64748b",
            lineHeight: 1.5,
          }}
        >
          Quatre moments concrets : voter, participer à un concours, laisser
          ses coordonnées, ou répondre à un quiz.
        </p>
        <HomeParticipantPreviews />
      </section>

      <section
        id="cas-d-usage"
        className="home-section"
        aria-labelledby="home-usecases-heading"
      >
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
      </div>
    </>
  );
}
