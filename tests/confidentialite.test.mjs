// Page de confidentialité et mentions légales (RGPD) : complète, à jour avec le code, lisible sans compte ni script.
import assert from 'node:assert/strict';
import { readFile } from './aides/lire-site.mjs';
import test from 'node:test';
import { informationsManquantes } from '../outils/avant-publication.mjs';
import { creerServeur } from '../outils/donnees-fictives/serveur.mjs';

const lire = chemin => readFile(new URL(`../${chemin}`, import.meta.url), 'utf8');
const [page, index, sync, app] = await Promise.all(['confidentialite.html', 'index.html', 'js/firebase-sync.js', 'js/app.js'].map(lire));
const texte = page.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

test('chaque service que la page d’accueil peut contacter est expliqué : une nouvelle adresse oblige à mettre la page à jour', () => {
    const regle = index.match(/Content-Security-Policy" content="([^"]+)"/)[1];
    const services = {
        'googleapis.com': 'Google Firebase', 'www.google.com': 'Google Maps', 'maps.google.com': 'Google Maps', 'api.open-meteo.com': 'Open-Meteo',
        'open.er-api.com': 'ExchangeRate-API', 'workers.dev': 'Cloudflare et AeroDataBox',
        'tiles.openfreemap.org': 'OpenFreeMap', 'photon.komoot.io': 'Photon'
    };
    for (const [, hote] of regle.matchAll(/https:\/\/([^\s;]+)/g)) {
        const nom = Object.entries(services).find(([fin]) => hote.endsWith(fin))?.[1];
        assert.ok(nom, `service inconnu : ${hote}. L’ajouter à confidentialite.html et à ce test`);
        assert.ok(page.includes(`<dt>${nom} — `), nom);
    }
});

test('ce que la page promet existe dans l’appli, sous le même nom', () => {
    for (const bouton of ['Supprimer ce séjour', 'Supprimer mon compte', 'Effacer aussi mes séjours de cet appareil']) assert.ok(sync.includes(bouton) && texte.includes(bouton), bouton);
    for (const bouton of ['Copie de secours', 'Télécharger une copie']) assert.ok(index.includes(bouton) && texte.includes(bouton), bouton);
    assert.match(sync, /7 \* 24 \* 60 \* 60 \* 1000/);
    assert.match(texte, /le lien marche 7 jours/);
    assert.doesNotMatch(app + sync + index, /document\.cookie|google-analytics|gtag\(|plausible|matomo|geolocation/i, 'ni cookie, ni mesure d’audience, ni position');
});

test('mentions obligatoires : responsable, contact, finalités, base, durées, droits, CNIL, éditeur et hébergeur', () => {
    for (const mention of [/Mohamed Aiteur/, /article 6\.1\.b/, /Combien de temps/, /plainte à la CNIL/, /directeur de la publication/, /GitHub, Inc\., 88 Colin P\. Kelly/, /hors de l’Union européenne/]) assert.match(texte, mention);
});

test('page autonome : aucun script, aucun contenu extérieur, gardée hors connexion, ouverte sans perdre le formulaire', async () => {
    assert.doesNotMatch(page, /<script|\son[a-z]+=|<iframe|style="/i);
    assert.match(page, /default-src 'none'/);
    for (const [, adresse] of page.matchAll(/<(?:link|img)\b[^>]*(?:href|src)="([^"]+)"/g)) assert.doesNotMatch(adresse, /^(?:https?:)?\/\//);
    const sw = await lire('sw.js');
    for (const fichier of ['confidentialite.html', 'css/confidentialite.css']) assert.ok(sw.includes(`'./${fichier}'`));
    assert.equal(index.match(/<a href="confidentialite\.html" target="_blank" rel="noopener">/g).length, 2, 'écran de connexion et Réglages');
    const niveaux = [...page.matchAll(/<h([1-6])/g)].map(titre => Number(titre[1]));
    assert.ok(niveaux[0] === 1 && niveaux.filter(niveau => niveau === 1).length === 1 && niveaux.every((niveau, i) => i === 0 || niveau <= niveaux[i - 1] + 1));
});

test('avant la mise en ligne : ce qui manque est signalé, et bien visible sur la page', () => {
    assert.deepEqual(informationsManquantes('<b data-a-completer="contact">x</b><i data-a-completer="contact">y</i>'), ['contact']);
    assert.deepEqual(informationsManquantes('<p>complet</p>'), []);
    for (const [, contenu] of page.matchAll(/data-a-completer="[^"]+">([^<]*)</g)) assert.match(contenu, /à compléter/);
    assert.deepEqual(informationsManquantes(page), [], 'page complète depuis le 20/12/2026');
    const contacts = [...page.matchAll(/<a href="mailto:([^"]+)">([^<]+)<\/a>/g)];
    assert.ok(contacts.length === 2 && contacts.every(([, lien, visible]) => lien === visible && lien === contacts[0][1]), 'même adresse aux deux endroits');
    assert.equal((texte.match(/à compléter/g) || []).length, (page.match(/data-a-completer=/g) || []).length, 'rien à compléter sans être signalé');
});

test('mode fictif : la page est servie telle quelle, les autres pages HTML restent refusées', async () => {
    const serveur = await creerServeur({ port: 0 });
    try {
        const reponse = await fetch(`${serveur.url}/confidentialite.html`);
        assert.deepEqual([reponse.status, await reponse.text()], [200, page]);
        assert.notEqual((await fetch(`${serveur.url}/docs/maquettes/accueil-epure.html`)).status, 200);
    } finally {
        await serveur.fermer();
    }
});
