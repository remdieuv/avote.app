"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  CountHistoryChart,
  ResultBarsChart,
} from "@/components/minisite/MiniSiteResultsCharts";
import { ADMIN_CONTENT_PADDING } from "@/lib/adminLayout";
import { adminFetch, apiBaseBrowser } from "@/lib/config";
import { getEventUxState } from "@/lib/eventUxState";
import { historyGranularityLabelFr } from "@/lib/miniSiteHistoryGranularity";

const ACCENT = "#7c3aed";

const TABS = [
  { id: "overview", label: "Vue d'ensemble" },
  { id: "participation", label: "Participation" },
  { id: "results", label: "Résultats" },
  { id: "analysis", label: "Analyse" },
];

const TYPE_OPTIONS = [
  { value: "ALL", label: "Tous les types" },
  { value: "SINGLE", label: "Choix unique" },
  { value: "MULTIPLE", label: "Choix multiple" },
  { value: "LEAD", label: "Formulaire contact" },
  { value: "CONTEST", label: "Concours" },
  { value: "QUIZ", label: "Quiz" },
];

const STATUS_OPTIONS = [
  { value: "ALL", label: "Tous les états" },
  { value: "DRAFT", label: "Brouillon" },
  { value: "SCHEDULED", label: "Planifié" },
  { value: "ACTIVE", label: "Actif" },
  { value: "CLOSED", label: "Clôturé" },
  { value: "ARCHIVED", label: "Archivé" },
];

const LIVE_OPTIONS = [
  { value: "ALL", label: "Tous les états live" },
  { value: "WAITING", label: "En attente" },
  { value: "VOTING", label: "Vote ouvert" },
  { value: "RESULTS", label: "Résultats" },
  { value: "PAUSED", label: "Pause" },
  { value: "FINISHED", label: "Terminé" },
];

const TYPE_LABELS = {
  single: "Choix unique",
  multiple: "Choix multiple",
  lead: "Formulaire contact",
  contest: "Concours",
  quiz: "Quiz",
};

function mapApiError(body, status) {
  const code = String(body?.error || "").trim();
  const message = typeof body?.message === "string" ? body.message.trim() : "";
  if (code === "EVENT_ALREADY_ACTIVE") {
    return "Vous avez déjà un événement actif. Terminez-le avant d’en créer un nouveau.";
  }
  return message || code || `Erreur ${status}`;
}

function bucketMinutesToGranularity(bucketMinutes) {
  const n = Number(bucketMinutes) || 1;
  if (n >= 60) return "1h";
  if (n >= 15) return "15m";
  if (n >= 5) return "5m";
  return "1m";
}

function typeLabel(raw) {
  const key = String(raw || "").toLowerCase();
  return TYPE_LABELS[key] || (raw ? String(raw) : "Question");
}

const inputStyle = {
  width: "100%",
  border: "1px solid #ddd6fe",
  background: "#fff",
  borderRadius: "10px",
  minHeight: "42px",
  padding: "0.58rem 0.68rem",
  color: "#0f172a",
  fontSize: "0.86rem",
  fontWeight: 600,
  outline: "none",
};

