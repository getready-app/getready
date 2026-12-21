# Icônes de GetReady (Font Awesome Free 6.4.0 réduit)

Fabriqué par `outils/icones/reduire-icones.py` à partir de `vendor/fontawesome-free-6.4.0/` (21/12/2026) : seulement les icônes que le site utilise. À relancer après l'ajout d'une icône (`tests/icones-reduites.test.mjs` échoue sinon).

- `icones.css` : feuille de Font Awesome, règles des icônes utilisées seulement ; famille renommée « GetReady Icones ».
- `icones-pleines.woff2`, `icones-contour.woff2` : polices réduites (pleines : 150 → 9 Ko ; contour : 25 → 3,5 Ko).
- `icones.json` : liste des icônes et des codes gardés.
- `LICENSE.txt` : licence de Font Awesome Free (icônes CC BY 4.0, polices SIL OFL 1.1, code MIT).

Licence : une police réduite est une version modifiée au sens de la SIL OFL 1.1, et « Font Awesome » y est un nom réservé : les polices réduites s'appellent donc « GetReady Icones » (dans la police et dans la feuille). La mention de licence de Font Awesome reste en tête de la feuille.

Vérifié : Chrome dessine chacune des 101 icônes, dans les deux polices, exactement comme les polices d'origine (pixel pour pixel, 64 px).
