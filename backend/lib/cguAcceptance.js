/**
 * JUR.2 — acceptation explicite et versionnée des CGU.
 * Distinct des règles de contribution (contributionRulesAcceptedVersion).
 * JUR.4.1 — version additive cgu-2026-12-30 (accord art. 28).
 * JUR.4.3 — version additive cgu-2026-12-31.
 * JUR.5 — version additive cgu-2026-12-31-2 (contenus, échanges, modération).
 * Les archives cgu-2026-12-29, cgu-2026-12-30 et cgu-2026-12-31 sont conservées telles quelles.
 */

const CGU_VERSION_2026_12_29 = "cgu-2026-12-29";
const CGU_PUBLISHED_AT_2026_12_29 = new Date("2026-12-29T00:00:00.000Z");
const CGU_VERSION_2026_12_30 = "cgu-2026-12-30";
const CGU_PUBLISHED_AT_2026_12_30 = new Date("2026-12-30T00:00:00.000Z");
const CGU_VERSION_2026_12_31 = "cgu-2026-12-31";
const CGU_PUBLISHED_AT_2026_12_31 = new Date("2026-12-31T00:00:00.000Z");
const CURRENT_CGU_VERSION = "cgu-2026-12-31-2";
const CGU_PUBLISHED_AT = new Date("2026-12-31T00:00:00.000Z");
const CGU_DOCUMENT_TITLE = "Conditions générales d’utilisation d’AVOTE";

/** Archive historique JUR.2 / JUR.3 — ne pas réécrire. */
const CGU_DOCUMENT_CONTENT_2026_12_29 = `Conditions générales d’utilisation
Dernière mise à jour : 29 décembre 2026
Version : ${CGU_VERSION_2026_12_29}

Les présentes CGU régissent l’accès et l’utilisation du service AVOTE (site, application web et fonctionnalités associées).

1. Objet et éditeur
AVOTE est un service en ligne d’animation d’événements participatifs (votes, quiz, sondages, formulaires, diffusion, mini-sites), édité par DUVAL REMI ANDRE EI (nom commercial AVOTE), SIRET 42081749600037, 6 rue de la Noue, 35530 Servon-sur-Vilaine, France.

L’utilisation du service implique l’acceptation des présentes CGU. Les achats d’activations et de recharges sont régis par les Conditions générales de vente. Le traitement des données personnelles est décrit dans la Politique de confidentialité.

2. Définitions
- Utilisateur : toute personne accédant au service (visiteur, participant, organisateur).
- Compte : espace authentifié permettant de créer et gérer des événements et des profils.
- Organisateur : utilisateur qui crée ou administre un événement et/ou un profil organisateur.
- Participant : personne qui vote ou interagit via les interfaces de participation (salle de vote, mini-site, etc.).

3. Accès au service
Le service est accessible via le site www.avote.app et les URL associées. Certaines fonctionnalités nécessitent un compte (création d’événements, facturation, gestion des contacts, etc.). La participation à un vote live peut s’effectuer sans compte, via un identifiant technique de navigateur.

AVOTE s’efforce d’assurer une disponibilité raisonnable du service, sans garantie d’accessibilité ininterrompue. Des maintenances, incidents ou dépendances chez des prestataires tiers peuvent survenir.

4. Compte et profils
L’inscription s’effectue par e-mail et mot de passe. La création d’un compte nécessite l’acceptation explicite des présentes CGU. L’utilisateur s’engage à fournir des informations exactes et à préserver la confidentialité de ses identifiants.

Un compte peut comporter un profil privé (coordonnées non publiques) et un ou plusieurs profils organisateur (personne ou organisation), pouvant être rendus publics. L’organisateur est seul responsable des informations qu’il publie (biographie, contacts publics, contenus d’événement).

L’utilisateur peut gérer ses sessions et la sécurité de son compte via les écrans prévus à cet effet. Une demande de suppression de compte peut être formulée depuis l’espace authentifié Mes données personnelles (/admin/account/donnees), après confirmation d’identité. Cette demande est traitée manuellement par l’équipe AVOTE : aucune suppression automatique n’est déclenchée depuis l’interface. L’utilisateur peut aussi écrire à contact@avote.app.

5. Événements publics et privés
Un événement peut être configuré en visibilité privée (par défaut) ou publique. La visibilité publique conditionne notamment l’éligibilité à l’annuaire Discover et au référencement, sous réserve des critères du service. Elle ne constitue pas, à elle seule, un contrôle d’accès au vote live : l’accès à la salle de participation repose sur la connaissance de l’URL ou du slug (et, le cas échéant, sur d’autres dispositifs prévus par le produit, tels que des invitations pour certains espaces).

L’organisateur choisit le mode de consultation (live ou libre-service), les questions, la capacité participants et les contenus associés. Un événement peut démarrer avec l’offre gratuite permanente (10 participants) ou avec une activation ou une recharge payante (voir CGV).

6. Votes, quiz, sondages et pseudonymisation
Les participants peuvent répondre à différents types de questions (choix unique ou multiple, oui/non, notation, classement, texte libre, nuage de mots, quiz, concours, etc., selon les fonctionnalités activées).

Les votes sont enregistrés de façon pseudonymisée, et non anonymisée : ils sont associés à un identifiant technique de session navigateur (voterSessionId), sans e-mail, nom, adresse IP ni compte utilisateur sur l’enregistrement de vote lui-même. Cet identifiant permet notamment l’unicité du vote et le suivi de capacité ; il ne constitue pas une anonymisation irréversible. Les résultats présentés sont principalement des agrégats. Lorsqu’un participant renseigne volontairement des données personnelles via un formulaire, un concours ou un dispositif équivalent, ces données peuvent être liées à la même session.

Toute tentative de fraude, d’automatisation non autorisée ou de perturbation du service est interdite.

7. Collecte de contacts par les organisateurs
Les organisateurs peuvent configurer des formulaires (contact, inscription, concours, consultation citoyenne, formulaire personnalisé, etc.). Les informations saisies sont destinées à l’organisateur pour traiter la participation ou la demande ; elles ne sont pas affichées sur l’écran de diffusion ni dans la salle de vote. L’organisateur peut exporter ses contacts depuis son espace authentifié.

L’organisateur est responsable du respect de la réglementation applicable à ses traitements (information des personnes, bases légales, conservation, communications marketing, etc.). AVOTE fournit l’outil et des mentions ainsi que des cases de consentement dans le parcours produit.

8. Contenu et responsabilités
8.1. Responsabilité de l’organisateur
L’organisateur garantit notamment :
- la licéité des contenus qu’il publie (textes, images, articles, liens, données de profil) ;
- le respect des droits de tiers (propriété intellectuelle, image, vie privée) ;
- la conformité de ses événements et de ses collectes de données au droit applicable ;
- qu’il dispose des autorisations nécessaires pour organiser l’événement concerné.

8.2. Responsabilité d’AVOTE
AVOTE fournit une plateforme technique. AVOTE n’est pas partie aux relations entre organisateur et participants, et n’exerce pas de contrôle éditorial a priori sur les contenus de l’organisateur. Sous réserve des dispositions légales impératives, notamment des droits irréductibles du consommateur, AVOTE ne répond que des dommages directs prouvés résultant d’une faute d’AVOTE dans la fourniture du service. Aucune limitation de responsabilité ne s’applique en cas de dol ou de faute lourde, ni lorsqu’une règle d’ordre public l’interdit. Aucun plafond contractuel de responsabilité n’est fixé par les présentes CGU.

9. Comportements interdits
Il est notamment interdit :
- d’utiliser le service à des fins illicites, diffamatoires, haineuses, frauduleuses ou portant atteinte aux mineurs ;
- de tenter d’accéder sans autorisation aux comptes, données ou infrastructures ;
- d’entraver le fonctionnement du service (surcharge abusive, automatisation hostile, etc.).

AVOTE peut suspendre ou restreindre l’accès en cas de manquement, sans préjudice des recours légaux.

10. Propriété intellectuelle
AVOTE demeure propriétaire de ses éléments de plateforme. Les contenus fournis par l’organisateur restent sa propriété ; l’organisateur concède à AVOTE une licence non exclusive nécessaire à l’hébergement, à l’affichage et au fonctionnement du service.

11. Évolution du service et des CGU
AVOTE peut faire évoluer le service et les présentes CGU. La date de mise à jour est indiquée en tête de page. Les titulaires de compte sont invités à accepter explicitement la version en vigueur, à l’inscription ou, pour un compte déjà créé, avant de reprendre les fonctionnalités authentifiées. Les participants sans compte ne sont pas tenus de créer un compte pour voter. Ces règles s’appliquent sous réserve des dispositions légales impératives.

12. Droit applicable et litiges
Les présentes CGU sont régies par le droit français. Sous réserve des règles impératives applicables aux consommateurs, les tribunaux français sont compétents.

Contact : contact@avote.app — presse : press@avote.app — 09 72 12 95 42 — WhatsApp Business.
`;

