// Budget : parts de chacun, remboursements, catégories. Uniquement des calculs, aucune page.
import { convertCurrency, formatCurrency } from '../currency.js?v=309';
import { esc } from './textes.js?v=309';
import { appData } from './etat.js?v=309';

// Couleurs de l'anneau : famille violet / bleu de l'identité GetReady.
export const BUDGET_CHART_COLORS = {
    'Hébergement': '#6352E0',
    'Transport': '#3F6CE0',
    'Activités & Billets': '#9B7CF2',
    'Nourriture': '#6FA0F2',
    'Shopping': '#C3B5FA',
    'Autre': '#B7C2D9'
};

// Catégories triées de la plus grosse à la plus petite, avec couleur et part.
export function budgetBreakdownRows(totalsByCategory, total) {
    return Object.entries(totalsByCategory)
        .filter(([, value]) => value > 0)
        .sort((a, b) => b[1] - a[1])
        .map(([category, value]) => ({ category, value, color: BUDGET_CHART_COLORS[category] || BUDGET_CHART_COLORS.Autre, percent: total > 0 ? Math.round((value / total) * 100) : 0 }));
}

// Anneau : un arc par catégorie, de la plus grosse à la plus petite, en
// partant du haut ; un petit espace sépare les arcs. Total prévu au centre.
// Partagé par la page Budget et la carte Budget de l'accueil.
export function budgetDonutMarkup(rows, total, baseCurrency, format = formatCurrency) {
    const summary = rows.map(row => `${row.category} ${row.percent} %`).join(', ');
    const radius = 48;
    const circumference = 2 * Math.PI * radius;
    const gap = rows.length > 1 ? 2 : 0;
    let offset = 0;
    const arcs = rows.map(row => {
        const length = Math.max(row.value / total * circumference - gap, 1.5);
        const arc = `<circle cx="60" cy="60" r="${radius}" fill="none" stroke="${row.color}" stroke-width="16" stroke-dasharray="${length.toFixed(2)} ${(circumference - length).toFixed(2)}" stroke-dashoffset="${(-offset).toFixed(2)}"></circle>`;
        offset += row.value / total * circumference;
        return arc;
    }).join('');
    return `<div class="budget-donut" role="img" aria-label="${esc(`Répartition du budget : ${summary}`)}">
                <svg viewBox="0 0 120 120" aria-hidden="true"><g transform="rotate(-90 60 60)"><circle cx="60" cy="60" r="${radius}" fill="none" class="budget-donut-track" stroke-width="16"></circle>${arcs}</g></svg>
                <span class="budget-donut-center" aria-hidden="true"><strong>${esc(format(total, baseCurrency))}</strong><small>Prévu</small></span>
            </div>`;
}

