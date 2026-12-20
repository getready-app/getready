# Tour complet de la phase 1 — liste des défauts

> Fait le 18/12/2026 avec le mode données fictives (`npm run fictif`), par 6 agents testeurs (un par zone de l'appli) et un agent qui a fusionné les doublons et **revérifié lui-même** chaque défaut bloquant ou important. Branche `phase-1-design`, commit `8ebd203`. Le dépôt n'a pas été modifié pendant le tour.

> Méthode : Chrome invisible piloté par script (profil temporaire), 5 tailles (320, 375, 768, 1280, 1920 px de large) en clair et en sombre, clavier, arbre d'accessibilité, console, captures regardées une à une. Les captures des défauts bloquants et importants sont dans `~/Documents/Moi/ProjetBTS/Captures tour phase 1 (18-12-2026)/` (hors du dépôt, ~9 Mo) : les chemins `captures/…` ci-dessous renvoient à ce dossier. Les autres captures étaient temporaires.

## Résumé

Les 6 testeurs ont relevé 155 défauts. Après fusion des doublons, il en reste 106 : 1 bloquant, 38 importants et 67 mineurs. 93 se corrigent en phase 1 (app.js, index.html, CSS, textes) et 13 relèvent de la phase 2 (logique Firebase, à confirmer à l'émulateur). J'ai refait moi-même chaque défaut bloquant ou important, sauf C1 (déjà prouvé à l'émulateur), et 22 mineurs : tous se reproduisent, donc aucun rejet. J'ai passé un défaut en phase 2 (T34, message d'invitation) et un en mineur (largeurs des Réglages). Les 3 plus graves : T1 (bloquant, phase 2) : un compte dont le seul séjour est partagé ou supprimé ne peut pas créer son propre séjour, le bouton ne fait rien. T2 : retirer un participant du budget efface ses paiements sans « Annuler » et fausse les remboursements. T4 : dans une dizaine de fenêtres, « Enregistrer » ne fait rien et ne dit pas quel champ manque. À noter aussi : 5 blocs restent illisibles en mode sombre (T14), le focus clavier se perd après presque chaque action (T18) et beaucoup de boutons font moins de 44 px (T23). Ce qui marche bien : connexion, création de compte, les 4 séjours de Léa, invitations valides, fenêtres de l'appli (Échap, Tab qui reste dans la fenêtre), exports CSV et calendrier, recherche de vol fictive, synchronisation entre deux onglets. Aucune erreur dans la console pendant les parcours normaux, et aucun débordement de 320 à 1920 px sauf l'itinéraire de Montréal sur téléphone (T13). Pas encore fait : axe, Lighthouse, vrais téléphones et vrais lecteurs d'écran. Le dépôt n'a pas été modifié ; mon serveur (port 8017) et mon Chrome sont arrêtés.

- **106 défauts** après fusion de 23 doublons (155 relevés au départ) : **1 bloquant, 38 importants, 67 mineurs**.
- **Phase 1 : 93** (app.js, index.html, CSS, textes) · **phase 2 : 13** (logique Firebase, à confirmer à l'émulateur).
- Par sorte : design 30, fonction 21, texte 21, accessibilité 19, Firebase (phase 2) 13, performance 2.
- Comment lire : **gravité** = bloquant (un parcours ne peut pas aller au bout), important (gêne réelle ou visible partout), mineur. Chaque défaut se corrige avec un test (règle du projet), puis on coche la case.

## Ordre de correction proposé

1. Les défauts **importants de phase 1** (T2 à T33), en commençant par ceux qui touchent les données (T2, T3, T5, T6, T7) puis les formulaires (T4) et l'accessibilité (T14 à T24).
2. Les **mineurs de phase 1**, regroupés par page (une page = un commit).
3. Le design unifié (lot 1d) traitera d'un coup une partie des défauts de couleurs, d'icônes et de tailles (T25, T27, T56, T66…).
4. Les défauts de **phase 2** (T1, T34 à T39, T101 à T106) attendent la phase Firebase : chacun sera d'abord reproduit à l'émulateur.

## Bloquants (1)

### [x] T1 — Impossible de créer son propre séjour quand le séjour ouvert appartient à quelqu'un d'autre ou a été supprimé : le bouton ne fait rien, sans message

- **Corrigé le 19/12/2026** (phase 2) : « Nouveau séjour » crée toujours le séjour dans l'espace de la personne connectée, quel que soit le séjour ouvert ; l'accueil dit quand un séjour partagé n'existe plus.
- **Écran :** Nouveau séjour (barre latérale, menu Ajouter « Un nouveau séjour », Réglages « Créer un autre séjour ») quand le séjour ouvert n'appartient pas à la personne · **sorte :** Firebase (phase 2) · **phase :** 2 · **tailles :** 375x812, 1280x800, clair et sombre
- **Pour le voir :** a) ?fictif-reset=1, connexion jules@exemple.test (son seul séjour partagé a été supprimé), puis « Nouveau séjour » ou Réglages > « Créer un autre séjour ». b) Sami ou Nora, après avoir rejoint la Bretagne par invitation, puis « Nouveau séjour ». c) Léa ouvre « Anniversaire à Marseille (fictif) » (séjour de Yanis), puis « Nouveau séjour ».
- **Constaté :** Aucune fenêtre, aucun message : le séjour ouvert reste le même. Jules, Sami et Nora n'ont donc aucun moyen de créer un séjour à eux. Pour Jules, l'accueil montre en plus un faux séjour « Mon séjour » avec « Pour bien démarrer », et le statut « Le séjour partagé est introuvable. » ne propose rien. Revérifié : chez Jules, aucune fenêtre après « Nouveau séjour » ni après « Créer un autre séjour » (bouton actif), statut inchangé ; chez Léa sur Marseille, aucune fenêtre, titre inchangé.
- **Attendu :** La fenêtre « Nouveau séjour » s'ouvre ; le séjour est créé dans l'espace de la personne, puis ouvert. L'accueil de Jules dit clairement que le séjour partagé n'existe plus.
- **Cause probable :** js/firebase-sync.js:1011 : createPersonalTrip sort sans rien dire si activeOwnerUid !== activeUser.uid. js/app.js:2081-2085 : startNewTrip clique #cloud-create-trip (actif) puis s'arrête.
- **Correction proposée :** Phase 2 : créer le séjour dans userTrips/{uid de la personne}/trips même si le séjour ouvert est partagé ou introuvable, puis l'ouvrir. À confirmer à l'émulateur. En attendant (phase 1, app.js) : un message clair dans startNewTrip plutôt qu'un clic sans effet.
- **Preuve :** Sortie de /private/tmp/claude-501/s/824122392345/scratchpad/tour/regroupement/v1-connexion.mjs (« C1 Nouveau séjour (Jules) {dialog:false…} », « C1 Créer un autre séjour (Jules) {dialog:false, disabled:false} », « AS7 Nouveau séjour depuis Marseille {dialog:false…} ») ; `captures/regroupement__v1-jules-reglages-1280.png` ; `captures/zone-connexion__jules-accueil-375-clair-entier.png` ; `captures/zone-accueil-sejours__cap__nouveau-sejour-depuis-partage-1280.png` ; `captures/zone-partage-sync__s16-sami-nouveau-sejour-1280.png`

## Importants (38)

### [x] T2 — Retirer un participant efface ses paiements et ses parts partout, sans « Annuler », et fausse les remboursements

- **Corrigé le 18/12/2026** : le retrait passe par deleteWithUndo avec le bandeau « Retiré : Nora · 2 dépenses modifiées » (sur 2 lignes si besoin), « Annuler » remet le prénom, les payeurs, les bénéficiaires et les parts, le focus reste sur la liste « Qui participe ? », et « Annuler » ne remet plus rien si un autre séjour est ouvert pendant les 7 s ou si quelqu'un d'autre a modifié les parties à remettre, mais reste possible quand une version du même séjour arrive d'un autre appareil ou onglet sans y toucher (reprise après relecture, pour toutes les suppressions et le calendrier) (tests/budget-people.test.mjs).
- **Écran :** Budget > Qui participe ? · **sorte :** fonction · **phase :** 1 · **tailles :** 320x640, 375x812, 768x1024, 1280x800, 1920x1080
- **Pour le voir :** Léa > Hiver à Montréal > Budget > croix de la puce « Nora » dans « Qui participe ? », puis rajouter « Nora ».
- **Constaté :** Suppression immédiate, sans bandeau « Annuler ». « Appartement au Plateau » (payé par Nora) passe de payeurs [Nora] à [] et de bénéficiaires [Léa, Nora] à [Léa]. Rajouter Nora ne restaure rien. Revérifié : avant {payeurs:[Nora], benef:[Léa,Nora]}, après {payeurs:[], benef:[Léa]}, bandeau masqué, focus sur BODY ; après re-ajout, toujours payeurs [].
- **Attendu :** Règle du projet « Supprimer = bandeau Annuler 7 s » : « Retiré : Nora · Annuler » remet le prénom, les payeurs, les bénéficiaires et les parts. Idéalement, prévenir quand la personne a payé des dépenses.
- **Cause probable :** js/app.js:4393-4413 (removeBudgetPersonAt modifie appData.budget directement, sans deleteWithUndo).
- **Correction proposée :** Passer par deleteWithUndo('Retiré : …', ['budgetPeople', 'budget'], …) pour que « Annuler » restaure tout. Ajouter un test qui retire puis annule.
- **Preuve :** Sortie de /private/tmp/claude-501/s/824122392345/scratchpad/tour/regroupement/v5-budget.mjs (« PB1 avant », « PB1 après retrait », « PB1 après re-ajout ») ; sortie de /private/tmp/claude-501/s/824122392345/scratchpad/tour/zone-preparatifs-budget/fonctions-budget.mjs (remboursements « Nora rembourse Léa 119,19 € » devenus « Sami rembourse Léa 6,89 € · léa rembourse Léa 6,89 € »).

### [x] T3 — Sans taux de change, le total et les remboursements sont faux, sans avertissement

- **Corrigé le 18/12/2026** : sans taux, le budget affiche « Total partiel : 3 dépenses en $CA ne sont pas comptées (taux indisponible). », la carte des avances montre les montants non convertis dans leur devise (« Nora 910,00 $CA ») et remplace les faux virements par « Remboursements à recalculer », la carte Budget de l'accueil dit la même phrase « Total partiel : … » (et « Taux indisponible » dans la case du haut), une dépense enregistrée sans taux garde son ancienne conversion ou reçoit eur: null au lieu de 0 (la version en ligne ne lit eur que si amount manque), et avec les taux rien ne change (tests/budget-rates.test.mjs, tests/dashboard.test.mjs).

- **Écran :** Budget (taux de change indisponibles) · **sorte :** fonction · **phase :** 1 · **tailles :** 375x812, 1280x800
- **Pour le voir :** Bloquer open.er-api.com (navigateur neuf, sans cache des taux), puis Léa > Montréal > Budget.
- **Constaté :** Les dépenses en $CA sont exclues du total et des avances sans le dire. Remboursement affiché « Nora rembourse Léa 390,00 € » au lieu de 106,26 € avec les taux (l'avance de Nora, 910 $CA, est ignorée). Seuls indices : « conversion indisponible » en petit sur chaque ligne et l'en-tête « Taux indisponibles · connexion requise » (pastille restée verte, voir T77). Une dépense en CAD ajoutée dans cet état est enregistrée avec eur: 0. Revérifié avec le même blocage.
- **Attendu :** Pas de faux montant présenté comme sûr (garde-fou « pas de faux zéro ») : « Total partiel : 3 dépenses en $CA ne sont pas comptées », remboursements masqués ou marqués « à recalculer ».
- **Cause probable :** js/app.js:4212-4229 (dépense dont converted === null exclue sans signal) ; js/app.js:4637 et 4643 (eur vaut 0 si le taux manque).
- **Correction proposée :** Compter les dépenses non converties et l'afficher dans le résumé et la carte des avances ; enregistrer eur: null plutôt que 0. Ajouter un test avec des taux absents.
- **Preuve :** Sortie de /private/tmp/claude-501/s/824122392345/scratchpad/tour/regroupement/v6-carnet-partage.mjs (« PB2 sans taux … Nora rembourse Léa390,00 € … state=error ») ; `captures/regroupement__v6-montreal-sans-taux-375.png` ; `captures/zone-preparatifs-budget__mtl-sans-taux-375.png` ; sortie de /private/tmp/claude-501/s/824122392345/scratchpad/tour/zone-preparatifs-budget/sans-taux.mjs (Taxi stocké {currency:CAD, eur:0}).

### [x] T4 — « Enregistrer » ne fait rien quand un champ obligatoire manque, sans aucun message ni champ signalé

- **Corrigé le 18/12/2026** : dans toutes les fenêtres citées, un message sous chaque champ manquant (`reportFieldErrors` dans `js/app.js`, sur la base de `showFieldError` de T5), focus sur le premier, message effacé dès la correction et à la réouverture ; « (obligatoire) » dans les étiquettes et `aria-required`. Une date de séjour laissée incomplète ne vide plus les dates (tests/champs-obligatoires.test.mjs).
- **Écran :** Fenêtres Modifier le séjour, Ajouter une destination, Gérer l'itinéraire (date, activité), modification d'activité sur la page, Préparatif, Dépense, Billet, Vol, Transport, Info utile · **sorte :** fonction · **phase :** 1 · **tailles :** 320x640, 375x812, 768x1024, 1280x800, 1920x1080
- **Pour le voir :** Ouvrir chaque fenêtre et appuyer sur Enregistrer (ou Ajouter, Valider le vol) avec le champ obligatoire vide : nom du séjour vidé (ou retour avant départ, ou une seule date), étape avec seulement « Dinan », activité sans heure, préparatif sans nom, dépense sans nom ou sans montant, billet sans nom, vol sans date ni codes, trajet sans date, info sans titre.
- **Constaté :** La fenêtre reste ouverte, rien n'est enregistré, aucun message, aucun aria-invalid ni role=alert, le focus reste sur le bouton. Rien n'indique non plus quels champs sont obligatoires (l'hébergement d'une étape et l'heure d'une activité le sont sans le dire). Revérifié : Modifier le séjour nom vide (ouverte, 0 alerte, focus « Enregistrer »), étape « Dinan » seule (3 → 3 étapes, 0 alerte), activité sans heure (3 → 3), préparatif vide et dépense vide (ouvertes, 0 alerte), billet vide (2 → 2, 0 alerte).
- **Attendu :** Un message sous le champ manquant (« Indique l'hébergement », « Indique un montant »…), lu par les lecteurs d'écran (aria-invalid, aria-describedby, role=alert), focus sur ce champ, et champs obligatoires signalés dans l'étiquette — comme la fenêtre « Nouveau séjour » de js/dialogs.js (« Ce champ ne peut pas rester vide. »).
- **Cause probable :** Retours silencieux : js/app.js:2244-2263 (saveTripDates), 5303 (saveProgramme), 3475 (addManagedDay), 3505 (addManagedActivity), 3618 et 3656, 2312 (saveChecklist), 4629 (saveBudget), 2799 (saveVol), 3201 (saveTransport), 5191 (saveBillet), 5221 (saveInfo).
- **Correction proposée :** Une petite fonction commune « signaler le champ manquant » (message sous le champ, aria-invalid, focus) appelée à la place de chaque return silencieux ; « (obligatoire) » dans les étiquettes concernées. Un test par formulaire.
- **Preuve :** Sorties de /private/tmp/claude-501/s/824122392345/scratchpad/tour/regroupement/v3-accueil.mjs (AS5), v4-itineraire.mjs (IT2 ×2), v5-budget.mjs (PB7 ×2), v6-carnet-partage.mjs (CA3) ; captures `captures/regroupement__v3-modifier-nom-vide-1280.png`, `captures/regroupement__v4-etape-nom-seul-1280.png`, `captures/zone-itineraire__D2-nom-sans-heure.png`, `captures/zone-carnet__captures__vol-valider-vide-375.png`.

### [x] T5 — Dates et heures illisibles acceptées sans message : journée « abc », étape « abc – demain » ou « 25 – 20 janv. » sans journée, heure « demain »

- **Corrigé le 18/12/2026** : dans Ajouter ou modifier une étape, Ajouter ou modifier une journée et Ajouter ou modifier une activité, une date ou une heure illisible, ou une fin avant le début, n'est plus enregistrée : message sous le champ (« Date non reconnue : écris 24/01 ou 24 janv. », « Heure non reconnue : écris 14:30 », « La fin est avant le début. ») avec bordure rouge, aria-invalid, aria-describedby et role=alert, focus sur le champ, message effacé dès qu'on corrige (« La fin est avant le début. » aussi quand on corrige la date de début) ; « 9h » et « 9 h 30 » sont maintenant lus comme des heures, une ancienne valeur illisible non modifiée est gardée telle quelle et le format enregistré ne change pas (tests/itinerary-dates-heures.test.mjs).

- **Écran :** Ajouter une destination, Gérer l'itinéraire (Ajouter une date, Ajouter l'activité) · **sorte :** fonction · **phase :** 1 · **tailles :** 320x640, 375x812, 768x1024, 1280x800, 1920x1080
- **Pour le voir :** Bretagne > Gérer l'itinéraire : Ajouter une date « abc » ; Ajouter une étape du « abc » au « demain », ou du 25/01 au 20/01 ; activité à l'heure « demain ».
- **Constaté :** Journée « abc » créée (affichée « Jour. 05 » sur la page), étape « abc – demain » ou « 25 – 20 janv. » avec 0 jour, activité « demain » rangée après 17:30 et exportée sans heure. Aucun message. Revérifié : jours de Saint-Malo [17, 18, 19 janv.] → [17, 18, 19 janv., abc].
- **Attendu :** Le champ refuse une date ou une heure illisible, ou une fin avant le début, avec un message en français (« Date non reconnue : écris 24/01 ou 24 janv. »).
- **Cause probable :** js/app.js:142-145 (dateToStoredValue renvoie le texte brut quand la date n'est pas comprise) ; saveProgramme (5299-5303) et addManagedDay (3473-3475) ne vérifient rien ; itineraryDatesBetween (5277-5292) renvoie [] sans le signaler ; heure jamais vérifiée (3504, 3616).
- **Correction proposée :** Vérifier avec parsePickerDate et timeToPickerValue avant d'enregistrer ; message si la date ou l'heure n'est pas comprise, ou si la fin est avant le début.
- **Preuve :** Sortie de /private/tmp/claude-501/s/824122392345/scratchpad/tour/regroupement/v4-itineraire.mjs (« IT3 date abc ») ; `captures/regroupement__v4-jour-abc-1280.png` ; `captures/zone-itineraire__B6-dates-invalides.png` ; `captures/zone-itineraire__C5-modifier-jour.png`.

### [x] T6 — Changer les dates d'une étape ou du séjour ne déplace pas les journées ni les activités, et ne prévient pas

- **Corrigé le 18/12/2026** : rien n'est jamais supprimé ; nouvelles dates d'une étape de même durée → question « Décaler aussi les 2 journées et leurs 2 activités ? » (« Décaler » déplace journées et activités du même nombre de jours, « Garder les journées » les laisse et ajoute les nouvelles, Échap ou le fond ne changent rien et laissent la fenêtre de l'étape ouverte avec la saisie), autre durée → journées gardées, nouvelles ajoutées et message « 1 journée et 1 activité sont hors des nouvelles dates : elles sont gardées, tu peux les déplacer ou les supprimer » ; nouvelles dates du séjour → message après « Modifier le séjour » et compte dans le bandeau du calendrier (« 7 journées hors du séjour · nouvelles dates : 10 – 12 févr. », entier sur 3 lignes au plus sous 400 px), sans rien déplacer ; dans l'itinéraire, chaque journée hors des dates du séjour ou de l'étape est signalée (pastille, note avec « Changer la date » et « Supprimer », qui mettent le focus sur le champ ou sur une journée au lieu de la page, étiquette dans « Gérer l'itinéraire ») ; format enregistré inchangé (tests/itinerary-dates-decalage.test.mjs, tests/dialogs.test.mjs).

- **Écran :** Modifier la destination (Gérer l'itinéraire), Modifier le séjour et calendrier de l'accueil · **sorte :** fonction · **phase :** 1 · **tailles :** 320x640, 375x812, 768x1024, 1280x800, 1920x1080
- **Pour le voir :** a) Bretagne > Gérer l'itinéraire > crayon de Rennes (22–23 janv.) > 28/01 et 29/01 > Enregistrer. b) Passer le séjour Bretagne du 05/02 au 08/02/2027 (Modifier le séjour ou calendrier).
- **Constaté :** a) La carte indique « Rennes 28 – 29 janv. » mais les journées restent le 22 et le 23 avec leurs activités. b) Séjour affiché 5–8 févr., mais « Prochaine journée · Dans 30 jours · dimanche 17 janvier ». Aucun message. Revérifié (a) : dateStart 28 janv., dateEnd 29 janv., jours toujours [22 janv., 23 janv.].
- **Attendu :** Proposer de décaler les journées et les activités du même nombre de jours, ou au moins prévenir (« 7 activités sont hors des dates du séjour »). Rien ne doit être perdu sans prévenir.
- **Cause probable :** js/app.js:5312 (les journées ne sont recalculées que si l'étape n'en avait aucune) ; saveTripDates (js/app.js:2244-2263) et pickCalendarDate (1472-1500) ne regardent pas l'itinéraire.
- **Correction proposée :** Quand les dates changent, décaler journées et activités ou demander quoi faire (askConfirm) ; sinon compter les journées hors dates et l'indiquer. Ajouter un test.
- **Preuve :** Sortie de /private/tmp/claude-501/s/824122392345/scratchpad/tour/regroupement/v4-itineraire.mjs (« IT4 Rennes avant / après ») ; `captures/zone-itineraire__B8-rennes-dates-changees.png` ; `captures/zone-accueil-sejours__cap__carte-perimee-apres-renommage-1280.png`.

### [x] T7 — Sans dates de séjour, « 1er août » devient le 1er août 2026, déjà passé : jours de la semaine faux et export du calendrier dans le passé

- **Corrigé le 18/12/2026** : sans dates de séjour, une date sans année prend sa prochaine occurrence (« 1er août » vu le 18/12/2026 = dimanche 1er août 2027 dans les sélecteurs, la page, l'accueil et l'export .ics), sauf une date passée depuis 30 jours au plus qui reste dans l'année en cours pour qu'un séjour en cours garde ses journées dans l'ordre (marge validée par Mohamed le 18/12), le 29 février prend le prochain 29 février qui existe (29 févr. 2028 vu le 18/12/2026, accepté aussi depuis le sélecteur), et rien d'enregistré ne change (tests/trip-dates.test.mjs, tests/trip-dates-sans-dates.test.mjs, tests/itinerary-dates-heures.test.mjs).

- **Écran :** Itinéraire d'un séjour sans dates (« Idées pour l'été ») · **sorte :** fonction · **phase :** 1 · **tailles :** 320x640, 375x812, 768x1024, 1280x800, 1920x1080
- **Pour le voir :** Léa > « Idées pour l'été (fictif) » > Ajouter une étape Lisbonne du « 1er août » au « 4 août ».
- **Constaté :** Sélecteurs 2026-08-01 → 2026-08-04 alors qu'on est le 18/12/2026 ; la page affiche « Samedi 1 août » (le 1er août 2027 est un dimanche) ; le .ics contient DTSTART:20260801T100000. Revérifié : sélecteurs 2026-08-01 → 2026-08-04.
- **Attendu :** Sans dates de séjour, une date sans année prend la prochaine occurrence à venir (août 2027), ou l'appli demande l'année.
- **Cause probable :** js/app.js:104 (inferTripDate : sans dates de séjour, toujours new Date().getFullYear()).
- **Correction proposée :** Dans inferTripDate sans dates de séjour : l'année en cours si la date est aujourd'hui ou plus tard, sinon l'année suivante (lecture seulement, aucune donnée enregistrée ne change). Ajouter un test.
- **Preuve :** Sortie de /private/tmp/claude-501/s/824122392345/scratchpad/tour/regroupement/v4-itineraire.mjs (« IT16 sélecteurs ») ; `captures/regroupement__v4-idees-lisbonne-1280.png` ; `captures/zone-itineraire__F2-idees-premiere-etape.png`.

### [x] T8 — Après un renommage, un changement de dates ou un import, Mes séjours et « Changer de séjour » gardent l'ancien nom et les anciennes dates

- **Corrigé le 19/12/2026** : la fiche du séjour ouvert suit chaque enregistrement et chaque version reçue (`refreshOpenTripEntry` dans `js/app.js`) : nom, dates, première destination. Rien n'est recopié pendant le chargement d'un autre séjour. `js/firebase-sync.js` pas touché (tests/mes-sejours.test.mjs). Reste : un séjour **non ouvert** modifié par quelqu'un d'autre n'est relu qu'au rechargement.
- **Écran :** Accueil (Mes séjours) et fenêtre « Changer de séjour » · **sorte :** fonction · **phase :** 1 · **tailles :** 320x640, 375x812, 768x1024, 1280x800, 1920x1080
- **Pour le voir :** Léa, Bretagne : Modifier le séjour > nom « Bretagne et Jersey (fictif) » > Enregistrer ; regarder Mes séjours puis ouvrir Changer de séjour.
- **Constaté :** Barre du haut et carte du séjour à jour, mais la carte Mes séjours et la fenêtre gardent « Road trip en Bretagne (fictif) · 17 janv. — 23 janv. 2027 » jusqu'au rechargement. Revérifié : appData.tripTitle = « Bretagne et Jersey (fictif) », carte = « Séjour principal · Road trip en Bretagne (fictif) · 17 janv. — 23 janv. 2027 ».
- **Attendu :** Mêmes nom, dates et destination partout.
- **Cause probable :** js/app.js:1761-1825 (renderDashboardTrips) et 1893-1922 (renderTripSwitcher) n'utilisent que dashboardTripsSnapshot, publié par firebase-sync.js à la connexion ; saveTripDates, pickCalendarDate et importTripBackup ne relancent pas ces rendus.
- **Correction proposée :** Dans app.js, pour le séjour ouvert, prendre titre, dates et destination dans appData et relancer renderDashboardTrips après chaque sauvegarde (sans toucher à firebase-sync.js).
- **Preuve :** Sortie de /private/tmp/claude-501/s/824122392345/scratchpad/tour/regroupement/v3-accueil.mjs (« AS6 après renommage ») ; `captures/regroupement__v3-mes-sejours-apres-renommage-1280.png` ; `captures/zone-accueil-sejours__cap__fenetre-perimee-apres-renommage-1280.png`.

### [x] T9 — Mode d'affichage et animations enregistrés dans le séjour : ils changent avec le séjour ouvert et partent chez les autres membres

- **Corrigé le 19/12/2026** : choix gardé sur l'appareil (`getready_appearance` dans le stockage du navigateur), plus écrit dans le séjour. Au premier démarrage, l'appareil reprend ce qu'il affichait. Les anciennes valeurs restent dans les séjours, sans effet. La photo reste dans le séjour, et « Réinitialiser l'affichage » n'y touche plus (tests/affichage-appareil.test.mjs).
- **Écran :** Réglages > Affichage · **sorte :** fonction · **phase :** 1 · **tailles :** 320x640, 375x812, 768x1024, 1280x800, 1920x1080
- **Pour le voir :** Léa, Bretagne : Réglages > Sombre ; ouvrir Montréal ; revenir à Bretagne.
- **Constaté :** Montréal repasse en clair (aucune préférence), Bretagne redevient sombre. Le choix est écrit dans appData.preferences, donc envoyé avec le séjour à Yanis. Revérifié : « sombre Bretagne : dark pref=dark | Montréal : light pref=aucune | retour Bretagne : dark ».
- **Attendu :** Mode d'affichage et animations propres à l'appareil, indépendants du séjour ouvert.
- **Cause probable :** js/app.js:805-809 (setColorMode) et 822-828 (setMotionPreference) écrivent dans appData.preferences puis saveToLocalStorage → saveToCloud (700-704).
- **Correction proposée :** Garder colorMode et motion dans le localStorage de l'appareil (comme getready_sidebar_collapsed), en lisant l'ancienne valeur du séjour comme repli la première fois ; la photo reste dans le séjour.
- **Preuve :** Sortie de /private/tmp/claude-501/s/824122392345/scratchpad/tour/regroupement/v3-accueil.mjs (« AS8 ») ; sortie de /private/tmp/claude-501/s/824122392345/scratchpad/tour/zone-accueil-sejours/s19.mjs.

### [x] T10 — Éléments masqués qui restent affichés : « Charger le séjour depuis le cloud » visible et sans effet, formulaire de connexion actif pendant la préparation

- **Corrigé le 19/12/2026** : règle générale `[hidden] { display: none !important; }` dans `css/epure-force.css`. Relevé de tous les éléments cachés mais visibles, avec Léa, Sami et Jules : 2 avant, 0 après (tests/elements-masques.test.mjs).
- **Écran :** Réglages > Compte (Sami, Jules, compte neuf) et écran de connexion pendant « Préparation de la connexion sécurisée… » · **sorte :** fonction · **phase :** 1 · **tailles :** 320x640, 375x812, 768x1024, 1280x800, 1920x1080, clair et sombre
- **Pour le voir :** a) ?fictif-reset=1, connexion sami@exemple.test (ou jules, ou un compte neuf), Réglages, toucher « Charger le séjour depuis le cloud ». b) ?fictif-latence=3000, connexion de Sami, regarder l'écran plus de 10 s ; ou retarder firebase-auth.mjs et envoyer le formulaire.
- **Constaté :** a) Le bouton a l'attribut hidden mais display:flex : il est visible, le clic n'ouvre rien et le statut ne change pas. b) Le formulaire a hidden mais display:flex : « Préparation… » s'affiche au-dessus d'un formulaire actif ; un envoi pendant cet état affiche la fausse erreur « Firebase n'est pas joignable pour le moment. », et après la connexion le formulaire reste cliquable plus de 10 s. Revérifié : bouton {hidden:true, display:flex, 285x40}, clic sans fenêtre, statut « Compte prêt · séjour encore local. » inchangé ; formulaire caché par hidden → display flex.
- **Attendu :** Un élément masqué ne s'affiche pas : le bouton n'apparaît que si une version en ligne existe ; pendant la préparation, seul le message d'attente est visible.
- **Cause probable :** css/epure.css:2577-2578 (.cloud-action-button { display: inline-flex }) et css/epure.css:2916 (.auth-gate .cloud-auth-form { display: flex }) : la couche epure l'emporte sur les règles [hidden] de la couche legacy (css/styles.css:1941).
- **Correction proposée :** Une règle générale dans epure.css : [hidden] { display: none !important; } (ou au minimum .cloud-action-button[hidden], .cloud-text-button[hidden], .auth-gate .cloud-auth-form[hidden]). Vérifier ensuite les autres éléments masqués par hidden.
- **Preuve :** Sortie de /private/tmp/claude-501/s/824122392345/scratchpad/tour/regroupement/v1-connexion.mjs (« C4 form hidden -> display flex », « C5 cloud-load-remote », « C5 après clic ») ; `captures/regroupement__v1-sami-reglages-375.png` ; `captures/zone-connexion__prepa-375-clair-bas.png` ; `captures/zone-connexion__latence-apres-connexion-8s-375-clair.png`.

