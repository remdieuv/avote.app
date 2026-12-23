"use client";

import { useEffect, useState } from "react";

function ContributionReportButton({ pollId, contributionId = null, term = null }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [message, setMessage] = useState("");
  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        style={{
          marginLeft: "0.4rem",
          border: "1px solid #ddd6fe",
          background: "#faf5ff",
          color: "#5b21b6",
          borderRadius: 8,
          padding: "0.15rem 0.45rem",
          fontSize: "0.75rem",
          fontWeight: 700,
          cursor: "pointer",
        }}
      >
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

function WordCloudReportForm({ pollId, terms }) {
  const [open, setOpen] = useState(false);
  const [term, setTerm] = useState(terms[0]?.term || "");
  const [reason, setReason] = useState("");
  const [message, setMessage] = useState("");
  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        style={{
          marginTop: "0.75rem",
          border: "1px solid #ddd6fe",
          background: "#fff",
          color: "#5b21b6",
          borderRadius: 8,
          padding: "0.3rem 0.6rem",
          fontSize: "0.78rem",
          fontWeight: 700,
          cursor: "pointer",
        }}
      >
        Signaler un terme
      </button>
    );
  }
  return (
    <div style={{ marginTop: "0.75rem", display: "grid", gap: "0.4rem", width: "100%" }}>
      <label>
        Terme
        <select value={term} onChange={(event) => setTerm(event.target.value)} style={{ display: "block", marginTop: 4 }}>
          {terms.map((item) => (
            <option key={item.term} value={item.term}>
              {item.displayText || item.term}
            </option>
          ))}
        </select>
      </label>
      <input value={reason} onChange={(event) => setReason(event.target.value)} placeholder="Motif" maxLength={500} />
      <button
        type="button"
        onClick={async () => {
          const { getOrCreateVoterSessionId } = await import("@/lib/votes/voter-session");
          const { apiBaseBrowser } = await import("@/lib/config");
          const res = await fetch(`${apiBaseBrowser()}/polls/${pollId}/contribution-reports`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              term,
              reason,
              voterSessionId: getOrCreateVoterSessionId(),
            }),
          });
          const body = await res.json().catch(() => ({}));
          setMessage(res.ok ? "Signalement envoyé." : body.error || "Signalement refusé.");
        }}
        style={{
          border: 0,
          background: "#7c3aed",
          color: "#fff",
          borderRadius: 8,
          padding: "0.4rem 0.7rem",
          fontWeight: 800,
          cursor: "pointer",
        }}
      >
        Confirmer le signalement
      </button>
      {message ? <p style={{ margin: 0 }}>{message}</p> : null}
    </div>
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
          </span>
        );
      })}
      {pollId ? <WordCloudReportForm pollId={pollId} terms={terms} /> : null}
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
  const [filter, setFilter] = useState("ALL");
  const [summary, setSummary] = useState(null);
  const results = type === "OPEN_TEXT" ? poll?.openTextResults : poll?.wordCloudResults;
  const privateCollection = type === "OPEN_TEXT" && poll?.openTextPublic !== true;

  async function refresh(nextFilter = filter) {
    const status = nextFilter && nextFilter !== "ALL" ? `&status=${encodeURIComponent(nextFilter)}` : "";
    const res = await fetch(`${apiBase}/polls/${poll.id}/contributions?limit=40${status}`, {
      credentials: "include",
    });
    if (!res.ok) return;
    const data = await res.json();
    setItems(Array.isArray(data.items) ? data.items : []);
    setTerms(Array.isArray(data.terms) ? data.terms : []);
    setNextCursor(data.nextCursor || null);
    setNextTermOffset(data.nextTermOffset ?? null);
    setSummary(data);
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
  }, [poll?.id, type, poll?.voteCount, filter]);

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
  const filters = privateCollection ? null : (
    <div style={{ display: "flex", flexWrap: "wrap", gap: "0.35rem", margin: "0.6rem 0" }}>
      {[
        ["ALL", "Tous"],
        ["PENDING", "En attente"],
        ["APPROVED", "Approuvés"],
        ["HIDDEN", "Masqués"],
      ].map(([id, label]) => (
        <button key={id} type="button" onClick={() => setFilter(id)} style={filterButton(filter === id)}>
          {label}
        </button>
      ))}
    </div>
  );

  if (type === "WORD_CLOUD") {
    return (
      <div data-testid="contribution-regie-panel" style={{ marginTop: "0.75rem" }}>
        <p style={{ margin: "0 0 0.5rem", fontWeight: 800 }}>Résultats publics</p>
        <WordCloudResultsBlock results={results} />
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(9rem, 1fr))", gap: "0.45rem", marginTop: "0.75rem" }}>
          <Counter label="Contributions" value={total} />
          <Counter label="Termes distincts" value={counts.distinctCount || 0} />
          <Counter label="Termes en attente" value={counts.pendingCount || 0} />
          <Counter label="Termes approuvés" value={counts.approvedTermCount || 0} />
        </div>
        <p style={{ margin: "0.65rem 0 0", fontWeight: 800 }}>Gestion organisateur</p>
        {filters}
        {terms.length === 0 ? (
          <p style={{ margin: 0 }}>
            {total === 0
              ? "Aucune contribution reçue."
              : filter === "ALL"
                ? "Des contributions sont enregistrées."
                : "Aucun terme ne correspond au filtre sélectionné."}
          </p>
        ) : (
          <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: "0.45rem" }}>
            {terms.map((term) => (
              <li key={term.term} style={cardStyle}>
                <strong>{term.displayText}</strong>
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
          <button type="button" onClick={() => loadMore()} style={filterButton(false)}>Afficher plus de termes</button>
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
        <p style={{ margin: "0.65rem 0 0", fontWeight: 800 }}>Gestion organisateur</p>
      )}
      {filters}
      {items.length === 0 ? (
        <p style={{ margin: "0.5rem 0 0" }}>
          {total === 0
            ? "Aucune contribution reçue."
            : filter === "ALL"
              ? "Des contributions sont enregistrées."
              : "Aucune contribution ne correspond au filtre sélectionné."}
        </p>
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
        <button type="button" onClick={() => loadMore()} style={filterButton(false)}>Afficher plus de contributions</button>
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
    padding: "0.28rem 0.55rem",
    fontWeight: 700,
    cursor: "pointer",
  };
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
    <span style={{ display: "flex", flexWrap: "wrap", gap: "0.35rem" }}>
      {status !== "APPROVED" ? (
        <button type="button" onClick={onApprove} style={filterButton(false)}>
          {status === "HIDDEN" ? "Réapprouver" : "Approuver"}
        </button>
      ) : null}
      {status !== "HIDDEN" ? (
        <button type="button" onClick={onHide} style={filterButton(false)}>Masquer</button>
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
