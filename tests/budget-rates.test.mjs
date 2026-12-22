// Budget sans taux de change (T3 du tour complet) : aucun faux montant présenté comme sûr.
// - Le résumé dit « Total partiel » et combien de dépenses ne sont pas comptées, dans quelle devise.
// - La carte des avances montre les montants qu'on ne sait pas convertir dans leur devise d'origine,
//   et les remboursements sont « à recalculer » au lieu d'un faux virement.
// - Avec les taux, tout reste exactement comme avant.
// - La valeur « eur » enregistrée avec une dépense n'est plus un faux 0 quand le taux manque.
// Les fonctions sont découpées dans js/app.js et js/currency.js par leur texte et tournent dans vm avec un faux DOM.
import assert from 'node:assert/strict';
import { readFile } from './aides/lire-site.mjs';
import test from 'node:test';
import vm from 'node:vm';

const appSource = await readFile(new URL('../js/app.js', import.meta.url), 'utf8');
const currencySource = await readFile(new URL('../js/currency.js', import.meta.url), 'utf8');
const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
const epure = await readFile(new URL('../css/epure.css', import.meta.url), 'utf8');

function slice(source, startMarker, endMarker, file = 'js/app.js') {
    const start = source.indexOf(startMarker);
    const end = source.indexOf(endMarker, start);
    assert.ok(start >= 0 && end > start, `${startMarker} doit être présent dans ${file}`);
    return source.slice(start, end);
}

const escSource = slice(appSource, 'function esc(str) {', '\n// N');
const budgetPageSource = slice(appSource, '// --- BUDGET ---', '\n// --- GESTION DES PRÉNOMS');
const budgetHelpersSource = slice(appSource, 'function currencyMinorUnits(currency) {', '\nfunction openAddBudgetModal(');
const saveBudgetSource = slice(appSource, 'function saveBudget(', '\n// --- INFOS ---');
const conversionSource = slice(currencySource, 'export function convertCurrency(', '\nexport function updateCurrencyConverter(', 'js/currency.js')
    .replace(/^export /gm, '');

// Taux du jour du tour complet : 100 € = 154,72 $CA. Sans taux : seul l'euro est connu (navigateur neuf, hors ligne).
const TAUX_PRESENTS = { EUR: 1, CAD: 1.5472, GBP: 0.8551 };
const TAUX_ABSENTS = { EUR: 1 };

// « Hiver à Montréal (fictif) » d'outils/donnees-fictives/donnees.mjs : 3 dépenses en $CA, dont 2 payées.
function montreal() {
    return {
        budgetCurrency: 'EUR',
        budgetPeople: ['Léa', 'Nora'],
        budget: [
            { id: 32801, nom: 'Vols ZZ1234 et ZZ1235 (fictifs)', amount: 780, currency: 'EUR', eur: 780, categorie: 'Transport', payeurs: ['Léa'], beneficiaires: ['Léa', 'Nora'], parts: { Léa: 1, Nora: 1 }, methode: 'Carte bleue', paid: true },
            { id: 32802, nom: 'Appartement au Plateau · 7 nuits', amount: 910, currency: 'CAD', eur: 609.7, categorie: 'Hébergement', payeurs: ['Nora'], beneficiaires: ['Léa', 'Nora'], parts: { Léa: 1, Nora: 1 }, methode: 'Carte bleue', paid: true },
            { id: 32803, nom: 'Carte de transport hebdomadaire', amount: 32, currency: 'CAD', eur: 21.44, categorie: 'Transport', payeurs: ['Léa'], methode: 'Espèces', paid: true },
            { id: 32804, nom: 'Billet de hockey (fictif)', amount: 95, currency: 'CAD', eur: 63.65, categorie: 'Activités & Billets', payeurs: [], methode: '', paid: false },
            { id: 32805, nom: 'Repas et cafés · estimation', amount: 150, currency: 'EUR', eur: 150, categorie: 'Nourriture', payeurs: [], methode: '', paid: false }
        ]
    };
}