### [x] T11 — Compte sans séjour : « Créer mon premier séjour » relégué tout en bas, sous un faux séjour « Mon séjour » et une note qui renvoie vers Réglages

- **Corrigé le 19/12/2026 (partie phase 1)** : sans séjour, l'accueil ne montre qu'une carte « Prépare ton premier voyage » et son bouton, en haut (`hasNoTrip`, `renderNoTripState`). Des données saisies sur l'appareil gardent l'accueil habituel. Reste en phase 2 : l'offre « Sauvegarder ce séjour » dans Réglages, et le cas de Jules (T1) (tests/compte-sans-sejour.test.mjs).
- **Écran :** Accueil et Réglages d'un compte sans séjour (Sami, compte neuf) · **sorte :** design · **phase :** 1 · **tailles :** 375x812, 1280x800
- **Pour le voir :** ?fictif-reset=1, connexion sami@exemple.test (ou nouveau.compte@exemple.test), regarder l'accueil.
- **Constaté :** L'accueil présente « Mon séjour » avec « Pour bien démarrer » et la note « Une action dans les réglages est nécessaire… », qui mène à « Sauvegarder ce séjour sur Firebase ». « Créer mon premier séjour » n'arrive qu'en bas : deux façons concurrentes de créer. Revérifié : bouton à y=2108 sur une page de 2296 px (375 px), guide affiché, note « Une action dans les réglages… ».
- **Attendu :** Pour un compte sans séjour, l'accueil propose d'abord, en haut, « Créer mon premier séjour », sans faux séjour ni note d'action.
- **Cause probable :** js/app.js:1800 (bloc « Mes séjours » vide placé en fin de page) et renderDashboardSyncNotice (js/app.js:1848-1853), qui traite cet état comme « pending ». L'état « séjour encore local » vient de js/firebase-sync.js:1157-1160 (logique, phase 2).
- **Correction proposée :** Phase 1 (app.js) : quand dashboardTripsSnapshot est vide et complet, état vide « Créer mon premier séjour » en tête de l'accueil, sans guide, carte « Mon séjour » ni note. Phase 2 : revoir l'offre « Sauvegarder ce séjour » pour un compte neuf (à confirmer à l'émulateur).
- **Preuve :** Sortie de /private/tmp/claude-501/s/824122392345/scratchpad/tour/regroupement/v1-connexion.mjs (« C8 accueil ») ; `captures/regroupement__v1-sami-accueil-375.png` ; `captures/zone-connexion__nouveau-accueil-1280-clair.png`.

### [x] T12 — Le lien d'invitation d'un séjour reste affiché quand on ouvre un autre séjour

- **Terminé le 19/12/2026** : le panneau s'intitule « Partager « nom du séjour » » et suit les changements et le renommage (`renderShareTitle`, tests/partage-titre.test.mjs).
- **En partie fait le 18/12/2026** (avec T16) : au changement de séjour, l'adresse, le lien et les messages sont effacés, même si le changement arrive pendant la création du lien. Reste le nom du séjour dans le titre du panneau.
- **Écran :** Réglages > Partager le séjour (Léa propriétaire) · **sorte :** fonction · **phase :** 1 · **tailles :** 375x812
- **Pour le voir :** Léa, Bretagne, Réglages : nora@exemple.test, « Créer un lien d'invitation » ; puis choisir « Hiver à Montréal (fictif) » dans « Séjour ouvert ».
- **Constaté :** Sous Montréal, le panneau garde l'adresse et le lien, qui invite à la Bretagne. Léa peut l'envoyer en pensant inviter à Montréal. Le titre du panneau ne nomme pas le séjour. Revérifié : après le passage à Montréal {resultat visible, email nora@exemple.test, même jeton d'invitation}.
- **Attendu :** Au changement de séjour : champ vidé, lien masqué ; titre « Partager « Hiver à Montréal (fictif) » ».
- **Cause probable :** js/firebase-sync.js:1075-1076 : startTripSync masque #cloud-share-tools mais ne vide jamais #cloud-invite-result, #cloud-invite-link et #cloud-invite-email (remplis par createInvite 1540-1545).
- **Correction proposée :** Vider ces champs et masquer #cloud-invite-result au changement de séjour (affichage seulement, par exemple depuis app.js sur l'événement de changement de séjour) ; nom du séjour dans le titre du panneau. Relancer npm run test:emulator et :eager si firebase-sync.js est touché.
- **Preuve :** Sortie de /private/tmp/claude-501/s/824122392345/scratchpad/tour/regroupement/v6-carnet-partage.mjs (« PS2 lien créé », « PS2 après passage à Montréal ») ; `captures/regroupement__v6-lien-bretagne-sous-montreal-375.png` ; `captures/zone-partage-sync__s15-lien-bretagne-sous-montreal-375.png`.

### [x] T13 — Une étape de 5 jours ou plus rend la page plus large que l'écran : barre d'onglets du bas hors de l'écran, fenêtres coupées

- **Corrigé le 19/12/2026** : `position: relative` sur la carte du jour. Page de 701 px à 375 px avant, 375 px après (tests/rangee-des-jours.test.mjs).
- **Écran :** Itinéraire (rangée des jours) et fenêtres ouvertes depuis cette page, sur téléphone · **sorte :** design · **phase :** 1 · **tailles :** 320x640, 375x812, jusqu'à environ 600 px, clair et sombre
- **Pour le voir :** Léa > « Hiver à Montréal (fictif) » (8 jours) > Itinéraire à 375 px.
- **Constaté :** document.scrollWidth = 700 px pour un écran de 375 (et de 320) ; la zone d'affichage s'élargit, la barre d'onglets du bas sort de l'écran, « Gérer l'itinéraire » s'ouvre décalée. Revérifié : 700 px à 320 et 375, en clair et en sombre ; 768 px sans débordement ; compteur « N activités » en position absolute dans une carte et un rail en position static.
- **Attendu :** La rangée des jours défile dans son cadre ; aucun débordement de 320 à 1920 px.
- **Cause probable :** css/epure.css:4041 (.itinerary-date-activity-count en position:absolute) alors que .itinerary-date-card (epure.css:4026) et .itinerary-date-rail (epure.css:1269) n'ont pas de position : le texte masqué échappe au défilement du rail.
- **Correction proposée :** position: relative sur #page-programme .itinerary-date-card (ou sur le rail) dans epure.css, puis revérifier Montréal à 320 et 375 px.
- **Preuve :** Sortie de /private/tmp/claude-501/s/824122392345/scratchpad/tour/regroupement/v4-itineraire.mjs (« IT1 Montréal 375 / 320 / 768 », « IT1 cause ») ; `captures/regroupement__v4-montreal-itineraire-375.png` ; `captures/zone-itineraire__gerer-montreal-375x812-clair.png`.

### [x] T14 — Mode sombre : des blocs restent clairs et leurs textes deviennent illisibles (contrastes de 1,01 à 2,5:1)

- **Corrigé le 18/12/2026** : les 4 blocs (choix de version, membres, détail d'un vol, Gérer l'itinéraire vide) prennent les couleurs du thème (`css/epure.css`, dernière section), textes des membres à 13 et 15 px, icône recentrée, bouton « Fermer » de Gérer l'itinéraire compris. Aussi : textes des listes vides, « Aller au contenu », heures des trajets, lien du billet, compteur des préparatifs et « Payé », sous 4,5:1. Mesuré dans Chrome à 375 et 1280 px, clair et sombre : aucun texte sous 4,5:1 (3:1 pour les grands titres) sur les écrans parcourus, textes posés sur une photo ou un dégradé non mesurés (tests/contrastes.test.mjs).
- **Écran :** Mode sombre : Réglages > Compte (choix de version), Réglages > Partager (membres), Carnet > Vols (détail d'un vol), Gérer l'itinéraire vide · **sorte :** accessibilité · **phase :** 1 · **tailles :** 320x640 sombre, 375x812 sombre, 768x1024 sombre, 1280x800 sombre, 1920x1080 sombre
- **Pour le voir :** Thème sombre. a) Léa sur un navigateur neuf, Réglages (bloc de choix). b) Bretagne, Réglages > Partager (membres). c) Montréal > Carnet > Vols > déplier ZZ1234. d) « Idées pour l'été » > Gérer l'itinéraire.
- **Constaté :** Revérifié : a) bloc #cloud-sync-choice fond rgb(251,252,253), texte 2,5:1, bouton « Charger le séjour depuis le cloud » 1,06:1. b) lignes des membres fond blanc, adresse 1,09:1, « Retirer » 2,35:1, séparateurs blancs, textes 12,3 et 10,9 px. c) pastilles PNR et sièges fond rgb(242,245,239), valeurs FICTIF-ZZ1 et 24A, 24B à 1,01:1 (invisibles), « Avion fictif » et carte d'escale restées claires. d) titre « Aucune destination pour le moment » rgb(48,71,60) sur rgb(38,38,46) : 1,5:1 ; texte 4,48:1 ; icône verte décentrée.
- **Attendu :** Fonds et textes tirés des jetons du thème (--ep-surface-2, --ep-fill, --ep-ink, --ep-ink-2, --ep-line), contraste ≥ 4,5:1 en clair comme en sombre.
- **Cause probable :** Couleurs claires en dur de l'ancien CSS, jamais redéfinies dans epure.css : css/styles.css:1937 et 1939 (.cloud-sync-choice), 1932-1935, 1921 et 1927 (.cloud-member-row, séparateurs), 1592 et 1598 (.flight-meta-pill, .aircraft-chip, .layover-card), 3762-3765 (.itinerary-editor-empty).
- **Correction proposée :** Dans epure.css, styler ces blocs avec les jetons --ep-* (fond, bordure, encre), textes des membres à 13-15 px ; vérifier chaque bloc en clair et en sombre (capture et mesure de contraste).
- **Preuve :** Sortie de /private/tmp/claude-501/s/824122392345/scratchpad/tour/regroupement/v2-sombre.mjs ; `captures/regroupement__v2-choix-375-sombre.png` ; `captures/regroupement__v2-membres-375-sombre.png` ; `captures/regroupement__v2-vol-detail-375-sombre.png` ; `captures/regroupement__v2-gerer-vide-375-sombre.png`.

### [x] T15 — Message d'erreur de connexion affiché tout en bas, loin du bouton et souvent hors de l'écran ; focus perdu

