# Mode « données fictives » de GetReady

> Outil de la **phase 1** (design et fonctionnalités). Décision : `docs/decisions/0002-donnees-fictives.md` (acceptée le 17/12/2026).
> Tout ce qu'on y voit est **inventé**. Rien n'est envoyé au vrai Firebase.

## À quoi ça sert

Essayer **tous** les écrans de GetReady (connexion, création de compte, Compte, plusieurs séjours, Partager, invitations, membres, synchronisation, erreurs…) sans toucher au vrai projet Firebase.

Le **vrai** code du site tourne (`index.html`, `js/app.js`, `js/firebase-sync.js`), sans changer une ligne. Seul le SDK Firebase est remplacé par de faux modules (`firebase/`), qui gardent une base fictive dans le navigateur.

## Lancer

```bash
npm run fictif
```

Puis ouvrir **http://127.0.0.1:8010** (ou http://localhost:8010). Pour arrêter : `Ctrl + C`.

Tu reconnais le mode fictif :

- au bandeau jaune en haut : « Données fictives — rien n'est enregistré en ligne » ;
- au titre de l'onglet, qui commence par « [Données fictives] ».

Le port **8000** reste celui du vrai site (vrai Firebase) : les deux ne se mélangent jamais, car chaque adresse a son propre stockage dans le navigateur.

## Essayer sur un téléphone (même Wi-Fi)

```bash
npm run telephone
```

Le serveur affiche un lien à ouvrir sur le téléphone. À faire chez soi, jamais sur un Wi-Fi public.

- **Éteint par défaut** : `npm run fictif` reste visible seulement sur le Mac.
- Le lien contient un **code secret**, nouveau à chaque démarrage. Sans lui, rien n'est servi. Il devient un cookie et disparaît de l'adresse.
- Seulement une adresse de réseau privé, seulement les fichiers de l'appli, arrêt automatique après 2 heures (ou `Ctrl + C`).
- La connexion n'est pas chiffrée : données fictives seulement, jamais un vrai compte.
- **Pas essayable ainsi** : l'installation de l'appli, le vrai hors connexion et la copie automatique d'un lien. Les navigateurs les réservent aux adresses en https.

## Comptes fictifs

