"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { PublicTestWaitingPanel } from "@/components/PublicTestWaitingPanel";
import { adminFetch, apiBaseBrowser } from "@/lib/config";
import {
  formatFrenchDisplayText,
  minisiteResultTypeLabel,
  resolveMiniSiteAccent,
} from "@/lib/miniSiteUi";
import { marketingContentMaxWidth } from "@/lib/marketingLayout";
import { ResultBarsChart } from "@/components/minisite/MiniSiteResultsCharts";
import { PollQuestionDescription } from "@/components/PollQuestionDescription";
import { PUBLIC_TEST_PARTICIPATION_LOCKED_CODE } from "@/lib/publicTestParticipation";

/**
 * Liste professionnelle des résultats (Lot 2) — pas une duplication du fil Accueil.
 * @param {{
 *   slug: string;
 *   landingPayload?: Record<string, unknown> | null;
 * }} props
 */
export function MiniSiteResultsList({ slug, landingPayload }) {
  const accent = resolveMiniSiteAccent(
    typeof landingPayload?.primaryColor === "string"
      ? landingPayload.primaryColor
      : null,
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(/** @type {string | null} */ (null));
  const [waiting, setWaiting] = useState(
    /** @type {null | { startsAt?: string | null; message?: string | null }} */ (
      null
    ),
  );
  const [data, setData] = useState(
    /** @type {null | { isTestMode?: boolean; results?: any[] }} */ (null),
  );

  const load = useCallback(async () => {
    try {
      const res = await adminFetch(
        `${apiBaseBrowser()}/events/slug/${encodeURIComponent(slug)}/landing/results`,
        { cache: "no-store", credentials: "include" },
      );
      const body = await res.json().catch(() => ({}));
      if (res.status === 401 && body?.code === "INVITE_REQUIRED") {
        window.location.replace(
          body.invitePath || `/invite/${encodeURIComponent(slug)}`,
        );
        return;
      }
      if (res.status === 404 && body?.code === "MINISITE_RESULTS_DISABLED") {
        setError("L’onglet Résultats n’est pas disponible pour cet événement.");
        setData(null);
        setWaiting(null);
        return;
      }
      if (
        res.status === 403 &&
        body?.code === PUBLIC_TEST_PARTICIPATION_LOCKED_CODE
      ) {
        setWaiting({
          startsAt:
            typeof body.startsAt === "string" ? body.startsAt : null,
          message: typeof body.message === "string" ? body.message : null,
        });
        setError(null);
        setData(null);
        return;
      }
      if (!res.ok) {
        setError(
          typeof body?.error === "string" ? body.error : `Erreur ${res.status}`,
        );
        setData(null);
        setWaiting(null);
        return;
      }
      setData(body);
      setError(null);
      setWaiting(null);
    } catch {
      setError("Impossible de charger les résultats.");
      setData(null);
      setWaiting(null);
    } finally {
      setLoading(false);
    }
  }, [slug]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    const id = window.setInterval(() => {
      void load();
    }, 45_000);
    return () => window.clearInterval(id);
  }, [load]);

  const results = Array.isArray(data?.results) ? data.results : [];
  const isTestMode = Boolean(data?.isTestMode);

  return (
    <div
      className="ms-results"
      style={{
        maxWidth: marketingContentMaxWidth(),
        margin: "0 auto",
        padding: "1.5rem 1.15rem 2.5rem",
        boxSizing: "border-box",
      }}
    >
      <ResultsStyles accent={accent} />

      <header className="ms-r-header">
        <h1>Résultats</h1>
        <p>
          Restitution des questions publiées — chiffres cumulés, tableaux et
          graphiques.
        </p>
        {isTestMode ? (
          <p className="ms-r-test-badge" role="status">
            Mode test — ces résultats ne sont pas définitifs
          </p>
        ) : null}
      </header>

      {loading ? (
        <p className="ms-r-muted">Chargement des résultats…</p>
      ) : null}
      {waiting ? (
        <PublicTestWaitingPanel
          startsAt={waiting.startsAt}
          message={waiting.message}
          accent={accent}
        />
      ) : null}
      {error ? <p className="ms-r-error">{error}</p> : null}

      {!loading && !error && !waiting && results.length === 0 ? (
        <p className="ms-r-muted">
          Aucun résultat publié pour le moment.
        </p>
      ) : null}

      <div className="ms-r-list">
        {results.map((r) => {
          const isQuiz = String(r.type || "").toUpperCase() === "QUIZ";
          return (
            <article key={r.pollId} className="ms-r-card">
              <div className="ms-r-item-head">
                <div>
                  <p className="ms-r-type">{minisiteResultTypeLabel(r.type)}</p>
                  <h2>{formatFrenchDisplayText(r.question)}</h2>
                  <PollQuestionDescription
                    description={r.description}
                    variant="minisite"
                  />
                </div>
                <Link
                  href={`/e/${encodeURIComponent(slug)}/resultats/${encodeURIComponent(r.pollId)}`}
                  className="ms-r-link"
                >
                  Voir le détail
                </Link>
              </div>
              <div className="ms-r-kpis">
                <div>
                  <strong>{Number(r.respondents) || 0}</strong>
                  <span>Répondants</span>
                </div>
                <div>
                  <strong>{Number(r.answers) || 0}</strong>
                  <span>Réponses</span>
                </div>
              </div>
              <ResultBarsChart
                options={r.options || []}
                accent={accent}
                percentMayExceed100={Boolean(r.percentMayExceed100)}
                isQuiz={isQuiz}
                quizRevealed={isQuiz}
              />
            </article>
          );
        })}
      </div>
    </div>
  );
}

