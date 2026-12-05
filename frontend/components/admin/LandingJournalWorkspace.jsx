"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ArticlesAdminPanel } from "@/components/articles/ArticlesAdminPanel";
import { LandingFeedAdminPanel } from "@/components/event/LandingFeedAdminPanel";
import { ARTICLE_STATUS } from "@/lib/articleEditor";
import { adminFetch, apiBaseBrowser } from "@/lib/config";
import {
  LANDING_JOURNAL_DEFAULT_TAB,
  LANDING_JOURNAL_TABS,
  parseLandingJournalTab,
} from "@/lib/landingAdminSections";
import {
  LANDING_ADMIN_PURPLE,
  LANDING_ADMIN_PURPLE_BORDER,
  LANDING_ADMIN_PURPLE_SOFT,
  landingAdminCardStyle,
} from "@/lib/landingAdminTheme";

/**
 * Journal éditorial Lot 2 — compteurs + sous-onglets Articles / Actualités / Moments.
 * @param {{
 *   eventId: string;
 *   photos: { id: string; url: string; createdAt?: string; caption?: string | null }[];
 *   photosMax?: number;
 *   photoBusy?: boolean;
 *   onAddPhotos?: (files: File[]) => void | Promise<void>;
 *   onRemovePhoto?: (photoId: string) => void | Promise<void>;
 *   onPhotoCaptionSaved?: (photoId: string, caption: string | null) => void;
 *   closedPolls?: object[];
 *   onToast?: (msg: string) => void;
 *   onChanged?: () => void;
 *   keepPhotosAfter: boolean;
 *   onKeepPhotosAfterChange: (next: boolean) => void;
 *   btnPrimaryStyle?: Record<string, string | number>;
 *   btnSecondaryStyle?: Record<string, string | number>;
 *   hintStyle?: Record<string, string | number>;
 *   onTabChange?: (tab: string) => void;
 * }} props
 */
