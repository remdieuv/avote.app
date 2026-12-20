"use client";

/**
 * Page transitoire pour une rubrique administrative pas encore développée.
 * @param {{ title: string }} props
 */
export function InternalAdminComingSoon({ title }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "0.6rem" }}>
      <h1 style={{ margin: 0, fontSize: "1.35rem", color: "#0f172a" }}>{title}</h1>
      <p style={{ margin: 0, color: "#475569", fontSize: "0.95rem" }}>
        Cette rubrique sera disponible prochainement.
      </p>
    </div>
  );
}
