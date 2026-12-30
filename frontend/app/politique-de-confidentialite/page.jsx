import Link from "next/link";
import { LegalDocumentShell } from "@/components/legal/LegalDocumentShell";
import {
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
    >
      <h2>1. Responsable du traitement</h2>
      <p>
        Pour les traitements liés à la plateforme AVOTE (comptes utilisateurs,
        fonctionnement technique du service, facturation des activations et
        recharges), le responsable du traitement est :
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
      <p>
        <strong>Formulaires et contacts collectés lors d’un événement :</strong>{" "}
        lorsque un participant renseigne un formulaire (contact, inscription,
        concours, consultation, etc.), les informations sont destinées à{" "}
        <strong>l’organisateur</strong> de l’événement. L’organisateur détermine
        les finalités et les moyens de l’usage qu’il fait de ces données ;
        AVOTE fournit l’outil technique de collecte, de stockage et d’export
        authentifié. Le consentement marketing éventuel porte sur des
        communications de <strong>l’organisateur</strong> et n’est jamais
        précoché.
      </p>

      <h2>2. Données traitées</h2>

      <h3>2.1. Compte utilisateur</h3>
      <p>Lors de la création et de l’utilisation d’un compte AVOTE :</p>
      <ul>
        <li>adresse e-mail et mot de passe (stocké sous forme hachée) ;</li>
        <li>
          données de profil privé optionnelles : prénom, nom, téléphone, code
          pays, photo de profil ;
        </li>
        <li>
          données de session et de sécurité (navigateur / système
          approximatifs, activité de sécurité) ;
        </li>
        <li>
          jetons liés à la vérification d’e-mail, au changement d’e-mail ou à
          la réinitialisation du mot de passe.
        </li>
      </ul>
      <p>
        L’authentification Google n’est pas activée à la date de cette
        politique.
      </p>

      <h3>2.2. Profils organisateur</h3>
      <p>
        Un compte peut créer un ou plusieurs profils organisateur (personne ou
        organisation) : nom d’affichage, identifiant public (slug), biographie,
        image, site web, catégorie, e-mail et téléphone publics, ville, pays,
        liens sociaux, statut public. Lorsqu’elles sont rendues publiques, ces
        informations sont visibles sur le site (page organisateur, annuaire
        Discover, mini-sites d’événements).
      </p>

      <h3>2.3. Facturation et paiements</h3>
      <p>
        Pour les achats d’activations ou de recharges : identité ou raison
        sociale, SIRET, numéro de TVA, adresse de facturation, e-mail de
        facturation, identifiant client Stripe le cas échéant, historique de
        paiements et factures. Les données de carte bancaire sont traitées par
        Stripe ; AVOTE n’enregistre pas le numéro de carte.
      </p>

      <h3>2.4. Votes, quiz et sondages</h3>
      <p>
        Les votes sont <strong>pseudonymisés</strong>, et non anonymisés. Ils
        sont associés à un identifiant technique de session navigateur (
        <code>voterSessionId</code>, stocké en localStorage), sans e-mail, nom,
        adresse IP ni compte utilisateur sur l’enregistrement de vote
        lui-même. Cet identifiant sert à l’unicité du vote et au suivi de la
        capacité participants. Il ne constitue pas une anonymisation
        irréversible : en cas de formulaire ou de concours renseigné, des
        données nominatives peuvent être liées à la même session.
      </p>

      <h3>2.5. Formulaires, contacts et concours</h3>
      <p>
        Selon les champs configurés par l’organisateur : prénom, nom,
        téléphone, e-mail, réponses au formulaire, preuves de consentement, et
        lien éventuel à la session de vote. Les gagnants de tirages au sort
        peuvent également être enregistrés avec les coordonnées fournies.
      </p>

      <h3>2.6. Contenus d’événement</h3>
      <p>
        Textes, photos, articles et éléments de mini-site publiés par
        l’organisateur sont hébergés pour le fonctionnement du service.
      </p>

      <h3>2.7. E-mails transactionnels</h3>
      <p>
        AVOTE peut envoyer des e-mails liés au compte (réinitialisation de mot
        de passe, vérification ou changement d’e-mail, confirmation de
        modification). L’expéditeur technique peut être{" "}
        <code>noreply@avote.app</code>. Les reçus de paiement sont gérés via
        Stripe.
      </p>

      <h2>3. Finalités et bases légales</h2>
      <p>Les traitements ont pour finalités :</p>
      <ul>
        <li>
          fournir le service (compte, événements, votes, diffusion,
          mini-sites) ;
        </li>
        <li>sécuriser l’accès (sessions, prévention des abus) ;</li>
        <li>gérer la facturation et les factures ;</li>
        <li>
          permettre aux organisateurs de collecter des contacts avec
          consentements ;
        </li>
        <li>répondre aux demandes adressées à {o.email}.</li>
      </ul>
      <p>
        Selon le cas, ces traitements reposent sur l’exécution du contrat (ou
        de mesures précontractuelles), l’intérêt légitime (sécurité du
        service), une obligation légale (comptabilité / facturation) ou le
        consentement (notamment pour les communications marketing de
        l’organisateur).
      </p>

      <h2>4. Cookies et stockage local</h2>
      <p>
        AVOTE utilise des cookies et stockages techniques nécessaires au
        fonctionnement :
      </p>
      <ul>
        <li>
          cookie <code>avote_token</code> (session de compte, httpOnly, durée
          de 7 jours) ;
        </li>
        <li>
          cookie technique <code>avote_reh_*</code> pour certaines
          participations en mode test public ;
        </li>
        <li>
          localStorage <code>avote:voter-session-id</code> pour l’unicité des
          votes ;
        </li>
        <li>
          clés locales liées aux brouillons ou envois de formulaires de
          contact.
        </li>
      </ul>
      <p>
        À la date de cette politique, le code du site public AVOTE n’intègre
        pas Google Analytics, Google Tag Manager, gtag ni Plausible. Aucun
        bandeau de consentement aux cookies non essentiels n’est affiché. Les
        tableaux de bord « analytics » proposés aux organisateurs présentent
        des agrégats de participation, et non un tracking publicitaire.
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
        Certains de ces prestataires sont situés hors de l’Espace économique
        européen. Les transferts de données personnelles vers ces pays
        s’effectuent uniquement dans le cadre des garanties prévues au chapitre
        V du RGPD, selon le mécanisme applicable au prestataire concerné
        (décision d’adéquation de la Commission européenne, clauses
        contractuelles types, ou autre outil reconnu). Les détails des
        garanties mises en place par chaque prestataire peuvent être obtenus
        sur demande auprès de{" "}
        <a href={`mailto:${o.email}`}>{o.email}</a> ou consultés dans la
        documentation du prestataire.
      </p>

      <h2>6. Durée de conservation</h2>
      <p>
        Les données sont conservées selon les critères suivants, puis
        supprimées ou anonymisées :
      </p>
      <ul>
        <li>
          <strong>Compte et profil</strong> : pendant la durée d’activité du
          compte, puis le temps nécessaire au traitement manuel d’une demande
          de suppression (formulée depuis l’espace « Mes données
          personnelles ») ou à la clôture du compte ;
        </li>
        <li>
          <strong>Sessions et sécurité</strong> : le temps nécessaire à la
          gestion de la session et à la sécurité du service (cookie de session
          limité dans le temps) ;
        </li>
        <li>
          <strong>Votes et identifiants de session de vote</strong> : le temps
          nécessaire au fonctionnement de l’événement et à l’unicité des
          réponses ;
        </li>
        <li>
          <strong>Contacts / formulaires</strong> : sous la responsabilité de
          l’organisateur, selon la finalité de sa collecte ;
        </li>
        <li>
          <strong>Facturation et paiements</strong> : pendant la durée exigée
          par les obligations légales comptables et fiscales applicables.
        </li>
      </ul>
      <p>
        Aucune grille de durées chiffrées distincte n’est publiée à ce jour au
        delà de ces critères.
      </p>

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
        (informations, profils organisateurs, modèles, historique d’achats et
        d’activations, événements, favoris, organisateurs suivis,
        consentements). Cet export exclut les mots de passe et secrets, les
        données de tiers (notamment les contacts collectés pour vos
        événements) et les votes individuels des participants.
      </p>
      <p>
        Vous pouvez également y formuler une{" "}
        <strong>demande de suppression de compte</strong>, après confirmation
        d’identité. Cette demande est transmise à{" "}
        <a href={`mailto:${o.email}`}>{o.email}</a> et traitée{" "}
        <strong>manuellement</strong> : aucune suppression automatique n’est
        déclenchée depuis l’interface. La clôture peut entraîner le retrait de
        vos événements, mini-sites, profils organisateurs et activations non
        utilisées. Les factures et données nécessaires aux obligations légales
        comptables et fiscales sont conservées.
      </p>
      <p>
        Pour exercer vos autres droits relatifs aux traitements AVOTE :{" "}
        <a href={`mailto:${o.email}`}>{o.email}</a>. Pour les données
        collectées via un formulaire d’événement, contactez en priorité
        l’organisateur concerné ; AVOTE peut assister techniquement dans la
        mesure du possible.
      </p>

      <h2>8. Sécurité</h2>
      <p>
        AVOTE met en œuvre des mesures techniques raisonnables
        (authentification par cookie httpOnly, hachage des mots de passe,
        contrôles d’origine sur certaines opérations, médias protégés). Aucune
        mesure ne garantit une sécurité absolue.
      </p>

      <h2>9. Documents connexes</h2>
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
