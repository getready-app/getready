# Mesure de l'accessibilité et de la rapidité — 21/12/2026

Outils (téléchargés avec l'accord de Mohamed, hors du projet) : **Lighthouse 13.9.1** (Google) et **axe-core 4.14.1** (Deque), avec le Chrome du Mac.

## Lighthouse, site en ligne (version 284)

| Page | Appareil | Accessibilité | Bonnes pratiques | Référencement | Rapidité |
|---|---|---|---|---|---|
| Connexion | téléphone | 100 | 100 | 100 | 81 |
| Connexion | ordinateur | 100 | 100 | 100 | 88 |
| Démo | téléphone | 100 | 100 | 100 | 74 |
| Démo | ordinateur | 100 | 100 | 100 | 99 |

Rapidité sur téléphone (démo) : premier affichage 2,8 s, plus grand élément 5,0 s, aucun décalage de mise en page (0). Principal frein relevé : JavaScript non compressé (47 à 60 Ko à gagner). Il disparaîtra avec la construction du site (Vite, prévu dans la feuille de route).

## axe-core, écrans connectés (serveur de test, comptes inventés)

Mesuré sur : connexion, accueil, itinéraire, préparatifs, budget, carnet (chaque sous-onglet), réglages, Mes séjours, démo, et les fenêtres d'ajout rapide, de vote, de préparatif, de changement de séjour, de modification du séjour ; à 390 et 1280 px, en clair et en sombre (règles WCAG 2.2 A et AA, et bonnes pratiques). **Aucun défaut de contraste.** Trois défauts, les mêmes partout :

| Gravité | Règle | Où | Explication |
|---|---|---|---|
| sérieux | `label-content-name-mismatch` (WCAG 2.5.3) | Réglages : bouton « Lecture seule » d'un membre ; bouton « Auto » du mode d'affichage | Le nom lu par un lecteur d'écran ne contient pas le texte visible : une personne qui commande à la voix (« Touche Auto ») ne peut pas l'activer. |
| modéré | `heading-order` | Itinéraire : « Choisis ta journée » | Un titre de niveau 3 suit un titre de niveau 1 : un niveau sauté. |
| modéré | `region` | Toutes les pages : lien « Aller au contenu » | Le lien d'évitement est hors de toute zone de la page. |

## Corrigé le même jour (« Oui, corrige »)

- Bouton d'un membre : nom « Lecture seule : … » ou « Autoriser à modifier : … » ; bouton du mode d'affichage : « Auto, comme ton appareil ».
- « Choisis ta journée » en titre de niveau 2 (même apparence).
- Lien « Aller au contenu » dans une zone de navigation « Accès rapide ».
- **Nouvelle mesure axe : 0 défaut** sur tous les écrans (390 et 1280 px, clair et sombre). Test `tests/accessibilite-axe.test.mjs` pour qu'ils ne reviennent pas.

## Version construite (Vite, lot 1a étape 1) — même jour

Mesure Lighthouse (téléphone), servie en local **sans compression** (python http.server), même machine, même moment :

| Page | Version | Rapidité | 1er affichage | Interactif | Transféré |
|---|---|---|---|---|---|
| Connexion | telle quelle | 62 | 5,0 s | 12,3 s | 2 638 Ko |
| Connexion | construite | 65 | 4,1 s | 8,7 s | 2 080 Ko |
| Démo | telle quelle | 64 | 5,0 s | 12,6 s | 2 048 Ko |
| Démo | construite | 70 | 4,1 s | 8,1 s | 1 490 Ko |

JavaScript : 916 Ko → 457 Ko (146 Ko compressé) ; styles : 580 Ko → 463 Ko (83 Ko compressé). Reste lourd : Firebase (675 Ko, déjà compressé à la source ; à réduire avec Firebase installé par npm), les styles. Accessibilité : 100 ; axe : 0 défaut sur la version construite.

## Vitesse sur téléphone (21/12/2026, après la bascule sur la version construite)

**Ce qui ralentissait** (Lighthouse, téléphone simulé) : la grande photo de l'accueil (`tokyo.webp`, 1 800 px, 187 Ko) pour un cadre d'environ 330 × 250 points ; la police d'icônes (150 Ko) préchargée, qui passait avant la feuille de style et la photo.

**Changé** :
- version « moyenne » des 4 photos de voyage (1 200 × 675, 38 à 100 Ko), choisie par `js/app.js` quand l'écran mesure 700 px ou moins ; gardée hors connexion avec les grandes (service worker : 42 fichiers) ;
- plus de préchargement de la police d'icônes (`index.html`) : elle est demandée dès que la feuille de style l'utilise.

**Mesuré** (version construite servie en local avec compression comme GitHub Pages, téléphone simulé, 5 mesures ; note / premier affichage / plus grand élément) :

| Page | Avant | Après |
|---|---|---|
| Démo | 78 (4 fois sur 5) / 1,7 s / 5,3 s | 92 à 98 / 1,7 s / 2,3 à 3,2 s |
| Connexion | 77 (4 fois sur 5) / 1,7 s / 5,7 s | 91 (5 fois sur 5) / 1,7 s / 3,2 s |

En ligne, le réseau réel ajoute un délai : les notes seront un peu plus basses ; à mesurer après la mise en ligne.

**Vérifié** : téléphone (390 px) → `tokyo-moyen.webp` seule chargée ; ordinateur (1 280 px) → `tokyo.webp` ; icônes affichées ; parcours accueil, appli, hors ligne, séjours, nouveau séjour, carte, axe sur les deux versions ; 971 tests.

**Pistes suivantes** (plus lourdes) : ne garder que les icônes utilisées (police réduite ou icônes SVG, lot 1d ; outil à télécharger) ; charger Firestore seulement une fois connecté ; découper le code par page.

**En ligne** (21/12/2026, `main` = `efda149`, Lighthouse, 3 mesures) :

| Page | Téléphone avant | Téléphone après | Ordinateur après |
|---|---|---|---|
| Démo | 72 à 75 | 81 (3 fois) | 99 à 100 |
| Connexion | 82 à 84 | 85 à 88 | 88 |

Accessibilité, bonnes pratiques, référencement : 100. Dans ces mesures en ligne, environ 250 Ko de requêtes à adresse illisible (dont un script de 171 Ko compté comme bloquant) ne viennent pas du site : la page servie par GitHub est identique octet pour octet à la construction, quel que soit le navigateur annoncé. Les notes en ligne sont donc un peu pessimistes.

## Firestore chargé seulement quand il sert (21/12/2026)

`js/firebase-sync.js` ne charge plus Firestore avec la page de connexion : seulement pour une personne connectée, pour un lien de lecture, ou dès qu'on touche au formulaire de connexion (préchargement). Les changements de compte restent traités dans l'ordre ; si Firestore ne se charge pas, l'appli s'ouvre avec les données de l'appareil et réessaie toutes les 30 secondes, comme avant.

Page de connexion (version construite en local avec compression, téléphone simulé, 5 mesures) :

| | Avant | Après |
|---|---|---|
| Note | 90 à 94 | 91 à 92 |
| Prête à utiliser (interactif) | 3,6 à 4,6 s | 3,5 à 3,7 s |
| Poids téléchargé | 744 Ko | 635 Ko |
| Firestore chargé | oui | non |

La note bouge peu : le premier affichage ne dépendait pas de Firestore. Le gain : 109 Ko de moins à télécharger et une page prête environ une seconde plus tôt, la plupart du temps.

Vérifié : 971 tests (dont : l'écran de connexion ne demande que app et auth, Firestore arrive une fois connecté) ; base simulée 175/175 (deux modes) ; les 23 parcours sur les deux versions (46 sur 46).

**En ligne** (`main` = `7d181b9`, page de connexion, Lighthouse, 3 mesures) : téléphone **89 à 90** (avant : 85 à 88), ordinateur 88 ; Firestore non chargé ; poids du site 641 Ko au téléphone ; accessibilité, bonnes pratiques, référencement 100.

**Vraie connexion** : Mohamed s'est connecté à son compte sur son téléphone, sur le site en ligne (`main` = `7d181b9`) : « ça marche » (21/12/2026).

## Icônes réduites à celles utilisées (21/12/2026)

`outils/icones/reduire-icones.py` (fonttools 4.69.1 et brotli 1.2.1, téléchargés avec l'accord de Mohamed et installés à part, hors du projet) réduit Font Awesome Free aux 101 icônes utilisées (sur 2 452) : `vendor/icones-getready/`. Polices renommées « GetReady Icones » (SIL OFL : « Font Awesome » est un nom réservé). Chaque icône est dessinée par Chrome exactement comme avant (101/101, pixel pour pixel, dans les deux polices).

Version construite en local avec compression, téléphone simulé, 5 mesures (note / premier affichage / plus grand élément / poids) :

| Page | Avant | Après |
|---|---|---|
| Démo | 89 à 98 / 1,5-1,7 s / 2,3-3,3 s / 595 Ko | 95 à 98 / 1,4-1,5 s / 2,3-2,8 s / 438 Ko |
| Connexion | 81 à 93 / 1,5-1,7 s / 2,9-4,7 s / 635 Ko | 95 (5 fois) / 1,4-1,5 s / 2,6-2,7 s / 457 Ko |

Hors connexion : 40 fichiers au lieu de 42 (les polices des marques et de compatibilité, jamais utilisées, ne sont plus téléchargées à l'installation).

Vérifié : 974 tests (dont `tests/icones-reduites.test.mjs` : toute icône écrite dans le code doit être dans la version réduite) ; les 23 parcours sur les deux versions (46/46).

**En ligne** (`main` = `7b5db11`, Lighthouse, 3 mesures ; note / plus grand élément / poids venant du site) :

| Page | Téléphone | Ordinateur |
|---|---|---|
| Démo | 82 à 86 / 3,6 s / 443 Ko (avant : 81, 600 Ko environ) | 99 |
| Connexion | 85 à 89 / 2,8-3,5 s / 463 Ko (avant : 89-90, 641 Ko) | 88 |

Le poids baisse comme prévu (environ 160 à 180 Ko de moins). Les notes en ligne varient d'une mesure à l'autre : temps de réponse de GitHub (89 à 228 ms selon la mesure) et, dans chaque mesure, environ 250 Ko de requêtes illisibles qui ne viennent pas du site (comptées comme bloquantes). Sur ces trois mesures, la note de connexion n'est donc pas comparable à la précédente ; en local, sans ces requêtes, elle passe de 81-93 à 95.
