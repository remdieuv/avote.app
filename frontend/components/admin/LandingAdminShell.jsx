"use client";

import Link from "next/link";
import {
  LANDING_ADMIN_SECTIONS,
  groupLandingAdminSections,
  parseLandingAdminSection,
} from "@/lib/landingAdminSections";
import {
  EVENT_PAGE_VIEW_CTA,
} from "@/lib/eventPageLabels";
import {
  LANDING_ADMIN_PAGE_BG,
  LANDING_ADMIN_PURPLE,
  LANDING_ADMIN_PURPLE_BORDER,
  LANDING_ADMIN_PURPLE_SOFT,
  LANDING_ADMIN_SIDEBAR_BG,
  LANDING_ADMIN_SIDEBAR_WIDTH,
  LANDING_ADMIN_SUCCESS,
  landingAdminShellInnerStyle,
} from "@/lib/landingAdminTheme";

function LandingQuestionsNavIcon() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden="true"
    >
      <rect
        x="2.2"
        y="2.2"
        width="11.6"
        height="11.6"
        rx="2"
        stroke="currentColor"
        strokeWidth="1.4"
      />
      <path
        d="M5 5.4h6M5 8h6M5 10.6h4"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
    </svg>
  );
}

/**
 * Shell admin mini-site Lot 2 — pleine largeur, sidebar maquette, en-tête compact.
 * @param {{
 *   eventId: string;
 *   eventTitle?: string;
 *   coverUrl?: string | null;
 *   miniSiteActive?: boolean;
 *   section: string;
 *   onSectionChange: (id: string) => void;
 *   headerSwitch?: import("react").ReactNode;
 *   publicPath?: string | null;
 *   hideSectionIntro?: boolean;
 *   sections?: typeof LANDING_ADMIN_SECTIONS;
 *   children: import("react").ReactNode;
 * }} props
 */
