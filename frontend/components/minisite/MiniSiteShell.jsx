"use client";

import Link from "next/link";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { EventLandingNav } from "@/components/event/EventLandingNav";
import { MiniSiteCompactBanner } from "@/components/minisite/MiniSiteCompactBanner";
import { readDiscoverReturnHref } from "@/lib/discoverReturn";
import {
  miniSiteTabHref,
  resolveMiniSiteAccent,
  resolveVisibleMiniSiteTabs,
} from "@/lib/miniSiteUi";
import { marketingContentMaxWidth } from "@/lib/marketingLayout";

const MS_TABS_DESKTOP_MQ = "(min-width: 900px)";

/**
 * Shell commun du mini-site — Accueil / Participer + onglets facultatifs activés.
 * Bandeau compact sous la nav sur toutes les pages hors Accueil.
 * Ordre max : Accueil / Participer / Résultats / Journal / Échanges / Galerie / À propos.
 * Nav mobile : scroll horizontal + colonnes flèches dédiées (sans superposition)
 * si overflow + onglet actif visible.
 * @param {{
 *   slug: string;
 *   activeTab: "accueil" | "participer" | "resultats" | string;
 *   primaryColor?: string | null;
 *   tabs?: unknown;
 *   landingPayload?: Record<string, unknown> | null;
 *   children: import("react").ReactNode;
 * }} props
 */
