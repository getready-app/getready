// Rappels de l'accueil (js/rappels.js) : ce qui demande une action, au bon moment, sans rien inventer.
import assert from 'node:assert/strict';
import { readFile } from './aides/lire-site.mjs';
import test from 'node:test';
import { tripReminders } from '../js/rappels.js';

const base = { today: '2027-03-01', clock: '09:00', start: '2027-03-04', end: '2027-03-10' };
const texts = (options, label) => tripReminders({ ...base, ...options }, label).map(item => item.text);

test('rien sans dates, rien après le séjour, rien quand tout est réglé', () => {
    const everything = { documents: [{ title: 'Passeport · Léa', level: 'alert', text: 'Expire avant le départ' }], bookings: [{ name: 'Ferry', day: '2027-03-05' }], checklist: { total: 3, completed: 1 }, unpaid: 2 };
    assert.deepEqual(tripReminders({ ...base, start: '', ...everything }), []);
    assert.deepEqual(tripReminders({ ...base, today: '2027-03-11', ...everything }), []);
    assert.deepEqual(tripReminders({ ...base, checklist: { total: 3, completed: 3 } }), []);
});

test('documents : à refaire toujours en premier ; marge du passeport et date manquante avant le départ ; au-delà de deux, regroupés', () => {
    const documents = [
        { title: 'Passeport · Léa', level: 'alert', text: 'Expire avant le départ', icon: 'fa-passport' },
        { title: 'Visa', level: 'warn', text: 'Date à compléter' },
        { title: 'Passeport · Nora', level: 'warn', text: 'Expire moins de 6 mois après le retour', isMargin: true },
        { title: 'Assurance', level: 'ok', text: 'Valable jusqu’au retour' }
    ];
    const [first, second, rest] = tripReminders({ ...base, documents });
    assert.deepEqual([first.level, first.text, first.args], ['alert', 'Passeport · Léa : expire avant le départ', ['infos', 'documents']]);
    assert.equal(second.text, 'Visa : date de fin à compléter');
    assert.equal(rest.text, '1 autre document à vérifier');
    assert.deepEqual(texts({ today: '2026-12-01', documents: [documents[1]] }), [], 'date manquante : seulement dans les 60 jours');
    assert.deepEqual(texts({ today: '2027-03-05', documents: [documents[2]] }), [], 'marge du passeport : plus utile une fois parti');
});

test('réservations : à 30 jours du départ, ou à 14 jours de leur date ; passées : plus de rappel ; date en clair', () => {
    const bookings = [{ name: 'Ferry', day: '2027-03-05' }, { name: 'Musée', day: '' }, { name: 'Dîner', day: '2027-02-28' }];
    assert.deepEqual(texts({ bookings }, day => `le ${day}`), ['Musée : encore à réserver', 'Ferry : encore à réserver (le 2027-03-05)'], 'sans date : compte comme le départ (dans 3 jours), avant le ferry (dans 4 jours)');
    const far = { today: '2027-01-01' };
    assert.deepEqual(texts({ ...far, bookings: [{ name: 'Ferry', day: '2027-03-05' }] }), [], 'départ dans deux mois : pas encore');
    assert.deepEqual(texts({ ...far, bookings: [{ name: 'Concert', day: '2027-01-10' }] }), ['Concert : encore à réserver (2027-01-10)'], 'avant le séjour, mais bientôt');
    assert.equal(tripReminders({ ...base, bookings: [{ name: 'Ferry', day: '2027-03-03' }] })[0].level, 'alert', 'dans 2 jours : urgent');
});

test('préparatifs : la dernière semaine, « demain » urgent', () => {
    assert.deepEqual(texts({ checklist: { total: 6, completed: 2 } }), ['Départ dans 3 jours : 4 préparatifs à cocher']);
    const tomorrow = tripReminders({ ...base, today: '2027-03-03', checklist: { total: 2, completed: 1 } })[0];
    assert.deepEqual([tomorrow.level, tomorrow.text], ['alert', 'Départ demain : 1 préparatif à cocher']);
    assert.deepEqual(texts({ today: '2027-02-20', checklist: { total: 6, completed: 2 } }), [], 'à 12 jours : pas encore');
});

test('vols : dans les 2 jours, pas déjà partis ; aucune heure d’ouverture inventée', () => {
    const flights = [{ name: 'Vol ZZ1', day: '2027-03-03', time: '18:40' }, { name: 'Vol ZZ2', day: '2027-03-01', time: '08:00' }, { name: 'Vol ZZ3', day: '2027-03-01', time: '' }, { name: 'Vol ZZ4', day: '2027-03-06', time: '' }];
    assert.deepEqual(texts({ flights }), ['Vol ZZ3 aujourd’hui : vérifie l’enregistrement en ligne auprès de la compagnie', 'Vol ZZ1 après-demain à 18:40 : vérifie l’enregistrement en ligne auprès de la compagnie']);
    assert.ok(!texts({ flights }).some(text => /\d+ ?h avant|ouvre/.test(text)));
});

test('pendant le séjour : dépenses « à payer » ; avant le départ : ce sont des estimations, rien', () => {
    assert.deepEqual(texts({ today: '2027-03-06', unpaid: 2 }), ['2 dépenses encore « à payer » : marque-les quand c’est réglé']);
    assert.deepEqual(texts({ today: '2027-03-10', unpaid: 1 }), ['1 dépense encore « à payer » : marque-la quand c’est réglé'], 'dernier jour compris');
    assert.deepEqual(texts({ unpaid: 2 }), []);
});

test('branché : accueil, actions connues, hors connexion, pas de taille de texte hors échelle', async () => {
    const [app, html, worker, css] = await Promise.all(['js/app.js', 'index.html', 'sw.js', 'css/epure.css'].map(name => readFile(new URL(`../${name}`, import.meta.url), 'utf8')));
    assert.match(html, /<section class="dashboard-reminders" id="dashboard-reminders" aria-labelledby="dashboard-reminders-title" hidden>/);
    assert.ok(html.indexOf('id="dashboard-reminders"') < html.indexOf('class="dashboard-stats"'));
    assert.match(app, /function renderDashboardSummary\(\) \{\n {4}renderDashboardTripShell\(\);\n {4}renderDashboardReminders\(\);/);
    for (const action of ['switchDashboardTab', 'openDashboardReservations']) assert.match(app.slice(app.indexOf('const ACTIONS = {')), new RegExp(`\\n {4}${action},`));
    assert.match(app, /if \(tabId === 'infos' && itineraryFocus === 'vols'\) switchNotebookTab\('vols'\);/);
    assert.match(worker, /'\.\/js\/rappels\.js\?v=\d+'/);
    assert.doesNotMatch((await readFile(new URL('../js/rappels.js', import.meta.url), 'utf8')), /fetch\(|localStorage/);
    const start = css.indexOf('Accueil : « À ne pas oublier »');
    const next = css.indexOf('/* ====', start + 100);
    const block = css.slice(start, next > 0 ? next : undefined);
    assert.deepEqual([...new Set(block.match(/font-size: (\d+)px/g))].sort(), ['font-size: 13px', 'font-size: 15px']);
});
