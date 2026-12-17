/**
 * EE.0.5 — helpers identité publique (réutilisables EE.1–EE.6 + V1B).
 * Miroir léger des règles serveur ; la validation autoritative reste backend.
 */

export const PUBLIC_DISPLAY_NAME_MIN = 2;
export const PUBLIC_DISPLAY_NAME_MAX = 30;

/**
 * Initiales publiques — uniquement depuis publicDisplayName.
 * Ne jamais dériver depuis le profil privé (prénom, nom, adresse mail, photo).
 * @param {string | null | undefined} publicDisplayName
 * @returns {string | null}
 */
export function publicAvatarInitials(publicDisplayName) {
  const name = String(publicDisplayName || "")
    .trim()
    .replace(/\s+/g, " ");
  if (!name) return null;
  const parts = name.split(" ").filter(Boolean);
  if (parts.length >= 2) {
    const a = parts[0].charAt(0);
    const b = parts[parts.length - 1].charAt(0);
    const out = `${a}${b}`.toUpperCase();
    return out || null;
  }
  const single = parts[0] || "";
  if (single.length >= 2) return single.slice(0, 2).toUpperCase();
  return single.charAt(0).toUpperCase() || null;
}

/**
 * @param {{
 *   publicDisplayName?: string | null;
 *   publicAvatarInitials?: string | null;
 * } | null | undefined} identity
 * @returns {string | null}
 */
export function resolvePublicAvatarInitials(identity) {
  if (!identity) return null;
  if (
    typeof identity.publicAvatarInitials === "string" &&
    identity.publicAvatarInitials.trim()
  ) {
    return identity.publicAvatarInitials.trim().toUpperCase();
  }
  return publicAvatarInitials(identity.publicDisplayName);
}

/**
 * Validation UX locale (non autoritative).
 * @param {unknown} raw
 * @returns {{ ok: true; value: string } | { ok: false; error: string }}
 */
export function validatePublicDisplayNameClient(raw) {
  if (typeof raw !== "string") {
    return { ok: false, error: "Nom d’affichage public invalide." };
  }
  const t = raw.trim().replace(/\s+/g, " ");
  if (t.length < PUBLIC_DISPLAY_NAME_MIN) {
    return {
      ok: false,
      error: `Au moins ${PUBLIC_DISPLAY_NAME_MIN} caractères.`,
    };
  }
  if (t.length > PUBLIC_DISPLAY_NAME_MAX) {
    return {
      ok: false,
      error: `Maximum ${PUBLIC_DISPLAY_NAME_MAX} caractères.`,
    };
  }
  if (/[<>]/.test(t) || /@/.test(t) || /https?:\/\//i.test(t)) {
    return { ok: false, error: "Caractères ou format non autorisés." };
  }
  return { ok: true, value: t };
}
