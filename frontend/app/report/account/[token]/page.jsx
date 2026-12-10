"use client";

import { useParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { apiBaseBrowser } from "@/lib/config";
import { marketingContentShellStyle } from "@/lib/marketingLayout";
import {
  formatFrNumber,
  formatFrPercent,
  normalizeAccountDashboardResponse,
} from "@/lib/accountDashboard";

const ACCENT = "#7c3aed";

const CARD = {
  background: "#fff",
  border: "1px solid #e9e0ff",
  borderRadius: "12px",
  boxShadow: "0 4px 16px rgba(15, 23, 42, 0.05)",
};

export default function SharedAccountReportPage() {
  const params = useParams();
  const raw = params?.token;
  const token = typeof raw === "string" ? raw : Array.isArray(raw) ? raw[0] : "";
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [data, setData] = useState(() => normalizeAccountDashboardResponse(null));
  const [expiresAt, setExpiresAt] = useState("");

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

  const summary = data.summary;
  const events = useMemo(() => data.events, [data.events]);
  const monthly = data.activityEvolution;

  return (
    <main
      style={marketingContentShellStyle({
        padding: "1rem 1.25rem 2rem",
        fontFamily: '"Segoe UI", "Helvetica Neue", ui-sans-serif, system-ui, sans-serif',
        color: "#0f172a",
        background:
          "radial-gradient(900px 360px at 10% -10%, rgba(124, 58, 237, 0.08), transparent 55%), #f8fafc",
      })}
    >
      <style>{`@media print {.report-actions{display:none!important;} main{padding:0!important;}}`}</style>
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
            border: "1px solid #c4b5fd",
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

      <header style={{ ...CARD, padding: "0.85rem", marginBottom: "0.85rem" }}>
        <h1 style={{ margin: "0 0 0.3rem 0", fontSize: "1.35rem", fontWeight: 800 }}>
          Tableau de bord organisateur
        </h1>
        <p style={{ margin: 0, color: "#64748b", fontSize: "0.86rem" }}>
          Synthèse multi-événements : participation, votes et contacts (sans données
          personnelles).
        </p>
      </header>

      {loading ? <p style={{ color: "#64748b" }}>Chargement…</p> : null}
      {error ? <p style={{ color: "#b91c1c", fontWeight: 700 }}>{error}</p> : null}

      {!loading && !error ? (
        <>
          <section
            style={{
              display: "grid",
              gap: "0.7rem",
              gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))",
              marginBottom: "0.85rem",
            }}
          >
            <Kpi label="Événements" value={formatFrNumber(summary.totalEvents)} />
            <Kpi
              label="Participants cumulés"
              value={formatFrNumber(summary.totalParticipants)}
            />
            <Kpi label="Votes enregistrés" value={formatFrNumber(summary.totalVotes)} />
            <Kpi label="Contacts collectés" value={formatFrNumber(summary.totalContacts)} />
            <Kpi
              label="Taux moyen de participation"
              value={formatFrPercent(summary.avgParticipationPct)}
            />
            <Kpi
              label="Taux de collecte de contacts"
              value={formatFrPercent(summary.avgCollectionPct)}
            />
          </section>

          <section style={{ ...CARD, padding: "0.8rem", marginBottom: "0.85rem" }}>
            <h2 style={{ margin: "0 0 0.45rem 0", fontSize: "0.95rem" }}>
              Évolution de l&apos;activité
            </h2>
            <MonthlyBars rows={monthly} />
          </section>

          <section style={{ ...CARD, overflow: "hidden" }}>
            <div style={{ overflowX: "auto" }}>
              <table style={{ width: "100%", borderCollapse: "collapse", minWidth: "860px" }}>
                <thead>
                  <tr style={{ background: "#f8fafc" }}>
                    <Th>Événement</Th>
                    <Th>Date</Th>
                    <Th>Questions</Th>
                    <Th>Participants</Th>
                    <Th>Votes</Th>
                    <Th>Contacts</Th>
                    <Th>Participation</Th>
                    <Th>Collecte</Th>
                  </tr>
                </thead>
                <tbody>
                  {events.map((e) => (
                    <tr key={e.id}>
                      <Td>{e.title}</Td>
                      <Td>{new Date(e.createdAt).toLocaleDateString("fr-FR")}</Td>
                      <Td>{e.pollCount}</Td>
                      <Td>{formatFrNumber(e.participants)}</Td>
                      <Td>{formatFrNumber(e.voteCount)}</Td>
                      <Td>{formatFrNumber(e.contactsCount)}</Td>
                      <Td>{formatFrPercent(e.participationPct)}</Td>
                      <Td>{formatFrPercent(e.collectionPct)}</Td>
                    </tr>
                  ))}
                  {events.length === 0 ? (
                    <tr>
                      <Td colSpan={8}>Aucun événement.</Td>
                    </tr>
                  ) : null}
                </tbody>
              </table>
            </div>
          </section>
        </>
      ) : null}
    </main>
  );
}

function Kpi({ label, value }) {
  return (
    <article style={{ ...CARD, padding: "0.65rem 0.75rem" }}>
      <p
        style={{
          margin: "0 0 0.2rem 0",
          color: "#64748b",
          fontSize: "0.73rem",
          fontWeight: 700,
        }}
      >
        {label}
      </p>
      <p style={{ margin: 0, fontSize: "1.08rem", fontWeight: 800, color: "#1e1b4b" }}>
        {value}
      </p>
    </article>
  );
}
function Th({ children }) {
  return (
    <th
      style={{
        textAlign: "left",
        padding: "0.62rem 0.68rem",
        borderBottom: "1px solid #e2e8f0",
        color: "#64748b",
        fontSize: "0.71rem",
        fontWeight: 800,
        textTransform: "uppercase",
      }}
    >
      {children}
    </th>
  );
}
function Td({ children, colSpan }) {
  return (
    <td
      colSpan={colSpan}
      style={{
        padding: "0.6rem 0.68rem",
        borderBottom: "1px solid #f1f5f9",
        fontSize: "0.83rem",
      }}
    >
      {children}
    </td>
  );
}
function MonthlyBars({ rows }) {
  if (!rows.length) {
    return <p style={{ margin: 0, color: "#64748b", fontSize: "0.83rem" }}>Aucune activité.</p>;
  }
  const max = Math.max(1, ...rows.map((r) => Number(r.votes || 0)));
  return (
    <div style={{ display: "grid", gap: "0.35rem" }}>
      {rows.map((r) => (
        <div
          key={r.month}
          style={{
            display: "grid",
            gridTemplateColumns: "72px 1fr 42px",
            gap: "0.45rem",
            alignItems: "center",
          }}
        >
          <span style={{ fontSize: "0.74rem", color: "#64748b", fontWeight: 700 }}>
            {r.month}
          </span>
          <div
            style={{
              height: "8px",
              borderRadius: "999px",
              background: "#f5f3ff",
              overflow: "hidden",
            }}
          >
            <div
              style={{
                height: "100%",
                width: `${Math.max(4, Math.round((Number(r.votes || 0) / max) * 100))}%`,
                background: ACCENT,
              }}
            />
          </div>
          <strong style={{ textAlign: "right", fontSize: "0.75rem" }}>{r.votes}</strong>
        </div>
      ))}
    </div>
  );
}
