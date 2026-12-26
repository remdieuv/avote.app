"use client";

import { useId, useRef, useState } from "react";
import { QuestionTypeIcon } from "@/components/question-editor/QuestionTypeIcon";
import { RatingScaleBallot } from "@/components/participant/RatingScaleBallot";
import { RankingBallot } from "@/components/participant/RankingBallot";
import { OpenContributionBallot } from "@/components/participant/OpenContributionBallot";
import { FormRenderer } from "@/components/forms/FormRenderer";
import { RatingResultsBlock, RankingResultsBlock } from "@/components/results/LotAResults";
import { WordCloudResultsBlock } from "@/components/results/LotBResults";
import { buildFormDefinitionFromTemplate } from "@/lib/forms/formTemplates";
import { ratingScaleLabels } from "@/lib/ratingRanking";
import {
  HOME_PARTICIPANT_DEFAULT_TAB,
  HOME_PARTICIPANT_TABS,
  HOME_RANKING_RESULTS,
  HOME_RATING_RESULTS,
  HOME_WORD_CLOUD_RESULTS,
} from "@/lib/homeParticipantExperiences";

const CONTACT_FORM = buildFormDefinitionFromTemplate("contact");
const CONTEST_FORM = buildFormDefinitionFromTemplate("contest");
const RATING_OPTIONS = ratingScaleLabels("1_5").map((label) => ({ id: `note-${label}`, label }));
const RANKING_OPTIONS = [
  { id: "atelier", label: "Atelier cuisine" },
  { id: "visite", label: "Visite du quartier" },
  { id: "quiz", label: "Quiz d’équipe" },
];

const cardStyle = {
  borderRadius: "16px",
  border: "1px solid #ddd6fe",
  background: "#fff",
  padding: "1.05rem 1.1rem 1.15rem",
  boxShadow: "0 14px 32px rgba(91, 33, 182, 0.08)",
  minWidth: 0,
  display: "flex",
  flexDirection: "column",
  gap: "0.7rem",
};

const questionStyle = {
  margin: 0,
  fontSize: "0.9rem",
  fontWeight: 650,
  color: "#334155",
  lineHeight: 1.4,
};

function Chip({ children, tone = "violet" }) {
  const palette =
    tone === "green"
      ? { border: "#86efac", background: "#ecfdf5", color: "#166534" }
      : tone === "slate"
        ? { border: "#e2e8f0", background: "#f8fafc", color: "#475569" }
        : { border: "#c4b5fd", background: "#f5f3ff", color: "#6d28d9" };
  return (
    <span
      style={{
        fontSize: "0.65rem",
        fontWeight: 800,
        letterSpacing: "0.06em",
        textTransform: "uppercase",
        padding: "0.16rem 0.42rem",
        borderRadius: "999px",
        border: `1px solid ${palette.border}`,
        background: palette.background,
        color: palette.color,
      }}
    >
      {children}
    </span>
  );
}

function CardHead({ iconType, kicker, title, modes }) {
  return (
    <div style={{ display: "grid", gap: "0.45rem" }}>
      <div style={{ display: "flex", alignItems: "center", gap: "0.45rem", flexWrap: "wrap" }}>
        <span style={{ color: "#6d28d9", display: "inline-flex" }} aria-hidden>
          <QuestionTypeIcon type={iconType} />
        </span>
        <Chip>{kicker}</Chip>
        <Chip tone="slate">Exemple fictif</Chip>
      </div>
      <h3 style={{ margin: 0, fontSize: "1.02rem", fontWeight: 750, color: "#0f172a" }}>{title}</h3>
      <p style={{ margin: 0, fontSize: "0.78rem", color: "#475569", lineHeight: 1.4 }}>{modes}</p>
    </div>
  );
}

