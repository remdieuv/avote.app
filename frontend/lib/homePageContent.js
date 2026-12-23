/**
 * HOME.5 — contenus marketing de la page d’accueil.
 * Uniquement des capacités réellement disponibles en production.
 */

export const HOME_FEATURES = Object.freeze([
  {
    id: "votes",
    title: "Votes",
    line: "Faites choisir votre public et tranchez ensemble, simplement.",
    icon: "vote",
  },
  {
    id: "polls",
    title: "Sondages",
    line: "Recueillez les avis en choix unique, multiple ou questions ouvertes.",
    icon: "poll",
  },
  {
    id: "quiz",
    title: "Quiz",
    line: "Animez vos participants avec des questions et une bonne réponse.",
    icon: "quiz",
  },
  {
    id: "contest",
    title: "Concours",
    line: "Organisez une participation et un tirage au sort depuis la régie.",
    icon: "contest",
  },
  {
    id: "exchanges",
    title: "Échanges",
    line: "Ouvrez la conversation autour de votre événement, sur le mini-site.",
    icon: "exchanges",
  },
  {
    id: "contacts",
    title: "Collecte de contacts",
    line: "Proposez un formulaire de contact après la participation.",
    icon: "lead",
  },
]);

export const HOME_HOW_STEPS = Object.freeze([
  {
    step: "01",
    title: "Créez",
    line: "Préparez votre événement, vos questions et votre mini-site.",
  },
  {
    step: "02",
    title: "Partagez",
    line: "Invitez votre public par lien ou QR code, sans application.",
  },
  {
    step: "03",
    title: "Interagissez",
    line: "Faites participer en direct ou laissez chacun avancer à son rythme.",
  },
  {
    step: "04",
    title: "Analysez",
    line: "Consultez les résultats et prolongez l’événement après coup.",
  },
]);

export const HOME_MINISITE_MOMENTS = Object.freeze([
  {
    id: "before",
    title: "Avant",
    line: "Présentez l’événement, les informations utiles et invitez votre public.",
  },
  {
    id: "during",
    title: "Pendant",
    line: "Ouvrez la participation, les échanges et le suivi en un seul endroit.",
  },
  {
    id: "after",
    title: "Après",
    line: "Partagez les résultats, le journal, les articles et la galerie.",
  },
]);

export const HOME_MINISITE_SPACES = Object.freeze([
  { title: "Accueil", line: "L’identité et le programme de l’événement." },
  { title: "Participer", line: "L’accès aux votes, quiz et consultations." },
  { title: "Résultats", line: "Les réponses et statistiques à partager." },
  { title: "Journal", line: "Actualités, articles et moments forts." },
  { title: "Échanges", line: "La conversation autour de l’événement." },
  { title: "Galerie", line: "Photos et souvenirs à retrouver ensuite." },
]);

export const HOME_USE_CASES = Object.freeze([
  {
    id: "private",
    title: "Fêtes et événements privés",
    line: "Mariages, anniversaires, fêtes de famille, soirées entre amis, EVG et EVJF.",
    featured: true,
  },
  {
    id: "festivals",
    title: "Événementiel et festivals",
    line: "Faites participer le public avant, pendant et après le rendez-vous.",
  },
  {
    id: "companies",
    title: "Entreprises",
    line: "Réunions, séminaires et temps collectifs plus vivants.",
  },
  {
    id: "collectivities",
    title: "Collectivités",
    line: "Consultations citoyennes et moments de participation locale.",
  },
  {
    id: "education",
    title: "Éducation et formation",
    line: "Quiz, avis et interactions en salle ou à distance.",
  },
  {
    id: "associations",
    title: "Associations",
    line: "Votes, assemblées et animation de communauté.",
  },
  {
    id: "sport",
    title: "Sport et loisirs",
    line: "Pronostics, votes du public et animations de club.",
  },
  {
    id: "creators",
    title: "Créateurs de contenu",
    line: "Lives, communautés et rendez-vous interactifs avec votre audience.",
  },
]);

export const HOME_REASSURANCE = Object.freeze([
  "Sans application à installer",
  "Accessible sur ordinateur, tablette et smartphone",
  "Participation par QR code ou lien",
  "Événements publics ou privés",
  "En direct ou à son rythme",
  "Gratuit pour commencer",
]);

export const HOME_EVENTS_EMPTY =
  "Aucun événement public n’est affiché pour le moment. Les prochains rendez-vous apparaîtront ici dès qu’ils seront publiés.";

export const HOME_MINISITE_DEMO_PATH = "/e/ma-ville-de-demain-demo";
export const HOME_JOIN_DEMO_PATH = "/join/demo";
