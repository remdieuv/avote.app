/**
 * V1I — disponibilité du jeu Quiz avancé.
 *
 * Le Libre-service est ouvert normalement, sans variable d’environnement.
 * playEnabled / advancedQuizPlayEnabled / livePlayEnabled restent false :
 * le Live animé n’est pas développé (V1I.D).
 */

/** Live fermé tant que V1I.D n’est pas développé. */
function advancedQuizLivePlayEnabled() {
  return false;
}

module.exports = {
  advancedQuizLivePlayEnabled,
};
