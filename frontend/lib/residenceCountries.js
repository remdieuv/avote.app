/**
 * Pays de résidence — 249 codes ISO 3166-1 alpha-2 officiellement assignés.
 * Libellés FR + ordre alphabétique déterministes (données statiques).
 * Ne dépend pas de Intl.supportedValuesOf / DisplayNames au runtime
 * (divergence SSR Node vs navigateur → React #418).
 */

import {
  RESIDENCE_COUNTRIES_FR,
  RESIDENCE_COUNTRY_COUNT,
} from "./residenceCountriesData.js";

export { RESIDENCE_COUNTRIES_FR, RESIDENCE_COUNTRY_COUNT };

/**
 * @returns {readonly { code: string; label: string }[]}
 */
export function listResidenceCountriesFr() {
  return RESIDENCE_COUNTRIES_FR;
}

/**
 * Assure qu’un code déjà stocké reste sélectionnable (pas d’effacement silencieux).
 * @param {readonly { code: string; label: string }[] | { code: string; label: string }[]} options
 * @param {string | null | undefined} currentCode
 */
export function ensureResidenceCountryOption(options, currentCode) {
  const code = String(currentCode || "")
    .trim()
    .toUpperCase();
  if (!code || !/^[A-Z]{2}$/.test(code)) return [...options];
  if (options.some((o) => o.code === code)) return [...options];
  // Code historique / hors liste officielle : conserver tel quel, libellé = code.
  const label = code === "FR" ? "France" : code;
  return [...options, { code, label }].sort((a, b) =>
    a.label.localeCompare(b.label, "fr", { sensitivity: "base" }),
  );
}

/**
 * Rejoue l’ancienne stratégie Lot 1 bis (Intl.supportedValuesOf + fallback court).
 * Sur Node SSR typique : supportedValuesOf("region") lève → 15 codes.
 * Sur navigateur : souvent 200+ régions ICU. → HTML <option> divergent = React #418.
 *
 * @returns {{
 *   legacyCount: number;
 *   staticCount: number;
 *   supportedValuesOfError: string | null;
 *   divergesFromStatic: boolean;
 *   reason: string;
 *   component: string;
 *   statePath: string;
 * }}
 */
export function diagnoseResidenceCountriesIntlDivergence() {
  const FALLBACK_SHORT = [
    "AT",
    "BE",
    "CA",
    "CH",
    "DE",
    "ES",
    "FR",
    "GB",
    "IE",
    "IT",
    "LU",
    "MC",
    "NL",
    "PT",
    "US",
  ];
  /** @type {string[]} */
  let codes = [];
  /** @type {string | null} */
  let supportedValuesOfError = null;
  try {
    if (
      typeof Intl !== "undefined" &&
      typeof Intl.supportedValuesOf === "function"
    ) {
      codes = Intl.supportedValuesOf("region").filter(
        (c) => typeof c === "string" && /^[A-Z]{2}$/.test(c),
      );
    }
  } catch (e) {
    supportedValuesOfError = e instanceof Error ? e.message : String(e);
    codes = [];
  }
  if (codes.length === 0) codes = FALLBACK_SHORT;

  const legacyCount = codes.length;
  const staticCount = RESIDENCE_COUNTRY_COUNT;
  const divergesFromStatic = legacyCount !== staticCount;

  return {
    legacyCount,
    staticCount,
    supportedValuesOfError,
    divergesFromStatic,
    component: "AccountPersonalInfoPanel",
    statePath:
      "useState(() => listResidenceCountriesFr()) → <select> options au premier rendu SSR et client",
    reason: supportedValuesOfError
      ? `Cause exacte : AccountPersonalInfoPanel initialise countryOptions via listResidenceCountriesFr() au premier rendu. Ancienne impl. : Intl.supportedValuesOf("region") échoue en SSR/Node (« ${supportedValuesOfError} ») → fallback ${FALLBACK_SHORT.length} <option> ; navigateur ICU produit une autre cardinalité → texte HTML divergent → React #418. Fix : liste statique ${staticCount} codes.`
      : legacyCount !== staticCount
        ? `Cause exacte : même chemin useState/select ; Intl.supportedValuesOf("region") renvoie ${legacyCount} codes ≠ ${staticCount} officiels → HTML <option> divergent selon runtime → React #418. Fix : liste statique.`
        : `Sur cet environnement, supportedValuesOf renvoie ${legacyCount} (= statique) ; la divergence reste un risque cross-runtime (SSR Node vs Chromium) — mitigation : liste statique exclusive.`,
  };
}
