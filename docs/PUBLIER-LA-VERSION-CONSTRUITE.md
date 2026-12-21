# Publier la version construite (Vite) — bascule de GitHub Pages

> Préparé le 21/12/2026 (lot 1a, étape 2). **Pas encore fait.** Chaque étape qui publie ou change un réglage demande l'accord de Mohamed. Coût : 0 € (GitHub Actions gratuit pour un dépôt public).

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
4. Vérifier : la page charge `./assets/index-….js` ; les contrôles du site en ligne ; Lighthouse.

## Revenir en arrière

Remettre la source sur la branche `main` :
`gh api -X PUT repos/getready-app/getready/pages -f build_type=legacy -f "source[branch]=main" -f "source[path]=/"`
Le site redevient celui des fichiers tels quels (le code marche toujours sans construction) ; les téléphones repassent d'eux-mêmes à l'ancien service worker (essayé).
