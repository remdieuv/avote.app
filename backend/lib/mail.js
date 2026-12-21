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
 * Erreur SMTP de connexion / socket (candidat retry) vs permanente.
 * Ne décide pas seul du retry : voir shouldRetrySmtpError (garde post-DATA).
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
 * Résultat ambigu après transfert DATA : le MTA a pu accepter le message.
 * Un second envoi dupliquerait le même jeton déjà présent dans le corps.
 * @param {unknown} err
 * @returns {boolean}
 */
function isAmbiguousPostDataSmtpError(err) {
  if (!err || typeof err !== "object") return false;
  const e = /** @type {{ command?: string; message?: string }} */ (err);
  const command = String(e.command || "")
    .toUpperCase()
    .trim();
  if (command === "DATA" || command === ".") return true;
  // Fermeture sans commande pré-DATA claire alors que le message évoque une coupure :
  // on refuse le retry (préférer un échec visible plutôt qu’un doublon).
  if (!command) {
    const msg = String(e.message || "").toLowerCase();
    return /connection closed|unexpectedly|socket hang up|econnreset/i.test(msg);
  }
  return false;
}

/**
 * Commandes clairement antérieures à DATA (connexion / enveloppe).
 * @param {string} command
 */
function isPreDataSmtpCommand(command) {
  const c = String(command || "")
    .toUpperCase()
    .trim();
  return /^(CONN|CONNECT|EHLO|HELO|LHLO|STARTTLS|AUTH|MAIL(\s+FROM)?|RCPT(\s+TO)?)$/.test(
    c,
  );
}

/**
 * Retry autorisé uniquement si transient ET clairement avant DATA.
 * Le retry reste dans le même appel sendMail → même payload / même jeton URL.
 * @param {unknown} err
 * @returns {boolean}
 */
