"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { adminFetch, apiBaseBrowser } from "@/lib/config";
import { EmptyState, TableWrap } from "@/components/internal-admin/InternalAdminUi";
import { ClassificationBadge } from "@/components/internal-admin/InternalAdminClassification";
import { DirectoryHeader, StatusBadge, Tabs, controlStyle } from "@/components/internal-admin/AdminDirectoryUi";

const TABS = [
  { id: "info", label: "Informations" },
  { id: "events", label: "Événements" },
  { id: "activity", label: "Activité" },
  { id: "history", label: "Historique" },
];

function fmtDate(value) {
  if (!value) return "—";
  try {
    return new Date(value).toLocaleString("fr-FR");
  } catch {
    return "—";
  }
}

export default function AdminOrganizerDetailPage() {
  const params = useParams();
  const profileId = String(params?.profileId || "");
  const [tab, setTab] = useState("info");
  const [organizer, setOrganizer] = useState(null);
  const [extra, setExtra] = useState(null);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);

  async function load() {
    const res = await adminFetch(`${apiBaseBrowser()}/internal/organizers/${encodeURIComponent(profileId)}`);
    const body = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(body?.error || `Erreur ${res.status}`);
    setOrganizer(body.organizer);
  }

  useEffect(() => {
    void load().catch((e) => setError(e?.message || "Erreur de chargement"));
  }, [profileId]);

  useEffect(() => {
    if (tab === "info") return;
    const path = tab === "history" ? "journal" : tab;
    void adminFetch(`${apiBaseBrowser()}/internal/organizers/${encodeURIComponent(profileId)}/${path}`)
      .then(async (res) => {
        const body = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(body?.error || `Erreur ${res.status}`);
        setExtra(body);
      })
      .catch((e) => setError(e?.message || "Erreur de chargement"));
  }, [tab, profileId]);

  async function setRestriction(restrict) {
    const reason = window.prompt("Motif de la restriction de visibilité");
    if (!reason || reason.trim().length < 3) return;
    if (!window.confirm(restrict ? "Restreindre la visibilité publique de ce profil ?" : "Lever la restriction de visibilité ?")) return;
    const res = await adminFetch(`${apiBaseBrowser()}/internal/organizers/${encodeURIComponent(profileId)}/visibility-restriction`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ restrict, confirm: true, reason: reason.trim() }),
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(body?.error || `Erreur ${res.status}`);
    setNotice(restrict ? "Visibilité publique restreinte." : "Restriction levée.");
    await load();
  }

  if (!organizer) return <p style={{ color: error ? "#b91c1c" : "#475569" }}>{error || "Chargement de la fiche…"}</p>;

  return (
    <div style={{ display: "grid", gap: "0.9rem" }}>
      <DirectoryHeader title={organizer.displayName} />
      <p style={{ margin: 0 }}><Link href="/admin-internal/organisateurs" style={{ color: "#6d28d9" }}>Retour à la liste</Link></p>
      {error ? <p style={{ margin: 0, color: "#b91c1c" }}>{error}</p> : null}
      {notice ? <p style={{ margin: 0, color: "#166534" }}>{notice}</p> : null}
      <Tabs tabs={TABS} value={tab} onChange={setTab} />
      {tab === "info" ? (
        <section style={{ background: "#fff", border: "1px solid #e2e8f0", borderRadius: "12px", padding: "1rem", display: "grid", gap: "0.55rem" }}>
          <p style={{ margin: 0 }}>Type : {organizer.type === "ORGANIZATION" ? "Organisation" : "Particulier"}</p>
          <p style={{ margin: 0 }}>Bio : {organizer.bio || "—"}</p>
          <p style={{ margin: 0 }}>Ville : {organizer.city || "—"}</p>
          <p style={{ margin: 0 }}>Propriétaire : <Link href={`/admin-internal/users/${encodeURIComponent(organizer.ownerId)}`} style={{ color: "#6d28d9" }}>{organizer.ownerEmail}</Link></p>
          <p style={{ margin: 0 }}>Classification héritée : <ClassificationBadge value={organizer.classification} /></p>
          <p style={{ margin: 0 }}>Choix du propriétaire : <StatusBadge tone={organizer.isPublic ? "violet" : "neutral"}>{organizer.isPublic ? "Public" : "Privé"}</StatusBadge></p>
          <p style={{ margin: 0 }}>Restriction administrative : {organizer.visibilityRestricted ? "Active" : "Aucune"}</p>
          <p style={{ margin: 0 }}>Créé le {fmtDate(organizer.createdAt)}</p>
          {organizer.publicPath ? <p style={{ margin: 0 }}><Link href={organizer.publicPath} style={{ color: "#6d28d9" }}>Voir le profil public</Link></p> : <p style={{ margin: 0 }}>Le profil public n’est pas accessible.</p>}
          <button type="button" style={controlStyle} onClick={() => void setRestriction(!organizer.visibilityRestricted).catch((e) => setError(e.message))}>
            {organizer.visibilityRestricted ? "Lever la restriction" : "Restreindre la visibilité publique"}
          </button>
        </section>
      ) : null}
      {tab === "events" ? (
        <TableWrap>
          {!extra?.events?.length ? <EmptyState text="Aucun événement rattaché." /> : extra.events.map((event) => (
            <p key={event.id} style={{ margin: 0, padding: "0.55rem 0.7rem" }}>
              {event.title} · {event.status} · {event.visibility} · <Link href={`/admin-internal/events/${encodeURIComponent(event.id)}`} style={{ color: "#6d28d9" }}>Ouvrir</Link>
            </p>
          ))}
        </TableWrap>
      ) : null}
      {tab === "activity" ? (
        <section style={{ background: "#fff", border: "1px solid #e2e8f0", borderRadius: "12px", padding: "1rem", display: "grid", gap: "0.45rem" }}>
          <p style={{ margin: 0 }}>Événements : {extra?.activity?.eventCount ?? "—"}</p>
          <p style={{ margin: 0 }}>Événements publiés : {extra?.activity?.publishedCount ?? "—"}</p>
          <p style={{ margin: 0 }}>Événements lancés en réel : {extra?.activity?.launchedCount ?? "—"}</p>
          <p style={{ margin: 0 }}>Participations enregistrées : {extra?.activity?.participationCount ?? "—"}</p>
          <p style={{ margin: 0 }}>Dernière activité connue : {fmtDate(extra?.activity?.lastActivityAt)}</p>
        </section>
      ) : null}
      {tab === "history" ? (
        <TableWrap>
          {!extra?.entries?.length ? <EmptyState text="Aucune intervention enregistrée." /> : extra.entries.map((entry) => (
            <p key={entry.id} style={{ margin: 0, padding: "0.55rem 0.7rem" }}>
              {fmtDate(entry.createdAt)} · {entry.actorEmail || "Administrateur"} · {entry.action} · {entry.result} · {entry.reason || "—"}
            </p>
          ))}
        </TableWrap>
      ) : null}
    </div>
  );
}
