// Alertes d'une journée du planning (js/alertes.js).
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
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
