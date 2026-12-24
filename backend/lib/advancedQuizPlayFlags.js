/**
 * V1I.C — activation du jeu Quiz avancé.
 *
 * Production : les deux drapeaux restent fermés tant qu’aucune variable
 * d’environnement n’est posée explicitement.
 *
 * - AVOTE_ADVANCED_QUIZ_SS_PLAY=1  → autorise uniquement le Libre-service
 * - AVOTE_ADVANCED_QUIZ_LIVE_PLAY → ignoré dans ce lot (Live reste fermé)
 *
 * playEnabled / advancedQuizPlayEnabled restent false dans les payloads A+B.
 * Le Live n’est jamais ouvert par selfServicePlayEnabled.
 *
 * Désactivation : retirer AVOTE_ADVANCED_QUIZ_SS_PLAY (ou toute valeur ≠ 1).
 * Les routes participant répondent alors 403 ADVANCED_QUIZ_PLAY_DISABLED.
 */

function envFlagOn(name) {
  return String(process.env[name] || "").trim() === "1";
}

function advancedQuizSelfServicePlayEnabled() {
  return envFlagOn("AVOTE_ADVANCED_QUIZ_SS_PLAY");
}

/** Live fermé pour V1I.C, même si une variable d’environnement serait posée. */
function advancedQuizLivePlayEnabled() {
  return false;
}

function advancedQuizPublicPlayEnabled() {
  return advancedQuizSelfServicePlayEnabled() || advancedQuizLivePlayEnabled();
}

module.exports = {
  advancedQuizSelfServicePlayEnabled,
  advancedQuizLivePlayEnabled,
  advancedQuizPublicPlayEnabled,
};
