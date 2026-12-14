"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { AdminContentShell } from "@/components/admin/AdminContentShell";
import { AdminPageHeader } from "@/components/admin/AdminPageHeader";
import {
  ACCOUNT_NAV_ITEMS,
  isAccountNavActive,
} from "@/lib/accountNav";

/**
 * Shell espace personnel — sidebar desktop + nav mobile compacte (1440).
 * @param {{
 *   children: import("react").ReactNode;
 *   title?: string;
 *   subtitle?: string;
 * }} props
 */
export function AccountShell({
  children,
  title = "Mon espace personnel",
  subtitle = "Gérez votre compte et votre expérience AVOTE.",
}) {
  const pathname = usePathname() || "/admin/account";

  return (
    <AdminContentShell
      id="account-space"
      style={{ fontFamily: 'system-ui, "Segoe UI", sans-serif' }}
    >
      <AdminPageHeader
        title={title}
        subtitle={subtitle}
        breadcrumbs={
          <Link
            href="/admin/events"
            style={{
              color: "#64748b",
              fontWeight: 600,
              textDecoration: "none",
              fontSize: "0.88rem",
            }}
          >
            ← Mes événements
          </Link>
        }
      />

      <nav
        className="account-mobile-nav"
        aria-label="Sections du compte"
      >
        {ACCOUNT_NAV_ITEMS.map((item) => {
          const active = isAccountNavActive(pathname, item);
          return (
            <Link
              key={item.id}
              href={item.href}
              className={
                active
                  ? "account-mobile-nav-link account-mobile-nav-link-active"
                  : "account-mobile-nav-link"
              }
            >
              {item.label}
            </Link>
          );
        })}
      </nav>

      <div className="account-layout">
        <aside className="account-sidebar" aria-label="Navigation compte">
          <ul className="account-sidebar-list">
            {ACCOUNT_NAV_ITEMS.map((item) => {
              const active = isAccountNavActive(pathname, item);
              return (
                <li key={item.id}>
                  <Link
                    href={item.href}
                    className={
                      active
                        ? "account-sidebar-link account-sidebar-link-active"
                        : "account-sidebar-link"
                    }
                  >
                    {item.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </aside>
        <div className="account-main">{children}</div>
      </div>

      <style>{`
        #account-space .account-layout {
          display: grid;
          grid-template-columns: minmax(0, 1fr);
          gap: 1rem;
          align-items: start;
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
          display: block;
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
        #account-space .account-mobile-nav {
          display: flex;
          gap: 0.4rem;
          overflow-x: auto;
          -webkit-overflow-scrolling: touch;
          padding: 0 0 0.85rem;
          margin: 0 0 0.25rem;
          scrollbar-width: thin;
        }
        #account-space .account-mobile-nav-link {
          flex: 0 0 auto;
          max-width: 11.5rem;
          padding: 0.42rem 0.7rem;
          border-radius: 999px;
          border: 1px solid #e2e8f0;
          background: #fff;
          color: #475569;
          font-size: 0.78rem;
          font-weight: 750;
          text-decoration: none;
          white-space: nowrap;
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
          #account-space .account-mobile-nav {
            display: none;
          }
          #account-space .account-sidebar {
            display: block;
            position: sticky;
            top: 1rem;
          }
          #account-space .account-layout {
            grid-template-columns: 220px minmax(0, 1fr);
            gap: 1.25rem;
          }
        }
        @media (max-width: 430px) {
          #account-space .account-mobile-nav-link {
            font-size: 0.74rem;
            padding: 0.38rem 0.58rem;
            max-width: 10rem;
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
