// Lot 1c : dates complètes de l'itinéraire (js/dates-itineraire.js). Conversion vérifiée avec la vraie lecture des dates de
// js/app.js et une horloge figée : ce qui est affiché avant et après doit être identique. Séjours inventés.
import assert from 'node:assert/strict';
import { readFile } from './aides/lire-site.mjs';
import test from 'node:test';
import vm from 'node:vm';
import { alignVersions, convertItinerary, endAfterStart, followTripDates, fullDatesOpen, sameReading } from '../js/dates-itineraire.js';
import { creerBaseFictive } from '../outils/donnees-fictives/donnees.mjs';

const appSource = await readFile(new URL('../js/app.js', import.meta.url), 'utf8');
const syncSource = await readFile(new URL('../js/firebase-sync.js', import.meta.url), 'utf8');
const slice = (source, from, to) => {
    const start = source.indexOf(from), end = source.indexOf(to, start);
    assert.ok(start >= 0 && end > start, `${from} introuvable`);
    return source.slice(start, end);
};
const now = new Date('2026-12-22T10:00:00').getTime();
class FixedDate extends Date {
    constructor(...args) { if (args.length) super(...args); else super(now); }
    static now() { return now; }
}
const app = data => vm.runInNewContext(`${slice(appSource, 'function stripAccents(', '\nfunction syncDateText(')}
${slice(appSource, 'function itineraryDatesBetween(', '\n// Fin avant le début')}
${slice(appSource, 'function itineraryDayOffset(', '\n// « Décaler »')}
({ resolveTripDate, dateToItineraryValue, itineraryDayText, itineraryDatesBetween, itineraryStepDayPlan, iso: value => dateToPickerValue(resolveTripDate(value)) })`, { appData: data, Date: FixedDate });
const read = app({}).resolveTripDate;
const plain = value => JSON.parse(JSON.stringify(value));

const trip = (extra = {}) => ({
    tripTitle: 'Séjour inventé', tripStart: '2026-12-28', tripEnd: '2027-01-04', budget: [{ id: 9, nom: 'Repas', amount: 12 }],
    programme: [{
        id: 1, ville: 'Ville A', hotel: 'Hôtel fictif', dateStart: '30 déc.', dateEnd: '2 janv.', jours: ['30 déc.', '31 déc.', '1 janv.', '2 janv.'],
        activites: [{ id: 11, date: '31 déc.', heure: '20:00', texte: 'Dîner' }, { id: 12, date: '1 janv.', heure: '11:00', texte: 'Balade' }]
    }], ...extra
});

test('interrupteur éteint : rien n’est proposé sur le vrai site, seulement sur l’ordinateur de développement', () => {
    const on = { getItem: key => (key === 'getready_essai_dates' ? '1' : null) };
    assert.equal(fullDatesOpen({ hostname: 'getready-app.github.io' }, on), false);
    assert.equal(fullDatesOpen({ hostname: '127.0.0.1' }, { getItem: () => null }), false);
    assert.equal(fullDatesOpen({ hostname: '127.0.0.1' }, on), true);
});

test('séjour à cheval sur le Nouvel An : chaque journée garde son jour, avec la bonne année', () => {
    const before = trip(), copy = plain(before);
    const { data, reason, unread } = convertItinerary(before, read);
    assert.equal(reason, '');
    assert.deepEqual(unread, []);
    assert.deepEqual(before, copy, 'le séjour d’origine n’est pas touché');
    const [stage] = data.programme;
    assert.deepEqual([stage.dateStart, stage.dateEnd, ...stage.jours], ['2026-12-30', '2027-01-02', '2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02']);
    assert.deepEqual(stage.activites.map(item => item.date), ['2026-12-31', '2027-01-01']);
    assert.equal(data.schemaVersion, 2);
    assert.deepEqual(data.budget, before.budget);
    assert.equal(convertItinerary(data, read).reason, 'done');
});

test('tous les séjours inventés : même lecture avant et après, activités toujours sur une journée', () => {
    const trips = [];
    const collect = value => {
        if (!value || typeof value !== 'object') return;
        if (Array.isArray(value.programme) && value.programme.length) trips.push(value);
        else Object.values(value).forEach(collect);
    };
    collect(plain(creerBaseFictive(new FixedDate())));
    assert.ok(trips.length >= 2, `${trips.length} séjours trouvés`);
    for (const source of trips) {
        const { data, reason } = convertItinerary(source, read);
        if (reason === 'no-dates') { assert.ok(!source.tripStart); continue; }
        assert.equal(reason, '', source.tripTitle);
        assert.ok(sameReading(source, data, read));
        for (const stage of data.programme) {
            for (const day of stage.jours) assert.match(day, /^\d{4}-\d\d-\d\d$/);
            const linked = list => list.activites.filter(item => list.jours.includes(item.date)).length;
            assert.equal(linked(stage), linked(source.programme.find(item => item.id === stage.id)));
        }
    }
});

test('cas limites : doublon réuni, date illisible gardée et signalée, année déjà écrite gardée, listes absentes', () => {
    const source = trip({ programme: [
        { id: 1, ville: 'A', jours: ['30 déc.', '30/12', 'à voir', '5 janv. 2028'], activites: [{ id: 2, date: '30/12', texte: 'x' }, { id: 3, texte: 'sans date' }] },
        { id: 4, ville: 'B' }
    ] });
    const { data, reason, unread } = convertItinerary(source, read);
    assert.equal(reason, '');
    assert.deepEqual(data.programme[0].jours, ['2026-12-30', 'à voir', '2028-01-05']);
    assert.deepEqual(data.programme[0].activites, [{ id: 2, date: '2026-12-30', texte: 'x' }, { id: 3, texte: 'sans date' }]);
    assert.deepEqual(data.programme[1], { id: 4, ville: 'B' });
    assert.deepEqual(unread, ['à voir']);
});

