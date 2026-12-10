"use client";

import Link from "next/link";
import { useState } from "react";
import { AccountActivityChart } from "@/components/accountDashboard/AccountActivityChart";
import { AccountChartExpandModal } from "@/components/accountDashboard/AccountChartExpandModal";
import {
  ACCOUNT_KPI_ICON_MAP,
  IconExpand,
} from "@/components/accountDashboard/AccountDashboardIcons";
import {
  ACCOUNT_DASHBOARD_ACCENT,
  formatFrNumber,
  formatFrPercent,
} from "@/lib/accountDashboard";

const ACCENT = ACCOUNT_DASHBOARD_ACCENT;

export function AccountKpiGrid({ summary }) {
  const cards = [
    {
      key: "events",
      label: "Événements",
      value: formatFrNumber(summary.totalEvents),
      Icon: ACCOUNT_KPI_ICON_MAP.events,
    },
    {
      key: "participants",
      label: "Participants cumulés",
      value: formatFrNumber(summary.totalParticipants),
      Icon: ACCOUNT_KPI_ICON_MAP.participants,
    },
    {
      key: "votes",
      label: "Votes enregistrés",
      value: formatFrNumber(summary.totalVotes),
      Icon: ACCOUNT_KPI_ICON_MAP.votes,
    },
    {
      key: "contacts",
      label: "Contacts collectés",
      value: formatFrNumber(summary.totalContacts),
      Icon: ACCOUNT_KPI_ICON_MAP.contacts,
    },
    {
      key: "participation",
      label: "Taux moyen de participation",
      value: formatFrPercent(summary.avgParticipationPct),
      Icon: ACCOUNT_KPI_ICON_MAP.participation,
    },
    {
      key: "collection",
      label: "Taux de collecte de contacts",
      value: formatFrPercent(summary.avgCollectionPct),
      Icon: ACCOUNT_KPI_ICON_MAP.collection,
    },
  ];
  return (
    <section className="av-dash-kpi-grid" aria-label="Indicateurs">
      {cards.map((card) => (
        <article key={card.key} className="av-dash-kpi">
          <div className="av-dash-kpi-icon" aria-hidden>
            <card.Icon />
          </div>
          <div>
            <p className="av-dash-kpi-label">{card.label}</p>
            <p className="av-dash-kpi-value">{card.value}</p>
          </div>
        </article>
      ))}
    </section>
  );
}

export function AccountTypeAnalysis({ rows, expandable = true }) {
  const [expanded, setExpanded] = useState(false);
  if (!rows?.length) {
    return <p className="av-dash-muted">Aucune donnée.</p>;
  }
  const body = (
    <div className="av-dash-types">
      <div className="av-dash-type-head" aria-hidden>
        <span />
        <span>Type</span>
        <span title="Cumul des participants uniques par événement pour ce type">
          Participants
        </span>
        <span title="Moyenne des taux de participation par question de ce type">
          Participation moy.
        </span>
      </div>
      {rows.map((r) => (
        <div key={r.type} className="av-dash-type-row">
          <span className="av-dash-type-icon" aria-hidden>
            <TypeGlyph type={r.type} />
          </span>
          <div className="av-dash-type-main">
            <strong>{r.label || r.type}</strong>
            <span className="av-dash-muted-sm">
              {formatFrNumber(r.questionsCount ?? 0)} question
              {(r.questionsCount ?? 0) > 1 ? "s" : ""} · {formatFrNumber(r.votes ?? 0)}{" "}
              vote{(r.votes ?? 0) > 1 ? "s" : ""}
            </span>
          </div>
          <span
            className="av-dash-type-count"
            title="Cumul participants uniques par événement et par type"
          >
            {formatFrNumber(r.participants ?? 0)}
          </span>
          <span
            className="av-dash-type-pct"
            title="Moyenne des taux question (participants question / participants événement)"
          >
            {formatFrPercent(r.avgParticipationPct)}
          </span>
        </div>
      ))}
    </div>
  );
  return (
    <div>
      {expandable ? (
        <div className="av-dash-activity-toolbar" style={{ marginBottom: "0.45rem" }}>
          <span className="av-dash-muted-sm" style={{ flex: 1 }}>
            Colonnes : participants du type · taux moyen de participation
          </span>
          <button
            type="button"
            className="av-dash-expand-btn"
            onClick={() => setExpanded(true)}
            aria-label="Agrandir l’analyse par type"
            title="Agrandir"
          >
            <IconExpand />
          </button>
        </div>
      ) : null}
      {body}
      <AccountChartExpandModal
        open={expanded}
        title="Analyse par type de question"
        onClose={() => setExpanded(false)}
      >
        <div className="av-dash-expand-chart">{body}</div>
      </AccountChartExpandModal>
    </div>
  );
}

