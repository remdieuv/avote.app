# Analyse commerciale — page d’accueil AVOTE

**Source analysée :** https://www.avote.app/ (prod) + code `frontend/app/page.js`, `frontend/lib/landingHero.js`, mini-site `/e/*`, démos `/join/demo` et `/e/demo`  
**Date :** 2026-03-26  
**Périmètre :** analyse uniquement — aucun développement, aucune modification produit.

---

## 1. Verdict en une phrase

La homepage actuelle vend bien le **vote live sans app**, mais elle sous-représente fortement la **plateforme événementielle** (libre-service, mini-site riche, cycle avant/pendant/après) et dilue le message dans une structure trop longue, trop « purple SaaS », trop centrée mockups décoratifs.

---

## 2. Cartographie de la page actuelle

### 2.1 Structure (ordre de lecture)

| # | Section | Contenu principal | CTAs |
|---|---------|-------------------|------|
| 0 | Header unifié | Logo AVOTE, nav site, auth | Connexion / Compte |
| 1 | **Hero** | Eyebrow « Vote interactif en direct » · H1 « Faites participer votre audience en direct. » · chips Sondages / Quiz / Concours / Collecte · mockup téléphone + QR + barre LIVE | Créer un événement gratuit → `/admin` · Tester en live → `/join/demo` |
| 2 | Résultats temps réel | Copy « Vos résultats parlent… » + carte barres décorative | — |
| 3 | Comment ça marche | 4 étapes : créer → QR → voter → afficher | — |
| 4 | Page publique événement | Mockup phone « Soirée Innovation » · Avant / Pendant / Après · lien `/e/demo` | Voir un exemple de page événement |
| 5 | Pensé pour le live | 3 cartes : temps réel, sync régie/écran, sans install | — |
| 6 | Ce que vivent vos participants | 4 cartes mockup : Sondage, Concours, Lead, Quiz | Lien Mes leads (connecté) |
| 7 | Cas d’usage (scénarios) | Conférences / Réunions / Formations / Événements + mini-UI | Créer / Tester |
| 8 | Cas d’usage (secteurs) | 8 verticales + highlight « Focus conversion » marketing | — |
| 9 | CTA final | « Prêt à animer votre prochain live ? » | Créer mon événement · Voir une démo |
| 10 | Footer | © Avote | — |

**Absent de la homepage :** tarifs (page `/pricing` séparée), libre-service, journal, articles interactifs, galerie au-delà d’un mockup, modes Live animé vs Libre-service, preuves sociales / logos clients, démo interactive embarquée du mini-site.

### 2.2 Positionnement actuel (implicite)

- **Promesse dominante :** participation / vote en direct via QR, sans app.
- **Catégorie perçue :** outil de vote live (Mentimeter-like), pas plateforme événementielle.
- **Eyebrow hero :** « Vote interactif en direct » — ancre explicitement la catégorie « vote ».
- **H1 :** « Faites participer votre audience en direct. » — proche de la nouvelle ligne proposée, mais encore bornée au *direct*.
- **CTA final :** « animer votre prochain *live* » — renforce le cadre live-only.

### 2.3 Preuves produit & démos

| Élément | Nature | Limite |
|---------|--------|--------|
| Mockup hero (téléphone + QR + LIVE) | Décoratif CSS | Pas cliquable ; ne montre pas le vrai produit |
| Carte résultats | Décoratif | Même chiffres fictifs |
| 4 cartes types de vote | Décoratif | Expliquent bien les 4 types, mais figés |
| `/join/demo` | **Vraie démo** participant | Accessible depuis le hero — bon levier, peu mis en scène |
| `/e/demo` | Page événement **marketing** (pas un vrai mini-site live complet) | Présente le cycle avant/pendant/après + galerie illustrative ; ne montre pas journal / articles / participer / résultats réels |
| Démo mini-site riche | Non | Journal, articles interactifs, galerie réelle, libre-service absents de la preuve commerciale |

### 2.4 Design & tonalité

- Palette **violet / indigo** dominante (`#7c3aed`, gradients `#faf5ff`), typo **system-ui**, nombreuses **cartes bordées**, pills, badges, emojis.
- Look SaaS générique « purple gradient » — peu différenciant face à Mentimeter / Slido / Kahoot.
- Page **très longue** (~9 blocs marketing) avec **deux sections cas d’usage** qui se chevauchent (scénarios 4 + secteurs 8).
- Responsive présent (grilles adaptatives) ; mockups hero/event soignés techniquement.

