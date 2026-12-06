# CLAUDE.md — GetReady

> Lu automatiquement au début de chaque session. Reste court (< 200 lignes) et conforme au code réel.
> Remplace `docs/PROMPT-contexte-GetReady.md` (archivé). Réponds en français simple : Mohamed n'est pas développeur expert.

## Le produit en 10 lignes

GetReady est une application web (PWA) pour préparer un voyage ou un séjour, seul ou à plusieurs, du projet jusqu'au retour.
Six pages : Accueil, Itinéraire, Préparatifs, Budget, Carnet, Réglages. Téléphone d'abord, installable, en français, on tutoie.
Comptes et partage par Firebase (Auth + Firestore) : séjours multiples, invitations par e-mail, rôles owner / editor, synchronisation en direct.
Deux démos sans compte : `?demo=newyork` (Noël à New York, données fictives) et `?demo=lisbonne`. `&reset=1` remet la démo à zéro.
Recherche de vol par numéro via un relais Cloudflare Worker (`flight-api/`, clé côté serveur).
Services gratuits sans clé : Open-Meteo (météo), open.er-api.com (taux), Google Maps intégré.
Publié par GitHub Pages depuis `main` : https://getready-app.github.io/getready/
Projet BTS SIO SLAM de Mohamed Aiteur (oral dans ~2 ans). Objectif : un vrai produit, la meilleure appli de préparation de voyage.
Identité actuelle : violette (refonte « épurée »). Budget : 0 €.
Mission complète, vision et feuille de route : `docs/FEUILLE-DE-ROUTE.md` et `docs/decisions/`.

## Où on travaille (plusieurs outils, une seule mémoire)

- Le dossier du projet est `~/Documents/YnovCampus/ProjetBTS/GetReady` sur le Mac de Mohamed.
- On peut y travailler avec Claude Code dans VS Code, avec Claude dans l'appli de bureau (dossier connecté), ou avec un autre agent (`AGENTS.md` renvoie ici).
- La mémoire est **dans le dépôt** : ce fichier, `docs/JOURNAL.md`, `docs/FEUILLE-DE-ROUTE.md`. Quel que soit l'outil, on lit et on met à jour ces fichiers.
- Ne jamais travailler en même temps dans deux outils sur la même branche.

## Rituel de session

1. Début : lire ce fichier, les **deux dernières entrées** de `docs/JOURNAL.md`, `docs/FEUILLE-DE-ROUTE.md`, puis `git status` et `git log -5`.
2. Quand Mohamed dit « reprends » : enchaîner sur la PROCHAINE ÉTAPE notée en haut du journal.
3. Fin de session (ou conversation longue) : nouvelle entrée en haut du journal, cases de la feuille de route, ce fichier si quelque chose a changé, `docs/BTS/realisations.md` à la fin d'un lot, puis commit.

## Architecture actuelle (06/12/2026, avant le lot 1)

Site statique, HTML + CSS + JavaScript natif en modules ES, **sans build ni dépendance npm**.

| Fichier | Rôle |
|---|---|
| `index.html` (1 160 lignes) | Toutes les pages `#page-accueil`, `#page-programme`, `#page-checklist`, `#page-budget`, `#page-infos`, `#page-settings`, l'écran de connexion `#auth-gate` et 13 fenêtres `div.modal[role=dialog]` |
| `js/app.js` (5 738 lignes) | Tout le reste : données (`appData`), rendu des pages, dates, budget, exports, démos, actions |
| `js/firebase-sync.js` (1 323 lignes) | Connexion, synchronisation `onSnapshot`, séjours multiples, invitations, panneau Compte. SDK Firebase 10.12.2 chargé depuis gstatic |
| `js/currency.js` | Taux de change (open.er-api.com, cache) et convertisseur |
| `js/flight-api-config.js` + `flight-api/` | URL du Worker de recherche de vols ; le Worker (`src/index.js`) garde la clé RapidAPI en secret |
| `js/pwa.js`, `sw.js`, `manifest.json` | PWA ; `sw.js` : page en réseau d'abord, reste en cache d'abord, externe non mis en cache |
| `css/app.css` | Point d'entrée : `@layer epure-force, legacy, epure;` puis `@import` des 4 fichiers |
| `css/epure.css` | Design system actuel (jetons `--ep-*`) |
| `css/epure-force.css` | Uniquement des `!important` pour battre l'ancien CSS |
| `css/styles.css`, `css/getready-shell.css` | Ancien CSS (couche `legacy`), à supprimer au lot 1 |
| `firestore.rules`, `firebase.json`, `.firebaserc` | Règles Firestore (projet `getready-77e40`) |
| `tests/*.test.mjs` | 19 fichiers, 180 tests `node:test` qui découpent `app.js` par son texte |

