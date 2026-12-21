# Parcours dans Chrome

Chaque fichier `*.mjs` (sauf `lib.mjs` et `lancer.mjs`) est un parcours : il démarre le serveur des données inventées (`outils/donnees-fictives/serveur.mjs`, comptes et séjours fictifs, rien ne part sur Internet), ouvre Chrome sans fenêtre à plusieurs tailles d'écran (téléphone, ordinateur, clair et sombre) et vérifie ce qui s'affiche : boutons, textes, débordements, hors connexion, partage, etc.

- `npm run test:navigateur` : tous les parcours sur le site tel quel.
- `npm run test:navigateur:construit` : tous les parcours sur la version construite (`npm run build` d'abord).
- `node tests/navigateur/lancer.mjs pastille appli` : seulement ceux-là.

Variables : `CHROME` (chemin de Chrome ; par défaut celui du Mac, `google-chrome` ailleurs), `CAPTURES` (dossier des captures d'écran, dossier temporaire par défaut), `CONSTRUIT=1`.

GitHub les lance à chaque demande de fusion (`.github/workflows/publier.yml`) ; une fusion n'est faite que s'ils passent.

Sur une machine qui n'est pas un Mac (dont celles de GitHub, sous Linux), les quelques contrôles de largeur de texte (« le titre tient sur une ligne », « le nom de la devise n'est pas coupé ») sont sautés : ils dépendent de la police du Mac et de l'iPhone (SF Pro), qu'on ne peut pas installer ailleurs. Ils restent vérifiés sur le Mac.
