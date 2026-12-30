/**
 * V1A Lot 6.2 — export portabilité « Mes données personnelles ».
 * ZIP JSON structuré ; exclut secrets, données tiers, votes individuels.
 */
const JSZip = require("jszip");

const EXPORT_SCHEMA_VERSION = 1;

/** @param {Date | string | null | undefined} d */
function iso(d) {
  if (!d) return null;
  try {
    return new Date(d).toISOString();
  } catch {
    return null;
  }
}

/**
 * Construit le payload structuré (sans secrets).
 * @param {{
 *   user: Record<string, unknown>;
 *   billingProfile: Record<string, unknown> | null;
 *   organizerProfiles: Array<Record<string, unknown>>;
 *   templates: Array<Record<string, unknown>>;
 *   events: Array<Record<string, unknown>>;
 *   payments: Array<Record<string, unknown>>;
 *   activations: Array<Record<string, unknown>>;
 *   favorites: Array<Record<string, unknown>>;
 *   following: Array<Record<string, unknown>>;
 *   participations?: Array<Record<string, unknown>>;
 *   invitations?: Array<Record<string, unknown>>;
 *   cguAcceptances?: Array<Record<string, unknown>>;
 *   cgvAcceptances?: Array<Record<string, unknown>>;
 *   consents: Array<Record<string, unknown>>;
 *   exportedAt?: string;
 * }} data
 */
