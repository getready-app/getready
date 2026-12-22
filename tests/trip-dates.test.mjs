import assert from 'node:assert/strict';
import { readFile } from './aides/lire-site.mjs';
import test from 'node:test';
import vm from 'node:vm';

const appSource = await readFile(new URL('../js/app.js', import.meta.url), 'utf8');

function slice(startMarker, endMarker) {
    const start = appSource.indexOf(startMarker);
    const end = appSource.indexOf(endMarker, start);
    assert.ok(start >= 0 && end > start, `expected ${startMarker} to be present`);
    return appSource.slice(start, end);
}

const dateHelpers = slice('function stripAccents(', '\nfunction syncDateText(');
const scheduleHelpers = slice('function timeSortKey(', '\nfunction getCurrentDestination(');
const itineraryDays = slice('function sortedItineraryDays(', '\nfunction focusInitialItineraryDay(');

function run(expression, appData = {}, extra = {}) {
    return vm.runInNewContext(`${dateHelpers}\n${expression}`, { appData, ...extra });
}

const iso = date => date ? `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}` : null;
const newYearTrip = { tripStart: '2026-12-28', tripEnd: '2027-01-03' };

test('un séjour qui traverse le Nouvel An place janvier dans la bonne année', () => {
    assert.equal(iso(run("resolveTripDate('2 janv.')", newYearTrip)), '2027-01-02');
    assert.equal(iso(run("resolveTripDate('29 déc.')", newYearTrip)), '2026-12-29');
    assert.equal(iso(run("resolveTripDate('1er janv.')", newYearTrip)), '2027-01-01');
    assert.equal(iso(run("resolveTripDate('02/01')", newYearTrip)), '2027-01-02');
    assert.equal(run("dateToPickerValue(parsePickerDate('2 janv.'))", newYearTrip), '2027-01-02');
});

test('les jours de l’itinéraire restent dans l’ordre chronologique au passage de l’année', () => {
    const order = vm.runInNewContext(`${dateHelpers}\n${itineraryDays}\nsortedItineraryDays({ jours: ['2 janv.', '29 déc.', '31 déc.', '1er janv.'] })`, { appData: newYearTrip });
    assert.deepEqual(Array.from(order), ['29 déc.', '31 déc.', '1er janv.', '2 janv.']);
});

test('le planning du séjour garde les activités de janvier à leur vraie date', () => {
    const items = vm.runInNewContext(`${dateHelpers}\n${scheduleHelpers}\ncollectScheduleItems()`, {
        appData: { ...newYearTrip, vols: [], transports: [], billets: [], programme: [{ id: 'ny', ville: 'New York', activites: [{ date: '2 janv.', heure: '10:00', texte: 'Musée' }] }] },
        getBilletStatus() { return 'confirme'; },
        getBilletStatusLabel() { return 'Confirmée'; },
        timeToPickerValue(value) { return value; }
    });
    assert.equal(items.length, 1);
    assert.equal(iso(items[0].date), '2027-01-02');
});

test('les dates impossibles sont refusées au lieu de glisser au mois suivant', () => {
    const trip2027 = { tripStart: '2027-02-01', tripEnd: '2027-03-31' };
    assert.equal(run("resolveTripDate('31 févr.')", trip2027), null);
    assert.equal(run("resolveTripDate('31 avr. 2027')", trip2027), null);
    assert.equal(run("resolveTripDate('2027-02-30')", trip2027), null);
    assert.equal(run("resolveTripDate('30/02/2027')", trip2027), null);
    assert.equal(run("resolveTripDate('29 févr.')", trip2027), null);
    assert.equal(iso(run("resolveTripDate('29 févr.')", { tripStart: '2028-02-20', tripEnd: '2028-03-05' })), '2028-02-29');
});

