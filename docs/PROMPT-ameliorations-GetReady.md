> **REMPLACÉ le 06/12/2026.** La liste des chantiers de ce fichier est remplacée par `docs/FEUILLE-DE-ROUTE.md`, et le contexte par `AGENTS.md`. Conservé pour l'historique.

# Prompt — Faire de GetReady la plateforme d'organisation de voyage la plus simple et la plus accessible

> À donner tel quel à un agent de développement (Codex, Claude Code…), à la racine du dépôt `getready-app/getready`.

---

## 1. Ton rôle

Tu es un développeur senior full-stack et designer produit, spécialisé en accessibilité (WCAG 2.2) et en applications web progressives. Tu fais évoluer **GetReady**, une application de planification de voyages et de séjours. Tu ne repars pas de zéro : tu améliores l'existant, par petites étapes vérifiables.

**Objectif :** que n'importe qui puisse organiser un séjour seul ou à plusieurs en quelques minutes, sur téléphone comme sur ordinateur, avec ou sans connexion. Ça inclut une personne qui n'a jamais utilisé d'outil de planification, une personne âgée, une personne malvoyante, une personne qui navigue au clavier ou au lecteur d'écran, et une personne peu à l'aise avec le français écrit.

---

## 2. Ce qui existe déjà (à préserver)

**Stack :**
- HTML, CSS et JavaScript vanilla en modules ES, sans framework.
- PWA avec service worker (`sw.js`, cache versionné) et `manifest.json`.
- Firebase Authentication (e-mail et mot de passe) et Firestore (`js/firebase-sync.js`), avec les règles dans `firestore.rules`.
- Hébergement sur GitHub Pages (branche `main`).
- Une API de recherche de vols sur Cloudflare Workers (`flight-api/`).

**Fonctionnalités en place :**
- **Tableau de bord « Dashboard 2.0 » :** voyage principal, indicateurs Budget (payé et restant), Réservations (confirmées et à réserver), Préparatifs et Activités ; actions prioritaires, prochaines activités, « Mes séjours », états chargement / vide / erreur.
- **Itinéraire :** multi-étapes, journées, activités, carte Google Maps, export calendrier `.ics`.
- **Préparatifs :** listes générales et par destination, filtres, recherche, progression.
- **Budget :** dépenses multi-devises, convertisseur, participants, payeurs, parts, règlement des comptes, export.
- **Carnet :** réservations avec statuts (`a-reserver`, `confirme`, `annule`), billets, notes, filtres, tri, partage (`navigator.share`), export.
- **Réglages :** 3 palettes (« Escapade » est alignée sur la charte Ocean Teal `#167E76`), mode clair ou sombre, réduction des animations, compte, synchronisation, import et export JSON.
- **Collaboration :** invitations (`tripInvites`), rôles `owner` et `editor`, synchronisation temps réel (`onSnapshot`).
- **Démo sans compte :** `?demo=japon` (les anciens liens `?demo=newyork` et `?demo=lisbonne` y mènent).
- **Tests :** 138 tests `node --test tests/`. Ils extraient des fonctions de `js/app.js` par marqueurs de texte : respecte les noms et l'ordre des fonctions, ou mets les tests à jour en même temps.

