"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  CountHistoryChart,
  ProportionsHistoryChart,
  ResultBarsChart,
  VolumeHistoryChart,
} from "@/components/minisite/MiniSiteResultsCharts";
import {
  RankingResultsBlock,
  RatingResultsBlock,
} from "@/components/results/LotAResults";
import {
  OpenTextResultsBlock,
  WordCloudResultsBlock,
} from "@/components/results/LotBResults";
import {
  ADMIN_CONTENT_PADDING,
  adminContentMaxWidth,
} from "@/lib/adminLayout";
import { adminFetch, apiBaseBrowser } from "@/lib/config";
import {
  buildEventSynthesis,
  buildTimelineMeta,
  countActiveAnalysisFilters,
  formatPeakLines,
  sortResultOptions,
} from "@/lib/eventAnalyticsDashboard";
import {
  filterRelevantSegments,
  listAnalysisSubTabs,
} from "@/lib/eventAnalyticsLot2a";
import { getEventUxState } from "@/lib/eventUxState";
import { historyMeasureIntervalLabelFr } from "@/lib/miniSiteHistoryGranularity";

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
  { value: "RATING", label: "Échelle de notation" },
  { value: "RANKING", label: "Classement par préférence" },
  { value: "OPEN_TEXT", label: "Texte libre" },
  { value: "WORD_CLOUD", label: "Nuage de mots" },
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
  { value: "ALL", label: "Tous les états" },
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
  rating: "Échelle de notation",
  ranking: "Classement par préférence",
  RATING: "Échelle de notation",
  RANKING: "Classement par préférence",
  open_text: "Texte libre",
  word_cloud: "Nuage de mots",
  OPEN_TEXT: "Texte libre",
  WORD_CLOUD: "Nuage de mots",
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
  /** Analyse filtrée (onglet Analyse uniquement). */
  const [analysisData, setAnalysisData] = useState(null);
  /** V2 événementiel non filtré — Vue d’ensemble + Participation (Lot 2A #05). */
  const [eventV2Data, setEventV2Data] = useState(null);
  const [filterFrom, setFilterFrom] = useState("");
  const [filterTo, setFilterTo] = useState("");
  const [filterPollId, setFilterPollId] = useState("ALL");
  const [filterType, setFilterType] = useState("ALL");
  const [filterStatus, setFilterStatus] = useState("ALL");
  const [filterLiveState, setFilterLiveState] = useState("ALL");
  const [underThresholdPct, setUnderThresholdPct] = useState("30");
  const [topThresholdPct, setTopThresholdPct] = useState("60");
  const [exportOpen, setExportOpen] = useState(false);
  const [exportBusy, setExportBusy] = useState(
    /** @type {null | "excel" | "results" | "analysis" | "pdf"} */ (null),
  );
  const [exportError, setExportError] = useState(/** @type {string | null} */ (null));
  const [exportLastKind, setExportLastKind] = useState(
    /** @type {"excel" | "results" | "analysis" | "pdf"} */ ("excel"),
  );
  const [exportLastScope, setExportLastScope] = useState(
    /** @type {"complet" | "selection"} */ ("complet"),
  );
  const [participationMode, setParticipationMode] = useState(
    /** @type {"period" | "cumulative"} */ ("period"),
  );
  /** Lot 2A bis #08 : filtres repliés par défaut derrière « Filtres ». */
  const [filtersOpen, setFiltersOpen] = useState(false);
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
          setEventV2Data(null);
          setAnalysisError(mapApiError(body2, res2.status));
        } else {
          setAnalysisData(body2);
          setEventV2Data(body2);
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
    // Retour aux filtres par défaut → republier le snapshot événementiel (sans refetch).
    if (filtersIdle) {
      if (eventV2Data) setAnalysisData(eventV2Data);
      return undefined;
    }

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
    eventV2Data,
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
    eventV2Data?.event?.liveState ||
    analysisData?.event?.liveState ||
    data?.event?.liveState ||
    null;
  const ux = getEventUxState({ liveState: liveState || "WAITING" });

  /** Timeline / funnel événementiels (hors filtres Analyse). */
  const eventTimelineSeries = Array.isArray(eventV2Data?.timeline?.series)
    ? eventV2Data.timeline.series
    : [];
  const eventTimelineGranularity = bucketMinutesToGranularity(
    eventV2Data?.timeline?.bucketMinutes,
  );
  const eventFunnel = Array.isArray(eventV2Data?.funnel) ? eventV2Data.funnel : [];
  const eventSegments = filterRelevantSegments(
    Array.isArray(eventV2Data?.segments) ? eventV2Data.segments : [],
  );
  const eventLot2a = eventV2Data?.lot2a || null;

  const timelineSeries = Array.isArray(analysisData?.timeline?.series)
    ? analysisData.timeline.series
    : [];
  const timelineGranularity = bucketMinutesToGranularity(
    analysisData?.timeline?.bucketMinutes,
  );
  const funnel = Array.isArray(analysisData?.funnel) ? analysisData.funnel : [];
  const segments = filterRelevantSegments(
    Array.isArray(analysisData?.segments) ? analysisData.segments : [],
  );
  const lowParticipation = Array.isArray(analysisData?.insights?.underperforming)
    ? analysisData.insights.underperforming
    : [];
  const highParticipation = Array.isArray(analysisData?.insights?.topEngagement)
    ? analysisData.insights.topEngagement
    : [];
  const analysisLot2a = analysisData?.lot2a || null;

  const analysisFiltersActive = countActiveAnalysisFilters({
    filterFrom,
    filterTo,
    filterPollId,
    filterType,
    filterStatus,
    filterLiveState,
    underThresholdPct,
    topThresholdPct,
  });

  const buildExportUrl = (kind, scope = "complet") => {
    if (!eventId) return null;
    const useSelection = scope === "selection" && analysisFiltersActive > 0;
    const qs = new URLSearchParams({
      ...(useSelection
        ? {
            ...(filterFrom ? { from: `${filterFrom}T00:00:00.000Z` } : {}),
            ...(filterTo ? { to: `${filterTo}T23:59:59.999Z` } : {}),
            ...(filterPollId !== "ALL" ? { pollId: filterPollId } : {}),
            ...(filterType !== "ALL" ? { type: filterType } : {}),
            ...(filterStatus !== "ALL" ? { status: filterStatus } : {}),
            ...(filterLiveState !== "ALL" ? { liveState: filterLiveState } : {}),
            ...(underThresholdPct ? { underThresholdPct } : {}),
            ...(topThresholdPct ? { topThresholdPct } : {}),
          }
        : { scope: "complet" }),
    }).toString();
    if (kind === "excel") {
      return `${apiBaseBrowser()}/events/${encodeURIComponent(eventId)}/analytics/export.xlsx${qs ? `?${qs}` : ""}`;
    }
    if (kind === "pdf") {
      return `${apiBaseBrowser()}/events/${encodeURIComponent(eventId)}/analytics/export.pdf${qs ? `?${qs}` : ""}`;
    }
    if (kind === "results") {
      return `${apiBaseBrowser()}/events/${encodeURIComponent(eventId)}/analytics/export.csv${qs ? `?${qs}` : ""}`;
    }
    return `${apiBaseBrowser()}/events/${encodeURIComponent(eventId)}/analytics/v2/export.csv${qs ? `?${qs}` : ""}`;
  };

  /** @param {"excel" | "results" | "analysis" | "pdf"} kind */
  const downloadExport = async (kind, scope = "complet") => {
    if (!eventId || exportBusy) return;
    const url = buildExportUrl(kind, scope);
    if (!url) return;
    setExportBusy(kind);
    setExportLastKind(kind);
    setExportLastScope(scope);
    setExportError(null);
    setExportOpen(false);
    try {
      const res = await adminFetch(url);
      const contentType = String(res.headers.get("content-type") || "");
      if (!res.ok) {
        const body = contentType.includes("json")
          ? await res.json().catch(() => ({}))
          : {};
        throw new Error(mapApiError(body, res.status));
      }
      if (contentType.includes("json")) {
        const body = await res.json().catch(() => ({}));
        throw new Error(mapApiError(body, res.status) || "Export impossible.");
      }
      const blob = await res.blob();
      const disp = res.headers.get("content-disposition") || "";
      const match = /filename="?([^";]+)"?/i.exec(disp);
      const filename =
        match?.[1] ||
        (kind === "excel"
          ? `avote-analytics-${eventId}.xlsx`
          : kind === "pdf"
            ? `avote-analytics-${eventId}.pdf`
            : kind === "analysis"
              ? `avote-analytics-v2-${eventId}.csv`
              : `avote-analytics-${eventId}.csv`);
      const objectUrl = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = objectUrl;
      a.download = filename;
      a.rel = "noopener";
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(objectUrl);
    } catch (e) {
      setExportError(e?.message || "Export impossible.");
    } finally {
      setExportBusy(null);
    }
  };

  /** Alias non-régression Lot 1 — délègue à downloadExport. */
  const downloadCsv = (kind) =>
    downloadExport(kind === "results" ? "results" : "analysis", "complet");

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
        maxWidth: adminContentMaxWidth("workspace"),
        margin: "0 auto",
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
          <nav className="av-analytics-nav" aria-label="Navigation analytics">
            <Link
              href={`/admin/event/${encodeURIComponent(eventId || "")}`}
              className="av-analytics-back"
            >
              ← Administration de l’événement
            </Link>
            <Link
              href={
                eventId
                  ? `/admin/analytics?eventId=${encodeURIComponent(eventId)}`
                  : "/admin/analytics"
              }
              className="av-analytics-dashboard"
            >
              Tableau de bord
            </Link>
          </nav>
          <div className="av-analytics-header-actions" ref={exportRef}>
            <button
              type="button"
              className="av-analytics-export"
              aria-expanded={exportOpen}
              aria-haspopup="menu"
              onClick={() => setExportOpen((v) => !v)}
              disabled={!eventId || Boolean(exportBusy)}
            >
              {exportBusy === "pdf"
                ? "Génération…"
                : exportBusy
                  ? "Export…"
                  : "Exporter"}
              <span aria-hidden style={{ marginLeft: "0.35rem" }}>
                ▾
              </span>
            </button>
            {exportOpen ? (
              <div className="av-analytics-export-menu" role="menu">
                <div className="av-analytics-export-group">
                  <p className="av-analytics-export-group-title">Rapport Excel (.xlsx)</p>
                  {analysisFiltersActive > 0 ? (
                    <>
                      <button
                        type="button"
                        role="menuitem"
                        disabled={Boolean(exportBusy)}
                        onClick={() => downloadExport("excel", "complet")}
                      >
                        Événement complet
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        disabled={Boolean(exportBusy)}
                        onClick={() => downloadExport("excel", "selection")}
                      >
                        Sélection actuelle
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      role="menuitem"
                      disabled={Boolean(exportBusy)}
                      onClick={() => downloadExport("excel", "complet")}
                    >
                      Classeur complet
                    </button>
                  )}
                </div>
                <div className="av-analytics-export-group">
                  <p className="av-analytics-export-group-title">Résultats détaillés (.csv)</p>
                  {analysisFiltersActive > 0 ? (
                    <>
                      <button
                        type="button"
                        role="menuitem"
                        disabled={Boolean(exportBusy)}
                        onClick={() => downloadExport("results", "complet")}
                      >
                        Événement complet
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        disabled={Boolean(exportBusy)}
                        onClick={() => downloadExport("results", "selection")}
                      >
                        Sélection actuelle
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      role="menuitem"
                      disabled={Boolean(exportBusy)}
                      onClick={() => downloadExport("results", "complet")}
                    >
                      Télécharger
                    </button>
                  )}
                </div>
                <div className="av-analytics-export-group">
                  <p className="av-analytics-export-group-title">Statistiques et analyse (.csv)</p>
                  {analysisFiltersActive > 0 ? (
                    <>
                      <button
                        type="button"
                        role="menuitem"
                        disabled={Boolean(exportBusy)}
                        onClick={() => downloadExport("analysis", "complet")}
                      >
                        Événement complet
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        disabled={Boolean(exportBusy)}
                        onClick={() => downloadExport("analysis", "selection")}
                      >
                        Sélection actuelle
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      role="menuitem"
                      disabled={Boolean(exportBusy)}
                      onClick={() => downloadExport("analysis", "complet")}
                    >
                      Télécharger
                    </button>
                  )}
                </div>
                <div className="av-analytics-export-group">
                  <p className="av-analytics-export-group-title">Rapport événementiel (.pdf)</p>
                  {analysisFiltersActive > 0 ? (
                    <>
                      <button
                        type="button"
                        role="menuitem"
                        disabled={Boolean(exportBusy)}
                        onClick={() => downloadExport("pdf", "complet")}
                      >
                        Événement complet
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        disabled={Boolean(exportBusy)}
                        onClick={() => downloadExport("pdf", "selection")}
                      >
                        Sélection actuelle
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      role="menuitem"
                      disabled={Boolean(exportBusy)}
                      onClick={() => downloadExport("pdf", "complet")}
                    >
                      Télécharger
                    </button>
                  )}
                </div>
              </div>
            ) : null}
          </div>
        </div>
        {exportError ? (
          <div className="av-analytics-export-error" role="alert">
            <span>{exportError}</span>
            <button
              type="button"
              onClick={() => downloadExport(exportLastKind, exportLastScope)}
              disabled={Boolean(exportBusy)}
            >
              Réessayer
            </button>
          </div>
        ) : null}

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
              timelineSeries={eventTimelineSeries}
              timelineGranularity={eventTimelineGranularity}
              analysisLoading={loading}
              isMobile={isMobile}
              onOpenResults={() => setTab("results")}
            />
          ) : null}
          {tab === "participation" ? (
            <ParticipationTab
              timelineSeries={eventTimelineSeries}
              timelineGranularity={eventTimelineGranularity}
              funnel={eventFunnel}
              segments={eventSegments}
              lot2a={eventLot2a}
              analysisLoading={loading}
              analysisError={null}
              participationMode={participationMode}
              setParticipationMode={setParticipationMode}
            />
          ) : null}
          {tab === "results" ? (
            <ResultsTab eventId={eventId} questions={questions} isMobile={isMobile} />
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
              filtersOpen={filtersOpen}
              setFiltersOpen={setFiltersOpen}
              filtersActiveCount={analysisFiltersActive}
              timelineSeries={timelineSeries}
              timelineGranularity={timelineGranularity}
              funnel={funnel}
              segments={segments}
              lowParticipation={lowParticipation}
              highParticipation={highParticipation}
              lot2a={analysisLot2a}
            />
          ) : null}
        </>
      ) : null}

      <style>{`
        .av-analytics-header { margin-bottom: 1.25rem; }
        .av-analytics-header-top {
          display: flex; align-items: center; justify-content: space-between;
          gap: 0.75rem; flex-wrap: wrap; margin-bottom: 0.85rem;
        }
        .av-analytics-nav {
          display: flex; align-items: center; flex-wrap: wrap;
          gap: 0.55rem 0.85rem; min-width: 0; flex: 1 1 auto;
        }
        .av-analytics-back,
        .av-analytics-dashboard {
          font-size: 0.8125rem; font-weight: 650; color: #64748b; text-decoration: none;
        }
        .av-analytics-back:hover,
        .av-analytics-dashboard:hover { color: ${ACCENT}; }
        .av-analytics-dashboard {
          padding-left: 0.85rem;
          border-left: 1px solid #e2e8f0;
        }
        .av-analytics-header-actions { position: relative; flex-shrink: 0; }
        .av-analytics-export {
          display: inline-flex; align-items: center; justify-content: center;
          min-height: 40px; padding: 0.5rem 0.95rem; border-radius: 10px;
          border: 1px solid #c4b5fd; background: linear-gradient(180deg, #8b5cf6 0%, #7c3aed 100%);
          color: #fff; font-weight: 700; font-size: 0.875rem; cursor: pointer;
          box-shadow: 0 8px 18px rgba(124, 58, 237, 0.22);
        }
        .av-analytics-export:disabled { opacity: 0.55; cursor: not-allowed; }
        .av-analytics-export-group {
          padding: 0.35rem 0;
          border-bottom: 1px solid #ede9fe;
        }
        .av-analytics-export-group:last-child { border-bottom: 0; }
        .av-analytics-export-group-title {
          margin: 0;
          padding: 0.35rem 0.85rem 0.15rem;
          font-size: 0.72rem;
          font-weight: 700;
          letter-spacing: 0.02em;
          text-transform: uppercase;
          color: ${ACCENT};
        }
        .av-analytics-export-menu {
          position: absolute; right: 0; top: calc(100% + 6px); z-index: 20;
          min-width: 220px; padding: 0.35rem; border-radius: 12px;
          border: 1px solid #e9e0ff; background: #fff;
          box-shadow: 0 14px 32px rgba(15, 23, 42, 0.12);
          display: grid; gap: 0.15rem;
        }
        .av-analytics-export-menu button {
          display: block; width: 100%; text-align: left; border: 0; background: transparent;
          padding: 0.55rem 0.65rem; border-radius: 8px; cursor: pointer;
          color: #1e1b4b; font-size: 0.875rem; font-weight: 650;
        }
        .av-analytics-export-menu button:hover:not(:disabled) { background: #f5f3ff; color: ${ACCENT}; }
        .av-analytics-export-menu button:disabled { opacity: 0.5; cursor: not-allowed; }
        .av-analytics-export-error {
          display: flex; flex-wrap: wrap; align-items: center; gap: 0.55rem;
          margin: 0 0 0.85rem; padding: 0.55rem 0.7rem; border-radius: 10px;
          border: 1px solid #fecdd3; background: #fff1f2; color: #9f1239;
          font-size: 0.8125rem; font-weight: 650;
        }
        .av-analytics-export-error button {
          border: 1px solid #fda4af; background: #fff; color: #9f1239;
          border-radius: 8px; padding: 0.28rem 0.55rem; font-size: 0.75rem;
          font-weight: 700; cursor: pointer;
        }
        .av-analytics-title-row {
          display: flex; align-items: flex-start; justify-content: space-between;
          gap: 0.85rem; flex-wrap: wrap; margin-bottom: 1rem;
        }
        .av-analytics-kicker {
          margin: 0 0 0.28rem; font-size: 0.75rem; font-weight: 800;
          letter-spacing: 0.08em; text-transform: uppercase; color: #7c3aed;
        }
        .av-analytics-title {
          margin: 0; font-size: clamp(1.625rem, 3vw, 1.875rem); line-height: 1.15;
          font-weight: 800; letter-spacing: -0.03em; color: #1e1b4b;
          overflow-wrap: anywhere;
        }
        .av-analytics-status {
          display: inline-flex; align-items: center; min-height: 32px;
          padding: 0.28rem 0.72rem; border-radius: 999px; border: 1px solid;
          font-size: 0.8125rem; font-weight: 750; white-space: nowrap;
        }
        .av-analytics-tabs {
          display: grid; grid-template-columns: repeat(4, auto); gap: 0.35rem;
          padding: 0.28rem; border-radius: 14px; background: rgba(255,255,255,0.78);
          border: 1px solid #e9e0ff; width: fit-content; max-width: 100%;
        }
        .av-analytics-tab {
          border: 0; background: transparent; color: #64748b; cursor: pointer;
          min-height: 38px; padding: 0.45rem 0.9rem; border-radius: 10px;
          font-size: 0.875rem; font-weight: 700;
        }
        .av-analytics-tab:hover { color: #4c1d95; background: #f5f3ff; }
        .av-analytics-tab.is-active {
          color: #fff; background: linear-gradient(180deg, #8b5cf6 0%, #7c3aed 100%);
          box-shadow: 0 6px 14px rgba(124, 58, 237, 0.2);
        }
        .av-analytics-muted { color: #64748b; font-weight: 600; font-size: 0.875rem; }
        .av-analytics-error { color: #b91c1c; font-weight: 700; font-size: 0.875rem; }
        .av-analytics {
          overflow-x: clip;
          max-width: 100%;
        }
        .av-analytics-grid-kpi {
          display: grid; gap: 0.85rem;
          grid-template-columns: repeat(4, minmax(0, 1fr));
          margin-bottom: 1rem;
          width: 100%;
          min-width: 0;
          max-width: 100%;
        }
        .av-analytics-grid-kpi-3 {
          display: grid; gap: 0.85rem;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          margin-bottom: 1rem;
          width: 100%;
          min-width: 0;
          max-width: 100%;
        }
        .av-analytics-card {
          background: #fff; border: 1px solid #e9e0ff; border-radius: 16px;
          box-shadow: 0 10px 28px rgba(76, 29, 149, 0.05);
          min-width: 0;
          max-width: 100%;
          box-sizing: border-box;
        }
        .av-analytics-card-pad { padding: 1rem 1.1rem; }
        .av-analytics-section-title {
          margin: 0 0 0.45rem; color: #1e1b4b; font-size: 1.125rem; font-weight: 800;
          letter-spacing: -0.01em;
          overflow-wrap: anywhere;
        }
        .av-analytics-section-sub {
          margin: 0 0 0.85rem; color: #64748b; font-size: 0.8125rem; font-weight: 600;
          line-height: 1.45;
          overflow-wrap: anywhere;
        }
        .av-analytics-kpi-value {
          margin: 0; color: #1e1b4b; font-size: clamp(1.85rem, 2.6vw, 2.25rem);
          line-height: 1.1; font-weight: 800; letter-spacing: -0.025em;
          overflow-wrap: anywhere;
        }
        .av-analytics-kpi-label {
          margin: 0 0 0.35rem 0; color: #6d28d9; font-size: 0.8125rem; font-weight: 800;
          overflow-wrap: anywhere;
        }
        .av-analytics-body { font-size: 0.875rem; color: #334155; line-height: 1.45; overflow-wrap: anywhere; }
        .av-analytics-stack {
          display: grid; gap: 1.05rem;
          min-width: 0; max-width: 100%; width: 100%;
        }
        .av-analytics-two {
          display: grid; gap: 1rem;
          grid-template-columns: ${isMobile ? "minmax(0, 1fr)" : "minmax(0, 1.2fr) minmax(0, 1fr)"};
          min-width: 0; max-width: 100%; width: 100%;
        }
        .av-analytics-trend-cards {
          display: grid; gap: 0.85rem;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          min-width: 0; max-width: 100%; width: 100%;
        }
        .av-analytics-mode-switch {
          display: inline-flex; gap: 0.25rem; padding: 0.22rem; border-radius: 999px;
          border: 1px solid #e9e0ff; background: #faf5ff; margin-bottom: 0.75rem;
        }
        .av-analytics-mode-switch button {
          border: 0; background: transparent; color: #6d28d9; cursor: pointer;
          min-height: 32px; padding: 0.3rem 0.75rem; border-radius: 999px;
          font-size: 0.8125rem; font-weight: 700;
        }
        .av-analytics-mode-switch button.is-active {
          background: linear-gradient(180deg, #8b5cf6 0%, #7c3aed 100%); color: #fff;
        }
        .av-analytics-filters-toggle {
          display: inline-flex; align-items: center; gap: 0.45rem;
          border: 1px solid #ddd6fe; background: #faf5ff; color: #5b21b6;
          border-radius: 10px; padding: 0.4rem 0.7rem; font-size: 0.8125rem;
          font-weight: 700; cursor: pointer;
        }
        .av-analytics-filter-badge {
          display: inline-flex; align-items: center; justify-content: center;
          min-width: 1.35rem; height: 1.35rem; padding: 0 0.35rem;
          border-radius: 999px; background: #7c3aed; color: #fff;
          font-size: 0.7rem; font-weight: 800;
        }
        @media (max-width: 920px) {
          .av-analytics-header-top {
            align-items: stretch;
            flex-direction: column;
          }
          .av-analytics-nav {
            flex-direction: column;
            align-items: flex-start;
            gap: 0.4rem;
            width: 100%;
          }
          .av-analytics-dashboard {
            padding-left: 0;
            border-left: 0;
          }
          .av-analytics-header-actions {
            width: 100%;
          }
          .av-analytics-export {
            width: 100%;
          }
          .av-analytics-tabs {
            width: 100%;
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }
          .av-analytics-tab { text-align: center; width: 100%; }
          .av-analytics-grid-kpi { grid-template-columns: repeat(2, minmax(0, 1fr)); }
          .av-analytics-grid-kpi-3 { grid-template-columns: minmax(0, 1fr); }
          .av-analytics-trend-cards { grid-template-columns: minmax(0, 1fr); }
          .av-analytics-title { font-size: 1.625rem; }
          .av-analytics-card-pad { padding: 0.85rem 0.9rem; }
        }
        @media (max-width: 360px) {
          .av-analytics-grid-kpi { grid-template-columns: minmax(0, 1fr); }
        }
        @media (min-width: 921px) and (max-width: 1100px) {
          .av-analytics-grid-kpi { grid-template-columns: repeat(2, minmax(0, 1fr)); }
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
  const synthesis = buildEventSynthesis({
    summary,
    questions,
    timeline: timelineSeries,
  });
  const timelineMeta = buildTimelineMeta(timelineSeries);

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
        <h2 className="av-analytics-section-title">Synthèse de l’événement</h2>
        <div style={{ display: "grid", gap: "0.4rem" }}>
          {synthesis.map((line, idx) => (
            <p key={idx} className="av-analytics-body" style={{ margin: 0 }}>
              {line}
            </p>
          ))}
        </div>
      </section>

      <section className="av-analytics-card av-analytics-card-pad">
        <h2 className="av-analytics-section-title">Activité dans le temps</h2>
        <p className="av-analytics-section-sub">
          {historyMeasureIntervalLabelFr(timelineGranularity)}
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
            mode="period"
            layout="dashboard"
          />
        )}
        <p
          className="av-analytics-section-sub"
          style={{ marginTop: "0.7rem", marginBottom: 0 }}
        >
          {timelineMeta.label}
        </p>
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
              fontSize: "0.8125rem",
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
  lot2a,
  analysisLoading,
  analysisError,
  participationMode,
  setParticipationMode,
}) {
  return (
    <div className="av-analytics-stack">
      {analysisError ? <p className="av-analytics-error">{analysisError}</p> : null}
      <EngagementPanel engagement={lot2a?.engagement} loading={analysisLoading} />
      <section className="av-analytics-card av-analytics-card-pad">
        <h2 className="av-analytics-section-title">Courbe de participation</h2>
        <p className="av-analytics-section-sub">
          {historyMeasureIntervalLabelFr(timelineGranularity)}
        </p>
        <div className="av-analytics-mode-switch" role="group" aria-label="Mode de courbe">
          <button
            type="button"
            className={participationMode === "period" ? "is-active" : ""}
            aria-pressed={participationMode === "period"}
            onClick={() => setParticipationMode("period")}
          >
            Par période
          </button>
          <button
            type="button"
            className={participationMode === "cumulative" ? "is-active" : ""}
            aria-pressed={participationMode === "cumulative"}
            onClick={() => setParticipationMode("cumulative")}
          >
            Cumulé
          </button>
        </div>
        {analysisLoading && timelineSeries.length === 0 ? (
          <p className="av-analytics-muted">Chargement…</p>
        ) : (
          <CountHistoryChart
            points={timelineSeries}
            accent={ACCENT}
            granularity={timelineGranularity}
            title={
              participationMode === "cumulative"
                ? "Votes cumulés dans le temps"
                : "Votes dans le temps"
            }
            seriesLabel="Votes"
            mode={participationMode}
            layout="dashboard"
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
            Types AVOTE présents (unique, multi, quiz, autres pertinents)
          </p>
          <SegmentsList rows={segments} />
        </div>
      </section>
    </div>
  );
}

function mapQuestionOptionsForBars(q) {
  const isMulti = String(q?.type || "").toLowerCase() === "multiple";
  const participants = Number(q?.participantsQuestion || 0) || 0;
  const totalVotes = Number(q?.voteCount || 0) || 0;
  const sorted = sortResultOptions(Array.isArray(q?.options) ? q.options : []);
  const options = sorted.map((o) => {
    const answers = Number(o.voteCount || 0) || 0;
    let percent = Number(o.votePct || 0) || 0;
    if (isMulti) {
      percent =
        participants > 0 ? Math.round((answers / participants) * 1000) / 10 : 0;
    } else if (totalVotes > 0) {
      percent = Math.round((answers / totalVotes) * 1000) / 10;
    }
    return {
      id: o.id,
      label: o.label,
      answers,
      percent,
      order: o.order,
    };
  });
  return {
    options,
    isMulti,
    percentBaseLabel: isMulti
      ? "Choix multiple : % = part des participants ayant coché l’option (base = participants). Le total peut dépasser 100 %."
      : null,
    percentMayExceed100: isMulti,
  };
}

function ResultsTab({ eventId, questions, isMobile }) {
  const [openDetailId, setOpenDetailId] = useState(null);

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
        const { options, isMulti, percentBaseLabel, percentMayExceed100 } =
          mapQuestionOptionsForBars(q);
        const qid = q.id || String(idx);
        const detailOpen = openDetailId === qid;
        const hasVotes = Number(q.voteCount || 0) > 0;
        const hasOptions = options.length > 0;
        return (
          <article key={qid} className="av-analytics-card av-analytics-card-pad">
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
                    fontSize: isMobile ? "1rem" : "1.0625rem",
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
                    fontSize: "0.8125rem",
                    fontWeight: 650,
                  }}
                >
                  {typeLabel(q.type)} · {q.voteCount ?? 0} réponse
                  {(q.voteCount ?? 0) > 1 ? "s" : ""}
                  {isMulti
                    ? ` · ${q.participantsQuestion ?? 0} participant${
                        (q.participantsQuestion ?? 0) > 1 ? "s" : ""
                      }`
                    : ""}{" "}
                  · {Number(q.responseRatePct ?? 0).toLocaleString("fr-FR")} % de participation
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOpenDetailId((prev) => (prev === qid ? null : qid))}
                style={{
                  border: "1px solid #ddd6fe",
                  background: detailOpen ? "#ede9fe" : "#faf5ff",
                  color: "#5b21b6",
                  borderRadius: "9px",
                  padding: "0.35rem 0.65rem",
                  fontSize: "0.8125rem",
                  fontWeight: 700,
                  cursor: "pointer",
                  whiteSpace: "nowrap",
                }}
              >
                {detailOpen ? "Masquer le détail" : "Voir le détail"}
              </button>
            </div>
            {String(q.type || "").toLowerCase() === "ranking" ? (
              <RankingResultsBlock results={q.rankingResults} />
            ) : String(q.type || "").toLowerCase() === "rating" ? (
              <RatingResultsBlock results={q.ratingResults} />
            ) : String(q.type || "").toLowerCase() === "open_text" ? (
              <ContributionAnalyticsSummary question={q} />
            ) : String(q.type || "").toLowerCase() === "word_cloud" ? (
              <ContributionAnalyticsSummary question={q} />
            ) : hasOptions ? (
              <ResultBarsChart
                options={options}
                accent={ACCENT}
                variant="dashboard"
                percentMayExceed100={percentMayExceed100}
                percentBaseLabel={percentBaseLabel}
                isQuiz={String(q.type || "").toLowerCase() === "quiz"}
              />
            ) : (
              <p className="av-analytics-muted" style={{ margin: 0 }}>
                Pas d’options à afficher pour cette question.
              </p>
            )}
            {detailOpen ? (
              <OrganizerQuestionDetail
                eventId={eventId}
                pollId={q.id}
                fallbackOptions={options}
                isMulti={isMulti}
                hasVotes={hasVotes}
                hasOptions={hasOptions}
              />
            ) : null}
          </article>
        );
      })}
    </div>
  );
}

/**
 * Détail privé organisateur — réutilise VolumeHistoryChart / ProportionsHistoryChart
 * + API auth `/analytics/questions/:pollId/detail` (indépendant publication mini-site).
 */
function OrganizerQuestionDetail({
  eventId,
  pollId,
  fallbackOptions,
  isMulti,
  hasVotes,
  hasOptions,
}) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(/** @type {string | null} */ (null));
  const [payload, setPayload] = useState(/** @type {any} */ (null));
  const [volumeMode, setVolumeMode] = useState(
    /** @type {"cumulative" | "period"} */ ("cumulative"),
  );

  useEffect(() => {
    if (!eventId || !pollId) {
      setLoading(false);
      setError("Identifiant de question manquant.");
      return undefined;
    }
    let cancelled = false;
    (async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await adminFetch(
          `${apiBaseBrowser()}/events/${encodeURIComponent(eventId)}/analytics/questions/${encodeURIComponent(pollId)}/detail?history=1`,
        );
        const body = await res.json().catch(() => ({}));
        if (cancelled) return;
        if (!res.ok) {
          throw new Error(
            typeof body?.error === "string"
              ? body.error
              : `Erreur ${res.status}`,
          );
        }
        setPayload(body);
      } catch (e) {
        if (cancelled) return;
        setPayload(null);
        setError(e?.message || "Détail indisponible.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [eventId, pollId]);

  const result = payload?.result || null;
  const history = payload?.history || null;
  const historyPoints = Array.isArray(history?.volume) ? history.volume : [];
  const hasHistoryVotes = historyPoints.some(
    (p) =>
      (Number(p.cumulativeAnswers) || 0) > 0 ||
      (Number(p.cumulativeRespondents) || 0) > 0,
  );
  const showHistoryCharts = hasHistoryVotes && historyPoints.length >= 2;
  const singlePointOnly = hasHistoryVotes && historyPoints.length === 1;
  const detailOptions = Array.isArray(result?.options)
    ? result.options.map((o) => ({
        id: o.id,
        label: o.label,
        answers: Number(o.answers) || 0,
        percent: Number(o.percent) || 0,
        isCorrect: Boolean(o.isCorrect),
      }))
    : fallbackOptions;

  return (
    <div
      style={{
        marginTop: "0.85rem",
        paddingTop: "0.75rem",
        borderTop: "1px solid #ede9fe",
        display: "grid",
        gap: "0.85rem",
      }}
    >
      <p style={{ margin: 0, fontSize: "0.8125rem", fontWeight: 700, color: "#5b21b6" }}>
        Détail organisateur (privé)
      </p>
      {loading ? <p className="av-analytics-muted" style={{ margin: 0 }}>Chargement du détail…</p> : null}
      {error ? (
        <p className="av-analytics-error" style={{ margin: 0 }}>
          {error}
          {!hasVotes || !hasOptions
            ? " — données absentes pour cette question."
            : ""}
        </p>
      ) : null}
      {!loading && !error ? (
        <>
          <div>
            <h3 className="av-analytics-section-title" style={{ fontSize: "0.95rem" }}>
              Résultats par réponse
            </h3>
            {String(result?.type || "").toUpperCase() === "RANKING" ? (
              <RankingResultsBlock results={result?.rankingResults} />
            ) : String(result?.type || "").toUpperCase() === "RATING" ? (
              <RatingResultsBlock results={result?.ratingResults} />
            ) : String(result?.type || "").toUpperCase() === "OPEN_TEXT" ||
              String(result?.type || "").toUpperCase() === "WORD_CLOUD" ? (
              <ContributionAnalyticsDetail pollId={pollId} type={result?.type} />
            ) : detailOptions.length ? (
              <ResultBarsChart
                options={detailOptions}
                accent={ACCENT}
                variant="dashboard"
                percentMayExceed100={Boolean(result?.percentMayExceed100) || isMulti}
                percentBaseLabel={
                  result?.percentMayExceed100 || isMulti
                    ? "Choix multiple : % = part des participants (base = répondants)."
                    : null
                }
                isQuiz={String(result?.type || "").toUpperCase() === "QUIZ"}
                quizRevealed={Boolean(result?.quizRevealed)}
              />
            ) : (
              <p className="av-analytics-muted" style={{ margin: 0 }}>
                Données absentes — aucune option enregistrée.
              </p>
            )}
          </div>

          {showHistoryCharts ? (
            <>
              <div>
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: "0.55rem",
                    flexWrap: "wrap",
                    marginBottom: "0.45rem",
                  }}
                >
                  <h3 className="av-analytics-section-title" style={{ margin: 0, fontSize: "0.95rem" }}>
                    Évolution des votes
                  </h3>
                  <div className="av-analytics-mode-switch" role="group" aria-label="Mode détail">
                    <button
                      type="button"
                      className={volumeMode === "period" ? "is-active" : ""}
                      onClick={() => setVolumeMode("period")}
                    >
                      Par période
                    </button>
                    <button
                      type="button"
                      className={volumeMode === "cumulative" ? "is-active" : ""}
                      onClick={() => setVolumeMode("cumulative")}
                    >
                      Cumulé
                    </button>
                  </div>
                </div>
                <p className="av-analytics-section-sub">
                  {historyMeasureIntervalLabelFr(history?.granularity)}
                </p>
                <VolumeHistoryChart
                  volume={history.volume}
                  accent={ACCENT}
                  mode={volumeMode}
                  granularity={
                    typeof history.granularity === "string"
                      ? history.granularity
                      : undefined
                  }
                  layout="dashboard"
                />
              </div>
              <div>
                <h3 className="av-analytics-section-title" style={{ fontSize: "0.95rem" }}>
                  Proportions dans le temps
                </h3>
                <ProportionsHistoryChart
                  series={history.options || []}
                  options={(result?.options || detailOptions).map((o) => ({
                    id: o.id,
                    label: o.label,
                  }))}
                  accent={ACCENT}
                  granularity={
                    typeof history.granularity === "string"
                      ? history.granularity
                      : undefined
                  }
                  disclaimer={
                    typeof history.disclaimer === "string"
                      ? history.disclaimer
                      : undefined
                  }
                  percentMayExceed100={Boolean(history.percentMayExceed100)}
                  layout="dashboard"
                />
              </div>
            </>
          ) : null}

          {singlePointOnly ? (
            <p className="av-analytics-muted" style={{ margin: 0 }}>
              Un seul point temporel disponible — courbe d’évolution non affichée (règle
              mini-site conservée).
            </p>
          ) : null}

          {!showHistoryCharts && !singlePointOnly && hasVotes ? (
            <p className="av-analytics-muted" style={{ margin: 0 }}>
              Historique temporel insuffisant pour cette question.
            </p>
          ) : null}
        </>
      ) : null}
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
  filtersOpen,
  setFiltersOpen,
  filtersActiveCount,
  timelineSeries,
  timelineGranularity,
  funnel,
  segments,
  lowParticipation,
  highParticipation,
  lot2a,
}) {
  const emptySelection = Boolean(lot2a?.emptySelection);
  const subTabs = listAnalysisSubTabs({
    emptySelection,
    grandTrends: lot2a?.grandTrends,
    multipleResults: lot2a?.multipleResults,
    quizResults: lot2a?.quizResults,
  });
  const [analysisSubTab, setAnalysisSubTab] = useState("synthesis");
  const activeSubTab = subTabs.some((t) => t.id === analysisSubTab)
    ? analysisSubTab
    : "synthesis";

  return (
    <div className="av-analytics-stack av-analytics-analysis">
      <div className="av-analytics-analysis-toolbar">
        <nav className="av-analytics-subtabs" aria-label="Sections d’analyse">
          {subTabs.map((t) => (
            <button
              key={t.id}
              type="button"
              className={`av-analytics-subtab${activeSubTab === t.id ? " is-active" : ""}`}
              aria-current={activeSubTab === t.id ? "page" : undefined}
              onClick={() => setAnalysisSubTab(t.id)}
            >
              {t.label}
            </button>
          ))}
        </nav>
        <div className="av-analytics-toolbar-actions">
          <button
            type="button"
            className="av-analytics-filters-toggle"
            aria-expanded={filtersOpen}
            onClick={() => setFiltersOpen((v) => !v)}
          >
            Filtres
            {filtersActiveCount > 0 ? (
              <span
                className="av-analytics-filter-badge"
                aria-label={`${filtersActiveCount} filtres actifs`}
              >
                {filtersActiveCount}
              </span>
            ) : null}
          </button>
          {filtersOpen ? (
            <button
              type="button"
              onClick={resetFilters}
              className="av-analytics-filters-reset"
            >
              Réinitialiser
            </button>
          ) : null}
        </div>
      </div>

      {filtersOpen ? (
        <section className="av-analytics-card av-analytics-card-pad">
          <div
            className="av-analytics-filters-grid"
            style={{
              display: "grid",
              gap: "0.62rem",
              gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 148px), 1fr))",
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
            <FilterField label="État de l’événement">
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
        </section>
      ) : null}

      {analysisError ? (
        <p className="av-analytics-error" style={{ margin: 0 }}>
          {analysisError}
        </p>
      ) : null}

      {analysisLoading ? (
        <p className="av-analytics-muted" style={{ margin: 0 }}>
          Mise à jour de l’analyse…
        </p>
      ) : null}

      {!analysisLoading && emptySelection ? (
        <section className="av-analytics-card av-analytics-card-pad">
          <h2 className="av-analytics-section-title">Sélection vide</h2>
          <p className="av-analytics-body" style={{ margin: 0, fontWeight: 600 }}>
            {(Array.isArray(lot2a?.notes) && lot2a.notes[0]) ||
              "Aucune question dans le périmètre filtré. Élargissez ou réinitialisez les filtres."}
          </p>
        </section>
      ) : null}

      {!analysisLoading && !emptySelection && activeSubTab === "synthesis" ? (
        <AnalysisSynthesisPanel lot2a={lot2a} funnel={funnel} />
      ) : null}

      {!analysisLoading && !emptySelection && activeSubTab === "participation" ? (
        <AnalysisParticipationPanel
          funnel={funnel}
          segments={segments}
          lowParticipation={lowParticipation}
          highParticipation={highParticipation}
          lot2a={lot2a}
        />
      ) : null}

      {!analysisLoading && !emptySelection && activeSubTab === "trends" ? (
        <AnalysisTrendsPanel grandTrends={lot2a?.grandTrends} />
      ) : null}

      {!analysisLoading && !emptySelection && activeSubTab === "multiple" ? (
        <AnalysisMultiplePanel multipleResults={lot2a?.multipleResults} />
      ) : null}

      {!analysisLoading && !emptySelection && activeSubTab === "quiz" ? (
        <QuizResultsPanel quizResults={lot2a?.quizResults} />
      ) : null}

      {!analysisLoading && !emptySelection && activeSubTab === "chronology" ? (
        <section className="av-analytics-card av-analytics-card-pad">
          <h2 className="av-analytics-section-title">Chronologie</h2>
          <p className="av-analytics-section-sub">
            {historyMeasureIntervalLabelFr(timelineGranularity)}
          </p>
          <CountHistoryChart
            points={timelineSeries}
            accent={ACCENT}
            granularity={timelineGranularity}
            title="Votes sur la sélection"
            seriesLabel="Votes"
            mode="period"
            layout="dashboard"
          />
          {formatPeakLines(timelineSeries).length ? (
            <div style={{ marginTop: "0.7rem" }}>
              <Lot2aObservations lines={formatPeakLines(timelineSeries)} />
            </div>
          ) : null}
        </section>
      ) : null}

      <style>{`
        .av-analytics-analysis {
          min-width: 0; max-width: 100%; width: 100%;
          overflow-x: clip;
        }
        .av-analytics-analysis-toolbar {
          display: flex; flex-wrap: wrap; align-items: center;
          justify-content: space-between; gap: 0.55rem 0.85rem;
          min-width: 0; max-width: 100%; width: 100%;
        }
        .av-analytics-toolbar-actions {
          display: inline-flex; align-items: center; gap: 0.45rem; flex-shrink: 0;
          min-width: 0; flex-wrap: wrap;
        }
        .av-analytics-filters-reset {
          display: inline-flex; align-items: center;
          padding: 0.4rem 0.65rem; border-radius: 9px;
          border: 1px solid #ddd6fe; background: #fff; color: #5b21b6;
          font-size: 0.78rem; font-weight: 700; cursor: pointer;
        }
        .av-analytics-subtabs {
          display: flex; flex-wrap: wrap; gap: 0.4rem;
          margin: 0; flex: 1 1 auto; min-width: 0; max-width: 100%;
        }
        .av-analytics-subtab {
          border: 1px solid #ddd6fe; background: #faf5ff; color: #5b21b6;
          border-radius: 10px; padding: 0.48rem 0.9rem; font-size: 0.875rem;
          font-weight: 750; cursor: pointer; white-space: nowrap;
          flex: 0 0 auto;
        }
        .av-analytics-subtab.is-active {
          background: linear-gradient(180deg, #8b5cf6 0%, #7c3aed 100%);
          color: #fff; border-color: #7c3aed;
          box-shadow: 0 4px 12px rgba(124, 58, 237, 0.18);
        }
        @media (max-width: 920px) {
          .av-analytics-analysis-toolbar { flex-direction: column; align-items: stretch; }
          .av-analytics-toolbar-actions { justify-content: flex-start; }
          .av-analytics-subtabs {
            overflow-x: auto; overflow-y: hidden; flex-wrap: nowrap;
            -webkit-overflow-scrolling: touch; padding-bottom: 0.1rem;
            max-width: 100%; width: 100%;
          }
        }
      `}</style>
    </div>
  );
}

function AnalysisSynthesisPanel({ lot2a, funnel }) {
  const synth = lot2a?.synthesis || {
    kpis: {
      participantsUnique: 0,
      questionsCount: Array.isArray(funnel) ? funnel.length : 0,
      totalVotes: 0,
      avgResponseRatePct: Number(lot2a?.participationExtremes?.avgRatePct || 0) || 0,
    },
    observations: [],
    highlights: [],
  };
  const k = synth.kpis || {};
  const highlights = Array.isArray(synth.highlights)
    ? synth.highlights
    : (synth.observations || []).map((text, i) => ({
        id: `obs-${i}`,
        icon: "empty",
        text,
      }));
  return (
    <div className="av-analytics-stack">
      <section className="av-analytics-grid-kpi">
        <Kpi
          label="Participants uniques"
          value={Number(k.participantsUnique || 0).toLocaleString("fr-FR")}
        />
        <Kpi
          label="Questions"
          value={Number(k.questionsCount || 0).toLocaleString("fr-FR")}
        />
        <Kpi
          label="Réponses"
          value={Number(k.totalVotes || 0).toLocaleString("fr-FR")}
        />
        <Kpi
          label="Participation moyenne"
          value={`${Number(k.avgResponseRatePct || 0).toLocaleString("fr-FR")} %`}
        />
      </section>
      <section className="av-analytics-card av-analytics-card-pad">
        <h2 className="av-analytics-section-title">Les faits marquants</h2>
        <p className="av-analytics-section-sub">
          Observations calculées dynamiquement sur le périmètre filtré.
        </p>
        <FactsHighlights items={highlights} />
      </section>
    </div>
  );
}

function AnalysisParticipationPanel({
  funnel,
  segments,
  lowParticipation,
  highParticipation,
  lot2a,
}) {
  const extremes = lot2a?.participationExtremes;
  const showLow = Array.isArray(lowParticipation) && lowParticipation.length > 0;
  const showHigh = Array.isArray(highParticipation) && highParticipation.length > 0;
  const showSegments = Array.isArray(segments) && segments.length > 0;
  const showFunnel = Array.isArray(funnel) && funnel.length > 0;
  const maxRate = Number(extremes?.max?.[0]?.responseRatePct || 0) || 0;
  const minRate = Number(extremes?.min?.[0]?.responseRatePct || 0) || 0;
  const equalObs =
    extremes?.allRatesEqual && Array.isArray(extremes?.observations)
      ? extremes.observations.slice(0, 1)
      : [];
  return (
    <div className="av-analytics-stack">
      <section className="av-analytics-grid-kpi">
        <Kpi
          label="Taux moyen"
          value={`${Number(extremes?.avgRatePct || 0).toLocaleString("fr-FR")} %`}
        />
        <Kpi label="Taux maximal" value={`${maxRate.toLocaleString("fr-FR")} %`} />
        <Kpi label="Taux minimal" value={`${minRate.toLocaleString("fr-FR")} %`} />
        <Kpi
          label="Écart"
          value={`${Number(extremes?.gapPct || 0).toLocaleString("fr-FR")} pts`}
        />
      </section>
      {equalObs.length ? (
        <section className="av-analytics-card av-analytics-card-pad">
          <Lot2aObservations lines={equalObs} />
        </section>
      ) : extremes && !extremes.allRatesEqual ? (
        <section className="av-analytics-card av-analytics-card-pad">
          <Lot2aObservations lines={extremes?.observations} />
        </section>
      ) : null}
      {showFunnel || showSegments ? (
        <section className="av-analytics-two">
          {showFunnel ? (
            <div className="av-analytics-card av-analytics-card-pad">
              <h2 className="av-analytics-section-title">Participation par question</h2>
              <ParticipationByQuestion rows={funnel} />
            </div>
          ) : null}
          {showSegments ? (
            <div className="av-analytics-card av-analytics-card-pad">
              <h2 className="av-analytics-section-title">Répartition par type</h2>
              <p className="av-analytics-section-sub">
                Pourcentage = moyenne des taux de participation des questions de ce type.
              </p>
              <SegmentsList rows={segments} />
            </div>
          ) : null}
        </section>
      ) : null}
      {showLow || showHigh ? (
        <section className="av-analytics-two">
          {showLow ? (
            <div className="av-analytics-card av-analytics-card-pad">
              <h2 className="av-analytics-section-title">Participation faible</h2>
              <InsightsList rows={lowParticipation} empty="" />
            </div>
          ) : null}
          {showHigh ? (
            <div className="av-analytics-card av-analytics-card-pad">
              <h2 className="av-analytics-section-title">Participation élevée</h2>
              <InsightsList rows={highParticipation} empty="" />
            </div>
          ) : null}
        </section>
      ) : null}
    </div>
  );
}

function AnalysisTrendsPanel({ grandTrends }) {
  const consensus = Array.isArray(grandTrends?.strongestConsensus)
    ? grandTrends.strongestConsensus
    : [];
  const shared = Array.isArray(grandTrends?.mostShared) ? grandTrends.mostShared : [];
  if (!consensus.length && !shared.length) {
    return (
      <section className="av-analytics-card av-analytics-card-pad">
        <h2 className="av-analytics-section-title">Tendances</h2>
        <p className="av-analytics-muted" style={{ margin: 0 }}>
          Aucune tendance à afficher sur le périmètre actuel.
        </p>
      </section>
    );
  }
  const consensusGroupTie = consensus.length > 1;
  const sharedGroupTie = shared.length > 1;
  return (
    <div className="av-analytics-stack">
      {consensus.length ? (
        <section className="av-analytics-stack" style={{ gap: "0.75rem" }}>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              gap: "0.55rem",
              alignItems: "flex-start",
              flexWrap: "wrap",
              minWidth: 0,
            }}
          >
            <div style={{ minWidth: 0, flex: "1 1 220px" }}>
              <h2 className="av-analytics-section-title" style={{ marginBottom: "0.25rem" }}>
                Consensus les plus marqués
              </h2>
              <p className="av-analytics-section-sub" style={{ marginBottom: 0 }}>
                Les questions ayant obtenu la plus forte adhésion à une réponse.
              </p>
            </div>
            {grandTrends?.methodologyTip ? (
              <button
                type="button"
                title={grandTrends.methodologyTip}
                className="av-analytics-filters-toggle"
                style={{ flexShrink: 0 }}
              >
                Méthode
              </button>
            ) : null}
          </div>
          <div className="av-analytics-trend-cards">
            {consensus.map((r) => (
              <TrendConsensusCard
                key={r.id}
                row={r}
                showExAequo={consensusGroupTie || Boolean(r.tiedForFirst)}
              />
            ))}
          </div>
        </section>
      ) : null}
      {shared.length ? (
        <section className="av-analytics-stack" style={{ gap: "0.75rem" }}>
          <div style={{ minWidth: 0 }}>
            <h2 className="av-analytics-section-title" style={{ marginBottom: "0.25rem" }}>
              Résultats les plus serrés
            </h2>
            <p className="av-analytics-section-sub" style={{ marginBottom: 0 }}>
              Les questions présentant le plus faible écart entre les deux réponses arrivées en tête.
            </p>
          </div>
          <div className="av-analytics-trend-cards">
            {shared.map((r) => (
              <TrendTightCard
                key={r.id}
                row={r}
                showExAequo={sharedGroupTie || Boolean(r.tiedForFirst)}
              />
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}

function absoluteBarWidth(pct) {
  const n = Number(pct) || 0;
  if (n <= 0) return "0%";
  return `${Math.min(100, Math.max(0, n))}%`;
}

function TrendExAequoBadge() {
  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        padding: "0.12rem 0.45rem",
        borderRadius: "999px",
        border: "1px solid #ddd6fe",
        background: "#f5f3ff",
        color: "#6d28d9",
        fontSize: "0.7rem",
        fontWeight: 800,
        letterSpacing: "0.02em",
      }}
    >
      Ex æquo
    </span>
  );
}

function TrendConsensusCard({ row, showExAequo }) {
  const first = Array.isArray(row?.top) && row.top.length ? row.top[0] : null;
  const pct = Number(row?.topPct || first?.votePct || 0) || 0;
  const votes = Number(first?.voteCount || 0) || 0;
  const respondents = Number(row?.voteCount || 0) || 0;
  const label = (first?.label || "").trim() || "—";
  const qLabel = (row?.label || "").trim() || "Question";
  return (
    <article className="av-analytics-card av-analytics-card-pad" style={{ display: "grid", gap: "0.55rem" }}>
      <div style={{ display: "flex", alignItems: "center", gap: "0.45rem", flexWrap: "wrap" }}>
        <span style={{ color: "#7c3aed", fontSize: "0.78rem", fontWeight: 800 }}>
          #{Number(row?.order || 0) + 1}
        </span>
        {showExAequo ? <TrendExAequoBadge /> : null}
      </div>
      <h3
        className="av-analytics-section-title"
        style={{ margin: 0, fontSize: "0.95rem", lineHeight: 1.35 }}
      >
        {qLabel}
      </h3>
      <p className="av-analytics-kpi-value" style={{ color: ACCENT }}>
        {pct.toLocaleString("fr-FR")} %
      </p>
      <p style={{ margin: 0, color: "#334155", fontSize: "0.86rem", fontWeight: 700, overflowWrap: "anywhere" }}>
        {label}
      </p>
      <div style={{ height: 10, borderRadius: 999, background: "#f5f3ff", overflow: "hidden", width: "100%" }}>
        <div
          style={{
            height: "100%",
            width: absoluteBarWidth(pct),
            background: `linear-gradient(90deg, #a78bfa, ${ACCENT})`,
          }}
        />
      </div>
      <p style={{ margin: 0, color: "#64748b", fontSize: "0.78rem", fontWeight: 650 }}>
        {votes.toLocaleString("fr-FR")} vote{votes > 1 ? "s" : ""} ·{" "}
        {respondents.toLocaleString("fr-FR")} répondant{respondents > 1 ? "s" : ""}
      </p>
    </article>
  );
}

