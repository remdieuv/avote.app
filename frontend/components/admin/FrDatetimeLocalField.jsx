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
 * Découpe `YYYY-MM-DDTHH:mm` → parties natives date / time.
 * @param {unknown} local
 * @returns {{ dateIso: string; timeIso: string }}
 */
function splitNativeParts(local) {
  const s = String(local ?? "").trim();
  const m = /^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})$/.exec(s);
  if (!m) return { dateIso: "", timeIso: "" };
  return { dateIso: m[1], timeIso: m[2] };
}

/**
 * Saisie date/heure via calendrier + sélecteur 24 h (FR, fuseau local navigateur).
 * Valeur émise inchangée : `datetime-local` `YYYY-MM-DDTHH:mm`.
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
    const hasPartial = Boolean(dateIso) !== Boolean(timeIso);
    setShowIncomplete(hasPartial);
  }

  const frHint = splitDatetimeLocalFr(
    dateIso && timeIso ? `${dateIso}T${timeIso}` : "",
  );

  return (
    <div>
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
            borderColor: showIncomplete ? "#f87171" : inputStyle.border,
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
            const v = e.target.value;
            setTimeIso(v);
            emit(dateIso, v);
          }}
          onBlur={handleBlur}
          style={{
            ...inputStyle,
            borderColor: showIncomplete ? "#f87171" : inputStyle.border,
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
    </div>
  );
}
