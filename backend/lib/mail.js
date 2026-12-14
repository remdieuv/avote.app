/**
 * Envoi d’e-mails transactionnels (reset mot de passe, sécurité compte).
 * Transports :
 * - SMTP_URL (nodemailer)
 * - RESEND_API_KEY (API HTTPS Resend)
 * - sinon mode log (dev / tests) si MAIL_ALLOW_LOG=1 ou NODE_ENV≠production
 *
 * Lot 5 bis : timeouts SMTP, 1 réessai max sur erreurs de connexion transitoires
 * (ex. « Connection closed unexpectedly »), logs sans secrets / jetons.
 */

const nodemailer = require("nodemailer");

const SMTP_CONNECTION_TIMEOUT_MS = 15_000;
const SMTP_GREETING_TIMEOUT_MS = 15_000;
const SMTP_SOCKET_TIMEOUT_MS = 30_000;
const SMTP_MAX_ATTEMPTS = 2;
const SMTP_RETRY_DELAY_MS = 400;

/**
 * @returns {{ mode: "smtp"|"resend"|"log"|"disabled"; detail?: string }}
 */
function resolveMailTransportMode() {
  const smtp = String(process.env.SMTP_URL || "").trim();
  if (smtp) return { mode: "smtp" };
  const resend = String(process.env.RESEND_API_KEY || "").trim();
  if (resend) return { mode: "resend" };
  const allowLog =
    String(process.env.MAIL_ALLOW_LOG || "").trim() === "1" ||
    process.env.NODE_ENV !== "production";
  if (allowLog) return { mode: "log" };
  return {
    mode: "disabled",
    detail: "Aucun transport e-mail configuré (SMTP_URL ou RESEND_API_KEY).",
  };
}

function defaultFromAddress() {
  const from = String(process.env.MAIL_FROM || "").trim();
  return from || "AVOTE <noreply@avote.app>";
}

/**
 * Libellé de validité AVOTE (durées inchangées : 1440 min → 24 h, 60 → 1 h).
 * @param {number} minutes
 * @returns {string}
 */
function formatMailValidityLabel(minutes) {
  const m = Math.max(1, Number(minutes) || 1);
  if (m === 1440) return "24 heures";
  if (m === 60) return "1 heure";
  if (m % 60 === 0) {
    const h = m / 60;
    return h === 1 ? "1 heure" : `${h} heures`;
  }
  return m === 1 ? "1 minute" : `${m} minutes`;
}

const SINGLE_USE_SENTENCE =
  "Ce lien ne peut être utilisé qu’une seule fois.";

/**
 * Erreur SMTP de connexion / socket (réessai pertinent) vs permanente (pas de retry).
 * @param {unknown} err
 * @returns {boolean}
 */
function isTransientSmtpError(err) {
  if (!err || typeof err !== "object") {
    const msg = String(err || "").toLowerCase();
    return /connection closed|unexpectedly|timed out|timeout|econnreset|socket hang up/i.test(
      msg,
    );
  }
  const e = /** @type {{ code?: string; responseCode?: number; message?: string; command?: string }} */ (
    err
  );
  const code = String(e.code || "").toUpperCase();
  const responseCode = Number(e.responseCode) || 0;
  // Réponses SMTP permanentes : ne pas renvoyer (évite doublons inutiles).
  if (responseCode >= 500 && responseCode < 600) return false;
  // 4xx hors soft-fail connus : laisser échouer (contenu / destinataire).
  if (
    responseCode >= 400 &&
    responseCode < 500 &&
    responseCode !== 421 &&
    responseCode !== 450 &&
    responseCode !== 451
  ) {
    return false;
  }
  if (
    [
      "ECONNECTION",
      "ETIMEDOUT",
      "ESOCKET",
      "ECONNRESET",
      "ECONNREFUSED",
      "EPIPE",
      "ENOTFOUND",
      "EAI_AGAIN",
    ].includes(code)
  ) {
    return true;
  }
  if (responseCode === 421 || responseCode === 450 || responseCode === 451) {
    return true;
  }
  const msg = String(e.message || "").toLowerCase();
  return /connection closed|unexpectedly|timed out|timeout|econnreset|socket hang up|greeting never received/i.test(
    msg,
  );
}

