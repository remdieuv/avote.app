import Image from "next/image";
import {
  HOME_HERO_PHOTO_SRC,
  homeHeroPhotoAvailable,
} from "@/lib/homeHeroPhoto";

/**
 * Visuel hero : photographie définitive si le fichier est présent,
 * sinon cadre d’attente lumineux (aucune donnée d’événement inventée).
 */
export function HomeHeroVisual() {
  const hasPhoto = homeHeroPhotoAvailable();

  return (
    <figure className="home-hero-visual">
      {hasPhoto ? (
        <Image
          src={HOME_HERO_PHOTO_SRC}
          alt="Personnes participant à un événement avec leur smartphone"
          width={1280}
          height={960}
          className="home-hero-photo"
          sizes="(max-width: 979px) 92vw, 540px"
          preload
        />
      ) : (
        <div className="home-hero-photo-fallback" aria-hidden="true">
          <div className="home-hero-photo-glow" />
          <div className="home-hero-phone">
            <div className="home-hero-phone-screen">
              <span className="home-hero-phone-kicker">AVOTE</span>
              <strong>Chaque voix compte.</strong>
              <span>Participez depuis votre navigateur</span>
            </div>
          </div>
        </div>
      )}
    </figure>
  );
}
