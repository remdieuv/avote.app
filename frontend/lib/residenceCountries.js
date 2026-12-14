/**
 * Pays de résidence — 249 codes ISO 3166-1 alpha-2 officiellement assignés.
 * Libellés FR + ordre alphabétique déterministes (données statiques).
 *
 * Note factuelle ECMA-402 : `Intl.supportedValuesOf("region")` n’est PAS une clé
 * valide (ni Node ni Chromium moderne) → l’ancienne impl. #195 retombait toujours
 * sur le fallback 15 codes des deux côtés. La liste statique 249 répond au besoin
 * produit (exhaustivité) et évite tout recalcul Intl au premier rendu.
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
  const label = code === "FR" ? "France" : code;
  return [...options, { code, label }].sort((a, b) =>
    a.label.localeCompare(b.label, "fr", { sensitivity: "base" }),
  );
}

/**
 * Sonde factuelle autour de l’ancienne stratégie #195 (supportedValuesOf("region")).
 *
 * @returns {{
 *   supportedValuesOfRegionValid: boolean;
 *   supportedValuesOfError: string | null;
 *   legacyFallbackCount: number;
 *   staticCount: number;
 *   legacyWouldMatchStatic: boolean;
 *   note: string;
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
  /** @type {string | null} */
  let supportedValuesOfError = null;
  let supportedValuesOfRegionValid = false;
  try {
    if (typeof Intl.supportedValuesOf === "function") {
      Intl.supportedValuesOf("region");
      supportedValuesOfRegionValid = true;
    }
  } catch (e) {
    supportedValuesOfError = e instanceof Error ? e.message : String(e);
    supportedValuesOfRegionValid = false;
  }

  return {
    supportedValuesOfRegionValid,
    supportedValuesOfError,
    legacyFallbackCount: FALLBACK_SHORT.length,
    staticCount: RESIDENCE_COUNTRY_COUNT,
    legacyWouldMatchStatic: false,
    note:
      "ECMA-402 : supportedValuesOf('region') invalide (Node et Chromium). " +
      "Algo #195 → fallback 15 des deux côtés ; HTML options Node===Chrome (sonde). " +
      "Donc #195 pays n’établit PAS une divergence SSR/client de cardinalité. " +
      `Liste statique ${RESIDENCE_COUNTRY_COUNT} = exigence produit (exhaustivité ISO), pas preuve #418.`,
  };
}
