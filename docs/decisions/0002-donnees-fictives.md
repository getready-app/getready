# 0002 — Données fictives en local pour la phase 1

- **Statut :** **acceptée par Mohamed le 17/12/2026** (proposée le même jour par l'IA). Ses réponses : façon A (faux Firebase local) ; oui au vol fictif dans la démo publique ; vrais appels gratuits pour la météo, les taux et les cartes.
- **Contexte :** demande de Mohamed du 17/12/2026 : « utilise des données fictives (en local) à la place de Firebase, pour qu'on puisse tester l'application sans dépendre de la base de données ».
- **Préparée par :** un inventaire de tous les écrans, trois propositions étudiées chacune par un agent, puis un juge qui a vérifié leurs affirmations dans le code.

**Réalisée le 17/12/2026** : `outils/donnees-fictives/` (mode d'emploi : `LISEZMOI.md`), vol fictif dans `js/app.js` (démo). 405 tests ; émulateur 81/81, dont 11 scénarios qui comparent le faux SDK au vrai.

## Le problème

- Sur 35 écrans et fenêtres, **12 ne sont pas testables** dans la démo `?demo=japon`, et 8 seulement en partie.
- **24 actions** ne peuvent pas être menées au bout en démo. Exemples : connexion, création de compte, mot de passe oublié, panneau Compte, changement de séjour, « Nouveau séjour », Partager, invitations, membres, « Retirer », choix entre deux versions, écran d'attente.
- **Danger actuel :** sur `localhost` **sans** `?demo`, le site parle au **vrai** projet Firebase (getready-77e40). Tester la connexion ou les invitations à la main crée donc de vraies données en production.
- La recherche de vol par numéro appelle le vrai Worker, même dans la démo et sur le site en ligne. Elle consomme le quota gratuit de RapidAPI.

## Les trois façons étudiées

| Façon | Principe | Note du juge | Pour | Contre |
|---|---|---|---|---|
| **A. Faux SDK Firebase** (recommandée) | De faux modules imitent les 22 fonctions du SDK Firebase utilisées par `js/firebase-sync.js`. Ils travaillent sur une base fictive gardée dans le navigateur. Un petit serveur local les branche à la place des vrais. | 8/10 | Le **vrai** code de connexion, de synchronisation et de partage tourne, sans en changer une ligne. Tous les écrans deviennent testables. Rien ne change dans `js/`, `index.html` ni `sw.js`. | Environ 1 300 à 1 600 lignes avec les tests. Les règles d'accès ne sont pas simulées : ce n'est jamais une preuve de sécurité (l'émulateur reste l'outil de la phase 2). |
| B. Démo étendue | Ajouter à la démo des écrans Compte et Partager simulés dans `app.js`. | 4/10 | Pas de serveur à lancer. | Recopie le HTML et les textes de `firebase-sync.js` : on testerait des copies qui peuvent diverger des vrais écrans. Tout ce qui est ajouté à la démo devient public. |
| C. Émulateurs Firebase en local | Brancher le site local sur les émulateurs Auth + Firestore, avec des données fictives pré-chargées. | 5/10 | Le plus fidèle : vrai SDK, vraies règles. | Oblige à modifier la connexion dans `js/firebase-sync.js`, interdit en phase 1. Java à lancer à chaque fois. Ce n'est pas « sans Firebase ». |

## Ce que donnerait la façon A

- **Lancement :** `npm run fictif`, puis http://127.0.0.1:8010. Le port 8000 (vrai mode) et la démo restent inchangés.
- **Sécurité du mode fictif :**
  - il ne s'active que sur 127.0.0.1, par ce serveur ;
  - une règle de sécurité du navigateur (CSP) bloque tout appel aux vrais serveurs Firebase et au Worker ;
  - un bandeau « Données fictives » s'affiche sur chaque page ;
  - des tests automatiques vérifient que rien de tout ça n'arrive dans le site publié.
- **Fichiers :**
  - nouveau dossier `outils/donnees-fictives/` : faux SDK, données, serveur sans dépendance, mode d'emploi ;
  - nouveaux tests ;
  - un script dans `package.json`.
- **Données (toutes inventées) :**
  - comptes `lea@`, `yanis@`, `sami@`, `jules@exemple.test`, plus des adresses qui simulent les erreurs (réseau, trop d'essais, mauvais mot de passe) ;
  - séjours « Road trip en Bretagne (fictif) » (partagé avec Yanis), « Hiver à Montréal (fictif) » (en cours, avec 2 vols ZZ et des dépenses en dollars canadiens), « Idées pour l'été (fictif) » (vide), « Anniversaire à Marseille (fictif) » (séjour de Yanis partagé avec Léa) ;
  - invitations valide, expirée, pour une autre adresse et inconnue ;
  - fichiers d'import valide et invalide ;
  - vols fictifs ZZ1234 (trouvé), ZZ0000 (aucun résultat), ZZ9999 (service indisponible).
- **Prénoms autorisés :** Léa, Yanis, Sami, Jules, Nora. Aucun vrai prénom, pas de Japon ni de Lisbonne, pour ne pas confondre avec le vrai voyage ni avec l'ancienne démo.
- **Interrupteurs pour les cas difficiles :** lenteur, hors connexion, refus d'écriture, panne du SDK, deux personnes dans deux onglets.
- **Appels externes :**
  - météo, taux de change et cartes : vrais appels gratuits (avec des lieux fictifs), sauf avec l'option `--sans-externe` ;
  - le relais allorigins est bloqué ;
  - les tests Playwright utiliseront des réponses fixes.

## Questions pour Mohamed

1. Valider la façon A, à la place de la proposition du 17/12 (« compléter la démo »).
2. Démo publique en ligne : « Rechercher le vol » doit-il renvoyer un **vol fictif** au lieu d'appeler le vrai Worker ? Ce serait un petit changement dans `app.js`.
3. Météo, taux et cartes en mode fictif : garder les vrais appels gratuits pour les essais à la main, avec une option pour les couper ?

## Autres points relevés par l'inventaire

- Dix actions de la liste `ACTIONS` ne sont jamais utilisées : `startEditDay`, `startEditActivite`, `addDayToDestination`, `addInlineDayActivite`, `deleteDay`, `deleteDayActivite`, `sortBillets`, `openEditProgrammeModal`, `setMotionPreference`, `updateBudgetUI`. À vérifier pendant le tour complet.
- En démo, on peut importer une vraie copie, qui s'afficherait sous le bandeau « Données fictives ». Une copie exportée depuis la démo ne porte aucune marque « fictif ».
