import Link from "next/link";
import { LegalDocumentShell } from "@/components/legal/LegalDocumentShell";
import {
  LEGAL_OPERATOR,
  LEGAL_OTHER_PROCESSORS,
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
      lead="Informations relatives à l’éditeur du site et du service AVOTE."
      currentPath={PATH}
      updatedAt="31 décembre 2026"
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
        Directeur de la publication : <strong>{o.publicationDirector}</strong>.
      </p>

      <h2>3. Contact</h2>
      <p>
        Point de contact pour les destinataires du service et pour les
        autorités : <a href={`mailto:${o.email}`}>{o.email}</a>. La
        communication se fait en français. Pour signaler un contenu
        potentiellement illicite, vous pouvez aussi utiliser le{" "}
        <Link href="/signaler-contenu-illicite">formulaire de signalement</Link>.
      </p>
      <ul className="av-legal-meta-list">
        <li>
          <span>E-mail</span>{" "}
          <a href={`mailto:${o.email}`}>{o.email}</a>
        </li>
        <li>
          <span>Communication</span>{" "}
          <a href={`mailto:${o.communicationEmail}`}>{o.communicationEmail}</a>
        </li>
        <li>
          <span>Téléphone</span>{" "}
          <a href={`tel:${o.phoneTel}`}>{o.phoneDisplay}</a>
          {" "}
          ({o.phoneDisplayIntl})
        </li>
        <li>
          <span>WhatsApp Business</span>{" "}
          <a href={o.whatsappUrl} rel="noopener noreferrer" target="_blank">
            {o.phoneDisplay}
          </a>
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
        Conformément aux obligations d’identification des hébergeurs, le
        fonctionnement d’AVOTE repose sur les prestataires techniques suivants
        (dénomination, adresse et coordonnées de contact publiées par chaque
        prestataire) :
      </p>
      <ul>
        {LEGAL_TECH_PROCESSORS.map((p) => (
          <li key={p.role}>
            <strong>{p.role} :</strong> {p.name}
            {p.address ? ` — ${p.address}` : ""}
            {p.phone ? ` — Tél. ${p.phone}` : ""}
            {p.email ? (
              <>
                {" "}
                —{" "}
                <a href={`mailto:${p.email}`}>{p.email}</a>
              </>
            ) : null}
            {p.website ? (
              <>
                {" "}
                (
                <a href={p.website} rel="noopener noreferrer" target="_blank">
                  {p.website.replace(/^https:\/\//, "")}
                </a>
                )
              </>
            ) : null}
            {p.extra ? ` ${p.extra}` : ""}
          </li>
        ))}
      </ul>

      <h2>5. Autres prestataires</h2>
      <p>
        Outre les hébergeurs et prestataires techniques ci-dessus, AVOTE
        s’appuie sur les prestataires suivants pour la téléphonie
        professionnelle et le canal WhatsApp Business :
      </p>
      <ul>
        {LEGAL_OTHER_PROCESSORS.map((p) => (
          <li key={p.role}>
            <strong>{p.role} :</strong> {p.name}
            {p.address ? ` — ${p.address}` : ""}
            {p.phone ? ` — Tél. ${p.phone}` : ""}
            {p.email ? (
              <>
                {" "}
                —{" "}
                <a href={`mailto:${p.email}`}>{p.email}</a>
              </>
            ) : null}
            {p.website ? (
              <>
                {" "}
                (
                <a href={p.website} rel="noopener noreferrer" target="_blank">
                  {p.website.replace(/^https:\/\//, "")}
                </a>
                )
              </>
            ) : null}
            {p.extra ? ` ${p.extra}` : ""}
          </li>
        ))}
      </ul>

      <h2>6. Propriété intellectuelle</h2>
      <p>
        Les éléments constitutifs du service AVOTE (marque, logos, interface,
        textes éditoriaux de la plateforme, logiciels) sont protégés par le
        droit de la propriété intellectuelle. Toute reproduction non autorisée
        est interdite, sous réserve des contenus publiés par les organisateurs
        sous leur propre responsabilité (voir les{" "}
        <Link href="/cgu">Conditions générales d’utilisation</Link>).
      </p>

      <h2>7. Documents connexes</h2>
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
        <li>
          <Link href="/signaler-contenu-illicite">
            Signaler un contenu potentiellement illicite
          </Link>
        </li>
      </ul>
    </LegalDocumentShell>
  );
}
