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
    icon: "calendar",
  },
  {
    n: "2",
    title: "Personnalisez",
    text: "Adaptez votre salle live et votre mini-site à votre identité.",
    icon: "palette",
  },
  {
    n: "3",
    title: "Partagez",
    text: "Diffusez votre lien ou votre QR code auprès de votre public.",
    icon: "qr",
  },
  {
    n: "4",
    title: "Interagissez",
    text: "Faites participer votre public, analysez les réponses et partagez vos résultats.",
    icon: "chart",
  },
];

const USE_CASES = [
  { label: "Collectivités", icon: "building" },
  { label: "Entreprises", icon: "office" },
  { label: "Enseignement et formation", icon: "grad" },
  { label: "Associations", icon: "people" },
  { label: "Événementiel", icon: "mic" },
  { label: "Créateurs de contenu", icon: "video" },
];

const MINI_SPACES = [
  { id: "accueil", title: "Accueil", text: "Présentez votre événement." },
  { id: "participer", title: "Participer", text: "Donnez la parole à votre public." },
  { id: "resultats", title: "Résultats", text: "Partagez les résultats et statistiques." },
  {
    id: "journal",
    title: "Journal",
    text: "Publiez vos actualités et articles interactifs.",
  },
  { id: "galerie", title: "Galerie", text: "Partagez les photos et moments forts." },
  { id: "a-propos", title: "À propos", text: "Présentez votre organisation." },
];