function shouldRetrySmtpError(err) {
  if (!isTransientSmtpError(err)) return false;
  if (isAmbiguousPostDataSmtpError(err)) return false;
  if (!err || typeof err !== "object") return false;
  const e = /** @type {{ code?: string; command?: string }} */ (err);
  const code = String(e.code || "").toUpperCase();
  const command = String(e.command || "").trim();
  // Refus net hors réseau avant session utile
  if (
    ["ECONNREFUSED", "ENOTFOUND", "EAI_AGAIN"].includes(code) &&
    (!command || isPreDataSmtpCommand(command))
  ) {
    return true;
  }
  if (command && isPreDataSmtpCommand(command)) return true;
  return false;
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

  // SMTP — 1 réessai max, même payload (même jeton URL), uniquement si
  // l’échec est clairement pré-DATA. Ambigu post-DATA → pas de second envoi.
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
        attempt < SMTP_MAX_ATTEMPTS && shouldRetrySmtpError(e);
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

function publicOriginFromUrl(url) {
  try {
    return new URL(url).origin;
  } catch {
    return "https://www.avote.app";
  }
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
  const safeUrl = confirmUrl.replace(/"/g, "&quot;");
  const logoUrl = `${publicOriginFromUrl(confirmUrl)}/avote-logo.png`;
  const text = [
    "Bonjour,",
    "",
    "Bienvenue sur AVOTE. Confirmez votre adresse e-mail pour sécuriser votre compte.",
    "",
    "Vérifier mon adresse e-mail :",
    confirmUrl,
    "",
    `Ce lien est valable ${validity}.`,
    SINGLE_USE_SENTENCE,
    "",
    "Si le bouton ne fonctionne pas, copiez ce lien dans votre navigateur.",
    "",
    "Si vous n’êtes pas à l’origine de cette demande, ignorez cet e-mail.",
    "",
    "L’équipe AVOTE",
  ].join("\n");
  const html = `<!DOCTYPE html>
<html lang="fr">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#f8fafc;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f8fafc;padding:24px 12px;">
    <tr><td align="center">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border:1px solid #ede9fe;border-radius:16px;padding:28px 24px;font-family:Arial,Helvetica,sans-serif;color:#0f172a;">
        <tr><td align="center" style="padding-bottom:18px;">
          <img src="${logoUrl.replace(/"/g, "&quot;")}" alt="AVOTE" width="132" style="display:block;width:132px;height:auto;border:0;">
        </td></tr>
        <tr><td style="font-size:22px;font-weight:700;line-height:1.3;padding-bottom:10px;">Bienvenue sur AVOTE</td></tr>
        <tr><td style="font-size:15px;line-height:1.55;color:#334155;padding-bottom:20px;">
          Confirmez votre adresse e-mail pour sécuriser votre compte et profiter de votre espace.
        </td></tr>
        <tr><td align="center" style="padding-bottom:18px;">
          <a href="${safeUrl}" style="display:inline-block;background:#7c3aed;color:#ffffff;text-decoration:none;font-weight:700;font-size:15px;padding:12px 22px;border-radius:10px;">Vérifier mon adresse e-mail</a>
        </td></tr>
        <tr><td style="font-size:13px;line-height:1.5;color:#64748b;padding-bottom:12px;">
          Ce lien est valable ${validity}. ${SINGLE_USE_SENTENCE}
        </td></tr>
        <tr><td style="font-size:13px;line-height:1.5;color:#64748b;padding-bottom:8px;">
          Si le bouton ne fonctionne pas, copiez ce lien dans votre navigateur :<br>
          <a href="${safeUrl}" style="color:#6d28d9;word-break:break-all;">${safeUrl}</a>
        </td></tr>
        <tr><td style="font-size:13px;line-height:1.5;color:#64748b;">
          Si vous n’êtes pas à l’origine de cette demande, ignorez cet e-mail.
        </td></tr>
        <tr><td style="padding-top:18px;font-size:13px;color:#64748b;">L’équipe AVOTE</td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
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

/**
 * Lot 6.2 — alerte interne (traitement manuel, pas de suppression auto).
 * @param {{
 *   requestId: string;
 *   userId: string;
 *   email: string;
 *   firstName?: string | null;
 *   lastName?: string | null;
 *   eventsCount?: number;
 *   organizerProfilesCount?: number;
 *   unusedActivations?: number;
 *   note?: string | null;
 *   createdAt?: string;
 * }} summary
 */
function buildAccountDeletionRequestStaffEmail(summary) {
  const requestId = String(summary.requestId || "").trim();
  const email = String(summary.email || "").trim();
  const subject = `[AVOTE] Demande suppression compte — ${email || requestId}`;
  const lines = [
    "Demande de suppression de compte (traitement manuel — aucune suppression automatique).",
    "",
    `Demande id : ${requestId}`,
    `User id : ${summary.userId || ""}`,
    `E-mail : ${email}`,
    `Prénom : ${summary.firstName || "—"}`,
    `Nom : ${summary.lastName || "—"}`,
    `Pseudo public (EE.0.5) : ${summary.publicDisplayName || "—"}`,
    `Pseudo public modifié le (UTC) : ${summary.publicDisplayNameUpdatedAt || "—"}`,
    `Événements : ${Number(summary.eventsCount) || 0}`,
    `Profils organisateurs : ${Number(summary.organizerProfilesCount) || 0}`,
    `Commentaires échanges (EE.5) : ${Number(summary.eventCommentsCount) || 0}`,
    `Activations non consommées : ${Number(summary.unusedActivations) || 0}`,
    `Créée le (UTC) : ${summary.createdAt || ""}`,
    `Note utilisateur : ${summary.note || "—"}`,
    "",
    "Conserver les factures / obligations légales. Ne pas supprimer automatiquement.",
    "Traiter aussi l’identité publique (publicDisplayName) lors de la suppression manuelle.",
    "EE.5 — prévisualiser les placeholders échanges via POST /internal/moderation/users/:userId/exchanges-deletion-preview (dry-run).",
    "Exécution destructive uniquement via /exchanges-deletion-execute + phrase de confirmation (jamais auto).",
  ];
  const text = lines.join("\n");
  const html = `<p><strong>Demande de suppression de compte</strong> (traitement manuel — aucune suppression automatique).</p>
<ul>
<li>Demande id : <code>${escapeHtml(requestId)}</code></li>
<li>User id : <code>${escapeHtml(String(summary.userId || ""))}</code></li>
<li>E-mail : ${escapeHtml(email)}</li>
<li>Pseudo public : ${escapeHtml(String(summary.publicDisplayName || "—"))}</li>
<li>Événements : ${Number(summary.eventsCount) || 0}</li>
<li>Profils organisateurs : ${Number(summary.organizerProfilesCount) || 0}</li>
<li>Commentaires échanges (EE.5) : ${Number(summary.eventCommentsCount) || 0}</li>
<li>Activations non consommées : ${Number(summary.unusedActivations) || 0}</li>
<li>Note : ${escapeHtml(summary.note || "—")}</li>
</ul>
<p style="color:#64748b;font-size:14px">Conserver les factures / obligations légales. Traiter aussi l’identité publique (publicDisplayName). EE.5 : preview dry-run exchanges-deletion-preview ; exécution destructive protégée (confirmPhrase), jamais auto.</p>
${avoteFooterHtml()}`;
  return { to: "contact@avote.app", subject, text, html };
}

/**
 * Lot 6.2 — accusé de réception utilisateur.
 * @param {{ email: string; requestId: string }} opts
 */
function buildAccountDeletionRequestUserEmail(opts) {
  const email = String(opts.email || "").trim();
  const requestId = String(opts.requestId || "").trim();
  const subject = "Votre demande de suppression de compte AVOTE";
  const text = [
    "Bonjour,",
    "",
    "Nous avons bien reçu votre demande de suppression de compte AVOTE.",
    `Référence : ${requestId}`,
    "",
    "Cette demande sera traitée manuellement. Aucune suppression automatique n’est effectuée.",
    "Les factures et données nécessaires aux obligations légales peuvent être conservées.",
    "Si vous n’êtes pas à l’origine de cette demande, contactez immédiatement contact@avote.app.",
    "",
    "— L’équipe AVOTE",
  ].join("\n");
  const html = `<p>Bonjour,</p>
<p>Nous avons bien reçu votre demande de suppression de compte AVOTE.</p>
<p>Référence : <code>${escapeHtml(requestId)}</code></p>
<p>Cette demande sera traitée manuellement. Aucune suppression automatique n’est effectuée. Les factures et données nécessaires aux obligations légales peuvent être conservées.</p>
<p style="color:#64748b;font-size:14px">Si vous n’êtes pas à l’origine de cette demande, contactez immédiatement <a href="mailto:contact@avote.app">contact@avote.app</a>.</p>
${avoteFooterHtml()}`;
  return { to: email, subject, text, html };
}

/** @param {string} s */
function escapeHtml(s) {
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

module.exports = {
  resolveMailTransportMode,
  sendMail,
  buildPasswordResetEmail,
  buildEmailVerifyEmail,
  buildEmailChangeConfirmEmail,
  buildEmailChangedNotifyOldEmail,
  buildPasswordChangedEmail,
  buildAccountDeletionRequestStaffEmail,
  buildAccountDeletionRequestUserEmail,
  defaultFromAddress,
  formatMailValidityLabel,
  isTransientSmtpError,
  isAmbiguousPostDataSmtpError,
  shouldRetrySmtpError,
  SINGLE_USE_SENTENCE,
  SMTP_MAX_ATTEMPTS,
};
