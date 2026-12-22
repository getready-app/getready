// Mode « Aujourd'hui » (js/aujourdhui.js) : le calcul de la journée et son HTML, sans navigateur.
import assert from 'node:assert/strict';
import { readFile } from './aides/lire-site.mjs';
import test from 'node:test';
import { dayPlan, deviceClock, directionsUrl, findPhone, LATE_MINUTES, placeInMapsLink, todayHtml, tripDay, whenText } from '../js/aujourdhui.js';

const at = (hours, minutes = 0) => new Date(2027, 0, 20, hours, minutes);
const item = (clock, label = clock) => ({ clock, label, icon: 'fa-ticket', sub: '' });
const tools = {
    esc: value => String(value ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;'),
    safeUrl: url => (/^https?:\/\//i.test(url || '') ? url : ''),
    actionAttrs: (action, args) => `data-action="${action}" data-action-args='${JSON.stringify(args)}'`,
    piecesHtml: (category, id) => `<div data-pieces="${category}:${id}"></div>`
};
const html = (options = {}) => todayHtml({ plan: dayPlan(options.items || [], at(12)), now: at(12), trip: { day: 3, total: 8 }, stay: null, ...options }, tools);

test('jour du séjour : premier et dernier jour compris, rien avant ni après', () => {
    const [start, end] = [new Date(2027, 0, 18), new Date(2027, 0, 25)];
    assert.deepEqual(tripDay(start, end, at(23, 59)), { day: 3, total: 8 });
    assert.deepEqual(tripDay(start, end, new Date(2027, 0, 18, 0, 1)), { day: 1, total: 8 });
    assert.deepEqual(tripDay(start, end, new Date(2027, 0, 25, 23, 59)), { day: 8, total: 8 });
    for (const out of [new Date(2027, 0, 17, 23, 59), new Date(2027, 0, 26)]) assert.equal(tripDay(start, end, out), null);
    assert.equal(tripDay(null, end, at(12)), null);
    // Changement d'heure (28 mars 2027 en France) : une journée de 23 h compte pour un jour.
    assert.deepEqual(tripDay(new Date(2027, 2, 27), new Date(2027, 2, 30), new Date(2027, 2, 29)), { day: 3, total: 4 });
});

test('avec une heure de fin, l’activité reste affichée jusqu’à la fin', () => {
    const musee = { ...item('10:00', 'Musée'), clockEnd: '12:30' };
    const soir = { ...item('22:00', 'Concert'), clockEnd: '01:00' };
    assert.equal(dayPlan([musee, item('14:00')], at(12, 29)).next.label, 'Musée');
    assert.equal(dayPlan([musee, item('14:00')], at(12, 30)).next.label, '14:00');
    assert.equal(dayPlan([soir], at(23, 50)).next.label, 'Concert');
    assert.equal(whenText('10:00', at(12), '12:30'), 'En cours, jusqu’à 12:30');
    assert.equal(whenText('10:00', at(9, 30), '12:30'), 'Dans 30 min');
    assert.equal(whenText('10:00', at(10, 5)), 'Prévu il y a 5 min');
});

test('le prochain rendez-vous reste affiché pendant un petit retard, puis laisse la place au suivant', () => {
    const items = [item('19:30'), item('09:30'), item('14:00'), item('', 'Musée')];
    const labels = plan => ({ past: plan.past.map(x => x.label), next: plan.next?.label ?? null, later: plan.later.map(x => x.label), untimed: plan.untimed.map(x => x.label) });
    assert.deepEqual(labels(dayPlan(items, at(12))), { past: ['09:30'], next: '14:00', later: ['19:30'], untimed: ['Musée'] });
    assert.equal(dayPlan(items, at(14, LATE_MINUTES)).next.label, '14:00');
    assert.equal(dayPlan(items, at(14, LATE_MINUTES + 1)).next.label, '19:30');
    assert.deepEqual(labels(dayPlan(items, at(23))), { past: ['09:30', '14:00', '19:30'], next: null, later: [], untimed: ['Musée'] });
});

test('téléphone pas à l’heure du lieu : temps restant réel, ordre réel, heure du téléphone écrite', () => {
    const [vol, visite, soir] = [item('10:15', 'Vol'), { ...item('14:00', 'Visite'), shift: 360 }, { ...item('19:30', 'Dîner'), shift: 360, clockEnd: '21:00' }];
    const plan = dayPlan([soir, visite, item('16:00', 'Appel'), vol], at(12));
    assert.deepEqual([plan.past.map(x => x.label), plan.next.label, plan.later.map(x => x.label)], [['Vol'], 'Appel', ['Visite', 'Dîner']]);
    assert.equal(whenText('14:00', at(12), '', 360), 'Dans 8 h');
    assert.equal(whenText('10:00', at(17), '12:30', 360), 'En cours, jusqu’à 12:30');
    assert.equal(dayPlan([{ ...item('10:00', 'Musée'), clockEnd: '12:30', shift: 360 }], at(18, 29)).next.label, 'Musée');
    assert.equal(dayPlan([{ ...item('10:00', 'Musée'), clockEnd: '12:30', shift: 360 }], at(18, 30)).next, null);
    assert.equal(deviceClock(visite), '20:00 sur cet appareil');
    assert.equal(deviceClock(soir), '01:30 le lendemain sur cet appareil');
    assert.equal(deviceClock({ clock: '06:00', shift: -480 }), '22:00 la veille sur cet appareil');
    assert.equal(deviceClock({ clock: '14:00', shift: 0 }), '');
    assert.match(html({ items: [visite] }), /Heure locale · 20:00 sur cet appareil/);
    assert.doesNotMatch(html({ items: [item('14:00')] }), /[Hh]eure locale/);
});

test('temps restant, dit simplement', () => {
    const texts = [[13, 59, 'Dans 1 min'], [13, 0, 'Dans 1 h'], [12, 55, 'Dans 1 h 05'], [14, 0, 'C’est maintenant'], [14, 12, 'Prévu il y a 12 min']];
    for (const [h, m, text] of texts) assert.equal(whenText('14:00', at(h, m)), text);
});

test('numéro de téléphone : reconnu dans les notes, jamais confondu avec une référence, une date ou un prix', () => {
    assert.deepEqual(findPhone('Table pour deux. Téléphone : +1 514 555 0142.'), { label: '+1 514 555 0142', dial: '+15145550142' });
    assert.equal(findPhone('Appeler le 01 99 00 12 34 avant 18 h').dial, '0199001234');
    assert.equal(findPhone('+81 3-1234-5678').dial, '+81312345678');
    for (const text of ['', null, 'Réf. 0123456789012', 'AB0199001234', '2027-01-20 19:30', '12 000,50 €', 'FICTIF-MTL-003', '+12']) assert.equal(findPhone(text), null, String(text));
});

test('itinéraire : le nom du lieu est lu dans un lien Google Maps, jamais ailleurs', () => {
    assert.equal(placeInMapsLink('https://maps.google.com/?q=Belv%C3%A9d%C3%A8re+Kondiaronk'), 'Belvédère Kondiaronk');
    assert.equal(placeInMapsLink('https://www.google.fr/maps/search/?api=1&query=Osaka'), 'Osaka');
    for (const link of ['https://google.com.pirate.test/?q=Osaka', 'https://google.pirate/?q=Osaka', 'https://faux-google.com/?q=Osaka', 'https://exemple.test/?q=secret', 'Osaka', '']) assert.equal(placeInMapsLink(link), '');
    assert.equal(directionsUrl('Gare & port'), 'https://www.google.com/maps/dir/?api=1&destination=Gare%20%26%20port');
});

test('boutons seulement quand ils servent ; textes saisis échappés', () => {
    const bare = html({ items: [item('14:00', '<b>Visite</b>')] });
    assert.match(bare, /&lt;b>Visite&lt;\/b>/);
    assert.doesNotMatch(bare, /Itinéraire<|Appeler|Ouvrir le billet|data-pieces/);
    const plan = dayPlan([{ ...item('19:30', 'Dîner'), id: 7, piece: 'billets', reference: 'R42', ticketLink: 'javascript:alert(1)' }], at(12));
    Object.assign(plan.next, { directions: directionsUrl('Restaurant'), phone: findPhone('+1 514 555 0142') });
    const full = html({ plan });
    assert.match(full, /Réf\. R42/);
    assert.match(full, /href="tel:\+15145550142" aria-label="Appeler le \+1 514 555 0142"/);
    assert.match(full, /data-pieces="billets:7"/);
    assert.doesNotMatch(full, /javascript:/);
});

test('journée vide, fin de journée et dernier jour', () => {
    assert.match(html(), /Rien de prévu aujourd’hui/);
    assert.match(html({ items: [item('09:30')] }), /Plus rien à heure fixe aujourd’hui[\s\S]*Déjà passé \(1\)/);
    const stay = { id: 1, name: 'Hôtel fictif', city: 'Montréal', isLastDay: false };
    assert.match(html({ stay }), /<small>Ce soir<\/small><strong>Hôtel fictif<\/strong>/);
    assert.match(html({ stay: { ...stay, isLastDay: true } }), /<small>Hébergement<\/small>/);
    assert.match(html(), /jour 3 sur 8/);
    assert.match(html(), /data-action="openAddBudgetModal"/);
});

test('branché à l’accueil : disponible hors connexion, caché hors du séjour, une seule météo à l’écran', async () => {
    const [app, page, worker] = await Promise.all(['js/app.js', 'index.html', 'sw.js'].map(file => readFile(new URL(`../${file}`, import.meta.url), 'utf8')));
    assert.match(worker, /'\.\/js\/aujourdhui\.js\?v=\d+'/);
    assert.match(page, /<section class="today-mode" id="today-mode" aria-labelledby="today-mode-title" hidden><\/section>\s*<div class="hero-main">/, 'avant la carte du séjour, aussi pour le clavier');
    assert.match(app, /todayMode \? '' : '<div class="today-card-weather" id="today-card-weather"/);
    assert.match(app, /document\.addEventListener\('visibilitychange', refreshTodayMode\)/, 'à jour quand le téléphone sort de la poche');
});
