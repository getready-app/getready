// T8 (tour complet du 18/12/2026) : après un renommage, de nouvelles dates ou un import, « Mes séjours » et « Changer de
// séjour » gardaient l'ancien nom et les anciennes dates jusqu'au rechargement.
import assert from 'node:assert/strict';
import { readFile } from './aides/lire-site.mjs';
import test from 'node:test';
import vm from 'node:vm';

const appSource = await readFile(new URL('../js/app.js', import.meta.url), 'utf8');
function body(name) {
    const start = appSource.indexOf(`function ${name}(`);
    assert.ok(start >= 0, name);
    return appSource.slice(start, appSource.indexOf('\n}\n', start) + 3);
}

function setup({ waiting = false, switcherOpen = false, snapshot = {} } = {}) {
    const trips = [
        { ownerUid: 'lea', tripId: 'legacy', title: 'Bretagne', isOwner: true, tripStart: '2027-01-17', tripEnd: '2027-01-23', destination: 'Saint-Malo' },
        { ownerUid: 'lea', tripId: 'montreal', title: 'Montréal', isOwner: true, tripStart: '', tripEnd: '', destination: '' }
    ];
    const calls = [];
    const elements = {
        'main-content': { classList: { contains: name => name === 'is-trip-waiting' && waiting } },
        'modal-trip-switcher': { classList: { contains: () => switcherOpen } }
    };
    const context = vm.createContext({
        STORAGE_KEY: 'x', DEMO_PREVIEW: true, window: {}, localStorage: { setItem() {} },
        document: { getElementById: id => elements[id] || null },
        appData: { tripTitle: 'Bretagne', tripStart: '2027-01-17', tripEnd: '2027-01-23', programme: [{ ville: '' }, { ville: 'Saint-Malo' }] },
        dashboardTripsSnapshot: { trips, selected: { ownerUid: 'lea', tripId: 'legacy' }, loading: false, signedOut: false, ...snapshot },
        renderDashboardTrips: () => calls.push('accueil'), renderTripSwitcher: () => calls.push('fenêtre'), renderNoTripState() {}
    });
    vm.runInContext(`${body('saveToLocalStorage')}\n${body('refreshOpenTripEntry')}`, context);
    const change = values => { Object.assign(context.appData, values); vm.runInContext('saveToLocalStorage()', context); };
    return { trips, calls, change };
}

test('nom, dates et destination du séjour ouvert suivent chaque enregistrement ; les autres séjours ne bougent pas', () => {
    const app = setup({ switcherOpen: true });
    const entry = app.trips[0], other = { ...app.trips[1] };
    app.change({ tripTitle: 'Bretagne et Jersey', tripStart: '2027-02-01', tripEnd: '2027-02-08', programme: [{ ville: 'Jersey' }] });
    assert.equal(app.trips[0], entry, 'la fiche est modifiée sur place : firebase-sync.js republie la même');
    assert.deepEqual(entry, { ownerUid: 'lea', tripId: 'legacy', title: 'Bretagne et Jersey', isOwner: true, tripStart: '2027-02-01', tripEnd: '2027-02-08', destination: 'Jersey' });
    assert.deepEqual(app.trips[1], other);
    assert.deepEqual(app.calls, ['accueil', 'fenêtre']);
});

test('rien à redessiner si ni le nom, ni les dates, ni la destination n’ont changé', () => {
    const app = setup();
    app.change({ budget: [1] });
    assert.deepEqual(app.calls, []);
});

test('pendant le chargement d’un autre séjour, son nom n’est jamais remplacé par celui de l’écran d’attente', () => {
    const app = setup({ waiting: true, snapshot: { selected: { ownerUid: 'lea', tripId: 'montreal' } } });
    app.change({ tripTitle: 'Mon séjour', tripStart: '', tripEnd: '', programme: [] });
    assert.deepEqual(app.trips.map(trip => trip.title), ['Bretagne', 'Montréal']);
    for (const snapshot of [{ selected: null }, { loading: true }, { signedOut: true }, { selected: { ownerUid: 'yanis', tripId: 'legacy' } }]) {
        const other = setup({ snapshot });
        other.change({ tripTitle: 'Autre' });
        assert.deepEqual(other.calls, [], JSON.stringify(snapshot));
    }
});

test('une version reçue d’un autre appareil met aussi la liste à jour, pas l’écran d’attente', () => {
    assert.match(appSource, /window\.refreshAllUI = \(\) => \{ keepFocus\(\(\) => \{ refreshAllUI\(\); refreshOpenTripEntry\(\); \}\); \};/);
    const reset = appSource.slice(appSource.indexOf('window.resetAppDataForSyncContext = '), appSource.indexOf('\n};\n', appSource.indexOf('window.resetAppDataForSyncContext = ')));
    assert.doesNotMatch(reset, /window\.refreshAllUI|refreshOpenTripEntry/);
});
