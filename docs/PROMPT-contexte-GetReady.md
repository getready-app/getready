> **ARCHIVÉ le 06/12/2026.** Ce fichier est remplacé par `AGENTS.md` (à la racine du dépôt), tenu à jour à chaque session. Il est conservé pour l'historique ; certaines informations y sont dépassées (identité « Ocean Teal », nombres de lignes et de tests).

# Prompt de contexte — GetReady

> À copier tel quel au début d'une conversation avec une IA (Claude, ChatGPT, etc.) avant de lui demander quoi que ce soit sur le site. Il décrit le produit, son fonctionnement, son code et ses règles de travail.

---

## 1. Ton rôle

Tu vas m'aider sur **GetReady**, mon projet de BTS : une application web de préparation et d'organisation de voyages et de séjours. Lis tout ce contexte avant de répondre. Quand une information manque, demande-la ou lis le fichier concerné plutôt que de deviner. Réponds en français.

- Site en ligne : https://getready-app.github.io/getready/
- Démo sans compte : https://getready-app.github.io/getready/?demo=japon
- Dépôt : https://github.com/getready-app/getready (branche publiée : `main`)

## 2. Le produit en bref

GetReady rassemble au même endroit tout ce qu'il faut pour préparer un séjour (vacances, week-end, déplacement professionnel, événement), seul ou à plusieurs : les dates, l'itinéraire jour par jour, les préparatifs à cocher, le budget partagé et les réservations.

Principes qui guident toutes les décisions :

1. **Accessible à tout le monde.** Une personne qui installe l'appli doit comprendre seule quoi faire, sans tutoriel.
2. **Pensé d'abord pour le téléphone.** C'est une PWA installable : plein écran, barre d'onglets en bas, hors ligne.
3. **Interface épurée, façon Apple.** Les fonds sont neutres (blanc/gris en clair, noir en sombre). La couleur sert aux icônes en tuiles colorées et à un seul accent. Le thème suit le mode clair/sombre de l'appareil.
4. **On tutoie** partout (« Ajoute ta première destination »), sans majuscules criardes. Les titres et étiquettes sont en casse de phrase.
5. **L'essentiel d'abord.** Chaque page commence par ce qui sert le plus (dépenses avant outils, réservations avant carte). Le reste se replie ou passe en bas.

## 3. Parcours de l'utilisateur

1. **Connexion.** Un écran demande l'e-mail et le mot de passe (Firebase Authentication). On peut aussi créer un compte ou réinitialiser le mot de passe. Trois lignes expliquent l'intérêt de l'appli, et un lien ouvre la démo sans compte.
2. **Démo.** `?demo=japon` charge un printemps au Japon fictif (Osaka, Kyoto, Tokyo) du 29/03 au 09/04/2027 pour Léa et Yanis, avec un budget fictif de 5 200 €. Les anciens liens `?demo=newyork` et `?demo=lisbonne` y mènent. Ajouter `&reset=1` remet les données de départ. La démo n'est jamais synchronisée : ses données restent dans le navigateur.
3. **Premier séjour.** L'accueil affiche le guide « Ton séjour commence ici » avec deux étapes : donner un nom et des dates, puis ajouter une première destination.
4. **Navigation.**
   - Sur téléphone (moins de 1080 px) :
     - 5 onglets en bas : Accueil, Itinéraire, Préparatifs, Budget, Carnet ;
     - Réglages est une roue dentée en haut à droite.
   - Sur ordinateur : une barre latérale contient les 6 entrées et un bouton « Nouveau séjour ».
5. **Barre du haut**, présente partout :
   - le nom du séjour actif ; le toucher permet de le modifier, ou de changer de séjour s'il y en a plusieurs ;
   - le bouton **« + Ajouter »**, qui ouvre « Que veux-tu ajouter ? » avec 7 choix nommés : étape ou activité, préparatif, dépense, réservation ou billet, info utile, vol ou transport, nouveau séjour. Chaque choix ouvre la bonne page puis son formulaire.

## 4. Les pages

### Accueil (« Vue d'ensemble »)

Sur téléphone, les blocs s'enchaînent dans cet ordre :

