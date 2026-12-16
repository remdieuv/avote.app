"use client";

import { useCallback, useEffect, useState } from "react";
import {
  ACCOUNT_CARD,
  ACCOUNT_CARD_TITLE,
} from "@/components/account/AccountShell";
import { adminFetch, apiBaseBrowser } from "@/lib/config";

const PAGE_SIZE = 10;

const KIND_FILTERS = [
  { value: "", label: "Tous" },
  { value: "activation", label: "Activations" },
  { value: "topup", label: "Recharges" },
];

const EMPTY_PROFILE = {
  clientType: "individual",
  firstName: "",
  lastName: "",
  companyName: "",
  legalName: "",
  siret: "",
  vatNumber: "",
  addressLine1: "",
  addressLine2: "",
  postalCode: "",
  city: "",
  countryCode: "FR",
  billingEmail: "",
};

/**
 * @typedef {{
 *   id: string;
 *   amount: number;
 *   credits: number;
 *   createdAt: string;
 *   kind: string;
 *   quantity: number;
 *   packSize: number | null;
 *   capacity: number | null;
 *   currency: string;
 *   status: string;
 *   description: string;
 *   eventTitle: string | null;
 *   invoiceNumber: string | null;
 *   hasInvoice: boolean;
 *   hasHostedInvoice: boolean;
 *   isTestMode: boolean;
 * }} PurchaseRow
 */

/** @param {string} kind */
function purchaseTypeLabel(kind) {
  if (kind === "topup") return "Recharge capacité";
  if (kind === "activation") return "Achat activations";
  return "Paiement";
}

/** @param {number} cents @param {string} currency */
function formatMoney(cents, currency = "EUR") {
  const cur =
    currency === "EUR" || (currency && currency.length === 3) ? currency : "EUR";
  return new Intl.NumberFormat("fr-FR", {
    style: "currency",
    currency: cur,
  }).format(Math.max(0, Number(cents || 0)) / 100);
}

/**
 * Achats et factures — Lot 4.4 (profil + historique pro + PDF Stripe).
 */
