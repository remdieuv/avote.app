import Link from "next/link";
import { LandingHeader } from "@/components/landing/LandingHeader";
import { PublicSiteFooter } from "@/components/landing/PublicSiteFooter";
import { marketingContentShellStyle } from "@/lib/marketingLayout";
import {
  ILLICIT_REPORT_NAV_ITEM,
  LEGAL_DOCUMENTS_UPDATED_AT,
  LEGAL_NAV_ITEMS,
} from "@/lib/legalSite";

const shell = {
  fontFamily: "system-ui, sans-serif",
  lineHeight: 1.55,
  color: "#0f172a",
  minHeight: "100vh",
  display: "flex",
  flexDirection: "column",
  background: "linear-gradient(180deg, #f1f5f9 0%, #ffffff 38%, #faf5ff 100%)",
};

/**
 * Coquille pages légales publiques (header + article + footer).
 * @param {{
 *  title: string;
 *  lead?: string;
 *  children: import("react").ReactNode;
 *  currentPath: string;
 *  updatedAt?: string;
 * }} props
 */
export function LegalDocumentShell({
  title,
  lead,
  children,
  currentPath,
  updatedAt,
}) {
  const displayedUpdatedAt = updatedAt || LEGAL_DOCUMENTS_UPDATED_AT;
  const inner = marketingContentShellStyle({
    paddingTop: "clamp(1.5rem, 4vw, 2.25rem)",
    paddingBottom: "clamp(2rem, 5vw, 3rem)",
  });

  return (
    <div style={shell}>
      <LandingHeader />
      <main style={{ ...inner, flex: 1 }}>
        <article className="av-legal-doc">
          <header className="av-legal-doc-header">
            <p className="av-legal-eyebrow">AVOTE — Documents légaux</p>
            <h1 className="av-legal-title">{title}</h1>
            {lead ? <p className="av-legal-lead">{lead}</p> : null}
            <p className="av-legal-updated">
              Dernière mise à jour : {displayedUpdatedAt}
            </p>
            <nav className="av-legal-toc" aria-label="Autres documents légaux">
              {[...LEGAL_NAV_ITEMS, ILLICIT_REPORT_NAV_ITEM].map((item) => {
                const active = item.href === currentPath;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={
                      active
                        ? "av-legal-toc-link av-legal-toc-link--active"
                        : "av-legal-toc-link"
                    }
                    aria-current={active ? "page" : undefined}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </nav>
          </header>
          <div className="av-legal-body">{children}</div>
        </article>
      </main>
      <PublicSiteFooter />
      <style>{`
        /* Largeur = conteneur marketing (1440px + padding) — pas de plafond interne. */
        .av-legal-doc {
          width: 100%;
          max-width: none;
          margin: 0;
          box-sizing: border-box;
        }
        .av-legal-doc-header {
          margin-bottom: 1.75rem;
          padding-bottom: 1.25rem;
          border-bottom: 1px solid #e2e8f0;
        }
        .av-legal-eyebrow {
          margin: 0 0 0.45rem;
          font-size: 0.72rem;
          font-weight: 700;
          letter-spacing: 0.06em;
          text-transform: uppercase;
          color: #7c3aed;
        }
        .av-legal-title {
          margin: 0 0 0.65rem;
          font-size: clamp(1.55rem, 3.6vw, 2rem);
          font-weight: 800;
          letter-spacing: -0.02em;
          line-height: 1.2;
          color: #0f172a;
        }
        .av-legal-lead {
          margin: 0 0 0.75rem;
          font-size: 1.02rem;
          color: #475569;
          line-height: 1.55;
        }
        .av-legal-updated {
          margin: 0 0 1rem;
          font-size: 0.875rem;
          color: #64748b;
        }
        .av-legal-toc {
          display: flex;
          flex-wrap: wrap;
          gap: 0.45rem;
        }
        .av-legal-toc-link {
          display: inline-flex;
          align-items: center;
          padding: 0.35rem 0.7rem;
          border-radius: 8px;
          border: 1px solid #e2e8f0;
          background: #fff;
          color: #475569;
          text-decoration: none;
          font-size: 0.8125rem;
          font-weight: 600;
        }
        .av-legal-toc-link:hover {
          border-color: #ddd6fe;
          color: #5b21b6;
        }
        .av-legal-toc-link--active {
          border-color: #c4b5fd;
          background: #f5f3ff;
          color: #5b21b6;
        }
        .av-legal-body h2 {
          margin: 1.85rem 0 0.65rem;
          font-size: 1.15rem;
          font-weight: 800;
          color: #0f172a;
          letter-spacing: -0.01em;
        }
        .av-legal-body h3 {
          margin: 1.25rem 0 0.45rem;
          font-size: 1rem;
          font-weight: 700;
          color: #1e293b;
        }
        .av-legal-body p,
        .av-legal-body li {
          font-size: 0.95rem;
          color: #334155;
          line-height: 1.65;
        }
        .av-legal-body p {
          margin: 0 0 0.75rem;
        }
        .av-legal-body ul,
        .av-legal-body ol {
          margin: 0 0 0.85rem;
          padding-left: 1.25rem;
        }
        .av-legal-body li {
          margin-bottom: 0.35rem;
        }
        .av-legal-body a {
          color: #6d28d9;
          font-weight: 600;
          text-decoration: underline;
          text-underline-offset: 2px;
        }
        .av-legal-body a:hover {
          color: #5b21b6;
        }
        .av-legal-callout {
          margin: 1rem 0 1.15rem;
          padding: 0.85rem 1rem;
          border-radius: 10px;
          border: 1px solid #fde68a;
          background: #fffbeb;
          color: #78350f;
          font-size: 0.9rem;
          line-height: 1.55;
        }
        .av-legal-callout strong {
          font-weight: 750;
        }
        .av-legal-meta-list {
          list-style: none;
          margin: 0 0 0.85rem;
          padding: 0;
        }
        .av-legal-meta-list li {
          margin: 0 0 0.4rem;
          padding: 0;
        }
        .av-legal-meta-list span {
          display: inline-block;
          min-width: 11.5rem;
          color: #64748b;
          font-weight: 600;
          font-size: 0.875rem;
        }
        @media (max-width: 640px) {
          .av-legal-meta-list span {
            display: block;
            min-width: 0;
            margin-bottom: 0.1rem;
          }
        }
      `}</style>
    </div>
  );
}
