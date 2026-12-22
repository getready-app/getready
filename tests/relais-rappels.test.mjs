// Rappels du relais (flight-api/src/rappels.js) : enregistrés par appareil et par séjour, envoyés à leur heure par la
// tâche programmée, puis effacés. Exécutés avec un faux Cloudflare et un faux service d'envoi.
import assert from 'node:assert/strict';
import { createECDH, createHmac, createDecipheriv } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import test, { afterEach } from 'node:test';
import relais, { FlightQuota, PushReminders } from '../flight-api/src/index.js';
import { CHANNEL_PER_DAY, channelHash, cleanReminders, REMINDER_LIMITS } from '../flight-api/src/rappels.js';
import { fromBase64Url, toBase64Url } from '../flight-api/src/webpush.js';

const ORIGINE = 'https://getready-app.github.io';
const HEURE = 60 * 60 * 1000;
const APPAREIL = 'a'.repeat(32);
const SEJOUR = 'b'.repeat(32);

// Un « téléphone » : ses clés de chiffrement, comme celles que donne le navigateur.
function telephone(endpoint = 'https://fcm.googleapis.com/fcm/send/telephone-1') {
    const ecdh = createECDH('prime256v1');
    ecdh.generateKeys();
    const auth = toBase64Url(new Uint8Array(16).map((_, i) => i + 1));
    return { ecdh, subscription: { endpoint, keys: { p256dh: toBase64Url(ecdh.getPublicKey()), auth } } };
}

function lire(body, { ecdh, subscription }) {
    const salt = body.subarray(0, 16);
    const senderPublic = body.subarray(21, 21 + body[20]);
    const h = (key, data) => createHmac('sha256', key).update(data).digest();
    const ikm = h(h(fromBase64Url(subscription.keys.auth), ecdh.computeSecret(senderPublic)), Buffer.concat([Buffer.from('WebPush: info\0'), ecdh.getPublicKey(), senderPublic, Buffer.from([1])]));
    const prk = h(salt, ikm);
    const cek = h(prk, Buffer.from('Content-Encoding: aes128gcm\0\x01')).subarray(0, 16);
    const nonce = h(prk, Buffer.from('Content-Encoding: nonce\0\x01')).subarray(0, 12);
    const sealed = body.subarray(21 + body[20]);
    const d = createDecipheriv('aes-128-gcm', cek, nonce);
    d.setAuthTag(sealed.subarray(sealed.length - 16));
    return JSON.parse(Buffer.concat([d.update(sealed.subarray(0, sealed.length - 16)), d.final()]).subarray(0, -1).toString());
}

async function ouvrir({ statut = () => 201, sansCle = false } = {}) {
    const pair = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign']);
    const env = {
        ALLOWED_ORIGINS: ORIGINE,
        VAPID_PUBLIC_KEY: sansCle ? '' : toBase64Url(new Uint8Array(await crypto.subtle.exportKey('raw', pair.publicKey))),
        VAPID_PRIVATE_KEY: sansCle ? '' : (await crypto.subtle.exportKey('jwk', pair.privateKey)).d,
        VAPID_SUBJECT: 'https://getready-app.github.io/getready/'
    };
    const memoires = new Map();
    const objet = (Classe, nom) => {
        const memoire = memoires.get(nom) || new Map();
        memoires.set(nom, memoire);
        const ctx = {
            storage: {
                get: async cle => structuredClone(memoire.get(cle)),
                put: async (cle, valeur) => { memoire.set(cle, structuredClone(valeur)); },
                delete: async cle => memoire.delete(cle),
                list: async ({ prefix = '' } = {}) => new Map([...memoire].filter(([cle]) => cle.startsWith(prefix)).map(([cle, valeur]) => [cle, structuredClone(valeur)]))
            },
            blockConcurrencyWhile: action => action()
        };
        return new Classe(ctx, env);
    };
    const liaison = (Classe, prefixe) => ({ idFromName: nom => nom, get: nom => ({ fetch: (adresse, options) => objet(Classe, `${prefixe}:${nom}`).fetch(new Request(adresse, options)) }) });
    env.FLIGHT_QUOTA = liaison(FlightQuota, 'quota');
    env.PUSH_REMINDERS = liaison(PushReminders, 'rappels');
    const envois = [];
    const vraiFetch = globalThis.fetch;
    globalThis.fetch = async (adresse, options) => { envois.push({ adresse: String(adresse), options }); return new Response(null, { status: statut(String(adresse)) }); };
    const demander = async (corps, { origine = ORIGINE, ip = '203.0.113.9', brut } = {}) => {
        const reponse = await relais.fetch(new Request('https://relais.test/api/reminders', { method: 'POST', headers: { Origin: origine, 'CF-Connecting-IP': ip }, body: brut ?? JSON.stringify(corps) }), env);
        return { statut: reponse.status, ...(await reponse.json()) };
    };
    const tache = async () => {
        let attente;
        await relais.scheduled({}, env, { waitUntil: promesse => { attente = promesse; } });
        await attente;
    };
    const rappels = () => memoires.get('rappels:tous') || new Map();
    return { env, envois, demander, tache, rappels, fermer: () => { globalThis.fetch = vraiFetch; } };
}

