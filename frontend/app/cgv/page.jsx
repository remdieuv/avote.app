import Link from "next/link";
import { LegalDocumentShell } from "@/components/legal/LegalDocumentShell";
import { LEGAL_OPERATOR } from "@/lib/legalSite";
import { canonicalUrl } from "@/lib/siteSeo";

const PATH = "/cgv";
const TITLE = "Conditions générales de vente";
const DESCRIPTION =
  "Conditions générales de vente (CGV) AVOTE : activations, recharges, paiements Stripe, factures et rétractation.";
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

export default function CgvPage() {
  const o = LEGAL_OPERATOR;

  return (
    <LegalDocumentShell
      title={TITLE}
      lead="Les présentes CGV s’appliquent aux achats d’activations et de recharges de capacité participants sur AVOTE."
      currentPath={PATH}
    >
      <h2>1. Vendeur</h2>
      <ul className="av-legal-meta-list">
        <li>
          <span>Vendeur</span> {o.legalName}
        </li>
        <li>
          <span>Nom commercial</span> {o.tradeName}
        </li>
        <li>
          <span>SIRET</span> {o.siret}
        </li>
        <li>
          <span>RCS</span> {o.rcs}
        </li>
        <li>
          <span>Adresse</span> {o.addressOneLine}
        </li>
        <li>
          <span>TVA</span> {o.vatNumber} — régime&nbsp;: {o.vatRegime}
        </li>
        <li>
          <span>Contact</span>{" "}
          <a href={`mailto:${o.email}`}>{o.email}</a> — {o.phoneDisplay}
        </li>
      </ul>

      <h2>2. Objet — prestations concernées</h2>
      <p>
        Les présentes CGV portent sur la vente de{" "}
        <strong>crédits de capacité participants</strong> pour animer des
        événements sur la plateforme AVOTE&nbsp;:
      </p>
      <ul>
        <li>
          <strong>Activations</strong> (packs de capacité pour démarrer /
          configurer un événement)&nbsp;;
        </li>
        <li>
          <strong>Recharges (top-up)</strong> de capacité en cours
          d’événement, cumulatives.
        </li>
      </ul>
      <p>
        Paliers de packs proposés par le catalogue produit (sous réserve
        d’évolution affichée sur la page Tarifs)&nbsp;: 50, 100, 250, 500 et
        1&nbsp;000 participants. Prix indicatifs de référence au bootstrap du
        catalogue (TTC, EUR)&nbsp;: 4,99&nbsp;€ / 9,99&nbsp;€ / 19,99&nbsp;€ /
        34,99&nbsp;€ / 59,99&nbsp;€. Les prix effectivement facturés sont ceux
        affichés au moment du paiement (catalogue / offre en vigueur).
      </p>
      <p>
        Une <strong>offre gratuite permanente</strong> permet de démarrer un
        événement avec <strong>10 participants</strong>, sans carte bancaire.
        Il n’existe pas d’abonnement obligatoire dans le modèle commercial
        actuel.
      </p>
      <p>
        Les présentes CGV ne couvrent pas la vente de biens physiques. L’usage
        du service est également soumis aux{" "}
        <Link href="/cgu">CGU</Link>.
      </p>

      <h2>3. Prix et TVA</h2>
      <p>
        Les prix sont indiqués en euros. L’exploitant relève de la{" "}
        <strong>{o.vatRegime}</strong> (article 293&nbsp;B du CGI)&nbsp;: la TVA
        n’est pas applicable / non facturée selon ce régime. Le numéro de TVA
        intracommunautaire est {o.vatNumber}.
      </p>
      <p className="av-legal-callout">
        <strong>À valider :</strong> libellés exacts sur factures Stripe /
        mentions «&nbsp;TVA non applicable, art. 293&nbsp;B du CGI&nbsp;», et
        cohérence avec le passage éventuel hors franchise.
      </p>

      <h2>4. Commande et paiement (Stripe)</h2>
      <p>
        La commande s’effectue en ligne depuis l’espace compte / événement via
        une session de paiement Stripe Checkout. Le paiement est traité par
        Stripe. AVOTE n’a pas accès aux données complètes de carte bancaire.
      </p>
      <p className="av-legal-callout">
        <strong>État actuel du produit :</strong> les paiements sont opérés en{" "}
        <strong>MODE TEST Stripe uniquement</strong>. Les factures générées
        portent la mention d’usage de test. Aucun encaissement live n’est
        activé dans le code à la date de ces CGV. Les présentes conditions
        anticipent le cadre commercial&nbsp;; leur opposabilité aux paiements
        live devra être revalidée lors de l’activation du mode live.
      </p>
      <p>
        La commande est considérée comme formée après confirmation du paiement
        réussi (événement webhook / confirmation Stripe). Un historique des
        paiements et l’accès aux factures sont disponibles dans l’espace compte
        lorsque la fonctionnalité est opérationnelle.
      </p>

      <h2>5. Facturation</h2>
      <p>
        Les factures sont générées via Stripe à partir du profil de facturation
        renseigné par l’acheteur (particulier ou professionnel&nbsp;: identité
        / société, adresse, SIRET, TVA, e-mail de facturation). L’acheteur
        s’engage à fournir des informations exactes.
      </p>
      <p>
        Pour toute question de facturation&nbsp;:{" "}
        <a href={`mailto:${o.email}`}>{o.email}</a>.
      </p>

      <h2>6. Exécution de la prestation</h2>
      <p>
        Après paiement confirmé, AVOTE crédite la capacité participants
        correspondante (activation et/ou recharge) sur le compte / l’événement
        concerné, conformément aux règles techniques du produit (stock
        d’activations, ledger, limites de participants).
      </p>
      <p>
        La prestation présente un caractère numérique / de service en ligne
        dont l’exécution commence dès le crédit de capacité.
      </p>

      <h2>7. Droit de rétractation (consommateurs)</h2>
      <p>
        Conformément au Code de la consommation, le consommateur dispose en
        principe d’un droit de rétractation de 14&nbsp;jours pour les contrats
        conclus à distance. Toutefois, ce droit peut ne pas s’appliquer ou être
        perdu lorsque le consommateur a expressément consenti à l’exécution
        immédiate d’un contenu numérique / service et a reconnu perdre son
        droit de rétractation (articles L221-18 et suivants, notamment
        L221-28).
      </p>
      <p className="av-legal-callout">
        <strong>Décision commerciale / juridique à valider :</strong> le parcours
        Checkout actuel ne formalise pas encore de case dédiée de renonciation
        au droit de rétractation. Définir&nbsp;: (1) si et comment recueillir
        ce consentement avant paiement live&nbsp;; (2) la politique de
        remboursement volontaire hors cadre légal&nbsp;; (3) le traitement des
        clients professionnels.
      </p>

      <h2>8. Remboursements</h2>
      <p>
        Aucune procédure automatique de remboursement n’est implémentée dans le
        produit à ce jour. Toute demande doit être adressée à{" "}
        <a href={`mailto:${o.email}`}>{o.email}</a> et sera examinée au cas par
        cas, sous réserve des dispositions légales impératives et de la
        politique commerciale qui sera formalisée.
      </p>

      <h2>9. Garanties légales</h2>
      <p>
        Le consommateur bénéficie des garanties légales applicables aux
        services numériques / conformité, dans les conditions prévues par le
        Code de la consommation et le Code civil. Aucune garantie commerciale
        supplémentaire n’est promise au-delà du fonctionnement du crédit de
        capacité tel que décrit dans le produit.
      </p>
      <p className="av-legal-callout">
        <strong>À valider :</strong> textes exacts des garanties légales de
        conformité (durée, modalités de mise en œuvre) à faire figurer de
        façon complète avant mise en production des paiements live.
      </p>

      <h2>10. Médiation de la consommation</h2>
      <p className="av-legal-callout">
        <strong>Information manquante :</strong> le médiateur de la
        consommation n’est pas encore désigné. Avant toute vente live aux
        consommateurs, AVOTE devra indiquer le nom et les coordonnées du
        médiateur compétent, ainsi que le lien vers la plateforme européenne de
        règlement en ligne des litiges le cas échéant.
      </p>

      <h2>11. Responsabilité</h2>
      <p>
        AVOTE met en œuvre les moyens raisonnables pour délivrer la capacité
        achetée. AVOTE ne saurait être tenu responsable des dommages indirects,
        pertes d’exploitation ou conséquences liées à l’organisation de
        l’événement par le client, dans les limites autorisées par la loi.
      </p>

      <h2>12. Droit applicable</h2>
      <p>
        Les présentes CGV sont soumises au droit français. Pour les
        consommateurs, les règles impératives du pays de résidence peuvent
        s’appliquer.
      </p>

      <h2>13. Documents connexes</h2>
      <ul>
        <li>
          <Link href="/pricing">Page Tarifs</Link>
        </li>
        <li>
          <Link href="/cgu">CGU</Link>
        </li>
        <li>
          <Link href="/politique-de-confidentialite">
            Politique de confidentialité
          </Link>
        </li>
        <li>
          <Link href="/mentions-legales">Mentions légales</Link>
        </li>
      </ul>
    </LegalDocumentShell>
  );
}