export function MiniSiteShell({
  slug,
  activeTab,
  primaryColor,
  tabs,
  landingPayload = null,
  children,
}) {
  const accent = resolveMiniSiteAccent(primaryColor);
  const visibleTabs = resolveVisibleMiniSiteTabs(
    /** @type {any} */ (tabs),
  );
  const showCompactBanner = activeTab !== "accueil";
  const tabsNavRef = useRef(/** @type {HTMLElement | null} */ (null));
  const activeTabRef = useRef(/** @type {HTMLElement | null} */ (null));
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);
  // Même href pour le lien haut et le pied — snapshot lu à l’ouverture du mini-site.
  const [discoverReturnHref, setDiscoverReturnHref] = useState("/discover");

  useLayoutEffect(() => {
    setDiscoverReturnHref(readDiscoverReturnHref());
  }, []);

  const updateScrollHints = useCallback(() => {
    const nav = tabsNavRef.current;
    if (!nav || typeof window === "undefined") {
      setCanScrollLeft(false);
      setCanScrollRight(false);
      return;
    }
    if (window.matchMedia(MS_TABS_DESKTOP_MQ).matches) {
      setCanScrollLeft(false);
      setCanScrollRight(false);
      return;
    }
    const maxScroll = nav.scrollWidth - nav.clientWidth;
    if (maxScroll <= 2) {
      setCanScrollLeft(false);
      setCanScrollRight(false);
      return;
    }
    setCanScrollLeft(nav.scrollLeft > 2);
    setCanScrollRight(nav.scrollLeft < maxScroll - 2);
  }, []);

  const scrollTabsBy = useCallback(
    (direction) => {
      const nav = tabsNavRef.current;
      if (!nav) return;
      const delta = Math.max(140, Math.round(nav.clientWidth * 0.7));
      nav.scrollBy({ left: direction * delta, behavior: "smooth" });
      window.setTimeout(updateScrollHints, 220);
    },
    [updateScrollHints],
  );

  useEffect(() => {
    const nav = tabsNavRef.current;
    const activeEl = activeTabRef.current;
    if (!nav || typeof window === "undefined") return undefined;

    const desktop = window.matchMedia(MS_TABS_DESKTOP_MQ);
    if (!desktop.matches && activeEl) {
      activeEl.scrollIntoView({
        behavior: "smooth",
        inline: "center",
        block: "nearest",
      });
    }

    const onScroll = () => updateScrollHints();
    const onResize = () => updateScrollHints();
    nav.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onResize);
    const ro =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(() => updateScrollHints())
        : null;
    ro?.observe(nav);

    const t = window.setTimeout(updateScrollHints, 80);
    const t2 = window.setTimeout(updateScrollHints, 320);

    return () => {
      nav.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onResize);
      ro?.disconnect();
      window.clearTimeout(t);
      window.clearTimeout(t2);
    };
  }, [activeTab, visibleTabs.length, updateScrollHints]);

  return (
    <main
      className="ms-shell"
      style={{
        minHeight: "100vh",
        background:
          "linear-gradient(180deg, #f8fafc 0%, #eef2f7 42%, #f8fafc 100%)",
        fontFamily:
          '"Segoe UI", "Helvetica Neue", ui-sans-serif, system-ui, sans-serif',
        color: "#0f172a",
        ["--ms-accent"]: accent,
      }}
    >
      <style>{`
        .ms-shell { -webkit-font-smoothing: antialiased; }
        .ms-tabs-wrap {
          display: flex;
          align-items: stretch;
          border-bottom: 1px solid rgba(15, 23, 42, 0.08);
          background: rgba(255,255,255,0.72);
          backdrop-filter: blur(10px);
        }
        .ms-tabs {
          display: block;
          flex: 1 1 auto;
          min-width: 0;
          overflow-x: auto;
          -webkit-overflow-scrolling: touch;
          overscroll-behavior-x: contain;
          scroll-snap-type: x proximity;
          scrollbar-width: none;
        }
        .ms-tabs::-webkit-scrollbar { display: none; }
        .ms-tabs-track {
          display: flex;
          gap: 0.15rem;
          width: max-content;
          min-width: 100%;
          max-width: ${marketingContentMaxWidth()};
          margin: 0 auto;
          padding: 0 0.5rem;
          box-sizing: border-box;
        }
        .ms-tabs-arrow {
          display: none;
          flex: 0 0 2.35rem;
          width: 2.35rem;
          align-self: stretch;
          border: none;
          border-radius: 0;
          background: rgba(226, 232, 240, 0.92);
          color: #334155;
          font-size: 1.15rem;
          line-height: 1;
          cursor: pointer;
          align-items: center;
          justify-content: center;
          padding: 0;
          box-shadow: none;
          z-index: 1;
        }
        .ms-tabs-arrow--left {
          border-right: 1px solid rgba(15, 23, 42, 0.08);
        }
        .ms-tabs-arrow--right {
          border-left: 1px solid rgba(15, 23, 42, 0.08);
        }
        .ms-tabs-arrow:active { background: rgba(203, 213, 225, 0.95); }
        @media (max-width: 899px) {
          .ms-tabs-arrow { display: inline-flex; }
        }
        @media (min-width: 900px) {
          .ms-tabs-wrap { display: block; }
          .ms-tabs {
            overflow-x: visible;
            scroll-snap-type: none;
          }
          .ms-tabs-track {
            width: 100%;
          }
          .ms-tabs-arrow { display: none !important; }
        }
        .ms-tab {
          flex: 0 0 auto;
          padding: 0.85rem 1.1rem;
          font-size: 0.92rem;
          font-weight: 650;
          color: #64748b;
          text-decoration: none;
          border-bottom: 2px solid transparent;
          transition: color 0.15s ease, border-color 0.15s ease;
          scroll-snap-align: center;
          white-space: nowrap;
        }
        .ms-tab:hover { color: #0f172a; }
        .ms-tab--active {
          color: var(--ms-accent, #0f766e);
          border-bottom-color: var(--ms-accent, #0f766e);
        }
        .ms-footer-brand {
          margin-top: 2.5rem;
          padding: 1.5rem 0 2.25rem;
          text-align: center;
          font-size: 0.82rem;
          color: #94a3b8;
        }
        .ms-footer-brand a {
          color: #64748b;
          font-weight: 700;
          text-decoration: none;
        }
        .ms-footer-brand a:hover { color: var(--ms-accent, #0f766e); }
        .ms-footer-discover {
          display: block;
          margin: 0 auto 0.65rem;
          color: #94a3b8;
          font-weight: 650;
          font-size: 0.8rem;
          text-decoration: none;
        }
        .ms-footer-discover:hover {
          color: var(--ms-accent, #0f766e);
          text-decoration: underline;
          text-underline-offset: 2px;
        }
        .ms-discover-back {
          display: block;
          max-width: ${marketingContentMaxWidth()};
          margin: 0 auto;
          padding: 0.65rem 1rem 0.55rem;
          box-sizing: border-box;
          color: #64748b;
          font-size: 0.88rem;
          font-weight: 650;
          text-decoration: none;
          line-height: 1.3;
        }
        .ms-discover-back:hover {
          color: var(--ms-accent, #0f766e);
          text-decoration: underline;
          text-underline-offset: 2px;
        }
        @media (max-width: 719px) {
          .ms-discover-back {
            padding: 0.55rem 0.85rem 0.45rem;
            font-size: 0.84rem;
          }
        }
      `}</style>

      <EventLandingNav />

      <div className="ms-tabs-wrap">
        {canScrollLeft ? (
          <button
            type="button"
            className="ms-tabs-arrow ms-tabs-arrow--left"
            aria-label="Onglets précédents"
            onClick={() => scrollTabsBy(-1)}
          >
            ‹
          </button>
        ) : null}
        <nav
          ref={tabsNavRef}
          className="ms-tabs"
          aria-label="Navigation du mini-site"
          style={{
            padding: `0 max(0px, calc((100% - ${marketingContentMaxWidth()}) / 2))`,
          }}
        >
          <div className="ms-tabs-track">
            {visibleTabs.map((tab) => {
              const active = tab.id === activeTab;
              return (
                <Link
                  key={tab.id}
                  ref={active ? activeTabRef : undefined}
                  href={miniSiteTabHref(slug, tab.hrefSuffix)}
                  className={active ? "ms-tab ms-tab--active" : "ms-tab"}
                  aria-current={active ? "page" : undefined}
                >
                  {tab.label}
                </Link>
              );
            })}
          </div>
        </nav>
        {canScrollRight ? (
          <button
            type="button"
            className="ms-tabs-arrow ms-tabs-arrow--right"
            aria-label="Onglets suivants"
            onClick={() => scrollTabsBy(1)}
          >
            ›
          </button>
        ) : null}
      </div>

      <Link
        href={discoverReturnHref}
        prefetch={false}
        className="ms-discover-back"
        data-testid="ms-discover-back"
      >
        ← Retour aux événements
      </Link>

      {showCompactBanner ? (
        <MiniSiteCompactBanner payload={landingPayload} />
      ) : null}

      {children}

      <footer className="ms-footer-brand">
        <Link
          href={discoverReturnHref}
          prefetch={false}
          className="ms-footer-discover"
          data-testid="ms-footer-discover"
        >
          Tous les événements
        </Link>
        Propulsé par{" "}
        <Link href="/" prefetch={false}>
          AVOTE
        </Link>
      </footer>
    </main>
  );
}