function Icon({ name, size = 22 }) {
  const common = {
    width: size,
    height: size,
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
    case "building":
      return (
        <svg {...common}>
          <path d="M4 21V5a1 1 0 0 1 1-1h8a1 1 0 0 1 1 1v16" />
          <path d="M14 10h5a1 1 0 0 1 1 1v10" />
          <path d="M8 8h2" />
          <path d="M8 12h2" />
          <path d="M8 16h2" />
        </svg>
      );
    case "office":
      return (
        <svg {...common}>
          <rect x="4" y="3" width="16" height="18" rx="1.5" />
          <path d="M9 21v-6h6v6" />
          <path d="M8 8h2" />
          <path d="M14 8h2" />
          <path d="M8 12h2" />
          <path d="M14 12h2" />
        </svg>
      );
    case "grad":
      return (
        <svg {...common}>
          <path d="M2 9l10-5 10 5-10 5L2 9z" />
          <path d="M6 11.5v4.5c0 1.5 2.7 3 6 3s6-1.5 6-3v-4.5" />
          <path d="M22 9v6" />
        </svg>
      );
    case "people":
      return (
        <svg {...common}>
          <path d="M16 21v-2a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v2" />
          <circle cx="9.5" cy="7" r="3.5" />
          <path d="M22 21v-2a3.5 3.5 0 0 0-2.6-3.4" />
          <path d="M16.5 4.2a3.5 3.5 0 0 1 0 5.6" />
        </svg>
      );
    case "mic":
      return (
        <svg {...common}>
          <rect x="9" y="3" width="6" height="11" rx="3" />
          <path d="M5 11a7 7 0 0 0 14 0" />
          <path d="M12 18v3" />
          <path d="M8 21h8" />
        </svg>
      );
    case "video":
      return (
        <svg {...common}>
          <rect x="3" y="6" width="13" height="12" rx="2" />
          <path d="m16 10 5-3v10l-5-3" />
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
  void HERO_FEATURE_CATEGORIES;

  return (
    <div style={shell} className="home-root">
      <LandingHeader />

      <main style={{ ...inner, flex: 1 }}>
        <section id="hero" className="home-hero" aria-labelledby="home-hero-title">
          <div className="home-hero-copy">
            <p className="home-eyebrow">{HERO_EYEBROW}</p>
            <h1 id="home-hero-title" className="home-hero-title">
              <span className="home-hero-title-line">{HERO_TITLE_LINE_1}</span>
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
            <div className="home-hero-glow" />
            <div className="home-device-laptop">
              <div className="home-device-laptop-lid">
                <Image
                  src="/marketing/hero-projection.webp"
                  alt=""
                  width={1320}
                  height={780}
                  className="home-device-laptop-img"
                  priority
                  sizes="(max-width: 900px) 92vw, 540px"
                />
              </div>
              <div className="home-device-laptop-base" />
            </div>
            <div className="home-device-phone">
              <div className="home-device-phone-notch" />
              <Image
                src="/marketing/hero-phone-vote.webp"
                alt=""
                width={520}
                height={700}
                className="home-device-phone-img"
                priority
                sizes="(max-width: 900px) 42vw, 210px"
              />
            </div>
          </div>
        </section>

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
              <div className="home-mode-body">
                <div className="home-mode-top">
                  <span className="home-mode-icon" aria-hidden>
                    <Icon name="live" size={24} />
                  </span>
                  <h3 className="home-h3">Live animé</h3>
                </div>
                <p className="home-mode-text">
                  Créez des moments d’interaction en temps réel. Pilotez depuis la
                  régie, faites participer sur smartphone et projetez les résultats.
                </p>
                <Link href={DEMO_LIVE_HREF} className="home-btn home-btn-mode">
                  Tester le Live animé
                  <Icon name="arrow" />
                </Link>
              </div>
              <div className="home-mode-media home-mode-media-dark">
                <Image
                  src="/marketing/live-projection.webp"
                  alt="Projection AVOTE — résultats d’un sondage en direct"
                  width={1360}
                  height={800}
                  sizes="(max-width: 900px) 100vw, 480px"
                />
              </div>
            </article>

            <article className="home-mode-card">
              <div className="home-mode-body">
                <div className="home-mode-top">
                  <span className="home-mode-icon" aria-hidden>
                    <Icon name="phone" size={24} />
                  </span>
                  <h3 className="home-h3">Libre-service</h3>
                </div>
                <p className="home-mode-text">
                  Laissez votre public participer à son rythme. Consultations,
                  enquêtes et questionnaires sur plusieurs jours, en autonomie.
                </p>
                <Link
                  href={DEMO_SELF_SERVICE_HREF}
                  className="home-btn home-btn-mode"
                >
                  Découvrir le Libre-service
                  <Icon name="arrow" />
                </Link>
              </div>
              <div className="home-mode-media home-mode-media-phone">
                <div className="home-mode-phone-frame">
                  <Image
                    src="/marketing/libre-service-phone.webp"
                    alt="Consultation Libre-service AVOTE sur smartphone"
                    width={780}
                    height={1400}
                    sizes="(max-width: 900px) 70vw, 220px"
                  />
                </div>
              </div>
            </article>
          </div>
        </section>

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
                      <Icon name={miniIcon(space.id)} size={20} />
                    </span>
                    <span>
                      <strong>{space.title}</strong>
                      <span className="home-minisite-list-text">{space.text}</span>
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
                  width={1180}
                  height={900}
                  sizes="(max-width: 900px) 100vw, 620px"
                />
              </div>
            </div>

            <div className="home-minisite-cta">
              <Link
                href={DEMO_MINISITE_HREF}
                className="home-btn home-btn-on-dark home-btn-lg"
              >
                Explorer un véritable mini-site événementiel
                <Icon name="arrow" />
              </Link>
            </div>
          </div>
        </section>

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
                <Icon name="calendar" size={26} />
              </span>
              <h3 className="home-h3">Avant l’événement</h3>
              <p>Informez, préparez et mobilisez votre public.</p>
            </article>
            <article className="home-cycle-item">
              <span className="home-cycle-ico" aria-hidden>
                <Icon name="live" size={26} />
              </span>
              <h3 className="home-h3">Pendant l’événement</h3>
              <p>
                Animez vos sondages et quiz, faites réagir votre public et
                affichez les résultats en direct.
              </p>
            </article>
            <article className="home-cycle-item">
              <span className="home-cycle-ico" aria-hidden>
                <Icon name="book" size={26} />
              </span>
              <h3 className="home-h3">Après l’événement</h3>
              <p>
                Publiez les résultats, rédigez des articles de restitution et
                partagez les photos et souvenirs.
              </p>
            </article>
          </div>
        </section>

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
                  <Icon name={interactionIcon(item.id)} size={28} />
                </span>
                <h3 className="home-h3">{item.title}</h3>
                <p>{item.text}</p>
              </article>
            ))}
          </div>
        </section>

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
            {STEPS.map((step, idx) => (
              <li key={step.n} className="home-step">
                {idx < STEPS.length - 1 ? (
                  <span className="home-step-connector" aria-hidden />
                ) : null}
                <span className="home-step-n" aria-hidden>
                  {step.n}
                </span>
                <span className="home-step-icon" aria-hidden>
                  <Icon name={step.icon} size={22} />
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
            {USE_CASES.map((item) => (
              <li key={item.label}>
                <span className="home-usecase-ico" aria-hidden>
                  <Icon name={item.icon} size={24} />
                </span>
                <span>{item.label}</span>
              </li>
            ))}
          </ul>
        </section>

        <section
          id="cta"
          className="home-section home-final-section"
          aria-labelledby="home-final-title"
        >
          <div className="home-final-panel">
            <h2 id="home-final-title" className="home-h2 home-h2-on-dark home-final-title">
              Votre prochain événement commence ici.
            </h2>
            <p className="home-lead home-lead-on-dark">
              Créez votre événement, personnalisez votre espace et donnez la
              parole à votre public.
            </p>
            <div className="home-cta-row home-cta-row-center">
              <Link href="/admin" className="home-btn home-btn-inverse home-btn-lg">
                Créer mon événement gratuitement
                <Icon name="arrow" />
              </Link>
              <Link href="/pricing" className="home-btn home-btn-ghost home-btn-lg">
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
          --av-muted: #475569;
          --av-line: #e2e8f0;
          --av-soft: #f8fafc;
        }
        /* Header homepage only — Se connecter en violet */
        .home-root .header-auth-cta--primary {
          border-color: #7c3aed !important;
          background: linear-gradient(180deg, #8b5cf6, #7c3aed) !important;
          box-shadow: 0 8px 22px rgba(124, 58, 237, 0.24) !important;
        }
        .home-root .header-auth-cta--primary:focus-visible {
          outline-color: #c4b5fd !important;
        }
        .home-root .header-auth-cta--pending.header-auth-cta--primary {
          border-color: #ddd6fe !important;
          background: #ede9fe !important;
        }

        .home-eyebrow {
          margin: 0 0 0.7rem;
          font-size: 0.74rem;
          font-weight: 700;
          letter-spacing: 0.12em;
          text-transform: uppercase;
          color: var(--av-purple);
        }
        .home-eyebrow-on-dark { color: #ddd6fe; }
        .home-h2 {
          margin: 0;
          font-size: clamp(1.4rem, 3vw, 1.95rem);
          line-height: 1.15;
          letter-spacing: -0.03em;
          font-weight: 800;
          color: var(--av-text);
        }
        .home-h2-on-dark { color: #fff; }
        .home-h3 {
          margin: 0;
          font-size: 1.08rem;
          font-weight: 750;
          color: var(--av-text);
          letter-spacing: -0.02em;
        }
        .home-lead {
          margin: 0.65rem 0 0;
          max-width: 48ch;
          color: var(--av-muted);
          font-size: clamp(0.98rem, 1.7vw, 1.08rem);
          line-height: 1.55;
        }
        .home-lead-on-dark { color: #e9d5ff; }
        .home-section {
          padding: clamp(2.4rem, 5.5vw, 3.6rem) 0;
        }
        .home-section-head {
          text-align: center;
          max-width: 720px;
          margin: 0 auto 1.5rem;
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
        .home-btn-lg {
          padding: 1rem 1.45rem;
          font-size: 1.02rem;
        }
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
        .home-btn-mode {
          margin-top: 1rem;
          align-self: flex-start;
          background: var(--av-purple);
          color: #fff;
          box-shadow: 0 10px 22px rgba(124, 58, 237, 0.22);
          font-size: 0.92rem;
          padding: 0.72rem 1.05rem;
        }
        .home-btn-on-dark {
          background: #fff;
          color: var(--av-purple-deep);
          box-shadow: 0 12px 30px rgba(15, 23, 42, 0.2);
        }
        .home-btn-inverse {
          background: #fff;
          color: var(--av-purple-deep);
          box-shadow: 0 12px 28px rgba(15, 23, 42, 0.18);
        }
        .home-btn-ghost {
          background: transparent;
          color: #fff;
          border-color: rgba(255,255,255,0.5);
        }
        .home-cta-row {
          display: flex;
          flex-wrap: wrap;
          gap: 0.75rem;
          margin-top: 1.45rem;
        }
        .home-cta-row-center { justify-content: center; }
        .home-trust {
          list-style: none;
          margin: 1.2rem 0 0;
          padding: 0;
          display: flex;
          flex-wrap: wrap;
          gap: 0.55rem 1.05rem;
          color: #334155;
          font-size: 0.92rem;
          font-weight: 560;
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
          position: relative;
          display: grid;
          gap: clamp(1.6rem, 4vw, 2.4rem);
          align-items: center;
          padding: clamp(2rem, 5vw, 3.4rem) 0 clamp(2.2rem, 5vw, 3.2rem);
        }
        .home-hero::before {
          content: "";
          position: absolute;
          inset: -1rem -8% auto;
          height: min(78%, 520px);
          border-radius: 40%;
          background:
            radial-gradient(ellipse at 70% 40%, rgba(124, 58, 237, 0.16), transparent 62%),
            radial-gradient(ellipse at 30% 20%, rgba(167, 139, 250, 0.14), transparent 55%);
          pointer-events: none;
          z-index: 0;
        }
        .home-hero-copy,
        .home-hero-visual { position: relative; z-index: 1; }
        .home-hero-title {
          margin: 0;
          display: flex;
          flex-direction: column;
          gap: 0.12em;
          font-size: clamp(2rem, 4.8vw, 3.05rem);
          line-height: 1.08;
          letter-spacing: -0.04em;
          font-weight: 830;
          color: var(--av-text);
          max-width: 15ch;
        }
        .home-hero-title-line { color: var(--av-text); }
        .home-hero-title-accent { color: var(--av-purple); }
        .home-hero-sub {
          margin: 1rem 0 0;
          max-width: 42ch;
          color: var(--av-muted);
          font-size: clamp(1.02rem, 2vw, 1.14rem);
          line-height: 1.6;
        }
        .home-hero-visual {
          position: relative;
          min-height: 300px;
          width: 100%;
          max-width: 580px;
          margin: 0 auto;
          padding: 0.5rem 0 1.5rem;
        }
        .home-hero-glow {
          position: absolute;
          inset: 8% 10% auto;
          height: 70%;
          border-radius: 50%;
          background: radial-gradient(circle, rgba(124, 58, 237, 0.22), transparent 68%);
          filter: blur(8px);
          z-index: 0;
        }
        .home-device-laptop {
          position: relative;
          z-index: 1;
          width: 92%;
          margin: 0 auto;
        }
        .home-device-laptop-lid {
          border-radius: 14px 14px 8px 8px;
          overflow: hidden;
          border: 2px solid #1e293b;
          background: #0b1220;
          box-shadow:
            0 28px 50px rgba(15, 23, 42, 0.22),
            0 0 0 1px rgba(255,255,255,0.06) inset;
        }
        .home-device-laptop-img {
          display: block;
          width: 100%;
          height: auto;
        }
        .home-device-laptop-base {
          height: 10px;
          margin: 0 auto;
          width: 104%;
          margin-left: -2%;
          border-radius: 0 0 10px 10px;
          background: linear-gradient(180deg, #334155, #1e293b);
          box-shadow: 0 8px 16px rgba(15, 23, 42, 0.18);
        }
        .home-device-phone {
          position: absolute;
          right: 1%;
          bottom: 0;
          z-index: 2;
          width: min(38%, 200px);
          border-radius: 22px;
          overflow: hidden;
          border: 3px solid #0f172a;
          background: #fff;
          box-shadow: 0 22px 40px rgba(15, 23, 42, 0.28);
        }
        .home-device-phone-notch {
          position: absolute;
          top: 7px;
          left: 50%;
          transform: translateX(-50%);
          width: 36%;
          height: 7px;
          border-radius: 999px;
          background: #0f172a;
          z-index: 2;
          opacity: 0.85;
        }
        .home-device-phone-img {
          display: block;
          width: 100%;
          height: auto;
        }

        .home-modes-grid {
          display: grid;
          gap: 1.1rem;
          grid-template-columns: 1fr;
        }
        .home-mode-card {
          border-radius: 20px;
          border: 1px solid var(--av-line);
          background: #fff;
          box-shadow: 0 14px 34px rgba(15, 23, 42, 0.05);
          overflow: hidden;
          display: grid;
          grid-template-columns: 1fr;
        }
        .home-mode-body {
          padding: 1.25rem 1.25rem 1.15rem;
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
          width: 2.55rem;
          height: 2.55rem;
          border-radius: 12px;
          display: grid;
          place-items: center;
          color: var(--av-purple);
          background: #f5f3ff;
          border: 1px solid #ede9fe;
          flex-shrink: 0;
        }
        .home-mode-text {
          margin: 0;
          color: var(--av-muted);
          font-size: 0.98rem;
          line-height: 1.55;
          flex: 1;
        }
        .home-mode-media {
          background: #0b1220;
          display: flex;
          align-items: center;
          justify-content: center;
          min-height: 220px;
        }
        .home-mode-media img {
          display: block;
          width: 100%;
          height: auto;
        }
        .home-mode-media-phone {
          background:
            radial-gradient(circle at 50% 20%, rgba(124, 58, 237, 0.18), transparent 55%),
            linear-gradient(180deg, #f8fafc, #eef2ff);
          padding: 1.1rem 0;
        }
        .home-mode-phone-frame {
          width: min(56%, 210px);
          border-radius: 22px;
          overflow: hidden;
          border: 3px solid #0f172a;
          box-shadow: 0 18px 36px rgba(15, 23, 42, 0.18);
          background: #fff;
        }

        .home-minisite-section { padding-top: clamp(1.8rem, 4vw, 2.6rem); }
        .home-minisite-panel {
          border-radius: 26px;
          background:
            radial-gradient(700px 260px at 12% 0%, rgba(167, 139, 250, 0.32), transparent 60%),
            linear-gradient(160deg, #4c1d95 0%, #5b21b6 42%, #2e1065 100%);
          padding: clamp(1.5rem, 3.6vw, 2.5rem);
          color: #fff;
          display: grid;
          gap: 1.35rem;
          box-shadow: 0 28px 60px rgba(46, 16, 101, 0.28);
        }
        .home-minisite-list {
          list-style: none;
          margin: 1.25rem 0 0;
          padding: 0;
          display: grid;
          gap: 0.7rem;
        }
        .home-minisite-list li {
          display: grid;
          grid-template-columns: auto 1fr;
          gap: 0.75rem;
          align-items: start;
        }
        .home-minisite-list-ico {
          width: 2.25rem;
          height: 2.25rem;
          border-radius: 11px;
          display: grid;
          place-items: center;
          background: rgba(255,255,255,0.12);
          border: 1px solid rgba(255,255,255,0.2);
          color: #f5f3ff;
        }
        .home-minisite-list strong {
          display: block;
          font-size: 1rem;
          font-weight: 760;
        }
        .home-minisite-list-text {
          display: block;
          margin-top: 0.15rem;
          color: #e9d5ff;
          font-size: 0.92rem;
          line-height: 1.4;
        }
        .home-browser {
          border-radius: 16px;
          overflow: hidden;
          background: #0f172a;
          border: 1px solid rgba(255,255,255,0.16);
          box-shadow: 0 28px 56px rgba(15, 23, 42, 0.4);
          transform: scale(1.02);
          transform-origin: center;
        }
        .home-browser-bar {
          display: flex;
          align-items: center;
          gap: 0.35rem;
          padding: 0.6rem 0.75rem;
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
          font-size: 0.7rem;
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
          margin-top: 0.25rem;
        }

        .home-cycle-head {
          max-width: 520px;
          margin-bottom: 1.35rem;
        }
        .home-cycle-grid {
          display: grid;
          gap: 0.9rem;
          grid-template-columns: 1fr;
        }
        .home-cycle-item {
          padding: 1.15rem 1.1rem;
          border-radius: 16px;
          background: var(--av-soft);
          border: 1px solid var(--av-line);
        }
        .home-cycle-ico {
          display: inline-flex;
          width: 2.7rem;
          height: 2.7rem;
          border-radius: 12px;
          place-items: center;
          display: grid;
          color: var(--av-purple);
          background: #f5f3ff;
          border: 1px solid #ede9fe;
          margin-bottom: 0.7rem;
        }
        .home-cycle-item p {
          margin: 0.45rem 0 0;
          color: var(--av-muted);
          font-size: 0.96rem;
          line-height: 1.5;
        }

        .home-interactions-grid {
          display: grid;
          gap: 0.85rem;
          grid-template-columns: 1fr 1fr;
        }
        .home-interaction-card {
          padding: 1.2rem 1.05rem;
          border-radius: 16px;
          background: #fff;
          border: 1px solid var(--av-line);
          box-shadow: 0 10px 24px rgba(15, 23, 42, 0.04);
          min-height: 100%;
        }
        .home-interaction-ico {
          display: inline-flex;
          width: 2.8rem;
          height: 2.8rem;
          border-radius: 12px;
          place-items: center;
          display: grid;
          color: var(--av-purple);
          background: #f5f3ff;
          border: 1px solid #ede9fe;
          margin-bottom: 0.7rem;
        }
        .home-interaction-card p {
          margin: 0.45rem 0 0;
          color: var(--av-muted);
          font-size: 0.92rem;
          line-height: 1.45;
        }

        .home-steps {
          list-style: none;
          margin: 0;
          padding: 0;
          display: grid;
          gap: 0.9rem;
          grid-template-columns: 1fr;
        }
        .home-step {
          position: relative;
          padding: 1.1rem 1rem 1.1rem 1rem;
          border-radius: 16px;
          border: 1px solid var(--av-line);
          background: #fff;
        }
        .home-step-n {
          display: inline-grid;
          place-items: center;
          width: 2.3rem;
          height: 2.3rem;
          border-radius: 999px;
          background: var(--av-purple);
          color: #fff;
          font-weight: 800;
          font-size: 0.95rem;
          margin-bottom: 0.65rem;
        }
        .home-step-icon {
          display: inline-flex;
          margin-left: 0.45rem;
          color: var(--av-purple);
          vertical-align: middle;
          margin-bottom: 0.65rem;
        }
        .home-step p {
          margin: 0.4rem 0 0;
          color: var(--av-muted);
          font-size: 0.93rem;
          line-height: 1.45;
        }
        .home-step-connector { display: none; }
        .home-how-note {
          margin: 1.25rem auto 0;
          max-width: 42rem;
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 0.55rem;
          padding: 0.8rem 1rem;
          border-radius: 12px;
          background: var(--av-soft);
          border: 1px solid var(--av-line);
          color: #334155;
          font-size: 0.94rem;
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
          padding: 1.05rem 0.7rem;
          border-radius: 14px;
          border: 1px solid var(--av-line);
          background: #fff;
          font-size: 0.9rem;
          font-weight: 650;
          color: #334155;
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 0.55rem;
          min-height: 100%;
        }
        .home-usecase-ico {
          width: 2.6rem;
          height: 2.6rem;
          border-radius: 12px;
          display: grid;
          place-items: center;
          color: var(--av-purple);
          background: #f5f3ff;
          border: 1px solid #ede9fe;
        }

        .home-final-section { padding-bottom: clamp(2.2rem, 5vw, 3rem); }
        .home-final-panel {
          border-radius: 26px;
          padding: clamp(2.2rem, 5vw, 3.2rem) clamp(1.2rem, 3vw, 2rem);
          text-align: center;
          background:
            radial-gradient(600px 200px at 50% 0%, rgba(167, 139, 250, 0.38), transparent 65%),
            linear-gradient(155deg, #5b21b6 0%, #4c1d95 50%, #2e1065 100%);
          box-shadow: 0 24px 50px rgba(46, 16, 101, 0.25);
        }
        .home-final-title {
          font-size: clamp(1.55rem, 3.4vw, 2.15rem) !important;
        }
        .home-final-panel .home-lead {
          margin-left: auto;
          margin-right: auto;
          font-size: 1.05rem;
        }
        .home-final-micro {
          margin: 1.15rem 0 0;
          color: #ddd6fe;
          font-size: 0.88rem;
        }
        .home-footer {
          border-top: 1px solid var(--av-line);
          padding: 1.35rem 1.25rem;
          text-align: center;
          font-size: 0.875rem;
          color: #94a3b8;
        }

        @media (min-width: 760px) {
          .home-modes-grid { grid-template-columns: 1fr 1fr; }
          .home-mode-card {
            grid-template-columns: 1.05fr 0.95fr;
            align-items: stretch;
          }
          .home-mode-media { min-height: 100%; }
          .home-cycle-grid { grid-template-columns: repeat(3, 1fr); gap: 1rem; }
          .home-steps {
            grid-template-columns: repeat(4, 1fr);
            gap: 0.85rem;
          }
          .home-step-connector {
            display: block;
            position: absolute;
            top: 2.1rem;
            right: -0.55rem;
            width: calc(100% - 2.6rem);
            height: 2px;
            background: linear-gradient(90deg, #c4b5fd, #ddd6fe);
            z-index: 0;
            pointer-events: none;
            left: 2.6rem;
            width: calc(100% - 1.4rem);
          }
          .home-step:last-child .home-step-connector { display: none; }
          .home-usecases { grid-template-columns: repeat(3, 1fr); }
        }
        @media (min-width: 980px) {
          .home-hero {
            grid-template-columns: minmax(0, 1.02fr) minmax(440px, 1.05fr);
            gap: 2.2rem;
          }
          .home-minisite-panel {
            grid-template-columns: minmax(0, 0.92fr) minmax(0, 1.15fr);
            align-items: center;
            gap: 1.75rem 1.5rem;
          }
          .home-minisite-visual { align-self: stretch; display: flex; }
          .home-browser { width: 100%; transform: none; }
          .home-interactions-grid { grid-template-columns: repeat(4, 1fr); }
          .home-usecases { grid-template-columns: repeat(6, 1fr); }
          .home-cycle-head {
            display: grid;
            grid-template-columns: minmax(0, 0.9fr) minmax(0, 1.1fr);
            gap: 1.25rem;
            align-items: end;
            max-width: none;
          }
          .home-cycle-head .home-lead { margin-top: 0; }
        }
        @media (max-width: 759px) {
          .home-hero-title { max-width: none; }
          .home-interactions-grid { grid-template-columns: 1fr; }
          .home-device-phone { width: min(42%, 170px); }
          .home-mode-phone-frame { width: min(48%, 190px); }
        }
        @media (prefers-reduced-motion: reduce) {
          .home-btn { transition: none; }
          .home-btn:hover { transform: none; }
        }
      `}</style>
    </div>
  );
}
