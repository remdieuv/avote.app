/**
 * V1J.A — aides contextuelles du module Concours uniquement.
 * Textes courts, alignés sur la configuration réellement disponible.
 */

export const CONTEST_HELP = Object.freeze({
  questionNone:
    "Les participants s’inscrivent sans répondre à des questions. La sélection se fait par tirage au sort.",
  questionWith:
    "Les participants répondent à une ou plusieurs questions. Le score peut conditionner le tirage ou le classement.",
  selectionFullDraw:
    "Tous les participants éligibles ont la même chance d’être tirés au sort.",
  selectionMinScore:
    "Choisissez combien de bonnes réponses, ou de points, sont nécessaires pour entrer dans le tirage. Le seuil suit le nombre de questions.",
  selectionRanking:
    "Les lots sont attribués selon le classement des scores, du plus élevé au plus bas.",
  freeParticipation:
    "La participation est gratuite. Aucun compte AVOTE n’est obligatoire.",
  participationSingle: "Chaque participant ne peut participer qu’une seule fois.",
  participationMultiple:
    "Un même participant peut participer plusieurs fois, dans la limite indiquée.",
  identityAnonymous:
    "L’identité n’est pas affichée publiquement. Les coordonnées, si elles sont collectées, restent réservées à l’organisateur.",
  identityNominative:
    "Le formulaire demande au moins un prénom et un e-mail ou un téléphone, pour identifier le participant et remettre un lot.",
  scheduleManual:
    "Vous ouvrirez et clôturerez le concours vous-même, selon le mode de l’événement.",
  scheduleScheduled:
    "Indiquez une date d’ouverture et une date de clôture. Le mode de l’événement détermine ensuite le pilotage.",
  eligibility:
    "Conditions que le participant doit remplir pour être éligible, par exemple un âge minimum ou une zone géographique.",
  prizes:
    "Ajoutez un ou plusieurs lots. La quantité et la valeur totale se calculent automatiquement lorsque toutes les valeurs sont renseignées.",
  prizeValue:
    "Valeur unitaire indicative d’un exemplaire. Elle n’entre dans le total que si chaque lot a une valeur.",
  substitutes:
    "Nombre de suppléants prévus si un gagnant ne peut pas recevoir le lot.",
  attributionOrder:
    "Ordre dans lequel les lots seront attribués, du premier au dernier.",
  onePrizePerWinner:
    "Par défaut, un même gagnant ne reçoit qu’un seul lot.",
  form:
    "Réutilise le formulaire de participation déjà utilisé pour les questions Contact et Concours. Maximum 5 champs.",
  collectContacts:
    "Les coordonnées servent à remettre un lot. En participation nominative, la collecte est obligatoire.",
  rulesGenerated:
    "Le modèle est généré à partir de la configuration. Vous pouvez le modifier. Il n’est pas juridiquement certifié.",
  rulesCustom:
    "Vous pouvez coller votre propre règlement. Il devra être validé avant de marquer le concours comme prêt.",
  rulesValidate:
    "La validation confirme que le règlement correspond à la configuration actuelle. Toute modification ultérieure demande une nouvelle validation.",
  rulesAcceptance:
    "L’acceptation du règlement sera obligatoire et enregistrée lors de la participation.",
  marketingConsent:
    "Le consentement commercial est distinct, facultatif et décoché par défaut.",
  retention:
    "Durée proposée : 90 jours après la clôture, sous réserve des obligations applicables.",
  statusDraft: "Concours en préparation.",
  statusReady:
    "Configuration complète et règlement validé. L’ouverture des participations sera disponible dans un lot suivant.",
  statusIncomplete:
    "Complétez les lots, le règlement et, le cas échéant, les questions avant de marquer le concours comme prêt.",
});
