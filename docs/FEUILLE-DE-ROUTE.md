# Feuille de route — GetReady

> Remplace la liste de `docs/PROMPT-ameliorations-GetReady.md`.
> Statuts : **à faire** · **en cours** · **fait** · **en attente** (d'une décision ou d'une action de Mohamed).
> Une branche par lot ou sous-lot. Les détails techniques du lot 1 sont dans `docs/decisions/0001-architecture.md`.
> Repères d'audit (C1, E1…) : voir l'entrée du 06/12/2026 dans `docs/JOURNAL.md`.

## Vue d'ensemble

| Lot | Thème | Statut |
|---|---|---|
| 0 | Mémoire et audit | **fait** — 0001 acceptée le 06/12/2026 |
| 0.5 | Correctifs urgents (données, règles, hors ligne) | **en cours** (validé le 06/12/2026) |
| 1 | Fondations (1a à 1f) | à faire |
| 2 | Socle produit | à faire |
| 3 | Cœur de l'expérience | à faire |
| 4 | Groupe | à faire |
| 5 | Effet waouh | à faire |
| 6 | Lancement | à faire |
| 7 | IA (désactivée tant qu'il n'y a pas de budget) | à faire |

## Urgent — en dehors des lots

- [ ] **Liste des séjours cassée en ligne** (E5) : créer l'exemption d'index `members.uid` (groupe de collections) et copier les règles publiées pour comparaison — actions de Mohamed, étapes dans `A-ACTIVER-PLUS-TARD.md` (point 0). Publication des règles : seulement après les tests du lot 0.5
- [ ] Ajouter `firestore.indexes.json` et le déclarer dans `firebase.json` pour versionner l'index — avec accord (configuration Firebase)

## Lot 0 — Mémoire et audit · `lot-0-memoire-audit` · fait

- [x] `CLAUDE.md`, `AGENTS.md`, journal, feuille de route, `docs/decisions/`, `docs/A-ACTIVER-PLUS-TARD.md`, `docs/BTS/realisations.md`
- [x] Anciens prompts marqués « archivé » / « remplacé »
- [x] Tests existants lancés (180 / 180)
- [x] Audit navigateur : 72 combinaisons pages + 52 cas de fenêtres, axe, Lighthouse
- [x] Audit du code : sécurité, données, performance, accessibilité
- [x] Architecture cible et plan de migration (`0001-architecture.md`)
- [x] Passage à Codex comme outil principal : `AGENTS.md` principal, `CLAUDE.md` l'importe, `docs/MODE-EMPLOI-CODEX.md`
- [x] **Accord de Mohamed sur 0001** — 06/12/2026 : option A, dates, Font Awesome, lot 0.5 complet ; bascule GitHub Actions à décider à la fin du lot 1a

## Lot 0.5 — Correctifs urgents, sans build · `lot-0-5-correctifs` · en cours

- [ ] Émulateur Firestore (`firebase-tools`, Java) + tests qui reproduisent C2, E6, M11 avant correction
- [ ] C2 : l'écho local n'est plus une confirmation, brouillon gardé jusqu'à confirmation, erreur affichée ; M11 : `localPendingSave` remis à zéro, instantanés obsolètes ignorés
- [ ] C1 (atténuation) : transaction + champ `revision`, pas d'écrasement silencieux — accord de Mohamed (champ ajouté dans Firestore)
- [ ] E6 : une invitation n'ouvre que le séjour visé (règles + tests émulateur) ; règles publiées par Mohamed après comparaison (E5)
- [ ] E7 : sauvegarde automatique avant import JSON, message clair pour un séjour partagé
- [ ] E1 : Font Awesome hébergé dans le dépôt et mis en cache
- [ ] E2 : appli ouverte avec les données du navigateur si Firebase ne charge pas
- [ ] Aucune régression : 180 tests + vérification navigateur

## Lot 1 — Fondations · à faire

### 1a — Outillage, intégration continue, service worker généré · `lot-1a-outillage`
- [ ] `package.json`, `.nvmrc`, Vite sert le site actuel à l'identique (port 8000), `npm run build` → `dist/`, fichiers statiques copiés sans être déplacés
- [ ] Service worker généré (vite-plugin-pwa) : précache versionné, pas de cache des erreurs, suppression des caches `cap-commun-cache-*`, « Nouvelle version disponible » (M6)
- [ ] Prettier et ESLint (sans formater `js/` avant 1b), TypeScript strict pour `src/`
- [ ] Vitest ; l'ancienne suite `node:test` tourne toujours
- [ ] Playwright : fumée (2 démos × 6 pages × 3 tailles × 2 thèmes), axe avec liste des problèmes connus, 4 parcours démo, hors ligne sur la version construite
- [ ] GitHub Actions : lint, tests, émulateur, build, Playwright, Lighthouse CI
- [ ] Workflow de publication GitHub Pages prêt (bascule par Mohamed, voir `A-ACTIVER-PLUS-TARD.md`) — **décision de Mohamed attendue à la fin du 1a**

### 1b — Store central et découpage d'`app.js` · `lot-1b-decoupage`
- [ ] Fonctions pures dans `src/domain/` (dates, budget, remboursements, exports, filtres, accueil) + tests qui les importent
- [ ] 180 anciens tests portés sans perte de cas (M10)
- [ ] `src/data/store.ts` + stockage local (mêmes clés) ; `firebase-sync.js` passe par le store
- [ ] Rendu découpé par page (`src/ui/legacy/`), registre d'actions par page
- [ ] Parité Playwright : interface identique

