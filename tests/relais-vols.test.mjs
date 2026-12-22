// Relais de vols (flight-api/) : plafonds de recherches (M4), exécutés ici avec un faux Cloudflare et un faux fournisseur.
import assert from 'node:assert/strict';
import { readFile } from './aides/lire-site.mjs';
import test, { mock } from 'node:test';
import relais, { FlightQuota } from '../flight-api/src/index.js';
import { MESSAGE_LIMITE, rechercherVolFictif } from '../outils/donnees-fictives/vols.mjs';
import { personFromIp, readLimits } from '../flight-api/src/quota.js';

const ORIGINE = 'https://getready-app.github.io';
const JOUR = Date.UTC(2026, 11, 20, 12);

// Faux Cloudflare : un objet par nom, une mémoire durable qui survit au redémarrage de l'objet.
function ouvrir({ limites = {}, fournisseur } = {}) {
    const memoire = new Map();
    const objets = new Map();
    const env = { ALLOWED_ORIGINS: ORIGINE, RAPIDAPI_KEY: 'cle-de-test', MAX_PER_PERSON_PER_DAY: '3', MAX_PER_DAY: '5', MAX_PER_MONTH: '9', ...limites };
    const ctx = {
        storage: { get: async cle => structuredClone(memoire.get(cle)), put: async (cle, valeur) => { memoire.set(cle, structuredClone(valeur)); } },
        blockConcurrencyWhile: action => action()
    };
    env.FLIGHT_QUOTA = {
        idFromName: nom => nom,
        get: nom => ({ fetch: (adresse, options) => {
            if (!objets.has(nom)) objets.set(nom, new FlightQuota(ctx, env));
            return objets.get(nom).fetch(new Request(adresse, options));
        } })
    };
    const appels = [];
    const vraiFetch = globalThis.fetch;
    globalThis.fetch = async (adresse, options) => {
        appels.push(String(adresse));
        return fournisseur ? fournisseur(adresse, options) : Response.json([{ number: 'AF 1', departure: { airport: { iata: 'CDG' }, scheduledTime: { local: '2026-12-25 10:15+01:00' } }, arrival: {} }]);
    };
    const demander = async ({ numero = 'AF1', date = '2026-12-25', ip = '203.0.113.5', origine = ORIGINE, corps, methode = 'POST' } = {}) => {
        const reponse = await relais.fetch(new Request('https://relais.test/api/flight-search', {
            method: methode, headers: { Origin: origine, 'CF-Connecting-IP': ip }, body: corps ?? JSON.stringify({ flightNumber: numero, date })
        }), env);
        return { statut: reponse.status, entetes: reponse.headers, ...(await reponse.json()) };
    };
    return { env, memoire, appels, demander, redemarrer: () => objets.clear(), fermer: () => { globalThis.fetch = vraiFetch; } };
}

async function avec(options, action) {
    mock.timers.enable({ apis: ['Date'], now: JOUR });
    const relaisOuvert = ouvrir(options);
    try { await action(relaisOuvert); } finally { relaisOuvert.fermer(); mock.timers.reset(); }
}
const numero = n => `AF${100 + n}`;

test('par personne : la 4e recherche est refusée avec un message clair, les autres personnes continuent', () => avec({}, async r => {
    for (let i = 0; i < 3; i += 1) assert.equal((await r.demander({ numero: numero(i) })).statut, 200);
    const refus = await r.demander({ numero: numero(3) });
    assert.equal(refus.statut, 429);
    assert.match(refus.error, /Tu as fait beaucoup de recherches.*Réessaie demain, ou remplis le vol à la main/);
    assert.equal(refus.entetes.get('access-control-allow-origin'), ORIGINE, 'l’appli peut lire le message');
    assert.equal((await r.demander({ numero: numero(4), ip: '203.0.113.6' })).statut, 200);
    assert.equal(r.appels.length, 4, 'le refus n’a rien coûté');
}));

