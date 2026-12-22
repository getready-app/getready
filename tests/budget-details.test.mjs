// Petits défauts du Budget (tour complet du 18/12/2026) : T82 à T84, T90, T110, T111, T113.
import assert from 'node:assert/strict';
import { readFile } from './aides/lire-site.mjs';
import test from 'node:test';
import vm from 'node:vm';

const read = path => readFile(new URL(`../${path}`, import.meta.url), 'utf8');
const [app, currency, html] = await Promise.all(['js/app.js', 'js/currency.js', 'index.html'].map(read));
function body(source, name) {
    const start = source.indexOf(`function ${name}(`);
    assert.ok(start >= 0, name);
    return source.slice(start, source.indexOf('\n}\n', start) + 3);
}

function people(typed, existing) {
    const errors = [], input = { value: typed };
    const context = vm.createContext({
        appData: { budgetPeople: existing }, requireEditor: () => true, saveToLocalStorage() {}, updateBudgetUI() {}, updateCountdown() {},
        document: { getElementById: () => input },
        reportFieldErrors: entries => { const found = entries.find(([, message]) => message); if (found) errors.push(found[1]); return Boolean(found); }
    });
    vm.runInContext(`${body(app, 'stripAccents')}\n${body(app, 'addBudgetPerson')}\naddBudgetPerson();`, context);
    return { names: existing, errors };
}

test('participants : « léa » ou « LEA » ne s’ajoute pas à côté de « Léa », et un champ vide le dit (T82, T113)', () => {
    for (const name of ['Léa', 'léa', ' LEA ']) assert.deepEqual(people(name, ['Léa', 'Yanis']), { names: ['Léa', 'Yanis'], errors: ['Léa participe déjà.'] });
    assert.deepEqual(people('  ', ['Léa']), { names: ['Léa'], errors: ['Écris un prénom.'] });
    assert.deepEqual(people('Léo', ['Léa']), { names: ['Léa', 'Léo'], errors: [] });
});

test('parts : 0, vide ou négatif n’est pas retenu, et l’enregistrement le refuse avec un message (T83)', () => {
    const context = vm.createContext({ selectedShareParts: { Yanis: 1 }, clearFieldError() {} });
    vm.runInContext(body(app, 'updateBudgetShare'), context);
    for (const value of ['0', '', '-2']) vm.runInContext(`updateBudgetShare('Yanis', { value: '${value}' })`, context);
    assert.equal(context.selectedShareParts.Yanis, 1);
    vm.runInContext("updateBudgetShare('Yanis', { value: '0.5' })", context);
    assert.equal(context.selectedShareParts.Yanis, 0.5);
    const save = body(app, 'saveBudget');
    assert.ok(save.indexOf('Indique une part au-dessus de 0') < save.indexOf('appData.budget.push'));
});

test('convertisseur : un montant négatif n’est pas converti (T84)', () => {
    const result = { textContent: '' };
    const values = { 'currency-amount': { value: '-5' }, 'currency-result': result };
    const context = vm.createContext({ document: { getElementById: id => values[id] || null }, convertCurrency: amount => amount, formatCurrency: amount => `${amount} €` });
    vm.runInContext(body(currency, 'updateCurrencyConverter').replace('export ', ''), context);
    vm.runInContext('updateCurrencyConverter()', context);
    assert.equal(result.textContent, 'Indique un montant positif');
    values['currency-amount'].value = '5';
    vm.runInContext('updateCurrencyConverter()', context);
    assert.equal(result.textContent, '5 €');
});

test('les listes sont écrites en une fois, pas une ligne après l’autre (T90)', () => {
    assert.doesNotMatch(app, /innerHTML \+=/);
});

test('accueil : des dépenses sans taux ne sont jamais « Aucune dépense » (T110)', () => {
    const element = { innerHTML: '' };
    const context = vm.createContext({
        appData: { budgetCurrency: 'EUR', budget: [{ amount: 12, currency: 'CAD', categorie: 'Transport' }] },
        document: { getElementById: () => element }, convertCurrency: () => null, budgetCategoryTiles: {}, budgetBreakdownRows: () => [],
        describeUnconvertedExpenses: list => `${list.length} dépense en $CA n’est pas comptée`, actionAttrs: () => '', esc: String
    });
    vm.runInContext(body(app, 'renderDashboardBudgetCard'), context);
    vm.runInContext('renderDashboardBudgetCard(false)', context);
    assert.match(element.innerHTML, /Total indisponible/);
    assert.doesNotMatch(element.innerHTML, /Aucune dépense/);
    context.appData.budget = [];
    vm.runInContext('renderDashboardBudgetCard(false)', context);
    assert.match(element.innerHTML, /Aucune dépense/);
});

test('les taux sont redemandés au retour de la connexion (T111) ; l’export suit la liste des dépenses (T85)', () => {
    assert.match(app, /window\.addEventListener\('online', \(\) => \{ fetchExchangeRate\(\); \}\);/);
    assert.match(html, /<div id="expenses-list"><\/div>\s*<div class="budget-export-row">/);
});