export default function EventAnalyticsPage() {
  const params = useParams();
  const raw = params?.eventId;
  const eventId = typeof raw === "string" ? raw : Array.isArray(raw) ? raw[0] : null;

  const [tab, setTab] = useState("overview");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [data, setData] = useState(null);
  const [isMobile, setIsMobile] = useState(false);
  const [analysisLoading, setAnalysisLoading] = useState(false);
  const [analysisError, setAnalysisError] = useState(null);
  const [analysisData, setAnalysisData] = useState(null);
  const [filterFrom, setFilterFrom] = useState("");
  const [filterTo, setFilterTo] = useState("");
  const [filterPollId, setFilterPollId] = useState("ALL");
  const [filterType, setFilterType] = useState("ALL");
  const [filterStatus, setFilterStatus] = useState("ALL");
  const [filterLiveState, setFilterLiveState] = useState("ALL");
  const [underThresholdPct, setUnderThresholdPct] = useState("30");
  const [topThresholdPct, setTopThresholdPct] = useState("60");
  const [exportOpen, setExportOpen] = useState(false);
  const exportRef = useRef(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const m = window.matchMedia("(max-width: 920px)");
    const apply = () => setIsMobile(m.matches);
    apply();
    m.addEventListener("change", apply);
    return () => m.removeEventListener("change", apply);
  }, []);

  useEffect(() => {
    if (!exportOpen) return undefined;
    const onDoc = (e) => {
      if (!exportRef.current?.contains(e.target)) setExportOpen(false);
    };
    const onKey = (e) => {
      if (e.key === "Escape") setExportOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onKey);
    };
  }, [exportOpen]);

  useEffect(() => {
    if (!eventId) return;
    let cancelled = false;
    (async () => {
      setLoading(true);
      setAnalysisLoading(true);
      setError(null);
      setAnalysisError(null);
      try {
        const [res1, res2] = await Promise.all([
          adminFetch(`${apiBaseBrowser()}/events/${eventId}/analytics`),
          adminFetch(`${apiBaseBrowser()}/events/${eventId}/analytics/v2`),
        ]);
        const [body1, body2] = await Promise.all([
          res1.json().catch(() => ({})),
          res2.json().catch(() => ({})),
        ]);
        if (cancelled) return;
        if (!res1.ok) throw new Error(mapApiError(body1, res1.status));
        setData(body1);
        if (!res2.ok) {
          setAnalysisData(null);
          setAnalysisError(mapApiError(body2, res2.status));
        } else {
          setAnalysisData(body2);
        }
      } catch (e) {
        if (cancelled) return;
        setData(null);
        setError(e.message || "Chargement impossible.");
      } finally {
        if (!cancelled) {
          setLoading(false);
          setAnalysisLoading(false);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [eventId]);

  useEffect(() => {
    if (!eventId) return;
    const paramsQs = new URLSearchParams();
    if (filterFrom) paramsQs.set("from", `${filterFrom}T00:00:00.000Z`);
    if (filterTo) paramsQs.set("to", `${filterTo}T23:59:59.999Z`);
    if (filterPollId && filterPollId !== "ALL") paramsQs.set("pollId", filterPollId);
    if (filterType && filterType !== "ALL") paramsQs.set("type", filterType);
    if (filterStatus && filterStatus !== "ALL") paramsQs.set("status", filterStatus);
    if (filterLiveState && filterLiveState !== "ALL") paramsQs.set("liveState", filterLiveState);
    if (underThresholdPct) paramsQs.set("underThresholdPct", underThresholdPct);
    if (topThresholdPct) paramsQs.set("topThresholdPct", topThresholdPct);
    const qs = paramsQs.toString();
    const filtersIdle =
      !filterFrom &&
      !filterTo &&
      (!filterPollId || filterPollId === "ALL") &&
      (!filterType || filterType === "ALL") &&
      (!filterStatus || filterStatus === "ALL") &&
      (!filterLiveState || filterLiveState === "ALL") &&
      (underThresholdPct === "30" || underThresholdPct === "") &&
      (topThresholdPct === "60" || topThresholdPct === "");
    if (filtersIdle) return undefined;

    let cancelled = false;
    const timer = window.setTimeout(() => {
      (async () => {
        setAnalysisLoading(true);
        setAnalysisError(null);
        try {
          const res = await adminFetch(
            `${apiBaseBrowser()}/events/${eventId}/analytics/v2${qs ? `?${qs}` : ""}`,
          );
          const body = await res.json().catch(() => ({}));
          if (cancelled) return;
          if (!res.ok) throw new Error(mapApiError(body, res.status));
          setAnalysisData(body);
        } catch (e) {
          if (cancelled) return;
          setAnalysisData(null);
          setAnalysisError(e.message || "Chargement de l’analyse impossible.");
        } finally {
          if (!cancelled) setAnalysisLoading(false);
        }
      })();
    }, 280);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [
    eventId,
    filterFrom,
    filterLiveState,
    filterPollId,
    filterStatus,
    filterTo,
    filterType,
    topThresholdPct,
    underThresholdPct,
  ]);

  const summary = data?.summary ?? {};
  const questions = useMemo(
    () => (Array.isArray(data?.questions) ? data.questions : []),
    [data],
  );
  const analysisQuestions = Array.isArray(analysisData?.availableFilters?.questions)
    ? analysisData.availableFilters.questions
    : [];

  const liveState =
    analysisData?.event?.liveState || data?.event?.liveState || null;
  const ux = getEventUxState({ liveState: liveState || "WAITING" });

  const timelineSeries = Array.isArray(analysisData?.timeline?.series)
    ? analysisData.timeline.series
    : [];
  const timelineGranularity = bucketMinutesToGranularity(
    analysisData?.timeline?.bucketMinutes,
  );
  const funnel = Array.isArray(analysisData?.funnel) ? analysisData.funnel : [];
  const segments = Array.isArray(analysisData?.segments) ? analysisData.segments : [];
  const lowParticipation = Array.isArray(analysisData?.insights?.underperforming)
    ? analysisData.insights.underperforming
    : [];
  const highParticipation = Array.isArray(analysisData?.insights?.topEngagement)
    ? analysisData.insights.topEngagement
    : [];

  const exportResultsHref = eventId
    ? `${apiBaseBrowser()}/events/${encodeURIComponent(eventId)}/analytics/export.csv`
    : "#";
  const exportAnalysisHref = eventId
    ? `${apiBaseBrowser()}/events/${encodeURIComponent(eventId)}/analytics/v2/export.csv?${new URLSearchParams(
        {
          ...(filterFrom ? { from: `${filterFrom}T00:00:00.000Z` } : {}),
          ...(filterTo ? { to: `${filterTo}T23:59:59.999Z` } : {}),
          ...(filterPollId !== "ALL" ? { pollId: filterPollId } : {}),
          ...(filterType !== "ALL" ? { type: filterType } : {}),
          ...(filterStatus !== "ALL" ? { status: filterStatus } : {}),
          ...(filterLiveState !== "ALL" ? { liveState: filterLiveState } : {}),
          ...(underThresholdPct ? { underThresholdPct } : {}),
          ...(topThresholdPct ? { topThresholdPct } : {}),
        },
      ).toString()}`
    : "#";

  const resetFilters = () => {
    setFilterFrom("");
    setFilterTo("");
    setFilterPollId("ALL");
    setFilterType("ALL");
    setFilterStatus("ALL");
    setFilterLiveState("ALL");
    setUnderThresholdPct("30");
    setTopThresholdPct("60");
  };

  return (
    <div
      className="av-analytics"
      style={{
        width: "100%",
        maxWidth: "100%",
        margin: 0,
        padding: ADMIN_CONTENT_PADDING,
        boxSizing: "border-box",
        fontFamily: '"Segoe UI", "Helvetica Neue", ui-sans-serif, system-ui, sans-serif',
        background:
          "radial-gradient(1200px 480px at 8% -10%, rgba(124, 58, 237, 0.10), transparent 60%), radial-gradient(900px 420px at 100% 0%, rgba(139, 92, 246, 0.08), transparent 55%), linear-gradient(180deg, #faf8ff 0%, #f8fafc 42%, #f1f5f9 100%)",
        minHeight: "100%",
      }}
    >
      <header className="av-analytics-header">
        <div className="av-analytics-header-top">
          <Link
            href={`/admin/event/${encodeURIComponent(eventId || "")}`}
            className="av-analytics-back"
          >
            ← Administration de l’événement
          </Link>
          <div className="av-analytics-header-actions" ref={exportRef}>
            <button
              type="button"
              className="av-analytics-export"
              aria-expanded={exportOpen}
              aria-haspopup="menu"
              onClick={() => setExportOpen((v) => !v)}
              disabled={!eventId}
            >
              Exporter
              <span aria-hidden style={{ marginLeft: "0.35rem" }}>
                ▾
              </span>
            </button>
            {exportOpen ? (
              <div className="av-analytics-export-menu" role="menu">
                <a
                  role="menuitem"
                  href={exportResultsHref}
                  onClick={() => setExportOpen(false)}
                >
                  Résultats (CSV)
                </a>
                <a
                  role="menuitem"
                  href={exportAnalysisHref}
                  onClick={() => setExportOpen(false)}
                >
                  Analyse filtrée (CSV)
                </a>
              </div>
            ) : null}
          </div>
        </div>

        <div className="av-analytics-title-row">
          <div style={{ minWidth: 0, flex: 1 }}>
            <p className="av-analytics-kicker">Statistiques</p>
            <h1 className="av-analytics-title">
              {data?.event?.title || "Événement"}
            </h1>
          </div>
          <span
            className="av-analytics-status"
            style={{
              background: ux.color.bg,
              color: ux.color.color,
              borderColor: ux.color.border,
            }}
          >
            {ux.label}
          </span>
        </div>

        <nav className="av-analytics-tabs" aria-label="Sections statistiques">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              className={`av-analytics-tab${tab === t.id ? " is-active" : ""}`}
              aria-current={tab === t.id ? "page" : undefined}
              onClick={() => setTab(t.id)}
            >
              {t.label}
            </button>
          ))}
        </nav>
      </header>

      {loading ? <p className="av-analytics-muted">Chargement…</p> : null}
      {error ? (
        <p role="alert" className="av-analytics-error">
          {error}
        </p>
      ) : null}

      {!loading && !error ? (
        <>
          {tab === "overview" ? (
            <OverviewTab
              summary={summary}
              questions={questions}
              timelineSeries={timelineSeries}
              timelineGranularity={timelineGranularity}
              analysisLoading={analysisLoading}
              isMobile={isMobile}
              onOpenResults={() => setTab("results")}
            />
          ) : null}
          {tab === "participation" ? (
            <ParticipationTab
              timelineSeries={timelineSeries}
              timelineGranularity={timelineGranularity}
              funnel={funnel}
              segments={segments}
              analysisLoading={analysisLoading}
              analysisError={analysisError}
            />
          ) : null}
          {tab === "results" ? (
            <ResultsTab questions={questions} isMobile={isMobile} />
          ) : null}
          {tab === "analysis" ? (
            <AnalysisTab
              analysisLoading={analysisLoading}
              analysisError={analysisError}
              analysisQuestions={analysisQuestions}
              filterFrom={filterFrom}
              setFilterFrom={setFilterFrom}
              filterTo={filterTo}
              setFilterTo={setFilterTo}
              filterPollId={filterPollId}
              setFilterPollId={setFilterPollId}
              filterType={filterType}
              setFilterType={setFilterType}
              filterStatus={filterStatus}
              setFilterStatus={setFilterStatus}
              filterLiveState={filterLiveState}
              setFilterLiveState={setFilterLiveState}
              underThresholdPct={underThresholdPct}
              setUnderThresholdPct={setUnderThresholdPct}
              topThresholdPct={topThresholdPct}
              setTopThresholdPct={setTopThresholdPct}
              resetFilters={resetFilters}
              timelineSeries={timelineSeries}
              timelineGranularity={timelineGranularity}
              funnel={funnel}
              segments={segments}
              lowParticipation={lowParticipation}
              highParticipation={highParticipation}
            />
          ) : null}
        </>
      ) : null}

      <style>{`
        .av-analytics-header { margin-bottom: 1.15rem; }
        .av-analytics-header-top {
          display: flex; align-items: center; justify-content: space-between;
          gap: 0.75rem; flex-wrap: wrap; margin-bottom: 0.85rem;
        }
        .av-analytics-back {
          font-size: 0.86rem; font-weight: 650; color: #64748b; text-decoration: none;
        }
        .av-analytics-back:hover { color: ${ACCENT}; }
        .av-analytics-header-actions { position: relative; }
        .av-analytics-export {
          display: inline-flex; align-items: center; justify-content: center;
          min-height: 40px; padding: 0.5rem 0.95rem; border-radius: 10px;
          border: 1px solid #c4b5fd; background: linear-gradient(180deg, #8b5cf6 0%, #7c3aed 100%);
          color: #fff; font-weight: 700; font-size: 0.84rem; cursor: pointer;
          box-shadow: 0 8px 18px rgba(124, 58, 237, 0.22);
        }
        .av-analytics-export:disabled { opacity: 0.55; cursor: not-allowed; }
        .av-analytics-export-menu {
          position: absolute; right: 0; top: calc(100% + 6px); z-index: 20;
          min-width: 220px; padding: 0.35rem; border-radius: 12px;
          border: 1px solid #e9e0ff; background: #fff;
          box-shadow: 0 14px 32px rgba(15, 23, 42, 0.12);
          display: grid; gap: 0.15rem;
        }
        .av-analytics-export-menu a {
          display: block; padding: 0.55rem 0.65rem; border-radius: 8px;
          color: #1e1b4b; font-size: 0.82rem; font-weight: 650; text-decoration: none;
        }
        .av-analytics-export-menu a:hover { background: #f5f3ff; color: ${ACCENT}; }
        .av-analytics-title-row {
          display: flex; align-items: flex-start; justify-content: space-between;
          gap: 0.85rem; flex-wrap: wrap; margin-bottom: 1rem;
        }
        .av-analytics-kicker {
          margin: 0 0 0.28rem; font-size: 0.72rem; font-weight: 800;
          letter-spacing: 0.08em; text-transform: uppercase; color: #7c3aed;
        }
        .av-analytics-title {
          margin: 0; font-size: clamp(1.45rem, 3vw, 2rem); line-height: 1.15;
          font-weight: 800; letter-spacing: -0.03em; color: #1e1b4b;
          overflow-wrap: anywhere;
        }
        .av-analytics-status {
          display: inline-flex; align-items: center; min-height: 32px;
          padding: 0.28rem 0.72rem; border-radius: 999px; border: 1px solid;
          font-size: 0.78rem; font-weight: 750; white-space: nowrap;
        }
        .av-analytics-tabs {
          display: flex; gap: 0.35rem; flex-wrap: wrap;
          padding: 0.28rem; border-radius: 14px; background: rgba(255,255,255,0.78);
          border: 1px solid #e9e0ff; width: fit-content; max-width: 100%;
        }
        .av-analytics-tab {
          border: 0; background: transparent; color: #64748b; cursor: pointer;
          min-height: 38px; padding: 0.45rem 0.9rem; border-radius: 10px;
          font-size: 0.84rem; font-weight: 700;
        }
        .av-analytics-tab:hover { color: #4c1d95; background: #f5f3ff; }
        .av-analytics-tab.is-active {
          color: #fff; background: linear-gradient(180deg, #8b5cf6 0%, #7c3aed 100%);
          box-shadow: 0 6px 14px rgba(124, 58, 237, 0.2);
        }
        .av-analytics-muted { color: #64748b; font-weight: 600; }
        .av-analytics-error { color: #b91c1c; font-weight: 700; }
        .av-analytics-grid-kpi {
          display: grid; gap: 0.85rem;
          grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
          margin-bottom: 1rem;
        }
        .av-analytics-card {
          background: #fff; border: 1px solid #e9e0ff; border-radius: 16px;
          box-shadow: 0 10px 28px rgba(76, 29, 149, 0.05);
        }
        .av-analytics-card-pad { padding: 0.95rem 1.05rem; }
        .av-analytics-section-title {
          margin: 0 0 0.7rem; color: #1e1b4b; font-size: 0.95rem; font-weight: 800;
        }
        .av-analytics-section-sub {
          margin: -0.35rem 0 0.75rem; color: #64748b; font-size: 0.8rem; font-weight: 600;
        }
        .av-analytics-stack { display: grid; gap: 0.95rem; }
        .av-analytics-two {
          display: grid; gap: 0.9rem;
          grid-template-columns: ${isMobile ? "1fr" : "1.2fr 1fr"};
        }
        @media (max-width: 920px) {
          .av-analytics-tabs { width: 100%; }
          .av-analytics-tab { flex: 1 1 auto; text-align: center; }
        }
      `}</style>
    </div>
  );
}

function OverviewTab({
  summary,
  questions,
  timelineSeries,
  timelineGranularity,
  analysisLoading,
  isMobile,
  onOpenResults,
}) {
  const topQuestions = [...questions]
    .sort((a, b) => (b.responseRatePct || 0) - (a.responseRatePct || 0))
    .slice(0, 5);

  return (
    <div className="av-analytics-stack">
      <section className="av-analytics-grid-kpi">
        <Kpi label="Participants uniques" value={summary.participantsUnique ?? 0} />
        <Kpi label="Votes totaux" value={summary.totalVotes ?? 0} />
        <Kpi label="Questions" value={summary.questionsCount ?? 0} />
        <Kpi
          label="Taux moyen de participation"
          value={`${Number(summary.avgResponseRatePct ?? 0).toLocaleString("fr-FR")} %`}
        />
      </section>

      <section className="av-analytics-card av-analytics-card-pad">
        <h2 className="av-analytics-section-title">Activité dans le temps</h2>
        <p className="av-analytics-section-sub">
          Granularité automatique : {historyGranularityLabelFr(timelineGranularity)}
        </p>
        {analysisLoading && timelineSeries.length === 0 ? (
          <p className="av-analytics-muted">Chargement du graphique…</p>
        ) : (
          <CountHistoryChart
            points={timelineSeries}
            accent={ACCENT}
            granularity={timelineGranularity}
            title="Votes par période"
            seriesLabel="Votes"
          />
        )}
      </section>

      <section className="av-analytics-card av-analytics-card-pad">
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "0.6rem",
            flexWrap: "wrap",
            marginBottom: "0.55rem",
          }}
        >
          <h2 className="av-analytics-section-title" style={{ margin: 0 }}>
            Aperçu des questions
          </h2>
          <button
            type="button"
            onClick={onOpenResults}
            style={{
              border: "1px solid #ddd6fe",
              background: "#f5f3ff",
              color: "#5b21b6",
              borderRadius: "9px",
              padding: "0.35rem 0.65rem",
              fontSize: "0.78rem",
              fontWeight: 700,
              cursor: "pointer",
            }}
          >
            Voir tous les résultats
          </button>
        </div>
        {isMobile ? (
          <MobileQuestions questions={topQuestions.length ? topQuestions : questions} compact />
        ) : (
          <QuestionsTable questions={topQuestions.length ? topQuestions : questions} />
        )}
      </section>
    </div>
  );
}

