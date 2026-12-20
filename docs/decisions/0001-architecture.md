# 0001 — Architecture cible et plan de migration

- **Statut :** **acceptée** le 06/12/2026 par Mohamed (option A, lot 0.5 compris). Seule la bascule de la publication vers GitHub Actions reste à décider, à la fin du lot 1a. Réponses détaillées : section « Réponses de Mohamed » en bas et journal du 06/12/2026 (3e session).
- **Lot :** 0 (préparation du lot 1 et des suivants).

## En deux phrases

On garde le site actuel en ligne et on le fait évoluer **sans le réécrire d'un coup** : d'abord quelques correctifs urgents qui protègent les données (lot 0.5), puis des fondations solides (outillage moderne, code découpé et testé, dates fiables, CSS unique, fenêtres accessibles, appli utilisable même sans Firebase), puis les nouveaux écrans en **Vue 3**, page par page, jusqu'à ce que l'ancien code disparaisse.
Le lot 1 est utile quelle que soit la décision finale sur Vue : on peut le commencer même si tu hésites encore sur le framework.

## Contexte

Ce qui existe (audit du 06/12/2026, détails dans `docs/JOURNAL.md`) :
- site statique sans build : `index.html` (1 160 lignes), `js/app.js` (5 738 lignes, tout dans un fichier), `js/firebase-sync.js` (1 323 lignes), 611 Ko de CSS sur 4 fichiers empilés ;
- 180 tests qui découpent `app.js` par son texte ;
- Firebase Auth + Firestore (offre gratuite Spark), Worker Cloudflare pour les vols, GitHub Pages ;
- des données réelles existent peut-être déjà (Firestore et navigateurs des utilisateurs).

Contraintes :
- **0 €**, services gratuits sans carte bancaire ; hébergement statique gratuit (GitHub Pages) ;
- **aucune perte de données** ; `main` publiable à tout moment ;
- un mainteneur qui apprend (BTS SIO SLAM) : la technologie doit être lisible, bien documentée en français, reconnue en entreprise et présentable à l'oral ;
- la vision demande beaucoup d'interface riche : carte avec glisser-déposer, mode hors ligne complet (IndexedDB, file de synchronisation), collaboration, plusieurs langues dont l'arabe (droite à gauche), accessibilité WCAG 2.2 AA.

## Critères de choix

1. Migration progressive possible (le site ne casse jamais).
2. Fiabilité : typage, tests unitaires et de bout en bout, intégration continue.
3. Facilité d'apprentissage et de maintenance pour Mohamed.
4. Performance mobile (objectif Lighthouse ≥ 90) et poids raisonnable.
5. Écosystème : PWA, IndexedDB, cartes, traductions, Firebase.
6. Valeur pour le BTS et l'emploi.

## Options étudiées

### Option A (recommandée) — Vite + TypeScript, puis Vue 3 par « îlots »