Mot de passe de test, le même pour tous les comptes : **`voyage-fictif-26`**
(c'est la constante `MOT_DE_PASSE_FICTIF` de `donnees.mjs` ; si elle change, mets ce fichier à jour).

| Compte | Ce qu'il permet de voir |
|---|---|
| `lea@exemple.test` | Compte principal, 4 séjours : « Road trip en Bretagne (fictif) » (partagé avec Yanis), « Hiver à Montréal (fictif) » (en cours, 2 vols, dépenses en dollars canadiens), « Idées pour l'été (fictif) » (vide : guide de démarrage, pages vides), « Anniversaire à Marseille (fictif) » (séjour de Yanis partagé avec Léa) |
| `yanis@exemple.test` | Propriétaire du séjour à Marseille, membre de la Bretagne |
| `sami@exemple.test` | Aucun séjour (« Créer mon premier séjour », statut « Compte prêt · séjour encore local. ») ; une invitation valide et une expirée |
| `jules@exemple.test` | Membre d'un séjour supprimé : l'accueil dit « Ce séjour n'existe plus » et propose d'en créer un |
| `nora@exemple.test` | **Pas de compte** : crée-le, puis accepte son invitation |

**Avant d'essayer Sami, remets la base à zéro** : http://127.0.0.1:8010/__fictif/reinitialiser.
Pourquoi : `js/firebase-sync.js` ne montre son état que sur un appareil « neuf », où aucun séjour n'a encore été ouvert (sur cette adresse). Si Léa ou Yanis a déjà ouvert un séjour dans ce navigateur, Sami voit à la place « Séjour en attente de données locales. » et l'écran « Ce séjour est vide. Tu peux l'initialiser depuis Réglages… ». C'est aussi ce que verrait une vraie personne sur un appareil partagé.

Adresses pour voir les messages d'erreur :

| Ce que tu tapes | Message attendu |
|---|---|
| `reseau@exemple.test` | problème de réseau |
| `bloque@exemple.test` | trop d'essais |
| mauvais mot de passe, ou `inconnu@exemple.test` | adresse ou mot de passe incorrect |
| création de compte avec `lea@exemple.test` | adresse déjà utilisée |
| mot de passe de moins de 6 caractères | mot de passe trop court |
| une adresse qui ne finit pas par `@exemple.test` | adresse invalide (seul ce domaine d'essai est accepté) |

« Mot de passe oublié » affiche le message de réussite, mais **aucun e-mail n'est envoyé** (une ligne le dit dans la console).

## Liens d'invitation fictifs

| Lien | À ouvrir avec | Mode fictif | Site en ligne (vraies règles) |
|---|---|---|---|
| http://127.0.0.1:8010/?invite=invitation-fictive-valide | Sami | fenêtre « Rejoindre ce séjour ? » (Rejoindre ou « Pas maintenant ») | pareil |
| http://127.0.0.1:8010/?invite=invitation-fictive-expiree | Sami | « Ce lien d'invitation a expiré… » | « Missing or insufficient permissions. » (refus des règles) |
| http://127.0.0.1:8010/?invite=invitation-fictive-nora | Sami, puis Nora | avec Sami : « Connecte-toi avec l'adresse nora@exemple.test… » ; après création du compte Nora : acceptation | avec Sami : « Missing or insufficient permissions. » (refus des règles) ; avec Nora : acceptation |
| http://127.0.0.1:8010/?invite=invitation-inconnue | n'importe qui | « Cette invitation n'existe plus ou le lien est invalide. » | « Missing or insufficient permissions. » (refus des règles) |

**Attention : pour ces trois invitations impossibles, le mode fictif ne montre PAS ce que voit un vrai utilisateur.** En ligne, `firestore.rules` refuse de lire une invitation expirée, destinée à une autre adresse ou qui n'existe pas. L'appli affiche alors tel quel le message anglais du SDK : « Missing or insufficient permissions. ». Les messages français existent dans le code, mais personne ne les voit en ligne. Le faux SDK ne simule aucune règle : il les montre quand même.

**Défaut à traiter** (tour complet ou phase 2) : ce message technique en anglais, à remplacer par une phrase claire. Ne peaufine pas les trois messages français en pensant qu'ils sont visibles.

Pour voir l'écran du site en ligne :

1. remets la base à zéro (http://127.0.0.1:8010/__fictif/reinitialiser) : tu es déconnecté ;
2. ouvre le lien **sans** `?fictif-compte`, par exemple http://127.0.0.1:8010/?invite=invitation-fictive-expiree (avec `?fictif-compte=sami`, la connexion se ferait au chargement, avant que tu puisses taper la commande) ;
3. dans la console : `getreadyFictif.refuser({ chemin: 'tripInvites/*', operation: 'getDoc' })` ;
4. connecte-toi avec `sami@exemple.test` : « Missing or insufficient permissions. », puis « Compte prêt · séjour encore local. ».

`invitation-fictive-yanis` et `invitation-fictive-lea` sont déjà utilisées : « Retirer » Yanis (connectée en Léa, séjour Bretagne, panneau Partager) invalide son lien.

## Interrupteurs

### Dans l'adresse

| Paramètre | Effet |
|---|---|
| `?fictif-compte=yanis` | cet onglet a **sa propre session** (prénom ou uid, par exemple `fictif-yanis`) : Léa dans un onglet, Yanis dans un autre, pour voir les changements d'une autre personne |
| `?fictif-latence=3000` | chaque opération attend 3 secondes (écran « Préparation… », états de synchronisation) |
| `?fictif-panne=sdk` | le SDK « ne se charge pas » : écran « Connexion impossible pour le moment » |
| `?fictif-reset=1` | remet la base fictive et les données de l'appli comme au premier lancement |

Raccourci pour la remise à zéro : http://127.0.0.1:8010/__fictif/reinitialiser (renvoie vers `/?fictif-reset=1`).

Sans `?fictif-compte`, la session est partagée entre les onglets, comme avec le vrai Firebase.

`?fictif-latence` reste actif dans l'onglet, **même après un rechargement sans le paramètre** (il est gardé dans le `sessionStorage` de l'onglet). Pour revenir à la normale : `getreadyFictif.latence(150)` dans la console, ou la remise à zéro.

### Dans la console du navigateur

```js
getreadyFictif.compteActif()        // qui est connecté ?
getreadyFictif.etat()               // latence, hors connexion, refus en cours
getreadyFictif.latence(2000)        // lenteur de 2 secondes
getreadyFictif.horsLigne(true)      // hors connexion (false pour revenir), gardé même après un rechargement
getreadyFictif.refuser({ operation: 'setDoc' })                         // sauvegardes refusées (jusqu'à toutAccepter ou au rechargement)
getreadyFictif.refuser({ chemin: 'userTrips/fictif-lea', operation: 'onSnapshot' }) // écoute du séjour Bretagne refusée, la prochaine fois qu'il s'ouvre
getreadyFictif.refuser({ operation: 'setDoc', code: 'unavailable', fois: 1 })      // un seul refus, avec un autre code
getreadyFictif.toutAccepter()       // plus aucun refus forcé
getreadyFictif.reinitialiser()      // base remise à zéro, puis rechargement
```

`refuser()` sert à afficher les **vrais messages** de l'appli quand Firebase refuse une opération. À savoir :

- **ce qui reste, ce qui part au rechargement de la page** : la latence et le hors connexion restent actifs dans l'onglet (jusqu'à `getreadyFictif.latence(150)`, `getreadyFictif.horsLigne(false)` ou la remise à zéro) ; les refus de `refuser()` sont **perdus** (ils ne sont gardés qu'en mémoire) ;
- **l'enregistrement d'un séjour** passe par une transaction (lecture puis écriture) : `operation: 'setDoc'` la refuse aussi ;
- un refus ne touche que les opérations **qui suivent** : refuser l'écoute (`onSnapshot`) d'un séjour déjà ouvert ne change rien à l'écran ;
- pour refuser une lecture faite **à la connexion** (invitation, liste des séjours) : se déconnecter, poser le refus, puis se reconnecter par le formulaire (sans `?fictif-compte`).

Recette pour voir l'écran « Impossible de charger ce séjour pour l'instant. » :

1. remets la base à zéro (http://127.0.0.1:8010/__fictif/reinitialiser) : le séjour n'a encore jamais été ouvert sur cet appareil ;
2. dans la console : `getreadyFictif.refuser({ chemin: 'userTrips/fictif-lea/trips/*' })` (toutes les lectures, pas seulement l'écoute : sinon les lectures de la connexion mettent le séjour dans le cache de l'onglet, et l'écran ne s'affiche pas) ;
3. connecte-toi avec Léa, puis ouvre « Hiver à Montréal (fictif) » : l'écran « Impossible de charger ce séjour pour l'instant. » et le message de refus s'affichent.

Effet visible à connaître : avec ce refus, Montréal et « Idées pour l'été » s'appellent « Mon séjour » dans la liste des séjours.

## Vols fictifs (Carnet → Vols → « Rechercher le vol »)

| Numéro | Résultat |
|---|---|
| `ZZ1234` | 1 vol, Paris → Montréal (« Compagnie fictive (ZZ) ») ; « Choisir » remplit le formulaire |
| `ZZ1235` | 1 vol, Montréal → Paris (le retour) |
| `ZZ0000` | aucun vol trouvé |
| `ZZ9999` | erreur « Service de vol fictif indisponible » |
| tout autre numéro | aucun vol trouvé (le vrai service n'est jamais appelé) |

N'importe quelle date marche. Les réponses ont exactement la forme de celles du vrai Worker (`flight-api/src/index.js`).

## Options du serveur

```bash
npm run fictif -- --port 8011        # autre port (8000, 5500 et les ports du Worker de vols sont refusés)
npm run fictif -- --sans-externe     # bloque aussi la météo, les taux de change et les cartes
npm run fictif -- --sans-importmap   # vérification : l'appli doit afficher « Connexion impossible pour le moment »
npm run fictif -- --avec-sw          # sert le vrai sw.js (par défaut : service worker neutre)
npm run fictif -- --aide
```

- **Par défaut**, la météo (Open-Meteo), les taux de change (open.er-api.com) et les cartes Google sont de **vrais** services gratuits, appelés avec des lieux fictifs. `--sans-externe` les bloque, pour voir les messages « Météo indisponible » et « taux indisponible ».
- `--sans-importmap` sert à prouver que le mode échoue « fermé » : sans les faux modules, la règle de sécurité du navigateur bloque le vrai SDK. L'écran doit afficher « Connexion impossible pour le moment », et l'onglet Réseau ne doit montrer **aucune** requête vers gstatic, googleapis ou workers.dev.
- Par défaut, `sw.js` est remplacé par un service worker **neutre** : il vide les caches de cette adresse et se désinscrit. Chaque modification du design se voit donc tout de suite. Avec `--avec-sw`, le vrai `sw.js` est servi (et le piège du cache revient).

## Comment ça marche (pour l'oral)

`npm run fictif` lance `serveur.mjs`, un petit serveur Node **sans dépendance**. Quand il sert la page d'accueil, il y ajoute :

1. une balise `<meta name="getready-donnees-fictives">` : sans elle, les faux modules refusent de démarrer ;
2. une **import map** : une table qui dit au navigateur « quand le code demande `https://www.gstatic.com/firebasejs/<version>/firebase-auth.js`, charge plutôt `/outils/donnees-fictives/firebase/firebase-auth.mjs` ». La version est lue dans `js/firebase-sync.js` ;
3. une **CSP** (règle de sécurité du navigateur) : seuls les scripts du site sont permis, et seuls la météo, les taux et les cartes peuvent être joints. Firebase, le Worker de vols et le relais allorigins sont bloqués. C'est le filet de sécurité si l'import map ne marchait plus ;
4. le titre « [Données fictives] … » et le bandeau.

Il remplace aussi `js/flight-api-config.js` (la recherche de vol appelle `/__fictif/vols` sur le même serveur, qui répond avec `vols.mjs`) et `sw.js` (version neutre).

Le fichier `index.html` du dépôt ne change pas : le site publié ne sait rien du mode fictif. Des tests le vérifient (`tests/donnees-fictives-securite.test.mjs`).

### Verrous de sécurité du serveur

- Il écoute seulement sur **127.0.0.1** : il est invisible depuis le Wi-Fi.
- Il refuse les ports du vrai mode (8000, 5500 et ceux autorisés par le Worker de vols, lus dans `flight-api/wrangler.toml`).
- Il ne sert que les fichiers du dépôt : jamais `..` (même encodé), un fichier caché (`.git`, `.env`…), `node_modules`, un lien qui sort du dépôt, ni un fichier rangé à côté du dépôt.
- Seuls les types de fichiers du site sont servis (scripts, styles, images, polices, JSON…). Les autres pages HTML du dépôt ne sont pas servies.
- Le vrai `sw.js` (sauf avec `--avec-sw`) et la vraie configuration du Worker ne sortent jamais, quelle que soit la façon d'écrire l'adresse : majuscules, caractères spéciaux que le disque du Mac ramène à des lettres simples, lien. Le serveur décide sur le vrai fichier visé. Une barre finale après un nom de fichier (`/sw.js/`) est refusée.
- Il refuse un autre nom d'hôte que 127.0.0.1 ou localhost (protection contre le « DNS rebinding »).
- Toutes les réponses portent `Cache-Control: no-store` : le navigateur ne garde aucune vieille copie.

## Ce que le mode fictif ne prouve PAS

- **Les règles d'accès** (`firestore.rules`) ne sont pas simulées : avec le faux SDK, n'importe quel compte peut lire et écrire n'importe quel document. Un parcours qui marche ici peut être refusé en ligne. Exemples : les trois invitations impossibles (en ligne, « Missing or insufficient permissions. » à la place des messages français : voir « Liens d'invitation fictifs »), « Retirer » une personne dont le lien est déjà supprimé (M12), les failles E5 et E6.
- **Le vrai réseau** : pas de vraies coupures, pas de nouvelles tentatives comme dans le vrai SDK.
- **La vraie authentification** : aucun e-mail envoyé ni vérifié, pas de jeton qui expire.
- **Plusieurs appareils** : la base fictive vit dans un seul navigateur.
- **Le cache du SDK** : le faux garde dans le cache de l'onglet chaque document lu, jusqu'au rechargement de la page (comme le cache « LRU » du SDK). Le SDK 10.12.2 chargé par le site vide peut-être ce cache dès qu'un document n'est plus écouté (cache « eager ») : ce n'est pas vérifié (il faudrait le réseau). Conséquence : ici, hors connexion, un changement de séjour affiche « Séjour chargé. Tout est à jour. », alors que le site en ligne afficherait peut-être « Hors connexion · séjour affiché depuis cet appareil. » ou l'écran « Hors connexion : ce séjour n'est pas encore sur cet appareil. ». Pour voir l'état « Hors connexion · séjour affiché depuis cet appareil. » ici, coupe le réseau **avant** d'ouvrir l'onglet (c'est le test « hors connexion dès l'ouverture » de `tests/donnees-fictives-parcours.test.mjs`) :
  1. connecte-toi avec Léa, ouvre son séjour (il est copié sur l'appareil), puis déconnecte-toi ;
  2. dans la console : `getreadyFictif.horsLigne(true)` (gardé dans l'onglet) ;
  3. dans le même onglet, ouvre http://127.0.0.1:8010/?fictif-compte=lea : le faux SDK démarre sans rien dans son cache, hors connexion ;
  4. `getreadyFictif.horsLigne(false)` fait revenir le réseau.
- **Le comportement exact du SDK** chargé par le site en ligne.

Ces preuves restent aux tests de l'émulateur, en **phase 2** : `npm run test:emulator` et `npm run test:emulator:eager`. Ne cite jamais le mode fictif comme preuve de sécurité.

## Consignes

- **Ne jamais importer ta vraie copie de sauvegarde** dans le mode fictif. Utilise seulement les copies fictives de `outils/donnees-fictives/fichiers/` :
  - `copie-fictive.json` : une copie valide, « Week-end à Annecy (fictif) », pour essayer l'import ;
  - `copie-invalide.json` : un fichier qui n'est pas une copie GetReady, pour voir le message d'erreur de l'import.
- **Ne jamais te connecter avec un vrai compte** sur http://127.0.0.1:8010. Les vrais comptes, c'est le port 8000.
- Ne lance pas un autre serveur (par exemple `python3 -m http.server 8010`) sur le port 8010 : la page n'aurait ni l'import map ni la CSP.
- Ce que tu crées ici reste dans ce navigateur et disparaît à la remise à zéro : ne t'en sers pas pour de vraies données.
- La démo publique sans compte marche aussi sur 8010 (avec le bandeau en plus).

## Fichiers

| Fichier | Rôle |
|---|---|
| `serveur.mjs` | le serveur local (`npm run fictif`) |
| `vols.mjs` | les vols fictifs ZZ |
| `donnees.mjs` | les comptes, séjours et invitations de départ |
| `firebase/` | les faux modules du SDK (`firebase-app.mjs`, `firebase-auth.mjs`, `firebase-firestore.mjs`) et `magasin.mjs` (base, session, interrupteurs) |
| `fichiers/` | copies d'import fictives (`copie-fictive.json`, `copie-invalide.json`) |

Tests : `npm test` lance aussi `tests/donnees-fictives-*.test.mjs`. `tests/donnees-fictives-integration.test.mjs` vérifie que les morceaux s'emboîtent, sans navigateur : page servie, import map, faux modules, vrai `js/firebase-sync.js`, CSP, recherche de vol, et ce mode d'emploi.
