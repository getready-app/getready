# À activer plus tard

> Ce qui est prêt ou prévu mais demande **un service payant** ou **une action de Mohamed** (console GitHub, Firebase, Cloudflare, clé…).
> Règle du projet : budget 0 €, aucun service qui exige une carte bancaire. Les coûts sont des ordres de grandeur : à revérifier au moment d'activer.
> L'agent de code (Codex) prépare les commandes et les étapes ; Mohamed les lance, ou autorise l'agent à faire une action précise dans la console Firebase en répondant « oui » (règle n° 2 de `AGENTS.md`).

## Actions gratuites de Mohamed (prévues)

### Transférer le travail sur GitHub — à la fin de chaque lot validé
- **Fait le 20/12/2026 :** nouveau site en ligne (Pull Request n° 25). L'agent envoie les branches ; la fusion attend ton « oui ».
- **Pourquoi :** le site en ligne ne change que quand `main` change sur GitHub. Les correctifs du lot 0.5 ne protégeront les vrais utilisateurs qu'une fois transférés : n'attends pas la fin de tous les lots.
- **Coût :** 0 €.
- **Méthode conseillée (garde l'historique et les branches) :** dans le Terminal, dans le dossier GetReady :
  1. `git status` doit dire « nothing to commit » (sinon, demande à Codex de faire le commit) ;
  2. `git push -u origin <nom-de-la-branche>` (ex. `lot-0-memoire-audit`) ;
  3. sur GitHub, ouvre une *Pull Request* de la branche vers `main`, relis, puis *Merge*. Ou, en local : `git checkout main`, `git merge <nom-de-la-branche>`, `git push`.
  L'appli gratuite GitHub Desktop fait la même chose avec des boutons.
- **Déconseillé : l'envoi manuel de fichiers par le site GitHub** (*Add file → Upload files*). L'historique est perdu, les fichiers cachés sont facilement oubliés (`.gitignore`, puis `.github/workflows/` à partir du lot 1a) et les fichiers supprimés en local restent en ligne.
- **Ne jamais envoyer :** `node_modules/`, `.env`, `dist/` (à partir du lot 1a), le dossier `.claude/`.
- **Avant toute mise en ligne :** `npm run avant-publication` doit répondre « Page de confidentialité complète. »
- **Ordre complet de la mise en ligne :** `docs/AVANT-LA-MISE-EN-LIGNE.md`.
- **Avant le transfert d'un lot qui change le site :** l'agent lance `npm run versions` ; à partir du lot 1a, suivre aussi le point 1 ci-dessous.

### 0. URGENT — Réparer la liste des séjours en ligne (audit E5) — étapes 1, 2 et 4 faites le 06/12/2026
- **Pourquoi :** sur le site publié, les séjours partagés et les séjours créés après le premier ne s'affichent pas (deux erreurs Firestore dans la console).
- **Coût :** 0 €.
- **Étapes :**
  1. ✅ **Fait le 06/12/2026** (par l'agent, après le « oui » de Mohamed) : console Firebase → *Firestore* → *Index* → *Automatiques* → *Exceptions* : `members` / `uid`, portée « collection » inchangée, portée « groupe de collections » : Croissant activé. Index construit en moins de 10 minutes. Pour l'annuler : menu ⋮ de la ligne → supprimer l'exception.
  2. ✅ **Fait le 06/12/2026** : les règles publiées (version du 14/11/2026) sont celles du commit `2ad28e8` ; il leur manque le bloc des séjours multiples (`trips/{tripId}`, `hasValidTripInvite`, contrôle du `tripId` des invitations) ajouté le 17/11 (`db7765b`). Détail dans le journal du 06/12/2026 (3e session).
  3. ⏳ **Prêt depuis le 19/12/2026** : la faille E6 est corrigée et testée. À publier par toi, en suivant `docs/PUBLIER-LES-REGLES.md`.
  4. ✅ **Vérifié le 06/12/2026** sur le site publié : l'erreur d'index (« séjours associés ») a disparu ; l'erreur de permission (« séjours personnels ») disparaîtra avec la publication des règles testées.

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
- **Marche à suivre :** `docs/PUBLIER-LES-REGLES.md` (par la console, sans rien installer).

### 3. Vérification de l'adresse e-mail — lot 2
- **Pourquoi :** empêcher qu'un compte créé avec l'adresse d'une autre personne accepte son invitation (audit M2).
- **Coût :** 0 € (e-mails de Firebase Authentication).
- **Prêt depuis le 20/12/2026** dans l'appli, qui demande déjà l'e-mail en français. Règles : 2e publication, à la fin de `docs/PUBLIER-LES-REGLES.md`.
- **Facultatif :** console Firebase → *Authentication* → *Templates* → changer le nom de l'expéditeur ou le texte de l'e-mail.

### 4. Restreindre la clé web Firebase — lot 2 ou 6
- **Fait le 21/12/2026** avec l'accord de Mohamed : sites autorisés de la clé « Browser key (auto created by Firebase) » : `https://getready-app.github.io/*`, `https://getready-77e40.firebaseapp.com/*`, `http://localhost:8000/*`, `http://127.0.0.1:8000/*`, `http://localhost:5500/*`, `http://127.0.0.1:5500/*` ; les 27 services gardés. Google refuse l'étoile à la place du port (`localhost:*`). Réglage d'avant gardé hors du dépôt : `~/Documents/Moi/ProjetBTS/cle-firebase-reglage-avant.json`.
- **Pourquoi :** la clé `apiKey` du site est publique par nature, mais on peut limiter les sites autorisés à l'utiliser.
- **Coût :** 0 €.
- **Étapes (à faire ensemble pour ne pas casser la connexion) :** Google Cloud Console du projet `getready-77e40` → *API et services* → *Identifiants* → clé du navigateur → restrictions par site web (domaine GitHub Pages, domaine `firebaseapp.com` du projet, `localhost` pour le développement).

### 5. Déployer une nouvelle version du Worker de vols — lot 3
- **Pourquoi :** limiter le débit (audit M4) et remplacer le proxy tiers `allorigins` pour les liens Google Maps courts (audit M5).
- **Coût :** 0 € avec l'offre gratuite Cloudflare Workers (compteur inclus, vérifié le 20/12/2026 dans la documentation).
- **En service depuis le 20/12/2026** : limite de recherches (M4) et liens Google Maps courts (M5). Changer les plafonds : `docs/METTRE-EN-SERVICE-LE-RELAIS-DE-VOLS.md`.

### 6. Rappels et notifications push — lot 5
- **En service depuis le 21/12/2026** (relais) : clés créées, envoi toutes les 15 minutes. Guide : `docs/METTRE-EN-SERVICE-LES-RAPPELS.md`.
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
