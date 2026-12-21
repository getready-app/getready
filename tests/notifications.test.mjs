// Rappels du séjour sur le téléphone (js/notifications.js, sw.js, js/app.js) : quels rappels, à quelle heure, ce qui est
// envoyé au relais, et ce que fait le service worker quand un rappel arrive.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import vm from 'node:vm';
import { keyBytes, newDeviceId, pushReminders, pushSupport, reminderTime } from '../js/notifications.js';
import { cleanReminders } from '../flight-api/src/rappels.js';

const lire = name => readFile(new URL(`../${name}`, import.meta.url), 'utf8');
const NOW = new Date(2027, 0, 1, 12, 0); // 1er janvier 2027, midi, heure de l'appareil
const sejour = {
    title: 'Road trip en Bretagne (fictif)', start: '2027-01-20', checklist: { total: 8, completed: 3 },
    flights: [{ name: 'Vol ZZ1234', day: '2027-01-20', time: '08:00' }, { name: 'Vol sans date', day: '' }],
    bookings: [{ name: 'Traversée vers Jersey', day: '2027-01-21' }, { name: 'Musée', day: '' }, { name: 'Visite', day: '' }]
};

test('rappels : 3 jours avant et la veille du départ, la veille d’un vol, une semaine avant une réservation, à 9 h', () => {
    const list = pushReminders(sejour, NOW, day => `«${day}»`);
    assert.deepEqual(list.map(item => [new Date(item.at).getDate(), new Date(item.at).getHours(), item.tag, item.title]), [
        [6, 9, 'resa-sans-date', 'Road trip en Bretagne (fictif) : 2 réservations à faire'],
        [14, 9, 'resa-0', 'Réservation à faire : Traversée vers Jersey'],
        [17, 9, 'depart-3', 'Road trip en Bretagne (fictif) : départ dans 3 jours'],
        [19, 9, 'depart-1', 'Road trip en Bretagne (fictif) : départ demain'],
        [19, 9, 'vol-0', 'Vol ZZ1234 demain à 08:00']
    ]);
    assert.equal(list.find(item => item.tag === 'depart-1').body, '5 préparatifs encore à cocher.');
    assert.equal(list.find(item => item.tag === 'vol-0').body, 'Vérifie l’enregistrement en ligne auprès de la compagnie.');
    assert.equal(list.find(item => item.tag === 'resa-0').body, 'Prévue le «2027-01-21», encore « à réserver » dans Road trip en Bretagne (fictif).');
    assert.equal(pushReminders({ ...sejour, checklist: { total: 2, completed: 2 } }, NOW).find(item => item.tag === 'depart-3').body, 'Tous les préparatifs sont cochés.');
});

test('seulement ce qui est à venir ; rien sans date de départ ; 20 au plus ; textes bornés', () => {
    const late = new Date(2027, 0, 19, 10, 0);
    assert.deepEqual(pushReminders(sejour, late).map(item => item.tag), []);
    assert.deepEqual(pushReminders({ ...sejour, start: '' }, NOW), []);
    const many = pushReminders({ ...sejour, flights: Array.from({ length: 30 }, (_, i) => ({ name: `Vol ${i}`, day: '2027-01-25' })) }, NOW);
    assert.equal(many.length, 20);
    const long = pushReminders({ ...sejour, title: 'x'.repeat(100), bookings: [{ name: 'y'.repeat(100), day: '2027-01-21' }] }, NOW);
    assert.ok(long.every(item => item.title.length <= 80 && item.body.length <= 200));
    // Tout ce que l'appli envoie est accepté par le relais.
    assert.equal(cleanReminders(pushReminders(sejour, NOW), NOW.getTime()).length, 5);
    assert.equal(cleanReminders(long, NOW.getTime()).length, long.length);
});

test('heure : 9 h, heure de l’appareil, même un jour de changement d’heure', () => {
    const at = reminderTime('2027-03-29', 1); // veille : 28 mars, passage à l'heure d'été en France
    assert.deepEqual([at.getFullYear(), at.getMonth(), at.getDate(), at.getHours(), at.getMinutes()], [2027, 2, 28, 9, 0]);
});

