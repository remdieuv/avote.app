/**
 * Isolation des payloads PATCH /events/:id/customization
 * (salle live vs mini-site + identité partagée dirty-only).
 *
 * Le backend n’écrit que les clés présentes (hasOwnProperty) :
 * omettre un champ = ne pas le réécrire.
 */

/** @param {Record<string, string>} map */
export function socialLinksFromMap(map) {
  /** @type {{ network: string; url: string }[]} */
  const out = [];
  for (const [network, url] of Object.entries(map || {})) {
    const u = typeof url === "string" ? url.trim() : "";
    if (!u) continue;
    out.push({ network, url: u });
  }
  return out;
}

/**
 * @param {unknown} baseline
 * @param {string} key
 * @param {unknown} current
 */
export function isSharedIdentityDirty(baseline, key, current) {
  if (!baseline || typeof baseline !== "object") return true;
  return baseline[key] !== current;
}

/**
 * @typedef {"live" | "landing"} CustomizationSaveMode
 *
 * @typedef {object} CustomizationSaveLimits
 * @property {number} aboutNameMax
 * @property {number} aboutBioMax
 * @property {number} aboutEmailMax
 * @property {number} aboutPhoneMax
 * @property {number} landingMetaDateMax
 * @property {number} landingMetaVenueMax
 * @property {number} landingMetaHoursMax
 * @property {number} landingMessageTitleMax
 * @property {number} landingMessageBodyMax
 * @property {number} landingMessagePhotosMax
 *
 * @typedef {object} CustomizationSaveState
 * @property {string} description
 * @property {string} logoUrl
 * @property {string} backgroundUrl
 * @property {string} primaryColor
 * @property {string} roomBackgroundColor
 * @property {string} themeMode
 * @property {string} backgroundOverlayStrength
 * @property {string} infoSectionTitle
 * @property {string} infoSectionText
 * @property {string} infoPrimaryCtaLabel
 * @property {string} infoPrimaryCtaUrl
 * @property {string} infoSecondaryCtaLabel
 * @property {string} infoSecondaryCtaUrl
 * @property {boolean} infoShowOnFinished
 * @property {boolean} landingEnabled
 * @property {boolean} miniSiteShowKeyStats
 * @property {boolean} miniSiteTabResults
 * @property {boolean} miniSiteTabJournal
 * @property {boolean} miniSiteTabGallery
 * @property {boolean} miniSiteTabAbout
 * @property {string} aboutOrganizerName
 * @property {string} aboutBio
 * @property {string} aboutWebsite
 * @property {string} aboutEmail
 * @property {string} aboutPhone
 * @property {string} aboutSocialFacebook
 * @property {string} aboutSocialInstagram
 * @property {string} aboutSocialLinkedin
 * @property {string} aboutSocialX
 * @property {string} landingCoverUrl
 * @property {string} landingTitle
 * @property {string} landingDescription
 * @property {string} landingEventDate
 * @property {string} landingVenue
 * @property {string} landingHours
 * @property {string} landingIntroTitle
 * @property {string} landingIntroBody
 * @property {string[]} landingIntroPhotoIds
 * @property {string} landingThanksTitle
 * @property {string} landingThanksBody
 * @property {string[]} landingThanksPhotoIds
 * @property {boolean} landingKeepPhotosAfter
 * @property {boolean} landingKeepResultsAfter
 * @property {boolean} landingKeepMessagesAfter
 */

/**
 * Construit le corps PATCH isolé par univers.
 * logoUrl / primaryColor : inclus seulement s’ils diffèrent du baseline
 * (ou si baseline absent — premier save défensif).
 *
 * @param {{
 *   mode: CustomizationSaveMode;
 *   state: CustomizationSaveState;
 *   baseline: Record<string, unknown> | null;
 *   limits: CustomizationSaveLimits;
 * }} input
 * @returns {Record<string, unknown>}
 */