test('par jour et par mois, toutes personnes confondues ; le lendemain repart, pas le mois', () => avec({}, async r => {
    const jourComplet = async () => { let passees = 0; for (let i = 0; i < 12; i += 1) if ((await r.demander({ numero: numero(i), ip: `198.51.100.${i}` })).statut === 200) passees += 1; return passees; };
    assert.equal(await jourComplet(), 5);
    assert.match((await r.demander({ numero: 'AF999', ip: '192.0.2.1' })).error, /limite du jour/);
    mock.timers.setTime(JOUR + 86_400_000);
    assert.equal(await jourComplet(), 4, 'il restait 4 recherches sur 9 ce mois-ci');
    assert.match((await r.demander({ numero: 'AF999', ip: '192.0.2.1' })).error, /limite du mois/);
    mock.timers.setTime(Date.UTC(2027, 0, 1, 1));
    assert.equal((await r.demander({ numero: 'AF999', date: '2027-01-05' })).statut, 200, 'nouveau mois');
}));

test('cinquante demandes en même temps : jamais plus que le plafond', () => avec({}, async r => {
    const reponses = await Promise.all(Array.from({ length: 50 }, (_, i) => r.demander({ numero: numero(i), ip: `198.51.100.${i}` })));
    assert.equal(reponses.filter(reponse => reponse.statut === 200).length, 5);
    assert.equal(r.appels.length, 5);
}));

test('le compteur survit à un redémarrage', () => avec({}, async r => {
    for (let i = 0; i < 3; i += 1) await r.demander({ numero: numero(i) });
    r.redemarrer();
    assert.equal((await r.demander({ numero: numero(5) })).statut, 429);
}));

test('même recherche dans les dix minutes : même réponse, sans rien consommer ; ensuite, une vraie recherche', () => avec({}, async r => {
    const premiere = await r.demander();
    for (let i = 0; i < 6; i += 1) assert.deepEqual((await r.demander({ numero: 'af 1' })).results, premiere.results);
    assert.equal(r.appels.length, 1);
    mock.timers.setTime(JOUR + 11 * 60 * 1000);
    await r.demander();
    assert.equal(r.appels.length, 2);
}));

test('erreur du fournisseur : comptée, mais jamais resservie', () => avec({ fournisseur: () => new Response('', { status: 500 }) }, async r => {
    for (let i = 0; i < 3; i += 1) assert.equal((await r.demander()).statut, 502);
    assert.equal(r.appels.length, 3);
    assert.equal((await r.demander()).statut, 429);
}));

test('demandes inutiles refusées avant de compter : autre site, date impossible ou lointaine, corps abîmé ou énorme', () => avec({}, async r => {
    const cas = [[{ origine: 'https://pirate.test' }, 403], [{ date: '2026-02-30' }, 400], [{ date: '2029-01-01' }, 400], [{ date: 'demain' }, 400], [{ numero: '../../x' }, 400],
        [{ corps: 'abîmé' }, 400], [{ corps: 'null' }, 400], [{ corps: 'x'.repeat(1001) }, 413]];
    for (const [demande, statut] of cas) assert.equal((await r.demander(demande)).statut, statut, JSON.stringify(demande).slice(0, 60));
    assert.equal(r.appels.length, 0);
    assert.equal(r.memoire.size, 0);
}));

test('compteur absent ou en panne : aucune recherche sans limite', () => avec({}, async r => {
    const vraiCompteur = r.env.FLIGHT_QUOTA;
    const erreur = mock.method(console, 'error', () => {});
    r.env.FLIGHT_QUOTA = { idFromName: nom => nom, get: () => ({ fetch: async () => { throw new Error('panne'); } }) };
    assert.equal((await r.demander()).statut, 503);
    delete r.env.FLIGHT_QUOTA;
    const sansCompteur = await r.demander();
    assert.equal(sansCompteur.statut, 503);
    assert.match(sansCompteur.error, /pas encore configuré/);
    erreur.mock.restore();
    r.env.FLIGHT_QUOTA = vraiCompteur;
    assert.equal(r.appels.length, 0);
}));