function ChoiceList({ options, selectedIndex, multiple = false, correctIndex = null }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "0.4rem" }}>
      {options.map((opt, idx) => {
        const selected = multiple ? idx === 0 || idx === 2 : idx === selectedIndex;
        const correct = correctIndex != null && idx === correctIndex;
        return (
          <div
            key={opt}
            style={{
              display: "flex",
              alignItems: "center",
              gap: "0.5rem",
              padding: "0.48rem 0.6rem",
              borderRadius: "10px",
              border: correct
                ? "2px solid #16a34a"
                : selected
                  ? "2px solid #7c3aed"
                  : "1px solid #e2e8f0",
              background: correct ? "#f0fdf4" : selected ? "#f5f3ff" : "#f8fafc",
              color: correct ? "#166534" : selected ? "#5b21b6" : "#475569",
              fontSize: "0.82rem",
              fontWeight: selected || correct ? 700 : 600,
            }}
          >
            <span
              aria-hidden
              style={{
                width: 14,
                height: 14,
                borderRadius: multiple ? 4 : 999,
                border: `2px solid ${correct ? "#16a34a" : selected ? "#7c3aed" : "#cbd5e1"}`,
                background: selected || correct ? (correct ? "#16a34a" : "#7c3aed") : "#fff",
                flexShrink: 0,
              }}
            />
            <span>{opt}</span>
            {correct ? <em style={{ marginLeft: "auto", fontStyle: "normal", fontSize: "0.72rem" }}>Bonne réponse</em> : null}
          </div>
        );
      })}
    </div>
  );
}

function ResultBars({ rows }) {
  return (
    <div style={{ display: "grid", gap: "0.4rem" }}>
      {rows.map((row) => (
        <div key={row.label}>
          <div style={{ display: "flex", justifyContent: "space-between", gap: "0.5rem", fontSize: "0.78rem", color: "#334155" }}>
            <span>{row.label}</span>
            <strong>{row.pct} %</strong>
          </div>
          <div style={{ height: 7, borderRadius: 999, background: "rgba(15, 23, 42, 0.08)", overflow: "hidden", marginTop: 4 }}>
            <div style={{ width: `${row.pct}%`, height: "100%", background: "#7c3aed" }} />
          </div>
        </div>
      ))}
    </div>
  );
}

function VotePanel() {
  return (
    <div className="home-participant-grid home-participant-grid-4">
      <article style={cardStyle} data-preview="choix-unique">
        <CardHead
          iconType="SINGLE_CHOICE"
          kicker="Choix unique"
          title="Anniversaire de Léa"
          modes="Live animé et Libre-service"
        />
        <p style={questionStyle}>Quel dessert servir après le gâteau ?</p>
        <ChoiceList options={["Tarte aux fruits", "Mousse au chocolat", "Salade de fruits"]} selectedIndex={1} />
        <ResultBars
          rows={[
            { label: "Mousse au chocolat", pct: 52 },
            { label: "Tarte aux fruits", pct: 31 },
            { label: "Salade de fruits", pct: 17 },
          ]}
        />
      </article>

      <article style={cardStyle} data-preview="choix-multiple">
        <CardHead
          iconType="MULTIPLE_CHOICE"
          kicker="Choix multiple"
          title="Fête entre amis"
          modes="Live animé et Libre-service"
        />
        <p style={questionStyle}>Quelles animations garder pour la soirée ?</p>
        <ChoiceList
          multiple
          options={["Karaoké", "Jeux de société", "Playlist dansante"]}
          selectedIndex={0}
        />
        <ResultBars
          rows={[
            { label: "Karaoké", pct: 64 },
            { label: "Playlist dansante", pct: 51 },
            { label: "Jeux de société", pct: 33 },
          ]}
        />
      </article>

      <article style={cardStyle} data-preview="classement">
        <CardHead
          iconType="RANKING"
          kicker="Classement par préférence"
          title="Séminaire d’équipe"
          modes="Live animé et Libre-service"
        />
        <p style={questionStyle}>Classez les ateliers de l’après-midi.</p>
        <RankingBallot
          pollId="home-preview-ranking"
          options={RANKING_OPTIONS}
          sessionId="home-preview"
          shuffle={false}
          disabled
          preview
        />
        <RankingResultsBlock results={HOME_RANKING_RESULTS} />
      </article>

      <article style={cardStyle} data-preview="echelle">
        <CardHead
          iconType="RATING"
          kicker="Échelle de notation"
          title="Consultation des habitants"
          modes="Live animé et Libre-service"
        />
        <p style={questionStyle}>Cette proposition de jardin partagé vous convient-elle ?</p>
        <RatingScaleBallot
          options={RATING_OPTIONS}
          minLabel="Pas du tout"
          maxLabel="Tout à fait"
          selectedOptionId="note-4"
          disabled
          mutedColor="#475569"
        />
        <RatingResultsBlock results={HOME_RATING_RESULTS} />
      </article>
    </div>
  );
}

