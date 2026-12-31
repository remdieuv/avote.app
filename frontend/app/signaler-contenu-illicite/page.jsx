"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useMemo, useState } from "react";
import { submitIllicitContentReport } from "@/lib/internalModerationApi";

/**
 * Signalement de contenu potentiellement illicite (sans compte obligatoire).
 */
function IllicitReportForm() {
  const search = useSearchParams();
  const initialCommentId = search.get("commentId") || "";
  const initialEventId = search.get("eventId") || "";
  const initialLocator = search.get("locator") || "";

  const [commentId, setCommentId] = useState(initialCommentId);
  const [eventId, setEventId] = useState(initialEventId);
  const [contentLocator, setContentLocator] = useState(initialLocator);
  const [explanation, setExplanation] = useState("");
  const [additionalInfo, setAdditionalInfo] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [contactName, setContactName] = useState("");
  const [minorAbuseException, setMinorAbuseException] = useState(false);
  const [goodFaith, setGoodFaith] = useState(false);
  const [honeypot, setHoneypot] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(/** @type {string | null} */ (null));
  const [result, setResult] = useState(/** @type {{ reference: string; message: string } | null} */ (null));

  const hasContentRef = Boolean(commentId.trim() || contentLocator.trim());
  const contactReady =
    minorAbuseException ||
    (contactName.trim().length > 0 && contactEmail.trim().length > 0);

  const canSubmit = useMemo(
    () =>
      explanation.trim().length >= 20 &&
      goodFaith &&
      hasContentRef &&
      contactReady &&
      !busy,
    [explanation, goodFaith, hasContentRef, contactReady, busy],
  );

  async function onSubmit(e) {
    e.preventDefault();
    if (!canSubmit) return;
    setBusy(true);
    setError(null);
    try {
      const { res, body } = await submitIllicitContentReport({
        commentId: commentId.trim() || undefined,
        eventId: eventId.trim() || undefined,
        contentLocator: contentLocator.trim() || undefined,
        explanation,
        additionalInfo: additionalInfo.trim() || undefined,
        contactEmail: contactEmail.trim() || undefined,
        contactName: contactName.trim() || undefined,
        minorAbuseException,
        declareGoodFaith: goodFaith,
        website: honeypot,
      });
      if (!res.ok) {
        setError(body?.error || `Erreur ${res.status}`);
        return;
      }
      setResult({
        reference: body.reference,
        message: body.message || "Signalement enregistré.",
      });
    } catch {
      setError("Erreur réseau. Réessayez.");
    } finally {
      setBusy(false);
    }
  }

  if (result) {
    return (
      <div style={wrap}>
        <h1 style={h1}>Signalement enregistré</h1>
        <p style={p}>{result.message}</p>
        <p style={p}>
          Référence : <strong>{result.reference}</strong>
        </p>
        <p style={{ ...p, color: "#64748b" }}>
          Conservez cette référence. Aucune décision automatique n’est prise à la réception.
          Ce formulaire ne qualifie pas juridiquement le contenu.
        </p>
        <Link href="/" style={{ color: "#1d4ed8" }}>
          Retour à l’accueil
        </Link>
      </div>
    );
  }

  return (
    <div style={wrap}>
      <h1 style={h1}>Signaler un contenu potentiellement illicite</h1>
      <p style={p}>
        Ce dispositif est distinct d’un désaccord ou d’un signalement ordinaire de commentaire.
        Aucun compte AVOTE n’est obligatoire. Indiquez le commentaire concerné ou une
        localisation précise du contenu.
      </p>
      <p style={{ ...p, fontSize: "0.88rem" }}>
        AVOTE (DUVAL REMI ANDRE EI) est responsable du traitement de ce signalement.
        Les données servent à instruire le signalement et, le cas échéant, à vous recontacter.
        Vous pouvez exercer vos droits auprès de{" "}
        <a href="mailto:contact@avote.app" style={{ color: "#1d4ed8" }}>
          contact@avote.app
        </a>
        {" "}et consulter la{" "}
        <Link href="/politique-de-confidentialite" style={{ color: "#1d4ed8" }}>
          politique de confidentialité
        </Link>
        .
      </p>
      {error ? <p style={{ color: "#b91c1c" }}>{error}</p> : null}
      <form onSubmit={onSubmit} style={{ display: "grid", gap: "0.75rem" }}>
        <label style={label}>
          Identifiant du commentaire (si connu)
          <input value={commentId} onChange={(e) => setCommentId(e.target.value)} style={input} />
        </label>
        <label style={label}>
          Identifiant de l’événement (si connu)
          <input value={eventId} onChange={(e) => setEventId(e.target.value)} style={input} />
        </label>
        <label style={label}>
          Localisation / lien permettant de retrouver le contenu
          <input
            value={contentLocator}
            onChange={(e) => setContentLocator(e.target.value)}
            style={input}
            placeholder="URL ou description précise"
          />
        </label>
        <p style={{ ...p, fontSize: "0.82rem", margin: 0 }}>
          Obligatoire si vous n’indiquez pas d’identifiant de commentaire.
        </p>
        <label style={label}>
          Explication du caractère potentiellement illicite
          <textarea
            value={explanation}
            onChange={(e) => setExplanation(e.target.value)}
            rows={5}
            required
            style={input}
          />
        </label>
        <label style={label}>
          Informations complémentaires
          <textarea
            value={additionalInfo}
            onChange={(e) => setAdditionalInfo(e.target.value)}
            rows={3}
            style={input}
          />
        </label>
        <label style={{ display: "flex", gap: "0.5rem", alignItems: "flex-start", fontSize: "0.88rem" }}>
          <input
            type="checkbox"
            checked={minorAbuseException}
            onChange={(e) => setMinorAbuseException(e.target.checked)}
          />
          <span>
            Ce signalement concerne un contenu d’abus sexuel sur mineur.
            Dans ce cas, le nom et l’e-mail ne sont pas exigés.
          </span>
        </label>
        <label style={label}>
          {minorAbuseException
            ? "E-mail de contact (facultatif)"
            : "E-mail de contact (requis pour l’accusé de réception et la décision)"}
          <input
            type="email"
            value={contactEmail}
            onChange={(e) => setContactEmail(e.target.value)}
            style={input}
            autoComplete="email"
            required={!minorAbuseException}
          />
        </label>
        <label style={label}>
          {minorAbuseException ? "Nom (facultatif)" : "Nom (requis)"}
          <input
            value={contactName}
            onChange={(e) => setContactName(e.target.value)}
            style={input}
            autoComplete="name"
            required={!minorAbuseException}
          />
        </label>
        {/* Honeypot anti-bots — masqué */}
        <label
          aria-hidden="true"
          style={{ position: "absolute", left: "-10000px", height: 0, overflow: "hidden" }}
        >
          Site web
          <input
            tabIndex={-1}
            autoComplete="off"
            value={honeypot}
            onChange={(e) => setHoneypot(e.target.value)}
          />
        </label>
        <label style={{ display: "flex", gap: "0.5rem", alignItems: "flex-start", fontSize: "0.88rem" }}>
          <input
            type="checkbox"
            checked={goodFaith}
            onChange={(e) => setGoodFaith(e.target.checked)}
            required
          />
          <span>
            Je déclare agir de bonne foi et comprendre que ce signalement concerne un contenu
            potentiellement illicite, et non un simple désaccord.
          </span>
        </label>
        <button
          type="submit"
          disabled={!canSubmit}
          style={{
            padding: "0.65rem 1rem",
            borderRadius: "10px",
            border: "none",
            background: canSubmit ? "#0f766e" : "#94a3b8",
            color: "#fff",
            fontWeight: 700,
            cursor: canSubmit ? "pointer" : "not-allowed",
            width: "fit-content",
          }}
        >
          {busy ? "Envoi…" : "Envoyer le signalement"}
        </button>
      </form>
    </div>
  );
}

export default function SignalerContenuIllicitePage() {
  return (
    <Suspense fallback={<div style={wrap}>Chargement…</div>}>
      <IllicitReportForm />
    </Suspense>
  );
}

const wrap = {
  maxWidth: "640px",
  margin: "0 auto",
  padding: "1.5rem clamp(16px, 3vw, 24px)",
};
const h1 = { margin: "0 0 0.5rem", fontSize: "1.45rem", color: "#0f172a" };
const p = { margin: "0 0 0.75rem", color: "#334155", fontSize: "0.95rem", lineHeight: 1.5 };
const label = { display: "grid", gap: "0.3rem", fontSize: "0.85rem", color: "#475569" };
const input = {
  padding: "0.5rem 0.6rem",
  borderRadius: "8px",
  border: "1px solid #cbd5e1",
  fontSize: "0.95rem",
};