1. **Salutation** : « Bonjour / Bonsoir + prénom », avec une phrase adaptée à l'état du séjour.
2. **Guide de démarrage**, seulement si le séjour n'est pas encore défini.
3. **Carte du séjour** :
   - une photo de destination, puis le nom, les dates et la destination principale ;
   - le type et le groupe ;
   - la progression des préparatifs et un bouton d'action principal ;
   - un compte à rebours, caché s'il n'y a pas encore de date.
4. **Quatre chiffres clés cliquables** :
   - budget prévu ;
   - réservations (« 3 à réserver », « 0 confirmée sur 3 ») ;
   - préparatifs à faire ;
   - activités.
5. **Chronologie** : la carte du prochain jour (avec la météo du lieu), puis les 3 prochaines activités.
6. **À faire en priorité** : réservations à faire et préparatifs restants.
7. **Mes séjours** : affiché seulement s'il y a au moins 2 séjours.
8. **Vols et transports** : un bloc repliable.
9. **Calendrier du mois** : replié sur téléphone (« Voir le mois »).

Sur grand écran (1200 px et plus), le calendrier et la chronologie passent dans une colonne à droite.

### Itinéraire

- **Les étapes** :
  - elles défilent horizontalement : ville, dates, hébergement ;
  - on choisit une étape, puis une journée.
- **Le planning de la journée** :
  - chaque activité affiche son heure et son nom ;
  - toucher l'activité la montre sur la carte du séjour (MapLibre, OpenFreeMap) ;
  - une icône ouvre le lieu dans Google Maps.
- **Autour du planning** :
  - un mode de trajet (à pied, voiture, vélo, transports) et un lien « Trajet du jour » (Google Maps) ;
  - un bouton « + Ajouter une activité ce jour » ;
  - un export du programme vers un calendrier `.ics`.
- **La fenêtre « Gérer l'itinéraire »** permet d'ajouter, modifier ou supprimer des étapes, des journées et des activités.

### Préparatifs

- **En haut :** le pourcentage d'avancement.
- **Les listes :**
  - une liste « Tout le séjour », rangée par catégories (Papiers et réservations, À glisser dans le sac, Petits plaisirs…) ;
  - une liste par destination.
- **Pour s'y retrouver :** une recherche et des filtres Tout / À faire / Terminés.
- **Chaque préparatif** a une case ronde, comme dans Rappels.
- **Pour ajouter :** une ligne « + Ajouter un préparatif » en bas de chaque catégorie ; on tape puis on valide.

### Budget

1. Payé et Restant.
2. **« Où part le budget »** : une barre colorée et la liste des catégories, de la plus grosse à la plus petite.
3. Une recherche et un bouton « Filtres » (catégorie et paiement).
4. **Une ligne par dépense :**
   - icône de catégorie, nom, « catégorie · à payer · par X » et montant ;
   - toucher la ligne permet de la modifier ;
   - une case ronde marque la dépense comme payée.
5. **« Qui doit quoi »** : calcul des remboursements entre participants, en centimes pour éviter les erreurs d'arrondi.
6. Les participants, la devise d'affichage et un convertisseur de devises (taux indicatifs).
7. L'export CSV.

Chaque dépense garde sa devise d'origine et est convertie dans la devise du budget.

### Carnet (« Carnet pratique »)

- **Réservations et billets** :
  - une ligne chacune : nom, date et lieu, statut (À réserver / Confirmée / Annulée) ;
  - le détail s'ouvre en touchant : référence, notes, lien, Partager, Modifier ;
  - recherche, filtres et tri.
- **Infos utiles** : une ligne chacune, avec le texte et les sources officielles dans le détail.
- **Carte du séjour** : un itinéraire de l'hébergement vers une activité.
- **Export CSV** des réservations.

### Réglages

- **Compte et synchronisation**, présent seulement une fois connecté :
  - e-mail, choix du séjour, création d'un séjour ;
  - invitations, membres, déconnexion.
- **Affichage** :
  - couleur d'accent : Escapade (bleu-vert), Grand large (bleu) ou Douceur (lavande) ;
  - mode Automatique / Clair / Sombre ;
  - animations Automatique / Réduites ;
  - « Réinitialiser l'affichage ».
