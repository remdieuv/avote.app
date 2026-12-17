"use client";

import { useCallback, useEffect, useState } from "react";
import {
  fetchExchangesOrgaSettings,
  patchExchangesOrgaSettings,
} from "@/lib/exchangesOrgaApi";
import { landingAdminHref } from "@/lib/landingAdminSections";

const MODE_OPTIONS = [
  {
    value: "OFF",
    label: "Désactivé",
    hint: "Invisible publiquement. L’historique n’est pas purgé.",
  },
  {
    value: "OPEN",
    label: "Ouvert",
    hint: "Lecture et publication autorisées (sous réserve des autres règles).",
  },
  {
    value: "CLOSED",
    label: "Fermé",
    hint: "Lecture possible, nouvelles contributions refusées.",
  },
];

const card = {
  background: "#fff",
  border: "1px solid #e8e4f2",
  borderRadius: 14,
  padding: "1rem 1.1rem",
  marginBottom: "0.85rem",
};

const labelStyle = {
  display: "block",
  fontSize: "0.78rem",
  fontWeight: 700,
  color: "#334155",
  marginBottom: "0.35rem",
};

const hintStyle = {
  margin: "0.35rem 0 0",
  fontSize: "0.75rem",
  color: "#64748b",
  lineHeight: 1.45,
};

/**
 * Config mini-site « Échanges » (EE.4). Monté seulement si available.
 * @param {{
 *   eventId: string;
 *   initialSettings?: {
 *     exchangesGeneralMode?: string;
 *     exchangesJournalMode?: string;
 *     exchangesRequirePremoderation?: boolean;
 *     miniSiteShowLatestExchanges?: boolean;
 *   } | null;
 * }} props
 */
