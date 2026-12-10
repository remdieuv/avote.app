"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { AdminPageHeader } from "@/components/admin/AdminPageHeader";
import {
  ADMIN_CONTENT_PADDING,
  adminContentMaxWidth,
} from "@/lib/adminLayout";
import { adminFetch, apiBaseBrowser } from "@/lib/config";
import {
  ACCOUNT_DASHBOARD_ACCENT,
  PERIOD_PRESETS,
  buildAccountDashboardQuery,
  formatFrNumber,
  formatFrPercent,
  normalizeAccountDashboardResponse,
} from "@/lib/accountDashboard";

const ACCENT = ACCOUNT_DASHBOARD_ACCENT;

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
  const [exportBusy, setExportBusy] = useState(false);
  const [exportError, setExportError] = useState(null);
  const [isMobile, setIsMobile] = useState(false);
  const exportRef = useRef(null);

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

  const resetFilters = () => {
    setPeriodPreset("all");
    setEventId("");
  };

  const downloadCsv = async () => {
    setExportBusy(true);
    setExportError(null);
    try {
      const qs = buildAccountDashboardQuery({
        preset: periodPreset,
        eventId,
      }).toString();
      const res = await adminFetch(
        `${apiBaseBrowser()}/analytics/account/export.csv${qs ? `?${qs}` : ""}`,
      );
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(mapApiError(body, res.status));
      }
      const blob = await res.blob();
      const cd = res.headers.get("content-disposition") || "";
      const match = /filename="([^"]+)"/i.exec(cd);
      const filename = match?.[1] || "avote-tableau-de-bord.csv";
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

  const kpiCards = [
    { label: "Événements", value: formatFrNumber(summary.totalEvents), icon: "Ev" },
    {
      label: "Participants cumulés",
      value: formatFrNumber(summary.totalParticipants),
      icon: "Pa",
    },
    { label: "Votes enregistrés", value: formatFrNumber(summary.totalVotes), icon: "Vo" },
    {
      label: "Contacts collectés",
      value: formatFrNumber(summary.totalContacts),
      icon: "Co",
    },
    {
      label: "Taux moyen de participation",
      value: formatFrPercent(summary.avgParticipationPct),
      icon: "%",
    },
    {
      label: "Taux de collecte de contacts",
      value: formatFrPercent(summary.avgCollectionPct),
      icon: "@",
    },
  ];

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
              onClick={downloadCsv}
              disabled={exportBusy}
            >
              {exportBusy ? "Export…" : "Exporter"}
              <span aria-hidden style={{ marginLeft: "0.35rem" }}>
                ▾
              </span>
            </button>
          </div>
        }
      />

      {exportError ? (
        <p className="av-dash-error" role="alert">
          {exportError}
        </p>
      ) : null}

      <section className="av-dash-filters" aria-label="Filtres">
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
      </section>

      {loading ? <p className="av-dash-muted">Chargement…</p> : null}
      {error ? (
        <p className="av-dash-error" role="alert">
          {error}
        </p>
      ) : null}

      {!loading && !error ? (
        <>
          <section className="av-dash-kpi-grid" aria-label="Indicateurs">
            {kpiCards.map((card) => (
              <article key={card.label} className="av-dash-kpi">
                <div className="av-dash-kpi-icon" aria-hidden>
                  {card.icon}
                </div>
                <div>
                  <p className="av-dash-kpi-label">{card.label}</p>
                  <p className="av-dash-kpi-value">{card.value}</p>
                </div>
              </article>
            ))}
          </section>

          <section
            className="av-dash-charts"
            style={{ gridTemplateColumns: isMobile ? "1fr" : "1.35fr 1fr" }}
          >
            <article className="av-dash-card">
              <h2 className="av-dash-card-title">Évolution de l&apos;activité</h2>
              <p className="av-dash-card-sub">
                Participants, votes et contacts collectés dans le temps.
              </p>
              <ActivityChart rows={monthly} />
            </article>
            <article className="av-dash-card">
              <h2 className="av-dash-card-title">Analyse par type de question</h2>
              <p className="av-dash-card-sub">
                Répartition des questions et taux de participation.
              </p>
              <TypeAnalysis rows={typeRows} />
            </article>
          </section>

          <section className="av-dash-card av-dash-table-card">
            <h2 className="av-dash-card-title">Comparaison des événements</h2>
            <p className="av-dash-card-sub">
              Classement par participation moyenne. Accédez aux statistiques
              détaillées de chaque événement.
            </p>

            {!isMobile ? (
              <div className="av-dash-table-scroll">
                <table>
                  <thead>
                    <tr>
                      <Th>Événement</Th>
                      <Th>Date</Th>
                      <Th>Questions</Th>
                      <Th>Participants</Th>
                      <Th>Votes</Th>
                      <Th>Contacts</Th>
                      <Th>Participation</Th>
                      <Th>Collecte</Th>
                      <Th>Actions</Th>
                    </tr>
                  </thead>
                  <tbody>
                    {events.map((e) => (
                      <tr key={e.id}>
                        <Td>
                          <span className="av-dash-strong">{e.title}</span>
                        </Td>
                        <Td>
                          {new Date(e.createdAt).toLocaleDateString("fr-FR")}
                        </Td>
                        <Td>{e.pollCount}</Td>
                        <Td>{formatFrNumber(e.participants)}</Td>
                        <Td>{formatFrNumber(e.voteCount)}</Td>
                        <Td>{formatFrNumber(e.contactsCount)}</Td>
                        <Td>{formatFrPercent(e.participationPct)}</Td>
                        <Td>{formatFrPercent(e.collectionPct)}</Td>
                        <Td>
                          <Link
                            href={`/admin/event/${encodeURIComponent(e.id)}/analytics`}
                            className="av-dash-row-action"
                          >
                            Voir les statistiques
                          </Link>
                        </Td>
                      </tr>
                    ))}
                    {events.length === 0 ? (
                      <tr>
                        <Td colSpan={9}>
                          Aucun événement hors mode TEST dans ce périmètre.
                        </Td>
                      </tr>
                    ) : null}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="av-dash-mobile-list">
                {events.map((e) => (
                  <article key={e.id} className="av-dash-mobile-card">
                    <p className="av-dash-strong">{e.title}</p>
                    <p className="av-dash-muted-sm">
                      {new Date(e.createdAt).toLocaleDateString("fr-FR")} ·{" "}
                      {e.pollCount} questions
                    </p>
                    <div className="av-dash-mini-grid">
                      <MiniStat label="Participants" value={formatFrNumber(e.participants)} />
                      <MiniStat label="Votes" value={formatFrNumber(e.voteCount)} />
                      <MiniStat label="Contacts" value={formatFrNumber(e.contactsCount)} />
                      <MiniStat label="Participation" value={formatFrPercent(e.participationPct)} />
                    </div>
                    <Link
                      href={`/admin/event/${encodeURIComponent(e.id)}/analytics`}
                      className="av-dash-row-action av-dash-row-action-block"
                    >
                      Voir les statistiques
                    </Link>
                  </article>
                ))}
                {events.length === 0 ? (
                  <p className="av-dash-muted">
                    Aucun événement hors mode TEST dans ce périmètre.
                  </p>
                ) : null}
              </div>
            )}
          </section>
        </>
      ) : null}

      <section className="av-dash-share">
        <div className="av-dash-share-main">
          <div className="av-dash-share-icon" aria-hidden>
            Lien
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

          <h3 className="av-dash-share-list-title">Liens actifs / récents</h3>
          <div className="av-dash-share-list">
            {shareLinks.map((x) => {
              const expired = new Date(x.expiresAt).getTime() < Date.now();
              const revoked = Boolean(x.revokedAt);
              const state = revoked ? "Révoqué" : expired ? "Expiré" : "Actif";
              return (
                <article key={x.id} className="av-dash-share-item">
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
                  {!revoked ? (
                    <button
                      type="button"
                      className="av-dash-ghost av-dash-danger"
                      onClick={() => revokeShareLink(x.id)}
                      disabled={Boolean(revokeBusyId)}
                    >
                      {revokeBusyId === x.id ? "Révocation…" : "Révoquer"}
                    </button>
                  ) : null}
                </article>
              );
            })}
            {shareLinks.length === 0 ? (
              <p className="av-dash-muted">Aucun lien de partage pour le moment.</p>
            ) : null}
          </div>
        </section>
      ) : null}

      <style>{dashStyles}</style>
    </div>
  );
}

