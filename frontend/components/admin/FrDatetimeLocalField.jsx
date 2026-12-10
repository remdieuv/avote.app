"use client";

import { useEffect, useState } from "react";
import { splitDatetimeLocalFr } from "@/lib/frDateTime";

const labelStyle = {
  display: "block",
  fontSize: "0.78rem",
  fontWeight: 700,
  color: "#334155",
  marginBottom: "0.28rem",
};

const DEFAULT_BORDER = "#cbd5e1";
const ERROR_BORDER = "#f87171";

const inputStyle = {
  width: "100%",
  minHeight: "38px",
  padding: "0.45rem 0.6rem",
  fontSize: "0.86rem",
  borderRadius: "9px",
  border: `1px solid ${DEFAULT_BORDER}`,
  boxSizing: "border-box",
  background: "#fff",
  outline: "none",
};

/**
 * Découpe `YYYY-MM-DDTHH:mm` → parties natives date / time.
 * Accepte aussi `HH:mm:ss` (certains navigateurs) en tronquant les secondes.
 * @param {unknown} local
 * @returns {{ dateIso: string; timeIso: string }}
 */
function splitNativeParts(local) {
  const s = String(local ?? "").trim();
  const m = /^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})(?::\d{2})?/.exec(s);
  if (!m) return { dateIso: "", timeIso: "" };
  return { dateIso: m[1], timeIso: m[2] };
}

/**
 * Saisie date/heure via calendrier + sélecteur 24 h (FR, fuseau local navigateur).
 * Valeur émise inchangée : `datetime-local` `YYYY-MM-DDTHH:mm`.
 *
 * Rouge uniquement si, après blur, un seul champ est rempli et qu’aucune
 * valeur complète n’est déjà commitée côté parent.
 *
 * @param {{
 *   id?: string;
 *   label?: string;
 *   value?: string;
 *   onChange?: (datetimeLocal: string) => void;
 *   disabled?: boolean;
 * }} props
 */
export function FrDatetimeLocalField({
  id = "fr-datetime",
  label = "Date et heure de début",
  value = "",
  onChange,
  disabled = false,
}) {
  const initial = splitNativeParts(value);
  const [dateIso, setDateIso] = useState(initial.dateIso);
  const [timeIso, setTimeIso] = useState(initial.timeIso);
  /** Erreur uniquement après blur si un seul champ est rempli. */
  const [showIncomplete, setShowIncomplete] = useState(false);

  useEffect(() => {
    const next = splitNativeParts(value);
    setDateIso(next.dateIso);
    setTimeIso(next.timeIso);
    setShowIncomplete(false);
  }, [value]);

  function emit(nextDate, nextTime) {
    if (!nextDate && !nextTime) {
      setShowIncomplete(false);
      onChange?.("");
      return;
    }
    if (!nextDate || !nextTime) {
      // Saisie en cours : pas d’erreur visuelle, pas d’écrasement de la valeur.
      return;
    }
    setShowIncomplete(false);
    onChange?.(`${nextDate}T${nextTime}`);
  }

  function handleBlur() {
    const hasDate = Boolean(dateIso);
    const hasTime = Boolean(timeIso);
    if (hasDate && hasTime) {
      setShowIncomplete(false);
      return;
    }
    if (!hasDate && !hasTime) {
      setShowIncomplete(false);
      if (String(value || "").trim()) onChange?.("");
      return;
    }
    // Partiel local : si le parent a déjà une valeur complète valide,
    // restaurer (évite faux rouge alors que la création resterait OK).
    const parent = splitNativeParts(value);
    if (parent.dateIso && parent.timeIso) {
      setDateIso(parent.dateIso);
      setTimeIso(parent.timeIso);
      setShowIncomplete(false);
      return;
    }
    setShowIncomplete(true);
  }

  const frHint = splitDatetimeLocalFr(
    dateIso && timeIso ? `${dateIso}T${timeIso}` : "",
  );
  const borderColor = showIncomplete ? ERROR_BORDER : DEFAULT_BORDER;

  return (
    <div className="fr-datetime-local-field">
      <label style={labelStyle} htmlFor={`${id}-date`}>
        {label}
      </label>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "minmax(0, 1.25fr) minmax(0, 0.85fr)",
          gap: "0.45rem",
        }}
      >
        <input
          id={`${id}-date`}
          type="date"
          lang="fr-FR"
          value={dateIso}
          disabled={disabled}
          aria-invalid={showIncomplete ? "true" : undefined}
          onChange={(e) => {
            const v = e.target.value;
            setDateIso(v);
            emit(v, timeIso);
          }}
          onBlur={handleBlur}
          style={{
            ...inputStyle,
            borderColor,
          }}
          data-testid={`${id}-date`}
        />
        <input
          id={`${id}-time`}
          type="time"
          lang="fr-FR"
          step={60}
          value={timeIso}
          disabled={disabled}
          aria-invalid={showIncomplete ? "true" : undefined}
          aria-label="Heure (24 h)"
          onChange={(e) => {
            const raw = e.target.value;
            // Certains navigateurs émettent HH:mm:ss — on normalise en HH:mm.
            const v = /^(\d{2}:\d{2})/.exec(String(raw || ""))?.[1] || raw;
            setTimeIso(v);
            emit(dateIso, v);
          }}
          onBlur={handleBlur}
          style={{
            ...inputStyle,
            borderColor,
          }}
          data-testid={`${id}-time`}
        />
      </div>
      <p
        style={{
          margin: "0.28rem 0 0",
          fontSize: "0.72rem",
          color: showIncomplete ? "#b91c1c" : "#64748b",
          lineHeight: 1.35,
        }}
      >
        {showIncomplete
          ? "Indiquez à la fois une date et une heure (24 h), ou laissez les deux vides."
          : frHint
            ? `Affichage : ${frHint.dateFr} à ${frHint.timeFr} (fuseau local, 24 h).`
            : "Calendrier et heure 24 h (format français). Dates passées autorisées."}
      </p>
      <style>{`
        .fr-datetime-local-field input[type="date"]:invalid,
        .fr-datetime-local-field input[type="time"]:invalid {
          box-shadow: none;
        }
        .fr-datetime-local-field input[type="date"]:user-invalid,
        .fr-datetime-local-field input[type="time"]:user-invalid {
          box-shadow: none;
        }
      `}</style>
    </div>
  );
}