const CGU_DOCUMENT_CONTENT_2026_12_30 = `Conditions générales d’utilisation
Dernière mise à jour : 30 décembre 2026
Version : ${CGU_VERSION_2026_12_30}

Les présentes CGU régissent l’accès et l’utilisation du service AVOTE (site, application web et fonctionnalités associées).

1. Objet et éditeur
AVOTE est un service en ligne d’animation d’événements participatifs (votes, quiz, sondages, formulaires, diffusion, mini-sites), édité par DUVAL REMI ANDRE EI (nom commercial AVOTE), SIRET 42081749600037, 6 rue de la Noue, 35530 Servon-sur-Vilaine, France.

L’utilisation du service implique l’acceptation des présentes CGU. Les achats d’activations et de recharges sont régis par les Conditions générales de vente. Le traitement des données personnelles est décrit dans la Politique de confidentialité.

2. Définitions
- Utilisateur : toute personne accédant au service (visiteur, participant, organisateur).
- Compte : espace authentifié permettant de créer et gérer des événements et des profils.
- Organisateur : utilisateur qui crée ou administre un événement et/ou un profil organisateur.
- Participant : personne qui vote ou interagit via les interfaces de participation (salle de vote, mini-site, etc.).

3. Accès au service
Le service est accessible via le site www.avote.app et les URL associées. Certaines fonctionnalités nécessitent un compte (création d’événements, facturation, gestion des contacts, etc.). La participation à un vote live peut s’effectuer sans compte, via un identifiant technique de navigateur.

AVOTE s’efforce d’assurer une disponibilité raisonnable du service, sans garantie d’accessibilité ininterrompue. Des maintenances, incidents ou dépendances chez des prestataires tiers peuvent survenir.

4. Compte et profils
L’inscription s’effectue par e-mail et mot de passe. La création d’un compte nécessite l’acceptation explicite des présentes CGU. L’utilisateur s’engage à fournir des informations exactes et à préserver la confidentialité de ses identifiants.

Un compte peut comporter un profil privé (coordonnées non publiques) et un ou plusieurs profils organisateur (personne ou organisation), pouvant être rendus publics. L’organisateur est seul responsable des informations qu’il publie (biographie, contacts publics, contenus d’événement).

L’utilisateur peut gérer ses sessions et la sécurité de son compte via les écrans prévus à cet effet. Une demande de suppression de compte peut être formulée depuis l’espace authentifié Mes données personnelles (/admin/account/donnees), après confirmation d’identité. Cette demande est traitée manuellement par l’équipe AVOTE : aucune suppression automatique n’est déclenchée depuis l’interface. L’utilisateur peut aussi écrire à contact@avote.app.

5. Événements publics et privés
Un événement peut être configuré en visibilité privée (par défaut) ou publique. La visibilité publique conditionne notamment l’éligibilité à l’annuaire Discover et au référencement, sous réserve des critères du service. Elle ne constitue pas, à elle seule, un contrôle d’accès au vote live : l’accès à la salle de participation repose sur la connaissance de l’URL ou du slug (et, le cas échéant, sur d’autres dispositifs prévus par le produit, tels que des invitations pour certains espaces).

L’organisateur choisit le mode de consultation (live ou libre-service), les questions, la capacité participants et les contenus associés. Un événement peut démarrer avec l’offre gratuite permanente (10 participants) ou avec une activation ou une recharge payante (voir CGV).

6. Votes, quiz, sondages et pseudonymisation
Les participants peuvent répondre à différents types de questions (choix unique ou multiple, oui/non, notation, classement, texte libre, nuage de mots, quiz, concours, etc., selon les fonctionnalités activées).

Les votes sont enregistrés de façon pseudonymisée, et non anonymisée : ils sont associés à un identifiant technique de session navigateur (voterSessionId), sans e-mail, nom, adresse IP ni compte utilisateur sur l’enregistrement de vote lui-même. Cet identifiant permet notamment l’unicité du vote et le suivi de capacité ; il ne constitue pas une anonymisation irréversible. Les résultats présentés sont principalement des agrégats. Lorsqu’un participant renseigne volontairement des données personnelles via un formulaire, un concours ou un dispositif équivalent, ces données peuvent être liées à la même session.

Toute tentative de fraude, d’automatisation non autorisée ou de perturbation du service est interdite.

7. Collecte de contacts par les organisateurs
Les organisateurs peuvent configurer des formulaires (contact, inscription, concours, consultation citoyenne, formulaire personnalisé, etc.). Les informations saisies sont destinées à l’organisateur pour traiter la participation ou la demande ; elles ne sont pas affichées sur l’écran de diffusion ni dans la salle de vote. L’organisateur peut exporter ses contacts depuis son espace authentifié.

Pour ces collectes, l’organisateur est responsable du traitement. AVOTE agit comme sous-traitant, dans les conditions de l’article 12. L’organisateur reste responsable du respect de la réglementation applicable (information des personnes, bases légales, conservation, communications marketing, etc.). AVOTE fournit l’outil et des mentions ainsi que des cases de consentement dans le parcours produit.

8. Contenu et responsabilités
8.1. Responsabilité de l’organisateur
L’organisateur garantit notamment :
- la licéité des contenus qu’il publie (textes, images, articles, liens, données de profil) ;
- le respect des droits de tiers (propriété intellectuelle, image, vie privée) ;
- la conformité de ses événements et de ses collectes de données au droit applicable ;
- qu’il dispose des autorisations nécessaires pour organiser l’événement concerné.

8.2. Responsabilité d’AVOTE
AVOTE fournit une plateforme technique. AVOTE n’est pas partie aux relations entre organisateur et participants, et n’exerce pas de contrôle éditorial a priori sur les contenus de l’organisateur. Sous réserve des dispositions légales impératives, notamment des droits irréductibles du consommateur, AVOTE ne répond que des dommages directs prouvés résultant d’une faute d’AVOTE dans la fourniture du service. Aucune limitation de responsabilité ne s’applique en cas de dol ou de faute lourde, ni lorsqu’une règle d’ordre public l’interdit. Aucun plafond contractuel de responsabilité n’est fixé par les présentes CGU.

9. Comportements interdits et usages sensibles
Il est notamment interdit :
- d’utiliser le service à des fins illicites, diffamatoires, haineuses, frauduleuses ou portant atteinte aux mineurs ;
- de tenter d’accéder sans autorisation aux comptes, données ou infrastructures ;
- d’entraver le fonctionnement du service (surcharge abusive, automatisation hostile, etc.).

AVOTE peut être utilisé par des collectivités, des associations, des organisations politiques ou des établissements scolaires. Ces usages ne sont pas exclus de façon systématique. Ils ne sont pas anodins : des votes, textes libres ou formulaires peuvent révéler des opinions, notamment politiques, ou d’autres données sensibles. L’organisateur ne collecte pas plus de données que nécessaire. Il reste responsable de la base légale applicable et, le cas échéant, des conditions de l’article 9 du RGPD. AVOTE ne met pas en place de contrôle d’âge.

Les votes sont pseudonymisés. Cette pseudonymisation ne constitue pas une anonymisation.

AVOTE peut suspendre ou restreindre l’accès en cas de manquement, sans préjudice des recours légaux.

10. Propriété intellectuelle
AVOTE demeure propriétaire de ses éléments de plateforme. Les contenus fournis par l’organisateur restent sa propriété ; l’organisateur concède à AVOTE une licence non exclusive nécessaire à l’hébergement, à l’affichage et au fonctionnement du service.

11. Évolution du service et des CGU
AVOTE peut faire évoluer le service et les présentes CGU. La date de mise à jour est indiquée en tête de page. Les titulaires de compte sont invités à accepter explicitement la version en vigueur, à l’inscription ou, pour un compte déjà créé, avant de reprendre les fonctionnalités authentifiées. Les participants sans compte ne sont pas tenus de créer un compte pour voter. Ces règles s’appliquent sous réserve des dispositions légales impératives.

12. Accord de sous-traitance (article 28 du RGPD)
Lorsque AVOTE traite des données personnelles pour le compte d’un organisateur, les présentes clauses constituent l’accord de sous-traitance au sens de l’article 28 du RGPD. Elles s’appliquent notamment aux contacts, formulaires et concours nominatifs, aux données de participation liées à l’événement de l’organisateur, aux contenus d’événement contenant des données de tiers, et aux commentaires ouverts sur le mini-site de l’organisateur.

Elles ne s’appliquent pas aux traitements dont AVOTE est responsable (comptes, authentification, sécurité de la plateforme, facturation, support AVOTE, signalements traités par AVOTE).

12.1. Objet, durée, nature et finalité
Objet. Fourniture de la plateforme AVOTE pour collecter, héberger, afficher, exporter et, le cas échéant, modérer des données liées aux événements de l’organisateur.
Durée. La sous-traitance dure tant que l’organisateur utilise le service pour ces traitements, puis le temps nécessaire à la restitution ou à la suppression des données, sous réserve des obligations légales de conservation applicables à AVOTE.
Nature. Collecte, enregistrement, organisation, conservation, consultation, export, hébergement, et suppression ou restitution selon les instructions documentées.
Finalité. Permettre à l’organisateur d’animer son événement, d’en consulter les résultats et, s’il les a configurés, de gérer les contacts et inscriptions qu’il collecte.

12.2. Types de données et catégories de personnes
Peuvent notamment être traités pour le compte de l’organisateur : données d’identification et de contact saisies dans un formulaire ou un concours (prénom, nom, téléphone, e-mail, réponses, consentements) ; données de participation pseudonymisées (votes, classements, contributions, quiz, likes), sans que cette pseudonymisation constitue une anonymisation ; contenus publiés par l’organisateur pouvant contenir des données de tiers (textes, photos, messages) ; commentaires et éléments de modération liés à l’événement, lorsque les échanges sont ouverts.
Personnes concernées : participants, personnes inscrites ou contactées via un formulaire ou un concours, et, le cas échéant, personnes apparaissant dans les contenus de l’événement.

12.3. Instructions documentées
AVOTE traite ces données uniquement sur instructions documentées de l’organisateur, y compris celles résultant de la configuration de l’événement, des présentes CGU et de la Politique de confidentialité, sauf obligation légale. Si AVOTE considère qu’une instruction constitue une violation du RGPD, il en informe l’organisateur.

12.4. Confidentialité
Les personnes autorisées par AVOTE à traiter ces données s’engagent à en respecter la confidentialité ou sont soumises à une obligation légale appropriée de confidentialité.

12.5. Sécurité
AVOTE met en œuvre des mesures techniques et organisationnelles raisonnables adaptées au service (accès authentifié de l’organisateur, absence d’affichage des contacts en salle ou en projection, hachage des mots de passe, cookie de session httpOnly). Aucune mesure ne garantit une sécurité absolue.

12.6. Sous-traitants ultérieurs
L’organisateur autorise AVOTE à recourir aux prestataires techniques listés dans la Politique de confidentialité et les mentions légales pour l’hébergement, la base de données, les médias, les paiements et l’envoi d’e-mails. AVOTE informe l’organisateur de tout changement prévu concernant l’ajout ou le remplacement de ces sous-traitants, afin de permettre à l’organisateur d’émettre des objections. AVOTE impose à ces prestataires, dans la mesure des contrats effectivement conclus, des obligations de protection des données. Les contrats, les régions d’hébergement et les mécanismes de transfert avec ces prestataires restent à confirmer ; ils ne sont pas présentés ici comme déjà vérifiés.

12.7. Assistance pour les droits des personnes
AVOTE aide l’organisateur, dans la mesure du possible et compte tenu de la nature du traitement, à répondre aux demandes d’exercice des droits des personnes. Les demandes relatives aux contacts d’un événement sont d’abord adressées à l’organisateur. Un outil de suppression unitaire d’un contact par l’organisateur n’est pas encore proposé dans l’interface à la date des présentes CGU ; AVOTE peut assister par intervention technique.

12.8. Violations de données
AVOTE notifie à l’organisateur, dans les meilleurs délais après en avoir pris connaissance, toute violation de données personnelles affectant les traitements réalisés pour son compte, et lui communique les informations utiles dont il dispose pour permettre à l’organisateur de respecter ses propres obligations.

12.9. Audits
AVOTE met à la disposition de l’organisateur les informations nécessaires pour démontrer le respect des présentes clauses, et permet des audits raisonnables, y compris des inspections, conduits par l’organisateur ou un auditeur mandaté, dans le respect de la confidentialité, de la sécurité de la plateforme et d’un préavis raisonnable. Un audit ne doit pas compromettre les données d’autres organisateurs.

12.10. Restitution ou suppression en fin de contrat
Au terme de la sous-traitance, selon le choix de l’organisateur et les fonctionnalités disponibles, AVOTE restitue ou supprime les données traitées pour son compte, sauf obligation légale de conservation. L’organisateur peut déjà exporter ses contacts depuis son espace authentifié. La suppression d’un événement, lorsqu’elle est possible, entraîne la suppression en cascade des données associées en base. Aucune suppression automatique des événements n’est mise en place à la date des présentes CGU.

12.11. Transferts
Certains prestataires d’AVOTE ont un siège publié hors de l’Espace économique européen. Les garanties de transfert, les régions d’hébergement et les contrats correspondants ne sont pas confirmés dans le produit à la date des présentes CGU. AVOTE ne décrit donc pas ici de mécanisme de transfert comme déjà établi. Les informations disponibles figurent dans la Politique de confidentialité. Les confirmations contractuelles feront l’objet d’une vérification distincte.

13. Droit applicable et litiges
Les présentes CGU sont régies par le droit français. Sous réserve des règles impératives applicables aux consommateurs, les tribunaux français sont compétents.

Contact : contact@avote.app — communication : communication@avote.app — 09 72 12 95 42 — WhatsApp Business.
`;

