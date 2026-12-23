/**
 * HOME.5 — photographie hero optionnelle.
 * Fichier définitif attendu : public/marketing/home-hero.webp
 */

import { existsSync } from "node:fs";
import path from "node:path";

export const HOME_HERO_PHOTO_SRC = "/marketing/home-hero.webp";

/**
 * @returns {boolean}
 */
export function homeHeroPhotoAvailable() {
  try {
    return existsSync(
      path.join(process.cwd(), "public", "marketing", "home-hero.webp"),
    );
  } catch {
    return false;
  }
}
