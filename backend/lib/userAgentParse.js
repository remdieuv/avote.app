/**
 * Parse User-Agent → navigateur / OS / appareil connus.
 * Pas de géoloc, pas de fingerprint — uniquement ce que l’UA déclare.
 * Fallback honnête (« inconnu ») si l’en-tête manque ou n’est pas reconnu.
 */

/**
 * @param {string | null | undefined} uaRaw
 * @returns {{ browser: string; os: string; deviceLabel: string; userAgent: string | null }}
 */
function parseUserAgent(uaRaw) {
  const userAgent =
    typeof uaRaw === "string" && uaRaw.trim() ? uaRaw.trim().slice(0, 512) : null;
  if (!userAgent) {
    return {
      browser: "Navigateur inconnu",
      os: "Système inconnu",
      deviceLabel: "Appareil inconnu",
      userAgent: null,
    };
  }
  const ua = userAgent;

  let browser = "Navigateur inconnu";
  // Ordre : moteurs / forks avant Chrome générique.
  if (/Edg\//i.test(ua)) browser = "Microsoft Edge";
  else if (/OPR\/|Opera/i.test(ua)) browser = "Opera";
  else if (/SamsungBrowser\//i.test(ua)) browser = "Samsung Internet";
  else if (/Firefox\//i.test(ua) || /FxiOS\//i.test(ua)) browser = "Firefox";
  else if (/CriOS\//i.test(ua)) browser = "Chrome";
  else if (/Chrome\//i.test(ua) && !/Chromium/i.test(ua)) browser = "Chrome";
  else if (/Chromium/i.test(ua)) browser = "Chromium";
  else if (/Safari\//i.test(ua) && !/Chrome\//i.test(ua) && !/CriOS\//i.test(ua)) {
    browser = "Safari";
  } else if (/MSIE |Trident\//i.test(ua)) browser = "Internet Explorer";

  let os = "Système inconnu";
  if (/Android/i.test(ua)) os = "Android";
  else if (/iPhone|iPad|iPod/i.test(ua)) os = "iOS";
  else if (/Windows NT/i.test(ua)) os = "Windows";
  else if (/Mac OS X|Macintosh/i.test(ua)) os = "macOS";
  else if (/CrOS/i.test(ua)) os = "ChromeOS";
  else if (/Linux/i.test(ua)) os = "Linux";

  // Types : mobile / tablette / ordinateur — sans empreinte appareil.
  let deviceLabel = "Ordinateur";
  if (/iPad|Tablet|Android(?!.*Mobile)/i.test(ua)) deviceLabel = "Tablette";
  else if (/Mobile|iPhone|Android.*Mobile|webOS|IEMobile|FxiOS|CriOS/i.test(ua)) {
    deviceLabel = "Mobile";
  }

  return { browser, os, deviceLabel, userAgent };
}

module.exports = { parseUserAgent };
