/**
 * V1C.3.03 — annuaire, suspension, restriction et aperçu de suppression.
 * DATABASE_URL=... node scripts/test-v1c-303-admin-directory-db.mjs
 */
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { prisma } = require("../lib/prisma.js");
const {
  listAdminUsers,
  getAdminUser,
  listAdminOrganizers,
  previewAccountDeletion,
  setAccountSuspended,
  setOrganizerVisibilityRestriction,
} = require("../lib/adminDirectory.js");
const { isProfilePubliclyVisible } = require("../lib/organizerProfiles.js");
const stamp = Date.now();
const admin = await prisma.user.create({
  data: { email: `admin-303-${stamp}@example.test`, role: "ADMIN" },
});
const owner = await prisma.user.create({
  data: {
    email: `owner-303-${stamp}@example.test`,
    firstName: "Camille",
    dataClassification: "DEMO",
  },
});
const profile = await prisma.organizerProfile.create({
  data: {
    ownerUserId: owner.id,
    type: "PERSONAL",
    slug: `profil-303-${stamp}`,
    displayName: "Profil Camille",
    isPublic: true,
  },
});
assert.equal(profile.publicVisibilityRestrictedAt, null);
assert.equal(owner.accountSuspendedAt, null);

const listed = await listAdminUsers(prisma, { q: "Camille", pageSize: 25 });
assert.equal(listed.total, 1);
assert.equal(listed.users[0].classification, "DEMO");
assert.equal(listed.users[0].organizerProfileCount, 1);

const fiche = await getAdminUser(prisma, owner.id);
assert.equal(fiche.email, owner.email);
assert.equal(Object.hasOwn(fiche, "passwordHash"), false);

const organizers = await listAdminOrganizers(prisma, { classification: "DEMO", pageSize: 25 });
assert.equal(organizers.organizers.some((row) => row.id === profile.id && row.classification === "DEMO"), true);

const restricted = await setOrganizerVisibilityRestriction(prisma, {
  profileId: profile.id,
  actorUserId: admin.id,
  restrict: true,
  reason: "restriction de test",
});
assert.equal(restricted.visibilityRestricted, true);
const fresh = await prisma.organizerProfile.findUnique({ where: { id: profile.id } });
assert.equal(fresh.isPublic, true);
assert.equal(isProfilePubliclyVisible(fresh), false);

await setOrganizerVisibilityRestriction(prisma, {
  profileId: profile.id,
  actorUserId: admin.id,
  restrict: false,
  reason: "levée de test",
});
const restored = await prisma.organizerProfile.findUnique({ where: { id: profile.id } });
assert.equal(isProfilePubliclyVisible(restored), true);

const live = await prisma.event.create({
  data: {
    title: "Live actif",
    slug: `live-303-${stamp}`,
    userId: owner.id,
    status: "LIVE",
  },
});
let blocked = false;
try {
  await setAccountSuspended(prisma, {
    userId: owner.id,
    actorUserId: admin.id,
    suspend: true,
    reason: "suspension bloquée",
  });
} catch (error) {
  blocked = error?.code === "ACTIVE_EVENT";
}
assert.equal(blocked, true);

await prisma.event.update({ where: { id: live.id }, data: { status: "ENDED", liveState: "FINISHED" } });
const suspended = await setAccountSuspended(prisma, {
  userId: owner.id,
  actorUserId: admin.id,
  suspend: true,
  reason: "suspension de test",
});
assert.equal(suspended.accountStatus, "SUSPENDED");
const suspendedUser = await prisma.user.findUnique({
  where: { id: owner.id },
  select: { accountSuspendedAt: true, authTokenVersion: true },
});
assert.ok(suspendedUser.accountSuspendedAt);
assert.equal(suspendedUser.authTokenVersion, 1);

const preview = await previewAccountDeletion(prisma, owner.id);
assert.equal(preview.deletionAvailable, true);
assert.equal(preview.deletionDeferred, false);
assert.equal(preview.dependencies.organizerProfiles, 1);
assert.equal(preview.dependencies.payments, 0);

const journal = await prisma.adminJournalEntry.count({
  where: { actorUserId: admin.id, result: "SUCCESS" },
});
assert.ok(journal >= 3);

await prisma.$disconnect();
console.log("ok — annuaire, héritage, suspension, restriction et aperçu");
