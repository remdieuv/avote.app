/**
 * Lot 1 Contacts — helpers UI/API pour listes organisateur.
 */

import { leadSourceFromPollType } from "./leadsCrm.js";
import {
  marketingConsentStatus,
  marketingConsentStatusLabel,
} from "./rgpdConsent.js";

export const CONTACTS_PAGE_SIZES = Object.freeze([25, 50, 100]);
export const CONTACTS_DEFAULT_PAGE_SIZE = 50;

/**
 * @param {unknown} type
 * @returns {"Formulaire"|"Concours"}
 */
export function contactSourceLabel(type) {
  return leadSourceFromPollType(type) === "contest" ? "Concours" : "Formulaire";
}

/**
 * @param {unknown} firstName
 * @param {unknown} lastName
 * @returns {string}
 */
export function formatContactName(firstName, lastName) {
  return [firstName, lastName]
    .map((x) => String(x || "").trim())
    .filter(Boolean)
    .join(" ");
}

export { marketingConsentStatus, marketingConsentStatusLabel };

/**
 * Normalise la réponse GET leads (objet Lot 1 ou ancien tableau).
 * @param {unknown} body
 * @returns {{
 *   leads: Array<Record<string, unknown>>;
 *   total: number;
 *   scopeTotal: number;
 *   page: number;
 *   limit: number;
 *   pageCount: number;
 *   kpis: Record<string, number> | null;
 *   exportAllowed: boolean;
 *   isTestMode: boolean;
 *   excludedTestCount: number;
 *   events: Array<{ id: string; title: string; isTestMode?: boolean }>;
 *   questions: Array<{ id: string; label: string }>;
 *   eventTitle: string;
 * }}
 */
export function normalizeLeadsListResponse(body) {
  if (Array.isArray(body)) {
    return {
      leads: body,
      total: body.length,
      scopeTotal: body.length,
      page: 1,
      limit: body.length || CONTACTS_DEFAULT_PAGE_SIZE,
      pageCount: 1,
      kpis: null,
      exportAllowed: true,
      isTestMode: false,
      excludedTestCount: 0,
      events: [],
      questions: [],
      eventTitle: "",
    };
  }
  const o = body && typeof body === "object" ? /** @type {Record<string, unknown>} */ (body) : {};
  const leads = Array.isArray(o.leads) ? o.leads : [];
  const total = typeof o.total === "number" ? o.total : leads.length;
  return {
    leads,
    total,
    scopeTotal: typeof o.scopeTotal === "number" ? o.scopeTotal : total,
    page: typeof o.page === "number" ? o.page : 1,
    limit: typeof o.limit === "number" ? o.limit : CONTACTS_DEFAULT_PAGE_SIZE,
    pageCount: typeof o.pageCount === "number" ? o.pageCount : 1,
    kpis:
      o.kpis && typeof o.kpis === "object"
        ? /** @type {Record<string, number>} */ (o.kpis)
        : null,
    exportAllowed: o.exportAllowed !== false,
    isTestMode: o.isTestMode === true || o.isLiveConsumed === false,
    excludedTestCount:
      typeof o.excludedTestCount === "number" ? o.excludedTestCount : 0,
    events: Array.isArray(o.events) ? o.events : [],
    questions: Array.isArray(o.questions) ? o.questions : [],
    eventTitle: typeof o.eventTitle === "string" ? o.eventTitle : "",
  };
}

/**
 * Extraire la liste leads pour usage soft-lock / badges (rétrocompat tableau).
 * @param {unknown} body
 * @returns {Array<Record<string, unknown>>}
 */
export function leadsRowsFromResponse(body) {
  return normalizeLeadsListResponse(body).leads;
}