- **Corrigé le 18/12/2026** : le message est juste sous le bouton principal, en rouge si c'est une erreur, amené à l'écran ; le focus va dans le champ à corriger (adresse ou mot de passe), relié au message par `aria-describedby`. Même place pour les 3 modes et pour la panne de Firebase. Contour violet du champ actif rétabli (une règle CSS plus précise l'annulait). Affichage seulement : les appels à Firebase n'ont pas changé (tests/connexion-message.test.mjs).
- **Écran :** Écran de connexion (3 modes, panne du SDK) · **sorte :** design · **phase :** 1 · **tailles :** 320x640, 375x812, 1280x800
- **Pour le voir :** Se connecter avec lea@exemple.test et un mauvais mot de passe (clic sur « Se connecter » ou Entrée).
- **Constaté :** « Adresse e-mail ou mot de passe incorrect. » s'affiche sous le lien de la démo, en bas de la carte : hors de l'écran dès que la page n'est pas défilée juste comme il faut (1118/812 px chez le testeur). Après le clic, le focus passe sur BODY. Même chose pour « Firebase est indisponible… ». Revérifié : bouton centré à l'écran, message à 767 px pour un écran de 812 (dernière ligne visible), bouton finissant à 460 px, focus BODY.
- **Attendu :** Message juste sous « Se connecter », visible sans défiler, et focus gardé dans le formulaire (champ concerné).
- **Cause probable :** index.html:49 (#auth-gate-status placé après le lien de la démo) ; js/firebase-sync.js:473 désactive le bouton qui a le focus.
- **Correction proposée :** Déplacer #auth-gate-status entre le formulaire et le séparateur « ou » (HTML) ; en cas d'erreur, le faire défiler à l'écran et remettre le focus dans le champ (affichage seulement).
- **Preuve :** Sortie de /private/tmp/claude-501/s/824122392345/scratchpad/tour/regroupement/v1-connexion.mjs (« C2/C3 erreur ») ; `captures/regroupement__v1-err-connexion-375.png` ; `captures/zone-connexion__err-realiste-375-clair.png` ; `captures/zone-connexion__panne-375-clair-p2.png`.

### [x] T16 — Les retours de « Créer un lien », « Copier le lien » et « Retirer » s'écrivent hors de l'écran, dans le panneau Compte

- **Corrigé le 18/12/2026** : les réponses s'affichent sous les boutons du partage et sous la liste des membres (rouge ou vert), plus dans le panneau Compte ; adresse refusée : champ en erreur avec le focus ; « Copié » 2,5 s sur le bouton ; focus sur « Copier le lien » après la création, sur la liste après un retrait. Affichage seulement dans `js/firebase-sync.js` (tests/partage-message.test.mjs).
- **Écran :** Réglages > Partager le séjour · **sorte :** fonction · **phase :** 1 · **tailles :** 375x812, 1280x800
- **Pour le voir :** Léa, Bretagne, Réglages, défiler jusqu'à Partager : « Créer un lien d'invitation » avec le champ vide, une adresse invalide ou sa propre adresse ; « Copier le lien » ; retirer Yanis.
- **Constaté :** Rien ne change près du bouton ; « Saisis une adresse e-mail valide pour l'invitation. », « Lien copié… », « Accès au séjour retiré… » s'écrivent dans le statut du panneau Compte, au-dessus de l'écran. Le champ n'est pas marqué en erreur. Revérifié : message entre -90 et -28 px (hors écran), aria-invalid absent, focus BODY.
- **Attendu :** Message sous le champ ou le bouton (role=status), aria-invalid et aria-describedby sur le champ, « Copié » visible sur le bouton.
- **Cause probable :** js/firebase-sync.js:173 (setStatus n'écrit que dans #cloud-sync-status), appelé par createInvite (1524-1525, 1547, 1550), copyInviteLink (1563, 1567) et removeTripMember (366-368).
- **Correction proposée :** Ajouter une zone <p role=status> dans #cloud-share-tools (HTML de firebase-sync.js) et y écrire les messages du partage ; erreur de saisie près du champ. Textes et HTML seulement, puis npm run test:emulator et :eager.
- **Preuve :** Sortie de /private/tmp/claude-501/s/824122392345/scratchpad/tour/regroupement/v6-carnet-partage.mjs (« PS4 vide ») ; `captures/regroupement__v6-invite-vide-375.png` ; `captures/zone-partage-sync__s3-invite-copie-375-clair.png`.

### [x] T17 — Les messages d'erreur ont le même gris que les messages neutres ou de réussite

- **Corrigé le 19/12/2026** : erreur en rouge, réussite en vert, attente en orange, chacune avec son icône, dans le panneau Compte, la copie de secours, le partage et l'écran de connexion ; les messages neutres restent gris. Boutons de la copie de secours alignés sur le texte. Style seulement (tests/contrastes.test.mjs).
- **Écran :** Écran de connexion, Réglages > Compte (case d'état), Réglages > Copie de secours · **sorte :** accessibilité · **phase :** 1 · **tailles :** 320x640, 375x812, 768x1024, 1280x800, 1920x1080
- **Pour le voir :** Se tromper de mot de passe ; connecté en Jules, Réglages > Compte (« Le séjour partagé est introuvable. ») ; importer outils/donnees-fictives/fichiers/copie-invalide.json dans Copie de secours.
- **Constaté :** Revérifié : « Adresse e-mail ou mot de passe incorrect. » en rgb(99,99,104), exactement comme la description de l'écran ; aucun data-state sur #auth-gate-status. Dans le panneau Compte, error, success et pending ont la même couleur et le même fond gris. Copie de secours : erreur et réussite en rgb(99,99,104), sans icône ; les boutons sont en plus décalés de 55 px par rapport au texte.
- **Attendu :** Une erreur se distingue au premier coup d'œil (couleur de danger et icône), un succès aussi.
- **Cause probable :** js/firebase-sync.js:173-181 (setStatus ne pose data-state que sur #cloud-sync-status) ; css/epure-force.css:371 (!important gris qui écrase css/styles.css:1873-1874) ; css/epure.css:2558 (une seule couleur pour .trip-backup-feedback) ; css/styles.css:2420 (margin-left:55px).
- **Correction proposée :** Copier state dans gateStatus.dataset.state (affichage) ; styler [data-state=error|success|pending] dans epure.css avec --ep-danger et une icône ; limiter epure-force.css:371 à l'état neutre ; margin-left:0 pour .trip-backup-actions.
- **Preuve :** Sortie de /private/tmp/claude-501/s/824122392345/scratchpad/tour/regroupement/v1-connexion.mjs (« C2/C3 erreur » : couleur = couleurDesc, state null) ; `captures/zone-connexion__jules-compte-375-clair-a.png` ; `captures/zone-partage-sync__s12f-ecoute-refusee-reglages-375.png` ; `captures/zone-accueil-sejours__cap__z-import-invalide-1280.png`.

### [x] T18 — Le focus clavier retombe sur la page (BODY) après presque chaque action ; « Annuler » du bandeau est hors d'atteinte en 7 s

- **Corrigé le 19/12/2026** : module `js/focus.js`, branché sur toutes les actions (`dispatchAction`), la fermeture des fenêtres et les mises à jour reçues : le focus revient sur le même élément, la ligne suivante ou le titre. Suppression au clavier : focus sur « Annuler », le bandeau attend ; Tab ou Échap ramènent à la liste. Tab ne sort plus d'une fenêtre. Calendrier : un seul arrêt de Tab, flèches, Début, Fin, Page préc. et Page suiv. Connexion, déconnexion et changement de séjour : focus sur le titre (tests/focus-clavier.test.mjs, et parcours au clavier dans Chrome).
- **En partie fait le 18/12/2026** (reprises T2-T7) : focus sur le champ de date après « Changer la date » ou « Modifier la journée », et sur une journée après « Annuler », « Enregistrer » et « Supprimer » d'une journée ; reste tout le reste, dont « Annuler » du bandeau au clavier pour toutes les suppressions (22 Tab après le retrait d'un participant, relecture interface-R5).

- **Écran :** Gérer l'itinéraire, formulaires de l'itinéraire, Préparatifs, Budget, Carnet, calendrier et Mes séjours de l'accueil, écran de connexion, Réglages (Partager) · **sorte :** accessibilité · **phase :** 1 · **tailles :** 375x812, 1280x800, toutes
- **Pour le voir :** Au clavier : Supprimer une activité dans Gérer l'itinéraire puis Tab ; Espace sur une case de préparatif avec le filtre « À faire » ; modifier une réservation puis Enregistrer ; retirer un participant ; choisir un jour du calendrier ; ouvrir un séjour par sa carte ; se connecter avec une erreur, se déconnecter ; créer un lien d'invitation.
- **Constaté :** Revérifié : après Entrée sur « Supprimer Tour des remparts… », focus BODY, et le Tab suivant va sur « Étape 1 : Saint-Malo… » de la page derrière alors que la fenêtre est ouverte ; après Espace sur une case, focus BODY ; après Enregistrer d'une réservation, focus BODY ; après retrait d'un participant, focus BODY. Les testeurs l'ont vu aussi après « Modifier la journée », la connexion ratée, la déconnexion, « Voir les réglages », la création d'un lien et un retrait de membre ; « Annuler » du bandeau est le 38e arrêt Tab sur 38. Le calendrier a en plus 35 arrêts Tab.
- **Attendu :** Le focus va sur l'élément redessiné équivalent, la ligne suivante, le premier champ du formulaire ouvert ou « Annuler » du bandeau ; le piège de focus des fenêtres tient même après un nouvel affichage ; un seul jour du calendrier atteignable par Tab, flèches pour se déplacer.
- **Cause probable :** Listes réécrites par innerHTML sans replacer le focus : js/app.js:3392-3433 et 3779 (itinéraire), 3870 (renderChecklist), 4200 et 4244 (budget), 2274 (closeModal rend le focus à un bouton détruit), 2387-2399 (deleteWithUndo), 1507-1560 (calendrier), 1810-1823 (Mes séjours), 5694-5705 (piège Tab) ; js/firebase-sync.js:473 et 1528 (bouton désactivé qui a le focus), 401-405, 190-211.
- **Correction proposée :** Après chaque nouvel affichage, remettre le focus sur l'élément de même data-id (ou la ligne suivante) ; dans showUndoToast, focus sur « Annuler » si l'action vient du clavier ; dans le piège, ramener le focus dans la fenêtre s'il en sort ; tabindex itinérant dans le calendrier ; aria-busy plutôt que disabled sur un bouton qui a le focus.
- **Preuve :** Sortie de /private/tmp/claude-501/s/824122392345/scratchpad/tour/regroupement/v8-focus-mineurs.mjs (« IT10 … focus BODY … dans la fenêtre ? false », « PB4 case … BODY », « CA6 … BODY ») et de v5-budget.mjs (« PB1 après retrait … focus BODY ») ; sorties de /private/tmp/claude-501/s/824122392345/scratchpad/tour/zone-preparatifs-budget/a11y-prep.mjs ({total:38, positionAnnuler:38}) et de /private/tmp/claude-501/s/824122392345/scratchpad/tour/zone-accueil-sejours/s9.mjs (TABSTOPS calendrier 35).

### [x] T19 — L'ordre du clavier ne suit pas l'ordre affiché (barre latérale après 59 Tab, convertisseur avant les dépenses, Affichage avant Compte…)

- **Corrigé le 19/12/2026** : le HTML est dans l'ordre affiché (menu, accueil, budget, carnet, réglages, connexion) et les `order` du CSS sont retirés. Menu avant le contenu dès 1080 px, après en dessous (`placeNavigation` dans `js/app.js`). Positions comparées avant et après : identiques, sauf le bas du Budget sur ordinateur (participants et devise à gauche, convertisseur à droite). **Exception gardée** : sous 1200 px, le guide de démarrage d'un nouveau séjour s'affiche avant la carte du séjour mais vient après au clavier (tests/ordre-clavier.test.mjs).
- **Écran :** Accueil et navigation (ordinateur), Budget, Carnet (Réservations, Infos utiles), Réglages, écran de connexion · **sorte :** accessibilité · **phase :** 1 · **tailles :** 320x640, 375x812, 768x1024, 1280x800, 1920x1080
- **Pour le voir :** Partir du haut de chaque page et appuyer sur Tab.
- **Constaté :** Revérifié : à 1280 px il faut 59 Tab pour atteindre la barre latérale, affichée à gauche en premier ; dans Budget, depuis « Ajouter une dépense », Tab va au convertisseur (y=1278), à la devise, aux participants, à l'export (y=1562), puis remonte à la recherche (y=600). Testeurs : Carnet (export CSV avant la recherche, carte Google avant les infos), Réglages (Affichage avant Compte et Partager), connexion (« Créer un compte » avant « Mot de passe oublié ? »).
- **Attendu :** Même ordre au clavier qu'à l'écran (WCAG 2.4.3).
- **Cause probable :** Blocs réordonnés seulement par CSS : index.html:478 (nav après </main>), index.html:252-319 avec css/epure.css:3139-3148 et 3460-3469 (budget), index.html:353-389 avec css/epure.css:3151-3155, 3472-3477, 4203 (carnet), css/epure.css:4370-4375 (réglages), css/epure.css:4301-4304 (connexion).
- **Correction proposée :** Remettre les blocs dans l'ordre affiché dans index.html (et dans le HTML du formulaire de firebase-sync.js:92-96), puis retirer les propriétés order ; vérifier les captures avant et après.
- **Preuve :** Sorties de /private/tmp/claude-501/s/824122392345/scratchpad/tour/regroupement/v3-accueil.mjs (« AS4 Tab avant barre latérale : 59 ») et v5-budget.mjs (« PB3 ordre Tab ») ; sorties de /private/tmp/claude-501/s/824122392345/scratchpad/tour/zone-carnet/s9-clavier.mjs, /private/tmp/claude-501/s/824122392345/scratchpad/tour/zone-partage-sync/s19-ordre.mjs et /private/tmp/claude-501/s/824122392345/scratchpad/tour/zone-connexion/s3-clavier.mjs.

### [x] T20 — Aucun indicateur de focus sur les champs de saisie hors des fenêtres (cause distincte de l'anneau trop pâle déjà noté)

- **Corrigé le 19/12/2026** (champs sans contour : déjà réglé avec T15) : une seule couleur de focus, `--ep-focus`, à 3:1 au moins sur tous les fonds, pour les champs, boutons, liens et lignes ; l'« anneau trop pâle » est réglé aussi. Avant : 105 à 130 éléments sur environ 175 sous 3:1 ; après : aucun (titre posé sur la photo non mesurable, vérifié en image) (tests/contrastes.test.mjs).
- **Écran :** Écran de connexion, Réglages > Compte (sélecteur de séjour), Budget (convertisseur) et autres champs hors fenêtre · **sorte :** accessibilité · **phase :** 1 · **tailles :** 375x812, 1280x800
- **Pour le voir :** Écran de connexion : Tab jusqu'à « Adresse e-mail ».
- **Constaté :** Le champ a :focus-visible mais ne change pas : bordure rgba(60,60,90,.18), sans ombre ni contour, identique au repos. Revérifié : au repos « rgba(60,60,90,0.18) | none | none » et au focus clavier exactement pareil.
- **Attendu :** Bordure violette et anneau --ep-ring sur le champ actif, comme prévu dans epure.css (WCAG 2.4.7).
- **Cause probable :** css/epure.css:3753-3767 : la règle de base (5 :not(), spécificité 0-6-1) bat la règle :focus (2 :not(), 0-4-1) ; seules .modal et .app-dialog sont rattrapées par css/epure-force.css:256.
- **Correction proposée :** Donner à la règle :focus la même liste de :not() que la règle de base, ou mettre les deux sélecteurs dans :where().
- **Preuve :** Sortie de /private/tmp/claude-501/s/824122392345/scratchpad/tour/regroupement/v1-connexion.mjs (« C7 repos », « C7 focus ») ; `captures/regroupement__v1-focus-email-375.png` ; sortie de /private/tmp/claude-501/s/824122392345/scratchpad/tour/zone-connexion/s11c-regles.mjs.

### [x] T21 — Les cartes de vol et de transport ne s'ouvrent pas au clavier : « Modifier ce vol » est inaccessible

- **Corrigé le 19/12/2026** : le titre de la carte est un bouton (`travelCardToggleHtml`), avec `aria-expanded` et un nom qui dit le trajet. Entrée ou Espace ouvre le détail, Tab mène à « Modifier » ; toucher le reste de la carte marche comme avant (tests/cartes-voyage.test.mjs).
- **Écran :** Carnet > Vols (cartes de vol et de transport) · **sorte :** accessibilité · **phase :** 1 · **tailles :** 320x640, 375x812, 768x1024, 1280x800, 1920x1080
- **Pour le voir :** Carnet > Vols, focus sur l'onglet « Vols », puis Tab.
- **Constaté :** La carte est un div cliquable sans tabindex, rôle ni aria-expanded. Tab va de l'onglet à « Supprimer ce vol », puis au vol suivant : au clavier on peut supprimer mais ni déplier le détail ni modifier. Revérifié : {tabindex:null, role:null, expanded:null, kb:false} ; Tab : « Infos utiles » → « Supprimer ce vol » → « Supprimer ce vol » → « Supprimer ce transport » → « Ajouter un vol ou un transport ».
- **Attendu :** En-tête de carte atteignable (bouton avec aria-expanded, ou <details> comme les réservations), ouvert par Entrée ou Espace, donnant accès à « Modifier ».
- **Cause probable :** js/app.js:3001 (renderVols) et 3113 (renderTransports) : actionAttrs('toggleVolExpand' / 'toggleTransportExpand') sur un div, sans data-action-keyboard, tabindex ni role.
- **Correction proposée :** En-tête en <button type=button aria-expanded> (ou <details>) ; mettre à jour aria-expanded dans toggleVolExpand et toggleTransportExpand.
- **Preuve :** Sortie de /private/tmp/claude-501/s/824122392345/scratchpad/tour/regroupement/v6-carnet-partage.mjs (« CA2 carte vol », « CA2 Tab ») ; sortie de /private/tmp/claude-501/s/824122392345/scratchpad/tour/zone-carnet/s3-vols.mjs.

### [x] T22 — Les puces de prénoms n'annoncent pas si elles sont choisies (aria-pressed absent)

- **Corrigé le 19/12/2026** : `aria-pressed` sur chaque puce, et un nom complet (« Payé par Léa », « Partagé avec Yanis ») ; lu dans l'arbre d'accessibilité de Chrome (tests/prenoms-choisis.test.mjs).
- **Écran :** Fenêtre Dépense > « Payé par » et « Partagé entre » · **sorte :** accessibilité · **phase :** 1 · **tailles :** 375x812, 1280x800
- **Pour le voir :** Ouvrir une dépense de Bretagne et lire l'arbre d'accessibilité.
- **Constaté :** Puces lues « Léa, bouton », « Yanis, bouton » deux fois ; la sélection n'est montrée que par la couleur (classe selected). Revérifié dans le code : les deux modèles de puces n'ont pas d'aria-pressed.
- **Attendu :** aria-pressed=true/false sur chaque puce (ou des cases à cocher) et un nom clair hors contexte (« Payé par Léa »).
- **Cause probable :** js/app.js:4426 et 4432.
- **Correction proposée :** aria-pressed sur les deux types de puces et texte caché « Payé par » / « Partagé avec » dans le nom.
- **Preuve :** js/app.js:4426 et 4432 (bouton class=payeur-toggle-chip sans aria-pressed) ; sorties de /private/tmp/claude-501/s/824122392345/scratchpad/tour/zone-preparatifs-budget/fonctions-budget.mjs (aria-pressed=null) et a11y-budget.mjs (button « Léa » ×2, « Yanis » ×2).

### [x] T23 — Nombreuses cibles tactiles sous 44 px (de 20 à 40 px de haut)

- **Corrigé le 19/12/2026** : 44 px au moins jusqu'à 1079 px et sur tout écran tactile (`pointer: coarse`, par exemple un iPad en paysage) ; à la souris, les tailles ne changent pas. Zones mesurées au point près dans Chrome : de 32 à 42 trop petites selon la taille, à 0. « Déjà payé » : toute la ligne coche la case. **Exception** : à 320 px, les jours (37 px) et les flèches (40 px) du calendrier restent moins larges, mais font 44 px de haut (tests/zones-a-toucher.test.mjs).
- **Écran :** Écran de connexion, Réglages (Compte, Partager, Affichage), note de l'accueil, guide « Pour bien démarrer », Gérer l'itinéraire, formulaires de l'itinéraire, Préparatifs, fenêtre Dépense, onglets du Carnet, fenêtre Vol · **sorte :** accessibilité · **phase :** 1 · **tailles :** 320x640, 375x812, 768x1024
- **Pour le voir :** Mesurer les boutons et champs à 375 px (et 768 px pour la tablette).
- **Constaté :** Revérifié dans Réglages à 375 : « Créer un autre séjour » 142×28, « Actualiser » 68×28, « Se déconnecter » 311×40, « Créer un lien d'invitation » 200×40, « Copier le lien » 311×40, champs 42 px. Testeurs : « Retirer » 46×28, « Voir les réglages » 111×20, œil du mot de passe 40×40, boutons du guide 36 px, interrupteur 51×31, boutons des journées de Gérer l'itinéraire 29×30 (32×32 à 768), Fermer 37×37, filtres des préparatifs 36 px, puces de prénoms 34 px, case « Déjà payé » 20×20, onglets du carnet 36 px, « Analyser et préremplir » 21 px, ajout d'étape des préparatifs 40×40.
- **Attendu :** Au moins 44 px de haut sur écran tactile (règle d'AGENTS.md).
- **Cause probable :** Sélecteurs absents de la règle 44 px d'epure.css:2970-2980 ou limités à moins de 600 px : css/epure.css:2582 et 2593 (.cloud-action-button 40 px, .cloud-text-button padding 4px 0), 4300 (œil), 1593-1605 (.prep-filter-btn 32 px), 1742-1752, 3788 (.ep-segmented 36 px), 3224-3226 ; css/styles.css:1311, 3743, 3779, 3726, 3798.
- **Correction proposée :** Étendre la règle min-height: 44px d'epure.css à ces sélecteurs, sans media query (ou jusqu'à 1024 px) ; mettre la case « Déjà payé » dans son étiquette ; rendre toute la ligne de l'interrupteur cliquable.
- **Preuve :** Sortie de /private/tmp/claude-501/s/824122392345/scratchpad/tour/regroupement/v6-carnet-partage.mjs (« Cibles panneau Compte/Partager ») ; sorties de /private/tmp/claude-501/s/824122392345/scratchpad/tour/zone-connexion/s13-cibles.mjs, /private/tmp/claude-501/s/824122392345/scratchpad/tour/zone-itineraire/cibles.mjs et cibles768.mjs, /private/tmp/claude-501/s/824122392345/scratchpad/tour/zone-preparatifs-budget/a11y-prep.mjs et a11y-budget.mjs, /private/tmp/claude-501/s/824122392345/scratchpad/tour/zone-carnet/balayage.json, /private/tmp/claude-501/s/824122392345/scratchpad/tour/zone-partage-sync/s16-divers.mjs.

### [x] T24 — Libellés des onglets du bas écrits en 8,3 px (9,3 px à 768)

- **Corrigé le 19/12/2026** : 11 px sur téléphone et tablette, graisse 500 (600 pour l'onglet ouvert), dans `css/epure-force.css`. Aucun mot coupé à 320 px, hauteur de la barre inchangée (tests/zones-a-toucher.test.mjs).
- **Écran :** Navigation téléphone et tablette : onglets du bas · **sorte :** accessibilité · **phase :** 1 · **tailles :** 320x640, 375x812, 768x1024, clair et sombre
- **Pour le voir :** Téléphone 375 px, regarder la barre d'onglets.
- **Constaté :** Revérifié : Accueil, Itinéraire, Préparatifs, Budget, Carnet en 8,32 px (graisse 650 à 850).
- **Attendu :** Au moins 10,5 à 11 px comme prévu par epure.css, graisse normale.
- **Cause probable :** css/getready-shell.css:876 (.nav-item { font-size:.52rem!important }) bat css/epure.css:379 (10.5px).
- **Correction proposée :** Retirer la ligne 876 de getready-shell.css ou fixer taille et graisse dans epure-force.css.
- **Preuve :** Sortie de /private/tmp/claude-501/s/824122392345/scratchpad/tour/regroupement/v3-accueil.mjs (« AS3 onglets bas ») ; `captures/regroupement__v3-onglets-375.png` ; `captures/zone-accueil-sejours__cap__z-onglets-bas-375.png`.

### [x] T25 — Icônes collées en haut à gauche de leur pastille au lieu d'être centrées

- **Corrigé le 19/12/2026** : `--fa-display: inline-grid` sur toutes les pastilles `<i>` (dernière section de `css/epure.css`, tests/icones-centrees.test.mjs).
- **Écran :** Barre latérale, cartes Mes séjours, Réglages « Réinitialiser l'affichage », fenêtre « Qu'est-ce que tu veux ajouter ? » (vol/transport), état vide de Gérer l'itinéraire · **sorte :** design · **phase :** 1 · **tailles :** 1280x800, 1920x1080, 375x812, 320x640, clair et sombre
- **Pour le voir :** Léa, regarder la barre latérale (≥ 1080 px), les cartes Mes séjours, Réglages > Réinitialiser l'affichage, Carnet > « Ajouter un vol ou un transport ».
- **Constaté :** Revérifié : icône de valise des cartes en display:block, 26×26 px, line-height 12 px, text-align left ; icônes de la barre latérale plus hautes que leur libellé. Même cause pour l'avion et l'itinéraire de la fenêtre de choix (30×30) et l'icône de l'état vide de Gérer l'itinéraire.
- **Attendu :** Icône centrée dans sa pastille et alignée sur son libellé.
- **Cause probable :** Font Awesome chargé hors couche (index.html:19) : .fa-solid { display: var(--fa-display, inline-block) } bat la couche epure (css/epure.css:246-250, 346, 925-934, 2532, 2745).
- **Correction proposée :** Poser --fa-display: inline-grid sur ces icônes dans epure.css (ou display dans epure-force.css), puis vérifier les autres <i> à fond coloré.
- **Preuve :** Sortie de /private/tmp/claude-501/s/824122392345/scratchpad/tour/regroupement/v3-accueil.mjs (« AS1 icônes ») ; `captures/regroupement__v3-sidebar-1280.png` ; `captures/zone-accueil-sejours__cap__z-carte-sejour-375.png` ; `captures/zone-carnet__captures__zoom-choix.png` ; `captures/zone-itineraire__icone-vide-zoom.png`.

### [x] T26 — Menu réduit : logo coupé à gauche et « Get Ready » sur deux lignes sous le bouton « Développer »

- **Corrigé le 19/12/2026** : la marque seule, centrée, et le bouton dessous, aussi à 44 px sur écran tactile (tests/menu-reduit.test.mjs).
- **Écran :** Barre latérale réduite (ordinateur) · **sorte :** design · **phase :** 1 · **tailles :** 1280x800, 1920x1080, clair et sombre
- **Pour le voir :** Ordinateur (≥ 1080 px), « Réduire le menu ».
- **Constaté :** Revérifié : barre de 76 px ; texte « Get Ready » de x=31 à 77 (dépasse la barre) et y=32 à 64, alors que le bouton occupe x=33 à 61, y=22 à 50 : ils se chevauchent ; l'avion est coupé au bord gauche.
- **Attendu :** En menu réduit, la marque seule, centrée, et le bouton sans chevauchement.
- **Cause probable :** css/epure.css:300 (.nav-brand .brand-type { display:inline-block }) bat css/styles.css:3857 ; aucune règle body.sidebar-collapsed .nav-brand dans epure.css.
- **Correction proposée :** body.sidebar-collapsed .nav-brand .brand-type { display:none } et marque centrée dans epure.css ; bouton placé sous la marque.
- **Preuve :** Sortie de /private/tmp/claude-501/s/824122392345/scratchpad/tour/regroupement/v3-accueil.mjs (« AS2 menu réduit ») ; `captures/regroupement__v3-menu-reduit-1280.png`.

### [x] T27 — Restes de l'ancienne palette verte (et pêche, bleu ciel) hors de l'identité violette

- **Corrigé le 19/12/2026** : vert, pêche et bleu-vert remplacés par les couleurs du thème, en clair et en sombre, survol compris (fin de `css/epure.css` et de `css/epure-force.css`, tests/palette.test.mjs). Le vert reste pour les réussites, l'orange pour les alertes.
- **Écran :** Gérer l'itinéraire, formulaires de l'itinéraire, Carnet > détail d'un vol et recherche de vol, Budget > convertisseur (sombre), guide « Pour bien démarrer » · **sorte :** design · **phase :** 1 · **tailles :** 320x640, 375x812, 768x1024, 1280x800, 1920x1080, clair et sombre
- **Pour le voir :** Ouvrir Gérer l'itinéraire, modifier une journée sur la page, déplier un vol, rechercher ZZ1234, ouvrir le convertisseur en sombre, ouvrir « Idées pour l'été ».
- **Constaté :** Revérifié : bouton Fermer de Gérer l'itinéraire fond rgb(241,245,240) et icône rgb(109,124,115) même en sombre ; icône de l'état vide verte rgb(52,124,108) sur rgb(234,243,235) ; heures du vol en vert sarcelle (capture) ; résultat du convertisseur en sombre rgb(143,225,201) ; date du sélecteur « Choisir » en vert. Testeurs : icônes de calendrier vertes, boutons des journées gris-vert, frise du vol et carte d'escale pêche et brun, lien « Ouvrir » bleu ciel en sombre, résultat et message de la recherche de vol verts (en plus du bouton déjà noté), titres du guide vert-gris rgb(52,77,66) en 12,3 px.
- **Attendu :** Couleur réservée aux icônes et à l'accent violet (--ep-accent, --ep-accent-text), neutres du thème ailleurs, en clair et en sombre.
- **Cause probable :** Ancien CSS non remplacé : css/styles.css:1255-1256 (--accent-primary vert sur #page-infos), 1594-1598, 4092, 3726-3727, 3743-3747, 1657, 2342-2343, 2394-2411 (.flight-lookup-*), 4066 (convertisseur), 1309-1311 (guide).
- **Correction proposée :** Dans epure.css, remettre --accent-primary: var(--ep-accent) sur #page-infos et styler ces éléments avec les jetons --ep-* ; corriger en même temps le bouton « Rechercher le vol » déjà noté.
- **Preuve :** Sortie de /private/tmp/claude-501/s/824122392345/scratchpad/tour/regroupement/v2-sombre.mjs (« Fermer », « état vide icône », « convertisseur résultat ») ; `captures/regroupement__v2-vol-detail-375-sombre.png` ; `captures/regroupement__v2-convertisseur-375-sombre.png` ; `captures/zone-itineraire__gerer-bretagne-1280x800-clair.png` ; `captures/zone-carnet__captures__b-vols-1280-clair.png` ; `captures/zone-accueil-sejours__cap__demo-vol-resultat-1280.png` ; `captures/zone-accueil-sejours__cap__accueil-idees-375-clair.png`.

### [x] T28 — Date et heure coupées dans les champs « Choisir » à toutes les largeurs (déjà noté pour le vol vers 400 px, étendu à toutes ces fenêtres)

- **Corrigé le 19/12/2026** : le champ « Choisir » devient un bouton calendrier ou horloge de 44 px ; la valeur se lit en entier dans le champ texte, de 320 à 1920 px (`openNativePicker`, tests/choisir-date-heure.test.mjs).
- **Écran :** Fenêtres Billet, Transport, Vol, Ajouter une destination, Gérer l'itinéraire, modification d'une journée ou d'une activité sur la page · **sorte :** design · **phase :** 1 · **tailles :** 320x640, 375x812, 768x1024, 1280x800, 1920x1080
- **Pour le voir :** Saisir une date et une heure dans une réservation, un trajet, une étape, une journée ou une activité.
- **Constaté :** Revérifié : fenêtre Billet à 375 px, sélecteur de date de 105 px affichant « 20/12/2 » et sélecteur d'heure de 76 px affichant « 15 » ; à 1280 px, 119 et 83 px. Modification d'une journée à 375 px : champ texte « 18 ja » et sélecteur « 18, » en vert. Le libellé « Choisir » décale le sélecteur d'environ 10 px vers le bas.
- **Attendu :** Date et heure lisibles en entier (ou sélecteur réduit à une icône de 44×44 px nommée), aligné sur le champ texte.
- **Cause probable :** Composant .picker-pair / .picker-companion : css/epure.css:2861-2864, css/styles.css:1413-1416 (colonnes de 112/132 px) ; ligne .itinerary-day-edit (js/app.js:3764-3768) avec champ, sélecteur et deux boutons sur une seule ligne.
- **Correction proposée :** Corriger une seule fois le composant avec le défaut déjà noté : sélecteur d'au moins 140 px ou icône seule, passage à la ligne sous 480 px, boutons de .itinerary-day-edit sur une 2e ligne sur téléphone.
- **Preuve :** Sortie de /private/tmp/claude-501/s/824122392345/scratchpad/tour/regroupement/v6-carnet-partage.mjs (« CA20 375 », « CA20 1280 ») ; `captures/regroupement__v6-billet-dates-375.png` ; `captures/regroupement__v6-billet-dates-1280.png` ; `captures/zone-itineraire__jour-inline-375-clair.png` ; `captures/zone-itineraire__ajout-375x812-clair.png`.

### [x] T29 — La corbeille ronde recouvre la date de la carte

- **Corrigé le 19/12/2026** (avec T21) : 8 px entre la date et la corbeille à toutes les tailles, et l'icône de la carte n'est plus écrasée sur petit téléphone (`css/epure-force.css`).
- **Écran :** Carnet > Vols (cartes de vol et de transport) sur téléphone et tablette · **sorte :** design · **phase :** 1 · **tailles :** 320x640, 375x812, 768x1024, clair et sombre
- **Pour le voir :** Carnet > Vols, séjour Montréal, largeur ≤ 1079 px.
- **Constaté :** Revérifié : sur les 3 cartes, la corbeille de 44 px recouvre la pastille de date sur 12×42 px (« 16 DÉC. », « 23 DÉC. »). Pas de chevauchement à 1280 et 1920 px (bouton de 32 px).
- **Attendu :** Date et bouton côte à côte, sans se toucher.
- **Cause probable :** css/epure.css:2979 agrandit .delete-btn-round à 44 px (max-width 1079 px) mais css/styles.css:305-306 ne réserve que padding-right: 40px.
- **Correction proposée :** padding-right: 56px dans le même media query d'epure.css, ou suppression déplacée dans la fenêtre de modification (voir T94).
- **Preuve :** Sortie de /private/tmp/claude-501/s/824122392345/scratchpad/tour/regroupement/v6-carnet-partage.mjs (« CA4 chevauchement ») ; `captures/regroupement__v6-vols-375.png` ; `captures/zone-carnet__captures__zoom-vol-badge.png`.

### [x] T30 — Bouton « Ajouter » de l'étape : le mot déborde du rond de 40 px, on lit « jout »

- **Corrigé le 19/12/2026** (avec T23) : rond de 44 px avec l'icône seule, lu « Ajouter le préparatif ».
- **Écran :** Préparatifs > liste d'une étape (Saint-Malo, Quimper…) · **sorte :** design · **phase :** 1 · **tailles :** 320x640, 375x812, 768x1024, 1280x800, 1920x1080, clair et sombre
- **Pour le voir :** Préparatifs > Mes listes > Saint-Malo, regarder la ligne « Ajouter un préparatif… ».
- **Constaté :** Revérifié : bouton 40×40 px contenant l'icône et le mot « Ajouter » (scrollWidth 43, scrollHeight 45, overflow visible) ; on lit « jout » sous le +. Nom lu « Ajouter une tâche ». Cible de 40 px.
- **Attendu :** Rond avec icône seule et texte réservé aux lecteurs d'écran (ou pastille avec texte), 44 px, nom « Ajouter le préparatif ».
- **Cause probable :** css/epure.css:1742-1752 (rond de 40 px) avec js/app.js:4018 (« <i></i> Ajouter », aria-label « Ajouter une tâche »).
- **Correction proposée :** Mot dans <span class=visually-hidden> (ou pastille min-height 44px) et aria-label corrigé.
- **Preuve :** Sortie de /private/tmp/claude-501/s/824122392345/scratchpad/tour/regroupement/v5-budget.mjs (« PB5 étape ») ; `captures/regroupement__v5-ajout-etape-375.png` ; `captures/zone-preparatifs-budget__zoom-ajout-etape-320-sombre.png`.

### [x] T31 — Sur téléphone, le nom des dépenses, le statut et le payeur sont coupés (jusqu'à « T… v… »)

- **Corrigé le 19/12/2026** : sous 480 px, nom entier, montant à droite (dessous à 320 px), détails sur plusieurs lignes ; plus rien de coupé.
- **Écran :** Budget > liste des dépenses sur téléphone · **sorte :** design · **phase :** 1 · **tailles :** 320x640, 375x812
- **Pour le voir :** Léa > Bretagne > Budget à 320 ou 375 px.
- **Constaté :** Revérifié à 320 px : « Location de voitur… », « Chambre d'hôtes à… », et « Traversée vers Jersey » réduit à « T… v… » (colonne de 17 px) quand le montant porte « conversion indisponible » ; détails « Transport · … » coupés (92/228 px) : ni payé/à payer ni payeur lisibles.
- **Attendu :** Nom et essentiel (payé ou à payer, par qui) lisibles sans ouvrir la fenêtre, de 320 à 430 px.
- **Cause probable :** css/epure.css:3281-3283 (détail en nowrap + ellipsis, montant en flex: none), 3328 (nom sur 2 lignes), 3331 (pastille de 44 px).
- **Correction proposée :** Sous 480 px, montant sous le nom ou à droite de la ligne de détail, détails sur 2 lignes, sans répéter ce que dit déjà la pastille.
- **Preuve :** Sortie de /private/tmp/claude-501/s/824122392345/scratchpad/tour/regroupement/v6-carnet-partage.mjs (« PB6 lignes 320 ») ; `captures/regroupement__v6-budget-liste-320.png` ; `captures/zone-preparatifs-budget__defile-bzh-budget-320-1.png`.

### [x] T32 — Textes techniques et vocabulaire incohérent : « Firebase », « cloud », « règles Firestore », « firestore.rules », « getready-77e40 »

- **Corrigé le 19/12/2026** : plus aucun mot technique à l'écran ; un seul mot, « en ligne » ; le détail reste dans la console (tests/textes-clairs.test.mjs).
- **Écran :** Écran de connexion, Réglages (Compte, Partager), écran d'attente, note de l'accueil · **sorte :** texte · **phase :** 1 · **tailles :** 375x812, 1280x800
- **Pour le voir :** Parcours normaux, puis refus forcés avec getreadyFictif.refuser (écoute d'un séjour, membres, invitations, création de séjour, sauvegarde).
- **Constaté :** Textes visibles : « Firebase refuse l'accès : les règles firestore.rules doivent être publiées sur le projet getready-77e40. », « Impossible de charger les membres. Vérifie les règles Firestore puis actualise. », « Impossible de créer le lien. Vérifie les règles Firestore et réessaie. » (même pour une panne de réseau), « Séjour synchronisé avec Firebase. », « Sauvegarder ce séjour sur Firebase » à côté de « Charger le séjour depuis le cloud », « Enregistrement des modifications dans le cloud… », « Firebase n'est pas joignable… ». À 375 px, « Vérifie ta connexion ; l'accès… » met le « ; » en début de ligne. Revérifié : statut « Séjour synchronisé avec Firebase. » et note « Enregistrement des modifications dans le cloud… » vus à l'écran ; textes présents dans le code.
- **Attendu :** Langage courant et tutoiement, un seul mot (« en ligne ») pour la même chose, et une action possible (« Tu n'as pas accès à ce séjour. Demande à la personne qui l'organise de t'inviter à nouveau. ») ; espace insécable avant « ; ».
- **Cause probable :** js/firebase-sync.js:105-106, 326, 468, 494, 710, 1055, 1213, 1245, 1274, 1316-1317, 1474, 1550-1551, 1635 ; js/app.js:1843.
- **Correction proposée :** Réécrire ces textes (textes seulement) en gardant le détail technique dans console.error ; « Enregistrer ce séjour en ligne » / « Récupérer la version en ligne », « Séjour à jour. ».
- **Preuve :** Sorties de /private/tmp/claude-501/s/824122392345/scratchpad/tour/regroupement/v1-connexion.mjs (« C10 … statut= Séjour synchronisé avec Firebase. ») et v7-invitation-horsligne.mjs (« PS9 note ») ; js/firebase-sync.js:105-106, 326, 1274, 1316, 1551 ; `captures/zone-connexion__attente-erreur-reglages-375-clair-statut.png` ; `captures/zone-partage-sync__s12c-membres-refuses-375.png`.

### [x] T33 — Conflit entre deux personnes : rien ne dit quelle version est la sienne, ni ce qu'on perd

- **Corrigé le 19/12/2026** : le texte dit ce qui est remplacé ou écarté ; boutons « Garder mes changements » et « Prendre la version en ligne ».
- **Écran :** Réglages > Compte (choix « Deux versions du séjour… ») et note de l'accueil · **sorte :** texte · **phase :** 1 · **tailles :** 375x812, 1280x800
- **Pour le voir :** Deux onglets (?fictif-compte=lea et ?fictif-compte=yanis) : chez Yanis, refuser une sauvegarde puis cocher un préparatif ; chez Léa, cocher un autre ; regarder chez Yanis.
- **Constaté :** « Deux versions du séjour sont en attente de ton choix. » et « Une modification locale et une version distante sont en attente. Choisis laquelle conserver. », avec « Sauvegarder ce séjour sur Firebase » et « Charger le séjour depuis le cloud ». L'accueil dit seulement « Une action dans les réglages est nécessaire… ». Revérifié dans le code (js/firebase-sync.js:1264-1265) et à l'écran chez Léa après un retour de réseau (T37).
- **Attendu :** « Le séjour a été modifié ailleurs pendant que tes changements attendaient. » ; boutons « Garder mes changements (remplace la version en ligne) » et « Prendre la version en ligne (tes changements seront écartés) ».
- **Cause probable :** js/firebase-sync.js:105-106, 1264-1265, 1291 ; js/app.js:1851.
- **Correction proposée :** Réécrire les textes et les libellés des deux boutons (textes et HTML seulement).
- **Preuve :** `captures/zone-partage-sync__s11-yanis-deux-versions-reglages-375.png` ; `captures/zone-partage-sync__s11-yanis-deux-versions-accueil-375.png` ; `captures/regroupement__v7-retour-reseau-reglages-375.png`.

### [x] T34 — Le message qui explique l'échec d'une invitation est effacé au bout de 0,6 s : personne ne le voit

- **Corrigé le 20/12/2026** (phase 2) : une fenêtre dit que le lien ne marche pas, propose de changer de compte ; le lien est oublié si la personne reste.
- **Écran :** Lien d'invitation (?invite=…) : invitation expirée, pour une autre adresse, inconnue, refusée, ou « Pas maintenant » · **sorte :** Firebase (phase 2) · **phase :** 2 · **tailles :** 375x812, 1280x800
- **Pour le voir :** ?fictif-reset=1, puis /?fictif-compte=sami&invite=invitation-fictive-expiree (pareil avec invitation-fictive-nora, invitation-inconnue, « Pas maintenant », ou la recette « Missing or insufficient permissions. » du LISEZMOI).
- **Constaté :** Le message défile dans #cloud-sync-status, visible seulement dans Réglages, puis est écrasé. Sami arrive sur l'accueil sans aucune mention de l'invitation ; ?invite reste dans l'adresse et chaque rechargement refait l'essai. Revérifié : 126 ms « Ce lien d'invitation a expiré… », 757 ms « Vérification du séjour en ligne… », 914 ms « Compte prêt · séjour encore local. » ; accueil sans mention, aucune fenêtre. Reclassé en phase 2 : la correction change le déroulé de redeemPendingInvite (fenêtre, nettoyage de l'adresse), pas seulement un texte.
- **Attendu :** Un message qui reste à l'écran (fenêtre showMessage ou bandeau de l'accueil) jusqu'à lecture, avec quoi faire ensuite ; ?invite retiré après un échec définitif.
- **Cause probable :** js/firebase-sync.js:857-860 (redeemPendingInvite écrit l'erreur avec setStatus), puis handleUserState (974-1000) lance startTripSync qui l'écrase (1077).
- **Correction proposée :** Afficher le résultat avec showMessage() de js/dialogs.js et retirer ?invite après un échec définitif ; à traiter avec le défaut déjà noté « Missing or insufficient permissions. ». À confirmer à l'émulateur (test:emulator et :eager).
- **Preuve :** Sortie de /private/tmp/claude-501/s/824122392345/scratchpad/tour/regroupement/v7-invitation-horsligne.mjs (« PS1 statuts », « PS1 accueil ») ; `captures/regroupement__v7-sami-expiree-accueil-375.png` ; `captures/zone-partage-sync__s21-permissions-final-accueil-375.png`.

### [x] T35 — « Sauvegarder ce séjour sur Firebase » recrée sans question le séjour supprimé de Yanis avec un séjour vide

- **Corrigé le 19/12/2026** (phase 2) : un séjour partagé supprimé n'est plus jamais recréé chez la personne qui l'organisait ; l'accueil propose de créer le sien.
- **Écran :** Réglages > Compte (Jules) · **sorte :** Firebase (phase 2) · **phase :** 2 · **tailles :** 375x812
- **Pour le voir :** ?fictif-reset=1, connexion jules@exemple.test, Réglages > « Sauvegarder ce séjour sur Firebase ».
- **Constaté :** Le texte propose « Aucun séjour n'est encore sauvegardé ici. Tu peux envoyer celui de cet appareil. » ; le clic, sans fenêtre de confirmation, écrit « Mon séjour » vide dans userTrips/fictif-yanis/trips/fictif-supprime et affiche « Séjour synchronisé avec Firebase. ». Revérifié : dialogue null, statut « Séjour synchronisé avec Firebase. ».
- **Attendu :** Pour un séjour partagé introuvable, ne jamais proposer de le recréer dans l'espace du propriétaire ; proposer de créer son propre séjour.
- **Cause probable :** js/firebase-sync.js:1155-1160 (choix proposé quel que soit le propriétaire) et 1378-1420 (uploadLocalData sans vérification du propriétaire).
- **Correction proposée :** Masquer « Sauvegarder ce séjour » quand ownerUid !== user.uid et que le séjour est absent. À confirmer à l'émulateur (les règles en ligne refusent peut-être l'écriture).
- **Preuve :** Sortie de /private/tmp/claude-501/s/824122392345/scratchpad/tour/regroupement/v1-connexion.mjs (« C10 … ») ; sortie de /private/tmp/claude-501/s/824122392345/scratchpad/tour/zone-connexion/s8b-jules.mjs (document absent puis créé).

### [x] T36 — Hors connexion, l'accueil affiche « Enregistrement des modifications dans le cloud… » sans fin, puis renvoie vers des Réglages sans action

- **Corrigé le 19/12/2026** (phase 2) : hors connexion, l'accueil dit que les modifications partiront au retour du réseau, sans renvoi vers les Réglages ; nouvel essai automatique.
- **Écran :** Accueil, note de synchronisation, hors connexion · **sorte :** Firebase (phase 2) · **phase :** 2 · **tailles :** 375x812
- **Pour le voir :** Léa, Bretagne : getreadyFictif.horsLigne(true), cocher un préparatif, attendre ; puis recharger, toujours hors connexion.
- **Constaté :** Revérifié : avant rechargement, note « Enregistrement des modifications dans le cloud… » (aria-busy=true), statut « Synchronisation des modifications… », rien ne dit « hors connexion » ; après rechargement, « Une action dans les réglages est nécessaire pour terminer la synchronisation… Voir les réglages », alors que le bouton d'envoi des Réglages est masqué.
- **Attendu :** « Hors connexion : tes modifications sont gardées sur cet appareil et partiront au retour du réseau. », sans renvoi vers les Réglages.
- **Cause probable :** js/firebase-sync.js : schedulePendingSave passe en saving (vers la ligne 688), seul l'événement online est écouté ; l'état hors connexion part comme pending. js/app.js:1849-1852 donne le même texte à tous les pending.
- **Correction proposée :** Un état offline distinct (événement offline, navigator.onLine) et son texte dans app.js ; à relier à E2 et au lot 1f. À confirmer à l'émulateur.
- **Preuve :** Sortie de /private/tmp/claude-501/s/824122392345/scratchpad/tour/regroupement/v7-invitation-horsligne.mjs (« PS9 … ») ; `captures/regroupement__v7-horsligne-accueil-375.png` ; `captures/regroupement__v7-horsligne-recharge-375.png`.

### [x] T37 — Faux « Deux versions… » après une modification hors connexion et un rechargement, alors que personne d'autre n'a rien modifié

- **Corrigé le 19/12/2026** (phase 2) : le point de départ est gardé avec la modification en attente ; après un rechargement, elle part sans question si personne n'a changé la même chose.
- **Précision du 19/12/2026** (vue en vérifiant T8, identique avant et après T8) : arrive **aussi en ligne**, dès qu'on recharge la page avant la fin de l'enregistrement. 4 essais sur 4 avec les données fictives (375 et 1280 px). Rien n'est perdu : la modification reste à l'écran, et « Sauvegarder ce séjour sur Firebase » débloque. À traiter tôt dans la phase 2.
- **Écran :** Réglages > Compte, au retour du réseau · **sorte :** Firebase (phase 2) · **phase :** 2 · **tailles :** 375x812
- **Pour le voir :** Léa seule : horsLigne(true), cocher un préparatif, recharger, puis horsLigne(false).
- **Constaté :** Revérifié : « Hors connexion · séjour affiché depuis cet appareil. » puis, 188 ms après le retour du réseau, « Deux versions du séjour sont en attente de ton choix. ». Garder sa propre modification passe par « Remplacer la version en ligne ? … pour toutes les personnes du séjour ».
- **Attendu :** Si la version en ligne n'a pas changé depuis la dernière synchronisation, la modification part sans question.
- **Cause probable :** js/firebase-sync.js:1258-1265 : lastKnownServerJson n'est gardé qu'en mémoire (commentaire 1247-1252), donc perdu au rechargement.
- **Correction proposée :** Garder l'empreinte de la version de base dans getready_pending_cloud_save_* ; à traiter avec C1 (champ revision). À confirmer à l'émulateur : le cache du faux SDK diffère du vrai.
- **Preuve :** Sortie de /private/tmp/claude-501/s/824122392345/scratchpad/tour/regroupement/v7-invitation-horsligne.mjs (« PS10 statuts au retour du réseau ») ; `captures/regroupement__v7-retour-reseau-reglages-375.png`.

### [x] T38 — (déjà connu : C1) Au retour du réseau de Yanis, la modification de Léa est effacée sans message

- **Corrigé le 19/12/2026** (phase 2) : l'enregistrement relit la version en ligne avant d'écrire ; les changements de chacun sont réunis, et la question est posée si c'est la même chose.
- **Écran :** Synchronisation à deux (Léa et Yanis sur la Bretagne) · **sorte :** Firebase (phase 2) · **phase :** 2 · **tailles :** 375x812
- **Pour le voir :** Deux onglets : Yanis horsLigne(true) coche l'élément 6 ; Léa coche l'élément 8 ; Yanis horsLigne(false).
- **Constaté :** Sur le serveur, l'élément 8 repasse à décoché ; Léa voit sa coche disparaître avec « Séjour synchronisé · les changements des autres membres sont à jour. ». Non relancé ici (parcours à deux onglets) : c'est C1, déjà prouvé par le test à l'émulateur marqué « échec attendu ».
- **Attendu :** Aucun écrasement silencieux : fusion ou question claire.
- **Cause probable :** Chaque sauvegarde réécrit tout le document (setDoc dans enqueueCloudWrite, js/firebase-sync.js vers la ligne 745).
- **Correction proposée :** Transaction et champ revision, comme prévu en phase 2. À confirmer à l'émulateur.
- **Preuve :** Sortie de /private/tmp/claude-501/s/824122392345/scratchpad/tour/zone-partage-sync/s17-c1.mjs (serveur « …7✓ 8✓ » puis « …6✓ 7✓ 8· ») ; NOTES_PROJET.md §7 (C1).

### [x] T39 — (déjà noté) Choix de version face à un séjour vide « Mon séjour », et l'accueil renvoie vers les Réglages

- **Corrigé le 19/12/2026** (accord de Mohamed) : si l'appareil ne contient que le séjour vide d'origine, le séjour en ligne s'ouvre sans question ; sinon la question reste posée.
- **Écran :** Connexion de Léa sur un navigateur neuf (accueil et Réglages) · **sorte :** Firebase (phase 2) · **phase :** 2 · **tailles :** 375x812, 1280x800
- **Pour le voir :** ?fictif-reset=1 puis connexion de Léa (pareil avec ?invite=invitation-inconnue).
- **Constaté :** Confirmé à chaque lancement : titre « Mon séjour », statut « Choisis la version à conserver. », bloc « Un séjour est déjà enregistré ici… » ; il faut cliquer « Charger le séjour depuis le cloud ». Précision : « Mes séjours » marque pourtant la Bretagne « Séjour principal · Séjour ouvert ».
- **Attendu :** Le séjour enregistré s'ouvre directement.
- **Cause probable :** js/firebase-sync.js:1286-1291 (dernière branche de handleTripSnapshot / startTripSync).
- **Correction proposée :** Voir le défaut déjà noté. À confirmer à l'émulateur.
- **Preuve :** `captures/regroupement__v2-choix-375-sombre.png` ; `captures/zone-connexion__lea-neuf-accueil-375-clair-entier.png` ; `captures/zone-partage-sync__s1-reglages-375-clair.png`.

## Mineurs (67)

### [x] T40 — Cartes de Réglages de largeurs différentes (bord droit en escalier)

- **Corrigé le 19/12/2026** : toutes les cartes de Réglages à la même largeur.
- **Écran :** Réglages sur tablette et ordinateur · **sorte :** design · **phase :** 1 · **tailles :** 768x1024, 1280x800, 1920x1080, clair et sombre
- **Pour le voir :** Léa, ouvrir Réglages à 1280 px.
- **Constaté :** Revérifié : Affichage 433 px, Compte 574 px, Partager 565 px, Copie de secours 760 px, toutes alignées à gauche (608 à 655 px pour Compte pendant le choix de version).
- **Attendu :** Une seule largeur pour toutes les cartes (760 px).
- **Cause probable :** css/epure.css:2376 (align-items: start) conservé quand css/epure.css:4370-4371 passe .settings-layout en flex en colonne.
- **Correction proposée :** align-items: stretch dans la section 42 d'epure.css.
- **Preuve :** Sortie de /private/tmp/claude-501/s/824122392345/scratchpad/tour/regroupement/v3-accueil.mjs (« AS9 largeurs ») ; `regroupement/v3-reglages-1280.png` (capture temporaire).

### [x] T41 — La touche Entrée ne valide pas ces formulaires (pas de <form>)

- **Corrigé le 19/12/2026** : Entrée valide les fenêtres, les formulaires de la page Itinéraire, l'invitation et la recherche de vol (`enterButtonFor`).
- **Écran :** Ajouter une destination, Gérer l'itinéraire, formulaires sur la page, Réglages > Partager, fenêtres Préparatif et Dépense · **sorte :** accessibilité · **phase :** 1 · **tailles :** toutes
- **Pour le voir :** Taper un nom puis Entrée dans Ajouter une destination ; Entrée dans le nom d'une activité ; Entrée dans « Inviter une personne par e-mail » ; Entrée dans le montant d'une dépense.
- **Constaté :** Rien ne se passe. Revérifié : Entrée dans « prog-ville », fenêtre toujours ouverte. Les fenêtres de js/dialogs.js acceptent Entrée, celles-ci non.
- **Attendu :** Entrée envoie le formulaire, comme dans les fenêtres de l'appli.
- **Cause probable :** index.html:996-1036, 1051-1078, 1081-1133 (div sans form) ; js/app.js:3426-3428 ; js/firebase-sync.js:108-112.
- **Correction proposée :** Envelopper chaque groupe dans un <form> avec un bouton submit qui appelle l'action (envoi prévenu).
- **Preuve :** Sortie de /private/tmp/claude-501/s/824122392345/scratchpad/tour/regroupement/v4-itineraire.mjs (« IT12 ») ; sorties de /private/tmp/claude-501/s/824122392345/scratchpad/tour/zone-itineraire/scenarioE.mjs, /private/tmp/claude-501/s/824122392345/scratchpad/tour/zone-partage-sync/s18-clavier.mjs et /private/tmp/claude-501/s/824122392345/scratchpad/tour/zone-preparatifs-budget/vide.mjs.

### [x] T42 — Les messages d'export et de partage restent affichés et deviennent faux

- **Corrigé le 19/12/2026** : messages d'export et de partage vidés au changement de séjour et à chaque modification (`clearExportMessages`).
- **Écran :** Itinéraire « Ajouter au calendrier », Carnet > Réservations (export CSV et partage) · **sorte :** fonction · **phase :** 1 · **tailles :** toutes
- **Pour le voir :** Exporter le calendrier de Montréal puis ouvrir Bretagne ou « Idées pour l'été » ; exporter les réservations en CSV puis en supprimer une.
- **Constaté :** Bretagne affiche « 12 éléments exportés dans le calendrier. » avant tout export, « Idées pour l'été » (vide) « 11 éléments exportés… » ; « 3 réservations exportées au format CSV. » reste quand il n'en reste que 2.
- **Attendu :** Messages temporaires, vidés au changement de séjour et quand la liste change.
- **Cause probable :** js/app.js:908-1000 (#calendar-export-status jamais vidé), 1090 et 5003-5040 (#billet-export-status, #billet-share-status).
- **Correction proposée :** Vider ces zones dans renderProgramme et renderBillets, ou après 5 à 7 s.
- **Preuve :** `zone-itineraire/F4-page-vide-apres-suppression.png` (capture temporaire) ; `zone-carnet/captures/billet-supprime-375.png` (capture temporaire) ; sortie de /private/tmp/claude-501/s/824122392345/scratchpad/tour/zone-itineraire/scenarioA.mjs.

### [x] T43 — Texte du bandeau coupé sur téléphone, et formulations différentes de la règle « Supprimé : … »

- **Corrigé le 19/12/2026** : une seule forme, « Supprimé : … », partout.
- **En partie fait le 18/12/2026** (T2 et reprises T2-T7) : texte du bandeau sur 2 lignes, 3 sous 400 px, entier de 320 à 1280 px ; reste à unifier les formulations (« Étape « Dinan » supprimée », « Journée du 19 janv. supprimée »).

- **Écran :** Bandeau du bas (#undo-toast) : suppressions et nouvelles dates du calendrier · **sorte :** texte · **phase :** 1 · **tailles :** 320x640, 375x812
- **Pour le voir :** Toucher deux jours du calendrier à 320 px ; supprimer une étape au nom long, une journée, une activité.
- **Constaté :** Revérifié : à 320 px, « Nouvelles dates : 10 janv. – 14 janv. » dans 166 px pour 227 px de texte, terminé par « … » : on ne lit pas la date de retour. Testeurs : « Étape « Lisbonne (fictif) » supp… » à 375 px ; trois formes (« Étape « Dinan » supprimée », « Journée du 19 janv. supprimée », « Supprimé : « … » »).
- **Attendu :** Texte entier (2 lignes si besoin) et une seule forme, verbe en premier : « Supprimé : … · Annuler ».
- **Cause probable :** css/epure.css:3504 (.undo-toast-message en nowrap + ellipsis) ; js/app.js:3459 et 3565 (messages écrits à la main), deletedLabel (2402) utilisé seulement pour les activités.
- **Correction proposée :** Autoriser 2 lignes dans le bandeau ; utiliser deletedLabel partout (« Supprimé : « Dinan » », « Supprimé : journée du 19 janv. »).
- **Preuve :** Sortie de /private/tmp/claude-501/s/824122392345/scratchpad/tour/regroupement/v9-complements.mjs (« AS27 bandeau 320 ») ; `regroupement/v9-bandeau-dates-320.png` (capture temporaire) ; `zone-itineraire/F4-page-vide-apres-suppression.png` (capture temporaire).

### [x] T44 — Pas de bouton d'ajout dans plusieurs pages ou états vides : le bouton flottant est masqué partout (et la fenêtre « Une info / Un billet » est devenue inatteignable)

- **Corrigé le 19/12/2026** : « Ajouter une réservation » et « Ajouter une info » dans leur onglet ; une phrase quand les infos sont vides. L'étape sans journée est traitée avec T69.
- **Écran :** Carnet > Réservations et Infos utiles, Itinéraire (étape sans journée) · **sorte :** design · **phase :** 1 · **tailles :** toutes
- **Pour le voir :** « Idées pour l'été » : Carnet > Réservations, Infos utiles ; Itinéraire avec une étape sans journée.
- **Constaté :** Vols a son bouton « Ajouter un vol ou un transport », mais Réservations et Infos utiles n'en ont pas (il faut passer par « + » en haut) ; Infos utiles vide n'affiche aucun message ; une étape sans journée montre deux messages vides sans bouton. Revérifié dans le code : la seule ouverture de #modal-choose-info-type est le .btn-add-float masqué (index.html:416).
- **Attendu :** Un bouton tonal « Ajouter une réservation » / « Ajouter une info » dans chaque onglet, et des états vides avec une phrase et une action.
- **Cause probable :** css/epure-force.css:356 (.btn-add-float { display:none !important }) ; js/app.js:4658-4705 (renderInfos sans état vide), 3713 et 3756, 3105.
- **Correction proposée :** Deux boutons .ep-btn-tonal dans index.html (openAddBilletModal, openAddInfoModal) ; état vide pour renderInfos ; un seul état vide avec action pour l'étape sans journée.
- **Preuve :** `zone-carnet/captures/vide-reservations-375.png` (capture temporaire) ; `zone-carnet/captures/vide-infos-375.png` (capture temporaire) ; `zone-itineraire/B6-dates-invalides.png` (capture temporaire).

### [x] T45 — « Séjour principal » sur le séjour ouvert, même partagé par quelqu'un d'autre ; trois mots pour la même chose

- **Corrigé le 19/12/2026** : la carte garde « Créé par toi » ou « Séjour partagé », et dit « Ouvert » ; même mot dans Changer de séjour.
- **Écran :** Accueil > Mes séjours, fenêtre « Changer de séjour » · **sorte :** texte · **phase :** 1 · **tailles :** toutes
- **Pour le voir :** Léa ouvre « Anniversaire à Marseille (fictif) » (séjour de Yanis).
- **Constaté :** La carte dit « Séjour principal » puis « Séjour ouvert », la fenêtre dit « ACTIF » ; rien n'indique que c'est un séjour partagé par Yanis.
- **Attendu :** Un seul mot (« Ouvert ») et l'accès gardé visible (« Séjour partagé »).
- **Cause probable :** js/app.js:1822 (isSelected ? 'SÉJOUR PRINCIPAL') et 1916 (ACTIF).
- **Correction proposée :** Badge « Ouvert » en plus de accessLabel (« Créé par toi » / « Séjour partagé »).
- **Preuve :** `regroupement/v3-menu-reduit-1280.png` (capture temporaire) (carte « Séjour principal ») ; `zone-partage-sync/s7-marseille-accueil-375-sombre.png` (capture temporaire).

### [x] T46 — Le sélecteur est lu « Choisir un séjour » au lieu de son étiquette visible « Séjour ouvert »

- **Corrigé le 19/12/2026** : le nom lu est l'étiquette visible.
- **Écran :** Réglages > Compte, sélecteur « Séjour ouvert » · **sorte :** accessibilité · **phase :** 1 · **tailles :** toutes
- **Pour le voir :** Lire l'arbre d'accessibilité du panneau Compte.
- **Constaté :** aria-label « Choisir un séjour » remplace le <label for> « Séjour ouvert ». Revérifié dans le code.
- **Attendu :** Le nom lu contient le texte visible (WCAG 2.5.3).
- **Cause probable :** js/firebase-sync.js:101.
- **Correction proposée :** Retirer l'aria-label (HTML seulement).
- **Preuve :** js/firebase-sync.js:101 ; sorties de /private/tmp/claude-501/s/824122392345/scratchpad/tour/zone-connexion/s13-cibles.mjs et /private/tmp/claude-501/s/824122392345/scratchpad/tour/zone-partage-sync/s16-divers.mjs.

### [x] T47 — Filigrane d'image générée (étoile à 4 branches) visible sur la photo du Fuji

- **Clos le 19/12/2026 par décision de Mohamed** : la photo du Fuji reste (marque comprise) ; chacun peut la remplacer par la sienne depuis l'écran de connexion ou Réglages.
- **Écran :** Écran de connexion sur ordinateur (≥ 861 px) · **sorte :** design · **phase :** 1 · **tailles :** 1280x800, 1920x1080
- **Pour le voir :** Ouvrir l'écran de connexion à 1920 px.
- **Constaté :** Revérifié : petite étoile translucide en bas à droite de la photo (vers x≈880, y≈925).
- **Attendu :** Photo propre, sans marque.
- **Cause probable :** images/fuji-sakura.webp (marque dans l'image), affichée par css/epure.css:4279-4283.
- **Correction proposée :** Retoucher ou remplacer l'image (même taille, webp), ou recadrer background-position.
- **Preuve :** `regroupement/v8-connexion-1920.png` (capture temporaire) ; `zone-connexion/fuji-coin2.png` (capture temporaire).

### [x] T48 — À 320×640, aucun champ visible sans défiler ; l'exemple du mot de passe est coupé (« 6 caractères minimu »)

- **Corrigé le 19/12/2026** : petit téléphone : photo et avantages masqués, les deux champs sont visibles à l'ouverture à 320×640.
- **Écran :** Écran de connexion sur petit téléphone · **sorte :** design · **phase :** 1 · **tailles :** 320x640, 375x667
- **Pour le voir :** Ouvrir l'écran de connexion à 320×640 et 375×667.
- **Constaté :** Champ e-mail à 668 px pour 640 ; bouton « Se connecter » finit à 838 px pour 667 ; exemple coupé par le bouton œil à 320 px.
- **Attendu :** Champs visibles dès l'ouverture sur téléphone, exemple entier.
- **Cause probable :** css/epure.css:4279-4287 (photo de 148 px) et liste .auth-gate-benefits toujours affichée.
- **Correction proposée :** Sous 400 px : photo plus basse ou masquée, avantages repliés, exemple « 6 caractères min. ».
- **Preuve :** `zone-connexion/g-signin-320-clair-p1.png` (capture temporaire) ; `zone-connexion/panne-320-clair-bas.png` (capture temporaire) ; sortie de /private/tmp/claude-501/s/824122392345/scratchpad/tour/zone-connexion/s12-mesures.mjs.

### [x] T49 — Après la déconnexion, l'écran de connexion se rouvre défilé au milieu, sans son titre

- **Corrigé le 19/12/2026** (avec T18) : l'écran se rouvre en haut, focus sur son titre.
- **Écran :** Écran de connexion après « Se déconnecter » · **sorte :** design · **phase :** 1 · **tailles :** 375x812
- **Pour le voir :** Se connecter après avoir fait défiler jusqu'au bouton, puis Réglages > « Se déconnecter ».
- **Constaté :** Revérifié : scrollTop de #auth-gate à 377 avant la connexion, toujours 377 après la déconnexion.
- **Attendu :** L'écran de connexion s'ouvre en haut.
- **Cause probable :** js/firebase-sync.js:190-211 : setAuthGate('login') ne remet pas gate.scrollTop à 0.
- **Correction proposée :** gate.scrollTop = 0 à la réouverture (affichage seulement).
- **Preuve :** Sortie de /private/tmp/claude-501/s/824122392345/scratchpad/tour/regroupement/v9-complements.mjs (« CX17 ») ; `regroupement/v9-apres-deconnexion-375.png` (capture temporaire).

### [x] T50 — Une fois connecté, l'écran dit encore « Connecte-toi… » et « Préparation de la connexion sécurisée… »

- **Corrigé le 19/12/2026** : « Connexion réussie », « Ouverture de tes séjours… ».
- **Écran :** Écran de connexion pendant le chargement qui suit la connexion · **sorte :** texte · **phase :** 1 · **tailles :** 375x812
- **Pour le voir :** ?fictif-latence=3000, connexion de Sami, regarder 10 s.
- **Constaté :** Seul indice de réussite : « Compte connecté. Préparation du séjour… », tout en bas, hors de l'écran.
- **Attendu :** « Connexion réussie · ouverture de tes séjours… », visible près du haut.
- **Cause probable :** js/firebase-sync.js:206-208 (titre et description de connexion toujours remis) ; ligne 196 cherche #auth-gate-email, absent d'index.html.
- **Correction proposée :** Titre et description propres quand state === 'loading' && user (textes seulement).
- **Preuve :** `zone-connexion/latence-apres-connexion-8s-375-clair.png` (capture temporaire) ; sortie de /private/tmp/claude-501/s/824122392345/scratchpad/tour/zone-connexion/s4-latence-panne.mjs.

### [x] T51 — Textes contradictoires dans le panneau Compte

- **Corrigé le 19/12/2026** : « Ton compte et tes séjours. » ; « Créer un séjour » quand il n'y en a aucun.
- **Écran :** Réglages > Compte · **sorte :** texte · **phase :** 1 · **tailles :** 375x812
- **Pour le voir :** Se connecter avec Sami, Jules ou un compte neuf, Réglages.
- **Constaté :** Sous-titre fixe « Ton séjour est enregistré en ligne automatiquement. » au-dessus de « Compte prêt · séjour encore local. » ou « Le séjour partagé est introuvable. » ; « Créer un autre séjour » pour un compte qui n'en a aucun.
- **Attendu :** Sous-titre neutre (« Ton compte et tes séjours ») et « Créer un séjour » si la liste est vide.
- **Cause probable :** js/firebase-sync.js:82 et 102.
- **Correction proposée :** Changer les textes de createAccountPanel.
- **Preuve :** `zone-connexion/sami-compte-375-clair-a.png` (capture temporaire) ; `zone-connexion/jules-compte-375-clair-a.png` (capture temporaire).

### [x] T52 — La pastille de l'écran d'attente reste fixée dans Réglages et recouvre le titre « Affichage »

- **Corrigé le 19/12/2026** : pastille d'attente masquée dans Réglages, où le panneau Compte le dit déjà.
- **Écran :** Écran d'attente d'un séjour, dans Réglages · **sorte :** design · **phase :** 1 · **tailles :** 375x812
- **Pour le voir :** Recette « erreur » du LISEZMOI, puis Réglages.
- **Constaté :** « Impossible de charger ce séjour pour l'instant. » flotte au-dessus de la barre du bas et cache l'en-tête du panneau Affichage.
- **Attendu :** Dans Réglages, l'information est dans le panneau Compte, ou la pastille ne recouvre rien.
- **Cause probable :** css/epure.css:4616-4622 : seul ::after est masqué pour body[data-page=settings], pas ::before.
- **Correction proposée :** Masquer aussi ::before dans Réglages.
- **Preuve :** `zone-connexion/attente-erreur-reglages-375-clair-statut.png` (capture temporaire).

### [x] T53 — Lien de marque href=# : premier arrêt du clavier, ne mène nulle part

- **Corrigé le 19/12/2026** : la marque de l'écran de connexion n'est plus un lien.
- **Écran :** Écran de connexion · **sorte :** accessibilité · **phase :** 1 · **tailles :** 1280x800
- **Pour le voir :** Tab une fois sur l'écran de connexion, ou cliquer le logo.
- **Constaté :** Premier focus sur « GetReady · Prêt·e à partir ? » ; le clic ajoute seulement « # » à l'adresse.
- **Attendu :** Logo non interactif ou lien utile.
- **Cause probable :** index.html:29.
- **Correction proposée :** Remplacer le <a href=#> par un élément non interactif.
- **Preuve :** Sortie de /private/tmp/claude-501/s/824122392345/scratchpad/tour/zone-connexion/s3-clavier.mjs.

### [x] T54 — La photo choisie est enregistrée même si on clique « Annuler »

- **Corrigé le 19/12/2026** : la photo est enregistrée avec « Enregistrer » seulement (tests/accueil-reglages-details.test.mjs).
- **Écran :** Fenêtre « Modifier le séjour » > photo du séjour · **sorte :** fonction · **phase :** 1 · **tailles :** toutes
- **Pour le voir :** Modifier le séjour > « Tokyo » > Annuler.
- **Constaté :** Revérifié : photo « auto » avant, « tokyo » après Annuler.
- **Attendu :** Annuler ne change rien ; la photo s'applique avec Enregistrer.
- **Cause probable :** js/app.js:785-791 (setTravelBackground enregistre au clic).
- **Correction proposée :** Garder le choix dans la fenêtre et l'enregistrer dans saveTripDates.
- **Preuve :** Sortie de /private/tmp/claude-501/s/824122392345/scratchpad/tour/regroupement/v8-focus-mineurs.mjs (« AS10 ») ; `regroupement/v8-apres-annuler-1280.png` (capture temporaire).

### [x] T55 — La coche de la photo choisie est étirée en barre verticale

- **Corrigé le 19/12/2026** avec T25 : `bottom: auto`.
- **Écran :** Fenêtre « Modifier le séjour » > photo du séjour · **sorte :** design · **phase :** 1 · **tailles :** toutes
- **Pour le voir :** Modifier le séjour, regarder la photo sélectionnée.
- **Constaté :** Revérifié : coche de 15×94 px à 375 px, avec top 6px et bottom 14px fixés tous les deux.
- **Attendu :** Petite pastille ronde en haut à droite.
- **Cause probable :** css/epure.css:2457 (top/right) avec css/styles.css:1763 (bottom:14px).
- **Correction proposée :** bottom:auto et une taille fixe dans epure.css:2457.
- **Preuve :** Sortie de /private/tmp/claude-501/s/824122392345/scratchpad/tour/regroupement/v9-complements.mjs (« AS11 coche ») ; `regroupement/v9-coche-photo-375.png` (capture temporaire).

### [x] T56 — Fenêtre « Changer de séjour » à moitié migrée : cases séparées à coins carrés, « TON ESPACE » et « ACTIF » en capitales de 9 à 10 px

- **Corrigé le 19/12/2026** : liste groupée, 12 px au moins, casse de phrase.
- **Écran :** Fenêtre « Changer de séjour » · **sorte :** design · **phase :** 1 · **tailles :** 375x812, 768x1024, 1280x800, 1920x1080
- **Pour le voir :** Toucher le nom du séjour dans la barre du haut.
- **Constaté :** Lignes séparées par 9 px, bordure 1 px, rayon 0 dans un bloc arrondi ; surtitres en 9,9 et 9,3 px en majuscules.
- **Attendu :** Même liste groupée que « Que veux-tu ajouter ? », casse de phrase, ≥ 12 px.
- **Cause probable :** css/epure.css:2774-2775 mélangé avec css/getready-shell.css:249-261 ; textes index.html:520 et js/app.js:1916.
- **Correction proposée :** Reprendre le style de .quick-add-list ; « Ton espace », « Ouvert ».
- **Preuve :** `zone-accueil-sejours/cap/switcher-375-clair.png` (capture temporaire) ; sortie de /private/tmp/claude-501/s/824122392345/scratchpad/tour/zone-accueil-sejours/s11.mjs.

### [x] T57 — Anneau de focus clavier coupé sur les côtés dans les listes groupées

- **Corrigé le 19/12/2026** (avec T20) : contour dessiné à l'intérieur des lignes, et place laissée autour des rangées qui défilent.
- **Écran :** Fenêtres « Changer de séjour » et « Que veux-tu ajouter ? » · **sorte :** accessibilité · **phase :** 1 · **tailles :** 768x1024, 1280x800, 375x812 sombre
- **Pour le voir :** Ouvrir une des deux fenêtres au clavier, Tab sur une ligne.
- **Constaté :** Seules deux barres violettes au-dessus et au-dessous de la ligne sont visibles.
- **Attendu :** Anneau complet autour de la ligne active.
- **Cause probable :** overflow:hidden sur #trip-switcher-list (css/epure.css:2774) et .quick-add-list (3073) avec un contour extérieur.
- **Correction proposée :** Anneau intérieur (outline-offset négatif ou box-shadow inset).
- **Preuve :** `zone-accueil-sejours/cap/z-switcher-liste-focus-1280.png` (capture temporaire) ; `zone-accueil-sejours/cap/menu-ajouter-1280-clair.png` (capture temporaire).

### [x] T58 — Espace sur la carte du séjour ouvre la fenêtre et fait aussi défiler la page

- **Corrigé le 19/12/2026** : Espace ouvre la fenêtre sans faire défiler la page.
- **Écran :** Accueil > carte du séjour · **sorte :** accessibilité · **phase :** 1 · **tailles :** 1280x800
- **Pour le voir :** Focus sur la carte du séjour (role=button), Espace.
- **Constaté :** « Modifier le séjour » s'ouvre et la page défile de 0 à 760 px derrière.
- **Attendu :** Pas de défilement.
- **Cause probable :** js/app.js:5681-5684 (data-action-keyboard sans preventDefault).
- **Correction proposée :** event.preventDefault() pour Espace, ou vrai <button>.
- **Preuve :** Sortie de /private/tmp/claude-501/s/824122392345/scratchpad/tour/zone-accueil-sejours/s23.mjs.

### [x] T59 — Après rechargement en menu réduit, le bouton s'appelle toujours « Réduire le menu »

- **Corrigé le 19/12/2026** avec T26 : `labelSidebarButton()`, au clic et au démarrage.
- **Écran :** Navigation : bouton « Réduire le menu » · **sorte :** accessibilité · **phase :** 1 · **tailles :** 1280x800
- **Pour le voir :** Réduire le menu, recharger.
- **Constaté :** Revérifié : menu réduit, aria-expanded=false, aria-label « Réduire le menu ».
- **Attendu :** « Développer le menu ».
- **Cause probable :** js/app.js:744-746 (applyAppearancePreferences ne met à jour que aria-expanded).
- **Correction proposée :** Mettre aussi aria-label dans applyAppearancePreferences.
- **Preuve :** Sortie de /private/tmp/claude-501/s/824122392345/scratchpad/tour/regroupement/v3-accueil.mjs (« AS17 après rechargement true false Réduire le menu »).

### [x] T60 — « Ouvrir le séjour→ » : flèche collée au texte et trait de séparation partiel

- **Corrigé le 19/12/2026** : espace avant la flèche, plus de trait partiel.
- **Écran :** Accueil > cartes Mes séjours · **sorte :** design · **phase :** 1 · **tailles :** 320x640, 375x812, 1280x800, 1920x1080
- **Pour le voir :** Regarder une carte non ouverte de Mes séjours.
- **Constaté :** La flèche touche « séjour » ; un trait gris court s'arrête à la largeur du texte (visible aussi sur la capture de revérification).
- **Attendu :** Espace avant la flèche ; trait sur toute la largeur ou aucun.
- **Cause probable :** css/styles.css:3812 encore appliqué avec align-items:flex-start de la carte (css/epure.css:907-910).
- **Correction proposée :** .dashboard-trip-card-open { display:inline-flex; gap:6px; border-top:0 } dans epure.css.
- **Preuve :** `regroupement/v3-menu-reduit-1280.png` (capture temporaire) ; `zone-accueil-sejours/cap/z-carte-sejour-375.png` (capture temporaire).

### [x] T61 — Titre « Prochaine journée » au-dessus de la carte « Aujourd'hui »

- **Corrigé le 19/12/2026** : « Aujourd'hui » quand la carte montre le jour même.
- **Écran :** Accueil > À venir (Montréal, séjour en cours) · **sorte :** texte · **phase :** 1 · **tailles :** 375x812, 1280x800
- **Pour le voir :** Ouvrir « Hiver à Montréal (fictif) ».
- **Constaté :** « Prochaine journée » au-dessus de « Aujourd'hui · vendredi 18 décembre ».
- **Attendu :** « Aujourd'hui » quand la carte montre le jour même.
- **Cause probable :** js/app.js:1684.
- **Correction proposée :** Comparer la date de la carte à aujourd'hui.
- **Preuve :** `zone-accueil-sejours/cap/accueil-montreal-1280-s0.png` (capture temporaire).

### [x] T62 — Ancien nom « Cap Commun » visible dans le nom du fichier et le message d'erreur d'import

- **Corrigé le 19/12/2026** : fichier « …-getready.json » et message mis à jour ; les anciennes copies restent lisibles.
- **Écran :** Réglages > Copie de secours · **sorte :** texte · **phase :** 1 · **tailles :** toutes
- **Pour le voir :** Télécharger une copie ; importer copie-invalide.json.
- **Constaté :** Fichier « …-cap-commun.json » ; « Ce fichier ne ressemble pas à une sauvegarde Cap Commun valide. ». Revérifié dans le code.
- **Attendu :** « …-getready.json », « …une copie GetReady valide ».
- **Cause probable :** js/app.js:1111 et 1133.
- **Correction proposée :** Changer les deux textes ; garder le format interne cap-commun-backup pour relire les anciennes copies.
- **Preuve :** js/app.js:1111 et 1133 ; `zone-accueil-sejours/cap/z-import-invalide-1280.png` (capture temporaire).

### [x] T63 — Interrupteur Animations éteint : le texte dit toujours « Activées… »

- **Corrigé le 19/12/2026** (avec T9) : « Réduites sur cet appareil. » quand il est éteint.
- **Écran :** Réglages > Affichage · **sorte :** texte · **phase :** 1 · **tailles :** toutes
- **Pour le voir :** Éteindre Animations.
- **Constaté :** « Activées, elles suivent le réglage de ton appareil. » reste, et sert de description à l'interrupteur.
- **Attendu :** « Réduites sur cet appareil » quand il est éteint.
- **Cause probable :** index.html:435 ; js/app.js:781-783.
- **Correction proposée :** Mettre à jour #settings-motion-hint dans applyAppearancePreferences.
- **Preuve :** Sortie de /private/tmp/claude-501/s/824122392345/scratchpad/tour/zone-accueil-sejours/s19.mjs.

### [x] T64 — « Réinitialiser l'affichage » en rouge danger pour une action sans risque

- **Corrigé le 19/12/2026** (avec T9) : encre normale et pastille violette.
- **Écran :** Réglages > Affichage · **sorte :** design · **phase :** 1 · **tailles :** toutes
- **Pour le voir :** Ouvrir Réglages.
- **Constaté :** Libellé rgb(201,48,44) et pastille rose ; l'action remet seulement Auto et les animations.
- **Attendu :** Encre normale ou accent violet ; rouge réservé à supprimer et remplacer.
- **Cause probable :** css/epure.css:2534.
- **Correction proposée :** Couleur --ep-ink ou --ep-accent-text.
- **Preuve :** `zone-accueil-sejours/cap/z-reset-1280.png` (capture temporaire).

### [x] T65 — Séjour d'un seul jour affiché « 12 janv. – 12 janv. »

- **Corrigé le 19/12/2026** : une seule date pour un séjour d'un jour (`tripRangeLabel`).
- **Écran :** Accueil : calendrier, barre du haut, carte du séjour · **sorte :** texte · **phase :** 1 · **tailles :** toutes
- **Pour le voir :** Toucher deux fois le même jour du calendrier.
- **Constaté :** Calendrier « 12 janv. – 12 janv. », barre et carte « 12 janv. — 12 janv. 2027 » (le bandeau dit bien « 12 janv. »).
- **Attendu :** « 12 janv. 2027 ».
- **Cause probable :** js/app.js:1529-1531 et 1562-1570 (le bandeau le gère, 1494).
- **Correction proposée :** Même règle que le bandeau.
- **Preuve :** Sortie de /private/tmp/claude-501/s/824122392345/scratchpad/tour/zone-accueil-sejours/s9.mjs (« MEME JOUR »).

### [x] T66 — Fond sombre en deux teintes : accueil #0B0B0F, bords et autres pages #111923 bleuté

- **Corrigé le 19/12/2026** avec T11 : `--ep-bg` partout, dans `css/epure-force.css`.
- **Écran :** Toutes les pages en mode sombre · **sorte :** design · **phase :** 1 · **tailles :** 375x812 sombre, 1280x800 sombre, 1920x1080 sombre
- **Pour le voir :** Mode sombre, accueil à 1920 px, puis Réglages.
- **Constaté :** Revérifié dans Réglages : body, main et page en rgb(17,25,35) alors que la couleur de thème annoncée est #0B0B0F.
- **Attendu :** Un seul fond sombre (--ep-bg).
- **Cause probable :** css/styles.css:5093 (fond #111923 !important).
- **Correction proposée :** Fond var(--ep-bg) !important dans epure-force.css, ou suppression de la règle ancienne.
- **Preuve :** Sortie de /private/tmp/claude-501/s/824122392345/scratchpad/tour/regroupement/v2-sombre.mjs (« fond réglages ») ; `zone-accueil-sejours/cap/accueil-bretagne-1920-sombre.png` (capture temporaire).

### [x] T67 — Légende du budget coupée à 320 px (« Héberge… »)

- **Corrigé le 19/12/2026** : libellés entiers ; à 320 px, la légende passe sous le graphique.
- **Écran :** Accueil > carte Budget · **sorte :** texte · **phase :** 1 · **tailles :** 320x640
- **Pour le voir :** Accueil à 320 px (Bretagne ou démo), carte Budget.
- **Constaté :** « Hébergement » coupé avec « … ».
- **Attendu :** Libellé entier.
- **Cause probable :** css/epure.css:4514.
- **Correction proposée :** Sous 360 px : donut plus petit ou légende dessous, sans ellipsis.
- **Preuve :** `zone-accueil-sejours/cap/demo-accueil-320-clair-p1.png` (capture temporaire).

### [x] T68 — Avertissement console à chaque chargement : balise apple-mobile-web-app-capable dépréciée

- **Corrigé le 19/12/2026** : balise `mobile-web-app-capable` ajoutée.
- **Écran :** Chargement de toutes les pages · **sorte :** fonction · **phase :** 1 · **tailles :** toutes
- **Pour le voir :** Ouvrir une page et lire la console.
- **Constaté :** Revérifié : 2 avertissements « …apple-mobile-web-app-capable… is deprecated » pour 2 chargements (avertissement, pas erreur).
- **Attendu :** Console propre.
- **Cause probable :** index.html:8.
- **Correction proposée :** Ajouter <meta name=mobile-web-app-capable content=yes> (garder l'ancienne pour iOS).
- **Preuve :** Sortie de /private/tmp/claude-501/s/824122392345/scratchpad/tour/regroupement/v8-focus-mineurs.mjs (« AS33 console 2 »).

### [x] T69 — Supprimer la dernière journée d'une étape la fait revenir aussitôt, vide

- **Corrigé le 19/12/2026** : une journée supprimée ne revient plus ; l'étape sans journée propose « Ajouter une journée » (fin de T44).
- **Écran :** Gérer l'itinéraire > Journées (Supprimer) · **sorte :** fonction · **phase :** 1 · **tailles :** toutes
- **Pour le voir :** Bretagne, Gérer l'itinéraire, Quimper : supprimer le 20 janv. puis le 21 janv.
- **Constaté :** Revérifié : jours [20 janv., 21 janv.] avant, toujours [20 janv., 21 janv.] après deux suppressions, alors que le bandeau dit « Journée du 21 janv. supprimée » ; les activités sont effacées.
- **Attendu :** La journée disparaît ; si une étape doit garder une journée, un message l'explique.
- **Cause probable :** js/app.js:3684-3690 (renderDestinationDayBar recrée les journées à l'affichage et enregistre).
- **Correction proposée :** Créer les journées seulement à la création de l'étape (saveProgramme).
- **Preuve :** Sortie de /private/tmp/claude-501/s/824122392345/scratchpad/tour/regroupement/v8-focus-mineurs.mjs (« IT5 ») ; `zone-itineraire/C9-quimper-dernier-jour.png` (capture temporaire).

### [x] T70 — Champs « Activité » et « Lien Maps » nommés seulement par leur exemple

- **Corrigé le 19/12/2026** : le champ du lien a un nom lu.
- **Écran :** Itinéraire > formulaire « modifier une activité » · **sorte :** accessibilité · **phase :** 1 · **tailles :** toutes
- **Pour le voir :** Gérer l'itinéraire > crayon d'une activité.
- **Constaté :** edit-act-texte-N et edit-act-lien-N n'ont ni label ni aria-label, seulement un placeholder.
- **Attendu :** aria-label ou étiquette visible (« Nom de l'activité », « Lien Maps facultatif »).
- **Cause probable :** js/app.js:3729-3730.
- **Correction proposée :** Ajouter les deux aria-label.
- **Preuve :** Sortie de /private/tmp/claude-501/s/824122392345/scratchpad/tour/zone-itineraire/scenarioD.mjs (D6).

### [x] T71 — Vocabulaire mélangé (étape, destination, ville, itinéraire), exemples écrits de trois façons, émoji ⚠️ et style en ligne

- **Corrigé le 19/12/2026** : « étape » partout ; « Ex. : » partout, formulaires du carnet compris ; plus d'émoji ni de style en ligne ; « 1er août ».
- **Écran :** Toute la zone Itinéraire · **sorte :** texte · **phase :** 1 · **tailles :** toutes
- **Pour le voir :** Lire l'état vide, Gérer l'itinéraire, la fenêtre d'ajout.
- **Constaté :** « Ajouter ma première ville », « Ajouter une destination », « Ajouter une étape », « Ajouter un itinéraire », « Choisis une ville » ; « Ex : », « Ex. : », « (ex: …) » ; ⚠️ et style en ligne (index.html:1029) ; « Samedi 1 août » au lieu de « 1er ».
- **Attendu :** Un seul mot (« étape »), « Ex. : … », icône Font Awesome, style dans epure.css, « 1er ».
- **Cause probable :** index.html:998-1029 ; js/app.js:3225, 3238, 3398, 3426, 3670, 3823.
- **Correction proposée :** Relecture des textes (HTML et textes seulement).
- **Preuve :** `zone-itineraire/ajout-375x812-clair.png` (capture temporaire) ; `zone-itineraire/gerer-idees-375x812-clair.png` (capture temporaire).

### [x] T72 — Le titre lu de la carte n'est pas mis à jour quand on touche une autre activité

- **Corrigé le 19/12/2026** : le titre de la carte suit l'activité.
- **Écran :** Itinéraire > carte du jour · **sorte :** accessibilité · **phase :** 1 · **tailles :** toutes
- **Pour le voir :** Montréal, 18 déc., toucher la 2e activité.
- **Constaté :** Libellé et adresse changent, l'iframe garde title « Carte : Patin à glace au Vieux-Port ».
- **Attendu :** Le title suit l'activité montrée.
- **Cause probable :** js/app.js:3337-3352.
- **Correction proposée :** map.title mis à jour dans focusItineraryMap.
- **Preuve :** Sortie de /private/tmp/claude-501/s/824122392345/scratchpad/tour/zone-itineraire/explo5.mjs.

### [x] T73 — Chaque clic sur un jour, même déjà choisi, recrée et recharge la carte Google

- **Corrigé le 19/12/2026** : toucher le jour déjà affiché ne recharge plus la carte ; un autre jour la recharge encore une fois.
- **Écran :** Itinéraire > carte du jour · **sorte :** performance · **phase :** 1 · **tailles :** toutes
- **Pour le voir :** Bretagne à 1280 px : cliquer 3 jours, puis le jour déjà choisi.
- **Constaté :** 3 clics : 6 requêtes vers google.com/maps ; clic sur le jour déjà choisi : 2 requêtes.
- **Attendu :** Rien si le jour ne change pas ; sinon seul le src de l'iframe change.
- **Cause probable :** js/app.js:3779-3804.
- **Correction proposée :** Sortir de selectItineraryDay si le jour est déjà choisi ; garder l'iframe.
- **Preuve :** Sortie de /private/tmp/claude-501/s/824122392345/scratchpad/tour/zone-itineraire/perf.mjs.

### [x] T74 — (déjà prévu : F1) Pendant ces fenêtres, la page derrière reste lisible et atteignable

- **Corrigé le 19/12/2026** : la page et le menu deviennent `inert` tant qu'une fenêtre est ouverte (`lockPageBehindModal`, tests/fenetre-page-bloquee.test.mjs). La réécriture des 13 fenêtres en `<dialog>` n'est plus nécessaire pour ce défaut.
- **Écran :** Gérer l'itinéraire, Ajouter une destination (fenêtres div.modal) · **sorte :** accessibilité · **phase :** 1 · **tailles :** toutes
- **Pour le voir :** Ouvrir Gérer l'itinéraire, lire l'arbre d'accessibilité.
- **Constaté :** Onglets, « Ajouter au calendrier », étapes et jours de la page restent exposés ; le focus perdu (T18) y mène au clavier.
- **Attendu :** Page inerte pendant la fenêtre (<dialog> showModal ou inert).
- **Cause probable :** index.html:996 et 1039.
- **Correction proposée :** À traiter avec F1 (étape 7 de la phase 1), en priorité pour ces deux fenêtres.
- **Preuve :** Sortie de /private/tmp/claude-501/s/824122392345/scratchpad/tour/zone-itineraire/scenarioE.mjs (E7).

### [x] T75 — Textes trop petits dans Gérer l'itinéraire (9,6 à 10,9 px)

- **Corrigé le 19/12/2026** : 12 px au moins dans Gérer l'itinéraire.
- **Écran :** Gérer l'itinéraire sur téléphone · **sorte :** design · **phase :** 1 · **tailles :** 320x640, 375x812
- **Pour le voir :** Ouvrir Gérer l'itinéraire à 375 px.
- **Constaté :** « 17 janv. · 3 jours » 9,6 px ; « Lieu renseigné » et « Choisir » 10,4 px ; heure 10,7 px ; dates des journées 10,9 px.
- **Attendu :** Au moins 12 px, comme la page Itinéraire.
- **Cause probable :** css/styles.css:3776-3782.
- **Correction proposée :** Tailles minimales dans epure.css.
- **Preuve :** Sortie de /private/tmp/claude-501/s/824122392345/scratchpad/tour/zone-itineraire/polices.mjs.

### [x] T76 — Les boutons de retrait s'appellent tous « Retirer ce participant »

- **Corrigé le 19/12/2026** (avec T22) : « Retirer Léa », « Retirer Yanis » ; la règle CSS des 44 px vise maintenant `.people-chip button`.
- **Écran :** Budget > Qui participe ? · **sorte :** accessibilité · **phase :** 1 · **tailles :** toutes
- **Pour le voir :** Budget, lire les noms des boutons.
- **Constaté :** Revérifié : [« Retirer ce participant », « Retirer ce participant »].
- **Attendu :** « Retirer Léa », « Retirer Yanis ».
- **Cause probable :** js/app.js:4376.
- **Correction proposée :** aria-label avec le prénom.
- **Preuve :** Sortie de /private/tmp/claude-501/s/824122392345/scratchpad/tour/regroupement/v5-budget.mjs (« PB9 »).

### [x] T77 — La pastille des taux reste verte quand les taux sont indisponibles (la correction F3 n'a pas d'effet)

- **Corrigé le 19/12/2026** : orange en cache, rouge sans taux, dans `css/epure-force.css` ; couleur vérifiée dans Chrome.
- **Écran :** Budget > en-tête (pastille des taux) · **sorte :** design · **phase :** 1 · **tailles :** 375x812, 1280x800
- **Pour le voir :** Bloquer open.er-api.com, navigateur neuf, Budget.
- **Constaté :** Revérifié : texte « Taux indisponibles · connexion requise », data-state=error, pastille rgb(24,121,78). Le test tests/accessibility.test.mjs:54-59 ne lit que le CSS et passe quand même.
- **Attendu :** Rouge en erreur, orange pour un cache.
- **Cause probable :** css/epure-force.css:200 bat css/getready-shell.css:998-1001 (couche legacy).
- **Correction proposée :** Couleurs cache et error dans epure-force.css ; test qui vérifie la couleur calculée dans un navigateur.
- **Preuve :** Sortie de /private/tmp/claude-501/s/824122392345/scratchpad/tour/regroupement/v6-carnet-partage.mjs (« PB2 … pastille rgb(24, 121, 78) state=error ») ; `zone-preparatifs-budget/zoom-pastille-taux-erreur-1280.png` (capture temporaire).

### [x] T78 — Catégories en majuscules et presque en double (ADMINISTRATIF / PAPIERS & RÉSERVATIONS…)

- **Corrigé le 19/12/2026** : casse de phrase ; les anciennes catégories proches sont réunies à l'écran, la valeur enregistrée ne change pas (`checklistCategoryGroup`).
- **Écran :** Fenêtre « Ajouter un élément » (préparatif) · **sorte :** texte · **phase :** 1 · **tailles :** toutes
- **Pour le voir :** Bretagne > Préparatifs > Ajouter > Catégorie.
- **Constaté :** Options en majuscules ; choisir « PAPIERS & RÉSERVATIONS » crée une 4e carte à côté d'« Administratif » ; « Activités & Billets » dans le budget.
- **Attendu :** Casse de phrase et une catégorie par sujet.
- **Cause probable :** js/app.js:2295-2297 ; index.html:1060-1065, 1099-1100, 1182-1187.
- **Correction proposée :** Afficher checklistCategoryLabel() (valeur inchangée), rapprocher les anciennes catégories à l'affichage.
- **Preuve :** `zone-preparatifs-budget/bzh-modal-checklist-375-clair.png` (capture temporaire) ; sortie de /private/tmp/claude-501/s/824122392345/scratchpad/tour/zone-preparatifs-budget/explo3.mjs.

### [x] T79 — Vocabulaire mélangé : « élément », « Checklist du voyage », « tâche » au lieu de « préparatif » et « Tout le séjour »

- **Corrigé le 19/12/2026** : « préparatif » et « Tout le séjour ».
- **Écran :** Préparatifs (fenêtre et liste d'étape) · **sorte :** texte · **phase :** 1 · **tailles :** toutes
- **Pour le voir :** Préparatifs > Ajouter ; liste d'une étape.
- **Constaté :** « Ajouter un élément », « Nom de l'élément », « 🧳 Checklist du voyage », « Ajouter une tâche ».
- **Attendu :** « Ajouter un préparatif », « Nom du préparatif », « Tout le séjour ».
- **Cause probable :** index.html:1053, 1070 ; js/app.js:2288, 3916, 4018.
- **Correction proposée :** Remplacer ces textes et adapter les tests qui les citent.
- **Preuve :** `zone-preparatifs-budget/bzh-modal-checklist-1280-clair.png` (capture temporaire).

### [x] T80 — Accords faux : « 0 sur 1 éléments terminés »

- **Corrigé le 19/12/2026** : « 0 sur 1 préparatif terminé ».
- **Écran :** Préparatifs > carte d'avancement · **sorte :** texte · **phase :** 1 · **tailles :** toutes
- **Pour le voir :** Bretagne > Saint-Malo (1 élément).
- **Constaté :** « 0 sur 1 éléments terminés » à côté de « Encore 1 préparatif à cocher ».
- **Attendu :** « 0 sur 1 préparatif terminé ».
- **Cause probable :** js/app.js:3907-3909.
- **Correction proposée :** Accorder selon items.length, même mot dans les deux lignes.
- **Preuve :** `zone-preparatifs-budget/bzh-prep-etape-375-clair.png` (capture temporaire).

### [x] T81 — Textes d'aide inexacts ou incohérents (« Qui participe aux dépenses ? », « Ex : 212 », « -- Non précisé -- »)

- **Corrigé le 19/12/2026** : textes corrigés ; l'aide sur les parts n'apparaît qu'à partir de deux personnes.
- **Écran :** Fenêtre Dépense · **sorte :** texte · **phase :** 1 · **tailles :** toutes
- **Pour le voir :** Idées (aucun participant) > Budget > Ajouter une dépense.
- **Constaté :** L'aide renvoie à un bloc mal nommé ; l'aide sur les parts s'affiche sans participant ; « Ex : » et « Ex. : » mélangés.
- **Attendu :** Vrai nom du bloc, pas d'aide sur les parts sans participant, « Ex. : 212 », « Non précisé ».
- **Cause probable :** index.html:1091, 1107, 1110, 1118 ; js/app.js:4418-4437.
- **Correction proposée :** Corriger les textes et masquer .budget-split-hint sans participant.
- **Preuve :** `zone-preparatifs-budget/idees-modal-budget-1280.png` (capture temporaire).

### [x] T82 — Doublon accepté selon les majuscules : « Léa » et « léa »

- **Corrigé le 19/12/2026** : majuscules et accents ignorés, message « Léa participe déjà. » (tests/budget-details.test.mjs).
- **Écran :** Budget > Qui participe ? · **sorte :** fonction · **phase :** 1 · **tailles :** toutes
- **Pour le voir :** Budget, taper « léa » puis Ajouter.
- **Constaté :** Revérifié : participants [Léa, Yanis, léa] ; les remboursements affichent ensuite « léa rembourse Léa ». Un doublon exact est refusé sans message.
- **Attendu :** Doublon refusé sans tenir compte des majuscules ni des accents, avec « Léa participe déjà ».
- **Cause probable :** js/app.js:4385 (includes exact).
- **Correction proposée :** Comparer avec stripAccents(name).toLocaleLowerCase('fr-FR') et afficher un message.
- **Preuve :** Sortie de /private/tmp/claude-501/s/824122392345/scratchpad/tour/regroupement/v8-focus-mineurs.mjs (« PB17 ») ; sortie de /private/tmp/claude-501/s/824122392345/scratchpad/tour/zone-preparatifs-budget/fonctions-budget.mjs.

### [x] T83 — Une part à 0 s'affiche mais est enregistrée à 1, sans le dire

- **Corrigé le 19/12/2026** : une part vide ou à 0 est refusée à l'enregistrement, avec un message.
- **Écran :** Fenêtre Dépense > Parts · **sorte :** fonction · **phase :** 1 · **tailles :** 375x812
- **Pour le voir :** Bretagne > « Train Paris → Saint-Malo » > Parts de Yanis = 0 > Enregistrer.
- **Constaté :** Le champ affiche 0, les parts enregistrées sont {Léa:1, Yanis:1}.
- **Attendu :** Refuser 0 avec un message ou proposer de retirer Yanis du partage.
- **Cause probable :** js/app.js:4457-4460 et 4473-4476.
- **Correction proposée :** Valider dans updateBudgetShare (aria-invalid et message).
- **Preuve :** `zone-preparatifs-budget/bzh-modal-parts-zero-375.png` (capture temporaire).

### [x] T84 — Le convertisseur accepte un montant négatif (-5 → « -3,23 € »)

- **Corrigé le 19/12/2026** : « Indique un montant positif » au lieu d'une conversion négative.
- **Écran :** Budget > Convertisseur · **sorte :** fonction · **phase :** 1 · **tailles :** toutes
- **Pour le voir :** Montant -5, de CAD vers EUR.
- **Constaté :** « -3,23 € » alors que le champ déclare min=0.
- **Attendu :** Montant ramené à 0, avec une indication.
- **Cause probable :** js/currency.js:107-108.
- **Correction proposée :** Math.max(0, …) ou message sous le champ.
- **Preuve :** Sortie de /private/tmp/claude-501/s/824122392345/scratchpad/tour/zone-preparatifs-budget/fonctions-budget.mjs.

### [x] T85 — Grand vide entre « Qui participe ? » et « Devise d'affichage », export CSV isolé en bas

- **Corrigé le 19/12/2026** : outils en deux colonnes régulières (`.budget-tools`) ; export juste sous la liste des dépenses.
- **Écran :** Budget sur ordinateur · **sorte :** design · **phase :** 1 · **tailles :** 1280x800, 1920x1080
- **Pour le voir :** Budget de Bretagne à 1280 px, défiler en bas.
- **Constaté :** Environ 60 px de vide entre ces deux cartes (16 px ailleurs) ; export seul sous le convertisseur.
- **Attendu :** Espacement régulier, export près des dépenses.
- **Cause probable :** css/epure.css:3466-3469.
- **Correction proposée :** Colonne de droite dans un seul conteneur ; export dans la barre des filtres ou sous la liste.
- **Preuve :** `zone-preparatifs-budget/defile-bzh-budget-1280-2.png` (capture temporaire).

### [x] T86 — Les montants ne sont pas alignés (pastille « Payé » plus étroite que « À payer »)

- **Corrigé le 19/12/2026** : pastilles de même largeur au-dessus de 600 px.
- **Écran :** Budget > liste des dépenses sur ordinateur · **sorte :** design · **phase :** 1 · **tailles :** 1280x800, 1920x1080
- **Pour le voir :** Budget de Bretagne à 1920 px.
- **Constaté :** Bords droits des montants à x≈1507 ou 1490 selon la pastille.
- **Attendu :** Colonne des montants alignée.
- **Cause probable :** css/epure.css:3286.
- **Correction proposée :** Largeur minimale commune aux pastilles au-dessus de 480 px.
- **Preuve :** `zone-preparatifs-budget/defile-bzh-budget-1920-0.png` (capture temporaire).

### [x] T87 — Champs « Parts » non alignés et libellé « Parts » en 10,9 px

- **Corrigé le 19/12/2026** : parts en colonne, libellé à 13 px.
- **Écran :** Fenêtre Dépense > Partagé entre · **sorte :** design · **phase :** 1 · **tailles :** 375x812, 1280x800
- **Pour le voir :** Ouvrir une dépense partagée entre deux personnes.
- **Constaté :** Champs à x=494 et 506 selon la longueur du prénom ; libellé 10,88 px.
- **Attendu :** Champs en colonne, libellé ≥ 12 px.
- **Cause probable :** js/app.js:4430-4434 et styles de .budget-beneficiary-option.
- **Correction proposée :** Grille à deux colonnes, libellé à 12,5 px.
- **Preuve :** `zone-preparatifs-budget/zoom-parts-1280.png` (capture temporaire).

### [x] T88 — Listes des devises coupées : « EUR · eurc », « USD · doll », « CAD · dolla »

- **Corrigé le 19/12/2026** : devises l'une sous l'autre, nom entier lisible de 320 à 1280 px.
- **Écran :** Budget > Convertisseur et fenêtre Dépense · **sorte :** design · **phase :** 1 · **tailles :** 320x640, 375x812, 1280x800
- **Pour le voir :** Convertisseur à 375 px ; fenêtre Dépense à 320, 375 ou 1280 px.
- **Constaté :** Nom de devise coupé au milieu d'un mot dans les listes fermées.
- **Attendu :** Code seul quand la liste est fermée, ou liste assez large.
- **Cause probable :** js/currency.js:42-48.
- **Correction proposée :** Libellé court « CAD » et nom complet dans les options ouvertes ou sous le champ.
- **Preuve :** `zone-preparatifs-budget/explo-budget-375-full.png` (capture temporaire) ; `zone-preparatifs-budget/mtl-modal-budget-modif-1280-clair.png` (capture temporaire).

### [x] T89 — La liste vide affiche une loupe, l'icône de « aucun résultat de recherche »

- **Corrigé le 19/12/2026** : icône de liste quand la liste est vide, loupe seulement pour une recherche.
- **Écran :** Préparatifs > liste vide (Idées pour l'été) · **sorte :** design · **phase :** 1 · **tailles :** toutes
- **Pour le voir :** Idées pour l'été > Préparatifs.
- **Constaté :** « Ta liste est encore vide » avec fa-magnifying-glass.
- **Attendu :** Icône de préparatifs (valise ou liste).
- **Cause probable :** js/app.js:3965.
- **Correction proposée :** Paramètre d'icône dans checklistEmptyState.
- **Preuve :** `zone-preparatifs-budget/idees-prep-voyage-375-clair.png` (capture temporaire).

### [x] T90 — Toute la liste est redessinée à chaque clic, en temps plus que linéaire (630 ms pour 300 dépenses)

- **Corrigé le 19/12/2026** : une seule écriture par liste : 300 dépenses, 503 ms par clic avant, 47 ms après (Mac).
- **Écran :** Budget > liste des dépenses · **sorte :** performance · **phase :** 1 · **tailles :** 375x812
- **Pour le voir :** Charger 6, 100 puis 300 dépenses, clic sur une pastille « Payé ».
- **Constaté :** 8 ms, 81 ms, 634 ms par clic sur un Mac (plus lent sur téléphone).
- **Attendu :** Moins de 100 ms pour un long séjour de groupe sur téléphone.
- **Cause probable :** js/app.js:4244 (list.innerHTML += dans la boucle) ; même schéma à 3000, 3112, 4686, 5126.
- **Correction proposée :** Construire un tableau de chaînes puis un seul innerHTML = rows.join('').
- **Preuve :** Sortie de /private/tmp/claude-501/s/824122392345/scratchpad/tour/zone-preparatifs-budget/perf.mjs.

### [x] T91 — À l'ouverture, « Enregistrer » est caché sous le bord de la fenêtre (la fenêtre Vol garde ses boutons visibles)

- **Corrigé le 19/12/2026** : « Annuler / Enregistrer » collé en bas de toutes les fenêtres de formulaire, visible dès l'ouverture à 320, 375 et 1280 px.
- **Écran :** Fenêtres Billet et Transport · **sorte :** design · **phase :** 1 · **tailles :** 375x812, 1280x800, 1920x1080
- **Pour le voir :** Ouvrir « Ajouter un billet » ou « Ajouter un trajet ».
- **Constaté :** Revérifié à 1280×800 : Enregistrer entre 868 et 912 px, fenêtre entre 48 et 752 px.
- **Attendu :** Même pied collant « Annuler / Enregistrer » dans toutes les fenêtres de formulaire.
- **Cause probable :** index.html:855-909 et 913-991 sans .modal-scroll-body (utilisé seulement par la fenêtre Vol, index.html:605).
- **Correction proposée :** Envelopper les champs de ces fenêtres dans .modal-scroll-body.
- **Preuve :** Sortie de /private/tmp/claude-501/s/824122392345/scratchpad/tour/regroupement/v6-carnet-partage.mjs (« CA9 pied ») ; `zone-carnet/captures/pied-transport-1280.png` (capture temporaire).

### [x] T92 — En mode sombre, le champ de recherche montre un rectangle dans le rectangle

- **Corrigé le 19/12/2026** : réglé avec T27, revérifié.
- **Écran :** Carnet > Réservations (et Budget), champ de recherche en sombre · **sorte :** design · **phase :** 1 · **tailles :** 320x640 sombre, 375x812 sombre, 768x1024 sombre, 1280x800 sombre, 1920x1080 sombre
- **Pour le voir :** Thème sombre, Carnet > Réservations.
- **Constaté :** Revérifié : enveloppe rgba(130,130,150,0.2), champ intérieur rgb(23,34,45).
- **Attendu :** Un seul fond uni.
- **Cause probable :** css/styles.css:4094-4100 bat css/epure.css:2258.
- **Correction proposée :** :is(.billet-search-field, .budget-search-field) input { background: transparent !important; } dans epure-force.css.
- **Preuve :** Sortie de /private/tmp/claude-501/s/824122392345/scratchpad/tour/regroupement/v2-sombre.mjs (« recherche ») ; `zone-carnet/captures/zoom-search-sombre.png` (capture temporaire).

### [x] T93 — Un e-mail analysé donne « Terminal Terminal 2E » dans le détail du vol

- **Corrigé le 19/12/2026** : le champ reçoit « 2E » ; un ancien « Terminal 2E » s'affiche une seule fois.
- **Écran :** Fenêtre Vol > analyse d'un e-mail collé, puis détail du vol · **sorte :** fonction · **phase :** 1 · **tailles :** toutes
- **Pour le voir :** Coller un texte avec « Terminal 2E », Analyser et préremplir, Valider, déplier le vol.
- **Constaté :** Le champ reçoit « Terminal 2E » et le détail ajoute « Terminal » devant ; durée d'escale « 2h 05 » avec une espace finale. Revérifié dans le code.
- **Attendu :** Champ « 2E », détail « Terminal 2E ».
- **Cause probable :** js/app.js:2932.
- **Correction proposée :** Garder seulement m[1], trim() sur la durée, test sur parseVolPasteText.
- **Preuve :** js/app.js:2932 (`Terminal ${m[1]}`) avec 2442 et 2448 ; sortie de /private/tmp/claude-501/s/824122392345/scratchpad/tour/zone-carnet/s3-vols.mjs.

### [x] T94 — Textes vides ou en double : « Aller — », « • Vol » sans numéro, « Train / Train », « Vol supprimé » anonyme ; deux façons de supprimer

- **Corrigé le 19/12/2026** : plus de séparateur seul ni de « Train / Train » ; « Supprimé : vol CDG → YUL » sans numéro. Choix de Mohamed (19/12) : on supprime depuis la fenêtre de modification, comme les réservations ; fait.
- **Écran :** Carnet > Vols (cartes, détail, bandeau) · **sorte :** texte · **phase :** 1 · **tailles :** 375x812, 1280x800
- **Pour le voir :** Vol avec seulement date, départ et arrivée ; vol direct déplié ; trajet sans nom ; supprimer un vol.
- **Constaté :** Titre « — », ligne « Montréal-Trudeau • Vol », trajet « Train / Train », bandeau « Vol supprimé » ; corbeille sur les cartes alors que les réservations se suppriment depuis leur fenêtre.
- **Attendu :** Séparateurs masqués quand une partie manque, « Supprimé : vol ZZ1234 », une seule façon de supprimer.
- **Cause probable :** js/app.js:3007, 2461, 2489, 3119-3120, 2985 (vol.numero au lieu de num1), 3219.
- **Correction proposée :** […].filter(Boolean).join(' — '), vol.num1, deletedLabel ; choix de la façon de supprimer avec Mohamed.
- **Preuve :** `zone-carnet/captures/vol-minimal-375.png` (capture temporaire) ; sortie de /private/tmp/claude-501/s/824122392345/scratchpad/tour/zone-carnet/s13-divers.mjs.

### [x] T95 — Casse, ponctuation et vocabulaire incohérents dans les formulaires du carnet

- **Corrigé le 19/12/2026** : casse de phrase, étiquettes uniques, « réservation » partout dans les fenêtres.
- **Écran :** Fenêtres Vol, Billet, Transport, Info utile · **sorte :** texte · **phase :** 1 · **tailles :** toutes
- **Pour le voir :** Lire étiquettes et exemples des quatre fenêtres.
- **Constaté :** « Compagnie Aérienne », « Num Vol 1 », « Code Arrivée »… ; deux champs « Terminal » ; « Ex: », « Ex : », « Ex. : » ; « Lisbonne » dans un exemple ; « billet » et « réservation » pour la même chose (titre « Ajouter un billet » vu à la revérification).
- **Attendu :** Casse de phrase, « Ex. : », un seul mot (« réservation »), étiquettes uniques.
- **Cause probable :** index.html:640-790, 858-905, 916-985, 1141-1146 ; js/app.js:2433, 5101, 5158.
- **Correction proposée :** Relecture des textes (HTML), puis adapter les tests.
- **Preuve :** `regroupement/v6-billet-dates-375.png` (capture temporaire) ; `zone-carnet/captures/formvol-375-clair-2.png` (capture temporaire) ; sortie de /private/tmp/claude-501/s/824122392345/scratchpad/tour/zone-carnet/s7-formvol.mjs.

### [x] T96 — « Itinéraire dans Maps » ouvre une deuxième copie de GetReady quand aucun lieu n'est choisi

- **Corrigé le 19/12/2026** : ni lien ni carte tant qu'aucun lieu n'est choisi.
- **Écran :** Carnet > Infos utiles > Carte du séjour · **sorte :** fonction · **phase :** 1 · **tailles :** toutes
- **Pour le voir :** Carte du séjour sans destination ni activité choisie, cliquer « Itinéraire dans Maps ».
- **Constaté :** href=# avec target=_blank : un nouvel onglet s'ouvre sur l'appli. Revérifié dans le code.
- **Attendu :** Lien désactivé ou masqué tant qu'aucun lieu n'est choisi.
- **Cause probable :** js/app.js:4878.
- **Correction proposée :** hidden ou aria-disabled quand il n'y a ni origine ni destination ; pas d'iframe vide.
- **Preuve :** js/app.js:4878 (link.href = '#') et index.html:382 (target=_blank) ; sortie de /private/tmp/claude-501/s/824122392345/scratchpad/tour/zone-carnet/s13-divers.mjs (onglets 1 → 2).

### [x] T97 — Un lien sans « https:// » disparaît sans message ; les liens d'une info ne sont pas cliquables

- **Corrigé le 19/12/2026** : « https:// » ajouté s'il manque ; sinon « Lien non valide » sous le champ (réservation et vol). Choix de Mohamed (19/12) : un champ « Lien » dans les infos utiles, avec un bouton pour l'ouvrir ; fait.
- **Écran :** Fenêtre Billet et Infos utiles (liens) · **sorte :** fonction · **phase :** 1 · **tailles :** toutes
- **Pour le voir :** Réservation avec « www.example.org/mon-billet » ; info dont la description contient une adresse.
- **Constaté :** « Ouvrir le billet » n'apparaît pas, sans explication ; l'adresse d'une info reste du texte.
- **Attendu :** Compléter « https:// » ou signaler « Lien non valide » ; décider d'un champ lien pour les infos.
- **Cause probable :** js/app.js:5124 (safeUrl), 5198 ; index.html:1136-1154.
- **Correction proposée :** Compléter ou signaler dans saveBillet et saveVol (type=url) ; décision avec Mohamed pour les infos.
- **Preuve :** Sortie de /private/tmp/claude-501/s/824122392345/scratchpad/tour/zone-carnet/s12-limites.mjs.

### [x] T98 — Le portail ne dit pas qu'on a été invité·e, ni avec quelle adresse créer son compte

- **Corrigé le 19/12/2026** : l'écran de connexion dit que l'on est invité·e, et avec quelle adresse entrer.
- **Écran :** Écran de connexion ouvert par un lien d'invitation · **sorte :** texte · **phase :** 1 · **tailles :** 375x812, 1280x800
- **Pour le voir :** ?fictif-reset=1 puis /?invite=invitation-fictive-nora sans être connecté.
- **Constaté :** Textes d'une ouverture normale ; le parcours marche ensuite.
- **Attendu :** « Tu es invité·e à rejoindre un séjour. Connecte-toi ou crée ton compte avec l'adresse qui a reçu l'invitation. »
- **Cause probable :** js/firebase-sync.js:190-211 et 412-421 (textes fixes).
- **Correction proposée :** Phrase d'accueil dédiée si l'adresse contient ?invite (texte de l'écran).
- **Preuve :** `zone-partage-sync/s10-nora-porte-375-clair.png` (capture temporaire).

### [x] T99 — La fenêtre de retrait ne dit pas qui va être retiré

- **Corrigé le 19/12/2026** : « Retirer yanis@exemple.test ? ».
- **Écran :** Fenêtre « Retirer cette personne ? » · **sorte :** texte · **phase :** 1 · **tailles :** toutes
- **Pour le voir :** Léa, Bretagne, « Retirer » à côté de yanis@exemple.test.
- **Constaté :** Titre « Retirer cette personne ? » sans nom ni adresse. Revérifié dans le code.
- **Attendu :** « Retirer yanis@exemple.test ? »
- **Cause probable :** js/firebase-sync.js:349-354.
- **Correction proposée :** Mettre l'adresse dans le titre (texte seulement).
- **Preuve :** js/firebase-sync.js:350 ; `zone-partage-sync/s4-retirer-fenetre-375-clair.png` (capture temporaire).

### [x] T100 — La note de l'accueil utilise un même texte vague pour des situations différentes

- **Corrigé le 19/12/2026** : la note de l'accueil reprend la phrase du statut ; hors connexion, plus de renvoi vers Réglages. Le reste (T36) est en phase 2.
- **Écran :** Accueil > note de synchronisation · **sorte :** texte · **phase :** 1 · **tailles :** 375x812, 1280x800
- **Pour le voir :** Compte neuf sans séjour ; conflit Léa/Yanis ; rechargement hors connexion ; sauvegarde refusée.
- **Constaté :** Trois situations donnent « Une action dans les réglages est nécessaire… » ; un refus de sauvegarde donne « La synchronisation est indisponible… ».
- **Attendu :** Un texte par situation.
- **Cause probable :** js/app.js:1849-1858.
- **Correction proposée :** Passer un motif avec l'état (detail de getready:sync-status) et écrire les textes dans app.js ; le motif lui-même dépend de T36 (phase 2).
- **Preuve :** `regroupement/v7-horsligne-recharge-375.png` (capture temporaire) ; `zone-partage-sync/s16-note-action-1280-clair.png` (capture temporaire) ; `zone-partage-sync/s11-yanis-refus-accueil-375.png` (capture temporaire).

### [x] T101 — Après « Sauvegarder ce séjour sur Firebase », « Mes séjours » dit encore « Aucun séjour enregistré pour ce compte »

- **Corrigé le 20/12/2026** (phase 2) : la liste des séjours est relue après le premier envoi.
- **Écran :** Accueil > Mes séjours (compte neuf) · **sorte :** Firebase (phase 2) · **phase :** 2 · **tailles :** 375x812
- **Pour le voir :** Créer nouveau.compte@exemple.test, Réglages > « Sauvegarder ce séjour sur Firebase », revenir à l'accueil.
- **Constaté :** Statut « Séjour synchronisé avec Firebase. », mais la liste propose toujours « Créer mon premier séjour » jusqu'à une reconnexion.
- **Attendu :** Liste à jour après l'envoi.
- **Cause probable :** js/firebase-sync.js uploadLocalData (environ 1378-1460) sans publishDashboardTrips.
- **Correction proposée :** Recharger les séjours après un envoi réussi. À confirmer à l'émulateur.
- **Preuve :** Sortie de /private/tmp/claude-501/s/824122392345/scratchpad/tour/zone-connexion/s10-nouveau.mjs.

### [x] T102 — Après Léa ou Jules sur le même navigateur, Sami voit « Ce séjour est vide… » et les séjours de Léa restent stockés après sa déconnexion

- **Corrigé le 20/12/2026** (phase 2) : la déconnexion propose d'effacer les séjours de l'appareil, sauf ceux pas encore enregistrés en ligne ; un compte sans séjour voit son vrai accueil.
- **Écran :** Appareil partagé : un compte après un autre · **sorte :** Firebase (phase 2) · **phase :** 2 · **tailles :** 375x812
- **Pour le voir :** Léa se connecte puis se déconnecte ; Sami se connecte dans le même onglet.
- **Constaté :** « Séjour en attente de données locales. », « Ce séjour est vide… », « Les données affichées appartiennent à un autre séjour. » au lieu de « Créer mon premier séjour » ; voyage_data et getready_local_trip_data_fictif-lea_* restent après la déconnexion (comportement décrit dans le LISEZMOI).
- **Attendu :** Pas de mélange entre comptes ; la déconnexion propose d'effacer les données de l'appareil.
- **Cause probable :** js/firebase-sync.js : contexte local (getready_local_data_context) non remis à zéro à la déconnexion.
- **Correction proposée :** Rattacher la copie locale au compte et la mettre de côté à la déconnexion. À confirmer à l'émulateur.
- **Preuve :** Sorties de /private/tmp/claude-501/s/824122392345/scratchpad/tour/zone-connexion/s8-actions.mjs et s9b-attente.mjs ; `zone-connexion/attente-vide-375-clair.png` (capture temporaire).

### [x] T103 — Erreur dans la console quand l'appli s'ouvre hors connexion (situation normale)

- **Corrigé le 20/12/2026** (phase 2) : avertissement au lieu d'une erreur quand le serveur est injoignable.
- **Écran :** Ouverture ou rechargement hors connexion · **sorte :** Firebase (phase 2) · **phase :** 2 · **tailles :** 375x812
- **Pour le voir :** getreadyFictif.horsLigne(true), puis recharger ou ouvrir /?fictif-compte=lea.
- **Constaté :** Revérifié : console.error « Lecture du séjour propriétaire impossible : FirebaseError: Failed to get document because the client is offline. ».
- **Attendu :** Aucune erreur console pour un simple hors connexion (critère de la phase 1) : console.warn suffit.
- **Cause probable :** js/firebase-sync.js:889-900 (loadMemberships).
- **Correction proposée :** console.warn pour le code unavailable. À confirmer à l'émulateur (le cache du faux SDK diffère du vrai).
- **Preuve :** Sortie de /private/tmp/claude-501/s/824122392345/scratchpad/tour/regroupement/v7-invitation-horsligne.mjs (« console après rechargement hors ligne »).

### [x] T104 — (déjà noté) Liste des membres vide jusqu'à « Actualiser »

- **Corrigé le 20/12/2026** (phase 2) : les personnes se chargent seules après « Prendre la version en ligne ».
- **Écran :** Réglages > Partager, après « Charger le séjour depuis le cloud » · **sorte :** Firebase (phase 2) · **phase :** 2 · **tailles :** 375x812
- **Pour le voir :** Léa sur un navigateur neuf, « Charger le séjour depuis le cloud », puis Partager.
- **Constaté :** Confirmé par deux testeurs : « La liste apparaîtra ici. » et 0 ligne ; après « Actualiser » : « 2 personnes ont accès à ce séjour. ».
- **Attendu :** La liste se charge seule.
- **Cause probable :** js/firebase-sync.js:1514-1516 (loadRemoteData n'appelle pas loadTripMembers, contrairement à uploadLocalData ligne 1463).
- **Correction proposée :** Voir le défaut déjà noté. À confirmer à l'émulateur.
- **Preuve :** Sorties de /private/tmp/claude-501/s/824122392345/scratchpad/tour/zone-connexion/s6-lea.mjs et /private/tmp/claude-501/s/824122392345/scratchpad/tour/zone-partage-sync/s2-partager.mjs.

### [x] T105 — La liste des membres d'un autre séjour reste affichée, et « Retirer » répond « Accès au séjour retiré. » à tort

- **Corrigé le 20/12/2026** (phase 2) : liste vidée au changement de séjour et en cas d'échec ; la fiche est vérifiée avant d'annoncer un retrait.
- **Écran :** Réglages > Partager, après une lecture des membres refusée · **sorte :** Firebase (phase 2) · **phase :** 2 · **tailles :** 375x812
- **Pour le voir :** Léa sur Bretagne : refuser getDocs des membres de Montréal (fois: 1), ouvrir Montréal, « Retirer » Yanis.
- **Constaté :** Sous Montréal, « Impossible de charger les membres… » mais Yanis reste listé ; « Retirer » annonce un retrait qui ne change rien.
- **Attendu :** Liste vidée au changement de séjour et en cas d'échec.
- **Cause probable :** js/firebase-sync.js:306-331 (loadTripMembers ne vide pas la liste) et 346-376.
- **Correction proposée :** Vider la liste au début et dans le catch ; vérifier la fiche avant d'annoncer le retrait. À confirmer à l'émulateur.
- **Preuve :** `zone-partage-sync/s15-membres-perimes-montreal-375.png` (capture temporaire) ; sortie de /private/tmp/claude-501/s/824122392345/scratchpad/tour/zone-partage-sync/s15-perime.mjs.

### [x] T106 — Inviter une personne déjà membre crée un nouveau lien sans prévenir

- **Corrigé le 20/12/2026** (phase 2) : le message dit que la personne a déjà accès, sans créer de lien.
- **Écran :** Réglages > Partager · **sorte :** Firebase (phase 2) · **phase :** 2 · **tailles :** 375x812
- **Pour le voir :** Léa, Bretagne : inviter yanis@exemple.test, déjà dans la liste.
- **Constaté :** « Invitation créée pour yanis@exemple.test. Envoie le lien en privé. » : un nouveau lien est créé.
- **Attendu :** « Yanis a déjà accès à ce séjour. »
- **Cause probable :** js/firebase-sync.js:1522-1527 (seule sa propre adresse est vérifiée).
- **Correction proposée :** Comparer avec les membres chargés avant de créer l'invitation. À confirmer à l'émulateur.
- **Preuve :** Sortie de /private/tmp/claude-501/s/824122392345/scratchpad/tour/zone-partage-sync/s3-invitation.mjs (« deja membre yanis »).

## Vus pendant les corrections du 18/12 (7, mineurs, phase 1)

Vus en vérifiant T2 à T7, sans être corrigés (hors du défaut en cours). Ils ne viennent pas du tour : les recherches dans la liste ci-dessus ne les ont pas trouvés.

### [x] T107 — Une activité à « 9h » s'affiche après « 17:30 »

- **Corrigé le 19/12/2026** : « 9h » est trié comme 09:00 (il valait 00:09 dans `timeSortKey`), dans l'itinéraire et sur l'accueil.
- **Écran :** Itinéraire, activités d'une journée · **sorte :** fonction · **phase :** 1
- **Constaté :** la liste trie l'heure comme du texte (« 9h » > « 17:30 »). Cela existait avant T5.
- **Correction proposée :** trier avec `timeToPickerValue`, sans changer ce qui est enregistré.

### [x] T108 — La carte « Prochaine journée » de l'accueil ne se met pas à jour après l'ajout d'une activité

- **Corrigé le 19/12/2026** : la carte du jour est refaite à chaque retour sur l'accueil.
- **Écran :** Accueil · **sorte :** fonction · **phase :** 1
- **Constaté :** il faut rouvrir le séjour pour voir la nouvelle activité (vu pendant T7).

### [x] T109 — À 1280 px, le sélecteur de date de « Ajouter une destination » est trop étroit pour montrer l'année

- **Corrigé le 19/12/2026** : même cause, réglé avec T28.
- **Écran :** fenêtre « Ajouter une destination » · **sorte :** design · **phase :** 1 · **tailles :** 1280x800
- **Constaté :** on lit « 01/08… » (vu pendant T7).

### [x] T110 — Sur l'accueil, « Aucune dépense » quand toutes les dépenses sont dans une devise sans taux

- **Corrigé le 19/12/2026** : « Total indisponible » avec l'explication et un lien vers les dépenses.
- **Écran :** Accueil, carte Budget · **sorte :** fonction · **phase :** 1
- **Constaté :** faux zéro, qui existait avant T3 (vu pendant la reprise de T3). La page Budget, elle, affiche le total partiel avec sa note.

### [x] T111 — Les taux de change ne sont redemandés qu'à l'ouverture de l'appli

- **Corrigé le 19/12/2026** : taux redemandés à l'événement `online`.
- **Écran :** Budget · **sorte :** fonction · **phase :** 1
- **Constaté :** si la connexion revient, « Remboursements à recalculer » reste affiché jusqu'au prochain chargement (vu pendant T3).
- **Correction proposée :** redemander les taux au retour de la connexion (`js/currency.js`), avec T77.

### [x] T112 — La fenêtre « Ajouter un vol » déborde de 3 px en largeur sur ordinateur

- **Corrigé le 19/12/2026** : marges de la fenêtre Vol alignées sur la fenêtre (22 px).
- **Écran :** fenêtre Vol · **sorte :** design · **phase :** 1 · **tailles :** 1280x800
- **Constaté :** la barre de boutons (`.modal-buttons`) dépasse de 3 px ; mesuré aussi avant T4.

### [x] T113 — Les ajouts rapides vides ne disent rien

- **Corrigé le 19/12/2026** : un ajout vide affiche un message, dans Préparatifs et dans Qui participe ?.
- **Écran :** Préparatifs d'une étape, Budget > Qui participe ? · **sorte :** fonction · **phase :** 1
- **Constaté :** « Ajouter » avec le champ vide ne fait rien ; un prénom déjà présent est effacé sans message (lu dans le code : `addJourCheckItemGlobal`, `addBudgetPerson`).
- **Correction proposée :** réutiliser `reportFieldErrors`.

### [x] T114 — Au survol, quelques petits textes passent juste sous le contraste de 4,5:1

- **Corrigé le 19/12/2026** : 4,5:1 au moins au survol aussi, vérifié dans Chrome sur 76 écrans, en clair et en sombre.
- **Écran :** Accueil (jours hors du mois, étiquettes de Mes séjours), menu Ajouter, Budget (retirer une personne), Carnet (badges « Annulée » et « Confirmée ») · **sorte :** accessibilité · **phase :** 1 · **tailles :** ordinateur, à la souris
- **Constaté :** 3,6 à 4,49:1 pendant le survol seulement ; au repos, tous sont à 4,5:1 ou plus. Vu le 19/12/2026 pendant T27.
- **Correction proposée :** Alléger le fond de survol (`--ep-fill-strong`) ou foncer ces textes au survol.

## Ce qui marche bien (vérifié pendant le tour)

- Écran de connexion, 3 modes (Se connecter, Créer un compte, Mot de passe oublié) et bascules : titres, descriptions et texte du bouton adaptés, autocomplete new-password en création. Aucun débordement ni erreur console aux 10 combinaisons (320 à 1920, clair et sombre).
- Bouton afficher ou masquer le mot de passe : marche avec Entrée et Espace, aria-pressed et nom (« Afficher » / « Masquer le mot de passe ») mis à jour.
- Messages d'erreur en français corrects pour : mauvais mot de passe, inconnu@exemple.test, reseau@exemple.test, bloque@exemple.test, adresse déjà utilisée, adresse hors domaine. Validation du navigateur en français pour les champs vides, une adresse sans @ et un mot de passe de 5 caractères.
- Mot de passe oublié : même message neutre pour une adresse connue ou inconnue (l'existence d'un compte ne fuit pas). Le message de réussite s'affiche.
- Lien « Découvrir GetReady sans créer de compte » : ouvre ?demo=japon (« Printemps au Japon ») sans erreur.
- Panne du SDK (?fictif-panne=sdk) : écran « Firebase est indisponible », bascules locales fonctionnelles, envoi refusé proprement. Aucun débordement aux 10 combinaisons.
- Latence : bouton « Se connecter » désactivé et statut « Connexion… » pendant l'envoi.
- Léa sur un navigateur neuf : 4 séjours dans le sélecteur. « Charger le séjour depuis le cloud » ouvre la Bretagne, et les outils de partage apparaissent.
- Sami : « Créer mon premier séjour » ouvre la fenêtre « Nouveau séjour » avec le focus dans le champ. Échap rend le focus au bouton, un nom vide est refusé avec un message, et la création marche.
- Création du compte nouveau.compte@exemple.test : connexion directe, puis déconnexion et reconnexion sans problème.
- Déconnexion : retour à l'écran de connexion, séjour retiré de l'écran, adresse e-mail pré-remplie, mot de passe vidé.
- Fenêtre « Remplacer la version en ligne ? » : focus sur Annuler à l'ouverture, Échap ferme et rend le focus au bouton.
- Écrans d'attente « Chargement du séjour… » (aria-busy=true, pages inertes), « Ce séjour est vide… » et « Impossible de charger ce séjour pour l'instant. » : aucun débordement aux 10 combinaisons, et le texte de la pastille est présent dans l'arbre d'accessibilité.
- Accueil et Réglages pour Léa, Sami, Jules et le compte neuf : aucun débordement horizontal ni erreur console aux 10 combinaisons.
- Changer le thème clair/sombre pendant que la page est ouverte : l'écran de connexion suit sans rechargement.
- Noms lus de l'écran de connexion dans l'arbre d'accessibilité de Chrome : « Adresse e-mail » et « Mot de passe », et non leurs exemples. Le défaut déjà noté (« champs nommés par leur exemple ») n'est pas reproduit dans Chrome.
- Aucun fichier du dépôt modifié (git status vide). Serveur 8011 et Chrome 9341 arrêtés.
- Connexion en Léa (lea@exemple.test) puis « Charger le séjour depuis le cloud » : Bretagne s'ouvre, 4 séjours accessibles, aucune erreur console.
- Accueil Bretagne, Montréal, Idées pour l'été et Marseille : aucun débordement et aucune erreur console aux 10 combinaisons (320, 375, 768, 1280, 1920 ; clair et sombre), mode sombre bien appliqué.
- Carte « Aujourd'hui » sur Montréal (séjour en cours) : activités du jour, météo, badge « Encore 5 j » ; compte à rebours J-30 sur Bretagne.
- Grille Mes séjours : badges Créé par toi / Séjour partagé, ouverture d'un séjour à la souris, section masquée avec un seul séjour (Sami après création).
- Calendrier : deux jours touchés → dates changées dans la barre du haut, la carte et le compte à rebours, bandeau « Annuler » qui restaure, ordre inverse accepté, « Annuler » la sélection, navigation mois et année, dates gardées après rechargement.
- Fenêtre Changer de séjour : ouverture à Entrée, aria-expanded, focus sur le 1er séjour, Tab en boucle, Échap rend le focus, choix d'un séjour, « Modifier le séjour ouvert ».
- Liste « Séjour ouvert » du panneau Compte : changer de séjour fonctionne et suit les renommages.
- Nouveau séjour par la barre latérale, le menu + et « Créer mon premier séjour » (Sami) : fenêtre askText nommée, champ vide refusé avec message lu, Échap, Tab en boucle, 80 caractères max, séjour créé et ouvert, pas de débordement à 320.
- Modifier le séjour : ouverture depuis la barre du haut, la carte du séjour (Entrée) et le crayon du calendrier ; nom, type, avec qui, dates, photo enregistrés et gardés après rechargement ; champs nommés par leurs étiquettes ; aucun débordement aux 10 combinaisons.
- Navigation : 6 onglets de la barre latérale avec aria-current, réduire/développer mémorisé, 5 onglets du bas, engrenage vers Réglages, lien d'évitement visible au premier Tab.
- Menu Ajouter : les 7 entrées ouvrent la bonne fenêtre sur la bonne page, clavier et Échap corrects, aucun débordement.
- Réglages : Auto/Clair/Sombre avec aria-pressed, interrupteur Animations (clic et Espace), Réinitialiser l'affichage, aucun débordement aux 10 combinaisons.
- Copie de secours : téléchargement d'un JSON valide, import de copie-invalide.json refusé, import de copie-fictive.json avec question « Importer et remplacer » (Échap = annulé, confirmation = séjour Annecy affiché).
- Démo ?demo=japon : bandeau démo, « Restaurer la démo » (question, Échap, confirmation → état de départ), Nouveau séjour → question de sortie de la démo, recherche de vol fictive sans aucune requête externe, « Choisir » remplit le formulaire.
- Choix de l'étape dans le carrousel et choix du jour : titre du jour, hébergement, activités rangées par heure et nombre de jours corrects (Bretagne, Montréal) ; à Montréal, le jour d'aujourd'hui (ven. 18 déc.) est choisi d'office.
- Toucher une activité montre son repère sur la carte et suit l'activité choisie (aria-pressed).
- Mode de trajet : le lien « Voir N lieux sur la carte » suit le mode choisi (walking, driving, transit), avec départ, arrivée et étapes corrects ; il s'ouvre dans un nouvel onglet ; « 1 lieu » et « 2 lieux » sont bien accordés ; un jour sans activité n'affiche ni mode ni lien.
- « Carte de l'étape » ouvre le lien Maps de l'étape (recherche, coordonnées ou lien court).
- Export calendrier : fichier .ics nommé d'après le séjour ; 12 éléments pour Montréal (activités, vols, trajets, billets non annulés) et 11 pour la Bretagne, avec la bonne année (2027) pour un séjour daté ; message « Aucun élément daté à exporter… » pour un séjour vide.
- Ajouter une destination complète : journées créées d'après les dates, étape choisie, carte au nom du lieu ; le sélecteur de date suit le champ texte (24/01 → 2027-01-24).
- Modifier une destination : fenêtre « Modifier la destination » déjà remplie avec les bonnes valeurs.
- Supprimer une étape, une journée ou une activité : bandeau visible exactement 7 s (caché à 7 060 ms) ; « Annuler » restaure, y compris les activités de la journée.
- Changer la date d'une journée : ses activités suivent ; une date déjà utilisée ouvre la fenêtre de l'appli « Date déjà utilisée » (bouton Compris) ; Échap la ferme et le focus revient sur Enregistrer.
- Le bouton « Ajouter une activité ce jour » ouvre Gérer l'itinéraire avec le curseur dans « Nom de l'activité ».
- Texte saisi affiché tel quel, sans être interprété (« Café <b>fictif</b> »).
- Clavier : « + Ajouter » puis « Une étape ou une activité » ouvre Gérer l'itinéraire sur l'onglet Itinéraire ; Échap ferme les deux fenêtres et rend le focus à « Ajouter au séjour » ; ordre de tabulation logique sur la page.
- Boutons d'icônes bien nommés (« Modifier Saint-Malo », « Supprimer la journée du 17 janv. », « Ouvrir « … » dans Google Maps ») ; étapes et jours avec un résumé lu (« Étape 1 : Saint-Malo, 17 – 19 janv. · 3 jours · 2 activités ») ; aucun bouton, lien ou champ sans nom sur la page.
- Aucune erreur dans la console sur tous les scénarios (3 séjours, 10 combinaisons de taille et de thème, scénarios A à F).
- Aucun débordement à 768, 1280 et 1920 px, en clair et en sombre, pour les 3 séjours ; Bretagne (3 jours au plus par étape) et Idées sans débordement à 320 et 375 px ; noms d'activité très longs repliés sans débordement à 320 px.
- États vides : « Le séjour commence ici » avec bouton (séjour Idées) ; Gérer l'itinéraire vide propose « Ajouter une destination » ; retour à l'état vide après suppression de la dernière étape.
- Page Itinéraire lisible en mode sombre (hors points notés dans Gérer l'itinéraire).
- Débordements et console : 130 combinaisons mesurées sans défilement horizontal, sans élément qui dépasse et sans erreur de console. Elles couvrent 13 états (Préparatifs, liste d'étape, recherche vide, fenêtre de préparatif, Budget, filtres ouverts, fenêtre d'ajout et de modification de dépense ; Montréal ; Idées vide) aux 5 tailles de 320 à 1920 px, en clair et en sombre.
- Préparatifs, cases : cocher et décocher à la souris et à l'Espace met à jour le pourcentage, la phrase « N sur M », les compteurs des filtres, ceux de « Mes listes » et ceux de chaque catégorie, sans redessiner la page (filtre « Tout »).
- Préparatifs, filtres et recherche : les filtres Tout / À faire / Terminés marchent, avec aria-pressed. La recherche ignore les accents (« vetement » trouve Vêtements). L'état « Aucun résultat dans cette liste » s'affiche, et « Tout afficher » vide la recherche et les filtres.
- Préparatifs, catégories repliables : au clavier, aria-expanded change et le focus reste sur le titre de la catégorie.
- Préparatifs, ajout en ligne dans « Tout le séjour » : Entrée ajoute l'élément dans la bonne catégorie et le champ garde le focus.
- Préparatifs, suppression : le bandeau « Supprimé : « … » · Annuler » remet l'élément à sa place, dans « Tout le séjour » comme dans la liste d'une étape.
- Fenêtre « Ajouter un élément » : le focus arrive dans le champ, Tab reste dans la fenêtre, Échap ferme, et le focus revient au bouton « Ajouter » de la barre du haut. Choisir une étape cache la catégorie et range l'élément dans cette étape (Quimper 0/1).
- Ajouter depuis la barre du haut : « Un préparatif » et « Une dépense » ouvrent la bonne page et la bonne fenêtre, au clavier aussi.
- Budget, ajouter et modifier : une dépense en CAD, payée par Léa, parts 2 pour Léa et 1 pour Nora, en espèces et déjà payée, s'affiche bien (« 45,00 $CA ≈ 29,08 € »). Prévu, Dépensé, Restant, l'anneau, les avances et le remboursement « Nora rembourse Léa » sont recalculés. La fenêtre de modification reprend la devise, les parts et la case « Déjà payé ».
- Budget, statut et suppression : la pastille Payé / À payer marche. « Supprimer cette dépense » dans la fenêtre puis « Annuler » restaure la dépense.
- Budget, filtres et recherche : le filtre de catégorie, celui du paiement et le compteur « Filtres (2) » marchent. L'état « Aucune dépense ne correspond à ces critères » s'affiche et « Effacer les filtres » remet tout à zéro. La recherche par prénom marche.
- Budget, devises : la devise d'affichage CAD convertit les totaux, les avances et les remboursements, puis on peut revenir en EUR. Le convertisseur donne 100 EUR → 154,72 $CA, l'inversion donne 64,63 €, et un montant vide donne 0,00 €.
- Budget, participants et export : ajouter un participant par Entrée marche, et un doublon exact est refusé. L'export CSV produit « hiver-a-montreal-fictif-budget.csv » (BOM, point-virgule, 9 colonnes, formules neutralisées) et le message « 6 dépenses exportées au format CSV. ».
- États vides : le budget vide affiche « Ton budget, à ton rythme » ; une étape vide affiche « Rien à préparer ici, pour l'instant » ; la carte des avances est masquée sans payeur.
- Fenêtre Dépense : Tab reste dans la fenêtre, Échap ferme et rend le focus à la ligne de la dépense. Sur téléphone, le contenu défile et « Enregistrer » est atteignable.
- Contrastes des petits textes du budget : 5,4:1 à 7,7:1, en clair comme en sombre.
- Noms lus : aucun bouton sans nom sur Préparatifs ni sur Budget. Les cases portent le nom du préparatif, les lignes de dépense ont un nom complet, la barre de progression est nommée et aucune image n'est sans texte.
- Connexion de Léa (formulaire, mot de passe importé de donnees.mjs) et passage d'un séjour à l'autre : Montréal, Bretagne (« Séjour chargé depuis Firebase. ») et « Idées pour l'été ».
- Aucun défilement horizontal ni élément qui dépasse sur les 9 écrans de la zone (3 onglets, fenêtres Billet, Vol avec résultat, Transport, Info, choix vol/transport, filtres ouverts), aux 10 combinaisons de 320 à 1920 px en clair et en sombre, ni avec des noms très longs à 320 et 375 px.
- Aucune erreur dans la console dans toute la zone, sauf la ligne réseau 503 du navigateur dans le scénario ZZ9999 (« service indisponible »), attendue pour ce cas.
- Aucun appel au vrai Worker de vols : les 3 recherches passent par POST 127.0.0.1:8015/__fictif/vols/api/flight-search.
- Réservations : compteur (« 2 sur 2 », « 1 sur 2 », « 0 sur 2 », « 0 réservation »), recherche (« hockey »), filtres par statut (À réserver, Confirmées, Annulées), « Filtres (1) », état vide filtré avec « Effacer les filtres », tri par date et par nom, bouton « Effacer ».
- Réservation : ajout par le « + » de la barre du haut, modification (statut À réserver → Confirmée, badge mis à jour), suppression depuis la fenêtre avec le bandeau « Supprimé : « … » » et « Annuler » qui la rétablit ; date et heure tapées recopiées dans les sélecteurs.
- « Ouvrir le billet » : lien https correct, target=_blank, rel=noopener.
- « Partager » sans partage natif : copie dans le presse-papiers et message « Les détails de la réservation ont été copiés. » (texte copié complet et propre).
- Export CSV : fichier hiver-a-montreal-fictif-reservations.csv, avec BOM, séparateur « ; », bons en-têtes et bon contenu ; message « Ajoute une réservation pour créer un fichier CSV. » quand la liste est vide.
- Vols : ZZ1234 et ZZ1235 affichés, détail dépliable à la souris (PNR, sièges, appareil, escale, lien du billet électronique) ; modification d'un vol (sièges) ; suppression avec « Annuler ».
- Recherche de vol : numéro invalide (« Saisis un numéro de vol valide… »), date manquante (« Choisis d'abord la date de départ du vol. »), ZZ1234 (1 résultat), ZZ0000 (« Aucun vol trouvé pour cette date. »), ZZ9999 (« Service de vol fictif indisponible »), « Choisir » qui remplit le formulaire, enregistrement du vol ; tout cela marche aussi au clavier (Tab, Entrée).
- Analyse d'un e-mail collé : compagnie, 2 numéros de vol, aéroports, escale (code, durée, heures), terminaux, appareil, PNR, sièges et date reconnus (seul défaut : carnet-12).
- Champs d'escale enregistrés et affichés (« Escale à KEF (2 h 05) · Arrivée 12:20 · Départ 14:25 »).
- Transports : ajout (Métro), affichage, détail, modification (siège), suppression avec « Annuler ».
- Infos utiles : ajout, modification du titre, suppression depuis la fenêtre avec « Annuler » ; lien de source de la Bretagne cliquable (44 px, _blank, noopener noreferrer).
- Carte du séjour : hébergement choisi par défaut ; un trajet hébergement → activité remplit l'iframe (saddr / daddr, à pied) ; le lien « Itinéraire dans Maps » correspond, avec _blank ; la carte Google se charge.
- Onglets Réservations / Vols / Infos utiles sur téléphone : aria-pressed à jour, un seul panneau visible ; le menu « Ajouter » ouvre le bon onglet puis la bonne fenêtre.
- Fenêtres au clavier : focus sur le premier champ à l'ouverture, Tab enfermé dans la fenêtre (Maj+Tab revient au dernier élément), Échap ferme, et le focus revient sur le bouton d'origine quand la liste n'a pas été reconstruite.
- Noms lus : aucun bouton, lien ou image sans nom dans les 3 onglets ; la recherche a une étiquette (aria-label), pas seulement son exemple ; les listes de la carte ont leur étiquette.
- Panneau Partager (Léa, Bretagne) : un lien valide se crée pour nora@exemple.test, sans aucun paramètre fictif-* dans l'adresse ; « Copier le lien » fonctionne ; l'adresse vide, invalide ou sa propre adresse est refusée.
- Retirer Yanis : la fenêtre « Retirer cette personne ? » s'ouvre avec le focus sur Annuler (action dangereuse). Échap annule et rend le focus à « Retirer ». Entrée sur « Retirer » retire Yanis : la liste passe à « 1 personne a accès à ce séjour. » et l'invitation invitation-fictive-yanis est supprimée.
- Séjour Marseille où Léa n'est que membre : le séjour se charge et le panneau Partager est caché (display none).
- Invitation valide pour Sami : la fenêtre « Rejoindre ce séjour ? » est bien nommée, avec le focus sur Rejoindre ; Maj+Tab mène à « Pas maintenant », puis Entrée. « Pas maintenant » laisse le lien réutilisable. Rejoindre charge la Bretagne (« Séjour partagé chargé… ») et retire ?invite de l'adresse. Boutons de 44 px de haut.
- Nora : création du compte depuis le lien, puis « Rejoindre » ; sa fiche membre est créée dans la Bretagne.
- Deux personnes (deux onglets, ?fictif-compte=lea et ?fictif-compte=yanis) : une coche de Léa arrive chez Yanis en moins d'une seconde (« Séjour synchronisé · les changements des autres membres sont à jour. »).
- Conflit forcé : « Deux versions… », puis la fenêtre « Remplacer la version en ligne ? » (Échap annule). « Charger le séjour depuis le cloud » applique bien la version de Léa.
- Refus forcés (getreadyFictif.refuser) : chaque opération affiche un message et les modifications restent sur l'appareil. Après toutAccepter et une nouvelle modification, la synchronisation reprend.
- Retour du réseau sans rechargement : l'écriture en attente part (« Séjour synchronisé avec Firebase. »).
- Aucun débordement horizontal sur les 10 combinaisons (320, 375, 768, 1280 et 1920, en clair et en sombre) pour : Réglages avec Compte, Partager, lien et membres ; Réglages en membre (Marseille) ; la note de synchronisation de l'accueil ; la fenêtre « Rejoindre ce séjour ? » ; le choix « Deux versions ».
- Aucune erreur dans la console pendant les parcours normaux. Les seules erreurs viennent de console.error volontaires lors des refus forcés, plus partage-sync-25.
- Noms lus corrects : champ « Inviter une personne par e-mail » (son étiquette, pas son exemple), « Lien d'invitation », « Retirer yanis@exemple.test du séjour », fenêtres nommées par leur titre.

## Pas encore couvert par le tour

- axe et Lighthouse jamais lancés, alors que c'est un critère de fin de phase 1 (axe sans problème sérieux, Lighthouse mobile ≥ 90 et accessibilité ≥ 95).
- Vrais téléphones (Safari iOS, Chrome Android), appli installée, Firefox et Safari sur ordinateur : seulement Chrome invisible en émulation.
- Vrais lecteurs d'écran (VoiceOver, NVDA, TalkBack) et annonce des zones role=status : seulement l'arbre d'accessibilité de Chrome.
- PWA : vrai service worker (le mode fictif sert un service worker neutre), installation, ouverture de toute l'appli hors connexion, mise à jour du cache.
- Écran « Hors connexion : ce séjour n'est pas encore sur cet appareil. » jamais atteint (cache du faux SDK).
- États « Chargement… », « Chargement impossible » et « Liste partielle » de la grille « Mes séjours » jamais atteints.
- Fenêtre « Une info / Un billet » (#modal-choose-info-type) jamais ouverte : son seul bouton est masqué (T44).
- Fenêtre « Initialiser ce séjour avec ces données ? » (appareil partagé, puis « Sauvegarder ce séjour ») jamais ouverte.
- Séjour « Anniversaire à Marseille » (Léa membre) : Itinéraire, Préparatifs, Budget et Carnet non parcourus en tant que membre, ni la propagation de ces modifications vers Yanis.
- Message « Météo indisponible » (option --sans-externe) et mode --sans-importmap non essayés.
- Anciens liens ?demo=lisbonne et ?demo=newyork (redirection vers ?demo=japon) et &reset=1 non essayés ; démo ?demo=japon pas balayée page par page aux 10 combinaisons.
- Zoom du texte à 200 % et téléphone en paysage (par exemple 812×375) non testés.
- prefers-reduced-motion du système (seul l'interrupteur Animations a été essayé) et changement du thème du système pendant que l'appli est ouverte en mode Auto (sauf l'écran de connexion).
- Boutons du guide « Pour bien démarrer » non cliqués ; sélecteurs natifs de date et d'heure non pilotés (dates tapées par script).
- Lien court maps.app.goo.gl (relais allorigins), contenu réel des cartes Google, import du .ics et du CSV dans de vraies applis.
- Parts décimales avec virgule (« 0,5 ») dans un navigateur réglé en français.
- Règles Firestore réelles, vrai SDK, deux vrais appareils, vrai e-mail de réinitialisation : phase 2, à l'émulateur.

## Doublons fusionnés

- T1 ← connexion-1, accueil-sejours-7, partage-sync-3 (même cause : js/firebase-sync.js:1011)
- T4 ← accueil-sejours-5, itineraire-2, preparatifs-budget-7, carnet-3 (Enregistrer silencieux quand un champ manque)
- T6 ← itineraire-4, accueil-sejours-29 (dates changées sans déplacer les journées)
- T10 ← connexion-5, connexion-4 (attribut hidden ignoré par la couche epure)
- T14 ← connexion-6, partage-sync-6, partage-sync-5, carnet-1, itineraire-6 (blocs restés clairs en mode sombre)
- T17 ← connexion-3, partage-sync-18, accueil-sejours-24 (erreurs du même gris que les autres messages)
- T18 ← itineraire-10, preparatifs-budget-4, carnet-6, connexion-11, accueil-sejours-14, accueil-sejours-15, partage-sync-14 (focus perdu après une action)
- T19 ← accueil-sejours-4, preparatifs-budget-3, carnet-7, partage-sync-13, connexion-12 (ordre clavier différent de l'ordre affiché)
- T23 ← connexion-13, accueil-sejours-19, itineraire-8, preparatifs-budget-16, carnet-8, partage-sync-12 (cibles tactiles sous 44 px)
- T25 ← accueil-sejours-1, carnet-10 (icônes Font Awesome décentrées ; l'icône de itineraire-6 aussi)
- T27 ← itinerary-7, carnet-5, carnet-19, accueil-sejours-32, accueil-sejours-18, preparatifs-budget-11 (restes de la palette verte)
- T28 ← itineraire-9, carnet-20 (champs « Choisir » coupés, extension du défaut déjà noté)
- T32 ← connexion-9, connexion-19, partage-sync-7 (textes techniques Firebase/cloud)
- T39 ← connexion-27, preparatifs-budget-26, partage-sync-26 (déjà noté : choix de version sur navigateur neuf)
- T40 ← connexion-14, accueil-sejours-9, partage-sync-16 (largeurs des cartes de Réglages)
- T41 ← itineraire-12, partage-sync-15 (Entrée ne valide pas ; aussi la partie Entrée de preparatifs-budget-7)
- T42 ← itineraire-13, carnet-18 (messages d'export et de partage périmés)
- T43 ← accueil-sejours-27, itineraire-14 (bandeau du bas coupé et formulations)
- T44 ← itineraire-17, carnet-16 (bouton flottant masqué, états vides sans action)
- T45 ← accueil-sejours-21, partage-sync-23 (« Séjour principal »)
- T46 ← connexion-22, partage-sync-22 (aria-label du sélecteur de séjour)
- T103 ← connexion-26, partage-sync-25 (erreur console hors connexion)
- T104 ← connexion-28, partage-sync-27 (déjà noté : membres vides jusqu'à Actualiser)
