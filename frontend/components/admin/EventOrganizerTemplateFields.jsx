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
 *   onCreateProfileClick?: (event: import("react").MouseEvent<HTMLAnchorElement>) => void;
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
  onCreateProfileClick,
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
        Le profil organisateur identifie publiquement qui organise l’événement
        et permet de réutiliser nom, logo, présentation et coordonnées. Il
        n’est pas obligatoire pour un événement privé.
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
          <option value="">— Aucun profil —</option>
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
          Facultatif pour un événement privé. Pour apparaître dans « Les
          événements », le profil doit être public, avec une date de début et
          un thème principal. Le préremplissage du mini-site n’a lieu qu’à la
          création.
        </p>
        {profiles.length === 0 ? (
          <div
            style={{
              marginTop: "0.55rem",
              padding: "0.7rem 0.75rem",
              borderRadius: "10px",
              border: "1px solid #ddd6fe",
              background: "#f5f3ff",
            }}
          >
            <p style={{ margin: "0 0 0.5rem", fontSize: "0.8rem", color: "#334155", lineHeight: 1.45 }}>
              Vous n’avez pas encore de profil organisateur. Créez-en un pour
              identifier votre organisation et réutiliser ces informations sur
              vos prochains événements. Les informations déjà saisies ici sont
              conservées.
            </p>
            <a
              href="/admin/account/profiles"
              onClick={onCreateProfileClick}
              style={{
                display: "inline-flex",
                alignItems: "center",
                padding: "0.45rem 0.75rem",
                borderRadius: "10px",
                background: "linear-gradient(180deg, #8b5cf6, #7c3aed)",
                color: "#fff",
                fontWeight: 800,
                fontSize: "0.8rem",
                textDecoration: "none",
              }}
            >
              Créer un profil organisateur
            </a>
          </div>
        ) : null}
      </div>

      {compatibleTemplates.length > 0 ? (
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
          Un modèle réutilise une configuration déjà préparée : salle,
          mini-site et réglages associés. Le modèle par défaut du profil est
          sélectionné automatiquement. Vous pourrez tout personnaliser ensuite.
        </p>
      </div>
      ) : (
        <p style={{ margin: 0, fontSize: "0.78rem", color: "#64748b", lineHeight: 1.45 }}>
          Aucun modèle n’est encore disponible. Vous pourrez en enregistrer un
          après avoir configuré un événement, puis le réutiliser plus tard.
        </p>
      )}
    </div>
  );
}