export function budgetExpenseMatchesFilters(expense, filters, people) {
    if (filters.category !== 'all' && (expense.categorie || 'Autre') !== filters.category) return false;
    if (filters.status === 'paid' && !expense.paid) return false;
    if (filters.status === 'unpaid' && expense.paid) return false;
    const beneficiaries = Array.isArray(expense.beneficiaires) ? expense.beneficiaires : people;
    const payers = Array.isArray(expense.payeurs) ? expense.payeurs : [];
    const text = [expense.nom, expense.categorie, ...payers, ...beneficiaries]
        .filter(Boolean).join(' ').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    const query = String(filters.query || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase();
    return !query || text.includes(query);
}

export function currencyMinorUnits(currency) {
    try {
        return 10 ** new Intl.NumberFormat('fr-FR', { style: 'currency', currency }).resolvedOptions().maximumFractionDigits;
    } catch { return 100; }
}

export function getBudgetBeneficiaries(expense, participants) {
    const beneficiaries = Array.isArray(expense.beneficiaires) ? expense.beneficiaires : participants;
    return [...new Set(beneficiaries.filter(name => participants.includes(name)))];
}

export function getValidBudgetShare(value) {
    const share = Number(value);
    return Number.isFinite(share) && share > 0 ? share : 1;
}

export function getBudgetShareWeights(expense, beneficiaries) {
    return Object.fromEntries(beneficiaries.map(name => [name, getValidBudgetShare(expense.parts?.[name])]));
}

export function allocateBudgetMinorUnits(totalUnits, people, weights = {}) {
    if (!people.length) return {};
    const validWeights = people.map(name => getValidBudgetShare(weights[name]));
    const totalWeight = validWeights.reduce((sum, weight) => sum + weight, 0);
    const exactParts = validWeights.map(weight => totalUnits * weight / totalWeight);
    const allocated = exactParts.map(Math.floor);
    let remainder = totalUnits - allocated.reduce((sum, part) => sum + part, 0);
    const remainderOrder = exactParts.map((amount, index) => ({ index, remainder: amount - allocated[index] }))
        .sort((a, b) => b.remainder - a.remainder || a.index - b.index);
    for (let index = 0; index < remainder; index++) allocated[remainderOrder[index].index]++;
    return Object.fromEntries(people.map((name, index) => [name, allocated[index]]));
}

export function calculateBudgetSettlements(paidByPerson, sharedByPerson, people, currency) {
    const participants = [...new Set(people)];
    if (participants.length < 2) return [];

    const minorUnits = currencyMinorUnits(currency);
    const cents = amount => Math.round((Number(amount) || 0) * minorUnits);
    const balances = participants.map(name => ({
        name,
        amount: cents(paidByPerson[name]) - cents(sharedByPerson[name])
    }));
    const debtors = balances.filter(person => person.amount < 0).map(person => ({ ...person, amount: -person.amount }));
    const creditors = balances.filter(person => person.amount > 0).map(person => ({ ...person }));
    const settlements = [];
    let debtorIndex = 0;
    let creditorIndex = 0;

    while (debtorIndex < debtors.length && creditorIndex < creditors.length) {
        const amount = Math.min(debtors[debtorIndex].amount, creditors[creditorIndex].amount);
        if (amount > 0) settlements.push({ from: debtors[debtorIndex].name, to: creditors[creditorIndex].name, amount: amount / minorUnits });
        debtors[debtorIndex].amount -= amount;
        creditors[creditorIndex].amount -= amount;
        if (debtors[debtorIndex].amount === 0) debtorIndex++;
        if (creditors[creditorIndex].amount === 0) creditorIndex++;
    }

    return settlements;
}

// Dépense payée dans une devise qu'on ne sait pas convertir : si elle compte dans les remboursements
// (payeurs et bénéficiaires connus), on note sa devise et la part avancée par chaque payeur, dans la
// devise d'origine. Map plutôt qu'objet : un prénom ne peut pas toucher au prototype.
export function addUnconvertedAdvance(expense, amount, currency, split) {
    const people = appData.budgetPeople;
    const payers = [...new Set((expense.payeurs || []).filter(name => people.includes(name)))];
    if (!payers.length || !getBudgetBeneficiaries(expense, people).length) return;
    split.currencies.push(currency);
    const units = currencyMinorUnits(currency);
    Object.entries(allocateBudgetMinorUnits(Math.round(amount * units), payers)).forEach(([name, part]) => {
        if (!split.advances.has(name)) split.advances.set(name, new Map());
        const byCurrency = split.advances.get(name);
        byCurrency.set(currency, (byCurrency.get(currency) || 0) + part / units);
    });
}

// « 3 dépenses en $CA ne sont pas comptées (taux indisponible) », « 2 dépenses payées en $CA… ».
// currencies : une devise par dépense ; qualifier : mot accordé ajouté après « dépense » (facultatif).
export function describeUnconvertedExpenses(currencies, participle, qualifier = '') {
    const count = currencies.length;
    const plural = count > 1 ? 's' : '';
    const symbols = [...new Set([...new Set(currencies)].map(budgetCurrencySymbol))];
    const list = symbols.length > 1 ? `${symbols.slice(0, -1).join(', ')} et ${symbols[symbols.length - 1]}` : symbols[0];
    const verb = count > 1 ? `ne sont pas ${participle}s` : `n’est pas ${participle}`;
    return `${count} dépense${plural}${qualifier ? ` ${qualifier}${plural}` : ''} en ${list} ${verb} (taux indisponible${symbols.length > 1 ? 's' : ''})`;
}

// Symbole d'une devise comme on l'écrit en français ($CA, £GB, €) ; le code tel quel si la devise est inconnue.
export function budgetCurrencySymbol(code) {
    try {
        return new Intl.NumberFormat('fr-FR', { style: 'currency', currency: code }).formatToParts(0).find(part => part.type === 'currency')?.value || String(code);
    } catch {
        return String(code);
    }
}

// Valeur « eur » enregistrée avec une dépense. L'affichage ne s'en sert pas : il reconvertit « amount »
// avec les taux du moment, donc tout redevient juste dès que les taux reviennent. Seules des données
// très anciennes, sans « amount », la lisent (version en ligne : « exp.amount ?? exp.eur »).
// Sans taux : la conversion déjà enregistrée est gardée si le montant et la devise n'ont pas changé ;
// sinon null (inconnu), plus jamais un faux 0 (T3).
export function budgetExpenseEur(amount, currency, previous) {
    const converted = convertCurrency(amount, currency, 'EUR');
    if (converted !== null) return converted;
    const unchanged = Boolean(previous) && previous.amount === amount && previous.currency === currency;
    return unchanged && Number.isFinite(previous.eur) && (previous.eur !== 0 || amount === 0) ? previous.eur : null;
}

export const budgetCategoryTiles = {
    'Transport': 'blue',
    'Hébergement': 'lavender',
    'Activités & Billets': 'teal',
    'Nourriture': 'coral',
    'Shopping': 'yellow',
    'Autre': 'gray'
};

export const budgetCategoryIcons = {
    'Transport': 'fa-train',
    'Hébergement': 'fa-bed',
    'Activités & Billets': 'fa-ticket',
    'Nourriture': 'fa-utensils',
    'Shopping': 'fa-bag-shopping',
    'Autre': 'fa-circle-dot'
};
