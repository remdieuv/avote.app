/**
 * V1B Lot 2 — fusion favoris / invitations pour « Mes prochains événements ».
 */

/**
 * @param {Array<Record<string, any>>} favorites
 * @param {Array<Record<string, any>>} invitations
 * @param {Date} [now]
 */
export function upcomingParticipantEvents(favorites, invitations, now = new Date()) {
  const seen = new Set();
  const out = [];
  const push = (ev) => {
    if (!ev || typeof ev.id !== "string" || seen.has(ev.id)) return;
    seen.add(ev.id);
    out.push(ev);
  };

  for (const ev of Array.isArray(favorites) ? favorites : []) {
    if (String(ev?.discoverCategory || "") === "upcoming") push(ev);
  }

  const t = now.getTime();
  for (const row of Array.isArray(invitations) ? invitations : []) {
    const ev = row?.event || row;
    if (!ev || typeof ev.id !== "string") continue;
    const starts = ev.startsAt ? new Date(ev.startsAt).getTime() : NaN;
    const live = String(ev.liveState || "").toLowerCase();
    if (live === "finished") continue;
    if (Number.isFinite(starts) && starts > t) {
      push({
        ...ev,
        discoverCategory: ev.discoverCategory || "upcoming",
        landingPath: ev.landingPath || (ev.landingEnabled ? `/e/${ev.slug}` : null),
        joinPath: ev.joinPath || (ev.slug ? `/join/${ev.slug}` : null),
      });
    }
  }
  return out;
}
