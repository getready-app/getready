# Carnet de bord — GetReady

> Entrée la plus récente en haut. Une entrée par session.
> Chaque entrée finit par la **PROCHAINE ÉTAPE** exacte : c'est là que reprend la session suivante.

---

## 29/12/2026 (Ranger le code, lot 1b, fin du Carnet) — Infos, envies, votes et commentaires dans leurs fichiers

**Branche :** `phase-2-securite`. **Outil :** Claude Code (appli de bureau Claude). Commit envoyé sur la branche.

### Ce qui a été fait

- **Quatre fichiers dans `js/pages/`** : `infos.js` (125 lignes, 3 boutons), `fil-commentaires.js` (117 lignes, 5 boutons), `votes-groupe.js` (166 lignes, 7 boutons), `liste-envies.js` (151 lignes, 6 boutons). `js/app.js` passe de 4 594 à 4 091 lignes. Tout le Carnet est sorti d'`app.js`.
- **Rien ne change à l'écran, ni dans les données.** Code déplacé à l'identique, puis comparé ; mêmes 207 boutons. Deux retouches : `shortText` (début d'un texte) va dans `js/appli/textes.js`, car deux pages s'en servent ; la fenêtre des messages demande « lecture seule ? » par une fonction.
- **Rappels et activité du groupe** : laissés dans `app.js`, ils partiront avec les Réglages, où ils s'affichent.
- **Nouveau parcours `infos`** (32 contrôles) : joué aussi sur la version d'avant, même résultat. Il couvre les infos, l'ajout de choix à un vote et « Retirer mon vote ».
- **Tests** : `npm test` 1047 sur 1047 ; 36 parcours sans écart sur les deux versions. Au premier passage, 19 essais sur 72 ont dépassé leur délai : l'ordinateur était surchargé (redémarrage, autre application). Les 12 parcours concernés, rejoués un par un sur les deux versions, passent tous (24 sur 24). **Versions** : `app.js?v=317`, `app.css?v=317`, service worker `v377`.

### PROCHAINE ÉTAPE

Mise en ligne (accord de Mohamed), puis l'Accueil et « Mes séjours ».

---

## 26/12/2026 (Ranger le code, lot 1b, vols et trajets) — Une partie du Carnet dans ses fichiers

**Branche :** `phase-2-securite`. **Outil :** Claude Code (appli de bureau Claude). Commit envoyé sur la branche, puis en ligne.

### Ce qui a été fait

- **`js/pages/vols-trajets.js`** (737 lignes, 11 boutons) : cartes et détail des vols et trajets, formulaires, recherche d'un vol par son numéro. **`js/pages/import-email.js`** (122 lignes, 3 boutons) : fenêtre « Importer une réservation ». `js/app.js` passe de 5 421 à 4 594 lignes.
- **Rien ne change à l'écran, ni dans les données.** Code déplacé à l'identique, puis comparé ; mêmes 207 boutons. Seule réécriture : `usualDeparture` devient une vraie fonction, pour pouvoir être branchée au démarrage.
- **Nouveau parcours `vols-trajets`** (50 contrôles) : joué aussi sur la version d'avant, même résultat. Chercher, coller, enregistrer et déplier un vol n'avaient pas encore de parcours.
- **Tests** : `npm test` 1047 sur 1047 ; 35 parcours sans écart sur les deux versions (70 sur 70). **Versions** : `app.js?v=316`, `app.css?v=316`, service worker `v376`.

### PROCHAINE ÉTAPE

En ligne le 26/12/2026 à 23 h 22 (demande de fusion 86, accord de Mohamed ; 56 fichiers identiques, 14 contrôles du vrai site sans écart). Ensuite : la fin du Carnet (infos, envies, votes, commentaires).

---

## 23/12/2026 (Ranger le code, lot 1b, page Itinéraire) — Le planning et son éditeur dans leur fichier

**Branche :** `phase-2-securite`. **Outil :** Claude Code (appli de bureau Claude). Commit envoyé sur la branche, puis en ligne.

### Ce qui a été fait

- **`js/pages/itineraire.js`** (888 lignes, 31 boutons) : étapes, journées, activités, planning affiché, « Gérer l'itinéraire », déplacement d'une activité. `js/app.js` passe de 6 270 à 5 421 lignes.
- **Rien ne change à l'écran, ni dans les données.** Code déplacé à l'identique, puis comparé ; mêmes 207 boutons. Seules réécritures : quatre petites fonctions pour que le reste de l'appli ne modifie plus directement l'état de la page (`showItineraryDay`, `forgetItineraryChoices`, `setMovingWish`) ni ne lise celui d'`app.js` (`isTripReadOnly`).
- **La carte du séjour redemande le planning par `appels.js`** : la page Itinéraire se sert de la carte, l'inverse ferait une boucle. Le test du découpage accepte donc aussi une fonction venue d'une page.
- **Défaut corrigé, « Réduire les animations » du téléphone** : à l'ouverture, quand l'écran d'entrée s'en allait, la page restait cachée une image ou plus, et un clic à ce moment-là tombait à côté. `css/base.css` donnait à tout élément une transition de 0,01 ms, donc aussi au passage « caché → visible » ; elle vaut maintenant 0 s (rien n'attendait la fin d'une transition). Trouvé parce que le premier clic d'un parcours se perdait parfois chez GitHub (`preparatifs`, puis `planning`). Contrôle ajouté : il échoue à tous les coups sur la version d'avant.
- **Nouveau parcours `planning`** (60 contrôles) : à part ce défaut, même résultat sur la version d'avant. La plupart des boutons de l'éditeur n'avaient pas encore de parcours.
- **Repéré, pas touché** : `addDayToDestination`, `addInlineDayActivite` et `deleteDayActivite` n'ont plus de bouton à l'écran. À retirer dans un nettoyage à part.
- **Tests** : `npm test` 1047 sur 1047 ; 34 parcours sans écart sur les deux versions (68 sur 68). **Versions** : `app.js?v=315`, `app.css?v=315`, service worker `v375`.

### PROCHAINE ÉTAPE

En ligne le 23/12/2026 à 12 h 41 (demande de fusion 85, accord de Mohamed ; 56 fichiers identiques, 14 contrôles du vrai site sans écart). Ensuite : le reste du Carnet (vols et trajets, infos, envies, votes, commentaires).

---

## 23/12/2026 (Ranger le code, lot 1b, les deux cartes ; compteur des préparatifs) — Itinéraire, première partie

**Branche :** `phase-2-securite`. **Outil :** Claude Code (appli de bureau Claude). Commit envoyé sur la branche, puis en ligne.

### Ce qui a été fait

- **Compteur corrigé** : cocher un préparatif d'une ancienne catégorie (« ADMINISTRATIF »…) met tout de suite à jour le compteur de sa carte (`updateChecklistTaskInPlace` cherche maintenant la catégorie affichée). Contrôle ajouté au parcours `preparatifs`.
- **`js/pages/carte-sejour.js`** (226 lignes, 8 boutons) : carte du séjour et « Placer sur la carte ». **`js/pages/adresses.js`** (136 lignes, 2 boutons) : « Carte & adresses » du Carnet. `js/app.js` passe de 6 606 à 6 270 lignes.
- **À part le compteur, rien ne change à l'écran ni dans les données.** Code déplacé à l'identique, puis comparé ; mêmes 207 boutons.
- **Outil des parcours corrigé** (`clic`, `tests/navigateur/lib.mjs`) : le parcours `preparatifs` a échoué une fois chez GitHub. Un clic envoyé avant la première image dessinée par Chrome peut tomber à côté de l'élément (reproduit sous charge : 2 fois sur 62 ; jamais sur 61 après la première image). `clic` attend maintenant cette image. **Explication incomplète, corrigée le même jour** (page Itinéraire, ci-dessus) : la page était encore cachée une image ou plus, à cause d'une règle de style.
- **Nouveau parcours `cartes`** (38 contrôles) : joué aussi sur la version d'avant, même résultat. La recherche de lieu y répond avec un lieu inventé.
- **Tests** : `npm test` 1047 sur 1047 ; 33 parcours sans écart sur les deux versions (66 sur 66). **Versions** : `app.js?v=313`, `app.css?v=313`, service worker `v373`.

### PROCHAINE ÉTAPE

En ligne le 23/12/2026 à 11 h 14 (demande de fusion 84, accord de Mohamed ; 56 fichiers identiques, 14 contrôles du vrai site sans écart). Ensuite : le planning de l'Itinéraire et son éditeur.

---

## 23/12/2026 (Ranger le code, lot 1b, page Préparatifs) — Les listes et les idées dans leur fichier

**Branche :** `phase-2-securite`. **Outil :** Claude Code (appli de bureau Claude). Commit envoyé sur la branche, puis en ligne.

### Ce qui a été fait

- **`js/pages/preparatifs.js`** (527 lignes, 18 boutons) : listes du séjour et de chaque étape, filtres, cases, idées. `js/app.js` passe de 7 117 à 6 606 lignes.
- **Rien ne change à l'écran, ni dans les données.** Code déplacé à l'identique, puis comparé ; mêmes 207 boutons. Seules réécritures : `showChecklist` (la remise à zéro de la liste était écrite trois fois) et `addWithUndo`, devenue une fonction pour pouvoir être branchée au démarrage.
- **Nouveau parcours `preparatifs`** (44 contrôles) : joué aussi sur la version d'avant, même résultat.
- **Défaut déjà présent, pas corrigé ici** : cocher un préparatif d'une ancienne catégorie (« ADMINISTRATIF »…) ne met pas tout de suite à jour le compteur de sa catégorie (`updateChecklistTaskInPlace` cherche l'ancien nom, l'écran affiche le nouveau). Le total de la page, lui, est juste.
- **Tests** : `npm test` 1047 sur 1047 ; 32 parcours sans écart sur les deux versions (64 sur 64). **Versions** : `app.js?v=312`, `app.css?v=312`, service worker `v372`.

### PROCHAINE ÉTAPE

En ligne le 23/12/2026 à 10 h 06 (demande de fusion 83, accord de Mohamed ; 56 fichiers identiques, 14 contrôles du vrai site sans écart). Ensuite : le compteur des anciennes catégories, puis Itinéraire et carte.

---

## 23/12/2026 (Ranger le code, lot 1b, Réservations et documents) — Deux parties du Carnet dans leurs fichiers

**Branche :** `phase-2-securite`. **Outil :** Claude Code (appli de bureau Claude). Commit envoyé sur la branche, puis en ligne.

### Ce qui a été fait

- **`js/pages/reservations.js`** (249 lignes, 8 boutons) et **`js/pages/documents.js`** (97 lignes, 4 boutons). `js/app.js` passe de 7 435 à 7 117 lignes.
- **Rien ne change à l'écran, ni dans les données.** Code déplacé à l'identique, puis comparé ; mêmes 207 boutons. Seule réécriture : remettre les filtres à zéro était écrit deux fois, c'est maintenant `clearBilletFilters`.
- **`js/appli/appels.js`** : deux appels de plus (`hideImportNote`, `refreshAfterCategoryChange`).
- **Tests** : `npm test` 1047 sur 1047 (le test du tri vérifie maintenant les deux remises à zéro) ; 31 parcours sans écart sur les deux versions (62 sur 62). **Versions** : `app.js?v=311`, `app.css?v=311`, service worker `v371`.

### PROCHAINE ÉTAPE

En ligne le 23/12/2026 à 3 h 07 (demande de fusion 82, accord de Mohamed ; 56 fichiers identiques, 14 contrôles du vrai site sans écart). Ensuite : la page Préparatifs.

---

## 23/12/2026 (Ranger le code, lot 1b, page Budget) — Première page dans son propre fichier

**Branche :** `phase-2-securite`. **Outil :** Claude Code (appli de bureau Claude). Commit envoyé sur la branche, puis en ligne.

### Ce qui a été fait

- **`js/pages/budget.js`** (530 lignes) : dépenses, filtres, plafonds, participants, qui doit quoi, export CSV, et ses 17 boutons (`BUDGET_ACTIONS`). `js/app.js` passe de 7 955 à 7 435 lignes.
- **`js/appli/appels.js`** : ce que la page demande au reste de l'appli (ouvrir une fenêtre, enregistrer, annuler…). La page ne dépend jamais d'`app.js` : aucune boucle (décision 0008).
- **Rien ne change à l'écran, ni dans les données.** Code déplacé à l'identique, puis comparé. Seule réécriture : remettre les filtres à zéro était écrit deux fois, c'est maintenant `clearBudgetFilters`.
- **Tests** : `npm test` 1047 sur 1047 (2 nouveaux : appels branchés, boutons dans la liste) ; 31 parcours sans écart sur les deux versions (62 sur 62). **Versions** : `app.js?v=310`, `app.css?v=310`, service worker `v370`.

### PROCHAINE ÉTAPE

En ligne le 23/12/2026 à 2 h 25 (demande de fusion 81, accord de Mohamed ; 56 fichiers identiques, 14 contrôles du vrai site sans écart). La première publication a été bloquée par le parcours `carte-animee`, trop dépendant de la vitesse de la machine (même échec sur la version d'avant) ; relancée, elle est passée. Parcours réécrit : il compare la place du repère au départ et à l'arrivée, avec un contre-essai sans animation. Ensuite : la page Réservations et documents.

---

## 23/12/2026 (Ranger le code, lot 1b, première partie) — La base de l'appli sort d'`app.js`

**Branche :** `phase-2-securite`. **Outil :** Claude Code (appli de bureau Claude). Commit envoyé sur la branche, puis en ligne.

### Ce qui a été fait

- **`js/app.js` passe de 9 698 à 7 955 lignes.** 12 fichiers dans `js/appli/`, chacun avec un seul rôle, du plus simple au plus complet, sans boucle (décision 0008).
- **Rien ne change à l'écran, ni dans les données.** Le code est déplacé à l'identique par un script, puis comparé morceau par morceau. Seule nouveauté : `setAppData`, le seul endroit qui remplace le séjour affiché.
- **Anciens tests gardés** : `tests/aides/lire-site.mjs` leur redonne le code dans l'ordre d'avant. Les contrôles de sécurité, d'icônes et de versions regardent aussi `js/appli/`.
- **Tests** : `npm test` 1045 sur 1045 (4 nouveaux dans `tests/decoupage.test.mjs`) ; 31 parcours sans écart sur les deux versions (62 sur 62). **Versions** : `app.js?v=309`, `app.css?v=309`, service worker `v369`.

### PROCHAINE ÉTAPE

En ligne le 23/12/2026 à 0 h 48 (demande de fusion 80, accord de Mohamed ; 56 fichiers identiques, 14 contrôles du vrai site sans écart). Ensuite : la page Budget dans ses propres fichiers.

---

## 22/12/2026 (Fuseaux : temps restant et agenda) — L'heure du lieu compte aussi dans « Aujourd'hui » et dans l'agenda

**Branche :** `phase-2-securite`. **Outil :** Claude Code (appli de bureau Claude). Commit envoyé sur la branche, puis en ligne.

### Ce qui a été fait

- **Déjà juste** : l'affichage des vols et trajets (20/12), et les rappels du téléphone (à 9 h, heure de l'appareil).
- **Agenda (`.ics`)** : les heures partaient sans fuseau ; un agenda en ligne pouvait prendre 10:00 à Tokyo pour 10:00 à Paris. Elles sont maintenant en heure universelle ; la fiche garde « Heure locale : 10:00 » et l'arrivée du vol.
- **Mode « Aujourd'hui »** : « Dans 1 h » et l'ordre de la journée tiennent compte du fuseau du lieu. Si l'appareil est à une autre heure : « Heure locale · 20:00 sur cet appareil ».
- **Prudence** : le fuseau vient du lieu, sinon de l'étape du jour. Il est ignoré si un vol prouve qu'on n'y est pas (« Rendez-vous à l'aéroport » rangé dans l'étape Tokyo). Lieu pas reconnu : heure gardée telle quelle, comme avant, et signalée à l'export.
- **Aucune donnée ajoutée aux séjours** : le fuseau est calculé, pas enregistré (décision 0007, « Limites »).
- **Limite** : le jour affiché reste celui de l'appareil.
- **Tests** : `npm test` 1041 sur 1041, quatre fichiers aussi rejoués à l'heure universelle ; nouveau parcours `fuseaux` (42 contrôles, trois tailles d'écran, tenu aussi avec Chrome ralenti huit fois) ; 31 parcours sans écart sur les deux versions. **Versions** : `app.js?v=308`, `app.css?v=308`, service worker `v368`.

### PROCHAINE ÉTAPE

En ligne le 23/12/2026 à 0 h 02 (demande de fusion 79, accord de Mohamed ; 56 fichiers identiques, 14 contrôles du vrai site sans écart). Import dans un vrai agenda Google ou Apple : pas encore essayé. Reste du lot 1c : allumer la conversion des dates (décision 0007, avec son accord).

---

## 22/12/2026 (Ancienne démo « Lisbonne », M14) — Elle est mise de côté, puis l'appli propose de l'effacer

**Branche :** `phase-2-securite`. **Outil :** Claude Code (appli de bureau Claude). Commit envoyé sur la branche, puis en ligne.

### Ce qui a été fait

- **Constat** : du 4 au 17 novembre 2026, un navigateur sans séjour recevait la démo « Lisbonne entre copines » et la gardait comme un vrai séjour. À la première connexion à un compte, elle devenait la version « de cet appareil » et pouvait partir en ligne.
- **Reconnaissance** (`js/ancienne-demo.js`) : au moins deux exemples encore marqués fictifs, avec leur numéro d'origine. Jamais le titre ni les dates : l'ancienne version les donnait aussi à un vrai séjour qui n'en avait pas.
- **Mise de côté** : avant la lecture du séjour et toute synchronisation, la démo est copiée sous une autre clé, puis retirée. Stockage plein : rien n'est retiré.
- **Question** : après la connexion, « Effacer l'ancienne démo ? », avec « Plus tard » et une copie à télécharger. Si la copie échoue, rien n'est effacé. Le nombre d'éléments ajoutés par la personne est indiqué.
- **Premier passage chez GitHub refusé** : le nouveau parcours modifiait la fausse base avant qu'elle soit recréée (ordinateur plus lent). Panne reproduite avec Chrome ralenti huit fois, puis corrigée dans le parcours ; l'appli n'a pas changé.
- **Limite** : un navigateur qui a déjà relié ses données à un compte n'est pas touché. Si la démo est déjà en ligne dans un compte, la personne la supprime elle-même dans « Mes séjours ».
- **Tests** : `npm test` 1038 sur 1038 ; nouveau parcours `ancienne-demo` (36 contrôles, trois tailles d'écran, dont un compte sans aucun séjour) ; 30 parcours sans écart sur les deux versions. Sans la correction, le même parcours échoue : la démo empêche le vrai séjour de s'ouvrir. L'exemple des tests est la vraie ancienne démo, entièrement inventée. **Versions** : `app.js?v=306`, `app.css?v=306`, service worker `v366`.

### PROCHAINE ÉTAPE

En ligne le 22/12/2026 à 23 h 21 (demande de fusion 78, accord de Mohamed ; 56 fichiers identiques, 14 contrôles du vrai site sans écart). Reste du lot 1c : les fuseaux horaires ; allumer la conversion des dates (décision 0007, avec son accord).

---

## 22/12/2026 (Lot 1c : dates de l'itinéraire, préparation) — L'année des journées peut être enregistrée, rien n'est encore converti

**Branche :** `phase-2-securite`. **Outil :** Claude Code (appli de bureau Claude). Commit envoyé sur la branche, puis en ligne.

### Ce qui a été fait

- **Constat** : une journée est enregistrée « 5 janv. », sans année, et reliée à ses activités par ce texte. La synchronisation compare le séjour affiché à celui du serveur : une conversion automatique à l'ouverture donnerait de faux « Deux versions ».
- **Fait** : l'appli lit, affiche et modifie les deux formats (« 5 janv. » et « 2028-01-05 ») ; module `js/dates-itineraire.js` (conversion, contrôle, réunion de deux formats, séjour déplacé d'un an) ; bouton « Enregistrer l'année » dans Réglages, « Copie de secours ».
- **Interrupteur éteint** : le bouton n'apparaît pas sur le vrai site et aucun séjour n'est converti. Aucune vraie donnée touchée.
- **Décision** : `docs/decisions/0007-dates-itineraire.md`.
- **Vérifié** : 1031 tests ; nouveau parcours `dates-itineraire` (66 contrôles, trois tailles d'écran) ; 18 parcours existants rejoués dans une copie jetable où les séjours inventés sont tous au nouveau format.
- **Tests** : `npm test` 1031 sur 1031. **Versions** : `app.js?v=304`, `app.css?v=304`, service worker `v364`.

### PROCHAINE ÉTAPE

En ligne le 22/12/2026 (demande de fusion 77, accord de Mohamed ; 56 fichiers identiques, 14 contrôles du vrai site sans écart, conversion non proposée). Plus tard, avec son accord : allumer, puis convertir un premier séjour (décision 0007, « Avant d'allumer »).

---

## 22/12/2026 (Hors connexion : reprise après une panne) — Le mode hors connexion se prépare même si le réseau flanche

**Branche :** `phase-2-securite`. **Outil :** Claude Code (appli de bureau Claude). Commit envoyé sur la branche.

### Ce qui a été fait

- **Origine** : le contrôle « etat-service » a raté sur GitHub (demande de fusion 76) comme sur le Mac ; il avait déjà raté une fois avant. La mise en ligne a été arrêtée.
- **Défaut trouvé** : à la première visite, un seul fichier raté sur 40 annulait toute l'installation, sans message et sans nouvel essai avant la prochaine ouverture (prouvé avec une panne simulée).
- **Fait** : `sw.js` redemande le fichier raté après 1 s puis 4 s ; si tout échoue, `js/pwa.js` recommence après 15 s, 1 min et 3 min, ou au retour du réseau (trois fois au plus, environ 3 Mo). Une version déjà installée continue de servir.
- **Vraie cause du raté de GitHub** (deuxième passage, avec le message détaillé) : le mode hors connexion était installé, mais une page rechargée pendant l'installation n'y était jamais reliée (`clients.claim()` oublie une page encore en route). Reproduit à coup sûr en retenant la page trois secondes. La panne de fichier ci-dessus était un autre défaut, réel.
- **Fait aussi** : une page oubliée demande à être reliée (`js/pwa.js` envoie « relier », `sw.js` répond).
- **Outil** : `node outils/controler-en-ligne.mjs` contrôle le site publié (fichiers identiques, connexion, démo, hors connexion).
- **Vérifié** : 1020 tests ; nouveau parcours `hors-connexion-reprise` : panne d'un fichier, échec complet, page oubliée.
- **Tests** : `npm test` 1020 sur 1020. **Versions** : `app.js?v=302`, `app.css?v=302`, service worker `v362`.

### PROCHAINE ÉTAPE

En ligne le 22/12/2026 (demande de fusion 76, accord de Mohamed ; 56 fichiers identiques, 13 contrôles du vrai site sans écart). Ensuite : dates de l'itinéraire (lot 1c, migration), avec sauvegarde et accord de Mohamed avant toute vraie donnée.

En attente de Mohamed : voir `NOTES_PROJET.md`, section 9.

## 22/12/2026 (Lot 1c : l'année des réservations) — Vols, trajets et réservations gardent leur vraie année

**Branche :** `phase-2-securite`. **Outil :** Claude Code (appli de bureau Claude). Commit envoyé sur la branche.

### Ce qui a été fait

- **Demande** : « ok continue » (22/12), suite de la feuille de route.
- **Problème** : la date choisie dans le calendrier était enregistrée sans année, puis l'année était devinée. Six cas essayés sur huit étaient faux : un train du 30 déc. 2026 pour un séjour d'août 2027 était relu le 30 déc. 2027.
- **Fait** : `dateToBookingValue()` écrit l'année quand la date courte serait relue dans une autre année, ou si le séjour n'a pas de dates. Même règle pour les deux imports d'e-mail, qui lisaient l'année puis la perdaient.
- **Prudence** : format déjà lu par les versions précédentes (retour arrière possible), règles Firebase inchangées, aucune date existante réécrite. L'itinéraire n'est pas concerné : ses activités sont reliées à leur journée par le texte exact de la date.
- **Reste** : une réservation enregistrée avant avec une mauvaise année est à corriger à la main ; les journées d'un séjour de plus d'un an gardent l'ancien défaut.
- **Vérifié** : 1016 tests ; nouveau parcours `dates-reservations` (320, 390 et 1280 px).
- **Tests** : `npm test` 1016 sur 1016. **Versions** : `app.js?v=300`, `app.css?v=300`, service worker `v360`.

### PROCHAINE ÉTAPE

Mise en ligne avec l'accord de Mohamed, puis dates de l'itinéraire (migration, lot 1c).

En attente de Mohamed : voir `NOTES_PROJET.md`, section 9.

## 22/12/2026 (Historique public nettoyé) — Historique Git nettoyé, à la demande de Mohamed

**Branche :** `phase-2-securite`. **Outil :** Claude Code (appli de bureau Claude). Commit envoyé sur la branche.

### Ce qui a été fait

- **Demande** : « Oui, prépare-le », puis « Oui, remplace-le » (22/12).
- **Fait** : historique de `main` et de `phase-2-securite` réécrit (mêmes versions, dates et messages), protection de `main` levée puis remise et relue (cinq vérifications). Site, règles Firebase et relais strictement identiques.
- **À savoir** : les numéros de version (`main` = …, commits) écrits dans les notes avant cette entrée sont ceux de l'ancien historique.
- **Vérifié** : téléchargement neuf depuis GitHub ; 1008 tests ; site en ligne : 56 fichiers sur 56 identiques, 15 contrôles sans écart.
- **Vérification sur `main`** : pas de republication, le parcours « carte-animee » ayant raté (3 positions dessinées pendant l'animation, 4 attendues, machine sans carte graphique). Le site en ligne était déjà identique. Seuil ramené à 3 ; sans animation, l'essai n'en trouve qu'une.
- **Tests** : `npm test` 1008 sur 1008. **Versions** : `app.js?v=299`, `app.css?v=299`, service worker `v359`.

### PROCHAINE ÉTAPE

Phase 2 : reste le lot 1c (dates et fuseaux), prévu au printemps 2027.

En attente de Mohamed : voir `NOTES_PROJET.md`, section 9.

## 22/12/2026 (Firebase 13.4.0 en ligne) — Firebase récent et allégé en ligne

**Branche :** `phase-2-securite`. **Outil :** Claude Code (appli de bureau Claude). Commit envoyé sur la branche.

### Ce qui a été fait

- **Demande** : « Oui, mets en ligne » (22/12).
- **Fait** : demande de fusion n° 75, cinq vérifications obligatoires au vert (vitesse sur GitHub : démo 98, connexion 95) ; fusion (`main` = `f14d18e`), puis publication ; fichiers en ligne identiques à la construction.
- **En ligne** : nouveau contrôle (version 13.4.0 seule servie, vraie base joignable sans compte, page de connexion sans Firestore) ; les 14 autres contrôles sans écart.
- **Pas expliqué** : le parcours « commentaires » s'est arrêté une fois sans résultat sur le Mac ; 13 réussites sur 13 ensuite, dont 12 sous charge. Le lanceur affiche désormais les dernières lignes d'un parcours arrêté.
- **Vraie connexion** : vérifiée par Mohamed sur son téléphone, avec son compte : « Ça marche » (22/12).
- **Tests** : `npm test` 1008 sur 1008. **Versions** : `app.js?v=299`, `app.css?v=299`, service worker `v359`.

### PROCHAINE ÉTAPE

Décision de Mohamed sur l'historique public, puis les gros chantiers du printemps.

En attente de Mohamed : voir `NOTES_PROJET.md`, section 9.

## 22/12/2026 (Firebase 13.4.0 par npm) — Firebase récent et allégé, fabriqué à partir du paquet npm ; vrai Firebase essayé dans Chrome

**Branche :** `phase-2-securite`. **Outil :** Claude Code (appli de bureau Claude). Commit envoyé sur la branche.

### Ce qui a été fait

- **Demande** : « Firebase par npm » (22/12).
- **Fait** : `outils/firebase/fabriquer.mjs` (Rolldown, déjà là avec Vite) fabrique `vendor/firebase-13.4.0/` à partir du paquet npm : les 30 fonctions utilisées, sans le moteur d'expressions régulières `re2js` des « pipelines » (jamais utilisés), code commun dans `firebase-app.js`. Compressé : 174 → 124 Ko en tout, 63 → 29 Ko pour la page de connexion. Le site marche toujours sans construction. L'ancienne version (10.12.2) est retirée.
- **Nouvel essai** `npm run test:firebase-reel` (`tests/navigateur-reel/essai.mjs`, `firebase-essai.json`) : le vrai SDK du site dans Chrome, contre les émulateurs de connexion et de base : mauvais mot de passe, connexion, premier séjour, enregistrement, rechargement, deux appareils en direct, déconnexion (9/9) ; aussi sur GitHub, dans `base-simulee`.
- **Changement de version** : ancienne → nouvelle → ancienne, sur le même appareil : toujours connecté, même séjour (11/11).
- **Vrais serveurs de Google** (sans compte) : la base répond, un lien inexistant est refusé proprement, page de connexion prête.
- **Aussi** : le test des rappels avance l'horloge au lieu d'attendre 120 ms (il ratait quand la machine était chargée).
- **Vérifié** : 1008 tests ; `tests/firebase-heberge.test.mjs` refait la fabrication et compare.
- **Tests** : `npm test` 1008 sur 1008. **Versions** : `app.js?v=299`, `app.css?v=299`, service worker `v359`.

### PROCHAINE ÉTAPE

Demande de fusion, puis mise en ligne avec l'accord de Mohamed.

En attente de Mohamed : voir `NOTES_PROJET.md`, section 9.

## 22/12/2026 (Fenêtres <dialog> en ligne) — Les 28 fenêtres modernisées sont en ligne

**Branche :** `phase-2-securite`. **Outil :** Claude Code (appli de bureau Claude). Commit envoyé sur la branche.

### Ce qui a été fait

- **Demande** : « Oui, mets en ligne » (22/12).
- **Fait** : demande de fusion n° 74, cinq vérifications obligatoires au vert ; fusion (`main` = `37e3b73`), puis publication après la même vérification complète ; fichiers en ligne identiques à la construction.
- **En ligne** : nouveau contrôle (les 28 fenêtres ouvertes et fermées dans la démo, focus rendu, téléphone et ordinateur) ; les 13 autres contrôles sans écart.
- **Pas essayé** : le geste « retour » sur un vrai téléphone Android.
- **Tests** : `npm test` 1007 sur 1007. **Versions** : `app.js?v=298`, `app.css?v=298`, service worker `v358`.

### PROCHAINE ÉTAPE

Phase 2 : Firebase par npm, puis la décision de Mohamed sur l'historique public.

En attente de Mohamed : voir `NOTES_PROJET.md`, section 9.

## 22/12/2026 (Fenêtres <dialog> : iPhone simulé) — Fenêtres vérifiées dans Safari (iPhone 18 Pro Max simulé, iOS 27.3)

**Branche :** `phase-2-securite`. **Outil :** Claude Code (appli de bureau Claude). Commit envoyé sur la branche.

### Ce qui a été fait

- **Essayé** (démo, version construite) : « Ajouter », puis « Une dépense », clavier ouvert : champ actif, « Annuler / Enregistrer » au-dessus du clavier ; même image que la version en ligne (la bande grise entre la feuille et le clavier existait déjà).
- **Sur le Mac** : 52 parcours sur 52.
- **Sur GitHub** : « etat-service » n'attendait que 20 s la préparation du hors connexion (raté une fois) ; 60 s, comme « horsligne ».
- **Pas essayé** : le geste « retour » d'Android sur un appareil.
- **Tests** : `npm test` 1007 sur 1007. **Versions** : `app.js?v=298`, `app.css?v=298`, service worker `v358`.

### PROCHAINE ÉTAPE

Mise en ligne avec l'accord de Mohamed.

En attente de Mohamed : voir `NOTES_PROJET.md`, section 9.

## 22/12/2026 (Fenêtres <dialog>) — Les 28 fenêtres de l'appli sont de vrais <dialog> (lot 1e)

**Branche :** `phase-2-securite`. **Outil :** Claude Code (appli de bureau Claude). Commit envoyé sur la branche.

### Ce qui a été fait

- **Demande** : « Finir la phase 2 » (22/12).
- **Fait** : `index.html` (28 `<dialog class="modal">`, `role` et `aria-modal` devenus inutiles) ; `js/app.js` : `showModal()` à l'ouverture, `close()` dès le début de la fermeture (la classe `is-closing` garde l'animation), « cancel » et « close » (Échap, geste « retour » d'Android) passent par `closeModal` ; bandeau « Supprimé · Annuler » placé dans la fenêtre ouverte ; sans `<dialog>`, l'ancien affichage par classe reste ; `css/base.css` : dimensions remises à zéro. Même apparence.
- **Vérifié** : 1007 tests ; nouveau parcours « fenetres » 45/45 (les 28 au-dessus de tout, plein écran, focus dedans puis rendu, Échap, touche dehors, croix, Tab, enchaînement, question par-dessus, choix de fichier abandonné, « Annuler ») ; axe 0 défaut.
- **Tests** : `npm test` 1007 sur 1007. **Versions** : `app.js?v=298`, `app.css?v=298`, service worker `v358`.

### PROCHAINE ÉTAPE

Demande de fusion, essai sur l'iPhone simulé, puis mise en ligne avec l'accord de Mohamed.

En attente de Mohamed : voir `NOTES_PROJET.md`, section 9.

## 22/12/2026 (Vitesse obligatoire) — Protection de main : la vitesse est la cinquième vérification exigée avant toute fusion

**Branche :** `phase-2-securite`. **Outil :** Claude Code (appli de bureau Claude). Commit envoyé sur la branche.

### Ce qui a été fait

- **Demande** : « Oui, obligatoire » (22/12).
- **Fait** (réglage du dépôt GitHub) : `vitesse` ajoutée à `construire`, `base-simulee`, `parcours (tel-quel)` et `parcours (construit)` ; le reste de la protection est inchangé.
- **Vérifié** : réglage relu (cinq vérifications, administrateurs compris).
- **Tests** : `npm test` 1003 sur 1003. **Versions** : `app.js?v=297`, `app.css?v=297`, service worker `v357`.

### PROCHAINE ÉTAPE

Fenêtres au modèle moderne (lot 1e), par petits groupes.

En attente de Mohamed : voir `NOTES_PROJET.md`, section 9.

## 22/12/2026 (Relecture du code et vitesse actives) — ESLint et Lighthouse actifs avant chaque publication

**Branche :** `phase-2-securite`. **Outil :** Claude Code (appli de bureau Claude). Commit envoyé sur la branche.

### Ce qui a été fait

- **Demande** : « Oui, mets en ligne » (22/12).
- **Fait** : demande de fusion n° 73, toutes les vérifications au vert (GitHub : démo 98, connexion 95), 50 parcours sur 50 sur le Mac ; fusion (`main` = `a209116`), puis publication après la même vérification complète.
- **En ligne** : 56 fichiers sur 56 identiques ; les 13 contrôles du vrai site sans écart.
- **Reste** : `vitesse` bloque la publication, mais pas encore la fusion (protection de `main`, accord de Mohamed).
- **Tests** : `npm test` 1003 sur 1003. **Versions** : `app.js?v=297`, `app.css?v=297`, service worker `v357`.

### PROCHAINE ÉTAPE

Rendre `vitesse` obligatoire (accord de Mohamed), puis les fenêtres au modèle moderne (lot 1e).

En attente de Mohamed : voir `NOTES_PROJET.md`, section 9.

## 22/12/2026 (Relecture du code et vitesse sur GitHub) — ESLint et Lighthouse à chaque demande de fusion et avant chaque publication

**Branche :** `phase-2-securite`. **Outil :** Claude Code (appli de bureau Claude). Commit envoyé sur la branche.

### Ce qui a été fait

- **Demande** : « Oui, télécharge » (22/12) : ESLint 10.17.0, @eslint/js 10.0.1, globals 17.15.1 (npm, MIT, 78 paquets, 15 Mo), outils de développement seulement.
- **ESLint** (`eslint.config.mjs`, `npm run lint`) : 195 fichiers, 43 signalements, aucun nom inconnu ni défaut visible ; fonctions et variables jamais utilisées retirées, deux contrôles de parcours resserrés, deux exceptions écrites (caractères de contrôle cherchés exprès). Reste à zéro.
- **Vitesse** (`outils/vitesse.mjs`, `npm run vitesse`) : version construite compressée, téléphone simulé, médiane de trois mesures ; planchers : accessibilité, bonnes pratiques et référencement 100, vitesse 70 (varie selon la machine), poids 520 Ko (démo) et 540 Ko (connexion). Sur le Mac : démo 98 (448 Ko), connexion 94 (467 Ko).
- **GitHub** : ESLint dans `construire` (donc déjà obligatoire) ; nouveau travail `vitesse`, attendu par `publier`. Les deux garde-fous essayés avec une erreur volontaire : ils bloquent.
- **Relais** : un paramètre jamais utilisé retiré dans `flight-api/src/rappels.js`, même comportement, rien à redéployer.
- **Vérifié** : 1003 tests.
- **Tests** : `npm test` 1003 sur 1003. **Versions** : `app.js?v=297`, `app.css?v=297`, service worker `v357`.

### PROCHAINE ÉTAPE

Demande de fusion ; proposer de rendre `vitesse` obligatoire (réglage GitHub, accord de Mohamed).

En attente de Mohamed : voir `NOTES_PROJET.md`, section 9.

## 22/12/2026 (État du service en ligne) — Écran « État du service » en ligne

**Branche :** `phase-2-securite`. **Outil :** Claude Code (appli de bureau Claude). Commit envoyé sur la branche.

### Ce qui a été fait

- **Demande** : « Oui, mets en ligne » (22/12).
- **Avant la fusion** : les parcours ont trouvé la carte plus large que les autres dans les Réglages (corrigé, `?v=296`) ; le parcours « commentaires » dépendait du moment où l'enregistrement précédent se terminait (corrigé, essai seulement).
- **Fait** : demande de fusion n° 72, 50 parcours sur 50 sur le Mac, vérification obligatoire au vert ; fusion (`main` = `3030146`), puis publication ; 56 fichiers sur 56 identiques.
- **En ligne** : nouveau contrôle de l'écran (vrais services : tous répondent ; démo : pas utilisés) ; les 12 autres contrôles sans écart.
- **Leçon** : pas plus de trois parcours à la fois sur le Mac, et jamais deux séries en même temps (charge excessive, faux ratés).
- **Tests** : `npm test` 1002 sur 1002. **Versions** : `app.js?v=296`, `app.css?v=296`, service worker `v356`.

### PROCHAINE ÉTAPE

Style du code (ESLint) et vitesse (Lighthouse) sur GitHub, après accord de Mohamed pour les téléchargements.

En attente de Mohamed : voir `NOTES_PROJET.md`, section 9.

## 22/12/2026 (État du service) — Réglages : écran « État du service » (enregistrement, connexion, services, sans réseau, version)

**Branche :** `phase-2-securite`. **Outil :** Claude Code (appli de bureau Claude). Commit envoyé sur la branche.

### Ce qui a été fait

- **Demande** : « Finir la phase 2 » (22/12).
- **Fait** : section `#service-panel` des Réglages ; `js/etat-service.js` (phrases, sans accès à la page) et `js/app.js` (faits) : dernière confirmation en ligne, séjours gardés, version et nouvelle version prête (« Recharger la page ») ; « Vérifier maintenant » demande si la base, la connexion au compte et le relais répondent (requêtes vides, sans compte ni adresse de la page) ; « Copier ces informations » pour demander de l'aide, sans donnée personnelle ; accès depuis la pastille ; rien n'est demandé dans la démo.
- **Vérifié** : 1002 tests ; nouveau parcours « etat-service » 36/36 sur les deux versions ; vrais services essayés depuis la version construite.
- **Tests** : `npm test` 1002 sur 1002. **Versions** : `app.js?v=295`, `app.css?v=295`, service worker `v355`.

### PROCHAINE ÉTAPE

Demande de fusion, puis mise en ligne avec l'accord de Mohamed ; ensuite, style du code et vitesse sur GitHub.

En attente de Mohamed : voir `NOTES_PROJET.md`, section 9.

## 22/12/2026 (Import corrigé en ligne) — Corrections de l'import par e-mail en ligne : date de la visite, billets bilingues, mails Trip.com

**Branche :** `phase-2-securite`. **Outil :** Claude Code (appli de bureau Claude). Commit envoyé sur la branche.

### Ce qui a été fait

- **Demande** : « Oui, mets en ligne » (22/12).
- **Fait** : demande de fusion n° 71, vérification obligatoire au vert, 48 parcours sur 48 sur le Mac ; fusion (`main` = `04a09f8`) ; tout au vert sur `main`, puis publication ; 56 fichiers sur 56 identiques.
- **En ligne** : import dans la démo 14/14, avec un en-tête de mail inventé (date d'envoi écartée) ; les 11 autres contrôles sans écart.
- **Reste possible** : lire directement un PDF (aujourd'hui, seulement du texte collé).
- **Tests** : `npm test` 995 sur 995. **Versions** : `app.js?v=294`, `app.css?v=294`, service worker `v354`.

### PROCHAINE ÉTAPE

Finir la phase 2 (plan : fin janvier 2027).

En attente de Mohamed : voir `NOTES_PROJET.md`, section 9.

## 22/12/2026 (Import : date d'envoi jamais prise pour celle du voyage) — Import essayé avec un vrai mail Trip.com : en-têtes de mail écartés, date de visite, nom, adresse entière et référence lus

**Branche :** `phase-2-securite`. **Outil :** Claude Code (appli de bureau Claude). Commit envoyé sur la branche.

### Ce qui a été fait

- **Essai** (22/12) : un vrai mail Trip.com de Mohamed (imprimé depuis Gmail), lu sur son Mac seulement ; rien de personnel dans le dépôt (essais avec un lieu, une date et des numéros inventés).
- **Défaut trouvé** : l'import prenait la date d'envoi du mail au lieu de celle de la visite.
- **Corrigé** (`js/import-reservation.js`) : en-têtes de messagerie et d'impression écartés, pour tous les types ; date et heure « d'utilisation », « de visite » ou « d'entrée » d'abord ; titre répété, adresse coupée en deux lignes, « N° réservation », nombre « ×2 », créneaux « 17h30-17h59 » et « 17:30~17:59 ».
- **Vérifié** : 995 tests (dont 7 e-mails d'essai derrière 5 formes d'en-tête) ; le vrai mail et les deux vrais billets bien lus.
- **Tests** : `npm test` 995 sur 995. **Versions** : `app.js?v=294`, `app.css?v=294`, service worker `v354`.

### PROCHAINE ÉTAPE

Demande de fusion, puis mise en ligne avec l'accord de Mohamed.

En attente de Mohamed : voir `NOTES_PROJET.md`, section 9.

## 22/12/2026 (Import : billets bilingues et année) — Import par e-mail essayé avec deux vrais billets : billets bilingues reconnus, date hors du séjour signalée

**Branche :** `phase-2-securite`. **Outil :** Claude Code (appli de bureau Claude). Commit envoyé sur la branche.

### Ce qui a été fait

- **Essai** (22/12) : deux vrais billets d'entrée de Mohamed (PDF Trip.com), lus sur son Mac seulement ; la version en ligne ne les reconnaissait pas. Rien de personnel dans le dépôt : essais avec un lieu et une date inventés.
- **Corrigé** (`js/import-reservation.js`) : billets chinois, japonais, coréen et anglais (nom en lettres latines, adresse coupée en deux lignes, créneau d'entrée) ; pas de référence devinée quand l'ordre du texte ne permet pas d'être sûr.
- **Corrigé** : l'année lue était perdue ; la fenêtre et le formulaire préviennent si la date est en dehors du séjour ouvert.
- **Vérifié** : 993 tests ; parcours « import » 32/32 ; 48 parcours sur 48 ; les deux vrais billets bien lus.
- **Tests** : `npm test` 993 sur 993. **Versions** : `app.js?v=293`, `app.css?v=293`, service worker `v353`.

### PROCHAINE ÉTAPE

Essayer l'e-mail Trip.com de Mohamed, puis demande de fusion et mise en ligne avec son accord.

En attente de Mohamed : voir `NOTES_PROJET.md`, section 9.

## 22/12/2026 (Import par e-mail en ligne) — L'import d'une réservation par e-mail est en ligne

**Branche :** `phase-2-securite`. **Outil :** Claude Code (appli de bureau Claude). Commit envoyé sur la branche.

### Ce qui a été fait

- **Demande** : « Oui, mets en ligne » (22/12).
- **Fait** : demande de fusion n° 70 (essai corrigé), vérification obligatoire au vert ; fusion (`main` = `9ed46d7`) ; sur `main`, tout au vert, puis publication ; 56 fichiers sur 56 identiques.
- **Vérifié sur le Mac** : 991 tests, 48 parcours sur 48 (quatre à la fois).
- **En ligne** : nouveau contrôle de l'import dans la démo, 14/14 (hôtel inventé reconnu, aucune requête pendant la lecture, formulaire prérempli, texte effacé, rien d'ajouté après annulation) ; connexion, lien de lecture, carte, service worker, pastille, commentaires, envies, votes, Mes séjours, profil, idées sans écart.
- **Pas essayé** : de vrais e-mails de confirmation (seulement des e-mails inventés).
- **Tests** : `npm test` 991 sur 991. **Versions** : `app.js?v=292`, `app.css?v=292`, service worker `v352`.

### PROCHAINE ÉTAPE

Demander à Mohamed d'essayer avec un vrai e-mail, sans le coller dans la conversation.

En attente de Mohamed : voir `NOTES_PROJET.md`, section 9.

## 22/12/2026 (Publication bloquée puis essai corrigé) — La vérification automatique a bloqué la mise en ligne de l'import : un essai mesurait une image trop tôt ; corrigé

**Branche :** `phase-2-securite`. **Outil :** Claude Code (appli de bureau Claude). Commit envoyé sur la branche.

### Ce qui a été fait

- **Demande** : « Oui, mets en ligne » (22/12) ; demande de fusion n° 69 fusionnée (`main` = `3031a4c`).
- **Ce qui s'est passé** : sur `main`, le parcours « nouveausejour » (site tel quel) a raté un contrôle sur 60 (« bouton visible et touchable ») ; GitHub n'a rien publié, l'ancienne version est restée en ligne.
- **Cause, reproduite sur le Mac** : avec « animations réduites », `transition-duration: 0.01ms` s'applique aussi à `visibility` ; quand l'écran de connexion s'enlève, la page n'est lisible qu'à l'image suivante, et l'essai mesurait parfois dans cette image. Écran de connexion jamais revenu : 36 connexions sur 36, vitesse normale et processeur ralenti 8 fois. Pas un défaut de l'import ni du chargement de Firestore.
- **Corrigé** (essais seulement, site inchangé) : `tests/navigateur/lib.mjs` laisse passer deux images après la connexion ; `nouveausejour.mjs` attend que la carte soit lisible ; le contrôle est gardé.
- **Tests** : `npm test` 991 sur 991. **Versions** : `app.js?v=292`, `app.css?v=292`, service worker `v352`.

### PROCHAINE ÉTAPE

Nouvelle demande de fusion, puis publication et contrôles en ligne.

En attente de Mohamed : voir `NOTES_PROJET.md`, section 9.

## 22/12/2026 (Import d'une réservation par e-mail) — Coller un e-mail de confirmation : vol, train, hébergement ou billet reconnu et formulaire prérempli, tout sur l'appareil

**Branche :** `phase-2-securite`. **Outil :** Claude Code (appli de bureau Claude). Commit envoyé sur la branche.

### Ce qui a été fait

- **Demande** : « Import par e-mail » (22/12).
- **Fait** : `js/import-reservation.js` (module pur, sans réseau ni page) : type reconnu par indices, champs lus (dates en plusieurs formats et langues, heures 24 h et AM/PM, références en majuscules, gares « de … à … », aéroports « Ville (CDG) », escale, sièges, voiture et place, adresse, arrivée et départ) ; `index.html` : entrée « Coller un e-mail de réservation » dans « Ajouter » et fenêtre `modal-import` (résultat annoncé, type modifiable) ; `js/app.js` : ouverture du formulaire du vol, du trajet ou de la réservation, prérempli, avec un rappel « Relis avant d'enregistrer » ; texte collé effacé ; rien d'enregistré sans « Enregistrer » ; lecteurs exclus ; `sw.js`, icônes réduites (105), page de confidentialité (« Les e-mails de réservation collés »).
- **Vérifié** : 991 tests (dont 8 e-mails d'essai inventés : vol direct, vol avec escale, SNCF, Eurostar, Booking, Airbnb, billet, message sans rapport) ; nouveau parcours « import » 28/28 (hôtel enregistré, train prérempli puis annulé, texte inconnu) ; les 24 parcours sur les deux versions (48/48).
- **Échéance notée** : examen du BTS vers mai-juin 2028 ; plan proposé dans la feuille de route.
- **Tests** : `npm test` 991 sur 991. **Versions** : `app.js?v=292`, `app.css?v=292`, service worker `v352`.

### PROCHAINE ÉTAPE

Demande de fusion (vérification obligatoire de GitHub), puis mise en ligne avec l'accord de Mohamed.

En attente de Mohamed : voir `NOTES_PROJET.md`, section 9.

## 22/12/2026 (Vérification obligatoire) — Protection de main : fusion impossible tant que la vérification automatique n'est pas au vert

**Branche :** `phase-2-securite`. **Outil :** Claude Code (appli de bureau Claude). Commit envoyé sur la branche.

### Ce qui a été fait

- **Demande** : « Oui, obligatoire » (22/12).
- **Fait** (réglage du dépôt GitHub) : protection de `main` ; vérifications exigées : `construire`, `base-simulee`, `parcours (tel-quel)`, `parcours (construit)` ; aussi pour les administrateurs ; poussée forcée et suppression interdites ; pas de relecture humaine imposée.
- **Vérifié** : réglage relu (branche protégée, quatre vérifications).
- **Noté** : guide `docs/PUBLIER-LA-VERSION-CONSTRUITE.md` (lire, retirer, renommer un travail) ; rappel dans `.github/workflows/publier.yml`.
- **Tests** : `npm test` 979 sur 979. **Versions** : `app.js?v=291`, `app.css?v=291`, service worker `v351`.

### PROCHAINE ÉTAPE

Suite de la feuille de route avec l'accord de Mohamed.

En attente de Mohamed : voir `NOTES_PROJET.md`, section 9.

## 21/12/2026 (Vérification automatique active) — Vérification automatique fusionnée : la publication attend tests, base simulée et 23 parcours

**Branche :** `phase-2-securite`. **Outil :** Claude Code (appli de bureau Claude). Commit envoyé sur la branche.

### Ce qui a été fait

- **Demande** : « Oui, fusionne » (21/12).
- **Fait** : demande de fusion n° 68 (tout au vert, dernière version vérifiée) fusionnée (`main` = `6168a34`) ; sur `main`, GitHub a refait toutes les vérifications (construction, base simulée, 23 parcours tel quel, 23 construits) puis publié.
- **En ligne** : 56 fichiers sur 56 identiques à la construction ; pastille, connexion, lien de lecture, carte, service worker sans écart.
- **Option** : rendre la vérification obligatoire avant toute fusion (réglage du dépôt, accord de Mohamed).
- **Tests** : `npm test` 979 sur 979. **Versions** : `app.js?v=291`, `app.css?v=291`, service worker `v351`.

### PROCHAINE ÉTAPE

Proposer à Mohamed de rendre la vérification obligatoire, ou la suite de la feuille de route.

En attente de Mohamed : voir `NOTES_PROJET.md`, section 9.

## 21/12/2026 (Vérification automatique) — GitHub vérifie aussi la base simulée et les 23 parcours dans Chrome, sur les deux versions ; publication seulement si tout passe

**Branche :** `phase-2-securite`. **Outil :** Claude Code (appli de bureau Claude). Commit envoyé sur la branche.

### Ce qui a été fait

- **Demande** : « Vérif automatique » (21/12).
- **Fait** : `.github/workflows/publier.yml` : travaux `base-simulee` (Java 21, firebase-tools 15.37.0, émulateur dans les deux modes) et `parcours` (tel quel et construit, captures gardées 7 jours en cas d'échec) ; `publier` attend les trois. Les 23 parcours rejoignent le projet (`tests/navigateur/`, jusqu'ici seulement sur le Mac) : `lib.mjs` portable, `lancer.mjs`, `LISEZMOI.md`, `npm run test:navigateur` (et `:construit`).
- **Réglé sur les machines de GitHub (Linux)** : carte dessinée par le processeur (SwiftShader) ; police Inter installée ; les contrôles de largeur de texte (titre sur une ligne, devise entière) ne comptent que sur un Mac (la police SF Pro ne peut pas être installée ailleurs) ; le pouce des commentaires est attendu jusqu'à 3 s.
- **Résultat sur GitHub** (demande de fusion n° 68) : tests, construction, base simulée, 23 parcours sur 23 (tel quel) et 23 sur 23 (construit). Sur le Mac : 979 tests, parcours modifiés relancés sans écart.
- **Reste** : fusion (accord de Mohamed) ; option : rendre la vérification obligatoire avant toute fusion (réglage GitHub, accord de Mohamed).
- **Tests** : `npm test` 979 sur 979. **Versions** : `app.js?v=291`, `app.css?v=291`, service worker `v351`.

### PROCHAINE ÉTAPE

Demander à Mohamed son accord pour la fusion.

En attente de Mohamed : voir `NOTES_PROJET.md`, section 9.

## 21/12/2026 (Pastille d'état en ligne) — Pastille d'état de la synchronisation en ligne

**Branche :** `phase-2-securite`. **Outil :** Claude Code (appli de bureau Claude). Commit envoyé sur la branche.

### Ce qui a été fait

- **Demande** : « Oui, mets en ligne » (21/12).
- **Avant** : 977 tests ; base simulée 175/175 (deux modes) ; parcours « pastille » 82/82 et tous les parcours sur les deux versions.
- **Fait** : demande de fusion n° 67, vérification automatique au vert ; fusion (`main` = `c8c58ce`) ; nouvelle version servie en moins de 2 minutes ; 56 fichiers sur 56 identiques.
- **En ligne** : pastille « Démo » à l'ordinateur, cachée au téléphone dans la démo (nouveau contrôle, 10/10) ; connexion, lien de lecture, carte (deux contrôles), service worker, commentaires, envies, votes, Mes séjours, profil, idées sans écart.
- **Vrai compte** : essayée par Mohamed sur son téléphone en mode avion (hors ligne, en attente, retour du réseau) : « ça marche » (21/12) ; essayée aussi avec les comptes inventés sur les deux versions.
- **Tests** : `npm test` 977 sur 977. **Versions** : `app.js?v=291`, `app.css?v=291`, service worker `v351`.

### PROCHAINE ÉTAPE

Demander à Mohamed d'essayer la pastille avec son compte (mode avion), puis la suite de la feuille de route.

En attente de Mohamed : voir `NOTES_PROJET.md`, section 9.

## 21/12/2026 (Pastille d'état de la synchro) — Pastille d'état de la synchronisation : Enregistré, Envoi…, Hors ligne, En attente, À vérifier, Démo ; fenêtre avec « Réessayer maintenant »

**Branche :** `phase-2-securite`. **Outil :** Claude Code (appli de bureau Claude). Commit envoyé sur la branche.

### Ce qui a été fait

- **Demande** : « État de la synchro », puis « Oui, construis-la » (21/12).
- **Fait** : bouton `#app-sync-pill` dans la barre d'outils (`index.html`) ; `js/app.js` : états (`syncPillState`), mot court, icône, couleur, nom lu commençant par le mot affiché, annonce discrète (seulement quand ça se gâte et au retour), fenêtre avec la phrase complète, « Réessayer maintenant » (modifications en attente) ou « Voir les réglages » (à vérifier) ; `js/firebase-sync.js` : `pending` dans `getready:sync-status`, `getready:sync-retry` ; `css/epure.css` ; trois icônes ajoutées aux icônes réduites (104).
- **Téléphone** : la règle du 19/12 (titres sur une ligne à côté de « + » et Réglages) est gardée : la pastille n'y apparaît que quand quelque chose n'est pas enregistré (hors ligne, en attente, à vérifier) ; la démo y a déjà son bandeau. À l'ordinateur, toujours visible.
- **Vérifié** : 977 tests (test ajouté) ; nouveau parcours « pastille » 82/82 sur les deux versions (390, 320, 1280 sombre : enregistré, hors ligne, modification en attente, fenêtre, focus rendu, retour du réseau annoncé, modification bien en ligne, démo) ; les 23 autres parcours sur les deux versions (premier passage : seul « appli » ratait, titres sur deux lignes au téléphone, corrigé, puis appli et 7 parcours d'affichage relancés sans écart).
- **Tests** : `npm test` 977 sur 977. **Versions** : `app.js?v=291`, `app.css?v=291`, service worker `v351`.

### PROCHAINE ÉTAPE

Mise en ligne avec l'accord de Mohamed.

En attente de Mohamed : voir `NOTES_PROJET.md`, section 9.

## 21/12/2026 (Icônes réduites en ligne) — Icônes réduites aux 101 utilisées, en ligne : environ 160 à 180 Ko de moins par page

**Branche :** `phase-2-securite`. **Outil :** Claude Code (appli de bureau Claude). Commit envoyé sur la branche.

### Ce qui a été fait

- **Demande** : « Oui, mets en ligne » (21/12).
- **Avant** : 974 tests ; base simulée 175/175 (deux modes) ; 46 parcours (faits juste avant).
- **Fait** : demande de fusion n° 66, vérification automatique au vert ; fusion (`main` = `7b5db11`) ; nouvelle version servie en 2 minutes ; 56 fichiers sur 56 identiques.
- **En ligne** : connexion (sans Firestore), lien de lecture, carte (deux contrôles), service worker (40 fichiers), commentaires, envies, votes, Mes séjours, profil, idées sans écart ; police « GetReady Icones » utilisée.
- **Lighthouse en ligne** (3 mesures) : démo téléphone 82-86 (443 Ko), connexion téléphone 85-89 (463 Ko) ; ordinateur 99 et 88 ; accessibilité, bonnes pratiques, référencement 100. Notes en ligne bruitées (temps de réponse de GitHub, requêtes illisibles étrangères au site).
- **Tests** : `npm test` 974 sur 974. **Versions** : `app.js?v=289`, `app.css?v=289`, service worker `v349`.

### PROCHAINE ÉTAPE

Suite de la feuille de route avec l'accord de Mohamed.

En attente de Mohamed : voir `NOTES_PROJET.md`, section 9.

## 21/12/2026 (Icônes réduites) — Font Awesome réduit aux 101 icônes utilisées : environ 160 à 180 Ko de moins par page, connexion à 95 en local

**Branche :** `phase-2-securite`. **Outil :** Claude Code (appli de bureau Claude). Commit envoyé sur la branche.

### Ce qui a été fait

- **Demande** : « Icônes utilisées » puis « Oui, télécharge » (21/12) : fonttools 4.69.1 et brotli 1.2.1 (PyPI, MIT), installés dans un dossier à part, hors du projet.
- **Fait** : `outils/icones/reduire-icones.py` → `vendor/icones-getready/` (feuille réduite, polices pleines 150 → 9 Ko et contour 25 → 3,5 Ko, liste) ; polices renommées « GetReady Icones » (SIL OFL, nom réservé « Font Awesome ») ; licence gardée ; `index.html`, `sw.js` (40 fichiers), `css/base.css`, `vite.config.mjs` mis à jour.
- **Problèmes réglés** : lecture du woff2 « contour » (table loca avec une entrée de bourrage) ; cadres des icônes recalculés qui décalaient 19 icônes d'un quart de pixel (gardés tels quels).
- **Vérifié** : Chrome dessine les 101 icônes exactement comme avant, dans les deux polices ; 974 tests (test ajouté : toute icône du code doit être dans la version réduite) ; 46 parcours sur 46.
- **Mesuré** (local, compression, 5 mesures) : démo 595 → 438 Ko, note 89-98 → 95-98 ; connexion 635 → 457 Ko, note 81-93 → 95 (5 fois).
- **Tests** : `npm test` 974 sur 974. **Versions** : `app.js?v=289`, `app.css?v=289`, service worker `v349`.

### PROCHAINE ÉTAPE

Mise en ligne avec l'accord de Mohamed.

En attente de Mohamed : voir `NOTES_PROJET.md`, section 9.

## 21/12/2026 (Firestore après connexion en ligne) — Firestore chargé seulement quand il sert, en ligne : connexion au téléphone 89-90

**Branche :** `phase-2-securite`. **Outil :** Claude Code (appli de bureau Claude). Commit envoyé sur la branche.

### Ce qui a été fait

- **Demande** : « Oui, mets en ligne » (21/12).
- **Fait** : demande de fusion n° 65, vérification automatique au vert ; fusion (`main` = `7d181b9`) ; nouvelle version servie en 2 minutes ; 58 fichiers sur 58 identiques.
- **En ligne** : écran de connexion sans Firestore (contrôle ajouté, 6/6) ; lien de lecture, carte (deux contrôles), service worker, commentaires, envies, votes, Mes séjours, profil, idées sans écart.
- **Lighthouse en ligne** (page de connexion, 3 mesures) : téléphone 89-90 (avant 85-88), ordinateur 88 ; accessibilité, bonnes pratiques, référencement 100.
- **Vraie connexion** : essayée par Mohamed sur son téléphone, sur le site en ligne : « ça marche » (21/12) ; essayée aussi avec les comptes inventés sur les deux versions.
- **Tests** : `npm test` 971 sur 971. **Versions** : `app.js?v=288`, `app.css?v=288`, service worker `v348`.

### PROCHAINE ÉTAPE

Pistes suivantes de vitesse avec l'accord de Mohamed (icônes utilisées seulement, code découpé).

En attente de Mohamed : voir `NOTES_PROJET.md`, section 9.

## 21/12/2026 (Firestore après connexion) — Firestore chargé seulement quand il sert : page de connexion 109 Ko plus légère, prête environ 1 s plus tôt

**Branche :** `phase-2-securite`. **Outil :** Claude Code (appli de bureau Claude). Commit envoyé sur la branche.

### Ce qui a été fait

- **Demande** : « Oui, Firestore après » (21/12), puis « Oui, mets en ligne ».
- **Changé** (`js/firebase-sync.js`) : démarrage avec app et auth seulement ; `ensureFirestore()` charge Firestore pour une personne connectée, un lien de lecture, ou dès qu'on touche au formulaire (préchargement) ; changements de compte traités dans l'ordre ; en cas d'échec, ouverture avec les données de l'appareil et nouvel essai toutes les 30 s.
- **Tests** : 971 (contrôles ajoutés : seuls app et auth à l'écran de connexion, Firestore une fois connecté ; essai « échec fermé » adapté) ; base simulée 175/175 (deux modes) ; 23 parcours sur les deux versions (46/46).
- **Mesuré** (local, compression, 5 mesures) : note 90-94 → 91-92 ; interactif 3,6-4,6 s → 3,5-3,7 s ; poids 744 → 635 Ko.
- **Tests** : `npm test` 971 sur 971. **Versions** : `app.js?v=288`, `app.css?v=288`, service worker `v348`.

### PROCHAINE ÉTAPE

Mise en ligne, puis mesure en ligne.

En attente de Mohamed : voir `NOTES_PROJET.md`, section 9.

## 21/12/2026 (Vitesse sur téléphone en ligne) — Photo d'accueil moyenne et police non préchargée mises en ligne ; démo 72-75 → 81, connexion 82-84 → 85-88 sur téléphone

**Branche :** `phase-2-securite`. **Outil :** Claude Code (appli de bureau Claude). Commit envoyé sur la branche.

### Ce qui a été fait

- **Demande** : « Oui, mets en ligne » (21/12).
- **Avant** : 971 tests ; base simulée 175/175 (deux modes) ; parcours sur la version construite (lien, lecteur, envies, votes, budget, carnet, documents, carte animée) ; réglage Pages toujours sur GitHub Actions.
- **Fait** : demande de fusion n° 64, vérification automatique au vert ; fusion (`main` = `efda149`) ; nouvelle version servie en 90 secondes ; 58 fichiers sur 58 identiques.
- **En ligne** : connexion, carte (deux contrôles), service worker (42 fichiers), commentaires, envies, votes, Mes séjours, profil, idées, lien de lecture sans écart ; téléphone → photo moyenne, ordinateur → grande ; icônes affichées.
- **Lighthouse en ligne** (3 mesures) : téléphone démo 81, connexion 85 à 88 ; ordinateur démo 99-100, connexion 88 ; accessibilité, bonnes pratiques, référencement 100.
- **Remarque** : environ 250 Ko de requêtes illisibles dans les mesures en ligne ne viennent pas du site (page servie identique à la construction) ; notes en ligne un peu pessimistes.
- **Tests** : `npm test` 971 sur 971. **Versions** : `app.js?v=287`, `app.css?v=287`, service worker `v347`.

### PROCHAINE ÉTAPE

Pistes suivantes de vitesse avec l'accord de Mohamed (icônes utilisées seulement, Firestore après connexion, code découpé).

En attente de Mohamed : voir `NOTES_PROJET.md`, section 9.

## 21/12/2026 (Vitesse sur téléphone) — Photo d'accueil allégée sur téléphone et police d'icônes plus préchargée : démo 78 → 92-98, connexion 77 → 91 (local)

**Branche :** `phase-2-securite`. **Outil :** Claude Code (appli de bureau Claude). Commit envoyé sur la branche.

### Ce qui a été fait

- **Demande** : « Vitesse sur téléphone » (21/12).
- **Mesuré** : Lighthouse sur le site en ligne et sur des copies de la version construite servies en local avec compression ; principaux freins : grande photo d'accueil (187 Ko pour un cadre de 330 × 250 points) et police d'icônes préchargée (150 Ko).
- **Changé** : `images/travel/*-moyen.webp` (1 200 px, 38 à 100 Ko, faites avec Chrome, sans téléchargement) ; `js/app.js` choisit la version moyenne sous 700 px ; `sw.js` garde les deux tailles hors connexion ; `index.html` sans préchargement de la police ; tests mis à jour et ajoutés.
- **Résultat** (local, 5 mesures) : démo 78 → 92 à 98 ; connexion 77 → 91 ; plus grand élément 5,3 s → 2,3 à 3,2 s.
- **Vérifié** : photo moyenne au téléphone, grande à l'ordinateur ; icônes affichées ; parcours sur les deux versions ; 971 tests.
- **Remarque** : dans certains rapports Lighthouse du site en ligne, des requêtes à adresse illisible apparaissent ; elles ne viennent pas du site (absentes en local et dans d'autres mesures).
- **Reste** : mise en ligne avec l'accord de Mohamed, puis mesure en ligne.
- **Tests** : `npm test` 971 sur 971. **Versions** : `app.js?v=287`, `app.css?v=287`, service worker `v347`.

### PROCHAINE ÉTAPE

Demander à Mohamed son accord pour la mise en ligne.

En attente de Mohamed : voir `NOTES_PROJET.md`, section 9.

## 21/12/2026 (Bascule Vite faite) — La version construite est en ligne (GitHub Actions), carte comprise

**Branche :** `phase-2-securite`. **Outil :** Claude Code (appli de bureau Claude). Commit envoyé sur la branche.

### Ce qui a été fait

- **Demande** : « Oui, refais-la » (21/12).
- **Avant** : 970 tests ; base simulée 175/175 (deux modes) ; sur la version construite : appli 188, hors ligne 26, lien 132, lecteur 120, carte (choix 10, animée 8), axe 12 ; vraie carte sur la version construite en local 14/14.
- **Fait** : demande de fusion n° 63, vérification automatique au vert ; source Pages sur « GitHub Actions » ; fusion (`main` = `64d5c4b`) ; version construite servie en 90 secondes ; 54 fichiers sur 54 identiques.
- **En ligne** : carte de la démo 14/14 ; connexion, commentaires, envies, votes, Mes séjours, profil, idées, lien de lecture sans écart ; service worker installé dans Chrome (38 fichiers, cache `b9479baf13c1d`).
- **Lighthouse en ligne** (téléphone / ordinateur) : connexion 82 / 88, démo 72 / 99 ; accessibilité, bonnes pratiques, référencement 100.
- **Remarque** : le navigateur intégré de l'application Claude refuse d'installer un service worker, sur l'ancienne version aussi : limite de ce navigateur.
- **Retour en arrière possible** : `docs/PUBLIER-LA-VERSION-CONSTRUITE.md`.
- **Tests** : `npm test` 970 sur 970. **Versions** : `app.js?v=286`, `app.css?v=286`, service worker `v346`.

### PROCHAINE ÉTAPE

Lot suivant de la feuille de route, avec l'accord de Mohamed.

En attente de Mohamed : voir `NOTES_PROJET.md`, section 9.

## 21/12/2026 (Bascule Vite : retour en arrière) — Première bascule sur la version construite : carte de la démo cassée en ligne, retour en arrière en 15 minutes, cause corrigée ; à refaire avec l'accord de Mohamed

**Branche :** `phase-2-securite`. **Outil :** Claude Code (appli de bureau Claude). Commit envoyé sur la branche.

### Ce qui a été fait

- **Demande** : « Oui, bascule » (21/12).
- **Fait** : demande de fusion n° 62, vérification automatique au vert (tests et construction chez GitHub) ; source Pages sur « GitHub Actions » ; fusion (`main` = `56c8f04`) ; publication automatique en 2 minutes ; 55 fichiers sur 56 identiques (le 56e : `.DS_Store` du Mac).
- **En ligne** : connexion, commentaires, envies, votes, Mes séjours, profil, idées, lien de lecture sans écart ; Lighthouse téléphone : connexion 84 (avant 81), démo 75 (avant 74) ; accessibilité, bonnes pratiques, référencement 100. **Mais la carte de la démo ne s'affichait plus.**
- **Cause** : Vite avait remplacé l'import de MapLibre de `js/carte.js` (chemin variable) par un aiguillage vers une liste vide ; mes parcours sur la version construite ne vérifiaient pas l'affichage de la carte.
- **Retour en arrière** : source remise sur `main` (« legacy »), puis publication demandée (changer la source ne republie pas) ; site tel quel de nouveau servi, carte revenue (14/14) ; environ 15 minutes de carte cassée.
- **Corrigé** (branche) : `/* @vite-ignore */` sur l'import ; la construction s'arrête si un tel aiguillage apparaît ; `.DS_Store` exclu ; carte vérifiée sur la version construite en local avec les vraies cartes (14/14) ; parcours de la carte sur les deux versions ; 970 tests. Guide complété.
- **Reste** : refaire la bascule, avec l'accord de Mohamed.
- **Tests** : `npm test` 970 sur 970. **Versions** : `app.js?v=286`, `app.css?v=286`, service worker `v346`.

### PROCHAINE ÉTAPE

Demander à Mohamed son accord pour refaire la bascule.

En attente de Mohamed : voir `NOTES_PROJET.md`, section 9.

## 21/12/2026 (Vite, étape 2 préparée) — Publication de la version construite préparée (GitHub Actions) ; passage et retour en arrière essayés ; rien de basculé

**Branche :** `phase-2-securite`. **Outil :** Claude Code (appli de bureau Claude). Commit envoyé sur la branche.

### Ce qui a été fait

- **Demande** : « Oui, prépare-la » (21/12).
- **Lu** (lecture seule) : GitHub Pages publie aujourd'hui `main` tel quel (mode « legacy ») ; Actions permis ; environnement `github-pages` présent.
- **`.github/workflows/publier.yml`** : demande de fusion vers `main` → `npm ci`, tests, construction (rien publié) ; fusion dans `main` → la même chose puis publication de `dist/` (`deploy-pages`), droits de Pages limités à cette étape. Test `tests/publication.test.mjs`. Aucun test ne dépend du Mac.
- **Essayé** (même adresse, comptes inventés, vrai service worker) : **passage** de l'ancienne version à la construite : toujours connectée, même séjour, nouveau service worker, ancien cache effacé ; **retour en arrière** : pareil dans l'autre sens.
- **Guide** : `docs/PUBLIER-LA-VERSION-CONSTRUITE.md` (étapes, commande de bascule `build_type=workflow`, commande de retour).
- **Reste** : avec l'accord de Mohamed, demande de fusion (vérification automatique au vert), bascule du réglage Pages, fusion, vérifications.
- **Tests** : `npm test` 969 sur 969. **Versions** : `app.js?v=285`, `app.css?v=285`, service worker `v345`.

### PROCHAINE ÉTAPE

Demander à Mohamed son accord pour la bascule.

En attente de Mohamed : voir `NOTES_PROJET.md`, section 9.

## 21/12/2026 (Vite, étape 1) — Vite : version construite du site (dist/), vérifiée par tous les parcours ; site publié inchangé

**Branche :** `phase-2-securite`. **Outil :** Claude Code (appli de bureau Claude). Commit envoyé sur la branche.

### Ce qui a été fait

- **Demande** : « Passage à Vite », puis « Oui, commence » (21/12). Étape 1 seulement : rien ne change en ligne (GitHub publie toujours `main` tel quel).
- **Installé** : Vite 8.4.5 (outil de travail, version exacte ; 34 Mo). Pas vite-plugin-pwa : un petit module maison fabrique la liste du service worker.
- **`vite.config.mjs`** : `npm run build` → `dist/` ; index et confidentialité fondus et compressés (`assets/`, noms à empreinte) ; Lightning CSS pour fondre les `@import … layer()` de `css/app.css` (ordre des couches vérifié) ; « ?v= » des @import retirés dans la construction seulement ; recopiés tels quels : Firebase et MapLibre de `vendor/`, la licence de Font Awesome (et sa mention remise en tête des styles), `images/`, `manifest.json` (gardé à la racine), les deux scripts classiques, `sw.js` avec une liste hors ligne refaite (ce qui existe tel quel + `assets/`) et un numéro de cache à empreinte. `npm run dev` : le site tel quel sur localhost:8000, sans erreur.
- **Serveur de test** : option `--construit` (sert `dist/`, le faux Firebase et les données inventées restant dans le dépôt).
- **Essais** : 966 tests (dont `tests/construction.test.mjs`) ; **les 21 parcours sur la version construite** sans écart (hors ligne avec le service worker généré, lecteur, lien, rappels, glisser, axe 0 défaut) ; vérifié qu'ils ont bien tourné sur `dist/`.
- **Rapidité** (Lighthouse téléphone, en local sans compression) : connexion 62 → 65 (interactif 12,3 s → 8,7 s), démo 64 → 70 (12,6 s → 8,1 s) ; JavaScript 916 → 457 Ko. Fiche : `docs/mesures/2026-12-21-accessibilite-rapidite.md`.
- **Reste (étape 2, accord de Mohamed)** : publier la version construite (GitHub Actions et réglage Pages).
- **Tests** : `npm test` 966 sur 966. **Versions** : `app.js?v=285`, `app.css?v=285`, service worker `v345`.

### PROCHAINE ÉTAPE

Demander à Mohamed s'il veut préparer l'étape 2 (bascule de la publication).

En attente de Mohamed : voir `NOTES_PROJET.md`, section 9.

## 21/12/2026 (Version 285 en ligne) — Corrections d'accessibilité (0 défaut axe) mises en ligne avec l'accord de Mohamed

**Branche :** `phase-2-securite`. **Outil :** Claude Code (appli de bureau Claude). Commit envoyé sur la branche.

### Ce qui a été fait

- **Demande** : « Oui, mets en ligne » (21/12).
- **Avant** : 962 tests ; base simulée 175/175 (deux modes) ; axe 0 défaut (390 et 1280 px, clair et sombre) ; règles et relais inchangés.
- **Publié** : demande de fusion n° 61, fusionnée ; `main` = `df884bb`, `?v=285`. Avec elle (sans effet sur le site) : `firestore.indexes.json` et `firebase.json`.
- **Après** : 10 fichiers sur 10 identiques en ligne ; sur le vrai site : connexion, carte, envies, Mes séjours, profil, lien inconnu sans écart ; Lighthouse sur la démo en ligne (téléphone et ordinateur) : accessibilité 100, bonnes pratiques 100, référencement 100.
- **Tests** : `npm test` 962 sur 962. **Versions** : `app.js?v=285`, `app.css?v=285`, service worker `v345`.

### PROCHAINE ÉTAPE

Demander à Mohamed la prochaine étape.

En attente de Mohamed : voir `NOTES_PROJET.md`, section 9.

## 21/12/2026 (Défauts axe corrigés) — Les 3 défauts trouvés par axe corrigés : nouvelle mesure, 0 défaut ; pas encore en ligne

**Branche :** `phase-2-securite`. **Outil :** Claude Code (appli de bureau Claude). Commit envoyé sur la branche.

### Ce qui a été fait

- **Demande** : « Oui, corrige » (21/12).
- **Corrigé** : noms des boutons « Lecture seule » / « Autoriser à modifier » (membres) et « Auto » (mode d'affichage) qui commencent par leur texte visible (WCAG 2.5.3) ; « Choisis ta journée » en titre de niveau 2, même apparence ; lien « Aller au contenu » dans une zone de navigation « Accès rapide », toujours en premier.
- **Essais** : 962 tests (dont `tests/accessibilite-axe.test.mjs`) ; nouvelle mesure axe : 0 défaut (390 et 1280 px, clair et sombre) ; parcours lecteur, appli, envies, barre, aujourd'hui, accueil sans écart.
- **Tests** : `npm test` 962 sur 962. **Versions** : `app.js?v=285`, `app.css?v=285`, service worker `v345`.

### PROCHAINE ÉTAPE

Demander à Mohamed s'il veut la mise en ligne.

En attente de Mohamed : voir `NOTES_PROJET.md`, section 9.

## 21/12/2026 (Mesure accessibilité) — Mesure de l'accessibilité et de la rapidité (Lighthouse, axe) : accessibilité 100, trois petits défauts axe

**Branche :** `phase-2-securite`. **Outil :** Claude Code (appli de bureau Claude). Commit envoyé sur la branche.

### Ce qui a été fait

- **Demande** : « Mesure accessibilité », puis « Oui, télécharge » (21/12). Lighthouse 13.9.1 et axe-core 4.14.1 téléchargés depuis npm dans un dossier de travail hors du projet (93 Mo, sans script d'installation).
- **Lighthouse, site en ligne** : connexion et démo, téléphone et ordinateur : accessibilité 100, bonnes pratiques 100, référencement 100 ; rapidité 74 à 99 (frein : JavaScript non compressé, réglé plus tard par Vite).
- **axe, écrans connectés** (serveur de test, 390 et 1280 px, clair et sombre) : aucun défaut de contraste ; 3 défauts : nom de deux boutons des Réglages sans le texte visible (« Lecture seule », « Auto ») — sérieux ; titre « Choisis ta journée » en niveau 3 après un niveau 1 — modéré ; lien « Aller au contenu » hors des zones de la page — modéré.
- **Fiche** : `docs/mesures/2026-12-21-accessibilite-rapidite.md`.
- **Tests** : `npm test` 959 sur 959. **Versions** : `app.js?v=284`, `app.css?v=284`, service worker `v344`.

### PROCHAINE ÉTAPE

Proposer à Mohamed de corriger les 3 défauts.

En attente de Mohamed : voir `NOTES_PROJET.md`, section 9.

## 21/12/2026 (Index Firestore) — Index Firestore versionné : `firestore.indexes.json` déclaré dans `firebase.json`, avec l'accord de Mohamed ; rien n'a changé en ligne

**Branche :** `phase-2-securite`. **Outil :** Claude Code (appli de bureau Claude). Commit envoyé sur la branche.

### Ce qui a été fait

- **Demande** : « Index Firestore », puis « Oui, garde-le » (21/12).
- **Lu en ligne** (`firebase firestore:indexes`, lecture seule) : aucun index composé ; un réglage de champ : `members.uid`, dont l'index « groupe de collections » qui sert à retrouver tous les séjours d'un compte (`collectionGroup('members')`, `uid ==`).
- **Fait** : `firestore.indexes.json`, copie exacte (comparée : identique) ; `firebase.json` déclare `"indexes": "firestore.indexes.json"` ; test `tests/index-firestore.test.mjs`.
- **Essais** : 959 tests ; base simulée 175/175 (deux modes) ; répétition à blanc de la publication des index (`--dry-run`) sans remarque. Rien publié : le fichier est identique à ce qui existe.
- **À quoi ça sert** : recréer l'index à l'identique en une commande (`firebase deploy --only firestore:indexes`) s'il disparaissait.
- **Tests** : `npm test` 959 sur 959. **Versions** : `app.js?v=284`, `app.css?v=284`, service worker `v344`.

### PROCHAINE ÉTAPE

Demander à Mohamed la prochaine étape.

En attente de Mohamed : voir `NOTES_PROJET.md`, section 9.

## 21/12/2026 (Clé Firebase restreinte) — Clé Firebase du site restreinte aux sites du projet, avec l'accord de Mohamed

**Branche :** `phase-2-securite`. **Outil :** Claude Code (appli de bureau Claude). Commit envoyé sur la branche.

### Ce qui a été fait

- **Demande** : « Clé Firebase restreinte », puis « Oui, restreins » (21/12).
- **Avant** (lu, sans rien changer) : clé « Browser key (auto created by Firebase) » limitée à 27 services Firebase, mais acceptée depuis **n'importe quel site** (essai depuis `pirate.example` : 200).
- **Fait** (outil Firebase du Mac déjà connecté, API officielle des clés Google ; aucune valeur de clé affichée ; réglage d'avant gardé dans `~/Documents/Moi/ProjetBTS/cle-firebase-reglage-avant.json`) : sites autorisés `https://getready-app.github.io/*`, `https://getready-77e40.firebaseapp.com/*` (liens de confirmation), `http://localhost:8000/*`, `http://127.0.0.1:8000/*`, `http://localhost:5500/*`, `http://127.0.0.1:5500/*` ; 27 services inchangés ; valeur de la clé inchangée.
- **Écart corrigé** : le premier réglage (`localhost:*`, `127.0.0.1:*`) refusait le Mac (Google n'accepte pas l'étoile à la place du port) : remplacé par les ports utilisés, plus restrictif, même but.
- **Vérifié** (après 30 s) : acceptés : le site, la page des liens de confirmation, localhost:8000, 127.0.0.1:8000, localhost:5500 ; refusés (403) : localhost:9999, `pirate.example`, `getready-app.github.io.pirate.example`. Site en ligne : connexion, lien de lecture (vrai Firebase), carte, Mes séjours sans écart.
- **Revenir en arrière** : remettre le réglage d'avant (sans liste de sites).
- **Tests** : `npm test` 957 sur 957. **Versions** : `app.js?v=284`, `app.css?v=284`, service worker `v344`.

### PROCHAINE ÉTAPE

Demander à Mohamed la prochaine étape.

En attente de Mohamed : voir `NOTES_PROJET.md`, section 9.

## 21/12/2026 (Version 284 en ligne) — « Glisser plus facile » (barre des journées en bas) mis en ligne avec l'accord de Mohamed

**Branche :** `phase-2-securite`. **Outil :** Claude Code (appli de bureau Claude). Commit envoyé sur la branche.

### Ce qui a été fait

- **Demande** : « Oui, mets en ligne » (21/12).
- **Avant** : 957 tests ; base simulée 175/175 (deux modes) ; parcours de la barre 40/40 et envies 78/78 ; règles et relais inchangés.
- **Publié** : demande de fusion n° 60, fusionnée ; `main` = `a28417d`, `?v=284`.
- **Après** : 10 fichiers sur 10 identiques en ligne ; sur le vrai site : connexion, carte, envies, commentaires, votes, Mes séjours, profil, idées et lien inconnu, sans écart.
- **Pas vérifié** : la barre sur un vrai téléphone (essayée au doigt sur Android simulé).
- **Tests** : `npm test` 957 sur 957. **Versions** : `app.js?v=284`, `app.css?v=284`, service worker `v344`.

### PROCHAINE ÉTAPE

Demander à Mohamed la prochaine étape.

En attente de Mohamed : voir `NOTES_PROJET.md`, section 9.

## 21/12/2026 (Glisser plus facile) — Glisser une envie ou une activité : barre des journées en bas de l'écran pendant le geste ; pas encore en ligne

**Branche :** `phase-2-securite`. **Outil :** Claude Code (appli de bureau Claude). Commit envoyé sur la branche.

### Ce qui a été fait

- **Demande** : « Oui, améliore-le » (21/12), après l'essai Android (sur un petit écran, les journées arrivaient au ras de la barre d'adresse).
- **Quoi** (`js/deplacement.js`) : dès que le glisser commence, une barre « Lâche sur une journée » apparaît en bas, au-dessus du menu (près du pouce), avec les mêmes journées que les cartes visées (envie : toutes ; activité : toutes sauf celle affichée) ; la journée sous le doigt s'allume ; lâcher dessus fait la même chose que sur la carte du haut ; la barre disparaît à la fin. Ordinateur : centrée sous le contenu. Clavier et lecteur d'écran : « Placer » et « Déplacer », inchangés (barre cachée pour eux).
- **Essais** : 957 tests ; parcours `glisser-barre` 40/40 (320, 390 sombre, 820, 1280 sombre : envie placée, activité déplacée, barre au-dessus du menu, journées de 44 px au moins, rien ne dépasse) ; 9 parcours liés sans écart ; **Android simulé, vrai geste du doigt** : barre apparue, « jeu. 21 janv. » allumée, envie placée, « Placée au … ».
- **Remarque** : Chrome Android a montré ses écrans sur la publicité ; refusé (« No thanks »), puis « Got it ».
- **Tests** : `npm test` 957 sur 957. **Versions** : `app.js?v=284`, `app.css?v=284`, service worker `v344`.

### PROCHAINE ÉTAPE

Demander à Mohamed s'il veut la mise en ligne.

En attente de Mohamed : voir `NOTES_PROJET.md`, section 9.

## 21/12/2026 (Essai sur Android) — Essai dans le vrai Chrome d'Android (téléphone simulé) : pages, glisser au doigt, mode avion, installable, et première vraie notification de bout en bout

**Branche :** `phase-2-securite`. **Outil :** Claude Code (appli de bureau Claude). Commit envoyé sur la branche.

### Ce qui a été fait

- **Demande** : « Essai sur Android », puis « Oui, installe » (outils Android de Google, licence acceptée avec son accord) et « Oui, accepte » (conditions de Chrome, sans compte Google ; notifications de Chrome autorisées pour l'essai) (21/12).
- **Installé** : outils Android de Google par Homebrew (`/opt/homebrew/share/android-commandlinetools`, 3,6 Go) et téléphone simulé `getready-pixel` (Pixel 7, Android 15 avec services Google, `~/.android/avd`, 1,8 Go). Supprimables : `brew uninstall --cask android-commandlinetools`, puis effacer ces deux dossiers.
- **Serveur de test** (localhost:8010, comptes inventés, vrai sw.js) : connexion de Léa ; accueil, itinéraire, préparatifs, budget, carnet, réglages sans rien qui dépasse ; installable (manifeste lu, aucune erreur) ; service worker actif ; **mode avion** : appli rouverte avec le séjour gardé sur le téléphone.
- **Glisser au doigt** (vrais gestes Android) : l'envie suit le doigt ; près du haut, la page défile jusqu'aux journées ; posée sur « jeu. 21 janv. » : devenue une activité, « Placée au jeu. 21 janv. ». **À améliorer** : sur ce format, la rangée des journées arrive au ras de la barre d'adresse pendant le glisser ; le geste marche mais demande de la précision (le bouton « Placer » reste simple).
- **Vraie notification de bout en bout** (site servi au port 8000, sans compte ; le serveur de test refuse ce port pour que les données inventées n'atteignent jamais le relais) : autorisation accordée, abonnement auprès de Google (FCM) avec la vraie clé du relais, inscription à un canal d'essai du vrai relais, message envoyé par le relais (« sent: 1 ») ; Android a affiché « Essai GetReady — Léa a ajouté une envie : Phare (essai) » avec l'icône de GetReady. Ménage : appareil d'essai oublié par le relais, téléphone désabonné.
- **Pas vérifié** : un vrai téléphone Android ; un rappel à 9 h (tâche programmée) arrivé sur un téléphone.
- **Tests** : `npm test` 956 sur 956. **Versions** : `app.js?v=282`, `app.css?v=282`, service worker `v342`.

### PROCHAINE ÉTAPE

Demander à Mohamed la prochaine étape. Proposition : rendre le glisser plus facile sur petit écran.

En attente de Mohamed : voir `NOTES_PROJET.md`, section 9.

## 21/12/2026 (Version 282 en ligne) — « Activité du groupe » mise en ligne avec l'accord de Mohamed

**Branche :** `phase-2-securite`. **Outil :** Claude Code (appli de bureau Claude). Commit envoyé sur la branche.

### Ce qui a été fait

- **Demande** : « Oui, mets en ligne » (21/12), après la mise à jour du relais.
- **Avant** : 956 tests ; base simulée 175/175 (deux modes) ; parcours du groupe 26/26 et rappels 64/64 ; règles en ligne inchangées (n° 4).
- **Publié** : demande de fusion n° 59, fusionnée ; `main` = `0cba65f`, `?v=282`.
- **Après** : 12 fichiers sur 12 identiques en ligne ; sur le vrai site : connexion, carte, commentaires, envies, votes, Mes séjours, profil, idées et lien inconnu, sans écart.
- **Pas vérifié** : un vrai message entre deux vrais téléphones (deux comptes membres du même séjour, notifications activées sur chacun).
- **Tests** : `npm test` 956 sur 956. **Versions** : `app.js?v=282`, `app.css?v=282`, service worker `v342`.

### PROCHAINE ÉTAPE

Demander à Mohamed la prochaine étape. Propositions : son essai réel sur deux téléphones, ou la suite de la feuille de route.

En attente de Mohamed : voir `NOTES_PROJET.md`, section 9.

## 21/12/2026 (Relais du groupe en service) — Relais Cloudflare mis à jour pour l'activité du groupe, avec l'accord de Mohamed ; le site n'est pas encore en ligne

**Branche :** `phase-2-securite`. **Outil :** Claude Code (appli de bureau Claude). Commit envoyé sur la branche.

### Ce qui a été fait

- **Demande** : « Oui, le relais » (21/12).
- **Publié** : `wrangler deploy` (mêmes clés), tâche `*/15` toujours en place ; 36 tests du relais avant.
- **Vérifié en ligne** : préflight 204, autre site 403, vol mal formé 400 (aucune recherche décomptée), lien non Google 400, rappels mal formés 400 ; appareil d'essai : rappels (200), canal d'essai (200, `group: true`), message de groupe (200, envoyé à 0 : celui qui prévient est exclu), message mal formé 400, oubli (200).
- **Constaté** : juste après la publication, l'objet des rappels a gardé l'ancien code environ une minute (première vérification : 502 sur le message de groupe) ; une minute plus tard, tout a répondu.
- **Compatibilité** : le site en ligne (version 280) n'envoie pas de canal ; le relais l'accepte comme avant.
- **Tests** : `npm test` 956 sur 956. **Versions** : `app.js?v=282`, `app.css?v=282`, service worker `v342`.

### PROCHAINE ÉTAPE

Demander à Mohamed s'il veut mettre le site en ligne (activité du groupe).

En attente de Mohamed : voir `NOTES_PROJET.md`, section 9.

## 21/12/2026 (Activité du groupe) — Notifications de l'activité du groupe (vote, commentaire sans son texte, envie, activité au planning) par un canal du groupe ; relais et site pas encore à jour

**Branche :** `phase-2-securite`. **Outil :** Claude Code (appli de bureau Claude). Commit envoyé sur la branche.

### Ce qui a été fait

- **Demande** : « Activité du groupe » (21/12). Choix de Mohamed : vote, commentaire, envie, activité ajoutée au planning ; pour un commentaire, jamais le texte. Pas en service, pas en ligne.
- **Relais** (`flight-api/src/rappels.js`, `index.js`) : chaque appareil inscrit garde, par séjour, l'empreinte du code du canal (jamais le code) ; `notify` envoie tout de suite aux autres appareils du canal (jamais celui qui prévient), sans rien garder ; 60 messages par jour et par groupe ; mal formé : 400.
- **Appli** : `groupEvents` repère ce qui vient d'être ajouté sur l'appareil (une version reçue d'ailleurs, une modification, un déplacement ou plus de 3 ajouts d'un coup ne préviennent personne) ; phrase « Léa a ajouté une envie : Phare », « Léa a commenté « Kayak » » ; case « Aussi l'activité du groupe » (cochée d'office) ; code `canalNotif` créé par la première personne inscrite qui peut modifier, changé quand l'organisateur retire quelqu'un, même code gardé si deux le créent en même temps ; jamais dans un lien de lecture ; jamais par un lecteur.
- **Confidentialité** : bloc Réglages et page complétés. Décision : `docs/decisions/0006-rappels-telephone.md` (2e partie).
- **Essais** : tests du relais 9/9 (dont 2 du groupe), tests de l'appli ; parcours `push-groupe` 26/26 (envie, vote, commentaire sans texte, activité, version reçue, gros ajout, modification, case décochée).
- **Pas vérifié** : un vrai envoi entre deux vrais téléphones (relais et site pas encore à jour).
- **Tests** : `npm test` 956 sur 956. **Versions** : `app.js?v=282`, `app.css?v=282`, service worker `v342`.

### PROCHAINE ÉTAPE

Demander à Mohamed son accord pour mettre à jour le relais, puis pour mettre le site en ligne.

En attente de Mohamed : voir `NOTES_PROJET.md`, section 9.

## 21/12/2026 (Version 280 en ligne) — « Rappels du séjour sur le téléphone » mis en ligne avec l'accord de Mohamed

**Branche :** `phase-2-securite`. **Outil :** Claude Code (appli de bureau Claude). Commit envoyé sur la branche.

### Ce qui a été fait

- **Demande** : « Oui, mets en ligne » (21/12), après la mise à jour du relais.
- **Avant** : 951 tests ; base simulée 175/175 (deux modes) ; parcours des rappels 64/64 et hors ligne 26/26 ; règles en ligne inchangées (n° 4).
- **Publié** : demande de fusion n° 58, fusionnée ; `main` = `44dca46`, `?v=280`.
- **Après** : 12 fichiers sur 12 identiques en ligne (dont `sw.js` et la clé publique) ; sur le vrai site : connexion, carte, commentaires, envies, votes, Mes séjours, profil, idées et lien inconnu, sans écart.
- **Pas vérifié** : un vrai rappel reçu sur un vrai téléphone (à faire par Mohamed : Réglages, « Recevoir les rappels sur cet appareil » ; sur iPhone, d'abord l'écran d'accueil).
- **Tests** : `npm test` 951 sur 951. **Versions** : `app.js?v=280`, `app.css?v=280`, service worker `v340`.

### PROCHAINE ÉTAPE

Demander à Mohamed la prochaine étape. Propositions : notifications de l'activité du groupe (2e partie), ou son propre essai sur son téléphone.

En attente de Mohamed : voir `NOTES_PROJET.md`, section 9.

## 21/12/2026 (Relais des rappels en service) — Relais Cloudflare mis à jour avec l'accord de Mohamed : clés des rappels créées, envoi toutes les 15 minutes ; le site n'est pas encore en ligne

**Branche :** `phase-2-securite`. **Outil :** Claude Code (appli de bureau Claude). Commit envoyé sur la branche.

### Ce qui a été fait

- **Demande** : « Oui, mets le relais à jour » (21/12).
- **Clés** : paire P-256 créée sur le Mac ; clé privée envoyée directement à Cloudflare par l'entrée standard de `wrangler secret put VAPID_PRIVATE_KEY` (« Success! »), jamais affichée ni écrite ; clé publique écrite dans `flight-api/wrangler.toml` et `js/flight-api-config.js` (identiques).
- **Publié** : `wrangler deploy` (outil déjà sur le Mac, 4.157.0, connecté) : objets FLIGHT_QUOTA et PUSH_REMINDERS, `schedule: */15 * * * *`.
- **Vérifié en ligne** : préflight 204 ; autre site 403 ; vol mal formé 400 (avant le compteur, aucune recherche décomptée) ; lien qui n'est pas Google Maps 400 ; rappels mal formés 400 ; appareil d'essai enregistré (200) puis oublié (200).
- **Tâche programmée vue** dans le journal du relais (`wrangler tail`) le 21/12 à 11 h 30 (heure de Paris) : « Ok », `{"sent":0,"late":0,"failed":0,"forgotten":0}` (aucun téléphone inscrit).
- **Revenir en arrière** : `wrangler rollback`.
- **Pas vérifié** : un vrai envoi sur un vrai téléphone (le site qui active les rappels n'est pas en ligne).
- **Tests** : `npm test` 951 sur 951. **Versions** : `app.js?v=280`, `app.css?v=280`, service worker `v340`.

### PROCHAINE ÉTAPE

Demander à Mohamed s'il veut mettre le site en ligne (rappels sur le téléphone).

En attente de Mohamed : voir `NOTES_PROJET.md`, section 9.

## 21/12/2026 (Rappels sur le téléphone) — Rappels du séjour sur le téléphone, même appli fermée : relais Cloudflare (chiffrement RFC 8291, tâche toutes les 15 minutes), bloc Réglages ; pas encore en service

**Branche :** `phase-2-securite`. **Outil :** Claude Code (appli de bureau Claude). Commit envoyé sur la branche.

### Ce qui a été fait

- **Demande** : « Notifications » (21/12). Choix de Mohamed : rappels du séjour et activité du groupe, rappels d'abord. Pas en service, pas en ligne.
- **Relais** (`flight-api/`) : `src/webpush.js` (chiffrement RFC 8291 et signature VAPID RFC 8292, WebCrypto, sans bibliothèque ; identique à l'exemple officiel de la RFC 8291) ; `src/rappels.js` (objet durable : adresse d'envoi, empreinte du séjour, heure, titre et phrase ; envoi toutes les 15 minutes puis effacement ; seulement les services d'envoi des navigateurs ; limites) ; `/api/reminders` ; `wrangler.toml` : objet `PUSH_REMINDERS` (migration v2), tâche `*/15`, clé publique vide (à créer), clé privée en secret.
- **Appli** : `js/notifications.js` calcule les rappels (3 jours avant et veille du départ, veille d'un vol, une semaine avant une réservation à faire, à 9 h) avec les mêmes données que « À ne pas oublier » ; bloc « Rappels sur cet appareil » dans Réglages (accord, 3 prochains rappels, arrêter, conseils iPhone) ; mise à jour après chaque modification, seulement si les rappels ont changé ; oubli à l'arrêt, à la déconnexion et au changement de compte ; jamais en démo ni par lien. `sw.js` montre le rappel et rouvre l'appli.
- **Confidentialité** : rubrique « Les rappels sur ton téléphone ». Décision : `docs/decisions/0006-rappels-telephone.md`. Guide : `docs/METTRE-EN-SERVICE-LES-RAPPELS.md`.
- **Essais** : 951 tests ; parcours `push` 64/64 (320, 390 sombre, 820, 1280 sombre ; abonnement du navigateur et relais simulés) ; répétition à blanc de la mise à jour du relais (outil Cloudflare déjà sur le Mac, connecté).
- **Pas vérifié** : un vrai envoi (relais pas mis à jour, clés pas créées) ; un vrai téléphone.
- **Tests** : `npm test` 951 sur 951. **Versions** : `app.js?v=279`, `app.css?v=279`, service worker `v339`.

### PROCHAINE ÉTAPE

Demander à Mohamed son accord pour créer les clés et mettre à jour le relais, puis pour mettre le site en ligne.

En attente de Mohamed : voir `NOTES_PROJET.md`, section 9.

## 21/12/2026 (Version 276 en ligne) — « Lien de lecture sans compte » mis en ligne avec l'accord de Mohamed

**Branche :** `phase-2-securite`. **Outil :** Claude Code (appli de bureau Claude). Commit envoyé sur la branche.

### Ce qui a été fait

- **Demande** : « Oui, mets en ligne » (21/12), après la publication des règles n° 4.
- **Avant** : règles en ligne relues, identiques à `firestore.rules` ; 932 tests ; base simulée 175/175 (deux modes) ; parcours du lien 132/132 et lecteur 120/120.
- **Publié** : demande de fusion n° 57, fusionnée ; `main` = `d65f3ef`, `?v=276`.
- **Après** : 12 fichiers sur 12 identiques en ligne ; sur le vrai site : connexion, carte, commentaires, envies, votes, Mes séjours, profil et idées en démo, sans écart ; un lien inconnu, sur le vrai Firebase : « Ce lien ne montre plus rien », sans écran de connexion, rien gardé.
- **Pas vérifié** : un vrai lien créé en ligne avec un vrai compte (il n'y en a plus) ; un vrai téléphone.
- **Tests** : `npm test` 932 sur 932. **Versions** : `app.js?v=276`, `app.css?v=276`, service worker `v336`.

### PROCHAINE ÉTAPE

Demander à Mohamed la prochaine étape. Propositions : notifications avec consentement, ou son propre essai (créer un compte, un séjour, un lien, l'ouvrir sur son téléphone).

En attente de Mohamed : voir `NOTES_PROJET.md`, section 9.

## 21/12/2026 (Règles n° 4 publiées) — Règles Firebase n° 4 (lien de lecture sans compte) publiées avec l'accord de Mohamed ; le site n'est pas encore en ligne

**Branche :** `phase-2-securite`. **Outil :** Claude Code (appli de bureau Claude). Commit envoyé sur la branche.

### Ce qui a été fait

- **Demande** : « Oui, publie les règles » (21/12).
- **Avant** : règles en ligne lues et gardées dans `~/Documents/Moi/ProjetBTS/regles-firebase-avant.txt` (hors du dépôt) : identiques aux règles n° 3.
- **Publié** : avec l'outil Firebase du Mac, déjà connecté (aucune connexion faite à sa place, aucune clé affichée) : fichier vérifié sans erreur, mis en service (21/12, 09 h 23 UTC). Règles en ligne relues : identiques à `firestore.rules`.
- **Après** : site en ligne (version 271) : connexion, carte, Mes séjours et commentaires en démo, sans écart. Sur le vrai Firebase, sans compte : un lien inconnu et la liste des liens sont refusés (403).
- **Pas vérifié** : un vrai lien créé en ligne (le site qui le crée n'est pas encore en ligne). Retour en arrière : règles n° 3 (`docs/firebase/regles-n3-publiees-2026-12-21.rules`).
- **Tests** : `npm test` 932 sur 932. **Versions** : `app.js?v=276`, `app.css?v=276`, service worker `v336`.

### PROCHAINE ÉTAPE

Demander à Mohamed s'il veut mettre le site en ligne (lien de lecture).

En attente de Mohamed : voir `NOTES_PROJET.md`, section 9.

## 21/12/2026 (Lien de lecture sans compte) — Lien de lecture sans compte : copie choisie, mise à jour automatique, valable jusqu'à 30 jours après le séjour ; règles n° 4 prêtes, pas publiées

**Branche :** `phase-2-securite`. **Outil :** Claude Code (appli de bureau Claude). Commit envoyé sur la branche.

### Ce qui a été fait

- **Demande** : « Lien sans compte » (21/12). Choix de Mohamed : itinéraire et carte, vols et trajets, préparatifs, budget ; jusqu'à 30 jours après la fin du séjour ; mise à jour automatique. Pas en ligne.
- **Règles n° 4** (`firestore.rules`) : collection `readLinks` ; lecture sans compte avec le jeton exact et avant la fin, jamais de liste ; seules les parties choisies acceptées ; créée et coupée par l'organisateur, mise à jour par qui peut modifier (jamais un lecteur). Les n° 3 sont gardées (`docs/firebase/regles-n3-publiees-2026-12-21.rules`) ; un test vérifie que le n° 4 n'ajoute que le bloc du lien.
- **Appli** : Réglages, « Lien de lecture sans compte » : créer, copier, couper (avec question). La copie (`js/lien-lecture.js`) retire aussi PNR, places et notes. Elle suit chaque enregistrement réussi, sans jamais recréer un lien coupé ; supprimée avec le séjour. Page `?lien=…` : sans compte, en lecture seule, rien gardé ni envoyé, ni Réglages ni Mes séjours ; messages « Ce lien ne montre plus rien » et « Impossible d'ouvrir le séjour pour le moment ».
- **Confidentialité** : rubrique « Le lien de lecture ». Décision : `docs/decisions/0005-lien-de-lecture.md`.
- **Corrigé pendant les essais** : le nom du séjour disparaissait de la barre du haut (ordinateur) sur la page du lien ; une panne du service aurait affiché « lien coupé ».
- **Essais** : 932 tests ; base simulée 175/175 (deux modes, 5 nouveaux essais) ; le site en ligne (version 271) avec les règles n° 4 : 170/170 ; parcours du lien 132/132 (320, 390 sombre, 820, 1280 sombre).
- **Pas vérifié** : sur un vrai téléphone ; avec les vraies règles en ligne (pas publiées).
- **Tests** : `npm test` 932 sur 932. **Versions** : `app.js?v=276`, `app.css?v=276`, service worker `v336`.

### PROCHAINE ÉTAPE

Demander à Mohamed son accord pour publier les règles n° 4, puis pour mettre le site en ligne.

En attente de Mohamed : voir `NOTES_PROJET.md`, section 9.

## 21/12/2026 (Version 271 en ligne) — « Rôle lecteur » mis en ligne avec l'accord de Mohamed

**Branche :** `phase-2-securite`. **Outil :** Claude Code (appli de bureau Claude). Commit envoyé sur la branche.

### Ce qui a été fait

- **Demande** : « Oui, mets en ligne » (21/12), après la publication des règles n° 3.
- **Avant** : règles en ligne relues, identiques à `firestore.rules` ; 925 tests ; base simulée 170/170 (deux modes) ; parcours lecteur 120/120 et commentaires 100/100.
- **Publié** : demande de fusion n° 56, fusionnée ; `main` = `f1ff0e3`, `?v=271`.
- **Après** : 11 fichiers sur 11 identiques en ligne ; sur le vrai site : connexion, carte, commentaires, envies, votes, Mes séjours, profil et idées en démo, sans écart.
- **Pas vérifié** : le rôle lecteur avec de vrais comptes sur le site en ligne (il n'y en a plus) ; un vrai téléphone.
- **Tests** : `npm test` 925 sur 925. **Versions** : `app.js?v=271`, `app.css?v=271`, service worker `v331`.

### PROCHAINE ÉTAPE

Demander à Mohamed la prochaine étape. Propositions : lien de partage sans compte (partie 2), ou notifications avec consentement.

En attente de Mohamed : voir `NOTES_PROJET.md`, section 9.

## 21/12/2026 (Règles n° 3 publiées) — Règles Firebase n° 3 (rôle lecteur) publiées avec l'accord de Mohamed ; le site n'est pas encore en ligne

**Branche :** `phase-2-securite`. **Outil :** Claude Code (appli de bureau Claude). Commit envoyé sur la branche.

### Ce qui a été fait

- **Demande** : « Oui, publie les règles » (21/12).
- **Comment** : l'extension Chrome ne répondait pas ; l'outil Firebase du Mac, déjà connecté au compte de Mohamed, a servi (aucune connexion faite à sa place, aucune clé affichée).
- **Avant** : règles en ligne lues et gardées dans `~/Documents/Moi/ProjetBTS/regles-firebase-avant.txt` (hors du dépôt) : identiques aux règles n° 2 (publiées le 20/12 à 12 h 31 UTC).
- **Publié** : `firebase deploy --only firestore:rules` : fichier vérifié sans erreur, puis mis en service (21/12, 03 h 04 UTC). Règles en ligne relues : identiques à `firestore.rules`.
- **Après** : site en ligne (version 268) : page de connexion, carte, Mes séjours et commentaires en démo, sans écart. Le code du site en ligne avait été essayé avec ces règles : 163/163.
- **Pas vérifié** : avec un vrai compte sur le site en ligne (il n'y en a plus). Retour en arrière possible : règles n° 2 (`docs/firebase/regles-n2-publiees-2026-12-20.rules`).
- **Tests** : `npm test` 925 sur 925. **Versions** : `app.js?v=271`, `app.css?v=271`, service worker `v331`.

### PROCHAINE ÉTAPE

Demander à Mohamed s'il veut mettre le site en ligne (rôle lecteur).

En attente de Mohamed : voir `NOTES_PROJET.md`, section 9.

## 21/12/2026 (Rôle lecteur) — Rôle lecteur (partie 1) : inviter en « Seulement le voir », changer le rôle d'un membre, séjour en lecture seule ; règles n° 3 prêtes, pas publiées

**Branche :** `phase-2-securite`. **Outil :** Claude Code (appli de bureau Claude). Commit envoyé sur la branche.

### Ce qui a été fait

- **Demande** : « Rôle lecteur », puis « Oui, partie 1 » (21/12). La partie 2 (lien sans compte) viendra après. Pas en ligne.
- **Règles n° 3** (`firestore.rules`) : un lecteur lit, toute écriture refusée sauf sa marque « rangé » ; l'invitation fixe le rôle (sans rôle = « Peut modifier ») ; seul l'organisateur change un rôle, rien d'autre dans la fiche. Les n° 2 sont gardées (`docs/firebase/regles-n2-publiees-2026-12-20.rules`) ; un test vérifie que le n° 3 n'ajoute rien d'autre.
- **Appli** : invitation avec choix « Modifier le séjour » ou « Seulement le voir » ; dans « Personnes qui partagent ce séjour », rôle affiché et bouton « Lecture seule » / « Autoriser à modifier » ; pour un lecteur, bande « Lecture seule », tout ce qui modifie est caché et refusé (liste de ce qui est permis), rien n'est envoyé en ligne, commentaires lisibles sans écrire, « Partagé · lecture seule » dans Mes séjours ; rôle suivi en direct et gardé sur l'appareil pour le hors ligne.
- **Rangement d'un séjour** : la fiche relue est réécrite à l'identique sauf la marque et la date (ce qu'un lecteur a le droit d'écrire).
- **Corrigé pendant les essais** : bande sous le bouton Réglages sur téléphone ; adresse e-mail coupée en deux dans la liste des membres ; bande collée au bord sur tablette et ordinateur.
- **Essais** : 925 tests ; base simulée 170/170 dans les deux modes (7 nouveaux essais du lecteur) ; parcours lecteur 120/120 (320, 390 sombre, 820, 1280 sombre) ; 16 parcours d'avant sans écart ; **le site en ligne (version 268) avec les règles n° 3 : 163/163 dans les deux modes**.
- **Guide** : `docs/PUBLIER-LES-REGLES.md` réécrit pour les règles n° 3 (231 lignes, retour aux n° 2). Décision : `docs/decisions/0004-role-lecteur.md`.
- **Pas vérifié** : sur un vrai téléphone ; avec les vraies règles en ligne (pas publiées).
- **Tests** : `npm test` 925 sur 925. **Versions** : `app.js?v=271`, `app.css?v=271`, service worker `v331`.

### PROCHAINE ÉTAPE

Demander à Mohamed son accord pour publier les règles n° 3 (guide pas à pas), puis pour mettre le site en ligne.

En attente de Mohamed : voir `NOTES_PROJET.md`, section 9.

## 21/12/2026 (Version 268 en ligne) — « Commentaires » mis en ligne avec l'accord de Mohamed

**Branche :** `phase-2-securite`. **Outil :** Claude Code (appli de bureau Claude). Commit envoyé sur la branche.

### Ce qui a été fait

- **Demande** : « Oui, mets en ligne » (21/12).
- **Avant** : règles Firebase inchangées, 915 tests, base simulée 163/163 (deux modes), parcours commentaires 100/100 (démo comprise).
- **Publié** : demande de fusion n° 55, fusionnée ; `main` = `09f7179`, `?v=268`.
- **Après** : 12 fichiers sur 12 identiques en ligne ; sur le vrai site : commentaires en démo 14/14 (signé « Toi », 👍, la bulle suit l'envie placée), envies, votes, idées, profil, carte et page de connexion sans écart.
- **Pas vérifié** : avec deux vrais comptes sur le site en ligne, sur un vrai téléphone.
- **Tests** : `npm test` 915 sur 915. **Versions** : `app.js?v=268`, `app.css?v=268`, service worker `v328`.

### PROCHAINE ÉTAPE

Demander à Mohamed la prochaine étape. Propositions : rôle lecteur (lien en lecture seule), ou notifications avec consentement.

En attente de Mohamed : voir `NOTES_PROJET.md`, section 9.

## 21/12/2026 (Commentaires) — Commentaires et 👍 sur les idées du groupe : envies, votes, et l'activité née d'une envie placée

**Branche :** `phase-2-securite`. **Outil :** Claude Code (appli de bureau Claude). Commit envoyé sur la branche.

### Ce qui a été fait

- **Demande** : « Oui, commence » (21/12), après l'explication. Pas en ligne.
- **Quoi** : bulle 💬 sur chaque envie et chaque vote (« Commentaires (n) »), et sur une activité seulement si elle a déjà des messages (envie placée : ses messages la suivent). Fenêtre : messages du plus ancien au plus récent, « il y a 5 min », Entrée pour envoyer, 👍 « Je suis partant·e » (un par personne), corbeille seulement sur ses propres messages, « Supprimé : … » avec Annuler.
- **Prénom** : celui du profil, sinon celui du compte ; un compte créé avec une adresse e-mail n'a pas de nom : « Un membre » et une invitation à ajouter son prénom. Jamais l'adresse. Démo : « Toi ».
- **Données** : liste `commentaires` du séjour, réunie élément par élément (TRIP_LISTS) : deux personnes qui écrivent en même temps gardent leurs deux messages ; un 👍 a un identifiant fixe par personne et par idée (pas de doublon). Envie ou vote supprimé : ses messages partent avec. Règles Firebase inchangées.
- **Confidentialité** : rubrique « Les commentaires » (prénom visible des membres, supprimer les siens).
- **Corrigé pendant les essais** : erreur « Écris ton message » restée après un envoi réussi ; 👍 activé pas coloré (la règle commune des boutons tonals compte un identifiant).
- **Essais** : 915 tests ; parcours commentaires 100/100 (320, 390 sombre, 820, 1280 sombre ; rien ne dépasse), envies, votes et budget sans écart ; base simulée 163/163 dans les deux modes.
- **Pas vérifié** : sur l'iPhone simulé et sur un vrai téléphone ; pas de notification quand quelqu'un écrit (prévu ainsi).
- **Tests** : `npm test` 915 sur 915. **Versions** : `app.js?v=268`, `app.css?v=268`, service worker `v328`.

### PROCHAINE ÉTAPE

Demander à Mohamed s'il veut la mise en ligne.

En attente de Mohamed : voir `NOTES_PROJET.md`, section 9.

## 21/12/2026 (Essai sur l'iPhone simulé) — Envies glissées au doigt, vote à deux comptes, hors ligne sur deux séjours : essayés dans Safari (iPhone simulé), comptes inventés

**Branche :** `phase-2-securite`. **Outil :** Claude Code (appli de bureau Claude). Commit envoyé sur la branche.

### Ce qui a été fait

- **Demande** : « tu peux faire un test sur l'iphone qui est à droite » (21/12). Serveur d'essai, comptes inventés Léa et Yanis ; aucun vrai compte utilisé.
- **Envies** : « Phare » tapé au clavier de l'iPhone, poignée glissée au doigt sur « Jeu. 21 » : placée dans cette journée (« — » pour l'heure), message « Placée au jeu. 21 janv. » avec Annuler.
- **Vote à deux** : Léa crée « Soir » (Port, Plage) et vote Port ; Yanis voit le rappel « 1 vote du groupe attend ta réponse », vote Plage : « 2 réponses », 50 % chacun ; « Terminer » refusé pour égalité, message clair.
- **Hors ligne** (Firebase en panne sur le téléphone) : les 2 séjours de Yanis proposés ; « Vue » ajouté à Marseille, « Kayak » à la Bretagne ; au retour, les deux sont arrivés dans la base (vus depuis le compte de Léa), sans question.
- **Remarque** : juste après un changement de compte dans le même onglet (Léa puis Yanis), l'ouverture sans Firebase est restée sur l'écran de connexion ; refaite proprement, elle marche. Probablement la règle existante « après une déconnexion, l'appli reste fermée sans réseau » (non vérifié).
- **Pas vérifié** : le vrai mode avion d'un vrai téléphone (le réseau du Mac n'a pas été coupé, pour garder le contrôle à distance), un vrai compte, Android.
- **Tests** : `npm test` 907 sur 907. **Versions** : `app.js?v=265`, `app.css?v=265`, service worker `v325`.

### PROCHAINE ÉTAPE

Demander à Mohamed la prochaine étape. Propositions : commentaires sur les idées, ou son propre essai en mode avion sur son iPhone.

En attente de Mohamed : voir `NOTES_PROJET.md`, section 9.

## 21/12/2026 (Version 265 en ligne) — « Liste d'envies » mise en ligne avec l'accord de Mohamed

**Branche :** `phase-2-securite`. **Outil :** Claude Code (appli de bureau Claude). Commit envoyé sur la branche.

### Ce qui a été fait

- **Accord** : « Oui, mets en ligne » (nuit du 20 au 21/12). Pull Request n° 54, `main` = `6064119`.
- **Avant** : base simulée 163 sur 163 dans les deux modes, démo essayée sur l'ordinateur.
- **En ligne** : fichiers identiques à Git (12 sur 12) ; démo publique contrôlée (18 parcours, dont les envies) ; vraie page de connexion sans erreur ; page de confidentialité qui mentionne les envies.
- **Pas vérifié** : glisser au doigt sur un vrai téléphone, un vrai séjour partagé en ligne, Android.
- **Tests** : `npm test` 907 sur 907. **Versions** : `app.js?v=265`, `app.css?v=265`, service worker `v325`.

### PROCHAINE ÉTAPE

Demander à Mohamed la prochaine étape. Propositions : essai sur son vrai iPhone (mode avion, votes, envies), ou commentaires et réactions sur les idées.

En attente de Mohamed : voir `NOTES_PROJET.md`, section 9.

## 20/12/2026 (Liste d'envies) — Itinéraire : liste d'envies du groupe, à placer dans une journée (bouton ou glisser) ou à mettre au vote

**Branche :** `phase-2-securite`. **Outil :** Claude Code (appli de bureau Claude). Commit envoyé sur la branche.

### Ce qui a été fait

- **Demande** : « Liste d'envies » (20/12). Pas en ligne.
- **Où** : section « Envies du groupe » sous l'itinéraire. On ajoute une idée sans date (Entrée ou « Ajouter »), doublon refusé. Toucher l'envie pour la modifier, la corbeille pour la supprimer (« Supprimé : … », avec Annuler).
- **Placer** : bouton « Placer » (même fenêtre que « Déplacer l'activité », titre « Placer l'envie ») ou glisser la poignée sur une date de l'itinéraire (même geste que les activités, la page défile près du bord). L'envie devient une activité sans heure de cette journée, et quitte la liste ; « Annuler » remet tout.
- **Mettre au vote** (dès 2 envies) : ouvre « Nouveau vote » avec les envies comme choix (6 au plus).
- **Données** : `envies` dans le séjour, ajoutée à la fusion `TRIP_LISTS` ; page de confidentialité complétée. Règles inchangées.
- **Corrigé en cours de route** : bouton « Ajouter » de 36 px sur ordinateur ; champ sans le style des autres ; texte serré à 320 px (« Placer » en icône seule sous 420 px) ; dates collées au nombre d'activités dans la fenêtre (vu dans Safari) ; classe du bouton partagée avec le Budget, qui trompait l'essai du Budget (classe propre).
- **Essais** : 5 tests de calcul et de branchement, parcours de 78 contrôles à 320, 390, 820 et 1 280 px (ajouter avec Entrée, doublon, mettre au vote, placer, annuler, glisser à la souris sur une date, modifier, supprimer, rechargement, démo), les 26 autres parcours, base simulée 163 sur 163 dans les deux modes, Safari sur l'iPhone simulé (envie tapée au clavier de l'iPhone, placée dans une journée, annulée).
- **Pas vérifié** : glisser au doigt sur un vrai téléphone, Android.
- **Tests** : `npm test` 907 sur 907. **Versions** : `app.js?v=265`, `app.css?v=265`, service worker `v325`.

### PROCHAINE ÉTAPE

Demander à Mohamed s'il veut mettre en ligne la liste d'envies.

En attente de Mohamed : voir `NOTES_PROJET.md`, section 9.

## 20/12/2026 (Version 258 en ligne) — « Votes du groupe » mis en ligne avec l'accord de Mohamed

**Branche :** `phase-2-securite`. **Outil :** Claude Code (appli de bureau Claude). Commit envoyé sur la branche.

### Ce qui a été fait

- **Accord** : « Oui, mets en ligne » (20/12). Pull Request n° 53, `main` = `04d5da6`.
- **Avant** : base simulée 163 sur 163 dans les deux modes, démo essayée sur l'ordinateur.
- **En ligne** : fichiers identiques à Git (13 sur 13) ; démo publique contrôlée (17 parcours, dont les votes) ; vraie page de connexion sans erreur ; page de confidentialité avec la rubrique « Les votes du groupe ».
- **Pas vérifié** : un vrai vote à plusieurs comptes en ligne, un vrai téléphone, Android.
- **Tests** : `npm test` 902 sur 902. **Versions** : `app.js?v=258`, `app.css?v=258`, service worker `v318`.

### PROCHAINE ÉTAPE

Demander à Mohamed la prochaine étape. Propositions : liste d'envies à glisser dans l'itinéraire, ou essai sur son vrai téléphone (mode avion, votes).

En attente de Mohamed : voir `NOTES_PROJET.md`, section 9.

## 20/12/2026 (Votes en groupe) — Carnet : votes du groupe (question, 2 à 6 choix, un bulletin par compte, totaux seulement)

**Branche :** `phase-2-securite`. **Outil :** Claude Code (appli de bureau Claude). Commit envoyé sur la branche.

### Ce qui a été fait

- **Demande** : « Votes en groupe » (20/12). Pas en ligne.
- **Où** : nouvel onglet « Votes » du Carnet. « Nouveau vote » : une question, 2 à 6 choix. On touche un choix pour voter, on peut changer d'avis ou retirer son vote. « Terminer le vote » garde le choix en tête ; égalité ou aucun bulletin : refusé, on ne tranche jamais à la place du groupe. Rouvrir, supprimer (avec question).
- **Accueil** : rappel « 1 vote du groupe attend ta réponse », qui ouvre les votes.
- **Données** : `votes` et `voteBallots` dans le séjour (2 rubriques de plus, environ 23 sur les 40 permises par les règles, inchangées). Un bulletin par compte et par vote, à part du vote : deux personnes qui votent en même temps sont réunies sans question (ajoutées à la fusion `TRIP_LISTS`). Le votant est une empreinte du compte, jamais son nom ni son adresse ; le site affiche seulement les totaux (honnête : un membre très technique pourrait retrouver qui a voté quoi ; dit dans la page de confidentialité, nouvelle rubrique « Les votes du groupe »). Une copie de séjour ne reprend pas les votes.
- **Comment** : `js/votes.js` (calculs purs), affichage et actions dans `js/app.js`.
- **Essais** : 6 tests de calcul (dont la vraie fusion), 1 test sur le vrai code de synchronisation (Léa et Yanis votent au même moment : les deux bulletins arrivent en ligne, sans question), parcours de 100 contrôles à 320, 390, 820 et 1 280 px (créer, voter, changer d'avis, égalité refusée, terminer, rechargement, rouvrir, supprimer, rappel de l'accueil, démo), les 25 autres parcours, base simulée 163 sur 163 dans les deux modes, Safari sur l'iPhone simulé (onglets et fenêtre ; saisie impossible au clavier du simulateur).
- **Corrigé en cours de route** : état vide sans mise en forme ; ancien message d'erreur resté à la réouverture de la fenêtre ; phrase « Personne ne voit qui a voté quoi » trop forte, remplacée.
- **Pas vérifié** : un vrai vote à plusieurs comptes en ligne, un vrai téléphone, Android.
- **Tests** : `npm test` 902 sur 902. **Versions** : `app.js?v=258`, `app.css?v=258`, service worker `v318`.

### PROCHAINE ÉTAPE

Demander à Mohamed s'il veut mettre en ligne les votes en groupe.

En attente de Mohamed : voir `NOTES_PROJET.md`, section 9.

## 20/12/2026 (Version 254 en ligne) — « Hors ligne complet » mis en ligne avec l'accord de Mohamed

**Branche :** `phase-2-securite`. **Outil :** Claude Code (appli de bureau Claude). Commit envoyé sur la branche.

### Ce qui a été fait

- **Accord** : « Oui, mets en ligne » (20/12). Pull Request n° 52, `main` = `a01192b`.
- **Avant** : base simulée 163 sur 163 dans les deux modes, parcours hors ligne (vrai service worker, réseau coupé) 26 sur 26.
- **En ligne** : fichiers identiques à Git (9 sur 9) ; démo publique contrôlée (16 parcours) ; vraie page de connexion : Firebase et la synchronisation se chargent sans erreur (sans se connecter).
- **Pas vérifié** : un vrai compte en ligne, un vrai téléphone en mode avion, Android.
- **Tests** : `npm test` 895 sur 895. **Versions** : `app.js?v=254`, `app.css?v=254`, service worker `v314`.

### PROCHAINE ÉTAPE

Demander à Mohamed la prochaine étape. Propositions : votes en groupe, ou essai sur son vrai téléphone en mode avion.

En attente de Mohamed : voir `NOTES_PROJET.md`, section 9.

## 20/12/2026 (Hors ligne complet) — Sans réseau : tous les séjours gardés sur l'appareil, on passe de l'un à l'autre, et tout part au retour

**Branche :** `phase-2-securite`. **Outil :** Claude Code (appli de bureau Claude). Commit envoyé sur la branche.

### Ce qui a été fait

- **Demande** : « Hors ligne complet », puis « Oui, fais les deux » (20/12). Pas en ligne.
- **Constat d'abord** (essai réseau coupé, vrai service worker) : modification gardée, appli rouverte en avion, envoi au retour du réseau, conflits : tout existait. Manquaient : passer à un autre séjour sans réseau, et les séjours jamais ouverts sur l'appareil.
- **1. Tous les séjours gardés** : la liste des séjours lit déjà chacun en ligne ; sa version est gardée sur l'appareil une fois le séjour affiché confirmé. Aucune lecture Firebase en plus. Jamais par-dessus le séjour affiché, une modification en attente, ou une copie jamais confirmée (la question « quelle version garder ? » reste). Place limitée (2 millions de caractères).
- **2. Changer de séjour sans réseau**, dans les deux cas : Firebase injoignable (liste complétée par les séjours gardés) ou pas chargé du tout (mode « appareil seul »). Séjour absent : « Pas disponible sans réseau ». Les modifications faites dans plusieurs séjours partent toutes au retour du réseau.
- **Choix documenté** : `docs/decisions/0003-hors-ligne.md` (système actuel gardé, pas d'IndexedDB ni de Dexie, pas de changement de la configuration Firebase).
- **Tests mis à jour** : un test du banc d'essai (le message de vérification change, car la copie existe) et F4 de l'émulateur (copie retirée pour garder le cas « jamais gardé ») ; nouvelle variante F4 bis.
- **Essais** : 5 nouveaux tests sur le vrai code de synchronisation (banc d'essai), émulateur Firestore 163 sur 163 dans les deux modes (dont F4 bis), parcours Chrome réseau vraiment coupé avec le vrai service worker (26 contrôles : 4 séjours proposés, Montréal et Marseille modifiés en avion, tout arrivé au retour, aucune question), les 25 autres parcours, Safari sur l'iPhone simulé avec Firebase en panne.
- **Pas vérifié** : un vrai téléphone en mode avion, Android.
- **Tests** : `npm test` 895 sur 895. **Versions** : `app.js?v=254`, `app.css?v=254`, service worker `v314`.

### PROCHAINE ÉTAPE

Demander à Mohamed s'il veut mettre en ligne le hors ligne complet.

En attente de Mohamed : voir `NOTES_PROJET.md`, section 9.

## 20/12/2026 (Version 253 en ligne) — « Rappels sur l'accueil » mis en ligne avec l'accord de Mohamed

**Branche :** `phase-2-securite`. **Outil :** Claude Code (appli de bureau Claude). Commit envoyé sur la branche.

### Ce qui a été fait

- **Accord** : « Oui, mets en ligne » (20/12). Pull Request n° 51, `main` = `927b098`.
- **Avant** : base simulée 162 sur 162 dans les deux modes, démo essayée sur l'ordinateur.
- **En ligne** : fichiers identiques à Git (10 sur 10) ; démo publique contrôlée (16 parcours).
- **Pas vérifié** : un vrai téléphone, Android.
- **Tests** : `npm test` 890 sur 890. **Versions** : `app.js?v=253`, `app.css?v=253`, service worker `v313`.

### PROCHAINE ÉTAPE

Demander à Mohamed la prochaine étape. Propositions : les notifications avec son accord (rappels même appli fermée), ou le hors-ligne complet.

En attente de Mohamed : voir `NOTES_PROJET.md`, section 9.

## 20/12/2026 (Rappels avant le départ) — Accueil : bloc « À ne pas oublier » (documents, réservations, préparatifs, enregistrement en ligne, dépenses à payer)

**Branche :** `phase-2-securite`. **Outil :** Claude Code (appli de bureau Claude). Commit envoyé sur la branche.

### Ce qui a été fait

- **Demande** : « oui commence » (20/12), après un retour en arrière dans la conversation ; état vérifié d'abord : rien n'avait été laissé. Pas en ligne.
- **Bloc « À ne pas oublier »** sur l'accueil, avant les compteurs, avant et pendant le séjour. Chaque ligne ouvre la bonne page et disparaît toute seule quand la cause est réglée.
- **Rappels** : document à refaire (toujours) ou à vérifier (avant le départ) ; réservation encore « à réserver » à 30 jours du départ ou à 14 jours de sa date ; préparatifs restants la dernière semaine ; vol dans les 2 jours (« vérifie l'enregistrement en ligne auprès de la compagnie », sans heure inventée) ; pendant le séjour, dépenses encore « à payer ». Urgent en rouge (dit aussi aux lecteurs d'écran).
- **Comment** : `js/rappels.js`, calcul pur sur l'appareil, réutilise les calculs existants (documents, préparatifs, statut des réservations). Rien d'enregistré ni d'envoyé.
- **Pas fait** : les notifications quand l'appli est fermée (il faut un accord de la personne et un service d'envoi) : ligne gardée dans la feuille de route.
- **Essais** : nouveau parcours (72 contrôles à 320, 390, 820 et 1 280 px, clair et sombre : Bretagne, passeport, vol, dernière semaine, Montréal en cours, chaque ligne touchée), les 24 autres parcours, la démo (10 contrôles), Safari sur l'iPhone simulé ; base simulée 162 sur 162 dans les deux modes.
- **Pas vérifié** : un vrai téléphone, Android.
- **Tests** : `npm test` 890 sur 890. **Versions** : `app.js?v=253`, `app.css?v=253`, service worker `v313`.

### PROCHAINE ÉTAPE

Demander à Mohamed s'il veut mettre en ligne les rappels.

En attente de Mohamed : voir `NOTES_PROJET.md`, section 9.

## 20/12/2026 (Version 252 en ligne) — « Bilan du budget en PDF » mis en ligne avec l'accord de Mohamed

**Branche :** `phase-2-securite`. **Outil :** Claude Code (appli de bureau Claude). Commit envoyé sur la branche.

### Ce qui a été fait

- **Accord** : « Oui, mets en ligne » (20/12). Pull Request n° 50, `main` = `370c964`.
- **Avant** : base simulée 162 sur 162 dans les deux modes, démo essayée sur l'ordinateur.
- **En ligne** : fichiers identiques à Git (10 sur 10) ; démo publique contrôlée (15 parcours), dont le bilan PDF préparé dans la page.
- **Pas vérifié** : un vrai téléphone, une imprimante, Android.
- **Tests** : `npm test` 883 sur 883. **Versions** : `app.js?v=252`, `app.css?v=252`, service worker `v312`.

### PROCHAINE ÉTAPE

Demander à Mohamed la prochaine étape. Proposition : les rappels avant le départ.

En attente de Mohamed : voir `NOTES_PROJET.md`, section 9.

## 20/12/2026 (Bilan en PDF) — Bilan du budget en PDF : bouton direct, et la rubrique Budget du carnet devient le même bilan

**Branche :** `phase-2-securite`. **Outil :** Claude Code (appli de bureau Claude). Commit envoyé sur la branche.

### Ce qui a été fait

- **Demande** : « Bilan en PDF » (20/12). Pas en ligne.
- **Constat** : la case « Budget » du carnet en PDF n'imprimait qu'une liste avec un total, qui disparaissait dès qu'un seul taux manquait ; ni catégories, ni parts, ni qui doit quoi.
- **Nouveau** : boutons « Exporter le bilan en PDF » (page Budget) et « Bilan en PDF » (bilan du voyage, à côté de « Bilan en CSV »). Le document contient le résumé (prévu, payé, reste), les catégories, pour chaque personne ce qu'elle a payé, sa part et son solde, qui doit quoi, puis le détail des dépenses avec le montant converti.
- **Carnet** : la rubrique Budget affiche ce même bilan.
- **Mêmes chiffres que la page** : `budgetExportSummary` sert au CSV et au PDF. Taux manquant : « Total partiel » et « Remboursements à recalculer » en orange, aucune dette affirmée.
- **Pratique** : nom du fichier « Bilan - <séjour> », document retiré après l'impression, ligne d'état qui dit comment l'enregistrer (iPhone : Partager puis « Enregistrer dans Fichiers »). Noir sur blanc même en mode sombre.
- **Essais** : nouveau parcours (88 contrôles à 320, 390, 820 et 1 280 px, clair et sombre : sans taux, avec un taux inventé, bilan du voyage, carnet, démo), vrais PDF faits par Chrome et relus, les 23 autres parcours (celui du carnet mis à jour : il attendait l'ancien « Total non calculé »), la démo (14 contrôles), aperçu d'impression de Safari sur l'iPhone simulé ; base simulée 162 sur 162 dans les deux modes.
- **Pas vérifié** : un PDF enregistré sur un vrai téléphone, une vraie imprimante, Android.
- **Tests** : `npm test` 883 sur 883. **Versions** : `app.js?v=252`, `app.css?v=252`, service worker `v312`.

### PROCHAINE ÉTAPE

Demander à Mohamed s'il veut mettre en ligne le bilan en PDF.

En attente de Mohamed : voir `NOTES_PROJET.md`, section 9.

## 20/12/2026 (Version 251 en ligne) — « Bilan des dépenses en CSV » mis en ligne avec l'accord de Mohamed

**Branche :** `phase-2-securite`. **Outil :** Claude Code (appli de bureau Claude). Commit envoyé sur la branche.

### Ce qui a été fait

- **Accord** : « Oui, mets en ligne » (20/12). Pull Request n° 49, `main` = `6e0c1de`.
- **Avant** : base simulée 162 sur 162 dans les deux modes, démo essayée sur l'ordinateur.
- **En ligne** : fichiers identiques à Git (9 sur 9) ; démo publique contrôlée (14 parcours), dont le fichier CSV créé dans la page.
- **Pas vérifié** : un vrai tableur, un vrai téléphone, Android.
- **Tests** : `npm test` 881 sur 881. **Versions** : `app.js?v=251`, `app.css?v=251`, service worker `v311`.

### PROCHAINE ÉTAPE

Demander à Mohamed la prochaine étape. Propositions : le bilan du budget en PDF, ou les rappels avant le départ.

En attente de Mohamed : voir `NOTES_PROJET.md`, section 9.

## 20/12/2026 (Bilan des dépenses en CSV) — L'export CSV du budget devient un vrai bilan : montants convertis, totaux, catégories, soldes, qui doit quoi

**Branche :** `phase-2-securite`. **Outil :** Claude Code (appli de bureau Claude). Commit envoyé sur la branche.

### Ce qui a été fait

- **Demande** : « Oui commence » (20/12). Pas en ligne.
- **Constat** : un export CSV existait déjà, mais seulement la liste brute des dépenses. Il est complété au lieu d'en créer un deuxième.
- **Le fichier** : chaque dépense avec son montant dans la devise du séjour, puis une ligne vide et le bilan : total prévu, déjà payé, reste à payer ; part de chaque catégorie ; pour chaque personne ce qu'elle a payé, sa part et son solde ; qui doit quoi.
- **Mêmes chiffres que la page Budget** : le fichier lit `budgetResult`, jamais un second calcul. Essai avec un taux inventé (1,5 $CA pour 1 €) : « Nora doit 97,32 € à Léa » sur la page et dans le fichier (97,33 à la main : la page arrondit chaque dépense au centime avant de la partager).
- **Taux manquant** : « taux indisponible » pour la dépense, « Total partiel » et « Remboursements à recalculer » au lieu d'un chiffre faux.
- **Où** : bouton « Exporter le bilan en CSV » (page Budget, ancien « Exporter les dépenses en CSV ») et nouveau bouton « Bilan en CSV » dans le bilan du voyage, sous « Qui doit quoi ».
- **Tableur** : virgule décimale, nombres sans apostrophe (même négatifs), formules toujours neutralisées dans les textes.
- **Essais** : nouveau parcours (92 contrôles à 320, 390, 820 et 1 280 px, clair et sombre : sans taux, avec un taux inventé, devise inconnue, démo), les 22 autres parcours, la démo (12 contrôles), Safari sur l'iPhone simulé ; base simulée 162 sur 162 dans les deux modes.
- **Pas vérifié** : l'ouverture du fichier dans un vrai tableur (Excel, Numbers, LibreOffice), un vrai téléphone, Android.
- **Tests** : `npm test` 881 sur 881. **Versions** : `app.js?v=251`, `app.css?v=251`, service worker `v311`.

### PROCHAINE ÉTAPE

Demander à Mohamed s'il veut mettre en ligne le bilan des dépenses en CSV.

En attente de Mohamed : voir `NOTES_PROJET.md`, section 9.

## 20/12/2026 (Version 249 en ligne) — « Fuseaux horaires visibles » mis en ligne avec l'accord de Mohamed

**Branche :** `phase-2-securite`. **Outil :** Claude Code (appli de bureau Claude). Commit envoyé sur la branche.

### Ce qui a été fait

- **Accord** : « Oui, mets en ligne » (20/12). Pull Request n° 48, `main` = `1e33ef6`.
- **Avant** : base simulée 162 sur 162 dans les deux modes, démo essayée sur l'ordinateur.
- **En ligne** : fichiers identiques à Git (11 sur 11) ; démo publique contrôlée (13 parcours), dont un vol inventé Paris–Tokyo posé dans la page seulement.
- **Pas vérifié** : un vrai téléphone, Android, le fichier calendrier ouvert dans un vrai agenda.
- **Tests** : `npm test` 877 sur 877. **Versions** : `app.js?v=249`, `app.css?v=249`, service worker `v309`.

### PROCHAINE ÉTAPE

Demander à Mohamed la prochaine étape. Proposition : le bilan des dépenses en CSV.

En attente de Mohamed : voir `NOTES_PROJET.md`, section 9.

## 20/12/2026 (Fuseaux horaires visibles) — Vols et trajets entre deux pays : heures locales, décalage, jour d'arrivée et durée réelle

**Branche :** `phase-2-securite`. **Outil :** Claude Code (appli de bureau Claude). Commit envoyé sur la branche.

### Ce qui a été fait

- **Demande** : « Oui, commence » (20/12). Pas en ligne.
- **Carte fermée** d'un vol ou d'un trajet : « Heures locales · −6 h à l'arrivée » (avec « le lendemain » si besoin). Même fuseau : rien, sauf « Arrivée le lendemain » pour un trajet de nuit.
- **Carte ouverte** : « heure locale » sous chaque heure, puis « Décalage à l'arrivée » et « Durée du trajet ».
- **Aussi** : l'accueil (« arrivée 07:30 le lendemain, heure locale »), le carnet en PDF et le fichier calendrier, où un Paris–Londres de 10:00 à 10:30 durait 30 min au lieu de 1 h 30.
- **Comment** : `js/fuseaux.js` trouve le fuseau avec le code de l'aéroport (226 codes), sinon avec la ville ; calcul sur l'appareil, heure d'été comprise. Aucun champ ajouté aux données, rien n'est envoyé.
- **Règle** : lieu inconnu ou ambigu, heure manquante, escale sans ses heures : rien n'est deviné.
- **Sources des fuseaux** : 220 codes comparés par script à la base publique OpenFlights, les 6 autres (BER, IST, YIA, DOH, PKX, DSS) à la base mwgg/Airports. Aucune différence.
- **Limite connue** : le compte à rebours du mode « Aujourd'hui » suit l'heure du téléphone, comme avant.
- **Corrigé au passage** : dans le détail d'un vol, Safari coupait de 2 px le rond violet à gauche (défaut ancien).
- **Essais** : nouveau parcours (88 contrôles à 320, 375, 820 et 1 280 px, clair et sombre), les 21 autres parcours du site, la démo (14 contrôles), Safari sur l'iPhone simulé ; base simulée 162 sur 162 dans les deux modes.
- **Pas vérifié** : un vrai téléphone, Android, le fichier calendrier ouvert dans un vrai agenda.
- **Tests** : `npm test` 877 sur 877. **Versions** : `app.js?v=249`, `app.css?v=249`, service worker `v309`.

### PROCHAINE ÉTAPE

Demander à Mohamed s'il veut mettre en ligne « Fuseaux horaires visibles ». Ensuite : bilan des dépenses en CSV, ou autre choix.

En attente de Mohamed : voir `NOTES_PROJET.md`, section 9.

## 20/12/2026 (Version 245 en ligne) — « Profil » mis en ligne avec l'accord de Mohamed

**Branche :** `phase-2-securite`. **Outil :** Claude Code (appli de bureau Claude). Commit envoyé sur la branche.

### Ce qui a été fait

- **Accord** : « Oui, mets en ligne » (20/12). Pull Request n° 47, `main` = `fdc5cf4`.
- **Avant** : base simulée 162 sur 162 dans les deux modes, démo essayée sur l'ordinateur.
- **En ligne** : fichiers identiques à Git (13 sur 13) ; démo publique contrôlée (12 parcours), profil essayé avec un compte simulé dans la page.
- **Pas vérifié** : le profil avec un vrai compte en ligne (celui de Mohamed est supprimé), un vrai téléphone, Android.
- **Tests** : `npm test` 872 sur 872. **Versions** : `app.js?v=245`, `app.css?v=245`, service worker `v305`.

### PROCHAINE ÉTAPE

Demander à Mohamed la prochaine étape. Proposition : « Fuseaux horaires visibles » ou le bilan des dépenses en CSV.

En attente de Mohamed : voir `NOTES_PROJET.md`, section 9.

## 20/12/2026 (Profil) — prénom, devise et ville de départ, construits avec des données fictives, à valider par Mohamed

**Branche :** `phase-2-securite`. **Outil :** Claude Code (appli de bureau Claude). Commit envoyé sur la branche.

### Ce qui a été fait

- **Choisi par Mohamed** (« Oui, commence »).
- **Fait** : bloc « Profil » dans Réglages, enregistré tout seul. Prénom : salut de l'accueil et premier participant d'un nouveau séjour. Devise : nouveaux séjours, dépenses d'un modèle comprises. Ville : départ du premier vol ou trajet d'un séjour.
- **Sur l'appareil seulement** : clé `getready_profile_<compte>` (`js/profil.js`), un profil par compte. Pas de nouveau champ en ligne, règles Firebase inchangées. Effacé avec le compte, ou à la déconnexion si la case est cochée. Page de confidentialité complétée.
- **Limite** : le profil ne suit pas d'un appareil à l'autre. Le mettre en ligne demanderait de changer les règles Firebase.
- **Langue** : pas faite, le site n'existe qu'en français (lot 6).
- **Corrigé en regardant les écrans** : champs sans le style du site, et une phrase qui disait « jamais envoyé » alors que le prénom est recopié dans les nouveaux séjours.
- **Contrôlé** : nouveau parcours à 4 largeurs (100 sur 100 : enregistrement, accueil, nouveau séjour, premier vol, autre compte, déconnexion, démo) ; onze autres parcours du site ; base simulée 162 sur 162 dans les deux modes ; Safari sur l'iPhone simulé (prénom tapé au clavier, enregistré, repris sur l'accueil).
- **Pas en ligne. Pas vérifié** : un vrai téléphone, Android.
- **Tests** : `npm test` 872 sur 872. **Versions** : `app.js?v=245`, `app.css?v=245`, service worker `v305`.

### PROCHAINE ÉTAPE

Montrer à Mohamed. Avec son « oui » : mise en ligne habituelle, contrôle avec la démo et les données fictives.

En attente de Mohamed : voir `NOTES_PROJET.md`, section 9.

## 20/12/2026 (Copies du vrai voyage effacées) — à la demande de Mohamed

**Branche :** `phase-2-securite`. **Outil :** Claude Code (appli de bureau Claude). Commit envoyé sur la branche.

### Ce qui a été fait

- **Demande** : « Oui efface les » (20/12), après lui avoir dit que c'était définitif.
- **Effacé** : dans Chrome sur son Mac, les huit éléments de ce compte et de ce voyage ; le fichier de secours du 6 décembre, hors du dépôt. Contenu vérifié avant, absence vérifiée après. Aucune photo jointe.
- **Gardé** : réglages d'affichage et taux de change dans Chrome.
- **Reste** : l'historique public de GitHub (décision à part). Les archives ZIP du code n'ont pas été touchées.
- **Tests** : `npm test` 868 sur 868. **Versions** : `app.js?v=242`, `app.css?v=242`, service worker `v302`.

### PROCHAINE ÉTAPE

Commencer « Profil » (prénom, devise par défaut, ville de départ) avec l'accord de Mohamed.

En attente de Mohamed : voir `NOTES_PROJET.md`, section 9.

## 20/12/2026 (Suppression du compte voulue par Mohamed) — décision notée, rien de recréé ni d'effacé

**Branche :** `phase-2-securite`. **Outil :** Claude Code (appli de bureau Claude). Commit envoyé sur la branche.

### Ce qui a été fait

- **Décision de Mohamed** (20/12) : il ne veut pas garder son vrai voyage. La suppression du compte était voulue.
- **Conséquence** : plus de « vrai séjour » à contrôler après une mise en ligne. Contrôler la démo publique et les données fictives.
- **Pas effacé** : la copie encore présente dans Chrome sur son Mac et la copie du 6 décembre hors du dépôt. À effacer seulement s'il le demande.
- **Toujours à décider par Mohamed** : retirer ou non son vrai voyage de l'historique public de GitHub (ligne déjà dans la feuille de route).
- **Tests** : `npm test` 868 sur 868. **Versions** : `app.js?v=242`, `app.css?v=242`, service worker `v302`.

### PROCHAINE ÉTAPE

Attendre son choix : effacer les copies restantes, ou continuer avec « Profil ».

En attente de Mohamed : voir `NOTES_PROJET.md`, section 9.

## 20/12/2026 (Compte de Mohamed supprimé, séjour en ligne absent) — constat en lecture seule, rien de modifié

**Branche :** `phase-2-securite`. **Outil :** Claude Code (appli de bureau Claude). Commit envoyé sur la branche.

### Ce qui a été fait

- **Mohamed** : « J'ai supprimé un compte » (20/12). Cela explique la déconnexion vue en version 242 : ce n'est pas la mise en ligne.
- **Constat** (console Firebase, en lecture seule) : le compte qui contenait son vrai séjour n'existe plus, et la collection `userTrips` est vide. Il reste un seul compte, créé en novembre, sans séjour.
- **Copie restante** : le séjour complet est encore dans le stockage de Chrome sur son Mac (`628b372cd5d2`). Une copie plus ancienne du 6 décembre, sans les journées, est hors du dépôt.
- **ATTENTION** : ne pas effacer les données du site dans ce Chrome, et ne pas y ouvrir un autre compte, avant d'avoir mis cette copie à l'abri avec l'accord de Mohamed.
- **Tests** : `npm test` 868 sur 868. **Versions** : `app.js?v=242`, `app.css?v=242`, service worker `v302`.

### PROCHAINE ÉTAPE

Demander à Mohamed s'il veut garder le voyage. Si oui : copie de secours dans un fichier hors de Git, nouveau compte créé par lui, puis import. Si c'était voulu : ne rien recréer.

En attente de Mohamed : voir `NOTES_PROJET.md`, section 9.

## 20/12/2026 (Version 242 en ligne) — modèles de séjour mis en ligne avec l'accord de Mohamed

**Branche :** `phase-2-securite`. **Outil :** Claude Code (appli de bureau Claude). Commit envoyé sur la branche.

### Ce qui a été fait

- **Accord** : « Oui, mets en ligne » (20/12). Pull Request n° 46, `main` = `94dfe72`.
- **Avant** : base simulée 162 sur 162 dans les deux modes, démo essayée sur l'ordinateur.
- **En ligne** : 9 fichiers identiques à Git ; démo publique contrôlée (11 parcours).
- **Séjour de Mohamed** : son Chrome affichait l'écran de connexion, alors qu'il était connecté vers 20 h 07 (version 240). Cause non trouvée. `js/firebase-sync.js` et le SDK sont identiques dans les deux versions. Une déconnexion faite par la personne ou un mot de passe changé donnent le même résultat. Copie locale sur le Mac intacte (`628b372cd5d2`).
- **À FAIRE** : la version en ligne de son séjour n'a pas été relue depuis la version 240. La relire dès qu'il est reconnecté (jamais à sa place).
- **Pas vérifié** : un vrai téléphone, Android.
- **Tests** : `npm test` 868 sur 868. **Versions** : `app.js?v=242`, `app.css?v=242`, service worker `v302`.

### PROCHAINE ÉTAPE

Demander à Mohamed de se reconnecter dans Chrome, puis relire son séjour. Ensuite, proposition : « Profil » (prénom, devise par défaut, ville de départ).

En attente de Mohamed : voir `NOTES_PROJET.md`, section 9.

## 20/12/2026 (Modèles de séjour) — six modèles dans « Nouveau séjour », construits avec des données fictives, à valider par Mohamed

**Branche :** `phase-2-securite`. **Outil :** Claude Code (appli de bureau Claude). Commit envoyé sur la branche.

### Ce qui a été fait

- **Choisi par Mohamed** (« Oui, commence »).
- **Fait** : menu facultatif « Partir d'un modèle » sur le premier écran. Le modèle règle le type et le groupe (modifiables), et propose au dernier écran des préparatifs, des dépenses à chiffrer et des fiches du Carnet, tous à décocher si besoin. Sans modèle, rien ne change.
- **Dépenses** : créées à 0, non payées, affichées « À chiffrer » au lieu de « 0,00 € » dans la page Budget. Jamais de montant inventé.
- **Vie privée** : aucune fiche ne demande une information de santé, car le Carnet est visible par toutes les personnes du séjour (test).
- **Voyage scolaire** : type « Autre » et groupe « En équipe » ; pas de nouveau type, pour ne pas changer les données.
- **Données** : mêmes formes que les éléments saisis à la main, aucun champ nouveau. Règles Firebase inchangées.
- **Contrôlé** : nouveau parcours à 4 tailles (88 sur 88), jusqu'au séjour créé ; douze autres parcours du site ; base simulée 162 sur 162 dans les deux modes ; Safari sur l'iPhone simulé (choix du modèle ; la création elle-même n'y a pas été refaite). Deux modèles renommés « Séjour… » : la fenêtre ne dit jamais « voyage ».
- **Pas en ligne. Pas vérifié** : un vrai téléphone, Android.
- **Tests** : `npm test` 868 sur 868. **Versions** : `app.js?v=242`, `app.css?v=242`, service worker `v302`.

### PROCHAINE ÉTAPE

Montrer à Mohamed. Avec son « oui » : mise en ligne habituelle. Ne créer aucun séjour dans son vrai compte.

En attente de Mohamed : voir `NOTES_PROJET.md`, section 9.

## 20/12/2026 (Version 240 en ligne) — « Pays du voyage » mis en ligne avec l'accord de Mohamed

**Branche :** `phase-2-securite`. **Outil :** Claude Code (appli de bureau Claude). Commit envoyé sur la branche.

### Ce qui a été fait

- **Accord** : « Oui, mets en ligne » (20/12), donné deux fois : la première commande avait été arrêtée pendant les tests, rien n'était fusionné ; tout a été refait depuis le début. Pull Request n° 45, `main` = `60a5820`.
- **Avant** : base simulée 162 sur 162 dans les deux modes, démo essayée sur l'ordinateur.
- **En ligne** : 10 fichiers identiques à Git ; démo publique contrôlée (10 parcours).
- **Séjour de Mohamed** : regardé sans rien modifier dans son Chrome. Empreinte identique (`628b372cd5d2`), Japon reconnu tout seul, aucun choix enregistré, aucun numéro à toucher (voyage terminé).
- **Pas vérifié** : un vrai téléphone, Android.
- **Tests** : `npm test` 864 sur 864. **Versions** : `app.js?v=240`, `app.css?v=240`, service worker `v300`.

### PROCHAINE ÉTAPE

Demander à Mohamed la prochaine étape. Proposition : « Modèles de séjour » (week-end, famille, road trip, pro…), sans compte ni coût. Les rappels demandent une décision (notifications).

En attente de Mohamed : voir `NOTES_PROJET.md`, section 9.

## 20/12/2026 (Infos pratiques par destination) — fiches de 25 pays, sources officielles recoupées, à valider par Mohamed

**Branche :** `phase-2-securite`. **Outil :** Claude Code (appli de bureau Claude). Commit envoyé sur la branche.

### Ce qui a été fait

- **Choisi par Mohamed** (« Oui, commence »).
- **Fait** : Carnet, Infos utiles, « Pays du voyage ». Urgences, heure et décalage, prises, monnaie, pourboire, sources et date. Lisible sans réseau (`js/pays.js`). Pays reconnus dans les étapes, ou choisis. La France n'est jamais devinée.
- **RÈGLE pour les numéros d'urgence** : un numéro n'entre que si au moins deux gouvernements l'indiquent. Relevé du 20/12/2026 : GOV.UK (`/api/content/foreign-travel-advice/…`), voyage.gc.ca, diplomatie.gouv.fr (`conseils-aux-voyageurs-contacts-utiles`). 47 numéros, tous recoupés par script. Figés dans `tests/pays.test.mjs`.
- **Désaccords trouvés** : Indonésie, seul le 110 (police) est confirmé, et la fiche le dit. Maroc, 190 et 150 (Royaume-Uni et Canada), 19 et 15 selon France Diplomatie : les deux sont écrits.
- **Prises** : seulement les types communs à Wikipédia (en) et WorldStandards. L'IEC et le ministère suisse refusent la lecture automatique : pas utilisés.
- **Pourboires** : 6 pays avec une source relue (Japon, Suisse, Espagne, Grèce, Vietnam : offices du tourisme ; États-Unis : Pew Research). Les autres fiches disent qu'il n'y a pas de source.
- **Appel** : le numéro ne se touche que pendant le voyage ; composé d'ailleurs, il appellerait un autre service.
- **Données** : `pays` dans le séjour, liste de codes, seulement après un choix. Après un an, la fiche demande de revérifier (`CHECKED`).
- **Contrôlé** : nouveau parcours à 4 tailles (80 sur 80), onze autres parcours du site, base simulée 162 sur 162 dans les deux modes, et Safari sur l'iPhone simulé (choix d'un pays, fiche de l'Indonésie avec son avertissement).
- **Pas en ligne. Pas vérifié** : un vrai téléphone, Android, un vrai appel (volontairement).
- **Tests** : `npm test` 864 sur 864. **Versions** : `app.js?v=240`, `app.css?v=240`, service worker `v300`.

### PROCHAINE ÉTAPE

Montrer à Mohamed. Avec son « oui » : mise en ligne habituelle. Revérifier les fiches avant décembre 2027.

En attente de Mohamed : voir `NOTES_PROJET.md`, section 9.

## 20/12/2026 (Version 238 en ligne) — quatre corrections d'affichage mises en ligne avec l'accord de Mohamed

**Branche :** `phase-2-securite`. **Outil :** Claude Code (appli de bureau Claude). Commit envoyé sur la branche.

### Ce qui a été fait

- **Accord** : « Oui, mets en ligne » (20/12). Pull Request n° 44, `main` = `ca9dbed`.
- **Avant** : base simulée 162 sur 162 dans les deux modes, démo essayée sur l'ordinateur à trois largeurs.
- **En ligne** : 8 fichiers identiques à Git ; démo publique contrôlée (9 parcours).
- **Séjour de Mohamed** : regardé sans rien modifier dans son Chrome. Empreinte identique (`628b372cd5d2`), carte du bilan espacée, bouton « Ajouter » correct.
- **Pas vérifié** : Safari pour ces corrections, un vrai téléphone, Android.
- **Tests** : `npm test` 857 sur 857. **Versions** : `app.js?v=238`, `app.css?v=238`, service worker `v298`.

### PROCHAINE ÉTAPE

« Infos pratiques par destination » (urgences, prises, monnaie, pourboires, décalage), avec sources datées, si Mohamed est d'accord.

En attente de Mohamed : voir `NOTES_PROJET.md`, section 9.

## 20/12/2026 (Séjour de Mohamed regardé, quatre défauts corrigés) — contrôle de la version 235 dans le vrai compte, corrections sur la branche

**Branche :** `phase-2-securite`. **Outil :** Claude Code (appli de bureau Claude). Commit envoyé sur la branche.

### Ce qui a été fait

- **Chrome relié de nouveau** par Mohamed. **Séjour de Mohamed** : regardé sans rien modifier, version 235. Empreinte identique (`628b372cd5d2`), carte « Ton voyage est terminé » et bilan affichés, 15 journées, même total que Budget, ouvrir le bilan n'enregistre rien.
- **Corrigé 1, ancien défaut** : de 601 à 1079 px de large (tablette, fenêtre moyenne), le texte du bouton « Ajouter » débordait du rond, sur toutes les pages. Les parcours mesuraient la page, pas le bouton : contrôle et test ajoutés.
- **Corrigé 2** : sur grand écran, la carte du bilan touchait le bloc du dessus.
- **Corrigé 3** : souvenir enregistré puis page changée aussitôt, le bilan rouvert glissait tout seul jusqu'à la journée. Le retour différé est annulé quand la page ou la fenêtre est rouverte.
- **Corrigé 4, ancien défaut** : météo injoignable, « Météo indisponible à… » sortait de la carte du jour sur grand écran.
- **Contrôlé** : parcours du bilan à 6 largeurs (258 sur 258), largeur, accueil, aujourd'hui, pièces jointes et « Mes séjours » ; sur la version juste avant la correction 4 ou 3 : iPhone, appli et visite guidée.
- **Sur la branche, pas en ligne. Pas vérifié** : un vrai téléphone, Android.
- **Tests** : `npm test` 857 sur 857. **Versions** : `app.js?v=238`, `app.css?v=238`, service worker `v298`.

### PROCHAINE ÉTAPE

Avec le « oui » de Mohamed, mettre ces corrections en ligne. Puis « Infos pratiques par destination ».

En attente de Mohamed : voir `NOTES_PROJET.md`, section 9.

## 20/12/2026 (Version 235 en ligne) — « Après le voyage » mis en ligne avec l'accord de Mohamed

**Branche :** `phase-2-securite`. **Outil :** Claude Code (appli de bureau Claude). Commit envoyé sur la branche.

### Ce qui a été fait

- **Accord** : « Oui, mets en ligne » (20/12). Pull Request n° 43, `main` = `19e7416`.
- **Avant** : base simulée 162 sur 162 dans les deux modes, démo essayée sur l'ordinateur.
- **En ligne** : 14 fichiers identiques à Git ; démo publique contrôlée (bilan, idées, documents, « Mes séjours », plafonds, création, heure de fin, carnet, carte). La carte a dépassé son délai une fois, puis 14 sur 14 relancée seule ; son code n'a pas changé.
- **À FAIRE : séjour de Mohamed pas regardé.** L'extension Claude de Chrome n'était plus reliée (4 essais, aucun navigateur connecté). Dernière empreinte connue, en version 231 : `628b372cd5d2`. Dans les essais fictifs, ouvrir le bilan n'enregistre rien.
- **Pas vérifié** : un vrai téléphone, Android.
- **Tests** : `npm test` 856 sur 856. **Versions** : `app.js?v=235`, `app.css?v=235`, service worker `v295`.

### PROCHAINE ÉTAPE

Dès que Chrome est relié : ouvrir le vrai séjour sans rien modifier, comparer l'empreinte (`628b372cd5d2`), vérifier la carte « Ton voyage est terminé » et le bilan. Puis proposer la suite : « Infos pratiques par destination » ou « Modèles de séjour ».

En attente de Mohamed : voir `NOTES_PROJET.md`, section 9.

## 20/12/2026 (Après le voyage) — bilan et souvenirs, construits avec des données fictives, à valider par Mohamed

**Branche :** `phase-2-securite`. **Outil :** Claude Code (appli de bureau Claude). Commit envoyé sur la branche.

### Ce qui a été fait

- **Choisi par Mohamed** (« Oui, commence »).
- **Fait** : page « Bilan du voyage », ouverte depuis une carte de l'accueil, dès le premier jour du séjour et après le retour. Jours, étapes, activités ; total, moyennes, catégories ; qui doit quoi ; souvenirs par journée.
- **Qui doit quoi** : mêmes chiffres que la page Budget (`budgetResult`, rempli par `updateBudgetUI`), jamais un second calcul. Seules les dépenses marquées payées comptent, et c'est écrit. Taux manquant : aucun montant, aucune moyenne. « Envoyer aux autres » ouvre le partage de l'appareil : rien ne part sans la personne.
- **Souvenirs** : `souvenirs` dans le séjour, `[{ id, date: « 2026-09-03 », texte }]`, absent tant qu'il n'y en a pas. Rangés par vraie date, à part des étapes : déplacer ou supprimer une étape n'en efface aucun. Deux personnes peuvent écrire en même temps. Photo ou PDF : sur l'appareil seulement.
- **Carnet PDF** : souvenirs dans leur journée, en option ; jamais avec « Masquer les informations privées ». Pas repris en dupliquant. Page de confidentialité complétée.
- **Pas fait** : marquer un remboursement comme réglé. Avec une autre devise, les taux bougent chaque jour et quelques centimes reviendraient.
- **Contrôlé** : nouveau parcours à 4 tailles (156 sur 156), douze autres parcours du site, base simulée 162 sur 162 dans les deux modes, et Safari sur l'iPhone simulé avec le clavier (après l'enregistrement, la page revient sur la bonne journée). Deux contrôles corrigés, pas le site : case cachée du carnet, délai trop court du clavier simulé.
- **Pas en ligne. Pas vérifié** : un vrai téléphone, Android.
- **Tests** : `npm test` 856 sur 856. **Versions** : `app.js?v=235`, `app.css?v=235`, service worker `v295`.

### PROCHAINE ÉTAPE

Montrer à Mohamed. Avec son « oui » : base simulée une dernière fois, Pull Request, fusion dans `main`, contrôle de la démo publique et de son séjour. Ne rien écrire dans son vrai séjour sans son accord.

En attente de Mohamed : voir `NOTES_PROJET.md`, section 9.

## 20/12/2026 (Version 231 en ligne) — « Des idées pour ma liste » mis en ligne avec l'accord de Mohamed

**Branche :** `phase-2-securite`. **Outil :** Claude Code (appli de bureau Claude). Commit envoyé sur la branche.

### Ce qui a été fait

- **Accord** : « Oui, mets en ligne » (20/12). Pull Request n° 42, `main` = `4e03aa6`.
- **Avant** : base simulée 162 sur 162 dans les deux modes, démo essayée sur l'ordinateur.
- **En ligne** : 9 fichiers identiques à Git ; démo publique contrôlée (idées, documents, « Mes séjours », plafonds, création, heure de fin, carnet, carte).
- **Séjour de Mohamed** : regardé sans rien modifier. Contenu identique à avant ; le bouton est caché, car le voyage est terminé.
- **Pas vérifié** : un vrai téléphone, Android.
- **Tests** : `npm test` 849 sur 849. **Versions** : `app.js?v=231`, `app.css?v=231`, service worker `v291`.

### PROCHAINE ÉTAPE

Demander à Mohamed la prochaine étape. Proposition : « Après le voyage » (bilan « qui doit quoi », souvenirs par journée).

En attente de Mohamed : voir `NOTES_PROJET.md`, section 9.

## 20/12/2026 (Préparatifs intelligents) — idées tirées du séjour, construites avec des données fictives, à valider par Mohamed

**Branche :** `phase-2-securite`. **Outil :** Claude Code (appli de bureau Claude). Commit envoyé sur la branche.

### Ce qui a été fait

- **Choisi par Mohamed** (« Oui, commence »).
- **Fait** : Préparatifs, bouton « Des idées pour ma liste » (liste « Tout le séjour », voyage non terminé). Idées selon le temps, l'étranger, la durée, les vols, l'hébergement, le planning, le type et le groupe ; chacune dit pourquoi. Rien n'est ajouté avant « Ajouter », et « Annuler » retire tout.
- **Temps** : estimé sur l'appareil avec la latitude et le mois (`usualWeather`), sans Internet, seulement si la ville est connue ou placée sur la carte. Sinon, demandé. Toujours modifiable. Ni l'altitude ni la mer ne sont connues.
- **Étranger** : coché seulement loin de la France ; près des frontières, pas deviné.
- **Sans doublon** : un préparatif déjà noté, même écrit autrement, n'est pas proposé (mots clés, listes des villes comprises).
- **Corrigé en regardant les écrans et les idées** : carte européenne proposée pour le Japon, tenue couvrante pour une cathédrale bretonne, grand vide sous le bouton, permis proposé alors qu'il était noté.
- **Données** : les préparatifs ajoutés ont la même forme que les autres, aucun champ nouveau. Règles Firebase inchangées. La création guidée garde sa liste fixe.
- **Contrôlé** : nouveau parcours à 4 tailles (108 sur 108), dix autres parcours du site, base simulée 162 sur 162 dans les deux modes, et Safari sur l'iPhone simulé (choix du temps, ajout, « Annuler »).
- **Pas en ligne. Pas vérifié** : un vrai téléphone, Android.
- **Tests** : `npm test` 849 sur 849. **Versions** : `app.js?v=231`, `app.css?v=231`, service worker `v291`.

### PROCHAINE ÉTAPE

Montrer à Mohamed. Avec son « oui » : base simulée une dernière fois, Pull Request, fusion dans `main`, contrôle de la démo publique et de son séjour.

En attente de Mohamed : voir `NOTES_PROJET.md`, section 9.

## 20/12/2026 (Version 227 en ligne) — « Documents de voyage » mis en ligne avec l'accord de Mohamed

**Branche :** `phase-2-securite`. **Outil :** Claude Code (appli de bureau Claude). Commit envoyé sur la branche.

### Ce qui a été fait

- **Accord** : « Oui, mets en ligne » (20/12). Pull Request n° 41, `main` = `f869379`.
- **Avant** : base simulée 162 sur 162 dans les deux modes, démo essayée sur l'ordinateur.
- **En ligne** : 10 fichiers identiques à Git ; démo publique contrôlée (documents, « Mes séjours », plafonds, création, heure de fin, carnet, carte).
- **Corrigé aussi en ligne** : le double appui sur « Enregistrer » n'ajoute plus deux fois une info, une réservation ou une étape.
- **Séjour de Mohamed** : regardé sans rien modifier. Contenu identique à avant, aucun document, aucun doublon dans les infos, réservations et étapes.
- **Pas vérifié** : un vrai téléphone, Android.
- **Tests** : `npm test` 842 sur 842. **Versions** : `app.js?v=227`, `app.css?v=227`, service worker `v287`.

### PROCHAINE ÉTAPE

Demander à Mohamed la prochaine étape. Proposition : « Préparatifs intelligents » (destination, saison, durée, type de voyage).

En attente de Mohamed : voir `NOTES_PROJET.md`, section 9.

## 20/12/2026 (Documents de voyage) — dates de fin de validité et alertes, construits avec des données fictives, à valider par Mohamed

**Branche :** `phase-2-securite`. **Outil :** Claude Code (appli de bureau Claude). Commit envoyé sur la branche.

### Ce qui a été fait

- **Choisi par Mohamed** (« Oui, commence »).
- **Fait** : Carnet, rubrique « Infos utiles », en premier : type, personne (facultatif), date de fin. États : expiré, expire avant le départ, pendant le séjour, valable jusqu'au retour. Passeport : signalé s'il expire moins de 6 mois après le retour (certains pays le demandent). Voyage terminé : aucune alerte.
- **Accueil** : un document à vérifier passe en premier dans « À faire », et y mène.
- **Vie privée** : jamais le numéro ; un texte qui y ressemble est refusé. La fenêtre dit que les personnes du séjour voient la liste. Page de confidentialité complétée.
- **Données** : `travelDocuments` dans le séjour, absent tant qu'il n'y en a pas. Deux personnes peuvent en ajouter en même temps. Pas repris en dupliquant, pas dans le carnet PDF. Règles Firebase inchangées.
- **Défaut déjà en ligne, trouvé et corrigé** : un double appui sur « Enregistrer » ajoutait deux fois une info, une réservation ou une étape. Une fenêtre qui se ferme n'accepte plus de clic (toutes les fenêtres). Les doublons déjà créés ne sont pas touchés.
- **Contrôlé** : nouveau parcours à 4 tailles (104 sur 104), double appui (8 sur 8 ; la version en ligne en rate 3), les autres parcours du site, base simulée 162 sur 162 dans les deux modes, et Safari sur l'iPhone simulé (case de date vide : « Choisir » y est écrit).
- **Pas en ligne. Pas vérifié** : un vrai téléphone, Android.
- **Tests** : `npm test` 842 sur 842. **Versions** : `app.js?v=227`, `app.css?v=227`, service worker `v287`.

### PROCHAINE ÉTAPE

Montrer à Mohamed. Avec son « oui » : base simulée une dernière fois, Pull Request, fusion dans `main`, contrôle de la démo publique et de son séjour. Ne rien ajouter dans son vrai séjour sans son accord.

En attente de Mohamed : voir `NOTES_PROJET.md`, section 9.

## 20/12/2026 (Version 221 en ligne) — « Mes séjours » mis en ligne avec l'accord de Mohamed

**Branche :** `phase-2-securite`. **Outil :** Claude Code (appli de bureau Claude). Commit envoyé sur la branche.

### Ce qui a été fait

- **Accord** : « Oui, mets en ligne » (20/12). Pull Request n° 40, `main` = `d7686ed`.
- **Avant** : base simulée 162 sur 162 dans les deux modes ; dupliquer essayé dans Safari sur l'iPhone simulé (copie sans dates, original non modifié).
- **En ligne** : 9 fichiers identiques à Git ; démo publique contrôlée (« Mes séjours », plafonds, création, heure de fin, carnet, carte).
- **Séjour de Mohamed** : regardé sans rien modifier. Contenu identique à avant, rangé dans « Passés », pas archivé.
- **Un contrôle instable, expliqué** : « fin avant le début » ratait parfois quand l'ordinateur était chargé. L'activité était bien refusée, mais le message s'effaçait : à l'ouverture de la fenêtre, `openModal` règle les champs d'heure à la première image (`syncPickerControls`) et efface les messages. Le contrôle validait avant cette image, ce qu'une personne ne peut pas faire. Contrôle corrigé (il attend le curseur), 5 passages sur 5 sous la même charge. Site non modifié.
- **Pas vérifié** : un vrai téléphone, Android ; archiver et dupliquer dans le vrai compte (pas sans son accord).
- **Tests** : `npm test` 832 sur 832. **Versions** : `app.js?v=221`, `app.css?v=221`, service worker `v281`.

### PROCHAINE ÉTAPE

Demander à Mohamed la prochaine étape. Proposition : « Documents de voyage » (type et date de fin seulement, jamais de numéro).

En attente de Mohamed : voir `NOTES_PROJET.md`, section 9.

## 20/12/2026 (Mes séjours) — page « Mes séjours », archiver et dupliquer, construits avec des données fictives, à valider par Mohamed

**Branche :** `phase-2-securite`. **Outil :** Claude Code (appli de bureau Claude). Commit envoyé sur la branche.

### Ce qui a été fait

- **Choisi par Mohamed** (« Mes séjours »).
- **Fait** : une page avec les séjours en cours, à venir, passés et archivés. Une carte par séjour : photo, dates, avancement, prochaine chose à faire. Accès : menu sur ordinateur, « Changer » puis « Voir tous mes séjours », et Réglages.
- **Archiver** : une marque personnelle dans le séjour (`archivedBy`, une empreinte du compte, pas son identifiant). Rien n'est supprimé. Dans un séjour partagé, il n'est rangé que pour soi. Séjour fermé : relu puis réécrit en une seule opération (`setArchived`, `js/firebase-sync.js`). Séjour ouvert : enregistrement normal.
- **Dupliquer** : toujours un nouveau séjour. Préparatifs (décochés) et villes, en option prénoms et plafonds. Jamais de dates, activités, vols, réservations, dépenses, infos utiles ni pièces jointes. L'original n'est jamais écrit.
- **Défaut trouvé et corrigé** : une relecture de la liste finie juste après un archivage remettait l'ancienne liste à l'écran.
- **Contrôlé** : nouveau parcours à 4 tailles (88 sur 88) avec contenu des séjours comparé avant et après ; archiver dans Safari sur l'iPhone simulé ; vraies règles de sécurité n° 1 et n° 2 avec le vrai outil Firebase (personne invitée, deux personnes en même temps, inconnue refusée, séjour supprimé) : base simulée 162 sur 162 dans les deux modes.
- **Pas en ligne. Pas vérifié** : un vrai téléphone, Android, dupliquer dans Safari.
- **Tests** : `npm test` 832 sur 832. **Versions** : `app.js?v=221`, `app.css?v=221`, service worker `v281`.

### PROCHAINE ÉTAPE

Montrer à Mohamed. Avec son « oui » : base simulée une dernière fois, Pull Request, fusion dans `main`, contrôle de la démo publique et de son séjour. Ne rien archiver ni dupliquer dans son vrai compte sans son accord.

En attente de Mohamed : voir `NOTES_PROJET.md`, section 9.

## 20/12/2026 (Version 218 en ligne) — plafonds du budget mis en ligne

**Branche :** `phase-2-securite`. **Outil :** Claude Code (appli de bureau Claude). Commit envoyé sur la branche.

### Ce qui a été fait

- **En ligne** : Pull Request n° 39 fusionnée après le « Oui, mets en ligne » de Mohamed. `main` = `4d40962`, version `?v=218`, 8 fichiers servis comparés, tous identiques.
- **Avant la mise en ligne** : plafond de 750,50 € saisi avec la virgule dans Safari, sur l'iPhone simulé, calcul juste ; base simulée 160 sur 160 dans les deux modes.
- **Démo publique en ligne** : plafond dépassé, alerte sur l'accueil, puis vidé ; création, heure de fin, carnet en PDF et carte toujours bons (62 sur 62).
- **Vrai compte** de Mohamed : fenêtre ouverte puis refermée, aucun plafond enregistré, contenu identique (empreinte).
- **Pas vérifié** : un vrai téléphone, Android.
- **Tests** : `npm test` 824 sur 824. **Versions** : `app.js?v=218`, `app.css?v=218`, service worker `v278`.

### PROCHAINE ÉTAPE

Choisir la suite avec Mohamed dans `docs/FEUILLE-DE-ROUTE.md`. Avant d'ajouter encore : l'essai de toutes les nouveautés du 20/12 sur son vrai iPhone.

En attente de Mohamed : voir `NOTES_PROJET.md`, section 9.

## 20/12/2026 (Plafonds du budget) — plafonds du budget construits avec des données fictives, à valider par Mohamed

**Branche :** `phase-2-securite`. **Outil :** Claude Code (appli de bureau Claude). Commit envoyé sur la branche.

### Ce qui a été fait

- **Choisi par Mohamed** (« Oui, commence »).
- **Fait** : dans Budget, une carte « Plafonds » : un montant pour tout le séjour, un par catégorie, tous facultatifs. Une barre par plafond, avec « reste 45 € » ou « dépassé de 20 € ». Avertissement à partir de 80 %. Sur l'accueil, l'alerte la plus importante, qui ouvre le budget.
- **Règles** : toutes les dépenses prévues comptent, payées ou non. Rien n'est bloqué. Les catégories peuvent dépasser le séjour entier : c'est dit dans la fenêtre.
- **Devises** : les plafonds gardent leur devise et sont convertis à l'affichage. Taux manquant : gardés, jamais comparés à tort ; les dépenses non comptées sont annoncées.
- **Données** : un champ nouveau, `budgetLimits`, absent s'il n'y a aucun plafond. Règles Firebase inchangées (un champ inconnu est accepté). Partage : gardé avec les changements de l'autre personne ; changé par les deux, la personne choisit.
- **Trouvé sur les images et corrigé** : barres de 44 px qui cachaient le texte. Le parcours contrôle maintenant leur hauteur et les chevauchements.
- **Contrôlé** : nouveau parcours à 4 tailles (88 sur 88), autres pages, base simulée 160 sur 160 dans les deux modes.
- **Pas en ligne. Pas vérifié** : Safari, un vrai téléphone, Android.
- **Tests** : `npm test` 824 sur 824. **Versions** : `app.js?v=218`, `app.css?v=218`, service worker `v278`.

### PROCHAINE ÉTAPE

Montrer à Mohamed. Avec son « oui » : base simulée une dernière fois, Pull Request, fusion dans `main`, contrôle de la démo publique et de son séjour.

En attente de Mohamed : voir `NOTES_PROJET.md`, section 9.

## 20/12/2026 (Version 216 en ligne) — création guidée d'un séjour mise en ligne

**Branche :** `phase-2-securite`. **Outil :** Claude Code (appli de bureau Claude). Commit envoyé sur la branche.

### Ce qui a été fait

- **En ligne** : Pull Request n° 38 fusionnée après le « Oui, mets en ligne » de Mohamed. `main` = `8937d49`, version `?v=216`, 9 fichiers servis comparés, tous identiques (une réponse 503 de GitHub au premier essai, refait).
- **Avant la mise en ligne** : création complète dans Safari sur l'iPhone simulé ; base simulée 160 sur 160 dans les deux modes.
- **Démo publique en ligne** : pas de création, question claire ; heure de fin, carnet en PDF et carte toujours bons (48 sur 48).
- **Vrai compte** de Mohamed : fenêtre ouverte puis refermée, aucun séjour créé, contenu identique (empreinte).
- **Pas vérifié** : une création avec un vrai compte sur le site en ligne, un vrai téléphone, Android.
- **Tests** : `npm test` 817 sur 817. **Versions** : `app.js?v=216`, `app.css?v=216`, service worker `v276`.

### PROCHAINE ÉTAPE

Choisir la suite avec Mohamed dans `docs/FEUILLE-DE-ROUTE.md` (proposé avant : budget avec plafond). Essai sur son vrai iPhone toujours utile.

En attente de Mohamed : voir `NOTES_PROJET.md`, section 9.

## 20/12/2026 (Création guidée) — création d'un séjour en trois écrans, construite avec des données fictives, à valider par Mohamed

**Branche :** `phase-2-securite`. **Outil :** Claude Code (appli de bureau Claude). Commit envoyé sur la branche.

### Ce qui a été fait

- **Choisi par Mohamed** (« Création guidée »).
- **Fait** : « Nouveau séjour » ouvre trois écrans. Où et quand : nom, dates, villes avec leur jour d'arrivée. Avec qui : groupe et prénoms. Quel type : préparatifs proposés, à décocher si besoin. Aussi au premier lancement.
- **Journées** : chaque ville dure jusqu'à l'arrivée dans la suivante. Chaque journée appartient à une seule étape, aucune n'est oubliée.
- **Sûreté** : toujours un nouvel identifiant dans l'espace de la personne (`writeNewTrip`, `js/firebase-sync.js`) : aucun séjour existant ne peut être remplacé. Double clic : un seul séjour. Échec ou réseau coupé : la fenêtre reste ouverte avec la saisie. Fenêtre fermée puis rouverte : saisie gardée, jamais pour un autre compte.
- **Code** : calculs dans `js/nouveau-sejour.js`, écrans dans `js/app.js` (« NOUVEAU SÉJOUR EN TROIS ÉCRANS »). Aucun champ nouveau, règles Firebase inchangées.
- **Trouvé sur l'iPhone simulé et corrigé** : Safari ne montre rien dans une date vide, « Choisir » y est écrit.
- **Contrôlé** : nouveau parcours à 4 tailles (124 sur 124), anciens parcours de création (compte sans séjour, séjour supprimé, séjour partagé, sans connexion), autres pages, base simulée 160 sur 160 dans les deux modes (avant deux derniers réglages de texte et de style : à refaire avant la mise en ligne).
- **Pas en ligne. Pas vérifié** : un vrai téléphone, Android.
- **Tests** : `npm test` 817 sur 817. **Versions** : `app.js?v=216`, `app.css?v=216`, service worker `v276`.

### PROCHAINE ÉTAPE

Montrer à Mohamed. Avec son « oui » : base simulée une dernière fois, Pull Request, fusion dans `main`, contrôle de la démo publique et de son séjour. Ne pas créer de séjour dans son vrai compte sans son accord.

En attente de Mohamed : voir `NOTES_PROJET.md`, section 9.

## 20/12/2026 (Version 212 en ligne) — heure de fin facultative mise en ligne

**Branche :** `phase-2-securite`. **Outil :** Claude Code (appli de bureau Claude). Commit envoyé sur la branche.

### Ce qui a été fait

- **En ligne** : Pull Request n° 37 fusionnée après le « Oui, mets en ligne » de Mohamed. `main` = `4317d21`, version `?v=212`, 9 fichiers servis comparés, tous identiques.
- **Avant la mise en ligne** : base simulée 160 sur 160 dans les deux modes.
- **Démo publique en ligne** : heure de fin saisie par le formulaire, chevauchement signalé, carnet en PDF et carte (40 sur 40).
- **Vrai compte** de Mohamed : sans rien modifier, contenu identique (empreinte), champ « Fin » présent.
- **Pas vérifié** : un vrai téléphone, Android, l'import dans un vrai calendrier.
- **Tests** : `npm test` 811 sur 811. **Versions** : `app.js?v=212`, `app.css?v=212`, service worker `v272`.

### PROCHAINE ÉTAPE

Choisir la suite avec Mohamed dans `docs/FEUILLE-DE-ROUTE.md`. Utile avant d'aller plus loin : un essai sur son vrai iPhone.

En attente de Mohamed : voir `NOTES_PROJET.md`, section 9.

## 20/12/2026 (Heure de fin) — heure de fin facultative d'une activité, construite avec des données fictives, à valider par Mohamed

**Branche :** `phase-2-securite`. **Outil :** Claude Code (appli de bureau Claude). Commit envoyé sur la branche.

### Ce qui a été fait

- **Choisi par Mohamed** (« Oui, commence »).
- **Fait** : un champ « Fin », facultatif, quand on ajoute ou modifie une activité. Le planning montre « 10:00 – 12:00 ». Une fin avant le début est refusée ; une soirée peut finir après minuit (22:00 – 01:00).
- **Alertes plus justes** : « commence avant la fin de « Musée » », même si une activité plus ancienne n'est pas finie. Le temps de trajet se compte depuis la fin quand elle est connue.
- **Aussi** : vraie durée dans le calendrier exporté (une heure sinon), « En cours, jusqu'à 12:30 » dans le mode « Aujourd'hui », « (jusqu'à 11:30) » dans le carnet en PDF.
- **Données** : un champ nouveau, `heureFin`, sur une activité. Absent si la fin n'est pas remplie : les séjours existants ne changent pas. Règles Firebase inchangées.
- **Contrôlé** : nouveau parcours à 4 tailles (68 sur 68), autres pages et démo, base simulée 160 sur 160 dans les deux modes. Dernier réglage ensuite : largeur des heures dans le formulaire de modification, revérifiée sur les pages concernées.
- **Pas en ligne. Pas vérifié** : un vrai téléphone, Android, l'import du fichier dans un vrai calendrier.
- **Tests** : `npm test` 811 sur 811. **Versions** : `app.js?v=212`, `app.css?v=212`, service worker `v272`.

### PROCHAINE ÉTAPE

Montrer à Mohamed. Avec son « oui » : base simulée une dernière fois, Pull Request, fusion dans `main`, contrôle de la démo publique et de son séjour.

En attente de Mohamed : voir `NOTES_PROJET.md`, section 9.

## 20/12/2026 (Journées ajoutées) — journées manquantes ajoutées au séjour de Mohamed, avec son accord

**Branche :** `phase-2-securite`. **Outil :** Claude Code (appli de bureau Claude). Commit envoyé sur la branche.

### Ce qui a été fait

- **Accord de Mohamed** : « Oui, ajoute-les ».
- **Fait dans son vrai séjour**, depuis son navigateur, avec la fonction du site (`addManagedDay`) : 12 journées vides, 5 pour la deuxième étape et 7 pour la troisième, d'après leurs dates.
- **Contrôlé sur le serveur** : seules les listes de journées de ces deux étapes ont changé ; le reste du séjour est identique à la copie prise juste avant. Cette copie, gardée dans son navigateur, est retirée après le contrôle.
- **À savoir** : le fichier `GetReady-copie-2026-12-20.zip` contient le code du site, pas les séjours. Pour une copie d'un séjour : Réglages, export.
- **Remarque** : une journée du voyage, entre la première et la deuxième étape, n'appartient à aucune étape. Dit à Mohamed, rien changé.
- **Tests** : `npm test` 805 sur 805. **Versions** : `app.js?v=209`, `app.css?v=209`, service worker `v269`.

### PROCHAINE ÉTAPE

Avec l'accord de Mohamed : heure de fin facultative d'une activité, pour signaler les vrais chevauchements.

En attente de Mohamed : voir `NOTES_PROJET.md`, section 9.

## 20/12/2026 (Version 209 en ligne) — carnet de voyage en PDF mis en ligne

**Branche :** `phase-2-securite`. **Outil :** Claude Code (appli de bureau Claude). Commit envoyé sur la branche.

### Ce qui a été fait

- **En ligne** : Pull Request n° 36 fusionnée après le « Oui, mets en ligne » de Mohamed. `main` = `4b11d6d`, version `?v=209`, 9 fichiers servis comparés, tous identiques.
- **Démo publique en ligne** : carnet créé, annoncé comme un exemple, vrai PDF de plusieurs pages, et carte (28 sur 28).
- **Vrai compte** de Mohamed : carnet créé dans la page sans imprimer, puis retiré ; toutes les étapes présentes, contenu du séjour identique (empreinte). Son carnet est court : seules 2 journées existent, les autres étapes n'en ont pas.
- **Pas vérifié** : un vrai téléphone, Android, Firefox, une vraie imprimante.
- **Tests** : `npm test` 805 sur 805. **Versions** : `app.js?v=209`, `app.css?v=209`, service worker `v269`.

### PROCHAINE ÉTAPE

Avec l'accord de Mohamed : heure de fin facultative d'une activité, pour signaler les vrais chevauchements.

En attente de Mohamed : voir `NOTES_PROJET.md`, section 9.

## 20/12/2026 (Carnet en PDF) — carnet de voyage en PDF construit avec des données fictives, à valider par Mohamed

**Branche :** `phase-2-securite`. **Outil :** Claude Code (appli de bureau Claude). Commit envoyé sur la branche.

### Ce qui a été fait

- **Demandé par Mohamed** (« Oui, construis le carnet en PDF »).
- **Fait** : bouton « Carnet en PDF » dans Itinéraire et dans Carnet. Couverture, planning jour par jour (activités, vols, trajets, réservations, durées à pied), puis vols et trajets, réservations, infos utiles. Préparatifs et budget en option.
- **Comment** : le document est construit dans la page (`js/carnet-pdf.js`), puis la fenêtre d'impression de l'appareil l'enregistre en PDF. Aucun outil ajouté, rien d'envoyé, marche hors connexion.
- **Vie privée** : « Masquer les informations privées » retire références, places, notes, noms des trajets (ils peuvent contenir une référence) et infos utiles. Hébergements, dates, participants et textes des activités restent. Le lien d'un billet n'est jamais écrit. Réservations annulées absentes. Pièces jointes pas reprises.
- **Trouvé sur l'iPhone simulé et corrigé** : titres seuls en bas de page (Safari), nom du fichier, voile flou sur le titre dans l'appli installée, « quai — ».
- **Contrôlé** : contenu (8 tests), vrais PDF de Chrome à 4 tailles (72 sur 72, dont 120 activités sur plusieurs pages), démo publique, aperçu d'impression de Safari et de l'appli installée sur l'iPhone simulé, autres pages, base simulée 160 sur 160 dans les deux modes.
- **Pas en ligne. Pas vérifié** : un vrai téléphone, Android, une vraie imprimante, Firefox.
- **Tests** : `npm test` 805 sur 805. **Versions** : `app.js?v=209`, `app.css?v=209`, service worker `v269`.

### PROCHAINE ÉTAPE

Montrer le PDF à Mohamed. Avec son « oui » : Pull Request, fusion dans `main`, contrôle de la démo publique et de son séjour. Ensuite : heure de fin facultative d'une activité.

En attente de Mohamed : voir `NOTES_PROJET.md`, section 9.

## 20/12/2026 (Version 204 en ligne) — alertes du planning mises en ligne

**Branche :** `phase-2-securite`. **Outil :** Claude Code (appli de bureau Claude). Commit envoyé sur la branche.

### Ce qui a été fait

- **En ligne** : Pull Request n° 35 fusionnée après le « Oui, mets en ligne » de Mohamed. `main` = `dad91e2`, version `?v=204`, 8 fichiers servis comparés, tous identiques (au premier essai, GitHub a répondu 503 pour `js/app.js` ; refait ensuite).
- **Avant la mise en ligne** : base simulée 160 sur 160 dans les deux modes.
- **Démo publique en ligne** : alertes à 4 tailles, clair et sombre (48 sur 48), et carte (14 sur 14). Aucune alerte dans la démo au départ.
- **Vrai compte** de Mohamed, sans rien modifier : contenu identique (empreinte), aucune alerte.
- **Pas vérifié** : un vrai téléphone, Android.
- **Tests** : `npm test` 797 sur 797. **Versions** : `app.js?v=204`, `app.css?v=204`, service worker `v264`.

### PROCHAINE ÉTAPE

Avec l'accord de Mohamed : carnet de voyage en PDF, ou heure de fin facultative d'une activité.

En attente de Mohamed : voir `NOTES_PROJET.md`, section 9.

## 20/12/2026 (Alertes du planning) — alertes du planning construites avec des données fictives, à valider par Mohamed

**Branche :** `phase-2-securite`. **Outil :** Claude Code (appli de bureau Claude). Commit envoyé sur la branche.

### Ce qui a été fait

- **Choisi par Mohamed** (« Alertes du planning »).
- **Fait** : entre deux activités, « même heure que l'activité précédente » ou « environ 50 min à pied, mais seulement 30 min entre les deux ». Sous le titre du jour, « Journée chargée » à partir de 7 activités ou de 2 h de marche. Un triangle sur la date, lu « horaires à vérifier ».
- **Choix** : les activités n'ont qu'une heure de début. On ne signale que ce qui est sûr ; les vrais chevauchements demanderaient une heure de fin (ajoutée à la feuille de route). Trop loin à pied : signalé seulement si même à 60 km/h de moyenne c'est trop court.
- **Code** : `js/alertes.js` (`dayAlerts`), `walkEstimate` dans `js/carte.js`. Rien n'est bloqué ni modifié, rien n'est envoyé, aucun champ nouveau.
- **Pas pris en compte** : vols, trains et réservations (ils doublent souvent une activité, d'où de fausses alertes).
- **Contrôlé** : nouveau parcours à 4 tailles (48 sur 48, couleur en mode sombre comprise : les alertes y étaient grises, corrigé) ; autres pages (1 028 sur 1 028) ; base simulée 160 sur 160 dans les deux modes.
- **Pas en ligne. Pas vérifié** : un vrai téléphone, Android.
- **Tests** : `npm test` 797 sur 797. **Versions** : `app.js?v=204`, `app.css?v=204`, service worker `v264`.

### PROCHAINE ÉTAPE

Montrer à Mohamed. Avec son « oui » : Pull Request, fusion dans `main`, contrôle de la démo publique et de son séjour. Ensuite : carnet en PDF, ou heure de fin facultative.

En attente de Mohamed : voir `NOTES_PROJET.md`, section 9.

## 20/12/2026 (Version 202 en ligne) — durée à pied mise en ligne

**Branche :** `phase-2-securite`. **Outil :** Claude Code (appli de bureau Claude). Commit envoyé sur la branche.

### Ce qui a été fait

- **En ligne** : Pull Request n° 34 fusionnée après le « Oui, mets en ligne » de Mohamed. `main` = `d069079`, version `?v=202`, 7 fichiers servis comparés, tous identiques.
- **Démo publique en ligne** : durées affichées entre des activités placées pour l'essai, et carte, téléphone et ordinateur (24 sur 24). Dans la démo, les activités ne sont pas placées : aucune durée ne s'y voit au départ.
- **Vrai compte** de Mohamed, sans rien modifier : contenu identique (empreinte).
- **Pas vérifié** : un vrai téléphone, Android, la justesse hors des villes.
- **Tests** : `npm test` 792 sur 792. **Versions** : `app.js?v=202`, `app.css?v=202`, service worker `v262`.

### PROCHAINE ÉTAPE

La carte du lot 3 est complète. Choisir la suite avec Mohamed dans `docs/FEUILLE-DE-ROUTE.md`.

En attente de Mohamed : voir `NOTES_PROJET.md`, section 9.

## 20/12/2026 (Durée à pied) — durée à pied entre deux activités, construite avec des données fictives, à valider par Mohamed

**Branche :** `phase-2-securite`. **Outil :** Claude Code (appli de bureau Claude). Commit envoyé sur la branche.

### Ce qui a été fait

- **Choisi par Mohamed** (« Calcul sans Internet »).
- **Fait** : dans le planning, entre deux activités placées sur la carte, une ligne « environ 10 min à pied ». Au-delà d'une heure, la distance : « environ 20 km, loin à pied ». Si un des deux lieux n'est pas placé, rien ne s'affiche.
- **Calcul** : `walkLabel` (`js/carte.js`), ligne droite x 1,23 à 4,5 km/h, arrondi à 5 minutes. Rien n'est envoyé, cela marche sans réseau. Voiture, vélo et transports : toujours « Trajet du jour » (Google Maps).
- **Données** : aucun champ nouveau. Règles Firebase et page de confidentialité inchangées.
- **Petit défaut ancien corrigé** : sur téléphone, le trait de la frise passait 6 px à côté des points.
- **Contrôlé** : nouveau parcours à 4 tailles (40 sur 40) ; autres pages et démo (1 002 sur 1 002) ; base simulée 160 sur 160 dans les deux modes.
- **Pas en ligne. Pas vérifié** : un vrai téléphone, Android, la justesse en montagne ou à la campagne (mesures faites en ville).
- **Tests** : `npm test` 792 sur 792. **Versions** : `app.js?v=202`, `app.css?v=202`, service worker `v262`.

### PROCHAINE ÉTAPE

Montrer à Mohamed. Avec son « oui » : Pull Request, fusion dans `main`, contrôle de la démo publique et de son séjour. Puis choisir la suite dans `docs/FEUILLE-DE-ROUTE.md`.

En attente de Mohamed : voir `NOTES_PROJET.md`, section 9.

## 20/12/2026 (Temps de trajet : recherche) — temps de trajet, solutions gratuites comparées, rien de construit

**Branche :** `phase-2-securite`. **Outil :** Claude Code (appli de bureau Claude). Commit envoyé sur la branche.

### Ce qui a été fait

- **Demandé par Mohamed** (« Oui, commence »). Recherche seulement, avec des lieux publics (Montréal, Paris, Osaka, Kyoto, Saint-Malo).
- **Calcul sur l'appareil, sans Internet** (distance à vol d'oiseau, détour moyen, vitesse moyenne), comparé à 12 vrais trajets. À pied : écart médian 7 %, pire 15 %. Vélo : 14 %, pire 64 %. Voiture (14 trajets) : 29 %, pire 140 %. Les moyennes sont réglées sur ces mêmes trajets : l'écart réel sera un peu plus grand.
- **Service FOSSGIS** (`routing.openstreetmap.de`) : gratuit, sans clé, à pied, vélo et voiture, appelable depuis le site. Règles : 1 demande par seconde au plus, mention des sources, aucune garantie, arrêt possible sans préavis. Il reçoit les positions des lieux et l'adresse IP ; durée de conservation non trouvée.
- **openrouteservice** : 2 000 trajets par jour annoncés gratuits, mais avec une clé, donc un passage par le relais. Chiffre lu dans un résumé de recherche, page officielle non lisible.
- **Transports en commun** : aucune de ces solutions ne les donne. Google Maps reste la réponse (« Trajet du jour »).
- **Conseil** : durée à pied calculée sur l'appareil, « environ 12 min à pied », et Google Maps pour le reste.
- **Tests** : `npm test` 791 sur 791. **Versions** : `app.js?v=200`, `app.css?v=200`, service worker `v260`.

### PROCHAINE ÉTAPE

Décision de Mohamed : durée à pied calculée sur l'appareil (conseil), ou durées exactes demandées au service FOSSGIS au toucher.

En attente de Mohamed : voir `NOTES_PROJET.md`, section 9.

## 20/12/2026 (Version 200 en ligne) — déplacement des activités mis en ligne

**Branche :** `phase-2-securite`. **Outil :** Claude Code (appli de bureau Claude). Commit envoyé sur la branche.

### Ce qui a été fait

- **En ligne** : Pull Request n° 33 fusionnée après le « Oui, mets en ligne » de Mohamed. `main` = `06c8a89`, version `?v=200`, 8 fichiers servis comparés, tous identiques.
- **Trouvé et corrigé juste avant** : deux personnes qui envoient la même activité vers deux étapes différentes la retrouvaient en double. `mergeTripVersions` (`js/firebase-sync.js`) renvoie maintenant au choix entre deux versions. Huit cas essayés sur le vrai code : aucune activité perdue, aucune en double.
- **Avant la mise en ligne** : base simulée 160 sur 160 dans les deux modes.
- **Démo publique en ligne** : déplacer puis annuler, et carte, téléphone et ordinateur (28 sur 28).
- **Vrai compte** de Mohamed, sans rien modifier : contenu identique (empreinte). Son séjour n'a pas encore d'activité, donc pas de poignée à y voir.
- **Pas vérifié** : un vrai téléphone, Android.
- **Tests** : `npm test` 791 sur 791. **Versions** : `app.js?v=200`, `app.css?v=200`, service worker `v260`.

### PROCHAINE ÉTAPE

Avec l'accord de Mohamed : temps de trajet estimés entre deux lieux (budget 0 € : choisir d'abord comment les calculer, sans envoyer de données inutiles).

En attente de Mohamed : voir `NOTES_PROJET.md`, section 9.

## 20/12/2026 (Déplacer une activité) — déplacer une activité d'un jour à l'autre, construit avec des données fictives, à valider par Mohamed

**Branche :** `phase-2-securite`. **Outil :** Claude Code (appli de bureau Claude). Commit envoyé sur la branche.

### Ce qui a été fait

- **Choisi par Mohamed** (« Oui, commence »).
- **Fait** : une poignée sur chaque activité du planning. La toucher (ou Entrée au clavier) ouvre la fenêtre « Déplacer l'activité » avec toutes les journées, étape par étape. La faire glisser sur une date la déplace dans la même étape. Près du bord de l'écran, la page défile toute seule.
- **Après le déplacement** : message « Déplacé au … » avec « Annuler ». L'heure, le lien et la position ne changent pas. Échap ou lâcher ailleurs : rien ne bouge.
- **Données** : aucun champ nouveau. Règles Firebase inchangées.
- **Corrigé pendant les essais** : la page défilait encore quand le doigt était déjà sur une date ; texte trop serré à 320 px (les deux icônes passent l'une sous l'autre).
- **Contrôlé** : nouveau parcours à 4 tailles, au doigt et à la souris (98 sur 98) ; autres pages (1 174 sur 1 174) ; démo publique ; vrai geste dans Safari sur l'iPhone simulé ; base simulée 160 sur 160 dans les deux modes.
- **Pas en ligne. Pas vérifié** : un vrai téléphone, Android, deux personnes qui déplacent la même activité en même temps.
- **Tests** : `npm test` 790 sur 790. **Versions** : `app.js?v=199`, `app.css?v=199`, service worker `v259`.

### PROCHAINE ÉTAPE

Montrer à Mohamed. Avec son « oui » : Pull Request, fusion dans `main`, contrôle de la démo publique et de son séjour. Ensuite : temps de trajet estimés entre deux lieux.

En attente de Mohamed : voir `NOTES_PROJET.md`, section 9.

## 20/12/2026 (Version 197 en ligne) — ouverture rapide de la carte en ligne

**Branche :** `phase-2-securite`. **Outil :** Claude Code (appli de bureau Claude). Commit envoyé sur la branche.

### Ce qui a été fait

- **En ligne** : Pull Request n° 32 fusionnée après le « Oui, mets en ligne » de Mohamed. `main` = `75ba249`, version `?v=197`, 6 fichiers servis comparés, tous identiques.
- **Avant la mise en ligne** : base simulée 160 sur 160 dans les deux modes.
- **En ligne, animations actives** : la carte s'ouvre directement sur l'étape, téléphone et ordinateur (8 sur 8) ; démo publique (14 sur 14).
- **Vrai compte** de Mohamed, sans rien modifier : contenu identique (empreinte), carte tout de suite sur Osaka.
- **Pas vérifié** : un vrai téléphone, Android.
- **Tests** : `npm test` 786 sur 786. **Versions** : `app.js?v=197`, `app.css?v=197`, service worker `v257`.

### PROCHAINE ÉTAPE

Avec l'accord de Mohamed : déplacer une activité d'un jour à l'autre (glisser-déposer, et un bouton pour le clavier). Ensuite : temps de trajet estimés.

En attente de Mohamed : voir `NOTES_PROJET.md`, section 9.

## 20/12/2026 (Version 196 en ligne) — « Voir sur la carte » en ligne, ouverture plus rapide prête sur la branche

**Branche :** `phase-2-securite`. **Outil :** Claude Code (appli de bureau Claude). Commit envoyé sur la branche.

### Ce qui a été fait

- **En ligne** : Pull Request n° 31 fusionnée après le « Oui, mets en ligne » de Mohamed. `main` = `51600e4`, version `?v=196`, 9 fichiers servis comparés, tous identiques.
- **Démo publique en ligne** : planning sans carte Google, bouton vers la bonne étape, téléphone et ordinateur (14 sur 14).
- **Vrai compte** de Mohamed, sans rien modifier : contenu identique (empreinte), bouton et carte sur Osaka, rien envoyé à Google avant d'ouvrir le Carnet.
- **Trouvé en ligne** : à la première ouverture, la carte partait de l'Europe et volait jusqu'à l'étape en 4,6 s (ordinateur) à 6,3 s (taille téléphone). Pas vu avant : les parcours Chrome coupent les animations.
- **Corrigé sur la branche, pas en ligne** (`js/carte.js`, version 197) : la première ouverture va directement au bon endroit ; changer d'étape reste animé. Comparé avec la version en ligne, animations actives.
- **À refaire avant la prochaine mise en ligne** : base simulée, dans les deux modes. **Pas vérifié** : un vrai téléphone, Android.
- **Tests** : `npm test` 786 sur 786. **Versions** : `app.js?v=197`, `app.css?v=197`, service worker `v257`.

### PROCHAINE ÉTAPE

Mettre en ligne l'ouverture rapide de la carte avec le « oui » de Mohamed (seule, ou avec la prochaine nouveauté). Ensuite : déplacer une activité d'un jour à l'autre, temps de trajet.

En attente de Mohamed : voir `NOTES_PROJET.md`, section 9.

## 20/12/2026 (Voir sur la carte) — petite carte Google du planning remplacée par un bouton, à mettre en ligne

**Branche :** `phase-2-securite`. **Outil :** Claude Code (appli de bureau Claude). Commit envoyé sur la branche.

### Ce qui a été fait

- **Choisi par Mohamed** (« Oui, remplace-la »).
- **Planning** : plus de carte Google. Un bouton « Voir sur la carte » ouvre la carte du séjour, cadrée sur l'étape. Toucher une activité l'y montre ; si elle n'a pas de position, la fenêtre « Placer sur la carte » s'ouvre.
- **Renommé** : le lien Google Maps « Voir 2 lieux sur la carte » devient « Trajet du jour », pour ne pas le confondre avec le nouveau bouton.
- **Défaut ancien trouvé et corrigé** : la carte Google du Carnet se chargeait dès l'ouverture du site, même sans ouvrir le Carnet. Le lieu choisi partait donc à Google. Elle ne se charge maintenant que dans le Carnet, rubrique « Infos ». Page de confidentialité précisée.
- **Contrôlé** : nouveau parcours à 4 tailles (68 sur 68) ; itinéraire, carte, iPhone, largeurs, appli installée, « Aujourd'hui », pièces jointes (1 303 sur 1 303) ; base simulée 160 sur 160 dans les deux modes.
- **Tests** : 4 anciens tests de la petite carte retirés, 1 ajouté ; le chargement de la carte du Carnet est vérifié dans un test existant.
- **Pas en ligne. Pas vérifié** : un vrai téléphone, Android.
- **Tests** : `npm test` 786 sur 786. **Versions** : `app.js?v=196`, `app.css?v=196`, service worker `v256`.

### PROCHAINE ÉTAPE

Avec le « oui » de Mohamed : mettre en ligne (Pull Request, contrôle de la démo publique et de son séjour). Ensuite : déplacer une activité d'un jour à l'autre, temps de trajet.

En attente de Mohamed : voir `NOTES_PROJET.md`, section 9.

## 20/12/2026 (Version 194 en ligne) — choix Planning / Carte corrigé en ligne

**Branche :** `phase-2-securite`. **Outil :** Claude Code (appli de bureau Claude). Commit envoyé sur la branche.

### Ce qui a été fait

- **En ligne** : Pull Request n° 30 fusionnée après le « Oui, mets en ligne » de Mohamed. `main` = `159d108`, version `?v=194`, 5 fichiers servis comparés, tous identiques.
- **Démo publique en ligne** : choix « Planning / Carte » visible, vraie carte avec 3 étapes, téléphone et ordinateur (10 sur 10).
- **Vrai compte** de Mohamed, sans rien modifier : contenu identique (empreinte), carte ouverte, 3 étapes placées.
- **Pas essayé en ligne** : l'ajout d'une première étape (il faudrait créer un séjour) ; vérifié avec les données fictives. **Pas vérifié** : un vrai téléphone, Android, une connexion lente.
- **Tests** : `npm test` 789 sur 789. **Versions** : `app.js?v=194`, `app.css?v=194`, service worker `v254`.

### PROCHAINE ÉTAPE

Décision de Mohamed sur la petite carte Google du planning (conseil : la remplacer par un bouton « Voir sur la carte »). Ensuite : déplacer une activité d'un jour à l'autre, temps de trajet.

En attente de Mohamed : voir `NOTES_PROJET.md`, section 9.

## 20/12/2026 (Version 193 en ligne) — carte du séjour mise en ligne, petite correction prête sur la branche

**Branche :** `phase-2-securite`. **Outil :** Claude Code (appli de bureau Claude). Commit envoyé sur la branche.

### Ce qui a été fait

- **En ligne** : Pull Request n° 29 fusionnée après le « oui, mets en ligne » de Mohamed. `main` = `ab847b4`, version `?v=193`, 13 fichiers servis comparés, tous identiques.
- **Vrai compte** de Mohamed, sans rien modifier : contenu identique (empreinte), carte ouverte, les 3 étapes sont placées.
- **Défaut trouvé en ligne, pas vu avant** : le choix « Planning / Carte » reste caché dans la démo publique et juste après l'ajout de la première étape d'un séjour. Cause : il n'était calculé que par `refreshAllUI`, pas par `renderProgramme`. Aucune donnée touchée.
- **Corrigé sur la branche, pas en ligne** (attend un « oui ») : `renderProgramme` appelle `renderTripMap`. Contrôle comparé avant et après : 4 ratés sur la version 193, 0 sur la version corrigée.
- **Question de Mohamed** : à quoi sert encore l'ancienne carte ? La petite carte Google du planning (« Repère sur la carte ») fait en partie double emploi. Les liens Google Maps (trajet du jour, lieu) et la carte du Carnet (hôtel vers activité) restent utiles. Conseil donné : remplacer la petite carte par un bouton vers la nouvelle. À décider par lui.
- **Pas vérifié** : un vrai téléphone, Android, une connexion lente.
- **Tests** : `npm test` 789 sur 789. **Versions** : `app.js?v=194`, `app.css?v=194`, service worker `v254`.

### PROCHAINE ÉTAPE

Avec le « oui » de Mohamed : mettre en ligne la correction du choix « Planning / Carte ». Puis sa décision sur la petite carte Google du planning. Ensuite : déplacer une activité d'un jour à l'autre, temps de trajet.

En attente de Mohamed : voir `NOTES_PROJET.md`, section 9.

## 20/12/2026 (Carte du séjour) — carte interactive de l'itinéraire construite avec des données fictives, à valider par Mohamed

**Branche :** `phase-2-securite`. **Outil :** Claude Code (appli de bureau Claude). Commit envoyé sur la branche.

### Ce qui a été fait

- **Choisi par Mohamed** (« Oui, la carte »), puis téléchargement accepté (« Oui, télécharge ») : MapLibre GL JS 6.20.0, licence BSD-3, 6,3 Mo depuis npm, empreinte SHA-512 identique. Seuls les fichiers utiles sont gardés dans `vendor/maplibre-gl-6.20.0/` (source et empreintes dans `LISEZMOI.md`).
- **Fait** : dans l'itinéraire, un choix « Planning / Carte ». La carte montre les étapes numérotées, reliées par un trait, et les activités. Filtre par étape. Toucher un repère ouvre une fiche avec le trajet et « Voir la journée ».
- **« Placer sur la carte »** : les lieux sans position sont listés sous la carte. Recherche par nom (Photon, seulement quand on touche « Chercher ») ou repère posé à la main.
- **Données** : un seul champ nouveau, `position` (« lat,lng »), sur une étape ou une activité. Il est effacé quand le lien, la ville ou la carte de l'étape change. Règles Firebase inchangées.
- **Services nouveaux** : fond de carte OpenFreeMap, recherche Photon. Gratuits, sans clé, sans garantie de service. Ajoutés à la règle de sécurité de la page et à `confidentialite.html`. La carte n'est chargée que si on l'ouvre ; en cas de panne, un message et « Réessayer », le planning reste disponible.
- **Défauts trouvés et corrigés pendant les essais** : carte haute de 0 px (style de MapLibre), « Voir la journée » qui restait sur la carte, liste des étapes sans style, texte de recherche proposé trop long.
- **Contrôlé** : carte à 4 tailles avec des services simulés (96 sur 96) ; vraie carte sur ordinateur en sombre et dans Safari sur l'iPhone simulé ; une vraie recherche de lieu, placée sur la carte.
- **Autres contrôles** : iPhone, largeurs, itinéraire et appli installée (976 sur 976), mode « Aujourd'hui » (115 sur 115) ; base simulée 160 sur 160 dans les deux modes. Le contrôle « journée vide » du mode « Aujourd'hui » a raté une fois : il vidait les activités sans enregistrer et la page reprenait, à raison, les données enregistrées. Contrôle corrigé, site inchangé.
- **Pas en ligne. Pas vérifié** : un vrai téléphone, Android, une connexion lente, le geste à deux doigts pour déplacer la carte.
- **Tests** : `npm test` 789 sur 789. **Versions** : `app.js?v=193`, `app.css?v=193`, service worker `v253`.

### PROCHAINE ÉTAPE

Montrer la carte à Mohamed. S'il dit « oui » : Pull Request, fusion dans `main`, contrôle du site en ligne. Ensuite : déplacer une activité d'un jour à l'autre, puis les temps de trajet.

En attente de Mohamed : voir `NOTES_PROJET.md`, section 9.

## 20/12/2026 (Version 187 en ligne) — mode « Aujourd'hui » mis en ligne

**Branche :** `phase-2-securite`. **Outil :** Claude Code (appli de bureau Claude). Un commit local, rien d'envoyé.

### Ce qui a été fait

- **En ligne** : Pull Request n° 28 fusionnée après le « Oui, mets en ligne » de Mohamed. `main` = `89b41a1`, version `?v=187`, 19 fichiers servis comparés, tous identiques.
- **Mode « Aujourd'hui » sur le site en ligne** : affiché avec la démo du Japon, horloge simulée au 30 mars 2027, téléphone et ordinateur.
- **Vrai compte** de Mohamed, sans rien modifier : séjour ouvert, contenu identique (empreinte), mode « Aujourd'hui » absent car le voyage est terminé, comme prévu.
- **Pas vérifié** : un vrai séjour en cours, un appel depuis un vrai téléphone.
- **Tests** : `npm test` 781 sur 781. **Versions** : `app.js?v=187`, `app.css?v=187`, service worker `v247`.

### PROCHAINE ÉTAPE

Choisir la suite avec Mohamed dans `docs/FEUILLE-DE-ROUTE.md` (il avait aussi regardé la carte interactive).

En attente de Mohamed : voir `NOTES_PROJET.md`, section 9.

## 20/12/2026 (Mode Aujourd'hui) — mode « Aujourd'hui » construit avec des données fictives, à valider par Mohamed

**Branche :** `phase-2-securite`. **Outil :** Claude Code (appli de bureau Claude). Un commit local, rien d'envoyé.

### Ce qui a été fait

- **Choisi par Mohamed** (20/12) parmi deux nouveautés du lot 3.
- **Fait** : pendant le séjour seulement, l'accueil commence par la journée. Prochain rendez-vous en grand (heure, « Dans 45 min », lieu), boutons Itinéraire et Appeler, référence, lien et fichiers du billet, suite de la journée, ce qui est passé, hébergement du soir avec l'adresse en très grand pour un taxi, dépense en un geste, météo.
- **Aucune donnée nouvelle** : tout vient du séjour. Un bouton n'apparaît que s'il peut servir. Le téléphone est lu dans les notes de la réservation (« + » et l'indicatif, ou numéro français).
- **Code** : calcul et HTML dans `js/aujourdhui.js` (sans lire la page), branché par `renderTodayMode` dans `js/app.js`. Chaque minute, seul le temps restant change : le focus et les détails ouverts sont gardés. La colonne « Prochaine journée » montre alors le lendemain.
- **Défaut corrigé avant d'exister en ligne** : `google.com.pirate.test` était pris pour Google Maps dans les liens.
- **Contrôlé** : 8 nouveaux tests ; écran à 5 tailles avec une heure simulée de 12 h 50 à 22 h 30 (115 sur 115) ; fenêtres, largeurs, appli installée, budget et accueil (1 031 sur 1 031) ; Safari sur l'iPhone simulé, vraie heure et vraie météo. Le contrôle `accueil` cherchait « Aujourd'hui » à son ancienne place : mis à jour.
- **Feuille de route** remise à jour : cases déjà faites cochées (règles, envoi sur GitHub, fenêtres, E6).
- **Pas en ligne. Pas vérifié** : un vrai séjour en cours (celui de Mohamed est terminé), un appel depuis un vrai téléphone, un voyage où le téléphone n'est pas à l'heure du lieu.
- **Tests** : `npm test` 781 sur 781. **Versions** : `app.js?v=187`, `app.css?v=187`, service worker `v247`.

### PROCHAINE ÉTAPE

**Mohamed** regarde le mode « Aujourd'hui » et dit ce qu'il veut changer. Puis, avec son « oui », mise en ligne.

En attente de Mohamed : voir `NOTES_PROJET.md`, section 9.

## 20/12/2026 (Version 184 en ligne) — ouverture animée mise en ligne

**Branche :** `phase-2-securite`. **Outil :** Claude Code (appli de bureau Claude). Un commit local, rien d'envoyé.

### Ce qui a été fait

- **En ligne** : Pull Request n° 27 fusionnée après le « Oui, mets en ligne » de Mohamed. `main` = `3729e0d`, version `?v=184`, 18 fichiers servis comparés, tous identiques.
- **Vrai compte**, dans le Chrome de Mohamed et sans rien modifier : séjour ouvert avec la version 184, contenu identique (empreinte), ouverture animée absente dans le navigateur, comme prévu.
- **Validé par Mohamed** (20/12) : l'ouverture animée lui plaît sur son iPhone.
- **Tests** : `npm test` 773 sur 773. **Versions** : `app.js?v=184`, `app.css?v=184`, service worker `v244`.

### PROCHAINE ÉTAPE

**Mohamed** met la copie de secours ailleurs que sur le Mac. Ensuite : choisir le prochain travail dans `docs/FEUILLE-DE-ROUTE.md`.

En attente de Mohamed : voir `NOTES_PROJET.md`, section 9.

## 20/12/2026 (Ouverture animée) — ouverture animée d'au moins 2 secondes dans l'appli installée

**Branche :** `phase-2-securite`. **Outil :** Claude Code (appli de bureau Claude). Un commit local, rien d'envoyé.

### Ce qui a été fait

- **Confirmé par Mohamed sur son iPhone** : l'icône et le mode avion marchent.
- **Demande de Mohamed** : l'ouverture durait moins d'une seconde, il veut une animation d'au moins 2 secondes.
- **Fait** : dans l'appli installée seulement, l'avion décolle du logo puis revient s'y poser, « Prêt·e à partir ? » apparaît, et l'écran s'efface au bout de 2,2 s. L'appli se charge derrière. CSS dans `css/epure.css` (`.opening`), départ dans `js/pwa.js`. « Réduire les animations » : même durée, sans mouvement.
- **Trois défauts trouvés par les mesures et corrigés** : l'ouverture était cachée pendant la connexion (règle `auth-required`) ; le logo d'attente était 50 à 62 px trop bas (flou et glissement de la carte) ; le temps comptait avant l'affichage, il n'en restait que 1,2 s à l'écran. Elle part maintenant au premier affichage, et s'efface seule après 6 s si ce signal manque.
- **Mesuré** : 2,7 s dans Chrome (trois fois, voyage prêt en 1,3 s derrière) ; filmé dans l'appli installée sur l'iPhone simulé, logo visible 3,3 s, vol entier visible.
- **Contrôle périmé** : le parcours `connexion` attend une ancienne photo ; mêmes 10 ratés sur la version en ligne.
- **Pas vérifié** : la nouvelle ouverture sur le vrai iPhone. **Pas encore en ligne**.
- **Tests** : `npm test` 773 sur 773. **Versions** : `app.js?v=184`, `app.css?v=184`, service worker `v244`.

### PROCHAINE ÉTAPE

**Avec le « oui » de Mohamed :** fusionner la version 184, vérifier les fichiers servis, puis il regarde l'ouverture sur son iPhone.

En attente de Mohamed : voir `NOTES_PROJET.md`, section 9.

## 20/12/2026 (Étape 6, écran d'accueil) — compte de test supprimé, site en ligne ajouté à l'écran d'accueil de l'iPhone simulé

**Branche :** `phase-2-securite`. **Outil :** Claude Code (appli de bureau Claude). Un commit local, rien d'envoyé.

### Ce qui a été fait

- **Compte de test supprimé** par Mohamed (mot de passe tapé par lui) : plus personne de connecté dans ce navigateur, aucune trace de séjour sur l'appareil.
- **Écran d'accueil** (iPhone 18 Pro Max simulé, site en ligne) : ajout réussi, image d'ouverture affichée, appli en plein écran sans la barre de Safari.
- **Icône** : un « G » gris à la place de l'avion, deux fois sur deux avec le site en ligne. Cherché avant de corriger : la même liste d'icônes (SVG compris) et le vrai site servi par le Mac, service worker compris, affichent bien l'avion.
- **Cause trouvée dans le journal du simulateur** : son service d'ajout refuse ses connexions sécurisées (`MissingIntermediate`, -9807), pour `icon-192.png` et pour d'autres adresses. GitHub envoie pourtant la chaîne complète (3 certificats, vérifiée par `openssl` et `curl`). Rien de changé dans le site.
- **Pas vérifié** : l'icône sur un vrai iPhone, et le vrai voyage en mode avion.
- **Tests** : `npm test` 772 sur 772. **Versions** : `app.js?v=181`, `app.css?v=181`, service worker `v241`.

### PROCHAINE ÉTAPE

**Mise en ligne, fin :** sur le téléphone de Mohamed, ajouter le site à l'écran d'accueil (avion violet attendu), l'ouvrir, puis l'ouvrir en mode avion.

En attente de Mohamed : voir `NOTES_PROJET.md`, section 9.

## 20/12/2026 (Étape 7, invitation) — vraie invitation essayée de bout en bout avec les règles n° 2

**Branche :** `phase-2-securite`. **Outil :** Claude Code (appli de bureau Claude). Un commit local, rien d'envoyé.

### Ce qui a été fait

- **Accord de Mohamed** (« Oui, vas-y ») : séjour vide « Essai invitation » créé dans son vrai compte, compte de test invité à ce séjour seulement.
- **Acceptée** par le compte de test (adresse confirmée) : question « Rejoindre ce séjour ? », rôle `editor`, lien retiré de l'adresse.
- **Accès limité** : le compte invité ne peut lire ni le voyage principal de l'organisateur, ni la liste de ses séjours, ni celle de ses membres (`permission-denied`).
- **À deux** : l'organisateur voit 2 personnes, et l'ajout de l'invité arrive sans recharger.
- **Quitter** : marche, et le séjour n'est plus lisible ensuite.
- **Nettoyé** : séjour d'essai supprimé, aucune invitation restante, voyage de Mohamed identique au départ (empreinte).
- **Reste** : suppression du compte de test, ouverte jusqu'au mot de passe, que Mohamed tape lui-même.
- **Tests** : `npm test` 772 sur 772. **Versions** : `app.js?v=181`, `app.css?v=181`, service worker `v241`.

### PROCHAINE ÉTAPE

**Mise en ligne, fin :** vérifier la suppression du compte de test, puis mode avion et écran d'accueil de l'iPhone.

En attente de Mohamed : voir `NOTES_PROJET.md`, section 9.

## 20/12/2026 (Étape 7, règles n° 2 publiées) — règles n° 2 en ligne, vérifiées avec le vrai compte et le compte de test

**Branche :** `phase-2-securite`. **Outil :** Claude Code (appli de bureau Claude). Un commit local, rien d'envoyé.

### Ce qui a été fait

- **Publiées** le 20/12/2026 à 13 h 31 par l'agent (`firebase deploy --only firestore:rules`), après le « Oui, publie » de Mohamed. Avant : règles en ligne relues, identiques aux n° 1.
- **Relues dans la console** : 209 lignes, empreinte identique au fichier publié.
- **Elles agissent** : le compte de test a pu effacer sa fiche de membre laissée par le séjour d'essai, ce que les règles n° 1 refusaient. Son jeton de connexion porte bien l'adresse confirmée.
- **Vrai séjour de Mohamed** : ouvert, modification acceptée par Firebase, remise comme avant, contenu identique au départ.
- **Projet rangé** : `firestore.rules` est maintenant le fichier en ligne ; `docs/firebase/regles-publication-2.rules` n'existe plus. Les règles n° 1 restent dans `docs/firebase/regles-publiees-2026-12-20.rules`, toujours testées, pour un retour en arrière. Émulateur : 160 sur 160 dans les deux modes.
- **Reste à corriger** : deux commentaires de `js/firebase-sync.js` citent l'ancien nom du fichier, à changer avec la prochaine mise en ligne.
- **Tests** : `npm test` 772 sur 772. **Versions** : `app.js?v=181`, `app.css?v=181`, service worker `v241`.

### PROCHAINE ÉTAPE

**Mise en ligne, étape 7, fin :** essayer une invitation (compte de test), quitter le séjour, supprimer le compte de test. Puis les deux essais sur téléphone (mode avion, écran d'accueil).

En attente de Mohamed : voir `NOTES_PROJET.md`, section 9.

## 20/12/2026 (Étape 7, préparée) — texte de l'e-mail corrigé en ligne, séjour de Mohamed compatible avec les règles n° 2

**Branche :** `phase-2-securite`. **Outil :** Claude Code (appli de bureau Claude). Un commit local, rien d'envoyé.

### Ce qui a été fait

- **En ligne** : Pull Request n° 26 fusionnée après le « Oui, mets en ligne » de Mohamed. `main` = `ae9787b`, version `?v=181`, 18 fichiers servis comparés, tous identiques.
- **Vrai compte** : séjour ouvert avec la version 181, « Séjour à jour ».
- **Règles n° 2 face à ses vraies données**, en lecture seule : son seul séjour (le principal) passe tous les contrôles M3 ; une seule fiche de membre, la sienne.
- **Limite** : contrôle refait en JavaScript dans la page, pas par Firebase. Les séjours d'autres comptes éventuels n'ont pas été lus.
- **Tests** : `npm test` 772 sur 772. **Versions** : `app.js?v=181`, `app.css?v=181`, service worker `v241`.

### PROCHAINE ÉTAPE

**Mise en ligne, étape 7 :** publier `docs/firebase/regles-publication-2.rules` après le « oui » de Mohamed, relire les règles en ligne, vérifier son séjour, puis essayer une invitation avec le compte de test.

En attente de Mohamed : voir `NOTES_PROJET.md`, section 9.

## 20/12/2026 (Étape 6, e-mail confirmé) — e-mail de confirmation essayé en vrai, texte du site corrigé

**Branche :** `phase-2-securite`. **Outil :** Claude Code (appli de bureau Claude). Un commit local, rien d'envoyé.

### Ce qui a été fait

- **Essayé en vrai** : e-mail reçu par Mohamed, adresse du compte de test confirmée (Firebase : `emailVerified` à vrai), message « Adresse confirmée » affiché par le site.
- **Défaut trouvé** : toucher le lien ne suffit pas, la page de Firebase demande encore « Terminer la validation ». Le site ne le disait pas, et Mohamed s'est cru confirmé deux fois.
- **Corrigé** dans `js/firebase-sync.js` : les trois phrases citent « Terminer la validation » ; le bouton dit « J'ai confirmé mon adresse ». **Pas encore en ligne** : attend une nouvelle fusion.
- **Tests** : `npm test` 772 sur 772. **Versions** : `app.js?v=181`, `app.css?v=181`, service worker `v241`.

### PROCHAINE ÉTAPE

**Mise en ligne :** avec le « oui » de Mohamed, fusionner ce texte corrigé. Puis étape 7 : vérifier ses séjours face aux règles n° 2, et les publier.

En attente de Mohamed : voir `NOTES_PROJET.md`, section 9.

## 20/12/2026 (Étape 6, compte de test) — compte de test créé, séjour créé puis supprimé sur le site en ligne

**Branche :** `phase-2-securite`. **Outil :** Claude Code (appli de bureau Claude). Un commit local, rien d'envoyé.

### Ce qui a été fait

- **Compte de test** créé par Mohamed sur le site en ligne, dans le navigateur intégré de Claude (son vrai compte reste dans son Chrome).
- **Séjour « Essai fictif »** : créé, rouvert après un rechargement, supprimé ; il n'est plus dans la liste après un nouveau rechargement.
- **Adresse e-mail pas encore confirmée** d'après Firebase (`emailVerified` à faux, relu trois fois), alors que Mohamed pensait l'avoir confirmée. À reprendre avec lui : e-mail reçu ou non, lien touché ou non.
- **Navigateur intégré** : il refuse le service worker (« unknown error when fetching the script »). Marche dans Chrome : pas un défaut du site.
- **Tests** : `npm test` 771 sur 771. **Versions** : `app.js?v=180`, `app.css?v=180`, service worker `v240`.

### PROCHAINE ÉTAPE

**Mise en ligne, étape 6 :** obtenir la confirmation de l'adresse du compte de test. Ne pas publier les règles n° 2 avant.

En attente de Mohamed : voir `NOTES_PROJET.md`, section 9.

## 20/12/2026 (Étape 5, site en ligne) — nouveau site en ligne, vérifié avec le vrai compte

**Branche :** `phase-2-securite`. **Outil :** Claude Code (appli de bureau Claude). Un commit local, rien d'envoyé.

### Ce qui a été fait

- **En ligne** depuis le 20/12/2026, 11 h 50 (UTC) : Pull Request n° 25 fusionnée après le « Oui, mets en ligne » de Mohamed. `main` = `f388e8f`, contenu identique à la version testée, version `?v=180`.
- **Fichiers servis** : les 50 fichiers du site comparés à Git, tous identiques.
- **Vrai compte**, dans le Chrome de Mohamed qui connaissait l'ancien site : séjour ouvert sans se reconnecter, nouvel aspect, bonnes dates, aucune question sur deux versions, aucun message d'erreur. Mêmes quantités qu'avant la mise en ligne.
- **Enregistrement** : un préparatif coché, gardé après rechargement, remis comme avant ; empreinte du séjour identique au départ.
- **Sans réseau** : la démo du site en ligne se rouvre dans un Chrome coupé de tout réseau.
- **Vu dans ses données** (pas causé par la mise en ligne) : les étapes 2 et 3 de son voyage n'ont aucune journée enregistrée. C'était déjà le cas en ligne avant.
- **Pas vérifié** : e-mail de confirmation, séjour réel en mode avion, écran d'accueil de l'iPhone avec le site en ligne, invitation.
- **Tests** : `npm test` 771 sur 771. **Versions** : `app.js?v=180`, `app.css?v=180`, service worker `v240`.

### PROCHAINE ÉTAPE

**Mise en ligne, étape 6, fin :** compte de test avec une autre adresse de Mohamed (e-mail de confirmation, créer puis supprimer un séjour), écran d'accueil de l'iPhone. Puis étape 7 : règles n° 2.

En attente de Mohamed : voir `NOTES_PROJET.md`, section 9.

## 20/12/2026 (Étape 5, branche envoyée) — branche envoyée sur GitHub et Pull Request n° 25 ouverte

**Branche :** `phase-2-securite`. **Outil :** Claude Code (appli de bureau Claude). Un commit local, rien d'envoyé.

### Ce qui a été fait

- **Décision de Mohamed** (20/12) : l'agent envoie lui-même sur GitHub (« j'aimerais que tu le fasse toi même […] je t'autorise à faire ce que tu veux »). Règle d'`AGENTS.md` mise à jour.
- **Fait** : `phase-2-securite` envoyée avec l'accès GitHub déjà enregistré sur le Mac, reçue identique ; Pull Request n° 25 vers `main` ouverte.
- **Contrôlé** : fusion sans conflit ; `main` est contenu dans la branche, donc le résultat sera la version testée ; rien qui bloque la publication GitHub Pages ; tous les fichiers gardés hors connexion sont dans Git.
- **Pas fait** : la fusion. Le site en ligne est toujours la version du 26/11.
- **Tests** : `npm test` 771 sur 771. **Versions** : `app.js?v=180`, `app.css?v=180`, service worker `v240`.

### PROCHAINE ÉTAPE

**Mise en ligne, étape 5, fin :** fusionner la Pull Request n° 25 après le « oui » de Mohamed, attendre la publication, puis étape 6.

En attente de Mohamed : voir `NOTES_PROJET.md`, section 9.

## 20/12/2026 (Étape 4, terminée) — photo essayée sur le vrai téléphone de Mohamed, contrôles avant publication verts

**Branche :** `phase-2-securite`. **Outil :** Claude Code (appli de bureau Claude). Un commit local, rien d'envoyé.

### Ce qui a été fait

- **Photo** : Mohamed l'a prise et rouverte sur son téléphone, sur son Wi-Fi, avec des données fictives (« Oui, ça marche »). Serveur d'essai arrêté ensuite.
- **Contrôles avant publication** : `npm test`, émulateur 160 sur 160 dans les deux modes, page de confidentialité complète.
- **Ce qui deviendra public** (tout l'historique de la branche) relu : aucune clé ni jeton ; la seule adresse personnelle est l'adresse de contact choisie par Mohamed.
- **Pas fait** : rien n'est envoyé sur GitHub.
- **Tests** : `npm test` 771 sur 771. **Versions** : `app.js?v=180`, `app.css?v=180`, service worker `v240`.

### PROCHAINE ÉTAPE

**Mise en ligne, étape 5 :** Mohamed envoie la branche, ouvre la *Pull Request* et la fusionne (`docs/AVANT-LA-MISE-EN-LIGNE.md`). Puis étape 6.

En attente de Mohamed : voir `NOTES_PROJET.md`, section 9.

## 20/12/2026 (Étape 4, iPhone simulé) — nouveau site essayé au doigt sur l'iPhone simulé, carte de l'itinéraire corrigée

**Branche :** `phase-2-securite`. **Outil :** Claude Code (appli de bureau Claude). Un commit local, rien d'envoyé.

### Ce qui a été fait

- **Essayé dans Safari** (iPhone 18 Pro Max simulé par Xcode), données fictives, textes tapés sur le clavier de l'iPhone : une activité, une dépense de 45 €, un préparatif.
- **PDF** : choisi dans l'app Fichiers, joint à une réservation, toujours là après un rechargement, rouvert et lisible.
- **Clavier** : le champ et « Enregistrer » restent visibles au-dessus ; le montant ouvre un clavier de chiffres. La page Carnet ne glisse pas sur le côté.
- **Défaut trouvé et corrigé** : après l'ajout d'une activité plus tôt dans la journée, le titre de la carte gardait l'activité choisie mais la carte montrait la première du jour. `renderDestinationDayBar` (`js/app.js`) calcule maintenant la carte avec la même activité que le titre. Nouveau test dans `tests/itinerary-route.test.mjs` ; il échoue quand l'ancienne erreur est remise.
- **Contrôles Chrome sur la version corrigée** : 836 sur 836 (fenêtres et clavier, largeurs de 320 à 1280 px, fichiers joints, itinéraire).
- **Pas vérifié** : la photo prise avec un vrai appareil (le simulateur n'en a pas), et un vrai téléphone.
- **Tests** : `npm test` 771 sur 771. **Versions** : `app.js?v=180`, `app.css?v=180`, service worker `v240`.

### PROCHAINE ÉTAPE

**Mise en ligne, étape 4, fin :** Mohamed prend une photo avec son téléphone (`npm run telephone`), la joint et la rouvre. Puis étape 5.

En attente de Mohamed : voir `NOTES_PROJET.md`, section 9.

## 20/12/2026 (Étape 3) — relais en service : plafonds de recherches et liens Google Maps courts (M4, M5)

**Branche :** `phase-2-securite`. **Outil :** Claude Code (appli de bureau Claude). Un commit local, rien d'envoyé.

### Ce qui a été fait

- **En service** depuis le 20/12/2026, version `12570786`. Mohamed s'est connecté lui-même à Cloudflare et a donné son accord (« Oui, vas-y ») ; l'agent a envoyé le relais avec `wrangler` 4.176.0.
- **Vérifié en vrai** : clé toujours enregistrée ; demandes d'un autre site, date impossible et faux lien refusés ; deux liens courts lus depuis Cloudflare (un point exact, une adresse) ; vol AF6 trouvé ; même recherche resservie en moins d'une seconde.
- **Sur le site en ligne**, dans le Chrome de Mohamed : recherche d'un vol réussie, rien d'enregistré dans son séjour.
- **Coût des essais** : deux vraies recherches, environ 4 unités sur 400.
- **Pas de retour à l'ancien relais**. Plafonds dans `flight-api/wrangler.toml`, puis `wrangler deploy`, avec l'accord de Mohamed. `wrangler` reste relié à son compte sur le Mac (autorisation à retirer dans le profil Cloudflare).
- **Pas vérifié en vrai** : un plafond atteint et la remise à zéro du lendemain (vérifiés par les tests).
- **Tests** : `npm test` 770 sur 770. **Versions** : `app.js?v=179`, `app.css?v=179`, service worker `v239`.

### PROCHAINE ÉTAPE

**Mise en ligne, étape 4 :** essai sur téléphone, dans `docs/AVANT-LA-MISE-EN-LIGNE.md`.

En attente de Mohamed : voir `NOTES_PROJET.md`, section 9.

## 20/12/2026 (Étape 2, vérifiée) — site en ligne vérifié avec les règles n° 1 et un vrai compte

**Branche :** `phase-2-securite`. **Outil :** Claude Code (appli de bureau Claude). Un commit local, rien d'envoyé.

### Ce qui a été fait

- **Demande de Mohamed** (20/12) : l'agent fait lui-même toutes les vérifications. Publier, mettre en ligne et se connecter restent à Mohamed.
- **Vérifié sur le site en ligne**, dans son Chrome déjà connecté et avec son accord : séjour ouvert, liste des séjours complète, modification enregistrée en ligne et gardée après rechargement (puis remise comme avant), liste des membres lue.
- **Deux versions du séjour** : une ancienne modification de ce navigateur, jamais envoyée, avait des dates fausses. Version en ligne gardée, après comparaison ; l'ancien site a mis l'autre de côté.
- **Défaut de l'ancien site confirmé en vrai** : il repose « Choisis la version à conserver » à chaque ouverture, même quand les deux contenus sont identiques (ordre des champs). Corrigé dans la nouvelle version (T37).
- **Pas vérifié** : accepter une invitation avec les nouvelles règles en ligne (vérifié à l'émulateur).
- **Tests** : `npm test` 770 sur 770. **Versions** : `app.js?v=179`, `app.css?v=179`, service worker `v239`.

### PROCHAINE ÉTAPE

**Mise en ligne, étape 3 :** relais (`docs/METTRE-EN-SERVICE-LE-RELAIS-DE-VOLS.md`), puis étape 4 : essai sur téléphone.

En attente de Mohamed : voir `NOTES_PROJET.md`, section 9.

## 20/12/2026 (Étape 2) — règles n° 1 publiées par Mohamed

**Branche :** `phase-2-securite`. **Outil :** Claude Code (appli de bureau Claude). Un commit local, rien d'envoyé.

### Ce qui a été fait

- **Publiées** le 20/12/2026 à 4 h 23. Mohamed a cliqué lui-même sur « Publier ». Avec son accord (« oui »), l'agent avait collé le texte dans la console, sans publier.
- **Avant** : les règles en ligne étaient identiques à celles attendues (14/11). Copie de retour : `regles-firebase-avant.txt`, à côté du dossier GetReady, et `docs/firebase/regles-publiees-2026-11-14.rules`.
- **Après** : page rechargée, texte en ligne identique à `firestore.rules` (136 lignes, même empreinte). Copie datée : `docs/firebase/regles-publiees-2026-12-20.rules`.
- **Effet** : faille E6 fermée en ligne, séjours multiples permis, M12 corrigé.
- **Pas encore vérifié** : le site en ligne avec le vrai compte (séjour ouvert, modification gardée, liste des membres).
- **Tests** : `npm test` 770 sur 770. **Versions** : `app.js?v=179`, `app.css?v=179`, service worker `v239`.

### PROCHAINE ÉTAPE

**Mise en ligne, fin de l'étape 2 :** Mohamed vérifie son séjour sur le site en ligne. Puis étape 3 : relais (`docs/METTRE-EN-SERVICE-LE-RELAIS-DE-VOLS.md`).

En attente de Mohamed : voir `NOTES_PROJET.md`, section 9.

## 20/12/2026 (Étape 1, contact) — page de confidentialité complète

**Branche :** `phase-2-securite`. **Outil :** Claude Code (appli de bureau Claude). Un commit local, rien d'envoyé.

### Ce qui a été fait

- **Adresse de contact** donnée par Mohamed le 20/12, écrite aux deux endroits de `confidentialite.html`, avec un lien qui ouvre un message. Elle devient publique à la mise en ligne.
- `npm run avant-publication` répond « Page de confidentialité complète. »
- **Copie du projet** refaite après ce commit : `GetReady-copie-2026-12-20.zip`.
- **Vérifié** : 770 tests ; page dans Chrome en 320, 390, 820 et 1280 px.
- **Tests** : `npm test` 770 sur 770. **Versions** : `app.js?v=178`, `app.css?v=178`, service worker `v238`.

### PROCHAINE ÉTAPE

**Mise en ligne, fin de l'étape 1 :** relecture de la page par Mohamed, copie sur une clé USB. Puis étape 2 : règles n° 1 (`docs/PUBLIER-LES-REGLES.md`).

En attente de Mohamed : voir `NOTES_PROJET.md`, section 9.

## 20/12/2026 (Étape 1, offre) — offre de vols confirmée et coût réel d'une recherche

**Branche :** `phase-2-securite`. **Outil :** Claude Code (appli de bureau Claude). Un commit local, rien d'envoyé.

### Ce qui a été fait

- **Offre** : « BASIC », active depuis le 4/11/2026, lue dans le compte RapidAPI de Mohamed (il s'est connecté lui-même ; lecture seule).
- **Coût réel** : du 4/11 au 4/12, 30 demandes ont consommé 58 unités sur 400, soit 2 unités par recherche. Le plafond de 180 recherches par mois est confirmé.
- **À savoir** : le mois de RapidAPI commence le 4, celui du relais le 1er. Au pire, le quota s'arrête avant le plafond : la recherche répond alors par une erreur, sans frais de dépassement sur les unités.
- **Vérifié** : 770 tests. Aucun changement du code.
- **Tests** : `npm test` 770 sur 770. **Versions** : `app.js?v=178`, `app.css?v=178`, service worker `v238`.

### PROCHAINE ÉTAPE

**Mise en ligne, étape 1 :** adresse de contact (Mohamed), relecture de la page de confidentialité, copie du projet sur une clé USB. Suite dans `docs/AVANT-LA-MISE-EN-LIGNE.md`.

En attente de Mohamed : voir `NOTES_PROJET.md`, section 9.

## 20/12/2026 (Étape 1, vols) — quota de l'offre de vols, plafond ajusté et source citée

**Branche :** `phase-2-securite`. **Outil :** Claude Code (appli de bureau Claude). Un commit local, rien d'envoyé.

### Ce qui a été fait

- **Quota** lu sur la page publique des tarifs RapidAPI : offre gratuite « Basic », 400 unités par mois, arrêt net à la limite. Mohamed n'était pas connecté à RapidAPI dans Chrome : son offre exacte reste à confirmer.
- **Coût** : 1, 2 ou 6 unités selon le type de demande ; celui de la recherche par numéro n'est pas écrit sur les pages lues. Compté à 2 unités, soit 200 recherches au plus. Plafond du mois passé de 200 à **180**. À vérifier à la première vraie recherche.
- **Source à citer** : obligatoire avec l'offre gratuite, partout où les données s'affichent, avec un lien (conditions d'AeroDataBox, 5.4 ; fin du délai le 7/11/2026). Ajoutée dans la recherche de vol, sous la liste des vols et dans les mentions légales. Cachée en démo, où les vols sont inventés. **Le site en ligne ne la cite pas encore.**
- **Garder ses vols** : permis pour les vols qu'une personne enregistre pour elle et les personnes de son choix (conditions, 5.8). Le cache du relais (10 minutes) reste sous les 7 jours permis.
- **Dates** : recherche limitée à 365 jours, comme l'offre.
- **Vérifié** : 770 tests ; Chrome en 320, 390 et 1280 px. **Limite** : un vol affiché sur l'accueil ou dans l'itinéraire ne répète pas la source.
- **Tests** : `npm test` 770 sur 770. **Versions** : `app.js?v=177`, `app.css?v=177`, service worker `v237`.

### PROCHAINE ÉTAPE

**Mise en ligne, étape 1 :** adresse de contact (Mohamed), copie sur une clé USB, confirmer l'offre RapidAPI, puis relecture de la page. Suite dans `docs/AVANT-LA-MISE-EN-LIGNE.md`.

En attente de Mohamed : voir `NOTES_PROJET.md`, section 9.

## 20/12/2026 (Étape 1) — mise en ligne, étape 1 : copie du projet et lieu de la base

**Branche :** `phase-2-securite`. **Outil :** Claude Code (appli de bureau Claude). Un commit local, rien d'envoyé.

### Ce qui a été fait

- **Copie** `GetReady-copie-2026-12-20.zip` (21 Mo, sans `node_modules`), à côté du dossier GetReady, rouverte et comparée : aucune différence, historique Git complet. À mettre sur une clé USB par Mohamed.
- **Lieu de la base** : `nam5`, aux États-Unis. Lu avec l'outil Firebase déjà relié au compte sur le Mac (`firestore:databases:get`, lecture seule), car la connexion à la console échouait dans le navigateur intégré et Chrome n'était pas joignable.
- **Page de confidentialité** : lieu écrit dans « L'essentiel » et dans les services. Il ne manque que l'adresse de contact.
- **Vérifié** : 769 tests, page dans Chrome en 320, 390, 820 et 1280 px.
- **Tests** : `npm test` 769 sur 769. **Versions** : `app.js?v=176`, `app.css?v=176`, service worker `v236`.

### PROCHAINE ÉTAPE

**Mise en ligne, étape 1 :** adresse de contact et quota AeroDataBox (Mohamed), copie sur une clé USB, puis relecture de la page. Suite dans `docs/AVANT-LA-MISE-EN-LIGNE.md`.

En attente de Mohamed : voir `NOTES_PROJET.md`, section 9.

## 20/12/2026 (Bilan) — liste avant la mise en ligne, et passage de l'ancien au nouveau site sans mélange

**Branche :** `phase-2-securite`. **Outil :** Claude Code (appli de bureau Claude). Un commit local, rien d'envoyé.

### Ce qui a été fait

- **Liste** : `docs/AVANT-LA-MISE-EN-LIGNE.md`, sept étapes dans l'ordre (règles n° 1, relais, téléphone, site, vérification, règles n° 2), avec les retours en arrière.
- **Défaut trouvé** : les scripts et styles appelés entre eux n'avaient pas de `?v=`. Un appareil déjà utilisé, revenu plus de 10 minutes après la mise en ligne, recevait la nouvelle page avec l'ancien `firebase-sync.js` et l'ancien style.
- **Corrigé** : un seul numéro sur tous les scripts et styles (`npm run versions` les change tous) ; le service worker redemande toujours la page au site.
- **Vérifié** : passage du vrai site du 26/11 au nouveau, avec le vrai SDK, l'émulateur et la durée de cache de GitHub, juste après et plus tard : séjour affiché sans se reconnecter, puis ouvert sans réseau. Le défaut était reproduit avant la correction. 769 tests, quatre parcours Chrome. Émulateur pas relancé : la synchronisation et les règles n'ont pas changé.
- **Contrôle du dépôt public** : aucun secret ni adresse d'auteur nouvelle dans les 92 commits à envoyer.
- **Site en ligne** : identique à `main` (26/11), vérifié le 20/12.
- **Tests** : `npm test` 769 sur 769. **Versions** : `app.js?v=176`, `app.css?v=176`, service worker `v236`.

### PROCHAINE ÉTAPE

**Mise en ligne :** suivre `docs/AVANT-LA-MISE-EN-LIGNE.md`. Étape 1 à Mohamed : copie du dossier, adresse de contact, lieu de la base, quota AeroDataBox.

En attente de Mohamed : voir `NOTES_PROJET.md`, section 9.

## 20/12/2026 (M5) — liens Google Maps courts lus par le relais de GetReady, AllOrigins retiré

**Branche :** `phase-2-securite`. **Outil :** Claude Code (appli de bureau Claude). Un commit local, rien d'envoyé.

### Ce qui a été fait

- **Problème** : un lien court (`maps.app.goo.gl`) était envoyé à `api.allorigins.win`, un service public que personne ne contrôle.
- **Relais** : nouvelle route `/api/map-link` (`flight-api/src/map-link.js`). Il ne contacte que les deux adresses de liens courts de Google, lit seulement l'adresse de redirection et rend des coordonnées, ou l'adresse écrite. Limite à part : 40 liens par personne et par jour, sans rien prendre sur les vols.
- **Appli** : relais absent, ancien ou en panne, la carte garde la recherche par nom. Aucun appel en démo. Adresse AllOrigins retirée de la règle du navigateur (CSP) et de la page de confidentialité.
- **Trouvé en route et corrigé** : les coordonnées après « @ » (centre de l'écran) passaient avant celles du lieu ; un lien ajouté dans l'itinéraire n'apparaissait dans la carte du Carnet qu'après un rechargement.
- **Accord de Mohamed** (20/12, « Oui, continue ») pour préparer ; **rien n'est déployé**. Une seule mise en service pour M4 et M5.
- **Vérifié** : 766 tests ; relais sur le vrai moteur de Cloudflare (9 sur 9 pour les liens, 16 sur 16 pour les vols), dont deux liens publics lus chez Google ; 17 contrôles retirés un par un, 15 détectés, un supprimé car inutile, un doublé par la gestion d'erreur ; Chrome en 320, 390 et 1280 px.
- **Pas vérifié** : la réponse de Google depuis les serveurs de Cloudflare (l'essai partait du Mac), les anciens liens `goo.gl/maps` réels.
- **Tests** : `npm test` 766 sur 766. **Versions** : `app.js?v=175`, `app.css?v=78`, service worker `v235`.

### PROCHAINE ÉTAPE

**Phase 2 :** clé Firebase restreinte (guide pour Mohamed), puis bilan avant la mise en ligne. Mohamed : mise en service du relais (`docs/METTRE-EN-SERVICE-LE-RELAIS-DE-VOLS.md`), quota AeroDataBox, adresse de contact, lieu de la base, première publication des règles.

En attente de Mohamed : voir `NOTES_PROJET.md`, section 9.

## 20/12/2026 (M4, essai) — relais de vols essayé sur le vrai moteur de Cloudflare

**Branche :** `phase-2-securite`. **Outil :** Claude Code (appli de bureau Claude). Un commit local, rien d'envoyé.

### Ce qui a été fait

- **Accord de Mohamed** (20/12, « Oui, télécharge ») : `wrangler` 4.176.0 depuis le registre npm, installé dans un dossier temporaire hors du projet (279 Mo avec ses dépendances). Aucun compte, rien de mis en ligne.
- **Configuration** : `wrangler deploy --dry-run` reconnaît le compteur `FLIGHT_QUOTA` et les trois plafonds.
- **Essai** : le relais assemblé tourne sur `workerd`, avec une fausse clé et un fournisseur simulé. 16 vérifications sur 16 : plafonds par personne et par mois, 50 demandes simultanées pour 5 places, compteur gardé après un redémarrage, aucune adresse IP dans la mémoire sur le disque, refus sans coût, panne du fournisseur, compteur absent. Aucun changement du code.
- **Pas vérifié** : le changement de jour sur le vrai moteur (vérifié seulement dans `tests/relais-vols.test.mjs`), la mise en service elle-même, le vrai fournisseur.
- **Tests** : `npm test` 757 sur 757. **Versions** : `app.js?v=174`, `app.css?v=78`, service worker `v234`.

### PROCHAINE ÉTAPE

**Phase 2 :** M5 (remplacer AllOrigins pour les liens Google Maps courts). Mohamed : mise en service du relais (`docs/METTRE-EN-SERVICE-LE-RELAIS-DE-VOLS.md`), quota AeroDataBox, adresse de contact, lieu de la base, première publication des règles.

En attente de Mohamed : voir `NOTES_PROJET.md`, section 9.

## 20/12/2026 (M4) — plafond de recherches sur le relais de vols

**Branche :** `phase-2-securite`. **Outil :** Claude Code (appli de bureau Claude). Un commit local, rien d'envoyé.

### Ce qui a été fait

- **Problème** : l'en-tête `Origin` se falsifie ; un script pouvait lancer des recherches en boucle et épuiser le quota gratuit du fournisseur.
- **Relais** (`flight-api/src/quota.js`) : compteur unique et exact (Durable Object, inclus dans l'offre gratuite de Cloudflare). 8 recherches par personne et par jour, 20 par jour et 200 par mois en tout, réglables dans `flight-api/wrangler.toml`. Compteur en panne : recherche refusée, jamais sans limite.
- **Moins d'appels** : même recherche resservie pendant 10 minutes ; dates impossibles ou à plus d'un an refusées avant l'appel.
- **Vie privée** : empreinte de l'adresse IP avec un sel changé chaque jour, jamais l'adresse ; page de confidentialité mise à jour.
- **Accord de Mohamed** (20/12, « Oui, continue ») pour préparer la limite et ses tests ; `flight-api/wrangler.toml` modifié dans ce cadre. **Rien n'est déployé** : guide `docs/METTRE-EN-SERVICE-LE-RELAIS-DE-VOLS.md`.
- **Vérifié** : 757 tests, avec un Cloudflare et un fournisseur simulés (50 demandes simultanées, redémarrage, changement de jour et de mois) ; 15 contrôles retirés un par un, 14 détectés, le 15e étant doublé par un autre ; Chrome pour le message et la page de confidentialité.
- **Pas vérifié** : le relais sur le vrai moteur de Cloudflare (demande `wrangler`, environ 180 Mo, à faire accepter) ; le quota exact de l'offre AeroDataBox.
- **Limites** : quelqu'un peut encore atteindre la limite du jour et priver les autres de recherche jusqu'au lendemain. Après la mise en service, Cloudflare ne permet pas de revenir à la version d'avant.
- **Tests** : `npm test` 757 sur 757. **Versions** : `app.js?v=174`, `app.css?v=78`, service worker `v234`.

### PROCHAINE ÉTAPE

**Phase 2 :** essayer le relais sur le vrai moteur de Cloudflare (téléchargement à faire accepter), puis M5 (remplacer AllOrigins). Mohamed : adresse de contact, lieu de la base, quota AeroDataBox, première publication des règles.

En attente de Mohamed : voir `NOTES_PROJET.md`, section 9.

## 20/12/2026 (RGPD, page) — page de confidentialité et mentions légales

**Branche :** `phase-2-securite`. **Outil :** Claude Code (appli de bureau Claude). Un commit local, rien d'envoyé.

### Ce qui a été fait

- **Page** `confidentialite.html`, sans script, lisible sans compte et sans réseau. Liens sur l'écran de connexion et dans Réglages, dans un nouvel onglet : le formulaire commencé et le lien d'invitation restent ouverts.
- **Contenu** tiré du code : données gardées, raisons, accès, services contactés et ce que chacun reçoit, durées, droits, éditeur, hébergeur. Sources lues le 20/12 : CNIL (informations obligatoires, traceurs nécessaires), GitHub, Firebase, Open-Meteo, ExchangeRate-API.
- **Décisions de Mohamed** (20/12) : nom affiché « Mohamed Aiteur » ; contact : une adresse e-mail dédiée, qu'il créera.
- **Reste à compléter** : cette adresse, et le lieu de la base (console Firebase ; Chrome n'était pas joignable). `npm run avant-publication` refuse tant qu'il en manque.
- **Test** : une nouvelle adresse dans la règle du navigateur (CSP) oblige à expliquer le service sur la page ; les boutons cités doivent exister dans l'appli.
- **Vérifié** : 746 tests ; Chrome en 320, 390, 820 et 1280 px, contrastes d'au moins 4,5, page ouverte serveur coupé. Émulateur pas relancé : ni la synchronisation ni les règles n'ont changé.
- **Limites** : texte pas relu par un juriste ; Légifrance n'a pas pu être lu ; le numéro de téléphone de l'hébergeur n'a pas été trouvé. Supprimer son compte demande la 2e publication des règles : ne pas mettre la page en ligne sans elle.
- **Tests** : `npm test` 746 sur 746. **Versions** : `app.js?v=174`, `app.css?v=78`, service worker `v234`.

### PROCHAINE ÉTAPE

**Phase 2 :** Worker de vols (M4 : limiter le débit, M5 : remplacer AllOrigins). Mohamed : adresse de contact, lieu de la base, première publication des règles (`docs/PUBLIER-LES-REGLES.md`).

En attente de Mohamed : voir `NOTES_PROJET.md`, section 9.

## 20/12/2026 (RGPD) — supprimer ou quitter un séjour, supprimer son compte

**Branche :** `phase-2-securite`. **Outil :** Claude Code (appli de bureau Claude). Un commit local, rien d'envoyé.

### Ce qui a été fait

- **Réglages, « Compte »** : « Supprimer ce séjour » (le sien), « Quitter ce séjour » (celui de quelqu'un d'autre), « Supprimer mon compte ».
- **Séjour** : effacé en ligne avec les fiches de ses membres et ses invitations (elles contiennent des adresses e-mail), et sur l'appareil avec ses photos et PDF joints. La question dit combien de personnes perdent l'accès et propose de télécharger une copie.
- **Compte** : liste de ce qui part et de ce qui reste, puis mot de passe. Les fiches de membre partent d'abord : si les règles refusent, rien n'est encore effacé. Coupée au milieu, la suppression peut être relancée.
- **Trouvé en route et corrigé** : sans réseau, un lot d'écritures aurait attendu puis effacé plus tard sans prévenir (remplacé par une transaction, qui échoue tout de suite). Un séjour supprimé depuis un autre appareil est signalé ; avant, une modification en attente pouvait être annoncée « synchronisée ».
- **Règles** (`// RGPD` dans `docs/firebase/regles-publication-2.rules`) : effacer sa propre fiche de membre, lister ses propres invitations. `firestore.rules` n'est **pas modifié**. Avec les règles de la 1re publication, supprimer son séjour marche ; quitter un séjour ou supprimer un compte qui a un séjour est refusé, sans rien effacer.
- **Vérifié** : 740 tests ; émulateur 160 sur 160 dans les deux modes ; vrai SDK avec les deux fichiers de règles ; Chrome en 320, 390 et 1280 px.
- **Limites** : les copies sur les autres appareils restent jusqu'à une déconnexion avec effacement ; une invitation envoyée par quelqu'un d'autre garde l'adresse invitée jusqu'à la suppression de ce séjour ; la photo de l'écran de connexion reste (elle est liée à l'appareil). Pas vérifié : vrai compte, vrai téléphone. Pas encore fait : mentions légales et page de confidentialité.
- **Tests** : `npm test` 740 sur 740. **Versions** : `app.js?v=174`, `app.css?v=77`, service worker `v233`.

### PROCHAINE ÉTAPE

**Phase 2 :** page de confidentialité et mentions légales (RGPD), puis Worker de vols (M4, M5). Première publication des règles par Mohamed : `docs/PUBLIER-LES-REGLES.md`.

En attente de Mohamed : voir `NOTES_PROJET.md`, section 9.

## 20/12/2026 (F2) — protection du site dans le navigateur (CSP)

**Branche :** `phase-2-securite`. **Outil :** Claude Code (appli de bureau Claude). Un commit local, rien d'envoyé.

### Ce qui a été fait

- **Règle** dans `index.html`, avant tout script : seuls les scripts du site tournent, et la page ne contacte que les adresses de la liste (Firebase, météo, taux, vols, liens courts, cartes Google). Le petit script de la page est reconnu à son empreinte.
- **Test** : `tests/protection-navigateur.test.mjs` compare la liste au code. Une nouvelle adresse oubliée, une adresse inutile ou un script de page modifié font échouer la suite.
- **Trouvé en route** : sur iPhone et Safari, le SDK chargeait deux scripts de Google (`apis.google.com`) avant d'ouvrir l'appli, pour des fenêtres de connexion que GetReady n'utilise pas. `initializeAuth` remplace `getAuth`, avec la même mémoire de connexion.
- **Mode fictif** : la règle du site s'applique aussi ; celle du mode fictif, plus sévère, s'ajoute.
- **Vérifié** : 731 tests ; émulateur 156 sur 156 dans les deux modes ; parcours Chrome ; vrai SDK dans Chrome et dans Safari (iPhone simulé) : scripts ajoutés, envois et cadres vers une adresse inconnue bloqués, rien d'utile bloqué, connexion gardée après rechargement, PDF joint ouvert.
- **Limites** : les styles écrits dans la page restent permis (l'appli s'en sert) ; GitHub Pages ne permet pas d'interdire l'affichage du site dans le cadre d'un autre site (`frame-ancestors`). `api.allorigins.win` reste dans la liste jusqu'à M5. Pas vérifié : vrai téléphone, vrai compte, site en ligne.
- **Tests** : `npm test` 731 sur 731. **Versions** : `app.js?v=172`, `app.css?v=76`, service worker `v231`.

### PROCHAINE ÉTAPE

**Phase 2 :** RGPD (supprimer un séjour et son compte, télécharger ses données), puis Worker de vols (M4, M5). Première publication des règles par Mohamed : `docs/PUBLIER-LES-REGLES.md`.

En attente de Mohamed : voir `NOTES_PROJET.md`, section 9.

## 20/12/2026 (M3) — contenu contrôlé par les règles d'accès

**Branche :** `phase-2-securite`. **Outil :** Claude Code (appli de bureau Claude). Un commit local, rien d'envoyé.

### Ce qui a été fait

- **Problème** : un membre qui contourne l'appli pouvait enregistrer n'importe quoi dans un séjour, et le rendre illisible pour tous.
- **Séjours** : types des champs, 2000 éléments par liste, 500 caractères pour le nom, aucun champ en trop dans le document, date d'enregistrement posée par le serveur. Un champ inconnu dans les données reste accepté (40 champs au plus) : une future version ne bloquera personne.
- **Membres** : l'adresse affichée est celle du compte, et la fiche ne change plus après sa création. **Invitations** : vraie forme d'adresse, 8 jours au plus.
- **Appli** : mêmes limites vérifiées avant l'envoi (`ONLINE_LIMITS`), avec un message clair si un séjour est trop gros ; l'enregistrement reprend dès qu'il est allégé. Nom du séjour : 80 caractères au plus dans « Modifier le séjour ».
- **Règles** : ajoutées seulement à `docs/firebase/regles-publication-2.rules`. `firestore.rules` n'est **pas modifié**, rien n'est publié.
- **Vérifié** : 726 tests ; émulateur 156 sur 156 dans les deux modes ; l'appli joue les mêmes scénarios avec les deux fichiers de règles ; chacun des 31 contrôles, enlevé, fait échouer un test ; vrai SDK avec ces règles ; Chrome en 320, 390 et 1280 px.
- **Limites** : les règles ne regardent pas l'intérieur de chaque activité ou dépense (le langage des règles n'a pas de boucle). Pas vérifié : les vrais séjours déjà en ligne, à contrôler avant la 2e publication.
- **Tests** : `npm test` 726 sur 726. **Versions** : `app.js?v=171`, `app.css?v=76`, service worker `v230`.

### PROCHAINE ÉTAPE

**Phase 2 :** règle de sécurité du navigateur (CSP) sur le vrai site, puis RGPD (supprimer un séjour et son compte). Première publication des règles par Mohamed : `docs/PUBLIER-LES-REGLES.md`.

En attente de Mohamed : voir `NOTES_PROJET.md`, section 9.

## 20/12/2026 (M2) — adresse e-mail confirmée pour accepter une invitation

**Branche :** `phase-2-securite`. **Outil :** Claude Code (appli de bureau Claude). Un commit local, rien d'envoyé.

### Ce qui a été fait

- **Problème** : un compte pouvait être créé avec l'adresse de quelqu'un d'autre, puis utiliser son lien d'invitation.
- **Appli** : e-mail de confirmation envoyé à la création du compte, demandé en français. Réglages, « Compte » : bloc pour le recevoir ou le renvoyer, visible seulement si l'adresse n'est pas confirmée.
- **Invitation** : elle attend la confirmation ; au retour dans l'appli, elle s'ouvre toute seule. Le jeton de connexion est renouvelé, sinon les règles refuseraient encore pendant une heure au plus.
- **Rien d'autre n'est bloqué** : ses propres séjours et les séjours déjà rejoints marchent sans confirmation.
- **Règles** : `docs/firebase/regles-publication-2.rules` = `firestore.rules` plus l'adresse confirmée (un test le garantit). `firestore.rules` n'est **pas modifié** : publiée avant le nouveau site, cette règle empêcherait d'accepter toute invitation, car le site en ligne n'envoie pas l'e-mail.
- **Mode fictif** : `?fictif-confirmer=nora` ou `getreadyFictif.confirmerEmail('nora')` remplace le lien de l'e-mail.
- **Vérifié** : 724 tests ; émulateur 147 sur 147 dans les deux modes (tests des règles rejoués sur les deux fichiers) ; Chrome en 320, 390 et 1280 px ; vrai SDK avec les émulateurs de connexion et de base : lien touché, invitation acceptée, contournement refusé (403).
- **Pas vérifié** : un vrai e-mail reçu dans une vraie boîte, un vrai téléphone. Rien n'est publié.
- **Tests** : `npm test` 724 sur 724. **Versions** : `app.js?v=170`, `app.css?v=76`, service worker `v229`.

### PROCHAINE ÉTAPE

**Phase 2 :** contrôle des données dans les règles (M3, à ajouter à `regles-publication-2.rules`), puis CSP. Première publication des règles par Mohamed : `docs/PUBLIER-LES-REGLES.md`.

En attente de Mohamed : voir `NOTES_PROJET.md`, section 9.

## 20/12/2026 (SDK Firebase hébergé (lot 1f)) — Firebase rangé avec le site, ouverture sans réseau

**Branche :** `phase-2-securite`. **Outil :** Claude Code (appli de bureau Claude). Un commit local, rien d'envoyé.

### Ce qui a été fait

- **Accord de Mohamed** (20/12, « Oui, télécharge ») : trois fichiers officiels 10.12.2 de `www.gstatic.com` (690 Ko, 0 €) dans `vendor/firebase-10.12.2/`, avec la licence Apache 2.0 et leurs empreintes.
- **Seule modification** : `firebase-auth.js` et `firebase-firestore.js` chargent `./firebase-app.js` au lieu de l'adresse de Google. `tests/firebase-heberge.test.mjs` vérifie que rien d'autre n'a changé.
- **Hors connexion** : `sw.js` garde ces fichiers sur l'appareil. L'accueil montre tout de suite le séjour de l'appareil pendant la vérification en ligne (état `checking`), au lieu de « Chargement… ».
- **Corrigé aussi** : une modification faite après une ouverture sans réseau affiche « tes modifications partiront au retour du réseau ».
- **Mode fictif** : le vrai SDK étant maintenant dans le dossier du site, la CSP ne suffisait plus. Le serveur fictif ne le donne jamais : un module qui s'arrête avec une erreur le remplace.
- **Vérifié** : 720 tests ; émulateur 94 sur 94 dans les deux modes ; parcours Chrome ; vrai SDK de `vendor/` avec l'émulateur, Internet bloqué puis tout coupé : séjour ouvert en 2 à 3 secondes, ajout envoyé tout seul au retour, appli fermée après une déconnexion.
- **Pas vérifié** : vrai téléphone, vrai compte, réseau qui ne répond pas avec le vrai SDK (l'ouverture après 6 secondes n'est vérifiée qu'avec une lenteur simulée). La toute première ouverture demande toujours une connexion.
- **Tests** : `npm test` 720 sur 720. **Versions** : `app.js?v=169`, `app.css?v=76`, service worker `v228`.

### PROCHAINE ÉTAPE

**Phase 2 :** e-mail vérifié (M2), contrôle des données dans les règles (M3), puis CSP. Publication des règles par Mohamed : `docs/PUBLIER-LES-REGLES.md`.

En attente de Mohamed : voir `NOTES_PROJET.md`, section 9.

## 20/12/2026 (E7, F5, E2) — protection des données : copie avant de remplacer, identifiants uniques, appli ouverte sans le service en ligne

**Branche :** `phase-2-securite`. **Outil :** Claude Code (appli de bureau Claude). Un commit local, rien d'envoyé.

### Ce qui a été fait

- **E7** : face à deux versions, celle qui n'est pas choisie est gardée sur l'appareil (Réglages, « Copie de secours », « Revenir à cette version »), une par séjour. Plus de place : une deuxième question prévient qu'elle sera perdue.
- **F5** : `newItemId()` remplace `Date.now()` pour tous les nouveaux éléments (heure, trois chiffres au hasard, toujours croissant sur l'appareil). Les anciens identifiants restent valables.
- **E2** : si le service en ligne ne répond pas (panne, ou plus de 6 secondes d'attente), l'appli s'ouvre avec le dernier séjour gardé sur l'appareil. Les modifications partent toutes seules ensuite ; nouvel essai toutes les 30 secondes et au retour du réseau.
- **Sécurité** : l'appli ne s'ouvre ainsi que pour le compte encore connecté (`getready_signed_in`), jamais après une déconnexion ni avec un lien d'invitation.
- **Trouvé en route et corrigé** : ouverte hors connexion, l'appli montrait le séjour principal à la place du dernier séjour ouvert. La liste des séjours se complète maintenant au retour du réseau.
- **Vérifié** : 716 tests ; émulateur dans les deux modes ; Chrome avec une panne et une lenteur simulées, en 390 et 1280 px.
- **Limites** : sans service, seul le dernier séjour ouvert s'affiche ; créer un séjour et se déconnecter demandent une connexion. La première ouverture après la mise à jour doit se faire en ligne. Le SDK Firebase vient toujours de gstatic.com : l'héberger avec le site rendrait l'ouverture hors connexion immédiate (téléchargement à faire accepter). Pas vérifié : vrai téléphone, vraie panne.
- **Tests** : `npm test` 716 sur 716. **Versions** : `app.js?v=168`, `app.css?v=76`, service worker `v227`.

### PROCHAINE ÉTAPE

**Phase 2 :** SDK Firebase hébergé avec le site (téléchargement à faire accepter par Mohamed), e-mail vérifié (M2), contrôle des données dans les règles (M3). Publication des règles par Mohamed : `docs/PUBLIER-LES-REGLES.md`.

En attente de Mohamed : voir `NOTES_PROJET.md`, section 9.

## 20/12/2026 (T34, T101 à T106) — les 7 derniers défauts du tour complet : invitations, membres, appareil partagé

**Branche :** `phase-2-securite`. **Outil :** Claude Code (appli de bureau Claude). Un commit local, rien d'envoyé.

### Ce qui a été fait

- **T34** : un lien d'invitation expiré, inconnu ou pour une autre adresse ouvre une fenêtre claire, avec « Changer de compte » (le lien est gardé) ou « Rester ici » (le lien est oublié). En ligne, les règles refusent de lire ces invitations : avant, la personne voyait une demi-seconde « Missing or insufficient permissions. ».
- **T102** : « Se déconnecter » propose « Effacer aussi mes séjours de cet appareil » (décoché). Un séjour pas entièrement enregistré en ligne n'est jamais effacé ; les photos et PDF joints non plus, ils n'existent que là. Un compte sans séjour voit son vrai accueil, même après un autre compte.
- **T101** : le premier séjour envoyé entre tout de suite dans « Mes séjours ». **T104** : les personnes se chargent seules après « Prendre la version en ligne ».
- **T105** : la liste des personnes est vidée au changement de séjour et si elle ne peut pas être relue ; « Retirer » ne prétend plus avoir retiré quelqu'un qui n'avait déjà plus accès. **T106** : inviter une personne déjà membre le dit, sans créer de lien.
- **T103** : hors connexion, des avertissements dans la console au lieu d'erreurs.
- **Vérifié** : 706 tests ; émulateur dans les deux modes ; Chrome en 390 et 1280 px, clair et sombre.
- **Pas vérifié** : vrai compte, vrai téléphone.
- **Tests** : `npm test` 706 sur 706. **Versions** : `app.js?v=167`, `app.css?v=76`, service worker `v226`.

### PROCHAINE ÉTAPE

**Phase 2 :** F5 (identifiants en double), E7 (copie avant « Garder mes changements »), E2 (appli utilisable si Firebase ne charge pas), puis e-mail vérifié (M2) et contrôle des données (M3). Publication des règles par Mohamed : `docs/PUBLIER-LES-REGLES.md`.

En attente de Mohamed : voir `NOTES_PROJET.md`, section 9.

## 19/12/2026 (C1, T36, T37, T38) — modifications à plusieurs et hors connexion : réunies, plus jamais effacées en silence

**Branche :** `phase-2-securite`. **Outil :** Claude Code (appli de bureau Claude). Un commit local, rien d'envoyé.

### Ce qui a été fait

- **C1 et T38 (le plus grave)** : chaque enregistrement réécrivait tout le séjour sans regarder la version en ligne ; la dernière personne effaçait le travail de l'autre. `enqueueCloudWrite` passe maintenant par `runTransaction` : lire la version en ligne, puis écrire seulement si elle n'a pas changé depuis le point de départ de l'appareil.
- **Réunir deux versions** (`mergeTripVersions`, dans `js/firebase-sync.js`) : deux choses différentes sont gardées toutes les deux, sans question. La même dépense, le même vol, le même titre changés des deux côtés : rien n'est écrit, la personne choisit. Même prudence quand le résultat n'aurait pas de sens (activité sur une journée supprimée, dépense pour une personne retirée, départ de l'un et retour de l'autre).
- **T37** : le point de départ est gardé avec la modification en attente. Après un rechargement, elle part toute seule ; sans modification en attente, la version plus récente d'un autre s'affiche sans question (empreinte `getready_local_trip_synced_…`).
- **T36** : hors connexion, « tes modifications partiront au retour du réseau », sans « Enregistrement… » sans fin ni renvoi vers les Réglages. Nouvel essai automatique (5 s, puis de plus en plus espacé), et au retour du réseau, y compris pour un séjour quitté entre-temps.
- **Pas de champ `revision`** (prévu le 06/12) : on compare le contenu. La structure des données ne change pas, et les appareils restés sur l'ancienne version du site ne gênent pas.
- **Vérifié** : 20 nouveaux tests, dont 4 000 paires de modifications au hasard ; émulateur 94 sur 94 dans les deux modes avec le vrai SDK ; Chrome avec Léa et Yanis dans deux onglets.
- **Limites** : la protection vaut pour les appareils qui ont cette version. Tant que le site en ligne a l'ancien code, il peut encore écraser. « Garder mes changements » remplace toute la version en ligne : l'amélioration (E7) reste à faire. Pas vérifié : vrai compte, vraie coupure de réseau sur un téléphone.
- **Tests** : `npm test` 695 sur 695. **Versions** : `app.js?v=166`, `app.css?v=75`, service worker `v225`.

### PROCHAINE ÉTAPE

**Phase 2 :** T34 (message d'échec d'invitation effacé trop vite), T101 à T106, puis E7 (sauvegarde avant de remplacer la version en ligne). Publication des règles par Mohamed : `docs/PUBLIER-LES-REGLES.md`.

En attente de Mohamed : voir `NOTES_PROJET.md`, section 9.

## 19/12/2026 (guide de publication des règles) — guide pour publier les règles d'accès, essayé avec le code du site en ligne

**Branche :** `phase-2-securite`. **Outil :** Claude Code (appli de bureau Claude). Un commit local, rien d'envoyé.

### Ce qui a été fait

- **Demande de Mohamed** : un guide pas à pas, `docs/PUBLIER-LES-REGLES.md` (copie des règles actuelles, comparaison, publication, vérification, retour arrière). **Rien n'est publié.** Copie des règles en ligne (14/11) dans `docs/firebase/regles-publiees-2026-11-14.rules`.
- **Code du site en ligne (`main`, 26/11) essayé à l'émulateur** : avec les règles publiées, « Lecture des séjours personnels impossible » et création d'un séjour refusée (E5 reproduit) ; avec les nouvelles, aucune erreur, création acceptée, séjour principal et membres actuels inchangés. Test temporaire, pas gardé dans le dépôt.
- **Précision sur E6** : avec les règles publiées, l'appli ne peut pas créer de deuxième séjour, donc pas d'invitation à un autre séjour. Le risque en ligne est faible aujourd'hui ; la faille se serait ouverte en publiant les règles du 17/11 sans correction.
- **Visiteur sans compte** : 3 nouveaux tests (lecture, liste, écriture) ; tout est refusé. Émulateur 89 sur 89 dans les deux modes.
- **Tests** : `npm test` 680 sur 680. **Versions** : `app.js?v=165`, `app.css?v=75`, service worker `v224`.

### PROCHAINE ÉTAPE

**Phase 2 :** Mohamed publie les règles avec `docs/PUBLIER-LES-REGLES.md`, puis dit ce qu'il a vu. Ensuite T37 et C1 (modifications hors connexion et à plusieurs).

En attente de Mohamed : voir `NOTES_PROJET.md`, section 9.

## 19/12/2026 (E6, M12) — règles d'accès : une invitation n'ouvre plus que son séjour

**Branche :** `phase-2-securite`. **Outil :** Claude Code (appli de bureau Claude). Un commit local, rien d'envoyé.

### Ce qui a été fait

- **Accord de Mohamed** (19/12) pour modifier `firestore.rules`, **sans rien publier**.
- **E6 (faille)** : une invitation à un seul séjour permettait aussi d'entrer dans le séjour principal de la personne qui invite. `hasValidInvite` exige maintenant une invitation faite pour ce séjour (`legacy`, ou sans `tripId` pour les anciennes). La règle lit l'invitation, jamais ce que la personne écrit dans sa propre fiche.
- **M12** : supprimer une invitation déjà absente est accepté ; sinon « Retirer » une personne échouait.
- **Vérifié** : les 4 tests qui reproduisaient ces défauts (« échec attendu ») sont devenus de vrais tests et passent ; un test de plus contre les abus (autre compte, visiteur sans compte). Émulateur 86 sur 86 dans les deux modes.
- **À savoir** : les règles publiées sur Firebase restent les anciennes tant que Mohamed ne les publie pas, donc la faille est encore ouverte en ligne. Corriger les règles n'enlève pas une personne déjà entrée grâce à la faille : vérifier la liste des membres du séjour principal après la publication.
- **Pas fait** : M2 (adresse e-mail vérifiée) : une personne qui crée un compte avec l'adresse d'un autre, sans la prouver, peut encore utiliser un lien qu'elle aurait reçu.
- **Tests** : `npm test` 680 sur 680. **Versions** : `app.js?v=165`, `app.css?v=75`, service worker `v224`.

### PROCHAINE ÉTAPE

**Phase 2 :** préparer avec Mohamed la 1re publication des règles (c'est lui qui la fait), puis T37 et C1 (modifications hors connexion et à plusieurs).

En attente de Mohamed : voir `NOTES_PROJET.md`, section 9.

## 19/12/2026 (rien ne défile sur les côtés) — pages et fenêtres défilent seulement de haut en bas

**Branche :** `phase-2-securite`. **Outil :** Claude Code (appli de bureau Claude). Un commit local, rien d'envoyé.

### Ce qui a été fait

- **Demande de Mohamed** : la fenêtre « Ajouter une activité ce jour » glissait sur les côtés ; plus aucun défilement horizontal, partout, sur téléphone et ordinateur.
- **Cause, reproduite au doigt sur l'iPhone simulé** : Safari donne au champ date invisible du petit bouton calendrier (44 px) une largeur à lui de 131 px. Il dépassait de l'écran, et une fenêtre en `overflow-y: auto` accepte aussi de glisser sur l'autre axe. Six fenêtres touchées : activité, vol, réservation, trajet, étape, « Modifier le séjour ». Chrome ne le montrait pas, et `overflow-x: hidden` sur `body` cachait les débordements aux anciens contrôles.
- **Corrigé** : champs date et heure contenus dans leur bouton, axe horizontal fermé sur toutes les fenêtres (`css/epure.css`, dernière section).
- **Aussi** : étapes et jours de l'itinéraire, listes de Préparatifs : ils passent à la ligne au lieu de défiler. Mots et liens très longs coupés au lieu d'élargir leur carte. Recentrages horizontaux automatiques retirés de `js/app.js`.
- **Vérifié** : dans Safari (iPhone simulé), 41 contrôles, toutes les pages et fenêtres, textes très longs compris, téléphone droit et couché, et le même glissé du doigt ne déplace plus rien ; dans Chrome, 240 contrôles de 320 à 1280 px, avec 11 étapes et 17 jours. Un test interdit les zones qui défilent sur les côtés.
- **Pas vérifié** : vrai iPhone, iPad.
- **Tests** : `npm test` 680 sur 680. **Versions** : `app.js?v=165`, `app.css?v=75`, service worker `v224`.

### PROCHAINE ÉTAPE

**Phase 2 :** faille E6 des règles d'accès et M12.

En attente de Mohamed : voir `NOTES_PROJET.md`, section 9.

## 19/12/2026 (T1, T35) — phase 2 commencée : créer son séjour depuis celui de quelqu'un d'autre, séjour partagé supprimé

**Branche :** `phase-2-securite`. **Outil :** Claude Code (appli de bureau Claude). Un commit local, rien d'envoyé.

### Ce qui a été fait

- **Décision de Mohamed** : phase 2 d'abord, avant les nouvelles fonctionnalités. Nouvelle branche `phase-2-securite`, à partir de la fin de `phase-1-design`.
- **T1 (bloquant)** : « Nouveau séjour » ne faisait rien quand le séjour ouvert était celui de quelqu'un d'autre, ou n'existait plus. Le séjour est maintenant toujours créé dans l'espace de la personne connectée (`createPersonalTrip`). Déconnexion pendant l'enregistrement : rien ne s'ouvre, il est là à la prochaine connexion.
- **T35** : séjour partagé supprimé (`showMissingSharedTrip`) : l'accueil dit « Ce séjour n'existe plus » et propose d'en créer un, ou d'en ouvrir un autre. L'appli ne propose plus de le recréer vide chez la personne qui l'organisait. Une vraie copie gardée sur l'appareil reste affichée ; les saisies y sont gardées sans partir en ligne.
- **Vérifié** : émulateur 85 sur 85 dans les deux modes, dont 2 scénarios avec les vraies règles `firestore.rules` (lues, pas modifiées) ; Chrome en 320, 390, 820 et 1280 px avec Jules, Léa et Sami.
- **Pas vérifié** : vrai compte Firebase. Les règles publiées datent du 14/11 et n'ont pas encore le bloc des séjours multiples (E5) : en ligne, créer un autre séjour reste refusé tant que les nouvelles règles ne sont pas publiées.
- Tests adaptés : trois d'entre eux copiaient des données dans le séjour vide d'une autre personne ; ils portent maintenant sur un séjour à soi.
- **Tests** : `npm test` 677 sur 677. **Versions** : `app.js?v=164`, `app.css?v=74`, service worker `v223`.

### PROCHAINE ÉTAPE

**Phase 2 :** faille E6 des règles d'accès et M12 (accord de Mohamed avant de modifier `firestore.rules`), avec les tests de l'émulateur ; la publication est faite par Mohamed.

En attente de Mohamed : voir `NOTES_PROJET.md`, section 9.

## 19/12/2026 (phase 1 validée) — Mohamed valide la phase 1

**Branche :** `phase-1-design`. **Outil :** Claude Code (appli de bureau Claude). Un commit local, rien d'envoyé.

### Ce qui a été fait

- **Décision de Mohamed** : « Oui, je valide ». Tous les défauts de phase 1 du tour complet sont réglés. Aucun changement de code.
- **Pas fait au moment de la validation, à reprendre** : mesures axe et Lighthouse, parcours Playwright (téléchargements à faire accepter par Mohamed), essai sur de vrais téléphones, icônes Font Awesome réduites à celles utilisées.
- **Reste en phase 2** : T1 (bloquant), T34 à T38, T101 à T106, et la faille E6 des règles d'accès.

### PROCHAINE ÉTAPE

**Choix de Mohamed :** phase 2 d'abord (proposé), ou une nouvelle fonctionnalité. Pour la phase 2 : nouvelle branche à partir de la fin de `phase-1-design`, puis T1 avec l'émulateur.

En attente de Mohamed : voir `NOTES_PROJET.md`, section 9.

## 19/12/2026 (photo de connexion) — photo de l'écran de connexion au choix

**Branche :** `phase-1-design`. **Outil :** Claude Code (appli de bureau Claude). Un commit local, rien d'envoyé.

### Ce qui a été fait

- **Décision de Mohamed** : la photo du mont Fuji reste, et chacun peut la changer soi-même.
- **Écran de connexion** : bouton « Changer la photo » dans le coin de l'image ; une fois changée, « Photo d'origine » la remet (icônes seules sur téléphone, pour ne pas couvrir la photo). **Réglages › Affichage** : aperçu, « Changer » et « Photo d'origine ».
- **Rangement** : nouveau module `js/photo-connexion.js`, base IndexedDB `getready-apparence`, image réduite à 1600 px. Dans l'appareil seulement, la même pour tous les comptes ; rien ne part en ligne. Le repère `getready_login_photo` (localStorage) est lu avant l'affichage : le Fuji n'apparaît pas une seconde avant la photo choisie. Photo effacée par le navigateur : le Fuji revient.
- **T47 clos par décision** : la petite étoile (marque d'un générateur d'images) reste sur la photo du Fuji d'origine, visible sur grand écran. À savoir dire à l'oral.
- **Vérifié** : 7 nouveaux tests ; Chrome en 320, 390, 820 et 1280 px, clair et sombre (choix, rechargement, PDF refusé, clavier, retour au Fuji) ; Safari sur l'iPhone simulé.
- **Limites** : sur un très petit téléphone (320 × 640), l'image est masquée à la connexion (T48), la photo se change dans Réglages. Photo centrée, sans recadrage. Pas vérifié : vrai iPhone, appareil photo.
- **Tests** : `npm test` 671 sur 671. **Versions** : `app.js?v=163`, `app.css?v=73`, service worker `v222`.

### PROCHAINE ÉTAPE

**Phase 1 :** tous les défauts de la liste sont réglés ; validation de la phase 1 par Mohamed, puis choix des nouvelles fonctionnalités.

En attente de Mohamed : voir `NOTES_PROJET.md`, section 9.

## 19/12/2026 (T39) — appareil neuf : le séjour en ligne s'ouvre sans question

**Branche :** `phase-1-design`. **Outil :** Claude Code (appli de bureau Claude). Un commit local, rien d'envoyé.

### Ce qui a été fait

- **Défaut T39** : sur un navigateur neuf ou une appli tout juste ajoutée à l'écran d'accueil, le compte s'ouvrait sur « Mon séjour » vide, et le bouton mis en avant (« Garder la version de cet appareil ») aurait remplacé le vrai séjour par ce vide.
- **Accord de Mohamed** (19/12) : exception à la règle de la phase 1, pour cette seule correction dans le code de synchronisation de `js/firebase-sync.js`. Console Firebase et `firestore.rules` non touchées.
- **Correction** : `isUntouchedLocalTrip` compare l'appareil au séjour vide d'origine (`createEmptyTripData`). S'ils sont identiques et que rien n'attend d'être envoyé, le séjour en ligne s'ouvre, sans aucune écriture en ligne. À la moindre différence (titre, une seule entrée, champ inconnu) ou si le modèle manque, la question reste posée comme avant.
- **Vérifié** : 5 nouveaux tests et 2 scénarios d'émulateur (83 sur 83 dans les deux modes) ; Chrome en 390 et 1280 px avec Léa, Yanis, Sami et un brouillon local ; Safari sur l'iPhone simulé.
- **Pas vérifié** : icône ajoutée à neuf sur l'écran d'accueil (même code que Safari neuf), vrai iPhone, vrai compte Firebase.
- **Tests** : `npm test` 664 sur 664. **Versions** : `app.js?v=162`, `app.css?v=72`, service worker `v221`.

### PROCHAINE ÉTAPE

**Phase 1 :** photo du Fuji à remplacer (T47), puis validation de la phase 1 par Mohamed.

En attente de Mohamed : voir `NOTES_PROJET.md`, section 9.

## 19/12/2026 (comme une application) — GetReady ajouté à l'écran d'accueil : plus de barre en haut, vraie ouverture d'application

**Branche :** `phase-1-design`. **Outil :** Claude Code (appli de bureau Claude). Un commit local, rien d'envoyé.

### Ce qui a été fait

- **Demande de Mohamed** : vérifier le site ajouté à l'écran d'accueil de l'iPhone, et retirer la barre du haut (nom, « + », Réglages) qui prenait trop de place. Essayé sur l'iPhone simulé (Xcode), en clair et en sombre.
- **Téléphone et tablette (jusqu'à 1079 px)** : plus de barre. « + » et Réglages sur la ligne du titre (36 px à l'œil, 44 px au doigt) ; « Changer » sur la carte du séjour s'il y en a plusieurs ; phrases d'explication sous les titres retirées. Sur l'accueil, le contenu commence environ 85 px plus haut. L'ordinateur garde sa barre.
- **Ouverture** : iOS montrait un écran noir. `js/pwa.js` dessine l'image d'ouverture (logo, quatre versions) à la taille exacte de l'appareil ; iOS la lit au moment de l'ajout, donc une icône déjà posée doit être remise. Déjà connecté : logo seul (`is-returning`), plus de page de connexion ; messages d'attente après 2,5 s, erreurs tout de suite.
- **Clavier dans l'appli installée** : la fenêtre passait sous l'heure, et un vide restait sous « Enregistrer » ; corrigé.
- **Mode fictif** : l'appli installée s'ouvre sur le compte de Léa (manifeste servi par le serveur d'essai) et le bandeau descend au-dessus des onglets.
- **Vu et pas corrigé (accord de Mohamed nécessaire, code de synchronisation)** : T39. Sur une appli tout juste installée, le compte s'ouvre sur « Mon séjour » vide, et le bouton mis en avant est « Garder la version de cet appareil », qui remplacerait le vrai séjour par le séjour vide.
- **Pas vérifié** : vrai iPhone, mode hors ligne de l'appli installée, anciens iOS (heure en blanc possible sur fond clair avec `black-translucent`). L'écran noir d'environ 3 s au tout premier instant, vu après une fermeture forcée dans le simulateur, est à revoir sur un vrai iPhone.
- **Tests** : `npm test` 659 sur 659. **Versions** : `app.js?v=162`, `app.css?v=72`, service worker `v220`.

### PROCHAINE ÉTAPE

**Phase 1 :** accord de Mohamed pour T39, photo du Fuji à remplacer (T47), puis sa validation de la phase 1.

En attente de Mohamed : voir `NOTES_PROJET.md`, section 9.

## 19/12/2026 (photos légères) — photos du site 3,4 fois plus légères

**Branche :** `phase-1-design`. **Outil :** Claude Code (appli de bureau Claude). Un commit local, rien d'envoyé.

### Ce qui a été fait

- **Accord de Mohamed** (E3) : les quatre images de voyage passent de 2 398 à 702 Ko (− 71 %), en WebP, aux mêmes dimensions (1800 × 1013). Sur l'accueil, l'image par défaut passe de 460 à 104 Ko.
- **Vignettes** : « Modifier le séjour » chargeait les quatre grandes images pour des vignettes de 152 px ; elle charge maintenant quatre petites versions (52 Ko en tout).
- **Rendu** : écart mesuré à la taille réelle d'affichage (PSNR de 39 à 41 dB, SSIM de 0,95 à 0,97) et comparaison à l'œil sur les zones les plus détaillées : pas de différence visible.
- **Originaux** `.jpg` gardés dans `images/travel/` (une maquette s'en sert), plus jamais chargés par le site. Créés avec Chrome, sans rien télécharger.
- **Contrôles Chrome** : 55 sur 55 (5 tailles), accueil 42 sur 42. Safari (iPhone simulé) : l'accueil affiche bien la nouvelle image ; les vignettes n'y ont pas été regardées. Lighthouse pas refait (téléchargement à accepter).
- **Tests** : `npm test` 650 sur 650. **Versions** : `app.js?v=161`, `app.css?v=70`, service worker `v217`.

### PROCHAINE ÉTAPE

**Phase 1 :** photo du Fuji à remplacer (T47, image à choisir par Mohamed), puis sa validation de la phase 1.

En attente de Mohamed : voir `NOTES_PROJET.md`, section 9.

## 19/12/2026 (photos et fichiers joints, lien des infos) — photo ou PDF du billet gardé dans l'appareil, champ « Lien » dans les infos utiles

**Branche :** `phase-1-design`. **Outil :** Claude Code (appli de bureau Claude). Un commit local, rien d'envoyé.

### Ce qui a été fait

- **Demande de Mohamed** : pouvoir garder un billet qu'on n'a ni par e-mail ni par lien. « Prendre en photo » (au doigt) et « Choisir un fichier » (image ou PDF, 5 au plus, 10 Mo par PDF) dans les fenêtres réservation, vol, trajet et info utile ; trombone sur la carte, vue en grand sur fond blanc, « Partager une copie ».
- **Rangement** : nouveau module `js/pieces.js`, base IndexedDB `getready-pieces`, séparée par compte et par séjour (`pieceScope`). Rien ne part en ligne, aucun nom de fichier dans les données du séjour ; Cloud Storage demanderait l'offre payante Blaze. Photo réduite à 2400 px, ce qui retire aussi le lieu de prise de vue.
- **Aucune perte** : rien n'est gardé ni retiré avant « Enregistrer » ; le fichier d'un élément supprimé est effacé 30 jours après, et retrouvé avec « Annuler ».
- **Un vol a maintenant un identifiant** (`id`), créé à l'enregistrement, pour le relier à son fichier.
- **Infos utiles** : champ « Lien » vérifié comme pour une réservation, bouton « Ouvrir le lien » (T97).
- **Défaut trouvé pendant les contrôles et corrigé** : après un rechargement, la lecture des fichiers était interrompue et ils ne s'affichaient pas.
- **Limites dites à l'écran** : seulement sur cet appareil, pas dans la copie de secours. Safari peut effacer ces données d'un site non installé après 7 jours d'utilisation sans l'ouvrir : garder l'original.
- **Tests** : `npm test` 647 sur 647. **Versions** : `app.js?v=160`, `app.css?v=69`, service worker `v216`.

### PROCHAINE ÉTAPE

**Phase 1 :** décisions de Mohamed restantes (photo du Fuji T47, vitesse), puis sa validation de la phase 1.

En attente de Mohamed : voir `NOTES_PROJET.md`, section 9.

## 19/12/2026 (supprimer un vol ou un trajet) — un vol ou un trajet se supprime depuis sa fenêtre

**Branche :** `phase-1-design`. **Outil :** Claude Code (appli de bureau Claude). Un commit local, rien d'envoyé.

### Ce qui a été fait

- **Choix de Mohamed** : plus de corbeille sur les cartes ; bouton « Supprimer ce vol » ou « Supprimer ce trajet » en bas de la fenêtre de modification, caché pour un ajout, avec « Annuler » ensuite.
- **Défaut trouvé et corrigé** : les cartes ouvertes sont retenues par position ; supprimer un vol ouvrait la carte suivante (`openCardsAfterDelete`). Les trajets ouverts sont aussi refermés au changement de séjour.
- **Séjour partagé** : si la liste a changé pendant que la fenêtre était ouverte, on retrouve le bon vol par son contenu, sinon rien n'est supprimé et un message le dit (`openedTravelIndex`).
- **Contrôles Chrome** : 68 nouveaux (4 tailles), carnet 111, accueil 42, sans échec. `js/firebase-sync.js` et les fichiers protégés ne changent pas.
- **Tests** : `npm test` 636 sur 636. **Versions** : `app.js?v=159`, `app.css?v=68`, service worker `v215`.

### PROCHAINE ÉTAPE

**Phase 1 :** décisions de Mohamed restantes (photo du Fuji T47, champ lien des infos utiles T97, vitesse), puis sa validation de la phase 1.

En attente de Mohamed : voir `NOTES_PROJET.md`, section 9.

## 19/12/2026 (nom de l'accueil) — la page d'accueil s'appelle « Accueil » partout

**Branche :** `phase-1-design`. **Outil :** Claude Code (appli de bureau Claude). Un commit local, rien d'envoyé.

### Ce qui a été fait

- **Choix de Mohamed** : « Accueil ». Le menu de gauche sur ordinateur disait « Vue d'ensemble », le téléphone « Accueil ».
- Changé aussi dans le nom lu par les lecteurs d'écran et dans le README ; un test l'interdit maintenant.
- **Tests** : `npm test` 634 sur 634. **Versions** : `app.js?v=158`, `app.css?v=67`, service worker `v214`.

### PROCHAINE ÉTAPE

**Phase 1 :** décisions de Mohamed restantes (photo du Fuji T47, T94, T97, vitesse), puis sa validation de la phase 1.

En attente de Mohamed : voir `NOTES_PROJET.md`, section 9.

## 19/12/2026 (essai iPhone) — GetReady essayé dans Safari sur iPhone (simulateur Xcode), défauts corrigés

**Branche :** `phase-1-design`. **Outil :** Claude Code (appli de bureau Claude). Deux commits locaux, rien d'envoyé.

### Ce qui a été fait

- **Premier essai dans Safari** : iPhone 18 Pro simulé par Xcode (installé par Mohamed), serveur fictif local. Cinq gestes faits : dates et heure, clavier, budget, itinéraire, mode sombre.
- **Clavier** : il cachait « Annuler / Enregistrer ». `followKeyboard` (`js/app.js`) mesure la place visible (`visualViewport`) et la fenêtre s'y adapte (`data-keyboard`, `--ep-keyboard`, `--ep-view-top`). Téléphone couché : les boutons ne restent pas collés et le champ se place en haut du peu de place restante (essayé).
- **Listes déroulantes** : 28 px de haut dans Safari, qui ignore la hauteur minimale. La flèche est maintenant dessinée par l'appli (`css/epure-force.css`) ; le choix s'ouvre toujours avec la liste de l'appareil.
- **Montants et parts** : pavé de chiffres (`inputmode="decimal"`) ; 12,5 avec une virgule est bien lu.
- **Finitions** : coins du bas des fenêtres droits sur téléphone ; champs « Notes » à 88 px avec des marges ; liste « Mode » de l'itinéraire à 16 px (Safari agrandit la page sous 16 px).
- **Téléphone couché** : le contenu des pages passait sous l'encoche et les fenêtres dépassaient de l'écran ; corrigé (`.page`, `.modal-content` en `100dvh`).
- **Contrôles** : Chrome 411 sur 411 (13 fenêtres, 5 tailles) ; budget 77, carnet 111, itinéraire 34, textes coupés 16, sans échec. `js/firebase-sync.js` et les fichiers protégés ne changent pas.
- **Tests** : `npm test` 634 sur 634. **Versions** : `app.js?v=158`, `app.css?v=67`, service worker `v213`.

### PROCHAINE ÉTAPE

**Phase 1 :** décisions de Mohamed (photo du Fuji T47, nom de l'accueil, T94, T97, vitesse), puis sa validation de la phase 1.

En attente de Mohamed : voir `NOTES_PROJET.md`, section 9.

## 19/12/2026 (mode téléphone) — essai possible sur un téléphone du même Wi-Fi

**Branche :** `phase-1-design`. **Outil :** Claude Code (appli de bureau Claude). Un commit local, rien d'envoyé.

### Ce qui a été fait

- **`npm run telephone`** (accord de Mohamed le 19/12) : le serveur fictif s'ouvre sur l'adresse Wi-Fi privée du Mac, avec un lien à code secret nouveau à chaque démarrage, seulement les fichiers de l'appli, et un arrêt automatique après 2 heures. `npm run fictif` ne change pas : visible seulement sur le Mac.
- **Faux Firebase** : accepte cette adresse seulement si le serveur l'a écrite dans la page ; remplace `crypto.randomUUID`, absent sans https. Rien n'est changé dans l'appli.
- **Vérifié** : sans le code, rien n'est servi ; parcours en taille iPhone par l'adresse Wi-Fi, création d'un séjour comprise ; aucun appel au vrai Firebase.
- **Pas essayable ainsi** : installation de l'appli, hors connexion, copie automatique d'un lien (réservés à https).
- **Tests** : `npm test` 622 sur 622. **Versions** : `app.js?v=156`, `app.css?v=61`, service worker `v207`.

### PROCHAINE ÉTAPE

**Essai sur l'iPhone de Mohamed** (Safari), puis corriger ce qui est trouvé.

En attente de Mohamed : voir `NOTES_PROJET.md`, section 9.

## 19/12/2026 (étape 8, socle unique) — l'ancien style remplacé par un seul fichier

**Branche :** `phase-1-design`. **Outil :** Claude Code (appli de bureau Claude). Un commit local, rien d'envoyé.

### Ce qui a été fait

- **`css/base.css` (131 Ko) remplace `css/styles.css` et `css/getready-shell.css` (331 Ko).** Il ne garde que les déclarations qui décidaient encore de quelque chose. Tout le CSS de l'appli passe de 597 à 397 Ko (hors icônes).
- **Relevé dans Chrome** : 125 écrans et états (erreurs, compte vide, hors dates, invitation, fenêtres, démo…), 16 largeurs, clair et sombre, souris, clavier, boutons désactivés, avec et sans animations. 2 653 règles : 924 utiles, 66 mortes, 56 jamais vues mais gardées par prudence.
- **Comparé avant/après** avec un relevé témoin : 3 472 relevés, aucune différence de style. Trois états ambigus refaits à part : 84 lectures sur 84 identiques.
- **Tests** : sept fichiers lisaient le texte de l'ancien style ; ils vérifient maintenant ce qui décide vraiment de l'affichage.
- **Parcours rejoués** : 8 parcours (431 contrôles, 0 raté), plus les dates, les largeurs, les icônes, les couleurs et les contrastes.
- **Tests** : `npm test` 616 sur 616. **Versions** : `app.js?v=156`, `app.css?v=61`, service worker `v207`.

### PROCHAINE ÉTAPE

**Phase 1 :** répondre aux questions en attente, puis essai sur de vrais téléphones et validation par Mohamed. Au passage, faire passer petit à petit les règles de `base.css` vers `epure.css`.

En attente de Mohamed : voir `NOTES_PROJET.md`, section 9.

## 19/12/2026 (étape 8, nettoyage) — ancien style : règles mortes retirées

**Branche :** `phase-1-design`. **Outil :** Claude Code (appli de bureau Claude). Un commit local, rien d'envoyé.

### Ce qui a été fait

- **368 règles retirées et 113 raccourcies** dans `css/styles.css` et `css/getready-shell.css` (377 → 331 Ko) : leurs classes n'existent plus ni dans la page ni dans le code. Les classes fabriquées par le code (`is-…`) sont protégées.
- **Comparé dans Chrome** : 200 écrans (4 tailles et thèmes), 33 118 éléments visibles, styles calculés identiques, avec un relevé témoin de l'ancienne version. Les états au survol n'ont pas été comparés : une règle dont la classe n'existe pas ne peut pas s'appliquer.
- **Reste** : environ 331 Ko d'ancien style encore utilisé, à remplacer petit à petit pour arriver à un seul système.
- **Tests** : `npm test` 616 sur 616. **Versions** : `app.js?v=156`, `app.css?v=60`, service worker `v206`.

### PROCHAINE ÉTAPE

**Avec Mohamed :** regarder le nouveau design en local. Puis choisir : finir de remplacer l'ancien style, ou passer aux essais sur de vrais téléphones.

En attente de Mohamed : voir `NOTES_PROJET.md`, section 9.

## 19/12/2026 (étape 8, échelle unique) — design unifié : une seule échelle de textes, d'arrondis et de boutons

**Branche :** `phase-1-design`. **Outil :** Claude Code (appli de bureau Claude). Un commit local, rien d'envoyé.

### Ce qui a été fait

- **Mesuré dans Chrome sur 8 pages et 11 fenêtres**, avant puis après : 29 tailles de texte → 12, 9 graisses → 4, 8 sortes de titres → 5, 25 sortes de boutons → 15, 6 arrondis de cartes → 4 (dont les blocs sans arrondi).
- **Échelle** : textes 12 à 17, 20, 22, 28, 30 et 34 px (11 px pour les onglets du bas, choix de T24) ; graisses 400, 500, 600, 700 ; arrondis 12, 18, 24 px ; boutons de 36 ou 44 px. Aucun petit texte n'a rétréci.
- **Champs de recherche** : même aspect que les autres champs ; texte de 16 px partout, pour que l'iPhone ne zoome pas.
- **Vérifié dans Chrome** : 349 contrôles sur les parcours, 0 raté ; aucun débordement de 320 à 1920 px ; icônes, couleurs et contrastes.
- **Tests** : `npm test` 616 sur 616. **Versions** : `app.js?v=156`, `app.css?v=59`, service worker `v205`.

### PROCHAINE ÉTAPE

**Étape 8, suite :** retirer l'ancien style devenu inutile (`css/styles.css`, `css/getready-shell.css`), avec comparaison avant/après.

En attente de Mohamed : voir `NOTES_PROJET.md`, section 9.

## 19/12/2026 (fin de la nuit) — copie automatique avant l'import, et bilan

**Branche :** `phase-1-design`. **Outil :** Claude Code (appli de bureau Claude), seul pendant la nuit, avec l'accord de Mohamed (« tu peux enchainer les prochaines étapes sans me demander la permission »). Commits locaux seulement, rien d'envoyé.

### Ce qui a été fait

- **Avant chaque import**, le séjour affiché est gardé sur l'appareil. Réglages > Copie de secours propose « Revenir à cette version », pour ce séjour seulement. Les deux versions sont échangées : rien n'est perdu. S'il n'y a plus de place pour la garder, l'import est refusé.
- **Tests** : `npm test` 613 sur 613 ; `tests/avant-import.test.mjs` ajouté. **Versions** : `app.js?v=155`, `app.css?v=58`, service worker `v204`.
- **Contrôle d'ensemble** sur cette version : les 7 parcours Chrome de la nuit (415 contrôles, 0 raté), plus les dates, les largeurs (320 à 1920 px), les couleurs et les contrastes en clair et en sombre. Seul point trouvé : l'icône d'une aide, étirée en hauteur ; corrigée, puis contrôle des icônes refait.
- **Émulateur** : 81 sur 81 dans les deux modes après T32 et T33, dernier changement de `js/firebase-sync.js`.

### Bilan de la nuit

- Phase 1 : tous les défauts de la liste sont corrigés, sauf T47 (choix de photo). Restent en phase 2 : T1, T34 à T39, T101 à T106.
- Pas vérifié : vrai téléphone, Safari, vrai lecteur d'écran, axe et Lighthouse.

### PROCHAINE ÉTAPE

**Avec Mohamed :** regarder l'appli en local, répondre aux questions ci-dessous, puis étape 8 (design unifié) et essai sur de vrais téléphones.

En attente de Mohamed : nom de l'accueil ; vitesse sur téléphone ; photo du Fuji à changer (T47) ; une seule façon de supprimer un vol ou un trajet (T94) ; un champ lien pour les infos utiles (T97) ; téléchargement d'axe, Lighthouse et Playwright ; copie du dossier sur une clé USB ou un disque externe.

## 19/12/2026 (T74) — page bloquée derrière une fenêtre ouverte

**Branche :** `phase-1-design`. **Outil :** Claude Code (appli de bureau Claude), seul pendant la nuit, avec l'accord de Mohamed. Un commit local, rien d'envoyé.

### Ce qui a été fait

- **T74** : derrière une fenêtre ouverte, la page et le menu ne sont plus atteignables au clavier ni par un lecteur d'écran. Ils redeviennent libres dès que la fenêtre commence à se fermer, pour que le focus y retourne.
- **F4** : description de la page ajoutée pour les moteurs de recherche et les partages.
- **Vérifié dans Chrome** : les 13 fenêtres, avec et sans animations, à 375 et 1280 px. `js/firebase-sync.js` n'est pas touché.
- **Tests** : `npm test` 611 sur 611. **Versions** : `app.js?v=154`, `app.css?v=57`, service worker `v203`.

### PROCHAINE ÉTAPE

**Phase 1, étape 6, suite :** copie automatique avant l'import ; T47 attend une photo choisie par Mohamed ; le reste de la liste est en phase 2.

En attente de Mohamed : nom de l'accueil ; vitesse sur téléphone ; Playwright (plus tard) ; copie du dossier sur une clé USB ou un disque externe.

## 19/12/2026 (T41, T91, T93, T94, T95, T96, T97) — carnet et formulaires

**Branche :** `phase-1-design`. **Outil :** Claude Code (appli de bureau Claude), seul pendant la nuit, avec l'accord de Mohamed. Un commit local, rien d'envoyé.

### Ce qui a été fait

- **Formulaires** : T41 (touche Entrée) et T91 (boutons toujours visibles).
- **Carnet** : T93 à T97.
- **À décider par Mohamed** : une seule façon de supprimer un vol ou un trajet (T94), un champ lien pour les infos utiles (T97).
- **Vérifié dans Chrome** : parcours complet à 320, 375 (sombre) et 1280 px. `js/firebase-sync.js` n'est pas touché.
- **Tests** : `npm test` 609 sur 609. **Versions** : `app.js?v=153`, `app.css?v=57`, service worker `v202`.

### PROCHAINE ÉTAPE

**Phase 1, étape 6, suite :** T74 avec les fenêtres `<dialog>` (étape 7) ; T47 attend une photo choisie par Mohamed ; le reste de la liste est en phase 2.

En attente de Mohamed : nom de l'accueil ; vitesse sur téléphone ; Playwright (plus tard) ; copie du dossier sur une clé USB ou un disque externe.

## 19/12/2026 (T69, T70, T71, T72, T73, T75, T78, T79, T80, T107) — itinéraire et préparatifs : petits défauts

**Branche :** `phase-1-design`. **Outil :** Claude Code (appli de bureau Claude), seul pendant la nuit, avec l'accord de Mohamed. Un commit local, rien d'envoyé.

### Ce qui a été fait

- **Itinéraire** : T69 à T73, T75, T107. Une journée supprimée ne revient plus, les heures sont triées même écrites « 9h », et la carte n'est plus rechargée pour rien.
- **Préparatifs** : T78 à T80.
- **Vérifié dans Chrome** : 34 contrôles sur 34 à 375 px (sombre) et 1280 px (clair). `js/firebase-sync.js` n'est pas touché.
- **Tests** : `npm test` 603 sur 603. **Versions** : `app.js?v=152`, `app.css?v=56`, service worker `v201`.

### PROCHAINE ÉTAPE

**Phase 1, étape 6, suite :** carnet (T91, T93 à T97) et touche Entrée (T41), puis T74 avec les fenêtres `<dialog>` (étape 7).

En attente de Mohamed : nom de l'accueil ; vitesse sur téléphone ; Playwright (plus tard) ; copie du dossier sur une clé USB ou un disque externe.

## 19/12/2026 (T40, T42, T43, T44, T52, T53, T54, T58, T61, T62, T65, T68, T108, T112, T114) — accueil, réglages et carnet : petits défauts

**Branche :** `phase-1-design`. **Outil :** Claude Code (appli de bureau Claude), seul pendant la nuit, avec l'accord de Mohamed. Un commit local, rien d'envoyé.

### Ce qui a été fait

- **15 petits défauts** : T40, T42 à T44, T52 à T54, T58, T61, T62, T65, T68, T108, T112, T114. Détail dans `docs/phase-1/tour-complet.md`.
- **À savoir** : la photo d'un séjour ne change plus au toucher, mais avec « Enregistrer » ; « Annuler » garde l'ancienne.
- **T47 laissé à Mohamed** : la petite étoile sur la photo du Fuji est la marque d'un outil de génération d'images ; mieux vaut changer de photo que l'effacer.
- **Vérifié dans Chrome** : 42 contrôles sur 42 à 375 px (sombre) et 1280 px (clair), et les contrastes sur 76 écrans. `js/firebase-sync.js` n'est pas touché.
- **Tests** : `npm test` 598 sur 598. **Versions** : `app.js?v=151`, `app.css?v=55`, service worker `v200`.

### PROCHAINE ÉTAPE

**Phase 1, étape 6, suite :** itinéraire et préparatifs (T69 à T73, T75, T78 à T80, T107), puis carnet (T91, T93 à T97) et touche Entrée (T41).

En attente de Mohamed : nom de l'accueil ; vitesse sur téléphone ; Playwright (plus tard) ; copie du dossier sur une clé USB ou un disque externe.

## 19/12/2026 (T32, T33, T45, T46, T48, T50, T51, T56, T60, T98, T99, T100) — textes clairs pour la connexion, le compte et les séjours

**Branche :** `phase-1-design`. **Outil :** Claude Code (appli de bureau Claude), seul pendant la nuit, avec l'accord de Mohamed. Un commit local, rien d'envoyé.

### Ce qui a été fait

- **T32, T33** : plus de « Firebase », « cloud » ni « règles Firestore » à l'écran. Face à deux versions, les textes et les boutons disent ce que l'on garde et ce que l'on perd.
- **Connexion, compte, séjours** : T45, T46, T48, T50, T51, T56, T60, T98 à T100.
- **`js/firebase-sync.js`** : textes et affichage seulement ; émulateur 81 sur 81 dans les deux modes. L'événement `getready:sync-status` transporte en plus le message.
- **Vérifié dans Chrome** : 67 contrôles sur 67 à 320, 375 et 1280 px.
- **Tests** : `npm test` 591 sur 591. **Versions** : `app.js?v=150`, `app.css?v=54`, service worker `v199`.

### PROCHAINE ÉTAPE

**Phase 1, étape 6, suite :** les défauts mineurs, par page (accueil et réglages, itinéraire, préparatifs, carnet).

En attente de Mohamed : nom de l'accueil ; vitesse sur téléphone ; Playwright (plus tard) ; copie du dossier sur une clé USB ou un disque externe.

## 19/12/2026 (T31, T67, T77, T81, T82, T83, T84, T85, T86, T87, T88, T89, T90, T92, T110, T111, T113) — Budget lisible, juste et plus rapide

**Branche :** `phase-1-design`. **Outil :** Claude Code (appli de bureau Claude), seul pendant la nuit, avec l'accord de Mohamed. Un commit local, rien d'envoyé.

### Ce qui a été fait

- **Dépenses sur téléphone (T31)** : nom entier, payé ou à payer et par qui, sans rien de coupé de 320 à 430 px.
- **Budget, petits défauts** : T77, T81 à T90, T92, T110, T111, T113 ; accueil : T67. Détail dans `docs/phase-1/tour-complet.md`.
- **Vitesse (T90)** : avec 300 dépenses, un clic prend 47 ms au lieu de 503 ms (Chrome sur ce Mac, mesure faite seule).
- **Vérifié dans Chrome** : 77 contrôles sur 77 à 320, 375, 430 et 1280 px. `js/firebase-sync.js` n'est pas touché.
- **Tests** : `npm test` 587 sur 587. **Versions** : `app.js?v=149`, `app.css?v=53`, service worker `v198`.

### PROCHAINE ÉTAPE

**Phase 1, étape 6, suite :** T32 et T33 (derniers importants), puis les mineurs par page.

En attente de Mohamed : nom de l'accueil ; vitesse sur téléphone ; Playwright (plus tard) ; copie du dossier sur une clé USB ou un disque externe.

## 19/12/2026 (T28, T109) — date et heure lisibles en entier

**Branche :** `phase-1-design`. **Outil :** Claude Code (appli de bureau Claude), seul pendant la nuit, avec l'accord de Mohamed. Un commit local, rien d'envoyé.

### Ce qui a été fait

- **T28, T109** : la date et l'heure se lisent dans le champ texte ; à côté, un bouton calendrier ou horloge de 44 px ouvre le sélecteur du navigateur, au clic, avec Entrée ou Espace. « Début » et « Fin » d'une étape passent l'un sous l'autre sur un petit téléphone.
- **Vérifié dans Chrome** : 16 champs, 10 largeurs, souris et clavier, recopie dans les deux sens. À confirmer sur un vrai téléphone : l'ouverture du sélecteur au doigt.
- **Tests** : `npm test` 581 sur 581. **Versions** : `app.js?v=148`, `app.css?v=52`, service worker `v197`.

### PROCHAINE ÉTAPE

**Phase 1, étape 6, suite :** T31 à T33 (derniers importants).

En attente de Mohamed : nom de l'accueil ; vitesse sur téléphone ; Playwright (plus tard) ; copie du dossier sur une clé USB ou un disque externe.

## 19/12/2026 (T27) — T27 corrigé : plus de restes verts

**Branche :** `phase-1-design`. **Outil :** Claude Code (appli de bureau Claude). Un commit local, rien d'envoyé.

### Ce qui a été fait

- **T27** : les restes de l'ancienne palette verte sont passés aux couleurs du thème : Gérer l'itinéraire, journée et activité modifiées sur la page, détail et recherche d'un vol, guide « Pour bien démarrer », liens du Carnet, champ d'invitation.
- **Mode sombre** : champs, cartes du Budget et quelques textes étaient encore bleu-vert ; ils prennent le gris du thème.
- **Textes trop pâles vus au même contrôle** : « Voir les lieux sur la carte » au survol (texte blanc sur fond pâle), « Actif » dans Changer de séjour en sombre, compteur de la liste choisie dans Préparatifs.
- **Vérification** : `npm test` 578 sur 578, dont 4 nouveaux ; relevé automatique des couleurs dans Chrome, 76 écrans à 375 et 1280 px, en clair et en sombre, au repos et au survol : 0 couleur hors identité (l'ancienne version en montrait 28 en clair à 1280 px, 67 en sombre avant l'ajout du survol). Style seulement, donc pas d'émulateur.
- **Nouveau défaut mineur noté : T114** (contraste un peu juste au survol).
- **Versions** : `app.css?v=51`, service worker `v196` (`app.js` inchangé).

### PROCHAINE ÉTAPE

**Phase 1, étape 6, suite :** T28 (date et heure coupées dans « Choisir »), puis T31 à T33 (4 derniers importants), ensuite les mineurs par page.

En attente de Mohamed : nom de l'accueil ; vitesse sur téléphone ; Playwright (plus tard) ; copie du dossier sur une clé USB ou un disque externe.

## 19/12/2026 (T26) — T26 et T59 corrigés : menu réduit

**Branche :** `phase-1-design`. **Outil :** Claude Code (appli de bureau Claude). Un commit local, rien d'envoyé.

### Ce qui a été fait

- **T26** : menu de gauche réduit, le logo est entier et centré, le nom est masqué et le bouton « Développer » est juste dessous. Le « + » du bouton du bas est centré lui aussi.
- **T59** : après un rechargement en menu réduit, le bouton s'appelle bien « Développer le menu » pour un lecteur d'écran.
- **Vérification** : `npm test` 574 sur 574, dont 2 nouveaux ; Chrome à 1080, 1280 et 1920 px (clair et sombre), souris et écran tactile : 10 contrôles sur 10 à chaque taille. `js/firebase-sync.js` n'est pas touché, donc pas d'émulateur.
- **Versions** : `app.js?v=147`, `app.css?v=50`, service worker `v195`.

### PROCHAINE ÉTAPE

**Phase 1, étape 6, suite :** T27 (restes de l'ancienne palette verte), puis T28, T31 à T33 (5 derniers importants), ensuite les mineurs par page.

En attente de Mohamed : nom de l'accueil ; vitesse sur téléphone ; Playwright (plus tard) ; copie du dossier sur une clé USB ou un disque externe.

## 19/12/2026 (T25) — T25 et T55 corrigés : icônes centrées

**Branche :** `phase-1-design`. **Outil :** Claude Code (appli de bureau Claude). Un commit local, rien d'envoyé.

### Ce qui a été fait

- **T25** : les icônes sont au centre de leur pastille (menu de gauche, Mes séjours, Réinitialiser l'affichage, « Un vol / Un transport », ajout rapide d'un préparatif).
- **T55** : la coche de la photo choisie n'est plus une barre verticale.
- **Restes de T64 et T66 corrigés** : en sombre, l'icône « Réinitialiser » était encore rouge, et une bande bleutée restait en bas de toutes les pages sauf l'accueil. Les contrôles de ces deux défauts n'avaient pas regardé ces endroits.
- **Vérification** : `npm test` 572 sur 572, dont 4 nouveaux ; environ 2 000 icônes regardées dans Chrome à 375 px (sombre) et 1280 px (clair), 6 pages, 13 fenêtres, compte vide et connexion : plus aucune mal centrée. Style seulement, donc pas d'émulateur.
- **Versions** : `app.css?v=49`, service worker `v194` (`app.js` inchangé).

### PROCHAINE ÉTAPE

**Phase 1, étape 6, suite :** T26 (menu réduit : logo coupé), puis T27, T28, T31 à T33 (6 derniers importants), ensuite les mineurs par page.

En attente de Mohamed : nom de l'accueil ; vitesse sur téléphone ; Playwright (plus tard) ; copie du dossier sur une clé USB ou un disque externe.

## 19/12/2026 (T13) — T13 corrigé : plus de page trop large avec une longue étape

**Branche :** `phase-1-design`. **Outil :** Claude Code (appli de bureau Claude). Un commit local, rien d'envoyé.

### Ce qui a été fait

- **T13** : avec une étape de 5 jours ou plus, un texte masqué élargissait la page à 701 px sur un téléphone de 375 px. Il reste maintenant dans sa carte, et la rangée des jours défile dans son cadre.
- **Vérification** : `npm test` 568 sur 568, dont 1 nouveau ; 237 mesures de largeur dans Chrome, de 320 à 1920 px (3 séjours et la démo, 6 pages, 5 fenêtres) : 7 endroits trop larges avant, 0 après. Style seulement, donc pas d'émulateur.
- **Versions** : `app.css?v=48`, service worker `v193` (`app.js` inchangé).

### PROCHAINE ÉTAPE

**Phase 1, étape 6, suite :** T25, puis T26 à T28 et T31 à T33 (les 7 derniers défauts importants), ensuite les mineurs par page.

En attente de Mohamed : nom de l'accueil ; vitesse sur téléphone ; Playwright (plus tard) ; copie du dossier sur une clé USB ou un disque externe.

## 19/12/2026 (T12) — T12 terminé : « Partager » nomme le séjour

**Branche :** `phase-1-design`. **Outil :** Claude Code (appli de bureau Claude). Un commit local, rien d'envoyé.

### Ce qui a été fait

- **T12** : dans Réglages, le panneau s'appelle maintenant « Partager « Hiver à Montréal » ». Le titre suit le changement de séjour et le renommage. L'ancien lien et l'ancienne adresse étaient déjà effacés depuis T16.
- **Vérification** : `npm test` 567 sur 567, dont 4 nouveaux ; parcours Chrome 5 sur 5 à 320, 375 (sombre) et 1280 px : lien créé pour la Bretagne, passage à Montréal, nom de 80 caractères, séjour de Yanis. `js/firebase-sync.js` n'est pas touché, donc pas d'émulateur.
- **Versions** : `app.js?v=146`, `app.css?v=47`, service worker `v192`.

### PROCHAINE ÉTAPE

**Phase 1, étape 6, suite :** T13 (une étape de 5 jours ou plus élargit la page), puis T25 à T28, T31 à T33.

En attente de Mohamed : nom de l'accueil ; vitesse sur téléphone ; Playwright (plus tard) ; copie du dossier sur une clé USB ou un disque externe.

## 19/12/2026 (T11) — T11 et T66 corrigés : l'accueil d'un compte sans séjour

**Branche :** `phase-1-design`. **Outil :** Claude Code (appli de bureau Claude). Un commit local, rien d'envoyé.

### Ce qui a été fait

- **T11** : un compte sans séjour voit une seule carte, « Prépare ton premier voyage », avec le bouton « Créer mon premier séjour » visible sans défiler. Plus de faux séjour, de chiffres vides ni de note vers Réglages. La barre du haut dit « Aucun séjour » et propose d'en créer un.
- **Sécurité des données** : la carte n'apparaît que si la liste des séjours a été lue en entier, en ligne, et si rien n'a été saisi sur l'appareil. Sinon, accueil habituel.
- **T66** : un seul fond sombre sur toutes les pages.
- **Reste en phase 2** : dans Réglages, « Mon séjour » et « Sauvegarder ce séjour sur Firebase » s'affichent encore pour un compte neuf ; Jules (séjour partagé supprimé) garde l'ancien accueil et ne peut pas créer de séjour (T1).
- **Vérification** : `npm test` 563 sur 563, dont 5 nouveaux ; parcours Chrome 16 sur 16 à 320, 375 (sombre) et 1280 px (clair et sombre) : compte neuf, Sami, création, rechargement, Léa, Jules, démo. `js/firebase-sync.js` n'est pas touché, donc pas d'émulateur.
- **Versions** : `app.js?v=145`, `app.css?v=46`, service worker `v191`.

### PROCHAINE ÉTAPE

**Phase 1, étape 6, suite :** T12 (nom du séjour dans le titre de Partager), puis T13, T25 à T28, T31 à T33.

En attente de Mohamed : nom de l'accueil ; vitesse sur téléphone ; Playwright (plus tard) ; copie du dossier sur une clé USB ou un disque externe.

## 19/12/2026 (fin de nuit, fin) — T10 corrigé : ce qui est caché l'est vraiment

**Branche :** `phase-1-design`. **Outil :** Claude Code (appli de bureau Claude). Un commit local, rien d'envoyé.

### Ce qui a été fait

- **T10** : une règle CSS générale fait que tout élément marqué `hidden` ne s'affiche pas. Le bouton « Charger le séjour depuis le cloud » n'apparaît que si une version en ligne existe, et le formulaire de connexion disparaît pendant « Préparation de la connexion sécurisée… ».
- **Reste de T15 et T17 corrigé** : à 375 px, le message d'erreur de connexion pouvait dépasser du bas de l'écran de 5 px quand il passait sur deux lignes (une fois sur deux environ). 18 essais sur 18 visibles maintenant.
- **Vérification** : `npm test` 558 sur 558, dont 2 nouveaux ; 42 relevés par taille (3 comptes, 6 pages, connexion, préparation, 12 fenêtres) à 375 et 1280 px, avant et après : 2 éléments cachés mais visibles avant, 0 après ; parcours de connexion de T15 rejoué. Style seulement, donc pas d'émulateur.
- **Versions** : `app.css?v=45`, service worker `v190` (`app.js` inchangé).

### PROCHAINE ÉTAPE

**Phase 1, étape 6, suite :** T11 (compte sans séjour : « Créer mon premier séjour » tout en bas), puis T12 (nom du séjour dans le titre de Partager) et T13.

En attente de Mohamed : nom de l'accueil ; vitesse sur téléphone ; Playwright (plus tard) ; copie du dossier sur une clé USB ou un disque externe.

## 19/12/2026 (fin de nuit, suite) — T9, T63 et T64 corrigés : l'affichage appartient à l'appareil

**Branche :** `phase-1-design`. **Outil :** Claude Code (appli de bureau Claude). Un commit local, rien d'envoyé.

### Ce qui a été fait

- **T9** : le mode clair, sombre ou automatique et les animations sont gardés sur l'appareil. Ils ne changent plus avec le séjour ouvert et ne partent plus chez les autres membres.
- **Aucune donnée effacée** : au premier démarrage, l'appareil reprend ce qu'il affichait ; les anciennes valeurs restent dans les séjours (la version en ligne les lit encore), sans effet ici.
- **Changement de comportement** : « Réinitialiser l'affichage » ne remet plus la photo du séjour en automatique, car la photo est la même pour tous les membres.
- **T63 et T64** : le texte sous « Animations » suit l'interrupteur ; « Réinitialiser l'affichage » n'est plus en rouge.
- **Vérification** : `npm test` 556 sur 556, dont 5 nouveaux ; 11 vérifications dans un Chrome invisible à 375 et 1280 px, données fictives. `js/firebase-sync.js` pas touché, donc pas d'émulateur.
- **Versions** : `app.js?v=144`, `app.css?v=44`, service worker `v189`.

### PROCHAINE ÉTAPE

**Phase 1, étape 6, suite :** T10 (éléments masqués qui restent affichés), puis T11 à T13.

En attente de Mohamed : nom de l'accueil ; vitesse sur téléphone ; Playwright (plus tard) ; copie du dossier sur une clé USB ou un disque externe.

## 19/12/2026 (fin de nuit) — T8 corrigé : « Mes séjours » toujours à jour

**Branche :** `phase-1-design`. **Outil :** Claude Code (appli de bureau Claude). Un commit local, rien d'envoyé.

### Ce qui a été fait

- **T8** : après un renommage, de nouvelles dates (fenêtre ou calendrier), « Annuler » ou une version reçue d'un autre appareil, « Mes séjours » et « Changer de séjour » montrent tout de suite le bon nom, les bonnes dates et la première destination.
- **Précaution** : pendant le passage d'un séjour à l'autre, rien n'est recopié, sinon un séjour pouvait prendre le nom d'un autre.
- **Limite** : un séjour qui n'est pas ouvert et qu'une autre personne modifie n'est relu qu'au rechargement.
- **Vérification** : `npm test` 552 sur 552, dont 4 nouveaux ; parcours de 12 vérifications dans un Chrome invisible à 375 et 1280 px, données fictives, jusqu'au rechargement de la page. L'import passe par le même enregistrement mais n'a pas été rejoué dans le navigateur. `js/firebase-sync.js` pas touché, donc pas d'émulateur.
- **Vu en vérifiant, pas corrigé (phase 2)** : T37 arrive aussi en ligne. Recharger la page juste après une modification, avant la fin de l'enregistrement, affiche un faux « Deux versions du séjour… ». C'était pareil avant T8, et rien n'est perdu.
- **Versions** : `app.js?v=143`, service worker `v188` (CSS inchangé).

### PROCHAINE ÉTAPE

**Phase 1, étape 6, suite :** T9 (mode sombre et animations enregistrés dans le séjour, donc envoyés aux autres membres), puis T10 à T13.

En attente de Mohamed : nom de l'accueil ; vitesse sur téléphone ; Playwright (plus tard) ; copie du dossier sur une clé USB ou un disque externe.

## 19/12/2026 (nuit, fin) — T24 corrigé : textes des onglets du bas lisibles

**Branche :** `phase-1-design`. **Outil :** Claude Code (appli de bureau Claude). Un commit local, rien d'envoyé.

### Ce qui a été fait

- **T24** : les mots sous les icônes du bas passent de 8,3 px (9,3 px sur tablette) à 11 px, en graisse normale. Une ancienne règle avec `!important` écrasait la taille prévue.
- **La série accessibilité des défauts importants (T14 à T24) est terminée.** Restent 13 importants en phase 1 : T8 à T13, T25 à T28, T31 à T33.
- **Vérification** : `npm test` 548 sur 548, dont 1 nouveau ; comparaison avant et après dans un Chrome invisible à 320, 375, 768 et 1280 px : aucun mot coupé, barre toujours à 63 px, menu d'ordinateur inchangé. Style seulement, donc pas d'émulateur. Pas de vrai téléphone.
- **Versions** : `app.css?v=43`, service worker `v187` (`app.js` inchangé).

### PROCHAINE ÉTAPE

**Phase 1, étape 6, suite :** les importants qui touchent aux séjours, T8 à T13, en commençant par T8 (ancien nom gardé dans « Mes séjours » après un renommage).

En attente de Mohamed : nom de l'accueil ; vitesse sur téléphone ; Playwright (plus tard) ; copie du dossier sur une clé USB ou un disque externe.

## 19/12/2026 (nuit, suite) — T23 et T30 corrigés : boutons assez grands pour le doigt

**Branche :** `phase-1-design`. **Outil :** Claude Code (appli de bureau Claude). Un commit local, rien d'envoyé.

### Ce qui a été fait

- **T23** : tout ce qui se touche fait au moins 44 px sur téléphone, tablette et grand écran tactile : panneaux Compte et Partager, Gérer l'itinéraire, filtres, onglets du Carnet, prénoms d'une dépense, recherche, œil du mot de passe, interrupteur… (dernière section de `css/epure.css`, `@media (max-width: 1079px), (pointer: coarse)`).
- **« Déjà payé »** : la case est dans son étiquette, toute la ligne la coche.
- **T30** : dans les préparatifs d'une étape, le bouton rond n'a plus le mot « Ajouter » qui débordait.
- **Exception gardée** : calendrier de l'accueil à 320 px de large (sept jours de 44 px n'y tiennent pas).
- **Vérification** : `npm test` 547 sur 547, dont 3 nouveaux ; environ 235 zones mesurées avec un écran tactile simulé à 320, 375, 768 et 1180 px ; à la souris à 1280 px, 18 vues identiques à avant. `js/firebase-sync.js` pas touché, donc pas d'émulateur. Pas de vrai téléphone.
- **Versions** : `app.js?v=142`, `app.css?v=42`, service worker `v186`.

### PROCHAINE ÉTAPE

**Phase 1, étape 6, suite :** T24 (textes des onglets du bas en 8 px), puis les autres importants : T8 à T13, T25 à T28, T31 à T33.

En attente de Mohamed : nom de l'accueil ; vitesse sur téléphone ; Playwright (plus tard) ; copie du dossier sur une clé USB ou un disque externe.

## 19/12/2026 (nuit) — T22 et T76 corrigés : prénoms annoncés au lecteur d'écran

**Branche :** `phase-1-design`. **Outil :** Claude Code (appli de bureau Claude). Un commit local, rien d'envoyé.

### Ce qui a été fait

- **T22** : dans la fenêtre Dépense, chaque prénom dit son rôle et s'il est choisi (« Payé par Léa », `aria-pressed`). Rien ne change à l'écran.
- **T76** : dans « Qui participe ? », les croix s'appellent « Retirer Léa », « Retirer Yanis ».
- **Vérification** : `npm test` 544 sur 544, dont 2 nouveaux ; arbre d'accessibilité de Chrome lu avant et après un appui au clavier, à 375 et 1280 px, données fictives ; croix toujours à 44 px sur téléphone. `js/firebase-sync.js` pas touché, donc pas d'émulateur. Pas de vrai lecteur d'écran.
- **Versions** : `app.js?v=141`, `app.css?v=41`, service worker `v185`.

### PROCHAINE ÉTAPE

**Phase 1, étape 6, suite :** T23 (zones à toucher de moins de 44 px), puis T24 (textes des onglets du bas trop petits).

En attente de Mohamed : nom de l'accueil ; vitesse sur téléphone ; Playwright (plus tard) ; copie du dossier sur une clé USB ou un disque externe.

## 19/12/2026 (soir, fin) — T21 et T29 corrigés : cartes de vol et de trajet

**Branche :** `phase-1-design`. **Outil :** Claude Code (appli de bureau Claude). Un commit local, rien d'envoyé.

### Ce qui a été fait

- **T21** : dans Carnet > Vols, le titre de chaque carte est un vrai bouton. Au clavier, on ouvre le détail avec Entrée ou Espace, puis on atteint « Supprimer » et « Modifier ». Le lecteur d'écran reçoit le trajet (« Paris vers Montréal ») et l'état ouvert ou fermé. Au doigt et à la souris, rien ne change.
- **T29** : la corbeille ne recouvre plus la date sur téléphone et tablette ; l'icône ronde des cartes n'est plus écrasée.
- **Vérification** : `npm test` 542 sur 542, dont 5 nouveaux ; 18 vérifications avec de vraies touches et de vrais clics à 320, 375 et 1280 px, données fictives ; autres pages inchangées par rapport à T20. `js/firebase-sync.js` pas touché, donc pas d'émulateur. Pas de vrai lecteur d'écran, ni Safari.
- **Versions** : `app.js?v=140`, `app.css?v=40`, service worker `v184`.

### PROCHAINE ÉTAPE

**Phase 1, étape 6, suite :** T22 (puces de prénoms : dire si elles sont choisies), puis T23 et T24.

En attente de Mohamed : nom de l'accueil ; vitesse sur téléphone ; Playwright (plus tard) ; copie du dossier sur une clé USB ou un disque externe.

## 19/12/2026 (soir, suite) — T20 et T57 corrigés : contour de focus bien visible

**Branche :** `phase-1-design`. **Outil :** Claude Code (appli de bureau Claude). Un commit local, rien d'envoyé.

### Ce qui a été fait

- **T20** : après T15, plus aucun champ n'était sans contour, mais 105 à 130 éléments sur environ 175 avaient un contour trop pâle (1,4 à 2,7:1 pour 3:1 demandé). Une seule couleur maintenant, `--ep-focus` : violet en clair, violet éclairci en sombre. Cas à part : bandeau « Annuler » (fond inversé), titre sur la photo (blanc), jours du calendrier (double trait). « Anneau trop pâle », reporté le 17/12, est réglé.
- **T57** : contour coupé sur les bords des listes ; dessiné à l'intérieur des lignes. Même réglage pour les autres listes, les rangées de jours et de préparatifs, et la fenêtre Vol.
- **Style seulement** : aucun JavaScript changé, donc pas de test à l'émulateur.
- **Vérification** : `npm test` 537 sur 537, dont 1 nouveau ; contour mesuré sur environ 175 éléments dans un Chrome invisible (6 pages, connexion, 7 fenêtres ; 375 et 1280 px ; clair et sombre) ; positions inchangées par rapport à T19 à 320, 375, 768 et 1280 px. Pas de Safari ni de vrai téléphone.
- **Versions** : `app.css?v=39`, service worker `v183`.

### PROCHAINE ÉTAPE

**Phase 1, étape 6, suite :** T21 (cartes de vol et de transport impossibles à ouvrir au clavier), puis T22 à T24.

En attente de Mohamed : nom de l'accueil ; vitesse sur téléphone ; Playwright (plus tard) ; copie du dossier sur une clé USB ou un disque externe.

## 19/12/2026 (soir) — T19 corrigé : Tab suit l'ordre affiché

**Branche :** `phase-1-design`. **Outil :** Claude Code (appli de bureau Claude). Un commit local, rien d'envoyé.

### Ce qui a été fait

- **T19** : les blocs d'`index.html` sont dans l'ordre où on les voit ; le CSS ne les déplace plus. Sur ordinateur, le menu de gauche est atteint dès le 2ᵉ appui sur Tab (après « Aller au contenu »), au lieu du 59ᵉ lors du tour. Sur téléphone et tablette, il reste après le contenu, comme la barre du bas.
- **Accueil** : `.dashboard-content` est coupé en deux (`.dashboard-content-more` pour « À faire » et « Mes séjours »), avec le calendrier et « À venir » entre les deux.
- **Seul changement visible** : en bas du Budget, à partir de 861 px, participants et devise passent à gauche, le convertisseur à droite.
- **Exception gardée** : guide de démarrage d'un nouveau séjour, sous 1200 px.
- **`js/firebase-sync.js`** : ordre de deux boutons du formulaire de connexion, rien d'autre.
- **Vérification** : `npm test` 536 sur 536, dont 3 nouveaux ; émulateur 81 sur 81 dans les deux modes ; position de chaque élément comparée avant et après à 320, 375, 768, 1100 et 1280 px ; parcours clavier de T18 rejoué. Pas de vrai lecteur d'écran, ni Safari.
- **Versions** : `app.js?v=139`, `app.css?v=38`, service worker `v182`.

### PROCHAINE ÉTAPE

**Phase 1, étape 6, suite :** T20 (aucun contour sur les champs de saisie hors des fenêtres ; en partie réglé avec T15, à remesurer), puis T21 à T24.

En attente de Mohamed : nom de l'accueil ; vitesse sur téléphone ; Playwright (plus tard) ; copie du dossier sur une clé USB ou un disque externe.

## 19/12/2026 (suite) — T18 corrigé : on garde sa place au clavier (et T49)

**Branche :** `phase-1-design`. **Outil :** Claude Code (appli de bureau Claude). Un commit local, rien d'envoyé.

### Ce qui a été fait

- **`js/focus.js` (nouveau)** : décrit l'élément actif avant une action, puis retrouve son équivalent après le nouvel affichage (même bouton, ligne suivante, élément voisin, titre). Branché à un seul endroit pour toutes les actions (`dispatchAction` dans `js/app.js`), plus la fermeture des fenêtres et les affichages qui se refont tout seuls (synchronisation, liste des séjours).
- **Bandeau « Annuler »** : après une suppression **au clavier**, il reçoit le focus et attend ; Tab ou Échap ramènent à la liste ; garder Entrée enfoncée n'annule pas. À la souris ou au doigt, rien ne change.
- **Fenêtres** : Tab ramène dedans si le focus en est sorti ; à l'ouverture, un champ déjà choisi garde le focus.
- **Calendrier** : 1 arrêt de Tab au lieu de 35, flèches pour se déplacer.
- **`js/firebase-sync.js`** : affichage seulement (focus sur le titre après connexion, déconnexion et changement de séjour ; T49 réglé au passage). Les appels à Firebase n'ont pas changé.
- **Vérification** : `npm test` 533 sur 533, dont 6 nouveaux ; émulateur 81 sur 81 dans les deux modes ; parcours de 33 vérifications avec de vraies touches dans un Chrome invisible, à 1280 px (animations réduites) et 375 px (animations normales). Pas de vrai lecteur d'écran, ni Safari.
- **Versions** : `app.js?v=138`, service worker `v181` (`js/focus.js` ajouté au précache).

### PROCHAINE ÉTAPE

**Phase 1, étape 6, suite :** T19 (l'ordre du clavier ne suit pas l'ordre affiché), puis T20 à T24.

En attente de Mohamed : nom de l'accueil ; vitesse sur téléphone ; Playwright (plus tard) ; copie du dossier sur une clé USB ou un disque externe.

## 19/12/2026 — T17 corrigé : une erreur ne ressemble plus à une réussite

**Branche :** `phase-1-design`. **Outil :** Claude Code (appli de bureau Claude). Un commit local, rien d'envoyé.

### Ce qui a été fait

- **T17** : erreurs en rouge, réussites en vert, attentes en orange (hors connexion, choix de version), avec une icône, dans Réglages > Compte, la copie de secours, le partage et l'écran de connexion. Messages neutres toujours gris. Boutons de la copie de secours alignés sur le texte.
- **Style seulement** : `css/epure.css` et `css/epure-force.css` (l'ancien CSS impose le gris aux paragraphes des réglages en mode sombre : vu dans le navigateur, pas par les tests). Aucun fichier JavaScript changé, donc pas de test à l'émulateur.
- **Vérification** : `npm test` 527 sur 527, dont 1 nouveau ; contrastes d'au moins 4,5:1 en clair et en sombre ; Chrome invisible à 320, 375 et 1280 px, données fictives. Pas de vrai téléphone.
- **Versions** : `app.css?v=37`, service worker `v180`.

### PROCHAINE ÉTAPE

**Phase 1, étape 6, suite :** T18 (le focus clavier se perd après presque chaque action ; « Annuler » du bandeau hors d'atteinte au clavier), puis T19 à T24.

En attente de Mohamed : nom de l'accueil ; vitesse sur téléphone ; Playwright (plus tard) ; copie du dossier sur une clé USB ou un disque externe.

## 18/12/2026 (nuit) — T16 corrigé : réponses du partage visibles, et lien du mauvais séjour effacé (T12)

**Branche :** `phase-1-design`. **Outil :** Claude Code (appli de bureau Claude). Un commit local, rien d'envoyé.

### Ce qui a été fait

- **T16** : dans Réglages > Partager, les réponses de « Créer un lien », « Copier le lien » et « Retirer » s'affichent à côté du bouton touché (rouge ou vert). Adresse refusée : champ en erreur, avec le focus. « Copié » pendant 2,5 s sur le bouton.
- **T12, en partie** : le lien d'invitation, l'adresse et les messages disparaissent quand on ouvre un autre séjour (on pouvait envoyer le lien de la Bretagne en pensant inviter à Montréal). Reste le nom du séjour dans le titre du panneau.
- **`js/firebase-sync.js`** : affichage seulement. Les lectures et écritures dans Firebase, les règles et la configuration n'ont pas changé.
- Ligne blanche du panneau Partager en mode sombre : couleur du thème (oubli de T14).
- **Vérification** : `npm test` 526 sur 526, dont 9 nouveaux ; émulateur 81 sur 81 dans les deux modes ; Chrome invisible à 320, 375 et 1280 px, clair ou sombre, données fictives. Pas de vrai téléphone.
- **Versions** : `app.css?v=36`, service worker `v179` (`app.js` inchangé).

### PROCHAINE ÉTAPE

**Phase 1, étape 6, suite :** T17 (erreurs et réussites de la même couleur grise ; déjà fait pour l'écran de connexion et le partage, reste le panneau Compte et la copie de secours), puis T18 à T24.

En attente de Mohamed : nom de l'accueil ; vitesse sur téléphone ; Playwright (plus tard) ; copie du dossier sur une clé USB ou un disque externe.

## 18/12/2026 (soir, fin) — T15 corrigé : erreurs de connexion visibles

**Branche :** `phase-1-design`. **Outil :** Claude Code (appli de bureau Claude). Un commit local, rien d'envoyé.

### Ce qui a été fait

- **T15** : sur l'écran de connexion, le message s'affiche juste sous le bouton principal (rouge pour une erreur) et il est amené à l'écran. Le focus va dans le champ à corriger. Valable pour « Se connecter », « Créer un compte », « Mot de passe oublié ? » et la panne de Firebase.
- **`js/firebase-sync.js`** : affichage seulement (`setStatus`, `showAuthError`, `authErrorField`). Les appels à Firebase, les règles et la configuration n'ont pas changé.
- **Contour du champ actif** : une règle plus précise l'annulait sur l'écran de connexion, dans le compte et dans quelques champs du budget et du carnet ; rétabli dans `css/epure.css`.
- **Vérification** : `npm test` 517 sur 517, dont 10 nouveaux ; émulateur 81 sur 81 dans les deux modes ; Chrome invisible à 320, 375 et 1280 px, clair ou sombre, données fictives. Pas de vrai téléphone (clavier ouvert non testé).
- **Versions** : `app.css?v=35`, service worker `v178` (`app.js` inchangé).
- **Progression demandée par Mohamed** : 3 grandes étapes sur 12 de la phase 1, et 8 défauts corrigés sur 100 en phase 1 (dont 8 importants sur 32).

### PROCHAINE ÉTAPE

**Phase 1, étape 6, suite :** T16 (les retours de « Créer un lien », « Copier le lien » et « Retirer » s'écrivent hors de l'écran), puis T17 à T24.

En attente de Mohamed : nom de l'accueil ; vitesse sur téléphone ; Playwright (plus tard) ; copie du dossier sur une clé USB ou un disque externe.

## 18/12/2026 (soir, suite) — T14 corrigé : mode sombre lisible

**Branche :** `phase-1-design`. **Outil :** Claude Code (appli de bureau Claude). Un commit local, rien d'envoyé.

### Ce qui a été fait

- **T14** : choix de version (Réglages > Compte), membres (Partager), détail d'un vol et « Gérer l'itinéraire » vide gardaient des couleurs claires de l'ancien CSS en mode sombre. Ils utilisent maintenant les jetons `--ep-*` (dernière section de `css/epure.css`).
- **Trouvés par la mesure, corrigés en même temps** : bouton « Fermer » de Gérer l'itinéraire resté blanc ; textes trop pâles en mode clair (listes vides, heures des trajets, lien du billet, « Payé », compteur des préparatifs, « Aller au contenu »).
- **Vérification** : mesure du contraste de tous les textes affichés dans un Chrome invisible (5 pages, réglages, carnet, 13 fenêtres ; 375 et 1280 px ; clair et sombre). Avant : 8 textes sous le seuil en sombre, 7 à 8 en clair (sans compter le titre de l'accueil, posé sur une photo). Après : 0. Les textes sur photo ou dégradé ne sont pas mesurés. `npm test` 507 sur 507, dont 12 nouveaux (`tests/contrastes.test.mjs`). Pas de vrai téléphone, pas d'axe.
- **Versions** : `app.js?v=137`, `app.css?v=34`, service worker `v177`.

### PROCHAINE ÉTAPE

**Phase 1, étape 6, suite :** T15 (message d'erreur de connexion loin du bouton, focus perdu), puis T16 à T24.

En attente de Mohamed : nom de l'accueil ; vitesse sur téléphone ; Playwright (plus tard) ; copie du dossier sur une clé USB ou un disque externe.

## 18/12/2026 (soir) — T4 corrigé : « Enregistrer » dit quel champ manque

**Branche :** `phase-1-design`. **Outil :** Claude Code (appli de bureau Claude). Un commit local, rien d'envoyé.

### Ce qui a été fait

- **T4** : séjour, destination, journée, activité (fenêtre et page), préparatif, dépense, vol, trajet, billet, info. Message rouge sous chaque champ manquant, focus sur le premier, rien d'enregistré. Le message part dès qu'on corrige, quand la recherche de vol remplit le champ, ou quand on rouvre la fenêtre. « (obligatoire) » dans les étiquettes ; « Date de début / de fin » d'une étape devient « Début / Fin » (une seule ligne sur téléphone).
- **Perte de données évitée** : dans « Modifier le séjour », une date laissée incomplète était lue comme vide et pouvait effacer les dates du séjour.
- **Fonctions communes** (`js/app.js`) : `reportFieldErrors`, `clearFieldErrorOnEdit`, `clearFilledFieldErrors`, `itineraryFieldError` (remplace `checkItineraryField` de T5).
- **Vérification** : `npm test` 495 sur 495, dont 23 nouveaux (22 échouent sur l'ancien code) ; les 11 formulaires essayés dans un Chrome invisible à 320, 375 et 1280 px, clair ou sombre, données fictives, aucune erreur JavaScript. Pas de relecture par agents, pas de test à l'émulateur (`js/firebase-sync.js` pas touché).
- **Versions** : `app.js?v=136`, `app.css?v=33`, service worker `v176`. T112 et T113 ajoutés à la liste.

### PROCHAINE ÉTAPE

**Phase 1, étape 6, suite :** accessibilité T14 à T24, en commençant par T14 (blocs illisibles en mode sombre) et T18 (focus, « Annuler » du bandeau au clavier).

En attente de Mohamed : nom de l'accueil ; vitesse sur téléphone ; Playwright (plus tard) ; copie du dossier sur une clé USB ou un disque externe.

## 18/12/2026 (suite) — Défauts de données corrigés : T2, T3, T5, T6, T7

**Branche :** `phase-1-design`. **Outil :** Claude Code (appli de bureau Claude). 7 commits locaux (`22c9d18` à `826b345`, puis versions et notes), rien d'envoyé.

### Ce qui a été fait

- **Un agent par défaut, l'un après l'autre**, chacun avec un test qui échoue avant la correction, une vérification dans un Chrome invisible (téléphone et ordinateur, clair et sombre, clavier) et son propre commit :
  - **T2** (`22c9d18`) : retirer un participant du budget passe par le bandeau « Retiré : Nora · 2 dépenses modifiées » ; « Annuler » remet tout (payeurs, bénéficiaires, parts, remboursements).
  - **T3** (`5d836f5`) : sans taux de change, note « Total partiel : 3 dépenses en $CA ne sont pas comptées » ; avances affichées dans leur devise ; « Remboursements à recalculer » à la place d'un faux remboursement. Le champ `eur` vaut `null` (et non 0) quand la conversion est impossible : la version en ligne ne le lit pas.
  - **T7** (`4f99106`) : dans un séjour sans dates, « 1er août » est la prochaine occurrence (2027 vu le 18/12/2026). **Écart validé par Mohamed le 18/12** : une date passée depuis 30 jours au plus reste dans l'année en cours (`RECENT_PAST_DAYS` dans `js/app.js`), sinon un séjour en cours sans dates aurait ses journées dans le désordre.
  - **T5** (`ae307af`) : date, heure illisible ou fin avant le début refusées dans l'itinéraire, avec un message rouge sous le champ (lu par les lecteurs d'écran). « 9h » et « 9 h 30 » sont maintenant lus comme des heures.
  - **T6** (`c21348a`) : nouvelles dates d'une étape de même durée → question « Décaler aussi les journées ? » ; autre durée ou nouvelles dates du séjour → rien n'est déplacé ni supprimé, un message prévient et les journées hors dates sont signalées dans l'itinéraire.
- **Garde-fou ajouté en route (perte de données évitée)** : avant, « Annuler » après un changement de séjour pendant les 7 s écrivait le budget de Montréal dans la Bretagne. Maintenant « Annuler » ne remet rien si un autre séjour est ouvert ou si quelqu'un a modifié les mêmes parties (valable pour toutes les suppressions et le calendrier).
- **Relecture adverse par 2 agents** (données, interface), **vérification** par un 3ᵉ : 8 constats, tous confirmés. 7 corrigés dans `826b345` (« Annuler » qui disparaissait dès qu'un autre appareil modifiait n'importe quoi ; 29 février ; Échap sur la question de T6 qui enregistrait quand même ; bandeau du calendrier coupé ; message « fin avant le début » qui restait ; focus ; note de l'accueil). Le 8ᵉ (« Annuler » au clavier, 22 Tab) est noté sous T18.
- **Ma vérification** : `npm test` 472 sur 472 ; les 5 corrections rejouées dans un Chrome invisible avec les données fictives (taux bloqués) et 4 captures regardées ; aucun appel hors de 127.0.0.1. `js/firebase-sync.js`, `firestore.rules`, `firebase.json`, `flight-api/` et `outils/` pas touchés.
- **Versions** : `app.js?v=135`, `app.css?v=32`, service worker `v175`.
- **5 nouveaux défauts mineurs** vus en route : T107 à T111 ajoutés à `docs/phase-1/tour-complet.md`.
- Port 8021 pris par un service du Mac : utiliser d'autres ports pour les serveurs fictifs (8700 et plus).

### PROCHAINE ÉTAPE

**Phase 1, étape 6, suite :** T4 (« Enregistrer » silencieux quand un champ manque ; réutiliser `showFieldError` et `clearFieldError` faites pour T5), puis l'accessibilité T14 à T24 (dont T18 : « Annuler » du bandeau au clavier), puis le reste des importants de phase 1.

En attente de Mohamed : nom de l'accueil ; vitesse sur téléphone ; Playwright (plus tard) ; copie du dossier sur une clé USB ou un disque externe.

## 18/12/2026 — Tour complet de la phase 1

**Branche :** `phase-1-design`. **Outil :** Claude Code (appli de bureau Claude). Aucun fichier de l'appli modifié pendant le tour.

### Ce qui a été fait

- **Outil de tour** (dans le dossier de travail temporaire, pas dans le dépôt) : un petit pilote de Chrome invisible par le protocole DevTools, sans dépendance, avec un profil temporaire par testeur (le Chrome de Mohamed n'est jamais touché). Il change la taille et le thème, clique, tape, capture l'écran, mesure les débordements, lit l'arbre d'accessibilité, la console et les requêtes.
- **Tour par 6 agents en parallèle**, chacun avec son serveur fictif (ports 8011 à 8016) et son Chrome : connexion et compte ; accueil, séjours, navigation, réglages et démo ; itinéraire ; préparatifs et budget ; carnet ; partage, invitations et synchronisation. 5 tailles (320, 375, 768, 1280, 1920) en clair et en sombre, clavier, noms lus, console, environ 800 captures regardées.
- **Regroupement par un 7ᵉ agent** : 155 défauts relevés, 23 doublons fusionnés, **106 défauts** ; chaque défaut bloquant ou important revérifié (tous reproduits), 22 mineurs aussi.
- **Résultat : `docs/phase-1/tour-complet.md`** (cases à cocher T1 à T106, avec étapes, constat, attendu, cause probable, correction proposée, preuve). Captures des défauts graves gardées dans `~/Documents/Moi/ProjetBTS/Captures tour phase 1 (18-12-2026)/` (hors du dépôt, 8,4 Mo).
  - 1 bloquant (phase 2) : T1, impossible de créer son propre séjour quand le séjour ouvert appartient à quelqu'un d'autre ou a été supprimé.
  - Les plus graves de phase 1 : T2 (retirer un participant du budget efface ses paiements sans « Annuler »), T3 (sans taux de change, totaux faux sans avertissement), T4 (« Enregistrer » ne fait rien quand un champ manque, sans message), T14 (blocs illisibles en mode sombre), T18 (focus clavier perdu après presque chaque action).
  - À noter pour l'oral : T47, la photo du Fuji de l'écran de connexion porte le filigrane d'une image générée.
- **Ce qui marche** : connexion, création de compte, séjours de Léa, invitations valides, fenêtres de l'appli, exports CSV et calendrier, recherche de vol fictive, synchronisation entre deux onglets ; aucune erreur console dans les parcours normaux ; aucun débordement de 320 à 1920 px sauf l'itinéraire d'une étape de 5 jours ou plus sur téléphone (T13).
- **Pas couvert** (fin du fichier) : axe, Lighthouse, vrais téléphones, vrais lecteurs d'écran, vrai service worker, zoom 200 %, paysage.

### PROCHAINE ÉTAPE

**Phase 1, étape 6 : corriger les défauts de `docs/phase-1/tour-complet.md`**, un par un, chacun avec un test qui échoue avant la correction, en cochant la case. Ordre proposé : T2, T3, T5, T6, T7 (données), puis T4 (formulaires), puis T14 à T24 (accessibilité), puis le reste des importants de phase 1, puis les mineurs page par page. Pour T1 (phase 2), un message clair en attendant dans `startNewTrip` (app.js) est possible dès la phase 1.

En attente de Mohamed : nom de l'accueil ; vitesse sur téléphone ; Playwright (plus tard) ; copie du dossier sur une clé USB ou un disque externe.

## 17/12/2026 (2e session) — Phase 1 commencée : M9 terminé, inventaire, proposition pour les données fictives

**Branche :** `phase-1-design` (nouvelle, créée à partir de `lot-0-5-correctifs`). **Outil :** Claude Code (appli de bureau Claude).

### Ce qui a été fait

- **Découpage validé par Mohamed** (« Oui, on commence ») : phase 1 = l'appli existante, lot 1c en phase 2, une seule branche `phase-1-design`.
- **Test M13 adapté** (`5cff253`) : il attendait l'ancien texte de la fenêtre. Émulateur : **70 sur 70** dans les deux réglages de cache (5 « échecs attendus » : C1, E6 ×3, M12).
- **Fenêtres de l'appli vérifiées dans le navigateur** (démo, 320, 375 et 1280 px, clair et sombre, clavier) : ouverture, Tab, Échap, focus rendu, champ obligatoire, file d'attente, titre avec HTML affiché en texte, import annulé, « Restaurer la démo ».
- **Relecture de M9 par 3 agents** (logique, interface, tests) + 1 vérificateur : 22 constats, 21 confirmés. Corrigé (`5ef013e`) :
  - **invitation invisible** : `html.auth-required body > :not(#auth-gate)` (css/styles.css) cachait aussi la fenêtre de l'appli ; la question « Rejoindre ce séjour ? », posée pendant l'écran de connexion, était invisible et intouchable. Vérifié dans le navigateur après correction ;
  - **import d'une copie** : si le séjour affiché change pendant la question, rien n'est importé ;
  - toucher le fond n'annule plus sur un glisser ou un double-clic ; erreur lue par les lecteurs d'écran ; champ obligatoire annoncé ;
  - style : champ bordé (invisible en sombre avant), boutons à la largeur du libellé, à droite sur ordinateur, bouton rouge en pilule ; « Restaurer la démo » en rouge ;
  - 8 nouveaux tests (**280 sur 280**), chacun vérifié en réintroduisant le bug (il échoue alors).
- **Noté pour plus tard** (feuille de route) : anneau de focus trop pâle partout, fenêtres `.modal` sans marge iPhone, imports CSS à versionner avant publication, message « Invitation laissée de côté » effacé aussitôt (phase 2).
- **Piège rencontré :** le navigateur gardait l'ancien `styles.css` (importé sans `?v=`), même après avoir vidé le service worker. Solution pour vérifier : ouvrir http://127.0.0.1:8000 (autre origine, cache vide).
- **Inventaire de la phase 1** et **3 façons de faire les données fictives** comparées par un juge : `docs/decisions/0002-donnees-fictives.md`. Recommandation : un faux SDK Firebase, servi par un petit serveur local (`npm run fictif`), pour que le vrai code de connexion et de partage tourne sur une base fictive sans modifier `js/firebase-sync.js`. Constat important : aujourd'hui, sur `localhost` sans `?demo`, le site parle au **vrai** Firebase.

- **Décision 0002 acceptée par Mohamed** : faux Firebase local ; oui au vol fictif dans la démo publique ; vrais appels gratuits pour la météo, les taux et les cartes.
- **Mode données fictives construit** par un workflow de 8 agents : 3 constructeurs (faux SDK et données ; serveur ; vol de la démo), 1 assemblage, 2 relecteurs (sécurité, fidélité au vrai SDK), 1 vérificateur, 1 correcteur. 5 constats confirmés et corrigés (adresses de remplacement contournables, messages d'invitation différents du site en ligne, désabonnement non testé, pièges du mode d'emploi, cache).
  - `outils/donnees-fictives/` : faux SDK (22 fonctions), base fictive (Léa, Yanis, Sami, Jules, Nora ; 4 séjours « (fictif) » ; invitations), serveur `node:http` sans dépendance (127.0.0.1:8010, import map, CSP, bandeau, vols fictifs ZZ, service worker neutre), `LISEZMOI.md`.
  - `js/app.js` : en démo, « Rechercher le vol » renvoie un exemple fictif sans appel réseau (app.js v134, service worker v174).
  - Tests : **405 sur 405** ; émulateur **81 sur 81** dans les deux réglages (dont 11 scénarios qui rejouent le contrat du faux SDK contre le vrai). Fichiers protégés (`js/firebase-sync.js`, `js/dialogs.js`, `css/`, `firestore.rules`, `firebase.json`, `flight-api/`) inchangés.
- **Vérifié dans le navigateur** : bandeau et titre « [Données fictives] », connexion de Léa, ses 4 séjours, chargement du séjour Bretagne, panneau Partager, lien d'invitation local, liste des membres avec « Retirer », passage au séjour Montréal ; aucune requête hors 127.0.0.1:8010. Démo publique : exemple fictif affiché, aucune requête vers le service de vols.
- **Notes techniques** : l'aperçu de l'appli Claude ne démarre pas le serveur fictif (reste « en démarrage ») : le lancer soi-même. Dans le navigateur intégré de Claude, le service worker ne s'enregistre pas sur un serveur lancé hors aperçu (vu aussi avec un serveur Python) : message dans la console sans lien avec GetReady.
- **Premiers défauts vus avec le mode fictif** (feuille de route, ligne « Corriger les défauts ») : choix de version proposé sur un navigateur neuf face à un séjour vide ; champs de connexion nommés par leur exemple ; bouton de vol vert ; date coupée dans « Choisir » ; liste des membres vide jusqu'à « Actualiser » ; message anglais brut pour les invitations impossibles.

### PROCHAINE ÉTAPE

**Phase 1, étape 4 ou 5** (ordre dans `NOTES_PROJET.md`, section 3) :
1. Décisions de Mohamed : nom de l'accueil ; vitesse sur téléphone ; accord pour télécharger Playwright (fichiers, source et taille à annoncer).
2. Tour complet de l'appli avec `npm run fictif` (http://127.0.0.1:8010), écran par écran selon l'inventaire de 0002, de 320 à 1920 px, clair et sombre ; chaque défaut noté « design » ou « Firebase, à confirmer à l'émulateur (phase 2) ».

En attente de Mohamed : nom de l'accueil ; vitesse sur téléphone ; Playwright (plus tard) ; copie du dossier sur une clé USB ou un disque externe.

## 17/12/2026 — Découpage en deux phases, fichier `NOTES_PROJET.md`

**Branche :** `lot-0-5-correctifs`. **Outil :** Claude Code (appli de bureau Claude). Aucun code de l'appli modifié.

### Ce qui a été fait

- **Tests à l'émulateur** relancés après les fenêtres de l'appli (`977a752`) : 69 sur 70, dans les deux réglages de cache. **Échec : « M13 de bout en bout — garder la version de l'appareil face à celle du serveur »** (`tests/emulator/sync-e2e.test.mjs`). Il passait avant ce commit. **Cause trouvée après la relecture des notes :** l'assertion de la ligne 516 attend encore l'ancien texte de la fenêtre du navigateur (« Remplacer le séjour enregistré dans Firebase par celui de cet appareil ? »), alors que la fenêtre de l'appli envoie un nouveau texte (le harnais passe par le repli `window.confirm(options.message)`). Ce n'est pas un bug de synchronisation, mais un test à adapter. Les assertions suivantes de ce test n'ont pas encore tourné. Les 5 « échecs attendus » (C1, E6 ×3, M12) sont inchangés.
- Vérification dans le navigateur des fenêtres de l'appli : arrêtée par Mohamed avant de commencer (serveur de test arrêté, réglage temporaire supprimé).
- **Décision de Mohamed : deux phases.**
  - **Phase 1 — design et fonctionnalités** : finir le design (mise en page, couleurs, typographie, cohérence entre les pages, mobile) et faire marcher de bout en bout tous les écrans, boutons, formulaires et la navigation, avec des **données fictives en local à la place de Firebase**.
  - **Phase 2 — sécurité et Firebase** : authentification, base de données, règles d'accès et tout ce qui va avec, après validation de la phase 1.
  - Reporté dans `docs/FEUILLE-DE-ROUTE.md` (section en tête, phase des sous-lots), `AGENTS.md` (état actuel, règle de la phase 1) et `docs/MODE-EMPLOI-CODEX.md` (texte de reprise).
- **Demande de Mohamed : un fichier de notes** `NOTES_PROJET.md` à la racine : contexte et objectif, état par phase, choix validés et pourquoi, structure des fichiers, problèmes et solutions, journal daté d'une ligne par session. À **relire au début de chaque session** et à **mettre à jour à la fin** (ajouté au rituel de `AGENTS.md`).

- **Relecture des notes par 3 agents** (exactitude, oublis, cohérence du découpage) : 39 constats, dont 7 importants, intégrés. Les principaux : séparer ce que Mohamed a décidé de ce qui est proposé ; règle de la phase 1 rendue applicable (on peut changer textes et style des écrans de `js/firebase-sync.js`, pas leur logique) ; vol fictif en mode fictif ; problèmes ouverts (C1, E7, E2, M12) ajoutés ; ordre de la phase 1 réaliste ; deux publications des règles en phase 2.

### Choix faits pour le découpage (à valider par Mohamed)

- Phase 1 = l'appli **existante**, terminée et soignée. Les **nouvelles fonctionnalités** des lots 2 à 7 (assistant de création, modèles, carte interactive…) et la modernisation technique (lots 1a, 1b, Vue) ne sont dans aucune phase pour l'instant : à décider à la fin de la phase 1.
- Données fictives : on part de la démo `?demo=japon`, déjà locale et sans Firebase, et on la complète pour que chaque écran soit testable.
- La migration des dates (lot 1c) va en phase 2 : elle touche aux données enregistrées, y compris dans Firestore. Autre choix : modèle, affichage et migration locale en phase 1, seule l'activation sur Firestore en phase 2.
- En mode fictif, la recherche de vol renvoie un vol fictif au lieu d'appeler le Worker (quota gratuit limité).
- Une seule branche pour la phase 1 : `phase-1-design` (exception à « une branche par lot »).

### PROCHAINE ÉTAPE

**Phase 1** (ordre complet dans `NOTES_PROJET.md`, section 3) :
1. **Finir M9** : adapter l'assertion de `tests/emulator/sync-e2e.test.mjs:516` au nouveau texte de la fenêtre, relancer `npm run test:emulator` et `:eager` (attendu : 70 sur 70, dont les 5 « échecs attendus »), vérifier les fenêtres dans le navigateur (téléphone, ordinateur, clair, sombre, clavier), relecture, commit final.
2. **Environnement local avec données fictives** : branche `phase-1-design` (si Mohamed valide) ; lister ce que la démo ne permet pas encore de tester (plusieurs séjours, « Nouveau séjour », compte, partage, membres, invitations, recherche de vol) et le simuler en local, marqué « données fictives », sans toucher à la logique Firebase.
3. Puis le tour complet de l'appli et la liste des défauts.

En attente de Mohamed : valider le découpage ci-dessus ; nom de l'accueil ; vitesse sur téléphone ; copie du dossier sur une clé USB ou un disque externe.

## 14/12/2026 — Projet déplacé, reprise reportée (aucun code modifié)

**Branche :** `lot-0-5-correctifs`. **Outil :** Claude Code (appli de bureau Claude).

- **Le dossier a changé de place** : `~/Documents/Moi/ProjetBTS/GetReady` (avant : `~/Documents/YnovCampus/ProjetBTS/`). Les chemins des entrées plus anciennes du journal sont donc périmés. La copie du voyage au Japon (`notre-voyage-au-japon-cap-commun.json`) est toujours à côté du projet.
- **`~/Documents/GetReady 2.0` est un autre projet** (précision de Mohamed) : ne pas en tenir compte.
- Vérifié après le déplacement : même commit qu'à la pause (`977a752`), aucun fichier modifié, `npm test` → 272 tests, 0 échec. Pas relancé : les tests à l'émulateur.
- **`GetReady-SAUVEGARDE` est introuvable sur le Mac** (cherché par nom). Comme rien n'est envoyé sur GitHub, le travail depuis le 06/12 n'existe que dans ce dossier. Conseillé à Mohamed : le copier sur un disque externe ou une clé USB, et retrouver l'ancienne sauvegarde.
- Autre copie vue, plus ancienne : `~/Music/test` (dépôt Git arrêté à `2cb9d57`, fin du lot 0) : pas une sauvegarde à jour.
- Chemins et état corrigés dans `AGENTS.md` et `docs/MODE-EMPLOI-CODEX.md`.
- **Fiche de suivi BTS remplie** (demande de Mohamed) : `../Fiche de Suivi/Japan_Sync_Roadmap_BTS_SIO_SLAM.html`, 147 cases sur 312, chacune avec sa preuve ou ce qui reste dans les notes de la semaine (l'original vide est gardé à côté). À lui de décocher ce qu'il ne sait pas encore expliquer.
- Trouvé en la remplissant :
  - aucun mot de passe ni clé secrète dans tout l'historique Git (seulement des clés web Firebase, publiques par nature), mais **son vrai voyage au Japon (vols, hôtels, dates) reste lisible dans l'historique public** sur GitHub ;
  - la démo encore en ligne affiche deux vrais prénoms, jusqu'à la publication de la nouvelle ;
  - aucun test de règles n'essaie avec un **visiteur sans compte** (à ajouter à l'étape 4) ;
  - le README actuel ne dit plus comment l'IA a été utilisée (celui de juillet le disait) ;
  - documents BTS manquants : MVP, profils d'utilisateurs, cahier des charges, schéma d'architecture, matrice de tests, guide utilisateur.

### PROCHAINE ÉTAPE

**1. Finir M9** (fenêtres de l'appli ; détail dans l'entrée du 06/12, 3e session) :
- `npm run test:emulator` et `npm run test:emulator:eager` (la synchronisation a changé) ;
- vérification dans le navigateur, sur un port neuf : téléphone et ordinateur, clair et sombre, clavier (Échap, Entrée, focus), les fenêtres de la démo ;
- relecture indépendante, corrections, puis commit final et case M9 cochée.

**2. Étape 3 du lot 0.5 : C1** (transaction + champ `revision`, accord déjà donné), puis étape 4 (règles E6 + M12, publication par Mohamed), E7 et E2 (E1 est fait).

En attente de Mohamed : nom de l'accueil et vitesse sur téléphone (design) ; transfert sur GitHub (en pause) ; sauvegarde à faire ; comptes d'autres personnes dans *Authentication* (avant le lot 1c).

---

## 06/12/2026 (3e session) — Accord sur 0001, point 0 Firebase, lot 0.5 étapes 1 et 2, démo Japon, design et UX

**Branches :** `lot-0-memoire-audit` (réponses aux questions), puis `lot-0-5-correctifs`. **Outil :** Claude Code (appli de bureau Claude) ; Codex était ouvert sur le Mac mais n'a pas travaillé sur le projet pendant la session.

### Réponses de Mohamed aux 5 questions de 0001 (06/12/2026)

1. **Architecture : option A acceptée** (Vite + TypeScript au lot 1, puis Vue 3 écran par écran à partir du lot 2).
2. **Publication par GitHub Actions : décision reportée à la fin du lot 1a** (« je déciderai à la fin du 1a »). On prépare tout au lot 1a ; tant que la bascule n'est pas faite, le site publié doit continuer à marcher sans build.
3. **Migration des dates : principe accepté** (migration automatique dans le navigateur avec sauvegarde, anciens champs gardés ; données Firestore réelles seulement après son feu vert au lot 1c). Existe-t-il de vrais séjours d'autres personnes dans Firestore ? **Mohamed ne sait pas** : à vérifier avant le lot 1c (nombre de comptes dans *Authentication*, sans ouvrir le contenu des séjours). D'ici là, on fait comme s'il y en avait.
4. **Icônes : Font Awesome gardé** (hébergé dans le projet au lot 0.5, puis réduit aux icônes utilisées au lot 1d).
5. **Lot 0.5 : validé en entier**, y compris l'ajout d'un champ `revision` aux séjours dans Firestore.

Conséquence : `docs/decisions/0001-architecture.md` passe en « Acceptée » (bascule de publication à décider à la fin du 1a).

Autres accords donnés pendant la session :
- consultation de la console Firebase en **lecture seule** (règles publiées, index) ; toute modification reste soumise à un « oui » action par action ;
- téléchargements pour l'étape 1 du lot 0.5 : Java 21 (JRE Eclipse Temurin 21.0.13.1, 47,9 Mo, empreinte SHA-256 vérifiée, installé dans `~/Library/Java/JavaVirtualMachines` sans droits administrateur), émulateur Firestore (`cloud-firestore-emulator-v1.22.0.jar`, 137 Mo, via firebase-tools), paquets npm de test `firebase` 13.4.0 et `@firebase/rules-unit-testing` 6.0.0 (Apache-2.0, jamais chargés par le site).

### Point 0 de `A-ACTIVER-PLUS-TARD.md` (console Firebase)

Fait dans le Chrome de Mohamed (déjà connecté), chaque action décrite avant et acceptée :
1. **Règles publiées lues et comparées** (lecture seule). La version publiée date du **14/11/2026 14:52** (historique de la console : 04/11 22:17, 04/11 22:46, 14/11 14:52). Elle est identique, à l'indentation près, au `firestore.rules` du commit `2ad28e8` (14/11). Il lui manque tout ce que le commit `db7765b` (17/11, séjours multiples) a ajouté et qui n'a jamais été publié : la fonction `hasValidTripInvite`, tout le bloc `match /trips/{tripId}` avec sa sous-collection `members`, et le contrôle facultatif `tripId is string` à la création d'une invitation. Conséquence en ligne depuis le 17/11 : tout accès à `userTrips/{uid}/trips/…` est refusé (créer un 2e séjour, lister ses séjours, rejoindre un séjour autre que l'historique). C'est la cause de l'erreur de permission de E5. Le reste est identique, **faille E6 comprise** (elle est donc aussi en ligne).
2. **Exemption d'index créée** : *Firestore → Index → Automatiques → Exceptions* → `members` / `uid` ; portée « collection » : aucune modification par rapport aux réglages automatiques ; portée « groupe de collections » : Croissant activé. Index construit en moins de 10 minutes.
3. **Aucune règle publiée** (garde-fou n° 6, E6 d'abord).
4. **Vérifié sur le site publié** (compte de Mohamed) : l'erreur « Lecture des séjours associés impossible » (`firebase-sync.js:788`) a disparu ; reste « Lecture des séjours personnels impossible : Missing or insufficient permissions » (`:817`), qui partira avec la publication des règles testées (étape 4 du lot 0.5).

Constats au passage (rien modifié) :
- Sur ce navigateur, l'appli affiche « Compte prêt · séjour encore local » et « Aucun séjour n'est encore sauvegardé ici » : le séjour affiché (« Lisbonne entre copines ») n'existe que dans le stockage local de ce navigateur, pas dans Firestore. **À Mohamed de décider** s'il l'envoie en ligne (Réglages → « Sauvegarder ce séjour sur Firebase », après une copie de secours ; écriture sur le séjour historique, autorisée par les règles publiées).
- La page *Données* de Firestore semblait ne lister aucune collection (vu en passant, sans ouvrir de document) : à confirmer avant le lot 1c (question 3).
- Les liens directs vers une page de la console renvoient à l'accueil du projet : passer par le menu *Firestore*.

### Question de Mohamed : pourquoi le site en ligne montre Lisbonne et pas le Japon ?

- **Jusqu'au 03/11/2026**, l'appli s'appelait « Notre Voyage au Japon » : le vrai voyage de Mohamed (vols Qatar Airways Paris → Osaka, Osaka, Kyoto, Tokyo, du 31/08 au 14/09/2026) était écrit **dans `index.html`** comme données par défaut.
- **Le 04/11/2026** (commit `49e5e65`), l'appli est devenue GetReady : le Japon a été retiré du code, remplacé par une démo fictive « Lisbonne entre copines 🌞 » (16 → 20/04/2027). Défaut de cette version : un navigateur **sans séjour enregistré** recevait cette démo comme s'il s'agissait de son propre séjour (`… || defaultData`), puis l'enregistrait dans `voyage_data`.
- **Le 17/11/2026** (commit `db7765b`), c'est corrigé pour les nouveaux visiteurs (séjour vide, démo seulement avec `?demo=lisbonne`, renommée « Lisbonne & Sintra entre amies 🌞 »). Mais les navigateurs qui avaient déjà la copie la gardent : c'est ce que montre le Chrome de Mohamed (« séjour encore local »).
- **Aujourd'hui, `index.html` ne contient plus aucun séjour** : ce qui s'affiche vient de la mémoire du navigateur (`localStorage`) ou du compte (Firestore), jamais du HTML.
- Le voyage au Japon existe encore dans **l'historique Git** (`index.html` jusqu'au commit `6fa3cf6`, 03/11/2026) et peut-être dans le navigateur d'un autre appareil utilisé à l'époque ; pas dans Firestore (le compte n'a aucun séjour en ligne).
- Nouveau problème **M14** (voir plus bas). Recommandation : ne pas envoyer ce séjour Lisbonne en ligne comme s'il était réel.

**Récupération du voyage au Japon (demandée par Mohamed) :**
- Données extraites de `index.html` dans la dernière version qui les contenait (commit `784a901`, 20/07/2026, identique jusqu'au 03/11) : c'est le **séjour préparé**, pas un carnet complet. Titre « Notre voyage au Japon », 31/08 → 14/09/2026, 2 vols Qatar Airways (QR040/QR802 et QR813/QR039), 3 étapes avec hôtels (Osaka, Kyoto, Tokyo ; rien n'est prévu le 2 septembre, comme dans l'original), 4 préparatifs, 2 dépenses (Disney 212 €, USJ 580 €), 4 infos utiles. Aucune activité détaillée : celles ajoutées dans l'appli à l'époque restaient dans le navigateur utilisé alors.
- Fichier prêt à importer, au format de « Télécharger une copie » (`cap-commun-backup`, version 1) : `~/Documents/YnovCampus/ProjetBTS/notre-voyage-au-japon-cap-commun.json`. Il est **hors du dépôt** (données personnelles, rien de commité).
- Vérifié dans l'appli locale (navigateur intégré, démo New York, sans compte ni Firebase) : import accepté ; accueil « Terminé » ; itinéraire avec 2 jours à Osaka, 5 à Kyoto, 7 à Tokyo (jours créés par l'appli à l'ouverture de chaque étape) ; vols, infos, préparatifs, budget (792 €) ; aucune erreur dans la console. Démo New York remise à zéro ensuite.
- **Reste à faire par Mohamed, s'il le veut**, dans son Chrome sur le site publié : Réglages → Copie de secours → « Télécharger une copie » (sauvegarde du séjour Lisbonne actuel), puis importer le fichier du Japon, puis, pour le mettre en ligne, « Sauvegarder ce séjour sur Firebase » (si un message rouge « Firebase refuse l'accès » apparaît, c'est M13 : recharger la page, le séjour est en général bien enregistré). Son compte n'ayant aucun séjour en ligne, l'import n'écrase rien sur Firebase (E7 sans conséquence ici).

### Lot 0.5 — étape 1 : émulateur et tests qui reproduisent les bugs

**Plan :** outillage de test sans toucher au site → règles testées à l'émulateur (E6 + parcours actuels à protéger) → contrat du vrai SDK (écho local, refus) → reproductions de C2 et M11 dans la simulation existante → relecture indépendante.

**Côté utilisateur :** rien ne change sur le site (aucun fichier du site modifié).

**Côté code :**
- Java 21 (JRE Eclipse Temurin 21.0.13.1, empreinte SHA-256 vérifiée) installé dans `~/Library/Java/JavaVirtualMachines` (sans droits administrateur ; `/usr/bin/java` le trouve seul). Émulateur Firestore v1.22.0 téléchargé par firebase-tools 15.37.0 (Homebrew).
- `package.json` (outils de test seulement) : `npm test`, `npm run test:emulator` (démarre l'émulateur, lance `tests/emulator/*.test.mjs`, l'arrête), `npm run emulator`. Dépendances de développement : `firebase` 13.4.0 et `@firebase/rules-unit-testing` 6.0.0 (Apache-2.0, Google), versions exactes, `package-lock.json` commité. 227 Mo dans `node_modules` (ignoré par Git) ; le site n'en charge rien.
- `tests/emulator/firestore-rules.test.mjs` (46 tests, dont 4 « échecs attendus ») : règles du dépôt testées dans le projet fictif `demo-getready-rules` (l'outil de test ne parle qu'à l'émulateur : rien ne sort de la machine) : séjour historique, séjours multiples, invitations, règles `tripInvites`, retrait d'un membre, fiches owner, parcours réels de l'appli (mêmes champs que le code), appartenances `collectionGroup`. **E6 reproduit sous 3 formes** (fiche avec `tripId` « legacy », « trip-1 », sans `tripId`) et **M12 reproduit**.
- `tests/emulator/firestore-sdk-echo.test.mjs` (3 tests) : contrat du vrai SDK (projet `demo-getready-sdk`) : écriture acceptée : écho local `hasPendingWrites`, promesse résolue, **puis** instantané confirmé ; écriture refusée : écho, promesse rejetée, **puis** retour à la version du serveur (ordres stables sur plus de 5 exécutions) ; sans changement de données, la confirmation n'émet aucun instantané (la promesse de `setDoc` est le seul signal fiable).
- `tests/firebase-sync.test.mjs` (simulation, qui transmet maintenant `snapshot.metadata`) : 7 reproductions en « échec attendu » : **C2** ×3 (la modification refusée disparaît, remplacée par la version du serveur, sans message ; refus après une nouvelle saisie ; refus quand un autre membre a écrit entre-temps), **M11** ×4 (brouillon repris, puis « Charger le séjour depuis le cloud », saisie rapide, ordre « réseau lent ») ; 3 garde-fous qui passent déjà (pas de double envoi d'une modification refusée ; un vrai conflit avec un autre membre reste proposé, après une confirmation comme après un refus).

**Décisions :**
- Convention des tests de reproduction : d'abord `todo`, remplacé après la relecture par `expectFailure` (Node ≥ 24.14, `engines` dans `package.json`). Le test décrit le comportement attendu et « échoue comme prévu » ; dès qu'une correction le fait passer, la suite devient rouge jusqu'à ce qu'on retire le marqueur. Plus sûr que `todo`, qui laissait la suite verte même si le test échouait pour une mauvaise raison ou continuait d'échouer après la correction.
- Tests d'émulateur à part dans `tests/emulator/` : `npm test` reste rapide, sans Java ni réseau.
- `package.json` arrive dès le lot 0.5 (prévu au 1a), pour les seules dépendances de test ; le site reste sans build ni paquet npm. Dépendances justifiées : `@firebase/rules-unit-testing` est l'outil officiel de test des règles, `firebase` son complément obligatoire (il servira aussi à l'appli au lot 1f). Ajoutées au tableau de 0001.
- firebase-tools reste installé globalement (Homebrew) ; il entrera dans `package.json` ou l'intégration continue au lot 1a.
- **Décision de Mohamed (06/12/2026) : pas de transfert sur GitHub pour l'instant.** Conséquence : le site en ligne garde la version du 26/11 (`main` = `8b1c543`) ; les correctifs du lot 0.5 ne l'atteindront qu'après un transfert, quand il le décidera. Les actions dans la console Firebase (index, et plus tard les règles) agissent, elles, tout de suite sur le site en ligne : les règles publiées devront rester compatibles avec la version `8b1c543` (même code de synchronisation qu'aujourd'hui, `js/` inchangé).

**Relecture indépendante (workflow de 6 agents : 3 relecteurs, puis 3 vérificateurs adverses) :** 21 constats, **tous confirmés**, aucun réfuté. Les relecteurs ont écrit de fausses corrections de `firebase-sync.js` qui faisaient passer mes premiers tests : la preuve qu'ils étaient trop faibles. Tout a été intégré par un second workflow (2 implémenteurs, puis 2 contrôleurs adverses) :
- *Synchronisation* (`npm test` : 190 tests, 0 échec, dont 7 « échecs attendus ») : assertions juste après l'écho local (C2) ; **décision produit** : après un refus du serveur, l'état final est « error » et l'appli ne propose pas un faux « Deux versions… » quand l'instantané d'annulation est identique à la dernière version déjà reçue ; s'il porte une version écrite entre-temps par un autre membre (le SDK relit son cache, tenu à jour par l'écoute), c'est un vrai conflit, qui doit être proposé (garde-fou ajouté sur demande du contrôleur) ; nouvelles reproductions : refus après une nouvelle saisie, brouillon repris puis « Charger le séjour depuis le cloud », saisie 2 réellement envoyée puis confirmée, ordre « réseau lent » ; garde-fous qui passent déjà : un vrai changement d'un autre membre juste après une confirmation reste un conflit (sinon perte de données), une modification refusée n'est pas renvoyée en double.
- *Banc d'essai* : les relecteurs ont fabriqué des variantes de `firebase-sync.js` (corrections plausibles et fausses). Avec les tests finaux, le code actuel échoue exactement aux 7 reproductions ; deux corrections complètes (« R_strict », « S_strict ») passent les 38 tests ; les 10 fausses corrections du banc final (6 des relecteurs, 4 inventées par le contrôleur : ignorer l'instantané suivant un refus, tout geler après un refus, réessayer automatiquement de deux façons) sont toutes attrapées. Banc gardé dans le dossier temporaire de la session (non commité ; méthode décrite ici, à refaire si besoin à l'étape 2).
- *Outillage* : `expectFailure` au lieu de `todo` ; `engines` Node ≥ 24.14 ; `.claude/` ignoré par Git ; prérequis, ports et avertissement `npm audit fix --force` dans `AGENTS.md` ; commentaire corrigé (ce ne sont pas les identifiants `demo-*` qui protègent, c'est rules-unit-testing qui ne parle qu'à l'émulateur ; `npm run emulator` ne redirige pas le site local).

- *Règles* (`npm run test:emulator` : 49 tests, 0 échec, dont 4 « échecs attendus ») : E6 sous ses 3 formes d'attaque ; garde-fous : ancienne appli (fiche sans `tripId`), invitations « pirates » créées à son propre nom, règles `tripInvites` (création, lecture, liste, suppression), retrait d'un membre (séjour historique et `trips/`), contrat des fiches owner (M13), parcours réels (création par lot, écritures d'un éditeur, listes du propriétaire dont la requête refusée en ligne par E5). Le contrôleur a retiré une à une 25 conditions des règles (« mutations ») : chaque retrait ne fait échouer que le test qui la vise ; les bonnes corrections (E6 par le chemin, M12) ne font tomber que leurs marqueurs ; les mauvaises corrections plausibles sont toutes détectées. Deux trous signalés (retrait sur `trips/`, listes du propriétaire) ont été comblés.

**Tests (fin de session, relancés par l'agent principal) :** `npm test` → 190 tests, 190 réussis, 0 échec (7 « échecs attendus ») ; `npm run test:emulator` → 49 tests, 49 réussis, 0 échec (4 « échecs attendus »). Aucun fichier du site modifié depuis `main` (`js/`, `css/`, `index.html`, `sw.js`, `firestore.rules`, `firebase.json` : diff vide).

**Nouveaux problèmes trouvés pendant la session (absents de l'audit) :**
- **M12 — Retrait impossible si l'invitation n'existe plus.** `removeTripMember` supprime d'abord l'invitation, puis la fiche. Supprimer une invitation déjà absente est refusé (`firestore.rules` L128 lit `resource.data`, qui est vide), donc « Retirer » échoue à chaque essai. Cas typique : une personne entrée par E6, dont l'invitation a déjà été supprimée. Correction prévue avec E6 (étape 4) : `resource == null || …`.
- **M13 — Faux refus de « Sauvegarder ce séjour sur Firebase ».** `uploadLocalData` réécrit toujours la fiche owner ; si elle existe déjà, la règle refuse la mise à jour et l'appli affiche « Firebase refuse l'accès » alors que le séjour est bien enregistré. Correction prévue dans le code : créer la fiche seulement si elle est absente.
- **M14 — Démo enregistrée comme vrai séjour.** Les versions du 04/11 au 17/11/2026 donnaient la démo « Lisbonne entre copines 🌞 » à tout navigateur sans séjour enregistré, qui la gardait ensuite comme son propre séjour (`voyage_data`). Ces copies existent encore (constaté chez Mohamed) et peuvent être envoyées en ligne par « Sauvegarder ce séjour sur Firebase ». Contraire au garde-fou n° 7 (une démo n'est jamais présentée comme réelle). Correction à prévoir (lot 0.5 ou 1c) : reconnaître cette ancienne démo au chargement (titre et références « EXEMPLES FICTIFS ») et proposer de l'effacer ou de la garder, sans jamais l'envoyer seule. Récupération possible du voyage au Japon depuis l'historique Git, si Mohamed le souhaite.

**À savoir pour l'étape 2 :** l'ancien test « A bis » simule une version distante pendant une écriture locale en vol, ce que le vrai SDK masque : une correction juste le casse, c'est le test qu'il faudra adapter (pas la correction). Le cœur de M11 n'est pas de « remettre `localPendingSave` à zéro » mais de supprimer le repli `|| localPendingSave` (`firebase-sync.js:1025`). La promesse de `setDoc` est le seul signal fiable de confirmation (test de contrat).

**Non vérifié :**
- Pas encore de test de bout en bout « vrai SDK + code de l'appli (`firebase-sync.js`) + émulateur » : la simulation est validée par le test de contrat. Piège technique noté : exécuter `firebase-sync.js` dans un bac à sable `vm` avec le vrai SDK bute sur le contrôle « objet simple » de Firestore (objets créés dans un autre contexte JavaScript) ; prévoir une copie des données vers le contexte principal.
- Le contenu réel de Firestore (vrais séjours d'autres personnes) : non regardé.
- Les tests sous Node 24 n'ont été rejoués que par un agent (Node 24.22.0 présent dans `/usr/local/bin`) ; la vérification finale a été faite sous Node 26.13.1.

**Problèmes rencontrés :**
- Les liens directs vers une page de la console Firebase renvoient à l'accueil du projet : passer par le menu.
- L'extension Chrome refuse de renvoyer le texte des règles lu par script (filtre « cookie / query string ») : lecture par le texte affiché, en faisant défiler l'éditeur.
- Le second workflow a duré environ 5 h 40 (le premier 40 min), probablement à cause de pauses ou de la mise en veille du Mac : garder le Mac éveillé pendant les longs travaux.
- `npm install` annonce 5 vulnérabilités « élevées » : toutes dans `@grpc/grpc-js` côté serveur, sans risque pour nos tests ; ne jamais lancer `npm audit fix --force` (noté dans `AGENTS.md`).

### Lot 0.5 — étape 2 : C2, M11 et M13 corrigés (commits `56441ea`, `5746428`, `f448357`)

**Côté utilisateur** (quand le code sera en ligne) : une modification refusée par Firebase n'est plus perdue (« Firebase a refusé tes modifications. Elles sont gardées sur cet appareil. ») ; plus de faux « Deux versions… » ni de faux « Choisis la version à conserver » (changement de séjour pendant un envoi, rechargement, ordre des champs renvoyé par Firebase) ; « Sauvegarder ce séjour sur Firebase » n'affiche plus de faux refus (M13). **Rien n'est encore en ligne** (transfert GitHub en pause).

**Côté code** (`js/firebase-sync.js`) :
- l'écho local n'est plus une confirmation : seule la réponse de `setDoc` règle un brouillon, même si l'on a changé de séjour entre-temps ; un refus définitif (`permission-denied`…) garde le brouillon, marqué refusé, jamais renvoyé tout seul ;
- « dernière version connue du serveur » par séjour (`lastKnownServerJson`), comparée sur un texte aux clés triées (`stableJson`) : **Firebase renvoie les champs dans un autre ordre que celui écrit** (constaté en ligne), d'où les faux « Choisis la version » ; elle est oubliée dès qu'un choix est affiché (D1) ;
- reprise sans question au retour sur un séjour pendant un envoi, si le serveur n'a rien reçu d'autre ; jamais pour une saisie faite sur un autre écran (`foreignContext`, transmis aux saisies suivantes) ;
- l'écran vide affiché pendant le chargement d'un séjour n'appartient à aucun séjour (D2) et n'est jamais pris pour les données locales du séjour suivant ;
- retour sur un séjour modifié par un autre membre : sa version s'applique sans question si l'écran montre exactement la dernière version connue (D3). **Après un rechargement, le choix reste proposé**, par prudence : la version connue n'est gardée qu'en mémoire, et une copie écrite par l'ancienne version du site peut contenir une saisie jamais envoyée ;
- `app.js` modifie le séjour affiché sur place : la version envoyée est figée avant l'envoi, et l'écran reçoit des copies ;
- un « document absent » lu dans le cache du SDK est confirmé auprès du serveur (`getDocFromServer`) avant de proposer l'envoi ; hors ligne, rien n'est envoyé (« Hors connexion : impossible de vérifier ce séjour en ligne ») et l'écoute est relancée au retour de la connexion ;
- M13 : la fiche owner n'est créée que si elle manque.

**Relectures :** une contre-relecture adverse de `5746428` (vrai SDK, émulateur, deux réglages de cache) a trouvé 6 constats, dont 2 régressions (un choix non tranché réglé tout seul après un aller-retour de séjour ; `foreignContext` perdu). En parallèle, un agent a porté les scénarios des relecteurs en tests (40 → 61) et trouvé D1, D2 et D3. Tout est corrigé dans `f448357` ; chaque nouveau test échoue sur l'ancien code et passe sur le nouveau (11 tests vérifiés ainsi, plus 2 garde-fous contrôlés en retirant la protection qu'ils visent). Les scénarios de la contre-relecture sont dans `tests/emulator/sync-scenarios.test.mjs`.

**Décision technique :** le cache du SDK change le comportement (le paquet 13.4.0 garde les documents, « LRU » ; un cache vidé dès la fin d'une écoute, « eager », montre d'autres défauts). Les deux réglages sont testés (`npm run test:emulator:eager`). Le réglage du SDK 10.12.2 chargé par le site n'est pas vérifié : le code gère les deux.

### Voyage au Japon remis en ligne (demande de Mohamed, avec son accord)

- Dans son Chrome, sur le site publié : l'ancienne démo « Lisbonne entre copines 🌞 » (M14) a été retirée, et le voyage au Japon a été importé puis envoyé sur Firebase (séjour historique de son compte). Copie de secours : `~/Documents/YnovCampus/ProjetBTS/notre-voyage-au-japon-cap-commun.json`.
- Sur le site en ligne (ancien code), un faux « Choisis la version à conserver » peut apparaître au rechargement (ordre des champs) : choisir « Charger le séjour depuis le cloud » est sans risque. C'est corrigé dans la branche, pas encore en ligne.

### Démo unique « Printemps au Japon » (`4e106dd`, `8f39adc`)

- Demande de Mohamed : supprimer les démos Lisbonne et New York, garder le Japon ; son choix : une démo **fictive, inspirée de son voyage**.
- `?demo=japon` : Osaka, Kyoto, Tokyo, du 29/03 au 09/04/2027, Léa et Yanis (fictifs), 20 activités, 5 200 € indicatifs, rien de réservé ; bannière « Démo · Printemps au Japon · Données fictives, rien n'est réservé » ; les anciens liens y mènent ; les anciennes données de démo sont effacées des navigateurs ; en démo, Réglages ne prétend plus que le séjour est enregistré en ligne.

### Design et UX (demande de Mohamed en cours de session)

- Accessibilité, en avance sur le lot 1e (`98c5867`) : 55 champs reliés à leur étiquette ; 19 boutons dont le nom lu contient enfin le texte affiché (par exemple « Détails », annoncé avant « Ouvrir le budget ») ; 7 zones nommées en groupe ; calendrier de l'accueil en groupe de boutons, jours hors du mois lisibles (contraste ≥ 4,5:1). F3 : pastille des taux orange (taux en cache) ou rouge (indisponibles), au lieu du vert imposé par les feuilles de style.
- Écran d'attente pendant le chargement d'un séjour (`8b16fb1`) : pages voilées et inertes (aucune saisie ne peut s'y perdre), message (« Chargement du séjour… », séjour vide, hors connexion, erreur) ; le choix du séjour et Réglages restent utilisables.
- Service worker : précache tiré du réseau, réponses en erreur jamais mises en cache (début de M6).
- Itinéraire sur téléphone (`0637170`) : le nom de l'activité tient sur 3 lignes au lieu de 6.
- Vérifié dans le navigateur intégré (démo, serveur local neuf) : 6 pages à 320, 375, 1366 et 1920 px, en clair et en sombre : aucun débordement horizontal, aucune erreur dans la console.
- **Propositions qui attendent le choix de Mohamed** : (1) remplacer les 9 fenêtres natives du navigateur (`prompt`, `confirm`, `alert`) par des fenêtres de l'appli (M9) ; (2) un seul nom pour l'accueil (« Accueil » sur téléphone, « Vue d'ensemble » sur ordinateur) ; (3) icônes disponibles hors connexion (E1 : Font Awesome dans le dépôt, moins d'1 Mo à télécharger) ; (4) vitesse sur téléphone (E3 : photos plus légères, CSS regroupé).

### E1 — Icônes hors connexion (choix de Mohamed parmi les propositions)

**Côté utilisateur :** sans réseau, les boutons qui n'ont qu'une icône ne deviennent plus des ronds vides ; la page s'ouvre et l'appli fonctionne depuis le cache.

**Téléchargement** (accord de Mohamed donné dans la conversation, fichiers, source et taille annoncés avant) : Font Awesome Free 6.4.0, la version déjà utilisée, soit `css/all.min.css` et 4 polices `woff2` depuis cdnjs.cloudflare.com (le serveur que le site utilisait), plus `LICENSE.txt` depuis cdn.jsdelivr.net : 397 108 octets. Les 6 fichiers ont exactement les empreintes SHA-256 publiées pour le paquet npm officiel `@fortawesome/fontawesome-free@6.4.0` ; un relecteur l'a revérifié (et les noms internes des polices).

**Côté code :**
- `vendor/fontawesome-free-6.4.0/` (fichiers jamais modifiés ; pas de `.ttf`, jamais demandés par les navigateurs qui font tourner l'appli) ; `index.html` : préchargement de la police principale et feuille locale, toujours hors des couches CSS, avant `css/app.css` ;
- `sw.js` (v171) : la feuille et les 4 polices précachées, ainsi que l'image du bandeau de connexion (`images/fuji-sakura.webp`, oubliée jusque-là) ; **`js/app.js?v=131` précaché sous l'adresse exacte que demande la page** (avant : `./js/app.js`, que le cache ne retrouvait pas : hors connexion juste après une mise à jour, l'appli pouvait ne pas démarrer — problème ancien, signalé par la relecture) ;
- tests : empreintes figées, aucune feuille ni script d'une autre origine dans `index.html`, toutes les polices précachées, chaque fichier du précache existe avec la bonne casse (GitHub Pages distingue les majuscules), chaque fichier demandé par `index.html`, par les feuilles de style ou par les scripts est précaché sous la même adresse. Chaque test a été vérifié en abîmant une copie (script externe ajouté, police retirée du précache, `?v=` oublié, majuscule en trop).

**Vérifié dans le navigateur intégré :** sur un port neuf, aucune requête vers une autre origine ; puis serveur local coupé (connexion refusée) et page rechargée : la page, `js/app.js?v=131` et les polices viennent du service worker, l'appli fonctionne (démo Japon), les icônes s'affichent (familles 900 et 400).

**Relecture indépendante** (3 relecteurs : hors connexion, affichage, intégrité et tests ; puis vérification adverse) : aucun défaut bloquant ; le seul constat « important » (fichiers nouveaux pas encore suivis par Git) a été écarté par le vérificateur : c'est une question de rigueur au moment du commit (nommer `vendor/` et vérifier `git ls-tree`) ; les deux améliorations de tests proposées sont faites. Le relecteur « affichage » a comparé pixel par pixel les captures en ligne et hors ligne (identiques), confirmé que le préchargement est réutilisé sans double requête, et que GitHub Pages servira bien `vendor/` ; il a signalé l'image du bandeau de connexion, ajoutée au précache.

### M9 — Fenêtres de l'appli à la place des fenêtres du navigateur (EN COURS, pause demandée par Mohamed)

**Fait (commit « en cours ») :**
- `js/dialogs.js` : `askConfirm`, `askText`, `showMessage`, élément `<dialog>` (fond inerte, Échap, toucher le fond = annuler, focus rendu), une question à la fois, textes posés avec `textContent`, repli sur les fenêtres du navigateur si `<dialog>` manque ; style dans `css/epure.css` (feuille en bas d'écran sur téléphone, bouton rouge pour les actions qui effacent).
- Les 9 fenêtres du navigateur remplacées : import d'une copie, remise à zéro de la démo, « Nouveau séjour » en démo, date en double (`js/app.js`) ; rejoindre un séjour, nouveau séjour (nom dans la fenêtre), retirer une personne, copier les données affichées, remplacer la version en ligne (`js/firebase-sync.js`).
- Comme une question ne bloque plus la page, chaque réponse est revérifiée avant d'écrire (séjour, compte, version en ligne arrivée pendant la question).
- Tests : `tests/dialogs.test.mjs` (9), 8 tests de « course » dans la simulation ; `npm test` : 272 tests, 0 échec. Chaque vérification après réponse est attrapée par un test quand on la retire, sauf celle du contexte dans la copie, doublée par la vérification de `enqueueCloudWrite`.

**Reste à faire avant de cocher M9 :** `npm run test:emulator` et `:eager` (le code de synchronisation a changé) ; vérification dans le navigateur (téléphone, ordinateur, clair et sombre, clavier, lecteur d'écran) ; relecture indépendante ; mise à jour d'AGENTS.md.

### Tests (fin de session)

- `npm test` : 255 tests, 0 échec, aucun « échec attendu ».
- `npm run test:emulator` (cache LRU) et `npm run test:emulator:eager` : 70 tests chacun, 0 échec ; 5 « échecs attendus » restent, prévus : C1 (étape 3), E6 ×3 et M12 (étape 4).

### Non vérifié

- L'écran d'attente avec un vrai compte (la démo ne change jamais de séjour) : vérifié par les tests et par un affichage simulé dans le navigateur.
- Le réglage du cache du SDK 10.12.2 chargé par le site.
- Rien n'est en ligne : le site publié garde `8b1c543`.

### Problème rencontré

- Pendant les vérifications locales, le service worker resservait d'anciennes feuilles de style (même nom de fichier, cache du navigateur) : utiliser un port neuf, ou désinscrire le service worker et recharger les fichiers avec `fetch(…, { cache: 'reload' })`. Le précache tire maintenant ses fichiers du réseau.

### PROCHAINE ÉTAPE

**D'abord, finir M9** (fenêtres de l'appli, commit « en cours ») : tests à l'émulateur dans les deux réglages de cache, vérification dans le navigateur, relecture indépendante, puis commit final.

**Ensuite, étape 3 du lot 0.5 : C1 (atténuation)**, branche `lot-0-5-correctifs` ; l'accord pour le champ `revision` est déjà donné (question 5) :
- d'abord un test de contrat `runTransaction` à l'émulateur (pas d'écho local, échec hors ligne), puis `runTransaction` dans la simulation ;
- écriture par transaction avec un champ `revision` : si un autre appareil a écrit entre-temps, pas d'écrasement silencieux (le choix est proposé) ; prévoir le cas hors ligne (la transaction échoue sans réseau) ;
- **fini quand** le test « C1 de bout en bout » passe sans marqueur `expectFailure`, avec `npm run test:emulator` et `npm run test:emulator:eager`, puis relecture indépendante.

Ensuite : étape 4 (règles E6 + M12 testées à l'émulateur, publication par Mohamed), puis E7, E1, E2.

En attente de Mohamed : choisir parmi les 2 propositions de design et UX restantes (nom de l'accueil, vitesse sur téléphone) ; transfert sur GitHub (en pause, sa décision) ; regarder dans *Authentication* s'il existe des comptes d'autres personnes (avant le lot 1c).

---

## 06/12/2026 (suite) — Passage à Codex comme outil principal

**Branche :** `lot-0-memoire-audit`. **Outil :** Claude (appli de bureau), dossier GetReady connecté.

### Ce qui a été fait

**Côté utilisateur :** rien ne change sur le site (aucun fichier de code modifié).

**Côté projet :**
- Mohamed préfère continuer avec **Codex**. `AGENTS.md` devient le fichier d'instructions principal (Codex le lit automatiquement) ; `CLAUDE.md` l'importe (`@AGENTS.md`) pour garder les mêmes règles si Claude Code est réutilisé.
- `AGENTS.md` : ajout d'une section « Ton rôle » (reprise de la mission) et d'une section « Outils et environnement » (Codex en mode Local, navigateur intégré, VS Code pour suivre, pas de pilotage du Terminal).
- Garde-fou n° 2 adapté : Mohamed transfère lui-même sur GitHub (commits locaux seulement) ; la console Firebase peut être **consultée** par l'agent et **modifiée** uniquement pour une action prévue, testée, décrite à Mohamed et acceptée par un « oui » à chaque fois ; jamais de connexion à sa place.
- Nouveau `docs/MODE-EMPLOI-CODEX.md` : réglages à faire une fois, prompt de démarrage, prompt de reprise.
- `docs/A-ACTIVER-PLUS-TARD.md` : nouvelle section « Transférer le travail sur GitHub » (méthode Git conseillée, envoi manuel déconseillé) ; point 0 adapté à Codex.
- En-têtes d'archive des anciens prompts : renvoi vers `AGENTS.md`.

### Tests

Aucun code modifié ; `node --test tests/*.test.mjs` : 180 / 180.

### Décisions prises

- Codex = outil principal (choix de Mohamed). La mémoire reste dans le dépôt, commune à tous les outils.
- Transfert sur GitHub par Mohamed ; recommandation : après chaque lot validé, **au plus tard dès la fin du lot 0.5** (les correctifs de données n'agissent en ligne qu'une fois transférés).

### Non vérifié

- Que Codex charge bien `AGENTS.md` sur le Mac de Mohamed (à vérifier en début de première session).
- Disponibilité de l'utilisation de l'ordinateur de Codex en France (au lancement, elle était exclue de l'Espace économique européen) ; sinon, Mohamed fait lui-même les actions Firebase.

### PROCHAINE ÉTAPE

Première session **Codex** avec le prompt de démarrage de `docs/MODE-EMPLOI-CODEX.md` : poser les 5 questions de 0001 et noter les réponses, traiter le point 0 de `docs/A-ACTIVER-PLUS-TARD.md` (exemption d'index ; comparaison des règles, sans rien publier), puis, si le lot 0.5 est validé, créer `lot-0-5-correctifs` et commencer par son étape 1.

---

## 06/12/2026 — Lot 0 : mémoire et audit

**Branche :** `lot-0-memoire-audit` (créée depuis `main` = `8b1c543`, identique à `origin/main`).
**Outil :** Claude dans l'appli de bureau, dossier GetReady connecté (VS Code peut rester ouvert sur le même dossier).

### Plan de la session

1. Lire README, `docs/PROMPT-contexte-GetReady.md`, `docs/PROMPT-ameliorations-GetReady.md`, puis le code.
2. Créer les fichiers de mémoire (section 3 de la mission).
3. Audit : tests, puis site dans un vrai navigateur (Playwright) sur 6 pages × 3 tailles × clair/sombre × 2 démos, et les 13 fenêtres ; axe, Lighthouse ; relecture du code (sécurité, données, performance).
4. Proposer l'architecture cible (`docs/decisions/0001-architecture.md`) et détailler le lot 1.
5. Mettre à jour feuille de route et journal, commit, compte rendu. **Ne pas commencer le lot 1.**

### Ce qui a été fait

**Côté utilisateur :** rien ne change sur le site (aucun fichier de code modifié).

**Côté projet :**
- Création de `CLAUDE.md`, `AGENTS.md` (pour les autres agents, renvoie à `CLAUDE.md`), `docs/JOURNAL.md`, `docs/FEUILLE-DE-ROUTE.md`, `docs/decisions/0001-architecture.md`, `docs/A-ACTIVER-PLUS-TARD.md`, `docs/BTS/realisations.md`.
- `docs/PROMPT-contexte-GetReady.md` marqué « archivé » (remplacé par `CLAUDE.md`), `docs/PROMPT-ameliorations-GetReady.md` marqué « remplacé » (par la feuille de route). Le dossier `docs/` n'était pas encore suivi par Git : il est ajouté dans ce commit.
- Audit complet ci-dessous.

### Tests

- `node --test tests/*.test.mjs` : **180 / 180 réussis** (19 fichiers, ~0,5 s).
- La commande documentée `node --test tests/` **échoue** avec Node 22 (« MODULE_NOT_FOUND ») : il faut le motif `tests/*.test.mjs`. Corrigé dans `CLAUDE.md`.

### Vérifications navigateur effectuées

Playwright (Chrome headless), serveur local `python3 -m http.server`, accès Internet coupé hors localhost (limite de l'environnement d'audit), service worker désactivé.
- 72 combinaisons pages (6 pages × 375 / 768 / 1366 px × clair / sombre × New York / Lisbonne) : toutes s'affichent, **aucun débordement horizontal**, **aucune erreur JavaScript** de l'application.
- 13 fenêtres testées à 375 et 1366 px, clair et sombre (52 cas) : toutes s'ouvrent, le focus entre dans la fenêtre, **Échap ferme**, **Tab reste dans la fenêtre**, aucun débordement.
- axe-core sur chaque page et chaque fenêtre ; Lighthouse mobile sur `?demo=newyork`.
- Contrôle de la mise en page bureau (1080 / 1366 / 1920 px) : la barre latérale ne recouvre pas le contenu.
- Démarrage sans démo, Firebase injoignable : écran de connexion bloqué (voir E2).
- Site publié, dans le Chrome de Mohamed (lecture seule, rien modifié) : Firebase se charge, le compte est reconnu, Font Awesome et les taux de change fonctionnent, la démo New York n'affiche aucune erreur ni débordement ; deux erreurs Firestore sur la page du compte (voir E5).

### Audit — problèmes classés par gravité

Gravité : **C** critique (perte de données ou faille), **E** élevée (bloque un usage clé ou la « définition de fini »), **M** moyenne, **F** faible.

**Critique**
- **C1 — Écrasement entre collaborateurs.** Chaque sauvegarde réécrit tout le séjour (`setDoc` du document entier, `js/firebase-sync.js:681`). Un garde-fou existe : si une modification locale attend encore et qu'une version distante différente arrive, l'appli demande laquelle garder (`firebase-sync.js:1053-1058`). Mais quand deux sauvegardes se croisent (chacune part avant d'avoir reçu l'autre), la dernière arrivée efface l'autre sans avertissement. Le code ne fusionne pas. Atténuation proposée au lot 0.5 (transaction + numéro de révision), vraie correction au lot 2 (fiche 0002), avec tests à l'émulateur.
- **C2 — Perte silencieuse si Firebase refuse une écriture** (trouvée par la relecture indépendante, reproduite en simulation, à confirmer à l'émulateur). Firestore renvoie d'abord un « écho local » de l'écriture : l'appli le prend pour une confirmation et marque la modification comme synchronisée (`firebase-sync.js:1066`). Si le serveur refuse ensuite (règles publiées différentes, membre retiré, document > 1 Mio), l'erreur n'est pas affichée (le `catch` vers `:652` ne voit plus de modification en attente) et l'instantané d'annulation renvoyé par Firestore remplace la modification, `voyage_data` et la copie locale. Lien avec E5 : les règles publiées semblent différentes de celles du dépôt.

**Élevée**
- **E5 — En ligne, la liste des séjours ne se charge pas entièrement** (constaté sur le site publié, compte de Mohamed connecté, 06/12/2026 04:39). La console affiche deux erreurs :
  - `firebase-sync.js:788` « Lecture des séjours associés impossible » : la requête `collectionGroup('members')` filtrée sur `uid` exige un **index (exemption) de groupe de collections** qui n'existe pas dans le projet Firebase. Conséquence : les séjours partagés avec toi (invitations) n'apparaissent pas ;
  - `firebase-sync.js:817` « Lecture des séjours personnels impossible : Missing or insufficient permissions » sur `userTrips/{uid}/trips`. Le `firestore.rules` du dépôt autorise pourtant cette lecture au propriétaire : **les règles publiées dans Firebase ne correspondent probablement pas à celles du dépôt**. Conséquence : les séjours créés après le premier n'apparaissent pas.
  - Correction : exemption d'index à créer par Mohamed dans la console ; règles publiées à comparer avec celles du dépôt, puis à publier **seulement après les tests à l'émulateur du lot 0.5** (garde-fou n° 6, et E6 doit être corrigé avant). Voir `docs/A-ACTIVER-PLUS-TARD.md`, point 0. Le dépôt n'a pas de fichier `firestore.indexes.json` : à ajouter (avec accord) pour versionner l'index.
- **E6 — Une invitation à un séjour ouvre aussi le séjour historique du propriétaire** (relecture indépendante, constaté en lisant les règles, pas encore testé à l'émulateur). `hasValidInvite` (`firestore.rules:15-24`) ne vérifie pas `tripId` ; or c'est elle qui autorise l'ajout d'un membre au séjour historique `userTrips/{owner}/members/{uid}` (`:52-58`). Une personne invitée à n'importe quel séjour du propriétaire peut donc se donner lecture et écriture sur son séjour historique, et cet accès reste si elle est retirée de l'autre séjour. Correction : exiger que l'invitation vise ce séjour-là. À corriger avant toute publication des règles.
- **E7 — L'import d'une copie JSON écrase le séjour partagé en ligne, sans sauvegarde** (relecture indépendante, vérifié dans le code). Le message dit « remplacer le séjour enregistré dans ce navigateur » (`js/app.js:1216`), mais `saveToLocalStorage()` envoie aussi le séjour importé à Firebase (`js/app.js:781`), pour tous les membres. Aucune copie de l'ancien séjour n'est gardée.
- **E1 — Hors connexion, les icônes disparaissent.** Font Awesome vient d'un CDN (`index.html:17`) que le service worker ne met pas en cache (`sw.js:59`). Vérifié en coupant le CDN : les boutons qui n'ont qu'une icône (roue des Réglages, cases à cocher, actions) deviennent des ronds vides. Grave pour une appli de voyage utilisée sans réseau.
- **E2 — Firebase indisponible = appli verrouillée.** `js/firebase-sync.js:1305-1311` : si le SDK ne charge pas, l'écran de connexion reste affiché avec « l'accès reste verrouillé », même si le séjour est déjà dans le navigateur.
- **E3 — Performance mobile.** Lighthouse mobile local : performance **51** (FCP 6,5 s, LCP 10,8 s, TBT 340 ms). Causes : 611 Ko de CSS chargés en chaîne par `@import` (blocage estimé ~3 s), dont ~464 Ko inutilisés ; `app.js` 300 Ko non découpé ; 2,3 Mo de photos JPG en précache du service worker (`journey`, `lisbon`, `tokyo`, `coast`). Valeurs approximatives (CDN coupé), à remesurer en ligne.
- **E4 — Accessibilité.** Lighthouse accessibilité **87** (objectif 95). axe : 7 règles graves ou critiques :
  - mini-calendrier de l'accueil (`#dashboard-mini-calendar`, `role="grid"`) : rôles `grid` / `row` / `gridcell` mal imbriqués, jours hors du mois à 2,18:1 de contraste en clair (2,51:1 en sombre) ;
  - 25 champs sans étiquette liée dans 5 fenêtres : séjour (`#edit-trip-title`, `-start`, `-end`, `-type`, `-group`), vol (15 champs `#vol-*`), transport (`#transport-type`), préparatif (`#check-scope`, `#check-cat`), dépense (`#bud-cat`, `#bud-methode`) ;
  - boutons dont le nom accessible ne reprend pas le texte visible (`label-content-name-mismatch`) : activités de l'accueil, « Détails » annoncé « Ouvrir le budget », lien carte de l'étape, lignes de dépense, bouton « Auto » des Réglages ;
  - `aria-label` sur une `div` sans rôle (`#vol-lookup-results`).

**Moyenne**
- **M1 — Dates sans année ni fuseau.** `programme[].jours` et `activites[].date` sont en texte (« 23 déc. ») ; l'année est devinée par `resolveTripDate()`. Aucun fuseau horaire. Tri entre séjours et séjours de plus d'un an fragiles.
- **M2 — Invitations et e-mail non vérifié.** Les règles comparent l'e-mail de l'invitation à `request.auth.token.email` (`firestore.rules:21`, `:33`, `:114`) sans exiger `email_verified`, et l'appli n'envoie pas d'e-mail de vérification. Quelqu'un qui obtient le lien d'invitation pourrait créer un compte avec l'adresse de l'invité et rejoindre le séjour.
- **M3 — Règles Firestore sans validation des données** (types, tailles, champs autorisés) et **sans tests** à l'émulateur.
- **M4 — Relais de vols ouvert aux scripts.** Le Worker vérifie l'en-tête `Origin` (`flight-api/src/index.js:16`), qu'un script hors navigateur peut inventer ; aucune limite de débit : le quota RapidAPI peut être consommé par n'importe qui.
- **M5 — Proxy tiers `api.allorigins.win`** (`js/app.js:4842`) : les liens Google Maps courts collés par l'utilisateur passent par un service tiers non maîtrisé (vie privée, fiabilité).
- **M6 — Service worker.** Met en cache n'importe quelle réponse, même une erreur 404 ou 500 (`sw.js:68`, `:79`, pas de test `res.ok`). Précache `./js/app.js` alors que la page charge `js/app.js?v=130` : le précache ne sert pas pour ce fichier. Les versions sont incrémentées à la main.
- **M7 — `js/app.js` monolithique** : 5 738 lignes, ~314 déclarations au niveau du module, 70 `innerHTML` (échappement par `esc()` présent mais manuel), un seul séjour en mémoire.
- **M8 — CSS empilé** : 4 fichiers, une trentaine de blocs `:root`, 800 `!important`, 54 styles en ligne dans `index.html`.
- **M11 — Synchronisation bloquée ou faux conflits** (relecture indépendante, reproduit en simulation, à confirmer à l'émulateur) : `localPendingSave` (`firebase-sync.js:980`) n'est jamais remis à zéro, donc après la restauration d'un brouillon, chaque modification d'un autre membre affiche « Deux versions… » ; en saisie rapide, la résolution du `serverTimestamp` peut renvoyer une ancienne version et déclencher un faux conflit. Les simulations des tests actuels n'émettent ni écho local ni annulation, d'où C2 et M11 passés inaperçus.
- **M9 — 9 boîtes natives** `prompt` / `confirm` / `alert` (4 dans `app.js`, 5 dans `firebase-sync.js`), dont la création de séjour (`firebase-sync.js:918`).
- **M10 — Tests fragiles** : ils découpent `app.js` par son texte (un renommage casse un test sans bug).

**Faible**
- **F1 — Fenêtres en `div`.** Les 13 fenêtres sont des `div role="dialog" aria-modal="true"` (le chiffre « 44 » du PDF comptait aussi leurs sous-éléments). Bonne base vérifiée : focus, Échap et Tab fonctionnent. Passer à `<dialog>` apportera le fond inerte natif.
- **F2 — Dépendances externes sans garde-fou** : Font Awesome 6.4.0 sans `integrity` (SRI), SDK Firebase 10.12.2 (ancien), pas de Content-Security-Policy.
- **F3 —** « Taux indisponibles · connexion requise » s'affiche avec une **pastille verte** (couleur de succès pour une erreur) : `js/currency.js` demande bien du rouge, mais `css/epure-force.css:200` force le vert avec `!important`.
- **F4 — SEO** : pas de `meta description` (Lighthouse SEO 90).
- **F5 — Identifiants `Date.now()`** : collision possible si deux personnes ajoutent un élément à la même milliseconde.

**Points forts vérifiés :** échappement HTML systématique (`esc`, `safeUrl`), actions en liste blanche (pas de JS dans le HTML), clé RapidAPI uniquement côté Worker, aucun secret dans le dépôt (la clé `apiKey` Firebase est publique par nature), invitations à jeton aléatoire (`crypto.randomUUID`) et expirantes, démos indépendantes de Firebase, aucun débordement, fenêtres déjà utilisables au clavier, Lighthouse bonnes pratiques 96.

### Décisions prises

- Mémoire du projet dans le dépôt (`CLAUDE.md` + `docs/`), partagée par tous les outils ; `AGENTS.md` pour les agents qui ne lisent pas `CLAUDE.md`.
- Architecture cible **proposée** (pas encore validée) : `docs/decisions/0001-architecture.md` — Vite + TypeScript, migration progressive, puis Vue 3 écran par écran.
- Lot 1 découpé en 6 sous-lots (1a à 1f) dans la feuille de route : il était trop gros pour une seule branche.
- **Nouveau lot 0.5 proposé (correctifs urgents, sans build)** avant le lot 1 : C1 (atténuation), C2, E1, E2, E6, E7 protègent les données des vrais utilisateurs et ne doivent pas attendre des semaines de refonte. Détail dans 0001 et la feuille de route.

### Relecture indépendante

Un sous-agent qui n'avait pas écrit l'audit a vérifié les constats contre le code et relu 0001. Résultat :
- confirmés exacts : 13 fenêtres, 9 boîtes natives, 54 styles en ligne, `setDoc` (`:681`), verrouillage (`:1305-1311`), service worker (`:59`, `:68`, `:79`), Font Awesome (`index.html:17`), absence de `email_verified`, `allorigins` (`:4842`), 180 tests, structure Firestore, tailles des fichiers ;
- corrigés : formulation de C1 (un garde-fou existe), cause de F3, comptages de M8, liste des clés `localStorage` et des champs du séjour dans `CLAUDE.md` ;
- ajoutés : C2, E6, E7, M11 (vérifiés dans le code ; C2 et M11 restent à confirmer à l'émulateur) ;
- architecture : service worker à générer dès 1a (sinon le build casse le hors-ligne), Prettier à ne pas appliquer à `js/` avant 1b (tests textuels), port de dev fixé à 8000 (origines autorisées du Worker), copie des fichiers statiques par Vite, migration 1c robuste aux anciennes versions de l'appli, choix des icônes et de Dexie à reconsidérer. Tout est intégré dans 0001.

### Problèmes rencontrés

- `node --test tests/` ne marche pas avec Node 22 (voir Tests).
- Une branche `lot-0-memoire-audit` existait déjà sans commit (session précédente interrompue) : réutilisée.

### Non vérifié (à faire)

- Synchronisation, invitations, météo et Google Maps en conditions réelles (seuls le chargement de Firebase, le compte, les taux et les icônes ont été vus sur le site publié).
- Règles réellement publiées dans Firebase (seule la console permet de les lire) : à comparer avec `firestore.rules` (E5).
- Lighthouse sur le site en ligne (les valeurs locales sont approximatives).
- Lecteur d'écran réel (VoiceOver), vrais téléphones iPhone / Android, appli installée.
- Contenu réel de Firestore et des `localStorage` des utilisateurs (pour préparer la migration des dates).
- Comportement hors ligne réel du service worker (désactivé pendant l'audit).

### PROCHAINE ÉTAPE

0. **Mohamed (urgent, 0 €) :** point 0 de `docs/A-ACTIVER-PLUS-TARD.md` — créer l'exemption d'index `members.uid` et copier le texte des règles publiées dans la conversation pour comparaison. **Ne pas publier les règles du dépôt** avant le lot 0.5 (E6).
1. **Mohamed** lit `docs/decisions/0001-architecture.md` (section « Questions à valider ») et répond aux 5 questions.
2. Après accord : passer 0001 en « Acceptée », créer la branche `lot-0-5-correctifs` depuis `lot-0-memoire-audit` (ou depuis `main` si Mohamed a fusionné le lot 0), puis commencer par l'étape 1 du lot 0.5 dans `docs/FEUILLE-DE-ROUTE.md` (émulateur Firestore + tests qui reproduisent C2 et E6).
