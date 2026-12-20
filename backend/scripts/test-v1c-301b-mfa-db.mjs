/**
 * V1C.3.01B — intégration MFA sur base de test migrée.
 * DATABASE_URL=... node backend/scripts/test-v1c-301b-mfa-db.mjs
 */
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { prisma } = require("../lib/prisma.js");
const { hashRecoveryCode } = require("../lib/adminMfa.js");

const stamp = Date.now();

async function main() {
  const admin = await prisma.user.create({
    data: {
      email: `mfa-admin-${stamp}@example.test`,
      role: "ADMIN",
      adminTotpEnabledAt: new Date(),
      adminTotpSecretEnc: "test-not-a-secret",
    },
  });
  const session = await prisma.authSession.create({
    data: {
      userId: admin.id,
      adminMfaVerifiedAt: new Date(),
    },
  });
  const code = await prisma.adminMfaRecoveryCode.create({
    data: { userId: admin.id, codeHash: hashRecoveryCode("recovery-once") },
  });

  const [a, b] = await Promise.all([
    prisma.adminMfaRecoveryCode.updateMany({
      where: { id: code.id, userId: admin.id, usedAt: null },
      data: { usedAt: new Date() },
    }),
    prisma.adminMfaRecoveryCode.updateMany({
      where: { id: code.id, userId: admin.id, usedAt: null },
      data: { usedAt: new Date() },
    }),
  ]);
  assert.equal(a.count + b.count, 1);

  const reused = await prisma.adminMfaRecoveryCode.updateMany({
    where: { id: code.id, usedAt: null },
    data: { usedAt: new Date() },
  });
  assert.equal(reused.count, 0);

  await prisma.authSession.update({
    where: { id: session.id },
    data: { revokedAt: new Date() },
  });
  const revoked = await prisma.authSession.findUnique({ where: { id: session.id } });
  assert.ok(revoked?.revokedAt);
  assert.ok(revoked?.adminMfaVerifiedAt);

  await prisma.user.update({
    where: { id: admin.id },
    data: {
      role: "USER",
      adminTotpSecretEnc: null,
      adminTotpEnabledAt: null,
    },
  });
  await prisma.authSession.updateMany({
    where: { userId: admin.id },
    data: { adminMfaVerifiedAt: null, adminReauthAt: null },
  });
  const cleared = await prisma.authSession.findUnique({ where: { id: session.id } });
  assert.equal(cleared?.adminMfaVerifiedAt, null);

  const cols = await prisma.$queryRaw`
    SELECT column_name FROM information_schema.columns
    WHERE table_name = 'User' AND column_name = 'adminTotpSecretEnc'
  `;
  assert.equal(cols.length, 1);

  await prisma.adminMfaRecoveryCode.deleteMany({ where: { userId: admin.id } });
  await prisma.authSession.deleteMany({ where: { userId: admin.id } });
  await prisma.user.delete({ where: { id: admin.id } });
  console.log("ok — migration, usage unique concurrent, révocation de session et de rôle");
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