// L'horloge avance au lieu d'attendre : l'essai ne dépend plus de la vitesse de la machine (raté quand elle était chargée).
const horloge = Date.now;
const plusTard = ms => { const avant = Date.now; Date.now = () => avant() + ms; };
afterEach(() => { Date.now = horloge; });
const rappel = (dansHeures, titre = 'Bretagne : départ demain', extra = {}) => ({ at: new Date(Date.now() + dansHeures * HEURE).toISOString(), title: titre, body: 'Plus que 3 préparatifs.', ...extra });

test('rappels nettoyés : passés ignorés, triés ; trop long, trop nombreux ou mal formés : refusés en entier', () => {
    const now = Date.now();
    const kept = cleanReminders([rappel(48, 'B'), rappel(-1, 'passé'), rappel(2, 'A', { tag: 'depart:veille' })], now);
    assert.deepEqual(kept.map(r => [r.title, r.tag || '']), [['A', 'depart:veille'], ['B', '']]);
    assert.equal(cleanReminders([rappel(500 * 24, 'Trop loin')], now).length, 0);
    for (const bad of [[{ ...rappel(2), title: 'x'.repeat(81) }], [{ ...rappel(2), body: 'x'.repeat(201) }], [{ ...rappel(2), title: '' }], [{ at: 'demain', title: 'x' }],
        Array.from({ length: REMINDER_LIMITS.perTrip + 1 }, () => rappel(2)), 'pas une liste']) assert.equal(cleanReminders(bad, now), null);
    assert.equal(cleanReminders([{ ...rappel(2), tag: 'avec espace' }], now)[0].tag, undefined);
});

test('enregistrer puis envoyer à l’heure : chiffré pour ce téléphone, puis effacé', async () => {
    const r = await ouvrir();
    try {
        const tel = telephone();
        const reponse = await r.demander({ action: 'save', deviceId: APPAREIL, subscription: tel.subscription, tripKey: SEJOUR, reminders: [rappel(1, 'Bientôt'), rappel(30, 'Plus tard')] });
        assert.deepEqual(reponse, { statut: 200, saved: 2, group: false });
        const garde = r.rappels().get(`appareil:${APPAREIL}`);
        assert.deepEqual(Object.keys(garde), ['subscription', 'trips', 'channels', 'updatedAt'], 'rien d’autre n’est gardé');
        plusTard(HEURE + 1000);
        await r.tache();
        assert.equal(r.envois.length, 1);
        assert.equal(r.envois[0].adresse, tel.subscription.endpoint);
        assert.deepEqual(lire(Buffer.from(r.envois[0].options.body), tel), { title: 'Bientôt', body: 'Plus que 3 préparatifs.', tag: '' });
        assert.deepEqual(r.rappels().get(`appareil:${APPAREIL}`).trips[SEJOUR].map(x => x.title), ['Plus tard']);
        await r.tache();
        assert.equal(r.envois.length, 1, 'jamais envoyé deux fois');
    } finally { r.fermer(); }
});

