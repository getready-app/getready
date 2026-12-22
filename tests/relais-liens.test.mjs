// Liens Google Maps courts (M5) : lus par le relais de GetReady, plus par un service public.
import assert from 'node:assert/strict';
import { readFile } from './aides/lire-site.mjs';
import test from 'node:test';
import vm from 'node:vm';
import relais, { FlightQuota } from '../flight-api/src/index.js';
import { placeFromUrl, readShortLink } from '../flight-api/src/map-link.js';
import { LINK_LIMITS } from '../flight-api/src/quota.js';
import { creerServeur } from '../outils/donnees-fictives/serveur.mjs';

const ORIGINE = 'https://getready-app.github.io';
const LIEN = 'https://maps.app.goo.gl/hvoaKDU5ZiBfsuWk7';
const lire = chemin => readFile(new URL(`../${chemin}`, import.meta.url), 'utf8');
const redirection = adresse => () => new Response(null, { status: 302, headers: { Location: adresse } });

function ouvrir(google) {
    const env = { ALLOWED_ORIGINS: ORIGINE };
    const objets = new Map();
    env.FLIGHT_QUOTA = { idFromName: nom => nom, get: nom => ({ fetch: (adresse, options) => {
        if (!objets.has(nom)) objets.set(nom, new FlightQuota({ storage: { get: async () => undefined, put: async () => {} }, blockConcurrencyWhile: action => action() }, env));
        return objets.get(nom).fetch(new Request(adresse, options));
    } }) };
    const appels = [];
    const vrai = globalThis.fetch;
    globalThis.fetch = async (adresse, options) => { appels.push([String(adresse), options]); return google(String(adresse)); };
    const demander = async (link, { origine = ORIGINE, ip = '203.0.113.5' } = {}) => {
        const reponse = await relais.fetch(new Request('https://relais.test/api/map-link', { method: 'POST', headers: { Origin: origine, 'CF-Connecting-IP': ip }, body: JSON.stringify({ link }) }), env);
        return { statut: reponse.status, ...(await reponse.json()) };
    };
    return { appels, demander, objets, fermer: () => { globalThis.fetch = vrai; } };
}
async function avec(google, action) {
    const ouvert = ouvrir(google);
    try { await action(ouvert); } finally { ouvert.fermer(); }
}

test('vraies formes observées le 20/12/2026 : le lieu, pas le centre de l’écran ; sinon l’adresse écrite', () => {
    const cas = [
        ['https://www.google.com/maps/place/Mercu+Buana+University/@-6.2099557,106.7352587,15z/data=!4m6!3m5!1s0x2e69:0x6282!8m2!3d-6.2093657!4d106.7386076!16s%2Fm%2F0cpdwh4?entry=tts', '-6.2093657,106.7386076'],
        ['https://maps.google.com/?q=Boca+do+Inferno,+Av.+Rei+Humberto+II+de+It%C3%A1lia+642,+2750-642+Cascais&ftid=0xd1ec:0x1a91&entry=gps', 'Boca do Inferno, Av. Rei Humberto II de Itália 642, 2750-642 Cascais'],
        ['https://consent.google.com/ml?continue=https://www.google.com/maps/place/X/data%3D!3d48.8!4d2.3&gl=FR', '48.8,2.3'],
        ['https://maps.google.com/maps?q=48.8606,2.3376', '48.8606,2.3376'],
        ['https://www.google.fr/maps/search/48.8606,+2.3376?entry=tts', '48.8606,2.3376'],
        ['https://www.google.com/maps/@48.1,2.2,15z', '48.1,2.2'],
        ['https://www.google.com/maps/place/Mus%C3%A9e+du+Louvre/data=!4m2!3m1', 'Musée du Louvre'],
        ['https://www.google.com/maps/place/X/data=!3d999!4d2.3', 'X'],
        ['https://www.google.com/maps', null], ['https://pirate.test/maps?q=1.5,2.5', null], ['https://google.com.pirate.test/?q=1.5,2.5', null], ['http://www.google.com/maps?q=1.5,2.5', null],
        ['https://consent.google.com/ml?continue=https://consent.google.com/ml', null], ['pas une adresse', null]
    ];
    for (const [adresse, lieu] of cas) assert.equal(placeFromUrl(adresse), lieu, adresse);
    assert.equal(placeFromUrl(`https://maps.google.com/?q=${'a'.repeat(900)}`).length, 300);
});

