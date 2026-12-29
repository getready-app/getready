# Notes du projet GetReady

> **À relire au début de chaque session, avant de commencer. À mettre à jour à la fin de chaque session** (demande de Mohamed du 17/12/2026).
> Ce fichier est le résumé. Le détail est dans `docs/JOURNAL.md` (une entrée par session), `docs/FEUILLE-DE-ROUTE.md` (cases à cocher) et `AGENTS.md` (règles de travail, garde-fous).
> Dernière mise à jour : 22/12/2026 (Hors connexion : reprise après une panne).

---

## 1. Le projet en bref

- **Origine :** en 2026, Mohamed prépare un voyage au Japon avec sa compagne et ne veut pas payer d'abonnement. Il crée sa propre appli, « Notre Voyage au Japon » / **Japan_Sync** (juillet 2026). « Sync » : les infos se synchronisent entre leurs téléphones.
- **Objectif aujourd'hui :** faire de **GetReady** une vraie appli de préparation de voyages, pour tout le monde et toutes les destinations (seul ou à plusieurs, week-end, famille, road trip…), simple, belle, fiable et accessible.
- **Deuxième objectif :** réussir le **BTS SIO option SLAM** (commencé en octobre 2026) avec ce projet. Mohamed doit comprendre et savoir expliquer chaque partie au jury.
- **Ce que fait l'appli :** séjours (dates, type, groupe), itinéraire jour par jour avec carte, préparatifs à cocher, budget partagé avec remboursements et devises, carnet (réservations, billets, vols, transports, infos utiles), comptes et partage par invitation. Elle s'installe sur le téléphone (PWA) et marche en partie sans réseau.
- **Démo sans compte :** `?demo=japon`, « Printemps au Japon », séjour **fictif** (Léa et Yanis, rien de réservé). `&reset=1` remet la démo à zéro.
- **Liens :** site https://getready-app.github.io/getready/ · dépôt https://github.com/getready-app/getready (branche `main`).
- **Source du contexte :** `../Fiche de Suivi/CONTEXTE COMPLET DU PROJET.pdf` (texte de Mohamed).

### Garde-fous principaux (détail : `AGENTS.md`)

- Budget 0 € : services gratuits, sans carte bancaire.
- **Aucune perte de données.** Aucune fonctionnalité supprimée sans un remplacement meilleur ; les démos marchent toujours ; une donnée de démo n'est jamais présentée comme réelle.
- Commits **locaux** seulement. **Pas d'envoi sur GitHub pour l'instant** (décision de Mohamed du 06/12/2026) ; c'est lui qui transfère.
- Pas de connexion aux comptes de Mohamed à sa place. Console Firebase : rien sans son « oui », à chaque action.
- Faille E6 corrigée : `firestore.rules` est en ligne depuis le 20/12. Toute publication demande un « oui » de Mohamed. Ne jamais lancer `npm audit fix --force`.
- **`~/Documents/GetReady 2.0` est un autre projet : ne pas s'en servir.**

## 2. Organisation en deux phases

**Décidé par Mohamed le 17/12/2026 :**
- **Phase 1 — design et fonctionnalités · validée par Mohamed le 19/12/2026.** Terminer complètement le design (mise en page, couleurs, typographie, cohérence entre les pages, affichage sur mobile) et faire marcher de bout en bout tous les écrans, boutons, formulaires et la navigation, **avec des données fictives en local à la place de Firebase**.
- **Phase 2 — sécurité, Firebase et back-end · en cours** (choix de Mohamed du 19/12 : avant les nouvelles fonctionnalités), branche `phase-2-securite`. Authentification, base de données, règles d'accès, synchronisation et tout ce qui va avec.