test('vie privée : aucune adresse IP gardée, empreintes effacées et changées le lendemain', () => avec({}, async r => {
    await r.demander({ ip: '203.0.113.5' });
    const hier = structuredClone(r.memoire.get('counts'));
    assert.doesNotMatch(JSON.stringify(hier), /203\.0\.113/);
    mock.timers.setTime(JOUR + 86_400_000);
    await r.demander({ numero: 'AF2', ip: '203.0.113.5' });
    const aujourdhui = r.memoire.get('counts');
    assert.equal(Object.keys(aujourdhui.people).length, 1);
    assert.notEqual(Object.keys(aujourdhui.people)[0], Object.keys(hier.people)[0]);
}));

test('réglages : valeur absente ou mal écrite, jamais « sans limite » ; une connexion IPv6 compte pour une personne', async () => {
    const parDefaut = { person: 8, day: 20, month: 180 };
    for (const valeur of [undefined, '', 'beaucoup', '-1', '1e9', 'Infinity']) assert.deepEqual(readLimits({ MAX_PER_PERSON_PER_DAY: valeur, MAX_PER_DAY: valeur, MAX_PER_MONTH: valeur }), parDefaut);
    assert.equal(readLimits({ MAX_PER_DAY: '0' }).day, 0, '0 coupe la recherche');
    const reglages = await readFile(new URL('../flight-api/wrangler.toml', import.meta.url), 'utf8');
    for (const [nom, valeur] of [['MAX_PER_PERSON_PER_DAY', 8], ['MAX_PER_DAY', 20], ['MAX_PER_MONTH', 180]]) assert.match(reglages, new RegExp(`^${nom} = "${valeur}"$`, 'm'));
    assert.match(reglages, /name = "FLIGHT_QUOTA"\nclass_name = "FlightQuota"/);
    assert.doesNotMatch(reglages, /RAPIDAPI_KEY/, 'la clé n’est jamais dans un fichier');
    assert.equal(personFromIp('2001:0db8:1:2:3:4:5:6'), personFromIp('2001:db8:1:2:ffff::1'));
    assert.notEqual(personFromIp('2001:db8:1:2::1'), personFromIp('2001:db8:1:3::1'));
    assert.deepEqual([personFromIp('::1'), personFromIp('203.0.113.5'), personFromIp(null)], ['0:0:0:0', '203.0.113.5', 'inconnue']);
});

test('mode fictif : ZZ4290 montre le même message que le vrai relais', async () => {
    const source = await readFile(new URL('../flight-api/src/index.js', import.meta.url), 'utf8');
    assert.ok(source.includes(`person: "${MESSAGE_LIMITE}"`));
    assert.deepEqual(rechercherVolFictif({ numero: 'zz 4290' }), { statut: 429, corps: { error: MESSAGE_LIMITE } });
});

test('AeroDataBox est cité là où ses données s’affichent, avec un lien, sauf en démo (condition de l’offre gratuite)', async () => {
    const lire = chemin => readFile(new URL(`../${chemin}`, import.meta.url), 'utf8');
    const [page, mentions, app] = await Promise.all(['index.html', 'confidentialite.html', 'js/app.js'].map(lire));
    const lien = '<a href="https://aerodatabox.com" target="_blank" rel="noopener">AeroDataBox</a>';
    assert.equal(page.split(lien).length - 1, 2, 'recherche et liste des vols');
    assert.match(page, /<div id="vols-list"><\/div>\s*<p class="flight-source">/);
    assert.ok(mentions.includes('href="https://aerodatabox.com"'));
    assert.doesNotMatch(page, /noreferrer/, 'le fournisseur demande à voir d’où vient la visite');
    assert.match(app, /if \(DEMO_PREVIEW\) \{\s+\/\/ Vols inventés[^\n]*\n\s+document\.querySelectorAll\('\.flight-source'\)/);
});
