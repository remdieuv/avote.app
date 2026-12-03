"use client";

import { EventSpacesNav } from "@/components/admin/EventSpacesNav";
import {
  REGIE_ADMIN_GREEN,
  REGIE_ADMIN_GREEN_BORDER,
  REGIE_ADMIN_GREEN_SOFT,
  REGIE_ADMIN_PAGE_BG,
  REGIE_ADMIN_SHARE_WIDTH,
  REGIE_ADMIN_SIDEBAR_BG,
  REGIE_ADMIN_SIDEBAR_WIDTH,
  REGIE_ADMIN_SUCCESS,
  regieAdminShellInnerStyle,
} from "@/lib/regieAdminTheme";

/**
 * Shell admin régie Lot 1 — pleine largeur, sidebar espaces, en-tête, workspace, partage.
 * Ne fusionne pas LiveAdminShell / LandingAdminShell.
 *
 * @param {{
 *   eventId: string;
 *   eventTitle?: string;
 *   activeSpace?: string;
 *   header?: import("react").ReactNode;
 *   sidebarExtras?: import("react").ReactNode;
 *   sharePanel?: import("react").ReactNode;
 *   desktop?: boolean;
 *   children: import("react").ReactNode;
 * }} props
 */
export function RegieAdminShell({
  eventId,
  eventTitle = "",
  activeSpace = "regie",
  header = null,
  sidebarExtras = null,
  sharePanel = null,
  desktop = true,
  children,
}) {
  const title =
    typeof eventTitle === "string" && eventTitle.trim()
      ? eventTitle.trim()
      : "Événement";
  const hasShare = Boolean(sharePanel);

  return (
    <div
      className="regie-admin-shell"
      data-testid="regie-admin-shell"
      data-space={activeSpace}
      data-desktop={desktop ? "1" : "0"}
      data-has-share={hasShare ? "1" : "0"}
    >
      <div className="regie-admin-shell-inner" style={regieAdminShellInnerStyle()}>
        <div className="regie-admin-layout">
          <aside
            className="regie-admin-sidebar"
            aria-label="Navigation de la régie"
            data-testid="regie-admin-sidebar"
          >
            <div className="regie-admin-event-card">
              <div className="regie-admin-event-card-media">
                <div className="regie-admin-event-card-fallback" aria-hidden />
              </div>
              <div className="regie-admin-event-card-body">
                <p className="regie-admin-event-card-name">{title}</p>
                <p className="regie-admin-event-card-status regie-admin-event-card-status--on">
                  <span className="regie-admin-status-dot" aria-hidden />
                  Régie
                </p>
              </div>
            </div>

            <EventSpacesNav
              eventId={eventId}
              activeSpace={activeSpace}
              eventTitle={title}
              variant="sidebar"
              showEventTitle={false}
            />

            {sidebarExtras ? (
              <div
                className="regie-admin-sidebar-extras"
                data-testid="regie-admin-sidebar-extras"
              >
                {sidebarExtras}
              </div>
            ) : null}
          </aside>

          <div className="regie-admin-main" data-testid="regie-admin-main">
            <div
              className="regie-admin-mobile-nav-wrap"
              data-testid="regie-admin-mobile-nav"
            >
              <EventSpacesNav
                eventId={eventId}
                activeSpace={activeSpace}
                eventTitle={title}
                variant="mobile"
              />
            </div>

            {header ? (
              <header
                className="regie-admin-header"
                data-testid="regie-admin-header"
              >
                {header}
              </header>
            ) : null}

            <div
              className={
                hasShare
                  ? "regie-admin-body regie-admin-body--with-share"
                  : "regie-admin-body"
              }
              data-testid="regie-admin-body"
            >
              <div
                className="regie-admin-workspace"
                data-testid="regie-admin-workspace"
              >
                {children}
              </div>
              {hasShare ? (
                <aside
                  className="regie-admin-share"
                  data-testid="regie-admin-share"
                  aria-label="Partage et diffusion"
                >
                  {sharePanel}
                </aside>
              ) : null}
            </div>
          </div>
        </div>
      </div>

      <style>{`
        .regie-admin-shell {
          min-height: 100vh;
          background: ${REGIE_ADMIN_PAGE_BG};
          font-family: ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", sans-serif;
          color: #0f172a;
          line-height: 1.5;
          box-sizing: border-box;
        }
        .regie-admin-layout {
          display: grid;
          grid-template-columns: ${REGIE_ADMIN_SIDEBAR_WIDTH} minmax(0, 1fr);
          gap: 1.35rem;
          align-items: start;
          padding-top: 1rem;
        }
        .regie-admin-sidebar {
          position: sticky;
          top: 0.75rem;
          max-height: calc(100vh - 1.5rem);
          overflow: auto;
          padding: 0.85rem 0.75rem 1rem;
          border-radius: 16px;
          border: 1px solid #e2e8f0;
          background: ${REGIE_ADMIN_SIDEBAR_BG};
          box-sizing: border-box;
        }
        .regie-admin-event-card {
          display: grid;
          grid-template-columns: 3.25rem minmax(0, 1fr);
          gap: 0.65rem;
          align-items: center;
          padding: 0.55rem;
          margin-bottom: 1rem;
          border-radius: 12px;
          background: #fff;
          border: 1px solid #e8f0eb;
        }
        .regie-admin-event-card-media {
          width: 3.25rem;
          height: 3.25rem;
          border-radius: 10px;
          overflow: hidden;
          background: ${REGIE_ADMIN_GREEN_SOFT};
        }
        .regie-admin-event-card-fallback {
          width: 100%;
          height: 100%;
          background: linear-gradient(135deg, #bbf7d0, #86efac);
        }
        .regie-admin-event-card-name {
          margin: 0;
          font-size: 0.82rem;
          font-weight: 750;
          color: #0f172a;
          line-height: 1.3;
        }
        .regie-admin-event-card-status {
          margin: 0.25rem 0 0;
          display: inline-flex;
          align-items: center;
          gap: 0.35rem;
          font-size: 0.72rem;
          font-weight: 650;
          color: #64748b;
        }
        .regie-admin-event-card-status--on {
          color: ${REGIE_ADMIN_SUCCESS};
        }
        .regie-admin-status-dot {
          width: 0.45rem;
          height: 0.45rem;
          border-radius: 999px;
          background: currentColor;
          flex: 0 0 auto;
        }
        .regie-admin-sidebar-extras {
          margin-top: 1rem;
          padding-top: 0.85rem;
          border-top: 1px solid #e2e8f0;
          display: grid;
          gap: 0.45rem;
        }
        .regie-admin-main {
          min-width: 0;
          display: flex;
          flex-direction: column;
          gap: 1rem;
        }
        .regie-admin-mobile-nav-wrap {
          display: none;
        }
        .regie-admin-header {
          min-width: 0;
        }
        .regie-admin-body {
          min-width: 0;
        }
        .regie-admin-body--with-share {
          display: grid;
          grid-template-columns: minmax(0, 1fr) minmax(220px, ${REGIE_ADMIN_SHARE_WIDTH});
          gap: 1.25rem;
          align-items: start;
        }
        .regie-admin-workspace {
          min-width: 0;
        }
        .regie-admin-share {
          min-width: 0;
          position: sticky;
          top: 0.75rem;
        }
        .regie-admin-sidebar-extras .regie-admin-quick-btn {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 0.35rem;
          width: 100%;
          min-height: 2.45rem;
          padding: 0.45rem 0.7rem;
          border-radius: 10px;
          border: 1px solid ${REGIE_ADMIN_GREEN_BORDER};
          background: ${REGIE_ADMIN_GREEN_SOFT};
          color: ${REGIE_ADMIN_GREEN};
          font-size: 0.84rem;
          font-weight: 750;
          font-family: inherit;
          cursor: pointer;
          text-decoration: none;
          box-sizing: border-box;
        }
        .regie-admin-sidebar-extras .regie-admin-quick-btn:hover {
          background: #dcfce7;
        }
        .regie-admin-sidebar-extras .regie-admin-quick-btn:disabled {
          opacity: 0.55;
          cursor: not-allowed;
        }
        .regie-admin-sidebar-extras .regie-admin-quick-link {
          display: block;
          padding: 0.4rem 0.55rem;
          border-radius: 8px;
          color: #475569;
          font-size: 0.82rem;
          font-weight: 650;
          text-decoration: none;
        }
        .regie-admin-sidebar-extras .regie-admin-quick-link:hover {
          background: #fff;
          color: ${REGIE_ADMIN_GREEN};
        }
        @media (max-width: 1023px) {
          .regie-admin-layout {
            grid-template-columns: minmax(0, 1fr);
          }
          .regie-admin-sidebar {
            display: none;
          }
          .regie-admin-mobile-nav-wrap {
            display: block;
          }
          .regie-admin-body--with-share {
            grid-template-columns: minmax(0, 1fr);
          }
          .regie-admin-share {
            position: static;
          }
        }
      `}</style>
    </div>
  );
}
