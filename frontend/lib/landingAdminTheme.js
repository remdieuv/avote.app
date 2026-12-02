/**
 * Tokens UI — admin mini-site Lot 2 (alignés maquette AVOTE).
 * Portée : shell Landing uniquement (pas le layout admin global).
 */

export const LANDING_ADMIN_PURPLE = "#6d28d9";
export const LANDING_ADMIN_PURPLE_SOFT = "#f3e8ff";
export const LANDING_ADMIN_PURPLE_BORDER = "#ddd6fe";
export const LANDING_ADMIN_PURPLE_HOVER = "#5b21b6";
export const LANDING_ADMIN_SIDEBAR_BG = "#f8f7fc";
export const LANDING_ADMIN_PAGE_BG = "#f4f2f8";
export const LANDING_ADMIN_SUCCESS = "#15803d";
export const LANDING_ADMIN_SUCCESS_BG = "#ecfdf5";

/** Largeur sidebar desktop (maquette ~250–280). */
export const LANDING_ADMIN_SIDEBAR_WIDTH = "16.5rem";

/**
 * Conteneur pleine largeur viewport pour l’admin mini-site.
 * Ne pas réutiliser adminContentMaxWidth(1440) ici.
 */
export function landingAdminShellInnerStyle(extra = {}) {
  return {
    width: "100%",
    maxWidth: "none",
    margin: 0,
    padding: "0 clamp(1rem, 2vw, 1.5rem) 5.75rem",
    boxSizing: "border-box",
    ...extra,
  };
}

export const landingAdminCardStyle = {
  background: "#fff",
  borderRadius: "14px",
  border: "1px solid #e8e4f2",
  boxShadow: "0 1px 2px rgba(15, 23, 42, 0.04)",
  padding: "1.2rem 1.3rem",
  boxSizing: "border-box",
};
