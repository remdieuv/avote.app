"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AdminPageHeader } from "@/components/admin/AdminPageHeader";
import { LeadAnswersDetail } from "@/components/admin/LeadAnswersDetail";
import {
  ADMIN_CONTENT_PADDING,
  adminContentMaxWidth,
} from "@/lib/adminLayout";
import { adminFetch, apiBaseBrowser } from "@/lib/config";
import {
  CONTACTS_DEFAULT_PAGE_SIZE,
  CONTACTS_PAGE_SIZES,
  contactSourceLabel,
  formatContactName,
  marketingConsentStatus,
  marketingConsentStatusLabel,
  normalizeLeadsListResponse,
} from "@/lib/forms/contactsList";
import { leadSourceFromPollType } from "@/lib/forms/leadsCrm";

const ACCENT = "#7c3aed";

/**
 * Interface commune Contacts (Lot 1 / 1 bis) — scopes `global` | `event`.
 *
 * @param {{
 *   scope: "global" | "event";
 *   eventId?: string | null;
 * }} props
 */
export function ContactsWorkspace({ scope, eventId = null }) {
  const isGlobal = scope === "global";
  const [eventFilter, setEventFilter] = useState("");
  const [source, setSource] = useState("all");
  const [consent, setConsent] = useState("all");
  const [questionId, setQuestionId] = useState("all");
  const [qInput, setQInput] = useState("");
  const [debouncedQ, setDebouncedQ] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(CONTACTS_DEFAULT_PAGE_SIZE);
  const [rows, setRows] = useState([]);
  const [events, setEvents] = useState([]);
  const [questions, setQuestions] = useState([]);
  const [kpis, setKpis] = useState(null);
  const [total, setTotal] = useState(0);
  const [scopeTotal, setScopeTotal] = useState(0);
  const [pageCount, setPageCount] = useState(1);
  const [excludedTestCount, setExcludedTestCount] = useState(0);
  const [exportAllowed, setExportAllowed] = useState(true);
  const [isTestMode, setIsTestMode] = useState(false);
  const [eventTitle, setEventTitle] = useState("");
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [error, setError] = useState(null);
  const [copied, setCopied] = useState("");
  const [detailLead, setDetailLead] = useState(null);
  const [deletingId, setDeletingId] = useState("");
  const [filtersOpen, setFiltersOpen] = useState(false);
  async function deleteContact(lead) {
    const phrase = window.prompt(
      "Suppression définitive. Saisissez exactement : supprimer ce contact",
    );
    if (phrase == null) return;
    if (
      !window.confirm(
        "Ce contact sera définitivement supprimé. Les votes et résultats associés sont conservés.",
      )
    ) {
      return;
    }
    setDeletingId(lead.id);
    setError(null);
    try {
      const path = isGlobal
        ? `/me/leads/${encodeURIComponent(lead.id)}`
        : `/events/${encodeURIComponent(eventId)}/leads/${encodeURIComponent(lead.id)}`;
      const res = await adminFetch(`${apiBaseBrowser()}${path}`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirmPhrase: phrase }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body?.error || `Erreur ${res.status}`);
      if (detailLead?.id === lead.id) setDetailLead(null);
      setRows((current) => current.filter((row) => row.id !== lead.id));
      setTotal((n) => Math.max(0, n - 1));
    } catch (e) {
      setError(e?.message || "Suppression impossible");
    } finally {
      setDeletingId("");
    }
  }

  const debounceRef = useRef(null);
  const exportRef = useRef(null);

  const activeFilterCount = useMemo(() => {
    let n = 0;
    if (isGlobal && eventFilter) n += 1;
    if (!isGlobal && questionId !== "all") n += 1;
    if (source !== "all") n += 1;
    if (consent !== "all") n += 1;
    if (from) n += 1;
    if (to) n += 1;
    if (debouncedQ.trim()) n += 1;
    return n;
  }, [isGlobal, eventFilter, questionId, source, consent, from, to, debouncedQ]);

  const buildParams = useCallback(
    (opts = {}) => {
      const params = new URLSearchParams();
      if (isGlobal && eventFilter) params.set("eventId", eventFilter);
      if (source !== "all") params.set("source", source);
      if (consent !== "all") params.set("consent", consent);
      if (!isGlobal && questionId !== "all") params.set("questionId", questionId);
      if (debouncedQ.trim()) params.set("q", debouncedQ.trim());
      if (from) params.set("from", from);
      if (to) params.set("to", to);
      if (opts.exportMode) {
        params.set("export", "1");
      } else {
        params.set("page", String(opts.page ?? page));
        params.set("limit", String(opts.limit ?? limit));
      }
      return params;
    },
    [
      isGlobal,
      eventFilter,
      source,
      consent,
      questionId,
      debouncedQ,
      from,
      to,
      page,
      limit,
    ],
  );

  const endpoint = useMemo(() => {
    if (isGlobal) return `${apiBaseBrowser()}/me/leads`;
    return `${apiBaseBrowser()}/events/${encodeURIComponent(eventId || "")}/leads`;
  }, [isGlobal, eventId]);

  const fetchList = useCallback(async () => {
    if (!isGlobal && !eventId) return;
    setLoading(true);
    setError(null);
    try {
      const res = await adminFetch(`${endpoint}?${buildParams().toString()}`);
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(
          (typeof body?.message === "string" && body.message) ||
            body?.error ||
            `Erreur ${res.status}`,
        );
      }
      const norm = normalizeLeadsListResponse(body);
      setRows(norm.leads);
      setTotal(norm.total);
      setScopeTotal(norm.scopeTotal);
      setPageCount(norm.pageCount);
      setKpis(norm.kpis);
      setExcludedTestCount(norm.excludedTestCount);
      setExportAllowed(norm.exportAllowed);
      setIsTestMode(norm.isTestMode);
      setEvents(norm.events);
      setQuestions(norm.questions);
      setEventTitle(norm.eventTitle);
    } catch (e) {
      setRows([]);
      setError(e?.message || "Chargement impossible.");
    } finally {
      setLoading(false);
    }
  }, [buildParams, endpoint, eventId, isGlobal]);

  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      setDebouncedQ(qInput.trim());
      setPage(1);
    }, 320);
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [qInput]);

  useEffect(() => {
    void fetchList();
  }, [fetchList]);

  useEffect(() => {
    if (!copied) return undefined;
    const t = window.setTimeout(() => setCopied(""), 1500);
    return () => window.clearTimeout(t);
  }, [copied]);

  useEffect(() => {
    if (!exportOpen) return undefined;
    function onDoc(e) {
      if (!exportRef.current) return;
      if (!exportRef.current.contains(/** @type {Node} */ (e.target))) {
        setExportOpen(false);
      }
    }
    function onKey(e) {
      if (e.key === "Escape") setExportOpen(false);
    }
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onKey);
    };
  }, [exportOpen]);

  function resetFilters() {
    setEventFilter("");
    setSource("all");
    setConsent("all");
    setQuestionId("all");
    setQInput("");
    setDebouncedQ("");
    setFrom("");
    setTo("");
    setPage(1);
  }

  async function copyValue(value, label) {
    const safe = String(value || "").trim();
    if (!safe || typeof window === "undefined" || !window.navigator?.clipboard) return;
    try {
      await window.navigator.clipboard.writeText(safe);
      setCopied(label);
    } catch {
      setCopied("");
    }
  }

  /**
   * @param {"csv"|"xlsx"} kind
   * @param {"complet"|"filtres"} scope
   */
  function buildExportUrl(kind, scope) {
    const base = isGlobal
      ? `${apiBaseBrowser()}/me/leads/export.${kind}`
      : `${apiBaseBrowser()}/events/${encodeURIComponent(eventId || "")}/leads/export.${kind}`;
    const params = new URLSearchParams();
    if (scope === "complet") {
      params.set("scope", "complet");
    } else {
      if (isGlobal && eventFilter) params.set("eventId", eventFilter);
      if (source !== "all") params.set("source", source);
      if (consent !== "all") params.set("consent", consent);
      if (!isGlobal && questionId !== "all") params.set("questionId", questionId);
      if (debouncedQ.trim()) params.set("q", debouncedQ.trim());
      if (from) params.set("from", from);
      if (to) params.set("to", to);
    }
    const qs = params.toString();
    return qs ? `${base}?${qs}` : base;
  }

  /**
   * @param {"csv"|"xlsx"} kind
   * @param {"complet"|"filtres"} scope
   */
  async function downloadExport(kind, scope) {
    if (!exportAllowed || exporting) return;
    setExporting(true);
    setExportOpen(false);
    setError(null);
    try {
      const res = await adminFetch(buildExportUrl(kind, scope));
      const contentType = String(res.headers.get("content-type") || "");
      if (!res.ok) {
        const body = contentType.includes("json")
          ? await res.json().catch(() => ({}))
          : {};
        throw new Error(
          (typeof body?.message === "string" && body.message) ||
            body?.error ||
            `Export impossible (${res.status})`,
        );
      }
      if (contentType.includes("json")) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body?.error || "Export impossible.");
      }
      const blob = await res.blob();
      const disp = res.headers.get("content-disposition") || "";
      const match = /filename="?([^";]+)"?/i.exec(disp);
      const fallbackStamp = new Date().toLocaleDateString("en-CA", {
        timeZone: "Europe/Paris",
      });
      const filename =
        match?.[1] ||
        (kind === "xlsx"
          ? `avote-contacts-${fallbackStamp}.xlsx`
          : `avote-contacts-${fallbackStamp}.csv`);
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
      setError(e?.message || "Export impossible.");
    } finally {
      setExporting(false);
    }
  }

  const kpiCards = useMemo(() => {
    if (!kpis) {
      return [
        { label: "Collectés", value: "…" },
        { label: "Avec e-mail", value: "…" },
        { label: "Avec téléphone", value: "…" },
        { label: isGlobal ? "Événements concernés" : "Consent. marketing", value: "…" },
      ];
    }
    if (isGlobal) {
      return [
        { label: "Collectés", value: String(kpis.collected ?? 0) },
        {
          label: "Avec e-mail",
          value: `${kpis.withEmail ?? 0}`,
          hint: `${kpis.withEmailPct ?? 0}%`,
        },
        {
          label: "Avec téléphone",
          value: `${kpis.withPhone ?? 0}`,
          hint: `${kpis.withPhonePct ?? 0}%`,
        },
        { label: "Événements concernés", value: String(kpis.eventsTouched ?? 0) },
      ];
    }
    return [
      { label: "Collectés", value: String(kpis.collected ?? 0) },
      {
        label: "Avec e-mail",
        value: `${kpis.withEmail ?? 0}`,
        hint: `${kpis.withEmailPct ?? 0}%`,
      },
      {
        label: "Avec téléphone",
        value: `${kpis.withPhone ?? 0}`,
        hint: `${kpis.withPhonePct ?? 0}%`,
      },
      {
        label: "Consent. marketing",
        value: String(kpis.marketingAccepted ?? 0),
        hint: `${kpis.marketingAcceptedPct ?? 0}%`,
      },
    ];
  }, [kpis, isGlobal]);

  const title = isGlobal ? "Mes contacts" : "Contacts de l’événement";
  const subtitle = isGlobal
    ? "Tous les contacts collectés sur vos événements (hors mode TEST). Filtrez, consultez et exportez."
    : "Contacts issus des questions de collecte pour cet événement uniquement.";

  function consentStatusOf(row) {
    if (typeof row.marketingConsentStatus === "string") {
      return row.marketingConsentStatus;
    }
    return marketingConsentStatus(row.consents);
  }

  return (
    <div className="av-contacts">
      <AdminPageHeader
        eyebrow="Contacts"
        title={title}
        subtitle={subtitle}
        breadcrumbs={
          isGlobal ? (
            <Link href="/admin/events" className="av-contacts-back">
              ← Mes événements
            </Link>
          ) : (
            <>
              <Link
                href={`/admin/event/${encodeURIComponent(eventId || "")}`}
                className="av-contacts-back"
              >
                ← Régie
              </Link>
              <span className="av-contacts-sep">|</span>
              <Link href="/admin/leads" className="av-contacts-link">
                Tous mes contacts
              </Link>
            </>
          )
        }
        actions={
          <div className="av-contacts-header-actions" ref={exportRef}>
            <button
              type="button"
              className="av-contacts-export"
              aria-expanded={exportOpen}
              aria-haspopup="menu"
              onClick={() => setExportOpen((v) => !v)}
              disabled={
                loading ||
                exporting ||
                !exportAllowed ||
                (activeFilterCount > 0 ? scopeTotal === 0 : total === 0)
              }
            >
              {exporting ? "Export…" : "Exporter"}
              <span aria-hidden style={{ marginLeft: "0.35rem" }}>
                ▾
              </span>
            </button>
            {exportOpen ? (
              <div className="av-contacts-export-menu" role="menu">
                <div className="av-contacts-export-group">
                  <p className="av-contacts-export-group-title">
                    Excel (.xlsx)
                  </p>
                  {activeFilterCount > 0 ? (
                    <>
                      <button
                        type="button"
                        role="menuitem"
                        disabled={exporting || scopeTotal === 0}
                        onClick={() => void downloadExport("xlsx", "complet")}
                      >
                        Tous ({scopeTotal})
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        disabled={exporting || total === 0}
                        onClick={() => void downloadExport("xlsx", "filtres")}
                      >
                        Correspondant aux filtres ({total})
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      role="menuitem"
                      disabled={exporting || total === 0}
                      onClick={() => void downloadExport("xlsx", "complet")}
                    >
                      Télécharger
                    </button>
                  )}
                </div>
                <div className="av-contacts-export-group">
                  <p className="av-contacts-export-group-title">CSV (.csv)</p>
                  {activeFilterCount > 0 ? (
                    <>
                      <button
                        type="button"
                        role="menuitem"
                        disabled={exporting || scopeTotal === 0}
                        onClick={() => void downloadExport("csv", "complet")}
                      >
                        Tous ({scopeTotal})
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        disabled={exporting || total === 0}
                        onClick={() => void downloadExport("csv", "filtres")}
                      >
                        Correspondant aux filtres ({total})
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      role="menuitem"
                      disabled={exporting || total === 0}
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

      {!exportAllowed || isTestMode ? (
        <p className="av-contacts-banner av-contacts-banner-warn" role="status">
          Mode TEST : export désactivé. Les contacts restent consultables ici.
        </p>
      ) : null}

      {isGlobal && excludedTestCount > 0 ? (
        <p className="av-contacts-banner" role="status">
          {excludedTestCount} contact(s) d’événements en mode TEST exclus de cette
          liste et des exports. Consultez-les depuis la page Contacts de
          l’événement concerné.
        </p>
      ) : null}

      {eventTitle && !isGlobal ? (
        <p className="av-contacts-event-title">{eventTitle}</p>
      ) : null}

      <section className="av-contacts-kpi-grid" aria-label="Indicateurs">
        {kpiCards.map((card) => (
          <article key={card.label} className="av-contacts-kpi">
            <p className="av-contacts-kpi-label">{card.label}</p>
            <p className="av-contacts-kpi-value">
              {loading ? "…" : card.value}
              {card.hint && !loading ? (
                <span className="av-contacts-kpi-hint"> · {card.hint}</span>
              ) : null}
            </p>
          </article>
        ))}
      </section>

      <section className="av-contacts-filters">
        <div className="av-contacts-filters-head">
          <p className="av-contacts-eyebrow">Filtres</p>
          <div className="av-contacts-filters-mobile-tools">
            <button
              type="button"
              className="av-contacts-ghost av-contacts-filters-toggle"
              onClick={() => setFiltersOpen((o) => !o)}
              aria-expanded={filtersOpen}
            >
              {filtersOpen ? "Masquer" : "Plus de filtres"}
              {activeFilterCount > 0 ? ` (${activeFilterCount})` : ""}
            </button>
            {activeFilterCount > 0 ? (
              <button
                type="button"
                className="av-contacts-ghost"
                onClick={resetFilters}
              >
                Réinit.
              </button>
            ) : null}
          </div>
        </div>

        <label className="av-contacts-field av-contacts-search">
          <span>Recherche</span>
          <input
            type="search"
            value={qInput}
            onChange={(e) => setQInput(e.target.value)}
            placeholder="Prénom, nom, téléphone, e-mail…"
            autoComplete="off"
          />
        </label>

        <div
          className={`av-contacts-filters-more${filtersOpen ? " is-open" : ""}`}
        >
          <div className="av-contacts-filters-grid">
            {isGlobal ? (
              <label className="av-contacts-field">
                <span>Événement</span>
                <select
                  value={eventFilter}
                  onChange={(e) => {
                    setEventFilter(e.target.value);
                    setPage(1);
                  }}
                >
                  <option value="">Tous mes événements</option>
                  {events.map((ev) => (
                    <option key={ev.id} value={ev.id}>
                      {ev.title}
                      {ev.isTestMode ? " (TEST)" : ""}
                    </option>
                  ))}
                </select>
              </label>
            ) : (
              <label className="av-contacts-field">
                <span>Question</span>
                <select
                  value={questionId}
                  onChange={(e) => {
                    setQuestionId(e.target.value);
                    setPage(1);
                  }}
                >
                  <option value="all">Toutes</option>
                  {questions.map((q) => (
                    <option key={q.id} value={q.id}>
                      {q.label}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <label className="av-contacts-field">
              <span>Source</span>
              <select
                value={source}
                onChange={(e) => {
                  setSource(e.target.value);
                  setPage(1);
                }}
              >
                <option value="all">Toutes</option>
                <option value="lead">Formulaire</option>
                <option value="contest">Concours</option>
              </select>
            </label>
            <label className="av-contacts-field">
              <span>Consentement marketing</span>
              <select
                value={consent}
                onChange={(e) => {
                  setConsent(e.target.value);
                  setPage(1);
                }}
              >
                <option value="all">Tous</option>
                <option value="accepted">Accord</option>
                <option value="refused">Refus</option>
                <option value="not_collected">Non recueilli</option>
              </select>
            </label>
            <label className="av-contacts-field">
              <span>Du</span>
              <input
                type="date"
                value={from}
                onChange={(e) => {
                  setFrom(e.target.value);
                  setPage(1);
                }}
              />
            </label>
            <label className="av-contacts-field">
              <span>Au</span>
              <input
                type="date"
                value={to}
                onChange={(e) => {
                  setTo(e.target.value);
                  setPage(1);
                }}
              />
            </label>
          </div>
          <div className="av-contacts-presets">
            <button
              type="button"
              className="av-contacts-ghost"
              onClick={() => {
                const end = new Date();
                const start = new Date();
                start.setUTCDate(start.getUTCDate() - 7);
                setFrom(start.toISOString().slice(0, 10));
                setTo(end.toISOString().slice(0, 10));
                setPage(1);
              }}
            >
              7 jours
            </button>
            <button
              type="button"
              className="av-contacts-ghost"
              onClick={() => {
                const end = new Date();
                const start = new Date();
                start.setUTCDate(start.getUTCDate() - 30);
                setFrom(start.toISOString().slice(0, 10));
                setTo(end.toISOString().slice(0, 10));
                setPage(1);
              }}
            >
              30 jours
            </button>
            <button
              type="button"
              className="av-contacts-ghost av-contacts-reset-desktop"
              onClick={resetFilters}
            >
              Réinitialiser
            </button>
          </div>
        </div>
      </section>

      <div className="av-contacts-toolbar">
        <p className="av-contacts-hint">
          {loading
            ? "Chargement…"
            : total === 0
              ? "Aucun contact sur ces filtres."
              : `${total} contact(s) · page ${page}/${pageCount}`}
        </p>
        {copied ? <p className="av-contacts-copied">{copied} copié</p> : null}
        <label className="av-contacts-pagesize">
          <span>Par page</span>
          <select
            value={limit}
            onChange={(e) => {
              setLimit(Number(e.target.value));
              setPage(1);
            }}
          >
            {CONTACTS_PAGE_SIZES.map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </label>
      </div>

      {error ? (
        <p role="alert" className="av-contacts-error">
          {error}
        </p>
      ) : null}

      <div className="av-contacts-table-wrap">
        <div className="av-contacts-table-scroll">
          <table>
            <thead>
              <tr>
                <Th>Date</Th>
                <Th>Source</Th>
                {isGlobal ? <Th>Événement</Th> : null}
                <Th>Question</Th>
                <Th>Contact</Th>
                <Th>Téléphone</Th>
                <Th>E-mail</Th>
                <Th>Consent.</Th>
                <Th>Actions</Th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => {
                const name = formatContactName(r.firstName, r.lastName);
                const phone = String(r.phone || "").trim();
                const email = String(r.email || "").trim();
                const status = consentStatusOf(r);
                return (
                  <tr key={r.id}>
                    <Td>{formatDateTime(r.createdAt)}</Td>
                    <Td>
                      <SourceBadge type={r.pollType} />
                    </Td>
                    {isGlobal ? (
                      <Td>
                        {r.eventId ? (
                          <Link
                            href={`/admin/event/${encodeURIComponent(String(r.eventId))}/leads`}
                            className="av-contacts-event-link"
                          >
                            {r.eventTitle || "Événement"}
                          </Link>
                        ) : (
                          <span className="av-contacts-strong">
                            {r.eventTitle || "—"}
                          </span>
                        )}
                      </Td>
                    ) : null}
                    <Td title={r.pollQuestion}>
                      {r.pollQuestion ||
                        `Question ${Number(r.pollOrder ?? 0) + 1}`}
                    </Td>
                    <Td>
                      <span className="av-contacts-strong">{name || "—"}</span>
                    </Td>
                    <Td>{phone || "—"}</Td>
                    <Td subtle>{email || "—"}</Td>
                    <Td>
                      <ConsentBadge status={status} />
                    </Td>
                    <Td>
                      <div className="av-contacts-actions">
                        {phone ? (
                          <button
                            type="button"
                            className="av-contacts-mini"
                            onClick={() => copyValue(phone, "Téléphone")}
                          >
                            Copier tel
                          </button>
                        ) : null}
                        {email ? (
                          <button
                            type="button"
                            className="av-contacts-mini"
                            onClick={() => copyValue(email, "E-mail")}
                          >
                            Copier e-mail
                          </button>
                        ) : null}
                        <button
                          type="button"
                          className="av-contacts-link-btn"
                          onClick={() => setDetailLead(r)}
                        >
                          Détail
                        </button>
                        <button
                          type="button"
                          className="av-contacts-mini"
                          disabled={deletingId === r.id}
                          onClick={() => void deleteContact(r)}
                        >
                          Supprimer
                        </button>
                      </div>
                    </Td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {!loading && rows.length === 0 ? (
          <div className="av-contacts-empty">
            Aucun contact à afficher. Élargissez la période ou retirez un filtre.
          </div>
        ) : null}
      </div>

      <div className="av-contacts-mobile">
        {rows.map((r) => {
          const name = formatContactName(r.firstName, r.lastName);
          const phone = String(r.phone || "").trim();
          const email = String(r.email || "").trim();
          const status = consentStatusOf(r);
          return (
            <article key={`m-${r.id}`} className="av-contacts-card">
              <p className="av-contacts-card-date">{formatDateTime(r.createdAt)}</p>
              {isGlobal && r.eventId ? (
                <Link
                  href={`/admin/event/${encodeURIComponent(String(r.eventId))}/leads`}
                  className="av-contacts-card-event"
                >
                  {r.eventTitle || "Événement"}
                </Link>
              ) : null}
              <div className="av-contacts-card-badges">
                <SourceBadge type={r.pollType} />
                <ConsentBadge status={status} />
              </div>
              <p className="av-contacts-card-q">
                {r.pollQuestion || `Question ${Number(r.pollOrder ?? 0) + 1}`}
              </p>
              <div className="av-contacts-card-grid">
                {name ? <span className="av-contacts-strong">{name}</span> : null}
                {phone ? <span>Tél. {phone}</span> : null}
                {email ? <span>E-mail {email}</span> : null}
              </div>
              <div className="av-contacts-actions">
                <button
                  type="button"
                  className="av-contacts-mini"
                  onClick={() => setDetailLead(r)}
                >
                  Détail
                </button>
                <button
                  type="button"
                  className="av-contacts-mini"
                  disabled={deletingId === r.id}
                  onClick={() => void deleteContact(r)}
                >
                  Supprimer
                </button>
              </div>
            </article>
          );
        })}
      </div>

      {pageCount > 1 ? (
        <nav className="av-contacts-pagination" aria-label="Pagination">
          <button
            type="button"
            className="av-contacts-ghost"
            disabled={page <= 1 || loading}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
          >
            Précédent
          </button>
          <span>
            Page {page} / {pageCount}
          </span>
          <button
            type="button"
            className="av-contacts-ghost"
            disabled={page >= pageCount || loading}
            onClick={() => setPage((p) => Math.min(pageCount, p + 1))}
          >
            Suivant
          </button>
        </nav>
      ) : null}

      <LeadAnswersDetail
        open={Boolean(detailLead)}
        lead={detailLead}
        onClose={() => setDetailLead(null)}
        showEventTitle={isGlobal}
      />

      <p className="av-contacts-footnote">
        Les dates « Du / Au » sont interprétées en UTC (jour calendaire) côté serveur.
        Chaque ligne = une collecte (fiche distincte si multi-questions).
      </p>

      <style>{contactsStyles}</style>
    </div>
  );
}

function formatDateTime(value) {
  if (!value) return "—";
  const date = new Date(/** @type {string|number|Date} */ (value));
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" });
}

function SourceBadge({ type }) {
  const isContest = leadSourceFromPollType(type) === "contest";
  return (
    <span className={`av-contacts-badge ${isContest ? "is-contest" : "is-form"}`}>
      {contactSourceLabel(type)}
    </span>
  );
}

function ConsentBadge({ status }) {
  const s = status || "not_collected";
  const cls =
    s === "accepted" ? "is-yes" : s === "refused" ? "is-no" : "is-unknown";
  return (
    <span className={`av-contacts-badge ${cls}`}>
      {marketingConsentStatusLabel(s)}
    </span>
  );
}

function Th({ children }) {
  return <th>{children}</th>;
}

function Td({ children, subtle, title: titleAttr }) {
  return (
    <td title={titleAttr} className={subtle ? "is-subtle" : undefined}>
      {children}
    </td>
  );
}

const contactsStyles = `
  .av-contacts {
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
  .av-contacts-back, .av-contacts-link, .av-contacts-event-link {
    font-size: 0.86rem; font-weight: 600; color: #64748b; text-decoration: none;
  }
  .av-contacts-link, .av-contacts-event-link { color: ${ACCENT}; font-weight: 700; }
  .av-contacts-link:hover, .av-contacts-back:hover, .av-contacts-event-link:hover {
    text-decoration: underline;
  }
  .av-contacts-sep { color: #e2e8f0; margin: 0 0.35rem; }
  .av-contacts-header-actions { position: relative; }
  .av-contacts-export {
    display: inline-flex; align-items: center; justify-content: center;
    min-height: 40px; padding: 0.5rem 0.95rem; border-radius: 10px;
    border: 1px solid #c4b5fd; background: linear-gradient(180deg, #8b5cf6 0%, #7c3aed 100%);
    color: #fff; font-weight: 700; font-size: 0.875rem; cursor: pointer;
    box-shadow: 0 8px 18px rgba(124, 58, 237, 0.22);
  }
  .av-contacts-export:disabled { opacity: 0.55; cursor: not-allowed; box-shadow: none; }
  .av-contacts-export-menu {
    position: absolute; right: 0; top: calc(100% + 6px); z-index: 20;
    min-width: 240px; padding: 0.35rem; border-radius: 12px;
    border: 1px solid #e9e0ff; background: #fff;
    box-shadow: 0 14px 32px rgba(15, 23, 42, 0.12);
    display: grid; gap: 0.15rem;
  }
  .av-contacts-export-group {
    padding: 0.35rem 0; border-bottom: 1px solid #ede9fe;
  }
  .av-contacts-export-group:last-child { border-bottom: 0; }
  .av-contacts-export-group-title {
    margin: 0; padding: 0.35rem 0.85rem 0.15rem;
    font-size: 0.72rem; font-weight: 700; letter-spacing: 0.02em;
    text-transform: uppercase; color: ${ACCENT};
  }
  .av-contacts-export-menu button {
    display: block; width: 100%; text-align: left; border: 0; background: transparent;
    padding: 0.55rem 0.65rem; border-radius: 8px; cursor: pointer;
    color: #1e1b4b; font-size: 0.875rem; font-weight: 650;
  }
  .av-contacts-export-menu button:hover:not(:disabled) {
    background: #f5f3ff; color: ${ACCENT};
  }
  .av-contacts-export-menu button:disabled { opacity: 0.5; cursor: not-allowed; }
  .av-contacts-banner {
    margin: 0 0 0.85rem; padding: 0.65rem 0.8rem; border-radius: 10px;
    border: 1px solid #e9e0ff; background: #f5f3ff; color: #4c1d95;
    font-size: 0.84rem; font-weight: 650;
  }
  .av-contacts-banner-warn {
    border-color: #fecdd3; background: #fff1f2; color: #9f1239;
  }
  .av-contacts-event-title {
    margin: 0 0 0.85rem; font-size: 0.95rem; font-weight: 700; color: #1e1b4b;
  }
  .av-contacts-kpi-grid {
    display: grid; gap: 12px; grid-template-columns: repeat(4, minmax(0, 1fr));
    margin-bottom: 1rem;
  }
  .av-contacts-kpi {
    background: rgba(255,255,255,0.92); border: 1px solid #e9e0ff; border-radius: 12px;
    padding: 0.85rem 0.95rem;
  }
  .av-contacts-kpi-label {
    margin: 0 0 0.28rem; font-size: 0.72rem; font-weight: 700; letter-spacing: 0.04em;
    text-transform: uppercase; color: #64748b;
  }
  .av-contacts-kpi-value {
    margin: 0; color: #1e1b4b; font-size: clamp(1.85rem, 2.6vw, 2.25rem);
    font-weight: 800; letter-spacing: -0.03em; line-height: 1.1;
  }
  .av-contacts-kpi-hint { font-size: 0.95rem; color: #7c3aed; font-weight: 700; }
  .av-contacts-filters {
    background: rgba(255,255,255,0.94); border: 1px solid #e9e0ff; border-radius: 14px;
    padding: 0.85rem 1rem; margin-bottom: 0.9rem;
  }
  .av-contacts-filters-head {
    display: flex; align-items: center; justify-content: space-between; gap: 0.5rem;
    margin-bottom: 0.55rem;
  }
  .av-contacts-eyebrow {
    margin: 0; font-size: 0.72rem; font-weight: 800;
    letter-spacing: 0.06em; text-transform: uppercase; color: #64748b;
  }
  .av-contacts-filters-mobile-tools { display: none; gap: 0.4rem; align-items: center; }
  .av-contacts-filters-grid {
    display: grid; gap: 0.65rem;
    grid-template-columns: repeat(5, minmax(0, 1fr));
    margin-top: 0.55rem;
  }
  .av-contacts-search { display: grid; gap: 0.3rem; }
  .av-contacts-field { display: grid; gap: 0.3rem; min-width: 0; }
  .av-contacts-field span { font-size: 0.72rem; font-weight: 700; color: #475569; }
  .av-contacts-field input, .av-contacts-field select,
  .av-contacts-pagesize select {
    min-height: 36px; padding: 0.4rem 0.55rem; border-radius: 9px;
    border: 1px solid #cbd5e1; font-size: 0.84rem; background: #fff; width: 100%;
    box-sizing: border-box;
  }
  .av-contacts-presets {
    margin-top: 0.65rem; display: flex; flex-wrap: wrap; gap: 0.4rem;
  }
  .av-contacts-ghost {
    padding: 0.32rem 0.65rem; font-size: 0.76rem; font-weight: 700;
    border-radius: 9px; border: 1px solid #e2e8f0; background: #fff;
    color: #334155; cursor: pointer;
  }
  .av-contacts-ghost:disabled { opacity: 0.5; cursor: not-allowed; }
  .av-contacts-toolbar {
    display: flex; flex-wrap: wrap; gap: 0.75rem; align-items: center;
    margin-bottom: 0.65rem;
  }
  .av-contacts-hint { margin: 0; font-size: 0.84rem; color: #64748b; font-weight: 600; flex: 1; }
  .av-contacts-copied { margin: 0; font-size: 0.82rem; color: #16a34a; font-weight: 700; }
  .av-contacts-pagesize {
    display: inline-flex; align-items: center; gap: 0.4rem; font-size: 0.78rem;
    font-weight: 700; color: #64748b;
  }
  .av-contacts-pagesize select { width: auto; min-width: 4.5rem; }
  .av-contacts-error { color: #b91c1c; font-weight: 700; margin: 0 0 0.75rem; }
  .av-contacts-table-wrap {
    background: #fff; border: 1px solid #e9e0ff; border-radius: 14px; overflow: hidden;
  }
  .av-contacts-table-scroll { overflow-x: auto; -webkit-overflow-scrolling: touch; }
  .av-contacts-table-wrap table {
    width: 100%; border-collapse: collapse; min-width: 920px;
  }
  .av-contacts-table-wrap th {
    text-align: left; padding: 0.72rem 0.85rem; font-size: 0.72rem; font-weight: 800;
    color: #64748b; letter-spacing: 0.04em; text-transform: uppercase;
    border-bottom: 1px solid #e2e8f0; background: #f8fafc;
  }
  .av-contacts-table-wrap td {
    padding: 0.65rem 0.85rem; font-size: 0.85rem; color: #0f172a;
    border-bottom: 1px solid #f1f5f9; max-width: 220px;
    overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
  }
  .av-contacts-table-wrap td.is-subtle { color: #64748b; }
  .av-contacts-strong { font-weight: 700; }
  .av-contacts-actions { display: flex; flex-wrap: wrap; gap: 0.35rem; align-items: center; }
  .av-contacts-mini {
    border: 1px solid #cbd5e1; background: #fff; color: #334155;
    font-size: 0.74rem; font-weight: 700; border-radius: 8px;
    padding: 0.32rem 0.46rem; cursor: pointer;
  }
  .av-contacts-link-btn {
    background: none; border: none; padding: 0; cursor: pointer;
    font-size: 0.78rem; font-weight: 700; color: ${ACCENT};
  }
  .av-contacts-badge {
    display: inline-flex; align-items: center; border-radius: 999px;
    padding: 0.18rem 0.5rem; font-size: 0.7rem; font-weight: 800;
    border: 1px solid;
  }
  .av-contacts-badge.is-form { border-color: #86efac; background: #f0fdf4; color: #166534; }
  .av-contacts-badge.is-contest { border-color: #fdba74; background: #fff7ed; color: #9a3412; }
  .av-contacts-badge.is-yes { border-color: #a5b4fc; background: #eef2ff; color: #3730a3; }
  .av-contacts-badge.is-no { border-color: #fecdd3; background: #fff1f2; color: #9f1239; }
  .av-contacts-badge.is-unknown { border-color: #e2e8f0; background: #f8fafc; color: #64748b; }
  .av-contacts-empty {
    padding: 2rem 1.25rem; text-align: center; color: #64748b; font-size: 0.92rem;
  }
  .av-contacts-mobile { display: none; }
  .av-contacts-pagination {
    display: flex; gap: 0.75rem; align-items: center; justify-content: center;
    margin-top: 1rem; font-size: 0.85rem; font-weight: 700; color: #475569;
  }
  .av-contacts-footnote {
    margin: 1rem 0 0; font-size: 0.75rem; color: #94a3b8;
  }
  @media (min-width: 721px) {
    .av-contacts-filters-more { display: block !important; }
    .av-contacts-filters-toggle { display: none; }
  }
  @media (max-width: 960px) {
    .av-contacts-kpi-grid { grid-template-columns: 1fr 1fr; }
    .av-contacts-filters-grid { grid-template-columns: 1fr 1fr; }
  }
  @media (max-width: 720px) {
    .av-contacts-kpi-grid { grid-template-columns: 1fr 1fr; }
    .av-contacts-kpi-value { font-size: 1.45rem; }
    .av-contacts-filters-mobile-tools { display: inline-flex; }
    .av-contacts-filters-more { display: none; }
    .av-contacts-filters-more.is-open { display: block; }
    .av-contacts-filters-grid { grid-template-columns: 1fr; }
    .av-contacts-export { width: 100%; }
    .av-contacts-reset-desktop { display: none; }
    .av-contacts-table-wrap { display: none; }
    .av-contacts-mobile { display: grid; gap: 0.7rem; }
    .av-contacts-card {
      background: #fff; border: 1px solid #e9e0ff; border-radius: 14px; padding: 0.85rem;
    }
    .av-contacts-card-date { margin: 0; font-size: 0.72rem; font-weight: 700; color: ${ACCENT}; }
    .av-contacts-card-event {
      display: inline-block; margin: 0.25rem 0 0; font-weight: 700; color: ${ACCENT};
      text-decoration: none; font-size: 0.9rem;
    }
    .av-contacts-card-event:hover { text-decoration: underline; }
    .av-contacts-card-badges { display: flex; gap: 0.35rem; margin-top: 0.35rem; flex-wrap: wrap; }
    .av-contacts-card-q { margin: 0.4rem 0; font-size: 0.82rem; color: #64748b; }
    .av-contacts-card-grid { display: grid; gap: 0.25rem; font-size: 0.82rem; color: #334155; }
  }
  @media (max-width: 380px) {
    .av-contacts-kpi-grid { grid-template-columns: 1fr; }
  }
`;
