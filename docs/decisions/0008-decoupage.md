# 0008 — Découper `app.js` par couches, sans changer de technologie

- **Statut :** base, Budget, Réservations, Documents, Préparatifs, Itinéraire et les deux cartes en ligne le 23/12/2026, vols et trajets le 26/12 ; infos, envies, votes et commentaires faits le 29/12, à la demande de Mohamed (« Ranger le code », lot 1b).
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

## Les pages

Chaque page est un fichier de `js/pages/`. Elle se sert de la base, jamais d'`app.js`.

- **Ses boutons sont avec elle** : `BUDGET_ACTIONS`, ajouté à la liste `ACTIONS` d'`app.js`. La liste des actions permises en lecture seule reste à un seul endroit, dans `app.js` : c'est un contrôle de sécurité, on doit pouvoir la relire d'un coup.
- **Ce qui reste dans `app.js` et dont une page a besoin** (ouvrir une fenêtre, enregistrer, annuler…) passe par `js/appli/appels.js`. Au démarrage, `app.js` y branche ses fonctions (`brancher`), et la page les appelle par leur nom. Sans cela, la page et `app.js` se demanderaient l'un l'autre. Cette liste diminuera quand les fenêtres et l'enregistrement seront sortis à leur tour.

| Page | Fichier |
|---|---|
| Budget (dépenses, filtres, plafonds, participants, qui doit quoi) | `budget.js` |
| Réservations du Carnet (liste, filtres et tri, formulaire, partage) | `reservations.js` |
| Documents de voyage du Carnet | `documents.js` |
| Vols et trajets du Carnet (cartes, formulaires, recherche de vol) | `vols-trajets.js` |
| Import d'un e-mail de réservation | `import-email.js` |
| Infos utiles du Carnet | `infos.js` |
| Commentaires et 👍 | `fil-commentaires.js` |
| Votes du groupe | `votes-groupe.js` |
| Liste d'envies | `liste-envies.js` |
| Préparatifs (listes, filtres, idées) | `preparatifs.js` |
| Itinéraire (étapes, journées, activités, éditeur, déplacement) | `itineraire.js` |
| Carte du séjour (page Itinéraire), placer un lieu | `carte-sejour.js` |
| Carte & adresses du Carnet | `adresses.js` |

`tests/decoupage.test.mjs` vérifie tout cela : pas de boucle, pas de fichier inutile, pas de nom en double, chaque appel branché, chaque bouton dans la liste, chaque fichier gardé hors ligne.

## Suite

Une page à la fois, chacune avec ses boutons, dans une demande de fusion à part : Accueil et « Mes séjours », bilan et carnet PDF, Réglages (avec les rappels et l'activité du groupe). À la fin, `app.js` ne fait plus que démarrer l'appli.

## Retour en arrière

Annuler la demande de fusion suffit : aucune donnée, aucune clé de stockage et aucune règle n'a changé.