function ParticipationTab({
  timelineSeries,
  timelineGranularity,
  funnel,
  segments,
  analysisLoading,
  analysisError,
}) {
  return (
    <div className="av-analytics-stack">
      {analysisError ? <p className="av-analytics-error">{analysisError}</p> : null}
      <section className="av-analytics-card av-analytics-card-pad">
        <h2 className="av-analytics-section-title">Courbe de participation</h2>
        <p className="av-analytics-section-sub">
          Granularité automatique : {historyGranularityLabelFr(timelineGranularity)} · les
          périodes sans vote restent visibles
        </p>
        {analysisLoading && timelineSeries.length === 0 ? (
          <p className="av-analytics-muted">Chargement…</p>
        ) : (
          <CountHistoryChart
            points={timelineSeries}
            accent={ACCENT}
            granularity={timelineGranularity}
            title="Votes dans le temps"
            seriesLabel="Votes"
          />
        )}
      </section>

      <section className="av-analytics-two">
        <div className="av-analytics-card av-analytics-card-pad">
          <h2 className="av-analytics-section-title">Participation par question</h2>
          <p className="av-analytics-section-sub">
            Nombre de participants distincts ayant répondu à chaque question
          </p>
          <ParticipationByQuestion rows={funnel} />
        </div>
        <div className="av-analytics-card av-analytics-card-pad">
          <h2 className="av-analytics-section-title">Répartition par type</h2>
          <p className="av-analytics-section-sub">
            Moyenne de participation selon le type de question
          </p>
          <SegmentsList rows={segments} />
        </div>
      </section>
    </div>
  );
}

