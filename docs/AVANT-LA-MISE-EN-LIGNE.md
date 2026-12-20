# Avant la mise en ligne — la liste, dans l'ordre

> Préparée le 20/12/2026. Le site en ligne est encore celui du 26/11. **C'est Mohamed qui fait chaque étape marquée « Toi ».**
> Coût : 0 €. Compte environ deux heures, en plusieurs fois si tu veux : entre deux étapes, le site en ligne continue de marcher.

## Pourquoi cet ordre

Les règles n° 1 et le relais marchent avec l'ancien site **et** avec le nouveau : on les met en service d'abord. Les règles n° 2 demandent l'adresse e-mail confirmée, que seul le nouveau site sait envoyer : on les met **après** lui. Dans l'autre sens, plus personne ne pourrait accepter une invitation.

## Étape 1 — Préparer (30 min)

- [ ] **Toi :** glisse `GetReady-copie-2026-12-20.zip` (à côté du dossier GetReady) sur une clé USB ou un disque externe. Copie contrôlée le 20/12, mais encore sur le Mac.
- [x] Adresse de contact donnée le 20/12.
- [x] Lieu de la base : `nam5`, aux États-Unis (lu le 20/12, écrit sur la page).
- [x] Offre de vols confirmée le 20/12 : « BASIC », 400 unités par mois, 2 par recherche. Plafond réglé à 180 recherches.
- [x] `confidentialite.html` complétée le 20/12.
- [x] Page de confidentialité relue et validée par Mohamed le 20/12.
- [x] `npm run avant-publication` répond « Page de confidentialité complète. »

## Étape 2 — Publier les règles n° 1 (15 min)

- [x] Règles n° 1 publiées par Mohamed le 20/12 à 4 h 23, texte en ligne vérifié.
- [x] Ton séjour principal s'ouvre toujours sur le site en ligne, et une modification est gardée (vérifié le 20/12).

## Étape 3 — Mettre le relais en service (15 min)

- [x] Relais en service depuis le 20/12, avec l'accord de Mohamed.
- [x] Une recherche de vol marche sur le site en ligne (vérifié le 20/12).

## Étape 4 — Essayer sur un vrai téléphone, avant de publier (20 min)

`npm run telephone` affiche un lien pour ton téléphone, sur ton Wi-Fi, avec des données fictives.

- [x] Ouvrir un séjour, ajouter une activité, une dépense, un préparatif (iPhone simulé, 20/12).
- [x] Joindre un PDF, le rouvrir après un rechargement (iPhone simulé, 20/12).
- [x] Sur le vrai téléphone de Mohamed : prendre une photo, la joindre, la rouvrir (20/12).
- [x] Le clavier ne cache pas le champ ; rien ne défile sur le côté (iPhone simulé et Chrome, 20/12).

## Étape 5 — Mettre le nouveau site en ligne (10 min)

Le dépôt est public : ces travaux, les notes et le journal le deviennent aussi. Contrôle du 20/12 : aucun mot de passe, aucune clé secrète, aucune adresse e-mail nouvelle.

- [x] **L'agent :** `npm test` et l'émulateur sont verts, `git status` est vide (20/12).
- [x] Branche envoyée par l'agent, à la demande de Mohamed (20/12). La commande, pour mémoire :

```bash
cd ~/Documents/Moi/ProjetBTS/GetReady
```

```bash
git push -u origin phase-2-securite
```

- [x] *Pull Request* n° 25 de `phase-2-securite` vers `main` ouverte (20/12).
- [x] *Pull Request* fusionnée, avec le « oui » de Mohamed (20/12).
- [x] Nouveau site servi, les 50 fichiers comparés (20/12).

## Étape 6 — Vérifier le nouveau site (20 min)

- [x] Sur un appareil **déjà utilisé** : ton séjour s'ouvre sans te reconnecter, avec le nouvel aspect (20/12).
- [x] Modifie un préparatif, recharge : la modification est gardée (20/12).
- [x] **Compte de test** créé avec une autre adresse : l'e-mail de confirmation arrive et son lien marche, avec « Terminer la validation » (20/12).
- [ ] Mode avion : l'appli s'ouvre avec ton séjour. (La démo du site en ligne s'ouvre sans réseau, 20/12.)
- [ ] Sur ton vrai iPhone, ajoute le site à l'écran d'accueil et ouvre-le : l'icône est l'avion violet. (iPhone simulé, 20/12 : l'appli s'ouvre bien ; icône grise à cause du simulateur.)
- [x] Avec le compte de test : crée un séjour, puis supprime-le (20/12).

## Étape 7 — Publier les règles n° 2 (15 min)

Seulement quand l'e-mail de confirmation de l'étape 6 a marché.

- [x] **L'agent :** ton séjour passe les nouveaux contrôles, vérifié sans rien modifier (20/12).
- [x] Règles n° 2 publiées par l'agent, avec le « oui » de Mohamed ; ton séjour s'ouvre et s'enregistre (20/12).
- [x] Le compte de test accepte une invitation, quitte le séjour, puis supprime son compte (20/12).

## Si quelque chose ne va pas

| Étape | Revenir en arrière |
|---|---|
| 2 ou 7 (règles) | remettre les règles n° 1 : `docs/firebase/regles-publiees-2026-12-20.rules` |
| 3 (relais) | impossible de revenir ; augmenter les plafonds, ou couper avec `MAX_PER_DAY = "0"` |
| 5 (site) | sur GitHub, bouton *Revert* de la Pull Request, puis attendre 10 minutes. Si les règles n° 2 sont publiées, remettre d'abord les règles n° 1 |

Les séjours en ligne ne sont effacés par aucun de ces retours.

## Ce qui reste incertain

- L'e-mail de confirmation n'a jamais été essayé en vrai : c'est le rôle de l'étape 6.
- Les textes légaux n'ont pas été relus par un juriste.

## Après, sans urgence

- Restreindre la clé web Firebase au site (`docs/A-ACTIVER-PLUS-TARD.md`, point 4).
- Décider si ton vrai voyage doit être retiré de l'historique public de GitHub.