// Page Budget dans un faux DOM : chaque élément garde son texte, son HTML et son état « caché ».
function renderBudget(appData, rates) {
    const elements = {};
    for (const id of ['expenses-list', 'budget-total-planned', 'budget-total-paid', 'budget-total-remaining', 'budget-breakdown', 'budget-split-card']) {
        elements[id] = { id, innerHTML: '', innerText: '', hidden: false };
    }
    // Comme dans index.html : la note est cachée tant qu'on n'a rien à dire.
    elements['budget-rate-note'] = { id: 'budget-rate-note', innerHTML: '', hidden: true };
    const context = vm.createContext({
        appData,
        document: { getElementById: id => elements[id] || null },
        actionAttrs: () => '',
        syncFilterToggle() {},
        populateCurrencySelectors() {},
        renderBudgetPeopleManageList() {},
        renderBudgetPeoplePicker() {},
        renderDashboardSummary() {}
    });
    vm.runInContext(`let rates = ${JSON.stringify(rates)};\n${conversionSource}\n${escSource}\n${budgetHelpersSource}\n${budgetPageSource}\nupdateBudgetUI();`, context);
    const text = value => String(value).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
    return {
        elements,
        note: elements['budget-rate-note'],
        noteText: text(elements['budget-rate-note'].innerHTML),
        split: elements['budget-split-card'].innerHTML,
        splitText: text(elements['budget-split-card'].innerHTML),
        totals: ['budget-total-planned', 'budget-total-paid', 'budget-total-remaining'].map(id => text(elements[id].innerText))
    };
}

// Fenêtre « Dépense » dans un faux DOM, puis « Enregistrer ».
function saveExpense(appData, rates, form) {
    const fields = {
        'bud-edit-id': { value: form.editId ?? '' },
        'bud-name': { value: form.nom },
        'bud-amount': { value: String(form.amount) },
        'bud-currency': { value: form.currency },
        'bud-cat': { value: 'Transport' },
        'bud-methode': { value: '' },
        'bud-paid': { checked: false }
    };
    const context = vm.createContext({
        appData, newItemId: () => 1,
        document: { getElementById: id => fields[id] || null },
        requireEditor: () => true,
        selectedPayeurs: [],
        selectedBeneficiaires: ['Léa', 'Nora'],
        selectedShareParts: { Léa: 1, Nora: 1 },
        saveToLocalStorage() {},
        updateBudgetUI() {},
        closeModal() {}
    });
    vm.runInContext(`let rates = ${JSON.stringify(rates)};\n${conversionSource}\n${budgetHelpersSource}\n${saveBudgetSource}\nsaveBudget();`, context);
    return JSON.parse(JSON.stringify(context.appData.budget));
}

test('sans taux, le résumé dit « Total partiel » et combien de dépenses en $CA ne sont pas comptées', () => {
    const page = renderBudget(montreal(), TAUX_ABSENTS);
    assert.equal(page.note.hidden, false, 'la note doit être visible sous Prévu / Dépensé / Restant');
    assert.equal(page.noteText, 'Total partiel : 3 dépenses en $CA ne sont pas comptées (taux indisponible).');
    // Les totaux restent ceux des dépenses en euros : la note dit qu'ils sont partiels.
    assert.deepEqual(page.totals, ['930,00 €', '780,00 €', '150,00 €']);
});

test('sans taux, aucun remboursement faux : la carte des avances dit « à recalculer »', () => {
    const page = renderBudget(montreal(), TAUX_ABSENTS);
    assert.doesNotMatch(page.splitText, /rembourse /, `aucun virement ne doit être proposé : ${page.splitText}`);
    assert.doesNotMatch(page.splitText, /390,00/, 'l’ancien faux remboursement « Nora rembourse Léa 390,00 € » a disparu');
    assert.doesNotMatch(page.splitText, /équilibrés/, 'les comptes ne sont pas présentés comme équilibrés');
    assert.match(page.splitText, /Remboursements à recalculer : 2 dépenses payées en \$CA ne sont pas converties \(taux indisponible\)\./);
    // Les avances en $CA restent visibles dans leur devise d'origine, sans faux montant converti.
    assert.match(page.splitText, /Léa 780,00 € \+ 32,00 \$CA/);
    assert.match(page.splitText, /Nora 910,00 \$CA/);
});

