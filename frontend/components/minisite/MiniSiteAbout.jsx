"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { adminFetch, apiBaseBrowser } from "@/lib/config";
import { resolveApiAssetUrlNullable } from "@/lib/assetUrl";
import { marketingContentMaxWidth } from "@/lib/marketingLayout";
import {
  formatFrenchDisplayText,
  resolveMiniSiteAccent,
} from "@/lib/miniSiteUi";

const SOCIAL_LABELS = Object.freeze({
  facebook: "Facebook",
  instagram: "Instagram",
  linkedin: "LinkedIn",
  x: "X",
  youtube: "YouTube",
  tiktok: "TikTok",
  other: "Lien",
});

/** @param {{ size?: number }} props */
function IconGlobe({ size = 18 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="1.75" />
      <path
        d="M3.5 12h17M12 3.5c2.5 2.8 3.8 5.8 3.8 8.5S14.5 17.7 12 20.5C9.5 17.7 8.2 14.7 8.2 12S9.5 6.3 12 3.5Z"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** @param {{ size?: number }} props */
function IconMail({ size = 18 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect
        x="3.5"
        y="5.5"
        width="17"
        height="13"
        rx="2"
        stroke="currentColor"
        strokeWidth="1.75"
      />
      <path
        d="M4.5 7.5 12 13l7.5-5.5"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** @param {{ size?: number }} props */
function IconPhone({ size = 18 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M8.2 4.8c.4-.4 1.1-.5 1.6-.2l2 1.2c.5.3.7.9.5 1.4l-.7 1.8c-.1.4 0 .8.3 1.1l2.8 2.8c.3.3.7.4 1.1.3l1.8-.7c.5-.2 1.1 0 1.4.5l1.2 2c.3.5.2 1.2-.2 1.6l-1.1 1.1c-.5.5-1.2.7-1.9.6-2-.3-5.1-1.7-7.8-4.4S4.9 9.7 4.6 7.7c-.1-.7.1-1.4.6-1.9L8.2 4.8Z"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** @param {{ network: string; size?: number }} props */
function IconSocial({ network, size = 18 }) {
  const common = {
    width: size,
    height: size,
    viewBox: "0 0 24 24",
    fill: "currentColor",
    "aria-hidden": true,
  };
  switch (network) {
    case "facebook":
      return (
        <svg {...common}>
          <path d="M14.5 8.5V7.2c0-.7.5-1.2 1.2-1.2H17V3.5h-2.1C12.6 3.5 11 5 11 7.2v1.3H9V11h2v9.5h3.5V11H17l.5-2.5h-3Z" />
        </svg>
      );
    case "instagram":
      return (
        <svg {...common} fill="none" stroke="currentColor" strokeWidth="1.75">
          <rect x="4" y="4" width="16" height="16" rx="4.5" />
          <circle cx="12" cy="12" r="3.6" />
          <circle cx="17.2" cy="6.8" r="1" fill="currentColor" stroke="none" />
        </svg>
      );
    case "linkedin":
      return (
        <svg {...common}>
          <path d="M6.4 9.2H3.7V20h2.7V9.2ZM5.05 4A1.55 1.55 0 1 0 5.06 7.1 1.55 1.55 0 0 0 5.05 4ZM20.3 20h-2.7v-5.5c0-1.55-.55-2.4-1.75-2.4-1.05 0-1.65.7-1.9 1.35-.1.25-.1.6-.1.95V20H11.1s.05-9.6 0-10.8h2.7v1.75c.45-.7 1.25-1.95 3.2-1.95 2.25 0 3.3 1.45 3.3 4.35V20Z" />
        </svg>
      );
    case "x":
      return (
        <svg {...common}>
          <path d="M17.6 3.5h2.6l-5.7 6.5 6.7 10.5h-5.3l-4.1-6.3-4.8 6.3H4.4l6.1-7L3.9 3.5h5.4l3.7 5.7 4.6-5.7Zm-.9 15.3h1.4L7.4 5.1H5.9l10.8 13.7Z" />
        </svg>
      );
    case "youtube":
      return (
        <svg {...common}>
          <path d="M21.5 8.1a2.7 2.7 0 0 0-1.9-1.9C17.8 5.8 12 5.8 12 5.8s-5.8 0-7.6.4A2.7 2.7 0 0 0 2.5 8.1 28.4 28.4 0 0 0 2.1 12a28.4 28.4 0 0 0 .4 3.9 2.7 2.7 0 0 0 1.9 1.9c1.8.4 7.6.4 7.6.4s5.8 0 7.6-.4a2.7 2.7 0 0 0 1.9-1.9 28.4 28.4 0 0 0 .4-3.9 28.4 28.4 0 0 0-.4-3.9ZM10.2 15.1V8.9L15.5 12l-5.3 3.1Z" />
        </svg>
      );
    case "tiktok":
      return (
        <svg {...common}>
          <path d="M16.4 4.2c.6 1.6 1.8 2.8 3.4 3.3v2.5c-1.3-.05-2.5-.4-3.6-1.05v5.4c0 3.2-2.6 5.7-5.8 5.7S4.6 17.55 4.6 14.4s2.6-5.7 5.8-5.7c.3 0 .6 0 .9.1v2.7c-.3-.1-.6-.15-.9-.15-1.7 0-3.1 1.4-3.1 3.05s1.4 3.05 3.1 3.05 3.1-1.35 3.1-3.05V4.2h2.9Z" />
        </svg>
      );
    default:
      return <IconGlobe size={size} />;
  }
}

/**
 * Page À propos publique (Lot 5) — finition présentation.
 * @param {{
 *   slug: string;
 *   landingPayload?: Record<string, unknown> | null;
 * }} props
 */
export function MiniSiteAbout({ slug, landingPayload }) {
  const accent = resolveMiniSiteAccent(
    typeof landingPayload?.primaryColor === "string"
      ? landingPayload.primaryColor
      : null,
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(/** @type {string | null} */ (null));
  const [data, setData] = useState(
    /** @type {null | {
     *   organizer?: Record<string, unknown>;
     *   partners?: any[];
     * }} */ (null),
  );

  const load = useCallback(async () => {
    try {
      const res = await adminFetch(
        `${apiBaseBrowser()}/events/slug/${encodeURIComponent(slug)}/landing/about`,
        { cache: "no-store" },
      );
      const body = await res.json().catch(() => ({}));
      if (res.status === 401 && body?.code === "INVITE_REQUIRED") {
        window.location.replace(
          body.invitePath || `/invite/${encodeURIComponent(slug)}`,
        );
        return;
      }
      if (res.status === 404 && body?.code === "MINISITE_ABOUT_DISABLED") {
        window.location.replace(`/e/${encodeURIComponent(slug)}`);
        return;
      }
      if (!res.ok) {
        setError(
          typeof body?.error === "string" ? body.error : `Erreur ${res.status}`,
        );
        setData(null);
        return;
      }
      setData(body);
      setError(null);
    } catch {
      setError("Impossible de charger la page À propos.");
      setData(null);
    } finally {
      setLoading(false);
    }
  }, [slug]);

  useEffect(() => {
    void load();
  }, [load]);

  const organizer =
    data?.organizer && typeof data.organizer === "object"
      ? /** @type {Record<string, unknown>} */ (data.organizer)
      : {};

  const name =
    typeof organizer.name === "string" && organizer.name.trim()
      ? organizer.name.trim()
      : null;
  const bio =
    typeof organizer.bio === "string" && organizer.bio.trim()
      ? organizer.bio.trim()
      : null;
  const website =
    typeof organizer.website === "string" && organizer.website.trim()
      ? organizer.website.trim()
      : null;
  const email =
    typeof organizer.email === "string" && organizer.email.trim()
      ? organizer.email.trim()
      : null;
  const phone =
    typeof organizer.phone === "string" && organizer.phone.trim()
      ? organizer.phone.trim()
      : null;
  const logo =
    resolveApiAssetUrlNullable(
      typeof organizer.logoUrl === "string" ? organizer.logoUrl : null,
    ) ||
    resolveApiAssetUrlNullable(
      typeof landingPayload?.logoUrl === "string"
        ? landingPayload.logoUrl
        : null,
    );

  const socialLinks = useMemo(() => {
    const rows = Array.isArray(organizer.socialLinks)
      ? organizer.socialLinks
      : [];
    return rows
      .map((row) => {
        if (!row || typeof row !== "object") return null;
        const network =
          typeof row.network === "string" ? row.network.trim() : "";
        const url = typeof row.url === "string" ? row.url.trim() : "";
        if (!network || !url) return null;
        return {
          network,
          url,
          label: SOCIAL_LABELS[network] || SOCIAL_LABELS.other,
        };
      })
      .filter(Boolean);
  }, [organizer.socialLinks]);

  const partners = useMemo(() => {
    const rows = Array.isArray(data?.partners) ? data.partners : [];
    return rows
      .map((p) => {
        const pname =
          typeof p?.name === "string" && p.name.trim() ? p.name.trim() : "";
        if (!pname) return null;
        const logoUrl = resolveApiAssetUrlNullable(
          typeof p?.logoUrl === "string" ? p.logoUrl : null,
        );
        const linkUrl =
          typeof p?.linkUrl === "string" && p.linkUrl.trim()
            ? p.linkUrl.trim()
            : null;
        return { id: String(p?.id || pname), name: pname, logoUrl, linkUrl };
      })
      .filter(Boolean);
  }, [data?.partners]);

  const partnerCols = Math.min(Math.max(partners.length, 1), 5);
  const hasContactChannels = Boolean(website || email || phone);
  const hasContact = Boolean(hasContactChannels || socialLinks.length);
  const hasPresentation = Boolean(name || bio || logo);
  const isEmpty = !hasPresentation && !hasContact && partners.length === 0;

  if (loading) {
    return (
      <div
        style={{
          maxWidth: marketingContentMaxWidth(),
          margin: "0 auto",
          padding: "2.5rem 1.15rem",
          color: "#64748b",
          fontSize: "0.95rem",
        }}
      >
        Chargement…
      </div>
    );
  }

  if (error) {
    return (
      <div
        style={{
          maxWidth: marketingContentMaxWidth(),
          margin: "0 auto",
          padding: "2.5rem 1.15rem",
        }}
      >
        <p style={{ color: "#b91c1c" }}>{error}</p>
        <p>
          <Link href={`/e/${encodeURIComponent(slug)}`}>Retour à l’accueil</Link>
        </p>
      </div>
    );
  }

  return (
    <div className="ms-about">
      <style>{`
        .ms-about {
          max-width: ${marketingContentMaxWidth()};
          margin: 0 auto;
          padding: 1.5rem 1.15rem 2.75rem;
          display: grid;
          gap: 1.35rem;
        }
        .ms-about-section {
          background: rgba(255, 255, 255, 0.9);
          border: 1px solid rgba(15, 23, 42, 0.07);
          border-radius: 18px;
          padding: 1.25rem 1.15rem 1.35rem;
          box-shadow: 0 10px 28px rgba(15, 23, 42, 0.035);
        }
        .ms-about-section-title {
          margin: 0 0 0.95rem;
          font-size: 0.74rem;
          font-weight: 800;
          letter-spacing: 0.08em;
          text-transform: uppercase;
          color: ${accent};
        }
        .ms-about-identity {
          display: flex;
          align-items: center;
          gap: 0.85rem;
          margin-bottom: ${bio ? "1rem" : "0"};
        }
        .ms-about-logo {
          width: 3.6rem;
          height: 3.6rem;
          border-radius: 12px;
          object-fit: contain;
          background: #fff;
          border: 1px solid rgba(15, 23, 42, 0.08);
          flex: 0 0 auto;
        }
        .ms-about-title {
          margin: 0;
          font-size: clamp(1.28rem, 4.2vw, 1.7rem);
          font-weight: 780;
          letter-spacing: -0.025em;
          color: #0f172a;
          line-height: 1.2;
          min-width: 0;
        }
        .ms-about-bio {
          margin: 0;
          white-space: pre-wrap;
          line-height: 1.7;
          color: #334155;
          font-size: 0.98rem;
          width: 100%;
        }
        .ms-about-contact-actions {
          display: flex;
          flex-wrap: wrap;
          gap: 0.55rem;
          margin: 0;
          padding: 0;
          list-style: none;
        }
        .ms-about-btn {
          display: inline-flex;
          align-items: center;
          gap: 0.45rem;
          min-height: 2.45rem;
          padding: 0.45rem 0.9rem;
          border-radius: 999px;
          border: 1px solid color-mix(in srgb, ${accent} 38%, #cbd5e1);
          background: color-mix(in srgb, ${accent} 10%, #ffffff);
          color: color-mix(in srgb, ${accent} 72%, #0f172a);
          font-size: 0.88rem;
          font-weight: 700;
          text-decoration: none;
          line-height: 1.2;
        }
        .ms-about-btn:hover {
          background: color-mix(in srgb, ${accent} 18%, #ffffff);
          border-color: color-mix(in srgb, ${accent} 55%, #94a3b8);
        }
        .ms-about-btn svg { flex: 0 0 auto; }
        .ms-about-social {
          display: flex;
          flex-wrap: wrap;
          gap: 0.5rem;
          margin-top: ${hasContactChannels ? "0.85rem" : "0"};
        }
        .ms-about-social-btn {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          width: 2.55rem;
          height: 2.55rem;
          border-radius: 999px;
          border: 1px solid rgba(15, 23, 42, 0.1);
          background: #fff;
          color: #334155;
          text-decoration: none;
        }
        .ms-about-social-btn:hover {
          border-color: color-mix(in srgb, ${accent} 50%, #cbd5e1);
          color: ${accent};
        }
        .ms-about-partners {
          --ms-about-partner-cols: 2;
          display: grid;
          grid-template-columns: repeat(var(--ms-about-partner-cols), minmax(0, 1fr));
          gap: 0.75rem;
          margin: 0;
          padding: 0;
          list-style: none;
        }
        .ms-about-partner {
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          gap: 0.65rem;
          min-height: 8.25rem;
          padding: 1rem 0.75rem;
          border-radius: 14px;
          background: #fff;
          border: 1px solid rgba(15, 23, 42, 0.08);
          text-decoration: none;
          color: inherit;
          text-align: center;
          box-sizing: border-box;
        }
        .ms-about-partner:hover {
          border-color: color-mix(in srgb, ${accent} 45%, #e2e8f0);
        }
        .ms-about-partner-logo-wrap {
          display: flex;
          align-items: center;
          justify-content: center;
          width: 100%;
          height: 3.5rem;
        }
        .ms-about-partner-logo {
          max-width: 100%;
          max-height: 100%;
          width: auto;
          height: auto;
          object-fit: contain;
        }
        .ms-about-partner-fallback {
          display: flex;
          align-items: center;
          justify-content: center;
          width: 3rem;
          height: 3rem;
          border-radius: 999px;
          background: color-mix(in srgb, ${accent} 12%, #f8fafc);
          color: color-mix(in srgb, ${accent} 70%, #334155);
          font-size: 1rem;
          font-weight: 800;
          letter-spacing: -0.02em;
        }
        .ms-about-partner-name {
          font-size: 0.86rem;
          font-weight: 700;
          color: #0f172a;
          line-height: 1.3;
        }
        .ms-about-empty {
          color: #64748b;
          font-size: 0.95rem;
          line-height: 1.55;
          margin: 0;
        }
        @media (min-width: 720px) {
          .ms-about {
            padding: 1.85rem 1.35rem 3rem;
            gap: 1.5rem;
          }
          .ms-about-section {
            padding: 1.45rem 1.45rem 1.55rem;
          }
          .ms-about-logo {
            width: 4.75rem;
            height: 4.75rem;
            border-radius: 14px;
          }
          .ms-about-identity {
            gap: 1.1rem;
            margin-bottom: ${bio ? "1.15rem" : "0"};
          }
          .ms-about-bio {
            font-size: 1.02rem;
            max-width: none;
          }
          .ms-about-partners {
            --ms-about-partner-cols: ${partnerCols};
            gap: 1rem;
          }
          .ms-about-partner {
            min-height: 10rem;
            padding: 1.25rem 1rem;
            gap: 0.85rem;
          }
          .ms-about-partner-logo-wrap {
            height: 5rem;
          }
          .ms-about-partner-name {
            font-size: 0.95rem;
          }
          .ms-about-partner-fallback {
            width: 3.6rem;
            height: 3.6rem;
            font-size: 1.15rem;
          }
        }
      `}</style>

      {isEmpty ? (
        <p className="ms-about-empty">
          Les informations de présentation seront bientôt disponibles.
        </p>
      ) : null}

      {hasPresentation ? (
        <section className="ms-about-section" aria-label="Présentation de l’organisateur">
          <h2 className="ms-about-section-title">Présentation</h2>
          <div className="ms-about-identity">
            {logo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                className="ms-about-logo"
                src={logo}
                alt={name ? `Logo ${name}` : "Logo"}
              />
            ) : null}
            <h1 className="ms-about-title">
              {name ? formatFrenchDisplayText(name) : "Organisateur"}
            </h1>
          </div>
          {bio ? (
            <p className="ms-about-bio">{formatFrenchDisplayText(bio)}</p>
          ) : null}
        </section>
      ) : null}

      {hasContact ? (
        <section className="ms-about-section" aria-label="Contacter l’organisateur">
          <h2 className="ms-about-section-title">Contacter l’organisateur</h2>
          {hasContactChannels ? (
            <ul className="ms-about-contact-actions">
              {website ? (
                <li>
                  <a
                    className="ms-about-btn"
                    href={website}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <IconGlobe />
                    Site internet
                  </a>
                </li>
              ) : null}
              {email ? (
                <li>
                  <a className="ms-about-btn" href={`mailto:${email}`}>
                    <IconMail />
                    E-mail
                  </a>
                </li>
              ) : null}
              {phone ? (
                <li>
                  <a
                    className="ms-about-btn"
                    href={`tel:${phone.replace(/\s+/g, "")}`}
                  >
                    <IconPhone />
                    Téléphone
                  </a>
                </li>
              ) : null}
            </ul>
          ) : null}
          {socialLinks.length > 0 ? (
            <div className="ms-about-social">
              {socialLinks.map((s) => (
                <a
                  key={`${s.network}-${s.url}`}
                  className="ms-about-social-btn"
                  href={s.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={s.label}
                  title={s.label}
                >
                  <IconSocial network={s.network} />
                </a>
              ))}
            </div>
          ) : null}
        </section>
      ) : null}

      {partners.length > 0 ? (
        <section className="ms-about-section" aria-label="Partenaires">
          <h2 className="ms-about-section-title">Partenaires</h2>
          <ul className="ms-about-partners">
            {partners.map((p) => {
              const initial = (p.name.trim().charAt(0) || "?").toUpperCase();
              const inner = (
                <>
                  <div className="ms-about-partner-logo-wrap">
                    {p.logoUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        className="ms-about-partner-logo"
                        src={p.logoUrl}
                        alt=""
                      />
                    ) : (
                      <span className="ms-about-partner-fallback" aria-hidden="true">
                        {initial}
                      </span>
                    )}
                  </div>
                  <span className="ms-about-partner-name">
                    {formatFrenchDisplayText(p.name)}
                  </span>
                </>
              );
              return (
                <li key={p.id}>
                  {p.linkUrl ? (
                    <a
                      className="ms-about-partner"
                      href={p.linkUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      {inner}
                    </a>
                  ) : (
                    <div className="ms-about-partner">{inner}</div>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
