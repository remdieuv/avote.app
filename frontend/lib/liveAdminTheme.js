/**
 * Tokens UI — admin salle live Lot 2.
 * Même structure / espacements que le mini-site ; accent bleu (univers live).
 */

export const LIVE_ADMIN_BLUE = "#1d4ed8";
export const LIVE_ADMIN_BLUE_SOFT = "#eff6ff";
export const LIVE_ADMIN_BLUE_BORDER = "#bfdbfe";
export const LIVE_ADMIN_BLUE_HOVER = "#1e40af";
export const LIVE_ADMIN_SIDEBAR_BG = "#f7f9fc";
export const LIVE_ADMIN_PAGE_BG = "#f1f5f9";
export const LIVE_ADMIN_SUCCESS = "#15803d";
export const LIVE_ADMIN_SUCCESS_BG = "#ecfdf5";

/** Largeur sidebar desktop — alignée mini-site. */
export const LIVE_ADMIN_SIDEBAR_WIDTH = "16.5rem";

export function liveAdminShellInnerStyle(extra = {}) {
  return {
    width: "100%",
    maxWidth: "none",
    margin: 0,
    padding: "0 clamp(1rem, 2vw, 1.5rem) 5.75rem",
    boxSizing: "border-box",
    ...extra,
  };
}

export const liveAdminCardStyle = {
  background: "#fff",
  borderRadius: "14px",
  border: "1px solid #e2e8f0",
  boxShadow: "0 1px 2px rgba(15, 23, 42, 0.04)",
  padding: "1.2rem 1.3rem",
  boxSizing: "border-box",
};
