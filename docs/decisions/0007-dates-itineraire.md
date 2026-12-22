# 0007 — Itinéraire : enregistrer l'année des journées, sans conversion automatique

- **Statut :** préparée le 22/12/2026, à la demande de Mohamed. Interrupteur **éteint** : aucun séjour n'est converti.
- **Contexte :** une journée est enregistrée « 5 janv. », sans année ; l'appli la devine avec les dates du séjour (`resolveTripDate`). L'étape, ses journées et ses activités sont reliées par ce texte exact. Sans dates de séjour, ou loin de ces dates, l'année devinée peut être fausse.

## Choix

- **Deux formats lus par la même appli** : 1 (« 5 janv. ») et 2 (« 2028-01-05 », avec `schemaVersion: 2` dans le séjour). Toute écriture passe par `dateToItineraryValue`, tout affichage par `itineraryDayText`. À l'écran, l'année ne se voit que si elle serait mal devinée.
- **Lire d'abord, écrire ensuite** : cette version est mise en ligne avec l'interrupteur éteint. On n'allume qu'une fois les appareils à jour : une version plus ancienne afficherait « 2028-01-05 » et réécrirait des dates courtes.
- **Conversion voulue, séjour par séjour** (Réglages, « Copie de secours », « Enregistrer l'année »), jamais à l'ouverture : la synchronisation compare le séjour affiché à celui du serveur, une conversion automatique ferait croire à une modification et afficherait de faux « Deux versions ».
- **Même chemin que l'import d'une copie** : version d'avant gardée sur l'appareil, puis « Revenir à cette version ». Pas assez de place : rien n'est converti.
- **Contrôle avant d'enregistrer** (`sameReading`) : mêmes étapes, mêmes jours, mêmes activités au même jour, tout le reste identique. Sinon rien n'est converti.
- **On ne devine pas** : sans dates de séjour, la conversion est refusée. Une date illisible est gardée telle quelle et signalée.
- **Deux personnes, deux formats** (`alignVersions`) : les trois versions sont mises au même format avant d'être réunies ; si c'est impossible, la personne choisit.
- **Séjour déplacé d'un an** (`followTripDates`) : les journées suivent, comme avant.

## Écarté

- Double écriture (ancien et nouveau champs) avec empreinte, prévue dans la feuille de route : inutile si toutes les versions savent lire les deux formats avant la première écriture, et une source d'erreurs de plus.
- Écrire « 5 janv. 2028 » : lisible par les anciennes versions, mais ambigu à trier et à comparer.

## Retour en arrière

Éteindre l'interrupteur arrête les conversions ; les séjours déjà convertis restent lisibles. Pour un séjour précis : « Revenir à cette version », sur l'appareil qui a converti (les changements faits depuis sont mis de côté, pas perdus).

## Avant d'allumer (accord de Mohamed à chaque étape)

1. Cette version en ligne depuis assez longtemps pour que chaque appareil du groupe l'ait ouverte.
2. Savoir s'il existe des séjours d'autres personnes (nombre de comptes, sans ouvrir les séjours).
3. Copie de secours téléchargée du séjour concerné, puis conversion d'un seul séjour.

## Limites

- Les heures n'ont pas de fuseau enregistré, et c'est voulu (22/12/2026) : `js/fuseaux.js` le calcule avec la ville ou le code de l'aéroport. Rien à convertir ni à synchroniser, et changer la ville d'une étape corrige aussi l'heure. Une ville pas reconnue garde son heure telle quelle. Enregistrer un fuseau choisi à la main reste possible plus tard si ce cas gêne vraiment.
- L'interrupteur s'allume pour les essais sur `localhost` seulement (`localStorage.getready_essai_dates = '1'`).

## Essais

`tests/dates-itineraire.test.mjs` (conversion, cas limites, réunion, séjour déplacé) et parcours `dates-itineraire` (convertir, comparer l'écran, modifier, recharger, revenir en arrière), séjours inventés seulement.
