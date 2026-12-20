/**
 * V1C.3.01B — TOTP administratif.
 * Le secret est chiffré avec une clé dérivée de JWT_SECRET.
 * Aucune nouvelle variable d’environnement. Les secrets ne sont jamais journalisés.
 */

const crypto = require("crypto");
const { getJwtSecret } = require("./auth");

const STEP_SEC = 30;
const DIGITS = 6;
const WINDOW = 1;
const RECOVERY_COUNT = 8;
const MAX_FAILURES = 5;
const LOCK_MS = 15 * 60 * 1000;
const REAUTH_MAX_MS = 10 * 60 * 1000;

function mfaKeyMaterial() {
  const dedicated = process.env.ADMIN_MFA_KEY;
  if (dedicated && dedicated.length >= 16) return dedicated;
  return getJwtSecret();
}

function mfaKey() {
  return Buffer.from(
    crypto.hkdfSync("sha256", Buffer.from(mfaKeyMaterial()), Buffer.from("avote-admin-mfa"), Buffer.from("totp"), 32),
  );
}

/**
 * @param {string} plain
 */
function encryptSecret(plain) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", mfaKey(), iv);
  const enc = Buffer.concat([cipher.update(String(plain), "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString("base64url")}.${tag.toString("base64url")}.${enc.toString("base64url")}`;
}

/**
 * @param {string} payload
 */
function decryptSecret(payload) {
  const [ivB, tagB, dataB] = String(payload || "").split(".");
  if (!ivB || !tagB || !dataB) {
    const err = new Error("MFA_SECRET_INVALID");
    err.code = "MFA_SECRET_INVALID";
    throw err;
  }
  const decipher = crypto.createDecipheriv("aes-256-gcm", mfaKey(), Buffer.from(ivB, "base64url"));
  decipher.setAuthTag(Buffer.from(tagB, "base64url"));
  return Buffer.concat([
    decipher.update(Buffer.from(dataB, "base64url")),
    decipher.final(),
  ]).toString("utf8");
}

function generateTotpSecret() {
  return base32Encode(crypto.randomBytes(20));
}

/**
 * @param {Buffer} buf
 */
function base32Encode(buf) {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  let bits = 0;
  let value = 0;
  let out = "";
  for (const byte of buf) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      out += alphabet[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) out += alphabet[(value << (5 - bits)) & 31];
  return out;
}

/**
 * @param {string} secret
 */
function base32Decode(secret) {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  const clean = String(secret || "").toUpperCase().replace(/=+$/g, "");
  let bits = 0;
  let value = 0;
  const out = [];
  for (const ch of clean) {
    const idx = alphabet.indexOf(ch);
    if (idx < 0) continue;
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return Buffer.from(out);
}

/**
 * @param {string} secret
 * @param {number} step
 */
function hotp(secret, step) {
  const buf = Buffer.alloc(8);
  buf.writeUInt32BE(Math.floor(step / 0x100000000), 0);
  buf.writeUInt32BE(step & 0xffffffff, 4);
  const hmac = crypto.createHmac("sha1", base32Decode(secret)).update(buf).digest();
  const offset = hmac[hmac.length - 1] & 0xf;
  const code =
    ((hmac[offset] & 0x7f) << 24) |
    ((hmac[offset + 1] & 0xff) << 16) |
    ((hmac[offset + 2] & 0xff) << 8) |
    (hmac[offset + 3] & 0xff);
  return String(code % 10 ** DIGITS).padStart(DIGITS, "0");
}

/**
 * @param {string} secret
 * @param {string} code
 * @param {{ now?: number; lastStep?: number | null }} [opts]
 */
function verifyTotp(secret, code, opts = {}) {
  const normalized = String(code || "").replace(/\s/g, "");
  if (!/^\d{6}$/.test(normalized)) return { ok: false };
  const now = Number.isFinite(opts.now) ? opts.now : Date.now();
  const current = Math.floor(now / 1000 / STEP_SEC);
  for (let delta = -WINDOW; delta <= WINDOW; delta += 1) {
    const step = current + delta;
    if (opts.lastStep != null && step <= opts.lastStep) continue;
    const expected = hotp(secret, step);
    const a = Buffer.from(expected);
    const b = Buffer.from(normalized);
    if (a.length === b.length && crypto.timingSafeEqual(a, b)) {
      return { ok: true, step };
    }
  }
  return { ok: false };
}

function generateRecoveryCodes() {
  const codes = [];
  for (let i = 0; i < RECOVERY_COUNT; i += 1) {
    codes.push(crypto.randomBytes(5).toString("hex"));
  }
  return codes;
}

/**
 * @param {string} code
 */
function hashRecoveryCode(code) {
  return crypto.createHash("sha256").update(String(code || "").trim().toLowerCase()).digest("hex");
}

/**
 * @param {string} email
 * @param {string} secret
 */
function otpauthUrl(email, secret) {
  const label = encodeURIComponent(`AVOTE:${email}`);
  return `otpauth://totp/${label}?secret=${secret}&issuer=AVOTE&algorithm=SHA1&digits=6&period=30`;
}

module.exports = {
  encryptSecret,
  decryptSecret,
  generateTotpSecret,
  verifyTotp,
  hotp,
  generateRecoveryCodes,
  hashRecoveryCode,
  otpauthUrl,
  MAX_FAILURES,
  LOCK_MS,
  REAUTH_MAX_MS,
  STEP_SEC,
};
