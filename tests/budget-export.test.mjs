import assert from 'node:assert/strict';
import { readFile } from './aides/lire-site.mjs';
import test from 'node:test';
import vm from 'node:vm';

const appSource = await readFile(new URL('../js/app.js', import.meta.url), 'utf8');
const start = appSource.indexOf('function escapeCsvCell(value, protectFormula = true) {');
const end = appSource.indexOf('\nfunction exportBudgetCsv(', start);
assert.ok(start >= 0 && end > start, 'expected CSV serialization helpers to be present');
const csvHelpers = appSource.slice(start, end);

function buildCsv(expenses, people, summary = null) {
    return vm.runInNewContext(
        `${csvHelpers}\nbuildBudgetCsv(${JSON.stringify(expenses)}, ${JSON.stringify(people)}, ${JSON.stringify(summary)});`,
        { Intl, getValidBudgetShare(value) { const share = Number(value); return Number.isFinite(share) && share > 0 ? share : 1; } }
    );
}

test('l’export CSV inclut les dépenses, les statuts et les parts avec une virgule décimale', () => {
    const csv = buildCsv([{
        nom: 'Repas; "test"\nsoirée', amount: 12.5, currency: 'EUR', categorie: 'Nourriture', paid: true,
        payeurs: ['Léa'], beneficiaires: ['Léa', 'Éléa'], parts: { Léa: 2, Éléa: 1 }, methode: 'Carte bleue'
    }], ['Léa', 'Éléa']);

    assert.ok(csv.startsWith('\uFEFF'));
    assert.match(csv, /"Repas; ""test""\nsoirée"/);
    assert.match(csv, /"12,5";"EUR";"Nourriture";"Payée"/);
    assert.match(csv, /"Léa";"Léa, Éléa";"Léa: 2, Éléa: 1";"Carte bleue"/);
    assert.match(csv, /\r\n$/);
});

test('les anciennes dépenses utilisent les bénéficiaires par défaut du séjour', () => {
    const csv = buildCsv([{ nom: 'Train', amount: 20, currency: 'EUR' }], ['Léa', 'Éléa']);

    assert.match(csv, /"Train";"20";"EUR";"Autre";"À payer";"";"Léa, Éléa";"Léa: 1, Éléa: 1"/);
});

test('les cellules textuelles qui commencent par une formule sont neutralisées', () => {
    const csv = buildCsv([{ nom: '=HYPERLINK("https://exemple.test";"ouvrir")', amount: 4, currency: 'EUR' }], []);

    assert.match(csv, /"'=HYPERLINK\(""https:\/\/exemple\.test"";""ouvrir""\)"/);
});

test('l’action d’export du budget est reliée au menu des actions', () => {
    const actionsStart = appSource.indexOf('const ACTIONS = {');
    const actionsEnd = appSource.indexOf('\n};', actionsStart);
    assert.ok(actionsStart >= 0 && actionsEnd > actionsStart);
    assert.match(appSource.slice(actionsStart, actionsEnd), /exportBudgetCsv,/);
});

// Bilan sous la liste (20/12/2026) : mêmes chiffres que la page Budget, et rien d'affirmé quand un taux manque.
const lea = { nom: 'Hôtel', amount: 300, currency: 'EUR', categorie: 'Hébergement', paid: true, payeurs: ['Léa'], beneficiaires: ['Léa', 'Nora'] };
const nora = { nom: 'Musée', amount: 4000, currency: 'JPY', categorie: 'Activités', paid: true, payeurs: ['Nora'], beneficiaires: ['Léa', 'Nora'] };
const summary = (extra = {}) => ({
    baseCurrency: 'EUR', minorUnits: 100, total: 325.5, paid: 325.5, converted: [300, 25.5],
    totalsByCategory: { Hébergement: 300, Activités: 25.5 }, paidByPerson: { Léa: 300, Nora: 25.5 }, sharedByPerson: { Léa: 162.75, Nora: 162.75 },
    settlements: [{ from: 'Nora', to: 'Léa', amount: 137.25 }], partialNote: '', splitNote: '', unpaidNote: '', isForeign: true, ...extra
});
const lines = csv => csv.replace(/^\uFEFF/, '').split('\r\n');

test('bilan : montant converti, totaux, catégories, soldes et remboursements', () => {
    const csv = lines(buildCsv([lea, nora], ['Léa', 'Nora'], summary()));
    assert.match(csv[0], /"Devise";"Montant en EUR";"Catégorie"/);
    assert.match(csv[2], /^"Musée";"4000";"JPY";"25,5";"Activités"/);
    for (const row of ['"Total prévu";"325,5"', '"Reste à payer";"0"', '"Hébergement";"300";"92 %"', '"Activités";"25,5";"8 %"',
        '"Léa";"300";"162,75";"137,25"', '"Nora";"25,5";"162,75";"-137,25"', '"Nora";"Léa";"137,25"']) assert.ok(csv.includes(row), row);
    assert.ok(csv.some(row => /taux de change du moment/.test(row)));
    assert.ok(!csv.some(row => row.includes("'-")), 'un solde négatif reste un nombre');
    assert.ok(csv.includes(''), 'une ligne vide sépare la liste du bilan');
});

test('taux manquant : « taux indisponible », total partiel et aucun remboursement affirmé', () => {
    const csv = lines(buildCsv([lea, nora], ['Léa', 'Nora'], summary({ converted: [300, null], total: 300, paid: 300, totalsByCategory: { Hébergement: 300 },
        partialNote: '1 dépense en ¥ n’est pas comptée (taux indisponible)', splitNote: '1 dépense payée en ¥ n’est pas convertie (taux indisponible)' })));
    assert.match(csv[2], /^"Musée";"4000";"JPY";"taux indisponible"/);
    assert.ok(csv.includes('"Attention";"Total partiel : 1 dépense en ¥ n’est pas comptée (taux indisponible)."'));
    assert.ok(csv.some(row => row.startsWith('"Attention";"Remboursements à recalculer')));
    assert.ok(!csv.some(row => /"Solde|"De";"À"/.test(row)));
});

test('un seul participant, rien de payé : on le dit, sans tableau vide', () => {
    const alone = lines(buildCsv([lea], ['Léa'], summary({ converted: [300] })));
    assert.ok(alone.some(row => /deux participants/.test(row)) && !alone.some(row => /"Solde/.test(row)));
    const none = lines(buildCsv([{ ...lea, paid: false }, { ...nora, paid: false }], ['Léa', 'Nora'], summary({ paid: 0, settlements: [], paidByPerson: {}, sharedByPerson: {}, unpaidNote: '2 dépenses ne sont pas marquées payées : elles ne comptent pas ici.' })));
    assert.ok(none.includes('"Aucune dépense payée pour l’instant."') && none.includes('"Note";"2 dépenses ne sont pas marquées payées : elles ne comptent pas ici."'));
    assert.ok(none.includes('"Reste à payer";"325,5"'));
});

test('bilan du voyage : un bouton CSV avec sa propre ligne d’état ; page Budget : « Exporter le bilan en CSV »', async () => {
    const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
    assert.match(html, /data-action="exportBudgetCsv"><i class="fa-solid fa-file-csv" aria-hidden="true"><\/i> Exporter le bilan en CSV/);
    assert.match(appSource, /actionAttrs\('exportBudgetCsv', \['review-export-status'\]\)[^\n]*Bilan en CSV/);
    assert.match(appSource, /function exportBudgetCsv\(statusId = 'budget-export-status'\)/);
    assert.match(appSource, /budgetResult = \{ total, paid, [^}]*paidByPerson, sharedByPerson, converted \}/);
});
