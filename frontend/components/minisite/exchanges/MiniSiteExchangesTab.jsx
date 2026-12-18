"use client";

import { ExchangesDiscussion } from "@/components/minisite/exchanges/ExchangesDiscussion";
import { ExchangesDiscussionIcon } from "@/components/minisite/exchanges/ExchangesDiscussionIcon";
import { marketingContentMaxWidth } from "@/lib/marketingLayout";
import { resolveMiniSiteAccent } from "@/lib/miniSiteUi";
import { resolveExchangesCapabilities } from "@/lib/exchangesCapabilities";

/**
 * Onglet Échanges — discussion générale EVENT uniquement.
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
  const enabled = Boolean(caps.available && caps.general);
  const closed = caps.general?.status === "closed";

  if (!enabled) return null;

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
          Partagez vos idées, posez vos questions et échangez autour de cet
          événement.
        </p>
      </header>

      <ExchangesDiscussion
        slug={slug}
        context="EVENT"
        enabled
        accent={accent}
        limit={20}
        returnPath={`/e/${encodeURIComponent(slug)}/echanges`}
        emptyLabel={
          closed
            ? "Aucun échange publié."
            : "Aucun échange pour le moment."
        }
      />
    </div>
  );
}
