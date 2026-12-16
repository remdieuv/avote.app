import Link from "next/link";
import { LegalDocumentShell } from "@/components/legal/LegalDocumentShell";
import {
  LEGAL_OPERATOR,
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
      <h2>1. Qui est responsable du traitement&nbsp;?</h2>
      <p>
        Pour les traitements liés à la plateforme AVOTE (comptes utilisateurs,
        fonctionnement technique du service, facturation des activations et
        recharges), le responsable de traitement est&nbsp;:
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
          <a href={`mailto:${o.email}`}>{o.email}</a> — {o.phoneDisplay}
        </li>
      </ul>
      <p>
        <strong>Cas particulier — formulaires / contacts organisateur :</strong>{" "}
        lorsque un participant renseigne un formulaire (contact, inscription,
        concours, consultation, etc.), les informations sont destinées à{" "}
        <strong>l’organisateur</strong> de l’événement. Dans ce cas,
        l’organisateur agit en principe comme responsable de traitement pour
        l’usage qu’il fait de ces données&nbsp;; AVOTE fournit l’outil technique
        de collecte, de stockage et d’export authentifié. Le consentement
        marketing éventuel porte sur des communications de{" "}
        <strong>l’organisateur</strong>, jamais précoché.
      </p>
      <p className="av-legal-callout">
        <strong>À valider juridiquement :</strong> qualification exacte
        (responsable / sous-traitant / responsabilités conjointes) entre AVOTE
        et les organisateurs pour les leads, et opportunité d’un DPA
        (contrat de sous-traitance). Aucun DPO n’est désigné à ce jour dans le
        produit.
      </p>

      <h2>2. Quelles données sont traitées&nbsp;?</h2>

      <h3>2.1. Compte utilisateur</h3>
      <p>Lors de la création et de l’utilisation d’un compte AVOTE&nbsp;:</p>
      <ul>
        <li>adresse e-mail et mot de passe (hashé)&nbsp;;</li>
        <li>
          données de profil privé optionnelles&nbsp;: prénom, nom, téléphone,
          code pays, photo de profil&nbsp;;
        </li>
        <li>
          données de sécurité de session (user-agent / navigateur / OS
          approximatifs, activité de sécurité)&nbsp;;
        </li>
        <li>
          jetons liés à la vérification d’e-mail, au changement d’e-mail ou à
          la réinitialisation du mot de passe.
        </li>
      </ul>
      <p>
        L’authentification Google est prévue techniquement mais non activée
        (reportée) à la date de cette politique.
      </p>

      <h3>2.2. Profils organisateur (publics ou non)</h3>
      <p>
        Un compte peut créer un ou plusieurs profils organisateur (personne ou
        organisation)&nbsp;: nom d’affichage, slug, biographie, image, site web,
        catégorie, e-mail / téléphone publics, ville, pays, liens sociaux,
        statut public. Ces informations, lorsqu’elles sont rendues publiques,
        sont visibles sur le site (ex. page organisateur, Discover, mini-sites).
      </p>

      <h3>2.3. Profil de facturation et paiements</h3>
      <p>
        Pour les achats d’activations ou de recharges&nbsp;: identité / raison
        sociale, SIRET, n° TVA, adresse de facturation, e-mail de facturation,
        identifiant client Stripe le cas échéant, historique de paiements et
        factures générées via Stripe. Les paiements carte sont traités par
        Stripe&nbsp;; AVOTE n’enregistre pas le numéro de carte bancaire.
      </p>

      <h3>2.4. Votes, quiz, sondages</h3>
      <p>
        Les votes sont associés à un identifiant technique de session navigateur
        (<code>voterSessionId</code>, stocké en localStorage), et non à une
        identité nominative (pas d’e-mail, nom, IP ou compte utilisateur sur
        l’enregistrement de vote). Il s’agit d’un pseudonyme technique permettant
        notamment l’unicité du vote et le suivi de capacité participants.
      </p>

      <h3>2.5. Formulaires / contacts / concours</h3>
      <p>
        Selon les champs configurés par l’organisateur&nbsp;: prénom, nom,
        téléphone, e-mail, réponses, preuves de consentement, lien éventuel à
        la session de vote. Les gagnants de tirages au sort peuvent également
        être enregistrés avec des coordonnées fournies.
      </p>

      <h3>2.6. Contenu d’événement</h3>
      <p>
        Textes, photos, articles, éléments de mini-site, invitations, etc.,
        publiés par l’organisateur. AVOTE héberge ces contenus pour le
        fonctionnement du service.
      </p>

      <h3>2.7. E-mails transactionnels</h3>
      <p>
        AVOTE peut envoyer des e-mails liés au compte (réinitialisation de mot
        de passe, vérification / changement d’e-mail, confirmation de
        modification). L’expéditeur technique peut être{" "}
        <code>noreply@avote.app</code> selon configuration. Les reçus de
        paiement sont gérés via Stripe.
      </p>

      <h2>3. Finalités et bases légales</h2>
      <p>Les traitements ont notamment pour finalités&nbsp;:</p>
      <ul>
        <li>
          fournir le service (compte, événements, votes, diffusion, mini-sites)&nbsp;;
        </li>
        <li>sécuriser l’accès (sessions, anti-abus, CSRF léger)&nbsp;;</li>
        <li>gérer la facturation et les factures&nbsp;;</li>
        <li>
          permettre aux organisateurs de collecter des contacts avec
          consentements&nbsp;;
        </li>
        <li>répondre aux demandes de support via {o.email}.</li>
      </ul>
      <p>
        Bases légales typiques (à confirmer juridiquement selon chaque
        traitement)&nbsp;: exécution du contrat / mesures précontractuelles,
        intérêt légitime (sécurité, amélioration du service), obligation légale
        (comptabilité / facturation), consentement (notamment communications
        marketing organisateur).
      </p>

      <h2>4. Cookies et stockage local</h2>
      <p>
        AVOTE utilise des cookies et stockages techniques nécessaires au
        fonctionnement&nbsp;:
      </p>
      <ul>
        <li>
          cookie <code>avote_token</code> (session compte, httpOnly, durée
          indicative de 7&nbsp;jours)&nbsp;;
        </li>
        <li>
          cookie technique <code>avote_reh_*</code> pour certaines participations
          en mode test public&nbsp;;
        </li>
        <li>
          localStorage <code>avote:voter-session-id</code> pour l’unicité des
          votes&nbsp;;
        </li>
        <li>
          clés locales liées aux brouillons / envois de formulaires leads.
        </li>
      </ul>
      <p>
        À la date de cette politique, AVOTE n’intègre pas de solution
        d’analytics marketing tierce de type Google Analytics ou Plausible, ni
        de bandeau cookies / CMP. Les «&nbsp;analytics&nbsp;» proposés aux
        organisateurs sont des tableaux de bord d’agrégats de participation,
        pas un tracking publicitaire.
      </p>
      <p className="av-legal-callout">
        <strong>À valider :</strong> si des traceurs non essentiels sont ajoutés
        ultérieurement, une mise à jour de cette politique et un mécanisme de
        consentement conforme ePrivacy / CNIL seront nécessaires.
      </p>

      <h2>5. Destinataires et sous-traitants</h2>
      <p>
        Données accessibles&nbsp;: équipes AVOTE (support / administration
        plateforme), organisateurs pour les données de leurs événements et
        contacts, et prestataires techniques ci-dessous dans la limite de leurs
        missions&nbsp;:
      </p>
      <ul>
        {LEGAL_TECH_PROCESSORS.map((p) => (
          <li key={p.role}>
            <strong>{p.role} :</strong> {p.name}. {p.note}
          </li>
        ))}
      </ul>
      <p>
        Des transferts hors UE peuvent intervenir selon la localisation de ces
        prestataires. Les garanties applicables (clauses contractuelles types,
        etc.) restent à documenter formellement.
      </p>

      <h2>6. Durées de conservation</h2>
      <p className="av-legal-callout">
        <strong>Information manquante :</strong> aucune politique de durée de
        conservation formalisée n’est définie dans le produit à ce jour (comptes,
        sessions, votes, leads, facturation, logs). Les durées devront être
        fixées et publiées après décision de {o.publicationDirector} /
        conseil.
      </p>

      <h2>7. Vos droits (RGPD)</h2>
      <p>
        Conformément au RGPD et à la loi «&nbsp;Informatique et Libertés&nbsp;»,
        vous disposez notamment des droits d’accès, de rectification,
        d’effacement, de limitation, d’opposition, de portabilité le cas
        échéant, et du droit d’introduire une réclamation auprès de la CNIL (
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
        Pour exercer vos droits relatifs aux traitements AVOTE&nbsp;:{" "}
        <a href={`mailto:${o.email}`}>{o.email}</a>. Pour les données collectées
        via un formulaire d’événement, contactez en priorité l’organisateur
        concerné&nbsp;; AVOTE peut relayer ou assister techniquement dans la
        mesure du possible.
      </p>
      <p className="av-legal-callout">
        <strong>Limite produit actuelle :</strong> il n’existe pas encore
        d’interface self-service de suppression de compte ni d’export RGPD
        «&nbsp;mes données&nbsp;» au niveau compte. Les demandes sont donc
        traitées manuellement via le contact ci-dessus, dans l’attente d’un
        éventuel Lot RGPD dédié.
      </p>

      <h2>8. Sécurité</h2>
      <p>
        AVOTE met en œuvre des mesures techniques raisonnables (authentification
        par cookie httpOnly, hachage des mots de passe, contrôles d’origine sur
        certaines mutations, médias protégés, etc.). Aucune mesure ne garantit
        une sécurité absolue.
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
