"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { AdminPageHeader } from "@/components/admin/AdminPageHeader";
import {
  AccountDashboardInsights,
  accountDashboardCss,
} from "@/components/accountDashboard/AccountDashboardPanels";
import { IconShareLink } from "@/components/accountDashboard/AccountDashboardIcons";
import {
  ADMIN_CONTENT_PADDING,
  adminContentMaxWidth,
} from "@/lib/adminLayout";
import { adminFetch, apiBaseBrowser } from "@/lib/config";
import {
  PERIOD_PRESETS,
  accountPeriodLabelFr,
  buildAccountDashboardQuery,
  normalizeAccountDashboardResponse,
} from "@/lib/accountDashboard";

function mapApiError(body, status) {
  const code = String(body?.error || "").trim();
  const message = typeof body?.message === "string" ? body.message.trim() : "";
  return message || code || `Erreur ${status}`;
}

export default function AdminAccountAnalyticsPage() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [data, setData] = useState(() => normalizeAccountDashboardResponse(null));
  const [periodPreset, setPeriodPreset] = useState("all");
  const [eventId, setEventId] = useState("");
  const [shareHours, setShareHours] = useState("168");
  const [shareLoading, setShareLoading] = useState(false);
  const [shareUrl, setShareUrl] = useState("");
  const [shareExpiresAt, setShareExpiresAt] = useState("");
  const [shareLinks, setShareLinks] = useState([]);
  const [shareOpen, setShareOpen] = useState(false);
  const [revokeBusyId, setRevokeBusyId] = useState(null);
  const [deleteBusyId, setDeleteBusyId] = useState(null);
  const [deleteAllBusy, setDeleteAllBusy] = useState(false);
  const [copyFlashId, setCopyFlashId] = useState(null);
  const [exportBusy, setExportBusy] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [exportError, setExportError] = useState(null);
  const [isMobile, setIsMobile] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const exportRef = useRef(null);

  /** Init légère depuis ?eventId=&preset= (lien stats événement → tableau de bord). */
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const eid = String(params.get("eventId") || "").trim();
    if (eid) setEventId(eid);
    const preset = String(params.get("preset") || "").trim().toLowerCase();
    if (PERIOD_PRESETS.some((p) => p.value === preset)) {
      setPeriodPreset(preset);
    }
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return undefined;
    const m = window.matchMedia("(max-width: 960px)");
    const apply = () => setIsMobile(m.matches);
    apply();
    m.addEventListener("change", apply);
    return () => m.removeEventListener("change", apply);
  }, []);

  useEffect(() => {
    const qs = buildAccountDashboardQuery({
      preset: periodPreset,
      eventId,
    }).toString();
    let cancelled = false;
    (async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await adminFetch(
          `${apiBaseBrowser()}/analytics/account${qs ? `?${qs}` : ""}`,
        );
        const body = await res.json().catch(() => ({}));
        if (cancelled) return;
        if (!res.ok) throw new Error(mapApiError(body, res.status));
        setData(normalizeAccountDashboardResponse(body));
      } catch (e) {
        if (cancelled) return;
        setData(normalizeAccountDashboardResponse(null));
        setError(e.message || "Chargement impossible.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [periodPreset, eventId]);

  const loadShareLinks = async () => {
    try {
      const res = await adminFetch(`${apiBaseBrowser()}/analytics/account/share-links`);
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(mapApiError(body, res.status));
      setShareLinks(Array.isArray(body.links) ? body.links : []);
    } catch {
      setShareLinks([]);
    }
  };

  useEffect(() => {
    void loadShareLinks();
  }, []);

  useEffect(() => {
    if (!exportOpen) return undefined;
    const onDoc = (e) => {
      if (!exportRef.current) return;
      if (!exportRef.current.contains(/** @type {Node} */ (e.target))) {
        setExportOpen(false);
      }
    };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, [exportOpen]);

  const summary = data.summary;
  const events = data.events;
  const monthly = data.activityEvolution;
  const typeRows = data.questionTypeAnalysis;
  const eventOptions = useMemo(() => {
    const opts = Array.isArray(data.eventOptions) ? data.eventOptions : [];
    return opts.length
      ? opts
      : events.map((e) => ({ id: e.id, title: e.title, createdAt: e.createdAt }));
  }, [data.eventOptions, events]);

  const activeFiltersCount =
    (periodPreset && periodPreset !== "all" ? 1 : 0) + (eventId ? 1 : 0);

  const resetFilters = () => {
    setPeriodPreset("all");
    setEventId("");
  };

  /**
   * @param {"csv"|"xlsx"} kind
   * @param {"complet"|"filtres"} scope
   */
  function buildExportUrl(kind, scope) {
    const base = `${apiBaseBrowser()}/analytics/account/export.${kind}`;
    const params = new URLSearchParams();
    if (scope === "complet") {
      params.set("scope", "complet");
    } else {
      const qs = buildAccountDashboardQuery({
        preset: periodPreset,
        eventId,
      });
      qs.forEach((value, key) => params.set(key, value));
    }
    const qs = params.toString();
    return qs ? `${base}?${qs}` : base;
  }

  /**
   * @param {"csv"|"xlsx"} kind
   * @param {"complet"|"filtres"} scope
   */
  const downloadExport = async (kind, scope) => {
    if (exportBusy) return;
    setExportBusy(true);
    setExportOpen(false);
    setExportError(null);
    try {
      const res = await adminFetch(buildExportUrl(kind, scope));
      const contentType = String(res.headers.get("content-type") || "");
      if (!res.ok) {
        const body = contentType.includes("json")
          ? await res.json().catch(() => ({}))
          : {};
        throw new Error(mapApiError(body, res.status));
      }
      if (contentType.includes("json")) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body?.error || "Export impossible.");
      }
      const blob = await res.blob();
      const cd = res.headers.get("content-disposition") || "";
      const match = /filename="?([^";]+)"?/i.exec(cd);
      const fallbackStamp = new Date().toLocaleDateString("en-CA", {
        timeZone: "Europe/Paris",
      });
      const filename =
        match?.[1] ||
        (kind === "xlsx"
          ? `avote-tableau-de-bord-${fallbackStamp}.xlsx`
          : `avote-tableau-de-bord-${fallbackStamp}.csv`);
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
      setExportBusy(false);
    }
  };

  const generateShareLink = async () => {
    setShareLoading(true);
    setError(null);
    try {
      const res = await adminFetch(`${apiBaseBrowser()}/analytics/account/share-link`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          expiresInHours: Number(shareHours || 168),
          preset: periodPreset,
          ...(eventId ? { eventId } : {}),
        }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(mapApiError(body, res.status));
      const url = `${window.location.origin}${body.readonlyUrl}`;
      setShareUrl(url);
      setShareExpiresAt(body.expiresAt || "");
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(url);
      }
      await loadShareLinks();
    } catch (e) {
      setShareUrl("");
      setShareExpiresAt("");
      setError(e.message || "Impossible de générer le lien.");
    } finally {
      setShareLoading(false);
    }
  };

  const absoluteShareUrl = (readonlyUrl) => {
    if (!readonlyUrl) return "";
    if (/^https?:\/\//i.test(readonlyUrl)) return readonlyUrl;
    return `${window.location.origin}${readonlyUrl}`;
  };

  const copyShareUrl = async (shareId, readonlyUrl) => {
    const url = absoluteShareUrl(readonlyUrl);
    if (!url) return;
    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(url);
      }
      setCopyFlashId(shareId);
      window.setTimeout(() => {
        setCopyFlashId((cur) => (cur === shareId ? null : cur));
      }, 1600);
    } catch {
      setError("Copie impossible.");
    }
  };

  const revokeShareLink = async (shareId) => {
    setRevokeBusyId(shareId);
    try {
      const res = await adminFetch(
        `${apiBaseBrowser()}/analytics/account/share-links/${encodeURIComponent(shareId)}/revoke`,
        { method: "POST" },
      );
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(mapApiError(body, res.status));
      await loadShareLinks();
    } catch (e) {
      setError(e.message || "Révocation impossible.");
    } finally {
      setRevokeBusyId(null);
    }
  };

  const deleteShareLink = async (shareId) => {
    if (
      !window.confirm(
        "Supprimer définitivement ce lien ? L’entrée disparaîtra de l’historique et le lien ne fonctionnera plus.",
      )
    ) {
      return;
    }
    setDeleteBusyId(shareId);
    try {
      const res = await adminFetch(
        `${apiBaseBrowser()}/analytics/account/share-links/${encodeURIComponent(shareId)}`,
        { method: "DELETE" },
      );
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(mapApiError(body, res.status));
      await loadShareLinks();
    } catch (e) {
      setError(e.message || "Suppression impossible.");
    } finally {
      setDeleteBusyId(null);
    }
  };

  const deleteAllShareLinks = async () => {
    if (
      !window.confirm(
        "Tout supprimer ? Tous les liens de consultation de votre compte (actifs, expirés et révoqués) seront effacés définitivement.",
      )
    ) {
      return;
    }
    setDeleteAllBusy(true);
    try {
      const res = await adminFetch(`${apiBaseBrowser()}/analytics/account/share-links`, {
        method: "DELETE",
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(mapApiError(body, res.status));
      setShareUrl("");
      setShareExpiresAt("");
      await loadShareLinks();
    } catch (e) {
      setError(e.message || "Suppression impossible.");
    } finally {
      setDeleteAllBusy(false);
    }
  };

  const periodLabel = accountPeriodLabelFr(periodPreset);
  const eventLabel = eventId
    ? eventOptions.find((e) => e.id === eventId)?.title || "Événement sélectionné"
    : "Tous les événements";

  return (
    <div className="av-dash">
      <AdminPageHeader
        title="Tableau de bord organisateur"
        subtitle="Vue consolidée de vos événements (hors mode TEST)."
        breadcrumbs={
          <Link href="/admin/events" className="av-dash-back">
            ← Mes événements
          </Link>
        }
        actions={
          <div className="av-dash-header-actions" ref={exportRef}>
            <button
              type="button"
              className="av-dash-export"
              aria-expanded={exportOpen}
              aria-haspopup="menu"
              onClick={() => setExportOpen((v) => !v)}
              disabled={exportBusy || loading}
            >
              {exportBusy ? "Export…" : "Exporter"}
              <span aria-hidden style={{ marginLeft: "0.35rem" }}>
                ▾
              </span>
            </button>
            {exportOpen ? (
              <div className="av-dash-export-menu" role="menu">
                <div className="av-dash-export-group">
                  <p className="av-dash-export-group-title">Excel (.xlsx)</p>
                  {activeFiltersCount > 0 ? (
                    <>
                      <button
                        type="button"
                        role="menuitem"
                        disabled={exportBusy}
                        onClick={() => void downloadExport("xlsx", "complet")}
                      >
                        Toutes les données
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        disabled={exportBusy}
                        onClick={() => void downloadExport("xlsx", "filtres")}
                      >
                        Données correspondant aux filtres
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      role="menuitem"
                      disabled={exportBusy}
                      onClick={() => void downloadExport("xlsx", "complet")}
                    >
                      Télécharger
                    </button>
                  )}
                </div>
                <div className="av-dash-export-group">
                  <p className="av-dash-export-group-title">CSV (.csv)</p>
                  {activeFiltersCount > 0 ? (
                    <>
                      <button
                        type="button"
                        role="menuitem"
                        disabled={exportBusy}
                        onClick={() => void downloadExport("csv", "complet")}
                      >
                        Toutes les données
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        disabled={exportBusy}
                        onClick={() => void downloadExport("csv", "filtres")}
                      >
                        Données correspondant aux filtres
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      role="menuitem"
                      disabled={exportBusy}
                      onClick={() => void downloadExport("csv", "complet")}
                    >
                      Télécharger
                    </button>
                  )}
                </div>
              </div>
            ) : null}
          </div>
        }
      />

      {exportError ? (
        <p className="av-dash-error" role="alert">
          {exportError}
        </p>
      ) : null}

      <section
        className={`av-dash-filters${filtersOpen ? " is-open" : ""}`}
        aria-label="Filtres"
      >
        <button
          type="button"
          className="av-dash-filters-toggle"
          aria-expanded={filtersOpen}
          onClick={() => setFiltersOpen((v) => !v)}
        >
          <span>{filtersOpen ? "Masquer les filtres" : "Filtres"}</span>
          {activeFiltersCount > 0 ? (
            <span
              className="av-dash-filter-badge"
              aria-label={`${activeFiltersCount} filtres actifs`}
            >
              {activeFiltersCount}
            </span>
          ) : null}
        </button>
        <div className="av-dash-filters-body">
          <label className="av-dash-field">
            <span>Période</span>
            <select
              value={periodPreset}
              onChange={(e) => setPeriodPreset(e.target.value)}
            >
              {PERIOD_PRESETS.map((p) => (
                <option key={p.value} value={p.value}>
                  {p.label}
                </option>
              ))}
            </select>
          </label>
          <label className="av-dash-field">
            <span>Événement</span>
            <select value={eventId} onChange={(e) => setEventId(e.target.value)}>
              <option value="">Tous les événements</option>
              {eventOptions.map((ev) => (
                <option key={ev.id} value={ev.id}>
                  {ev.title}
                </option>
              ))}
            </select>
          </label>
          <button type="button" className="av-dash-ghost" onClick={resetFilters}>
            Réinitialiser
          </button>
        </div>
      </section>

      {activeFiltersCount > 0 ? (
        <div className="av-dash-scope" aria-label="Périmètre actif">
          <span className="av-dash-scope-chip">Période : {periodLabel}</span>
          <span className="av-dash-scope-chip">Événement : {eventLabel}</span>
        </div>
      ) : null}

      {loading ? <p className="av-dash-muted">Chargement…</p> : null}
      {error ? (
        <p className="av-dash-error" role="alert">
          {error}
        </p>
      ) : null}

      {!loading && !error ? (
        <AccountDashboardInsights
          summary={summary}
          activityEvolution={monthly}
          activityGranularity={data.activityGranularity}
          questionTypeAnalysis={typeRows}
          events={events}
          isMobile={isMobile}
          showEventActions
          expandableCharts
        />
      ) : null}

      <section className="av-dash-share">
        <div className="av-dash-share-main">
          <div className="av-dash-share-icon" aria-hidden>
            <IconShareLink />
          </div>
          <div>
            <h2 className="av-dash-card-title" style={{ marginBottom: "0.2rem" }}>
              Partage du tableau de bord
            </h2>
            <p className="av-dash-card-sub" style={{ margin: 0 }}>
              Créez un lien de consultation en lecture seule pour partager vos
              résultats (hors mode TEST, sans données personnelles).
            </p>
          </div>
        </div>
        <button
          type="button"
          className="av-dash-share-btn"
          aria-expanded={shareOpen}
          onClick={() => setShareOpen((v) => !v)}
        >
          Gérer les liens de consultation
        </button>
      </section>

      {shareOpen ? (
        <section className="av-dash-card av-dash-share-panel">
          <div className="av-dash-share-controls">
            <label className="av-dash-field">
              <span>Durée du lien</span>
              <select
                value={shareHours}
                onChange={(e) => setShareHours(e.target.value)}
              >
                <option value="24">24 heures</option>
                <option value="168">7 jours</option>
                <option value="720">30 jours</option>
              </select>
            </label>
            <button
              type="button"
              className="av-dash-ghost"
              onClick={generateShareLink}
              disabled={shareLoading}
            >
              {shareLoading ? "Génération…" : "Créer un lien"}
            </button>
            {shareUrl ? (
              <a
                href={shareUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="av-dash-ghost"
              >
                Ouvrir le rapport
              </a>
            ) : null}
          </div>
          {shareUrl ? (
            <p className="av-dash-muted-sm">
              Lien copié. Expire le{" "}
              {shareExpiresAt
                ? new Date(shareExpiresAt).toLocaleString("fr-FR", {
                    dateStyle: "short",
                    timeStyle: "short",
                  })
                : "—"}
              .
            </p>
          ) : null}

          <div className="av-dash-share-toolbar">
            <h3 className="av-dash-share-list-title" style={{ margin: 0 }}>
              Liens de consultation
            </h3>
            {shareLinks.length > 0 ? (
              <button
                type="button"
                className="av-dash-ghost av-dash-danger"
                onClick={deleteAllShareLinks}
                disabled={deleteAllBusy}
              >
                {deleteAllBusy ? "Suppression…" : "Tout supprimer"}
              </button>
            ) : null}
          </div>
          <div className="av-dash-share-list">
            {shareLinks.map((x) => {
              const expired = new Date(x.expiresAt).getTime() < Date.now();
              const revoked = Boolean(x.revokedAt);
              const active = !revoked && !expired;
              const state = revoked ? "Révoqué" : expired ? "Expiré" : "Actif";
              const url = absoluteShareUrl(x.readonlyUrl);
              const recoverable = Boolean(x.urlRecoverable && url);
              return (
                <article key={x.id} className="av-dash-share-item">
                  <div className="av-dash-share-meta">
                    <div style={{ display: "flex", flexWrap: "wrap", gap: "0.4rem", alignItems: "center" }}>
                      <span
                        className={`av-dash-badge ${
                          revoked ? "is-revoked" : expired ? "is-expired" : "is-active"
                        }`}
                      >
                        {state}
                      </span>
                      <span className="av-dash-muted-sm">
                        Créé :{" "}
                        {new Date(x.createdAt).toLocaleString("fr-FR", {
                          dateStyle: "short",
                          timeStyle: "short",
                        })}
                      </span>
                      <span className="av-dash-muted-sm">
                        Expire :{" "}
                        {new Date(x.expiresAt).toLocaleString("fr-FR", {
                          dateStyle: "short",
                          timeStyle: "short",
                        })}
                      </span>
                    </div>
                    <span className="av-dash-muted-sm">
                      Période : {x.periodLabel || accountPeriodLabelFr(x.preset)} · Événement :{" "}
                      {x.eventLabel || "Tous les événements"}
                    </span>
                    {active && !recoverable ? (
                      <p className="av-dash-share-note">
                        URL non récupérable (lien créé avant le chiffrement organisateur).
                        Révoquez-le et créez-en un nouveau pour Ouvrir / Copier.
                      </p>
                    ) : null}
                  </div>
                  <div className="av-dash-share-actions">
                    {active && recoverable ? (
                      <>
                        <a
                          href={url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="av-dash-ghost"
                        >
                          Ouvrir
                        </a>
                        <button
                          type="button"
                          className="av-dash-ghost"
                          onClick={() => copyShareUrl(x.id, x.readonlyUrl)}
                        >
                          {copyFlashId === x.id ? "Copié" : "Copier"}
                        </button>
                        <button
                          type="button"
                          className="av-dash-ghost av-dash-danger"
                          onClick={() => revokeShareLink(x.id)}
                          disabled={Boolean(revokeBusyId)}
                        >
                          {revokeBusyId === x.id ? "Révocation…" : "Révoquer"}
                        </button>
                      </>
                    ) : null}
                    <button
                      type="button"
                      className="av-dash-ghost av-dash-danger"
                      onClick={() => deleteShareLink(x.id)}
                      disabled={Boolean(deleteBusyId)}
                    >
                      {deleteBusyId === x.id ? "Suppression…" : "Supprimer"}
                    </button>
                  </div>
                </article>
              );
            })}
            {shareLinks.length === 0 ? (
              <p className="av-dash-muted">Aucun lien de partage pour le moment.</p>
            ) : null}
          </div>
        </section>
      ) : null}

      <style>
        {accountDashboardCss(
          adminContentMaxWidth("workspace"),
          ADMIN_CONTENT_PADDING,
        )}
      </style>
    </div>
  );
}