function buildPersonalDataPayload(data) {
  const exportedAt = data.exportedAt || new Date().toISOString();
  const u = data.user || {};

  return {
    schemaVersion: EXPORT_SCHEMA_VERSION,
    exportedAt,
    notice: {
      fr: [
        "Export des données personnelles de votre compte AVOTE (droit à la portabilité / accès).",
        "Exclus : mots de passe, jetons, secrets, données de tiers (contacts collectés pour vos événements), votes individuels des participants.",
        "Les factures et obligations légales comptables peuvent être conservées par AVOTE indépendamment de cet export.",
      ].join(" "),
    },
    informationsPersonnelles: {
      id: u.id ?? null,
      email: u.email ?? null,
      firstName: u.firstName ?? null,
      lastName: u.lastName ?? null,
      phone: u.phone ?? null,
      countryCode: u.countryCode ?? null,
      hasProfilePhoto: Boolean(u.photoUrl),
      provider: u.provider ?? null,
      role: u.role ?? null,
      emailVerifiedAt: iso(/** @type {any} */ (u.emailVerifiedAt)),
      /** EE.0.5 — identité publique (pseudo) ; distincte du profil privé. */
      publicDisplayName:
        typeof u.publicDisplayName === "string" && u.publicDisplayName.trim()
          ? u.publicDisplayName.trim()
          : null,
      publicDisplayNameUpdatedAt: iso(
        /** @type {any} */ (u.publicDisplayNameUpdatedAt),
      ),
      /** EE.1 — acceptation versionnée des règles de contribution. */
      contributionRulesAcceptedVersion:
        typeof u.contributionRulesAcceptedVersion === "string"
          ? u.contributionRulesAcceptedVersion
          : null,
      contributionRulesAcceptedAt: iso(
        /** @type {any} */ (u.contributionRulesAcceptedAt),
      ),
      contributionsSuspendedAt: iso(
        /** @type {any} */ (u.contributionsSuspendedAt),
      ),
      /** JUR.2 — historique des acceptations CGU (version + horodatage). */
      cguAcceptances: Array.isArray(data.cguAcceptances)
        ? data.cguAcceptances.map((row) => ({
            version: typeof row.version === "string" ? row.version : null,
            acceptedAt: iso(row.acceptedAt),
          }))
        : [],
      /** JUR.3 — historique des acceptations CGV liées aux commandes. */
      cgvAcceptances: Array.isArray(data.cgvAcceptances)
        ? data.cgvAcceptances.map((row) => ({
            version: typeof row.version === "string" ? row.version : null,
            acceptedAt: iso(row.acceptedAt),
            checkoutKind:
              typeof row.checkoutKind === "string" ? row.checkoutKind : null,
            stripeSessionId:
              typeof row.stripeSessionId === "string"
                ? row.stripeSessionId
                : null,
            paymentId: typeof row.paymentId === "string" ? row.paymentId : null,
          }))
        : [],
      lastLoginAt: iso(/** @type {any} */ (u.lastLoginAt)),
      createdAt: iso(/** @type {any} */ (u.createdAt)),
      updatedAt: iso(/** @type {any} */ (u.updatedAt)),
      eventCredits: Number(u.eventCredits) || 0,
      preferredSpace:
        String(u.preferredSpace || "").toUpperCase() === "PARTICIPANT"
          ? "PARTICIPANT"
          : "ORGANIZER",
      billingProfile: data.billingProfile
        ? {
            clientType: data.billingProfile.clientType ?? null,
            legalName: data.billingProfile.legalName ?? null,
            firstName: data.billingProfile.firstName ?? null,
            lastName: data.billingProfile.lastName ?? null,
            companyName: data.billingProfile.companyName ?? null,
            siret: data.billingProfile.siret ?? null,
            vatNumber: data.billingProfile.vatNumber ?? null,
            addressLine1: data.billingProfile.addressLine1 ?? null,
            addressLine2: data.billingProfile.addressLine2 ?? null,
            postalCode: data.billingProfile.postalCode ?? null,
            city: data.billingProfile.city ?? null,
            countryCode: data.billingProfile.countryCode ?? null,
            billingEmail: data.billingProfile.billingEmail ?? null,
            createdAt: iso(/** @type {any} */ (data.billingProfile.createdAt)),
            updatedAt: iso(/** @type {any} */ (data.billingProfile.updatedAt)),
          }
        : null,
    },
    profilsOrganisateurs: (data.organizerProfiles || []).map((p) => ({
      id: p.id,
      type: p.type,
      slug: p.slug,
      displayName: p.displayName,
      bio: p.bio ?? null,
      websiteUrl: p.websiteUrl ?? null,
      organizationCategory: p.organizationCategory ?? null,
      publicEmail: p.publicEmail ?? null,
      publicPhone: p.publicPhone ?? null,
      city: p.city ?? null,
      countryCode: p.countryCode ?? null,
      socialLinks: p.socialLinks ?? null,
      isPublic: Boolean(p.isPublic),
      hasImage: Boolean(p.imageUrl),
      createdAt: iso(/** @type {any} */ (p.createdAt)),
      updatedAt: iso(/** @type {any} */ (p.updatedAt)),
    })),
    modelesEvenements: (data.templates || []).map((t) => ({
      id: t.id,
      name: t.name,
      isDefault: Boolean(t.isDefault),
      organizerProfileId: t.organizerProfileId ?? null,
      settings: t.settings ?? null,
      createdAt: iso(/** @type {any} */ (t.createdAt)),
      updatedAt: iso(/** @type {any} */ (t.updatedAt)),
    })),
    evenements: (data.events || []).map((e) => ({
      id: e.id,
      title: e.title,
      slug: e.slug,
      status: e.status ?? null,
      visibility: e.visibility ?? null,
      city: e.city ?? null,
      startsAt: iso(/** @type {any} */ (e.startsAt)),
      liveState: e.liveState ?? null,
      isLiveConsumed: Boolean(e.isLiveConsumed),
      eventPlanType: e.eventPlanType ?? null,
      participantsLimit: e.participantsLimit ?? null,
      participantsUsed: e.participantsUsed ?? null,
      landingEnabled: e.landingEnabled ?? null,
      organizerProfileId: e.organizerProfileId ?? null,
      createdAt: iso(/** @type {any} */ (e.createdAt)),
      updatedAt: iso(/** @type {any} */ (e.updatedAt)),
      note: "Métadonnées de vos événements uniquement — sans votes, réponses participants ni contacts tiers.",
    })),
    historiqueAchats: (data.payments || []).map((p) => ({
      id: p.id,
      kind: p.kind ?? null,
      amountCents: p.amount ?? null,
      credits: p.credits ?? null,
      quantity: p.quantity ?? null,
      currency: p.currency ?? null,
      packSize: p.packSize ?? null,
      capacity: p.capacity ?? null,
      offerCode: p.offerCode ?? null,
      eventId: p.eventId ?? null,
      invoiceNumber: p.invoiceNumber ?? null,
      hasInvoicePdf: Boolean(p.invoicePdfUrl),
      createdAt: iso(/** @type {any} */ (p.createdAt)),
    })),
    historiqueActivations: (data.activations || []).map((a) => ({
      id: a.id,
      planType: a.planType ?? null,
      participantsLimit: a.participantsLimit ?? null,
      source: a.source ?? null,
      paymentId: a.paymentId ?? null,
      eventId: a.eventId ?? null,
      eventTitle: a.event?.title ?? null,
      consumedAt: iso(/** @type {any} */ (a.consumedAt)),
      createdAt: iso(/** @type {any} */ (a.createdAt)),
    })),
    favoris: (data.favorites || []).map((f) => ({
      eventId: f.eventId,
      createdAt: iso(/** @type {any} */ (f.createdAt)),
      event: f.event
        ? {
            id: f.event.id,
            title: f.event.title,
            slug: f.event.slug,
            city: f.event.city ?? null,
            startsAt: iso(/** @type {any} */ (f.event.startsAt)),
            visibility: f.event.visibility ?? null,
          }
        : null,
    })),
    participations: (data.participations || []).map((p) => ({
      eventId: p.eventId,
      participatedAt: iso(/** @type {any} */ (p.participatedAt)),
      event: p.event
        ? {
            id: p.event.id,
            title: p.event.title,
            slug: p.event.slug,
          }
        : null,
    })),
    invitations: (data.invitations || []).map((inv) => ({
      eventId: inv.eventId,
      grantedAt: iso(/** @type {any} */ (inv.grantedAt)),
      event: inv.event
        ? {
            id: inv.event.id,
            title: inv.event.title,
            slug: inv.event.slug,
          }
        : null,
    })),
    organisateursSuivis: (data.following || []).map((f) => ({
      organizerProfileId: f.organizerProfileId,
      createdAt: iso(/** @type {any} */ (f.createdAt)),
      organizer: f.organizerProfile
        ? {
            id: f.organizerProfile.id,
            slug: f.organizerProfile.slug,
            displayName: f.organizerProfile.displayName,
            type: f.organizerProfile.type,
            isPublic: Boolean(f.organizerProfile.isPublic),
          }
        : null,
    })),
    /**
     * EE.1 — contributions personnelles (préparation RGPD ; purge définitive EE.5).
     * Jamais de voterSessionId / e-mails tiers / signalements d’autrui.
     */
    commentaires: (data.comments || []).map((c) => ({
      id: c.id,
      eventId: c.eventId,
      context: c.context,
      articleId: c.articleId ?? null,
      photoId: c.photoId ?? null,
      parentId: c.parentId ?? null,
      body: typeof c.body === "string" ? c.body : "",
      status: c.status,
      authorKind: c.authorKind,
      createdAt: iso(/** @type {any} */ (c.createdAt)),
      editedAt: iso(/** @type {any} */ (c.editedAt)),
      deletedAt: iso(/** @type {any} */ (c.deletedAt)),
    })),
    /** EE.5 — signalements / décisions / recours / blocages concernant la personne. */
    echangesModeration: data.exchangesModeration || {
      signalementsEffectues: [],
      decisionsMeConcernant: [],
      recours: [],
      blocagesEvenement: [],
    },
    consentements: Array.isArray(data.consents) ? data.consents : [],
  };
}

