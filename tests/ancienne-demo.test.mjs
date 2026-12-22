// M14 : l'ancienne démo « Lisbonne » gardée comme un vrai séjour (js/ancienne-demo.js). L'exemple est la vraie démo des
// versions du 4 au 17 novembre 2026, reprise de l'historique Git (tout y est inventé).
import assert from 'node:assert/strict';
import { readFile } from './aides/lire-site.mjs';
import test from 'node:test';
import { countAdditions, isOldDemo, OLD_DEMO_KEY, readOldDemo, setAsideOldDemo } from '../js/ancienne-demo.js';
import { creerBaseFictive } from '../outils/donnees-fictives/donnees.mjs';

const read = path => readFile(new URL(path, import.meta.url), 'utf8');
const demo = JSON.parse(await read('./exemples/ancienne-demo-lisbonne.json'));
const [appSource, syncSource] = await Promise.all([read('../js/app.js'), read('../js/firebase-sync.js')]);
const copy = value => JSON.parse(JSON.stringify(value));

function storage(entries = {}, { full = false } = {}) {
    const map = new Map(Object.entries(entries).map(([key, value]) => [key, typeof value === 'string' ? value : JSON.stringify(value)]));
    return {
        keys: () => [...map.keys()].sort(), getItem: key => map.get(key) ?? null, removeItem: key => map.delete(key),
        setItem(key, value) { if (full) throw new Error('QuotaExceededError'); map.set(key, String(value)); }
    };
}

test('la démo est reconnue, même renommée, cochée ou complétée', () => {
    assert.equal(isOldDemo(demo), true);
    const changed = copy(demo);
    changed.tripTitle = 'Mon week-end';
    changed.checklist.forEach(item => { item.checked = true; });
    changed.vols = [];
    assert.equal(isOldDemo(changed), true);
});

test('un vrai séjour n’est jamais pris pour la démo, même avec son titre et ses dates', () => {
    const real = { tripTitle: demo.tripTitle, tripStart: demo.tripStart, tripEnd: demo.tripEnd, vols: [{ id: 501, type: 'Aller' }], billets: [], infos: [], programme: demo.programme };
    assert.equal(isOldDemo(real), false);
    // Refait à partir de la démo : un seul exemple oublié ne suffit pas.
    assert.equal(isOldDemo({ ...real, infos: [demo.infos[0]] }), false);
    for (const value of [null, undefined, [], 'texte', {}, { vols: 'x', billets: null }]) assert.equal(isOldDemo(value), false);
    for (const document of Object.values(creerBaseFictive().documents)) assert.equal(isOldDemo(document.data), false);
});

test('ajouts de la personne comptés partout', () => {
    assert.equal(countAdditions(demo), 0);
    const changed = copy(demo);
    changed.budget.push({ id: 1763000000000 });
    changed.programme[0].activites.push({ id: 1763000000001 });
    changed.checklistsJour['701'].push({ id: 1763000000002 });
    assert.equal(countAdditions(changed), 3);
    assert.equal(countAdditions(null), 0);
});

test('mise de côté : copie exacte, puis retirée des deux anciennes clés', () => {
    const store = storage({ voyage_data: demo, voyage_japon_data: demo, getready_appearance: '{}' });
    assert.equal(setAsideOldDemo(store), true);
    assert.deepEqual(store.keys(), [OLD_DEMO_KEY, 'getready_appearance']);
    assert.deepEqual(readOldDemo(store), demo);
    assert.equal(setAsideOldDemo(store), false, 'une seule fois');
});

test('un vrai séjour rangé à côté de la démo reste en place', () => {
    const real = { tripTitle: 'Séjour inventé', programme: [] };
    const store = storage({ voyage_data: demo, voyage_japon_data: real });
    assert.equal(setAsideOldDemo(store), true);
    assert.deepEqual(JSON.parse(store.getItem('voyage_japon_data')), real);
    assert.equal(store.getItem('voyage_data'), null);
});

test('rien n’est touché : séjour relié à un compte, autre séjour, texte illisible, stockage plein', () => {
    for (const [entries, options] of [
        [{ voyage_data: demo, getready_local_data_context: 'a:a' }], [{ voyage_data: { tripTitle: demo.tripTitle } }],
        [{ voyage_data: '{abîmé' }], [{}], [{ voyage_data: demo }, { full: true }]
    ]) {
        const store = storage(entries, options), before = store.keys(), data = store.getItem('voyage_data');
        assert.equal(setAsideOldDemo(store), false);
        assert.deepEqual(store.keys(), before);
        assert.equal(store.getItem('voyage_data'), data);
    }
});

test('branchement : avant la lecture du séjour ; effacée seulement après la réponse, jamais si la copie demandée échoue', () => {
    const aside = appSource.indexOf('setAsideOldDemo(localStorage)');
    assert.ok(aside > 0 && aside < appSource.indexOf("localStorage.getItem(STORAGE_KEY)\n"), 'avant la première lecture');
    const offer = appSource.slice(appSource.indexOf('async function offerToEraseOldDemo('), appSource.indexOf('function importTripBackup('));
    assert.ok(offer.indexOf('if (!answer) return;') < offer.indexOf('removeItem(OLD_DEMO_KEY)'));
    assert.match(offer, /answer\.checked && !exportTripBackup\(demo\)/);
    assert.ok(syncSource.includes(`localStorage.removeItem('${OLD_DEMO_KEY}')`), 'effacée avec les séjours de l’appareil');
});
