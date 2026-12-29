import { getEventModeBannerLabel } from "@/lib/eventParticipationMode";

const COLORS = {
  test: { background: "#c2410c", border: "#fdba74" },
  real: { background: "#15803d", border: "#86efac" },
};

const VARIANTS = {
  screen: {
    fontSize: "2em",
    padding: "0.3em 1em",
    letterSpacing: "0.12em",
    borderBottomWidth: "0.14em",
  },
  overlay: {
    fontSize: "0.8rem",
    padding: "0.3rem 0.5rem",
    letterSpacing: "0.06em",
    borderRadius: "8px",
    margin: "0 0 0.55rem 0",
    alignSelf: "stretch",
  },
  participant: {
    fontSize: "0.82rem",
    padding: "0.45rem 0.75rem",
    paddingTop: "max(0.45rem, env(safe-area-inset-top, 0px))",
    letterSpacing: "0.08em",
  },
  regie: {
    fontSize: "0.82rem",
    padding: "0.55rem 0.75rem",
    letterSpacing: "0.1em",
  },
};

/**
 * Bandeau de mode (TEST orange / RÉEL vert), toujours dans le flux : il réserve sa place.
 * Il n’indique que le mode de l’événement, jamais son état opérationnel.
 *
 * @param {{
 *   mode: "test" | "real";
 *   variant: keyof typeof VARIANTS;
 *   style?: import("react").CSSProperties;
 * }} props
 */
export function ModeBanner({ mode, variant, style }) {
  const colors = COLORS[mode];
  if (!colors) return null;
  return (
    <div
      role="note"
      data-testid="mode-banner"
      data-mode={mode}
      data-variant={variant}
      style={{
        flexShrink: 0,
        boxSizing: "border-box",
        width: "100%",
        textAlign: "center",
        textTransform: "uppercase",
        fontWeight: 900,
        lineHeight: 1.2,
        color: "#ffffff",
        background: colors.background,
        borderBottom: `3px solid ${colors.border}`,
        ...VARIANTS[variant],
        ...style,
      }}
    >
      {getEventModeBannerLabel(mode)}
    </div>
  );
}

/**
 * Liseré fixe à la couleur du mode, pour les pages qui défilent. À placer hors de
 * tout ancêtre filtré (`backdrop-filter`), sinon il défile avec lui.
 * @param {{ mode: "test" | "real" }} props
 */
export function ModeStripe({ mode }) {
  const colors = COLORS[mode];
  if (!colors) return null;
  return (
    <div
      aria-hidden
      data-testid="mode-stripe"
      style={{
        position: "fixed",
        top: 0,
        left: 0,
        right: 0,
        height: 4,
        zIndex: 1000,
        background: colors.background,
        pointerEvents: "none",
      }}
    />
  );
}
