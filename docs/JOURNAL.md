# Carnet de bord — GetReady

> Entrée la plus récente en haut. Une entrée par session.
> Chaque entrée finit par la **PROCHAINE ÉTAPE** exacte : c'est là que reprend la session suivante.

---

## 06/12/2026 (3e session) — Accord sur 0001, point 0 Firebase, début du lot 0.5

**Branches :** `lot-0-memoire-audit` (réponses aux questions), puis `lot-0-5-correctifs`. **Outil :** Claude Code (appli de bureau Claude) ; Codex était ouvert sur le Mac mais n'a pas travaillé sur le projet pendant la session.

### Réponses de Mohamed aux 5 questions de 0001 (06/12/2026)

1. **Architecture : option A acceptée** (Vite + TypeScript au lot 1, puis Vue 3 écran par écran à partir du lot 2).
2. **Publication par GitHub Actions : décision reportée à la fin du lot 1a** (« je déciderai à la fin du 1a »). On prépare tout au lot 1a ; tant que la bascule n'est pas faite, le site publié doit continuer à marcher sans build.
3. **Migration des dates : principe accepté** (migration automatique dans le navigateur avec sauvegarde, anciens champs gardés ; données Firestore réelles seulement après son feu vert au lot 1c). Existe-t-il de vrais séjours d'autres personnes dans Firestore ? **Mohamed ne sait pas** : à vérifier avant le lot 1c (nombre de comptes dans *Authentication*, sans ouvrir le contenu des séjours). D'ici là, on fait comme s'il y en avait.
4. **Icônes : Font Awesome gardé** (hébergé dans le projet au lot 0.5, puis réduit aux icônes utilisées au lot 1d).
5. **Lot 0.5 : validé en entier**, y compris l'ajout d'un champ `revision` aux séjours dans Firestore.

Conséquence : `docs/decisions/0001-architecture.md` passe en « Acceptée » (bascule de publication à décider à la fin du 1a).

Autres accords donnés pendant la session :
- consultation de la console Firebase en **lecture seule** (règles publiées, index) ; toute modification reste soumise à un « oui » action par action ;
- téléchargements pour l'étape 1 du lot 0.5 : Java 21 (JRE Eclipse Temurin 21.0.13.1, 47,9 Mo, empreinte SHA-256 vérifiée, installé dans `~/Library/Java/JavaVirtualMachines` sans droits administrateur), émulateur Firestore (`cloud-firestore-emulator-v1.22.0.jar`, 137 Mo, via firebase-tools), paquets npm de test `firebase` 13.4.0 et `@firebase/rules-unit-testing` 6.0.0 (Apache-2.0, jamais chargés par le site).

