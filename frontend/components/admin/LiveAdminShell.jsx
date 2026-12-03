"use client";

import Link from "next/link";
import {
  LIVE_ADMIN_SECTIONS,
  parseLiveAdminSection,
} from "@/lib/liveAdminSections";
import {
  LIVE_ADMIN_BLUE,
  LIVE_ADMIN_BLUE_BORDER,
  LIVE_ADMIN_BLUE_SOFT,
  LIVE_ADMIN_PAGE_BG,
  LIVE_ADMIN_SIDEBAR_BG,
  LIVE_ADMIN_SIDEBAR_WIDTH,
  LIVE_ADMIN_SUCCESS,
  liveAdminShellInnerStyle,
} from "@/lib/liveAdminTheme";

/**
 * Shell admin salle live Lot 2 — pleine largeur, sidebar, en-tête compact.
 * @param {{
 *   eventId: string;
 *   eventTitle?: string;
 *   logoUrl?: string | null;
 *   section: string;
 *   onSectionChange: (id: string) => void;
 *   headerSwitch?: import("react").ReactNode;
 *   publicPath?: string | null;
 *   sectionActions?: import("react").ReactNode;
 *   children: import("react").ReactNode;
 * }} props
 */
export function LiveAdminShell({
  eventId,
  eventTitle = "",
  logoUrl = null,
  section,
  onSectionChange,
  headerSwitch,
  publicPath,
  sectionActions = null,
  children,
}) {
  const active = parseLiveAdminSection(section);
  const meta =
    LIVE_ADMIN_SECTIONS.find((s) => s.id === active) || LIVE_ADMIN_SECTIONS[0];
  const title =
    typeof eventTitle === "string" && eventTitle.trim()
      ? eventTitle.trim()
      : "Événement";

  function openPublic() {
    if (!publicPath || typeof window === "undefined") return;
    window.open(
      `${window.location.origin}${publicPath}`,
      "_blank",
      "noopener,noreferrer",
    );
  }

  const viewBtn = (
    <button
      type="button"
      data-testid="live-admin-view-public"
      onClick={() => openPublic()}
      disabled={!publicPath}
      className="live-admin-view-btn"
    >
      Ouvrir la salle publiée ↗
    </button>
  );

  return (
    <div
      className="live-admin-shell"
      data-testid="live-admin-shell"
      data-section={active}
    >
      <div className="live-admin-shell-inner" style={liveAdminShellInnerStyle()}>
        <header className="live-admin-topbar" data-testid="live-admin-topbar">
          <div className="live-admin-topbar-left">
            <Link href="/admin/events" className="live-admin-back">
              ← Retour aux événements
            </Link>
            <div className="live-admin-topbar-title-row">
              <h1 className="live-admin-event-title">{title}</h1>
              {headerSwitch}
            </div>
          </div>
          <div className="live-admin-topbar-right">{viewBtn}</div>
        </header>

        <div className="live-admin-mobile-nav" data-testid="live-admin-mobile-nav">
          <label htmlFor={`live-admin-section-${eventId || "x"}`}>
            Rubrique
          </label>
          <select
            id={`live-admin-section-${eventId || "x"}`}
            value={active}
            onChange={(e) => onSectionChange(e.target.value)}
          >
            {LIVE_ADMIN_SECTIONS.map((s) => (
              <option key={s.id} value={s.id}>
                {s.icon} {s.label}
              </option>
            ))}
          </select>
        </div>

        <div className="live-admin-layout">
          <aside
            className="live-admin-sidebar"
            aria-label="Rubriques de la salle live"
            data-testid="live-admin-sidebar"
          >
            <div className="live-admin-event-card">
              <div className="live-admin-event-card-media">
                {logoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={logoUrl} alt="" />
                ) : (
                  <div className="live-admin-event-card-fallback" aria-hidden />
                )}
              </div>
              <div className="live-admin-event-card-body">
                <p className="live-admin-event-card-name">{title}</p>
                <p className="live-admin-event-card-status live-admin-event-card-status--on">
                  <span className="live-admin-status-dot" aria-hidden />
                  Salle live
                  {publicPath ? (
                    <button
                      type="button"
                      className="live-admin-status-ext"
                      onClick={() => openPublic()}
                      title="Ouvrir la salle publiée"
                      aria-label="Ouvrir la salle publiée"
                    >
                      ↗
                    </button>
                  ) : null}
                </p>
              </div>
            </div>

            <p className="live-admin-nav-eyebrow">Configuration de la salle</p>
            <nav>
              <ul className="live-admin-nav-list">
                {LIVE_ADMIN_SECTIONS.map((s) => {
                  const isActive = s.id === active;
                  return (
                    <li key={s.id}>
                      <button
                        type="button"
                        data-testid={`live-admin-nav-${s.id}`}
                        aria-current={isActive ? "page" : undefined}
                        onClick={() => onSectionChange(s.id)}
                        className={
                          isActive
                            ? "live-admin-nav-item live-admin-nav-item--active"
                            : "live-admin-nav-item"
                        }
                      >
                        <span className="live-admin-nav-icon" aria-hidden>
                          {s.icon}
                        </span>
                        <span className="live-admin-nav-label">{s.label}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </nav>
          </aside>

          <div className="live-admin-main" data-testid="live-admin-main">
            <div className="live-admin-section-intro">
              <div className="live-admin-section-intro-text">
                <div className="live-admin-section-icon" aria-hidden>
                  {meta.icon}
                </div>
                <div>
                  <h2>{meta.label}</h2>
                  <p>{meta.description}</p>
                </div>
              </div>
              <div className="live-admin-section-intro-actions">
                {sectionActions}
                {viewBtn}
              </div>
            </div>
            <div className="live-admin-section-body">{children}</div>
          </div>
        </div>
      </div>

      <style>{`
        .live-admin-shell {
          min-height: 100vh;
          background: ${LIVE_ADMIN_PAGE_BG};
          font-family: ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", sans-serif;
          color: #0f172a;
          line-height: 1.5;
          box-sizing: border-box;
        }
        .live-admin-topbar {
          display: flex;
          flex-wrap: wrap;
          align-items: flex-start;
          justify-content: space-between;
          gap: 0.85rem 1.25rem;
          padding: 1rem 0 1.1rem;
          border-bottom: 1px solid #e2e8f0;
          margin-bottom: 1.15rem;
        }
        .live-admin-back {
          display: inline-block;
          font-size: 0.84rem;
          font-weight: 600;
          color: #64748b;
          text-decoration: none;
          margin-bottom: 0.35rem;
        }
        .live-admin-back:hover { color: ${LIVE_ADMIN_BLUE}; }
        .live-admin-topbar-title-row {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: 0.65rem 1rem;
        }
        .live-admin-event-title {
          margin: 0;
          font-size: clamp(1.15rem, 2.2vw, 1.4rem);
          font-weight: 800;
          letter-spacing: -0.02em;
          color: #0f172a;
        }
        .live-admin-view-btn {
          display: inline-flex;
          align-items: center;
          gap: 0.35rem;
          padding: 0.55rem 0.95rem;
          font-size: 0.88rem;
          font-weight: 700;
          font-family: inherit;
          border-radius: 10px;
          border: 1px solid ${LIVE_ADMIN_BLUE_BORDER};
          background: #fff;
          color: ${LIVE_ADMIN_BLUE};
          cursor: pointer;
        }
        .live-admin-view-btn:disabled {
          opacity: 0.55;
          cursor: not-allowed;
        }
        .live-admin-view-btn:not(:disabled):hover {
          background: ${LIVE_ADMIN_BLUE_SOFT};
        }
        .live-admin-layout {
          display: grid;
          grid-template-columns: ${LIVE_ADMIN_SIDEBAR_WIDTH} minmax(0, 1fr);
          gap: 1.35rem;
          align-items: start;
        }
        .live-admin-sidebar {
          position: sticky;
          top: 0.75rem;
          max-height: calc(100vh - 1.5rem);
          overflow: auto;
          padding: 0.85rem 0.75rem 1rem;
          border-radius: 16px;
          border: 1px solid #e2e8f0;
          background: ${LIVE_ADMIN_SIDEBAR_BG};
          box-sizing: border-box;
        }
        .live-admin-event-card {
          display: grid;
          grid-template-columns: 3.25rem minmax(0, 1fr);
          gap: 0.65rem;
          align-items: center;
          padding: 0.55rem;
          margin-bottom: 1rem;
          border-radius: 12px;
          background: #fff;
          border: 1px solid #e8eef7;
        }
        .live-admin-event-card-media {
          width: 3.25rem;
          height: 3.25rem;
          border-radius: 10px;
          overflow: hidden;
          background: #dbeafe;
        }
        .live-admin-event-card-media img {
          width: 100%;
          height: 100%;
          object-fit: contain;
          display: block;
          background: #fff;
        }
        .live-admin-event-card-fallback {
          width: 100%;
          height: 100%;
          background: linear-gradient(135deg, #bfdbfe, #93c5fd);
        }
        .live-admin-event-card-name {
          margin: 0;
          font-size: 0.82rem;
          font-weight: 750;
          color: #0f172a;
          line-height: 1.3;
        }
        .live-admin-event-card-status {
          margin: 0.25rem 0 0;
          display: inline-flex;
          align-items: center;
          gap: 0.35rem;
          font-size: 0.72rem;
          font-weight: 650;
          color: #64748b;
        }
        .live-admin-event-card-status--on { color: ${LIVE_ADMIN_SUCCESS}; }
        .live-admin-status-dot {
          width: 0.45rem;
          height: 0.45rem;
          border-radius: 999px;
          background: currentColor;
          flex: 0 0 auto;
        }
        .live-admin-status-ext {
          border: none;
          background: transparent;
          color: #94a3b8;
          cursor: pointer;
          font-size: 0.78rem;
          padding: 0 0.1rem;
          font-family: inherit;
        }
        .live-admin-nav-eyebrow {
          margin: 0 0 0.45rem;
          padding: 0 0.35rem;
          font-size: 0.65rem;
          font-weight: 800;
          letter-spacing: 0.08em;
          text-transform: uppercase;
          color: #94a3b8;
        }
        .live-admin-nav-list {
          list-style: none;
          margin: 0;
          padding: 0;
          display: flex;
          flex-direction: column;
          gap: 0.15rem;
        }
        .live-admin-nav-item {
          position: relative;
          display: flex;
          align-items: center;
          gap: 0.6rem;
          width: 100%;
          text-align: left;
          border: none;
          background: transparent;
          border-radius: 10px;
          padding: 0.62rem 0.7rem;
          cursor: pointer;
          color: #475569;
          font-size: 0.88rem;
          font-weight: 650;
          font-family: inherit;
          box-sizing: border-box;
        }
        .live-admin-nav-item:hover {
          background: #fff;
          color: #0f172a;
        }
        .live-admin-nav-item--active {
          background: ${LIVE_ADMIN_BLUE_SOFT} !important;
          color: ${LIVE_ADMIN_BLUE} !important;
          font-weight: 750;
        }
        .live-admin-nav-item--active::before {
          content: "";
          position: absolute;
          left: 0;
          top: 0.45rem;
          bottom: 0.45rem;
          width: 3px;
          border-radius: 999px;
          background: ${LIVE_ADMIN_BLUE};
        }
        .live-admin-nav-icon {
          flex: 0 0 auto;
          width: 1.25rem;
          text-align: center;
          font-size: 0.95rem;
          line-height: 1;
          opacity: 0.9;
        }
        .live-admin-main { min-width: 0; }
        .live-admin-section-intro {
          display: flex;
          flex-wrap: wrap;
          align-items: flex-start;
          justify-content: space-between;
          gap: 0.85rem 1rem;
          margin-bottom: 1.15rem;
        }
        .live-admin-section-intro-text {
          display: flex;
          gap: 0.85rem;
          align-items: flex-start;
          min-width: 0;
          flex: 1 1 18rem;
        }
        .live-admin-section-icon {
          flex: 0 0 auto;
          width: 2.75rem;
          height: 2.75rem;
          border-radius: 12px;
          display: grid;
          place-items: center;
          background: ${LIVE_ADMIN_BLUE_SOFT};
          color: ${LIVE_ADMIN_BLUE};
          font-size: 1.15rem;
          font-weight: 700;
        }
        .live-admin-section-intro h2 {
          margin: 0;
          font-size: 1.45rem;
          font-weight: 800;
          letter-spacing: -0.02em;
          color: #0f172a;
        }
        .live-admin-section-intro p {
          margin: 0.3rem 0 0;
          font-size: 0.92rem;
          color: #64748b;
          line-height: 1.45;
          max-width: 40rem;
        }
        .live-admin-section-intro-actions {
          display: flex;
          flex-wrap: wrap;
          gap: 0.5rem;
          align-items: center;
        }
        .live-admin-section-body {
          display: flex;
          flex-direction: column;
          gap: 1rem;
          min-width: 0;
        }
        .live-admin-section-body > section > h2 {
          font-size: 1.05rem !important;
          font-weight: 800 !important;
          letter-spacing: -0.01em !important;
          text-transform: none !important;
          color: #0f172a !important;
        }
        .live-admin-section-body > section {
          border-color: #e2e8f0 !important;
          box-shadow: 0 1px 2px rgba(15, 23, 42, 0.04) !important;
        }
        .live-admin-fields-grid {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 1rem 1.35rem;
        }
        @media (max-width: 900px) {
          .live-admin-fields-grid {
            grid-template-columns: 1fr;
          }
        }
        .live-admin-mobile-nav {
          display: none;
          margin: 0 0 1rem;
        }
        .live-admin-mobile-nav label {
          display: block;
          font-size: 0.72rem;
          font-weight: 800;
          letter-spacing: 0.06em;
          text-transform: uppercase;
          color: #64748b;
          margin-bottom: 0.35rem;
        }
        .live-admin-mobile-nav select {
          width: 100%;
          box-sizing: border-box;
          padding: 0.7rem 0.8rem;
          border-radius: 10px;
          border: 1px solid #cbd5e1;
          background: #fff;
          font-size: 0.92rem;
          font-weight: 650;
          color: #0f172a;
          font-family: inherit;
        }
        @media (max-width: 900px) {
          .live-admin-layout {
            grid-template-columns: minmax(0, 1fr);
          }
          .live-admin-sidebar { display: none; }
          .live-admin-mobile-nav { display: block; }
          .live-admin-section-intro-actions .live-admin-view-btn {
            display: none;
          }
        }
        @media (min-width: 901px) {
          .live-admin-topbar-right { display: none; }
        }
      `}</style>
    </div>
  );
}
