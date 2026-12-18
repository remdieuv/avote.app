"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { adminFetch, apiBaseBrowser } from "@/lib/config";
import { resolveApiAssetUrlNullable } from "@/lib/assetUrl";
import { marketingContentMaxWidth } from "@/lib/marketingLayout";
import {
  absoluteMiniSiteUrl,
  excerptFrenchText,
  formatFrenchDisplayText,
  resolveMiniSiteAccent,
} from "@/lib/miniSiteUi";
import {
  JOURNAL_CONTENT_FILTERS,
  filterAndSortJournalItems,
  parseJournalContentFilter,
  parseJournalSortOrder,
} from "@/lib/miniSiteJournalFilters";
import { ResultBarsChart } from "@/components/minisite/MiniSiteResultsCharts";
import { MiniSiteShare } from "@/components/minisite/MiniSiteShare";
import { PollQuestionDescription } from "@/components/PollQuestionDescription";
import { ExchangesDiscussion } from "@/components/minisite/exchanges/ExchangesDiscussion";
import { ExchangesDiscussionIcon } from "@/components/minisite/exchanges/ExchangesDiscussionIcon";
import { isJournalCommentsVisible, resolveExchangesCapabilities } from "@/lib/exchangesCapabilities";
import { fetchExchangesCommentCounts } from "@/lib/exchangesApi";
import { exchangesCountLabel } from "@/lib/exchangesCountLabel";

/**
 * Fil Journal public (Lot 3) — actualités manuelles + auto fiables.
 * @param {{
 *   slug: string;
 *   landingPayload?: Record<string, unknown> | null;
 * }} props
 */
