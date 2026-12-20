"use client";

export const violet = "#6d28d9";

export function DirectoryHeader({ title, count }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", gap: "0.75rem", flexWrap: "wrap", alignItems: "end" }}>
      <div>
        <p style={{ margin: 0, color: violet, fontSize: "0.78rem", fontWeight: 700 }}>Administration générale</p>
        <h1 style={{ margin: "0.15rem 0 0", fontSize: "1.45rem", color: "#0f172a" }}>{title}</h1>
      </div>
      {typeof count === "number" ? (
        <p style={{ margin: 0, color: "#475569", fontSize: "0.88rem" }}>{count} résultat{count > 1 ? "s" : ""}</p>
      ) : null}
    </div>
  );
}

export function FilterBar({ children, onReset }) {
  return (
    <section style={{ display: "grid", gap: "0.65rem", background: "#fff", border: "1px solid #e2e8f0", borderRadius: "12px", padding: "0.85rem" }}>
      <div style={{ display: "flex", flexWrap: "wrap", gap: "0.55rem", alignItems: "end" }}>{children}</div>
      <button type="button" onClick={onReset} style={{ justifySelf: "start", border: "none", background: "transparent", color: violet, fontWeight: 700, cursor: "pointer", padding: 0 }}>
        Réinitialiser les filtres
      </button>
    </section>
  );
}

export function Field({ label, children }) {
  return (
    <label style={{ display: "grid", gap: "0.22rem", fontSize: "0.78rem", color: "#334155", minWidth: "9.5rem", flex: "1 1 9.5rem" }}>
      {label}
      {children}
    </label>
  );
}

export const controlStyle = {
  padding: "0.42rem 0.5rem",
  border: "1px solid #cbd5e1",
  borderRadius: "8px",
  fontSize: "0.85rem",
  background: "#fff",
};

export function StatusBadge({ children, tone = "neutral" }) {
  const tones = {
    neutral: { border: "#e2e8f0", background: "#f8fafc", color: "#475569" },
    violet: { border: "#ddd6fe", background: "#f5f3ff", color: "#5b21b6" },
    green: { border: "#bbf7d0", background: "#f0fdf4", color: "#166534" },
    amber: { border: "#fde68a", background: "#fffbeb", color: "#92400e" },
    red: { border: "#fecaca", background: "#fef2f2", color: "#991b1b" },
  };
  const style = tones[tone] || tones.neutral;
  return (
    <span style={{ fontSize: "0.74rem", padding: "0.16rem 0.45rem", borderRadius: "999px", border: `1px solid ${style.border}`, background: style.background, color: style.color, whiteSpace: "nowrap" }}>
      {children}
    </span>
  );
}

export function PaginationBar({ page, pageSize, total, onPage, onPageSize }) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: "0.55rem", alignItems: "center", justifyContent: "space-between" }}>
      <label style={{ fontSize: "0.82rem", color: "#334155" }}>
        Par page{" "}
        <select value={pageSize} onChange={(event) => onPageSize(Number(event.target.value))} style={controlStyle}>
          <option value={25}>25</option>
          <option value={50}>50</option>
          <option value={100}>100</option>
        </select>
      </label>
      <div style={{ display: "flex", gap: "0.4rem", alignItems: "center" }}>
        <button type="button" disabled={page <= 1} onClick={() => onPage(page - 1)} style={controlStyle}>Précédent</button>
        <span style={{ fontSize: "0.82rem", color: "#475569" }}>Page {page} / {pages}</span>
        <button type="button" disabled={page >= pages} onClick={() => onPage(page + 1)} style={controlStyle}>Suivant</button>
      </div>
    </div>
  );
}

export function Tabs({ tabs, value, onChange }) {
  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: "0.35rem" }}>
      {tabs.map((tab) => (
        <button
          key={tab.id}
          type="button"
          onClick={() => onChange(tab.id)}
          style={{
            ...controlStyle,
            borderColor: value === tab.id ? violet : "#e2e8f0",
            color: value === tab.id ? "#5b21b6" : "#334155",
            fontWeight: value === tab.id ? 700 : 500,
            cursor: "pointer",
          }}
        >
          {tab.label}
        </button>
      ))}
    </div>
  );
}

export function ActionMenu({ children }) {
  return (
    <details>
      <summary style={{ cursor: "pointer", color: violet, fontWeight: 700, fontSize: "0.82rem" }}>Actions</summary>
      <div style={{ display: "grid", gap: "0.35rem", marginTop: "0.4rem" }}>{children}</div>
    </details>
  );
}
