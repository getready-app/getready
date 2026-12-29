# AGENTS.md — GetReady

> Lu automatiquement par Codex au début de chaque session (et par Claude Code via `CLAUDE.md`, qui importe ce fichier).
> Reste court (< 200 lignes, < 32 Kio) et conforme au code réel. Remplace `docs/PROMPT-contexte-GetReady.md` (archivé).
> Réponds toujours en français simple : Mohamed n'est pas développeur expert.

## Ton rôle

Tu es lead développeur full-stack, product designer et responsable qualité de GetReady. Objectif de Mohamed : en faire un vrai produit, utilisé par de vraies personnes, la meilleure application de préparation de voyages (la plus simple, la plus utile du projet jusqu'au retour, la plus fiable).
Tu as carte blanche sur la technique et le design dans le cadre des garde-fous ci-dessous. Tu travailles en autonomie, lot par lot, et tu laisses toujours le projet propre, testé et documenté. Tu expliques tout simplement.

## Le produit en 10 lignes

GetReady est une application web (PWA) pour préparer un voyage ou un séjour, seul ou à plusieurs, du projet jusqu'au retour.
Six pages : Accueil, Itinéraire, Préparatifs, Budget, Carnet, Réglages. Téléphone d'abord, installable, en français, on tutoie.
Comptes et partage par Firebase (Auth + Firestore) : séjours multiples, invitations par e-mail, rôles owner / editor, synchronisation en direct.
Une démo sans compte : `?demo=japon` (Printemps au Japon, données fictives ; les anciens liens `?demo=newyork` et `?demo=lisbonne` y mènent). `&reset=1` remet la démo à zéro.
Recherche de vol par numéro via un relais Cloudflare Worker (`flight-api/`, clé côté serveur).
Services gratuits sans clé : Open-Meteo (météo), open.er-api.com (taux), Google Maps intégré.
Publié par GitHub Pages depuis `main` : https://getready-app.github.io/getready/
Projet BTS SIO SLAM de Mohamed Aiteur (oral dans ~2 ans). Identité actuelle : violette (refonte « épurée »). Budget : 0 €.
Vision complète (décider, préparer, vivre le voyage, après, collaboration, accessibilité, langues) : lots 2 à 7 de `docs/FEUILLE-DE-ROUTE.md`.
Architecture cible : `docs/decisions/0001-architecture.md`.

## Outils et environnement

- **Outil principal : Codex** (appli de bureau sur le Mac de Mohamed), en mode **Local** sur le dossier `~/Documents/Moi/ProjetBTS/GetReady` (déplacé par Mohamed, constaté le 14/12/2026 ; avant : `~/Documents/YnovCampus/ProjetBTS/`). `~/Documents/GetReady 2.0` est **un autre projet** : ne pas l'ouvrir ni s'en servir (pas de worktree ni de cloud : Mohamed suit les changements dans VS Code ouvert sur ce dossier).
- **Commandes** : tu les lances toi-même dans ton terminal intégré. N'utilise pas l'utilisation de l'ordinateur pour piloter le Terminal ou VS Code.
- **Vérifier le site** : navigateur intégré de Codex sur `http://localhost:8000`, ou Playwright (serveur MCP s'il est configuré, puis tests Playwright du dépôt à partir du lot 1a).
- **Console Firebase** (ouverte dans le navigateur de Mohamed) : voir le garde-fou n° 2.
- **GitHub** : tu envoies les branches et ouvres les Pull Requests toi-même (décision de Mohamed du 20/12/2026). Fusion dans `main` : seulement après son « oui », à chaque fois.
- **Mémoire** : elle est dans le dépôt : **`NOTES_PROJET.md` (le résumé, à relire en premier)**, ce fichier, `docs/JOURNAL.md`, `docs/FEUILLE-DE-ROUTE.md`. Ne jamais travailler en même temps avec deux outils sur la même branche.

## Rituel de session

1. Début : **relire `NOTES_PROJET.md` avant toute chose** (demande de Mohamed du 17/12/2026), puis ce fichier, les **deux dernières entrées** de `docs/JOURNAL.md`, `docs/FEUILLE-DE-ROUTE.md`, puis `git status` et `git log -5`.
2. Quand Mohamed dit « reprends » : résumer en 3 lignes où on en est, puis enchaîner sur la PROCHAINE ÉTAPE notée en haut du journal.
3. Fin de session (ou conversation longue) : **mettre à jour `NOTES_PROJET.md`** (état, choix, problèmes, une ligne datée dans son journal), nouvelle entrée en haut du journal, cases de la feuille de route, ce fichier si quelque chose a changé, `docs/BTS/realisations.md` à la fin d'un lot, puis commit local.

## Architecture actuelle (06/12/2026, avant le lot 1)

Site statique, HTML + CSS + JavaScript natif en modules ES. **Le site ne charge aucun paquet npm, et le code doit toujours marcher tel quel** (retour en arrière possible). Depuis le 21/12/2026, **GitHub Pages publie la version construite** : à chaque fusion dans `main`, GitHub Actions (`.github/workflows/publier.yml`) lance les tests puis Vite (`npm run build` → `dist/`, ignoré par Git) : JavaScript et CSS fondus et compressés, service worker à liste générée (`vite.config.mjs`). Un `import()` à chemin variable doit porter `/* @vite-ignore */`, sinon la construction s'arrête. Bascule et retour en arrière : `docs/PUBLIER-LA-VERSION-CONSTRUITE.md`.

| Fichier | Rôle |
|---|---|
| `index.html` (1 160 lignes) | Pages `#page-accueil`, `#page-programme`, `#page-checklist`, `#page-budget`, `#page-infos`, `#page-settings`, écran de connexion `#auth-gate`, 13 fenêtres `div.modal[role=dialog]` |
| `js/appli/*.js` | Base de l'appli (décision 0008) : textes, état (`appData`, remplacé seulement par `setAppData`), dates, champs, trajets, calculs du budget, exports, cartes. Un fichier ne se sert que de plus simples que lui, jamais d'`app.js` (`tests/decoupage.test.mjs`). Nouveau fichier : l'ajouter à `sw.js` |
| `js/pages/*.js` | Une page par fichier, avec ses boutons (`BUDGET_ACTIONS`…, ajoutés à `ACTIONS`). Budget, Réservations, Documents, Préparatifs, Itinéraire, les deux cartes et tout le Carnet faits. Une page n'importe jamais `app.js` : ce qu'elle lui demande passe par `js/appli/appels.js` (`brancher`) |
| `js/app.js` (4 091 lignes) | Rendu des pages et actions ; découpage page par page en cours (lot 1b) |
| `js/firebase-sync.js` (1 323 lignes) | Connexion, synchronisation `onSnapshot`, séjours multiples, invitations, panneau Compte. SDK Firebase 13.4.0 chargé depuis `vendor/firebase-13.4.0/` |
| `outils/donnees-fictives/` | Mode données fictives (phase 1, décision 0002) : faux SDK Firebase branché par une import map, données inventées, serveur local sur 127.0.0.1:8010. Jamais chargé par le site publié (tests de sécurité). |
| `js/dialogs.js` | Fenêtres de l'appli (`askConfirm`, `askText`, `showMessage`, élément `<dialog>`) à la place de `confirm` / `prompt` / `alert` (M9) |
| `js/currency.js` | Taux de change (open.er-api.com, cache) et convertisseur |
| `js/flight-api-config.js` + `flight-api/` | URL du Worker de vols ; le Worker (`src/index.js`) garde la clé RapidAPI en secret |
| `js/pwa.js`, `sw.js`, `manifest.json` | PWA ; `sw.js` : page en réseau d'abord, reste en cache d'abord, externe non mis en cache. Le précache doit contenir **l'adresse exacte** que demande `index.html` (`js/app.js?v=…`, `css/app.css?v=…` : changer le `?v=` aux deux endroits) et chaque fichier doit exister (casse comprise), y compris les images appelées par les CSS et les scripts : `tests/service-worker.test.mjs` le vérifie |
| `vendor/firebase-13.4.0/` | SDK Firebase hébergé avec le site (ouverture sans réseau), Apache 2.0, allégé aux fonctions utilisées par `outils/firebase/fabriquer.mjs` à partir du paquet npm ; ne pas modifier à la main. |
| `vendor/fontawesome-free-6.4.0/` | Font Awesome Free 6.4.0 hébergé dans le projet (E1, icônes hors connexion) : `css/all.min.css`, 4 polices `woff2`, `LICENSE.txt` (icônes CC BY 4.0, polices OFL 1.1, code MIT). Fichiers identiques au paquet npm officiel, empreintes figées dans `tests/icons.test.mjs` : ne jamais les modifier (une autre version = un autre dossier) |
| `css/app.css` | Point d'entrée : `@layer epure-force, legacy, epure;` puis `@import` des 4 fichiers |
| `css/epure.css` | Design system actuel (jetons `--ep-*`) |
| `css/epure-force.css` | Uniquement des `!important` pour battre l'ancien CSS |
| `css/base.css` | Socle : ce qui reste utile de l'ancien CSS (couche `legacy`) ; ne rien y ajouter |
| `docs/firebase/regles-publiees-2026-12-20.rules` | Règles n° 1, gardées et testées pour un retour en arrière. `firestore.rules` = ces règles, plus M2, M3 et le droit d'effacer ses données (`tests/email-confirme.test.mjs`) |
| `confidentialite.html`, `css/confidentialite.css` | Page de confidentialité et mentions légales, sans script. À mettre à jour avec chaque nouveau service ou nouvelle donnée ; `npm run avant-publication` vérifie qu'elle est complète |
| `firestore.rules`, `firebase.json`, `.firebaserc` | Règles Firestore (projet `getready-77e40`) |
| `package.json` | Outils de **test** seulement (depuis le lot 0.5) : `firebase`, `@firebase/rules-unit-testing`. Le site n'en charge rien |
| `tests/*.test.mjs` | 23 fichiers `node:test` (simulations sans réseau, découpent `app.js` par son texte) : 272 tests, aucun « échec attendu » |
| `tests/emulator/*.test.mjs` | Dans l'émulateur (projets `demo-*`) : règles Firestore, contrat du SDK, synchronisation de bout en bout et scénarios des relectures (vrai `firebase-sync.js` + vrai SDK, harnais `tests/emulator/aides/harnais-sync.mjs`) : 70 tests, dont 5 « échecs attendus » (C1, E6 ×3, M12) |

Données : un séjour = un objet JSON `appData` (`tripTitle`, `tripStart`/`tripEnd` en ISO, `tripType`, `tripGroup`, `budgetCurrency`, `budgetPeople`, `programme[].jours` et `activites[].date` en texte court « 23 déc. » **sans année**, `checklist`, `checklistsJour`, `budget`, `billets`, `infos`, `vols`, `transports`, `preferences`).
Stockage local : `voyage_data`, `voyage_japon_data` (copie ancienne version), `getready_local_trip_data_*`, `getready_local_data_context`, `getready_pending_cloud_save_*` (brouillons non synchronisés), `getready_cloud_save_archive_*`, `getready_active_trip_{uid}`, `getready_ancienne_demo` (ancienne démo mise de côté), `voyage_currency_rates`, `getready_sidebar_collapsed`, démo `getready_demo_japon_v1` (les anciennes clés `cap_commun_demo_newyork_v1`, `cap_commun_demo_lisbonne_v2` et `cap_commun_demo_lisbonne` sont effacées au chargement). Toute migration doit couvrir aussi les brouillons.
Firestore : `userTrips/{ownerUid}` (séjour historique), `userTrips/{ownerUid}/trips/{tripId}`, sous-collections `members/{uid}`, invitations `tripInvites/{jeton}`. Chaque sauvegarde réécrit **tout** le document (`setDoc`).

## Commandes

```bash
python3 -m http.server 8000          # lancer, puis http://localhost:8000/?demo=japon
npm test                             # = node --test tests/*.test.mjs (« node --test tests/ » échoue avec Node 22+)
npm run test:emulator                # tests à l'émulateur Firestore (démarre, teste, arrête ; ~1 min)
npm run test:emulator:eager          # les mêmes, cache du SDK vidé dès la fin d'une écoute : les deux doivent passer
npm run fictif                       # phase 1 : site sur http://127.0.0.1:8010 avec un faux Firebase local (outils/donnees-fictives/LISEZMOI.md)
npm run test:firebase-reel           # le vrai Firebase du site dans Chrome, contre les émulateurs ; ANCIEN=<dossier> essaie un changement de version
node outils/firebase/fabriquer.mjs   # refait vendor/firebase-<version>/ depuis le paquet npm (après un changement de version)
npm run lint                         # relecture automatique du code (ESLint) ; doit rester sans signalement
npm run vitesse                      # Lighthouse sur dist/ (après npm run build) ; demande la commande lighthouse, sinon GitHub la lance
npm run build                        # version construite dans dist/ (Vite) ; npm run fictif -- --construit la sert avec les données inventées
npm run dev                          # Vite sert le site tel quel sur http://localhost:8000 (travail)
git status && git log -5             # état du dépôt
```

Tests à l'émulateur, prérequis : Node ≥ 24.14 ; `npm ci` une fois (installe exactement `package-lock.json`) ; Java ≥ 21 (`java -version` ; JRE Temurin dans `~/Library/Java/JavaVirtualMachines`) ; firebase-tools 15.37.0 (Homebrew `firebase-cli`, qui télécharge l'émulateur 1.22.0, 137 Mo, au premier lancement ; `brew pin firebase-cli` évite une mise à jour surprise) ; ports libres 8080, 4400, 4500, 9150 (et 4000 avec `npm run emulator`).
- Rien ne sort de la machine : `@firebase/rules-unit-testing` ne parle qu'à l'émulateur, avec des projets `demo-*`. Mais `npm run emulator` ne redirige **pas** le site local, qui parle toujours au vrai projet.
- Un test `expectFailure` reproduit un bug connu : il « échoue comme prévu » et la suite reste verte. Quand la correction le fait passer, la suite devient rouge : retirer le marqueur dans le même commit que la correction. Fin d'étape = `fail 0` et plus aucun `EXPECTED FAILURE` pour les bugs corrigés.
- Ne jamais lancer `npm audit fix --force` : les 5 alertes viennent de `@grpc/grpc-js` côté serveur (sans risque pour nos tests en local) et la commande rétrograderait `firebase` et casserait les tests.

Vérifier : parcours réels, 375 / 768 / 1366 px, clair et sombre, les deux démos, aucune erreur console, aucun débordement horizontal de 320 à 1920 px ; axe et Lighthouse mobile quand c'est pertinent.
Astuce : naviguer avec `document.querySelector('.nav-item[data-tab="budget"]').click()` ; ouvrir une fenêtre via un bouton `data-action="openModal"`.
Piège : en local, le service worker sert les fichiers depuis son cache ; après une modification, lancer `npm run versions`, ou tester sur une origine neuve (autre port, ex. 8001).
Le port 8000 est une origine autorisée par le Worker de vols : garde-le.

## Conventions du code actuel

- **Aucun JavaScript dans le HTML.** Boutons : `data-action="nomDeFonction"`, arguments JSON dans `data-action-args`, options `data-action-target`, `data-action-event`… Un écouteur délégué n'appelle que les fonctions de la liste blanche `const ACTIONS = { … }` (fin de `app.js`). **Toute nouvelle action doit y être ajoutée**, ou dans la liste de sa page (`js/pages/`).
- Toute donnée affichée en HTML passe par `esc()` ; tout lien par `safeUrl()` (http/https seulement).
- CSS : le nouveau style va dans `epure.css` (couche `epure`) ; `epure-force.css` seulement pour battre un `!important` ancien.
- **Après chaque changement du site** : `npm run versions`. Un seul numéro `?v=` sur tous les scripts et styles, même ceux appelés entre eux, et un nouveau `CACHE_VERSION`. Sinon, un appareil déjà utilisé mélange ses anciens fichiers et les nouveaux (`tests/versions.test.mjs`).
- Textes : tutoiement, casse de phrase, langage courant. Couleur réservée aux icônes et à l'accent.
- Supprimer = bandeau « Supprimé : … · Annuler » 7 s, pas de fenêtre de confirmation.
- Tests : ils découpent une fonction par son texte. Renommer ou déplacer une fonction peut casser un test sans bug : adapter le test sans le vider de son sens.

## Garde-fous non négociables

1. **Aucune perte de données.** Migrations rétrocompatibles, testées sur données réalistes, réversibles ; garder les anciennes valeurs jusqu'à confirmation.
2. **Git, GitHub et consoles.**
   - Une branche par lot (`lot-0-5-correctifs`, `lot-1a-outillage`…), commits **locaux** fréquents et clairs. **Décision de Mohamed du 20/12/2026 : l'agent envoie lui-même les branches sur GitHub et ouvre les Pull Requests.** Merge dans `main` et déploiement : seulement après un « oui » de Mohamed à chaque fois, car le site change pour tout le monde. **Le site en ligne est la nouvelle version depuis le 20/12/2026** (Pull Request n° 25) : toute règle Firestore publiée doit rester compatible avec `main`.
   - **Console Firebase** : tu peux la consulter (règles publiées, index, état). Tu ne la modifies que pour une action écrite dans le plan du lot ou dans `docs/A-ACTIVER-PLUS-TARD.md`, après les tests prévus (émulateur pour les règles), et après avoir décrit l'action exacte à Mohamed et reçu son « oui » dans la conversation, **à chaque fois**. Jamais : supprimer des données, des utilisateurs ou des collections, changer l'offre ou la facturation, modifier les réglages du projet ou de l'authentification hors plan.
   - Pas de connexion à sa place : s'il faut se connecter (Firebase, Cloudflare, Google), c'est Mohamed qui le fait.
   - Cloudflare et GitHub : aucune action dans leurs consoles ; prépare les commandes et les étapes.
3. `main` reste publiable à tout moment ; pendant une migration, l'ancienne version marche jusqu'à ce que la nouvelle fasse au moins aussi bien.
4. **Aucun secret** dans le code ni dans Git (secrets du Worker ou `.env` ignoré). Ne jamais afficher une clé. La clé OpenAI n'est jamais collée dans la conversation.
5. **Budget 0 €** : services gratuits sans carte bancaire. Sinon : alternative gratuite ou interrupteur désactivé + `docs/A-ACTIVER-PLUS-TARD.md`.
6. `firestore.rules`, la config Firebase et `flight-api/wrangler.toml` ne changent qu'avec des tests (émulateur) et l'accord de Mohamed. `firestore.rules` = les règles en ligne depuis le 20/12/2026 ; publier demande un « oui » de Mohamed à chaque fois.
7. Aucune fonctionnalité supprimée sans remplacement meilleur. Les démos marchent toujours ; une donnée de démo n'est jamais présentée comme réelle ; pas de faux zéro.
8. Ne jamais toucher au dossier `GetReady-SAUVEGARDE` (introuvable sur le Mac le 14/12/2026 : ne pas compter dessus).
9. Vie privée : rien de personnel dans les URL, pas de traceur publicitaire, mesure d'audience sans cookies ou avec consentement.

Demande l'accord de Mohamed pour : le plan d'architecture, un changement d'hébergement ou de base de données, toute migration de données réelles, la suppression d'une fonctionnalité, toute dépense. Le reste : décider, documenter (`docs/decisions/`), avancer.

## Méthode pour chaque lot

1. Relire la mémoire et le code concerné ; créer la branche du lot.
2. Plan court dans le journal (mode Plan pour les gros lots).
3. Petites étapes, un commit local par étape qui fonctionne.
4. Tests ajoutés ou adaptés à chaque changement de comportement ; toute la suite passe.
5. Vérification navigateur (voir « Commandes »).
6. Changement important : relecture par un sous-agent (ou une nouvelle conversation) qui ne l'a pas écrit, puis corrections.
7. Mise à jour de la mémoire, commit.
8. Compte rendu simple : ce qui change pour l'utilisateur, comment tester, ce qui reste, ce qui demande une décision, et si le lot est prêt à être transféré sur GitHub.

**« Fini »** = tests verts (+ tests des nouveaux comportements) ; zéro erreur console et zéro débordement de 320 à 1920 px en clair et sombre ; axe sans violation sérieuse ou critique ; Lighthouse mobile ≥ 90 partout et ≥ 95 en accessibilité ; synchro, invitations, démos, exports et PWA sans régression ; données migrées sans perte ; mémoire à jour ; travail commité.

## Fichiers de mémoire

- `docs/JOURNAL.md` — carnet de bord, entrée la plus récente en haut, avec la PROCHAINE ÉTAPE.
- `docs/FEUILLE-DE-ROUTE.md` — tous les lots, cases à cocher, statut.
- `docs/decisions/` — une fiche par décision structurante (0001, 0002…).
- `docs/A-ACTIVER-PLUS-TARD.md` — ce qui demande un service payant ou une action de Mohamed (dont le transfert sur GitHub).
- `docs/BTS/realisations.md` — explications pédagogiques de chaque lot pour l'oral.
- `docs/MODE-EMPLOI-CODEX.md` — réglages de Codex et prompts à coller (pour Mohamed).
- Archives : `docs/PROMPT-contexte-GetReady.md`, `docs/PROMPT-ameliorations-GetReady.md`.

## État actuel

- **Organisation en deux phases** (lire `NOTES_PROJET.md`, sections 2 et 3) :
  - **Décidé par Mohamed le 17/12/2026 :** phase 1, en cours = design et fonctionnalités, avec des **données fictives en local à la place de Firebase** ; phase 2, après validation de la phase 1 = sécurité, Firebase et tout ce qui va avec.
  - **Validé par Mohamed le 17/12 :** phase 1 = l'appli existante ; lot 1c en phase 2 ; une seule branche `phase-1-design`. Données fictives : nouvelle façon proposée (faux SDK Firebase, `docs/decisions/0002-donnees-fictives.md`), à valider.
  - **Piège du cache en local :** après une modification, `npm run versions` (tous les fichiers portent le même `?v=`).
  - **Pendant la phase 1 :** ne modifie pas ce qui lit ou écrit dans Firebase (dans `js/firebase-sync.js` : connexion, synchronisation, séjours, invitations, membres ; `firestore.rules`, `firebase.json`, `.firebaserc` ; la console), ni `flight-api/`, ni GitHub. Tu peux changer les **textes, le HTML et le style** des écrans écrits dans `js/firebase-sync.js` (panneau Compte, Partager, connexion, fenêtres), sans toucher à leur logique ; vérifie alors avec `npm run test:emulator` et `:eager`. Les parcours réels avec compte doivent marcher comme avant.
- Lot 0 terminé ; **0001 acceptée le 06/12/2026** (option A ; bascule GitHub Actions à décider par Mohamed à la fin du lot 1a ; Font Awesome gardé ; présence de séjours d'autres personnes dans Firestore inconnue).
- Lot **0.5 — correctifs urgents** sur `lot-0-5-correctifs`. Étapes 1 et 2 faites (émulateur ; C2, M11, M13 corrigés, puis les constats D1–D3 de la contre-relecture) ; **Travail en cours : phase 1**, sur la branche `phase-1-design` (créée le 17/12 ; `lot-0-5-correctifs` ne reçoit plus de commits). Le lot 0.5 est **en pause** jusqu'à la phase 2 (C1, E6, M12, E2, et E7 pour un séjour partagé ; la partie locale de E7 est en phase 1). **M9 terminé le 17/12** (émulateur 70/70, navigateur, relecture, corrections ; 280 tests). Mode données fictives fait le 17/12 (`npm run fictif`, décision 0002). Tour complet fait le 18/12 : **défauts à corriger, liste à cocher dans `docs/phase-1/tour-complet.md`** (chaque correction avec son test) ; T2 à T33, T40 à T46, T48 à T100, T107 à T114 faits le 19/12, suite : copie automatique avant l'import ; T47 attend une photo choisie par Mohamed ; le reste de la liste est en phase 2.
- Démo publique unique : **« Printemps au Japon »** (`?demo=japon`, fictive) ; les anciens liens New York et Lisbonne y mènent.
- Design et UX (06/12/2026) : étiquettes et noms accessibles, écran d'attente pendant le chargement d'un séjour, itinéraire plus lisible sur téléphone ; icônes hors connexion (E1, Font Awesome dans `vendor/`) ; l'accueil s'appelle « Accueil » partout et les photos sont en WebP (choix de Mohamed, 19/12).
- Point 0 (console Firebase) fait le 06/12/2026 : exemption d'index créée ; règles publiées = version du 14/11 (sans les séjours multiples) ; **ne pas publier avant l'étape 4**.
- M14 : dans le navigateur de Mohamed, l'ancienne démo « Lisbonne entre copines 🌞 » a été retirée et son voyage au Japon remis en ligne (06/12/2026, avec son accord). Ailleurs (22/12/2026) : `js/ancienne-demo.js` la reconnaît, la met de côté (`getready_ancienne_demo`) avant la lecture du séjour et toute synchronisation, puis l'appli propose de l'effacer. Ne jamais l'envoyer en ligne. Si ce navigateur a déjà relié ses données à un compte (`getready_local_data_context`), rien n'est touché.
- Problèmes ouverts les plus graves : C1, E5 (règles à publier), E6, E7 (journal du 06/12/2026).