function ExpressPanel() {
  return (
    <div className="home-participant-grid home-participant-grid-2">
      <article style={cardStyle} data-preview="texte-libre">
        <CardHead
          iconType="OPEN_TEXT"
          kicker="Texte libre"
          title="Réunion de quartier"
          modes="Live animé et Libre-service"
        />
        <p style={questionStyle}>Quelle idée pour animer la place cet été ?</p>
        <OpenContributionBallot type="OPEN_TEXT" disabled onSubmit={() => {}} />
        <p style={{ margin: 0, fontSize: "0.78rem", color: "#475569", lineHeight: 1.45 }}>
          La contribution reste privée par défaut. Une publication publique n’affiche que les textes approuvés.
        </p>
      </article>

      <article style={cardStyle} data-preview="nuage">
        <CardHead
          iconType="WORD_CLOUD"
          kicker="Nuage de mots"
          title="Soirée d’anniversaire"
          modes="Disponible en Live animé"
        />
        <p style={questionStyle}>Un mot pour décrire cette soirée.</p>
        <OpenContributionBallot type="WORD_CLOUD" disabled onSubmit={() => {}} />
        <p style={{ margin: 0, fontSize: "0.78rem", fontWeight: 700, color: "#334155" }}>
          Résultat fictif après modération
        </p>
        <WordCloudResultsBlock results={HOME_WORD_CLOUD_RESULTS} />
      </article>
    </div>
  );
}

function AnimatePanel() {
  return (
    <div className="home-participant-grid home-participant-grid-3">
      <article style={{ ...cardStyle, borderColor: "#bbf7d0", boxShadow: "0 14px 32px rgba(22, 163, 74, 0.08)" }} data-preview="quiz">
        <CardHead
          iconType="QUIZ"
          kicker="Quiz"
          title="Animation d’équipe"
          modes="Live animé et Libre-service"
        />
        <p style={questionStyle}>Quelle ville accueille le prochain séminaire ?</p>
        <ChoiceList options={["Lyon", "Nantes", "Lille"]} selectedIndex={0} correctIndex={0} />
        <p style={{ margin: 0, fontSize: "0.78rem", color: "#475569", lineHeight: 1.45 }}>
          Après révélation, la bonne réponse apparaît en vert.
        </p>
      </article>

      <article style={cardStyle} data-preview="contact">
        <CardHead
          iconType="LEAD"
          kicker="Formulaire de contact"
          title="Rencontre professionnelle"
          modes="Live animé et Libre-service"
        />
        <p style={questionStyle}>Souhaitez-vous être recontacté après la rencontre ?</p>
        <ChoiceList options={["Oui", "Non"]} selectedIndex={0} />
        <FormRenderer
          definition={CONTACT_FORM}
          preview
          pollKind="LEAD"
          showTitle
          showRgpdInfo={false}
          mutedColor="#475569"
        />
      </article>

      <article style={cardStyle} data-preview="concours">
        <CardHead
          iconType="CONTEST_ENTRY"
          kicker="Concours"
          title="Fête de fin d’année"
          modes="Disponible en Live animé"
        />
        <p style={questionStyle}>Souhaitez-vous participer au tirage au sort ?</p>
        <ChoiceList options={["Oui", "Non"]} selectedIndex={0} />
        <FormRenderer
          definition={CONTEST_FORM}
          preview
          pollKind="CONTEST_ENTRY"
          showTitle
          showRgpdInfo={false}
          mutedColor="#475569"
        />
        <p style={{ margin: 0, fontSize: "0.78rem", color: "#475569", lineHeight: 1.45 }}>
          Après le vote « Oui », le participant devient éligible au tirage.
        </p>
      </article>
    </div>
  );
}

