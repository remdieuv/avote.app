import Link from "next/link";
import { LegalDocumentShell } from "@/components/legal/LegalDocumentShell";
import {
  LEGAL_OPERATOR,
  LEGAL_TECH_PROCESSORS,
} from "@/lib/legalSite";
import { canonicalUrl } from "@/lib/siteSeo";

const PATH = "/mentions-legales";
const TITLE = "Mentions légales";
const DESCRIPTION =
  "Mentions légales du site AVOTE : éditeur, contact, hébergement et informations légales.";
const CANONICAL = canonicalUrl(PATH);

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

export default function MentionsLegalesPage() {
  const o = LEGAL_OPERATOR;

  return (
    <LegalDocumentShell
      title={TITLE}
      lead="Informations relatives à l’éditeur du site et du service AVOTE, conformément au droit français."
      currentPath={PATH}
    >
      <h2>1. Éditeur du site</h2>
      <p>
        Le site et le service <strong>AVOTE</strong> accessibles notamment à
        l’adresse{" "}
        <a href={o.siteUrl} rel="noopener noreferrer">
          {o.siteDisplay}
        </a>{" "}
        sont édités par :
      </p>
      <ul className="av-legal-meta-list">
        <li>
          <span>Exploitant</span> {o.legalName}
        </li>
        <li>
          <span>Nom commercial</span> {o.tradeName}
        </li>
        <li>
          <span>SIREN</span> {o.siren}
        </li>
        <li>
          <span>SIRET</span> {o.siret}
        </li>
        <li>
          <span>RCS</span> {o.rcs}
        </li>
        <li>
          <span>Siège</span> {o.addressOneLine}
        </li>
        <li>
          <span>N° TVA</span> {o.vatNumber}
        </li>
        <li>
          <span>Régime fiscal</span> {o.vatRegime} (article 293&nbsp;B du CGI)
        </li>
      </ul>

      <h2>2. Directeur de la publication</h2>
      <p>
        Directeur de la publication : <strong>{o.publicationDirector}</strong>,
        en qualité d’entrepreneur individuel exploitant sous le nom commercial
        AVOTE.
      </p>
      <p className="av-legal-callout">
        <strong>À valider :</strong> confirmer le libellé exact du directeur de
        la publication (identité civile / dénomination EI) si une formulation
        différente est souhaitée.
      </p>

      <h2>3. Contact</h2>
      <ul className="av-legal-meta-list">
        <li>
          <span>E-mail</span>{" "}
          <a href={`mailto:${o.email}`}>{o.email}</a>
        </li>
        <li>
          <span>Téléphone</span>{" "}
          <a href={`tel:${o.phoneTel}`}>{o.phoneDisplay}</a>
        </li>
        <li>
          <span>Courrier</span> {o.addressOneLine}
        </li>
        <li>
          <span>Site</span>{" "}
          <a href={o.siteUrl} rel="noopener noreferrer">
            {o.siteDisplay}
          </a>
        </li>
      </ul>

      <h2>4. Hébergement et prestataires techniques</h2>
      <p>
        Le fonctionnement d’AVOTE repose sur des prestataires techniques
        identifiés dans l’architecture produit actuelle. Les adresses légales
        complètes de ces prestataires ne sont pas figées dans le code du
        produit&nbsp;; elles doivent être confirmées auprès de chaque
        prestataire avant toute publication définitive opposable.
      </p>
      <ul>
        {LEGAL_TECH_PROCESSORS.map((p) => (
          <li key={p.role}>
            <strong>{p.role} :</strong> {p.name}. {p.note}
          </li>
        ))}
      </ul>
      <p className="av-legal-callout">
        <strong>Information manquante :</strong> adresses postales et contacts
        légaux complets des hébergeurs / sous-traitants (Vercel, Railway,
        Supabase, Cloudinary, Stripe, prestataire e-mail). À renseigner après
        validation commerciale / juridique.
      </p>

      <h2>5. Propriété intellectuelle</h2>
      <p>
        L’ensemble des éléments constitutifs du service AVOTE (marque, logos,
        interface, textes éditoriaux de la plateforme, logiciels) est protégé
        par le droit de la propriété intellectuelle. Toute reproduction non
        autorisée est interdite, sous réserve des contenus publiés par les
        organisateurs sous leur propre responsabilité (voir{" "}
        <Link href="/cgu">Conditions générales d’utilisation</Link>).
      </p>

      <h2>6. Documents connexes</h2>
      <ul>
        <li>
          <Link href="/politique-de-confidentialite">
            Politique de confidentialité
          </Link>
        </li>
        <li>
          <Link href="/cgu">Conditions générales d’utilisation (CGU)</Link>
        </li>
        <li>
          <Link href="/cgv">Conditions générales de vente (CGV)</Link>
        </li>
      </ul>
    </LegalDocumentShell>
  );
}