const CGU_DOCUMENT_CONTENT_2026_12_31 = `Conditions générales d’utilisation
Dernière mise à jour : 31 décembre 2026
Version : ${CGU_VERSION_2026_12_31}

Les présentes CGU régissent l’accès et l’utilisation du service AVOTE (site, application web et fonctionnalités associées).

1. Objet et éditeur
AVOTE est un service en ligne d’animation d’événements participatifs (votes, quiz, sondages, formulaires, diffusion, mini-sites), édité par DUVAL REMI ANDRE EI (nom commercial AVOTE), SIRET 42081749600037, 6 rue de la Noue, 35530 Servon-sur-Vilaine, France.

L’utilisation du service implique l’acceptation des présentes CGU. Les achats d’activations et de recharges sont régis par les Conditions générales de vente. Le traitement des données personnelles est décrit dans la Politique de confidentialité.

2. Définitions
- Utilisateur : toute personne accédant au service (visiteur, participant, organisateur).
- Compte : espace authentifié permettant de créer et gérer des événements et des profils.
- Organisateur : utilisateur qui crée ou administre un événement et/ou un profil organisateur.
- Participant : personne qui vote ou interagit via les interfaces de participation (salle de vote, mini-site, etc.).

3. Accès au service
Le service est accessible via le site www.avote.app et les URL associées. Certaines fonctionnalités nécessitent un compte (création d’événements, facturation, gestion des contacts, etc.). La participation à un vote live peut s’effectuer sans compte, via un identifiant technique de navigateur.

AVOTE s’efforce d’assurer une disponibilité raisonnable du service, sans garantie d’accessibilité ininterrompue. Des maintenances, incidents ou dépendances chez des prestataires tiers peuvent survenir.

4. Compte et profils
L’inscription s’effectue par e-mail et mot de passe. La création d’un compte nécessite l’acceptation explicite des présentes CGU. L’utilisateur s’engage à fournir des informations exactes et à préserver la confidentialité de ses identifiants.

Un compte peut comporter un profil privé (coordonnées non publiques) et un ou plusieurs profils organisateur (personne ou organisation), pouvant être rendus publics. L’organisateur est seul responsable des informations qu’il publie (biographie, contacts publics, contenus d’événement).

L’utilisateur peut gérer ses sessions et la sécurité de son compte via les écrans prévus à cet effet. Une demande de suppression de compte peut être formulée depuis l’espace authentifié Mes données personnelles (/admin/account/donnees), après confirmation d’identité. Cette demande est suivie dans la file administrative des demandes et traitée manuellement par un administrateur : aucune suppression automatique n’est déclenchée depuis l’interface. AVOTE répond dans un délai d’un mois à compter de la réception. Ce délai peut être prolongé lorsque la demande le justifie ; la prolongation est motivée. Lorsqu’une suppression est exécutée, les événements et mini-sites sont dépubliés, les contacts, contributions identifiantes et médias personnels sont supprimés, des agrégats anonymes de résultats peuvent être conservés, et les factures sont conservées 10 ans. L’utilisateur peut aussi écrire à contact@avote.app.

5. Événements publics et privés
Un événement peut être configuré en visibilité privée (par défaut) ou publique. La visibilité publique conditionne notamment l’éligibilité à l’annuaire Discover et au référencement, sous réserve des critères du service. Elle ne constitue pas, à elle seule, un contrôle d’accès au vote live : l’accès à la salle de participation repose sur la connaissance de l’URL ou du slug (et, le cas échéant, sur d’autres dispositifs prévus par le produit, tels que des invitations pour certains espaces).

L’organisateur choisit le mode de consultation (live ou libre-service), les questions, la capacité participants et les contenus associés. Un événement peut démarrer avec l’offre gratuite permanente (10 participants) ou avec une activation ou une recharge payante (voir CGV).

6. Votes, quiz, sondages et pseudonymisation
Les participants peuvent répondre à différents types de questions (choix unique ou multiple, oui/non, notation, classement, texte libre, nuage de mots, quiz, concours, etc., selon les fonctionnalités activées).

Les votes sont enregistrés de façon pseudonymisée, et non anonymisée : ils sont associés à un identifiant technique de session navigateur (voterSessionId), sans e-mail, nom, adresse IP ni compte utilisateur sur l’enregistrement de vote lui-même. Cet identifiant permet notamment l’unicité du vote et le suivi de capacité ; il ne constitue pas une anonymisation irréversible. Les résultats présentés sont principalement des agrégats. Lorsqu’un participant renseigne volontairement des données personnelles via un formulaire, un concours ou un dispositif équivalent, ces données peuvent être liées à la même session.

Toute tentative de fraude, d’automatisation non autorisée ou de perturbation du service est interdite.

7. Collecte de contacts par les organisateurs
Les organisateurs peuvent configurer des formulaires (contact, inscription, concours, consultation citoyenne, formulaire personnalisé, etc.). Les informations saisies sont destinées à l’organisateur pour traiter la participation ou la demande ; elles ne sont pas affichées sur l’écran de diffusion ni dans la salle de vote. L’organisateur peut exporter ses contacts depuis son espace authentifié et supprimer unitairement un contact, après confirmation.

Pour ces collectes, l’organisateur est responsable du traitement. AVOTE agit comme sous-traitant, dans les conditions de l’article 12. L’organisateur reste responsable du respect de la réglementation applicable (information des personnes, bases légales, conservation, communications marketing, etc.). AVOTE fournit l’outil et des mentions ainsi que des cases de consentement dans le parcours produit. Lorsque le consentement marketing est proposé, il n’est jamais précoché : le participant peut l’accepter ou le refuser. Si la case n’est pas proposée, aucun choix marketing n’est recueilli.

8. Contenu et responsabilités
8.1. Responsabilité de l’organisateur
L’organisateur garantit notamment :
- la licéité des contenus qu’il publie (textes, images, articles, liens, données de profil) ;
- le respect des droits de tiers (propriété intellectuelle, image, vie privée) ;
- la conformité de ses événements et de ses collectes de données au droit applicable ;
- qu’il dispose des autorisations nécessaires pour organiser l’événement concerné.

8.2. Responsabilité d’AVOTE
AVOTE fournit une plateforme technique. AVOTE n’est pas partie aux relations entre organisateur et participants, et n’exerce pas de contrôle éditorial a priori sur les contenus de l’organisateur. Sous réserve des dispositions légales impératives, notamment des droits irréductibles du consommateur, AVOTE ne répond que des dommages directs prouvés résultant d’une faute d’AVOTE dans la fourniture du service. Aucune limitation de responsabilité ne s’applique en cas de dol ou de faute lourde, ni lorsqu’une règle d’ordre public l’interdit. Aucun plafond contractuel de responsabilité n’est fixé par les présentes CGU.

9. Comportements interdits et usages sensibles
Il est notamment interdit :
- d’utiliser le service à des fins illicites, diffamatoires, haineuses, frauduleuses ou portant atteinte aux mineurs ;
- de tenter d’accéder sans autorisation aux comptes, données ou infrastructures ;
- d’entraver le fonctionnement du service (surcharge abusive, automatisation hostile, etc.).

AVOTE peut être utilisé par des collectivités, des associations, des organisations politiques ou des établissements scolaires. Ces usages ne sont pas exclus de façon systématique. Ils ne sont pas anodins : des votes, textes libres ou formulaires peuvent révéler des opinions, notamment politiques, ou d’autres données sensibles. L’organisateur ne collecte pas plus de données que nécessaire. Il reste responsable de la base légale applicable et, le cas échéant, des conditions de l’article 9 du RGPD. AVOTE ne met pas en place de contrôle d’âge.

Les votes sont pseudonymisés. Cette pseudonymisation ne constitue pas une anonymisation.

AVOTE peut suspendre ou restreindre l’accès en cas de manquement, sans préjudice des recours légaux.

10. Propriété intellectuelle
AVOTE demeure propriétaire de ses éléments de plateforme. Les contenus fournis par l’organisateur restent sa propriété ; l’organisateur concède à AVOTE une licence non exclusive nécessaire à l’hébergement, à l’affichage et au fonctionnement du service.

11. Évolution du service et des CGU
AVOTE peut faire évoluer le service et les présentes CGU. La date de mise à jour est indiquée en tête de page. Les titulaires de compte sont invités à accepter explicitement la version en vigueur, à l’inscription ou, pour un compte déjà créé, avant de reprendre les fonctionnalités authentifiées. Les participants sans compte ne sont pas tenus de créer un compte pour voter. Ces règles s’appliquent sous réserve des dispositions légales impératives.

12. Accord de sous-traitance (article 28 du RGPD)
Lorsque AVOTE traite des données personnelles pour le compte d’un organisateur, les présentes clauses constituent l’accord de sous-traitance au sens de l’article 28 du RGPD. Elles s’appliquent notamment aux contacts, formulaires et concours nominatifs, aux données de participation liées à l’événement de l’organisateur, aux contenus d’événement contenant des données de tiers, et aux commentaires ouverts sur le mini-site de l’organisateur.

Elles ne s’appliquent pas aux traitements dont AVOTE est responsable (comptes, authentification, sécurité de la plateforme, facturation, support AVOTE, signalements traités par AVOTE).

12.1. Objet, durée, nature et finalité
Objet. Fourniture de la plateforme AVOTE pour collecter, héberger, afficher, exporter et, le cas échéant, modérer des données liées aux événements de l’organisateur.
Durée. La sous-traitance dure tant que l’organisateur utilise le service pour ces traitements, puis le temps nécessaire à la restitution ou à la suppression des données, sous réserve des obligations légales de conservation applicables à AVOTE.
Nature. Collecte, enregistrement, organisation, conservation, consultation, export, hébergement, et suppression ou restitution selon les instructions documentées.
Finalité. Permettre à l’organisateur d’animer son événement, d’en consulter les résultats et, s’il les a configurés, de gérer les contacts et inscriptions qu’il collecte.

12.2. Types de données et catégories de personnes
Peuvent notamment être traités pour le compte de l’organisateur : données d’identification et de contact saisies dans un formulaire ou un concours (prénom, nom, téléphone, e-mail, réponses, consentements) ; données de participation pseudonymisées (votes, classements, contributions, quiz, likes), sans que cette pseudonymisation constitue une anonymisation ; contenus publiés par l’organisateur pouvant contenir des données de tiers (textes, photos, messages) ; commentaires et éléments de modération liés à l’événement, lorsque les échanges sont ouverts.
Personnes concernées : participants, personnes inscrites ou contactées via un formulaire ou un concours, et, le cas échéant, personnes apparaissant dans les contenus de l’événement.

12.3. Instructions documentées
AVOTE traite ces données uniquement sur instructions documentées de l’organisateur, y compris celles résultant de la configuration de l’événement, des présentes CGU et de la Politique de confidentialité, sauf obligation légale. Si AVOTE considère qu’une instruction constitue une violation du RGPD, il en informe l’organisateur.

12.4. Confidentialité
Les personnes autorisées par AVOTE à traiter ces données s’engagent à en respecter la confidentialité ou sont soumises à une obligation légale appropriée de confidentialité.

12.5. Sécurité
AVOTE met en œuvre des mesures techniques et organisationnelles raisonnables adaptées au service (accès authentifié de l’organisateur, absence d’affichage des contacts en salle ou en projection, hachage des mots de passe, cookie de session httpOnly). Aucune mesure ne garantit une sécurité absolue.

12.6. Sous-traitants ultérieurs
L’organisateur autorise AVOTE à recourir aux prestataires techniques listés dans la Politique de confidentialité et les mentions légales pour l’hébergement, la base de données, les médias, les paiements et l’envoi d’e-mails. AVOTE informe l’organisateur de tout changement prévu concernant l’ajout ou le remplacement de ces sous-traitants, afin de permettre à l’organisateur d’émettre des objections. Lorsque AVOTE recrute un sous-traitant ultérieur, il lui impose, dans la mesure des contrats effectivement conclus, les mêmes obligations de protection des données que celles prévues au présent article. AVOTE demeure responsable envers l’organisateur de l’exécution de ces obligations par le sous-traitant ultérieur. Les contrats, les régions d’hébergement et les mécanismes de transfert avec ces prestataires restent à confirmer ; ils ne sont pas présentés ici comme déjà vérifiés.

12.7. Assistance pour les droits des personnes
AVOTE aide l’organisateur, dans la mesure du possible et compte tenu de la nature du traitement, à répondre aux demandes d’exercice des droits des personnes. Les demandes relatives aux contacts d’un événement sont d’abord adressées à l’organisateur. L’organisateur peut supprimer unitairement un contact depuis son espace authentifié. AVOTE peut également assister par intervention technique.

12.8. Violations de données et assistance articles 32 à 36
AVOTE notifie à l’organisateur, dans les meilleurs délais après en avoir pris connaissance, toute violation de données personnelles affectant les traitements réalisés pour son compte, et lui communique les informations utiles dont il dispose pour permettre à l’organisateur de respecter ses propres obligations.
Compte tenu de la nature du traitement et des informations dont AVOTE dispose, AVOTE aide l’organisateur à respecter les obligations prévues aux articles 32 à 36 du RGPD : sécurité du traitement, notification d’une violation, communication à la personne concernée, analyse d’impact relative à la protection des données, et consultation préalable de l’autorité de contrôle le cas échéant.

12.9. Audits
AVOTE met à la disposition de l’organisateur les informations nécessaires pour démontrer le respect des présentes clauses, et permet des audits raisonnables, y compris des inspections, conduits par l’organisateur ou un auditeur mandaté, dans le respect de la confidentialité, de la sécurité de la plateforme et d’un préavis raisonnable. Un audit ne doit pas compromettre les données d’autres organisateurs.

12.10. Restitution ou suppression en fin de contrat
Au terme de la sous-traitance, selon le choix de l’organisateur, AVOTE restitue ou supprime les données traitées pour son compte, sauf obligation légale de conservation. L’organisateur peut exporter ses contacts depuis son espace authentifié et en supprimer un unitairement. En cas de suppression du compte de l’organisateur, les événements et mini-sites sont dépubliés, les contacts et médias personnels liés sont supprimés, et des agrégats anonymes de résultats peuvent être conservés. La suppression d’un événement, lorsqu’elle est possible, entraîne la suppression en cascade des données associées en base. Aucune suppression automatique des événements n’est mise en place à la date des présentes CGU. Les factures restent conservées 10 ans lorsqu’une obligation légale l’impose à AVOTE.

12.11. Transferts
Certains prestataires d’AVOTE ont un siège publié hors de l’Espace économique européen. Les garanties de transfert, les régions d’hébergement et les contrats correspondants ne sont pas confirmés dans le produit à la date des présentes CGU. AVOTE ne décrit donc pas ici de mécanisme de transfert comme déjà établi. Les informations disponibles figurent dans la Politique de confidentialité. Les confirmations contractuelles feront l’objet d’une vérification distincte.

13. Droit applicable et litiges
Les présentes CGU sont régies par le droit français. Sous réserve des règles impératives applicables aux consommateurs, les tribunaux français sont compétents.

Contact : contact@avote.app — communication : communication@avote.app — 09 72 12 95 42 — WhatsApp Business.
`;

