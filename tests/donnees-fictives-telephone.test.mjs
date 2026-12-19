// Mode téléphone du serveur fictif (npm run telephone) : éteint par défaut, code secret, réseau privé, fichiers de l'appli.
import assert from 'node:assert/strict';
import http from 'node:http';
import test from 'node:test';
import { creerServeur, estAdressePrivee, lireArguments, trouverAdresseWifi } from '../outils/donnees-fictives/serveur.mjs';
import { ajouterRandomUUID, verifierEnvironnement } from '../outils/donnees-fictives/firebase/magasin.mjs';

function demander(url, { cookie, host } = {}) {
    return new Promise((resolve, reject) => {
        const req = http.get(url, { headers: { ...(cookie ? { cookie } : {}), ...(host ? { host } : {}) } }, res => {
            let texte = '';
            res.setEncoding('utf8');
            res.on('data', morceau => { texte += morceau; });
            res.on('end', () => resolve({ statut: res.statusCode, entetes: res.headers, texte }));
        });
        req.on('error', reject);
    });
}

test('éteint par défaut : il faut le demander, et le serveur ordinaire ne donne aucun lien', async t => {
    assert.equal(lireArguments([]).telephone, false);
    assert.equal(lireArguments(['--telephone']).telephone, true);
    const serveur = await creerServeur({ port: 0 });
    t.after(() => serveur.fermer());
    assert.equal(serveur.lienTelephone, null);
    assert.equal(serveur.serveur.address().address, '127.0.0.1');
    assert.doesNotMatch((await demander(serveur.url)).texte, /name="getready-telephone"/);
});

test('adresses : réseau privé accepté, adresse publique refusée, et pas de démarrage sans Wi-Fi privé', async () => {
    for (const adresse of ['192.168.1.20', '10.0.0.4', '172.16.3.2', '172.31.0.1', '::ffff:192.168.1.20', '127.0.0.1']) assert.equal(estAdressePrivee(adresse), true, adresse);
    for (const adresse of ['8.8.8.8', '172.32.0.1', '192.169.1.1', '0.0.0.0', '300.1.1.1', '2001:db8::1', '', null]) assert.equal(estAdressePrivee(adresse), false, String(adresse));
    const carte = (address, internal = false) => [{ family: 'IPv4', internal, address }];
    assert.equal(trouverAdresseWifi({ lo0: carte('127.0.0.1', true), utun3: carte('10.8.0.2'), en5: carte('192.168.1.9'), en0: carte('192.168.1.20') }), '192.168.1.20', 'le Wi-Fi d’abord, jamais un VPN');
    assert.equal(trouverAdresseWifi({ en0: carte('8.8.8.8') }), null);
    await assert.rejects(creerServeur({ port: 0, options: { telephone: true, hoteTelephone: '8.8.8.8' } }), /aucune adresse Wi-Fi privée/);
});

test('sans le code, rien n’est servi ; avec lui, un cookie, puis seulement les fichiers de l’appli', async t => {
    const serveur = await creerServeur({ port: 0, options: { telephone: true, hoteTelephone: '127.0.0.1' } });
    t.after(() => serveur.fermer());
    const { url, lienTelephone } = serveur;
    const code = new URL(lienTelephone).searchParams.get('code');
    assert.ok(code.length >= 20);

    for (const chemin of ['/', '/js/app.js', '/css/app.css', '/outils/donnees-fictives/donnees.mjs', '/?code=faux', `/?code=${code}x`, '/js/app.js?code=faux']) assert.equal((await demander(url + chemin)).statut, 403, chemin);
    assert.equal((await demander(url, { cookie: 'getready_telephone=faux' })).statut, 403);
    assert.equal((await demander(lienTelephone, { host: 'pirate.example' })).statut, 403, 'un autre nom est refusé, même avec le code');

    const entree = await demander(lienTelephone);
    assert.equal(entree.statut, 302);
    assert.doesNotMatch(entree.entetes.location, /code/, 'le code quitte l’adresse');
    assert.match(entree.entetes['set-cookie'][0], /HttpOnly; SameSite=Lax/);
    const cookie = entree.entetes['set-cookie'][0].split(';')[0];

    const page = await demander(url, { cookie });
    assert.equal(page.statut, 200);
    assert.match(page.texte, /<meta name="getready-telephone" content="127\.0\.0\.1">/);
    assert.doesNotMatch(page.texte, new RegExp(code), 'le code n’est pas écrit dans la page');
    for (const chemin of ['/js/app.js', '/css/base.css', '/manifest.json', '/outils/donnees-fictives/donnees.mjs', '/outils/donnees-fictives/firebase/firebase-app.mjs']) assert.equal((await demander(url + chemin, { cookie })).statut, 200, chemin);
    for (const chemin of ['/package.json', '/firebase.json', '/tests/budget-people.test.mjs', '/flight-api/src/index.js', '/node_modules/firebase/package.json', '/outils/donnees-fictives/fichiers/copie-fictive.json']) assert.ok([403, 404].includes((await demander(url + chemin, { cookie })).statut), chemin);
});

test('deux démarrages donnent deux codes', async t => {
    const liens = [];
    for (let i = 0; i < 2; i += 1) {
        const serveur = await creerServeur({ port: 0, options: { telephone: true, hoteTelephone: '127.0.0.1' } });
        t.after(() => serveur.fermer());
        liens.push(new URL(serveur.lienTelephone).searchParams.get('code'));
    }
    assert.notEqual(liens[0], liens[1]);
});

test('faux Firebase : l’adresse Wi-Fi écrite par le serveur seulement, jamais un site public', () => {
    const page = (telephone, hostname) => ({ location: { hostname }, document: { querySelector: selecteur => (selecteur.includes('getready-telephone') ? (telephone ? { content: telephone } : null) : { content: '1' }) } });
    assert.doesNotThrow(() => verifierEnvironnement(page('192.168.1.20', '192.168.1.20')));
    for (const [telephone, hote] of [[null, '192.168.1.20'], ['192.168.1.21', '192.168.1.20'], ['getready-app.github.io', 'getready-app.github.io'], ['8.8.8.8', '8.8.8.8']]) assert.throws(() => verifierEnvironnement(page(telephone, hote)), /Démarrage refusé/, hote);
});

test('randomUUID manquant en Wi-Fi simple : remplacé, au bon format ; la vraie fonction n’est jamais touchée', () => {
    const simple = { getRandomValues: octets => globalThis.crypto.getRandomValues(octets) };
    ajouterRandomUUID(simple);
    const uuids = new Set(Array.from({ length: 50 }, () => simple.randomUUID()));
    assert.equal(uuids.size, 50);
    for (const uuid of uuids) assert.match(uuid, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    const vraie = () => 'vraie';
    const complet = { getRandomValues() {}, randomUUID: vraie };
    ajouterRandomUUID(complet);
    assert.equal(complet.randomUUID, vraie);
});