function ResultsTab({ questions, isMobile }) {
  if (!questions.length) {
    return (
      <section className="av-analytics-card av-analytics-card-pad">
        <p className="av-analytics-muted" style={{ margin: 0, textAlign: "center" }}>
          Aucune donnée de vote disponible pour cet événement.
        </p>
      </section>
    );
  }

  return (
    <div className="av-analytics-stack">
      {questions.map((q, idx) => {
        const options = Array.isArray(q.options)
          ? q.options.map((o) => ({
              id: o.id,
              label: o.label,
              answers: o.voteCount ?? 0,
              percent: o.votePct ?? 0,
            }))
          : [];
        return (
          <article key={q.id || idx} className="av-analytics-card av-analytics-card-pad">
            <div
              style={{
                display: "flex",
                gap: "0.55rem",
                alignItems: "flex-start",
                flexWrap: "wrap",
                marginBottom: "0.7rem",
              }}
            >
              <span
                style={{
                  fontSize: "0.75rem",
                  fontWeight: 800,
                  color: "#7c3aed",
                  background: "#f5f3ff",
                  border: "1px solid #ddd6fe",
                  borderRadius: "999px",
                  padding: "0.2rem 0.55rem",
                }}
              >
                #{(q.order ?? idx) + 1}
              </span>
              <div style={{ flex: 1, minWidth: 0 }}>
                <h2
                  style={{
                    margin: 0,
                    color: "#1e1b4b",
                    fontSize: isMobile ? "0.95rem" : "1.02rem",
                    fontWeight: 800,
                    lineHeight: 1.3,
                  }}
                >
                  {q.label || `Question ${idx + 1}`}
                </h2>
                <p
                  style={{
                    margin: "0.28rem 0 0",
                    color: "#64748b",
                    fontSize: "0.78rem",
                    fontWeight: 650,
                  }}
                >
                  {typeLabel(q.type)} · {q.voteCount ?? 0} vote
                  {(q.voteCount ?? 0) > 1 ? "s" : ""} ·{" "}
                  {Number(q.responseRatePct ?? 0).toLocaleString("fr-FR")} % de participation
                </p>
              </div>
            </div>
            {options.length ? (
              <ResultBarsChart
                options={options}
                accent={ACCENT}
                percentMayExceed100={false}
                isQuiz={String(q.type || "").toLowerCase() === "quiz"}
              />
            ) : (
              <p className="av-analytics-muted" style={{ margin: 0 }}>
                Pas d’options à afficher pour cette question.
              </p>
            )}
          </article>
        );
      })}
    </div>
  );
}