function TrendTightCard({ row, showExAequo }) {
  const first = Array.isArray(row?.top) && row.top.length ? row.top[0] : null;
  const second =
    row?.tiedForFirst && Array.isArray(row?.top) && row.top.length > 1
      ? row.top[1]
      : row?.second || null;
  const firstVotes = Number(first?.voteCount || 0) || 0;
  const secondVotes = Number(second?.voteCount || 0) || 0;
  const firstPct = Number(first?.votePct || 0) || 0;
  const secondPct = Number(second?.votePct || 0) || 0;
  const gapPts = Number(row?.gapPct || 0) || 0;
  const gapVotes = Math.max(0, firstVotes - secondVotes);
  const respondents = Number(row?.voteCount || 0) || 0;
  const qLabel = (row?.label || "").trim() || "Question";
  return (
    <article className="av-analytics-card av-analytics-card-pad" style={{ display: "grid", gap: "0.55rem" }}>
      <div style={{ display: "flex", alignItems: "center", gap: "0.45rem", flexWrap: "wrap" }}>
        <span style={{ color: "#7c3aed", fontSize: "0.78rem", fontWeight: 800 }}>
          #{Number(row?.order || 0) + 1}
        </span>
        {showExAequo ? <TrendExAequoBadge /> : null}
      </div>
      <h3
        className="av-analytics-section-title"
        style={{ margin: 0, fontSize: "0.95rem", lineHeight: 1.35 }}
      >
        {qLabel}
      </h3>
      <p className="av-analytics-kpi-value" style={{ color: ACCENT }}>
        {gapPts.toLocaleString("fr-FR")} pts
      </p>
      <div style={{ display: "grid", gap: "0.4rem" }}>
        <TrendOptionRow
          label={(first?.label || "").trim() || "—"}
          votes={firstVotes}
          pct={firstPct}
          tone="primary"
        />
        {second ? (
          <TrendOptionRow
            label={(second?.label || "").trim() || "—"}
            votes={secondVotes}
            pct={secondPct}
            tone="secondary"
          />
        ) : null}
      </div>
      <p style={{ margin: 0, color: "#64748b", fontSize: "0.78rem", fontWeight: 650 }}>
        {respondents.toLocaleString("fr-FR")} répondant{respondents > 1 ? "s" : ""} · écart{" "}
        {gapVotes.toLocaleString("fr-FR")} vote{gapVotes > 1 ? "s" : ""}
      </p>
    </article>
  );
}

