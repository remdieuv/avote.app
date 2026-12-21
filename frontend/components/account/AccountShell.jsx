"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { AdminContentShell } from "@/components/admin/AdminContentShell";
import { AdminPageHeader } from "@/components/admin/AdminPageHeader";
import { AccountEmailVerifyBanner } from "@/components/account/AccountEmailVerifyBanner";
import { ACCOUNT_NAV_ICON_MAP } from "@/components/account/AccountNavIcons";
import { useAuthMe } from "@/components/navigation/useAuthMe";
import {
  accountNavItemsForSpace,
  isAccountNavActive,
} from "@/lib/accountNav";
import {
  isParticipantSpace,
  normalizePreferredSpace,
} from "@/lib/accountSpace";
import { useHorizontalScrollRail } from "@/lib/useHorizontalScrollRail";

/**
 * Shell espace personnel — sidebar desktop + rail mobile type Discover (1440).
 * @param {{
 *   children: import("react").ReactNode;
 *   title?: string;
 *   subtitle?: string;
 * }} props
 */
export function AccountShell({
  children,
  title,
  subtitle,
}) {
  const pathname = usePathname() || "/admin/account";
  const { user } = useAuthMe();
  const onParticipantRoute =
    pathname === "/participant" || pathname.startsWith("/participant/");
  const space = onParticipantRoute
    ? "PARTICIPANT"
    : normalizePreferredSpace(user?.preferredSpace);
  const participant = isParticipantSpace(space);
  const navItems = accountNavItemsForSpace(space);
  const resolvedTitle =
    title ||
    (participant ? "Mon espace participant" : "Mon espace personnel");
  const resolvedSubtitle =
    subtitle ||
    (participant
      ? "Retrouvez vos favoris, les organisateurs suivis et votre compte."
      : "Gérez votre compte et votre expérience AVOTE.");
  const activeItem =
    navItems.find((item) => isAccountNavActive(pathname, item)) ||
    null;
  const {
    scrollRef,
    activeRef,
    canScrollLeft,
    canScrollRight,
    scrollByDirection,
  } = useHorizontalScrollRail({
    desktopMq: "(min-width: 900px)",
    activeKey: activeItem?.id || pathname,
    itemCount: navItems.length,
  });

  return (
    <AdminContentShell
      id="account-space"
      style={{ fontFamily: 'system-ui, "Segoe UI", sans-serif' }}
    >
      {user && user.emailVerified !== true ? (
        <AccountEmailVerifyBanner emailVerified={false} />
      ) : null}

      <AdminPageHeader
        title={resolvedTitle}
        subtitle={resolvedSubtitle}
        breadcrumbs={
          <Link
            href={participant ? "/discover" : "/admin/events"}
            style={{
              color: "#64748b",
              fontWeight: 600,
              textDecoration: "none",
              fontSize: "0.88rem",
            }}
          >
            {participant ? "← Les événements" : "← Mes événements"}
          </Link>
        }
      />

      <div className="account-mobile-rail" data-testid="account-mobile-rail">
        {canScrollLeft ? (
          <button
            type="button"
            className="account-mobile-chevron account-mobile-chevron--left"
            aria-label="Rubriques précédentes"
            onClick={() => scrollByDirection(-1)}
          >
            ‹
          </button>
        ) : null}
        <nav
          ref={scrollRef}
          className="account-mobile-nav"
          aria-label="Sections du compte"
        >
          {navItems.map((item) => {
            const active = isAccountNavActive(pathname, item);
            const Icon = ACCOUNT_NAV_ICON_MAP[item.iconId];
            return (
              <Link
                key={item.id}
                href={item.href}
                ref={active ? activeRef : undefined}
                className={
                  active
                    ? "account-mobile-nav-link account-mobile-nav-link-active"
                    : "account-mobile-nav-link"
                }
                aria-current={active ? "page" : undefined}
              >
                {Icon ? (
                  <span className="account-nav-icon" aria-hidden>
                    <Icon size={15} />
                  </span>
                ) : null}
                <span className="account-nav-label">{item.label}</span>
              </Link>
            );
          })}
        </nav>
        {canScrollRight ? (
          <button
            type="button"
            className="account-mobile-chevron account-mobile-chevron--right"
            aria-label="Rubriques suivantes"
            onClick={() => scrollByDirection(1)}
          >
            ›
          </button>
        ) : null}
      </div>

      <div className="account-layout">
        <aside className="account-sidebar" aria-label="Navigation compte">
          <ul className="account-sidebar-list">
            {navItems.map((item) => {
              const active = isAccountNavActive(pathname, item);
              const Icon = ACCOUNT_NAV_ICON_MAP[item.iconId];
              return (
                <li key={item.id}>
                  <Link
                    href={item.href}
                    className={
                      active
                        ? "account-sidebar-link account-sidebar-link-active"
                        : "account-sidebar-link"
                    }
                    aria-current={active ? "page" : undefined}
                  >
                    {Icon ? (
                      <span className="account-nav-icon" aria-hidden>
                        <Icon size={16} />
                      </span>
                    ) : null}
                    <span>{item.label}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </aside>
        <div className="account-main">{children}</div>
      </div>

      <style>{`
        #account-space {
          overflow-x: clip;
          max-width: 100%;
        }
        #account-space .account-layout {
          display: grid;
          grid-template-columns: minmax(0, 1fr);
          gap: 1rem;
          align-items: start;
          min-width: 0;
        }
        #account-space .account-sidebar {
          display: none;
        }
        #account-space .account-sidebar-list {
          list-style: none;
          margin: 0;
          padding: 0.35rem;
          border: 1px solid #e2e8f0;
          border-radius: 14px;
          background: #fff;
          box-shadow: 0 2px 8px rgba(15, 23, 42, 0.04);
        }
        #account-space .account-sidebar-link {
          display: flex;
          align-items: center;
          gap: 0.5rem;
          padding: 0.55rem 0.75rem;
          border-radius: 10px;
          text-decoration: none;
          color: #334155;
          font-size: 0.86rem;
          font-weight: 700;
        }
        #account-space .account-sidebar-link:hover {
          background: #f5f3ff;
          color: #5b21b6;
        }
        #account-space .account-sidebar-link-active {
          background: linear-gradient(180deg, #f5f3ff 0%, #ede9fe 100%);
          color: #5b21b6;
          border: 1px solid #ddd6fe;
        }
        #account-space .account-nav-icon {
          display: inline-flex;
          flex-shrink: 0;
          color: inherit;
        }
        #account-space .account-mobile-rail {
          display: flex;
          align-items: stretch;
          min-width: 0;
          margin: 0 0 0.85rem;
          border: 1px solid #e2e8f0;
          border-radius: 12px;
          background: #fff;
          overflow: hidden;
        }
        #account-space .account-mobile-nav {
          display: flex;
          flex: 1 1 auto;
          flex-wrap: nowrap;
          gap: 0.4rem;
          min-width: 0;
          overflow-x: auto;
          overflow-y: hidden;
          -webkit-overflow-scrolling: touch;
          overscroll-behavior-x: contain;
          padding: 0.4rem;
          scrollbar-width: none;
          -ms-overflow-style: none;
        }
        #account-space .account-mobile-nav::-webkit-scrollbar {
          display: none;
          width: 0;
          height: 0;
        }
        #account-space .account-mobile-chevron {
          display: inline-flex;
          flex: 0 0 2.1rem;
          width: 2.1rem;
          align-items: center;
          justify-content: center;
          border: none;
          background: color-mix(in srgb, #7c3aed 8%, #f8fafc);
          color: #334155;
          font-size: 1.25rem;
          line-height: 1;
          cursor: pointer;
          padding: 0;
        }
        #account-space .account-mobile-chevron--left {
          border-right: 1px solid #e2e8f0;
        }
        #account-space .account-mobile-chevron--right {
          border-left: 1px solid #e2e8f0;
        }
        #account-space .account-mobile-nav-link {
          display: inline-flex;
          align-items: center;
          gap: 0.32rem;
          flex: 0 0 auto;
          max-width: 12.5rem;
          padding: 0.42rem 0.7rem;
          border-radius: 999px;
          border: 1px solid #e2e8f0;
          background: #fff;
          color: #475569;
          font-size: 0.78rem;
          font-weight: 750;
          text-decoration: none;
          white-space: nowrap;
        }
        #account-space .account-mobile-nav-link .account-nav-label {
          overflow: hidden;
          text-overflow: ellipsis;
        }
        #account-space .account-mobile-nav-link-active {
          border-color: #c4b5fd;
          background: #f5f3ff;
          color: #5b21b6;
        }
        #account-space .account-main {
          min-width: 0;
        }
        @media (min-width: 900px) {
          #account-space .account-mobile-rail {
            display: none;
          }
          #account-space .account-sidebar {
            display: block;
            position: sticky;
            top: 1rem;
          }
          #account-space .account-layout {
            grid-template-columns: 240px minmax(0, 1fr);
            gap: 1.25rem;
          }
        }
        @media (max-width: 430px) {
          #account-space .account-mobile-nav-link {
            font-size: 0.74rem;
            padding: 0.38rem 0.58rem;
            max-width: 10.5rem;
          }
          #account-space .account-mobile-chevron {
            flex-basis: 1.85rem;
            width: 1.85rem;
          }
        }
      `}</style>
    </AdminContentShell>
  );
}

export const ACCOUNT_CARD = {
  background: "#fff",
  border: "1px solid #e2e8f0",
  borderRadius: "14px",
  boxShadow: "0 2px 8px rgba(15, 23, 42, 0.06)",
  padding: "1rem 1rem",
};

export const ACCOUNT_CARD_TITLE = {
  margin: "0 0 0.85rem",
  color: "#0f172a",
  fontSize: "1rem",
  fontWeight: 820,
  letterSpacing: "-0.01em",
};
