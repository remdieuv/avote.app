# Registre interne des traitements — AVOTE

Document interne. Il n’est pas publié sur le site.

Date de rédaction : 31 décembre 2026 (Europe/Paris).  
Sources : code du dépôt, pages légales publiées, `frontend/lib/legalSite.js`.  
Aucun délégué à la protection des données n’est désigné. Aucune région d’hébergement, aucun contrat de sous-traitance prestataire et aucune durée non déjà publiée ne sont inventés ici.

Responsable des traitements AVOTE : DUVAL REMI ANDRE EI (nom commercial AVOTE), SIRET 42081749600037, 6 rue de la Noue, 35530 Servon-sur-Vilaine, France. Contact : `contact@avote.app`.

Les vérifications contractuelles encore ouvertes sont listées dans `docs/rgpd/verifications-prestataires.md`. La procédure des demandes et des violations est dans `docs/rgpd/procedure-demandes-violations.md`.

## 1. Comptes, authentification et profils

- Rôle d’AVOTE : responsable.
- Personnes : titulaires de compte.
- Données : e-mail, mot de passe haché, profil privé optionnel, identité publique participant, profils organisateur, acceptations CGU/CGV.
- Finalités : fournir le service, authentifier, gérer le compte.
- Destinataires : personnes habilitées AVOTE ; prestataires techniques listés dans la politique (hébergement, base, e-mails).
- Conservation publiée : tant que le compte existe, sous réserve des obligations de conservation. Suppression manuelle par un administrateur, jamais automatique.
- Authentification Google : non activée.

## 2. Sessions, jetons et journaux de sécurité du compte

- Rôle d’AVOTE : responsable.
- Personnes : titulaires de compte ; comptes d’administration pour la MFA.
- Données : sessions (`AuthSession` : navigateur / système approximatifs, dates, révocation), jetons de réinitialisation de mot de passe et d’action e-mail (empreintes), journal `SecurityActivity`, secret MFA et codes de récupération sous forme protégée.
- Finalités : sécurité de l’accès, liste des appareils, révocation.
- Conservation publiée : journaux de sécurité du compte, 90 jours (purge déjà appliquée). Sessions déjà révoquées et jetons déjà expirés ou utilisés : purge opportuniste. Aucune durée supplémentaire n’est publiée pour une session encore active. Cookie de session `avote_token` : 7 jours.

## 3. Votes, quiz, contributions, likes et participations

- Rôle d’AVOTE : responsable du fonctionnement de la plateforme. L’organisateur est responsable de l’usage des résultats de son événement.
- Personnes : participants, avec ou sans compte.
- Données : votes, classements, contributions, quiz, likes, associés à un identifiant technique de navigateur (`voterSessionId`), sans e-mail, nom, adresse IP ni compte sur l’enregistrement de vote. Participation compte éventuellement enregistrée sans le choix de vote.
- Finalités : unicité du vote, capacité, résultats, agrégats.
- Conservation publiée : historique tant qu’il reste nécessaire aux finalités. Aucune suppression automatique des événements. Pseudonymisation distincte de l’anonymisation.
- Cookie technique de répétition publique `avote_reh_*` : 14 jours.

## 4. Formulaires, contacts et concours nominatifs

- Rôle : l’organisateur est responsable. AVOTE est sous-traitant (collecte, stockage, affichage authentifié, export, suppression unitaire).
- Personnes : participants ou inscrits qui renseignent un formulaire ou un concours.
- Données : selon les champs configurés — prénom, nom, téléphone, e-mail, réponses, preuves de consentement, lien éventuel à la session de vote. Gagnants de tirage avec les coordonnées fournies.
- Consentement marketing organisateur : facultatif, jamais précoché. Trois états distincts : acceptation, refus, absence de choix (champ non proposé).
- Conservation publiée : selon les finalités et durées définies par l’organisateur. L’organisateur peut supprimer un contact depuis son espace. Aucune durée chiffrée AVOTE n’est publiée pour ces contacts.

## 5. Commentaires, échanges, modération et signalements

- Commentaires : associés au compte de l’auteur et au nom d’affichage public. AVOTE et l’organisateur peuvent traiter signalements ordinaires, décisions et journaux de modération.
- Signalement de contenu potentiellement illicite : AVOTE responsable. Peut être adressé sans compte (explication, e-mail et nom facultatifs, condensé d’adresse IP, informations de navigateur). L’adresse IP n’est pas conservée en clair.
- Conservation : aucune durée chiffrée supplémentaire n’est publiée. Pas de suppression automatique des événements ni de ces journaux au seul motif de l’écoulement du temps.

## 6. Facturation, activations et factures

- Rôle d’AVOTE : responsable.
- Personnes : acheteurs.
- Données : identité ou raison sociale, SIRET, TVA, adresse et e-mail de facturation, identifiant client Stripe le cas échéant, paiements, activations, factures. AVOTE n’enregistre pas le numéro de carte.
- Paiements : MODE TEST Stripe uniquement, à la date de ce registre.
- Conservation publiée : factures 10 ans. Activations achetées : sans expiration.

## 7. Médias et contenus d’événement

- Photos de profil, images d’événement et médias hébergés notamment via Cloudinary et, le cas échéant, des fichiers servis par l’API. Photos de compte destinées à un accès authentifié.
- Contenus publiés par l’organisateur : l’organisateur en est responsable.
- En cas de suppression de compte par un administrateur : dépublication des événements et mini-sites, suppression des médias personnels suivis ; un échec de suppression média est conservé pour relance, sans présenter la suppression comme déjà aboutie.

## 8. E-mails transactionnels, support et demandes de droits

- E-mails liés au compte (vérification, changement d’e-mail, réinitialisation, suivi de demande). Expéditeur technique possible : `noreply@avote.app`.
- Transport réel de production : Resend et/ou un serveur SMTP configuré par l’éditeur. L’identité du transport effectivement actif n’est pas constatable depuis le dépôt : voir `docs/rgpd/verifications-prestataires.md`.
- Support : `contact@avote.app`, `communication@avote.app`, ligne OVHcloud, WhatsApp Business (Meta).
- Demandes relatives aux données personnelles : file administrative, délai d’un mois, prolongation motivée. Conservation proportionnée au besoin de preuve.

## 9. Journaux techniques

- Limitation de débit en mémoire (identifiant de session de vote et/ou adresse IP, fenêtre courte).
- Journaux d’erreurs applicatives et journaux des hébergeurs. Durée et contenu détaillé des journaux d’hébergeur : non documentés dans le produit, non inventés ici.

## 10. Cookies et stockages locaux

Uniquement des cookies et stockages techniques nécessaires au fonctionnement, tels que décrits dans la politique de confidentialité. Pas de traceur publicitaire ni d’outil d’audience tiers dans le site public à la date de ce registre. Pas de bandeau cookies non essentiels.

## Prestataires recensés

Vercel, Railway, Supabase, Cloudinary, Stripe, Resend et/ou SMTP configuré par l’éditeur, OVH, Meta. Détail et points encore à vérifier : `docs/rgpd/verifications-prestataires.md`.