test('appareil : iPhone hors écran d’accueil, navigateur sans notifications, refusé, prêt', () => {
    const base = { hasServiceWorker: true, hasPushManager: true, hasNotification: true, isIos: false, isStandalone: false, permission: 'default' };
    assert.equal(pushSupport(base), 'ok');
    assert.equal(pushSupport({ ...base, isIos: true }), 'ios-home');
    assert.equal(pushSupport({ ...base, isIos: true, isStandalone: true }), 'ok');
    assert.equal(pushSupport({ ...base, hasPushManager: false }), 'unsupported');
    assert.equal(pushSupport({ ...base, permission: 'denied' }), 'denied');
    assert.deepEqual([...keyBytes('AQID')], [1, 2, 3]);
    assert.match(newDeviceId(), /^[0-9a-f]{32}$/);
});

test('service worker : un rappel reçu est montré (textes bornés) ; toucher ramène l’appli ou l’ouvre', async () => {
    const source = await lire('sw.js');
    const handlers = new Map();
    const shown = [];
    const opened = [];
    let windows = [];
    const self = {
        location: new URL('https://getready-app.github.io/getready/sw.js'),
        registration: { scope: 'https://getready-app.github.io/getready/', showNotification: async (title, options) => { shown.push({ title, options }); } },
        clients: { claim: async () => {}, matchAll: async () => windows, openWindow: async url => { opened.push(url); } },
        addEventListener: (name, handler) => handlers.set(name, handler),
        skipWaiting: async () => {}
    };
    vm.runInNewContext(source, { self, caches: {}, fetch: async () => ({}), URL, Request: class {} });
    let waited;
    handlers.get('push')({ data: { json: () => ({ title: 'Départ demain', body: 'b'.repeat(300), tag: 'depart-1' }) }, waitUntil: promise => { waited = promise; } });
    await waited;
    assert.equal(shown[0].title, 'Départ demain');
    assert.equal(shown[0].options.body.length, 200);
    assert.equal(shown[0].options.tag, 'depart-1');
    handlers.get('push')({ data: { json: () => { throw new Error('illisible'); } }, waitUntil: promise => { waited = promise; } });
    await waited;
    assert.equal(shown[1].title, 'GetReady', 'message illisible : montré quand même (exigé sur iPhone)');
    let closed = false;
    const focused = [];
    windows = [{ url: 'https://getready-app.github.io/getready/?x', focus: async () => { focused.push(1); } }];
    handlers.get('notificationclick')({ notification: { close: () => { closed = true; } }, waitUntil: promise => { waited = promise; } });
    await waited;
    assert.ok(closed && focused.length === 1 && !opened.length);
    windows = [];
    handlers.get('notificationclick')({ notification: { close() {} }, waitUntil: promise => { waited = promise; } });
    await waited;
    assert.deepEqual(opened, ['https://getready-app.github.io/getready/']);
});

test('branché : bloc Réglages, accord demandé, oubli au changement de compte, jamais en démo ni par lien ; confidentialité', async () => {
    const [app, html, worker, config, privacy] = await Promise.all(['js/app.js', 'index.html', 'sw.js', 'js/flight-api-config.js', 'confidentialite.html'].map(lire));
    assert.match(html, /<section class="settings-panel" id="push-panel" aria-labelledby="push-title" hidden>/);
    assert.match(app, /const permission = await window\.Notification\.requestPermission\(\);/);
    assert.match(app, /if \(previousOwner && previousOwner !== profileOwner\) void forgetPushFor\(previousOwner\);/);
    assert.match(app, /const pushAvailable = \(\) => !DEMO_PREVIEW && !\(typeof READ_LINK_VIEW !== 'undefined' && READ_LINK_VIEW\) && Boolean\(profileOwner\);/);
    // Le relais ne reçoit qu'une empreinte du séjour, jamais le compte ou le séjour en clair.
    assert.match(app, /crypto\.subtle\.digest\('SHA-256', new TextEncoder\(\)\.encode\(`getready-rappels:\$\{profileOwner\}:\$\{currentTripMark\(\) \|\| ''\}`\)\)/);
    assert.match(worker, /'\.\/js\/notifications\.js\?v=\d+'/);
    assert.match(config, /window\.GETREADY_PUSH_PUBLIC_KEY = '[\w-]*';/);
    assert.match(privacy, /Les rappels sur ton téléphone/);
});