export function MiniSiteJournal({ slug, landingPayload }) {
  const accent = resolveMiniSiteAccent(
    typeof landingPayload?.primaryColor === "string"
      ? landingPayload.primaryColor
      : null,
  );
  const journalCommentsEnabled = isJournalCommentsVisible(landingPayload);
  const journalCommentsOpen =
    resolveExchangesCapabilities(landingPayload).journal?.status === "open";
  const [focusMomentId, setFocusMomentId] = useState("");
  const [commentCounts, setCommentCounts] = useState(
    /** @type {{ articles?: Record<string, { count?: number; commentsClosed?: boolean }>; photos?: Record<string, { count?: number; commentsClosed?: boolean }> } | null} */ (
      null
    ),
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(/** @type {string | null} */ (null));
  const [data, setData] = useState(
    /** @type {null | { isTestMode?: boolean; items?: any[]; totalCount?: number }} */ (
      null
    ),
  );
  const [contentFilter, setContentFilter] = useState(
    /** @type {"all" | "article" | "news" | "photo" | "auto_result"} */ ("all"),
  );
  const [sortOrder, setSortOrder] = useState(
    /** @type {"newest" | "oldest"} */ ("newest"),
  );

  const load = useCallback(async () => {
    try {
      const res = await adminFetch(
        `${apiBaseBrowser()}/events/slug/${encodeURIComponent(slug)}/landing/journal`,
        { cache: "no-store" },
      );
      const body = await res.json().catch(() => ({}));
      if (res.status === 401 && body?.code === "INVITE_REQUIRED") {
        window.location.replace(
          body.invitePath || `/invite/${encodeURIComponent(slug)}`,
        );
        return;
      }
      if (res.status === 404 && body?.code === "MINISITE_JOURNAL_DISABLED") {
        setError("L’onglet Journal n’est pas disponible pour cet événement.");
        setData(null);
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
      setError("Impossible de charger le journal.");
      setData(null);
    } finally {
      setLoading(false);
    }
  }, [slug]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get("moment") || "";
    setFocusMomentId(id);
  }, []);

  useEffect(() => {
    if (!journalCommentsEnabled || !slug) {
      setCommentCounts(null);
      return undefined;
    }
    let cancelled = false;
    const ac = new AbortController();
    (async () => {
      try {
        const { res, body } = await fetchExchangesCommentCounts(slug, {
          signal: ac.signal,
        });
        if (!cancelled && res.ok) setCommentCounts(body);
      } catch {
        if (!cancelled) setCommentCounts(null);
      }
    })();
    return () => {
      cancelled = true;
      ac.abort();
    };
  }, [journalCommentsEnabled, slug]);

  useEffect(() => {
    const id = window.setInterval(() => {
      void load();
    }, 45_000);
    return () => window.clearInterval(id);
  }, [load]);

  const items = Array.isArray(data?.items) ? data.items : [];
  const isTestMode = Boolean(data?.isTestMode);

  const visibleItems = useMemo(
    () =>
      filterAndSortJournalItems(items, {
        contentFilter,
        sortOrder,
      }),
    [items, contentFilter, sortOrder],
  );

  const activeFilterLabel =
    JOURNAL_CONTENT_FILTERS.find((f) => f.id === contentFilter)?.label ||
    "Tous";

  return (
    <div
      style={{
        maxWidth: marketingContentMaxWidth(),
        margin: "0 auto",
        padding: "1.25rem clamp(1.15rem, 4vw, 2rem) 2.5rem",
        boxSizing: "border-box",
      }}
    >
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
          Journal
        </h1>
        <p
          style={{
            margin: "0.4rem 0 0",
            fontSize: "0.92rem",
            color: "#64748b",
            lineHeight: 1.45,
          }}
        >
          Actualités, articles, moments et résultats de l’événement.
        </p>
        {isTestMode ? (
          <p
            style={{
              margin: "0.65rem 0 0",
              fontSize: "0.78rem",
              fontWeight: 650,
              color: "#b45309",
              background: "#fffbeb",
              border: "1px solid #fde68a",
              borderRadius: "10px",
              padding: "0.45rem 0.65rem",
            }}
          >
            Mode test — ces publications ne sont pas définitives.
          </p>
        ) : null}
      </header>

      {!loading && !error ? (
        <div
          style={{
            marginBottom: "1.1rem",
            display: "flex",
            flexDirection: "column",
            gap: "0.75rem",
          }}
          data-testid="minisite-journal-filters"
        >
          <div
            role="group"
            aria-label="Filtrer par type de contenu"
            style={{
              display: "flex",
              flexWrap: "wrap",
              gap: "0.45rem",
            }}
          >
            {JOURNAL_CONTENT_FILTERS.map((filter) => {
              const active = contentFilter === filter.id;
              return (
                <button
                  key={filter.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() =>
                    setContentFilter(parseJournalContentFilter(filter.id))
                  }
                  style={{
                    appearance: "none",
                    border: active
                      ? `1px solid ${accent}`
                      : "1px solid #e2e8f0",
                    background: active
                      ? `color-mix(in srgb, ${accent} 14%, #fff)`
                      : "#fff",
                    color: active ? accent : "#334155",
                    fontWeight: active ? 750 : 600,
                    fontSize: "0.84rem",
                    borderRadius: "999px",
                    padding: "0.45rem 0.85rem",
                    cursor: "pointer",
                  }}
                >
                  {filter.label}
                </button>
              );
            })}
          </div>
          <label
            style={{
              display: "inline-flex",
              flexWrap: "wrap",
              alignItems: "center",
              gap: "0.45rem",
              fontSize: "0.86rem",
              color: "#64748b",
              fontWeight: 600,
            }}
          >
            Tri
            <select
              value={sortOrder}
              aria-label="Tri chronologique du journal"
              onChange={(e) =>
                setSortOrder(parseJournalSortOrder(e.target.value))
              }
              style={{
                appearance: "auto",
                border: "1px solid #e2e8f0",
                borderRadius: "10px",
                background: "#fff",
                color: "#0f172a",
                fontWeight: 650,
                fontSize: "0.86rem",
                padding: "0.45rem 0.7rem",
                maxWidth: "100%",
              }}
            >
              <option value="newest">Du plus récent au plus ancien</option>
              <option value="oldest">Du plus ancien au plus récent</option>
            </select>
          </label>
        </div>
      ) : null}

      {loading ? (
        <p style={{ color: "#64748b" }}>Chargement…</p>
      ) : error ? (
        <p role="alert" style={{ color: "#b91c1c", fontWeight: 600 }}>
          {error}
        </p>
      ) : items.length === 0 ? (
        <p style={{ color: "#64748b", fontSize: "0.95rem" }}>
          Aucune publication pour le moment.
        </p>
      ) : visibleItems.length === 0 ? (
        <p
          style={{ color: "#64748b", fontSize: "0.95rem" }}
          data-testid="minisite-journal-empty-filter"
        >
          Aucun contenu « {activeFilterLabel} » pour le moment.
        </p>
      ) : (
        <ol
          style={{
            listStyle: "none",
            margin: 0,
            padding: 0,
            display: "flex",
            flexDirection: "column",
            gap: "0.95rem",
          }}
        >
          {visibleItems.map((item) => (
            <li key={String(item.id)}>
              <JournalItemCard
                item={item}
                accent={accent}
                slug={slug}
                journalCommentsEnabled={journalCommentsEnabled}
                journalCommentsOpen={journalCommentsOpen}
                commentCounts={commentCounts}
                focusMomentId={focusMomentId}
              />
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

/**
 * Aperçu Accueil (3 dernières) quand l’onglet Journal est activé.
 * @param {{
 *   slug: string;
 *   items: any[];
 *   accent: string;
 * }} props
 */
export function MiniSiteJournalPreview({ slug, items, accent }) {
  const list = Array.isArray(items) ? items.slice(0, 3) : [];
  const journalHref = `/e/${encodeURIComponent(slug)}/journal`;
  return (
    <section
      aria-label="Aperçu du journal"
      style={{ marginBottom: "1.5rem" }}
      data-testid="minisite-journal-preview"
    >
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "baseline",
          justifyContent: "space-between",
          gap: "0.5rem",
          marginBottom: "0.75rem",
        }}
      >
        <h2
          style={{
            margin: 0,
            fontSize: "1.15rem",
            fontWeight: 750,
            letterSpacing: "-0.02em",
            color: "#0f172a",
          }}
        >
          Journal
        </h2>
        <Link
          href={journalHref}
          style={{
            fontSize: "0.88rem",
            fontWeight: 700,
            color: accent,
            textDecoration: "none",
          }}
        >
          Voir le journal
        </Link>
      </div>
      {list.length === 0 ? (
        <p style={{ margin: 0, color: "#64748b", fontSize: "0.92rem" }}>
          Aucune publication pour le moment.
        </p>
      ) : (
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: "0.75rem",
          }}
        >
          {list.map((item) => (
            <JournalItemCard
              key={String(item.id)}
              item={item}
              accent={accent}
              slug={slug}
              compact
            />
          ))}
        </div>
      )}
    </section>
  );
}

function JournalItemCard({
  item,
  accent,
  slug,
  compact = false,
  journalCommentsEnabled = false,
  journalCommentsOpen = false,
  commentCounts = null,
  focusMomentId = "",
}) {
  const type = String(item?.type || "");
  const at =
    typeof item?.occurredAt === "string"
      ? formatJournalDate(item.occurredAt)
      : "";

  if (type === "news" && item.news) {
    const title =
      typeof item.news.title === "string" && item.news.title.trim()
        ? item.news.title.trim()
        : "Actualité";
    const body = typeof item.news.body === "string" ? item.news.body : "";
    const image =
      typeof item.news.imageUrl === "string"
        ? resolveApiAssetUrlNullable(item.news.imageUrl.trim())
        : null;
    const sharePath =
      typeof item.news.sharePath === "string" && item.news.sharePath.startsWith("/")
        ? item.news.sharePath
        : item.news.id
          ? `/e/${encodeURIComponent(slug)}/journal/${encodeURIComponent(
              String(item.news.id),
            )}`
          : null;
    const shareUrl = sharePath ? absoluteMiniSiteUrl(sharePath) : "";
    const excerpt = compact ? excerptFrenchText(body, 160) : body;
    const dateLabel =
      typeof item.news.createdAt === "string"
        ? formatJournalDate(item.news.createdAt)
        : at;

    return (
      <article
        style={{
          borderRadius: "16px",
          border: "1px solid rgba(15,23,42,0.06)",
          background: "#fff",
          boxShadow: "0 8px 24px rgba(15,23,42,0.05)",
          overflow: "hidden",
        }}
      >
        {image && !compact ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={image}
            alt=""
            style={{
              display: "block",
              width: "100%",
              maxHeight: "min(48vw, 280px)",
              objectFit: "cover",
              background: "#e2e8f0",
            }}
          />
        ) : null}
        <div
          style={{
            padding: compact ? "0.85rem 1rem" : "0.95rem 1.1rem 1.1rem",
            display: compact && image ? "grid" : "block",
            gridTemplateColumns: compact && image ? "72px minmax(0, 1fr)" : undefined,
            gap: compact && image ? "0.75rem" : undefined,
            alignItems: "start",
          }}
        >
          {image && compact ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={image}
              alt=""
              style={{
                width: 72,
                height: 72,
                objectFit: "cover",
                borderRadius: 10,
                background: "#e2e8f0",
                display: "block",
              }}
            />
          ) : null}
          <div style={{ minWidth: 0 }}>
            <p
              style={{
                margin: 0,
                fontSize: "0.68rem",
                fontWeight: 800,
                letterSpacing: "0.08em",
                textTransform: "uppercase",
                color: "#94a3b8",
              }}
            >
              Actualité{dateLabel ? ` · ${dateLabel}` : ""}
            </p>
            <h3
              style={{
                margin: "0.35rem 0 0",
                fontSize: compact ? "1rem" : "1.08rem",
                fontWeight: 750,
                letterSpacing: "-0.02em",
                color: "#0f172a",
                lineHeight: 1.3,
              }}
            >
              {formatFrenchDisplayText(title)}
            </h3>
            {excerpt ? (
              <p
                style={{
                  margin: "0.45rem 0 0",
                  fontSize: "0.95rem",
                  lineHeight: 1.5,
                  color: "#334155",
                  whiteSpace: compact ? "normal" : "pre-wrap",
                }}
              >
                {formatFrenchDisplayText(excerpt)}
              </p>
            ) : null}
            <div
              style={{
                marginTop: "0.7rem",
                display: "flex",
                flexWrap: "wrap",
                gap: "0.55rem",
                alignItems: "center",
              }}
            >
              {sharePath ? (
                <Link
                  href={sharePath}
                  style={{
                    fontSize: "0.86rem",
                    fontWeight: 700,
                    color: accent,
                    textDecoration: "none",
                  }}
                >
                  {compact ? "Lire la suite" : "Voir l’actualité"}
                </Link>
              ) : null}
              {shareUrl ? (
                <MiniSiteShare
                  url={shareUrl}
                  title={title}
                  accent={accent}
                  size="compact"
                  label="Partager"
                />
              ) : null}
            </div>
          </div>
        </div>
      </article>
    );
  }

  if (type === "photo" && item.photo) {
    return (
      <JournalMomentCard
        photo={item.photo}
        accent={accent}
        slug={slug}
        compact={compact}
        dateFallback={at}
        journalCommentsEnabled={journalCommentsEnabled}
        journalCommentsOpen={journalCommentsOpen}
        commentCount={
          commentCounts?.photos?.[String(item.photo.id || "")] || null
        }
        initiallyOpen={
          Boolean(focusMomentId) &&
          String(item.photo.id || "") === String(focusMomentId)
        }
      />
    );
  }

  if (type === "article" && item.article) {
    const title =
      typeof item.article.title === "string" && item.article.title.trim()
        ? item.article.title.trim()
        : "Article";
    const excerpt =
      typeof item.article.excerpt === "string" && item.article.excerpt.trim()
        ? item.article.excerpt.trim()
        : typeof item.article.dek === "string" && item.article.dek.trim()
          ? item.article.dek.trim()
          : "";
    const image =
      typeof item.article.coverUrl === "string"
        ? resolveApiAssetUrlNullable(item.article.coverUrl.trim())
        : null;
    const sharePath =
      typeof item.article.sharePath === "string" &&
      item.article.sharePath.startsWith("/")
        ? item.article.sharePath
        : item.article.id
          ? `/e/${encodeURIComponent(slug)}/journal/${encodeURIComponent(
              String(item.article.id),
            )}`
          : null;
    const shareUrl = sharePath ? absoluteMiniSiteUrl(sharePath) : "";
    const dateLabel =
      typeof item.article.publishedAt === "string"
        ? formatJournalDate(item.article.publishedAt)
        : at;

    return (
      <article
        style={{
          borderRadius: "16px",
          border: "1px solid rgba(15,23,42,0.06)",
          background: "#fff",
          boxShadow: "0 8px 24px rgba(15,23,42,0.05)",
          overflow: "hidden",
        }}
        data-testid="journal-article-card"
      >
        {image && !compact ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={image}
            alt=""
            style={{
              display: "block",
              width: "100%",
              aspectRatio: "16 / 9",
              maxHeight: "min(48vw, 280px)",
              objectFit: "cover",
              background: "#e2e8f0",
            }}
          />
        ) : null}
        <div
          style={{
            padding: compact ? "0.85rem 1rem" : "0.95rem 1.1rem 1.1rem",
            display: compact && image ? "grid" : "block",
            gridTemplateColumns:
              compact && image ? "72px minmax(0, 1fr)" : undefined,
            gap: compact && image ? "0.75rem" : undefined,
            alignItems: "start",
          }}
        >
          {image && compact ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={image}
              alt=""
              style={{
                width: 72,
                height: 72,
                objectFit: "cover",
                borderRadius: 10,
                background: "#e2e8f0",
                display: "block",
              }}
            />
          ) : null}
          <div style={{ minWidth: 0 }}>
            <p
              style={{
                margin: 0,
                fontSize: "0.68rem",
                fontWeight: 800,
                letterSpacing: "0.08em",
                textTransform: "uppercase",
                color: accent,
              }}
            >
              Article{dateLabel ? ` · ${dateLabel}` : ""}
            </p>
            <h3
              style={{
                margin: "0.35rem 0 0",
                fontSize: compact ? "1rem" : "1.08rem",
                fontWeight: 750,
                letterSpacing: "-0.02em",
                color: "#0f172a",
                lineHeight: 1.3,
              }}
            >
              {formatFrenchDisplayText(title)}
            </h3>
            {excerpt ? (
              <p
                style={{
                  margin: "0.45rem 0 0",
                  fontSize: "0.95rem",
                  lineHeight: 1.5,
                  color: "#334155",
                }}
              >
                {formatFrenchDisplayText(excerpt)}
              </p>
            ) : null}
            <div
              style={{
                marginTop: "0.7rem",
                display: "flex",
                flexWrap: "wrap",
                gap: "0.55rem",
                alignItems: "center",
              }}
            >
              {sharePath ? (
                <Link
                  href={sharePath}
                  style={{
                    fontSize: "0.86rem",
                    fontWeight: 700,
                    color: accent,
                    textDecoration: "none",
                  }}
                >
                  {compact ? "Lire l’article" : "Lire l’article"}
                </Link>
              ) : null}
              {shareUrl ? (
                <MiniSiteShare
                  url={shareUrl}
                  title={title}
                  accent={accent}
                  size="compact"
                  label="Partager"
                />
              ) : null}
              {journalCommentsEnabled && !compact && sharePath && commentCounts ? (
                <JournalCommentButton
                  href={`${sharePath}#commentaires`}
                  accent={accent}
                  count={
                    commentCounts?.articles?.[String(item.article.id || "")]
                      ?.count || 0
                  }
                  open={
                    journalCommentsOpen &&
                    commentCounts?.articles?.[String(item.article.id || "")]
                      ?.commentsClosed !== true
                  }
                />
              ) : null}
            </div>
          </div>
        </div>
      </article>
    );
  }

  if (type === "auto_question" && item.auto) {
    const question =
      typeof item.auto.question === "string" ? item.auto.question : "Question";
    return (
      <article
        style={{
          borderRadius: "16px",
          border: "1px solid rgba(15,23,42,0.06)",
          background: "#fff",
          boxShadow: "0 8px 24px rgba(15,23,42,0.05)",
          padding: compact ? "0.85rem 1rem" : "0.95rem 1.1rem",
        }}
      >
        <p
          style={{
            margin: 0,
            fontSize: "0.68rem",
            fontWeight: 800,
            letterSpacing: "0.08em",
            textTransform: "uppercase",
            color: accent,
          }}
        >
          {item.auto.label || "Nouvelle question"}
          {at ? ` · ${at}` : ""}
        </p>
        <p
          style={{
            margin: "0.4rem 0 0",
            fontSize: "1.02rem",
            fontWeight: 700,
            color: "#0f172a",
            lineHeight: 1.35,
          }}
        >
          {formatFrenchDisplayText(question)}
        </p>
        <PollQuestionDescription
          description={item.auto.description}
          variant="minisite"
        />
      </article>
    );
  }

  if (type === "auto_result" && item.auto) {
    const question =
      typeof item.auto.question === "string" ? item.auto.question : "Question";
    const result = item.result && typeof item.result === "object" ? item.result : null;
    const options = Array.isArray(result?.options) ? result.options : [];
    const href =
      result?.pollId || item.auto.pollId
        ? `/e/${encodeURIComponent(slug)}/resultats/${encodeURIComponent(
            String(result?.pollId || item.auto.pollId),
          )}`
        : null;
    return (
      <article
        style={{
          borderRadius: "16px",
          border: "1px solid rgba(15,23,42,0.06)",
          background: "#fff",
          boxShadow: "0 8px 24px rgba(15,23,42,0.05)",
          padding: compact ? "0.85rem 1rem" : "0.95rem 1.1rem 1.1rem",
        }}
      >
        <p
          style={{
            margin: 0,
            fontSize: "0.68rem",
            fontWeight: 800,
            letterSpacing: "0.08em",
            textTransform: "uppercase",
            color: accent,
          }}
        >
          {item.auto.label || "Résultat publié"}
          {at ? ` · ${at}` : ""}
        </p>
        <h3
          style={{
            margin: "0.4rem 0 0",
            fontSize: compact ? "1rem" : "1.05rem",
            fontWeight: 750,
            color: "#0f172a",
            lineHeight: 1.3,
          }}
        >
          {formatFrenchDisplayText(question)}
        </h3>
        <PollQuestionDescription
          description={item.auto.description ?? result?.description}
          variant="minisite"
        />
        {!compact && options.length > 0 ? (
          <div style={{ marginTop: "0.75rem" }}>
            <ResultBarsChart
              options={options.map((o) => ({
                id: String(o.id || o.label),
                label: String(o.label || ""),
                answers: Number(o.answers ?? o.votes) || 0,
                percent: Number(o.percent) || 0,
                isCorrect: Boolean(o.isCorrect),
              }))}
              accent={accent}
              percentMayExceed100={Boolean(result?.percentMayExceed100)}
            />
          </div>
        ) : null}
        {href ? (
          <p style={{ margin: "0.65rem 0 0" }}>
            <Link
              href={href}
              style={{
                fontSize: "0.86rem",
                fontWeight: 700,
                color: accent,
                textDecoration: "none",
              }}
            >
              Voir le détail
            </Link>
          </p>
        ) : null}
      </article>
    );
  }

  return null;
}

