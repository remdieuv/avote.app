"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { EventLandingNav } from "@/components/event/EventLandingNav";
import { MiniSiteCompactBanner } from "@/components/minisite/MiniSiteCompactBanner";
import {
  miniSiteTabHref,
  resolveMiniSiteAccent,
  resolveVisibleMiniSiteTabs,
} from "@/lib/miniSiteUi";
import { marketingContentMaxWidth } from "@/lib/marketingLayout";

/**
 * Shell commun du mini-site — Accueil / Participer + onglets facultatifs activés.
 * Bandeau compact sous la nav sur toutes les pages hors Accueil.
 * Pas d’onglet À propos (Lot 5), même grisé.
 * Nav mobile : scroll horizontal + onglet actif ramené dans le viewport.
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

  useEffect(() => {
    const nav = tabsNavRef.current;
    const activeEl = activeTabRef.current;
    if (!nav || !activeEl || typeof window === "undefined") return;

    const desktop = window.matchMedia("(min-width: 900px)");
    if (desktop.matches) return;

    activeEl.scrollIntoView({
      behavior: "smooth",
      inline: "center",
      block: "nearest",
    });
  }, [activeTab, visibleTabs.length]);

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
        .ms-tabs {
          display: block;
          overflow-x: auto;
          -webkit-overflow-scrolling: touch;
          overscroll-behavior-x: contain;
          scroll-snap-type: x proximity;
          scrollbar-width: none;
          border-bottom: 1px solid rgba(15, 23, 42, 0.08);
          background: rgba(255,255,255,0.72);
          backdrop-filter: blur(10px);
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
        @media (max-width: 899px) {
          .ms-tabs {
            mask-image: linear-gradient(
              90deg,
              transparent 0,
              #000 0.85rem,
              #000 calc(100% - 0.85rem),
              transparent 100%
            );
          }
          .ms-tabs-track {
            padding-inline: 0.85rem 1.25rem;
          }
        }
        @media (min-width: 900px) {
          .ms-tabs {
            overflow-x: visible;
            scroll-snap-type: none;
            mask-image: none;
          }
          .ms-tabs-track {
            width: 100%;
          }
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
      `}</style>

      <EventLandingNav />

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

      {showCompactBanner ? (
        <MiniSiteCompactBanner payload={landingPayload} />
      ) : null}

      {children}

      <footer className="ms-footer-brand">
        Propulsé par{" "}
        <Link href="/" prefetch={false}>
          AVOTE
        </Link>
      </footer>
    </main>
  );
}