- **Vite** (outil de build) sert le site actuel tel quel en développement et produit une version optimisée pour la mise en ligne (fichiers minifiés et versionnés automatiquement : fini les `?v=` à la main).
- **TypeScript** pour tout nouveau code (logique métier, données, synchronisation) ; l'ancien JavaScript reste accepté et se fait vérifier petit à petit.
- **Vue 3** (avec Pinia pour l'état partagé) pour les nouveaux écrans à partir du lot 2, montés à l'intérieur de la page actuelle (« îlots »), puis pour les pages existantes une par une.
- Pourquoi Vue plutôt qu'un autre : on peut l'installer dans une partie de page sans tout réécrire ; ses composants ressemblent à du HTML, CSS et JavaScript séparés, donc proches de ce que tu connais ; documentation officielle en français ; très utilisé en France ; outils mûrs pour les traductions (vue-i18n), le routage et l'état.

### Option B — Vite + TypeScript sans framework (modules + Web Components avec Lit)

- Même lot 1 que l'option A, puis des composants standards du navigateur (Web Components) écrits avec la petite bibliothèque Lit.
- Plus léger et plus proche du code actuel, mais il faut construire soi-même beaucoup de choses (gestion d'état, routage, formulaires, traductions), avec moins d'exemples et d'aide disponibles. Moins valorisé en entreprise.

### Option C — Réécriture complète (React + Next.js, ou SvelteKit)

- On repart de zéro sur un framework complet, puis on bascule le jour où tout est refait.
- React a le plus grand écosystème ; SvelteKit est très agréable et léger. Mais pendant des semaines, deux applications vivent en parallèle, les données doivent être migrées d'un coup, et le site en ligne n'avance pas. Risque élevé pour les données et pour la motivation. **Écartée** pour le moment.

### Comparaison

| Critère | A — Vite + TS + Vue par îlots | B — Vite + TS + Lit | C — Réécriture |
|---|---|---|---|
| Migration sans casser le site | ✅ page par page | ✅ page par page | ❌ bascule d'un coup |
| Apprentissage | ✅ proche du HTML, doc FR | ⚠️ plus de choses à construire | ⚠️ tout à apprendre d'un coup |
| Écosystème (i18n, carte, état, PWA) | ✅ riche | ⚠️ limité | ✅ riche |
| Poids pour l'utilisateur | ✅ ~30 Ko compressés pour Vue | ✅ ~6 Ko pour Lit | ⚠️ variable |
| Valeur BTS / emploi | ✅ | ⚠️ | ✅ |
| Risque pour les données | ✅ faible | ✅ faible | ❌ élevé |

## Décision proposée

**Option A**, en deux phases :
1. **Lot 1 — fondations, sans framework** : outillage, découpage d'`app.js` autour d'un *store* central, dates ISO + fuseaux, CSS unifié, `<dialog>`, résilience Firebase, service worker généré.
2. **Lots 2 et suivants — Vue 3 par îlots** : chaque nouvel écran (assistant de création de séjour, profil, page d'accueil publique…) est écrit en Vue ; chaque page existante est réécrite en Vue quand on y touche fortement, avec des tests de bout en bout qui prouvent qu'elle fait au moins aussi bien avant de remplacer l'ancienne.

Hébergement : **GitHub Pages reste**, mais publié par GitHub Actions (le site doit être construit avant d'être publié). Base de données : **Firebase reste**. Aucun changement payant.

## Architecture cible (fin de migration)

```
GetReady/
├── index.html                 # coquille de l'appli
├── public/                    # manifest, icônes, images optimisées (copiés tels quels)
├── src/
│   ├── main.ts                # point d'entrée
│   ├── domain/                # logique pure, sans DOM, 100 % testée : dates, budget,
│   │                          #   remboursements, préparatifs, itinéraire, carnet, exports ICS/CSV,
│   │                          #   schéma du séjour et migrations (schemaVersion)
│   ├── data/                  # store central, stockage local (localStorage puis IndexedDB),
│   │                          #   synchronisation Firestore, file d'attente hors ligne
│   ├── services/              # météo, taux de change, vols (Worker), cartes
│   ├── ui/
│   │   ├── legacy/            # ancien rendu découpé par page (disparaît peu à peu)
│   │   ├── components/        # composants (Vue à partir du lot 2) : Dialog, Field, Button…
│   │   └── pages/             # Accueil, Itinéraire, Préparatifs, Budget, Carnet, Réglages
│   ├── i18n/                  # textes (fr d'abord, puis en, es, ar)
│   └── styles/                # tokens.css (couleurs, espaces, rayons), base.css, composants
├── tests/
│   ├── unit/                  # Vitest : domain/ et data/
│   ├── e2e/                   # Playwright + axe : parcours réels, 3 tailles, clair/sombre
│   └── rules/                 # règles Firestore testées à l'émulateur (lot 2)
├── flight-api/                # Worker Cloudflare (inchangé au lot 1)
└── .github/workflows/         # intégration continue et publication
```

Principes :
- La logique métier (`domain/`) ne connaît ni le DOM ni Firebase : elle se teste en une fraction de seconde et se réutilise dans Vue.
- Une seule source de vérité : le *store*. L'interface lit le store et lui envoie des actions ; la synchronisation et le stockage local l'écoutent.
- Le store du lot 1 est écrit sans framework (quelques dizaines de lignes : lire l'état, le modifier par des actions, s'abonner aux changements). À partir du lot 2, une petite fonction le rend utilisable dans les composants Vue.

## Dépendances prévues

Versions : dernière version stable au moment de l'installation. Poids : ordres de grandeur, à mesurer au moment de l'ajout.

| Dépendance | Utilité | Poids pour l'utilisateur | Licence | Maintenance | Lot |
|---|---|---|---|---|---|
| Vite | build, serveur de dev | 0 (outil) | MIT | très active | 1a |
| TypeScript | typage | 0 (outil) | Apache-2.0 | Microsoft | 1a |
| ESLint, Prettier | qualité, formatage | 0 (outil) | MIT | très actives | 1a |
| Vitest | tests unitaires | 0 (outil) | MIT | très active | 1a |
| Playwright + @axe-core/playwright | tests de bout en bout + accessibilité | 0 (outil) | Apache-2.0 / MPL-2.0 | Microsoft / Deque | 1a |
| @lhci/cli (Lighthouse CI) | performance en intégration continue | 0 (outil) | Apache-2.0 | Google | 1a |
| firebase-tools (émulateur) | tester règles et synchronisation sans toucher aux vraies données (Java 21 requis) ; installé globalement (Homebrew) au lot 0.5 | 0 (outil) | MIT | Google | 0.5 |
| @firebase/rules-unit-testing (ajouté le 06/12/2026) | outil officiel pour tester les règles avec de faux utilisateurs dans l'émulateur | 0 (outil) | Apache-2.0 | Google | 0.5 |
| vite-plugin-static-copy | copier les fichiers non traités par Vite sans les déplacer | 0 (outil) | MIT | active | 1a |
| vite-plugin-pwa (Workbox) | service worker généré, précache versionné | ~5-10 Ko | MIT | active | 1a |
| SDK Firebase via npm | remplace le chargement depuis gstatic ; seules les fonctions utilisées sont incluses. Déjà installé au lot 0.5 pour les tests seulement (dépendance obligatoire de rules-unit-testing) | déjà payé aujourd'hui (~100 Ko) | Apache-2.0 | Google | 0.5 (tests) / 1f (appli) |
| date-fns + @date-fns/tz | dates ISO et fuseaux horaires | ~1 Ko par fonction | MIT | active | 1c |
| Font Awesome Free hébergé localement, puis sous-ensemble SVG | icônes hors ligne (0.5), puis seulement celles utilisées (1d) | ~0,3-0,5 Ko par icône en 1d | icônes CC BY 4.0, polices OFL, code MIT | active | 0.5 / 1d |
| Vue 3 + Pinia | composants et état réactif | ~30 Ko compressés | MIT | très active | 2 |
| Dexie (à confirmer) | IndexedDB simple pour ce que Firestore ne garde pas (démos, pièces jointes, mode sans compte) ; le cache local persistant de Firestore peut suffire pour les séjours synchronisés | ~25 Ko | Apache-2.0 | active | 3 |
| MapLibre GL + tuiles OpenFreeMap (données OpenStreetMap) | carte libre, sans clé ni carte bancaire | ~200 Ko, chargé seulement sur la carte | BSD-3 (données ODbL, attribution) | active | 3 |
| vue-i18n | traductions, pluriels, droite à gauche | ~15 Ko | MIT | active | 6 |

Toute dépendance non listée ici sera justifiée dans une nouvelle fiche ou dans le journal.

## Plan de migration progressive

Règles qui protègent le site en ligne et les données :
1. **`main` reste publiable.** Chaque sous-lot vit sur sa branche ; Mohamed relit, teste et fusionne lui-même.
2. **Bascule de la publication.** Tant que GitHub Pages publie directement la branche `main`, le code doit fonctionner sans build (aucun `import` de paquet npm dans le code chargé par le navigateur). À la fin du lot 1a, Mohamed passe « Settings → Pages → Source » sur « GitHub Actions » au moment de fusionner (étapes préparées dans `docs/A-ACTIVER-PLUS-TARD.md`). Ensuite seulement, on a le droit d'importer des paquets npm.
3. **Parité avant remplacement.** Avant de remplacer une page ou un comportement, des tests de bout en bout décrivent l'existant ; la nouvelle version doit les passer.
4. **Données : jamais de migration sans filet.** Version de schéma (`schemaVersion`), copie de sauvegarde avant migration, anciens champs conservés et toujours écrits pendant la transition (une ancienne version de l'appli encore en cache sur un téléphone continue de marcher), migration réversible, tests sur des données réalistes. Migration des données Firestore réelles : seulement avec ton accord explicite.

Étapes :

| Phase | Ce qui change | Ce qui reste comme avant |
|---|---|---|
| Lot 0.5 | correctifs urgents dans le code actuel (données, règles, hors ligne, Firebase indisponible) | tout le reste, sans build |
| Lot 1 | outillage, code découpé, dates ISO, CSS unique, dialogues, résilience, service worker généré | même interface, mêmes données, même hébergement |
| Lot 2 | premiers écrans Vue (assistant de séjour, profil, accueil public), règles Firestore testées, fin des écrasements entre collaborateurs (fiche 0002) | pages existantes |
| Lots 3 à 5 | pages réécrites en Vue au fil des fonctionnalités (Itinéraire avec carte, Aujourd'hui, Budget…), IndexedDB | — |
| Fin | suppression de `ui/legacy/` | — |

## Lot 0.5 — Correctifs urgents, sans build (`lot-0-5-correctifs`)

Ajouté après la relecture indépendante : ces problèmes touchent les données ou l'usage réel et ne doivent pas attendre la refonte. Ils se corrigent dans le code actuel, sans outil de build, donc `main` reste publiable comme aujourd'hui.
1. **Émulateur Firestore** (`firebase-tools`, Java requis) et premiers tests de règles et de synchronisation qui **reproduisent** les problèmes avant de les corriger.
2. **C2** : ne plus considérer l'écho local comme une confirmation (`hasPendingWrites`), garder le brouillon jusqu'à la confirmation du serveur, afficher l'erreur, ne jamais écraser une modification non confirmée. **M11** : remettre `localPendingSave` à zéro, ignorer les instantanés obsolètes.
3. **C1 (atténuation)** : écriture en transaction avec un numéro de révision ; si quelqu'un a sauvegardé entre-temps, on ne l'écrase pas : on recharge et on propose le choix existant. Ajout d'un champ `revision` au document (rétrocompatible) — accord de Mohamed.
4. **E6** : l'invitation doit viser le séjour rejoint (règles), testé à l'émulateur ; publication par Mohamed. Les règles publiées sont d'abord comparées à celles du dépôt (E5).
5. **E7** : sauvegarde automatique avant import JSON, message qui dit clairement que le séjour partagé sera remplacé pour tous les membres.
6. **E1** : Font Awesome hébergé dans le dépôt (même rendu, licences libres) et mis en cache par le service worker.
7. **E2** : si le SDK Firebase ne charge pas, l'appli s'ouvre avec les données du navigateur, bandeau « Hors connexion » et nouvelle tentative.
**Fini quand :** tests de reproduction verts après correction, aucune régression (tests existants, Playwright), règles prêtes à publier avec leurs tests.

## Détail du lot 1

Le lot 1 de la mission est trop gros pour une seule branche : il est découpé en 6 sous-lots, chacun sur sa branche, testé et fusionnable séparément.

### 1a — Outillage, intégration continue et service worker généré (`lot-1a-outillage`)
1. `package.json`, version de Node fixée (`.nvmrc`), Vite qui sert le site actuel **à l'identique** (`npm run dev`, port fixé à **8000** car c'est une origine autorisée par le Worker de vols) et construit `dist/` (`npm run build`). Les fichiers que Vite ne traite pas (`manifest.json`, images citées depuis le JavaScript, scripts non-modules `flight-api-config.js` et `pwa.js`) sont copiés par un plugin, sans les déplacer : le site doit continuer à marcher sans build tant que la publication n'a pas basculé.
2. **Service worker généré dès ce sous-lot** (vite-plugin-pwa) : avec le build, les noms de fichiers changent et l'actuel `sw.js` (liste écrite à la main) casserait l'installation et le hors-ligne. Précache des fichiers versionnés, pas de mise en cache des erreurs, suppression des anciens caches `cap-commun-cache-*`, message « Nouvelle version disponible ». Fin de `CACHE_VERSION` et des `?v=` à la main.
3. Prettier et ESLint pour le nouveau code ; **`js/` exclu du formatage jusqu'au lot 1b** (les tests actuels cherchent du texte exact dans ces fichiers). TypeScript en mode strict pour `src/`.
4. Vitest installé ; l'ancienne suite `node:test` continue de tourner (`npm test` lance les deux).
5. Playwright : tests de fumée (2 démos × 6 pages × 3 tailles × clair/sombre : pas d'erreur console, pas de débordement), scan axe avec la liste des problèmes connus (un nouveau problème fait échouer le test), parcours démo : ajouter une activité, une dépense, une réservation, un préparatif ; test hors ligne sur la version construite.
6. GitHub Actions : à chaque push et pull request, lint + tests + émulateur Firestore + build + Playwright + Lighthouse CI (en avertissement au début).
7. Workflow de publication vers GitHub Pages (prêt, activé par Mohamed à la fusion).
**Fini quand :** `npm run dev` **et** `npm run build` + `npm run preview` montrent exactement le même site, le hors-ligne marche sur la version construite, tout est vert en local, la procédure de bascule est écrite.

### 1b — Store central et découpage d'`app.js` (`lot-1b-decoupage`)
1. Extraire les fonctions pures dans `src/domain/*.ts` (dates, budget et remboursements, exports ICS/CSV, filtres et tris, calculs de l'accueil), avec tests Vitest qui les **importent** ; les 180 anciens tests sont portés un par un sans perdre de cas.
2. `src/data/store.ts` (état du séjour, actions, abonnements) et `src/data/local-storage.ts` (mêmes clés qu'aujourd'hui) ; `firebase-sync.js` passe par le store au lieu de `window.appData`.
3. Rendu découpé par page dans `src/ui/legacy/` ; la liste blanche `ACTIONS` devient un registre par page ; le principe `data-action` est conservé.
**Fini quand :** `app.js` n'est plus qu'un point d'entrée, l'interface est identique (parité Playwright), tous les tests passent.

### 1c — Dates ISO, fuseaux et migration (`lot-1c-dates`)
1. Nouveau modèle : `programme[].days` en dates ISO (`2026-12-23`), `activites[].day` + `time` (heure locale de la destination), `programme[].timeZone` (fuseau IANA, ex. `America/New_York`) ; affichage par `Intl` (« mer. 23 déc. »).
2. Migration `schemaVersion: 1 → 2`, fonction pure, testée sur les deux démos et des cas réalistes (passage du Nouvel An, 29 février, dates impossibles, champs vides, séjour sans date).
3. Sauvegarde avant migration dans le navigateur (y compris les brouillons `getready_pending_cloud_save_*`), anciens champs (`jours`, `date`) conservés et mis à jour en parallèle, retour arrière documenté.
4. Une ancienne version de l'appli encore en cache peut modifier `jours` / `date` sans toucher aux nouveaux champs : à chaque lecture, on compare les anciens champs à une empreinte gardée lors de la dernière écriture ; s'ils ont changé, ils font foi et les nouveaux champs sont recalculés.
5. La détection de conflit compare des données **normalisées** (même schéma des deux côtés), sinon chaque document migré passerait pour un conflit.
6. Firestore : migration à la lecture côté appli, derrière un interrupteur ; **activée sur les vrais comptes seulement avec ton accord**.
**Fini quand :** toutes les dates ont une année, les tests de migration passent, une ancienne version de l'appli lit toujours les données.

### 1d — CSS unifié et icônes embarquées (`lot-1d-css`)
1. `src/styles/tokens.css` (une seule source : couleurs clair/sombre, espaces, rayons, ombres, typographie) et composants (`.btn`, `.card`, `.field`, `.badge`, `.empty-state`…).
2. Page par page, avec captures avant/après comparées automatiquement (3 tailles × clair/sombre) : suppression de `styles.css`, `getready-shell.css`, `epure-force.css`, des `!important` et des 54 styles en ligne.
3. Icônes en SVG embarqués, seulement celles utilisées (Font Awesome est déjà hébergé localement depuis le lot 0.5, mais la police complète est lourde). Deux choix : sous-ensemble SVG de Font Awesome Free (même rendu, recommandé) ou Lucide (style au trait, différent). Les icônes posées par le CSS (`content: "\f054"`…) sont remplacées aussi.
4. Contrastes corrigés (calendrier), photos en WebP/AVIF avec `srcset`, plus de 2,3 Mo d'images en précache.
**Fini quand :** un seul système de styles, rendu identique ou meilleur, contraste AA partout.

### 1e — Fenêtres `<dialog>` et fin des boîtes natives (`lot-1e-dialogues`)
1. Composant de fenêtre basé sur `<dialog>` (fond inerte, Échap, retour du focus, titre associé) pour les 13 fenêtres.
2. `askConfirm()` / `askText()` accessibles à la place des 9 `prompt` / `confirm` / `alert` ; la création de séjour devient un vrai formulaire (l'assistant complet arrive au lot 2).
3. Correction des problèmes axe relevés : 25 champs sans étiquette, grille du calendrier, noms accessibles.
**Fini quand :** zéro `prompt`/`confirm`/`alert`, axe sans violation sérieuse ou critique.

### 1f — Résilience et finitions (`lot-1f-resilience`)
1. Mode hors connexion complet de la coquille (le lot 0.5 a débloqué l'ouverture sans Firebase) : bandeau, file des modifications en attente visible, nouvelle tentative automatique.
2. Indicateur de synchronisation toujours visible.
3. SDK Firebase installé par npm (le cache local persistant de Firestore est évalué ici, avant de choisir Dexie au lot 3).
4. `meta description` ; politique de sécurité du contenu (CSP) quand c'est possible sur GitHub Pages.
**Fini quand :** l'appli marche sans Firebase et sans réseau (testé), Lighthouse mobile ≥ 90 / 95 ou écart expliqué.

## Conséquences

Positives : code testable et typé, plus d'erreurs de version de cache, site plus léger et plus rapide, base saine pour Vue, intégration continue présentable au BTS, chaque étape réversible.

Négatives et risques :
- il faudra Node.js (gratuit) sur ton Mac et un `npm install` avant de travailler en local ;
- la publication dépendra de GitHub Actions (gratuit pour un dépôt public) ;
- pendant la migration, deux styles de code cohabitent (ancien rendu et composants Vue) : c'est voulu et temporaire ;
- le portage des 180 tests demande du soin : aucun cas ne doit être perdu.

## Questions à valider

1. **Architecture :** es-tu d'accord avec l'option A (Vite + TypeScript, puis Vue 3 écran par écran) ? Le lot 1 peut commencer même si tu veux réfléchir encore à Vue.
2. **Publication :** à la fin du lot 1a, accepteras-tu de passer GitHub Pages en mode « GitHub Actions » (un réglage à changer dans GitHub, je te prépare les étapes) ?
3. **Migration des dates :** d'accord pour le principe (migration automatique dans le navigateur avec sauvegarde ; données Firestore réelles seulement après ton feu vert au lot 1c) ? Sais-tu s'il existe déjà de vrais séjours dans Firestore, en dehors des tiens ?
4. **Icônes :** d'accord pour garder le style Font Awesome, hébergé dans le projet (lot 0.5) puis réduit aux icônes utilisées (lot 1d) ? L'autre choix, Lucide, a un style au trait différent.
5. **Lot 0.5 :** d'accord pour commencer par ces correctifs urgents (C1, C2, E1, E2, E6, E7) avant le lot 1, y compris l'ajout d'un champ `revision` aux séjours dans Firestore ?

## Réponses de Mohamed (06/12/2026)

1. Architecture : **oui, option A**.
2. Publication par GitHub Actions : **à décider à la fin du lot 1a**. Le lot 1a prépare tout (workflow, étapes, retour arrière) ; tant que la bascule n'est pas faite, le site publié depuis `main` doit marcher sans build (règle n° 2 du plan de migration).
3. Migration des dates : **oui pour le principe**. Présence de vrais séjours d'autres personnes dans Firestore : **inconnue** ; à vérifier avant le lot 1c, sans ouvrir le contenu des séjours. En attendant, on suppose qu'il y en a.
4. Icônes : **Font Awesome gardé** (hébergé au lot 0.5, réduit au lot 1d).
5. Lot 0.5 : **oui, en entier**, champ `revision` compris.
