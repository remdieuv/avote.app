/**
 * Tokens UI — admin régie Lot 1.
 * Même structure / espacements que mini-site et salle live ; accent vert (univers régie).
 */

export const REGIE_ADMIN_GREEN = "#15803d";
export const REGIE_ADMIN_GREEN_SOFT = "#ecfdf5";
export const REGIE_ADMIN_GREEN_BORDER = "#bbf7d0";
export const REGIE_ADMIN_GREEN_HOVER = "#166534";
export const REGIE_ADMIN_GREEN_ACTIVE = "#16a34a";

export const REGIE_ADMIN_SIDEBAR_BG = "#f7faf8";
export const REGIE_ADMIN_PAGE_BG = "#f3f6f4";
export const REGIE_ADMIN_SUCCESS = "#15803d";
export const REGIE_ADMIN_SUCCESS_BG = "#ecfdf5";

/** Alertes / états critiques (conservés). */
export const REGIE_ADMIN_WARNING = "#b45309";
export const REGIE_ADMIN_WARNING_BG = "#fffbeb";
export const REGIE_ADMIN_WARNING_BORDER = "#fcd34d";
export const REGIE_ADMIN_DANGER = "#be123c";
export const REGIE_ADMIN_DANGER_BG = "#fff1f2";
export const REGIE_ADMIN_DANGER_BORDER = "#fecdd3";
export const REGIE_ADMIN_INFO = "#1d4ed8";
export const REGIE_ADMIN_MUTED = "#64748b";

/** Largeur sidebar desktop — alignée mini-site / salle live. */
export const REGIE_ADMIN_SIDEBAR_WIDTH = "16.5rem";

/** Largeur panneau partage desktop (slot shell). */
export const REGIE_ADMIN_SHARE_WIDTH = "17.5rem";

export function regieAdminShellInnerStyle(extra = {}) {
  return {
    width: "100%",
    maxWidth: "none",
    margin: 0,
    padding: "0 clamp(1rem, 2vw, 1.5rem) 5.75rem",
    boxSizing: "border-box",
    ...extra,
  };
}

export const regieAdminCardStyle = {
  background: "#fff",
  borderRadius: "14px",
  border: "1px solid #e2e8f0",
  boxShadow: "0 1px 2px rgba(15, 23, 42, 0.04)",
  padding: "1.2rem 1.3rem",
  boxSizing: "border-box",
};
