import Link from "next/link";
import { LegalDocumentShell } from "@/components/legal/LegalDocumentShell";
import { CGU_UPDATED_AT, LEGAL_OPERATOR } from "@/lib/legalSite";
import { canonicalUrl } from "@/lib/siteSeo";

const PATH = "/cgu";
const TITLE = "Conditions générales d’utilisation";
const DESCRIPTION =
  "Conditions générales d’utilisation (CGU) du service AVOTE : comptes, événements, votes et responsabilités.";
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

export default function CguPage() {
  const o = LEGAL_OPERATOR;

  return (
    <LegalDocumentShell
      title={TITLE}
      lead="Les présentes CGU régissent l’accès et l’utilisation du service AVOTE (site, application web et fonctionnalités associées)."
      currentPath={PATH}
      updatedAt={CGU_UPDATED_AT}
    >
      <h2>1. Objet et éditeur</h2>
      <p>
        AVOTE est un service en ligne d’animation d’événements participatifs
        (votes, quiz, sondages, formulaires, diffusion, mini-sites), édité par{" "}
        <strong>{o.legalName}</strong> (nom commercial{" "}
        <strong>{o.tradeName}</strong>), SIRET {o.siret}, {o.addressOneLine}.
      </p>
      <p>
        L’utilisation du service implique l’acceptation des présentes CGU. Les
        achats d’activations et de recharges sont régis par les{" "}
        <Link href="/cgv">Conditions générales de vente</Link>. Le traitement
        des données personnelles est décrit dans la{" "}
        <Link href="/politique-de-confidentialite">
          Politique de confidentialité
        </Link>
        .
      </p>

      <h2>2. Définitions</h2>
      <ul>
        <li>
          <strong>Utilisateur</strong> : toute personne accédant au service
          (visiteur, participant, organisateur).
        </li>
        <li>
          <strong>Compte</strong> : espace authentifié permettant de créer et
          gérer des événements et des profils.
        </li>
        <li>
          <strong>Organisateur</strong> : utilisateur qui crée ou administre un
          événement et/ou un profil organisateur.
        </li>
        <li>
          <strong>Participant</strong> : personne qui vote ou interagit via les
          interfaces de participation (salle de vote, mini-site, etc.).
        </li>
      </ul>

      <h2>3. Accès au service</h2>
      <p>
        Le service est accessible via le site{" "}
        <a href={o.siteUrl} rel="noopener noreferrer">
          {o.siteDisplay}
        </a>{" "}
        et les URL associées. Certaines fonctionnalités nécessitent un compte
        (création d’événements, facturation, gestion des contacts, etc.). La
        participation à un vote live peut s’effectuer sans compte, via un
        identifiant technique de navigateur.
      </p>
      <p>
        AVOTE s’efforce d’assurer une disponibilité raisonnable du service,
        sans garantie d’accessibilité ininterrompue. Des maintenances, incidents
        ou dépendances chez des prestataires tiers peuvent survenir.
      </p>

      <h2>4. Compte et profils</h2>
      <p>
        L’inscription s’effectue par e-mail et mot de passe. La création d’un
        compte nécessite l’acceptation explicite des présentes CGU.
        L’utilisateur s’engage à fournir des informations exactes et à
        préserver la confidentialité de ses identifiants.
      </p>
      <p>
        Un compte peut comporter un profil privé (coordonnées non publiques) et
        un ou plusieurs <strong>profils organisateur</strong> (personne ou
        organisation), pouvant être rendus publics. L’organisateur est seul
        responsable des informations qu’il publie (biographie, contacts
        publics, contenus d’événement).
      </p>
      <p>
        L’utilisateur peut gérer ses sessions et la sécurité de son compte via
        les écrans prévus à cet effet. Une demande de suppression de compte
        peut être formulée depuis l’espace authentifié{" "}
        <Link href="/admin/account/donnees">Mes données personnelles</Link>,
        après confirmation d’identité. Cette demande est traitée{" "}
        <strong>manuellement</strong> par l’équipe AVOTE : aucune suppression
        automatique n’est déclenchée depuis l’interface. L’utilisateur peut
        aussi écrire à <a href={`mailto:${o.email}`}>{o.email}</a>.
      </p>

      <h2>5. Événements publics et privés</h2>
      <p>
        Un événement peut être configuré en visibilité{" "}
        <strong>privée</strong> (par défaut) ou <strong>publique</strong>. La
        visibilité publique conditionne notamment l’éligibilité à l’annuaire
        Discover et au référencement, sous réserve des critères du service.
        Elle ne constitue pas, à elle seule, un contrôle d’accès au vote live :
        l’accès à la salle de participation repose sur la connaissance de l’URL
        ou du slug (et, le cas échéant, sur d’autres dispositifs prévus par le
        produit, tels que des invitations pour certains espaces).
      </p>
      <p>
        L’organisateur choisit le mode de consultation (live ou libre-service),
        les questions, la capacité participants et les contenus associés. Un
        événement peut démarrer avec l’offre gratuite permanente (10
        participants) ou avec une activation ou une recharge payante (voir
        CGV).
      </p>

      <h2>6. Votes, quiz, sondages et pseudonymisation</h2>
      <p>
        Les participants peuvent répondre à différents types de questions
        (choix unique ou multiple, oui/non, notation, classement, texte libre,
        nuage de mots, quiz, concours, etc., selon les fonctionnalités
        activées).
      </p>
      <p>
        Les votes sont enregistrés de façon <strong>pseudonymisée</strong>, et
        non anonymisée : ils sont associés à un identifiant technique de
        session navigateur (<code>voterSessionId</code>), sans e-mail, nom,
        adresse IP ni compte utilisateur sur l’enregistrement de vote
        lui-même. Cet identifiant permet notamment l’unicité du vote et le
        suivi de capacité ; il ne constitue pas une anonymisation irréversible.
        Les résultats présentés sont principalement des agrégats. Lorsqu’un
        participant renseigne volontairement des données personnelles via un
        formulaire, un concours ou un dispositif équivalent, ces données
        peuvent être liées à la même session.
      </p>
      <p>
        Toute tentative de fraude, d’automatisation non autorisée ou de
        perturbation du service est interdite.
      </p>

      <h2>7. Collecte de contacts par les organisateurs</h2>
      <p>
        Les organisateurs peuvent configurer des formulaires (contact,
        inscription, concours, consultation citoyenne, formulaire
        personnalisé, etc.). Les informations saisies sont destinées à
        l’organisateur pour traiter la participation ou la demande ; elles ne
        sont pas affichées sur l’écran de diffusion ni dans la salle de vote.
        L’organisateur peut exporter ses contacts depuis son espace
        authentifié.
      </p>
      <p>
        L’organisateur est responsable du respect de la réglementation
        applicable à ses traitements (information des personnes, bases légales,
        conservation, communications marketing, etc.). AVOTE fournit l’outil et
        des mentions ainsi que des cases de consentement dans le parcours
        produit.
      </p>

      <h2>8. Contenu et responsabilités</h2>
      <h3>8.1. Responsabilité de l’organisateur</h3>
      <p>L’organisateur garantit notamment :</p>
      <ul>
        <li>
          la licéité des contenus qu’il publie (textes, images, articles,
          liens, données de profil) ;
        </li>
        <li>
          le respect des droits de tiers (propriété intellectuelle, image, vie
          privée) ;
        </li>
        <li>
          la conformité de ses événements et de ses collectes de données au
          droit applicable ;
        </li>
        <li>
          qu’il dispose des autorisations nécessaires pour organiser
          l’événement concerné.
        </li>
      </ul>

      <h3>8.2. Responsabilité d’AVOTE</h3>
      <p>
        AVOTE fournit une plateforme technique. AVOTE n’est pas partie aux
        relations entre organisateur et participants, et n’exerce pas de
        contrôle éditorial a priori sur les contenus de l’organisateur. Sous
        réserve des dispositions légales impératives, notamment des droits
        irréductibles du consommateur, AVOTE ne répond que des dommages
        directs prouvés résultant d’une faute d’AVOTE dans la fourniture du
        service. Aucune limitation de responsabilité ne s’applique en cas de
        dol ou de faute lourde, ni lorsqu’une règle d’ordre public l’interdit.
        Aucun plafond contractuel de responsabilité n’est fixé par les
        présentes CGU.
      </p>

      <h2>9. Comportements interdits</h2>
      <p>Il est notamment interdit :</p>
      <ul>
        <li>
          d’utiliser le service à des fins illicites, diffamatoires, haineuses,
          frauduleuses ou portant atteinte aux mineurs ;
        </li>
        <li>
          de tenter d’accéder sans autorisation aux comptes, données ou
          infrastructures ;
        </li>
        <li>
          d’entraver le fonctionnement du service (surcharge abusive,
          automatisation hostile, etc.).
        </li>
      </ul>
      <p>
        AVOTE peut suspendre ou restreindre l’accès en cas de manquement, sans
        préjudice des recours légaux.
      </p>

      <h2>10. Propriété intellectuelle</h2>
      <p>
        AVOTE demeure propriétaire de ses éléments de plateforme. Les contenus
        fournis par l’organisateur restent sa propriété ; l’organisateur
        concède à AVOTE une licence non exclusive nécessaire à l’hébergement, à
        l’affichage et au fonctionnement du service.
      </p>

      <h2>11. Évolution du service et des CGU</h2>
      <p>
        AVOTE peut faire évoluer le service et les présentes CGU. La date de
        mise à jour est indiquée en tête de page. Les titulaires de compte
        sont invités à accepter explicitement la version en vigueur, à
        l’inscription ou, pour un compte déjà créé, avant de reprendre les
        fonctionnalités authentifiées. Les participants sans compte ne sont
        pas tenus de créer un compte pour voter. Ces règles s’appliquent sous
        réserve des dispositions légales impératives.
      </p>

      <h2>12. Droit applicable et litiges</h2>
      <p>
        Les présentes CGU sont régies par le droit français. Sous réserve des
        règles impératives applicables aux consommateurs, les tribunaux
        français sont compétents.
      </p>
      <p>
        Contact : <a href={`mailto:${o.email}`}>{o.email}</a>
        {" — "}
        communication :{" "}
        <a href={`mailto:${o.communicationEmail}`}>{o.communicationEmail}</a>
        {" — "}
        <a href={`tel:${o.phoneTel}`}>{o.phoneDisplay}</a>
        {" — "}
        <a href={o.whatsappUrl} rel="noopener noreferrer" target="_blank">
          WhatsApp Business
        </a>
        .
      </p>
    </LegalDocumentShell>
  );
}