const CGU_DOCUMENT_CONTENT = `Conditions générales d’utilisation
Dernière mise à jour : 31 décembre 2026
Version : ${CURRENT_CGU_VERSION}

Les présentes CGU régissent l’accès et l’utilisation du service AVOTE (site, application web et fonctionnalités associées).

1. Objet et éditeur
AVOTE est un service en ligne d’animation d’événements participatifs (votes, quiz, sondages, formulaires, diffusion, mini-sites), édité par DUVAL REMI ANDRE EI (nom commercial AVOTE), SIRET 42081749600037, 6 rue de la Noue, 35530 Servon-sur-Vilaine, France.

L’utilisation du service implique l’acceptation des présentes CGU. Les achats d’activations et de recharges sont régis par les Conditions générales de vente. Le traitement des données personnelles est décrit dans la Politique de confidentialité.

2. Définitions
- Utilisateur : toute personne accédant au service (visiteur, participant, organisateur).
- Compte : espace authentifié permettant de créer et gérer des événements et des profils.
- Organisateur : utilisateur qui crée ou administre un événement et/ou un profil organisateur.
- Participant : personne qui vote ou interagit via les interfaces de participation (salle de vote, mini-site, etc.).

3. Accès au service
Le service est accessible via le site www.avote.app et les URL associées. Certaines fonctionnalités nécessitent un compte (création d’événements, facturation, gestion des contacts, etc.). La participation à un vote live peut s’effectuer sans compte, via un identifiant technique de navigateur.

AVOTE s’efforce d’assurer une disponibilité raisonnable du service, sans garantie d’accessibilité ininterrompue. Des maintenances, incidents ou dépendances chez des prestataires tiers peuvent survenir.

4. Compte et profils
L’inscription s’effectue par e-mail et mot de passe. La création d’un compte nécessite l’acceptation explicite des présentes CGU. L’utilisateur s’engage à fournir des informations exactes et à préserver la confidentialité de ses identifiants.

Un compte peut comporter un profil privé (coordonnées non publiques) et un ou plusieurs profils organisateur (personne ou organisation), pouvant être rendus publics. L’organisateur est seul responsable des informations qu’il publie (biographie, contacts publics, contenus d’événement).

L’utilisateur peut gérer ses sessions et la sécurité de son compte via les écrans prévus à cet effet. Une demande de suppression de compte peut être formulée depuis l’espace authentifié Mes données personnelles (/admin/account/donnees), après confirmation d’identité. Cette demande est suivie dans la file administrative des demandes et traitée manuellement par un administrateur : aucune suppression automatique n’est déclenchée depuis l’interface. AVOTE répond dans un délai d’un mois à compter de la réception. Ce délai peut être prolongé lorsque la demande le justifie ; la prolongation est motivée. Lorsqu’une suppression est exécutée, les événements et mini-sites sont dépubliés, les contacts, contributions identifiantes et médias personnels sont supprimés, des agrégats anonymes de résultats peuvent être conservés, et les factures sont conservées 10 ans. L’utilisateur peut aussi écrire à contact@avote.app.

5. Événements publics et privés
Un événement peut être configuré en visibilité privée (par défaut) ou publique. La visibilité publique conditionne notamment l’éligibilité à l’annuaire Discover et au référencement, sous réserve des critères du service. Elle ne constitue pas, à elle seule, un contrôle d’accès au vote live : l’accès à la salle de participation repose sur la connaissance de l’URL ou du slug (et, le cas échéant, sur d’autres dispositifs prévus par le produit, tels que des invitations pour certains espaces).

L’organisateur choisit le mode de consultation (live ou libre-service), les questions, la capacité participants et les contenus associés. Un événement peut démarrer avec l’offre gratuite permanente (10 participants) ou avec une activation ou une recharge payante (voir CGV).

6. Votes, quiz, sondages et pseudonymisation
Les participants peuvent répondre à différents types de questions (choix unique ou multiple, oui/non, notation, classement, texte libre, nuage de mots, quiz, concours, etc., selon les fonctionnalités activées).

Les votes sont enregistrés de façon pseudonymisée, et non anonymisée : ils sont associés à un identifiant technique de session navigateur (voterSessionId), sans e-mail, nom, adresse IP ni compte utilisateur sur l’enregistrement de vote lui-même. Cet identifiant permet notamment l’unicité du vote et le suivi de capacité ; il ne constitue pas une anonymisation irréversible. Les résultats présentés sont principalement des agrégats. Lorsqu’un participant renseigne volontairement des données personnelles via un formulaire, un concours ou un dispositif équivalent, ces données peuvent être liées à la même session.

Toute tentative de fraude, d’automatisation non autorisée ou de perturbation du service est interdite.

7. Collecte de contacts par les organisateurs
Les organisateurs peuvent configurer des formulaires (contact, inscription, concours, consultation citoyenne, formulaire personnalisé, etc.). Les informations saisies sont destinées à l’organisateur pour traiter la participation ou la demande ; elles ne sont pas affichées sur l’écran de diffusion ni dans la salle de vote. L’organisateur peut exporter ses contacts depuis son espace authentifié et supprimer unitairement un contact, après confirmation.

Pour ces collectes, l’organisateur est responsable du traitement. AVOTE agit comme sous-traitant, dans les conditions de l’article 13. L’organisateur reste responsable du respect de la réglementation applicable (information des personnes, bases légales, conservation, communications marketing, etc.). AVOTE fournit l’outil et des mentions ainsi que des cases de consentement dans le parcours produit. Lorsque le consentement marketing est proposé, il n’est jamais précoché : le participant peut l’accepter ou le refuser. Si la case n’est pas proposée, aucun choix marketing n’est recueilli.

8. Contenu et responsabilités
8.1. Responsabilité de l’organisateur
L’organisateur garantit notamment :
- la licéité des contenus qu’il publie (textes, images, articles, liens, données de profil) ;
- le respect des droits de tiers (propriété intellectuelle, image, vie privée) ;
- la conformité de ses événements et de ses collectes de données au droit applicable ;
- qu’il dispose des autorisations nécessaires pour organiser l’événement concerné.

8.2. Responsabilité d’AVOTE
AVOTE fournit une plateforme technique. AVOTE n’est pas partie aux relations entre organisateur et participants, et n’exerce pas de contrôle éditorial a priori sur les contenus de l’organisateur. Sous réserve des dispositions légales impératives, notamment des droits irréductibles du consommateur, AVOTE ne répond que des dommages directs prouvés résultant d’une faute d’AVOTE dans la fourniture du service. Aucune limitation de responsabilité ne s’applique en cas de dol ou de faute lourde, ni lorsqu’une règle d’ordre public l’interdit. Aucun plafond contractuel de responsabilité n’est fixé par les présentes CGU.

9. Comportements interdits et usages sensibles
Il est notamment interdit :
- d’utiliser le service à des fins illicites, diffamatoires, haineuses, frauduleuses ou portant atteinte aux mineurs ;
- de tenter d’accéder sans autorisation aux comptes, données ou infrastructures ;
- d’entraver le fonctionnement du service (surcharge abusive, automatisation hostile, etc.).

AVOTE peut être utilisé par des collectivités, des associations, des organisations politiques ou des établissements scolaires. Ces usages ne sont pas exclus de façon systématique. Ils ne sont pas anodins : des votes, textes libres ou formulaires peuvent révéler des opinions, notamment politiques, ou d’autres données sensibles. L’organisateur ne collecte pas plus de données que nécessaire. Il reste responsable de la base légale applicable et, le cas échéant, des conditions de l’article 9 du RGPD. AVOTE ne met pas en place de contrôle d’âge.

Les votes sont pseudonymisés. Cette pseudonymisation ne constitue pas une anonymisation.

AVOTE peut suspendre ou restreindre l’accès en cas de manquement, sans préjudice des recours légaux.

10. Contenus, échanges et modération
Les contenus publiés sur AVOTE comprennent ceux de l’organisateur (textes, images, articles, messages, photos, données de profil) et ceux des participants (commentaires, réponses, textes libres, termes de nuage de mots), lorsque ces espaces sont ouverts. Ces contenus sont soumis aux interdictions de l’article 9.

L’organisateur reste responsable des contenus qu’il publie. Il peut modérer les échanges de son événement. AVOTE héberge les contenus fournis par les destinataires du service, sans surveillance générale ni contrôle éditorial a priori.

En cas de contenu illicite ou de manquement aux présentes CGU, AVOTE peut retirer, masquer, restreindre ou dépublier un contenu, suspendre des contributions ou un accès. Toute mesure fait l’objet d’un examen humain. Aucune décision n’est prise uniquement de façon automatique.

Pour publier un commentaire ou une contribution, l’auteur accepte ces règles : respecter les présentes CGU, notamment les articles 9 et 10 ; ne pas publier de contenu illicite, haineux, diffamatoire, frauduleux ou portant atteinte aux mineurs.

Un signalement ordinaire (désaccord ou commentaire inapproprié) se distingue d’un signalement de contenu potentiellement illicite. Pour signaler un contenu potentiellement illicite, utilisez le formulaire https://www.avote.app/signaler-contenu-illicite ou écrivez à contact@avote.app. Aucun compte n’est obligatoire.

Lorsqu’AVOTE prend une mesure concernant un contenu ou un accès, la personne concernée en est informée lorsque ses coordonnées sont connues, avec le motif. Elle peut écrire à contact@avote.app et exercer les recours légaux. Les titulaires de compte peuvent aussi utiliser le parcours de recours prévu dans leur espace (/admin/account/recours).

Le point de contact pour les destinataires du service et pour les autorités est contact@avote.app. La communication se fait en français.

11. Propriété intellectuelle
AVOTE demeure propriétaire de ses éléments de plateforme. Les contenus fournis par l’organisateur restent sa propriété ; l’organisateur concède à AVOTE une licence non exclusive nécessaire à l’hébergement, à l’affichage et au fonctionnement du service.

12. Évolution du service et des CGU
AVOTE peut faire évoluer le service et les présentes CGU. La date de mise à jour est indiquée en tête de page. Les titulaires de compte sont invités à accepter explicitement la version en vigueur, à l’inscription ou, pour un compte déjà créé, avant de reprendre les fonctionnalités authentifiées. Les participants sans compte ne sont pas tenus de créer un compte pour voter. Ces règles s’appliquent sous réserve des dispositions légales impératives.

13. Accord de sous-traitance (article 28 du RGPD)
Lorsque AVOTE traite des données personnelles pour le compte d’un organisateur, les présentes clauses constituent l’accord de sous-traitance au sens de l’article 28 du RGPD. Elles s’appliquent notamment aux contacts, formulaires et concours nominatifs, aux données de participation liées à l’événement de l’organisateur, aux contenus d’événement contenant des données de tiers, et aux commentaires ouverts sur le mini-site de l’organisateur.

Elles ne s’appliquent pas aux traitements dont AVOTE est responsable (comptes, authentification, sécurité de la plateforme, facturation, support AVOTE, signalements traités par AVOTE).

13.1. Objet, durée, nature et finalité
Objet. Fourniture de la plateforme AVOTE pour collecter, héberger, afficher, exporter et, le cas échéant, modérer des données liées aux événements de l’organisateur.
Durée. La sous-traitance dure tant que l’organisateur utilise le service pour ces traitements, puis le temps nécessaire à la restitution ou à la suppression des données, sous réserve des obligations légales de conservation applicables à AVOTE.
Nature. Collecte, enregistrement, organisation, conservation, consultation, export, hébergement, et suppression ou restitution selon les instructions documentées.
Finalité. Permettre à l’organisateur d’animer son événement, d’en consulter les résultats et, s’il les a configurés, de gérer les contacts et inscriptions qu’il collecte.

13.2. Types de données et catégories de personnes
Peuvent notamment être traités pour le compte de l’organisateur : données d’identification et de contact saisies dans un formulaire ou un concours (prénom, nom, téléphone, e-mail, réponses, consentements) ; données de participation pseudonymisées (votes, classements, contributions, quiz, likes), sans que cette pseudonymisation constitue une anonymisation ; contenus publiés par l’organisateur pouvant contenir des données de tiers (textes, photos, messages) ; commentaires et éléments de modération liés à l’événement, lorsque les échanges sont ouverts.
Personnes concernées : participants, personnes inscrites ou contactées via un formulaire ou un concours, et, le cas échéant, personnes apparaissant dans les contenus de l’événement.

13.3. Instructions documentées
AVOTE traite ces données uniquement sur instructions documentées de l’organisateur, y compris celles résultant de la configuration de l’événement, des présentes CGU et de la Politique de confidentialité, sauf obligation légale. Si AVOTE considère qu’une instruction constitue une violation du RGPD, il en informe l’organisateur.

13.4. Confidentialité
Les personnes autorisées par AVOTE à traiter ces données s’engagent à en respecter la confidentialité ou sont soumises à une obligation légale appropriée de confidentialité.

13.5. Sécurité
AVOTE met en œuvre des mesures techniques et organisationnelles raisonnables adaptées au service (accès authentifié de l’organisateur, absence d’affichage des contacts en salle ou en projection, hachage des mots de passe, cookie de session httpOnly). Aucune mesure ne garantit une sécurité absolue.

13.6. Sous-traitants ultérieurs
L’organisateur autorise AVOTE à recourir aux prestataires techniques listés dans la Politique de confidentialité et les mentions légales pour l’hébergement, la base de données, les médias, les paiements et l’envoi d’e-mails. AVOTE informe l’organisateur de tout changement prévu concernant l’ajout ou le remplacement de ces sous-traitants, afin de permettre à l’organisateur d’émettre des objections. Lorsque AVOTE recrute un sous-traitant ultérieur, il lui impose, dans la mesure des contrats effectivement conclus, les mêmes obligations de protection des données que celles prévues au présent article. AVOTE demeure responsable envers l’organisateur de l’exécution de ces obligations par le sous-traitant ultérieur. Les contrats, les régions d’hébergement et les mécanismes de transfert avec ces prestataires restent à confirmer ; ils ne sont pas présentés ici comme déjà vérifiés.

13.7. Assistance pour les droits des personnes
AVOTE aide l’organisateur, dans la mesure du possible et compte tenu de la nature du traitement, à répondre aux demandes d’exercice des droits des personnes. Les demandes relatives aux contacts d’un événement sont d’abord adressées à l’organisateur. L’organisateur peut supprimer unitairement un contact depuis son espace authentifié. AVOTE peut également assister par intervention technique.

13.8. Violations de données et assistance articles 32 à 36
AVOTE notifie à l’organisateur, dans les meilleurs délais après en avoir pris connaissance, toute violation de données personnelles affectant les traitements réalisés pour son compte, et lui communique les informations utiles dont il dispose pour permettre à l’organisateur de respecter ses propres obligations.
Compte tenu de la nature du traitement et des informations dont AVOTE dispose, AVOTE aide l’organisateur à respecter les obligations prévues aux articles 32 à 36 du RGPD : sécurité du traitement, notification d’une violation, communication à la personne concernée, analyse d’impact relative à la protection des données, et consultation préalable de l’autorité de contrôle le cas échéant.

13.9. Audits
AVOTE met à la disposition de l’organisateur les informations nécessaires pour démontrer le respect des présentes clauses, et permet des audits raisonnables, y compris des inspections, conduits par l’organisateur ou un auditeur mandaté, dans le respect de la confidentialité, de la sécurité de la plateforme et d’un préavis raisonnable. Un audit ne doit pas compromettre les données d’autres organisateurs.

13.10. Restitution ou suppression en fin de contrat
Au terme de la sous-traitance, selon le choix de l’organisateur, AVOTE restitue ou supprime les données traitées pour son compte, sauf obligation légale de conservation. L’organisateur peut exporter ses contacts depuis son espace authentifié et en supprimer un unitairement. En cas de suppression du compte de l’organisateur, les événements et mini-sites sont dépubliés, les contacts et médias personnels liés sont supprimés, et des agrégats anonymes de résultats peuvent être conservés. La suppression d’un événement, lorsqu’elle est possible, entraîne la suppression en cascade des données associées en base. Aucune suppression automatique des événements n’est mise en place à la date des présentes CGU. Les factures restent conservées 10 ans lorsqu’une obligation légale l’impose à AVOTE.

13.11. Transferts
Certains prestataires d’AVOTE ont un siège publié hors de l’Espace économique européen. Les garanties de transfert, les régions d’hébergement et les contrats correspondants ne sont pas confirmés dans le produit à la date des présentes CGU. AVOTE ne décrit donc pas ici de mécanisme de transfert comme déjà établi. Les informations disponibles figurent dans la Politique de confidentialité. Les confirmations contractuelles feront l’objet d’une vérification distincte.

14. Droit applicable et litiges
Les présentes CGU sont régies par le droit français. Sous réserve des règles impératives applicables aux consommateurs, les tribunaux français sont compétents.

Contact : contact@avote.app — communication : communication@avote.app — 09 72 12 95 42 — WhatsApp Business.
`;

