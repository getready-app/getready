# SDK Firebase 13.4.0, allégé et hébergé avec le site

Le « SDK » est le code de Google qui permet à l'appli de se connecter et d'enregistrer les séjours en ligne. Rangé ici, il est
gardé sur l'appareil par `sw.js` : l'appli s'ouvre sans attendre le réseau.

- **Source** : paquet npm `firebase` 13.4.0 (version exacte de `package.json`, empreintes dans `package-lock.json`).
- **Fabrication** : `node outils/firebase/fabriquer.mjs`. Seules les fonctions utilisées par `js/firebase-sync.js` sont gardées, et le
  moteur d'expressions régulières des « pipelines » Firestore, jamais utilisé, est écarté. `tests/firebase-heberge.test.mjs` refait la
  fabrication et compare.
- **Licence** : Apache 2.0 (`LICENSE.txt`), copyright Google LLC. Gratuit.
- **Ces fichiers ne contiennent aucune clé.** Ne jamais les modifier à la main.
