/**
 * V1A Lot 1 — validation profil personnel + refs photo privées.
 * Exécution : node scripts/test-user-profile-lot1.mjs
 */
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const {
  parseProfilePatch,
  parseStoredPhotoRef,
  encodeCldAuthPhotoRef,
  encodePrivatePhotoRef,
  mapUserProfileJson,
  normalizeCountryCode,
  normalizePhone,
} = require("../lib/userProfile.js");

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

test("parseProfilePatch whitelist ignore clés étrangères", () => {
  const r = parseProfilePatch({
    firstName: "Ada",
    email: "hack@x.com",
    role: "ADMIN",
    photoUrl: "https://evil",
  });
  assert.equal(r.ok, true);
  assert.deepEqual(r.data, { firstName: "Ada" });
  assert.equal(Object.prototype.hasOwnProperty.call(r.data, "email"), false);
});

test("parseProfilePatch refuse prénom e-mail", () => {
  const r = parseProfilePatch({ firstName: "a@b.c" });
  assert.equal(r.ok, false);
});

test("parseProfilePatch clear null + country ISO", () => {
  const r = parseProfilePatch({
    firstName: null,
    lastName: "  Lovelace  ",
    countryCode: "fr",
    phone: "+33 1 23 45 67 89",
  });
  assert.equal(r.ok, true);
  assert.equal(r.data.firstName, null);
  assert.equal(r.data.lastName, "Lovelace");
  assert.equal(r.data.countryCode, "FR");
  assert.equal(r.data.phone, "+33 1 23 45 67 89");
});

test("normalizeCountryCode / phone invalides", () => {
  assert.equal(normalizeCountryCode("FRA"), undefined);
  assert.equal(normalizePhone("not a phone!!!"), undefined);
  assert.equal(normalizePhone(""), null);
});

test("photo refs privées — pas de traversal", () => {
  assert.deepEqual(parseStoredPhotoRef("cldauth:avote/users/u1/ua-1"), {
    kind: "cldauth",
    publicId: "avote/users/u1/ua-1",
  });
  assert.deepEqual(parseStoredPhotoRef("private:u1-abc.jpg"), {
    kind: "private",
    filename: "u1-abc.jpg",
  });
  assert.equal(parseStoredPhotoRef("private:../etc/passwd"), null);
  assert.equal(parseStoredPhotoRef("https://cdn.example/public.jpg"), null);
  assert.equal(encodeCldAuthPhotoRef("pid"), "cldauth:pid");
  assert.equal(encodePrivatePhotoRef("f.png"), "private:f.png");
});

test("mapUserProfileJson n’expose pas la ref stockage brute", () => {
  const json = mapUserProfileJson(
    {
      id: "u1",
      email: "a@b.c",
      provider: "CREDENTIALS",
      firstName: "Ada",
      lastName: null,
      photoUrl: "private:secret.jpg",
      createdAt: new Date("2026-01-02T00:00:00.000Z"),
      lastLoginAt: null,
      eventCredits: 2,
    },
    { photoDisplayUrl: "http://api/me/profile/photo" },
  );
  assert.equal(json.photoUrl, "http://api/me/profile/photo");
  assert.equal(json.hasPhoto, true);
  assert.equal(json.createdAt, "2026-01-02T00:00:00.000Z");
  assert.equal(json.lastLoginAt, null);
  assert.notEqual(json.photoUrl, "private:secret.jpg");
});

test("parseProfilePatch corps vide", () => {
  assert.equal(parseProfilePatch({}).ok, false);
  assert.equal(parseProfilePatch(null).ok, false);
});

if (failed > 0) {
  console.error(`\n${failed} test(s) en échec`);
  process.exit(1);
}
console.log("\nTous les tests user-profile Lot 1 OK");