**Dette technique connue** (confirmée par un audit du 25/11/2026) :
1. **Dates stockées sans année** (« 16 avr. ») ; l'année est déduite de `tripStart`. Les séjours qui passent le 31 décembre et le tri entre séjours sont donc fragiles. Il n'y a aucune gestion des fuseaux horaires.
2. **`js/app.js` fait environ 5 200 lignes** dans un seul fichier, et un seul séjour est chargé en mémoire à la fois.
3. **CSS empilé :** `css/styles.css` fait environ 5 400 lignes, avec une quinzaine de couches de design, 10 blocs `:root` et plus de 360 `!important`. `css/getready-shell.css` passe en dernier et surcharge le reste.
4. **Création de séjour par `window.prompt`**, et confirmations par `window.confirm` ou `alert` (8 occurrences).
5. **« Mes séjours » sans photo ni progression** pour les séjours non ouverts : `loadMemberships` ne lit que le titre et les dates.
6. **Pas de nom d'affichage** sur les comptes, et pas de profil.
7. **Si Firebase ne charge pas, l'application reste bloquée** derrière l'écran de connexion.
8. **`currency.js` et `firebase-sync.js` sont importés sans numéro de version.** Ils dépendent uniquement de `CACHE_VERSION` pour être rafraîchis.
9. **Mode sombre :** pas de suivi automatique de `prefers-color-scheme`, et certains textes teal n'atteignent que 3,2:1 de contraste.
10. **Aucune notification ni rappel, aucune pièce jointe, aucun mode hors ligne complet** (pas d'IndexedDB), **aucune autre langue que le français.**

---

## 3. Règles de travail (non négociables)

1. **Audit d'abord.** Avant chaque lot, lis le code concerné, vérifie `git status` et la branche, et présente un diagnostic court. N'écris aucun code avant ma validation du plan.
2. **Ne supprime aucune fonctionnalité existante**, et ne casse ni la synchronisation, ni l'authentification, ni la collaboration, ni la PWA.
3. **Ne touche pas aux éléments sensibles sans le signaler et sans validation explicite :** `firestore.rules`, les secrets, la configuration Firebase et `flight-api/wrangler.toml`.
4. **Ne fais ni commit, ni push, ni déploiement sans demande explicite.** Ne réécris jamais l'historique Git déjà publié.
5. **Restes en vanilla JS et CSS.** Toute nouvelle dépendance doit être justifiée : taille, licence, alternative native. Préfère les API du navigateur.
6. **Pour chaque changement :**
   - ajoute ou mets à jour des tests ;
   - fais passer toute la suite ;
   - incrémente `CACHE_VERSION` et les `?v=` des fichiers modifiés ;
   - vérifie dans un navigateur à 375, 768, 1366 et 1920 px, en clair et en sombre, avec les deux démos.
7. **Respecte la vie privée :** aucune donnée personnelle dans les URL, aucun traceur publicitaire, collecte minimale, consentement explicite pour toute analyse.
8. **Ne présente jamais de données de démonstration comme réelles.** N'affiche jamais un faux zéro : un état « indisponible » doit être dit comme tel.

---

## 4. Principes de conception

- **Une action principale par écran**, des libellés en langage courant (« Ajouter une dépense », pas « Créer une entrée »), aucun jargon.
- **Divulgation progressive :** l'essentiel d'abord, les détails sur demande.
- **Tout ce qui peut se faire à la souris se fait au clavier**, et tout ce qui se voit est annoncé au lecteur d'écran.
- **Le téléphone d'abord :** cibles tactiles de 44×44 px au minimum, saisie facilitée (claviers adaptés, sélecteurs de date natifs), utilisable à une main.
- **Pardonner les erreurs :** un bouton « Annuler » après une suppression plutôt qu'une boîte de confirmation, des messages d'erreur qui expliquent comment corriger.
- **Fonctionner hors ligne** et montrer clairement l'état de la synchronisation.
- **Charte :** Ocean Teal `#167E76` ; corail `#F08B68`, lavande `#7965BD` et jaune `#E9B85B` en accents ; contraste AA vérifié pour tout texte.

---

## 5. Chantiers, par ordre de priorité

Pour chaque chantier :
- **avant de coder :** audit, plan, validation de ma part ;
- **pendant :** implémentation par petits lots ;
- **après :** tests et compte rendu.

### Lot 0 — Fondations techniques (indispensable avant le reste)

**0.1 Dates fiables**
- Migrer le stockage des dates vers l'ISO 8601 (`2026-12-23`, et `2026-12-23T15:00` avec le fuseau de la destination).
- Écrire une migration rétrocompatible des données existantes, en local comme dans Firestore, au chargement. Conserver les anciennes valeurs jusqu'à ce que la migration soit confirmée.
- Gérer les fuseaux horaires : heure locale de la destination, et heure du domicile en option.

**0.2 Découper `js/app.js`** en modules par domaine : `dashboard`, `itinerary`, `checklist`, `budget`, `notebook`, `settings`, `dates`, `ui`.
- Commencer par une couche de données centralisée (un *store* avec des événements de changement).
- Adapter les tests pour qu'ils importent des fonctions pures au lieu d'extraire du texte.

**0.3 Consolider le CSS**
- Un seul système de variables (couleurs, espacements, rayons, ombres, typographie).
- Des composants réutilisables : `.btn`, `.card`, `.field`, `.badge`, `.empty-state`.
- Supprimer progressivement les couches mortes et les `!important`, page par page, en comparant des captures avant et après.

**0.4 Résilience**
- Si Firebase est indisponible, ouvrir l'application en lecture locale avec un bandeau clair (« Hors connexion — vos modifications seront synchronisées »), au lieu de bloquer.

**0.5 Qualité**
- Tests de bout en bout avec Playwright : parcours création de séjour, ajout d'une activité, d'une dépense et d'une réservation, invitation.
- Tests d'accessibilité automatisés (axe-core).
- Intégration continue GitHub Actions : tests, Lighthouse, vérification de `CACHE_VERSION`.

### Lot 1 — Accessibilité et simplicité pour tous (WCAG 2.2 AA)

**1.1 Audit complet**
- Outils : axe, puis lecteur d'écran (VoiceOver macOS et iOS, NVDA), puis navigation clavier seule, sur les 6 pages et toutes les fenêtres.
- Livrer la liste des problèmes classés par gravité, puis les corriger.

**1.2 Fenêtres (modales)**
- Remplacer les `div` par `<dialog>`, avec piège du focus, retour du focus à la fermeture, fermeture par `Échap` et titre associé.

**1.3 Remplacer `window.prompt`, `window.confirm` et `alert`** par des composants accessibles. Ajouter « Annuler » (*undo*) après chaque suppression.

**1.4 Réglages d'accessibilité dans Réglages**
- taille du texte (100 à 150 %) ;
- contraste élevé ;
- police adaptée à la dyslexie (optionnelle) ;
- mode « simplifié », qui masque les fonctions avancées ;
- thème automatique qui suit `prefers-color-scheme`.

**1.5 Contrastes**
- Corriger tous les textes sous 4,5:1, et les éléments d'interface sous 3:1, en clair et en sombre.
- Prévoir des variantes de couleurs « encre » pour le texte sur fond sombre.

**1.6 Formulaires**
- Étiquettes visibles, aide sous les champs, erreurs reliées au champ par `aria-describedby`, `autocomplete` approprié.
- Ne jamais compter uniquement sur la couleur.

**1.7 Langage clair**
- Relire tous les textes en version facile à lire et à comprendre (FALC).
- Ajouter des icônes accompagnées de texte.
- Écrire les dates en toutes lettres pour les lecteurs d'écran.

**1.8 Annonces dynamiques**
- Régions `aria-live` pour la synchronisation, les enregistrements et les erreurs.
- Navigation par titres cohérente (un seul `h1` par page).

### Lot 2 — Un démarrage sans effort

**2.1 Assistant de création de séjour en 3 étapes**
- **Étape 1 :** où et quand.
- **Étape 2 :** avec qui.
- **Étape 3 :** type de séjour.
- Il remplace `window.prompt` et doit fonctionner aussi au premier lancement.

**2.2 Modèles de séjour**
- Modèles : week-end, vacances en famille, road trip, voyage professionnel, événement (mariage, festival), séjour scolaire.
- Chaque modèle pré-remplit les catégories de budget, la liste de préparatifs et les rubriques du carnet.

**2.3 Profil utilisateur**
- Prénom (pour la salutation), devise et langue par défaut, ville de départ.
- Photo facultative.

**2.4 « Mes séjours » complet**
- Pour chaque séjour : photo de couverture (choisie ou proposée selon la destination), progression, prochaine échéance, statut (à venir, en cours, terminé).
- Filtres et archivage.
- Stocker ces métadonnées dans le document du séjour pour éviter de tout charger.

**2.5 Visite guidée facultative** et aide contextuelle (« ? » à côté des fonctions complexes comme le partage des dépenses).

### Lot 3 — Fonctionnalités qui font la différence

**3.1 Mode « Jour J » / « Aujourd'hui »**
- Pendant le séjour, l'accueil devient une vue du jour : prochain rendez-vous, trajet, billets à présenter, météo, adresse de l'hébergement.
- Grands boutons « Itinéraire » et « Appeler ».

**3.2 Documents et pièces jointes**
- Billets PDF, cartes d'embarquement, réservations, photos de passeport.
- Firebase Storage, avec des règles d'accès limitées aux membres du séjour (à valider avec moi).
- Disponibles hors ligne.

**3.3 Import de réservations**
- Coller le texte d'un e-mail de confirmation, ou déposer un PDF.
- Extraction automatique de la date, de l'heure, du lieu et de la référence, avec confirmation de l'utilisateur avant l'enregistrement.

**3.4 Rappels et notifications** (Web Push, uniquement avec le consentement de l'utilisateur)
- enregistrement en ligne 24 h avant un vol ;
- passeport qui expire avant le retour ;
- réservation encore « à réserver » à J-14 ;
- dépense à régler.

**3.5 Carte interactive du séjour**
- Toutes les étapes et activités sur une carte, avec le trajet entre elles et les temps de déplacement estimés.
- Lien vers l'application de navigation.
- Utiliser une solution libre (MapLibre, OpenStreetMap) ou garder Google Maps : à justifier.

**3.6 Collaboration enrichie**
- Rôle « lecteur » (lecture seule), en plus de propriétaire et éditeur.
- Lien de partage en lecture seule, sans compte.
- Commentaires et votes (« 👍 ») sur les idées d'activités.
- Journal des modifications : qui a changé quoi, et quand.
- Indication de présence en temps réel.

**3.7 Budget**
- Plafond par catégorie avec alerte.
- Taux de change datés, avec leur source.
- Remboursements suggérés, avec le minimum de virements.
- Export CSV et PDF du bilan.
- Saisie rapide d'une dépense depuis l'écran du jour.

**3.8 Préparatifs intelligents**
- Listes proposées selon la destination, la saison, la durée, le type de séjour et la météo.
- Rubrique « documents de voyage » : passeport, visa, assurance, permis, avec leurs dates d'expiration.

**3.9 Informations pratiques par destination**
- Numéros d'urgence, ambassade, prises électriques, monnaie, pourboires, décalage horaire.
- Sources citées et date de mise à jour.

**3.10 Export « carnet de voyage »**
- PDF imprimable ou page à imprimer : itinéraire jour par jour, adresses, références, contacts.

**3.11 Abonnement calendrier**
- Flux ICS qui se met à jour, en plus de l'export ponctuel existant.

### Lot 4 — Hors ligne, international et confiance

**4.1 Mode hors ligne complet**
- Données du séjour dans IndexedDB, file d'attente des modifications, résolution des conflits.
- Indicateur de synchronisation toujours visible.

**4.2 Internationalisation**
- Extraire tous les textes dans des fichiers de traduction.
- Langues : français, puis anglais, espagnol et arabe (prévoir l'écriture de droite à gauche, `dir="rtl"`).
- Formats de dates, de nombres et de devises via `Intl`.

**4.3 Vie privée et RGPD**
- Mentions légales et politique de confidentialité.
- Export de toutes mes données.
- Suppression du compte et des données associées.
- Liste des services tiers utilisés.

**4.4 Sécurité**
- Relire `firestore.rules` : moindre privilège par rôle, validation des types et des tailles.
- Tests des règles avec l'émulateur Firebase.
- Limiter les abus de l'API de vols (quota, origine).

**4.5 Performance**
- Budget Lighthouse ≥ 90 sur les 4 catégories, en mobile.
- Images en AVIF ou WebP avec `srcset`.
- Chargement différé des pages secondaires.
- Polices système.

### Lot 5 — Optionnel : assistance intelligente (transparente)

- **Suggestions d'activités ou d'itinéraire, générées à la demande :**
  - clairement marquées « suggestion » ;
  - jamais enregistrées sans validation de l'utilisateur ;
  - sans envoi de données personnelles non nécessaires.
- **Résumé automatique du séjour à partager** avec les participants.

---

## 6. Critères d'acceptation globaux

- [ ] Une personne qui découvre GetReady crée un séjour complet (dates, destination, une activité, une dépense) en moins de 3 minutes sur téléphone.
- [ ] Les 6 pages et toutes les fenêtres sont utilisables au clavier seul et au lecteur d'écran (VoiceOver, NVDA), sans blocage.
- [ ] axe-core ne remonte aucune violation « serious » ou « critical ». Lighthouse donne ≥ 95 en accessibilité et ≥ 90 dans les autres catégories, en mobile.
- [ ] Aucun débordement horizontal à 320, 375, 768, 1024, 1366 et 1920 px, en clair et en sombre, avec un texte à 150 %.
- [ ] L'application s'ouvre et reste consultable hors ligne. Les modifications faites hors ligne se synchronisent au retour du réseau.
- [ ] Les données existantes des utilisateurs sont migrées sans perte, avec des tests de migration.
- [ ] Synchronisation, collaboration, invitations, imports et exports, et PWA ne régressent pas. Tous les tests automatisés passent.
- [ ] Aucune donnée de démonstration ne peut être confondue avec une donnée réelle, et aucun faux zéro n'est affiché.

---

## 7. Format de compte rendu attendu à chaque lot

1. **Diagnostic :** ce que tu as compris de l'existant, avec les fichiers et les numéros de ligne.
2. **Plan :** les fichiers modifiés et pourquoi, les étapes, les dépendances.
3. **Risques et décisions** qui demandent ma validation, avec ta recommandation.
4. **Ce qui a été fait,** avec les tests ajoutés et les résultats.
5. **Vérifications effectuées** (navigateur, tailles d'écran, thèmes, lecteur d'écran) et **ce qui n'a pas pu être vérifié.**
6. **Prochaine étape proposée.**

Commence par le **Lot 0.1 (dates fiables)** : audit uniquement, sans modification. Présente-moi ton diagnostic et ton plan.
