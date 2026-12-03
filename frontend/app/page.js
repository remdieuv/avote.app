import Image from "next/image";
import Link from "next/link";
import { LandingHeader } from "@/components/landing/LandingHeader";
import {
  DEMO_LIVE_HREF,
  DEMO_MINISITE_HREF,
  DEMO_SECTION_ID,
  DEMO_SELF_SERVICE_HREF,
} from "@/lib/landingDemos";
import {
  HERO_EYEBROW,
  HERO_FEATURE_CATEGORIES,
  HERO_SUPPORT_TEXT,
  HERO_TITLE_LINE_1,
  HERO_TITLE_LINE_2,
} from "@/lib/landingHero";
import { marketingContentShellStyle } from "@/lib/marketingLayout";

export const metadata = {
  title:
    "AVOTE — Plateforme événementielle interactive | Vote en direct, mini-site, consultation",
  description:
    "Faites participer votre public. Faites vivre votre événement. Vote en direct, sondage et quiz interactifs, consultation interactive et mini-site événementiel — avant, pendant et après, par lien ou QR code.",
};

const shell = {
  fontFamily: "var(--font-geist-sans), system-ui, sans-serif",
  lineHeight: 1.55,
  color: "#0f172a",
  minHeight: "100vh",
  display: "flex",
  flexDirection: "column",
  background: "#ffffff",
};

const inner = marketingContentShellStyle({
  paddingTop: 0,
  paddingBottom: 0,
});

const INTERACTIONS = [
  {
    id: "poll",
    title: "Sondages",
    text: "Recueillez les opinions et mesurez les tendances.",
  },
  {
    id: "quiz",
    title: "Quiz",
    text: "Testez les connaissances et dynamisez vos animations.",
  },
  {
    id: "contest",
    title: "Concours",
    text: "Animez vos événements et créez des moments ludiques.",
  },
  {
    id: "lead",
    title: "Collecte de contacts",
    text: "Recueillez les coordonnées des participants avec leur consentement.",
  },
];

const STEPS = [
  {
    n: "1",
    title: "Créez",
    text: "Configurez votre événement et ajoutez vos interactions.",
  },
  {
    n: "2",
    title: "Personnalisez",
    text: "Adaptez votre salle live et votre mini-site à votre identité.",
  },
  {
    n: "3",
    title: "Partagez",
    text: "Diffusez votre lien ou votre QR code auprès de votre public.",
  },
  {
    n: "4",
    title: "Interagissez",
    text: "Faites participer votre public, analysez les réponses et partagez vos résultats.",
  },
];

const USE_CASES = [
  "Collectivités",
  "Entreprises",
  "Enseignement et formation",
  "Associations",
  "Événementiel",
  "Créateurs de contenu",
];

const MINI_SPACES = [
  {
    id: "accueil",
    title: "Accueil",
    text: "Présentez votre événement.",
  },
  {
    id: "participer",
    title: "Participer",
    text: "Donnez la parole à votre public.",
  },
  {
    id: "resultats",
    title: "Résultats",
    text: "Partagez les résultats et statistiques.",
  },
  {
    id: "journal",
    title: "Journal",
    text: "Publiez vos actualités et articles interactifs.",
  },
  {
    id: "galerie",
    title: "Galerie",
    text: "Partagez les photos et moments forts.",
  },
  {
    id: "a-propos",
    title: "À propos",
    text: "Présentez votre organisation.",
  },
];