test('remplacer les rappels d’un séjour, vider un séjour, oublier l’appareil', async () => {
    const r = await ouvrir();
    try {
        const tel = telephone();
        await r.demander({ action: 'save', deviceId: APPAREIL, subscription: tel.subscription, tripKey: SEJOUR, reminders: [rappel(5, 'Ancien')] });
        await r.demander({ action: 'save', deviceId: APPAREIL, subscription: tel.subscription, tripKey: SEJOUR, reminders: [rappel(6, 'Nouveau')] });
        await r.demander({ action: 'save', deviceId: APPAREIL, subscription: tel.subscription, tripKey: 'c'.repeat(32), reminders: [rappel(7, 'Autre séjour')] });
        assert.deepEqual(Object.values(r.rappels().get(`appareil:${APPAREIL}`).trips).flat().map(x => x.title).sort(), ['Autre séjour', 'Nouveau']);
        await r.demander({ action: 'save', deviceId: APPAREIL, subscription: tel.subscription, tripKey: SEJOUR, reminders: [] });
        assert.deepEqual(Object.keys(r.rappels().get(`appareil:${APPAREIL}`).trips), ['c'.repeat(32)]);
        assert.deepEqual(await r.demander({ action: 'forget', deviceId: APPAREIL }), { statut: 200, forgotten: true });
        assert.equal(r.rappels().get(`appareil:${APPAREIL}`), undefined);
        assert.equal(r.rappels().get('nombre'), 0);
    } finally { r.fermer(); }
});

test('appareil désabonné (410) : oublié ; service en panne : nouvel essai ; trop en retard : jamais envoyé', async () => {
    let reponse = 410;
    const r = await ouvrir({ statut: () => reponse });
    try {
        const tel = telephone();
        await r.demander({ action: 'save', deviceId: APPAREIL, subscription: tel.subscription, tripKey: SEJOUR, reminders: [rappel(1), rappel(40)] });
        plusTard(HEURE + 1000);
        await r.tache();
        assert.equal(r.rappels().get(`appareil:${APPAREIL}`), undefined, 'désabonné : oublié, rappels compris');
        reponse = 503;
        await r.demander({ action: 'save', deviceId: APPAREIL, subscription: tel.subscription, tripKey: SEJOUR, reminders: [rappel(1, 'Réessayé')] });
        plusTard(HEURE + 1000);
        await r.tache();
        assert.deepEqual(r.rappels().get(`appareil:${APPAREIL}`).trips[SEJOUR].map(x => x.title), ['Réessayé']);
        reponse = 201;
        await r.tache();
        assert.equal(r.rappels().get(`appareil:${APPAREIL}`).trips[SEJOUR], undefined);
        // Relais arrêté 13 heures : le rappel ne dirait plus la vérité.
        const vieux = r.rappels().get(`appareil:${APPAREIL}`);
        vieux.trips[SEJOUR] = [{ at: Date.now() - 13 * HEURE, title: 'Vieux', body: '' }];
        r.rappels().set(`appareil:${APPAREIL}`, vieux);
        const avant = r.envois.length;
        await r.tache();
        assert.equal(r.envois.length, avant);
    } finally { r.fermer(); }
});