**Proposé le 17/12 et validé par Mohamed le même jour (« Oui, on commence ») :**
- La phase 1 porte sur l'appli **existante**. Les nouvelles fonctionnalités des lots 2 à 7 (assistant de création, modèles de séjour, carte interactive, mode « Aujourd'hui », groupe, IA…) et la modernisation technique (lots 1a sauf les tests Playwright, 1b, Vue 3) ne sont dans aucune phase : à décider à la fin de la phase 1. L'architecture choisie le 06/12 (option A) reste acceptée ; seul le moment est à choisir.
- Données fictives : validé « partir de la démo `?demo=japon` et la compléter », avec un vol fictif à la place du Worker. **Remplacé le 17/12 par la décision 0002, acceptée par Mohamed** (`docs/decisions/0002-donnees-fictives.md`) : un faux SDK Firebase servi par un petit serveur local (`npm run fictif`, http://127.0.0.1:8010), pour que le vrai code de connexion et de partage tourne sur une base fictive, sans changer `js/firebase-sync.js`.
- Migration des dates (lot 1c) : en phase 2 (elle touche aux données enregistrées). Autre choix possible : modèle, affichage et migration locale en phase 1, et seulement l'activation sur Firestore en phase 2.
- Une seule branche pour la phase 1 : `phase-1-design`, créée à partir de `lot-0-5-correctifs` (exception à « une branche par lot »). La phase 2 partira de la fin de la phase 1.

**Règle pendant la phase 1 :**
- On ne modifie pas ce qui lit ou écrit dans Firebase : dans `js/firebase-sync.js`, la connexion, la synchronisation, les séjours, les invitations et les membres ; `firestore.rules`, `firebase.json`, `.firebaserc` ; la console Firebase ; le Worker de vols (`flight-api/`) ; GitHub.
- On peut modifier les **textes, le HTML et le style** des écrans écrits dans `js/firebase-sync.js` (panneau Compte, Partager, formulaire de connexion, fenêtres), sans toucher à leur logique.
- Les parcours réels avec un compte doivent continuer de marcher comme aujourd'hui. On le vérifie avec `npm test`, et avec `npm run test:emulator` et `:eager` dès que `js/firebase-sync.js` est touché.

**Phase 1 finie quand :** chaque écran, bouton, formulaire et fenêtre marche avec les données fictives ; aucune erreur dans la console ; aucun débordement de 320 à 1920 px, en clair et en sombre ; axe sans problème sérieux ; Lighthouse mobile ≥ 90 et accessibilité ≥ 95 (point de départ, audit du 06/12 : vitesse 51, accessibilité 87) ; puis **validation par Mohamed**.

## 3. Où on en est

### Terminé

- **Appli existante** (juillet à novembre 2026) : toutes les pages (Accueil, Itinéraire, Préparatifs, Budget, Carnet, Réglages), comptes par e-mail, invitations, démo, PWA. Séjours multiples et invitation à un autre séjour : code fait, mais **bloqués en ligne** tant que les règles corrigées ne sont pas publiées (E5, phase 2).
- **Design** (25-26/11) : refonte épurée en 7 étapes, identité violette, accueil v2, navigation téléphone (5 onglets), iPhone (Dynamic Island).
- **Mémoire et audit** (lot 0, 06/12) : règles de travail, journal, feuille de route, audit complet classé par gravité, architecture cible acceptée (`docs/decisions/0001-architecture.md`).
- **Lot 0.5, étapes 1 et 2** (06/12) : émulateur Firebase et tests qui prouvent les bugs ; corrections C2, M11, M13 et constats D1 à D3. La suite du lot 0.5 est **en pause** jusqu'à la phase 2.
- **Démo unique « Printemps au Japon »**, fictive (06/12).
- **Design et accessibilité** (06/12) : 55 champs reliés à leur étiquette, noms lus corrects, calendrier, pastille des taux, écran d'attente pendant le chargement d'un séjour, itinéraire lisible sur téléphone.
- **Icônes hors connexion** (E1, 06/12) : Font Awesome dans `vendor/`.
- **Fiche de suivi BTS** remplie avec preuves (14/12) : 147 cases sur 312, dans `../Fiche de Suivi/Japan_Sync_Roadmap_BTS_SIO_SLAM.html`.

- **Fenêtres de l'appli (M9)** (17/12) : les 9 fenêtres du navigateur remplacées ; test M13 adapté, émulateur 70 sur 70 (5 « échecs attendus ») ; vérifiées dans le navigateur (téléphone, ordinateur, clair, sombre, clavier) ; relues par 3 agents puis corrigées (commits `5cff253` et `5ef013e`, 280 tests).
- **Inventaire de la phase 1** (17/12) : 12 écrans sur 35 et 24 actions non testables dans la démo ; trois façons de faire les données fictives comparées (`docs/decisions/0002-donnees-fictives.md`).
- **Mode « données fictives »** (17/12, décision 0002 acceptée par Mohamed) : `npm run fictif` ouvre le site sur http://127.0.0.1:8010 avec un faux Firebase local (comptes, séjours, invitations inventés). Le vrai code de connexion et de partage tourne sans changement. Mode d'emploi : `outils/donnees-fictives/LISEZMOI.md`. Démo publique : « Rechercher le vol » renvoie un exemple fictif, sans appel au service de vols. 405 tests, émulateur 81 sur 81.
- **Tour complet** (18/12) : 6 agents testeurs (une zone chacun) dans des Chrome invisibles, 5 tailles en clair et en sombre, clavier, accessibilité, console ; 1 agent a fusionné les doublons et revérifié chaque défaut grave. Résultat : `docs/phase-1/tour-complet.md`. Captures des défauts graves : `~/Documents/Moi/ProjetBTS/Captures tour phase 1 (18-12-2026)/`.
- **Défauts de données corrigés** (18/12) : T2 (retirer un participant avec « Annuler »), T3 (budget sans taux de change), T5 (dates et heures illisibles refusées), T6 (nouvelles dates d'une étape ou du séjour), T7 (séjour sans dates). Un agent par défaut, relecture par 2 agents, 7 reprises ; « Annuler » ne peut plus écrire dans un autre séjour. 472 tests ; `app.js?v=135`, `app.css?v=32`, service worker `v175`.
- **Champs obligatoires (T4)** (18/12) : « Enregistrer » montre chaque champ manquant, dans toutes les fenêtres (`reportFieldErrors` dans `js/app.js`, à réutiliser pour tout nouveau formulaire). 495 tests ; `app.js?v=136`, `app.css?v=33`, service worker `v176`.
- **Mode sombre lisible (T14)** (18/12) : plus de couleurs en dur dans ces blocs, seulement les jetons `--ep-*` (règle pour tout nouveau style) ; contraste mesuré sur toutes les pages, clair et sombre. 507 tests ; `app.js?v=137`, `app.css?v=34`, service worker `v177`.
- **Erreurs de connexion visibles (T15)** (18/12) : message juste sous le bouton, focus dans le champ à corriger. Dans `js/firebase-sync.js`, seul l'affichage a changé. 517 tests, émulateur 81 sur 81 ; `app.css?v=35`, service worker `v178`.
- **Réponses du partage visibles (T16)** (18/12) : messages près des boutons (`setShareStatus` dans `js/firebase-sync.js`, affichage seulement) ; lien d'invitation effacé au changement de séjour (T12, en partie). 526 tests, émulateur 81 sur 81 ; `app.css?v=36`, service worker `v179`.
- **Messages d'état en couleur (T17)** (19/12) : `data-state` `error`, `success` ou `pending` donne la couleur et l'icône ; à réutiliser pour tout nouveau message. 527 tests ; `app.css?v=37`, service worker `v180`.
- **Focus clavier (T18, T49)** (19/12) : `js/focus.js` garde la place de la personne après chaque nouvel affichage ; toute action passant par `data-action` en profite. Pour un affichage qui se refait tout seul, l'entourer de `keepFocus(...)`. 533 tests, émulateur 81 sur 81 ; `app.js?v=138`, service worker `v181`.
- **Ordre du clavier (T19)** (19/12) : le HTML suit l'ordre affiché ; ne plus déplacer un bloc avec `order` en CSS, le déplacer dans `index.html`. 536 tests, émulateur 81 sur 81 ; `app.js?v=139`, `app.css?v=38`, service worker `v182`.
- **Contour de focus (T20, T57)** (19/12) : toujours `var(--ep-focus)` (contour) ou `var(--ep-ring)` (champ), jamais une couleur translucide ; dans une liste avec `overflow: hidden`, contour à l'intérieur. 537 tests ; `app.css?v=39`, service worker `v183`.
- **Cartes de vol et de trajet (T21, T29)** (19/12) : ouvertes au clavier (titre en bouton, `aria-expanded`), corbeille à côté de la date. 542 tests ; `app.js?v=140`, `app.css?v=40`, service worker `v184`.
- **Prénoms annoncés (T22, T76)** (19/12) : `aria-pressed` et nom complet sur les puces d'une dépense, « Retirer Léa » sur les croix. 544 tests ; `app.js?v=141`, `app.css?v=41`, service worker `v185`.
- **Zones à toucher (T23, T30)** (19/12) : 44 px au moins sur écran tactile ; tout nouveau bouton est à ajouter à la dernière section de `css/epure.css`. 547 tests ; `app.js?v=142`, `app.css?v=42`, service worker `v186`.
- **Onglets du bas lisibles (T24)** (19/12) : 11 px au lieu de 8,3 px. Fin de la série accessibilité T14 à T24. 548 tests ; `app.css?v=43`, service worker `v187`.
- **« Mes séjours » à jour (T8)** (19/12) : la fiche du séjour ouvert suit ce qui est affiché (`refreshOpenTripEntry`). 552 tests ; `app.js?v=143`, service worker `v188`.
- **Affichage propre à l'appareil (T9, T63, T64)** (19/12) : mode et animations dans `getready_appearance` (navigateur), jamais dans le séjour ; la photo reste dans le séjour. 556 tests ; `app.js?v=144`, `app.css?v=44`, service worker `v189`.
- **Éléments cachés (T10)** (19/12) : `hidden` masque toujours, règle générale dans `css/epure-force.css` ; inutile d'ajouter une règle par élément. 558 tests ; `app.css?v=45`, service worker `v190`.
- **Compte sans séjour (T11)** (19/12) : `hasNoTrip()` et `renderNoTripState()` dans `js/app.js`, classe `has-no-trip` sur `body`. Un nouveau champ du séjour doit être ajouté à `isBlankTrip`, sinon une saisie pourrait être cachée. T66 : fond sombre unique. 563 tests ; `app.js?v=145`, `app.css?v=46`, service worker `v191`.
- **Titre du partage (T12)** (19/12) : `renderShareTitle()` dans `js/app.js`, appelé par `renderNoTripState()`. 567 tests ; `app.js?v=146`, `app.css?v=47`, service worker `v192`.
- **Rangée des jours (T13)** (19/12) : un texte masqué en `position: absolute` doit avoir un parent positionné dans la zone qui défile, sinon il élargit la page. 568 tests ; `app.css?v=48`, service worker `v193`.
- **Icônes centrées (T25)** (19/12) : Font Awesome est hors couche, donc une pastille `<i>` se centre avec `--fa-display: inline-grid` (liste en fin de `css/epure.css`). T55 fait aussi. 572 tests ; `app.css?v=49`, service worker `v194`.
- **Menu réduit (T26, T59)** (19/12) : marges et place du bouton dans `css/epure-force.css` (l'ancien style les fixe avec `!important`) ; nom du bouton dans `labelSidebarButton()`. 574 tests ; `app.js?v=147`, `app.css?v=50`, service worker `v195`.
- **Couleurs (T27)** (19/12) : toujours les jetons `--ep-*`, jamais de vert écrit en dur (test) ; en sombre, la base des champs et cartes est dans `css/epure-force.css` avec `:where()`. T114 ajouté (mineur). 578 tests ; `app.css?v=51`, service worker `v196`.
- **Date et heure (T28)** (19/12) : le champ natif est transparent sous un bouton de 44 px ; `openNativePicker` l'ouvre. Ne pas remettre de valeur visible dedans.
- **Listes (T90)** (19/12) : construire le HTML dans une variable, puis une seule écriture `innerHTML` ; un test interdit `innerHTML +=`.
- **Textes (T32)** (19/12) : jamais « Firebase », « Firestore » ni « cloud » à l'écran : dire « en ligne » ; un test le vérifie. Les messages de `js/firebase-sync.js` sont repris par la note de l'accueil.
- **Photo du séjour (T54)** (19/12) : `pendingTravelBackground` garde le choix jusqu'à « Enregistrer ».
- **Heures (T107)** (19/12) : trier avec `timeSortKey`, jamais en comparant le texte.
- **Formulaires (T41, T91)** (19/12) : une nouvelle fenêtre de formulaire a un `.modal-buttons` en dernier et un bouton `.btn-modal.save` : pied collant et touche Entrée marchent tout seuls.
- **Fenêtres (T74)** (19/12) : `lockPageBehindModal()` après tout changement de `.modal.active` ; jamais `active` à la main.
- **Import (19/12)** : `replaceShownTrip()` remplace tout le séjour affiché ; la version d'avant est sous la clé `<STORAGE_KEY>_before_import`, rattachée à son séjour.
- **Échelle du design (étape 8)** (19/12) : décrite en haut de `css/epure.css` et gardée par `tests/echelle-design.test.mjs` ; pas de taille ni de graisse écrite dans un `style="…"`.
- **Socle `css/base.css`** (19/12) : il remplace l'ancien style depuis le 19/12. Ne rien y ajouter : le design se règle dans `epure.css`. Pour en retirer une règle, la comparer dans Chrome avec un relevé témoin.
- **Essai sur téléphone** (19/12) : `npm run telephone`, chez soi seulement ; mode d'emploi dans `outils/donnees-fictives/LISEZMOI.md`.
- **iPhone (Safari)** (19/12) : se teste avec le simulateur Xcode, sur `http://localhost:8010/?fictif-compte=lea` (`npm run fictif`). Fermer le clavier avant de recharger, sinon Safari garde l'ancienne page. Clavier : `followKeyboard` dans `js/app.js` ; tests dans `tests/iphone-safari.test.mjs`. Téléphone couché essayé aussi (encoche, hauteur des fenêtres). Pas encore essayé : appli installée, hors ligne, VoiceOver.
- **Nom de l'accueil** (19/12) : « Accueil » partout (choix de Mohamed), jamais « Vue d'ensemble ».
- **Supprimer un vol ou un trajet** (19/12) : depuis sa fenêtre de modification (`deleteFromEditModal`, `EDIT_MODAL_DELETE`), jamais depuis la carte.
- **Photos et fichiers joints** (19/12) : `js/pieces.js`, dans l'appareil seulement (IndexedDB), par compte et par séjour ; jamais dans `appData`. Nouvelle carte : `piecesHtml` et `pieceMarkHtml` ; nouvelle fenêtre : `data-piece-editor` et `savePieceDraft`.
- **Photos légères** (19/12) : `images/travel/*.webp` pour l'accueil, `*-mini.webp` pour les vignettes ; les `.jpg` sont les originaux, jamais chargés.
- **Comme une application** (19/12) : pas de barre en haut sous 1080 px ; styles à la fin de `css/epure.css` (« Comme une application ») ; ouverture dans `js/pwa.js`. Pour essayer : `npm run fictif`, Safari, Partager, « Sur l'écran d'accueil ».
- **Appareil neuf (T39)** (19/12) : le séjour en ligne s'ouvre sans question si l'appareil ne contient que le séjour vide d'origine (`isUntouchedLocalTrip` dans `js/firebase-sync.js`, exception accordée par Mohamed pour cette seule correction). Tout nouveau champ du séjour s'ajoute dans `createEmptyTripData`, sinon la question revient. Émulateur 83 sur 83.
- **Photo de l'écran de connexion** (19/12) : le Fuji par défaut, une photo personnelle au choix (`js/photo-connexion.js`, IndexedDB `getready-apparence`), dans l'appareil seulement et commune à tous les comptes. Les images passent par `preparePhoto` de `js/pieces.js`.
- **Créer son séjour, séjour partagé supprimé (T1, T35)** (19/12) : branche `phase-2-securite`. `missingSharedTrip` dans `js/firebase-sync.js`, champ `missing` de l'événement `getready:trips`, écran d'attente `gone` (seul l'accueil reste utilisable). Émulateur 85 sur 85.
- **Rien ne défile sur les côtés** (19/12) : demande de Mohamed. Jamais de `overflow-x: auto` ni `scroll` : ce qui ne tient pas passe à la ligne (`tests/rangee-des-jours.test.mjs`). Un conteneur en `overflow-y: auto` a toujours `overflow-x: hidden`. Vérifier dans Safari : Chrome ne montre pas la largeur propre des champs date.
- **Règles d'accès (E6, M12)** (19/12) : corrigées dans `firestore.rules` et testées, en ligne depuis le 20/12. `tripInvites` : absence de `tripId` = séjour principal. Émulateur 86 sur 86.
- **Guide de publication des règles** (19/12) : `docs/PUBLIER-LES-REGLES.md`, **en attente de Mohamed**. Nouvelles règles compatibles avec le code du site en ligne. Émulateur 89 sur 89.
- **Modifications à plusieurs et hors connexion (C1, T36 à T38)** (19/12) : transaction et fusion dans `js/firebase-sync.js`, sans champ ajouté. **Toute nouvelle liste du séjour s'ajoute à `TRIP_LISTS`**, avec un `id` par élément ; sinon elle compte pour un seul bloc et la question revient plus souvent (jamais de perte). Émulateur 94 sur 94.
- **Invitations, membres et déconnexion (T34, T101 à T106)** (20/12) : `inviteNotice` et `signOutFromSettings` dans `js/firebase-sync.js` ; option `checkbox` de `askConfirm`. Toute nouvelle clé `localStorage` liée à un séjour et à un compte s'ajoute à `SIGN_OUT_KEYS`. **Tous les défauts du tour complet sont réglés.**
- **Protection des données (E7, F5, E2)** (20/12) : `keepReplacedTrip` (une copie par séjour, clé `voyage_data_before_import:…`), `newItemId()` pour tout nouvel élément (jamais `Date.now()`), `openFromDevice` quand le service ne répond pas. Émulateur 94 sur 94.
- **SDK Firebase hébergé avec le site** (20/12) : `vendor/firebase-10.12.2/` (ne jamais modifier à la main ; changement de version : voir son `LISEZMOI.md`). Précaché par `sw.js`, jamais servi en mode fictif.
- **Adresse e-mail confirmée (M2)** (20/12) : `isEmailConfirmed` et `recheckEmail` dans `js/firebase-sync.js`. Règles : `firestore.rules` (en ligne).
- **Contenu contrôlé par les règles (M3)** (20/12) : Contrôles marqués `// M3` dans `firestore.rules`. Nouveau champ dans un **document** Firestore (pas dans `data`) : l'ajouter aux listes `hasOnly`. Limites à garder égales à `ONLINE_LIMITS` (`js/firebase-sync.js`).
- **Protection dans le navigateur (F2)** (20/12) : Balise CSP dans `index.html`. Nouvelle adresse appelée par le code : l'ajouter à la liste. Petit script de la page modifié : mettre à jour son empreinte `sha256-…` (le test donne la bonne). Connexion : `initializeAuth`, jamais `getAuth`.
- **Suppression d'un séjour et d'un compte (RGPD)** (20/12) : `deleteOpenTrip`, `deleteAccount` et `eraseDocs` (toujours une transaction, jamais un lot) dans `js/firebase-sync.js` ; `forgetPieces` dans `js/pieces.js`. Nouvelle donnée liée à un séjour ou à un compte, en ligne ou sur l'appareil : l'effacer aussi ici.
- **Page de confidentialité (RGPD)** (20/12) : `confidentialite.html` et `css/confidentialite.css`. Nouveau service ou nouvelle donnée : mettre la page à jour. Avant la mise en ligne : `npm run avant-publication`.
- **Plafond de recherches de vols (M4)** (20/12) : `flight-api/src/quota.js`, réglages dans `flight-api/wrangler.toml`, tests dans `tests/relais-vols.test.mjs`. En service le 20/12. Message visible en mode fictif avec le vol ZZ4290.
- **Relais de vols essayé sur le moteur de Cloudflare** (20/12) : 16 sur 16 le 20/12 avec `wrangler` 4.176.0, installé hors du projet. Le relais peut être mis en service.
- **Liens Google Maps courts (M5)** (20/12) : `flight-api/src/map-link.js` et `resolveShortLink` (`js/app.js`), tests dans `tests/relais-liens.test.mjs`. Mode fictif : `https://maps.app.goo.gl/fictif-point` et `…/fictif-adresse`. En service le 20/12.
- **Mise en ligne** (20/12) : Ordre et vérifications dans `docs/AVANT-LA-MISE-EN-LIGNE.md`. Après tout changement du site : `npm run versions` (un seul numéro partout, testé par `tests/versions.test.mjs`).
- **Lieu de la base** (20/12) : `nam5` (États-Unis). Écrit sur la page de confidentialité.
- **Offre de vols** (20/12) : AeroDataBox Basic : 400 unités par mois, source obligatoire (`.flight-source`), usage non commercial seulement. `MAX_PER_MONTH = "180"`.
- **Coût d'une recherche de vol** (20/12) : 2 unités sur 400 par mois (30 demandes, 58 unités en novembre). Le mois de RapidAPI commence le 4.
- **Contact** (20/12) : Adresse publique sur `confidentialite.html`. Répondre à une demande sur des données en un mois au plus.
- **Vérifications** (20/12) : Depuis le 20/12, l'agent les fait lui-même (Chrome de Mohamed en lecture, console, simulateur). Une vraie donnée n'est modifiée qu'avec son accord, puis remise comme avant.
- **Relais en service** (20/12) : Depuis le 20/12/2026, avec plafonds et liens courts. L'ancien site l'utilise pour les vols ; les liens courts serviront avec le nouveau site.
- **Carte de l'itinéraire** (20/12) : Titre et carte suivent la même activité (`focusActivity`, `js/app.js`). Simulateur : le clavier met quelques secondes à sortir la première fois, ce n'est pas un défaut du site.
- **Prêt à publier** (20/12) : Étapes 1 à 4 de `docs/AVANT-LA-MISE-EN-LIGNE.md` terminées, contrôles verts. Relancer `npm test` et l'émulateur si le code change avant l'envoi.
- **Envoi sur GitHub** (20/12) : L'agent envoie les branches et ouvre les Pull Requests lui-même. Fusion dans `main` : un « oui » de Mohamed à chaque fois, car le site change pour tout le monde.
- **Site en ligne** (20/12) : Nouvelle version depuis le 20/12/2026 (`main` = `f388e8f`, `?v=180`). Retour en arrière : bouton *Revert* de la Pull Request n° 25, règles n° 1 en place.
- **Compte de test** (20/12) : Connecté dans le navigateur intégré de Claude, à garder pour l'invitation de l'étape 7, puis à supprimer. Adresse et mot de passe connus de Mohamed seul.
- **E-mail de confirmation** (20/12) : Page Firebase en deux temps : lien, puis « Terminer la validation » (libellé de Firebase en français, relu le 20/12). S'il change, corriger `js/firebase-sync.js`.
- **Règles n° 2 en ligne** (20/12) : Depuis le 20/12/2026, 13 h 31 : `firestore.rules`. Retour en arrière : `docs/firebase/regles-publiees-2026-12-20.rules`. Publier : accord de Mohamed à chaque fois.
- **Invitations vérifiées en vrai** (20/12) : Le 20/12/2026, avec les règles n° 2 : accepter, modifier à deux, quitter. Un invité ne voit que le séjour de son invitation.
- **Icône « G » gris dans le simulateur** (20/12) : Vient du simulateur (certificats refusés par `SafariViewService`), pas du site. Pour tester l'icône : servir le site depuis le Mac (`npm run fictif -- --avec-sw`).
- **Ouverture animée** (20/12) : Appli installée seulement (`display-mode: standalone`). Durée : 2,2 s dans `css/epure.css` (`opening-out`), au moins 2 s demandé par Mohamed (`tests/appli-installee.test.mjs`).
- **Mode « Aujourd'hui »** (20/12) : `js/aujourdhui.js` et `renderTodayMode` (`js/app.js`), tests `tests/aujourdhui.test.mjs`. Se voit avec le séjour fictif « Hiver à Montréal ». Utilise l'heure du téléphone.
- **Version en ligne** (26/12) : `main` = `477d424`, **version construite** publiée par GitHub Actions après vérification complète (tests, base simulée, 35 parcours sur les deux versions) (entrée `assets/index-C0froB7p.js`, cache `b23bb386dc772`, source `?v=316`, Firebase 13.4.0 allégé, fenêtres `<dialog>`, écran « État du service », import d'une réservation par e-mail, photo d'accueil moyenne sur téléphone, Firestore chargé seulement quand il sert, icônes réduites aux 104 utilisées, pastille d'état de la synchro) (21/12/2026), avec la carte du séjour. Règles en ligne : n° 4 (`firestore.rules`, lien de lecture sans compte, publiées le 21/12/2026).
- **Carte du séjour** (20/12) : `js/carte.js` et la section « CARTE DU SÉJOUR » de `js/app.js`, tests `tests/carte.test.mjs`, outil dans `vendor/maplibre-gl-6.20.0/`. Champ `position` (« lat,lng »). Se voit avec le séjour fictif « Hiver à Montréal ». En ligne depuis le 20/12.
- **Choix Planning / Carte** (20/12) : calculé par `renderTripMap`, appelé au début de `renderProgramme`. Contrôler la démo publique (`?demo=japon`) avant chaque mise en ligne : elle ne passe pas par `refreshAllUI` à l'ouverture.
- **Du planning à la carte** (20/12) : `showStageOnMap` (`js/app.js`). La carte Google du Carnet (`refreshMapEmbed`) ne reçoit son adresse que si elle est visible. En ligne depuis le 20/12.
- **Animations dans les contrôles** (20/12) : les parcours Chrome les coupent (`prefers-reduced-motion`). Pour une nouveauté animée, refaire un essai animations actives.
- **Contrôles après mise en ligne** (20/12) : démo publique avec et sans animations, puis séjour de Mohamed en lecture seule (empreinte, centre de la carte).
- **Déplacer une activité** (20/12) : `js/deplacement.js` (calcul et geste) et la section « DÉPLACER UNE ACTIVITÉ » de `js/app.js`, tests `tests/deplacement.test.mjs`. En ligne depuis le 20/12.
- **Réunir deux versions** (20/12) : une activité ne peut pas se retrouver dans deux étapes après une fusion : sinon, choix demandé (`mergeTripVersions`, test « C1 — activité déplacée par deux personnes »).
- **Durée à pied** (20/12) : `walkLabel` (`js/carte.js`), réglages mesurés sur 12 trajets en ville. En ligne depuis le 20/12.
- **Démo et positions** (20/12) : les 20 activités de la démo publique ne sont pas placées : la carte n'y montre que les étapes, et aucune durée à pied.
- **Alertes du planning** (20/12) : `js/alertes.js`, tests `tests/alertes.test.mjs`. En ligne depuis le 20/12.
- **Comparaison des fichiers en ligne** (20/12) : GitHub Pages peut répondre 503 juste après une mise en ligne : refaire la comparaison avant de conclure.
- **Carnet en PDF** (20/12) : `js/carnet-pdf.js`, section « CARNET EN PDF » de `js/app.js`, styles d'impression à la fin de `css/epure-force.css`, tests `tests/carnet-pdf.test.mjs`. Tout élément fixe ajouté au `body` doit être caché à l'impression. En ligne depuis le 20/12.
- **Essayer le carnet en PDF sans imprimer** (20/12) : remplacer `window.print` par une fonction vide dans la page, puis regarder `#trip-book`.
- **Modifier le vrai séjour** (20/12) : copie d'abord dans le navigateur de Mohamed, modification avec les fonctions du site, puis comparaison avec le serveur. Toujours avec son « oui ».
- **Heure de fin** (20/12) : champ `heureFin`, facultatif. `activityEndError`, `activityTimeLabel` (`js/app.js`), `js/alertes.js`, `js/aujourdhui.js`, tests `tests/heure-de-fin.test.mjs`. En ligne depuis le 20/12.
- **Essais de la démo en ligne** (20/12) : parcours `fin-demo`, `carnet-demo`, `alertes`, `deplacer-demo`, `pied-demo` et `enligne-carte`, avec `U=` l'adresse du site (dossier d'essais hors du projet).
- **Création guidée** (20/12) : `js/nouveau-sejour.js`, tests `tests/nouveau-sejour.test.mjs`, parcours `guide`. En ligne depuis le 20/12.
- **Création sur le vrai site** (20/12) : jamais essayée avec un vrai compte : elle créerait un vrai séjour. Seulement avec l'accord de Mohamed.
- **Plafonds du budget** (20/12) : champ `budgetLimits`. `js/plafonds.js`, section « PLAFONDS » de `js/app.js`, tests `tests/plafonds.test.mjs`, parcours `plafonds`. En ligne depuis le 20/12.
- **À essayer sur le vrai iPhone** (20/12) : carte, déplacement, durées à pied, alertes, carnet en PDF, heure de fin, création guidée, plafonds : en ligne le 20/12, essayés seulement dans Chrome et sur l'iPhone simulé.
- **Page « Mes séjours »** (20/12) : `js/mes-sejours.js`, section « PAGE « MES SÉJOURS » » de `js/app.js`, `window.getReadyTrips` dans `js/firebase-sync.js`, tests `tests/page-sejours.test.mjs`, parcours `sejours`. Sur la branche, pas en ligne.
- **Version 221 en ligne** (20/12) : « Mes séjours », archiver et dupliquer mis en ligne ; 832 tests.
- **Documents de voyage** (20/12) : `js/documents-voyage.js`, section « DOCUMENTS DE VOYAGE » de `js/app.js`, champ `travelDocuments`, tests `tests/documents-voyage.test.mjs`, parcours `documents` et `double` (double appui). Sur la branche, pas en ligne.
- **Version 227 en ligne** (20/12) : documents de voyage et double appui corrigé, mis en ligne ; 842 tests.
- **Préparatifs intelligents** (20/12) : `js/idees-preparatifs.js`, section « IDÉES POUR LA LISTE » de `js/app.js`, tests `tests/idees-preparatifs.test.mjs`, parcours `idees`. Sur la branche, pas en ligne.
- **Version 231 en ligne** (20/12) : idées adaptées au séjour dans Préparatifs, mises en ligne ; 849 tests.
- **Bilan du voyage et souvenirs** (20/12) : `js/bilan.js`, section « BILAN DU VOYAGE ET SOUVENIRS » de `js/app.js`, champ `souvenirs`, tests `tests/bilan.test.mjs`, parcours `bilan`. Sur la branche, pas en ligne.
- **Version 235 en ligne** (20/12) : bilan du voyage et souvenirs mis en ligne ; 856 tests. Vrai séjour à regarder dès que Chrome est relié.
- **Séjour réel contrôlé en version 235 ; quatre défauts d'affichage corrigés** (20/12) : bouton « Ajouter » entre 601 et 1079 px, espace de la carte du bilan, glissement du bilan rouvert. Sur la branche, pas en ligne.
- **Version 238 en ligne** (20/12) : quatre corrections d'affichage mises en ligne ; 857 tests. Vrai séjour contrôlé.
- **Pays du voyage** (20/12) : `js/pays.js`, section « PAYS DU VOYAGE » de `js/app.js`, champ `pays`, tests `tests/pays.test.mjs`, parcours `pays`. Numéro d'urgence : deux sources officielles au moins, jamais de mémoire. Sur la branche, pas en ligne.
- **Version 240 en ligne** (20/12) : « Pays du voyage » mis en ligne ; 864 tests. Vrai séjour contrôlé.
- **Modèles de séjour** (20/12) : `js/modeles-sejour.js`, `chooseTripModel` et `renderTripWizardExtras` dans `js/app.js`, tests `tests/modeles-sejour.test.mjs`, parcours `modeles`. Sur la branche, pas en ligne.
- **Version 242 en ligne** (20/12) : modèles de séjour mis en ligne ; 868 tests. Mohamed déconnecté dans Chrome, cause non trouvée : séjour en ligne à relire après sa reconnexion.
- **Compte de Mohamed supprimé** (20/12) : séjour en ligne absent ; copie complète seulement dans Chrome sur le Mac, à mettre à l'abri si Mohamed le veut.
- **Plus de vrai séjour à contrôler** (20/12) : compte supprimé volontairement par Mohamed ; les mises en ligne se contrôlent avec la démo et les données fictives. Copies locales : ne pas effacer sans sa demande.
- **Copies du vrai voyage effacées** (20/12) : plus aucune copie de travail sur le Mac ; reste l'historique public de GitHub, à décider.
- **Profil** (20/12) : `js/profil.js`, section « PROFIL » de `js/app.js`, tests `tests/profil.test.mjs`, parcours `profil`. Sur l'appareil seulement. Sur la branche, pas en ligne.
- **Version 245 en ligne** (20/12) : profil (prénom, devise, ville de départ) mis en ligne ; 872 tests.
- **Fuseaux horaires visibles** (20/12) : `js/fuseaux.js` : heures locales, décalage, jour d'arrivée et durée réelle des vols et trajets ; rien n'est deviné.
- **Fuseaux : temps restant et agenda** (22/12) : `appointmentZone` (`js/app.js`) et `sureZone` (`js/fuseaux.js`) : fuseau du lieu, sinon de l'étape, sauf si un vol prouve qu'on n'y est pas. Export `.ics` en heure universelle. Parcours `fuseaux` ; le parcours `aujourdhui` règle l'appareil à l'heure de Montréal.
- **Base de l'appli dans `js/appli/`** (23/12) : lot 1b, première partie (décision 0008). Une fonction citée dans `js/app.js` plus haut peut maintenant s'y trouver : la chercher par son nom. Un test qui lit `js/app.js` doit passer par `tests/aides/lire-site.mjs`. En ligne depuis le 23/12.
- **Page Budget dans `js/pages/budget.js`** (23/12) : ses boutons sont dans `BUDGET_ACTIONS` ; ce qu'elle demande à `app.js` passe par `js/appli/appels.js`. En ligne depuis le 23/12.
- **Réservations et Documents dans `js/pages/`** (23/12) : `reservations.js` et `documents.js`, comme le Budget. En ligne depuis le 23/12.
- **Préparatifs dans `js/pages/preparatifs.js`** (23/12) : listes, filtres et idées ; parcours `preparatifs`. Une fonction donnée à `brancher` doit être une `function` (pas une constante), sinon l'appli ne démarre pas. En ligne depuis le 23/12.
- **Les deux cartes dans `js/pages/carte-sejour.js` et `js/pages/adresses.js`** (23/12) ; parcours `cartes`. Compteur des anciennes catégories de préparatifs corrigé. En ligne depuis le 23/12.
- **Itinéraire dans `js/pages/itineraire.js`** (23/12) ; parcours `planning`. Le reste de l'appli choisit la journée affichée par `showItineraryDay`, jamais en écrivant dans l'état de la page. « Réduire les animations » : transitions à 0 s et non 0,01 ms (`css/base.css`), sinon la page reste cachée une image à l'ouverture. En ligne depuis le 23/12.
- **Vols et trajets dans `js/pages/vols-trajets.js`, import d'un e-mail dans `js/pages/import-email.js`** (26/12) ; parcours `vols-trajets`. En ligne depuis le 26/12.
- **Fin du Carnet dans `js/pages/`** (29/12) : `infos.js`, `fil-commentaires.js`, `votes-groupe.js`, `liste-envies.js` ; parcours `infos`. Pas encore en ligne.
- **Version 249 en ligne** (20/12) : fuseaux horaires des vols et trajets mis en ligne ; 877 tests.
- **Bilan des dépenses en CSV** (20/12) : l'export CSV du budget contient le bilan complet (totaux, catégories, soldes, qui doit quoi), mêmes chiffres que la page.
- **Version 251 en ligne** (20/12) : bilan des dépenses en CSV mis en ligne ; 881 tests.
- **Bilan en PDF** (20/12) : bilan du budget en PDF (bouton direct et rubrique Budget du carnet), mêmes chiffres que la page.
- **Version 252 en ligne** (20/12) : bilan du budget en PDF mis en ligne ; 883 tests.
- **Rappels avant le départ** (20/12) : bloc « À ne pas oublier » sur l'accueil (`js/rappels.js`), calculé sur l'appareil.
- **Version 253 en ligne** (20/12) : rappels sur l'accueil mis en ligne ; 890 tests.
- **Hors ligne complet** (20/12) : tous les séjours gardés sur l'appareil et accessibles sans réseau ; décision 0003.
- **Version 254 en ligne** (20/12) : hors ligne complet mis en ligne ; 895 tests.
- **Votes en groupe** (20/12) : onglet « Votes » du Carnet, un bulletin par compte, totaux seulement.
- **Version 258 en ligne** (20/12) : votes du groupe mis en ligne ; 902 tests.
- **Liste d'envies** (20/12) : section « Envies du groupe » de l'itinéraire, placer ou glisser dans une journée, mettre au vote.
- **Version 265 en ligne** (21/12) : liste d'envies mise en ligne ; 907 tests.
- **Essai sur l'iPhone simulé** (21/12) : envies au doigt, vote à deux comptes, hors ligne sur deux séjours : tout marche (comptes inventés).
- **Commentaires** (21/12) : bulle 💬 et 👍 sur les envies et les votes, messages signés du prénom ; 915 tests.
- **Version 268 en ligne** (21/12) : « Commentaires » mis en ligne avec l'accord de Mohamed ; 915 tests.
- **Rôle lecteur** (21/12) : inviter en « Seulement le voir », changer un rôle, lecture seule ; règles n° 3 prêtes, pas publiées ; 925 tests.
- **Règles n° 3 publiées** (21/12) : rôle lecteur, avec l'accord de Mohamed ; règles en ligne relues identiques ; site pas encore en ligne.
- **Version 271 en ligne** (21/12) : « Rôle lecteur » mis en ligne avec l'accord de Mohamed ; 925 tests.
- **Lien de lecture sans compte** (21/12) : copie choisie, mise à jour automatique, 30 jours après le séjour ; règles n° 4 prêtes, pas publiées ; 932 tests.
- **Règles n° 4 publiées** (21/12) : lien de lecture sans compte, avec l'accord de Mohamed ; règles en ligne relues identiques ; site pas encore en ligne.
- **Version 276 en ligne** (21/12) : « Lien de lecture sans compte » mis en ligne avec l'accord de Mohamed ; 932 tests.
- **Rappels sur le téléphone** (21/12) : relais Cloudflare (chiffrement vérifié avec la RFC 8291) et bloc Réglages ; pas encore en service ; 951 tests.
- **Relais des rappels en service** (21/12) : clés créées (privée chez Cloudflare seulement), envoi toutes les 15 minutes ; site pas encore en ligne.
- **Version 280 en ligne** (21/12) : « Rappels du séjour sur le téléphone » mis en ligne avec l'accord de Mohamed ; 951 tests.
- **Activité du groupe** (21/12) : vote, commentaire sans son texte, envie, activité au planning, par un canal du groupe ; relais et site pas encore à jour.
- **Relais du groupe en service** (21/12) : mêmes clés ; vols, liens, rappels et message de groupe vérifiés en ligne ; site pas encore en ligne.
- **Version 282 en ligne** (21/12) : « Activité du groupe » mise en ligne avec l'accord de Mohamed ; 956 tests.
- **Essai sur Android** (21/12) : Chrome Android simulé : pages, glisser au doigt, mode avion, installable ; première vraie notification de bout en bout reçue.
- **Glisser plus facile** (21/12) : barre des journées en bas pendant le geste ; essayée au doigt sur Android simulé ; 957 tests.
- **Version 284 en ligne** (21/12) : « Glisser plus facile » mis en ligne avec l'accord de Mohamed ; 957 tests.
- **Clé Firebase restreinte** (21/12) : aux sites du projet, avec l'accord de Mohamed ; site accepté, autres sites refusés.
- **Index Firestore** (21/12) : versionné dans le projet, identique à l'index en ligne ; rien publié.
- **Mesure accessibilité** (21/12) : Lighthouse : accessibilité 100 partout ; axe : 3 petits défauts, aucun de contraste.
- **Défauts axe corrigés** (21/12) : nouvelle mesure axe : 0 défaut ; 962 tests.
- **Version 285 en ligne** (21/12) : corrections d'accessibilité (0 défaut axe) mises en ligne avec l'accord de Mohamed ; 962 tests.
- **Vite, étape 1** (21/12) : version construite vérifiée par les 21 parcours ; site publié inchangé ; 966 tests.
- **Vite, étape 2 préparée** (21/12) : automatisation de publication écrite, passage et retour essayés ; rien de basculé.
- **Bascule Vite : retour en arrière** (21/12) : carte cassée en ligne 15 minutes, retour en arrière, cause corrigée ; bascule à refaire avec accord.
- **Bascule Vite faite** (21/12) : version construite en ligne par GitHub Actions, carte vérifiée.
- **Vitesse sur téléphone** (21/12) : photo moyenne et police non préchargée ; démo 92-98, connexion 91 en local ; à mettre en ligne.
- **Vitesse sur téléphone en ligne** (21/12) : démo 81, connexion 85-88 sur téléphone en ligne ; tout vérifié.
- **Firestore après connexion** (21/12) : page de connexion 109 Ko plus légère ; 46 parcours passés.
- **Firestore après connexion en ligne** (21/12) : connexion au téléphone 89-90 en ligne ; tout vérifié sauf une vraie connexion.
- **Icônes réduites** (21/12) : 101 icônes sur 2 452 ; 160-180 Ko de moins par page ; à mettre en ligne.
- **Icônes réduites en ligne** (21/12) : 160-180 Ko de moins par page ; tout vérifié.
- **Pastille d'état de la synchro** (21/12) : faite et vérifiée (82 contrôles, tous les parcours) ; à mettre en ligne.
- **Pastille d'état en ligne** (21/12) : en ligne et vérifiée ; essai avec un vrai compte à faire par Mohamed.
- **Vérification automatique** (21/12) : base simulée et 23 parcours sur GitHub, tout au vert ; fusion à faire avec accord.
- **Vérification automatique active** (21/12) : publication seulement si tout passe ; site inchangé et vérifié.
- **Vérification obligatoire** (22/12) : main protégée par les quatre vérifications.
- **Import d'une réservation par e-mail** (22/12) : fait et vérifié (48 parcours) ; mise en ligne avec accord.
- **Publication bloquée puis essai corrigé** (22/12) : un essai mesurait une image trop tôt ; site inchangé.
- **Import par e-mail en ligne** (22/12) : en ligne et vérifié ; essai avec de vrais e-mails à faire par Mohamed.
- **Import : billets bilingues et année** (22/12) : corrigé et vérifié, pas encore en ligne ; e-mail Trip.com à essayer.
- **Import : date d'envoi jamais prise pour celle du voyage** (22/12) : vrai mail et vrais billets Trip.com bien lus ; mise en ligne avec accord.
- **Import corrigé en ligne** (22/12) : vrai mail et vrais billets Trip.com lus ; tout vérifié.
- **État du service** (22/12) : écran fait et vérifié ; mise en ligne avec accord.
- **État du service en ligne** (22/12) : tout vérifié ; suite : style du code et vitesse sur GitHub.
- **Relecture du code et vitesse sur GitHub** (22/12) : ESLint à zéro, Lighthouse avec planchers ; mise en ligne avec accord.
- **Relecture du code et vitesse actives** (22/12) : avant chaque publication ; site vérifié.
- **Vitesse obligatoire** (22/12) : main protégée par cinq vérifications.
- **Fenêtres <dialog>** (22/12) : 28 fenêtres modernisées, même apparence ; mise en ligne avec accord.
- **Fenêtres <dialog> : iPhone simulé** (22/12) : vérifiées dans Safari ; geste « retour » d'Android pas essayé.
- **Fenêtres <dialog> en ligne** (22/12) : 28 fenêtres, tout vérifié ; geste « retour » d'Android à essayer.
- **Firebase 13.4.0 par npm** (22/12) : 50 Ko de moins, personne déconnecté ; mise en ligne avec accord.
- **Firebase 13.4.0 en ligne** (22/12) : tout vérifié ; vraie connexion sur téléphone à faire par Mohamed.
- **Historique public nettoyé** (22/12) : site identique ; anciens numéros de version périmés.
- **Année des réservations** (22/12) : écrite quand elle serait mal devinée ; itinéraire à faire avec la migration.
- **Hors connexion** (22/12) : installation retentée après une panne de réseau.

### En cours

- **Corriger les défauts du tour complet** (étape 6) : liste à cocher dans `docs/phase-1/tour-complet.md` (106 défauts : 1 bloquant, 38 importants, 67 mineurs ; 93 en phase 1, 13 en phase 2). 114 défauts depuis le 18/12 (T107 à T114 vus pendant les corrections). **Faits : T2 à T33, T39 à T100, T107 à T114.** Plus rien en phase 1 (T47 clos par décision : le Fuji reste, photo au choix). Le reste de la liste est en phase 2 : plus rien : T1 et T34 à T38 (19 et 20/12), T101 à T106 (20/12) sont faits.

### À faire — phase 1 (dans l'ordre)

1. ~~Finir M9~~ (fait le 17/12).
2. ~~Environnement local de test avec données fictives~~ (fait le 17/12 : `npm run fictif`, décision 0002).
3. Décisions de Mohamed : ~~valider le découpage~~ (fait) ; façon de faire les données fictives (0002) ; ~~nom de l'accueil~~ (« Accueil » partout, fait le 19/12) ; ~~vitesse sur téléphone~~ (photos en WebP, fait le 19/12).
4. Premiers tests dans un vrai navigateur (Playwright : parcours et captures). **Téléchargement à faire accepter par Mohamed** (fichiers, source et taille annoncés avant).
5. ~~Tour complet de l'appli~~ (fait le 18/12 : `docs/phase-1/tour-complet.md`).
6. Corriger ces défauts un par un, chacun avec un test, en cochant `docs/phase-1/tour-complet.md`. Le tour n'a pas couvert : axe, Lighthouse, vrais téléphones, vrais lecteurs d'écran, vrai service worker (voir la fin du fichier).
7. ~~Passer les 13 autres fenêtres en `<dialog>` (F1)~~ : le but est atteint le 19/12 avec `inert` (T74), sans les réécrire ; à confirmer avec Mohamed.
8. ~~Design unifié : une seule échelle, ancien style remplacé par `css/base.css`~~ (19/12). Reste du lot 1d : réduire Font Awesome aux icônes utilisées.
9. ~~Copie automatique avant l'import d'un fichier, avec « Revenir à cette version »~~ (fait le 19/12 : `keepTripBeforeImport`, `restoreTripBeforeImport`).
10. Nouvelle mesure de l'accessibilité et de la vitesse (axe, Lighthouse) : téléchargement à faire accepter par Mohamed. Description de la page (F4) : faite le 19/12.
11. Essai sur de vrais téléphones (iPhone, Android), appli installée.
12. ~~Validation de la phase 1 par Mohamed~~ (« Oui, je valide », 19/12). **Pas fait au moment de la validation, à reprendre plus tard :** mesures axe et Lighthouse, parcours Playwright (téléchargements à faire accepter par Mohamed), essai sur de vrais téléphones, icônes Font Awesome réduites à celles utilisées.

### À faire — phase 2

1. Règles d'accès : faille E6, M12, test avec un visiteur sans compte ; puis **1re publication des règles par Mohamed** (répare E5 en ligne) ; `firestore.indexes.json`.
2. ~~C1 : deux personnes qui modifient en même temps~~ (fait le 19/12 : transaction et fusion, sans champ `revision`). Identifiants uniques (F5) : fait le 20/12.
3. ~~E2 (appli utilisable si Firebase ne répond pas)~~ (fait le 20/12). SDK hébergé avec le site : fait le 20/12. Reste du lot 1f : indicateur de synchronisation, écran « état du service ».
4. ~~E7 pour un séjour partagé~~ (fait le 20/12 : la version qui n'est pas choisie est gardée).
5. Dates fiables : dates ISO et fuseaux, migration (lot 1c ; principe accepté le 06/12, accord de Mohamed à demander avant de toucher aux vraies données) ; ~~ancienne démo « Lisbonne » dans d'autres navigateurs (M14)~~ (faite le 22/12).
6. Sécurité du lot 2 : ~~validation des données (M3), e-mail vérifié (M2)~~ (appli et règles prêtes le 20/12), **2e publication des règles** seulement quand la version qui envoie l'e-mail de vérification est en ligne ; ~~RGPD~~ (suppression et page de confidentialité faites le 20/12) ; ~~Worker de vols (M4, M5)~~ (en service le 20/12) ; clé Firebase restreinte ; SDK Firebase par npm ; ~~CSP~~ (faite le 20/12).
7. Envoi sur GitHub et publication (Mohamed). Proposer à Mohamed d'effacer ou non son vrai voyage de l'historique public (c'est lui qui agit sur GitHub).

### À faire — BTS (en dehors des deux phases)

- Documents manquants : MVP, 3 profils d'utilisateurs, cahier des charges, schéma d'architecture, matrice de tests, guide utilisateur.
- README : dire comment l'IA a été utilisée (le README de juillet le disait, plus l'actuel) et ajouter des captures.
- Fiche de suivi : Mohamed décoche ce qu'il ne sait pas encore expliquer.

## 4. Pour reprendre une session

- Dossier : `~/Documents/Moi/ProjetBTS/GetReady` (déplacé en décembre 2026 ; avant : `~/Documents/YnovCampus/ProjetBTS/`, chemin encore cité dans d'anciennes entrées du journal).
- Branche actuelle : `phase-2-securite` (créée le 19/12 à partir de la fin de `phase-1-design`, qui ne reçoit plus de commits). `main` = `477d424` = version en ligne, construite par GitHub Actions (23/12/2026).
- **Mode données fictives (phase 1)** : `npm run fictif`, puis http://127.0.0.1:8010 (comptes et mot de passe de test dans `outils/donnees-fictives/LISEZMOI.md`). Remise à zéro : http://127.0.0.1:8010/__fictif/reinitialiser.
- Lancer le site normal : `python3 -m http.server 8000`, puis http://localhost:8000/?demo=japon. Garder le port 8000 (autorisé par le Worker de vols). Pour repartir d'un cache neuf, prendre un autre port, par exemple 8001.
- **Piège du cache :** après une modification du site, lancer `npm run versions` : un seul numéro `?v=` sur tous les scripts et styles.
- Tests : `npm test` (1047 tests) ; `npm run test:emulator` et `npm run test:emulator:eager` (94 tests chacun, Java 21 requis).
- Hors du dépôt, dans `~/Documents/Moi/ProjetBTS/` : le PDF de mission, le dossier `Fiche de Suivi/` (fiche BTS et PDF de contexte).

## 5. Choix validés, et pourquoi

| Choix | Pourquoi | Quand |
|---|---|---|
| Faire évoluer le site existant pas à pas, sans tout réécrire | Le site reste utilisable à chaque étape, aucun risque pour les données | 06/12 (0001) |
| Architecture cible : Vite + TypeScript, puis Vue 3 écran par écran (option A) | Migration progressive, proche du HTML, documentation en français, utile pour le BTS et l'emploi | 06/12, accord de Mohamed |
| Publication par GitHub Actions : décision reportée à la fin du lot 1a | Le site doit marcher sans build tant que ce n'est pas basculé | 06/12 |
| Migration des dates : automatique dans le navigateur, sauvegarde avant, anciens champs gardés ; vraies données Firestore seulement avec le feu vert de Mohamed ; on fait comme si d'autres personnes avaient des séjours | Aucune perte de données, retour en arrière possible, une ancienne version de l'appli continue de marcher | 06/12, accord de Mohamed |
| Firebase (comptes + base) et GitHub Pages gardés | Gratuits, déjà en place | 06/12 |
| Font Awesome gardé, hébergé dans le projet (puis réduit aux icônes utilisées) | Même rendu ; les icônes marchent sans réseau | 06/12 |
| Une seule démo, **fictive, inspirée du voyage au Japon** | Une donnée de démo n'est jamais présentée comme réelle ; pas de prénoms réels | 06/12, choix de Mohamed |
| Fenêtres de l'appli à la place de celles du navigateur | Même style partout, lisibles au clavier et par les lecteurs d'écran | 06/12, choix de Mohamed |
| Pas d'envoi sur GitHub pour l'instant (levé le 20/12 : l'agent envoie, fusion après un « oui ») | Décisions de Mohamed | 06/12, 20/12 |
| Principe des deux phases : design et fonctionnalités d'abord, Firebase ensuite | Finir et valider ce qui se voit avant la partie sécurité | 17/12, décision de Mohamed (le classement des tâches reste à valider) |
| Codex comme outil principal ; règles dans `AGENTS.md`, que `CLAUDE.md` importe (Claude Code s'en sert aussi) ; jamais deux outils en même temps sur la même branche | Mêmes règles pour tous les outils, pas de modifications qui se marchent dessus | 06/12, choix de Mohamed |
| Style : épuré façon Apple, identité violette, téléphone d'abord, tutoiement, casse de phrase, couleur réservée aux icônes et à l'accent | Simple et accessible à tous | novembre 2026 |
| Supprimer = immédiat, avec un bandeau « Annuler » de 7 s, sans fenêtre de confirmation | Pardonner les erreurs sans ralentir | novembre 2026 |
| Code : aucun JavaScript dans le HTML (chaque bouton passe par `data-action`, et chaque nouvelle action est ajoutée à la liste `ACTIONS` d'`app.js`, sinon le bouton ne fait rien) ; textes affichés avec `esc()`, liens avec `safeUrl()` ; nouveaux styles dans `epure.css` ; tout nouveau fichier ajouté au précache de `sw.js` | Pas de code injecté possible ; l'appli marche hors connexion | juillet à décembre 2026 |
| Synchronisation : seule la réponse du serveur confirme ; comparaison des versions avec les champs triés | Corrige les pertes silencieuses (C2) et les faux conflits (M11) | 06/12 |
| Tests : `node:test` sans dépendance ; émulateur Firebase pour le réel ; un test qui prouve chaque bug avant sa correction | On prouve qu'un bug existe, puis qu'il est corrigé | `node:test` depuis le 14/11 ; émulateur et tests de preuve le 06/12 |
| Mémoire écrite dans le dépôt (ces notes, journal, feuille de route) | Une IA oublie d'une session à l'autre | 06/12 ; ces notes le 17/12 |
| Séjour sans dates : une date sans année prend sa prochaine occurrence, mais une date passée depuis 30 jours au plus reste dans l'année en cours (`RECENT_PAST_DAYS = 30` dans `js/app.js`) | Une appli de préparation regarde vers l'avenir ; la marge garde dans l'ordre les journées d'un séjour en cours. La vraie solution reste les dates avec année (lot 1c, phase 2) | 18/12 (T7, validé par Mohamed) |

## 6. Structure des fichiers

| Fichier ou dossier | Rôle |
|---|---|
| `index.html` (~1 160 lignes) | Toutes les pages, la navigation, l'écran de connexion et 13 fenêtres |
| `js/appli/*.js` | Base de l'appli : séjour ouvert (`appData`), dates, calculs du budget, exports, démo (décision 0008) |
| `js/pages/*.js` | Une page par fichier, avec ses boutons : Budget, Réservations, Documents, Préparatifs, Itinéraire, carte du séjour, adresses, vols et trajets, import d'un e-mail, infos, envies, votes, commentaires |
| `js/app.js` (4 091 lignes) | Affichage de chaque page et actions des boutons |
| `js/firebase-sync.js` | Comptes, synchronisation avec Firestore, séjours multiples, invitations ; il écrit aussi le HTML des écrans Compte et Partager (logique : phase 2 ; textes et style : modifiables en phase 1) |
| `js/dialogs.js` | Fenêtres de l'appli : question oui/non, question avec champ, message (M9) |
| `js/currency.js` | Taux de change et convertisseur de devises |
| `js/flight-api-config.js` + `flight-api/` | Recherche de vols par numéro, via un relais Cloudflare qui garde la clé secrète (phase 2) |
| `js/pwa.js`, `sw.js`, `manifest.json` | Appli installable et hors connexion (cache) |
| `css/app.css` | Point d'entrée des styles |
| `css/epure.css` | Le design system actuel (couleurs, espacements, composants) |
| `css/epure-force.css` | Règles qui battent l'ancien CSS ; à supprimer aussi avec le design unifié |
| `css/base.css` | Socle : ce qui reste utile de l'ancien CSS (couche `legacy`) ; ne rien y ajouter |
| `vendor/firebase-10.12.2/` | SDK Firebase, hébergé avec le site (ne jamais modifier ces fichiers à la main) |
| `vendor/fontawesome-free-6.4.0/` | Icônes, hébergées dans le projet (ne jamais modifier ces fichiers) |
| `images/` | Photos de destination, icônes de l'appli |
| `docs/firebase/regles-publiees-2026-12-20.rules` | Règles n° 1, gardées et testées pour un retour en arrière. `firestore.rules` = ces règles, plus M2, M3 et le droit d'effacer ses données (`tests/email-confirme.test.mjs`) |
| `confidentialite.html`, `css/confidentialite.css` | Page de confidentialité et mentions légales, sans script. À mettre à jour avec chaque nouveau service ou nouvelle donnée ; `npm run avant-publication` vérifie qu'elle est complète |
| `firestore.rules`, `firebase.json`, `.firebaserc` | Règles d'accès à la base (phase 2) |
| `tests/*.test.mjs` | 272 tests automatiques sans réseau (`npm test`) |
| `tests/emulator/` | 160 tests avec l'émulateur Firebase ; `aides/harnais-sync.mjs` fait tourner le vrai `firebase-sync.js` avec le vrai SDK |
| `package.json`, `package-lock.json` | Outils de test seulement (versions exactes) ; le site n'en charge rien |
| `README.md` | Présentation publique du projet (portfolio) |
| `AGENTS.md` | Règles de travail pour l'IA, garde-fous, état actuel |
| `CLAUDE.md` | Fait lire `AGENTS.md` à Claude Code |
| `NOTES_PROJET.md` | Ce fichier : le résumé à relire en début de session |
| `docs/JOURNAL.md` | Détail de chaque session |
| `docs/FEUILLE-DE-ROUTE.md` | Toutes les tâches, avec cases à cocher |
| `docs/decisions/0001-architecture.md` | Architecture cible et plan de migration |
| `docs/decisions/0002-donnees-fictives.md` | Façon de faire les données fictives de la phase 1 (acceptée le 17/12) |
| `docs/phase-1/tour-complet.md` | Liste des défauts du tour complet (cases à cocher T1 à T106) |
| `outils/donnees-fictives/` | Mode données fictives : faux SDK Firebase (`firebase/`), données inventées (`donnees.mjs`), vols fictifs (`vols.mjs`), serveur local (`serveur.mjs`), mode d'emploi (`LISEZMOI.md`). Jamais chargé par le site publié (tests de sécurité) |
| `docs/A-ACTIVER-PLUS-TARD.md` | Ce qui demande une action de Mohamed ou un service payant |
| `docs/BTS/realisations.md` | Explications pour l'oral du BTS |
| `docs/maquettes/accueil-epure.html` | Maquette de l'accueil épuré (référence de design) |
| `docs/MODE-EMPLOI-CODEX.md` | Réglages de Codex et texte de reprise à coller |
| `docs/PROMPT-*.md` | Anciens textes de contexte, archivés |

## 7. Problèmes rencontrés et solutions

| Problème | Solution | Quand |
|---|---|---|
| Script suspect injecté dans la page ; injection de code possible (XSS) | Script retiré ; textes affichés avec `esc()`, liens filtrés avec `safeUrl()` | juillet |
| Base Firestore ouverte à tout le monde | Connexion anonyme de Firebase et règles d'accès (18/07), puis modifications réservées à un compte avec mot de passe (20/07) | juillet |
| Ancienne démo « Lisbonne » enregistrée comme vrai séjour (M14) | Réglé **chez Mohamed seulement** : démo retirée, son vrai voyage récupéré dans l'historique Git et remis en ligne ; une seule démo fictive. **Autres navigateurs (22/12)** : démo mise de côté avant toute synchronisation, puis l'appli propose de l'effacer (`js/ancienne-demo.js`) ; un séjour déjà relié à un compte n'est pas touché | 22/12 |
| La démo encore en ligne affiche deux vrais prénoms | Corrigé dans la branche (démo fictive) ; disparaîtra en ligne à la prochaine publication | 14/12 |
| En ligne, liste des séjours incomplète (E5) | Index Firestore créé ; les règles publiées sont anciennes : à publier après la correction de E6 (phase 2) | 06/12 |
| Faille E6 : une invitation à un séjour peut ouvrir le séjour principal du propriétaire | Prouvée par des tests ; **pas encore corrigée** (phase 2) | 06/12 |
| C1, le plus grave : deux personnes modifient en même temps, la dernière sauvegarde efface l'autre sans prévenir | Corrigé : l'enregistrement relit la version en ligne dans une transaction et réunit les changements ; même chose changée : la personne choisit | 19/12 |
| E7 : importer une copie remplace le séjour, même partagé en ligne, sans sauvegarde | Corrigé : la version d'avant est gardée sur l'appareil, une par séjour (import, et choix entre deux versions) | 20/12 |
| E2 : si Firebase ne répond pas, l'appli reste bloquée sur l'écran de connexion | Corrigé : elle s'ouvre avec le dernier séjour de l'appareil, si le compte est encore connecté | 20/12 |
| M12 : « Retirer » une personne échoue si son invitation a déjà été supprimée | Prouvé par un test ; **pas encore corrigé** (phase 2, avec E6) | 06/12 |
| M13 : faux message « Firebase refuse l'accès » après « Sauvegarder ce séjour » | Corrigé : la fiche du propriétaire n'est créée que si elle manque | 06/12 |
| C2 : modification perdue sans message si Firebase refuse | Seule la réponse du serveur confirme ; le refus est affiché | 06/12 |
| M11 : faux « Deux versions… » (un ancien brouillon restait considéré comme en attente ; Firebase renvoie les champs dans un autre ordre) | Le repli qui gardait l'ancien brouillon est supprimé ; seule la confirmation du serveur compte ; versions comparées avec les champs triés | 06/12 |
| Défauts trouvés par la contre-relecture (D1 à D3, hors connexion) | Corrigés, chacun avec son test | 06/12 |
| Icônes vides sans réseau (E1) | Font Awesome hébergé dans le projet et gardé en cache | 06/12 |
| En local, le service worker resservait d'anciens fichiers | Tester sur un port neuf ; le cache se remplit maintenant depuis le réseau | 06/12 |
| Script principal pas retrouvé dans le cache hors connexion | Gardé sous sa vraie adresse (`app.js?v=…`) | 06/12 |
| `node --test tests/` ne marche plus avec Node 22+ | Commande `npm test` | 06/12 |
| Une relecture a duré environ 5 h 40 au lieu de 40 min, probablement à cause de pauses ou de la mise en veille du Mac | Garder le Mac éveillé pendant les longs travaux | 06/12 |
| Projet déplacé ; dossier `GetReady-SAUVEGARDE` introuvable | Nouveaux chemins notés ; **copie sur clé USB ou disque externe conseillée** | 14/12 |
| Vrai voyage (vols, hôtels, dates) encore lisible dans l'historique public GitHub | À décider par Mohamed (phase 2) | 14/12 |
| Test « M13 de bout en bout » qui échoue depuis les fenêtres de l'appli | Il attendait l'ancien texte de la fenêtre : test adapté, 70 sur 70 | 17/12 |
| Question « Rejoindre ce séjour ? » invisible pendant l'écran de connexion (une vieille règle CSS cachait tout sauf l'écran de connexion) | Fenêtre de l'appli exclue de cette règle, test qui lit le CSS ; vérifié dans le navigateur | 17/12 |
| Import d'une copie : la question ne bloque plus la page, le séjour pouvait changer pendant qu'elle était ouverte | On n'importe que si le séjour affiché est le même ; sinon message, rien n'est envoyé | 17/12 |
| Champ des fenêtres invisible en mode sombre ; boutons sur deux lignes sur téléphone | Mêmes styles que les autres fenêtres ; boutons à la largeur du libellé | 17/12 |
| Le navigateur gardait l'ancien CSS après une modification | Vérifier sur l'autre adresse (127.0.0.1) ; à régler avant publication : versionner les imports CSS (phase 2) | 17/12 |
| Sur `localhost` sans `?demo`, le site parle au vrai Firebase : tester la connexion à la main créait de vraies données | Mode données fictives sur le port 8010 (faux Firebase, CSP qui bloque les vrais serveurs) | 17/12 |
| Le serveur fictif reste « en démarrage » quand l'aperçu de l'appli Claude le lance | Le lancer soi-même (`npm run fictif`) ; dans le navigateur intégré de Claude, le service worker ne s'enregistre pas sur un serveur lancé hors aperçu (message dans la console, sans lien avec GetReady : vu aussi avec un serveur Python) | 17/12 |
| « Annuler » d'une suppression après avoir ouvert un autre séjour pendant les 7 s écrivait les données de l'ancien séjour dans le nouveau (vu en corrigeant T2) | « Annuler » ne remet rien si un autre séjour est ouvert, si le nom a changé ou si quelqu'un a modifié les mêmes parties ; tests à l'appui | 18/12 |
| Échap sur une question posée au-dessus d'une fenêtre fermait aussi la fenêtre du dessous et enregistrait (T6) | Échap ne ferme plus que la question ; option `dismissValue` de `askConfirm` | 18/12 |
| Port 8021 pris par un service du Mac : le serveur fictif refusait de démarrer | Choisir un autre port (8700 et plus) | 18/12 |

## 8. Journal daté (une ligne par session)

- **17-20/07/2026** — Création de Japan_Sync pour le voyage au Japon : itinéraire, budget, checklists, vols, carte, PWA, synchronisation Firebase ; audit de sécurité.
- **11/10 et 03/11/2026** — Liens du README mis à jour.
- **04/11/2026** — L'appli devient « Cap Commun », pour tous les voyages.
- **14/11/2026** — Nouveau nom « GetReady », comptes par e-mail, invitation par lien (valable 7 jours), premières règles Firestore et premiers tests.
- **17/11/2026** — Séjours multiples (avec une invitation propre à chaque séjour), icône de l'appli.
- **25/11/2026** — Dashboard 2.0, dates fiables, refonte épurée en 7 étapes.
- **26/11/2026** — Accueil v2, identité violette, prise en main sur téléphone, iPhone (dernière version en ligne).
- **06/12/2026 (1re session)** — Lot 0 : mémoire du projet, audit complet classé par gravité, architecture proposée.
- **06/12/2026 (2e session)** — Passage à Codex comme outil principal (`AGENTS.md` principal, `CLAUDE.md` l'importe, mode d'emploi de Codex).
- **06/12/2026 (3e session)** — Réponses aux questions d'architecture ; index Firebase ; lot 0.5 étapes 1 et 2 ; démo Japon ; accessibilité et design ; icônes hors connexion ; fenêtres de l'appli commencées.
- **14/12/2026** — Projet retrouvé à son nouvel emplacement ; sauvegarde introuvable ; fiche de suivi BTS remplie (147 cases sur 312, avec preuves).
- **17/12/2026 (1re session)** — Tests à l'émulateur : 69 sur 70 (cause trouvée : un test attend l'ancien texte d'une fenêtre) ; **découpage en deux phases** ; création de ce fichier, relu par trois agents.
- **17/12/2026 (2e session)** — Découpage validé ; branche `phase-1-design` ; M9 terminé (test adapté, 70/70, navigateur, relecture par agents, 2 vrais bugs corrigés dont l'invitation invisible) ; inventaire des écrans et décision 0002 (acceptée) ; mode données fictives construit par 8 agents (faux Firebase, serveur local, vol fictif de la démo), relu, vérifié dans le navigateur ; 405 tests, émulateur 81/81 ; 6 défauts notés pour le tour complet.
- **18/12/2026** — Tour complet de l'appli avec le mode fictif (7 agents, ~800 captures) : 106 défauts listés dans `docs/phase-1/tour-complet.md` (1 bloquant de phase 2 : impossible de créer son séjour quand le séjour ouvert appartient à quelqu'un d'autre).
- **18/12/2026 (suite)** — Défauts de données T2, T3, T5, T6, T7 corrigés (un agent par défaut, relecture adverse, 7 reprises, vérifiés par moi dans le navigateur) ; garde-fou contre « Annuler » dans le mauvais séjour ; 472 tests ; versions montées ; T107 à T111 ajoutés à la liste.
- **18/12/2026 (soir)** — T4 corrigé : message sous chaque champ obligatoire manquant ; une date de séjour incomplète n'efface plus les dates ; 495 tests ; T112 et T113 ajoutés.
- **18/12/2026 (soir, suite)** — T14 corrigé : blocs illisibles en mode sombre et textes trop pâles en mode clair ; contrastes mesurés dans le navigateur ; 507 tests.
- **18/12/2026 (soir, fin)** — T15 corrigé : message d'erreur de connexion sous le bouton, focus dans le champ ; 517 tests, émulateur 81/81.
- **18/12/2026 (nuit)** — T16 corrigé : réponses du partage près des boutons ; T12 en partie (lien effacé au changement de séjour) ; 526 tests, émulateur 81/81.
- **19/12/2026** — T17 corrigé : erreurs, réussites et attentes ont leur couleur et leur icône ; 527 tests.
- **19/12/2026 (suite)** — T18 et T49 corrigés : focus clavier gardé partout, « Annuler » accessible, calendrier aux flèches ; 533 tests, émulateur 81/81.
- **19/12/2026 (soir)** — T19 corrigé : Tab suit l'ordre affiché, menu en premier sur ordinateur ; 536 tests, émulateur 81/81.
- **19/12/2026 (soir, suite)** — T20 et T57 corrigés : contour de focus net partout, en clair et en sombre ; 537 tests.
- **19/12/2026 (soir, fin)** — T21 et T29 corrigés : cartes de vol et de trajet ouvertes au clavier, corbeille à côté de la date ; 542 tests.
- **19/12/2026 (nuit)** — T22 et T76 corrigés : prénoms choisis et croix de retrait annoncés clairement ; 544 tests.
- **19/12/2026 (nuit, suite)** — T23 et T30 corrigés : 44 px au moins pour tout ce qui se touche ; 547 tests.
- **19/12/2026 (nuit, fin)** — T24 corrigé : textes des onglets du bas à 11 px ; série accessibilité terminée ; 548 tests.
- **19/12/2026 (fin de nuit)** — T8 corrigé : « Mes séjours » et « Changer de séjour » suivent le nom et les dates ; 552 tests.
- **19/12/2026 (fin de nuit, suite)** — T9, T63 et T64 corrigés : mode d'affichage et animations propres à l'appareil ; 556 tests.
- **19/12/2026 (fin de nuit, fin)** — T10 corrigé : un élément caché ne s'affiche plus ; 558 tests.
- **19/12/2026 (T11)** — T11 et T66 corrigés : accueil d'un compte sans séjour, fond sombre unique ; 563 tests.
- **19/12/2026 (T12)** — T12 terminé : « Partager » nomme le séjour ; 567 tests.
- **19/12/2026 (T13)** — T13 corrigé : plus de page trop large avec une longue étape ; 568 tests.
- **19/12/2026 (T25)** — T25 et T55 corrigés : icônes centrées ; 572 tests.
- **19/12/2026 (T26)** — T26 et T59 corrigés : menu réduit ; 574 tests.
- **19/12/2026 (T27)** — T27 corrigé : plus de restes verts ; 578 tests.
- **19/12/2026 (T28, T109)** — date et heure lisibles en entier ; 581 tests.
- **19/12/2026 (T31, T67, T77, T81, T82, T83, T84, T85, T86, T87, T88, T89, T90, T92, T110, T111, T113)** — Budget lisible, juste et plus rapide ; 587 tests.
- **19/12/2026 (T32, T33, T45, T46, T48, T50, T51, T56, T60, T98, T99, T100)** — textes clairs pour la connexion, le compte et les séjours ; 591 tests.
- **19/12/2026 (T40, T42, T43, T44, T52, T53, T54, T58, T61, T62, T65, T68, T108, T112, T114)** — accueil, réglages et carnet : petits défauts ; 598 tests.
- **19/12/2026 (T69, T70, T71, T72, T73, T75, T78, T79, T80, T107)** — itinéraire et préparatifs : petits défauts ; 603 tests.
- **19/12/2026 (T41, T91, T93, T94, T95, T96, T97)** — carnet et formulaires ; 609 tests.
- **19/12/2026 (T74)** — page bloquée derrière une fenêtre ouverte ; 611 tests.
- **19/12/2026 (fin de la nuit)** — copie automatique avant l'import ; tous les défauts de phase 1 corrigés sauf T47 ; 613 tests.
- **19/12/2026 (étape 8, échelle unique)** — design unifié : une seule échelle de textes, d'arrondis et de boutons ; 616 tests.
- **19/12/2026 (étape 8, nettoyage)** — ancien style : règles mortes retirées ; 616 tests.
- **19/12/2026 (étape 8, socle unique)** — l'ancien style remplacé par un seul fichier ; 616 tests.
- **19/12/2026 (mode téléphone)** — essai possible sur un téléphone du même Wi-Fi ; 622 tests.
- **19/12/2026 (essai iPhone)** — GetReady essayé dans Safari sur iPhone (simulateur Xcode), défauts corrigés ; 634 tests.
- **19/12/2026 (nom de l'accueil)** — la page d'accueil s'appelle « Accueil » partout ; 634 tests.
- **19/12/2026 (supprimer un vol ou un trajet)** — un vol ou un trajet se supprime depuis sa fenêtre ; 636 tests.
- **19/12/2026 (photos et fichiers joints, lien des infos)** — photo ou PDF du billet gardé dans l'appareil, champ « Lien » dans les infos utiles ; 647 tests.
- **19/12/2026 (photos légères)** — photos du site 3,4 fois plus légères ; 650 tests.
- **19/12/2026 (comme une application)** — GetReady ajouté à l'écran d'accueil : plus de barre en haut, vraie ouverture d'application ; 659 tests.
- **19/12/2026 (T39)** — appareil neuf : le séjour en ligne s'ouvre sans question ; 664 tests.
- **19/12/2026 (photo de connexion)** — photo de l'écran de connexion au choix ; 671 tests.
- **19/12/2026 (phase 1 validée)** — Mohamed valide la phase 1 ; choix de la suite attendu.
- **19/12/2026 (T1, T35)** — phase 2 commencée : créer son séjour depuis celui de quelqu'un d'autre, séjour partagé supprimé ; 677 tests.
- **19/12/2026 (rien ne défile sur les côtés)** — pages et fenêtres défilent seulement de haut en bas ; 680 tests.
- **19/12/2026 (E6, M12)** — règles d'accès : une invitation n'ouvre plus que son séjour ; 680 tests.
- **19/12/2026 (guide de publication des règles)** — guide pour publier les règles d'accès, essayé avec le code du site en ligne ; 680 tests.
- **19/12/2026 (C1, T36, T37, T38)** — modifications à plusieurs et hors connexion : réunies, plus jamais effacées en silence ; 695 tests.
- **20/12/2026 (T34, T101 à T106)** — les 7 derniers défauts du tour complet : invitations, membres, appareil partagé ; 706 tests.
- **20/12/2026 (E7, F5, E2)** — protection des données : copie avant de remplacer, identifiants uniques, appli ouverte sans le service en ligne ; 716 tests.
- **20/12/2026 (SDK Firebase hébergé (lot 1f))** — Firebase rangé avec le site, ouverture sans réseau ; 720 tests.
- **20/12/2026 (M2)** — adresse e-mail confirmée pour accepter une invitation ; 724 tests.
- **20/12/2026 (M3)** — contenu contrôlé par les règles d'accès ; 726 tests.
- **20/12/2026 (F2)** — protection du site dans le navigateur (CSP) ; 731 tests.
- **20/12/2026 (RGPD)** — supprimer ou quitter un séjour, supprimer son compte ; 740 tests.
- **20/12/2026 (RGPD, page)** — page de confidentialité et mentions légales ; 746 tests.
- **20/12/2026 (M4)** — plafond de recherches sur le relais de vols ; 757 tests.
- **20/12/2026 (M4, essai)** — relais de vols essayé sur le vrai moteur de Cloudflare ; 757 tests.
- **20/12/2026 (M5)** — liens Google Maps courts lus par le relais de GetReady, AllOrigins retiré ; 766 tests.
- **20/12/2026 (Bilan)** — liste avant la mise en ligne, et passage de l'ancien au nouveau site sans mélange ; 769 tests.
- **20/12/2026 (Étape 1)** — mise en ligne, étape 1 : copie du projet et lieu de la base ; 769 tests.
- **20/12/2026 (Étape 1, vols)** — quota de l'offre de vols, plafond ajusté et source citée ; 770 tests.
- **20/12/2026 (Étape 1, offre)** — offre de vols confirmée et coût réel d'une recherche ; 770 tests.
- **20/12/2026 (Étape 1, contact)** — page de confidentialité complète ; 770 tests.
- **20/12/2026 (Étape 2)** — règles n° 1 publiées par Mohamed ; 770 tests.
- **20/12/2026 (Étape 2, vérifiée)** — site en ligne vérifié avec les règles n° 1 et un vrai compte ; 770 tests.
- **20/12/2026 (Étape 3)** — relais en service : plafonds de recherches et liens Google Maps courts (M4, M5) ; 770 tests.
- **20/12/2026 (Étape 4, iPhone simulé)** — nouveau site essayé au doigt sur l'iPhone simulé, carte de l'itinéraire corrigée ; 771 tests.
- **20/12/2026 (Étape 4, terminée)** — photo essayée sur le vrai téléphone de Mohamed, contrôles avant publication verts ; 771 tests.
- **20/12/2026 (Étape 5, branche envoyée)** — branche envoyée sur GitHub et Pull Request n° 25 ouverte ; 771 tests.
- **20/12/2026 (Étape 5, site en ligne)** — nouveau site en ligne, vérifié avec le vrai compte ; 771 tests.
- **20/12/2026 (Étape 6, compte de test)** — compte de test créé, séjour créé puis supprimé sur le site en ligne ; 771 tests.
- **20/12/2026 (Étape 6, e-mail confirmé)** — e-mail de confirmation essayé en vrai, texte du site corrigé ; 772 tests.
- **20/12/2026 (Étape 7, préparée)** — texte de l'e-mail corrigé en ligne, séjour de Mohamed compatible avec les règles n° 2 ; 772 tests.
- **20/12/2026 (Étape 7, règles n° 2 publiées)** — règles n° 2 en ligne, vérifiées avec le vrai compte et le compte de test ; 772 tests.
- **20/12/2026 (Étape 7, invitation)** — vraie invitation essayée de bout en bout avec les règles n° 2 ; 772 tests.
- **20/12/2026 (Étape 6, écran d'accueil)** — compte de test supprimé, site en ligne ajouté à l'écran d'accueil de l'iPhone simulé ; 772 tests.
- **20/12/2026 (Ouverture animée)** — ouverture animée d'au moins 2 secondes dans l'appli installée ; 773 tests.
- **20/12/2026 (Version 184 en ligne)** — ouverture animée mise en ligne ; 773 tests.
- **20/12/2026 (Mode Aujourd'hui)** — mode « Aujourd'hui » construit avec des données fictives, à valider par Mohamed ; 781 tests.
- **20/12/2026 (Version 187 en ligne)** — mode « Aujourd'hui » mis en ligne ; 781 tests.
- **20/12/2026 (Carte du séjour)** — carte interactive de l'itinéraire construite avec des données fictives, à valider par Mohamed ; 789 tests.
- **20/12/2026 (Version 193 en ligne)** — carte du séjour mise en ligne, petite correction prête sur la branche ; 789 tests.
- **20/12/2026 (Version 194 en ligne)** — choix Planning / Carte corrigé en ligne ; 789 tests.
- **20/12/2026 (Voir sur la carte)** — petite carte Google du planning remplacée par un bouton, à mettre en ligne ; 786 tests.
- **20/12/2026 (Version 196 en ligne)** — « Voir sur la carte » en ligne, ouverture plus rapide prête sur la branche ; 786 tests.
- **20/12/2026 (Version 197 en ligne)** — ouverture rapide de la carte en ligne ; 786 tests.
- **20/12/2026 (Déplacer une activité)** — déplacer une activité d'un jour à l'autre, construit avec des données fictives, à valider par Mohamed ; 790 tests.
- **20/12/2026 (Version 200 en ligne)** — déplacement des activités mis en ligne ; 791 tests.
- **20/12/2026 (Temps de trajet : recherche)** — temps de trajet, solutions gratuites comparées, rien de construit ; 791 tests.
- **20/12/2026 (Durée à pied)** — durée à pied entre deux activités, construite avec des données fictives, à valider par Mohamed ; 792 tests.
- **20/12/2026 (Version 202 en ligne)** — durée à pied mise en ligne ; 792 tests.
- **20/12/2026 (Alertes du planning)** — alertes du planning construites avec des données fictives, à valider par Mohamed ; 797 tests.
- **20/12/2026 (Version 204 en ligne)** — alertes du planning mises en ligne ; 797 tests.
- **20/12/2026 (Carnet en PDF)** — carnet de voyage en PDF construit avec des données fictives, à valider par Mohamed ; 805 tests.
- **20/12/2026 (Version 209 en ligne)** — carnet de voyage en PDF mis en ligne ; 805 tests.
- **20/12/2026 (Journées ajoutées)** — journées manquantes ajoutées au séjour de Mohamed, avec son accord ; 805 tests.
- **20/12/2026 (Heure de fin)** — heure de fin facultative d'une activité, construite avec des données fictives, à valider par Mohamed ; 811 tests.
- **20/12/2026 (Version 212 en ligne)** — heure de fin facultative mise en ligne ; 811 tests.
- **20/12/2026 (Création guidée)** — création d'un séjour en trois écrans, construite avec des données fictives, à valider par Mohamed ; 817 tests.
- **20/12/2026 (Version 216 en ligne)** — création guidée d'un séjour mise en ligne ; 817 tests.
- **20/12/2026 (Plafonds du budget)** — plafonds du budget construits avec des données fictives, à valider par Mohamed ; 824 tests.
- **20/12/2026 (Version 218 en ligne)** — plafonds du budget mis en ligne ; 824 tests.
- **20/12/2026 (Mes séjours)** — page « Mes séjours », archiver et dupliquer, construits avec des données fictives, à valider par Mohamed ; 832 tests.
- **20/12/2026 (Version 221 en ligne)** — « Mes séjours » mis en ligne avec l'accord de Mohamed ; 832 tests.
- **20/12/2026 (Documents de voyage)** — dates de fin de validité et alertes, construits avec des données fictives, à valider par Mohamed ; 842 tests.
- **20/12/2026 (Version 227 en ligne)** — « Documents de voyage » mis en ligne avec l'accord de Mohamed ; 842 tests.
- **20/12/2026 (Préparatifs intelligents)** — idées tirées du séjour, construites avec des données fictives, à valider par Mohamed ; 849 tests.
- **20/12/2026 (Version 231 en ligne)** — « Des idées pour ma liste » mis en ligne avec l'accord de Mohamed ; 849 tests.
- **20/12/2026 (Après le voyage)** — bilan et souvenirs, construits avec des données fictives, à valider par Mohamed ; 856 tests.
- **20/12/2026 (Version 235 en ligne)** — « Après le voyage » mis en ligne avec l'accord de Mohamed ; 856 tests.
- **20/12/2026 (Séjour de Mohamed regardé, quatre défauts corrigés)** — contrôle de la version 235 dans le vrai compte, corrections sur la branche ; 857 tests.
- **20/12/2026 (Version 238 en ligne)** — quatre corrections d'affichage mises en ligne avec l'accord de Mohamed ; 857 tests.
- **20/12/2026 (Infos pratiques par destination)** — fiches de 25 pays, sources officielles recoupées, à valider par Mohamed ; 864 tests.
- **20/12/2026 (Version 240 en ligne)** — « Pays du voyage » mis en ligne avec l'accord de Mohamed ; 864 tests.
- **20/12/2026 (Modèles de séjour)** — six modèles dans « Nouveau séjour », construits avec des données fictives, à valider par Mohamed ; 868 tests.
- **20/12/2026 (Version 242 en ligne)** — modèles de séjour mis en ligne avec l'accord de Mohamed ; 868 tests.
- **20/12/2026 (Compte de Mohamed supprimé, séjour en ligne absent)** — constat en lecture seule, rien de modifié ; 868 tests.
- **20/12/2026 (Suppression du compte voulue par Mohamed)** — décision notée, rien de recréé ni d'effacé ; 868 tests.
- **20/12/2026 (Copies du vrai voyage effacées)** — à la demande de Mohamed ; 868 tests.
- **20/12/2026 (Profil)** — prénom, devise et ville de départ, construits avec des données fictives, à valider par Mohamed ; 872 tests.
- **20/12/2026 (Version 245 en ligne)** — « Profil » mis en ligne avec l'accord de Mohamed ; 872 tests.
- **20/12/2026 (Fuseaux horaires visibles)** — Vols et trajets entre deux pays : heures locales, décalage, jour d'arrivée et durée réelle ; 877 tests.
- **20/12/2026 (Version 249 en ligne)** — « Fuseaux horaires visibles » mis en ligne avec l'accord de Mohamed ; 877 tests.
- **20/12/2026 (Bilan des dépenses en CSV)** — L'export CSV du budget devient un vrai bilan : montants convertis, totaux, catégories, soldes, qui doit quoi ; 881 tests.
- **20/12/2026 (Version 251 en ligne)** — « Bilan des dépenses en CSV » mis en ligne avec l'accord de Mohamed ; 881 tests.
- **20/12/2026 (Bilan en PDF)** — Bilan du budget en PDF : bouton direct, et la rubrique Budget du carnet devient le même bilan ; 883 tests.
- **20/12/2026 (Version 252 en ligne)** — « Bilan du budget en PDF » mis en ligne avec l'accord de Mohamed ; 883 tests.
- **20/12/2026 (Rappels avant le départ)** — Accueil : bloc « À ne pas oublier » (documents, réservations, préparatifs, enregistrement en ligne, dépenses à payer) ; 890 tests.
- **20/12/2026 (Version 253 en ligne)** — « Rappels sur l'accueil » mis en ligne avec l'accord de Mohamed ; 890 tests.
- **20/12/2026 (Hors ligne complet)** — Sans réseau : tous les séjours gardés sur l'appareil, on passe de l'un à l'autre, et tout part au retour ; 895 tests.
- **20/12/2026 (Version 254 en ligne)** — « Hors ligne complet » mis en ligne avec l'accord de Mohamed ; 895 tests.
- **20/12/2026 (Votes en groupe)** — Carnet : votes du groupe (question, 2 à 6 choix, un bulletin par compte, totaux seulement) ; 902 tests.
- **20/12/2026 (Version 258 en ligne)** — « Votes du groupe » mis en ligne avec l'accord de Mohamed ; 902 tests.
- **20/12/2026 (Liste d'envies)** — Itinéraire : liste d'envies du groupe, à placer dans une journée (bouton ou glisser) ou à mettre au vote ; 907 tests.
- **21/12/2026 (Version 265 en ligne)** — « Liste d'envies » mise en ligne avec l'accord de Mohamed ; 907 tests.
- **21/12/2026 (Essai sur l'iPhone simulé)** — Envies glissées au doigt, vote à deux comptes, hors ligne sur deux séjours : essayés dans Safari (iPhone simulé), comptes inventés ; 907 tests.
- **21/12/2026 (Commentaires)** — Commentaires et 👍 sur les idées du groupe : envies, votes, et l'activité née d'une envie placée ; 915 tests.
- **21/12/2026 (Version 268 en ligne)** — « Commentaires » mis en ligne avec l'accord de Mohamed ; 915 tests.
- **21/12/2026 (Rôle lecteur)** — Rôle lecteur (partie 1) : inviter en « Seulement le voir », changer le rôle d'un membre, séjour en lecture seule ; règles n° 3 prêtes, pas publiées ; 925 tests.
- **21/12/2026 (Règles n° 3 publiées)** — Règles Firebase n° 3 (rôle lecteur) publiées avec l'accord de Mohamed ; le site n'est pas encore en ligne ; 925 tests.
- **21/12/2026 (Version 271 en ligne)** — « Rôle lecteur » mis en ligne avec l'accord de Mohamed ; 925 tests.
- **21/12/2026 (Lien de lecture sans compte)** — Lien de lecture sans compte : copie choisie, mise à jour automatique, valable jusqu'à 30 jours après le séjour ; règles n° 4 prêtes, pas publiées ; 932 tests.
- **21/12/2026 (Règles n° 4 publiées)** — Règles Firebase n° 4 (lien de lecture sans compte) publiées avec l'accord de Mohamed ; le site n'est pas encore en ligne ; 932 tests.
- **21/12/2026 (Version 276 en ligne)** — « Lien de lecture sans compte » mis en ligne avec l'accord de Mohamed ; 932 tests.
- **21/12/2026 (Rappels sur le téléphone)** — Rappels du séjour sur le téléphone, même appli fermée : relais Cloudflare (chiffrement RFC 8291, tâche toutes les 15 minutes), bloc Réglages ; pas encore en service ; 951 tests.
- **21/12/2026 (Relais des rappels en service)** — Relais Cloudflare mis à jour avec l'accord de Mohamed : clés des rappels créées, envoi toutes les 15 minutes ; le site n'est pas encore en ligne ; 951 tests.
- **21/12/2026 (Version 280 en ligne)** — « Rappels du séjour sur le téléphone » mis en ligne avec l'accord de Mohamed ; 951 tests.
- **21/12/2026 (Activité du groupe)** — Notifications de l'activité du groupe (vote, commentaire sans son texte, envie, activité au planning) par un canal du groupe ; relais et site pas encore à jour ; 956 tests.
- **21/12/2026 (Relais du groupe en service)** — Relais Cloudflare mis à jour pour l'activité du groupe, avec l'accord de Mohamed ; le site n'est pas encore en ligne ; 956 tests.
- **21/12/2026 (Version 282 en ligne)** — « Activité du groupe » mise en ligne avec l'accord de Mohamed ; 956 tests.
- **21/12/2026 (Essai sur Android)** — Essai dans le vrai Chrome d'Android (téléphone simulé) : pages, glisser au doigt, mode avion, installable, et première vraie notification de bout en bout ; 956 tests.
- **21/12/2026 (Glisser plus facile)** — Glisser une envie ou une activité : barre des journées en bas de l'écran pendant le geste ; pas encore en ligne ; 957 tests.
- **21/12/2026 (Version 284 en ligne)** — « Glisser plus facile » (barre des journées en bas) mis en ligne avec l'accord de Mohamed ; 957 tests.
- **21/12/2026 (Clé Firebase restreinte)** — Clé Firebase du site restreinte aux sites du projet, avec l'accord de Mohamed ; 957 tests.
- **21/12/2026 (Index Firestore)** — Index Firestore versionné : `firestore.indexes.json` déclaré dans `firebase.json`, avec l'accord de Mohamed ; rien n'a changé en ligne ; 959 tests.
- **21/12/2026 (Mesure accessibilité)** — Mesure de l'accessibilité et de la rapidité (Lighthouse, axe) : accessibilité 100, trois petits défauts axe ; 959 tests.
- **21/12/2026 (Défauts axe corrigés)** — Les 3 défauts trouvés par axe corrigés : nouvelle mesure, 0 défaut ; pas encore en ligne ; 962 tests.
- **21/12/2026 (Version 285 en ligne)** — Corrections d'accessibilité (0 défaut axe) mises en ligne avec l'accord de Mohamed ; 962 tests.
- **21/12/2026 (Vite, étape 1)** — Vite : version construite du site (dist/), vérifiée par tous les parcours ; site publié inchangé ; 966 tests.
- **21/12/2026 (Vite, étape 2 préparée)** — Publication de la version construite préparée (GitHub Actions) ; passage et retour en arrière essayés ; rien de basculé ; 969 tests.
- **21/12/2026 (Bascule Vite : retour en arrière)** — Première bascule sur la version construite : carte de la démo cassée en ligne, retour en arrière en 15 minutes, cause corrigée ; à refaire avec l'accord de Mohamed ; 970 tests.
- **21/12/2026 (Bascule Vite faite)** — La version construite est en ligne (GitHub Actions), carte comprise ; 970 tests.
- **21/12/2026 (Vitesse sur téléphone)** — Photo d'accueil allégée sur téléphone et police d'icônes plus préchargée : démo 78 → 92-98, connexion 77 → 91 (local) ; 971 tests.
- **21/12/2026 (Vitesse sur téléphone en ligne)** — Photo d'accueil moyenne et police non préchargée mises en ligne ; démo 72-75 → 81, connexion 82-84 → 85-88 sur téléphone ; 971 tests.
- **21/12/2026 (Firestore après connexion)** — Firestore chargé seulement quand il sert : page de connexion 109 Ko plus légère, prête environ 1 s plus tôt ; 971 tests.
- **21/12/2026 (Firestore après connexion en ligne)** — Firestore chargé seulement quand il sert, en ligne : connexion au téléphone 89-90 ; 971 tests.
- **21/12/2026 (Icônes réduites)** — Font Awesome réduit aux 101 icônes utilisées : environ 160 à 180 Ko de moins par page, connexion à 95 en local ; 974 tests.
- **21/12/2026 (Icônes réduites en ligne)** — Icônes réduites aux 101 utilisées, en ligne : environ 160 à 180 Ko de moins par page ; 974 tests.
- **21/12/2026 (Pastille d'état de la synchro)** — Pastille d'état de la synchronisation : Enregistré, Envoi…, Hors ligne, En attente, À vérifier, Démo ; fenêtre avec « Réessayer maintenant » ; 977 tests.
- **21/12/2026 (Pastille d'état en ligne)** — Pastille d'état de la synchronisation en ligne ; 977 tests.
- **21/12/2026 (Vérification automatique)** — GitHub vérifie aussi la base simulée et les 23 parcours dans Chrome, sur les deux versions ; publication seulement si tout passe ; 979 tests.
- **21/12/2026 (Vérification automatique active)** — Vérification automatique fusionnée : la publication attend tests, base simulée et 23 parcours ; 979 tests.
- **22/12/2026 (Vérification obligatoire)** — Protection de main : fusion impossible tant que la vérification automatique n'est pas au vert ; 979 tests.
- **22/12/2026 (Import d'une réservation par e-mail)** — Coller un e-mail de confirmation : vol, train, hébergement ou billet reconnu et formulaire prérempli, tout sur l'appareil ; 991 tests.
- **22/12/2026 (Publication bloquée puis essai corrigé)** — La vérification automatique a bloqué la mise en ligne de l'import : un essai mesurait une image trop tôt ; corrigé ; 991 tests.
- **22/12/2026 (Import par e-mail en ligne)** — L'import d'une réservation par e-mail est en ligne ; 991 tests.
- **22/12/2026 (Import : billets bilingues et année)** — Import par e-mail essayé avec deux vrais billets : billets bilingues reconnus, date hors du séjour signalée ; 993 tests.
- **22/12/2026 (Import : date d'envoi jamais prise pour celle du voyage)** — Import essayé avec un vrai mail Trip.com : en-têtes de mail écartés, date de visite, nom, adresse entière et référence lus ; 995 tests.
- **22/12/2026 (Import corrigé en ligne)** — Corrections de l'import par e-mail en ligne : date de la visite, billets bilingues, mails Trip.com ; 995 tests.
- **22/12/2026 (État du service)** — Réglages : écran « État du service » (enregistrement, connexion, services, sans réseau, version) ; 1002 tests.
- **22/12/2026 (État du service en ligne)** — Écran « État du service » en ligne ; 1002 tests.
- **22/12/2026 (Relecture du code et vitesse sur GitHub)** — ESLint et Lighthouse à chaque demande de fusion et avant chaque publication ; 1003 tests.
- **22/12/2026 (Relecture du code et vitesse actives)** — ESLint et Lighthouse actifs avant chaque publication ; 1003 tests.
- **22/12/2026 (Vitesse obligatoire)** — Protection de main : la vitesse est la cinquième vérification exigée avant toute fusion ; 1003 tests.
- **22/12/2026 (Fenêtres <dialog>)** — Les 28 fenêtres de l'appli sont de vrais <dialog> (lot 1e) ; 1007 tests.
- **22/12/2026 (Fenêtres <dialog> : iPhone simulé)** — Fenêtres vérifiées dans Safari (iPhone 18 Pro Max simulé, iOS 27.3) ; 1007 tests.
- **22/12/2026 (Fenêtres <dialog> en ligne)** — Les 28 fenêtres modernisées sont en ligne ; 1007 tests.
- **22/12/2026 (Firebase 13.4.0 par npm)** — Firebase récent et allégé, fabriqué à partir du paquet npm ; vrai Firebase essayé dans Chrome ; 1008 tests.
- **22/12/2026 (Firebase 13.4.0 en ligne)** — Firebase récent et allégé en ligne ; 1008 tests.
- **22/12/2026 (Historique public nettoyé)** — Historique Git nettoyé, à la demande de Mohamed ; 1008 tests.
- **22/12/2026 (Lot 1c : l'année des réservations)** — Vols, trajets et réservations gardent leur vraie année ; 1016 tests.
- **22/12/2026 (Hors connexion : reprise après une panne)** — Le mode hors connexion se prépare même si le réseau flanche ; 1020 tests.
- **22/12/2026 (Lot 1c : dates de l'itinéraire, préparation)** — L'appli lit les deux formats de date ; conversion prête, interrupteur éteint ; 1031 tests.
- **22/12/2026 (Ancienne démo « Lisbonne », M14)** — Mise de côté avant toute synchronisation, puis l'appli propose de l'effacer ; 1038 tests.
- **22/12/2026 (Fuseaux : temps restant et agenda)** — « Aujourd'hui » et l'export vers l'agenda tiennent compte du fuseau du lieu ; 1041 tests.
- **23/12/2026 (Ranger le code, lot 1b, première partie)** — la base de l'appli sort d'`app.js` dans `js/appli/` ; 1045 tests.
- **23/12/2026 (Ranger le code, page Budget)** — la page Budget a son propre fichier, `js/pages/budget.js` ; 1047 tests.
- **23/12/2026 (Ranger le code, Réservations et documents)** — deux parties du Carnet ont leur fichier dans `js/pages/` ; 1047 tests.
- **23/12/2026 (Ranger le code, Préparatifs)** — la page Préparatifs a son fichier ; nouveau parcours ; 1047 tests.
- **23/12/2026 (Ranger le code, les deux cartes)** — carte du séjour et adresses dans leurs fichiers ; compteur des préparatifs corrigé ; 1047 tests.
- **23/12/2026 (Ranger le code, Itinéraire)** — le planning et son éditeur ont leur fichier ; nouveau parcours ; 1047 tests.
- **26/12/2026 (Ranger le code, vols et trajets)** — vols, trajets et import d'un e-mail dans leurs fichiers ; nouveau parcours ; 1047 tests.
- **29/12/2026 (Ranger le code, fin du Carnet)** — infos, envies, votes et commentaires dans leurs fichiers ; nouveau parcours ; 1047 tests.

## 9. En attente de Mohamed

**Tout est dans l'ordre dans `docs/AVANT-LA-MISE-EN-LIGNE.md`.**

- Téléchargement d'axe, Lighthouse et Playwright.
- Copie du dossier GetReady sur une clé USB ou un disque externe ; retrouver l'ancienne sauvegarde `GetReady-SAUVEGARDE`.
- Fiche de suivi BTS : décocher ce qu'il ne sait pas encore expliquer.
- Plus tard : envoi sur GitHub ; effacer ou non son vrai voyage de l'historique public ; compter les comptes d'autres personnes dans Firebase *Authentication* (avant la migration des dates).
