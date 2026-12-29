"use client";

import Link from "next/link";

/**
 * Header partagé des vues expérience participant (/join, /p, /poll, demo).
 * Contenu centré dans une largeur maîtrisée ; logo 56–64 px.
 * @param {{
 *   backHref: string;
 *   backLabel: string;
 *   title: string;
 *   subtitle?: string | null;
 *   logoUrl?: string | null;
 *   palette: { headerBorder: string; headerBg: string; link: string; fg: string; muted: string };
 *   isDark: boolean;
 *   badgeText?: string | null;
 *   badgeColor?: string | null;
 *   sticky?: boolean;
 *   banner?: import("react").ReactNode;
 *   children?: import("react").ReactNode;
 * }} props
 */
export function ExperienceHeader({
  backHref,
  backLabel,
  title,
  subtitle = null,
  logoUrl = null,
  palette,
  isDark,
  badgeText = null,
  badgeColor = null,
  sticky = true,
  banner = null,
  children = null,
}) {
  return (
    <header
      data-testid="experience-header"
      style={{
        flexShrink: 0,
        padding: banner
          ? "0 clamp(0.85rem, 3.5vw, 1.35rem) clamp(0.55rem, 2.2vw, 0.85rem)"
          : "clamp(0.55rem, 2.2vw, 0.85rem) clamp(0.85rem, 3.5vw, 1.35rem)",
        borderBottom: `1px solid ${palette.headerBorder}`,
        background: palette.headerBg,
        backdropFilter: "blur(8px)",
        position: sticky ? "sticky" : "static",
        top: sticky ? 0 : undefined,
        zIndex: sticky ? 20 : undefined,
      }}
    >
      {banner ? (
        <div
          style={{
            margin:
              "0 calc(-1 * clamp(0.85rem, 3.5vw, 1.35rem)) clamp(0.55rem, 2.2vw, 0.85rem)",
          }}
        >
          {banner}
        </div>
      ) : null}
      <div
        className="experience-header-inner"
        style={{
          width: "100%",
          maxWidth: "min(48rem, 100%)",
          margin: "0 auto",
          boxSizing: "border-box",
        }}
      >
        <p style={{ margin: 0, fontSize: "0.84rem" }}>
          <Link
            href={backHref}
            style={{
              color: palette.link,
              fontWeight: 600,
              textDecoration: "none",
            }}
          >
            {backLabel}
          </Link>
        </p>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "0.7rem",
            marginTop: "0.35rem",
            flexWrap: "wrap",
          }}
        >
          {logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={logoUrl}
              alt=""
              data-testid="experience-header-logo"
              style={{
                width: "clamp(3.5rem, 12vw, 4rem)",
                height: "clamp(3.5rem, 12vw, 4rem)",
                objectFit: "contain",
                borderRadius: "12px",
                flexShrink: 0,
                background: isDark
                  ? "rgba(255,255,255,0.06)"
                  : "rgba(0,0,0,0.04)",
              }}
            />
          ) : null}
          <h1
            style={{
              margin: 0,
              fontSize: "clamp(1.05rem, 3.2vw, 1.35rem)",
              fontWeight: 800,
              color: palette.fg,
              letterSpacing: "-0.02em",
              lineHeight: 1.3,
              flex: "1 1 12rem",
              minWidth: 0,
            }}
          >
            {title}
          </h1>
        </div>
        {subtitle ? (
          <p
            data-testid="experience-header-subtitle"
            style={{
              margin: "0.35rem 0 0 0",
              fontSize: "0.82rem",
              color: palette.muted,
              lineHeight: 1.45,
              maxWidth: "40rem",
              whiteSpace: "pre-wrap",
            }}
          >
            {subtitle}
          </p>
        ) : null}
        {badgeText ? (
          <p
            style={{
              margin: "0.35rem 0 0 0",
              fontSize: "0.72rem",
              fontWeight: 800,
              letterSpacing: "0.12em",
              textTransform: "uppercase",
              color: badgeColor || palette.link,
            }}
          >
            {badgeText}
          </p>
        ) : null}
        {children}
      </div>
    </header>
  );
}
