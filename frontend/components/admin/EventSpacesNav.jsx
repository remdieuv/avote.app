"use client";

import Link from "next/link";
import {
  EVENT_SPACES,
  EVENT_SPACES_EVENTS_HREF,
  eventSpaceHref,
  parseEventSpace,
} from "@/lib/eventSpacesNav";
import {
  REGIE_ADMIN_GREEN,
  REGIE_ADMIN_GREEN_SOFT,
} from "@/lib/regieAdminTheme";

/**
 * Navigation latérale des espaces événement (Lot 1 régie).
 * @param {{
 *   eventId: string;
 *   activeSpace?: string;
 *   eventTitle?: string;
 *   variant?: "sidebar" | "mobile";
 *   hideAnalytics?: boolean;
 *   showEventTitle?: boolean;
 * }} props
 */
export function EventSpacesNav({
  eventId,
  activeSpace = "regie",
  eventTitle = "",
  variant = "sidebar",
  hideAnalytics = false,
  showEventTitle = true,
}) {
  const active = parseEventSpace(activeSpace);
  const title =
    typeof eventTitle === "string" && eventTitle.trim()
      ? eventTitle.trim()
      : "Événement";
  const spaces = hideAnalytics
    ? EVENT_SPACES.filter((s) => s.id !== "analytics")
    : EVENT_SPACES;

  if (variant === "mobile") {
    return (
      <div
        className="event-spaces-mobile-nav"
        data-testid="event-spaces-mobile-nav"
      >
        <label htmlFor={`event-spaces-select-${eventId || "x"}`}>Espace</label>
        <select
          id={`event-spaces-select-${eventId || "x"}`}
          data-testid="event-spaces-mobile-select"
          value={active}
          onChange={(e) => {
            const next = parseEventSpace(e.target.value);
            if (typeof window !== "undefined") {
              window.location.href = eventSpaceHref(eventId, next);
            }
          }}
        >
          {spaces.map((s) => (
            <option key={s.id} value={s.id}>
              {s.icon} {s.label}
            </option>
          ))}
        </select>
      </div>
    );
  }

  return (
    <div data-testid="event-spaces-nav" className="event-spaces-nav">
      <Link
        href={EVENT_SPACES_EVENTS_HREF}
        className="event-spaces-back"
        data-testid="event-spaces-back"
      >
        ← Retour aux événements
      </Link>
      {showEventTitle ? (
        <p className="event-spaces-event-title" title={title}>
          {title}
        </p>
      ) : null}
      <p className="event-spaces-eyebrow">Espaces de l’événement</p>
      <nav aria-label="Espaces de l’événement">
        <ul className="event-spaces-list">
          {spaces.map((s) => {
            const isActive = s.id === active;
            return (
              <li key={s.id}>
                <Link
                  href={eventSpaceHref(eventId, s.id)}
                  data-testid={`event-spaces-link-${s.id}`}
                  aria-current={isActive ? "page" : undefined}
                  className={
                    isActive
                      ? "event-spaces-item event-spaces-item--active"
                      : "event-spaces-item"
                  }
                  title={s.description}
                >
                  <span className="event-spaces-icon" aria-hidden>
                    {s.icon}
                  </span>
                  <span className="event-spaces-label">{s.label}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
      <style>{`
        .event-spaces-nav {
          display: grid;
          gap: 0.55rem;
          min-width: 0;
        }
        .event-spaces-back {
          display: inline-block;
          font-size: 0.84rem;
          font-weight: 600;
          color: #64748b;
          text-decoration: none;
        }
        .event-spaces-back:hover {
          color: ${REGIE_ADMIN_GREEN};
        }
        .event-spaces-event-title {
          margin: 0;
          font-size: 0.92rem;
          font-weight: 800;
          letter-spacing: -0.02em;
          color: #0f172a;
          line-height: 1.3;
        }
        .event-spaces-eyebrow {
          margin: 0.55rem 0 0.2rem;
          padding: 0 0.2rem;
          font-size: 0.65rem;
          font-weight: 800;
          letter-spacing: 0.08em;
          text-transform: uppercase;
          color: #94a3b8;
        }
        .event-spaces-list {
          list-style: none;
          margin: 0;
          padding: 0;
          display: flex;
          flex-direction: column;
          gap: 0.15rem;
        }
        .event-spaces-item {
          position: relative;
          display: flex;
          align-items: center;
          gap: 0.55rem;
          width: 100%;
          text-decoration: none;
          border-radius: 10px;
          padding: 0.62rem 0.7rem;
          color: #475569;
          font-size: 0.88rem;
          font-weight: 650;
          box-sizing: border-box;
        }
        .event-spaces-item:hover {
          background: #fff;
          color: #0f172a;
        }
        .event-spaces-item--active {
          background: ${REGIE_ADMIN_GREEN_SOFT} !important;
          color: ${REGIE_ADMIN_GREEN} !important;
          font-weight: 750;
        }
        .event-spaces-item--active::before {
          content: "";
          position: absolute;
          left: 0;
          top: 0.45rem;
          bottom: 0.45rem;
          width: 3px;
          border-radius: 999px;
          background: ${REGIE_ADMIN_GREEN};
        }
        .event-spaces-icon {
          flex: 0 0 auto;
          width: 1.25rem;
          text-align: center;
          font-size: 0.95rem;
          line-height: 1;
          opacity: 0.9;
        }
        .event-spaces-mobile-nav label {
          display: block;
          font-size: 0.72rem;
          font-weight: 800;
          letter-spacing: 0.06em;
          text-transform: uppercase;
          color: #64748b;
          margin-bottom: 0.35rem;
        }
        .event-spaces-mobile-nav select {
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
      `}</style>
    </div>
  );
}
