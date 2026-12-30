import Link from "next/link";

/**
 * Informations précontractuelles affichées avant paiement (JUR.3).
 * N’altère pas les prix du catalogue.
 */
export function CheckoutPrecontractualNotice({ compact = false }) {
  return (
    <p
      style={{
        margin: compact ? "0.45rem 0 0" : "0.85rem 0 0",
        fontSize: compact ? "0.74rem" : "0.82rem",
        fontWeight: 650,
        color: "#64748b",
        lineHeight: 1.45,
        textAlign: compact ? "left" : "center",
      }}
    >
      Prix en euros, TVA non applicable (franchise en base, art. 293&nbsp;B du
      CGI). Paiement sécurisé Stripe en{" "}
      <strong>MODE TEST uniquement</strong>. En confirmant, vous passez une
      commande avec obligation de paiement. Les crédits sont mis à disposition
      dès confirmation du paiement. Aucune durée d’expiration automatique n’est
      appliquée par le service. Le consommateur dispose d’un délai de
      rétractation de 14 jours ; le double consentement de l’article L221-28
      n’est pas recueilli, le droit de rétractation n’est donc pas écarté.
      Voir les{" "}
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
  );
}
