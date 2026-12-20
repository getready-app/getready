// Plafonds du budget : un pour tout le séjour, un par catégorie, tous facultatifs. Seulement les calculs ; js/app.js affiche.
// Enregistrés dans le séjour : budgetLimits = { currency, total, categories: { Nourriture: 300 } }. Absent : aucun plafond.
export const LIMIT_CATEGORIES = ['Transport', 'Hébergement', 'Activités & Billets', 'Nourriture', 'Shopping', 'Autre'];
const NEAR = 0.8; // à partir de 80 %, on prévient

const cents = value => Math.round(value * 100) / 100 + 0; // + 0 : jamais « -0 »
const isLimit = value => Number.isFinite(value) && value > 0;

// values : { total, categories } en nombres, ou null quand c'est vide. Rend null s'il n'y a aucun plafond.
export function cleanLimits({ total, categories }, currency) {
    const kept = Object.fromEntries(LIMIT_CATEGORIES.filter(name => isLimit(categories?.[name])).map(name => [name, cents(categories[name])]));
    if (!isLimit(total) && !Object.keys(kept).length) return null;
    return { currency, ...(isLimit(total) ? { total: cents(total) } : {}), ...(Object.keys(kept).length ? { categories: kept } : {}) };
}

// Plafonds dans une autre devise. null : taux indisponible, ou aucun plafond.
export function convertLimits(limits, currency, convert) {
    const values = cleanLimits(limits || {}, limits?.currency || 'EUR');
    if (!values) return null;
    let isKnown = true;
    const change = amount => {
        const converted = amount === undefined ? null : convert(amount, values.currency, currency);
        if (amount !== undefined && !Number.isFinite(converted)) isKnown = false;
        return converted;
    };
    const total = change(values.total);
    const categories = Object.fromEntries(Object.entries(values.categories || {}).map(([name, amount]) => [name, change(amount)]));
    return isKnown ? cleanLimits({ total, categories }, currency) : null;
}

function limitRow(name, spent, limit) {
    const left = cents(limit - spent);
    const state = left < 0 ? 'over' : spent >= limit * NEAR ? 'near' : 'ok';
    // Jamais « 100 % » tant qu'il reste quelque chose, jamais « 100 % » quand c'est dépassé.
    const percent = left < 0 ? Math.max(101, Math.round(spent / limit * 100)) : left === 0 ? 100 : Math.min(99, Math.floor(spent / limit * 100));
    return { name, spent: cents(spent), limit, left, state, percent };
}

// limits : déjà dans la devise des dépenses. La ligne du séjour entier vient en premier, name: ''.
export function limitRows(limits, total, totalsByCategory) {
    if (!limits) return [];
    return [
        ...(limits.total ? [limitRow('', total, limits.total)] : []),
        ...LIMIT_CATEGORIES.filter(name => limits.categories?.[name]).map(name => limitRow(name, totalsByCategory[name] || 0, limits.categories[name]))
    ];
}

// Ce qu'il faut signaler : dépassé d'abord, puis bientôt atteint.
export const limitAlerts = rows => [...rows.filter(row => row.state === 'over'), ...rows.filter(row => row.state === 'near')];

export function limitText(row, money) {
    if (row.state === 'over') return `dépassé de ${money(-row.left)}`;
    return row.left === 0 ? 'plafond atteint' : `reste ${money(row.left)}`;
}
export const alertText = (row, money) => `${row.name || 'Tout le séjour'} : ${limitText(row, money)}`;

// Les catégories demandent plus que le séjour entier : permis, mais dit. 0 : rien à signaler.
export function categoriesOverTotal({ total, categories }) {
    const sum = cents(Object.values(categories || {}).filter(isLimit).reduce((all, value) => all + value, 0));
    return isLimit(total) && sum > total ? sum : 0;
}
