import Link from "next/link";

const cardStyle = {
  borderRadius: "16px",
  border: "1px solid #ddd6fe",
  background: "#fff",
  padding: "1.35rem 1.5rem",
  boxShadow: "0 18px 40px rgba(91, 33, 182, 0.08)",
  maxWidth: "420px",
  width: "100%",
  margin: "0 auto",
  boxSizing: "border-box",
};

const badgeStyle = {
  fontSize: "0.65rem",
  fontWeight: 800,
  letterSpacing: "0.08em",
  textTransform: "uppercase",
  padding: "0.18rem 0.45rem",
  borderRadius: "999px",
  border: "1px solid #c4b5fd",
  background: "#f5f3ff",
  color: "#6d28d9",
};

export function LiveResultsCardCompact() {
  const rows = [
    { label: "Option A — Lever de rideau", pct: 58, w: "58%" },
    { label: "Option B — Table ronde", pct: 34, w: "34%" },
    { label: "Option C — Networking", pct: 8, w: "8%" },
  ];

  return (
    <div
      style={{
        borderRadius: "16px",
        border: "1px solid #e2e8f0",
        background: "#fff",
        padding: "1.2rem 1.25rem",
        boxShadow: "0 14px 32px rgba(15, 23, 42, 0.08)",
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: "0.5rem",
          marginBottom: "0.95rem",
        }}
      >
        <span
          style={{
            width: "8px",
            height: "8px",
            borderRadius: "50%",
            background: "#22c55e",
            boxShadow: "0 0 0 4px rgba(34, 197, 94, 0.2)",
          }}
        />
        <h3
          style={{
            margin: 0,
            fontSize: "1rem",
            fontWeight: 700,
            color: "#0f172a",
          }}
        >
          Résultats en direct
        </h3>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
        {rows.map((r) => (
          <div key={r.label}>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                fontSize: "0.8rem",
                color: "#475569",
                marginBottom: "0.3rem",
              }}
            >
              <span>{r.label}</span>
              <span style={{ fontWeight: 700, color: "#7c3aed" }}>{r.pct}%</span>
            </div>
            <div
              style={{
                height: "9px",
                borderRadius: "99px",
                background: "#f1f5f9",
                overflow: "hidden",
              }}
            >
              <div
                style={{
                  width: r.w,
                  height: "100%",
                  borderRadius: "99px",
                  background:
                    "linear-gradient(90deg, #8b5cf6 0%, #7c3aed 60%, #6d28d9 100%)",
                }}
              />
            </div>
          </div>
        ))}
      </div>
      <p
        style={{
          margin: "0.85rem 0 0",
          fontSize: "0.76rem",
          color: "#94a3b8",
          textAlign: "center",
        }}
      >
        Aperçu décoratif — vos vrais chiffres s’affichent pendant l’événement
      </p>
    </div>
  );
}

function LiveQuestionPreviewCard() {
  return (
    <div style={cardStyle}>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: "0.45rem",
          marginBottom: "1rem",
        }}
      >
        <span style={badgeStyle}>Sondage</span>
        <h3
          style={{ margin: 0, fontSize: "1.02rem", fontWeight: 700, color: "#0f172a" }}
        >
          Vote
        </h3>
      </div>
      <p
        style={{
          margin: "0 0 0.75rem 0",
          fontSize: "0.86rem",
          fontWeight: 600,
          color: "#334155",
          lineHeight: 1.4,
        }}
      >
        Quel moment préférez-vous pour la suite de la soirée ?
      </p>
      <div style={{ display: "flex", flexDirection: "column", gap: "0.45rem" }}>
        {["Un jeu collectif", "Un temps d’échange", "La suite du programme"].map(
          (opt, idx) => (
            <div
              key={opt}
              style={{
                padding: "0.5rem 0.6rem",
                borderRadius: "10px",
                border: idx === 0 ? "2px solid #7c3aed" : "1px solid #e2e8f0",
                background: idx === 0 ? "#f5f3ff" : "#f8fafc",
                color: idx === 0 ? "#5b21b6" : "#64748b",
                fontSize: "0.8rem",
                fontWeight: idx === 0 ? 700 : 600,
                textAlign: "center",
              }}
            >
              {opt}
            </div>
          ),
        )}
      </div>
      <p
        style={{
          margin: "0.85rem 0 0",
          fontSize: "0.78rem",
          color: "#94a3b8",
          textAlign: "center",
          lineHeight: 1.45,
        }}
      >
        Aperçu décoratif — chacun vote depuis son téléphone, en un choix ou
        plusieurs.
      </p>
    </div>
  );
}

