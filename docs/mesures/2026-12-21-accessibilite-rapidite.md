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