function AnalysisTab({
  analysisLoading,
  analysisError,
  analysisQuestions,
  filterFrom,
  setFilterFrom,
  filterTo,
  setFilterTo,
  filterPollId,
  setFilterPollId,
  filterType,
  setFilterType,
  filterStatus,
  setFilterStatus,
  filterLiveState,
  setFilterLiveState,
  underThresholdPct,
  setUnderThresholdPct,
  topThresholdPct,
  setTopThresholdPct,
  resetFilters,
  timelineSeries,
  timelineGranularity,
  funnel,
  segments,
  lowParticipation,
  highParticipation,
}) {
  return (
    <div className="av-analytics-stack">
      <section className="av-analytics-card av-analytics-card-pad">
        <h2 className="av-analytics-section-title">Filtres</h2>
        <p className="av-analytics-section-sub">
          Affinez la période, la question ou le type pour relire les indicateurs existants.
        </p>
        <div
          style={{
            display: "grid",
            gap: "0.62rem",
            gridTemplateColumns: "repeat(auto-fit, minmax(165px, 1fr))",
          }}
        >
          <FilterField label="Période (début)">
            <input
              type="date"
              value={filterFrom}
              onChange={(e) => setFilterFrom(e.target.value)}
              style={inputStyle}
            />
          </FilterField>
          <FilterField label="Période (fin)">
            <input
              type="date"
              value={filterTo}
              onChange={(e) => setFilterTo(e.target.value)}
              style={inputStyle}
            />
          </FilterField>
          <FilterField label="Question">
            <select
              value={filterPollId}
              onChange={(e) => setFilterPollId(e.target.value)}
              style={inputStyle}
            >
              <option value="ALL">Toutes</option>
              {analysisQuestions.map((q) => (
                <option key={q.id} value={q.id}>
                  #{Number(q.order ?? 0) + 1} — {q.label}
                </option>
              ))}
            </select>
          </FilterField>
          <FilterField label="Type de question">
            <select
              value={filterType}
              onChange={(e) => setFilterType(e.target.value)}
              style={inputStyle}
            >
              {TYPE_OPTIONS.map((x) => (
                <option key={x.value} value={x.value}>
                  {x.label}
                </option>
              ))}
            </select>
          </FilterField>
          <FilterField label="État de la question">
            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              style={inputStyle}
            >
              {STATUS_OPTIONS.map((x) => (
                <option key={x.value} value={x.value}>
                  {x.label}
                </option>
              ))}
            </select>
          </FilterField>
          <FilterField label="État live de l’événement">
            <select
              value={filterLiveState}
              onChange={(e) => setFilterLiveState(e.target.value)}
              style={inputStyle}
            >
              {LIVE_OPTIONS.map((x) => (
                <option key={x.value} value={x.value}>
                  {x.label}
                </option>
              ))}
            </select>
          </FilterField>
          <FilterField label="Participation faible sous (%)">
            <input
              type="number"
              min={0}
              max={100}
              value={underThresholdPct}
              onChange={(e) => setUnderThresholdPct(e.target.value)}
              style={inputStyle}
            />
          </FilterField>
          <FilterField label="Participation élevée à partir de (%)">
            <input
              type="number"
              min={0}
              max={100}
              value={topThresholdPct}
              onChange={(e) => setTopThresholdPct(e.target.value)}
              style={inputStyle}
            />
          </FilterField>
        </div>
        <div style={{ marginTop: "0.78rem" }}>
          <button
            type="button"
            onClick={resetFilters}
            style={{
              display: "inline-flex",
              alignItems: "center",
              padding: "0.45rem 0.72rem",
              borderRadius: "9px",
              border: "1px solid #ddd6fe",
              background: "#fff",
              color: "#5b21b6",
              fontSize: "0.79rem",
              fontWeight: 700,
              cursor: "pointer",
            }}
          >
            Réinitialiser les filtres
          </button>
        </div>
        {analysisError ? (
          <p style={{ margin: "0.65rem 0 0", color: "#b91c1c", fontWeight: 700 }}>
            {analysisError}
          </p>
        ) : null}
      </section>

      {analysisLoading ? (
        <p className="av-analytics-muted" style={{ margin: 0 }}>
          Mise à jour de l’analyse…
        </p>
      ) : null}

      {!analysisLoading ? (
        <>
          <section className="av-analytics-card av-analytics-card-pad">
            <h2 className="av-analytics-section-title">Activité filtrée</h2>
            <p className="av-analytics-section-sub">
              Granularité automatique : {historyGranularityLabelFr(timelineGranularity)}
            </p>
            <CountHistoryChart
              points={timelineSeries}
              accent={ACCENT}
              granularity={timelineGranularity}
              title="Votes sur la sélection"
              seriesLabel="Votes"
            />
          </section>

          <section className="av-analytics-two">
            <div className="av-analytics-card av-analytics-card-pad">
              <h2 className="av-analytics-section-title">Participation par question</h2>
              <ParticipationByQuestion rows={funnel} />
            </div>
            <div className="av-analytics-card av-analytics-card-pad">
              <h2 className="av-analytics-section-title">Répartition par type</h2>
              <SegmentsList rows={segments} />
            </div>
          </section>

          <section className="av-analytics-two">
            <div className="av-analytics-card av-analytics-card-pad">
              <h2 className="av-analytics-section-title">Questions à faible participation</h2>
              <InsightsList
                rows={lowParticipation}
                empty="Aucune question sous le seuil choisi."
              />
            </div>
            <div className="av-analytics-card av-analytics-card-pad">
              <h2 className="av-analytics-section-title">Questions les plus suivies</h2>
              <InsightsList
                rows={highParticipation}
                empty="Aucune question au-dessus du seuil choisi."
              />
            </div>
          </section>

          <section className="av-analytics-card av-analytics-card-pad">
            <h2 className="av-analytics-section-title">Lecture factuelle</h2>
            <ObservationPanel
              timeline={timelineSeries}
              funnel={funnel}
              low={lowParticipation}
              high={highParticipation}
            />
          </section>
        </>
      ) : null}
    </div>
  );
}

