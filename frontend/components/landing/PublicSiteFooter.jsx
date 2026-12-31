import Link from "next/link";
import { HELP_FOOTER_ITEM } from "@/lib/helpFaq";
import { ILLICIT_REPORT_NAV_ITEM, LEGAL_NAV_ITEMS } from "@/lib/legalSite";

const FOOTER_NAV_ITEMS = [
  HELP_FOOTER_ITEM,
  ...LEGAL_NAV_ITEMS,
  ILLICIT_REPORT_NAV_ITEM,
];

/**
 * Footer public marketing : copyright + Aide + documents légaux.
 * @param {{ compact?: boolean }} [props]
 */
export function PublicSiteFooter({ compact = false } = {}) {
  const year = new Date().getFullYear();

  return (
    <footer className="av-public-footer" data-testid="public-site-footer">
      <div className="av-public-footer-inner">
        <nav
          className="av-public-footer-nav"
          aria-label="Aide et documents légaux"
        >
          {FOOTER_NAV_ITEMS.map((item, i) => (
            <span key={item.href} className="av-public-footer-nav-item">
              {i > 0 ? (
                <span className="av-public-footer-sep" aria-hidden>
                  ·
                </span>
              ) : null}
              <Link href={item.href} className="av-public-footer-link">
                {item.label}
              </Link>
            </span>
          ))}
        </nav>
        <p className="av-public-footer-copy">
          © {year} AVOTE
          {compact ? null : (
            <>
              {" "}
              —{" "}
              <Link href="/" className="av-public-footer-link">
                Accueil
              </Link>
            </>
          )}
        </p>
      </div>
      <style>{`
        .av-public-footer {
          border-top: 1px solid #e2e8f0;
          padding: 1.35rem 1.25rem 1.6rem;
          text-align: center;
          font-size: 0.875rem;
          color: #94a3b8;
          background: transparent;
        }
        .av-public-footer-inner {
          max-width: 1440px;
          margin: 0 auto;
          display: flex;
          flex-direction: column;
          gap: 0.65rem;
          align-items: center;
        }
        .av-public-footer-nav {
          display: flex;
          flex-wrap: wrap;
          justify-content: center;
          align-items: center;
          gap: 0.15rem 0.35rem;
          line-height: 1.5;
        }
        .av-public-footer-nav-item {
          display: inline-flex;
          align-items: center;
          gap: 0.35rem;
        }
        .av-public-footer-sep {
          color: #cbd5e1;
          user-select: none;
        }
        .av-public-footer-link {
          color: #64748b;
          text-decoration: none;
          font-weight: 500;
        }
        .av-public-footer-link:hover {
          color: #5b21b6;
          text-decoration: underline;
        }
        .av-public-footer-copy {
          margin: 0;
          font-size: 0.8125rem;
          color: #94a3b8;
        }
        @media (max-width: 640px) {
          .av-public-footer {
            padding: 1.15rem 1rem 1.4rem;
            font-size: 0.8125rem;
          }
          .av-public-footer-nav {
            gap: 0.35rem 0.2rem;
          }
        }
      `}</style>
    </footer>
  );
}
