"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { adminFetch, apiBaseBrowser } from "@/lib/config";
import { EmptyState, TableWrap } from "@/components/internal-admin/InternalAdminUi";
import { CLASSIFICATION_OPTIONS, ClassificationBadge } from "@/components/internal-admin/InternalAdminClassification";
import { ActionMenu, DirectoryHeader, StatusBadge, Tabs, controlStyle } from "@/components/internal-admin/AdminDirectoryUi";

const TABS = [
  { id: "info", label: "Informations" },
  { id: "organizers", label: "Organisateurs" },
  { id: "events", label: "Événements" },
  { id: "purchases", label: "Achats" },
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

export default function AdminUserDetailPage() {
  const params = useParams();
  const userId = String(params?.userId || "");
  const [tab, setTab] = useState("info");
  const [user, setUser] = useState(null);
  const [extra, setExtra] = useState(null);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);
  const [loading, setLoading] = useState(true);
  const [deletionPreview, setDeletionPreview] = useState(null);
  const [deletePhrase, setDeletePhrase] = useState("");
  const [identityVerified, setIdentityVerified] = useState(false);
  const [pendingMedia, setPendingMedia] = useState([]);
  const [retryingMediaId, setRetryingMediaId] = useState(null);

  async function loadUser() {
    const res = await adminFetch(`${apiBaseBrowser()}/internal/users/${encodeURIComponent(userId)}`);
    const body = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(body?.error || `Erreur ${res.status}`);
    setUser(body.user);
  }

  async function loadPendingMedia() {
    const res = await adminFetch(
      `${apiBaseBrowser()}/internal/personal-data/pending-cloudinary-deletions?userId=${encodeURIComponent(userId)}&pageSize=50`,
    );
    const body = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(body?.error || `Erreur ${res.status}`);
    setPendingMedia(Array.isArray(body?.deletions) ? body.deletions : []);
  }

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      setError(null);
      try {
        await loadUser();
        await loadPendingMedia();
      } catch (e) {
        if (!cancelled) setError(e?.message || "Erreur de chargement");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [userId]);

  useEffect(() => {
    if (tab === "info" || !userId) return;
    let cancelled = false;
    const path = {
      organizers: "organizers",
      events: "events",
      purchases: "purchases",
      history: "journal",
    }[tab];
    (async () => {
      try {
        const res = await adminFetch(`${apiBaseBrowser()}/internal/users/${encodeURIComponent(userId)}/${path}`);
        const body = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(body?.error || `Erreur ${res.status}`);
        if (!cancelled) setExtra(body);
      } catch (e) {
        if (!cancelled) setError(e?.message || "Erreur de chargement");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [tab, userId]);

  async function sensitive(path, payload, method = "POST") {
    const reason = window.prompt("Motif de l’intervention");
    if (!reason || reason.trim().length < 3) return;
    if (!window.confirm("Confirmer cette intervention ?")) return;
    setError(null);
    setNotice(null);
    const res = await adminFetch(`${apiBaseBrowser()}${path}`, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...payload, confirm: true, reason: reason.trim() }),
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(body?.error || `Erreur ${res.status}`);
    setNotice(body.message || "Intervention enregistrée.");
    await loadUser();
  }

  async function critical(path, payload) {
    const reason = window.prompt("Motif de l’intervention");
    if (!reason || reason.trim().length < 3) return;
    const password = window.prompt("Mot de passe administrateur pour confirmer");
    if (!password) return;
    const suspendNotice = String(path).includes("/suspend")
      ? " La suspension coupe aussi l’accès public aux événements et mini-sites du compte, y compris si un live est en cours. Les données ne sont pas supprimées."
      : "";
    if (!window.confirm(`Confirmer cette intervention critique ?${suspendNotice}`)) return;
    setError(null);
    const res = await adminFetch(`${apiBaseBrowser()}${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...payload, confirm: true, reason: reason.trim(), password }),
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(body?.error || `Erreur ${res.status}`);
    setNotice("Intervention enregistrée.");
    await loadUser();
  }

  async function run(action) {
    try {
      await action();
    } catch (e) {
      setError(e?.message || "Intervention impossible");
    }
  }

  if (loading) return <EmptyState text="Chargement de la fiche…" />;
  if (!user) return <p style={{ color: "#b91c1c" }}>{error || "Utilisateur introuvable."}</p>;

  return (
    <div style={{ display: "grid", gap: "0.9rem" }}>
      <DirectoryHeader title={user.name || user.email} />
      <p style={{ margin: 0 }}><Link href="/admin-internal/users" style={{ color: "#6d28d9" }}>Retour à la liste</Link></p>
      {error ? <p style={{ margin: 0, color: "#b91c1c" }}>{error}</p> : null}
      {notice ? <p style={{ margin: 0, color: "#166534" }}>{notice}</p> : null}
      <Tabs tabs={TABS} value={tab} onChange={setTab} />

      {tab === "info" ? (
        <section style={{ background: "#fff", border: "1px solid #e2e8f0", borderRadius: "12px", padding: "1rem", display: "grid", gap: "0.7rem" }}>
          <p style={{ margin: 0 }}>E-mail : {user.email}</p>
          <p style={{ margin: 0 }}>E-mail vérifié : {user.emailVerified ? "Oui" : "Non"}</p>
          <p style={{ margin: 0 }}>Pseudo public : {user.publicDisplayName || "—"}</p>
          <p style={{ margin: 0 }}>Rôle : {user.role === "ADMIN" ? "Administrateur" : "Utilisateur"}</p>
          <p style={{ margin: 0 }}>Classification : <ClassificationBadge value={user.classification} /></p>
          <p style={{ margin: 0 }}>Compte : <StatusBadge tone={user.accountStatus === "SUSPENDED" ? "red" : "green"}>{user.accountStatus === "SUSPENDED" ? "Suspendu" : "Actif"}</StatusBadge></p>
          <p style={{ margin: 0 }}>Contributions : {user.contributionsSuspendedAt ? "Restreintes" : "Autorisées"}</p>
          <p style={{ margin: 0 }}>Créé le {fmtDate(user.createdAt)}</p>
          <p style={{ margin: 0 }}>Dernière connexion : {fmtDate(user.lastLoginAt)}</p>
          <p style={{ margin: 0 }}>Participations : {user.participationCount}</p>
          {user.role === "ADMIN" ? <p style={{ margin: 0 }}>Double authentification : {user.adminMfaEnabled ? "Activée" : "Non activée"}</p> : null}
          <ActionMenu>
            <label style={{ display: "grid", gap: "0.25rem", fontSize: "0.82rem" }}>
              Classification
              <select defaultValue={user.classification} style={controlStyle} onChange={(event) => void run(() => sensitive(`/internal/users/${encodeURIComponent(userId)}/classification`, { classification: event.target.value }, "PATCH"))}>
                {CLASSIFICATION_OPTIONS.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
              </select>
            </label>
            <button type="button" style={controlStyle} onClick={() => {
              const next = window.prompt("Nouveau pseudo public", user.publicDisplayName || "");
              if (next == null) return;
              void run(() => sensitive(`/internal/users/${encodeURIComponent(userId)}/public-identity`, { publicDisplayName: next }, "PATCH"));
            }}>Rectifier le pseudo public</button>
            <button type="button" style={controlStyle} onClick={() => void run(() => sensitive(`/internal/users/${encodeURIComponent(userId)}/email-verification`, {}))}>Renvoyer l’e-mail de vérification</button>
            <button type="button" style={controlStyle} onClick={() => void run(() => sensitive(`/internal/users/${encodeURIComponent(userId)}/password-reset`, {}))}>Déclencher la réinitialisation du mot de passe</button>
            <button type="button" style={controlStyle} onClick={() => {
              const role = window.prompt("Nouveau rôle : USER ou ADMIN", user.role);
              if (!role) return;
              const reason = window.prompt("Motif du changement de rôle");
              if (!reason) return;
              const password = window.prompt("Mot de passe administrateur");
              if (!password) return;
              void run(async () => {
                const res = await adminFetch(`${apiBaseBrowser()}/internal/users/${encodeURIComponent(userId)}/role`, {
                  method: "PATCH",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ role: role.trim().toUpperCase(), confirm: true, reason: reason.trim(), password }),
                });
                const body = await res.json().catch(() => ({}));
                if (!res.ok) throw new Error(body?.error || `Erreur ${res.status}`);
                setNotice("Rôle mis à jour.");
                await loadUser();
              });
            }}>Modifier le rôle</button>
            {user.role === "ADMIN" ? (
              <button type="button" style={controlStyle} onClick={() => void run(() => critical(`/internal/users/${encodeURIComponent(userId)}/mfa-reset`, {}))}>Réinitialiser la double authentification</button>
            ) : null}
            <button type="button" style={controlStyle} onClick={() => {
              const capacity = window.prompt("Capacité de l’activation offerte : 50, 100, 200, 500 ou 1000");
              const quantity = window.prompt("Quantité", "1");
              if (!capacity || !quantity) return;
              void run(async () => {
                const reason = window.prompt("Motif de l’attribution");
                if (!reason || reason.trim().length < 3) return;
                const password = window.prompt("Mot de passe administrateur pour confirmer");
                if (!password) return;
                if (!window.confirm("Confirmer l’attribution d’activations offertes ?")) return;
                const res = await adminFetch(`${apiBaseBrowser()}/internal/users/${encodeURIComponent(userId)}/event-credits`, {
                  method: "PATCH",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({
                    delta: Number(quantity),
                    capacity: Number(capacity),
                    confirm: true,
                    reason: reason.trim(),
                    password,
                  }),
                });
                const body = await res.json().catch(() => ({}));
                if (!res.ok) throw new Error(body?.error || `Erreur ${res.status}`);
                setNotice("Activations offertes enregistrées.");
                await loadUser();
              });
            }}>Offrir des activations</button>
            <button type="button" style={controlStyle} onClick={() => void run(() => sensitive(`/internal/users/${encodeURIComponent(userId)}/contributions`, { suspend: !user.contributionsSuspendedAt }))}>
              {user.contributionsSuspendedAt ? "Rétablir les contributions" : "Restreindre les contributions"}
            </button>
            {user.accountStatus === "SUSPENDED" ? (
              <button type="button" style={controlStyle} onClick={() => void run(() => critical(`/internal/users/${encodeURIComponent(userId)}/reactivate`, {}))}>Réactiver le compte</button>
            ) : (
              <button type="button" style={controlStyle} onClick={() => void run(() => critical(`/internal/users/${encodeURIComponent(userId)}/suspend`, {}))}>Suspendre le compte</button>
            )}
            <button type="button" style={controlStyle} onClick={() => void run(async () => {
              const res = await adminFetch(`${apiBaseBrowser()}/internal/users/${encodeURIComponent(userId)}/deletion-preview`);
              const body = await res.json().catch(() => ({}));
              if (!res.ok) throw new Error(body?.error || `Erreur ${res.status}`);
              setDeletionPreview(body);
              setDeletePhrase("");
              setIdentityVerified(false);
            })}>Prévisualiser la suppression</button>
          </ActionMenu>
          {deletionPreview ? (
            <section style={{ border: "1px solid #fecaca", background: "#fff7f7", borderRadius: "10px", padding: "0.8rem", display: "grid", gap: "0.45rem" }}>
              <p style={{ margin: 0, fontWeight: 700 }}>Aperçu des conséquences</p>
              <p style={{ margin: 0, fontSize: "0.86rem" }}>{deletionPreview.reason}</p>
              {(deletionPreview.consequences || []).map((line) => (
                <p key={line} style={{ margin: 0, fontSize: "0.82rem" }}>{line}</p>
              ))}
              {(deletionPreview.blockers || []).length ? (
                <p style={{ margin: 0, color: "#b91c1c", fontSize: "0.82rem" }}>
                  Blocages : {deletionPreview.blockers.join(" ")}
                </p>
              ) : null}
              <label style={{ display: "flex", gap: "0.4rem", alignItems: "center", fontSize: "0.82rem" }}>
                <input
                  type="checkbox"
                  checked={identityVerified}
                  onChange={(e) => setIdentityVerified(e.target.checked)}
                />
                Identité du demandeur vérifiée
              </label>
              <label style={{ display: "grid", gap: "0.25rem", fontSize: "0.82rem" }}>
                Saisir exactement : supprimer le compte
                <input value={deletePhrase} onChange={(e) => setDeletePhrase(e.target.value)} style={controlStyle} />
              </label>
              <button
                type="button"
                style={controlStyle}
                disabled={
                  !deletionPreview.deletionAvailable ||
                  !identityVerified ||
                  deletePhrase.trim().toLowerCase() !== "supprimer le compte"
                }
                onClick={() => void run(async () => {
                  const reason = window.prompt("Motif de l’intervention");
                  if (!reason || reason.trim().length < 3) return;
                  const password = window.prompt("Mot de passe administrateur pour confirmer");
                  if (!password) return;
                  if (!window.confirm("Confirmer la suppression définitive de ce compte ?")) return;
                  const res = await adminFetch(`${apiBaseBrowser()}/internal/users/${encodeURIComponent(userId)}/delete-account`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                      confirm: true,
                      reason: reason.trim(),
                      password,
                      confirmPhrase: deletePhrase,
                      identityVerified: true,
                    }),
                  });
                  const body = await res.json().catch(() => ({}));
                  if (!res.ok) throw new Error(body?.error || `Erreur ${res.status}`);
                  setNotice(
                    body?.pendingCloudinaryDeletions
                      ? "Compte supprimé. Des médias n’ont pas pu être détruits : relancez la suppression ci-dessous."
                      : "Compte supprimé. Les factures ont été conservées.",
                  );
                  setDeletionPreview(null);
                  await loadUser();
                  await loadPendingMedia();
                })}
              >
                Supprimer définitivement
              </button>
            </section>
          ) : (
            <p style={{ margin: 0, color: "#64748b", fontSize: "0.82rem" }}>
              La suppression n’est possible qu’après aperçu, levée des blocages et confirmation explicite.
            </p>
          )}
          {pendingMedia.length ? (
            <section style={{ border: "1px solid #fde68a", background: "#fffbeb", borderRadius: "10px", padding: "0.8rem", display: "grid", gap: "0.45rem" }}>
              <p style={{ margin: 0, fontWeight: 700 }}>Suppressions média en échec</p>
              {pendingMedia.map((row) => (
                <div key={row.id} style={{ display: "grid", gap: "0.25rem", fontSize: "0.82rem" }}>
                  <p style={{ margin: 0, fontFamily: "monospace" }}>{row.publicId} · {row.resourceType}</p>
                  {row.lastError ? <p style={{ margin: 0, color: "#92400e" }}>{row.lastError}</p> : null}
                  <button
                    type="button"
                    style={controlStyle}
                    disabled={retryingMediaId === row.id}
                    onClick={() => void run(async () => {
                      const reason = window.prompt("Motif de l’intervention");
                      if (!reason || reason.trim().length < 3) return;
                      if (!window.confirm("Relancer la suppression de ce média ?")) return;
                      setRetryingMediaId(row.id);
                      try {
                        const res = await adminFetch(
                          `${apiBaseBrowser()}/internal/personal-data/pending-cloudinary-deletions/${encodeURIComponent(row.id)}/retry`,
                          {
                            method: "POST",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({ confirm: true, reason: reason.trim() }),
                          },
                        );
                        const body = await res.json().catch(() => ({}));
                        if (!res.ok) throw new Error(body?.error || `Erreur ${res.status}`);
                        setNotice("Média supprimé. La référence résiduelle a été retirée.");
                        await loadPendingMedia();
                      } finally {
                        setRetryingMediaId(null);
                      }
                    })}
                  >
                    Relancer la suppression
                  </button>
                </div>
              ))}
            </section>
          ) : null}
        </section>
      ) : null}

      {tab === "organizers" ? (
        <TableWrap>
          {!extra?.organizers?.length ? <EmptyState text="Aucun profil organisateur." /> : (
            <table style={{ width: "100%", borderCollapse: "collapse" }}>
              <tbody>
                {extra.organizers.map((profile) => (
                  <tr key={profile.id}>
                    <td style={{ padding: "0.6rem" }}>{profile.displayName}</td>
                    <td style={{ padding: "0.6rem" }}>{profile.isPublic ? "Public" : "Privé"}</td>
                    <td style={{ padding: "0.6rem" }}>{profile.visibilityRestricted ? "Visibilité restreinte" : "Sans restriction"}</td>
                    <td style={{ padding: "0.6rem" }}>{profile.eventCount} événement{profile.eventCount > 1 ? "s" : ""}</td>
                    <td style={{ padding: "0.6rem" }}><Link href={`/admin-internal/organisateurs/${encodeURIComponent(profile.id)}`} style={{ color: "#6d28d9" }}>Ouvrir</Link></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </TableWrap>
      ) : null}

      {tab === "events" ? (
        <TableWrap>
          {!extra?.events?.length ? <EmptyState text="Aucun événement." /> : (
            <table style={{ width: "100%", borderCollapse: "collapse", minWidth: "760px" }}>
              <tbody>
                {extra.events.map((event) => (
                  <tr key={event.id}>
                    <td style={{ padding: "0.6rem" }}>{event.title}</td>
                    <td style={{ padding: "0.6rem" }}>{fmtDate(event.startsAt)}</td>
                    <td style={{ padding: "0.6rem" }}><ClassificationBadge value={event.classification} /></td>
                    <td style={{ padding: "0.6rem" }}>{event.status}</td>
                    <td style={{ padding: "0.6rem" }}>{event.visibility}</td>
                    <td style={{ padding: "0.6rem" }}>{event.isLiveConsumed ? "LIVE" : "TEST"}</td>
                    <td style={{ padding: "0.6rem" }}>{event.participationCount} participation{event.participationCount > 1 ? "s" : ""}</td>
                    <td style={{ padding: "0.6rem" }}><Link href={`/admin-internal/events/${encodeURIComponent(event.id)}`} style={{ color: "#6d28d9" }}>Ouvrir</Link></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </TableWrap>
      ) : null}

      {tab === "purchases" ? (
        <section style={{ display: "grid", gap: "0.7rem" }}>
          <TableWrap>
            {!extra?.payments?.length ? <EmptyState text="Aucun achat réel." /> : extra.payments.map((payment) => (
              <p key={payment.id} style={{ margin: 0, padding: "0.55rem 0.7rem" }}>Achat réel · {payment.amount} · {fmtDate(payment.createdAt)}</p>
            ))}
          </TableWrap>
          <TableWrap>
            {!extra?.activations?.length ? <EmptyState text="Aucune activation." /> : extra.activations.map((activation) => (
              <p key={activation.id} style={{ margin: 0, padding: "0.55rem 0.7rem" }}>
                {activation.offered ? "Avantage offert" : "Activation issue d’un achat"} · {activation.participantsLimit} · {fmtDate(activation.createdAt)}
              </p>
            ))}
          </TableWrap>
        </section>
      ) : null}

      {tab === "history" ? (
        <TableWrap>
          {!extra?.entries?.length ? <EmptyState text="Aucune intervention enregistrée." /> : extra.entries.map((entry) => (
            <p key={entry.id} style={{ margin: 0, padding: "0.55rem 0.7rem", borderBottom: "1px solid #f1f5f9" }}>
              {fmtDate(entry.createdAt)} · {entry.actorEmail || "Administrateur"} · {entry.action} · {entry.result} · {entry.reason || "—"}
            </p>
          ))}
        </TableWrap>
      ) : null}
    </div>
  );
}