- **Photo du séjour** : choisie automatiquement selon la destination, ou parmi des illustrations.
- **Tes données** : télécharger ou importer une copie JSON du séjour.

### Comportements communs

- **Fenêtres.** Sur téléphone, elles montent du bas comme des feuilles iOS.
- **Supprimer.**
  - Une croix sur la ligne (préparatifs) ou le bouton rouge « Supprimer » de la fenêtre de modification (dépenses, réservations, infos).
  - La suppression est immédiate, et un bandeau **« Supprimé : … · Annuler »** reste 7 secondes. Il n'y a pas de fenêtre de confirmation.
  - Toute nouvelle modification fait disparaître le bandeau.
- **Encoche iPhone.** Dans l'appli installée, la barre du haut laisse la place à l'heure et à la Dynamic Island grâce à `env(safe-area-inset-top)`.

## 5. Modèle de données

Un séjour est **un seul objet JSON** (`appData`). Il est stocké en entier dans `localStorage`, et dans Firestore pour les comptes connectés.

```js
{
  tripTitle: 'Mon séjour', tripStart: 'AAAA-MM-JJ', tripEnd: 'AAAA-MM-JJ',
  tripType: 'Vacances',            // Vacances, Week-end, Voyage professionnel, Événement, Road trip…
  tripGroup: 'Autre',              // Solo, Couple, Amis, Famille, Équipe, Autre
  budgetCurrency: 'EUR', budgetPeople: ['Mohamed', 'Mélissa'],
  programme: [{                    // étapes de l'itinéraire
    id, ville, hotel, dateStart, dateEnd, maps,
    jours: ['23 déc.', '24 déc.'],                       // dates courtes en français
    activites: [{ id, date: '23 déc.', heure: '16:00', texte, lien }]
  }],
  checklist: [{ id, categorie, texte, checked }],        // liste « Tout le séjour »
  checklistsJour: { [idEtape]: [{ id, texte, checked }] }, // listes par destination
  budget: [{ id, nom, amount, currency, eur, categorie,  // Transport, Hébergement, Activités & Billets, Nourriture, Shopping, Autre
             payeurs: [], beneficiaires: [], parts: {}, methode, paid }],
  billets: [{ id, nom, date, heure, lieu, statut /* a-reserver | confirme | annule */, reference, lien, notes }],
  infos: [{ id, titre, desc, sources: [{ label, url }] }],
  vols: [{ date, dep, depTime, arr, arrTime, num1, num2, pnr, seats, … }], // num2 + layover* si escale ; terminal, porte, statut… optionnels
  transports: [{ id, type, train, date, depStation, depTime, arrStation, arrTime, seat, notes }],
  preferences: { theme, colorMode /* auto|light|dark */, motion, background }
}
```

À propos des dates :

- Les jours et les activités sont écrits en texte court (« 2 janv. »).
- `resolveTripDate()` retrouve l'année à partir des dates du séjour, ce qui gère le passage du Nouvel An. Il refuse les dates impossibles comme le 31 février.
- Le passage au stockage ISO partout est prévu mais pas encore fait.

## 6. Comptes, synchronisation et partage

**Firebase**

- Firebase Authentication (e-mail et mot de passe) et Cloud Firestore, version 10.12.2.
- Les SDK sont chargés à la demande depuis gstatic.
- La configuration Firebase est publique (côté client), mais on n'y touche pas sans raison.

**Organisation dans Firestore**

- **Séjours :**
  - `userTrips/{ownerUid}` contient le séjour « historique » ;
  - `userTrips/{ownerUid}/trips/{tripId}` contient les séjours suivants ;
  - chaque document a `{ ownerUid, tripId, tripTitle, data: appData, updatedAt }`.
- **Membres :** une sous-collection `members/{uid}`, avec le rôle `owner` ou `editor`. Chaque membre retrouve ses séjours par une requête `collectionGroup('members')` filtrée sur son UID.
- **Invitations :** `tripInvites/{jeton}`.
  - Une invitation est liée à l'e-mail de la personne invitée, au séjour, et expire au bout de 7 jours.
  - Le lien est de la forme `?invite=jeton`.
  - Elle donne le rôle `editor`.

