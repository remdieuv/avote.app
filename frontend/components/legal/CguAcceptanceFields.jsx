"use client";

import Link from "next/link";
import {
  CGU_ACCEPTANCE_LABEL,
  CURRENT_CGU_VERSION,
} from "@/lib/cguAcceptance";

const linkStyle = { color: "#6d28d9", fontWeight: 700 };

/**
 * Case CGU obligatoire + lien confidentialité distinct.
 * Les liens s’ouvrent dans un nouvel onglet pour conserver le formulaire.
 */
export function CguAcceptanceFields({
  checked,
  onCheckedChange,
  idPrefix = "cgu",
}) {
  const checkboxId = `${idPrefix}-accept`;
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "0.65rem" }}>
      <label
        htmlFor={checkboxId}
        style={{
          display: "flex",
          alignItems: "flex-start",
          gap: "0.55rem",
          fontSize: "0.86rem",
          fontWeight: 600,
          color: "#334155",
          lineHeight: 1.45,
          cursor: "pointer",
        }}
      >
        <input
          id={checkboxId}
          type="checkbox"
          checked={checked}
          onChange={(ev) => onCheckedChange(ev.target.checked)}
          required
          data-cgu-version={CURRENT_CGU_VERSION}
          style={{ marginTop: "0.2rem", flex: "0 0 auto" }}
        />
        <span>{CGU_ACCEPTANCE_LABEL}</span>
      </label>
      <p style={{ margin: "-0.25rem 0 0 1.55rem", fontSize: "0.8rem" }}>
        <Link
          href="/cgu"
          target="_blank"
          rel="noopener noreferrer"
          style={linkStyle}
        >
          Lire les Conditions générales d&apos;utilisation
        </Link>
      </p>
      <p
        style={{
          margin: 0,
          fontSize: "0.8rem",
          color: "#64748b",
          lineHeight: 1.45,
        }}
      >
        Pour en savoir plus sur le traitement des données personnelles,
        consultez la{" "}
        <Link
          href="/politique-de-confidentialite"
          target="_blank"
          rel="noopener noreferrer"
          style={linkStyle}
        >
          politique de confidentialité
        </Link>
        . Cette consultation ne vaut pas consentement.
      </p>
    </div>
  );
}
