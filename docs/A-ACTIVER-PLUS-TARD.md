# À activer plus tard

> Ce qui est prêt ou prévu mais demande **un service payant** ou **une action de Mohamed** (console GitHub, Firebase, Cloudflare, clé…).
> Règle du projet : budget 0 €, aucun service qui exige une carte bancaire. Les coûts sont des ordres de grandeur : à revérifier au moment d'activer.
> Claude prépare les commandes ; Mohamed les lance.

## Actions gratuites de Mohamed (prévues)

### 0. URGENT — Réparer la liste des séjours en ligne (audit E5)
- **Pourquoi :** sur le site publié, les séjours partagés et les séjours créés après le premier ne s'affichent pas (deux erreurs Firestore dans la console).
- **Coût :** 0 €.
- **Étapes :**
  1. Console Firebase → projet `getready-77e40` → *Firestore Database* → *Index* → *Exemptions d'index uniques* (ou le lien affiché dans la console du navigateur) : ajouter une exemption pour le groupe de collections `members`, champ `uid`, portée « groupe de collections », ordre croissant. Sans risque pour les données.
  2. *Firestore Database* → *Règles* : copier le texte publié dans la conversation pour que Claude le compare avec `firestore.rules` du dépôt.
  3. **Ne pas publier les règles du dépôt pour l'instant** : elles contiennent une faille (audit E6) et n'ont jamais été testées. Garde-fou n° 6 : elles seront corrigées et testées à l'émulateur au lot 0.5, puis publiées par toi (`firebase deploy --only firestore:rules` ou bouton *Publier*).
  4. Recharger le site connecté : l'erreur d'index doit disparaître de la console ; l'erreur de permission disparaîtra avec la publication des règles testées.

### 1. Publier le site avec GitHub Actions — fin du lot 1a
- **Pourquoi :** à partir du lot 1, le site doit être « construit » (Vite) avant d'être publié. GitHub Pages ne peut plus publier directement la branche `main`.
- **Coût :** 0 € (GitHub Actions est gratuit pour un dépôt public).
- **Quand :** au moment de fusionner le lot 1a dans `main`, pas avant.
- **Étapes :** 1) fusionner la branche du lot 1a ; 2) GitHub → dépôt `getready-app/getready` → *Settings* → *Pages* → *Build and deployment* → *Source* : **GitHub Actions** ; 3) vérifier l'onglet *Actions* (publication verte) puis le site en ligne et les deux démos.
- **Retour arrière :** remettre *Source* sur « Deploy from a branch » (`main`, `/root`) et revenir au commit précédent.

### 2. Publier les règles Firestore — lot 0.5, puis lot 2
- **Pourquoi :** les règles corrigées (invitation limitée au séjour visé au lot 0.5 ; validation des données et e-mail vérifié au lot 2) n'agissent qu'une fois publiées.
- **Coût :** 0 €.
- **Prérequis :** tests des règles verts à l'émulateur (l'émulateur Firestore demande Java, gratuit, sur la machine qui lance les tests).
- **Commande (préparée au lot 0.5) :** `firebase deploy --only firestore:rules` depuis le dossier du projet.

### 3. Vérification de l'adresse e-mail — lot 2
- **Pourquoi :** empêcher qu'un compte créé avec l'adresse d'une autre personne accepte son invitation (audit M2).
- **Coût :** 0 € (e-mails de Firebase Authentication).
- **Étapes :** console Firebase → *Authentication* → *Templates* → personnaliser l'e-mail « Vérification de l'adresse » en français.

### 4. Restreindre la clé web Firebase — lot 2 ou 6
- **Pourquoi :** la clé `apiKey` du site est publique par nature, mais on peut limiter les sites autorisés à l'utiliser.
- **Coût :** 0 €.
- **Étapes (à faire ensemble pour ne pas casser la connexion) :** Google Cloud Console du projet `getready-77e40` → *API et services* → *Identifiants* → clé du navigateur → restrictions par site web (domaine GitHub Pages, domaine `firebaseapp.com` du projet, `localhost` pour le développement).

### 5. Déployer une nouvelle version du Worker de vols — lot 3
- **Pourquoi :** limiter le débit (audit M4) et remplacer le proxy tiers `allorigins` pour les liens Google Maps courts (audit M5).
- **Coût :** 0 € avec l'offre gratuite Cloudflare Workers (solution de limite de débit gratuite à confirmer au lot 3).
- **Commande (préparée) :** `cd flight-api && npx wrangler deploy`.

### 6. Rappels et notifications push — lot 5
- **Pourquoi :** envoyer un rappel à l'heure prévue demande un petit serveur.
- **Coût :** 0 € prévu avec un Worker Cloudflare déclenché à heure fixe (Cron Triggers) ; les Cloud Functions de Firebase sont écartées car elles exigent l'offre payante Blaze.
- **Étapes :** créer les clés VAPID (générées localement, stockées en secret du Worker), déployer le Worker.

## Services payants (désactivés)

### 7. Pièces jointes en ligne (billets PDF, photos de passeport) — lot 5
- **Situation :** Cloud Storage for Firebase exige désormais l'offre Blaze (paiement à l'usage, carte bancaire), même si un usage gratuit reste inclus.
- **En attendant (gratuit) :** les pièces jointes sont stockées **dans l'appareil** (IndexedDB), disponibles hors ligne, sans partage entre appareils.
- **Coût si activé :** probablement 0 € par mois pour un petit nombre d'utilisateurs grâce à l'usage gratuit inclus, mais carte bancaire obligatoire.
- **Étapes :** passer le projet Firebase en Blaze, définir une alerte de budget, écrire et tester les règles Storage (membres du séjour seulement), activer l'interrupteur.

### 8. Recherche de vols au-delà du quota gratuit
- **Situation :** en place (Worker + clé RapidAPI AeroDataBox en secret). L'offre gratuite du fournisseur a un quota limité.
- **Coût si dépassement :** offres payantes du fournisseur (voir sa page de tarifs).
- **À faire avant le lancement :** limite de débit sur le Worker (point 5) pour éviter qu'un inconnu consomme le quota.

### 9. Assistance par IA — lot 7
- **Situation :** désactivée. Les 5 € de crédit OpenAI suffisent pour tester, pas pour de vrais utilisateurs.
- **Coût :** dépend du modèle et du nombre de demandes ; quelques centimes pour des dizaines de suggestions avec un petit modèle (à recalculer avec la grille tarifaire en vigueur au moment d'activer).
- **Étapes :** 1) dans le tableau de bord OpenAI, fixer une limite de dépense mensuelle ; 2) `cd flight-api && npx wrangler secret put OPENAI_API_KEY` (tu colles la clé toi-même dans le terminal, jamais dans la conversation ni dans le code) ; 3) activer l'interrupteur IA ; 4) vérifier les quotas par utilisateur.

### 10. Nom de domaine personnalisé — lot 6 (optionnel)
- **Coût :** environ 10 à 20 € par an selon l'extension.
- **Étapes :** acheter le domaine, le relier à GitHub Pages (*Settings* → *Pages* → *Custom domain*), mettre à jour les origines autorisées du Worker et de Firebase.

## Sources

- [FAQ Firebase sur Cloud Storage et l'offre Blaze](https://firebase.google.com/docs/storage/faqs-storage-changes-announced-sept-2024)