export function LandingAdminShell({
  eventId,
  eventTitle = "",
  coverUrl = null,
  miniSiteActive = false,
  section,
  onSectionChange,
  headerSwitch,
  publicPath,
  hideSectionIntro = false,
  sections = LANDING_ADMIN_SECTIONS,
  children,
}) {
  const catalog = Array.isArray(sections) && sections.length
    ? sections
    : LANDING_ADMIN_SECTIONS;
  const navGroups = groupLandingAdminSections(catalog);
  const active = parseLandingAdminSection(section, { sections: catalog });
  const meta =
    catalog.find((s) => s.id === active) ||
    catalog[0] ||
    LANDING_ADMIN_SECTIONS[0];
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
      data-testid="landing-admin-view-public"
      onClick={() => openPublic()}
      disabled={!publicPath}
      className="landing-admin-view-btn"
    >
      {EVENT_PAGE_VIEW_CTA} ↗
    </button>
  );

  return (
    <div
      className="landing-admin-shell"
      data-testid="landing-admin-shell"
      data-section={active}
    >
      <div className="landing-admin-shell-inner" style={landingAdminShellInnerStyle()}>
        <header className="landing-admin-topbar" data-testid="landing-admin-topbar">
          <div className="landing-admin-topbar-left">
            <Link href="/admin/events" className="landing-admin-back">
              ← Retour aux événements
            </Link>
            <div className="landing-admin-topbar-title-row">
              <h1 className="landing-admin-event-title">{title}</h1>
              {headerSwitch}
            </div>
          </div>
          <div className="landing-admin-topbar-right">{viewBtn}</div>
        </header>

        <div className="landing-admin-mobile-nav" data-testid="landing-admin-mobile-nav">
          <label htmlFor={`landing-admin-section-${eventId || "x"}`}>
            Rubrique
          </label>
          <select
            id={`landing-admin-section-${eventId || "x"}`}
            value={active}
            onChange={(e) => onSectionChange(e.target.value)}
          >
            {navGroups.map((group) => (
              <optgroup key={group.id} label={group.label}>
                {group.sections.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.icon} {s.label}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </div>

        <div className="landing-admin-layout">
          <aside
            className="landing-admin-sidebar"
            aria-label="Rubriques d’administration"
            data-testid="landing-admin-sidebar"
          >
            <div className="landing-admin-event-card">
              <div className="landing-admin-event-card-media">
                {coverUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={coverUrl} alt="" />
                ) : (
                  <div className="landing-admin-event-card-fallback" aria-hidden />
                )}
              </div>
              <div className="landing-admin-event-card-body">
                <p className="landing-admin-event-card-name">{title}</p>
                <p
                  className={
                    miniSiteActive
                      ? "landing-admin-event-card-status landing-admin-event-card-status--on"
                      : "landing-admin-event-card-status"
                  }
                >
                  <span className="landing-admin-status-dot" aria-hidden />
                  {miniSiteActive ? "Mini-site activé" : "Mini-site désactivé"}
                  {publicPath ? (
                    <button
                      type="button"
                      className="landing-admin-status-ext"
                      onClick={() => openPublic()}
                      title={EVENT_PAGE_VIEW_CTA}
                      aria-label={EVENT_PAGE_VIEW_CTA}
                    >
                      ↗
                    </button>
                  ) : null}
                </p>
              </div>
            </div>

            <nav aria-label="Rubriques d’administration">
              {navGroups.map((group) => (
                <div
                  key={group.id}
                  className="landing-admin-nav-group"
                  data-testid={`landing-admin-nav-group-${group.id}`}
                >
                  <p className="landing-admin-nav-eyebrow">{group.label}</p>
                  <ul className="landing-admin-nav-list">
                    {group.sections.map((s) => {
                      const isActive = s.id === active;
                      return (
                        <li key={s.id}>
                          <button
                            type="button"
                            data-testid={`landing-admin-nav-${s.id}`}
                            aria-current={isActive ? "page" : undefined}
                            onClick={() => onSectionChange(s.id)}
                            className={
                              isActive
                                ? "landing-admin-nav-item landing-admin-nav-item--active"
                                : "landing-admin-nav-item"
                            }
                          >
                            <span className="landing-admin-nav-icon" aria-hidden>
                              {s.id === "questions" ? <LandingQuestionsNavIcon /> : s.icon}
                            </span>
                            <span className="landing-admin-nav-label">{s.label}</span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ))}
            </nav>
          </aside>

          <div className="landing-admin-main" data-testid="landing-admin-main">
            {!hideSectionIntro ? (
              <div className="landing-admin-section-intro">
                <div className="landing-admin-section-intro-text">
                  <div className="landing-admin-section-icon" aria-hidden>
                    {meta.id === "questions" ? <LandingQuestionsNavIcon /> : meta.icon}
                  </div>
                  <div>
                    <h2>{meta.label}</h2>
                    <p>{meta.description}</p>
                  </div>
                </div>
                <div className="landing-admin-section-intro-actions">
                  {viewBtn}
                </div>
              </div>
            ) : null}
            <div className="landing-admin-section-body">{children}</div>
          </div>
        </div>
      </div>

      <style>{`
        .landing-admin-shell {
          min-height: 100vh;
          background: ${LANDING_ADMIN_PAGE_BG};
          font-family: ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", sans-serif;
          color: #0f172a;
          line-height: 1.5;
          box-sizing: border-box;
        }
        .landing-admin-topbar {
          display: flex;
          flex-wrap: wrap;
          align-items: flex-start;
          justify-content: space-between;
          gap: 0.85rem 1.25rem;
          padding: 1rem 0 1.1rem;
          border-bottom: 1px solid #e8e4f2;
          margin-bottom: 1.15rem;
        }
        .landing-admin-back {
          display: inline-block;
          font-size: 0.84rem;
          font-weight: 600;
          color: #64748b;
          text-decoration: none;
          margin-bottom: 0.35rem;
        }
        .landing-admin-back:hover { color: ${LANDING_ADMIN_PURPLE}; }
        .landing-admin-topbar-title-row {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: 0.65rem 1rem;
        }
        .landing-admin-event-title {
          margin: 0;
          font-size: clamp(1.15rem, 2.2vw, 1.4rem);
          font-weight: 800;
          letter-spacing: -0.02em;
          color: #0f172a;
        }
        .landing-admin-view-btn {
          display: inline-flex;
          align-items: center;
          gap: 0.35rem;
          padding: 0.55rem 0.95rem;
          font-size: 0.88rem;
          font-weight: 700;
          font-family: inherit;
          border-radius: 10px;
          border: 1px solid ${LANDING_ADMIN_PURPLE_BORDER};
          background: #fff;
          color: ${LANDING_ADMIN_PURPLE};
          cursor: pointer;
        }
        .landing-admin-view-btn:disabled {
          opacity: 0.55;
          cursor: not-allowed;
        }
        .landing-admin-view-btn:not(:disabled):hover {
          background: ${LANDING_ADMIN_PURPLE_SOFT};
        }
        .landing-admin-layout {
          display: grid;
          grid-template-columns: ${LANDING_ADMIN_SIDEBAR_WIDTH} minmax(0, 1fr);
          gap: 1.35rem;
          align-items: start;
        }
        .landing-admin-sidebar {
          position: sticky;
          top: 0.75rem;
          max-height: calc(100vh - 1.5rem);
          overflow: auto;
          padding: 0.85rem 0.75rem 1rem;
          border-radius: 16px;
          border: 1px solid #e8e4f2;
          background: ${LANDING_ADMIN_SIDEBAR_BG};
          box-sizing: border-box;
        }
        .landing-admin-event-card {
          display: grid;
          grid-template-columns: 3.25rem minmax(0, 1fr);
          gap: 0.65rem;
          align-items: center;
          padding: 0.55rem;
          margin-bottom: 1rem;
          border-radius: 12px;
          background: #fff;
          border: 1px solid #ebe6f5;
        }
        .landing-admin-event-card-media {
          width: 3.25rem;
          height: 3.25rem;
          border-radius: 10px;
          overflow: hidden;
          background: #ede9fe;
        }
        .landing-admin-event-card-media img {
          width: 100%;
          height: 100%;
          object-fit: cover;
          display: block;
        }
        .landing-admin-event-card-fallback {
          width: 100%;
          height: 100%;
          background: linear-gradient(135deg, #ddd6fe, #c4b5fd);
        }
        .landing-admin-event-card-name {
          margin: 0;
          font-size: 0.82rem;
          font-weight: 750;
          color: #0f172a;
          line-height: 1.3;
        }
        .landing-admin-event-card-status {
          margin: 0.25rem 0 0;
          display: inline-flex;
          align-items: center;
          gap: 0.35rem;
          font-size: 0.72rem;
          font-weight: 650;
          color: #b45309;
        }
        .landing-admin-event-card-status--on { color: ${LANDING_ADMIN_SUCCESS}; }
        .landing-admin-status-dot {
          width: 0.45rem;
          height: 0.45rem;
          border-radius: 999px;
          background: currentColor;
          flex: 0 0 auto;
        }
        .landing-admin-status-ext {
          border: none;
          background: transparent;
          color: #94a3b8;
          cursor: pointer;
          font-size: 0.78rem;
          padding: 0 0.1rem;
          font-family: inherit;
        }
        .landing-admin-nav-group + .landing-admin-nav-group {
          margin-top: 1rem;
        }
        .landing-admin-nav-eyebrow {
          margin: 0 0 0.45rem;
          padding: 0 0.35rem;
          font-size: 0.65rem;
          font-weight: 800;
          letter-spacing: 0.08em;
          text-transform: uppercase;
          color: #94a3b8;
        }
        .landing-admin-nav-list {
          list-style: none;
          margin: 0;
          padding: 0;
          display: flex;
          flex-direction: column;
          gap: 0.15rem;
        }
        .landing-admin-nav-item {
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
        .landing-admin-nav-item:hover {
          background: #fff;
          color: #0f172a;
        }
        .landing-admin-nav-item--active {
          background: ${LANDING_ADMIN_PURPLE_SOFT} !important;
          color: ${LANDING_ADMIN_PURPLE} !important;
          font-weight: 750;
        }
        .landing-admin-nav-item--active::before {
          content: "";
          position: absolute;
          left: 0;
          top: 0.45rem;
          bottom: 0.45rem;
          width: 3px;
          border-radius: 999px;
          background: ${LANDING_ADMIN_PURPLE};
        }
        .landing-admin-nav-icon {
          flex: 0 0 auto;
          width: 1.25rem;
          text-align: center;
          font-size: 0.95rem;
          line-height: 1;
          opacity: 0.9;
        }
        .landing-admin-nav-icon svg {
          display: block;
          margin: 0 auto;
          color: ${LANDING_ADMIN_PURPLE};
        }
        .landing-admin-main { min-width: 0; }
        .landing-admin-section-intro {
          display: flex;
          flex-wrap: wrap;
          align-items: flex-start;
          justify-content: space-between;
          gap: 0.85rem 1rem;
          margin-bottom: 1.15rem;
        }
        .landing-admin-section-intro-text {
          display: flex;
          gap: 0.85rem;
          align-items: flex-start;
          min-width: 0;
          flex: 1 1 18rem;
        }
        .landing-admin-section-icon {
          flex: 0 0 auto;
          width: 2.75rem;
          height: 2.75rem;
          border-radius: 12px;
          display: grid;
          place-items: center;
          background: ${LANDING_ADMIN_PURPLE_SOFT};
          color: ${LANDING_ADMIN_PURPLE};
          font-size: 1.15rem;
          font-weight: 700;
        }
        .landing-admin-section-intro h2 {
          margin: 0;
          font-size: 1.45rem;
          font-weight: 800;
          letter-spacing: -0.02em;
          color: #0f172a;
        }
        .landing-admin-section-intro p {
          margin: 0.3rem 0 0;
          font-size: 0.92rem;
          color: #64748b;
          line-height: 1.45;
          max-width: 40rem;
        }
        .landing-admin-section-body {
          display: flex;
          flex-direction: column;
          gap: 1rem;
          min-width: 0;
        }
        /* Hiérarchie lisible des rubriques (écrase les anciens titres minuscules). */
        .landing-admin-section-body > section > h2 {
          font-size: 1.05rem !important;
          font-weight: 800 !important;
          letter-spacing: -0.01em !important;
          text-transform: none !important;
          color: #0f172a !important;
        }
        .landing-admin-section-body > section {
          border-color: #e8e4f2 !important;
          box-shadow: 0 1px 2px rgba(15, 23, 42, 0.04) !important;
        }
        .landing-admin-section-body .landing-admin-fields-grid {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 1rem 1.35rem;
        }
        @media (max-width: 900px) {
          .landing-admin-section-body .landing-admin-fields-grid {
            grid-template-columns: 1fr;
          }
        }
        .landing-admin-mobile-nav {
          display: none;
          margin: 0 0 1rem;
        }
        .landing-admin-mobile-nav label {
          display: block;
          font-size: 0.72rem;
          font-weight: 800;
          letter-spacing: 0.06em;
          text-transform: uppercase;
          color: #64748b;
          margin-bottom: 0.35rem;
        }
        .landing-admin-mobile-nav select {
          width: 100%;
          box-sizing: border-box;
          min-height: 44px;
          padding: 0.7rem 0.8rem;
          border-radius: 10px;
          border: 1px solid #d8d0eb;
          background: #fff;
          font-size: 0.92rem;
          font-weight: 650;
          color: #0f172a;
          font-family: inherit;
        }
        @media (max-width: 900px) {
          .landing-admin-layout {
            grid-template-columns: minmax(0, 1fr);
          }
          .landing-admin-sidebar { display: none; }
          .landing-admin-mobile-nav { display: block; }
          .landing-admin-section-intro-actions { display: none; }
        }
        @media (min-width: 901px) {
          .landing-admin-topbar-right { display: none; }
        }
      `}</style>
    </div>
  );
}