function Icon({ name }) {
  const common = {
    width: 22,
    height: 22,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.75,
    strokeLinecap: "round",
    strokeLinejoin: "round",
    "aria-hidden": true,
  };
  switch (name) {
    case "live":
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="3" />
          <path d="M5.5 5.5a9 9 0 0 0 0 13" />
          <path d="M18.5 5.5a9 9 0 0 1 0 13" />
        </svg>
      );
    case "phone":
      return (
        <svg {...common}>
          <rect x="7" y="2.5" width="10" height="19" rx="2.5" />
          <path d="M11 18h2" />
        </svg>
      );
    case "home":
      return (
        <svg {...common}>
          <path d="M4 10.5 12 4l8 6.5V20a1 1 0 0 1-1 1h-5v-6H10v6H5a1 1 0 0 1-1-1v-9.5z" />
        </svg>
      );
    case "participate":
      return (
        <svg {...common}>
          <path d="M8 12h8" />
          <path d="M12 8v8" />
          <rect x="4" y="4" width="16" height="16" rx="3" />
        </svg>
      );
    case "chart":
      return (
        <svg {...common}>
          <path d="M4 19V9" />
          <path d="M10 19V5" />
          <path d="M16 19v-7" />
          <path d="M22 19V8" />
        </svg>
      );
    case "journal":
      return (
        <svg {...common}>
          <path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 0-3 3V4z" />
          <path d="M8 8h8" />
          <path d="M8 12h8" />
        </svg>
      );
    case "gallery":
      return (
        <svg {...common}>
          <rect x="3" y="5" width="18" height="14" rx="2" />
          <circle cx="9" cy="11" r="1.5" />
          <path d="m21 16-4.5-4.5L9 19" />
        </svg>
      );
    case "about":
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="9" />
          <path d="M12 10v6" />
          <circle cx="12" cy="7.5" r="0.8" fill="currentColor" stroke="none" />
        </svg>
      );
    case "calendar":
      return (
        <svg {...common}>
          <rect x="3.5" y="5" width="17" height="15" rx="2" />
          <path d="M8 3.5v3" />
          <path d="M16 3.5v3" />
          <path d="M3.5 10h17" />
        </svg>
      );
    case "book":
      return (
        <svg {...common}>
          <path d="M5 5.5A2.5 2.5 0 0 1 7.5 3H19v16H7.5A2.5 2.5 0 0 0 5 21.5V5.5z" />
          <path d="M5 21.5A2.5 2.5 0 0 1 7.5 19H19" />
        </svg>
      );
    case "quiz":
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="9" />
          <path d="M9.5 9.5a2.5 2.5 0 1 1 3.6 2.2c-.7.4-1.1.9-1.1 1.8" />
          <circle cx="12" cy="17" r="0.8" fill="currentColor" stroke="none" />
        </svg>
      );
    case "gift":
      return (
        <svg {...common}>
          <path d="M8 4h8v3a4 4 0 0 1-8 0V4z" />
          <path d="M4 10h16v10a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V10z" />
          <path d="M12 10v11" />
        </svg>
      );
    case "lead":
      return (
        <svg {...common}>
          <path d="M16 21v-2a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v2" />
          <circle cx="9.5" cy="7" r="3.5" />
          <path d="M19 8v6" />
          <path d="M22 11h-6" />
        </svg>
      );
    case "palette":
      return (
        <svg {...common}>
          <path d="M12 3a9 9 0 1 0 0 18h1.2a2.2 2.2 0 0 0 0-4.4H12" />
          <circle cx="7.5" cy="10" r="1" fill="currentColor" stroke="none" />
          <circle cx="10.5" cy="7" r="1" fill="currentColor" stroke="none" />
          <circle cx="14.5" cy="7.5" r="1" fill="currentColor" stroke="none" />
        </svg>
      );
    case "qr":
      return (
        <svg {...common}>
          <path d="M4 4h6v6H4z" />
          <path d="M14 4h6v6h-6z" />
          <path d="M4 14h6v6H4z" />
          <path d="M14 14h2v2h-2z" />
          <path d="M18 14h2v2h-2z" />
          <path d="M14 18h2v2h-2z" />
          <path d="M18 18h2v2h-2z" />
        </svg>
      );
    case "check":
      return (
        <svg {...common} width={16} height={16}>
          <path d="M5 12.5 9 16.5 19 6.5" />
        </svg>
      );
    case "arrow":
      return (
        <svg {...common} width={16} height={16}>
          <path d="M4 12h14" />
          <path d="m12 6 6 6-6 6" />
        </svg>
      );
    default:
      return null;
  }
}

function interactionIcon(id) {
  if (id === "poll") return "chart";
  if (id === "quiz") return "quiz";
  if (id === "contest") return "gift";
  return "lead";
}

function miniIcon(id) {
  if (id === "accueil") return "home";
  if (id === "participer") return "participate";
  if (id === "resultats") return "chart";
  if (id === "journal") return "journal";
  if (id === "galerie") return "gallery";
  return "about";
}

