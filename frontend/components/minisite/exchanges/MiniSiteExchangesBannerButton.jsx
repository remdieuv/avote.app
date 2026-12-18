"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ExchangesDiscussionIcon } from "@/components/minisite/exchanges/ExchangesDiscussionIcon";
import { fetchExchangesCommentCounts } from "@/lib/exchangesApi";
import { exchangesCountLabel } from "@/lib/exchangesCountLabel";
import { resolveExchangesCapabilities } from "@/lib/exchangesCapabilities";

/**
 * Bouton secondaire de la bannière d’accueil.
 * @param {{ slug: string; payload?: Record<string, unknown> | null }} props
 */
export function MiniSiteExchangesBannerButton({ slug, payload }) {
  const caps = resolveExchangesCapabilities(payload);
  const accessible = Boolean(caps.available && (caps.general || caps.journal));
  const [counts, setCounts] = useState(/** @type {any} */ (null));

  useEffect(() => {
    if (!accessible || !slug) return undefined;
    let cancelled = false;
    const ac = new AbortController();
    (async () => {
      try {
        const { res, body } = await fetchExchangesCommentCounts(slug, {
          signal: ac.signal,
        });
        if (cancelled || !res.ok) return;
        setCounts(body);
      } catch {
        /* bouton masqué si le compteur est indisponible */
      }
    })();
    return () => {
      cancelled = true;
      ac.abort();
    };
  }, [accessible, slug]);

  if (!accessible || !counts?.anyAccessible) return null;
  const total = Number(counts.totalVisible) || 0;
  const label = exchangesCountLabel(total, {
    open: Boolean(counts.anyOpen),
    emptyLabel: "Échanger",
  });
  if (!label) return null;

  return (
    <Link
      href={`/e/${encodeURIComponent(slug)}/echanges`}
      data-testid="minisite-home-exchanges-button"
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: "0.4rem",
        padding: "0.8rem 1.15rem",
        borderRadius: "999px",
        border: "1px solid rgba(255,255,255,0.35)",
        color: "#fff",
        fontWeight: 650,
        textDecoration: "none",
        background: "rgba(15,23,42,0.35)",
      }}
    >
      <ExchangesDiscussionIcon size={16} />
      {label}
    </Link>
  );
}
