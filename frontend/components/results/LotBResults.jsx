"use client";

import { useEffect, useRef, useState } from "react";
import {
  contributionListStatusMessage,
  moderationFilterCounts,
  moderateRegieButtonLabel,
  organizerPublicWordCloudTerms,
  pendingPublicModerationCount,
  pollHasPublicContributionModeration,
  publicModerationIntro,
  seedWordCloudTermsFromPoll,
} from "@/lib/contributionModeration";

const reportFieldStyle = {
  width: "100%",
  boxSizing: "border-box",
  padding: "0.6rem 0.7rem",
  borderRadius: 10,
  border: "1px solid #cbd5e1",
  font: "inherit",
  fontSize: "0.92rem",
  color: "#0f172a",
  background: "#fff",
};

const reportPrimaryStyle = {
  minHeight: "2.5rem",
  width: "100%",
  border: "1px solid #5b21b6",
  borderRadius: 10,
  background: "#7c3aed",
  color: "#fff",
  fontWeight: 800,
  cursor: "pointer",
  whiteSpace: "nowrap",
};

const reportSecondaryStyle = {
  minHeight: "2.5rem",
  width: "100%",
  border: "1px solid #cbd5e1",
  borderRadius: 10,
  background: "#fff",
  color: "#334155",
  fontWeight: 800,
  cursor: "pointer",
  whiteSpace: "nowrap",
};

