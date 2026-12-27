/**
 * Écran d’attente servi dans le HTML de `/join`, avant l’hydratation.
 * Le hub le retire dès qu’il est monté.
 */
export function JoinBootScreen() {
  return (
    <main
      id="join-boot-screen"
      data-testid="join-boot-screen"
      style={{
        minHeight: "100vh",
        margin: 0,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "1.5rem",
        boxSizing: "border-box",
        fontFamily: "system-ui, sans-serif",
        background: "#f8fafc",
        color: "#0f172a",
      }}
    >
      <div style={{ textAlign: "center" }}>
        <p
          style={{
            margin: "0 0 0.45rem",
            fontSize: "0.78rem",
            fontWeight: 800,
            letterSpacing: "0.14em",
            color: "#6d28d9",
          }}
        >
          AVOTE
        </p>
        <p style={{ margin: 0, fontSize: "1.05rem", fontWeight: 650 }}>
          Connexion au live…
        </p>
      </div>
    </main>
  );
}
