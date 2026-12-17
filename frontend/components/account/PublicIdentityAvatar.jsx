"use client";

import { resolvePublicAvatarInitials } from "@/lib/publicIdentity";

/**
 * Avatar public EE.0.5 — initiales du seul publicDisplayName.
 * Distinct de l’avatar compte privé (qui peut afficher une photo personnelle).
 *
 * @param {{
 *   identity?: {
 *     publicDisplayName?: string | null;
 *     publicAvatarInitials?: string | null;
 *   } | null;
 *   publicDisplayName?: string | null;
 *   size?: number;
 *   className?: string;
 * }} props
 */
export function PublicIdentityAvatar({
  identity = null,
  publicDisplayName = null,
  size = 40,
  className = "",
}) {
  const source = identity || { publicDisplayName };
  const initials = resolvePublicAvatarInitials(source);

  if (!initials) {
    return (
      <span
        className={className}
        aria-hidden
        style={{
          display: "inline-flex",
          alignItems: "center",
          justifyContent: "center",
          width: size,
          height: size,
          borderRadius: "50%",
          flexShrink: 0,
          background: "linear-gradient(145deg, #64748b 0%, #334155 100%)",
          color: "#fff",
          fontWeight: 700,
          fontSize: Math.max(11, Math.round(size * 0.36)),
        }}
      >
        ?
      </span>
    );
  }

  return (
    <span
      className={className}
      aria-hidden
      title={
        typeof source?.publicDisplayName === "string"
          ? source.publicDisplayName
          : undefined
      }
      style={{
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        width: size,
        height: size,
        borderRadius: "50%",
        flexShrink: 0,
        background: "linear-gradient(145deg, #0f766e 0%, #115e59 100%)",
        color: "#fff",
        fontWeight: 800,
        fontSize: Math.max(11, Math.round(size * 0.36)),
        letterSpacing: "0.02em",
        border: "1px solid rgba(15, 118, 110, 0.35)",
      }}
    >
      {initials}
    </span>
  );
}