test('une année écrite dans la date est respectée', () => {
    assert.equal(iso(run("resolveTripDate('19 avr. 2028')", newYearTrip)), '2028-04-19');
    assert.equal(iso(run("resolveTripDate('02/01/2026')", newYearTrip)), '2026-01-02');
    assert.equal(iso(run("resolveTripDate('2027-01-02')", {})), '2027-01-02');
});

test('hors du séjour, la date prend l’année la plus proche des dates du séjour', () => {
    const april = { tripStart: '2027-04-10', tripEnd: '2027-04-20' };
    assert.equal(iso(run("resolveTripDate('1er mai')", april)), '2027-05-01');
    assert.equal(iso(run("resolveTripDate('5 janv.')", april)), '2027-01-05');
    assert.equal(iso(run("resolveTripDate('15 avr.')", { tripStart: '2027-04-10' })), '2027-04-15');
});

// Horloge figée : « aujourd'hui » vaut la date donnée (10 h), les autres dates restent normales.
// Le test ne dépend donc jamais du jour où il tourne.
function fixedClock(year, monthIndex, day) {
    const now = new Date(year, monthIndex, day, 10, 0).getTime();
    return {
        Date: class extends Date {
            constructor(...args) { if (args.length) super(...args); else super(now); }
            static now() { return now; }
        }
    };
}

// T7 (tour complet du 18/12/2026) : avant, sans dates de séjour, une date courte prenait toujours
// l'année en cours, même déjà passée (« 1er août » vu le 18 déc. 2026 = 1er août 2026).
// Nouvelle règle : sa prochaine occurrence, cette année si elle est à venir, sinon l'an prochain.
test('sans dates de séjour, une date courte prend sa prochaine occurrence : cette année si elle est à venir, sinon l’an prochain', () => {
    const clock = fixedClock(2026, 11, 18); // vendredi 18 déc. 2026
    for (const noDates of [{}, { tripStart: '', tripEnd: '' }]) {
        assert.equal(iso(run("resolveTripDate('1er août')", noDates, clock)), '2027-08-01');
        assert.equal(iso(run("resolveTripDate('4 août')", noDates, clock)), '2027-08-04');
        assert.equal(iso(run("resolveTripDate('15 juin')", noDates, clock)), '2027-06-15');
        assert.equal(iso(run("resolveTripDate('2 janv.')", noDates, clock)), '2027-01-02');
        assert.equal(iso(run("resolveTripDate('02/01')", noDates, clock)), '2027-01-02');
        assert.equal(iso(run("resolveTripDate('18 déc.')", noDates, clock)), '2026-12-18', 'aujourd’hui reste cette année');
        assert.equal(iso(run("resolveTripDate('25 déc.')", noDates, clock)), '2026-12-25');
    }
    // Sélecteurs de date de la fenêtre « Ajouter une destination ».
    assert.equal(run("dateToPickerValue(parsePickerDate('1er août'))", {}, clock), '2027-08-01');
    // Une année écrite est toujours respectée, et le texte enregistré ne change pas (« 1 août », sans année).
    assert.equal(iso(run("resolveTripDate('1er août 2026')", {}, clock)), '2026-08-01');
    assert.equal(run("dateToStoredValue('1er août')", {}, clock), '1 août');
    // Avec des dates de séjour, rien ne change : l'année la plus proche du séjour.
    assert.equal(iso(run("resolveTripDate('1er août')", { tripStart: '2026-07-25', tripEnd: '2026-08-05' }, clock)), '2026-08-01');
});

