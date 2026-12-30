import Link from "next/link";
import { LegalDocumentShell } from "@/components/legal/LegalDocumentShell";
import {
  CGV_UPDATED_AT,
  CURRENT_CGV_VERSION,
  LEGAL_OPERATOR,
} from "@/lib/legalSite";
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
      updatedAt={CGV_UPDATED_AT}
    >
      <p>
        Version : <strong>{CURRENT_CGV_VERSION}</strong>
      </p>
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
          <span>TVA</span> {o.vatNumber} — régime : {o.vatRegime}
        </li>
        <li>
          <span>Contact</span>{" "}
          <a href={`mailto:${o.email}`}>{o.email}</a>
          {" — "}
          <a href={`mailto:${o.communicationEmail}`}>{o.communicationEmail}</a>
          {" — "}
          <a href={`tel:${o.phoneTel}`}>{o.phoneDisplay}</a>
          {" — "}
          <a href={o.whatsappUrl} rel="noopener noreferrer" target="_blank">
            WhatsApp Business
          </a>
        </li>
      </ul>
      <p>
        Les demandes juridiques, relatives aux données personnelles, les
        réclamations et les rétractations sont adressées à{" "}
        <a href={`mailto:${o.email}`}>{o.email}</a>.
      </p>

      <h2>2. Objet — prestations concernées</h2>
      <p>
        Les présentes CGV portent sur la vente de{" "}
        <strong>crédits de capacité participants</strong> pour animer des
        événements sur la plateforme AVOTE :
      </p>
      <ul>
        <li>
          <strong>Activations</strong> (packs de capacité pour démarrer ou
          configurer un événement) ;
        </li>
        <li>
          <strong>Recharges</strong> (top-up) de capacité en cours
          d’événement, cumulatives.
        </li>
      </ul>
      <p>
        Paliers de packs proposés par le catalogue produit (sous réserve
        d’évolution affichée sur la page Tarifs) : 50, 100, 250, 500 et
        1&nbsp;000 participants. Prix indicatifs de référence du catalogue
        (TTC, EUR) : 4,99&nbsp;€ / 9,49&nbsp;€ / 22,99&nbsp;€ / 44,99&nbsp;€ /
        79,99&nbsp;€. Les prix effectivement facturés sont ceux affichés au
        moment du paiement. Une activation peut être achetée en quantité
        supérieure ou égale à 1 ; chaque unité crédite une activation du pack
        choisi sur le compte.
      </p>
      <p>
        Au-delà de 1&nbsp;000 participants, une offre sur devis peut être
        demandée auprès d’AVOTE (
        <a href={`mailto:${o.email}`}>{o.email}</a>
        {" — "}
        <a href={`tel:${o.phoneTel}`}>{o.phoneDisplay}</a>
        ). Cette demande n’ouvre pas de paiement en ligne et ne modifie pas
        les plafonds techniques de la plateforme.
      </p>
      <p>
        Une <strong>offre gratuite permanente</strong> permet de démarrer un
        événement avec <strong>10 participants</strong>, sans carte bancaire.
        Il n’existe pas d’abonnement obligatoire dans le modèle commercial
        actuel.
      </p>
      <p>
        Les présentes CGV s’appliquent aux acheteurs particuliers
        (consommateurs) et professionnels. Les règles protectrices du Code de
        la consommation s’appliquent aux consommateurs.
      </p>
      <p>
        Les présentes CGV ne couvrent pas la vente de biens physiques. L’usage
        du service est également soumis aux <Link href="/cgu">CGU</Link>.
      </p>

      <h2>3. Prix et TVA</h2>
      <p>
        Les prix sont indiqués en euros. L’exploitant relève de la{" "}
        <strong>{o.vatRegime}</strong> au sens de l’article 293&nbsp;B du Code
        général des impôts : la TVA n’est pas applicable. En conséquence, les
        factures portent la mention « TVA non applicable, art. 293&nbsp;B du
        CGI ». Le numéro de TVA intracommunautaire est {o.vatNumber}.
      </p>

      <h2>4. Commande et paiement (Stripe)</h2>
      <p>
        La commande s’effectue en ligne depuis l’espace compte, la page Tarifs
        ou la régie d’événement via une session de paiement Stripe Checkout.
        Le paiement est traité par Stripe Payments Europe, Limited. AVOTE n’a
        pas accès aux données complètes de carte bancaire.
      </p>
      <p>
        Avant la création de la session Stripe Checkout, une fenêtre de
        confirmation de commande présente l’offre, la quantité et le montant
        total. L’acheteur doit y cocher une case obligatoire, non précochée :
        « J&apos;ai lu et j&apos;accepte les Conditions générales de vente
        d&apos;AVOTE. » Les CGV restent consultables avant paiement. Cette
        acceptation est exigée pour les activations et les recharges. Elle
        n’est pas redemandée lors de la consommation normale des crédits déjà
        acquis. L’acceptation est enregistrée avec la version des CGV,
        l’horodatage, le compte et la commande associée.
      </p>
      <p>
        Le déclenchement du paiement constitue une commande avec obligation de
        paiement du prix total affiché.
      </p>
      <p>
        <strong>État actuel :</strong> les paiements sont opérés en{" "}
        <strong>MODE TEST Stripe uniquement</strong>. Les factures générées
        portent la mention d’usage de test. Aucun encaissement en mode live
        n’est activé à la date des présentes CGV.
      </p>
      <p>
        La commande est considérée comme formée après confirmation du paiement
        réussi. Un historique des paiements et l’accès aux factures sont
        disponibles dans l’espace compte.
      </p>

      <h2>5. Facturation</h2>
      <p>
        Les factures sont générées via Stripe à partir du profil de facturation
        renseigné par l’acheteur (particulier ou professionnel : identité ou
        société, adresse, SIRET, TVA, e-mail de facturation). L’acheteur
        s’engage à fournir des informations exactes.
      </p>
      <p>
        Pour toute question de facturation :{" "}
        <a href={`mailto:${o.email}`}>{o.email}</a>.
      </p>

      <h2>6. Exécution de la prestation — livraison et disponibilité</h2>
      <p>
        Après paiement confirmé, AVOTE crédite la capacité participants
        correspondante (activation et/ou recharge) sur le compte ou
        l’événement concerné, conformément aux règles techniques du produit.
      </p>
      <p>
        La prestation a un caractère numérique : le crédit de capacité est
        délivré dès confirmation du paiement. Une activation achetée est
        ajoutée au stock du compte et devient disponible pour démarrer un
        événement en mode réel. Une recharge augmente la capacité de
        l’événement concerné dès confirmation du paiement, si l’événement est
        en mode réel et n’est pas terminé.
      </p>
      <p>
        Le service n’applique aucune date d’expiration automatique aux
        activations non consommées ni aux recharges déjà créditées. Aucune
        durée de validité commerciale distincte n’est paramétrée dans le
        produit à ce jour.
      </p>

      <h2>7. Droit de rétractation (consommateurs)</h2>
      <p>
        Conformément aux articles L221-18 et suivants du Code de la
        consommation, le consommateur dispose d’un délai de quatorze (14) jours
        pour exercer son droit de rétractation à compter de la conclusion du
        contrat, sans avoir à motiver sa décision.
      </p>
      <p>
        Pour exercer ce droit, le consommateur adresse sa demande claire à{" "}
        <a href={`mailto:${o.email}`}>{o.email}</a>, ou utilise le formulaire
        type ci-dessous. AVOTE rembourse les sommes versées dans les délais
        légaux, sous réserve des exceptions prévues par la loi.
      </p>
      <p>
        Conformément à l’article L221-28 du Code de la consommation, le droit
        de rétractation ne peut être exercé pour certains contrats de
        fourniture de contenu numérique non fourni sur un support matériel
        lorsque l’exécution a commencé après accord préalable exprès du
        consommateur et renoncement exprès à son droit de rétractation. À la
        date des présentes CGV, le parcours de paiement ne recueille pas encore
        ce double consentement formalisé : en l’état, le droit de rétractation
        du consommateur n’est donc pas écarté sur ce fondement. Aucune case de
        renonciation n’est ajoutée au parcours Checkout.
      </p>
      <p>
        Les crédits sont mis à disposition dès confirmation du paiement. Une
        activation peut ensuite être consommée en démarrant un événement en
        mode réel ; une recharge augmente immédiatement la capacité de
        l’événement. Les présentes CGV n’excluent pas automatiquement un
        remboursement au seul motif que des crédits auraient été consommés en
        tout ou partie. Toute demande, y compris après consommation, est
        examinée manuellement via{" "}
        <a href={`mailto:${o.email}`}>{o.email}</a>.
      </p>

      <h3>7.1. Formulaire type de rétractation</h3>
      <p>
        (Veuillez compléter et renvoyer le présent formulaire uniquement si
        vous souhaitez vous rétracter du contrat.)
      </p>
      <p>
        À l’attention de {o.legalName} (nom commercial {o.tradeName}),{" "}
        {o.addressOneLine}, e-mail : {o.email} :
      </p>
      <p>
        Je/nous (*) vous notifie/notifions (*) par la présente ma/notre (*)
        rétractation du contrat portant sur la prestation de services
        ci-dessous :
      </p>
      <ul>
        <li>Commandé le (*) / reçu le (*) : ____________________________</li>
        <li>Nom du (des) consommateur(s) : ____________________________</li>
        <li>
          Adresse du (des) consommateur(s) : ____________________________
        </li>
        <li>
          Signature du (des) consommateur(s) (uniquement en cas de
          notification de ce formulaire sur papier) :
          ____________________________
        </li>
        <li>Date : ____________________________</li>
      </ul>
      <p>(*) Rayez la mention inutile.</p>

      <h2>8. Réclamations et remboursements</h2>
      <p>
        Toute réclamation peut être adressée à{" "}
        <a href={`mailto:${o.email}`}>{o.email}</a>.
      </p>
      <p>
        En dehors des cas de rétractation ou des garanties légales, toute
        demande de remboursement peut être adressée à{" "}
        <a href={`mailto:${o.email}`}>{o.email}</a>. Elle sera examinée au cas
        par cas. Aucune procédure automatique de remboursement n’est
        implémentée dans le produit à ce jour.
      </p>

      <h2>9. Garanties légales relatives aux services numériques</h2>
      <p>
        Le consommateur bénéficie de plein droit de la{" "}
        <strong>garantie légale de conformité</strong> applicable aux contenus
        et services numériques, prévue aux articles L224-25-12 et suivants du
        Code de la consommation.
      </p>
      <ul>
        <li>
          AVOTE est responsable de la conformité du service numérique au
          contrat, y compris des mises à jour nécessaires au maintien de la
          conformité lorsque celles-ci sont prévues ;
        </li>
        <li>
          en cas de défaut de conformité, le consommateur peut exiger la mise
          en conformité du service, ou, à défaut, une réduction du prix ou la
          résolution du contrat, dans les conditions prévues par le Code de la
          consommation ;
        </li>
        <li>
          pour une prestation de fourniture unique (tel le crédit de capacité
          délivré après paiement), le professionnel répond des défauts de
          conformité qui apparaissent dans un délai de deux (2) ans à compter
          de la fourniture ;
        </li>
        <li>
          la garantie légale de conformité s’applique indépendamment de toute
          garantie commerciale éventuelle.
        </li>
      </ul>
      <p>
        Le consommateur bénéficie également des dispositions du Code civil
        relatives à la responsabilité du fait des produits défectueux et, le
        cas échéant, des vices cachés, dans les conditions légales. Aucune
        garantie commerciale supplémentaire n’est promise au-delà de la
        délivrance du crédit de capacité tel que décrit dans le produit.
      </p>

      <h2>10. Médiation de la consommation</h2>
      <p>
        Conformément aux articles L611-1 et suivants du Code de la
        consommation, tout consommateur a le droit de recourir gratuitement à
        un médiateur de la consommation en vue de la résolution amiable d’un
        litige l’opposant à un professionnel.
      </p>
      <p>
        À la date des présentes CGV,{" "}
        <strong>
          aucun médiateur de la consommation n’a encore été désigné
        </strong>{" "}
        par AVOTE. Cette désignation est requise avant toute commercialisation
        live auprès des consommateurs. En attendant, vous pouvez adresser toute
        réclamation à <a href={`mailto:${o.email}`}>{o.email}</a>, puis saisir
        les juridictions compétentes si nécessaire.
      </p>

      <h2>11. Responsabilité</h2>
      <p>
        AVOTE met en œuvre les moyens raisonnables pour délivrer la capacité
        achetée. Sous réserve des dispositions légales impératives,
        notamment des droits irréductibles du consommateur, AVOTE ne répond
        pas des dommages indirects ni des conséquences liées à l’organisation
        de l’événement par le client. Aucune limitation de responsabilité ne
        s’applique en cas de dol ou de faute lourde, ni lorsqu’une règle
        d’ordre public l’interdit. Aucun plafond contractuel de responsabilité
        n’est fixé par les présentes CGV.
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
