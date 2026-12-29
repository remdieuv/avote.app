"use client";

/**
 * Saisie participant Texte libre ou Nuage de mots.
 * @param {{
 *   type: string;
 *   disabled?: boolean;
 *   instruction?: string | null;
 *   onSubmit: (text: string) => void;
 * }} props
 */
export function OpenContributionBallot({ type, disabled = false, instruction, onSubmit }) {
  const wordCloud = String(type || "").toUpperCase() === "WORD_CLOUD";
  const consigne =
    instruction !== undefined
      ? instruction
      : wordCloud
        ? "Écrivez un mot ou une expression courte."
        : "Écrivez votre contribution.";
  const max = wordCloud ? 30 : 500;
  return (
    <form
      data-testid={wordCloud ? "word-cloud-ballot" : "open-text-ballot"}
      onSubmit={(event) => {
        event.preventDefault();
        const field = event.currentTarget.elements.namedItem("contribution");
        const value = field && "value" in field ? String(field.value) : "";
        onSubmit?.(value);
      }}
      style={{ display: "grid", gap: "0.65rem" }}
    >
      {consigne ? (
        <p style={{ margin: 0, fontSize: "0.9rem" }}>{consigne}</p>
      ) : null}
      {wordCloud ? (
        <input
          name="contribution"
          type="text"
          maxLength={max}
          disabled={disabled}
          aria-label="Votre mot"
          style={{
            width: "100%",
            minHeight: "2.6rem",
            borderRadius: 12,
            border: "1px solid #cbd5e1",
            padding: "0.55rem 0.75rem",
            fontSize: "1rem",
            boxSizing: "border-box",
          }}
          onInput={(event) => {
            const counter = event.currentTarget.form?.querySelector("[data-count]");
            if (counter) counter.textContent = `${event.currentTarget.value.length} / ${max}`;
          }}
        />
      ) : (
        <textarea
          name="contribution"
          maxLength={max}
          rows={5}
          disabled={disabled}
          aria-label="Votre contribution"
          style={{
            width: "100%",
            borderRadius: 12,
            border: "1px solid #cbd5e1",
            padding: "0.7rem 0.75rem",
            fontSize: "1rem",
            resize: "vertical",
            boxSizing: "border-box",
          }}
          onInput={(event) => {
            const counter = event.currentTarget.form?.querySelector("[data-count]");
            if (counter) counter.textContent = `${event.currentTarget.value.length} / ${max}`;
          }}
        />
      )}
      <p data-count style={{ margin: 0, fontSize: "0.8rem", color: "#64748b" }}>
        0 / {max}
      </p>
      <button
        type="submit"
        disabled={disabled}
        style={{
          minHeight: "2.6rem",
          border: 0,
          borderRadius: 12,
          background: "#7c3aed",
          color: "#fff",
          fontWeight: 800,
          cursor: disabled ? "default" : "pointer",
        }}
      >
        Envoyer ma contribution
      </button>
    </form>
  );
}