function AdvancedModeCard({ mode, title, eventTitle, question, detail, score }) {
  return (
    <article style={cardStyle} data-preview={`quiz-avance-${mode}`}>
      <CardHead iconType="QUIZ" kicker={title} title={eventTitle} modes="Jeu disponible en Libre-service" />
      <p style={questionStyle}>{question}</p>
      <p style={{ margin: 0, fontSize: "0.78rem", color: "#475569" }}>{detail}</p>
      <ChoiceList options={["8", "12", "16"]} selectedIndex={1} />
      <div
        style={{
          borderRadius: 12,
          border: "1px solid #e2e8f0",
          background: "#fafafa",
          padding: "0.7rem 0.8rem",
        }}
      >
        <p style={{ margin: 0, fontSize: "0.82rem", fontWeight: 750, color: "#0f172a" }}>Résultat fictif</p>
        <p style={{ margin: "0.25rem 0 0", fontSize: "0.8rem", color: "#334155" }}>{score}</p>
      </div>
    </article>
  );
}

function AdvancedPanel() {
  return (
    <div style={{ display: "grid", gap: "0.9rem" }}>
      <p style={{ margin: 0, textAlign: "center", fontSize: "0.86rem", color: "#475569", lineHeight: 1.5 }}>
        Le Quiz avancé se joue en Libre-service : le participant enchaîne les questions, puis voit son score selon la correction choisie.
      </p>
      <div className="home-participant-grid home-participant-grid-3">
        <AdvancedModeCard
          mode="connaissances"
          title="Connaissances"
          eventTitle="Anniversaire de Léa"
          question="Combien de parts prévoir pour le gâteau d’anniversaire ?"
          detail="Sans chronomètre. Seule une réponse entièrement juste rapporte des points."
          score="Score : 300 / 400 · 3 bonnes réponses"
        />
        <AdvancedModeCard
          mode="chrono"
          title="Défi chronométré"
          eventTitle="Fête entre amis"
          question="Combien d’invités ont confirmé leur venue ?"
          detail="Réponse avant la fin du chronomètre, sans bonus de rapidité."
          score="Score : 200 / 400 · temps écoulé sur une question"
        />
        <AdvancedModeCard
          mode="competition"
          title="Compétition"
          eventTitle="Soirée d’animation"
          question="Combien d’équipes participent au quiz de la soirée ?"
          detail="Chronomètre et bonus de rapidité, jusqu’à 50 % des points de la question."
          score="Score : 428 points, bonus de rapidité inclus"
        />
      </div>
    </div>
  );
}

