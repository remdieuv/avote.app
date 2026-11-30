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

/**
 * Page À propos publique (Lot 5).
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

  const hasContact = Boolean(website || email || phone || socialLinks.length);
  const hasOrganizerBlock = Boolean(name || bio || logo || hasContact);
  const isEmpty = !hasOrganizerBlock && partners.length === 0;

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
          padding: 1.75rem 1.15rem 2.75rem;
        }
        .ms-about-hero {
          display: flex;
          flex-wrap: wrap;
          gap: 1.25rem 1.5rem;
          align-items: flex-start;
          margin-bottom: 1.75rem;
        }
        .ms-about-logo {
          width: 4.5rem;
          height: 4.5rem;
          border-radius: 14px;
          object-fit: contain;
          background: #fff;
          border: 1px solid rgba(15, 23, 42, 0.08);
          flex: 0 0 auto;
        }
        .ms-about-title {
          margin: 0 0 0.35rem;
          font-size: clamp(1.35rem, 3.2vw, 1.75rem);
          font-weight: 780;
          letter-spacing: -0.02em;
          color: #0f172a;
        }
        .ms-about-eyebrow {
          margin: 0 0 0.35rem;
          font-size: 0.72rem;
          font-weight: 800;
          letter-spacing: 0.08em;
          text-transform: uppercase;
          color: ${accent};
        }
        .ms-about-bio {
          margin: 0;
          white-space: pre-wrap;
          line-height: 1.65;
          color: #334155;
          font-size: 0.98rem;
          max-width: 42rem;
        }
        .ms-about-contact {
          display: flex;
          flex-wrap: wrap;
          gap: 0.55rem 1rem;
          margin-top: 1rem;
          padding: 0;
          list-style: none;
        }
        .ms-about-contact a,
        .ms-about-contact span {
          font-size: 0.9rem;
          font-weight: 650;
          color: #0f172a;
          text-decoration: none;
        }
        .ms-about-contact a:hover { color: ${accent}; }
        .ms-about-social {
          display: flex;
          flex-wrap: wrap;
          gap: 0.45rem;
          margin-top: 0.85rem;
        }
        .ms-about-social a {
          display: inline-flex;
          align-items: center;
          padding: 0.35rem 0.7rem;
          border-radius: 999px;
          border: 1px solid rgba(15, 23, 42, 0.1);
          background: rgba(255,255,255,0.85);
          color: #334155;
          font-size: 0.82rem;
          font-weight: 700;
          text-decoration: none;
        }
        .ms-about-social a:hover {
          border-color: ${accent};
          color: ${accent};
        }
        .ms-about-section-title {
          margin: 0 0 0.85rem;
          font-size: 0.78rem;
          font-weight: 800;
          letter-spacing: 0.08em;
          text-transform: uppercase;
          color: #64748b;
        }
        .ms-about-partners {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 0.85rem;
          margin: 0;
          padding: 0;
          list-style: none;
        }
        @media (min-width: 640px) {
          .ms-about-partners {
            grid-template-columns: repeat(3, minmax(0, 1fr));
          }
        }
        @media (min-width: 900px) {
          .ms-about-partners {
            grid-template-columns: repeat(5, minmax(0, 1fr));
          }
        }
        .ms-about-partner {
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          gap: 0.55rem;
          min-height: 7.5rem;
          padding: 0.9rem 0.7rem;
          border-radius: 14px;
          background: rgba(255,255,255,0.88);
          border: 1px solid rgba(15, 23, 42, 0.08);
          text-decoration: none;
          color: inherit;
          text-align: center;
        }
        .ms-about-partner:hover {
          border-color: color-mix(in srgb, ${accent} 45%, #e2e8f0);
        }
        .ms-about-partner-logo {
          width: 100%;
          height: 3.25rem;
          object-fit: contain;
        }
        .ms-about-partner-name {
          font-size: 0.84rem;
          font-weight: 700;
          color: #0f172a;
          line-height: 1.3;
        }
        .ms-about-empty {
          color: #64748b;
          font-size: 0.95rem;
          line-height: 1.55;
        }
      `}</style>

      {isEmpty ? (
        <p className="ms-about-empty">
          Les informations de présentation seront bientôt disponibles.
        </p>
      ) : null}

      {hasOrganizerBlock ? (
        <section aria-label="Organisateur">
          <p className="ms-about-eyebrow">À propos</p>
          <div className="ms-about-hero">
            {logo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                className="ms-about-logo"
                src={logo}
                alt={name ? `Logo ${name}` : "Logo"}
              />
            ) : null}
            <div style={{ flex: "1 1 14rem", minWidth: 0 }}>
              {name ? (
                <h1 className="ms-about-title">
                  {formatFrenchDisplayText(name)}
                </h1>
              ) : (
                <h1 className="ms-about-title">Organisateur</h1>
              )}
              {bio ? (
                <p className="ms-about-bio">
                  {formatFrenchDisplayText(bio)}
                </p>
              ) : null}
              {hasContact ? (
                <ul className="ms-about-contact">
                  {website ? (
                    <li>
                      <a href={website} target="_blank" rel="noopener noreferrer">
                        Site internet
                      </a>
                    </li>
                  ) : null}
                  {email ? (
                    <li>
                      <a href={`mailto:${email}`}>{email}</a>
                    </li>
                  ) : null}
                  {phone ? (
                    <li>
                      <a href={`tel:${phone.replace(/\s+/g, "")}`}>{phone}</a>
                    </li>
                  ) : null}
                </ul>
              ) : null}
              {socialLinks.length > 0 ? (
                <div className="ms-about-social">
                  {socialLinks.map((s) => (
                    <a
                      key={`${s.network}-${s.url}`}
                      href={s.url}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      {s.label}
                    </a>
                  ))}
                </div>
              ) : null}
            </div>
          </div>
        </section>
      ) : null}

      {partners.length > 0 ? (
        <section aria-label="Partenaires">
          <h2 className="ms-about-section-title">Partenaires</h2>
          <ul className="ms-about-partners">
            {partners.map((p) => {
              const inner = (
                <>
                  {p.logoUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      className="ms-about-partner-logo"
                      src={p.logoUrl}
                      alt=""
                    />
                  ) : null}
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
