/**
 * V1A Lot 5 bis — unitaires hors DB : UA, SMTP transient, wording mails AVOTE.
 */
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);

process.env.JWT_SECRET =
  process.env.JWT_SECRET || "lot5bis-test-secret-16";
process.env.NODE_ENV = process.env.NODE_ENV || "test";

const { parseUserAgent } = require("../lib/userAgentParse");
const {
  buildEmailVerifyEmail,
  buildEmailChangeConfirmEmail,
  buildPasswordResetEmail,
  formatMailValidityLabel,
  isTransientSmtpError,
  isAmbiguousPostDataSmtpError,
  shouldRetrySmtpError,
  SINGLE_USE_SENTENCE,
  SMTP_MAX_ATTEMPTS,
} = require("../lib/mail");
const { SECURITY_ACTIVITY_RETENTION_DAYS, ACTIVITY_TYPES } = require(
  "../lib/securityActivity",
);
const { CHANGE_COOLDOWN_MS, VERIFY_TTL_MS, CHANGE_TTL_MS } = require(
  "../lib/emailActions",
);

let failed = 0;
function test(name, fn) {
  try {
    fn();
    console.log(`ok — ${name}`);
  } catch (e) {
    failed += 1;
    console.error(`FAIL — ${name}`, e);
  }
}

test("formatMailValidityLabel 24h / 1h (durées inchangées)", () => {
  assert.equal(formatMailValidityLabel(1440), "24 heures");
  assert.equal(formatMailValidityLabel(60), "1 heure");
  assert.equal(VERIFY_TTL_MS, 24 * 60 * 60 * 1000);
  assert.equal(CHANGE_TTL_MS, 60 * 60 * 1000);
});

test("templates : 24 heures / 1 heure / usage unique AVOTE", () => {
  const v = buildEmailVerifyEmail({
    email: "x@y.z",
    confirmUrl: "http://localhost:3000/confirm-email?token=abc",
    expiresMinutes: 1440,
  });
  assert.match(v.text, /24 heures/);
  assert.match(v.text, new RegExp(SINGLE_USE_SENTENCE.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  assert.match(v.html, /24 heures/);
  assert.doesNotMatch(v.text, /1440 minute/);

  const c = buildEmailChangeConfirmEmail({
    email: "n@y.z",
    confirmUrl: "http://localhost:3000/confirm-email?token=def",
    expiresMinutes: 60,
  });
  assert.match(c.text, /1 heure/);
  assert.match(c.text, /seule fois/);

  const r = buildPasswordResetEmail({
    email: "x@y.z",
    resetUrl: "http://localhost:3000/reset-password?token=r",
    expiresMinutes: 60,
  });
  assert.match(r.text, /1 heure/);
  assert.match(r.html, /Ce lien ne peut être utilisé/);
});

test("SMTP : transient vs permanent (pas de retry 5xx)", () => {
  assert.equal(SMTP_MAX_ATTEMPTS, 2);
  assert.equal(
    isTransientSmtpError({ message: "Connection closed unexpectedly" }),
    true,
  );
  assert.equal(isTransientSmtpError({ code: "ETIMEDOUT" }), true);
  assert.equal(isTransientSmtpError({ code: "ECONNECTION" }), true);
  assert.equal(isTransientSmtpError({ responseCode: 421 }), true);
  assert.equal(
    isTransientSmtpError({ responseCode: 550, message: "Mailbox unavailable" }),
    false,
  );
  assert.equal(
    isTransientSmtpError({ responseCode: 554, message: "Transaction failed" }),
    false,
  );
});

test("SMTP : pas de retry si ambigu post-DATA (évite doublon même jeton)", () => {
  assert.equal(
    isAmbiguousPostDataSmtpError({
      command: "DATA",
      message: "Connection closed unexpectedly",
    }),
    true,
  );
  assert.equal(
    shouldRetrySmtpError({
      command: "DATA",
      message: "Connection closed unexpectedly",
      code: "ECONNECTION",
    }),
    false,
  );
  assert.equal(
    shouldRetrySmtpError({
      message: "Connection closed unexpectedly",
      // sans command → ambigu, pas de second envoi
    }),
    false,
  );
  // Pré-DATA clair : retry OK (même payload / même jeton dans sendMail)
  assert.equal(
    shouldRetrySmtpError({
      command: "EHLO",
      message: "Connection closed unexpectedly",
      code: "ECONNECTION",
    }),
    true,
  );
  assert.equal(
    shouldRetrySmtpError({
      command: "RCPT TO",
      code: "ETIMEDOUT",
      message: "timeout",
    }),
    true,
  );
  assert.equal(
    shouldRetrySmtpError({
      code: "ECONNREFUSED",
      message: "connect ECONNREFUSED",
    }),
    true,
  );
});

test("parseUserAgent : Chrome desktop, Firefox mobile, Samsung, fallback", () => {
  const chrome = parseUserAgent(
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
  );
  assert.equal(chrome.browser, "Chrome");
  assert.equal(chrome.os, "macOS");
  assert.equal(chrome.deviceLabel, "Ordinateur");

  const fx = parseUserAgent(
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) FxiOS/120.0 Mobile/15E148 Safari/605.1.15",
  );
  assert.equal(fx.browser, "Firefox");
  assert.equal(fx.os, "iOS");
  assert.equal(fx.deviceLabel, "Mobile");

  const sam = parseUserAgent(
    "Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/23.0 Chrome/110.0.0.0 Mobile Safari/537.36",
  );
  assert.equal(sam.browser, "Samsung Internet");
  assert.equal(sam.os, "Android");
  assert.equal(sam.deviceLabel, "Mobile");

  const empty = parseUserAgent("");
  assert.match(empty.browser, /inconnu/i);
  assert.match(empty.os, /inconnu/i);
  assert.match(empty.deviceLabel, /inconnu/i);
});

test("activité : types cancel/resend + rétention 90 j + cooldown change", () => {
  assert.equal(SECURITY_ACTIVITY_RETENTION_DAYS, 90);
  assert.equal(ACTIVITY_TYPES.EMAIL_CHANGE_RESENT, "EMAIL_CHANGE_RESENT");
  assert.equal(ACTIVITY_TYPES.EMAIL_CHANGE_CANCELLED, "EMAIL_CHANGE_CANCELLED");
  assert.equal(CHANGE_COOLDOWN_MS, 60 * 1000);
});

if (failed) process.exit(1);
console.log("\nAuth Lot 5 bis unit OK");
