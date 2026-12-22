// Carte du séjour (js/carte.js) : calculs, recherche de lieu, fichiers officiels de MapLibre.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from './aides/lire-site.mjs';
import test from 'node:test';
import { formatPosition, MAP_VERSION, mapView, parsePosition, placeSearchUrl, readPlaces, suggestedQuery, tripPlaces, walkEstimate } from '../js/carte.js';

const read = file => readFile(new URL(`../${file}`, import.meta.url), 'utf8');
const trip = [
    { id: 1, ville: 'Osaka', dateStart: '30 déc.', dateEnd: '2 janv.', jours: ['30 déc.', '2 janv.'], position: '34.69,135.50', activites: [
        { id: 13, date: '2 janv.', heure: '09:00', texte: 'Nara', position: '34.68,135.84' },
        { id: 12, date: '30 déc.', heure: '18:00', texte: 'Dotonbori', position: '34.66,135.50' },
        { id: 11, date: '30 déc.', heure: '9h', texte: 'Château', position: '34.68,135.52' },
        { id: 14, date: '', heure: '', texte: 'À décider' }] },
    { id: 2, ville: 'Kyoto', activites: [] },
    { id: 3, ville: 'Tokyo', position: '35.67,139.65' }
];
const places = tripPlaces(trip, { locate: item => item.position, sortKey: item => String(item.heure).replace(/\D/g, '').padStart(item.heure === '9h' ? 2 : 4, '0').padEnd(4, '0') });

test('MapLibre : fichiers officiels, jamais modifiés, chargés seulement avec la carte', async () => {
    const folder = `vendor/maplibre-gl-${MAP_VERSION}`;
    const notice = await read(`${folder}/LISEZMOI.md`);
    for (const name of ['maplibre-gl.mjs', 'maplibre-gl-worker.mjs', 'maplibre-gl.css']) {
        const digest = createHash('sha256').update(await readFile(new URL(`../${folder}/${name}`, import.meta.url))).digest('hex');
        assert.ok(notice.includes(`| \`${name}\` | \`${digest}\` |`), name);
    }
    assert.match(await read(`${folder}/LICENSE.txt`), /MapLibre contributors/);
    for (const file of ['index.html', 'sw.js', 'js/app.js', 'css/app.css']) assert.doesNotMatch(await read(file), /maplibre-gl\.(mjs|css)/, `${file} ne doit pas le charger à l’ouverture du site`);
});

test('position : « lat,lng » seulement, dans les limites du globe, et relue à l’identique', () => {
    assert.deepEqual(parsePosition(' 45.5017, -73.5673 '), { lat: 45.5017, lng: -73.5673 });
    for (const wrong of ['', null, undefined, 'Osaka', '91,0', '0,181', '45.5', '45.5,-73.5,3', 'NaN,NaN']) assert.equal(parsePosition(wrong), null, String(wrong));
    assert.equal(formatPosition({ lat: 45.501721, lng: -73.567341 }), '45.50172,-73.56734');
    assert.equal(formatPosition({ lat: 1, lng: 190 }), '1.00000,-170.00000', 'carte glissée au-delà de la ligne de changement de date');
    assert.ok(parsePosition(formatPosition({ lat: -33.9, lng: 179.99999 })));
});

test('lieux dans l’ordre du voyage, même à cheval sur deux années', () => {
    assert.deepEqual(places.map(place => place.name), ['Osaka', 'Château', 'Dotonbori', 'Nara', 'À décider', 'Kyoto', 'Tokyo']);
    assert.deepEqual(places.filter(place => place.type === 'stage').map(place => place.number), [1, 2, 3]);
    assert.deepEqual(tripPlaces(undefined, { locate: () => '' }), []);
});

test('tout le séjour relie les étapes ; une étape relie ses activités ; les lieux inconnus restent à placer', () => {
    const all = mapView(places);
    assert.deepEqual(all.line, [[135.5, 34.69], [139.65, 35.67]]);
    assert.deepEqual(all.missing.map(place => place.name), ['À décider', 'Kyoto']);
    const osaka = mapView(places, '1');
    assert.deepEqual(osaka.line, [[135.52, 34.68], [135.5, 34.66], [135.84, 34.68]]);
    assert.deepEqual(mapView(places, '3').line, [], 'un seul lieu : pas de ligne');
});

test('recherche : seulement le texte et une région large, jamais le compte ni le séjour', () => {
    const url = new URL(placeSearchUrl('  Château d’Osaka ', { lat: 34.6937, lng: 135.5023 }));
    assert.equal(url.origin, 'https://photon.komoot.io');
    assert.deepEqual([...url.searchParams], [['q', 'Château d’Osaka'], ['limit', '6'], ['lang', 'fr'], ['lat', '34.7'], ['lon', '135.5']]);
    assert.equal(new URL(placeSearchUrl('x'.repeat(500))).searchParams.get('q').length, 200);
});

