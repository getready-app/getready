# Publier la version construite (Vite) — bascule de GitHub Pages

> Préparé le 21/12/2026 (lot 1a, étape 2). **Fait le 21/12/2026** (deuxième bascule, demande de fusion n° 63 ; voir la fin). Chaque étape qui publie ou change un réglage demande l'accord de Mohamed. Coût : 0 € (GitHub Actions gratuit pour un dépôt public).

## Ce qui change

| | Aujourd'hui | Après |
|---|---|---|
| Ce que GitHub publie | la branche `main`, fichiers tels quels (`?v=` à la main) | `dist/`, construit par GitHub à chaque fusion dans `main` |
| Réglage « Settings → Pages → Source » | « Deploy from a branch » (`main`, `/`) | « GitHub Actions » |
| Vérification d'une demande de fusion | à la main | **automatique** : tests et construction (`.github/workflows/publier.yml`) |
| Adresse du site | https://getready-app.github.io/getready/ | la même |
| Comptes, séjours, règles Firebase, relais | — | inchangés |

## Essayé avant (sur le Mac, comptes inventés)

- La version construite passe les 21 parcours (hors ligne compris) et axe (0 défaut).
- **Passage** : une personne connectée avec l'ancienne version reçoit la version construite à la même adresse : toujours connectée, même séjour, nouveau service worker, ancien cache effacé.
- **Retour en arrière** : de la version construite vers l'ancienne, pareil dans l'autre sens.

## Étapes de la bascule

1. Ouvrir la demande de fusion habituelle : l'automatisation lance les tests et la construction. **Attendre le vert.**
2. **Avec l'accord de Mohamed** : passer la source de Pages sur « GitHub Actions » :
   `gh api -X PUT repos/getready-app/getready/pages -f build_type=workflow`
   (le site reste en ligne tel quel, sans nouvelle publication, jusqu'à l'étape 3).
3. Fusionner : l'automatisation construit et publie `dist/` (environ 2 minutes).
4. Vérifier : la page charge `./assets/index-….js` ; **chaque fichier identique à la construction du Mac** ; les contrôles du site en ligne, **dont la carte** ; Lighthouse.

Avant l'étape 1 : vérifier aussi la carte sur la version construite servie en local (`dist/`, vraies cartes).

## Revenir en arrière

Remettre la source sur la branche `main` :
`gh api -X PUT repos/getready-app/getready/pages -f build_type=legacy -f "source[branch]=main" -f "source[path]=/"`
Puis demander une publication (changer la source ne republie pas) :
`gh api -X POST repos/getready-app/getready/pages/builds`
Le site redevient celui des fichiers tels quels (le code marche toujours sans construction) ; les téléphones repassent d'eux-mêmes à l'ancien service worker (essayé).

## Première bascule (21/12/2026) : retour en arrière

- Demande de fusion n° 62 : vérification automatique au vert ; source Pages passée sur « GitHub Actions » ; fusion ; version construite publiée en 2 minutes ; 55 fichiers sur 56 identiques à la construction du Mac (le 56e : `.DS_Store` du Mac, exclu depuis).
- **Carte de la démo cassée en ligne** : Vite avait remplacé l'import de MapLibre (`js/carte.js`, chemin variable) par un aiguillage vers une liste vide. Les parcours sur le Mac ne vérifiaient pas l'affichage de la carte sur la version construite.
- **Retour en arrière** (source remise sur `main`, puis publication demandée : `gh api -X POST repos/getready-app/getready/pages/builds`, nécessaire car changer la source ne republie pas) : carte revenue ; environ 15 minutes de carte cassée.
- **Corrigé** : `/* @vite-ignore */` sur cet import ; la construction s'arrête désormais si un tel aiguillage apparaît ; contrôle de la carte sur la version construite (vraies cartes, en local) ajouté aux vérifications.

## Deuxième bascule (21/12/2026) : faite

- Demande de fusion n° 63 (carte corrigée) : vérification automatique au vert ; source Pages sur « GitHub Actions » ; fusion (`main` = `64d5c4b`) ; version construite servie en 90 secondes.
- **54 fichiers sur 54 identiques** à la construction du Mac.
- En ligne : **carte de la démo affichée** (3 étapes, une quarantaine de morceaux de carte ; 14/14 sur deux tailles d'écran) ; connexion, commentaires, envies, votes, Mes séjours, profil, idées, lien de lecture sans écart ; **service worker installé dans Chrome** (38 fichiers gardés hors ligne, cache `b9479baf13c1d`).
- Lighthouse en ligne (téléphone / ordinateur) : connexion 82 / 88, démo 72 / 99 ; accessibilité, bonnes pratiques, référencement 100 partout.
- Le navigateur intégré à l'application Claude refuse d'installer un service worker (sur l'ancienne version aussi) : limite de ce navigateur, pas du site.

## Vérification obligatoire (22/12/2026)

Avec l'accord de Mohamed (« Oui, obligatoire »), la branche `main` est protégée : une demande de fusion ne peut être fusionnée que si ces vérifications sont au vert : `construire`, `base-simulee`, `parcours (tel-quel)`, `parcours (construit)`, et `vitesse` depuis le 22/12 (« Oui, obligatoire »). La règle vaut aussi pour les administrateurs ; poussée forcée et suppression de `main` interdites. Aucune relecture humaine imposée (une seule personne sur le projet).

- Lire le réglage : `gh api repos/getready-app/getready/branches/main/protection`
- Retirer la règle (avec l'accord de Mohamed) : `gh api -X DELETE repos/getready-app/getready/branches/main/protection`
- Si un travail de vérification change de nom dans `.github/workflows/publier.yml`, mettre la liste à jour, sinon plus aucune fusion n'est possible.
