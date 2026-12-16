/**
 * Lot 7 — contenu FAQ page publique /aide.
 * Réponses calées sur les fonctionnalités présentes dans le code produit.
 */

import { FREE_PARTICIPANTS_LIMIT } from "./freeOffer.js";
import { PARTICIPANT_PACK_SIZES, PARTICIPANT_PACKS } from "./participantPacks.js";
import { LEGAL_OPERATOR } from "./legalSite.js";

export const HELP_PATH = "/aide";
export const HELP_CONTACT_EMAIL = LEGAL_OPERATOR.email;

/** Lien pied de page public. */
export const HELP_FOOTER_ITEM = Object.freeze({
  href: HELP_PATH,
  label: "Aide",
});

/**
 * @typedef {{ id: string; question: string; answerHtml: string }} HelpFaqItem
 * @typedef {{ id: string; title: string; items: readonly HelpFaqItem[] }} HelpFaqCategory
 */

const packListHtml = PARTICIPANT_PACK_SIZES.map((size) => {
  const meta = PARTICIPANT_PACKS[size];
  return `<li><strong>${meta.label}</strong> — ${meta.priceLabel} TTC</li>`;
}).join("");

/** @type {readonly HelpFaqCategory[]} */
export const HELP_FAQ_CATEGORIES = Object.freeze([
  {
    id: "premiers-pas",
    title: "Premiers pas sur AVOTE",
    items: Object.freeze([
      {
        id: "quest-ce-qu-avote",
        question: "Qu’est-ce qu’AVOTE ?",
        answerHtml: `<p>AVOTE est un service en ligne d’animation d’événements participatifs : votes, quiz, formulaires de contact, concours, diffusion en salle ou en streaming, et mini-sites événementiels.</p>`,
      },
      {
        id: "creer-un-compte",
        question: "Comment créer un compte ?",
        answerHtml: `<p>Ouvrez la page <a href="/login">Connexion</a>, choisissez « Créer un compte », puis renseignez votre e-mail et un mot de passe d’au moins 8 caractères. Après inscription, vous accédez à <a href="/admin/events">Mes événements</a>.</p><p>La connexion se fait uniquement par e-mail et mot de passe. La connexion Google n’est pas disponible pour le moment.</p>`,
      },
      {
        id: "offre-gratuite",
        question: "Que puis-je faire gratuitement ?",
        answerHtml: `<p>L’offre gratuite permanente permet un live réel jusqu’à <strong>${FREE_PARTICIPANTS_LIMIT} participants</strong> par événement, sans carte bancaire. Le <strong>MODE TEST</strong> permet de répéter gratuitement (votes, régie, projection) sans consommer d’activation.</p><p>Toutes les fonctionnalités produit sont incluses : seuls les plafonds de participants changent selon l’offre. Voir aussi la page <a href="/pricing">Tarifs</a>.</p>`,
      },
      {
        id: "premier-evenement",
        question: "Comment créer mon premier événement ?",
        answerHtml: `<p>Depuis <a href="/admin">Créer</a>, renseignez un titre, ajoutez vos questions, choisissez l’intention public ou privé, puis validez. Vous êtes ensuite redirigé vers la régie de l’événement pour préparer le live.</p>`,
      },
      {
        id: "decouvrir-demos",
        question: "Puis-je essayer sans compte ?",
        answerHtml: `<p>Oui. Des démos publiques sont disponibles : salle participant <a href="/join/demo">/join/demo</a>, page de vote <a href="/p/demo">/p/demo</a>, projection <a href="/screen/demo">/screen/demo</a>. L’annuaire <a href="/discover">Les événements</a> liste aussi les événements publics éligibles.</p>`,
      },
    ]),
  },
  {
    id: "creation-config",
    title: "Création et configuration d’un événement",
    items: Object.freeze([
      {
        id: "types-questions",
        question: "Quels types de questions puis-je créer ?",
        answerHtml: `<p>À la création et en régie, vous pouvez ajouter :</p><ul><li><strong>Choix unique</strong></li><li><strong>Choix multiples</strong></li><li><strong>Formulaire de contact</strong> (lead)</li><li><strong>Concours</strong> (lot, nombre de gagnants, tirage)</li><li><strong>Quiz</strong> (bonne réponse révélée après le vote)</li></ul><p>Les formulaires lead/concours acceptent jusqu’à 5 champs (texte, e-mail, téléphone, choix, consentement, etc.).</p>`,
      },
      {
        id: "public-prive",
        question: "Quelle différence entre événement public et privé ?",
        answerHtml: `<p>Un événement <strong>public</strong> peut apparaître dans Discover lorsqu’il remplit les critères (profil organisateur public, thème, date de début, etc.). Un événement <strong>privé</strong> reste accessible via les liens de participation ou d’invitation que vous partagez.</p>`,
      },
      {
        id: "personnalisation",
        question: "Comment personnaliser la salle et le mini-site ?",
        answerHtml: `<p>Dans l’espace organisateur de l’événement :</p><ul><li><strong>Admin salle</strong> — identité, infos &amp; liens, apparence (logo, couleurs, fond, thème).</li><li><strong>Admin mini-site</strong> — accueil, participer, résultats, journal, galerie, à propos, confidentialité, partage &amp; QR.</li></ul>`,
      },
      {
        id: "modeles-profils",
        question: "À quoi servent les modèles et les profils organisateurs ?",
        answerHtml: `<p>Les <a href="/admin/account/templates">modèles d’événement</a> permettent de réutiliser une structure (questions, réglages) pour de nouveaux lives. Les <a href="/admin/account/profiles">profils organisateurs</a> affichent votre identité publique (catégorie, réseaux) sur une page <code>/organizers/…</code> et conditionnent la visibilité Discover.</p>`,
      },
      {
        id: "invitations",
        question: "Comment inviter des personnes à un événement privé ?",
        answerHtml: `<p>Depuis la fiche événement, vous pouvez activer un lien d’invitation et le faire tourner si besoin. Les invités ouvrent une page <code>/invite/…</code>. Dans <a href="/admin/events">Mes événements</a>, l’onglet Invitations regroupe les accès souvenirs reçus.</p>`,
      },
    ]),
  },
  {
    id: "participation-votes",
    title: "Participation, votes et quiz",
    items: Object.freeze([
      {
        id: "comment-participer",
        question: "Comment les participants rejoignent-ils le live ?",
        answerHtml: `<p>Ils ouvrent la salle <code>/join/[slug]</code> (souvent via QR code affiché en projection), la page de vote <code>/p/[slug]</code>, le mini-site (onglet Participer), ou un lien d’invitation pour un événement privé.</p>`,
      },
      {
        id: "mode-test-vs-reel",
        question: "Quelle différence entre MODE TEST et MODE RÉEL ?",
        answerHtml: `<p><strong>MODE TEST</strong> : vous répétez le scénario (votes, régie, écrans) sans consommer d’activation. Un badge « MODE TEST » apparaît côté participants et projection.</p><p><strong>MODE RÉEL</strong> : vous démarrez le live officiel depuis la régie. L’offre gratuite couvre jusqu’à ${FREE_PARTICIPANTS_LIMIT} participants ; au-delà, une activation ou une recharge est nécessaire.</p>`,
      },
      {
        id: "quiz-concours",
        question: "Comment fonctionnent les quiz et les concours ?",
        answerHtml: `<p>Pour un <strong>quiz</strong>, la bonne réponse est révélée après le vote. Pour un <strong>concours</strong>, vous définissez le lot et le nombre de gagnants ; le tirage se lance depuis la régie. Les participants remplissent le formulaire associé le cas échéant.</p>`,
      },
      {
        id: "libre-service",
        question: "Puis-je laisser les participants répondre sans piloter en live ?",
        answerHtml: `<p>Oui, si l’événement est en mode consultation libre-service : la salle <code>/join</code> propose un catalogue de questions sans ouverture question par question en régie. Les concours ne sont pas disponibles dans ce mode.</p>`,
      },
    ]),
  },
  {
    id: "regie-diffusion",
    title: "Régie et diffusion en direct",
    items: Object.freeze([
      {
        id: "ouvrir-regie",
        question: "Où se trouve la régie ?",
        answerHtml: `<p>Depuis <a href="/admin/events">Mes événements</a>, ouvrez l’événement puis la régie (<code>/admin/events/…/live</code>). Le flux typique : préparer → ouvrir le vote → fermer → afficher les résultats → terminer. Vous pouvez aussi réordonner la playlist, ajouter une question en live, démarrer un chrono, ou sauter une question.</p>`,
      },
      {
        id: "projection-overlay",
        question: "Comment diffuser en salle ou sur OBS ?",
        answerHtml: `<p>Deux supports distincts :</p><ul><li><strong>Écran / projection</strong> — <code>/screen/[slug]</code> pour salle, TV ou capture vidéo (modes QR plein écran, focus résultats, etc.).</li><li><strong>Overlay OBS</strong> — <code>/overlay/[eventSlug]</code>, fond transparent pour intégration streaming.</li></ul>`,
      },
      {
        id: "telecommande",
        question: "Puis-je piloter depuis mon téléphone ?",
        answerHtml: `<p>Oui. Sur un navigateur mobile (viewport étroit), la régie bascule en <strong>télécommande</strong> : ouvrir/fermer le vote, afficher les résultats, chrono, question suivante, tirage concours, terminer. Un QR dédié facilite l’accès depuis la régie desktop.</p>`,
      },
      {
        id: "chrono",
        question: "Comment chronométrer une question ?",
        answerHtml: `<p>Depuis la régie (ou la télécommande), démarrez, mettez en pause ou reprenez le chrono de la question en scène. Le temps restant est synchronisé côté participants et écrans de diffusion.</p>`,
      },
    ]),
  },
  {
    id: "minisites",
    title: "Mini-sites événementiels",
    items: Object.freeze([
      {
        id: "quoi-minisite",
        question: "Qu’est-ce qu’un mini-site AVOTE ?",
        answerHtml: `<p>Chaque événement peut disposer d’un site public sous <code>/e/[slug]</code> avec des onglets : Accueil, Participer, Résultats, Journal, Galerie et À propos. Vous activez et configurez ces sections dans l’admin mini-site.</p>`,
      },
      {
        id: "journal-galerie",
        question: "Que contiennent le journal et la galerie ?",
        answerHtml: `<p>Le <strong>journal</strong> publie articles, actualités et Moments. La <strong>galerie</strong> présente des photos (showcase) avec possibilité de likes. Le contenu peut rester consultable après la fin de l’événement selon vos réglages de conservation.</p>`,
      },
      {
        id: "partage-minisite",
        question: "Comment partager le mini-site ?",
        answerHtml: `<p>Depuis l’admin mini-site (section Partage &amp; QR) et les composants de partage sur les pages publiques, vous pouvez copier l’URL et afficher un QR. Les pages d’accueil, journal et résultats exposent aussi des actions de partage.</p>`,
      },
    ]),
  },
  {
    id: "stats-resultats",
    title: "Statistiques et résultats",
    items: Object.freeze([
      {
        id: "stats-evenement",
        question: "Où voir les statistiques d’un événement ?",
        answerHtml: `<p>Ouvrez <strong>Statistiques</strong> sur la fiche événement (<code>/admin/event/…/analytics</code>) : vue d’ensemble, participation, résultats et analyse, avec filtres par type de question. Un tableau de bord multi-événements est aussi disponible dans <a href="/admin/analytics">Analytics</a>.</p>`,
      },
      {
        id: "exports",
        question: "Quels exports sont disponibles ?",
        answerHtml: `<p>Selon le contexte : <strong>Excel (.xlsx)</strong>, <strong>CSV</strong> (résultats, stats/analyse, contacts) et <strong>PDF</strong> de rapport. Les contacts / leads se gèrent aussi via Mes contacts et la page leads de l’événement.</p>`,
      },
      {
        id: "resultats-publics",
        question: "Les participants voient-ils les résultats ?",
        answerHtml: `<p>Oui, selon le pilotage : après vote en salle, sur l’écran de projection, et sur l’onglet Résultats du mini-site (détail par question possible). Les quiz affichent la bonne réponse ; les concours peuvent afficher le tirage et les gagnants.</p>`,
      },
      {
        id: "rapport-partage",
        question: "Puis-je partager un rapport sans donner accès à mon compte ?",
        answerHtml: `<p>Oui. Le tableau de bord organisateur permet de générer un lien de rapport partagé (jeton) consultable sur une page publique dédiée, sans connexion à votre espace.</p>`,
      },
    ]),
  },
  {
    id: "activations-achats",
    title: "Activations, achats et factures",
    items: Object.freeze([
      {
        id: "packs-disponibles",
        question: "Quelles sont les offres payantes ?",
        answerHtml: `<p>En plus de l’offre gratuite (${FREE_PARTICIPANTS_LIMIT} participants), des packs d’activation sont proposés :</p><ul>${packListHtml}</ul><p>Des <strong>recharges</strong> aux mêmes paliers permettent d’augmenter la capacité d’un événement. Toutes les fonctionnalités restent incluses ; il n’y a pas d’abonnement obligatoire. Détails sur <a href="/pricing">Tarifs</a>.</p>`,
      },
      {
        id: "ou-acheter",
        question: "Où acheter une activation ou une recharge ?",
        answerHtml: `<p>Depuis <a href="/admin/account/activations">Mes activations</a> (stock, achat, historique), la page <a href="/pricing">Tarifs</a>, ou via une recharge liée à un événement en régie / facturation. Le paiement passe par Stripe Checkout ; après paiement vous revenez sur la page de succès.</p>`,
      },
      {
        id: "factures",
        question: "Où trouver mes factures ?",
        answerHtml: `<p>Dans <a href="/admin/account/purchases">Achats et factures</a> : historique des paiements, téléchargement du PDF de facture Stripe, et profil de facturation (société, SIRET, TVA, adresse).</p><p>Les paiements sont actuellement opérés en <strong>MODE TEST Stripe</strong> (voir aussi les <a href="/cgv">CGV</a>).</p>`,
      },
    ]),
  },
  {
    id: "compte-securite",
    title: "Compte utilisateur et sécurité",
    items: Object.freeze([
      {
        id: "espace-personnel",
        question: "Que contient Mon espace personnel ?",
        answerHtml: `<p>Depuis <a href="/admin/account">Mon espace personnel</a> : vue d’ensemble, informations personnelles, profils organisateurs, modèles, activations, achats et factures, connexion et sécurité, organisateurs suivis — et cette page d’aide.</p>`,
      },
      {
        id: "mot-de-passe",
        question: "Comment réinitialiser mon mot de passe ?",
        answerHtml: `<p>Utilisez <a href="/forgot-password">Mot de passe oublié</a> pour recevoir un lien, puis définissez un nouveau mot de passe (au moins 8 caractères) sur la page de réinitialisation. Vous pouvez aussi changer le mot de passe depuis <a href="/admin/account/security">Connexion et sécurité</a> ; cela révoque vos autres sessions.</p>`,
      },
      {
        id: "email-sessions",
        question: "Comment gérer mon e-mail et mes sessions ?",
        answerHtml: `<p>Dans Connexion et sécurité : vérifier votre e-mail, changer d’adresse (confirmation par lien), consulter les appareils connectés (révoquer une session ou les autres), et l’activité récente (rétention d’environ 90 jours). L’authentification à deux facteurs n’est pas proposée pour le moment.</p>`,
      },
      {
        id: "contacter-support",
        question: "Comment contacter l’assistance ?",
        answerHtml: `<p>Écrivez à <a href="mailto:${HELP_CONTACT_EMAIL}">${HELP_CONTACT_EMAIL}</a>. Indiquez votre e-mail de compte, l’événement concerné et une description précise du besoin pour accélérer le traitement.</p>`,
      },
    ]),
  },
]);

/**
 * @returns {number}
 */
export function helpFaqItemCount() {
  return HELP_FAQ_CATEGORIES.reduce((n, cat) => n + cat.items.length, 0);
}
