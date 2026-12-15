"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { adminFetch, apiBaseBrowser } from "@/lib/config";
import { AVOTE_ACCENT, AVOTE_GRADIENT } from "@/lib/organizerProfileUi";

/**
 * V1A Lot 3 — Mes modèles d’événements (espace personnel).
 */
export function EventTemplatesPanel() {
  const [templates, setTemplates] = useState([]);
  const [profiles, setProfiles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [editId, setEditId] = useState(/** @type {string|null} */ (null));
  const [name, setName] = useState("");
  const [organizerProfileId, setOrganizerProfileId] = useState("");
  const [isDefault, setIsDefault] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [tRes, pRes] = await Promise.all([
        adminFetch(`${apiBaseBrowser()}/me/event-templates`, {
          cache: "no-store",
        }),
        adminFetch(`${apiBaseBrowser()}/me/profiles`, { cache: "no-store" }),
      ]);
      const tBody = await tRes.json().catch(() => ({}));
      const pBody = await pRes.json().catch(() => ({}));
      if (!tRes.ok) throw new Error(tBody?.error || `Erreur ${tRes.status}`);
      setTemplates(Array.isArray(tBody.templates) ? tBody.templates : []);
      setProfiles(Array.isArray(pBody.profiles) ? pBody.profiles : []);
    } catch (e) {
      setError(e?.message || "Impossible de charger les modèles.");
      setTemplates([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const profileLabel = useMemo(() => {
    /** @type {Record<string, string>} */
    const m = {};
    for (const p of profiles) {
      m[p.id] = p.displayName || p.id;
    }
    return m;
  }, [profiles]);

  function closeForm() {
    setFormOpen(false);
    setEditId(null);
    setName("");
    setOrganizerProfileId("");
    setIsDefault(false);
  }

  function openCreate() {
    setError("");
    setEditId(null);
    setName("");
    setOrganizerProfileId("");
    setIsDefault(false);
    setFormOpen(true);
  }

  function startEdit(t) {
    setError("");
    setEditId(t.id);
    setName(t.name || "");
    setOrganizerProfileId(t.organizerProfileId || "");
    setIsDefault(Boolean(t.isDefault));
    setFormOpen(true);
  }

  async function submitForm(e) {
    e.preventDefault();
    if (!name.trim()) return;
    setBusy(true);
    setError("");
    try {
      const payload = {
        name: name.trim(),
        organizerProfileId: organizerProfileId || null,
        isDefault,
      };
      let res;
      if (editId) {
        res = await adminFetch(
          `${apiBaseBrowser()}/me/event-templates/${encodeURIComponent(editId)}`,
          {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
          },
        );
      } else {
        res = await adminFetch(`${apiBaseBrowser()}/me/event-templates`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...payload, settings: {} }),
        });
      }
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body?.error || `Erreur ${res.status}`);
      closeForm();
      await load();
    } catch (err) {
      setError(err?.message || "Enregistrement impossible.");
    } finally {
      setBusy(false);
    }
  }

  async function duplicateTemplate(id) {
    setBusy(true);
    setError("");
    try {
      const res = await adminFetch(
        `${apiBaseBrowser()}/me/event-templates/${encodeURIComponent(id)}/duplicate`,
        { method: "POST" },
      );
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body?.error || `Erreur ${res.status}`);
      await load();
    } catch (err) {
      setError(err?.message || "Duplication impossible.");
    } finally {
      setBusy(false);
    }
  }

  async function removeTemplate(id) {
    if (
      !window.confirm(
        "Supprimer ce modèle ? Les événements déjà créés ne seront pas modifiés.",
      )
    ) {
      return;
    }
    setBusy(true);
    setError("");
    try {
      const res = await adminFetch(
        `${apiBaseBrowser()}/me/event-templates/${encodeURIComponent(id)}`,
        { method: "DELETE" },
      );
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body?.error || `Erreur ${res.status}`);
      if (editId === id) closeForm();
      await load();
    } catch (err) {
      setError(err?.message || "Suppression impossible.");
    } finally {
      setBusy(false);
    }
  }

  async function setAsDefault(t) {
    setBusy(true);
    setError("");
    try {
      const res = await adminFetch(
        `${apiBaseBrowser()}/me/event-templates/${encodeURIComponent(t.id)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ isDefault: true }),
        },
      );
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body?.error || `Erreur ${res.status}`);
      await load();
    } catch (err) {
      setError(err?.message || "Impossible de définir le défaut.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <article className="av-et-panel">
      <style>{css}</style>
      <div className="av-et-head">
        <div>
          <h2 className="av-et-title">Mes modèles d’événements</h2>
          <p className="av-et-intro">
            Réutilisez une configuration salle et mini-site sans tout refaire.
            Modifier ou supprimer un modèle ne change jamais les événements déjà
            créés.
          </p>
        </div>
        {!formOpen ? (
          <button
            type="button"
            className="av-et-btn av-et-btn-primary"
            disabled={busy || loading}
            onClick={openCreate}
          >
            Nouveau modèle
          </button>
        ) : null}
      </div>

      {loading ? <p className="av-et-muted">Chargement…</p> : null}
      {error ? <p className="av-et-error">{error}</p> : null}

      {!loading && templates.length === 0 && !formOpen ? (
        <p className="av-et-muted">
          Aucun modèle. Créez-en un ici, ou enregistrez un événement existant
          comme modèle depuis Mes événements.
        </p>
      ) : null}

      <ul className="av-et-grid">
        {templates.map((t) => {
          const orgName =
            t.organizerProfile?.displayName ||
            (t.organizerProfileId
              ? profileLabel[t.organizerProfileId]
              : null) ||
            "Sans profil";
          return (
            <li key={t.id} className="av-et-card">
              <div className="av-et-card-top">
                <p className="av-et-card-name">{t.name}</p>
                <div className="av-et-badges">
                  <span className="av-et-badge">{orgName}</span>
                  {t.isDefault ? (
                    <span className="av-et-badge av-et-badge-default">
                      Par défaut
                    </span>
                  ) : null}
                </div>
              </div>
              <div className="av-et-actions">
                <button
                  type="button"
                  className="av-et-btn av-et-btn-primary av-et-btn-sm"
                  disabled={busy}
                  onClick={() => startEdit(t)}
                >
                  Modifier
                </button>
                <button
                  type="button"
                  className="av-et-btn av-et-btn-ghost av-et-btn-sm"
                  disabled={busy}
                  onClick={() => void duplicateTemplate(t.id)}
                >
                  Dupliquer
                </button>
                {!t.isDefault ? (
                  <button
                    type="button"
                    className="av-et-btn av-et-btn-ghost av-et-btn-sm"
                    disabled={busy}
                    onClick={() => void setAsDefault(t)}
                  >
                    Définir par défaut
                  </button>
                ) : null}
                <button
                  type="button"
                  className="av-et-btn av-et-btn-danger av-et-btn-sm"
                  disabled={busy}
                  onClick={() => void removeTemplate(t.id)}
                >
                  Supprimer
                </button>
              </div>
            </li>
          );
        })}
      </ul>

      {formOpen ? (
        <form className="av-et-form" onSubmit={(e) => void submitForm(e)}>
          <h3 className="av-et-form-title">
            {editId ? "Modifier le modèle" : "Nouveau modèle"}
          </h3>
          {!editId ? (
            <p className="av-et-hint">
              Le contenu graphique se remplit en enregistrant un événement comme
              modèle, ou via la personnalisation après création d’événement à
              partir de ce modèle.
            </p>
          ) : null}
          <label className="av-et-field">
            <span>Nom *</span>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              maxLength={120}
              placeholder="Ex. Concert standard"
            />
          </label>
          <label className="av-et-field">
            <span>Profil organisateur</span>
            <select
              value={organizerProfileId}
              onChange={(e) => setOrganizerProfileId(e.target.value)}
            >
              <option value="">— Aucun —</option>
              {profiles.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.displayName || p.id}
                </option>
              ))}
            </select>
          </label>
          <label className="av-et-check">
            <input
              type="checkbox"
              checked={isDefault}
              onChange={(e) => setIsDefault(e.target.checked)}
            />
            <span>
              Modèle par défaut pour ce profil (appliqué à la création
              d’événement)
            </span>
          </label>
          <div className="av-et-actions">
            <button
              type="submit"
              className="av-et-btn av-et-btn-primary"
              disabled={busy || !name.trim()}
            >
              {editId ? "Enregistrer" : "Créer"}
            </button>
            <button
              type="button"
              className="av-et-btn av-et-btn-ghost"
              disabled={busy}
              onClick={closeForm}
            >
              Annuler
            </button>
          </div>
        </form>
      ) : null}
    </article>
  );
}

const css = `
.av-et-panel {
  background: #fff;
  border: 1px solid #e2e8f0;
  border-radius: 14px;
  padding: 1.1rem 1.15rem 1.25rem;
  margin-top: 1rem;
}
.av-et-head {
  display: flex;
  flex-wrap: wrap;
  gap: 0.75rem;
  justify-content: space-between;
  align-items: flex-start;
  margin-bottom: 0.9rem;
}
.av-et-title { margin: 0; font-size: 1.12rem; font-weight: 850; color: #0f172a; }
.av-et-intro {
  margin: 0.35rem 0 0;
  color: #64748b;
  font-size: 0.88rem;
  line-height: 1.45;
  max-width: 40rem;
}
.av-et-muted { color: #64748b; font-size: 0.88rem; }
.av-et-error { color: #b91c1c; font-weight: 700; font-size: 0.88rem; }
.av-et-hint { margin: 0 0 0.65rem; font-size: 0.78rem; color: #64748b; line-height: 1.45; }
.av-et-grid {
  list-style: none;
  margin: 0 0 0.9rem;
  padding: 0;
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
  gap: 0.75rem;
}
.av-et-card {
  border: 1px solid #e2e8f0;
  border-radius: 14px;
  padding: 0.9rem;
  background: linear-gradient(180deg, #fafafa, #f8fafc);
  display: flex;
  flex-direction: column;
  gap: 0.7rem;
}
.av-et-card-name {
  margin: 0;
  font-weight: 850;
  font-size: 1rem;
  color: #0f172a;
  overflow-wrap: anywhere;
}
.av-et-badges { display: flex; flex-wrap: wrap; gap: 0.35rem; margin-top: 0.4rem; }
.av-et-badge {
  display: inline-flex;
  padding: 0.2rem 0.5rem;
  border-radius: 999px;
  font-size: 0.72rem;
  font-weight: 800;
  background: #f1f5f9;
  color: #475569;
}
.av-et-badge-default {
  background: color-mix(in srgb, ${AVOTE_ACCENT} 14%, #fff);
  color: ${AVOTE_ACCENT};
}
.av-et-actions { display: flex; flex-wrap: wrap; gap: 0.4rem; }
.av-et-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 40px;
  padding: 0.45rem 0.85rem;
  border-radius: 10px;
  font-weight: 800;
  font-size: 0.84rem;
  cursor: pointer;
  border: 1px solid transparent;
}
.av-et-btn-sm { min-height: 36px; padding: 0.32rem 0.65rem; font-size: 0.78rem; }
.av-et-btn-primary {
  border-color: ${AVOTE_ACCENT};
  background: ${AVOTE_GRADIENT};
  color: #fff;
}
.av-et-btn-ghost {
  border-color: #cbd5e1;
  background: #fff;
  color: #334155;
}
.av-et-btn-danger {
  border-color: #fecaca;
  background: #fff;
  color: #b91c1c;
}
.av-et-form {
  border: 1px solid #e2e8f0;
  border-radius: 14px;
  padding: 1rem;
  display: flex;
  flex-direction: column;
  gap: 0.7rem;
  background: #fff;
}
.av-et-form-title { margin: 0; font-size: 1rem; font-weight: 850; }
.av-et-field { display: flex; flex-direction: column; gap: 0.3rem; font-size: 0.84rem; font-weight: 750; color: #334155; }
.av-et-field input, .av-et-field select {
  min-height: 42px;
  padding: 0.5rem 0.7rem;
  border-radius: 10px;
  border: 1px solid #cbd5e1;
  font-size: 0.9rem;
  font-weight: 500;
}
.av-et-check {
  display: flex;
  gap: 0.5rem;
  align-items: flex-start;
  font-size: 0.84rem;
  font-weight: 650;
  color: #334155;
}
.av-et-check input { margin-top: 0.15rem; accent-color: ${AVOTE_ACCENT}; }
@media (max-width: 640px) {
  .av-et-grid { grid-template-columns: 1fr; }
}
`;
