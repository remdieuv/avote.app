"use client";

/**
 * Lot 3 bis — sélecteurs profil organisateur + modèle (création d’événement).
 * Règles métier inchangées : défaut auto du profil, modèles compatibles.
 */

const labelStyle = {
  display: "block",
  fontSize: "0.78rem",
  fontWeight: 700,
  color: "#334155",
  marginBottom: "0.28rem",
};

const inputStyle = {
  width: "100%",
  minHeight: "38px",
  padding: "0.45rem 0.6rem",
  fontSize: "0.86rem",
  borderRadius: "9px",
  border: "1px solid #cbd5e1",
  boxSizing: "border-box",
  background: "#fff",
  outline: "none",
};

/**
 * @param {{
 *   organizerProfileId?: string;
 *   onOrganizerProfileChange?: (profileId: string) => void;
 *   profiles?: Array<{ id: string; displayName?: string; type?: string; isPublic?: boolean }>;
 *   templates?: Array<{
 *     id: string;
 *     name?: string;
 *     organizerProfileId?: string | null;
 *     isDefault?: boolean;
 *   }>;
 *   eventTemplateId?: string;
 *   onEventTemplateChange?: (templateId: string) => void;
 *   disabled?: boolean;
 *   idPrefix?: string;
 * }} props
 */
export function EventOrganizerTemplateFields({
  organizerProfileId = "",
  onOrganizerProfileChange,
  profiles = [],
  templates = [],
  eventTemplateId = "",
  onEventTemplateChange,
  disabled = false,
  idPrefix = "create-org-tpl",
}) {
  const orgId = organizerProfileId || "";

  const compatibleTemplates = templates.filter((t) => {
    const tid = t.organizerProfileId || "";
    if (!orgId) return !tid;
    return !tid || tid === orgId;
  });

  function handleProfileChange(nextOrg) {
    onOrganizerProfileChange?.(nextOrg);
    if (typeof onEventTemplateChange === "function") {
      const def = templates.find(
        (t) =>
          Boolean(t.isDefault) && (t.organizerProfileId || "") === nextOrg,
      );
      onEventTemplateChange(def?.id || "");
    }
  }

  return (
    <div
      style={{ display: "grid", gap: "0.75rem" }}
      data-testid="event-organizer-template-fields"
    >
      <p
        style={{
          margin: 0,
          fontSize: "0.8rem",
          color: "#475569",
          lineHeight: 1.45,
        }}
      >
        Choisissez un profil et, si besoin, un modèle. La configuration{" "}
        <strong style={{ fontWeight: 750, color: "#334155" }}>
          salle et mini-site
        </strong>{" "}
        du modèle sera réutilisée à la création ; vous pourrez tout
        personnaliser ensuite.
      </p>

      <div>
        <label style={labelStyle} htmlFor={`${idPrefix}-organizer`}>
          Profil organisateur
        </label>
        <select
          id={`${idPrefix}-organizer`}
          value={orgId}
          disabled={disabled}
          onChange={(e) => handleProfileChange(e.target.value)}
          style={inputStyle}
          data-testid="create-organizer-profile-select"
        >
          <option value="">— Aucun (OK pour live privé) —</option>
          {profiles.map((p) => (
            <option key={p.id} value={p.id}>
              {p.displayName || p.id}
              {p.type === "organization" ? " (orga)" : " (perso)"}
              {p.isPublic ? "" : " · non public"}
            </option>
          ))}
        </select>
        <p
          style={{
            margin: "0.32rem 0 0",
            fontSize: "0.72rem",
            color: "#64748b",
            lineHeight: 1.4,
          }}
        >
          Facultatif. Affiché sur la page de l’événement et dans « Les
          événements » si le profil est public. Le préremplissage mini-site
          (nom, logo, présentation, site, coordonnées, réseaux) n’a lieu qu’à
          la création.
        </p>
      </div>

      <div>
        <label style={labelStyle} htmlFor={`${idPrefix}-template`}>
          Modèle d’événement
        </label>
        <select
          id={`${idPrefix}-template`}
          value={eventTemplateId}
          disabled={disabled}
          onChange={(e) => onEventTemplateChange?.(e.target.value)}
          style={inputStyle}
          data-testid="create-event-template-select"
        >
          <option value="">— Aucun (création standard) —</option>
          {compatibleTemplates.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name || t.id}
              {t.isDefault ? " · défaut" : ""}
            </option>
          ))}
        </select>
        <p
          style={{
            margin: "0.32rem 0 0",
            fontSize: "0.72rem",
            color: "#64748b",
            lineHeight: 1.4,
          }}
        >
          Instantané salle / mini-site à la création. Le modèle par défaut du
          profil est sélectionné automatiquement.
        </p>
      </div>
    </div>
  );
}