export default function HomePage() {
  // Garde les 4 catégories métier dans le bundle (SEO / alignement produit).
  void HERO_FEATURE_CATEGORIES;

  return (
    <div style={shell} className="home-root">
      <LandingHeader />

      <main style={{ ...inner, flex: 1 }}>
        {/* Section 1 — Hero */}
        <section id="hero" className="home-hero" aria-labelledby="home-hero-title">
          <div className="home-hero-copy">
            <p className="home-eyebrow">{HERO_EYEBROW}</p>
            <h1 id="home-hero-title" className="home-hero-title">
              <span className="home-hero-title-line">{HERO_TITLE_LINE_1}</span>{" "}
              <span className="home-hero-title-accent">{HERO_TITLE_LINE_2}</span>
            </h1>
            <p className="home-hero-sub">{HERO_SUPPORT_TEXT}</p>
            <div className="home-cta-row">
              <Link href="/admin" className="home-btn home-btn-primary">
                Créer mon événement gratuitement
                <Icon name="arrow" />
              </Link>
              <Link
                href={`#${DEMO_SECTION_ID}`}
                className="home-btn home-btn-secondary"
              >
                Voir les démonstrations
                <Icon name="arrow" />
              </Link>
            </div>
            <ul className="home-trust" aria-label="Points de réassurance">
              <li>
                <span className="home-trust-ico" aria-hidden>
                  <Icon name="check" />
                </span>
                Sans application
              </li>
              <li>
                <span className="home-trust-ico" aria-hidden>
                  <Icon name="check" />
                </span>
                Accès par lien ou QR code
              </li>
              <li>
                <span className="home-trust-ico" aria-hidden>
                  <Icon name="check" />
                </span>
                Sans carte bancaire pour démarrer
              </li>
            </ul>
          </div>

          <div className="home-hero-visual" aria-hidden>
            <div className="home-hero-desk">
              <div className="home-hero-desk-bar">
                <span />
                <span />
                <span />
              </div>
              <Image
                src="/marketing/screen-demo.webp"
                alt=""
                width={1000}
                height={620}
                className="home-hero-desk-img"
                priority
                sizes="(max-width: 900px) 92vw, 520px"
              />
            </div>
            <div className="home-hero-phone">
              <Image
                src="/marketing/join-demo.webp"
                alt=""
                width={1000}
                height={700}
                className="home-hero-phone-img"
                priority
                sizes="(max-width: 900px) 46vw, 220px"
              />
            </div>
          </div>
        </section>

        {/* Section 2 — Deux modes */}
        <section
          id={DEMO_SECTION_ID}
          className="home-section"
          aria-labelledby="home-modes-title"
        >
          <div className="home-section-head">
            <h2 id="home-modes-title" className="home-h2">
              À chaque événement, son mode de participation.
            </h2>
            <p className="home-lead">
              Adaptez l’expérience à votre public, à votre organisation et à vos
              objectifs.
            </p>
          </div>

          <div className="home-modes-grid">
            <article className="home-mode-card">
              <div className="home-mode-top">
                <span className="home-mode-icon" aria-hidden>
                  <Icon name="live" />
                </span>
                <h3 className="home-h3">Live animé</h3>
              </div>
              <p className="home-mode-text">
                Créez des moments d’interaction en temps réel. Pilotez depuis la
                régie, faites participer sur smartphone et projetez les résultats.
              </p>
              <div className="home-mode-media">
                <Image
                  src="/marketing/live-anime.webp"
                  alt="Console Live animé AVOTE — régie et résultats en direct"
                  width={1280}
                  height={800}
                  sizes="(max-width: 900px) 100vw, 520px"
                />
              </div>
              <Link href={DEMO_LIVE_HREF} className="home-text-link">
                Tester le Live animé
                <Icon name="arrow" />
              </Link>
            </article>

            <article className="home-mode-card">
              <div className="home-mode-top">
                <span className="home-mode-icon" aria-hidden>
                  <Icon name="phone" />
                </span>
                <h3 className="home-h3">Libre-service</h3>
              </div>
              <p className="home-mode-text">
                Laissez votre public participer à son rythme. Consultations,
                enquêtes et questionnaires sur plusieurs jours, en autonomie.
              </p>
              <div className="home-mode-media">
                <Image
                  src="/marketing/libre-service.webp"
                  alt="Mode Libre-service AVOTE — consultation autonome"
                  width={1280}
                  height={800}
                  sizes="(max-width: 900px) 100vw, 520px"
                />
              </div>
              <Link href={DEMO_SELF_SERVICE_HREF} className="home-text-link">
                Découvrir le Libre-service
                <Icon name="arrow" />
              </Link>
            </article>
          </div>
        </section>

        {/* Section 3 — Mini-site */}
        <section
          id="minisite"
          className="home-section home-minisite-section"
          aria-labelledby="home-minisite-title"
        >
          <div className="home-minisite-panel">
            <div className="home-minisite-copy">
              <p className="home-eyebrow home-eyebrow-on-dark">
                Bien plus qu’un outil de vote
              </p>
              <h2 id="home-minisite-title" className="home-h2 home-h2-on-dark">
                Votre événement mérite son propre mini-site.
              </h2>
              <p className="home-lead home-lead-on-dark">
                Un espace événementiel interactif, personnalisé à vos couleurs,
                pour informer, faire participer et partager.
              </p>
              <ul className="home-minisite-list">
                {MINI_SPACES.map((space) => (
                  <li key={space.id}>
                    <span className="home-minisite-list-ico" aria-hidden>
                      <Icon name={miniIcon(space.id)} />
                    </span>
                    <span>
                      <strong>{space.title}</strong>
                      <span className="home-minisite-list-text">
                        {space.text}
                      </span>
                    </span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="home-minisite-visual">
              <div className="home-browser">
                <div className="home-browser-bar">
                  <span />
                  <span />
                  <span />
                  <p className="home-browser-url">
                    avote.app/e/ma-ville-de-demain-demo
                  </p>
                </div>
                <Image
                  src="/marketing/minisite-ma-ville.webp"
                  alt="Mini-site AVOTE « Ma ville de demain » — Accueil, Participer, Résultats, Journal, Galerie, À propos"
                  width={1200}
                  height={840}
                  sizes="(max-width: 900px) 100vw, 560px"
                />
              </div>
            </div>

            <div className="home-minisite-cta">
              <Link
                href={DEMO_MINISITE_HREF}
                className="home-btn home-btn-on-dark"
              >
                Explorer un véritable mini-site événementiel
                <Icon name="arrow" />
              </Link>
            </div>
          </div>
        </section>

        {/* Section 4 — Avant / pendant / après */}
        <section
          id="cycle"
          className="home-section"
          aria-labelledby="home-cycle-title"
        >
          <div className="home-cycle-head">
            <h2 id="home-cycle-title" className="home-h2">
              Avant, pendant et après.
            </h2>
            <p className="home-lead">
              Un événement ne s’arrête pas lorsque le public repart.
            </p>
          </div>
          <div className="home-cycle-grid">
            <article className="home-cycle-item">
              <span className="home-cycle-ico" aria-hidden>
                <Icon name="calendar" />
              </span>
              <h3 className="home-h3">Avant l’événement</h3>
              <p>Informez, préparez et mobilisez votre public.</p>
            </article>
            <article className="home-cycle-item">
              <span className="home-cycle-ico" aria-hidden>
                <Icon name="live" />
              </span>
              <h3 className="home-h3">Pendant l’événement</h3>
              <p>
                Animez vos sondages et quiz, faites réagir votre public et
                affichez les résultats en direct.
              </p>
            </article>
            <article className="home-cycle-item">
              <span className="home-cycle-ico" aria-hidden>
                <Icon name="book" />
              </span>
              <h3 className="home-h3">Après l’événement</h3>
              <p>
                Publiez les résultats, rédigez des articles de restitution et
                partagez les photos et souvenirs.
              </p>
            </article>
          </div>
        </section>

        {/* Section 5 — Interactions */}
        <section
          id="interactions"
          className="home-section"
          aria-labelledby="home-interactions-title"
        >
          <div className="home-section-head">
            <h2 id="home-interactions-title" className="home-h2">
              Donnez la parole à votre public.
            </h2>
            <p className="home-lead">
              Quatre formats interactifs pour répondre à vos objectifs.
            </p>
          </div>
          <div className="home-interactions-grid">
            {INTERACTIONS.map((item) => (
              <article key={item.id} className="home-interaction-card">
                <span className="home-interaction-ico" aria-hidden>
                  <Icon name={interactionIcon(item.id)} />
                </span>
                <h3 className="home-h3">{item.title}</h3>
                <p>{item.text}</p>
              </article>
            ))}
          </div>
        </section>

        {/* Section 6 — Comment ça marche */}
        <section
          id="how"
          className="home-section"
          aria-labelledby="home-how-title"
        >
          <div className="home-section-head">
            <h2 id="home-how-title" className="home-h2">
              Votre événement en quatre étapes.
            </h2>
          </div>
          <ol className="home-steps">
            {STEPS.map((step) => (
              <li key={step.n} className="home-step">
                <span className="home-step-n" aria-hidden>
                  {step.n}
                </span>
                <h3 className="home-h3">{step.title}</h3>
                <p>{step.text}</p>
              </li>
            ))}
          </ol>
          <p className="home-how-note">
            <span aria-hidden>
              <Icon name="phone" />
            </span>
            Aucune application à installer pour vos participants.
          </p>
        </section>

        {/* Section 7 — Cas d’utilisation (aussi sur mobile) */}
        <section
          id="usecases"
          className="home-section"
          aria-labelledby="home-usecases-title"
        >
          <div className="home-section-head">
            <h2 id="home-usecases-title" className="home-h2">
              AVOTE s’adapte à vos événements.
            </h2>
          </div>
          <ul className="home-usecases">
            {USE_CASES.map((label) => (
              <li key={label}>{label}</li>
            ))}
          </ul>
        </section>

        {/* Section 8 — CTA final */}
        <section
          id="cta"
          className="home-section home-final-section"
          aria-labelledby="home-final-title"
        >
          <div className="home-final-panel">
            <h2 id="home-final-title" className="home-h2 home-h2-on-dark">
              Votre prochain événement commence ici.
            </h2>
            <p className="home-lead home-lead-on-dark">
              Créez votre événement, personnalisez votre espace et donnez la
              parole à votre public.
            </p>
            <div className="home-cta-row home-cta-row-center">
              <Link href="/admin" className="home-btn home-btn-inverse">
                Créer mon événement gratuitement
                <Icon name="arrow" />
              </Link>
              <Link href="/pricing" className="home-btn home-btn-ghost">
                Découvrir nos tarifs
                <Icon name="arrow" />
              </Link>
            </div>
            <p className="home-final-micro">
              Sans engagement. Sans carte bancaire pour démarrer.
            </p>
          </div>
        </section>
      </main>

      <footer className="home-footer">
        © {new Date().getFullYear()} Avote
      </footer>

      <style>{`
        .home-root {
          --av-purple: #7c3aed;
          --av-purple-deep: #4c1d95;
          --av-purple-ink: #2e1065;
          --av-text: #0f172a;
          --av-muted: #64748b;
          --av-line: #e2e8f0;
          --av-soft: #f8fafc;
        }
        .home-eyebrow {
          margin: 0 0 0.85rem;
          font-size: 0.72rem;
          font-weight: 700;
          letter-spacing: 0.12em;
          text-transform: uppercase;
          color: var(--av-purple);
        }
        .home-eyebrow-on-dark { color: #ddd6fe; }
        .home-h2 {
          margin: 0;
          font-size: clamp(1.45rem, 3.2vw, 2.05rem);
          line-height: 1.15;
          letter-spacing: -0.03em;
          font-weight: 800;
          color: var(--av-text);
        }
        .home-h2-on-dark { color: #fff; }
        .home-h3 {
          margin: 0;
          font-size: 1.05rem;
          font-weight: 750;
          color: var(--av-text);
          letter-spacing: -0.02em;
        }
        .home-lead {
          margin: 0.75rem 0 0;
          max-width: 48ch;
          color: var(--av-muted);
          font-size: clamp(0.95rem, 1.8vw, 1.05rem);
          line-height: 1.55;
        }
        .home-lead-on-dark { color: #e9d5ff; }
        .home-section {
          padding: clamp(3.5rem, 8vw, 5.5rem) 0;
        }
        .home-section-head {
          text-align: center;
          max-width: 720px;
          margin: 0 auto 2rem;
        }
        .home-section-head .home-lead {
          margin-left: auto;
          margin-right: auto;
        }
        .home-btn {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 0.45rem;
          padding: 0.9rem 1.25rem;
          border-radius: 12px;
          font-size: 0.98rem;
          font-weight: 700;
          text-decoration: none;
          border: 2px solid transparent;
          transition: transform .18s ease, box-shadow .18s ease, background .18s ease;
        }
        .home-btn:hover { transform: translateY(-1px); }
        .home-btn-primary {
          background: var(--av-purple);
          color: #fff;
          box-shadow: 0 12px 28px rgba(124, 58, 237, 0.28);
        }
        .home-btn-secondary {
          background: #fff;
          color: var(--av-purple-deep);
          border-color: #ddd6fe;
        }
        .home-btn-on-dark {
          background: #fff;
          color: var(--av-purple-deep);
          box-shadow: 0 10px 28px rgba(15, 23, 42, 0.18);
        }
        .home-btn-inverse {
          background: #fff;
          color: var(--av-purple-deep);
        }
        .home-btn-ghost {
          background: transparent;
          color: #fff;
          border-color: rgba(255,255,255,0.45);
        }
        .home-cta-row {
          display: flex;
          flex-wrap: wrap;
          gap: 0.75rem;
          margin-top: 1.6rem;
        }
        .home-cta-row-center { justify-content: center; }
        .home-text-link {
          display: inline-flex;
          align-items: center;
          gap: 0.35rem;
          margin-top: 0.95rem;
          color: var(--av-purple);
          font-weight: 700;
          text-decoration: none;
          font-size: 0.95rem;
        }
        .home-text-link:hover { text-decoration: underline; }
        .home-trust {
          list-style: none;
          margin: 1.35rem 0 0;
          padding: 0;
          display: flex;
          flex-wrap: wrap;
          gap: 0.65rem 1.1rem;
          color: #475569;
          font-size: 0.88rem;
          font-weight: 550;
        }
        .home-trust li {
          display: inline-flex;
          align-items: center;
          gap: 0.35rem;
        }
        .home-trust-ico {
          color: #16a34a;
          display: inline-flex;
        }

        .home-hero {
          display: grid;
          gap: clamp(2rem, 5vw, 3rem);
          align-items: center;
          padding: clamp(2.5rem, 6vw, 4.5rem) 0 clamp(3rem, 7vw, 5rem);
        }
        .home-hero-title {
          margin: 0;
          font-size: clamp(2rem, 5vw, 3.15rem);
          line-height: 1.08;
          letter-spacing: -0.04em;
          font-weight: 830;
          color: var(--av-text);
          max-width: 16ch;
        }
        .home-hero-title-accent { color: var(--av-purple); }
        .home-hero-sub {
          margin: 1.05rem 0 0;
          max-width: 42ch;
          color: var(--av-muted);
          font-size: clamp(1rem, 2vw, 1.12rem);
          line-height: 1.6;
        }
        .home-hero-visual {
          position: relative;
          min-height: 320px;
          width: 100%;
          max-width: 560px;
          margin: 0 auto;
        }
        .home-hero-desk {
          border-radius: 16px;
          overflow: hidden;
          border: 1px solid var(--av-line);
          background: #0f172a;
          box-shadow: 0 24px 48px rgba(15, 23, 42, 0.14);
        }
        .home-hero-desk-bar {
          display: flex;
          gap: 0.35rem;
          padding: 0.55rem 0.75rem;
          background: #1e293b;
        }
        .home-hero-desk-bar span {
          width: 8px;
          height: 8px;
          border-radius: 50%;
          background: #64748b;
        }
        .home-hero-desk-img {
          display: block;
          width: 100%;
          height: auto;
          background: #fff;
        }
        .home-hero-phone {
          position: absolute;
          right: 4%;
          bottom: -6%;
          width: min(42%, 210px);
          border-radius: 18px;
          overflow: hidden;
          border: 3px solid #0f172a;
          background: #fff;
          box-shadow: 0 18px 36px rgba(15, 23, 42, 0.22);
        }
        .home-hero-phone-img {
          display: block;
          width: 100%;
          height: auto;
        }

        .home-modes-grid {
          display: grid;
          gap: 1.15rem;
          grid-template-columns: 1fr;
        }
        .home-mode-card {
          border-radius: 18px;
          border: 1px solid var(--av-line);
          background: var(--av-soft);
          padding: 1.2rem 1.2rem 1.25rem;
          display: flex;
          flex-direction: column;
        }
        .home-mode-top {
          display: flex;
          align-items: center;
          gap: 0.65rem;
          margin-bottom: 0.55rem;
        }
        .home-mode-icon {
          width: 2.35rem;
          height: 2.35rem;
          border-radius: 11px;
          display: grid;
          place-items: center;
          color: var(--av-purple);
          background: #f5f3ff;
          border: 1px solid #ede9fe;
        }
        .home-mode-text {
          margin: 0;
          color: var(--av-muted);
          font-size: 0.94rem;
          line-height: 1.5;
          flex: 1;
        }
        .home-mode-media {
          margin-top: 1rem;
          border-radius: 12px;
          overflow: hidden;
          border: 1px solid var(--av-line);
          background: #fff;
        }
        .home-mode-media img {
          display: block;
          width: 100%;
          height: auto;
        }

        .home-minisite-panel {
          border-radius: 24px;
          background:
            radial-gradient(700px 240px at 12% 0%, rgba(167, 139, 250, 0.28), transparent 60%),
            linear-gradient(160deg, #4c1d95 0%, #5b21b6 42%, #2e1065 100%);
          padding: clamp(1.4rem, 3.8vw, 2.35rem);
          color: #fff;
          display: grid;
          gap: 1.5rem;
        }
        .home-minisite-list {
          list-style: none;
          margin: 1.35rem 0 0;
          padding: 0;
          display: grid;
          gap: 0.75rem;
        }
        .home-minisite-list li {
          display: grid;
          grid-template-columns: auto 1fr;
          gap: 0.7rem;
          align-items: start;
        }
        .home-minisite-list-ico {
          width: 2.1rem;
          height: 2.1rem;
          border-radius: 10px;
          display: grid;
          place-items: center;
          background: rgba(255,255,255,0.1);
          border: 1px solid rgba(255,255,255,0.18);
          color: #ede9fe;
        }
        .home-minisite-list strong {
          display: block;
          font-size: 0.95rem;
          font-weight: 750;
        }
        .home-minisite-list-text {
          display: block;
          margin-top: 0.12rem;
          color: #ddd6fe;
          font-size: 0.86rem;
          line-height: 1.4;
        }
        .home-browser {
          border-radius: 14px;
          overflow: hidden;
          background: #0f172a;
          border: 1px solid rgba(255,255,255,0.14);
          box-shadow: 0 24px 48px rgba(15, 23, 42, 0.35);
        }
        .home-browser-bar {
          display: flex;
          align-items: center;
          gap: 0.35rem;
          padding: 0.55rem 0.7rem;
          background: #1e293b;
        }
        .home-browser-bar > span {
          width: 8px;
          height: 8px;
          border-radius: 50%;
          background: #64748b;
          flex-shrink: 0;
        }
        .home-browser-url {
          margin: 0 0 0 0.45rem;
          flex: 1;
          min-width: 0;
          font-size: 0.68rem;
          color: #94a3b8;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }
        .home-browser img {
          display: block;
          width: 100%;
          height: auto;
          background: #fff;
        }
        .home-minisite-cta {
          display: flex;
          justify-content: center;
          grid-column: 1 / -1;
        }

        .home-cycle-head {
          max-width: 520px;
          margin-bottom: 1.75rem;
        }
        .home-cycle-grid {
          display: grid;
          gap: 1rem;
          grid-template-columns: 1fr;
        }
        .home-cycle-item {
          padding: 0.35rem 0;
        }
        .home-cycle-ico {
          display: inline-flex;
          color: var(--av-purple);
          margin-bottom: 0.55rem;
        }
        .home-cycle-item p {
          margin: 0.4rem 0 0;
          color: var(--av-muted);
          font-size: 0.92rem;
          line-height: 1.5;
        }

        .home-interactions-grid {
          display: grid;
          gap: 0.9rem;
          grid-template-columns: 1fr 1fr;
        }
        .home-interaction-card {
          padding: 1rem 0.9rem;
          border-radius: 14px;
          background: var(--av-soft);
          border: 1px solid var(--av-line);
        }
        .home-interaction-ico {
          display: inline-flex;
          color: var(--av-purple);
          margin-bottom: 0.55rem;
        }
        .home-interaction-card p {
          margin: 0.4rem 0 0;
          color: var(--av-muted);
          font-size: 0.86rem;
          line-height: 1.45;
        }

        .home-steps {
          list-style: none;
          margin: 0;
          padding: 0;
          display: grid;
          gap: 1rem;
          grid-template-columns: 1fr;
          counter-reset: none;
        }
        .home-step {
          position: relative;
          padding: 0.2rem 0 0.2rem 3.1rem;
        }
        .home-step-n {
          position: absolute;
          left: 0;
          top: 0.1rem;
          width: 2.2rem;
          height: 2.2rem;
          border-radius: 999px;
          display: grid;
          place-items: center;
          background: #f5f3ff;
          border: 1px solid #ddd6fe;
          color: var(--av-purple);
          font-weight: 800;
          font-size: 0.9rem;
        }
        .home-step p {
          margin: 0.35rem 0 0;
          color: var(--av-muted);
          font-size: 0.9rem;
          line-height: 1.45;
        }
        .home-how-note {
          margin: 1.5rem auto 0;
          max-width: 42rem;
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 0.55rem;
          padding: 0.75rem 1rem;
          border-radius: 12px;
          background: var(--av-soft);
          border: 1px solid var(--av-line);
          color: #475569;
          font-size: 0.9rem;
          font-weight: 600;
          text-align: center;
        }
        .home-how-note span {
          display: inline-flex;
          color: var(--av-purple);
        }

        .home-usecases {
          list-style: none;
          margin: 0;
          padding: 0;
          display: grid;
          gap: 0.7rem;
          grid-template-columns: 1fr 1fr;
        }
        .home-usecases li {
          text-align: center;
          padding: 0.95rem 0.6rem;
          border-radius: 12px;
          border: 1px solid var(--av-line);
          background: #fff;
          font-size: 0.88rem;
          font-weight: 650;
          color: #334155;
        }

        .home-final-panel {
          border-radius: 24px;
          padding: clamp(2rem, 5vw, 3rem) clamp(1.2rem, 3vw, 2rem);
          text-align: center;
          background:
            radial-gradient(600px 200px at 50% 0%, rgba(167, 139, 250, 0.35), transparent 65%),
            linear-gradient(155deg, #5b21b6 0%, #4c1d95 50%, #2e1065 100%);
        }
        .home-final-panel .home-lead {
          margin-left: auto;
          margin-right: auto;
        }
        .home-final-micro {
          margin: 1.1rem 0 0;
          color: #ddd6fe;
          font-size: 0.82rem;
        }
        .home-footer {
          border-top: 1px solid var(--av-line);
          padding: 1.5rem 1.25rem;
          text-align: center;
          font-size: 0.875rem;
          color: #94a3b8;
        }

        @media (min-width: 760px) {
          .home-modes-grid { grid-template-columns: 1fr 1fr; }
          .home-cycle-grid { grid-template-columns: repeat(3, 1fr); gap: 1.25rem; }
          .home-steps { grid-template-columns: repeat(4, 1fr); gap: 1.1rem; }
          .home-step { padding-left: 0; padding-top: 2.8rem; }
          .home-step-n { top: 0; }
          .home-usecases { grid-template-columns: repeat(3, 1fr); }
        }
        @media (min-width: 980px) {
          .home-hero {
            grid-template-columns: minmax(0, 1.05fr) minmax(420px, 1fr);
            gap: 2.5rem;
          }
          .home-minisite-panel {
            grid-template-columns: minmax(0, 1fr) minmax(0, 1.05fr);
            align-items: center;
          }
          .home-minisite-cta { margin-top: 0.25rem; }
          .home-interactions-grid { grid-template-columns: repeat(4, 1fr); }
          .home-usecases { grid-template-columns: repeat(6, 1fr); }
          .home-cycle-head {
            display: grid;
            grid-template-columns: minmax(0, 0.9fr) minmax(0, 1.1fr);
            gap: 1.5rem;
            align-items: end;
            max-width: none;
          }
          .home-cycle-head .home-lead { margin-top: 0; }
        }
        @media (max-width: 759px) {
          .home-hero-title { max-width: none; }
          .home-interactions-grid { grid-template-columns: 1fr; }
        }
        @media (prefers-reduced-motion: reduce) {
          .home-btn { transition: none; }
          .home-btn:hover { transform: none; }
        }
      `}</style>
    </div>
  );
}
