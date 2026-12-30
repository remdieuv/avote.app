"use client";

import { useCallback, useEffect, useState } from "react";
import { CheckoutEventButton } from "@/components/billing/CheckoutEventButton";
import { CheckoutPrecontractualNotice } from "@/components/billing/CheckoutPrecontractualNotice";
import {
  ACCOUNT_CARD,
  ACCOUNT_CARD_TITLE,
} from "@/components/account/AccountShell";
import {
  computeActivationBalance,
  formatDisponibles,
} from "@/lib/activationBalance";
import { adminFetch, apiBaseBrowser } from "@/lib/config";
import {
  bootstrapBillingOffers,
  fetchBillingOffers,
  offerMetaForPack,
} from "@/lib/billingOffers";
import { PARTICIPANT_PACK_SIZES } from "@/lib/participantPacks";
import {
  ACCOUNT_ACTIVATIONS_INTRO,
  getAccountActivationExplain,
} from "@/lib/testModeActivationCopy";

const PLAN_BTN_PRIMARY = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  width: "100%",
  minHeight: "46px",
  padding: "0.72rem 1rem",
  borderRadius: "12px",
  border: "1px solid #7c3aed",
  background: "linear-gradient(180deg, #8b5cf6 0%, #7c3aed 58%, #6d28d9 100%)",
  color: "#fff",
  fontWeight: 850,
  fontSize: "0.9rem",
  textDecoration: "none",
  boxShadow: "0 12px 24px rgba(124,58,237,0.26)",
};

const PLAN_BTN_SECONDARY = {
  ...PLAN_BTN_PRIMARY,
  border: "1px solid #d8b4fe",
  background: "#fff",
  color: "#5b21b6",
  boxShadow: "none",
};

const HISTORY_KINDS = [
  { value: "", label: "Tous" },
  { value: "purchase", label: "Achats" },
  { value: "grant", label: "Attributions" },
  { value: "consume", label: "Consommations" },
  { value: "topup", label: "Recharges" },
];

const KIND_LABELS = {
  purchase: "Achat",
  grant: "Attribution offerte",
  consume: "Consommation",
  topup: "Recharge événement",
};

const PAGE_SIZE = 10;

/** @param {string} kind */
function kindLabel(kind) {
  return KIND_LABELS[kind] || kind;
}

/**
 * @param {{ capacity?: number|null, packSize?: number|null }} row
 */
function packLabel(row) {
  const n = Number(row.capacity ?? row.packSize);
  if (!Number.isFinite(n) || n <= 0) return "—";
  return `${n} participants`;
}

