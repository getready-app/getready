// Alertes d'une journée du planning (js/alertes.js).
import assert from 'node:assert/strict';
import { readFile } from './aides/lire-site.mjs';
import test from 'node:test';
import { dayAlerts } from '../js/alertes.js';

const VIEUX_PORT = { lat: 45.5086, lng: -73.5503 };
const BELVEDERE = { lat: 45.5039, lng: -73.5874 }; // environ 50 min à pied
const AEROPORT = { lat: 45.4577, lng: -73.7497 };  // environ 20 km
const jour = (...items) => dayAlerts(items.map(([clock, position = null]) => ({ clock, position })));

test('même heure : signalée, même sans lieu', () => {
    const { between, hasAlert } = jour(['09:30'], ['09:30']);
    assert.deepEqual(between, [null, { text: 'même heure que l’activité précédente', isAlert: true }]);
    assert.equal(hasAlert, true);
});

test('pas le temps d’y aller à pied : signalé seulement si c’est sûr', () => {
    assert.deepEqual(jour(['09:30', VIEUX_PORT], ['10:00', BELVEDERE]).between[1], { text: 'environ 50 min à pied, mais seulement 30 min entre les deux', isAlert: true });
    for (const clock of ['10:20', '14:00', '']) assert.deepEqual(jour(['09:30', VIEUX_PORT], [clock, BELVEDERE]).between[1], { text: 'environ 50 min à pied', isAlert: false }, clock);
    assert.equal(jour(['09:30', VIEUX_PORT], ['10:00']).between[1], null, 'lieu inconnu : rien à dire');
});

test('heure de fin : vrai chevauchement, même avec une activité plus ancienne', () => {
    const avec = (...items) => dayAlerts(items.map(([clock, end, name, position = null]) => ({ clock, end, name, position })));
    assert.deepEqual(avec(['10:00', '12:00', 'Musée'], ['11:30', '', 'Café']).between[1], { text: 'commence avant la fin de «\u00a0Musée\u00a0»', isAlert: true });
    const longue = avec(['09:00', '13:00', 'Visite guidée'], ['10:00', '10:30', 'Pause'], ['12:00', '', 'Parc']);
    assert.deepEqual(longue.between.slice(1).map(item => item.text), ['commence avant la fin de «\u00a0Visite guidée\u00a0»', 'commence avant la fin de «\u00a0Visite guidée\u00a0»']);
    assert.equal(avec(['10:00', '12:00', 'Musée'], ['12:00', '', 'Café']).hasAlert, false, 'l’une finit quand l’autre commence');
    assert.equal(avec(['10:00', '12:00', 'Musée'], ['23:00', '01:00', 'Concert']).hasAlert, false, 'fin après minuit');
    assert.equal(avec(['22:00', '01:00', 'Concert'], ['23:30', '', 'Taxi']).hasAlert, true);
});

test('heure de fin : le temps de trajet se compte depuis la fin', () => {
    const avec = end => dayAlerts([{ clock: '09:30', end, position: VIEUX_PORT }, { clock: '11:30', position: BELVEDERE }]).between[1];
    assert.deepEqual(avec(''), { text: 'environ 50 min à pied', isAlert: false });
    assert.deepEqual(avec('11:00'), { text: 'environ 50 min à pied, mais seulement 30 min entre les deux', isAlert: true });
    assert.deepEqual(avec('11:30'), { text: 'environ 50 min à pied, mais aucun temps entre les deux', isAlert: true });
});

test('trop loin à pied : signalé seulement si même en voiture c’est trop court', () => {
    assert.equal(jour(['09:30', VIEUX_PORT], ['10:30', AEROPORT]).hasAlert, false);
    assert.deepEqual(jour(['09:30', VIEUX_PORT], ['09:40', AEROPORT]).between[1], { text: 'environ 20 km, loin à pied, mais seulement 10 min entre les deux', isAlert: true });
});

test('journée chargée : 7 activités, ou 2 h de marche', () => {
    const heures = n => Array.from({ length: n }, (_, i) => [`${String(8 + i).padStart(2, '0')}:00`]);
    assert.equal(jour(...heures(6)).busy, '');
    assert.equal(jour(...heures(7)).busy, 'Journée chargée : 7 activités.');
    const marche = jour(['08:00', VIEUX_PORT], ['11:00', BELVEDERE], ['14:00', VIEUX_PORT], ['17:00', BELVEDERE]);
    assert.equal(marche.busy, 'Journée chargée : environ 2 h 30 de marche.');
    assert.equal(marche.hasAlert, true);
    assert.deepEqual(jour(), { between: [], busy: '', hasAlert: false });
});

test('branché dans le planning : sur la journée et sur sa date, lu par les lecteurs d’écran', async () => {
    const [app, worker] = await Promise.all(['js/app.js', 'sw.js'].map(name => readFile(new URL(`../${name}`, import.meta.url), 'utf8')));
    assert.match(app, /needsCheck \? ', horaires à vérifier' : ''/);
    assert.match(app, /esc\(dayChecks\.busy\)/);
    assert.match(worker, /'\.\/js\/alertes\.js\?v=\d+'/);
});
