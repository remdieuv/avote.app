"use client";

/**
 * Modal unique de confirmation « Terminer l’événement » (Lot 5).
 * Remplace confirm + prompt TERMINER.
 *
 * @param {{
 *   open: boolean;
 *   busy?: boolean;
 *   onCancel: () => void;
 *   onConfirm: () => void | Promise<void>;
 * }} props
 */
export function RegieFinishEventModal({
  open,
  busy = false,
  onCancel,
  onConfirm,
}) {
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="avote-regie-finish-modal-title"
      data-testid="regie-finish-event-modal"
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 90,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "1rem",
        background: "rgba(15, 23, 42, 0.45)",
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget && !busy) onCancel();
      }}
    >
      <div
        style={{
          width: "min(480px, 100%)",
          borderRadius: "14px",
          background: "#fff",
          border: "1px solid #e2e8f0",
          boxShadow: "0 18px 50px rgba(15, 23, 42, 0.22)",
          padding: "1.15rem 1.2rem 1.05rem",
          boxSizing: "border-box",
        }}
      >
        <h3
          id="avote-regie-finish-modal-title"
          style={{
            margin: "0 0 0.7rem",
            fontSize: "1.1rem",
            fontWeight: 780,
            color: "#0f172a",
            letterSpacing: "-0.02em",
          }}
        >
          Terminer l&apos;événement ?
        </h3>
        <div
          style={{
            margin: "0 0 1rem",
            color: "#475569",
            fontSize: "0.9rem",
            lineHeight: 1.5,
            display: "flex",
            flexDirection: "column",
            gap: "0.65rem",
          }}
        >
          <p style={{ margin: 0 }}>
            La participation sera définitivement clôturée. Les participants ne
            pourront plus voter.
          </p>
          <p style={{ margin: 0 }}>
            Les résultats et les contenus publiés resteront consultables selon
            vos paramètres de visibilité.
          </p>
          <p style={{ margin: 0 }}>
            Une fois votre événement terminé, vous pourrez intégrer les
            graphiques de résultats directement dans vos articles de
            restitution.
          </p>
          <p
            style={{
              margin: 0,
              fontWeight: 700,
              color: "#991b1b",
            }}
          >
            Cette action est irréversible.
          </p>
        </div>
        <div
          style={{
            display: "flex",
            justifyContent: "flex-end",
            flexWrap: "wrap",
            gap: "0.5rem",
          }}
        >
          <button
            type="button"
            disabled={busy}
            onClick={onCancel}
            style={{
              padding: "0.55rem 0.9rem",
              fontSize: "0.88rem",
              fontWeight: 650,
              borderRadius: "10px",
              border: "1px solid #cbd5e1",
              background: "#fff",
              color: "#334155",
              cursor: busy ? "not-allowed" : "pointer",
            }}
          >
            Annuler
          </button>
          <button
            type="button"
            disabled={busy}
            data-testid="regie-finish-event-confirm"
            onClick={() => void onConfirm()}
            style={{
              padding: "0.55rem 0.95rem",
              fontSize: "0.88rem",
              fontWeight: 750,
              borderRadius: "10px",
              border: "none",
              background: busy ? "#fca5a5" : "#dc2626",
              color: "#fff",
              cursor: busy ? "not-allowed" : "pointer",
            }}
          >
            {busy ? "Clôture…" : "Terminer l'événement"}
          </button>
        </div>
      </div>
    </div>
  );
}
