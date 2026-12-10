"use client";

import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import {
  AccountDashboardInsights,
  accountDashboardCss,
} from "@/components/accountDashboard/AccountDashboardPanels";
import { apiBaseBrowser } from "@/lib/config";
import { marketingContentShellStyle } from "@/lib/marketingLayout";
import { ACCOUNT_DASHBOARD_ACCENT, normalizeAccountDashboardResponse } from "@/lib/accountDashboard";

const ACCENT = ACCOUNT_DASHBOARD_ACCENT;

export default function SharedAccountReportPage() {
  const params = useParams();
  const raw = params?.token;
  const token = typeof raw === "string" ? raw : Array.isArray(raw) ? raw[0] : "";
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [data, setData] = useState(() => normalizeAccountDashboardResponse(null));
  const [expiresAt, setExpiresAt] = useState("");
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return undefined;
    const m = window.matchMedia("(max-width: 960px)");
    const apply = () => setIsMobile(m.matches);
    apply();
    m.addEventListener("change", apply);
    return () => m.removeEventListener("change", apply);
  }, []);

  useEffect(() => {
    if (!token) return;
    (async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch(
          `${apiBaseBrowser()}/analytics/account/shared/${encodeURIComponent(token)}`,
          { credentials: "omit" },
        );
        const body = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(body.error || `Erreur ${res.status}`);
        setData(normalizeAccountDashboardResponse(body));
        setExpiresAt(typeof body.expiresAt === "string" ? body.expiresAt : "");
      } catch (e) {
        setData(normalizeAccountDashboardResponse(null));
        setError(e.message || "Chargement impossible.");
      } finally {
        setLoading(false);
      }
    })();
  }, [token]);

  const periodLabel =
    data.scope?.periodLabel || data.filters?.periodLabel || "Toutes les périodes";
  const eventLabel =
    data.scope?.eventLabel || data.filters?.eventLabel || "Tous les événements";

  return (
    <main
      className="av-dash"
      style={marketingContentShellStyle({
        padding: "1rem 1.25rem 2rem",
        fontFamily: '"Segoe UI", "Helvetica Neue", ui-sans-serif, system-ui, sans-serif',
        color: "#0f172a",
      })}
    >
      <style>{`
        @media print {.report-actions{display:none!important;} main{padding:0!important;}}
        ${accountDashboardCss("1100px", "0")}
      `}</style>
      <div
        className="report-actions"
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: "0.5rem",
          marginBottom: "0.8rem",
          flexWrap: "wrap",
        }}
      >
        <p style={{ margin: 0, fontSize: "0.78rem", color: "#64748b", fontWeight: 700 }}>
          Rapport en lecture seule
          {expiresAt
            ? ` · expire le ${new Date(expiresAt).toLocaleString("fr-FR", {
                dateStyle: "short",
                timeStyle: "short",
              })}`
            : ""}
          {" · hors mode TEST"}
        </p>
        <button
          type="button"
          onClick={() => window.print()}
          style={{
            border: `1px solid #c4b5fd`,
            background: "#fff",
            borderRadius: "9px",
            padding: "0.45rem 0.7rem",
            fontWeight: 700,
            cursor: "pointer",
            color: ACCENT,
          }}
        >
          Imprimer / PDF
        </button>
      </div>

      <header className="av-dash-card" style={{ marginBottom: "0.85rem" }}>
        <h1 style={{ margin: "0 0 0.3rem 0", fontSize: "1.35rem", fontWeight: 800 }}>
          Tableau de bord organisateur
        </h1>
        <p className="av-dash-card-sub" style={{ marginBottom: "0.65rem" }}>
          Synthèse multi-événements : participation, votes et contacts (sans données
          personnelles). Périmètre figé à la création du lien — non modifiable.
        </p>
        <div className="av-dash-scope" aria-label="Périmètre du rapport">
          <span className="av-dash-scope-chip">Période : {periodLabel}</span>
          <span className="av-dash-scope-chip">Événement : {eventLabel}</span>
        </div>
      </header>

      {loading ? <p className="av-dash-muted">Chargement…</p> : null}
      {error ? <p className="av-dash-error">{error}</p> : null}

      {!loading && !error ? (
        <AccountDashboardInsights
          summary={data.summary}
          activityEvolution={data.activityEvolution}
          activityGranularity={data.activityGranularity}
          questionTypeAnalysis={data.questionTypeAnalysis}
          events={data.events}
          isMobile={isMobile}
          showEventActions={false}
          expandableCharts
        />
      ) : null}
    </main>
  );
}
