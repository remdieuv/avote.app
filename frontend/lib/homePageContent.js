/**
 * HOME.5 / HOME.7 — contenus marketing de la page d’accueil.
 * Uniquement des capacités réellement disponibles en production.
 */

export const HOME_HOW_STEPS = Object.freeze([
  {
    step: "01",
    title: "Créez votre événement",
    line: "Préparez vos questions et votre session avant le live.",
  },
  {
    step: "02",
    title: "Partagez le QR code",
    line: "Votre audience rejoint l’expérience en un scan, sans application à installer.",
  },
  {
    step: "03",
    title: "Les participants votent",
    line: "Réponse rapide sur mobile, en direct, depuis n’importe quel appareil.",
  },
  {
    step: "04",
    title: "Affichez les résultats",
    line: "Les réponses apparaissent instantanément sur écran ou en projection.",
  },
]);

export const HOME_MINISITE_SPACES = Object.freeze([
  { title: "Accueil", line: "Présentez votre événement." },
  { title: "Participer", line: "Donnez la parole à votre public." },
  { title: "Résultats", line: "Partagez résultats et statistiques." },
  { title: "Journal", line: "Actualités et articles interactifs." },
  { title: "Échanges", line: "Ouvrez la conversation autour de l’événement." },
  { title: "Galerie", line: "Photos et moments forts." },
  { title: "À propos", line: "Présentez votre organisation." },
]);

export const HOME_MINISITE_MOMENTS = Object.freeze([
  {
    icon: "📅",
    title: "Avant",
    line: "Invitez votre public et partagez toutes les informations utiles avant l’événement.",
  },
  {
    icon: "⚡",
    title: "Pendant",
    line: "En Live animé ou en Libre-service, ouvrez votes, quiz et échanges depuis une seule page.",
  },
  {
    icon: "✨",
    title: "Après",
    line: "Partagez les résultats, le journal, les échanges et la galerie.",
  },
]);

export const HOME_USE_CASES = Object.freeze([
  {
    id: "private",
    title: "Fêtes et événements privés",
    line: "Mariages, anniversaires, fêtes de famille, soirées entre amis, EVG et EVJF.",
    imageSrc: "/marketing/home-fetes-privees.webp",
    imageAlt:
      "Famille et amis réunis autour d’un gâteau d’anniversaire, participant avec leur smartphone",
  },
  {
    id: "festivals",
    title: "Événementiel et festivals",
    line: "Faites participer le public avant, pendant et après le rendez-vous.",
    imageSrc: "/marketing/home-evenementiel-festivals.webp",
    imageAlt:
      "Public d’un festival en plein air participant depuis son smartphone",
  },
  {
    id: "companies",
    title: "Entreprises",
    line: "Réunions, séminaires et temps collectifs plus vivants.",
    imageSrc: "/marketing/home-entreprises.webp",
    imageAlt:
      "Équipe en réunion participant à un vote depuis leur smartphone",
  },
  {
    id: "collectivities",
    title: "Collectivités",
    line: "Consultations citoyennes et moments de participation locale.",
    imageSrc: "/marketing/home-collectivites.webp",
    imageAlt:
      "Habitants participant à une consultation citoyenne depuis leur smartphone",
  },
  {
    id: "education",
    title: "Éducation et formation",
    line: "Quiz, avis et interactions en salle ou à distance.",
    imageSrc: "/marketing/home-education-formation.webp",
    imageAlt:
      "Étudiants en salle de formation répondant à un quiz sur smartphone",
  },
  {
    id: "associations",
    title: "Associations",
    line: "Votes, assemblées et animation de communauté.",
    imageSrc: "/marketing/home-associations.webp",
    imageAlt:
      "Membres d’une association réunis autour d’un projet, smartphone en main",
  },
  {
    id: "sport",
    title: "Sport et loisirs",
    line: "Pronostics, votes du public et animations de club.",
    imageSrc: "/marketing/home-sport-loisirs.webp",
    imageAlt:
      "Supporters dans une salle de sport participant depuis leur smartphone",
  },
  {
    id: "creators",
    title: "Créateurs de contenu",
    line: "Lives, communautés et rendez-vous interactifs avec votre audience.",
    imageSrc: "/marketing/home-createurs-contenu.webp",
    imageAlt:
      "Créatrice de contenu animant un live interactif avec son audience",
  },
]);

export const HOME_USE_CASE_IMAGE_WIDTH = 800;
export const HOME_USE_CASE_IMAGE_HEIGHT = 600;
export const HOME_MINISITE_IMAGE_SRC = "/marketing/minisite-avote.webp";
export const HOME_MINISITE_IMAGE_WIDTH = 1672;
export const HOME_MINISITE_IMAGE_HEIGHT = 941;

export const HOME_DISCOVER_EMPTY_TITLE = "Aucun événement à afficher";
export const HOME_DISCOVER_EMPTY =
  "Les prochains rendez-vous publics apparaîtront ici dès qu’ils seront publiés. Vous pouvez déjà parcourir l’annuaire.";
export const HOME_DISCOVER_EMPTY_FILTERED_TITLE = "Aucun résultat";
export const HOME_DISCOVER_EMPTY_FILTERED =
  "Aucun événement public ne correspond à cette recherche. Essayez un autre mot-clé, une autre ville ou un autre statut.";

export const HOME_MINISITE_DEMO_PATH = "/e/ma-ville-de-demain-demo";
export const HOME_JOIN_DEMO_PATH = "/join/demo";
export const HOME_FINAL_CTA_TITLE =
  "Et si votre prochain événement devenait participatif ?";
export const HOME_FINAL_CTA_LABEL = "Créer mon premier événement gratuitement";
