"use client";

import { useEffect, useState } from "react";

function ContributionReportButton({ pollId, contributionId = null, term = null }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [message, setMessage] = useState("");
  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} style={{ marginLeft: "0.4rem", fontSize: "0.75rem" }}>
        Signaler
      </button>
    );
  }
  return (
    <span style={{ display: "inline-flex", gap: "0.3rem", marginLeft: "0.4rem" }}>
      <input
        value={reason}
        onChange={(event) => setReason(event.target.value)}
        placeholder="Motif"
        maxLength={500}
        aria-label="Motif du signalement"
      />
      <button
        type="button"
        onClick={async () => {
          const { getOrCreateVoterSessionId } = await import("@/lib/votes/voter-session");
          const { apiBaseBrowser } = await import("@/lib/config");
          const res = await fetch(`${apiBaseBrowser()}/polls/${pollId}/contribution-reports`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              contributionId,
              term,
              reason,
              voterSessionId: getOrCreateVoterSessionId(),
            }),
          });
          const body = await res.json().catch(() => ({}));
          setMessage(res.ok ? "Signalement envoyé." : body.error || "Signalement refusé.");
        }}
      >
        Envoyer
      </button>
      {message ? <span>{message}</span> : null}
    </span>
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
            ? "Aucune contribution pour le moment."
            : "Aucune contribution approuvée pour le moment."}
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
                <ContributionReportButton pollId={pollId} contributionId={item.id} />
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
            {pollId && term.term ? (
              <ContributionReportButton pollId={pollId} term={term.term} />
            ) : null}
          </span>
        );
      })}
    </div>
  );
}

export function OpenContributionRegiePanel({ poll, apiBase, onChanged }) {
  const type = String(poll?.type || "").toUpperCase();
  const [items, setItems] = useState([]);
  const [terms, setTerms] = useState([]);
  const [nextCursor, setNextCursor] = useState(null);
  const [nextTermOffset, setNextTermOffset] = useState(null);
  const [reports, setReports] = useState([]);
  const results = type === "OPEN_TEXT" ? poll?.openTextResults : poll?.wordCloudResults;

  async function refresh() {
    const res = await fetch(`${apiBase}/polls/${poll.id}/contributions`, {
      credentials: "include",
    });
    if (!res.ok) return;
    const data = await res.json();
    setItems(Array.isArray(data.items) ? data.items : []);
    setTerms(Array.isArray(data.terms) ? data.terms : []);
    setNextCursor(data.nextCursor || null);
    setNextTermOffset(data.nextTermOffset ?? null);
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
    if (!poll?.id || (type !== "OPEN_TEXT" && type !== "WORD_CLOUD")) return undefined;
    void refresh();
    void loadReports();
    return undefined;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [poll?.id, type, poll?.voteCount]);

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
    const query = nextCursor
      ? `?cursor=${encodeURIComponent(nextCursor)}`
      : `?termOffset=${encodeURIComponent(String(nextTermOffset || 0))}`;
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

  if (type === "WORD_CLOUD") {
    return (
      <div data-testid="contribution-regie-panel" style={{ marginTop: "0.75rem" }}>
        <WordCloudResultsBlock results={results} />
        <p style={{ margin: "0.65rem 0", fontSize: "0.86rem" }}>
          {results?.participantCount || 0} participant{(results?.participantCount || 0) > 1 ? "s" : ""} · {results?.distinctCount || 0} terme{(results?.distinctCount || 0) > 1 ? "s" : ""}
        </p>
        <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: "0.45rem" }}>
          {terms.map((term) => (
            <li key={term.term} style={{ display: "flex", flexWrap: "wrap", gap: "0.4rem", alignItems: "center" }}>
              <strong>{term.displayText}</strong>
              <span>{term.count}</span>
              <span>{statusLabel(term.status)}</span>
              <button type="button" onClick={() => post(`/polls/${poll.id}/word-terms/moderate`, { term: term.term, status: "APPROVED" })}>
                Approuver
              </button>
              <button type="button" onClick={() => post(`/polls/${poll.id}/word-terms/moderate`, { term: term.term, status: "HIDDEN" })}>
                Masquer
              </button>
            </li>
          ))}
        </ul>
        {nextTermOffset != null ? (
          <button type="button" onClick={() => loadMore()}>Afficher plus de termes</button>
        ) : null}
        <ContributionReportReview reports={reportList} apiBase={apiBase} eventId={poll.eventId} onReviewed={loadReports} />
      </div>
    );
  }

  return (
    <div data-testid="contribution-regie-panel" style={{ marginTop: "0.75rem" }}>
      <OpenTextResultsBlock results={{ ...results, items: [] }} organizer />
      <ul style={{ listStyle: "none", margin: "0.65rem 0 0", padding: 0, display: "grid", gap: "0.55rem" }}>
        {items.map((item) => (
          <li key={item.id} style={{ display: "grid", gap: "0.3rem" }}>
            <span style={{ overflowWrap: "anywhere" }}>{item.text}</span>
            {poll.openTextPublic ? (
              <span style={{ display: "flex", flexWrap: "wrap", gap: "0.35rem", alignItems: "center" }}>
                <span>{statusLabel(item.status)}</span>
                <button type="button" onClick={() => post(`/polls/${poll.id}/contributions/${item.id}/moderate`, { status: "APPROVED" })}>
                  Approuver
                </button>
                <button type="button" onClick={() => post(`/polls/${poll.id}/contributions/${item.id}/moderate`, { status: "HIDDEN" })}>
                  Masquer
                </button>
                {item.status === "APPROVED" ? (
                  <button type="button" onClick={() => post(`/polls/${poll.id}/contributions/${item.id}/feature`, {})}>
                    Mettre en avant
                  </button>
                ) : null}
              </span>
            ) : null}
          </li>
        ))}
      </ul>
      {nextCursor ? (
        <button type="button" onClick={() => loadMore()}>Afficher plus de contributions</button>
      ) : null}
      <ContributionReportReview reports={reportList} apiBase={apiBase} eventId={poll.eventId} onReviewed={loadReports} />
    </div>
  );
}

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
