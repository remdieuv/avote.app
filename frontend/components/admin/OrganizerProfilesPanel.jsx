"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ProfileSocialIcon } from "@/components/organizer/ProfileSocialIcon";
import { adminFetch, apiBaseBrowser } from "@/lib/config";
import {
  ORGANIZATION_CATEGORY_OPTIONS,
  PROFILE_SOCIAL_NETWORKS,
  organizationCategoryLabel,
} from "@/lib/organizerProfileCategories";
import {
  AVOTE_ACCENT,
  AVOTE_GRADIENT,
  organizerPublicProfileUrl,
} from "@/lib/organizerProfileUi";
import {
  ensureResidenceCountryOption,
  listResidenceCountriesFr,
} from "@/lib/residenceCountries";

const inputStyle = {
  width: "100%",
  minHeight: "42px",
  padding: "0.55rem 0.7rem",
  fontSize: "0.9rem",
  borderRadius: "10px",
  border: "1px solid #cbd5e1",
  boxSizing: "border-box",
  background: "#fff",
  color: "#0f172a",
};

/** @returns {Record<string, string>} */
function blankSocialMap() {
  /** @type {Record<string, string>} */
  const m = {};
  for (const n of PROFILE_SOCIAL_NETWORKS) m[n.key] = "";
  return m;
}

/**
 * @param {unknown} links
 * @returns {Record<string, string>}
 */
function socialMapFromLinks(links) {
  const m = blankSocialMap();
  if (!Array.isArray(links)) return m;
  for (const row of links) {
    const network =
      typeof row?.network === "string" ? row.network.trim().toLowerCase() : "";
    const url = typeof row?.url === "string" ? row.url.trim() : "";
    if (network && Object.prototype.hasOwnProperty.call(m, network) && url) {
      m[network] = url;
    }
  }
  return m;
}

/**
 * @param {Record<string, string>} map
 * @returns {Array<{ network: string; url: string }> | null}
 */
function socialLinksFromMap(map) {
  /** @type {Array<{ network: string; url: string }>} */
  const out = [];
  for (const n of PROFILE_SOCIAL_NETWORKS) {
    const url = String(map[n.key] || "").trim();
    if (url) out.push({ network: n.key, url });
  }
  return out.length ? out : null;
}

/**
 * Lot D / Lot 2 / Lot 2 bis — gestion UI des profils organisateurs (Mon compte).
 */