function Kpi({ label, value }) {
  return (
    <article className="av-analytics-card av-analytics-card-pad">
      <p
        style={{
          margin: "0 0 0.32rem 0",
          color: "#6d28d9",
          fontSize: "0.78rem",
          fontWeight: 800,
        }}
      >
        {label}
      </p>
      <p
        style={{
          margin: 0,
          color: "#1e1b4b",
          fontSize: "1.48rem",
          lineHeight: 1.2,
          fontWeight: 800,
          letterSpacing: "-0.02em",
        }}
      >
        {typeof value === "number" ? value.toLocaleString("fr-FR") : value}
      </p>
    </article>
  );
}

function QuestionsTable({ questions }) {
  return (
    <div style={{ overflowX: "auto" }}>
      <table
        style={{
          width: "100%",
          borderCollapse: "separate",
          borderSpacing: 0,
          minWidth: "720px",
        }}
      >
        <thead>
          <tr style={{ background: "#faf5ff" }}>
            <Th>#</Th>
            <Th>Question</Th>
            <Th>Votes</Th>
            <Th>Participation</Th>
            <Th>Option en tête</Th>
          </tr>
        </thead>
        <tbody>
          {questions.map((q, idx) => {
            const winner = Array.isArray(q.options)
              ? [...q.options].sort((a, b) => (b.voteCount || 0) - (a.voteCount || 0))[0]
              : null;
            return (
              <tr
                key={q.id || `${idx}`}
                style={{ background: idx % 2 === 0 ? "#ffffff" : "#fcfbff" }}
              >
                <Td>{(q.order ?? idx) + 1}</Td>
                <Td title={q.label}>
                  <strong style={{ color: "#1e1b4b", fontWeight: 700 }}>
                    {q.label || `Question ${idx + 1}`}
                  </strong>
                </Td>
                <Td>
                  <strong>{q.voteCount ?? 0}</strong>
                </Td>
                <Td>
                  <StatPill
                    tone={
                      (q.responseRatePct ?? 0) >= 60
                        ? "good"
                        : (q.responseRatePct ?? 0) >= 30
                          ? "mid"
                          : "low"
                    }
                  >
                    {Number(q.responseRatePct ?? 0).toLocaleString("fr-FR")} %
                  </StatPill>
                </Td>
                <Td>
                  {winner?.label ? (
                    <span style={{ color: "#1e1b4b", fontWeight: 700 }}>
                      {winner.label} ({winner.voteCount ?? 0})
                    </span>
                  ) : (
                    "—"
                  )}
                </Td>
              </tr>
            );
          })}
          {questions.length === 0 ? (
            <tr>
              <Td colSpan={5} subtle>
                Aucune donnée de vote disponible pour cet événement.
              </Td>
            </tr>
          ) : null}
        </tbody>
      </table>
    </div>
  );
}

function Th({ children }) {
  return (
    <th
      style={{
        textAlign: "left",
        padding: "0.75rem 0.9rem",
        fontSize: "0.71rem",
        fontWeight: 800,
        color: "#6d28d9",
        letterSpacing: "0.05em",
        textTransform: "uppercase",
        borderBottom: "1px solid #e9e0ff",
        background: "#faf5ff",
      }}
    >
      {children}
    </th>
  );
}

