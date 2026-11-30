"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { adminFetch, apiBaseBrowser } from "@/lib/config";
import { resolveApiAssetUrlNullable } from "@/lib/assetUrl";
import { marketingContentMaxWidth } from "@/lib/marketingLayout";
import { resolveMiniSiteAccent } from "@/lib/miniSiteUi";
import {
  LandingPhotoLightbox,
  normalizeLightboxPhotos,
} from "@/components/event/LandingPhotoLightbox";

/**
 * Grille Galerie publique (Lot 4) — miniatures + légendes + lightbox.
 * @param {{
 *   slug: string;
 *   landingPayload?: Record<string, unknown> | null;
 * }} props
 */
export function MiniSiteGallery({ slug, landingPayload }) {
  const accent = resolveMiniSiteAccent(
    typeof landingPayload?.primaryColor === "string"
      ? landingPayload.primaryColor
      : null,
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(/** @type {string | null} */ (null));
  const [data, setData] = useState(
    /** @type {null | {
     *   photos?: any[];
     *   totalCount?: number;
     *   used?: number;
     *   limit?: number;
     * }} */ (null),
  );
  const [lightboxIndex, setLightboxIndex] = useState(
    /** @type {number | null} */ (null),
  );

  const load = useCallback(async () => {
    try {
      const res = await adminFetch(
        `${apiBaseBrowser()}/events/slug/${encodeURIComponent(slug)}/landing/gallery`,
        { cache: "no-store" },
      );
      const body = await res.json().catch(() => ({}));
      if (res.status === 401 && body?.code === "INVITE_REQUIRED") {
        window.location.replace(
          body.invitePath || `/invite/${encodeURIComponent(slug)}`,
        );
        return;
      }
      if (res.status === 404 && body?.code === "MINISITE_GALLERY_DISABLED") {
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
      setError("Impossible de charger la galerie.");
      setData(null);
    } finally {
      setLoading(false);
    }
  }, [slug]);

  useEffect(() => {
    void load();
  }, [load]);

  const photos = useMemo(() => {
    const rows = Array.isArray(data?.photos) ? data.photos : [];
    return rows
      .map((p) => {
        const thumb =
          resolveApiAssetUrlNullable(
            typeof p?.thumbUrl === "string" ? p.thumbUrl : null,
          ) ||
          resolveApiAssetUrlNullable(
            typeof p?.url === "string" ? p.url : null,
          );
        const full = resolveApiAssetUrlNullable(
          typeof p?.url === "string" ? p.url : null,
        );
        if (!thumb && !full) return null;
        return {
          id: String(p?.id || ""),
          url: full || thumb,
          thumbUrl: thumb || full,
          caption:
            typeof p?.caption === "string" && p.caption.trim()
              ? p.caption.trim()
              : null,
        };
      })
      .filter(Boolean);
  }, [data]);

  const lightboxPhotos = useMemo(
    () => normalizeLightboxPhotos(photos),
    [photos],
  );

  return (
    <div
      style={{
        maxWidth: marketingContentMaxWidth(),
        margin: "0 auto",
        padding: "1.25rem clamp(1.15rem, 4vw, 2rem) 2.5rem",
        boxSizing: "border-box",
        width: "100%",
      }}
    >
      <style>{`
        .ms-gallery-grid {
          list-style: none;
          margin: 0;
          padding: 0;
          display: grid;
          width: 100%;
          gap: 0.85rem 0.75rem;
          grid-template-columns: repeat(2, minmax(0, 1fr));
        }
        @media (min-width: 640px) {
          .ms-gallery-grid {
            grid-template-columns: repeat(3, minmax(0, 1fr));
            gap: 1rem 0.85rem;
          }
        }
        @media (min-width: 960px) {
          .ms-gallery-grid {
            grid-template-columns: repeat(4, minmax(0, 1fr));
          }
        }
        .ms-gallery-thumb {
          display: block;
          width: 100%;
          padding: 0;
          border: 1px solid rgba(15,23,42,0.08);
          border-radius: 14px;
          overflow: hidden;
          background: #f1f5f9;
          cursor: zoom-in;
          aspect-ratio: 1;
        }
        .ms-gallery-caption {
          margin: 0.45rem 0.1rem 0;
          font-size: 0.82rem;
          line-height: 1.35;
          color: #475569;
          display: -webkit-box;
          -webkit-line-clamp: 2;
          -webkit-box-orient: vertical;
          overflow: hidden;
        }
      `}</style>

      <header style={{ marginBottom: "1.15rem" }}>
        <h1
          style={{
            margin: 0,
            fontSize: "1.55rem",
            fontWeight: 780,
            letterSpacing: "-0.03em",
            color: "#0f172a",
          }}
        >
          Galerie
        </h1>
        <p
          style={{
            margin: "0.4rem 0 0",
            fontSize: "0.92rem",
            color: "#64748b",
            lineHeight: 1.45,
          }}
        >
          Photos de l’événement sélectionnées par l’organisateur.
        </p>
      </header>

      {loading ? (
        <p style={{ color: "#64748b", margin: 0 }}>Chargement…</p>
      ) : null}

      {error ? (
        <p style={{ color: "#b91c1c", margin: 0 }}>{error}</p>
      ) : null}

      {!loading && !error && photos.length === 0 ? (
        <p
          style={{
            margin: 0,
            fontSize: "0.95rem",
            color: "#94a3b8",
            lineHeight: 1.5,
          }}
        >
          Aucune photo pour le moment.
        </p>
      ) : null}

      {!loading && !error && photos.length > 0 ? (
        <ul className="ms-gallery-grid">
          {photos.map((ph, idx) => (
            <li key={ph.id || String(idx)}>
              <button
                type="button"
                className="ms-gallery-thumb"
                onClick={() => setLightboxIndex(idx)}
                aria-label={
                  ph.caption
                    ? `Agrandir : ${ph.caption}`
                    : `Agrandir la photo ${idx + 1}`
                }
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={ph.thumbUrl || ph.url}
                  alt={ph.caption || ""}
                  loading="lazy"
                  decoding="async"
                  style={{
                    width: "100%",
                    height: "100%",
                    objectFit: "cover",
                    display: "block",
                  }}
                />
              </button>
              {ph.caption ? (
                <p className="ms-gallery-caption">{ph.caption}</p>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}

      <LandingPhotoLightbox
        open={lightboxIndex != null && lightboxPhotos.length > 0}
        photos={lightboxPhotos}
        index={lightboxIndex ?? 0}
        onClose={() => setLightboxIndex(null)}
        onIndexChange={setLightboxIndex}
      />

      <p style={{ margin: "1.5rem 0 0", fontSize: "0.85rem" }}>
        <Link
          href={`/e/${encodeURIComponent(slug)}`}
          style={{ color: accent, fontWeight: 650, textDecoration: "none" }}
        >
          ← Retour à l’accueil
        </Link>
      </p>
    </div>
  );
}

/**
 * Aperçu compact Accueil (max 3) — format paysage ~16:9, sans légendes.
 * @param {{
 *   slug: string;
 *   preview: null | {
 *     photos?: any[];
 *     totalCount?: number;
 *     used?: number;
 *   };
 *   accent?: string;
 * }} props
 */
export function MiniSiteGalleryPreview({ slug, preview, accent }) {
  const color = resolveMiniSiteAccent(accent || null);
  const photos = Array.isArray(preview?.photos) ? preview.photos : [];
  const mapped = photos
    .slice(0, 3)
    .map((p) => {
      const thumb =
        resolveApiAssetUrlNullable(
          typeof p?.thumbUrl === "string" ? p.thumbUrl : null,
        ) ||
        resolveApiAssetUrlNullable(typeof p?.url === "string" ? p.url : null);
      if (!thumb) return null;
      return {
        id: String(p?.id || ""),
        url: thumb,
      };
    })
    .filter(Boolean);

  if (mapped.length === 0) return null;

  const total =
    typeof preview?.totalCount === "number"
      ? preview.totalCount
      : typeof preview?.used === "number"
        ? preview.used
        : mapped.length;

  return (
    <section
      aria-label="Aperçu galerie"
      style={{
        margin: "0 0 1.5rem",
        padding: "1.15rem 1.2rem 1.25rem",
        borderRadius: "18px",
        background: "#fff",
        border: "1px solid rgba(15,23,42,0.06)",
        boxShadow: "0 12px 32px rgba(15,23,42,0.04)",
      }}
    >
      <style>{`
        .ms-gallery-preview-grid {
          list-style: none;
          margin: 0;
          padding: 0;
          display: grid;
          gap: 0.55rem;
          grid-template-columns: repeat(var(--ms-gp-cols, 1), minmax(0, 1fr));
        }
        .ms-gallery-preview-thumb {
          display: block;
          border-radius: 12px;
          overflow: hidden;
          border: 1px solid rgba(15,23,42,0.08);
          aspect-ratio: 16 / 9;
          background: #f1f5f9;
        }
      `}</style>
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "baseline",
          justifyContent: "space-between",
          gap: "0.5rem",
          marginBottom: "0.85rem",
        }}
      >
        <h2
          style={{
            margin: 0,
            fontSize: "1.05rem",
            fontWeight: 750,
            letterSpacing: "-0.02em",
            color: "#0f172a",
          }}
        >
          Galerie
        </h2>
        <Link
          href={`/e/${encodeURIComponent(slug)}/galerie`}
          style={{
            fontSize: "0.88rem",
            fontWeight: 700,
            color,
            textDecoration: "none",
          }}
        >
          Voir la galerie ({total})
        </Link>
      </div>
      <ul
        className="ms-gallery-preview-grid"
        style={{
          ["--ms-gp-cols"]: String(Math.min(3, mapped.length)),
        }}
      >
        {mapped.map((ph) => (
          <li key={ph.id}>
            <Link
              href={`/e/${encodeURIComponent(slug)}/galerie`}
              className="ms-gallery-preview-thumb"
              aria-label="Voir la galerie"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={ph.url}
                alt=""
                loading="lazy"
                decoding="async"
                style={{
                  width: "100%",
                  height: "100%",
                  objectFit: "cover",
                  display: "block",
                }}
              />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
