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
        après confirmation d’identité. Cette demande est suivie dans la file
        administrative des demandes et traitée <strong>manuellement</strong>{" "}
        par un administrateur : aucune suppression automatique n’est
        déclenchée depuis l’interface. AVOTE répond dans un délai d’un mois à
        compter de la réception. Ce délai peut être prolongé lorsque la
        demande le justifie ; la prolongation est motivée. Lorsqu’une
        suppression est exécutée, les événements et mini-sites sont
        dépubliés, les contacts, contributions identifiantes et médias
        personnels sont supprimés, des agrégats anonymes de résultats peuvent
        être conservés, et les factures sont conservées 10 ans. L’utilisateur
        peut aussi écrire à <a href={`mailto:${o.email}`}>{o.email}</a>.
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
        authentifié et supprimer unitairement un contact, après confirmation.
      </p>
      <p>
        Pour ces collectes, l’organisateur est responsable du traitement.
        AVOTE agit comme sous-traitant, dans les conditions de l’article 13.
        L’organisateur reste responsable du respect de la réglementation
        applicable (information des personnes, bases légales, conservation,
        communications marketing, etc.). AVOTE fournit l’outil et des mentions
        ainsi que des cases de consentement dans le parcours produit. Lorsque
        le consentement marketing est proposé, il n’est jamais précoché : le
        participant peut l’accepter ou le refuser. Si la case n’est pas
        proposée, aucun choix marketing n’est recueilli.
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

      <h2>9. Comportements interdits et usages sensibles</h2>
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
        AVOTE peut être utilisé par des collectivités, des associations, des
        organisations politiques ou des établissements scolaires. Ces usages
        ne sont pas exclus de façon systématique. Ils ne sont pas anodins :
        des votes, textes libres ou formulaires peuvent révéler des opinions,
        notamment politiques, ou d’autres données sensibles. L’organisateur
        ne collecte pas plus de données que nécessaire. Il reste responsable
        de la base légale applicable et, le cas échéant, des conditions de
        l’article 9 du RGPD. AVOTE ne met pas en place de contrôle d’âge.
      </p>
      <p>
        Les votes sont pseudonymisés. Cette pseudonymisation ne constitue pas
        une anonymisation.
      </p>
      <p>
        AVOTE peut suspendre ou restreindre l’accès en cas de manquement, sans
        préjudice des recours légaux.
      </p>

      <h2>10. Contenus, échanges et modération</h2>
      <p>
        Les contenus publiés sur AVOTE comprennent ceux de l’organisateur
        (textes, images, articles, messages, photos, données de profil) et
        ceux des participants (commentaires, réponses, textes libres, termes
        de nuage de mots), lorsque ces espaces sont ouverts. Ces contenus
        sont soumis aux interdictions de l’article 9.
      </p>
      <p>
        L’organisateur reste responsable des contenus qu’il publie. Il peut
        modérer les échanges de son événement. AVOTE héberge les contenus
        fournis par les destinataires du service, sans surveillance générale
        ni contrôle éditorial a priori.
      </p>
      <p>
        En cas de contenu illicite ou de manquement aux présentes CGU, AVOTE
        peut retirer, masquer, restreindre ou dépublier un contenu, suspendre
        des contributions ou un accès. Toute mesure fait l’objet d’un examen
        humain. Aucune décision n’est prise uniquement de façon automatique.
      </p>
      <p>
        Pour publier un commentaire ou une contribution, l’auteur accepte ces
        règles : respecter les présentes CGU, notamment les articles 9 et 10 ;
        ne pas publier de contenu illicite, haineux, diffamatoire, frauduleux
        ou portant atteinte aux mineurs.
      </p>
      <p>
        Un signalement ordinaire (désaccord ou commentaire inapproprié) se
        distingue d’un signalement de contenu potentiellement illicite. Pour
        signaler un contenu potentiellement illicite, utilisez le{" "}
        <Link href="/signaler-contenu-illicite">formulaire de signalement</Link>
        {" "}ou écrivez à <a href={`mailto:${o.email}`}>{o.email}</a>. Aucun
        compte n’est obligatoire.
      </p>
      <p>
        Lorsqu’AVOTE prend une mesure concernant un contenu ou un accès, la
        personne concernée en est informée lorsque ses coordonnées sont
        connues, avec le motif. Elle peut écrire à{" "}
        <a href={`mailto:${o.email}`}>{o.email}</a> et exercer les recours
        légaux. Les titulaires de compte peuvent aussi utiliser le{" "}
        <Link href="/admin/account/recours">parcours de recours</Link> prévu
        dans leur espace.
      </p>
      <p>
        Le point de contact pour les destinataires du service et pour les
        autorités est <a href={`mailto:${o.email}`}>{o.email}</a>. La
        communication se fait en français.
      </p>

      <h2>11. Propriété intellectuelle</h2>
      <p>
        AVOTE demeure propriétaire de ses éléments de plateforme. Les contenus
        fournis par l’organisateur restent sa propriété ; l’organisateur
        concède à AVOTE une licence non exclusive nécessaire à l’hébergement, à
        l’affichage et au fonctionnement du service.
      </p>

      <h2>12. Évolution du service et des CGU</h2>
      <p>
        AVOTE peut faire évoluer le service et les présentes CGU. La date de
        mise à jour est indiquée en tête de page. Les titulaires de compte
        sont invités à accepter explicitement la version en vigueur, à
        l’inscription ou, pour un compte déjà créé, avant de reprendre les
        fonctionnalités authentifiées. Les participants sans compte ne sont
        pas tenus de créer un compte pour voter. Ces règles s’appliquent sous
        réserve des dispositions légales impératives.
      </p>

      <h2>13. Accord de sous-traitance (article 28 du RGPD)</h2>
      <p>
        Lorsque AVOTE traite des données personnelles pour le compte d’un
        organisateur, les présentes clauses constituent l’accord de
        sous-traitance au sens de l’article 28 du RGPD. Elles s’appliquent
        notamment aux contacts, formulaires et concours nominatifs, aux
        données de participation liées à l’événement de l’organisateur, aux
        contenus d’événement contenant des données de tiers, et aux
        commentaires ouverts sur le mini-site de l’organisateur.
      </p>
      <p>
        Elles ne s’appliquent pas aux traitements dont AVOTE est responsable
        (comptes, authentification, sécurité de la plateforme, facturation,
        support AVOTE, signalements traités par AVOTE).
      </p>

      <h3>13.1. Objet, durée, nature et finalité</h3>
      <p>
        <strong>Objet.</strong> Fourniture de la plateforme AVOTE pour
        collecter, héberger, afficher, exporter et, le cas échéant, modérer
        des données liées aux événements de l’organisateur.
      </p>
      <p>
        <strong>Durée.</strong> La sous-traitance dure tant que l’organisateur
        utilise le service pour ces traitements, puis le temps nécessaire à
        la restitution ou à la suppression des données, sous réserve des
        obligations légales de conservation applicables à AVOTE.
      </p>
      <p>
        <strong>Nature.</strong> Collecte, enregistrement, organisation,
        conservation, consultation, export, hébergement, et suppression ou
        restitution selon les instructions documentées.
      </p>
      <p>
        <strong>Finalité.</strong> Permettre à l’organisateur d’animer son
        événement, d’en consulter les résultats et, s’il les a configurés, de
        gérer les contacts et inscriptions qu’il collecte.
      </p>

      <h3>13.2. Types de données et catégories de personnes</h3>
      <p>Peuvent notamment être traités pour le compte de l’organisateur :</p>
      <ul>
        <li>
          données d’identification et de contact saisies dans un formulaire
          ou un concours (prénom, nom, téléphone, e-mail, réponses,
          consentements) ;
        </li>
        <li>
          données de participation pseudonymisées (votes, classements,
          contributions, quiz, likes), sans que cette pseudonymisation
          constitue une anonymisation ;
        </li>
        <li>
          contenus publiés par l’organisateur pouvant contenir des données de
          tiers (textes, photos, messages) ;
        </li>
        <li>
          commentaires et éléments de modération liés à l’événement, lorsque
          les échanges sont ouverts.
        </li>
      </ul>
      <p>
        Personnes concernées : participants, personnes inscrites ou
        contactées via un formulaire ou un concours, et, le cas échéant,
        personnes apparaissant dans les contenus de l’événement.
      </p>

      <h3>13.3. Instructions documentées</h3>
      <p>
        AVOTE traite ces données uniquement sur instructions documentées de
        l’organisateur, y compris celles résultant de la configuration de
        l’événement, des présentes CGU et de la Politique de confidentialité,
        sauf obligation légale. Si AVOTE considère qu’une instruction
        constitue une violation du RGPD, il en informe l’organisateur.
      </p>

      <h3>13.4. Confidentialité</h3>
      <p>
        Les personnes autorisées par AVOTE à traiter ces données s’engagent à
        en respecter la confidentialité ou sont soumises à une obligation
        légale appropriée de confidentialité.
      </p>

      <h3>13.5. Sécurité</h3>
      <p>
        AVOTE met en œuvre des mesures techniques et organisationnelles
        raisonnables adaptées au service (accès authentifié de l’organisateur,
        absence d’affichage des contacts en salle ou en projection, hachage
        des mots de passe, cookie de session httpOnly). Aucune mesure ne
        garantit une sécurité absolue.
      </p>

      <h3>13.6. Sous-traitants ultérieurs</h3>
      <p>
        L’organisateur autorise AVOTE à recourir aux prestataires techniques
        listés dans la Politique de confidentialité et les mentions légales
        pour l’hébergement, la base de données, les médias, les paiements et
        l’envoi d’e-mails. AVOTE informe l’organisateur de tout changement
        prévu concernant l’ajout ou le remplacement de ces sous-traitants,
        afin de permettre à l’organisateur d’émettre des objections. Lorsque
        AVOTE recrute un sous-traitant ultérieur, il lui impose, dans la
        mesure des contrats effectivement conclus, les mêmes obligations de
        protection des données que celles prévues au présent article. AVOTE
        demeure responsable envers l’organisateur de l’exécution de ces
        obligations par le sous-traitant ultérieur. Les contrats, les
        régions d’hébergement et les mécanismes de transfert avec ces
        prestataires restent à confirmer ; ils ne sont pas présentés ici
        comme déjà vérifiés.
      </p>

      <h3>13.7. Assistance pour les droits des personnes</h3>
      <p>
        AVOTE aide l’organisateur, dans la mesure du possible et compte tenu
        de la nature du traitement, à répondre aux demandes d’exercice des
        droits des personnes. Les demandes relatives aux contacts d’un
        événement sont d’abord adressées à l’organisateur. L’organisateur
        peut supprimer unitairement un contact depuis son espace
        authentifié. AVOTE peut également assister par intervention
        technique.
      </p>

      <h3>13.8. Violations de données et assistance articles 32 à 36</h3>
      <p>
        AVOTE notifie à l’organisateur, dans les meilleurs délais après en
        avoir pris connaissance, toute violation de données personnelles
        affectant les traitements réalisés pour son compte, et lui communique
        les informations utiles dont il dispose pour permettre à
        l’organisateur de respecter ses propres obligations.
      </p>
      <p>
        Compte tenu de la nature du traitement et des informations dont
        AVOTE dispose, AVOTE aide l’organisateur à respecter les obligations
        prévues aux articles 32 à 36 du RGPD : sécurité du traitement,
        notification d’une violation, communication à la personne concernée,
        analyse d’impact relative à la protection des données, et
        consultation préalable de l’autorité de contrôle le cas échéant.
      </p>

      <h3>13.9. Audits</h3>
      <p>
        AVOTE met à la disposition de l’organisateur les informations
        nécessaires pour démontrer le respect des présentes clauses, et
        permet des audits raisonnables, y compris des inspections, conduits
        par l’organisateur ou un auditeur mandaté, dans le respect de la
        confidentialité, de la sécurité de la plateforme et d’un préavis
        raisonnable. Un audit ne doit pas compromettre les données d’autres
        organisateurs.
      </p>

      <h3>13.10. Restitution ou suppression en fin de contrat</h3>
      <p>
        Au terme de la sous-traitance, selon le choix de l’organisateur,
        AVOTE restitue ou supprime les données traitées pour son compte,
        sauf obligation légale de conservation. L’organisateur peut exporter
        ses contacts depuis son espace authentifié et en supprimer un
        unitairement. En cas de suppression du compte de l’organisateur, les
        événements et mini-sites sont dépubliés, les contacts et médias
        personnels liés sont supprimés, et des agrégats anonymes de
        résultats peuvent être conservés. La suppression d’un événement,
        lorsqu’elle est possible, entraîne la suppression en cascade des
        données associées en base. Aucune suppression automatique des
        événements n’est mise en place à la date des présentes CGU. Les
        factures restent conservées 10 ans lorsqu’une obligation légale
        l’impose à AVOTE.
      </p>

      <h3>13.11. Transferts</h3>
      <p>
        Certains prestataires d’AVOTE ont un siège publié hors de l’Espace
        économique européen. Les garanties de transfert, les régions
        d’hébergement et les contrats correspondants ne sont pas confirmés
        dans le produit à la date des présentes CGU. AVOTE ne décrit donc
        pas ici de mécanisme de transfert comme déjà établi. Les informations
        disponibles figurent dans la{" "}
        <Link href="/politique-de-confidentialite">
          Politique de confidentialité
        </Link>
        . Les confirmations contractuelles feront l’objet d’une vérification
        distincte.
      </p>

      <h2>14. Droit applicable et litiges</h2>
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
