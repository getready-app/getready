# Publier les nouvelles règles d'accès — guide pas à pas

> **Règles n° 1 publiées le 20/12/2026.** Ce guide resservira pour les règles n° 2.
> Préparé le 19/12/2026. **C'est Mohamed qui publie**, dans sa console Firebase. Durée : environ 15 minutes. Coût : 0 €.
> Les règles décident qui peut lire et modifier les séjours. Les publier ne change ni les séjours, ni les comptes, ni le site.

## Ce que ça change

| | Aujourd'hui en ligne (règles du 14/11) | Après |
|---|---|---|
| Ton séjour principal et ses membres | marche | marche pareil |
| Créer un deuxième séjour | refusé | marche |
| Inviter quelqu'un à un deuxième séjour | impossible | marche, et l'invitation n'ouvre **que** ce séjour |
| Retirer une personne dont l'invitation a déjà disparu | échoue | marche |
| Visiteur sans compte | rien | rien |

**La faille, précisément.** Une invitation à un séjour ouvrait aussi le séjour principal. Avec les règles publiées aujourd'hui, l'appli ne peut pas créer de deuxième séjour, donc pas d'invitation de ce type : en pratique, le risque actuel est faible. C'est en publiant les règles du 17/11 sans correction que la faille se serait vraiment ouverte. Les nouvelles règles ajoutent les séjours multiples **et** la correction.

**Vérifié à l'émulateur**, sur le Mac, sans toucher à Firebase : les nouvelles règles, avec l'appli en développement **et** avec le code du site en ligne (version du 26/11).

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

5. Compare-la avec la version attendue :

```bash
diff -wB ~/Documents/Moi/ProjetBTS/regles-firebase-avant.txt ~/Documents/Moi/ProjetBTS/GetReady/docs/firebase/regles-publiees-2026-11-14.rules && echo "IDENTIQUE"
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
   - il y a **136 lignes** (une de plus, vide, ne gêne pas) ;
   - aucune erreur n'est signalée en rouge.
4. Clique sur **Publier** (*Publish*).

Firebase annonce jusqu'à **1 minute** pour les nouvelles demandes, et jusqu'à **10 minutes** pour les pages déjà ouvertes.

## 3. Vérifier sur le site en ligne

Attends une minute, puis **recharge** https://getready-app.github.io/getready/ en étant connecté.

1. **Ton séjour principal s'ouvre**, avec ses informations.
2. **Accueil, « Mes séjours »** : la mention « Liste partielle » a disparu. Avec un seul séjour, toute la section disparaît : c'est normal.
3. **Une petite modification** (coche puis décoche un préparatif), puis recharge : elle est gardée.
4. **Réglages → « Partager le séjour » → « Actualiser »** : tu reconnais toutes les personnes de la liste. Quelqu'un que tu ne reconnais pas : bouton « Retirer ».
5. **Si quelqu'un partage ton séjour**, demande-lui de recharger et de vérifier qu'il le voit toujours.

N'essaie pas de créer un séjour « pour voir » : le site en ligne ne sait pas encore supprimer un séjour (la version préparée sur le Mac, oui).

## 4. Revenir en arrière, si besoin

Si ton séjour ne s'ouvre plus, ou si une modification est refusée **après 10 minutes et un rechargement** :

```bash
LC_CTYPE=UTF-8 pbcopy < ~/Documents/Moi/ProjetBTS/regles-firebase-avant.txt
```

Puis, dans la console : `Cmd + A`, `Cmd + V`, **Publier**. Tes séjours ne sont pas effacés. Un deuxième séjour créé entre-temps serait seulement inaccessible, jusqu'à la prochaine publication des nouvelles règles.

## Après

Dis à l'agent : « les règles sont publiées », avec ce que tu as vu à l'étape 3. Il le notera et passera à la suite.

## Ce que ces règles ne font pas encore

- Vérifier que la personne possède vraiment son adresse e-mail (M2) : prêt, pour la 2e publication (ci-dessous).
- Contrôler le contenu et la taille de ce qui est enregistré (M3) : prêt, pour la 2e publication.
- Empêcher deux personnes d'écraser leurs modifications (C1) : c'est dans le code de l'appli, pas dans les règles.

## Plus tard : la 2e publication (adresse confirmée, contenu contrôlé, droit d'effacer ses données)

Ces règles sont prêtes dans `docs/firebase/regles-publication-2.rules`. **Ne les publie pas maintenant** : le site en ligne n'envoie pas encore l'e-mail de confirmation, donc plus personne ne pourrait accepter une invitation.

À publier seulement quand ces trois points sont vrais :

1. la nouvelle version du site est en ligne ;
2. un compte de test y a reçu l'e-mail de confirmation et touché son lien ;
3. la 1re publication est faite et vérifiée ;
4. les séjours déjà en ligne passent les nouveaux contrôles : ouvre chacun des tiens et note s'il est très gros ou ancien. On le vérifiera ensemble, sans rien modifier.

Les membres déjà entrés dans un séjour et les organisateurs ne voient aucune différence. Ces règles permettent aussi de quitter un séjour et de supprimer son compte : avant cette publication, le nouveau site répond « pas possible pour le moment », sans rien effacer.

## Pour l'expliquer à l'oral

« Les règles Firestore sont vérifiées par le serveur à chaque lecture et à chaque écriture : même quelqu'un qui modifie le code du site dans son navigateur ne peut pas les contourner. J'ai trouvé une faille dans mes invitations, je l'ai reproduite par des tests, corrigée, puis j'ai vérifié que l'ancienne version du site marchait toujours avant de publier. »

Sources : https://firebase.google.com/docs/firestore/security/get-started · https://firebase.google.com/docs/rules/manage-deploy