### 1c — Dates ISO, fuseaux et migration · `lot-1c-dates`
- [ ] Modèle : `days` ISO, `day` + `time`, `timeZone` IANA ; affichage via `Intl` (M1)
- [ ] Migration `schemaVersion` 1 → 2, pure, testée sur démos + cas limites
- [ ] Sauvegarde avant migration (brouillons compris), double écriture des anciens champs, empreinte pour détecter les modifications faites par une ancienne version, comparaison normalisée, retour arrière documenté
- [ ] Firestore : migration à la lecture derrière un interrupteur — **activation réelle avec accord de Mohamed**
- [ ] Avant d'activer : vérifier s'il existe des séjours d'autres personnes (nombre de comptes dans *Authentication*, sans ouvrir les séjours) — Mohamed ne le sait pas (06/12/2026)

### 1d — CSS unifié et icônes embarquées · `lot-1d-css`
- [ ] `tokens.css` + composants de base
- [ ] Migration page par page avec captures comparées ; suppression de `styles.css`, `getready-shell.css`, `epure-force.css`, des `!important` et des 54 styles en ligne (M8)
- [ ] Icônes SVG embarquées, seulement celles utilisées (style Font Awesome conservé, sauf choix contraire), y compris celles posées par le CSS (F2)
- [ ] Contrastes AA (calendrier), photos WebP/AVIF + `srcset`, précache allégé (E3)

### 1e — Fenêtres `<dialog>` et fin des boîtes natives · `lot-1e-dialogues`
- [ ] Composant fenêtre `<dialog>` pour les 13 fenêtres (F1)
- [ ] `askConfirm()` / `askText()` à la place des 9 `prompt` / `confirm` / `alert` ; création de séjour par formulaire (M9)
- [ ] Corrections axe : 25 champs sans étiquette, grille du calendrier, noms accessibles (E4)

### 1f — Résilience et finitions · `lot-1f-resilience`
- [ ] Mode hors connexion complet de la coquille : bandeau, modifications en attente visibles, nouvelle tentative (suite de E2)
- [ ] Indicateur de synchronisation toujours visible
- [ ] SDK Firebase via npm (évaluer son cache local persistant avant Dexie), `meta description` (F4), CSP si possible (F2)
- [ ] Lighthouse mobile ≥ 90 partout, ≥ 95 accessibilité (E3, E4)

## Lot 2 — Socle produit · à faire

- [ ] **Fin des écrasements entre collaborateurs** (C1, suite de l'atténuation du lot 0.5) : fiche `0002`, écritures par élément ou fusion contrôlée, tests à l'émulateur — accord de Mohamed (structure Firestore)
- [ ] Règles Firestore testées à l'émulateur, validation des types et tailles, moindre privilège (M3)
- [ ] Vérification de l'adresse e-mail exigée pour accepter une invitation (M2)
- [ ] Premiers écrans en Vue 3 (îlots) selon 0001
- [ ] Profil : prénom, devise et langue par défaut, ville de départ
- [ ] Assistant de création de séjour en 3 étapes (où et quand → avec qui → type), aussi au premier lancement
- [ ] Modèles de séjour (week-end, famille, road trip, pro, événement, scolaire) qui pré-remplissent budget, préparatifs, carnet
- [ ] « Mes séjours » complet (photo, progression, prochaine échéance, statut, archivage)
- [ ] Page d'accueil publique qui donne envie, création de compte sans friction
- [ ] RGPD : mentions légales, confidentialité, export et suppression du compte, liste des services tiers

## Lot 3 — Cœur de l'expérience · à faire

- [ ] Itinéraire interactif sur carte libre (MapLibre + OpenFreeMap / OpenStreetMap), glisser-déposer entre les jours, temps de trajet estimés
- [ ] Alertes de conflits (chevauchements, journée surchargée), fuseaux horaires visibles
- [ ] Mode « Aujourd'hui » : prochain rendez-vous, trajet, billet à présenter, météo, adresse à montrer au taxi, boutons Itinéraire et Appeler, dépense en un geste
- [ ] Hors ligne complet : IndexedDB (cache local de Firestore et/ou Dexie, choix documenté), file de synchronisation, gestion des conflits, indicateur
- [ ] Budget avancé : plafonds et alertes, taux datés avec source, remboursements minimisés, bilan CSV/PDF
- [ ] Préparatifs intelligents (destination, saison, durée, type, météo) et documents de voyage avec dates d'expiration
- [ ] Remplacer le proxy tiers `allorigins` par une route du Worker (M5) ; limite de débit sur le Worker (M4) — accord de Mohamed (déploiement Cloudflare)

## Lot 4 — Groupe · à faire

- [ ] Rôle lecteur, lien de partage en lecture seule sans compte
- [ ] Sondages de groupe (dates, destinations, activités) avec votes, liste d'envies à glisser dans l'itinéraire
- [ ] Commentaires et réactions sur les idées
- [ ] Historique des modifications (qui, quoi, quand), présence en temps réel

## Lot 5 — Effet waouh · à faire

- [ ] Import d'une réservation en collant l'e-mail de confirmation (extraction locale, validation avant enregistrement)
- [ ] Documents hors ligne (pièces jointes stockées dans l'appareil ; stockage en ligne : voir `A-ACTIVER-PLUS-TARD.md`)
- [ ] Rappels et notifications avec consentement (enregistrement en ligne, passeport, réservation à faire, dépense à régler)
- [ ] Carnet de voyage imprimable / PDF
- [ ] Abonnement calendrier (flux ICS mis à jour)
- [ ] Infos pratiques par destination (urgences, prises, monnaie, pourboires, décalage) avec sources datées
- [ ] Après le voyage : bilan « qui doit quoi », souvenirs par journée, dupliquer un séjour comme modèle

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
