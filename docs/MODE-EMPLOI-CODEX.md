# Mode d'emploi — GetReady avec Codex

> Pour Mohamed. Codex lit tout seul `AGENTS.md` (les règles du projet) au début de chaque session ; ce fichier-ci explique les réglages à faire une fois et les textes à coller.

## À faire une seule fois

1. **Ouvrir le projet dans Codex.** Ajoute le dossier `~/Documents/Moi/ProjetBTS/GetReady` comme projet (il a changé de place en décembre 2026 : si Codex ouvre l'ancien, rajoute-le) et travaille en mode **Local** (pas Worktree, pas Cloud). Ainsi, chaque modification arrive directement dans ton dossier, et tu la vois dans VS Code.
2. **Vérifier que Codex a lu les règles.** Demande-lui : « Quelles instructions de projet as-tu chargées ? ». Il doit citer `AGENTS.md`. Sinon, redémarre Codex depuis le dossier GetReady.
3. **Navigateur pour vérifier le site.** Codex a un navigateur intégré : c'est lui qu'il utilise pour regarder le site en local (`http://localhost:8000/?demo=japon`). Pour les vérifications sur plusieurs tailles d'écran, tu peux aussi lui demander : « Ajoute le serveur MCP Playwright (@playwright/mcp) à ma configuration Codex », puis redémarrer Codex (il faut Node.js ; Codex te dira s'il manque).
4. **Utilisation de l'ordinateur (pour la console Firebase).** Dans les réglages de Codex, rubrique *Computer Use*, installe le module, puis autorise *Enregistrement de l'écran* et *Accessibilité* dans les Réglages Système du Mac. Si l'option n'apparaît pas pour ton pays, pas grave : Codex te donnera les étapes Firebase et tu cliqueras toi-même.
5. **Ce qui reste ouvert pendant qu'il travaille.**
   - La console Firebase dans ton navigateur, **déjà connectée** : Codex ne se connecte jamais à ta place.
   - VS Code sur le dossier GetReady, pour suivre les changements.
   - Le Terminal n'est pas nécessaire : Codex a son propre terminal intégré.
6. **Approbations.** Pour la première session, garde le réglage par défaut : Codex te demande avant d'agir hors du dossier. Pour chaque modification dans la console Firebase, il doit de toute façon te décrire l'action et attendre ton « oui » (règle n° 2 de `AGENTS.md`).
7. **Un seul outil à la fois** sur une même branche : n'utilise pas Claude et Codex en même temps sur le projet.

## Prompt de démarrage (première session Codex)

Copie-colle tout le bloc :

```
Reprends le travail sur GetReady en suivant AGENTS.md. Lis les deux dernières entrées de docs/JOURNAL.md, docs/FEUILLE-DE-ROUTE.md et docs/decisions/0001-architecture.md, puis lance git status et git log -5. Résume-moi en 3 lignes où on en est.
Ensuite :
1. Pose-moi les 5 questions de la section « Questions à valider » de 0001 et note mes réponses dans le journal.
2. Aide-moi pour le point 0 de docs/A-ACTIVER-PLUS-TARD.md (exemption d'index Firestore et comparaison des règles publiées avec firestore.rules). Décris-moi chaque action avant de la faire dans la console Firebase et attends mon « oui ». Ne publie aucune règle.
3. Si j'ai validé le lot 0.5, crée la branche lot-0-5-correctifs et commence par son étape 1.
Avant de t'arrêter, mets à jour le journal et la feuille de route, puis fais un commit local (pas de push).
```

## Prompt de reprise (toutes les sessions suivantes)

À coller au début de chaque nouvelle conversation :

```
Reprends le travail sur GetReady. Relis d'abord NOTES_PROJET.md, puis AGENTS.md, les deux dernières entrées de docs/JOURNAL.md et docs/FEUILLE-DE-ROUTE.md, puis vérifie git status. Résume-moi en 3 lignes où on en est, puis enchaîne sur la prochaine étape notée dans le journal. Avant de t'arrêter, mets à jour NOTES_PROJET.md, le journal et la feuille de route, puis fais un commit local (pas de push).
```

## À savoir

- **Une conversation par lot.** Quand elle devient longue, ouvre une nouvelle conversation et colle le prompt de reprise : le carnet de bord garde tout.
- **Transfert sur GitHub** : c'est toi qui le fais. Méthode conseillée et précautions : `docs/A-ACTIVER-PLUS-TARD.md`, point « Transférer le travail sur GitHub ». Le site en ligne ne change que quand `main` change sur GitHub : pour que les correctifs du lot 0.5 protègent les vrais utilisateurs, transfère-les dès que ce lot est validé.
- **Ne colle jamais une clé** (OpenAI, RapidAPI…) dans la conversation ni dans le code.
- **Si tu reviens à Claude** : `CLAUDE.md` importe `AGENTS.md`, donc les mêmes règles s'appliquent.
