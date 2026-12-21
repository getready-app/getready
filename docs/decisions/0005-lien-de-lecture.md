# 0005 — Lien de lecture sans compte : une copie choisie, lisible par qui a le lien

- **Statut :** préparée le 21/12/2026, à la demande de Mohamed (« Lien sans compte », puis ses choix). Règles n° 4 publiées le 21/12/2026, puis site en ligne le même jour (Pull Request n° 57, version 276), avec son accord.
- **Choix de Mohamed :** la copie montre l'itinéraire et la carte, les vols et trajets, les préparatifs et le budget ; elle reste valable jusqu'à 30 jours après la fin du séjour ; elle suit automatiquement les modifications.

## Choix techniques

- **Une copie à part** (`readLinks/{jeton}`), et non le séjour lui-même : le séjour reste lisible par ses seuls membres. La copie ne contient que les parties choisies (`js/lien-lecture.js`, `LINK_PARTS`), et les règles refusent toute autre partie. Retirés en plus : PNR et places des vols, place et notes des trajets (où l'on note souvent des codes), réglages autres que le fond.
- **Le jeton** : 32 caractères hexadécimaux tirés au hasard (128 bits). Les règles permettent de lire une copie par son jeton exact, jamais de lister les copies. L'adresse ne contient rien d'autre que ce jeton ; le site n'envoie jamais l'adresse complète aux autres sites (réglage par défaut des navigateurs).
- **La fin** : `expiresAt` = fin du séjour + 30 jours (90 jours après aujourd'hui sans date de fin), jamais plus de 790 jours ; après, les règles refusent la lecture.
- **La mise à jour** : après chaque enregistrement réussi, par l'organisateur ou par qui peut modifier le séjour (jamais par un lecteur), dans une transaction qui ne recrée jamais un lien coupé. Le jeton est rangé dans le séjour avec l'identité du séjour : une sauvegarde réimportée ailleurs ne touche jamais ce lien.
- **Couper le lien** : l'organisateur supprime la copie ; la supprimer en même temps que le séjour (suppression du séjour ou du compte).
- **La page du lien** (`?lien=…`) : sans compte et sans écran de connexion, comme la démo ; rien n'est gardé ni envoyé ; les séjours de l'appareil ne sont jamais montrés à la place ; en lecture seule (même liste d'actions permises que le rôle lecteur, plus aucune action de compte).

## Pourquoi pas autrement

- Rendre le séjour lui-même lisible sans compte : il aurait fallu montrer tout (commentaires, codes, infos utiles), ou des règles champ par champ impossibles à écrire pour des listes.
- Une copie figée : Mohamed a choisi qu'elle suive les modifications.

## Essais

- Émulateur : `tests/emulator/firestore-rules-lien.test.mjs` (5 essais, deux modes) et tous ceux d'avant ; le code du site en ligne essayé avec les règles n° 4.
- Tests : `tests/lien-lecture.test.mjs`, et le test qui vérifie que les règles n° 4 n'ajoutent que le bloc du lien (`tests/email-confirme.test.mjs`).
- Parcours sur le serveur de test : création, contenu de la copie, mise à jour, page du lien en lecture seule, coupure, service injoignable.
