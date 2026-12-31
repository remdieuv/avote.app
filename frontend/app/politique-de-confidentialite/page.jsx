import Link from "next/link";
import { LegalDocumentShell } from "@/components/legal/LegalDocumentShell";
import {
  PRIVACY_UPDATED_AT,
  LEGAL_OPERATOR,
  LEGAL_OTHER_PROCESSORS,
  LEGAL_TECH_PROCESSORS,
} from "@/lib/legalSite";
import { canonicalUrl } from "@/lib/siteSeo";

const PATH = "/politique-de-confidentialite";
const TITLE = "Politique de confidentialité";
const DESCRIPTION =
  "Politique de confidentialité AVOTE : données personnelles, cookies, droits RGPD et responsabilités.";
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

export default function PolitiqueConfidentialitePage() {
  const o = LEGAL_OPERATOR;

  return (
    <LegalDocumentShell
      title={TITLE}
      lead="Comment AVOTE traite les données personnelles dans le cadre du service de vote et d’interaction en direct."
      currentPath={PATH}
      updatedAt={PRIVACY_UPDATED_AT}
    >
      <h2>1. Responsables du traitement</h2>
      <p>
        AVOTE et les organisateurs n’ont pas le même rôle selon le traitement
        concerné. Cette distinction est précisée ci-dessous.
      </p>

      <h3>1.1. Traitements dont AVOTE est responsable</h3>
      <p>
        Pour les comptes, l’authentification, la sécurité de la plateforme, la
        facturation, le support et les signalements traités par AVOTE, le
        responsable du traitement est :
      </p>
      <ul className="av-legal-meta-list">
        <li>
          <span>Exploitant</span> {o.legalName} (nom commercial {o.tradeName})
        </li>
        <li>
          <span>SIRET</span> {o.siret}
        </li>
        <li>
          <span>Adresse</span> {o.addressOneLine}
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
        Aucun délégué à la protection des données (DPO) n’est désigné à ce
        jour. Pour toute question relative aux données personnelles, contactez{" "}
        <a href={`mailto:${o.email}`}>{o.email}</a>.
      </p>

      <h3>1.2. Traitements dont l’organisateur est responsable</h3>
      <p>
        Lorsque un participant renseigne un formulaire, un contact ou un
        concours nominatif configuré par l’organisateur, les informations sont
        destinées à <strong>l’organisateur</strong> de l’événement.
        L’organisateur détermine les finalités et les moyens de l’usage qu’il
        fait de ces données. AVOTE agit alors comme{" "}
        <strong>sous-traitant</strong> : collecte, stockage, affichage
        authentifié, export et suppression unitaire d’un contact pour le
        compte de l’organisateur. Le consentement marketing éventuel porte
        sur des communications de l’organisateur, n’est jamais précoché, et
        peut être accepté ou refusé. Si la case n’est pas proposée, aucun
        choix marketing n’est recueilli.
      </p>
      <p>
        L’organisateur est également responsable des contenus qu’il publie
        (textes, photos, articles, coordonnées de profil, messages de
        mini-site).
      </p>

      <h3>1.3. Votes, quiz et résultats</h3>
      <p>
        AVOTE est responsable du fonctionnement de la plateforme (unicité du
        vote, capacité, agrégats, sécurité technique). L’organisateur est
        responsable de l’usage qu’il fait des résultats de{" "}
        <strong>son</strong> événement.
      </p>

      <h2>2. Données traitées</h2>

      <h3>2.1. Compte, profils, identité publique et sessions</h3>
      <p>Lors de la création et de l’utilisation d’un compte AVOTE :</p>
      <ul>
        <li>adresse e-mail et mot de passe (stocké sous forme hachée) ;</li>
        <li>
          données de profil privé optionnelles : prénom, nom, téléphone, code
          pays, photo de profil ;
        </li>
        <li>
          identité publique participant : nom d’affichage public éventuellement
          choisi ;
        </li>
        <li>
          profils organisateur : nom d’affichage, identifiant public, biographie,
          image, site, catégorie, e-mail et téléphone publics, ville, pays,
          liens sociaux, statut public ;
        </li>
        <li>
          données de session et de sécurité (navigateur / système
          approximatifs, activité de sécurité) ;
        </li>
        <li>
          pour les comptes d’administration de la plateforme : secret MFA et
          codes de récupération, conservés sous forme protégée ;
        </li>
        <li>
          jetons liés à la vérification d’e-mail, au changement d’e-mail ou à
          la réinitialisation du mot de passe ;
        </li>
        <li>
          acceptations versionnées des CGU et, le cas échéant, des CGV.
        </li>
      </ul>
      <p>
        L’authentification Google n’est pas activée à la date de cette
        politique.
      </p>

      <h3>2.2. Votes, classements, contributions, quiz et likes</h3>
      <p>
        Les votes, classements, contributions, réponses de quiz et likes de
        photos sont <strong>pseudonymisés</strong>, et non anonymisés. Ils
        sont associés à un identifiant technique de session navigateur (
        <code>voterSessionId</code>, stocké en localStorage), sans e-mail, nom,
        adresse IP ni compte utilisateur sur l’enregistrement de vote
        lui-même. Cet identifiant sert à l’unicité du vote, au suivi de la
        capacité participants et aux likes. Il ne constitue pas une
        anonymisation irréversible : en cas de formulaire ou de concours
        renseigné, des données nominatives peuvent être liées à la même
        session. Un texte libre, un nuage de mots ou une réponse de quiz
        peuvent également révéler des informations sur la personne.
      </p>
      <p>
        Si le participant est connecté, AVOTE peut enregistrer le fait d’avoir
        participé à un événement, sans y associer le choix de vote.
      </p>

      <h3>2.3. Formulaires, contacts et concours nominatifs</h3>
      <p>
        Selon les champs configurés par l’organisateur : prénom, nom,
        téléphone, e-mail, réponses au formulaire, preuves de consentement, et
        lien éventuel à la session de vote. Les gagnants de tirages au sort
        peuvent également être enregistrés avec les coordonnées fournies.
        L’affichage public d’un gagnant est limité, le cas échéant, au prénom
        et à l’initiale du nom. Lorsque le consentement marketing est
        proposé, la preuve distingue l’acceptation, le refus et, si la case
        n’est pas proposée, l’absence de choix.
      </p>

      <h3>2.4. Commentaires, échanges, modération et signalements</h3>
      <p>
        Les commentaires et échanges d’un événement sont associés au compte
        de leur auteur et au nom d’affichage public. AVOTE et l’organisateur
        peuvent traiter des signalements ordinaires, des décisions de
        modération et des journaux associés.
      </p>
      <p>
        Un signalement de contenu potentiellement illicite peut être adressé
        sans compte, via le formulaire{" "}
        <Link href="/signaler-contenu-illicite">/signaler-contenu-illicite</Link>{" "}
        ou à contact@avote.app. Il comporte une explication. Hors signalement
        d’un contenu d’abus sexuel sur mineur, le nom et l’e-mail sont
        demandés pour l’accusé de réception et la décision. Un condensé
        (hash) de l’adresse IP et des informations de navigateur peuvent
        aussi être enregistrés. L’adresse IP n’est pas conservée en clair
        sur ce signalement. AVOTE est responsable du traitement de ces
        signalements.
      </p>

      <h3>2.5. Facturation, activations et factures</h3>
      <p>
        Pour les achats d’activations ou de recharges : identité ou raison
        sociale, SIRET, numéro de TVA, adresse de facturation, e-mail de
        facturation, identifiant client Stripe le cas échéant, historique de
        paiements, activations et factures. Les données de carte bancaire sont
        traitées par Stripe ; AVOTE n’enregistre pas le numéro de carte.
      </p>

      <h3>2.6. Photos et médias</h3>
      <p>
        Les photos de profil, images d’événement et autres médias sont
        hébergés pour le fonctionnement du service, notamment via Cloudinary
        et, le cas échéant, des fichiers servis par l’API. Les photos de
        compte sont destinées à un accès authentifié.
      </p>

      <h3>2.7. Contenus d’événement</h3>
      <p>
        Textes, photos, articles et éléments de mini-site publiés par
        l’organisateur sont hébergés pour le fonctionnement du service.
      </p>

      <h3>2.8. Journaux techniques</h3>
      <p>
        AVOTE traite des journaux techniques nécessaires au fonctionnement et
        à la sécurité : limitation de débit (identifiant de session de vote
        et/ou adresse IP, en mémoire, sur une fenêtre courte), journaux
        d’erreurs applicatives, et journaux des hébergeurs. La durée et le
        contenu détaillé des journaux d’hébergeur ne sont pas documentés dans
        le produit.
      </p>

      <h3>2.9. Demandes relatives aux données personnelles</h3>
      <p>
        Une demande d’export ou de suppression de compte, ainsi que les
        échanges avec {o.email}, peuvent contenir l’identité du demandeur, une
        note libre et les éléments nécessaires au suivi de la demande.
      </p>

      <h3>2.10. E-mails transactionnels</h3>
      <p>
        AVOTE peut envoyer des e-mails liés au compte (réinitialisation de mot
        de passe, vérification ou changement d’e-mail, confirmation de
        modification, suivi d’une demande). L’expéditeur technique peut être{" "}
        <code>noreply@avote.app</code>. Les reçus de paiement sont gérés via
        Stripe.
      </p>

      <h2>3. Finalités et bases légales</h2>
      <p>Les traitements d’AVOTE ont notamment pour finalités :</p>
      <ul>
        <li>
          fournir le service (compte, authentification, événements, votes,
          diffusion, mini-sites) — exécution du contrat ou mesures
          précontractuelles ;
        </li>
        <li>
          sécuriser l’accès, prévenir les abus et traiter les signalements
          relevant d’AVOTE — intérêt légitime, et le cas échéant obligation
          légale ;
        </li>
        <li>
          gérer la facturation, les activations et les factures — exécution du
          contrat et obligation légale comptable ;
        </li>
        <li>
          permettre aux organisateurs de collecter des contacts et des
          inscriptions à un concours, pour leur compte — sous-traitance, selon
          les instructions et la base légale déterminées par l’organisateur ;
        </li>
        <li>
          recueillir, le cas échéant, un consentement marketing au profit de
          l’organisateur — consentement, jamais précoché ;
        </li>
        <li>
          répondre aux demandes adressées à {o.email} et traiter les demandes
          de droits — intérêt légitime et obligations RGPD ;
        </li>
        <li>
          conserver la preuve des acceptations CGU/CGV et des demandes
          relatives aux données personnelles — intérêt légitime.
        </li>
      </ul>
      <p>
        Lorsque l’organisateur est responsable du traitement, il lui appartient
        de déterminer et d’indiquer la base légale applicable à sa collecte.
      </p>

      <h2>4. Cookies et stockage local</h2>
      <p>
        AVOTE utilise des cookies et stockages techniques nécessaires au
        fonctionnement. Aucun bandeau de consentement aux cookies non
        essentiels n’est affiché, car le site public n’intègre pas, à la date
        de cette politique, de traceur publicitaire ou d’outil d’audience
        tiers.
      </p>
      <ul>
        <li>
          cookie <code>avote_token</code> (session de compte, httpOnly,
          SameSite=Lax, Secure en production, durée de 7 jours) ;
        </li>
        <li>
          cookie technique <code>avote_reh_*</code> pour certaines
          participations en mode test public (httpOnly, durée de 14 jours ;
          SameSite=None en production lorsque le front et l’API sont sur des
          domaines distincts) ;
        </li>
        <li>
          localStorage <code>avote:voter-session-id</code> pour l’unicité des
          votes, ainsi que des marqueurs locaux de votes déjà émis ;
        </li>
        <li>
          sessionStorage pour les brouillons et l’état « déjà envoyé » des
          formulaires de contact, et pour certains jetons de répétition ;
        </li>
        <li>
          d’autres clés locales de préférence d’interface (régie, projection,
          brouillon de création d’événement) peuvent être utilisées pour le
          confort d’usage.
        </li>
      </ul>
      <p>
        À la date de cette politique, le code du site public AVOTE n’intègre
        pas Google Analytics, Google Tag Manager, gtag ni Plausible. Les
        tableaux de bord « analytics » proposés aux organisateurs présentent
        des agrégats de participation, et non un tracking publicitaire. Les
        images éventuellement chargées depuis Cloudinary correspondent à
        l’affichage d’un média, et non à un traceur publicitaire.
      </p>

      <h2>5. Destinataires et sous-traitants</h2>
      <p>
        Les données peuvent être accessibles aux personnes habilitées d’AVOTE
        (support et administration de la plateforme), aux organisateurs pour
        les données de leurs événements et contacts, ainsi qu’aux prestataires
        techniques suivants, dans la limite de leurs missions :
      </p>
      <ul>
        {LEGAL_TECH_PROCESSORS.map((p) => (
          <li key={p.role}>
            <strong>{p.role} :</strong> {p.name}
            {p.address ? ` — ${p.address}` : ""}
            {p.phone ? ` — Tél. ${p.phone}` : ""}
            {p.email ? ` — ${p.email}` : ""}
            {p.extra ? ` ${p.extra}` : ""}
          </li>
        ))}
      </ul>
      <p>
        AVOTE recourt également aux prestataires suivants, distincts des
        hébergeurs techniques, pour la téléphonie professionnelle et le canal
        WhatsApp Business :
      </p>
      <ul>
        {LEGAL_OTHER_PROCESSORS.map((p) => (
          <li key={p.role}>
            <strong>{p.role} :</strong> {p.name}
            {p.address ? ` — ${p.address}` : ""}
            {p.phone ? ` — Tél. ${p.phone}` : ""}
            {p.email ? ` — ${p.email}` : ""}
            {p.extra ? ` ${p.extra}` : ""}
          </li>
        ))}
      </ul>
      <p>
        Certains de ces prestataires ont un siège publié hors de l’Espace
        économique européen (notamment États-Unis, Singapour ou Israël, selon
        les adresses ci-dessus). Les régions réelles d’hébergement, les
        contrats de sous-traitance avec ces prestataires et les mécanismes de
        transfert éventuellement applicables ne sont pas confirmés dans le
        produit à la date de cette politique. Ils feront l’objet d’une
        vérification contractuelle distincte. AVOTE ne présente donc pas, à ce
        stade, de garantie de transfert comme déjà établie prestataire par
        prestataire. Les sièges publiés ci-dessus sont ceux déjà indiqués dans
        les documents légaux. Pour toute question :{" "}
        <a href={`mailto:${o.email}`}>{o.email}</a>.
      </p>
      <p>
        Le prestataire d’envoi d’e-mails réellement utilisé en production
        (Resend et/ou un serveur SMTP configuré par l’éditeur) n’est nommé
        plus précisément que lorsque son identité est confirmée.
      </p>

      <h2>6. Durée de conservation</h2>
      <p>
        Les règles de conservation suivantes s’appliquent. Aucune suppression
        automatique des événements n’est mise en place.
      </p>
      <ul>
        <li>
          <strong>Comptes et profils</strong> : tant que le compte existe,
          sous réserve des obligations de conservation. La suppression de
          compte n’est pas automatique : elle reste une demande, formulée
          depuis l’espace « Mes données personnelles » ou auprès de{" "}
          {o.email}, puis exécutée manuellement par un administrateur.
        </li>
        <li>
          <strong>Événements et résultats</strong> : conservation de
          l’historique tant qu’elle reste nécessaire aux finalités définies.
          Aucune suppression automatique des événements n’est mise en place à
          la date de cette politique.
        </li>
        <li>
          <strong>Contacts, formulaires et concours</strong> : selon les
          finalités et durées définies par l’organisateur, responsable de ces
          traitements. L’organisateur peut supprimer un contact depuis son
          espace authentifié.
        </li>
        <li>
          <strong>Activations achetées</strong> : sans expiration.
        </li>
        <li>
          <strong>Factures</strong> : 10 ans.
        </li>
        <li>
          <strong>Journaux de sécurité du compte</strong> : 90 jours. Cette
          durée est déjà appliquée.
        </li>
        <li>
          <strong>Sessions et jetons</strong> : les sessions déjà révoquées
          et les jetons déjà expirés ou utilisés sont purgés. Aucune durée
          supplémentaire n’est fixée pour une session encore active.
        </li>
        <li>
          <strong>Demandes relatives aux données personnelles</strong> :
          conservation proportionnée au besoin de preuve.
        </li>
      </ul>

      <h2>7. Vos droits</h2>
      <p>
        Conformément au RGPD et à la loi « Informatique et Libertés », vous
        disposez notamment des droits d’accès, de rectification, d’effacement,
        de limitation, d’opposition, de portabilité le cas échéant, et du droit
        d’introduire une réclamation auprès de la CNIL (
        <a
          href="https://www.cnil.fr"
          rel="noopener noreferrer"
          target="_blank"
        >
          www.cnil.fr
        </a>
        ).
      </p>
      <p>
        Lorsque le traitement repose sur votre consentement (par exemple un
        consentement marketing recueilli au profit d’un organisateur), vous
        pouvez retirer ce consentement à tout moment, sans que cela n’affecte
        la licéité du traitement effectué avant le retrait. Le retrait
        s’exerce auprès de l’organisateur concerné pour les communications
        qu’il émet. Pour d’éventuels consentements personnels enregistrés sur
        votre compte AVOTE, vous pouvez les consulter et les retirer depuis{" "}
        <Link href="/admin/account/donnees">Mes données personnelles</Link>{" "}
        (espace connecté). À ce jour, AVOTE ne collecte pas de consentement
        marketing ou de notification au niveau du compte.
      </p>
      <p>
        Depuis votre espace personnel (
        <Link href="/admin/account/donnees">Mes données personnelles</Link>
        ), vous pouvez télécharger un export ZIP de vos données de compte
        (identité, profils organisateurs, modèles, historique d’achats et
        d’activations, événements, favoris, organisateurs suivis,
        participations, invitations, commentaires, éléments de modération vous
        concernant, acceptations CGU/CGV, nom d’affichage public,
        consentements). Cet export exclut les mots de passe et secrets, les
        données de tiers (notamment les contacts collectés pour vos
        événements) et les votes individuels des participants.
      </p>
      <p>
        Vous pouvez également y formuler une{" "}
        <strong>demande de suppression de compte</strong>, après confirmation
        d’identité. Cette demande est transmise à{" "}
        <a href={`mailto:${o.email}`}>{o.email}</a> et suivie dans la file
        administrative des demandes. Elle est traitée{" "}
        <strong>manuellement</strong> par un administrateur : aucune
        suppression automatique n’est déclenchée depuis l’interface. AVOTE
        répond dans un délai d’un mois à compter de la réception. Ce délai
        peut être prolongé lorsque la demande le justifie ; la prolongation
        est motivée et vous en êtes informé.
      </p>
      <p>
        Lorsqu’une suppression de compte est exécutée, le compte est
        anonymisé. Les événements et mini-sites associés sont dépubliés. Les
        contacts, contributions identifiantes et médias personnels sont
        supprimés. Des agrégats anonymes de résultats peuvent être conservés.
        Les factures et données nécessaires aux obligations légales
        comptables et fiscales sont conservées (factures : 10 ans). Les
        activations non utilisées liées au compte peuvent être perdues.
      </p>
      <p>
        Pour exercer vos autres droits relatifs aux traitements AVOTE :{" "}
        <a href={`mailto:${o.email}`}>{o.email}</a>. Le même délai d’un mois,
        éventuellement prolongé de façon motivée, s’applique. Pour les données
        collectées via un formulaire, un contact ou un concours d’événement,
        contactez en priorité l’organisateur concerné, responsable de ce
        traitement. L’organisateur peut supprimer un contact depuis son
        espace. AVOTE peut assister techniquement l’organisateur dans la
        mesure du possible.
      </p>
      <p>
        Les participants sans compte peuvent s’adresser à {o.email} pour les
        traitements dont AVOTE est responsable, en fournissant les éléments
        permettant de retrouver les données concernées.
      </p>

      <h2>8. Usages sensibles</h2>
      <p>
        AVOTE peut être utilisé par des collectivités, des associations, des
        organisations politiques ou des établissements scolaires. Ces usages
        ne sont pas exclus de façon systématique. Ils ne sont pas pour autant
        anodins.
      </p>
      <p>
        Les votes, textes libres, consultations ou formulaires peuvent révéler
        des opinions, notamment politiques, ou d’autres données sensibles.
        L’organisateur ne doit pas collecter plus de données que nécessaire.
        Il reste responsable de la base légale applicable et, le cas échéant,
        des conditions de l’article 9 du RGPD. AVOTE ne présente pas ces
        usages comme un traitement ordinaire.
      </p>
      <p>
        Il est interdit d’utiliser le service à des fins portant atteinte aux
        mineurs. AVOTE ne met pas en place de contrôle d’âge. L’organisateur
        reste responsable des précautions adaptées à son public.
      </p>
      <p>
        La pseudonymisation des votes ne constitue pas une anonymisation.
      </p>

      <h2>9. Sécurité</h2>
      <p>
        AVOTE met en œuvre des mesures techniques raisonnables
        (authentification par cookie httpOnly, hachage des mots de passe,
        MFA pour l’administration de la plateforme, contrôles d’origine sur
        certaines opérations, médias protégés). Aucune mesure ne garantit une
        sécurité absolue.
      </p>

      <h2>10. Documents connexes</h2>
      <ul>
        <li>
          <Link href="/mentions-legales">Mentions légales</Link>
        </li>
        <li>
          <Link href="/cgu">CGU</Link>
        </li>
        <li>
          <Link href="/cgv">CGV</Link>
        </li>
      </ul>
    </LegalDocumentShell>
  );
}
