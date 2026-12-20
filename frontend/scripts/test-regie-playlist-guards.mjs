/**
 * Régie — guards UI playlist (↑↓ / Supprimer).
 * Exécution : node frontend/scripts/test-regie-playlist-guards.mjs
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  getRegiePlaylistActionState,
  pollHasDiffusionHistory,
  previewPlaylistReorder,
} from "../lib/regiePlaylistGuards.js";

const here = dirname(fileURLToPath(import.meta.url));
let failed = 0;

/** @param {string} name @param {() => void} fn */
function test(name, fn) {
  try {
    fn();
    console.log(`ok — ${name}`);
  } catch (e) {
    failed += 1;
    console.error(`FAIL — ${name}`);
    console.error(e);
  }
}

test("Verrouillé : pas de reorder ni delete", () => {
  const g = getRegiePlaylistActionState({
    isLocked: true,
    isLiveConsumed: false,
    isActivePoll: false,
    indexZeroBased: 1,
    totalPolls: 3,
    voteCount: 0,
    status: "DRAFT",
  });
  assert.equal(g.canReorderPlaylist, false);
  assert.equal(g.canMoveUp, false);
  assert.equal(g.canMoveDown, false);
  assert.equal(g.canDelete, false);
});

test("Milieu playlist : ↑ et ↓", () => {
  const g = getRegiePlaylistActionState({
    isLocked: false,
    isLiveConsumed: false,
    isActivePoll: false,
    indexZeroBased: 1,
    totalPolls: 3,
    voteCount: 0,
    status: "DRAFT",
  });
  assert.equal(g.canMoveUp, true);
  assert.equal(g.canMoveDown, true);
  assert.equal(g.canDelete, true);
});

test("Antenne : delete bloqué, reorder OK", () => {
  const g = getRegiePlaylistActionState({
    isLocked: false,
    isLiveConsumed: false,
    isActivePoll: true,
    indexZeroBased: 0,
    totalPolls: 3,
    voteCount: 0,
    status: "ACTIVE",
  });
  assert.equal(g.canDelete, false);
  assert.match(String(g.deleteBlockedReason), /antenne/i);
  assert.equal(g.canMoveDown, true);
  assert.equal(g.canMoveUp, false);
});

test("TEST + votes : wipe confirm", () => {
  const g = getRegiePlaylistActionState({
    isLocked: false,
    isLiveConsumed: false,
    isActivePoll: false,
    indexZeroBased: 2,
    totalPolls: 3,
    voteCount: 4,
    status: "CLOSED",
  });
  assert.equal(g.canDelete, true);
  assert.equal(g.requiresWipeConfirm, true);
  assert.match(String(g.deleteConfirmMessage), /définitive/i);
  assert.match(String(g.deleteConfirmMessage), /4 votes/);
});

test("TEST + contacts : confirmation renforcée", () => {
  const g = getRegiePlaylistActionState({
    isLocked: false,
    isLiveConsumed: false,
    isActivePoll: false,
    indexZeroBased: 1,
    totalPolls: 2,
    voteCount: 0,
    leadsCount: 1,
    status: "DRAFT",
  });
  assert.equal(g.canDelete, true);
  assert.equal(g.requiresWipeConfirm, true);
  assert.match(String(g.deleteConfirmMessage), /contact/i);
});

test("TEST + gagnants : confirmation renforcée", () => {
  const g = getRegiePlaylistActionState({
    isLocked: false,
    isLiveConsumed: false,
    isActivePoll: false,
    indexZeroBased: 0,
    totalPolls: 2,
    voteCount: 0,
    contestWinnersCount: 2,
    status: "CLOSED",
  });
  assert.equal(g.canDelete, true);
  assert.equal(g.requiresWipeConfirm, true);
  assert.match(String(g.deleteConfirmMessage), /gagnant/i);
  assert.match(String(g.deleteConfirmMessage), /définitive/i);
});