/**
 * @param {ReturnType<typeof buildPersonalDataPayload>} payload
 * @returns {Promise<Buffer>}
 */
async function buildPersonalDataZipBuffer(payload) {
  const zip = new JSZip();
  const readme = [
    "AVOTE — Export de vos données personnelles",
    `Date d'export (UTC) : ${payload.exportedAt}`,
    `Version de schéma : ${payload.schemaVersion}`,
    "",
    "Contenu :",
    "- informations-personnelles.json",
    "- profils-organisateurs.json",
    "- modeles-evenements.json",
    "- evenements.json",
    "- historique-achats.json",
    "- historique-activations.json",
    "- favoris.json",
    "- organisateurs-suivis.json",
    "- participations.json",
    "- invitations.json",
    "- commentaires.json (EE.1 — vos contributions)",
    "- echanges-moderation.json (EE.5 — signalements, décisions, recours, blocages vous concernant)",
    "- consentements.json",
    "- export-complet.json (même contenu regroupé)",
    "",
    payload.notice.fr,
    "",
    "Contact : contact@avote.app",
  ].join("\n");

  zip.file("README.txt", readme);
  zip.file(
    "informations-personnelles.json",
    JSON.stringify(payload.informationsPersonnelles, null, 2),
  );
  zip.file(
    "profils-organisateurs.json",
    JSON.stringify(payload.profilsOrganisateurs, null, 2),
  );
  zip.file(
    "modeles-evenements.json",
    JSON.stringify(payload.modelesEvenements, null, 2),
  );
  zip.file("evenements.json", JSON.stringify(payload.evenements, null, 2));
  zip.file(
    "historique-achats.json",
    JSON.stringify(payload.historiqueAchats, null, 2),
  );
  zip.file(
    "historique-activations.json",
    JSON.stringify(payload.historiqueActivations, null, 2),
  );
  zip.file("favoris.json", JSON.stringify(payload.favoris, null, 2));
  zip.file(
    "organisateurs-suivis.json",
    JSON.stringify(payload.organisateursSuivis, null, 2),
  );
  zip.file(
    "participations.json",
    JSON.stringify(payload.participations || [], null, 2),
  );
  zip.file(
    "invitations.json",
    JSON.stringify(payload.invitations || [], null, 2),
  );
  zip.file(
    "commentaires.json",
    JSON.stringify(payload.commentaires || [], null, 2),
  );
  zip.file(
    "echanges-moderation.json",
    JSON.stringify(payload.echangesModeration || {}, null, 2),
  );
  zip.file("consentements.json", JSON.stringify(payload.consentements, null, 2));
  zip.file("export-complet.json", JSON.stringify(payload, null, 2));

  const buf = await zip.generateAsync({
    type: "nodebuffer",
    compression: "DEFLATE",
    compressionOptions: { level: 6 },
  });
  return Buffer.from(buf);
}

