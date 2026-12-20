# MapLibre GL JS 6.20.0, hébergé avec le site

L'outil qui dessine la carte du séjour. Il se charge seulement quand on ouvre la carte (`js/carte.js`), puis `sw.js` le garde sur l'appareil.

- **Source** : paquet `maplibre-gl` 6.20.0 de npm (27/11/2026), téléchargé le 20/12/2026 avec l'accord de Mohamed. Archive de 6,3 Mo, empreinte SHA-512 identique à celle de npm. Seuls les fichiers utiles sont gardés.
- **Licence** : BSD 3 clauses (`LICENSE.txt`). Gratuit.
- **Aucune modification.** Ne jamais changer ces fichiers à la main.
- **Fond de carte** : OpenFreeMap (données OpenStreetMap), gratuit, sans clé ni garantie. Sa mention doit rester visible sur la carte.

Empreintes SHA-256 (`tests/carte.test.mjs` les vérifie) :

| Fichier | Empreinte |
|---|---|
| `maplibre-gl.mjs` | `3e7652abcc851c11130c2cf8420466a6406fa21005b7dead60c3cbd822daf5f9` |
| `maplibre-gl-worker.mjs` | `03106a5a6e0cff7d459d36f6ca0c3fdea15cfcacec85b5ad19370a49512de598` |
| `maplibre-gl.css` | `a90798a1953017790e590f7e1bd35ff103a8a4263972cb47290b78adf86f8c20` |

Changer de version : nouveau dossier, `MAP_VERSION` dans `js/carte.js`, empreintes ci-dessus, puis `npm test`.
