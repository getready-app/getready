import assert from 'node:assert/strict';
import { readFile } from './aides/lire-site.mjs';
import test from 'node:test';
import vm from 'node:vm';

const appSource = await readFile(new URL('../js/app.js', import.meta.url), 'utf8');
const extractStart = appSource.indexOf('function extractLatLng(');
const routeStart = appSource.indexOf('function buildDayDirectionsUrl(', extractStart);
const routeEnd = appSource.indexOf('\n// Construit un lien "ouvrir dans Maps"', routeStart);
assert.ok(extractStart >= 0 && routeStart > extractStart && routeEnd > routeStart, 'expected day route helpers to be present');
const helpers = `${appSource.slice(extractStart, routeEnd)}`;

function buildRoute(activities, city) {
    return vm.runInNewContext(`
        ${helpers}
        buildDayDirectionsUrl(${JSON.stringify(activities)}, ${JSON.stringify(city)});
    `, { URL });
}

test('le parcours Google Maps conserve l’ordre des activités et les coordonnées exactes', () => {
    const route = new URL(buildRoute([
        { texte: 'Départ', lien: '48.8584, 2.2945' },
        { texte: 'Pause déjeuner', lien: '' },
        { texte: 'Arrivée', lien: 'https://www.google.com/maps/@48.8606,2.3376,16z' }
    ], 'Paris'));

    assert.equal(route.origin, 'https://www.google.com');
    assert.equal(route.searchParams.get('api'), '1');
    assert.equal(route.searchParams.get('travelmode'), 'walking');
    assert.equal(route.searchParams.get('origin'), '48.8584,2.2945');
    assert.equal(route.searchParams.get('waypoints'), 'Pause déjeuner, Paris');
    assert.equal(route.searchParams.get('destination'), '48.8606,2.3376');
});

test('une journée avec un seul lieu ouvre sa recherche avec la ville', () => {
    const route = new URL(buildRoute([{ texte: 'Musée', lien: '' }], 'Lyon'));

    assert.equal(route.searchParams.has('origin'), false);
    assert.equal(route.searchParams.get('destination'), 'Musée, Lyon');
});

test('le parcours prend en charge les modes à pied, voiture, vélo et transports', () => {
    for (const mode of ['walking', 'driving', 'bicycling', 'transit']) {
        const route = new URL(vm.runInNewContext(`
            ${helpers}
            buildDayDirectionsUrl([{ texte: 'Musée', lien: '' }], 'Lyon', '${mode}');
        `, { URL }));
        assert.equal(route.searchParams.get('travelmode'), mode);
    }
});

test('aucun lien de parcours n’est créé pour une journée sans lieu', () => {
    assert.equal(buildRoute([], 'Lyon'), '');
    assert.equal(buildRoute([{ texte: '', lien: '' }], ''), '');
});

test('« Voir sur la carte » : carte du séjour cadrée sur l’étape, activité choisie ou à placer', () => {
    const start = appSource.indexOf('function showStageOnMap(');
    const source = appSource.slice(start, appSource.indexOf('\nfunction changeItineraryRouteMode(', start));
    const voir = (...args) => {
        const calls = [];
        const context = vm.createContext({
            tripMapPlaces: () => [{ key: 'stage:12', position: {} }, { key: 'activity:1', position: {} }, { key: 'activity:2', position: null }],
            setItineraryView: view => calls.push(view), openPlaceModal: key => calls.push(key),
            document: { getElementById: id => ({ focus() { calls.push(`focus ${id}`); } }) },
            window: { scrollTo() {} }
        });
        vm.runInContext(`let tripMapStage = ''; let tripMapSelected = 'ancien'; let tripMapDrawn = 'ancien';\n${source}`, context);
        vm.runInContext(`showStageOnMap(...${JSON.stringify(args)})`, context);
        return [...vm.runInContext('[tripMapStage, tripMapSelected, tripMapDrawn]', context), ...calls];
    };
    assert.deepEqual(voir(12), ['12', 'stage:12', '', 'map', 'focus itinerary-view-map']);
    assert.deepEqual(voir(12, 1), ['12', 'activity:1', '', 'map', 'focus itinerary-view-map']);
    assert.deepEqual(voir(12, 2), ['12', '', '', 'map', 'focus itinerary-view-map', 'activity:2']);
    assert.deepEqual(voir(99), ['', 'ancien', 'ancien'], 'étape supprimée entre-temps : rien ne bouge');
});

test('chaque journée conserve son propre mode et actualise son lien de parcours', () => {
    const functionStart = appSource.indexOf('function changeItineraryRouteMode(');
    const functionEnd = appSource.indexOf('\nfunction openItineraryEditor(', functionStart);
    assert.ok(functionStart >= 0 && functionEnd > functionStart, 'expected route mode action to be present');
    const routeLink = { href: '' };
    const state = vm.runInNewContext(`
        ${appSource.slice(appSource.indexOf('function timeSortKey('), appSource.indexOf('function isSameDay('))}
        ${helpers}
        const appData = { programme: [{ id: 7, ville: 'Lyon', activites: [
            { id: 1, date: '12 juin', texte: 'Musée', lien: '' },
            { id: 2, date: '12 juin', texte: 'Parc', lien: '' },
            { id: 3, date: '13 juin', texte: 'Hôtel', lien: '' }
        ] }] };
        const selectedItineraryDayByProgramme = { 7: '12 juin' };
        const selectedItineraryRouteModeByDay = {};
        ${appSource.slice(functionStart, functionEnd)}
        changeItineraryRouteMode(7, 'transit');
        selectedItineraryDayByProgramme[7] = '13 juin';
        changeItineraryRouteMode(7, 'driving');
        [selectedItineraryRouteModeByDay['7|12 juin'], selectedItineraryRouteModeByDay['7|13 juin'], routeLink.href];
    `, { URL, safeId: String, routeLink, document: { getElementById() { return routeLink; } } });

    assert.equal(state[0], 'transit');
    assert.equal(state[1], 'driving');
    const route = new URL(state[2]);
    assert.equal(route.searchParams.get('travelmode'), 'driving');
    assert.equal(route.searchParams.get('destination'), 'Hôtel, Lyon');
});

test('le planning propose le parcours de la journée sélectionnée', () => {
    assert.match(appSource, /buildDayDirectionsUrl\(selectedDayActivities, prog\.ville, selectedRouteMode\)/);
    assert.match(appSource, /class="itinerary-day-map-link"/);
    assert.match(appSource, /<span>Trajet du jour<\/span>/);
    assert.doesNotMatch(appSource, /itinerary-day-map-preview|itineraryMapQuery/, 'plus de carte Google dans le planning');
    assert.match(appSource, /actionAttrs\('showStageOnMap', \[progId\]\)/);
    assert.match(appSource, /showStageOnMap,/);
    assert.match(appSource, /actionAttrs\('changeItineraryRouteMode'/);
    assert.match(appSource, /changeItineraryRouteMode,/);
});
