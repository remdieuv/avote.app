"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AccountAvatar } from "@/components/account/AccountAvatar";
import { AccountPublicIdentitySection } from "@/components/account/AccountPublicIdentitySection";
import {
  ACCOUNT_CARD,
  ACCOUNT_CARD_TITLE,
} from "@/components/account/AccountShell";
import { ADMIN_CONTENT_MAX_FORM_NARROW } from "@/lib/adminLayout";
import { adminFetch, apiBaseBrowser } from "@/lib/config";
import {
  ensureResidenceCountryOption,
  listResidenceCountriesFr,
} from "@/lib/residenceCountries";

const LABEL = {
  display: "grid",
  gap: "0.3rem",
  color: "#334155",
  fontSize: "0.84rem",
  fontWeight: 740,
};

const INPUT = {
  width: "100%",
  boxSizing: "border-box",
  minHeight: "42px",
  padding: "0.58rem 0.68rem",
  borderRadius: "10px",
  border: "1px solid #cbd5e1",
  background: "#ffffff",
  color: "#0f172a",
  fontSize: "0.88rem",
  outline: "none",
};

/**
 * @param {string | null | undefined} provider
 */
function providerLabel(provider) {
  const p = String(provider || "").toUpperCase();
  if (p === "GOOGLE") return "Google";
  if (p === "CREDENTIALS") return "E-mail / mot de passe";
  return p || null;
}

