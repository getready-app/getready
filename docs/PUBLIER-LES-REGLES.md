# Publier les nouvelles règles d'accès — guide pas à pas

> **Règles n° 3 (rôle lecteur), publiées le 21/12/2026** avec l'accord de Mohamed (« Oui, publie les règles »). Les n° 1 puis n° 2 l'avaient été le 20/12/2026.
> Publier demande l'accord de Mohamed à chaque fois. Durée : environ 15 minutes. Coût : 0 €.
> Les règles décident qui peut lire et modifier les séjours. Les publier ne change ni les séjours, ni les comptes, ni le site.

## Ce que ça change

| | Aujourd'hui en ligne (règles n° 2) | Après (règles n° 3) |
|---|---|---|
| Organisateur, personnes déjà invitées | peuvent modifier | **pareil** (une fiche sans rôle compte comme « Peut modifier ») |
| Invitation « Seulement le voir » | refusée | marche : la personne voit tout, sans rien enregistrer |
| Passer quelqu'un de « Peut modifier » à « Peut seulement voir », et inversement | impossible | l'organisateur seulement, et rien d'autre ne change dans la fiche |
| Lecteur qui range le séjour dans « Mes séjours » | — | permis : c'est la seule chose qu'il peut écrire |
| Visiteur sans compte | rien | rien |

**Ordre conseillé : publier les règles d'abord, le site ensuite.** Le site en ligne aujourd'hui marche avec les règles n° 3 (essayé, voir plus bas). Le nouveau site marche aussi avec les règles n° 2, mais sans le rôle lecteur : une invitation « Seulement le voir » serait refusée, avec un message.

**Vérifié à l'émulateur**, sur le Mac, sans toucher à Firebase : les nouvelles règles avec l'appli en développement (170 essais, deux modes), **et** avec le code du site en ligne.

## Avant de commencer

- Sur le Mac, avec le Terminal et le navigateur où tu es connecté à Firebase.
- Si ce que tu vois ne correspond pas au guide, **arrête-toi avant « Publier »** et demande.

## 1. Garder une copie des règles actuelles

1. Ouvre https://console.firebase.google.com et choisis le projet **getready-77e40**.
2. Dans le menu : **Firestore** (selon l'affichage, sous « Bases de données et stockage »), puis l'onglet **Règles** (*Rules*). Lien direct : https://console.firebase.google.com/project/getready-77e40/firestore/databases/-default-/security/rules
3. Clique dans le texte des règles, puis `Cmd + A` et `Cmd + C`.
4. Dans le Terminal, enregistre cette copie :

```bash
(LC_CTYPE=UTF-8 pbpaste; echo) > ~/Documents/Moi/ProjetBTS/regles-firebase-avant.txt
```

5. Compare-la avec la version attendue (les règles n° 2) :

```bash
diff -wB ~/Documents/Moi/ProjetBTS/regles-firebase-avant.txt ~/Documents/Moi/ProjetBTS/GetReady/docs/firebase/regles-n2-publiees-2026-12-20.rules && echo "IDENTIQUE"
```

- **« IDENTIQUE »** s'affiche : continue.
- D'autres lignes s'affichent : les règles en ligne ont changé depuis, ou la copie est incomplète. **Arrête-toi** et demande.

## 2. Publier les nouvelles règles

1. Copie les nouvelles règles :

```bash
LC_CTYPE=UTF-8 pbcopy < ~/Documents/Moi/ProjetBTS/GetReady/firestore.rules
```

2. Dans la console, clique dans le texte des règles, puis `Cmd + A` et `Cmd + V` : l'ancien texte est remplacé en entier.
3. Vérifie trois choses :
   - la première ligne est `rules_version = '2';` ;
   - il y a **231 lignes** (une de plus, vide, ne gêne pas) ;
   - aucune erreur n'est signalée en rouge.
4. Clique sur **Publier** (*Publish*).

Firebase annonce jusqu'à **1 minute** pour les nouvelles demandes, et jusqu'à **10 minutes** pour les pages déjà ouvertes.

## 3. Vérifier sur le site en ligne

Attends une minute, puis **recharge** https://getready-app.github.io/getready/ en étant connecté.

1. **Ton séjour s'ouvre**, avec ses informations.
2. **Une petite modification** (coche puis décoche un préparatif), puis recharge : elle est gardée.
3. **Réglages → « Partager le séjour » → « Actualiser »** : la liste des personnes s'affiche comme avant.
4. **Si quelqu'un partage ton séjour**, demande-lui de recharger et de vérifier qu'il peut toujours le modifier.

## 4. Revenir en arrière, si besoin

Si ton séjour ne s'ouvre plus, ou si une modification est refusée **après 10 minutes et un rechargement** :

```bash
LC_CTYPE=UTF-8 pbcopy < ~/Documents/Moi/ProjetBTS/GetReady/docs/firebase/regles-n2-publiees-2026-12-20.rules
```

Puis, dans la console : `Cmd + A`, `Cmd + V`, **Publier**. Tes séjours ne sont pas effacés. Une personne déjà passée en « Peut seulement voir » pourrait de nouveau modifier, jusqu'à la prochaine publication des règles n° 3.

## Après

Dis à l'agent : « les règles sont publiées », avec ce que tu as vu à l'étape 3. Il le notera, puis proposera de mettre le site en ligne.

## Historique

- **Règles n° 1** (20/12/2026) : un deuxième séjour, et une invitation qui n'ouvre que son séjour. Copie : `docs/firebase/regles-publiees-2026-12-20.rules`.
- **Règles n° 2** (20/12/2026) : adresse confirmée pour accepter une invitation (M2), contenu contrôlé (M3), droit d'effacer ses données (RGPD). Copie : `docs/firebase/regles-n2-publiees-2026-12-20.rules`.
- **Règles n° 3** (publiées le 21/12/2026) : rôle lecteur. C'est le fichier `firestore.rules`. Publiées avec l'outil Firebase du Mac (déjà connecté), car l'extension Chrome ne répondait pas : copie des règles en ligne lue d'abord (identique aux n° 2), puis `firebase deploy --only firestore:rules`, puis règles en ligne relues (identiques au fichier).
- Ce que les règles ne font pas : empêcher deux personnes d'écraser leurs modifications (C1). C'est dans le code de l'appli.

## Pour l'expliquer à l'oral

« Les règles Firestore sont vérifiées par le serveur à chaque lecture et à chaque écriture : même quelqu'un qui modifie le code du site dans son navigateur ne peut pas les contourner. Pour le rôle lecteur, cacher les boutons ne suffit pas : ce sont les règles qui refusent l'écriture. Je l'ai prouvé par des tests (le lecteur voit, mais chaque tentative d'écriture est refusée), puis j'ai vérifié que l'ancienne version du site marchait toujours avant de publier. »

Sources : https://firebase.google.com/docs/firestore/security/get-started · https://firebase.google.com/docs/rules/manage-deploy
