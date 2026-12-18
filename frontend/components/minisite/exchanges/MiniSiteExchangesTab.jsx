"use client";

import { useMemo, useState } from "react";
import { ExchangesDiscussion } from "@/components/minisite/exchanges/ExchangesDiscussion";
import { ExchangesDiscussionIcon } from "@/components/minisite/exchanges/ExchangesDiscussionIcon";
import { marketingContentMaxWidth } from "@/lib/marketingLayout";
import { resolveMiniSiteAccent } from "@/lib/miniSiteUi";
import { resolveExchangesCapabilities } from "@/lib/exchangesCapabilities";

const FILTERS = [
  { id: "ALL", label: "Tous les échanges" },
  { id: "EVENT", label: "Discussion générale" },
  { id: "ARTICLE", label: "Articles" },
  { id: "PHOTO", label: "Moments" },
];

/**
 * Onglet Échanges — centre de discussion de l’événement.
 * @param {{
 *   slug: string;
 *   landingPayload?: Record<string, unknown> | null;
 * }} props
 */
export function MiniSiteExchangesTab({ slug, landingPayload }) {
  const accent = resolveMiniSiteAccent(
    typeof landingPayload?.primaryColor === "string"
      ? landingPayload.primaryColor
      : null,
  );
  const caps = resolveExchangesCapabilities(landingPayload);
  const enabled = Boolean(caps.available && (caps.general || caps.journal));
  const [filter, setFilter] = useState("ALL");

  const visibleFilters = useMemo(
    () =>
      FILTERS.filter((f) => {
        if (f.id === "ALL") return true;
        if (f.id === "EVENT") return Boolean(caps.general);
        return Boolean(caps.journal);
      }),
    [caps.general, caps.journal],
  );

  if (!enabled) return null;

  const active = visibleFilters.some((f) => f.id === filter) ? filter : "ALL";
  const generalOpen = caps.general?.status === "open";
  const showCompose = generalOpen && (active === "ALL" || active === "EVENT");
  const discussionContext = active === "ALL" ? "ALL" : active;

  return (
    <div
      data-testid="minisite-exchanges-tab"
      style={{
        maxWidth: marketingContentMaxWidth(),
        margin: "0 auto",
        padding: "1.25rem clamp(1.15rem, 4vw, 2rem) 2.5rem",
        boxSizing: "border-box",
      }}
    >
      <header>
        <h1
          style={{
            margin: 0,
            display: "flex",
            alignItems: "center",
            gap: "0.45rem",
            fontSize: "clamp(1.45rem, 3.5vw, 1.85rem)",
            fontWeight: 780,
            letterSpacing: "-0.03em",
            color: "#0f172a",
            lineHeight: 1.2,
          }}
        >
          <span style={{ color: accent, display: "inline-flex" }}>
            <ExchangesDiscussionIcon size={22} />
          </span>
          Échanges
        </h1>
        <p
          style={{
            margin: "0.65rem 0 0",
            fontSize: "1.02rem",
            lineHeight: 1.55,
            color: "#475569",
            maxWidth: "40rem",
          }}
        >
          Retrouvez les discussions de l’événement. Une publication depuis ce
          formulaire rejoint uniquement la discussion générale.
        </p>
      </header>

      <div
        role="group"
        aria-label="Filtrer les échanges"
        data-testid="exchanges-context-filters"
        style={{
          display: "flex",
          flexWrap: "wrap",
          gap: "0.45rem",
          marginTop: "1rem",
        }}
      >
        {visibleFilters.map((f) => {
          const selected = active === f.id;
          return (
            <button
              key={f.id}
              type="button"
              aria-pressed={selected}
              onClick={() => setFilter(f.id)}
              style={{
                appearance: "none",
                border: selected ? `1px solid ${accent}` : "1px solid #e2e8f0",
                background: selected
                  ? `color-mix(in srgb, ${accent} 14%, #fff)`
                  : "#fff",
                color: selected ? accent : "#334155",
                fontWeight: selected ? 750 : 600,
                fontSize: "0.84rem",
                borderRadius: "999px",
                padding: "0.45rem 0.85rem",
                cursor: "pointer",
              }}
            >
              {f.label}
            </button>
          );
        })}
      </div>

      {showCompose ? (
        <p
          data-testid="exchanges-general-compose-label"
          style={{
            margin: "0.9rem 0 0",
            fontSize: "0.86rem",
            fontWeight: 700,
            color: "#334155",
          }}
        >
          Publier dans la discussion générale
        </p>
      ) : null}

      <ExchangesDiscussion
        key={discussionContext}
        slug={slug}
        context={discussionContext}
        enabled
        accent={accent}
        limit={20}
        allowCompose={showCompose}
        showContext={active === "ALL" || active === "ARTICLE" || active === "PHOTO"}
        returnPath={`/e/${encodeURIComponent(slug)}/echanges`}
        emptyLabel="Aucun échange pour le moment."
      />
    </div>
  );
}