test('sans taux, la carte reste visible quand toutes les avances sont en $CA', () => {
    const data = montreal();
    data.budget = data.budget.filter(expense => expense.id === 32802);
    const page = renderBudget(data, TAUX_ABSENTS);
    assert.notEqual(page.split, '', 'la carte ne doit pas disparaître sans rien dire');
    assert.match(page.splitText, /Nora 910,00 \$CA/);
    assert.match(page.splitText, /Remboursements à recalculer : 1 dépense payée en \$CA n’est pas convertie \(taux indisponible\)\./);
    assert.equal(page.noteText, 'Total partiel : 1 dépense en $CA n’est pas comptée (taux indisponible).');
});

test('sans taux, une dépense en $CA pas encore payée ne change pas les remboursements', () => {
    const data = montreal();
    data.budget = data.budget.filter(expense => expense.currency === 'EUR' || expense.id === 32804);
    const page = renderBudget(data, TAUX_ABSENTS);
    assert.equal(page.noteText, 'Total partiel : 1 dépense en $CA n’est pas comptée (taux indisponible).');
    assert.match(page.splitText, /Nora rembourse Léa 390,00 €/, 'les remboursements sont justes : ils restent affichés');
    assert.doesNotMatch(page.splitText, /recalculer/);
});

test('sans taux pour deux devises : « en $CA et £GB » et « taux indisponibles »', () => {
    const data = montreal();
    data.budget.push({ id: 32806, nom: 'Escale à Londres', amount: 45, currency: 'GBP', eur: 52.65, categorie: 'Autre', payeurs: ['Nora'], beneficiaires: ['Léa', 'Nora'], methode: '', paid: true });
    const page = renderBudget(data, TAUX_ABSENTS);
    assert.equal(page.noteText, 'Total partiel : 4 dépenses en $CA et £GB ne sont pas comptées (taux indisponibles).');
    assert.match(page.splitText, /Nora 910,00 \$CA \+ 45,00 £GB/);
    assert.match(page.splitText, /3 dépenses payées en \$CA et £GB ne sont pas converties \(taux indisponibles\)/);
});

test('budget affiché en $CA sans taux : ce sont les dépenses en euros qui manquent', () => {
    const data = montreal();
    data.budgetCurrency = 'CAD';
    const page = renderBudget(data, TAUX_ABSENTS);
    assert.equal(page.noteText, 'Total partiel : 2 dépenses en € ne sont pas comptées (taux indisponible).');
    assert.match(page.splitText, /Remboursements à recalculer/);
    assert.doesNotMatch(page.splitText, /rembourse /);
});

test('une devise inconnue est affichée telle quelle, sans HTML injecté', () => {
    const data = montreal();
    data.budget.push({ id: 32807, nom: 'Bizarre', amount: 5, currency: '<img src=x>', eur: 0, categorie: 'Autre', payeurs: ['Nora'], beneficiaires: ['Léa', 'Nora'], methode: '', paid: true });
    const page = renderBudget(data, TAUX_PRESENTS);
    assert.doesNotMatch(page.note.innerHTML, /<img/);
    assert.doesNotMatch(page.split, /<img/);
    assert.match(page.noteText, /1 dépense en &lt;img src=x&gt; n’est pas comptée/);
});

test('avec les taux, tout reste comme avant : pas de note, totaux convertis, remboursement juste', () => {
    const page = renderBudget(montreal(), TAUX_PRESENTS);
    assert.equal(page.note.hidden, true);
    assert.equal(page.note.innerHTML, '');
    assert.deepEqual(page.totals, ['1 600,24 €', '1 388,84 €', '211,40 €']);
    assert.equal(page.splitText, 'Avances payées Léa 800,68 € Nora 588,16 € Nora rembourse Léa 106,26 €');
    assert.match(page.elements['expenses-list'].innerHTML, /≈ 588,16\s€/);
    assert.doesNotMatch(page.elements['expenses-list'].innerHTML, /conversion indisponible/);
});

