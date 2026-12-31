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
 * @typedef {{
 *   id: string;
 *   title: string;
 *   introHtml?: string;
 *   items: readonly HelpFaqItem[];
 * }} HelpFaqCategory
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
        answerHtml: `<p>AVOTE est un service en ligne d’animation d’événements participatifs : votes, quiz, formulaires de contact, concours, diffusion en salle ou en streaming, et mini-sites événementiels.</p><p>Chaque événement se déroule dans l’un des deux modes de consultation : <strong>Live animé</strong> (pilotage question par question depuis la régie) ou <strong>Libre-service</strong> (participation autonome via un catalogue de questions). Vous choisissez le mode dans la régie de l’événement.</p>`,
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
        answerHtml: `<p>Depuis <a href="/admin">Créer</a>, renseignez le titre, la date, le lieu, les thèmes, la visibilité et le profil organisateur, puis validez. Vous êtes ensuite redirigé vers la Gestion des questions pour préparer les contenus de participation.</p>`,
      },
      {
        id: "decouvrir-demos",
        question: "Puis-je essayer sans compte ?",
        answerHtml: `<p>Oui. Des démos publiques sont disponibles : salle participant <a href="/join/demo">/join/demo</a>, page de vote <a href="/p/demo">/p/demo</a>, projection <a href="/screen/demo">/screen/demo</a>. L’annuaire <a href="/discover">Les événements</a> liste aussi les événements publics éligibles.</p>`,
      },
    ]),
  },
  {
    id: "mode-anime",
    title: "Mode animé — Événements en direct",
    introHtml: `<p>Le mode <strong>Live animé</strong> sert aux événements où un animateur pilote le déroulé en temps réel : une question à la fois, ouverture et fermeture du vote, chronométrage, projection salle et diffusion OBS. Contrairement au Libre-service, les participants ne choisissent pas librement parmi un catalogue : ils suivent la question mise en scène depuis la régie.</p>`,
    items: Object.freeze([
      {
        id: "live-fonctionnement",
        question: "Comment fonctionne le mode Live animé ?",
        answerHtml: `<p>Dans la régie, le sélecteur <strong>Mode de l’événement</strong> propose « Live animé » ou « Libre-service ». En Live animé, vous pilotez <strong>une question à la fois, en direct</strong>.</p><p>Le flux typique : préparer la question → ouvrir le vote → fermer → afficher les résultats → passer à la suivante, puis terminer l’événement. La playlist (ordre des questions) se gère dans la régie.</p>`,
      },
      {
        id: "live-config",
        question: "Comment configurer un événement en Live animé ?",
        answerHtml: `<p>Créez vos questions (choix unique, choix multiples, formulaire de contact, concours, quiz), personnalisez la salle et le mini-site si besoin, puis ouvrez la régie. Vérifiez que le mode sélectionné est <strong>Live animé</strong> (valeur par défaut). Vous pouvez basculer vers Libre-service tant que l’événement n’est pas verrouillé / terminé ; le changement de mode ne supprime ni les votes ni le slug.</p>`,
      },
      {
        id: "live-role-animateur",
        question: "Quel est le rôle de l’animateur et de la régie ?",
        answerHtml: `<p>L’animateur (ou régisseur) ouvre la régie depuis <a href="/admin/events">Mes événements</a> (<code>/admin/events/…/live</code>). C’est le poste de pilotage : playlist, ouverture/fermeture du vote, affichage des résultats, chrono, ajout d’une question en live, passage à la question suivante, tirage concours, et clôture de l’événement.</p>`,
      },
      {
        id: "ouvrir-regie",
        question: "Où se trouve la régie et comment piloter les questions ?",
        answerHtml: `<p>Depuis <a href="/admin/events">Mes événements</a>, ouvrez l’événement puis la régie. Vous pouvez réordonner la playlist, préparer une question, ouvrir ou fermer le vote, afficher les résultats, sauter une question, ou en ajouter une pendant le live. Les participants rejoignent la salle <code>/join/[slug]</code> (souvent via QR), la page <code>/p/[slug]</code>, le mini-site (onglet Participer), ou un lien d’invitation si l’événement est privé.</p>`,
      },
      {
        id: "chrono",
        question: "Comment chronométrer une question ?",
        answerHtml: `<p>Depuis la régie (ou la télécommande), démarrez, mettez en pause ou reprenez le chrono de la question en scène. Vous pouvez aussi régler la durée avant de démarrer le compte à rebours. Le temps restant est synchronisé côté participants et écrans de diffusion.</p>`,
      },
      {
        id: "projection-overlay",
        question: "Comment diffuser en salle ou sur OBS ?",
        answerHtml: `<p>Deux supports distincts, prévus pour le Live animé :</p><ul><li><strong>Écran / projection</strong> — <code>/screen/[slug]</code> pour salle, TV ou capture vidéo (modes QR plein écran, focus résultats, etc.).</li><li><strong>Overlay OBS</strong> — <code>/overlay/[eventSlug]</code>, fond transparent pour intégration streaming.</li></ul><p>En Libre-service, Screen et Overlay restent accessibles en « Diffusion avancée », mais l’écran salle affiche un message neutre avec QR (pas de « question courante » pilotée).</p>`,
      },
      {
        id: "telecommande",
        question: "Puis-je piloter depuis mon téléphone ?",
        answerHtml: `<p>Oui, en Live animé. Sur un navigateur mobile (viewport étroit), la régie bascule en <strong>télécommande</strong> : ouvrir/fermer le vote, afficher les résultats, chrono, question suivante, tirage concours, terminer. Un QR dédié facilite l’accès depuis la régie desktop. La télécommande n’est pas proposée comme parcours principal en Libre-service.</p>`,
      },
      {
        id: "live-resultats",
        question: "Comment afficher les résultats en direct ?",
        answerHtml: `<p>Après la fermeture du vote, utilisez « Afficher les résultats » dans la régie (ou la télécommande). Les résultats se mettent à jour en temps réel sur la salle participant, l’écran de projection et, selon configuration, l’onglet Résultats du mini-site. Les quiz révèlent la bonne réponse après le vote ; les concours se tirent depuis la régie.</p>`,
      },
    ]),
  },
  {
    id: "mode-libre-service",
    title: "Mode Libre-service — Participation autonome",
    introHtml: `<p>Le mode <strong>Libre-service</strong> sert aux consultations où le public participe <strong>à son rythme, sans régisseur connecté</strong> : catalogue de questions sur la salle <code>/join</code>, ouverture et pause de la consultation, sélection des questions visibles. Idéal pour des consultations qui restent ouvertes plusieurs jours ou semaines. Contrairement au Live animé, il n’y a pas de pilotage question par question ni de télécommande de scène.</p>`,
    items: Object.freeze([
      {
        id: "ss-fonctionnement",
        question: "Comment fonctionne le mode Libre-service ?",
        answerHtml: `<p>Après passage en Libre-service dans la régie (« Mode de l’événement »), l’espace central devient la <strong>gestion de la consultation</strong> : ouvrir / mettre en pause, choisir les questions proposées au public, consulter les résultats, et terminer l’événement.</p><p>Côté participants, la salle <code>/join</code> affiche un <strong>catalogue</strong> : chacun choisit une question, répond, puis peut revenir au catalogue. Aucune ouverture question par question depuis une régie live n’est nécessaire.</p>`,
      },
      {
        id: "ss-config",
        question: "Comment passer en Libre-service et configurer la consultation ?",
        answerHtml: `<p>Dans la régie, sélectionnez <strong>Libre-service</strong>. Au passage, la consultation démarre fermée (<code>selfServiceOpen</code> à faux) et les votes live sont fermés. Ensuite :</p><ul><li>cochez les questions à rendre <strong>visibles</strong> au public (plusieurs questions ouvertes en même temps sont autorisées) ;</li><li>cliquez sur <strong>Ouvrir la consultation</strong> pour autoriser les votes ;</li><li>utilisez <strong>Mettre en pause</strong> pour fermer temporairement les votes (réversible).</li></ul><p>Types non disponibles dans le catalogue Libre-service (V1) : concours, texte libre, nuage de mots, classement.</p>`,
      },
      {
        id: "ss-acces-autonome",
        question: "Comment les participants accèdent-ils et votent-ils en autonomie ?",
        answerHtml: `<p>Ils ouvrent la salle <code>/join/[slug]</code> (lien, QR, mini-site Participer, invitation privée). Tant que la consultation est ouverte, le catalogue liste les questions sélectionnées : ouvertes (votables) ou fermées (consultation / résultats selon le statut). Si la consultation est en pause, un message « Consultation en pause » s’affiche ; les questions visibles peuvent rester consultables en lecture selon le contexte.</p>`,
      },
      {
        id: "ss-duree",
        question: "Quelle durée pour une consultation Libre-service ?",
        answerHtml: `<p>Il n’y a pas de chrono de scène obligatoire comme en Live animé. La consultation reste ouverte tant que vous ne la mettez pas en pause et que l’événement n’est pas terminé. Vous pouvez donc laisser une consultation active <strong>plusieurs jours ou semaines</strong> sans rester connecté à la régie. La pause coupe temporairement les nouveaux votes ; « Terminer l’événement » clôture définitivement.</p>`,
      },
      {
        id: "ss-resultats",
        question: "Où voir les résultats en Libre-service ?",
        answerHtml: `<p>Dans la régie Libre-service, chaque question propose un accès <strong>Résultats</strong> (compteur de votes). Les participants voient aussi les résultats selon le statut de la question et le pilotage d’affichage côté salle / mini-site (onglet Résultats). L’écran de projection <code>/screen</code> n’affiche pas une « question courante » en Libre-service : message neutre + QR vers la salle.</p>`,
      },
      {
        id: "ss-cloture",
        question: "Comment mettre en pause ou clôturer la consultation ?",
        answerHtml: `<p><strong>Mettre en pause</strong> ferme temporairement la consultation (les participants ne peuvent plus voter) sans verrouiller l’événement : vous pouvez rouvrir plus tard.</p><p><strong>Terminer l’événement</strong> clôture définitivement : la consultation ne peut plus être rouverte, les votes et résultats sont conservés. Un événement verrouillé / terminé ne permet plus de changer de mode de consultation.</p>`,
      },
      {
        id: "ss-vs-live",
        question: "Quelles différences avec le Live animé ?",
        answerHtml: `<p>En résumé :</p><ul><li><strong>Pilotage</strong> — Live : une question à la fois depuis la régie. Libre-service : catalogue multi-questions, sans régisseur connecté.</li><li><strong>Ouverture</strong> — Live : ouvrir/fermer le vote par question. Libre-service : ouvrir/pause de toute la consultation + sélection des questions visibles.</li><li><strong>Chrono &amp; télécommande</strong> — outils de scène du Live ; pas le parcours principal en Libre-service.</li><li><strong>Concours</strong> — disponibles en Live ; exclus du catalogue Libre-service V1.</li><li><strong>Projection</strong> — Live : question / résultats en direct. Libre-service : écran neutre + QR (diffusion avancée optionnelle).</li></ul>`,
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
        answerHtml: `<p>À la création et en régie, vous pouvez ajouter :</p><ul><li><strong>Choix unique</strong></li><li><strong>Choix multiples</strong></li><li><strong>Formulaire de contact</strong> (lead)</li><li><strong>Concours</strong> (lot, nombre de gagnants, tirage) — en Live animé ; non proposés au catalogue Libre-service V1</li><li><strong>Quiz</strong> (bonne réponse révélée après le vote)</li></ul><p>Les formulaires lead/concours acceptent jusqu’à 5 champs (texte, e-mail, téléphone, choix, consentement, etc.).</p>`,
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
        question: "Comment les participants rejoignent-ils l’événement ?",
        answerHtml: `<p>Ils ouvrent la salle <code>/join/[slug]</code> (souvent via QR code), la page de vote <code>/p/[slug]</code>, le mini-site (onglet Participer), ou un lien d’invitation pour un événement privé.</p><p>En <strong>Live animé</strong>, la salle suit la question pilotée en régie. En <strong>Libre-service</strong>, la salle propose un catalogue de questions à parcourir en autonomie.</p>`,
      },
      {
        id: "mode-test-vs-reel",
        question: "Quelle différence entre MODE TEST et MODE RÉEL ?",
        answerHtml: `<p><strong>MODE TEST</strong> : vous répétez le scénario (votes, régie, écrans) sans consommer d’activation. Un badge « MODE TEST » apparaît côté participants et projection.</p><p><strong>MODE RÉEL</strong> : vous démarrez le live officiel depuis la régie. L’offre gratuite couvre jusqu’à ${FREE_PARTICIPANTS_LIMIT} participants ; au-delà, une activation ou une recharge est nécessaire.</p>`,
      },
      {
        id: "quiz-concours",
        question: "Comment fonctionnent les quiz et les concours ?",
        answerHtml: `<p>Pour un <strong>quiz</strong>, la bonne réponse est révélée après le vote (Live animé et Libre-service, si le type est éligible). Pour un <strong>concours</strong>, vous définissez le lot et le nombre de gagnants ; le tirage se lance depuis la régie en Live animé. Les concours ne sont pas disponibles dans le catalogue Libre-service.</p>`,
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
        answerHtml: `<p>Oui, selon le mode et le pilotage : après vote en salle, sur l’écran de projection (surtout en Live animé), et sur l’onglet Résultats du mini-site (détail par question possible). Les quiz affichent la bonne réponse ; les concours (Live) peuvent afficher le tirage et les gagnants.</p>`,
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
