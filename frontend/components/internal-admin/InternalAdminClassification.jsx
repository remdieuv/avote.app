"use client";

export const CLASSIFICATION_OPTIONS = [
  { value: "REAL", label: "Réel" },
  { value: "INTERNAL_TEST", label: "Test interne" },
  { value: "DEMO", label: "Démonstration" },
  { value: "UNCLASSIFIED", label: "Non classé" },
];

const BADGE = {
  REAL: { border: "#bbf7d0", background: "#f0fdf4", color: "#166534" },
  INTERNAL_TEST: { border: "#fde68a", background: "#fffbeb", color: "#92400e" },
  DEMO: { border: "#bfdbfe", background: "#eff6ff", color: "#1e40af" },
  UNCLASSIFIED: { border: "#e2e8f0", background: "#f8fafc", color: "#475569" },
};

export function classificationLabel(value) {
  return CLASSIFICATION_OPTIONS.find((item) => item.value === value)?.label || "Non classé";
}

export function ClassificationBadge({ value }) {
  const tone = BADGE[value] || BADGE.UNCLASSIFIED;
  return (
    <span
      style={{
        fontSize: "0.75rem",
        padding: "0.18rem 0.45rem",
        borderRadius: "999px",
        border: `1px solid ${tone.border}`,
        background: tone.background,
        color: tone.color,
        whiteSpace: "nowrap",
      }}
    >
      {classificationLabel(value)}
    </span>
  );
}

export function ClassificationFilter({ value, onChange, disabled }) {
  return (
    <label style={{ display: "grid", gap: "0.25rem", fontSize: "0.82rem", color: "#334155", maxWidth: "16rem" }}>
      Classification
      <select
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value)}
        style={{ padding: "0.4rem 0.5rem", border: "1px solid #cbd5e1", borderRadius: "7px", fontSize: "0.85rem" }}
      >
        <option value="ALL">Toutes les classifications</option>
        {CLASSIFICATION_OPTIONS.map((item) => (
          <option key={item.value} value={item.value}>
            {item.label}
          </option>
        ))}
      </select>
    </label>
  );
}

export function ClassificationBulkBar({
  selectedCount,
  noun,
  classification,
  reason,
  busy,
  onClassification,
  onReason,
  onApply,
}) {
  return (
    <section
      style={{
        display: "grid",
        gap: "0.55rem",
        background: "#fff",
        border: "1px solid #e2e8f0",
        borderRadius: "12px",
        padding: "0.8rem 0.9rem",
      }}
    >
      <p style={{ margin: 0, fontSize: "0.88rem", color: "#0f172a" }}>
        {selectedCount} {noun} sélectionné{selectedCount > 1 ? "s" : ""}
      </p>
      <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem", alignItems: "end" }}>
        <label style={{ display: "grid", gap: "0.25rem", fontSize: "0.8rem", color: "#334155" }}>
          Classification commune
          <select
            value={classification}
            disabled={busy}
            onChange={(event) => onClassification(event.target.value)}
            style={{ padding: "0.4rem 0.5rem", border: "1px solid #cbd5e1", borderRadius: "7px", fontSize: "0.85rem" }}
          >
            {CLASSIFICATION_OPTIONS.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </select>
        </label>
        <label style={{ display: "grid", gap: "0.25rem", fontSize: "0.8rem", color: "#334155", flex: "1 1 16rem" }}>
          Motif
          <input
            value={reason}
            disabled={busy}
            onChange={(event) => onReason(event.target.value)}
            style={{ padding: "0.4rem 0.5rem", border: "1px solid #cbd5e1", borderRadius: "7px", fontSize: "0.85rem" }}
          />
        </label>
        <button
          type="button"
          disabled={busy || selectedCount === 0}
          onClick={onApply}
          style={{
            padding: "0.45rem 0.7rem",
            borderRadius: "7px",
            border: "1px solid #1d4ed8",
            background: "#1d4ed8",
            color: "#fff",
            fontWeight: 700,
            cursor: "pointer",
          }}
        >
          Appliquer à la sélection
        </button>
      </div>
    </section>
  );
}