/**
 * Charge les données compte puis produit le ZIP.
 * @param {import("@prisma/client").PrismaClient} prisma
 * @param {string} userId
 */
async function collectAndBuildPersonalDataZip(prisma, userId) {
  const [
    user,
    organizerProfiles,
    templates,
    events,
    payments,
    activations,
    favorites,
    following,
    comments,
    participations,
    invitations,
    cguAcceptances,
    cgvAcceptances,
  ] = await Promise.all([
    prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        phone: true,
        countryCode: true,
        photoUrl: true,
        provider: true,
        role: true,
        emailVerifiedAt: true,
        publicDisplayName: true,
        publicDisplayNameUpdatedAt: true,
        contributionRulesAcceptedVersion: true,
        contributionRulesAcceptedAt: true,
        contributionsSuspendedAt: true,
        lastLoginAt: true,
        createdAt: true,
        updatedAt: true,
        eventCredits: true,
        preferredSpace: true,
        billingProfile: true,
      },
    }),
    prisma.organizerProfile.findMany({
      where: { ownerUserId: userId },
      orderBy: { createdAt: "asc" },
    }),
    prisma.eventTemplate.findMany({
      where: { ownerUserId: userId },
      orderBy: { createdAt: "asc" },
    }),
    prisma.event.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        title: true,
        slug: true,
        status: true,
        visibility: true,
        city: true,
        startsAt: true,
        liveState: true,
        isLiveConsumed: true,
        eventPlanType: true,
        participantsLimit: true,
        participantsUsed: true,
        landingEnabled: true,
        organizerProfileId: true,
        createdAt: true,
        updatedAt: true,
      },
    }),
    prisma.payment.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        kind: true,
        amount: true,
        credits: true,
        quantity: true,
        currency: true,
        packSize: true,
        capacity: true,
        offerCode: true,
        eventId: true,
        invoiceNumber: true,
        invoicePdfUrl: true,
        createdAt: true,
      },
    }),
    prisma.eventActivation.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        planType: true,
        participantsLimit: true,
        source: true,
        paymentId: true,
        eventId: true,
        consumedAt: true,
        createdAt: true,
        event: { select: { title: true } },
      },
    }),
    prisma.eventFavorite.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      include: {
        event: {
          select: {
            id: true,
            title: true,
            slug: true,
            city: true,
            startsAt: true,
            visibility: true,
          },
        },
      },
    }),
    prisma.organizerFollow.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      include: {
        organizerProfile: {
          select: {
            id: true,
            slug: true,
            displayName: true,
            type: true,
            isPublic: true,
          },
        },
      },
    }),
    prisma.eventComment.findMany({
      where: { authorUserId: userId },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        eventId: true,
        context: true,
        articleId: true,
        photoId: true,
        parentId: true,
        body: true,
        status: true,
        authorKind: true,
        createdAt: true,
        editedAt: true,
        deletedAt: true,
      },
    }),
    prisma.eventParticipation
      .findMany({
        where: { userId },
        orderBy: { participatedAt: "desc" },
        include: {
          event: { select: { id: true, title: true, slug: true } },
        },
      })
      .catch(() => []),
    prisma.eventGuestAccess
      .findMany({
        where: { userId },
        orderBy: { grantedAt: "desc" },
        include: {
          event: { select: { id: true, title: true, slug: true } },
        },
      })
      .catch(() => []),
    prisma.cguAcceptance
      .findMany({
        where: { userId },
        orderBy: { acceptedAt: "asc" },
        select: { version: true, acceptedAt: true },
      })
      .catch(() => []),
    prisma.cgvAcceptance
      .findMany({
        where: { userId },
        orderBy: { acceptedAt: "asc" },
        select: {
          version: true,
          acceptedAt: true,
          checkoutKind: true,
          stripeSessionId: true,
          paymentId: true,
        },
      })
      .catch(() => []),
  ]);

  if (!user) {
    return { ok: false, status: 404, error: "Utilisateur introuvable." };
  }

  let exchangesModeration = {
    signalementsEffectues: [],
    decisionsMeConcernant: [],
    recours: [],
    blocagesEvenement: [],
  };
  try {
    const {
      collectExchangesPersonalData,
    } = require("./eventCommentsAdmin");
    exchangesModeration = await collectExchangesPersonalData(prisma, userId);
  } catch {
    // Tables EE.5 absentes tant que migration non appliquée — export reste valide.
  }

  const { billingProfile, ...userRest } = user;
  const payload = buildPersonalDataPayload({
    user: userRest,
    billingProfile,
    organizerProfiles,
    templates,
    events,
    payments,
    activations,
    favorites,
    following,
    comments,
    participations,
    invitations,
    cguAcceptances,
    cgvAcceptances,
    exchangesModeration,
    consents: listAccountConsents(),
  });

  const buffer = await buildPersonalDataZipBuffer(payload);
  const day = payload.exportedAt.slice(0, 10);
  const filename = `avote-mes-donnees-${day}.zip`;
  return { ok: true, buffer, filename, payload };
}

/**
 * Consentements personnels plateforme enregistrés sur le compte.
 * V1A : aucun consentement marketing / notif plateforme n’est collecté —
 * on n’invente pas de préférences. Retourne uniquement l’existant (vide).
 * @returns {Array<{
 *   id: string;
 *   type: string;
 *   label: string;
 *   status: string;
 *   acceptedAt: string | null;
 *   withdrawnAt: string | null;
 *   canWithdraw: boolean;
 * }>}
 */
function listAccountConsents() {
  return [];
}

module.exports = {
  EXPORT_SCHEMA_VERSION,
  buildPersonalDataPayload,
  buildPersonalDataZipBuffer,
  collectAndBuildPersonalDataZip,
  listAccountConsents,
};