---

## 3. Écart produit vs promesse commerciale

### 3.1 Ce que le produit sait déjà faire (hors homepage ou sous-valorisé)

| Capacité réelle | Présence homepage |
|-----------------|-------------------|
| Live animé (régie / participants / écran sync) | Partiel — « Pensé pour le live » + résultats |
| Libre-service (catalogue, consultation autonome) | **Absent** |
| Mini-site `/e/[slug]` : Accueil, Participer, Résultats, Journal, Galerie, À propos | **Partiel** — section « page publique » réduite à infos + photos + accès live |
| Articles interactifs (restitution post-événement) | **Absent** |
| Types de vote : sondage, quiz, concours, lead | Bien couvert |
| Sans app / QR / projection | Bien couvert |
| Tarification packs participants (gratuit 10 → recharges) | Hors page (pricing) — OK à conserver hors home, mais un teaser tarifaire manque |

### 3.2 Les trois piliers proposés vs page actuelle

| Pilier | État homepage | Action recommandée |
|--------|---------------|--------------------|
| **1. Live animé** | Fort (hero, résultats, sync, CTA démo join) | Conserver comme pilier, recentrer la preuve sur une vraie démo / capture régie–écran |
| **2. Libre-service** | Invisible | **Ajouter** — section dédiée + démo si possible |
| **3. Mini-site événementiel** | Ébauche (1 section + `/e/demo` pauvre) | **Élever au rang de différenciateur n°1** — montrer onglets réels (accueil, participer, résultats, journal, articles, galerie) |

---

## 4. Inventaire : conserver / améliorer / supprimer / ajouter

### 4.1 À conserver

- Double CTA principal **Créer** + **Tester** (parcours inscription / essai).
- Promesse **sans application / sans inscription pour voter**.
- Quatre types d’interaction (sondage, quiz, concours, lead) — alignés sur le produit créable (`landingHero.js`).
- Parcours 4 étapes « comment ça marche » (à reformuler pour couvrir le cycle événement, pas seulement le vote).
- Lien vers une démo (`/join/demo`) et vers un exemple page événement (`/e/demo`).
- Séparation tarifs sur `/pricing` (ne pas changer le modèle ni les parcours).
- Header unifié / auth (déjà travaillé).

### 4.2 À améliorer

| Élément | Problème | Piste |
|---------|----------|-------|
| Positionnement / H1 | Borné au live / vote | Adopter « Faites participer votre public. Faites vivre votre événement. » |
| Eyebrow | « Vote interactif en direct » | Remplacer par catégorie plateforme événementielle interactive |
| Section page publique | Trop étroite (infos + galerie + join) | Recadrer en **mini-site** avec les 6 surfaces réelles |
| Démos | Surtout décoratives | Prioriser **vraies** démos cliquables / embeds / captures produit authentiques |
| Cas d’usage | Doublon scénarios + 8 secteurs | Fusionner : 1 section courte (3–4 cas) + éventuellement 1 ligne secteurs |
| CTA final | « prochain live » | « prochain événement » |
| Identité visuelle | Purple SaaS générique | Direction visuelle plus distinctive (sans refonte produit) — à trancher en maquette |

### 4.3 À supprimer ou fortement réduire

- Section **« Pensé pour le live »** (3 cartes génériques : temps réel / sync / sans install) — redondante avec hero + résultats ; à absorber en une ligne de réassurance.
- **Deuxième grille** de 8 cas d’usage sectoriels (ou la réduire à une bande logos / tags).
- Empilement de **mockups décoratifs** redondants (résultats hero + section résultats + cartes participants + UI dans cas d’usage).
- Eyebrow / badges / pills en surnombre.

### 4.4 À ajouter (uniquement fonctionnalités réelles)

1. **Bloc trois piliers** : Live animé · Libre-service · Mini-site.
2. **Section libre-service** : consultation / participation autonome, sans animation continue en régie.
3. **Section mini-site enrichie** : Accueil · Participer · Résultats · Journal · Articles interactifs · Galerie (labels alignés produit).
4. **Preuves démonstratives** : lien ou parcours guidé vers un mini-site démo *réel* (pas seulement `/e/demo` marketing) + conservation `/join/demo`.
5. **Teaser tarification** optionnel (1 ligne : « Dès 0 € — 10 participants offerts ») renvoyant à `/pricing` — sans changer les offres.
6. (Optionnel plus tard) Preuve sociale / exemples d’événements publics Discover — seulement si contenus réels disponibles.

