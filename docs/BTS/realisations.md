# Réalisations GetReady — dossier pour le BTS SIO SLAM

> Pour chaque lot : ce qui a été fait, pourquoi, avec quelles technologies et quelles compétences.
> But : que tu comprennes le travail et que tu puisses le présenter et le défendre à l'oral.
> Compétences : référentiel BTS SIO de 2019 (blocs 1, 2 option SLAM, 3). Vérifie avec ton établissement le référentiel et les attendus de l'épreuve E6 pour ta session (l'épreuve s'appuie sur deux réalisations professionnelles).

---

## Lot 0 — Mémoire du projet et audit (06/12/2026)

### Le problème de départ

GetReady fonctionnait et était en ligne, mais :
- tout le code tenait dans quelques très gros fichiers (5 738 lignes pour `app.js`), difficiles à faire évoluer sans casser quelque chose ;
- personne n'avait mesuré objectivement la qualité du site (accessibilité, performance, sécurité) ;
- une IA ne se souvient de rien d'une conversation à l'autre : sans notes, chaque session repartait de zéro.

### Ce qui a été fait

1. **Une mémoire écrite dans le dépôt.** `AGENTS.md` (lu automatiquement par l'agent de code à chaque session, que ce soit Codex ou Claude), un carnet de bord (`docs/JOURNAL.md`), une feuille de route à cases à cocher, des fiches de décision et ce dossier. C'est ce qu'on appelle de la **documentation de projet** : n'importe qui (toi, un développeur, un jury) peut comprendre où en est le projet et pourquoi les choix ont été faits.
2. **Un audit complet**, c'est-à-dire un état des lieux objectif, avant de changer quoi que ce soit :
   - **tests automatisés** existants lancés : 180 sur 180 réussis ;
   - **tests dans un vrai navigateur** piloté par un programme (Playwright) : 6 pages × 3 tailles d'écran (téléphone 375 px, tablette 768 px, ordinateur 1366 px) × mode clair et sombre × 2 démos = 72 vérifications, plus 13 fenêtres testées au clavier ;
   - **accessibilité** mesurée avec axe (outil de référence) et Lighthouse (outil de Google) : 87/100 ;
   - **performance** mesurée avec Lighthouse : 51/100 sur mobile ;
   - **relecture de sécurité** : règles d'accès à la base de données, gestion des clés, services tiers.
3. **Un classement des problèmes par gravité** (critique, élevée, moyenne, faible), pour traiter d'abord ce qui peut faire perdre des données ou bloquer un utilisateur.
4. **Une proposition d'architecture** (`docs/decisions/0001-architecture.md`) : comment moderniser l'application **sans la réécrire d'un coup**, avec deux alternatives comparées.
5. **Une relecture indépendante** (revue de code) : un second relecteur, qui n'avait pas écrit l'audit, a revérifié chaque constat dans le code. Il a confirmé l'essentiel, corrigé quelques chiffres et trouvé trois problèmes de plus (dont une faille dans les règles d'invitation). C'est la pratique des équipes professionnelles : on ne valide pas son propre travail seul.
6. **Une vérification sur le site en ligne**, qui a révélé que la liste des séjours ne se charge pas entièrement en production (index manquant, règles publiées différentes de celles du dépôt). D'où un **lot 0.5 de correctifs urgents** avant la grande refonte.

### Ce qu'on a découvert (exemples à raconter)

