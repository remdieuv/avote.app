"use client";

import Link from "next/link";
import {
  DISCOVER_ACCENT,
  discoverCategoryLabel,
  formatDiscoverStartsAt,
  normalizeDiscoverCategory,
  resolveDiscoverLandingHref,
  resolveDiscoverPrimaryCta,
  resolveDiscoverSecondaryCta,
  resolveDiscoverThemeFallback,
  truncateDiscoverDescription,
} from "@/lib/discoverUi";

/**
 * @param {{
 *   event: Record<string, any>;
 *   isFavorite?: boolean;
 *   favoriteBusy?: boolean;
 *   onToggleFavorite?: (event: Record<string, any>) => void;
 *   onNavigateToMiniSite?: () => void;
 *   compact?: boolean;
 * }} props
 */
export function DiscoverEventCard({
  event,
  isFavorite = false,
  favoriteBusy = false,
  onToggleFavorite,
  onNavigateToMiniSite,
  compact = false,
}) {
  const cat = normalizeDiscoverCategory(event?.discoverCategory);
  const statusLabel = discoverCategoryLabel(cat);
  const when = formatDiscoverStartsAt(event?.startsAt);
  const themeLabel = event?.primaryTheme?.label || null;
  const city =
    typeof event?.city === "string" && event.city.trim() ? event.city.trim() : null;
  const formatLabel =
    typeof event?.format === "string" && event.format.trim()
      ? event.format.trim()
      : null;
  const description = truncateDiscoverDescription(event?.description);
  const organizer =
    event?.organizer && event.organizer.displayName ? event.organizer : null;
  const cover =
    typeof event?.landingCoverUrl === "string" && event.landingCoverUrl.trim()
      ? event.landingCoverUrl.trim()
      : null;
  const fallback = resolveDiscoverThemeFallback(event?.primaryTheme);
  const primary = resolveDiscoverPrimaryCta(event);
  const secondary = resolveDiscoverSecondaryCta(event, primary);
  const landingHref = resolveDiscoverLandingHref(event);
  const profileHref =
    organizer && typeof organizer.profilePath === "string"
      ? organizer.profilePath
      : organizer?.slug
        ? `/organizers/${organizer.slug}`
        : null;
  const orgLogo =
    organizer &&
    typeof organizer.imageUrl === "string" &&
    organizer.imageUrl.trim()
      ? organizer.imageUrl.trim()
      : null;
  const favorited = Boolean(isFavorite || event?.isFavorite || event?.favorited);
  const persistReturnBeforeMiniSite = () => {
    if (typeof onNavigateToMiniSite === "function") onNavigateToMiniSite();
  };

  const badgeBg =
    cat === "live" ? "#dc2626" : cat === "upcoming" ? "#0f172a" : "#94a3b8";

  const titleNode = (
    <h2
      style={{
        margin: 0,
        fontSize: compact ? "1rem" : "1.05rem",
        fontWeight: 800,
        color: "#0f172a",
        lineHeight: 1.3,
        display: "-webkit-box",
        WebkitLineClamp: 2,
        WebkitBoxOrient: "vertical",
        overflow: "hidden",
      }}
    >
      {event?.title || "Événement"}
    </h2>
  );

  const coverInner = cover ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={cover}
      alt=""
      style={{
        width: "100%",
        height: "100%",
        objectFit: "cover",
        display: "block",
      }}
    />
  ) : (
    <div
      aria-hidden
      style={{
        width: "100%",
        height: "100%",
        background: fallback.gradient,
        display: "flex",
        alignItems: "flex-end",
        padding: "0.85rem 1rem",
        boxSizing: "border-box",
      }}
    >
      <span
        style={{
          color: "rgba(255,255,255,0.92)",
          fontWeight: 800,
          fontSize: "0.85rem",
          letterSpacing: "0.02em",
        }}
      >
        {fallback.label}
      </span>
    </div>
  );

  return (
    <article
      className="av-discover-card"
      style={{
        display: "flex",
        flexDirection: "column",
        border: cat === "live" ? `1px solid color-mix(in srgb, ${DISCOVER_ACCENT} 35%, #e2e8f0)` : "1px solid #e2e8f0",
        borderRadius: 14,
        background: "#fff",
        overflow: "hidden",
        minWidth: 0,
        boxShadow: "0 1px 2px rgba(15, 23, 42, 0.04)",
      }}
    >
      <div style={{ position: "relative", aspectRatio: "16 / 9", background: "#e2e8f0" }}>
        {landingHref ? (
          <Link
            href={landingHref}
            aria-label={`Ouvrir le mini-site — ${event?.title || "événement"}`}
            onClick={persistReturnBeforeMiniSite}
            style={{ display: "block", width: "100%", height: "100%" }}
          >
            {coverInner}
          </Link>
        ) : (
          coverInner
        )}
        {statusLabel ? (
          <span
            style={{
              position: "absolute",
              top: "0.65rem",
              left: "0.65rem",
              padding: "0.28rem 0.55rem",
              borderRadius: 999,
              fontSize: "0.72rem",
              fontWeight: 800,
              letterSpacing: "0.02em",
              background: badgeBg,
              color: "#fff",
              display: "inline-flex",
              alignItems: "center",
              gap: "0.35rem",
              pointerEvents: "none",
            }}
          >
            {cat === "live" ? (
              <span
                aria-hidden
                style={{
                  width: 7,
                  height: 7,
                  borderRadius: 999,
                  background: "#fff",
                  boxShadow: "0 0 0 2px rgba(255,255,255,0.35)",
                }}
              />
            ) : null}
            {statusLabel}
          </span>
        ) : null}
        {typeof onToggleFavorite === "function" ? (
          <button
            type="button"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              if (!favoriteBusy) onToggleFavorite(event);
            }}
            disabled={favoriteBusy}
            aria-pressed={favorited}
            aria-label={favorited ? "Retirer des favoris" : "Ajouter aux favoris"}
            title={favorited ? "Retirer des favoris" : "Ajouter aux favoris"}
            style={{
              position: "absolute",
              top: "0.55rem",
              right: "0.55rem",
              width: 40,
              height: 40,
              borderRadius: 999,
              border: favorited ? "1px solid #fecaca" : "1px solid rgba(255,255,255,0.85)",
              background: favorited ? "#fff1f2" : "rgba(255, 255, 255, 0.92)",
              color: favorited ? "#e11d48" : "#64748b",
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              cursor: favoriteBusy ? "wait" : "pointer",
              boxShadow: "0 2px 10px rgba(15, 23, 42, 0.12)",
            }}
          >
            <HeartIcon filled={favorited} />
          </button>
        ) : null}
      </div>

      <div
        style={{
          padding: "0.85rem 0.95rem 1rem",
          display: "flex",
          flexDirection: "column",
          gap: "0.45rem",
          flex: 1,
          minWidth: 0,
        }}
      >
        {landingHref ? (
          <Link
            href={landingHref}
            onClick={persistReturnBeforeMiniSite}
            style={{ textDecoration: "none", color: "inherit" }}
          >
            {titleNode}
          </Link>
        ) : (
          titleNode
        )}

        <ul
          style={{
            listStyle: "none",
            margin: 0,
            padding: 0,
            display: "flex",
            flexDirection: "column",
            gap: "0.2rem",
            color: "#64748b",
            fontSize: "0.82rem",
            fontWeight: 600,
          }}
        >
          {when ? <li>{when}</li> : null}
          {city ? <li>{city}</li> : null}
          {formatLabel ? <li>{formatLabel}</li> : null}
        </ul>

        {themeLabel ? (
          <span
            style={{
              alignSelf: "flex-start",
              padding: "0.22rem 0.55rem",
              borderRadius: 999,
              background: "color-mix(in srgb, #7c3aed 12%, #fff)",
              color: DISCOVER_ACCENT,
              fontSize: "0.72rem",
              fontWeight: 800,
            }}
          >
            {themeLabel}
          </span>
        ) : null}

        {description ? (
          <p
            style={{
              margin: 0,
              color: "#64748b",
              fontSize: "0.84rem",
              lineHeight: 1.45,
              display: "-webkit-box",
              WebkitLineClamp: 2,
              WebkitBoxOrient: "vertical",
              overflow: "hidden",
            }}
          >
            {description}
          </p>
        ) : null}

        {organizer ? (
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "0.5rem",
              minWidth: 0,
              marginTop: "0.1rem",
            }}
          >
            {orgLogo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={orgLogo}
                alt=""
                width={28}
                height={28}
                style={{
                  width: 28,
                  height: 28,
                  borderRadius: 999,
                  objectFit: "cover",
                  flexShrink: 0,
                  background: "#f1f5f9",
                }}
              />
            ) : (
              <span
                aria-hidden
                style={{
                  width: 28,
                  height: 28,
                  borderRadius: 999,
                  flexShrink: 0,
                  background: "color-mix(in srgb, #7c3aed 14%, #fff)",
                  color: DISCOVER_ACCENT,
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: "0.72rem",
                  fontWeight: 800,
                }}
              >
                {String(organizer.displayName || "?").slice(0, 1).toUpperCase()}
              </span>
            )}
            <p
              style={{
                margin: 0,
                fontSize: "0.82rem",
                color: "#334155",
                fontWeight: 650,
                minWidth: 0,
                overflow: "hidden",
                textOverflow: "ellipsis",
                whiteSpace: "nowrap",
              }}
            >
              {profileHref ? (
                <Link
                  href={profileHref}
                  style={{ color: "#334155", fontWeight: 700, textDecoration: "none" }}
                >
                  {organizer.displayName}
                </Link>
              ) : (
                <span>{organizer.displayName}</span>
              )}
            </p>
          </div>
        ) : null}

        <div
          style={{
            marginTop: "auto",
            paddingTop: "0.65rem",
            borderTop: "1px solid #f1f5f9",
            display: "flex",
            flexDirection: "column",
            gap: "0.4rem",
          }}
        >
          {primary ? (
            <Link
              href={primary.href}
              onClick={
                landingHref && primary.href === landingHref
                  ? persistReturnBeforeMiniSite
                  : undefined
              }
              style={
                cat === "live" && primary.label === "Participer"
                  ? btnPrimary
                  : btnOutline
              }
            >
              {primary.label}
              {primary.label === "Découvrir" || primary.label === "Revoir" ? " →" : ""}
            </Link>
          ) : (
            <span style={btnDisabled}>
              {cat === "finished" ? "Mini-site indisponible" : "Bientôt disponible"}
            </span>
          )}
          {secondary ? (
            <Link
              href={secondary.href}
              onClick={
                landingHref && secondary.href === landingHref
                  ? persistReturnBeforeMiniSite
                  : undefined
              }
              style={btnGhostText}
            >
              {secondary.label}
            </Link>
          ) : null}
        </div>
      </div>
    </article>
  );
}