test('sans dates de séjour : l’année n’est pas sûre, rien n’est converti ; possible si toutes les années sont écrites', () => {
    const undated = trip({ tripStart: '', tripEnd: '' });
    const result = convertItinerary(undated, read);
    assert.equal(result.reason, 'no-dates');
    assert.equal(result.data, undated);
    const exact = trip({ tripStart: '', tripEnd: '', programme: [{ id: 1, ville: 'A', dateStart: '5 janv. 2028', dateEnd: '6 janv. 2028', jours: ['5 janv. 2028'], activites: [] }] });
    assert.deepEqual(convertItinerary(exact, read).data.programme[0].jours, ['2028-01-05']);
});

test('fin d’étape lue avant le début : année suivante, sauf vraie erreur', () => {
    assert.equal(endAfterStart('2026-12-30', '2026-01-02'), '2027-01-02');
    assert.equal(endAfterStart('2027-01-25', '2027-01-20'), '2027-01-20');
    assert.equal(endAfterStart('2027-01-20', '2027-01-25'), '2027-01-25');
});

test('le contrôle avant d’enregistrer voit une journée, une activité ou un autre champ changé', () => {
    const before = trip();
    const change = edit => { const { data } = convertItinerary(before, read); edit(data); return sameReading(before, data, read); };
    assert.equal(change(() => {}), true);
    assert.equal(change(data => { data.programme[0].jours.pop(); }), false);
    assert.equal(change(data => { data.programme[0].activites[0].date = '2027-01-01'; }), false);
    assert.equal(change(data => { data.budget = []; }), false);
});

test('écriture au format du séjour, affichage sans année inutile', () => {
    const short = app(trip()), full = app(convertItinerary(trip(), read).data);
    assert.equal(short.dateToItineraryValue('2027-01-02'), '2 janv.');
    assert.equal(full.dateToItineraryValue('2 janv.'), '2027-01-02');
    assert.equal(full.dateToItineraryValue('à voir'), 'à voir');
    assert.equal(full.itineraryDayText('2027-01-02'), '2 janv.');
    assert.equal(full.itineraryDayText('2028-01-05'), '5 janv. 2028');
    assert.equal(full.dateToItineraryValue(full.itineraryDayText('2028-01-05')), '2028-01-05');
    assert.equal(short.itineraryDayText('2 janv.'), '2 janv.');
    assert.deepEqual(plain(full.itineraryDatesBetween('30 déc.', '1 janv.')), ['2026-12-30', '2026-12-31', '2027-01-01']);
    assert.deepEqual(plain(short.itineraryDatesBetween('30 déc.', '1 janv.')), ['30 déc.', '31 déc.', '1 janv.']);
});

test('étape décalée : les journées glissent du même nombre de jours dans les deux formats', () => {
    for (const data of [trip(), convertItinerary(trip(), read).data]) {
        const plan = app(data).itineraryStepDayPlan(data.programme[0], '31 déc.', '3 janv.');
        assert.equal(plan.canShift, true);
        assert.equal(plan.shift, 1);
        assert.deepEqual(Array.from(plan.moves.values(), app(data).iso), ['2026-12-31', '2027-01-01', '2027-01-02', '2027-01-03']);
    }
});

test('séjour déplacé d’un an : les journées suivent comme avant ; déplacé ailleurs, elles restent', () => {
    const { data } = convertItinerary(trip(), read);
    const later = { ...plain(data), tripStart: '2027-12-28', tripEnd: '2028-01-04' };
    assert.equal(followTripDates(later, read), true);
    assert.deepEqual(later.programme[0].jours, ['2027-12-30', '2027-12-31', '2028-01-01', '2028-01-02']);
    assert.deepEqual(later.programme[0].activites.map(item => item.date), ['2027-12-31', '2028-01-01']);
    const elsewhere = { ...plain(data), tripStart: '2027-06-01', tripEnd: '2027-06-08' };
    assert.equal(followTripDates(elsewhere, read), false);
    assert.deepEqual(elsewhere.programme, data.programme);
    assert.equal(followTripDates({ ...trip(), tripStart: '2027-12-28', tripEnd: '2028-01-04' }, read), false, 'format 1 : rien à faire');
});

test('deux personnes, deux formats : les changements sont réunis sans doublon ; sinon la personne choisit', () => {
    const merge = vm.runInNewContext(`${slice(syncSource, 'const MERGE_CONFLICT = {}', '\nfunction isUntouchedLocalTrip(')}\nmergeTripVersions`, {
        getReadyItineraryDates: { align: versions => alignVersions(versions, read) }
    });
    const base = trip();
    const mine = convertItinerary(base, read).data;
    const theirs = plain(base);
    theirs.programme[0].jours.push('3 janv.');
    theirs.programme[0].activites.push({ id: 13, date: '3 janv.', heure: '09:00', texte: 'Musée' });
    const merged = plain(merge(base, mine, theirs));
    assert.deepEqual(merged.programme[0].jours, ['2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02', '2027-01-03']);
    assert.equal(merged.programme[0].activites.at(-1).date, '2027-01-03');
    assert.equal(merged.schemaVersion, 2);
    // Une version sans dates de séjour ne peut pas être mise au même format : pas de mélange.
    assert.equal(merge({ ...base, tripStart: '', tripEnd: '' }, mine, theirs), null);
    // Séjours tous à l'ancien format : rien ne change.
    assert.deepEqual(plain(merge(base, base, theirs)), theirs);
});
