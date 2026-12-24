import Image from "next/image";
import Link from "next/link";
import { CreateEventCta } from "@/components/auth/CreateEventCta";
import { HomeHeroVisual } from "@/components/home/HomeHeroVisual";
import { HomeIcon } from "@/components/home/HomeIcons";
import { HomePublicEvents } from "@/components/home/HomePublicEvents";
import {
  HOME_FEATURES,
  HOME_HOW_STEPS,
  HOME_JOIN_DEMO_PATH,
  HOME_MINISITE_DEMO_PATH,
  HOME_MINISITE_IMAGE_HEIGHT,
  HOME_MINISITE_IMAGE_SRC,
  HOME_MINISITE_IMAGE_WIDTH,
  HOME_MINISITE_MOMENTS,
  HOME_MINISITE_SPACES,
  HOME_REASSURANCE,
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

/**
 * @param {{ events?: Array<Record<string, any>> }} props
 */
export function HomeLanding({ events = [] }) {
  return (
    <>
      <section id="hero" className="home-hero" aria-labelledby="home-hero-title">
        <div className="home-hero-copy">
          <p className="home-eyebrow">Particuliers et organisateurs</p>
          <h1 id="home-hero-title" className="home-hero-title">
            {HERO_TITLE}
          </h1>
          <p className="home-hero-signature">{HERO_SIGNATURE}</p>
          <p className="home-hero-lead">{HERO_SUPPORT_TEXT}</p>
          <div className="home-hero-ctas">
            <Link href="/discover" className="home-btn home-btn-primary">
              {HERO_CTA_DISCOVER}
            </Link>
            <CreateEventCta className="home-btn home-btn-secondary">
              {HERO_CTA_CREATE}
            </CreateEventCta>
          </div>
          <p className="home-hero-note">{HERO_REASSURANCE}</p>
        </div>
        <HomeHeroVisual />
      </section>

      <HomePublicEvents events={events} />

      <section
        id="fonctionnalites"
        className="home-section"
        aria-labelledby="home-features-heading"
      >
        <div className="home-section-head">
          <p className="home-eyebrow">Fonctionnalités</p>
          <h2 id="home-features-heading" className="home-section-title">
            Une plateforme, de multiples possibilités.
          </h2>
        </div>
        <div className="home-features-grid">
          {HOME_FEATURES.map((feature) => (
            <article key={feature.id} className="home-feature-card">
              <span className="home-feature-icon">
                <HomeIcon name={feature.icon} />
              </span>
              <h3>{feature.title}</h3>
              <p>{feature.line}</p>
            </article>
          ))}
        </div>
      </section>

      <section
        id="comment-ca-marche"
        className="home-section"
        aria-labelledby="home-how-heading"
      >
        <div className="home-section-head">
          <p className="home-eyebrow">Comment ça marche ?</p>
          <h2 id="home-how-heading" className="home-section-title">
            Créez des événements qui font participer.
          </h2>
        </div>
        <ol className="home-how-grid">
          {HOME_HOW_STEPS.map((step) => (
            <li key={step.step} className="home-how-card">
              <span className="home-how-step">{step.step}</span>
              <h3>{step.title}</h3>
              <p>{step.line}</p>
            </li>
          ))}
        </ol>
      </section>

      <section
        id="mini-sites"
        className="home-section"
        aria-labelledby="home-minisite-heading"
      >
        <div className="home-section-head">
          <p className="home-eyebrow">Mini-sites événementiels</p>
          <h2 id="home-minisite-heading" className="home-section-title">
            Votre événement mérite son propre univers.
          </h2>
          <p className="home-section-lead">
            Un espace à votre image pour accueillir, faire participer et
            prolonger l’expérience avant, pendant et après l’événement.
          </p>
        </div>

        <div className="home-moments-grid">
          {HOME_MINISITE_MOMENTS.map((moment) => (
            <article key={moment.id} className="home-moment-card">
              <h3>{moment.title}</h3>
              <p>{moment.line}</p>
            </article>
          ))}
        </div>

        <div className="home-spaces-grid">
          {HOME_MINISITE_SPACES.map((space) => (
            <article key={space.title} className="home-space-card">
              <h3>{space.title}</h3>
              <p>{space.line}</p>
            </article>
          ))}
        </div>

        <figure className="home-minisite-visual">
          <Image
            src={HOME_MINISITE_IMAGE_SRC}
            alt="Illustration marketing du mini-site AVOTE Ma ville de demain, sur ordinateur et smartphone"
            width={HOME_MINISITE_IMAGE_WIDTH}
            height={HOME_MINISITE_IMAGE_HEIGHT}
            className="home-minisite-img"
            sizes="(max-width: 900px) 92vw, 850px"
            loading="lazy"
          />
        </figure>

        <div className="home-demo-row">
          <Link
            href={HOME_MINISITE_DEMO_PATH}
            className="home-btn home-btn-primary"
          >
            Voir un mini-site de démonstration
          </Link>
          <Link
            href={HOME_JOIN_DEMO_PATH}
            className="home-btn home-btn-secondary"
          >
            Essayer la démonstration interactive
          </Link>
        </div>
        <p className="home-demo-note">Événement fictif de démonstration</p>
      </section>

      <section
        id="cas-d-usage"
        className="home-section"
        aria-labelledby="home-usecases-heading"
      >
        <div className="home-section-head">
          <p className="home-eyebrow">Cas d’usage</p>
          <h2 id="home-usecases-heading" className="home-section-title">
            Des grands événements aux petits moments de la vie.
          </h2>
          <p className="home-section-lead">
            Un anniversaire, un mariage, une soirée entre amis, une conférence
            ou une consultation citoyenne : AVOTE s’adapte à toutes vos
            occasions de vous rassembler.
          </p>
        </div>
        <div className="home-usecases-grid">
          {HOME_USE_CASES.map((item) => (
            <article
              key={item.id}
              className={
                item.featured
                  ? "home-usecase-card home-usecase-card-featured"
                  : "home-usecase-card"
              }
            >
              <div className="home-usecase-media">
                <Image
                  src={item.imageSrc}
                  alt={item.imageAlt}
                  width={HOME_USE_CASE_IMAGE_WIDTH}
                  height={HOME_USE_CASE_IMAGE_HEIGHT}
                  className="home-usecase-img"
                  sizes="(max-width: 699px) 92vw, (max-width: 1099px) 46vw, 23vw"
                  loading="lazy"
                />
              </div>
              <h3>{item.title}</h3>
              <p>{item.line}</p>
            </article>
          ))}
        </div>
      </section>

      <section
        className="home-section home-reassurance"
        aria-labelledby="home-reassurance-heading"
      >
        <h2 id="home-reassurance-heading" className="home-visually-hidden">
          Pourquoi AVOTE
        </h2>
        <ul className="home-reassurance-list">
          {HOME_REASSURANCE.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </section>

      <section
        className="home-final-cta"
        aria-labelledby="home-final-heading"
      >
        <h2 id="home-final-heading">
          Et si votre prochain événement devenait participatif ?
        </h2>
        <p>
          Rassemblez votre public, donnez-lui la parole et créez des moments
          qui comptent.
        </p>
        <CreateEventCta className="home-btn home-btn-primary home-btn-lg">
          Créer mon premier événement gratuitement
        </CreateEventCta>
      </section>
    </>
  );
}
