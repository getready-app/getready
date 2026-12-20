// Idées de préparatifs (js/idees-preparatifs.js) : adaptées au séjour, expliquées, jamais en double.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { isFarFromFrance, isOutsideEurope, tripIdeas, tripWeather, usualWeather } from '../js/idees-preparatifs.js';

const BASE = { type: 'Vacances', group: 'Amis', days: 5, weather: [], isAbroad: false, activities: [], hasFlight: false, hasTransport: true, needsStay: false, hasDocuments: false, existing: [] };
const ideas = changes => tripIdeas({ ...BASE, ...changes });
const texts = changes => ideas(changes).map(idea => idea.texte);
const has = (changes, pattern) => texts(changes).some(text => pattern.test(text));

test('temps estimé : villes connues, hémisphère sud inversé, tropiques toujours chauds', () => {
    const cases = [['Paris', 48.9, 1, 'froid'], ['Paris', 48.9, 7, 'chaud'], ['Paris', 48.9, 4, 'doux'], ['Tokyo', 35.7, 1, 'froid'], ['Tokyo', 35.7, 8, 'chaud'], ['Marrakech', 31.6, 1, 'doux'],
        ['Reykjavik', 64.1, 7, 'doux'], ['Reykjavik', 64.1, 1, 'froid'], ['Sydney', -33.9, 1, 'chaud'], ['Sydney', -33.9, 7, 'doux'], ['Melbourne', -37.8, 7, 'froid'], ['Bangkok', 13.8, 12, 'chaud']];
    for (const [city, latitude, month, expected] of cases) assert.equal(usualWeather(latitude, month), expected, `${city}, mois ${month}`);
    assert.deepEqual(tripWeather([{ position: { lat: 48.9, lng: 2.3 }, months: [1] }, { position: { lat: 13.8, lng: 100 }, months: [1] }]), ['froid', 'chaud']);
    assert.deepEqual(tripWeather([{ position: null, months: [1] }, { position: { lat: 48.9, lng: 2 }, months: [] }]), [], 'inconnu : on ne devine pas');
});

test('à l’étranger : seulement loin de la France', () => {
    const at = (lat, lng) => isFarFromFrance([{ position: { lat, lng } }]);
    assert.deepEqual([at(35.7, 139.7), at(45.5, -73.6), at(48.6, -2), at(50.85, 4.35), isFarFromFrance([{ position: null }]), isFarFromFrance([])], [true, true, false, false, false, false]);
});

test('carte européenne : pas pour un voyage entièrement hors d’Europe', () => {
    const [tokyo, rome, unknown] = [{ position: { lat: 35.7, lng: 139.7 } }, { position: { lat: 41.9, lng: 12.5 } }, { position: null }];
    assert.deepEqual([[tokyo], [tokyo, rome], [tokyo, unknown], [rome], []].map(isOutsideEurope), [true, false, false, false, false]);
    assert.ok(has({ isAbroad: true }, /Carte européenne/) && !has({ isAbroad: true, isOutsideEurope: true }, /Carte européenne/));
});

test('froid, chaud, étranger, durée, vol : les bonnes idées, et pas les autres', () => {
    assert.ok(has({ weather: ['froid'] }, /Manteau/) && !has({ weather: ['froid'] }, /Crème solaire|Vêtements légers/));
    assert.ok(has({ weather: ['chaud'] }, /Crème solaire/) && !has({ weather: ['chaud'] }, /Manteau|Parapluie/));
    assert.ok(has({ isAbroad: true }, /Adaptateur/) && !has({}, /Adaptateur|visa|banque|assurance/));
    assert.deepEqual([0, 1, 2, 7, 8].map(days => texts({ days }).find(text => /^Vêtements pour/.test(text))), [undefined, undefined, 'Vêtements pour 2 jours', 'Vêtements pour 7 jours', 'Vêtements pour 7 jours, et de quoi faire une lessive']);
    assert.ok(has({ days: 10 }, /plantes/) && !has({ days: 9 }, /plantes/));
    assert.ok(has({ hasFlight: true }, /enregistrer en ligne/) && !has({}, /enregistrer en ligne|Réserver/));
    assert.ok(has({ hasTransport: false, needsStay: true }, /Réserver le transport/) && has({ needsStay: true }, /Réserver l’hébergement/));
    assert.ok(!has({ hasDocuments: true }, /pièces d’identité/));
});

test('planning : l’activité est citée comme raison ; un mot voisin ne suffit pas', () => {
    const reason = (text, pattern) => ideas({ activities: [text] }).find(idea => pattern.test(idea.texte))?.reason;
    assert.equal(reason('Journée à la plage', /Maillot/), 'Dans ton planning : Journée à la plage');
    assert.ok(reason('Randonnée du volcan', /Chaussures/) && reason('Visite de la Grande Mosquée', /épaules/) && reason('Ski à Tignes', /ski/));
    assert.equal(reason('Jet ski', /matériel de ski/), undefined);
    assert.equal(reason('Place du marché', /Maillot/), undefined);
    assert.equal(reason('Excursion à Nara : parc aux daims et temple Tōdai-ji · trajet en train', /épaules/), 'Dans ton planning : Excursion à Nara : parc aux daims et temple Tōdai-ji…', 'coupé entre deux mots');
    assert.ok(reason(`Plage ${'x'.repeat(200)}`, /Maillot/).length < 90);
});

test('déjà dans la liste : pas proposé, même écrit autrement ; tout ajouté, il ne reste rien', () => {
    assert.ok(!has({ isAbroad: true, existing: ['PASSEPORT à renouveler', 'adaptateur japonais', 'Souscrire une assurance voyage'] }, /identité|Adaptateur|assurance voyage/));
    assert.ok(!has({ type: 'Road trip', existing: ['Permis de conduire de Léa et de Yanis'] }, /Permis/) && has({ type: 'Road trip' }, /Permis/));
    for (const type of ['Vacances', 'Week-end', 'Voyage professionnel', 'Événement', 'Road trip', 'Autre', undefined]) for (const group of ['Famille', 'Solo', 'Amis']) {
        const everything = { type, group, days: 12, weather: ['froid', 'doux', 'chaud'], isAbroad: true, hasFlight: true, hasTransport: false, needsStay: true, activities: ['Plage', 'Randonnée', 'Temple', 'Ski'] };
        const first = texts(everything);
        assert.equal(new Set(first).size, first.length, `${type} ${group}`);
        assert.ok(ideas(everything).every(idea => idea.reason && !/undefined/.test(idea.reason)), 'chaque idée est expliquée');
        assert.deepEqual(texts({ ...everything, existing: first }), [], `${type} ${group} : rien de plus`);
    }
});

test('branché : page, fenêtre, hors connexion, et rien d’envoyé', async () => {
    const [html, worker, source, icons] = await Promise.all(['index.html', 'sw.js', 'js/idees-preparatifs.js', 'vendor/fontawesome-free-6.4.0/css/all.min.css'].map(path => readFile(new URL(`../${path}`, import.meta.url), 'utf8')));
    for (const id of ['trip-ideas-open', 'modal-ideas', 'ideas-weather', 'ideas-abroad', 'ideas-list', 'ideas-add']) assert.ok(html.includes(`id="${id}"`), id);
    assert.match(worker, /'\.\/js\/idees-preparatifs\.js\?v=\d+'/);
    assert.match(icons, /\.fa-lightbulb\b/);
    assert.doesNotMatch(source, /fetch\(|https?:/);
});