---

## 5. Forces et faiblesses commerciales

### Forces

- Message d’entrée clair et rassurant (QR, sans app).
- CTA création gratuit bien placés (hero, milieu, bas).
- Couverture des 4 types de votes métier.
- Existence d’une vraie démo participant.
- Première amorce du cycle avant / pendant / après.

### Faiblesses

1. **Catégorie trop étroite** → concurrence frontale Mentimeter/Slido sans différenciation nette.
2. **Mini-site sous-vendu** alors qu’il est le différenciateur le plus crédible.
3. **Libre-service invisible** → moitié du modèle d’usage absente du discours.
4. **Démos insuffisamment « vraies »** → beaucoup d’aperçus « décoratifs ».
5. **Longueur / redondance** → fatigue avant le CTA final ; message dilué.
6. **Identité visuelle interchangeable** → peu de mémoire de marque hors logo.

---

## 6. Positionnement recommandé (pour la suite du chantier)

> **Faites participer votre public. Faites vivre votre événement.**  
> AVOTE = plateforme événementielle interactive, **avant, pendant et après** l’événement — pas seulement un outil de vote en direct.

**Arguments différenciants (à valider en textes + maquette) :**

1. Un **mini-site** unique (lien / QR) pour accueillir, faire participer, publier résultats, journaliser, restituer (articles) et partager la galerie.
2. Deux modes d’animation : **Live animé** (rythme régie) et **Libre-service** (autonomie du public).
3. Interactions riches déjà livrées : sondages, quiz, concours, collecte de contacts.
4. Zéro friction participant : sans app, sans compte pour voter.
5. Modèle simple : gratuit pour démarrer, packs participants — **inchangé**.

---

## 7. Hypothèse de structure cible (esquisse — à maquetter)

Ordre proposé pour la prochaine étape (structure, pas encore textes finaux ni design) :

1. **Hero** — nouveau positionnement + 2 CTAs (Créer / Voir démos) + ancre visuelle mini-site ou live réel  
2. **Trois piliers** — Live · Libre-service · Mini-site  
3. **Mini-site en détail** — surfaces produit + vraie démo `/e/…`  
4. **Live & libre-service** — deux modes, une régie  
5. **Interactions** — 4 types (version condensée des cartes actuelles)  
6. **Comment ça marche** — 4 étapes élargies au cycle événement  
7. **Pour qui** — 3–4 cas max  
8. **Tarifs en teaser** → `/pricing`  
9. **CTA final** — création d’événement  

*Hors scope immédiat :* refonte pricing, parcours auth, fonctionnalités nouvelles.

---

## 8. Risques & garde-fous (rappel brief)

- Aucun développement avant **validation de la maquette**.
- Ne présenter que des **fonctions réellement disponibles**.
- Conserver **tarifs** et **parcours utilisateurs** (création, join, admin).
- Éviter une refonte visuelle totale si un recentrage de structure + copy + preuves suffit.
- `/e/demo` actuel est une **page marketing** : si on promet un mini-site complet en démo, il faudra soit enrichir cette démo, soit pointer vers un événement démo réel — à décider avant le prompt de développement.

---

## 9. Prochaine étape recommandée

1. Valider ensemble cette analyse (écarts + inventaire conserver/améliorer/supprimer/ajouter).  
2. Enchaîner sur le **positionnement + arguments différenciants** figés.  
3. Puis **structure de page** détaillée + **textes commerciaux**.  
4. Puis **maquette graphique** (validation avant tout code).  
5. Enfin **prompt de développement** Cursor.

---

## Annexes

### A. Textes hero actuelles (source code)

- Eyebrow : `Vote interactif en direct`
- H1 : `Faites participer votre audience en direct.`
- Support : `Sondages, quiz, concours, collecte de contacts… Un QR code suffit pour lancer l’interaction en direct.`
- Réassurance : `Sans application. Sans inscription pour voter.`

### B. Fichiers sources analysés

- `/agent/repos/avote.app/frontend/app/page.js`
- `/agent/repos/avote.app/frontend/lib/landingHero.js`
- `/agent/repos/avote.app/frontend/lib/miniSiteUi.js`
- `/agent/repos/avote.app/frontend/components/landing/LandingHeader.jsx`
- Pages live : `/`, `/pricing`, `/join/demo`, `/e/demo`