export function AccountPurchasesPanel() {
  const [summary, setSummary] = useState(
    /** @type {{ totalAmountCents: number; totalActivationsBought: number; paymentCount: number } | null} */ (
      null
    ),
  );
  const [payments, setPayments] = useState(
    /** @type {PurchaseRow[] | null} */ (null),
  );
  const [loadError, setLoadError] = useState(false);
  const [kindFilter, setKindFilter] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  const [profile, setProfile] = useState({ ...EMPTY_PROFILE });
  const [profileLoading, setProfileLoading] = useState(true);
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileMsg, setProfileMsg] = useState(
    /** @type {{ type: "ok"|"err"; text: string } | null} */ (null),
  );
  const [profileOpen, setProfileOpen] = useState(false);

  const loadPayments = useCallback(async (kind, pageNum) => {
    setLoadError(false);
    try {
      const qs = new URLSearchParams({
        paginated: "1",
        page: String(pageNum),
        pageSize: String(PAGE_SIZE),
      });
      if (kind) qs.set("kind", kind);
      const res = await adminFetch(
        `${apiBaseBrowser()}/billing/payments?${qs}`,
        { cache: "no-store" },
      );
      const body = await res.json().catch(() => null);
      if (!res.ok || !body || !Array.isArray(body.items)) {
        setPayments(null);
        setLoadError(true);
        return;
      }
      /** @type {PurchaseRow[]} */
      const rows = body.items.map((x) => ({
        id: String(x?.id || ""),
        amount: Number(x?.amount || 0),
        credits: Number(x?.credits) || 0,
        createdAt: String(x?.createdAt || ""),
        kind: String(x?.kind || x?.purchaseType || "other"),
        quantity: Math.max(1, Number(x?.quantity) || 1),
        packSize: x?.packSize == null ? null : Number(x.packSize) || null,
        capacity: x?.capacity == null ? null : Number(x.capacity) || null,
        currency: String(x?.currency || "EUR"),
        status: String(x?.status || "paid"),
        description: String(
          x?.description || purchaseTypeLabel(String(x?.kind || "")),
        ),
        eventTitle: x?.eventTitle ? String(x.eventTitle) : null,
        invoiceNumber: x?.invoiceNumber ? String(x.invoiceNumber) : null,
        hasInvoice: Boolean(x?.hasInvoice || x?.invoiceAvailable),
        hasHostedInvoice: Boolean(x?.hasHostedInvoice),
        isTestMode: x?.isTestMode !== false,
      }));
      setPayments(rows);
      setTotalPages(Math.max(1, Number(body.totalPages) || 1));
      if (body.summary) {
        setSummary({
          totalAmountCents: Math.max(
            0,
            Number(body.summary.totalAmountCents) || 0,
          ),
          totalActivationsBought: Math.max(
            0,
            Number(body.summary.totalActivationsBought) || 0,
          ),
          paymentCount: Math.max(0, Number(body.summary.paymentCount) || 0),
        });
      }
    } catch {
      setPayments(null);
      setLoadError(true);
    }
  }, []);

  const loadProfile = useCallback(async () => {
    setProfileLoading(true);
    try {
      const res = await adminFetch(`${apiBaseBrowser()}/billing/profile`, {
        cache: "no-store",
      });
      const body = await res.json().catch(() => null);
      if (!res.ok || !body?.profile) {
        setProfileLoading(false);
        return;
      }
      const p = body.profile;
      setProfile({
        clientType: p.clientType === "business" ? "business" : "individual",
        firstName: p.firstName || "",
        lastName: p.lastName || "",
        companyName: p.companyName || "",
        legalName: p.legalName || "",
        siret: p.siret || "",
        vatNumber: p.vatNumber || "",
        addressLine1: p.addressLine1 || "",
        addressLine2: p.addressLine2 || "",
        postalCode: p.postalCode || "",
        city: p.city || "",
        countryCode: p.countryCode || "FR",
        billingEmail: p.billingEmail || "",
      });
      setProfileOpen(Boolean(p.addressLine1 || p.companyName || p.siret));
    } catch {
      /* ignore */
    } finally {
      setProfileLoading(false);
    }
  }, []);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  useEffect(() => {
    loadPayments(kindFilter, page);
  }, [kindFilter, page, loadPayments]);

  async function saveProfile(e) {
    e.preventDefault();
    setProfileSaving(true);
    setProfileMsg(null);
    try {
      const res = await adminFetch(`${apiBaseBrowser()}/billing/profile`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(profile),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        setProfileMsg({
          type: "err",
          text: body?.error || "Enregistrement impossible.",
        });
        return;
      }
      if (body.profile) {
        setProfile((prev) => ({
          ...prev,
          clientType:
            body.profile.clientType === "business" ? "business" : "individual",
          firstName: body.profile.firstName || "",
          lastName: body.profile.lastName || "",
          companyName: body.profile.companyName || "",
          legalName: body.profile.legalName || "",
          siret: body.profile.siret || "",
          vatNumber: body.profile.vatNumber || "",
          addressLine1: body.profile.addressLine1 || "",
          addressLine2: body.profile.addressLine2 || "",
          postalCode: body.profile.postalCode || "",
          city: body.profile.city || "",
          countryCode: body.profile.countryCode || "FR",
          billingEmail: body.profile.billingEmail || "",
        }));
      }
      setProfileMsg({
        type: "ok",
        text: "Informations enregistrées pour les futurs achats. Les factures déjà émises ne sont pas modifiées.",
      });
    } catch {
      setProfileMsg({ type: "err", text: "Erreur réseau." });
    } finally {
      setProfileSaving(false);
    }
  }

  /**
   * @param {string} paymentId
   * @param {"pdf"|"hosted"} doc
   */
  async function openInvoiceDoc(paymentId, doc) {
    try {
      const qs = new URLSearchParams({ format: "json", doc });
      const res = await adminFetch(
        `${apiBaseBrowser()}/billing/payments/${encodeURIComponent(paymentId)}/invoice?${qs}`,
        { cache: "no-store" },
      );
      const body = await res.json().catch(() => ({}));
      if (!res.ok || !body?.url) {
        window.alert(body?.message || "Facture indisponible");
        return;
      }
      window.open(String(body.url), "_blank", "noopener,noreferrer");
    } catch {
      window.alert("Facture indisponible");
    }
  }

  /** @param {string} key @param {string} value */
  function setField(key, value) {
    setProfile((prev) => ({ ...prev, [key]: value }));
  }

  const isBusiness = profile.clientType === "business";

  return (
    <div id="account-purchases-panel" style={{ display: "grid", gap: "1rem" }}>
      <div
        style={{
          display: "inline-flex",
          alignItems: "center",
          gap: "0.4rem",
          padding: "0.28rem 0.65rem",
          borderRadius: "999px",
          border: "1px solid #fcd34d",
          background: "#fffbeb",
          color: "#92400e",
          fontSize: "0.72rem",
          fontWeight: 800,
          width: "fit-content",
        }}
      >
        Stripe MODE TEST — transactions de test
      </div>

      {/* Résumé */}
      <article style={ACCOUNT_CARD}>
        <h2 style={ACCOUNT_CARD_TITLE}>Achats et factures</h2>
        <p
          style={{
            margin: "0 0 0.85rem",
            color: "#64748b",
            fontSize: "0.82rem",
            fontWeight: 600,
            lineHeight: 1.45,
          }}
        >
          Retrouvez l'historique de vos achats et paiements. Les factures PDF
          sont générées par Stripe pour les nouveaux achats payés.
        </p>
        <div className="account-billing-summary">
          <div className="account-billing-stat">
            <span className="account-billing-stat-label">Montant total</span>
            <span className="account-billing-stat-value">
              {summary
                ? formatMoney(summary.totalAmountCents)
                : payments == null
                  ? "…"
                  : formatMoney(0)}
            </span>
          </div>
          <div className="account-billing-stat">
            <span className="account-billing-stat-label">
              Activations achetées
            </span>
            <span className="account-billing-stat-value">
              {summary
                ? summary.totalActivationsBought
                : payments == null
                  ? "…"
                  : 0}
            </span>
          </div>
          <div className="account-billing-stat">
            <span className="account-billing-stat-label">Paiements</span>
            <span className="account-billing-stat-value">
              {summary
                ? summary.paymentCount
                : payments == null
                  ? "…"
                  : 0}
            </span>
          </div>
        </div>
      </article>

      {/* Profil facturation */}
      <article style={ACCOUNT_CARD}>
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "0.5rem",
            marginBottom: "0.65rem",
          }}
        >
          <h2 style={{ ...ACCOUNT_CARD_TITLE, margin: 0 }}>
            Informations de facturation
          </h2>
          <button
            type="button"
            onClick={() => setProfileOpen((o) => !o)}
            style={{
              border: "1px solid #e2e8f0",
              background: "#fff",
              borderRadius: "10px",
              padding: "0.35rem 0.7rem",
              fontSize: "0.78rem",
              fontWeight: 750,
              color: "#475569",
              cursor: "pointer",
            }}
          >
            {profileOpen ? "Masquer" : "Modifier"}
          </button>
        </div>
        <p
          style={{
            margin: "0 0 0.75rem",
            color: "#64748b",
            fontSize: "0.8rem",
            fontWeight: 600,
            lineHeight: 1.45,
          }}
        >
          Profil indépendant de vos profils organisateurs. Les modifications
          s&apos;appliquent aux futurs achats uniquement.
        </p>
        {profileLoading ? (
          <p style={{ margin: 0, color: "#64748b", fontSize: "0.86rem", fontWeight: 600 }}>
            Chargement du profil…
          </p>
        ) : profileOpen ? (
          <form onSubmit={saveProfile} className="account-billing-form">
            <div className="account-billing-type">
              <label>
                <input
                  type="radio"
                  name="clientType"
                  checked={!isBusiness}
                  onChange={() => setField("clientType", "individual")}
                />
                Particulier
              </label>
              <label>
                <input
                  type="radio"
                  name="clientType"
                  checked={isBusiness}
                  onChange={() => setField("clientType", "business")}
                />
                Professionnel / organisation
              </label>
            </div>
            <div className="account-billing-grid">
              {isBusiness ? (
                <label className="account-billing-field account-billing-field-full">
                  <span>Raison sociale</span>
                  <input
                    value={profile.companyName}
                    onChange={(e) => setField("companyName", e.target.value)}
                    autoComplete="organization"
                  />
                </label>
              ) : (
                <>
                  <label className="account-billing-field">
                    <span>Prénom</span>
                    <input
                      value={profile.firstName}
                      onChange={(e) => setField("firstName", e.target.value)}
                      autoComplete="given-name"
                    />
                  </label>
                  <label className="account-billing-field">
                    <span>Nom</span>
                    <input
                      value={profile.lastName}
                      onChange={(e) => setField("lastName", e.target.value)}
                      autoComplete="family-name"
                    />
                  </label>
                </>
              )}
              <label className="account-billing-field">
                <span>SIRET / identifiant</span>
                <input
                  value={profile.siret}
                  onChange={(e) => setField("siret", e.target.value)}
                />
              </label>
              <label className="account-billing-field">
                <span>TVA intracommunautaire</span>
                <input
                  value={profile.vatNumber}
                  onChange={(e) => setField("vatNumber", e.target.value)}
                  placeholder="Si applicable"
                />
              </label>
              <label className="account-billing-field account-billing-field-full">
                <span>Adresse</span>
                <input
                  value={profile.addressLine1}
                  onChange={(e) => setField("addressLine1", e.target.value)}
                  autoComplete="address-line1"
                />
              </label>
              <label className="account-billing-field account-billing-field-full">
                <span>Complément d&apos;adresse</span>
                <input
                  value={profile.addressLine2}
                  onChange={(e) => setField("addressLine2", e.target.value)}
                  autoComplete="address-line2"
                />
              </label>
              <label className="account-billing-field">
                <span>Code postal</span>
                <input
                  value={profile.postalCode}
                  onChange={(e) => setField("postalCode", e.target.value)}
                  autoComplete="postal-code"
                />
              </label>
              <label className="account-billing-field">
                <span>Ville</span>
                <input
                  value={profile.city}
                  onChange={(e) => setField("city", e.target.value)}
                  autoComplete="address-level2"
                />
              </label>
              <label className="account-billing-field">
                <span>Pays (ISO)</span>
                <input
                  value={profile.countryCode}
                  onChange={(e) =>
                    setField("countryCode", e.target.value.toUpperCase())
                  }
                  maxLength={2}
                  autoComplete="country"
                />
              </label>
              <label className="account-billing-field">
                <span>E-mail de facturation</span>
                <input
                  type="email"
                  value={profile.billingEmail}
                  onChange={(e) => setField("billingEmail", e.target.value)}
                  autoComplete="email"
                />
              </label>
            </div>
            {profileMsg ? (
              <p
                style={{
                  margin: "0.65rem 0 0",
                  fontSize: "0.8rem",
                  fontWeight: 700,
                  color: profileMsg.type === "ok" ? "#166534" : "#b91c1c",
                }}
              >
                {profileMsg.text}
              </p>
            ) : null}
            <button
              type="submit"
              disabled={profileSaving}
              style={{
                marginTop: "0.85rem",
                border: "1px solid #7c3aed",
                background:
                  "linear-gradient(180deg, #8b5cf6 0%, #7c3aed 100%)",
                color: "#fff",
                borderRadius: "10px",
                padding: "0.55rem 1rem",
                fontWeight: 800,
                fontSize: "0.85rem",
                cursor: profileSaving ? "default" : "pointer",
                opacity: profileSaving ? 0.7 : 1,
              }}
            >
              {profileSaving ? "Enregistrement…" : "Enregistrer"}
            </button>
          </form>
        ) : (
          <p style={{ margin: 0, color: "#64748b", fontSize: "0.84rem", fontWeight: 650 }}>
            {profile.companyName ||
            profile.firstName ||
            profile.addressLine1 ||
            profile.billingEmail
              ? [
                  isBusiness
                    ? profile.companyName
                    : [profile.firstName, profile.lastName]
                        .filter(Boolean)
                        .join(" "),
                  profile.billingEmail,
                  [profile.postalCode, profile.city].filter(Boolean).join(" "),
                  profile.countryCode,
                ]
                  .filter(Boolean)
                  .join(" · ")
              : "Aucune information de facturation renseignée."}
          </p>
        )}
      </article>

      {/* Historique */}
      <article style={ACCOUNT_CARD}>
        <h2 style={ACCOUNT_CARD_TITLE}>Historique des paiements</h2>
        <p
          style={{
            margin: "0 0 0.75rem",
            color: "#64748b",
            fontSize: "0.78rem",
            fontWeight: 600,
            lineHeight: 1.45,
          }}
        >
          Le PDF facture Stripe peut encore afficher le montant dû après
          paiement (comportement natif). Utilisez « Preuve de paiement » pour
          la page Stripe indiquant le règlement.
        </p>
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: "0.4rem",
            marginBottom: "0.85rem",
          }}
        >
          {KIND_FILTERS.map((opt) => {
            const active = kindFilter === opt.value;
            return (
              <button
                key={opt.value || "all"}
                type="button"
                onClick={() => {
                  setKindFilter(opt.value);
                  setPage(1);
                }}
                style={{
                  border: active ? "1px solid #7c3aed" : "1px solid #e2e8f0",
                  background: active ? "#f5f3ff" : "#fff",
                  color: active ? "#5b21b6" : "#475569",
                  borderRadius: "999px",
                  padding: "0.35rem 0.75rem",
                  fontSize: "0.78rem",
                  fontWeight: 750,
                  cursor: "pointer",
                }}
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        {loadError || payments == null ? (
          <p style={{ margin: 0, color: "#64748b", fontSize: "0.86rem", fontWeight: 600 }}>
            {loadError
              ? "Historique temporairement indisponible."
              : "Chargement…"}
          </p>
        ) : payments.length === 0 ? (
          <p style={{ margin: 0, color: "#64748b", fontSize: "0.86rem", fontWeight: 600 }}>
            Aucun achat pour le moment.
          </p>
        ) : (
          <>
            <div className="account-billing-table-wrap">
              <table className="account-billing-table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Description</th>
                    <th>Qté</th>
                    <th>Montant</th>
                    <th>Statut</th>
                    <th>Facture</th>
                    <th>Documents</th>
                  </tr>
                </thead>
                <tbody>
                  {payments.map((p) => (
                    <tr key={p.id}>
                      <td data-label="Date">
                        {new Date(p.createdAt).toLocaleDateString("fr-FR")}
                        {p.isTestMode ? (
                          <span className="account-billing-test-tag">TEST</span>
                        ) : null}
                      </td>
                      <td data-label="Description">{p.description}</td>
                      <td data-label="Qté">×{p.quantity}</td>
                      <td data-label="Montant">
                        {formatMoney(p.amount, p.currency)}
                      </td>
                      <td data-label="Statut">
                        <span className="account-billing-status">
                          {p.status === "paid" ? "Payé" : p.status}
                        </span>
                      </td>
                      <td data-label="Facture">
                        {p.hasInvoice && p.invoiceNumber
                          ? p.invoiceNumber
                          : "Facture indisponible"}
                      </td>
                      <td data-label="Documents">
                        {p.hasInvoice ? (
                          <div className="account-billing-doc-actions">
                            <button
                              type="button"
                              className="account-billing-pdf-btn"
                              onClick={() => openInvoiceDoc(p.id, "pdf")}
                            >
                              PDF
                            </button>
                            <button
                              type="button"
                              className="account-billing-pdf-btn account-billing-hosted-btn"
                              onClick={() => openInvoiceDoc(p.id, "hosted")}
                            >
                              Preuve de paiement
                            </button>
                          </div>
                        ) : (
                          <span className="account-billing-pdf-na">—</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {totalPages > 1 ? (
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: "0.5rem",
                  marginTop: "0.85rem",
                }}
              >
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="account-billing-page-btn"
                  style={{ opacity: page <= 1 ? 0.45 : 1 }}
                >
                  Précédent
                </button>
                <span
                  style={{
                    fontSize: "0.78rem",
                    fontWeight: 700,
                    color: "#64748b",
                  }}
                >
                  Page {page} / {totalPages}
                </span>
                <button
                  type="button"
                  disabled={page >= totalPages}
                  onClick={() =>
                    setPage((p) => Math.min(totalPages, p + 1))
                  }
                  className="account-billing-page-btn"
                  style={{ opacity: page >= totalPages ? 0.45 : 1 }}
                >
                  Suivant
                </button>
              </div>
            ) : null}
          </>
        )}
      </article>

      <style>{`
        #account-purchases-panel .account-billing-summary {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(140px, 1fr));
          gap: 0.65rem;
        }
        #account-purchases-panel .account-billing-stat {
          border: 1px solid #e2e8f0;
          border-radius: 12px;
          background: linear-gradient(180deg, #ffffff 0%, #f8fafc 100%);
          padding: 0.7rem 0.8rem;
          display: grid;
          gap: 0.2rem;
        }
        #account-purchases-panel .account-billing-stat-label {
          font-size: 0.72rem;
          font-weight: 750;
          color: #64748b;
          text-transform: uppercase;
          letter-spacing: 0.02em;
        }
        #account-purchases-panel .account-billing-stat-value {
          font-size: 1.2rem;
          font-weight: 900;
          color: #0f172a;
        }
        #account-purchases-panel .account-billing-type {
          display: flex;
          flex-wrap: wrap;
          gap: 0.85rem;
          margin-bottom: 0.75rem;
          font-size: 0.84rem;
          font-weight: 750;
          color: #334155;
        }
        #account-purchases-panel .account-billing-type label {
          display: inline-flex;
          align-items: center;
          gap: 0.35rem;
          cursor: pointer;
        }
        #account-purchases-panel .account-billing-grid {
          display: grid;
          grid-template-columns: 1fr;
          gap: 0.65rem;
        }
        #account-purchases-panel .account-billing-field {
          display: grid;
          gap: 0.28rem;
          font-size: 0.76rem;
          font-weight: 750;
          color: #64748b;
        }
        #account-purchases-panel .account-billing-field input {
          border: 1px solid #e2e8f0;
          border-radius: 10px;
          padding: 0.55rem 0.65rem;
          font-size: 0.88rem;
          font-weight: 650;
          color: #0f172a;
          background: #fff;
        }
        #account-purchases-panel .account-billing-table-wrap {
          overflow-x: auto;
          -webkit-overflow-scrolling: touch;
        }
        #account-purchases-panel .account-billing-table {
          width: 100%;
          border-collapse: collapse;
          font-size: 0.82rem;
        }
        #account-purchases-panel .account-billing-table th {
          text-align: left;
          font-size: 0.7rem;
          font-weight: 800;
          color: #64748b;
          text-transform: uppercase;
          letter-spacing: 0.03em;
          padding: 0.45rem 0.5rem;
          border-bottom: 1px solid #e2e8f0;
          white-space: nowrap;
        }
        #account-purchases-panel .account-billing-table td {
          padding: 0.65rem 0.5rem;
          border-bottom: 1px solid #f1f5f9;
          color: #334155;
          font-weight: 650;
          vertical-align: middle;
        }
        #account-purchases-panel .account-billing-test-tag {
          display: inline-block;
          margin-left: 0.35rem;
          font-size: 0.62rem;
          font-weight: 850;
          color: #92400e;
          background: #fef3c7;
          border: 1px solid #fcd34d;
          border-radius: 999px;
          padding: 0.05rem 0.35rem;
          vertical-align: middle;
        }
        #account-purchases-panel .account-billing-status {
          font-size: 0.7rem;
          font-weight: 800;
          color: #166534;
          background: #ecfdf5;
          border: 1px solid #a7f3d0;
          border-radius: 999px;
          padding: 0.12rem 0.45rem;
        }
        #account-purchases-panel .account-billing-doc-actions {
          display: flex;
          flex-wrap: wrap;
          gap: 0.35rem;
        }
        #account-purchases-panel .account-billing-pdf-btn {
          border: 1px solid #ddd6fe;
          background: #f5f3ff;
          color: #5b21b6;
          border-radius: 8px;
          padding: 0.3rem 0.55rem;
          font-size: 0.74rem;
          font-weight: 800;
          cursor: pointer;
        }
        #account-purchases-panel .account-billing-hosted-btn {
          border-color: #a7f3d0;
          background: #ecfdf5;
          color: #166534;
        }
        #account-purchases-panel .account-billing-pdf-na {
          color: #94a3b8;
        }
        #account-purchases-panel .account-billing-page-btn {
          border: 1px solid #e2e8f0;
          background: #fff;
          border-radius: 10px;
          padding: 0.4rem 0.75rem;
          font-weight: 700;
          font-size: 0.8rem;
          color: #334155;
          cursor: pointer;
        }
        @media (min-width: 720px) {
          #account-purchases-panel .account-billing-grid {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }
          #account-purchases-panel .account-billing-field-full {
            grid-column: 1 / -1;
          }
        }
        @media (max-width: 719px) {
          #account-purchases-panel .account-billing-table thead {
            display: none;
          }
          #account-purchases-panel .account-billing-table,
          #account-purchases-panel .account-billing-table tbody,
          #account-purchases-panel .account-billing-table tr,
          #account-purchases-panel .account-billing-table td {
            display: block;
            width: 100%;
          }
          #account-purchases-panel .account-billing-table tr {
            border: 1px solid #e6ebf3;
            border-radius: 12px;
            background: #f8fafc;
            padding: 0.65rem 0.75rem;
            margin-bottom: 0.55rem;
          }
          #account-purchases-panel .account-billing-table td {
            border: none;
            padding: 0.28rem 0;
            display: flex;
            justify-content: space-between;
            gap: 0.75rem;
          }
          #account-purchases-panel .account-billing-table td::before {
            content: attr(data-label);
            font-size: 0.7rem;
            font-weight: 800;
            color: #94a3b8;
            text-transform: uppercase;
            flex-shrink: 0;
          }
        }
      `}</style>
    </div>
  );
}
