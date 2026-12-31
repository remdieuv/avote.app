require("dotenv").config();
const crypto = require("crypto");
const fs = require("fs");
const http = require("http");
const path = require("path");
const express = require("express");
const cors = require("cors");
const multer = require("multer");
const rateLimit = require("express-rate-limit");
const Stripe = require("stripe");
const { Server } = require("socket.io");
const cookieParser = require("cookie-parser");
const { prisma } = require("./lib/prisma");
const { corsOriginCallback } = require("./lib/corsOrigins");
const {
  uploadImageBufferToCloudinary,
  destroyCloudinaryByPublicId,
  signedAuthenticatedImageUrl,
} = require("./lib/cloudinary");
const {
  parseProfilePatch,
  parseStoredPhotoRef,
  encodeCldAuthPhotoRef,
  encodePrivatePhotoRef,
  mapUserProfileJson,
} = require("./lib/userProfile");
const {
  defaultPreferredSpaceForNewAccount,
  parsePreferredSpacePatch,
  resolvePreferredSpace,
} = require("./lib/preferredSpace");
const {
  mapPublicIdentityOwnerJson,
  updatePublicDisplayName,
  adminRectifyPublicDisplayName,
} = require("./lib/publicIdentity");
const { registerEventCommentRoutes } = require("./lib/eventCommentsRoutes");
const { registerAdvancedQuizRoutes } = require("./lib/advancedQuizRoutes");
const { registerContestRoutes } = require("./lib/contestRoutes");
const {
  pollIsAdvancedQuizMember,
  resolveAdvancedQuizMember,
  ADVANCED_QUIZ_MEMBER_MESSAGE,
  loadAdvancedQuizMemberPollIds,
  independentActivePollId,
} = require("./lib/advancedQuizIsolation");
const {
  eventHasRunningAdvancedQuiz,
  copyAdvancedQuizzesForDuplicate,
  resetAdvancedQuizzesOnStartReal,
  nextPlaylistOrder,
  listEventQuizzes,
} = require("./lib/advancedQuizService");
const {
  listEventContests,
  copyContestsForDuplicate,
} = require("./lib/contestService");
const { listParticipantQuizzes } = require("./lib/advancedQuizPlay");
const {
  loadEventParticipationStatuses,
} = require("./lib/pollParticipationStatus");
const { recordAdminJournal, listAdminJournal } = require("./lib/adminJournal");
const { parseSensitiveIntervention, parseCriticalIntervention } = require("./lib/adminIntervention");
const {
  parseClassificationFilter,
  parseDataClassification,
  parseClassificationIds,
  applyDataClassification,
} = require("./lib/dataClassification");
const {
  listAdminUsers,
  getAdminUser,
  listUserOrganizers,
  listUserEvents,
  listUserPurchases,
  listTargetJournal,
  listAdminOrganizers,
  getAdminOrganizer,
  listOrganizerEvents,
  getOrganizerActivity,
  previewAccountDeletion,
  setAccountSuspended,
  setOrganizerVisibilityRestriction,
} = require("./lib/adminDirectory");
const { executeAccountDeletion } = require("./lib/executeAccountDeletion");
const {
  listPendingCloudinaryDeletions,
  retryPendingCloudinaryDeletion,
} = require("./lib/pendingCloudinaryDeletion");
const {
  listPersonalDataRequests,
  getPersonalDataRequest,
  createManualPersonalDataRequest,
  updatePersonalDataRequest,
} = require("./lib/personalDataRequests");
const { deleteOrganizerLead } = require("./lib/organizerLeadDeletion");
const { platformSetContributionsSuspended } = require("./lib/eventCommentsAdmin");
const {
  encryptSecret,
  decryptSecret,
  generateTotpSecret,
  verifyTotp,
  generateRecoveryCodes,
  hashRecoveryCode,
  otpauthUrl,
  MAX_FAILURES,
  LOCK_MS,
} = require("./lib/adminMfa");
const {
  generateInviteCode,
  hashInviteCode,
  verifyInviteCode,
  normalizeInviteCodeInput,
  isInviteProtectionEnabled,
  isMediaProtectionEnabled,
  canAccessProtectedSouvenirs,
  mapInviteAccessMeta,
  mapOwnerInviteJson,
} = require("./lib/eventInvites");
const {
  resolveDeliverableMediaUrl,
  migrateEventLandingMediaToProtected,
  toProtectedUrlMarker,
  isProtectedUrlMarker,
} = require("./lib/protectedMedia");
const {
  hashPassword,
  verifyPassword,
  signToken,
  verifyToken,
  readTokenFromRequest,
  setAuthCookie,
  clearAuthCookie,
} = require("./lib/auth");
const {
  createAuthSession,
  resolveAccountAuthFromRequest,
  resolveAccountToken,
  listAuthSessions,
  revokeAuthSession,
  revokeOtherAuthSessions,
  bumpAuthTokenVersionAndRevokeOthers,
} = require("./lib/authSession");
const {
  requestEmailVerification,
  requestEmailChange,
  resendEmailChange,
  cancelEmailChange,
  confirmEmailActionToken,
} = require("./lib/emailActions");
const { changeAccountPassword } = require("./lib/accountPassword");
const {
  listSecurityActivity,
  recordSecurityActivity,
  ACTIVITY_TYPES,
  SECURITY_ACTIVITY_RETENTION_DAYS,
} = require("./lib/securityActivity");
const { assertSameOriginMutation } = require("./lib/sameOriginMutation");
const {
  requestPasswordReset,
  resetPasswordWithToken,
  GENERIC_OK_MESSAGE,
} = require("./lib/passwordReset");
const {
  collectAndBuildPersonalDataZip,
  listAccountConsents,
} = require("./lib/personalDataExport");
const {
  createAccountDeletionRequest,
  getPendingDeletionRequest,
} = require("./lib/accountDeletionRequest");
const {
  parseCguAcceptanceInput,
  recordCguAcceptance,
  getCguAcceptanceStatus,
  getCguDocumentVersion,
  listLiveEventIdsForCguGate,
} = require("./lib/cguAcceptance");
const {
  parseCgvAcceptanceInput,
  recordCgvAcceptance,
  attachCgvAcceptanceToPayment,
  getCgvDocumentVersion,
} = require("./lib/cgvAcceptance");
const { isDisallowedDemoQuestionText } = require("./lib/demoQuestionGuard");
const {
  validateQuestionTextLength,
  validateOptionCount,
  validateContestPrizeInput,
  remapOrderIgnoringEmptyRows,
  optionRowsHaveEmpty,
} = require("./lib/questionWriteLimits");
const {
  assertEventOwnedBy,
  assertPollOwnedBy,
} = require("./lib/eventAccess");
const {
  authorizeProjectionSocketCommand,
  enqueueProjectionSocketCommand,
} = require("./lib/socketProjectionAuth");
const {
  buildAccountAnalyticsPayload,
  resolveAccountAnalyticsRange,
  toReadonlyAccountAnalyticsPayload,
  accountPeriodLabelFr,
} = require("./lib/accountAnalytics");
const {
  buildAccountAnalyticsCsv,
} = require("./lib/accountAnalyticsExportCsv");
const {
  buildAccountAnalyticsExcelWorkbook,
} = require("./lib/accountAnalyticsExportExcel");
const {
  accountAnalyticsQueryHasFilters,
} = require("./lib/accountAnalyticsExportShared");
const {
  EVENT_VISIBILITY,
  eventLandingRobots,
  validateVisibilityChange,
  visibilityApiFields,
  isDiscoverEligible,
} = require("./lib/eventVisibility");
const {
  ERROR_CODE: PUBLIC_TEST_PARTICIPATION_LOCKED,
  QUERY_PARAM: REHEARSAL_QUERY_PARAM,
  isPublicTestParticipationLocked,
  verifyRehearsalAccessToken,
  readRehearsalGrantFromRequest,
  setRehearsalGrantCookie,
  evaluatePublicTestParticipationAccess,
  buildPublicTestWaitingPayload,
  publicTestParticipationApiFields,
} = require("./lib/publicTestParticipation");
const {
  CONSULTATION_MODE,
  normalizeConsultationMode,
  consultationModeApiFields,
  evaluateSetConsultationMode,
  evaluateOpenSelfServiceConsultation,
  evaluateCloseSelfServiceConsultation,
  buildNormalizeLivePollsPlan,
  snapshotSelfServiceSelectedPollIds,
  buildRestoreSelfServicePollsPlan,
  canAcceptSelfServiceVote,
  evaluateSetSelfServiceOpenPolls,
  buildSelfServiceCatalog,
  isSelfServiceCatalogType,
  isSelfServicePublicPollStatus,
  isSelfServicePubliclyVisiblePoll,
  normalizeSelfServiceSelectedPollIds,
} = require("./lib/consultationMode");
const {
  normalizeDiscoverCity,
  parseDiscoverStartsAt,
  normalizeThemeRef,
} = require("./lib/discoverCatalog");
const {
  buildDiscoverEventsQuery,
  filterDiscoverRowsByCategory,
  validateEventThemes,
  mapDiscoverEventCard,
  resolveDiscoverCategory,
  parseDiscoverFavoritesFlag,
  parseDiscoverLimit,
  parseDiscoverOffset,
} = require("./lib/discoverEvents");
const {
  sanitizeTemplateSettings,
  extractSettingsFromEvent,
  settingsToEventCreateData,
  mapEventTemplateJson,
} = require("./lib/eventTemplates");
const {
  PROFILE_TYPES,
  parseProfileType,
  normalizeDisplayName,
  normalizeProfileSlug,
  allocateUniqueProfileSlug,
  findProfileBySlugOrAliasOrId,
  changeProfileSlugPreservingAlias,
  isProfilePubliclyVisible,
  mapOwnerProfileJson,
  mapPublicProfileJson,
  mapDiscoverOrganizerCard,
  buildEventAboutSnapshotFromProfile,
  parseOptionalProfileFields,
} = require("./lib/organizerProfiles");
const {
  canFavoriteEvent,
  canFollowProfile,
  mapFavoriteEventCard,
  mapFollowingOrganizerCard,
} = require("./lib/favoritesFollows");
const {
  recordAccountEventParticipation,
  recordAccountParticipationFromAcceptedVote,
  mapParticipationEventCard,
} = require("./lib/eventParticipations");
const {
  mapSitemapEventEntries,
  sitemapEventsWhere,
} = require("./lib/seoSitemap");
const { buildLandingFeedItems } = require("./lib/landingFeed");
const {
  PUBLIC_POLL_SURFACE,
  filterPollsForPublicSurface,
  landingFeedResultPollsWhere,
} = require("./lib/publicPollVisibility");
const {
  miniSiteApiFields,
  MINI_SITE_AVAILABLE_OPTIONAL_FLAGS,
  resolveMiniSitePublicStatus,
  fetchMiniSitePublicStats,
  pickLatestPublicNews,
} = require("./lib/miniSite");
const {
  mapMiniSiteExchangesPublic,
  withExchangesMiniSiteTab,
} = require("./lib/eventComments");
const {
  buildMinisiteResultsList,
  buildMinisiteResultDetail,
} = require("./lib/miniSiteResults");
const {
  JOURNAL_TITLE_MAX,
  JOURNAL_BODY_MAX,
  buildMinisiteJournal,
  buildMinisiteJournalEntryDetail,
  buildMinisiteJournalNewsDetail,
} = require("./lib/miniSiteJournal");
const {
  resolveGalleryPhotoLimit,
  buildMinisiteGallery,
} = require("./lib/miniSiteGallery");
const {
  ARTICLE_STATUS,
  DEFAULT_ARTICLE_LIMIT,
  ARTICLE_TITLE_MAX,
  ADMIN_ARTICLE_LIST_SELECT,
  resolveArticleLimit,
  parseArticleLimitInput,
  canCreateArticle,
  nextPublishFields,
  nextHideFields,
  normalizeArticleTitleInput,
  normalizeArticleDekInput,
  articleCoverPublicIdBelongsToEvent,
  sanitizeArticleBodyDoc,
  assertArticleQuestionPollsForEvent,
  assertArticleResultPollsForEvent,
  canInsertArticleResults,
  mapArticleAdminJson,
  resolvePublicArticleResults,
  collectArticleQuestionPollIds,
  collectArticleResultPollIds,
  collectArticleReferencedPollIds,
  ARTICLE_RESULT_NODE,
  normalizeArticleQuestionPollId,
} = require("./lib/eventArticles");
const {
  MAX_ABOUT_PARTNERS,
  ABOUT_NAME_MAX,
  ABOUT_BIO_MAX,
  ABOUT_PHONE_MAX,
  ABOUT_PARTNER_NAME_MAX,
  normalizeAboutHttpUrl,
  normalizeAboutEmail,
  normalizeAboutText,
  normalizeAboutSocialLinks,
  mapAboutPartnerJson,
  buildMinisiteAbout,
  aboutAdminFields,
} = require("./lib/miniSiteAbout");
const {
  CAPTION_MAX,
  PROGRAM_TITLE_MAX,
  PROGRAM_TIME_MAX,
  META_DATE_MAX,
  META_VENUE_MAX,
  META_HOURS_MAX,
  PROGRAM_MAX_ITEMS,
  MESSAGE_TITLE_MAX,
  MESSAGE_BODY_MAX,
  sortLandingProgramItems,
  normalizeOptionalBoundedText,
  normalizeProgramTimeLabelInput,
  isValidProgramTitle,
  normalizeLandingCaption,
  normalizeLandingMessagePhotoIds,
  parseStoredLandingPhotoIds,
  removePhotoIdFromList,
  collectReferencedMessagePhotoIds,
  MESSAGE_PHOTOS_MAX,
} = require("./lib/landingEventPresentation");
const {
  STATUS_ACTIVE,
  STATUS_REPLACED,
  createPollExclusiveQueue,
  resolveReplaceContestWinnerPlan,
} = require("./lib/contestWinnerReplace");
const {
  canReplayTestPollOnServer,
  canReplaySelfServicePollOnServer,
  getReplayTestPollDeletionPlan,
  buildReplayTestPollEventPatch,
  attachParticipationResetSignal,
} = require("./lib/testModeReplayPoll");
const {
  shouldIncludePollInEventLivePayload,
  buildEventLiveUpdatedPayload,
} = require("./lib/eventLiveSnapshot");
const {
  formCreateDataForPollType,
  resolveLeadSubmitPayload,
  resolvePollFormDefinition,
  sanitizeClientFormDefinition,
  validateClientFormDefinitionLimits,
  collectUsedFormIdsFromAnswers,
  resolveAnswersForDisplay,
  evaluateFormDefinitionSoftLock,
  definitionAllowsContestRules,
} = require("./lib/forms/formCapture");
const {
  parseLeadsListQuery,
  buildLeadsWhere,
  buildLeadsScopeWhere,
  computeLeadsKpis,
  mapLeadRow,
  LEAD_POLL_SELECT,
  EXPORT_MAX,
  DEFAULT_PAGE_SIZE,
} = require("./lib/organizerLeadsQuery");
const {
  leadsQueryHasFilters,
} = require("./lib/organizerContactsExportShared");
const { buildContactsCsv } = require("./lib/organizerContactsExportCsv");
const {
  buildContactsExcelWorkbook,
} = require("./lib/organizerContactsExportExcel");
const {
  setScreenBIndependentDisplay,
  getScreenBIndependentDisplay,
  clearScreenBIndependentDisplay,
} = require("./lib/screenBIndependentDisplay");
const {
  resolveFirstPlayablePollId,
  buildStartRealEventResetPatch,
  buildStartRealPollStatusUpdates,
  getStartRealDeletionScope,
  wipeStartRealParticipationData,
  wipeReplayTestPollParticipation,
  shouldPerformStartRealRuntimeReset,
  startRealResetAppliesToPlan,
} = require("./lib/startRealEventReset");
const {
  evaluatePollPatchGuards,
  pollPatchRequestsQuizCorrectChange,
} = require("./lib/pollPatchGuards");
const {
  PRISMA_POLL_TYPES,
  resolvePatchPollTypeChange,
  typeChangePersistencePatch,
} = require("./lib/pollTypeMapping");
const {
  normalizePollDescription,
  resolvePollDescriptionPatch,
  isPollDescriptionUnchanged,
  isPollOpenForVotes,
  evaluatePollDescriptionChangeGuards,
} = require("./lib/pollDescription");
const {
  pollDescriptionForApi,
  mapRegieEventPollJson,
} = require("./lib/regieEventPollJson");
const {
  resolvePatchOptionsRequest,
  applyPollOptionsPatch,
} = require("./lib/applyPollOptionsPatch");
const {
  evaluatePlaylistReorderGuards,
} = require("./lib/playlistPollGuards");
const { applyEventPollsReorder } = require("./lib/reorderEventPolls");
const {
  buildLiveResumePoint,
  resolveLiveResumePoint,
  resolveResumePollStatus,
  CONTEST_DRAWN_REOPEN_ERROR,
  evaluateReprojectResultsGate,
  evaluateReopenVoteGate,
  buildResumeRestoreData,
  liveResumePointApiField,
} = require("./lib/liveResumePoint");
const { Prisma } = require("@prisma/client");

/**
 * REGIE.1 — dans une transaction verrouillée : point de reprise à écrire avant de
 * quitter la question à l’antenne. Un point existant et encore valide est conservé.
 * @returns {Promise<object | undefined>} valeur JSON à écrire, ou undefined si inchangé
 */
async function liveResumePointBeforeLeavingAntenna(tx, event, targetPollId) {
  if (
    normalizeConsultationMode(event?.consultationMode) ===
    CONSULTATION_MODE.SELF_SERVICE
  ) {
    return undefined;
  }
  const polls = await tx.poll.findMany({
    where: { eventId: event.id, advancedQuizQuestion: { is: null } },
    select: { id: true, status: true },
  });
  const point = resolveLiveResumePoint(event.liveResumePoint, polls);
  if (point) {
    // Retour sur la question interrompue : il n’y a plus rien à reprendre.
    return point.pollId === String(targetPollId) ? Prisma.DbNull : undefined;
  }
  if (!event.activePollId || String(event.activePollId) === String(targetPollId)) {
    return undefined;
  }
  const antenna = polls.find((p) => String(p.id) === String(event.activePollId));
  return buildLiveResumePoint(event, antenna?.status) || undefined;
}

/** REGIE.1 — efface le point de reprise si sa question vient d’être supprimée. */
async function clearLiveResumePointIfPollGone(eventId, deletedPollId) {
  const event = await prisma.event.findUnique({
    where: { id: eventId },
    select: { liveResumePoint: true },
  });
  const point = require("./lib/liveResumePoint").parseLiveResumePoint(
    event?.liveResumePoint,
  );
  if (point && String(point.pollId) === String(deletedPollId || "")) {
    await prisma.event.update({
      where: { id: eventId },
      data: { liveResumePoint: Prisma.DbNull },
    });
  }
}

/** REGIE.1 — garde commune des retours sur une question passée (dans la transaction). */
async function refusePastPollReturn(tx, pollId, evaluate, extra = {}) {
  const poll = await tx.poll.findUnique({
    where: { id: pollId },
    include: { event: true },
  });
  if (!poll) return { ok: false, status: 404, error: "Sondage introuvable." };
  const gate = evaluate({
    event: poll.event,
    poll,
    selfService:
      normalizeConsultationMode(poll.event?.consultationMode) ===
      CONSULTATION_MODE.SELF_SERVICE,
    ...extra,
  });
  if (!gate.ok) return gate;
  const resumePoint = await liveResumePointBeforeLeavingAntenna(tx, poll.event, poll.id);
  return { ok: true, poll, resumePoint };
}
const { applyEventPollDelete } = require("./lib/deleteEventPoll");
const {
  lockEventForAntenna,
  lockPollForAntenna,
  resolveNextAntennaPoll,
} = require("./lib/liveAntennaLock");
const { lockPollRowForMutation } = require("./lib/pollVoteCoordination");
const { submitVote: submitVoteRecord } = require("./lib/submitVote");
const {
  evaluateSkipPollGuards,
  resolveSkipPollPlaylist,
  isContestPoll: isSkipContestPoll,
  isContestQuotaReached,
} = require("./lib/skipEventPoll");
const {
  voteSessionRateLimitKey,
  voteIpRateLimitKey,
} = require("./lib/voteRateLimitKeys");
const {
  countDistinctParticipantsForEvent,
  fetchPollVoteAggregates,
  fetchEventOptionVoteCounts,
  fetchEventRankingParticipantCounts,
  fetchEventContributionParticipantCounts,
  fetchAnalyticsParticipantsByPoll,
  fetchAnalyticsVoteTimelineMinutes,
  fetchEventVoteParticipantCounts,
  attachVoteAggregatesToPoll,
  resolveVoteCountsFromPoll,
} = require("./lib/voteAggregates");
const {
  fetchAnsweredQuestionsHistogram,
  fetchOptionVoteCountsByPoll,
  buildLot2aAnalyticsPayload,
  isProposedQuestion,
} = require("./lib/eventAnalyticsLot2a");
const {
  loadEventAnalyticsExportDataset,
} = require("./lib/eventAnalyticsExportData");
const {
  buildResultsCsv,
  buildAnalysisCsv,
} = require("./lib/eventAnalyticsExportCsv");
const { buildExcelWorkbook } = require("./lib/eventAnalyticsExportExcel");
const {
  buildPdfReport,
} = require("./lib/eventAnalyticsExportPdf");
const { syncParticipantsUsedFromVotes } = require("./lib/participantCapacity");
const {
  createPollUpdatedCoalescer,
} = require("./lib/pollUpdatedCoalesce");
const {
  PARTICIPANT_PACK_SIZES,
  parseParticipantPackSize,
  packSizeFromPlanType,
  planTypeForPackSize,
  listParticipantPacksPublic,
  PARTICIPANT_PACKS,
} = require("./lib/participantPacks");
const {
  listCatalogOffersPublic,
  listParticipantPacksFromCatalog,
  resolveStripePriceIdForOffer,
  seedOfferCatalog,
  assertStripePriceMatchesCatalogAmount,
} = require("./lib/offerCatalog");
const {
  StripeModeError,
  assertStripeSecretIsTest,
  assertStripeObjectIsTestMode,
  getStripeModeStatus,
} = require("./lib/stripeModeGuard");
const {
  CHECKOUT_QTY_MAX,
  parseCheckoutQuantity,
  expectedAmountTtcCents,
  resolveActivationCreditsFromSession,
} = require("./lib/checkoutQuantity");
const {
  LEDGER_KINDS,
  ACTIVATION_SOURCES,
  parseTypedCapacity,
  summarizeActivationStock,
  grantTypedActivations,
  revokeCreditsSafely,
  normalizeHistoryMovement,
} = require("./lib/activationLedger");
const {
  parseBillingProfileInput,
  serializeBillingProfile,
  assessSellerFiscalReadiness,
} = require("./lib/billingProfile");
const {
  ensureStripeCustomer,
  resolveInvoiceFromCheckoutSession,
  attachInvoiceToPayment,
  checkoutInvoiceOptions,
  INVOICE_MEMO,
  STRIPE_PDF_AMOUNT_DUE_NOTE,
} = require("./lib/stripeCustomer");
const { planCapacityTopUp } = require("./lib/capacityTopUp");
const {
  FREE_PARTICIPANTS_LIMIT,
  FREE_PLAN_TYPE,
  wantsFreeStartReal,
} = require("./lib/freeOffer");

/** Anti double-clic rejeu TEST (sérialise par pollId). */
const runReplayTestExclusive = createPollExclusiveQueue();

/** Anti double-clic tirage / remplacement (sérialise par pollId). */
const runContestDrawExclusive = createPollExclusiveQueue();

/** Socket.IO serveur — renseigné après `new Server` (webhooks Stripe). */
/** @type {import("socket.io").Server | null} */
let liveIo = null;

/** Origine publique de l’API (URLs absolues assets /join). */
const PUBLIC_API_ORIGIN = (
  process.env.PUBLIC_API_ORIGIN || "http://localhost:4000"
).replace(/\/$/, "");
const UPLOAD_ROOT = path.join(__dirname, "uploads");
/** Photos personnelles — hors static `/uploads` (jamais URL publique). */
const PRIVATE_USER_PHOTO_ROOT = path.join(__dirname, "private-uploads", "user-photos");

function ensureUploadRoot() {
  try {
    fs.mkdirSync(UPLOAD_ROOT, { recursive: true });
  } catch (_) {
    /* ignore */
  }
}
function ensurePrivateUserPhotoRoot() {
  try {
    fs.mkdirSync(PRIVATE_USER_PHOTO_ROOT, { recursive: true });
  } catch (_) {
    /* ignore */
  }
}
ensureUploadRoot();
ensurePrivateUserPhotoRoot();

/**
 * Résout une URL affichable pour la photo personnelle (owner only).
 * @param {string | null | undefined} storedRef
 * @param {string} userId
 * @returns {string | null}
 */
function resolveUserPhotoDisplayUrl(storedRef, userId) {
  const parsed = parseStoredPhotoRef(storedRef);
  if (!parsed) return null;
  if (parsed.kind === "cldauth") {
    try {
      return signedAuthenticatedImageUrl(parsed.publicId, {
        ttlSec: 15 * 60,
        width: 400,
      });
    } catch {
      return null;
    }
  }
  if (parsed.kind === "private") {
    // Endpoint auth — pas de fichier sous /uploads public.
    return `${PUBLIC_API_ORIGIN}/me/profile/photo`;
  }
  return null;
}

/**
 * Best-effort suppression du stockage photo.
 * @param {string | null | undefined} storedRef
 */
async function destroyStoredUserPhoto(storedRef) {
  const parsed = parseStoredPhotoRef(storedRef);
  if (!parsed) return;
  if (parsed.kind === "cldauth") {
    await destroyCloudinaryByPublicId(parsed.publicId, { type: "authenticated" });
    return;
  }
  if (parsed.kind === "private") {
    const full = path.join(PRIVATE_USER_PHOTO_ROOT, parsed.filename);
    try {
      if (fs.existsSync(full)) fs.unlinkSync(full);
    } catch (_) {
      /* ignore */
    }
  }
}

/**
 * @param {string | null | undefined} stored
 * @returns {string | null}
 */
function absolutizeStoredAssetUrl(stored) {
  if (stored == null || typeof stored !== "string") return null;
  const t = stored.trim();
  if (!t) return null;
  if (/^https?:\/\//i.test(t)) return t;
  const p = t.startsWith("/") ? t : `/${t}`;
  return `${PUBLIC_API_ORIGIN}${p}`;
}

/**
 * @param {import("@prisma/client").Event | null | undefined} event
 */
function eventCustomizationJson(event) {
  if (!event) {
    return {
      description: null,
      logoUrl: null,
      backgroundUrl: null,
      primaryColor: null,
      themeMode: null,
      backgroundOverlayStrength: null,
      roomBackgroundColor: null,
      infoSectionTitle: null,
      infoSectionText: null,
      infoPrimaryCtaLabel: null,
      infoPrimaryCtaUrl: null,
      infoSecondaryCtaLabel: null,
      infoSecondaryCtaUrl: null,
      infoShowOnFinished: true,
      landingEnabled: false,
      landingCoverUrl: null,
      landingTitle: null,
      landingDescription: null,
      landingEventDate: null,
      landingVenue: null,
      landingHours: null,
      landingIntroTitle: null,
      landingIntroBody: null,
      landingIntroPhotoIds: [],
      landingThanksTitle: null,
      landingThanksBody: null,
      landingThanksPhotoIds: [],
      landingKeepPhotosAfter: true,
      landingKeepResultsAfter: true,
      landingKeepMessagesAfter: true,
      ...aboutAdminFields(null),
      ...miniSiteApiFields(null, { allowOptionalTabs: true }),
    };
  }
  return {
    description: event.description ?? null,
    logoUrl: absolutizeStoredAssetUrl(event.logoUrl),
    backgroundUrl: absolutizeStoredAssetUrl(event.backgroundUrl),
    primaryColor: event.primaryColor ?? null,
    themeMode: event.themeMode ?? null,
    backgroundOverlayStrength: event.backgroundOverlayStrength ?? null,
    roomBackgroundColor: event.roomBackgroundColor ?? null,
    infoSectionTitle: event.infoSectionTitle ?? null,
    infoSectionText: event.infoSectionText ?? null,
    infoPrimaryCtaLabel: event.infoPrimaryCtaLabel ?? null,
    infoPrimaryCtaUrl: event.infoPrimaryCtaUrl ?? null,
    infoSecondaryCtaLabel: event.infoSecondaryCtaLabel ?? null,
    infoSecondaryCtaUrl: event.infoSecondaryCtaUrl ?? null,
    infoShowOnFinished:
      typeof event.infoShowOnFinished === "boolean"
        ? event.infoShowOnFinished
        : true,
    landingEnabled: Boolean(event.landingEnabled),
    landingCoverUrl: absolutizeStoredAssetUrl(event.landingCoverUrl),
    landingTitle: event.landingTitle ?? null,
    landingDescription: event.landingDescription ?? null,
    landingEventDate: event.landingEventDate ?? null,
    landingVenue: event.landingVenue ?? null,
    landingHours: event.landingHours ?? null,
    landingIntroTitle: event.landingIntroTitle ?? null,
    landingIntroBody: event.landingIntroBody ?? null,
    landingIntroPhotoIds: parseStoredLandingPhotoIds(event.landingIntroPhotoIds),
    landingThanksTitle: event.landingThanksTitle ?? null,
    landingThanksBody: event.landingThanksBody ?? null,
    landingThanksPhotoIds: parseStoredLandingPhotoIds(
      event.landingThanksPhotoIds,
    ),
    landingKeepPhotosAfter: event.landingKeepPhotosAfter !== false,
    landingKeepResultsAfter: event.landingKeepResultsAfter !== false,
    landingKeepMessagesAfter: event.landingKeepMessagesAfter !== false,
    ...aboutAdminFields(event),
    ...miniSiteApiFields(event, { allowOptionalTabs: true }),
  };
}

/**
 * Résout des IDs showcase → photos publiques (ordre conservé).
 * Inclut les photos message-only (showInGallery=false).
 * @param {string[]} ids
 * @param {Array<{ id: string; url: string; caption?: string | null; createdAt?: Date | string; showInGallery?: boolean }>} showcasePhotos
 */
function resolveLandingMessagePhotos(ids, showcasePhotos, eventForMedia) {
  const byId = new Map(
    (showcasePhotos || []).map((p) => [String(p.id), p]),
  );
  const out = [];
  for (const id of ids || []) {
    const p = byId.get(String(id));
    if (!p) continue;
    out.push({
      id: String(p.id),
      url: eventForMedia
        ? resolveDeliverableMediaUrl(
            p.url,
            p.cloudinaryPublicId,
            eventForMedia,
            absolutizeStoredAssetUrl,
          )
        : isProtectedUrlMarker(p.url)
          ? null
          : absolutizeStoredAssetUrl(p.url),
      caption:
        typeof p.caption === "string" && p.caption.trim()
          ? p.caption.trim()
          : null,
    });
  }
  return out;
}

/**
 * JSON public/admin d'une photo showcase (galerie ou message-only).
 * @param {{ id: string; url: string; caption?: string | null; createdAt: Date | string; showInGallery?: boolean }} p
 */
function mapShowcasePhotoJson(p, eventForMedia) {
  const url = eventForMedia
    ? resolveDeliverableMediaUrl(
        p.url,
        p.cloudinaryPublicId,
        eventForMedia,
        absolutizeStoredAssetUrl,
      )
    : isProtectedUrlMarker(p.url)
      ? null
      : absolutizeStoredAssetUrl(p.url);
  return {
    id: p.id,
    url,
    caption:
      typeof p.caption === "string" && p.caption.trim()
        ? p.caption.trim()
        : null,
    showInGallery: p.showInGallery !== false,
    sortOrder:
      typeof p.sortOrder === "number" && Number.isFinite(p.sortOrder)
        ? p.sortOrder
        : 0,
    createdAt:
      p.createdAt instanceof Date
        ? p.createdAt.toISOString()
        : String(p.createdAt || ""),
  };
}

/**
 * Lot F — accès souvenirs Landing (owner / admin / grant).
 * @param {Record<string, any>} event
 * @param {import("express").Request} req
 */
async function resolveLandingSouvenirAccess(event, req) {
  // JWT de compte versionné (révocable) — distinct des jetons invité / partage.
  const token = readTokenFromRequest(req);
  const accountAuth = await resolveAccountToken(token);
  const userId = accountAuth.ok ? accountAuth.userId : "";
  let isAdmin = false;
  let hasGuestGrant = false;
  if (userId) {
    if (event.userId && event.userId === userId) {
      return {
        userId,
        isOwner: true,
        isAdmin: false,
        hasGuestGrant: false,
        allowed: true,
      };
    }
    const sessionUser = await prisma.user.findUnique({
      where: { id: userId },
      select: { role: true },
    });
    isAdmin = String(sessionUser?.role || "").toUpperCase() === "ADMIN";
    if (!isAdmin && isInviteProtectionEnabled(event)) {
      const grant = await prisma.eventGuestAccess.findUnique({
        where: {
          userId_eventId: { userId, eventId: event.id },
        },
        select: { id: true },
      });
      hasGuestGrant = Boolean(grant);
    }
  }
  const allowed = canAccessProtectedSouvenirs({
    event,
    userId: userId || null,
    isAdmin,
    hasGuestGrant,
  });
  return {
    userId: userId || null,
    isOwner: Boolean(userId && event.userId && event.userId === userId),
    isAdmin,
    hasGuestGrant,
    allowed,
  };
}

/**
 * @param {{ secureUrl: string; publicId: string; deliveryType?: string }} uploadResult
 * @param {{ mediaProtectionEnabled?: boolean }} event
 */
function persistProtectedUploadFields(uploadResult, event) {
  if (isMediaProtectionEnabled(event) || uploadResult.deliveryType === "authenticated") {
    return {
      url: toProtectedUrlMarker(uploadResult.publicId),
      cloudinaryPublicId: uploadResult.publicId,
    };
  }
  return {
    url: uploadResult.secureUrl,
    cloudinaryPublicId: uploadResult.publicId,
  };
}

/** Best-effort destroy upload ou authenticated. */
function destroyLandingCloudinaryAsset(publicId) {
  const id = typeof publicId === "string" ? publicId.trim() : "";
  if (!id) return;
  void destroyCloudinaryByPublicId(id, { type: "authenticated" }).then((ok) => {
    if (!ok) void destroyCloudinaryByPublicId(id, { type: "upload" });
  });
}

/**
 * Supprime les photos message-only non référencées par intro/thanks
 * (ne touche jamais aux photos de galerie ni aux fichiers encore partagés).
 * @param {string} eventId
 */
async function pruneUnreferencedMessageOnlyPhotos(eventId) {
  const event = await prisma.event.findUnique({
    where: { id: eventId },
    select: {
      landingIntroPhotoIds: true,
      landingThanksPhotoIds: true,
    },
  });
  if (!event) return;
  const referenced = collectReferencedMessagePhotoIds(event);
  const orphans = await prisma.eventLandingShowcasePhoto.findMany({
    where: {
      eventId,
      showInGallery: false,
      ...(referenced.size > 0 ? { id: { notIn: [...referenced] } } : {}),
    },
  });
  for (const row of orphans) {
    await prisma.eventLandingShowcasePhoto.delete({ where: { id: row.id } });
    void destroyCloudinaryByPublicId(row.cloudinaryPublicId);
  }
}

/**
 * Retire photoId des tableaux intro/thanks de l'événement (association seule).
 * @param {string} eventId
 * @param {string} photoId
 */
async function scrubPhotoIdFromEventMessages(eventId, photoId) {
  const event = await prisma.event.findUnique({
    where: { id: eventId },
    select: {
      landingIntroPhotoIds: true,
      landingThanksPhotoIds: true,
    },
  });
  if (!event) return;
  const intro = removePhotoIdFromList(
    parseStoredLandingPhotoIds(event.landingIntroPhotoIds),
    photoId,
  );
  const thanks = removePhotoIdFromList(
    parseStoredLandingPhotoIds(event.landingThanksPhotoIds),
    photoId,
  );
  const prevIntro = parseStoredLandingPhotoIds(event.landingIntroPhotoIds);
  const prevThanks = parseStoredLandingPhotoIds(event.landingThanksPhotoIds);
  if (
    intro.join(",") === prevIntro.join(",") &&
    thanks.join(",") === prevThanks.join(",")
  ) {
    return;
  }
  await prisma.event.update({
    where: { id: eventId },
    data: {
      landingIntroPhotoIds: intro.length ? intro : null,
      landingThanksPhotoIds: thanks.length ? thanks : null,
    },
  });
}

const LANDING_MESSAGE_MAX_LEN = 500;
const landingLikeLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Trop de likes. Réessayez plus tard." },
});

/** Soft refresh résultats mini-site — plafond large pour salles jusqu’à ~1000. */
const minisiteResultsLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 120,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Trop de requêtes. Réessayez plus tard." },
});

/** V1B Lot 2.1 — quota dédié POST /me/participations (même seuil, compteur distinct). */
const accountParticipationLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 120,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Trop de requêtes. Réessayez plus tard." },
});

const CUSTOM_THEME_MODES = new Set(["dark", "light", "auto"]);
const CUSTOM_OVERLAY = new Set(["low", "medium", "strong"]);
const MAX_EVENT_LANDING_PHOTOS = 50;
/** Plafond absolu technique (garde-fou) ; la limite produit = Event.galleryPhotoLimit (défaut 10). */
const MAX_EVENT_LANDING_SHOWCASE_PHOTOS = 500;

const uploadMiddleware = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter(_req, file, cb) {
    const ok = /^image\/(jpeg|png|gif|webp)$/i.test(file.mimetype);
    cb(null, ok);
  },
}).single("file");

const app = express();
app.set("trust proxy", 1);

/**
 * Anti-abus vote : clé principale = voterSessionId (Wi‑Fi partagé OK).
 * Plafond IP large : freine un flood bot sans bloquer une salle sur une IP.
 */
const voteSessionLimiter = rateLimit({
  windowMs: 1000,
  max: 8,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: voteSessionRateLimitKey,
  validate: { keyGeneratorIpFallback: false },
  message: { error: "Trop de tentatives de vote. Réessayez." },
});

const voteIpBurstLimiter = rateLimit({
  windowMs: 1000,
  max: 400,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: voteIpRateLimitKey,
  validate: { keyGeneratorIpFallback: false },
  message: { error: "Trop de votes depuis ce réseau. Réessayez." },
});

const authAttemptLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Trop de tentatives. Réessayez plus tard." },
});

/** V1A Lot 5 — envoi / confirmation e-mail (plafonds distincts du login). */
const emailActionLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Trop de tentatives e-mail. Réessayez plus tard." },
});

const securitySessionsLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Trop de requêtes. Réessayez plus tard." },
});

/** Lot F — limitation des essais de code d’invitation. */
const inviteRedeemLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Trop de tentatives de code. Réessayez plus tard." },
});

/** Tableau de bord compte — consultation readonly via token (anti-énumération / brute-force). */
const accountAnalyticsShareLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Trop de requêtes. Réessayez plus tard." },
});

/** V1A Lot 6.2 — export / demande suppression (plafonds serrés). */
const personalDataExportLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Trop d’exports. Réessayez plus tard." },
});

const accountDeletionRequestLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Trop de tentatives. Réessayez plus tard." },
});

/** CORS navigateur → API (www + localhost + Previews Vercel AVOTE uniquement). */
function resolveCorsOrigin(origin, callback) {
  corsOriginCallback(origin, callback);
}

const PORT = process.env.PORT || 4000;

let stripeClient = null;
function getStripeClient() {
  if (stripeClient) return stripeClient;
  const secret = String(process.env.STRIPE_SECRET_KEY || "").trim();
  assertStripeSecretIsTest(secret);
  stripeClient = new Stripe(secret, { apiVersion: "2025-04-30.basil" });
  return stripeClient;
}

/** Bloque toute op financière si la config Stripe n’est pas MODE TEST. */
function assertFinancialStripeReady() {
  const status = getStripeModeStatus();
  if (!status.financialOpsAllowed) {
    if (status.mode === "live") {
      throw new StripeModeError(
        "AVOTE refuse les clés Stripe Live. Utilisez exclusivement une clé test (sk_test_…).",
        "STRIPE_LIVE_FORBIDDEN",
      );
    }
    if (status.mode === "missing") {
      throw new StripeModeError(
        "STRIPE_SECRET_KEY manquant.",
        "STRIPE_SECRET_MISSING",
      );
    }
    throw new StripeModeError(
      "Configuration Stripe incohérente (MODE TEST requis).",
      "STRIPE_SECRET_INVALID",
    );
  }
  assertStripeSecretIsTest(process.env.STRIPE_SECRET_KEY);
}

/**
 * Ancien champ liveState dérivé pour compat (chrono, clients legacy).
 * @param {import("@prisma/client").VoteState | string} voteState
 * @param {import("@prisma/client").DisplayState | string} displayState
 */
function computeLiveState(voteState, displayState) {
  const vs = String(voteState ?? "CLOSED").toUpperCase();
  const ds = String(displayState ?? "WAITING").toUpperCase();
  if (ds === "BLACK") return "PAUSED";
  if (ds === "WAITING") return "WAITING";
  if (ds === "RESULTS") return "RESULTS";
  if (ds === "QUESTION" && vs === "OPEN") return "VOTING";
  return "WAITING";
}

/** @param {string} pollId */
function roomPourPoll(pollId) {
  return `poll_${pollId}`;
}

/** @param {string} eventId */
function roomPourEvent(eventId) {
  return `event_${eventId}`;
}

/**
 * @param {string} eventId
 * @param {string} screenId
 */
function roomPourScreen(eventId, screenId) {
  return `screen_${eventId}__${screenId}`;
}

/**
 * @param {unknown} raw
 * @returns {string | null}
 */
function normalizeScreenId(raw) {
  if (raw == null) return null;
  const id = String(raw).trim();
  if (!id) return null;
  if (!/^[A-Za-z0-9_-]{1,24}$/.test(id)) return null;
  return id.toLowerCase();
}

/** Id de présence socket : principal sans sid URL → "main", sinon id normalisé (ex. "b"). */
const MAIN_SCREEN_PRESENCE_ID = "main";

/**
 * @param {unknown} raw
 * @returns {string | null}
 */
function screenPresenceId(raw) {
  const sid = normalizeScreenId(raw);
  return sid || MAIN_SCREEN_PRESENCE_ID;
}

/** @param {import("socket.io").Server} io @param {string} eventId */
async function emitAllScreenPresenceToAdmins(io, eventId) {
  await emitScreenPresenceToAdmins(io, eventId, MAIN_SCREEN_PRESENCE_ID);
  await emitScreenPresenceToAdmins(io, eventId, "b");
}

/**
 * Room écran = id événement brut (cuid), distinct de roomPourEvent (`event_…`).
 * @param {import("socket.io").Server} io
 */
async function emitScreenCountToAdmins(io, eventId) {
  const id = String(eventId).trim();
  if (!id) return;
  try {
    const sockets = await io.in(id).fetchSockets();
    const count = sockets.length;
    io.to(roomPourEvent(id)).emit("screen:count", { eventId: id, count });
  } catch (e) {
    console.error("screen:count", e);
  }
}

/**
 * @param {import("socket.io").Server} io
 * @param {string} eventId
 * @param {string} screenId
 */
async function emitScreenPresenceToAdmins(io, eventId, screenId) {
  const id = String(eventId).trim();
  const sid = normalizeScreenId(screenId);
  if (!id || !sid) return;
  try {
    const sockets = await io.in(roomPourScreen(id, sid)).fetchSockets();
    const count = sockets.length;
    io.to(roomPourEvent(id)).emit("screen:presence", {
      eventId: id,
      screenId: sid,
      count,
      connected: count > 0,
    });
  } catch (e) {
    console.error("screen:presence", e);
  }
}

const QUESTION_TIMER_RESET = {
  questionTimerTotalSec: null,
  questionTimerAccumulatedSec: 0,
  questionTimerStartedAt: null,
  questionTimerIsPaused: true,
};

/**
 * Transitions Live normales : nettoie un `screenDisplayState=RESULTS` collant
 * sans fusionner Screen et Salle. Préserve BLACK (projection avancée).
 *
 * @param {string | null | undefined} currentScreenDisplayState
 * @param {"close" | "prepare" | "open" | "show-results"} intent
 * @returns {"RESULTS" | "BLACK" | null | undefined}
 *   - valeur → écrire dans le patch
 *   - `undefined` → ne pas toucher le champ
 */
function screenDisplayStateForLiveTransition(currentScreenDisplayState, intent) {
  const sds = String(currentScreenDisplayState ?? "").toUpperCase();
  if (intent === "show-results") return "RESULTS";
  if (sds === "BLACK") return undefined;
  if (intent === "prepare" || intent === "open") return null;
  if (intent === "close" && sds === "RESULTS") return null;
  return undefined;
}

/**
 * G13 — Transition d’événement après fermeture de vote (chrono OU régie).
 * Les deux chemins doivent produire les mêmes axes pour le Screen CLOSED :
 * vote CLOSED × display WAITING × live WAITING + reset chrono.
 * Efface uniquement un `screenDisplayState=RESULTS` collant (préserve BLACK).
 * LOT-2 : pas d’auto-reveal pour Lead CRM / Concours.
 *
 * @param {{
 *   autoReveal?: boolean | null;
 *   autoRevealDelaySec?: number | null;
 *   displayState?: string | null;
 *   screenDisplayState?: string | null;
 * }} event
 * @param {{ type?: string | null; leadEnabled?: boolean | null } | null} [activePoll]
 * @returns {Record<string, unknown>}
 */
/**
 * Quiz déjà projeté en RESULTS pendant un vote encore ouvert : à la fermeture,
 * révéler sans exposer prématurément (pendant OPEN).
 * @param {{ type?: string | null; quizRevealed?: boolean | null } | null | undefined} poll
 * @param {{ displayState?: string | null } | null | undefined} event
 */
function shouldRevealQuizOnCloseAfterLiveResults(poll, event) {
  return (
    String(poll?.type || "").toUpperCase() === "QUIZ" &&
    poll?.quizRevealed !== true &&
    String(event?.displayState || "").toUpperCase() === "RESULTS"
  );
}

function buildEventDataAfterVoteClose(event, activePoll = null) {
  /** Quiz : Afficher (live) puis Fermer → garder RESULTS + révéler côté poll. */
  if (shouldRevealQuizOnCloseAfterLiveResults(activePoll, event)) {
    return {
      voteState: "CLOSED",
      displayState: "RESULTS",
      liveState: "RESULTS",
      screenDisplayState: "RESULTS",
      ...QUESTION_TIMER_RESET,
      autoRevealShowResultsAt: null,
    };
  }

  const delaySec = [3, 5, 10].includes(event?.autoRevealDelaySec)
    ? event.autoRevealDelaySec
    : 5;
  /** @type {Record<string, unknown>} */
  const data = {
    voteState: "CLOSED",
    displayState: "WAITING",
    liveState: "WAITING",
    ...QUESTION_TIMER_RESET,
  };
  const screenPatch = screenDisplayStateForLiveTransition(
    event?.screenDisplayState,
    "close",
  );
  if (screenPatch !== undefined) {
    data.screenDisplayState = screenPatch;
  }
  const allowAuto =
    shouldScheduleAutoRevealForPoll(activePoll) &&
    event?.autoReveal &&
    String(event?.displayState || "").toUpperCase() !== "RESULTS";
  if (allowAuto) {
    data.autoRevealShowResultsAt = new Date(Date.now() + delaySec * 1000);
  } else {
    data.autoRevealShowResultsAt = null;
  }
  return data;
}

/** Chrono scène : max 90 jours (Int Prisma suffit largement). */
const QUESTION_TIMER_SEC_MAX = 90 * 24 * 60 * 60;

/**
 * @param {import("@prisma/client").Event | null | undefined} event
 */
function questionTimerSnapshot(event) {
  if (!event || event.questionTimerTotalSec == null) return null;
  const total = event.questionTimerTotalSec;
  const accumulated = event.questionTimerAccumulatedSec ?? 0;
  const startedAt = event.questionTimerStartedAt;
  const isPaused = !!event.questionTimerIsPaused;
  const running = !isPaused && startedAt != null;
  let remainingSec = Math.max(0, total - accumulated);
  if (running) {
    const seg = Math.floor((Date.now() - startedAt.getTime()) / 1000);
    remainingSec = Math.max(0, total - accumulated - seg);
  }
  return {
    totalSec: total,
    accumulatedSec: accumulated,
    startedAt: startedAt ? startedAt.toISOString() : null,
    isPaused,
    running,
    remainingSec,
    serverNow: new Date().toISOString(),
  };
}

/**
 * @param {import("@prisma/client").Poll & {
 *   options: import("@prisma/client").PollOption[];
 *   votes: import("@prisma/client").Vote[];
 *   event?: import("@prisma/client").Event | null;
 * }} poll
 */
/**
 * Masque un compteur option en MODE TEST (RESULTS).
 * Aligné `frontend/lib/testModeResultsMask.js` — ne jamais transformer 1 → 0.
 * @param {unknown} raw
 * @param {number} [bucket]
 */
function maskTestModeOptionVoteCount(raw, bucket = 10) {
  const n = Math.max(0, Number(raw) || 0);
  if (!Number.isFinite(n) || n <= 0) return 0;
  const b = Math.max(1, Number(bucket) || 10);
  if (n < b) return Math.floor(n);
  return Math.round(n / b) * b;
}

function pollToJson(poll) {
  const eventIsTestMode = poll?.event?.isLiveConsumed === false;
  const eventDisplayStateUpper = String(poll?.event?.displayState || "").toUpperCase();
  const maskResultsInTestMode = eventIsTestMode && eventDisplayStateUpper === "RESULTS";

  /** Agrégats SQL attachés, ou fallback lignes `votes` (landing legacy). */
  const resolved = resolveVoteCountsFromPoll(poll);
  const voteCounts = resolved.voteCounts;
  const uniqueVotersCount = resolved.votersCount;

  // En mode TEST + RESULTS : bucket /10 pour obscurcir, mais totaux < 10 restent bruts
  // (sinon 1 vote → 0 et régie/Salle/screen divergent).
  if (maskResultsInTestMode) {
    const bucket = 10;
    for (const k of Object.keys(voteCounts)) {
      voteCounts[k] = maskTestModeOptionVoteCount(voteCounts[k] || 0, bucket);
    }
  }

  return {
    id: poll.id,
    title: poll.title,
    question: poll.question,
    description: pollDescriptionForApi(poll.description),
    contestPrize: poll.contestPrize ?? null,
    contestWinnerCount: Number(poll.contestWinnerCount || 1),
    quizRevealed: Boolean(poll.quizRevealed),
    type: poll.type,
    ratingScale: poll.ratingScale ?? null,
    ratingMinLabel: poll.ratingMinLabel ?? null,
    ratingMaxLabel: poll.ratingMaxLabel ?? null,
    rankingShuffle: poll.rankingShuffle !== false,
    ratingResults: isRatingPollType(poll.type)
      ? ratingStatsFromPoll({
          ...poll,
          options: poll.options.map((option) => ({
            ...option,
            voteCount: voteCounts[option.id] || 0,
          })),
        })
      : null,
    rankingResults: isRankingPollType(poll.type)
      ? poll._rankingResults || { participantCount: 0, ranking: [] }
      : null,
    openTextPublic: Boolean(poll.openTextPublic),
    openTextResults: isOpenTextPollType(poll.type)
      ? poll._openTextResults ||
        openTextResultsFromRows([], {
          publicView: true,
          openTextPublic: Boolean(poll.openTextPublic),
        })
      : null,
    wordCloudResults: isWordCloudPollType(poll.type)
      ? poll._wordCloudResults ||
        wordCloudResultsFromRows([], [], { publicView: true })
      : null,
    leadEnabled: Boolean(poll.leadEnabled),
    leadTriggerOptionId: poll.leadTriggerOptionId ?? null,
    formDefinition: poll.formDefinition ?? null,
    formTemplateKey: poll.formTemplateKey ?? null,
    formSchemaVersion:
      poll.formSchemaVersion != null ? Number(poll.formSchemaVersion) : null,
    status: poll.status,
    order: poll.order,
    createdAt: poll.createdAt.toISOString(),
    eventId: poll.eventId,
    eventSlug: poll.event?.slug ?? null,
    eventLiveState: poll.event?.liveState
      ? String(poll.event.liveState).toLowerCase()
      : null,
    eventVoteState: poll.event?.voteState
      ? String(poll.event.voteState).toLowerCase()
      : null,
    eventDisplayState: poll.event?.displayState
      ? String(poll.event.displayState).toLowerCase()
      : null,
    eventScreenDisplayState: poll.event?.screenDisplayState
      ? String(poll.event.screenDisplayState).toLowerCase()
      : null,
    eventIsLiveConsumed: poll.event?.isLiveConsumed ?? null,
    eventIsLocked: poll.event?.isLocked ?? null,
    ...consultationModeApiFields(poll.event),
    selfServiceVotable: canAcceptSelfServiceVote({
      mode: poll.event?.consultationMode,
      selfServiceOpen: poll.event?.selfServiceOpen,
      isLocked: poll.event?.isLocked,
      pollStatus: poll.status,
      pollType: poll.type,
      pollId: poll.id,
      selectedPollIds: poll.event?.selfServiceSelectedPollIds,
    }).ok,
    autoReveal: Boolean(poll.event?.autoReveal),
    autoRevealDelaySec: poll.event?.autoRevealDelaySec ?? 5,
    autoRevealShowResultsAt:
      poll.event?.autoRevealShowResultsAt?.toISOString() ?? null,
    questionTimer: poll.event
      ? questionTimerSnapshot(poll.event)
      : null,
    options: poll.options.map((option) => {
      const n = voteCounts[option.id] || 0;
      const base = {
        id: option.id,
        label: option.label,
        order: option.order,
        votes: n,
        /** Alias régie / FE (voteCount ?? votes). */
        voteCount: n,
      };
      if (poll.quizRevealed) {
        return { ...base, isCorrect: Boolean(option.isCorrect) };
      }
      return base;
    }),
    /**
     * Bump après tirage / remplacement concours — refresh contest-status.
     * Compte toutes les lignes (ACTIVE + REPLACED) pour qu’un remplacement
     * incrémente aussi le signal (le quota métier utilise les ACTIVE seuls).
     */
    contestWinnersCount: Number(poll._count?.contestWinners || 0),
    /**
     * Nombre de participants ayant voté (distinct voterSessionId).
     * Screen VOTING : à préférer à la somme des options (MULTIPLE_CHOICE).
     */
    votersCount: isRankingPollType(poll.type)
      ? Math.max(
          0,
          Number(poll._rankingResults?.participantCount ?? uniqueVotersCount) || 0,
        )
      : isContributionPollType(poll.type)
        ? Math.max(
            0,
            Number(
              poll._openTextResults?.contributionCount ??
                poll._wordCloudResults?.participantCount ??
                0,
            ) || 0,
          )
        : uniqueVotersCount,
    /**
     * Compteur CRM Lead / inscriptions Concours (LeadCapture).
     * Screen Lead : compteur global sans répartition ni PII.
     */
    leadsCount: Number(poll._count?.leads || 0),
  };
}

/**
 * Affichage public Concours : Prénom + initiale du nom.
 * Sans nom de famille collecté → libellé non identifiant (pas d’initiale inventée).
 * @param {string | null | undefined} firstName
 * @param {string | null | undefined} lastName
 * @param {number} position
 */
function winnerDisplayNameForPublic(firstName, lastName, position) {
  const first = String(firstName || "").trim();
  const last = String(lastName || "").trim();
  const pos = Math.max(1, Number(position) || 1);
  if (first && last) {
    const f =
      first.length === 1
        ? first.toUpperCase()
        : `${first[0].toUpperCase()}${first.slice(1)}`;
    return `${f} ${last[0].toUpperCase()}.`;
  }
  return `Gagnant ${pos}`;
}

/**
 * Auto-reveal RESULTS : Sondage / Multiple / Quiz uniquement (pas Lead CRM / Concours).
 * @param {{ type?: string | null; leadEnabled?: boolean | null } | null | undefined} poll
 */
function shouldScheduleAutoRevealForPoll(poll) {
  if (!poll) return true;
  const type = String(poll.type || "").toUpperCase();
  if (type === "CONTEST_ENTRY") return false;
  if (poll.leadEnabled === true && type !== "CONTEST_ENTRY") return false;
  return true;
}

async function pollParticipationCount(db, pollId, voteCount) {
  const contributions = await db.pollContribution.count({ where: { pollId } });
  return (
    Math.max(0, Number(voteCount) || 0) +
    (await countPollRankingParticipants(db, pollId)) +
    contributions
  );
}

async function loadContributionRows(pollId) {
  return prisma.pollContribution.findMany({
    where: { pollId },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      text: true,
      normalizedTerm: true,
      status: true,
      featured: true,
      createdAt: true,
    },
  });
}

async function attachLotBResults(poll, { publicView = true } = {}) {
  if (!poll || !isContributionPollType(poll.type)) return poll;
  if (!publicView) {
    const aggregates = await loadContributionAggregates(prisma, poll);
    poll._openTextResults = aggregates.openTextResults;
    poll._wordCloudResults = aggregates.wordCloudResults;
    poll._votersCount = aggregates.participantCount;
    return poll;
  }
  const rows = await loadContributionRows(poll.id);
  if (isOpenTextPollType(poll.type)) {
    poll._openTextResults = openTextResultsFromRows(rows, {
      publicView,
      openTextPublic: Boolean(poll.openTextPublic),
    });
    poll._votersCount = rows.length;
  } else {
    const terms = await prisma.pollWordTerm.findMany({
      where: { pollId: poll.id },
      select: { normalizedTerm: true, displayText: true, status: true },
    });
    poll._wordCloudResults = wordCloudResultsFromRows(rows, terms, { publicView });
    poll._votersCount = rows.length;
  }
  return poll;
}

async function attachLotAResults(poll) {
  if (!poll) return poll;
  if (!isRankingPollType(poll.type)) return poll;
  const rows = await fetchRankingRows(prisma, poll.id);
  poll._rankingResults = rankingResultsFromRows(poll.options || [], rows);
  poll._votersCount = poll._rankingResults.participantCount;
  return poll;
}

async function attachQuestionResults(poll, opts) {
  await attachLotAResults(poll);
  await attachLotBResults(poll, opts);
  return poll;
}

async function loadPollFull(pollId) {
  const poll = await prisma.poll.findUnique({
    where: { id: pollId },
    include: {
      event: true,
      options: { orderBy: { order: "asc" } },
      _count: { select: { contestWinners: true, leads: true } },
    },
  });
  if (!poll) return null;
  if (await resolveAdvancedQuizMember(prisma, poll)) return null;
  const aggregates = await fetchPollVoteAggregates(prisma, pollId);
  return attachQuestionResults(attachVoteAggregatesToPoll(poll, aggregates), {
    publicView: true,
  });
}

async function refuseClassicRegieOnAdvancedQuizMember(pollId, res) {
  if (await pollIsAdvancedQuizMember(prisma, pollId)) {
    res.status(409).json({ error: ADVANCED_QUIZ_MEMBER_MESSAGE });
    return true;
  }
  return false;
}

async function loadPublicPollPourSlug(slug) {
  if (!slug || typeof slug !== "string") return null;

  const event = await prisma.event.findUnique({
    where: { slug: slug.trim() },
  });
  if (!event?.activePollId) return null;

  if (await pollIsAdvancedQuizMember(prisma, event.activePollId)) return null;

  const poll = await prisma.poll.findFirst({
    where: {
      id: event.activePollId,
      eventId: event.id,
      advancedQuizQuestion: { is: null },
    },
    include: {
      event: true,
      options: { orderBy: { order: "asc" } },
      _count: { select: { contestWinners: true, leads: true } },
    },
  });
  if (!poll) return null;

  if (
    normalizeConsultationMode(event.consultationMode) ===
    CONSULTATION_MODE.SELF_SERVICE
  ) {
    if (
      !isSelfServicePubliclyVisiblePoll({
        pollId: poll.id,
        pollType: poll.type,
        pollStatus: poll.status,
        selectedPollIds: event.selfServiceSelectedPollIds,
      })
    ) {
      return null;
    }
  }

  const voteOuvert = String(event.voteState).toUpperCase() === "OPEN";

  if (voteOuvert) {
    if (poll.status !== "ACTIVE") {
      return null;
    }
    const aggregates = await fetchPollVoteAggregates(prisma, poll.id);
    return attachQuestionResults(attachVoteAggregatesToPoll(poll, aggregates), {
      publicView: true,
    });
  }

  /**
   * Vote fermé (chrono, régie, etc.) : garder le sondage actif lisible tant que
   * activePollId pointe encore dessus — sinon la page publique bascule en 404 /
   * « en attente » alors que le vote vient de se terminer.
   */
  if (poll.status !== "ACTIVE" && poll.status !== "CLOSED") {
    return null;
  }
  const aggregates = await fetchPollVoteAggregates(prisma, poll.id);
  return attachQuestionResults(attachVoteAggregatesToPoll(poll, aggregates), {
    publicView: true,
  });
}

/**
 * Sondage précis pour /p/:slug?poll=… : même événement, lecture résultats (CLOSED / ACTIVE).
 * @param {string} slug
 * @param {string} pollId
 */
async function loadPublicPollByIdForEventSlug(slug, pollId) {
  if (!slug || typeof slug !== "string" || !pollId || typeof pollId !== "string") {
    return null;
  }
  const event = await prisma.event.findUnique({
    where: { slug: slug.trim() },
  });
  if (!event) return null;

  const poll = await prisma.poll.findFirst({
    where: {
      id: pollId.trim(),
      eventId: event.id,
      status: { in: ["CLOSED", "ACTIVE"] },
      advancedQuizQuestion: { is: null },
    },
    include: {
      event: true,
      options: { orderBy: { order: "asc" } },
    },
  });
  if (!poll) return null;
  // Défense : hors ACTIVE/CLOSED (ex. DRAFT jamais publié) → pas de lecture publique.
  if (!isSelfServicePublicPollStatus(poll.status)) {
    return null;
  }
  // Libre-service : la sélection persistante gouverne la visibilité publique.
  if (
    normalizeConsultationMode(event.consultationMode) ===
    CONSULTATION_MODE.SELF_SERVICE
  ) {
    if (
      !isSelfServicePubliclyVisiblePoll({
        pollId: poll.id,
        pollType: poll.type,
        pollStatus: poll.status,
        selectedPollIds: event.selfServiceSelectedPollIds,
      })
    ) {
      return null;
    }
  }
  const aggregates = await fetchPollVoteAggregates(prisma, poll.id);
  return attachQuestionResults(attachVoteAggregatesToPoll(poll, aggregates), {
    publicView: true,
  });
}

async function submitVote(input) {
  return submitVoteRecord(prisma, input);
}

/** @param {import("socket.io").Server} io */
async function emitPollUpdated(io, pollId, resetPollId = null) {
  try {
    // Chemins critiques : annuler un coalesce en attente puis emit immédiat (relecture DB).
    if (pollUpdatedCoalescer) {
      pollUpdatedCoalescer.cancel(pollId);
    }
    const poll = await loadPollFull(pollId);
    if (poll) {
      io.to(roomPourPoll(pollId)).emit(
        "poll_updated",
        attachParticipationResetSignal(pollToJson(poll), resetPollId),
      );
    }
  } catch (e) {
    console.error("emitPollUpdated", e);
  }
}

/**
 * Burst de votes : coalesce `poll_updated` (relecture DB au flush).
 * Ne pas utiliser pour open/close/reveal/patch/tirage.
 * @param {import("socket.io").Server} io
 * @param {string} pollId
 */
function schedulePollUpdatedAfterVote(io, pollId) {
  if (!pollUpdatedCoalescer) {
    void emitPollUpdated(io, pollId);
    return;
  }
  pollUpdatedCoalescer.schedule(String(pollId || ""));
}

/** @type {ReturnType<typeof createPollUpdatedCoalescer> | null} */
let pollUpdatedCoalescer = null;

/**
 * Anciens événements : liveState VOTING alors que le vote est fermé et l’affichage en attente.
 * Aligne la base et l’objet `event` en mémoire (évite régie / socket incohérents).
 * @param {{ id: string; liveState: string; voteState: string; displayState: string }} event
 */
async function repairStaleVotingLiveState(event) {
  if (
    String(event.voteState).toUpperCase() === "CLOSED" &&
    String(event.displayState).toUpperCase() === "WAITING" &&
    String(event.liveState).toUpperCase() === "VOTING"
  ) {
    await prisma.event.update({
      where: { id: event.id },
      data: { liveState: "WAITING" },
    });
    event.liveState = "WAITING";
  }
}

/**
 * Charge l’état live courant (axes + poll si visible) pour emit socket.
 * @returns {Promise<{ payload: object; activePollId: string | null; pollJson: object | null } | null>}
 */
async function loadEventLiveUpdatedBundle(eventId) {
  const event = await prisma.event.findUnique({
    where: { id: eventId },
  });
  if (!event) return null;
  await repairStaleVotingLiveState(event);

  let pollJson = null;
  // Libre-service : ne pas imbriquer le poll `activePollId` (antenne Live) —
  // les participants multi-questions resteraient sinon écrasés. Axes + régie OK.
  const ssLive =
    normalizeConsultationMode(event.consultationMode) ===
    CONSULTATION_MODE.SELF_SERVICE;
  const memberIds = await loadAdvancedQuizMemberPollIds(prisma, event.id);
  const safeActivePollId = independentActivePollId(event.activePollId, memberIds);
  if (safeActivePollId && !ssLive) {
    const poll = await loadPollFull(safeActivePollId);
    if (poll && shouldIncludePollInEventLivePayload(event, poll)) {
      pollJson = pollToJson(poll);
    }
  }

  return {
    payload: buildEventLiveUpdatedPayload(
      { ...event, activePollId: safeActivePollId },
      pollJson,
      questionTimerSnapshot(event),
    ),
    activePollId: safeActivePollId,
    pollJson,
  };
}

/** @param {import("socket.io").Server} io */
async function emitEventLiveUpdated(io, eventId, resetPollId = null) {
  const bundle = await loadEventLiveUpdatedBundle(eventId);
  if (!bundle) return;

  // Transition critique : annuler un poll_updated coalescé en attente.
  if (bundle.activePollId && pollUpdatedCoalescer) {
    pollUpdatedCoalescer.cancel(bundle.activePollId);
  }

  io.to(roomPourEvent(eventId)).emit(
    "event_live_updated",
    attachParticipationResetSignal(bundle.payload, resetPollId),
  );

  if (bundle.activePollId && bundle.pollJson) {
    io.to(roomPourPoll(bundle.activePollId)).emit(
      "poll_updated",
      attachParticipationResetSignal(bundle.pollJson, resetPollId),
    );
  }
}

/**
 * Snapshot live au join / reconnect : socket joignant uniquement
 * (pas de broadcast room, pas de poll_updated aux autres).
 * @param {import("socket.io").Socket} socket
 * @param {string} eventId
 */
async function emitEventLiveSnapshotToSocket(socket, eventId) {
  try {
    const bundle = await loadEventLiveUpdatedBundle(eventId);
    if (!bundle) return;
    socket.emit("event_live_updated", bundle.payload);
  } catch (e) {
    console.error("emitEventLiveSnapshotToSocket", e);
  }
}

/**
 * Auto-fermeture quand le chrono atteint 0 : ferme le poll actif, WAITING, reset timer.
 * Ne passe pas aux résultats. Idempotent (updateMany sur poll ACTIVE uniquement).
 * @returns {Promise<boolean>}
 */
function eventEstEnVote(event) {
  return String(event.voteState).toUpperCase() === "OPEN";
}

/** @type {Map<string, ReturnType<typeof setTimeout>>} */
const autoRevealTimers = new Map();

function clearAutoRevealTimer(eventId) {
  const id = String(eventId);
  const t = autoRevealTimers.get(id);
  if (t) {
    clearTimeout(t);
    autoRevealTimers.delete(id);
  }
}

async function annulationAutoRevealProgrammee(eventId) {
  clearAutoRevealTimer(eventId);
  await prisma.event.updateMany({
    where: { id: eventId, autoRevealShowResultsAt: { not: null } },
    data: { autoRevealShowResultsAt: null },
  });
}

/**
 * Affichage automatique après délai : même logique métier que le bouton
 * « Afficher les résultats » (`appliquerAffichageResultats`) — pas un 2ᵉ chemin.
 */
async function appliquerAutoRevealResultats(io, eventId) {
  try {
    clearAutoRevealTimer(eventId);
    const fresh = await prisma.event.findUnique({ where: { id: eventId } });
    if (!fresh?.activePollId) return;
    if (String(fresh.voteState).toUpperCase() !== "CLOSED") return;
    if (String(fresh.displayState).toUpperCase() === "RESULTS") {
      await prisma.event.update({
        where: { id: eventId },
        data: { autoRevealShowResultsAt: null },
      });
      await emitEventLiveUpdated(io, eventId);
      return;
    }
    const activePoll = await prisma.poll.findUnique({
      where: { id: fresh.activePollId },
      select: { type: true, leadEnabled: true },
    });
    // LOT-2 — Lead / Concours : pas d’auto-affichage RESULTS.
    if (!shouldScheduleAutoRevealForPoll(activePoll)) {
      await prisma.event.update({
        where: { id: eventId },
        data: { autoRevealShowResultsAt: null },
      });
      await emitEventLiveUpdated(io, eventId);
      return;
    }
    await appliquerAffichageResultats(io, fresh.activePollId);
  } catch (e) {
    console.error("appliquerAutoRevealResultats", e);
  }
}

function planifierTimeoutAutoReveal(io, eventId, delayMs) {
  clearAutoRevealTimer(eventId);
  const t = setTimeout(() => {
    void appliquerAutoRevealResultats(io, eventId).catch((e) =>
      console.error("timer auto-reveal", e),
    );
  }, delayMs);
  autoRevealTimers.set(String(eventId), t);
}

async function fermerVoteSiChronoEpuise(io, eventId) {
  const event = await prisma.event.findUnique({ where: { id: eventId } });
  if (!event || event.questionTimerTotalSec == null) return false;
  if (!eventEstEnVote(event)) return false;
  const activeId = event.activePollId;
  if (!activeId) return false;

  const snap = questionTimerSnapshot(event);
  /** < 1 s : tolère décalage horloge client/serveur */
  if (!snap || snap.remainingSec >= 1) return false;

  const activePollMeta = await prisma.poll.findUnique({
    where: { id: activeId },
    select: { type: true, leadEnabled: true, quizRevealed: true },
  });
  if (!activePollMeta) return false;

  const revealQuizAfterLiveResults = shouldRevealQuizOnCloseAfterLiveResults(
    activePollMeta,
    event,
  );

  const closed = await prisma.poll.updateMany({
    where: {
      id: activeId,
      eventId,
      status: "ACTIVE",
    },
    data: {
      status: "CLOSED",
      ...(revealQuizAfterLiveResults ? { quizRevealed: true } : {}),
    },
  });
  if (closed.count === 0) return false;

  const dataReveil = buildEventDataAfterVoteClose(event, {
    ...activePollMeta,
    quizRevealed: revealQuizAfterLiveResults
      ? true
      : activePollMeta.quizRevealed,
  });
  const delaySec = [3, 5, 10].includes(event.autoRevealDelaySec)
    ? event.autoRevealDelaySec
    : 5;

  clearAutoRevealTimer(eventId);
  await prisma.event.update({
    where: { id: eventId },
    data: dataReveil,
  });

  await emitEventLiveUpdated(io, eventId);
  const pollFerme = await loadPollFull(activeId);
  if (pollFerme) {
    io.to(roomPourPoll(activeId)).emit("poll_updated", pollToJson(pollFerme));
  }
  if (dataReveil.autoRevealShowResultsAt) {
    planifierTimeoutAutoReveal(io, eventId, delaySec * 1000);
  }
  return true;
}

/**
 * Suivante → PRÉPARÉ (V1.1) : antenne = question suivante, vote fermé, pas d’ouverture.
 * Ouvrir reste l’unique déclencheur de VOTING.
 */
async function passerAuSondageSuivant(eventId, options = {}) {
  const allowFinish = options.allowFinish !== false;
  await annulationAutoRevealProgrammee(eventId);

  return prisma.$transaction(async (tx) => {
    await lockEventForAntenna(tx, eventId);
    const event = await tx.event.findUnique({
      where: { id: eventId },
      include: {
        polls: {
          where: { advancedQuizQuestion: { is: null } },
          orderBy: { order: "asc" },
        },
      },
    });

    if (!event) {
      return { ok: false, code: 404, message: "Événement introuvable." };
    }
    if (event.isLocked) {
      return {
        ok: false,
        code: 403,
        message: "Cet événement est terminé et ne peut plus être rejoué.",
      };
    }

    const suivant = resolveNextAntennaPoll(event.polls, event.activePollId);

    const screenAfterPrepare = screenDisplayStateForLiveTransition(
      event.screenDisplayState,
      "prepare",
    );
    /** @type {Record<string, unknown>} */
    const clearStickyScreen =
      screenAfterPrepare !== undefined
        ? { screenDisplayState: screenAfterPrepare }
        : {};

    if (!suivant) {
      if (!allowFinish) {
        return {
          ok: false,
          code: 409,
          message:
            "Dernière question : proposez de terminer l’événement plutôt que de passer.",
          businessCode: "LAST_QUESTION",
        };
      }
      await tx.poll.updateMany({
        where: { eventId, status: "ACTIVE" },
        data: { status: "CLOSED" },
      });
      const misAJour = await tx.event.update({
        where: { id: eventId },
        data: {
          activePollId: null,
          liveState: "FINISHED",
          voteState: "CLOSED",
          displayState: "WAITING",
          liveResumePoint: Prisma.DbNull,
          autoRevealShowResultsAt: null,
          ...clearStickyScreen,
          ...QUESTION_TIMER_RESET,
        },
      });
      return {
        ok: true,
        finished: true,
        event: misAJour,
      };
    }

    const locked = await lockPollForAntenna(tx, suivant.id, eventId);
    if (!locked) {
      return { ok: false, code: 409, message: "Sondage introuvable." };
    }

    await tx.poll.updateMany({
      where: { eventId, status: "ACTIVE" },
      data: { status: "CLOSED" },
    });

    await tx.poll.update({
      where: { id: suivant.id },
      data: {
        status: "ACTIVE",
        quizRevealed:
          String(suivant.type || "").toUpperCase() === "QUIZ" ? false : undefined,
      },
    });

    const misAJour = await tx.event.update({
      where: { id: eventId },
      data: {
        activePollId: suivant.id,
        voteState: "CLOSED",
        displayState: "WAITING",
        liveState: "WAITING",
        autoRevealShowResultsAt: null,
        ...clearStickyScreen,
        ...QUESTION_TIMER_RESET,
      },
    });

    return {
      ok: true,
      finished: false,
      prepared: true,
      activePollId: suivant.id,
      event: misAJour,
    };
  });
}

/**
 * Metadata Checkout → pack participants.
 * @param {Record<string, string> | null | undefined} metadata
 */
function parsePackFromStripeMetadata(metadata) {
  const fromPack = parseParticipantPackSize(metadata?.pack ?? metadata?.packSize);
  if (fromPack) {
    return {
      pack: fromPack,
      planType: planTypeForPackSize(fromPack),
      participantsLimit: fromPack,
    };
  }
  const fromPlan = packSizeFromPlanType(metadata?.planType);
  if (fromPlan) {
    return {
      pack: fromPlan,
      planType: planTypeForPackSize(fromPlan),
      participantsLimit: fromPlan,
    };
  }
  const limitRaw = Number(metadata?.participantsLimit);
  const fromLimit = parseParticipantPackSize(limitRaw);
  if (fromLimit) {
    return {
      pack: fromLimit,
      planType: planTypeForPackSize(fromLimit),
      participantsLimit: fromLimit,
    };
  }
  return null;
}

/**
 * Activations non consommées par taille de pack.
 * @param {string} userId
 * @returns {Promise<Record<string, number>>}
 */
async function countAvailableActivationsByPack(userId) {
  /** @type {Record<string, number>} */
  const out = {};
  for (const size of PARTICIPANT_PACK_SIZES) {
    out[String(size)] = 0;
  }
  const rows = await prisma.eventActivation.groupBy({
    by: ["planType"],
    where: { userId, consumedAt: null },
    _count: { _all: true },
  });
  for (const row of rows) {
    const size = packSizeFromPlanType(row.planType);
    if (!size) continue;
    out[String(size)] = Math.max(0, Number(row._count?._all) || 0);
  }
  return out;
}

/** @param {number} eventCredits @param {Record<string, number> | null | undefined} activationsByPack */
function computeTotalAvailableActivations(eventCredits, activationsByPack) {
  const credits = Math.max(0, Number(eventCredits || 0));
  let typedTotal = 0;
  if (activationsByPack && typeof activationsByPack === "object") {
    for (const size of PARTICIPANT_PACK_SIZES) {
      typedTotal += Math.max(0, Number(activationsByPack[String(size)]) || 0);
    }
  }
  const legacyCredits = Math.max(0, credits - typedTotal);
  return typedTotal + legacyCredits;
}

/**
 * @param {import("socket.io").Server | null | undefined} io
 * @param {import("stripe").Stripe.Checkout.Session} session
 */
async function handleCheckoutCompleted(session, io) {
  const stripeSessionId = String(session?.id || "").trim();
  const userId = String(session?.metadata?.userId || "").trim();
  const kind = String(session?.metadata?.kind || "activation")
    .trim()
    .toLowerCase();
  const amount = Number.isFinite(Number(session?.amount_total))
    ? Math.max(0, Math.trunc(Number(session.amount_total)))
    : 0;
  const currency = String(session?.currency || "eur")
    .trim()
    .toUpperCase() || "EUR";
  if (!stripeSessionId || !userId) return;

  const customerRef = session?.customer;
  const stripeCustomerId =
    typeof customerRef === "string"
      ? customerRef
      : customerRef && typeof customerRef === "object" && customerRef.id
        ? String(customerRef.id)
        : null;

  /** @type {{ stripeInvoiceId: string|null, invoiceNumber: string|null, invoicePdfUrl: string|null, hostedInvoiceUrl: string|null }} */
  let invoiceRefs = {
    stripeInvoiceId: null,
    invoiceNumber: null,
    invoicePdfUrl: null,
    hostedInvoiceUrl: null,
  };
  try {
    invoiceRefs = await resolveInvoiceFromCheckoutSession(
      getStripeClient(),
      session,
    );
  } catch (err) {
    console.warn(
      "handleCheckoutCompleted: invoice resolve",
      err?.message || "error",
    );
  }

  const packInfo = parsePackFromStripeMetadata(session?.metadata);
  if (!packInfo) {
    console.error("stripe checkout: pack inconnu", session?.metadata);
    return;
  }

  const metaUnit = Number(session?.metadata?.unitAmountTtcCents);
  const unitAmountTtcCents = Number.isFinite(metaUnit)
    ? Math.max(0, Math.trunc(metaUnit))
    : null;
  const offerCode = String(session?.metadata?.offerCode || "").trim() || null;
  const offerPriceId =
    String(session?.metadata?.offerPriceId || "").trim() || null;

  if (kind === "participant_topup" || kind === "topup") {
    const eventId = String(session?.metadata?.eventId || "").trim();
    if (!eventId) {
      console.error("stripe topup: eventId manquant", stripeSessionId);
      return;
    }
    let bumpedEventId = null;
    await prisma.$transaction(async (tx) => {
      const existing = await tx.payment.findUnique({
        where: { stripeSessionId },
        select: { id: true },
      });
      if (existing) return;

      await tx.$executeRaw`SELECT 1 FROM "Event" WHERE "id" = ${eventId} FOR UPDATE`;
      const event = await tx.event.findUnique({
        where: { id: eventId },
        select: {
          id: true,
          userId: true,
          participantsLimit: true,
          isLocked: true,
          liveState: true,
          isLiveConsumed: true,
        },
      });
      if (!event || String(event.userId) !== String(userId)) {
        throw new Error("TOPUP_EVENT_FORBIDDEN");
      }
      if (!event.isLiveConsumed) {
        throw new Error("TOPUP_EVENT_NOT_REAL");
      }
      const plan = planCapacityTopUp({
        participantsLimit: event.participantsLimit,
        isLocked: event.isLocked,
        liveState: event.liveState,
        delta: packInfo.participantsLimit,
      });
      if (!plan.ok) {
        throw new Error(plan.code || "TOPUP_REFUSED");
      }

      const payment = await tx.payment.create({
        data: {
          userId,
          stripeSessionId,
          amount,
          credits: 0,
          kind: "topup",
          quantity: 1,
          unitAmountTtcCents,
          currency,
          packSize: packInfo.pack,
          capacity: packInfo.participantsLimit,
          offerCode,
          offerPriceId,
          eventId,
          stripeCustomerId,
          stripeInvoiceId: invoiceRefs.stripeInvoiceId,
          invoiceNumber: invoiceRefs.invoiceNumber,
          invoicePdfUrl: invoiceRefs.invoicePdfUrl,
          hostedInvoiceUrl: invoiceRefs.hostedInvoiceUrl,
        },
      });
      await tx.event.update({
        where: { id: eventId },
        data: {
          participantsLimit: plan.nextLimit,
          ...(plan.shouldUnlock ? { isLocked: false } : {}),
        },
      });
      await tx.activationLedger.create({
        data: {
          userId,
          kind: LEDGER_KINDS.TOPUP,
          packSize: packInfo.pack,
          capacity: packInfo.participantsLimit,
          quantity: 1,
          paymentId: payment.id,
          eventId,
          note: "Recharge capacité événement (hors stock activations)",
        },
      });
      await attachCgvAcceptanceToPayment(tx, {
        stripeSessionId,
        paymentId: payment.id,
      });
      bumpedEventId = eventId;
    });
    if (bumpedEventId && io) {
      await emitEventLiveUpdated(io, bumpedEventId);
    }
    console.log(
      "Top-up capacité:",
      eventId,
      "+",
      packInfo.participantsLimit,
      "user:",
      userId,
    );
    return;
  }

  const credits = resolveActivationCreditsFromSession(session?.metadata, {
    lineQuantity: session?.metadata?.quantity,
  });

  await prisma.$transaction(async (tx) => {
    const existing = await tx.payment.findUnique({
      where: { stripeSessionId },
      select: { id: true },
    });
    if (existing) return;

    await tx.user.update({
      where: { id: userId },
      data: { eventCredits: { increment: credits } },
    });
    const payment = await tx.payment.create({
      data: {
        userId,
        stripeSessionId,
        amount,
        credits,
        kind: "activation",
        quantity: credits,
        unitAmountTtcCents,
        currency,
        packSize: packInfo.pack,
        capacity: packInfo.participantsLimit,
        offerCode,
        offerPriceId,
        stripeCustomerId,
        stripeInvoiceId: invoiceRefs.stripeInvoiceId,
        invoiceNumber: invoiceRefs.invoiceNumber,
        invoicePdfUrl: invoiceRefs.invoicePdfUrl,
        hostedInvoiceUrl: invoiceRefs.hostedInvoiceUrl,
      },
    });
    for (let i = 0; i < credits; i += 1) {
      await tx.eventActivation.create({
        data: {
          userId,
          paymentId: payment.id,
          planType: /** @type {any} */ (packInfo.planType),
          participantsLimit: packInfo.participantsLimit,
          source: ACTIVATION_SOURCES.PURCHASE,
        },
      });
    }
    await tx.activationLedger.create({
      data: {
        userId,
        kind: LEDGER_KINDS.PURCHASE,
        packSize: packInfo.pack,
        capacity: packInfo.participantsLimit,
        quantity: credits,
        paymentId: payment.id,
      },
    });
    await attachCgvAcceptanceToPayment(tx, {
      stripeSessionId,
      paymentId: payment.id,
    });
  });
  console.log(
    "User crédité:",
    userId,
    "pack:",
    packInfo.pack,
    "qty:",
    credits,
  );
}

/**
 * Lot 4.4 — rattache une facture Stripe à un Payment existant (webhook invoice.*).
 * @param {import("stripe").Stripe.Invoice} invoice
 */
async function handleInvoiceUpdated(invoice) {
  assertStripeObjectIsTestMode(invoice, "invoice");
  const invoiceId = String(invoice?.id || "").trim();
  if (!invoiceId) return;

  const sessionIdFromMeta = String(
    invoice?.metadata?.checkoutSessionId ||
      invoice?.metadata?.stripeSessionId ||
      "",
  ).trim();
  const customerId =
    typeof invoice.customer === "string"
      ? invoice.customer
      : invoice.customer?.id
        ? String(invoice.customer.id)
        : null;

  const payment =
    (sessionIdFromMeta
      ? await prisma.payment.findUnique({
          where: { stripeSessionId: sessionIdFromMeta },
          select: { id: true, userId: true },
        })
      : null) ||
    (await prisma.payment.findFirst({
      where: { stripeInvoiceId: invoiceId },
      select: { id: true, userId: true },
    })) ||
    (customerId
      ? await prisma.payment.findFirst({
          where: {
            stripeCustomerId: customerId,
            stripeInvoiceId: null,
            createdAt: {
              gte: new Date(Date.now() - 48 * 60 * 60 * 1000),
            },
          },
          orderBy: { createdAt: "desc" },
          select: { id: true, userId: true },
        })
      : null);

  if (!payment) return;

  await attachInvoiceToPayment(prisma, {
    paymentId: payment.id,
    stripeInvoiceId: invoiceId,
    invoiceNumber: invoice.number ? String(invoice.number) : null,
    invoicePdfUrl: invoice.invoice_pdf ? String(invoice.invoice_pdf) : null,
    hostedInvoiceUrl: invoice.hosted_invoice_url
      ? String(invoice.hosted_invoice_url)
      : null,
    stripeCustomerId: customerId,
  });
}

app.use(
  cors({
    origin: resolveCorsOrigin,
    credentials: true,
  }),
);
app.use(cookieParser());
app.post("/stripe/webhook", express.raw({ type: "application/json" }), async (req, res) => {
  try {
    assertFinancialStripeReady();
  } catch (err) {
    if (err instanceof StripeModeError) {
      console.error("stripe/webhook refusé:", err.code);
      return res.status(503).send(err.message);
    }
    throw err;
  }
  const webhookSecret = String(process.env.STRIPE_WEBHOOK_SECRET || "").trim();
  if (!webhookSecret) {
    return res.status(500).send("STRIPE_WEBHOOK_SECRET manquant");
  }
  const signature = req.headers["stripe-signature"];
  if (!signature || typeof signature !== "string") {
    return res.status(400).send("Signature Stripe manquante");
  }

  let event;
  try {
    event = getStripeClient().webhooks.constructEvent(req.body, signature, webhookSecret);
  } catch (err) {
    return res.status(400).send(`Webhook Error: ${err.message}`);
  }

  try {
    assertStripeObjectIsTestMode(event, "webhook event");
  } catch (err) {
    if (err instanceof StripeModeError) {
      console.error("stripe/webhook livemode refusé:", err.code);
      return res.status(503).send(err.message);
    }
    throw err;
  }

  console.log("Stripe webhook reçu:", event.type, "livemode=", Boolean(event.livemode));
  try {
    if (event.type === "checkout.session.completed") {
      assertStripeObjectIsTestMode(event.data.object, "checkout.session");
      await handleCheckoutCompleted(event.data.object, liveIo);
    } else if (
      event.type === "invoice.paid" ||
      event.type === "invoice.finalized" ||
      event.type === "invoice.updated"
    ) {
      await handleInvoiceUpdated(event.data.object);
    }
    return res.json({ received: true });
  } catch (err) {
    if (err instanceof StripeModeError) {
      console.error("stripe/webhook", err.code);
      return res.status(503).send(err.message);
    }
    console.error("stripe/webhook", err);
    return res.status(500).send("Erreur webhook");
  }
});
app.use(express.json({ limit: "1mb" }));

/**
 * Auth compte versionnée (session + authTokenVersion).
 * Ne s’applique pas aux jetons invité / QR / partage / régie.
 */
async function requireAuth(req, res, next) {
  try {
    const auth = await resolveAccountAuthFromRequest(req);
    if (!auth.ok) {
      return res.status(401).json({ error: "Non authentifié." });
    }
    req.userId = auth.userId;
    req.userEmail = auth.email;
    req.authSessionId = auth.sessionId;
    req.authTokenVersion = auth.authTokenVersion;
    req.authLegacy = auth.legacy;
    next();
  } catch (e) {
    console.error("requireAuth", e);
    return res.status(500).json({ error: "Erreur serveur." });
  }
}

/** Auth optionnelle — renseigne req.userId si JWT compte encore valide. */
async function optionalAuth(req, _res, next) {
  try {
    const auth = await resolveAccountAuthFromRequest(req);
    if (auth.ok) {
      req.userId = auth.userId;
      req.userEmail = auth.email;
      req.authSessionId = auth.sessionId;
      req.authTokenVersion = auth.authTokenVersion;
      req.authLegacy = auth.legacy;
    }
    next();
  } catch (e) {
    console.error("optionalAuth", e);
    next();
  }
}

/**
 * Accès participation pour PUBLIC + MODE TEST.
 * @param {{
 *   visibility?: unknown;
 *   isLiveConsumed?: unknown;
 *   userId?: string | null;
 *   id?: string;
 * }} event
 * @param {import("express").Request} req
 */
function resolvePublicTestParticipationGate(event, req) {
  const hasRehearsalGrant = readRehearsalGrantFromRequest(req, event?.id);
  return evaluatePublicTestParticipationAccess({
    event,
    userId: req.userId || null,
    hasRehearsalGrant,
  });
}

async function isEventOwnerDeleted(userId) {
  if (!userId) return false;
  const owner = await prisma.user.findUnique({
    where: { id: userId },
    select: { accountDeletedAt: true },
  });
  return Boolean(owner?.accountDeletedAt);
}

async function requireAdminRole(req, res, next) {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.userId },
      select: { id: true, role: true, adminTotpEnabledAt: true },
    });
    if (!user) {
      clearAuthCookie(res);
      return res.status(401).json({ error: "Compte introuvable." });
    }
    if (String(user.role || "").toUpperCase() !== "ADMIN") {
      return res.status(403).json({ error: "Accès réservé aux administrateurs." });
    }
    req.userRole = "ADMIN";
    req.adminTotpEnabled = Boolean(user.adminTotpEnabledAt);
    next();
  } catch (e) {
    console.error("requireAdminRole", e);
    return res.status(500).json({ error: "Erreur serveur." });
  }
}

async function requireAdmin(req, res, next) {
  return requireAdminRole(req, res, async () => {
    try {
      if (!req.adminTotpEnabled) {
        return res.status(403).json({
          error: "Double authentification à configurer.",
          code: "MFA_ENROLLMENT_REQUIRED",
        });
      }
      if (!req.authSessionId) {
        return res.status(403).json({
          error: "Session administrative à revérifier.",
          code: "MFA_REQUIRED",
        });
      }
      const session = await prisma.authSession.findUnique({
        where: { id: req.authSessionId },
        select: { adminMfaVerifiedAt: true, revokedAt: true, userId: true },
      });
      if (!session || session.revokedAt || session.userId !== req.userId || !session.adminMfaVerifiedAt) {
        return res.status(403).json({
          error: "Second facteur requis.",
          code: "MFA_REQUIRED",
        });
      }
      next();
    } catch (e) {
      console.error("requireAdmin", e);
      return res.status(500).json({ error: "Erreur serveur." });
    }
  });
}

async function recordAdminFailure(req, entry) {
  if (!req.userId) return;
  try {
    await recordAdminJournal(prisma, {
      actorUserId: req.userId,
      result: "FAILURE",
      ...entry,
    });
  } catch (e) {
    console.error("admin-journal failure", e?.code || e?.message || e);
  }
}

async function confirmCriticalReauth(req, parsed) {
  const user = await prisma.user.findUnique({
    where: { id: req.userId },
    select: {
      id: true,
      passwordHash: true,
      adminTotpSecretEnc: true,
      adminTotpLastStep: true,
      adminMfaLockedUntil: true,
      adminMfaFailedCount: true,
    },
  });
  if (!user?.adminTotpSecretEnc) {
    return { ok: false, status: 403, error: "Double authentification requise.", code: "MFA_REQUIRED" };
  }
  if (user.adminMfaLockedUntil && user.adminMfaLockedUntil.getTime() > Date.now()) {
    return { ok: false, status: 429, error: "Trop de tentatives. Réessayez plus tard.", code: "MFA_LOCKED" };
  }
  let accepted = false;
  let step = null;
  if (parsed.password) {
    accepted = await verifyPassword(parsed.password, user.passwordHash);
  } else if (parsed.totp) {
    const secret = decryptSecret(user.adminTotpSecretEnc);
    const checked = verifyTotp(secret, parsed.totp, { lastStep: user.adminTotpLastStep });
    accepted = checked.ok;
    step = checked.step ?? null;
  }
  if (!accepted) {
    const failed = (user.adminMfaFailedCount || 0) + 1;
    await prisma.user.update({
      where: { id: user.id },
      data: {
        adminMfaFailedCount: failed,
        adminMfaLockedUntil: failed >= MAX_FAILURES ? new Date(Date.now() + LOCK_MS) : null,
      },
    });
    return { ok: false, status: 401, error: "Réauthentification refusée.", code: "REAUTH_FAILED" };
  }
  await prisma.user.update({
    where: { id: user.id },
    data: {
      adminMfaFailedCount: 0,
      adminMfaLockedUntil: null,
      ...(step != null ? { adminTotpLastStep: step } : {}),
    },
  });
  if (req.authSessionId) {
    await prisma.authSession.update({
      where: { id: req.authSessionId },
      data: { adminReauthAt: new Date() },
    });
  }
  return { ok: true };
}

/** EE.1 — moteur commentaires (API uniquement ; pas d’UI). */
registerEventCommentRoutes(app, {
  prisma,
  requireAuth,
  optionalAuth,
  requireAdmin,
  resolveLandingSouvenirAccess,
});

registerAdvancedQuizRoutes(app, {
  prisma,
  requireAuth,
  optionalAuth,
  notifyEventLive: (eventId) => {
    if (liveIo && eventId) void emitEventLiveUpdated(liveIo, eventId);
  },
});

registerContestRoutes(app, {
  prisma,
  requireAuth,
});

app.use("/uploads", express.static(UPLOAD_ROOT));

app.get("/", (_req, res) => {
  res.type("text/plain").send("API Avote OK");
});

app.get("/internal/mfa/status", requireAuth, requireAdminRole, async (req, res) => {
  try {
    const session = req.authSessionId
      ? await prisma.authSession.findUnique({
          where: { id: req.authSessionId },
          select: { adminMfaVerifiedAt: true },
        })
      : null;
    return res.json({
      enrolled: Boolean(req.adminTotpEnabled),
      verified: Boolean(session?.adminMfaVerifiedAt),
    });
  } catch (e) {
    console.error("internal/mfa/status", e);
    return res.status(500).json({ error: "Erreur serveur." });
  }
});

app.post("/internal/mfa/reauth", requireAuth, requireAdminRole, async (req, res) => {
  const password = typeof req.body?.password === "string" ? req.body.password : "";
  if (!password) return res.status(400).json({ error: "Mot de passe requis." });
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.userId },
      select: { passwordHash: true },
    });
    if (!user || !(await verifyPassword(password, user.passwordHash))) {
      return res.status(401).json({ error: "Mot de passe incorrect." });
    }
    if (req.authSessionId) {
      await prisma.authSession.update({
        where: { id: req.authSessionId },
        data: { adminReauthAt: new Date() },
      });
    }
    return res.json({ ok: true });
  } catch (e) {
    console.error("internal/mfa/reauth", e);
    return res.status(500).json({ error: "Erreur serveur." });
  }
});

app.post("/internal/mfa/enroll/start", requireAuth, requireAdminRole, async (req, res) => {
  try {
    if (req.adminTotpEnabled) {
      return res.status(409).json({ error: "Double authentification déjà active.", code: "MFA_ALREADY_ENABLED" });
    }
    const session = req.authSessionId
      ? await prisma.authSession.findUnique({
          where: { id: req.authSessionId },
          select: { adminReauthAt: true },
        })
      : null;
    const fresh = session?.adminReauthAt && Date.now() - session.adminReauthAt.getTime() < 10 * 60 * 1000;
    if (!fresh) {
      return res.status(401).json({ error: "Réauthentification requise.", code: "REAUTH_REQUIRED" });
    }
    const secret = generateTotpSecret();
    await prisma.user.update({
      where: { id: req.userId },
      data: { adminTotpPendingEnc: encryptSecret(secret) },
    });
    return res.json({
      otpauthUrl: otpauthUrl(req.userEmail || "admin", secret),
      secret,
    });
  } catch (e) {
    console.error("internal/mfa/enroll/start", e);
    return res.status(500).json({ error: "Erreur serveur." });
  }
});

app.post("/internal/mfa/enroll/confirm", requireAuth, requireAdminRole, async (req, res) => {
  const code = typeof req.body?.code === "string" ? req.body.code : "";
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.userId },
      select: { adminTotpPendingEnc: true, adminTotpEnabledAt: true },
    });
    if (!user?.adminTotpPendingEnc || user.adminTotpEnabledAt) {
      return res.status(400).json({ error: "Enrôlement non démarré." });
    }
    const secret = decryptSecret(user.adminTotpPendingEnc);
    const checked = verifyTotp(secret, code);
    if (!checked.ok) {
      return res.status(401).json({ error: "Code invalide." });
    }
    const codes = generateRecoveryCodes();
    await prisma.$transaction(async (tx) => {
      await tx.adminMfaRecoveryCode.deleteMany({ where: { userId: req.userId } });
      await tx.adminMfaRecoveryCode.createMany({
        data: codes.map((item) => ({ userId: req.userId, codeHash: hashRecoveryCode(item) })),
      });
      await tx.user.update({
        where: { id: req.userId },
        data: {
          adminTotpSecretEnc: user.adminTotpPendingEnc,
          adminTotpPendingEnc: null,
          adminTotpEnabledAt: new Date(),
          adminTotpLastStep: checked.step,
          adminMfaFailedCount: 0,
          adminMfaLockedUntil: null,
        },
      });
      if (req.authSessionId) {
        await tx.authSession.update({
          where: { id: req.authSessionId },
          data: { adminMfaVerifiedAt: new Date(), adminReauthAt: new Date() },
        });
      }
      await recordAdminJournal(tx, {
        actorUserId: req.userId,
        action: "ADMIN_MFA_ENROLL",
        targetType: "USER",
        targetId: req.userId,
        result: "SUCCESS",
        reason: "Enrôlement de la double authentification",
      });
    });
    return res.json({ ok: true, recoveryCodes: codes });
  } catch (e) {
    console.error("internal/mfa/enroll/confirm", e);
    return res.status(500).json({ error: "Erreur serveur." });
  }
});

app.post("/internal/mfa/verify", requireAuth, requireAdminRole, async (req, res) => {
  const code = typeof req.body?.code === "string" ? req.body.code : "";
  const recovery = typeof req.body?.recoveryCode === "string" ? req.body.recoveryCode : "";
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.userId },
      select: {
        id: true,
        adminTotpSecretEnc: true,
        adminTotpEnabledAt: true,
        adminTotpLastStep: true,
        adminMfaFailedCount: true,
        adminMfaLockedUntil: true,
      },
    });
    if (!user?.adminTotpEnabledAt || !user.adminTotpSecretEnc) {
      return res.status(403).json({ error: "Double authentification à configurer.", code: "MFA_ENROLLMENT_REQUIRED" });
    }
    if (user.adminMfaLockedUntil && user.adminMfaLockedUntil.getTime() > Date.now()) {
      return res.status(429).json({ error: "Trop de tentatives. Réessayez plus tard.", code: "MFA_LOCKED" });
    }
    let accepted = false;
    let step = null;
    if (recovery) {
      const hash = hashRecoveryCode(recovery);
      const row = await prisma.adminMfaRecoveryCode.findFirst({
        where: { userId: req.userId, codeHash: hash, usedAt: null },
      });
      if (row) {
        const consumed = await prisma.adminMfaRecoveryCode.updateMany({
          where: { id: row.id, userId: req.userId, usedAt: null },
          data: { usedAt: new Date() },
        });
        accepted = consumed.count === 1;
      }
    } else {
      const checked = verifyTotp(decryptSecret(user.adminTotpSecretEnc), code, {
        lastStep: user.adminTotpLastStep,
      });
      accepted = checked.ok;
      step = checked.step ?? null;
    }
    if (!accepted) {
      const failed = (user.adminMfaFailedCount || 0) + 1;
      await prisma.user.update({
        where: { id: user.id },
        data: {
          adminMfaFailedCount: failed,
          adminMfaLockedUntil: failed >= MAX_FAILURES ? new Date(Date.now() + LOCK_MS) : null,
        },
      });
      return res.status(401).json({ error: "Code invalide." });
    }
    await prisma.user.update({
      where: { id: req.userId },
      data: {
        adminMfaFailedCount: 0,
        adminMfaLockedUntil: null,
        ...(step != null ? { adminTotpLastStep: step } : {}),
      },
    });
    if (req.authSessionId) {
      await prisma.authSession.update({
        where: { id: req.authSessionId },
        data: { adminMfaVerifiedAt: new Date(), adminReauthAt: new Date() },
      });
    }
    return res.json({ ok: true });
  } catch (e) {
    console.error("internal/mfa/verify", e);
    return res.status(500).json({ error: "Erreur serveur." });
  }
});

/**
 * Google Auth — volontairement non branché (reporté).
 * Pas d’OAuth, pas de bouton UI : e-mail / mot de passe uniquement.
 * Voir docs produit / compte rendu Lot 6 follow-up.
 */
app.get("/auth/google", (_req, res) => {
  res.status(501).json({
    error:
      "Connexion Google : non disponible pour le moment (activation reportée). Utilisez e-mail / mot de passe.",
    code: "GOOGLE_AUTH_DEFERRED",
  });
});

app.post("/auth/register", authAttemptLimiter, async (req, res) => {
  try {
    const originGate = assertSameOriginMutation(req);
    // Register sans cookie : gate Origin souple si absente
    if (!originGate.ok && req.headers.origin) {
      return res.status(originGate.status).json({ error: originGate.error });
    }
    const body = req.body ?? {};
    const emailRaw =
      typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    const pass = typeof body.password === "string" ? body.password : "";
    if (!emailRaw || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailRaw)) {
      return res.status(400).json({ error: "E-mail invalide." });
    }
    if (pass.length < 8) {
      return res
        .status(400)
        .json({ error: "Mot de passe : au moins 8 caractères." });
    }
    const cguGate = parseCguAcceptanceInput(body);
    if (!cguGate.ok) {
      return res.status(cguGate.status).json({
        error: cguGate.error,
        code: cguGate.code,
      });
    }
    const exists = await prisma.user.findUnique({
      where: { email: emailRaw },
      select: { id: true },
    });
    if (exists) {
      return res
        .status(409)
        .json({ error: "Un compte existe déjà avec cet e-mail." });
    }
    const passwordHash = await hashPassword(pass);
    const now = new Date();
    // emailVerifiedAt null : non vérifié, sans restriction d’accès
    const user = await prisma.$transaction(async (tx) => {
      const created = await tx.user.create({
        data: {
          email: emailRaw,
          passwordHash,
          provider: "CREDENTIALS",
          lastLoginAt: now,
          authTokenVersion: 0,
          preferredSpace: defaultPreferredSpaceForNewAccount(),
        },
        select: {
          id: true,
          email: true,
          authTokenVersion: true,
          preferredSpace: true,
        },
      });
      await recordCguAcceptance(tx, {
        userId: created.id,
        version: cguGate.version,
        acceptedAt: now,
      });
      return created;
    });
    const session = await createAuthSession(user.id, req, user.authTokenVersion);
    const token = signToken(user.id, user.email, {
      sessionId: session.id,
      authTokenVersion: user.authTokenVersion,
    });
    setAuthCookie(res, token);
    await recordSecurityActivity(user.id, ACTIVITY_TYPES.LOGIN, {
      via: "register",
    });
    // V1G.2 — envoi automatique de l’e-mail de vérification (échec non bloquant).
    try {
      const verifyResult = await requestEmailVerification(user.id);
      if (!verifyResult.ok && verifyResult.status !== 429) {
        console.warn(
          "register:auto-verify-email",
          verifyResult.error || verifyResult.code || "unknown",
        );
      }
    } catch (verifyErr) {
      console.error("register:auto-verify-email", verifyErr);
    }
    return res.status(201).json({
      user: {
        id: user.id,
        email: user.email,
        emailVerified: false,
        preferredSpace: resolvePreferredSpace(user.preferredSpace),
      },
      token,
    });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: "Inscription impossible." });
  }
});

app.post("/auth/login", authAttemptLimiter, async (req, res) => {
  try {
    const body = req.body ?? {};
    const emailRaw =
      typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    const pass = typeof body.password === "string" ? body.password : "";
    if (!emailRaw || !pass) {
      return res.status(400).json({ error: "E-mail et mot de passe requis." });
    }
    const user = await prisma.user.findUnique({
      where: { email: emailRaw },
      select: {
        id: true,
        email: true,
        passwordHash: true,
        authTokenVersion: true,
        emailVerifiedAt: true,
        preferredSpace: true,
        accountSuspendedAt: true,
        accountDeletedAt: true,
      },
    });
    if (!user || !(await verifyPassword(pass, user.passwordHash))) {
      return res.status(401).json({ error: "E-mail ou mot de passe incorrect." });
    }
    if (user.accountDeletedAt) {
      return res.status(403).json({
        error: "Ce compte n’est plus disponible.",
        code: "ACCOUNT_DELETED",
      });
    }
    if (user.accountSuspendedAt) {
      return res.status(403).json({
        error: "Ce compte est suspendu. La connexion est refusée.",
        code: "ACCOUNT_SUSPENDED",
      });
    }
    // lastLoginAt uniquement au succès d’auth — jamais via /auth/me.
    await prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
      select: { id: true },
    });
    const session = await createAuthSession(
      user.id,
      req,
      user.authTokenVersion,
    );
    const token = signToken(user.id, user.email, {
      sessionId: session.id,
      authTokenVersion: user.authTokenVersion,
    });
    setAuthCookie(res, token);
    await recordSecurityActivity(user.id, ACTIVITY_TYPES.LOGIN, null);
    return res.json({
      user: {
        id: user.id,
        email: user.email,
        emailVerified: Boolean(user.emailVerifiedAt),
        preferredSpace: resolvePreferredSpace(user.preferredSpace),
      },
      token,
    });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: "Connexion impossible." });
  }
});

/**
 * JUR.2 — acceptation explicite des CGU en vigueur (comptes existants).
 * N’enregistre jamais une acceptation rétroactive sans action de l’utilisateur.
 */
app.post("/auth/cgu/accept", requireAuth, async (req, res) => {
  try {
    const originGate = assertSameOriginMutation(req);
    if (!originGate.ok) {
      return res.status(originGate.status).json({ error: originGate.error });
    }
    const parsed = parseCguAcceptanceInput(req.body ?? {});
    if (!parsed.ok) {
      return res.status(parsed.status).json({
        error: parsed.error,
        code: parsed.code,
      });
    }
    const recorded = await recordCguAcceptance(prisma, {
      userId: req.userId,
      version: parsed.version,
    });
    return res.json({
      ok: true,
      cgu: {
        required: false,
        currentVersion: recorded.version,
        acceptedVersion: recorded.version,
        acceptedAt:
          recorded.acceptedAt instanceof Date
            ? recorded.acceptedAt.toISOString()
            : recorded.acceptedAt,
      },
    });
  } catch (e) {
    console.error("auth/cgu/accept", e);
    return res.status(500).json({ error: "Acceptation des CGU impossible." });
  }
});

app.get("/billing/cgv/versions/:version", async (req, res) => {
  try {
    const doc = await getCgvDocumentVersion(prisma, req.params.version);
    if (!doc) {
      return res.status(404).json({ error: "Version des CGV introuvable." });
    }
    return res.json({
      version: doc.version,
      publishedAt:
        doc.publishedAt instanceof Date
          ? doc.publishedAt.toISOString()
          : doc.publishedAt,
      title: doc.title,
      content: doc.content,
    });
  } catch (e) {
    console.error("billing/cgv/versions", e);
    return res.status(500).json({ error: "Erreur serveur." });
  }
});

app.get("/auth/cgu/versions/:version", async (req, res) => {
  try {
    const doc = await getCguDocumentVersion(prisma, req.params.version);
    if (!doc) {
      return res.status(404).json({ error: "Version des CGU introuvable." });
    }
    return res.json({
      version: doc.version,
      publishedAt:
        doc.publishedAt instanceof Date
          ? doc.publishedAt.toISOString()
          : doc.publishedAt,
      title: doc.title,
      content: doc.content,
    });
  } catch (e) {
    console.error("auth/cgu/versions", e);
    return res.status(500).json({ error: "Document CGU indisponible." });
  }
});

app.post("/auth/logout", async (req, res) => {
  try {
    const auth = await resolveAccountAuthFromRequest(req);
    if (auth.ok && auth.sessionId) {
      await prisma.authSession.updateMany({
        where: { id: auth.sessionId, userId: auth.userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      await recordSecurityActivity(auth.userId, ACTIVITY_TYPES.LOGOUT, null);
    }
  } catch (e) {
    console.error("auth/logout", e);
  }
  clearAuthCookie(res);
  return res.json({ ok: true });
});

app.get("/auth/me", async (req, res) => {
  try {
    const auth = await resolveAccountAuthFromRequest(req);
    if (!auth.ok) {
      return res.status(401).json({ error: "Non authentifié." });
    }
    const user = await prisma.user.findUnique({
      where: { id: auth.userId },
      select: {
        id: true,
        email: true,
        role: true,
        eventCredits: true,
        provider: true,
        firstName: true,
        lastName: true,
        phone: true,
        countryCode: true,
        photoUrl: true,
        createdAt: true,
        lastLoginAt: true,
        emailVerifiedAt: true,
        pendingEmail: true,
        publicDisplayName: true,
        publicDisplayNameUpdatedAt: true,
        preferredSpace: true,
      },
    });
    if (!user) {
      clearAuthCookie(res);
      return res.status(401).json({ error: "Compte introuvable." });
    }
    const eventCredits = Math.max(0, Number(user.eventCredits || 0));
    const activationsByPack = await countAvailableActivationsByPack(auth.userId);
    const totalAvailable = computeTotalAvailableActivations(
      eventCredits,
      activationsByPack,
    );
    const photoDisplayUrl = resolveUserPhotoDisplayUrl(user.photoUrl, user.id);
    const profile = mapUserProfileJson(user, { photoDisplayUrl });
    const cguStatus = await getCguAcceptanceStatus(prisma, auth.userId);
    const liveEventIds = cguStatus.required
      ? await listLiveEventIdsForCguGate(prisma, auth.userId)
      : [];
    return res.json({
      user: {
        ...profile,
        eventCredits,
        activationsByPack,
        activationsAvailable: activationsByPack,
        totalAvailable,
      },
      cgu: {
        required: cguStatus.required,
        currentVersion: cguStatus.currentVersion,
        acceptedVersion: cguStatus.acceptedVersion,
        acceptedAt: cguStatus.acceptedAt,
        liveEventIds,
      },
      eventCredits,
      activationsByPack,
      activationsAvailable: activationsByPack,
      totalAvailable,
      packs: await listParticipantPacksFromCatalog(prisma),
      stripe: getStripeModeStatus(),
    });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: "Erreur serveur." });
  }
});

/**
 * Jeton compte pour le handshake Socket.IO de la régie.
 * Le cookie httpOnly reste sur l’origine front ; le socket parle à l’API.
 */
app.get("/auth/socket-token", requireAuth, async (req, res) => {
  try {
    const token = readTokenFromRequest(req);
    if (!token) {
      return res.status(401).json({ error: "Non authentifié." });
    }
    return res.json({ token });
  } catch (e) {
    console.error("auth/socket-token", e);
    return res.status(500).json({ error: "Erreur serveur." });
  }
});

/**
 * V1B Lot 1 — mémorise l’espace de navigation (Participant / Organisateur).
 * Ne modifie ni le rôle, ni les droits de création / gestion d’événements.
 */
app.patch("/me/preferred-space", requireAuth, async (req, res) => {
  try {
    const parsed = parsePreferredSpacePatch(req.body ?? {});
    if (!parsed.ok) {
      return res.status(400).json({ error: parsed.error });
    }
    const updated = await prisma.user.update({
      where: { id: req.userId },
      data: { preferredSpace: parsed.preferredSpace },
      select: { preferredSpace: true },
    });
    return res.json({
      preferredSpace: resolvePreferredSpace(updated.preferredSpace),
    });
  } catch (e) {
    console.error("PATCH /me/preferred-space", e);
    return res
      .status(500)
      .json({ error: "Impossible d’enregistrer l’espace sélectionné." });
  }
});

/** V1A Lot 1 — mise à jour infos personnelles (whitelist). */
app.patch("/me/profile", requireAuth, async (req, res) => {
  try {
    const parsed = parseProfilePatch(req.body ?? {});
    if (!parsed.ok) {
      return res.status(400).json({ error: parsed.error });
    }
    const updated = await prisma.user.update({
      where: { id: req.userId },
      data: parsed.data,
      select: {
        id: true,
        email: true,
        role: true,
        eventCredits: true,
        provider: true,
        firstName: true,
        lastName: true,
        phone: true,
        countryCode: true,
        photoUrl: true,
        createdAt: true,
        lastLoginAt: true,
        emailVerifiedAt: true,
        pendingEmail: true,
        publicDisplayName: true,
        publicDisplayNameUpdatedAt: true,
        preferredSpace: true,
      },
    });
    const photoDisplayUrl = resolveUserPhotoDisplayUrl(updated.photoUrl, updated.id);
    return res.json({
      user: mapUserProfileJson(updated, { photoDisplayUrl }),
    });
  } catch (e) {
    console.error("PATCH /me/profile", e);
    return res.status(500).json({ error: "Impossible de mettre à jour le profil." });
  }
});

/**
 * EE.0.5 — identité publique participant (pseudo).
 * Distincte du profil privé ; pas de snapshot ; pas de re-verify e-mail.
 */
app.get("/me/public-identity", requireAuth, async (req, res) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.userId },
      select: {
        publicDisplayName: true,
        publicDisplayNameUpdatedAt: true,
        emailVerifiedAt: true,
      },
    });
    if (!user) {
      return res.status(401).json({ error: "Compte introuvable." });
    }
    return res.json({
      identity: mapPublicIdentityOwnerJson(user),
      emailVerified: Boolean(user.emailVerifiedAt),
      emailVerifiedAt:
        user.emailVerifiedAt instanceof Date
          ? user.emailVerifiedAt.toISOString()
          : null,
    });
  } catch (e) {
    console.error("GET /me/public-identity", e);
    return res.status(500).json({ error: "Impossible de charger l’identité publique." });
  }
});

app.patch("/me/public-identity", requireAuth, async (req, res) => {
  try {
    const body = req.body ?? {};
    const result = await updatePublicDisplayName(prisma, {
      userId: req.userId,
      publicDisplayName: body.publicDisplayName,
    });
    if (!result.ok) {
      /** @type {Record<string, unknown>} */
      const payload = { error: result.error, code: result.code };
      if (result.nextPublicDisplayNameChangeAt) {
        payload.nextPublicDisplayNameChangeAt =
          result.nextPublicDisplayNameChangeAt;
      }
      return res.status(result.status || 400).json(payload);
    }
    return res.json({
      ok: true,
      unchanged: Boolean(result.unchanged),
      identity: result.identity,
    });
  } catch (e) {
    console.error("PATCH /me/public-identity", e);
    return res
      .status(500)
      .json({ error: "Impossible de mettre à jour l’identité publique." });
  }
});

/** Photo personnelle privée — stream owner-only (hors /uploads public). */
app.get("/me/profile/photo", requireAuth, async (req, res) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.userId },
      select: { photoUrl: true },
    });
    const parsed = parseStoredPhotoRef(user?.photoUrl);
    if (!parsed) {
      return res.status(404).json({ error: "Photo introuvable." });
    }
    if (parsed.kind === "cldauth") {
      try {
        const url = signedAuthenticatedImageUrl(parsed.publicId, {
          ttlSec: 15 * 60,
          width: 800,
        });
        return res.redirect(302, url);
      } catch (e) {
        console.error("GET /me/profile/photo cldauth", e);
        return res.status(503).json({ error: "Photo temporairement indisponible." });
      }
    }
    const full = path.join(PRIVATE_USER_PHOTO_ROOT, parsed.filename);
    if (!fs.existsSync(full)) {
      return res.status(404).json({ error: "Photo introuvable." });
    }
    return res.sendFile(full);
  } catch (e) {
    console.error("GET /me/profile/photo", e);
    return res.status(500).json({ error: "Erreur serveur." });
  }
});

app.post(
  "/me/profile/photo",
  requireAuth,
  uploadMiddleware,
  async (req, res) => {
    try {
      if (!req.file?.buffer) {
        return res.status(400).json({ error: "Fichier image requis." });
      }
      const existing = await prisma.user.findUnique({
        where: { id: req.userId },
        select: { photoUrl: true },
      });
      let storedRef = null;
      try {
        const uploadResult = await uploadImageBufferToCloudinary({
          buffer: req.file.buffer,
          userId: req.userId,
          kind: "user_avatar",
        });
        if (uploadResult.deliveryType !== "authenticated") {
          // Sécurité : refuse toute URL publique pour la photo perso.
          await destroyCloudinaryByPublicId(uploadResult.publicId, {
            type: uploadResult.deliveryType,
          });
          return res.status(503).json({
            error:
              "Upload photo privée indisponible (Cloudinary authenticated requis).",
          });
        }
        storedRef = encodeCldAuthPhotoRef(uploadResult.publicId);
      } catch (cloudErr) {
        // Fallback local privé (hors static /uploads) — sans nouvelle env.
        ensurePrivateUserPhotoRoot();
        const ext =
          req.file.mimetype === "image/png"
            ? "png"
            : req.file.mimetype === "image/webp"
              ? "webp"
              : req.file.mimetype === "image/gif"
                ? "gif"
                : "jpg";
        const filename = `${req.userId}-${Date.now()}-${crypto
          .randomBytes(4)
          .toString("hex")}.${ext}`;
        const full = path.join(PRIVATE_USER_PHOTO_ROOT, filename);
        fs.writeFileSync(full, req.file.buffer);
        storedRef = encodePrivatePhotoRef(filename);
        if (cloudErr) {
          console.warn(
            "user avatar: fallback private local",
            cloudErr?.message || cloudErr,
          );
        }
      }

      const updated = await prisma.user.update({
        where: { id: req.userId },
        data: { photoUrl: storedRef },
        select: {
          id: true,
          email: true,
          role: true,
          eventCredits: true,
          provider: true,
          firstName: true,
          lastName: true,
          phone: true,
          countryCode: true,
          photoUrl: true,
          createdAt: true,
          lastLoginAt: true,
          emailVerifiedAt: true,
          pendingEmail: true,
          publicDisplayName: true,
          publicDisplayNameUpdatedAt: true,
          preferredSpace: true,
        },
      });
      if (existing?.photoUrl && existing.photoUrl !== storedRef) {
        await destroyStoredUserPhoto(existing.photoUrl);
      }
      const photoDisplayUrl = resolveUserPhotoDisplayUrl(updated.photoUrl, updated.id);
      return res.json({
        user: mapUserProfileJson(updated, { photoDisplayUrl }),
      });
    } catch (e) {
      console.error("POST /me/profile/photo", e);
      return res.status(500).json({
        error:
          typeof e?.message === "string" && e.message.includes("Cloudinary")
            ? e.message
            : "Impossible d’enregistrer la photo.",
      });
    }
  },
);

app.delete("/me/profile/photo", requireAuth, async (req, res) => {
  try {
    const existing = await prisma.user.findUnique({
      where: { id: req.userId },
      select: { photoUrl: true },
    });
    const updated = await prisma.user.update({
      where: { id: req.userId },
      data: { photoUrl: null },
      select: {
        id: true,
        email: true,
        role: true,
        eventCredits: true,
        provider: true,
        firstName: true,
        lastName: true,
        phone: true,
        countryCode: true,
        photoUrl: true,
        createdAt: true,
        lastLoginAt: true,
        emailVerifiedAt: true,
        pendingEmail: true,
        publicDisplayName: true,
        publicDisplayNameUpdatedAt: true,
        preferredSpace: true,
      },
    });
    if (existing?.photoUrl) {
      await destroyStoredUserPhoto(existing.photoUrl);
    }
    return res.json({
      user: mapUserProfileJson(updated, { photoDisplayUrl: null }),
    });
  } catch (e) {
    console.error("DELETE /me/profile/photo", e);
    return res.status(500).json({ error: "Impossible de supprimer la photo." });
  }
});

/**
 * V1A Lot 6.2 — export ZIP des données personnelles du compte.
 * Exclut secrets, données tiers, votes individuels participants.
 */
app.get(
  "/me/personal-data/export.zip",
  requireAuth,
  personalDataExportLimiter,
  async (req, res) => {
    try {
      const result = await collectAndBuildPersonalDataZip(prisma, req.userId);
      if (!result.ok) {
        return res.status(result.status || 400).json({ error: result.error });
      }
      res.setHeader("Content-Type", "application/zip");
      res.setHeader(
        "Content-Disposition",
        `attachment; filename="${result.filename}"`,
      );
      res.setHeader("Cache-Control", "no-store");
      return res.status(200).send(result.buffer);
    } catch (e) {
      console.error("GET /me/personal-data/export.zip", e);
      return res
        .status(500)
        .json({ error: "Impossible de préparer l’export des données." });
    }
  },
);

/**
 * V1A Lot 6.2 — consentements personnels plateforme (existants uniquement).
 * Pas de système marketing / notifications nouveau.
 */
app.get("/me/personal-data/consents", requireAuth, async (req, res) => {
  try {
    const consents = listAccountConsents();
    return res.json({
      consents,
      pendingDeletionRequest: await getPendingDeletionRequest(prisma, req.userId),
      notice:
        "Aucun consentement marketing ou de notification n’est collecté au niveau du compte AVOTE à ce jour. Les consentements marketing éventuels donnés lors d’un événement relèvent de l’organisateur concerné.",
    });
  } catch (e) {
    console.error("GET /me/personal-data/consents", e);
    return res.status(500).json({ error: "Impossible de charger les consentements." });
  }
});

/**
 * Retrait d’un consentement personnel plateforme existant.
 * V1A : aucun consentement plateforme n’est stocké — 404 systématique.
 */
app.post(
  "/me/personal-data/consents/:consentId/withdraw",
  requireAuth,
  accountDeletionRequestLimiter,
  async (req, res) => {
    try {
      const originGate = assertSameOriginMutation(req);
      if (!originGate.ok) {
        return res.status(originGate.status).json({ error: originGate.error });
      }
      return res.status(404).json({
        error: "Consentement introuvable ou déjà retiré.",
      });
    } catch (e) {
      console.error("POST /me/personal-data/consents/:id/withdraw", e);
      return res.status(500).json({ error: "Impossible de retirer le consentement." });
    }
  },
);

/** Statut de la demande de suppression (si PENDING). */
app.get("/me/personal-data/deletion-request", requireAuth, async (req, res) => {
  try {
    const pending = await getPendingDeletionRequest(prisma, req.userId);
    return res.json({ pendingDeletionRequest: pending });
  } catch (e) {
    console.error("GET /me/personal-data/deletion-request", e);
    return res.status(500).json({ error: "Impossible de charger la demande." });
  }
});

/**
 * Demande sécurisée de suppression de compte — traitement manuel uniquement.
 * Aucune suppression automatique / destructive.
 */
app.post(
  "/me/personal-data/deletion-request",
  requireAuth,
  accountDeletionRequestLimiter,
  async (req, res) => {
    try {
      const originGate = assertSameOriginMutation(req);
      if (!originGate.ok) {
        return res.status(originGate.status).json({ error: originGate.error });
      }
      const body = req.body ?? {};
      const result = await createAccountDeletionRequest(prisma, {
        userId: req.userId,
        password: typeof body.password === "string" ? body.password : "",
        confirmPhrase:
          typeof body.confirmPhrase === "string" ? body.confirmPhrase : "",
        note: typeof body.note === "string" ? body.note : "",
      });
      if (!result.ok) {
        return res.status(result.status || 400).json({ error: result.error });
      }
      return res.json({
        success: true,
        alreadyPending: Boolean(result.alreadyPending),
        request: result.request,
        message: result.message,
        mailWarning: result.mailWarning || undefined,
      });
    } catch (e) {
      console.error("POST /me/personal-data/deletion-request", e);
      return res
        .status(500)
        .json({ error: "Impossible d’enregistrer la demande de suppression." });
    }
  },
);

app.post("/auth/change-password", authAttemptLimiter, requireAuth, async (req, res) => {
  try {
    const originGate = assertSameOriginMutation(req);
    if (!originGate.ok) {
      return res.status(originGate.status).json({ error: originGate.error });
    }
    const body = req.body ?? {};
    const result = await changeAccountPassword({
      userId: req.userId,
      currentPassword:
        typeof body.currentPassword === "string" ? body.currentPassword : "",
      newPassword:
        typeof body.newPassword === "string" ? body.newPassword : "",
      keepSessionId: req.authSessionId || null,
      req,
    });
    if (!result.ok) {
      if (result.status === 401) clearAuthCookie(res);
      return res.status(result.status || 400).json({ error: result.error });
    }
    if (typeof result.token === "string") {
      setAuthCookie(res, result.token);
    }
    return res.json({
      success: true,
      message: result.message,
      mailWarning: result.mailWarning || undefined,
    });
  } catch (e) {
    console.error("auth/change-password", e);
    return res
      .status(500)
      .json({ error: "Impossible de modifier le mot de passe." });
  }
});

/** Mot de passe oublié — toujours 200 + message générique (anti-énumération). */
app.post("/auth/forgot-password", authAttemptLimiter, async (req, res) => {
  try {
    const email =
      typeof req.body?.email === "string" ? req.body.email : "";
    const result = await requestPasswordReset(email);
    return res.json({
      ok: true,
      message: result.message || GENERIC_OK_MESSAGE,
    });
  } catch (e) {
    console.error("auth/forgot-password", e);
    // Même message générique en cas d’erreur interne
    return res.json({ ok: true, message: GENERIC_OK_MESSAGE });
  }
});

/** Applique un jeton de reset (usage unique). */
app.post("/auth/reset-password", authAttemptLimiter, async (req, res) => {
  try {
    const token =
      typeof req.body?.token === "string" ? req.body.token : "";
    const newPassword =
      typeof req.body?.newPassword === "string" ? req.body.newPassword : "";
    const result = await resetPasswordWithToken(token, newPassword);
    if (!result.ok) {
      return res
        .status(result.status || 400)
        .json({ error: result.error || "Lien invalide ou expiré." });
    }
    clearAuthCookie(res);
    return res.json({
      ok: true,
      message: "Mot de passe mis à jour. Vous pouvez vous connecter.",
    });
  } catch (e) {
    console.error("auth/reset-password", e);
    return res
      .status(500)
      .json({ error: "Impossible de réinitialiser le mot de passe." });
  }
});

/** V1A Lot 5 — panneau sécurité (e-mail, sessions, activité). */
app.get("/auth/security", requireAuth, securitySessionsLimiter, async (req, res) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.userId },
      select: {
        email: true,
        emailVerifiedAt: true,
        pendingEmail: true,
        provider: true,
        passwordHash: true,
      },
    });
    if (!user) {
      clearAuthCookie(res);
      return res.status(401).json({ error: "Compte introuvable." });
    }
    const sessions = await listAuthSessions(req.userId, req.authSessionId || null);
    const activity = await listSecurityActivity(req.userId, { limit: 40 });
    const pendingEmail = user.pendingEmail || null;
    return res.json({
      email: {
        current: user.email,
        verified: Boolean(user.emailVerifiedAt),
        verifiedAt: user.emailVerifiedAt
          ? user.emailVerifiedAt.toISOString()
          : null,
        pendingEmail,
        pendingStatus: pendingEmail ? "awaiting_confirmation" : null,
        canManageEmail: Boolean(user.passwordHash),
      },
      password: {
        canChange: Boolean(user.passwordHash),
      },
      sessions,
      activity,
      activityRetentionDays: SECURITY_ACTIVITY_RETENTION_DAYS,
      activityDefaultVisible: 5,
    });
  } catch (e) {
    console.error("GET /auth/security", e);
    return res.status(500).json({ error: "Impossible de charger la sécurité." });
  }
});

app.post(
  "/auth/email/request-verification",
  emailActionLimiter,
  requireAuth,
  async (req, res) => {
    try {
      const originGate = assertSameOriginMutation(req);
      if (!originGate.ok) {
        return res.status(originGate.status).json({ error: originGate.error });
      }
      const result = await requestEmailVerification(req.userId);
      if (!result.ok) {
        return res.status(result.status || 400).json({
          error: result.error,
          code: result.code,
        });
      }
      return res.json(result);
    } catch (e) {
      console.error("auth/email/request-verification", e);
      return res.status(500).json({ error: "Envoi impossible." });
    }
  },
);

app.post("/auth/email/change", emailActionLimiter, requireAuth, async (req, res) => {
  try {
    const originGate = assertSameOriginMutation(req);
    if (!originGate.ok) {
      return res.status(originGate.status).json({ error: originGate.error });
    }
    const body = req.body ?? {};
    const result = await requestEmailChange(req.userId, {
      password: typeof body.password === "string" ? body.password : "",
      newEmail: typeof body.newEmail === "string" ? body.newEmail : "",
    });
    if (!result.ok) {
      return res.status(result.status || 400).json({
        error: result.error,
        code: result.code,
      });
    }
    return res.json(result);
  } catch (e) {
    console.error("auth/email/change", e);
    return res.status(500).json({ error: "Demande de changement impossible." });
  }
});

app.post(
  "/auth/email/change/resend",
  emailActionLimiter,
  requireAuth,
  async (req, res) => {
    try {
      const originGate = assertSameOriginMutation(req);
      if (!originGate.ok) {
        return res.status(originGate.status).json({ error: originGate.error });
      }
      const result = await resendEmailChange(req.userId);
      if (!result.ok) {
        return res.status(result.status || 400).json({
          error: result.error,
          code: result.code,
        });
      }
      return res.json(result);
    } catch (e) {
      console.error("auth/email/change/resend", e);
      return res.status(500).json({ error: "Renvoi impossible." });
    }
  },
);

app.post(
  "/auth/email/change/cancel",
  emailActionLimiter,
  requireAuth,
  async (req, res) => {
    try {
      const originGate = assertSameOriginMutation(req);
      if (!originGate.ok) {
        return res.status(originGate.status).json({ error: originGate.error });
      }
      const result = await cancelEmailChange(req.userId);
      if (!result.ok) {
        return res.status(result.status || 400).json({ error: result.error });
      }
      return res.json(result);
    } catch (e) {
      console.error("auth/email/change/cancel", e);
      return res.status(500).json({ error: "Annulation impossible." });
    }
  },
);

app.post("/auth/confirm-email", emailActionLimiter, async (req, res) => {
  try {
    const token =
      typeof req.body?.token === "string" ? req.body.token : "";
    const auth = await resolveAccountAuthFromRequest(req);
    const result = await confirmEmailActionToken(token, {
      keepSessionId: auth.ok ? auth.sessionId : null,
    });
    if (!result.ok) {
      return res.status(result.status || 400).json({ error: result.error });
    }
    // Après changement d’e-mail, resigner le cookie si session conservée
    if (result.kind === "CONFIRM_EMAIL_CHANGE" && auth.ok && auth.sessionId) {
      const user = await prisma.user.findUnique({
        where: { id: auth.userId },
        select: { id: true, email: true, authTokenVersion: true },
      });
      if (user) {
        const jwt = signToken(user.id, user.email, {
          sessionId: auth.sessionId,
          authTokenVersion: user.authTokenVersion,
        });
        setAuthCookie(res, jwt);
      }
    }
    return res.json({
      ok: true,
      kind: result.kind,
      message: result.message,
      mailNotifyOk: result.mailNotifyOk,
    });
  } catch (e) {
    console.error("auth/confirm-email", e);
    return res.status(500).json({ error: "Confirmation impossible." });
  }
});

app.post(
  "/auth/security/sessions/:sessionId/revoke",
  securitySessionsLimiter,
  requireAuth,
  async (req, res) => {
    try {
      const originGate = assertSameOriginMutation(req);
      if (!originGate.ok) {
        return res.status(originGate.status).json({ error: originGate.error });
      }
      const result = await revokeAuthSession(
        req.userId,
        req.params.sessionId,
        req.authSessionId || null,
      );
      if (!result.ok) {
        return res.status(result.status || 400).json({ error: result.error });
      }
      await recordSecurityActivity(req.userId, ACTIVITY_TYPES.SESSION_REVOKED, {
        sessionId: String(req.params.sessionId || "").slice(0, 40),
      });
      return res.json({ ok: true, message: "Session révoquée." });
    } catch (e) {
      console.error("revoke session", e);
      return res.status(500).json({ error: "Révocation impossible." });
    }
  },
);

app.post(
  "/auth/security/sessions/revoke-others",
  securitySessionsLimiter,
  requireAuth,
  async (req, res) => {
    try {
      const originGate = assertSameOriginMutation(req);
      if (!originGate.ok) {
        return res.status(originGate.status).json({ error: originGate.error });
      }
      if (!req.authSessionId) {
        // Legacy : bump version pour invalider tous les autres JWT
        await bumpAuthTokenVersionAndRevokeOthers(req.userId, {
          keepSessionId: null,
        });
        const session = await createAuthSession(
          req.userId,
          req,
          (
            await prisma.user.findUnique({
              where: { id: req.userId },
              select: { authTokenVersion: true },
            })
          )?.authTokenVersion || 0,
        );
        const user = await prisma.user.findUnique({
          where: { id: req.userId },
          select: { email: true, authTokenVersion: true },
        });
        const token = signToken(req.userId, user.email, {
          sessionId: session.id,
          authTokenVersion: user.authTokenVersion,
        });
        setAuthCookie(res, token);
      } else {
        await revokeOtherAuthSessions(req.userId, req.authSessionId);
      }
      await recordSecurityActivity(
        req.userId,
        ACTIVITY_TYPES.SESSIONS_REVOKED_OTHERS,
        null,
      );
      return res.json({
        ok: true,
        message: "Les autres sessions ont été déconnectées.",
      });
    } catch (e) {
      console.error("revoke-others", e);
      return res.status(500).json({ error: "Révocation impossible." });
    }
  },
);

app.get("/billing/packs", async (req, res) => {
  try {
    const kindRaw = String(req.query?.kind || "")
      .trim()
      .toUpperCase();
    /** @type {("FREE"|"ACTIVATION"|"TOPUP")[]} */
    let kinds = ["FREE", "ACTIVATION"];
    if (kindRaw === "TOPUP" || kindRaw === "RECHARGE") {
      kinds = ["TOPUP"];
    } else if (kindRaw === "ACTIVATION" || kindRaw === "PAID") {
      kinds = ["ACTIVATION"];
    } else if (kindRaw === "FREE") {
      kinds = ["FREE"];
    } else if (kindRaw === "ALL") {
      kinds = ["FREE", "ACTIVATION", "TOPUP"];
    }
    const offers = await listCatalogOffersPublic(prisma, { kinds });
    const packs = await listParticipantPacksFromCatalog(prisma);
    return res.json({
      offers,
      packs,
      stripe: getStripeModeStatus(),
    });
  } catch (e) {
    console.error("billing/packs", e);
    return res.status(500).json({
      error: "Erreur catalogue.",
      packs: listParticipantPacksPublic(),
    });
  }
});

app.post("/billing/create-checkout-session", requireAuth, async (req, res) => {
  try {
    const body = req.body || {};
    const cgvGate = parseCgvAcceptanceInput(body);
    if (!cgvGate.ok) {
      return res.status(cgvGate.status).json({
        error: cgvGate.code,
        code: cgvGate.code,
        message: cgvGate.error,
      });
    }
    assertFinancialStripeReady();
    const pack =
      parseParticipantPackSize(body.pack ?? body.packSize) ||
      packSizeFromPlanType(body.plan);
    if (!pack) {
      const packs = await listParticipantPacksFromCatalog(prisma);
      return res.status(400).json({
        error: "INVALID_PACK",
        message: "Pack requis : 50, 100, 250, 500 ou 1000.",
        packs,
      });
    }
    const qtyParsed = parseCheckoutQuantity(body.quantity ?? body.qty);
    if (!qtyParsed.ok) {
      return res.status(400).json({
        error: qtyParsed.code,
        message: qtyParsed.error,
        maxQuantity: CHECKOUT_QTY_MAX,
      });
    }
    const quantity = qtyParsed.quantity;
    const resolved = await resolveStripePriceIdForOffer(
      prisma,
      pack,
      "ACTIVATION",
    );
    const priceId = String(resolved.stripePriceId || "").trim();
    const unitAmountTtcCents = Math.max(
      0,
      Math.trunc(Number(resolved.amountTtcCents) || 0),
    );
    if (!unitAmountTtcCents) {
      return res.status(503).json({
        error: "OFFER_PRICE_MISSING",
        message: `Prix catalogue manquant pour le pack ${pack}.`,
        pack,
      });
    }
    const clientUrl = String(process.env.CLIENT_URL || "").trim();
    if (!priceId) {
      return res.status(503).json({
        error: "STRIPE_PRICE_MISSING",
        message: `Price Stripe manquant pour le pack ${pack} (${PARTICIPANT_PACKS[pack].envPriceKey}).`,
        pack,
      });
    }
    if (!clientUrl) {
      return res.status(500).json({ error: "CLIENT_URL manquant." });
    }

    const planType = planTypeForPackSize(pack);
    const amountTtcCents = expectedAmountTtcCents(unitAmountTtcCents, quantity);
    const stripe = getStripeClient();
    try {
      const stripePrice = await assertStripePriceMatchesCatalogAmount(
        stripe,
        priceId,
        unitAmountTtcCents,
      );
      assertStripeObjectIsTestMode(stripePrice, "price");
    } catch (priceErr) {
      if (priceErr?.code === "STRIPE_PRICE_AMOUNT_MISMATCH") {
        return res.status(503).json({
          error: "STRIPE_PRICE_AMOUNT_MISMATCH",
          message:
            "Le tarif Stripe ne correspond pas au catalogue. Paiement temporairement indisponible.",
          pack,
        });
      }
      throw priceErr;
    }
    const { customerId, checkoutLocale } = await ensureStripeCustomer({
      stripe,
      prisma,
      userId: req.userId,
    });
    const meta = {
      kind: "activation",
      userId: String(req.userId || ""),
      credits: String(quantity),
      quantity: String(quantity),
      pack: String(pack),
      planType,
      participantsLimit: String(pack),
      capacity: String(pack),
      unitAmountTtcCents: String(unitAmountTtcCents),
      amountTtcCents: String(amountTtcCents),
      currency: "EUR",
      offerCode: String(resolved.offerCode || `ACT_${pack}`),
      offerPriceId: String(resolved.offerPriceId || ""),
    };
    const session = await stripe.checkout.sessions.create({
      mode: "payment",
      line_items: [{ price: priceId, quantity }],
      metadata: meta,
      ...checkoutInvoiceOptions({
        customerId,
        locale: checkoutLocale || "fr",
        description: INVOICE_MEMO,
        metadata: {
          ...meta,
          checkoutKind: "activation",
          packLabel: `${quantity}×${pack}`,
        },
      }),
      success_url: `${clientUrl.replace(/\/$/, "")}/success?session_id={CHECKOUT_SESSION_ID}&pack=${pack}&qty=${quantity}&capacity=${pack}`,
      cancel_url: `${clientUrl.replace(/\/$/, "")}/pricing`,
    });
    assertStripeObjectIsTestMode(session, "checkout.session");

    try {
      await recordCgvAcceptance(prisma, {
        userId: req.userId,
        version: cgvGate.version,
        checkoutKind: "activation",
        packSize: pack,
        quantity,
        stripeSessionId: session.id,
      });
    } catch (recordErr) {
      console.error("billing/create-checkout-session cgv", recordErr);
      return res.status(500).json({
        error: "CGV_ACCEPTANCE_RECORD_FAILED",
        message: "Impossible d’enregistrer l’acceptation des CGV.",
      });
    }

    return res.json({
      url: session.url,
      pack,
      quantity,
      capacity: pack,
      unitAmountTtcCents,
      amountTtcCents,
      currency: "EUR",
    });
  } catch (e) {
    if (e instanceof StripeModeError) {
      console.error("billing/create-checkout-session", e.code);
      return res.status(503).json({
        error: e.code,
        message: e.message,
      });
    }
    console.error("billing/create-checkout-session", e);
    return res.status(500).json({ error: "Impossible de créer la session de paiement." });
  }
});

/**
 * Statut d’un Checkout (success page) — ne confirme le crédit
 * qu’après Payment + EventActivation en base (webhook).
 */
app.get("/billing/checkout-status", requireAuth, async (req, res) => {
  try {
    const sessionId = String(req.query?.session_id || req.query?.sessionId || "").trim();
    if (!sessionId || !sessionId.startsWith("cs_")) {
      return res.status(400).json({
        error: "INVALID_SESSION",
        message: "session_id Stripe requis.",
      });
    }

    const payment = await prisma.payment.findUnique({
      where: { stripeSessionId: sessionId },
      select: {
        id: true,
        userId: true,
        amount: true,
        credits: true,
        kind: true,
        quantity: true,
        unitAmountTtcCents: true,
        currency: true,
        packSize: true,
        capacity: true,
        offerCode: true,
        createdAt: true,
        _count: { select: { eventActivations: true } },
      },
    });

    if (payment) {
      if (String(payment.userId) !== String(req.userId)) {
        return res.status(404).json({ error: "SESSION_NOT_FOUND" });
      }
      const qty = Math.max(1, Math.trunc(Number(payment.quantity || payment.credits) || 1));
      const activationsCount = Number(payment._count?.eventActivations || 0);
      const credited =
        payment.kind === "topup"
          ? true
          : activationsCount >= qty && Number(payment.credits) >= qty;
      return res.json({
        status: credited ? "credited" : "pending",
        paymentStatus: "paid",
        credited,
        kind: payment.kind || "activation",
        pack: payment.packSize,
        capacity: payment.capacity || payment.packSize,
        quantity: qty,
        unitAmountTtcCents: payment.unitAmountTtcCents,
        amountTtcCents: payment.amount,
        currency: payment.currency || "EUR",
        offerCode: payment.offerCode,
        activationsCreated: activationsCount,
      });
    }

    // Pas encore en DB : lire Stripe (TEST) sans annoncer un crédit.
    try {
      assertFinancialStripeReady();
      const session = await getStripeClient().checkout.sessions.retrieve(sessionId);
      assertStripeObjectIsTestMode(session, "checkout.session");
      if (String(session?.metadata?.userId || "") !== String(req.userId)) {
        return res.status(404).json({ error: "SESSION_NOT_FOUND" });
      }
      const packInfo = parsePackFromStripeMetadata(session.metadata);
      const qty = resolveActivationCreditsFromSession(session.metadata);
      const unit = Number(session.metadata?.unitAmountTtcCents);
      const paymentStatus = String(session.payment_status || "").toLowerCase();
      const status =
        paymentStatus === "paid" || session.status === "complete"
          ? "pending"
          : session.status === "expired"
            ? "expired"
            : "open";
      return res.json({
        status,
        paymentStatus: paymentStatus || session.status || "unknown",
        credited: false,
        kind: String(session.metadata?.kind || "activation"),
        pack: packInfo?.pack ?? null,
        capacity: packInfo?.participantsLimit ?? packInfo?.pack ?? null,
        quantity: qty,
        unitAmountTtcCents: Number.isFinite(unit) ? Math.trunc(unit) : null,
        amountTtcCents: Number.isFinite(Number(session.amount_total))
          ? Math.trunc(Number(session.amount_total))
          : null,
        currency: String(session.currency || "eur").toUpperCase(),
        offerCode: session.metadata?.offerCode || null,
        activationsCreated: 0,
      });
    } catch (e) {
      if (e instanceof StripeModeError) {
        return res.status(503).json({ error: e.code, message: e.message });
      }
      console.error("billing/checkout-status stripe retrieve", e);
      return res.json({
        status: "pending",
        paymentStatus: "unknown",
        credited: false,
      });
    }
  } catch (e) {
    console.error("billing/checkout-status", e);
    return res.status(500).json({ error: "Erreur serveur." });
  }
});

/**
 * Recharge capacité mid-événement (mode réel uniquement).
 */
app.post(
  "/events/:eventId/billing/create-topup-session",
  requireAuth,
  async (req, res) => {
    try {
      const cgvGate = parseCgvAcceptanceInput(req.body || {});
      if (!cgvGate.ok) {
        return res.status(cgvGate.status).json({
          error: cgvGate.code,
          code: cgvGate.code,
          message: cgvGate.error,
        });
      }
      assertFinancialStripeReady();
      const { eventId } = req.params;
      const owned = await assertEventOwnedBy(eventId, req.userId);
      if (!owned.ok) {
        return res.status(owned.status).json({ error: "Événement introuvable." });
      }
      const pack = parseParticipantPackSize(req.body?.pack ?? req.body?.packSize);
      if (!pack) {
        const packs = await listParticipantPacksFromCatalog(prisma);
        return res.status(400).json({
          error: "INVALID_PACK",
          message: "Pack requis : 50, 100, 250, 500 ou 1000.",
          packs,
        });
      }
      const event = await prisma.event.findUnique({
        where: { id: eventId },
        select: {
          id: true,
          isLiveConsumed: true,
          isLocked: true,
          liveState: true,
          participantsLimit: true,
        },
      });
      if (!event) {
        return res.status(404).json({ error: "Événement introuvable." });
      }
      if (!event.isLiveConsumed) {
        return res.status(403).json({
          error: "TOPUP_TEST_MODE",
          message:
            "Les recharges concernent uniquement un événement en mode réel.",
        });
      }
      if (String(event.liveState).toUpperCase() === "FINISHED") {
        return res.status(403).json({
          error: "EVENT_FINISHED",
          message: "Événement terminé : recharge impossible.",
        });
      }
      const resolved = await resolveStripePriceIdForOffer(prisma, pack, "TOPUP");
      const priceId = String(resolved.stripePriceId || "").trim();
      const clientUrl = String(process.env.CLIENT_URL || "").trim();
      if (!priceId) {
        return res.status(503).json({
          error: "STRIPE_PRICE_MISSING",
          message: `Price Stripe manquant pour le pack ${pack} (${PARTICIPANT_PACKS[pack].envPriceKey}).`,
          pack,
        });
      }
      if (!clientUrl) {
        return res.status(500).json({ error: "CLIENT_URL manquant." });
      }
      const planType = planTypeForPackSize(pack);
      const unitAmountTtcCents = Math.max(
        0,
        Math.trunc(Number(resolved.amountTtcCents) || 0),
      );
      const successBase = `${clientUrl.replace(/\/$/, "")}/admin/event/${encodeURIComponent(eventId)}`;
      const stripe = getStripeClient();
      try {
        const stripePrice = await assertStripePriceMatchesCatalogAmount(
          stripe,
          priceId,
          unitAmountTtcCents,
        );
        assertStripeObjectIsTestMode(stripePrice, "price");
      } catch (priceErr) {
        if (priceErr?.code === "STRIPE_PRICE_AMOUNT_MISMATCH") {
          return res.status(503).json({
            error: "STRIPE_PRICE_AMOUNT_MISMATCH",
            message:
              "Le tarif Stripe ne correspond pas au catalogue. Paiement temporairement indisponible.",
            pack,
          });
        }
        throw priceErr;
      }
      const { customerId, checkoutLocale } = await ensureStripeCustomer({
        stripe,
        prisma,
        userId: req.userId,
      });
      const meta = {
        kind: "participant_topup",
        userId: String(req.userId || ""),
        eventId: String(eventId),
        pack: String(pack),
        planType,
        participantsLimit: String(pack),
        capacity: String(pack),
        credits: "0",
        quantity: "1",
        unitAmountTtcCents: String(unitAmountTtcCents),
        amountTtcCents: String(unitAmountTtcCents),
        currency: "EUR",
        offerCode: String(resolved.offerCode || `TOPUP_${pack}`),
        offerPriceId: String(resolved.offerPriceId || ""),
      };
      const session = await stripe.checkout.sessions.create({
        mode: "payment",
        line_items: [{ price: priceId, quantity: 1 }],
        metadata: meta,
        ...checkoutInvoiceOptions({
          customerId,
          locale: checkoutLocale || "fr",
          description: INVOICE_MEMO,
          metadata: {
            ...meta,
            checkoutKind: "topup",
            packLabel: `topup+${pack}`,
          },
        }),
        success_url: `${successBase}?topup=ok&pack=${pack}&session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: `${successBase}?topup=cancel`,
      });
      assertStripeObjectIsTestMode(session, "checkout.session");
      try {
        await recordCgvAcceptance(prisma, {
          userId: req.userId,
          version: cgvGate.version,
          checkoutKind: "topup",
          packSize: pack,
          quantity: 1,
          eventId,
          stripeSessionId: session.id,
        });
      } catch (recordErr) {
        console.error("events/:eventId/billing/create-topup-session cgv", recordErr);
        return res.status(500).json({
          error: "CGV_ACCEPTANCE_RECORD_FAILED",
          message: "Impossible d’enregistrer l’acceptation des CGV.",
        });
      }
      return res.json({ url: session.url, pack, eventId });
    } catch (e) {
      if (e instanceof StripeModeError) {
        console.error("events/:eventId/billing/create-topup-session", e.code);
        return res.status(503).json({
          error: e.code,
          message: e.message,
        });
      }
      console.error("events/:eventId/billing/create-topup-session", e);
      return res
        .status(500)
        .json({ error: "Impossible de créer la session de recharge." });
    }
  },
);

/**
 * Mappe un Payment DB → payload API Achats/factures (Lot 4.4).
 * @param {object} p
 */
function mapPaymentRow(p) {
  const kind =
    p.kind ||
    (Number(p.credits) > 0 ? "activation" : p.eventId ? "topup" : "other");
  const quantity =
    Number.isFinite(Number(p.quantity)) && Number(p.quantity) > 0
      ? Math.trunc(Number(p.quantity))
      : Math.max(0, Number(p.credits) || 0) || 1;
  const pack = p.capacity ?? p.packSize;
  const hasInvoice = Boolean(p.stripeInvoiceId || p.invoiceNumber);
  let description;
  if (kind === "topup") {
    description = pack
      ? `Recharge +${pack} participants`
      : "Recharge capacité";
    if (p.event?.title) description += ` — ${p.event.title}`;
  } else if (kind === "activation") {
    description = pack
      ? `Achat activation${quantity > 1 ? "s" : ""} ${pack} participants`
      : `Achat activation${quantity > 1 ? "s" : ""}`;
  } else {
    description = "Paiement";
  }
  return {
    id: p.id,
    amount: p.amount,
    credits: p.credits,
    createdAt: p.createdAt,
    kind,
    purchaseType: kind,
    quantity,
    packSize: p.packSize,
    capacity: p.capacity,
    unitAmountTtcCents: p.unitAmountTtcCents,
    currency: p.currency || "EUR",
    offerCode: p.offerCode,
    offerPriceId: p.offerPriceId,
    paymentRef: p.stripeSessionId,
    status: "paid",
    eventId: p.eventId || p.event?.id || null,
    eventTitle: p.event?.title || null,
    description,
    invoiceNumber: p.invoiceNumber || null,
    stripeInvoiceId: p.stripeInvoiceId || null,
    hasInvoice,
    invoiceAvailable: hasInvoice,
    hasHostedInvoice: Boolean(p.hostedInvoiceUrl),
    /** PDF Stripe conserve « Amount due » après paiement (comportement natif). */
    pdfShowsAmountDueByDesign: hasInvoice,
    isTestMode: true,
  };
}

app.get("/billing/payments", requireAuth, async (req, res) => {
  try {
    const rawKind = String(req.query.kind || "")
      .trim()
      .toLowerCase();
    const kindFilter =
      rawKind && ["activation", "topup"].includes(rawKind) ? rawKind : null;
    const pageRaw = Number(req.query.page);
    const pageSizeRaw = Number(req.query.pageSize);
    const paginate =
      req.query.page != null ||
      req.query.pageSize != null ||
      req.query.paginated === "1";
    const page =
      Number.isFinite(pageRaw) && pageRaw >= 1 ? Math.trunc(pageRaw) : 1;
    const pageSize = Math.min(
      50,
      Math.max(
        5,
        Number.isFinite(pageSizeRaw) && pageSizeRaw >= 1
          ? Math.trunc(pageSizeRaw)
          : 20,
      ),
    );

    /** @type {import("@prisma/client").Prisma.PaymentWhereInput} */
    const where = { userId: req.userId };
    if (kindFilter === "activation") {
      where.OR = [{ kind: "activation" }, { credits: { gt: 0 } }];
    } else if (kindFilter === "topup") {
      where.OR = [{ kind: "topup" }, { AND: [{ credits: 0 }, { eventId: { not: null } }] }];
    }

    const select = {
      id: true,
      amount: true,
      credits: true,
      createdAt: true,
      kind: true,
      quantity: true,
      unitAmountTtcCents: true,
      currency: true,
      packSize: true,
      capacity: true,
      offerCode: true,
      offerPriceId: true,
      stripeSessionId: true,
      eventId: true,
      stripeInvoiceId: true,
      invoiceNumber: true,
      invoicePdfUrl: true,
      hostedInvoiceUrl: true,
      event: { select: { id: true, title: true } },
    };

    if (!paginate) {
      // Compat Lot 4.3 : tableau plat (tous les paiements).
      const payments = await prisma.payment.findMany({
        where,
        orderBy: { createdAt: "desc" },
        select,
      });
      return res.json(payments.map(mapPaymentRow));
    }

    const [total, payments, aggregates] = await Promise.all([
      prisma.payment.count({ where }),
      prisma.payment.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
        select,
      }),
      prisma.payment.aggregate({
        where: { userId: req.userId },
        _sum: { amount: true, credits: true },
        _count: { _all: true },
      }),
    ]);

    return res.json({
      items: payments.map(mapPaymentRow),
      page,
      pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
      kind: kindFilter,
      summary: {
        totalAmountCents: Math.max(0, Number(aggregates._sum.amount) || 0),
        totalActivationsBought: Math.max(
          0,
          Number(aggregates._sum.credits) || 0,
        ),
        paymentCount: Math.max(0, Number(aggregates._count._all) || 0),
      },
      isTestMode: true,
    });
  } catch (e) {
    console.error("billing/payments", e);
    return res.status(500).json({ error: "Erreur serveur." });
  }
});

/** Lot 4.4 — profil de facturation (indépendant organisateurs). */
app.get("/billing/profile", requireAuth, async (req, res) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.userId },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        stripeCustomerId: true,
        billingProfile: true,
      },
    });
    if (!user) {
      return res.status(404).json({ error: "Utilisateur introuvable." });
    }
    // AV-287 — pas de détail fiscal / noms d’env côté client.
    return res.json({
      profile: serializeBillingProfile(user.billingProfile, user),
      hasStripeCustomer: Boolean(user.stripeCustomerId),
      isTestMode: true,
    });
  } catch (e) {
    console.error("billing/profile GET", e);
    return res.status(500).json({ error: "Erreur serveur." });
  }
});

app.put("/billing/profile", requireAuth, async (req, res) => {
  try {
    const parsed = parseBillingProfileInput(req.body);
    if (!parsed.ok) {
      return res.status(400).json({ error: parsed.error, code: parsed.code });
    }
    const user = await prisma.user.findUnique({
      where: { id: req.userId },
      select: { id: true, email: true },
    });
    if (!user) {
      return res.status(404).json({ error: "Utilisateur introuvable." });
    }

    const profile = await prisma.billingProfile.upsert({
      where: { userId: req.userId },
      create: { userId: req.userId, ...parsed.data },
      update: { ...parsed.data },
    });

    // Sync Stripe Customer si déjà lié (futurs achats) — sans toucher factures historiques.
    let stripeSynced = false;
    try {
      assertFinancialStripeReady();
      const stripe = getStripeClient();
      await ensureStripeCustomer({
        stripe,
        prisma,
        userId: req.userId,
      });
      stripeSynced = true;
    } catch (err) {
      if (!(err instanceof StripeModeError)) {
        console.warn(
          "billing/profile sync customer",
          err?.message || "error",
        );
      }
    }

    return res.json({
      ok: true,
      profile: serializeBillingProfile(profile, user),
      stripeSynced,
      isTestMode: true,
    });
  } catch (e) {
    console.error("billing/profile PUT", e);
    return res.status(500).json({ error: "Erreur serveur." });
  }
});

/** Prérequis vendeur / fiscaux — admin interne uniquement (pas d’exposition client). */
app.get(
  "/billing/fiscal-status",
  requireAuth,
  requireAdmin,
  async (_req, res) => {
    try {
      return res.json({
        ...assessSellerFiscalReadiness(),
        isTestMode: true,
        stripeMode: getStripeModeStatus().mode,
        pdfAmountDueNote: STRIPE_PDF_AMOUNT_DUE_NOTE,
      });
    } catch (e) {
      console.error("billing/fiscal-status", e);
      return res.status(500).json({ error: "Erreur serveur." });
    }
  },
);

/**
 * Téléchargement PDF facture — droits stricts (owner only).
 * Rafraîchit l’URL Stripe ; pas d’invention pour anciens paiements.
 */
/**
 * Documents facture — owner only.
 * ?doc=pdf (défaut) | hosted (page Stripe avec statut payé / reçu).
 * Le PDF conserve « Amount due » après paiement (comportement natif Stripe).
 */
app.get("/billing/payments/:paymentId/invoice", requireAuth, async (req, res) => {
  try {
    assertFinancialStripeReady();
    const paymentId = String(req.params.paymentId || "").trim();
    const doc = String(req.query.doc || "pdf")
      .trim()
      .toLowerCase();
    if (!paymentId) {
      return res.status(400).json({ error: "paymentId requis." });
    }
    const payment = await prisma.payment.findFirst({
      where: { id: paymentId, userId: req.userId },
      select: {
        id: true,
        stripeInvoiceId: true,
        invoiceNumber: true,
        invoicePdfUrl: true,
        hostedInvoiceUrl: true,
      },
    });
    if (!payment) {
      return res.status(404).json({ error: "Paiement introuvable." });
    }
    if (!payment.stripeInvoiceId) {
      return res.status(404).json({
        error: "INVOICE_UNAVAILABLE",
        message: "Facture indisponible",
      });
    }

    const stripe = getStripeClient();
    const invoice = await stripe.invoices.retrieve(payment.stripeInvoiceId);
    assertStripeObjectIsTestMode(invoice, "invoice");
    const pdfUrl = invoice.invoice_pdf
      ? String(invoice.invoice_pdf)
      : payment.invoicePdfUrl;
    const hostedUrl = invoice.hosted_invoice_url
      ? String(invoice.hosted_invoice_url)
      : payment.hostedInvoiceUrl;

    await attachInvoiceToPayment(prisma, {
      paymentId: payment.id,
      stripeInvoiceId: String(invoice.id),
      invoiceNumber: invoice.number
        ? String(invoice.number)
        : payment.invoiceNumber,
      invoicePdfUrl: pdfUrl || null,
      hostedInvoiceUrl: hostedUrl || null,
    });

    const targetUrl =
      doc === "hosted" || doc === "receipt" ? hostedUrl : pdfUrl;
    if (!targetUrl) {
      return res.status(404).json({
        error: "INVOICE_UNAVAILABLE",
        message: "Facture indisponible",
      });
    }

    const wantsJson =
      String(req.query.format || "").toLowerCase() === "json" ||
      (req.headers.accept || "").includes("application/json");
    if (wantsJson) {
      return res.json({
        url: targetUrl,
        pdfUrl: pdfUrl || null,
        hostedInvoiceUrl: hostedUrl || null,
        doc: doc === "hosted" || doc === "receipt" ? "hosted" : "pdf",
        invoiceNumber: invoice.number || payment.invoiceNumber,
        stripeInvoiceId: invoice.id,
        status: invoice.status || null,
        amountDue: invoice.amount_due,
        amountPaid: invoice.amount_paid,
        pdfAmountDueNote: STRIPE_PDF_AMOUNT_DUE_NOTE,
        isTestMode: true,
      });
    }
    return res.redirect(302, targetUrl);
  } catch (e) {
    if (e instanceof StripeModeError) {
      return res.status(503).json({ error: e.code, message: e.message });
    }
    console.error("billing/payments/:id/invoice", e);
    return res.status(500).json({ error: "Erreur serveur." });
  }
});

/**
 * Lot 4.3 — stock activations (disponibles vs consommées, par capacité).
 */
app.get("/billing/activation-stock", requireAuth, async (req, res) => {
  try {
    const userId = req.userId;
    const [user, activations] = await Promise.all([
      prisma.user.findUnique({
        where: { id: userId },
        select: { eventCredits: true },
      }),
      prisma.eventActivation.findMany({
        where: { userId },
        select: { participantsLimit: true, consumedAt: true },
      }),
    ]);
    if (!user) {
      return res.status(404).json({ error: "Utilisateur introuvable." });
    }
    const stock = summarizeActivationStock({
      eventCredits: user.eventCredits,
      activations,
    });
    /** @type {Record<string, { available: number, consumed: number }>} */
    const byCapacity = {};
    for (const [cap, counts] of Object.entries(stock.byCapacity)) {
      byCapacity[String(cap)] = counts;
    }
    return res.json({
      availableTotal: stock.availableTotal,
      consumedTotal: stock.consumedTotal,
      typedAvailable: stock.typedAvailable,
      typedConsumed: stock.typedConsumed,
      legacyAvailable: stock.legacyAvailable,
      byCapacity,
    });
  } catch (e) {
    console.error("billing/activation-stock", e);
    return res.status(500).json({ error: "Erreur serveur." });
  }
});

/**
 * Lot 4.3 — historique mouvements activations (faits existants uniquement).
 * Sources : Payment (achat/recharge), EventActivation consommées, ActivationLedger (grants).
 */
app.get("/billing/activation-history", requireAuth, async (req, res) => {
  try {
    const userId = req.userId;
    const rawKind = String(req.query.kind || "")
      .trim()
      .toLowerCase();
    const kindFilter =
      rawKind &&
      ["purchase", "grant", "consume", "topup"].includes(rawKind)
        ? rawKind
        : null;
    const pageRaw = Number(req.query.page);
    const pageSizeRaw = Number(req.query.pageSize);
    const page =
      Number.isFinite(pageRaw) && pageRaw >= 1 ? Math.trunc(pageRaw) : 1;
    const pageSize = Math.min(
      50,
      Math.max(
        5,
        Number.isFinite(pageSizeRaw) && pageSizeRaw >= 1
          ? Math.trunc(pageSizeRaw)
          : 20,
      ),
    );

    const [payments, consumed, grants] = await Promise.all([
      prisma.payment.findMany({
        where: { userId },
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          kind: true,
          credits: true,
          quantity: true,
          packSize: true,
          capacity: true,
          stripeSessionId: true,
          eventId: true,
          createdAt: true,
          event: { select: { id: true, title: true } },
        },
      }),
      prisma.eventActivation.findMany({
        where: { userId, consumedAt: { not: null } },
        orderBy: { consumedAt: "desc" },
        select: {
          id: true,
          participantsLimit: true,
          consumedAt: true,
          paymentId: true,
          eventId: true,
          event: { select: { id: true, title: true } },
          payment: { select: { stripeSessionId: true } },
        },
      }),
      // Grants + consommations legacy (sans EventActivation liée).
      // Purchase/topup/consume typés viennent de Payment / EventActivation (pas de doublon).
      prisma.activationLedger.findMany({
        where: {
          userId,
          OR: [
            { kind: LEDGER_KINDS.GRANT },
            { kind: LEDGER_KINDS.CONSUME, eventActivationId: null },
          ],
        },
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          kind: true,
          packSize: true,
          capacity: true,
          quantity: true,
          paymentId: true,
          eventId: true,
          eventActivationId: true,
          note: true,
          createdAt: true,
        },
      }),
    ]);

    /** @type {ReturnType<typeof normalizeHistoryMovement>[]} */
    const movements = [];

    for (const p of payments) {
      const isTopup =
        p.kind === "topup" ||
        (Number(p.credits) === 0 && Boolean(p.eventId));
      const isPurchase =
        !isTopup &&
        (p.kind === "activation" || Number(p.credits) > 0);
      if (!isTopup && !isPurchase) continue;
      const kind = isTopup ? LEDGER_KINDS.TOPUP : LEDGER_KINDS.PURCHASE;
      if (kindFilter && kind !== kindFilter) continue;
      // Payment = source de vérité snapshot (pas de doublon ledger purchase/topup).
      const qty = isTopup
        ? 1
        : Math.max(
            1,
            Number(p.quantity) || Number(p.credits) || 1,
          );
      movements.push(
        normalizeHistoryMovement({
          id: `pay_${p.id}`,
          date: p.createdAt,
          kind,
          capacity: p.capacity ?? p.packSize,
          packSize: p.packSize ?? p.capacity,
          quantity: qty,
          eventId: p.eventId || p.event?.id || null,
          eventTitle: p.event?.title || null,
          paymentId: p.id,
          paymentRef: p.stripeSessionId,
          note: isTopup
            ? "Recharge capacité (n’alimente pas le stock)"
            : null,
          isEventTopup: isTopup,
        }),
      );
    }

    for (const row of consumed) {
      if (kindFilter && kindFilter !== LEDGER_KINDS.CONSUME) continue;
      movements.push(
        normalizeHistoryMovement({
          id: `act_${row.id}`,
          date: row.consumedAt,
          kind: LEDGER_KINDS.CONSUME,
          capacity: row.participantsLimit,
          packSize: row.participantsLimit,
          quantity: 1,
          eventId: row.eventId || row.event?.id || null,
          eventTitle: row.event?.title || null,
          paymentId: row.paymentId,
          paymentRef: row.payment?.stripeSessionId || null,
          note: null,
          isEventTopup: false,
        }),
      );
    }

    for (const g of grants) {
      if (kindFilter && kindFilter !== g.kind) continue;
      movements.push(
        normalizeHistoryMovement({
          id: `led_${g.id}`,
          date: g.createdAt,
          kind: g.kind,
          capacity: g.capacity,
          packSize: g.packSize,
          quantity: g.quantity,
          eventId: g.eventId,
          eventTitle: null,
          paymentId: g.paymentId,
          paymentRef: null,
          note: g.note,
          isEventTopup: false,
        }),
      );
    }

    movements.sort((a, b) => {
      const ta = Date.parse(a.date) || 0;
      const tb = Date.parse(b.date) || 0;
      return tb - ta;
    });

    const total = movements.length;
    const start = (page - 1) * pageSize;
    const items = movements.slice(start, start + pageSize);

    return res.json({
      items,
      page,
      pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
      kind: kindFilter,
    });
  } catch (e) {
    console.error("billing/activation-history", e);
    return res.status(500).json({ error: "Erreur serveur." });
  }
});

/**
 * Liste admin : live + compteurs (questions, votes, participants distincts).
 * @returns {Promise<Array<{
 *   id: string;
 *   title: string;
 *   slug: string;
 *   createdAt: string;
 *   liveState: string;
 *   voteState: string;
 *   displayState: string;
 *   pollCount: number;
 *   voteCount: number;
 *   participantCount: number;
 *   landingEnabled: boolean;
 * }>>}
 */
async function listEventsForAdmin(userId) {
  const events = await prisma.event.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      title: true,
      slug: true,
      createdAt: true,
      participantsLimit: true,
      landingEnabled: true,
      visibility: true,
      city: true,
      startsAt: true,
      primaryThemeId: true,
      secondaryThemeId: true,
      organizerProfileId: true,
      liveState: true,
      voteState: true,
      displayState: true,
      isLiveConsumed: true,
      isLocked: true,
      polls: {
        where: { advancedQuizQuestion: { is: null } },
        select: { id: true },
      },
    },
  });

  const countsByEvent = await fetchEventVoteParticipantCounts(
    prisma,
    events.map((e) => e.id),
  );

  return events.map((e) => {
    const counts = countsByEvent.get(e.id) || {
      voteCount: 0,
      participantCount: 0,
    };
    return {
      id: e.id,
      title: e.title,
      slug: e.slug,
      createdAt: e.createdAt.toISOString(),
      liveState: String(e.liveState).toLowerCase(),
      voteState: String(e.voteState).toLowerCase(),
      displayState: String(e.displayState).toLowerCase(),
      landingEnabled: Boolean(e.landingEnabled),
      isLiveConsumed: Boolean(e.isLiveConsumed),
      isLocked: Boolean(e.isLocked),
      ...visibilityApiFields(e.visibility),
      city: e.city ?? null,
      startsAt: e.startsAt ? e.startsAt.toISOString() : null,
      primaryThemeId: e.primaryThemeId ?? null,
      secondaryThemeId: e.secondaryThemeId ?? null,
      organizerProfileId: e.organizerProfileId ?? null,
      discoverEligible: isDiscoverEligible(e),
      pollCount: e.polls.length,
      voteCount: counts.voteCount,
      participantCount: counts.participantCount,
      participantsUsed: counts.participantCount,
      participantsLimit: Number(e.participantsLimit || 500),
    };
  });
}

/** Liste des événements (admin / « Mes événements ») */
app.get("/events", requireAuth, async (req, res) => {
  try {
    const list = await listEventsForAdmin(req.userId);
    return res.json(list);
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: "Erreur serveur." });
  }
});

/** Lot B — catalogue thèmes Discover (public). */
app.get("/discover/themes", async (_req, res) => {
  try {
    const themes = await prisma.theme.findMany({
      where: { active: true },
      orderBy: [{ sortOrder: "asc" }, { label: "asc" }],
      select: { id: true, slug: true, label: true, sortOrder: true },
    });
    return res.json({
      themes: themes.map((t) => ({
        id: t.id,
        slug: t.slug,
        label: t.label,
        sortOrder: t.sortOrder,
      })),
    });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: "Erreur serveur." });
  }
});

/**
 * Lot C SEO — URLs mini-sites indexables pour sitemap.xml.
 * PUBLIC + landingEnabled + sans invite ; terminés inclus ; jamais ?reh=.
 */
app.get("/seo/sitemap-events", async (_req, res) => {
  try {
    const rows = await prisma.event.findMany({
      where: sitemapEventsWhere(),
      select: {
        slug: true,
        visibility: true,
        landingEnabled: true,
        inviteEnabled: true,
        updatedAt: true,
        liveState: true,
      },
      orderBy: [{ updatedAt: "desc" }, { slug: "asc" }],
      take: 5000,
    });
    const events = mapSitemapEventEntries(rows).map((e) => ({
      path: e.path,
      lastModified: e.lastModified,
      // liveState exposé pour debug / tests — pas utilisé comme filtre d’exclusion
      liveState: e.liveState,
    }));
    return res.json({
      discoverPath: "/discover",
      events,
    });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: "Erreur serveur." });
  }
});

/**
 * Lot B — annuaire Discover (public).
 * Query: category, q, city, theme, participation, favorites, limit, offset
 * Uniquement événements PUBLIC éligibles (thème + startsAt). Privés exclus.
 */
app.get("/discover/events", optionalAuth, async (req, res) => {
  try {
    const favoritesFlag = parseDiscoverFavoritesFlag(req.query.favorites);
    const built = buildDiscoverEventsQuery({
      category: req.query.category,
      q: req.query.q,
      city: req.query.city,
      theme: req.query.theme,
      participation: req.query.participation,
      favorites: favoritesFlag,
      favoriteUserId: favoritesFlag ? req.userId : null,
    });
    if (!built.ok) {
      return res.status(built.status).json({
        error: built.error,
        code: built.code,
      });
    }
    const limit = parseDiscoverLimit(req.query.limit);
    const offset = parseDiscoverOffset(req.query.offset);

    const rows = await prisma.event.findMany({
      where: built.prismaWhere,
      orderBy: [{ startsAt: "asc" }, { id: "asc" }],
      skip: offset,
      take: limit + 1,
      select: {
        id: true,
        title: true,
        slug: true,
        city: true,
        description: true,
        startsAt: true,
        visibility: true,
        liveState: true,
        isLiveConsumed: true,
        landingEnabled: true,
        landingCoverUrl: true,
        primaryTheme: {
          select: { id: true, slug: true, label: true },
        },
        secondaryTheme: {
          select: { id: true, slug: true, label: true },
        },
        organizerProfile: {
          select: {
            id: true,
            slug: true,
            displayName: true,
            type: true,
            imageUrl: true,
            isPublic: true,
            publicVisibilityRestrictedAt: true,
          },
        },
      },
    });

    const filtered = filterDiscoverRowsByCategory(rows, {
      category: built.category,
      excludeOverdueUnlessRequested: built.excludeOverdueUnlessRequested,
      now: built.now,
    });

    // Lot A — onglet Tous (category absente) : live → à venir ↑ → terminés ↓
    // (tri page courante ; pagination unifiée multi-catégories = amélioration API ultérieure).
    const ordered =
      built.category == null
        ? [...filtered].sort((a, b) => {
            const rank = (cat) =>
              cat === "live" ? 0 : cat === "upcoming" ? 1 : cat === "finished" ? 2 : 3;
            const ca = a.discoverCategory;
            const cb = b.discoverCategory;
            const ra = rank(ca);
            const rb = rank(cb);
            if (ra !== rb) return ra - rb;
            const ta =
              a.startsAt instanceof Date
                ? a.startsAt.getTime()
                : a.startsAt
                  ? new Date(a.startsAt).getTime()
                  : NaN;
            const tb =
              b.startsAt instanceof Date
                ? b.startsAt.getTime()
                : b.startsAt
                  ? new Date(b.startsAt).getTime()
                  : NaN;
            const aOk = Number.isFinite(ta);
            const bOk = Number.isFinite(tb);
            if (ca === "finished") {
              if (aOk && bOk) return tb - ta;
              if (aOk) return -1;
              if (bOk) return 1;
              return String(a.id || "").localeCompare(String(b.id || ""));
            }
            if (aOk && bOk) return ta - tb;
            if (aOk) return -1;
            if (bOk) return 1;
            return String(a.id || "").localeCompare(String(b.id || ""));
          })
        : filtered;

    const pageRows = ordered.slice(0, limit);
    let favoriteIds = new Set();
    if (req.userId && pageRows.length > 0) {
      const favs = await prisma.eventFavorite.findMany({
        where: {
          userId: req.userId,
          eventId: { in: pageRows.map((r) => r.id) },
        },
        select: { eventId: true },
      });
      favoriteIds = new Set(favs.map((f) => f.eventId));
    }

    const page = pageRows.map((row) => {
      const card = mapDiscoverEventCard(
        {
          ...row,
          landingCoverUrl: absolutizeStoredAssetUrl(row.landingCoverUrl),
        },
        absolutizeStoredAssetUrl,
      );
      return {
        ...card,
        isFavorite: favoriteIds.has(row.id),
      };
    });
    const hasMore = ordered.length > limit;

    return res.json({
      events: page,
      pagination: {
        limit,
        offset,
        hasMore,
        nextOffset: hasMore ? offset + limit : null,
      },
      filters: {
        category: built.category,
        q: built.q || null,
        city: built.city,
        theme: built.themeRef,
        favorites: Boolean(built.favorites),
        participation: built.participation,
      },
    });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: "Erreur serveur." });
  }
});

/** Lot D / Lot 2 — profils du compte connecté. */
app.get("/me/profiles", requireAuth, async (req, res) => {
  try {
    const profiles = await prisma.organizerProfile.findMany({
      where: { ownerUserId: req.userId },
      orderBy: [{ type: "asc" }, { createdAt: "asc" }],
    });
    return res.json({
      profiles: profiles.map((p) =>
        mapOwnerProfileJson(p, absolutizeStoredAssetUrl),
      ),
    });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: "Erreur serveur." });
  }
});

/**
 * Lot D / Lot 2 — créer un profil.
 * Body: { type, displayName, organizationCategory? (req. orga), bio?, websiteUrl?,
 *   publicEmail?, publicPhone?, city?, countryCode?, socialLinks?, isPublic? }
 * PERSONAL : 1 max / compte (verrou + index partiel). Type immuable ensuite.
 */
app.post("/me/profiles", requireAuth, async (req, res) => {
  try {
    const body = req.body ?? {};
    const type = parseProfileType(body.type);
    if (!type) {
      return res.status(400).json({
        error: 'type invalide ("personal" ou "organization").',
        code: "INVALID_PROFILE_TYPE",
      });
    }
    const displayName = normalizeDisplayName(body.displayName);
    if (displayName === undefined || displayName === null) {
      return res.status(400).json({
        error:
          "displayName requis (nom ou pseudonyme explicite — pas une adresse e-mail).",
        code: "INVALID_DISPLAY_NAME",
      });
    }

    const isOrganization = type === PROFILE_TYPES.ORGANIZATION;
    const optional = parseOptionalProfileFields(body, {
      isOrganization,
      requireOrganizationCategory: isOrganization,
    });
    if (!optional.ok) {
      return res.status(400).json({
        error: optional.error,
        ...(optional.code ? { code: optional.code } : {}),
      });
    }
    if (isOrganization && !optional.data.organizationCategory) {
      return res.status(400).json({
        error: "organizationCategory requis pour une organisation.",
        code: "ORGANIZATION_CATEGORY_REQUIRED",
      });
    }

    let isPublic = optional.data.isPublic;
    if (typeof isPublic !== "boolean") {
      isPublic = isOrganization;
    }

    try {
      const created = await prisma.$transaction(async (tx) => {
        if (type === PROFILE_TYPES.PERSONAL) {
          await tx.$executeRaw`
            SELECT pg_advisory_xact_lock(
              hashtext(${`organizer-personal:${req.userId}`})
            )
          `;
          const existingPersonal = await tx.organizerProfile.findFirst({
            where: { ownerUserId: req.userId, type: PROFILE_TYPES.PERSONAL },
            select: { id: true },
          });
          if (existingPersonal) {
            const err = new Error("PERSONAL_PROFILE_EXISTS");
            err.code = "PERSONAL_PROFILE_EXISTS";
            throw err;
          }
        }

        const slug = await allocateUniqueProfileSlug(tx, displayName);
        return tx.organizerProfile.create({
          data: {
            ownerUserId: req.userId,
            type,
            slug,
            displayName,
            bio: optional.data.bio ?? null,
            websiteUrl: optional.data.websiteUrl ?? null,
            organizationCategory: isOrganization
              ? optional.data.organizationCategory
              : null,
            publicEmail: optional.data.publicEmail ?? null,
            publicPhone: optional.data.publicPhone ?? null,
            city: optional.data.city ?? null,
            countryCode: optional.data.countryCode ?? null,
            socialLinks: optional.data.socialLinks ?? undefined,
            isPublic,
          },
        });
      });
      return res.status(201).json({
        profile: mapOwnerProfileJson(created, absolutizeStoredAssetUrl),
      });
    } catch (e) {
      if (e?.code === "PERSONAL_PROFILE_EXISTS") {
        return res.status(409).json({
          error: "Un profil particulier existe déjà pour ce compte.",
          code: "PERSONAL_PROFILE_EXISTS",
        });
      }
      // Index partiel unique (course concurrente)
      if (e?.code === "P2002") {
        const targets = Array.isArray(e?.meta?.target) ? e.meta.target : [];
        if (
          targets.includes("ownerUserId") ||
          String(e?.meta?.target || "").includes("personal")
        ) {
          return res.status(409).json({
            error: "Un profil particulier existe déjà pour ce compte.",
            code: "PERSONAL_PROFILE_EXISTS",
          });
        }
      }
      throw e;
    }
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: "Erreur serveur." });
  }
});

app.patch("/me/profiles/:profileId", requireAuth, async (req, res) => {
  try {
    const profileId = String(req.params.profileId || "").trim();
    const existing = await prisma.organizerProfile.findFirst({
      where: { id: profileId, ownerUserId: req.userId },
    });
    if (!existing) {
      return res.status(404).json({ error: "Profil introuvable." });
    }
    const body = req.body ?? {};
    if (Object.prototype.hasOwnProperty.call(body, "type")) {
      return res.status(400).json({
        error: "Le type de profil n’est pas modifiable.",
        code: "PROFILE_TYPE_IMMUTABLE",
      });
    }

    /** @type {Record<string, unknown>} */
    const data = {};
    if (Object.prototype.hasOwnProperty.call(body, "displayName")) {
      const displayName = normalizeDisplayName(body.displayName);
      if (displayName === undefined || displayName === null) {
        return res.status(400).json({
          error:
            "displayName invalide (nom explicite requis — pas une adresse e-mail).",
          code: "INVALID_DISPLAY_NAME",
        });
      }
      data.displayName = displayName;
      // Lot 2 : le slug ne suit plus automatiquement le nom (édition maîtrisée).
    }

    const isOrganization = existing.type === PROFILE_TYPES.ORGANIZATION;
    const optional = parseOptionalProfileFields(body, {
      isOrganization,
      requireOrganizationCategory: false,
    });
    if (!optional.ok) {
      return res.status(400).json({
        error: optional.error,
        ...(optional.code ? { code: optional.code } : {}),
      });
    }
    Object.assign(data, optional.data);

    if (
      isOrganization &&
      Object.prototype.hasOwnProperty.call(data, "organizationCategory") &&
      data.organizationCategory == null
    ) {
      return res.status(400).json({
        error: "organizationCategory requis pour une organisation.",
        code: "ORGANIZATION_CATEGORY_REQUIRED",
      });
    }
    if (!isOrganization) {
      delete data.organizationCategory;
    }

    let nextSlug = null;
    if (Object.prototype.hasOwnProperty.call(body, "slug")) {
      const slugNorm = normalizeProfileSlug(body.slug);
      if (slugNorm === undefined || slugNorm === null) {
        return res.status(400).json({
          error: "slug invalide (minuscules, chiffres, tirets).",
          code: "INVALID_SLUG",
        });
      }
      nextSlug = slugNorm;
    }

    if (Object.keys(data).length === 0 && !nextSlug) {
      return res.status(400).json({
        error:
          "Corps attendu : au moins un champ modifiable (displayName, slug, bio, …).",
      });
    }

    try {
      const updated = await prisma.$transaction(async (tx) => {
        if (nextSlug && nextSlug !== existing.slug) {
          data.slug = await changeProfileSlugPreservingAlias(
            tx,
            existing,
            nextSlug,
          );
        }
        return tx.organizerProfile.update({
          where: { id: existing.id },
          data,
        });
      });
      return res.json({
        profile: mapOwnerProfileJson(updated, absolutizeStoredAssetUrl),
      });
    } catch (e) {
      if (e?.code === "SLUG_TAKEN" || e?.message === "SLUG_TAKEN") {
        return res.status(409).json({
          error: "Ce slug est déjà utilisé.",
          code: "SLUG_TAKEN",
        });
      }
      if (e?.code === "P2002") {
        return res.status(409).json({
          error: "Ce slug est déjà utilisé.",
          code: "SLUG_TAKEN",
        });
      }
      throw e;
    }
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: "Erreur serveur." });
  }
});

/**
 * Suppression confirmée côté client.
 * Events : organizerProfileId → SetNull (snapshots about* conservés).
 * Follows / alias : cascade profil uniquement.
 */
app.delete("/me/profiles/:profileId", requireAuth, async (req, res) => {
  try {
    const profileId = String(req.params.profileId || "").trim();
    const existing = await prisma.organizerProfile.findFirst({
      where: { id: profileId, ownerUserId: req.userId },
      select: { id: true },
    });
    if (!existing) {
      return res.status(404).json({ error: "Profil introuvable." });
    }
    await prisma.organizerProfile.delete({ where: { id: existing.id } });
    return res.json({ ok: true, id: existing.id });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: "Erreur serveur." });
  }
});

app.post(
  "/me/profiles/:profileId/image",
  requireAuth,
  /** Déjà un middleware multer `.single("file")` — ne pas rappeler `.single`. */
  uploadMiddleware,
  async (req, res) => {
    try {
      const profileId = String(req.params.profileId || "").trim();
      const existing = await prisma.organizerProfile.findFirst({
        where: { id: profileId, ownerUserId: req.userId },
        select: { id: true },
      });
      if (!existing) {
        return res.status(404).json({ error: "Profil introuvable." });
      }
      if (!req.file?.buffer) {
        return res.status(400).json({ error: "Fichier image requis." });
      }
      const uploadResult = await uploadImageBufferToCloudinary({
        buffer: req.file.buffer,
        profileId: existing.id,
        kind: "profile_image",
      });
      const updated = await prisma.organizerProfile.update({
        where: { id: existing.id },
        data: { imageUrl: uploadResult.secureUrl },
      });
      return res.json({
        profile: mapOwnerProfileJson(updated, absolutizeStoredAssetUrl),
      });
    } catch (e) {
      console.error(e);
      return res.status(500).json({
        error:
          typeof e?.message === "string" && e.message.includes("Cloudinary")
            ? e.message
            : "Erreur serveur.",
      });
    }
  },
);

/** Lot 2 — supprimer l’image / logo du profil (remplaçable via POST). */
app.delete("/me/profiles/:profileId/image", requireAuth, async (req, res) => {
  try {
    const profileId = String(req.params.profileId || "").trim();
    const existing = await prisma.organizerProfile.findFirst({
      where: { id: profileId, ownerUserId: req.userId },
      select: { id: true },
    });
    if (!existing) {
      return res.status(404).json({ error: "Profil introuvable." });
    }
    const updated = await prisma.organizerProfile.update({
      where: { id: existing.id },
      data: { imageUrl: null },
    });
    return res.json({
      profile: mapOwnerProfileJson(updated, absolutizeStoredAssetUrl),
    });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: "Erreur serveur." });
  }
});

const eventTemplateListInclude = {
  organizerProfile: {
    select: {
      id: true,
      displayName: true,
      type: true,
      isPublic: true,
    },
  },
};

/** V1A Lot 3 — liste des modèles d’événements du compte. */
app.get("/me/event-templates", requireAuth, async (req, res) => {
  try {
    const rows = await prisma.eventTemplate.findMany({
      where: { ownerUserId: req.userId },
      include: eventTemplateListInclude,
      orderBy: [{ updatedAt: "desc" }],
    });
    return res.json({
      templates: rows.map((r) =>
        mapEventTemplateJson(r, { includeSettings: false }),
      ),
    });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: "Erreur serveur." });
  }
});

/** V1A Lot 3 — détail d’un modèle (settings inclus). */
app.get("/me/event-templates/:templateId", requireAuth, async (req, res) => {
  try {
    const templateId = String(req.params.templateId || "").trim();
    const row = await prisma.eventTemplate.findFirst({
      where: { id: templateId, ownerUserId: req.userId },
      include: eventTemplateListInclude,
    });
    if (!row) {
      return res.status(404).json({ error: "Modèle introuvable." });
    }
    return res.json({ template: mapEventTemplateJson(row) });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: "Erreur serveur." });
  }
});

/**
 * @param {string} userId
 * @param {unknown} rawProfileId
 */
async function resolveOwnedProfileIdOrNull(userId, rawProfileId) {
  if (rawProfileId == null || rawProfileId === "") return { ok: true, id: null };
  if (typeof rawProfileId !== "string") {
    return { ok: false, status: 400, error: "organizerProfileId invalide." };
  }
  const id = rawProfileId.trim();
  if (!id) return { ok: true, id: null };
  const profile = await prisma.organizerProfile.findFirst({
    where: { id, ownerUserId: userId },
    select: { id: true },
  });
  if (!profile) {
    return {
      ok: false,
      status: 403,
      error: "Profil organisateur introuvable ou non autorisé.",
    };
  }
  return { ok: true, id: profile.id };
}

/** V1A Lot 3 — créer un modèle. */
app.post("/me/event-templates", requireAuth, async (req, res) => {
  try {
    const body = req.body ?? {};
    const name =
      typeof body.name === "string" ? body.name.trim().slice(0, 120) : "";
    if (!name) {
      return res.status(400).json({ error: "Le nom du modèle est requis." });
    }
    const profileRes = await resolveOwnedProfileIdOrNull(
      req.userId,
      body.organizerProfileId,
    );
    if (!profileRes.ok) {
      return res.status(profileRes.status).json({ error: profileRes.error });
    }
    const settings = sanitizeTemplateSettings(body.settings);
    const isDefault = Boolean(body.isDefault);
    const created = await prisma.$transaction(async (tx) => {
      const row = await tx.eventTemplate.create({
        data: {
          ownerUserId: req.userId,
          name,
          organizerProfileId: profileRes.id,
          isDefault,
          settings,
        },
        include: eventTemplateListInclude,
      });
      if (isDefault) {
        await clearOtherDefaultTemplates(
          tx,
          req.userId,
          profileRes.id,
          row.id,
        );
      }
      return row;
    });
    return res.status(201).json({ template: mapEventTemplateJson(created) });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: "Erreur serveur." });
  }
});

/** V1A Lot 3 — modifier un modèle. */
app.patch("/me/event-templates/:templateId", requireAuth, async (req, res) => {
  try {
    const templateId = String(req.params.templateId || "").trim();
    const existing = await prisma.eventTemplate.findFirst({
      where: { id: templateId, ownerUserId: req.userId },
    });
    if (!existing) {
      return res.status(404).json({ error: "Modèle introuvable." });
    }
    const body = req.body ?? {};
    /** @type {Record<string, unknown>} */
    const data = {};
    if (typeof body.name === "string") {
      const name = body.name.trim().slice(0, 120);
      if (!name) {
        return res.status(400).json({ error: "Le nom du modèle est requis." });
      }
      data.name = name;
    }
    if (Object.prototype.hasOwnProperty.call(body, "organizerProfileId")) {
      const profileRes = await resolveOwnedProfileIdOrNull(
        req.userId,
        body.organizerProfileId,
      );
      if (!profileRes.ok) {
        return res.status(profileRes.status).json({ error: profileRes.error });
      }
      data.organizerProfileId = profileRes.id;
    }
    if (Object.prototype.hasOwnProperty.call(body, "settings")) {
      data.settings = sanitizeTemplateSettings(body.settings);
    }
    if (Object.prototype.hasOwnProperty.call(body, "isDefault")) {
      data.isDefault = Boolean(body.isDefault);
    }
    const updated = await prisma.$transaction(async (tx) => {
      const row = await tx.eventTemplate.update({
        where: { id: existing.id },
        data,
        include: eventTemplateListInclude,
      });
      if (row.isDefault) {
        await clearOtherDefaultTemplates(
          tx,
          req.userId,
          row.organizerProfileId,
          row.id,
        );
      }
      return row;
    });
    return res.json({ template: mapEventTemplateJson(updated) });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: "Erreur serveur." });
  }
});

/** V1A Lot 3 — dupliquer un modèle. */
app.post(
  "/me/event-templates/:templateId/duplicate",
  requireAuth,
  async (req, res) => {
    try {
      const templateId = String(req.params.templateId || "").trim();
      const existing = await prisma.eventTemplate.findFirst({
        where: { id: templateId, ownerUserId: req.userId },
      });
      if (!existing) {
        return res.status(404).json({ error: "Modèle introuvable." });
      }
      const baseName = String(existing.name || "Modèle").slice(0, 100);
      const created = await prisma.eventTemplate.create({
        data: {
          ownerUserId: req.userId,
          name: `${baseName} (copie)`,
          organizerProfileId: existing.organizerProfileId,
          isDefault: false,
          settings: sanitizeTemplateSettings(existing.settings),
        },
        include: eventTemplateListInclude,
      });
      return res.status(201).json({ template: mapEventTemplateJson(created) });
    } catch (e) {
      console.error(e);
      return res.status(500).json({ error: "Erreur serveur." });
    }
  },
);

/** V1A Lot 3 — supprimer un modèle (n’affecte aucun événement). */
app.delete("/me/event-templates/:templateId", requireAuth, async (req, res) => {
  try {
    const templateId = String(req.params.templateId || "").trim();
    const existing = await prisma.eventTemplate.findFirst({
      where: { id: templateId, ownerUserId: req.userId },
      select: { id: true },
    });
    if (!existing) {
      return res.status(404).json({ error: "Modèle introuvable." });
    }
    await prisma.eventTemplate.delete({ where: { id: existing.id } });
    return res.json({ ok: true });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: "Erreur serveur." });
  }
});

/** V1A Lot 3 — enregistrer un événement existant comme modèle. */
app.post(
  "/events/:eventId/save-as-template",
  requireAuth,
  async (req, res) => {
    try {
      const { eventId } = req.params;
      const owned = await assertEventOwnedBy(eventId, req.userId);
      if (!owned.ok) {
        return res.status(owned.status).json({ error: "Événement introuvable." });
      }
      const source = await prisma.event.findUnique({ where: { id: eventId } });
      if (!source) {
        return res.status(404).json({ error: "Événement introuvable." });
      }
      const body = req.body ?? {};
      const nameRaw =
        typeof body.name === "string" ? body.name.trim().slice(0, 120) : "";
      const name =
        nameRaw ||
        `Modèle — ${String(source.title || "Événement").slice(0, 80)}`;
      let profileId = source.organizerProfileId || null;
      if (Object.prototype.hasOwnProperty.call(body, "organizerProfileId")) {
        const profileRes = await resolveOwnedProfileIdOrNull(
          req.userId,
          body.organizerProfileId,
        );
        if (!profileRes.ok) {
          return res.status(profileRes.status).json({ error: profileRes.error });
        }
        profileId = profileRes.id;
      } else if (profileId) {
        const ownedProfile = await prisma.organizerProfile.findFirst({
          where: { id: profileId, ownerUserId: req.userId },
          select: { id: true },
        });
        if (!ownedProfile) profileId = null;
      }
      const settings = extractSettingsFromEvent(source);
      const isDefault = Boolean(body.isDefault);
      const created = await prisma.$transaction(async (tx) => {
        const row = await tx.eventTemplate.create({
          data: {
            ownerUserId: req.userId,
            name,
            organizerProfileId: profileId,
            isDefault,
            settings,
          },
          include: eventTemplateListInclude,
        });
        if (isDefault) {
          await clearOtherDefaultTemplates(tx, req.userId, profileId, row.id);
        }
        return row;
      });
      return res.status(201).json({ template: mapEventTemplateJson(created) });
    } catch (e) {
      console.error("events/:eventId/save-as-template", e);
      return res.status(500).json({ error: "Erreur serveur." });
    }
  },
);

/**
 * Lot D/E / Lot 2 — page publique organisateur (slug courant ou alias).
 * Profils non publics → 404 (pas de fuite d’existence / adresse privée).
 * Auth optionnelle → isFollowing.
 */
app.get("/organizers/:slugOrId", optionalAuth, async (req, res) => {
  try {
    const key = String(req.params.slugOrId || "").trim();
    if (!key) {
      return res.status(400).json({ error: "Identifiant invalide." });
    }
    const resolved = await findProfileBySlugOrAliasOrId(prisma, key);
    const profile = resolved?.profile;
    if (!profile || !isProfilePubliclyVisible(profile)) {
      return res.status(404).json({ error: "Profil introuvable." });
    }
    let isFollowing = false;
    if (req.userId) {
      const follow = await prisma.organizerFollow.findUnique({
        where: {
          userId_organizerProfileId: {
            userId: req.userId,
            organizerProfileId: profile.id,
          },
        },
        select: { id: true },
      });
      isFollowing = Boolean(follow);
    }
    const events = await prisma.event.findMany({
      where: {
        organizerProfileId: profile.id,
        visibility: EVENT_VISIBILITY.PUBLIC,
      },
      orderBy: [{ startsAt: "desc" }, { createdAt: "desc" }],
      take: 50,
      select: {
        id: true,
        title: true,
        slug: true,
        city: true,
        startsAt: true,
        liveState: true,
        isLiveConsumed: true,
        landingEnabled: true,
        landingCoverUrl: true,
        primaryTheme: { select: { id: true, slug: true, label: true } },
        visibility: true,
        organizerProfileId: true,
        primaryThemeId: true,
      },
    });
    /** Uniquement visibility PUBLIC — jamais les privés. */
    const publicEvents = events.map((e) => {
      /** Même logique Découvrir : MODE TEST (isLiveConsumed=false) ≠ « En direct ». */
      const discoverCategory = resolveDiscoverCategory(e);
      return {
        id: e.id,
        title: e.title,
        slug: e.slug,
        city: e.city ?? null,
        startsAt: e.startsAt ? e.startsAt.toISOString() : null,
        liveState: String(e.liveState || "").toLowerCase(),
        isLiveConsumed: Boolean(e.isLiveConsumed),
        discoverCategory:
          discoverCategory === "upcoming" ||
          discoverCategory === "live" ||
          discoverCategory === "finished"
            ? discoverCategory
            : null,
        landingEnabled: Boolean(e.landingEnabled),
        landingCoverUrl: absolutizeStoredAssetUrl(e.landingCoverUrl),
        primaryTheme: e.primaryTheme
          ? {
              id: e.primaryTheme.id,
              slug: e.primaryTheme.slug,
              label: e.primaryTheme.label,
            }
          : null,
        joinPath: `/join/${e.slug}`,
        landingPath: e.landingEnabled ? `/e/${e.slug}` : null,
      };
    });

    return res.json({
      profile: {
        ...mapPublicProfileJson(profile, absolutizeStoredAssetUrl),
        isFollowing,
        /** Alias historique → slug canonique (SEO / clients). */
        canonicalSlug: profile.slug,
        resolvedViaAlias: resolved?.viaAlias || null,
      },
      events: publicEvents,
    });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: "Erreur serveur." });
  }
});

/** Lot E — suivre un organisateur public (slug ou alias). */
app.post("/organizers/:slugOrId/follow", requireAuth, async (req, res) => {
  try {
    const key = String(req.params.slugOrId || "").trim();
    const resolved = await findProfileBySlugOrAliasOrId(prisma, key);
    const profile = resolved?.profile;
    if (!profile || !canFollowProfile(profile)) {
      return res.status(404).json({
        error: "Profil introuvable ou non public.",
        code: "ORGANIZER_NOT_FOLLOWABLE",
      });
    }
    await prisma.organizerFollow.upsert({
      where: {
        userId_organizerProfileId: {
          userId: req.userId,
          organizerProfileId: profile.id,
        },
      },
      create: { userId: req.userId, organizerProfileId: profile.id },
      update: {},
    });
    return res.json({ ok: true, isFollowing: true, organizerProfileId: profile.id });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: "Erreur serveur." });
  }
});

/** Lot E — ne plus suivre. */
app.delete("/organizers/:slugOrId/follow", requireAuth, async (req, res) => {
  try {
    const key = String(req.params.slugOrId || "").trim();
    const resolved = await findProfileBySlugOrAliasOrId(prisma, key);
    const profile = resolved?.profile;
    if (!profile) {
      return res.status(404).json({ error: "Profil introuvable." });
    }
    await prisma.organizerFollow.deleteMany({
      where: { userId: req.userId, organizerProfileId: profile.id },
    });
    return res.json({ ok: true, isFollowing: false, organizerProfileId: profile.id });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: "Erreur serveur." });
  }
});

/** Lot E — ajouter un favori (événement PUBLIC uniquement). */
app.post("/events/:eventId/favorite", requireAuth, async (req, res) => {
  try {
    const eventId = String(req.params.eventId || "").trim();
    const event = await prisma.event.findUnique({
      where: { id: eventId },
      select: { id: true, visibility: true },
    });
    if (!event) {
      return res.status(404).json({ error: "Événement introuvable." });
    }
    if (!canFavoriteEvent(event)) {
      return res.status(403).json({
        error: "Seuls les événements publics peuvent être ajoutés aux favoris.",
        code: "EVENT_NOT_FAVORITABLE",
      });
    }
    await prisma.eventFavorite.upsert({
      where: {
        userId_eventId: { userId: req.userId, eventId: event.id },
      },
      create: { userId: req.userId, eventId: event.id },
      update: {},
    });
    return res.json({ ok: true, favorited: true, eventId: event.id });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: "Erreur serveur." });
  }
});

/** Lot E — retirer un favori. */
app.delete("/events/:eventId/favorite", requireAuth, async (req, res) => {
  try {
    const eventId = String(req.params.eventId || "").trim();
    await prisma.eventFavorite.deleteMany({
      where: { userId: req.userId, eventId },
    });
    return res.json({ ok: true, favorited: false, eventId });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: "Erreur serveur." });
  }
});

/**
 * Lot E — favoris du compte (événements encore PUBLIC uniquement).
 * Les favoris d’événements redevenus privés restent en base mais sont exclus.
 */
app.get("/me/favorites", requireAuth, async (req, res) => {
  try {
    const rows = await prisma.eventFavorite.findMany({
      where: {
        userId: req.userId,
        event: { visibility: EVENT_VISIBILITY.PUBLIC },
      },
      orderBy: { createdAt: "desc" },
      take: 100,
      include: {
        event: {
          select: {
            id: true,
            title: true,
            slug: true,
            city: true,
            startsAt: true,
            visibility: true,
            liveState: true,
            isLiveConsumed: true,
            landingEnabled: true,
            landingCoverUrl: true,
            primaryThemeId: true,
            primaryTheme: { select: { id: true, slug: true, label: true } },
            secondaryTheme: { select: { id: true, slug: true, label: true } },
            organizerProfile: {
              select: {
                id: true,
                slug: true,
                displayName: true,
                type: true,
                imageUrl: true,
                isPublic: true,
                publicVisibilityRestrictedAt: true,
              },
            },
          },
        },
      },
    });
    const favorites = [];
    for (const row of rows) {
      const card = mapFavoriteEventCard(
        {
          ...row.event,
          landingCoverUrl: absolutizeStoredAssetUrl(row.event.landingCoverUrl),
        },
        absolutizeStoredAssetUrl,
      );
      if (card) {
        favorites.push({
          eventId: row.eventId,
          createdAt: row.createdAt.toISOString(),
          event: card,
        });
      }
    }
    return res.json({
      favorites,
      eventIds: favorites.map((f) => f.eventId),
    });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: "Erreur serveur." });
  }
});

/**
 * Lot E — organisateurs suivis (profils encore publics uniquement).
 */
app.get("/me/following", requireAuth, async (req, res) => {
  try {
    const rows = await prisma.organizerFollow.findMany({
      where: {
        userId: req.userId,
        organizerProfile: { isPublic: true, publicVisibilityRestrictedAt: null },
      },
      orderBy: { createdAt: "desc" },
      take: 100,
      include: { organizerProfile: true },
    });
    const following = [];
    for (const row of rows) {
      const card = mapFollowingOrganizerCard(
        row.organizerProfile,
        absolutizeStoredAssetUrl,
      );
      if (card) {
        following.push({
          organizerProfileId: row.organizerProfileId,
          createdAt: row.createdAt.toISOString(),
          organizer: card,
        });
      }
    }
    return res.json({
      following,
      profileIds: following.map((f) => f.organizerProfileId),
    });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: "Erreur serveur." });
  }
});

/**
 * V1B Lot 2 — participations du compte connecté.
 * Aucun voterSessionId ni choix de vote n’est exposé.
 */
app.get("/me/participations", requireAuth, async (req, res) => {
  try {
    const rows = await prisma.eventParticipation.findMany({
      where: { userId: req.userId },
      orderBy: { participatedAt: "desc" },
      take: 100,
      include: {
        event: {
          select: {
            id: true,
            title: true,
            slug: true,
            startsAt: true,
            liveState: true,
            isLiveConsumed: true,
            landingEnabled: true,
            landingCoverUrl: true,
            miniSiteTabResults: true,
            organizerProfile: {
              select: {
                slug: true,
                displayName: true,
                isPublic: true,
                publicVisibilityRestrictedAt: true,
              },
            },
          },
        },
      },
    });
    const participations = [];
    for (const row of rows) {
      const card = mapParticipationEventCard(
        {
          ...row.event,
          landingCoverUrl: absolutizeStoredAssetUrl(row.event?.landingCoverUrl),
        },
        absolutizeStoredAssetUrl,
      );
      if (!card) continue;
      participations.push({
        eventId: row.eventId,
        participatedAt: row.participatedAt.toISOString(),
        event: card,
      });
    }
    return res.json({
      participations,
      eventIds: participations.map((p) => p.eventId),
    });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: "Erreur serveur." });
  }
});

/**
 * V1B Lot 2.1 — enregistrement indépendant après un vote accepté.
 * Le POST de vote reste inchangé. Preuve : Vote existant pour pollId + voterSessionId.
 * Aucun choix, aucun voterSessionId n’est persisté ni renvoyé.
 */
app.post(
  "/me/participations",
  requireAuth,
  accountParticipationLimiter,
  async (req, res) => {
    try {
      const originGate = assertSameOriginMutation(req);
      if (!originGate.ok) {
        return res.status(originGate.status).json({ error: originGate.error });
      }
      const body = req.body ?? {};
      const pollId = typeof body.pollId === "string" ? body.pollId.trim() : "";
      const voterSessionId =
        typeof body.voterSessionId === "string"
          ? body.voterSessionId.trim()
          : "";
      if (!pollId || !voterSessionId) {
        return res.status(400).json({ error: "Preuve de vote incomplète." });
      }
      const row = await recordAccountParticipationFromAcceptedVote(
        prisma,
        req.userId,
        pollId,
        voterSessionId,
      );
      if (!row) {
        return res.status(404).json({ error: "Vote accepté introuvable." });
      }
      return res.json({
        ok: true,
        eventId: row.eventId,
        participatedAt: row.participatedAt.toISOString(),
      });
    } catch (_e) {
      console.error("POST /me/participations");
      return res.status(500).json({ error: "Erreur serveur." });
    }
  },
);

/**
 * Lot F — événements auxquels le compte a été invité (souvenirs).
 */
app.get("/me/invitations", requireAuth, async (req, res) => {
  try {
    const rows = await prisma.eventGuestAccess.findMany({
      where: { userId: req.userId },
      orderBy: { grantedAt: "desc" },
      take: 100,
      include: {
        event: {
          select: {
            id: true,
            title: true,
            slug: true,
            landingEnabled: true,
            landingCoverUrl: true,
            landingTitle: true,
            inviteEnabled: true,
            mediaProtectionEnabled: true,
            visibility: true,
            liveState: true,
            startsAt: true,
            city: true,
          },
        },
      },
    });
    const invitations = [];
    for (const row of rows) {
      const ev = row.event;
      if (!ev || !isInviteProtectionEnabled(ev)) continue;
      const title =
        (ev.landingTitle && String(ev.landingTitle).trim()) ||
        ev.title ||
        "Événement";
      invitations.push({
        eventId: ev.id,
        grantedAt: row.grantedAt.toISOString(),
        event: {
          id: ev.id,
          title,
          slug: ev.slug,
          city: ev.city ?? null,
          startsAt: ev.startsAt ? ev.startsAt.toISOString() : null,
          landingEnabled: Boolean(ev.landingEnabled),
          landingPath: ev.landingEnabled ? `/e/${ev.slug}` : null,
          invitePath: `/invite/${ev.slug}`,
          joinPath: `/join/${ev.slug}`,
          coverUrl: resolveDeliverableMediaUrl(
            ev.landingCoverUrl,
            isProtectedUrlMarker(ev.landingCoverUrl)
              ? String(ev.landingCoverUrl).replace(/^protected:\/\//, "")
              : null,
            ev,
            absolutizeStoredAssetUrl,
          ),
          liveState: String(ev.liveState || "").toLowerCase(),
          ...visibilityApiFields(ev.visibility),
        },
      });
    }
    return res.json({
      invitations,
      eventIds: invitations.map((i) => i.eventId),
    });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: "Erreur serveur." });
  }
});

/** Lot F — meta publique page d’accès invitation (sans souvenirs). */
app.get("/invite/:slug", optionalAuth, async (req, res) => {
  try {
    const slug = String(req.params.slug || "").trim();
    if (!slug) return res.status(400).json({ error: "Slug invalide." });
    const event = await prisma.event.findUnique({
      where: { slug },
      select: {
        id: true,
        slug: true,
        title: true,
        landingTitle: true,
        landingEnabled: true,
        inviteEnabled: true,
        userId: true,
        visibility: true,
      },
    });
    if (!event) {
      return res.status(404).json({ error: "Événement introuvable." });
    }
    let hasAccess = false;
    let isOwner = false;
    if (req.userId) {
      isOwner = Boolean(event.userId && event.userId === req.userId);
      if (!isOwner && isInviteProtectionEnabled(event)) {
        const grant = await prisma.eventGuestAccess.findUnique({
          where: {
            userId_eventId: { userId: req.userId, eventId: event.id },
          },
          select: { id: true },
        });
        hasAccess = Boolean(grant);
      } else if (isOwner) {
        hasAccess = true;
      }
    }
    return res.json({
      event: mapInviteAccessMeta(event, { hasAccess, isOwner }),
    });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: "Erreur serveur." });
  }
});

/** Lot F — saisir le code (une fois) → grant durable. */
app.post(
  "/invite/:slug/redeem",
  requireAuth,
  inviteRedeemLimiter,
  async (req, res) => {
    try {
      const slug = String(req.params.slug || "").trim();
      const event = await prisma.event.findUnique({
        where: { slug },
        select: {
          id: true,
          slug: true,
          title: true,
          landingTitle: true,
          landingEnabled: true,
          inviteEnabled: true,
          inviteCodeHash: true,
          userId: true,
          visibility: true,
        },
      });
      if (!event || !isInviteProtectionEnabled(event)) {
        return res.status(404).json({
          error: "Invitation indisponible.",
          code: "INVITE_UNAVAILABLE",
        });
      }
      if (event.userId && event.userId === req.userId) {
        return res.json({
          ok: true,
          alreadyHadAccess: true,
          event: mapInviteAccessMeta(event, {
            hasAccess: true,
            isOwner: true,
          }),
        });
      }
      const existing = await prisma.eventGuestAccess.findUnique({
        where: {
          userId_eventId: { userId: req.userId, eventId: event.id },
        },
        select: { id: true },
      });
      if (existing) {
        return res.json({
          ok: true,
          alreadyHadAccess: true,
          event: mapInviteAccessMeta(event, {
            hasAccess: true,
            isOwner: false,
          }),
        });
      }
      const codeOk = await verifyInviteCode(req.body?.code, event.inviteCodeHash);
      if (!codeOk) {
        return res.status(403).json({
          error: "Code d’accès incorrect.",
          code: "INVITE_CODE_INVALID",
        });
      }
      await prisma.eventGuestAccess.create({
        data: { userId: req.userId, eventId: event.id },
      });
      return res.json({
        ok: true,
        alreadyHadAccess: false,
        event: mapInviteAccessMeta(event, {
          hasAccess: true,
          isOwner: false,
        }),
      });
    } catch (e) {
      if (e && e.code === "P2002") {
        return res.json({ ok: true, alreadyHadAccess: true });
      }
      console.error(e);
      return res.status(500).json({ error: "Erreur serveur." });
    }
  },
);

/** Lot F — état invitations (orga). */
app.get("/events/:eventId/invite", requireAuth, async (req, res) => {
  try {
    const { eventId } = req.params;
    const owned = await assertEventOwnedBy(eventId, req.userId);
    if (!owned.ok) {
      return res.status(owned.status).json({ error: "Événement introuvable." });
    }
    const event = await prisma.event.findUnique({
      where: { id: eventId },
      select: {
        id: true,
        slug: true,
        inviteEnabled: true,
        inviteCodeHash: true,
        inviteCodeUpdatedAt: true,
        mediaProtectionEnabled: true,
      },
    });
    if (!event) {
      return res.status(404).json({ error: "Événement introuvable." });
    }
    const guestCount = await prisma.eventGuestAccess.count({
      where: { eventId },
    });
    return res.json(mapOwnerInviteJson(event, { guestCount }));
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: "Erreur serveur." });
  }
});

/**
 * Lot F — activer protection + générer code.
 * Body: { confirm: true, code?: string }
 * Migre les médias avant d’activer mediaProtectionEnabled.
 */
app.post("/events/:eventId/invite/enable", requireAuth, async (req, res) => {
  try {
    const { eventId } = req.params;
    const owned = await assertEventOwnedBy(eventId, req.userId);
    if (!owned.ok) {
      return res.status(owned.status).json({ error: "Événement introuvable." });
    }
    if (req.body?.confirm !== true) {
      return res.status(400).json({
        error:
          "Confirmation requise (confirm: true) — lisez l’avertissement avant d’activer.",
        code: "CONFIRM_REQUIRED",
      });
    }
    const event = await prisma.event.findUnique({ where: { id: eventId } });
    if (!event) {
      return res.status(404).json({ error: "Événement introuvable." });
    }

    const migration = await migrateEventLandingMediaToProtected({
      prisma,
      eventId,
    });
    if (!migration.ok) {
      return res.status(409).json({
        error: migration.error,
        code: "MEDIA_MIGRATION_FAILED",
        failed: migration.failed || [],
      });
    }

    let plain =
      typeof req.body?.code === "string" && req.body.code.trim()
        ? normalizeInviteCodeInput(req.body.code)
        : generateInviteCode();
    if (!plain) {
      return res.status(400).json({ error: "Code d’invitation invalide." });
    }
    const inviteCodeHash = await hashInviteCode(plain);
    const updated = await prisma.event.update({
      where: { id: eventId },
      data: {
        inviteEnabled: true,
        mediaProtectionEnabled: true,
        inviteCodeHash,
        inviteCodeUpdatedAt: new Date(),
      },
      select: {
        id: true,
        slug: true,
        inviteEnabled: true,
        inviteCodeHash: true,
        inviteCodeUpdatedAt: true,
        mediaProtectionEnabled: true,
      },
    });
    const guestCount = await prisma.eventGuestAccess.count({
      where: { eventId },
    });
    return res.json({
      ...mapOwnerInviteJson(updated, {
        plaintextCode: plain,
        guestCount,
      }),
      migratedMedia: migration.migrated,
    });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: "Erreur serveur." });
  }
});

/** Lot F — renouveler le code (ne révoque pas les grants). */
app.post("/events/:eventId/invite/rotate", requireAuth, async (req, res) => {
  try {
    const { eventId } = req.params;
    const owned = await assertEventOwnedBy(eventId, req.userId);
    if (!owned.ok) {
      return res.status(owned.status).json({ error: "Événement introuvable." });
    }
    const event = await prisma.event.findUnique({
      where: { id: eventId },
      select: { id: true, slug: true, inviteEnabled: true },
    });
    if (!event || !event.inviteEnabled) {
      return res.status(400).json({
        error: "Activez d’abord les invitations pour cet événement.",
        code: "INVITE_NOT_ENABLED",
      });
    }
    let plain =
      typeof req.body?.code === "string" && req.body.code.trim()
        ? normalizeInviteCodeInput(req.body.code)
        : generateInviteCode();
    if (!plain) {
      return res.status(400).json({ error: "Code d’invitation invalide." });
    }
    const inviteCodeHash = await hashInviteCode(plain);
    const updated = await prisma.event.update({
      where: { id: eventId },
      data: {
        inviteCodeHash,
        inviteCodeUpdatedAt: new Date(),
      },
      select: {
        id: true,
        slug: true,
        inviteEnabled: true,
        inviteCodeHash: true,
        inviteCodeUpdatedAt: true,
        mediaProtectionEnabled: true,
      },
    });
    const guestCount = await prisma.eventGuestAccess.count({
      where: { eventId },
    });
    return res.json(
      mapOwnerInviteJson(updated, { plaintextCode: plain, guestCount }),
    );
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: "Erreur serveur." });
  }
});

app.post("/events/:eventId/duplicate", requireAuth, async (req, res) => {
  const { eventId } = req.params;
  try {
    const owned = await assertEventOwnedBy(eventId, req.userId);
    if (!owned.ok) {
      return res.status(owned.status).json({ error: "Événement introuvable." });
    }
    const source = await prisma.event.findUnique({
      where: { id: eventId },
      include: {
        polls: {
          orderBy: { order: "asc" },
          include: {
            options: { orderBy: { order: "asc" } },
            advancedQuizQuestion: { select: { id: true } },
          },
        },
      },
    });
    if (!source) {
      return res.status(404).json({ error: "Événement introuvable." });
    }
    const independentSourcePolls = (source.polls || []).filter(
      (poll) => !poll.advancedQuizQuestion,
    );
    const slug = await slugEvenementUnique();
    const duplicated = await prisma.$transaction(async (tx) => {
      const event = await tx.event.create({
        data: {
          userId: req.userId,
          title: `${source.title} (copie)`,
          description: source.description ?? null,
          logoUrl: source.logoUrl ?? null,
          backgroundUrl: source.backgroundUrl ?? null,
          primaryColor: source.primaryColor ?? null,
          themeMode: source.themeMode ?? null,
          backgroundOverlayStrength: source.backgroundOverlayStrength ?? null,
          roomBackgroundColor: source.roomBackgroundColor ?? null,
          infoSectionTitle: source.infoSectionTitle ?? null,
          infoSectionText: source.infoSectionText ?? null,
          infoPrimaryCtaLabel: source.infoPrimaryCtaLabel ?? null,
          infoPrimaryCtaUrl: source.infoPrimaryCtaUrl ?? null,
          infoSecondaryCtaLabel: source.infoSecondaryCtaLabel ?? null,
          infoSecondaryCtaUrl: source.infoSecondaryCtaUrl ?? null,
          infoShowOnFinished:
            typeof source.infoShowOnFinished === "boolean"
              ? source.infoShowOnFinished
              : true,
          landingEnabled: true,
          miniSiteShowKeyStats: source.miniSiteShowKeyStats !== false,
          /** Onglets facultatifs : off jusqu’aux Lots 2–5. */
          miniSiteTabResults: false,
          miniSiteTabJournal: false,
          miniSiteTabGallery: false,
          miniSiteTabAbout: false,
          landingCoverUrl: source.landingCoverUrl ?? null,
          landingTitle: source.landingTitle ?? null,
          landingDescription: source.landingDescription ?? null,
          landingEventDate: source.landingEventDate ?? null,
          landingVenue: source.landingVenue ?? null,
          landingHours: source.landingHours ?? null,
          landingIntroTitle: source.landingIntroTitle ?? null,
          landingIntroBody: source.landingIntroBody ?? null,
          /** Photos showcase non recopiées → pas d’IDs orphelins. */
          landingIntroPhotoIds: undefined,
          landingThanksTitle: source.landingThanksTitle ?? null,
          landingThanksBody: source.landingThanksBody ?? null,
          landingThanksPhotoIds: undefined,
          landingKeepPhotosAfter: source.landingKeepPhotosAfter !== false,
          landingKeepResultsAfter: source.landingKeepResultsAfter !== false,
          landingKeepMessagesAfter: source.landingKeepMessagesAfter !== false,
          aboutOrganizerName: source.aboutOrganizerName ?? null,
          aboutBio: source.aboutBio ?? null,
          aboutWebsite: source.aboutWebsite ?? null,
          aboutEmail: source.aboutEmail ?? null,
          aboutPhone: source.aboutPhone ?? null,
          aboutSocialLinks: source.aboutSocialLinks ?? undefined,
          slug,
          status: "PUBLISHED",
          /** Copie = nouvel événement → privé par défaut (pas de reprise PUBLIC). */
          visibility: EVENT_VISIBILITY.PRIVATE,
          liveState: "WAITING",
          voteState: "CLOSED",
          displayState: "WAITING",
          isLiveConsumed: false,
          consumedAt: null,
          isLocked: false,
          autoReveal: Boolean(source.autoReveal),
          autoRevealDelaySec: source.autoRevealDelaySec ?? 5,
          autoRevealShowResultsAt: null,
          questionTimerTotalSec: source.questionTimerTotalSec ?? null,
          questionTimerAccumulatedSec: 0,
          questionTimerStartedAt: null,
          questionTimerIsPaused: true,
        },
      });

      const sourceProgram = await tx.eventLandingProgramItem.findMany({
        where: { eventId: source.id },
        orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
      });
      for (const step of sourceProgram) {
        await tx.eventLandingProgramItem.create({
          data: {
            eventId: event.id,
            timeLabel: step.timeLabel,
            title: step.title,
            sortOrder: step.sortOrder,
          },
        });
      }

      const sourcePartners = await tx.eventAboutPartner.findMany({
        where: { eventId: source.id },
        orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
        take: MAX_ABOUT_PARTNERS,
      });
      for (const partner of sourcePartners) {
        await tx.eventAboutPartner.create({
          data: {
            eventId: event.id,
            name: partner.name,
            logoUrl: partner.logoUrl ?? null,
            cloudinaryPublicId: partner.cloudinaryPublicId ?? null,
            linkUrl: partner.linkUrl ?? null,
            sortOrder: partner.sortOrder,
          },
        });
      }

      let firstPollId = null;
      for (let i = 0; i < independentSourcePolls.length; i++) {
        const sp = independentSourcePolls[i];
        const formCopy = Boolean(sp.leadEnabled)
          ? sp.formDefinition
            ? {
                formDefinition: sp.formDefinition,
                formTemplateKey: sp.formTemplateKey ?? null,
                formSchemaVersion: sp.formSchemaVersion ?? 1,
              }
            : formCreateDataForPollType(
                String(sp.type || "").toUpperCase() === "CONTEST_ENTRY"
                  ? "CONTEST_ENTRY"
                  : "LEAD",
              )
          : {};
        const created = await tx.poll.create({
          data: {
            eventId: event.id,
            title: sp.title,
            question: sp.question,
            description:
              typeof sp.description === "string" && sp.description.length > 0
                ? sp.description
                : null,
            contestPrize: sp.contestPrize ?? null,
            contestWinnerCount: normalizeContestWinnerCount(sp.contestWinnerCount),
            type: sp.type,
            ratingScale: sp.ratingScale ?? null,
            ratingMinLabel: sp.ratingMinLabel ?? null,
            ratingMaxLabel: sp.ratingMaxLabel ?? null,
            rankingShuffle: sp.rankingShuffle !== false,
            openTextPublic: Boolean(sp.openTextPublic),
            leadEnabled: Boolean(sp.leadEnabled),
            ...formCopy,
            status: i === 0 ? "ACTIVE" : "DRAFT",
            order: i,
            options: {
              create: sp.options.map((o) => ({
                label: o.label,
                order: o.order,
                isCorrect:
                  String(sp.type || "").toUpperCase() === "QUIZ"
                    ? Boolean(o.isCorrect)
                    : false,
              })),
            },
          },
          include: { options: { orderBy: { order: "asc" } } },
        });
        if (sp.leadEnabled) {
          const sourceTrigger = sp.options.find((o) => o.id === sp.leadTriggerOptionId);
          const triggerOrder = sourceTrigger?.order ?? 0;
          const mappedTrigger =
            created.options.find((o) => o.order === triggerOrder) ?? created.options[0] ?? null;
          await tx.poll.update({
            where: { id: created.id },
            data: { leadTriggerOptionId: mappedTrigger?.id ?? null },
          });
        }
        if (!firstPollId) firstPollId = created.id;
      }

      await copyAdvancedQuizzesForDuplicate(tx, source.id, event.id);
      await copyContestsForDuplicate(tx, source.id, event.id);

      await tx.event.update({
        where: { id: event.id },
        data: { activePollId: firstPollId },
      });
      return event;
    });

    return res.status(201).json({
      ok: true,
      event: {
        id: duplicated.id,
        title: duplicated.title,
        slug: duplicated.slug,
      },
    });
  } catch (e) {
    console.error("events/:eventId/duplicate", e);
    return res.status(500).json({ error: "Erreur serveur." });
  }
});

app.delete("/events/:eventId", requireAuth, async (req, res) => {
  const { eventId } = req.params;
  try {
    const owned = await assertEventOwnedBy(eventId, req.userId);
    if (!owned.ok) {
      return res.status(owned.status).json({ error: "Événement introuvable." });
    }
    const evt = await prisma.event.findUnique({
      where: { id: eventId },
      select: { id: true, liveState: true, title: true },
    });
    if (!evt) {
      return res.status(404).json({ error: "Événement introuvable." });
    }
    if (String(evt.liveState || "").toUpperCase() === "VOTING") {
      return res.status(409).json({
        error:
          "Impossible de supprimer un événement pendant le vote en cours. Terminez d’abord l’événement.",
      });
    }
    await prisma.event.delete({ where: { id: eventId } });
    return res.json({ ok: true, id: eventId });
  } catch (e) {
    console.error("delete /events/:eventId", e);
    return res.status(500).json({ error: "Erreur serveur." });
  }
});

app.get("/internal/stats", requireAuth, requireAdmin, async (_req, res) => {
  try {
    const [users, events, polls, votes, leads] = await Promise.all([
      prisma.user.count(),
      prisma.event.count(),
      prisma.poll.count(),
      prisma.vote.count(),
      prisma.leadCapture.count(),
    ]);
    return res.json({ users, events, polls, votes, leads });
  } catch (e) {
    console.error("internal/stats", e);
    return res.status(500).json({ error: "Erreur serveur." });
  }
});

app.get("/internal/users", requireAuth, requireAdmin, async (req, res) => {
  try {
    const classification = req.query?.classification;
    if (classification && classification !== "ALL") {
      const filter = parseClassificationFilter(classification);
      if (!filter.ok) {
        return res.status(filter.status).json({ error: filter.error, code: filter.code });
      }
    }
    const payload = await listAdminUsers(prisma, req.query || {});
    return res.json(payload);
  } catch (e) {
    console.error("internal/users", e);
    return res.status(500).json({ error: "Erreur serveur." });
  }
});

/**
 * V1C.3.02 — classification groupée. Uniquement les identifiants fournis.
 */
app.post("/internal/users/classification", requireAuth, requireAdmin, async (req, res) => {
  const gate = parseSensitiveIntervention(req.body);
  if (!gate.ok) {
    await recordAdminFailure(req, {
      action: "USER_CLASSIFICATION",
      targetType: "USER",
      reason: gate.code,
    });
    return res.status(gate.status).json({ error: gate.error, code: gate.code });
  }
  const parsed = parseDataClassification(req.body?.classification);
  if (!parsed.ok) {
    return res.status(parsed.status).json({ error: parsed.error, code: parsed.code });
  }
  const ids = parseClassificationIds(req.body?.ids);
  try {
    const result = await applyDataClassification(prisma, {
      kind: "user",
      ids,
      classification: parsed.classification,
      actorUserId: req.userId,
      reason: gate.reason,
    });
    return res.json(result);
  } catch (e) {
    if (e?.status) return res.status(e.status).json({ error: e.message, code: e.code });
    console.error("internal/users/classification", e);
    return res.status(500).json({ error: "Erreur serveur." });
  }
});

/**
 * V1C.3.02 — classification individuelle. Ne modifie pas les événements du compte.
 */
app.patch("/internal/users/:userId/classification", requireAuth, requireAdmin, async (req, res) => {
  const { userId } = req.params;
  const gate = parseSensitiveIntervention(req.body);
  if (!gate.ok) {
    await recordAdminFailure(req, {
      action: "USER_CLASSIFICATION",
      targetType: "USER",
      targetId: userId,
      reason: gate.code,
    });
    return res.status(gate.status).json({ error: gate.error, code: gate.code });
  }
  const parsed = parseDataClassification(req.body?.classification);
  if (!parsed.ok) {
    return res.status(parsed.status).json({ error: parsed.error, code: parsed.code });
  }
  try {
    const result = await applyDataClassification(prisma, {
      kind: "user",
      ids: [userId],
      classification: parsed.classification,
      actorUserId: req.userId,
      reason: gate.reason,
    });
    return res.json(result);
  } catch (e) {
    if (e?.status) return res.status(e.status).json({ error: e.message, code: e.code });
    console.error("internal/users/:userId/classification", e);
    return res.status(500).json({ error: "Erreur serveur." });
  }
});

app.get("/internal/users/:userId", requireAuth, requireAdmin, async (req, res) => {
  try {
    const user = await getAdminUser(prisma, req.params.userId);
    if (!user) return res.status(404).json({ error: "Utilisateur introuvable." });
    return res.json({ user });
  } catch (e) {
    console.error("internal/users/:userId", e);
    return res.status(500).json({ error: "Erreur serveur." });
  }
});

app.get("/internal/users/:userId/organizers", requireAuth, requireAdmin, async (req, res) => {
  try {
    const organizers = await listUserOrganizers(prisma, req.params.userId);
    return res.json({ organizers });
  } catch (e) {
    console.error("internal/users/:userId/organizers", e);
    return res.status(500).json({ error: "Erreur serveur." });
  }
});

app.get("/internal/users/:userId/events", requireAuth, requireAdmin, async (req, res) => {
  try {
    const events = await listUserEvents(prisma, req.params.userId);
    return res.json({ events });
  } catch (e) {
    console.error("internal/users/:userId/events", e);
    return res.status(500).json({ error: "Erreur serveur." });
  }
});

app.get("/internal/users/:userId/purchases", requireAuth, requireAdmin, async (req, res) => {
  try {
    const purchases = await listUserPurchases(prisma, req.params.userId);
    return res.json(purchases);
  } catch (e) {
    console.error("internal/users/:userId/purchases", e);
    return res.status(500).json({ error: "Erreur serveur." });
  }
});

app.get("/internal/users/:userId/journal", requireAuth, requireAdmin, async (req, res) => {
  try {
    const entries = await listTargetJournal(prisma, "USER", req.params.userId);
    return res.json({ entries });
  } catch (e) {
    console.error("internal/users/:userId/journal", e);
    return res.status(500).json({ error: "Erreur serveur." });
  }
});

app.get("/internal/users/:userId/deletion-preview", requireAuth, requireAdmin, async (req, res) => {
  try {
    const preview = await previewAccountDeletion(prisma, req.params.userId);
    if (!preview) return res.status(404).json({ error: "Utilisateur introuvable." });
    return res.json(preview);
  } catch (e) {
    console.error("internal/users/:userId/deletion-preview", e);
    return res.status(500).json({ error: "Erreur serveur." });
  }
});

app.post("/internal/users/:userId/delete-account", requireAuth, requireAdmin, async (req, res) => {
  const { userId } = req.params;
  const gate = parseCriticalIntervention(req.body);
  if (!gate.ok) {
    await recordAdminFailure(req, {
      action: "USER_ACCOUNT_DELETE",
      targetType: "USER",
      targetId: userId,
      reason: gate.code,
    });
    return res.status(gate.status).json({ error: gate.error, code: gate.code });
  }
  const reauth = await confirmCriticalReauth(req, gate);
  if (!reauth.ok) {
    await recordAdminFailure(req, {
      action: "USER_ACCOUNT_DELETE",
      targetType: "USER",
      targetId: userId,
      reason: reauth.code,
    });
    return res.status(reauth.status).json({ error: reauth.error, code: reauth.code });
  }
  try {
    const result = await executeAccountDeletion(prisma, {
      userId,
      actorUserId: req.userId,
      reason: gate.reason,
      confirmPhrase: typeof req.body?.confirmPhrase === "string" ? req.body.confirmPhrase : "",
      identityVerified: req.body?.identityVerified === true,
      destroyUserPhoto: destroyStoredUserPhoto,
      unlinkLocalUpload: (url) => {
        const rel = String(url || "").replace(/^\/uploads\//, "");
        if (!rel || rel.includes("..")) return;
        const full = path.join(UPLOAD_ROOT, rel);
        try {
          if (fs.existsSync(full)) fs.unlinkSync(full);
        } catch (_) {
          /* ignore */
        }
      },
    });
    return res.json(result);
  } catch (e) {
    if (e?.status) {
      await recordAdminFailure(req, {
        action: "USER_ACCOUNT_DELETE",
        targetType: "USER",
        targetId: userId,
        reason: e.code || e.message,
      });
      return res.status(e.status).json({ error: e.message, code: e.code, blockers: e.blockers });
    }
    console.error("internal/users/:userId/delete-account", e);
    return res.status(500).json({ error: "Erreur serveur." });
  }
});

app.get("/internal/personal-data/pending-cloudinary-deletions", requireAuth, requireAdmin, async (req, res) => {
  try {
    const data = await listPendingCloudinaryDeletions(prisma, req.query);
    return res.json(data);
  } catch (e) {
    console.error("internal/personal-data/pending-cloudinary-deletions", e);
    return res.status(500).json({ error: "Erreur serveur." });
  }
});

app.post(
  "/internal/personal-data/pending-cloudinary-deletions/:id/retry",
  requireAuth,
  requireAdmin,
  async (req, res) => {
    const gate = parseSensitiveIntervention(req.body);
    if (!gate.ok) {
      await recordAdminFailure(req, {
        action: "CLOUDINARY_MEDIA_DELETE_RETRY",
        targetType: "PENDING_CLOUDINARY_DELETION",
        targetId: req.params.id,
        reason: gate.code,
      });
      return res.status(gate.status).json({ error: gate.error, code: gate.code });
    }
    try {
      const result = await retryPendingCloudinaryDeletion(prisma, {
        id: req.params.id,
        actorUserId: req.userId,
        reason: gate.reason,
      });
      if (!result.ok) {
        return res.status(502).json({
          error: result.error || "La suppression Cloudinary a encore échoué.",
          code: "CLOUDINARY_DESTROY_FAILED",
          deletion: result.deletion,
        });
      }
      return res.json(result);
    } catch (e) {
      if (e?.status) {
        await recordAdminFailure(req, {
          action: "CLOUDINARY_MEDIA_DELETE_RETRY",
          targetType: "PENDING_CLOUDINARY_DELETION",
          targetId: req.params.id,
          reason: e.code || e.message,
        });
        return res.status(e.status).json({ error: e.message, code: e.code });
      }
      console.error("internal/personal-data/pending-cloudinary-deletions/:id/retry", e);
      return res.status(500).json({ error: "Erreur serveur." });
    }
  },
);

app.get("/internal/personal-data/requests", requireAuth, requireAdmin, async (req, res) => {
  try {
    const data = await listPersonalDataRequests(prisma, req.query);
    return res.json(data);
  } catch (e) {
    console.error("internal/personal-data/requests", e);
    return res.status(500).json({ error: "Erreur serveur." });
  }
});

app.post("/internal/personal-data/requests", requireAuth, requireAdmin, async (req, res) => {
  const gate = parseSensitiveIntervention(req.body);
  if (!gate.ok) {
    await recordAdminFailure(req, {
      action: "PERSONAL_DATA_REQUEST_CREATE",
      targetType: "PERSONAL_DATA_REQUEST",
      reason: gate.code,
    });
    return res.status(gate.status).json({ error: gate.error, code: gate.code });
  }
  try {
    const request = await createManualPersonalDataRequest(prisma, {
      actorUserId: req.userId,
      requestKind: req.body?.requestKind,
      requesterEmail: req.body?.requesterEmail,
      requesterName: req.body?.requesterName,
      userId: req.body?.userId,
      receivedAt: req.body?.receivedAt,
      note: req.body?.note,
      reason: gate.reason,
    });
    await recordAdminJournal(prisma, {
      actorUserId: req.userId,
      action: "PERSONAL_DATA_REQUEST_CREATE",
      targetType: "PERSONAL_DATA_REQUEST",
      targetId: request.id,
      newValue: request.requestKind,
      reason: gate.reason,
      result: "SUCCESS",
    });
    return res.json({ request });
  } catch (e) {
    if (e?.status) return res.status(e.status).json({ error: e.message, code: e.code });
    console.error("POST internal/personal-data/requests", e);
    return res.status(500).json({ error: "Erreur serveur." });
  }
});

app.get("/internal/personal-data/requests/:id", requireAuth, requireAdmin, async (req, res) => {
  try {
    const request = await getPersonalDataRequest(prisma, req.params.id);
    if (!request) return res.status(404).json({ error: "Demande introuvable." });
    return res.json({ request });
  } catch (e) {
    console.error("internal/personal-data/requests/:id", e);
    return res.status(500).json({ error: "Erreur serveur." });
  }
});

app.patch("/internal/personal-data/requests/:id", requireAuth, requireAdmin, async (req, res) => {
  const gate = parseSensitiveIntervention(req.body);
  if (!gate.ok) {
    await recordAdminFailure(req, {
      action: "PERSONAL_DATA_REQUEST_UPDATE",
      targetType: "PERSONAL_DATA_REQUEST",
      targetId: req.params.id,
      reason: gate.code,
    });
    return res.status(gate.status).json({ error: gate.error, code: gate.code });
  }
  try {
    const request = await updatePersonalDataRequest(prisma, {
      id: req.params.id,
      actorUserId: req.userId,
      reason: gate.reason,
      status: req.body?.status,
      internalNote: req.body?.internalNote,
      refusalReason: req.body?.refusalReason,
      extendDueAt: req.body?.extendDueAt,
      extensionReason: req.body?.extensionReason,
      identityVerified: req.body?.identityVerified === true,
    });
    await recordAdminJournal(prisma, {
      actorUserId: req.userId,
      action: "PERSONAL_DATA_REQUEST_UPDATE",
      targetType: "PERSONAL_DATA_REQUEST",
      targetId: request.id,
      newValue: request.status,
      reason: gate.reason,
      result: "SUCCESS",
    });
    return res.json({ request });
  } catch (e) {
    if (e?.status) return res.status(e.status).json({ error: e.message, code: e.code });
    console.error("PATCH internal/personal-data/requests/:id", e);
    return res.status(500).json({ error: "Erreur serveur." });
  }
});

app.post("/internal/users/:userId/email-verification", requireAuth, requireAdmin, async (req, res) => {
  const { userId } = req.params;
  const gate = parseSensitiveIntervention(req.body);
  if (!gate.ok) {
    await recordAdminFailure(req, {
      action: "USER_EMAIL_VERIFICATION_RESEND",
      targetType: "USER",
      targetId: userId,
      reason: gate.code,
    });
    return res.status(gate.status).json({ error: gate.error, code: gate.code });
  }
  try {
    const result = await requestEmailVerification(userId);
    if (!result.ok) {
      return res.status(result.status || 400).json({ error: result.error, code: result.code });
    }
    await recordAdminJournal(prisma, {
      actorUserId: req.userId,
      action: "USER_EMAIL_VERIFICATION_RESEND",
      targetType: "USER",
      targetId: userId,
      reason: gate.reason,
      result: "SUCCESS",
    });
    return res.json({ ok: true, message: result.message || "E-mail de vérification envoyé." });
  } catch (e) {
    console.error("internal/users/:userId/email-verification", e);
    return res.status(500).json({ error: "Erreur serveur." });
  }
});

app.post("/internal/users/:userId/password-reset", requireAuth, requireAdmin, async (req, res) => {
  const { userId } = req.params;
  const gate = parseSensitiveIntervention(req.body);
  if (!gate.ok) {
    await recordAdminFailure(req, {
      action: "USER_PASSWORD_RESET_REQUEST",
      targetType: "USER",
      targetId: userId,
      reason: gate.code,
    });
    return res.status(gate.status).json({ error: gate.error, code: gate.code });
  }
  try {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { email: true },
    });
    if (!user) return res.status(404).json({ error: "Utilisateur introuvable." });
    await requestPasswordReset(user.email);
    await recordAdminJournal(prisma, {
      actorUserId: req.userId,
      action: "USER_PASSWORD_RESET_REQUEST",
      targetType: "USER",
      targetId: userId,
      reason: gate.reason,
      result: "SUCCESS",
    });
    return res.json({
      ok: true,
      message: "Si ce compte peut recevoir un e-mail, la procédure de réinitialisation a été déclenchée.",
    });
  } catch (e) {
    console.error("internal/users/:userId/password-reset", e);
    return res.status(500).json({ error: "Erreur serveur." });
  }
});

app.post("/internal/users/:userId/contributions", requireAuth, requireAdmin, async (req, res) => {
  const { userId } = req.params;
  const suspend = req.body?.suspend === true;
  const gate = parseSensitiveIntervention(req.body);
  if (!gate.ok) {
    await recordAdminFailure(req, {
      action: suspend ? "USER_CONTRIBUTIONS_SUSPEND" : "USER_CONTRIBUTIONS_RESTORE",
      targetType: "USER",
      targetId: userId,
      reason: gate.code,
    });
    return res.status(gate.status).json({ error: gate.error, code: gate.code });
  }
  try {
    const result = await platformSetContributionsSuspended(prisma, {
      userId,
      actorUserId: req.userId,
      suspend,
      reason: gate.reason,
      notify: true,
    });
    if (!result.ok) {
      return res.status(result.status || 400).json({ error: result.error, code: result.code });
    }
    await recordAdminJournal(prisma, {
      actorUserId: req.userId,
      action: suspend ? "USER_CONTRIBUTIONS_SUSPEND" : "USER_CONTRIBUTIONS_RESTORE",
      targetType: "USER",
      targetId: userId,
      reason: gate.reason,
      result: "SUCCESS",
    });
    return res.json({
      ok: true,
      contributionsSuspendedAt: result.contributionsSuspendedAt ?? null,
    });
  } catch (e) {
    console.error("internal/users/:userId/contributions", e);
    return res.status(500).json({ error: "Erreur serveur." });
  }
});

async function handleAccountSuspension(req, res, suspend) {
  const { userId } = req.params;
  const gate = parseCriticalIntervention(req.body);
  if (!gate.ok) {
    await recordAdminFailure(req, {
      action: suspend ? "USER_ACCOUNT_SUSPEND" : "USER_ACCOUNT_REACTIVATE",
      targetType: "USER",
      targetId: userId,
      reason: gate.code,
    });
    return res.status(gate.status).json({ error: gate.error, code: gate.code });
  }
  const reauth = await confirmCriticalReauth(req, gate);
  if (!reauth.ok) {
    await recordAdminFailure(req, {
      action: suspend ? "USER_ACCOUNT_SUSPEND" : "USER_ACCOUNT_REACTIVATE",
      targetType: "USER",
      targetId: userId,
      reason: reauth.code,
    });
    return res.status(reauth.status).json({ error: reauth.error, code: reauth.code });
  }
  try {
    const result = await setAccountSuspended(prisma, {
      userId,
      actorUserId: req.userId,
      suspend,
      reason: gate.reason,
    });
    return res.json(result);
  } catch (e) {
    if (e?.status) {
      return res.status(e.status).json({
        error: e.message,
        code: e.code,
        activeEvents: e.activeEvents,
      });
    }
    console.error("internal/users account suspension", e);
    return res.status(500).json({ error: "Erreur serveur." });
  }
}

app.post("/internal/users/:userId/suspend", requireAuth, requireAdmin, (req, res) =>
  handleAccountSuspension(req, res, true),
);
app.post("/internal/users/:userId/reactivate", requireAuth, requireAdmin, (req, res) =>
  handleAccountSuspension(req, res, false),
);

/**
 * EE.0.5 — rectification exceptionnelle du pseudo public (ADMIN / RGPD manuel).
 * Bypass délai 30 j ; pas de contournement pour non-ADMIN.
 */
app.patch(
  "/internal/users/:userId/public-identity",
  requireAuth,
  requireAdmin,
  async (req, res) => {
    const { userId } = req.params;
    const gate = parseSensitiveIntervention(req.body);
    if (!gate.ok) {
      await recordAdminFailure(req, {
        action: "USER_PUBLIC_IDENTITY_RECTIFY",
        targetType: "USER",
        targetId: userId,
        reason: gate.code,
      });
      return res.status(gate.status).json({ error: gate.error, code: gate.code });
    }
    try {
      const result = await adminRectifyPublicDisplayName(prisma, {
        actorUserId: req.userId,
        targetUserId: userId,
        publicDisplayName: req.body?.publicDisplayName,
        afterUpdate: async (tx, change) => {
          await recordAdminJournal(tx, {
            actorUserId: req.userId,
            action: "USER_PUBLIC_IDENTITY_RECTIFY",
            targetType: "USER",
            targetId: userId,
            previousValue: change.previous,
            newValue: change.next,
            reason: gate.reason,
            result: "SUCCESS",
          });
        },
      });
      if (!result.ok) {
        await recordAdminFailure(req, {
          action: "USER_PUBLIC_IDENTITY_RECTIFY",
          targetType: "USER",
          targetId: userId,
          reason: result.code || "REFUSED",
        });
        return res.status(result.status || 400).json({
          error: result.error,
          code: result.code,
        });
      }
      return res.json({
        ok: true,
        unchanged: Boolean(result.unchanged),
        identity: result.identity,
      });
    } catch (e) {
      console.error("internal/users/:userId/public-identity", e);
      return res.status(500).json({ error: "Erreur serveur." });
    }
  },
);

app.patch(
  "/internal/users/:userId/role",
  requireAuth,
  requireAdmin,
  async (req, res) => {
    const { userId } = req.params;
    const nextRoleRaw =
      typeof req.body?.role === "string" ? req.body.role.trim().toUpperCase() : "";
    const nextRole = nextRoleRaw === "ADMIN" ? "ADMIN" : nextRoleRaw === "USER" ? "USER" : null;
    if (!nextRole) {
      return res.status(400).json({ error: 'Rôle invalide. Utilisez "USER" ou "ADMIN".' });
    }
    if (req.userId === userId && nextRole !== "ADMIN") {
      await recordAdminFailure(req, {
        action: "USER_ROLE_CHANGE",
        targetType: "USER",
        targetId: userId,
        reason: "SELF_DEMOTION_FORBIDDEN",
      });
      return res.status(400).json({ error: "Vous ne pouvez pas retirer votre propre rôle ADMIN." });
    }
    const gate = parseCriticalIntervention(req.body);
    if (!gate.ok) {
      await recordAdminFailure(req, {
        action: "USER_ROLE_CHANGE",
        targetType: "USER",
        targetId: userId,
        reason: gate.code,
      });
      return res.status(gate.status).json({ error: gate.error, code: gate.code });
    }
    const reauth = await confirmCriticalReauth(req, gate);
    if (!reauth.ok) {
      await recordAdminFailure(req, {
        action: "USER_ROLE_CHANGE",
        targetType: "USER",
        targetId: userId,
        reason: reauth.code,
      });
      return res.status(reauth.status).json({ error: reauth.error, code: reauth.code });
    }
    try {
      const updated = await prisma.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT id FROM "User" WHERE UPPER(role) = 'ADMIN' FOR UPDATE`;
        const current = await tx.user.findUnique({
          where: { id: userId },
          select: { id: true, email: true, role: true, createdAt: true },
        });
        if (!current) {
          const err = new Error("USER_NOT_FOUND");
          err.code = "USER_NOT_FOUND";
          throw err;
        }
        const previousRole = current.role || "USER";
        if (previousRole === "ADMIN" && nextRole !== "ADMIN") {
          const adminCount = await tx.user.count({ where: { role: "ADMIN" } });
          if (adminCount <= 1) {
            const err = new Error("LAST_ADMIN");
            err.code = "LAST_ADMIN";
            throw err;
          }
        }
        if (previousRole === nextRole) return current;
        const saved = await tx.user.update({
          where: { id: userId },
          data: {
            role: nextRole,
            adminTotpSecretEnc: null,
            adminTotpPendingEnc: null,
            adminTotpEnabledAt: null,
            adminTotpLastStep: null,
            adminMfaFailedCount: 0,
            adminMfaLockedUntil: null,
          },
          select: { id: true, email: true, role: true, createdAt: true },
        });
        await tx.adminMfaRecoveryCode.deleteMany({ where: { userId } });
        await tx.authSession.updateMany({
          where: { userId, revokedAt: null },
          data: { adminMfaVerifiedAt: null, adminReauthAt: null },
        });
        await recordAdminJournal(tx, {
          actorUserId: req.userId,
          action: "USER_ROLE_CHANGE",
          targetType: "USER",
          targetId: userId,
          previousValue: previousRole,
          newValue: nextRole,
          reason: gate.reason,
          result: "SUCCESS",
        });
        return saved;
      });
      return res.json({ user: updated });
    } catch (e) {
      if (e && typeof e === "object" && "code" in e && e.code === "LAST_ADMIN") {
        await recordAdminFailure(req, {
          action: "USER_ROLE_CHANGE",
          targetType: "USER",
          targetId: userId,
          reason: "LAST_ADMIN",
        });
        return res.status(409).json({ error: "Le dernier administrateur ne peut pas être rétrogradé.", code: "LAST_ADMIN" });
      }
      if (e && typeof e === "object" && "code" in e && e.code === "USER_NOT_FOUND") {
        return res.status(404).json({ error: "Utilisateur introuvable." });
      }
      if (e && typeof e === "object" && "code" in e && e.code === "P2025") {
        return res.status(404).json({ error: "Utilisateur introuvable." });
      }
      console.error("internal/users/:userId/role", e);
      return res.status(500).json({ error: "Erreur serveur." });
    }
  },
);

app.patch(
  "/internal/users/:userId/event-credits",
  requireAuth,
  requireAdmin,
  async (req, res) => {
    const { userId } = req.params;
    const body = req.body ?? {};
    const rawDelta = Number(body.delta);
    const delta = Number.isFinite(rawDelta) ? Math.trunc(rawDelta) : NaN;
    if (!Number.isFinite(delta) || delta === 0) {
      return res.status(400).json({
        error: "Delta invalide. Fournissez un entier non nul (positif ou négatif).",
      });
    }
    const creditGate = parseCriticalIntervention(body);
    if (!creditGate.ok) {
      await recordAdminFailure(req, {
        action: "USER_EVENT_CREDITS",
        targetType: "USER",
        targetId: userId,
        reason: creditGate.code,
      });
      return res.status(creditGate.status).json({ error: creditGate.error, code: creditGate.code });
    }
    const creditReauth = await confirmCriticalReauth(req, creditGate);
    if (!creditReauth.ok) {
      await recordAdminFailure(req, {
        action: "USER_EVENT_CREDITS",
        targetType: "USER",
        targetId: userId,
        reason: creditReauth.code,
      });
      return res.status(creditReauth.status).json({ error: creditReauth.error, code: creditReauth.code });
    }
    const activeEvents = await prisma.event.count({
      where: { userId, status: "LIVE" },
    });
    if (activeEvents > 0 && !creditGate.acknowledgeActiveEvents) {
      return res.status(409).json({
        error: "Cet organisateur a un événement actif. Confirmez la conséquence.",
        code: "ACTIVE_EVENT_CONFIRM_REQUIRED",
        activeEvents,
      });
    }
    const note = creditGate.reason;
    const capacity =
      body.capacity != null || body.packSize != null
        ? parseTypedCapacity(body.capacity ?? body.packSize)
        : null;

    try {
      const result = await prisma.$transaction(async (tx) => {
        await tx.$executeRaw`SELECT 1 FROM "User" WHERE "id" = ${userId} FOR UPDATE`;
        const current = await tx.user.findUnique({
          where: { id: userId },
          select: {
            id: true,
            email: true,
            role: true,
            eventCredits: true,
            createdAt: true,
          },
        });
        if (!current) {
          const err = new Error("USER_NOT_FOUND");
          err.code = "USER_NOT_FOUND";
          throw err;
        }

        if (delta > 0) {
          // Lot 4.3 — attribution typée obligatoire (cohérence stock).
          if (!capacity) {
            const err = new Error("CAPACITY_REQUIRED");
            err.code = "CAPACITY_REQUIRED";
            throw err;
          }
          await grantTypedActivations(tx, {
            userId,
            capacity,
            quantity: delta,
            source: ACTIVATION_SOURCES.ADMIN,
            note: note || "Attribution administrative",
          });
        } else {
          await revokeCreditsSafely(tx, {
            userId,
            delta,
            note: note || undefined,
          });
        }

        const updated = await tx.user.findUnique({
          where: { id: userId },
          select: {
            id: true,
            email: true,
            role: true,
            eventCredits: true,
            createdAt: true,
          },
        });
        const typedAvailable = await tx.eventActivation.count({
          where: { userId, consumedAt: null },
        });
        return {
          user: updated,
          typedAvailable,
          capacity: delta > 0 ? capacity : null,
          quantity: delta,
        };
      });

      return res.json({
        ok: true,
        user: {
          ...result.user,
          eventCredits: Math.max(0, Number(result.user?.eventCredits || 0)),
        },
        typedAvailable: result.typedAvailable,
        capacity: result.capacity,
        quantity: result.quantity,
      });
    } catch (e) {
      if (e?.code === "USER_NOT_FOUND") {
        return res.status(404).json({ error: "Utilisateur introuvable." });
      }
      if (e?.code === "CAPACITY_REQUIRED") {
        return res.status(400).json({
          error:
            "Capacité requise pour une attribution (capacity ou packSize : 50, 100, 200, 500, 1000).",
          code: "CAPACITY_REQUIRED",
        });
      }
      if (
        e?.message &&
        String(e.message).includes("grantTypedActivations: capacité")
      ) {
        return res.status(400).json({
          error: "Capacité invalide (50, 100, 200, 500 ou 1000).",
          code: "INVALID_CAPACITY",
        });
      }
      console.error("internal/users/:userId/event-credits", e);
      return res.status(500).json({ error: "Erreur serveur." });
    }
  },
);

app.get("/internal/events", requireAuth, requireAdmin, async (req, res) => {
  try {
    const filter = parseClassificationFilter(req.query?.classification);
    if (!filter.ok) {
      return res.status(filter.status).json({ error: filter.error, code: filter.code });
    }
    const events = await prisma.event.findMany({
      where: filter.classification ? { dataClassification: filter.classification } : undefined,
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        title: true,
        status: true,
        liveState: true,
        createdAt: true,
        dataClassification: true,
        user: { select: { email: true } },
        _count: { select: { polls: true, leads: true } },
      },
    });
    return res.json({
      events: events.map((e) => ({
        id: e.id,
        title: e.title,
        status: e.status,
        liveState: e.liveState,
        createdAt: e.createdAt,
        classification: e.dataClassification,
        ownerEmail: e.user?.email ?? "N/A",
        pollCount: e._count?.polls ?? 0,
        leadCount: e._count?.leads ?? 0,
      })),
    });
  } catch (e) {
    console.error("internal/events", e);
    return res.status(500).json({ error: "Erreur serveur." });
  }
});

/**
 * V1C.3.02 — classification groupée des événements. N’altère pas le compte propriétaire.
 */
app.post("/internal/events/classification", requireAuth, requireAdmin, async (req, res) => {
  const gate = parseSensitiveIntervention(req.body);
  if (!gate.ok) {
    await recordAdminFailure(req, {
      action: "EVENT_CLASSIFICATION",
      targetType: "EVENT",
      reason: gate.code,
    });
    return res.status(gate.status).json({ error: gate.error, code: gate.code });
  }
  const parsed = parseDataClassification(req.body?.classification);
  if (!parsed.ok) {
    return res.status(parsed.status).json({ error: parsed.error, code: parsed.code });
  }
  const ids = parseClassificationIds(req.body?.ids);
  try {
    const result = await applyDataClassification(prisma, {
      kind: "event",
      ids,
      classification: parsed.classification,
      actorUserId: req.userId,
      reason: gate.reason,
    });
    return res.json(result);
  } catch (e) {
    if (e?.status) return res.status(e.status).json({ error: e.message, code: e.code });
    console.error("internal/events/classification", e);
    return res.status(500).json({ error: "Erreur serveur." });
  }
});

/**
 * V1C.3.02 — classification individuelle d’un événement.
 */
app.patch("/internal/events/:eventId/classification", requireAuth, requireAdmin, async (req, res) => {
  const { eventId } = req.params;
  const gate = parseSensitiveIntervention(req.body);
  if (!gate.ok) {
    await recordAdminFailure(req, {
      action: "EVENT_CLASSIFICATION",
      targetType: "EVENT",
      targetId: eventId,
      reason: gate.code,
    });
    return res.status(gate.status).json({ error: gate.error, code: gate.code });
  }
  const parsed = parseDataClassification(req.body?.classification);
  if (!parsed.ok) {
    return res.status(parsed.status).json({ error: parsed.error, code: parsed.code });
  }
  try {
    const result = await applyDataClassification(prisma, {
      kind: "event",
      ids: [eventId],
      classification: parsed.classification,
      actorUserId: req.userId,
      reason: gate.reason,
    });
    return res.json(result);
  } catch (e) {
    if (e?.status) return res.status(e.status).json({ error: e.message, code: e.code });
    console.error("internal/events/:eventId/classification", e);
    return res.status(500).json({ error: "Erreur serveur." });
  }
});

app.get("/internal/organizers", requireAuth, requireAdmin, async (req, res) => {
  try {
    const payload = await listAdminOrganizers(prisma, req.query || {});
    return res.json(payload);
  } catch (e) {
    console.error("internal/organizers", e);
    return res.status(500).json({ error: "Erreur serveur." });
  }
});

app.get("/internal/organizers/:profileId", requireAuth, requireAdmin, async (req, res) => {
  try {
    const organizer = await getAdminOrganizer(prisma, req.params.profileId);
    if (!organizer) return res.status(404).json({ error: "Profil organisateur introuvable." });
    return res.json({ organizer });
  } catch (e) {
    console.error("internal/organizers/:profileId", e);
    return res.status(500).json({ error: "Erreur serveur." });
  }
});

app.get("/internal/organizers/:profileId/events", requireAuth, requireAdmin, async (req, res) => {
  try {
    const events = await listOrganizerEvents(prisma, req.params.profileId);
    return res.json({ events });
  } catch (e) {
    console.error("internal/organizers/:profileId/events", e);
    return res.status(500).json({ error: "Erreur serveur." });
  }
});

app.get("/internal/organizers/:profileId/activity", requireAuth, requireAdmin, async (req, res) => {
  try {
    const activity = await getOrganizerActivity(prisma, req.params.profileId);
    return res.json({ activity });
  } catch (e) {
    console.error("internal/organizers/:profileId/activity", e);
    return res.status(500).json({ error: "Erreur serveur." });
  }
});

app.get("/internal/organizers/:profileId/journal", requireAuth, requireAdmin, async (req, res) => {
  try {
    const entries = await listTargetJournal(prisma, "ORGANIZER_PROFILE", req.params.profileId);
    return res.json({ entries });
  } catch (e) {
    console.error("internal/organizers/:profileId/journal", e);
    return res.status(500).json({ error: "Erreur serveur." });
  }
});

app.post("/internal/organizers/:profileId/visibility-restriction", requireAuth, requireAdmin, async (req, res) => {
  const { profileId } = req.params;
  const restrict = req.body?.restrict === true;
  const gate = parseSensitiveIntervention(req.body);
  if (!gate.ok) {
    await recordAdminFailure(req, {
      action: restrict ? "ORGANIZER_VISIBILITY_RESTRICT" : "ORGANIZER_VISIBILITY_RESTORE",
      targetType: "ORGANIZER_PROFILE",
      targetId: profileId,
      reason: gate.code,
    });
    return res.status(gate.status).json({ error: gate.error, code: gate.code });
  }
  try {
    const result = await setOrganizerVisibilityRestriction(prisma, {
      profileId,
      actorUserId: req.userId,
      restrict,
      reason: gate.reason,
    });
    return res.json(result);
  } catch (e) {
    if (e?.status) return res.status(e.status).json({ error: e.message, code: e.code });
    console.error("internal/organizers/:profileId/visibility-restriction", e);
    return res.status(500).json({ error: "Erreur serveur." });
  }
});

/**
 * Lot 1 Articles — ajustement du quota articles par admin plateforme.
 * Pas d’UI dédiée à ce stade.
 */
app.patch(
  "/internal/events/:eventId/article-limit",
  requireAuth,
  requireAdmin,
  async (req, res) => {
    const { eventId } = req.params;
    const parsed = parseArticleLimitInput(req.body?.articleLimit);
    if (!parsed.ok) {
      return res.status(400).json({ error: parsed.error, code: "ARTICLE_LIMIT_INVALID" });
    }
    const articleGate = parseSensitiveIntervention(req.body);
    if (!articleGate.ok) {
      await recordAdminFailure(req, {
        action: "EVENT_ARTICLE_LIMIT",
        targetType: "EVENT",
        targetId: eventId,
        reason: articleGate.code,
      });
      return res.status(articleGate.status).json({ error: articleGate.error, code: articleGate.code });
    }
    try {
      const previous = await prisma.event.findUnique({
        where: { id: eventId },
        select: { articleLimit: true },
      });
      const updated = await prisma.$transaction(async (tx) => {
        const saved = await tx.event.update({
          where: { id: eventId },
          data: { articleLimit: parsed.articleLimit },
          select: {
            id: true,
            title: true,
            articleLimit: true,
            _count: { select: { articles: true } },
          },
        });
        if (!previous || previous.articleLimit !== saved.articleLimit) {
          await recordAdminJournal(tx, {
            actorUserId: req.userId,
            action: "EVENT_ARTICLE_LIMIT",
            targetType: "EVENT",
            targetId: eventId,
            previousValue: previous ? String(previous.articleLimit ?? "") : null,
            newValue: String(saved.articleLimit ?? ""),
            reason: articleGate.reason,
            result: "SUCCESS",
          });
        }
        return saved;
      });
      const used = updated._count?.articles ?? 0;
      const limit = resolveArticleLimit(updated);
      return res.json({
        ok: true,
        eventId: updated.id,
        title: updated.title,
        articleLimit: limit,
        articleUsed: used,
        articleRemaining: Math.max(0, limit - used),
      });
    } catch (e) {
      if (e && typeof e === "object" && "code" in e && e.code === "P2025") {
        return res.status(404).json({ error: "Événement introuvable." });
      }
      console.error("internal/events/:eventId/article-limit", e);
      return res.status(500).json({ error: "Erreur serveur." });
    }
  },
);

app.get(
  "/internal/events/:eventId",
  requireAuth,
  requireAdmin,
  async (req, res) => {
    try {
      const { eventId } = req.params;
      const event = await prisma.event.findUnique({
        where: { id: eventId },
        select: {
          id: true,
          title: true,
          slug: true,
          status: true,
          liveState: true,
          voteState: true,
          displayState: true,
          visibility: true,
          landingEnabled: true,
          createdAt: true,
          updatedAt: true,
          user: { select: { id: true, email: true } },
          _count: { select: { polls: true, leads: true } },
          polls: {
            orderBy: { order: "asc" },
            select: {
              id: true,
              order: true,
              status: true,
              question: true,
              title: true,
              _count: { select: { votes: true } },
            },
          },
        },
      });
      if (!event) {
        return res.status(404).json({ error: "Événement introuvable." });
      }
      return res.json({
        event: {
          id: event.id,
          title: event.title,
          slug: event.slug,
          status: event.status,
          liveState: event.liveState,
          voteState: event.voteState,
          displayState: event.displayState,
          visibility: event.visibility,
          landingEnabled: Boolean(event.landingEnabled),
          createdAt: event.createdAt,
          updatedAt: event.updatedAt,
          ownerId: event.user?.id ?? null,
          ownerEmail: event.user?.email ?? "N/A",
          pollCount: event._count?.polls ?? 0,
          leadCount: event._count?.leads ?? 0,
          polls: Array.isArray(event.polls)
            ? event.polls.map((p) => ({
                id: p.id,
                order: p.order,
                status: p.status,
                label:
                  (typeof p.question === "string" && p.question.trim()) ||
                  (typeof p.title === "string" && p.title.trim()) ||
                  "Question",
                voteCount: p._count?.votes ?? 0,
              }))
            : [],
        },
      });
    } catch (e) {
      console.error("internal/events/:eventId", e);
      return res.status(500).json({ error: "Erreur serveur." });
    }
  },
);

app.post(
  "/internal/users/:userId/mfa-reset",
  requireAuth,
  requireAdmin,
  async (req, res) => {
    const { userId } = req.params;
    if (req.userId === userId) {
      return res.status(400).json({
        error: "La réinitialisation MFA doit être faite par un autre administrateur.",
        code: "MFA_RESET_OTHER_ADMIN",
      });
    }
    const gate = parseCriticalIntervention(req.body);
    if (!gate.ok) {
      await recordAdminFailure(req, {
        action: "ADMIN_MFA_RESET",
        targetType: "USER",
        targetId: userId,
        reason: gate.code,
      });
      return res.status(gate.status).json({ error: gate.error, code: gate.code });
    }
    const reauth = await confirmCriticalReauth(req, gate);
    if (!reauth.ok) {
      await recordAdminFailure(req, {
        action: "ADMIN_MFA_RESET",
        targetType: "USER",
        targetId: userId,
        reason: reauth.code,
      });
      return res.status(reauth.status).json({ error: reauth.error, code: reauth.code });
    }
    try {
      const target = await prisma.user.findUnique({
        where: { id: userId },
        select: { id: true, role: true },
      });
      if (!target || String(target.role || "").toUpperCase() !== "ADMIN") {
        return res.status(404).json({ error: "Administrateur introuvable." });
      }
      await prisma.$transaction(async (tx) => {
        await tx.user.update({
          where: { id: userId },
          data: {
            adminTotpSecretEnc: null,
            adminTotpPendingEnc: null,
            adminTotpEnabledAt: null,
            adminTotpLastStep: null,
            adminMfaFailedCount: 0,
            adminMfaLockedUntil: null,
          },
        });
        await tx.adminMfaRecoveryCode.deleteMany({ where: { userId } });
        await tx.authSession.updateMany({
          where: { userId, revokedAt: null },
          data: { adminMfaVerifiedAt: null, adminReauthAt: null },
        });
        await recordAdminJournal(tx, {
          actorUserId: req.userId,
          action: "ADMIN_MFA_RESET",
          targetType: "USER",
          targetId: userId,
          reason: gate.reason,
          result: "SUCCESS",
        });
      });
      return res.json({ ok: true });
    } catch (e) {
      console.error("internal/users/:userId/mfa-reset", e);
      return res.status(500).json({ error: "Erreur serveur." });
    }
  },
);

app.get("/internal/admin-journal", requireAuth, requireAdmin, async (req, res) => {
  try {
    const payload = await listAdminJournal(prisma, req.query || {});
    return res.json(payload);
  } catch (e) {
    console.error("internal/admin-journal", e);
    return res.status(500).json({ error: "Erreur serveur." });
  }
});

app.get("/internal/leads", requireAuth, requireAdmin, (_req, res) => {
  return res.status(404).json({ error: "Accès administratif global aux leads nominatifs retiré." });
});

app.get("/events/slug/:slug", optionalAuth, async (req, res) => {
  try {
    const slug =
      typeof req.params.slug === "string" ? req.params.slug.trim() : "";
    if (!slug) {
      return res.status(400).json({ error: "Slug invalide." });
    }

    // Une seule lecture événement + polls (évite findUnique ×2 + findMany séparé).
    let eventApres = await prisma.event.findUnique({
      where: { slug },
      include: {
        polls: {
          where: { advancedQuizQuestion: { is: null } },
          orderBy: { order: "asc" },
          select: {
            id: true,
            question: true,
            title: true,
            type: true,
            leadEnabled: true,
            status: true,
            order: true,
            _count: {
              select: { votes: true, rankings: true, contributions: true },
            },
          },
        },
      },
    });
    if (!eventApres) {
      return res.status(404).json({ error: "Événement introuvable." });
    }
    if (await isEventOwnerDeleted(eventApres.userId)) {
      return res.status(404).json({ error: "Événement introuvable." });
    }

    const publicTestGate = resolvePublicTestParticipationGate(eventApres, req);
    if (publicTestGate.locked && !publicTestGate.allowed) {
      const waiting = buildPublicTestWaitingPayload(eventApres, {
        message: publicTestGate.message,
      });
      return res.json({
        id: eventApres.id,
        title: eventApres.title,
        slug: eventApres.slug,
        ...eventCustomizationJson(eventApres),
        liveState: String(eventApres.liveState || "").toLowerCase(),
        voteState: String(eventApres.voteState || "").toLowerCase(),
        displayState: String(eventApres.displayState || "").toLowerCase(),
        screenDisplayState: eventApres.screenDisplayState
          ? String(eventApres.screenDisplayState).toLowerCase()
          : null,
        activePollId: null,
        activePollQuestion: null,
        activePollStatus: null,
        pollsProgress: null,
        pastPollLabels: [],
        pastPolls: [],
        catalogPolls: [],
        catalogQuizzes: [],
        isLocked: Boolean(eventApres.isLocked),
        isLiveConsumed: false,
        ...consultationModeApiFields(eventApres),
        ...waiting,
        ...visibilityApiFields(eventApres.visibility),
      });
    }
    if (publicTestGate.locked && publicTestGate.allowed) {
      setRehearsalGrantCookie(res, eventApres.id);
    }

    // Chrono : ne requêter à nouveau que si un vote ouvert avec timer est plausible.
    const timerMaybeActive =
      eventApres.questionTimerTotalSec != null &&
      String(eventApres.voteState || "").toUpperCase() === "OPEN";
    if (timerMaybeActive) {
      const closed = await fermerVoteSiChronoEpuise(io, eventApres.id);
      if (closed) {
        eventApres = await prisma.event.findUnique({
          where: { id: eventApres.id },
          include: {
            polls: {
              where: { advancedQuizQuestion: { is: null } },
              orderBy: { order: "asc" },
              select: {
                id: true,
                question: true,
                title: true,
                type: true,
                leadEnabled: true,
                status: true,
                order: true,
                _count: {
                  select: { votes: true, rankings: true, contributions: true },
                },
              },
            },
          },
        });
        if (!eventApres) {
          return res.status(404).json({ error: "Événement introuvable." });
        }
      }
    }
    await repairStaleVotingLiveState(eventApres);

    const pollsOrdered = Array.isArray(eventApres.polls) ? eventApres.polls : [];
    const slugMemberIds = await loadAdvancedQuizMemberPollIds(prisma, eventApres.id);
    const slugActivePollId = independentActivePollId(
      eventApres.activePollId,
      slugMemberIds,
    );
    let activePollQuestion = null;
    /** Statut du poll pointé (Join : distinguer attente jamais lancée vs vote fermé). */
    let activePollStatus = null;
    if (slugActivePollId) {
      const p = pollsOrdered.find((x) => x.id === slugActivePollId);
      if (p) {
        const q = (p.question && p.question.trim()) || "";
        const t = (p.title && p.title.trim()) || "";
        activePollQuestion = q || t || null;
        activePollStatus =
          typeof p.status === "string" && p.status.trim()
            ? String(p.status).toUpperCase()
            : null;
      }
    }

    const pollsTotal = pollsOrdered.length;
    const consultationFields = consultationModeApiFields(eventApres);
    const catalogPolls =
      consultationFields.consultationMode === "self_service"
        ? buildSelfServiceCatalog({
            polls: pollsOrdered,
            selfServiceOpen: eventApres.selfServiceOpen,
            selectedPollIds: eventApres.selfServiceSelectedPollIds,
          })
        : [];
    const catalogQuizzesResult =
      consultationFields.consultationMode === "self_service"
        ? await listParticipantQuizzes(prisma, {
            slug: eventApres.slug,
            req,
            voterSessionId: req.query?.voterSessionId,
            userId: req.userId || null,
          })
        : { quizzes: [] };
    const catalogQuizzes = Array.isArray(catalogQuizzesResult.quizzes)
      ? catalogQuizzesResult.quizzes
      : [];

    /** @type {{ current: number; total: number } | null} */
    let pollsProgress = null;
    /** @type {{ id: string; label: string; type: string; leadEnabled: boolean }[]} */
    const pastPolls = [];
    if (slugActivePollId && pollsTotal > 0) {
      const idx = pollsOrdered.findIndex((x) => x.id === slugActivePollId);
      if (idx >= 0) {
        pollsProgress = { current: idx + 1, total: pollsTotal };
        for (let i = 0; i < idx; i++) {
          const row = pollsOrdered[i];
          const label =
            (row.question && row.question.trim()) ||
            (row.title && row.title.trim()) ||
            `Question ${i + 1}`;
          pastPolls.push({
            id: row.id,
            label,
            type: String(row.type || ""),
            leadEnabled: Boolean(row.leadEnabled),
          });
        }
      }
    } else if (pollsTotal > 0 && String(eventApres.liveState || "").toLowerCase() === "finished") {
      // Fin d'événement: exposer tout l'historique des questions côté /join.
      for (let i = 0; i < pollsOrdered.length; i++) {
        const row = pollsOrdered[i];
        const label =
          (row.question && row.question.trim()) ||
          (row.title && row.title.trim()) ||
          `Question ${i + 1}`;
        pastPolls.push({
          id: row.id,
          label,
          type: String(row.type || ""),
          leadEnabled: Boolean(row.leadEnabled),
        });
      }
    }
    const pastPollLabels = pastPolls.map((p) => p.label);

    const roomCustom = eventCustomizationJson(eventApres);
    return res.json({
      id: eventApres.id,
      title: eventApres.title,
      slug: eventApres.slug,
      ...roomCustom,
      liveState: eventApres.liveState.toLowerCase(),
      voteState: String(eventApres.voteState).toLowerCase(),
      displayState: String(eventApres.displayState).toLowerCase(),
      screenDisplayState: eventApres.screenDisplayState
        ? String(eventApres.screenDisplayState).toLowerCase()
        : null,
      activePollId: slugActivePollId,
      autoReveal: eventApres.autoReveal,
      autoRevealDelaySec: eventApres.autoRevealDelaySec,
      autoRevealShowResultsAt:
        eventApres.autoRevealShowResultsAt?.toISOString() ?? null,
      activePollQuestion,
      activePollStatus,
      pollsProgress,
      pastPollLabels,
      pastPolls,
      questionTimer: questionTimerSnapshot(eventApres),
      isLocked: Boolean(eventApres.isLocked),
      /** LOT-5 — badge MODE TEST sur hub /join (conception §5.2 / §9.3). */
      isLiveConsumed: Boolean(eventApres.isLiveConsumed),
      participationLocked: false,
      startsAt: eventApres.startsAt
        ? new Date(eventApres.startsAt).toISOString()
        : null,
      ...visibilityApiFields(eventApres.visibility),
      ...consultationFields,
      catalogPolls,
      catalogQuizzes,
    });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: "Erreur serveur." });
  }
});

/**
 * Débloque la participation de répétition (PUBLIC + TEST) via jeton ?reh=
 * sans compte obligatoire — pose un cookie httpOnly.
 */
app.post(
  "/events/slug/:slug/rehearsal-access",
  optionalAuth,
  async (req, res) => {
    try {
      const slug =
        typeof req.params.slug === "string" ? req.params.slug.trim() : "";
      if (!slug) {
        return res.status(400).json({ error: "Slug invalide." });
      }
      const event = await prisma.event.findUnique({
        where: { slug },
        select: {
          id: true,
          slug: true,
          title: true,
          visibility: true,
          isLiveConsumed: true,
          userId: true,
          startsAt: true,
        },
      });
      if (!event) {
        return res.status(404).json({ error: "Événement introuvable." });
      }
      if (!isPublicTestParticipationLocked(event)) {
        return res.json({
          ok: true,
          unlocked: true,
          participationLocked: false,
          reason: "NOT_LOCKED",
        });
      }
      const bodyToken =
        typeof req.body?.token === "string" ? req.body.token.trim() : "";
      const queryToken =
        typeof req.query?.[REHEARSAL_QUERY_PARAM] === "string"
          ? String(req.query[REHEARSAL_QUERY_PARAM]).trim()
          : "";
      const token = bodyToken || queryToken;
      const isOwner = Boolean(
        req.userId && event.userId && req.userId === event.userId,
      );
      const tokenOk =
        Boolean(token) && verifyRehearsalAccessToken(event.id, token);
      if (!isOwner && !tokenOk) {
        return res.status(403).json({
          ok: false,
          error: "Accès répétition refusé.",
          code: PUBLIC_TEST_PARTICIPATION_LOCKED,
          ...buildPublicTestWaitingPayload(event),
        });
      }
      setRehearsalGrantCookie(res, event.id);
      return res.json({
        ok: true,
        unlocked: true,
        participationLocked: false,
        slug: event.slug,
        joinPath: `/join/${event.slug}`,
      });
    } catch (e) {
      console.error(e);
      return res.status(500).json({ error: "Erreur serveur." });
    }
  },
);

/** Landing publique `/e/[slug]` (vitrine + galerie). */
app.get("/events/slug/:slug/landing", optionalAuth, async (req, res) => {
  try {
    const slug =
      typeof req.params.slug === "string" ? req.params.slug.trim() : "";
    if (!slug) {
      return res.status(400).json({ error: "Slug invalide." });
    }
    const visitorKeyRaw =
      typeof req.query.visitorKey === "string" ? req.query.visitorKey.trim() : "";
    const visitorKey =
      visitorKeyRaw && visitorKeyRaw.length <= 80 ? visitorKeyRaw : "";

    const event = await prisma.event.findUnique({
      where: { slug },
      include: {
        landingPhotos: { where: { hidden: false }, orderBy: { createdAt: "desc" } },
        landingShowcasePhotos: {
          orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
        },
        landingMessages: {
          where: { hidden: false },
          orderBy: { createdAt: "desc" },
        },
        landingProgramItems: {
          orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
        },
        /** Lot C SEO — organisateur public uniquement (JSON-LD Event). */
        organizerProfile: true,
      },
    });
    if (!event) {
      return res.status(404).json({ error: "Événement introuvable." });
    }
    if (await isEventOwnerDeleted(event.userId)) {
      return res.status(404).json({ error: "Événement introuvable." });
    }
    if (!event.landingEnabled) {
      return res.json({
        enabled: false,
        slug: event.slug,
        inviteEnabled: isInviteProtectionEnabled(event),
        ...visibilityApiFields(event.visibility),
        seo: { robots: "noindex,nofollow", indexable: false },
      });
    }

    const access = await resolveLandingSouvenirAccess(event, req);
    if (!access.allowed) {
      const titleEffective =
        (event.landingTitle && event.landingTitle.trim()) ||
        event.title ||
        "Événement";
      return res.status(401).json({
        error: "Souvenirs protégés — connexion et invitation requises.",
        code: "INVITE_REQUIRED",
        enabled: true,
        slug: event.slug,
        title: titleEffective,
        inviteEnabled: true,
        invitePath: `/invite/${event.slug}`,
        joinPath: `/join/${event.slug}`,
        ...visibilityApiFields(event.visibility),
        seo: { robots: "noindex,nofollow", indexable: false },
      });
    }

    const mediaEvent = {
      mediaProtectionEnabled: isMediaProtectionEnabled(event),
    };
    const info = eventCustomizationJson(event);
    const coverUrl = resolveDeliverableMediaUrl(
      event.landingCoverUrl,
      isProtectedUrlMarker(event.landingCoverUrl)
        ? String(event.landingCoverUrl).replace(/^protected:\/\//, "")
        : null,
      mediaEvent,
      absolutizeStoredAssetUrl,
    );
    const photos = (event.landingPhotos || []).map((p) => ({
      id: p.id,
      url: resolveDeliverableMediaUrl(
        p.url,
        p.cloudinaryPublicId,
        mediaEvent,
        absolutizeStoredAssetUrl,
      ),
      caption:
        typeof p.caption === "string" && p.caption.trim()
          ? p.caption.trim()
          : null,
      createdAt: p.createdAt.toISOString(),
    }));
    const allShowcaseRows = event.landingShowcasePhotos || [];
    const showcasePhotos = allShowcaseRows
      .filter((p) => p.showInGallery !== false)
      .map((p) => mapShowcasePhotoJson(p, mediaEvent));
    const programItems = sortLandingProgramItems(
      event.landingProgramItems || [],
    ).map((step) => ({
      id: step.id,
      timeLabel: step.timeLabel,
      title: step.title,
      sortOrder: step.sortOrder,
      createdAt: step.createdAt.toISOString(),
    }));
    const titleEffective =
      (event.landingTitle && event.landingTitle.trim()) ||
      event.title ||
      "Événement";
    const descEffective =
      event.landingDescription != null &&
      String(event.landingDescription).trim() !== ""
        ? event.landingDescription
        : event.description ?? null;

    let canUploadLandingPhoto = false;
    let canManageLandingFeed = false;
    let landingPhotoUploadEventId = null;
    const sessionUserId = access.userId || "";
    if (access.isOwner || access.isAdmin) {
      canUploadLandingPhoto = true;
      canManageLandingFeed = true;
      landingPhotoUploadEventId = event.id;
    }

    const photoIds = (event.landingPhotos || []).map((p) => p.id);
    /** @type {Record<string, number>} */
    const likeCounts = {};
    const likedPhotoIds = new Set();
    if (photoIds.length > 0) {
      const grouped = await prisma.eventLandingPhotoLike.groupBy({
        by: ["photoId"],
        where: { photoId: { in: photoIds } },
        _count: { _all: true },
      });
      for (const g of grouped) {
        likeCounts[g.photoId] = g._count._all;
      }
      if (visitorKey) {
        const mine = await prisma.eventLandingPhotoLike.findMany({
          where: { photoId: { in: photoIds }, visitorKey },
          select: { photoId: true },
        });
        for (const row of mine) likedPhotoIds.add(row.photoId);
      }
    }

    // Lot 0b — Live : CLOSED only ; Libre-service : ACTIVE|CLOSED des IDs sélectionnés
    // (#95), y compris consultation en pause (selfServiceOpen non requis).
    const resultPollsRaw = await prisma.poll.findMany({
      where: landingFeedResultPollsWhere(event),
      include: {
        options: { orderBy: { order: "asc" } },
        votes: { select: { optionId: true, voterSessionId: true } },
        event: {
          select: {
            isLiveConsumed: true,
            displayState: true,
          },
        },
      },
      orderBy: { updatedAt: "desc" },
    });

    // Défense : landingResultHidden, Lead CRM, types exclus, sélection #95.
    const closedPolls = filterPollsForPublicSurface({
      event,
      polls: resultPollsRaw,
      surface: PUBLIC_POLL_SURFACE.LANDING_FEED_RESULT,
    });

    const contestPollIds = closedPolls
      .filter((p) => String(p.type || "").toUpperCase() === "CONTEST_ENTRY")
      .map((p) => p.id);
    /** @type {Record<string, { displayName: string }[]>} */
    const winnersByPollId = {};
    if (contestPollIds.length > 0) {
      const winners = await prisma.contestDrawWinner.findMany({
        where: { pollId: { in: contestPollIds }, status: STATUS_ACTIVE },
        orderBy: [{ position: "asc" }, { createdAt: "asc" }],
        select: {
          pollId: true,
          firstName: true,
          lastName: true,
          position: true,
        },
      });
      for (const w of winners) {
        if (!winnersByPollId[w.pollId]) winnersByPollId[w.pollId] = [];
        winnersByPollId[w.pollId].push({
          displayName: winnerDisplayNameForPublic(
            w.firstName,
            w.lastName,
            w.position,
          ),
        });
      }
    }

    const afterLive = String(event.liveState || "").toLowerCase() === "finished";
    const feed = buildLandingFeedItems({
      event,
      photos: (event.landingPhotos || []).map((p) => ({
        id: p.id,
        url: resolveDeliverableMediaUrl(
          p.url,
          p.cloudinaryPublicId,
          mediaEvent,
          absolutizeStoredAssetUrl,
        ),
        caption:
          typeof p.caption === "string" && p.caption.trim()
            ? p.caption.trim()
            : null,
        createdAt: p.createdAt,
      })),
      likeCounts,
      likedPhotoIds,
      messages: (event.landingMessages || []).map((m) => ({
        ...m,
        imageUrl: resolveDeliverableMediaUrl(
          m.imageUrl,
          isProtectedUrlMarker(m.imageUrl)
            ? String(m.imageUrl).replace(/^protected:\/\//, "")
            : null,
          mediaEvent,
          absolutizeStoredAssetUrl,
        ),
      })),
      closedPolls,
      winnersByPollId,
      afterLive,
    });

    const visibilityFields = visibilityApiFields(event.visibility);
    const seo = eventLandingRobots({
      visibility: event.visibility,
      landingEnabled: true,
    });
    return res.json({
      enabled: true,
      slug: event.slug,
      title: titleEffective,
      description: descEffective,
      coverUrl,
      primaryColor: info.primaryColor,
      logoUrl: info.logoUrl,
      photos,
      showcasePhotos,
      programItems,
      feed,
      canUploadLandingPhoto,
      canManageLandingFeed,
      landingPhotoUploadEventId,
      landingEventDate: info.landingEventDate,
      landingVenue: info.landingVenue,
      landingHours: info.landingHours,
      landingIntroTitle: info.landingIntroTitle,
      landingIntroBody: info.landingIntroBody,
      landingIntroPhotos: resolveLandingMessagePhotos(
        info.landingIntroPhotoIds,
        allShowcaseRows,
        mediaEvent,
      ),
      landingThanksTitle: info.landingThanksTitle,
      landingThanksBody: info.landingThanksBody,
      landingThanksPhotos: resolveLandingMessagePhotos(
        info.landingThanksPhotoIds,
        allShowcaseRows,
        mediaEvent,
      ),
      infoSectionTitle: info.infoSectionTitle,
      infoSectionText: info.infoSectionText,
      infoPrimaryCtaLabel: info.infoPrimaryCtaLabel,
      infoPrimaryCtaUrl: info.infoPrimaryCtaUrl,
      infoSecondaryCtaLabel: info.infoSecondaryCtaLabel,
      infoSecondaryCtaUrl: info.infoSecondaryCtaUrl,
      infoShowOnFinished: info.infoShowOnFinished !== false,
      landingKeepPhotosAfter: info.landingKeepPhotosAfter !== false,
      landingKeepResultsAfter: info.landingKeepResultsAfter !== false,
      landingKeepMessagesAfter: info.landingKeepMessagesAfter !== false,
      joinPath: `/join/${event.slug}`,
      participatePath: `/e/${event.slug}/participer`,
      inviteEnabled: isInviteProtectionEnabled(event),
      mediaProtectionEnabled: isMediaProtectionEnabled(event),
      hasInviteAccess: true,
      /** Phase Page événement (LOT-1/7) — pas de nouvel enum ; axes live existants. */
      liveState: String(event.liveState || "").toLowerCase(),
      voteState: String(event.voteState || "").toLowerCase(),
      displayState: String(event.displayState || "").toLowerCase(),
      isLocked: Boolean(event.isLocked),
      participantsLimit: Number(event.participantsLimit || 0),
      participantsUsed: Number(event.participantsUsed || 0),
      ...consultationModeApiFields(event),
      ...(() => {
        const ms = miniSiteApiFields(event, { allowOptionalTabs: false });
        const exchanges = mapMiniSiteExchangesPublic(event);
        return {
          ...ms,
          tabs: withExchangesMiniSiteTab(ms.tabs, exchanges),
          ...(exchanges ? { exchanges } : {}),
        };
      })(),
      publicStatus: resolveMiniSitePublicStatus(event),
      publicStats: await fetchMiniSitePublicStats(prisma, event),
      latestNews: pickLatestPublicNews(event.landingMessages || []),
      journalPreview: event.miniSiteTabJournal
        ? (
            await buildMinisiteJournal(prisma, event, {
              slug: event.slug,
              limit: 3,
              resolveMediaUrl: (u, publicId) =>
                resolveDeliverableMediaUrl(
                  u,
                  publicId ||
                    (isProtectedUrlMarker(u)
                      ? String(u).replace(/^protected:\/\//, "")
                      : null),
                  mediaEvent,
                  absolutizeStoredAssetUrl,
                ),
            })
          ).items
        : [],
      galleryPreview: event.miniSiteTabGallery
        ? (
            await buildMinisiteGallery(prisma, event, {
              slug: event.slug,
              limitPreview: 3,
              resolveMediaUrl: (u, publicId, opts) =>
                resolveDeliverableMediaUrl(
                  u,
                  publicId ||
                    (isProtectedUrlMarker(u)
                      ? String(u).replace(/^protected:\/\//, "")
                      : null),
                  mediaEvent,
                  absolutizeStoredAssetUrl,
                  opts || {},
                ),
            })
          )
        : null,
      ...visibilityFields,
      ...publicTestParticipationApiFields(event, {
        allowed: resolvePublicTestParticipationGate(event, req).allowed,
      }),
      /**
       * Lot C SEO — champs structurés existants uniquement (jamais inventés).
       * format reste null tant que le modèle n’a pas de valeur.
       */
      startsAt: event.startsAt ? event.startsAt.toISOString() : null,
      city:
        typeof event.city === "string" && event.city.trim()
          ? event.city.trim()
          : null,
      format: null,
      organizer: mapDiscoverOrganizerCard(
        event.organizerProfile,
        absolutizeStoredAssetUrl,
      ),
      seo: {
        robots: isInviteProtectionEnabled(event)
          ? "noindex,nofollow"
          : seo.robots,
        indexable: isInviteProtectionEnabled(event) ? false : seo.index,
      },
    });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: "Erreur serveur." });
  }
});

/**
 * Lot 2 — charge l’événement landing + invite + flag onglet Résultats.
 * @returns {Promise<{ ok: true; event: object } | { ok: false; status: number; body: object }>}
 */
async function resolveMinisiteResultsAccess(req, slug) {
  const event = await prisma.event.findUnique({
    where: { slug },
    select: {
      id: true,
      slug: true,
      title: true,
      userId: true,
      landingEnabled: true,
      inviteEnabled: true,
      miniSiteTabResults: true,
      isLiveConsumed: true,
      consultationMode: true,
      selfServiceSelectedPollIds: true,
      selfServiceOpen: true,
      visibility: true,
      startsAt: true,
    },
  });
  if (!event) {
    return {
      ok: false,
      status: 404,
      body: { error: "Événement introuvable." },
    };
  }
  if (!event.landingEnabled) {
    return {
      ok: false,
      status: 404,
      body: { error: "Landing introuvable.", enabled: false, slug: event.slug },
    };
  }
  const access = await resolveLandingSouvenirAccess(event, req);
  if (!access.allowed) {
    return {
      ok: false,
      status: 401,
      body: {
        error: "Souvenirs protégés — connexion et invitation requises.",
        code: "INVITE_REQUIRED",
        enabled: true,
        slug: event.slug,
        inviteEnabled: true,
        invitePath: `/invite/${event.slug}`,
        joinPath: `/join/${event.slug}`,
      },
    };
  }
  if (!event.miniSiteTabResults) {
    return {
      ok: false,
      status: 404,
      body: {
        error: "Onglet Résultats désactivé.",
        code: "MINISITE_RESULTS_DISABLED",
        enabled: false,
        slug: event.slug,
      },
    };
  }
  const publicTestGate = resolvePublicTestParticipationGate(event, req);
  if (publicTestGate.locked && !publicTestGate.allowed) {
    return {
      ok: false,
      status: 403,
      body: {
        error: publicTestGate.message,
        ...buildPublicTestWaitingPayload(event, {
          message: publicTestGate.message,
        }),
      },
    };
  }
  return { ok: true, event };
}

/** Lot 2 — liste des résultats publics du mini-site. */
app.get(
  "/events/slug/:slug/landing/results",
  optionalAuth,
  minisiteResultsLimiter,
  async (req, res) => {
    try {
      res.setHeader("Cache-Control", "no-store");
      const slug =
        typeof req.params.slug === "string" ? req.params.slug.trim() : "";
      if (!slug) {
        return res.status(400).json({ error: "Slug invalide." });
      }
      const gate = await resolveMinisiteResultsAccess(req, slug);
      if (!gate.ok) {
        return res.status(gate.status).json(gate.body);
      }
      const payload = await buildMinisiteResultsList(prisma, gate.event, {
        slug: gate.event.slug,
      });
      return res.json(payload);
    } catch (e) {
      console.error(e);
      return res.status(500).json({ error: "Erreur serveur." });
    }
  },
);

/** Lot 2 — détail d’un résultat (+ historique optionnel ?history=1). */
app.get(
  "/events/slug/:slug/landing/results/:pollId",
  optionalAuth,
  minisiteResultsLimiter,
  async (req, res) => {
    try {
      res.setHeader("Cache-Control", "no-store");
      const slug =
        typeof req.params.slug === "string" ? req.params.slug.trim() : "";
      const pollId =
        typeof req.params.pollId === "string" ? req.params.pollId.trim() : "";
      if (!slug || !pollId) {
        return res.status(400).json({ error: "Paramètres invalides." });
      }
      const gate = await resolveMinisiteResultsAccess(req, slug);
      if (!gate.ok) {
        return res.status(gate.status).json(gate.body);
      }
      const includeHistory =
        req.query.history === "1" ||
        req.query.history === "true" ||
        req.query.includeHistory === "1";
      const built = await buildMinisiteResultDetail(
        prisma,
        gate.event,
        pollId,
        { slug: gate.event.slug, includeHistory },
      );
      if (!built.ok) {
        return res.status(built.status || 404).json({
          error: "Résultat introuvable.",
        });
      }
      return res.json(built.payload);
    } catch (e) {
      console.error(e);
      return res.status(500).json({ error: "Erreur serveur." });
    }
  },
);

/** Lot 2 — historique seul (évite de recalculer à chaque soft refresh). */
app.get(
  "/events/slug/:slug/landing/results/:pollId/history",
  optionalAuth,
  minisiteResultsLimiter,
  async (req, res) => {
    try {
      res.setHeader("Cache-Control", "no-store");
      const slug =
        typeof req.params.slug === "string" ? req.params.slug.trim() : "";
      const pollId =
        typeof req.params.pollId === "string" ? req.params.pollId.trim() : "";
      if (!slug || !pollId) {
        return res.status(400).json({ error: "Paramètres invalides." });
      }
      const gate = await resolveMinisiteResultsAccess(req, slug);
      if (!gate.ok) {
        return res.status(gate.status).json(gate.body);
      }
      const built = await buildMinisiteResultDetail(
        prisma,
        gate.event,
        pollId,
        { slug: gate.event.slug, includeHistory: true },
      );
      if (!built.ok) {
        return res.status(built.status || 404).json({
          error: "Résultat introuvable.",
        });
      }
      return res.json({
        enabled: true,
        slug: gate.event.slug,
        pollId,
        history: built.payload.history,
      });
    } catch (e) {
      console.error(e);
      return res.status(500).json({ error: "Erreur serveur." });
    }
  },
);

/**
 * Lot 4 — charge l’événement landing + invite + flag onglet Galerie.
 * @returns {Promise<{ ok: true; event: object } | { ok: false; status: number; body: object }>}
 */
async function resolveMinisiteGalleryAccess(req, slug) {
  const event = await prisma.event.findUnique({
    where: { slug },
    select: {
      id: true,
      slug: true,
      userId: true,
      landingEnabled: true,
      inviteEnabled: true,
      mediaProtectionEnabled: true,
      miniSiteTabGallery: true,
      galleryPhotoLimit: true,
      isLiveConsumed: true,
      consultationMode: true,
      selfServiceSelectedPollIds: true,
      selfServiceOpen: true,
      visibility: true,
    },
  });
  if (!event) {
    return {
      ok: false,
      status: 404,
      body: { error: "Événement introuvable." },
    };
  }
  if (!event.landingEnabled) {
    return {
      ok: false,
      status: 404,
      body: { error: "Landing introuvable.", enabled: false, slug: event.slug },
    };
  }
  const access = await resolveLandingSouvenirAccess(event, req);
  if (!access.allowed) {
    return {
      ok: false,
      status: 401,
      body: {
        error: "Souvenirs protégés — connexion et invitation requises.",
        code: "INVITE_REQUIRED",
        enabled: true,
        slug: event.slug,
        inviteEnabled: true,
        invitePath: `/invite/${event.slug}`,
        joinPath: `/join/${event.slug}`,
      },
    };
  }
  if (!event.miniSiteTabGallery) {
    return {
      ok: false,
      status: 404,
      body: {
        error: "Onglet Galerie désactivé.",
        code: "MINISITE_GALLERY_DISABLED",
        enabled: false,
        slug: event.slug,
      },
    };
  }
  return { ok: true, event };
}

/**
 * Lot 3 — charge l’événement landing + invite + flag onglet Journal.
 * @returns {Promise<{ ok: true; event: object } | { ok: false; status: number; body: object }>}
 */
async function resolveMinisiteJournalAccess(req, slug) {
  const event = await prisma.event.findUnique({
    where: { slug },
    select: {
      id: true,
      slug: true,
      userId: true,
      landingEnabled: true,
      inviteEnabled: true,
      mediaProtectionEnabled: true,
      miniSiteTabJournal: true,
      isLiveConsumed: true,
      consultationMode: true,
      selfServiceSelectedPollIds: true,
      selfServiceOpen: true,
      visibility: true,
      // V1.1 Lot 2 — axes pour participation embed article (sans régie).
      voteState: true,
      displayState: true,
      liveState: true,
      isLocked: true,
      activePollId: true,
      // V1.2 Lot 2 — visibilité blocs articleResult (Lot 0).
      landingKeepResultsAfter: true,
      landingKeepPhotosAfter: true,
    },
  });
  if (!event) {
    return {
      ok: false,
      status: 404,
      body: { error: "Événement introuvable." },
    };
  }
  if (!event.landingEnabled) {
    return {
      ok: false,
      status: 404,
      body: { error: "Landing introuvable.", enabled: false, slug: event.slug },
    };
  }
  const access = await resolveLandingSouvenirAccess(event, req);
  if (!access.allowed) {
    return {
      ok: false,
      status: 401,
      body: {
        error: "Souvenirs protégés — connexion et invitation requises.",
        code: "INVITE_REQUIRED",
        enabled: true,
        slug: event.slug,
        inviteEnabled: true,
        invitePath: `/invite/${event.slug}`,
        joinPath: `/join/${event.slug}`,
      },
    };
  }
  if (!event.miniSiteTabJournal) {
    return {
      ok: false,
      status: 404,
      body: {
        error: "Onglet Journal désactivé.",
        code: "MINISITE_JOURNAL_DISABLED",
        enabled: false,
        slug: event.slug,
      },
    };
  }
  return { ok: true, event };
}

/** Lot 3 — fil Journal public (actualités + auto fiables). */
app.get(
  "/events/slug/:slug/landing/journal",
  minisiteResultsLimiter,
  async (req, res) => {
    try {
      res.setHeader("Cache-Control", "no-store");
      const slug =
        typeof req.params.slug === "string" ? req.params.slug.trim() : "";
      if (!slug) {
        return res.status(400).json({ error: "Slug invalide." });
      }
      const gate = await resolveMinisiteJournalAccess(req, slug);
      if (!gate.ok) {
        return res.status(gate.status).json(gate.body);
      }
      const mediaEvent = {
        mediaProtectionEnabled: isMediaProtectionEnabled(gate.event),
      };
      const landingSeo = eventLandingRobots({
        visibility: gate.event.visibility,
        landingEnabled: true,
      });
      const seo = {
        robots: isInviteProtectionEnabled(gate.event)
          ? "noindex,nofollow"
          : landingSeo.robots,
        indexable: isInviteProtectionEnabled(gate.event)
          ? false
          : landingSeo.index,
      };
      const payload = await buildMinisiteJournal(prisma, gate.event, {
        slug: gate.event.slug,
        seo,
        resolveMediaUrl: (u, publicId) =>
          resolveDeliverableMediaUrl(
            u,
            publicId ||
              (isProtectedUrlMarker(u)
                ? String(u).replace(/^protected:\/\//, "")
                : null),
            mediaEvent,
            absolutizeStoredAssetUrl,
          ),
      });
      return res.json(payload);
    } catch (e) {
      console.error(e);
      return res.status(500).json({ error: "Erreur serveur." });
    }
  },
);

/** Lot 3 — détail public Journal : actualité ou article publié (URL individuelle). */
app.get(
  "/events/slug/:slug/landing/journal/:messageId",
  minisiteResultsLimiter,
  async (req, res) => {
    try {
      res.setHeader("Cache-Control", "no-store");
      const slug =
        typeof req.params.slug === "string" ? req.params.slug.trim() : "";
      const messageId =
        typeof req.params.messageId === "string"
          ? req.params.messageId.trim()
          : "";
      if (!slug || !messageId) {
        return res.status(400).json({ error: "Paramètres invalides." });
      }
      const gate = await resolveMinisiteJournalAccess(req, slug);
      if (!gate.ok) {
        return res.status(gate.status).json(gate.body);
      }
      const mediaEvent = {
        mediaProtectionEnabled: isMediaProtectionEnabled(gate.event),
      };
      const landingSeo = eventLandingRobots({
        visibility: gate.event.visibility,
        landingEnabled: true,
      });
      const seo = {
        robots: isInviteProtectionEnabled(gate.event)
          ? "noindex,nofollow"
          : landingSeo.robots,
        indexable: isInviteProtectionEnabled(gate.event)
          ? false
          : landingSeo.index,
      };
      const built = await buildMinisiteJournalEntryDetail(
        prisma,
        gate.event,
        messageId,
        {
          slug: gate.event.slug,
          seo,
          resolveMediaUrl: (u, publicId) =>
            resolveDeliverableMediaUrl(
              u,
              publicId ||
                (isProtectedUrlMarker(u)
                  ? String(u).replace(/^protected:\/\//, "")
                  : null),
              mediaEvent,
              absolutizeStoredAssetUrl,
            ),
        },
      );
      if (!built.ok) {
        return res.status(built.status || 404).json({
          error: built.error || "Publication introuvable.",
          code: built.code || "JOURNAL_ENTRY_NOT_FOUND",
        });
      }
      return res.json(built.payload);
    } catch (e) {
      console.error(e);
      return res.status(500).json({ error: "Erreur serveur." });
    }
  },
);

/** Lot 4 — Galerie publique (grille + miniatures). */
app.get(
  "/events/slug/:slug/landing/gallery",
  minisiteResultsLimiter,
  async (req, res) => {
    try {
      res.setHeader("Cache-Control", "no-store");
      const slug =
        typeof req.params.slug === "string" ? req.params.slug.trim() : "";
      if (!slug) {
        return res.status(400).json({ error: "Slug invalide." });
      }
      const gate = await resolveMinisiteGalleryAccess(req, slug);
      if (!gate.ok) {
        return res.status(gate.status).json(gate.body);
      }
      const mediaEvent = {
        mediaProtectionEnabled: isMediaProtectionEnabled(gate.event),
      };
      const payload = await buildMinisiteGallery(prisma, gate.event, {
        slug: gate.event.slug,
        resolveMediaUrl: (u, publicId, opts) =>
          resolveDeliverableMediaUrl(
            u,
            publicId ||
              (isProtectedUrlMarker(u)
                ? String(u).replace(/^protected:\/\//, "")
                : null),
            mediaEvent,
            absolutizeStoredAssetUrl,
            opts || {},
          ),
      });
      return res.json(payload);
    } catch (e) {
      console.error(e);
      return res.status(500).json({ error: "Erreur serveur." });
    }
  },
);

/**
 * Lot 5 — charge l’événement landing + invite + flag onglet À propos.
 * @returns {Promise<{ ok: true; event: object } | { ok: false; status: number; body: object }>}
 */
async function resolveMinisiteAboutAccess(req, slug) {
  const event = await prisma.event.findUnique({
    where: { slug },
    select: {
      id: true,
      slug: true,
      userId: true,
      landingEnabled: true,
      inviteEnabled: true,
      mediaProtectionEnabled: true,
      miniSiteTabAbout: true,
      logoUrl: true,
      primaryColor: true,
      aboutOrganizerName: true,
      aboutBio: true,
      aboutWebsite: true,
      aboutEmail: true,
      aboutPhone: true,
      aboutSocialLinks: true,
      visibility: true,
    },
  });
  if (!event) {
    return {
      ok: false,
      status: 404,
      body: { error: "Événement introuvable." },
    };
  }
  if (!event.landingEnabled) {
    return {
      ok: false,
      status: 404,
      body: { error: "Landing introuvable.", enabled: false, slug: event.slug },
    };
  }
  const access = await resolveLandingSouvenirAccess(event, req);
  if (!access.allowed) {
    return {
      ok: false,
      status: 401,
      body: {
        error: "Souvenirs protégés — connexion et invitation requises.",
        code: "INVITE_REQUIRED",
        enabled: true,
        slug: event.slug,
        inviteEnabled: true,
        invitePath: `/invite/${event.slug}`,
        joinPath: `/join/${event.slug}`,
      },
    };
  }
  if (!event.miniSiteTabAbout) {
    return {
      ok: false,
      status: 404,
      body: {
        error: "Onglet À propos désactivé.",
        code: "MINISITE_ABOUT_DISABLED",
        enabled: false,
        slug: event.slug,
      },
    };
  }
  return { ok: true, event };
}

/** Lot 5 — page À propos publique (orga + partenaires). */
app.get(
  "/events/slug/:slug/landing/about",
  minisiteResultsLimiter,
  async (req, res) => {
    try {
      res.setHeader("Cache-Control", "no-store");
      const slug =
        typeof req.params.slug === "string" ? req.params.slug.trim() : "";
      if (!slug) {
        return res.status(400).json({ error: "Slug invalide." });
      }
      const gate = await resolveMinisiteAboutAccess(req, slug);
      if (!gate.ok) {
        return res.status(gate.status).json(gate.body);
      }
      const mediaEvent = {
        mediaProtectionEnabled: isMediaProtectionEnabled(gate.event),
      };
      const partners = await prisma.eventAboutPartner.findMany({
        where: { eventId: gate.event.id },
        orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
        take: MAX_ABOUT_PARTNERS,
      });
      const payload = buildMinisiteAbout(gate.event, partners, {
        slug: gate.event.slug,
        resolveLogoUrl: (u) =>
          resolveDeliverableMediaUrl(
            u,
            isProtectedUrlMarker(u)
              ? String(u).replace(/^protected:\/\//, "")
              : null,
            mediaEvent,
            absolutizeStoredAssetUrl,
          ),
        resolveMediaUrl: (u, publicId, opts) =>
          resolveDeliverableMediaUrl(
            u,
            publicId ||
              (isProtectedUrlMarker(u)
                ? String(u).replace(/^protected:\/\//, "")
                : null),
            mediaEvent,
            absolutizeStoredAssetUrl,
            opts || {},
          ),
      });
      return res.json(payload);
    } catch (e) {
      console.error(e);
      return res.status(500).json({ error: "Erreur serveur." });
    }
  },
);

/**
 * @param {unknown} raw
 * @returns {string | null | undefined} undefined = invalide
 */
function normalizeJournalImageUrlInput(raw) {
  if (raw === null) return null;
  if (typeof raw !== "string") return undefined;
  const t = raw.trim();
  if (t === "") return null;
  if (t.length > 2048) return undefined;
  if (isProtectedUrlMarker(t)) return t;
  return normalizeAssetUrlInput(t);
}

/**
 * @param {unknown} raw
 * @returns {string | null | undefined} undefined = invalide ; null = vider
 */
function normalizeJournalTitleInput(raw) {
  if (raw === null) return null;
  if (typeof raw !== "string") return undefined;
  const t = raw.trim();
  if (t === "") return null;
  return t.slice(0, JOURNAL_TITLE_MAX);
}

/** Détail événement + sondages triés (régie admin) */
app.get("/events/:eventId", requireAuth, async (req, res) => {
  try {
    const { eventId } = req.params;
    const owned = await assertEventOwnedBy(eventId, req.userId);
    if (!owned.ok) {
      return res.status(owned.status).json({ error: "Événement introuvable." });
    }
    // scope=live : régie silent / socket — polls + axes, sans landing (payload + I/O).
    const scopeLive =
      String(req.query.scope || "").trim().toLowerCase() === "live";

    const eventInclude = {
      polls: {
        where: { advancedQuizQuestion: { is: null } },
        orderBy: { order: "asc" },
        include: {
          options: { orderBy: { order: "asc" } },
          _count: {
            select: {
              votes: true,
              contestWinners: true,
              contestDraws: true,
              leads: true,
            },
          },
        },
      },
      ...(scopeLive
        ? {}
        : {
            landingPhotos: {
              orderBy: { createdAt: "desc" },
            },
            landingShowcasePhotos: {
              orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
            },
            landingProgramItems: {
              orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
            },
            aboutPartners: {
              orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
            },
          }),
    };

    let event = await prisma.event.findUnique({
      where: { id: eventId },
      include: eventInclude,
    });
    if (!event) {
      return res.status(404).json({ error: "Événement introuvable." });
    }
    // Chrono : uniquement si vote ouvert + timer configuré (évite findUnique superflu).
    if (
      event.questionTimerTotalSec != null &&
      String(event.voteState || "").toUpperCase() === "OPEN"
    ) {
      const closed = await fermerVoteSiChronoEpuise(io, eventId);
      if (closed) {
        event = await prisma.event.findUnique({
          where: { id: eventId },
          include: eventInclude,
        });
        if (!event) {
          return res.status(404).json({ error: "Événement introuvable." });
        }
      }
    }
    await repairStaleVotingLiveState(event);
    const articleDocs = await prisma.eventArticle.findMany({
      where: { eventId: event.id },
      select: { bodyDoc: true },
    });
    const articleReferencedPollIds = new Set();
    for (const article of articleDocs) {
      for (const referencedId of collectArticleReferencedPollIds(article.bodyDoc)) {
        articleReferencedPollIds.add(referencedId);
      }
    }
    /** Régie : totaux option + participants en parallèle. */
    const rankingPolls = event.polls.filter(
      (p) => String(p.type || "").toUpperCase() === "RANKING",
    );
    const contributionPolls = event.polls.filter((p) =>
      isContributionPollType(p.type),
    );
    const [participantsUsed, optionVoteCounts, rankingPayload] = await Promise.all([
      countDistinctParticipantsForEvent(prisma, event.id),
      fetchEventOptionVoteCounts(prisma, event.id),
      scopeLive
        ? rankingPolls.length > 0
          ? fetchEventRankingParticipantCounts(prisma, event.id)
          : Promise.resolve(new Map())
        : fetchEventRankingRows(prisma, event.id),
    ]);
    const rankingByPoll = scopeLive
      ? new Map()
      : rankingResultsByPollId(event.polls, rankingPayload);
    const rankingCountByPoll = scopeLive
      ? rankingPayload
      : new Map();
    const contributionResults = new Map();
    /** @type {Map<string, number>} */
    let contributionCountByPoll = new Map();
    if (scopeLive) {
      if (contributionPolls.length > 0) {
        contributionCountByPoll = await fetchEventContributionParticipantCounts(
          prisma,
          event.id,
        );
      }
    } else {
      for (const poll of contributionPolls) {
        const attached = await attachLotBResults(
          { id: poll.id, type: poll.type, openTextPublic: poll.openTextPublic },
          { publicView: false },
        );
        contributionResults.set(String(poll.id), attached);
      }
    }
    return res.json({
      id: event.id,
      title: event.title,
      ...(scopeLive
        ? {
            landingKeepResultsAfter: event.landingKeepResultsAfter !== false,
          }
        : eventCustomizationJson(event)),
      slug: event.slug,
      status: event.status,
      ...visibilityApiFields(event.visibility),
      city: event.city ?? null,
      startsAt: event.startsAt ? event.startsAt.toISOString() : null,
      primaryThemeId: event.primaryThemeId ?? null,
      secondaryThemeId: event.secondaryThemeId ?? null,
      organizerProfileId: event.organizerProfileId ?? null,
      discoverEligible: isDiscoverEligible(event),
      liveState: event.liveState.toLowerCase(),
      voteState: String(event.voteState).toLowerCase(),
      displayState: String(event.displayState).toLowerCase(),
      screenDisplayState: event.screenDisplayState
        ? String(event.screenDisplayState).toLowerCase()
        : null,
      ...consultationModeApiFields(event),
      // Sélection Libre-service (#95) — utile catalogue articles (blocs résultats), sans changer la régie.
      selfServiceSelectedPollIds: normalizeSelfServiceSelectedPollIds(
        event.selfServiceSelectedPollIds,
      ),
      activePollId: independentActivePollId(
        event.activePollId,
        await loadAdvancedQuizMemberPollIds(prisma, event.id),
      ),
      ...liveResumePointApiField(event, event.polls),
      participantsLimit: Number(event.participantsLimit || 500),
      participantsUsed,
      eventPlanType: event.eventPlanType ? String(event.eventPlanType) : null,
      isLiveConsumed: Boolean(event.isLiveConsumed),
      isLocked: Boolean(event.isLocked),
      ...publicTestParticipationApiFields(event, {
        allowed: true,
        includeToken: true,
      }),
      autoReveal: event.autoReveal,
      autoRevealDelaySec: event.autoRevealDelaySec,
      autoRevealShowResultsAt:
        event.autoRevealShowResultsAt?.toISOString() ?? null,
      questionTimer: questionTimerSnapshot(event),
      advancedQuizzes: await listEventQuizzes(prisma, event.id, {
        includeQuestions: !scopeLive,
      }),
      contests: await listEventContests(prisma, event.id, {
        includeDetails: true,
      }),
      advancedQuizPlayEnabled: false,
      // GQ.1.1 — mapRegieEventPollJson inclut description (sinon formulaire régie vide).
      polls: event.polls.map((p) => {
        const mapped = mapRegieEventPollJson(
          {
            ...p,
            articleReferenced: articleReferencedPollIds.has(String(p.id)),
            _rankingResults: rankingByPoll.get(String(p.id)) || null,
            _openTextResults:
              contributionResults.get(String(p.id))?._openTextResults || null,
            _wordCloudResults:
              contributionResults.get(String(p.id))?._wordCloudResults || null,
          },
          optionVoteCounts,
        );
        if (!scopeLive) return mapped;
        const type = String(mapped.type || "").toUpperCase();
        if (type === "RANKING") {
          mapped.voteCount = rankingCountByPoll.get(String(p.id)) || 0;
          delete mapped.rankingResults;
        } else if (type === "OPEN_TEXT" || type === "WORD_CLOUD") {
          mapped.voteCount = contributionCountByPoll.get(String(p.id)) || 0;
          delete mapped.openTextResults;
          delete mapped.wordCloudResults;
        }
        return mapped;
      }),
      landingPhotos: scopeLive
        ? []
        : (event.landingPhotos || []).map((ph) => ({
            id: ph.id,
            url: absolutizeStoredAssetUrl(ph.url),
            caption:
              typeof ph.caption === "string" && ph.caption.trim()
                ? ph.caption.trim()
                : null,
            createdAt: ph.createdAt.toISOString(),
          })),
      landingShowcasePhotos: scopeLive
        ? []
        : (event.landingShowcasePhotos || []).map((ph) =>
            mapShowcasePhotoJson(ph, {
              mediaProtectionEnabled: isMediaProtectionEnabled(event),
            }),
          ),
      landingProgramItems: scopeLive
        ? []
        : sortLandingProgramItems(event.landingProgramItems || []).map(
            (step) => ({
              id: step.id,
              timeLabel: step.timeLabel,
              title: step.title,
              sortOrder: step.sortOrder,
              createdAt: step.createdAt.toISOString(),
            }),
          ),
      aboutPartners: scopeLive
        ? []
        : (event.aboutPartners || []).map((p) =>
            mapAboutPartnerJson(p, {
              resolveMediaUrl: (u, publicId, opts) =>
                resolveDeliverableMediaUrl(
                  u,
                  publicId ||
                    (isProtectedUrlMarker(u)
                      ? String(u).replace(/^protected:\/\//, "")
                      : null),
                  {
                    mediaProtectionEnabled: isMediaProtectionEnabled(event),
                  },
                  absolutizeStoredAssetUrl,
                  opts,
                ),
            }),
          ),
    });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: "Erreur serveur." });
  }
});

/**
 * Lot A — bascule Public / Privé (ownership requis).
 * Body: { visibility: "public"|"private", confirmPublic?: true }
 * PUBLIC exige confirmPublic: true. N’impacte pas /join ni la Landing (Lot F).
 */
app.patch("/events/:eventId/visibility", requireAuth, async (req, res) => {
  try {
    const { eventId } = req.params;
    const owned = await assertEventOwnedBy(eventId, req.userId);
    if (!owned.ok) {
      return res.status(owned.status).json({ error: "Événement introuvable." });
    }
    const existing = await prisma.event.findUnique({
      where: { id: eventId },
      select: {
        id: true,
        visibility: true,
        landingEnabled: true,
        slug: true,
        title: true,
        primaryThemeId: true,
        startsAt: true,
        organizerProfileId: true,
        organizerProfile: { select: { isPublic: true } },
      },
    });
    if (!existing) {
      return res.status(404).json({ error: "Événement introuvable." });
    }
    const body = req.body ?? {};
    const validated = validateVisibilityChange({
      currentVisibility: existing.visibility,
      nextVisibility: body.visibility,
      confirmPublic: body.confirmPublic,
    });
    if (!validated.ok) {
      return res.status(validated.status).json({
        error: validated.error,
        code: validated.code || undefined,
      });
    }
    const updated =
      validated.becomingPublic || validated.becomingPrivate
        ? await prisma.event.update({
            where: { id: eventId },
            data: { visibility: validated.visibility },
            select: {
              id: true,
              slug: true,
              title: true,
              visibility: true,
              landingEnabled: true,
              primaryThemeId: true,
              startsAt: true,
              organizerProfileId: true,
              organizerProfile: { select: { isPublic: true } },
            },
          })
        : existing;
    const seo = eventLandingRobots({
      visibility: updated.visibility,
      landingEnabled: updated.landingEnabled,
    });
    return res.json({
      id: updated.id,
      slug: updated.slug,
      title: updated.title,
      ...visibilityApiFields(updated.visibility),
      landingEnabled: Boolean(updated.landingEnabled),
      seo: {
        robots: seo.robots,
        indexable: seo.index,
      },
      /** Lot D : PUBLIC + thème + startsAt + profil orga public. */
      discoverReady: isDiscoverEligible(updated),
      changed: Boolean(validated.becomingPublic || validated.becomingPrivate),
    });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: "Erreur serveur." });
  }
});

/**
 * Lot B/D / Lot 2 — métadonnées Discover (ville, startsAt, thèmes, profil orga).
 * Optionnel pour les événements privés ; requis pour figurer dans Discover.
 * Body: { city?, startsAt?, primaryThemeId?, secondaryThemeId?, organizerProfileId? }
 * Pas de snapshot À propos ici : l’instantané est appliqué uniquement à la
 * création d’événement (POST /polls). L’édition préserve about* / logo (même vides).
 */
app.patch("/events/:eventId/discover-meta", requireAuth, async (req, res) => {
  try {
    const { eventId } = req.params;
    const owned = await assertEventOwnedBy(eventId, req.userId);
    if (!owned.ok) {
      return res.status(owned.status).json({ error: "Événement introuvable." });
    }
    const existing = await prisma.event.findUnique({
      where: { id: eventId },
      select: {
        id: true,
        visibility: true,
        city: true,
        startsAt: true,
        primaryThemeId: true,
        secondaryThemeId: true,
        organizerProfileId: true,
        aboutOrganizerName: true,
        aboutBio: true,
        aboutWebsite: true,
        aboutEmail: true,
        aboutPhone: true,
        aboutSocialLinks: true,
        logoUrl: true,
        miniSiteTabAbout: true,
      },
    });
    if (!existing) {
      return res.status(404).json({ error: "Événement introuvable." });
    }
    const body = req.body ?? {};
    const hasCity = Object.prototype.hasOwnProperty.call(body, "city");
    const hasStartsAt = Object.prototype.hasOwnProperty.call(body, "startsAt");
    const hasPrimary = Object.prototype.hasOwnProperty.call(
      body,
      "primaryThemeId",
    );
    const hasSecondary = Object.prototype.hasOwnProperty.call(
      body,
      "secondaryThemeId",
    );
    const hasOrganizer = Object.prototype.hasOwnProperty.call(
      body,
      "organizerProfileId",
    );
    if (
      !hasCity &&
      !hasStartsAt &&
      !hasPrimary &&
      !hasSecondary &&
      !hasOrganizer
    ) {
      return res.status(400).json({
        error:
          "Corps attendu : au moins un de { city, startsAt, primaryThemeId, secondaryThemeId, organizerProfileId }.",
      });
    }

    /** @type {Record<string, unknown>} */
    const data = {};
    if (hasCity) {
      const city = normalizeDiscoverCity(body.city);
      if (city === undefined) {
        return res.status(400).json({ error: "city invalide." });
      }
      data.city = city;
    }
    if (hasStartsAt) {
      const startsAt = parseDiscoverStartsAt(body.startsAt);
      if (startsAt === undefined) {
        return res.status(400).json({
          error: "startsAt invalide (ISO-8601 attendu).",
        });
      }
      data.startsAt = startsAt;
    }

    const nextPrimary = hasPrimary
      ? normalizeThemeRef(body.primaryThemeId)
      : existing.primaryThemeId;
    const nextSecondary = hasSecondary
      ? normalizeThemeRef(body.secondaryThemeId)
      : existing.secondaryThemeId;
    if (hasPrimary && nextPrimary === undefined) {
      return res.status(400).json({ error: "primaryThemeId invalide." });
    }
    if (hasSecondary && nextSecondary === undefined) {
      return res.status(400).json({ error: "secondaryThemeId invalide." });
    }

    const resolveThemeId = async (ref) => {
      if (ref == null) return null;
      const hit = await prisma.theme.findFirst({
        where: {
          active: true,
          OR: [{ id: ref }, { slug: ref }],
        },
        select: { id: true },
      });
      return hit?.id ?? null;
    };

    let primaryId = existing.primaryThemeId;
    let secondaryId = existing.secondaryThemeId;
    if (hasPrimary) {
      if (nextPrimary == null) {
        primaryId = null;
      } else {
        primaryId = await resolveThemeId(nextPrimary);
        if (!primaryId) {
          return res.status(400).json({
            error: "Thème principal introuvable.",
            code: "PRIMARY_THEME_NOT_FOUND",
          });
        }
      }
      data.primaryThemeId = primaryId;
    }
    if (hasSecondary) {
      if (nextSecondary == null) {
        secondaryId = null;
      } else {
        secondaryId = await resolveThemeId(nextSecondary);
        if (!secondaryId) {
          return res.status(400).json({
            error: "Thème secondaire introuvable.",
            code: "SECONDARY_THEME_NOT_FOUND",
          });
        }
      }
      data.secondaryThemeId = secondaryId;
    }

    if (hasOrganizer) {
      const rawOrg = body.organizerProfileId;
      if (rawOrg === null || rawOrg === "") {
        data.organizerProfileId = null;
      } else if (typeof rawOrg !== "string") {
        return res.status(400).json({
          error: "organizerProfileId invalide.",
          code: "INVALID_ORGANIZER_PROFILE",
        });
      } else {
        const orgId = rawOrg.trim();
        const ownedProfile = await prisma.organizerProfile.findFirst({
          where: { id: orgId, ownerUserId: req.userId },
          select: { id: true, isPublic: true },
        });
        if (!ownedProfile) {
          return res.status(403).json({
            error: "Profil organisateur introuvable ou non autorisé.",
            code: "ORGANIZER_PROFILE_FORBIDDEN",
          });
        }
        data.organizerProfileId = ownedProfile.id;
      }
    }

    const themesCheck = validateEventThemes({
      primaryThemeId: hasPrimary ? primaryId : existing.primaryThemeId,
      secondaryThemeId: hasSecondary ? secondaryId : existing.secondaryThemeId,
      primaryExists: true,
      secondaryExists: true,
    });
    if (!themesCheck.ok) {
      return res.status(themesCheck.status).json({
        error: themesCheck.error,
        code: themesCheck.code,
      });
    }

    // Jamais de snapshot about* / logo via discover-meta (création seule : POST /polls).

    const updated = await prisma.event.update({
      where: { id: eventId },
      data,
      include: {
        primaryTheme: {
          select: { id: true, slug: true, label: true, sortOrder: true },
        },
        secondaryTheme: {
          select: { id: true, slug: true, label: true, sortOrder: true },
        },
        organizerProfile: {
          select: {
            id: true,
            slug: true,
            displayName: true,
            type: true,
            isPublic: true,
            imageUrl: true,
          },
        },
      },
    });

    return res.json({
      id: updated.id,
      slug: updated.slug,
      title: updated.title,
      ...visibilityApiFields(updated.visibility),
      city: updated.city ?? null,
      startsAt: updated.startsAt ? updated.startsAt.toISOString() : null,
      primaryTheme: updated.primaryTheme
        ? {
            id: updated.primaryTheme.id,
            slug: updated.primaryTheme.slug,
            label: updated.primaryTheme.label,
          }
        : null,
      secondaryTheme: updated.secondaryTheme
        ? {
            id: updated.secondaryTheme.id,
            slug: updated.secondaryTheme.slug,
            label: updated.secondaryTheme.label,
          }
        : null,
      organizerProfile: updated.organizerProfile
        ? {
            id: updated.organizerProfile.id,
            slug: updated.organizerProfile.slug,
            displayName: updated.organizerProfile.displayName,
            type: String(updated.organizerProfile.type || "").toLowerCase(),
            isPublic: Boolean(updated.organizerProfile.isPublic),
            imageUrl: absolutizeStoredAssetUrl(updated.organizerProfile.imageUrl),
          }
        : null,
      discoverEligible: isDiscoverEligible(updated),
    });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: "Erreur serveur." });
  }
});

/** Mise à jour titre et/ou description (régie / admin) */
const EVENT_TITLE_MAX_LEN = 200;
app.patch("/events/:eventId", requireAuth, async (req, res) => {
  try {
    const { eventId } = req.params;
    const owned = await assertEventOwnedBy(eventId, req.userId);
    if (!owned.ok) {
      return res.status(owned.status).json({ error: "Événement introuvable." });
    }
    const body = req.body ?? {};
    const hasTitle = Object.prototype.hasOwnProperty.call(body, "title");
    const hasDescription = Object.prototype.hasOwnProperty.call(
      body,
      "description",
    );
    if (!hasTitle && !hasDescription) {
      return res.status(400).json({
        error:
          "Corps attendu : au moins un des champs { title: string, description: string | null }.",
      });
    }
    const data = {};
    if (hasTitle) {
      if (typeof body.title !== "string") {
        return res.status(400).json({ error: "title doit être une chaîne." });
      }
      const t = body.title.trim();
      if (t === "") {
        return res
          .status(400)
          .json({ error: "Le titre ne peut pas être vide." });
      }
      if (t.length > EVENT_TITLE_MAX_LEN) {
        return res.status(400).json({
          error: `Titre trop long (max. ${EVENT_TITLE_MAX_LEN} caractères).`,
        });
      }
      data.title = t;
    }
    if (hasDescription) {
      const d = body.description;
      let value;
      if (d === null) {
        value = null;
      } else if (typeof d === "string") {
        const t = d.trim();
        value = t === "" ? null : t.slice(0, 2000);
      } else {
        return res
          .status(400)
          .json({ error: "description doit être une chaîne ou null." });
      }
      data.description = value;
    }
    const event = await prisma.event.update({
      where: { id: eventId },
      data,
      select: { id: true, title: true, description: true },
    });
    return res.json({
      id: event.id,
      title: event.title,
      description: event.description,
    });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: "Erreur serveur." });
  }
});

/**
 * Personnalisation salle /join (branding).
 * @param {unknown} raw
 * @returns {string | null | undefined} undefined = invalide
 */
function normalizeAssetUrlInput(raw) {
  if (raw === null) return null;
  if (typeof raw !== "string") return undefined;
  const t = raw.trim();
  if (t === "") return null;
  if (t.length > 2048) return undefined;
  if (t.startsWith("/uploads/")) return t;
  if (/^https?:\/\//i.test(t)) {
    return t;
  }
  return undefined;
}

/**
 * @param {unknown} raw
 * @returns {string | null | undefined} undefined = invalide
 */
function normalizeExternalUrlInput(raw) {
  if (raw === null) return null;
  if (typeof raw !== "string") return undefined;
  const t = raw.trim();
  if (t === "") return null;
  if (t.length > 2048) return undefined;
  try {
    const u = new URL(t);
    if (u.protocol !== "http:" && u.protocol !== "https:") return undefined;
    return u.toString();
  } catch {
    return undefined;
  }
}

app.patch("/events/:eventId/customization", requireAuth, async (req, res) => {
  try {
    const { eventId } = req.params;
    const owned = await assertEventOwnedBy(eventId, req.userId);
    if (!owned.ok) {
      return res.status(owned.status).json({ error: "Événement introuvable." });
    }
    const body = req.body ?? {};

    /** @type {Record<string, unknown>} */
    const data = {};

    if (Object.prototype.hasOwnProperty.call(body, "description")) {
      const d = body.description;
      if (d === null) {
        data.description = null;
      } else if (typeof d === "string") {
        const t = d.trim();
        data.description = t === "" ? null : t.slice(0, 2000);
      } else {
        return res.status(400).json({ error: "description invalide." });
      }
    }

    for (const key of ["logoUrl", "backgroundUrl"]) {
      if (!Object.prototype.hasOwnProperty.call(body, key)) continue;
      const v = normalizeAssetUrlInput(body[key]);
      if (v === undefined) {
        return res.status(400).json({ error: `${key} invalide.` });
      }
      data[key] = v;
    }

    if (Object.prototype.hasOwnProperty.call(body, "primaryColor")) {
      const c = body.primaryColor;
      if (c === null) {
        data.primaryColor = null;
      } else if (typeof c === "string") {
        const u = c.trim();
        if (u === "") {
          data.primaryColor = null;
        } else if (/^#[0-9A-Fa-f]{6}$/.test(u)) {
          data.primaryColor = u;
        } else {
          return res
            .status(400)
            .json({ error: "primaryColor : format #RRGGBB attendu." });
        }
      } else {
        return res.status(400).json({ error: "primaryColor invalide." });
      }
    }

    if (Object.prototype.hasOwnProperty.call(body, "roomBackgroundColor")) {
      const c = body.roomBackgroundColor;
      if (c === null) {
        data.roomBackgroundColor = null;
      } else if (typeof c === "string") {
        const u = c.trim();
        if (u === "") {
          data.roomBackgroundColor = null;
        } else if (/^#[0-9A-Fa-f]{6}$/.test(u)) {
          data.roomBackgroundColor = u;
        } else {
          return res
            .status(400)
            .json({ error: "roomBackgroundColor : format #RRGGBB attendu." });
        }
      } else {
        return res.status(400).json({ error: "roomBackgroundColor invalide." });
      }
    }

    if (Object.prototype.hasOwnProperty.call(body, "themeMode")) {
      const m = body.themeMode;
      if (m === null) {
        data.themeMode = null;
      } else if (typeof m === "string") {
        const u = m.trim().toLowerCase();
        if (u === "") {
          data.themeMode = null;
        } else if (CUSTOM_THEME_MODES.has(u)) {
          data.themeMode = u;
        } else {
          return res.status(400).json({ error: "themeMode invalide." });
        }
      } else {
        return res.status(400).json({ error: "themeMode invalide." });
      }
    }

    if (Object.prototype.hasOwnProperty.call(body, "backgroundOverlayStrength")) {
      const m = body.backgroundOverlayStrength;
      if (m === null) {
        data.backgroundOverlayStrength = null;
      } else if (typeof m === "string") {
        const u = m.trim().toLowerCase();
        if (u === "") {
          data.backgroundOverlayStrength = null;
        } else if (CUSTOM_OVERLAY.has(u)) {
          data.backgroundOverlayStrength = u;
        } else {
          return res
            .status(400)
            .json({ error: "backgroundOverlayStrength invalide." });
        }
      } else {
        return res
          .status(400)
          .json({ error: "backgroundOverlayStrength invalide." });
      }
    }

    if (Object.prototype.hasOwnProperty.call(body, "infoSectionTitle")) {
      const v = body.infoSectionTitle;
      if (v === null) {
        data.infoSectionTitle = null;
      } else if (typeof v === "string") {
        const t = v.trim();
        data.infoSectionTitle = t === "" ? null : t.slice(0, 120);
      } else {
        return res.status(400).json({ error: "infoSectionTitle invalide." });
      }
    }

    if (Object.prototype.hasOwnProperty.call(body, "infoSectionText")) {
      const v = body.infoSectionText;
      if (v === null) {
        data.infoSectionText = null;
      } else if (typeof v === "string") {
        const t = v.trim();
        data.infoSectionText = t === "" ? null : t.slice(0, 1200);
      } else {
        return res.status(400).json({ error: "infoSectionText invalide." });
      }
    }

    if (Object.prototype.hasOwnProperty.call(body, "infoPrimaryCtaLabel")) {
      const v = body.infoPrimaryCtaLabel;
      if (v === null) {
        data.infoPrimaryCtaLabel = null;
      } else if (typeof v === "string") {
        const t = v.trim();
        data.infoPrimaryCtaLabel = t === "" ? null : t.slice(0, 80);
      } else {
        return res.status(400).json({ error: "infoPrimaryCtaLabel invalide." });
      }
    }

    if (Object.prototype.hasOwnProperty.call(body, "infoSecondaryCtaLabel")) {
      const v = body.infoSecondaryCtaLabel;
      if (v === null) {
        data.infoSecondaryCtaLabel = null;
      } else if (typeof v === "string") {
        const t = v.trim();
        data.infoSecondaryCtaLabel = t === "" ? null : t.slice(0, 80);
      } else {
        return res.status(400).json({ error: "infoSecondaryCtaLabel invalide." });
      }
    }

    if (Object.prototype.hasOwnProperty.call(body, "infoPrimaryCtaUrl")) {
      const v = normalizeExternalUrlInput(body.infoPrimaryCtaUrl);
      if (v === undefined) {
        return res.status(400).json({ error: "infoPrimaryCtaUrl invalide." });
      }
      data.infoPrimaryCtaUrl = v;
    }

    if (Object.prototype.hasOwnProperty.call(body, "infoSecondaryCtaUrl")) {
      const v = normalizeExternalUrlInput(body.infoSecondaryCtaUrl);
      if (v === undefined) {
        return res.status(400).json({ error: "infoSecondaryCtaUrl invalide." });
      }
      data.infoSecondaryCtaUrl = v;
    }

    if (Object.prototype.hasOwnProperty.call(body, "infoShowOnFinished")) {
      const v = body.infoShowOnFinished;
      if (typeof v !== "boolean") {
        return res.status(400).json({ error: "infoShowOnFinished invalide." });
      }
      data.infoShowOnFinished = v;
    }

    if (Object.prototype.hasOwnProperty.call(body, "landingEnabled")) {
      if (typeof body.landingEnabled !== "boolean") {
        return res.status(400).json({ error: "landingEnabled invalide." });
      }
      data.landingEnabled = body.landingEnabled;
    }

    if (Object.prototype.hasOwnProperty.call(body, "miniSiteShowKeyStats")) {
      if (typeof body.miniSiteShowKeyStats !== "boolean") {
        return res.status(400).json({ error: "miniSiteShowKeyStats invalide." });
      }
      data.miniSiteShowKeyStats = body.miniSiteShowKeyStats;
    }

    // Lots 2–5 : Résultats + Journal + Galerie + À propos.
    for (const tabKey of [
      "miniSiteTabResults",
      "miniSiteTabJournal",
      "miniSiteTabGallery",
      "miniSiteTabAbout",
    ]) {
      if (!Object.prototype.hasOwnProperty.call(body, tabKey)) continue;
      const v = body[tabKey];
      if (typeof v !== "boolean") {
        return res.status(400).json({ error: `${tabKey} invalide.` });
      }
      if (
        v === true &&
        !MINI_SITE_AVAILABLE_OPTIONAL_FLAGS.has(tabKey)
      ) {
        return res.status(400).json({
          error: `${tabKey} : onglet non disponible dans cette version.`,
          code: "MINISITE_TAB_NOT_AVAILABLE",
        });
      }
      data[tabKey] = v === true && MINI_SITE_AVAILABLE_OPTIONAL_FLAGS.has(tabKey);
    }

    for (const keepKey of [
      "landingKeepPhotosAfter",
      "landingKeepResultsAfter",
      "landingKeepMessagesAfter",
    ]) {
      if (!Object.prototype.hasOwnProperty.call(body, keepKey)) continue;
      const v = body[keepKey];
      if (typeof v !== "boolean") {
        return res.status(400).json({ error: `${keepKey} invalide.` });
      }
      data[keepKey] = v;
    }

    if (Object.prototype.hasOwnProperty.call(body, "landingCoverUrl")) {
      const v = normalizeAssetUrlInput(body.landingCoverUrl);
      if (v === undefined) {
        return res.status(400).json({ error: "landingCoverUrl invalide." });
      }
      data.landingCoverUrl = v;
    }

    if (Object.prototype.hasOwnProperty.call(body, "landingTitle")) {
      const v = body.landingTitle;
      if (v === null) {
        data.landingTitle = null;
      } else if (typeof v === "string") {
        const t = v.trim();
        data.landingTitle = t === "" ? null : t.slice(0, 200);
      } else {
        return res.status(400).json({ error: "landingTitle invalide." });
      }
    }

    if (Object.prototype.hasOwnProperty.call(body, "landingDescription")) {
      const v = body.landingDescription;
      if (v === null) {
        data.landingDescription = null;
      } else if (typeof v === "string") {
        const t = v.trim();
        data.landingDescription = t === "" ? null : t.slice(0, 1200);
      } else {
        return res.status(400).json({ error: "landingDescription invalide." });
      }
    }

    for (const [metaKey, maxLen] of [
      ["landingEventDate", META_DATE_MAX],
      ["landingVenue", META_VENUE_MAX],
      ["landingHours", META_HOURS_MAX],
      ["landingIntroTitle", MESSAGE_TITLE_MAX],
      ["landingIntroBody", MESSAGE_BODY_MAX],
      ["landingThanksTitle", MESSAGE_TITLE_MAX],
      ["landingThanksBody", MESSAGE_BODY_MAX],
    ]) {
      if (!Object.prototype.hasOwnProperty.call(body, metaKey)) continue;
      const normalized = normalizeOptionalBoundedText(body[metaKey], maxLen);
      if (normalized === undefined) {
        return res.status(400).json({ error: `${metaKey} invalide.` });
      }
      data[metaKey] = normalized;
    }

    const needsPhotoAllowlist =
      Object.prototype.hasOwnProperty.call(body, "landingIntroPhotoIds") ||
      Object.prototype.hasOwnProperty.call(body, "landingThanksPhotoIds");
    let showcaseAllowIds = null;
    if (needsPhotoAllowlist) {
      const showcaseRows = await prisma.eventLandingShowcasePhoto.findMany({
        where: { eventId },
        select: { id: true },
      });
      showcaseAllowIds = new Set(showcaseRows.map((r) => String(r.id)));
    }
    for (const photoKey of ["landingIntroPhotoIds", "landingThanksPhotoIds"]) {
      if (!Object.prototype.hasOwnProperty.call(body, photoKey)) continue;
      const normalized = normalizeLandingMessagePhotoIds(
        body[photoKey],
        showcaseAllowIds,
      );
      if (normalized === undefined) {
        return res.status(400).json({ error: `${photoKey} invalide.` });
      }
      data[photoKey] = normalized;
    }

    // Lot 5 — À propos (saisie explicite ; jamais prérempli depuis le compte).
    if (Object.prototype.hasOwnProperty.call(body, "aboutOrganizerName")) {
      const v = normalizeAboutText(body.aboutOrganizerName, ABOUT_NAME_MAX);
      if (v === undefined) {
        return res.status(400).json({ error: "aboutOrganizerName invalide." });
      }
      data.aboutOrganizerName = v;
    }
    if (Object.prototype.hasOwnProperty.call(body, "aboutBio")) {
      const v = normalizeAboutText(body.aboutBio, ABOUT_BIO_MAX);
      if (v === undefined) {
        return res.status(400).json({ error: "aboutBio invalide." });
      }
      data.aboutBio = v;
    }
    if (Object.prototype.hasOwnProperty.call(body, "aboutWebsite")) {
      const v = normalizeAboutHttpUrl(body.aboutWebsite);
      if (v === undefined) {
        return res.status(400).json({ error: "aboutWebsite invalide." });
      }
      data.aboutWebsite = v;
    }
    if (Object.prototype.hasOwnProperty.call(body, "aboutEmail")) {
      const v = normalizeAboutEmail(body.aboutEmail);
      if (v === undefined) {
        return res.status(400).json({ error: "aboutEmail invalide." });
      }
      data.aboutEmail = v;
    }
    if (Object.prototype.hasOwnProperty.call(body, "aboutPhone")) {
      const v = normalizeAboutText(body.aboutPhone, ABOUT_PHONE_MAX);
      if (v === undefined) {
        return res.status(400).json({ error: "aboutPhone invalide." });
      }
      data.aboutPhone = v;
    }
    if (Object.prototype.hasOwnProperty.call(body, "aboutSocialLinks")) {
      const v = normalizeAboutSocialLinks(body.aboutSocialLinks);
      if (v === undefined) {
        return res.status(400).json({ error: "aboutSocialLinks invalide." });
      }
      data.aboutSocialLinks = v;
    }

    if (Object.keys(data).length === 0) {
      return res.status(400).json({ error: "Aucun champ à enregistrer." });
    }

    const event = await prisma.event.update({
      where: { id: eventId },
      data,
    });
    if (needsPhotoAllowlist) {
      await pruneUnreferencedMessageOnlyPhotos(eventId);
    }
    try {
      io.to(roomPourEvent(event.id)).emit("event:customization_updated", {
        eventId: event.id,
      });
    } catch (err) {
      console.error("event:customization_updated", err);
    }
    return res.json(eventCustomizationJson(event));
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: "Erreur serveur." });
  }
});

app.post("/events/:eventId/customization/upload", requireAuth, async (req, res) => {
  try {
    const { eventId } = req.params;
    const owned = await assertEventOwnedBy(eventId, req.userId);
    if (!owned.ok) {
      return res.status(owned.status).json({ error: "Événement introuvable." });
    }
    const kindRaw = String(req.query.kind || "").toLowerCase();
    if (
      kindRaw !== "logo" &&
      kindRaw !== "background" &&
      kindRaw !== "landing_cover"
    ) {
      return res.status(400).json({
        error:
          "Query kind=logo, kind=background ou kind=landing_cover requis.",
      });
    }

    await new Promise((resolve, reject) => {
      uploadMiddleware(req, res, (err) => {
        if (err) reject(err);
        else resolve(undefined);
      });
    });

    if (!req.file) {
      return res.status(400).json({ error: "Fichier manquant (champ file)." });
    }
    const cloudKind =
      kindRaw === "background"
        ? "background"
        : kindRaw === "landing_cover"
          ? "landing_cover"
          : "logo";
    const evMedia = await prisma.event.findUnique({
      where: { id: eventId },
      select: { mediaProtectionEnabled: true },
    });
    const uploadResult = await uploadImageBufferToCloudinary({
      buffer: req.file.buffer,
      eventId,
      kind: cloudKind,
      authenticated:
        cloudKind === "landing_cover" &&
        isMediaProtectionEnabled(evMedia || {}),
    });
    if (cloudKind === "landing_cover" && isMediaProtectionEnabled(evMedia || {})) {
      const stored = persistProtectedUploadFields(uploadResult, evMedia || {});
      await prisma.event.update({
        where: { id: eventId },
        data: { landingCoverUrl: stored.url },
      });
      return res.json({
        url: resolveDeliverableMediaUrl(
          stored.url,
          stored.cloudinaryPublicId,
          evMedia || {},
          absolutizeStoredAssetUrl,
        ),
        publicId: stored.cloudinaryPublicId,
      });
    }
    return res.json({ url: uploadResult.secureUrl, publicId: uploadResult.publicId });
  } catch (e) {
    if (e && typeof e === "object" && e.code === "LIMIT_FILE_SIZE") {
      return res.status(400).json({ error: "Fichier trop volumineux (max 5 Mo)." });
    }
    console.error(e);
    return res.status(500).json({ error: e?.message || "Upload impossible." });
  }
});

/** Ajout photo galerie landing (une image par requête, upload Cloudinary). */
app.post("/events/:eventId/landing/photos", requireAuth, async (req, res) => {
  try {
    const { eventId } = req.params;
    const owned = await assertEventOwnedBy(eventId, req.userId);
    if (!owned.ok) {
      return res.status(owned.status).json({ error: "Événement introuvable." });
    }
    await new Promise((resolve, reject) => {
      uploadMiddleware(req, res, (err) => {
        if (err) reject(err);
        else resolve(undefined);
      });
    });
    if (!req.file) {
      return res.status(400).json({ error: "Fichier manquant (champ file)." });
    }
    const count = await prisma.eventLandingPhoto.count({
      where: { eventId },
    });
    if (count >= MAX_EVENT_LANDING_PHOTOS) {
      return res.status(400).json({
        error: `Galerie limitée à ${MAX_EVENT_LANDING_PHOTOS} photos.`,
      });
    }
    const evMedia = await prisma.event.findUnique({
      where: { id: eventId },
      select: { mediaProtectionEnabled: true },
    });
    const uploadResult = await uploadImageBufferToCloudinary({
      buffer: req.file.buffer,
      eventId,
      kind: "landing_photo",
      authenticated: isMediaProtectionEnabled(evMedia || {}),
    });
    const stored = persistProtectedUploadFields(uploadResult, evMedia || {});
    const row = await prisma.eventLandingPhoto.create({
      data: {
        eventId,
        url: stored.url,
        cloudinaryPublicId: stored.cloudinaryPublicId,
      },
    });
    return res.status(201).json({
      id: row.id,
      url: resolveDeliverableMediaUrl(
        row.url,
        row.cloudinaryPublicId,
        evMedia || {},
        absolutizeStoredAssetUrl,
      ),
      caption: null,
      createdAt: row.createdAt.toISOString(),
    });
  } catch (e) {
    if (e && typeof e === "object" && e.code === "LIMIT_FILE_SIZE") {
      return res.status(400).json({ error: "Fichier trop volumineux (max 5 Mo)." });
    }
    console.error(e);
    return res.status(500).json({ error: e?.message || "Upload impossible." });
  }
});

app.patch(
  "/events/:eventId/landing/photos/:photoId",
  requireAuth,
  async (req, res) => {
    try {
      const { eventId, photoId } = req.params;
      const owned = await assertEventOwnedBy(eventId, req.userId);
      if (!owned.ok) {
        return res.status(owned.status).json({ error: "Événement introuvable." });
      }
      const pid = typeof photoId === "string" ? photoId.trim() : "";
      if (!pid) {
        return res.status(400).json({ error: "photoId invalide." });
      }
      if (!Object.prototype.hasOwnProperty.call(req.body || {}, "caption")) {
        return res.status(400).json({ error: "caption requis." });
      }
      const caption = normalizeLandingCaption(req.body.caption);
      if (caption === undefined) {
        return res
          .status(400)
          .json({ error: `caption invalide (max ${CAPTION_MAX}).` });
      }
      const existing = await prisma.eventLandingPhoto.findFirst({
        where: { id: pid, eventId },
      });
      if (!existing) {
        return res.status(404).json({ error: "Photo introuvable." });
      }
      const row = await prisma.eventLandingPhoto.update({
        where: { id: pid },
        data: { caption },
      });
      return res.json({
        id: row.id,
        url: absolutizeStoredAssetUrl(row.url),
        caption: row.caption,
        createdAt: row.createdAt.toISOString(),
      });
    } catch (e) {
      console.error(e);
      return res.status(500).json({ error: "Erreur serveur." });
    }
  },
);

app.delete(
  "/events/:eventId/landing/photos/:photoId",
  requireAuth,
  async (req, res) => {
    try {
      const { eventId, photoId } = req.params;
      const owned = await assertEventOwnedBy(eventId, req.userId);
      if (!owned.ok) {
        return res.status(owned.status).json({ error: "Événement introuvable." });
      }
      const pid = typeof photoId === "string" ? photoId.trim() : "";
      if (!pid) {
        return res.status(400).json({ error: "photoId invalide." });
      }
      const existing = await prisma.eventLandingPhoto.findFirst({
        where: { id: pid, eventId },
      });
      if (!existing) {
        return res.status(404).json({ error: "Photo introuvable." });
      }
      await prisma.eventLandingPhoto.delete({ where: { id: pid } });
      destroyLandingCloudinaryAsset(existing.cloudinaryPublicId);
      return res.json({ ok: true });
    } catch (e) {
      console.error(e);
      return res.status(500).json({ error: "Erreur serveur." });
    }
  },
);

/** Messages orga — fil landing. */
function mapLandingMessageAdminJson(m, mediaEvent) {
  return {
    id: m.id,
    title:
      typeof m.title === "string" && m.title.trim() ? m.title.trim() : null,
    body: m.body,
    imageUrl: resolveDeliverableMediaUrl(
      m.imageUrl,
      isProtectedUrlMarker(m.imageUrl)
        ? String(m.imageUrl).replace(/^protected:\/\//, "")
        : null,
      mediaEvent || {},
      absolutizeStoredAssetUrl,
    ),
    imageUrlStored:
      typeof m.imageUrl === "string" && m.imageUrl.trim()
        ? m.imageUrl.trim()
        : null,
    hidden: Boolean(m.hidden),
    createdAt: m.createdAt.toISOString(),
    updatedAt: m.updatedAt.toISOString(),
  };
}

app.get("/events/:eventId/landing/messages", requireAuth, async (req, res) => {
  try {
    const { eventId } = req.params;
    const owned = await assertEventOwnedBy(eventId, req.userId);
    if (!owned.ok) {
      return res.status(owned.status).json({ error: "Événement introuvable." });
    }
    const evMedia = await prisma.event.findUnique({
      where: { id: eventId },
      select: { mediaProtectionEnabled: true },
    });
    const rows = await prisma.eventLandingMessage.findMany({
      where: { eventId },
      orderBy: { createdAt: "desc" },
      take: 100,
    });
    return res.json({
      messages: rows.map((m) => mapLandingMessageAdminJson(m, evMedia || {})),
    });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: "Erreur serveur." });
  }
});

/** Lot 3 — upload image facultative d’une actualité (hors Moments / galerie). */
app.post(
  "/events/:eventId/landing/messages/upload-image",
  requireAuth,
  async (req, res) => {
    try {
      const { eventId } = req.params;
      const owned = await assertEventOwnedBy(eventId, req.userId);
      if (!owned.ok) {
        return res.status(owned.status).json({ error: "Événement introuvable." });
      }
      await new Promise((resolve, reject) => {
        uploadMiddleware(req, res, (err) => {
          if (err) reject(err);
          else resolve(undefined);
        });
      });
      if (!req.file) {
        return res.status(400).json({ error: "Fichier manquant (champ file)." });
      }
      const evMedia = await prisma.event.findUnique({
        where: { id: eventId },
        select: { mediaProtectionEnabled: true },
      });
      const uploadResult = await uploadImageBufferToCloudinary({
        buffer: req.file.buffer,
        eventId,
        kind: "landing_message_photo",
        authenticated: isMediaProtectionEnabled(evMedia || {}),
      });
      const stored = persistProtectedUploadFields(uploadResult, evMedia || {});
      return res.status(201).json({
        url: resolveDeliverableMediaUrl(
          stored.url,
          stored.cloudinaryPublicId,
          evMedia || {},
          absolutizeStoredAssetUrl,
        ),
        imageUrl: stored.url,
        publicId: stored.cloudinaryPublicId,
      });
    } catch (e) {
      if (e && typeof e === "object" && e.code === "LIMIT_FILE_SIZE") {
        return res
          .status(400)
          .json({ error: "Fichier trop volumineux (max 5 Mo)." });
      }
      console.error(e);
      return res.status(500).json({ error: e?.message || "Upload impossible." });
    }
  },
);

app.post("/events/:eventId/landing/messages", requireAuth, async (req, res) => {
  try {
    const { eventId } = req.params;
    const owned = await assertEventOwnedBy(eventId, req.userId);
    if (!owned.ok) {
      return res.status(owned.status).json({ error: "Événement introuvable." });
    }
    const raw = req.body?.body;
    if (typeof raw !== "string") {
      return res.status(400).json({ error: "Message invalide." });
    }
    const body = raw.trim().slice(0, JOURNAL_BODY_MAX);
    if (!body) {
      return res.status(400).json({ error: "Message vide." });
    }
    let title = null;
    if (Object.prototype.hasOwnProperty.call(req.body || {}, "title")) {
      const t = normalizeJournalTitleInput(req.body.title);
      if (t === undefined) {
        return res.status(400).json({ error: "Titre invalide." });
      }
      title = t;
    }
    let imageUrl = null;
    if (Object.prototype.hasOwnProperty.call(req.body || {}, "imageUrl")) {
      const img = normalizeJournalImageUrlInput(req.body.imageUrl);
      if (img === undefined) {
        return res.status(400).json({ error: "Image invalide." });
      }
      imageUrl = img;
    }
    const row = await prisma.eventLandingMessage.create({
      data: {
        eventId,
        title,
        body,
        imageUrl,
        createdByUserId: req.userId || null,
      },
    });
    const evMedia = await prisma.event.findUnique({
      where: { id: eventId },
      select: { mediaProtectionEnabled: true },
    });
    return res.status(201).json(mapLandingMessageAdminJson(row, evMedia || {}));
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: "Erreur serveur." });
  }
});

app.patch(
  "/events/:eventId/landing/messages/:messageId",
  requireAuth,
  async (req, res) => {
    try {
      const { eventId, messageId } = req.params;
      const owned = await assertEventOwnedBy(eventId, req.userId);
      if (!owned.ok) {
        return res.status(owned.status).json({ error: "Événement introuvable." });
      }
      const mid = typeof messageId === "string" ? messageId.trim() : "";
      if (!mid) {
        return res.status(400).json({ error: "messageId invalide." });
      }
      const existing = await prisma.eventLandingMessage.findFirst({
        where: { id: mid, eventId },
      });
      if (!existing) {
        return res.status(404).json({ error: "Message introuvable." });
      }
      /** @type {Record<string, unknown>} */
      const data = {};
      if (Object.prototype.hasOwnProperty.call(req.body || {}, "hidden")) {
        if (typeof req.body.hidden !== "boolean") {
          return res.status(400).json({ error: "hidden invalide." });
        }
        data.hidden = req.body.hidden;
      }
      if (Object.prototype.hasOwnProperty.call(req.body || {}, "body")) {
        if (typeof req.body.body !== "string") {
          return res.status(400).json({ error: "Message invalide." });
        }
        const t = req.body.body.trim().slice(0, JOURNAL_BODY_MAX);
        if (!t) return res.status(400).json({ error: "Message vide." });
        data.body = t;
      }
      if (Object.prototype.hasOwnProperty.call(req.body || {}, "title")) {
        const t = normalizeJournalTitleInput(req.body.title);
        if (t === undefined) {
          return res.status(400).json({ error: "Titre invalide." });
        }
        data.title = t;
      }
      if (Object.prototype.hasOwnProperty.call(req.body || {}, "imageUrl")) {
        const img = normalizeJournalImageUrlInput(req.body.imageUrl);
        if (img === undefined) {
          return res.status(400).json({ error: "Image invalide." });
        }
        data.imageUrl = img;
      }
      if (Object.keys(data).length === 0) {
        return res.status(400).json({ error: "Rien à mettre à jour." });
      }
      const row = await prisma.eventLandingMessage.update({
        where: { id: mid },
        data,
      });
      const evMedia = await prisma.event.findUnique({
        where: { id: eventId },
        select: { mediaProtectionEnabled: true },
      });
      return res.json(mapLandingMessageAdminJson(row, evMedia || {}));
    } catch (e) {
      console.error(e);
      return res.status(500).json({ error: "Erreur serveur." });
    }
  },
);

app.delete(
  "/events/:eventId/landing/messages/:messageId",
  requireAuth,
  async (req, res) => {
    try {
      const { eventId, messageId } = req.params;
      const owned = await assertEventOwnedBy(eventId, req.userId);
      if (!owned.ok) {
        return res.status(owned.status).json({ error: "Événement introuvable." });
      }
      const mid = typeof messageId === "string" ? messageId.trim() : "";
      if (!mid) {
        return res.status(400).json({ error: "messageId invalide." });
      }
      const existing = await prisma.eventLandingMessage.findFirst({
        where: { id: mid, eventId },
      });
      if (!existing) {
        return res.status(404).json({ error: "Message introuvable." });
      }
      await prisma.eventLandingMessage.delete({ where: { id: mid } });
      return res.json({ ok: true });
    } catch (e) {
      console.error(e);
      return res.status(500).json({ error: "Erreur serveur." });
    }
  },
);

/**
 * Lot 1 Articles — projection admin (cover signée si protection médias).
 * @param {object} row
 * @param {{ mediaProtectionEnabled?: boolean }} evMedia
 * @param {{ includeBodyDoc?: boolean }} [opts]
 */
function mapEventArticleAdminResponse(row, evMedia, opts = {}) {
  return mapArticleAdminJson(row, {
    includeBodyDoc: opts.includeBodyDoc !== false,
    resolveMediaUrl: (u, publicId) =>
      resolveDeliverableMediaUrl(
        u,
        publicId ||
          (isProtectedUrlMarker(u)
            ? String(u).replace(/^protected:\/\//, "")
            : null),
        evMedia || {},
        absolutizeStoredAssetUrl,
      ),
  });
}

/** Liste admin des articles (sans bodyDoc — chargé au détail). */
app.get("/events/:eventId/articles", requireAuth, async (req, res) => {
  try {
    const { eventId } = req.params;
    const owned = await assertEventOwnedBy(eventId, req.userId);
    if (!owned.ok) {
      return res.status(owned.status).json({ error: "Événement introuvable." });
    }
    const ev = await prisma.event.findUnique({
      where: { id: eventId },
      select: { mediaProtectionEnabled: true, articleLimit: true },
    });
    if (!ev) {
      return res.status(404).json({ error: "Événement introuvable." });
    }
    const [rows, used] = await Promise.all([
      prisma.eventArticle.findMany({
        where: { eventId },
        orderBy: [{ updatedAt: "desc" }, { id: "desc" }],
        take: 200,
        select: ADMIN_ARTICLE_LIST_SELECT,
      }),
      prisma.eventArticle.count({ where: { eventId } }),
    ]);
    const limit = resolveArticleLimit(ev);
    return res.json({
      articles: rows.map((r) =>
        mapEventArticleAdminResponse(r, ev, { includeBodyDoc: false }),
      ),
      articleLimit: limit,
      articleUsed: used,
      articleRemaining: Math.max(0, limit - used),
    });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: "Erreur serveur." });
  }
});

/** Détail admin (y compris brouillons / masqués — aperçu privé orga). */
app.get("/events/:eventId/articles/:articleId", requireAuth, async (req, res) => {
  try {
    const { eventId, articleId } = req.params;
    const owned = await assertEventOwnedBy(eventId, req.userId);
    if (!owned.ok) {
      return res.status(owned.status).json({ error: "Événement introuvable." });
    }
    const aid = typeof articleId === "string" ? articleId.trim() : "";
    if (!aid) {
      return res.status(400).json({ error: "articleId invalide." });
    }
    const ev = await prisma.event.findUnique({
      where: { id: eventId },
      select: { mediaProtectionEnabled: true, articleLimit: true },
    });
    if (!ev) {
      return res.status(404).json({ error: "Événement introuvable." });
    }
    const row = await prisma.eventArticle.findFirst({
      where: { id: aid, eventId },
    });
    if (!row) {
      return res.status(404).json({
        error: "Article introuvable.",
        code: "ARTICLE_NOT_FOUND",
      });
    }
    return res.json({
      article: mapEventArticleAdminResponse(row, ev, { includeBodyDoc: true }),
      articleLimit: resolveArticleLimit(ev),
    });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: "Erreur serveur." });
  }
});

/**
 * V1.2 Lot 2 correctif — agrégats réels pour aperçu privé organisateur.
 * Même pipeline que le public (`resolvePublicArticleResults`), auth propriétaire.
 * Indépendant de miniSiteTabResults. Aucune donnée Lead/CRM.
 *
 * Query :
 * - `pollIds=a,b,c` (prioritaire, éditeur live / bodyDoc non sauvé)
 * - sinon bodyDoc de `articleId` si fourni dans le path articles/:id/results
 */
async function handleAdminArticleResults(req, res, opts = {}) {
  try {
    const { eventId } = req.params;
    const owned = await assertEventOwnedBy(eventId, req.userId);
    if (!owned.ok) {
      return res.status(owned.status).json({ error: "Événement introuvable." });
    }
    const event = await prisma.event.findUnique({
      where: { id: eventId },
      select: {
        id: true,
        liveState: true,
        isLocked: true,
        isLiveConsumed: true,
        landingKeepResultsAfter: true,
        consultationMode: true,
        selfServiceSelectedPollIds: true,
      },
    });
    if (!event) {
      return res.status(404).json({ error: "Événement introuvable." });
    }

    /** @type {unknown} */
    let bodyDoc = null;
    const pollIdsRaw =
      typeof req.query.pollIds === "string" ? req.query.pollIds : "";
    const fromQuery = pollIdsRaw
      .split(",")
      .map((x) => normalizeArticleQuestionPollId(x))
      .filter(Boolean);
    if (fromQuery.length > 0) {
      bodyDoc = {
        type: "doc",
        content: fromQuery.map((pollId) => ({
          type: ARTICLE_RESULT_NODE,
          attrs: { pollId },
        })),
      };
    } else if (opts.fromArticleId) {
      const aid =
        typeof req.params.articleId === "string"
          ? req.params.articleId.trim()
          : "";
      if (!aid) {
        return res.status(400).json({ error: "articleId invalide." });
      }
      const row = await prisma.eventArticle.findFirst({
        where: { id: aid, eventId },
        select: { bodyDoc: true },
      });
      if (!row) {
        return res.status(404).json({
          error: "Article introuvable.",
          code: "ARTICLE_NOT_FOUND",
        });
      }
      bodyDoc = row.bodyDoc;
    } else {
      return res.status(400).json({
        error: "pollIds ou articleId requis.",
        code: "ARTICLE_RESULTS_INPUT",
      });
    }

    const resolved = await resolvePublicArticleResults(prisma, event, bodyDoc);
    return res.json({
      articleResults: resolved.resultsByPollId,
      pollIds: collectArticleResultPollIds(bodyDoc),
    });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: "Erreur serveur." });
  }
}

app.get(
  "/events/:eventId/articles/:articleId/results",
  requireAuth,
  (req, res) => handleAdminArticleResults(req, res, { fromArticleId: true }),
);

app.get("/events/:eventId/article-results", requireAuth, (req, res) =>
  handleAdminArticleResults(req, res, { fromArticleId: false }),
);

/** Création brouillon — quota FOR UPDATE (anti-course). */
app.post("/events/:eventId/articles", requireAuth, async (req, res) => {
  try {
    const { eventId } = req.params;
    const owned = await assertEventOwnedBy(eventId, req.userId);
    if (!owned.ok) {
      return res.status(owned.status).json({ error: "Événement introuvable." });
    }
    const title = normalizeArticleTitleInput(req.body?.title);
    if (title === undefined) {
      return res.status(400).json({
        error: `Titre obligatoire (max ${ARTICLE_TITLE_MAX} caractères).`,
        code: "ARTICLE_TITLE_INVALID",
      });
    }
    let dek = null;
    if (Object.prototype.hasOwnProperty.call(req.body || {}, "dek")) {
      const d = normalizeArticleDekInput(req.body.dek);
      if (d === undefined) {
        return res.status(400).json({ error: "Chapô invalide.", code: "ARTICLE_DEK_INVALID" });
      }
      dek = d;
    }
    const bodyIn = Object.prototype.hasOwnProperty.call(req.body || {}, "bodyDoc")
      ? req.body.bodyDoc
      : null;
    const body = sanitizeArticleBodyDoc(bodyIn);
    if (!body.ok) {
      return res.status(400).json({
        error: body.error,
        code: body.code || "ARTICLE_BODY_INVALID",
      });
    }
    const resultPollIds = Array.isArray(body.resultPollIds)
      ? body.resultPollIds
      : [];
    if (
      Object.prototype.hasOwnProperty.call(req.body || {}, "coverUrl") ||
      Object.prototype.hasOwnProperty.call(
        req.body || {},
        "coverCloudinaryPublicId",
      )
    ) {
      return res.status(400).json({
        error:
          "Couverture : créez d’abord le brouillon, puis POST …/articles/:id/cover.",
        code: "ARTICLE_COVER_USE_UPLOAD",
      });
    }

    try {
      const row = await prisma.$transaction(async (tx) => {
        await tx.$executeRaw`SELECT 1 FROM "Event" WHERE "id" = ${eventId} FOR UPDATE`;
        const ev = await tx.event.findUnique({
          where: { id: eventId },
          select: { articleLimit: true, mediaProtectionEnabled: true },
        });
        if (!ev) {
          const err = new Error("Événement introuvable.");
          err.status = 404;
          throw err;
        }
        const limit = resolveArticleLimit(ev);
        const used = await tx.eventArticle.count({ where: { eventId } });
        if (!canCreateArticle(used, limit)) {
          const err = new Error(
            `Quota articles atteint (${used}/${limit}). Supprimez un article pour libérer une place.`,
          );
          err.status = 400;
          err.code = "ARTICLE_LIMIT";
          err.articleLimit = limit;
          err.articleUsed = used;
          throw err;
        }
        const questionGate = await assertArticleQuestionPollsForEvent(
          tx,
          eventId,
          body.questionPollIds || [],
        );
        if (!questionGate.ok) {
          const err = new Error(questionGate.error);
          err.status = 400;
          err.code = questionGate.code || "ARTICLE_QUESTION_INVALID";
          throw err;
        }
        if (resultPollIds.length > 0) {
          const evGate = await tx.event.findUnique({
            where: { id: eventId },
            select: { liveState: true, isLocked: true },
          });
          if (!canInsertArticleResults(evGate)) {
            const err = new Error(
              "Les blocs résultats sont réservés aux événements réels définitivement terminés.",
            );
            err.status = 403;
            err.code = "ARTICLE_RESULT_LOCKED";
            throw err;
          }
          const resultGate = await assertArticleResultPollsForEvent(
            tx,
            eventId,
            resultPollIds,
          );
          if (!resultGate.ok) {
            const err = new Error(resultGate.error);
            err.status = 400;
            err.code = resultGate.code || "ARTICLE_RESULT_INVALID";
            throw err;
          }
        }
        return tx.eventArticle.create({
          data: {
            eventId,
            title,
            dek,
            bodyDoc: body.bodyDoc,
            bodyText: body.bodyText,
            status: ARTICLE_STATUS.DRAFT,
            createdByUserId: req.userId || null,
          },
        });
      });
      const evMedia = await prisma.event.findUnique({
        where: { id: eventId },
        select: { mediaProtectionEnabled: true, articleLimit: true },
      });
      return res.status(201).json({
        article: mapEventArticleAdminResponse(row, evMedia || {}, {
          includeBodyDoc: true,
        }),
        articleLimit: resolveArticleLimit(evMedia || {}),
      });
    } catch (inner) {
      if (inner && typeof inner === "object" && inner.code === "ARTICLE_LIMIT") {
        return res.status(400).json({
          error: inner.message,
          code: "ARTICLE_LIMIT",
          articleLimit: inner.articleLimit ?? DEFAULT_ARTICLE_LIMIT,
          articleUsed: inner.articleUsed ?? null,
        });
      }
      if (inner && typeof inner === "object" && inner.status === 404) {
        return res.status(404).json({ error: "Événement introuvable." });
      }
      if (
        inner &&
        typeof inner === "object" &&
        (inner.status === 400 || inner.status === 403) &&
        inner.code
      ) {
        return res.status(inner.status).json({
          error: inner.message,
          code: inner.code,
        });
      }
      throw inner;
    }
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: "Erreur serveur." });
  }
});

/** Modification contenu / couverture (tous statuts). */
app.patch(
  "/events/:eventId/articles/:articleId",
  requireAuth,
  async (req, res) => {
    try {
      const { eventId, articleId } = req.params;
      const owned = await assertEventOwnedBy(eventId, req.userId);
      if (!owned.ok) {
        return res.status(owned.status).json({ error: "Événement introuvable." });
      }
      const aid = typeof articleId === "string" ? articleId.trim() : "";
      if (!aid) {
        return res.status(400).json({ error: "articleId invalide." });
      }
      const existing = await prisma.eventArticle.findFirst({
        where: { id: aid, eventId },
      });
      if (!existing) {
        return res.status(404).json({
          error: "Article introuvable.",
          code: "ARTICLE_NOT_FOUND",
        });
      }
      /** @type {Record<string, unknown>} */
      const data = {};
      if (Object.prototype.hasOwnProperty.call(req.body || {}, "title")) {
        const t = normalizeArticleTitleInput(req.body.title);
        if (t === undefined) {
          return res.status(400).json({
            error: `Titre obligatoire (max ${ARTICLE_TITLE_MAX} caractères).`,
            code: "ARTICLE_TITLE_INVALID",
          });
        }
        data.title = t;
      }
      if (Object.prototype.hasOwnProperty.call(req.body || {}, "dek")) {
        const d = normalizeArticleDekInput(req.body.dek);
        if (d === undefined) {
          return res.status(400).json({ error: "Chapô invalide.", code: "ARTICLE_DEK_INVALID" });
        }
        data.dek = d;
      }
      let sanitizedBody = null;
      if (Object.prototype.hasOwnProperty.call(req.body || {}, "bodyDoc")) {
        const body = sanitizeArticleBodyDoc(req.body.bodyDoc);
        if (!body.ok) {
          return res.status(400).json({
            error: body.error,
            code: body.code || "ARTICLE_BODY_INVALID",
          });
        }
        sanitizedBody = body;
      }
      // Couverture : clear uniquement via PATCH ; upload/replace via POST …/cover.
      const clearingCover =
        Object.prototype.hasOwnProperty.call(req.body || {}, "coverUrl") &&
        (req.body.coverUrl === null ||
          (typeof req.body.coverUrl === "string" &&
            req.body.coverUrl.trim() === "")) &&
        (!Object.prototype.hasOwnProperty.call(
          req.body || {},
          "coverCloudinaryPublicId",
        ) ||
          req.body.coverCloudinaryPublicId === null ||
          (typeof req.body.coverCloudinaryPublicId === "string" &&
            req.body.coverCloudinaryPublicId.trim() === ""));
      let previousCoverPublicId = null;
      if (clearingCover) {
        data.coverUrl = null;
        data.coverCloudinaryPublicId = null;
        previousCoverPublicId = existing.coverCloudinaryPublicId || null;
      } else if (
        Object.prototype.hasOwnProperty.call(req.body || {}, "coverUrl") ||
        Object.prototype.hasOwnProperty.call(
          req.body || {},
          "coverCloudinaryPublicId",
        )
      ) {
        return res.status(400).json({
          error:
            "Couverture : utilisez POST/DELETE …/cover (pas d’URL ou publicId arbitraires).",
          code: "ARTICLE_COVER_USE_UPLOAD",
        });
      }
      if (Object.keys(data).length === 0 && !sanitizedBody) {
        return res.status(400).json({ error: "Rien à mettre à jour." });
      }
      let row;
      if (sanitizedBody) {
        try {
          row = await prisma.$transaction(async (tx) => {
            await tx.$executeRaw`SELECT 1 FROM "Event" WHERE "id" = ${eventId} FOR UPDATE`;
            await tx.$queryRaw`SELECT "id" FROM "EventArticle" WHERE "id" = ${aid} AND "eventId" = ${eventId} FOR UPDATE`;
            const locked = await tx.eventArticle.findFirst({
              where: { id: aid, eventId },
              select: { id: true, bodyDoc: true },
            });
            if (!locked) {
              const err = new Error("Article introuvable.");
              err.status = 404;
              err.code = "ARTICLE_NOT_FOUND";
              throw err;
            }
            const questionGate = await assertArticleQuestionPollsForEvent(
              tx,
              eventId,
              sanitizedBody.questionPollIds || [],
              {
                retainedOrphanPollIds: collectArticleQuestionPollIds(
                  locked.bodyDoc,
                ),
              },
            );
            if (!questionGate.ok) {
              const err = new Error(questionGate.error);
              err.status = 400;
              err.code = questionGate.code || "ARTICLE_QUESTION_INVALID";
              throw err;
            }
            const resultPollIds = Array.isArray(sanitizedBody.resultPollIds)
              ? sanitizedBody.resultPollIds
              : [];
            if (resultPollIds.length > 0) {
              const evGate = await tx.event.findUnique({
                where: { id: eventId },
                select: { liveState: true, isLocked: true },
              });
              if (!canInsertArticleResults(evGate)) {
                const err = new Error(
                  "Les blocs résultats sont réservés aux événements réels définitivement terminés.",
                );
                err.status = 403;
                err.code = "ARTICLE_RESULT_LOCKED";
                throw err;
              }
              const resultGate = await assertArticleResultPollsForEvent(
                tx,
                eventId,
                resultPollIds,
                {
                  retainedOrphanPollIds: collectArticleResultPollIds(
                    locked.bodyDoc,
                  ),
                },
              );
              if (!resultGate.ok) {
                const err = new Error(resultGate.error);
                err.status = 400;
                err.code = resultGate.code || "ARTICLE_RESULT_INVALID";
                throw err;
              }
            }
            return tx.eventArticle.update({
              where: { id: aid },
              data: {
                ...data,
                bodyDoc: sanitizedBody.bodyDoc,
                bodyText: sanitizedBody.bodyText,
              },
            });
          });
        } catch (inner) {
          if (inner && typeof inner === "object" && inner.status === 404) {
            return res.status(404).json({
              error: "Article introuvable.",
              code: "ARTICLE_NOT_FOUND",
            });
          }
          if (
            inner &&
            typeof inner === "object" &&
            (inner.status === 400 || inner.status === 403) &&
            inner.code
          ) {
            return res.status(inner.status).json({
              error: inner.message,
              code: inner.code,
            });
          }
          throw inner;
        }
      } else {
        row = await prisma.eventArticle.update({
          where: { id: aid },
          data,
        });
      }
      if (previousCoverPublicId) {
        destroyLandingCloudinaryAsset(previousCoverPublicId);
      }
      const evMedia = await prisma.event.findUnique({
        where: { id: eventId },
        select: { mediaProtectionEnabled: true, articleLimit: true },
      });
      return res.json({
        article: mapEventArticleAdminResponse(row, evMedia || {}, {
          includeBodyDoc: true,
        }),
        articleLimit: resolveArticleLimit(evMedia || {}),
      });
    } catch (e) {
      console.error(e);
      return res.status(500).json({ error: "Erreur serveur." });
    }
  },
);

/**
 * Publication / republication.
 * Pose publishedAt uniquement à la première publication.
 */
app.post(
  "/events/:eventId/articles/:articleId/publish",
  requireAuth,
  async (req, res) => {
    try {
      const { eventId, articleId } = req.params;
      const owned = await assertEventOwnedBy(eventId, req.userId);
      if (!owned.ok) {
        return res.status(owned.status).json({ error: "Événement introuvable." });
      }
      const aid = typeof articleId === "string" ? articleId.trim() : "";
      if (!aid) {
        return res.status(400).json({ error: "articleId invalide." });
      }
      const existing = await prisma.eventArticle.findFirst({
        where: { id: aid, eventId },
      });
      if (!existing) {
        return res.status(404).json({
          error: "Article introuvable.",
          code: "ARTICLE_NOT_FOUND",
        });
      }
      if (existing.status === ARTICLE_STATUS.PUBLISHED) {
        const evMedia = await prisma.event.findUnique({
          where: { id: eventId },
          select: { mediaProtectionEnabled: true, articleLimit: true },
        });
        return res.json({
          article: mapEventArticleAdminResponse(existing, evMedia || {}, {
            includeBodyDoc: true,
          }),
          articleLimit: resolveArticleLimit(evMedia || {}),
        });
      }
      const titleOk =
        typeof existing.title === "string" && existing.title.trim().length > 0;
      if (!titleOk) {
        return res.status(400).json({
          error: "Titre obligatoire avant publication.",
          code: "ARTICLE_TITLE_INVALID",
        });
      }
      const pub = nextPublishFields(existing);
      const row = await prisma.eventArticle.update({
        where: { id: aid },
        data: pub,
      });
      const evMedia = await prisma.event.findUnique({
        where: { id: eventId },
        select: { mediaProtectionEnabled: true, articleLimit: true },
      });
      return res.json({
        article: mapEventArticleAdminResponse(row, evMedia || {}, {
          includeBodyDoc: true,
        }),
        articleLimit: resolveArticleLimit(evMedia || {}),
      });
    } catch (e) {
      console.error(e);
      return res.status(500).json({ error: "Erreur serveur." });
    }
  },
);

/** Masquage — conserve publishedAt. */
app.post(
  "/events/:eventId/articles/:articleId/hide",
  requireAuth,
  async (req, res) => {
    try {
      const { eventId, articleId } = req.params;
      const owned = await assertEventOwnedBy(eventId, req.userId);
      if (!owned.ok) {
        return res.status(owned.status).json({ error: "Événement introuvable." });
      }
      const aid = typeof articleId === "string" ? articleId.trim() : "";
      if (!aid) {
        return res.status(400).json({ error: "articleId invalide." });
      }
      const existing = await prisma.eventArticle.findFirst({
        where: { id: aid, eventId },
      });
      if (!existing) {
        return res.status(404).json({
          error: "Article introuvable.",
          code: "ARTICLE_NOT_FOUND",
        });
      }
      if (existing.status === ARTICLE_STATUS.HIDDEN) {
        const evMedia = await prisma.event.findUnique({
          where: { id: eventId },
          select: { mediaProtectionEnabled: true, articleLimit: true },
        });
        return res.json({
          article: mapEventArticleAdminResponse(existing, evMedia || {}, {
            includeBodyDoc: true,
          }),
          articleLimit: resolveArticleLimit(evMedia || {}),
        });
      }
      const row = await prisma.eventArticle.update({
        where: { id: aid },
        data: nextHideFields(),
      });
      const evMedia = await prisma.event.findUnique({
        where: { id: eventId },
        select: { mediaProtectionEnabled: true, articleLimit: true },
      });
      return res.json({
        article: mapEventArticleAdminResponse(row, evMedia || {}, {
          includeBodyDoc: true,
        }),
        articleLimit: resolveArticleLimit(evMedia || {}),
      });
    } catch (e) {
      console.error(e);
      return res.status(500).json({ error: "Erreur serveur." });
    }
  },
);

/** Suppression définitive — libère une place de quota ; destroy couverture. */
app.delete(
  "/events/:eventId/articles/:articleId",
  requireAuth,
  async (req, res) => {
    try {
      const { eventId, articleId } = req.params;
      const owned = await assertEventOwnedBy(eventId, req.userId);
      if (!owned.ok) {
        return res.status(owned.status).json({ error: "Événement introuvable." });
      }
      const aid = typeof articleId === "string" ? articleId.trim() : "";
      if (!aid) {
        return res.status(400).json({ error: "articleId invalide." });
      }
      const existing = await prisma.eventArticle.findFirst({
        where: { id: aid, eventId },
      });
      if (!existing) {
        return res.status(404).json({
          error: "Article introuvable.",
          code: "ARTICLE_NOT_FOUND",
        });
      }
      await prisma.eventArticle.delete({ where: { id: aid } });
      destroyLandingCloudinaryAsset(existing.coverCloudinaryPublicId);
      const ev = await prisma.event.findUnique({
        where: { id: eventId },
        select: { articleLimit: true },
      });
      const used = await prisma.eventArticle.count({ where: { eventId } });
      const limit = resolveArticleLimit(ev || {});
      return res.json({
        ok: true,
        articleLimit: limit,
        articleUsed: used,
        articleRemaining: Math.max(0, limit - used),
      });
    } catch (e) {
      console.error(e);
      return res.status(500).json({ error: "Erreur serveur." });
    }
  },
);

/**
 * Lot 2 — upload / remplacement couverture article.
 * Persiste publicId ; détruit l’ancienne couverture seulement après succès DB.
 * En cas d’échec DB, détruit le nouvel upload (anti-orphelin).
 */
app.post(
  "/events/:eventId/articles/:articleId/cover",
  requireAuth,
  async (req, res) => {
    try {
      const { eventId, articleId } = req.params;
      const owned = await assertEventOwnedBy(eventId, req.userId);
      if (!owned.ok) {
        return res.status(owned.status).json({ error: "Événement introuvable." });
      }
      const aid = typeof articleId === "string" ? articleId.trim() : "";
      if (!aid) {
        return res.status(400).json({ error: "articleId invalide." });
      }
      const existing = await prisma.eventArticle.findFirst({
        where: { id: aid, eventId },
      });
      if (!existing) {
        return res.status(404).json({
          error: "Article introuvable.",
          code: "ARTICLE_NOT_FOUND",
        });
      }
      await new Promise((resolve, reject) => {
        uploadMiddleware(req, res, (err) => {
          if (err) reject(err);
          else resolve(undefined);
        });
      });
      if (!req.file) {
        return res.status(400).json({ error: "Fichier manquant (champ file)." });
      }
      const evMedia = await prisma.event.findUnique({
        where: { id: eventId },
        select: { mediaProtectionEnabled: true, articleLimit: true },
      });
      if (!evMedia) {
        return res.status(404).json({ error: "Événement introuvable." });
      }
      const uploadResult = await uploadImageBufferToCloudinary({
        buffer: req.file.buffer,
        eventId,
        kind: "article_cover",
        authenticated: isMediaProtectionEnabled(evMedia),
      });
      if (
        !articleCoverPublicIdBelongsToEvent(uploadResult.publicId, eventId)
      ) {
        destroyLandingCloudinaryAsset(uploadResult.publicId);
        return res.status(500).json({
          error: "PublicId couverture hors périmètre événement.",
          code: "ARTICLE_COVER_OWNERSHIP",
        });
      }
      const stored = persistProtectedUploadFields(uploadResult, evMedia);
      const previousCoverPublicId = existing.coverCloudinaryPublicId || null;
      try {
        const row = await prisma.eventArticle.update({
          where: { id: aid },
          data: {
            coverUrl: stored.url,
            coverCloudinaryPublicId: stored.cloudinaryPublicId,
          },
        });
        if (
          previousCoverPublicId &&
          previousCoverPublicId !== stored.cloudinaryPublicId
        ) {
          destroyLandingCloudinaryAsset(previousCoverPublicId);
        }
        return res.status(201).json({
          article: mapEventArticleAdminResponse(row, evMedia, {
            includeBodyDoc: true,
          }),
          articleLimit: resolveArticleLimit(evMedia),
        });
      } catch (inner) {
        destroyLandingCloudinaryAsset(stored.cloudinaryPublicId);
        throw inner;
      }
    } catch (e) {
      if (e && typeof e === "object" && e.code === "LIMIT_FILE_SIZE") {
        return res
          .status(400)
          .json({ error: "Fichier trop volumineux (max 5 Mo)." });
      }
      console.error(e);
      return res.status(500).json({ error: e?.message || "Upload impossible." });
    }
  },
);

/** Lot 2 — suppression couverture (conserve l’article). */
app.delete(
  "/events/:eventId/articles/:articleId/cover",
  requireAuth,
  async (req, res) => {
    try {
      const { eventId, articleId } = req.params;
      const owned = await assertEventOwnedBy(eventId, req.userId);
      if (!owned.ok) {
        return res.status(owned.status).json({ error: "Événement introuvable." });
      }
      const aid = typeof articleId === "string" ? articleId.trim() : "";
      if (!aid) {
        return res.status(400).json({ error: "articleId invalide." });
      }
      const existing = await prisma.eventArticle.findFirst({
        where: { id: aid, eventId },
      });
      if (!existing) {
        return res.status(404).json({
          error: "Article introuvable.",
          code: "ARTICLE_NOT_FOUND",
        });
      }
      const previousCoverPublicId = existing.coverCloudinaryPublicId || null;
      const row = await prisma.eventArticle.update({
        where: { id: aid },
        data: { coverUrl: null, coverCloudinaryPublicId: null },
      });
      if (previousCoverPublicId) {
        destroyLandingCloudinaryAsset(previousCoverPublicId);
      }
      const evMedia = await prisma.event.findUnique({
        where: { id: eventId },
        select: { mediaProtectionEnabled: true, articleLimit: true },
      });
      return res.json({
        article: mapEventArticleAdminResponse(row, evMedia || {}, {
          includeBodyDoc: true,
        }),
        articleLimit: resolveArticleLimit(evMedia || {}),
      });
    } catch (e) {
      console.error(e);
      return res.status(500).json({ error: "Erreur serveur." });
    }
  },
);

/** Masquer / réafficher un résultat question dans le fil landing. */
app.patch(
  "/events/:eventId/polls/:pollId/landing-result",
  requireAuth,
  async (req, res) => {
    try {
      const { eventId, pollId } = req.params;
      const owned = await assertEventOwnedBy(eventId, req.userId);
      if (!owned.ok) {
        return res.status(owned.status).json({ error: "Événement introuvable." });
      }
      const pid = typeof pollId === "string" ? pollId.trim() : "";
      if (!pid) return res.status(400).json({ error: "pollId invalide." });
      if (typeof req.body?.hidden !== "boolean") {
        return res.status(400).json({ error: "hidden invalide." });
      }
      const poll = await prisma.poll.findFirst({
        where: { id: pid, eventId },
        select: { id: true, status: true, landingResultHidden: true },
      });
      if (!poll) {
        return res.status(404).json({ error: "Question introuvable." });
      }
      const row = await prisma.poll.update({
        where: { id: pid },
        data: { landingResultHidden: req.body.hidden },
        select: {
          id: true,
          landingResultHidden: true,
          question: true,
          title: true,
          status: true,
        },
      });
      return res.json({
        id: row.id,
        landingResultHidden: Boolean(row.landingResultHidden),
        status: row.status,
        question:
          (row.question && row.question.trim()) ||
          (row.title && row.title.trim()) ||
          "Question",
      });
    } catch (e) {
      console.error(e);
      return res.status(500).json({ error: "Erreur serveur." });
    }
  },
);

/** Like / unlike Moment (anonyme via visitorKey). */
app.post(
  "/events/slug/:slug/landing/photos/:photoId/like",
  landingLikeLimiter,
  async (req, res) => {
    try {
      const slug =
        typeof req.params.slug === "string" ? req.params.slug.trim() : "";
      const photoId =
        typeof req.params.photoId === "string" ? req.params.photoId.trim() : "";
      const visitorKey =
        typeof req.body?.visitorKey === "string"
          ? req.body.visitorKey.trim().slice(0, 80)
          : "";
      if (!slug || !photoId || !visitorKey) {
        return res.status(400).json({ error: "Paramètres invalides." });
      }
      const event = await prisma.event.findUnique({
        where: { slug },
        select: {
          id: true,
          landingEnabled: true,
          inviteEnabled: true,
          userId: true,
        },
      });
      if (!event || !event.landingEnabled) {
        return res.status(404).json({ error: "Landing introuvable." });
      }
      const access = await resolveLandingSouvenirAccess(event, req);
      if (!access.allowed) {
        return res.status(401).json({
          error: "Souvenirs protégés — invitation requise.",
          code: "INVITE_REQUIRED",
        });
      }
      const photo = await prisma.eventLandingPhoto.findFirst({
        where: { id: photoId, eventId: event.id, hidden: false },
        select: { id: true },
      });
      if (!photo) {
        return res.status(404).json({ error: "Photo introuvable." });
      }
      await prisma.eventLandingPhotoLike.upsert({
        where: {
          photoId_visitorKey: { photoId, visitorKey },
        },
        create: { photoId, visitorKey },
        update: {},
      });
      const likeCount = await prisma.eventLandingPhotoLike.count({
        where: { photoId },
      });
      return res.json({ ok: true, liked: true, likeCount });
    } catch (e) {
      console.error(e);
      return res.status(500).json({ error: "Erreur serveur." });
    }
  },
);

app.delete(
  "/events/slug/:slug/landing/photos/:photoId/like",
  landingLikeLimiter,
  async (req, res) => {
    try {
      const slug =
        typeof req.params.slug === "string" ? req.params.slug.trim() : "";
      const photoId =
        typeof req.params.photoId === "string" ? req.params.photoId.trim() : "";
      const visitorKey =
        typeof req.body?.visitorKey === "string"
          ? req.body.visitorKey.trim().slice(0, 80)
          : typeof req.query.visitorKey === "string"
            ? req.query.visitorKey.trim().slice(0, 80)
            : "";
      if (!slug || !photoId || !visitorKey) {
        return res.status(400).json({ error: "Paramètres invalides." });
      }
      const event = await prisma.event.findUnique({
        where: { slug },
        select: {
          id: true,
          landingEnabled: true,
          inviteEnabled: true,
          userId: true,
        },
      });
      if (!event || !event.landingEnabled) {
        return res.status(404).json({ error: "Landing introuvable." });
      }
      const access = await resolveLandingSouvenirAccess(event, req);
      if (!access.allowed) {
        return res.status(401).json({
          error: "Souvenirs protégés — invitation requise.",
          code: "INVITE_REQUIRED",
        });
      }
      const photo = await prisma.eventLandingPhoto.findFirst({
        where: { id: photoId, eventId: event.id, hidden: false },
        select: { id: true },
      });
      if (!photo) {
        return res.status(404).json({ error: "Photo introuvable." });
      }
      await prisma.eventLandingPhotoLike.deleteMany({
        where: { photoId, visitorKey },
      });
      const likeCount = await prisma.eventLandingPhotoLike.count({
        where: { photoId },
      });
      return res.json({ ok: true, liked: false, likeCount });
    } catch (e) {
      console.error(e);
      return res.status(500).json({ error: "Erreur serveur." });
    }
  },
);

/**
 * Galerie mini-site (EventLandingShowcasePhoto showInGallery=true).
 * Limite produit = Event.galleryPhotoLimit (défaut 10) ; FOR UPDATE anti-course.
 */
app.post("/events/:eventId/landing/showcase-photos", requireAuth, async (req, res) => {
  try {
    const { eventId } = req.params;
    const owned = await assertEventOwnedBy(eventId, req.userId);
    if (!owned.ok) {
      return res.status(owned.status).json({ error: "Événement introuvable." });
    }
    await new Promise((resolve, reject) => {
      uploadMiddleware(req, res, (err) => {
        if (err) reject(err);
        else resolve(undefined);
      });
    });
    if (!req.file) {
      return res.status(400).json({ error: "Fichier manquant (champ file)." });
    }
    const evMedia = await prisma.event.findUnique({
      where: { id: eventId },
      select: {
        mediaProtectionEnabled: true,
        galleryPhotoLimit: true,
      },
    });
    if (!evMedia) {
      return res.status(404).json({ error: "Événement introuvable." });
    }
    const galleryLimit = resolveGalleryPhotoLimit(evMedia);
    const uploadResult = await uploadImageBufferToCloudinary({
      buffer: req.file.buffer,
      eventId,
      kind: "landing_showcase_photo",
      authenticated: isMediaProtectionEnabled(evMedia),
    });
    const stored = persistProtectedUploadFields(uploadResult, evMedia);
    try {
      const row = await prisma.$transaction(async (tx) => {
        await tx.$executeRaw`SELECT 1 FROM "Event" WHERE "id" = ${eventId} FOR UPDATE`;
        const count = await tx.eventLandingShowcasePhoto.count({
          where: { eventId, showInGallery: true },
        });
        if (count >= galleryLimit || count >= MAX_EVENT_LANDING_SHOWCASE_PHOTOS) {
          const err = new Error(
            `Galerie limitée à ${galleryLimit} photos (${count} déjà utilisées).`,
          );
          err.status = 400;
          err.code = "GALLERY_LIMIT";
          throw err;
        }
        const maxSort = await tx.eventLandingShowcasePhoto.aggregate({
          where: { eventId, showInGallery: true },
          _max: { sortOrder: true },
        });
        const sortOrder =
          typeof maxSort._max.sortOrder === "number"
            ? maxSort._max.sortOrder + 1
            : count;
        return tx.eventLandingShowcasePhoto.create({
          data: {
            eventId,
            url: stored.url,
            cloudinaryPublicId: stored.cloudinaryPublicId,
            showInGallery: true,
            sortOrder,
          },
        });
      });
      return res.status(201).json({
        ...mapShowcasePhotoJson(row, evMedia),
        galleryPhotoLimit: galleryLimit,
      });
    } catch (inner) {
      void destroyCloudinaryByPublicId(stored.cloudinaryPublicId);
      if (inner && typeof inner === "object" && inner.code === "GALLERY_LIMIT") {
        return res.status(400).json({
          error: inner.message,
          code: "GALLERY_LIMIT",
          galleryPhotoLimit: galleryLimit,
        });
      }
      throw inner;
    }
  } catch (e) {
    if (e && typeof e === "object" && e.code === "LIMIT_FILE_SIZE") {
      return res.status(400).json({ error: "Fichier trop volumineux (max 5 Mo)." });
    }
    console.error(e);
    return res.status(500).json({ error: e?.message || "Upload impossible." });
  }
});

/**
 * Upload direct dans un message (intro|thanks) — hors galerie événement.
 * Associe immédiatement la photo au message (sans dupliquer en galerie).
 */
app.post("/events/:eventId/landing/message-photos", requireAuth, async (req, res) => {
  try {
    const { eventId } = req.params;
    const owned = await assertEventOwnedBy(eventId, req.userId);
    if (!owned.ok) {
      return res.status(owned.status).json({ error: "Événement introuvable." });
    }
    const attachRaw = String(req.query.attach || "").toLowerCase().trim();
    if (attachRaw !== "intro" && attachRaw !== "thanks") {
      return res.status(400).json({
        error: "Query attach=intro ou attach=thanks requis.",
      });
    }
    const photoKey =
      attachRaw === "intro" ? "landingIntroPhotoIds" : "landingThanksPhotoIds";

    await new Promise((resolve, reject) => {
      uploadMiddleware(req, res, (err) => {
        if (err) reject(err);
        else resolve(undefined);
      });
    });
    if (!req.file) {
      return res.status(400).json({ error: "Fichier manquant (champ file)." });
    }

    const event = await prisma.event.findUnique({
      where: { id: eventId },
      select: {
        landingIntroPhotoIds: true,
        landingThanksPhotoIds: true,
        mediaProtectionEnabled: true,
      },
    });
    if (!event) {
      return res.status(404).json({ error: "Événement introuvable." });
    }
    const currentIds = parseStoredLandingPhotoIds(event[photoKey]);
    if (currentIds.length >= MESSAGE_PHOTOS_MAX) {
      return res.status(400).json({
        error: `Maximum ${MESSAGE_PHOTOS_MAX} photos par message.`,
      });
    }

    const uploadResult = await uploadImageBufferToCloudinary({
      buffer: req.file.buffer,
      eventId,
      kind: "landing_message_photo",
      authenticated: isMediaProtectionEnabled(event),
    });
    const stored = persistProtectedUploadFields(uploadResult, event);
    const row = await prisma.eventLandingShowcasePhoto.create({
      data: {
        eventId,
        url: stored.url,
        cloudinaryPublicId: stored.cloudinaryPublicId,
        showInGallery: false,
      },
    });
    const nextIds = [...currentIds, row.id];
    const updated = await prisma.event.update({
      where: { id: eventId },
      data: { [photoKey]: nextIds },
      select: {
        landingIntroPhotoIds: true,
        landingThanksPhotoIds: true,
      },
    });
    try {
      io.to(roomPourEvent(eventId)).emit("event:customization_updated", {
        eventId,
      });
    } catch (err) {
      console.error("event:customization_updated", err);
    }
    return res.status(201).json({
      photo: mapShowcasePhotoJson(row, event),
      landingIntroPhotoIds: parseStoredLandingPhotoIds(
        updated.landingIntroPhotoIds,
      ),
      landingThanksPhotoIds: parseStoredLandingPhotoIds(
        updated.landingThanksPhotoIds,
      ),
    });
  } catch (e) {
    if (e && typeof e === "object" && e.code === "LIMIT_FILE_SIZE") {
      return res.status(400).json({ error: "Fichier trop volumineux (max 5 Mo)." });
    }
    console.error(e);
    return res.status(500).json({ error: e?.message || "Upload impossible." });
  }
});

app.patch(
  "/events/:eventId/landing/showcase-photos/:photoId",
  requireAuth,
  async (req, res) => {
    try {
      const { eventId, photoId } = req.params;
      const owned = await assertEventOwnedBy(eventId, req.userId);
      if (!owned.ok) {
        return res.status(owned.status).json({ error: "Événement introuvable." });
      }
      const pid = typeof photoId === "string" ? photoId.trim() : "";
      if (!pid) {
        return res.status(400).json({ error: "photoId invalide." });
      }
      if (!Object.prototype.hasOwnProperty.call(req.body || {}, "caption")) {
        return res.status(400).json({ error: "caption requis." });
      }
      const caption = normalizeLandingCaption(req.body.caption);
      if (caption === undefined) {
        return res
          .status(400)
          .json({ error: `caption invalide (max ${CAPTION_MAX}).` });
      }
      const existing = await prisma.eventLandingShowcasePhoto.findFirst({
        where: { id: pid, eventId },
      });
      if (!existing) {
        return res.status(404).json({ error: "Photo introuvable." });
      }
      const row = await prisma.eventLandingShowcasePhoto.update({
        where: { id: pid },
        data: { caption },
      });
      const evMedia = await prisma.event.findUnique({
        where: { id: eventId },
        select: { mediaProtectionEnabled: true },
      });
      return res.json(
        mapShowcasePhotoJson(row, {
          mediaProtectionEnabled: isMediaProtectionEnabled(evMedia || {}),
        }),
      );
    } catch (e) {
      console.error(e);
      return res.status(500).json({ error: "Erreur serveur." });
    }
  },
);

app.delete(
  "/events/:eventId/landing/showcase-photos/:photoId",
  requireAuth,
  async (req, res) => {
    try {
      const { eventId, photoId } = req.params;
      const owned = await assertEventOwnedBy(eventId, req.userId);
      if (!owned.ok) {
        return res.status(owned.status).json({ error: "Événement introuvable." });
      }
      const pid = typeof photoId === "string" ? photoId.trim() : "";
      if (!pid) {
        return res.status(400).json({ error: "photoId invalide." });
      }
      const existing = await prisma.eventLandingShowcasePhoto.findFirst({
        where: { id: pid, eventId },
      });
      if (!existing) {
        return res.status(404).json({ error: "Photo introuvable." });
      }
      // Retrait galerie / suppression explicite : détache des messages sans
      // laisser d'IDs orphelins, puis supprime le fichier (action volontaire).
      await scrubPhotoIdFromEventMessages(eventId, pid);
      await prisma.eventLandingShowcasePhoto.delete({ where: { id: pid } });
      void destroyCloudinaryByPublicId(existing.cloudinaryPublicId);
      return res.json({ ok: true });
    } catch (e) {
      console.error(e);
      return res.status(500).json({ error: "Erreur serveur." });
    }
  },
);

/** Réordonnancement Galerie (photos showInGallery=true uniquement). */
app.put(
  "/events/:eventId/landing/showcase-photos/reorder",
  requireAuth,
  async (req, res) => {
    try {
      const { eventId } = req.params;
      const owned = await assertEventOwnedBy(eventId, req.userId);
      if (!owned.ok) {
        return res.status(owned.status).json({ error: "Événement introuvable." });
      }
      const orderedIds = Array.isArray(req.body?.orderedIds)
        ? req.body.orderedIds
            .map((id) => String(id || "").trim())
            .filter(Boolean)
        : null;
      if (!orderedIds || orderedIds.length === 0) {
        return res.status(400).json({ error: "orderedIds invalide." });
      }
      const existing = await prisma.eventLandingShowcasePhoto.findMany({
        where: { eventId, showInGallery: true },
        select: { id: true },
      });
      if (existing.length !== orderedIds.length) {
        return res.status(400).json({
          error: "La liste d’ordre doit contenir toutes les photos de la galerie.",
        });
      }
      const existingSet = new Set(existing.map((row) => row.id));
      const seen = new Set();
      for (const id of orderedIds) {
        if (!existingSet.has(id) || seen.has(id)) {
          return res.status(400).json({ error: "orderedIds incohérent." });
        }
        seen.add(id);
      }
      await prisma.$transaction(
        orderedIds.map((id, index) =>
          prisma.eventLandingShowcasePhoto.update({
            where: { id },
            data: { sortOrder: index },
          }),
        ),
      );
      const evMedia = await prisma.event.findUnique({
        where: { id: eventId },
        select: { mediaProtectionEnabled: true },
      });
      const rows = await prisma.eventLandingShowcasePhoto.findMany({
        where: { eventId, showInGallery: true },
        orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
      });
      return res.json({
        photos: rows.map((row) =>
          mapShowcasePhotoJson(row, {
            mediaProtectionEnabled: isMediaProtectionEnabled(evMedia || {}),
          }),
        ),
      });
    } catch (e) {
      console.error(e);
      return res.status(500).json({ error: "Erreur serveur." });
    }
  },
);

/** Programme Landing — CRUD orga. */
app.get("/events/:eventId/landing/program", requireAuth, async (req, res) => {
  try {
    const { eventId } = req.params;
    const owned = await assertEventOwnedBy(eventId, req.userId);
    if (!owned.ok) {
      return res.status(owned.status).json({ error: "Événement introuvable." });
    }
    const rows = await prisma.eventLandingProgramItem.findMany({
      where: { eventId },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    });
    return res.json({
      items: sortLandingProgramItems(rows).map((step) => ({
        id: step.id,
        timeLabel: step.timeLabel,
        title: step.title,
        sortOrder: step.sortOrder,
        createdAt: step.createdAt.toISOString(),
        updatedAt: step.updatedAt.toISOString(),
      })),
    });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: "Erreur serveur." });
  }
});

app.post("/events/:eventId/landing/program", requireAuth, async (req, res) => {
  try {
    const { eventId } = req.params;
    const owned = await assertEventOwnedBy(eventId, req.userId);
    if (!owned.ok) {
      return res.status(owned.status).json({ error: "Événement introuvable." });
    }
    const count = await prisma.eventLandingProgramItem.count({
      where: { eventId },
    });
    if (count >= PROGRAM_MAX_ITEMS) {
      return res.status(400).json({
        error: `Programme limité à ${PROGRAM_MAX_ITEMS} étapes.`,
      });
    }
    const timeLabel = Object.prototype.hasOwnProperty.call(
      req.body || {},
      "timeLabel",
    )
      ? normalizeProgramTimeLabelInput(req.body.timeLabel)
      : "";
    if (timeLabel === undefined) {
      return res.status(400).json({ error: "timeLabel invalide." });
    }
    const title = normalizeOptionalBoundedText(
      req.body?.title,
      PROGRAM_TITLE_MAX,
    );
    if (title === undefined || title === null || !isValidProgramTitle(title)) {
      return res.status(400).json({ error: "title invalide." });
    }
    const maxSort = await prisma.eventLandingProgramItem.aggregate({
      where: { eventId },
      _max: { sortOrder: true },
    });
    const sortOrder =
      typeof maxSort._max.sortOrder === "number"
        ? maxSort._max.sortOrder + 1
        : 0;
    const row = await prisma.eventLandingProgramItem.create({
      data: { eventId, timeLabel, title, sortOrder },
    });
    return res.status(201).json({
      id: row.id,
      timeLabel: row.timeLabel,
      title: row.title,
      sortOrder: row.sortOrder,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: "Erreur serveur." });
  }
});

app.post(
  "/events/:eventId/landing/program/bulk",
  requireAuth,
  async (req, res) => {
    try {
      const { eventId } = req.params;
      const owned = await assertEventOwnedBy(eventId, req.userId);
      if (!owned.ok) {
        return res.status(owned.status).json({ error: "Événement introuvable." });
      }
      const rawItems = Array.isArray(req.body?.items) ? req.body.items : null;
      if (!rawItems || rawItems.length === 0) {
        return res.status(400).json({ error: "Aucune étape à ajouter." });
      }
      if (rawItems.length > PROGRAM_MAX_ITEMS) {
        return res.status(400).json({
          error: `Programme limité à ${PROGRAM_MAX_ITEMS} étapes.`,
        });
      }
      /** @type {Array<{ timeLabel: string; title: string }>} */
      const prepared = [];
      for (const item of rawItems) {
        const timeLabel = Object.prototype.hasOwnProperty.call(
          item || {},
          "timeLabel",
        )
          ? normalizeProgramTimeLabelInput(item.timeLabel)
          : "";
        if (timeLabel === undefined) {
          return res.status(400).json({
            error: "Lot invalide : timeLabel invalide.",
            code: "PROGRAM_BULK_INVALID",
          });
        }
        const title = normalizeOptionalBoundedText(
          item?.title,
          PROGRAM_TITLE_MAX,
        );
        if (
          title === undefined ||
          title === null ||
          !isValidProgramTitle(title)
        ) {
          return res.status(400).json({
            error: "Lot invalide : title invalide.",
            code: "PROGRAM_BULK_INVALID",
          });
        }
        prepared.push({ timeLabel, title });
      }
      const count = await prisma.eventLandingProgramItem.count({
        where: { eventId },
      });
      const remaining = PROGRAM_MAX_ITEMS - count;
      if (prepared.length > remaining) {
        return res.status(400).json({
          error: `Places insuffisantes : ${remaining} disponible(s), ${prepared.length} demandée(s). Limite ${PROGRAM_MAX_ITEMS}.`,
          remaining,
          requested: prepared.length,
          limit: PROGRAM_MAX_ITEMS,
        });
      }
      const maxSort = await prisma.eventLandingProgramItem.aggregate({
        where: { eventId },
        _max: { sortOrder: true },
      });
      let nextSort =
        typeof maxSort._max.sortOrder === "number"
          ? maxSort._max.sortOrder + 1
          : 0;
      const created = await prisma.$transaction(
        prepared.map((item) => {
          const sortOrder = nextSort;
          nextSort += 1;
          return prisma.eventLandingProgramItem.create({
            data: {
              eventId,
              timeLabel: item.timeLabel,
              title: item.title,
              sortOrder,
            },
          });
        }),
      );
      return res.status(201).json({
        items: created.map((row) => ({
          id: row.id,
          timeLabel: row.timeLabel,
          title: row.title,
          sortOrder: row.sortOrder,
          createdAt: row.createdAt.toISOString(),
          updatedAt: row.updatedAt.toISOString(),
        })),
      });
    } catch (e) {
      console.error(e);
      return res.status(500).json({ error: "Erreur serveur." });
    }
  },
);

app.put(
  "/events/:eventId/landing/program/reorder",
  requireAuth,
  async (req, res) => {
    try {
      const { eventId } = req.params;
      const owned = await assertEventOwnedBy(eventId, req.userId);
      if (!owned.ok) {
        return res.status(owned.status).json({ error: "Événement introuvable." });
      }
      const orderedIds = Array.isArray(req.body?.orderedIds)
        ? req.body.orderedIds.map((id) => String(id || "").trim()).filter(Boolean)
        : null;
      if (!orderedIds || orderedIds.length === 0) {
        return res.status(400).json({ error: "orderedIds invalide." });
      }
      const existing = await prisma.eventLandingProgramItem.findMany({
        where: { eventId },
        select: { id: true },
      });
      if (existing.length !== orderedIds.length) {
        return res.status(400).json({
          error: "La liste d’ordre doit contenir toutes les étapes.",
        });
      }
      const existingSet = new Set(existing.map((row) => row.id));
      const seen = new Set();
      for (const id of orderedIds) {
        if (!existingSet.has(id) || seen.has(id)) {
          return res.status(400).json({ error: "orderedIds incohérent." });
        }
        seen.add(id);
      }
      await prisma.$transaction(
        orderedIds.map((id, index) =>
          prisma.eventLandingProgramItem.update({
            where: { id },
            data: { sortOrder: index },
          }),
        ),
      );
      const rows = await prisma.eventLandingProgramItem.findMany({
        where: { eventId },
      });
      return res.json({
        items: sortLandingProgramItems(rows).map((step) => ({
          id: step.id,
          timeLabel: step.timeLabel,
          title: step.title,
          sortOrder: step.sortOrder,
          createdAt: step.createdAt.toISOString(),
          updatedAt: step.updatedAt.toISOString(),
        })),
      });
    } catch (e) {
      console.error(e);
      return res.status(500).json({ error: "Erreur serveur." });
    }
  },
);

app.patch(
  "/events/:eventId/landing/program/:itemId",
  requireAuth,
  async (req, res) => {
    try {
      const { eventId, itemId } = req.params;
      const owned = await assertEventOwnedBy(eventId, req.userId);
      if (!owned.ok) {
        return res.status(owned.status).json({ error: "Événement introuvable." });
      }
      const id = typeof itemId === "string" ? itemId.trim() : "";
      if (!id) {
        return res.status(400).json({ error: "itemId invalide." });
      }
      const existing = await prisma.eventLandingProgramItem.findFirst({
        where: { id, eventId },
      });
      if (!existing) {
        return res.status(404).json({ error: "Étape introuvable." });
      }
      /** @type {{ timeLabel?: string; title?: string }} */
      const data = {};
      if (Object.prototype.hasOwnProperty.call(req.body || {}, "timeLabel")) {
        const timeLabel = normalizeProgramTimeLabelInput(req.body.timeLabel);
        if (timeLabel === undefined) {
          return res.status(400).json({ error: "timeLabel invalide." });
        }
        // Heure facultative : null/"" → chaîne vide. Pas de re-tri auto.
        data.timeLabel = timeLabel;
      }
      if (Object.prototype.hasOwnProperty.call(req.body || {}, "title")) {
        const title = normalizeOptionalBoundedText(
          req.body.title,
          PROGRAM_TITLE_MAX,
        );
        if (
          title === undefined ||
          title === null ||
          !isValidProgramTitle(title)
        ) {
          return res.status(400).json({ error: "title invalide." });
        }
        data.title = title;
      }
      if (Object.keys(data).length === 0) {
        return res.status(400).json({ error: "Aucun champ à enregistrer." });
      }
      const row = await prisma.eventLandingProgramItem.update({
        where: { id },
        data,
      });
      return res.json({
        id: row.id,
        timeLabel: row.timeLabel,
        title: row.title,
        sortOrder: row.sortOrder,
        createdAt: row.createdAt.toISOString(),
        updatedAt: row.updatedAt.toISOString(),
      });
    } catch (e) {
      console.error(e);
      return res.status(500).json({ error: "Erreur serveur." });
    }
  },
);

app.delete(
  "/events/:eventId/landing/program/:itemId",
  requireAuth,
  async (req, res) => {
    try {
      const { eventId, itemId } = req.params;
      const owned = await assertEventOwnedBy(eventId, req.userId);
      if (!owned.ok) {
        return res.status(owned.status).json({ error: "Événement introuvable." });
      }
      const id = typeof itemId === "string" ? itemId.trim() : "";
      if (!id) {
        return res.status(400).json({ error: "itemId invalide." });
      }
      const existing = await prisma.eventLandingProgramItem.findFirst({
        where: { id, eventId },
      });
      if (!existing) {
        return res.status(404).json({ error: "Étape introuvable." });
      }
      await prisma.eventLandingProgramItem.delete({ where: { id } });
      return res.json({ ok: true });
    } catch (e) {
      console.error(e);
      return res.status(500).json({ error: "Erreur serveur." });
    }
  },
);

/**
 * @param {object} event
 * @param {object} partner
 */
function mapAboutPartnerAdminJson(event, partner) {
  const mediaEvent = {
    mediaProtectionEnabled: isMediaProtectionEnabled(event),
  };
  return mapAboutPartnerJson(partner, {
    resolveMediaUrl: (u, publicId, opts) =>
      resolveDeliverableMediaUrl(
        u,
        publicId ||
          (isProtectedUrlMarker(u)
            ? String(u).replace(/^protected:\/\//, "")
            : null),
        mediaEvent,
        absolutizeStoredAssetUrl,
        opts || {},
      ),
  });
}

/** Lot 5 — partenaires admin (CRUD, max 5). */
app.get(
  "/events/:eventId/landing/about/partners",
  requireAuth,
  async (req, res) => {
    try {
      const { eventId } = req.params;
      const owned = await assertEventOwnedBy(eventId, req.userId);
      if (!owned.ok) {
        return res.status(owned.status).json({ error: "Événement introuvable." });
      }
      const event = await prisma.event.findUnique({
        where: { id: eventId },
        select: { id: true, mediaProtectionEnabled: true },
      });
      if (!event) {
        return res.status(404).json({ error: "Événement introuvable." });
      }
      const rows = await prisma.eventAboutPartner.findMany({
        where: { eventId },
        orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
      });
      return res.json({
        limit: MAX_ABOUT_PARTNERS,
        used: rows.length,
        items: rows.map((p) => mapAboutPartnerAdminJson(event, p)),
      });
    } catch (e) {
      console.error(e);
      return res.status(500).json({ error: "Erreur serveur." });
    }
  },
);

app.post(
  "/events/:eventId/landing/about/partners",
  requireAuth,
  async (req, res) => {
    try {
      const { eventId } = req.params;
      const owned = await assertEventOwnedBy(eventId, req.userId);
      if (!owned.ok) {
        return res.status(owned.status).json({ error: "Événement introuvable." });
      }
      const event = await prisma.event.findUnique({
        where: { id: eventId },
        select: { id: true, mediaProtectionEnabled: true },
      });
      if (!event) {
        return res.status(404).json({ error: "Événement introuvable." });
      }
      const count = await prisma.eventAboutPartner.count({ where: { eventId } });
      if (count >= MAX_ABOUT_PARTNERS) {
        return res.status(400).json({
          error: `Partenaires limités à ${MAX_ABOUT_PARTNERS}.`,
          code: "ABOUT_PARTNER_LIMIT",
        });
      }
      const name = normalizeAboutText(
        req.body?.name,
        ABOUT_PARTNER_NAME_MAX,
      );
      if (name === undefined || name === null) {
        return res.status(400).json({ error: "name invalide." });
      }
      const linkUrl = Object.prototype.hasOwnProperty.call(
        req.body || {},
        "linkUrl",
      )
        ? normalizeAboutHttpUrl(req.body.linkUrl)
        : null;
      if (linkUrl === undefined) {
        return res.status(400).json({ error: "linkUrl invalide." });
      }
      const sortOrder = count;
      const row = await prisma.eventAboutPartner.create({
        data: {
          eventId,
          name,
          linkUrl,
          sortOrder,
        },
      });
      return res.status(201).json(mapAboutPartnerAdminJson(event, row));
    } catch (e) {
      console.error(e);
      return res.status(500).json({ error: "Erreur serveur." });
    }
  },
);

app.patch(
  "/events/:eventId/landing/about/partners/:partnerId",
  requireAuth,
  async (req, res) => {
    try {
      const { eventId, partnerId } = req.params;
      const owned = await assertEventOwnedBy(eventId, req.userId);
      if (!owned.ok) {
        return res.status(owned.status).json({ error: "Événement introuvable." });
      }
      const id = typeof partnerId === "string" ? partnerId.trim() : "";
      if (!id) {
        return res.status(400).json({ error: "partnerId invalide." });
      }
      const event = await prisma.event.findUnique({
        where: { id: eventId },
        select: { id: true, mediaProtectionEnabled: true },
      });
      if (!event) {
        return res.status(404).json({ error: "Événement introuvable." });
      }
      const existing = await prisma.eventAboutPartner.findFirst({
        where: { id, eventId },
      });
      if (!existing) {
        return res.status(404).json({ error: "Partenaire introuvable." });
      }
      /** @type {Record<string, unknown>} */
      const data = {};
      if (Object.prototype.hasOwnProperty.call(req.body || {}, "name")) {
        const name = normalizeAboutText(
          req.body.name,
          ABOUT_PARTNER_NAME_MAX,
        );
        if (name === undefined || name === null) {
          return res.status(400).json({ error: "name invalide." });
        }
        data.name = name;
      }
      if (Object.prototype.hasOwnProperty.call(req.body || {}, "linkUrl")) {
        const linkUrl = normalizeAboutHttpUrl(req.body.linkUrl);
        if (linkUrl === undefined) {
          return res.status(400).json({ error: "linkUrl invalide." });
        }
        data.linkUrl = linkUrl;
      }
      if (Object.prototype.hasOwnProperty.call(req.body || {}, "sortOrder")) {
        const n = Number(req.body.sortOrder);
        if (!Number.isFinite(n) || n < 0 || n > 99) {
          return res.status(400).json({ error: "sortOrder invalide." });
        }
        data.sortOrder = Math.floor(n);
      }
      if (Object.keys(data).length === 0) {
        return res.status(400).json({ error: "Aucun champ à enregistrer." });
      }
      const row = await prisma.eventAboutPartner.update({
        where: { id },
        data,
      });
      return res.json(mapAboutPartnerAdminJson(event, row));
    } catch (e) {
      console.error(e);
      return res.status(500).json({ error: "Erreur serveur." });
    }
  },
);

app.delete(
  "/events/:eventId/landing/about/partners/:partnerId",
  requireAuth,
  async (req, res) => {
    try {
      const { eventId, partnerId } = req.params;
      const owned = await assertEventOwnedBy(eventId, req.userId);
      if (!owned.ok) {
        return res.status(owned.status).json({ error: "Événement introuvable." });
      }
      const id = typeof partnerId === "string" ? partnerId.trim() : "";
      if (!id) {
        return res.status(400).json({ error: "partnerId invalide." });
      }
      const existing = await prisma.eventAboutPartner.findFirst({
        where: { id, eventId },
      });
      if (!existing) {
        return res.status(404).json({ error: "Partenaire introuvable." });
      }
      await prisma.eventAboutPartner.delete({ where: { id } });
      if (existing.cloudinaryPublicId) {
        destroyLandingCloudinaryAsset(existing.cloudinaryPublicId);
      }
      return res.json({ ok: true });
    } catch (e) {
      console.error(e);
      return res.status(500).json({ error: "Erreur serveur." });
    }
  },
);

app.post(
  "/events/:eventId/landing/about/partners/:partnerId/logo",
  requireAuth,
  async (req, res) => {
    try {
      const { eventId, partnerId } = req.params;
      const owned = await assertEventOwnedBy(eventId, req.userId);
      if (!owned.ok) {
        return res.status(owned.status).json({ error: "Événement introuvable." });
      }
      const id = typeof partnerId === "string" ? partnerId.trim() : "";
      if (!id) {
        return res.status(400).json({ error: "partnerId invalide." });
      }
      const existing = await prisma.eventAboutPartner.findFirst({
        where: { id, eventId },
      });
      if (!existing) {
        return res.status(404).json({ error: "Partenaire introuvable." });
      }
      await new Promise((resolve, reject) => {
        uploadMiddleware(req, res, (err) => {
          if (err) reject(err);
          else resolve(undefined);
        });
      });
      if (!req.file) {
        return res.status(400).json({ error: "Fichier manquant (champ file)." });
      }
      const evMedia = await prisma.event.findUnique({
        where: { id: eventId },
        select: { mediaProtectionEnabled: true },
      });
      const uploadResult = await uploadImageBufferToCloudinary({
        buffer: req.file.buffer,
        eventId,
        kind: "about_partner_logo",
        authenticated: isMediaProtectionEnabled(evMedia || {}),
      });
      const stored = persistProtectedUploadFields(uploadResult, evMedia || {});
      const prevPublicId = existing.cloudinaryPublicId;
      const row = await prisma.eventAboutPartner.update({
        where: { id },
        data: {
          logoUrl: stored.url,
          cloudinaryPublicId: stored.cloudinaryPublicId,
        },
      });
      if (prevPublicId && prevPublicId !== stored.cloudinaryPublicId) {
        destroyLandingCloudinaryAsset(prevPublicId);
      }
      return res.json(mapAboutPartnerAdminJson(evMedia || {}, row));
    } catch (e) {
      if (e && typeof e === "object" && e.code === "LIMIT_FILE_SIZE") {
        return res
          .status(400)
          .json({ error: "Fichier trop volumineux (max 5 Mo)." });
      }
      console.error(e);
      return res.status(500).json({ error: e?.message || "Upload impossible." });
    }
  },
);

/** Chrono question (auto-fermeture du vote quand remainingSec atteint 0) */
app.post("/events/:eventId/question-timer", requireAuth, async (req, res) => {
  const { eventId } = req.params;
  const body = req.body ?? {};
  const action =
    typeof body.action === "string" ? body.action.trim().toLowerCase() : "";
  const totalSecBrut = body.totalSec;

  try {
    const owned = await assertEventOwnedBy(eventId, req.userId);
    if (!owned.ok) {
      return res.status(owned.status).json({ error: "Événement introuvable." });
    }
    const event = await prisma.event.findUnique({ where: { id: eventId } });
    if (!event) {
      return res.status(404).json({ error: "Événement introuvable." });
    }

    // LOT-4 — chrono autorisé en TEST comme en RÉEL (durée configurée, pause, reset).
    // Ancien forçage 30 s / 403 TEST retiré (conception V1.1 §5).

    if (action === "reset") {
      await prisma.event.update({
        where: { id: eventId },
        data: { ...QUESTION_TIMER_RESET },
      });
    } else if (action === "enable" || action === "arm") {
      // Arme le chrono (durée configurée) sans le démarrer — régie simplifiée.
      const totalParsed =
        typeof totalSecBrut === "number"
          ? Math.floor(totalSecBrut)
          : parseInt(String(totalSecBrut ?? ""), 10);
      if (
        !Number.isFinite(totalParsed) ||
        totalParsed < 1 ||
        totalParsed > QUESTION_TIMER_SEC_MAX
      ) {
        return res.status(400).json({
          error: `Durée invalide : indique totalSec entre 1 et ${QUESTION_TIMER_SEC_MAX} (1 s à 90 jours).`,
        });
      }
      const running =
        !event.questionTimerIsPaused && event.questionTimerStartedAt != null;
      if (running) {
        return res.status(400).json({
          error: "Mettez le chrono en pause avant de modifier la durée.",
        });
      }
      await prisma.event.update({
        where: { id: eventId },
        data: {
          questionTimerTotalSec: totalParsed,
          questionTimerAccumulatedSec: 0,
          questionTimerStartedAt: null,
          questionTimerIsPaused: true,
        },
      });
    } else if (action === "pause") {
      if (
        !event.questionTimerStartedAt ||
        event.questionTimerIsPaused ||
        event.questionTimerTotalSec == null
      ) {
        return res
          .status(400)
          .json({ error: "Le chrono n'est pas en cours." });
      }
      const seg = Math.floor(
        (Date.now() - event.questionTimerStartedAt.getTime()) / 1000,
      );
      await prisma.event.update({
        where: { id: eventId },
        data: {
          questionTimerAccumulatedSec:
            (event.questionTimerAccumulatedSec ?? 0) + seg,
          questionTimerStartedAt: null,
          questionTimerIsPaused: true,
        },
      });
    } else if (action === "start") {
      const totalParsed =
        typeof totalSecBrut === "number"
          ? Math.floor(totalSecBrut)
          : parseInt(String(totalSecBrut ?? ""), 10);
      // Compat : { action:"start", arm:true } ou running:false = activer sans démarrer.
      const armOnly =
        body.arm === true ||
        body.startPaused === true ||
        body.running === false;
      if (armOnly) {
        if (
          !Number.isFinite(totalParsed) ||
          totalParsed < 1 ||
          totalParsed > QUESTION_TIMER_SEC_MAX
        ) {
          return res.status(400).json({
            error: `Durée invalide : indique totalSec entre 1 et ${QUESTION_TIMER_SEC_MAX} (1 s à 90 jours).`,
          });
        }
        const runningNow =
          !event.questionTimerIsPaused && event.questionTimerStartedAt != null;
        if (runningNow) {
          return res.status(400).json({
            error: "Mettez le chrono en pause avant de modifier la durée.",
          });
        }
        await prisma.event.update({
          where: { id: eventId },
          data: {
            questionTimerTotalSec: totalParsed,
            questionTimerAccumulatedSec: 0,
            questionTimerStartedAt: null,
            questionTimerIsPaused: true,
          },
        });
      } else {
      const pausedEnAttente =
        event.questionTimerIsPaused &&
        event.questionTimerTotalSec != null &&
        event.questionTimerStartedAt == null;
      if (pausedEnAttente) {
        const accumulated = event.questionTimerAccumulatedSec ?? 0;
        // Chrono armé (enable) jamais lancé : autorise une nouvelle durée via totalSec.
        if (
          accumulated === 0 &&
          Number.isFinite(totalParsed) &&
          totalParsed >= 1 &&
          totalParsed <= QUESTION_TIMER_SEC_MAX
        ) {
          await prisma.event.update({
            where: { id: eventId },
            data: {
              questionTimerTotalSec: totalParsed,
              questionTimerAccumulatedSec: 0,
              questionTimerStartedAt: new Date(),
              questionTimerIsPaused: false,
            },
          });
        } else {
          const reste = event.questionTimerTotalSec - accumulated;
          if (reste <= 0) {
            return res.status(400).json({
              error: "Temps écoulé. Réinitialise ou définis une nouvelle durée.",
            });
          }
          await prisma.event.update({
            where: { id: eventId },
            data: {
              questionTimerStartedAt: new Date(),
              questionTimerIsPaused: false,
            },
          });
        }
      } else {
        if (
          !Number.isFinite(totalParsed) ||
          totalParsed < 1 ||
          totalParsed > QUESTION_TIMER_SEC_MAX
        ) {
          return res.status(400).json({
            error: `Durée invalide : indique totalSec entre 1 et ${QUESTION_TIMER_SEC_MAX} (1 s à 90 jours).`,
          });
        }
        await prisma.event.update({
          where: { id: eventId },
          data: {
            questionTimerTotalSec: totalParsed,
            questionTimerAccumulatedSec: 0,
            questionTimerStartedAt: new Date(),
            questionTimerIsPaused: false,
          },
        });
      }
      } // end !armOnly
    } else {
      return res.status(400).json({
        error: 'action attendue : "enable", "arm", "start", "pause" ou "reset".',
      });
    }

    const updated = await prisma.event.findUnique({ where: { id: eventId } });
    await emitEventLiveUpdated(io, eventId);

    return res.json({
      ok: true,
      questionTimer: updated ? questionTimerSnapshot(updated) : null,
    });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: "Erreur serveur." });
  }
});

app.get("/p/:slug", optionalAuth, async (req, res) => {
  try {
    const slugParam =
      typeof req.params.slug === "string" ? req.params.slug.trim() : "";
    const pollIdQuery =
      typeof req.query.pollId === "string"
        ? req.query.pollId.trim()
        : typeof req.query.poll === "string"
          ? req.query.poll.trim()
          : "";
    if (slugParam) {
      const evPourChrono = await prisma.event.findUnique({
        where: { slug: slugParam },
        select: {
          id: true,
          visibility: true,
          isLiveConsumed: true,
          userId: true,
          startsAt: true,
          slug: true,
          title: true,
        },
      });
      if (evPourChrono) {
        const gate = resolvePublicTestParticipationGate(evPourChrono, req);
        if (gate.locked && !gate.allowed) {
          return res.status(403).json({
            error: gate.message,
            code: PUBLIC_TEST_PARTICIPATION_LOCKED,
            ...buildPublicTestWaitingPayload(evPourChrono, {
              message: gate.message,
            }),
          });
        }
        await fermerVoteSiChronoEpuise(io, evPourChrono.id);
      }
    }
    let poll = null;
    if (pollIdQuery) {
      poll = await loadPublicPollByIdForEventSlug(slugParam, pollIdQuery);
    } else {
      poll = await loadPublicPollPourSlug(req.params.slug);
    }
    if (!poll) {
      return res.status(404).json({
        error:
          "Aucun contenu public pour cet événement (vote fermé ou en attente).",
      });
    }
    return res.json(pollToJson(poll));
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: "Erreur serveur." });
  }
});

/**
 * Public (votant + écran) : statut concours pour la salle
 * - liste gagnants masquée
 * - indicateur "votant courant gagnant" si voterSessionId fourni
 */
app.get("/p/:slug/contest-status", optionalAuth, async (req, res) => {
  try {
    const slug =
      typeof req.params.slug === "string" ? req.params.slug.trim() : "";
    if (!slug) return res.status(400).json({ error: "Slug invalide." });

    const event = await prisma.event.findUnique({
      where: { slug },
      select: {
        id: true,
        activePollId: true,
        visibility: true,
        isLiveConsumed: true,
        userId: true,
        startsAt: true,
        slug: true,
        title: true,
      },
    });
    if (!event) return res.status(404).json({ error: "Événement introuvable." });
    const gate = resolvePublicTestParticipationGate(event, req);
    if (gate.locked && !gate.allowed) {
      return res.status(403).json({
        error: gate.message,
        code: PUBLIC_TEST_PARTICIPATION_LOCKED,
        ...buildPublicTestWaitingPayload(event, {
          message: gate.message,
        }),
      });
    }

    const pollIdQuery =
      typeof req.query.pollId === "string" ? req.query.pollId.trim() : "";
    const targetPollId = pollIdQuery || event.activePollId || "";
    if (!targetPollId) {
      return res.status(404).json({ error: "Aucune question concours active." });
    }

    const poll = await prisma.poll.findFirst({
      where: { id: targetPollId, eventId: event.id, type: "CONTEST_ENTRY" },
      select: {
        id: true,
        contestPrize: true,
        contestWinnerCount: true,
      },
    });
    if (!poll) return res.status(404).json({ error: "Question concours introuvable." });

    const winners = await prisma.contestDrawWinner.findMany({
      where: { pollId: poll.id, status: STATUS_ACTIVE },
      orderBy: [{ position: "asc" }, { createdAt: "asc" }],
      select: {
        id: true,
        voterSessionId: true,
        firstName: true,
        lastName: true,
        position: true,
        createdAt: true,
      },
    });

    const voterSessionId =
      typeof req.query.voterSessionId === "string"
        ? req.query.voterSessionId.trim()
        : "";
    const isCurrentVoterWinner =
      !!voterSessionId &&
      winners.some((w) => String(w.voterSessionId) === String(voterSessionId));

    // LOT-2 — public : Prénom + initiale du nom ; aucune coordonnée.
    // Remplacés exclus : l’ancien gagnant ne voit plus « Félicitations ».
    return res.json({
      pollId: poll.id,
      contestPrize: poll.contestPrize ?? null,
      contestWinnerCount: normalizeContestWinnerCount(poll.contestWinnerCount),
      totalWinners: winners.length,
      isCurrentVoterWinner,
      winners: winners.map((w, idx) => ({
        id: w.id,
        position: Number(w.position) > 0 ? Number(w.position) : idx + 1,
        displayName: winnerDisplayNameForPublic(
          w.firstName,
          w.lastName,
          Number(w.position) > 0 ? Number(w.position) : idx + 1,
        ),
        createdAt: w.createdAt.toISOString(),
      })),
    });
  } catch (e) {
    console.error("p/:slug/contest-status", e);
    return res.status(500).json({ error: "Erreur serveur." });
  }
});

/**
 * Régie : créer un sondage à la volée (file ou lancement immédiat).
 * Corpo : { question, type?: SINGLE_CHOICE|MULTIPLE_CHOICE|LEAD|CONTEST_ENTRY|QUIZ, options: string[], leadTriggerOrder?: number, quizCorrectOrder?: number, launchNow?: boolean }
 */
app.post("/events/:eventId/polls/live", requireAuth, async (req, res) => {
  const { eventId } = req.params;
  const owned = await assertEventOwnedBy(eventId, req.userId);
  if (!owned.ok) {
    return res.status(owned.status).json({ error: "Événement introuvable." });
  }

  const eventMode = await prisma.event.findUnique({
    where: { id: eventId },
    select: {
      isLocked: true,
      screenDisplayState: true,
      consultationMode: true,
      selfServiceOpen: true,
      selfServiceSelectedPollIds: true,
    },
  });
  if (eventMode?.isLocked) {
    return res.status(403).json({
      error: "Cet événement est terminé et ne peut plus être rejoué.",
    });
  }
  const eventIsSelfService =
    normalizeConsultationMode(eventMode?.consultationMode) ===
    CONSULTATION_MODE.SELF_SERVICE;

  const body = req.body ?? {};
  const questionBrute =
    typeof body.question === "string" ? body.question.trim() : "";
  const typeBrut =
    typeof body.type === "string" ? body.type.trim().toUpperCase() : "";
  const launchNow = body.launchNow === true;
  const optionsBrutes = Array.isArray(body.options) ? body.options : [];
  const descriptionNormLive = Object.prototype.hasOwnProperty.call(
    body,
    "description",
  )
    ? normalizePollDescription(body.description)
    : { ok: true, value: null };
  if (!descriptionNormLive.ok) {
    return res
      .status(descriptionNormLive.status || 400)
      .json({ error: descriptionNormLive.error });
  }
  const contestPrizeCheck = validateContestPrizeInput(body.contestPrize, {
    required: (parseTypeSondage(typeBrut) ?? "SINGLE_CHOICE") === "CONTEST_ENTRY",
  });
  if (!contestPrizeCheck.ok) {
    return res.status(400).json({ error: contestPrizeCheck.error });
  }
  const contestPrize = contestPrizeCheck.value;
  const contestWinnerCount = normalizeContestWinnerCount(body.contestWinnerCount);

  const questionLength = validateQuestionTextLength(questionBrute);
  if (!questionLength.ok) {
    return res.status(400).json({ error: questionLength.error });
  }
  if (isDisallowedDemoQuestionText(questionBrute)) {
    return res.status(400).json({
      error:
        "Remplacez le texte de démonstration par une vraie question pour vos participants.",
    });
  }

  const pollTypeParsed = parseTypeSondage(typeBrut) ?? "SINGLE_CHOICE";
  const pollType = pollTypeParsed === "LEAD" ? "SINGLE_CHOICE" : pollTypeParsed;

  let labels = optionsBrutes
    .map((x) => (typeof x === "string" ? x.trim() : ""))
    .filter(Boolean);
  const lotALive = resolveLotACreateFields(pollTypeParsed, body, labels);
  if (!lotALive.ok) {
    return res.status(400).json({ error: lotALive.error });
  }
  labels = lotALive.labels;
  let leadTriggerOrder = normalizeLeadTriggerOrder(
    body.leadTriggerOrder,
    labels.length,
  );
  if (
    pollTypeParsed !== "OPEN_TEXT" &&
    pollTypeParsed !== "WORD_CLOUD" &&
    labels.length < 2
  ) {
    return res.status(400).json({ error: "Au moins 2 réponses non vides." });
  }
  if (pollTypeParsed === "OPEN_TEXT" || pollTypeParsed === "WORD_CLOUD") {
    labels = [];
  }
  const liveOptionCount = validateOptionCount(labels);
  if (!liveOptionCount.ok) {
    return res.status(400).json({ error: liveOptionCount.error });
  }
  let quizCorrectOrder = normalizeQuizCorrectOrder(
    body.quizCorrectOrder,
    labels.length,
  );
  if (optionRowsHaveEmpty(optionsBrutes)) {
    if (pollTypeParsed === "LEAD" || pollTypeParsed === "CONTEST_ENTRY") {
      const remappedLead = remapOrderIgnoringEmptyRows(
        optionsBrutes,
        body.leadTriggerOrder ?? 0,
      );
      if (!remappedLead.ok) {
        return res.status(400).json({
          error:
            "Le déclencheur du formulaire doit correspondre à une réponse renseignée.",
        });
      }
      leadTriggerOrder = remappedLead.order;
    }
    if (pollTypeParsed === "QUIZ") {
      const remappedQuiz = remapOrderIgnoringEmptyRows(
        optionsBrutes,
        body.quizCorrectOrder,
      );
      quizCorrectOrder = remappedQuiz.ok ? remappedQuiz.order : null;
    }
  }
  if (pollTypeParsed === "QUIZ" && quizCorrectOrder == null) {
    return res
      .status(400)
      .json({ error: "QUIZ: une seule bonne réponse doit être définie." });
  }

  try {
    const priorIndependentPollCount = await prisma.poll.count({
      where: { eventId, advancedQuizQuestion: { is: null } },
    });
    const nextOrder = await nextPlaylistOrder(prisma, eventId);
    const titreCourt =
      questionBrute.length > 120
        ? `${questionBrute.slice(0, 117)}…`
        : questionBrute;

    // Sans lancement : DRAFT en Live animé et en Libre-service.
    // Le lancement immédiat conserve le passage en ACTIVE ci-dessous.
    const initialPollStatus = "DRAFT";

    let created = await prisma.poll.create({
      data: {
        eventId,
        title: titreCourt,
        question: questionBrute,
        description: descriptionNormLive.value,
        contestPrize: pollTypeParsed === "CONTEST_ENTRY" ? contestPrize : null,
        contestWinnerCount:
          pollTypeParsed === "CONTEST_ENTRY" ? contestWinnerCount : 1,
        type: pollType,
        ...lotALive.data,
        openTextPublic:
          pollTypeParsed === "OPEN_TEXT" && body.openTextPublic === true,
        leadEnabled: requiresFormOnPositiveAnswer(pollTypeParsed),
        // L6 — parité create-event : accepter formDefinition client (Lead/Concours).
        ...formCreateDataForPollType(pollTypeParsed, {
          formDefinition: body.formDefinition,
          formTemplateKey: body.formTemplateKey,
        }),
        status: initialPollStatus,
        order: nextOrder,
        options: {
          create: labels.map((label, order) => ({
            label,
            order,
            isCorrect:
              pollTypeParsed === "QUIZ" ? order === quizCorrectOrder : false,
          })),
        },
      },
      include: { options: { orderBy: { order: "asc" } } },
    });

    if (requiresFormOnPositiveAnswer(pollTypeParsed)) {
      const trigger = created.options[leadTriggerOrder] ?? created.options[0] ?? null;
      created = await prisma.poll.update({
        where: { id: created.id },
        data: { leadTriggerOptionId: trigger?.id ?? null },
        include: { options: { orderBy: { order: "asc" } } },
      });
    }

    if (priorIndependentPollCount === 0 && !launchNow) {
      created = await prisma.poll.update({
        where: { id: created.id },
        data: { status: "ACTIVE" },
        include: { options: { orderBy: { order: "asc" } } },
      });
      await prisma.event.update({
        where: { id: eventId },
        data: { activePollId: created.id },
      });
    }

    if (launchNow) {
      await annulationAutoRevealProgrammee(eventId);
      const launched = await prisma.$transaction(async (tx) => {
        await lockEventForAntenna(tx, eventId);
        const stillThere = await lockPollForAntenna(tx, created.id, eventId);
        if (!stillThere) {
          return { ok: false };
        }
        if (eventIsSelfService) {
          if (!isSelfServiceCatalogType(pollType)) {
            return { ok: false, catalog: true };
          }
          await tx.poll.update({
            where: { id: created.id },
            data: { status: "ACTIVE" },
          });
          const freshEvent = await tx.event.findUnique({
            where: { id: eventId },
            select: { selfServiceSelectedPollIds: true },
          });
          const prevSelected = normalizeSelfServiceSelectedPollIds(
            freshEvent?.selfServiceSelectedPollIds,
          );
          await tx.event.update({
            where: { id: eventId },
            data: {
              selfServiceSelectedPollIds: [
                ...new Set([...prevSelected, created.id]),
              ],
              ...(priorIndependentPollCount === 0
                ? { activePollId: created.id }
                : {}),
            },
          });
          return { ok: true };
        }
        await tx.poll.updateMany({
          where: {
            eventId,
            status: "ACTIVE",
            NOT: { id: created.id },
          },
          data: { status: "CLOSED" },
        });
        await tx.poll.update({
          where: { id: created.id },
          data: { status: "ACTIVE" },
        });
        const freshEvent = await tx.event.findUnique({
          where: { id: eventId },
          select: { screenDisplayState: true },
        });
        const screenAfterLaunch = screenDisplayStateForLiveTransition(
          freshEvent?.screenDisplayState,
          "open",
        );
        await tx.event.update({
          where: { id: eventId },
          data: {
            activePollId: created.id,
            voteState: "OPEN",
            displayState: "QUESTION",
            liveState: "VOTING",
            autoRevealShowResultsAt: null,
            ...(screenAfterLaunch !== undefined
              ? { screenDisplayState: screenAfterLaunch }
              : {}),
          },
        });
        return { ok: true };
      });
      if (!launched.ok) {
        return res.status(launched.catalog ? 400 : 409).json({
          error: launched.catalog
            ? "Ce type de question n’est pas disponible en libre-service (V1)."
            : "Sondage introuvable.",
        });
      }
    }

    await emitEventLiveUpdated(io, eventId);
    const full = await loadPollFull(created.id);
    return res.status(201).json({
      pollId: created.id,
      poll: full ? pollToJson(full) : null,
      launched: launchNow,
    });
  } catch (e) {
    console.error("polls/live", e);
    return res.status(500).json({ error: "Erreur serveur." });
  }
});

app.post("/events/:eventId/next-poll", requireAuth, async (req, res) => {
  const { eventId } = req.params;
  try {
    const owned = await assertEventOwnedBy(eventId, req.userId);
    if (!owned.ok) {
      return res.status(owned.status).json({ error: "Événement introuvable." });
    }
    const modeRow = await prisma.event.findUnique({
      where: { id: eventId },
      select: { consultationMode: true },
    });
    if (
      normalizeConsultationMode(modeRow?.consultationMode) ===
      CONSULTATION_MODE.SELF_SERVICE
    ) {
      return res.status(409).json({
        error:
          "Playlist « suivante » indisponible en libre-service — utilisez le catalogue de questions.",
      });
    }


    const eventMode = await prisma.event.findUnique({
      where: { id: eventId },
      select: {
        isLocked: true,
        liveResumePoint: true,
        polls: {
          where: { advancedQuizQuestion: { is: null } },
          select: { id: true, status: true },
        },
      },
    });
    if (eventMode?.isLocked) {
      return res.status(403).json({
        error: "Cet événement est terminé et ne peut plus être rejoué.",
      });
    }
    if (resolveLiveResumePoint(eventMode?.liveResumePoint, eventMode?.polls)) {
      return res.status(409).json({
        error: "Reprise en cours : utilisez « Reprendre le direct ».",
      });
    }

    const result = await passerAuSondageSuivant(eventId);
    if (!result.ok) {
      return res.status(result.code || 404).json({ error: result.message });
    }
    await emitEventLiveUpdated(io, eventId);
    return res.json(result);
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: "Erreur serveur." });
  }
});

/**
 * POST /events/:eventId/skip-poll — « Passer cette question ».
 * Même transition d’antenne que next-poll (passerAuSondageSuivant) :
 * pas de publication résultats, pas d’effacement de votes, pas de gagnant fictif.
 * Dernière question → 409 LAST_QUESTION (le client propose finish).
 */
app.post("/events/:eventId/skip-poll", requireAuth, async (req, res) => {
  const { eventId } = req.params;
  try {
    const owned = await assertEventOwnedBy(eventId, req.userId);
    if (!owned.ok) {
      return res.status(owned.status).json({ error: "Événement introuvable." });
    }

    const event = await prisma.event.findUnique({
      where: { id: eventId },
      select: {
        id: true,
        isLocked: true,
        liveState: true,
        voteState: true,
        activePollId: true,
        liveResumePoint: true,
        polls: {
          where: { advancedQuizQuestion: { is: null } },
          orderBy: { order: "asc" },
          select: {
            id: true,
            order: true,
            status: true,
            type: true,
            contestWinnerCount: true,
          },
        },
      },
    });
    if (!event) {
      return res.status(404).json({ error: "Événement introuvable." });
    }
    if (resolveLiveResumePoint(event.liveResumePoint, event.polls)) {
      return res.status(409).json({
        error: "Reprise en cours : utilisez « Reprendre le direct ».",
      });
    }

    const playlist = resolveSkipPollPlaylist(event.polls, event.activePollId);
    const activePoll = playlist.hasActive
      ? event.polls.find((p) => String(p.id) === String(event.activePollId))
      : null;
    const isContest = isSkipContestPoll(activePoll || {});
    let contestQuotaReached = true;
    if (isContest && activePoll?.id) {
      const activeWinners = await prisma.contestDrawWinner.count({
        where: { pollId: activePoll.id, status: STATUS_ACTIVE },
      });
      contestQuotaReached = isContestQuotaReached({
        contestWinnerCount: activePoll.contestWinnerCount,
        totalWinners: activeWinners,
      });
    }

    const body = req.body ?? {};
    const guard = evaluateSkipPollGuards({
      isLocked: event.isLocked,
      eventFinished:
        String(event.liveState || "").toUpperCase() === "FINISHED",
      hasActivePoll: playlist.hasActive,
      hasNextPoll: playlist.hasNext,
      voteState: event.voteState,
      confirmOpenVote: body.confirmOpenVote === true,
      isContest,
      contestQuotaReached,
      confirmAbandonDraw: body.confirmAbandonDraw === true,
    });
    if (!guard.ok) {
      return res.status(guard.status).json({
        error: guard.error,
        code: guard.code,
        requiresFinish: guard.requiresFinish,
        needsConfirmOpenVote: guard.needsConfirmOpenVote,
        needsConfirmAbandonDraw: guard.needsConfirmAbandonDraw,
      });
    }

    const result = await passerAuSondageSuivant(eventId, { allowFinish: false });
    if (!result.ok) {
      return res.status(result.code || 404).json({
        error: result.message,
        code: result.businessCode || undefined,
        requiresFinish: result.businessCode === "LAST_QUESTION",
      });
    }

    await emitEventLiveUpdated(io, eventId);
    return res.json({
      ok: true,
      skipped: true,
      finished: Boolean(result.finished),
      prepared: Boolean(result.prepared),
      activePollId: result.activePollId ?? null,
      votesPreserved: true,
      winnersCreated: false,
    });
  } catch (e) {
    console.error("events/:eventId/skip-poll", e);
    return res.status(500).json({ error: "Erreur serveur." });
  }
});

/**
 * Libre-service étape 1 — lecture du mode de consultation (orga).
 * Aussi exposé sur GET /events/:eventId.
 */
app.get("/events/:eventId/consultation-mode", requireAuth, async (req, res) => {
  const { eventId } = req.params;
  try {
    const owned = await assertEventOwnedBy(eventId, req.userId);
    if (!owned.ok) {
      return res.status(owned.status).json({ error: "Événement introuvable." });
    }
    const event = await prisma.event.findUnique({
      where: { id: eventId },
      select: {
        id: true,
        slug: true,
        consultationMode: true,
        selfServiceOpen: true,
        voteState: true,
        liveState: true,
        isLocked: true,
        activePollId: true,
      },
    });
    if (!event) {
      return res.status(404).json({ error: "Événement introuvable." });
    }
    return res.json({
      id: event.id,
      slug: event.slug,
      ...consultationModeApiFields(event),
      voteState: String(event.voteState).toLowerCase(),
      liveState: String(event.liveState).toLowerCase(),
      isLocked: Boolean(event.isLocked),
      activePollId: event.activePollId ?? null,
    });
  } catch (e) {
    console.error("GET /events/:eventId/consultation-mode", e);
    return res.status(500).json({ error: "Erreur serveur." });
  }
});

/**
 * Libre-service étape 1 — bascule LIVE ↔ SELF_SERVICE.
 * Body : { mode: "live" | "self_service" }
 * Ne purge ni votes ni slug. Retour LIVE → votes fermés + au plus un poll ACTIVE.
 */
app.patch("/events/:eventId/consultation-mode", requireAuth, async (req, res) => {
  const { eventId } = req.params;
  const body = req.body ?? {};
  try {
    const owned = await assertEventOwnedBy(eventId, req.userId);
    if (!owned.ok) {
      return res.status(owned.status).json({ error: "Événement introuvable." });
    }
    const event = await prisma.event.findUnique({
      where: { id: eventId },
      select: {
        id: true,
        slug: true,
        consultationMode: true,
        selfServiceOpen: true,
        selfServiceSelectedPollIds: true,
        isLocked: true,
        liveState: true,
        voteState: true,
        activePollId: true,
        polls: {
          where: { advancedQuizQuestion: { is: null } },
          select: { id: true, status: true, type: true, order: true },
          orderBy: { order: "asc" },
        },
      },
    });
    if (!event) {
      return res.status(404).json({ error: "Événement introuvable." });
    }

    const decision = evaluateSetConsultationMode({
      currentMode: event.consultationMode,
      nextMode: body.mode ?? body.consultationMode,
      isLocked: event.isLocked,
      liveState: event.liveState,
      selfServiceOpen: event.selfServiceOpen,
      advancedQuizRunning: await eventHasRunningAdvancedQuiz(prisma, eventId),
    });
    if (!decision.ok) {
      return res.status(decision.status).json({ error: decision.error });
    }

    if (decision.unchanged) {
      return res.json({
        ok: true,
        unchanged: true,
        id: event.id,
        slug: event.slug,
        ...consultationModeApiFields(event),
        voteState: String(event.voteState).toLowerCase(),
        activePollId: event.activePollId ?? null,
        votesPreserved: true,
      });
    }

    const updated = await prisma.$transaction(async (tx) => {
      await lockEventForAntenna(tx, eventId);
      const lockedEvent = await tx.event.findUnique({
        where: { id: eventId },
        select: {
          activePollId: true,
          selfServiceSelectedPollIds: true,
          polls: {
            where: { advancedQuizQuestion: { is: null } },
            select: { id: true, status: true, type: true, order: true },
            orderBy: { order: "asc" },
          },
        },
      });
      if (!lockedEvent) {
        const err = new Error("Événement introuvable.");
        err.status = 404;
        throw err;
      }
      /** @type {Record<string, unknown>} */
      const data = { ...decision.eventData, liveResumePoint: Prisma.DbNull };
      let nextActive = lockedEvent.activePollId ?? null;

      if (decision.normalizeLivePolls) {
        // Persiste la sélection SS avant de réduire à 1 ACTIVE (Live).
        const snapshot = snapshotSelfServiceSelectedPollIds({
          polls: lockedEvent.polls,
        });
        if (snapshot.length > 0) {
          data.selfServiceSelectedPollIds = snapshot;
        }
        const plan = buildNormalizeLivePollsPlan({
          polls: lockedEvent.polls,
          activePollId: lockedEvent.activePollId,
        });
        nextActive = plan.activePollId;
        data.activePollId = plan.activePollId;
        if (plan.pollIdsToClose.length > 0) {
          await tx.poll.updateMany({
            where: { id: { in: plan.pollIdsToClose } },
            data: { status: "CLOSED" },
          });
        }
        // Ne force pas DRAFT→ACTIVE : la régie ouvre le vote ; on pose seulement le pointeur.
      } else if (
        String(decision.eventData.consultationMode || "").toUpperCase() ===
        "SELF_SERVICE"
      ) {
        // Retour Libre-service : restaure la sélection indépendamment du Live.
        const restore = buildRestoreSelfServicePollsPlan({
          polls: lockedEvent.polls,
          savedPollIds: lockedEvent.selfServiceSelectedPollIds,
        });
        if (restore.pollIdsToDeactivate.length > 0) {
          await tx.poll.updateMany({
            where: { id: { in: restore.pollIdsToDeactivate } },
            data: { status: "CLOSED" },
          });
        }
        if (restore.pollIdsToActivate.length > 0) {
          await tx.poll.updateMany({
            where: { id: { in: restore.pollIdsToActivate } },
            data: { status: "ACTIVE" },
          });
        }
        data.selfServiceSelectedPollIds = restore.selectedPollIds;
      }

      const memberIds = await loadAdvancedQuizMemberPollIds(tx, eventId);
      if (
        data.activePollId &&
        memberIds.has(String(data.activePollId))
      ) {
        data.activePollId = null;
        nextActive = null;
      } else if (
        lockedEvent.activePollId &&
        memberIds.has(String(lockedEvent.activePollId)) &&
        data.activePollId === undefined
      ) {
        const fallback = lockedEvent.polls[0]?.id || null;
        data.activePollId = fallback;
        nextActive = fallback;
      }

      const row = await tx.event.update({
        where: { id: eventId },
        data,
        select: {
          id: true,
          slug: true,
          consultationMode: true,
          selfServiceOpen: true,
          voteState: true,
          liveState: true,
          isLocked: true,
          activePollId: true,
        },
      });
      return { row, nextActive };
    });

    await emitEventLiveUpdated(io, eventId);

    return res.json({
      ok: true,
      unchanged: false,
      id: updated.row.id,
      slug: updated.row.slug,
      ...consultationModeApiFields(updated.row),
      voteState: String(updated.row.voteState).toLowerCase(),
      liveState: String(updated.row.liveState).toLowerCase(),
      isLocked: Boolean(updated.row.isLocked),
      activePollId: updated.row.activePollId ?? updated.nextActive ?? null,
      votesPreserved: true,
      mode: consultationModeApiFields(updated.row).consultationMode,
    });
  } catch (e) {
    if (e?.status === 404) {
      return res.status(404).json({ error: "Événement introuvable." });
    }
    console.error("PATCH /events/:eventId/consultation-mode", e);
    return res.status(500).json({ error: "Erreur serveur." });
  }
});

/**
 * Libre-service étape 1 — ouvrir la consultation (réversible, flag selfServiceOpen).
 * N’active pas encore plusieurs sondages votables (étape 2).
 */
app.post("/events/:eventId/consultation/open", requireAuth, async (req, res) => {
  const { eventId } = req.params;
  try {
    const owned = await assertEventOwnedBy(eventId, req.userId);
    if (!owned.ok) {
      return res.status(owned.status).json({ error: "Événement introuvable." });
    }
    const event = await prisma.event.findUnique({
      where: { id: eventId },
      select: {
        id: true,
        slug: true,
        consultationMode: true,
        selfServiceOpen: true,
        isLocked: true,
        liveState: true,
        voteState: true,
      },
    });
    if (!event) {
      return res.status(404).json({ error: "Événement introuvable." });
    }
    const decision = evaluateOpenSelfServiceConsultation({
      mode: event.consultationMode,
      selfServiceOpen: event.selfServiceOpen,
      isLocked: event.isLocked,
      liveState: event.liveState,
    });
    if (!decision.ok) {
      return res.status(decision.status).json({ error: decision.error });
    }
    if (!(await eventHasValidPlayableQuestion(eventId))) {
      return res.status(409).json({
        error:
          "Ajoutez au moins une question valide avant d’ouvrir les votes.",
      });
    }
    if (decision.unchanged) {
      return res.json({
        ok: true,
        unchanged: true,
        id: event.id,
        slug: event.slug,
        ...consultationModeApiFields(event),
        votesPreserved: true,
      });
    }
    const row = await prisma.event.update({
      where: { id: eventId },
      data: decision.eventData,
      select: {
        id: true,
        slug: true,
        consultationMode: true,
        selfServiceOpen: true,
        voteState: true,
        isLocked: true,
      },
    });
    await emitEventLiveUpdated(io, eventId);
    return res.json({
      ok: true,
      unchanged: false,
      id: row.id,
      slug: row.slug,
      ...consultationModeApiFields(row),
      voteState: String(row.voteState).toLowerCase(),
      isLocked: Boolean(row.isLocked),
      votesPreserved: true,
    });
  } catch (e) {
    console.error("POST /events/:eventId/consultation/open", e);
    return res.status(500).json({ error: "Erreur serveur." });
  }
});

/**
 * Libre-service étape 1 — fermer la consultation (réversible ≠ Terminer / isLocked).
 */
app.post("/events/:eventId/consultation/close", requireAuth, async (req, res) => {
  const { eventId } = req.params;
  try {
    const owned = await assertEventOwnedBy(eventId, req.userId);
    if (!owned.ok) {
      return res.status(owned.status).json({ error: "Événement introuvable." });
    }
    const event = await prisma.event.findUnique({
      where: { id: eventId },
      select: {
        id: true,
        slug: true,
        consultationMode: true,
        selfServiceOpen: true,
        isLocked: true,
        liveState: true,
        voteState: true,
      },
    });
    if (!event) {
      return res.status(404).json({ error: "Événement introuvable." });
    }
    const decision = evaluateCloseSelfServiceConsultation({
      mode: event.consultationMode,
      selfServiceOpen: event.selfServiceOpen,
      isLocked: event.isLocked,
      liveState: event.liveState,
    });
    if (!decision.ok) {
      return res.status(decision.status).json({ error: decision.error });
    }
    if (decision.unchanged) {
      return res.json({
        ok: true,
        unchanged: true,
        id: event.id,
        slug: event.slug,
        ...consultationModeApiFields(event),
        votesPreserved: true,
      });
    }
    const row = await prisma.event.update({
      where: { id: eventId },
      data: decision.eventData,
      select: {
        id: true,
        slug: true,
        consultationMode: true,
        selfServiceOpen: true,
        voteState: true,
        isLocked: true,
      },
    });
    await emitEventLiveUpdated(io, eventId);
    return res.json({
      ok: true,
      unchanged: false,
      id: row.id,
      slug: row.slug,
      ...consultationModeApiFields(row),
      voteState: String(row.voteState).toLowerCase(),
      isLocked: Boolean(row.isLocked),
      votesPreserved: true,
    });
  } catch (e) {
    console.error("POST /events/:eventId/consultation/close", e);
    return res.status(500).json({ error: "Erreur serveur." });
  }
});

/**
 * Libre-service — choisir les questions ouvertes (multi ACTIVE).
 * Body : { pollIds: string[] }
 */
app.put("/events/:eventId/consultation/polls", requireAuth, async (req, res) => {
  const { eventId } = req.params;
  const body = req.body ?? {};
  try {
    const owned = await assertEventOwnedBy(eventId, req.userId);
    if (!owned.ok) {
      return res.status(owned.status).json({ error: "Événement introuvable." });
    }
    const event = await prisma.event.findUnique({
      where: { id: eventId },
      select: {
        id: true,
        slug: true,
        consultationMode: true,
        selfServiceOpen: true,
        isLocked: true,
        liveState: true,
        polls: {
          where: { advancedQuizQuestion: { is: null } },
          select: { id: true, status: true, type: true, order: true },
          orderBy: { order: "asc" },
        },
      },
    });
    if (!event) {
      return res.status(404).json({ error: "Événement introuvable." });
    }
    const decision = evaluateSetSelfServiceOpenPolls({
      mode: event.consultationMode,
      isLocked: event.isLocked,
      liveState: event.liveState,
      polls: event.polls,
      requestedPollIds: body.pollIds ?? body.openPollIds,
    });
    if (!decision.ok) {
      return res.status(decision.status).json({ error: decision.error });
    }

    await prisma.$transaction(async (tx) => {
      if (decision.pollIdsToDeactivate.length > 0) {
        await tx.poll.updateMany({
          where: { id: { in: decision.pollIdsToDeactivate } },
          data: { status: "CLOSED" },
        });
      }
      if (decision.pollIdsToActivate.length > 0) {
        await tx.poll.updateMany({
          where: { id: { in: decision.pollIdsToActivate } },
          data: { status: "ACTIVE" },
        });
      }
      // Persiste la sélection SS (indépendante du status après un passage Live).
      await tx.event.update({
        where: { id: eventId },
        data: { selfServiceSelectedPollIds: decision.pollIdsToActivate },
      });
    });

    const pollsAfter = await prisma.poll.findMany({
      where: { eventId, advancedQuizQuestion: { is: null } },
      orderBy: { order: "asc" },
      select: {
        id: true,
        question: true,
        title: true,
        type: true,
        status: true,
        order: true,
        leadEnabled: true,
      },
    });
    await emitEventLiveUpdated(io, eventId);
    return res.json({
      ok: true,
      id: event.id,
      slug: event.slug,
      ...consultationModeApiFields(event),
      openPollIds: decision.pollIdsToActivate,
      rejectedPollIds: decision.rejectedPollIds,
      catalogPolls: buildSelfServiceCatalog({
        polls: pollsAfter,
        selfServiceOpen: event.selfServiceOpen,
        selectedPollIds: decision.pollIdsToActivate,
      }),
      votesPreserved: true,
    });
  } catch (e) {
    console.error("PUT /events/:eventId/consultation/polls", e);
    return res.status(500).json({ error: "Erreur serveur." });
  }
});

app.post("/events/:eventId/finish", requireAuth, async (req, res) => {
  const { eventId } = req.params;
  try {
    const owned = await assertEventOwnedBy(eventId, req.userId);
    if (!owned.ok) {
      return res.status(owned.status).json({ error: "Événement introuvable." });
    }
    const eventMode = await prisma.event.findUnique({
      where: { id: eventId },
      select: { isLiveConsumed: true, isLocked: true },
    });
    const shouldLock = Boolean(eventMode?.isLiveConsumed) && !Boolean(eventMode?.isLocked);
    await annulationAutoRevealProgrammee(eventId);
    await prisma.poll.updateMany({
      where: { eventId, status: "ACTIVE" },
      data: { status: "CLOSED" },
    });
    const event = await prisma.event.update({
      where: { id: eventId },
      data: {
        liveState: "FINISHED",
        voteState: "CLOSED",
        displayState: "WAITING",
        activePollId: null,
        liveResumePoint: Prisma.DbNull,
        autoRevealShowResultsAt: null,
        ...(shouldLock ? { isLocked: true } : {}),
        ...QUESTION_TIMER_RESET,
      },
    });
    await emitEventLiveUpdated(io, eventId);
    return res.json({
      ok: true,
      finished: true,
      event,
    });
  } catch (e) {
    console.error("events/:eventId/finish", e);
    return res.status(500).json({ error: "Erreur serveur." });
  }
});

/**
 * Régie : démarrer le mode réel.
 * - Offre FREE : 10 participants, sans achat ni consommation d’activation.
 * - Packs payants : consomme une EventActivation (ou reliquat eventCredits).
 * TX atomique : wipe runtime TEST + reset Q1 PRÉPARÉ (+ débit pack si payant).
 */
app.post("/events/:eventId/start-real", requireAuth, async (req, res) => {
  const { eventId } = req.params;
  const body = req.body || {};
  const isFreeStart = wantsFreeStartReal(body);
  const pack = isFreeStart
    ? null
    : parseParticipantPackSize(body.pack ?? body.packSize) ||
      packSizeFromPlanType(body.planType);
  if (isFreeStart) {
    if (!startRealResetAppliesToPlan(FREE_PLAN_TYPE)) {
      return res.status(400).json({
        error: "INVALID_FREE_PLAN",
        message: "Offre gratuite indisponible.",
      });
    }
  } else if (!pack || !startRealResetAppliesToPlan("PACK")) {
    const packs = await listParticipantPacksFromCatalog(prisma).catch(() =>
      listParticipantPacksPublic(),
    );
    return res.status(400).json({
      error: "INVALID_PACK",
      message: "pack requis : 50, 100, 250, 500 ou 1000 — ou free: true.",
      packs,
    });
  }
  const planType = isFreeStart ? FREE_PLAN_TYPE : planTypeForPackSize(pack);
  try {
    const owned = await assertEventOwnedBy(eventId, req.userId);
    if (!owned.ok) {
      return res.status(owned.status).json({ error: "Événement introuvable." });
    }
    if (!(await eventHasValidPlayableQuestion(eventId))) {
      return res.status(409).json({
        error: "NO_VALID_QUESTION",
        message:
          "Préparez au moins une question valide avant de passer en MODE RÉEL.",
      });
    }
    const result = await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT 1 FROM "User" WHERE "id" = ${req.userId} FOR UPDATE`;
      await tx.$executeRaw`SELECT 1 FROM "Event" WHERE "id" = ${eventId} FOR UPDATE`;

      const event = await tx.event.findUnique({
        where: { id: eventId },
        select: {
          id: true,
          userId: true,
          isLiveConsumed: true,
          isLocked: true,
          consumedAt: true,
          participantsLimit: true,
          screenDisplayState: true,
          questionTimerTotalSec: true,
        },
      });
      if (!event || String(event.userId || "") !== String(req.userId || "")) {
        const err = new Error("EVENT_NOT_FOUND");
        err.code = "EVENT_NOT_FOUND";
        throw err;
      }
      if (event.isLocked) {
        const err = new Error("EVENT_LOCKED");
        err.code = "EVENT_LOCKED";
        throw err;
      }
      if (event.isLiveConsumed) {
        const err = new Error("EVENT_ALREADY_CONSUMED");
        err.code = "EVENT_ALREADY_CONSUMED";
        throw err;
      }
      const playablePolls = await tx.poll.findMany({
        where: { eventId },
        select: { question: true, title: true, status: true },
      });
      if (!playablePolls.some((poll) => pollHasValidQuestionText(poll))) {
        const err = new Error("NO_VALID_QUESTION");
        err.code = "NO_VALID_QUESTION";
        throw err;
      }
      // Garde pure : wipe uniquement false→true (déjà couvert ci-dessus).
      if (!shouldPerformStartRealRuntimeReset({ isLiveConsumed: event.isLiveConsumed })) {
        const err = new Error("EVENT_ALREADY_CONSUMED");
        err.code = "EVENT_ALREADY_CONSUMED";
        throw err;
      }

      let participantsLimit = isFreeStart ? FREE_PARTICIPANTS_LIMIT : pack;
      let appliedPlanType = planType;
      let usedLegacyCredits = false;
      /** @type {{ id: string; planType: string; participantsLimit: number } | null} */
      let activation = null;
      let creditsBefore = 0;

      if (!isFreeStart) {
        activation = await tx.eventActivation.findFirst({
          where: {
            userId: req.userId,
            planType: /** @type {any} */ (planType),
            consumedAt: null,
          },
          orderBy: { createdAt: "asc" },
          select: {
            id: true,
            planType: true,
            participantsLimit: true,
          },
        });

        const user = await tx.user.findUnique({
          where: { id: req.userId },
          select: { eventCredits: true },
        });
        creditsBefore = Math.max(0, Number(user?.eventCredits || 0));

        if (activation) {
          participantsLimit = Math.max(
            1,
            Math.trunc(Number(activation.participantsLimit || participantsLimit)),
          );
          appliedPlanType = activation.planType;
        } else if (creditsBefore > 0) {
          // Reliquat crédits sans ligne typée : applique le pack demandé.
          usedLegacyCredits = true;
          participantsLimit = pack;
          appliedPlanType = planType;
        } else {
          const err = new Error("NO_ACTIVATION_AVAILABLE");
          err.code = "NO_ACTIVATION_AVAILABLE";
          throw err;
        }
      }

      const polls = await tx.poll.findMany({
        where: { eventId, advancedQuizQuestion: { is: null } },
        select: { id: true, order: true, status: true, type: true },
        orderBy: { order: "asc" },
      });
      const allEventPolls = await tx.poll.findMany({
        where: { eventId },
        select: { id: true },
      });
      const pollIds = allEventPolls.map((p) => p.id);
      await tx.$executeRaw`SELECT 1 FROM "Poll" WHERE "eventId" = ${eventId} FOR UPDATE`;
      const firstPollId = resolveFirstPlayablePollId(polls);
      await resetAdvancedQuizzesOnStartReal(tx, eventId);
      const wipe = await wipeStartRealParticipationData(tx, { eventId, pollIds });
      const deletedWinners = wipe.deleted.contestWinners;
      const deletedDraws = wipe.deleted.contestDraws;
      const deletedLeads = wipe.deleted.leads;
      const deletedVotes = wipe.deleted.votes;
      await syncParticipantsUsedFromVotes(tx, eventId);

      await tx.poll.updateMany({
        where: { eventId, status: { not: "ARCHIVED" } },
        data: { quizRevealed: false },
      });

      const statusUpdates = buildStartRealPollStatusUpdates(polls, firstPollId);
      for (const row of statusUpdates) {
        await tx.poll.update({
          where: { id: row.id },
          data: { status: row.status },
        });
      }

      // Consommation crédit APRÈS le wipe — même TX : échec wipe ⇒ pas de débit.
      // Offre FREE : aucun débit activation / eventCredits.
      if (!isFreeStart && activation) {
        await tx.eventActivation.update({
          where: { id: activation.id },
          data: {
            consumedAt: new Date(),
            eventId,
          },
        });
        await tx.activationLedger.create({
          data: {
            userId: req.userId,
            kind: LEDGER_KINDS.CONSUME,
            packSize: participantsLimit,
            capacity: participantsLimit,
            quantity: 1,
            eventActivationId: activation.id,
            eventId,
            note: usedLegacyCredits ? null : undefined,
          },
        });
      } else if (!isFreeStart && usedLegacyCredits) {
        // Consommation legacy (crédits sans ligne typée) — tracée sans inventer d’EventActivation.
        await tx.activationLedger.create({
          data: {
            userId: req.userId,
            kind: LEDGER_KINDS.CONSUME,
            packSize: participantsLimit,
            capacity: participantsLimit,
            quantity: 1,
            eventId,
            note: "Consommation crédit legacy (non typé)",
          },
        });
      }

      let remainingCredits = creditsBefore;
      if (!isFreeStart && creditsBefore > 0) {
        remainingCredits = creditsBefore - 1;
        await tx.user.update({
          where: { id: req.userId },
          data: { eventCredits: remainingCredits },
        });
      } else if (isFreeStart) {
        const user = await tx.user.findUnique({
          where: { id: req.userId },
          select: { eventCredits: true },
        });
        remainingCredits = Math.max(0, Number(user?.eventCredits || 0));
      }

      const resetPatch = buildStartRealEventResetPatch({
        firstPollId,
        screenDisplayState: event.screenDisplayState,
        questionTimerTotalSec: event.questionTimerTotalSec,
      });

      const updatedEvent = await tx.event.update({
        where: { id: eventId },
        data: {
          isLiveConsumed: true,
          consumedAt: new Date(),
          isLocked: false,
          participantsLimit,
          eventPlanType: /** @type {any} */ (appliedPlanType),
          ...resetPatch,
          liveResumePoint: Prisma.DbNull,
        },
        select: {
          id: true,
          isLiveConsumed: true,
          consumedAt: true,
          isLocked: true,
          participantsLimit: true,
          eventPlanType: true,
          activePollId: true,
          liveState: true,
          voteState: true,
          displayState: true,
          questionTimerTotalSec: true,
          questionTimerAccumulatedSec: true,
          questionTimerStartedAt: true,
          questionTimerIsPaused: true,
        },
      });
      return {
        updatedEvent,
        remainingCredits,
        usedLegacyCredits,
        planType: appliedPlanType,
        free: isFreeStart,
        reset: {
          activePollId: firstPollId,
          deletedVotes,
          deletedLeads,
          deletedContestDraws: deletedDraws,
          deletedContestWinners: deletedWinners,
          deletedRankings: wipe.deleted.rankings,
          deletedContributions: wipe.deleted.contributions,
          deletedWordTerms: wipe.deleted.wordTerms,
          deletedContributionReports: wipe.deleted.contributionReports,
          deletedEventParticipations: wipe.deleted.eventParticipations,
        },
      };
    });
    clearAutoRevealTimer(eventId);
    const activationsByPack = await countAvailableActivationsByPack(req.userId);
    await emitEventLiveUpdated(io, eventId);
    return res.json({
      ok: true,
      event: result.updatedEvent,
      eventCredits: result.remainingCredits,
      activationsByPack,
      activationsAvailable: activationsByPack,
      pack: isFreeStart
        ? FREE_PARTICIPANTS_LIMIT
        : packSizeFromPlanType(result.planType) || pack,
      planType: result.planType,
      free: Boolean(result.free),
      usedLegacyCredits: result.usedLegacyCredits,
      reset: result.reset,
    });
  } catch (e) {
    if (e?.code === "EVENT_NOT_FOUND") {
      return res.status(404).json({ error: "Événement introuvable." });
    }
    if (e?.code === "EVENT_LOCKED") {
      return res.status(403).json({ error: "Cet événement est terminé et verrouillé." });
    }
    if (e?.code === "EVENT_ALREADY_CONSUMED") {
      return res.status(403).json({ error: "Mode réel déjà démarré pour cet événement." });
    }
    if (e?.code === "NO_VALID_QUESTION") {
      return res.status(409).json({
        error: "NO_VALID_QUESTION",
        message:
          "Préparez au moins une question valide avant de passer en MODE RÉEL.",
      });
    }
    if (e?.code === "NO_ACTIVATION_AVAILABLE") {
      return res.status(402).json({
        error: "NO_ACTIVATION_AVAILABLE",
        message: "Aucune activation disponible pour cette formule.",
      });
    }
    if (e?.code === "NO_EVENT_CREDIT") {
      return res.status(402).json({
        error: "NO_EVENT_CREDIT",
        message: "Vous devez acheter un événement pour lancer le live réel.",
      });
    }
    console.error("events/:eventId/start-real", e);
    return res.status(500).json({ error: "Erreur serveur." });
  }
});

app.post("/polls/:pollId/open", requireAuth, async (req, res) => {
  const { pollId } = req.params;
  try {
    const pOwn = await assertPollOwnedBy(pollId, req.userId);
    if (!pOwn.ok) {
      return res.status(pOwn.status).json({ error: "Sondage introuvable." });
    }
    const poll = await prisma.poll.findUnique({
      where: { id: pollId },
      select: { id: true, eventId: true },
    });
    if (!poll) {
      return res.status(404).json({ error: "Sondage introuvable." });
    }
    if (await refuseClassicRegieOnAdvancedQuizMember(pollId, res)) return;

    await annulationAutoRevealProgrammee(poll.eventId);

    const opened = await prisma.$transaction(async (tx) => {
      await lockEventForAntenna(tx, poll.eventId);
      const locked = await lockPollForAntenna(tx, poll.id, poll.eventId);
      if (!locked) {
        return { ok: false, status: 404, error: "Sondage introuvable." };
      }
      const fresh = await tx.poll.findUnique({
        where: { id: poll.id },
        include: { event: true },
      });
      if (!fresh || String(fresh.eventId) !== String(poll.eventId)) {
        return { ok: false, status: 404, error: "Sondage introuvable." };
      }
      if (fresh.event?.isLocked) {
        return {
          ok: false,
          status: 403,
          error: "Cet événement est terminé et ne peut plus être rejoué.",
        };
      }
      if (fresh.status === "ARCHIVED") {
        return {
          ok: false,
          status: 400,
          error: "Impossible d'ouvrir un sondage archivé.",
        };
      }
      if (!pollHasValidQuestionText(fresh)) {
        return {
          ok: false,
          status: 409,
          error:
            "Ajoutez au moins une question valide avant d’ouvrir les votes.",
        };
      }

      /** REGIE.1 — rouvrir une question passée : gardes serveur + point de reprise. */
      let resumePoint;
      const contestDrawCount =
        String(fresh.type || "").toUpperCase() === "CONTEST_ENTRY"
          ? await tx.contestDraw.count({ where: { pollId: fresh.id } })
          : 0;
      if (String(fresh.event?.activePollId || "") !== String(fresh.id)) {
        const guard = await refusePastPollReturn(tx, fresh.id, evaluateReopenVoteGate, {
          contestDrawCount,
        });
        if (!guard.ok) return guard;
        resumePoint = guard.resumePoint;
      } else if (contestDrawCount > 0) {
        return { ok: false, status: 409, error: CONTEST_DRAWN_REOPEN_ERROR };
      }

      await tx.poll.updateMany({
        where: {
          eventId: fresh.eventId,
          status: "ACTIVE",
          NOT: { id: fresh.id },
        },
        data: { status: "CLOSED" },
      });

      await tx.poll.update({
        where: { id: fresh.id },
        data: {
          status: "ACTIVE",
          quizRevealed:
            String(fresh.type || "").toUpperCase() === "QUIZ" ? false : undefined,
        },
      });

      const screenAfterOpen = screenDisplayStateForLiveTransition(
        fresh.event?.screenDisplayState,
        "open",
      );
      const event = await tx.event.update({
        where: { id: fresh.eventId },
        data: {
          activePollId: fresh.id,
          voteState: "OPEN",
          displayState: "QUESTION",
          liveState: "VOTING",
          autoRevealShowResultsAt: null,
          ...(screenAfterOpen !== undefined
            ? { screenDisplayState: screenAfterOpen }
            : {}),
          ...(resumePoint !== undefined ? { liveResumePoint: resumePoint } : {}),
        },
      });
      return { ok: true, event, eventId: fresh.eventId };
    });

    if (!opened.ok) {
      return res.status(opened.status).json({ error: opened.error });
    }

    await emitEventLiveUpdated(io, opened.eventId);

    const full = await loadPollFull(poll.id);
    return res.json({
      event: opened.event,
      poll: full ? pollToJson(full) : null,
    });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: "Erreur serveur." });
  }
});

app.post("/polls/:pollId/close", requireAuth, async (req, res) => {
  const { pollId } = req.params;
  try {
    const pOwn = await assertPollOwnedBy(pollId, req.userId);
    if (!pOwn.ok) {
      return res.status(pOwn.status).json({ error: "Sondage introuvable." });
    }
    const poll = await prisma.poll.findUnique({
      where: { id: pollId },
      include: { event: true },
    });
    if (!poll) {
      return res.status(404).json({ error: "Sondage introuvable." });
    }
    if (await refuseClassicRegieOnAdvancedQuizMember(pollId, res)) return;

    const revealQuizAfterLiveResults = shouldRevealQuizOnCloseAfterLiveResults(
      poll,
      poll.event,
    );

    await prisma.poll.update({
      where: { id: poll.id },
      data: {
        status: "CLOSED",
        ...(revealQuizAfterLiveResults ? { quizRevealed: true } : {}),
      },
    });

    /**
     * G13 — même transition que fin de chrono (`fermerVoteSiChronoEpuise`) :
     * vote CLOSED + display WAITING + live WAITING + reset chrono.
     * Ne force pas RESULTS ; efface un screenDisplayState RESULTS collant.
     * LOT-2 : skip auto-reveal Lead / Concours.
     * Quiz déjà en RESULTS (live) : garde RESULTS + quizRevealed (voir helper).
     */
    let majEvent =
      poll.event.activePollId === poll.id
        ? buildEventDataAfterVoteClose(poll.event, {
            type: poll.type,
            leadEnabled: poll.leadEnabled,
            quizRevealed: revealQuizAfterLiveResults
              ? true
              : poll.quizRevealed,
          })
        : {};

    if (poll.event.activePollId === poll.id) {
      clearAutoRevealTimer(poll.eventId);
    }

    const event =
      Object.keys(majEvent).length > 0
        ? await prisma.event.update({
            where: { id: poll.eventId },
            data: majEvent,
          })
        : await prisma.event.findUnique({ where: { id: poll.eventId } });

    if (revealQuizAfterLiveResults) {
      await emitPollUpdated(io, poll.id);
    }
    await emitEventLiveUpdated(io, poll.eventId);

    if (
      poll.event.activePollId === poll.id &&
      majEvent.autoRevealShowResultsAt
    ) {
      const d = [3, 5, 10].includes(poll.event.autoRevealDelaySec)
        ? poll.event.autoRevealDelaySec
        : 5;
      planifierTimeoutAutoReveal(io, poll.eventId, d * 1000);
    }

    const full = await loadPollFull(poll.id);
    return res.json({
      event,
      poll: full ? pollToJson(full) : null,
    });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: "Erreur serveur." });
  }
});

/**
 * Logique métier unique « Afficher les résultats » (bouton régie + affichage auto).
 * - Salle / displayState → RESULTS
 * - Screen / screenDisplayState → RESULTS au moment Afficher/auto seulement
 *   (close / open / Suivante nettoient un RESULTS collant ; BLACK préservé)
 * - Quiz + vote CLOSED → quizRevealed (+ emit poll_updated)
 *
 * @param {import("socket.io").Server} io
 * @param {string} pollId
 * @returns {Promise<
 *   | { ok: true; event: import("@prisma/client").Event; pollId: string }
 *   | { ok: false; status: number; error: string }
 * >}
 */
async function appliquerAffichageResultats(io, pollId, options = {}) {
  const initial = await prisma.poll.findUnique({
    where: { id: pollId },
    select: { id: true, eventId: true },
  });
  if (!initial) {
    return { ok: false, status: 404, error: "Sondage introuvable." };
  }

  await annulationAutoRevealProgrammee(initial.eventId);

  const applied = await prisma.$transaction(async (tx) => {
    await lockEventForAntenna(tx, initial.eventId);
    const locked = await lockPollForAntenna(tx, initial.id, initial.eventId);
    if (!locked) {
      return { ok: false, status: 404, error: "Sondage introuvable." };
    }
    let poll = await tx.poll.findUnique({
      where: { id: initial.id },
      include: { event: true },
    });
    if (!poll) {
      return { ok: false, status: 404, error: "Sondage introuvable." };
    }

    /** REGIE.1 — reprojection d’une question passée : gardes, point de reprise, pas de révélation Quiz. */
    let resumePoint;
    if (options.reprojectPast === true) {
      const guard = await refusePastPollReturn(tx, poll.id, evaluateReprojectResultsGate);
      if (!guard.ok) return guard;
      resumePoint = guard.resumePoint;
    }

    const voteClosed =
      String(poll.event.voteState || "").toUpperCase() === "CLOSED";
    const isQuiz = String(poll.type || "").toUpperCase() === "QUIZ";
    const revealQuizNow =
      options.reprojectPast !== true && isQuiz && voteClosed && !poll.quizRevealed;
    if (revealQuizNow) {
      poll = await tx.poll.update({
        where: { id: poll.id },
        data: { quizRevealed: true },
        include: { event: true },
      });
    }

    const event = await tx.event.update({
      where: { id: poll.eventId },
      data: {
        activePollId: poll.id,
        displayState: "RESULTS",
        screenDisplayState: screenDisplayStateForLiveTransition(
          poll.event.screenDisplayState,
          "show-results",
        ),
        liveState: computeLiveState(poll.event.voteState, "RESULTS"),
        autoRevealShowResultsAt: null,
        ...(resumePoint !== undefined ? { liveResumePoint: resumePoint } : {}),
      },
    });
    return { ok: true, event, pollId: poll.id, revealQuizNow };
  });

  if (!applied.ok) {
    return applied;
  }

  if (applied.revealQuizNow) {
    await emitPollUpdated(io, applied.pollId);
  }
  await emitEventLiveUpdated(io, applied.event.id);

  return { ok: true, event: applied.event, pollId: applied.pollId };
}

/**
 * Régie « Afficher les résultats » — délègue à `appliquerAffichageResultats`.
 * @param {import("express").Request} req
 * @param {import("express").Response} res
 */
async function handlePollShowResults(req, res) {
  const { pollId } = req.params;
  try {
    const pOwn = await assertPollOwnedBy(pollId, req.userId);
    if (!pOwn.ok) {
      return res.status(pOwn.status).json({ error: "Sondage introuvable." });
    }
    if (await refuseClassicRegieOnAdvancedQuizMember(pollId, res)) return;
    const result = await appliquerAffichageResultats(io, pollId);
    if (!result.ok) {
      return res.status(result.status).json({ error: result.error });
    }
    const full = await loadPollFull(pollId);
    return res.json({
      event: result.event,
      poll: full ? pollToJson(full) : null,
    });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: "Erreur serveur." });
  }
}

app.post("/polls/:pollId/show-results", requireAuth, handlePollShowResults);

/**
 * REGIE.1 — « Reprojeter les résultats » d’une question passée.
 * Aucune donnée modifiée ; bonne réponse d’un Quiz jamais révélée par cette action.
 */
app.post("/polls/:pollId/reproject-results", requireAuth, async (req, res) => {
  const { pollId } = req.params;
  try {
    const pOwn = await assertPollOwnedBy(pollId, req.userId);
    if (!pOwn.ok) {
      return res.status(pOwn.status).json({ error: "Sondage introuvable." });
    }
    if (await refuseClassicRegieOnAdvancedQuizMember(pollId, res)) return;
    const result = await appliquerAffichageResultats(io, pollId, {
      reprojectPast: true,
    });
    if (!result.ok) {
      return res.status(result.status || 400).json({ error: result.error });
    }
    return res.json({ event: result.event, pollId: result.pollId });
  } catch (e) {
    console.error("polls/:pollId/reproject-results", e);
    return res.status(500).json({ error: "Erreur serveur." });
  }
});

/**
 * REGIE.1 — « Reprendre le direct » : restaure la question interrompue, vote fermé,
 * sans effacer de données, puis efface le point de reprise.
 */
app.post("/events/:eventId/resume-live", requireAuth, async (req, res) => {
  const { eventId } = req.params;
  try {
    const owned = await assertEventOwnedBy(eventId, req.userId);
    if (!owned.ok) {
      return res.status(owned.status).json({ error: "Événement introuvable." });
    }
    await annulationAutoRevealProgrammee(eventId);
    const result = await prisma.$transaction(async (tx) => {
      await lockEventForAntenna(tx, eventId);
      const event = await tx.event.findUnique({
        where: { id: eventId },
        include: {
          polls: {
            where: { advancedQuizQuestion: { is: null } },
            select: {
              id: true,
              status: true,
              type: true,
              quizRevealed: true,
              _count: {
                select: {
                  votes: true,
                  rankings: true,
                  contributions: true,
                  leads: true,
                  contestDraws: true,
                },
              },
            },
          },
        },
      });
      if (!event) return { ok: false, status: 404, error: "Événement introuvable." };
      if (
        normalizeConsultationMode(event.consultationMode) ===
        CONSULTATION_MODE.SELF_SERVICE
      ) {
        return { ok: false, status: 409, error: "Action indisponible en Libre-service." };
      }
      if (event.isLocked || String(event.liveState).toUpperCase() === "FINISHED") {
        return { ok: false, status: 403, error: "Cet événement est terminé." };
      }
      if (String(event.voteState).toUpperCase() === "OPEN") {
        return {
          ok: false,
          status: 409,
          error: "Fermez d’abord le vote en cours avant de reprendre le direct.",
        };
      }
      const point = resolveLiveResumePoint(event.liveResumePoint, event.polls);
      if (!point) {
        if (event.liveResumePoint != null) {
          await tx.event.update({
            where: { id: eventId },
            data: { liveResumePoint: Prisma.DbNull },
          });
        }
        return { ok: false, status: 409, error: "Aucun point de reprise à restaurer." };
      }
      if (String(event.activePollId || "") === point.pollId) {
        await tx.event.update({
          where: { id: eventId },
          data: { liveResumePoint: Prisma.DbNull },
        });
        return { ok: true, activePollId: point.pollId };
      }
      const locked = await lockPollForAntenna(tx, point.pollId, eventId);
      if (!locked) return { ok: false, status: 404, error: "Sondage introuvable." };
      const poll = event.polls.find((p) => String(p.id) === point.pollId);
      await tx.poll.updateMany({
        where: { eventId, status: "ACTIVE", NOT: { id: point.pollId } },
        data: { status: "CLOSED" },
      });
      await tx.poll.update({
        where: { id: point.pollId },
        data: { status: resolveResumePollStatus(point, poll) },
      });
      await tx.event.update({
        where: { id: eventId },
        data: buildResumeRestoreData(point, poll, computeLiveState),
      });
      return { ok: true, activePollId: point.pollId };
    });
    if (!result.ok) {
      return res.status(result.status || 400).json({ error: result.error });
    }
    await emitEventLiveUpdated(io, eventId);
    return res.json(result);
  } catch (e) {
    console.error("events/:eventId/resume-live", e);
    return res.status(500).json({ error: "Erreur serveur." });
  }
});

/**
 * LOT-4 — Rejouer une question en MODE TEST uniquement.
 * Transaction : wipe votes (+ leads / tirages selon type) de CE poll,
 * bascule antenne PRÉPARÉE sans ouvrir le vote. Autres polls intacts.
 */
app.post("/polls/:pollId/replay-test", requireAuth, async (req, res) => {
  const { pollId } = req.params;
  try {
    const pOwn = await assertPollOwnedBy(pollId, req.userId);
    if (!pOwn.ok) {
      return res.status(pOwn.status).json({ error: "Sondage introuvable." });
    }
    if (await refuseClassicRegieOnAdvancedQuizMember(pollId, res)) return;

    const result = await runReplayTestExclusive(pollId, async () => {
      const poll = await prisma.poll.findUnique({
        where: { id: pollId },
        include: {
          event: true,
          _count: {
            select: {
              votes: true,
              leads: true,
              contestDraws: true,
            },
          },
        },
      });
      if (!poll) {
        return { ok: false, status: 404, error: "Sondage introuvable." };
      }

      const event = poll.event;
      const selfServiceReplay =
        normalizeConsultationMode(event?.consultationMode) ===
        CONSULTATION_MODE.SELF_SERVICE;
      const rankingCount = await countPollRankingParticipants(prisma, poll.id);
      const contributionCount = await prisma.pollContribution.count({
        where: { pollId: poll.id },
      });
      const gate = selfServiceReplay
        ? canReplaySelfServicePollOnServer({
            isTestMode: event?.isLiveConsumed === false,
            selfServiceOpen: Boolean(event?.selfServiceOpen),
            eventLocked: Boolean(event?.isLocked),
            eventFinished:
              String(event?.liveState || "").toUpperCase() === "FINISHED",
            poll: { status: poll.status },
            participationCount:
              (poll._count?.votes ?? 0) + rankingCount + contributionCount,
          })
        : canReplayTestPollOnServer({
            isTestMode: event?.isLiveConsumed === false,
            voteState: event?.voteState,
            eventLocked: Boolean(event?.isLocked),
            eventFinished:
              String(event?.liveState || "").toUpperCase() === "FINISHED",
            poll: {
              status: poll.status,
              type: poll.type,
              leadEnabled: poll.leadEnabled,
            },
            voteCount: poll._count?.votes ?? 0,
            rankingCount,
            contributionCount,
            leadCount: poll._count?.leads ?? 0,
            contestDrawCount: poll._count?.contestDraws ?? 0,
          });
      if (!gate.ok) {
        return { ok: false, status: gate.status, error: gate.error };
      }

      const deletionPlan = getReplayTestPollDeletionPlan(poll);

      await annulationAutoRevealProgrammee(poll.eventId);

      const counts = await prisma.$transaction(async (tx) => {
        await lockEventForAntenna(tx, poll.eventId);
        const locked = await lockPollForAntenna(tx, poll.id, poll.eventId);
        if (!locked) {
          const err = new Error("Sondage introuvable.");
          err.status = 404;
          throw err;
        }
        const freshPoll = await tx.poll.findUnique({
          where: { id: poll.id },
          include: {
            event: true,
            _count: {
              select: { votes: true, leads: true, contestDraws: true },
            },
          },
        });
        if (!freshPoll?.event) {
          const err = new Error("Sondage introuvable.");
          err.status = 404;
          throw err;
        }
        const freshSelfService =
          normalizeConsultationMode(freshPoll.event.consultationMode) ===
          CONSULTATION_MODE.SELF_SERVICE;
        const freshRankingCount = await countPollRankingParticipants(
          tx,
          freshPoll.id,
        );
        const freshContributionCount = await tx.pollContribution.count({
          where: { pollId: freshPoll.id },
        });
        const freshGate = freshSelfService
          ? canReplaySelfServicePollOnServer({
              isTestMode: freshPoll.event.isLiveConsumed === false,
              selfServiceOpen: Boolean(freshPoll.event.selfServiceOpen),
              eventLocked: Boolean(freshPoll.event.isLocked),
              eventFinished:
                String(freshPoll.event.liveState || "").toUpperCase() ===
                "FINISHED",
              poll: { status: freshPoll.status },
              participationCount:
                (freshPoll._count?.votes ?? 0) +
                freshRankingCount +
                freshContributionCount,
            })
          : canReplayTestPollOnServer({
              isTestMode: freshPoll.event.isLiveConsumed === false,
              voteState: freshPoll.event.voteState,
              eventLocked: Boolean(freshPoll.event.isLocked),
              eventFinished:
                String(freshPoll.event.liveState || "").toUpperCase() ===
                "FINISHED",
              poll: {
                status: freshPoll.status,
                type: freshPoll.type,
                leadEnabled: freshPoll.leadEnabled,
              },
              voteCount: freshPoll._count?.votes ?? 0,
              rankingCount: freshRankingCount,
              contributionCount: freshContributionCount,
              leadCount: freshPoll._count?.leads ?? 0,
              contestDrawCount: freshPoll._count?.contestDraws ?? 0,
            });
        if (!freshGate.ok) {
          const err = new Error(freshGate.error);
          err.status = freshGate.status;
          throw err;
        }
        const eventPatch = freshSelfService
          ? null
          : buildReplayTestPollEventPatch({
              pollId: freshPoll.id,
              screenDisplayState: freshPoll.event.screenDisplayState,
            });
        if (eventPatch) {
          const resumePoint = await liveResumePointBeforeLeavingAntenna(
            tx,
            freshPoll.event,
            freshPoll.id,
          );
          if (resumePoint !== undefined) eventPatch.liveResumePoint = resumePoint;
        }
        const deletedWinners = deletionPlan.deleteContestDrawsAndWinners
          ? (
              await tx.contestDrawWinner.deleteMany({
                where: { pollId: poll.id },
              })
            ).count
          : 0;
        const deletedDraws = deletionPlan.deleteContestDrawsAndWinners
          ? (
              await tx.contestDraw.deleteMany({
                where: { pollId: poll.id },
              })
            ).count
          : 0;
        const deletedLeads = deletionPlan.deleteLeads
          ? (
              await tx.leadCapture.deleteMany({
                where: { pollId: poll.id },
              })
            ).count
          : 0;
        const deletedVotes = (
          await tx.vote.deleteMany({
            where: { pollId: poll.id },
          })
        ).count;
        const replayWipe = await wipeReplayTestPollParticipation(tx, poll.id);
        void replayWipe;

        if (!freshSelfService) {
          await tx.poll.updateMany({
            where: {
              eventId: poll.eventId,
              status: "ACTIVE",
              NOT: { id: poll.id },
            },
            data: { status: "CLOSED" },
          });

          await tx.poll.update({
            where: { id: poll.id },
            data: {
              status: "ACTIVE",
              quizRevealed: false,
            },
          });
        }

        const updatedEvent = eventPatch
          ? await tx.event.update({
              where: { id: poll.eventId },
              data: eventPatch,
            })
          : freshPoll.event;

        // Wipe partiel → resync compteur (sessions pouvant encore avoir d’autres votes).
        await syncParticipantsUsedFromVotes(tx, poll.eventId);

        return {
          deletedVotes,
          deletedLeads,
          deletedDraws,
          deletedWinners,
          event: updatedEvent,
        };
      });

      await emitPollUpdated(io, poll.id, poll.id);
      await emitEventLiveUpdated(io, poll.eventId, poll.id);

      const full = await loadPollFull(poll.id);
      return {
        ok: true,
        event: counts.event,
        poll: full ? pollToJson(full) : null,
        deleted: {
          votes: counts.deletedVotes,
          leads: counts.deletedLeads,
          contestDraws: counts.deletedDraws,
          contestWinners: counts.deletedWinners,
        },
        prepared: !selfServiceReplay,
        activePollId: selfServiceReplay
          ? poll.event?.activePollId ?? null
          : poll.id,
        selfService: selfServiceReplay,
      };
    });

    if (!result.ok) {
      return res.status(result.status || 400).json({ error: result.error });
    }
    return res.json(result);
  } catch (e) {
    if (e?.status) {
      return res.status(e.status).json({ error: e.message || "Sondage introuvable." });
    }
    console.error("polls/:pollId/replay-test", e);
    return res.status(500).json({ error: "Erreur serveur." });
  }
});

/** Affichage écran : revenir à la question (ne rouvre pas le vote) */
app.post("/polls/:pollId/display-question", requireAuth, async (req, res) => {
  const { pollId } = req.params;
  try {
    const pOwn = await assertPollOwnedBy(pollId, req.userId);
    if (!pOwn.ok) {
      return res.status(pOwn.status).json({ error: "Sondage introuvable." });
    }
    const poll = await prisma.poll.findUnique({
      where: { id: pollId },
      select: { id: true, eventId: true },
    });
    if (!poll) {
      return res.status(404).json({ error: "Sondage introuvable." });
    }
    if (await refuseClassicRegieOnAdvancedQuizMember(pollId, res)) return;

    await annulationAutoRevealProgrammee(poll.eventId);

    const displayed = await prisma.$transaction(async (tx) => {
      await lockEventForAntenna(tx, poll.eventId);
      const locked = await lockPollForAntenna(tx, poll.id, poll.eventId);
      if (!locked) {
        return { ok: false };
      }
      const fresh = await tx.poll.findUnique({
        where: { id: poll.id },
        include: { event: true },
      });
      if (!fresh?.event) {
        return { ok: false };
      }
      const event = await tx.event.update({
        where: { id: poll.eventId },
        data: {
          activePollId: fresh.id,
          displayState: "QUESTION",
          liveState: computeLiveState(fresh.event.voteState, "QUESTION"),
        },
      });
      return { ok: true, event };
    });
    if (!displayed.ok) {
      return res.status(404).json({ error: "Sondage introuvable." });
    }
    const event = displayed.event;

    await emitEventLiveUpdated(io, poll.eventId);

    const full = await loadPollFull(poll.id);
    return res.json({
      event,
      poll: full ? pollToJson(full) : null,
    });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: "Erreur serveur." });
  }
});

/** @deprecated Régie : chemins unifiés via show-results (Afficher les résultats). */
app.post("/polls/:pollId/reveal", requireAuth, handlePollShowResults);

app.get("/polls", requireAuth, async (req, res) => {
  try {
    const polls = await prisma.poll.findMany({
      where: { event: { userId: req.userId }, advancedQuizQuestion: { is: null } },
      orderBy: { createdAt: "desc" },
      include: {
        event: true,
        options: { orderBy: { order: "asc" } },
        votes: true,
      },
    });
    res.json(polls.map((poll) => pollToJson(poll)));
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: "Impossible de lister les sondages." });
  }
});

async function slugEvenementUnique() {
  for (let i = 0; i < 8; i++) {
    const slug = `e-${crypto.randomBytes(4).toString("hex")}`;
    const exists = await prisma.event.findUnique({
      where: { slug },
      select: { id: true },
    });
    if (!exists) return slug;
  }
  throw new Error("Impossible de générer un slug unique");
}

/** Extrait les libellés non vides depuis le tableau `options` du body. */
function normaliserLibellesOptions(optionsInput) {
  const labels = [];
  if (!Array.isArray(optionsInput)) return labels;
  for (const raw of optionsInput) {
    if (typeof raw === "string") {
      const t = raw.trim();
      if (t) labels.push(t);
    } else if (raw && typeof raw === "object" && typeof raw.label === "string") {
      const t = raw.label.trim();
      if (t) labels.push(t);
    }
  }
  return labels;
}

/** @returns {"SINGLE_CHOICE" | "MULTIPLE_CHOICE" | "LEAD" | "CONTEST_ENTRY" | "QUIZ" | null} */
const {
  resolveLotACreateFields,
  resolveRatingScale,
  fetchRankingRows,
  fetchEventRankingRows,
  rankingResultsByPollId,
  countPollRankingParticipants,
  rankingResultsFromRows,
  ratingStatsFromPoll,
  isRatingPollType,
  isRankingPollType,
} = require("./lib/ratingRanking");
const { submitRanking } = require("./lib/submitRanking");
const { submitContribution } = require("./lib/submitContribution");
const {
  isOpenTextPollType,
  isWordCloudPollType,
  isContributionPollType,
  openTextResultsFromRows,
  wordCloudResultsFromRows,
  normalizeModerationStatus,
  ORGANIZER_PAGE_SIZE,
  loadContributionAggregates,
} = require("./lib/openContribution");
const {
  reportPublicContribution,
  listContributionReports,
} = require("./lib/contributionReports");

function parseTypeSondage(typeRaw) {
  if (typeRaw === "QUIZ") return "QUIZ";
  if (typeRaw === "CONTEST_ENTRY") return "CONTEST_ENTRY";
  if (typeRaw === "LEAD") return "LEAD";
  if (typeRaw === "MULTIPLE_CHOICE") return "MULTIPLE_CHOICE";
  if (typeRaw === "RATING") return "RATING";
  if (typeRaw === "RANKING") return "RANKING";
  if (typeRaw === "OPEN_TEXT") return "OPEN_TEXT";
  if (typeRaw === "WORD_CLOUD") return "WORD_CLOUD";
  if (
    typeRaw === "SINGLE_CHOICE" ||
    typeRaw === undefined ||
    typeRaw === null
  ) {
    return "SINGLE_CHOICE";
  }
  return null;
}

/** @param {"SINGLE_CHOICE" | "MULTIPLE_CHOICE" | "LEAD" | "CONTEST_ENTRY"} type */
function requiresFormOnPositiveAnswer(type) {
  return type === "LEAD" || type === "CONTEST_ENTRY";
}

function normalizeLeadTriggerOrder(raw, labelsLength) {
  const max = Math.max(0, labelsLength - 1);
  const n = Number(raw);
  if (!Number.isFinite(n)) return 0;
  return Math.min(max, Math.max(0, Math.floor(n)));
}

function normalizeContestPrize(raw) {
  const checked = validateContestPrizeInput(raw, { required: false });
  return checked.ok ? checked.value : null;
}

function normalizeContestWinnerCount(raw) {
  const n = Number(raw);
  if (!Number.isFinite(n)) return 1;
  return Math.max(1, Math.floor(n));
}

function normalizeQuizCorrectOrder(raw, labelsLength) {
  const max = Math.max(0, labelsLength - 1);
  const n = Number(raw);
  if (!Number.isFinite(n)) return null;
  const i = Math.floor(n);
  if (i < 0 || i > max) return null;
  return i;
}

/** Extrait un tableau de sondages depuis le body (compat alias `questions`, chaîne JSON). */
function extraireTableauPolls(body) {
  let src = body.polls ?? body.questions;
  if (typeof src === "string") {
    try {
      src = JSON.parse(src);
    } catch {
      return null;
    }
  }
  if (!Array.isArray(src)) return null;
  return src;
}

/** Question jouable : texte non vide et non archivée. */
function pollHasValidQuestionText(poll) {
  const text = String(poll?.question || poll?.title || "").trim();
  if (!text) return false;
  return String(poll?.status || "").toUpperCase() !== "ARCHIVED";
}

async function eventHasValidPlayableQuestion(eventId) {
  const polls = await prisma.poll.findMany({
    where: { eventId },
    select: { question: true, title: true, status: true },
  });
  return polls.some((poll) => pollHasValidQuestionText(poll));
}

/** Description optionnelle à la création d’événement (POST /polls). */
function extraireDescriptionCreation(body) {
  if (!body || !Object.prototype.hasOwnProperty.call(body, "description")) {
    return null;
  }
  const d = body.description;
  if (d === null) return null;
  if (typeof d !== "string") return null;
  const t = d.trim();
  return t === "" ? null : t.slice(0, 2000);
}

/**
 * Lot 2 — profil + instantané mini-site uniquement à la création (POST /polls).
 * Sans profil → aucun préremplissage (parcours live privé inchangé).
 * @param {import("@prisma/client").PrismaClient | import("@prisma/client").Prisma.TransactionClient} db
 * @param {string} userId
 * @param {unknown} rawOrgId
 * @returns {Promise<
 *   | { ok: true; data: Record<string, unknown> }
 *   | { ok: false; status: number; error: string; code: string }
 * >}
 */
/**
 * @param {import("@prisma/client").PrismaClient | import("@prisma/client").Prisma.TransactionClient} db
 * @param {string} userId
 * @param {unknown} rawOrgId
 * @param {Record<string, unknown> | null} [baseline] champs déjà posés (ex. modèle) pour onlyEmpty
 */
async function resolveOrganizerSnapshotForEventCreate(
  db,
  userId,
  rawOrgId,
  baseline = null,
) {
  if (rawOrgId == null || rawOrgId === "") {
    return { ok: true, data: {} };
  }
  if (typeof rawOrgId !== "string") {
    return {
      ok: false,
      status: 400,
      error: "organizerProfileId invalide.",
      code: "INVALID_ORGANIZER_PROFILE",
    };
  }
  const orgId = rawOrgId.trim();
  if (!orgId) return { ok: true, data: {} };
  const profile = await db.organizerProfile.findFirst({
    where: { id: orgId, ownerUserId: userId },
  });
  if (!profile) {
    return {
      ok: false,
      status: 403,
      error: "Profil organisateur introuvable ou non autorisé.",
      code: "ORGANIZER_PROFILE_FORBIDDEN",
    };
  }
  const base = {
    aboutOrganizerName: null,
    aboutBio: null,
    aboutWebsite: null,
    aboutEmail: null,
    aboutPhone: null,
    aboutSocialLinks: null,
    logoUrl: null,
    miniSiteTabAbout: false,
    ...(baseline && typeof baseline === "object" ? baseline : {}),
  };
  const snap = buildEventAboutSnapshotFromProfile(profile, base, {
    onlyEmpty: true,
  });
  return {
    ok: true,
    data: {
      organizerProfileId: profile.id,
      ...snap,
    },
  };
}

/**
 * Charge un modèle appartenant à l’utilisateur (création d’événement).
 * @param {import("@prisma/client").PrismaClient} db
 * @param {string} userId
 * @param {unknown} rawTemplateId
 */
async function resolveEventTemplateForEventCreate(db, userId, rawTemplateId) {
  if (rawTemplateId == null || rawTemplateId === "") {
    return { ok: true, settings: {} };
  }
  if (typeof rawTemplateId !== "string") {
    return {
      ok: false,
      status: 400,
      error: "eventTemplateId invalide.",
      code: "INVALID_EVENT_TEMPLATE",
    };
  }
  const id = rawTemplateId.trim();
  if (!id) return { ok: true, settings: {} };
  const row = await db.eventTemplate.findFirst({
    where: { id, ownerUserId: userId },
  });
  if (!row) {
    return {
      ok: false,
      status: 403,
      error: "Modèle introuvable ou non autorisé.",
      code: "EVENT_TEMPLATE_FORBIDDEN",
    };
  }
  return { ok: true, settings: settingsToEventCreateData(row.settings) };
}

/**
 * Assurer au plus un isDefault par (owner, organizerProfileId).
 * @param {import("@prisma/client").PrismaClient | import("@prisma/client").Prisma.TransactionClient} db
 * @param {string} ownerUserId
 * @param {string | null} organizerProfileId
 * @param {string} keepId
 */
async function clearOtherDefaultTemplates(
  db,
  ownerUserId,
  organizerProfileId,
  keepId,
) {
  await db.eventTemplate.updateMany({
    where: {
      ownerUserId,
      organizerProfileId: organizerProfileId || null,
      isDefault: true,
      NOT: { id: keepId },
    },
    data: { isDefault: false },
  });
}

app.post("/polls", requireAuth, async (req, res) => {
  try {
    const userId = req.userId;
    const body = req.body ?? {};

    /** --- Mode multi-questions : tableau `polls` (ou `questions`), éventuellement vide --- */
    const pollsListe = extraireTableauPolls(body);
    if (pollsListe) {
      const eventTitle =
        typeof body.title === "string" ? body.title.trim() : "";
      if (!eventTitle) {
        return res.status(400).json({
          error:
            'Le champ "title" (titre de l’événement) est requis pour créer un événement.',
        });
      }

      const descriptionInit = extraireDescriptionCreation(body);
      const tplSnap = await resolveEventTemplateForEventCreate(
        prisma,
        userId,
        body.eventTemplateId,
      );
      if (!tplSnap.ok) {
        return res.status(tplSnap.status).json({
          error: tplSnap.error,
          code: tplSnap.code,
        });
      }
      const orgSnap = await resolveOrganizerSnapshotForEventCreate(
        prisma,
        userId,
        body.organizerProfileId,
        tplSnap.settings,
      );
      if (!orgSnap.ok) {
        return res.status(orgSnap.status).json({
          error: orgSnap.error,
          code: orgSnap.code,
        });
      }

      const saisis = pollsListe.map((p, idx) => {
        const ordreBrut = p?.order;
        const ordre =
          typeof ordreBrut === "number" &&
          Number.isFinite(ordreBrut) &&
          !Number.isNaN(ordreBrut)
            ? ordreBrut
            : idx;
        const qBrut =
          typeof p?.question === "string"
            ? p.question.trim()
            : typeof p?.title === "string"
              ? p.title.trim()
              : "";
        let labels = normaliserLibellesOptions(p?.options);
        const typ = parseTypeSondage(p?.type);
        const lotA = resolveLotACreateFields(typ, p || {}, labels);
        if (typ === "RATING" || typ === "RANKING") {
          if (!lotA.ok) {
            return {
              order: ordre,
              question: qBrut,
              labels: [],
              type: null,
              lotAError: lotA.error,
            };
          }
          labels = lotA.labels;
        }
        if (typ === "OPEN_TEXT" || typ === "WORD_CLOUD") {
          labels = [];
        }
        let leadTriggerOrder = normalizeLeadTriggerOrder(
          p?.leadTriggerOrder,
          labels.length,
        );
        if (
          optionRowsHaveEmpty(p?.options) &&
          (typ === "LEAD" || typ === "CONTEST_ENTRY")
        ) {
          const remappedLead = remapOrderIgnoringEmptyRows(
            p.options,
            p?.leadTriggerOrder ?? 0,
          );
          leadTriggerOrder = remappedLead.ok ? remappedLead.order : -1;
        }
        const contestPrizeCheck = validateContestPrizeInput(p?.contestPrize, {
          required: typ === "CONTEST_ENTRY",
        });
        const contestPrize = contestPrizeCheck.ok ? contestPrizeCheck.value : null;
        const contestWinnerCount = normalizeContestWinnerCount(
          p?.contestWinnerCount,
        );
        let quizCorrectOrder = normalizeQuizCorrectOrder(
          p?.quizCorrectOrder,
          labels.length,
        );
        if (optionRowsHaveEmpty(p?.options) && typ === "QUIZ") {
          const remappedQuiz = remapOrderIgnoringEmptyRows(
            p.options,
            p?.quizCorrectOrder,
          );
          quizCorrectOrder = remappedQuiz.ok ? remappedQuiz.order : null;
        }
        const descNorm = Object.prototype.hasOwnProperty.call(
          p || {},
          "description",
        )
          ? normalizePollDescription(p.description)
          : { ok: true, value: null };
        return {
          order: ordre,
          question: qBrut,
          labels,
          type: typ,
          leadTriggerOrder,
          contestPrize,
          contestPrizeCheckOk: contestPrizeCheck.ok,
          contestPrizeError: contestPrizeCheck.error,
          contestWinnerCount,
          quizCorrectOrder,
          descriptionNorm: descNorm,
          formTemplateKey:
            typeof p?.formTemplateKey === "string" ? p.formTemplateKey : null,
          formDefinition:
            p?.formDefinition && typeof p.formDefinition === "object"
              ? p.formDefinition
              : null,
          lotAData: typ === "RATING" || typ === "RANKING" ? lotA.data : {},
          openTextPublic: typ === "OPEN_TEXT" && p?.openTextPublic === true,
          lotAError: null,
        };
      });

      saisis.sort((a, b) => a.order - b.order);

      for (let i = 0; i < saisis.length; i++) {
        const p = saisis[i];
        if (!p.descriptionNorm?.ok) {
          return res.status(p.descriptionNorm?.status || 400).json({
            error: `Question n°${i + 1} : ${p.descriptionNorm?.error || "description invalide."}`,
          });
        }
        const questionLength = validateQuestionTextLength(p.question);
        if (!questionLength.ok) {
          return res.status(400).json({
            error: `Question n°${i + 1} : ${questionLength.error}`,
          });
        }
        if (!p.contestPrizeCheckOk) {
          return res.status(400).json({
            error: `Question n°${i + 1} : ${p.contestPrizeError || "lot invalide."}`,
          });
        }
        if (isDisallowedDemoQuestionText(p.question)) {
          return res.status(400).json({
            error: `Question n°${i + 1} : remplacez le texte de démonstration par une vraie question.`,
          });
        }
        if (p.lotAError) {
          return res.status(400).json({
            error: `Question n°${i + 1} : ${p.lotAError}`,
          });
        }
        if (!p.type) {
          return res.status(400).json({
            error: `Question « ${p.question.slice(0, 48)}${p.question.length > 48 ? "…" : ""} » : type invalide (SINGLE_CHOICE, MULTIPLE_CHOICE, LEAD, CONTEST_ENTRY, QUIZ, RATING ou RANKING).`,
          });
        }
        if (
          p.type !== "OPEN_TEXT" &&
          p.type !== "WORD_CLOUD" &&
          p.labels.length < 2
        ) {
          return res.status(400).json({
            error: `Question « ${p.question.slice(0, 48)}${p.question.length > 48 ? "…" : ""} » : au moins 2 options non vides sont requises.`,
          });
        }
        const optionCount = validateOptionCount(p.labels);
        if (!optionCount.ok) {
          return res.status(400).json({
            error: `Question « ${p.question.slice(0, 48)}${p.question.length > 48 ? "…" : ""} » : ${optionCount.error}`,
          });
        }
        if (p.type === "QUIZ" && p.quizCorrectOrder == null) {
          return res.status(400).json({
            error: `Question « ${p.question.slice(0, 48)}${p.question.length > 48 ? "…" : ""} » : QUIZ requiert exactement une bonne réponse.`,
          });
        }
        if (
          (p.type === "LEAD" || p.type === "CONTEST_ENTRY") &&
          p.leadTriggerOrder < 0
        ) {
          return res.status(400).json({
            error: `Question « ${p.question.slice(0, 48)}${p.question.length > 48 ? "…" : ""} » : le déclencheur du formulaire doit correspondre à une réponse renseignée.`,
          });
        }
      }

      const slug = await slugEvenementUnique();

      const createdEvent = await prisma.$transaction(async (tx) => {
        const event = await tx.event.create({
          data: {
            userId,
            title: eventTitle,
            slug,
            description: descriptionInit,
            status: "PUBLISHED",
            visibility: EVENT_VISIBILITY.PRIVATE,
            /** Mini-site auto (Lot 1) — n’ouvre pas Discover / PUBLIC. */
            landingEnabled: true,
            /** Régie : premier sondage sélectionné, vote fermé jusqu’à « Lancer le vote » */
            liveState: "WAITING",
            voteState: "CLOSED",
            displayState: "WAITING",
            autoReveal: true,
            autoRevealDelaySec: 5,
            /** Lot 3 — instantané modèle (indépendant ensuite). */
            ...tplSnap.settings,
            /** Lot 2 — profil + snapshot À propos (onlyEmpty après modèle). */
            ...orgSnap.data,
            /** Titre/description saisis priment sur le modèle. */
            ...(descriptionInit != null ? { description: descriptionInit } : {}),
          },
        });

        let premierId = null;
        for (let i = 0; i < saisis.length; i++) {
          const e = saisis[i];
          const poll = await tx.poll.create({
            data: {
              eventId: event.id,
              title: e.question,
              question: e.question,
              description: e.descriptionNorm?.value ?? null,
              contestPrize: e.type === "CONTEST_ENTRY" ? e.contestPrize : null,
              contestWinnerCount:
                e.type === "CONTEST_ENTRY" ? e.contestWinnerCount : 1,
              type: e.type === "LEAD" ? "SINGLE_CHOICE" : e.type,
              ...(e.lotAData || {}),
              openTextPublic: Boolean(e.openTextPublic),
              leadEnabled: requiresFormOnPositiveAnswer(e.type),
              ...formCreateDataForPollType(e.type, {
                formTemplateKey: e.formTemplateKey,
                formDefinition: e.formDefinition,
              }),
              status: i === 0 ? "ACTIVE" : "DRAFT",
              order: i,
              options: {
                create: e.labels.map((label, order) => ({
                  label,
                  order,
                  isCorrect: e.type === "QUIZ" ? order === e.quizCorrectOrder : false,
                })),
              },
            },
            include: {
              options: { orderBy: { order: "asc" } },
            },
          });
          if (requiresFormOnPositiveAnswer(e.type)) {
            const trigger = poll.options.find(
              (opt) => opt.order === e.leadTriggerOrder,
            );
            await tx.poll.update({
              where: { id: poll.id },
              data: { leadTriggerOptionId: trigger?.id ?? poll.options[0]?.id ?? null },
            });
          }
          if (i === 0) premierId = poll.id;
        }

        await tx.event.update({
          where: { id: event.id },
          data: { activePollId: premierId },
        });

        return { eventId: event.id, firstPollId: premierId };
      });

      if (!createdEvent.firstPollId) {
        return res.status(201).json({
          eventId: createdEvent.eventId,
          eventSlug: slug,
          activePollId: null,
          polls: [],
        });
      }

      const full = await loadPollFull(createdEvent.firstPollId);
      if (!full) {
        return res.status(500).json({ error: "Création incomplète." });
      }
      return res.status(201).json({
        ...pollToJson(full),
        activePollId: createdEvent.firstPollId,
      });
    }

    /** --- Mode legacy : une seule question --- */
    const title = body.title;
    const question = body.question;
    const optionsInput = body.options;
    const typeRaw = body.type;
    const contestWinnerCount = normalizeContestWinnerCount(
      body.contestWinnerCount,
    );

    let titleTrim;
    let questionTrim;
    const rawTitle = typeof title === "string" ? title.trim() : "";
    const rawQuestion = typeof question === "string" ? question.trim() : "";
    if (rawQuestion !== "") {
      questionTrim = rawQuestion;
      /** Titre d’événement séparé si fourni (home multi + fallback legacy) */
      titleTrim = rawTitle !== "" ? rawTitle : rawQuestion;
    } else if (rawTitle !== "") {
      titleTrim = rawTitle;
      questionTrim = rawTitle;
    } else {
      return res.status(400).json({
        error:
          'Fournis une "question" ou un "title" (chaîne non vide) pour le sondage, ou un tableau "polls" pour plusieurs questions.',
      });
    }

    if (!Array.isArray(optionsInput)) {
      return res.status(400).json({
        error: 'Le champ "options" doit être un tableau.',
      });
    }

    let labels = normaliserLibellesOptions(optionsInput);
    const pollTypeParsedEarly = parseTypeSondage(
      typeof body.type === "string" ? body.type.trim().toUpperCase() : body.type,
    );

    if (
      pollTypeParsedEarly !== "OPEN_TEXT" &&
      pollTypeParsedEarly !== "WORD_CLOUD" &&
      labels.length < 2
    ) {
      return res.status(400).json({
        error: "Au moins 2 options non vides sont requises.",
      });
    }
    if (pollTypeParsedEarly === "OPEN_TEXT" || pollTypeParsedEarly === "WORD_CLOUD") {
      labels = [];
    }
    const legacyOptionCount = validateOptionCount(labels);
    if (!legacyOptionCount.ok) {
      return res.status(400).json({ error: legacyOptionCount.error });
    }
    const legacyQuestionLength = validateQuestionTextLength(questionTrim);
    if (!legacyQuestionLength.ok) {
      return res.status(400).json({ error: legacyQuestionLength.error });
    }
    if (isDisallowedDemoQuestionText(questionTrim)) {
      return res.status(400).json({
        error:
          "Remplacez le texte de démonstration par une vraie question pour vos participants.",
      });
    }

    const pollTypeParsed = parseTypeSondage(typeRaw);
    const lotALegacy = resolveLotACreateFields(pollTypeParsed, body, labels);
    if ((pollTypeParsed === "RATING" || pollTypeParsed === "RANKING") && !lotALegacy.ok) {
      return res.status(400).json({ error: lotALegacy.error });
    }
    if (pollTypeParsed === "RATING" || pollTypeParsed === "RANKING") {
      labels = lotALegacy.labels;
    }
    const legacyPrize = validateContestPrizeInput(body.contestPrize, {
      required: pollTypeParsed === "CONTEST_ENTRY",
    });
    if (!legacyPrize.ok) {
      return res.status(400).json({ error: legacyPrize.error });
    }
    const contestPrize = legacyPrize.value;
    if (!pollTypeParsed) {
      return res.status(400).json({
        error:
          'Le type doit être "SINGLE_CHOICE", "MULTIPLE_CHOICE", "LEAD", "CONTEST_ENTRY" ou "QUIZ".',
      });
    }
    let leadTriggerOrder = normalizeLeadTriggerOrder(
      body.leadTriggerOrder,
      labels.length,
    );
    let quizCorrectOrder = normalizeQuizCorrectOrder(
      body.quizCorrectOrder,
      labels.length,
    );
    if (optionRowsHaveEmpty(optionsInput)) {
      if (pollTypeParsed === "LEAD" || pollTypeParsed === "CONTEST_ENTRY") {
        const remappedLead = remapOrderIgnoringEmptyRows(
          optionsInput,
          body.leadTriggerOrder ?? 0,
        );
        if (!remappedLead.ok) {
          return res.status(400).json({
            error:
              "Le déclencheur du formulaire doit correspondre à une réponse renseignée.",
          });
        }
        leadTriggerOrder = remappedLead.order;
      }
      if (pollTypeParsed === "QUIZ") {
        const remappedQuiz = remapOrderIgnoringEmptyRows(
          optionsInput,
          body.quizCorrectOrder,
        );
        quizCorrectOrder = remappedQuiz.ok ? remappedQuiz.order : null;
      }
    }
    if (pollTypeParsed === "QUIZ" && quizCorrectOrder == null) {
      return res
        .status(400)
        .json({ error: "QUIZ: une seule bonne réponse doit être définie." });
    }

    const slug = await slugEvenementUnique();
    const descriptionInit = extraireDescriptionCreation(body);
    const tplSnapLegacy = await resolveEventTemplateForEventCreate(
      prisma,
      userId,
      body.eventTemplateId,
    );
    if (!tplSnapLegacy.ok) {
      return res.status(tplSnapLegacy.status).json({
        error: tplSnapLegacy.error,
        code: tplSnapLegacy.code,
      });
    }
    const orgSnapLegacy = await resolveOrganizerSnapshotForEventCreate(
      prisma,
      userId,
      body.organizerProfileId,
      tplSnapLegacy.settings,
    );
    if (!orgSnapLegacy.ok) {
      return res.status(orgSnapLegacy.status).json({
        error: orgSnapLegacy.error,
        code: orgSnapLegacy.code,
      });
    }

    const pollDescLegacy = Object.prototype.hasOwnProperty.call(
      body,
      "description",
    )
      ? normalizePollDescription(body.description)
      : { ok: true, value: null };
    if (!pollDescLegacy.ok) {
      return res
        .status(pollDescLegacy.status || 400)
        .json({ error: pollDescLegacy.error });
    }

    const pollId = await prisma.$transaction(async (tx) => {
      const event = await tx.event.create({
        data: {
          userId,
          title: titleTrim,
          slug,
          description: descriptionInit,
          status: "PUBLISHED",
          visibility: EVENT_VISIBILITY.PRIVATE,
          /** Mini-site auto (Lot 1) — n’ouvre pas Discover / PUBLIC. */
          landingEnabled: true,
          /** Régie : sondage actif affichable, vote fermé jusqu’à POST /polls/:id/open */
          liveState: "WAITING",
          voteState: "CLOSED",
          displayState: "WAITING",
          autoReveal: true,
          autoRevealDelaySec: 5,
          /** Lot 3 — instantané modèle. */
          ...tplSnapLegacy.settings,
          /** Lot 2 — profil + snapshot À propos (onlyEmpty après modèle). */
          ...orgSnapLegacy.data,
          ...(descriptionInit != null ? { description: descriptionInit } : {}),
        },
      });

      const poll = await tx.poll.create({
        data: {
          eventId: event.id,
          title: questionTrim,
          question: questionTrim,
          description: pollDescLegacy.value,
          contestPrize: pollTypeParsed === "CONTEST_ENTRY" ? contestPrize : null,
          contestWinnerCount:
            pollTypeParsed === "CONTEST_ENTRY" ? contestWinnerCount : 1,
          type: pollTypeParsed === "LEAD" ? "SINGLE_CHOICE" : pollTypeParsed,
          ...((pollTypeParsed === "RATING" || pollTypeParsed === "RANKING")
            ? lotALegacy.data
            : {}),
          openTextPublic:
            pollTypeParsed === "OPEN_TEXT" && body.openTextPublic === true,
          leadEnabled: requiresFormOnPositiveAnswer(pollTypeParsed),
          ...formCreateDataForPollType(pollTypeParsed),
          status: "ACTIVE",
          order: 0,
          options: {
            create: labels.map((label, order) => ({
              label,
              order,
              isCorrect:
                pollTypeParsed === "QUIZ" ? order === quizCorrectOrder : false,
            })),
          },
        },
        include: {
          options: { orderBy: { order: "asc" } },
        },
      });
      if (requiresFormOnPositiveAnswer(pollTypeParsed)) {
        const trigger = poll.options.find((opt) => opt.order === leadTriggerOrder);
        await tx.poll.update({
          where: { id: poll.id },
          data: { leadTriggerOptionId: trigger?.id ?? poll.options[0]?.id ?? null },
        });
      }

      await tx.event.update({
        where: { id: event.id },
        data: { activePollId: poll.id },
      });
      return poll.id;
    });

    const full = await loadPollFull(pollId);
    res.status(201).json({
      ...pollToJson(full),
      activePollId: pollId,
    });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: "Impossible de créer le sondage." });
  }
});

/**
 * PERF.4.3 — statuts de participation groupés pour une session et un événement.
 * N’expose ni choix, ni classement, ni texte, ni session d’un autre participant.
 */
app.post("/events/:eventId/participation-status", optionalAuth, async (req, res) => {
  try {
    const result = await loadEventParticipationStatuses(prisma, {
      eventId: req.params.eventId,
      voterSessionId: req.body?.voterSessionId,
      pollIds: req.body?.pollIds,
    });
    if (!result.ok) {
      return res.status(result.status).json({ error: result.error });
    }
    return res.json({ statuses: result.statuses });
  } catch (e) {
    console.error("POST /events/:eventId/participation-status", e);
    return res.status(500).json({ error: "Erreur serveur." });
  }
});

/**
 * Indique seulement si cette session a déjà participé.
 * Aucun choix, aucun classement et aucun identifiant de session n’est renvoyé.
 */
app.get("/polls/:pollId/participation-status", optionalAuth, async (req, res) => {
  try {
    const pollId = String(req.params.pollId || "").trim();
    const voterSessionId =
      typeof req.query.voterSessionId === "string"
        ? req.query.voterSessionId.trim()
        : "";
    if (!pollId || !voterSessionId) {
      return res.status(400).json({ error: "Participation incomplète." });
    }
    const poll = await prisma.poll.findUnique({
      where: { id: pollId },
      select: { id: true },
    });
    if (!poll) {
      return res.status(404).json({ error: "Sondage introuvable" });
    }
    if (await pollIsAdvancedQuizMember(prisma, poll.id)) {
      return res.status(404).json({ error: "Sondage introuvable" });
    }
    const [vote, ranking, contribution] = await Promise.all([
      prisma.vote.findFirst({
        where: { pollId, voterSessionId },
        select: { id: true },
      }),
      prisma.pollRanking.findFirst({
        where: { pollId, voterSessionId },
        select: { id: true },
      }),
      prisma.pollContribution.findFirst({
        where: { pollId, voterSessionId },
        select: { id: true },
      }),
    ]);
    return res.json({ participated: Boolean(vote || ranking || contribution) });
  } catch (e) {
    console.error("GET /polls/:pollId/participation-status", e);
    return res.status(500).json({ error: "Erreur serveur." });
  }
});

app.get("/polls/:pollId", optionalAuth, async (req, res) => {
  try {
    const poll = await loadPollFull(req.params.pollId);
    if (!poll) {
      return res.status(404).json({ error: "Sondage introuvable" });
    }
    if (await pollIsAdvancedQuizMember(prisma, poll.id)) {
      return res.status(404).json({ error: "Sondage introuvable" });
    }
    const eventMeta = poll.event || {};
    const gate = resolvePublicTestParticipationGate(
      {
        id: eventMeta.id || poll.eventId,
        visibility: eventMeta.visibility,
        isLiveConsumed: eventMeta.isLiveConsumed,
        userId: eventMeta.userId,
      },
      req,
    );
    if (gate.locked && !gate.allowed) {
      return res.status(403).json({
        error: gate.message,
        code: PUBLIC_TEST_PARTICIPATION_LOCKED,
        ...buildPublicTestWaitingPayload({
          slug: eventMeta.slug,
          title: eventMeta.title,
          startsAt: eventMeta.startsAt,
        }),
      });
    }
    if (gate.locked && gate.allowed && (eventMeta.id || poll.eventId)) {
      setRehearsalGrantCookie(res, eventMeta.id || poll.eventId);
    }
    res.json(pollToJson(poll));
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: "Erreur serveur." });
  }
});

/**
 * PATCH /events/:eventId/polls/reorder
 * Body: { pollIds: string[] } OU { pollId, direction: "up"|"down" }
 * Ne modifie jamais activePollId.
 */
app.patch("/events/:eventId/polls/reorder", requireAuth, async (req, res) => {
  const { eventId } = req.params;
  try {
    const owned = await assertEventOwnedBy(eventId, req.userId);
    if (!owned.ok) {
      return res.status(owned.status).json({ error: "Événement introuvable." });
    }
    const event = await prisma.event.findUnique({
      where: { id: eventId },
      select: { id: true, isLocked: true, activePollId: true },
    });
    if (!event) {
      return res.status(404).json({ error: "Événement introuvable." });
    }
    const reorderGuard = evaluatePlaylistReorderGuards({
      isLocked: event.isLocked,
    });
    if (!reorderGuard.ok) {
      return res.status(reorderGuard.status).json({ error: reorderGuard.error });
    }

    const body = req.body ?? {};
    if (
      !Array.isArray(body.pollIds) &&
      !(typeof body.pollId === "string" && body.direction != null)
    ) {
      return res.status(400).json({
        error:
          'Fournis "pollIds" (tableau) ou "pollId" + "direction" ("up"|"down").',
      });
    }

    const applied = await applyEventPollsReorder(prisma, {
      eventId,
      pollIdsOrdered: Array.isArray(body.pollIds) ? body.pollIds : undefined,
      pollId: typeof body.pollId === "string" ? body.pollId : undefined,
      direction: body.direction,
    });
    if (!applied.ok) {
      return res.status(applied.status).json({ error: applied.error });
    }

    await emitEventLiveUpdated(io, eventId);
    return res.json({
      ok: true,
      activePollId: applied.activePollId,
      polls: applied.polls,
    });
  } catch (e) {
    console.error("patch /events/:eventId/polls/reorder", e);
    return res.status(500).json({ error: "Erreur serveur." });
  }
});

/**
 * DELETE /polls/:pollId
 * Body optionnel : { confirmWipeTestData: true } (TEST + données associées).
 * Les gardes sont réévaluées dans la transaction de suppression.
 */
app.delete("/polls/:pollId", requireAuth, async (req, res) => {
  const { pollId } = req.params;
  try {
    const pOwn = await assertPollOwnedBy(pollId, req.userId);
    if (!pOwn.ok) {
      return res.status(pOwn.status).json({ error: "Sondage introuvable." });
    }
    const poll = await prisma.poll.findUnique({
      where: { id: pollId },
      select: { id: true, eventId: true },
    });
    if (!poll) {
      return res.status(404).json({ error: "Sondage introuvable." });
    }

    const body = req.body ?? {};
    const wipeQuery = String(req.query?.confirmWipeTestData || "")
      .toLowerCase()
      .trim();
    const confirmWipeTestData =
      body.confirmWipeTestData === true ||
      wipeQuery === "1" ||
      wipeQuery === "true";

    const applied = await applyEventPollDelete(prisma, {
      eventId: poll.eventId,
      pollId: poll.id,
      confirmWipeTestData,
    });
    if (!applied.ok) {
      return res.status(applied.status).json({
        error: applied.error,
        code: applied.code || undefined,
        requiresWipeConfirm: Boolean(applied.requiresWipeConfirm),
      });
    }

    await clearLiveResumePointIfPollGone(poll.eventId, applied.deletedPollId);
    await emitEventLiveUpdated(io, poll.eventId);
    return res.json({
      ok: true,
      deletedPollId: applied.deletedPollId,
      activePollId: applied.activePollId,
      polls: applied.polls,
    });
  } catch (e) {
    console.error("delete /polls/:pollId", e);
    return res.status(500).json({ error: "Erreur serveur." });
  }
});

app.patch("/polls/:pollId", requireAuth, async (req, res) => {
  const { pollId } = req.params;
  try {
    const pOwn = await assertPollOwnedBy(pollId, req.userId);
    if (!pOwn.ok) {
      return res.status(pOwn.status).json({ error: "Sondage introuvable." });
    }
    if (await refuseClassicRegieOnAdvancedQuizMember(pollId, res)) return;
    const body = req.body ?? {};
    const poll = await prisma.poll.findUnique({
      where: { id: pollId },
      select: {
        id: true,
        type: true,
        eventId: true,
        question: true,
        description: true,
        contestPrize: true,
        leadTriggerOptionId: true,
        status: true,
        leadEnabled: true,
        quizRevealed: true,
        ratingScale: true,
        formDefinition: true,
        formTemplateKey: true,
        options: {
          select: { id: true, order: true, label: true },
          orderBy: { order: "asc" },
        },
        event: {
          select: {
            isLocked: true,
            isLiveConsumed: true,
            consultationMode: true,
            voteState: true,
            activePollId: true,
            selfServiceOpen: true,
            selfServiceSelectedPollIds: true,
          },
        },
        _count: { select: { votes: true, leads: true } },
      },
    });
    if (!poll) {
      return res.status(404).json({ error: "Sondage introuvable." });
    }

    const typeResolution = resolvePatchPollTypeChange({
      poll,
      bodyHasType: Object.prototype.hasOwnProperty.call(body, "type"),
      bodyType: body.type,
    });
    if (!typeResolution.ok) {
      return res.status(typeResolution.status).json({
        error: typeResolution.error || "Type de question non supporté.",
      });
    }
    const nextType = typeResolution.nextLogicalType;
    const wantsTypeChange = typeResolution.wantsTypeChange;

    const wantsQuizCorrectChange = pollPatchRequestsQuizCorrectChange(
      body,
      nextType,
    );
    const optionsReq = resolvePatchOptionsRequest(body, nextType);
    if (optionsReq.invalidShape) {
      return res.status(400).json({
        error: "options doit être un tableau de libellés.",
      });
    }
    const wantsOptionsChange =
      optionsReq.requested ||
      (nextType === "RATING" &&
        Object.prototype.hasOwnProperty.call(body, "ratingScale") &&
        String(body.ratingScale || "") !== String(poll.ratingScale || ""));
    const wantsFormDefinition =
      Object.prototype.hasOwnProperty.call(body, "formDefinition") ||
      Object.prototype.hasOwnProperty.call(body, "formTemplateKey");
    const descPatch = resolvePollDescriptionPatch(body);
    if (!descPatch.ok) {
      return res.status(descPatch.status || 400).json({ error: descPatch.error });
    }
    const descriptionChanging =
      descPatch.present &&
      !isPollDescriptionUnchanged(poll.description, descPatch.value);
    // État réel au moment de la requête (rechargé ci-dessous si changement).
    let pollOpenForVotes = isPollOpenForVotes({
      consultationMode: poll.event?.consultationMode,
      voteState: poll.event?.voteState,
      activePollId: poll.event?.activePollId,
      pollId: poll.id,
      pollStatus: poll.status,
      pollType: poll.type,
      selfServiceOpen: poll.event?.selfServiceOpen,
      selectedPollIds: poll.event?.selfServiceSelectedPollIds,
      isLocked: poll.event?.isLocked,
      canAcceptSelfServiceVote,
    });
    let descGuard = evaluatePollDescriptionChangeGuards({
      isLocked: poll.event?.isLocked,
      descriptionChanging,
      pollOpenForVotes,
    });
    if (!descGuard.ok) {
      return res.status(descGuard.status).json({ error: descGuard.error });
    }
    /**
     * GQ.1 — relecture juste avant écriture si la description change :
     * couvre l’ouverture d’un vote entre ouverture du formulaire et enregistrement.
     */
    if (descriptionChanging) {
      const fresh = await prisma.poll.findUnique({
        where: { id: pollId },
        select: {
          id: true,
          status: true,
          type: true,
          description: true,
          event: {
            select: {
              isLocked: true,
              consultationMode: true,
              voteState: true,
              activePollId: true,
              selfServiceOpen: true,
              selfServiceSelectedPollIds: true,
            },
          },
        },
      });
      if (!fresh) {
        return res.status(404).json({ error: "Sondage introuvable." });
      }
      pollOpenForVotes = isPollOpenForVotes({
        consultationMode: fresh.event?.consultationMode,
        voteState: fresh.event?.voteState,
        activePollId: fresh.event?.activePollId,
        pollId: fresh.id,
        pollStatus: fresh.status,
        pollType: fresh.type,
        selfServiceOpen: fresh.event?.selfServiceOpen,
        selectedPollIds: fresh.event?.selfServiceSelectedPollIds,
        isLocked: fresh.event?.isLocked,
        canAcceptSelfServiceVote,
      });
      descGuard = evaluatePollDescriptionChangeGuards({
        isLocked: fresh.event?.isLocked,
        descriptionChanging: !isPollDescriptionUnchanged(
          fresh.description,
          descPatch.value,
        ),
        pollOpenForVotes,
      });
      if (!descGuard.ok) {
        return res.status(descGuard.status).json({ error: descGuard.error });
      }
    }
    const guard = evaluatePollPatchGuards({
      isLocked: poll.event?.isLocked,
      isLiveConsumed: poll.event?.isLiveConsumed,
      voteCount: await pollParticipationCount(
        prisma,
        poll.id,
        poll._count?.votes ?? 0,
      ),
      leadsCount: poll._count?.leads ?? 0,
      quizRevealed: poll.quizRevealed,
      wantsQuizCorrectChange,
      wantsOptionsChange,
      wantsTypeChange,
    });
    if (!guard.ok) {
      return res.status(guard.status).json({ error: guard.error });
    }

    /** @type {import("@prisma/client").Prisma.PollUpdateInput} */
    const data = {};
    if (nextType === "RATING") {
      if (Object.prototype.hasOwnProperty.call(body, "ratingMinLabel")) {
        const ratingLabels = resolveLotACreateFields("RATING", body, []);
        if (!ratingLabels.ok) {
          return res.status(400).json({ error: ratingLabels.error });
        }
        data.ratingMinLabel = ratingLabels.data.ratingMinLabel;
      }
      if (Object.prototype.hasOwnProperty.call(body, "ratingMaxLabel")) {
        const ratingLabels = resolveLotACreateFields("RATING", body, []);
        if (!ratingLabels.ok) {
          return res.status(400).json({ error: ratingLabels.error });
        }
        data.ratingMaxLabel = ratingLabels.data.ratingMaxLabel;
      }
    }
    if (
      nextType === "OPEN_TEXT" &&
      Object.prototype.hasOwnProperty.call(body, "openTextPublic")
    ) {
      const contributionCount = await pollParticipationCount(
        prisma,
        poll.id,
        poll._count?.votes ?? 0,
      );
      if (contributionCount > 0) {
        return res.status(409).json({
          error:
            "La publication ne peut plus être modifiée après la première contribution.",
        });
      }
      data.openTextPublic = body.openTextPublic === true;
    }
    if (
      nextType === "RANKING" &&
      Object.prototype.hasOwnProperty.call(body, "rankingShuffle")
    ) {
      const rankingCount = await pollParticipationCount(
        prisma,
        poll.id,
        poll._count?.votes ?? 0,
      );
      if (rankingCount > 0) {
        return res.status(409).json({
          error:
            "L’ordre du classement ne peut plus être modifié après la première participation.",
        });
      }
      data.rankingShuffle = body.rankingShuffle !== false;
    }
    if (typeof body.question === "string") {
      const q = body.question.trim();
      const previousQuestion = String(poll.question || "").trim();
      const unchangedHistorical =
        previousQuestion.length > 2000 && q === previousQuestion;
      if (!unchangedHistorical) {
        const questionLength = validateQuestionTextLength(q);
        if (!questionLength.ok) {
          return res.status(400).json({ error: questionLength.error });
        }
        if (q !== previousQuestion && isDisallowedDemoQuestionText(q)) {
          return res.status(400).json({
            error:
              "Remplacez le texte de démonstration par une vraie question pour vos participants.",
          });
        }
      } else if (!q) {
        return res
          .status(400)
          .json({ error: "question requise (1 à 2000 caractères)." });
      }
      data.question = q;
      data.title = q.length > 120 ? `${q.slice(0, 117)}…` : q;
    }
    if (descriptionChanging) {
      data.description = descPatch.value;
    }

    if (wantsTypeChange) {
      // Relecture juste avant écriture : votes et contacts réels, pas le compteur client.
      const freshTypeState = await prisma.poll.findUnique({
        where: { id: pollId },
        select: {
          _count: { select: { votes: true, leads: true } },
          event: { select: { isLocked: true, isLiveConsumed: true } },
        },
      });
      if (!freshTypeState) {
        return res.status(404).json({ error: "Sondage introuvable." });
      }
      const freshTypeGuard = evaluatePollPatchGuards({
        isLocked: freshTypeState.event?.isLocked,
        isLiveConsumed: freshTypeState.event?.isLiveConsumed,
        voteCount: await pollParticipationCount(
          prisma,
          pollId,
          freshTypeState._count?.votes ?? 0,
        ),
        leadsCount: freshTypeState._count?.leads ?? 0,
        wantsTypeChange: true,
      });
      if (!freshTypeGuard.ok) {
        return res.status(freshTypeGuard.status).json({
          error: freshTypeGuard.error,
        });
      }
      const typePatch = typeChangePersistencePatch(nextType);
      if (!typePatch || !PRISMA_POLL_TYPES.includes(String(typePatch.type))) {
        return res.status(400).json({
          error: "Type de question non supporté.",
        });
      }
      Object.assign(data, typePatch);
    }

    const isContestEntry = nextType === "CONTEST_ENTRY";
    const isLeadLike = isContestEntry || nextType === "LEAD";
    const isQuiz = nextType === "QUIZ";
    if (isContestEntry) {
      if (Object.prototype.hasOwnProperty.call(body, "contestPrize")) {
        const previousPrize = String(poll.contestPrize || "").trim();
        const prizeCheck = validateContestPrizeInput(body.contestPrize, {
          required: wantsTypeChange || Boolean(previousPrize),
        });
        if (!prizeCheck.ok) {
          return res.status(400).json({ error: prizeCheck.error });
        }
        data.contestPrize = prizeCheck.value;
      } else if (wantsTypeChange && isContestEntry) {
        return res.status(400).json({
          error:
            "Précisez le lot à gagner pour rendre le concours clair pour les participants.",
        });
      }
      if (Object.prototype.hasOwnProperty.call(body, "contestWinnerCount")) {
        data.contestWinnerCount = normalizeContestWinnerCount(
          body.contestWinnerCount,
        );
      }
    }

    let formDefinitionUpdated = false;
    if (wantsFormDefinition) {
      if (!isLeadLike) {
        return res.status(400).json({
          error: "formDefinition réservé aux questions Lead / Concours.",
        });
      }
      const kind = isContestEntry ? "CONTEST_ENTRY" : "LEAD";
      const prevDef = resolvePollFormDefinition(poll);
      const limits = validateClientFormDefinitionLimits(body.formDefinition);
      if (!limits.ok) {
        return res.status(400).json({
          error: limits.error,
          code: limits.code,
        });
      }
      const sanitized = sanitizeClientFormDefinition(body.formDefinition, kind);
      if (!sanitized) {
        return res.status(400).json({
          error: "formDefinition invalide.",
          code: "FORM_DEFINITION_INVALID",
        });
      }
      if (typeof body.formTemplateKey === "string" && body.formTemplateKey.trim()) {
        sanitized.templateKey = body.formTemplateKey.trim().slice(0, 64);
      }
      if (!definitionAllowsContestRules(sanitized, kind)) {
        return res.status(400).json({
          error:
            "Concours : le formulaire doit permettre un prénom et au moins un email ou téléphone (D2).",
          code: "FORM_CONTEST_RULES",
        });
      }
      const leadRows = await prisma.leadCapture.findMany({
        where: { pollId },
        select: { answers: true },
      });
      const usage = collectUsedFormIdsFromAnswers(
        leadRows.map((r) => r.answers),
      );
      const lock = evaluateFormDefinitionSoftLock(prevDef, sanitized, usage);
      if (!lock.ok) {
        return res.status(lock.status).json({
          error: lock.error,
          code: lock.code,
        });
      }
      data.formDefinition = sanitized;
      data.formTemplateKey =
        typeof body.formTemplateKey === "string" && body.formTemplateKey.trim()
          ? body.formTemplateKey.trim().slice(0, 64)
          : sanitized.templateKey;
      data.formSchemaVersion = sanitized.version || 1;
      formDefinitionUpdated = true;
    }

    let optionsUpdated = false;
    let quizCorrectUpdated = false;

    // Concours : options Oui/Non fixes — forcer le remplacement si type → CONTEST.
    const forceContestOptions =
      wantsTypeChange && isContestEntry && (poll._count?.votes ?? 0) === 0;
    const forceRatingOptions = wantsTypeChange && nextType === "RATING";
    const forceContributionClear =
      wantsTypeChange &&
      (nextType === "OPEN_TEXT" || nextType === "WORD_CLOUD");
    if (forceContributionClear) {
      if (
        (await pollParticipationCount(
          prisma,
          poll.id,
          poll._count?.votes ?? 0,
        )) > 0
      ) {
        return res.status(409).json({
          error: "Impossible de modifier le type : des participations existent déjà.",
        });
      }
      await prisma.pollOption.deleteMany({ where: { pollId } });
    }
    if (wantsOptionsChange || forceContestOptions || forceRatingOptions) {
      // Garde-fou : ne jamais supprimer des options si des votes existent
      // (onDelete Cascade sur Vote) — déjà bloqué par evaluatePollPatchGuards.
      if (
        (await pollParticipationCount(
          prisma,
          poll.id,
          poll._count?.votes ?? 0,
        )) > 0
      ) {
        return res.status(409).json({
          error:
            "Impossible de modifier les réponses : des votes existent déjà.",
        });
      }
      let labelsForPatch = forceContestOptions
        ? ["Oui", "Non"]
        : forceRatingOptions && !optionsReq.options
          ? []
          : optionsReq.options || [];
      if (nextType === "RATING") {
        const historical =
          !poll.ratingScale &&
          !body.ratingScale &&
          !resolveRatingScale({ ...poll, options: poll.options });
        if (historical) {
          labelsForPatch = (poll.options || []).map((opt) => String(opt.label || ""));
        } else {
          const ratingPatch = resolveLotACreateFields("RATING", body, labelsForPatch);
          if (!ratingPatch.ok) {
            return res.status(400).json({ error: ratingPatch.error });
          }
          labelsForPatch = ratingPatch.labels;
          data.ratingScale = ratingPatch.data.ratingScale;
          data.ratingMinLabel = ratingPatch.data.ratingMinLabel;
          data.ratingMaxLabel = ratingPatch.data.ratingMaxLabel;
        }
      }
      if (nextType === "RANKING") {
        const rankingPatch = resolveLotACreateFields(
          "RANKING",
          body,
          Array.isArray(labelsForPatch)
            ? labelsForPatch.map((x) => String(x ?? "").trim()).filter(Boolean)
            : [],
        );
        if (!rankingPatch.ok) {
          return res.status(400).json({ error: rankingPatch.error });
        }
        data.rankingShuffle = rankingPatch.data.rankingShuffle;
      }
      const filteredPatchLabels = Array.isArray(labelsForPatch)
        ? labelsForPatch
            .map((x) =>
              typeof x === "string"
                ? x.trim()
                : x && typeof x === "object" && typeof x.label === "string"
                  ? x.label.trim()
                  : "",
            )
            .filter(Boolean)
        : [];
      let quizCorrectOrder = null;
      if (isQuiz) {
        quizCorrectOrder = normalizeQuizCorrectOrder(
          body.quizCorrectOrder,
          filteredPatchLabels.length,
        );
        if (optionRowsHaveEmpty(labelsForPatch)) {
          const remappedQuiz = remapOrderIgnoringEmptyRows(
            labelsForPatch,
            body.quizCorrectOrder,
          );
          quizCorrectOrder = remappedQuiz.ok ? remappedQuiz.order : null;
        }
        if (quizCorrectOrder == null) {
          return res.status(400).json({
            error: "QUIZ: une seule bonne réponse doit être définie.",
          });
        }
      }
      let leadTriggerOrder = normalizeLeadTriggerOrder(
        body.leadTriggerOrder,
        filteredPatchLabels.length,
      );
      if (
        optionRowsHaveEmpty(labelsForPatch) &&
        (nextType === "LEAD" || isContestEntry)
      ) {
        const remappedLead = remapOrderIgnoringEmptyRows(
          labelsForPatch,
          body.leadTriggerOrder ?? 0,
        );
        if (!remappedLead.ok) {
          return res.status(400).json({
            error:
              "Le déclencheur du formulaire doit correspondre à une réponse renseignée.",
          });
        }
        leadTriggerOrder = remappedLead.order;
      }
      const applied = await applyPollOptionsPatch(prisma, {
        pollId,
        labelsRaw: labelsForPatch,
        isQuiz,
        quizCorrectOrder,
        leadEnabled: nextType === "LEAD" || isContestEntry,
        leadTriggerOrder,
        maxOptions: Math.max(
          32,
          Array.isArray(poll.options) ? poll.options.length : 0,
        ),
        wantsTypeChange,
        pollData: data,
      });
      if (!applied.ok) {
        return res.status(applied.status).json({ error: applied.error });
      }
      optionsUpdated = true;
      if (isQuiz) quizCorrectUpdated = true;
      for (const key of Object.keys(data)) delete data[key];
    } else if (isQuiz && wantsQuizCorrectChange) {
      const quizCorrectOrder = normalizeQuizCorrectOrder(
        body.quizCorrectOrder,
        poll.options.length,
      );
      if (quizCorrectOrder == null) {
        return res
          .status(400)
          .json({ error: "QUIZ: une seule bonne réponse doit être définie." });
      }
      const target = poll.options[quizCorrectOrder];
      if (!target) {
        return res
          .status(400)
          .json({ error: "QUIZ: bonne réponse introuvable." });
      }
      await prisma.$transaction([
        prisma.pollOption.updateMany({
          where: { pollId },
          data: { isCorrect: false },
        }),
        prisma.pollOption.update({
          where: { id: target.id },
          data: { isCorrect: true },
        }),
      ]);
      quizCorrectUpdated = true;
    }

    let leadTriggerUpdated = false;
    if (
      !optionsUpdated &&
      (nextType === "LEAD" || isContestEntry) &&
      Object.prototype.hasOwnProperty.call(body, "leadTriggerOrder")
    ) {
      if ((poll._count?.votes ?? 0) > 0) {
        return res.status(409).json({
          error:
            "Le déclencheur du formulaire ne peut plus être modifié après des votes.",
        });
      }
      const triggerOrder = normalizeLeadTriggerOrder(
        body.leadTriggerOrder,
        Array.isArray(poll.options) ? poll.options.length : 0,
      );
      const target = Array.isArray(poll.options)
        ? poll.options.find((opt) => opt.order === triggerOrder) ||
          poll.options[triggerOrder]
        : null;
      if (!target) {
        return res.status(400).json({
          error: "Déclencheur du formulaire introuvable.",
        });
      }
      if (String(poll.leadTriggerOptionId || "") !== String(target.id)) {
        data.leadTriggerOptionId = target.id;
        leadTriggerUpdated = true;
      }
    }

    if (
      Object.keys(data).length === 0 &&
      !quizCorrectUpdated &&
      !optionsUpdated &&
      !formDefinitionUpdated &&
      !leadTriggerUpdated
    ) {
      return res.status(400).json({ error: "Aucune modification détectée." });
    }

    if (Object.keys(data).length > 0) {
      if (wantsTypeChange) {
        /** @type {{ ok: boolean; status: number; error: string | null }} */
        let typeWrite = { ok: true, status: 200, error: null };
        await prisma.$transaction(async (tx) => {
          const locked = await lockPollRowForMutation(tx, pollId);
          if (!locked) {
            typeWrite = {
              ok: false,
              status: 404,
              error: "Sondage introuvable.",
            };
            return;
          }
          const freshTypeWrite = await tx.poll.findUnique({
            where: { id: pollId },
            select: {
              quizRevealed: true,
              event: { select: { isLocked: true, isLiveConsumed: true } },
              _count: { select: { votes: true, leads: true } },
            },
          });
          if (!freshTypeWrite) {
            typeWrite = {
              ok: false,
              status: 404,
              error: "Sondage introuvable.",
            };
            return;
          }
          const freshTypeWriteGuard = evaluatePollPatchGuards({
            isLocked: freshTypeWrite.event?.isLocked,
            isLiveConsumed: freshTypeWrite.event?.isLiveConsumed,
            voteCount: await pollParticipationCount(
              tx,
              pollId,
              freshTypeWrite._count?.votes ?? 0,
            ),
            leadsCount: freshTypeWrite._count?.leads ?? 0,
            quizRevealed: freshTypeWrite.quizRevealed,
            wantsTypeChange: true,
          });
          if (!freshTypeWriteGuard.ok) {
            typeWrite = {
              ok: false,
              status: freshTypeWriteGuard.status,
              error: freshTypeWriteGuard.error,
            };
            return;
          }
          await tx.poll.update({
            where: { id: pollId },
            data,
          });
        });
        if (!typeWrite.ok) {
          return res.status(typeWrite.status).json({ error: typeWrite.error });
        }
      } else {
        await prisma.poll.update({
          where: { id: pollId },
          data,
        });
      }
    }
    const full = await loadPollFull(pollId);
    if (!full) {
      return res.status(404).json({ error: "Sondage introuvable." });
    }
    // Sync régie / Screen / participants (texte + options).
    await emitPollUpdated(io, pollId);
    if (full.eventId) {
      await emitEventLiveUpdated(io, full.eventId);
    }
    return res.json(pollToJson(full));
  } catch (e) {
    console.error("patch /polls/:pollId", e);
    return res.status(500).json({ error: "Erreur serveur." });
  }
});

app.post(
  "/polls/:pollId/ranking",
  optionalAuth,
  voteIpBurstLimiter,
  voteSessionLimiter,
  async (req, res) => {
    const pollId = req.params.pollId;
    const body = req.body ?? {};
    const voterSessionId =
      typeof body.voterSessionId === "string" ? body.voterSessionId.trim() : "";
    const orderedOptionIds = Array.isArray(body.orderedOptionIds)
      ? body.orderedOptionIds
      : [];
    if (!voterSessionId) {
      return res.status(400).json({
        error: 'Le champ "voterSessionId" (chaîne non vide) est requis.',
      });
    }
    try {
      const pollEvt = await prisma.poll.findUnique({
        where: { id: pollId },
        select: {
          eventId: true,
          event: {
            select: {
              id: true,
              consultationMode: true,
              visibility: true,
              isLiveConsumed: true,
              userId: true,
              startsAt: true,
              slug: true,
              title: true,
            },
          },
        },
      });
      if (pollEvt?.event) {
        const gate = resolvePublicTestParticipationGate(pollEvt.event, req);
        if (gate.locked && !gate.allowed) {
          return res.status(403).json({
            error: gate.message,
            code: PUBLIC_TEST_PARTICIPATION_LOCKED,
            ...buildPublicTestWaitingPayload(pollEvt.event, {
              message: gate.message,
            }),
          });
        }
      }
      if (pollEvt?.eventId) {
        await fermerVoteSiChronoEpuise(io, pollEvt.eventId);
      }
      const result = await submitRanking(prisma, {
        pollId,
        orderedOptionIds,
        voterSessionId,
      });
      if (result.ok) {
        if (req.userId && pollEvt?.eventId) {
          void recordAccountEventParticipation(
            prisma,
            req.userId,
            pollEvt.eventId,
            { pollId, voterSessionId, kind: "ranking" },
          ).catch((err) => {
            console.error("recordAccountEventParticipation", err);
          });
        }
        const poll = await loadPollFull(pollId);
        res.json(pollToJson(poll));
        schedulePollUpdatedAfterVote(io, pollId);
        if (pollEvt?.eventId) {
          void emitEventLiveUpdated(io, pollEvt.eventId);
        }
        return;
      }
      if (result.limitReached) {
        return res.status(403).json({
          error: "LIMIT_REACHED",
          message: "Limite de participants atteinte",
        });
      }
      if (result.alreadyVoted) {
        return res.status(409).json({
          error: result.message || "Vous avez déjà classé cette question.",
        });
      }
      return res.status(400).json({
        error: result.message || "Classement refusé.",
      });
    } catch (e) {
      console.error("poll ranking", e);
      return res.status(500).json({ error: "Erreur serveur." });
    }
  },
);

app.post(
  "/polls/:pollId/contribution",
  optionalAuth,
  voteIpBurstLimiter,
  voteSessionLimiter,
  async (req, res) => {
    const pollId = req.params.pollId;
    const body = req.body ?? {};
    const voterSessionId =
      typeof body.voterSessionId === "string" ? body.voterSessionId.trim() : "";
    if (!voterSessionId) {
      return res.status(400).json({
        error: 'Le champ "voterSessionId" (chaîne non vide) est requis.',
      });
    }
    try {
      const pollEvt = await prisma.poll.findUnique({
        where: { id: pollId },
        select: {
          eventId: true,
          event: {
            select: {
              id: true,
              consultationMode: true,
              visibility: true,
              isLiveConsumed: true,
              userId: true,
              startsAt: true,
              slug: true,
              title: true,
            },
          },
        },
      });
      if (pollEvt?.event) {
        const gate = resolvePublicTestParticipationGate(pollEvt.event, req);
        if (gate.locked && !gate.allowed) {
          return res.status(403).json({
            error: gate.message,
            code: PUBLIC_TEST_PARTICIPATION_LOCKED,
            ...buildPublicTestWaitingPayload(pollEvt.event, {
              message: gate.message,
            }),
          });
        }
      }
      if (pollEvt?.eventId) {
        await fermerVoteSiChronoEpuise(io, pollEvt.eventId);
      }
      const result = await submitContribution(prisma, {
        pollId,
        text: body.text,
        voterSessionId,
      });
      if (result.ok) {
        if (req.userId && pollEvt?.eventId) {
          void recordAccountEventParticipation(
            prisma,
            req.userId,
            pollEvt.eventId,
            { pollId, voterSessionId, kind: "contribution" },
          ).catch((err) => {
            console.error("recordAccountEventParticipation", err);
          });
        }
        const poll = await loadPollFull(pollId);
        res.json(pollToJson(poll));
        schedulePollUpdatedAfterVote(io, pollId);
        if (pollEvt?.eventId) {
          void emitEventLiveUpdated(io, pollEvt.eventId);
        }
        return;
      }
      if (result.limitReached) {
        return res.status(403).json({
          error: "LIMIT_REACHED",
          message: "Limite de participants atteinte",
        });
      }
      if (result.alreadyVoted) {
        return res.status(409).json({
          error:
            result.message ||
            "Vous avez déjà envoyé une contribution pour cette question.",
        });
      }
      return res.status(400).json({
        error: result.error || result.message || "Contribution refusée.",
      });
    } catch (e) {
      console.error("poll contribution", e);
      return res.status(500).json({ error: "Erreur serveur." });
    }
  },
);

app.get("/polls/:pollId/contributions", requireAuth, async (req, res) => {
  const { pollId } = req.params;
  try {
    const owned = await assertPollOwnedBy(pollId, req.userId);
    if (!owned.ok) {
      return res.status(owned.status).json({ error: "Sondage introuvable." });
    }
    const poll = await prisma.poll.findUnique({
      where: { id: pollId },
      select: { id: true, type: true, openTextPublic: true },
    });
    if (!poll || !isContributionPollType(poll.type)) {
      return res.status(400).json({ error: "Cette question n’a pas de contributions." });
    }
    const take = Math.min(
      ORGANIZER_PAGE_SIZE,
      Math.max(1, Number(req.query.limit) || ORGANIZER_PAGE_SIZE),
    );
    const cursor = typeof req.query.cursor === "string" ? req.query.cursor.trim() : "";
    const statusFilter = normalizeModerationStatus(req.query.status);
    const rows = await prisma.pollContribution.findMany({
      where: {
        pollId,
        ...(statusFilter && isOpenTextPollType(poll.type) ? { status: statusFilter } : {}),
      },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: take + 1,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      select: {
        id: true,
        text: true,
        normalizedTerm: true,
        status: true,
        featured: true,
        createdAt: true,
      },
    });
    const hasMore = rows.length > take;
    const page = hasMore ? rows.slice(0, take) : rows;
    const aggregates = await loadContributionAggregates(prisma, poll);
    if (isOpenTextPollType(poll.type)) {
      return res.json({
        ...aggregates.openTextResults,
        items: page.map((row) => ({
          id: row.id,
          text: row.text,
          status: row.status,
          featured: Boolean(row.featured),
          createdAt: row.createdAt.toISOString(),
        })),
        nextCursor: hasMore ? page[page.length - 1]?.id || null : null,
      });
    }
    const termOffset = Math.max(0, Number(req.query.termOffset) || 0);
    const frequencies = await prisma.pollContribution.groupBy({
      by: ["normalizedTerm"],
      where: { pollId },
      _count: { _all: true },
    });
    const terms = await prisma.pollWordTerm.findMany({
      where: { pollId },
      select: { normalizedTerm: true, displayText: true, status: true },
    });
    const countByTerm = new Map(
      frequencies.map((row) => [String(row.normalizedTerm || ""), row._count._all]),
    );
    const orderedTerms = terms
      .map((term) => ({
        term: term.normalizedTerm,
        displayText: term.displayText,
        status: term.status,
        count: countByTerm.get(term.normalizedTerm) || 0,
      }))
      .filter((term) => !statusFilter || term.status === statusFilter)
      .sort((a, b) => b.count - a.count || a.term.localeCompare(b.term, "fr"));
    const termPage = orderedTerms.slice(termOffset, termOffset + take);
    return res.json({
      ...aggregates.wordCloudResults,
      // `terms` devient la page de modération ; conserver l’aperçu public approuvé.
      publicTerms: Array.isArray(aggregates.wordCloudResults?.terms)
        ? aggregates.wordCloudResults.terms
        : [],
      terms: termPage,
      nextTermOffset:
        termOffset + take < orderedTerms.length ? termOffset + take : null,
      items: page.map((row) => ({
        id: row.id,
        text: row.text,
        normalizedTerm: row.normalizedTerm,
        status: row.status,
        createdAt: row.createdAt.toISOString(),
      })),
      nextCursor: hasMore ? page[page.length - 1]?.id || null : null,
    });
  } catch (e) {
    console.error("GET contributions", e);
    return res.status(500).json({ error: "Erreur serveur." });
  }
});

app.post("/polls/:pollId/contributions/:contributionId/moderate", requireAuth, async (req, res) => {
  try {
    const owned = await assertPollOwnedBy(req.params.pollId, req.userId);
    if (!owned.ok) {
      return res.status(owned.status).json({ error: "Sondage introuvable." });
    }
    const status = normalizeModerationStatus(req.body?.status);
    if (!status || status === "PENDING") {
      return res.status(400).json({ error: "État de modération invalide." });
    }
    const poll = await prisma.poll.findUnique({
      where: { id: req.params.pollId },
      select: { id: true, type: true, openTextPublic: true, eventId: true },
    });
    if (!poll || !isOpenTextPollType(poll.type) || !poll.openTextPublic) {
      return res.status(400).json({
        error: "La modération concerne uniquement les textes libres publiables.",
      });
    }
    const updated = await prisma.pollContribution.updateMany({
      where: { id: req.params.contributionId, pollId: poll.id },
      data:
        status === "APPROVED"
          ? { status }
          : { status, featured: false },
    });
    if (!updated.count) {
      return res.status(404).json({ error: "Contribution introuvable." });
    }
    await emitPollUpdated(io, poll.id);
    if (poll.eventId) await emitEventLiveUpdated(io, poll.eventId);
    return res.json({ ok: true, status });
  } catch (e) {
    console.error("moderate contribution", e);
    return res.status(500).json({ error: "Erreur serveur." });
  }
});

app.post("/polls/:pollId/contributions/:contributionId/feature", requireAuth, async (req, res) => {
  try {
    const owned = await assertPollOwnedBy(req.params.pollId, req.userId);
    if (!owned.ok) {
      return res.status(owned.status).json({ error: "Sondage introuvable." });
    }
    const poll = await prisma.poll.findUnique({
      where: { id: req.params.pollId },
      select: { id: true, type: true, openTextPublic: true, eventId: true },
    });
    if (!poll || !isOpenTextPollType(poll.type) || !poll.openTextPublic) {
      return res.status(400).json({ error: "La mise en avant concerne un texte libre publiable." });
    }
    const row = await prisma.pollContribution.findFirst({
      where: { id: req.params.contributionId, pollId: poll.id },
      select: { id: true, status: true },
    });
    if (!row || row.status !== "APPROVED") {
      return res.status(400).json({ error: "Seule une contribution approuvée peut être mise en avant." });
    }
    await prisma.$transaction([
      prisma.pollContribution.updateMany({
        where: { pollId: poll.id, featured: true },
        data: { featured: false },
      }),
      prisma.pollContribution.update({
        where: { id: row.id },
        data: { featured: true },
      }),
    ]);
    await emitPollUpdated(io, poll.id);
    if (poll.eventId) await emitEventLiveUpdated(io, poll.eventId);
    return res.json({ ok: true });
  } catch (e) {
    console.error("feature contribution", e);
    return res.status(500).json({ error: "Erreur serveur." });
  }
});

app.post("/polls/:pollId/contributions/:contributionId/unfeature", requireAuth, async (req, res) => {
  try {
    const owned = await assertPollOwnedBy(req.params.pollId, req.userId);
    if (!owned.ok) {
      return res.status(owned.status).json({ error: "Sondage introuvable." });
    }
    const poll = await prisma.poll.findUnique({
      where: { id: req.params.pollId },
      select: { id: true, type: true, openTextPublic: true, eventId: true },
    });
    if (!poll || !isOpenTextPollType(poll.type) || !poll.openTextPublic) {
      return res.status(400).json({ error: "La mise en avant concerne un texte libre publiable." });
    }
    const updated = await prisma.pollContribution.updateMany({
      where: { id: req.params.contributionId, pollId: poll.id, featured: true },
      data: { featured: false },
    });
    if (!updated.count) {
      return res.status(404).json({ error: "Contribution introuvable." });
    }
    await emitPollUpdated(io, poll.id);
    if (poll.eventId) await emitEventLiveUpdated(io, poll.eventId);
    return res.json({ ok: true });
  } catch (e) {
    console.error("unfeature contribution", e);
    return res.status(500).json({ error: "Erreur serveur." });
  }
});

app.post("/polls/:pollId/word-terms/moderate", requireAuth, async (req, res) => {
  try {
    const owned = await assertPollOwnedBy(req.params.pollId, req.userId);
    if (!owned.ok) {
      return res.status(owned.status).json({ error: "Sondage introuvable." });
    }
    const status = normalizeModerationStatus(req.body?.status);
    const term = typeof req.body?.term === "string" ? req.body.term.trim() : "";
    if (!status || status === "PENDING" || !term) {
      return res.status(400).json({ error: "Modération de terme invalide." });
    }
    const poll = await prisma.poll.findUnique({
      where: { id: req.params.pollId },
      select: { id: true, type: true, eventId: true },
    });
    if (!poll || !isWordCloudPollType(poll.type)) {
      return res.status(400).json({ error: "Cette question n’est pas un nuage de mots." });
    }
    const updated = await prisma.pollWordTerm.updateMany({
      where: { pollId: poll.id, normalizedTerm: term },
      data: { status },
    });
    if (!updated.count) {
      return res.status(404).json({ error: "Terme introuvable." });
    }
    await prisma.pollContribution.updateMany({
      where: { pollId: poll.id, normalizedTerm: term },
      data: { status },
    });
    await emitPollUpdated(io, poll.id);
    if (poll.eventId) await emitEventLiveUpdated(io, poll.eventId);
    return res.json({ ok: true, status });
  } catch (e) {
    console.error("moderate word term", e);
    return res.status(500).json({ error: "Erreur serveur." });
  }
});

app.post(
  "/polls/:pollId/contribution-reports",
  optionalAuth,
  voteIpBurstLimiter,
  voteSessionLimiter,
  async (req, res) => {
    try {
      const result = await reportPublicContribution(prisma, {
        pollId: req.params.pollId,
        contributionId: req.body?.contributionId,
        term: req.body?.term,
        reason: req.body?.reason,
        userId: req.userId || null,
        voterSessionId:
          typeof req.body?.voterSessionId === "string"
            ? req.body.voterSessionId.trim()
            : "",
      });
      if (!result.ok) {
        return res.status(result.status || 400).json({ error: result.error });
      }
      return res.status(201).json({ ok: true });
    } catch (e) {
      console.error("contribution report", e);
      return res.status(500).json({ error: "Erreur serveur." });
    }
  },
);

app.get("/events/:eventId/contribution-reports", requireAuth, async (req, res) => {
  try {
    const owned = await assertEventOwnedBy(req.params.eventId, req.userId);
    if (!owned.ok) {
      return res.status(owned.status).json({ error: "Événement introuvable." });
    }
    const reports = await listContributionReports(prisma, {
      eventId: req.params.eventId,
      status: typeof req.query.status === "string" ? req.query.status : "",
      adminPublicOnly: false,
    });
    return res.json({ reports });
  } catch (e) {
    console.error("GET contribution reports", e);
    return res.status(500).json({ error: "Erreur serveur." });
  }
});

app.post("/events/:eventId/contribution-reports/:reportId/review", requireAuth, async (req, res) => {
  try {
    const owned = await assertEventOwnedBy(req.params.eventId, req.userId);
    if (!owned.ok) {
      return res.status(owned.status).json({ error: "Événement introuvable." });
    }
    const status = String(req.body?.status || "").toUpperCase();
    if (status !== "REVIEWED" && status !== "DISMISSED") {
      return res.status(400).json({ error: "Traitement invalide." });
    }
    const report = await prisma.pollContributionReport.findFirst({
      where: { id: req.params.reportId, poll: { eventId: req.params.eventId } },
      select: { id: true },
    });
    if (!report) return res.status(404).json({ error: "Signalement introuvable." });
    await prisma.pollContributionReport.update({
      where: { id: report.id },
      data: { status, reviewedAt: new Date() },
    });
    return res.json({ ok: true, status });
  } catch (e) {
    console.error("review contribution report", e);
    return res.status(500).json({ error: "Erreur serveur." });
  }
});

app.get("/internal/moderation/contribution-reports", requireAuth, requireAdmin, async (req, res) => {
  try {
    const rows = await prisma.pollContributionReport.findMany({
      where: {
        status: typeof req.query.status === "string" && req.query.status
          ? req.query.status
          : "OPEN",
      },
      orderBy: { createdAt: "desc" },
      take: 50,
      include: {
        poll: { select: { question: true, openTextPublic: true, eventId: true } },
        contribution: { select: { id: true, text: true, status: true } },
        wordTerm: {
          select: {
            id: true,
            displayText: true,
            status: true,
            normalizedTerm: true,
          },
        },
      },
    });
    const { publicReportJson } = require("./lib/contributionReports");
    return res.json({
      reports: rows
        .map((row) => {
          const json = publicReportJson(row);
          if (!json) return null;
          return {
            ...json,
            eventId: row.poll?.eventId || null,
            contributionId: row.contributionId || row.contribution?.id || null,
            wordTermId: row.wordTermId || row.wordTerm?.id || null,
            normalizedTerm: row.wordTerm?.normalizedTerm || null,
          };
        })
        .filter(Boolean),
    });
  } catch (e) {
    console.error("GET internal contribution reports", e);
    return res.status(500).json({ error: "Erreur serveur." });
  }
});

app.post(
  "/polls/:pollId/vote",
  optionalAuth,
  voteIpBurstLimiter,
  voteSessionLimiter,
  async (req, res) => {
  const pollId = req.params.pollId;
  const body = req.body ?? {};

  let optionIds = body.optionIds;
  const voterSessionId =
    typeof body.voterSessionId === "string" ? body.voterSessionId.trim() : "";

  if (typeof body.optionId === "string" && body.optionId.trim()) {
    optionIds = [body.optionId.trim()];
  } else if (typeof body.optionId === "number") {
    return res.status(400).json({
      error:
        "Format obsolète : envoyez optionIds (tableau d'identifiants) et voterSessionId.",
    });
  }

  if (!Array.isArray(optionIds) || optionIds.length === 0) {
    return res.status(400).json({
      error: 'Le champ "optionIds" (tableau non vide) est requis.',
    });
  }

  const normalizedIds = optionIds.filter((id) => typeof id === "string" && id);

  if (normalizedIds.length === 0) {
    return res.status(400).json({
      error: "Chaque option doit être un identifiant chaîne valide.",
    });
  }

  if (!voterSessionId) {
    return res.status(400).json({
      error: 'Le champ "voterSessionId" (chaîne non vide) est requis.',
    });
  }

  try {
    const pollEvt = await prisma.poll.findUnique({
      where: { id: pollId },
      select: {
        eventId: true,
        event: {
          select: {
            id: true,
            consultationMode: true,
            visibility: true,
            isLiveConsumed: true,
            userId: true,
            startsAt: true,
            slug: true,
            title: true,
          },
        },
      },
    });
    if (pollEvt?.event) {
      const gate = resolvePublicTestParticipationGate(pollEvt.event, req);
      if (gate.locked && !gate.allowed) {
        return res.status(403).json({
          error: gate.message,
          code: PUBLIC_TEST_PARTICIPATION_LOCKED,
          ...buildPublicTestWaitingPayload(pollEvt.event, {
            message: gate.message,
          }),
        });
      }
    }
    if (pollEvt?.eventId) {
      await fermerVoteSiChronoEpuise(io, pollEvt.eventId);
    }

    const result = await submitVote({
      pollId,
      optionIds: normalizedIds,
      voterSessionId,
    });

    if (result.ok) {
      // Historique compte : fait de participation uniquement, après vote accepté.
      // Ne pas écrire userId sur Vote ; un échec d’historique ne refuse pas le vote.
      if (req.userId && pollEvt?.eventId) {
        void recordAccountEventParticipation(
          prisma,
          req.userId,
          pollEvt.eventId,
          { pollId, voterSessionId, kind: "vote" },
        ).catch((err) => {
          console.error("recordAccountEventParticipation", err);
        });
      }
      const poll = await loadPollFull(pollId);
      res.json(pollToJson(poll));
      // Fan-out room coalescé ; réponse HTTP déjà à jour pour le votant.
      schedulePollUpdatedAfterVote(io, pollId);
      // Live + Libre-service : event_live_updated porte participantsUsed pour la
      // régie (compteurs / alerte saturation) sans F5. poll_updated seul ne
      // suffit pas — la régie ne refetch pas sur poll_updated.
      if (pollEvt?.eventId) {
        void emitEventLiveUpdated(io, pollEvt.eventId);
      }
      return;
    }

    if (result.limitReached) {
      return res
        .status(403)
        .json({ error: "LIMIT_REACHED", message: "Limite de participants atteinte" });
    }
    if (result.locked) {
      return res.status(403).json({
        error: "EVENT_LOCKED",
        message: result.message || "Cet événement est verrouillé.",
      });
    }
    if (result.consultationClosed) {
      return res.status(403).json({
        error: "CONSULTATION_CLOSED",
        message: result.message || "La consultation libre-service est fermée.",
      });
    }

    const status = result.alreadyVoted ? 409 : 400;
    res.status(status).json({
      error: result.message || "Vote refusé.",
      alreadyVoted: !!result.alreadyVoted,
    });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: "Erreur serveur." });
  }
});

app.post("/polls/:pollId/leads", optionalAuth, async (req, res) => {
  const pollId = String(req.params.pollId || "").trim();
  const body = req.body ?? {};
  const voterSessionId =
    typeof body.voterSessionId === "string" ? body.voterSessionId.trim() : "";

  if (!pollId || !voterSessionId) {
    return res.status(400).json({ error: "pollId et voterSessionId requis." });
  }

  try {
    const poll = await prisma.poll.findUnique({
      where: { id: pollId },
      select: {
        id: true,
        eventId: true,
        type: true,
        leadEnabled: true,
        leadTriggerOptionId: true,
        formDefinition: true,
        formTemplateKey: true,
        event: {
          select: {
            id: true,
            visibility: true,
            isLiveConsumed: true,
            userId: true,
            startsAt: true,
            slug: true,
            title: true,
          },
        },
      },
    });
    if (!poll) return res.status(404).json({ error: "Sondage introuvable." });
    if (poll.event) {
      const gate = resolvePublicTestParticipationGate(poll.event, req);
      if (gate.locked && !gate.allowed) {
        return res.status(403).json({
          error: gate.message,
          code: PUBLIC_TEST_PARTICIPATION_LOCKED,
          ...buildPublicTestWaitingPayload(poll.event, {
            message: gate.message,
          }),
        });
      }
    }
    if (!poll.leadEnabled || !poll.leadTriggerOptionId) {
      return res.status(400).json({ error: "Collecte lead non activée." });
    }

    // L1 dual-write : body legacy (firstName/phone/…) OU answers JSON.
    const resolved = resolveLeadSubmitPayload(body, poll);
    if (!resolved.ok) {
      return res.status(400).json({
        error: resolved.error || "Formulaire invalide.",
        errors: resolved.errors || [],
      });
    }
    const firstName = resolved.projected.firstName;
    const lastName = resolved.projected.lastName;
    const phone = resolved.projected.phone;
    const email = resolved.projected.email;

    // Grace post-Fermer : autorisé si vote déclencheur déjà enregistré
    // (pas de contrôle voteState — un nouveau vote reste refusé côté submitVote).
    const aDeclenche = await prisma.vote.findFirst({
      where: {
        pollId,
        voterSessionId,
        optionId: poll.leadTriggerOptionId,
      },
      select: { id: true },
    });
    if (!aDeclenche) {
      return res.status(403).json({ error: "Lead non autorisé pour ce vote." });
    }

    const lead = await prisma.leadCapture.upsert({
      where: {
        pollId_voterSessionId: {
          pollId,
          voterSessionId,
        },
      },
      update: {
        firstName,
        lastName,
        phone,
        email,
        answers: resolved.answers,
        schemaVersion: resolved.schemaVersion,
        consents: resolved.consents,
      },
      create: {
        pollId,
        eventId: poll.eventId,
        voterSessionId,
        firstName,
        lastName,
        phone,
        email,
        answers: resolved.answers,
        schemaVersion: resolved.schemaVersion,
        consents: resolved.consents,
      },
    });
    // Pas d’emit socket des réponses / consentements (D7) — compteur via pollToJson.leadsCount.
    return res.status(201).json({
      ok: true,
      id: lead.id,
      // Signal soft-deprecation body legacy (L5) — sans PII.
      legacyBodyUsed: Boolean(resolved.legacyBodyUsed),
    });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: "Erreur serveur." });
  }
});

/**
 * Préparation future « Tirer un gagnant » :
 * participants concours éligibles = question CONTEST_ENTRY + vote sur l’option déclencheuse + lead soumis.
 * @param {string} pollId
 * @param {{ excludeAlreadyDrawn?: boolean }} [opts]
 */
async function listContestEligibleParticipants(pollId, opts = {}) {
  const poll = await prisma.poll.findUnique({
    where: { id: pollId },
    select: {
      id: true,
      type: true,
      leadEnabled: true,
      leadTriggerOptionId: true,
    },
  });
  if (
    !poll ||
    poll.type !== "CONTEST_ENTRY" ||
    !poll.leadEnabled ||
    !poll.leadTriggerOptionId
  ) {
    return [];
  }
  const [votes, leads] = await Promise.all([
    prisma.vote.findMany({
      where: { pollId, optionId: poll.leadTriggerOptionId },
      select: { voterSessionId: true, createdAt: true },
    }),
    prisma.leadCapture.findMany({
      where: { pollId },
      select: {
        voterSessionId: true,
        firstName: true,
        lastName: true,
        phone: true,
        email: true,
        createdAt: true,
      },
    }),
  ]);
  const leadBySession = new Map(
    leads.map((l) => [
      l.voterSessionId,
      {
        firstName: l.firstName,
        lastName: l.lastName ?? null,
        phone: l.phone,
        email: l.email,
        leadCapturedAt: l.createdAt,
      },
    ]),
  );
  let participants = votes
    .map((v) => {
      const lead = leadBySession.get(v.voterSessionId);
      if (!lead) return null;
      return {
        voterSessionId: v.voterSessionId,
        votedAt: v.createdAt,
        ...lead,
      };
    })
    .filter(Boolean);
  if (!opts.excludeAlreadyDrawn) {
    return participants;
  }
  const winners = await prisma.contestDrawWinner.findMany({
    where: { pollId },
    select: { voterSessionId: true },
  });
  const excluded = new Set(winners.map((w) => w.voterSessionId));
  participants = participants.filter((p) => !excluded.has(p.voterSessionId));
  return participants;
}

app.get("/polls/:pollId/contest-eligible", requireAuth, async (req, res) => {
  const { pollId } = req.params;
  try {
    const pOwn = await assertPollOwnedBy(pollId, req.userId);
    if (!pOwn.ok) {
      return res.status(pOwn.status).json({ error: "Sondage introuvable." });
    }
    const participants = await listContestEligibleParticipants(pollId);
    return res.json({
      pollId,
      eligibleCount: participants.length,
      participants: participants.map(({ voterSessionId, ...row }) => row),
    });
  } catch (e) {
    console.error("polls/:pollId/contest-eligible", e);
    return res.status(500).json({ error: "Erreur serveur." });
  }
});

app.post("/polls/:pollId/draw", requireAuth, async (req, res) => {
  const { pollId } = req.params;
  const winnerCountRaw = Number(req.body?.winnerCount ?? 1);
  const winnerCount = Number.isFinite(winnerCountRaw)
    ? Math.max(1, Math.floor(winnerCountRaw))
    : 1;
  try {
    return await runContestDrawExclusive(pollId, async () => {
      const pOwn = await assertPollOwnedBy(pollId, req.userId);
      if (!pOwn.ok) {
        return res.status(pOwn.status).json({ error: "Sondage introuvable." });
      }
      const poll = await prisma.poll.findUnique({
        where: { id: pollId },
        select: {
          id: true,
          eventId: true,
          type: true,
          contestPrize: true,
          contestWinnerCount: true,
          event: {
            select: {
              voteState: true,
              screenDisplayState: true,
              activePollId: true,
            },
          },
        },
      });
      if (!poll || poll.type !== "CONTEST_ENTRY") {
        return res
          .status(400)
          .json({ error: "Le tirage est réservé aux questions concours." });
      }

      // LOT-2 — séquence Ouvrir → Fermer → Tirer (pas de tirage en VOTING).
      if (String(poll.event?.voteState || "").toUpperCase() !== "CLOSED") {
        return res.status(409).json({
          error: "Fermez d’abord les participations avant de tirer au sort.",
          voteOpen: true,
        });
      }

      const contestWinnerCount = normalizeContestWinnerCount(
        poll.contestWinnerCount,
      );
      // Quota = gagnants ACTIVE uniquement (les REPLACED restent en historique).
      const totalWinnersAlready = await prisma.contestDrawWinner.count({
        where: { pollId, status: STATUS_ACTIVE },
      });
      if (totalWinnersAlready >= contestWinnerCount) {
        return res.status(409).json({
          error: "Tous les gagnants ont déjà été tirés.",
          pollId,
          quotaReached: true,
          totalWinners: totalWinnersAlready,
          contestWinnerCount,
        });
      }
      const remainingSlots = contestWinnerCount - totalWinnersAlready;
      if (winnerCount > remainingSlots) {
        return res.status(400).json({
          error: `Nombre de gagnants demandé (${winnerCount}) supérieur au quota restant (${remainingSlots}).`,
          pollId,
          totalWinners: totalWinnersAlready,
          contestWinnerCount,
        });
      }

      const participants = await listContestEligibleParticipants(pollId, {
        excludeAlreadyDrawn: true,
      });
      if (participants.length < 1) {
        return res.status(409).json({
          error: "Aucun participant éligible disponible pour le tirage.",
          pollId,
          eligibleRemainingCount: 0,
          totalWinners: totalWinnersAlready,
          contestWinnerCount,
        });
      }
      if (winnerCount > participants.length) {
        return res.status(400).json({
          error: `Nombre de gagnants demandé (${winnerCount}) supérieur aux participants éligibles restants (${participants.length}).`,
        });
      }

      const pool = [...participants];
      const winners = [];
      for (let i = 0; i < winnerCount; i++) {
        const idx = crypto.randomInt(0, pool.length);
        const picked = pool[idx];
        winners.push(picked);
        pool.splice(idx, 1);
      }

      const draw = await prisma.$transaction(async (tx) => {
        await lockEventForAntenna(tx, poll.eventId);
        const antenna = await tx.event.findUnique({
          where: { id: poll.eventId },
          select: { voteState: true },
        });
        if (String(antenna?.voteState || "").toUpperCase() !== "CLOSED") {
          return null;
        }
        const createdDraw = await tx.contestDraw.create({
          data: {
            pollId,
            eventId: poll.eventId,
            createdByUserId: req.userId,
            winnerCount,
            eligibleCountAtDraw: participants.length,
          },
        });
        await tx.contestDrawWinner.createMany({
          data: winners.map((w, index) => ({
            drawId: createdDraw.id,
            pollId,
            voterSessionId: w.voterSessionId,
            position: index + 1 + totalWinnersAlready,
            firstName: w.firstName,
            lastName: w.lastName ?? null,
            phone: w.phone,
            email: w.email ?? null,
            status: STATUS_ACTIVE,
          })),
        });
        return createdDraw;
      });
      if (!draw) {
        return res.status(409).json({
          error: "Fermez d’abord les participations avant de tirer au sort.",
          voteOpen: true,
        });
      }

      // LOT-2 — le tirage déclenche l’affichage public (TIRAGE ≡ RESULTS métier).
      await annulationAutoRevealProgrammee(poll.eventId);
      await prisma.$transaction(async (tx) => {
        await lockEventForAntenna(tx, poll.eventId);
        const locked = await lockPollForAntenna(tx, poll.id, poll.eventId);
        if (!locked) return;
        await tx.event.update({
          where: { id: poll.eventId },
          data: {
            activePollId: poll.id,
            displayState: "RESULTS",
            screenDisplayState: screenDisplayStateForLiveTransition(
              poll.event?.screenDisplayState,
              "show-results",
            ),
            liveState: computeLiveState("CLOSED", "RESULTS"),
            autoRevealShowResultsAt: null,
          },
        });
      });

      await emitPollUpdated(io, pollId);
      await emitEventLiveUpdated(io, poll.eventId);

      return res.json({
        ok: true,
        pollId,
        drawId: draw.id,
        winnerCount,
        eligibleCountAtDraw: participants.length,
        eligibleRemainingCount: participants.length - winners.length,
        contestPrize: poll.contestPrize ?? null,
        totalWinners: totalWinnersAlready + winners.length,
        contestWinnerCount,
        winners: winners.map((w, index) => ({
          position: index + 1 + totalWinnersAlready,
          voterSessionId: w.voterSessionId,
          firstName: w.firstName,
          lastName: w.lastName ?? null,
          phone: w.phone,
          email: w.email ?? null,
          displayName: winnerDisplayNameForPublic(
            w.firstName,
            w.lastName,
            index + 1 + totalWinnersAlready,
          ),
        })),
      });
    });
  } catch (e) {
    console.error("polls/:pollId/draw", e);
    return res.status(500).json({ error: "Erreur serveur." });
  }
});

app.get("/polls/:pollId/draws/summary", requireAuth, async (req, res) => {
  const { pollId } = req.params;
  try {
    const pOwn = await assertPollOwnedBy(pollId, req.userId);
    if (!pOwn.ok) {
      return res.status(pOwn.status).json({ error: "Sondage introuvable." });
    }
    const poll = await prisma.poll.findUnique({
      where: { id: pollId },
      select: { contestWinnerCount: true },
    });
    const [totalDraws, totalWinners, totalReplaced] = await prisma.$transaction([
      prisma.contestDraw.count({ where: { pollId } }),
      prisma.contestDrawWinner.count({
        where: { pollId, status: STATUS_ACTIVE },
      }),
      prisma.contestDrawWinner.count({
        where: { pollId, status: STATUS_REPLACED },
      }),
    ]);
    return res.json({
      pollId,
      totalDraws,
      totalWinners,
      totalReplaced,
      contestWinnerCount: normalizeContestWinnerCount(poll?.contestWinnerCount),
    });
  } catch (e) {
    console.error("polls/:pollId/draws/summary", e);
    return res.status(500).json({ error: "Erreur serveur." });
  }
});

app.get("/polls/:pollId/draws/winners", requireAuth, async (req, res) => {
  const { pollId } = req.params;
  try {
    const pOwn = await assertPollOwnedBy(pollId, req.userId);
    if (!pOwn.ok) {
      return res.status(pOwn.status).json({ error: "Sondage introuvable." });
    }
    const winners = await prisma.contestDrawWinner.findMany({
      where: { pollId },
      orderBy: [{ position: "asc" }, { createdAt: "asc" }],
      select: {
        id: true,
        drawId: true,
        position: true,
        firstName: true,
        lastName: true,
        phone: true,
        email: true,
        status: true,
        replacedAt: true,
        replacedByWinnerId: true,
        createdAt: true,
      },
    });
    const active = winners.filter((w) => w.status === STATUS_ACTIVE);
    return res.json({
      pollId,
      totalWinners: active.length,
      totalReplaced: winners.length - active.length,
      winners: winners.map((w) => ({
        id: w.id,
        drawId: w.drawId,
        position: w.position,
        firstName: w.firstName,
        lastName: w.lastName ?? null,
        phone: w.phone,
        email: w.email ?? null,
        status: w.status,
        replacedAt: w.replacedAt ? w.replacedAt.toISOString() : null,
        replacedByWinnerId: w.replacedByWinnerId ?? null,
        createdAt: w.createdAt.toISOString(),
      })),
    });
  } catch (e) {
    console.error("polls/:pollId/draws/winners", e);
    return res.status(500).json({ error: "Erreur serveur." });
  }
});

/**
 * LOT-2 — Remplacer un gagnant ACTIVE par un éligible n’ayant jamais gagné.
 * Historique : l’ancien passe en REPLACED (non détruit). Quota ACTIVE inchangé.
 */
app.post(
  "/polls/:pollId/winners/:winnerId/replace",
  requireAuth,
  async (req, res) => {
    const { pollId, winnerId } = req.params;
    try {
      return await runContestDrawExclusive(pollId, async () => {
        const pOwn = await assertPollOwnedBy(pollId, req.userId);
        if (!pOwn.ok) {
          return res.status(pOwn.status).json({ error: "Sondage introuvable." });
        }
        const poll = await prisma.poll.findUnique({
          where: { id: pollId },
          select: {
            id: true,
            eventId: true,
            type: true,
            contestPrize: true,
            contestWinnerCount: true,
            event: {
              select: {
                voteState: true,
                screenDisplayState: true,
              },
            },
          },
        });
        if (!poll || poll.type !== "CONTEST_ENTRY") {
          return res
            .status(400)
            .json({ error: "Le remplacement est réservé aux questions concours." });
        }

        const target = await prisma.contestDrawWinner.findFirst({
          where: { id: winnerId, pollId },
          select: {
            id: true,
            status: true,
            position: true,
            firstName: true,
            lastName: true,
            phone: true,
            email: true,
            voterSessionId: true,
          },
        });

        const eligiblePool = await listContestEligibleParticipants(pollId, {
          excludeAlreadyDrawn: true,
        });
        const plan = resolveReplaceContestWinnerPlan({
          target,
          eligiblePool,
          randomInt: (min, maxExclusive) => crypto.randomInt(min, maxExclusive),
        });
        if (!plan.ok) {
          const status =
            plan.code === "MISSING_TARGET"
              ? 404
              : plan.code === "NOT_ACTIVE"
                ? 409
                : 409;
          return res.status(status).json({
            error: plan.error,
            code: plan.code,
            pollId,
            winnerId,
            eligibleRemainingCount: eligiblePool.length,
          });
        }

        const picked = plan.picked;
        const result = await prisma.$transaction(async (tx) => {
          // Re-check sous transaction (course simultanée).
          const locked = await tx.contestDrawWinner.findFirst({
            where: { id: winnerId, pollId, status: STATUS_ACTIVE },
          });
          if (!locked) {
            const err = new Error("NOT_ACTIVE");
            err.code = "NOT_ACTIVE";
            throw err;
          }
          const stillEligible = await listContestEligibleParticipants(pollId, {
            excludeAlreadyDrawn: true,
          });
          const plan2 = resolveReplaceContestWinnerPlan({
            target: locked,
            eligiblePool: stillEligible,
            randomInt: (min, maxExclusive) =>
              crypto.randomInt(min, maxExclusive),
          });
          if (!plan2.ok) {
            const err = new Error(plan2.code);
            err.code = plan2.code;
            err.publicMessage = plan2.error;
            throw err;
          }
          const chosen = plan2.picked;
          const createdDraw = await tx.contestDraw.create({
            data: {
              pollId,
              eventId: poll.eventId,
              createdByUserId: req.userId,
              winnerCount: 1,
              eligibleCountAtDraw: stillEligible.length,
            },
          });
          const newWinner = await tx.contestDrawWinner.create({
            data: {
              drawId: createdDraw.id,
              pollId,
              voterSessionId: chosen.voterSessionId,
              position: plan2.position,
              firstName: chosen.firstName,
              lastName: chosen.lastName ?? null,
              phone: chosen.phone,
              email: chosen.email ?? null,
              status: STATUS_ACTIVE,
            },
          });
          const replaced = await tx.contestDrawWinner.update({
            where: { id: locked.id },
            data: {
              status: STATUS_REPLACED,
              replacedAt: new Date(),
              replacedByWinnerId: newWinner.id,
            },
          });
          return {
            draw: createdDraw,
            newWinner,
            replaced,
            eligibleRemainingCount: Math.max(0, stillEligible.length - 1),
          };
        });

        // Garder l’affichage public RESULTS synchronisé (Screen /join).
        await annulationAutoRevealProgrammee(poll.eventId);
        await prisma.$transaction(async (tx) => {
          await lockEventForAntenna(tx, poll.eventId);
          const locked = await lockPollForAntenna(tx, poll.id, poll.eventId);
          if (!locked) return;
          await tx.event.update({
            where: { id: poll.eventId },
            data: {
              activePollId: poll.id,
              displayState: "RESULTS",
              screenDisplayState: screenDisplayStateForLiveTransition(
                poll.event?.screenDisplayState,
                "show-results",
              ),
              liveState: computeLiveState("CLOSED", "RESULTS"),
              autoRevealShowResultsAt: null,
            },
          });
        });

        await emitPollUpdated(io, pollId);
        await emitEventLiveUpdated(io, poll.eventId);

        const activeCount = await prisma.contestDrawWinner.count({
          where: { pollId, status: STATUS_ACTIVE },
        });

        return res.json({
          ok: true,
          pollId,
          drawId: result.draw.id,
          contestPrize: poll.contestPrize ?? null,
          totalWinners: activeCount,
          contestWinnerCount: normalizeContestWinnerCount(
            poll.contestWinnerCount,
          ),
          eligibleRemainingCount: result.eligibleRemainingCount,
          replaced: {
            id: result.replaced.id,
            status: STATUS_REPLACED,
            position: result.replaced.position,
            firstName: result.replaced.firstName,
            lastName: result.replaced.lastName ?? null,
            phone: result.replaced.phone,
            email: result.replaced.email ?? null,
          },
          winner: {
            id: result.newWinner.id,
            status: STATUS_ACTIVE,
            position: result.newWinner.position,
            voterSessionId: result.newWinner.voterSessionId,
            firstName: result.newWinner.firstName,
            lastName: result.newWinner.lastName ?? null,
            phone: result.newWinner.phone,
            email: result.newWinner.email ?? null,
            displayName: winnerDisplayNameForPublic(
              result.newWinner.firstName,
              result.newWinner.lastName,
              result.newWinner.position,
            ),
          },
        });
      });
    } catch (e) {
      if (e && (e.code === "NOT_ACTIVE" || e.code === "NO_REPLACEMENT" || e.code === "MISSING_TARGET")) {
        return res.status(409).json({
          error:
            e.publicMessage ||
            (e.code === "NOT_ACTIVE"
              ? "Ce gagnant a déjà été remplacé."
              : e.code === "NO_REPLACEMENT"
                ? "Aucun remplaçant disponible : tous les participants éligibles ont déjà gagné lors de ce concours."
                : "Gagnant à remplacer introuvable."),
          code: e.code,
          pollId,
          winnerId,
        });
      }
      console.error("polls/:pollId/winners/:winnerId/replace", e);
      return res.status(500).json({ error: "Erreur serveur." });
    }
  },
);

/**
 * Contacts organisateur — Lot 1 : pagination, KPI filtrés, garde TEST.
 * Routes internes conservent le path /leads (terminologie UI = Contacts).
 */
app.get("/me/leads", requireAuth, async (req, res) => {
  try {
    const userId = req.userId;
    const parsed = parseLeadsListQuery(req.query);

    if (parsed.eventIdFilter) {
      const owned = await assertEventOwnedBy(parsed.eventIdFilter, userId);
      if (!owned.ok) {
        return res
          .status(owned.status)
          .json({ error: "Événement introuvable." });
      }
    }

    const whereOpts = {
      userId,
      eventIdFilter: parsed.eventIdFilter,
      excludeTestEvents: true,
      sourceFilter: parsed.sourceFilter,
      consentFilter: parsed.consentFilter,
      qRaw: parsed.qRaw,
      questionId: parsed.questionId,
      fromDate: parsed.fromDate,
      toDate: parsed.toDate,
    };
    const where = buildLeadsWhere(whereOpts);
    const scopeWhere = buildLeadsScopeWhere({
      userId,
      excludeTestEvents: true,
    });
    const testWhere = buildLeadsWhere({
      ...whereOpts,
      excludeTestEvents: false,
      onlyTestEvents: true,
    });

    const unpaged = parsed.exportMode || parsed.allMode;
    const take = unpaged ? EXPORT_MAX : parsed.limit;
    const skip = unpaged ? 0 : (parsed.page - 1) * parsed.limit;

    const [events, leads, total, scopeTotal, excludedTestCount, kpis] =
      await Promise.all([
        prisma.event.findMany({
          where: { userId },
          select: { id: true, title: true, isLiveConsumed: true },
          orderBy: { createdAt: "desc" },
        }),
        prisma.leadCapture.findMany({
          where,
          orderBy: { createdAt: "desc" },
          take,
          skip,
          include: {
            poll: { select: LEAD_POLL_SELECT },
            event: { select: { id: true, title: true } },
          },
        }),
        prisma.leadCapture.count({ where }),
        prisma.leadCapture.count({ where: scopeWhere }),
        prisma.leadCapture.count({ where: testWhere }),
        computeLeadsKpis(prisma, where, "global"),
      ]);

    const pageSize = unpaged ? Math.max(leads.length, 1) : parsed.limit;
    const pageCount = Math.max(1, Math.ceil(total / pageSize));

    return res.json({
      leads: leads.map((x) =>
        mapLeadRow(x, resolvePollFormDefinition, resolveAnswersForDisplay, {
          includeEvent: true,
        }),
      ),
      events: events.map((ev) => ({
        id: ev.id,
        title: ev.title,
        isLiveConsumed: Boolean(ev.isLiveConsumed),
        isTestMode: ev.isLiveConsumed === false,
      })),
      total,
      scopeTotal,
      page: unpaged ? 1 : parsed.page,
      limit: unpaged ? leads.length : parsed.limit,
      pageCount: unpaged ? 1 : pageCount,
      exportMode: parsed.exportMode,
      exportAllowed: true,
      excludedTestCount,
      kpis,
      defaultLimit: DEFAULT_PAGE_SIZE,
    });
  } catch (e) {
    console.error("me/leads", e);
    return res.status(500).json({ error: "Erreur serveur." });
  }
});

app.get("/events/:eventId/leads", requireAuth, async (req, res) => {
  const eventId = String(req.params.eventId || "").trim();
  try {
    const owned = await assertEventOwnedBy(eventId, req.userId);
    if (!owned.ok) {
      return res.status(owned.status).json({ error: "Événement introuvable." });
    }

    const eventMode = await prisma.event.findUnique({
      where: { id: eventId },
      select: {
        id: true,
        title: true,
        isLiveConsumed: true,
      },
    });
    const isLiveConsumed = eventMode?.isLiveConsumed === true;
    const exportAllowed = isLiveConsumed;
    const parsed = parseLeadsListQuery(req.query);

    if (parsed.exportMode && !exportAllowed) {
      return res.status(403).json({
        error: "Export disponible uniquement en mode réel",
        code: "EXPORT_BLOCKED_TEST_MODE",
        exportAllowed: false,
      });
    }

    const where = buildLeadsWhere({
      eventId,
      sourceFilter: parsed.sourceFilter,
      consentFilter: parsed.consentFilter,
      qRaw: parsed.qRaw,
      questionId: parsed.questionId,
      fromDate: parsed.fromDate,
      toDate: parsed.toDate,
    });
    const scopeWhere = buildLeadsScopeWhere({ eventId });

    const unpaged = parsed.exportMode || parsed.allMode;
    const take = unpaged ? EXPORT_MAX : parsed.limit;
    const skip = unpaged ? 0 : (parsed.page - 1) * parsed.limit;

    const [leads, total, scopeTotal, kpis, questions] = await Promise.all([
      prisma.leadCapture.findMany({
        where,
        orderBy: { createdAt: "desc" },
        take,
        skip,
        include: {
          poll: { select: LEAD_POLL_SELECT },
        },
      }),
      prisma.leadCapture.count({ where }),
      prisma.leadCapture.count({ where: scopeWhere }),
      computeLeadsKpis(prisma, where, "event"),
      prisma.poll.findMany({
        where: {
          eventId,
          OR: [{ leadEnabled: true }, { type: "CONTEST_ENTRY" }],
        },
        select: { id: true, question: true, order: true, type: true },
        orderBy: { order: "asc" },
      }),
    ]);

    const pageSize = unpaged ? Math.max(leads.length, 1) : parsed.limit;
    const pageCount = Math.max(1, Math.ceil(total / pageSize));

    return res.json({
      leads: leads.map((x) =>
        mapLeadRow(x, resolvePollFormDefinition, resolveAnswersForDisplay, {
          includeEvent: false,
          eventTitle: eventMode?.title ?? "",
        }),
      ),
      total,
      scopeTotal,
      page: unpaged ? 1 : parsed.page,
      limit: unpaged ? leads.length : parsed.limit,
      pageCount: unpaged ? 1 : pageCount,
      exportMode: parsed.exportMode,
      exportAllowed,
      isLiveConsumed,
      isTestMode: !isLiveConsumed,
      eventId,
      eventTitle: eventMode?.title ?? "",
      excludedTestCount: 0,
      kpis,
      questions: questions.map((q) => ({
        id: q.id,
        label: q.question || `Question ${Number(q.order ?? 0) + 1}`,
        order: q.order,
        type: q.type,
      })),
      defaultLimit: DEFAULT_PAGE_SIZE,
    });
  } catch (e) {
    console.error("events/:eventId/leads", e);
    return res.status(500).json({ error: "Erreur serveur." });
  }
});

app.delete("/me/leads/:leadId", requireAuth, async (req, res) => {
  try {
    const originGate = assertSameOriginMutation(req);
    if (!originGate.ok) {
      return res.status(originGate.status).json({ error: originGate.error });
    }
    const result = await deleteOrganizerLead(prisma, {
      leadId: req.params.leadId,
      userId: req.userId,
      confirmPhrase: req.body?.confirmPhrase,
    });
    if (!result.ok) {
      return res.status(result.status || 400).json({ error: result.error, code: result.code });
    }
    return res.json({ ok: true, deletedId: result.deletedId });
  } catch (e) {
    console.error("DELETE /me/leads/:leadId", e);
    return res.status(500).json({ error: "Impossible de supprimer ce contact." });
  }
});

app.delete("/events/:eventId/leads/:leadId", requireAuth, async (req, res) => {
  const eventId = String(req.params.eventId || "").trim();
  try {
    const originGate = assertSameOriginMutation(req);
    if (!originGate.ok) {
      return res.status(originGate.status).json({ error: originGate.error });
    }
    const owned = await assertEventOwnedBy(eventId, req.userId);
    if (!owned.ok) {
      return res.status(owned.status).json({ error: "Événement introuvable." });
    }
    const result = await deleteOrganizerLead(prisma, {
      leadId: req.params.leadId,
      userId: req.userId,
      eventId,
      confirmPhrase: req.body?.confirmPhrase,
    });
    if (!result.ok) {
      return res.status(result.status || 400).json({ error: result.error, code: result.code });
    }
    return res.json({ ok: true, deletedId: result.deletedId });
  } catch (e) {
    console.error("DELETE /events/:eventId/leads/:leadId", e);
    return res.status(500).json({ error: "Impossible de supprimer ce contact." });
  }
});

/**
 * Lot 2 — charge les contacts pour export (hors pagination, plafonné EXPORT_MAX).
 * Ne log jamais le contenu des lignes (PII).
 */
async function loadOrganizerContactsExportPayload(opts) {
  const {
    userId,
    eventId = null,
    query,
    forceComplete = false,
  } = opts;
  const rawParsed = parseLeadsListQuery(query || {});
  const parsed = forceComplete
    ? {
        ...rawParsed,
        sourceFilter: null,
        consentFilter: null,
        qRaw: "",
        questionId: null,
        eventIdFilter: null,
        fromDate: null,
        toDate: null,
      }
    : rawParsed;
  const filtered = !forceComplete && leadsQueryHasFilters(parsed);

  if (eventId) {
    const owned = await assertEventOwnedBy(eventId, userId);
    if (!owned.ok) {
      const err = new Error("Événement introuvable.");
      err.status = owned.status;
      throw err;
    }
    const eventMode = await prisma.event.findUnique({
      where: { id: eventId },
      select: { id: true, title: true, isLiveConsumed: true },
    });
    if (eventMode?.isLiveConsumed === false) {
      const err = new Error("Export disponible uniquement en mode réel");
      err.status = 403;
      err.code = "EXPORT_BLOCKED_TEST_MODE";
      throw err;
    }
    const where = buildLeadsWhere({
      eventId,
      sourceFilter: parsed.sourceFilter,
      consentFilter: parsed.consentFilter,
      qRaw: parsed.qRaw,
      questionId: parsed.questionId,
      fromDate: parsed.fromDate,
      toDate: parsed.toDate,
    });
    const leads = await prisma.leadCapture.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: EXPORT_MAX,
      include: { poll: { select: LEAD_POLL_SELECT } },
    });
    return {
      rows: leads.map((x) =>
        mapLeadRow(x, resolvePollFormDefinition, resolveAnswersForDisplay, {
          eventTitle: eventMode?.title ?? "",
        }),
      ),
      eventTitle: eventMode?.title ?? "",
      filtered,
      scope: "event",
    };
  }

  if (parsed.eventIdFilter) {
    const owned = await assertEventOwnedBy(parsed.eventIdFilter, userId);
    if (!owned.ok) {
      const err = new Error("Événement introuvable.");
      err.status = owned.status;
      throw err;
    }
  }

  const where = buildLeadsWhere({
    userId,
    eventIdFilter: parsed.eventIdFilter,
    excludeTestEvents: true,
    sourceFilter: parsed.sourceFilter,
    consentFilter: parsed.consentFilter,
    qRaw: parsed.qRaw,
    questionId: parsed.questionId,
    fromDate: parsed.fromDate,
    toDate: parsed.toDate,
  });
  const leads = await prisma.leadCapture.findMany({
    where,
    orderBy: { createdAt: "desc" },
    take: EXPORT_MAX,
    include: {
      poll: { select: LEAD_POLL_SELECT },
      event: { select: { id: true, title: true } },
    },
  });
  return {
    rows: leads.map((x) =>
      mapLeadRow(x, resolvePollFormDefinition, resolveAnswersForDisplay, {
        includeEvent: true,
      }),
    ),
    eventTitle: null,
    filtered,
    scope: "global",
  };
}

function sendContactsExportEmpty(res) {
  return res.status(404).json({ error: "Aucun contact à exporter." });
}

app.get("/me/leads/export.csv", requireAuth, async (req, res) => {
  try {
    const forceComplete =
      String(req.query.scope || "").toLowerCase() === "complet";
    const payload = await loadOrganizerContactsExportPayload({
      userId: req.userId,
      query: req.query,
      forceComplete,
    });
    if (!payload.rows.length) return sendContactsExportEmpty(res);
    const csv = buildContactsCsv(payload.rows, {
      eventTitle: null,
      filtered: payload.filtered,
    });
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", `attachment; filename="${csv.filename}"`);
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("X-Avote-Export-Rows", String(csv.rowCount));
    return res.send(csv.body);
  } catch (e) {
    console.error("me/leads/export.csv", e?.code || e?.message || e);
    if (e?.status) {
      return res.status(e.status).json({
        error: e.message || "Erreur.",
        code: e.code || undefined,
        exportAllowed: e.code !== "EXPORT_BLOCKED_TEST_MODE",
      });
    }
    return res.status(500).json({ error: "Erreur serveur." });
  }
});

app.get("/me/leads/export.xlsx", requireAuth, async (req, res) => {
  try {
    const forceComplete =
      String(req.query.scope || "").toLowerCase() === "complet";
    const payload = await loadOrganizerContactsExportPayload({
      userId: req.userId,
      query: req.query,
      forceComplete,
    });
    if (!payload.rows.length) return sendContactsExportEmpty(res);
    const xlsx = await buildContactsExcelWorkbook(payload.rows, {
      eventTitle: null,
      filtered: payload.filtered,
    });
    res.setHeader(
      "Content-Type",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    );
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="${xlsx.filename}"`,
    );
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("X-Avote-Export-Rows", String(xlsx.rowCount));
    res.setHeader("X-Avote-Export-Sheets", xlsx.sheets.join(","));
    return res.send(xlsx.buffer);
  } catch (e) {
    console.error("me/leads/export.xlsx", e?.code || e?.message || e);
    if (e?.status) {
      return res.status(e.status).json({
        error: e.message || "Erreur.",
        code: e.code || undefined,
        exportAllowed: e.code !== "EXPORT_BLOCKED_TEST_MODE",
      });
    }
    return res.status(500).json({ error: "Erreur serveur." });
  }
});

app.get("/events/:eventId/leads/export.csv", requireAuth, async (req, res) => {
  const eventId = String(req.params.eventId || "").trim();
  try {
    const forceComplete =
      String(req.query.scope || "").toLowerCase() === "complet";
    const payload = await loadOrganizerContactsExportPayload({
      userId: req.userId,
      eventId,
      query: req.query,
      forceComplete,
    });
    if (!payload.rows.length) return sendContactsExportEmpty(res);
    const csv = buildContactsCsv(payload.rows, {
      eventTitle: payload.eventTitle,
      filtered: payload.filtered,
    });
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", `attachment; filename="${csv.filename}"`);
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("X-Avote-Export-Rows", String(csv.rowCount));
    return res.send(csv.body);
  } catch (e) {
    console.error("events/:eventId/leads/export.csv", e?.code || e?.message || e);
    if (e?.status) {
      return res.status(e.status).json({
        error: e.message || "Erreur.",
        code: e.code || undefined,
        exportAllowed: e.code !== "EXPORT_BLOCKED_TEST_MODE",
      });
    }
    return res.status(500).json({ error: "Erreur serveur." });
  }
});

app.get("/events/:eventId/leads/export.xlsx", requireAuth, async (req, res) => {
  const eventId = String(req.params.eventId || "").trim();
  try {
    const forceComplete =
      String(req.query.scope || "").toLowerCase() === "complet";
    const payload = await loadOrganizerContactsExportPayload({
      userId: req.userId,
      eventId,
      query: req.query,
      forceComplete,
    });
    if (!payload.rows.length) return sendContactsExportEmpty(res);
    const xlsx = await buildContactsExcelWorkbook(payload.rows, {
      eventTitle: payload.eventTitle,
      filtered: payload.filtered,
    });
    res.setHeader(
      "Content-Type",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    );
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="${xlsx.filename}"`,
    );
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("X-Avote-Export-Rows", String(xlsx.rowCount));
    res.setHeader("X-Avote-Export-Sheets", xlsx.sheets.join(","));
    return res.send(xlsx.buffer);
  } catch (e) {
    console.error(
      "events/:eventId/leads/export.xlsx",
      e?.code || e?.message || e,
    );
    if (e?.status) {
      return res.status(e.status).json({
        error: e.message || "Erreur.",
        code: e.code || undefined,
        exportAllowed: e.code !== "EXPORT_BLOCKED_TEST_MODE",
      });
    }
    return res.status(500).json({ error: "Erreur serveur." });
  }
});

app.get("/events/:eventId/analytics", requireAuth, async (req, res) => {
  const eventId = String(req.params.eventId || "").trim();
  try {
    const owned = await assertEventOwnedBy(eventId, req.userId);
    if (!owned.ok) {
      return res.status(owned.status).json({ error: "Événement introuvable." });
    }

    const event = await prisma.event.findUnique({
      where: { id: eventId },
      select: {
        id: true,
        title: true,
        liveState: true,
        polls: {
          where: { advancedQuizQuestion: { is: null } },
          orderBy: { order: "asc" },
          include: {
            options: {
              orderBy: { order: "asc" },
              include: { _count: { select: { votes: true } } },
            },
            _count: { select: { votes: true } },
          },
        },
      },
    });
    if (!event) {
      return res.status(404).json({ error: "Événement introuvable." });
    }

    const normalizeQuestionType = (poll) => {
      const t = String(poll?.type || "").toUpperCase();
      if (t === "CONTEST_ENTRY") return "contest";
      if (t === "QUIZ") return "quiz";
      if (Boolean(poll?.leadEnabled)) return "lead";
      if (t === "MULTIPLE_CHOICE") return "multiple";
      if (t === "RATING") return "rating";
      if (t === "RANKING") return "ranking";
      if (t === "OPEN_TEXT") return "open_text";
      if (t === "WORD_CLOUD") return "word_cloud";
      return "single";
    };

    const pollIds = Array.isArray(event.polls) ? event.polls.map((p) => p.id) : [];
    const [{ participantsUnique, byPoll: participantsByPollAgg }, rankingRows] =
      await Promise.all([
        fetchAnalyticsParticipantsByPoll(prisma, pollIds),
        fetchEventRankingRows(prisma, event.id),
      ]);
    const rankingByPoll = rankingResultsByPollId(event.polls, rankingRows);

    const questions = event.polls.map((p, i) => {
      const ranking = String(p.type || "").toUpperCase() === "RANKING";
      const rating = String(p.type || "").toUpperCase() === "RATING";
      const rankingResults = ranking
        ? rankingByPoll.get(String(p.id)) || { participantCount: 0, ranking: [] }
        : null;
      const contribution = String(p.type || "").toUpperCase() === "OPEN_TEXT" ||
        String(p.type || "").toUpperCase() === "WORD_CLOUD";
      const totalVotes = ranking
        ? rankingResults.participantCount
        : contribution
          ? participantsByPollAgg.get(p.id)?.participants ?? 0
          : p._count?.votes ?? 0;
      const participantsQuestion =
        participantsByPollAgg.get(p.id)?.participants ?? 0;
      const responseRatePct =
        participantsUnique > 0
          ? Math.round((participantsQuestion / participantsUnique) * 1000) / 10
          : 0;
      const label =
        (typeof p.question === "string" && p.question.trim()) ||
        (typeof p.title === "string" && p.title.trim()) ||
        `Question ${i + 1}`;
      const qType = normalizeQuestionType(p);
      const options = Array.isArray(p.options)
        ? p.options.map((o) => {
            const votes = o._count?.votes ?? 0;
            const pct = totalVotes > 0 ? Math.round((votes / totalVotes) * 1000) / 10 : 0;
            return {
              id: o.id,
              label: o.label,
              order: o.order,
              voteCount: votes,
              votePct: pct,
            };
          })
        : [];
      const ratingResults = rating
        ? ratingStatsFromPoll({
            ...p,
            options: options.map((o) => ({ label: o.label, voteCount: o.voteCount })),
          })
        : null;
      return {
        id: p.id,
        order: typeof p.order === "number" ? p.order : i,
        label,
        type: qType,
        status: p.status,
        voteCount: totalVotes,
        participantsQuestion,
        responseRatePct,
        ratingResults,
        rankingResults,
        options,
      };
    });
    for (const question of questions) {
      const poll = event.polls.find((item) => item.id === question.id);
      if (!poll || !isContributionPollType(poll.type)) continue;
      const aggregates = await loadContributionAggregates(prisma, poll);
      question.openTextResults = aggregates.openTextResults;
      question.wordCloudResults = aggregates.wordCloudResults;
      question.openTextPublic = Boolean(poll.openTextPublic);
    }

    const totalVotes = questions.reduce((acc, q) => acc + (q.voteCount || 0), 0);
    const avgResponseRatePct =
      questions.length > 0
        ? Math.round(
            (questions.reduce((acc, q) => acc + (q.responseRatePct || 0), 0) / questions.length) *
              10,
          ) / 10
        : 0;

    return res.json({
      event: {
        id: event.id,
        title: event.title,
        liveState: event.liveState || null,
      },
      summary: {
        questionsCount: questions.length,
        participantsUnique,
        totalVotes,
        avgResponseRatePct,
      },
      questions,
    });
  } catch (e) {
    console.error("events/:eventId/analytics", e);
    return res.status(500).json({ error: "Erreur serveur." });
  }
});

app.get("/events/:eventId/analytics/v2", requireAuth, async (req, res) => {
  const eventId = String(req.params.eventId || "").trim();
  try {
    const owned = await assertEventOwnedBy(eventId, req.userId);
    if (!owned.ok) {
      return res.status(owned.status).json({ error: "Événement introuvable." });
    }

    const fromRaw = typeof req.query.from === "string" ? req.query.from.trim() : "";
    const toRaw = typeof req.query.to === "string" ? req.query.to.trim() : "";
    const pollId = typeof req.query.pollId === "string" ? req.query.pollId.trim() : "";
    const typeFilter = typeof req.query.type === "string" ? req.query.type.trim().toUpperCase() : "";
    const statusFilter =
      typeof req.query.status === "string" ? req.query.status.trim().toUpperCase() : "";
    const liveStateFilter =
      typeof req.query.liveState === "string" ? req.query.liveState.trim().toUpperCase() : "";
    const underThresholdRaw =
      typeof req.query.underThresholdPct === "string" ? req.query.underThresholdPct.trim() : "";
    const topThresholdRaw =
      typeof req.query.topThresholdPct === "string" ? req.query.topThresholdPct.trim() : "";
    const underThresholdPct = Number.isFinite(Number(underThresholdRaw))
      ? Math.min(100, Math.max(0, Number(underThresholdRaw)))
      : 30;
    const topThresholdPct = Number.isFinite(Number(topThresholdRaw))
      ? Math.min(100, Math.max(0, Number(topThresholdRaw)))
      : 60;
    const from = fromRaw ? new Date(fromRaw) : null;
    const to = toRaw ? new Date(toRaw) : null;
    if (from && Number.isNaN(from.getTime())) {
      return res.status(400).json({ error: "Paramètre from invalide." });
    }
    if (to && Number.isNaN(to.getTime())) {
      return res.status(400).json({ error: "Paramètre to invalide." });
    }
    if (from && to && from > to) {
      return res.status(400).json({ error: "La période est invalide (from > to)." });
    }

    const event = await prisma.event.findUnique({
      where: { id: eventId },
      select: {
        id: true,
        title: true,
        liveState: true,
        polls: {
          where: { advancedQuizQuestion: { is: null } },
          orderBy: { order: "asc" },
          select: {
            id: true,
            order: true,
            title: true,
            question: true,
            type: true,
            status: true,
            leadEnabled: true,
            openTextPublic: true,
            _count: { select: { votes: true } },
            options: {
              orderBy: { order: "asc" },
              select: { id: true, label: true, order: true, isCorrect: true },
            },
          },
        },
      },
    });
    if (!event) {
      return res.status(404).json({ error: "Événement introuvable." });
    }

    const normalizeQuestionType = (poll) => {
      const t = String(poll?.type || "").toUpperCase();
      if (t === "CONTEST_ENTRY") return "contest";
      if (t === "QUIZ") return "quiz";
      if (Boolean(poll?.leadEnabled)) return "lead";
      if (t === "MULTIPLE_CHOICE") return "multiple";
      if (t === "RATING") return "rating";
      if (t === "RANKING") return "ranking";
      if (t === "OPEN_TEXT") return "open_text";
      if (t === "WORD_CLOUD") return "word_cloud";
      return "single";
    };

    const availableFiltersPayload = {
      liveState: String(event.liveState || "").toUpperCase(),
      questions: event.polls.map((p, i) => ({
        id: p.id,
        order: typeof p.order === "number" ? p.order : i,
        label:
          (typeof p.question === "string" && p.question.trim()) ||
          (typeof p.title === "string" && p.title.trim()) ||
          `Question ${i + 1}`,
        type: normalizeQuestionType(p),
        status: String(p.status || "").toUpperCase(),
      })),
    };

    const liveStateNow = String(event.liveState || "").toUpperCase();
    if (liveStateFilter && liveStateFilter !== "ALL" && liveStateFilter !== liveStateNow) {
      return res.json({
        event: { id: event.id, title: event.title, liveState: liveStateNow },
        filters: { from: fromRaw || null, to: toRaw || null, pollId: pollId || null, type: typeFilter || null, status: statusFilter || null, liveState: liveStateFilter || null },
        availableFilters: availableFiltersPayload,
        timeline: [],
        funnel: [],
        segments: [],
        insights: { underperforming: [], topEngagement: [] },
        lot2a: buildLot2aAnalyticsPayload({ emptySelection: true }),
      });
    }

    const filteredPolls = event.polls.filter((p) => {
      const normalizedType = normalizeQuestionType(p);
      const s = String(p.status || "").toUpperCase();
      if (pollId && p.id !== pollId) return false;
      if (typeFilter && typeFilter !== "ALL" && normalizedType.toUpperCase() !== typeFilter) return false;
      if (statusFilter && statusFilter !== "ALL" && s !== statusFilter) return false;
      return true;
    });
    const filteredPollIds = filteredPolls.map((p) => p.id);

    if (!filteredPollIds.length) {
      return res.json({
        event: { id: event.id, title: event.title, liveState: liveStateNow },
        filters: { from: fromRaw || null, to: toRaw || null, pollId: pollId || null, type: typeFilter || null, status: statusFilter || null, liveState: liveStateFilter || null },
        availableFilters: availableFiltersPayload,
        timeline: [],
        funnel: [],
        segments: [],
        insights: { underperforming: [], topEngagement: [] },
        lot2a: buildLot2aAnalyticsPayload({ emptySelection: true }),
      });
    }

    const range = { from, to };
    const [
      { participantsUnique, byPoll: pollAgg },
      minuteBuckets,
      optionCountsByPoll,
    ] = await Promise.all([
      fetchAnalyticsParticipantsByPoll(prisma, filteredPollIds, range),
      fetchAnalyticsVoteTimelineMinutes(prisma, filteredPollIds, range),
      fetchOptionVoteCountsByPoll(prisma, filteredPollIds, range),
    ]);

    // Engagement : uniquement questions effectivement proposées (multi = 1 Q via DISTINCT pollId).
    const proposedPollIds = filteredPolls
      .filter((p) => {
        const agg = pollAgg.get(p.id);
        return isProposedQuestion({
          status: p.status,
          voteCount: agg?.voteCount || 0,
          participants: agg?.participants || 0,
        });
      })
      .map((p) => p.id);

    const needProposedParticipants =
      proposedPollIds.length > 0 &&
      proposedPollIds.length !== filteredPollIds.length;
    const [answeredHistogram, proposedParticipantsAgg] = await Promise.all([
      fetchAnsweredQuestionsHistogram(prisma, proposedPollIds, range),
      needProposedParticipants
        ? fetchAnalyticsParticipantsByPoll(prisma, proposedPollIds, range)
        : Promise.resolve({ participantsUnique, byPoll: pollAgg }),
    ]);
    const engagementParticipantsUnique =
      proposedPollIds.length === 0
        ? 0
        : (proposedParticipantsAgg?.participantsUnique ?? participantsUnique);

    const firstVoteAt = minuteBuckets[0]?.bucketStart ?? null;
    const lastVoteAt =
      minuteBuckets.length > 0
        ? minuteBuckets[minuteBuckets.length - 1].bucketStart
        : null;
    let bucketMin = 1;
    if (firstVoteAt && lastVoteAt) {
      const mins = Math.max(
        1,
        Math.ceil((lastVoteAt.getTime() - firstVoteAt.getTime()) / 60000),
      );
      if (mins > 180) bucketMin = 5;
      if (mins > 600) bucketMin = 15;
    }

    /** @type {Map<string, number>} */
    const timelineMap = new Map();
    const bucketStartIso = (date) => {
      const d = new Date(date);
      d.setSeconds(0, 0);
      const m = d.getMinutes();
      d.setMinutes(Math.floor(m / bucketMin) * bucketMin);
      return d.toISOString();
    };
    for (const row of minuteBuckets) {
      const k = bucketStartIso(row.bucketStart);
      timelineMap.set(k, (timelineMap.get(k) || 0) + row.voteCount);
    }
    const timeline = [...timelineMap.entries()]
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([iso, voteCount]) => ({ bucketStart: iso, voteCount }));

    const questionRows = filteredPolls.map((p, i) => {
      const label =
        (typeof p.question === "string" && p.question.trim()) ||
        (typeof p.title === "string" && p.title.trim()) ||
        `Question ${i + 1}`;
      const agg = pollAgg.get(p.id);
      const participants = agg?.participants ?? 0;
      const responseRatePct =
        participantsUnique > 0 ? Math.round((participants / participantsUnique) * 1000) / 10 : 0;
      return {
        id: p.id,
        order: typeof p.order === "number" ? p.order : i,
        label,
        type: normalizeQuestionType(p),
        status: String(p.status || "").toUpperCase(),
        voteCount: agg?.voteCount || 0,
        participants,
        responseRatePct,
      };
    });

    const funnel = questionRows
      .sort((a, b) => a.order - b.order)
      .map((q, i, arr) => {
        const prev = i > 0 ? arr[i - 1].participants : q.participants;
        const dropOffPct = i > 0 && prev > 0 ? Math.round(((prev - q.participants) / prev) * 1000) / 10 : 0;
        return {
          questionId: q.id,
          order: q.order,
          label: q.label,
          participants: q.participants,
          responseRatePct: q.responseRatePct,
          dropOffPct: dropOffPct < 0 ? 0 : dropOffPct,
        };
      });

    const segmentBase = new Map();
    for (const q of questionRows) {
      const key = q.type;
      const item = segmentBase.get(key) || {
        type: key,
        questions: 0,
        voteCount: 0,
        participantsTotal: 0,
        responseRateTotal: 0,
      };
      item.questions += 1;
      item.voteCount += q.voteCount;
      item.participantsTotal += q.participants;
      item.responseRateTotal += q.responseRatePct;
      segmentBase.set(key, item);
    }
    const segments = [...segmentBase.values()].map((s) => ({
      type: s.type,
      questions: s.questions,
      voteCount: s.voteCount,
      avgParticipants: s.questions > 0 ? Math.round((s.participantsTotal / s.questions) * 10) / 10 : 0,
      avgResponseRatePct:
        s.questions > 0 ? Math.round((s.responseRateTotal / s.questions) * 10) / 10 : 0,
    }));

    const sortedByRate = [...questionRows].sort((a, b) => a.responseRatePct - b.responseRatePct);
    const underperforming = sortedByRate.filter((q) => q.responseRatePct <= underThresholdPct).slice(0, 5);
    const topEngagement = [...sortedByRate]
      .reverse()
      .filter((q) => q.responseRatePct >= topThresholdPct)
      .slice(0, 5);

    const lot2a = buildLot2aAnalyticsPayload({
      polls: filteredPolls,
      questionRows,
      participantsUnique: engagementParticipantsUnique,
      synthesisParticipantsUnique: participantsUnique,
      answeredHistogram,
      optionCountsByPoll,
      emptySelection: false,
    });

    return res.json({
      event: { id: event.id, title: event.title, liveState: liveStateNow },
      filters: {
        from: fromRaw || null,
        to: toRaw || null,
        pollId: pollId || null,
        type: typeFilter || null,
        status: statusFilter || null,
        liveState: liveStateFilter || null,
        underThresholdPct,
        topThresholdPct,
      },
      availableFilters: availableFiltersPayload,
      timeline: {
        bucketMinutes: bucketMin,
        series: timeline,
      },
      funnel,
      segments,
      insights: {
        underperforming,
        topEngagement,
      },
      lot2a,
    });
  } catch (e) {
    console.error("events/:eventId/analytics/v2", e);
    return res.status(500).json({ error: "Erreur serveur." });
  }
});

/**
 * Lot 1 ter #06 — détail question privé organisateur (indépendant publication mini-site).
 * Réutilise buildMinisiteResultDetail(+history) avec organizerAccess.
 */
app.get(
  "/events/:eventId/analytics/questions/:pollId/detail",
  requireAuth,
  async (req, res) => {
    const eventId = String(req.params.eventId || "").trim();
    const pollId = String(req.params.pollId || "").trim();
    try {
      const owned = await assertEventOwnedBy(eventId, req.userId);
      if (!owned.ok) {
        return res.status(owned.status).json({ error: "Événement introuvable." });
      }
      if (!pollId) {
        return res.status(400).json({ error: "Question invalide." });
      }
      const event = await prisma.event.findUnique({
        where: { id: eventId },
        select: {
          id: true,
          slug: true,
          isLiveConsumed: true,
          visibility: true,
          landingEnabled: true,
          miniSiteTabResults: true,
        },
      });
      if (!event) {
        return res.status(404).json({ error: "Événement introuvable." });
      }
      const includeHistory =
        req.query.history === "1" ||
        req.query.history === "true" ||
        req.query.includeHistory === "1" ||
        req.query.history == null;
      const built = await buildMinisiteResultDetail(prisma, event, pollId, {
        slug: event.slug || "",
        includeHistory,
        organizerAccess: true,
      });
      if (!built.ok) {
        return res.status(built.status || 404).json({
          error: built.message || "Détail indisponible pour cette question.",
          code: built.code || "NOT_FOUND",
        });
      }
      res.setHeader("Cache-Control", "no-store");
      return res.json(built.payload);
    } catch (e) {
      console.error("events/:eventId/analytics/questions/:pollId/detail", e);
      return res.status(500).json({ error: "Erreur serveur." });
    }
  },
);

app.get("/events/:eventId/analytics/v2/export.csv", requireAuth, async (req, res) => {
  const eventId = String(req.params.eventId || "").trim();
  try {
    const owned = await assertEventOwnedBy(eventId, req.userId);
    if (!owned.ok) {
      return res.status(owned.status).json({ error: "Événement introuvable." });
    }

    const eventMode = await prisma.event.findUnique({
      where: { id: eventId },
      select: { isLiveConsumed: true },
    });
    if (eventMode?.isLiveConsumed === false) {
      return res.status(403).json({ error: "Export disponible uniquement en mode réel" });
    }

    const forceComplete = String(req.query.scope || "").toLowerCase() === "complet";
    const dataset = await loadEventAnalyticsExportDataset(prisma, eventId, req.query, {
      forceComplete,
    });
    const csv = buildAnalysisCsv(dataset);
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", `attachment; filename="${csv.filename}"`);
    res.setHeader("Cache-Control", "no-store");
    return res.send(csv.body);
  } catch (e) {
    console.error("events/:eventId/analytics/v2/export.csv", e);
    if (e?.status) return res.status(e.status).json({ error: e.message || "Erreur." });
    return res.status(500).json({ error: "Erreur serveur." });
  }
});

app.get("/events/:eventId/analytics/export.xlsx", requireAuth, async (req, res) => {
  const eventId = String(req.params.eventId || "").trim();
  try {
    const owned = await assertEventOwnedBy(eventId, req.userId);
    if (!owned.ok) {
      return res.status(owned.status).json({ error: "Événement introuvable." });
    }

    const eventMode = await prisma.event.findUnique({
      where: { id: eventId },
      select: { isLiveConsumed: true },
    });
    if (eventMode?.isLiveConsumed === false) {
      return res.status(403).json({ error: "Export disponible uniquement en mode réel" });
    }

    const forceComplete = String(req.query.scope || "").toLowerCase() === "complet";
    const dataset = await loadEventAnalyticsExportDataset(prisma, eventId, req.query, {
      forceComplete,
    });
    const xlsx = await buildExcelWorkbook(dataset);
    res.setHeader(
      "Content-Type",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    );
    res.setHeader("Content-Disposition", `attachment; filename="${xlsx.filename}"`);
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("X-Avote-Export-Sheets", xlsx.sheets.join(","));
    res.setHeader("X-Avote-Export-Charts", xlsx.chartsStatus);
    return res.send(xlsx.buffer);
  } catch (e) {
    console.error("events/:eventId/analytics/export.xlsx", e);
    if (e?.status) return res.status(e.status).json({ error: e.message || "Erreur." });
    return res.status(500).json({ error: "Erreur serveur." });
  }
});

app.get("/events/:eventId/analytics/export.pdf", requireAuth, async (req, res) => {
  const eventId = String(req.params.eventId || "").trim();
  try {
    const owned = await assertEventOwnedBy(eventId, req.userId);
    if (!owned.ok) {
      return res.status(owned.status).json({ error: "Événement introuvable." });
    }

    const eventMode = await prisma.event.findUnique({
      where: { id: eventId },
      select: { isLiveConsumed: true },
    });
    if (eventMode?.isLiveConsumed === false) {
      return res.status(403).json({ error: "Export disponible uniquement en mode réel" });
    }

    const forceComplete = String(req.query.scope || "").toLowerCase() === "complet";
    const dataset = await loadEventAnalyticsExportDataset(prisma, eventId, req.query, {
      forceComplete,
    });
    const pdf = await buildPdfReport(dataset, {
      absolutize: absolutizeStoredAssetUrl,
    });
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `attachment; filename="${pdf.filename}"`);
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("X-Avote-Export-Pages", String(pdf.pages));
    return res.send(pdf.buffer);
  } catch (e) {
    console.error("events/:eventId/analytics/export.pdf", e);
    if (e?.status) return res.status(e.status).json({ error: e.message || "Erreur." });
    return res.status(500).json({ error: "Erreur serveur." });
  }
});

const SHARE_TOKEN_SECRET = process.env.JWT_SECRET || "avote-dev-share-secret";

function hashShareToken(token) {
  return crypto.createHash("sha256").update(String(token || "")).digest("hex");
}

/** Clé AES dérivée — récupération organisateur sans exposer le jeton en clair en base. */
function shareTokenEncKey() {
  return crypto.createHash("sha256").update(`avote-share-enc:${SHARE_TOKEN_SECRET}`).digest();
}

function encryptShareToken(token) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", shareTokenEncKey(), iv);
  const enc = Buffer.concat([cipher.update(String(token || ""), "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString("base64url")}.${tag.toString("base64url")}.${enc.toString("base64url")}`;
}

function decryptShareToken(blob) {
  try {
    const parts = String(blob || "").split(".");
    if (parts.length !== 3) return null;
    const [ivB64, tagB64, encB64] = parts;
    const iv = Buffer.from(ivB64, "base64url");
    const tag = Buffer.from(tagB64, "base64url");
    const enc = Buffer.from(encB64, "base64url");
    const decipher = crypto.createDecipheriv("aes-256-gcm", shareTokenEncKey(), iv);
    decipher.setAuthTag(tag);
    const out = Buffer.concat([decipher.update(enc), decipher.final()]);
    const token = out.toString("utf8");
    return token || null;
  } catch {
    return null;
  }
}

function signSharePayload(payload) {
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = crypto.createHmac("sha256", SHARE_TOKEN_SECRET).update(encoded).digest("base64url");
  return `${encoded}.${sig}`;
}

function verifyShareToken(token) {
  if (!token || typeof token !== "string" || !token.includes(".")) return null;
  const [encoded, sig] = token.split(".");
  if (!encoded || !sig) return null;
  const expected = crypto.createHmac("sha256", SHARE_TOKEN_SECRET).update(encoded).digest("base64url");
  try {
    const sigBuf = Buffer.from(String(sig));
    const expectedBuf = Buffer.from(String(expected));
    if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
      return null;
    }
  } catch {
    return null;
  }
  try {
    const payload = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8"));
    if (!payload || typeof payload !== "object") return null;
    if (typeof payload.uid !== "string" || !payload.uid.trim()) return null;
    if (typeof payload.exp !== "number" || !Number.isFinite(payload.exp)) return null;
    if (Date.now() > payload.exp) return null;
    return payload;
  } catch {
    return null;
  }
}

function parseAccountAnalyticsRequestFilters(source) {
  const src = source && typeof source === "object" ? source : {};
  const preset = typeof src.preset === "string" ? src.preset.trim() : "";
  const fromRaw = typeof src.from === "string" ? src.from.trim() : "";
  const toRaw = typeof src.to === "string" ? src.to.trim() : "";
  const eventId = typeof src.eventId === "string" ? src.eventId.trim() : "";
  const range = resolveAccountAnalyticsRange(preset, fromRaw, toRaw);
  if (range.from && range.to && range.from > range.to) {
    const err = new Error("La période est invalide (from > to).");
    err.status = 400;
    throw err;
  }
  if (fromRaw && !range.from && (!preset || preset === "custom" || /^d{4}-d{2}-d{2}$/.test(fromRaw) || fromRaw.includes("T"))) {
    const err = new Error("Paramètre from invalide.");
    err.status = 400;
    throw err;
  }
  if (toRaw && !range.to && (!preset || preset === "custom" || /^d{4}-d{2}-d{2}$/.test(toRaw) || toRaw.includes("T"))) {
    const err = new Error("Paramètre to invalide.");
    err.status = 400;
    throw err;
  }
  return {
    preset: range.preset,
    from: range.from,
    to: range.to,
    fromRaw: range.fromYmd || fromRaw || null,
    toRaw: range.toYmd || toRaw || null,
    eventId: eventId || null,
  };
}

app.get("/analytics/account", requireAuth, async (req, res) => {
  try {
    const filters = parseAccountAnalyticsRequestFilters(req.query);
    const payload = await buildAccountAnalyticsPayload(prisma, req.userId, {
      from: filters.from,
      to: filters.to,
      eventId: filters.eventId,
      preset: filters.preset,
      fromYmd: filters.fromRaw,
      toYmd: filters.toRaw,
    });
    return res.json({
      filters: {
        preset: filters.preset,
        from: filters.fromRaw,
        to: filters.toRaw,
        eventId: filters.eventId,
        periodLabel: payload?.scope?.periodLabel || null,
        eventLabel: payload?.scope?.eventLabel || null,
        timeZone: "Europe/Paris",
        excludeTestEvents: true,
      },
      ...payload,
    });
  } catch (e) {
    if (e?.status) return res.status(e.status).json({ error: e.message || "Erreur." });
    console.error("analytics/account", e);
    return res.status(500).json({ error: "Erreur serveur." });
  }
});

app.post("/analytics/account/share-link", requireAuth, async (req, res) => {
  try {
    const body = req.body ?? {};
    const expiresInHoursRaw = Number(body.expiresInHours ?? 168);
    const expiresInHours = Math.min(
      24 * 30,
      Math.max(1, Number.isFinite(expiresInHoursRaw) ? Math.floor(expiresInHoursRaw) : 168),
    );
    const filters = parseAccountAnalyticsRequestFilters(body);
    await buildAccountAnalyticsPayload(prisma, req.userId, {
      from: filters.from,
      to: filters.to,
      eventId: filters.eventId,
      preset: filters.preset,
      fromYmd: filters.fromRaw,
      toYmd: filters.toRaw,
    });
    const exp = Date.now() + expiresInHours * 60 * 60 * 1000;
    const shareId = crypto.randomUUID();
    const token = signSharePayload({
      sid: shareId,
      uid: req.userId,
      exp,
      from: filters.fromRaw,
      to: filters.toRaw,
      preset: filters.preset,
      eventId: filters.eventId,
    });
    await prisma.accountReportShareToken.create({
      data: {
        id: shareId,
        userId: req.userId,
        tokenHash: hashShareToken(token),
        tokenEnc: encryptShareToken(token),
        expiresAt: new Date(exp),
        fromDate: filters.from || null,
        toDate: filters.to || null,
        preset: filters.preset || null,
        eventId: filters.eventId || null,
      },
    });
    return res.json({
      shareId,
      token,
      expiresAt: new Date(exp).toISOString(),
      readonlyUrl: `/report/account/${encodeURIComponent(token)}`,
      preset: filters.preset || null,
      eventId: filters.eventId || null,
    });
  } catch (e) {
    if (e?.status) return res.status(e.status).json({ error: e.message || "Erreur." });
    console.error("analytics/account/share-link", e);
    return res.status(500).json({ error: "Erreur serveur." });
  }
});

app.get(
  "/analytics/account/shared/:token",
  accountAnalyticsShareLimiter,
  async (req, res) => {
    try {
      const token = String(req.params.token || "").trim();
      const payload = verifyShareToken(token);
      if (!payload) {
        return res.status(401).json({ error: "Lien invalide ou expiré." });
      }
      const sid = typeof payload.sid === "string" ? payload.sid.trim() : "";
      if (!sid) {
        return res.status(401).json({ error: "Lien invalide ou expiré." });
      }
      const share = await prisma.accountReportShareToken.findUnique({
        where: { id: sid },
        select: {
          id: true,
          userId: true,
          tokenHash: true,
          revokedAt: true,
          expiresAt: true,
          fromDate: true,
          toDate: true,
        },
      });
      if (!share) {
        return res.status(401).json({ error: "Lien invalide ou expiré." });
      }
      if (share.revokedAt) {
        return res.status(401).json({ error: "Lien révoqué." });
      }
      if (new Date(share.expiresAt).getTime() < Date.now()) {
        return res.status(401).json({ error: "Lien expiré." });
      }
      const expectedHash = hashShareToken(token);
      try {
        const a = Buffer.from(String(share.tokenHash || ""), "utf8");
        const b = Buffer.from(String(expectedHash || ""), "utf8");
        if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
          return res.status(401).json({ error: "Lien invalide ou expiré." });
        }
      } catch {
        return res.status(401).json({ error: "Lien invalide ou expiré." });
      }

      const filters = parseAccountAnalyticsRequestFilters({
        preset: typeof payload.preset === "string" ? payload.preset : "",
        from: typeof payload.from === "string" ? payload.from : "",
        to: typeof payload.to === "string" ? payload.to : "",
        eventId: typeof payload.eventId === "string" ? payload.eventId : "",
      });
      const data = await buildAccountAnalyticsPayload(prisma, share.userId, {
        from: filters.from,
        to: filters.to,
        eventId: filters.eventId,
        preset: filters.preset,
        fromYmd: filters.fromRaw,
        toYmd: filters.toRaw,
      });
      const readonly = toReadonlyAccountAnalyticsPayload(data);
      return res.json({
        readonly: true,
        expiresAt: new Date(share.expiresAt).toISOString(),
        filters: {
          preset: filters.preset,
          from: filters.fromRaw,
          to: filters.toRaw,
          eventId: filters.eventId,
          periodLabel: readonly?.scope?.periodLabel || null,
          eventLabel: readonly?.scope?.eventLabel || null,
          timeZone: "Europe/Paris",
          excludeTestEvents: true,
          locked: true,
        },
        ...readonly,
      });
    } catch (e) {
      if (e?.status) return res.status(e.status).json({ error: e.message || "Erreur." });
      console.error("analytics/account/shared/:token", e);
      return res.status(500).json({ error: "Erreur serveur." });
    }
  },
);

app.get("/analytics/account/share-links", requireAuth, async (req, res) => {
  try {
    const rows = await prisma.accountReportShareToken.findMany({
      where: { userId: req.userId },
      orderBy: { createdAt: "desc" },
      take: 100,
      select: {
        id: true,
        createdAt: true,
        expiresAt: true,
        revokedAt: true,
        fromDate: true,
        toDate: true,
        preset: true,
        eventId: true,
        tokenEnc: true,
      },
    });
    const eventIds = [
      ...new Set(
        rows
          .map((r) => (typeof r.eventId === "string" ? r.eventId.trim() : ""))
          .filter(Boolean),
      ),
    ];
    /** @type {Map<string, string>} */
    const eventTitles = new Map();
    if (eventIds.length) {
      const events = await prisma.event.findMany({
        where: { id: { in: eventIds }, userId: req.userId },
        select: { id: true, title: true },
      });
      for (const ev of events) eventTitles.set(ev.id, ev.title);
    }
    return res.json({
      links: rows.map((r) => {
        const token = r.tokenEnc ? decryptShareToken(r.tokenEnc) : null;
        const fromYmd = r.fromDate
          ? new Intl.DateTimeFormat("en-CA", {
              timeZone: "Europe/Paris",
              year: "numeric",
              month: "2-digit",
              day: "2-digit",
            }).format(r.fromDate)
          : null;
        const toYmd = r.toDate
          ? new Intl.DateTimeFormat("en-CA", {
              timeZone: "Europe/Paris",
              year: "numeric",
              month: "2-digit",
              day: "2-digit",
            }).format(r.toDate)
          : null;
        const preset = typeof r.preset === "string" && r.preset.trim() ? r.preset.trim() : "all";
        const eventId = typeof r.eventId === "string" && r.eventId.trim() ? r.eventId.trim() : null;
        return {
          id: r.id,
          createdAt: r.createdAt.toISOString(),
          expiresAt: r.expiresAt.toISOString(),
          revokedAt: r.revokedAt ? r.revokedAt.toISOString() : null,
          from: r.fromDate ? r.fromDate.toISOString() : null,
          to: r.toDate ? r.toDate.toISOString() : null,
          preset,
          eventId,
          periodLabel: accountPeriodLabelFr(preset, fromYmd, toYmd),
          eventLabel: eventId
            ? eventTitles.get(eventId) || "Événement (indisponible)"
            : "Tous les événements",
          readonlyUrl: token ? `/report/account/${encodeURIComponent(token)}` : null,
          urlRecoverable: Boolean(token),
        };
      }),
    });
  } catch (e) {
    console.error("analytics/account/share-links", e);
    return res.status(500).json({ error: "Erreur serveur." });
  }
});

app.post("/analytics/account/share-links/:shareId/revoke", requireAuth, async (req, res) => {
  try {
    const shareId = String(req.params.shareId || "").trim();
    if (!shareId) {
      return res.status(400).json({ error: "Identifiant de partage invalide." });
    }
    const existing = await prisma.accountReportShareToken.findFirst({
      where: {
        id: shareId,
        userId: req.userId,
      },
      select: { id: true, revokedAt: true },
    });
    if (!existing) {
      return res.status(404).json({ error: "Lien introuvable." });
    }
    if (!existing.revokedAt) {
      await prisma.accountReportShareToken.update({
        where: { id: shareId },
        data: { revokedAt: new Date() },
      });
    }
    return res.json({ ok: true, id: shareId });
  } catch (e) {
    console.error("analytics/account/share-links/:shareId/revoke", e);
    return res.status(500).json({ error: "Erreur serveur." });
  }
});

app.delete("/analytics/account/share-links/:shareId", requireAuth, async (req, res) => {
  try {
    const shareId = String(req.params.shareId || "").trim();
    if (!shareId) {
      return res.status(400).json({ error: "Identifiant de partage invalide." });
    }
    const existing = await prisma.accountReportShareToken.findFirst({
      where: { id: shareId, userId: req.userId },
      select: { id: true },
    });
    if (!existing) {
      return res.status(404).json({ error: "Lien introuvable." });
    }
    await prisma.accountReportShareToken.delete({ where: { id: shareId } });
    return res.json({ ok: true, id: shareId });
  } catch (e) {
    console.error("DELETE analytics/account/share-links/:shareId", e);
    return res.status(500).json({ error: "Erreur serveur." });
  }
});

app.delete("/analytics/account/share-links", requireAuth, async (req, res) => {
  try {
    const result = await prisma.accountReportShareToken.deleteMany({
      where: { userId: req.userId },
    });
    return res.json({ ok: true, deleted: result.count });
  } catch (e) {
    console.error("DELETE analytics/account/share-links", e);
    return res.status(500).json({ error: "Erreur serveur." });
  }
});

/**
 * Resolve export filters: scope=complet → toutes données ; sinon filtres query.
 * @param {Record<string, unknown>} query
 */
function resolveAccountAnalyticsExportFilters(query) {
  const forceComplete = String(query?.scope || "").toLowerCase() === "complet";
  if (forceComplete) {
    return {
      filters: parseAccountAnalyticsRequestFilters({ preset: "all" }),
      filtered: false,
    };
  }
  const filters = parseAccountAnalyticsRequestFilters(query);
  return {
    filters,
    filtered: accountAnalyticsQueryHasFilters({
      preset: filters.preset,
      eventId: filters.eventId,
      from: filters.from,
      to: filters.to,
    }),
  };
}

app.get("/analytics/account/export.csv", requireAuth, async (req, res) => {
  try {
    const { filters, filtered } = resolveAccountAnalyticsExportFilters(req.query);
    const payload = await buildAccountAnalyticsPayload(prisma, req.userId, {
      from: filters.from,
      to: filters.to,
      eventId: filters.eventId,
      preset: filters.preset,
      fromYmd: filters.fromRaw,
      toYmd: filters.toRaw,
    });
    const csv = buildAccountAnalyticsCsv(payload, { filtered });
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", `attachment; filename="${csv.filename}"`);
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("X-Avote-Export-Rows", String(csv.rowCount));
    return res.send(csv.body);
  } catch (e) {
    if (e?.status) return res.status(e.status).json({ error: e.message || "Erreur." });
    console.error("analytics/account/export.csv", e);
    return res.status(500).json({ error: "Erreur serveur." });
  }
});

app.get("/analytics/account/export.xlsx", requireAuth, async (req, res) => {
  try {
    const { filters, filtered } = resolveAccountAnalyticsExportFilters(req.query);
    const payload = await buildAccountAnalyticsPayload(prisma, req.userId, {
      from: filters.from,
      to: filters.to,
      eventId: filters.eventId,
      preset: filters.preset,
      fromYmd: filters.fromRaw,
      toYmd: filters.toRaw,
    });
    const xlsx = await buildAccountAnalyticsExcelWorkbook(payload, { filtered });
    res.setHeader(
      "Content-Type",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    );
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="${xlsx.filename}"`,
    );
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("X-Avote-Export-Rows", String(xlsx.rowCount));
    res.setHeader("X-Avote-Export-Sheets", xlsx.sheets.join(","));
    return res.send(xlsx.buffer);
  } catch (e) {
    if (e?.status) return res.status(e.status).json({ error: e.message || "Erreur." });
    console.error("analytics/account/export.xlsx", e);
    return res.status(500).json({ error: "Erreur serveur." });
  }
});

app.get("/events/:eventId/analytics/export.csv", requireAuth, async (req, res) => {
  const eventId = String(req.params.eventId || "").trim();
  try {
    const owned = await assertEventOwnedBy(eventId, req.userId);
    if (!owned.ok) {
      return res.status(owned.status).json({ error: "Événement introuvable." });
    }

    const eventMode = await prisma.event.findUnique({
      where: { id: eventId },
      select: { isLiveConsumed: true },
    });
    if (eventMode?.isLiveConsumed === false) {
      return res.status(403).json({ error: "Export disponible uniquement en mode réel" });
    }

    const forceComplete = String(req.query.scope || "").toLowerCase() === "complet";
    const dataset = await loadEventAnalyticsExportDataset(prisma, eventId, req.query, {
      forceComplete,
    });
    const csv = buildResultsCsv(dataset);
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", `attachment; filename="${csv.filename}"`);
    res.setHeader("Cache-Control", "no-store");
    return res.send(csv.body);
  } catch (e) {
    console.error("events/:eventId/analytics/export.csv", e);
    if (e?.status) return res.status(e.status).json({ error: e.message || "Erreur." });
    return res.status(500).json({ error: "Erreur serveur." });
  }
});

const server = http.createServer(app);

const io = new Server(server, {
  cors: {
    origin: resolveCorsOrigin,
    methods: ["GET", "POST"],
    credentials: true,
  },
});
liveIo = io;

pollUpdatedCoalescer = createPollUpdatedCoalescer({
  delayMs: 150,
  emit: async (pollId) => {
    try {
      const poll = await loadPollFull(pollId);
      if (poll) {
        io.to(roomPourPoll(pollId)).emit("poll_updated", pollToJson(poll));
      }
    } catch (e) {
      console.error("pollUpdatedCoalescer emit", e);
    }
  },
});

/** Réglages régie : auto-reveal (persisté sur l’événement). */
app.patch("/events/:eventId/auto-reveal-settings", requireAuth, async (req, res) => {
  try {
    const { eventId } = req.params;
    const owned = await assertEventOwnedBy(eventId, req.userId);
    if (!owned.ok) {
      return res.status(owned.status).json({ error: "Événement introuvable." });
    }
    const body = req.body ?? {};
    const data = /** @type {Record<string, unknown>} */ ({});
    if (typeof body.autoReveal === "boolean") {
      data.autoReveal = body.autoReveal;
    }
    if (body.autoRevealDelaySec != null) {
      const n = Number(body.autoRevealDelaySec);
      if ([3, 5, 10].includes(n)) {
        data.autoRevealDelaySec = n;
      }
    }
    if (Object.keys(data).length === 0) {
      return res.status(400).json({
        error:
          "Corps attendu : { autoReveal?: boolean, autoRevealDelaySec?: 3 | 5 | 10 }.",
      });
    }
    await annulationAutoRevealProgrammee(eventId);
    const updated = await prisma.event.update({
      where: { id: eventId },
      data,
    });
    await emitEventLiveUpdated(io, eventId);
    return res.json({
      ok: true,
      autoReveal: updated.autoReveal,
      autoRevealDelaySec: updated.autoRevealDelaySec,
    });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: "Erreur serveur." });
  }
});

/**
 * Socket.IO : plan broadcast/subscribe (poll/event/screen) public.
 * Commandes de projection (screen:action, screen:auto_rotate, screen:b_mode) :
 * JWT compte versionné + propriété de l’événement.
 * Les mutations compte / régie HTTP restent sur `requireAuth`.
 * Jetons autonomes invité / QR / partage / reh : hors de ce mécanisme.
 */
io.on("connection", (socket) => {
  socket.on("join_poll", (rawPollId) => {
    socket.join(roomPourPoll(String(rawPollId)));
  });

  socket.on("leave_poll", (rawPollId) => {
    socket.leave(roomPourPoll(String(rawPollId)));
  });

  socket.on("join_event", (rawEventId) => {
    const id = String(rawEventId);
    socket.join(roomPourEvent(id));
    /** Nouveau participant / reconnect : état courant sans action régisseur. */
    void emitEventLiveSnapshotToSocket(socket, id).catch((e) =>
      console.error("join_event snapshot", e),
    );
    void emitScreenCountToAdmins(io, id).catch((e) =>
      console.error("join_event screen:count", e),
    );
    void emitAllScreenPresenceToAdmins(io, id).catch((e) =>
      console.error("join_event screen:presence", e),
    );
  });

  socket.on("leave_event", (rawEventId) => {
    socket.leave(roomPourEvent(String(rawEventId)));
  });

  /** Clients /screen/[slug] : room globale eventId + room présence screen_{eventId}__main|__b */
  socket.on("screen:join", (payload) => {
    const eventId =
      payload && typeof payload.eventId === "string"
        ? payload.eventId.trim()
        : "";
    if (!eventId) return;
    socket.join(eventId);
    const screenId = normalizeScreenId(payload?.screenId);
    const presenceId = screenPresenceId(payload?.screenId);
    const room = roomPourScreen(eventId, presenceId);
    socket.join(room);
    socket.data.screenTargetRoom = room;
    socket.data.screenPresenceId = presenceId;
    socket.data.screenId = screenId;
    socket.data.screenEventId = eventId;
    void emitScreenCountToAdmins(io, eventId).catch((e) =>
      console.error("screen:join screen:count", e),
    );
    void emitScreenPresenceToAdmins(io, eventId, presenceId).catch((e) =>
      console.error("screen:join screen:presence", e),
    );
    // F5 / reconnect B indépendant : rejouer le display mémorisé (mémoire process).
    if (presenceId === "b") {
      const stored = getScreenBIndependentDisplay(eventId);
      if (stored) {
        void prisma.event
          .findUnique({
            where: { id: eventId },
            select: { voteState: true, activePollId: true },
          })
          .then((ev) => {
            if (!ev) return;
            const type =
              stored === "question"
                ? "QUESTION"
                : stored === "results"
                  ? "RESULTS"
                  : stored === "black"
                    ? "BLACK"
                    : "WAITING";
            socket.emit("screen:update", {
              eventId,
              type,
              displayState: stored,
              voteState: String(ev.voteState).toLowerCase(),
              pollId: ev.activePollId,
              screenId: "b",
            });
          })
          .catch((e) => console.error("screen:join replay B display", e));
      }
    }
  });

  socket.on("screen:leave", (payload) => {
    const eventId =
      payload && typeof payload.eventId === "string"
        ? payload.eventId.trim()
        : "";
    if (!eventId) return;
    socket.leave(eventId);
    const room = socket.data.screenTargetRoom;
    if (room) socket.leave(room);
    const presenceId = socket.data.screenPresenceId;
    if (socket.data.screenEventId === eventId) {
      socket.data.screenEventId = null;
      socket.data.screenTargetRoom = null;
      socket.data.screenPresenceId = null;
      socket.data.screenId = null;
    }
    void emitScreenCountToAdmins(io, eventId).catch((e) =>
      console.error("screen:leave screen:count", e),
    );
    if (presenceId) {
      void emitScreenPresenceToAdmins(io, eventId, String(presenceId)).catch(
        (e) => console.error("screen:leave screen:presence", e),
      );
    } else {
      void emitAllScreenPresenceToAdmins(io, eventId).catch((e) =>
        console.error("screen:leave screen:presence-all", e),
      );
    }
  });

  /**
   * Régie → indication « mode automatique » sur les clients /screen (pas de persistance).
   */
  socket.on("screen:auto_rotate", (payload) => {
    void enqueueProjectionSocketCommand(socket, async () => {
      const eventId =
        payload && typeof payload.eventId === "string"
          ? payload.eventId.trim()
          : "";
      if (!eventId) return;
      if (!(await authorizeProjectionSocketCommand(socket, eventId))) return;
      const screenId = normalizeScreenId(payload?.screenId);
      const targetedRoom = screenId ? roomPourScreen(eventId, screenId) : null;
      const enabled = Boolean(payload?.enabled);
      const msg = { eventId, enabled, screenId };
      if (targetedRoom) {
        io.to(targetedRoom).emit("screen:auto_rotate", msg);
        // Fallback robuste: passe aussi par la room event brute, filtrée côté client par screenId.
        io.to(eventId).emit("screen:auto_rotate", msg);
      } else {
        io.to(eventId).emit("screen:auto_rotate", msg);
      }
      io.to(roomPourEvent(eventId)).emit("screen:auto_rotate", msg);
    });
  });

  /**
   * Régie → mode sync/indépendant de l’écran B (pas de colonne DB V1).
   * Relais socket pour multi-navigateurs ; clients B mémorisent aussi en localStorage.
   */
  socket.on("screen:b_mode", (payload) => {
    void enqueueProjectionSocketCommand(socket, async () => {
      const eventId =
        payload && typeof payload.eventId === "string"
          ? payload.eventId.trim()
          : "";
      if (!eventId) return;
      if (!(await authorizeProjectionSocketCommand(socket, eventId))) return;
      const independent = Boolean(payload?.independent);
      if (!independent) {
        clearScreenBIndependentDisplay(eventId);
      }
      const syncFromRegie = String(payload?.syncDisplayState || "")
        .trim()
        .toLowerCase();
      const syncOk = ["question", "results", "waiting", "black"].includes(
        syncFromRegie,
      )
        ? syncFromRegie
        : null;
      const roomB = roomPourScreen(eventId, "b");

      const emitMode = (syncDisplayState) => {
        const msg = {
          eventId,
          independent,
          screenId: "b",
          syncDisplayState: syncDisplayState || null,
        };
        io.to(roomB).emit("screen:b_mode", msg);
        io.to(eventId).emit("screen:b_mode", msg);
        io.to(roomPourEvent(eventId)).emit("screen:b_mode", msg);
        // Après retour sync : push aussi un screen:update global pour que B suive A
        // même si un client a raté syncDisplayState sur b_mode.
        if (!independent && syncDisplayState) {
          const type =
            syncDisplayState === "question"
              ? "QUESTION"
              : syncDisplayState === "results"
                ? "RESULTS"
                : syncDisplayState === "black"
                  ? "BLACK"
                  : "WAITING";
          const updateMsg = {
            eventId,
            type,
            displayState: syncDisplayState,
            voteState: null,
            pollId: null,
            screenId: null,
          };
          io.to(roomB).emit("screen:update", updateMsg);
          io.to(eventId).emit("screen:update", updateMsg);
          io.to(roomPourEvent(eventId)).emit("screen:update", updateMsg);
        }
      };

      if (independent || syncOk) {
        emitMode(syncOk);
        return;
      }

      // Décochage sans syncDisplayState : lire A en base puis emit (filet).
      try {
        const ev = await prisma.event.findUnique({
          where: { id: eventId },
          select: { screenDisplayState: true, displayState: true },
        });
        if (!ev) {
          emitMode(null);
          return;
        }
        const ds = String((ev.screenDisplayState ?? ev.displayState) || "waiting")
          .trim()
          .toLowerCase();
        emitMode(
          ["question", "results", "waiting", "black"].includes(ds) ? ds : "waiting",
        );
      } catch (e) {
        console.error("screen:b_mode syncDisplay", e);
        emitMode(null);
      }
    });
  });

  /** Régie → persistance displayState + écrans (ne modifie pas voteState) */
  socket.on("screen:action", (payload) => {
    void enqueueProjectionSocketCommand(socket, async () => {
      const eventId =
        payload && typeof payload.eventId === "string"
          ? payload.eventId.trim()
          : "";
      const type = payload && payload.type != null ? String(payload.type) : "";
      const screenId = normalizeScreenId(payload?.screenId);
      const targetedRoom = screenId ? roomPourScreen(eventId, screenId) : null;
      if (!eventId || !type) return;
      const allowed = new Set(["RESULTS", "QUESTION", "WAITING", "BLACK"]);
      if (!allowed.has(type)) return;
      if (!(await authorizeProjectionSocketCommand(socket, eventId))) return;
      const displayMap = {
        RESULTS: "RESULTS",
        QUESTION: "QUESTION",
        WAITING: "WAITING",
        BLACK: "BLACK",
      };
      const displayState = displayMap[type];
      /**
       * Ciblage B (et sid legacy) : emit synchrone SANS await Prisma.
       * Sinon deux screen:action rapides (seed QUESTION à l’activation indep
       * puis Attente/QR) se croisent au findUnique et la dernière complétée
       * (souvent QUESTION) écrase WAITING ~200ms plus tard.
       */
      if (targetedRoom) {
        const dsLower = String(displayState).toLowerCase();
        if (screenId === "b") {
          setScreenBIndependentDisplay(eventId, dsLower);
        }
        const msg = {
          eventId,
          type,
          displayState: dsLower,
          voteState: null,
          pollId: null,
          screenId,
        };
        io.to(targetedRoom).emit("screen:update", msg);
        // Fallback robuste: passe aussi par la room event brute, filtrée côté client par screenId.
        io.to(eventId).emit("screen:update", msg);
        io.to(roomPourEvent(eventId)).emit("screen:update", msg);
        return;
      }
      try {
        await prisma.event.update({
          where: { id: eventId },
          data: { screenDisplayState: displayState },
        });
        const fresh = await prisma.event.findUnique({ where: { id: eventId } });
        if (!fresh) return;
        io.to(eventId).emit("screen:update", {
          eventId,
          type,
          displayState: String(
            fresh.screenDisplayState ?? fresh.displayState,
          ).toLowerCase(),
          voteState: String(fresh.voteState).toLowerCase(),
          pollId: fresh.activePollId,
          screenId: null,
        });
      } catch (e) {
        console.error("screen:action", e);
      }
    });
  });

  socket.on("disconnect", () => {
    const id = socket.data.screenEventId;
    if (id) {
      void emitScreenCountToAdmins(io, id).catch((e) =>
        console.error("disconnect screen:count", e),
      );
      void emitAllScreenPresenceToAdmins(io, id).catch((e) =>
        console.error("disconnect screen:presence", e),
      );
    }
  });
});

/** Empêche qu’un rejet Prisma non intercepté tue le process Railway. */
process.on("unhandledRejection", (reason) => {
  console.error("[unhandledRejection]", reason);
});

const ENABLE_TIMERS = process.env.ENABLE_TIMERS === "true";

server.listen(PORT, "0.0.0.0", () => {
  console.log(`API Avote sur http://localhost:${PORT}`);
  console.log(`Socket.io sur le même port (${PORT})`);
  console.log(
    `Chrono question : durée max ${QUESTION_TIMER_SEC_MAX} s (${Math.floor(QUESTION_TIMER_SEC_MAX / 86400)} j)`,
  );
  const stripeStatus = getStripeModeStatus();
  console.log(
    `Stripe mode: ${stripeStatus.mode} (ops financières ${stripeStatus.financialOpsAllowed ? "autorisées TEST" : "bloquées"})`,
  );
  seedOfferCatalog(prisma)
    .then((r) => {
      console.log(
        `Catalogue offres: ${r.offersUpserted} upsert, ${r.pricesCreated} prix créés`,
      );
    })
    .catch((e) => {
      console.warn(
        "Catalogue offres: seed au démarrage différé (migrate ?)",
        e?.code || e?.message || e,
      );
    });
  const { pruneExpiredAuthSecrets } = require("./lib/authRetention");
  pruneExpiredAuthSecrets({ force: true }).catch((e) => {
    console.warn(
      "Purge sessions/jetons au démarrage différée",
      e?.code || e?.message || e,
    );
  });

  if (ENABLE_TIMERS) {
    setInterval(async () => {
      try {
        const candidats = await prisma.event.findMany({
          where: {
            questionTimerTotalSec: { not: null },
            voteState: "OPEN",
            activePollId: { not: null },
          },
          select: { id: true },
          take: 100,
        });
        for (const row of candidats) {
          await fermerVoteSiChronoEpuise(io, row.id);
        }
      } catch (err) {
        console.error("scan chrono auto-close", err);
      }
    }, 2000);

    setInterval(async () => {
      try {
        const due = await prisma.event.findMany({
          where: {
            autoRevealShowResultsAt: { lte: new Date() },
            voteState: "CLOSED",
          },
          select: { id: true },
          take: 20,
        });
        for (const row of due) {
          await appliquerAutoRevealResultats(io, row.id);
        }
      } catch (err) {
        console.error("scan auto-reveal", err);
      }
    }, 1000);
  }
});