function TrendOptionRow({ label, votes, pct, tone }) {
  const bar =
    tone === "secondary"
      ? "linear-gradient(90deg, #c4b5fd, #8b5cf6)"
      : `linear-gradient(90deg, #a78bfa, ${ACCENT})`;
  return (
    <div style={{ display: "grid", gap: "0.22rem", minWidth: 0 }}>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          gap: "0.45rem",
          flexWrap: "wrap",
          alignItems: "baseline",
        }}
      >
        <span style={{ color: "#1e1b4b", fontSize: "0.82rem", fontWeight: 700, overflowWrap: "anywhere", minWidth: 0 }}>
          {label}
        </span>
        <span style={{ color: "#5b21b6", fontSize: "0.78rem", fontWeight: 800 }}>
          {votes.toLocaleString("fr-FR")} · {pct.toLocaleString("fr-FR")} %
        </span>
      </div>
      <div style={{ height: 10, borderRadius: 999, background: "#f5f3ff", overflow: "hidden", width: "100%" }}>
        <div style={{ height: "100%", width: absoluteBarWidth(pct), background: bar }} />
      </div>
    </div>
  );
}

function AnalysisMultiplePanel({ multipleResults }) {
  const rows = Array.isArray(multipleResults?.questions) ? multipleResults.questions : [];
  if (!rows.length) {
    return (
      <section className="av-analytics-card av-analytics-card-pad">
        <p className="av-analytics-muted" style={{ margin: 0 }}>
          Aucun choix multiple dans le périmètre.
        </p>
      </section>
    );
  }
  return (
    <div className="av-analytics-stack">
      {rows.map((q) => (
        <section key={q.id} className="av-analytics-card av-analytics-card-pad">
          <h2 className="av-analytics-section-title" style={{ overflowWrap: "anywhere" }}>
            #{Number(q.order || 0) + 1} « {(q.label || "").trim() || "Question"} »
          </h2>
          <p className="av-analytics-section-sub">
            {Number(q.participants || 0).toLocaleString("fr-FR")} participant
            {Number(q.participants || 0) > 1 ? "s" : ""} ·{" "}
            {Number(q.selections || 0).toLocaleString("fr-FR")} sélection
            {Number(q.selections || 0) > 1 ? "s" : ""} · moy.{" "}
            {Number(q.avgOptionsPerRespondent || 0).toLocaleString("fr-FR")} option
            {Number(q.avgOptionsPerRespondent || 0) > 1 ? "s" : ""} / répondant
          </p>
          <p style={{ margin: "0 0 0.55rem", color: "#64748b", fontSize: "0.78rem", fontWeight: 650 }}>
            Plusieurs réponses étant possibles, le total des pourcentages peut dépasser 100 %.
          </p>
          <div style={{ display: "grid", gap: "0.45rem" }}>
            {(q.options || []).map((o) => {
              const pct = Number(o.respondentPct || 0) || 0;
              return (
                <div key={o.id} style={{ display: "grid", gap: "0.22rem" }}>
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      gap: "0.45rem",
                      flexWrap: "wrap",
                      minWidth: 0,
                    }}
                  >
                    <span
                      style={{
                        color: "#1e1b4b",
                        fontSize: "0.82rem",
                        fontWeight: 700,
                        overflowWrap: "anywhere",
                        minWidth: 0,
                        flex: "1 1 8rem",
                      }}
                    >
                      {o.label}
                    </span>
                    <span style={{ color: "#5b21b6", fontSize: "0.78rem", fontWeight: 800 }}>
                      {Number(o.voteCount || 0).toLocaleString("fr-FR")} ·{" "}
                      {pct.toLocaleString("fr-FR")} %
                    </span>
                  </div>
                  <div
                    style={{
                      height: 10,
                      borderRadius: 999,
                      background: "#f5f3ff",
                      overflow: "hidden",
                      width: "100%",
                    }}
                  >
                    <div
                      style={{
                        height: "100%",
                        width: absoluteBarWidth(pct),
                        background: `linear-gradient(90deg, #a78bfa, ${ACCENT})`,
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}

function Kpi({ label, value }) {
  return (
    <article className="av-analytics-card av-analytics-card-pad" style={{ minWidth: 0, maxWidth: "100%" }}>
      <p className="av-analytics-kpi-label">{label}</p>
      <p className="av-analytics-kpi-value">
        {typeof value === "number" ? value.toLocaleString("fr-FR") : value}
      </p>
    </article>
  );
}

function FactsHighlights({ items }) {
  if (!Array.isArray(items) || !items.length) {
    return (
      <p className="av-analytics-muted" style={{ margin: 0 }}>
        Aucun fait marquant sur le périmètre actuel.
      </p>
    );
  }
  return (
    <div style={{ display: "grid", gap: "0.65rem" }}>
      {items.map((item) => (
        <div
          key={item.id || item.text}
          style={{
            display: "grid",
            gridTemplateColumns: "auto 1fr",
            gap: "0.65rem",
            alignItems: "flex-start",
          }}
        >
          <span
            aria-hidden="true"
            style={{
              width: 28,
              height: 28,
              borderRadius: 8,
              background: "#f5f3ff",
              border: "1px solid #e9e0ff",
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              color: "#7c3aed",
              fontSize: "0.85rem",
              fontWeight: 800,
              flexShrink: 0,
            }}
          >
            {highlightIconGlyph(item.icon)}
          </span>
          <p
            style={{
              margin: 0,
              color: "#1e1b4b",
              fontSize: "0.95rem",
              fontWeight: 700,
              lineHeight: 1.4,
            }}
          >
            {item.text}
          </p>
        </div>
      ))}
    </div>
  );
}

function highlightIconGlyph(icon) {
  switch (icon) {
    case "check":
      return "✓";
    case "users":
      return "◎";
    case "equal":
      return "=";
    case "gap":
      return "↔";
    case "multi":
      return "≡";
    case "quiz":
      return "?";
    default:
      return "·";
  }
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
    <div style={{ display: "grid", gap: "0.45rem", minWidth: 0, maxWidth: "100%" }}>
      {rows.map((r, idx) => {
        const n = Number(r?.participants || 0) || 0;
        const rate = Number(r?.responseRatePct || 0) || 0;
        return (
          <div
            key={r?.questionId || r?.id || idx}
            style={{
              display: "grid",
              gap: "0.32rem",
              padding: "0.38rem 0.44rem",
              border: "1px solid #e9e0ff",
              borderRadius: "9px",
              background: "#fff",
              minWidth: 0,
              maxWidth: "100%",
              boxSizing: "border-box",
            }}
          >
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "auto minmax(0, 1fr)",
                gap: "0.35rem 0.45rem",
                alignItems: "start",
                minWidth: 0,
              }}
            >
              <span style={{ fontSize: "0.75rem", color: "#7c3aed", fontWeight: 700 }}>
                #{Number(r?.order ?? idx) + 1}
              </span>
              <div style={{ display: "grid", gap: "0.18rem", minWidth: 0 }}>
                <strong
                  style={{
                    fontSize: "0.8rem",
                    color: "#1e1b4b",
                    overflowWrap: "anywhere",
                    minWidth: 0,
                  }}
                >
                  {r?.label || `Question ${idx + 1}`}
                </strong>
                <span style={{ fontSize: "0.75rem", color: "#5b21b6", fontWeight: 800 }}>
                  {n.toLocaleString("fr-FR")} participant{n > 1 ? "s" : ""} ·{" "}
                  {rate.toLocaleString("fr-FR")} %
                </span>
              </div>
            </div>
            <div
              style={{
                height: "8px",
                borderRadius: "999px",
                background: "#f5f3ff",
                overflow: "hidden",
                width: "100%",
              }}
            >
              <div
                style={{
                  height: "100%",
                  width: `${Math.max(3, Math.round((n / max) * 100))}%`,
                  background: `linear-gradient(90deg, #a78bfa, ${ACCENT})`,
                }}
              />
            </div>
            {idx > 0 && Number(r?.dropOffPct || 0) > 0 ? (
              <span style={{ fontSize: "0.72rem", color: "#be123c", fontWeight: 700, overflowWrap: "anywhere" }}>
                Baisse vs question précédente :{" "}
                {Number(r?.dropOffPct || 0).toLocaleString("fr-FR")} %
              </span>
            ) : null}
          </div>
        );
      })}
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
    <div style={{ display: "grid", gap: "0.5rem", minWidth: 0, maxWidth: "100%" }}>
      {rows.map((r, idx) => (
        <div
          key={`${r?.type || idx}`}
          style={{
            display: "grid",
            gridTemplateColumns: "minmax(0, 1fr) auto auto",
            alignItems: "center",
            gap: "0.45rem",
            padding: "0.5rem 0.56rem",
            border: "1px solid #e9e0ff",
            borderRadius: "10px",
            background: "#faf5ff",
            minWidth: 0,
            maxWidth: "100%",
            boxSizing: "border-box",
          }}
        >
          <strong style={{ color: "#1e1b4b", fontSize: "0.8rem", overflowWrap: "anywhere", minWidth: 0 }}>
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

/** Lot 2A — observations factuelles compactes (pas d’IA / reco). */
function Lot2aObservations({ lines, reliabilityNotes, reliable }) {
  const obs = Array.isArray(lines) ? lines : [];
  const notes = Array.isArray(reliabilityNotes) ? reliabilityNotes : [];
  if (!obs.length && !notes.length) {
    return (
      <p style={{ margin: 0, color: "#64748b", fontSize: "0.875rem", fontWeight: 600 }}>
        Données insuffisantes sur le périmètre actuel.
      </p>
    );
  }
  return (
    <div style={{ display: "grid", gap: "0.4rem" }}>
      {reliable === false ? (
        <p
          style={{
            margin: 0,
            color: "#9a3412",
            fontSize: "0.78rem",
            fontWeight: 700,
            background: "#fff7ed",
            border: "1px solid #fed7aa",
            borderRadius: "8px",
            padding: "0.4rem 0.55rem",
          }}
        >
          Indicateur non fiable — voir précisions ci-dessous.
        </p>
      ) : null}
      {obs.map((line, idx) => (
        <p key={`o-${idx}`} className="av-analytics-body" style={{ margin: 0, fontWeight: 600 }}>
          — {line}
        </p>
      ))}
      {notes.map((line, idx) => (
        <p
          key={`n-${idx}`}
          style={{ margin: 0, color: "#9a3412", fontSize: "0.78rem", fontWeight: 650 }}
        >
          Note : {line}
        </p>
      ))}
    </div>
  );
}

/** Lot 2A #01 — Engagement des participants (événementiel). */
function EngagementPanel({ engagement, loading }) {
  if (loading && !engagement) {
    return (
      <section className="av-analytics-card av-analytics-card-pad">
        <h2 className="av-analytics-section-title">Engagement des participants</h2>
        <p className="av-analytics-muted">Chargement…</p>
      </section>
    );
  }
  if (!engagement) return null;
  const cats = Array.isArray(engagement.categories) ? engagement.categories : [];
  const maxPct = Math.max(1, ...cats.map((c) => Number(c?.pct || 0)));
  const proposed = Number(engagement.proposedCount || 0) || 0;
  const avg = Number(engagement.avgQuestionsAnswered || 0) || 0;
  const avgLabel =
    proposed > 0
      ? `${avg.toLocaleString("fr-FR")} / ${proposed.toLocaleString("fr-FR")}`
      : avg.toLocaleString("fr-FR");
  return (
    <section className="av-analytics-card av-analytics-card-pad">
      <h2 className="av-analytics-section-title">Engagement des participants</h2>
      <p className="av-analytics-section-sub">
        Analyse de la participation sur les {proposed.toLocaleString("fr-FR")} question
        {proposed > 1 ? "s" : ""} proposée{proposed > 1 ? "s" : ""}.
      </p>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))",
          gap: "0.55rem",
          marginBottom: "0.75rem",
        }}
      >
        <MiniStat label="Questions répondues en moyenne" value={avgLabel} />
        <MiniStat
          label="Participation complète"
          value={`${Number(engagement.completeParticipationRatePct || 0).toLocaleString("fr-FR")} %`}
        />
        <MiniStat
          label="Participants"
          value={Number(engagement.participantsUnique || 0).toLocaleString("fr-FR")}
        />
      </div>
      {engagement.reliable === false ? (
        <p
          style={{
            margin: "0 0 0.65rem",
            color: "#9a3412",
            fontSize: "0.78rem",
            fontWeight: 700,
            background: "#fff7ed",
            border: "1px solid #fed7aa",
            borderRadius: "8px",
            padding: "0.4rem 0.55rem",
          }}
        >
          Engagement signalé comme non fiable.
        </p>
      ) : null}
      <div style={{ display: "grid", gap: "0.42rem" }}>
        {cats.map((c) => {
          const pct = Number(c?.pct || 0) || 0;
          const n = Number(c?.participants || 0) || 0;
          return (
            <div key={c.id || c.label} style={{ display: "grid", gap: "0.28rem" }}>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  gap: "0.5rem",
                  alignItems: "baseline",
                }}
              >
                <strong style={{ color: "#1e1b4b", fontSize: "0.8rem" }}>{c.label}</strong>
                <span style={{ color: "#5b21b6", fontSize: "0.75rem", fontWeight: 800 }}>
                  {n.toLocaleString("fr-FR")} · {pct.toLocaleString("fr-FR")} %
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
                    width: `${Math.max(pct > 0 ? 3 : 0, Math.round((pct / maxPct) * 100))}%`,
                    background: `linear-gradient(90deg, #a78bfa, ${ACCENT})`,
                  }}
                />
              </div>
            </div>
          );
        })}
      </div>
      {Array.isArray(engagement.reliabilityNotes) && engagement.reliabilityNotes.length ? (
        <div style={{ marginTop: "0.65rem", display: "grid", gap: "0.28rem" }}>
          {engagement.reliabilityNotes.map((note, idx) => (
            <p
              key={idx}
              style={{ margin: 0, color: "#9a3412", fontSize: "0.74rem", fontWeight: 650 }}
            >
              Note : {note}
            </p>
          ))}
        </div>
      ) : null}
    </section>
  );
}

function MiniStat({ label, value }) {
  return (
    <div
      style={{
        border: "1px solid #e9e0ff",
        borderRadius: "10px",
        background: "#faf5ff",
        padding: "0.48rem 0.55rem",
      }}
    >
      <p style={{ margin: "0 0 0.2rem", color: "#6d28d9", fontSize: "0.7rem", fontWeight: 750 }}>
        {label}
      </p>
      <p
        style={{
          margin: 0,
          color: "#1e1b4b",
          fontSize: "1.05rem",
          fontWeight: 800,
          letterSpacing: "-0.02em",
        }}
      >
        {value}
      </p>
    </div>
  );
}

/** Lot 2A — Résultats des quiz (périmètre Analyse). */
function QuizResultsPanel({ quizResults }) {
  if (!quizResults?.present) {
    return (
      <section className="av-analytics-card av-analytics-card-pad">
        <p className="av-analytics-muted" style={{ margin: 0 }}>
          Aucun quiz dans le périmètre.
        </p>
      </section>
    );
  }
  const rows = Array.isArray(quizResults?.questions) ? quizResults.questions : [];
  const totalEval = Number(quizResults?.totalEvaluable || 0) || 0;
  const totalCorrect = Number(quizResults?.totalCorrect || 0) || 0;
  const totalWrong = Math.max(0, totalEval - totalCorrect);
  const globalPct = Number(quizResults?.globalSuccessRatePct || 0) || 0;
  const wrongPct =
    totalEval > 0
      ? Math.round((totalWrong / totalEval) * 1000) / 10
      : 0;
  const showRankings = rows.filter((r) => r.successRatePct != null).length > 1;
  const obsLines = showRankings
    ? quizResults?.observations
    : (quizResults?.observations || []).filter(
        (l) => !/Mieux réussie|Moins réussie|ex æquo/i.test(String(l || "")),
      );
  return (
    <div className="av-analytics-stack">
      <section className="av-analytics-grid-kpi-3">
        <Kpi
          label="Taux de réussite"
          value={
            quizResults?.globalSuccessRatePct == null
              ? "—"
              : `${globalPct.toLocaleString("fr-FR")} %`
          }
        />
        <Kpi label="Bonnes réponses" value={totalCorrect.toLocaleString("fr-FR")} />
        <Kpi label="Réponses incorrectes" value={totalWrong.toLocaleString("fr-FR")} />
      </section>
      <section className="av-analytics-card av-analytics-card-pad">
        <h2 className="av-analytics-section-title">Répartition des réponses évaluables</h2>
        <p className="av-analytics-section-sub">
          Les absences de réponse ne sont pas comptabilisées.
        </p>
        <div
          style={{
            height: 14,
            borderRadius: 999,
            background: "#fee2e2",
            overflow: "hidden",
            display: "flex",
          }}
          role="img"
          aria-label={`${globalPct.toLocaleString("fr-FR")} % de réussite, ${wrongPct.toLocaleString("fr-FR")} % incorrectes`}
        >
          <div
            style={{
              height: "100%",
              width: absoluteBarWidth(globalPct),
              background: "#16a34a",
            }}
          />
          <div
            style={{
              height: "100%",
              width: absoluteBarWidth(wrongPct),
              background: "#dc2626",
            }}
          />
        </div>
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: "0.75rem 1.1rem",
            marginTop: "0.65rem",
            fontSize: "0.8rem",
            fontWeight: 700,
            color: "#334155",
          }}
        >
          <span>
            <span style={{ color: "#16a34a" }}>●</span> Bonnes réponses{" "}
            {globalPct.toLocaleString("fr-FR")} %
          </span>
          <span>
            <span style={{ color: "#dc2626" }}>●</span> Réponses incorrectes{" "}
            {wrongPct.toLocaleString("fr-FR")} %
          </span>
          <span style={{ color: "#64748b", fontWeight: 650 }}>
            {totalEval.toLocaleString("fr-FR")} évaluable{totalEval > 1 ? "s" : ""}
          </span>
        </div>
        {showRankings && Array.isArray(obsLines) && obsLines.length ? (
          <div style={{ marginTop: "0.85rem" }}>
            <Lot2aObservations lines={obsLines} />
          </div>
        ) : null}
      </section>
      {rows.map((r) => {
        const rate =
          r.successRatePct == null
            ? r.correctionAvailable === false
              ? "Correction indisponible"
              : "Sans réponse"
            : `${Number(r.successRatePct).toLocaleString("fr-FR")} %`;
        const success = Number(r.successRatePct || 0) || 0;
        const wrong = r.successRatePct == null ? 0 : Math.max(0, 100 - success);
        const incorrectCount =
          r.correctCount != null
            ? Math.max(0, Number(r.respondents || 0) - Number(r.correctCount || 0))
            : null;
        return (
          <section key={r.id} className="av-analytics-card av-analytics-card-pad">
            <h2 className="av-analytics-section-title" style={{ overflowWrap: "anywhere" }}>
              #{Number(r.order || 0) + 1} « {(r.label || "").trim() || "Quiz"} »
            </h2>
            <p className="av-analytics-section-sub">
              {Number(r.respondents || 0).toLocaleString("fr-FR")} répondant
              {Number(r.respondents || 0) > 1 ? "s" : ""}
              {r.correctCount != null
                ? ` · ${Number(r.correctCount).toLocaleString("fr-FR")} bonne${
                    Number(r.correctCount) > 1 ? "s" : ""
                  } · ${Number(incorrectCount || 0).toLocaleString("fr-FR")} incorrecte${
                    Number(incorrectCount || 0) > 1 ? "s" : ""
                  }`
                : ""}{" "}
              · {rate}
            </p>
            {r.successRatePct != null ? (
              <div
                style={{
                  height: 10,
                  borderRadius: 999,
                  background: "#fee2e2",
                  overflow: "hidden",
                  display: "flex",
                }}
              >
                <div
                  style={{
                    height: "100%",
                    width: absoluteBarWidth(success),
                    background: "#16a34a",
                  }}
                />
                <div
                  style={{
                    height: "100%",
                    width: absoluteBarWidth(wrong),
                    background: "#dc2626",
                  }}
                />
              </div>
            ) : null}
          </section>
        );
      })}
    </div>
  );
}

