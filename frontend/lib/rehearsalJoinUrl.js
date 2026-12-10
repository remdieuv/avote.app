/**
 * URLs de participation — append le jeton répétition (?reh=) si disponible.
 */

import {
  REHEARSAL_QUERY_PARAM,
  withRehearsalQuery,
} from "./publicTestParticipation.js";

/**
 * @param {{
 *   slug?: string | null;
 *   pathPrefix?: "/join" | "/p" | "/screen";
 *   rehearsalToken?: string | null;
 *   search?: string | null;
 * }} args
 */
export function buildParticipantPath(args = {}) {
  const slug = typeof args.slug === "string" ? args.slug.trim() : "";
  if (!slug) return "";
  const prefix = args.pathPrefix || "/join";
  const base = `${prefix}/${encodeURIComponent(slug)}`;
  const fromProp =
    typeof args.rehearsalToken === "string" ? args.rehearsalToken.trim() : "";
  let token = fromProp;
  if (!token && typeof args.search === "string") {
    try {
      const q = new URLSearchParams(
        args.search.startsWith("?") ? args.search : `?${args.search}`,
      );
      token = String(q.get(REHEARSAL_QUERY_PARAM) || "").trim();
    } catch {
      token = "";
    }
  }
  return withRehearsalQuery(base, token || null);
}

/**
 * @param {{
 *   origin?: string | null;
 *   slug?: string | null;
 *   pathPrefix?: "/join" | "/p" | "/screen";
 *   rehearsalToken?: string | null;
 *   search?: string | null;
 * }} args
 */
export function buildParticipantAbsoluteUrl(args = {}) {
  const path = buildParticipantPath(args);
  if (!path) return "";
  const origin =
    typeof args.origin === "string" && args.origin.trim()
      ? args.origin.trim().replace(/\/$/, "")
      : "";
  return origin ? `${origin}${path}` : path;
}