test("Libre-service sélectionnée mais consultation fermée : autres gardes", () => {
  const g = getRegiePlaylistActionState({
    isLocked: false,
    isLiveConsumed: true,
    isActivePoll: false,
    consultationMode: "self_service",
    selfServiceOpen: false,
    selectedPollIds: ["p-ss"],
    pollId: "p-ss",
    pollType: "SINGLE_CHOICE",
    pollStatus: "DRAFT",
    status: "DRAFT",
    indexZeroBased: 0,
    totalPolls: 2,
    voteCount: 0,
  });
  assert.equal(g.canDelete, true);
});

test("Libre-service ouvert : suppression refusée", () => {
  const g = getRegiePlaylistActionState({
    isLocked: false,
    isLiveConsumed: true,
    isActivePoll: false,
    consultationMode: "SELF_SERVICE",
    selfServiceOpen: true,
    selectedPollIds: ["p-ss"],
    pollId: "p-ss",
    pollType: "SINGLE_CHOICE",
    pollStatus: "ACTIVE",
    status: "ACTIVE",
    indexZeroBased: 0,
    totalPolls: 2,
    voteCount: 0,
  });
  assert.equal(g.canDelete, false);
  assert.match(String(g.deleteBlockedReason), /ouverte au vote/i);
});

test("Article référencé : suppression refusée", () => {
  const g = getRegiePlaylistActionState({
    isLocked: false,
    isLiveConsumed: true,
    isActivePoll: false,
    articleReferenced: true,
    indexZeroBased: 1,
    totalPolls: 2,
    voteCount: 0,
    status: "DRAFT",
  });
  assert.equal(g.canDelete, false);
  assert.match(String(g.deleteBlockedReason), /article/i);
});

test("RÉEL + historique CLOSED : delete bloqué", () => {
  assert.equal(pollHasDiffusionHistory({ status: "CLOSED" }), true);
  const g = getRegiePlaylistActionState({
    isLocked: false,
    isLiveConsumed: true,
    isActivePoll: false,
    indexZeroBased: 1,
    totalPolls: 2,
    voteCount: 0,
    status: "CLOSED",
  });
  assert.equal(g.canDelete, false);
  assert.match(String(g.deleteBlockedReason), /diffus/i);
});

test("RÉEL + DRAFT : delete OK", () => {
  const g = getRegiePlaylistActionState({
    isLocked: false,
    isLiveConsumed: true,
    isActivePoll: false,
    indexZeroBased: 1,
    totalPolls: 2,
    voteCount: 0,
    status: "DRAFT",
  });
  assert.equal(g.canDelete, true);
  assert.equal(g.requiresWipeConfirm, false);
});

test("previewPlaylistReorder", () => {
  const polls = [{ id: "a" }, { id: "b" }, { id: "c" }];
  const up = previewPlaylistReorder(polls, "b", "up");
  assert.deepEqual(
    up.map((p) => p.id),
    ["b", "a", "c"],
  );
});

test("page.jsx branche ↑↓ / Supprimer", () => {
  const src = readFileSync(
    join(here, "../app/admin/event/[eventId]/page.jsx"),
    "utf8",
  );
  assert.ok(src.includes("getRegiePlaylistActionState"));
  assert.ok(src.includes("handlePlaylistMove"));
  assert.ok(src.includes("handlePlaylistDelete"));
  assert.ok(src.includes('onMoveUp={(id) => handlePlaylistMove(id, "up")}'));
  assert.ok(src.includes("confirmWipeTestData"));
  assert.ok(src.includes("window.confirm(confirmMsg)"));
  assert.ok(src.includes("await fetchEvent({ silent: true })"));
  assert.ok(src.includes("Supprimer"));
});

if (failed > 0) {
  console.error(`\n${failed} test(s) failed`);
  process.exit(1);
}
console.log("\nAll regie playlist guard tests passed.");
