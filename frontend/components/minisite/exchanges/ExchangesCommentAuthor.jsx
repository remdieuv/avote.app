"use client";

import { resolveApiAssetUrlNullable } from "@/lib/assetUrl";

/**
 * Identité publique d’un auteur de commentaire (participant ou orga).
 * Pas de User.id / email / voterSessionId.
 * @param {{
 *   author?: Record<string, unknown> | null;
 *   authorKind?: string | null;
 *   isOfficial?: boolean;
 *   accent?: string;
 * }} props
 */
export function ExchangesCommentAuthor({
  author,
  authorKind,
  isOfficial = false,
  accent = "#0f766e",
}) {
  if (!author || typeof author !== "object") {
    return (
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: "0.55rem",
          minWidth: 0,
        }}
      >
        <AvatarCircle initials="?" accent="#94a3b8" />
        <span style={{ fontSize: "0.88rem", color: "#94a3b8", fontWeight: 600 }}>
          Auteur indisponible
        </span>
      </div>
    );
  }

  const official =
    isOfficial ||
    authorKind === "ORGANIZER" ||
    author.kind === "ORGANIZER_OFFICIAL";

  if (official) {
    const displayName =
      typeof author.displayName === "string" && author.displayName.trim()
        ? author.displayName.trim()
        : author.profileUnavailable
          ? "Organisateur"
          : "Organisateur";
    const image =
      typeof author.imageUrl === "string"
        ? resolveApiAssetUrlNullable(author.imageUrl.trim())
        : null;
    const initials = initialsFromName(displayName) || "OR";
    return (
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: "0.55rem",
          minWidth: 0,
          flexWrap: "wrap",
        }}
        data-testid="exchanges-author-official"
      >
        {image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={image}
            alt=""
            style={{
              width: 32,
              height: 32,
              borderRadius: "50%",
              objectFit: "cover",
              background: "#e2e8f0",
              flexShrink: 0,
            }}
          />
        ) : (
          <AvatarCircle initials={initials} accent={accent} />
        )}
        <div style={{ minWidth: 0, maxWidth: "100%" }}>
          <p
            style={{
              margin: 0,
              fontSize: "0.92rem",
              fontWeight: 720,
              color: "#0f172a",
              lineHeight: 1.25,
              overflowWrap: "anywhere",
            }}
          >
            {displayName}
          </p>
          <span
            style={{
              display: "inline-block",
              marginTop: "0.15rem",
              fontSize: "0.68rem",
              fontWeight: 800,
              letterSpacing: "0.06em",
              textTransform: "uppercase",
              color: accent,
            }}
          >
            Organisateur
          </span>
        </div>
      </div>
    );
  }

  const name =
    typeof author.publicDisplayName === "string" &&
    author.publicDisplayName.trim()
      ? author.publicDisplayName.trim()
      : "Participant";
  const initials =
    typeof author.publicAvatarInitials === "string" &&
    author.publicAvatarInitials.trim()
      ? author.publicAvatarInitials.trim()
      : initialsFromName(name) || "?";

  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: "0.55rem",
        minWidth: 0,
      }}
      data-testid="exchanges-author-participant"
    >
      <AvatarCircle initials={initials} accent={accent} />
      <p
        style={{
          margin: 0,
          fontSize: "0.92rem",
          fontWeight: 700,
          color: "#0f172a",
          lineHeight: 1.25,
          overflowWrap: "anywhere",
        }}
      >
        {name}
      </p>
    </div>
  );
}

function AvatarCircle({ initials, accent }) {
  return (
    <span
      aria-hidden
      style={{
        width: 32,
        height: 32,
        borderRadius: "50%",
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        flexShrink: 0,
        background: `color-mix(in srgb, ${accent} 18%, #f1f5f9)`,
        color: accent,
        fontSize: "0.72rem",
        fontWeight: 800,
        letterSpacing: "0.02em",
      }}
    >
      {String(initials || "?").slice(0, 2)}
    </span>
  );
}

/** @param {string} name */
function initialsFromName(name) {
  const parts = String(name || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0].charAt(0)}${parts[parts.length - 1].charAt(0)}`.toUpperCase();
  }
  if (parts[0]?.length >= 2) return parts[0].slice(0, 2).toUpperCase();
  return parts[0]?.charAt(0).toUpperCase() || "";
}
