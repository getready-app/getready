// Rappels du séjour sur le téléphone (js/notifications.js, sw.js, js/app.js) : quels rappels, à quelle heure, ce qui est
// envoyé au relais, et ce que fait le service worker quand un rappel arrive.
import assert from 'node:assert/strict';
import { readFile } from './aides/lire-site.mjs';
import test from 'node:test';
import vm from 'node:vm';
import { GROUP_EVENTS_MAX, groupEvents, groupItemKeys, isChannelToken, keyBytes, newDeviceId, pushReminders, pushSupport, reminderTime } from '../js/notifications.js';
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

test('activité du groupe : seulement ce qui vient d’être ajouté ; un commentaire n’est jamais cité', () => {
    const before = {
        votes: [{ id: 1, question: 'Plage ?' }], envies: [{ id: 2, texte: 'Kayak' }], commentaires: [{ id: 3, type: 'texte', voter: 'moi', texte: 'ancien', cible: 'envie:2' }],
        programme: [{ id: 10, activites: [{ id: 11, texte: 'Remparts', date: '2027-01-20' }] }]
    };
    const seen = groupItemKeys(before);
    assert.deepEqual([...seen].sort(), ['activite:11', 'commentaire:3', 'envie:2', 'vote:1']);
    const after = {
        ...before,
        votes: [...before.votes, { id: 4, question: 'Soir' }],
        envies: [...before.envies, { id: 5, texte: 'Phare' }],
        commentaires: [...before.commentaires, { id: 6, type: 'texte', voter: 'moi', texte: 'Il faut réserver la veille, code 1234', cible: 'envie:2' },
            { id: 7, type: 'texte', voter: 'autre', texte: 'pas de moi', cible: 'envie:2' }, { id: 'pouce:envie:2:moi', type: 'pouce', voter: 'moi', cible: 'envie:2' }],
        programme: [{ id: 10, activites: [...before.programme[0].activites, { id: 12, texte: 'Phare du Grand Jardin', date: '2027-01-21' }] }]
    };
    const events = groupEvents(after, seen, { me: 'Léa', voter: 'moi', label: day => `«${day}»` });
    assert.deepEqual(events, [
        'Léa a lancé un vote : Soir',
        'Léa a ajouté une envie : Phare',
        'Léa a ajouté « Phare du Grand Jardin » au planning («2027-01-21»)',
        'Léa a commenté « Kayak »'
    ]);
    assert.ok(!events.join(' ').includes('réserver') && !events.join(' ').includes('1234'), 'jamais le message');
    assert.deepEqual(groupEvents(after, groupItemKeys(after), { me: 'Léa', voter: 'moi' }), [], 'rien de neuf');
    // Activité déplacée ou modifiée (même repère) : rien.
    const moved = { ...after, programme: [{ id: 10, activites: [{ id: 11, texte: 'Remparts (modifié)', date: '2027-01-22' }] }] };
    assert.deepEqual(groupEvents(moved, groupItemKeys(after), { me: 'Léa', voter: 'moi' }), []);
    assert.equal(GROUP_EVENTS_MAX, 3);
    assert.ok(isChannelToken('a'.repeat(32)) && !isChannelToken('A'.repeat(32)) && !isChannelToken('court'));
    assert.ok(groupEvents({ envies: [{ id: 9, texte: 'x'.repeat(500) }] }, new Set(), { me: 'y'.repeat(100) })[0].length <= 200);
});

test('code du canal créé deux fois en même temps : le même gardé partout, sans question', async () => {
    const source = await lire('js/firebase-sync.js');
    const start = source.indexOf('// ---------- Réunir deux versions d\'un séjour (C1) ----------');
    const merge = vm.runInNewContext(`${source.slice(start, source.indexOf('\nfunction isUntouchedLocalTrip(', start))}\nmergeTripVersions`, {});
    const base = { tripTitle: 'Bretagne' };
    const one = merge(base, { ...base, canalNotif: 'b'.repeat(32) }, { ...base, canalNotif: 'a'.repeat(32) });
    const two = merge(base, { ...base, canalNotif: 'a'.repeat(32) }, { ...base, canalNotif: 'b'.repeat(32) });
    assert.equal(one.canalNotif, 'a'.repeat(32));
    assert.equal(two.canalNotif, 'a'.repeat(32));
    assert.equal(merge({ ...base, canalNotif: 'c'.repeat(32) }, { ...base, canalNotif: 'd'.repeat(32) }, { ...base, canalNotif: 'c'.repeat(32) }).canalNotif, 'd'.repeat(32), 'changé d’un seul côté : gardé');
});

test('activité du groupe branchée : après chaque modification ici, jamais pour une version reçue ; jamais un lecteur ; code changé quand on retire quelqu’un ; jamais dans un lien', async () => {
    const [app, sync, lien] = await Promise.all(['js/app.js', 'js/firebase-sync.js', 'js/lien-lecture.js'].map(lire));
    assert.match(app, /if \(typeof notifyGroupOfAdditions === 'function'\) notifyGroupOfAdditions\(\);\n\}/);
    assert.match(app, /window\.refreshAllUI = \(\) => \{\n {4}refreshFromSync\(\);\n {4}if \(typeof markGroupSeen === 'function'\) markGroupSeen\(\);\n\};/);
    assert.match(app, /events\.length > GROUP_EVENTS_MAX \|\| !pushAvailable\(\) \|\| isReadOnlyTrip/);
    assert.match(sync, /window\.rotateGroupChannel\?\.\(\);\n {8}setShareStatus\('cloud-members-feedback', inviteRevoked/);
    assert.doesNotMatch(lien, /canalNotif/);
});
