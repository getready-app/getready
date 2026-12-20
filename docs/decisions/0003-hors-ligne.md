# 0003 — Hors ligne complet : garder le système actuel de l'appareil, sans IndexedDB ni Dexie

- **Statut :** réalisée le 20/12/2026, à la demande de Mohamed (« Hors ligne complet », puis « Oui, fais les deux »). En ligne le 20/12/2026 (Pull Request n° 52, version 254), avec son accord.
- **Contexte :** la feuille de route demandait « IndexedDB (cache local de Firestore et/ou Dexie, choix documenté), file de synchronisation, gestion des conflits, indicateur ».

## Ce qui existait déjà (constaté par un essai, réseau vraiment coupé dans Chrome, vrai service worker)

- **Copie de l'appareil** de chaque séjour ouvert (`getready_local_trip_data_…`) et **journal des modifications en attente** (`getready_pending_cloud_save_…`), avec le point de départ de chaque modification : c'est déjà une file de synchronisation.
- **Conflits** : enregistrement par transaction, réunion des deux versions quand c'est possible, sinon la personne choisit (C1, T37, T39). Testé sur l'émulateur Firestore.
- **Indicateur** : « Hors connexion : tes modifications partiront au retour du réseau. », sur l'accueil et dans Réglages.
- **Appli rouverte sans réseau** (service worker) avec la modification, qui part seule au retour du réseau.

## Ce qui manquait

1. Sans réseau, seul le **dernier** séjour ouvert était proposé.
2. Un séjour **jamais ouvert** sur l'appareil n'était pas disponible en avion.

## Choix

- **Garder le système actuel** (stockage de l'appareil + journal + transactions), et non le cache persistant de Firestore ou Dexie :
  - il est déjà testé contre l'émulateur (163 scénarios), y compris les pertes de données trouvées en relecture ;
  - le cache persistant de Firestore changerait la configuration Firebase (accord et tests nécessaires) et le moment où les instantanés arrivent, donc les règles « quelle version garder ? » ;
  - Dexie ajouterait une dépendance et une migration des copies déjà gardées, pour le même résultat.
- **Copies sans lecture en plus** : la liste des séjours lit déjà chaque séjour en ligne ; sa version est gardée, une fois le séjour affiché confirmé par le serveur.
- **Jamais à la place de ce qui pourrait ne pas être en ligne** : pas le séjour affiché, pas un séjour avec une modification en attente, pas une copie différente qui n'a jamais été confirmée (la question « quelle version garder ? » reste posée).
- **Place limitée** : les copies s'arrêtent avant 2 millions de caractères dans le stockage de l'appareil, pour laisser la place au séjour ouvert.
- **Mêmes clés** que les copies existantes : « Effacer aussi mes séjours de cet appareil » à la déconnexion les efface aussi. La page de confidentialité disait déjà « une copie de tes séjours pour les lire sans réseau ».
- **Toujours refusé sans réseau**, avec le message clair existant : créer, dupliquer, archiver un séjour (le serveur doit le faire pour ne rien perdre ni dédoubler).

## Limites connues

- Les cartes, la météo et les taux de change demandent toujours Internet (messages existants).
- Un séjour ajouté par quelqu'un d'autre pendant qu'on est sans réseau n'apparaît qu'au retour du réseau.
- Pas vérifié sur un vrai téléphone en mode avion, ni sur Android.
