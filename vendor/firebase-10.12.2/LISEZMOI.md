# SDK Firebase 10.12.2, hébergé avec le site

Le « SDK » est le code de Google qui permet à l'appli de se connecter et d'enregistrer les séjours en ligne.
Avant le 20/12/2026, l'appli allait le chercher chez Google à chaque ouverture. Rangé ici, il est gardé sur
l'appareil par `sw.js` : l'appli s'ouvre sans attendre le réseau.

- **Source** : `https://www.gstatic.com/firebasejs/10.12.2/`, téléchargé le 20/12/2026 avec l'accord de Mohamed.
- **Licence** : Apache 2.0 (`LICENSE.txt`), copyright Google LLC. Gratuit.
- **Seule modification** : dans `firebase-auth.js` et `firebase-firestore.js`, l'adresse de `firebase-app.js`
  devient `./firebase-app.js`, et une première ligne de commentaire le signale.
- **Ces fichiers ne contiennent aucune clé.** Ne jamais les modifier à la main.

Empreintes SHA-256 des fichiers d'origine (`tests/firebase-heberge.test.mjs` les vérifie) :

| Fichier | Empreinte de l'original |
|---|---|
| `firebase-app.js` | `08b83f02859328aabb9acea9370d600ffe739d9e2c251b6668b6f6ff56a2e1d1` |
| `firebase-auth.js` | `9b2ebba6ffced4657e12300f4187d53c8fc1762e98188e5e2005407a86e926b6` |
| `firebase-firestore.js` | `aecb2b5b722d1a45426326cd144bc025d5bea8c48f3a53eca3914ad587361bd4` |

## Changer de version

1. Télécharger les trois fichiers de la nouvelle version dans `vendor/firebase-<version>/`, avec la même modification.
2. Changer `FIREBASE_VERSION` dans `js/firebase-sync.js`, les adresses dans `sw.js` et les empreintes ci-dessus.
3. Lancer `npm test`, puis l'émulateur dans les deux modes.