Données : un séjour = un objet JSON `appData` (`tripTitle`, `tripStart`/`tripEnd` en ISO, `tripType`, `tripGroup`, `budgetCurrency`, `budgetPeople`, `programme[].jours` et `activites[].date` en texte court « 23 déc. » **sans année**, `checklist`, `checklistsJour`, `budget`, `billets`, `infos`, `vols`, `transports`, `preferences`).
Stockage local : `voyage_data`, `voyage_japon_data` (copie ancienne version), `getready_local_trip_data_*`, `getready_local_data_context`, `getready_pending_cloud_save_*` (brouillons non synchronisés), `getready_cloud_save_archive_*`, `getready_active_trip_{uid}`, `voyage_currency_rates`, `getready_sidebar_collapsed`, démos `cap_commun_demo_newyork_v1`, `cap_commun_demo_lisbonne_v2` (et ancien `cap_commun_demo_lisbonne`). Toute migration doit couvrir aussi les brouillons.
Firestore : `userTrips/{ownerUid}` (séjour historique), `userTrips/{ownerUid}/trips/{tripId}`, sous-collections `members/{uid}`, invitations `tripInvites/{jeton}`. Chaque sauvegarde réécrit **tout** le document (`setDoc`).

Architecture cible et plan de migration : `docs/decisions/0001-architecture.md` (proposée, en attente d'accord).

## Commandes

```bash
python3 -m http.server 8000          # lancer, puis http://localhost:8000/?demo=newyork
node --test tests/*.test.mjs         # tests (180). Attention : « node --test tests/ » échoue avec Node 22+
git status && git log -5             # état du dépôt
```

Vérifier dans un navigateur (Playwright) : parcours réels, 375 / 768 / 1366 px, clair et sombre, les deux démos, aucune erreur console, aucun débordement horizontal de 320 à 1920 px ; axe et Lighthouse mobile quand c'est pertinent.
Astuce Playwright : naviguer avec `document.querySelector('.nav-item[data-tab="budget"]').click()` ; ouvrir une fenêtre via un bouton `data-action="openModal"`.

## Conventions du code actuel

- **Aucun JavaScript dans le HTML.** Boutons : `data-action="nomDeFonction"`, arguments JSON dans `data-action-args`, options `data-action-target`, `data-action-event`… Un écouteur délégué n'appelle que les fonctions de la liste blanche `const ACTIONS = { … }` (fin de `app.js`). **Toute nouvelle action doit y être ajoutée.**
- Toute donnée affichée en HTML passe par `esc()` ; tout lien par `safeUrl()` (http/https seulement).
- CSS : le nouveau style va dans `epure.css` (couche `epure`) ; `epure-force.css` seulement pour battre un `!important` ancien.
- **À chaque publication** : incrémenter `CACHE_VERSION` dans `sw.js`, le `?v=` de `css/app.css` et de `js/app.js` dans `index.html` (et la liste de précache de `sw.js`).
- Textes : tutoiement, casse de phrase, langage courant. Couleur réservée aux icônes et à l'accent.
- Supprimer = bandeau « Supprimé : … · Annuler » 7 s, pas de fenêtre de confirmation.
- Tests : ils découpent une fonction par son texte. Renommer ou déplacer une fonction peut casser un test sans bug : adapter le test sans le vider de son sens.

## Garde-fous non négociables (résumé de la mission)

1. **Aucune perte de données.** Migrations rétrocompatibles, testées sur données réalistes, réversibles ; garder les anciennes valeurs jusqu'à confirmation.
2. **Git** : une branche par lot (`lot-1a-outillage`…), commits locaux fréquents et clairs. **Jamais** de push, de merge dans `main`, de déploiement, ni de modification dans les consoles Firebase, Cloudflare ou GitHub : préparer les commandes, Mohamed les lance.
3. `main` reste publiable à tout moment ; pendant une migration, l'ancienne version marche jusqu'à ce que la nouvelle fasse au moins aussi bien.
4. **Aucun secret** dans le code ni dans Git (secrets du Worker ou `.env` ignoré). Ne jamais afficher une clé. La clé OpenAI n'est jamais collée dans la conversation.
5. **Budget 0 €** : services gratuits sans carte bancaire. Sinon : alternative gratuite ou interrupteur désactivé + `docs/A-ACTIVER-PLUS-TARD.md`.
6. `firestore.rules`, la config Firebase et `flight-api/wrangler.toml` ne changent qu'avec des tests (émulateur) et l'accord de Mohamed.
7. Aucune fonctionnalité supprimée sans remplacement meilleur. Les démos marchent toujours ; une donnée de démo n'est jamais présentée comme réelle ; pas de faux zéro.
8. Ne jamais toucher au dossier `GetReady-SAUVEGARDE`.
9. Vie privée : rien de personnel dans les URL, pas de traceur publicitaire, mesure d'audience sans cookies ou avec consentement.

Demande l'accord de Mohamed pour : le plan d'architecture, un changement d'hébergement ou de base de données, toute migration de données réelles, la suppression d'une fonctionnalité, toute dépense. Le reste : décider, documenter (`docs/decisions/`), avancer.

## Méthode pour chaque lot

1. Relire la mémoire et le code concerné ; créer la branche du lot.
2. Plan court dans le journal.
3. Petites étapes, un commit par étape qui fonctionne.
4. Tests ajoutés ou adaptés à chaque changement de comportement ; toute la suite passe.
5. Vérification navigateur (voir « Commandes »).
6. Changement important : relecture par un sous-agent qui ne l'a pas écrit, puis corrections.
7. Mise à jour de la mémoire, commit.
8. Compte rendu simple : ce qui change pour l'utilisateur, comment tester, ce qui reste, ce qui demande une décision.

**« Fini »** = tests verts (+ tests des nouveaux comportements) ; zéro erreur console et zéro débordement de 320 à 1920 px en clair et sombre ; axe sans violation sérieuse ou critique ; Lighthouse mobile ≥ 90 partout et ≥ 95 en accessibilité ; synchro, invitations, démos, exports et PWA sans régression ; données migrées sans perte ; mémoire à jour ; travail commité.

## Fichiers de mémoire

- `docs/JOURNAL.md` — carnet de bord, entrée la plus récente en haut, avec la PROCHAINE ÉTAPE.
- `docs/FEUILLE-DE-ROUTE.md` — tous les lots, cases à cocher, statut.
- `docs/decisions/` — une fiche par décision structurante (0001, 0002…).
- `docs/A-ACTIVER-PLUS-TARD.md` — ce qui demande un service payant ou une action de Mohamed.
- `docs/BTS/realisations.md` — explications pédagogiques de chaque lot pour l'oral.
- Archives : `docs/PROMPT-contexte-GetReady.md`, `docs/PROMPT-ameliorations-GetReady.md`.

## État actuel

- Branche : `lot-0-memoire-audit` (lot 0 terminé, en attente de l'accord de Mohamed sur `docs/decisions/0001-architecture.md`, 5 questions).
- Prochain lot proposé : **0.5 — correctifs urgents** (données, règles, hors ligne), puis lot 1. Ne rien commencer avant l'accord.
- Problèmes ouverts les plus graves : C1, C2, E5, E6, E7 (voir le journal du 06/12/2026). Ne pas publier `firestore.rules` avant les tests du lot 0.5.