const CGU_DOCUMENT_ARCHIVES = Object.freeze({
  [CGU_VERSION_2026_12_29]: {
    version: CGU_VERSION_2026_12_29,
    publishedAt: CGU_PUBLISHED_AT_2026_12_29,
    title: CGU_DOCUMENT_TITLE,
    content: CGU_DOCUMENT_CONTENT_2026_12_29,
  },
  [CGU_VERSION_2026_12_30]: {
    version: CGU_VERSION_2026_12_30,
    publishedAt: CGU_PUBLISHED_AT_2026_12_30,
    title: CGU_DOCUMENT_TITLE,
    content: CGU_DOCUMENT_CONTENT_2026_12_30,
  },
  [CGU_VERSION_2026_12_31]: {
    version: CGU_VERSION_2026_12_31,
    publishedAt: CGU_PUBLISHED_AT_2026_12_31,
    title: CGU_DOCUMENT_TITLE,
    content: CGU_DOCUMENT_CONTENT_2026_12_31,
  },
  [CURRENT_CGU_VERSION]: {
    version: CURRENT_CGU_VERSION,
    publishedAt: CGU_PUBLISHED_AT,
    title: CGU_DOCUMENT_TITLE,
    content: CGU_DOCUMENT_CONTENT,
  },
});

/**
 * @param {unknown} body
 * @returns {{ ok: true, version: string } | { ok: false, status: number, error: string, code: string }}
 */