/**
 * Log SMTP sans URL (credentials), sans corps de mail, sans jetons.
 * @param {unknown} err
 * @param {{ attempt?: number }} [meta]
 */
function logSmtpError(err, meta = {}) {
  const e =
    err && typeof err === "object"
      ? /** @type {{ code?: string; responseCode?: number; message?: string; command?: string }} */ (
          err
        )
      : null;
  console.error("[mail:smtp]", {
    attempt: meta.attempt || 1,
    code: e?.code || null,
    responseCode: e?.responseCode || null,
    command: e?.command || null,
    message: String(e?.message || err || "Échec SMTP.").slice(0, 240),
  });
}

/**
 * @returns {import("nodemailer").Transporter}
 */
function createSmtpTransporter() {
  const url = String(process.env.SMTP_URL || "").trim();
  return nodemailer.createTransport({
    url,
    connectionTimeout: SMTP_CONNECTION_TIMEOUT_MS,
    greetingTimeout: SMTP_GREETING_TIMEOUT_MS,
    socketTimeout: SMTP_SOCKET_TIMEOUT_MS,
    // Pas de pool idle : évite les sockets refermés côté serveur entre envois.
    pool: false,
  });
}

/**
 * @param {{ to: string; subject: string; text: string; html?: string }} msg
 * @returns {Promise<{ ok: boolean; mode: string; messageId?: string; previewUrl?: string; error?: string }>}
 */
async function sendMail(msg) {
  const to = String(msg?.to || "").trim();
  const subject = String(msg?.subject || "").trim();
  const text = String(msg?.text || "");
  const html = typeof msg?.html === "string" ? msg.html : undefined;
  if (!to || !subject) {
    return { ok: false, mode: "disabled", error: "Destinataire ou sujet manquant." };
  }

  const transport = resolveMailTransportMode();
  const from = defaultFromAddress();

  if (transport.mode === "disabled") {
    console.error("[mail] envoi impossible:", transport.detail);
    return { ok: false, mode: "disabled", error: transport.detail };
  }

  if (transport.mode === "log") {
    // Mode log : pas de jetons dans la ligne si présents dans l’URL (tronque query).
    const scrubbed = text.replace(/([?&]token=)[^\s&]+/gi, "$1[redacted]");
    const line = `[mail:log] to=${to} subject=${subject}\n${scrubbed}`;
    console.info(line);
    return { ok: true, mode: "log", messageId: `log-${Date.now()}` };
  }

  if (transport.mode === "resend") {
    try {
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${String(process.env.RESEND_API_KEY).trim()}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from,
          to: [to],
          subject,
          text,
          html: html || undefined,
        }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        const err =
          (typeof body?.message === "string" && body.message) ||
          `Resend HTTP ${res.status}`;
        console.error("[mail:resend]", { status: res.status, message: String(err).slice(0, 240) });
        return { ok: false, mode: "resend", error: err };
      }
      return {
        ok: true,
        mode: "resend",
        messageId: typeof body?.id === "string" ? body.id : undefined,
      };
    } catch (e) {
      console.error("[mail:resend]", {
        message: String(e?.message || e || "Échec Resend.").slice(0, 240),
      });
      return {
        ok: false,
        mode: "resend",
        error: e?.message || "Échec Resend.",
      };
    }
  }

  // SMTP — 1 réessai max uniquement si erreur de connexion transitoire
  // (échec avant acceptation → pas de doublon utile ; 5xx = pas de retry).
  let lastError = null;
  for (let attempt = 1; attempt <= SMTP_MAX_ATTEMPTS; attempt += 1) {
    const transporter = createSmtpTransporter();
    try {
      const info = await transporter.sendMail({
        from,
        to,
        subject,
        text,
        html: html || undefined,
      });
      try {
        transporter.close();
      } catch {
        /* ignore */
      }
      const previewUrl =
        typeof nodemailer.getTestMessageUrl === "function"
          ? nodemailer.getTestMessageUrl(info) || undefined
          : undefined;
      return {
        ok: true,
        mode: "smtp",
        messageId: info?.messageId ? String(info.messageId) : undefined,
        previewUrl: previewUrl || undefined,
      };
    } catch (e) {
      lastError = e;
      try {
        transporter.close();
      } catch {
        /* ignore */
      }
      logSmtpError(e, { attempt });
      const canRetry =
        attempt < SMTP_MAX_ATTEMPTS && isTransientSmtpError(e);
      if (!canRetry) break;
      await new Promise((r) => setTimeout(r, SMTP_RETRY_DELAY_MS));
    }
  }

  return {
    ok: false,
    mode: "smtp",
    error:
      (lastError && typeof lastError === "object" && "message" in lastError
        ? String(/** @type {{ message?: string }} */ (lastError).message || "")
        : "") || "Échec SMTP.",
  };
}

