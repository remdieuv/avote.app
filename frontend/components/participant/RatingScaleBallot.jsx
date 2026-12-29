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
  const columns = Math.max(1, list.length);
  const narrowColumns = columns > 6 ? Math.ceil(columns / 2) : columns;
  return (
    <div
      style={{
        width: "100%",
        maxWidth: `${columns * 3.4}rem`,
        margin: "0 auto",
      }}
    >
      <style>{`
        .avote-rating-scale { grid-template-columns: repeat(var(--rating-cols), minmax(0, 1fr)); }
        @media (max-width: 480px) {
          .avote-rating-scale { grid-template-columns: repeat(var(--rating-cols-narrow), minmax(0, 1fr)); }
        }
      `}</style>
      <div
        className="avote-rating-scale"
        data-testid="rating-scale-buttons"
        style={{
          "--rating-cols": columns,
          "--rating-cols-narrow": narrowColumns,
          display: "grid",
          gap: "0.4rem",
        }}
      >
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
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                minWidth: 0,
                minHeight: 44,
                padding: 0,
                borderRadius: 10,
                border: selected ? "2px solid #7c3aed" : "1px solid #e9e0ff",
                background: selected ? "#f5f3ff" : "#fff",
                fontSize: "1rem",
                fontWeight: 800,
                fontVariantNumeric: "tabular-nums",
              }}
            >
              {opt?.label}
            </button>
          );
        })}
      </div>
      {minLabel || maxLabel ? (
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "flex-start",
            gap: "0.75rem",
            marginTop: "0.4rem",
            fontSize: "0.82rem",
            lineHeight: 1.3,
            color: mutedColor,
          }}
        >
          <span style={{ textAlign: "left", minWidth: 0, maxWidth: "48%", overflowWrap: "anywhere" }}>
            {minLabel}
          </span>
          <span style={{ textAlign: "right", minWidth: 0, maxWidth: "48%", overflowWrap: "anywhere", marginLeft: "auto" }}>
            {maxLabel}
          </span>
        </div>
      ) : null}
    </div>
  );
}