function parseCguAcceptanceInput(body) {
  const src = body && typeof body === "object" ? body : {};
  const accepted = src.cguAccepted === true;
  const versionRaw =
    typeof src.cguVersion === "string" ? src.cguVersion.trim() : "";
  if (!accepted) {
    return {
      ok: false,
      status: 400,
      code: "CGU_ACCEPTANCE_REQUIRED",
      error:
        "Vous devez accepter les Conditions générales d’utilisation pour continuer.",
    };
  }
  if (versionRaw && versionRaw !== CURRENT_CGU_VERSION) {
    return {
      ok: false,
      status: 400,
      code: "CGU_VERSION_UNKNOWN",
      error: "La version des CGU indiquée n’est pas la version en vigueur.",
    };
  }
  return { ok: true, version: CURRENT_CGU_VERSION };
}

/**
 * Enregistre une version de document si elle n’existe pas encore.
 * N’écrase jamais une archive déjà publiée.
 * @param {import("@prisma/client").PrismaClient | import("@prisma/client").Prisma.TransactionClient} db
 * @param {string} version
 */
async function ensureCguDocumentVersion(db, version) {
  const archive = CGU_DOCUMENT_ARCHIVES[version];
  if (!archive) return;
  await db.cguDocumentVersion.upsert({
    where: { version: archive.version },
    create: {
      version: archive.version,
      publishedAt: archive.publishedAt,
      title: archive.title,
      content: archive.content,
    },
    update: {},
  });
}

