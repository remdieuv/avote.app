"use client";

import Link from "next/link";
import { QRCodeSVG } from "qrcode.react";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { CreateEventCta } from "@/components/auth/CreateEventCta";
import { OpenContributionBallot } from "@/components/participant/OpenContributionBallot";
import { RankingBallot } from "@/components/participant/RankingBallot";
import { RatingScaleBallot } from "@/components/participant/RatingScaleBallot";
import { RatingResultsBlock, RankingResultsBlock } from "@/components/results/LotAResults";
import { WordCloudResultsBlock } from "@/components/results/LotBResults";
import { ratingScaleLabels } from "@/lib/ratingRanking";
import {
  JOIN_DEMO_ADVANCED_QUESTIONS,
  JOIN_DEMO_ADVANCED_TIMER_SEC,
  JOIN_DEMO_DEFAULT_ACTIVITY,
  JOIN_DEMO_DEFAULT_FAMILY,
  JOIN_DEMO_FAMILIES,
  JOIN_DEMO_FICTIONAL_CONTACT,
  JOIN_DEMO_TITLE,
  addChoiceVotes,
  addWordCloudTerm,
  advancedModeConfig,
  buildRankingResults,
  buildRatingResults,
  familyIdForActivity,
  scoreAdvancedDemoAnswer,
} from "@/lib/joinDemo";

const SINGLE_OPTIONS = [
  { id: "quiz", label: "Quiz en équipe", count: 60 },
  { id: "blind", label: "Blind test", count: 40 },
  { id: "defi", label: "Défi surprise", count: 25 },
];

const MULTI_OPTIONS = [
  { id: "karaoke", label: "Karaoké", count: 16 },
  { id: "jeux", label: "Jeux de société", count: 9 },
  { id: "playlist", label: "Playlist dansante", count: 13 },
];

const RANKING_OPTIONS = [
  { id: "accueil", label: "Accueil café" },
  { id: "atelier", label: "Atelier pratique" },
  { id: "bilan", label: "Bilan collectif" },
];

const RANKING_LABELS = {
  accueil: "Accueil café",
  atelier: "Atelier pratique",
  bilan: "Bilan collectif",
};

const RANKING_BASE_POINTS = { accueil: 7, atelier: 6, bilan: 6 };

const RATING_BASE = { 1: 1, 2: 2, 3: 4, 4: 11, 5: 13 };

const QUIZ_OPTIONS = [
  { id: "lyon", label: "Lyon", count: 8 },
  { id: "nantes", label: "Nantes", count: 14 },
  { id: "lille", label: "Lille", count: 6 },
];

const CLOUD_TERMS = [
  { term: "convivialite", displayText: "Convivialité", count: 14, status: "APPROVED" },
  { term: "musique", displayText: "Musique", count: 11, status: "APPROVED" },
  { term: "equipe", displayText: "Équipe", count: 9, status: "APPROVED" },
  { term: "idees", displayText: "Idées", count: 7, status: "APPROVED" },
  { term: "rire", displayText: "Rire", count: 5, status: "APPROVED" },
];

const RATING_OPTIONS = ratingScaleLabels("1_5").map((label) => ({ id: String(label), label: String(label) }));

/**
 * Démo interactive sans API — expérience participant.
 * `/join/demo` et `/p/demo` partagent le même parcours de découverte.
 *
 * @param {{ variant?: "hub" | "poll" }} [props]
 */