function Td({ children, colSpan, subtle, title: titleAttr }) {
  return (
    <td
      colSpan={colSpan}
      title={titleAttr}
      style={{
        padding: "0.75rem 0.9rem",
        fontSize: "0.87rem",
        color: subtle ? "#64748b" : "#0f172a",
        borderBottom: "1px solid #f3e8ff",
        maxWidth: titleAttr ? "360px" : undefined,
        overflow: titleAttr ? "hidden" : undefined,
        textOverflow: titleAttr ? "ellipsis" : undefined,
        whiteSpace: titleAttr ? "nowrap" : undefined,
        textAlign: colSpan ? "center" : undefined,
        verticalAlign: "top",
      }}
    >
      {children}
    </td>
  );
}

function StatPill({ children, tone = "mid" }) {
  const ui =
    tone === "good"
      ? { bg: "#dcfce7", border: "#86efac", color: "#166534" }
      : tone === "low"
        ? { bg: "#fff1f2", border: "#fecdd3", color: "#be123c" }
        : { bg: "#fef9c3", border: "#fde68a", color: "#854d0e" };
  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        minWidth: "4rem",
        padding: "0.24rem 0.48rem",
        borderRadius: "999px",
        border: `1px solid ${ui.border}`,
        background: ui.bg,
        color: ui.color,
        fontWeight: 800,
        fontSize: "0.77rem",
      }}
    >
      {children}
    </span>
  );
}

function MobileQuestions({ questions, compact = false }) {
  const [openId, setOpenId] = useState(null);
  return (
    <section style={{ display: "grid", gap: "0.65rem" }}>
      {questions.map((q, idx) => {
        const id = q.id || String(idx);
        const winner = Array.isArray(q.options)
          ? [...q.options].sort((a, b) => (b.voteCount || 0) - (a.voteCount || 0))[0]
          : null;
        const isOpen = openId === id;
        return (
          <article
            key={id}
            style={{
              border: "1px solid #e9e0ff",
              borderRadius: "12px",
              padding: "0.72rem 0.78rem",
              background: "#fff",
            }}
          >
            <button
              type="button"
              onClick={() => setOpenId((prev) => (prev === id ? null : id))}
              style={{
                all: "unset",
                cursor: "pointer",
                display: "grid",
                gap: "0.45rem",
                width: "100%",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: "0.45rem" }}>
                <span style={{ fontSize: "0.73rem", color: "#7c3aed", fontWeight: 700 }}>
                  #{(q.order ?? idx) + 1}
                </span>
                <strong
                  style={{
                    color: "#1e1b4b",
                    fontSize: "0.87rem",
                    lineHeight: 1.25,
                    flex: 1,
                    minWidth: 0,
                  }}
                >
                  {q.label || `Question ${idx + 1}`}
                </strong>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", flexWrap: "wrap" }}>
                <MiniPill>{q.voteCount ?? 0} votes</MiniPill>
                <StatPill
                  tone={
                    (q.responseRatePct ?? 0) >= 60
                      ? "good"
                      : (q.responseRatePct ?? 0) >= 30
                        ? "mid"
                        : "low"
                  }
                >
                  {Number(q.responseRatePct ?? 0).toLocaleString("fr-FR")} %
                </StatPill>
                {!compact ? (
                  <span
                    style={{
                      marginLeft: "auto",
                      fontSize: "0.74rem",
                      color: "#64748b",
                      fontWeight: 700,
                    }}
                  >
                    {isOpen ? "Masquer" : "Détail"}
                  </span>
                ) : null}
              </div>
            </button>
            {!compact && isOpen ? (
              <div style={{ marginTop: "0.55rem", display: "grid", gap: "0.35rem" }}>
                <p style={{ margin: 0, fontSize: "0.79rem", color: "#334155", fontWeight: 700 }}>
                  En tête : {winner?.label ? `${winner.label} (${winner.voteCount ?? 0})` : "—"}
                </p>
              </div>
            ) : null}
          </article>
        );
      })}
      {questions.length === 0 ? (
        <p className="av-analytics-muted" style={{ margin: 0, textAlign: "center" }}>
          Aucune donnée de vote disponible pour cet événement.
        </p>
      ) : null}
    </section>
  );
}

function FilterField({ label, children }) {
  return (
    <label style={{ display: "grid", gap: "0.3rem" }}>
      <span style={{ color: "#6d28d9", fontWeight: 700, fontSize: "0.73rem" }}>{label}</span>
      {children}
    </label>
  );
}

function ParticipationByQuestion({ rows }) {
  if (!Array.isArray(rows) || rows.length === 0) {
    return <p style={{ margin: 0, color: "#64748b", fontSize: "0.86rem" }}>Aucune question à afficher.</p>;
  }
  const max = Math.max(1, ...rows.map((r) => Number(r?.participants || 0)));
  return (
    <div style={{ display: "grid", gap: "0.45rem" }}>
      {rows.map((r, idx) => (
        <div
          key={r?.questionId || idx}
          style={{
            display: "grid",
            gap: "0.32rem",
            padding: "0.38rem 0.44rem",
            border: "1px solid #e9e0ff",
            borderRadius: "9px",
            background: "#fff",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "0.45rem" }}>
            <span style={{ fontSize: "0.75rem", color: "#7c3aed", fontWeight: 700 }}>
              #{Number(r?.order ?? idx) + 1}
            </span>
            <strong style={{ fontSize: "0.8rem", color: "#1e1b4b", flex: 1 }}>
              {r?.label || `Question ${idx + 1}`}
            </strong>
            <span style={{ fontSize: "0.75rem", color: "#475569", fontWeight: 700 }}>
              {r?.participants || 0}
            </span>
          </div>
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
                width: `${Math.max(3, Math.round(((r?.participants || 0) / max) * 100))}%`,
                background: `linear-gradient(90deg, #a78bfa, ${ACCENT})`,
              }}
            />
          </div>
          {idx > 0 && Number(r?.dropOffPct || 0) > 0 ? (
            <span style={{ fontSize: "0.72rem", color: "#be123c", fontWeight: 700 }}>
              Baisse vs question précédente :{" "}
              {Number(r?.dropOffPct || 0).toLocaleString("fr-FR")} %
            </span>
          ) : null}
        </div>
      ))}
    </div>
  );
}