function avoteFooterHtml() {
  return `<p style="margin-top:1.25rem;color:#64748b;font-size:13px">— L’équipe AVOTE</p>`;
}

/**
 * @param {{ email: string; resetUrl: string; expiresMinutes: number }} opts
 */
function buildPasswordResetEmail(opts) {
  const email = String(opts.email || "").trim();
  const resetUrl = String(opts.resetUrl || "").trim();
  const minutes = Math.max(1, Number(opts.expiresMinutes) || 60);
  const validity = formatMailValidityLabel(minutes);
  const subject = "Réinitialisation de votre mot de passe AVOTE";
  const text = [
    "Bonjour,",
    "",
    "Vous avez demandé à réinitialiser le mot de passe de votre compte AVOTE.",
    `Ce lien est valable ${validity}.`,
    SINGLE_USE_SENTENCE,
    resetUrl,
    "",
    "Si vous n’êtes pas à l’origine de cette demande, ignorez cet e-mail.",
    "",
    "— L’équipe AVOTE",
  ].join("\n");
  const html = `<p>Bonjour,</p>
<p>Vous avez demandé à réinitialiser le mot de passe de votre compte AVOTE.</p>
<p><a href="${resetUrl.replace(/"/g, "&quot;")}">Réinitialiser mon mot de passe</a></p>
<p style="color:#64748b;font-size:14px">Lien valable ${validity}. ${SINGLE_USE_SENTENCE}<br/>
Si vous n’êtes pas à l’origine de cette demande, ignorez cet e-mail.</p>
${avoteFooterHtml()}`;
  return { to: email, subject, text, html };
}

/**
 * @param {{ email: string; confirmUrl: string; expiresMinutes: number }} opts
 */
function buildEmailVerifyEmail(opts) {
  const email = String(opts.email || "").trim();
  const confirmUrl = String(opts.confirmUrl || "").trim();
  const minutes = Math.max(1, Number(opts.expiresMinutes) || 1440);
  const validity = formatMailValidityLabel(minutes);
  const subject = "Vérifiez votre adresse e-mail AVOTE";
  const text = [
    "Bonjour,",
    "",
    "Confirmez votre adresse e-mail pour votre compte AVOTE.",
    `Ce lien est valable ${validity}.`,
    SINGLE_USE_SENTENCE,
    confirmUrl,
    "",
    "Si vous n’êtes pas à l’origine de cette demande, ignorez cet e-mail.",
    "",
    "— L’équipe AVOTE",
  ].join("\n");
  const html = `<p>Bonjour,</p>
<p>Confirmez votre adresse e-mail pour votre compte AVOTE.</p>
<p><a href="${confirmUrl.replace(/"/g, "&quot;")}">Vérifier mon e-mail</a></p>
<p style="color:#64748b;font-size:14px">Lien valable ${validity}. ${SINGLE_USE_SENTENCE}</p>
${avoteFooterHtml()}`;
  return { to: email, subject, text, html };
}

