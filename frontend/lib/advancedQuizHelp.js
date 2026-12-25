/**
 * V1I.A+B.5 — aides contextuelles du Quiz avancé uniquement.
 * Textes courts, alignés sur les règles réellement configurables.
 */

export const ADVANCED_QUIZ_HELP = Object.freeze({
  playModeKnowledge:
    "Les participants répondent sans limite de temps. Seules les bonnes réponses rapportent des points.",
  playModeTimed:
    "Les participants doivent répondre avant la fin du chronomètre. La rapidité ne rapporte pas de points supplémentaires.",
  playModeCompetition:
    "Une bonne réponse rapporte des points et un bonus de rapidité pouvant atteindre 50 % des points de la question.",
  defaultPoints:
    "Nombre de points attribués pour une réponse entièrement correcte. Une mauvaise réponse ne rapporte aucun point.",
  timerDuration: "Temps accordé pour répondre à chaque question.",
  timerCustom: "Permet de définir une durée différente des durées proposées.",
  shuffleAnswers: "Présenter les propositions dans un ordre aléatoire.",
  shuffleQuestions:
    "Ordre différent selon les participants. Sans effet en Live animé.",
  correctionPolicy:
    "Quand les participants pourront découvrir les bonnes réponses et leurs explications.",
  identityMode:
    "Pseudo généré automatiquement, pseudo choisi par le participant, ou compte AVOTE avec adresse e-mail vérifiée.",
  maxAttempts: "Nombre de tentatives autorisées par participant.",
  trainingAttempts:
    "Rejouer sans modifier le score officiel du classement.",
  rankingVisibility: "Qui peut consulter le classement.",
  rankingPublish:
    "Publication automatique du classement final, ou manuelle par l’organisateur.",
  description: "Contexte ou précision avant la réponse.",
  correctAnswer:
    "Identifier les réponses correctes. Si plusieurs sont correctes, le participant doit toutes les sélectionner, sans réponse incorrecte, pour obtenir les points.",
  bulkOptions: "Plusieurs propositions en une opération.",
  explanation:
    "Pourquoi une réponse est correcte, selon la politique de correction.",
  questionPoints: "Barème de cette question, ou celui du quiz.",
  questionTimer: "Durée de cette question, ou celle du quiz.",
  statusDraft: "Quiz en préparation.",
  statusReady: "Quiz correctement configuré. Ouvrez les participations depuis la régie.",
  statusIncomplete: "Complétez le titre, les questions et les bonnes réponses avant d’ouvrir les participations.",
  markReady: "AVOTE détecte automatiquement si le quiz est correctement configuré.",
  backToDraft: "Modifiez le quiz tant qu’il n’est pas lancé.",
  scheduledOpen:
    "Ouverture automatique du quiz en Libre-service, selon l’heure locale de saisie.",
  scheduledClose:
    "Fermeture automatique : plus de nouvelle tentative, puis 15 minutes pour terminer une tentative déjà commencée.",
  selfServiceOpen:
    "Ouvre les participations de ce quiz. Les autres quiz de l’événement restent indépendants.",
  selfServicePause:
    "Suspend les nouvelles participations. Les tentatives déjà commencées continuent et les résultats sont conservés.",
  selfServiceResume:
    "Autorise de nouveau les participations, dans la limite des tentatives de chaque participant.",
  selfServiceFinish:
    "Clôture définitive. Cette action est irréversible. Les tentatives commencées disposent d’au plus 15 minutes.",
  selfServiceClose:
    "Ferme définitivement les nouvelles participations. Les tentatives commencées disposent d’au plus 15 minutes.",
  selfServiceVisibility:
    "Affiche ou masque le quiz dans la salle publique. Masquer ne ferme pas les participations et conserve les tentatives déjà commencées.",
});

export const ADVANCED_QUIZ_PLAY_MODE_HELP = Object.freeze({
  KNOWLEDGE: ADVANCED_QUIZ_HELP.playModeKnowledge,
  TIMED: ADVANCED_QUIZ_HELP.playModeTimed,
  COMPETITION: ADVANCED_QUIZ_HELP.playModeCompetition,
});