/**
 * Moment Journal — likes/galerie inchangés ; discussion ouverte explicitement.
 * @param {{
 *   photo: Record<string, unknown>;
 *   accent: string;
 *   slug: string;
 *   compact?: boolean;
 *   dateFallback?: string;
 *   journalCommentsEnabled?: boolean;
 * }} props
 */
function JournalMomentCard({
  photo,
  accent,
  slug,
  compact = false,
  dateFallback = "",
  journalCommentsEnabled = false,
  journalCommentsOpen = false,
  commentCount = null,
  initiallyOpen = false,
}) {
  const [discussionOpen, setDiscussionOpen] = useState(initiallyOpen);
  useEffect(() => {
    if (initiallyOpen) setDiscussionOpen(true);
  }, [initiallyOpen]);
  const image =
    typeof photo.url === "string"
      ? resolveApiAssetUrlNullable(photo.url.trim())
      : null;
  if (!image) return null;
  const caption =
    typeof photo.caption === "string" && photo.caption.trim()
      ? photo.caption.trim()
      : "";
  const captionText = compact ? excerptFrenchText(caption, 160) : caption;
  const dateLabel =
    typeof photo.createdAt === "string"
      ? formatJournalDate(photo.createdAt)
      : dateFallback;
  const photoId = typeof photo.id === "string" ? photo.id.trim() : "";
  const momentCount = Number(commentCount?.count) || 0;
  const momentOpen =
    journalCommentsOpen && commentCount?.commentsClosed !== true;
  const canDiscuss =
    journalCommentsEnabled &&
    !compact &&
    Boolean(photoId) &&
    (momentOpen || momentCount > 0);

  return (
    <article
      style={{
        borderRadius: "16px",
        border: "1px solid rgba(15,23,42,0.06)",
        background: "#fff",
        boxShadow: "0 8px 24px rgba(15,23,42,0.05)",
        overflow: "hidden",
      }}
      data-testid="journal-moment-card"
    >
      {!compact ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={image}
          alt={caption || "Moment de l’événement"}
          loading="lazy"
          style={{
            display: "block",
            width: "100%",
            aspectRatio: "4 / 3",
            maxHeight: "min(75vw, 440px)",
            objectFit: "cover",
            background: "#e2e8f0",
          }}
        />
      ) : null}
      <div
        style={{
          padding: compact ? "0.85rem 1rem" : "0.95rem 1.1rem 1.1rem",
          display: compact ? "grid" : "block",
          gridTemplateColumns: compact ? "72px minmax(0, 1fr)" : undefined,
          gap: compact ? "0.75rem" : undefined,
          alignItems: "start",
        }}
      >
        {compact ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={image}
            alt={caption || "Moment de l’événement"}
            loading="lazy"
            style={{
              width: 72,
              height: 72,
              objectFit: "cover",
              borderRadius: 10,
              background: "#e2e8f0",
              display: "block",
            }}
          />
        ) : null}
        <div style={{ minWidth: 0 }}>
          <p
            style={{
              margin: 0,
              fontSize: "0.68rem",
              fontWeight: 800,
              letterSpacing: "0.08em",
              textTransform: "uppercase",
              color: accent,
            }}
          >
            Moment{dateLabel ? ` · ${dateLabel}` : ""}
          </p>
          {captionText ? (
            <p
              style={{
                margin: "0.4rem 0 0",
                fontSize: "0.95rem",
                lineHeight: 1.5,
                color: "#334155",
                whiteSpace: compact ? "normal" : "pre-wrap",
                overflowWrap: "anywhere",
              }}
            >
              {formatFrenchDisplayText(captionText)}
            </p>
          ) : null}
          {canDiscuss ? (
            <div style={{ marginTop: "0.75rem" }}>
              {!discussionOpen ? (
                <button
                  type="button"
                  data-testid="journal-moment-open-discussion"
                  onClick={() => setDiscussionOpen(true)}
                  style={{
                    border: "1px solid rgba(15,23,42,0.12)",
                    background: "#fff",
                    borderRadius: 999,
                    padding: "0.45rem 0.9rem",
                    fontSize: "0.84rem",
                    fontWeight: 720,
                    color: accent,
                    cursor: "pointer",
                  }}
                >
                  <span style={{ display: "inline-flex", alignItems: "center", gap: "0.35rem" }}>
                    <ExchangesDiscussionIcon size={15} />
                    {exchangesCountLabel(commentCount?.count || 0, {
                      open:
                        journalCommentsOpen && commentCount?.commentsClosed !== true,
                      emptyLabel: "Commenter",
                    }) || "Voir la discussion"}
                  </span>
                </button>
              ) : (
                <div data-testid="journal-moment-discussion">
                  <div
                    style={{
                      display: "flex",
                      flexWrap: "wrap",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: "0.45rem",
                      marginBottom: "0.35rem",
                    }}
                  >
                    <h3
                      style={{
                        margin: 0,
                        display: "flex",
                        alignItems: "center",
                        gap: "0.35rem",
                        fontSize: "0.95rem",
                        fontWeight: 740,
                        color: "#0f172a",
                      }}
                    >
                      <span style={{ color: accent, display: "inline-flex" }}>
                        <ExchangesDiscussionIcon size={16} />
                      </span>
                      Discussion
                    </h3>
                    <button
                      type="button"
                      onClick={() => setDiscussionOpen(false)}
                      style={{
                        border: "none",
                        background: "transparent",
                        color: "#64748b",
                        fontWeight: 650,
                        fontSize: "0.82rem",
                        cursor: "pointer",
                        padding: 0,
                      }}
                    >
                      Masquer
                    </button>
                  </div>
                  <ExchangesDiscussion
                    slug={slug}
                    context="PHOTO"
                    photoId={photoId}
                    enabled
                    accent={accent}
                    returnPath={`/e/${encodeURIComponent(slug)}/journal`}
                    emptyLabel="Aucun commentaire pour le moment."
                  />
                </div>
              )}
            </div>
          ) : null}
        </div>
      </div>
    </article>
  );
}

function JournalCommentButton({ href, accent, count, open }) {
  const label = exchangesCountLabel(count, {
    open,
    emptyLabel: "Commenter",
  });
  if (!label) return null;
  return (
    <Link
      href={href}
      data-testid="journal-article-comments-link"
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: "0.35rem",
        fontSize: "0.86rem",
        fontWeight: 700,
        color: accent,
        textDecoration: "none",
      }}
    >
      <ExchangesDiscussionIcon size={15} />
      {label}
    </Link>
  );
}

function formatJournalDate(iso) {
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "";
    return d.toLocaleString("fr-FR", {
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return "";
  }
}
