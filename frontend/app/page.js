import { LandingHeader } from "@/components/landing/LandingHeader";
import { PublicSiteFooter } from "@/components/landing/PublicSiteFooter";
import { HomeLanding } from "@/components/home/HomeLanding";
import { fetchHomeDiscoverHub } from "@/lib/homePublicEvents";
import { marketingContentShellStyle } from "@/lib/marketingLayout";
import { canonicalUrl, DEFAULT_SITE_TITLE } from "@/lib/siteSeo";
import "./home-page.css";

const HOME_TITLE = DEFAULT_SITE_TITLE;
const HOME_DESCRIPTION =
  "Chaque voix compte. AVOTE est une plateforme d’événements participatifs pour les particuliers et les organisateurs : votes, sondages, quiz, concours et consultations, depuis votre navigateur.";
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

export default async function HomePage() {
  const hub = await fetchHomeDiscoverHub();

  return (
    <div className="home-page">
      <LandingHeader homeFeaturesNav />
      <main
        style={marketingContentShellStyle({
          flex: 1,
          maxWidth: "none",
          padding: 0,
        })}
      >
        <HomeLanding hub={hub} />
      </main>
      <PublicSiteFooter />
    </div>
  );
}
