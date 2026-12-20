// Bilan du voyage et souvenirs (js/bilan.js) : aucune journée ni aucun souvenir perdu, texte du partage exact.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { activitiesLine, reviewDays, reviewFacts, reviewMoment, settlementText, unpaidNote } from '../js/bilan.js';

const isoOf = value => (/^\d{4}-/.test(value || '') ? value : { '31 août': '2026-08-31', '1 sept.': '2026-09-01', '3 sept.': '2026-09-03', '20 sept.': '2026-09-20' }[value] || '');
const days = trip => reviewDays(trip, isoOf, time => time || '99');
const TRIP = {
    tripStart: '2026-08-31', tripEnd: '2026-09-03',
    programme: [{ ville: 'Osaka', jours: ['31 août', '1 sept.'], activites: [{ date: '1 sept.', heure: '18:00', texte: 'Dîner' }, { date: '1 sept.', heure: '09:00', texte: 'Château' }] },
        { ville: 'Kyoto', jours: ['1 sept.', '3 sept.'], activites: [{ date: 'illisible', texte: 'Perdue' }] }],
    souvenirs: [{ id: 1, date: '2026-09-02', texte: 'Pluie et ramen' }, { id: 2, date: '2026-09-01', texte: 'A' }, { id: 3, date: '2026-09-01', texte: 'B' }]
};

test('toutes les journées du voyage, dans l’ordre, même sans étape', () => {
    const list = days(TRIP);
    assert.deepEqual(list.map(day => day.iso), ['2026-08-31', '2026-09-01', '2026-09-02', '2026-09-03']);
    assert.deepEqual(list[1], { iso: '2026-09-01', cities: ['Osaka', 'Kyoto'], activities: ['Château', 'Dîner'], memories: [TRIP.souvenirs[1], TRIP.souvenirs[2]] });
    assert.deepEqual([list[2].cities, list[2].memories[0].texte], [[], 'Pluie et ramen']);
});

test('étape supprimée, dates changées ou absentes : aucun souvenir ne disparaît', () => {
    const count = trip => days(trip).flatMap(day => day.memories).length;
    assert.equal(count({ ...TRIP, programme: [] }), 3);
    assert.equal(count({ ...TRIP, tripStart: '2027-01-01', tripEnd: '2027-01-02' }), 3);
    assert.equal(count({ ...TRIP, tripStart: '', tripEnd: '' }), 3);
    assert.ok(days({ ...TRIP, programme: [{ ville: 'Nara', jours: ['20 sept.'], activites: [] }] }).some(day => day.iso === '2026-09-20'), 'journée hors des dates gardée');
    for (const broken of [{}, { programme: null, souvenirs: 'x' }, { programme: [null], souvenirs: [null, { id: 1 }] }, { tripStart: '2026-09-03', tripEnd: '2026-08-31' }]) assert.deepEqual(days(broken), []);
    assert.ok(days({ tripStart: '2026-01-01', tripEnd: '2999-01-01' }).length < 500, 'dates absurdes : pas de page infinie');
});

test('avant, pendant, après : premier et dernier jour compris', () => {
    const at = today => reviewMoment('2026-08-31', '2026-09-14', today);
    assert.deepEqual(['2026-08-30', '2026-08-31', '2026-09-14', '2026-09-15'].map(at), ['', 'during', 'during', 'after']);
    assert.equal(reviewMoment('', '2026-09-14', '2026-12-20'), '');
});

test('chiffres, résumé d’une journée et accords', () => {
    const list = days(TRIP);
    assert.deepEqual(reviewFacts({ programme: [{ ville: 'Osaka' }, { ville: 'osaka ' }, { ville: '' }] }, list, () => true), [{ count: 4, label: 'jours' }, { count: 1, label: 'étape' }, { count: 2, label: 'activités' }]);
    assert.deepEqual([activitiesLine([]), activitiesLine(['a', 'b', 'c', 'd']), activitiesLine(['a', 'b', 'c', 'd', 'e'])], ['', 'a · b · c · d', 'a · b · c · et 2 autres']);
    assert.deepEqual([unpaidNote(0), unpaidNote(1), unpaidNote(2)], ['', '1 dépense n’est pas marquée payée : elle ne compte pas ici.', '2 dépenses ne sont pas marquées payées : elles ne comptent pas ici.']);
});

test('texte à envoyer : qui doit combien à qui', () => {
    const money = value => `${value} €`;
    assert.equal(settlementText('Japon', 300, [{ from: 'Léa', to: 'Yanis', amount: 20 }], money), 'Japon : bilan des dépenses\nTotal : 300 €\n\nLéa doit 20 € à Yanis');
    assert.match(settlementText('', 0, [], money), /^Voyage : [\s\S]*équilibrés\.$/);
});

test('bouton « Ajouter » rond, jusqu’à 1079 px : le texte est caché, jamais débordant', async () => {
    const css = await readFile(new URL('../css/epure.css', import.meta.url), 'utf8');
    const round = css.indexOf('.app-topbar :is(.app-topbar-add, .app-topbar-settings) {');
    const media = css.lastIndexOf('@media', round);
    assert.match(css.slice(media, round), /^@media \(max-width: 1079px\)[\s\S]*\.app-topbar-add span \{ display: none; \}/);
});

test('branché : page, fenêtre, hors connexion, confidentialité', async () => {
    const [html, worker, privacy] = await Promise.all(['index.html', 'sw.js', 'confidentialite.html'].map(path => readFile(new URL(`../${path}`, import.meta.url), 'utf8')));
    for (const id of ['trip-review-card', 'page-bilan', 'review-days', 'review-split', 'modal-memory', 'memory-text', 'book-memories']) assert.ok(html.includes(`id="${id}"`), id);
    assert.match(worker, /'\.\/js\/bilan\.js\?v=\d+'/);
    assert.match(privacy, /tes souvenirs de voyage/);
});
