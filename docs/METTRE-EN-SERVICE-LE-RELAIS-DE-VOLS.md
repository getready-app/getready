# Mettre en service le relais (vols et liens Google Maps courts) — guide pas à pas

> Préparé le 20/12/2026. **C'est Mohamed qui met en service**, depuis son Mac. Durée : environ 15 minutes. Coût : 0 €.
> Le site n'a pas besoin de changer : l'ancien et le nouveau marchent avec ce relais. Les liens courts passeront par lui quand le nouveau site sera en ligne.
> Essayé le 20/12/2026 sur le moteur de Cloudflare, sur le Mac, avec une fausse clé et un fournisseur simulé.

## Ce que ça change

| | Aujourd'hui | Après |
|---|---|---|
| Une personne | aucune limite | 8 recherches par jour |
| Tout le monde | aucune limite | 20 par jour, 200 par mois |
| La même recherche dans les 10 minutes | consomme le quota | gratuite |
| Lien Google Maps court | lu par AllOrigins, un service public | lu par ton relais, 40 par personne et par jour |
| Compteur en panne | — | recherche refusée, saisie à la main possible |

Quelqu'un qui abuse peut encore atteindre la limite du jour et priver les autres de recherche jusqu'au lendemain. Il ne peut plus épuiser ton quota du mois en une fois.

## 1. Choisir les limites

1. Sur https://rapidapi.com, ouvre ton abonnement **AeroDataBox** et note le quota de ton offre, par mois, et ce que coûte une recherche de vol (certaines offres comptent en « unités »).
2. Dans `flight-api/wrangler.toml`, règle `MAX_PER_MONTH` **sous** ce quota. Exemple : 600 unités à 2 unités par recherche → 300 au plus.

## 2. Garder de quoi revenir en arrière

Cloudflare ne permet **pas** de revenir à la version d'avant une fois le compteur ajouté. Pour annuler l'effet de la limite, on augmente les trois nombres et on remet en service. Pour couper la recherche, on met `MAX_PER_DAY = "0"`.

## 3. Mettre en service

Dans le Terminal :

```bash
cd ~/Documents/Moi/ProjetBTS/GetReady/flight-api
```

```bash
npx wrangler login
```

```bash
npx wrangler deploy
```

La première commande `npx` propose de télécharger `wrangler`, l'outil officiel de Cloudflare (environ 280 Mo). Pour la version essayée, écris `wrangler@4.176.0` à la place de `wrangler`. La clé RapidAPI reste enregistrée chez Cloudflare : ne la recopie nulle part.

À la fin, vérifie que la liste affichée contient `FLIGHT_QUOTA` et les trois `MAX_PER_…`. **Une erreur s'affiche : arrête-toi**, l'ancien relais continue de marcher.

## 4. Vérifier

1. Sur le site en ligne, ajoute un vol et lance **une** recherche avec un vrai numéro : le résultat s'affiche comme avant.
2. Relance la même tout de suite : la réponse est immédiate.
3. Sur RapidAPI, l'utilisation n'a augmenté que d'une recherche.

Si la recherche répond « n'est pas encore configuré », la clé manque : `npx wrangler secret put RAPIDAPI_KEY`.

## Après

Dis à l'agent : « le relais est en service », avec le quota de ton offre.

Sources : https://developers.cloudflare.com/durable-objects/platform/pricing/ · https://developers.cloudflare.com/workers/configuration/versions-and-deployments/rollbacks/
