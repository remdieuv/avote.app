/**
 * JUR.3 — acceptation explicite et versionnée des CGV avant paiement.
 * Distinct de l’acceptation des CGU (JUR.2).
 */

const CURRENT_CGV_VERSION = "cgv-2026-12-30-2";
const CGV_PUBLISHED_AT = new Date("2026-12-30T00:00:00.000Z");
const CGV_DOCUMENT_TITLE = "Conditions générales de vente d’AVOTE";

const CGV_DOCUMENT_CONTENT = `Conditions générales de vente
Dernière mise à jour : 30 décembre 2026
Version : ${CURRENT_CGV_VERSION}

Les présentes CGV s’appliquent aux achats d’activations et de recharges de capacité participants sur AVOTE.

1. Vendeur
Vendeur : DUVAL REMI ANDRE EI
Nom commercial : AVOTE
SIRET : 42081749600037
RCS : Rennes A 420 817 496
Adresse : 6 rue de la Noue, 35530 Servon-sur-Vilaine, France
TVA : FR22420817496 — régime : franchise en base de TVA
Contact : contact@avote.app — communication : communication@avote.app — 09 72 12 95 42 — WhatsApp Business.
Les demandes juridiques, relatives aux données personnelles, les réclamations et les rétractations sont adressées à contact@avote.app.

2. Objet — prestations concernées
Les présentes CGV portent sur la vente de crédits de capacité participants pour animer des événements sur la plateforme AVOTE :
- Activations (packs de capacité pour démarrer ou configurer un événement) ;
- Recharges (top-up) de capacité en cours d’événement, cumulatives.

Paliers de packs proposés par le catalogue produit (sous réserve d’évolution affichée sur la page Tarifs) : 50, 100, 250, 500 et 1 000 participants. Prix indicatifs de référence du catalogue (TTC, EUR) : 4,99 € / 9,49 € / 22,99 € / 44,99 € / 79,99 €. Les prix effectivement facturés sont ceux affichés au moment du paiement. Une activation peut être achetée en quantité supérieure ou égale à 1 ; chaque unité crédite une activation du pack choisi sur le compte.

Au-delà de 1 000 participants, une offre sur devis peut être demandée auprès de AVOTE (contact@avote.app — 09 72 12 95 42). Cette demande n’ouvre pas de paiement en ligne et ne modifie pas les plafonds techniques de la plateforme.

Une offre gratuite permanente permet de démarrer un événement avec 10 participants, sans carte bancaire. Il n’existe pas d’abonnement obligatoire dans le modèle commercial actuel.

Les présentes CGV s’appliquent aux acheteurs particuliers (consommateurs) et professionnels. Les règles protectrices du Code de la consommation s’appliquent aux consommateurs.

Les présentes CGV ne couvrent pas la vente de biens physiques. L’usage du service est également soumis aux CGU.

3. Prix et TVA
Les prix sont indiqués en euros. L’exploitant relève de la franchise en base de TVA au sens de l’article 293 B du Code général des impôts : la TVA n’est pas applicable. En conséquence, les factures portent la mention « TVA non applicable, art. 293 B du CGI ». Le numéro de TVA intracommunautaire est FR22420817496.

4. Commande et paiement (Stripe)
La commande s’effectue en ligne depuis l’espace compte, la page Tarifs ou la régie d’événement via une session de paiement Stripe Checkout. Le paiement est traité par Stripe Payments Europe, Limited. AVOTE n’a pas accès aux données complètes de carte bancaire.

Avant la création de la session Stripe Checkout, une fenêtre de confirmation de commande présente l’offre, la quantité et le montant total. L’acheteur doit y cocher une case obligatoire, non précochée : « J'ai lu et j'accepte les Conditions générales de vente d'AVOTE. » Les CGV restent consultables avant paiement. Cette acceptation est exigée pour les activations et les recharges. Elle n’est pas redemandée lors de la consommation normale des crédits déjà acquis. L’acceptation est enregistrée avec la version des CGV, l’horodatage, le compte et la commande associée.

Le déclenchement du paiement constitue une commande avec obligation de paiement du prix total affiché.

État actuel : les paiements sont opérés en MODE TEST Stripe uniquement. Les factures générées portent la mention d’usage de test. Aucun encaissement en mode live n’est activé à la date des présentes CGV.

La commande est considérée comme formée après confirmation du paiement réussi. Un historique des paiements et l’accès aux factures sont disponibles dans l’espace compte.

5. Facturation
Les factures sont générées via Stripe à partir du profil de facturation renseigné par l’acheteur (particulier ou professionnel : identité ou société, adresse, SIRET, TVA, e-mail de facturation). L’acheteur s’engage à fournir des informations exactes.

Pour toute question de facturation : contact@avote.app.

6. Exécution de la prestation — livraison et disponibilité
Après paiement confirmé, AVOTE crédite la capacité participants correspondante (activation et/ou recharge) sur le compte ou l’événement concerné, conformément aux règles techniques du produit.

La prestation a un caractère numérique : le crédit de capacité est délivré dès confirmation du paiement. Une activation achetée est ajoutée au stock du compte et devient disponible pour démarrer un événement en mode réel. Une recharge augmente la capacité de l’événement concerné dès confirmation du paiement, si l’événement est en mode réel et n’est pas terminé.

Le service n’applique aucune date d’expiration automatique aux activations non consommées ni aux recharges déjà créditées. Aucune durée de validité commerciale distincte n’est paramétrée dans le produit à ce jour.

7. Droit de rétractation (consommateurs)
Conformément aux articles L221-18 et suivants du Code de la consommation, le consommateur dispose d’un délai de quatorze (14) jours pour exercer son droit de rétractation à compter de la conclusion du contrat, sans avoir à motiver sa décision.

Pour exercer ce droit, le consommateur adresse sa demande claire à contact@avote.app, ou utilise le formulaire type ci-dessous. AVOTE rembourse les sommes versées dans les délais légaux, sous réserve des exceptions prévues par la loi.

Conformément à l’article L221-28 du Code de la consommation, le droit de rétractation ne peut être exercé pour certains contrats de fourniture de contenu numérique non fourni sur un support matériel lorsque l’exécution a commencé après accord préalable exprès du consommateur et renoncement exprès à son droit de rétractation. À la date des présentes CGV, le parcours de paiement ne recueille pas encore ce double consentement formalisé : en l’état, le droit de rétractation du consommateur n’est donc pas écarté sur ce fondement. Aucune case de renonciation n’est ajoutée au parcours Checkout.

Les crédits sont mis à disposition dès confirmation du paiement. Une activation peut ensuite être consommée en démarrant un événement en mode réel ; une recharge augmente immédiatement la capacité de l’événement. Les présentes CGV n’excluent pas automatiquement un remboursement au seul motif que des crédits auraient été consommés en tout ou partie. Toute demande, y compris après consommation, est examinée manuellement via contact@avote.app.

7.1. Formulaire type de rétractation
(Veuillez compléter et renvoyer le présent formulaire uniquement si vous souhaitez vous rétracter du contrat.)

À l’attention de DUVAL REMI ANDRE EI (nom commercial AVOTE), 6 rue de la Noue, 35530 Servon-sur-Vilaine, France, e-mail : contact@avote.app :

Je/nous (*) vous notifie/notifions (*) par la présente ma/notre (*) rétractation du contrat portant sur la prestation de services ci-dessous :
- Commandé le (*) / reçu le (*) : ____________________________
- Nom du (des) consommateur(s) : ____________________________
- Adresse du (des) consommateur(s) : ____________________________
- Signature du (des) consommateur(s) (uniquement en cas de notification de ce formulaire sur papier) : ____________________________
- Date : ____________________________
(*) Rayez la mention inutile.

8. Réclamations et remboursements
Toute réclamation peut être adressée à contact@avote.app.

En dehors des cas de rétractation ou des garanties légales, toute demande de remboursement peut être adressée à contact@avote.app. Elle sera examinée au cas par cas. Aucune procédure automatique de remboursement n’est implémentée dans le produit à ce jour.

9. Garanties légales relatives aux services numériques
Le consommateur bénéficie de plein droit de la garantie légale de conformité applicable aux contenus et services numériques, prévue aux articles L224-25-12 et suivants du Code de la consommation.
- AVOTE est responsable de la conformité du service numérique au contrat, y compris des mises à jour nécessaires au maintien de la conformité lorsque celles-ci sont prévues ;
- en cas de défaut de conformité, le consommateur peut exiger la mise en conformité du service, ou, à défaut, une réduction du prix ou la résolution du contrat, dans les conditions prévues par le Code de la consommation ;
- pour une prestation de fourniture unique (tel le crédit de capacité délivré après paiement), le professionnel répond des défauts de conformité qui apparaissent dans un délai de deux (2) ans à compter de la fourniture ;
- la garantie légale de conformité s’applique indépendamment de toute garantie commerciale éventuelle.

Le consommateur bénéficie également des dispositions du Code civil relatives à la responsabilité du fait des produits défectueux et, le cas échéant, des vices cachés, dans les conditions légales. Aucune garantie commerciale supplémentaire n’est promise au-delà de la délivrance du crédit de capacité tel que décrit dans le produit.

10. Médiation de la consommation
Conformément aux articles L611-1 et suivants du Code de la consommation, tout consommateur a le droit de recourir gratuitement à un médiateur de la consommation en vue de la résolution amiable d’un litige l’opposant à un professionnel.

À la date des présentes CGV, aucun médiateur de la consommation n’a encore été désigné par AVOTE. Cette désignation est requise avant toute commercialisation live auprès des consommateurs. En attendant, vous pouvez adresser toute réclamation à contact@avote.app, puis saisir les juridictions compétentes si nécessaire.

11. Responsabilité
AVOTE met en œuvre les moyens raisonnables pour délivrer la capacité achetée. Sous réserve des dispositions légales impératives, notamment des droits irréductibles du consommateur, AVOTE ne répond pas des dommages indirects ni des conséquences liées à l’organisation de l’événement par le client. Aucune limitation de responsabilité ne s’applique en cas de dol ou de faute lourde, ni lorsqu’une règle d’ordre public l’interdit. Aucun plafond contractuel de responsabilité n’est fixé par les présentes CGV.

12. Droit applicable
Les présentes CGV sont soumises au droit français. Pour les consommateurs, les règles impératives du pays de résidence peuvent s’appliquer.

13. Documents connexes
Page Tarifs, CGU, Politique de confidentialité, Mentions légales.
`;

