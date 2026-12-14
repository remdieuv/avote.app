/**
 * Pays de résidence — libellés FR alphabétiques, valeurs ISO-3166-1 alpha-2.
 * Sans dépendance npm : Intl.DisplayNames (+ supportedValuesOf si dispo).
 */

/**
 * @returns {{ code: string; label: string }[]}
 */
export function listResidenceCountriesFr() {
  /** @type {string[]} */
  let codes = [];
  try {
    if (
      typeof Intl !== "undefined" &&
      typeof Intl.supportedValuesOf === "function"
    ) {
      codes = Intl.supportedValuesOf("region").filter(
        (c) => typeof c === "string" && /^[A-Z]{2}$/.test(c),
      );
    }
  } catch {
    codes = [];
  }
  if (codes.length === 0) {
    // Fallback compact si supportedValuesOf indisponible.
    codes = [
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
  }

  let display = null;
  try {
    display = new Intl.DisplayNames(["fr"], { type: "region" });
  } catch {
    display = null;
  }

  const rows = codes
    .map((code) => {
      let label =
        display && typeof display.of === "function"
          ? display.of(code)
          : null;
      if (!label || label === code) {
        // Compat FR → France ; sinon code ISO en secours.
        if (code === "FR") label = "France";
        else label = code;
      }
      if (code === "FR") label = "France";
      return { code, label };
    })
    .filter((r) => Boolean(r.label));

  rows.sort((a, b) =>
    a.label.localeCompare(b.label, "fr", { sensitivity: "base" }),
  );
  return rows;
}

/**
 * Assure qu’un code déjà stocké reste sélectionnable (pas d’effacement silencieux).
 * @param {{ code: string; label: string }[]} options
 * @param {string | null | undefined} currentCode
 */
export function ensureResidenceCountryOption(options, currentCode) {
  const code = String(currentCode || "")
    .trim()
    .toUpperCase();
  if (!code || !/^[A-Z]{2}$/.test(code)) return options;
  if (options.some((o) => o.code === code)) return options;
  let label = code;
  try {
    const display = new Intl.DisplayNames(["fr"], { type: "region" });
    label = display.of(code) || code;
  } catch {
    /* keep code */
  }
  if (code === "FR") label = "France";
  return [...options, { code, label }].sort((a, b) =>
    a.label.localeCompare(b.label, "fr", { sensitivity: "base" }),
  );
}