export function OrganizerProfilesPanel() {
  const [profiles, setProfiles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [formType, setFormType] = useState(
    /** @type {"personal"|"organization"} */ ("personal"),
  );
  const [displayName, setDisplayName] = useState("");
  const [slug, setSlug] = useState("");
  const [organizationCategory, setOrganizationCategory] = useState("");
  const [bio, setBio] = useState("");
  const [websiteUrl, setWebsiteUrl] = useState("");
  const [publicEmail, setPublicEmail] = useState("");
  const [publicPhone, setPublicPhone] = useState("");
  const [city, setCity] = useState("");
  const [countryCode, setCountryCode] = useState("");
  const [countryOptions, setCountryOptions] = useState(() => [
    ...listResidenceCountriesFr(),
  ]);
  const [socialMap, setSocialMap] = useState(() => blankSocialMap());
  const [socialOpen, setSocialOpen] = useState(false);
  const [isPublic, setIsPublic] = useState(false);
  const [editId, setEditId] = useState(/** @type {string|null} */ (null));
  const [pendingImageFile, setPendingImageFile] = useState(
    /** @type {File|null} */ (null),
  );
  const [clearImage, setClearImage] = useState(false);
  const [currentImageUrl, setCurrentImageUrl] = useState(
    /** @type {string|null} */ (null),
  );
  const [copyFeedback, setCopyFeedback] = useState("");

  const hasPersonal = profiles.some((p) => p.type === "personal");
  const isEditing = Boolean(editId);
  const nameLabel =
    formType === "organization" ? "Nom de l'organisation" : "Nom ou pseudonyme";
  const namePlaceholder =
    formType === "organization" ? "Ex. Studio Nord" : "Ex. Alex M.";
  const imageLabel =
    formType === "organization" ? "Logo" : "Photo";

  const previewImageUrl = useMemo(() => {
    if (pendingImageFile) {
      try {
        return URL.createObjectURL(pendingImageFile);
      } catch {
        return null;
      }
    }
    if (clearImage) return null;
    return currentImageUrl;
  }, [pendingImageFile, clearImage, currentImageUrl]);

  useEffect(() => {
    if (!pendingImageFile || !previewImageUrl) return undefined;
    return () => {
      try {
        URL.revokeObjectURL(previewImageUrl);
      } catch {
        /* ignore */
      }
    };
  }, [pendingImageFile, previewImageUrl]);

  const publicUrl = useMemo(
    () => (isEditing ? organizerPublicProfileUrl(slug) : ""),
    [isEditing, slug],
  );

  const canSubmit = useMemo(() => {
    if (!displayName.trim()) return false;
    if (formType === "organization" && !organizationCategory) return false;
    return true;
  }, [displayName, formType, organizationCategory]);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await adminFetch(`${apiBaseBrowser()}/me/profiles`, {
        cache: "no-store",
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(body?.error || `Erreur ${res.status}`);
      }
      setProfiles(Array.isArray(body.profiles) ? body.profiles : []);
    } catch (e) {
      setError(e?.message || "Impossible de charger les profils.");
      setProfiles([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!formOpen || isEditing) return;
    if (formType === "organization") setIsPublic(true);
    if (formType === "personal") setIsPublic(false);
  }, [formType, formOpen, isEditing]);

  function resetFormFields(preferOrg) {
    setDisplayName("");
    setSlug("");
    setOrganizationCategory("");
    setBio("");
    setWebsiteUrl("");
    setPublicEmail("");
    setPublicPhone("");
    setCity("");
    setCountryCode("");
    setSocialMap(blankSocialMap());
    setSocialOpen(false);
    setIsPublic(preferOrg);
    setPendingImageFile(null);
    setClearImage(false);
    setCurrentImageUrl(null);
    setCopyFeedback("");
  }

  function closeForm() {
    setFormOpen(false);
    setEditId(null);
    setFormType(hasPersonal ? "organization" : "personal");
    resetFormFields(hasPersonal);
  }

  function openCreateForm() {
    setError("");
    setEditId(null);
    const preferOrg = hasPersonal;
    setFormType(preferOrg ? "organization" : "personal");
    resetFormFields(preferOrg);
    setFormOpen(true);
  }

  function startEdit(p) {
    setError("");
    setEditId(p.id);
    setFormType(p.type === "organization" ? "organization" : "personal");
    setDisplayName(p.displayName || "");
    setSlug(typeof p.slug === "string" ? p.slug : "");
    setOrganizationCategory(
      typeof p.organizationCategory === "string"
        ? p.organizationCategory
        : "",
    );
    setBio(p.bio || "");
    setWebsiteUrl(p.websiteUrl || "");
    setPublicEmail(p.publicEmail || "");
    setPublicPhone(p.publicPhone || "");
    setCity(p.city || "");
    const raw =
      typeof p.countryCode === "string"
        ? p.countryCode.trim().toUpperCase()
        : "";
    const nextCode = /^[A-Z]{2}$/.test(raw) ? raw : "";
    setCountryCode(nextCode);
    setCountryOptions((prev) => ensureResidenceCountryOption(prev, nextCode));
    const social = socialMapFromLinks(p.socialLinks);
    setSocialMap(social);
    setSocialOpen(Object.values(social).some((v) => String(v || "").trim()));
    setIsPublic(Boolean(p.isPublic));
    setPendingImageFile(null);
    setClearImage(false);
    setCurrentImageUrl(
      typeof p.imageUrl === "string" && p.imageUrl ? p.imageUrl : null,
    );
    setCopyFeedback("");
    setFormOpen(true);
  }

  async function uploadImage(profileId, file) {
    if (!file || !profileId) return;
    const fd = new FormData();
    fd.append("file", file);
    const res = await adminFetch(
      `${apiBaseBrowser()}/me/profiles/${encodeURIComponent(profileId)}/image`,
      { method: "POST", body: fd },
    );
    const body = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(body?.error || `Erreur ${res.status}`);
  }

  async function deleteImage(profileId) {
    if (!profileId) return;
    const res = await adminFetch(
      `${apiBaseBrowser()}/me/profiles/${encodeURIComponent(profileId)}/image`,
      { method: "DELETE" },
    );
    const body = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(body?.error || `Erreur ${res.status}`);
  }

  async function submitForm(e) {
    e.preventDefault();
    if (!canSubmit) return;
    setBusy(true);
    setError("");
    try {
      /** @type {Record<string, unknown>} */
      const payload = {
        displayName: displayName.trim(),
        bio: bio.trim() || null,
        websiteUrl: websiteUrl.trim() || null,
        publicEmail: publicEmail.trim() || null,
        publicPhone: publicPhone.trim() || null,
        city: city.trim() || null,
        countryCode: countryCode.trim() || null,
        socialLinks: socialLinksFromMap(socialMap),
        isPublic,
      };
      if (formType === "organization") {
        payload.organizationCategory = organizationCategory;
      }
      if (isEditing && slug.trim()) {
        payload.slug = slug.trim().toLowerCase();
      }

      let res;
      let savedId = editId;
      if (editId) {
        res = await adminFetch(
          `${apiBaseBrowser()}/me/profiles/${encodeURIComponent(editId)}`,
          {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
          },
        );
      } else {
        res = await adminFetch(`${apiBaseBrowser()}/me/profiles`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...payload, type: formType }),
        });
      }
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(body?.error || `Erreur ${res.status}`);
      }
      if (!savedId && body?.profile?.id) {
        savedId = body.profile.id;
      }
      if (clearImage && savedId && !pendingImageFile) {
        await deleteImage(savedId);
      }
      if (pendingImageFile && savedId) {
        await uploadImage(savedId, pendingImageFile);
      }
      closeForm();
      await load();
    } catch (err) {
      setError(err?.message || "Enregistrement impossible.");
    } finally {
      setBusy(false);
    }
  }

  async function removeProfile(id) {
    if (
      !window.confirm(
        "Supprimer ce profil ? Les événements liés resteront (sans organisateur) ; leurs textes À propos / logo déjà enregistrés ne seront pas effacés. Les abonnements à ce profil seront retirés.",
      )
    ) {
      return;
    }
    setBusy(true);
    setError("");
    try {
      const res = await adminFetch(
        `${apiBaseBrowser()}/me/profiles/${encodeURIComponent(id)}`,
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

  async function copyPublicUrl() {
    if (!publicUrl) return;
    try {
      await navigator.clipboard.writeText(publicUrl);
      setCopyFeedback("Copié");
      window.setTimeout(() => setCopyFeedback(""), 1800);
    } catch {
      setCopyFeedback("Copie impossible");
      window.setTimeout(() => setCopyFeedback(""), 2200);
    }
  }

  return (
    <article className="av-op-panel">
      <style>{panelCss}</style>
      <div className="av-op-panel-head">
        <div className="av-op-panel-head-text">
          <h2 className="av-op-title">Mes profils organisateurs</h2>
          <p className="av-op-intro">
            Créez un profil particulier (1 max) et des organisations pour
            apparaître sur Découvrir et partager une page publique.
          </p>
        </div>
        {!formOpen ? (
          <button
            type="button"
            disabled={busy || loading}
            onClick={openCreateForm}
            className="av-op-btn av-op-btn-primary"
          >
            Ajouter un profil
          </button>
        ) : null}
      </div>

      {loading ? <p className="av-op-muted">Chargement…</p> : null}
      {error ? <p className="av-op-error">{error}</p> : null}

      {!loading && profiles.length === 0 && !formOpen ? (
        <p className="av-op-muted">Aucun profil pour le moment.</p>
      ) : null}

      <ul className="av-op-card-grid">
        {profiles.map((p) => {
          const isOrg = p.type === "organization";
          const catLabel =
            p.organizationCategoryLabel ||
            organizationCategoryLabel(p.organizationCategory);
          return (
            <li key={p.id} className="av-op-card">
              <div className="av-op-card-top">
                {p.imageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={p.imageUrl}
                    alt=""
                    width={72}
                    height={72}
                    className={
                      isOrg ? "av-op-avatar av-op-avatar-org" : "av-op-avatar"
                    }
                  />
                ) : (
                  <div
                    aria-hidden
                    className={
                      isOrg
                        ? "av-op-avatar av-op-avatar-org av-op-avatar-empty"
                        : "av-op-avatar av-op-avatar-empty"
                    }
                  />
                )}
                <div className="av-op-card-meta">
                  <p className="av-op-card-name">{p.displayName}</p>
                  <div className="av-op-badge-row">
                    <span className="av-op-badge av-op-badge-neutral">
                      {isOrg
                        ? catLabel
                          ? `Organisation · ${catLabel}`
                          : "Organisation"
                        : "Particulier"}
                    </span>
                    <span
                      className={
                        p.isPublic
                          ? "av-op-badge av-op-badge-public"
                          : "av-op-badge av-op-badge-private"
                      }
                    >
                      {p.isPublic ? "Public" : "Privé"}
                    </span>
                  </div>
                </div>
              </div>
              <div className="av-op-card-actions">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => startEdit(p)}
                  className="av-op-btn av-op-btn-primary av-op-btn-sm"
                >
                  Modifier
                </button>
                {p.isPublic ? (
                  <Link
                    href={`/organizers/${encodeURIComponent(p.slug)}`}
                    className="av-op-btn av-op-btn-ghost av-op-btn-sm"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Voir le profil
                  </Link>
                ) : null}
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void removeProfile(p.id)}
                  className="av-op-btn av-op-btn-danger av-op-btn-sm"
                >
                  Supprimer
                </button>
              </div>
            </li>
          );
        })}
      </ul>

      {formOpen ? (
        <form
          onSubmit={(e) => void submitForm(e)}
          className="av-op-form"
          noValidate
        >
          <h3 className="av-op-form-title">
            {isEditing ? "Modifier le profil" : "Nouveau profil"}
          </h3>

          <section className="av-op-section">
            <h4 className="av-op-section-title">Identité</h4>

            <div className="av-op-logo-block">
              <p className="av-op-field-label">{imageLabel}</p>
              <div className="av-op-logo-row">
                {previewImageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={previewImageUrl}
                    alt=""
                    width={88}
                    height={88}
                    className={
                      formType === "organization"
                        ? "av-op-avatar av-op-avatar-org av-op-avatar-lg"
                        : "av-op-avatar av-op-avatar-lg"
                    }
                  />
                ) : (
                  <div
                    aria-hidden
                    className={
                      formType === "organization"
                        ? "av-op-avatar av-op-avatar-org av-op-avatar-lg av-op-avatar-empty"
                        : "av-op-avatar av-op-avatar-lg av-op-avatar-empty"
                    }
                  />
                )}
                <div className="av-op-logo-controls">
                  <input
                    type="file"
                    accept="image/*"
                    disabled={busy}
                    onChange={(ev) => {
                      const f = ev.target.files?.[0] || null;
                      setPendingImageFile(f);
                      if (f) setClearImage(false);
                    }}
                    className="av-op-file"
                  />
                  {previewImageUrl || currentImageUrl ? (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => {
                        setClearImage(true);
                        setPendingImageFile(null);
                      }}
                      className="av-op-btn av-op-btn-danger av-op-btn-sm"
                    >
                      Supprimer l’image
                    </button>
                  ) : null}
                  {pendingImageFile ? (
                    <span className="av-op-hint">
                      Remplacement sélectionné : {pendingImageFile.name}
                    </span>
                  ) : clearImage ? (
                    <span className="av-op-hint av-op-hint-warn">
                      L’image sera supprimée à l’enregistrement.
                    </span>
                  ) : null}
                </div>
              </div>
            </div>

            {!isEditing ? (
              <div className="av-op-type-row" role="radiogroup" aria-label="Type de profil">
                <label className="av-op-radio">
                  <input
                    type="radio"
                    name="ptype"
                    checked={formType === "personal"}
                    disabled={hasPersonal}
                    onChange={() => setFormType("personal")}
                  />
                  Particulier
                  {hasPersonal ? " (déjà créé)" : ""}
                </label>
                <label className="av-op-radio">
                  <input
                    type="radio"
                    name="ptype"
                    checked={formType === "organization"}
                    onChange={() => setFormType("organization")}
                  />
                  Organisation
                </label>
              </div>
            ) : (
              <p className="av-op-hint">
                Type :{" "}
                {formType === "organization" ? "Organisation" : "Particulier"}{" "}
                (non modifiable)
              </p>
            )}

            <label className="av-op-field">
              <span className="av-op-field-label">{nameLabel} *</span>
              <input
                style={inputStyle}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                required
                maxLength={80}
                placeholder={namePlaceholder}
                autoComplete="organization"
              />
            </label>

            {formType === "organization" ? (
              <label className="av-op-field">
                <span className="av-op-field-label">Catégorie *</span>
                <select
                  style={inputStyle}
                  value={organizationCategory}
                  onChange={(e) => setOrganizationCategory(e.target.value)}
                  required
                >
                  <option value="">— Choisir —</option>
                  {ORGANIZATION_CATEGORY_OPTIONS.map((o) => (
                    <option key={o.key} value={o.key}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </label>
            ) : null}

            <label className="av-op-field">
              <span className="av-op-field-label">Présentation</span>
              <textarea
                style={{ ...inputStyle, minHeight: 96, resize: "vertical" }}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                maxLength={2000}
                placeholder="Facultatif"
              />
            </label>
          </section>

          <section className="av-op-section">
            <h4 className="av-op-section-title">Coordonnées publiques</h4>
            <p className="av-op-hint" style={{ marginTop: 0 }}>
              Affichées sur la page publique si le profil est public — distinctes
              du compte.
            </p>
            <label className="av-op-field">
              <span className="av-op-field-label">Site internet</span>
              <input
                style={inputStyle}
                value={websiteUrl}
                onChange={(e) => setWebsiteUrl(e.target.value)}
                placeholder="https:// (facultatif)"
                inputMode="url"
              />
            </label>
            <div className="av-op-grid-2">
              <label className="av-op-field">
                <span className="av-op-field-label">E-mail public</span>
                <input
                  style={inputStyle}
                  value={publicEmail}
                  onChange={(e) => setPublicEmail(e.target.value)}
                  placeholder="Affiché sur le profil"
                  inputMode="email"
                  autoComplete="off"
                />
              </label>
              <label className="av-op-field">
                <span className="av-op-field-label">Téléphone public</span>
                <input
                  style={inputStyle}
                  value={publicPhone}
                  onChange={(e) => setPublicPhone(e.target.value)}
                  placeholder="Affiché sur le profil"
                  inputMode="tel"
                  autoComplete="off"
                />
              </label>
            </div>
            <div className="av-op-grid-2">
              <label className="av-op-field">
                <span className="av-op-field-label">Ville</span>
                <input
                  style={inputStyle}
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  maxLength={120}
                  placeholder="Ex. Rennes"
                  autoComplete="address-level2"
                />
              </label>
              <label className="av-op-field">
                <span className="av-op-field-label">Pays</span>
                <select
                  style={inputStyle}
                  value={countryCode}
                  onChange={(e) => setCountryCode(e.target.value)}
                >
                  <option value="">— Aucun —</option>
                  {countryOptions.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </section>

          <section className="av-op-section">
            <button
              type="button"
              className="av-op-collapse"
              aria-expanded={socialOpen}
              onClick={() => setSocialOpen((v) => !v)}
            >
              <span className="av-op-section-title" style={{ margin: 0 }}>
                Réseaux sociaux
              </span>
              <span className="av-op-collapse-chevron" aria-hidden>
                {socialOpen ? "▾" : "▸"}
              </span>
            </button>
            {socialOpen ? (
              <div className="av-op-social-grid">
                {PROFILE_SOCIAL_NETWORKS.map((n) => (
                  <label key={n.key} className="av-op-field av-op-social-field">
                    <span className="av-op-field-label av-op-social-label">
                      <ProfileSocialIcon network={n.key} size={16} />
                      {n.label}
                    </span>
                    <input
                      style={inputStyle}
                      value={socialMap[n.key] || ""}
                      onChange={(e) =>
                        setSocialMap((prev) => ({
                          ...prev,
                          [n.key]: e.target.value,
                        }))
                      }
                      placeholder="https://"
                      inputMode="url"
                    />
                  </label>
                ))}
              </div>
            ) : (
              <p className="av-op-hint">Facultatif — Facebook, Instagram, LinkedIn…</p>
            )}
          </section>

          {isEditing ? (
            <section className="av-op-section">
              <h4 className="av-op-section-title">Adresse du profil</h4>
              <label className="av-op-field">
                <span className="av-op-field-label">Slug</span>
                <input
                  style={inputStyle}
                  value={slug}
                  onChange={(e) => setSlug(e.target.value)}
                  maxLength={64}
                  pattern="[a-z0-9]+(?:-[a-z0-9]+)*"
                  placeholder="ex. studio-nord"
                  autoComplete="off"
                />
              </label>
              <label className="av-op-field">
                <span className="av-op-field-label">URL complète</span>
                <div className="av-op-url-row">
                  <input
                    style={{ ...inputStyle, flex: 1 }}
                    value={publicUrl}
                    readOnly
                    aria-readonly="true"
                  />
                  <button
                    type="button"
                    className="av-op-btn av-op-btn-primary av-op-btn-sm"
                    onClick={() => void copyPublicUrl()}
                    disabled={!publicUrl}
                  >
                    Copier
                  </button>
                </div>
                {copyFeedback ? (
                  <span className="av-op-hint" role="status">
                    {copyFeedback}
                  </span>
                ) : null}
              </label>
              <p className="av-op-hint">
                Modifier le slug avec précaution : les anciennes URL restent
                accessibles (redirection). Les abonnements suivent le profil, pas
                le slug.
              </p>
            </section>
          ) : null}

          <section className="av-op-section">
            <h4 className="av-op-section-title">Visibilité</h4>
            <div className="av-op-visibility" role="radiogroup" aria-label="Visibilité">
              <label
                className={
                  isPublic
                    ? "av-op-visibility-option av-op-visibility-option-active"
                    : "av-op-visibility-option"
                }
              >
                <input
                  type="radio"
                  name="visibility"
                  checked={isPublic}
                  onChange={() => setIsPublic(true)}
                />
                <span>
                  <strong>Public</strong>
                  <span className="av-op-hint">
                    Page visible, éligible à Découvrir avec vos événements
                    publics.
                  </span>
                </span>
              </label>
              <label
                className={
                  !isPublic
                    ? "av-op-visibility-option av-op-visibility-option-active"
                    : "av-op-visibility-option"
                }
              >
                <input
                  type="radio"
                  name="visibility"
                  checked={!isPublic}
                  onChange={() => setIsPublic(false)}
                />
                <span>
                  <strong>Privé</strong>
                  <span className="av-op-hint">
                    Invisible sur Découvrir et page publique introuvable pour les
                    visiteurs.
                  </span>
                </span>
              </label>
            </div>
          </section>

          <div className="av-op-form-actions">
            <button
              type="submit"
              disabled={busy || !canSubmit}
              className="av-op-btn av-op-btn-primary"
              style={{
                opacity: busy || !canSubmit ? 0.65 : 1,
                cursor: busy || !canSubmit ? "not-allowed" : "pointer",
              }}
            >
              {isEditing ? "Enregistrer" : "Créer"}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={closeForm}
              className="av-op-btn av-op-btn-ghost"
            >
              Annuler
            </button>
          </div>
        </form>
      ) : null}
    </article>
  );
}

const panelCss = `
.av-op-panel {
  background: #fff;
  border: 1px solid #e2e8f0;
  border-radius: 14px;
  padding: 1.1rem 1.15rem 1.25rem;
  margin-top: 1rem;
  color: #0f172a;
}
.av-op-panel-head {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  justify-content: space-between;
  gap: 0.75rem;
  margin-bottom: 0.95rem;
}
.av-op-panel-head-text { flex: 1 1 220px; min-width: 0; }
.av-op-title {
  margin: 0;
  font-size: 1.12rem;
  font-weight: 850;
  color: #0f172a;
}
.av-op-intro {
  margin: 0.35rem 0 0;
  color: #64748b;
  font-size: 0.88rem;
  line-height: 1.45;
  max-width: 42rem;
}
.av-op-muted { color: #64748b; font-size: 0.88rem; margin: 0 0 0.5rem; }
.av-op-error { color: #b91c1c; font-weight: 700; font-size: 0.88rem; }
.av-op-hint {
  display: block;
  margin: 0.3rem 0 0;
  font-size: 0.78rem;
  color: #64748b;
  font-weight: 600;
  line-height: 1.45;
}
.av-op-hint-warn { color: #b45309; }
.av-op-card-grid {
  list-style: none;
  margin: 0 0 0.95rem;
  padding: 0;
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
  gap: 0.75rem;
}
.av-op-card {
  border: 1px solid #e2e8f0;
  border-radius: 14px;
  padding: 0.9rem;
  background: linear-gradient(180deg, #fafafa 0%, #f8fafc 100%);
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  min-width: 0;
  box-shadow: 0 1px 2px rgba(15, 23, 42, 0.04);
}
.av-op-card-top {
  display: flex;
  gap: 0.75rem;
  align-items: flex-start;
  min-width: 0;
}
.av-op-avatar {
  width: 72px;
  height: 72px;
  border-radius: 50%;
  object-fit: cover;
  flex-shrink: 0;
  background: #e2e8f0;
  border: 1px solid #e2e8f0;
}
.av-op-avatar-org { border-radius: 14px; }
.av-op-avatar-lg { width: 88px; height: 88px; }
.av-op-avatar-empty { background: linear-gradient(145deg, #ede9fe, #e2e8f0); }
.av-op-card-meta { min-width: 0; flex: 1; }
.av-op-card-name {
  margin: 0;
  font-weight: 850;
  color: #0f172a;
  font-size: 1rem;
  line-height: 1.35;
  overflow-wrap: anywhere;
  word-break: break-word;
  white-space: normal;
}
.av-op-badge-row {
  display: flex;
  flex-wrap: wrap;
  gap: 0.35rem;
  margin-top: 0.45rem;
}
.av-op-badge {
  display: inline-flex;
  align-items: center;
  padding: 0.22rem 0.55rem;
  border-radius: 999px;
  font-size: 0.72rem;
  font-weight: 800;
  line-height: 1.2;
}
.av-op-badge-neutral { background: #f1f5f9; color: #475569; }
.av-op-badge-public {
  background: color-mix(in srgb, ${AVOTE_ACCENT} 14%, #fff);
  color: ${AVOTE_ACCENT};
}
.av-op-badge-private { background: #fff7ed; color: #c2410c; }
.av-op-card-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem;
}
.av-op-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.35rem;
  min-height: 40px;
  padding: 0.48rem 0.9rem;
  border-radius: 10px;
  font-weight: 800;
  font-size: 0.86rem;
  cursor: pointer;
  text-decoration: none;
  border: 1px solid transparent;
  box-sizing: border-box;
}
.av-op-btn-sm { min-height: 36px; padding: 0.35rem 0.7rem; font-size: 0.8rem; }
.av-op-btn-primary {
  border-color: ${AVOTE_ACCENT};
  background: ${AVOTE_GRADIENT};
  color: #fff;
}
.av-op-btn-ghost {
  border-color: #cbd5e1;
  background: #fff;
  color: #334155;
}
.av-op-btn-danger {
  border-color: #fecaca;
  background: #fff;
  color: #b91c1c;
}
.av-op-form {
  border: 1px solid #e2e8f0;
  border-radius: 14px;
  padding: 1rem 1.05rem 1.15rem;
  background: #fff;
  display: flex;
  flex-direction: column;
  gap: 0.85rem;
}
.av-op-form-title { margin: 0; font-size: 1.02rem; font-weight: 850; }
.av-op-section {
  border: 1px solid #eef2f7;
  border-radius: 12px;
  padding: 0.85rem 0.9rem;
  background: #fafbfc;
}
.av-op-section-title {
  margin: 0 0 0.65rem;
  font-size: 0.92rem;
  font-weight: 850;
  color: #1e293b;
}
.av-op-field { display: block; margin-bottom: 0.65rem; }
.av-op-field:last-child { margin-bottom: 0; }
.av-op-field-label {
  display: block;
  margin-bottom: 0.35rem;
  font-size: 0.84rem;
  font-weight: 750;
  color: #334155;
}
.av-op-grid-2 {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0.65rem;
}
.av-op-type-row, .av-op-form-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.75rem;
  margin-bottom: 0.35rem;
}
.av-op-radio {
  font-size: 0.88rem;
  font-weight: 700;
  color: #334155;
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  cursor: pointer;
}
.av-op-logo-row {
  display: flex;
  flex-wrap: wrap;
  gap: 0.85rem;
  align-items: center;
}
.av-op-logo-controls {
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
  min-width: 0;
  flex: 1;
}
.av-op-file { font-size: 0.84rem; max-width: 100%; }
.av-op-collapse {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  border: none;
  background: transparent;
  padding: 0;
  cursor: pointer;
  text-align: left;
  margin-bottom: 0.45rem;
}
.av-op-collapse-chevron { color: ${AVOTE_ACCENT}; font-weight: 900; }
.av-op-social-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0.55rem 0.75rem;
}
.av-op-social-label {
  display: inline-flex !important;
  align-items: center;
  gap: 0.4rem;
}
.av-op-url-row {
  display: flex;
  flex-wrap: wrap;
  gap: 0.45rem;
  align-items: stretch;
}
.av-op-visibility {
  display: grid;
  gap: 0.55rem;
}
.av-op-visibility-option {
  display: flex;
  gap: 0.55rem;
  align-items: flex-start;
  padding: 0.7rem 0.75rem;
  border-radius: 12px;
  border: 1px solid #e2e8f0;
  background: #fff;
  cursor: pointer;
}
.av-op-visibility-option-active {
  border-color: color-mix(in srgb, ${AVOTE_ACCENT} 45%, #e2e8f0);
  background: color-mix(in srgb, ${AVOTE_ACCENT} 6%, #fff);
  box-shadow: 0 0 0 1px color-mix(in srgb, ${AVOTE_ACCENT} 20%, transparent);
}
.av-op-visibility-option strong {
  display: block;
  font-size: 0.9rem;
  color: #0f172a;
}
.av-op-visibility-option .av-op-hint { margin-top: 0.2rem; }
.av-op-visibility-option input { margin-top: 0.2rem; accent-color: ${AVOTE_ACCENT}; }
@media (max-width: 640px) {
  .av-op-grid-2, .av-op-social-grid { grid-template-columns: 1fr; }
  .av-op-avatar { width: 64px; height: 64px; }
  .av-op-card-grid { grid-template-columns: 1fr; }
}
`;