/**
 * @param {unknown} body
 * @returns {{ ok: true, version: string } | { ok: false, status: number, error: string, code: string }}
 */
function parseCgvAcceptanceInput(body) {
  const src = body && typeof body === "object" ? body : {};
  const accepted = src.cgvAccepted === true;
  const versionRaw =
    typeof src.cgvVersion === "string" ? src.cgvVersion.trim() : "";
  if (!accepted) {
    return {
      ok: false,
      status: 400,
      code: "CGV_ACCEPTANCE_REQUIRED",
      error:
        "Vous devez accepter les Conditions générales de vente pour continuer.",
    };
  }
  if (versionRaw && versionRaw !== CURRENT_CGV_VERSION) {
    return {
      ok: false,
      status: 400,
      code: "CGV_VERSION_UNKNOWN",
      error: "La version des CGV indiquée n’est pas la version en vigueur.",
    };
  }
  return { ok: true, version: CURRENT_CGV_VERSION };
}

/**
 * @param {import("@prisma/client").PrismaClient | import("@prisma/client").Prisma.TransactionClient} db
 */
async function ensureCurrentCgvDocumentVersion(db) {
  await db.cgvDocumentVersion.upsert({
    where: { version: CURRENT_CGV_VERSION },
    create: {
      version: CURRENT_CGV_VERSION,
      publishedAt: CGV_PUBLISHED_AT,
      title: CGV_DOCUMENT_TITLE,
      content: CGV_DOCUMENT_CONTENT,
    },
    update: {},
  });
}