test('refus : autre origine, appareil ou séjour mal formés, adresse d’envoi étrangère, trop de séjours, relais sans clé', async () => {
    const r = await ouvrir();
    try {
        const tel = telephone();
        const ok = { action: 'save', deviceId: APPAREIL, subscription: tel.subscription, tripKey: SEJOUR, reminders: [rappel(5)] };
        assert.equal((await r.demander(ok, { origine: 'https://pirate.example' })).statut, 403);
        for (const bad of [{ ...ok, deviceId: 'court' }, { ...ok, tripKey: 'Bretagne' }, { ...ok, subscription: telephone('https://pirate.example/push').subscription },
            { ...ok, subscription: { ...tel.subscription, keys: { ...tel.subscription.keys, auth: 'AAAA' } } }, { ...ok, reminders: 'x' }, { ...ok, action: 'tout-effacer' }]) {
            assert.equal((await r.demander(bad)).statut, 400, JSON.stringify(bad).slice(0, 80));
        }
        assert.equal((await r.demander(null, { brut: 'x'.repeat(16001) })).statut, 413);
        for (let i = 0; i < REMINDER_LIMITS.tripsPerDevice; i += 1) await r.demander({ ...ok, tripKey: i.toString(16).padStart(32, '0') });
        assert.equal((await r.demander({ ...ok, tripKey: 'f'.repeat(32) })).statut, 429);
        assert.equal(r.envois.length, 0, 'aucune requête vers une adresse étrangère');
    } finally { r.fermer(); }
    const sans = await ouvrir({ sansCle: true });
    try {
        assert.equal((await sans.demander({ action: 'save', deviceId: APPAREIL, subscription: telephone().subscription, tripKey: SEJOUR, reminders: [] })).statut, 503);
    } finally { sans.fermer(); }
});

test('limite par personne : 120 enregistrements par jour ; oublier n’est jamais refusé', async () => {
    const r = await ouvrir();
    try {
        const tel = telephone();
        const ok = { action: 'save', deviceId: APPAREIL, subscription: tel.subscription, tripKey: SEJOUR, reminders: [rappel(5)] };
        for (let i = 0; i < 120; i += 1) assert.equal((await r.demander(ok)).statut, 200);
        assert.equal((await r.demander(ok)).statut, 429);
        assert.equal((await r.demander(ok, { ip: '198.51.100.2' })).statut, 200, 'autre personne');
        assert.equal((await r.demander({ action: 'forget', deviceId: APPAREIL })).statut, 200);
    } finally { r.fermer(); }
});

test('wrangler.toml : objet des rappels, migration, tâche toutes les 15 minutes, clé publique et sujet ; clé privée jamais écrite', async () => {
    const toml = await readFile(new URL('../flight-api/wrangler.toml', import.meta.url), 'utf8');
    assert.match(toml, /\[\[durable_objects\.bindings\]\]\nname = "PUSH_REMINDERS"\nclass_name = "PushReminders"/);
    assert.match(toml, /\[\[migrations\]\]\ntag = "v2"\nnew_sqlite_classes = \["PushReminders"\]/);
    assert.match(toml, /\[triggers\]\ncrons = \["\*\/15 \* \* \* \*"\]/);
    assert.match(toml, /VAPID_SUBJECT = "https:\/\/getready-app\.github\.io\/getready\/"/);
    assert.doesNotMatch(toml, /^\s*VAPID_PRIVATE_KEY\s*=/m, 'la clé privée n’est jamais écrite dans le fichier');
});

