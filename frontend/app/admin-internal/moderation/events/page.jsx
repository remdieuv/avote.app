"use client";

import Link from "next/link";
import { useState } from "react";
import { EmptyState } from "@/components/internal-admin/InternalAdminUi";
import {
  fetchModerationAvailability,
  restrictEventExchanges,
  liftEventExchangesRestriction,
  unpublishEventAdmin,
} from "@/lib/internalModerationApi";
import { useEffect } from "react";

export default function AdminEventRestrictionsPage() {
  const [available, setAvailable] = useState(/** @type {boolean | null} */ (null));
  const [eventId, setEventId] = useState("");
  const [scope, setScope] = useState("ALL");
  const [mode, setMode] = useState("CLOSED");
  const [reason, setReason] = useState("");
  const [message, setMessage] = useState(/** @type {string | null} */ (null));
  const [error, setError] = useState(/** @type {string | null} */ (null));
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const avail = await fetchModerationAvailability();
      if (cancelled) return;
      setAvailable(avail.res.ok && avail.body?.available === true);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  async function restrict() {
    if (!eventId.trim() || !reason.trim()) {
      setError("Événement et motif requis.");
      return;
    }
    if (!window.confirm("Imposer une restriction administrative prioritaire ? L’organisateur ne pourra pas la lever.")) return;
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const { res, body } = await restrictEventExchanges(eventId.trim(), {
        scope,
        mode,
        reason,
        notify: true,
      });
      if (!res.ok) {
        setError(body?.error || `Erreur ${res.status}`);
        return;
      }
      setMessage(
        `Restriction active (${body.adminRestriction?.scope} / ${body.adminRestriction?.mode || mode}). Préférences orga conservées : general=${body.preservedSettings?.exchangesGeneralMode}, journal=${body.preservedSettings?.exchangesJournalMode}.`,
      );
    } catch (e) {
      setError(e?.message || "Erreur");
    } finally {
      setBusy(false);
    }
  }

  async function unpublish() {
    if (!eventId.trim() || !reason.trim()) {
      setError("Événement et motif requis.");
      return;
    }
    if (!window.confirm("Dépublier cet événement (visibilité privée et mini-site désactivé) ? Les données sont conservées.")) return;
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const { res, body } = await unpublishEventAdmin(eventId.trim(), {
        reason: reason.trim(),
      });
      if (!res.ok) {
        setError(body?.error || `Erreur ${res.status}`);
        return;
      }
      setMessage("Événement dépublié. Visibilité privée, mini-site désactivé.");
    } catch (e) {
      setError(e?.message || "Erreur");
    } finally {
      setBusy(false);
    }
  }

  async function lift() {
    if (!eventId.trim()) {
      setError("Événement requis.");
      return;
    }
    if (!window.confirm("Lever la restriction administrative ? Les modes orga sont rétablis sans activer une fonctionnalité précédemment OFF.")) return;
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const { res, body } = await liftEventExchangesRestriction(eventId.trim(), {
        reason: reason || "Levée de restriction administrative",
        notify: true,
      });
      if (!res.ok) {
        setError(body?.error || `Erreur ${res.status}`);
        return;
      }
      setMessage(
        `Restriction levée. Modes effectifs rétablis : general=${body.restoredEffectiveModes?.exchangesGeneralMode}, journal=${body.restoredEffectiveModes?.exchangesJournalMode}.`,
      );
    } catch (e) {
      setError(e?.message || "Erreur");
    } finally {
      setBusy(false);
    }
  }


  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "0.85rem", maxWidth: "560px" }}>
      <div style={{ display: "flex", gap: "0.75rem", alignItems: "baseline", flexWrap: "wrap" }}>
        <Link href="/admin-internal/moderation" style={{ color: "#64748b", textDecoration: "none", fontWeight: 600 }}>
          ← Modération
        </Link>
        <h1 style={{ margin: 0, fontSize: "1.25rem" }}>Restrictions d’événements</h1>
      </div>
      <p style={{ margin: 0, fontSize: "0.85rem", color: "#64748b" }}>
        Restriction administrative prioritaire des échanges. La dépublication coupe l’accès public (visibilité privée et mini-site désactivé) sans supprimer les données, y compris pendant un live.
      </p>
      {error ? <p style={{ margin: 0, color: "#b91c1c" }}>{error}</p> : null}
      {message ? <p style={{ margin: 0, color: "#065f46" }}>{message}</p> : null}

      <label style={label}>
        Identifiant événement
        <input value={eventId} onChange={(e) => setEventId(e.target.value)} style={input} />
      </label>
      <label style={label}>
        Périmètre
        <select value={scope} onChange={(e) => setScope(e.target.value)} style={input}>
          <option value="ALL">ALL</option>
          <option value="GENERAL">GENERAL</option>
          <option value="JOURNAL">JOURNAL</option>
        </select>
      </label>
      <label style={label}>
        Mode de restriction
        <select value={mode} onChange={(e) => setMode(e.target.value)} style={input}>
          <option value="CLOSED">CLOSED — lecture seule</option>
          <option value="OFF">OFF — invisible / inaccessible publiquement</option>
        </select>
      </label>
      <p style={{ margin: 0, fontSize: "0.8rem", color: "#64748b" }}>
        Aucune restriction = ne pas appeler Restreindre (état NONE). Le mode effectif est toujours
        le plus restrictif entre config organisateur et restriction AVOTE.
      </p>
      <label style={label}>
        Motif
        <textarea value={reason} onChange={(e) => setReason(e.target.value)} rows={3} style={input} />
      </label>
      <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
        <button type="button" disabled={busy} onClick={() => void restrict()} style={{ ...btn, borderColor: "#fecaca", color: "#b91c1c" }}>
          Restreindre
        </button>
        <button type="button" disabled={busy} onClick={() => void lift()} style={btn}>
          Lever la restriction
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => void unpublish()}
          style={{ ...btn, borderColor: "#fecaca", color: "#b91c1c" }}
        >
          Dépublier l’événement
        </button>
      </div>
    </div>
  );
}

const label = { display: "grid", gap: "0.25rem", fontSize: "0.82rem", color: "#475569" };
const input = { padding: "0.4rem 0.5rem", borderRadius: "7px", border: "1px solid #cbd5e1", fontSize: "0.9rem" };
const btn = { padding: "0.45rem 0.7rem", borderRadius: "8px", border: "1px solid #e2e8f0", background: "#fff", cursor: "pointer", fontSize: "0.82rem" };