*(Suite de l'entrée : point 0 Firebase et lot 0.5, complétée en fin de session.)*

---

## 06/12/2026 (suite) — Passage à Codex comme outil principal

**Branche :** `lot-0-memoire-audit`. **Outil :** Claude (appli de bureau), dossier GetReady connecté.

### Ce qui a été fait

**Côté utilisateur :** rien ne change sur le site (aucun fichier de code modifié).

**Côté projet :**
- Mohamed préfère continuer avec **Codex**. `AGENTS.md` devient le fichier d'instructions principal (Codex le lit automatiquement) ; `CLAUDE.md` l'importe (`@AGENTS.md`) pour garder les mêmes règles si Claude Code est réutilisé.
- `AGENTS.md` : ajout d'une section « Ton rôle » (reprise de la mission) et d'une section « Outils et environnement » (Codex en mode Local, navigateur intégré, VS Code pour suivre, pas de pilotage du Terminal).
- Garde-fou n° 2 adapté : Mohamed transfère lui-même sur GitHub (commits locaux seulement) ; la console Firebase peut être **consultée** par l'agent et **modifiée** uniquement pour une action prévue, testée, décrite à Mohamed et acceptée par un « oui » à chaque fois ; jamais de connexion à sa place.
- Nouveau `docs/MODE-EMPLOI-CODEX.md` : réglages à faire une fois, prompt de démarrage, prompt de reprise.
- `docs/A-ACTIVER-PLUS-TARD.md` : nouvelle section « Transférer le travail sur GitHub » (méthode Git conseillée, envoi manuel déconseillé) ; point 0 adapté à Codex.
- En-têtes d'archive des anciens prompts : renvoi vers `AGENTS.md`.

### Tests

Aucun code modifié ; `node --test tests/*.test.mjs` : 180 / 180.

### Décisions prises

- Codex = outil principal (choix de Mohamed). La mémoire reste dans le dépôt, commune à tous les outils.
- Transfert sur GitHub par Mohamed ; recommandation : après chaque lot validé, **au plus tard dès la fin du lot 0.5** (les correctifs de données n'agissent en ligne qu'une fois transférés).

### Non vérifié

- Que Codex charge bien `AGENTS.md` sur le Mac de Mohamed (à vérifier en début de première session).
- Disponibilité de l'utilisation de l'ordinateur de Codex en France (au lancement, elle était exclue de l'Espace économique européen) ; sinon, Mohamed fait lui-même les actions Firebase.

### PROCHAINE ÉTAPE

Première session **Codex** avec le prompt de démarrage de `docs/MODE-EMPLOI-CODEX.md` : poser les 5 questions de 0001 et noter les réponses, traiter le point 0 de `docs/A-ACTIVER-PLUS-TARD.md` (exemption d'index ; comparaison des règles, sans rien publier), puis, si le lot 0.5 est validé, créer `lot-0-5-correctifs` et commencer par son étape 1.

---

## 06/12/2026 — Lot 0 : mémoire et audit

**Branche :** `lot-0-memoire-audit` (créée depuis `main` = `8b1c543`, identique à `origin/main`).
**Outil :** Claude dans l'appli de bureau, dossier GetReady connecté (VS Code peut rester ouvert sur le même dossier).

### Plan de la session

1. Lire README, `docs/PROMPT-contexte-GetReady.md`, `docs/PROMPT-ameliorations-GetReady.md`, puis le code.
2. Créer les fichiers de mémoire (section 3 de la mission).
3. Audit : tests, puis site dans un vrai navigateur (Playwright) sur 6 pages × 3 tailles × clair/sombre × 2 démos, et les 13 fenêtres ; axe, Lighthouse ; relecture du code (sécurité, données, performance).
4. Proposer l'architecture cible (`docs/decisions/0001-architecture.md`) et détailler le lot 1.
5. Mettre à jour feuille de route et journal, commit, compte rendu. **Ne pas commencer le lot 1.**

### Ce qui a été fait

**Côté utilisateur :** rien ne change sur le site (aucun fichier de code modifié).

**Côté projet :**
- Création de `CLAUDE.md`, `AGENTS.md` (pour les autres agents, renvoie à `CLAUDE.md`), `docs/JOURNAL.md`, `docs/FEUILLE-DE-ROUTE.md`, `docs/decisions/0001-architecture.md`, `docs/A-ACTIVER-PLUS-TARD.md`, `docs/BTS/realisations.md`.
- `docs/PROMPT-contexte-GetReady.md` marqué « archivé » (remplacé par `CLAUDE.md`), `docs/PROMPT-ameliorations-GetReady.md` marqué « remplacé » (par la feuille de route). Le dossier `docs/` n'était pas encore suivi par Git : il est ajouté dans ce commit.
- Audit complet ci-dessous.

### Tests

- `node --test tests/*.test.mjs` : **180 / 180 réussis** (19 fichiers, ~0,5 s).
- La commande documentée `node --test tests/` **échoue** avec Node 22 (« MODULE_NOT_FOUND ») : il faut le motif `tests/*.test.mjs`. Corrigé dans `CLAUDE.md`.

### Vérifications navigateur effectuées

Playwright (Chrome headless), serveur local `python3 -m http.server`, accès Internet coupé hors localhost (limite de l'environnement d'audit), service worker désactivé.
- 72 combinaisons pages (6 pages × 375 / 768 / 1366 px × clair / sombre × New York / Lisbonne) : toutes s'affichent, **aucun débordement horizontal**, **aucune erreur JavaScript** de l'application.
- 13 fenêtres testées à 375 et 1366 px, clair et sombre (52 cas) : toutes s'ouvrent, le focus entre dans la fenêtre, **Échap ferme**, **Tab reste dans la fenêtre**, aucun débordement.
- axe-core sur chaque page et chaque fenêtre ; Lighthouse mobile sur `?demo=newyork`.
- Contrôle de la mise en page bureau (1080 / 1366 / 1920 px) : la barre latérale ne recouvre pas le contenu.
- Démarrage sans démo, Firebase injoignable : écran de connexion bloqué (voir E2).
- Site publié, dans le Chrome de Mohamed (lecture seule, rien modifié) : Firebase se charge, le compte est reconnu, Font Awesome et les taux de change fonctionnent, la démo New York n'affiche aucune erreur ni débordement ; deux erreurs Firestore sur la page du compte (voir E5).

### Audit — problèmes classés par gravité

Gravité : **C** critique (perte de données ou faille), **E** élevée (bloque un usage clé ou la « définition de fini »), **M** moyenne, **F** faible.

**Critique**
- **C1 — Écrasement entre collaborateurs.** Chaque sauvegarde réécrit tout le séjour (`setDoc` du document entier, `js/firebase-sync.js:681`). Un garde-fou existe : si une modification locale attend encore et qu'une version distante différente arrive, l'appli demande laquelle garder (`firebase-sync.js:1053-1058`). Mais quand deux sauvegardes se croisent (chacune part avant d'avoir reçu l'autre), la dernière arrivée efface l'autre sans avertissement. Le code ne fusionne pas. Atténuation proposée au lot 0.5 (transaction + numéro de révision), vraie correction au lot 2 (fiche 0002), avec tests à l'émulateur.
- **C2 — Perte silencieuse si Firebase refuse une écriture** (trouvée par la relecture indépendante, reproduite en simulation, à confirmer à l'émulateur). Firestore renvoie d'abord un « écho local » de l'écriture : l'appli le prend pour une confirmation et marque la modification comme synchronisée (`firebase-sync.js:1066`). Si le serveur refuse ensuite (règles publiées différentes, membre retiré, document > 1 Mio), l'erreur n'est pas affichée (le `catch` vers `:652` ne voit plus de modification en attente) et l'instantané d'annulation renvoyé par Firestore remplace la modification, `voyage_data` et la copie locale. Lien avec E5 : les règles publiées semblent différentes de celles du dépôt.

**Élevée**
- **E5 — En ligne, la liste des séjours ne se charge pas entièrement** (constaté sur le site publié, compte de Mohamed connecté, 06/12/2026 04:39). La console affiche deux erreurs :
  - `firebase-sync.js:788` « Lecture des séjours associés impossible » : la requête `collectionGroup('members')` filtrée sur `uid` exige un **index (exemption) de groupe de collections** qui n'existe pas dans le projet Firebase. Conséquence : les séjours partagés avec toi (invitations) n'apparaissent pas ;
  - `firebase-sync.js:817` « Lecture des séjours personnels impossible : Missing or insufficient permissions » sur `userTrips/{uid}/trips`. Le `firestore.rules` du dépôt autorise pourtant cette lecture au propriétaire : **les règles publiées dans Firebase ne correspondent probablement pas à celles du dépôt**. Conséquence : les séjours créés après le premier n'apparaissent pas.
  - Correction : exemption d'index à créer par Mohamed dans la console ; règles publiées à comparer avec celles du dépôt, puis à publier **seulement après les tests à l'émulateur du lot 0.5** (garde-fou n° 6, et E6 doit être corrigé avant). Voir `docs/A-ACTIVER-PLUS-TARD.md`, point 0. Le dépôt n'a pas de fichier `firestore.indexes.json` : à ajouter (avec accord) pour versionner l'index.
- **E6 — Une invitation à un séjour ouvre aussi le séjour historique du propriétaire** (relecture indépendante, constaté en lisant les règles, pas encore testé à l'émulateur). `hasValidInvite` (`firestore.rules:15-24`) ne vérifie pas `tripId` ; or c'est elle qui autorise l'ajout d'un membre au séjour historique `userTrips/{owner}/members/{uid}` (`:52-58`). Une personne invitée à n'importe quel séjour du propriétaire peut donc se donner lecture et écriture sur son séjour historique, et cet accès reste si elle est retirée de l'autre séjour. Correction : exiger que l'invitation vise ce séjour-là. À corriger avant toute publication des règles.
- **E7 — L'import d'une copie JSON écrase le séjour partagé en ligne, sans sauvegarde** (relecture indépendante, vérifié dans le code). Le message dit « remplacer le séjour enregistré dans ce navigateur » (`js/app.js:1216`), mais `saveToLocalStorage()` envoie aussi le séjour importé à Firebase (`js/app.js:781`), pour tous les membres. Aucune copie de l'ancien séjour n'est gardée.
- **E1 — Hors connexion, les icônes disparaissent.** Font Awesome vient d'un CDN (`index.html:17`) que le service worker ne met pas en cache (`sw.js:59`). Vérifié en coupant le CDN : les boutons qui n'ont qu'une icône (roue des Réglages, cases à cocher, actions) deviennent des ronds vides. Grave pour une appli de voyage utilisée sans réseau.
- **E2 — Firebase indisponible = appli verrouillée.** `js/firebase-sync.js:1305-1311` : si le SDK ne charge pas, l'écran de connexion reste affiché avec « l'accès reste verrouillé », même si le séjour est déjà dans le navigateur.
- **E3 — Performance mobile.** Lighthouse mobile local : performance **51** (FCP 6,5 s, LCP 10,8 s, TBT 340 ms). Causes : 611 Ko de CSS chargés en chaîne par `@import` (blocage estimé ~3 s), dont ~464 Ko inutilisés ; `app.js` 300 Ko non découpé ; 2,3 Mo de photos JPG en précache du service worker (`journey`, `lisbon`, `tokyo`, `coast`). Valeurs approximatives (CDN coupé), à remesurer en ligne.
- **E4 — Accessibilité.** Lighthouse accessibilité **87** (objectif 95). axe : 7 règles graves ou critiques :
  - mini-calendrier de l'accueil (`#dashboard-mini-calendar`, `role="grid"`) : rôles `grid` / `row` / `gridcell` mal imbriqués, jours hors du mois à 2,18:1 de contraste en clair (2,51:1 en sombre) ;
  - 25 champs sans étiquette liée dans 5 fenêtres : séjour (`#edit-trip-title`, `-start`, `-end`, `-type`, `-group`), vol (15 champs `#vol-*`), transport (`#transport-type`), préparatif (`#check-scope`, `#check-cat`), dépense (`#bud-cat`, `#bud-methode`) ;
  - boutons dont le nom accessible ne reprend pas le texte visible (`label-content-name-mismatch`) : activités de l'accueil, « Détails » annoncé « Ouvrir le budget », lien carte de l'étape, lignes de dépense, bouton « Auto » des Réglages ;
  - `aria-label` sur une `div` sans rôle (`#vol-lookup-results`).

**Moyenne**
- **M1 — Dates sans année ni fuseau.** `programme[].jours` et `activites[].date` sont en texte (« 23 déc. ») ; l'année est devinée par `resolveTripDate()`. Aucun fuseau horaire. Tri entre séjours et séjours de plus d'un an fragiles.
- **M2 — Invitations et e-mail non vérifié.** Les règles comparent l'e-mail de l'invitation à `request.auth.token.email` (`firestore.rules:21`, `:33`, `:114`) sans exiger `email_verified`, et l'appli n'envoie pas d'e-mail de vérification. Quelqu'un qui obtient le lien d'invitation pourrait créer un compte avec l'adresse de l'invité et rejoindre le séjour.
- **M3 — Règles Firestore sans validation des données** (types, tailles, champs autorisés) et **sans tests** à l'émulateur.
- **M4 — Relais de vols ouvert aux scripts.** Le Worker vérifie l'en-tête `Origin` (`flight-api/src/index.js:16`), qu'un script hors navigateur peut inventer ; aucune limite de débit : le quota RapidAPI peut être consommé par n'importe qui.
- **M5 — Proxy tiers `api.allorigins.win`** (`js/app.js:4842`) : les liens Google Maps courts collés par l'utilisateur passent par un service tiers non maîtrisé (vie privée, fiabilité).
- **M6 — Service worker.** Met en cache n'importe quelle réponse, même une erreur 404 ou 500 (`sw.js:68`, `:79`, pas de test `res.ok`). Précache `./js/app.js` alors que la page charge `js/app.js?v=130` : le précache ne sert pas pour ce fichier. Les versions sont incrémentées à la main.
- **M7 — `js/app.js` monolithique** : 5 738 lignes, ~314 déclarations au niveau du module, 70 `innerHTML` (échappement par `esc()` présent mais manuel), un seul séjour en mémoire.
- **M8 — CSS empilé** : 4 fichiers, une trentaine de blocs `:root`, 800 `!important`, 54 styles en ligne dans `index.html`.
- **M11 — Synchronisation bloquée ou faux conflits** (relecture indépendante, reproduit en simulation, à confirmer à l'émulateur) : `localPendingSave` (`firebase-sync.js:980`) n'est jamais remis à zéro, donc après la restauration d'un brouillon, chaque modification d'un autre membre affiche « Deux versions… » ; en saisie rapide, la résolution du `serverTimestamp` peut renvoyer une ancienne version et déclencher un faux conflit. Les simulations des tests actuels n'émettent ni écho local ni annulation, d'où C2 et M11 passés inaperçus.
- **M9 — 9 boîtes natives** `prompt` / `confirm` / `alert` (4 dans `app.js`, 5 dans `firebase-sync.js`), dont la création de séjour (`firebase-sync.js:918`).
- **M10 — Tests fragiles** : ils découpent `app.js` par son texte (un renommage casse un test sans bug).

**Faible**
- **F1 — Fenêtres en `div`.** Les 13 fenêtres sont des `div role="dialog" aria-modal="true"` (le chiffre « 44 » du PDF comptait aussi leurs sous-éléments). Bonne base vérifiée : focus, Échap et Tab fonctionnent. Passer à `<dialog>` apportera le fond inerte natif.
- **F2 — Dépendances externes sans garde-fou** : Font Awesome 6.4.0 sans `integrity` (SRI), SDK Firebase 10.12.2 (ancien), pas de Content-Security-Policy.
- **F3 —** « Taux indisponibles · connexion requise » s'affiche avec une **pastille verte** (couleur de succès pour une erreur) : `js/currency.js` demande bien du rouge, mais `css/epure-force.css:200` force le vert avec `!important`.
- **F4 — SEO** : pas de `meta description` (Lighthouse SEO 90).
- **F5 — Identifiants `Date.now()`** : collision possible si deux personnes ajoutent un élément à la même milliseconde.

**Points forts vérifiés :** échappement HTML systématique (`esc`, `safeUrl`), actions en liste blanche (pas de JS dans le HTML), clé RapidAPI uniquement côté Worker, aucun secret dans le dépôt (la clé `apiKey` Firebase est publique par nature), invitations à jeton aléatoire (`crypto.randomUUID`) et expirantes, démos indépendantes de Firebase, aucun débordement, fenêtres déjà utilisables au clavier, Lighthouse bonnes pratiques 96.

### Décisions prises

- Mémoire du projet dans le dépôt (`CLAUDE.md` + `docs/`), partagée par tous les outils ; `AGENTS.md` pour les agents qui ne lisent pas `CLAUDE.md`.
- Architecture cible **proposée** (pas encore validée) : `docs/decisions/0001-architecture.md` — Vite + TypeScript, migration progressive, puis Vue 3 écran par écran.
- Lot 1 découpé en 6 sous-lots (1a à 1f) dans la feuille de route : il était trop gros pour une seule branche.
- **Nouveau lot 0.5 proposé (correctifs urgents, sans build)** avant le lot 1 : C1 (atténuation), C2, E1, E2, E6, E7 protègent les données des vrais utilisateurs et ne doivent pas attendre des semaines de refonte. Détail dans 0001 et la feuille de route.

### Relecture indépendante

Un sous-agent qui n'avait pas écrit l'audit a vérifié les constats contre le code et relu 0001. Résultat :
- confirmés exacts : 13 fenêtres, 9 boîtes natives, 54 styles en ligne, `setDoc` (`:681`), verrouillage (`:1305-1311`), service worker (`:59`, `:68`, `:79`), Font Awesome (`index.html:17`), absence de `email_verified`, `allorigins` (`:4842`), 180 tests, structure Firestore, tailles des fichiers ;
- corrigés : formulation de C1 (un garde-fou existe), cause de F3, comptages de M8, liste des clés `localStorage` et des champs du séjour dans `CLAUDE.md` ;
- ajoutés : C2, E6, E7, M11 (vérifiés dans le code ; C2 et M11 restent à confirmer à l'émulateur) ;
- architecture : service worker à générer dès 1a (sinon le build casse le hors-ligne), Prettier à ne pas appliquer à `js/` avant 1b (tests textuels), port de dev fixé à 8000 (origines autorisées du Worker), copie des fichiers statiques par Vite, migration 1c robuste aux anciennes versions de l'appli, choix des icônes et de Dexie à reconsidérer. Tout est intégré dans 0001.

### Problèmes rencontrés

- `node --test tests/` ne marche pas avec Node 22 (voir Tests).
- Une branche `lot-0-memoire-audit` existait déjà sans commit (session précédente interrompue) : réutilisée.

### Non vérifié (à faire)

- Synchronisation, invitations, météo et Google Maps en conditions réelles (seuls le chargement de Firebase, le compte, les taux et les icônes ont été vus sur le site publié).
- Règles réellement publiées dans Firebase (seule la console permet de les lire) : à comparer avec `firestore.rules` (E5).
- Lighthouse sur le site en ligne (les valeurs locales sont approximatives).
- Lecteur d'écran réel (VoiceOver), vrais téléphones iPhone / Android, appli installée.
- Contenu réel de Firestore et des `localStorage` des utilisateurs (pour préparer la migration des dates).
- Comportement hors ligne réel du service worker (désactivé pendant l'audit).

### PROCHAINE ÉTAPE

0. **Mohamed (urgent, 0 €) :** point 0 de `docs/A-ACTIVER-PLUS-TARD.md` — créer l'exemption d'index `members.uid` et copier le texte des règles publiées dans la conversation pour comparaison. **Ne pas publier les règles du dépôt** avant le lot 0.5 (E6).
1. **Mohamed** lit `docs/decisions/0001-architecture.md` (section « Questions à valider ») et répond aux 5 questions.
2. Après accord : passer 0001 en « Acceptée », créer la branche `lot-0-5-correctifs` depuis `lot-0-memoire-audit` (ou depuis `main` si Mohamed a fusionné le lot 0), puis commencer par l'étape 1 du lot 0.5 dans `docs/FEUILLE-DE-ROUTE.md` (émulateur Firestore + tests qui reproduisent C2 et E6).
