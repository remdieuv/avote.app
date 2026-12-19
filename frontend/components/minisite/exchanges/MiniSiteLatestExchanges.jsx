"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { fetchExchangesComments } from "@/lib/exchangesApi";
import { ExchangesPlainBody } from "@/components/minisite/exchanges/ExchangesPlainBody";
import { ExchangesCommentAuthor } from "@/components/minisite/exchanges/ExchangesCommentAuthor";
import {
  ExchangesDiscussionIcon,
  exchangesDiscussionFrameStyle,
} from "@/components/minisite/exchanges/ExchangesDiscussionIcon";
import { isHomeLatestExchangesVisible } from "@/lib/exchangesCapabilities";

/**
 * Bloc Accueil facultatif « Derniers échanges » (max 3, généraux publiés).
 * Fetch indépendant — hors soft-refresh landing.
 * @param {{
 *   slug: string;
 *   landingPayload?: Record<string, unknown> | null;
 *   accent?: string;
 * }} props
 */
export function MiniSiteLatestExchanges({
  slug,
  landingPayload,
  accent = "#0f766e",
}) {
  const visible = isHomeLatestExchangesVisible(landingPayload);
  const [items, setItems] = useState(/** @type {any[]} */ ([]));
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(/** @type {string | null} */ (null));
  const fetchedForSlug = useRef(/** @type {string | null} */ (null));

  useEffect(() => {
    if (!visible || !slug) {
      setItems([]);
      setError(null);
      setLoading(false);
      fetchedForSlug.current = null;
      return undefined;
    }
    if (fetchedForSlug.current === slug) return undefined;
    let cancelled = false;
    const ac = new AbortController();
    (async () => {
      setLoading(true);
      setError(null);
      try {
        const { res, body } = await fetchExchangesComments(slug, {
          context: "EVENT",
          limit: 3,
          variant: "latest",
          signal: ac.signal,
        });
        if (cancelled) return;
        if (!res.ok || body?.ok === false) {
          setItems([]);
          setError(null);
          fetchedForSlug.current = slug;
          return;
        }
        // Serveur borne déjà à 3 PUBLISHED récents (sans pin) ; filet FE.
        const pageItems = Array.isArray(body.items)
          ? body.items
              .filter((it) => it && String(it.status || "") === "PUBLISHED")
              .slice(0, 3)
          : [];
        setItems(pageItems);
        fetchedForSlug.current = slug;
      } catch {
        if (!cancelled && !ac.signal.aborted) {
          setError(null);
          setItems([]);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
      ac.abort();
    };
  }, [visible, slug]);

  if (!visible) return null;

  const href = `/e/${encodeURIComponent(slug)}/echanges`;

  return (
    <section
      aria-label="Derniers échanges"
      data-testid="minisite-latest-exchanges"
      style={{
        ...exchangesDiscussionFrameStyle(accent),
        margin: "1.35rem 0 0.25rem",
      }}
    >
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "baseline",
          justifyContent: "space-between",
          gap: "0.55rem 1rem",
          marginBottom: "0.75rem",
        }}
      >
        <h2
          style={{
            margin: 0,
            display: "flex",
            alignItems: "center",
            gap: "0.4rem",
            fontSize: "1.15rem",
            fontWeight: 760,
            letterSpacing: "-0.02em",
            color: "#0f172a",
          }}
        >
          <span style={{ color: accent, display: "inline-flex" }}>
            <ExchangesDiscussionIcon size={18} />
          </span>
          Derniers échanges
        </h2>
        <Link
          href={href}
          style={{
            fontSize: "0.88rem",
            fontWeight: 720,
            color: accent,
            textDecoration: "none",
          }}
        >
          Voir tous les échanges
        </Link>
      </div>

      {loading && items.length === 0 ? (
        <p style={{ margin: 0, color: "#64748b", fontSize: "0.9rem" }}>
          Chargement…
        </p>
      ) : items.length === 0 ? (
        <p style={{ margin: 0, color: "#64748b", fontSize: "0.9rem" }}>
          {error || "Aucun échange pour le moment."}
        </p>
      ) : (
        <ul
          style={{
            listStyle: "none",
            margin: 0,
            padding: 0,
            display: "grid",
            gap: "0.65rem",
            minWidth: 0,
            maxWidth: "100%",
          }}
        >
          {items.map((item) => {
            const deleted = String(item?.status || "") === "DELETED";
            return (
              <li
                key={String(item.id)}
                style={{
                  minWidth: 0,
                  maxWidth: "100%",
                  boxSizing: "border-box",
                  padding: "0.75rem 0.85rem",
                  borderRadius: 12,
                  border: "1px solid rgba(15,23,42,0.06)",
                  background: "#fff",
                }}
              >
                {deleted ? (
                  <p
                    style={{
                      margin: 0,
                      fontSize: "0.88rem",
                      color: "#94a3b8",
                      fontWeight: 650,
                    }}
                  >
                    Commentaire retiré
                  </p>
                ) : (
                  <ExchangesCommentAuthor
                    author={
                      item?.author && typeof item.author === "object"
                        ? item.author
                        : null
                    }
                    authorKind={
                      typeof item?.authorKind === "string"
                        ? item.authorKind
                        : null
                    }
                    isOfficial={item?.isOfficial === true}
                    accent={accent}
                  />
                )}
                <ExchangesPlainBody
                  text={typeof item?.body === "string" ? item.body : null}
                  placeholder={
                    typeof item?.placeholder === "string"
                      ? item.placeholder
                      : null
                  }
                  muted={deleted}
                />
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