test('seuls les liens courts de Google sont lus : le relais ne visite jamais une adresse choisie par la personne', () => avec(redirection('https://www.google.com/maps?q=1.5,2.5'), async r => {
    for (const bon of [LIEN, `${LIEN}?g_st=ic`, 'http://maps.app.goo.gl/hvoaKDU5ZiBfsuWk7']) assert.equal(readShortLink(bon), LIEN);
    assert.equal(readShortLink('https://goo.gl/maps/abcdef123'), 'https://goo.gl/maps/abcdef123');
    for (const mauvais of ['https://pirate.test/abcdef123', 'https://maps.app.goo.gl.pirate.test/abcdef123', 'https://maps.app.goo.gl@pirate.test/abcdef123', 'https://x:y@maps.app.goo.gl/abcdef123', 'https://maps.app.goo.gl:8443/abcdef123',
        'https://goo.gl/abcdef123', 'https://maps.app.goo.gl/../abc', 'file:///etc/passwd', 'http://127.0.0.1/abcdef', '', null, { a: 1 }]) assert.equal((await r.demander(mauvais)).statut, 400, String(mauvais));
    assert.equal((await r.demander(LIEN, { origine: 'https://pirate.test' })).statut, 403);
    assert.equal(r.appels.length, 0);
}));

test('une redirection vers un autre site n’est jamais suivie ; au plus trois étapes', async () => {
    await avec(redirection('https://pirate.test/interne'), async r => {
        assert.deepEqual(await r.demander(LIEN), { statut: 200, place: null });
        assert.equal(r.appels.length, 1);
        assert.deepEqual([r.appels[0][1].redirect, r.appels[0][1].headers['User-Agent']], ['manual', 'Mozilla/5.0']);
    });
    await avec(redirection('https://maps.app.goo.gl/boucleSansFin'), async r => {
        assert.equal((await r.demander(LIEN)).place, null);
        assert.equal(r.appels.length, 3);
    });
});

test('même lien : resservi sans rappeler Google ; panne : signalée, pas retenue ; page sans redirection : rien', async () => {
    let panne = true;
    await avec(() => (panne ? new Response('', { status: 503 }) : redirection('https://www.google.com/maps?q=1.5,2.5')()), async r => {
        assert.equal((await r.demander(LIEN)).statut, 502);
        panne = false;
        assert.equal((await r.demander(LIEN)).place, '1.5,2.5');
        assert.equal((await r.demander(`${LIEN}?g_st=ic`)).place, '1.5,2.5');
        assert.equal(r.appels.length, 2);
    });
    await avec(() => new Response('<html>', { status: 200 }), async r => assert.deepEqual(await r.demander(LIEN), { statut: 200, place: null }));
});

test('limite à part : les liens ne prennent rien sur les recherches de vols', () => avec(redirection('https://www.google.com/maps?q=1.5,2.5'), async r => {
    for (let i = 0; i < LINK_LIMITS.person; i += 1) assert.equal((await r.demander(`https://maps.app.goo.gl/lien-numero-${i}`)).statut, 200);
    assert.equal((await r.demander('https://maps.app.goo.gl/lien-de-trop')).statut, 429);
    assert.equal((await r.demander('https://maps.app.goo.gl/lien-de-trop', { ip: '203.0.113.6' })).statut, 200);
    assert.deepEqual([...r.objets.keys()], ['liens']);
}));

