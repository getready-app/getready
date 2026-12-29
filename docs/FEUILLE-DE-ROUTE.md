# Feuille de route — GetReady

> Remplace la liste de `docs/PROMPT-ameliorations-GetReady.md`.
> Statuts : **à faire** · **en cours** · **fait** · **en attente** (d'une décision ou d'une action de Mohamed).
> Une branche par lot ou sous-lot. Les détails techniques du lot 1 sont dans `docs/decisions/0001-architecture.md`.
> Repères d'audit (C1, E1…) : voir l'entrée du 06/12/2026 dans `docs/JOURNAL.md`.

## Organisation en deux phases

- **Échéance** (dite par Mohamed le 22/12/2026) : examen du BTS SIO SLAM vers mai-juin 2028. Plan proposé : phase 2 finie fin janvier 2027 ; gros chantiers (1b, 1c, 1d) au printemps 2027 ; lots produit été-automne 2027 ; finitions, vrais téléphones et préparation de l'oral début 2028.

Résumé, règles et ordre de travail : `NOTES_PROJET.md` (sections 2 et 3).
- **Décidé par Mohamed le 17/12/2026 :** phase 1 = design et fonctionnalités, avec des données fictives en local à la place de Firebase ; phase 2 = sécurité, Firebase et tout ce qui va avec, après validation de la phase 1.
- **Proposé puis validé par Mohamed le 17/12 :** le classement des tâches ci-dessous (phase 1 = l'appli existante ; lot 1c en phase 2 ; une seule branche `phase-1-design`).
- Les sous-lots 1a à 1f portent leur phase ; pour le lot 0.5, voir les listes ci-dessous ; lots 2 à 7 : « Pas encore placé », sauf leurs tâches de sécurité (phase 2).

### Phase 1 — Design et fonctionnalités, avec des données fictives en local · **validée le 19/12/2026**
- [x] Finir M9 (17/12) : test M13 adapté, émulateur 70/70, navigateur (téléphone, ordinateur, clair, sombre, clavier), relecture par 3 agents, 2 bugs corrigés (invitation invisible pendant la connexion, import pendant un changement de séjour) et 9 défauts d'affichage ; 280 tests
- [x] Environnement local de test sans Firebase, avec données fictives (17/12) : `npm run fictif` → http://127.0.0.1:8010, faux SDK Firebase, décision 0002 ; vol fictif dans la démo publique
- [ ] Décisions de Mohamed : ~~valider le classement~~ (fait le 17/12) ; façon de faire les données fictives (0002) ; ~~nom de l'accueil~~ (« Accueil » partout, fait le 19/12) ; ~~vitesse sur téléphone~~ (E3, photos allégées le 19/12)
- [ ] Premiers tests dans un vrai navigateur (Playwright : parcours et captures ; partie du lot 1a) — téléchargement à faire accepter par Mohamed
- [x] Tour complet de bout en bout (18/12) : 106 défauts dans `docs/phase-1/tour-complet.md` (1 bloquant, 38 importants, 67 mineurs ; 93 en phase 1, 13 en phase 2)
- [x] Corriger les défauts trouvés, un par un, avec un test pour chacun : **liste à cocher dans `docs/phase-1/tour-complet.md`** (elle reprend les défauts notés le 17/12 et ceux de la relecture de M9) — **T2 à T33, T39 à T100, T107 à T114 faits** (613 tests, 19/12) ; T47 clos par décision de Mohamed (le Fuji reste, photo au choix) ; T1, T34 à T38, T101 à T106 faits en phase 2 (19 et 20/12) : **liste terminée**
- [x] Essayer GetReady dans Safari sur iPhone (simulateur Xcode, 19/12) : clavier, listes, montants, notes, téléphone couché corrigés (634 tests). Reste : appli installée, hors ligne, VoiceOver.
- [x] Page bloquée derrière les 13 autres fenêtres (F1, lot 1e) : fait avec `inert` (T74, 19/12), sans réécriture en `<dialog>` ; à confirmer avec Mohamed
- [x] Design unifié (19/12) : une seule échelle, contrastes, et l'ancien style remplacé par un seul fichier, `css/base.css` (331 → 131 Ko). Reste du lot 1d : réduire Font Awesome aux icônes utilisées
- [x] (19/12) Copie de sauvegarde automatique avant l'import d'un fichier, avec retour à la version d'avant (partie locale de E7 ; reprend l'idée « sauvegarde horodatée » ci-dessous)
- [x] Nouvelle mesure axe et Lighthouse (E3, E4) faite le 21/12 : accessibilité 100 (Lighthouse), 3 petits défauts axe (`docs/mesures/2026-12-21-accessibilite-rapidite.md`) ; ~~meta description (F4)~~ (faite le 19/12)
- [x] Site ajouté à l'écran d'accueil essayé sur l'iPhone simulé (19/12) : plus de barre en haut sur téléphone, écran d'ouverture, clavier corrigé
- [ ] Essai sur de vrais téléphones, appli installée : iPhone fait le 20/12 ; Android **simulé** fait le 21/12 (Pixel 7, Android 15, Chrome 124 : pages, glisser au doigt, mode avion, installable, vraie notification de bout en bout) ; reste un vrai téléphone Android
- [x] **Validation de la phase 1 par Mohamed** (19/12). Reportés, pas faits : mesures axe et Lighthouse, parcours Playwright (téléchargements à faire accepter par Mohamed), essai sur de vrais téléphones, icônes Font Awesome réduites à celles utilisées
- [x] Choix de la suite (19/12) : **phase 2 d'abord**, puis les nouvelles fonctionnalités (lots 2 à 7)