export function ExchangesConfigSection({ eventId, initialSettings = null }) {
  const [generalMode, setGeneralMode] = useState(
    String(initialSettings?.exchangesGeneralMode || "OFF"),
  );
  const [journalMode, setJournalMode] = useState(
    String(initialSettings?.exchangesJournalMode || "OFF"),
  );
  const [premod, setPremod] = useState(
    Boolean(initialSettings?.exchangesRequirePremoderation),
  );
  const [homeLatest, setHomeLatest] = useState(
    Boolean(initialSettings?.miniSiteShowLatestExchanges),
  );
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(/** @type {string | null} */ (null));
  const [error, setError] = useState(/** @type {string | null} */ (null));
  const [loaded, setLoaded] = useState(Boolean(initialSettings));
  const [adminRestriction, setAdminRestriction] = useState(
    /** @type {{ active?: boolean; scope?: string | null; reason?: string | null } | null} */ (
      initialSettings?.adminRestriction || null
    ),
  );

  const applySettings = useCallback((settings) => {
    if (!settings || typeof settings !== "object") return;
    setGeneralMode(String(settings.exchangesGeneralMode || "OFF"));
    setJournalMode(String(settings.exchangesJournalMode || "OFF"));
    setPremod(Boolean(settings.exchangesRequirePremoderation));
    setHomeLatest(Boolean(settings.miniSiteShowLatestExchanges));
    setAdminRestriction(settings.adminRestriction || null);
  }, []);

  useEffect(() => {
    if (initialSettings) {
      applySettings(initialSettings);
      setLoaded(true);
      return;
    }
    let cancelled = false;
    (async () => {
      const { res, body } = await fetchExchangesOrgaSettings(eventId);
      if (cancelled) return;
      if (!res.ok || body?.available !== true) {
        setError(
          typeof body?.error === "string"
            ? body.error
            : "Configuration des échanges indisponible.",
        );
        setLoaded(true);
        return;
      }
      applySettings(body.settings);
      setLoaded(true);
    })();
    return () => {
      cancelled = true;
    };
  }, [eventId, initialSettings, applySettings]);

  async function save(patch) {
    setBusy(true);
    setError(null);
    setMessage(null);
    const { res, body } = await patchExchangesOrgaSettings(eventId, patch);
    setBusy(false);
    if (!res.ok || body?.available === false) {
      setError(
        typeof body?.error === "string"
          ? body.error
          : "Enregistrement impossible.",
      );
      return;
    }
    if (body?.settings) applySettings(body.settings);
    setMessage("Paramètres enregistrés.");
  }

  if (!loaded) {
    return (
      <p style={{ ...hintStyle, margin: 0 }} data-testid="exchanges-config-loading">
        Chargement des paramètres…
      </p>
    );
  }

  const commentsHref = `/admin/event/${encodeURIComponent(eventId)}/comments`;
  const journalHref = landingAdminHref(eventId, "journal", "articles");

  return (
    <div data-testid="exchanges-config-section">
      {adminRestriction?.active ? (
        <section
          data-testid="exchanges-admin-restriction-banner"
          style={{
            ...card,
            borderColor: "#fecaca",
            background: "#fef2f2",
          }}
        >
          <p style={{ margin: 0, fontSize: "0.88rem", color: "#7f1d1d", fontWeight: 700 }}>
            Restriction administrative AVOTE active
            {adminRestriction.scope ? ` (${adminRestriction.scope})` : ""}
          </p>
          <p style={{ ...hintStyle, margin: "0.35rem 0 0", color: "#991b1b" }}>
            Vos préférences ci-dessous sont conservées, mais une surcharge plateforme
            empêche de rouvrir les échanges concernés. Seule l’administration AVOTE peut
            lever cette restriction.
            {adminRestriction.reason ? ` Motif : ${adminRestriction.reason}` : ""}
          </p>
        </section>
      ) : null}
      <section style={card}>
        <h2
          style={{
            margin: "0 0 0.45rem",
            fontSize: "0.72rem",
            fontWeight: 800,
            letterSpacing: "0.08em",
            textTransform: "uppercase",
            color: "#64748b",
          }}
        >
          Discussion générale
        </h2>
        <p style={{ ...hintStyle, margin: "0 0 0.75rem" }}>
          Contrôle l’onglet Échanges du mini-site. Désactiver ne supprime pas les
          commentaires existants.
        </p>
        <label style={labelStyle} htmlFor="exchanges-general-mode">
          Mode
        </label>
        <select
          id="exchanges-general-mode"
          data-testid="exchanges-general-mode"
          disabled={busy}
          value={generalMode}
          onChange={(e) => {
            const next = e.target.value;
            setGeneralMode(next);
            void save({ exchangesGeneralMode: next });
          }}
          style={{
            width: "100%",
            maxWidth: 320,
            padding: "0.45rem 0.55rem",
            borderRadius: 8,
            border: "1px solid #ddd6fe",
            background: "#fff",
          }}
        >
          {MODE_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
        <p style={hintStyle}>
          {MODE_OPTIONS.find((o) => o.value === generalMode)?.hint}
        </p>
      </section>

      <section style={card}>
        <h2
          style={{
            margin: "0 0 0.45rem",
            fontSize: "0.72rem",
            fontWeight: 800,
            letterSpacing: "0.08em",
            textTransform: "uppercase",
            color: "#64748b",
          }}
        >
          Commentaires du Journal
        </h2>
        <p style={{ ...hintStyle, margin: "0 0 0.75rem" }}>
          Articles et Moments uniquement (pas les actualités). Indépendant de la
          discussion générale.
        </p>
        <label style={labelStyle} htmlFor="exchanges-journal-mode">
          Mode
        </label>
        <select
          id="exchanges-journal-mode"
          data-testid="exchanges-journal-mode"
          disabled={busy}
          value={journalMode}
          onChange={(e) => {
            const next = e.target.value;
            setJournalMode(next);
            void save({ exchangesJournalMode: next });
          }}
          style={{
            width: "100%",
            maxWidth: 320,
            padding: "0.45rem 0.55rem",
            borderRadius: 8,
            border: "1px solid #ddd6fe",
            background: "#fff",
          }}
        >
          {MODE_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
        <p style={hintStyle}>
          {MODE_OPTIONS.find((o) => o.value === journalMode)?.hint} Fermeture
          individuelle article/Moment depuis le{" "}
          <a href={journalHref}>Journal</a> ou l’espace{" "}
          <a href={commentsHref}>Commentaires</a>.
        </p>
      </section>

      <section style={card}>
        <h2
          style={{
            margin: "0 0 0.45rem",
            fontSize: "0.72rem",
            fontWeight: 800,
            letterSpacing: "0.08em",
            textTransform: "uppercase",
            color: "#64748b",
          }}
        >
          Prémodération
        </h2>
        <label
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "0.5rem",
            fontSize: "0.85rem",
            color: "#334155",
            cursor: busy ? "wait" : "pointer",
          }}
        >
          <input
            type="checkbox"
            data-testid="exchanges-premod"
            disabled={busy}
            checked={premod}
            onChange={(e) => {
              const next = e.target.checked;
              setPremod(next);
              void save({ exchangesRequirePremoderation: next });
            }}
          />
          Valider les contributions avant publication
        </label>
        <p style={hintStyle}>
          Ne republie pas automatiquement les commentaires en attente. Une
          modification d’un message publié peut le renvoyer en attente.
        </p>
      </section>

      <section style={card}>
        <h2
          style={{
            margin: "0 0 0.45rem",
            fontSize: "0.72rem",
            fontWeight: 800,
            letterSpacing: "0.08em",
            textTransform: "uppercase",
            color: "#64748b",
          }}
        >
          Accueil — derniers échanges
        </h2>
        <label
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "0.5rem",
            fontSize: "0.85rem",
            color: "#334155",
            cursor: busy ? "wait" : "pointer",
          }}
        >
          <input
            type="checkbox"
            data-testid="exchanges-home-latest"
            disabled={busy}
            checked={homeLatest}
            onChange={(e) => {
              const next = e.target.checked;
              setHomeLatest(next);
              void save({ miniSiteShowLatestExchanges: next });
            }}
          />
          Afficher jusqu’à 3 commentaires récents sur l’accueil
        </label>
        <p style={hintStyle}>
          Visible seulement si la discussion générale est ouverte ou fermée (pas
          désactivée). Les épingles ne sont pas prioritaires dans ce teaser.
        </p>
      </section>

      <p style={{ ...hintStyle, margin: "0 0 0.5rem" }}>
        Modération centralisée :{" "}
        <a href={commentsHref} data-testid="exchanges-config-comments-link">
          Espace Commentaires
        </a>
        .
      </p>

      {message ? (
        <p
          role="status"
          style={{ margin: 0, fontSize: "0.8rem", color: "#15803d", fontWeight: 600 }}
        >
          {message}
        </p>
      ) : null}
      {error ? (
        <p
          role="alert"
          style={{ margin: 0, fontSize: "0.8rem", color: "#b91c1c", fontWeight: 600 }}
        >
          {error}
        </p>
      ) : null}
    </div>
  );
}