/**
 * @param {import("@prisma/client").PrismaClient | import("@prisma/client").Prisma.TransactionClient} db
 * @param {{
 *   userId: string,
 *   version?: string,
 *   acceptedAt?: Date,
 *   checkoutKind: string,
 *   packSize?: number | null,
 *   quantity?: number | null,
 *   eventId?: string | null,
 *   stripeSessionId?: string | null,
 * }} opts
 */
async function recordCgvAcceptance(db, opts) {
  const userId = String(opts.userId || "").trim();
  const version = String(opts.version || CURRENT_CGV_VERSION).trim();
  const checkoutKind = String(opts.checkoutKind || "").trim();
  if (!userId) {
    const err = new Error("userId requis pour enregistrer l’acceptation CGV.");
    err.code = "CGV_USER_REQUIRED";
    throw err;
  }
  if (version !== CURRENT_CGV_VERSION) {
    const err = new Error("Version CGV inconnue.");
    err.code = "CGV_VERSION_UNKNOWN";
    throw err;
  }
  if (checkoutKind !== "activation" && checkoutKind !== "topup") {
    const err = new Error("Type de commande CGV invalide.");
    err.code = "CGV_CHECKOUT_KIND_INVALID";
    throw err;
  }
  await ensureCurrentCgvDocumentVersion(db);
  const acceptedAt = opts.acceptedAt instanceof Date ? opts.acceptedAt : new Date();
  const packSize =
    Number.isFinite(Number(opts.packSize)) && Number(opts.packSize) > 0
      ? Math.trunc(Number(opts.packSize))
      : null;
  const quantity =
    Number.isFinite(Number(opts.quantity)) && Number(opts.quantity) > 0
      ? Math.trunc(Number(opts.quantity))
      : null;
  const eventId = String(opts.eventId || "").trim() || null;
  const stripeSessionId = String(opts.stripeSessionId || "").trim() || null;
  return db.cgvAcceptance.create({
    data: {
      userId,
      version,
      acceptedAt,
      checkoutKind,
      packSize,
      quantity,
      eventId,
      stripeSessionId,
    },
    select: {
      id: true,
      userId: true,
      version: true,
      acceptedAt: true,
      checkoutKind: true,
      stripeSessionId: true,
      paymentId: true,
    },
  });
}