function Th({ children }) {
  return <th>{children}</th>;
}

function Td({ children, colSpan }) {
  return <td colSpan={colSpan}>{children}</td>;
}

function MiniStat({ label, value }) {
  return (
    <div className="av-dash-mini">
      <p>{label}</p>
      <strong>{value}</strong>
    </div>
  );
}

function ActivityChart({ rows }) {
  if (!rows?.length) {
    return <p className="av-dash-muted">Aucune activité sur la période.</p>;
  }
  const max = Math.max(
    1,
    ...rows.map((r) =>
      Math.max(
        Number(r.participants || 0),
        Number(r.votes || 0),
        Number(r.contacts || 0),
      ),
    ),
  );
  return (
    <div className="av-dash-activity">
      <div className="av-dash-legend">
        <span>
          <i style={{ background: "#5b21b6" }} /> Participants
        </span>
        <span>
          <i style={{ background: "#7c3aed" }} /> Votes
        </span>
        <span>
          <i style={{ background: "#c4b5fd" }} /> Contacts
        </span>
      </div>
      <div className="av-dash-bars">
        {rows.map((r) => (
          <div key={r.month} className="av-dash-bar-col">
            <div className="av-dash-bar-stack">
              <div
                title={`Participants ${r.participants}`}
                style={{
                  height: `${Math.max(2, Math.round((Number(r.participants || 0) / max) * 100))}%`,
                  background: "#5b21b6",
                }}
              />
              <div
                title={`Votes ${r.votes}`}
                style={{
                  height: `${Math.max(2, Math.round((Number(r.votes || 0) / max) * 100))}%`,
                  background: "#7c3aed",
                }}
              />
              <div
                title={`Contacts ${r.contacts}`}
                style={{
                  height: `${Math.max(2, Math.round((Number(r.contacts || 0) / max) * 100))}%`,
                  background: "#c4b5fd",
                }}
              />
            </div>
            <span>{r.month}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function TypeAnalysis({ rows }) {
  if (!rows?.length) {
    return <p className="av-dash-muted">Aucune donnée.</p>;
  }
  const icons = {
    single: "◉",
    multiple: "☑",
    quiz: "🏆",
    lead: "☰",
    contest: "★",
  };
  return (
    <div className="av-dash-types">
      {rows.map((r) => (
        <div key={r.type} className="av-dash-type-row">
          <span className="av-dash-type-icon" aria-hidden>
            {icons[r.type] || "•"}
          </span>
          <strong>{r.label || r.type}</strong>
          <span className="av-dash-type-count">
            {formatFrNumber(r.participants ?? 0)}
          </span>
          <span className="av-dash-type-pct">
            {formatFrPercent(r.avgParticipationPct)}
          </span>
        </div>
      ))}
    </div>
  );
}

const dashStyles = `
  .av-dash {
    width: 100%;
    max-width: ${adminContentMaxWidth("workspace")};
    margin: 0 auto;
    padding: ${ADMIN_CONTENT_PADDING};
    box-sizing: border-box;
    font-family: "Segoe UI", "Helvetica Neue", ui-sans-serif, system-ui, sans-serif;
    background:
      radial-gradient(1200px 480px at 8% -10%, rgba(124, 58, 237, 0.10), transparent 60%),
      radial-gradient(900px 420px at 100% 0%, rgba(139, 92, 246, 0.08), transparent 55%),
      linear-gradient(180deg, #faf8ff 0%, #f8fafc 42%, #f1f5f9 100%);
    min-height: 100%;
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
  .av-dash-filters {
    display: flex; flex-wrap: wrap; gap: 0.75rem; align-items: end;
    background: rgba(255,255,255,0.94); border: 1px solid #e9e0ff; border-radius: 14px;
    padding: 0.85rem 1rem; margin-bottom: 1rem;
  }
  .av-dash-field { display: grid; gap: 0.3rem; min-width: 180px; flex: 1; }
  .av-dash-field span { font-size: 0.72rem; font-weight: 700; color: #475569; }
  .av-dash-field select {
    min-height: 40px; padding: 0.4rem 0.55rem; border-radius: 9px;
    border: 1px solid #cbd5e1; font-size: 0.84rem; background: #fff; width: 100%;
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
    padding: 0.95rem 1rem;
  }
  .av-dash-kpi-icon {
    width: 42px; height: 42px; border-radius: 12px; flex: 0 0 auto;
    display: grid; place-items: center; background: #f5f3ff; color: ${ACCENT};
    font-size: 1.05rem; font-weight: 800;
  }
  .av-dash-kpi-label {
    margin: 0 0 0.2rem; font-size: 0.7rem; font-weight: 800; letter-spacing: 0.04em;
    text-transform: uppercase; color: #64748b;
  }
  .av-dash-kpi-value {
    margin: 0; color: #1e1b4b; font-size: clamp(1.35rem, 2.2vw, 1.85rem);
    font-weight: 800; letter-spacing: -0.03em; line-height: 1.1;
  }
  .av-dash-charts {
    display: grid; gap: 0.85rem; margin-bottom: 1rem;
  }
  .av-dash-card {
    background: rgba(255,255,255,0.96); border: 1px solid #e9e0ff; border-radius: 14px;
    padding: 1rem 1.05rem;
  }
  .av-dash-card-title {
    margin: 0 0 0.25rem; color: #0f172a; font-size: 1rem; font-weight: 800;
  }
  .av-dash-card-sub {
    margin: 0 0 0.85rem; color: #64748b; font-size: 0.82rem; font-weight: 600;
  }
  .av-dash-legend {
    display: flex; flex-wrap: wrap; gap: 0.75rem; margin-bottom: 0.7rem;
    font-size: 0.74rem; font-weight: 700; color: #475569;
  }
  .av-dash-legend i {
    display: inline-block; width: 10px; height: 10px; border-radius: 3px; margin-right: 0.3rem;
  }
  .av-dash-bars {
    display: grid; grid-auto-flow: column; grid-auto-columns: minmax(42px, 1fr);
    gap: 0.45rem; align-items: end; min-height: 160px;
  }
  .av-dash-bar-col { display: grid; gap: 0.35rem; justify-items: center; }
  .av-dash-bar-stack {
    width: 100%; max-width: 36px; height: 140px; display: flex; align-items: end; gap: 2px;
  }
  .av-dash-bar-stack > div { flex: 1; border-radius: 4px 4px 0 0; min-height: 2px; }
  .av-dash-bar-col > span { font-size: 0.65rem; color: #64748b; font-weight: 700; }
  .av-dash-types { display: grid; gap: 0.45rem; }
  .av-dash-type-row {
    display: grid; grid-template-columns: 28px 1fr auto auto; gap: 0.55rem; align-items: center;
    padding: 0.55rem 0.6rem; border: 1px solid #ede9fe; border-radius: 10px;
  }
  .av-dash-type-icon {
    width: 28px; height: 28px; border-radius: 8px; display: grid; place-items: center;
    background: #f5f3ff; color: ${ACCENT}; font-size: 0.85rem;
  }
  .av-dash-type-row strong { font-size: 0.86rem; color: #1e1b4b; }
  .av-dash-type-count, .av-dash-type-pct {
    font-size: 0.8rem; font-weight: 800; color: #475569; text-align: right;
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
    background: #f5f3ff; flex: 0 0 auto;
  }
  .av-dash-share-btn {
    min-height: 40px; padding: 0.5rem 0.9rem; border-radius: 10px;
    border: 1px solid #c4b5fd; background: #fff; color: ${ACCENT};
    font-weight: 750; font-size: 0.84rem; cursor: pointer;
  }
  .av-dash-share-panel { margin-bottom: 1rem; }
  .av-dash-share-controls {
    display: flex; flex-wrap: wrap; gap: 0.55rem; align-items: end; margin-bottom: 0.65rem;
  }
  .av-dash-share-list-title {
    margin: 0.85rem 0 0.45rem; font-size: 0.86rem; font-weight: 800; color: #1e1b4b;
  }
  .av-dash-share-list { display: grid; gap: 0.45rem; }
  .av-dash-share-item {
    display: flex; flex-wrap: wrap; gap: 0.5rem; align-items: center;
    border: 1px solid #e2e8f0; border-radius: 10px; padding: 0.55rem 0.65rem;
  }
  .av-dash-badge {
    font-size: 0.72rem; font-weight: 800; padding: 0.18rem 0.46rem; border-radius: 999px; border: 1px solid;
  }
  .av-dash-badge.is-active { color: #166534; background: #ecfdf5; border-color: #86efac; }
  .av-dash-badge.is-expired { color: #92400e; background: #fffbeb; border-color: #fde68a; }
  .av-dash-badge.is-revoked { color: #9f1239; background: #fff1f2; border-color: #fecdd3; }
  .av-dash-muted { color: #64748b; font-weight: 600; }
  .av-dash-muted-sm { margin: 0; color: #64748b; font-size: 0.78rem; font-weight: 650; }
  .av-dash-error { color: #b91c1c; font-weight: 700; margin: 0 0 0.75rem; }
  @media (max-width: 960px) {
    .av-dash-kpi-grid { grid-template-columns: 1fr 1fr; }
  }
  @media (max-width: 720px) {
    .av-dash-kpi-grid { grid-template-columns: 1fr; }
    .av-dash-filters { flex-direction: column; align-items: stretch; }
    .av-dash-field { min-width: 0; }
    .av-dash-export, .av-dash-share-btn { width: 100%; }
    .av-dash-share { flex-direction: column; align-items: stretch; }
  }
`;
