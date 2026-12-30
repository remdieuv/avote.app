import Link from "next/link";

/**
 * Informations précontractuelles affichées avant paiement (JUR.3 / JUR.3.1).
 * Formulation simple pour les surfaces commerciales.
 */
export function CheckoutPrecontractualNotice({ compact = false }) {
  return (
    <div
      style={{
        margin: compact ? "0.45rem 0 0" : "0.85rem 0 0",
        fontSize: compact ? "0.74rem" : "0.82rem",
        fontWeight: 650,
        color: "#64748b",
        lineHeight: 1.45,
        textAlign: compact ? "left" : "center",
      }}
    >
      <p style={{ margin: 0 }}>
        TVA non applicable, article 293&nbsp;B du CGI. Les crédits n’ont pas de
        date d’expiration.
      </p>
      <p style={{ margin: "0.35rem 0 0" }}>
        En confirmant, vous passez une commande avec obligation de paiement. Le
        consommateur dispose d’un délai de rétractation de 14 jours. Voir les{" "}
        <Link
          href="/cgv"
          target="_blank"
          rel="noopener noreferrer"
          style={{ color: "#6d28d9", fontWeight: 750 }}
        >
          Conditions générales de vente
        </Link>
        .
      </p>
    </div>
  );
}
