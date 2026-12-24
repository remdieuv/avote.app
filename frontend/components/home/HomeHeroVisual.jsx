import Image from "next/image";
import {
  HOME_HERO_PANORAMA_SRC,
  HOME_HERO_PHOTO_HEIGHT,
  HOME_HERO_PHOTO_SRC,
  HOME_HERO_PHOTO_WIDTH,
} from "@/lib/homeHeroPhoto";

/**
 * Hero HOME.7 : panoramique desktop, photographie 4:3 mobile.
 */
export function HomeHeroVisual() {
  return (
    <>
      <Image
        src={HOME_HERO_PANORAMA_SRC}
        alt=""
        fill
        className="landing-hero-photo-bg"
        sizes="100vw"
        preload
      />
      <figure className="landing-hero-mobile-visual">
        <Image
          src={HOME_HERO_PHOTO_SRC}
          alt="Personnes participant à un événement avec leur smartphone"
          width={HOME_HERO_PHOTO_WIDTH}
          height={HOME_HERO_PHOTO_HEIGHT}
          className="landing-hero-mobile-photo"
          sizes="100vw"
          preload
        />
      </figure>
    </>
  );
}
