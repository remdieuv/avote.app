# Procédure interne — demandes RGPD et violations de données

Document interne. Il n’est pas publié sur le site.

Date : 31 décembre 2026 (Europe/Paris).  
Contact unique publié : `contact@avote.app`.  
Aucun DPO n’est désigné.

Cette procédure décrit le fonctionnement déjà en place. Elle n’ajoute pas d’outil, de délai ni de durée non décidés.

## 1. Demandes d’exercice des droits

### Réception

Une demande peut arriver :

- depuis l’espace authentifié « Mes données personnelles » (`/admin/account/donnees`) : export ZIP, consultation des consentements de compte, demande de suppression de compte ;
- par e-mail à `contact@avote.app` ;
- pour les contacts, formulaires et concours d’un événement : d’abord auprès de l’organisateur, responsable de ce traitement. AVOTE assiste l’organisateur dans la mesure du possible.

Les demandes reçues pour les traitements AVOTE sont suivies dans la file administrative « Données personnelles — RGPD ».

### Délai

AVOTE répond dans un délai d’un mois à compter de la réception. Ce délai peut être prolongé lorsque la demande le justifie. La prolongation est motivée, enregistrée sur la demande, et la personne en est informée.

### Traitement

1. Vérifier l’identité du demandeur avec les éléments déjà prévus (compte authentifié, mot de passe pour une demande de suppression, ou éléments permettant de retrouver les données).
2. Qualifier la demande : accès, rectification, effacement, limitation, opposition, portabilité, suppression de compte, ou autre.
3. Pour un accès compte : l’export ZIP existant peut suffire, sans y inclure les secrets, les contacts des événements d’un organisateur, ni les votes individuels des participants.
4. Pour une suppression de compte : un administrateur prévisualise les dépendances, vérifie l’identité, puis exécute la suppression manuellement. Aucune suppression automatique n’est déclenchée depuis l’interface utilisateur.
5. Effets déjà en place d’une suppression de compte exécutée : compte anonymisé ; événements et mini-sites dépubliés ; contacts, contributions identifiantes et médias personnels supprimés ; agrégats anonymes de résultats conservés ; factures et données nécessaires aux obligations légales conservées (factures : 10 ans).
6. Pour un contact d’événement : l’organisateur peut supprimer unitairement le contact depuis son espace, après confirmation. AVOTE n’accède pas globalement aux leads nominatifs depuis l’administration.
7. Si la demande est refusée : enregistrer la justification et répondre à la personne.
8. Conserver la demande et la trace des actions de façon proportionnée au besoin de preuve.

### Participants sans compte

Ils s’adressent à `contact@avote.app` pour les traitements dont AVOTE est responsable, en fournissant les éléments permettant de retrouver les données concernées. AVOTE ne stocke pas d’e-mail sur l’enregistrement de vote lui-même.

## 2. Violations de données personnelles

### Détection et confinement

Dès qu’une violation est suspectée ou constatée :

1. Limiter l’accès concerné (révocation de sessions, suspension, rotation des secrets concernés) sans élargir la collecte.
2. Consigner les faits connus : date, systèmes, catégories de données, personnes concernées, mesures déjà prises. Ne pas inventer un volume ou une cause non établis.
3. Préserver les journaux utiles. Les journaux de sécurité du compte sont conservés 90 jours.

### Notification

- Si AVOTE est responsable : apprécier s’il faut notifier la CNIL et, le cas échéant, les personnes concernées, selon le RGPD. Cette appréciation n’est pas automatisée dans le produit.
- Si AVOTE agit comme sous-traitant : notifier l’organisateur dans les meilleurs délais après en avoir pris connaissance, avec les informations utiles dont AVOTE dispose.

### Suites

Documenter la décision, les notifications réellement effectuées, et les mesures correctrices. Mettre à jour le registre si un traitement ou un prestataire change.

Les contrats, régions d’hébergement et garanties de transfert des prestataires restent à vérifier : `docs/rgpd/verifications-prestataires.md`. Ils ne sont pas présentés ici comme déjà confirmés.
