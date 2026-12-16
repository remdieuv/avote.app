import { LandingHeader } from "@/components/landing/LandingHeader";
import { PublicSiteFooter } from "@/components/landing/PublicSiteFooter";
import { marketingContentShellStyle } from "@/lib/marketingLayout";
import {
  HELP_CONTACT_EMAIL,
  HELP_FAQ_CATEGORIES,
  HELP_PATH,
} from "@/lib/helpFaq";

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
 * Coquille page Aide / FAQ publique (header + contenu + footer).
 * Largeur = conteneur marketing 1440 (même shell que pages légales / tarifs).
 * @param {{
 *  title: string;
 *  lead?: string;
 *  children: import("react").ReactNode;
 * }} props
 */
export function HelpDocumentShell({ title, lead, children }) {
  const inner = marketingContentShellStyle({
    paddingTop: "clamp(1.5rem, 4vw, 2.25rem)",
    paddingBottom: "clamp(2rem, 5vw, 3rem)",
  });

  return (
    <div style={shell}>
      <LandingHeader />
      <main style={{ ...inner, flex: 1 }}>
        <article className="av-help-doc" data-testid="help-doc">
          <header className="av-help-doc-header">
            <p className="av-help-eyebrow">AVOTE — Aide et assistance</p>
            <h1 className="av-help-title">{title}</h1>
            {lead ? <p className="av-help-lead">{lead}</p> : null}
            <p className="av-help-contact">
              Une question non couverte ? Écrivez-nous à{" "}
              <a href={`mailto:${HELP_CONTACT_EMAIL}`}>{HELP_CONTACT_EMAIL}</a>.
            </p>
            <nav className="av-help-toc" aria-label="Catégories d’aide">
              {HELP_FAQ_CATEGORIES.map((cat) => (
                <a
                  key={cat.id}
                  href={`${HELP_PATH}#${cat.id}`}
                  className="av-help-toc-link"
                >
                  {cat.title}
                </a>
              ))}
            </nav>
          </header>
          <div className="av-help-body">{children}</div>
        </article>
      </main>
      <PublicSiteFooter />
      <style>{`
        /* Largeur = conteneur marketing (1440px + padding) — pas de plafond interne. */
        .av-help-doc {
          width: 100%;
          max-width: none;
          margin: 0;
          box-sizing: border-box;
        }
        .av-help-doc-header {
          margin-bottom: 1.75rem;
          padding-bottom: 1.25rem;
          border-bottom: 1px solid #e2e8f0;
        }
        .av-help-eyebrow {
          margin: 0 0 0.45rem;
          font-size: 0.72rem;
          font-weight: 700;
          letter-spacing: 0.06em;
          text-transform: uppercase;
          color: #7c3aed;
        }
        .av-help-title {
          margin: 0 0 0.65rem;
          font-size: clamp(1.55rem, 3.6vw, 2rem);
          font-weight: 800;
          letter-spacing: -0.02em;
          line-height: 1.2;
          color: #0f172a;
        }
        .av-help-lead {
          margin: 0 0 0.75rem;
          font-size: 1.02rem;
          color: #475569;
          line-height: 1.55;
        }
        .av-help-contact {
          margin: 0 0 1rem;
          font-size: 0.95rem;
          color: #334155;
          line-height: 1.55;
        }
        .av-help-contact a {
          color: #6d28d9;
          font-weight: 700;
          text-decoration: underline;
          text-underline-offset: 2px;
        }
        .av-help-contact a:hover {
          color: #5b21b6;
        }
        .av-help-toc {
          display: flex;
          flex-wrap: wrap;
          gap: 0.45rem;
        }
        .av-help-toc-link {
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
        .av-help-toc-link:hover {
          border-color: #ddd6fe;
          color: #5b21b6;
        }
        .av-help-body h2 {
          margin: 1.85rem 0 0.85rem;
          font-size: 1.15rem;
          font-weight: 800;
          color: #0f172a;
          letter-spacing: -0.01em;
          scroll-margin-top: 5.5rem;
        }
        .av-help-category:first-of-type h2 {
          margin-top: 0.35rem;
        }
        .av-help-category-intro {
          margin: 0 0 0.85rem;
          padding: 0.85rem 1rem;
          border-radius: 10px;
          border: 1px solid #e2e8f0;
          background: #f8fafc;
        }
        .av-help-category-intro p {
          margin: 0;
          font-size: 0.95rem;
          color: #334155;
          line-height: 1.65;
        }
        .av-help-category-intro p + p {
          margin-top: 0.65rem;
        }
        .av-help-category-intro strong {
          color: #1e293b;
          font-weight: 700;
        }
        .av-help-category-intro code {
          font-size: 0.86em;
          padding: 0.1em 0.35em;
          border-radius: 4px;
          background: #e2e8f0;
          color: #475569;
        }
        .av-help-faq-list {
          display: flex;
          flex-direction: column;
          gap: 0.55rem;
          margin: 0 0 0.5rem;
        }
        .av-help-faq-item {
          border: 1px solid #e2e8f0;
          border-radius: 10px;
          background: #fff;
          overflow: hidden;
        }
        .av-help-faq-item summary {
          cursor: pointer;
          list-style: none;
          padding: 0.85rem 1rem;
          font-size: 0.95rem;
          font-weight: 700;
          color: #1e293b;
          line-height: 1.4;
        }
        .av-help-faq-item summary::-webkit-details-marker {
          display: none;
        }
        .av-help-faq-item summary::after {
          content: "+";
          float: right;
          color: #7c3aed;
          font-weight: 800;
          margin-left: 0.75rem;
        }
        .av-help-faq-item[open] summary::after {
          content: "−";
        }
        .av-help-faq-item summary:hover {
          background: #f8fafc;
        }
        .av-help-faq-answer {
          padding: 0 1rem 0.95rem;
          border-top: 1px solid #f1f5f9;
        }
        .av-help-faq-answer p,
        .av-help-faq-answer li {
          font-size: 0.95rem;
          color: #334155;
          line-height: 1.65;
        }
        .av-help-faq-answer p {
          margin: 0.75rem 0 0;
        }
        .av-help-faq-answer p:first-child {
          margin-top: 0.75rem;
        }
        .av-help-faq-answer ul {
          margin: 0.55rem 0 0;
          padding-left: 1.25rem;
        }
        .av-help-faq-answer li {
          margin-bottom: 0.3rem;
        }
        .av-help-faq-answer a {
          color: #6d28d9;
          font-weight: 600;
          text-decoration: underline;
          text-underline-offset: 2px;
        }
        .av-help-faq-answer a:hover {
          color: #5b21b6;
        }
        .av-help-faq-answer code {
          font-size: 0.86em;
          padding: 0.1em 0.35em;
          border-radius: 4px;
          background: #f1f5f9;
          color: #475569;
        }
        .av-help-closing {
          margin: 2.25rem 0 0;
          padding: 1rem 1.1rem;
          border-radius: 10px;
          border: 1px solid #e9d5ff;
          background: #faf5ff;
          font-size: 0.95rem;
          color: #4c1d95;
          line-height: 1.55;
        }
        .av-help-closing a {
          color: #6d28d9;
          font-weight: 700;
          text-decoration: underline;
          text-underline-offset: 2px;
        }
        @media (max-width: 640px) {
          .av-help-category-intro {
            padding: 0.75rem 0.85rem;
          }
          .av-help-faq-item summary {
            padding: 0.75rem 0.85rem;
            font-size: 0.9rem;
          }
          .av-help-faq-answer {
            padding: 0 0.85rem 0.85rem;
          }
        }
      `}</style>
    </div>
  );
}
