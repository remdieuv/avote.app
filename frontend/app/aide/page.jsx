import { HelpDocumentShell } from "@/components/help/HelpDocumentShell";
import {
  HELP_CONTACT_EMAIL,
  HELP_FAQ_CATEGORIES,
  HELP_PATH,
} from "@/lib/helpFaq";
import { canonicalUrl } from "@/lib/siteSeo";

const TITLE = "Aide et assistance";
const DESCRIPTION =
  "FAQ AVOTE : premiers pas, mode Live animé, mode Libre-service, création d’événements, votes, mini-sites, statistiques, activations et compte.";
const CANONICAL = canonicalUrl(HELP_PATH);

export const metadata = {
  title: `${TITLE} | AVOTE`,
  description: DESCRIPTION,
  alternates: { canonical: CANONICAL },
  openGraph: {
    title: `${TITLE} | AVOTE`,
    description: DESCRIPTION,
    type: "website",
    url: CANONICAL,
    siteName: "AVOTE",
    locale: "fr_FR",
  },
  twitter: {
    card: "summary",
    title: `${TITLE} | AVOTE`,
    description: DESCRIPTION,
  },
};

export default function AidePage() {
  return (
    <HelpDocumentShell
      title={TITLE}
      lead="Retrouvez les réponses aux questions fréquentes sur AVOTE, organisées par thème — dont les deux modes Live animé et Libre-service. Les informations reflètent les fonctionnalités disponibles dans le produit."
    >
      {HELP_FAQ_CATEGORIES.map((category) => (
        <section
          key={category.id}
          id={category.id}
          className="av-help-category"
          aria-labelledby={`help-cat-${category.id}`}
        >
          <h2 id={`help-cat-${category.id}`}>{category.title}</h2>
          {category.introHtml ? (
            <div
              className="av-help-category-intro"
              dangerouslySetInnerHTML={{ __html: category.introHtml }}
            />
          ) : null}
          <div className="av-help-faq-list">
            {category.items.map((item) => (
              <details key={item.id} className="av-help-faq-item" id={item.id}>
                <summary>{item.question}</summary>
                <div
                  className="av-help-faq-answer"
                  dangerouslySetInnerHTML={{ __html: item.answerHtml }}
                />
              </details>
            ))}
          </div>
        </section>
      ))}

      <aside className="av-help-closing" aria-label="Contact assistance">
        Besoin d’une aide personnalisée ? Contactez-nous à{" "}
        <a href={`mailto:${HELP_CONTACT_EMAIL}`}>{HELP_CONTACT_EMAIL}</a>.
      </aside>
    </HelpDocumentShell>
  );
}
