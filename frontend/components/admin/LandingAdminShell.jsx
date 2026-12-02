"use client";

import Link from "next/link";
import {
  LANDING_ADMIN_SECTIONS,
  parseLandingAdminSection,
} from "@/lib/landingAdminSections";
import { adminContentMaxWidth } from "@/lib/adminLayout";
import {
  EVENT_PAGE_NAV_EMOJI,
  EVENT_PAGE_ROLE_HINT,
  EVENT_PAGE_VIEW_CTA,
} from "@/lib/eventPageLabels";

/**
 * Shell admin mini-site — menu latéral desktop, select mobile, zone contenu pleine largeur.
 * @param {{
 *   eventId: string;
 *   section: string;
 *   onSectionChange: (id: string) => void;
 *   headerSwitch?: import("react").ReactNode;
 *   publicPath?: string | null;
 *   children: import("react").ReactNode;
 * }} props
 */
export function LandingAdminShell({
  eventId,
  section,
  onSectionChange,
  headerSwitch,
  publicPath,
  children,
}) {
  const active = parseLandingAdminSection(section);
  const meta =
    LANDING_ADMIN_SECTIONS.find((s) => s.id === active) ||
    LANDING_ADMIN_SECTIONS[0];

  function openPublic() {
    if (!publicPath || typeof window === "undefined") return;
    window.open(
      `${window.location.origin}${publicPath}`,
      "_blank",
      "noopener,noreferrer",
    );
  }

  return (
    <div
      className="landing-admin-shell"
      data-testid="landing-admin-shell"
      data-section={active}
    >
      <div
        className="landing-admin-shell-inner"
        style={{
          maxWidth: adminContentMaxWidth("workspace"),
          margin: "0 auto",
          padding: "1.15rem clamp(1rem, 3vw, 1.75rem) 5.5rem",
          boxSizing: "border-box",
          width: "100%",
        }}
      >
        <header className="landing-admin-header" style={{ marginBottom: "1.15rem" }}>
          <Link
            href="/admin/events"
            style={{
              fontSize: "0.9rem",
              fontWeight: 600,
              color: "#475569",
              textDecoration: "none",
            }}
          >
            ← Mes événements
          </Link>
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              alignItems: "flex-start",
              justifyContent: "space-between",
              gap: "0.85rem",
              marginTop: "0.55rem",
            }}
          >
            <div style={{ minWidth: 0, flex: "1 1 16rem" }}>
              <h1
                style={{
                  margin: 0,
                  fontSize: "clamp(1.3rem, 2.8vw, 1.6rem)",
                  fontWeight: 800,
                  letterSpacing: "-0.02em",
                  color: "#0f172a",
                }}
              >
                {EVENT_PAGE_NAV_EMOJI}
              </h1>
              <p
                style={{
                  margin: "0.35rem 0 0",
                  color: "#64748b",
                  fontSize: "0.92rem",
                  lineHeight: 1.45,
                  maxWidth: "40rem",
                }}
              >
                {EVENT_PAGE_ROLE_HINT}
              </p>
              {headerSwitch}
            </div>
            <button
              type="button"
              data-testid="landing-admin-view-public"
              onClick={() => openPublic()}
              disabled={!publicPath}
              style={{
                flex: "0 0 auto",
                padding: "0.55rem 1rem",
                fontSize: "0.88rem",
                fontWeight: 700,
                borderRadius: "10px",
                border: "1px solid #bfdbfe",
                background: "#eff6ff",
                color: "#1d4ed8",
                cursor: publicPath ? "pointer" : "not-allowed",
                opacity: publicPath ? 1 : 0.55,
              }}
            >
              👁 {EVENT_PAGE_VIEW_CTA}
            </button>
          </div>
        </header>

        <div className="landing-admin-mobile-nav" data-testid="landing-admin-mobile-nav">
          <label
            htmlFor={`landing-admin-section-${eventId || "x"}`}
            style={{
              display: "block",
              fontSize: "0.72rem",
              fontWeight: 800,
              letterSpacing: "0.06em",
              textTransform: "uppercase",
              color: "#64748b",
              marginBottom: "0.35rem",
            }}
          >
            Rubrique
          </label>
          <select
            id={`landing-admin-section-${eventId || "x"}`}
            value={active}
            onChange={(e) => onSectionChange(e.target.value)}
            style={{
              width: "100%",
              boxSizing: "border-box",
              padding: "0.65rem 0.75rem",
              borderRadius: "10px",
              border: "1px solid #cbd5e1",
              background: "#fff",
              fontSize: "0.92rem",
              fontWeight: 650,
              color: "#0f172a",
              fontFamily: "inherit",
            }}
          >
            {LANDING_ADMIN_SECTIONS.map((s) => (
              <option key={s.id} value={s.id}>
                {s.icon} {s.label}
              </option>
            ))}
          </select>
        </div>

        <div className="landing-admin-layout">
          <nav
            className="landing-admin-sidebar"
            aria-label="Rubriques du mini-site"
            data-testid="landing-admin-sidebar"
          >
            <ul
              style={{
                listStyle: "none",
                margin: 0,
                padding: 0,
                display: "flex",
                flexDirection: "column",
                gap: "0.2rem",
              }}
            >
              {LANDING_ADMIN_SECTIONS.map((s) => {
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
                        {s.icon}
                      </span>
                      <span className="landing-admin-nav-label">{s.label}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </nav>

          <div className="landing-admin-main" data-testid="landing-admin-main">
            <div className="landing-admin-section-intro">
              <h2
                style={{
                  margin: 0,
                  fontSize: "1.15rem",
                  fontWeight: 800,
                  color: "#0f172a",
                  letterSpacing: "-0.01em",
                }}
              >
                {meta.label}
              </h2>
              <p
                style={{
                  margin: "0.35rem 0 0",
                  fontSize: "0.88rem",
                  color: "#64748b",
                  lineHeight: 1.45,
                  maxWidth: "46rem",
                }}
              >
                {meta.description}
              </p>
            </div>
            <div className="landing-admin-section-body">{children}</div>
          </div>
        </div>
      </div>

      <style>{`
        .landing-admin-shell {
          min-height: 100vh;
          background: #f1f5f9;
          font-family: system-ui, "Segoe UI", Roboto, "Helvetica Neue", sans-serif;
          color: #0f172a;
          line-height: 1.5;
          box-sizing: border-box;
        }
        .landing-admin-nav-item {
          display: flex;
          align-items: center;
          gap: 0.55rem;
          width: 100%;
          text-align: left;
          border: 1px solid transparent;
          background: transparent;
          border-radius: 10px;
          padding: 0.55rem 0.65rem;
          cursor: pointer;
          color: #475569;
          font-size: 0.84rem;
          font-weight: 650;
          font-family: inherit;
          box-sizing: border-box;
        }
        .landing-admin-nav-item:hover {
          background: #fff;
          border-color: #e2e8f0;
          color: #0f172a;
        }
        .landing-admin-nav-item--active {
          background: #eff6ff !important;
          border-color: #bfdbfe !important;
          color: #1d4ed8 !important;
          font-weight: 750;
        }
        .landing-admin-nav-icon {
          flex: 0 0 auto;
          width: 1.35rem;
          text-align: center;
          font-size: 0.95rem;
          line-height: 1;
        }
        .landing-admin-nav-label {
          min-width: 0;
          line-height: 1.25;
        }
        .landing-admin-layout {
          display: grid;
          grid-template-columns: 13.5rem minmax(0, 1fr);
          gap: 1.25rem;
          align-items: start;
        }
        .landing-admin-sidebar {
          position: sticky;
          top: 0.75rem;
          padding: 0.45rem;
          border-radius: 14px;
          border: 1px solid #e2e8f0;
          background: #fff;
          box-shadow: 0 1px 3px rgba(15, 23, 42, 0.05);
          box-sizing: border-box;
        }
        .landing-admin-main {
          min-width: 0;
        }
        .landing-admin-section-intro {
          margin-bottom: 1rem;
        }
        .landing-admin-section-body {
          display: flex;
          flex-direction: column;
          gap: 1rem;
          min-width: 0;
        }
        .landing-admin-mobile-nav {
          display: none;
          margin: 0 0 1rem;
        }
        @media (max-width: 900px) {
          .landing-admin-layout {
            grid-template-columns: minmax(0, 1fr);
            gap: 0;
          }
          .landing-admin-sidebar {
            display: none;
          }
          .landing-admin-mobile-nav {
            display: block;
          }
          .landing-admin-shell-inner {
            padding-left: 1rem !important;
            padding-right: 1rem !important;
          }
        }
      `}</style>
    </div>
  );
}