export function HomeParticipantExperiences({ style }) {
  const [tab, setTab] = useState(HOME_PARTICIPANT_DEFAULT_TAB);
  const baseId = useId();
  const tabRefs = useRef([]);

  function selectTab(nextId, focus = false) {
    const nextIndex = HOME_PARTICIPANT_TABS.findIndex((item) => item.id === nextId);
    if (nextIndex < 0) return;
    setTab(nextId);
    if (focus) tabRefs.current[nextIndex]?.focus();
  }

  function onTabKeyDown(event, index) {
    const last = HOME_PARTICIPANT_TABS.length - 1;
    let nextIndex = null;
    if (event.key === "ArrowRight" || event.key === "ArrowDown") {
      nextIndex = index === last ? 0 : index + 1;
    } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
      nextIndex = index === 0 ? last : index - 1;
    } else if (event.key === "Home") {
      nextIndex = 0;
    } else if (event.key === "End") {
      nextIndex = last;
    }
    if (nextIndex == null) return;
    event.preventDefault();
    selectTab(HOME_PARTICIPANT_TABS[nextIndex].id, true);
  }

  return (
    <section
      aria-labelledby="landing-proof-heading"
      data-testid="home-participant-experiences"
      style={style}
    >
      <style>{`
        .home-participant-tabs {
          display: flex;
          flex-wrap: wrap;
          justify-content: center;
          gap: 0.5rem;
          margin: 0 auto 1.15rem;
          max-width: 980px;
        }
        .home-participant-tab {
          appearance: none;
          border: 1px solid #ddd6fe;
          background: #fff;
          color: #4c1d95;
          border-radius: 999px;
          padding: 0.48rem 0.85rem;
          font: inherit;
          font-size: 0.86rem;
          font-weight: 700;
          cursor: pointer;
        }
        .home-participant-tab[aria-selected="true"] {
          background: #7c3aed;
          border-color: #7c3aed;
          color: #fff;
        }
        .home-participant-tab:focus-visible {
          outline: 2px solid #7c3aed;
          outline-offset: 3px;
        }
        .home-participant-tab[aria-selected="true"]:focus-visible {
          outline-color: #4c1d95;
          box-shadow: 0 0 0 2px #fff, 0 0 0 4px #7c3aed;
        }
        .home-participant-experiences [data-count] {
          color: #475569 !important;
        }
        .home-participant-experiences [role="tabpanel"]:focus-visible {
          outline: 2px solid #7c3aed;
          outline-offset: 4px;
        }
        .home-participant-grid {
          display: grid;
          gap: 1rem;
          align-items: start;
        }
        .home-participant-grid-4,
        .home-participant-grid-2,
        .home-participant-grid-3 {
          grid-template-columns: 1fr;
        }
        @media (min-width: 760px) {
          .home-participant-grid-2,
          .home-participant-grid-4 {
            grid-template-columns: 1fr 1fr;
          }
        }
        @media (min-width: 980px) {
          .home-participant-grid-3 {
            grid-template-columns: 1fr 1fr 1fr;
          }
        }
        .home-participant-experiences {
          min-width: 0;
        }
        .home-participant-experiences input,
        .home-participant-experiences textarea {
          max-width: 100%;
          box-sizing: border-box;
        }
        .home-participant-experiences input::placeholder,
        .home-participant-experiences textarea::placeholder {
          color: #475569;
          opacity: 1;
        }
      `}</style>
      <div className="home-participant-experiences">
        <h2
          id="landing-proof-heading"
          style={{
            fontSize: "clamp(1.1rem, 2.6vw, 1.35rem)",
            fontWeight: 800,
            textAlign: "center",
            margin: "0 0 0.45rem",
            color: "#1e293b",
            letterSpacing: "-0.02em",
          }}
        >
          Ce que vivent vos participants
        </h2>
        <p
          style={{
            margin: "0 auto 1.15rem",
            maxWidth: "46ch",
            textAlign: "center",
            fontSize: "0.92rem",
            color: "#475569",
            lineHeight: 1.5,
          }}
        >
          Neuf types de questions et le Quiz avancé, montrés avec des exemples fictifs de l’expérience participant.
        </p>
        <div className="home-participant-tabs" role="tablist" aria-label="Familles de questions">
          {HOME_PARTICIPANT_TABS.map((item) => {
            const selected = item.id === tab;
            return (
              <button
                key={item.id}
                ref={(node) => {
                  tabRefs.current[HOME_PARTICIPANT_TABS.indexOf(item)] = node;
                }}
                type="button"
                role="tab"
                id={`${baseId}-${item.id}`}
                aria-selected={selected}
                aria-controls={`${baseId}-panel`}
                tabIndex={selected ? 0 : -1}
                className="home-participant-tab"
                onClick={() => selectTab(item.id)}
                onKeyDown={(event) => onTabKeyDown(event, HOME_PARTICIPANT_TABS.indexOf(item))}
              >
                {item.label}
              </button>
            );
          })}
        </div>
        <div
          role="tabpanel"
          id={`${baseId}-panel`}
          aria-labelledby={`${baseId}-${tab}`}
          tabIndex={0}
        >
          {tab === "vote" ? <VotePanel /> : null}
          {tab === "express" ? <ExpressPanel /> : null}
          {tab === "animate" ? <AnimatePanel /> : null}
          {tab === "advanced" ? <AdvancedPanel /> : null}
        </div>
      </div>
    </section>
  );
}