test('texte proposé : le nom du lien, sinon un titre débarrassé de ses détails', () => {
    const place = { name: 'Montée au belvédère du mont Royal (prévoir des crampons)', city: 'Montréal' };
    assert.equal(suggestedQuery(place, 'Belvédère Kondiaronk'), 'Belvédère Kondiaronk');
    assert.equal(suggestedQuery(place), 'Montée au belvédère du mont Royal, Montréal');
    assert.equal(suggestedQuery({ name: 'Dîner · restaurant à choisir', city: 'Marseille' }), 'Dîner, Marseille');
    assert.equal(suggestedQuery({ name: 'Osaka', city: '' }), 'Osaka');
});

test('trajet à pied : estimé sur l’appareil, jamais plus précis qu’il ne l’est', async () => {
    const at = parsePosition;
    const walkLabel = (from, to) => walkEstimate(from, to)?.label || '';
    // Vrais trajets mesurés le 20/12/2026 : 11, 21, 28 et 59 min.
    assert.equal(walkLabel(at('45.5046,-73.5561'), at('45.5086,-73.5503')), 'environ 10 min à pied');
    assert.equal(walkLabel(at('48.8606,2.3376'), at('48.8530,2.3499')), 'environ 20 min à pied');
    assert.equal(walkLabel(at('34.6687,135.5013'), at('34.6525,135.5063')), 'environ 30 min à pied');
    assert.equal(walkLabel(at('48.8530,2.3499'), at('48.8867,2.3431')), 'environ 60 min à pied');
    assert.equal(walkLabel(at('45.50,-73.55'), at('45.50,-73.55')), 'au même endroit');
    assert.equal(walkLabel(at('45.50,-73.55'), at('45.502,-73.55')), 'moins de 5 min à pied');
    assert.equal(walkLabel(at('45.4577,-73.7497'), at('45.5046,-73.5561')), 'environ 20 km, loin à pied');
    assert.equal(walkLabel(at('0,179.999'), at('0,-179.999')), 'moins de 5 min à pied', 'de part et d’autre de la ligne de date');
    assert.equal(walkLabel(null, at('1,2')), '', 'lieu non placé : rien d’affiché');
    const source = await read('js/carte.js');
    const body = source.slice(source.indexOf('export function walkEstimate'), source.indexOf('export function mapView'));
    assert.doesNotMatch(body, /fetch|http/, 'rien n’est envoyé');
});

test('réponse de la recherche : lisible, sans doublon, et une réponse abîmée ne casse rien', () => {
    const feature = (coordinates, properties) => ({ geometry: { coordinates }, properties });
    const found = readPlaces({ features: [
        feature([135.52, 34.68], { name: 'Château d’Osaka', city: 'Osaka', country: 'Japon' }),
        feature([135.53, 34.69], { name: 'Château d’Osaka', city: 'Osaka', country: 'Japon' }),
        feature([2.35, 48.85], { housenumber: '4', street: 'Rue Fictive', city: 'Paris', country: 'France' }),
        feature([999, 999], { name: 'Nulle part' }), feature(undefined, { name: 'Sans position' }), feature([1, 1], {}), {}
    ] });
    assert.deepEqual(found.map(place => `${place.name} | ${place.detail}`), ['Château d’Osaka | Osaka, Japon', '4 Rue Fictive | Paris, France']);
    for (const broken of [null, {}, { features: 'non' }]) assert.deepEqual(readPlaces(broken), []);
});

test('branchée : hors connexion le planning reste, recherche sur demande, confidentialité à jour', async () => {
    const [app, page, privacy, worker, css] = await Promise.all(['js/app.js', 'index.html', 'confidentialite.html', 'sw.js', 'css/epure.css'].map(read));
    assert.match(css, /\.trip-map \{ width: 100%; height: 100%; \}/, 'sinon la carte fait 0 px de haut');
    assert.match(worker, /'\.\/js\/carte\.js\?v=\d+'/);
    assert.match(app, /La carte a besoin d’Internet\. Ton planning reste disponible\./);
    assert.equal((app.match(/searchPlaces\(/g) || []).length, 1, 'un seul appel, dans searchPlace');
    assert.match(app, /if \(act\.lien !== lien\) delete act\.position;/);
    assert.match(await read('js/carte.js'), /animate: isPlaced && !still \}\);\s+isPlaced = true;/, 'première ouverture sans vol de 5 secondes');
    assert.match(app, /function renderProgramme\(\) \{\n[^\n]+\n    renderTripMap\(\);/, 'sinon le choix Planning / Carte manque dans la démo et après la première étape');
    assert.match(app, /if \(item\.ville !== ville [^\n]+\) delete item\.position;/);
    for (const name of ['OpenFreeMap', 'Photon', 'OpenStreetMap', 'MapLibre']) assert.ok(privacy.includes(name), name);
    assert.match(page, /seuls ce texte et la région de l’étape sont envoyés au service Photon/);
});
