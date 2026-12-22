# 0008 — Découper `app.js` par couches, sans changer de technologie

- **Statut :** première partie faite le 23/12/2026, à la demande de Mohamed (« Ranger le code », lot 1b).
- **Contexte :** `js/app.js` faisait 9 698 lignes et 519 fonctions. Tout y était mélangé : calculs, données, pages. Difficile à relire, à expliquer, et à modifier sans risque.

## Choix

- **Des fichiers `js/appli/*.js`, en JavaScript natif.** Le code marche toujours tel quel, sans construction : c'est notre retour en arrière. La décision 0001 prévoyait un dossier `src/` en TypeScript avec Vitest ; ce serait un deuxième gros changement en même temps que le rangement. Il reste possible plus tard, fichier par fichier.
- **Du plus simple au plus complet.** Un fichier ne se sert que de fichiers plus simples que lui, jamais de `app.js`. Il n'y a donc aucune boucle, et l'ordre de démarrage reste celui d'avant.
- **Déplacer, pas réécrire.** Un script a déplacé les fonctions à l'identique, puis un autre a comparé chaque morceau avant et après. Seules différences voulues : `setAppData` et les quatre fonctions qui l'appellent.
- **Un seul endroit remplace le séjour affiché** : `setAppData`, dans `js/appli/etat.js`. Tous les fichiers peuvent lire `appData`. Le langage lui-même refuse qu'un autre fichier le remplace.
- **Les anciens tests sont gardés tels quels.** Beaucoup lisent le code « de telle fonction jusqu'à la suivante ». `tests/aides/lire-site.mjs` leur redonne tout le code dans l'ordre d'avant (`ordre-appli.txt`). Aucun cas perdu, et les contrôles de sécurité portent aussi sur les nouveaux fichiers.

## Les couches

| Fichier | Rôle |
|---|---|
| `textes.js` | Protéger ce qui est affiché, liens sûrs |
| `demo-japon.js` | Séjour fictif de la démo |
| `etat.js` | Séjour ouvert (`appData`), démo ou lien de lecture |
| `dates.js`, `champs.js`, `dates-etapes.js` | Lire et écrire les dates ; messages sous un champ ; déplacer une étape |
| `trajets.js`, `lecture-vol.js`, `liens-cartes.js` | Vols et fuseaux ; vol collé depuis un e-mail ; liens Google Maps |
| `reservations-statut.js`, `calculs-budget.js`, `exports.js` | Statuts ; parts et remboursements ; fichiers à télécharger |

`tests/decoupage.test.mjs` vérifie tout cela : pas de boucle, pas de fichier inutile, pas de nom en double, chaque fichier gardé hors ligne.

## Suite

Une page à la fois, chacune avec ses boutons (liste `ACTIONS`), dans une demande de fusion à part : Budget, Réservations et documents, Préparatifs, Itinéraire et carte, Accueil et « Mes séjours », Réglages. À la fin, `app.js` ne fait plus que démarrer l'appli.

## Retour en arrière

Annuler la demande de fusion suffit : aucune donnée, aucune clé de stockage et aucune règle n'a changé.