export function AccountPersonalInfoPanel() {
  const fileRef = useRef(/** @type {HTMLInputElement | null} */ (null));
  const [user, setUser] = useState(/** @type {Record<string, any> | null} */ (null));
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [phone, setPhone] = useState("");
  const [countryCode, setCountryCode] = useState("");
  // Liste statique déterministe (pas d’Intl runtime → pas de divergence SSR/client).
  const [countryOptions, setCountryOptions] = useState(() => [
    ...listResidenceCountriesFr(),
  ]);
  const [busy, setBusy] = useState(false);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [loadError, setLoadError] = useState(false);

  const applyUser = useCallback((u) => {
    setUser(u);
    setFirstName(typeof u?.firstName === "string" ? u.firstName : "");
    setLastName(typeof u?.lastName === "string" ? u.lastName : "");
    setPhone(typeof u?.phone === "string" ? u.phone : "");
    const raw =
      typeof u?.countryCode === "string" ? u.countryCode.trim().toUpperCase() : "";
    const nextCode = /^[A-Z]{2}$/.test(raw) ? raw : "";
    setCountryCode(nextCode);
    setCountryOptions((prev) => ensureResidenceCountryOption(prev, nextCode));
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await adminFetch(`${apiBaseBrowser()}/auth/me`, {
          cache: "no-store",
        });
        const body = await res.json().catch(() => ({}));
        if (!res.ok || cancelled) {
          if (!cancelled) setLoadError(true);
          return;
        }
        applyUser(body?.user || null);
        setLoadError(false);
      } catch {
        if (!cancelled) setLoadError(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [applyUser]);

  async function saveProfile(e) {
    e.preventDefault();
    setError("");
    setSuccess("");
    setBusy(true);
    try {
      const res = await adminFetch(`${apiBaseBrowser()}/me/profile`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          firstName: firstName.trim() === "" ? null : firstName,
          lastName: lastName.trim() === "" ? null : lastName,
          phone: phone.trim() === "" ? null : phone,
          countryCode: countryCode.trim() === "" ? null : countryCode,
        }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(
          typeof body?.error === "string" ? body.error : "Enregistrement impossible.",
        );
      }
      applyUser(body.user);
      setSuccess("Informations enregistrées.");
    } catch (err) {
      setError(err?.message || "Enregistrement impossible.");
    } finally {
      setBusy(false);
    }
  }

  async function onPhotoSelected(e) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setError("");
    setSuccess("");
    setPhotoBusy(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await adminFetch(`${apiBaseBrowser()}/me/profile/photo`, {
        method: "POST",
        body: fd,
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(
          typeof body?.error === "string" ? body.error : "Upload impossible.",
        );
      }
      applyUser(body.user);
      setSuccess("Photo mise à jour.");
    } catch (err) {
      setError(err?.message || "Upload impossible.");
    } finally {
      setPhotoBusy(false);
    }
  }

  async function removePhoto() {
    setError("");
    setSuccess("");
    setPhotoBusy(true);
    try {
      const res = await adminFetch(`${apiBaseBrowser()}/me/profile/photo`, {
        method: "DELETE",
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(
          typeof body?.error === "string" ? body.error : "Suppression impossible.",
        );
      }
      applyUser(body.user);
      setSuccess("Photo supprimée.");
    } catch (err) {
      setError(err?.message || "Suppression impossible.");
    } finally {
      setPhotoBusy(false);
    }
  }

  if (loadError) {
    return (
      <>
        <article style={ACCOUNT_CARD}>
          <h2 style={ACCOUNT_CARD_TITLE}>Mes informations</h2>
          <p style={{ margin: 0, color: "#64748b", fontWeight: 600 }}>
            Impossible de charger vos informations pour le moment.
          </p>
        </article>
        <AccountPublicIdentitySection />
      </>
    );
  }

  if (!user) {
    return (
      <>
        <article style={ACCOUNT_CARD}>
          <h2 style={ACCOUNT_CARD_TITLE}>Mes informations</h2>
          <p style={{ margin: 0, color: "#64748b", fontWeight: 600 }}>Chargement…</p>
        </article>
        <AccountPublicIdentitySection />
      </>
    );
  }

  const mode = providerLabel(user.provider);
  const createdAt =
    typeof user.createdAt === "string" && user.createdAt
      ? new Date(user.createdAt).toLocaleString("fr-FR")
      : null;
  const lastLoginAt =
    typeof user.lastLoginAt === "string" && user.lastLoginAt
      ? new Date(user.lastLoginAt).toLocaleString("fr-FR")
      : null;

  return (
    <>
    <article style={ACCOUNT_CARD}>
      <h2 style={ACCOUNT_CARD_TITLE}>Mes informations</h2>
      <p
        style={{
          margin: "0 0 0.85rem",
          padding: "0.45rem 0.65rem",
          borderRadius: 10,
          border: "1px solid #e9d5ff",
          background: "#faf5ff",
          color: "#6b21a8",
          fontSize: "0.8rem",
          fontWeight: 700,
        }}
      >
        Privé — ces informations ne sont pas publiées sur vos profils
        organisateurs ni sur les mini-sites.
      </p>

      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          gap: "0.85rem",
          alignItems: "center",
          marginBottom: "1rem",
        }}
      >
        <AccountAvatar user={user} size={72} />
        <div style={{ display: "flex", flexWrap: "wrap", gap: "0.45rem" }}>
          <button
            type="button"
            disabled={photoBusy}
            onClick={() => fileRef.current?.click()}
            style={{
              minHeight: 36,
              padding: "0.4rem 0.75rem",
              borderRadius: 10,
              border: "1px solid #c4b5fd",
              background: "#f5f3ff",
              color: "#5b21b6",
              fontWeight: 750,
              fontSize: "0.82rem",
              cursor: photoBusy ? "not-allowed" : "pointer",
            }}
          >
            {user.hasPhoto || user.photoUrl ? "Remplacer la photo" : "Ajouter une photo"}
          </button>
          {user.hasPhoto || user.photoUrl ? (
            <button
              type="button"
              disabled={photoBusy}
              onClick={() => void removePhoto()}
              style={{
                minHeight: 36,
                padding: "0.4rem 0.75rem",
                borderRadius: 10,
                border: "1px solid #fecaca",
                background: "#fff",
                color: "#b91c1c",
                fontWeight: 750,
                fontSize: "0.82rem",
                cursor: photoBusy ? "not-allowed" : "pointer",
              }}
            >
              Supprimer
            </button>
          ) : null}
          <input
            ref={fileRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif"
            hidden
            onChange={(e) => void onPhotoSelected(e)}
          />
        </div>
      </div>

      <form
        onSubmit={saveProfile}
        style={{
          display: "grid",
          gap: "0.75rem",
          maxWidth: `${ADMIN_CONTENT_MAX_FORM_NARROW}px`,
        }}
      >
        <label style={LABEL}>
          Prénom
          <input
            value={firstName}
            onChange={(e) => setFirstName(e.target.value)}
            style={INPUT}
            maxLength={80}
            autoComplete="given-name"
          />
        </label>
        <label style={LABEL}>
          Nom
          <input
            value={lastName}
            onChange={(e) => setLastName(e.target.value)}
            style={INPUT}
            maxLength={80}
            autoComplete="family-name"
          />
        </label>
        <label style={LABEL}>
          Téléphone (facultatif)
          <input
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            style={INPUT}
            maxLength={40}
            autoComplete="tel"
          />
        </label>
        <label style={LABEL}>
          Pays de résidence (facultatif)
          <select
            value={countryCode}
            onChange={(e) => setCountryCode(e.target.value.toUpperCase())}
            style={INPUT}
            autoComplete="country"
            data-testid="account-residence-country"
          >
            <option value="">—</option>
            {countryOptions.map((opt) => (
              <option key={opt.code} value={opt.code}>
                {opt.label}
              </option>
            ))}
          </select>
        </label>

        <div
          style={{
            display: "grid",
            gap: "0.35rem",
            padding: "0.65rem 0.75rem",
            borderRadius: 12,
            border: "1px solid #e2e8f0",
            background: "#f8fafc",
            fontSize: "0.84rem",
            color: "#475569",
          }}
        >
          <p style={{ margin: 0 }}>
            <span style={{ fontWeight: 750, color: "#64748b" }}>E-mail : </span>
            {user.email || "—"}
            <span style={{ marginLeft: 6, fontSize: "0.75rem", fontWeight: 700 }}>
              (lecture seule)
            </span>
          </p>
          {createdAt ? (
            <p style={{ margin: 0 }}>
              <span style={{ fontWeight: 750, color: "#64748b" }}>
                Compte créé le :{" "}
              </span>
              {createdAt}
            </p>
          ) : null}
          {mode ? (
            <p style={{ margin: 0 }}>
              <span style={{ fontWeight: 750, color: "#64748b" }}>
                Mode de connexion :{" "}
              </span>
              {mode}
            </p>
          ) : null}
          {lastLoginAt ? (
            <p style={{ margin: 0 }}>
              <span style={{ fontWeight: 750, color: "#64748b" }}>
                Dernière connexion :{" "}
              </span>
              {lastLoginAt}
            </p>
          ) : null}
        </div>

        {error ? (
          <p style={{ margin: 0, color: "#b91c1c", fontWeight: 700, fontSize: "0.82rem" }}>
            {error}
          </p>
        ) : null}
        {success ? (
          <p style={{ margin: 0, color: "#166534", fontWeight: 700, fontSize: "0.82rem" }}>
            {success}
          </p>
        ) : null}

        <button
          type="submit"
          disabled={busy}
          style={{
            width: "fit-content",
            minHeight: 40,
            padding: "0.55rem 0.9rem",
            borderRadius: 10,
            border: "1px solid #7c3aed",
            background: busy
              ? "#e2e8f0"
              : "linear-gradient(180deg, #8b5cf6, #7c3aed)",
            color: busy ? "#64748b" : "#fff",
            fontWeight: 800,
            fontSize: "0.86rem",
            cursor: busy ? "not-allowed" : "pointer",
          }}
        >
          {busy ? "Enregistrement…" : "Enregistrer"}
        </button>
      </form>
    </article>
    <AccountPublicIdentitySection />
    </>
  );
}
