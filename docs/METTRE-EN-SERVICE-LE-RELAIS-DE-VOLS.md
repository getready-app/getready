# Mettre en service le relais (vols et liens Google Maps courts) — guide pas à pas

> Préparé le 20/12/2026. **C'est Mohamed qui met en service**, depuis son Mac. Durée : environ 15 minutes. Coût : 0 €.
> Le site n'a pas besoin de changer : l'ancien et le nouveau marchent avec ce relais. Les liens courts passeront par lui quand le nouveau site sera en ligne.
> Essayé le 20/12/2026 sur le moteur de Cloudflare, sur le Mac, avec une fausse clé et un fournisseur simulé.

## Ce que ça change

| | Aujourd'hui | Après |
|---|---|---|
| Une personne | aucune limite | 8 recherches par jour |
| Tout le monde | aucune limite | 20 par jour, 180 par mois |
| La même recherche dans les 10 minutes | consomme le quota | gratuite |
| Lien Google Maps court | lu par AllOrigins, un service public | lu par ton relais, 40 par personne et par jour |
| Compteur en panne | — | recherche refusée, saisie à la main possible |

Quelqu'un qui abuse peut encore atteindre la limite du jour et priver les autres de recherche jusqu'au lendemain. Il ne peut plus épuiser ton quota du mois en une fois.

## 1. Vérifier les limites

Offre gratuite « Basic » d'AeroDataBox (lue le 20/12/2026) : **400 unités par mois**, arrêt net à la limite. Une recherche est comptée ici à 2 unités, donc 200 au plus : le plafond est réglé à **180 par mois**.

1. Sur https://rapidapi.com, vérifie que ton abonnement AeroDataBox est bien « Basic ».
2. Une autre offre : règle `MAX_PER_MONTH` dans `flight-api/wrangler.toml` sous la moitié de ses unités.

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
3. Sur RapidAPI, regarde de combien d'unités l'utilisation a augmenté, et dis-le à l'agent : à 1 unité, le plafond peut monter ; à plus de 2, il faut le baisser.

Si la recherche répond « n'est pas encore configuré », la clé manque : `npx wrangler secret put RAPIDAPI_KEY`.

## Après

Dis à l'agent : « le relais est en service », avec le quota de ton offre.

Sources : https://developers.cloudflare.com/durable-objects/platform/pricing/ · https://developers.cloudflare.com/workers/configuration/versions-and-deployments/rollbacks/