export function JoinDemoExperience({ variant = "hub" } = {}) {
  const isPollVariant = variant === "poll";
  const [familyId, setFamilyId] = useState(JOIN_DEMO_DEFAULT_FAMILY);
  const [activityId, setActivityId] = useState(JOIN_DEMO_DEFAULT_ACTIVITY);
  const familyRefs = useRef([]);
  const demoPath = isPollVariant ? "/p/demo" : "/join/demo";
  const demoUrl = useSyncExternalStore(
    () => () => {},
    () => `${window.location.origin}${demoPath}`,
    () => "",
  );

  const family = JOIN_DEMO_FAMILIES.find((item) => item.id === familyId) || JOIN_DEMO_FAMILIES[0];

  function selectFamily(nextId, focus = false) {
    const next = JOIN_DEMO_FAMILIES.find((item) => item.id === nextId);
    if (!next) return;
    setFamilyId(next.id);
    setActivityId(next.activities[0].id);
    if (focus) {
      const index = JOIN_DEMO_FAMILIES.findIndex((item) => item.id === next.id);
      familyRefs.current[index]?.focus();
    }
  }

  function onFamilyKeyDown(event, index) {
    const last = JOIN_DEMO_FAMILIES.length - 1;
    let nextIndex = null;
    if (event.key === "ArrowRight" || event.key === "ArrowDown") nextIndex = index === last ? 0 : index + 1;
    else if (event.key === "ArrowLeft" || event.key === "ArrowUp") nextIndex = index === 0 ? last : index - 1;
    else if (event.key === "Home") nextIndex = 0;
    else if (event.key === "End") nextIndex = last;
    if (nextIndex == null) return;
    event.preventDefault();
    selectFamily(JOIN_DEMO_FAMILIES[nextIndex].id, true);
  }

  function selectActivity(nextId) {
    setActivityId(nextId);
    setFamilyId(familyIdForActivity(nextId));
  }

  return (
    <main className="join-demo-page">
      <style>{`
        .join-demo-page {
          min-height: 100vh;
          color: #0f172a;
          background:
            radial-gradient(720px 280px at 12% -8%, rgba(124, 58, 237, 0.14), transparent 60%),
            radial-gradient(640px 260px at 92% 8%, rgba(167, 139, 250, 0.16), transparent 58%),
            linear-gradient(180deg, #faf8ff 0%, #ffffff 42%, #f8fafc 100%);
          font-family: system-ui, "Segoe UI", Roboto, "Helvetica Neue", sans-serif;
        }
        .join-demo-shell {
          width: min(1120px, calc(100% - 2rem));
          margin: 0 auto;
          padding: 1.1rem 0 3rem;
        }
        .join-demo-top {
          display: flex;
          justify-content: space-between;
          gap: 1rem;
          align-items: center;
          margin-bottom: 1.4rem;
        }
        .join-demo-brand {
          display: inline-flex;
          align-items: center;
          text-decoration: none;
        }
        .join-demo-brand img {
          height: 2rem;
          width: auto;
          display: block;
        }
        @media (max-width: 640px) {
          .join-demo-brand img { height: 1.7rem; }
        }
        .join-demo-back {
          color: #5b21b6;
          font-weight: 700;
          text-decoration: none;
        }
        .join-demo-back:focus-visible,
        .join-demo-brand:focus-visible,
        .join-demo-family:focus-visible,
        .join-demo-activity:focus-visible,
        .join-demo-choice:focus-visible,
        .join-demo-primary:focus-visible,
        .join-demo-secondary:focus-visible,
        .join-demo-page a:focus-visible,
        .join-demo-page button:focus-visible {
          outline: 2px solid #7c3aed;
          outline-offset: 3px;
        }
        .join-demo-kicker {
          margin: 0 0 0.45rem;
          color: #7c3aed;
          font-size: 0.75rem;
          font-weight: 800;
          letter-spacing: 0.08em;
          text-transform: uppercase;
        }
        .join-demo-title {
          margin: 0;
          font-size: clamp(1.7rem, 4vw, 2.45rem);
          line-height: 1.12;
          letter-spacing: -0.035em;
        }
        .join-demo-lead {
          margin: 0.7rem 0 0;
          max-width: 62ch;
          color: #475569;
          line-height: 1.55;
        }
        .join-demo-note {
          display: inline-flex;
          margin-top: 0.9rem;
          padding: 0.35rem 0.7rem;
          border-radius: 999px;
          border: 1px solid #ddd6fe;
          background: #fff;
          color: #5b21b6;
          font-size: 0.82rem;
          font-weight: 700;
        }
        .join-demo-families,
        .join-demo-activities {
          display: flex;
          flex-wrap: wrap;
          gap: 0.5rem;
        }
        .join-demo-families { margin: 1.35rem 0 0.7rem; }
        .join-demo-family,
        .join-demo-activity,
        .join-demo-choice,
        .join-demo-primary,
        .join-demo-secondary {
          font: inherit;
          cursor: pointer;
        }
        .join-demo-family,
        .join-demo-activity {
          border-radius: 999px;
          border: 1px solid #ddd6fe;
          background: #fff;
          color: #4c1d95;
          font-weight: 750;
          padding: 0.5rem 0.85rem;
        }
        .join-demo-family[aria-selected="true"],
        .join-demo-activity[aria-pressed="true"] {
          background: #7c3aed;
          border-color: #7c3aed;
          color: #fff;
        }
        .join-demo-layout {
          display: grid;
          gap: 1rem;
          margin-top: 1rem;
        }
        @media (min-width: 900px) {
          .join-demo-layout {
            grid-template-columns: minmax(0, 1fr) 250px;
            align-items: start;
          }
        }
        .join-demo-card,
        .join-demo-side,
        .join-demo-cta {
          background: rgba(255, 255, 255, 0.94);
          border: 1px solid #ddd6fe;
          border-radius: 22px;
          box-shadow: 0 16px 36px rgba(76, 29, 149, 0.08);
        }
        .join-demo-card { padding: 1.15rem 1.15rem 1.25rem; }
        .join-demo-side { padding: 1rem; text-align: center; }
        .join-demo-cta {
          margin-top: 1rem;
          padding: 1.1rem 1.15rem;
          text-align: center;
        }
        .join-demo-question {
          margin: 0.35rem 0 0.85rem;
          font-size: 1.15rem;
          line-height: 1.35;
        }
        .join-demo-help {
          margin: 0 0 0.9rem;
          color: #475569;
          line-height: 1.5;
        }
        .join-demo-choice {
          width: 100%;
          display: flex;
          align-items: center;
          gap: 0.65rem;
          text-align: left;
          margin-bottom: 0.5rem;
          padding: 0.8rem 0.9rem;
          border-radius: 14px;
          border: 1px solid #e2e8f0;
          background: #f8fafc;
          color: #334155;
          font-weight: 700;
        }
        .join-demo-choice[aria-pressed="true"] {
          border: 2px solid #7c3aed;
          background: #f5f3ff;
          color: #5b21b6;
        }
        .join-demo-primary {
          margin-top: 0.85rem;
          min-height: 46px;
          padding: 0.7rem 1.1rem;
          border: 0;
          border-radius: 14px;
          background: linear-gradient(180deg, #8b5cf6, #7c3aed);
          color: #fff;
          font-weight: 800;
        }
        .join-demo-primary:disabled {
          background: #cbd5e1;
          cursor: not-allowed;
        }
        .join-demo-secondary {
          margin-top: 0.75rem;
          min-height: 42px;
          padding: 0.55rem 0.95rem;
          border-radius: 12px;
          border: 1px solid #ddd6fe;
          background: #fff;
          color: #5b21b6;
          font-weight: 750;
        }
        .join-demo-bars { display: grid; gap: 0.7rem; }
        .join-demo-bar-track {
          height: 10px;
          border-radius: 999px;
          background: rgba(15, 23, 42, 0.08);
          overflow: hidden;
        }
        .join-demo-bar-fill {
          height: 100%;
          border-radius: 999px;
          background: linear-gradient(90deg, #7c3aed, #a78bfa);
          transition: width 0.8s cubic-bezier(0.22, 1, 0.36, 1);
        }
        @media (prefers-reduced-motion: reduce) {
          .join-demo-bar-fill { transition: none; }
        }
        .join-demo-fictional {
          display: grid;
          gap: 0.55rem;
          margin-top: 0.4rem;
        }
        .join-demo-fictional label {
          display: grid;
          gap: 0.25rem;
          font-size: 0.86rem;
          font-weight: 700;
          color: #334155;
        }
        .join-demo-fictional input {
          min-height: 42px;
          border-radius: 12px;
          border: 1px solid #ddd6fe;
          padding: 0.55rem 0.75rem;
          background: #f8fafc;
          color: #0f172a;
          font: inherit;
        }
        .join-demo-timer {
          margin: 0 0 0.7rem;
          font-weight: 800;
          color: #6d28d9;
        }
        .join-demo-url {
          margin: 0.7rem 0 0;
          color: #475569;
          font-size: 0.78rem;
          line-height: 1.4;
          overflow-wrap: anywhere;
        }
      `}</style>

      <div className="join-demo-shell">
        <div className="join-demo-top">
          <Link href="/" className="join-demo-brand" aria-label="AVOTE, retour à l’accueil">
            <img src="/avote-wordmark.png" alt="AVOTE" />
          </Link>
          <Link href="/" className="join-demo-back">
            ← Accueil
          </Link>
        </div>

        <p className="join-demo-kicker">Démonstration interactive</p>
        <h1 className="join-demo-title">{JOIN_DEMO_TITLE}</h1>
        <p className="join-demo-lead">
          Choisissez une expérience, participez comme votre public, puis découvrez un résultat fictif.
          Aucun compte, aucune installation, rien n’est enregistré.
        </p>
        <p className="join-demo-note">Démonstration fictive — aucune donnée réelle</p>

        <div className="join-demo-families" role="tablist" aria-label="Familles d’expériences">
          {JOIN_DEMO_FAMILIES.map((item, index) => {
            const selected = item.id === familyId;
            return (
              <button
                key={item.id}
                ref={(node) => {
                  familyRefs.current[index] = node;
                }}
                type="button"
                role="tab"
                aria-selected={selected}
                tabIndex={selected ? 0 : -1}
                className="join-demo-family"
                onClick={() => selectFamily(item.id)}
                onKeyDown={(event) => onFamilyKeyDown(event, index)}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        <div className="join-demo-activities" aria-label="Expériences de la famille">
          {family.activities.map((activity) => (
            <button
              key={activity.id}
              type="button"
              className="join-demo-activity"
              aria-pressed={activity.id === activityId}
              onClick={() => selectActivity(activity.id)}
            >
              {activity.label}
            </button>
          ))}
        </div>

        <div className="join-demo-layout">
          <section className="join-demo-card" role="tabpanel" aria-live="polite" aria-label={family.label}>
            <ActivityStage key={activityId} activityId={activityId} />
          </section>

          <aside className="join-demo-side">
            <p className="join-demo-kicker">Accès mobile</p>
            <p className="join-demo-help">
              Scannez ce code pour ouvrir la même démonstration sur un téléphone.
            </p>
            <div style={{ display: "inline-block", padding: "0.45rem", borderRadius: 12, background: "#fff", lineHeight: 0 }}>
              {demoUrl ? (
                <QRCodeSVG
                  value={demoUrl}
                  size={148}
                  level="M"
                  includeMargin
                  title="Ouvrir la démonstration AVOTE"
                  fgColor="#0f172a"
                  bgColor="#ffffff"
                />
              ) : (
                <div style={{ width: 148, height: 148 }} />
              )}
            </div>
            <p className="join-demo-url">{demoUrl || "Préparation du lien…"}</p>
          </aside>
        </div>

        <div className="join-demo-cta">
          <p style={{ margin: "0 0 0.8rem", fontWeight: 800 }}>Prêt à proposer cela à votre public ?</p>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "0.65rem", justifyContent: "center" }}>
            <CreateEventCta
              className="join-demo-primary"
              style={{
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                textDecoration: "none",
                marginTop: 0,
              }}
            >
              Créer mon événement gratuitement
            </CreateEventCta>
            <Link
              href="/"
              className="join-demo-secondary"
              style={{
                display: "inline-flex",
                alignItems: "center",
                textDecoration: "none",
                marginTop: 0,
              }}
            >
              Retour à l’accueil
            </Link>
          </div>
        </div>
      </div>
    </main>
  );
}

function ActivityStage({ activityId }) {
  if (activityId === "single") return <SingleActivity />;
  if (activityId === "multiple") return <MultipleActivity />;
  if (activityId === "ranking") return <RankingActivity />;
  if (activityId === "rating") return <RatingActivity />;
  if (activityId === "open") return <OpenActivity />;
  if (activityId === "cloud") return <CloudActivity />;
  if (activityId === "quiz") return <QuizActivity />;
  if (activityId === "lead") return <LeadActivity kind="lead" />;
  if (activityId === "contest") return <LeadActivity kind="contest" />;
  return <AdvancedActivity activityId={activityId} />;
}

function ResultHeader({ children }) {
  return (
    <>
      <p className="join-demo-kicker">Résultat fictif</p>
      <div className="join-demo-help">{children}</div>
    </>
  );
}

function ChoiceBars({ rows, mineIds }) {
  const mine = new Set(mineIds);
  return (
    <div className="join-demo-bars">
      {rows.map((row) => (
        <div key={row.id}>
          <div style={{ display: "flex", justifyContent: "space-between", gap: "0.75rem", fontWeight: 750 }}>
            <span>
              {row.label}
              {mine.has(row.id) ? " · Votre choix" : ""}
            </span>
            <span>{row.percent} %</span>
          </div>
          <div className="join-demo-bar-track" aria-hidden>
            <div className="join-demo-bar-fill" style={{ width: `${row.percent}%` }} />
          </div>
        </div>
      ))}
    </div>
  );
}

function SingleActivity() {
  const [selected, setSelected] = useState(null);
  const [done, setDone] = useState(false);
  const rows = useMemo(() => addChoiceVotes(SINGLE_OPTIONS, selected), [selected]);
  if (done) {
    return (
      <div>
        <ResultHeader>Votre réponse est ajoutée à un exemple fictif, comme sur l’accueil.</ResultHeader>
        <ChoiceBars rows={rows} mineIds={selected ? [selected] : []} />
        <RestartButton onClick={() => { setSelected(null); setDone(false); }} />
      </div>
    );
  }
  return (
    <div>
      <p className="join-demo-kicker">Choix unique · Exemple de l’accueil</p>
      <h2 className="join-demo-question">Quelle animation préférez-vous ?</h2>
      <p className="join-demo-help">Une seule réponse. Le résultat ci-dessous restera fictif.</p>
      {SINGLE_OPTIONS.map((option) => (
        <button
          key={option.id}
          type="button"
          className="join-demo-choice"
          aria-pressed={selected === option.id}
          onClick={() => setSelected(option.id)}
        >
          {option.label}
        </button>
      ))}
      <button type="button" className="join-demo-primary" disabled={!selected} onClick={() => setDone(true)}>
        Valider mon choix
      </button>
    </div>
  );
}

function MultipleActivity() {
  const [selected, setSelected] = useState([]);
  const [done, setDone] = useState(false);
  const rows = useMemo(() => addChoiceVotes(MULTI_OPTIONS, selected), [selected]);
  function toggle(id) {
    setSelected((current) => (current.includes(id) ? current.filter((item) => item !== id) : [...current, id]));
  }
  if (done) {
    return (
      <div>
        <ResultHeader>Vos choix sont ajoutés à un exemple fictif de soirée.</ResultHeader>
        <ChoiceBars rows={rows} mineIds={selected} />
        <RestartButton onClick={() => { setSelected([]); setDone(false); }} />
      </div>
    );
  }
  return (
    <div>
      <p className="join-demo-kicker">Choix multiple · Fête entre amis</p>
      <h2 className="join-demo-question">Quelles animations garder pour la soirée ?</h2>
      <p className="join-demo-help">Plusieurs réponses sont possibles.</p>
      {MULTI_OPTIONS.map((option) => (
        <button
          key={option.id}
          type="button"
          className="join-demo-choice"
          aria-pressed={selected.includes(option.id)}
          onClick={() => toggle(option.id)}
        >
          {option.label}
        </button>
      ))}
      <button type="button" className="join-demo-primary" disabled={selected.length === 0} onClick={() => setDone(true)}>
        Valider mes choix
      </button>
    </div>
  );
}

function RankingActivity() {
  const [order, setOrder] = useState(null);
  const results = useMemo(
    () => buildRankingResults(order || [], RANKING_BASE_POINTS, RANKING_LABELS),
    [order],
  );
  if (order) {
    return (
      <div>
        <ResultHeader>Votre classement est ajouté à un exemple fictif de séminaire.</ResultHeader>
        <RankingResultsBlock results={results} />
        <RestartButton onClick={() => setOrder(null)} />
      </div>
    );
  }
  return (
    <div>
      <p className="join-demo-kicker">Classement · Séminaire d’équipe</p>
      <h2 className="join-demo-question">Classez les temps forts de l’après-midi.</h2>
      <RankingBallot
        pollId="join-demo-ranking"
        options={RANKING_OPTIONS}
        sessionId="join-demo"
        shuffle={false}
        onConfirm={setOrder}
      />
    </div>
  );
}

function RatingActivity() {
  const [selected, setSelected] = useState(null);
  const [done, setDone] = useState(false);
  const results = useMemo(
    () => buildRatingResults(RATING_BASE, selected ? Number(selected) : null),
    [selected],
  );
  if (done) {
    return (
      <div>
        <ResultHeader>Votre note est ajoutée à un exemple fictif de satisfaction.</ResultHeader>
        <RatingResultsBlock results={results} />
        <RestartButton onClick={() => { setSelected(null); setDone(false); }} />
      </div>
    );
  }
  return (
    <div>
      <p className="join-demo-kicker">Échelle · Réunion d’équipe</p>
      <h2 className="join-demo-question">Cette organisation de la journée vous convient-elle ?</h2>
      <RatingScaleBallot
        options={RATING_OPTIONS}
        minLabel="Pas du tout"
        maxLabel="Tout à fait"
        selectedOptionId={selected}
        mutedColor="#475569"
        onSelect={setSelected}
      />
      <button type="button" className="join-demo-primary" disabled={!selected} onClick={() => setDone(true)}>
        Valider ma note
      </button>
    </div>
  );
}

function OpenActivity() {
  const [text, setText] = useState("");
  if (text) {
    return (
      <div>
        <ResultHeader>
          Votre contribution reste dans cette démonstration. Dans un vrai événement, elle serait privée par défaut.
        </ResultHeader>
        <p style={{ margin: 0, padding: "0.85rem 0.95rem", borderRadius: 14, background: "#f5f3ff", fontWeight: 700 }}>
          {text}
        </p>
        <RestartButton onClick={() => setText("")} />
      </div>
    );
  }
  return (
    <div>
      <p className="join-demo-kicker">Texte libre · Réunion associative</p>
      <h2 className="join-demo-question">Quelle idée pour animer la prochaine rencontre ?</h2>
      <OpenContributionBallot
        type="OPEN_TEXT"
        onSubmit={(value) => {
          const next = String(value || "").trim();
          if (next) setText(next);
        }}
      />
    </div>
  );
}

function CloudActivity() {
  const [term, setTerm] = useState("");
  const results = useMemo(() => ({ terms: addWordCloudTerm(CLOUD_TERMS, term) }), [term]);
  if (term) {
    return (
      <div>
        <ResultHeader>Votre mot rejoint un nuage fictif, déjà modéré pour l’exemple.</ResultHeader>
        <WordCloudResultsBlock results={results} />
        <RestartButton onClick={() => setTerm("")} />
      </div>
    );
  }
  return (
    <div>
      <p className="join-demo-kicker">Nuage de mots · Soirée d’équipe</p>
      <h2 className="join-demo-question">Un mot pour décrire cette soirée.</h2>
      <OpenContributionBallot
        type="WORD_CLOUD"
        onSubmit={(value) => {
          const next = String(value || "").trim();
          if (next) setTerm(next);
        }}
      />
    </div>
  );
}

function QuizActivity() {
  const [selected, setSelected] = useState(null);
  const [done, setDone] = useState(false);
  const rows = useMemo(() => addChoiceVotes(QUIZ_OPTIONS, selected), [selected]);
  if (done) {
    return (
      <div>
        <ResultHeader>
          {selected === "nantes"
            ? "Bonne réponse. Nantes était la bonne réponse de cet exemple."
            : "La bonne réponse de cet exemple est Nantes."}
        </ResultHeader>
        <ChoiceBars rows={rows} mineIds={selected ? [selected] : []} />
        <RestartButton onClick={() => { setSelected(null); setDone(false); }} />
      </div>
    );
  }
  return (
    <div>
      <p className="join-demo-kicker">Quiz · Animation d’équipe</p>
      <h2 className="join-demo-question">Quelle ville accueille le prochain séminaire ?</h2>
      {QUIZ_OPTIONS.map((option) => (
        <button
          key={option.id}
          type="button"
          className="join-demo-choice"
          aria-pressed={selected === option.id}
          onClick={() => setSelected(option.id)}
        >
          {option.label}
        </button>
      ))}
      <button type="button" className="join-demo-primary" disabled={!selected} onClick={() => setDone(true)}>
        Valider ma réponse
      </button>
    </div>
  );
}

function LeadActivity({ kind }) {
  const contest = kind === "contest";
  const [answer, setAnswer] = useState(null);
  const [sent, setSent] = useState(false);
  if (sent) {
    return (
      <div>
        <ResultHeader>
          {answer === "yes"
            ? "Les coordonnées fictives ont été prises en compte uniquement dans cette démonstration. Rien n’a été envoyé."
            : "Votre réponse fictive est enregistrée seulement dans cette page."}
        </ResultHeader>
        <RestartButton onClick={() => { setAnswer(null); setSent(false); }} />
      </div>
    );
  }
  return (
    <div>
      <p className="join-demo-kicker">{contest ? "Concours · Fête de fin d’année" : "Formulaire · Rencontre professionnelle"}</p>
      <h2 className="join-demo-question">
        {contest ? "Souhaitez-vous participer au tirage au sort ?" : "Souhaitez-vous être recontacté après la rencontre ?"}
      </h2>
      <button type="button" className="join-demo-choice" aria-pressed={answer === "yes"} onClick={() => setAnswer("yes")}>
        Oui
      </button>
      <button type="button" className="join-demo-choice" aria-pressed={answer === "no"} onClick={() => setAnswer("no")}>
        Non
      </button>
      {answer === "yes" ? (
        <div className="join-demo-fictional">
          <p className="join-demo-help">Coordonnées fictives, non modifiables et non transmises.</p>
          <label>
            Prénom
            <input readOnly value={JOIN_DEMO_FICTIONAL_CONTACT.firstName} />
          </label>
          <label>
            Téléphone
            <input readOnly value={JOIN_DEMO_FICTIONAL_CONTACT.phone} />
          </label>
          <label>
            Email
            <input readOnly value={JOIN_DEMO_FICTIONAL_CONTACT.email} />
          </label>
        </div>
      ) : null}
      <button
        type="button"
        className="join-demo-primary"
        disabled={!answer}
        onClick={() => setSent(true)}
      >
        {answer === "yes" ? "Valider ces coordonnées fictives" : "Valider ma réponse"}
      </button>
    </div>
  );
}

function AdvancedActivity({ activityId }) {
  const mode = advancedModeConfig(activityId);
  const [index, setIndex] = useState(0);
  const [selected, setSelected] = useState(null);
  const [remaining, setRemaining] = useState(JOIN_DEMO_ADVANCED_TIMER_SEC);
  const startedAtRef = useRef(0);
  const [score, setScore] = useState(0);
  const [bonusTotal, setBonusTotal] = useState(0);
  const [done, setDone] = useState(false);
  const [locked, setLocked] = useState(false);
  const [round, setRound] = useState(0);
  const lockedRef = useRef(false);
  const question = JOIN_DEMO_ADVANCED_QUESTIONS[index];
  const submitRef = useRef(() => {});

  function submit(choice, expired = false) {
    if (lockedRef.current || done) return;
    lockedRef.current = true;
    const answer = expired ? null : choice;
    const elapsedMs = Date.now() - startedAtRef.current;
    const scored = scoreAdvancedDemoAnswer({
      playMode: mode.playMode,
      correct: answer === question.correct,
      elapsedMs,
      durationSec: JOIN_DEMO_ADVANCED_TIMER_SEC,
    });
    setLocked(true);
    setScore((value) => value + scored.points);
    setBonusTotal((value) => value + scored.bonus);
    window.setTimeout(() => {
      if (index >= JOIN_DEMO_ADVANCED_QUESTIONS.length - 1) {
        setDone(true);
        setLocked(false);
        lockedRef.current = false;
        return;
      }
      setIndex((value) => value + 1);
      setSelected(null);
      setRemaining(JOIN_DEMO_ADVANCED_TIMER_SEC);
      setLocked(false);
      lockedRef.current = false;
    }, 700);
  }
  useEffect(() => {
    submitRef.current = submit;
  });

  useEffect(() => {
    if (!mode.timer || done) return undefined;
    const started = Date.now();
    startedAtRef.current = started;
    const timer = window.setInterval(() => {
      const left = Math.max(0, JOIN_DEMO_ADVANCED_TIMER_SEC - Math.floor((Date.now() - started) / 1000));
      setRemaining(left);
      if (left <= 0) {
        window.clearInterval(timer);
        submitRef.current(null, true);
      }
    }, 200);
    return () => window.clearInterval(timer);
  }, [mode.timer, done, index, round]);

  function restart() {
    setIndex(0);
    setSelected(null);
    setRemaining(JOIN_DEMO_ADVANCED_TIMER_SEC);
    startedAtRef.current = Date.now();
    setScore(0);
    setBonusTotal(0);
    setDone(false);
    setLocked(false);
    lockedRef.current = false;
    setRound((value) => value + 1);
  }

  if (done) {
    return (
      <div>
        <ResultHeader>
          Score fictif du mode {mode.label} : {score} point{score > 1 ? "s" : ""}
          {mode.speedBonus ? `, dont ${bonusTotal} de bonus de rapidité` : ""}.
        </ResultHeader>
        <RestartButton onClick={restart} />
      </div>
    );
  }

  return (
    <div>
      <p className="join-demo-kicker">Quiz avancé · {mode.label}</p>
      <h2 className="join-demo-question">{question.prompt}</h2>
      <p className="join-demo-help">
        Question {index + 1} sur {JOIN_DEMO_ADVANCED_QUESTIONS.length}.
        {mode.timer ? " Répondez avant la fin du chronomètre." : " Sans chronomètre."}
        {mode.speedBonus ? " Une bonne réponse rapide ajoute un bonus." : ""}
      </p>
      {mode.timer ? <p className="join-demo-timer">Temps restant : {remaining} s</p> : null}
      {question.options.map((option) => (
        <button
          key={option}
          type="button"
          className="join-demo-choice"
          aria-pressed={selected === option}
          disabled={locked}
          onClick={() => setSelected(option)}
        >
          {option}
        </button>
      ))}
      <button
        type="button"
        className="join-demo-primary"
        disabled={!selected || locked}
        onClick={() => submit(selected)}
      >
        Valider ma réponse
      </button>
    </div>
  );
}

function RestartButton({ onClick }) {
  return (
    <button type="button" className="join-demo-secondary" onClick={onClick}>
      Recommencer cette expérience
    </button>
  );
}