function LiveContestPreviewCard() {
  return (
    <div style={cardStyle}>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: "0.45rem",
          flexWrap: "wrap",
          marginBottom: "1rem",
        }}
      >
        <span style={badgeStyle}>Concours</span>
        <h3
          style={{ margin: 0, fontSize: "1.02rem", fontWeight: 700, color: "#0f172a" }}
        >
          Participation
        </h3>
      </div>
      <p
        style={{
          margin: "0 0 0.75rem 0",
          fontSize: "0.86rem",
          fontWeight: 600,
          color: "#334155",
          lineHeight: 1.4,
        }}
      >
        Souhaitez-vous participer au tirage au sort de la soirée ?
      </p>
      <div style={{ display: "flex", gap: "0.5rem", marginBottom: "0.85rem" }}>
        <span
          style={{
            flex: 1,
            textAlign: "center",
            padding: "0.45rem 0.5rem",
            borderRadius: "10px",
            fontSize: "0.78rem",
            fontWeight: 700,
            border: "2px solid #7c3aed",
            background: "#f5f3ff",
            color: "#5b21b6",
          }}
        >
          Oui
        </span>
        <span
          style={{
            flex: 1,
            textAlign: "center",
            padding: "0.45rem 0.5rem",
            borderRadius: "10px",
            fontSize: "0.78rem",
            fontWeight: 600,
            border: "1px solid #e2e8f0",
            background: "#f8fafc",
            color: "#64748b",
          }}
        >
          Non
        </span>
      </div>
      <p
        style={{
          margin: "0 0 0.65rem 0",
          padding: "0.55rem 0.7rem",
          borderRadius: "10px",
          fontSize: "0.8rem",
          fontWeight: 600,
          color: "#0f172a",
          background: "color-mix(in srgb, #7c3aed 12%, transparent)",
          border: "1px solid color-mix(in srgb, #7c3aed 28%, transparent)",
        }}
      >
        Merci pour votre participation !
      </p>
      <div
        style={{
          borderRadius: "12px",
          border: "1px solid #e2e8f0",
          background: "#fafafa",
          padding: "0.85rem 0.9rem",
        }}
      >
        <p
          style={{
            margin: "0 0 0.6rem 0",
            fontSize: "0.84rem",
            fontWeight: 700,
            color: "#1e293b",
          }}
        >
          Participant inscrit
        </p>
        <div
          style={{
            padding: "0.52rem",
            borderRadius: "10px",
            textAlign: "center",
            fontSize: "0.78rem",
            fontWeight: 700,
            color: "#fff",
            background:
              "linear-gradient(135deg, #8b5cf6 0%, #7c3aed 50%, #6d28d9 100%)",
            opacity: 0.88,
          }}
        >
          En attente du tirage
        </div>
      </div>
      <p
        style={{
          margin: "0.85rem 0 0",
          fontSize: "0.78rem",
          color: "#94a3b8",
          textAlign: "center",
          lineHeight: 1.45,
        }}
      >
        Aperçu décoratif — après le vote, le participant peut être inscrit au
        tirage.
      </p>
    </div>
  );
}

