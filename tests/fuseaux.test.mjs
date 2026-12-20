// Fuseaux des vols et trajets (js/fuseaux.js) : décalage, jour d'arrivée, durée réelle, et rien quand le lieu n'est pas sûr.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { durationLabel, placeZone, travelTimes } from '../js/fuseaux.js';

const go = (day, from, depart, to, arrive, stops) => { const times = travelTimes({ day, from: placeZone({ code: from, city: from }), to: placeZone({ code: to, city: to }), depart, arrive, stops }); return times && [times.offset, times.when, durationLabel(times.minutes)]; };

test('lieux : code d’aéroport d’abord, puis ville ; ambigu ou inconnu : rien', () => {
    assert.equal(placeZone({ code: ' hnd ', city: 'Paris' }), 'Asia/Tokyo');
    assert.equal(placeZone({ city: 'Gare du Nord, Paris' }), 'Europe/Paris');
    assert.equal(placeZone({ city: 'London St Pancras' }), 'Europe/London');
    assert.equal(placeZone({ city: 'Séoul' }), 'Asia/Seoul');
    for (const city of ['Rue de Londres, Paris', 'Porto-Vecchio', 'Trifouilly', 'États-Unis', '', undefined]) assert.equal(placeZone({ city }), '', String(city));
    assert.equal(placeZone({ code: 'ZZZ' }), '');
});

test('vols réels : jour d’arrivée et durée', () => {
    assert.deepEqual(go('2027-01-15', 'CDG', '13:30', 'HND', '09:30'), ['+8 h', 'le lendemain', '12 h']);
    assert.deepEqual(go('2027-07-15', 'CDG', '13:30', 'HND', '08:30'), ['+7 h', 'le lendemain', '12 h'], 'heure d’été en France');
    assert.deepEqual(go('2027-01-15', 'CDG', '10:15', 'YUL', '12:05'), ['−6 h', '', '7 h 50']);
    assert.deepEqual(go('2027-01-15', 'YUL', '18:40', 'CDG', '07:30'), ['+6 h', 'le lendemain', '6 h 50']);
    assert.deepEqual(go('2027-01-15', 'HND', '17:00', 'LAX', '10:00'), ['−17 h', '', '10 h'], 'ligne de changement de date : arrivée « avant » le départ');
    assert.deepEqual(go('2027-01-15', 'AKL', '00:30', 'HNL', '10:30'), ['−23 h', 'la veille', '9 h']);
});

test('trains et bateaux : même fuseau, nuit, une heure d’écart', () => {
    assert.deepEqual(go('2027-01-15', 'Paris', '10:00', 'Londres', '10:30'), ['−1 h', '', '1 h 30']);
    assert.deepEqual(go('2027-01-15', 'Paris', '21:00', 'Nice', '08:30'), ['même heure', 'le lendemain', '11 h 30']);
    assert.deepEqual(go('2027-03-28', 'Paris', '01:30', 'Lyon', '04:30'), ['même heure', '', '2 h'], 'nuit du passage à l’heure d’été');
});

test('escale complète : durée totale ; escale incomplète, heure ou lieu manquant : pas de durée inventée', () => {
    const stop = { zone: 'Asia/Dubai', arrive: '23:30', depart: '03:00' };
    assert.deepEqual(go('2027-01-15', 'CDG', '14:00', 'HND', '17:00', [stop]), ['+8 h', 'le lendemain', '19 h']);
    for (const broken of [{ ...stop, zone: '' }, { ...stop, depart: '' }]) assert.deepEqual(go('2027-01-15', 'CDG', '14:00', 'HND', '17:00', [broken]), ['+8 h', '', '0 min']);
    assert.deepEqual(go('2027-01-15', 'CDG', '', 'HND', '17:00'), ['+8 h', '', '0 min']);
    assert.equal(go('2027-01-15', 'CDG', '10:00', 'Trifouilly', '12:00'), null);
    assert.equal(go('', 'CDG', '10:00', 'HND', '12:00'), null);
});

test('chaque code d’aéroport : unique, dans un fuseau que l’appareil connaît ; hors connexion et sans envoi', async () => {
    const [source, worker] = await Promise.all(['js/fuseaux.js', 'sw.js'].map(path => readFile(new URL(`../${path}`, import.meta.url), 'utf8')));
    const table = source.slice(source.indexOf('const AIRPORTS'), source.indexOf('const airportZones'));
    const codes = [...table.matchAll(/'([\w/]+)': '([A-Z ]+)'/g)].flatMap(([, zone, list]) => { new Intl.DateTimeFormat('fr', { timeZone: zone }); return list.split(' '); });
    assert.ok(codes.length > 200 && codes.every(code => /^[A-Z]{3}$/.test(code)));
    assert.equal(new Set(codes).size, codes.length);
    assert.match(worker, /'\.\/js\/fuseaux\.js\?v=\d+'/);
    assert.doesNotMatch(source, /fetch\(/);
});