function TypeGlyph({ type }) {
  const t = String(type || "");
  if (t === "single") {
    return (
      <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden>
        <circle cx="12" cy="12" r="7" fill="none" stroke="currentColor" strokeWidth="1.8" />
        <circle cx="12" cy="12" r="3.2" fill="currentColor" />
      </svg>
    );
  }
  if (t === "multiple") {
    return (
      <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden>
        <rect x="4" y="4" width="16" height="16" rx="3" fill="none" stroke="currentColor" strokeWidth="1.8" />
        <path d="M8 12.2 10.4 14.6 16 9" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
    );
  }
  if (t === "quiz") {
    return (
      <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden>
        <path d="M12 3.5 14.2 9.2 20 9.6 15.6 13.5 17 19.2 12 16.2 7 19.2 8.4 13.5 4 9.6 9.8 9.2Z" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
      </svg>
    );
  }
  if (t === "lead") {
    return (
      <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden>
        <path d="M5 6h14M5 12h14M5 18h9" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
    );
  }
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden>
      <path d="M12 4.5 14 10h5.5L15.5 13.5 17.2 19 12 15.8 6.8 19 8.5 13.5 4.5 10H10Z" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
    </svg>
  );
}

export function AccountEventsComparison({
  events,
  isMobile,
  showActions = true,
}) {
  if (!isMobile) {
    return (
      <div className="av-dash-table-scroll">
        <table>
          <thead>
            <tr>
              <th>Événement</th>
              <th>Date</th>
              <th>Questions</th>
              <th>Participants</th>
              <th>Votes</th>
              <th>Contacts</th>
              <th>Participation</th>
              <th>Collecte</th>
              {showActions ? <th>Actions</th> : null}
            </tr>
          </thead>
          <tbody>
            {events.map((e) => (
              <tr key={e.id}>
                <td>
                  <span className="av-dash-strong">{e.title}</span>
                </td>
                <td>{new Date(e.createdAt).toLocaleDateString("fr-FR")}</td>
                <td>{e.pollCount}</td>
                <td>{formatFrNumber(e.participants)}</td>
                <td>{formatFrNumber(e.voteCount)}</td>
                <td>{formatFrNumber(e.contactsCount)}</td>
                <td>{formatFrPercent(e.participationPct)}</td>
                <td>{formatFrPercent(e.collectionPct)}</td>
                {showActions ? (
                  <td>
                    <Link
                      href={`/admin/event/${encodeURIComponent(e.id)}/analytics`}
                      className="av-dash-row-action"
                    >
                      Voir les statistiques
                    </Link>
                  </td>
                ) : null}
              </tr>
            ))}
            {events.length === 0 ? (
              <tr>
                <td colSpan={showActions ? 9 : 8}>
                  Aucun événement hors mode TEST dans ce périmètre.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
    );
  }

  return (
    <div className="av-dash-mobile-list">
      {events.map((e) => (
        <article key={e.id} className="av-dash-mobile-card">
          <p className="av-dash-strong">{e.title}</p>
          <p className="av-dash-muted-sm">
            {new Date(e.createdAt).toLocaleDateString("fr-FR")} · {e.pollCount} questions
          </p>
          <div className="av-dash-mini-grid">
            <MiniStat label="Participants" value={formatFrNumber(e.participants)} />
            <MiniStat label="Votes" value={formatFrNumber(e.voteCount)} />
            <MiniStat label="Contacts" value={formatFrNumber(e.contactsCount)} />
            <MiniStat label="Participation" value={formatFrPercent(e.participationPct)} />
          </div>
          {showActions ? (
            <Link
              href={`/admin/event/${encodeURIComponent(e.id)}/analytics`}
              className="av-dash-row-action av-dash-row-action-block"
            >
              Voir les statistiques
            </Link>
          ) : null}
        </article>
      ))}
      {events.length === 0 ? (
        <p className="av-dash-muted">Aucun événement hors mode TEST dans ce périmètre.</p>
      ) : null}
    </div>
  );
}

function MiniStat({ label, value }) {
  return (
    <div className="av-dash-mini">
      <p>{label}</p>
      <strong>{value}</strong>
    </div>
  );
}

export function AccountDashboardInsights({
  summary,
  activityEvolution,
  activityGranularity,
  questionTypeAnalysis,
  events,
  isMobile,
  showEventActions = true,
  expandableCharts = true,
}) {
  return (
    <>
      <AccountKpiGrid summary={summary} />
      <section
        className="av-dash-charts"
        style={{ gridTemplateColumns: isMobile ? "1fr" : "1.35fr 1fr" }}
      >
        <article className="av-dash-card">
          <h2 className="av-dash-card-title">Évolution de l&apos;activité</h2>
          <p className="av-dash-card-sub">
            Participants, votes et contacts collectés dans le temps
            {activityGranularity === "day" ? " (par jour)" : " (par mois)"}.
          </p>
          <AccountActivityChart
            rows={activityEvolution}
            granularity={activityGranularity}
            expandable={expandableCharts}
          />
        </article>
        <article className="av-dash-card">
          <h2 className="av-dash-card-title">Analyse par type de question</h2>
          <p className="av-dash-card-sub">
            Répartition des questions et taux de participation moyen par type.
          </p>
          <AccountTypeAnalysis rows={questionTypeAnalysis} expandable={expandableCharts} />
        </article>
      </section>
      <section className="av-dash-card av-dash-table-card">
        <h2 className="av-dash-card-title">Comparaison des événements</h2>
        <p className="av-dash-card-sub">
          Classement par participation moyenne
          {showEventActions
            ? ". Accédez aux statistiques détaillées de chaque événement."
            : " (lecture seule)."}
        </p>
        <AccountEventsComparison
          events={events}
          isMobile={isMobile}
          showActions={showEventActions}
        />
      </section>
    </>
  );
}

export function accountDashboardCss(maxWidth, padding) {
  return `
  .av-dash {
    width: 100%;
    max-width: ${maxWidth};
    margin: 0 auto;
    padding: ${padding};
    box-sizing: border-box;
    font-family: "Segoe UI", "Helvetica Neue", ui-sans-serif, system-ui, sans-serif;
    background:
      radial-gradient(1200px 480px at 8% -10%, rgba(124, 58, 237, 0.10), transparent 60%),
      radial-gradient(900px 420px at 100% 0%, rgba(139, 92, 246, 0.08), transparent 55%),
      linear-gradient(180deg, #faf8ff 0%, #f8fafc 42%, #f1f5f9 100%);
    min-height: 100%;
    overflow-x: clip;
  }
  .av-dash-back {
    font-size: 0.86rem; font-weight: 600; color: #64748b; text-decoration: none;
  }
  .av-dash-back:hover { text-decoration: underline; color: ${ACCENT}; }
  .av-dash-header-actions { position: relative; }
  .av-dash-export {
    display: inline-flex; align-items: center; justify-content: center;
    min-height: 40px; padding: 0.5rem 0.95rem; border-radius: 10px;
    border: 1px solid #c4b5fd; background: linear-gradient(180deg, #8b5cf6 0%, #7c3aed 100%);
    color: #fff; font-weight: 700; font-size: 0.875rem; cursor: pointer;
    box-shadow: 0 8px 18px rgba(124, 58, 237, 0.22);
  }
  .av-dash-export:disabled { opacity: 0.55; cursor: not-allowed; box-shadow: none; }
  .av-dash-export-menu {
    position: absolute; right: 0; top: calc(100% + 6px); z-index: 20;
    min-width: 260px; padding: 0.35rem; border-radius: 12px;
    border: 1px solid #e9e0ff; background: #fff;
    box-shadow: 0 14px 32px rgba(15, 23, 42, 0.12);
    display: grid; gap: 0.15rem;
  }
  .av-dash-export-group {
    padding: 0.35rem 0; border-bottom: 1px solid #ede9fe;
  }
  .av-dash-export-group:last-child { border-bottom: 0; }
  .av-dash-export-group-title {
    margin: 0; padding: 0.35rem 0.85rem 0.15rem;
    font-size: 0.72rem; font-weight: 700; letter-spacing: 0.02em;
    text-transform: uppercase; color: ${ACCENT};
  }
  .av-dash-export-menu button {
    display: block; width: 100%; text-align: left; border: 0; background: transparent;
    padding: 0.55rem 0.65rem; border-radius: 8px; cursor: pointer;
    color: #1e1b4b; font-size: 0.875rem; font-weight: 650;
  }
  .av-dash-export-menu button:hover:not(:disabled) {
    background: #f5f3ff; color: ${ACCENT};
  }
  .av-dash-export-menu button:disabled { opacity: 0.5; cursor: not-allowed; }
  .av-dash-filters {
    display: flex; flex-wrap: wrap; gap: 0.75rem; align-items: end;
    background: rgba(255,255,255,0.94); border: 1px solid #e9e0ff; border-radius: 14px;
    padding: 0.85rem 1rem; margin-bottom: 1rem;
  }
  .av-dash-filters-toggle {
    display: none; width: 100%; min-height: 40px; border-radius: 10px;
    border: 1px solid #ddd6fe; background: #fff; color: #5b21b6;
    font-weight: 750; font-size: 0.84rem; cursor: pointer;
    align-items: center; justify-content: space-between; padding: 0.45rem 0.75rem;
  }
  .av-dash-filter-badge {
    display: inline-flex; min-width: 1.35rem; height: 1.35rem; border-radius: 999px;
    align-items: center; justify-content: center; background: ${ACCENT}; color: #fff;
    font-size: 0.72rem; font-weight: 800; padding: 0 0.35rem;
  }
  .av-dash-filters-body { display: flex; flex-wrap: wrap; gap: 0.75rem; align-items: end; width: 100%; }
  .av-dash-field { display: grid; gap: 0.3rem; min-width: 0; flex: 1 1 180px; }
  .av-dash-field span { font-size: 0.72rem; font-weight: 700; color: #475569; }
  .av-dash-field select {
    min-height: 40px; padding: 0.4rem 0.55rem; border-radius: 9px;
    border: 1px solid #cbd5e1; font-size: 0.84rem; background: #fff; width: 100%;
    max-width: 100%; box-sizing: border-box;
  }
  .av-dash-ghost {
    padding: 0.45rem 0.75rem; min-height: 40px; font-size: 0.82rem; font-weight: 700;
    border-radius: 10px; border: 1px solid #e2e8f0; background: #fff;
    color: #334155; cursor: pointer; text-decoration: none;
    display: inline-flex; align-items: center; justify-content: center;
  }
  .av-dash-ghost:disabled { opacity: 0.5; cursor: not-allowed; }
  .av-dash-danger { border-color: #fecaca; color: #b91c1c; margin-left: auto; }
  .av-dash-kpi-grid {
    display: grid; gap: 12px; grid-template-columns: repeat(3, minmax(0, 1fr));
    margin-bottom: 1rem;
  }
  .av-dash-kpi {
    display: flex; gap: 0.75rem; align-items: center;
    background: rgba(255,255,255,0.92); border: 1px solid #e9e0ff; border-radius: 14px;
    padding: 0.95rem 1rem; min-width: 0;
  }
  .av-dash-kpi-icon {
    width: 42px; height: 42px; border-radius: 12px; flex: 0 0 auto;
    display: grid; place-items: center; background: #f5f3ff; color: ${ACCENT};
  }
  .av-dash-kpi-label {
    margin: 0 0 0.2rem; font-size: 0.7rem; font-weight: 800; letter-spacing: 0.04em;
    text-transform: uppercase; color: #64748b;
  }
  .av-dash-kpi-value {
    margin: 0; color: #1e1b4b; font-size: clamp(1.25rem, 2.2vw, 1.85rem);
    font-weight: 800; letter-spacing: -0.03em; line-height: 1.1;
  }
  .av-dash-charts { display: grid; gap: 0.85rem; margin-bottom: 1rem; }
  .av-dash-card {
    background: rgba(255,255,255,0.96); border: 1px solid #e9e0ff; border-radius: 14px;
    padding: 1rem 1.05rem; min-width: 0;
  }
  .av-dash-card-title {
    margin: 0 0 0.25rem; color: #0f172a; font-size: 1rem; font-weight: 800;
  }
  .av-dash-card-sub {
    margin: 0 0 0.85rem; color: #64748b; font-size: 0.82rem; font-weight: 600;
  }
  .av-dash-activity-toolbar {
    display: flex; align-items: flex-start; justify-content: space-between; gap: 0.5rem;
  }
  .av-dash-expand-btn {
    width: 36px; height: 36px; border-radius: 9px; border: 1px solid #e2e8f0;
    background: #fff; color: ${ACCENT}; display: grid; place-items: center; cursor: pointer;
    flex: 0 0 auto;
  }
  .av-dash-legend {
    display: flex; flex-wrap: wrap; gap: 0.45rem; margin-bottom: 0.55rem;
    font-size: 0.74rem; font-weight: 700; color: #475569;
  }
  .av-dash-legend-btn {
    display: inline-flex; align-items: center; gap: 0.3rem;
    border: 1px solid #e2e8f0; background: #fff; border-radius: 999px;
    padding: 0.28rem 0.55rem; cursor: pointer; color: #64748b; font-weight: 700;
  }
  .av-dash-legend-btn.is-on { color: #334155; border-color: #ddd6fe; background: #faf5ff; }
  .av-dash-legend-btn i, .av-dash-legend i {
    display: inline-block; width: 10px; height: 10px; border-radius: 3px;
  }
  .av-dash-activity-frame {
    position: relative; width: 100%; overflow: hidden; touch-action: pan-y;
  }
  .av-dash-activity-svg { width: 100%; height: 100%; display: block; }
  .av-dash-tick { fill: #64748b; font-size: 11px; font-weight: 650; }
  .av-dash-tick-x { font-size: 10.5px; }
  .av-dash-tip {
    position: absolute; top: 8px; z-index: 2; min-width: 150px; max-width: 220px;
    background: #fff; border: 1px solid #e9e0ff; border-radius: 10px;
    box-shadow: 0 10px 24px rgba(15,23,42,0.12); padding: 0.45rem 0.55rem;
    pointer-events: none;
  }
  .av-dash-tip--center { transform: translateX(-50%); }
  .av-dash-tip--start { left: 8px; }
  .av-dash-tip--end { right: 8px; }
  .av-dash-tip-date {
    margin: 0 0 0.3rem; font-size: 0.72rem; font-weight: 800; color: #475569;
    text-transform: capitalize;
  }
  .av-dash-tip ul { list-style: none; margin: 0; padding: 0; display: grid; gap: 0.2rem; }
  .av-dash-tip li {
    display: grid; grid-template-columns: 10px 1fr auto; gap: 0.35rem; align-items: center;
    font-size: 0.74rem; color: #334155; font-weight: 650;
  }
  .av-dash-tip-swatch { width: 10px; height: 10px; border-radius: 3px; }
  .av-dash-types { display: grid; gap: 0.45rem; }
  .av-dash-type-head, .av-dash-type-row {
    display: grid; grid-template-columns: 28px minmax(0, 1fr) auto auto; gap: 0.55rem; align-items: center;
  }
  .av-dash-type-head {
    padding: 0 0.6rem; font-size: 0.68rem; font-weight: 800; color: #64748b;
    text-transform: uppercase; letter-spacing: 0.03em;
  }
  .av-dash-type-row {
    padding: 0.55rem 0.6rem; border: 1px solid #ede9fe; border-radius: 10px;
  }
  .av-dash-type-icon {
    width: 28px; height: 28px; border-radius: 8px; display: grid; place-items: center;
    background: #f5f3ff; color: ${ACCENT};
  }
  .av-dash-type-main { min-width: 0; display: grid; gap: 0.1rem; }
  .av-dash-type-row strong { font-size: 0.86rem; color: #1e1b4b; }
  .av-dash-type-count, .av-dash-type-pct {
    font-size: 0.8rem; font-weight: 800; color: #475569; text-align: right; white-space: nowrap;
  }
  .av-dash-type-pct { color: ${ACCENT}; min-width: 3.5rem; }
  .av-dash-table-card { margin-bottom: 1rem; overflow: hidden; }
  .av-dash-table-scroll { overflow-x: auto; -webkit-overflow-scrolling: touch; }
  .av-dash-table-card table { width: 100%; border-collapse: collapse; min-width: 920px; }
  .av-dash-table-card th {
    text-align: left; padding: 0.72rem 0.85rem; font-size: 0.7rem; font-weight: 800;
    color: #64748b; letter-spacing: 0.04em; text-transform: uppercase;
    border-bottom: 1px solid #e2e8f0; background: #f8fafc;
  }
  .av-dash-table-card td {
    padding: 0.7rem 0.85rem; font-size: 0.85rem; color: #0f172a;
    border-bottom: 1px solid #f1f5f9;
  }
  .av-dash-strong { font-weight: 750; color: #1e1b4b; }
  .av-dash-row-action {
    display: inline-flex; align-items: center; min-height: 34px; padding: 0.35rem 0.65rem;
    border-radius: 9px; border: 1px solid #ddd6fe; background: #faf5ff; color: #5b21b6;
    font-size: 0.78rem; font-weight: 750; text-decoration: none;
  }
  .av-dash-row-action:hover { background: #f3e8ff; }
  .av-dash-row-action-block { width: 100%; justify-content: center; margin-top: 0.55rem; }
  .av-dash-mobile-list { display: grid; gap: 0.65rem; }
  .av-dash-mobile-card {
    border: 1px solid #e9e0ff; border-radius: 12px; padding: 0.8rem; background: #fff;
  }
  .av-dash-mini-grid {
    display: grid; grid-template-columns: 1fr 1fr; gap: 0.4rem; margin: 0.5rem 0;
  }
  .av-dash-mini {
    border: 1px solid #ede9fe; border-radius: 8px; padding: 0.35rem 0.45rem; background: #fcfdff;
  }
  .av-dash-mini p { margin: 0 0 0.1rem; font-size: 0.68rem; color: #64748b; font-weight: 700; }
  .av-dash-mini strong { font-size: 0.84rem; color: #1e1b4b; }
  .av-dash-share {
    display: flex; flex-wrap: wrap; gap: 0.85rem; align-items: center; justify-content: space-between;
    background: #fff; border: 1px solid #e9e0ff; border-radius: 14px; padding: 1rem 1.1rem;
    margin-bottom: 0.75rem;
  }
  .av-dash-share-main { display: flex; gap: 0.75rem; align-items: flex-start; min-width: 0; flex: 1; }
  .av-dash-share-icon {
    width: 42px; height: 42px; border-radius: 12px; display: grid; place-items: center;
    background: #f5f3ff; color: ${ACCENT}; flex: 0 0 auto;
  }
  .av-dash-share-btn {
    min-height: 40px; padding: 0.5rem 0.9rem; border-radius: 10px;
    border: 1px solid #c4b5fd; background: #fff; color: ${ACCENT};
    font-weight: 750; font-size: 0.84rem; cursor: pointer; white-space: nowrap;
  }
  .av-dash-share-panel { margin-bottom: 1rem; }
  .av-dash-share-controls {
    display: grid; grid-template-columns: minmax(0, 1fr) auto auto; gap: 0.55rem;
    align-items: end; margin-bottom: 0.65rem;
  }
  .av-dash-share-controls .av-dash-field { flex: 1 1 auto; min-width: 0; }
  .av-dash-share-list-title {
    margin: 0.85rem 0 0.45rem; font-size: 0.86rem; font-weight: 800; color: #1e1b4b;
  }
  .av-dash-share-list { display: grid; gap: 0.45rem; }
  .av-dash-share-item {
    display: flex; flex-wrap: wrap; gap: 0.5rem; align-items: center;
    border: 1px solid #e2e8f0; border-radius: 10px; padding: 0.65rem 0.75rem;
  }
  .av-dash-share-meta {
    display: grid; gap: 0.2rem; flex: 1 1 220px; min-width: 0;
  }
  .av-dash-share-actions {
    display: flex; flex-wrap: wrap; gap: 0.4rem; align-items: center;
  }
  .av-dash-share-note {
    margin: 0.35rem 0 0; font-size: 0.78rem; color: #64748b; font-weight: 650;
  }
  .av-dash-share-toolbar {
    display: flex; flex-wrap: wrap; gap: 0.5rem; align-items: center;
    justify-content: space-between; margin: 0.85rem 0 0.45rem;
  }
  .av-dash-badge {
    font-size: 0.72rem; font-weight: 800; padding: 0.18rem 0.46rem; border-radius: 999px; border: 1px solid;
  }
  .av-dash-badge.is-active { color: #166534; background: #ecfdf5; border-color: #86efac; }
  .av-dash-badge.is-expired { color: #92400e; background: #fffbeb; border-color: #fde68a; }
  .av-dash-badge.is-revoked { color: #9f1239; background: #fff1f2; border-color: #fecdd3; }
  .av-dash-scope {
    display: flex; flex-wrap: wrap; gap: 0.45rem; margin-bottom: 0.85rem;
  }
  .av-dash-scope-chip {
    display: inline-flex; align-items: center; gap: 0.35rem;
    border: 1px solid #ddd6fe; background: #faf5ff; color: #5b21b6;
    border-radius: 999px; padding: 0.28rem 0.65rem; font-size: 0.78rem; font-weight: 750;
  }
  .av-dash-muted { color: #64748b; font-weight: 600; }
  .av-dash-muted-sm { margin: 0; color: #64748b; font-size: 0.78rem; font-weight: 650; }
  .av-dash-error { color: #b91c1c; font-weight: 700; margin: 0 0 0.75rem; }
  @media (max-width: 1100px) {
    .av-dash-kpi-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  }
  @media (max-width: 960px) {
    .av-dash-filters-toggle { display: inline-flex; margin-bottom: 0.55rem; }
    .av-dash-filters-body { display: none; }
    .av-dash-filters.is-open .av-dash-filters-body { display: flex; }
    .av-dash-share-controls { grid-template-columns: 1fr; }
  }
  @media (max-width: 720px) {
    .av-dash-kpi-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    .av-dash-kpi-value { font-size: 1.2rem; }
    .av-dash-filters { flex-direction: column; align-items: stretch; }
    .av-dash-field { min-width: 0; flex-basis: auto; }
    .av-dash-export, .av-dash-share-btn { width: 100%; }
    .av-dash-share { flex-direction: column; align-items: stretch; }
    .av-dash-share-item { flex-direction: column; align-items: stretch; }
    .av-dash-share-actions { width: 100%; }
  }
  /* Aligné « Mes contacts » : 1 colonne seulement sur écrans très étroits. */
  @media (max-width: 380px) {
    .av-dash-kpi-grid { grid-template-columns: 1fr; }
    .av-dash-type-head { display: none; }
    .av-dash-type-row {
      grid-template-columns: 28px minmax(0, 1fr);
      grid-template-areas: "icon main" "icon metrics";
    }
    .av-dash-type-icon { grid-area: icon; }
    .av-dash-type-main { grid-area: main; }
    .av-dash-type-count, .av-dash-type-pct {
      grid-column: 2; text-align: left; display: inline-block; margin-right: 0.75rem;
    }
  }
`;
}