function LiveLeadCapturePreviewCard() {
  return (
    <div style={cardStyle}>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: "0.45rem",
          flexWrap: "wrap",
          marginBottom: "1rem",
        }}
      >
        <span style={badgeStyle}>Contacts</span>
        <h3
          style={{ margin: 0, fontSize: "1.02rem", fontWeight: 700, color: "#0f172a" }}
        >
          Rester en lien
        </h3>
      </div>
      <p
        style={{
          margin: "0 0 0.75rem 0",
          fontSize: "0.86rem",
          fontWeight: 600,
          color: "#334155",
          lineHeight: 1.4,
        }}
      >
        Souhaitez-vous être recontacté après l’événement ?
      </p>
      <div style={{ display: "flex", gap: "0.5rem", marginBottom: "0.85rem" }}>
        <span
          style={{
            flex: 1,
            textAlign: "center",
            padding: "0.45rem 0.5rem",
            borderRadius: "10px",
            fontSize: "0.78rem",
            fontWeight: 700,
            border: "2px solid #7c3aed",
            background: "#f5f3ff",
            color: "#5b21b6",
          }}
        >
          Oui
        </span>
        <span
          style={{
            flex: 1,
            textAlign: "center",
            padding: "0.45rem 0.5rem",
            borderRadius: "10px",
            fontSize: "0.78rem",
            fontWeight: 600,
            border: "1px solid #e2e8f0",
            background: "#f8fafc",
            color: "#64748b",
          }}
        >
          Non
        </span>
      </div>
      <p
        style={{
          margin: "0 0 0.65rem 0",
          padding: "0.55rem 0.7rem",
          borderRadius: "10px",
          fontSize: "0.8rem",
          fontWeight: 600,
          color: "#0f172a",
          background: "color-mix(in srgb, #7c3aed 12%, transparent)",
          border: "1px solid color-mix(in srgb, #7c3aed 28%, transparent)",
        }}
      >
        Merci pour votre réponse !
      </p>
      <div
        style={{
          borderRadius: "12px",
          border: "1px solid #e2e8f0",
          background: "#fafafa",
          padding: "0.85rem 0.9rem",
        }}
      >
        <p
          style={{
            margin: "0 0 0.6rem 0",
            fontSize: "0.84rem",
            fontWeight: 700,
            color: "#1e293b",
          }}
        >
          Vos coordonnées
        </p>
        <div style={{ display: "flex", flexDirection: "column", gap: "0.45rem" }}>
          {[
            { ph: "Prénom", v: "Alex" },
            { ph: "Téléphone", v: "06 12 34 56 78" },
            { ph: "E-mail (optionnel)", v: "" },
          ].map((f) => (
            <div
              key={f.ph}
              style={{
                padding: "0.48rem 0.55rem",
                borderRadius: "8px",
                border: "1px solid #e2e8f0",
                background: "#fff",
                fontSize: "0.8rem",
                color: f.v ? "#334155" : "#94a3b8",
              }}
            >
              {f.v || f.ph}
            </div>
          ))}
        </div>
        <div
          style={{
            marginTop: "0.6rem",
            padding: "0.52rem",
            borderRadius: "10px",
            textAlign: "center",
            fontSize: "0.78rem",
            fontWeight: 700,
            color: "#fff",
            background:
              "linear-gradient(135deg, #8b5cf6 0%, #7c3aed 50%, #6d28d9 100%)",
            opacity: 0.85,
          }}
        >
          Envoyer
        </div>
      </div>
      <p
        style={{
          margin: "0.85rem 0 0",
          fontSize: "0.78rem",
          color: "#94a3b8",
          textAlign: "center",
          lineHeight: 1.45,
        }}
      >
        Aperçu décoratif — le formulaire s’ouvre si la personne accepte d’être
        recontactée.
      </p>
      <p
        style={{
          margin: "0.65rem 0 0",
          fontSize: "0.76rem",
          color: "#64748b",
          textAlign: "center",
          lineHeight: 1.45,
        }}
      >
        Les contacts se retrouvent ensuite dans{" "}
        <Link href="/admin/leads" style={{ color: "#7c3aed", fontWeight: 700 }}>
          Mes contacts
        </Link>
        , une fois connecté.
      </p>
    </div>
  );
}

function LiveQuizPreviewCard() {
  return (
    <div
      style={{
        ...cardStyle,
        border: "1px solid #bbf7d0",
        boxShadow: "0 18px 40px rgba(22, 163, 74, 0.1)",
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: "0.45rem",
          marginBottom: "1rem",
        }}
      >
        <span
          style={{
            ...badgeStyle,
            border: "1px solid #86efac",
            background: "#ecfdf5",
            color: "#166534",
          }}
        >
          Quiz
        </span>
        <h3
          style={{ margin: 0, fontSize: "1.02rem", fontWeight: 700, color: "#0f172a" }}
        >
          Une bonne réponse
        </h3>
      </div>
      <p
        style={{
          margin: "0 0 0.75rem 0",
          fontSize: "0.86rem",
          fontWeight: 600,
          color: "#334155",
          lineHeight: 1.4,
        }}
      >
        Quelle ville accueille la finale ?
      </p>
      <div style={{ display: "flex", flexDirection: "column", gap: "0.45rem" }}>
        {["Lyon", "Nantes", "Lille"].map((opt, idx) => (
          <div
            key={opt}
            style={{
              padding: "0.5rem 0.6rem",
              borderRadius: "10px",
              border: idx === 0 ? "2px solid #16a34a" : "1px solid #e2e8f0",
              background: idx === 0 ? "#f0fdf4" : "#f8fafc",
              color: idx === 0 ? "#166534" : "#64748b",
              fontSize: "0.8rem",
              fontWeight: idx === 0 ? 700 : 600,
              textAlign: "center",
              opacity: idx === 0 ? 1 : 0.75,
            }}
          >
            {opt}
          </div>
        ))}
      </div>
      <p
        style={{
          margin: "0.85rem 0 0",
          fontSize: "0.78rem",
          color: "#94a3b8",
          textAlign: "center",
          lineHeight: 1.45,
        }}
      >
        Aperçu décoratif — la bonne réponse est révélée ensuite par
        l’organisateur.
      </p>
    </div>
  );
}

export function HomeParticipantPreviews() {
  return (
    <div className="landing-proof-grid">
      <LiveQuestionPreviewCard />
      <LiveContestPreviewCard />
      <LiveLeadCapturePreviewCard />
      <LiveQuizPreviewCard />
    </div>
  );
}
