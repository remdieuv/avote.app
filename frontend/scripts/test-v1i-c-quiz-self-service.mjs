/**
 * V1I.C — sources UI du parcours participant et du Libre-service.
 * node frontend/scripts/test-v1i-c-quiz-self-service.mjs
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");
const read = (rel) => readFileSync(join(root, rel), "utf8");

const joinHub = read("components/JoinLiveHub.jsx");
const catalog = read("components/SelfServiceJoinCatalog.jsx");
const play = read("components/AdvancedQuizParticipantPlay.jsx");
const editor = read("components/admin/AdvancedQuizEditor.jsx");
const regie = read("components/admin/SelfServiceRegieWorkspace.jsx");
const help = read("lib/advancedQuizHelp.js");
const contextual = read("components/help/ContextualHelp.jsx");
const server = readFileSync(join(root, "../backend/server.js"), "utf8");
const service = readFileSync(join(root, "../backend/lib/advancedQuizService.js"), "utf8");
const routes = readFileSync(join(root, "../backend/lib/advancedQuizRoutes.js"), "utf8");
const flags = readFileSync(join(root, "../backend/lib/advancedQuizPlayFlags.js"), "utf8");
const playSrc = readFileSync(join(root, "../backend/lib/advancedQuizPlay.js"), "utf8");

assert.match(joinHub, /AdvancedQuizParticipantPlay/);
assert.match(joinHub, /catalogQuizzes/);
assert.match(catalog, /self-service-quiz-catalog/);
assert.match(catalog, /onSelectQuiz/);
assert.match(play, /advanced-quiz-home/);
assert.match(play, /Commencer/);
assert.match(play, /Reprendre/);
assert.match(play, /Valider/);
assert.doesNotMatch(play, /classement|podium/i);
assert.match(editor, /Ouverture programmée/);
assert.match(editor, /Préparez le quiz ici/);
assert.doesNotMatch(editor, /Marquer prêt/);
assert.doesNotMatch(editor, /Fermer les participations/);
assert.doesNotMatch(editor, /Arrêt anticipé/);
assert.doesNotMatch(editor, /Ouvrir les participations/);
assert.match(regie, /Activités proposées au public/);
assert.match(regie, /mergeLandingPlaylist/);
assert.doesNotMatch(regie, /self-service-advanced-quizzes/);
assert.doesNotMatch(regie, /Le Live animé reste fermé/);
assert.doesNotMatch(regie, /Le jeu participant n’est pas encore activé/);
assert.doesNotMatch(regie, /autorisation Libre-service/);
assert.match(help, /scheduledOpen/);
assert.match(help, /scheduledClose/);
assert.match(contextual, /export function ContextualHelp/);
assert.match(server, /advancedQuizPlayEnabled: false/);
assert.match(server, /catalogQuizzes/);
assert.match(service, /selfServicePlayEnabled: true/);
assert.match(routes, /selfServicePlayEnabled: true/);
assert.match(routes, /livePlayEnabled: false/);
assert.doesNotMatch(flags, /AVOTE_ADVANCED_QUIZ_SS_PLAY/);
assert.doesNotMatch(flags, /process\.env/);
assert.doesNotMatch(playSrc, /AVOTE_ADVANCED_QUIZ_SS_PLAY/);
assert.doesNotMatch(server, /AVOTE_ADVANCED_QUIZ_SS_PLAY/);
assert.doesNotMatch(play, /qrcode|QR quiz/i);

console.log("OK — V1I.C sources participant / Libre-service");