// Une date passée depuis peu (30 jours au plus) reste dans l'année en cours : le séjour est
// sans doute en cours ou vient de finir. Sinon ses journées passeraient l'an prochain et
// l'itinéraire se mélangerait (le 17 déc. rangé après le 20 déc.).
test('sans dates de séjour, une date passée depuis 30 jours au plus reste dans l’année en cours', () => {
    const december = fixedClock(2026, 11, 18);
    assert.equal(iso(run("resolveTripDate('17 déc.')", {}, december)), '2026-12-17');
    assert.equal(iso(run("resolveTripDate('10 déc.')", {}, december)), '2026-12-10');
    assert.equal(iso(run("resolveTripDate('18 nov.')", {}, december)), '2026-11-18', 'il y a 30 jours');
    assert.equal(iso(run("resolveTripDate('17 nov.')", {}, december)), '2027-11-17', 'il y a 31 jours : l’an prochain');
    // Début janvier, les jours de fin décembre restent dans l'année qui vient de finir.
    const january = fixedClock(2027, 0, 5);
    assert.equal(iso(run("resolveTripDate('28 déc.')", {}, january)), '2026-12-28');
    assert.equal(iso(run("resolveTripDate('6 déc.')", {}, january)), '2026-12-06');
    assert.equal(iso(run("resolveTripDate('5 déc.')", {}, january)), '2027-12-05');
    assert.equal(iso(run("resolveTripDate('3 janv.')", {}, january)), '2027-01-03');
    assert.equal(iso(run("resolveTripDate('1er août')", {}, january)), '2027-08-01');
    // Le 29 février n'existe ni en 2026 ni en 2027 : on prend le prochain qui existe (voir le test suivant).
    assert.equal(iso(run("resolveTripDate('29 févr.')", {}, december)), '2028-02-29');
    assert.equal(iso(run("resolveTripDate('29 févr.')", {}, fixedClock(2027, 11, 18))), '2028-02-29');
});

// Reprise après relecture (donnees-R2) : upcomingDate ne cherchait que l'année d'avant, l'année en cours et la
// suivante. Le 29 février peut revenir jusqu'à 4 ans plus tard : la date devenait illisible (null), et T5 refusait
// alors « 29/02 » avec « Date non reconnue », même choisi dans le sélecteur de date.
test('sans dates de séjour, le 29 février prend le prochain 29 février qui existe ; les dates impossibles restent refusées', () => {
    const december2026 = fixedClock(2026, 11, 18);
    assert.equal(iso(run("resolveTripDate('29 févr.')", {}, december2026)), '2028-02-29');
    assert.equal(iso(run("resolveTripDate('29/02')", {}, december2026)), '2028-02-29');
    assert.equal(run("dateToPickerValue(parsePickerDate('29 févr.'))", {}, december2026), '2028-02-29');
    // Vu le 15 avril et le 18 décembre 2028, le 29 févr. 2028 est passé depuis plus de 30 jours : le suivant est en 2032.
    assert.equal(iso(run("resolveTripDate('29 févr.')", {}, fixedClock(2028, 3, 15))), '2032-02-29');
    assert.equal(iso(run("resolveTripDate('29 févr.')", {}, fixedClock(2028, 11, 18))), '2032-02-29');
    // Vu le 10 mars 2028 (il y a 10 jours) : il reste le 29 févr. 2028.
    assert.equal(iso(run("resolveTripDate('29 févr.')", {}, fixedClock(2028, 2, 10))), '2028-02-29');
    // Les autres dates ne changent pas : on s'arrête à la première année trouvée.
    assert.equal(iso(run("resolveTripDate('28 févr.')", {}, december2026)), '2027-02-28');
    assert.equal(iso(run("resolveTripDate('1er mars')", {}, fixedClock(2028, 3, 15))), '2029-03-01');
    // Des dates qui n'existent jamais restent refusées.
    for (const impossible of ['30 févr.', '31 avr.', '31/06', '32 janv.']) {
        assert.equal(run(`resolveTripDate(${JSON.stringify(impossible)})`, {}, december2026), null, impossible);
    }
});

test('une saisie libre non reconnue n’est jamais transformée en fausse date', () => {
    assert.equal(run("resolveTripDate('vers le 20')", newYearTrip), null);
    assert.equal(run("resolveTripDate('')", newYearTrip), null);
    assert.equal(run("resolveTripDate('à préciser')", newYearTrip), null);
});