test('activité du groupe : les autres appareils du canal reçoivent, ni celui qui prévient, ni un autre groupe', async () => {
    const r = await ouvrir();
    try {
        const CANAL = '1'.repeat(32);
        const lea = telephone('https://fcm.googleapis.com/fcm/send/lea');
        const yanis = telephone('https://web.push.apple.com/yanis');
        const autre = telephone('https://fcm.googleapis.com/fcm/send/autre-groupe');
        const inscrire = (id, tel, canal) => r.demander({ action: 'save', deviceId: id, subscription: tel.subscription, tripKey: id.replace(/./g, 'c'), reminders: [], channelToken: canal });
        assert.deepEqual(await inscrire('a'.repeat(32), lea, CANAL), { statut: 200, saved: 0, group: true });
        await inscrire('b'.repeat(32), yanis, CANAL);
        await inscrire('d'.repeat(32), autre, '2'.repeat(32));
        const garde = r.rappels().get(`appareil:${'a'.repeat(32)}`);
        assert.equal(Object.values(garde.channels)[0], await channelHash(CANAL));
        assert.ok(!JSON.stringify(garde).includes(CANAL), 'le code du canal n’est jamais gardé, seulement son empreinte');
        const reponse = await r.demander({ action: 'notify', deviceId: 'a'.repeat(32), channelToken: CANAL, title: 'Road trip en Bretagne', body: 'Léa a lancé un vote : Soir' });
        assert.deepEqual(reponse, { statut: 200, sent: 1 });
        assert.deepEqual(r.envois.map(e => e.adresse), [yanis.subscription.endpoint]);
        assert.deepEqual(lire(Buffer.from(r.envois[0].options.body), yanis), { title: 'Road trip en Bretagne', body: 'Léa a lancé un vote : Soir', tag: `groupe-${(await channelHash(CANAL)).slice(0, 8)}` });
        // Sans appareil (personne qui n'a pas activé les notifications) : tous les inscrits du canal reçoivent.
        assert.deepEqual(await r.demander({ action: 'notify', channelToken: CANAL, title: 'x', body: '' }), { statut: 200, sent: 2 });
        // Mauvais code : personne ne reçoit ; rien n'est gardé du message.
        assert.deepEqual(await r.demander({ action: 'notify', channelToken: '3'.repeat(32), title: 'x', body: '' }), { statut: 200, sent: 0 });
        assert.ok(![...r.rappels().values()].some(v => JSON.stringify(v).includes('lancé un vote')));
        // Quitter le groupe (canal retiré) : plus rien.
        await r.demander({ action: 'save', deviceId: 'b'.repeat(32), subscription: yanis.subscription, tripKey: 'b'.repeat(32).replace(/./g, 'c'), reminders: [], channelToken: null });
        const avant = r.envois.length;
        await r.demander({ action: 'notify', deviceId: 'a'.repeat(32), channelToken: CANAL, title: 'x', body: '' });
        assert.equal(r.envois.length, avant);
    } finally { r.fermer(); }
});

test('activité du groupe : messages mal formés refusés ; 60 par jour et par groupe ; appareil désabonné oublié', async () => {
    let statut = 201;
    const r = await ouvrir({ statut: () => statut });
    try {
        const CANAL = '4'.repeat(32);
        const tel = telephone();
        for (const bad of [{ channelToken: 'court', title: 'x' }, { channelToken: CANAL, title: '' }, { channelToken: CANAL, title: 'x'.repeat(81) }, { channelToken: CANAL, title: 'x', body: 'y'.repeat(201) }, { channelToken: CANAL, title: 'x', deviceId: 'pas-un-appareil' }]) {
            assert.equal((await r.demander({ action: 'notify', ...bad })).statut, 400, JSON.stringify(bad).slice(0, 60));
        }
        assert.equal((await r.demander({ action: 'save', deviceId: 'a'.repeat(32), subscription: tel.subscription, tripKey: SEJOUR, reminders: [], channelToken: 'pas-un-code' })).statut, 400);
        await r.demander({ action: 'save', deviceId: 'a'.repeat(32), subscription: tel.subscription, tripKey: SEJOUR, reminders: [], channelToken: CANAL });
        for (let i = 0; i < CHANNEL_PER_DAY; i += 1) assert.equal((await r.demander({ action: 'notify', channelToken: CANAL, title: `n° ${i}` }, { ip: `198.51.100.${i % 50}` })).statut, 200);
        assert.equal((await r.demander({ action: 'notify', channelToken: CANAL, title: 'de trop' })).statut, 429);
        statut = 410;
        await r.demander({ action: 'notify', channelToken: '5'.repeat(32), title: 'autre groupe' });
        await r.demander({ action: 'save', deviceId: 'b'.repeat(32), subscription: tel.subscription, tripKey: SEJOUR, reminders: [], channelToken: '6'.repeat(32) });
        await r.demander({ action: 'notify', channelToken: '6'.repeat(32), title: 'désabonné' });
        assert.equal(r.rappels().get(`appareil:${'b'.repeat(32)}`), undefined);
    } finally { r.fermer(); }
});