/**
 * @param {import("@prisma/client").PrismaClient | import("@prisma/client").Prisma.TransactionClient} db
 */
async function ensureCurrentCguDocumentVersion(db) {
  await ensureCguDocumentVersion(db, CGU_VERSION_2026_12_29);
  await ensureCguDocumentVersion(db, CGU_VERSION_2026_12_30);
  await ensureCguDocumentVersion(db, CGU_VERSION_2026_12_31);
  await ensureCguDocumentVersion(db, CURRENT_CGU_VERSION);
}

/**
 * @param {import("@prisma/client").PrismaClient | import("@prisma/client").Prisma.TransactionClient} db
 * @param {{ userId: string, version?: string, acceptedAt?: Date }} opts
 */
async function recordCguAcceptance(db, opts) {
  const userId = String(opts.userId || "").trim();
  const version = String(opts.version || CURRENT_CGU_VERSION).trim();
  if (!userId) {
    const err = new Error("userId requis pour enregistrer l’acceptation CGU.");
    err.code = "CGU_USER_REQUIRED";
    throw err;
  }
  if (version !== CURRENT_CGU_VERSION) {
    const err = new Error("Version CGU inconnue.");
    err.code = "CGU_VERSION_UNKNOWN";
    throw err;
  }
  await ensureCurrentCguDocumentVersion(db);
  const acceptedAt = opts.acceptedAt instanceof Date ? opts.acceptedAt : new Date();
  return db.cguAcceptance.create({
    data: { userId, version, acceptedAt },
    select: { id: true, userId: true, version: true, acceptedAt: true },
  });
}