- **Le plus grave :** quand deux personnes modifient le même séjour en même temps, la dernière sauvegarde efface celle de l'autre. Cause : l'appli renvoie tout le séjour à chaque sauvegarde au lieu de la seule modification. C'est un problème classique de **concurrence** (accès simultanés à une même donnée).
- **Une invitation donnait trop de droits** : les règles d'accès ne vérifiaient pas pour quel séjour l'invitation avait été créée. Une personne invitée à un séjour pouvait s'ajouter au séjour principal du propriétaire. C'est un problème de **contrôle d'accès** (principe du moindre privilège).
- **Hors connexion, les icônes disparaissent**, car elles viennent d'un serveur externe (CDN) que l'appli ne garde pas en mémoire. Pour une appli de voyage utilisée sans réseau, c'est important.
- **Si Firebase ne répond pas, l'appli reste bloquée** sur l'écran de connexion, même si les données sont déjà dans le téléphone : c'est un problème de **disponibilité**.
- **Points forts :** les données saisies sont systématiquement « échappées » avant affichage (protection contre l'injection de code, XSS), la clé du service de vols n'est jamais dans le site mais sur un serveur relais, les invitations utilisent des jetons aléatoires qui expirent.

### Pourquoi ces choix

- **Auditer avant de coder :** on ne corrige bien que ce qu'on a mesuré. L'audit sert aussi de point de comparaison pour prouver plus tard que le site s'est amélioré (avant / après).
- **Migration progressive plutôt que réécriture :** le site est en ligne et des données existent peut-être déjà. Tout refaire d'un coup risquerait de tout casser pendant des semaines ; lot par lot, le site marche à chaque étape.
- **Une validation humaine sur l'architecture :** c'est la décision la plus coûteuse à défaire, donc c'est toi qui la valides.

### Technologies et outils rencontrés

| Outil | À quoi il sert |
|---|---|
| Git (branches, commits) | historique du code, une branche par lot pour travailler sans casser `main` |
| `node:test` | tests automatisés intégrés à Node.js |
| Playwright | piloter un navigateur par programme pour tester comme un utilisateur |
| axe-core | détecter automatiquement les problèmes d'accessibilité (WCAG) |
| Lighthouse | noter performance, accessibilité, bonnes pratiques et référencement |
| Firebase Auth / Firestore | comptes utilisateurs et base de données en ligne, avec règles d'accès |
| Cloudflare Workers | petit serveur relais qui cache la clé du fournisseur de vols |
| PWA (service worker, manifest) | application installable qui fonctionne en partie hors ligne |

### Compétences mobilisées

- **Bloc 1 — Support et mise à disposition de services informatiques**
  - *Travailler en mode projet* : feuille de route, lots, carnet de bord, fiches de décision.
  - *Gérer le patrimoine informatique* : inventaire du code, des services utilisés, des dépendances et de leurs licences.
  - *Mettre à disposition des utilisateurs un service informatique* : vérification que le service en ligne reste disponible (problème E2) et utilisable sur tous les écrans.
- **Bloc 2 — Conception et développement d'applications (SLAM)**
  - *Assurer la maintenance corrective ou évolutive d'une solution applicative* : audit, classement des anomalies, plan de correction.
  - *Concevoir et développer une solution applicative* : proposition d'architecture cible et comparaison de solutions techniques.
  - *Gérer les données* : analyse du modèle de données (dates sans année, document unique réécrit à chaque sauvegarde) et plan de migration sans perte.
- **Bloc 3 — Cybersécurité des services informatiques**
  - *Assurer la cybersécurité d'une solution applicative et de son développement* : relecture des règles Firestore, protection XSS, gestion des secrets.
  - *Protéger les données à caractère personnel* : repérage d'un service tiers qui reçoit des liens saisis par l'utilisateur, plan RGPD.
  - *Garantir la disponibilité, l'intégrité et la confidentialité des services et des données* : risque d'écrasement entre collaborateurs (intégrité), blocage si Firebase est indisponible (disponibilité), invitations et e-mail non vérifié (confidentialité).

### Pour l'oral : questions qu'on pourrait te poser

- *Pourquoi ne pas tout réécrire avec un framework moderne ?* → risques pour les données et pour le site en ligne ; la migration progressive garde un site fonctionnel à chaque étape (voir 0001).
- *Comment avez-vous mesuré la qualité ?* → tests automatisés, Playwright sur 72 combinaisons, axe, Lighthouse, avec des chiffres « avant » qui serviront de comparaison.
- *Quel est le problème le plus grave et comment le corriger ?* → l'écrasement entre collaborateurs ; solution prévue au lot 2 : n'envoyer que les éléments modifiés ou fusionner, et tester les règles d'accès avec l'émulateur Firebase.

### Petit lexique

- **Audit** : état des lieux objectif et mesuré.
- **Accessibilité (WCAG)** : règles pour qu'un site soit utilisable par tous, y compris au clavier, avec un lecteur d'écran ou une mauvaise vue.
- **CDN** : serveur externe qui fournit des fichiers communs (ici les icônes).
- **Migration de données** : transformer des données d'un ancien format vers un nouveau sans rien perdre.
- **Store** : endroit unique où l'application garde l'état des données, que toutes les parties consultent.
- **Service worker** : script qui permet à une appli web de fonctionner hors ligne et de se mettre à jour.

---

## Lot 0.5 — Correctifs urgents (en cours, commencé le 06/12/2026)

> Section complétée à la fin du lot. Pour l'instant : l'étape 1 et la réparation en ligne (point 0).

### Réparer la production sans rien casser (point 0)

- **Diagnostic par comparaison :** les règles d'accès publiées dans Firebase ont été recopiées depuis la console et comparées automatiquement (`diff`) au fichier du dépôt. Résultat : la version en ligne date du 14/11 ; la mise à jour du 17/11 (« séjours multiples ») n'avait jamais été publiée. Cela explique l'erreur « permissions insuffisantes » vue en ligne.
- **Index de base de données :** une requête qui cherche « toutes mes appartenances, dans tous les séjours » a besoin d'un **index** (comme l'index d'un livre, il permet de trouver vite sans tout relire). Il a été créé dans la console, après une description précise et ton accord. Vérifié ensuite sur le site en ligne : l'erreur a disparu.
- **Pourquoi ne pas publier tout de suite les règles du dépôt ?** Elles contiennent une faille (E6). Publier sans tester aurait corrigé un problème en laissant une faille de sécurité : on teste d'abord.

### Étape 1 — Prouver les bugs avant de les corriger

- **Émulateur Firebase :** une copie locale de la base de données qui tourne sur le Mac (Java). On peut y tester les règles d'accès avec de faux utilisateurs, sans aucun risque pour les vraies données (projets nommés `demo-…`, qui ne correspondent à aucun vrai projet ; l'outil de test ne parle qu'à l'émulateur).
- **Tests de reproduction :** pour chaque bug (E6, C2, M11), un test décrit le **comportement attendu**. Aujourd'hui il échoue : c'est la preuve que le bug existe. Il est marqué « échec attendu » (`expectFailure`) : la suite reste verte tant qu'il échoue pour la bonne raison. Quand la correction sera faite, il passera, et l'outil obligera à retirer la marque : c'est la preuve qu'elle marche. C'est l'esprit du **TDD** (développement piloté par les tests : le test d'abord, le code ensuite).
- **Test de contrat :** l'appli est testée avec une **simulation** de Firebase (rapide, sans réseau). Pour être sûr que la simulation dit vrai, un test vérifie dans l'émulateur le comportement réel du SDK : quand on enregistre, Firestore affiche tout de suite la modification (« écho local », c'est la **compensation de latence**), puis le serveur confirme ou refuse ; s'il refuse, Firestore revient à l'ancienne version. Le bug C2 vient de là : l'appli prenait l'écho local pour une confirmation.
- **Tests de non-régression :** en plus des bugs, une cinquantaine de tests vérifient que ce qui marche déjà (rejoindre un séjour avec une bonne invitation, refuser une mauvaise adresse ou une invitation expirée, retirer un membre, enregistrer en tant qu'éditeur…) continuera de marcher après la correction.
- **Tester les tests :** une **relecture adverse** (des agents chargés de démolir le travail) a écrit de fausses corrections ; tant qu'une fausse correction passait les tests, on renforçait les tests. Pour les règles, on a aussi fait des **mutations** : retirer une à une les conditions des règles et vérifier que le bon test échoue à chaque fois. 21 constats ont ainsi été trouvés (tests trop faibles, cas oubliés, deux nouveaux bugs), puis intégrés.

### Étape 2 — Corriger la synchronisation, puis faire démolir la correction

- **Le bug (C2)** : l'appli croyait une modification enregistrée dès qu'elle s'affichait (« compensation de latence »), avant la réponse du serveur. Si Firebase refusait, la modification disparaissait sans message. Correction : seule la réponse du serveur confirme ; un refus garde la modification sur l'appareil et l'affiche.
- **Les faux conflits (M11)** : « Deux versions du séjour… » apparaissait alors qu'il n'y avait qu'une seule personne. On a trouvé une cause surprenante **en observant le vrai site** : Firebase renvoie les champs d'un objet dans un autre ordre que celui envoyé, donc deux textes JSON différents pour les mêmes données. Correction : comparer un texte aux clés triées.
- **La contre-relecture** : des agents ont rejoué des parcours réels (changer de séjour pendant un envoi, perdre le réseau, deux appareils) avec le vrai SDK et l'émulateur. Ils ont trouvé deux régressions dans la première correction ; chacune a reçu un test qui échouait avant et passe après. Leçon : une correction de synchronisation se teste en conditions réelles, y compris avec deux réglages de cache du SDK.
- **Une démo honnête** : une seule démonstration, « Printemps au Japon », fictive et annoncée comme telle (règle : une donnée de démo n'est jamais présentée comme réelle).

### Design et UX (06/12/2026)

- **Accessibilité** : 55 champs n'avaient pas d'étiquette reliée (un lecteur d'écran annonçait « champ texte » sans dire lequel) ; des boutons étaient annoncés avec un autre texte que celui affiché (critère WCAG 2.5.3, « le nom contient l'étiquette visible »). Tout est corrigé et protégé par des tests.
- **Écran d'attente** : pendant le chargement d'un séjour, la page vide est inerte et un message s'affiche. Avant, une saisie faite à ce moment pouvait se perdre ou écraser le brouillon d'un autre séjour : un problème de données réglé par un choix d'interface.
- **Lisibilité sur téléphone** : dans l'itinéraire, une tuile décorative prenait la place du texte ; le nom d'une activité passe de 6 lignes à 3.

- **Icônes hors connexion (E1)** : les icônes venaient d'un serveur extérieur (CDN) que le service worker ne garde pas : sans réseau, les boutons devenaient des ronds vides. Elles sont maintenant dans le projet. Démarche : téléchargement accepté par Mohamed (fichiers, source et taille annoncés), **vérification d'intégrité** par empreintes SHA-256 comparées à celles du paquet officiel, respect des licences (CC BY 4.0, OFL 1.1, MIT : fichier de licence fourni avec les polices), puis test réel en coupant le serveur.

### Compétences mobilisées (lot 0.5, étape 2 et design)

- **Bloc 2** — *Assurer la maintenance corrective* : correction guidée par les tests, tests de bout en bout avec le vrai SDK ; *Concevoir et développer une solution applicative* : interface accessible (WCAG), états de chargement et d'erreur.
- **Bloc 3** — *Garantir l'intégrité des données* : aucune modification perdue ni écrasée sans choix de l'utilisateur.

### Compétences mobilisées (lot 0.5, étape 1)

- **Bloc 2** — *Assurer la maintenance corrective* : reproduction des anomalies par des tests avant correction ; *Gérer les données* : comprendre la synchronisation (écho local, confirmation, annulation).
- **Bloc 3** — *Assurer la cybersécurité d'une solution applicative* : test des règles d'accès (contrôle d'accès, moindre privilège) ; *Garantir la disponibilité, l'intégrité et la confidentialité* : correction en production (index) sans exposer de faille.
- **Bloc 1** — *Gérer le patrimoine informatique* : dépendances ajoutées justifiées (licence Apache-2.0, éditeur Google), installées seulement pour les tests.

### Petit lexique (suite)

- **Émulateur** : logiciel qui imite un service en ligne sur sa propre machine, pour tester sans risque.
- **Index (base de données)** : structure qui permet de retrouver rapidement des documents sans tous les lire.
- **Compensation de latence** : afficher une modification tout de suite, avant la réponse du serveur, pour que l'appli paraisse instantanée.
- **Test de non-régression** : test qui vérifie qu'une correction ne casse pas ce qui marchait.
- **Test de mutation** : on abîme volontairement le code (ou les règles) pour vérifier que les tests le remarquent ; un test qui reste vert ne protège rien.
