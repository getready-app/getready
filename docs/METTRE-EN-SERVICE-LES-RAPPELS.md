# Mettre en service les rappels sur le téléphone

> Préparé le 21/12/2026. Chaque étape qui publie demande l'accord de Mohamed. Coût : 0 € (offre gratuite Cloudflare Workers).

## 1. Créer les clés et mettre à jour le relais (avec l'accord de Mohamed) — fait le 21/12/2026

Fait avec l'outil Cloudflare déjà sur le Mac (`wrangler` 4.157.0) : clé privée envoyée par l'entrée standard (« Success! Uploaded secret VAPID_PRIVATE_KEY »), jamais affichée ni écrite ; relais publié avec `schedule: */15 * * * *` ; vérifié : vols et liens courts comme avant, autre site refusé, rappels mal formés refusés, appareil d'essai enregistré puis oublié ; tâche programmée vue dans le journal du relais à 11 h 30 : « Ok », rien à envoyer.


1. Créer une paire de clés de notification (P-256) sur le Mac.
2. Envoyer **la clé privée** directement au relais, sans l'afficher ni l'écrire dans un fichier :
   `wrangler secret put VAPID_PRIVATE_KEY` (la valeur arrive par l'entrée standard).
3. Écrire **la clé publique** dans `flight-api/wrangler.toml` (`VAPID_PUBLIC_KEY`) et dans `js/flight-api-config.js` (`GETREADY_PUSH_PUBLIC_KEY`).
4. Publier le relais : `wrangler deploy` depuis `flight-api/`. Il ajoute l'objet des rappels (migration `v2`) et la tâche toutes les 15 minutes.
5. Vérifier : la recherche de vol et les liens courts marchent comme avant ; `/api/reminders` répond (une demande mal formée est refusée avec 400).

## 1 bis. Activité du groupe : relais mis à jour le 21/12/2026 (avec l'accord de Mohamed)

Mêmes clés. Vérifié : vols et liens comme avant ; appareil d'essai inscrit dans un canal d'essai, message de groupe (envoyé à 0 appareil, celui qui prévient est exclu), message mal formé refusé, appareil oublié. Juste après la publication, l'objet des rappels a gardé l'ancien code environ une minute (première vérification : 502 sur « prévenir le groupe »), puis tout a répondu.

## 2. Mettre le site en ligne (avec l'accord de Mohamed)

Comme d'habitude (demande de fusion vers `main`). Le bloc « Rappels sur cet appareil » apparaît dans Réglages.

## 3. Essai sur un vrai téléphone

- Android ou ordinateur : Réglages, « Recevoir les rappels sur cet appareil », accepter.
- iPhone : d'abord Partager, « Sur l'écran d'accueil », puis ouvrir GetReady depuis son icône.

## Revenir en arrière

- Relais : `wrangler rollback` revient à la version précédente. Les rappels gardés ne partent alors plus, rien d'autre ne change.
- Site : remettre la version précédente de `main`.
- Clé privée perdue ou exposée : en créer une nouvelle paire ; chaque appareil devra réactiver les rappels.
