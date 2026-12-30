"use client";

import Link from "next/link";
import {
  CGV_ACCEPTANCE_LABEL,
  CURRENT_CGV_VERSION,
} from "@/lib/cgvAcceptance";

const linkStyle = { color: "#6d28d9", fontWeight: 700 };

/**
 * Case CGV obligatoire, non précochée. Lien CGV en nouvel onglet
 * pour conserver le parcours d’achat.
 */
export function CgvAcceptanceFields({
  checked,
  onCheckedChange,
  idPrefix = "cgv",
}) {
  const checkboxId = `${idPrefix}-accept`;
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "0.4rem" }}>
      <label
        htmlFor={checkboxId}
        style={{
          display: "flex",
          alignItems: "flex-start",
          gap: "0.5rem",
          fontSize: "0.78rem",
          fontWeight: 650,
          color: "#334155",
          lineHeight: 1.4,
          cursor: "pointer",
          textAlign: "left",
        }}
      >
        <input
          id={checkboxId}
          type="checkbox"
          checked={checked}
          onChange={(ev) => onCheckedChange(ev.target.checked)}
          required
          data-cgv-version={CURRENT_CGV_VERSION}
          style={{ marginTop: "0.15rem", flex: "0 0 auto" }}
        />
        <span>{CGV_ACCEPTANCE_LABEL}</span>
      </label>
      <p style={{ margin: "0 0 0 1.45rem", fontSize: "0.76rem" }}>
        <Link
          href="/cgv"
          target="_blank"
          rel="noopener noreferrer"
          style={linkStyle}
        >
          Lire les Conditions générales de vente
        </Link>
      </p>
    </div>
  );
}
