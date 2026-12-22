// T7 (tour complet du 18/12/2026) : séjour sans dates, « 1er août » vu le 18 déc. 2026.
// Avant : 1er août 2026, déjà passé (« Samedi 1 août », export .ics en 2026).
// Attendu : sa prochaine occurrence, le dimanche 1er août 2027, partout où l'appli lit la date.
// Comme les autres tests de app.js, on découpe les vraies fonctions par leur texte et on les fait
// tourner dans vm, avec une horloge figée (le test ne dépend pas du jour où il tourne).
import assert from 'node:assert/strict';
import { readFile } from './aides/lire-site.mjs';
import test from 'node:test';
import vm from 'node:vm';
import * as fuseaux from '../js/fuseaux.js';

const appSource = await readFile(new URL('../js/app.js', import.meta.url), 'utf8');

function slice(startMarker, endMarker) {
    const start = appSource.indexOf(startMarker);
    const end = appSource.indexOf(endMarker, start + startMarker.length);
    assert.ok(start >= 0 && end > start, `${startMarker} introuvable dans app.js`);
    return appSource.slice(start, end);
}

const dateHelpers = slice('function stripAccents(', '\nfunction syncDateText(');
const timeHelper = slice('function timeToPickerValue(', '\nfunction syncTimeText(');
const scheduleHelpers = slice('function timeSortKey(', '\nfunction getCurrentDestination(');
const itineraryDays = slice('function sortedItineraryDays(', '\nfunction bestItineraryDay(');
const itineraryFullDate = slice('function itineraryFullDate(', '\n// Affiche les dates de la ville choisie');
const datesBetween = slice('function itineraryDatesBetween(', '\n// --- Nouvelles dates d\'une étape ou du séjour (T6) ---');
const calendarSource = [
    slice('const BILLET_STATUS_LABELS = Object.freeze({', '\nfunction renderBillets()'),
    slice('// --- FUSEAUX DES VOLS', 'function buildVolDetailHtml('),
    slice('function escapeICalendarText(', '\nfunction exportItineraryCalendar('),
    slice('function exportItineraryCalendar() {', '\nfunction exportTripBackup(')
].join('\n');

// « Aujourd'hui » = vendredi 18 déc. 2026 à 10 h, jour du tour complet.
function fixedClock(year = 2026, monthIndex = 11, day = 18) {
    const now = new Date(year, monthIndex, day, 10, 0).getTime();
    return class extends Date {
        constructor(...args) { if (args.length) super(...args); else super(now); }
        static now() { return now; }
    };
}

const noDates = () => ({ tripTitle: 'Idées pour l’été (fictif)', tripStart: '', tripEnd: '', programme: [], vols: [], transports: [], billets: [] });

function run(code, appData = noDates(), extra = {}) {
    return vm.runInNewContext(`${dateHelpers}\n${timeHelper}\n${code}`, { appData, Date: fixedClock(), Intl, ...extra });
}

test('la page Itinéraire affiche le bon jour de la semaine : « Dimanche 1er août » (2027), pas « Samedi » (2026)', () => {
    assert.equal(run(`${itineraryFullDate}\nitineraryFullDate('1 août')`), 'Dimanche 1er août');
    assert.equal(run(`${itineraryFullDate}\nitineraryFullDate('1er août')`), 'Dimanche 1er août');
    // Les cartes des journées lisent la date avec la même fonction.
    assert.equal(run(`resolveTripDate('1 août').toLocaleDateString('fr-FR', { weekday: 'short' })`), 'dim.');
});

test('les journées d’un séjour sans dates restent dans l’ordre, y compris au passage de l’année et pendant le séjour', () => {
    const order = run(`${itineraryDays}\nsortedItineraryDays({ jours: ['2 janv.', '20 déc.', '17 déc.', '31 déc.', '18 déc.'] })`);
    assert.deepEqual(Array.from(order), ['17 déc.', '18 déc.', '20 déc.', '31 déc.', '2 janv.']);
});

test('une étape ajoutée sans dates de séjour reçoit ses journées, avec les mêmes textes qu’avant', () => {
    const between = (start, end) => Array.from(run(`${datesBetween}\nitineraryDatesBetween(${JSON.stringify(start)}, ${JSON.stringify(end)})`));
    assert.deepEqual(between('1er août', '4 août'), ['1 août', '2 août', '3 août', '4 août']);
    assert.deepEqual(between('30 déc.', '2 janv.'), ['30 déc.', '31 déc.', '1 janv.', '2 janv.']);
    // Étape en cours (commencée il y a 8 jours).
    assert.equal(between('10 déc.', '20 déc.').length, 11);
    // Étape à cheval sur la limite des 30 jours : le 15 nov. tombe l'an prochain, le 20 nov. cette année.
    assert.deepEqual(between('15 nov.', '20 nov.'), ['15 nov.', '16 nov.', '17 nov.', '18 nov.', '19 nov.', '20 nov.']);
    // Une fin avant le début reste refusée.
    assert.deepEqual(between('25 janv.', '20 janv.'), []);
});

test('l’export du calendrier (.ics) place les dates sans année à venir, pas dans le passé', () => {
    let downloaded = '';
    const status = { textContent: '' };
    const appData = {
        ...noDates(),
        programme: [{ id: 1, ville: 'Lisbonne (fictif)', jours: ['1 août'], activites: [{ id: 11, date: '1 août', heure: '10:00', texte: 'Tram 28', lien: '' }] }],
        vols: [{ id: 22, date: '31 juil.', type: 'Aller', depCity: 'Paris', arrCity: 'Lisbonne', depTime: '08:10' }],
        billets: [{ id: 33, nom: 'Musée', date: '2 août' }]
    };
    run(`${calendarSource}\nexportItineraryCalendar();`, appData, {
        TextEncoder, ...fuseaux,
        Blob: class { constructor(parts) { this.content = parts.join(''); } },
        URL: { createObjectURL(blob) { downloaded = blob.content; return 'blob:calendrier'; }, revokeObjectURL() {} },
        document: {
            getElementById() { return status; },
            createElement() { return { click() {}, remove() {} }; },
            body: { appendChild() {} }
        },
        setTimeout() {}
    });
    assert.match(downloaded, /DTSTART:20270801T090000Z/);
    assert.match(downloaded, /DTSTART:20270731T061000Z/);
    assert.match(downloaded, /DTSTART;VALUE=DATE:20270802/);
    assert.doesNotMatch(downloaded, /DTSTART[^\r\n]*:2026/);
    assert.match(status.textContent, /3 éléments exportés/);
});

test('l’accueil annonce la prochaine activité dans le futur, au lieu de l’ignorer comme déjà passée', () => {
    const appData = {
        ...noDates(),
        programme: [{ id: 1, ville: 'Lisbonne (fictif)', jours: ['1 août'], activites: [{ date: '1 août', heure: '10:00', texte: 'Tram 28' }] }]
    };
    const items = run(`${scheduleHelpers}\ncollectScheduleItems()`, appData, {
        getBilletStatus() { return 'confirme'; },
        getBilletStatusLabel() { return 'Confirmée'; }
    });
    assert.equal(items.length, 1);
    assert.equal(dateToIso(items[0].date), '2027-08-01');
});

function dateToIso(date) {
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}