**Règles d'accès (`firestore.rules`)**

- Seuls le propriétaire et les membres lisent ou modifient un séjour.
- Seul le propriétaire supprime et gère les membres.
- Rejoindre un séjour exige une invitation valide.

**Synchronisation**

- Elle est en direct (`onSnapshot`).
- Les écritures sont mises en file par séjour.
- Hors ligne, la sauvegarde attend dans `localStorage`, puis est renvoyée à la reconnexion.
- Si les données locales et distantes diffèrent au chargement, on demande laquelle garder.

**Clés `localStorage`**

- `voyage_data` : le séjour en cours.
- `voyage_japon_data` : une copie gardée pour la compatibilité avec une ancienne version.
- `getready_demo_japon_v1` : la démo. Les anciennes clés `cap_commun_demo_*` (« Cap Commun » est l'ancien nom du projet) sont effacées au chargement.

## 7. Architecture technique

- **Sans framework ni build.** HTML, CSS et JavaScript natif, avec des modules ES. Le site est statique, publié par **GitHub Pages** depuis `main`.
- **Lancer en local** : `python3 -m http.server 8000`, puis http://127.0.0.1:8000/?demo=japon

| Fichier | Rôle |
|---|---|
| `index.html` | Toutes les pages (`#page-accueil`, `#page-programme`, `#page-checklist`, `#page-budget`, `#page-infos`, `#page-settings`), la navigation, les fenêtres (`.modal`) et l'écran de connexion |
| `js/app.js` (~5 500 lignes) | Logique de l'appli : données, rendu de chaque page, dates, budget, exports, démo, actions |
| `js/firebase-sync.js` | Comptes, synchronisation, séjours multiples, invitations, panneau Compte |
| `js/currency.js` | Taux de change (open.er-api.com, mis en cache) et convertisseur |
| `js/flight-api-config.js` + `flight-api/` | Recherche de vol par numéro via un relais Cloudflare Worker (clé AeroDataBox/RapidAPI côté serveur uniquement) |
| `js/pwa.js`, `sw.js`, `manifest.json` | Appli installable et hors ligne |
| `css/app.css` | Point d'entrée unique des styles |
| `css/epure.css` | **Nouveau design system** (jetons `--ep-*`, composants, pages) |
| `css/epure-force.css` | Seulement des `!important` pour neutraliser l'ancien CSS |
| `css/styles.css`, `css/getready-shell.css` | Ancien CSS, conservé en couche basse en attendant sa suppression |
| `firestore.rules`, `firebase.json` | Règles d'accès Firestore |
| `tests/*.test.mjs` | Tests automatisés (environ 170) |

**Points d'architecture à connaître**

- **Aucun JavaScript dans le HTML.**
  - Les boutons portent `data-action="nomDeFonction"`, des arguments optionnels en JSON dans `data-action-args`, et `data-action-target` pour recevoir l'élément.
  - Un seul écouteur délégué appelle la fonction seulement si elle figure dans la liste blanche `const ACTIONS = { … }` de `app.js`. **Une nouvelle action doit y être ajoutée.**
- **Les couches CSS.**
  - `@layer epure-force, legacy, epure;` : le nouveau style (`epure`) l'emporte sur l'ancien (`legacy`) sans `!important`.
  - Pour contrer un `!important` de l'ancien CSS, on écrit dans `epure-force.css`.
  - Font Awesome n'est dans aucune couche : le surcharger demande `!important`.
- **Le service worker.**
  - Il sert la page en « réseau d'abord » et le reste en « cache d'abord ».
  - **À chaque modification publiée**, il faut incrémenter `CACHE_VERSION` dans `sw.js`, le `?v=` de `css/app.css`, et celui de `js/app.js` s'il a changé (dans `index.html` et dans la liste de précache de `sw.js`). Sinon les téléphones gardent l'ancienne version.
- **Les services externes**, tous sans clé dans le site :
  - météo : Open-Meteo ;
  - taux de change : open.er-api.com ;
  - cartes : Google Maps intégré, sans clé.

## 8. Design system (`css/epure.css`)

- **Jetons de couleur.**
  - Fonds : `--ep-bg` (#F2F2F7 en clair, #000 en sombre), `--ep-surface` (#FFF / #1C1C1E), `--ep-surface-2`, `--ep-fill`.
  - Texte : `--ep-ink`, `--ep-ink-2`, `--ep-ink-3`.
  - Accent : `--ep-accent` et `--ep-accent-text`, plus `--ep-accent-soft` pour les fonds légers et `--ep-accent-ink` pour le texte posé sur l'accent.
  - Tuiles d'icônes : `--ep-tile-teal | coral | lavender | yellow | blue | gray | red`.
  - Divers : `--ep-danger`, `--ep-success`, `--ep-radius`, `--ep-shadow`.
- **Mode sombre.**
  - `data-color-mode="dark|light"` sur `<html>` ; en mode automatique, l'appli suit `prefers-color-scheme`.
  - Les palettes ne changent que l'accent, via `data-theme="ocean|lavender"`.
- **Composants types.**
  - Des listes groupées façon Réglages iOS : fond blanc arrondi, lignes séparées par un filet.
  - Des tuiles d'icônes colorées de 30 à 32 px, des pastilles de statut, des fenêtres en feuille.
  - Des bandeaux et boutons arrondis (999px).
- **Accessibilité** (niveau WCAG AA vérifié en clair et en sombre sur toutes les pages) :
  - contraste suffisant ;
  - zones tactiles de 44 px minimum sur téléphone ;
  - focus clavier visible (`:focus-visible`) ;
  - réduction des animations respectée (`body.reduce-motion`, `prefers-reduced-motion`) ;
  - libellés `aria-*` sur les boutons en icône ;
  - aucun défilement horizontal de 320 px à 1920 px.
- **Points de rupture.**
  - 600 px : téléphone. Les fenêtres deviennent des feuilles, et certains libellés passent en icônes.
  - 860 px : passage à une seule colonne.
  - 1080 px : barre latérale ou barre d'onglets.
  - 1200 px : colonne latérale de l'accueil.

## 9. Tests

```bash
node --test tests/
```

Les tests n'ont aucune dépendance : ils utilisent `node:test` et `node:vm`. La plupart **découpent une fonction dans `js/app.js` par son texte**, entre `function maFonction(` et la fonction suivante. Ils l'exécutent ensuite dans un bac à sable avec de faux `document` et `appData`, ou vérifient le HTML et le CSS par expressions régulières.

Conséquence : **renommer une fonction ou changer son voisinage peut casser un test sans bug réel.** Il faut alors adapter le test, sans le vider de son sens. Tout changement de comportement s'accompagne d'un test.

## 10. Règles de travail (à respecter strictement)

1. **Aucun commit, push ou déploiement sans ma demande explicite.** Je me connecte moi-même à GitHub et à Firebase.
2. **Ne jamais toucher au dossier `GetReady-SAUVEGARDE`.** Ne pas écraser des modifications git en cours.
3. **Pas de changement des règles Firestore, des secrets ou de la configuration Firebase** sans besoin démontré et sans ma validation.
4. **Rester en HTML, CSS et JavaScript natif** : pas de framework, pas d'étape de build.
5. **Ne supprimer aucune fonctionnalité.** On peut la déplacer, la replier ou la regrouper.
6. **Tutoiement et casse de phrase** dans tous les textes visibles. Les couleurs ne servent qu'aux icônes et à l'accent.
7. **Après chaque modification :**
   - lancer les tests ;
   - vérifier sur téléphone (320 px, 375 px, 430 px), tablette et ordinateur, en clair et en sombre ;
   - incrémenter les versions de cache avant de publier.
8. **Expliquer simplement ce qui a changé, en français.** Je ne suis pas développeur expert.

## 11. Chantiers en attente

- Supprimer l'ancien CSS (`styles.css`, `getready-shell.css`) une fois tout migré.
- Stocker toutes les dates en ISO, avec une migration des séjours existants.
- Découper `js/app.js` en plusieurs modules.
- Tester sur de vrais iPhone et Android, l'appli installée comme dans le navigateur.

---

**Maintenant, voici ma demande :**
