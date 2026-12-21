# 0006 — Rappels sur le téléphone : un relais Cloudflare, sans bibliothèque, sans Firebase payant

- **Statut :** préparée le 21/12/2026, à la demande de Mohamed (« Notifications », puis « Rappels du séjour » et « Activité du groupe », rappels d'abord). Relais mis à jour le 21/12/2026 (clés créées, envoi toutes les 15 minutes), puis site en ligne le même jour (Pull Request n° 58, version 280), avec son accord.
- **Contexte :** une notification qui arrive appli fermée demande un serveur qui l'envoie. Les Cloud Functions de Firebase exigent l'offre payante Blaze : écartées (budget 0 €). Le relais Cloudflare des vols existe déjà, gratuit, avec des tâches programmées (Cron Triggers) et des objets durables.

## Choix

- **L'appareil calcule ses rappels** (`js/notifications.js`) : 3 jours avant et la veille du départ (avec les préparatifs à cocher), la veille d'un vol (avec l'heure), une semaine avant une réservation encore « à réserver » (deux semaines avant le départ pour celles sans date). À 9 h, heure de l'appareil. Mêmes données que « À ne pas oublier ».
- **Le relais les garde, puis les envoie** (`flight-api/src/rappels.js`) : toutes les 15 minutes, ceux arrivés à leur heure partent et sont effacés. Il ne garde que l'adresse d'envoi du navigateur, une empreinte du séjour (SHA-256 du compte et du séjour, illisible), et l'heure, le titre et la phrase. Ni compte, ni e-mail, ni séjour.
- **Chiffrement et signature sans bibliothèque** (`flight-api/src/webpush.js`, WebCrypto) : RFC 8291 et RFC 8292. Vérifié avec l'exemple officiel de la RFC 8291 (même message au caractère près) et par un déchiffrement écrit à part.
- **Garde-fous du relais** : seulement les services d'envoi des navigateurs (Google, Apple, Mozilla, Microsoft) ; 20 rappels par séjour, 30 séjours par appareil, 5 000 appareils ; 120 enregistrements par personne et par jour ; un rappel en retard de plus de 12 heures n'est plus envoyé ; appareil désabonné (404, 410) oublié ; appareil sans rappel depuis 120 jours oublié.
- **Accord** : appareil par appareil (bouton dans Réglages, puis autorisation du navigateur). Arrêter, se déconnecter ou changer de compte : le relais oublie l'appareil. Jamais en démo, ni sur la page d'un lien de lecture.
- **iPhone** : seulement si GetReady est ajouté à l'écran d'accueil (exigence d'Apple) ; le bloc l'explique.
- **Clés** : la clé publique est dans `flight-api/wrangler.toml` et `js/flight-api-config.js` ; la clé privée est un secret du Worker, envoyée directement à Cloudflare, jamais écrite ni affichée.

## Limites connues

- Les rappels d'un séjour se mettent à jour quand on l'ouvre sur l'appareil (pas pour un séjour jamais rouvert).
- Activité du groupe : voir ci-dessous.

## Essais

- `tests/relais-push.test.mjs` (chiffrement, signature, adresses), `tests/relais-rappels.test.mjs` (relais, tâche programmée, refus, limites), `tests/notifications.test.mjs` (calcul, service worker, branchement).
- Parcours `push` sur le serveur de test (abonnement du navigateur et relais simulés) : activer, contenu envoyé, mise à jour, rien de renvoyé sans changement, autre séjour, arrêter, déconnexion, démo.
- Répétition à blanc de la mise à jour du relais (`wrangler deploy --dry-run`).

## Activité du groupe (2e partie, préparée le 21/12/2026)

- **Choix de Mohamed** : prévenir d'un nouveau vote, d'un nouveau commentaire (sans son texte, « a commenté »), d'une nouvelle envie et d'une activité ajoutée au planning.
- **Repérage** (`groupEvents`, `js/notifications.js`) : ce qui n'existait pas avant une modification faite sur l'appareil. Une version reçue d'ailleurs ne prévient jamais ; une modification ou un déplacement non plus ; plus de 3 ajouts d'un coup (importation) : personne n'est prévenu.
- **Canal du groupe** : un code (`canalNotif`, 128 bits) rangé dans le séjour, connu de ses seuls membres, jamais dans la copie d'un lien. Le relais n'en garde qu'une empreinte ; pour prévenir le groupe, on envoie le code. Créé par la première personne inscrite qui peut modifier le séjour ; changé quand l'organisateur retire quelqu'un ; deux créations simultanées donnent le même code partout (le plus petit). 60 messages par jour et par groupe au plus.
- **Message** : envoyé tout de suite aux autres appareils inscrits du canal (jamais celui qui prévient), jamais gardé. Chaque personne peut décocher « Aussi l'activité du groupe ».
- **Pourquoi un code plutôt qu'une vérification du compte** : vérifier le jeton Firebase dans le relais demanderait de lire Firestore depuis Cloudflare ; le code suffit pour un groupe d'amis, avec la limite par jour et le changement de code au retrait d'un membre.
- **Essais** : `tests/relais-rappels.test.mjs` (canal, exclusion, mauvais code, limite, désabonné), `tests/notifications.test.mjs` (repérage, fusion du code, branchement), parcours `push-groupe`.