function ContributionReportForm({ pollId, contributionId = null, terms = null }) {
  const wordCloud = Array.isArray(terms);
  const [open, setOpen] = useState(false);
  const [term, setTerm] = useState(wordCloud ? terms[0]?.term || "" : "");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        style={{
          marginTop: wordCloud ? "0.75rem" : "0.45rem",
          flex: wordCloud ? "1 0 100%" : undefined,
          width: wordCloud ? "100%" : undefined,
          border: "1px solid #ddd6fe",
          background: "#faf5ff",
          color: "#5b21b6",
          borderRadius: 10,
          padding: "0.4rem 0.7rem",
          fontSize: "0.82rem",
          fontWeight: 800,
          cursor: "pointer",
        }}
      >
        {wordCloud ? "Signaler un terme" : "Signaler"}
      </button>
    );
  }

  async function submit() {
    const motif = reason.trim();
    if (wordCloud && !String(term || "").trim()) {
      setError("Choisissez le terme concerné.");
      return;
    }
    if (motif.length < 3) {
      setError("Indiquez un motif d’au moins 3 caractères.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const { getOrCreateVoterSessionId } = await import("@/lib/votes/voter-session");
      const { apiBaseBrowser } = await import("@/lib/config");
      const res = await fetch(`${apiBaseBrowser()}/polls/${pollId}/contribution-reports`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contributionId,
          term: wordCloud ? term : null,
          reason: motif,
          voterSessionId: getOrCreateVoterSessionId(),
        }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(body.error || "Signalement refusé.");
        return;
      }
      setDone(true);
    } catch {
      setError("Signalement impossible pour le moment.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}
      style={{
        display: "grid",
        gap: "0.55rem",
        width: "100%",
        flex: wordCloud ? "1 0 100%" : undefined,
        marginTop: "0.65rem",
        padding: "0.8rem",
        border: "1px solid #e9e0ff",
        borderRadius: 12,
        background: "#faf5ff",
        boxSizing: "border-box",
      }}
    >
      {wordCloud ? (
        <p style={{ margin: 0, fontWeight: 800, color: "#0f172a" }}>Signaler un terme</p>
      ) : null}
      {wordCloud ? (
        <label style={{ display: "grid", gap: "0.3rem", fontWeight: 700, color: "#334155" }}>
          Terme concerné
          <select
            value={term}
            onChange={(event) => setTerm(event.target.value)}
            style={{ ...reportFieldStyle, minHeight: "2.6rem" }}
          >
            {terms.map((item) => (
              <option key={item.term} value={item.term}>
                {item.displayText || item.term}
              </option>
            ))}
          </select>
        </label>
      ) : null}
      <label style={{ display: "grid", gap: "0.3rem", fontWeight: 700, color: "#334155" }}>
        Motif du signalement
        <textarea
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          maxLength={500}
          rows={4}
          disabled={busy || done}
          style={{ ...reportFieldStyle, resize: "vertical", minHeight: "6rem", lineHeight: 1.45 }}
        />
      </label>
      {error ? (
        <p role="alert" style={{ margin: 0, color: "#9f1239", fontWeight: 700 }}>
          {error}
        </p>
      ) : null}
      {done ? (
        <p role="status" style={{ margin: 0, color: "#166534", fontWeight: 700 }}>
          Signalement envoyé.
        </p>
      ) : null}
      <div style={{ display: "grid", gap: "0.45rem" }}>
        {!done ? (
          <button type="submit" disabled={busy} style={reportPrimaryStyle}>
            {busy ? "Envoi…" : "Confirmer le signalement"}
          </button>
        ) : null}
        <button
          type="button"
          onClick={() => {
            setOpen(false);
            setReason("");
            setError("");
            setDone(false);
          }}
          style={reportSecondaryStyle}
        >
          {done ? "Fermer" : "Annuler"}
        </button>
      </div>
    </form>
  );
}

function statusLabel(status) {
  if (status === "APPROVED") return "Approuvée";
  if (status === "HIDDEN") return "Masquée";
  return "En attente";
}

export function OpenTextResultsBlock({ results, organizer = false, pollId = null }) {
  if (!results) {
    return <p style={{ margin: 0 }}>Aucune contribution pour le moment.</p>;
  }
  if (!organizer && results.publicEnabled === false) {
    return <p style={{ margin: 0 }}>Les contributions de cette question sont privées.</p>;
  }
  const items = Array.isArray(results.items) ? results.items : [];
  const count = Number(results.contributionCount) || 0;
  return (
    <div data-testid="open-text-results">
      <p style={{ margin: "0 0 0.65rem", fontWeight: 800 }}>
        {count} contribution{count > 1 ? "s" : ""}
      </p>
      {organizer && results.publicEnabled ? (
        <p style={{ margin: "0 0 0.65rem", fontSize: "0.86rem" }}>
          En attente {results.pendingCount || 0} · Approuvées {results.approvedCount || 0} · Masquées {results.hiddenCount || 0}
        </p>
      ) : null}
      {results.featuredText ? (
        <p
          style={{
            margin: "0 0 0.75rem",
            padding: "0.75rem 0.85rem",
            borderRadius: 12,
            background: "rgba(124, 58, 237, 0.12)",
            fontWeight: 700,
          }}
        >
          {results.featuredText}
        </p>
      ) : null}
      {items.length === 0 ? (
        <p style={{ margin: 0 }}>
          {organizer
            ? Number(results.contributionCount) > 0
              ? "Des contributions sont enregistrées."
              : "Aucune contribution reçue."
            : results.publicEnabled === false
              ? "Les contributions sont privées. Seuls les organisateurs autorisés peuvent les consulter."
              : Number(results.contributionCount) > 0
                ? "Aucune contribution approuvée pour le moment."
                : "Aucune contribution reçue."}
        </p>
      ) : (
        <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: "0.55rem" }}>
          {items.map((item) => (
            <li
              key={item.id || item.text}
              style={{
                padding: "0.65rem 0.75rem",
                borderRadius: 12,
                background: "rgba(15, 23, 42, 0.04)",
                overflowWrap: "anywhere",
              }}
            >
              {item.text}
              {!organizer && pollId && item.id ? (
                <ContributionReportForm pollId={pollId} contributionId={item.id} />
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function WordCloudResultsBlock({ results, accent = "#7c3aed", pollId = null }) {
  const terms = Array.isArray(results?.terms)
    ? results.terms.filter((term) => !term.status || term.status === "APPROVED")
    : [];
  if (!results || terms.length === 0) {
    return (
      <p data-testid="word-cloud-empty" style={{ margin: 0 }}>
        Aucun terme approuvé pour le moment.
      </p>
    );
  }
  const max = terms.reduce((top, term) => Math.max(top, Number(term.count) || 0), 1);
  const min = terms.reduce((low, term) => Math.min(low, Number(term.count) || 0), max);
  return (
    <div
      data-testid="word-cloud-results"
      style={{
        display: "flex",
        flexWrap: "wrap",
        gap: "0.45rem 0.7rem",
        alignItems: "baseline",
        justifyContent: "center",
      }}
    >
      {terms.map((term) => {
        const count = Number(term.count) || 0;
        const ratio = max === min ? 1 : (count - min) / (max - min);
        const size = 0.95 + ratio * 1.15;
        return (
          <span
            key={term.term || term.displayText}
            title={`${term.displayText || term.term} · ${count}`}
            style={{
              fontSize: `${size}rem`,
              fontWeight: 800,
              color: accent,
              lineHeight: 1.15,
            }}
          >
            {term.displayText || term.term}
          </span>
        );
      })}
      {pollId ? <ContributionReportForm pollId={pollId} terms={terms} /> : null}
    </div>
  );
}

export function ContributionModerateButton({
  poll,
  onClick,
  compact = false,
}) {
  if (!pollHasPublicContributionModeration(poll)) return null;
  const pending = pendingPublicModerationCount(poll) || 0;
  const waiting = pending > 0;
  return (
    <button
      type="button"
      onClick={onClick}
      data-testid={`contribution-moderate-btn-${poll.id}`}
      title="Ouvre la modération. Vous pouvez aussi gérer les contributions déjà approuvées ou masquées."
      style={{
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        gap: "0.35rem",
        fontSize: compact ? "0.72rem" : "0.78rem",
        fontWeight: 800,
        color: waiting ? "#9a3412" : "#334155",
        padding: compact ? "0.38rem 0.5rem" : "0.35rem 0.55rem",
        borderRadius: "8px",
        border: waiting ? "1px solid #fb923c" : "1px solid #cbd5e1",
        background: waiting ? "#fff7ed" : "#f8fafc",
        cursor: "pointer",
        width: compact ? "100%" : undefined,
        minHeight: compact ? "2.15rem" : "2.05rem",
        boxSizing: "border-box",
      }}
    >
      <ModerateIcon waiting={waiting} />
      {moderateRegieButtonLabel(pending)}
    </button>
  );
}

export function OpenContributionRegiePanel({
  poll,
  apiBase,
  onChanged,
  onCounts,
  initialFilter = "ALL",
  focusModeration = false,
}) {
  const type = String(poll?.type || "").toUpperCase();
  const wordCloud = type === "WORD_CLOUD";
  const seededTerms = wordCloud ? seedWordCloudTermsFromPoll(poll, initialFilter) : null;
  const [items, setItems] = useState([]);
  const [terms, setTerms] = useState(() => (Array.isArray(seededTerms) ? seededTerms : []));
  const [nextCursor, setNextCursor] = useState(null);
  const [nextTermOffset, setNextTermOffset] = useState(
    wordCloud ? poll?.wordCloudResults?.termNextOffset ?? null : null,
  );
  const [reports, setReports] = useState([]);
  const [filter, setFilter] = useState(initialFilter || "ALL");
  const [summary, setSummary] = useState(null);
  const [publicPreviewTerms, setPublicPreviewTerms] = useState(() =>
    wordCloud ? organizerPublicWordCloudTerms(poll?.wordCloudResults, null) : [],
  );
  const [loadStatus, setLoadStatus] = useState(
    Array.isArray(seededTerms) ? "ready" : "idle",
  );
  const [hasLoadedOnce, setHasLoadedOnce] = useState(Array.isArray(seededTerms));
  const [loadError, setLoadError] = useState("");
  const moderationRef = useRef(null);
  const results = type === "OPEN_TEXT" ? poll?.openTextResults : poll?.wordCloudResults;
  const privateCollection = type === "OPEN_TEXT" && poll?.openTextPublic !== true;

  async function refresh(nextFilter = filter) {
    if (!poll?.id) return;
    setLoadStatus("loading");
    setLoadError("");
    const status = nextFilter && nextFilter !== "ALL" ? `&status=${encodeURIComponent(nextFilter)}` : "";
    try {
      const res = await fetch(`${apiBase}/polls/${poll.id}/contributions?limit=40${status}`, {
        credentials: "include",
      });
      if (!res.ok) {
        setLoadStatus("error");
        setLoadError("Impossible de récupérer les contributions.");
        return;
      }
      const data = await res.json();
      setItems(Array.isArray(data.items) ? data.items : []);
      setTerms(Array.isArray(data.terms) ? data.terms : []);
      setNextCursor(data.nextCursor || null);
      setNextTermOffset(data.nextTermOffset ?? null);
      setSummary(data);
      if (wordCloud) {
        setPublicPreviewTerms(organizerPublicWordCloudTerms(poll?.wordCloudResults, data));
      }
      setHasLoadedOnce(true);
      setLoadStatus("ready");
      onCounts?.(data);
    } catch {
      setLoadStatus("error");
      setLoadError("Impossible de récupérer les contributions.");
    }
  }

  async function loadReports() {
    if (!poll?.eventId) return;
    const res = await fetch(`${apiBase}/events/${poll.eventId}/contribution-reports?status=OPEN`, {
      credentials: "include",
    });
    if (!res.ok) return;
    const data = await res.json();
    setReports(Array.isArray(data.reports) ? data.reports : []);
  }

  useEffect(() => {
    setFilter(initialFilter || "ALL");
  }, [poll?.id, initialFilter]);

  useEffect(() => {
    if (!wordCloud) return undefined;
    setPublicPreviewTerms(
      organizerPublicWordCloudTerms(poll?.wordCloudResults, summary),
    );
    return undefined;
  }, [wordCloud, poll?.id, poll?.wordCloudResults, summary]);

  useEffect(() => {
    if (!poll?.id || (type !== "OPEN_TEXT" && type !== "WORD_CLOUD")) return undefined;
    const seed = wordCloud ? seedWordCloudTermsFromPoll(poll, filter) : null;
    if (Array.isArray(seed) && seed.length > 0) {
      setTerms(seed);
      setHasLoadedOnce(true);
    } else if (wordCloud) {
      setTerms([]);
      setHasLoadedOnce(false);
    } else {
      setItems([]);
      setHasLoadedOnce(false);
    }
    void refresh(filter);
    void loadReports();
    return undefined;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    poll?.id,
    type,
    poll?.voteCount,
    poll?.contributionLiveSeq,
    poll?.openTextResults?.contributionCount,
    poll?.openTextResults?.pendingCount,
    poll?.wordCloudResults?.participantCount,
    poll?.wordCloudResults?.pendingCount,
    filter,
  ]);

  useEffect(() => {
    if (!focusModeration) return undefined;
    const node = moderationRef.current;
    if (!node || typeof node.scrollIntoView !== "function") return undefined;
    const timer = window.setTimeout(() => {
      node.scrollIntoView({ block: "start", behavior: "smooth" });
    }, 40);
    return () => window.clearTimeout(timer);
  }, [focusModeration, poll?.id, initialFilter]);

  if (type !== "OPEN_TEXT" && type !== "WORD_CLOUD") return null;

  async function post(path, body) {
    await fetch(`${apiBase}${path}`, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    await refresh();
    await loadReports();
    onChanged?.();
  }

  async function loadMore() {
    const status = filter !== "ALL" ? `&status=${encodeURIComponent(filter)}` : "";
    const query = nextCursor
      ? `?cursor=${encodeURIComponent(nextCursor)}${status}`
      : `?termOffset=${encodeURIComponent(String(nextTermOffset || 0))}${status}`;
    const res = await fetch(`${apiBase}/polls/${poll.id}/contributions${query}`, {
      credentials: "include",
    });
    if (!res.ok) return;
    const data = await res.json();
    if (Array.isArray(data.items)) setItems((prev) => [...prev, ...data.items]);
    if (Array.isArray(data.terms) && type === "WORD_CLOUD") {
      setTerms((prev) => [...prev, ...data.terms]);
    }
    setNextCursor(data.nextCursor || null);
    setNextTermOffset(data.nextTermOffset ?? null);
  }

  const reportList = reports.filter((report) => report.pollId === poll.id);

  const counts = summary || results || {};
  const total = Number(counts.participantCount ?? counts.contributionCount) || 0;
  const filterCounts = moderationFilterCounts(poll, summary);
  const visibleCount = wordCloud ? terms.length : items.length;
  const listMessage = contributionListStatusMessage({
    loadStatus,
    hasLoadedOnce,
    visibleCount,
    recordedCount: total,
    filter,
    wordCloud,
  });
  const filters = privateCollection ? null : (
    <div
      role="tablist"
      aria-label="Filtrer les contributions"
      style={{ display: "flex", flexWrap: "wrap", gap: "0.4rem", margin: "0.7rem 0" }}
    >
      {[
        ["ALL", "Tous", filterCounts.all],
        ["PENDING", "En attente", filterCounts.pending],
        ["APPROVED", "Approuvés", filterCounts.approved],
        ["HIDDEN", "Masqués", filterCounts.hidden],
      ].map(([id, label, count]) => (
        <button
          key={id}
          type="button"
          role="tab"
          aria-selected={filter === id}
          onClick={() => setFilter(id)}
          style={filterButton(filter === id)}
        >
          {label} ({count})
        </button>
      ))}
    </div>
  );

  const moderationHeader = privateCollection ? null : (
    <div
      ref={moderationRef}
      data-testid="contribution-moderation-section"
      style={{ marginTop: "0.85rem", scrollMarginTop: "0.75rem" }}
    >
      <p style={{ margin: 0, fontWeight: 800, fontSize: "1rem", color: "#0f172a" }}>
        Modération des contributions
      </p>
      <p style={{ margin: "0.4rem 0 0", fontSize: "0.86rem", lineHeight: 1.45, color: "#334155" }}>
        {publicModerationIntro(poll)}
      </p>
    </div>
  );

  const loadNotice = (
    <>
      {loadError && hasLoadedOnce ? (
        <p role="alert" style={{ margin: "0.45rem 0 0", color: "#9f1239", fontWeight: 700, fontSize: "0.84rem" }}>
          {loadError} Les éléments déjà affichés restent visibles.
        </p>
      ) : null}
      {loadStatus === "error" && !hasLoadedOnce ? (
        <button type="button" onClick={() => void refresh()} style={{ ...filterButton(false), marginTop: "0.45rem" }}>
          Réessayer
        </button>
      ) : null}
    </>
  );

  if (type === "WORD_CLOUD") {
    return (
      <div data-testid="contribution-regie-panel" style={{ marginTop: "0.75rem" }}>
        <p style={{ margin: "0 0 0.5rem", fontWeight: 800 }}>Résultats publics</p>
        <WordCloudResultsBlock
          results={{
            ...(results && typeof results === "object" ? results : {}),
            terms: publicPreviewTerms,
          }}
        />
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(9rem, 1fr))", gap: "0.45rem", marginTop: "0.75rem" }}>
          <Counter label="Contributions" value={total} />
          <Counter label="Termes distincts" value={counts.distinctCount || 0} />
          <Counter label="Termes en attente" value={counts.pendingCount || 0} />
          <Counter label="Termes approuvés" value={counts.approvedTermCount || 0} />
        </div>
        {moderationHeader}
        {filters}
        {loadNotice}
        {visibleCount === 0 ? (
          <p style={{ margin: 0 }}>{listMessage}</p>
        ) : (
          <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: "0.45rem" }}>
            {terms.map((term) => (
              <li key={term.term} style={cardStyle}>
                <strong style={{ overflowWrap: "anywhere" }}>{term.displayText || term.term}</strong>
                <span>{term.count} occurrence{term.count > 1 ? "s" : ""}</span>
                <StatusBadge status={term.status} />
                <ModerationActions
                  status={term.status}
                  onApprove={() => post(`/polls/${poll.id}/word-terms/moderate`, { term: term.term, status: "APPROVED" })}
                  onHide={() => post(`/polls/${poll.id}/word-terms/moderate`, { term: term.term, status: "HIDDEN" })}
                />
              </li>
            ))}
          </ul>
        )}
        {nextTermOffset != null ? (
          <button type="button" onClick={() => loadMore()} style={{ ...filterButton(false), marginTop: "0.55rem" }}>Afficher plus de termes</button>
        ) : null}
        <ContributionReportReview reports={reportList} apiBase={apiBase} eventId={poll.eventId} onReviewed={loadReports} />
      </div>
    );
  }

  return (
    <div data-testid="contribution-regie-panel" style={{ marginTop: "0.75rem" }}>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(9rem, 1fr))", gap: "0.45rem" }}>
        <Counter label="Contributions" value={total} />
        {!privateCollection ? <Counter label="En attente" value={counts.pendingCount || 0} /> : null}
        {!privateCollection ? <Counter label="Approuvées" value={counts.approvedCount || 0} /> : null}
        {!privateCollection ? <Counter label="Masquées" value={counts.hiddenCount || 0} /> : null}
      </div>
      {privateCollection ? (
        <p style={{ margin: "0.65rem 0 0" }}>Collecte privée. Les contributions restent accessibles aux organisateurs autorisés.</p>
      ) : (
        moderationHeader
      )}
      {filters}
      {loadNotice}
      {visibleCount === 0 ? (
        <p style={{ margin: "0.5rem 0 0" }}>{listMessage}</p>
      ) : (
        <ul style={{ listStyle: "none", margin: "0.55rem 0 0", padding: 0, display: "grid", gap: "0.55rem" }}>
          {items.map((item) => (
            <li key={item.id} style={cardStyle}>
              <span style={{ overflowWrap: "anywhere" }}>{item.text}</span>
              {!privateCollection ? <StatusBadge status={item.status} /> : null}
              {item.featured ? <span style={{ fontSize: "0.75rem", fontWeight: 800, color: "#5b21b6" }}>Mise en avant</span> : null}
              {!privateCollection ? (
                <ModerationActions
                  status={item.status}
                  featured={Boolean(item.featured)}
                  allowFeature
                  onApprove={() => post(`/polls/${poll.id}/contributions/${item.id}/moderate`, { status: "APPROVED" })}
                  onHide={() => post(`/polls/${poll.id}/contributions/${item.id}/moderate`, { status: "HIDDEN" })}
                  onFeature={() => post(`/polls/${poll.id}/contributions/${item.id}/feature`, {})}
                  onUnfeature={() => post(`/polls/${poll.id}/contributions/${item.id}/unfeature`, {})}
                />
              ) : null}
            </li>
          ))}
        </ul>
      )}
      {nextCursor ? (
        <button type="button" onClick={() => loadMore()} style={{ ...filterButton(false), marginTop: "0.55rem" }}>Afficher plus de contributions</button>
      ) : null}
      <ContributionReportReview reports={reportList} apiBase={apiBase} eventId={poll.eventId} onReviewed={loadReports} />
    </div>
  );
}

const cardStyle = {
  display: "grid",
  gap: "0.35rem",
  padding: "0.7rem 0.8rem",
  border: "1px solid #e2e8f0",
  borderRadius: 12,
  background: "#fff",
};

function filterButton(active) {
  return {
    border: active ? "1px solid #7c3aed" : "1px solid #ddd6fe",
    background: active ? "#ede9fe" : "#fff",
    color: "#5b21b6",
    borderRadius: 8,
    padding: "0.42rem 0.7rem",
    minHeight: "2.25rem",
    fontWeight: 700,
    fontSize: "0.82rem",
    cursor: "pointer",
  };
}

function ModerateIcon({ waiting }) {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M12 3 4.5 6.2v5.3c0 4.4 3 7.5 7.5 8.5 4.5-1 7.5-4.1 7.5-8.5V6.2L12 3Z"
        stroke={waiting ? "#c2410c" : "#475569"}
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <path
        d="m8.8 12.1 2.1 2.1 4.3-4.4"
        stroke={waiting ? "#c2410c" : "#475569"}
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function ApproveIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="m5 12.5 4.2 4.2L19 7.5" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function HideIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M3 12s3.4-6.5 9-6.5S21 12 21 12s-3.4 6.5-9 6.5S3 12 3 12Z" stroke="currentColor" strokeWidth="1.8" />
      <circle cx="12" cy="12" r="2.4" stroke="currentColor" strokeWidth="1.8" />
      <path d="M4 20 20 4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

function Counter({ label, value }) {
  return (
    <div style={{ padding: "0.55rem 0.65rem", borderRadius: 10, background: "#f8fafc", border: "1px solid #e2e8f0" }}>
      <div style={{ fontSize: "0.72rem", color: "#64748b", fontWeight: 700 }}>{label}</div>
      <div style={{ fontSize: "1.05rem", fontWeight: 800 }}>{Number(value) || 0}</div>
    </div>
  );
}

function StatusBadge({ status }) {
  const tone = status === "APPROVED" ? "#166534" : status === "HIDDEN" ? "#9f1239" : "#92400e";
  const bg = status === "APPROVED" ? "#dcfce7" : status === "HIDDEN" ? "#ffe4e6" : "#fef3c7";
  return (
    <span style={{ width: "fit-content", padding: "0.12rem 0.45rem", borderRadius: 999, background: bg, color: tone, fontSize: "0.72rem", fontWeight: 800 }}>
      {statusLabel(status)}
    </span>
  );
}

function ModerationActions({ status, featured = false, allowFeature = false, onApprove, onHide, onFeature, onUnfeature }) {
  return (
    <span style={{ display: "flex", flexWrap: "wrap", gap: "0.4rem" }}>
      {status !== "APPROVED" ? (
        <button type="button" onClick={onApprove} style={approveButtonStyle}>
          <ApproveIcon />
          {status === "HIDDEN" ? "Réapprouver" : "Approuver"}
        </button>
      ) : null}
      {status !== "HIDDEN" ? (
        <button type="button" onClick={onHide} style={hideButtonStyle}>
          <HideIcon />
          Masquer
        </button>
      ) : null}
      {allowFeature && status === "APPROVED" && !featured ? (
        <button type="button" onClick={onFeature} style={filterButton(false)}>Mettre en avant</button>
      ) : null}
      {allowFeature && featured ? (
        <button type="button" onClick={onUnfeature} style={filterButton(false)}>Retirer la mise en avant</button>
      ) : null}
    </span>
  );
}

const approveButtonStyle = {
  display: "inline-flex",
  alignItems: "center",
  gap: "0.3rem",
  border: "1px solid #15803d",
  background: "#16a34a",
  color: "#fff",
  borderRadius: 8,
  padding: "0.42rem 0.7rem",
  minHeight: "2.25rem",
  fontWeight: 800,
  fontSize: "0.82rem",
  cursor: "pointer",
};

const hideButtonStyle = {
  display: "inline-flex",
  alignItems: "center",
  gap: "0.3rem",
  border: "1px solid #cbd5e1",
  background: "#fff",
  color: "#334155",
  borderRadius: 8,
  padding: "0.42rem 0.7rem",
  minHeight: "2.25rem",
  fontWeight: 800,
  fontSize: "0.82rem",
  cursor: "pointer",
};

function ContributionReportReview({ reports, apiBase, eventId, onReviewed }) {
  if (!reports.length) return null;
  return (
    <div style={{ marginTop: "0.75rem" }}>
      <p style={{ margin: "0 0 0.4rem", fontWeight: 800 }}>Signalements</p>
      <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: "0.4rem" }}>
        {reports.map((report) => (
          <li key={report.id}>
            <span>{report.text}</span>
            <span> — {report.reason}</span>
            <button
              type="button"
              style={{ ...filterButton(false), marginLeft: "0.45rem" }}
              onClick={async () => {
                await fetch(`${apiBase}/events/${eventId}/contribution-reports/${report.id}/review`, {
                  method: "POST",
                  credentials: "include",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ status: "REVIEWED" }),
                });
                onReviewed?.();
              }}
            >
              Marquer traité
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