function ContributionAnalyticsSummary({ question }) {
  const type = String(question?.type || "").toLowerCase();
  if (type === "open_text") {
    const results = question?.openTextResults;
    const total = Number(results?.contributionCount ?? question?.voteCount) || 0;
    return (
      <div style={{ marginTop: "0.75rem", display: "grid", gap: "0.35rem" }}>
        <p style={{ margin: 0 }}>{total} contribution{total > 1 ? "s" : ""}</p>
        {question?.openTextPublic === false || results?.publicEnabled === false ? (
          <p style={{ margin: 0 }}>Collecte privée.</p>
        ) : (
          <p style={{ margin: 0 }}>
            En attente {results?.pendingCount || 0} · Approuvées {results?.approvedCount || 0} · Masquées {results?.hiddenCount || 0}
          </p>
        )}
        {total === 0 ? <p style={{ margin: 0 }}>Aucune contribution reçue.</p> : null}
      </div>
    );
  }
  const results = question?.wordCloudResults;
  const participants = Number(results?.participantCount ?? question?.voteCount) || 0;
  return (
    <div style={{ marginTop: "0.75rem", display: "grid", gap: "0.45rem" }}>
      <p style={{ margin: 0 }}>
        {participants} participant{participants > 1 ? "s" : ""} · {results?.distinctCount || 0} terme{(results?.distinctCount || 0) > 1 ? "s" : ""}
      </p>
      {results?.terms?.length ? (
        <WordCloudResultsBlock results={results} />
      ) : (
        <p style={{ margin: 0 }}>
          {participants > 0 ? "Aucun terme approuvé pour le moment." : "Aucune contribution reçue."}
        </p>
      )}
    </div>
  );
}