/**
 * @param {import("@prisma/client").PrismaClient} db
 * @param {string} userId
 */
async function getCguAcceptanceStatus(db, userId) {
  const latest = await db.cguAcceptance.findFirst({
    where: { userId, version: CURRENT_CGU_VERSION },
    orderBy: { acceptedAt: "desc" },
    select: { version: true, acceptedAt: true },
  });
  return {
    currentVersion: CURRENT_CGU_VERSION,
    accepted: Boolean(latest),
    acceptedVersion: latest?.version || null,
    acceptedAt: latest?.acceptedAt ? latest.acceptedAt.toISOString() : null,
    required: !latest,
  };
}

/**
 * @param {import("@prisma/client").PrismaClient} db
 * @param {string} version
 */
async function getCguDocumentVersion(db, version) {
  const id = String(version || "").trim();
  if (!id) return null;
  if (CGU_DOCUMENT_ARCHIVES[id]) {
    await ensureCguDocumentVersion(db, id);
  }
  return db.cguDocumentVersion.findUnique({
    where: { version: id },
    select: {
      version: true,
      publishedAt: true,
      title: true,
      content: true,
    },
  });
}

/**
 * Événements déjà démarrés (LIVE ou PAUSED) dont l’utilisateur est titulaire.
 * @param {import("@prisma/client").PrismaClient} db
 * @param {string} userId
 */
async function listLiveEventIdsForCguGate(db, userId) {
  const rows = await db.event.findMany({
    where: {
      userId,
      status: { in: ["LIVE", "PAUSED"] },
    },
    select: { id: true },
  });
  return rows.map((row) => row.id);
}

module.exports = {
  CURRENT_CGU_VERSION,
  CGU_VERSION_2026_12_29,
  CGU_PUBLISHED_AT,
  CGU_DOCUMENT_TITLE,
  CGU_VERSION_2026_12_30,
  CGU_VERSION_2026_12_31,
  CGU_DOCUMENT_CONTENT,
  CGU_DOCUMENT_CONTENT_2026_12_29,
  CGU_DOCUMENT_CONTENT_2026_12_30,
  CGU_DOCUMENT_CONTENT_2026_12_31,
  parseCguAcceptanceInput,
  ensureCurrentCguDocumentVersion,
  recordCguAcceptance,
  getCguAcceptanceStatus,
  getCguDocumentVersion,
  listLiveEventIdsForCguGate,
};
