"use client";

import Link from "next/link";
import {
  LANDING_ADMIN_PURPLE,
  LANDING_ADMIN_PURPLE_BORDER,
  LANDING_ADMIN_PURPLE_SOFT,
  landingAdminCardStyle,
} from "@/lib/landingAdminTheme";

/**
 * Rubrique Participer — synthèse dynamique (lecture seule), raccourcis Régie / Partage.
 * @param {{
 *   eventId: string;
 *   slug?: string | null;
 *   consultationMode?: string | null;
 *   selfServiceOpen?: boolean;
 *   liveState?: string | null;
 *   voteState?: string | null;
 *   participantsUsed?: number | null;
 *   participantsLimit?: number | null;
 *   landingEnabled?: boolean;
 *   onOpenPartage?: () => void;
 *   btnPrimaryStyle?: Record<string, string | number>;
 *   btnSecondaryStyle?: Record<string, string | number>;
 *   hintStyle?: Record<string, string | number>;
 * }} props
 */
export function LandingParticiperPanel({
  eventId,
  slug = null,
  consultationMode = "live",
  selfServiceOpen = false,
  liveState = null,
  voteState = null,
  participantsUsed = null,
  participantsLimit = null,
  landingEnabled = false,
  onOpenPartage,
  btnPrimaryStyle,
  btnSecondaryStyle,
  hintStyle,
}) {
  const mode =
    String(consultationMode || "").toLowerCase() === "self_service"
      ? "self_service"
      : "live";
  const live = String(liveState || "").toLowerCase();
  const vote = String(voteState || "").toLowerCase();

  const modeLabel =
    mode === "self_service" ? "Libre-service" : "Live (régie)";
  const modeDetail =
    mode === "self_service"
      ? selfServiceOpen
        ? "Le catalogue libre-service est ouvert : les participants choisissent les questions depuis /join."
        : "Le catalogue libre-service est en pause : les participants voient l’attente, pas le catalogue actif."
      : "La participation suit le pilotage de la régie (question active, vote, résultats).";

  let stateLabel = "En préparation";
  let stateDetail =
    "Aucune diffusion live en cours. Ouvrez la régie pour démarrer ou activer le libre-service.";
  if (live === "finished" || live === "closed") {
    stateLabel = "Événement terminé";
    stateDetail =
      "La participation live est close. Les souvenirs du mini-site restent gérés dans les autres rubriques.";
  } else if (mode === "self_service") {
    stateLabel = selfServiceOpen ? "Libre-service ouvert" : "Libre-service en pause";
    stateDetail = modeDetail;
  } else if (vote === "open") {
    stateLabel = "Vote ouvert";
    stateDetail =
      "Une question est ouverte au vote. Les participants rejoignent via /join.";
  } else if (live === "results" || live === "voting" || live === "waiting") {
    stateLabel =
      live === "results"
        ? "Affichage des résultats"
        : live === "voting"
          ? "Session en cours"
          : "Salle en attente";
    stateDetail =
      "L’expérience participant est pilotée depuis la régie — aucun réglage de vote ici.";
  }

  const capacity =
    typeof participantsLimit === "number" && participantsLimit > 0
      ? `${typeof participantsUsed === "number" ? participantsUsed : "—"} / ${participantsLimit} participants`
      : null;

  const primary = btnPrimaryStyle || {
    padding: "0.5rem 0.95rem",
    borderRadius: 10,
    border: "none",
    background: LANDING_ADMIN_PURPLE,
    color: "#fff",
    fontWeight: 700,
    fontSize: "0.88rem",
    fontFamily: "inherit",
    textDecoration: "none",
    display: "inline-flex",
    alignItems: "center",
  };
  const secondary = btnSecondaryStyle || {
    padding: "0.45rem 0.8rem",
    borderRadius: 10,
    border: `1px solid ${LANDING_ADMIN_PURPLE_BORDER}`,
    background: "#fff",
    color: "#334155",
    fontWeight: 650,
    fontSize: "0.84rem",
    fontFamily: "inherit",
    cursor: "pointer",
  };
  const hint = hintStyle || {
    margin: 0,
    fontSize: "0.84rem",
    color: "#64748b",
    lineHeight: 1.5,
  };

  const facts = [
    {
      label: "Mode de consultation",
      value: modeLabel,
      detail: modeDetail,
    },
    {
      label: "État actuel",
      value: stateLabel,
      detail: stateDetail,
    },
    landingEnabled
      ? {
          label: "Mini-site",
          value: "Activé",
          detail:
            "L’onglet Participer du mini-site oriente vers /join selon le mode ci-dessus.",
        }
      : {
          label: "Mini-site",
          value: "Désactivé",
          detail:
            "Activez le mini-site dans Configuration générale pour exposer l’onglet Participer.",
        },
    capacity
      ? {
          label: "Capacité",
          value: capacity,
          detail: "Compteur participants — réglages et packs restent dans la régie.",
        }
      : null,
  ].filter(Boolean);

  return (
    <section
      style={landingAdminCardStyle}
      data-testid="landing-admin-participer"
    >
      <h2
        style={{
          margin: "0 0 0.55rem",
          fontSize: "0.72rem",
          fontWeight: 800,
          letterSpacing: "0.08em",
          textTransform: "uppercase",
          color: "#64748b",
        }}
      >
        Fonctionnement
      </h2>
      <p style={{ ...hint, margin: "0 0 0.85rem" }}>
        Synthèse en lecture seule selon la configuration réelle de l’événement.
        Aucun paramètre de vote n’est modifié ici — la régie reste la source de
        vérité.
      </p>

      <div
        style={{
          display: "grid",
          gap: "0.65rem",
          marginBottom: "1rem",
        }}
        data-testid="landing-admin-participer-summary"
      >
        {facts.map((f) => (
          <div
            key={f.label}
            style={{
              padding: "0.75rem 0.85rem",
              borderRadius: 12,
              border: `1px solid ${LANDING_ADMIN_PURPLE_BORDER}`,
              background: LANDING_ADMIN_PURPLE_SOFT,
            }}
          >
            <p
              style={{
                margin: 0,
                fontSize: "0.68rem",
                fontWeight: 800,
                letterSpacing: "0.06em",
                textTransform: "uppercase",
                color: "#7c3aed",
              }}
            >
              {f.label}
            </p>
            <p
              style={{
                margin: "0.25rem 0 0",
                fontSize: "0.95rem",
                fontWeight: 750,
                color: "#0f172a",
              }}
            >
              {f.value}
            </p>
            <p style={{ ...hint, margin: "0.3rem 0 0", color: "#475569" }}>
              {f.detail}
            </p>
          </div>
        ))}
      </div>

      <ul
        style={{
          margin: "0 0 1rem",
          paddingLeft: "1.15rem",
          color: "#334155",
          fontSize: "0.88rem",
          lineHeight: 1.55,
        }}
      >
        <li>États live, libre-service et capacité : régie.</li>
        <li>Liens et QR de participation : rubrique Partage.</li>
        <li>Aucune modification des règles de vote depuis cet écran.</li>
      </ul>

      <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem" }}>
        <Link
          href={
            eventId
              ? `/admin/event/${encodeURIComponent(eventId)}`
              : "/admin/events"
          }
          style={primary}
          data-testid="landing-admin-participer-regie"
        >
          Ouvrir la régie
        </Link>
        {typeof slug === "string" && slug.trim() ? (
          <Link
            href={`/e/${encodeURIComponent(slug.trim())}/participer`}
            target="_blank"
            rel="noopener noreferrer"
            style={secondary}
            data-testid="landing-admin-participer-voir-page"
          >
            Voir la page Participer
          </Link>
        ) : null}
        <button
          type="button"
          style={secondary}
          onClick={() => onOpenPartage?.()}
          data-testid="landing-admin-participer-partage"
        >
          Partage et QR codes
        </button>
      </div>
    </section>
  );
}