function SegmentsList({ rows }) {
  if (!Array.isArray(rows) || rows.length === 0) {
    return (
      <p style={{ margin: 0, color: "#64748b", fontSize: "0.86rem" }}>
        Aucune répartition disponible.
      </p>
    );
  }
  return (
    <div style={{ display: "grid", gap: "0.5rem" }}>
      {rows.map((r, idx) => (
        <div
          key={`${r?.type || idx}`}
          style={{
            display: "grid",
            gridTemplateColumns: "1fr auto auto",
            alignItems: "center",
            gap: "0.45rem",
            padding: "0.5rem 0.56rem",
            border: "1px solid #e9e0ff",
            borderRadius: "10px",
            background: "#faf5ff",
          }}
        >
          <strong style={{ color: "#1e1b4b", fontSize: "0.8rem" }}>
            {typeLabel(r?.type)}
          </strong>
          <span style={{ color: "#334155", fontSize: "0.75rem", fontWeight: 700 }}>
            {r?.questions || 0} q.
          </span>
          <span
            style={{
              color: "#5b21b6",
              fontSize: "0.75rem",
              fontWeight: 800,
              background: "#ede9fe",
              border: "1px solid #c4b5fd",
              padding: "0.14rem 0.38rem",
              borderRadius: "999px",
            }}
          >
            {Number(r?.avgResponseRatePct || 0).toLocaleString("fr-FR")} %
          </span>
        </div>
      ))}
    </div>
  );
}

function InsightsList({ rows, empty }) {
  if (!Array.isArray(rows) || rows.length === 0) {
    return <p style={{ margin: 0, color: "#64748b", fontSize: "0.86rem" }}>{empty}</p>;
  }
  return (
    <div style={{ display: "grid", gap: "0.5rem" }}>
      {rows.map((r, idx) => (
        <div
          key={r?.id || idx}
          style={{
            border: "1px solid #e9e0ff",
            borderRadius: "10px",
            padding: "0.48rem 0.55rem",
            background: "#fff",
          }}
        >
          <p style={{ margin: "0 0 0.25rem 0", color: "#1e1b4b", fontWeight: 700, fontSize: "0.8rem" }}>
            #{Number(r?.order ?? idx) + 1} — {r?.label || "Question"}
          </p>
          <p style={{ margin: 0, color: "#64748b", fontSize: "0.74rem", fontWeight: 700 }}>
            {r?.voteCount || 0} votes · {r?.participants || 0} participants ·{" "}
            {Number(r?.responseRatePct || 0).toLocaleString("fr-FR")} %
          </p>
        </div>
      ))}
    </div>
  );
}

/** Observations factuelles uniquement — pas de recommandations inventées. */
function ObservationPanel({ timeline, funnel, low, high }) {
  const peak =
    Array.isArray(timeline) && timeline.length
      ? [...timeline].sort((a, b) => Number(b?.voteCount || 0) - Number(a?.voteCount || 0))[0]
      : null;
  const worstDrop =
    Array.isArray(funnel) && funnel.length > 1
      ? [...funnel]
          .slice(1)
          .sort((a, b) => Number(b?.dropOffPct || 0) - Number(a?.dropOffPct || 0))[0]
      : null;
  const lines = [];
  const hasSignal =
    (Array.isArray(timeline) && timeline.some((p) => Number(p?.voteCount || 0) > 0)) ||
    (Array.isArray(funnel) && funnel.some((r) => Number(r?.participants || 0) > 0));

  if (!hasSignal) {
    return (
      <p style={{ margin: 0, color: "#64748b", fontSize: "0.85rem", fontWeight: 600 }}>
        Données insuffisantes sur la sélection actuelle pour formuler une lecture. Élargissez la
        période ou retirez des filtres.
      </p>
    );
  }

  if (peak && Number(peak.voteCount || 0) > 0) {
    lines.push(
      `Pic observé vers ${new Date(peak.bucketStart).toLocaleTimeString("fr-FR", {
        hour: "2-digit",
        minute: "2-digit",
      })} (${peak.voteCount} votes).`,
    );
  }
  if (worstDrop && Number(worstDrop.dropOffPct || 0) > 0) {
    lines.push(
      `Plus forte baisse à la question #${Number(worstDrop.order || 0) + 1} (${Number(
        worstDrop.dropOffPct || 0,
      ).toLocaleString("fr-FR")} %).`,
    );
  }
  if (Array.isArray(low) && low.length) {
    lines.push(
      `Sous le seuil de participation : ${low
        .slice(0, 3)
        .map((q) => `#${Number(q.order || 0) + 1}`)
        .join(", ")}.`,
    );
  }
  if (Array.isArray(high) && high.length) {
    lines.push(
      `Au-dessus du seuil de participation : ${high
        .slice(0, 3)
        .map((q) => `#${Number(q.order || 0) + 1}`)
        .join(", ")}.`,
    );
  }
  if (!lines.length) {
    return (
      <p style={{ margin: 0, color: "#64748b", fontSize: "0.85rem", fontWeight: 600 }}>
        Les filtres renvoient des données, sans écart notable à signaler.
      </p>
    );
  }
  return (
    <div style={{ display: "grid", gap: "0.45rem" }}>
      {lines.map((line, idx) => (
        <p key={idx} style={{ margin: 0, color: "#334155", fontSize: "0.82rem", fontWeight: 600 }}>
          — {line}
        </p>
      ))}
    </div>
  );
}

function MiniPill({ children }) {
  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        padding: "0.21rem 0.43rem",
        borderRadius: "999px",
        border: "1px solid #e9e0ff",
        background: "#faf5ff",
        color: "#5b21b6",
        fontSize: "0.73rem",
        fontWeight: 700,
      }}
    >
      {children}
    </span>
  );
}
