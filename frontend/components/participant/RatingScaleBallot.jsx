"use client";

/**
 * Boutons numériques de la salle RATING.
 * Présentation inchangée : l’aperçu GQ réutilise le même rendu, sans participation.
 */
export function RatingScaleBallot({
  options,
  minLabel,
  maxLabel,
  selectedOptionId = null,
  disabled = false,
  mutedColor = "#64748b",
  onSelect,
}) {
  const list = Array.isArray(options) ? options : [];
  const last = list.length > 0 ? list[list.length - 1] : null;
  return (
    <div>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          gap: "0.75rem",
          marginBottom: "0.55rem",
          fontSize: "0.82rem",
          color: mutedColor,
        }}
      >
        <span>{minLabel || list[0]?.label}</span>
        <span>{maxLabel || last?.label}</span>
      </div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: "0.4rem" }}>
        {list.map((opt) => {
          const id = opt?.id ?? opt?.label;
          const selected = selectedOptionId != null && selectedOptionId === id;
          return (
            <button
              key={String(id)}
              type="button"
              disabled={disabled}
              aria-pressed={selected}
              onClick={() => onSelect?.(id)}
              style={{
                minWidth: 42,
                minHeight: 42,
                borderRadius: 10,
                border: selected ? "2px solid #7c3aed" : "1px solid #e9e0ff",
                background: selected ? "#f5f3ff" : "#fff",
                fontWeight: 800,
              }}
            >
              {opt?.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
