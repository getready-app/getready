// Lot 1c, première étape : un vol, un trajet ou une réservation garde sa vraie année.
// Avant, l'année choisie dans le calendrier n'était pas enregistrée : un train du 30 déc. 2026 pour un séjour d'août
// 2027 était relu le 30 déc. 2027. L'horloge est figée : le résultat ne dépend pas du jour où le test tourne.
import assert from 'node:assert/strict';
import { readFile } from './aides/lire-site.mjs';
import test from 'node:test';
import vm from 'node:vm';

const appSource = await readFile(new URL('../js/app.js', import.meta.url), 'utf8');
const slice = (from, to) => {
    const start = appSource.indexOf(from), end = appSource.indexOf(to, start);
    assert.ok(start >= 0 && end > start, `${from} introuvable dans app.js`);
    return appSource.slice(start, end);
};
const helpers = slice('function stripAccents(', '\nfunction syncDateText(');

function clock(day) {
    const now = new Date(`${day}T10:00:00`).getTime();
    return class extends Date {
        constructor(...args) { if (args.length) super(...args); else super(now); }
        static now() { return now; }
    };
}
const run = (code, appData = {}, today = '2026-12-22') => vm.runInNewContext(`${helpers}\n${code}`, { appData, Date: clock(today) });
const save = (value, trip, previous = '') => run(`dateToBookingValue(${JSON.stringify(value)}, ${JSON.stringify(previous)})`, trip);
const read = (text, trip, today) => run(`dateToPickerValue(resolveTripDate(${JSON.stringify(text)}))`, trip, today);

const summer = { tripStart: '2027-08-10', tripEnd: '2027-08-20' };
const newYear = { tripStart: '2026-12-28', tripEnd: '2027-01-03' };
const long = { tripStart: '2027-01-10', tripEnd: '2028-06-30' };

test('pendant le séjour, la date reste courte comme avant', () => {
    assert.equal(save('2027-08-12', summer), '12 août');
    assert.equal(save('2027-01-02', newYear), '2 janv.');
    assert.equal(save('29/12', newYear), '29 déc.');
});

test('l’année est écrite dès que la date courte serait relue dans une autre année', () => {
    assert.equal(save('2026-12-30', summer), '30 déc. 2026');
    assert.equal(save('2028-01-05', newYear), '5 janv. 2028');
    assert.equal(save('2028-03-15', long), '15 mars 2028');
    assert.equal(save('15 mars 2028', long), '15 mars 2028');
});

test('sans dates de séjour, l’année est toujours écrite et ne change plus avec le temps', () => {
    const text = save('2027-03-20', {});
    assert.equal(text, '20 mars 2027');
    assert.equal(read(text, {}, '2027-12-01'), '2027-03-20');
    assert.equal(save('2026-09-10', {}), '10 sept. 2026');
});

test('toute date choisie est relue à l’identique, pour chaque mois et plusieurs séjours', () => {
    for (const trip of [summer, newYear, long, {}, { tripStart: '2028-02-20', tripEnd: '' }]) {
        for (let year = 2026; year <= 2029; year++) {
            for (let month = 1; month <= 12; month++) {
                const day = `${year}-${String(month).padStart(2, '0')}-17`;
                assert.equal(read(save(day, trip), trip), day, `${day} (${JSON.stringify(trip)})`);
            }
        }
    }
    assert.equal(read(save('2028-02-29', summer), summer), '2028-02-29');
});

test('une date déjà enregistrée et non retouchée n’est jamais réécrite', () => {
    assert.equal(save('10 sept.', {}, '10 sept.'), '10 sept.');
    assert.equal(save('vers Pâques', summer, 'vers Pâques'), 'vers Pâques');
    assert.equal(save('11 sept.', {}, '10 sept.'), '11 sept. 2027');
});

test('un texte illisible ou vide est gardé tel quel', () => {
    assert.equal(save('', summer), '');
    assert.equal(save(' à voir ', summer), 'à voir');
});

test('vols, trajets, réservations, calendrier et imports passent par cette règle ; l’itinéraire a la sienne', () => {
    for (const name of ['saveVol', 'saveTransport', 'saveBillet', 'syncDatePicker', 'ouvrirImportReservation', 'parseVolPasteText']) {
        assert.match(slice(`function ${name}(`, '\n}\n'), /dateToBookingValue\(/, name);
    }
    for (const name of ['addManagedDay', 'addDayToDestination', 'saveEditDay', 'itineraryDatesBetween', 'itineraryStepDayPlan']) {
        assert.match(slice(`function ${name}(`, '\n}\n'), /dateToItineraryValue\(/, name);
    }
});

test('l’e-mail de vol collé donne aussi l’année', () => {
    const source = slice('const FLIGHT_PASTE_MONTHS = {', '\nfunction parseVolPasteText(');
    const dates = vm.runInNewContext(`${helpers}\n${source}\nparseFlightPasteDates('12 mars 2028, 2028-04-01 et 05/06/28')`, { appData: {} });
    assert.deepEqual(Array.from(dates, date => date.year), [2028, 2028, 2028]);
});
