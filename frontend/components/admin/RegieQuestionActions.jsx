"use client";

import { ContextualHelp } from "@/components/help/ContextualHelp";

const SECTION_HELP = {
  consult:
    "Ces actions changent ce que voient la salle, les écrans et OBS. La question en cours est mémorisée : « Reprendre le direct » la restaure ensuite, vote fermé.",
  onAir:
    "Ces actions changent ce que voient la salle, les écrans et OBS. Elles portent sur la question à l’antenne.",
};

function ActionButton({ testId, action, border, background, label, help, onClick }) {
  return (
    <span style={{ display: "flex", alignItems: "center", gap: "0.3rem" }}>
      <button
        type="button"
        data-testid={testId}
        disabled={!action.enabled}
        title={action.title || undefined}
        onClick={onClick}
        style={{
          flex: 1,
          minHeight: "2.75rem",
          borderRadius: "12px",
          border: `1px solid ${border}`,
          background: action.enabled ? background : "#f8fafc",
          color: action.enabled ? "#fff" : "#94a3b8",
          fontWeight: 800,
          fontSize: "0.84rem",
          cursor: action.enabled ? "pointer" : "not-allowed",
        }}
      >
        {label}
      </button>
      <ContextualHelp label={help.label} text={help.text} />
    </span>
  );
}

/**
 * Bloc « Actions sur le direct », commun à la consultation et à l’antenne.
 * @param {{
 *   actions: ReturnType<typeof import("@/lib/regieQuestionActions").getRegieQuestionActions>;
 *   desktop: boolean;
 *   onReproject: () => void;
 *   onReopen: () => void;
 *   onReplay: () => void;
 * }} props
 */
export function RegieQuestionActions({
  actions,
  desktop,
  onReproject,
  onReopen,
  onReplay,
}) {
  if (!actions) return null;
  const { onAir, blocked, reproject, reopen, replay } = actions;
  return (
    <div
      data-testid="regie-question-actions"
      style={{
        display: "grid",
        gap: "0.6rem",
        padding: "0.8rem 0.85rem",
        borderRadius: "14px",
        border: "1px solid rgba(15, 23, 42, 0.1)",
        background: "#fff",
      }}
    >
      <p
        style={{
          margin: 0,
          fontSize: "0.82rem",
          fontWeight: 800,
          color: "#0f172a",
        }}
      >
        Actions sur le direct
        <ContextualHelp
          label="Actions sur le direct"
          text={onAir ? SECTION_HELP.onAir : SECTION_HELP.consult}
        />
      </p>
      {blocked ? (
        <p style={{ margin: 0, fontSize: "0.76rem", color: "#92400e", fontWeight: 700 }}>
          {blocked}
        </p>
      ) : null}
      {reproject || reopen ? (
        <div
          style={{
            display: "grid",
            gridTemplateColumns:
              desktop && reproject && reopen
                ? "repeat(2, minmax(0, 1fr))"
                : "minmax(0, 1fr)",
            gap: "0.55rem",
          }}
        >
          {reproject ? (
            <ActionButton
              testId="regie-reproject-results"
              action={reproject}
              border="#6d28d9"
              background="linear-gradient(180deg, #8b5cf6 0%, #7c3aed 100%)"
              label="🖥 Reprojeter les résultats"
              help={{
                label: "Reprojeter les résultats",
                text: "Remet cette question à l’antenne et affiche ses résultats. Aucun vote n’est modifié. La bonne réponse d’un Quiz n’est pas révélée par cette action.",
              }}
              onClick={onReproject}
            />
          ) : null}
          {reopen ? (
            <ActionButton
              testId="regie-reopen-vote"
              action={reopen}
              border="#15803d"
              background="linear-gradient(180deg, #22c55e 0%, #16a34a 100%)"
              label="Rouvrir le vote"
              help={{
                label: "Rouvrir le vote",
                text: "Rouvre le vote de cette question. Les votes existants sont conservés et personne ne peut voter deux fois. Confirmation demandée.",
              }}
              onClick={onReopen}
            />
          ) : null}
        </div>
      ) : null}
      {replay ? (
        <ActionButton
          testId="regie-replay-poll"
          action={replay}
          border="#ea580c"
          background="linear-gradient(180deg, #fb923c 0%, #ea580c 100%)"
          label="Rejouer la question"
          help={{
            label: "Rejouer la question",
            text: "MODE TEST uniquement. Après confirmation, seules les participations TEST de cette question sont supprimées. La question revient à l’antenne en attente d’ouverture.",
          }}
          onClick={onReplay}
        />
      ) : null}
    </div>
  );
}
