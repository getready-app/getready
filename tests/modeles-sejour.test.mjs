// Modèles de « Nouveau séjour » (js/modeles-sejour.js) : des idées, jamais de montant ni d'information de santé.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { findModel, MODELS, modelExpenses, modelHint, modelNotes, modelTasks } from '../js/modeles-sejour.js';
import { buildNewTrip, suggestedTasks } from '../js/nouveau-sejour.js';

const read = path => readFile(new URL(`../${path}`, import.meta.url), 'utf8');

test('chaque modèle : type, groupe et catégories qui existent vraiment dans l’appli', async () => {
    const html = await read('index.html');
    const values = name => [...html.matchAll(new RegExp(`name="new-trip-${name}" value="([^"]+)"`, 'g'))].map(match => match[1]);
    const categories = [...html.slice(html.indexOf('id="bud-cat"')).split('</select>')[0].matchAll(/<option(?: value="([^"]+)")?[^>]*>([^<]+)/g)].map(match => (match[1] || match[2]).replace('&amp;', '&'));
    assert.equal(new Set(MODELS.map(model => model.id)).size, MODELS.length);
    for (const model of MODELS) {
        assert.ok(values('type').includes(model.type), model.id);
        assert.ok(!model.group || values('group').includes(model.group), model.id);
        assert.ok(model.expenses.every(([name, category]) => name && categories.includes(category)), `${model.id} : ${categories}`);
        assert.ok(model.notes.every(([title, text]) => title && text.startsWith('À compléter')), 'une fiche vide se voit');
        assert.ok(model.tasks.length && model.expenses.length && model.notes.length, model.id);
        for (const list of [model.tasks.map(item => item[1]), model.expenses.map(item => item[0]), model.notes.map(item => item[0])]) assert.equal(new Set(list).size, list.length, model.id);
    }
    assert.doesNotMatch(JSON.stringify(MODELS.map(({ name, expenses, notes }) => [name, expenses, notes])), /voyage/i, 'la fenêtre dit « séjour »');
    assert.doesNotMatch(JSON.stringify(MODELS.map(({ expenses, notes }) => [expenses, notes])), /\d|€|allergi|traitement|médica|handicap/i, 'ni montant, ni information de santé');
});

test('préparatifs : ceux du type et du modèle, sans doublon', () => {
    for (const model of MODELS) {
        const texts = modelTasks(model, suggestedTasks(model.type, model.group || 'Amis')).map(task => task.texte);
        assert.equal(new Set(texts).size, texts.length, model.id);
        assert.ok(model.tasks.every(([, text]) => texts.includes(text)));
    }
    assert.deepEqual(modelTasks(null, [{ texte: 'a' }]), [{ texte: 'a' }]);
    assert.deepEqual(modelTasks({ tasks: [['AUTRE', 'a']] }, [{ texte: 'a' }]), [{ texte: 'a' }]);
});

test('séjour créé : dépenses à 0 et à payer, fiches à compléter, identifiants uniques ; sans modèle, rien en plus', () => {
    let id = 0;
    const helpers = { newId: () => ++id, storedDate: value => value, datesBetween: () => [] };
    const base = { title: 'Essai', start: '', end: '', stops: [{ city: 'Lyon', arrival: '' }], type: 'Road trip', group: 'Amis', people: [], tasks: [] };
    const model = findModel('road-trip');
    const trip = buildNewTrip({ ...base, expenses: modelExpenses(model), notes: modelNotes(model) }, helpers);
    assert.equal(trip.budget.length, model.expenses.length);
    assert.ok(trip.budget.every(expense => expense.amount === 0 && expense.paid === false && expense.currency === 'EUR' && expense.nom && expense.categorie));
    assert.deepEqual(trip.infos.map(({ titre, lien }) => [titre, lien]), [['Assistance du véhicule', '']]);
    const ids = [...trip.programme, ...trip.budget, ...trip.infos].map(item => item.id);
    assert.equal(new Set(ids).size, ids.length);
    const plain = buildNewTrip(base, helpers);
    assert.ok(!('budget' in plain) && !('infos' in plain));
});

test('branché : menu facultatif, phrase claire, hors connexion', async () => {
    const [html, worker] = await Promise.all(['index.html', 'sw.js'].map(read));
    for (const id of ['new-trip-model', 'new-trip-model-hint', 'new-trip-expenses', 'new-trip-notes']) assert.ok(html.includes(`id="${id}"`), id);
    assert.match(worker, /'\.\/js\/modeles-sejour\.js\?v=\d+'/);
    assert.equal(findModel(''), null);
    assert.equal(modelHint(null), 'Tu peux aussi partir de zéro.');
    assert.equal(modelHint(findModel('road-trip')), 'Propose en plus 3 préparatifs, 4 dépenses à chiffrer et 1 fiche à remplir. Tu choisis tout à la fin.');
});