export function LandingJournalWorkspace({
  eventId,
  photos = [],
  photosMax = 50,
  photoBusy = false,
  onAddPhotos,
  onRemovePhoto,
  onPhotoCaptionSaved,
  closedPolls = [],
  onToast,
  onChanged,
  keepPhotosAfter,
  onKeepPhotosAfterChange,
  btnPrimaryStyle,
  btnSecondaryStyle,
  hintStyle,
  onTabChange,
}) {
  const [tab, setTab] = useState(
    /** @type {string} */ (LANDING_JOURNAL_DEFAULT_TAB),
  );
  /** null = chargement : ne pas afficher un zéro trompeur. */
  const [newsCount, setNewsCount] = useState(/** @type {number | null} */ (null));
  const [articleStats, setArticleStats] = useState(
    /** @type {{ used: number | null; limit: number; draftCount: number }} */ ({
      used: null,
      limit: 10,
      draftCount: 0,
    }),
  );

  useEffect(() => {
    if (typeof window === "undefined") return;
    setTab(parseLandingJournalTab(window.location.hash));
  }, []);

  /**
   * Compteurs indépendants du sous-onglet : charge Actualités + Articles dès
   * l’ouverture du Journal (API existantes). Les panneaux montés mettent à jour
   * via onNewsCount / onStats après actions éditoriales.
   */
  useEffect(() => {
    if (!eventId) return;
    let cancelled = false;

    async function loadCounters() {
      try {
        const [newsRes, articlesRes] = await Promise.all([
          adminFetch(
            `${apiBaseBrowser()}/events/${encodeURIComponent(eventId)}/landing/messages`,
            { cache: "no-store" },
          ),
          adminFetch(
            `${apiBaseBrowser()}/events/${encodeURIComponent(eventId)}/articles`,
            { cache: "no-store" },
          ),
        ]);
        if (cancelled) return;

        if (newsRes.ok) {
          const newsData = await newsRes.json().catch(() => ({}));
          const rows = Array.isArray(newsData?.messages) ? newsData.messages : [];
          setNewsCount(rows.length);
        } else {
          setNewsCount(0);
        }

        if (articlesRes.ok) {
          const body = await articlesRes.json().catch(() => ({}));
          const rows = Array.isArray(body.articles) ? body.articles : [];
          const used = Number(body.articleUsed);
          const limit = Number(body.articleLimit) || 10;
          const draftCount = rows.filter(
            (a) => String(a?.status || "") === ARTICLE_STATUS.DRAFT,
          ).length;
          setArticleStats({
            used: Number.isFinite(used) ? used : rows.length,
            limit,
            draftCount,
          });
        } else {
          setArticleStats((prev) => ({ ...prev, used: 0 }));
        }
      } catch {
        if (!cancelled) {
          setNewsCount((n) => (n == null ? 0 : n));
          setArticleStats((prev) =>
            prev.used == null ? { ...prev, used: 0 } : prev,
          );
        }
      }
    }

    void loadCounters();
    return () => {
      cancelled = true;
    };
  }, [eventId]);

  const selectTab = useCallback(
    (next) => {
      const id = parseLandingJournalTab(`#${next}`);
      setTab(id);
      onTabChange?.(id);
      if (typeof window === "undefined") return;
      const url = new URL(window.location.href);
      // Nettoie tout hash dupliqué.
      url.hash = id;
      window.history.replaceState(null, "", `${url.pathname}${url.search}#${id}`);
    },
    [onTabChange],
  );

  const handleNewsCount = useCallback((count) => {
    // Uniquement des valeurs fiables post-chargement (jamais un flash 0 parasite).
    if (typeof count !== "number" || !Number.isFinite(count)) return;
    setNewsCount(Math.max(0, count));
  }, []);

  const handleArticleStats = useCallback((stats) => {
    if (!stats || typeof stats !== "object") return;
    const used = Number(stats.used);
    if (!Number.isFinite(used)) return;
    const limit = Number(stats.limit);
    const draftCount = Number(stats.draftCount);
    setArticleStats({
      used: Math.max(0, used),
      limit: Number.isFinite(limit) && limit > 0 ? limit : 10,
      draftCount: Number.isFinite(draftCount) ? Math.max(0, draftCount) : 0,
    });
  }, []);

  const momentsCount = photos.length;
  /** Ordre aligné sur LANDING_JOURNAL_TABS : Articles → Actualités → Moments. */
  const counters = useMemo(
    () => [
      {
        id: "articles",
        label: "Articles",
        value: articleStats.used,
        tone: "blue",
      },
      {
        id: "actualites",
        label: "Actualités",
        value: newsCount,
        tone: "purple",
      },
      {
        id: "moments",
        label: "Moments",
        value: momentsCount,
        tone: "green",
      },
    ],
    [articleStats.used, momentsCount, newsCount],
  );

  const primary = btnPrimaryStyle || {
    padding: "0.5rem 0.95rem",
    borderRadius: 10,
    border: "none",
    background: LANDING_ADMIN_PURPLE,
    color: "#fff",
    fontWeight: 700,
    fontSize: "0.88rem",
    fontFamily: "inherit",
  };
  const secondary = btnSecondaryStyle || {
    padding: "0.45rem 0.8rem",
    borderRadius: 10,
    border: `1px solid ${LANDING_ADMIN_PURPLE_BORDER}`,
    background: "#fff",
    color: "#334155",
    fontWeight: 650,
    fontSize: "0.84rem",
    fontFamily: "inherit",
  };

  const atArticleLimit =
    typeof articleStats.used === "number" &&
    articleStats.used >= articleStats.limit;

  return (
    <div data-testid="landing-journal-workspace" className="ljw">
      <div className="ljw-hero" style={landingAdminCardStyle}>
        <div className="ljw-hero-top">
          <div className="ljw-hero-title">
            <div className="ljw-hero-icon" aria-hidden>
              ☰
            </div>
            <div>
              <h2>Journal</h2>
              <p>
                Gérez et publiez les contenus de votre événement : articles,
                actualités et Moments.
              </p>
            </div>
          </div>
        </div>

        <div className="ljw-counters" data-testid="landing-journal-counters">
          {counters.map((c) => {
            const active = tab === c.id;
            return (
              <button
                key={c.id}
                type="button"
                className={
                  active
                    ? `ljw-counter ljw-counter--${c.tone} ljw-counter--active`
                    : `ljw-counter ljw-counter--${c.tone}`
                }
                onClick={() => selectTab(c.id)}
                aria-pressed={active}
                data-testid={`landing-journal-counter-${c.id}`}
                data-count-ready={c.value == null ? "false" : "true"}
                data-active={active ? "true" : "false"}
              >
                <span className="ljw-counter-label">{c.label}</span>
                <span className="ljw-counter-value">
                  {c.value == null ? "—" : c.value}
                </span>
              </button>
            );
          })}
        </div>

        <div className="ljw-tabs-row">
          <div
            className="ljw-tabs"
            role="tablist"
            aria-label="Navigation éditoriale du Journal"
          >
            {LANDING_JOURNAL_TABS.map((t) => {
              const active = tab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  data-testid={`landing-journal-tab-${t.id}`}
                  className={active ? "ljw-tab ljw-tab--active" : "ljw-tab"}
                  onClick={() => selectTab(t.id)}
                >
                  {t.label}
                </button>
              );
            })}
          </div>
          <div className="ljw-tabs-action">
            {tab === "articles" ? (
              atArticleLimit ? (
                <button
                  type="button"
                  disabled
                  style={{ ...primary, opacity: 0.55, cursor: "not-allowed" }}
                >
                  + Nouvel article
                </button>
              ) : (
                <Link
                  href={`/admin/events/${encodeURIComponent(eventId)}/articles/new`}
                  style={{
                    ...primary,
                    textDecoration: "none",
                    display: "inline-flex",
                    alignItems: "center",
                  }}
                  data-testid="articles-write-link"
                >
                  + Nouvel article
                </Link>
              )
            ) : null}
          </div>
        </div>

        <div className="ljw-panel" data-active-tab={tab}>
          {/* Panneaux gardés montés : pas de remount → compteurs et scroll stables. */}
          <div
            hidden={tab !== "articles"}
            aria-hidden={tab !== "articles"}
            data-testid="landing-journal-panel-articles"
          >
            <ArticlesAdminPanel
              eventId={eventId}
              onToast={onToast}
              variant="editorial"
              hideChrome
              createControl="none"
              enableHashScroll={false}
              btnPrimaryStyle={primary}
              btnSecondaryStyle={secondary}
              hintStyle={hintStyle}
              onStats={handleArticleStats}
            />
          </div>
          <div
            hidden={tab === "articles"}
            aria-hidden={tab === "articles"}
            data-testid="landing-journal-panel-feed"
          >
            <LandingFeedAdminPanel
              eventId={eventId}
              photos={photos}
              photosMax={photosMax}
              photoBusy={photoBusy}
              onAddPhotos={onAddPhotos}
              onRemovePhoto={onRemovePhoto}
              onPhotoCaptionSaved={onPhotoCaptionSaved}
              closedPolls={closedPolls}
              onToast={onToast}
              onChanged={onChanged}
              cardStyle={{
                background: "transparent",
                border: "none",
                boxShadow: "none",
                padding: 0,
              }}
              btnPrimaryStyle={primary}
              btnSecondaryStyle={secondary}
              hintStyle={hintStyle}
              panelMode="journal"
              journalTab={tab === "moments" ? "moments" : "actualites"}
              composeDefaultCollapsed
              hideArticles
              hideResults
              onNewsCount={handleNewsCount}
            />
          </div>
        </div>
      </div>

      <section style={landingAdminCardStyle}>
        <h3
          style={{
            margin: "0 0 0.45rem",
            fontSize: "0.95rem",
            fontWeight: 800,
            color: "#0f172a",
          }}
        >
          Après l&apos;événement
        </h3>
        <p
          style={{
            ...(hintStyle || {}),
            margin: "0 0 0.75rem",
            color: "#64748b",
            fontSize: "0.88rem",
          }}
        >
          Conservation des photos Moments dans le fil public une fois
          l&apos;événement terminé.
        </p>
        <label
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "0.5rem",
            fontSize: "0.9rem",
            color: "#334155",
            cursor: "pointer",
            fontWeight: 600,
          }}
        >
          <input
            type="checkbox"
            checked={Boolean(keepPhotosAfter)}
            onChange={(e) => onKeepPhotosAfterChange(e.target.checked)}
          />
          Conserver les photos (Moments)
        </label>
      </section>

      <style>{`
        .ljw { display: flex; flex-direction: column; gap: 1rem; }
        .ljw-hero-top { margin-bottom: 1rem; }
        .ljw-hero-title {
          display: flex;
          gap: 0.85rem;
          align-items: flex-start;
        }
        .ljw-hero-icon {
          width: 2.75rem;
          height: 2.75rem;
          border-radius: 12px;
          display: grid;
          place-items: center;
          background: ${LANDING_ADMIN_PURPLE_SOFT};
          color: ${LANDING_ADMIN_PURPLE};
          font-weight: 800;
          flex: 0 0 auto;
        }
        .ljw-hero h2 {
          margin: 0;
          font-size: 1.45rem;
          font-weight: 800;
          letter-spacing: -0.02em;
        }
        .ljw-hero p {
          margin: 0.3rem 0 0;
          color: #64748b;
          font-size: 0.92rem;
          line-height: 1.45;
        }
        .ljw-counters {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 0.75rem;
          margin-bottom: 1.1rem;
        }
        .ljw-counter {
          text-align: left;
          border: 1px solid #ebe6f5;
          background: #faf8ff;
          border-radius: 12px;
          padding: 0.85rem 1rem;
          cursor: pointer;
          font-family: inherit;
        }
        .ljw-counter-label {
          display: block;
          font-size: 0.78rem;
          font-weight: 700;
          color: #64748b;
          margin-bottom: 0.25rem;
        }
        .ljw-counter-value {
          font-size: 1.55rem;
          font-weight: 800;
          letter-spacing: -0.03em;
          color: #0f172a;
        }
        .ljw-counter--purple { border-color: #ddd6fe; background: #f5f3ff; }
        .ljw-counter--blue { border-color: #bfdbfe; background: #eff6ff; }
        .ljw-counter--green { border-color: #a7f3d0; background: #ecfdf5; }
        .ljw-counter--active {
          box-shadow: 0 0 0 2px ${LANDING_ADMIN_PURPLE};
          border-color: ${LANDING_ADMIN_PURPLE_BORDER};
        }
        .ljw-tabs-row {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          justify-content: space-between;
          gap: 0.75rem;
          border-bottom: 1px solid #ebe6f5;
          margin-bottom: 1rem;
          padding-bottom: 0;
        }
        .ljw-tabs { display: flex; gap: 0.15rem; flex-wrap: wrap; }
        .ljw-tab {
          border: none;
          background: transparent;
          padding: 0.7rem 0.95rem;
          font-size: 0.92rem;
          font-weight: 650;
          color: #64748b;
          cursor: pointer;
          font-family: inherit;
          border-bottom: 2px solid transparent;
          margin-bottom: -1px;
        }
        .ljw-tab--active {
          color: ${LANDING_ADMIN_PURPLE};
          font-weight: 800;
          border-bottom-color: ${LANDING_ADMIN_PURPLE};
        }
        .ljw-tabs-action { padding-bottom: 0.45rem; }
        @media (max-width: 700px) {
          .ljw-counters { grid-template-columns: 1fr; }
        }
      `}</style>
    </div>
  );
}