test('avec les taux et des comptes justes, « Comptes équilibrés » reste affiché', () => {
    const data = montreal();
    data.budget = [{ id: 1, nom: 'Dîner', amount: 60, currency: 'EUR', eur: 60, categorie: 'Nourriture', payeurs: ['Léa', 'Nora'], beneficiaires: ['Léa', 'Nora'], methode: '', paid: true }];
    const page = renderBudget(data, TAUX_PRESENTS);
    assert.equal(page.splitText, 'Avances payées Léa 30,00 € Nora 30,00 € Comptes équilibrés 👌');
    assert.equal(page.note.hidden, true);
});

test('la note du résumé est dans la page, cachée au départ, placée juste après Prévu / Dépensé / Restant', async () => {
    const summaryEnd = html.indexOf('<section class="budget-breakdown"');
    const noteTag = html.match(/<div[^>]*id="budget-rate-note"[^>]*>/)?.[0] || '';
    assert.match(noteTag, /class="budget-rate-note"/);
    assert.match(noteTag, /\shidden(\s|>)/);
    const noteIndex = html.indexOf(noteTag);
    assert.ok(noteIndex > html.indexOf('id="budget-total-remaining"') && noteIndex < summaryEnd, 'la note suit le résumé');
    // Sur téléphone comme sur ordinateur, la page Budget est réordonnée (order) : la note garde sa place.
    assert.doesNotMatch(epure, /\.budget-rate-note\s*\{[^}]*[;{\s]order:/, 'l’ordre vient du HTML (T19)');
    assert.match(epure, /\.budget-rate-note\[hidden\]\s*\{[^}]*display:\s*none/);
    // En mode sombre, l'ancien CSS force la couleur grise de tous les <p> de la page (!important) :
    // les deux notes sont des <div>, pour garder leur couleur d'avertissement lisible.
    const legacy = await readFile(new URL('../css/base.css', import.meta.url), 'utf8');
    assert.match(legacy, /html\[data-color-mode="dark"\] \.content-container :is\(p,/);
    const page = renderBudget(montreal(), TAUX_ABSENTS);
    assert.doesNotMatch(page.split, /<p class="budget-rate-note"/);
    assert.match(page.split, /<div class="budget-rate-note">/);
});

test('sans taux, une nouvelle dépense en $CA est enregistrée avec eur: null, jamais un faux 0', () => {
    const budget = saveExpense(montreal(), TAUX_ABSENTS, { nom: 'Taxi', amount: 25, currency: 'CAD' });
    const taxi = budget.find(expense => expense.nom === 'Taxi');
    assert.equal(taxi.eur, null);
    assert.equal(taxi.amount, 25);
    assert.equal(taxi.currency, 'CAD');
});

test('sans taux, modifier seulement le nom garde la conversion déjà enregistrée', () => {
    const budget = saveExpense(montreal(), TAUX_ABSENTS, { editId: '32802', nom: 'Appartement (Plateau)', amount: 910, currency: 'CAD' });
    const appartement = budget.find(expense => expense.id === 32802);
    assert.equal(appartement.nom, 'Appartement (Plateau)');
    assert.equal(appartement.eur, 609.7);
});

test('sans taux, changer le montant ou la devise enregistre eur: null (conversion inconnue)', () => {
    let budget = saveExpense(montreal(), TAUX_ABSENTS, { editId: '32802', nom: 'Appartement au Plateau · 7 nuits', amount: 950, currency: 'CAD' });
    assert.equal(budget.find(expense => expense.id === 32802).eur, null);
    budget = saveExpense(montreal(), TAUX_ABSENTS, { editId: '32803', nom: 'Carte de transport hebdomadaire', amount: 32, currency: 'GBP' });
    assert.equal(budget.find(expense => expense.id === 32803).eur, null);
    // Un ancien faux 0 (enregistré avant cette correction) n'est pas recopié.
    const data = montreal();
    data.budget[3].eur = 0;
    budget = saveExpense(data, TAUX_ABSENTS, { editId: '32804', nom: 'Billet de hockey', amount: 95, currency: 'CAD' });
    assert.equal(budget.find(expense => expense.id === 32804).eur, null);
});

test('avec les taux, eur est la conversion comme avant ; en euros, eur est le montant', () => {
    let budget = saveExpense(montreal(), TAUX_PRESENTS, { nom: 'Taxi', amount: 25, currency: 'CAD' });
    assert.equal(budget.find(expense => expense.nom === 'Taxi').eur, 25 / 1.5472);
    budget = saveExpense(montreal(), TAUX_PRESENTS, { editId: '32802', nom: 'Appartement', amount: 910, currency: 'CAD' });
    assert.equal(budget.find(expense => expense.id === 32802).eur, 910 / 1.5472);
    budget = saveExpense(montreal(), TAUX_ABSENTS, { nom: 'Musée', amount: 18, currency: 'EUR' });
    assert.equal(budget.find(expense => expense.nom === 'Musée').eur, 18);
});

test('la version en ligne lit toujours le bon montant : amount est un nombre, eur ne sert qu’en secours', () => {
    // Version en ligne (main = 8b1c543) : partout « Number(exp.amount ?? exp.eur) || 0 » et, au chargement,
    // « if (exp.amount === undefined) exp.amount = Number(exp.eur) || 0 ». eur: null n'y est donc jamais lu.
    const budget = saveExpense(montreal(), TAUX_ABSENTS, { nom: 'Taxi', amount: 25, currency: 'CAD' });
    for (const expense of budget) {
        assert.equal(typeof expense.amount, 'number', `${expense.nom} : amount doit être un nombre`);
        assert.equal(Number(expense.amount ?? expense.eur) || 0, expense.amount);
    }
    assert.match(appSource, /if \(exp\.amount === undefined\) exp\.amount = Number\(exp\.eur\) \|\| 0;/);
});

// Reprise après relecture (interface-R6) : sans taux, la carte Budget de l'accueil montrait le même total partiel que
// la page Budget (« 930 € Prévu », « Reste 150 € ») avec une phrase vague : « Certaines devises ne sont pas encore
// converties. ». Elle dit maintenant la même chose que la page Budget, dans une <div> (lisible en mode sombre).
function renderDashboardCard(appData, rates) {
    const body = { id: 'dashboard-budget-body', innerHTML: '' };
    const context = vm.createContext({
        appData,
        document: { getElementById: id => (id === 'dashboard-budget-body' ? body : null) },
        actionAttrs: () => ''
    });
    const cardSource = slice(appSource, '// --- CARTE BUDGET DE L\'ACCUEIL ---', '\n// --- CALENDRIER DE L\'ACCUEIL ---');
    vm.runInContext(`let rates = ${JSON.stringify(rates)};\n${conversionSource}\n${escSource}\n${budgetHelpersSource}\n${budgetPageSource}\n${cardSource}\nrenderDashboardBudgetCard(false);`, Object.assign(context, { convertLimits: () => null, limitRows: () => [], limitAlerts: () => [] }));
    return { html: body.innerHTML, text: String(body.innerHTML).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim() };
}

test('accueil sans taux : la carte Budget dit « Total partiel : 3 dépenses en $CA ne sont pas comptées (taux indisponible). »', () => {
    const card = renderDashboardCard(montreal(), TAUX_ABSENTS);
    assert.match(card.text, /Payé 780 € Reste 150 €/, 'mêmes montants partiels que la page Budget');
    assert.match(card.html, /<div class="dashboard-budget-note">Total partiel : 3 dépenses en \$CA ne sont pas comptées \(taux indisponible\)\.<\/div>/);
    assert.doesNotMatch(card.text, /pas encore converties/);
    // Même phrase que la page Budget.
    assert.match(renderBudget(montreal(), TAUX_ABSENTS).noteText, /^Total partiel : 3 dépenses en \$CA ne sont pas comptées \(taux indisponible\)\.$/);

    // Avec les taux : aucune note, rien ne change.
    const withRates = renderDashboardCard(montreal(), TAUX_PRESENTS);
    assert.doesNotMatch(withRates.html, /dashboard-budget-note|Total partiel/);
});