export function buildCustomizationSavePayload(input) {
  const mode = input?.mode === "landing" ? "landing" : "live";
  const state = input?.state || /** @type {CustomizationSaveState} */ ({});
  const baseline = input?.baseline ?? null;
  const limits = input?.limits || {};

  const aboutNameMax = Number(limits.aboutNameMax) || 120;
  const aboutBioMax = Number(limits.aboutBioMax) || 4000;
  const aboutEmailMax = Number(limits.aboutEmailMax) || 200;
  const aboutPhoneMax = Number(limits.aboutPhoneMax) || 40;
  const landingMetaDateMax = Number(limits.landingMetaDateMax) || 120;
  const landingMetaVenueMax = Number(limits.landingMetaVenueMax) || 200;
  const landingMetaHoursMax = Number(limits.landingMetaHoursMax) || 120;
  const landingMessageTitleMax = Number(limits.landingMessageTitleMax) || 200;
  const landingMessageBodyMax = Number(limits.landingMessageBodyMax) || 4000;
  const landingMessagePhotosMax = Number(limits.landingMessagePhotosMax) || 8;

  const logoUrlState =
    typeof state.logoUrl === "string" ? state.logoUrl : "";
  const logoUrlTrim = logoUrlState.trim();
  const primaryColorState =
    typeof state.primaryColor === "string" ? state.primaryColor : "";
  const primaryColorTrim = primaryColorState.trim();
  const primaryColorValue = /^#[0-9A-Fa-f]{6}$/.test(primaryColorTrim)
    ? primaryColorTrim
    : null;

  /** @type {Record<string, unknown>} */
  const payload = {};

  // Aligné sur dirty() de la page : compare l’état formulaire au baseline.
  if (isSharedIdentityDirty(baseline, "logoUrl", logoUrlState)) {
    payload.logoUrl = logoUrlTrim === "" ? null : logoUrlTrim;
  }
  if (isSharedIdentityDirty(baseline, "primaryColor", primaryColorState)) {
    payload.primaryColor = primaryColorValue;
  }

  if (mode === "live") {
    const rbcTrim =
      typeof state.roomBackgroundColor === "string"
        ? state.roomBackgroundColor.trim()
        : "";
    const ipUrlTrim =
      typeof state.infoPrimaryCtaUrl === "string"
        ? state.infoPrimaryCtaUrl.trim()
        : "";
    const isUrlTrim =
      typeof state.infoSecondaryCtaUrl === "string"
        ? state.infoSecondaryCtaUrl.trim()
        : "";
    const description =
      typeof state.description === "string" ? state.description.trim() : "";
    const backgroundUrl =
      typeof state.backgroundUrl === "string" ? state.backgroundUrl.trim() : "";
    const infoSectionTitle =
      typeof state.infoSectionTitle === "string"
        ? state.infoSectionTitle.trim()
        : "";
    const infoSectionText =
      typeof state.infoSectionText === "string"
        ? state.infoSectionText.trim()
        : "";
    const infoPrimaryCtaLabel =
      typeof state.infoPrimaryCtaLabel === "string"
        ? state.infoPrimaryCtaLabel.trim()
        : "";
    const infoSecondaryCtaLabel =
      typeof state.infoSecondaryCtaLabel === "string"
        ? state.infoSecondaryCtaLabel.trim()
        : "";

    payload.description = description === "" ? null : description;
    payload.backgroundUrl = backgroundUrl === "" ? null : backgroundUrl;
    payload.roomBackgroundColor =
      rbcTrim === ""
        ? null
        : /^#[0-9A-Fa-f]{6}$/.test(rbcTrim)
          ? rbcTrim
          : null;
    payload.themeMode = state.themeMode || null;
    payload.backgroundOverlayStrength =
      state.backgroundOverlayStrength || null;
    payload.infoSectionTitle =
      infoSectionTitle === "" ? null : infoSectionTitle.slice(0, 120);
    payload.infoSectionText =
      infoSectionText === "" ? null : infoSectionText.slice(0, 1200);
    payload.infoPrimaryCtaLabel =
      infoPrimaryCtaLabel === ""
        ? null
        : infoPrimaryCtaLabel.slice(0, 80);
    payload.infoPrimaryCtaUrl =
      ipUrlTrim === ""
        ? null
        : /^https?:\/\/\S+$/i.test(ipUrlTrim)
          ? ipUrlTrim
          : null;
    payload.infoSecondaryCtaLabel =
      infoSecondaryCtaLabel === ""
        ? null
        : infoSecondaryCtaLabel.slice(0, 80);
    payload.infoSecondaryCtaUrl =
      isUrlTrim === ""
        ? null
        : /^https?:\/\/\S+$/i.test(isUrlTrim)
          ? isUrlTrim
          : null;
    payload.infoShowOnFinished = Boolean(state.infoShowOnFinished);
    return payload;
  }

  // mode === "landing"
  const aboutOrganizerName =
    typeof state.aboutOrganizerName === "string"
      ? state.aboutOrganizerName.trim()
      : "";
  const aboutBio =
    typeof state.aboutBio === "string" ? state.aboutBio.trim() : "";
  const aboutWebsite =
    typeof state.aboutWebsite === "string" ? state.aboutWebsite.trim() : "";
  const aboutEmail =
    typeof state.aboutEmail === "string" ? state.aboutEmail.trim() : "";
  const aboutPhone =
    typeof state.aboutPhone === "string" ? state.aboutPhone.trim() : "";
  const landingCoverUrl =
    typeof state.landingCoverUrl === "string"
      ? state.landingCoverUrl.trim()
      : "";
  const landingTitle =
    typeof state.landingTitle === "string" ? state.landingTitle.trim() : "";
  const landingDescription =
    typeof state.landingDescription === "string"
      ? state.landingDescription.trim()
      : "";
  const landingEventDate =
    typeof state.landingEventDate === "string"
      ? state.landingEventDate.trim()
      : "";
  const landingVenue =
    typeof state.landingVenue === "string" ? state.landingVenue.trim() : "";
  const landingHours =
    typeof state.landingHours === "string" ? state.landingHours.trim() : "";
  const landingIntroTitle =
    typeof state.landingIntroTitle === "string"
      ? state.landingIntroTitle.trim()
      : "";
  const landingIntroBody =
    typeof state.landingIntroBody === "string"
      ? state.landingIntroBody.trim()
      : "";
  const landingThanksTitle =
    typeof state.landingThanksTitle === "string"
      ? state.landingThanksTitle.trim()
      : "";
  const landingThanksBody =
    typeof state.landingThanksBody === "string"
      ? state.landingThanksBody.trim()
      : "";
  const landingIntroPhotoIds = Array.isArray(state.landingIntroPhotoIds)
    ? state.landingIntroPhotoIds
    : [];
  const landingThanksPhotoIds = Array.isArray(state.landingThanksPhotoIds)
    ? state.landingThanksPhotoIds
    : [];

  payload.landingEnabled = Boolean(state.landingEnabled);
  payload.miniSiteShowKeyStats = Boolean(state.miniSiteShowKeyStats);
  payload.miniSiteTabResults = Boolean(state.miniSiteTabResults);
  payload.miniSiteTabJournal = Boolean(state.miniSiteTabJournal);
  payload.miniSiteTabGallery = Boolean(state.miniSiteTabGallery);
  payload.miniSiteTabAbout = Boolean(state.miniSiteTabAbout);
  payload.aboutOrganizerName =
    aboutOrganizerName === ""
      ? null
      : aboutOrganizerName.slice(0, aboutNameMax);
  payload.aboutBio =
    aboutBio === "" ? null : aboutBio.slice(0, aboutBioMax);
  payload.aboutWebsite =
    aboutWebsite === ""
      ? null
      : /^https?:\/\/\S+$/i.test(aboutWebsite)
        ? aboutWebsite
        : null;
  payload.aboutEmail =
    aboutEmail === "" ? null : aboutEmail.slice(0, aboutEmailMax);
  payload.aboutPhone =
    aboutPhone === "" ? null : aboutPhone.slice(0, aboutPhoneMax);
  payload.aboutSocialLinks = socialLinksFromMap({
    facebook: state.aboutSocialFacebook,
    instagram: state.aboutSocialInstagram,
    linkedin: state.aboutSocialLinkedin,
    x: state.aboutSocialX,
  });
  payload.landingCoverUrl = landingCoverUrl === "" ? null : landingCoverUrl;
  payload.landingTitle =
    landingTitle === "" ? null : landingTitle.slice(0, 200);
  payload.landingDescription =
    landingDescription === ""
      ? null
      : landingDescription.slice(0, 1200);
  payload.landingEventDate =
    landingEventDate === ""
      ? null
      : landingEventDate.slice(0, landingMetaDateMax);
  payload.landingVenue =
    landingVenue === ""
      ? null
      : landingVenue.slice(0, landingMetaVenueMax);
  payload.landingHours =
    landingHours === ""
      ? null
      : landingHours.slice(0, landingMetaHoursMax);
  payload.landingIntroTitle =
    landingIntroTitle === ""
      ? null
      : landingIntroTitle.slice(0, landingMessageTitleMax);
  payload.landingIntroBody =
    landingIntroBody === ""
      ? null
      : landingIntroBody.slice(0, landingMessageBodyMax);
  payload.landingIntroPhotoIds =
    landingIntroPhotoIds.length > 0
      ? landingIntroPhotoIds.slice(0, landingMessagePhotosMax)
      : null;
  payload.landingThanksTitle =
    landingThanksTitle === ""
      ? null
      : landingThanksTitle.slice(0, landingMessageTitleMax);
  payload.landingThanksBody =
    landingThanksBody === ""
      ? null
      : landingThanksBody.slice(0, landingMessageBodyMax);
  payload.landingThanksPhotoIds =
    landingThanksPhotoIds.length > 0
      ? landingThanksPhotoIds.slice(0, landingMessagePhotosMax)
      : null;
  payload.landingKeepPhotosAfter = Boolean(state.landingKeepPhotosAfter);
  payload.landingKeepResultsAfter = Boolean(state.landingKeepResultsAfter);
  payload.landingKeepMessagesAfter = Boolean(state.landingKeepMessagesAfter);

  return payload;
}