const app = await lire('js/app.js');
function appli({ demo = false, adresse = 'https://relais.test/', reponse }) {
    const appels = [];
    const debut = app.indexOf('const resolvedLinkCache = {};');
    const resolve = vm.runInNewContext(`${app.slice(debut, app.indexOf('function setMapResolvingHint(', debut))}; resolveShortLink`, {
        window: { CAP_COMMUN_FLIGHT_API_URL: adresse }, DEMO_PREVIEW: demo, AbortController, setTimeout, clearTimeout,
        fetch: async (...args) => { appels.push(args); return reponse(); }
    });
    return { appels, resolve };
}

test('appli : le lien va au relais de GetReady, une seule fois ; jamais en démo ; une panne laisse la recherche par nom', async () => {
    const bonne = appli({ reponse: () => Response.json({ place: ' 48.6,-1.5 ' }) });
    assert.deepEqual([await bonne.resolve(LIEN), await bonne.resolve(LIEN)], ['48.6,-1.5', '48.6,-1.5']);
    assert.equal(bonne.appels.length, 1);
    assert.deepEqual([bonne.appels[0][0], JSON.parse(bonne.appels[0][1].body)], ['https://relais.test/api/map-link', { link: LIEN }]);
    for (const options of [{ demo: true }, { adresse: '' }]) {
        const muette = appli({ ...options, reponse: () => Response.json({ place: 'x' }) });
        assert.equal(await muette.resolve(LIEN), null);
        assert.equal(muette.appels.length, 0);
    }
    // Ancien relais (404), limite atteinte, réponse abîmée ou coupure : rien n'est retenu, on peut réessayer.
    for (const reponse of [() => new Response('{}', { status: 404 }), () => new Response('{}', { status: 429 }), () => new Response('abîmé'), () => { throw new TypeError('coupure'); }]) {
        const panne = appli({ reponse });
        assert.deepEqual([await panne.resolve(LIEN), await panne.resolve(LIEN)], [null, null]);
        assert.equal(panne.appels.length, 2);
    }
    const bizarre = appli({ reponse: () => Response.json({ place: { x: 1 } }) });
    assert.equal(await bizarre.resolve(LIEN), null);
});

test('AllOrigins a disparu du site ; « @ » ne passe plus avant le lieu exact', async () => {
    for (const fichier of ['index.html', 'js/app.js', 'confidentialite.html']) assert.doesNotMatch(await lire(fichier), /allorigins/i, fichier);
    const debut = app.indexOf('function extractLatLng(');
    const extraire = vm.runInNewContext(`${app.slice(debut, app.indexOf('\n}\n', debut) + 3)}; extractLatLng`);
    assert.equal(extraire('https://www.google.com/maps/place/X/@-6.2099557,106.7352587,15z/data=!8m2!3d-6.2093657!4d106.7386076'), '-6.2093657,106.7386076');
    assert.equal(extraire('https://www.google.com/maps/@48.1,2.2,15z'), '48.1,2.2');
});

test('mode fictif : mêmes réponses, sans contacter Google', async () => {
    const serveur = await creerServeur({ port: 0 });
    const demander = async link => { const reponse = await fetch(`${serveur.url}/__fictif/vols/api/map-link`, { method: 'POST', body: JSON.stringify({ link }) }); return [reponse.status, (await reponse.json()).place]; };
    try {
        assert.deepEqual(await demander('https://maps.app.goo.gl/fictif-point'), [200, '48.636,-1.5115']);
        assert.deepEqual(await demander('https://maps.app.goo.gl/fictif-adresse'), [200, 'Grande Rue, Le Mont-Saint-Michel']);
        assert.deepEqual(await demander(LIEN), [200, null]);
        assert.equal((await demander('https://pirate.test/x'))[0], 400);
    } finally {
        await serveur.fermer();
    }
});

test('ouvrir le Carnet relit les étapes et les activités : un lien ajouté dans l’itinéraire est tout de suite dans la carte', () => {
    const debut = app.indexOf('function switchTab(');
    const corps = app.slice(debut, app.indexOf('\n}\n', debut));
    assert.match(corps, /if \(tabId === 'infos' && !wasActive\) \{\s+populateHotelMapSelect\(\);\s+populateItineraryMapSelect\(\);\s+\}/);
});