/**
 * @param {{ email: string; confirmUrl: string; expiresMinutes: number }} opts
 */
function buildEmailChangeConfirmEmail(opts) {
  const email = String(opts.email || "").trim();
  const confirmUrl = String(opts.confirmUrl || "").trim();
  const minutes = Math.max(1, Number(opts.expiresMinutes) || 60);
  const validity = formatMailValidityLabel(minutes);
  const subject = "Confirmez votre nouvelle adresse e-mail AVOTE";
  const text = [
    "Bonjour,",
    "",
    "Une demande de changement d’adresse e-mail a été initiée pour un compte AVOTE.",
    `Confirmez cette nouvelle adresse via ce lien (valable ${validity}).`,
    SINGLE_USE_SENTENCE,
    confirmUrl,
    "",
    "Si vous n’êtes pas à l’origine de cette demande, ignorez cet e-mail.",
    "",
    "— L’équipe AVOTE",
  ].join("\n");
  const html = `<p>Bonjour,</p>
<p>Une demande de changement d’adresse e-mail a été initiée pour un compte AVOTE.</p>
<p><a href="${confirmUrl.replace(/"/g, "&quot;")}">Confirmer cette adresse</a></p>
<p style="color:#64748b;font-size:14px">Lien valable ${validity}. ${SINGLE_USE_SENTENCE}</p>
${avoteFooterHtml()}`;
  return { to: email, subject, text, html };
}

/**
 * @param {{ oldEmail: string; newEmail: string }} opts
 */
function buildEmailChangedNotifyOldEmail(opts) {
  const oldEmail = String(opts.oldEmail || "").trim();
  const newEmail = String(opts.newEmail || "").trim();
  const subject = "Votre adresse e-mail AVOTE a été modifiée";
  const text = [
    "Bonjour,",
    "",
    `L’adresse e-mail de votre compte AVOTE a été changée pour : ${newEmail}.`,
    "Si vous n’êtes pas à l’origine de cette modification, contactez le support AVOTE sans délai.",
    "",
    "— L’équipe AVOTE",
  ].join("\n");
  const html = `<p>Bonjour,</p>
<p>L’adresse e-mail de votre compte AVOTE a été changée pour : <strong>${newEmail.replace(/</g, "")}</strong>.</p>
<p style="color:#64748b;font-size:14px">Si vous n’êtes pas à l’origine de cette modification, contactez le support AVOTE sans délai.</p>
${avoteFooterHtml()}`;
  return { to: oldEmail, subject, text, html };
}

/**
 * @param {{ email: string }} opts
 */
function buildPasswordChangedEmail(opts) {
  const email = String(opts.email || "").trim();
  const subject = "Votre mot de passe AVOTE a été modifié";
  const text = [
    "Bonjour,",
    "",
    "Le mot de passe de votre compte AVOTE vient d’être modifié.",
    "Les autres sessions ont été déconnectées.",
    "Si vous n’êtes pas à l’origine de cette action, réinitialisez votre mot de passe immédiatement.",
    "",
    "— L’équipe AVOTE",
  ].join("\n");
  const html = `<p>Bonjour,</p>
<p>Le mot de passe de votre compte AVOTE vient d’être modifié. Les autres sessions ont été déconnectées.</p>
<p style="color:#64748b;font-size:14px">Si vous n’êtes pas à l’origine de cette action, réinitialisez votre mot de passe immédiatement.</p>
${avoteFooterHtml()}`;
  return { to: email, subject, text, html };
}

module.exports = {
  resolveMailTransportMode,
  sendMail,
  buildPasswordResetEmail,
  buildEmailVerifyEmail,
  buildEmailChangeConfirmEmail,
  buildEmailChangedNotifyOldEmail,
  buildPasswordChangedEmail,
  defaultFromAddress,
  formatMailValidityLabel,
  isTransientSmtpError,
  SINGLE_USE_SENTENCE,
  SMTP_MAX_ATTEMPTS,
};
