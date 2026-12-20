// Création guidée d'un séjour (js/nouveau-sejour.js).
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { addDays, buildNewTrip, checkNewTrip, nextArrival, splitPeople, suggestedTasks } from '../js/nouveau-sejour.js';

const read = name => readFile(new URL(`../${name}`, import.meta.url), 'utf8');
let lastId = 0;
const helpers = { newId: () => ++lastId, storedDate: iso => `le ${iso}`, datesBetween: (from, to) => { const days = []; for (let day = from; day <= to; day = addDays(day, 1)) days.push(day); return days; } };
const stops = (...items) => items.map(([city, arrival = '']) => ({ city, arrival }));
const japan = { title: '', start: '2027-08-31', end: '2027-09-14', stops: stops(['Osaka'], ['Kyoto', '2027-09-03'], ['Tokyo', '2027-09-08']), type: 'Vacances', group: 'Amis', people: ['Léa'], tasks: [{ categorie: 'AUTRE', texte: 'Carte' }] };

test('chaque journée du voyage appartient à une étape, et à une seule', () => {
    const trip = buildNewTrip(japan, helpers);
    assert.deepEqual(trip.programme.flatMap(stage => stage.jours), helpers.datesBetween('2027-08-31', '2027-09-14'));
    assert.deepEqual(trip.programme.map(stage => [stage.ville, stage.dateStart, stage.dateEnd, stage.jours.length]), [['Osaka', 'le 2027-08-31', 'le 2027-09-02', 3], ['Kyoto', 'le 2027-09-03', 'le 2027-09-07', 5], ['Tokyo', 'le 2027-09-08', 'le 2027-09-14', 7]]);
    assert.equal(trip.tripTitle, 'Osaka, Kyoto et Tokyo');
    const ids = [...trip.programme, ...trip.checklist].map(item => item.id);
    assert.equal(new Set(ids).size, ids.length);
    assert.equal(trip.checklist[0].checked, false);
});

test('sans dates, sans ville ou pour un seul jour : un voyage valable quand même', () => {
    assert.deepEqual(buildNewTrip({ ...japan, start: '', end: '' }, helpers).programme.map(stage => [stage.dateStart, stage.jours]), [['', []], ['', []], ['', []]]);
    const named = buildNewTrip({ ...japan, title: ' Été ', stops: stops(['']) }, helpers);
    assert.deepEqual([named.tripTitle, named.programme], ['Été', []]);
    assert.deepEqual(buildNewTrip({ ...japan, end: japan.start, stops: stops(['Lyon']) }, helpers).programme[0].jours, ['2027-08-31']);
    // Ligne laissée vide au milieu : ignorée, sans trou dans les journées.
    assert.deepEqual(buildNewTrip({ ...japan, stops: stops(['Osaka'], ['', '2027-09-02'], ['Tokyo', '2027-09-08']) }, helpers).programme.map(stage => stage.jours.length), [8, 7]);
});

test('vérifications : un message sous le bon champ', () => {
    const check = change => checkNewTrip({ ...japan, ...change });
    assert.equal(check({}).isValid, true);
    assert.equal(check({ start: '', end: '' }).isValid, true);
    assert.match(check({ stops: stops(['']) }).title, /nom au séjour/);
    assert.match(check({ start: '' }).start, /départ/);
    assert.match(check({ end: '' }).end, /retour/);
    assert.match(check({ end: '2027-08-30' }).end, /avant le départ/);
    for (const [arrival, message] of [['', /Indique/], ['2027-08-31', /après celle/], ['2027-09-15', /après le retour/]]) {
        const result = check({ stops: stops(['Osaka'], ['Kyoto', arrival]) });
        assert.match(result.stops[1].arrival, message);
        assert.equal(result.isValid, false);
    }
    assert.match(check({ end: '2027-12-31', stops: stops(['Osaka']) }).stops[0].city, /60 jours/);
    assert.equal(check({ end: '2027-10-30', stops: stops(['Osaka']) }).isValid, true, '60 jours pile');
});

test('arrivée proposée : toujours possible, vide s’il n’y a plus de place', () => {
    assert.equal(nextArrival([], '2027-09-01', '2027-09-15'), '2027-09-08');
    assert.equal(nextArrival(stops(['Kyoto', '2027-09-08']), '2027-09-01', '2027-09-15'), '2027-09-12');
    assert.equal(nextArrival(stops(['Kyoto', '2027-09-15']), '2027-09-01', '2027-09-15'), '');
    assert.equal(nextArrival([], '', ''), '');
    assert.equal(addDays('2027-03-27', 2), '2027-03-29', 'changement d’heure');
    assert.equal(addDays('2028-02-28', 1), '2028-02-29');
});

test('prénoms sans doublon, préparatifs adaptés et jamais en double', () => {
    assert.deepEqual(splitPeople(' Léa, nora;lea\nSami,, '), ['Léa', 'nora', 'Sami']);
    const texts = (type, group) => suggestedTasks(type, group).map(task => task.texte);
    assert.ok(texts('Road trip', 'Amis').includes('Permis de conduire et papiers du véhicule'));
    assert.ok(texts('Vacances', 'Famille').includes('Papiers des enfants') && !texts('Vacances', 'Amis').includes('Papiers des enfants'));
    for (const type of ['Vacances', 'Week-end', 'Voyage professionnel', 'Événement', 'Road trip', 'Autre']) assert.equal(new Set(texts(type, 'Famille')).size, texts(type, 'Famille').length);
});

test('mêmes choix que « Modifier le séjour », et création toujours sous un nouvel identifiant', async () => {
    const [page, sync, worker] = await Promise.all(['index.html', 'js/firebase-sync.js', 'sw.js'].map(read));
    for (const name of ['type', 'group']) {
        const select = page.slice(page.indexOf(`id="edit-trip-${name}"`)).split('</select>')[0];
        assert.deepEqual([...page.matchAll(new RegExp(`name="new-trip-${name}" value="([^"]+)"`, 'g'))].map(match => match[1]).sort(), [...select.matchAll(/value="([^"]+)"/g)].map(match => match[1]).sort());
    }
    const write = sync.slice(sync.indexOf('async function writeNewTrip('));
    assert.match(write, /^async function writeNewTrip\(user, draft\) \{\s+const tripId = crypto\.randomUUID\(\);/);
    assert.match(write, /return isCreated \? '' : message;/, 'créé mais pas ouvert : pas de deuxième essai');
    assert.match(worker, /'\.\/js\/nouveau-sejour\.js\?v=\d+'/);
});