/** @param {{ filled?: boolean }} props */
function HeartIcon({ filled = false }) {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      aria-hidden
      focusable="false"
    >
      <path
        d="M12 21s-6.7-4.35-9.33-7.7C.7 10.9 1.1 7.4 3.7 5.7c2.1-1.4 4.7-.9 6.1 1.1L12 9.2l2.2-2.4c1.4-2 4-2.5 6.1-1.1 2.6 1.7 3 5.2 1.03 7.6C18.7 16.65 12 21 12 21z"
        fill={filled ? "currentColor" : "none"}
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
    </svg>
  );
}

const btnPrimary = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  width: "100%",
  padding: "0.55rem 0.75rem",
  borderRadius: 10,
  fontSize: "0.86rem",
  fontWeight: 800,
  textDecoration: "none",
  background: DISCOVER_ACCENT,
  color: "#fff",
  border: `1px solid ${DISCOVER_ACCENT}`,
  boxSizing: "border-box",
};

const btnOutline = {
  ...btnPrimary,
  background: "#fff",
  color: DISCOVER_ACCENT,
  border: `1px solid color-mix(in srgb, ${DISCOVER_ACCENT} 45%, #e2e8f0)`,
};

const btnGhostText = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  width: "100%",
  padding: "0.2rem 0.4rem",
  fontSize: "0.82rem",
  fontWeight: 750,
  textDecoration: "none",
  color: DISCOVER_ACCENT,
  background: "transparent",
  border: "none",
};

const btnDisabled = {
  ...btnPrimary,
  background: "#f8fafc",
  color: "#94a3b8",
  border: "1px solid #e2e8f0",
  cursor: "default",
};