### Phase 2 — Sécurité, Firebase et back-end · **en cours** · `phase-2-securite`
- [x] T1 et T35 (19/12) : créer son séjour depuis celui de quelqu'un d'autre ; séjour partagé supprimé signalé, jamais recréé
- [x] Règles : E6 et M12 corrigés et testés à l'émulateur (19/12), pas encore publiés
- [x] Essai avec un visiteur sans compte, et avec le code du site en ligne (19/12) ; guide `docs/PUBLIER-LES-REGLES.md`
- [x] Règles publiées le 20/12 (n° 1, puis n° 2). `firestore.indexes.json` : voir « Urgent ».
- [x] C1, T36, T37, T38 (19/12) : transaction, fusion des changements, reprise hors connexion ; sans champ `revision`
- [x] T34, T101 à T106 (20/12) : invitations, membres, appareil partagé, déconnexion
- [x] Identifiants en double (F5, 20/12) : `newItemId()`
- [x] E2 (20/12) : appli ouverte avec les données de l'appareil si le service ne répond pas
- [x] SDK Firebase hébergé avec le site (20/12), ouverture sans réseau
- [x] Indicateur de synchronisation (pastille, 21/12), écran « état du service » (Réglages, 22/12) (lot 1f)
- [x] E7 pour un séjour partagé (20/12) : la version qui n'est pas choisie est gardée
- [ ] Lot 1c (dates ISO et migration ; à valider : tout en phase 2, ou partie locale en phase 1)
- [x] M2 (20/12), sans la publication : **2e publication des règles** quand la version qui envoie l'e-mail de vérification est en ligne
- [x] M3 (20/12) : contenu contrôlé, en ligne le 20/12
- [x] CSP (F2, 20/12) : protection dans le navigateur, `index.html`
- [x] Supprimer ou quitter un séjour, supprimer son compte (RGPD, 20/12) ; droits en ligne le 20/12
- [x] Page de confidentialité et mentions légales (RGPD, 20/12) ; contact et lieu de la base à compléter
- [x] Plafond de recherches de vols (M4) : en service le 20/12
- [x] Liens Google Maps courts par le relais, AllOrigins retiré (M5) : relais en service le 20/12, utilisé dès la mise en ligne du nouveau site
- [x] Clé Firebase restreinte aux sites du projet (21/12, avec l'accord de Mohamed)
- [x] Lot 2 côté sécurité : SDK par npm (13.4.0, allégé, 22/12)
- [x] Avant publication : versionner les `@import` de `css/app.css` et les imports de modules (sinon l'ancien service worker sert l'ancien CSS à la première visite) ; ~~message « Invitation laissée de côté » effacé aussitôt~~ (T34, 20/12)
- [x] Envoi sur GitHub et publication (20/12 ; l'agent envoie, fusion après le « oui » de Mohamed)
- [x] Décision de Mohamed : historique public nettoyé (22/12)

### Pas encore placé (à décider avec Mohamed à la fin de la phase 1)
- Lot 1a sauf les tests Playwright (Vite, TypeScript, intégration continue, publication par GitHub Actions), lot 1b (découpage), Vue 3, et les nouvelles fonctionnalités des lots 2 à 7. L'architecture option A reste acceptée depuis le 06/12 : seul le moment est à choisir.

## Vue d'ensemble

| Lot | Thème | Statut |
|---|---|---|
| 0 | Mémoire et audit | **fait** — 0001 acceptée le 06/12/2026 |
| 0.5 | Correctifs urgents (données, règles, hors ligne) | **en pause** : étapes 1-2 faites ; partie locale de E7 en phase 1, le reste en phase 2 |
| 1 | Fondations (1a à 1f) | 1d, 1e (en cours) et les tests de 1a : **phase 1** ; 1c : **phase 2** (à valider) ; 1f : **phase 2**, sauf vitesse et meta description (phase 1) ; reste de 1a, 1b : à décider |
| 2 | Socle produit | sécurité : **phase 2** ; fonctionnalités : à décider |
| 3 | Cœur de l'expérience | à faire |
| 4 | Groupe | à faire |
| 5 | Effet waouh | à faire |
| 6 | Lancement | à faire |
| 7 | IA (désactivée tant qu'il n'y a pas de budget) | à faire |

## Urgent — en dehors des lots

- [x] **Liste des séjours cassée en ligne** (E5), partie index : exemption `members.uid` (groupe de collections) créée et construite le 06/12/2026 ; l'erreur d'index a disparu en ligne
- [x] Règles publiées comparées le 06/12/2026 : version du 14/11 (= commit `2ad28e8`), sans le bloc des séjours multiples (`db7765b`, 17/11)
- [x] Publier les règles corrigées et testées (après l'étape 4 du lot 0.5) — action de Mohamed ; fera disparaître l'erreur de permission (E5)
- [x] `firestore.indexes.json` (copie exacte de l'index en ligne : membres par compte, groupe de collections) déclaré dans `firebase.json` — 21/12, avec l'accord de Mohamed ; rien publié (identique)
- [x] M14 chez Mohamed : l'ancienne démo « Lisbonne entre copines 🌞 » retirée de son navigateur et son voyage au Japon remis en ligne (06/12/2026, avec son accord ; copie `notre-voyage-au-japon-cap-commun.json` à côté du dossier GetReady)
- [x] M14 ailleurs (22/12) : l'ancienne démo est reconnue à ses exemples marqués fictifs, mise de côté avant toute synchronisation, puis l'appli propose de l'effacer (`js/ancienne-demo.js`)
- [x] Transfert sur GitHub : fait le 20/12
- [x] **Démo unique au Japon** (demande de Mohamed du 06/12/2026, fait le 06/12, `4e106dd`) : supprimer les démos Lisbonne et New York, les remplacer par une démo **fictive** inspirée de son voyage (Osaka, Kyoto, Tokyo ; dates à venir ; vols et hôtels fictifs ; « données fictives » affiché) ; les anciens liens `?demo=lisbonne` et `?demo=newyork` mènent à la nouvelle démo ; mettre à jour tests, `AGENTS.md`, README et procédures de vérification

## Design et UX — demande de Mohamed (06/12/2026)

- [x] Accessibilité : étiquettes, noms lus, groupes, calendrier (voir lot 1e) ; F3 : pastille des taux orange ou rouge
- [x] Écran d'attente pendant le chargement d'un séjour (pages inertes, message) ; l'écran vide n'est plus jamais pris pour un séjour
- [x] Itinéraire sur téléphone : nom de l'activité sur 3 lignes au lieu de 6 ; en démo, Réglages ne prétend plus que le séjour est en ligne
- [x] Icônes hors connexion (E1), choisi par Mohamed le 06/12/2026 : voir lot 0.5
- [x] **En cours** (choisi par Mohamed le 06/12/2026) : fenêtres de l'appli à la place des 9 fenêtres natives (M9) — **fait le 17/12** (émulateur 70/70, navigateur, relecture, corrections ; commits `5cff253`, `5ef013e`)
- [x] Choix de Mohamed (19/12) : (2) « Accueil » partout ; (4) photos plus légères, en WebP (E3) ; le CSS avait déjà été réduit à l'étape 8

## Lot 0 — Mémoire et audit · `lot-0-memoire-audit` · fait

- [x] `CLAUDE.md`, `AGENTS.md`, journal, feuille de route, `docs/decisions/`, `docs/A-ACTIVER-PLUS-TARD.md`, `docs/BTS/realisations.md`
- [x] Anciens prompts marqués « archivé » / « remplacé »
- [x] Tests existants lancés (180 / 180)
- [x] Audit navigateur : 72 combinaisons pages + 52 cas de fenêtres, axe, Lighthouse
- [x] Audit du code : sécurité, données, performance, accessibilité
- [x] Architecture cible et plan de migration (`0001-architecture.md`)
- [x] Passage à Codex comme outil principal : `AGENTS.md` principal, `CLAUDE.md` l'importe, `docs/MODE-EMPLOI-CODEX.md`
- [x] **Accord de Mohamed sur 0001** — 06/12/2026 : option A, dates, Font Awesome, lot 0.5 complet ; bascule GitHub Actions à décider à la fin du lot 1a

## Lot 0.5 — Correctifs urgents, sans build · `lot-0-5-correctifs` · **en pause** (étapes 1-2 faites ; suite en phase 2)

- [x] Émulateur Firestore (firebase-tools 15.37.0, Java 21) + tests qui reproduisent C2, E6, M11 avant correction — 06/12/2026 ; relus par 6 agents, 21 constats confirmés et intégrés (journal)
- [x] C2 (06/12/2026, `56441ea`, `5746428`, `f448357`) : l'écho local n'est plus une confirmation, brouillon gardé jusqu'à la résolution de `setDoc`, refus affiché (état final « error », pas de faux « Deux versions… ») ; M11 : supprimer le repli `|| localPendingSave` (le remettre à zéro ne suffit pas), reconnaître la confirmation de ses propres écritures ; adapter l'ancien test « A bis » ; test de bout en bout vrai SDK + `firebase-sync.js` + émulateur. **Fini quand** `npm test` donne `fail 0` sans aucun `EXPECTED FAILURE` restant pour C2/M11
- [x] M13 (trouvé par la relecture, corrigé le 06/12/2026) : « Sauvegarder ce séjour sur Firebase » ne crée la fiche owner que si elle est absente (aujourd'hui, faux message « Firebase refuse l'accès » alors que le séjour est enregistré)
- [x] Contre-relecture de la correction (06/12/2026) : D1 (choix non tranché réglé tout seul), D2 (saisie sur l'écran vide d'un séjour en chargement), D3 (faux choix au retour sur un séjour modifié par un autre membre) et 5 constats (ordre des clés, saisie sur place d'`app.js`, envoi confirmé sur un autre séjour, hors connexion) corrigés ; scénarios dans `tests/emulator/sync-scenarios.test.mjs` ; cache « eager » testé (`npm run test:emulator:eager`)
- [x] (19/12, sans champ `revision`) C1 (atténuation) : transaction + champ `revision`, pas d'écrasement silencieux — accord de Mohamed (champ ajouté dans Firestore) ; avant : test de contrat `runTransaction` (pas d'écho local, échec hors ligne) et `runTransaction` dans la simulation
- [x] E6 : une invitation n'ouvre que le séjour visé, en s'appuyant sur le chemin (séjour historique = invitation `legacy` ou sans `tripId`), jamais sur le `tripId` écrit dans la fiche ; M12 (trouvé par la relecture) : supprimer une invitation absente doit réussir (règle `resource == null || …`), sinon « Retirer » échoue — accord de Mohamed (règles). **Fini quand** `npm run test:emulator` donne `fail 0` sans `EXPECTED FAILURE` restant ; ensuite repérer dans la console les fiches `members` déjà créées grâce à E6 ; règles publiées par Mohamed
- [x] E7, partie locale (**phase 1**, 19/12) : sauvegarde automatique avant import JSON
- [x] E7, séjour partagé (**phase 2**, 20/12) : message clair et sauvegarde avant de remplacer la version en ligne
- [x] E1 (06/12/2026) : Font Awesome Free 6.4.0 hébergé dans `vendor/` (fichiers vérifiés identiques au paquet officiel) et précaché ; testé serveur coupé : page, script et icônes servis par le service worker. Au passage : `js/app.js?v=…` précaché sous sa vraie adresse (M6), et plus aucune feuille ni script d'une autre origine dans `index.html` (F2 pour Font Awesome)
- [x] E2 (20/12) : appli ouverte avec les données du navigateur si Firebase ne charge pas
- [x] Aucune régression : `npm test` (248 tests au 06/12) et `npm run test:emulator` + `:eager` (70 tests chacun) sans échec ni « échec attendu » restant + vérification navigateur

## Lot 1 — Fondations · 1d et 1e en phase 1 (1e en cours), voir chaque sous-lot

### 1a — Outillage, intégration continue, service worker généré · `lot-1a-outillage` · **tests Playwright en phase 1, le reste à décider**
- [x] `package.json`, Vite sert le site actuel à l'identique (port 8000, `npm run dev`), `npm run build` → `dist/`, fichiers statiques copiés sans être déplacés (21/12) ; `.nvmrc` pas fait (`engines` suffit)
- [x] Service worker généré pour la version construite (21/12) : liste hors ligne refaite à chaque construction et numéro de cache à empreinte, par un petit module maison (`vite.config.mjs`) plutôt que vite-plugin-pwa ; « Nouvelle version » et le reste : inchangés
- [x] Bascule de la publication sur la version construite (GitHub Actions, réglage Pages) — **faite le 21/12** (deuxième essai, après un retour en arrière : carte corrigée)
- [ ] Prettier (pas avant 1b) et TypeScript strict pour `src/` — **ESLint fait le 22/12** (`npm run lint`)
- [ ] Vitest ; l'ancienne suite `node:test` tourne toujours
- [ ] Playwright : fumée (2 démos × 6 pages × 3 tailles × 2 thèmes), axe avec liste des problèmes connus, 4 parcours démo, hors ligne sur la version construite
- [x] GitHub Actions : relecture du code (ESLint), tests, émulateur (deux modes), build, parcours dans Chrome (tel quel et construit), vitesse et qualité (Lighthouse) — complet le 22/12
- [x] Workflow de publication GitHub Pages prêt et activé (accord de Mohamed, bascule faite le 21/12 : `.github/workflows/publier.yml`)

### 1b — Store central et découpage d'`app.js` · **commencé le 23/12 (décision 0008)**
- [x] Base de l'appli sortie dans `js/appli/` (textes, état, dates, champs, trajets, budget, exports, cartes : 12 fichiers), sans boucle — en ligne le 23/12
- [x] Anciens tests gardés sans perte de cas (M10) — `tests/aides/lire-site.mjs`, 23/12
- [ ] `firebase-sync.js` ne lit plus `window.appData` directement (`setAppData` existe depuis le 23/12)
- [ ] Rendu découpé par page (`js/pages/`), registre d'actions par page — Budget, Réservations, Documents, Préparatifs, Itinéraire et les deux cartes en ligne le 23/12, vols et trajets le 26/12 ; infos, envies, votes et commentaires faits le 29/12
- [ ] Parité Playwright : interface identique

### 1c — Dates ISO, fuseaux et migration · `lot-1c-dates` · **phase 2 (à valider)**
- [x] Première étape, sans migration (22/12) : un vol, un trajet ou une réservation garde son année quand elle serait mal devinée (« 5 janv. 2028 ») ; imports compris ; aucune donnée existante réécrite
- [x] Itinéraire, préparation (22/12) : l'appli lit et modifie les deux formats de date, conversion testée sur des séjours inventés, interrupteur éteint (décision 0007)
- [ ] Itinéraire, activation : convertir les vrais séjours, un par un, avec copie de secours et accord de Mohamed
- [x] Fuseaux dans le temps restant et l'agenda (22/12) : mode « Aujourd'hui » et export `.ics` à l'heure réelle du lieu ; fuseau calculé avec la ville, rien d'ajouté aux séjours
- [ ] Modèle : `days` ISO, `day` + `time`, `timeZone` IANA ; affichage via `Intl` (M1)
- [x] Migration `schemaVersion` 1 → 2, pure, testée sur séjours inventés + cas limites (22/12)
- [x] Sauvegarde avant migration, comparaison avant d'enregistrer, retour arrière documenté (22/12) ; double écriture et empreinte remplacées par « lire les deux formats d'abord » (décision 0007)
- [ ] Avant d'activer : vérifier s'il existe des séjours d'autres personnes (nombre de comptes dans *Authentication*, sans ouvrir les séjours) — Mohamed ne le sait pas (06/12/2026)

### 1d — CSS unifié et icônes embarquées · `lot-1d-css` · **phase 1**
- [ ] `tokens.css` + composants de base
- [ ] Migration page par page avec captures comparées ; suppression de `styles.css`, `getready-shell.css`, `epure-force.css`, des `!important` et des 54 styles en ligne (M8)
- [ ] Icônes SVG embarquées, seulement celles utilisées (style Font Awesome conservé, sauf choix contraire), y compris celles posées par le CSS (F2)
- [ ] Contrastes AA (calendrier : jours hors du mois corrigés le 06/12/2026), ~~photos WebP, précache allégé (E3)~~ (fait le 19/12)

### 1e — Fenêtres `<dialog>` et fin des boîtes natives · `lot-1e-dialogues` · **phase 1**
- [x] Fenêtres `<dialog>` : les 28 fenêtres de l'appli (13 au départ), par `openModal` / `closeModal` (F1, 22/12)
- [x] `askConfirm()` / `askText()` à la place des 9 `prompt` / `confirm` / `alert` ; création de séjour par formulaire (M9)
- [x] Corrections axe faites en avance le 06/12/2026 (`98c5867`) : 55 champs reliés à leur étiquette, calendrier en groupe de boutons, noms accessibles, zones nommées (E4) — à recontrôler avec axe au lot 1a (Playwright)

### 1f — Résilience et finitions · `lot-1f-resilience` · **phase 2, sauf la vitesse et la meta description : phase 1**
- [x] Mode hors connexion complet de la coquille : modifications en attente visibles et nouvelle tentative (pastille, 21/12), écran « état du service » (22/12) (suite de E2)
- [x] Indicateur de synchronisation toujours visible — pastille d'état, 21/12 (ordinateur : toujours ; téléphone : dès que quelque chose n'est pas enregistré)
- [x] SDK Firebase via npm (13.4.0, allégé par `outils/firebase/fabriquer.mjs`, 22/12) ; CSP (F2) : faite le 20/12. Son cache local persistant : à évaluer avec le lot 1b, l'appli garde déjà ses propres copies
- [ ] Lighthouse mobile ≥ 90 partout, ≥ 95 accessibilité (E3, E4) — accessibilité 100 ; vitesse en ligne au 21/12 : démo 82-86, connexion 85-89 (local avec compression : 95-98 et 95) ; Firestore après connexion fait ; icônes réduites à celles utilisées faites le 21/12 (local : démo 95-98, connexion 95) ; piste restante : code découpé par page

## Lot 2 — Socle produit · à faire

- [x] (19/12, fusion contrôlée sans changer la structure) **Fin des écrasements entre collaborateurs** (C1, suite de l'atténuation du lot 0.5) : fiche `0002`, écritures par élément ou fusion contrôlée, tests à l'émulateur — accord de Mohamed (structure Firestore)
- [x] Règles Firestore testées à l'émulateur, validation des types et tailles, moindre privilège (M3, 20/12)
- [x] Vérification de l'adresse e-mail exigée pour accepter une invitation (M2, 20/12) : appli et règles en ligne le 20/12
- [ ] Premiers écrans en Vue 3 (îlots) selon 0001
- [x] Profil : prénom, devise par défaut, ville de départ (20/12, en ligne ; la langue viendra avec le lot « Langues »)
- [x] Assistant de création de séjour en 3 étapes (où et quand → avec qui → type), aussi au premier lancement (20/12, en ligne)
- [x] Modèles de séjour (week-end, famille, road trip, pro, événement, scolaire) qui pré-remplissent budget, préparatifs, carnet (20/12, en ligne)
- [x] « Mes séjours » complet (photo, progression, prochaine échéance, statut, archivage) (20/12, en ligne)
- [ ] Page d'accueil publique qui donne envie, création de compte sans friction
- [x] RGPD (20/12) : mentions légales, confidentialité, liste des services tiers, suppression d'un séjour et du compte

## Lot 3 — Cœur de l'expérience · à faire

- [x] Itinéraire interactif sur carte libre (MapLibre + OpenFreeMap / OpenStreetMap) : étapes, activités, « Placer sur la carte » (20/12, en ligne)
- [x] Déplacer une activité d'un jour à l'autre (glisser-déposer, et un bouton pour le clavier) (20/12, en ligne)
- [x] Temps de trajet estimés entre deux lieux : à pied, calculés sur l'appareil (20/12, en ligne)
- [x] Alertes du planning : même heure, trajet trop court, journée chargée (20/12, en ligne)
- [x] Heure de fin facultative d'une activité, pour signaler les vrais chevauchements (20/12, en ligne)
- [x] Fuseaux horaires visibles : heures locales, décalage, jour d'arrivée et durée réelle des vols et trajets (20/12, en ligne)
- [x] Mode « Aujourd'hui » (en ligne le 20/12) : prochain rendez-vous, trajet, billet à présenter, météo, adresse à montrer au taxi, boutons Itinéraire et Appeler, dépense en un geste
- [x] Hors ligne complet : tous les séjours gardés sur l'appareil et accessibles sans réseau, modifications envoyées au retour, conflits et indicateur existants ; choix documenté dans `docs/decisions/0003-hors-ligne.md` (20/12, en ligne)
- [x] Budget : plafonds et alertes, pour le séjour et par catégorie (20/12, en ligne)
- [x] Bilan des dépenses en CSV : montants convertis, totaux, catégories, soldes, qui doit quoi (20/12, en ligne)
- [x] Bilan du budget en PDF : bouton direct et rubrique Budget du carnet (20/12, en ligne)
- [ ] Budget avancé : taux datés avec source, remboursements minimisés
- [x] Documents de voyage avec dates d'expiration (20/12, en ligne)
- [x] Préparatifs intelligents (destination, saison, durée, type, météo estimée) (20/12, en ligne)
- [x] Remplacer le proxy tiers `allorigins` par une route du Worker (M5) et limiter le débit (M4) : en service le 20/12, avec l'accord de Mohamed

## Lot 4 — Groupe · à faire

- [x] Rôle lecteur (avec un compte) : inviter en « Seulement le voir », changer le rôle d'un membre, séjour en lecture seule ; règles n° 3 publiées et site en ligne le 21/12
- [x] Lien de partage en lecture seule sans compte : copie choisie (itinéraire, vols et trajets, préparatifs, budget), valable jusqu'à 30 jours après le séjour, mise à jour automatique ; règles n° 4 publiées et site en ligne le 21/12
- [x] Sondages de groupe avec votes : onglet « Votes » du Carnet (dates, destinations, activités…), un bulletin par compte, totaux seulement, égalité jamais tranchée à la place du groupe (20/12, en ligne)
- [x] Liste d'envies à glisser dans l'itinéraire : « Envies du groupe », placer (bouton) ou glisser sur une date, mettre au vote (en ligne le 21/12)
- [x] Commentaires et réactions sur les idées : bulle sur les envies et les votes (et sur l'activité née d'une envie placée), messages signés du prénom, 👍 « Je suis partant·e » (en ligne le 21/12)
- [ ] Historique des modifications (qui, quoi, quand), présence en temps réel

## Lot 5 — Effet waouh · à faire

- [x] Import d'une réservation en collant l'e-mail de confirmation (extraction locale, validation avant enregistrement) — fait le 22/12 : vol, train, hébergement, billet (`js/import-reservation.js`, « Ajouter » → « Coller un e-mail de réservation »)
- [x] Documents hors ligne : photo, image ou PDF joint à une réservation, un vol, un trajet ou une info (demande de Mohamed, 19/12 ; `js/pieces.js`), stocké dans l'appareil ; stockage en ligne et partage : voir `A-ACTIVER-PLUS-TARD.md`
- [x] Rappels sur l'accueil (« À ne pas oublier ») : document, réservation à faire, préparatifs, enregistrement en ligne, dépense à régler (20/12, en ligne)
- [x] Rappels du séjour sur le téléphone, avec consentement, même appli fermée : départ, vols, réservations à faire ; relais Cloudflare et site en ligne le 21/12
- [x] Notifications de l'activité du groupe (nouveau vote, commentaire sans son texte, envie, activité au planning), avec consentement ; canal du groupe ; relais et site en ligne le 21/12
- [x] Carnet de voyage imprimable / PDF (20/12, en ligne)
- [ ] Abonnement calendrier (flux ICS mis à jour)
- [x] Infos pratiques par destination (urgences, prises, monnaie, pourboires, décalage) avec sources datées, 25 pays (20/12, en ligne)
- [x] Dupliquer un séjour comme modèle (20/12, en ligne)
- [x] Après le voyage : bilan « qui doit quoi », souvenirs par journée (20/12, en ligne)

## Lot 6 — Lancement · à faire

- [ ] Langues : français, puis anglais, espagnol, arabe (`dir="rtl"`), formats via `Intl`
- [ ] Accessibilité avancée : taille du texte, contraste élevé, mode simplifié, test VoiceOver / NVDA
- [ ] Performance (budget Lighthouse en intégration continue), référencement
- [ ] Mesure d'audience sans cookies (ou avec consentement)
- [ ] Formulaire de retours utilisateurs
- [ ] Liste de contrôle avant lancement (vrais iPhone / Android, appli installée)

## Lot 7 — IA (désactivée tant qu'il n'y a pas de budget) · à faire

- [ ] Relais serveur (Worker) avec clé en secret, quotas
- [ ] Suggestions d'activités et import intelligent, toujours marqués « suggestion », jamais enregistrés sans validation
- [ ] Interrupteur désactivé par défaut ; activation décrite dans `A-ACTIVER-PLUS-TARD.md`

## Idées en plus (proposées pendant l'audit)

- Écran « état du service » dans Réglages (synchro, dernière sauvegarde, version de l'appli) pour aider au support.
- Sauvegarde automatique locale horodatée avant chaque import JSON ou migration (bouton « revenir à la version d'avant »).
