# 0004 — Rôle lecteur : bloqué par les règles, caché par l'appli

- **Statut :** préparée le 21/12/2026, à la demande de Mohamed (« Rôle lecteur », puis « Oui, partie 1 »). Règles n° 3 publiées le 21/12/2026, puis site en ligne le même jour (Pull Request n° 56, version 271), avec son accord.
- **Contexte :** la feuille de route demandait « Rôle lecteur, lien de partage en lecture seule sans compte ». Mohamed a choisi de faire d'abord le rôle lecteur avec compte (partie 1) ; le lien sans compte (partie 2) viendra après, avec ses propres choix de vie privée.

## Choix

- **Les règles Firestore décident**, pas l'écran : un lecteur (`role: 'viewer'` dans sa fiche de membre) lit le séjour, et toute écriture est refusée par le serveur, sauf sa marque « rangé » de la page « Mes séjours » (`data.archivedBy`, et rien d'autre dans la même écriture).
- **L'invitation fixe le rôle** : une invitation « lecteur » ne permet de devenir que lecteur ; une invitation sans rôle (toutes celles d'avant) donne « Peut modifier ». Une fiche de membre sans rôle compte comme « Peut modifier » : rien ne change pour les personnes déjà invitées.
- **Seul l'organisateur change un rôle**, et la fiche est réécrite à l'identique sauf le rôle.
- **Dans l'appli, liste de ce qui est permis** (et non de ce qui est interdit) : une action nouvelle est refusée et cachée d'office en lecture seule. Les cases restent visibles (on voit ce qui est coché), sans réagir.
- **Rôle suivi en direct** (écoute de sa propre fiche de membre) : si l'organisateur change le rôle, l'écran suit sans recharger. Le rôle de lecteur est gardé sur l'appareil pour rester en lecture seule sans réseau ; effacé avec le compte.
- Un lecteur **ne vote pas et ne commente pas** : plus simple et plus sûr. On pourra l'ouvrir plus tard.

## Pourquoi pas autrement

- Cacher les boutons sans changer les règles : n'importe qui pourrait écrire en contournant l'appli.
- Une liste d'actions interdites : une action ajoutée plus tard serait permise par oubli.

## Essais

- Émulateur Firestore : `tests/emulator/firestore-rules-lecteur.test.mjs` (7 essais, deux modes), plus tous les essais d'avant ; le code du site en ligne essayé avec les règles n° 3.
- Tests : `tests/lecteur.test.mjs`, et le test qui vérifie que les règles n° 3 n'ajoutent rien d'autre que le rôle (`tests/email-confirme.test.mjs`).
- Parcours sur le serveur de test : Léa passe Yanis en lecture seule, invitation « Seulement le voir », chaque page sans bouton pour modifier, rien d'enregistré, son propre séjour modifiable, rôle changé en direct.