function ResultsStyles({ accent }) {
  return (
    <style>{`
      .ms-r-header h1 {
        margin: 0 0 0.35rem;
        font-size: clamp(1.55rem, 3vw, 2rem);
        font-weight: 780;
        letter-spacing: -0.03em;
        color: #0f172a;
      }
      .ms-r-header p { margin: 0; color: #64748b; font-size: 0.98rem; line-height: 1.45; }
      .ms-r-test-badge {
        display: inline-block;
        margin-top: 0.85rem !important;
        padding: 0.35rem 0.7rem;
        border-radius: 8px;
        background: #fef3c7;
        color: #92400e !important;
        font-size: 0.82rem !important;
        font-weight: 700;
      }
      .ms-r-muted { color: #64748b; margin: 1.25rem 0 0; }
      .ms-r-error { color: #b91c1c; margin: 1.25rem 0 0; }
      .ms-r-list { display: flex; flex-direction: column; gap: 1.15rem; margin-top: 1.75rem; }
      .ms-r-card {
        background: #fff;
        border: 1px solid rgba(15,23,42,0.06);
        border-radius: 16px;
        box-shadow: 0 10px 28px rgba(15,23,42,0.05);
        padding: 1.15rem 1.2rem 1.25rem;
        box-sizing: border-box;
      }
      .ms-r-item-head {
        display: flex; flex-wrap: wrap; gap: 0.75rem 1.25rem;
        justify-content: space-between; align-items: flex-start;
        margin-bottom: 0.85rem;
      }
      .ms-r-type {
        margin: 0 0 0.2rem;
        font-size: 0.72rem; font-weight: 800;
        letter-spacing: 0.06em; text-transform: uppercase; color: #94a3b8;
      }
      .ms-r-card h2 {
        margin: 0; font-size: 1.15rem; font-weight: 750;
        letter-spacing: -0.02em; color: #0f172a; line-height: 1.3;
        max-width: none;
        flex: 1 1 auto;
        min-width: 0;
        overflow-wrap: anywhere; word-break: break-word;
      }
      .ms-results { overflow-x: clip; }
      .ms-r-link {
        flex: 0 0 auto;
        color: ${accent};
        font-weight: 700; font-size: 0.9rem;
        text-decoration: none;
      }
      .ms-r-link:hover { text-decoration: underline; }
      .ms-r-kpis {
        display: flex; gap: 1.5rem; margin: 0 0 1rem;
      }
      .ms-r-kpis strong {
        display: block; font-size: 1.35rem; font-weight: 780;
        font-variant-numeric: tabular-nums; color: #0f172a;
      }
      .ms-r-kpis span { font-size: 0.8rem; color: #64748b; }
      .ms-r-note { margin: 0.65rem 0 0; font-size: 0.8rem; color: #64748b; line-height: 1.4; }
    `}</style>
  );
}
