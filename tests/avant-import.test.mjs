// Version d'avant l'import : gardée, montrée seulement pour son séjour, et échangée (jamais perdue) quand on y revient.
import assert from 'node:assert/strict';
import { readFile } from './aides/lire-site.mjs';
import test from 'node:test';
import vm from 'node:vm';

const app = await readFile(new URL('../js/app.js', import.meta.url), 'utf8');
const start = app.indexOf('// Séjour affiché remplacé d\'un coup');
const code = app.slice(start, app.indexOf("// Recalcule tout l'affichage", start));

function setup({ answer = true } = {}) {
    const stored = new Map(), messages = [], saved = [];
    const block = { hidden: true }, label = { textContent: '' };
    const context = vm.createContext({
        appData: { tripTitle: 'Bretagne (fictif)' }, STORAGE_KEY: 'voyage_data', mark: 'a', Date,
        localStorage: { getItem: key => stored.get(key) ?? null, setItem: (key, value) => { stored.set(key, value); } },
        document: { getElementById: id => ({ 'trip-before-import': block, 'trip-before-import-label': label })[id] || null },
        askConfirm: async () => { if (context.duringQuestion) context.duringQuestion(); return answer; }, setTripBackupFeedback: text => messages.push(text),
        setAppData(data) { context.appData = data; }, showChecklist() {}, ensureDataShape() {}, migrateLegacyProgramme() {}, refreshAllUI() {}, saveToLocalStorage: () => saved.push(context.appData.tripTitle),
        selectedItineraryDayByProgramme: {}, selectedItineraryRouteModeByDay: {}, collapsedChecklistCategories: new Set(), expandedVols: {}, expandedTransports: {}
    });
    vm.runInContext(`function currentTripMark() { return mark; }\n${code}`, context);
    return { context, block, label, messages, saved, run: source => vm.runInContext(source, context) };
}

test('retour à la version d’avant : les deux versions sont échangées, on peut revenir encore', async () => {
    const app1 = setup();
    app1.run("keepTripBeforeImport(); replaceShownTrip({ tripTitle: 'Copie importée (fictif)' }); renderTripBeforeImport();");
    assert.equal(app1.block.hidden, false);
    assert.match(app1.label.textContent, /Bretagne \(fictif\)/);
    await app1.run('restoreTripBeforeImport()');
    assert.equal(app1.context.appData.tripTitle, 'Bretagne (fictif)');
    await app1.run('restoreTripBeforeImport()');
    assert.equal(app1.context.appData.tripTitle, 'Copie importée (fictif)');
    assert.deepEqual(app1.saved, ['Copie importée (fictif)', 'Bretagne (fictif)', 'Copie importée (fictif)']);
});

test('un autre séjour ne voit pas cette version ; « non » ou un séjour qui change pendant la question ne remplacent rien', async () => {
    const other = setup();
    other.run("keepTripBeforeImport(); mark = 'b'; renderTripBeforeImport();");
    assert.equal(other.block.hidden, true);
    await other.run('restoreTripBeforeImport()');
    assert.deepEqual(other.saved, []);

    const no = setup({ answer: false });
    no.run('keepTripBeforeImport()');
    await no.run('restoreTripBeforeImport()');
    assert.deepEqual(no.saved, []);

    const changed = setup();
    changed.run('keepTripBeforeImport()');
    changed.context.duringQuestion = () => { changed.context.appData = { tripTitle: 'Arrivé entre-temps' }; };
    await changed.run('restoreTripBeforeImport()');
    assert.deepEqual(changed.saved, []);
    assert.match(changed.messages.at(-1), /a changé pendant la question/);
});

test('E7 — une version d’avant par séjour ; l’ancienne copie, sans séjour dans sa clé, reste lisible ; appareil plein signalé', () => {
    const app1 = setup();
    app1.run("keepReplacedTrip('a', { tripTitle: 'A en ligne' }); keepReplacedTrip('b', { tripTitle: 'B en ligne' });");
    assert.equal(app1.run('readTripBeforeImport().data.tripTitle'), 'A en ligne', 'celle de B ne l’a pas remplacée');
    assert.equal(app1.run("mark = 'b'; readTripBeforeImport().data.tripTitle"), 'B en ligne');
    assert.equal(app1.block.hidden, false, 'montrée tout de suite dans Réglages');
    const old = setup();
    old.context.localStorage.setItem('voyage_data_before_import', JSON.stringify({ trip: 'a', savedAt: '2026-12-19T10:00:00Z', data: { tripTitle: 'Ancienne copie' } }));
    assert.equal(old.run('readTripBeforeImport().data.tripTitle'), 'Ancienne copie');
    const full = setup();
    full.context.localStorage.setItem = () => { throw new Error('QuotaExceededError'); };
    assert.equal(full.run("keepReplacedTrip('a', {})"), false);
});