/** Stock + achat + historique (Lot 4.3). */
export function AccountActivationsPanel() {
  const [eventCredits, setEventCredits] = useState(
    /** @type {number | null} */ (null),
  );
  const [activationsAvailable, setActivationsAvailable] = useState(
    /** @type {Record<string, number> | null} */ (null),
  );
  const [stock, setStock] = useState(
    /** @type {{
      availableTotal: number;
      consumedTotal: number;
      legacyAvailable: number;
      byCapacity: Record<string, { available: number; consumed: number }>;
    } | null} */ (null),
  );
  const [packOffers, setPackOffers] = useState(() =>
    bootstrapBillingOffers("ACTIVATION").filter((o) => o.pack != null),
  );

  const [historyKind, setHistoryKind] = useState("");
  const [historyPage, setHistoryPage] = useState(1);
  const [history, setHistory] = useState(
    /** @type {{
      items: Array<Record<string, unknown>>;
      total: number;
      totalPages: number;
      page: number;
    } | null} */ (null),
  );
  const [historyLoading, setHistoryLoading] = useState(true);
  const [historyError, setHistoryError] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [meRes, catalog, stockRes] = await Promise.all([
          adminFetch(`${apiBaseBrowser()}/auth/me`, { cache: "no-store" }),
          fetchBillingOffers("ACTIVATION"),
          adminFetch(`${apiBaseBrowser()}/billing/activation-stock`, {
            cache: "no-store",
          }),
        ]);
        if (!cancelled && catalog.packs?.length) {
          setPackOffers(catalog.packs);
        }
        const body = await meRes.json().catch(() => ({}));
        if (!meRes.ok || cancelled) return;
        const raw =
          typeof body?.eventCredits === "number"
            ? body.eventCredits
            : typeof body?.user?.eventCredits === "number"
              ? body.user.eventCredits
              : null;
        if (!cancelled) {
          setEventCredits(raw == null ? null : Math.max(0, Number(raw)));
          const avail =
            body?.activationsByPack ??
            body?.activationsAvailable ??
            body?.user?.activationsByPack ??
            body?.user?.activationsAvailable ??
            null;
          if (avail && typeof avail === "object") {
            /** @type {Record<string, number>} */
            const next = {};
            for (const size of PARTICIPANT_PACK_SIZES) {
              const n = Number(avail[String(size)]);
              next[String(size)] = Number.isFinite(n)
                ? Math.max(0, Math.trunc(n))
                : 0;
            }
            if (Object.values(next).every((n) => n === 0)) {
              const funRaw = Number(avail.FUN);
              const eventRaw = Number(avail.EVENT);
              if (Number.isFinite(funRaw) && funRaw > 0) {
                next["100"] = Math.trunc(funRaw);
              }
              if (Number.isFinite(eventRaw) && eventRaw > 0) {
                next["500"] = Math.trunc(eventRaw);
              }
            }
            setActivationsAvailable(next);
          } else {
            setActivationsAvailable(null);
          }
        }

        if (stockRes.ok) {
          const stockBody = await stockRes.json().catch(() => null);
          if (!cancelled && stockBody && typeof stockBody === "object") {
            setStock({
              availableTotal: Math.max(
                0,
                Number(stockBody.availableTotal) || 0,
              ),
              consumedTotal: Math.max(0, Number(stockBody.consumedTotal) || 0),
              legacyAvailable: Math.max(
                0,
                Number(stockBody.legacyAvailable) || 0,
              ),
              byCapacity:
                stockBody.byCapacity && typeof stockBody.byCapacity === "object"
                  ? stockBody.byCapacity
                  : {},
            });
          }
        }
      } catch {
        if (!cancelled) {
          setEventCredits(null);
          setActivationsAvailable(null);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const loadHistory = useCallback(async (kind, page) => {
    setHistoryLoading(true);
    setHistoryError(false);
    try {
      const qs = new URLSearchParams({
        page: String(page),
        pageSize: String(PAGE_SIZE),
      });
      if (kind) qs.set("kind", kind);
      const res = await adminFetch(
        `${apiBaseBrowser()}/billing/activation-history?${qs}`,
        { cache: "no-store" },
      );
      const body = await res.json().catch(() => null);
      if (!res.ok || !body || !Array.isArray(body.items)) {
        setHistory(null);
        setHistoryError(true);
        return;
      }
      setHistory({
        items: body.items,
        total: Number(body.total) || 0,
        totalPages: Math.max(1, Number(body.totalPages) || 1),
        page: Number(body.page) || page,
      });
    } catch {
      setHistory(null);
      setHistoryError(true);
    } finally {
      setHistoryLoading(false);
    }
  }, []);

  useEffect(() => {
    loadHistory(historyKind, historyPage);
  }, [historyKind, historyPage, loadHistory]);

  const balance = computeActivationBalance(eventCredits, activationsAvailable);
  const {
    byPack,
    legacyCredits,
    totalAvailable,
    typedLoaded: activationsLoaded,
  } = balance;
  const hasNoActivation =
    activationsLoaded && totalAvailable !== null && totalAvailable === 0;
  const activationExplain = getAccountActivationExplain({
    hasActivation: hasNoActivation ? false : activationsLoaded ? true : null,
  });

  const availableDisplay =
    stock?.availableTotal ??
    (totalAvailable != null ? totalAvailable : null);
  const consumedDisplay = stock?.consumedTotal ?? null;
  const legacyDisplay =
    stock?.legacyAvailable ?? (legacyCredits > 0 ? legacyCredits : 0);

  return (
    <div id="account-activations-panel" style={{ display: "grid", gap: "1rem" }}>
      {/* —— 1. Mon stock —— */}
      <article style={ACCOUNT_CARD}>
        <h2 style={ACCOUNT_CARD_TITLE}>Mon stock d&apos;activations</h2>
        <p
          style={{
            margin: "0 0 0.75rem",
            color: "#64748b",
            fontSize: "0.82rem",
            fontWeight: 600,
            lineHeight: 1.45,
          }}
        >
          Activations disponibles en stock (prêtes à démarrer un événement).
          Les recharges de capacité sur un événement déjà lancé n&apos;apparaissent
          pas ici.
        </p>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))",
            gap: "0.65rem",
            marginBottom: "0.85rem",
          }}
        >
          <div className="account-stock-stat">
            <span className="account-stock-stat-label">Disponibles</span>
            <span className="account-stock-stat-value">
              {!activationsLoaded && availableDisplay == null
                ? "…"
                : availableDisplay ?? 0}
            </span>
          </div>
          <div className="account-stock-stat">
            <span className="account-stock-stat-label">Consommées</span>
            <span className="account-stock-stat-value">
              {consumedDisplay == null ? "…" : consumedDisplay}
            </span>
          </div>
        </div>
        <div
          style={{
            margin: 0,
            display: "grid",
            gap: "0.35rem",
            fontSize: "0.86rem",
            fontWeight: 800,
          }}
        >
          <p
            style={{
              margin: 0,
              color: hasNoActivation ? "#1e3a5f" : "#0f172a",
              padding: "0.38rem 0.48rem",
              borderRadius: "9px",
              border: hasNoActivation
                ? "1px solid #bfdbfe"
                : "1px solid #e2e8f0",
              background: hasNoActivation ? "#eff6ff" : "#f8fafc",
            }}
          >
            {!activationsLoaded
              ? "Activations en cours de chargement..."
              : activationExplain.title}
          </p>
          {activationsLoaded && hasNoActivation ? (
            <p
              style={{
                margin: 0,
                color: "#475569",
                padding: "0 0.48rem",
                fontSize: "0.82rem",
                fontWeight: 600,
                lineHeight: 1.45,
              }}
            >
              {activationExplain.body}
            </p>
          ) : null}
          {activationsLoaded && !hasNoActivation ? (
            <>
              {PARTICIPANT_PACK_SIZES.map((size) => {
                const fromStock = stock?.byCapacity?.[String(size)];
                const available = fromStock
                  ? Number(fromStock.available) || 0
                  : Number(byPack?.[String(size)] || 0);
                const consumed = fromStock
                  ? Number(fromStock.consumed) || 0
                  : 0;
                if (available <= 0 && consumed <= 0) return null;
                const meta = offerMetaForPack(packOffers, size);
                return (
                  <p
                    key={size}
                    style={{
                      margin: 0,
                      color: "#334155",
                      padding: "0.35rem 0.48rem",
                      borderRadius: "8px",
                      background: "#f8fafc",
                      border: "1px solid #eef2f7",
                      display: "flex",
                      flexWrap: "wrap",
                      gap: "0.35rem 0.85rem",
                      alignItems: "baseline",
                    }}
                  >
                    <span style={{ color: "#64748b", fontWeight: 700 }}>
                      {meta?.label || `${size} participants`}
                    </span>
                    <span>
                      {formatDisponibles(available)}
                      {consumed > 0
                        ? ` · ${consumed} consommée${consumed > 1 ? "s" : ""}`
                        : ""}
                    </span>
                  </p>
                );
              })}
              {legacyDisplay > 0 ? (
                <p
                  style={{
                    margin: 0,
                    color: "#334155",
                    padding: "0.35rem 0.48rem",
                  }}
                >
                  <span style={{ color: "#64748b", fontWeight: 700 }}>
                    Crédits non typés :{" "}
                  </span>
                  {formatDisponibles(legacyDisplay)}
                </p>
              ) : null}
            </>
          ) : null}
        </div>
      </article>

      {/* —— 2. Acheter —— */}
      <article style={ACCOUNT_CARD}>
        <h2 style={ACCOUNT_CARD_TITLE}>Acheter des activations</h2>
        <p
          style={{
            margin: "0 0 0.85rem",
            color: "#64748b",
            fontSize: "0.86rem",
            fontWeight: 700,
          }}
        >
          {activationsLoaded
            ? ACCOUNT_ACTIVATIONS_INTRO
            : "Choisissez un pack selon votre événement."}
        </p>
        <div className="account-plan-grid">
          {PARTICIPANT_PACK_SIZES.map((size, index) => {
            const meta = offerMetaForPack(packOffers, size);
            const featured = size === 250 || size === 500;
            return (
              <div
                key={size}
                className={
                  featured
                    ? "account-plan-card account-plan-card-featured"
                    : "account-plan-card"
                }
              >
                <p className="account-plan-name">
                  {meta?.label || `${size} participants`} —{" "}
                  {meta?.priceLabel || ""}
                </p>
                <p className="account-plan-detail">
                  Toutes fonctionnalités • paiement unique
                </p>
                <div className="buy-activation-cta">
                  <CheckoutEventButton
                    pack={size}
                    unitAmountTtcCents={meta?.amountTtcCents}
                    unitPriceLabel={meta?.priceLabel}
                    label={`Acheter`}
                    style={
                      featured || index === 2
                        ? PLAN_BTN_PRIMARY
                        : PLAN_BTN_SECONDARY
                    }
                  />
                </div>
              </div>
            );
          })}
        </div>
        <p
          style={{
            margin: "0.55rem 0 0",
            color: "#64748b",
            fontSize: "0.8rem",
            fontWeight: 700,
          }}
        >
          Paiement sécurisé • Sans abonnement
        </p>
        <CheckoutPrecontractualNotice compact />
      </article>

      {/* —— 3. Historique —— */}
      <article style={ACCOUNT_CARD}>
        <h2 style={ACCOUNT_CARD_TITLE}>Historique des activations</h2>
        <p
          style={{
            margin: "0 0 0.75rem",
            color: "#64748b",
            fontSize: "0.82rem",
            fontWeight: 600,
            lineHeight: 1.45,
          }}
        >
          Mouvements connus (achats, attributions, consommations, recharges).
          Les recharges événementielles n&apos;alimentent pas le stock.
        </p>
        <div
          className="account-history-filters"
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: "0.4rem",
            marginBottom: "0.85rem",
          }}
        >
          {HISTORY_KINDS.map((opt) => {
            const active = historyKind === opt.value;
            return (
              <button
                key={opt.value || "all"}
                type="button"
                onClick={() => {
                  setHistoryKind(opt.value);
                  setHistoryPage(1);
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
        {historyLoading ? (
          <p style={{ margin: 0, color: "#64748b", fontSize: "0.86rem", fontWeight: 600 }}>
            Chargement de l&apos;historique…
          </p>
        ) : historyError || history == null ? (
          <p style={{ margin: 0, color: "#64748b", fontSize: "0.86rem", fontWeight: 600 }}>
            Historique temporairement indisponible.
          </p>
        ) : history.items.length === 0 ? (
          <p style={{ margin: 0, color: "#64748b", fontSize: "0.86rem", fontWeight: 600 }}>
            Aucun mouvement pour ce filtre.
          </p>
        ) : (
          <>
            <ul className="account-history-list">
              {history.items.map((row) => {
                const kind = String(row.kind || "");
                const isTopup = Boolean(row.isEventTopup) || kind === "topup";
                const qty = Number(row.quantity) || 0;
                const dateStr = row.date
                  ? new Date(String(row.date)).toLocaleDateString("fr-FR", {
                      day: "2-digit",
                      month: "short",
                      year: "numeric",
                    })
                  : "—";
                return (
                  <li
                    key={String(row.id)}
                    className={
                      isTopup
                        ? "account-history-item account-history-item-topup"
                        : "account-history-item"
                    }
                  >
                    <div className="account-history-row-main">
                      <span className="account-history-date">{dateStr}</span>
                      <span
                        className={
                          isTopup
                            ? "account-history-kind account-history-kind-topup"
                            : "account-history-kind"
                        }
                      >
                        {kindLabel(kind)}
                      </span>
                    </div>
                    <div className="account-history-meta">
                      <span>{packLabel(/** @type {any} */ (row))}</span>
                      <span>
                        ×{qty}
                      </span>
                      {row.eventTitle ? (
                        <span className="account-history-event">
                          {String(row.eventTitle)}
                        </span>
                      ) : null}
                      {row.paymentRef ? (
                        <span className="account-history-ref" title={String(row.paymentRef)}>
                          Réf. {String(row.paymentRef).slice(0, 14)}
                          {String(row.paymentRef).length > 14 ? "…" : ""}
                        </span>
                      ) : null}
                    </div>
                    {isTopup ? (
                      <p className="account-history-topup-note">
                        Hors stock — capacité ajoutée à l&apos;événement
                      </p>
                    ) : null}
                  </li>
                );
              })}
            </ul>
            {history.totalPages > 1 ? (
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
                  disabled={historyPage <= 1}
                  onClick={() => setHistoryPage((p) => Math.max(1, p - 1))}
                  style={{
                    border: "1px solid #e2e8f0",
                    background: "#fff",
                    borderRadius: "10px",
                    padding: "0.4rem 0.75rem",
                    fontWeight: 700,
                    fontSize: "0.8rem",
                    color: "#334155",
                    opacity: historyPage <= 1 ? 0.45 : 1,
                    cursor: historyPage <= 1 ? "default" : "pointer",
                  }}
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
                  Page {history.page} / {history.totalPages}
                </span>
                <button
                  type="button"
                  disabled={historyPage >= history.totalPages}
                  onClick={() =>
                    setHistoryPage((p) =>
                      Math.min(history.totalPages, p + 1),
                    )
                  }
                  style={{
                    border: "1px solid #e2e8f0",
                    background: "#fff",
                    borderRadius: "10px",
                    padding: "0.4rem 0.75rem",
                    fontWeight: 700,
                    fontSize: "0.8rem",
                    color: "#334155",
                    opacity: historyPage >= history.totalPages ? 0.45 : 1,
                    cursor:
                      historyPage >= history.totalPages ? "default" : "pointer",
                  }}
                >
                  Suivant
                </button>
              </div>
            ) : null}
          </>
        )}
      </article>

      <style>{`
        #account-activations-panel .account-stock-stat {
          border: 1px solid #e2e8f0;
          border-radius: 12px;
          background: linear-gradient(180deg, #ffffff 0%, #f8fafc 100%);
          padding: 0.7rem 0.8rem;
          display: grid;
          gap: 0.2rem;
        }
        #account-activations-panel .account-stock-stat-label {
          font-size: 0.72rem;
          font-weight: 750;
          color: #64748b;
          text-transform: uppercase;
          letter-spacing: 0.02em;
        }
        #account-activations-panel .account-stock-stat-value {
          font-size: 1.35rem;
          font-weight: 900;
          color: #0f172a;
        }
        #account-activations-panel .account-plan-grid {
          display: grid;
          grid-template-columns: 1fr;
          gap: 0.75rem;
        }
        #account-activations-panel .account-plan-card {
          border: 1px solid #e2e8f0;
          border-radius: 12px;
          background: linear-gradient(180deg, #ffffff 0%, #f8fafc 100%);
          padding: 0.85rem 0.9rem;
        }
        #account-activations-panel .account-plan-card-featured {
          border-color: #c4b5fd;
          background:
            radial-gradient(220px 120px at 90% -16%, rgba(196, 181, 253, 0.28), transparent 60%),
            linear-gradient(160deg, #ffffff 0%, #faf5ff 100%);
        }
        #account-activations-panel .account-plan-name {
          margin: 0;
          font-size: 0.95rem;
          font-weight: 850;
          color: #0f172a;
        }
        #account-activations-panel .account-plan-detail {
          margin: 0.28rem 0 0.72rem;
          font-size: 0.82rem;
          font-weight: 700;
          color: #64748b;
        }
        #account-activations-panel .account-history-list {
          list-style: none;
          margin: 0;
          padding: 0;
          display: grid;
          gap: 0.55rem;
        }
        #account-activations-panel .account-history-item {
          border: 1px solid #e6ebf3;
          border-radius: 12px;
          background: #f8fafc;
          padding: 0.7rem 0.75rem;
        }
        #account-activations-panel .account-history-item-topup {
          border-color: #fde68a;
          background: linear-gradient(180deg, #fffbeb 0%, #fef9c3 100%);
        }
        #account-activations-panel .account-history-row-main {
          display: flex;
          flex-wrap: wrap;
          gap: 0.4rem 0.65rem;
          align-items: center;
        }
        #account-activations-panel .account-history-date {
          font-size: 0.76rem;
          font-weight: 700;
          color: #64748b;
        }
        #account-activations-panel .account-history-kind {
          font-size: 0.72rem;
          font-weight: 800;
          color: #5b21b6;
          background: #f5f3ff;
          border: 1px solid #ddd6fe;
          border-radius: 999px;
          padding: 0.15rem 0.5rem;
        }
        #account-activations-panel .account-history-kind-topup {
          color: #92400e;
          background: #fff7ed;
          border-color: #fcd34d;
        }
        #account-activations-panel .account-history-meta {
          margin-top: 0.35rem;
          display: flex;
          flex-wrap: wrap;
          gap: 0.35rem 0.75rem;
          font-size: 0.82rem;
          font-weight: 700;
          color: #334155;
        }
        #account-activations-panel .account-history-event {
          color: #0f172a;
        }
        #account-activations-panel .account-history-ref {
          color: #94a3b8;
          font-weight: 650;
          font-size: 0.75rem;
        }
        #account-activations-panel .account-history-topup-note {
          margin: 0.35rem 0 0;
          font-size: 0.75rem;
          font-weight: 650;
          color: #a16207;
        }
        @media (min-width: 640px) {
          #account-activations-panel .account-plan-grid {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }
        }
      `}</style>
    </div>
  );
}
