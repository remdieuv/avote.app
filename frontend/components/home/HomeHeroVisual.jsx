import Image from "next/image";
import { HOME_HERO_PHOTO_SRC } from "@/lib/homeHeroPhoto";

/**
 * Photographie définitive du hero HOME.6.
 */
export function HomeHeroVisual() {
  return (
    <figure className="home-hero-visual">
      <Image
        src={HOME_HERO_PHOTO_SRC}
        alt="Personnes participant à un événement avec leur smartphone"
        width={1600}
        height={1200}
        className="home-hero-photo"
        sizes="(max-width: 979px) 92vw, 540px"
        preload
      />
    </figure>
  );
}