/**
 * Relie l’acceptation CGV à la commande une fois le Payment créé (webhook).
 * @param {import("@prisma/client").PrismaClient | import("@prisma/client").Prisma.TransactionClient} db
 * @param {{ stripeSessionId: string, paymentId: string }} opts
 */
async function attachCgvAcceptanceToPayment(db, opts) {
  const stripeSessionId = String(opts.stripeSessionId || "").trim();
  const paymentId = String(opts.paymentId || "").trim();
  if (!stripeSessionId || !paymentId) return { count: 0 };
  return db.cgvAcceptance.updateMany({
    where: { stripeSessionId, paymentId: null },
    data: { paymentId },
  });
}

/**
 * @param {import("@prisma/client").PrismaClient} db
 * @param {string} version
 */
async function getCgvDocumentVersion(db, version) {
  const id = String(version || "").trim();
  if (!id) return null;
  if (id === CURRENT_CGV_VERSION) {
    await ensureCurrentCgvDocumentVersion(db);
  }
  return db.cgvDocumentVersion.findUnique({
    where: { version: id },
    select: {
      version: true,
      publishedAt: true,
      title: true,
      content: true,
    },
  });
}

module.exports = {
  CURRENT_CGV_VERSION,
  CGV_PUBLISHED_AT,
  CGV_DOCUMENT_TITLE,
  CGV_DOCUMENT_CONTENT,
  parseCgvAcceptanceInput,
  ensureCurrentCgvDocumentVersion,
  recordCgvAcceptance,
  attachCgvAcceptanceToPayment,
  getCgvDocumentVersion,
};