function ContributionAnalyticsDetail({ pollId, type }) {
  const [rows, setRows] = useState([]);
  const [cursor, setCursor] = useState(null);
  const [termOffset, setTermOffset] = useState(0);
  const [nextCursor, setNextCursor] = useState(null);
  const [nextTermOffset, setNextTermOffset] = useState(null);
  const [approvedOccurrences, setApprovedOccurrences] = useState(0);
  const wordCloud = String(type || "").toUpperCase() === "WORD_CLOUD";

  async function load(reset) {
    const query = wordCloud
      ? `?termOffset=${reset ? 0 : termOffset}&limit=40`
      : reset || !cursor
        ? "?limit=40"
        : `?limit=40&cursor=${encodeURIComponent(cursor)}`;
    const res = await fetch(`${apiBaseBrowser()}/polls/${encodeURIComponent(pollId)}/contributions${query}`, {
      credentials: "include",
    });
    if (!res.ok) return;
    const data = await res.json();
    const nextRows = wordCloud ? data.terms || [] : data.items || [];
    setRows((prev) => (reset ? nextRows : [...prev, ...nextRows]));
    setNextCursor(data.nextCursor || null);
    setCursor(data.nextCursor || null);
    setNextTermOffset(data.nextTermOffset ?? null);
    setTermOffset(data.nextTermOffset ?? 0);
    setApprovedOccurrences(Number(data.approvedOccurrences) || 0);
  }

  useEffect(() => {
    if (!pollId) return undefined;
    void load(true);
    return undefined;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pollId, type]);

  if (wordCloud) {
    return (
      <div style={{ marginTop: "0.75rem", overflowX: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.86rem" }}>
          <thead>
            <tr>
              <th align="left">Terme</th>
              <th align="left">Occurrences</th>
              <th align="left">Pourcentage</th>
              <th align="left">État</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.term}>
                <td>{row.displayText || row.term}</td>
                <td>{row.count}</td>
                <td>
                  {row.status === "APPROVED" && approvedOccurrences > 0
                    ? `${Math.round((Number(row.count) / approvedOccurrences) * 1000) / 10} %`
                    : "—"}
                </td>
                <td>{row.status === "APPROVED" ? "Approuvé" : row.status === "HIDDEN" ? "Masqué" : "En attente"}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {nextTermOffset != null ? (
          <button type="button" onClick={() => load(false)}>Afficher plus de termes</button>
        ) : null}
      </div>
    );
  }

  return (
    <ul style={{ marginTop: "0.75rem", paddingLeft: 0, listStyle: "none", display: "grid", gap: "0.45rem" }}>
      {rows.map((row) => (
        <li key={row.id} style={{ padding: "0.55rem 0.65rem", border: "1px solid #e2e8f0", borderRadius: 10 }}>
          <div>{row.text}</div>
          <div style={{ fontSize: "0.78rem", color: "#64748b" }}>{row.status}</div>
        </li>
      ))}
      {nextCursor ? (
        <button type="button" onClick={() => load(false)}>Afficher plus de contributions</button>
      ) : null}
    </ul>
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
