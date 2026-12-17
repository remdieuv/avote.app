"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { StatsCard, EmptyState } from "@/components/internal-admin/InternalAdminUi";
import {
  fetchModerationAvailability,
  fetchModerationCounters,
  fetchRetentionSimulation,
} from "@/lib/internalModerationApi";

export default function AdminInternalModerationPage() {
  const [available, setAvailable] = useState(/** @type {boolean | null} */ (null));
  const [counters, setCounters] = useState(/** @type {Record<string, number> | null} */ (null));
  const [retention, setRetention] = useState(null);
  const [error, setError] = useState(/** @type {string | null} */ (null));

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const avail = await fetchModerationAvailability();
        if (cancelled) return;
        if (!avail.res.ok) {
          setError(avail.body?.error || "Accès refusé");
          setAvailable(false);
          return;
        }
        const isAvail = avail.body?.available === true;
        setAvailable(isAvail);
        if (!isAvail) return;

        const [cRes, rRes] = await Promise.all([
          fetchModerationCounters(),
          fetchRetentionSimulation(),
        ]);
        if (cancelled) return;
        if (!cRes.res.ok) {
          setError(cRes.body?.error || "Erreur compteurs");
          return;
        }
        setCounters(cRes.body?.counters || null);
        if (rRes.res.ok) setRetention(rRes.body);
      } catch (e) {
        if (!cancelled) setError(e?.message || "Erreur de chargement");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  if (available === false) {
    return (
      <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
        <h1 style={{ margin: 0, fontSize: "1.35rem", color: "#0f172a" }}>Modération</h1>
        <EmptyState text="Rubrique indisponible tant que les échanges événementiels ne sont pas activés (verrou runtime OFF)." />
      </div>
    );
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
      <div>
        <h1 style={{ margin: 0, fontSize: "1.35rem", color: "#0f172a" }}>Modération</h1>
        <p style={{ margin: "0.35rem 0 0", color: "#64748b", fontSize: "0.9rem" }}>
          Intervention plateforme sur signalements, contenus sensibles, suspensions et recours.
          La modération courante reste à la charge des organisateurs.
        </p>
      </div>
      {error ? <p style={{ margin: 0, color: "#b91c1c" }}>{error}</p> : null}

      <div style={{ display: "grid", gap: "0.75rem", gridTemplateColumns: "repeat(auto-fit,minmax(180px,1fr))" }}>
        <StatsCard label="Commentaires signalés" value={counters?.reportedCommentsNeedingReview ?? "—"} />
        <StatsCard label="Signalements ordinaires ouverts" value={counters?.openOrdinaryReports ?? "—"} />
        <StatsCard label="Signalements illicites en attente" value={counters?.illicitReportsPending ?? "—"} />
        <StatsCard label="Recours en attente" value={counters?.appealsPending ?? "—"} />
        <StatsCard label="Contributions suspendues" value={counters?.suspendedContributionAccounts ?? "—"} />
      </div>

      <nav style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem" }}>
        {[
          { href: "/admin-internal/moderation/comments", label: "Commentaires" },
          { href: "/admin-internal/moderation/reports", label: "Signalements ordinaires" },
          { href: "/admin-internal/moderation/illicit", label: "Contenus potentiellement illicites" },
          { href: "/admin-internal/moderation/appeals", label: "Recours" },
          { href: "/admin-internal/moderation/suspended", label: "Suspensions" },
          { href: "/admin-internal/moderation/events", label: "Restrictions événements" },
        ].map((item) => (
          <Link
            key={item.href}
            href={item.href}
            style={{
              textDecoration: "none",
              fontSize: "0.86rem",
              fontWeight: 600,
              color: "#1d4ed8",
              background: "#eff6ff",
              border: "1px solid #bfdbfe",
              borderRadius: "9999px",
              padding: "0.4rem 0.75rem",
            }}
          >
            {item.label}
          </Link>
        ))}
      </nav>

      {retention ? (
        <section
          style={{
            background: "#fff",
            border: "1px solid #e2e8f0",
            borderRadius: "12px",
            padding: "0.9rem 1rem",
          }}
        >
          <h2 style={{ margin: 0, fontSize: "1rem", color: "#0f172a" }}>
            Conservation — simulation non destructive
          </h2>
          <p style={{ margin: "0.4rem 0 0", fontSize: "0.82rem", color: "#64748b" }}>
            {retention.note} Purge automatique :{" "}
            <strong>{retention.automaticPurgeEnabled ? "oui" : "non"}</strong>.
          </p>
          <ul style={{ margin: "0.5rem 0 0", paddingLeft: "1.1rem", fontSize: "0.85rem", color: "#334155" }}>
            <li>Commentaires refusés (hyp. {retention.hypotheses?.rejectedCommentsDays} j) : {retention.candidates?.rejectedComments ?? 0}</li>
            <li>Signalements traités (hyp. {retention.hypotheses?.treatedReportsAndLogsMonths} mois) : {retention.candidates?.treatedOrdinaryReports ?? 0}</li>
            <li>Journaux de modération : {retention.candidates?.moderationLogs ?? 0}</li>
            <li>Dossiers illicites clôturés : {retention.candidates?.closedIllicitReports ?? 0}</li>
          </ul>
        </section>
      ) : null}
    </div>
  );
}