/** Clés exclusives salle live (hors identité partagée). */
export const LIVE_SAVE_KEYS = [
  "description",
  "backgroundUrl",
  "roomBackgroundColor",
  "themeMode",
  "backgroundOverlayStrength",
  "infoSectionTitle",
  "infoSectionText",
  "infoPrimaryCtaLabel",
  "infoPrimaryCtaUrl",
  "infoSecondaryCtaLabel",
  "infoSecondaryCtaUrl",
  "infoShowOnFinished",
];

/** Clés exclusives mini-site (hors identité partagée). */
export const LANDING_SAVE_KEYS = [
  "landingEnabled",
  "miniSiteShowKeyStats",
  "miniSiteTabResults",
  "miniSiteTabJournal",
  "miniSiteTabGallery",
  "miniSiteTabAbout",
  "aboutOrganizerName",
  "aboutBio",
  "aboutWebsite",
  "aboutEmail",
  "aboutPhone",
  "aboutSocialLinks",
  "landingCoverUrl",
  "landingTitle",
  "landingDescription",
  "landingEventDate",
  "landingVenue",
  "landingHours",
  "landingIntroTitle",
  "landingIntroBody",
  "landingIntroPhotoIds",
  "landingThanksTitle",
  "landingThanksBody",
  "landingThanksPhotoIds",
  "landingKeepPhotosAfter",
  "landingKeepResultsAfter",
  "landingKeepMessagesAfter",
];

export const SHARED_IDENTITY_SAVE_KEYS = ["logoUrl", "primaryColor"];
