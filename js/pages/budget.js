// Page Budget : dépenses, filtres, plafonds, participants, qui doit quoi, export CSV.
// Les calculs sont dans js/appli/calculs-budget.js, les règles des plafonds dans js/plafonds.js.
import { convertCurrency, formatCurrency, populateCurrencySelectors } from '../currency.js?v=312';
import { categoriesOverTotal, cleanLimits, convertLimits, LIMIT_CATEGORIES, limitRows, limitText } from '../plafonds.js?v=312';
import { unpaidNote } from '../bilan.js?v=312';
import { actionAttrs, esc, stripAccents } from '../appli/textes.js?v=312';
import { appData, newItemId } from '../appli/etat.js?v=312';
import { clearFieldError, reportFieldErrors } from '../appli/champs.js?v=312';
import { buildBudgetCsv } from '../appli/exports.js?v=312';
import { addUnconvertedAdvance, allocateBudgetMinorUnits, budgetBreakdownRows, budgetCategoryIcons, budgetCategoryTiles, budgetCurrencySymbol, budgetDonutMarkup, budgetExpenseEur, budgetExpenseMatchesFilters, calculateBudgetSettlements, currencyMinorUnits, describeUnconvertedExpenses, getBudgetBeneficiaries, getBudgetShareWeights, getValidBudgetShare } from '../appli/calculs-budget.js?v=312';
import { closeModal, deleteWithUndo, openModal, renderDashboardSummary, requireEditor, saveToLocalStorage, setEditModalDeleteVisible, syncFilterToggle, updateCountdown } from '../appli/appels.js?v=312';

// --- BUDGET ---
let currentBudgetFilters = { query: '', category: 'all', status: 'all' };

export let budgetResult = null;

export function updateBudgetUI() {
    const list = document.getElementById('expenses-list');
    list.innerHTML = '';
    const baseCurrency = appData.budgetCurrency || 'EUR';
    let total = 0, paid = 0;
    const paidByPerson = {};
    const sharedByPerson = {};
    const converted = []; // montant de chaque dépense dans la devise du séjour, null si taux inconnu (export CSV)
    const minorUnits = currencyMinorUnits(baseCurrency);
    let visibleExpenseCount = 0;
    const totalsByCategory = {};
    // Dépenses qu'on ne sait pas convertir (taux indisponible) : on les compte pour le dire, au lieu
    // d'afficher un total ou un remboursement faux comme s'il était sûr (T3).
    const unconvertedCurrencies = [];
    const unconvertedSplit = { advances: new Map(), currencies: [] };

    let html = '';
    appData.budget.forEach(exp => {
        const amount = Number(exp.amount ?? exp.eur) || 0;
        const currency = exp.currency || 'EUR';
        const convertedAmount = convertCurrency(amount, currency, baseCurrency);
        converted.push(convertedAmount);
        const payeurs = exp.payeurs || [];
        if (convertedAmount !== null) {
            total += convertedAmount;
            const categoryKey = budgetCategoryTiles[exp.categorie] ? exp.categorie : 'Autre';
            totalsByCategory[categoryKey] = (totalsByCategory[categoryKey] || 0) + convertedAmount;
        } else {
            unconvertedCurrencies.push(currency);
            if (exp.paid) addUnconvertedAdvance(exp, amount, currency, unconvertedSplit);
        }
        if (exp.paid && convertedAmount !== null) {
            paid += convertedAmount;
            const knownPayeurs = [...new Set(payeurs.filter(name => appData.budgetPeople.includes(name)))];
            const knownBeneficiaires = getBudgetBeneficiaries(exp, appData.budgetPeople);
            if (knownPayeurs.length && knownBeneficiaires.length) {
                const expenseUnits = Math.round(convertedAmount * minorUnits);
                const payerShares = allocateBudgetMinorUnits(expenseUnits, knownPayeurs);
                const beneficiaryShares = allocateBudgetMinorUnits(expenseUnits, knownBeneficiaires, getBudgetShareWeights(exp, knownBeneficiaires));
                Object.entries(payerShares).forEach(([name, part]) => { paidByPerson[name] = (paidByPerson[name] || 0) + part / minorUnits; });
                Object.entries(beneficiaryShares).forEach(([name, part]) => { sharedByPerson[name] = (sharedByPerson[name] || 0) + part / minorUnits; });
            }
        }
        if (!budgetExpenseMatchesFilters(exp, currentBudgetFilters, appData.budgetPeople)) return;
        visibleExpenseCount++;
        const cat = exp.categorie || 'Autre';
        const icon = budgetCategoryIcons[cat] || budgetCategoryIcons['Autre'];
        const tile = budgetCategoryTiles[cat] || budgetCategoryTiles['Autre'];
        // Une ligne par dépense, façon Wallet : on la touche pour la modifier.
        // La catégorie, qui paie et comment tiennent sur la ligne du dessous ;
        // le montant n'est répété que s'il est converti depuis une autre devise.
        const details = [cat, exp.paid ? 'payé' : 'à payer', payeurs.length ? `par ${payeurs.join(' + ')}` : '', exp.methode || ''].filter(Boolean).join(' · ');
        const convertedNote = convertedAmount === null
            ? 'conversion indisponible'
            : currency !== baseCurrency ? `≈ ${formatCurrency(convertedAmount, baseCurrency)}` : '';
        const amountLabel = !amount && !exp.paid ? 'À chiffrer' : formatCurrency(amount, currency);
        html += `
            <div class="expense-row${exp.paid ? ' is-paid' : ''}">
                <button type="button" class="expense-row-main" ${actionAttrs('openEditBudgetModal', [exp.id])}>
                    <span class="expense-row-icon is-${tile}" aria-hidden="true"><i class="fa-solid ${icon}"></i></span>
                    <span class="expense-row-copy"><strong>${esc(exp.nom)}</strong><small>${esc(details)}</small></span>
                    <span class="expense-row-amount"><strong>${esc(amountLabel)}</strong>${convertedNote ? `<small>${esc(convertedNote)}</small>` : ''}</span>
                    <span class="visually-hidden"> · modifier la dépense</span>
                </button>
                <button type="button" class="expense-paid-pill ${exp.paid ? 'paid' : ''}" ${actionAttrs('toggleBudgetPaid', [exp.id])} aria-pressed="${exp.paid ? 'true' : 'false'}" aria-label="${esc(`${exp.nom || 'Dépense'} : ${exp.paid ? 'payée' : 'à payer'}. Changer le statut`)}"><i class="${exp.paid ? 'fa-solid fa-circle-check' : 'fa-regular fa-circle'}" aria-hidden="true"></i><span>${exp.paid ? 'Payé' : 'À payer'}</span></button>
            </div>
        `;
    });
    list.innerHTML = html;

    if (appData.budget.length === 0) {
        list.innerHTML = `<div class="empty-state"><span class="empty-state-icon"><i class="fa-solid fa-coins"></i></span><h3>Ton budget, à ton rythme</h3><p>Ajoute une dépense dès qu'un prix se précise. Les montants de plusieurs devises seront réunis dans la devise choisie.</p></div>`;
    } else if (visibleExpenseCount === 0) {
        list.innerHTML = `<div class="budget-filter-empty"><i class="fa-solid fa-magnifying-glass" aria-hidden="true"></i><span>Aucune dépense ne correspond à ces critères.</span><button type="button" data-action="resetBudgetFilters">Effacer les filtres</button></div>`;
    }

    syncFilterToggle('budget-filter-toggle', ['category', 'status'].filter(key => currentBudgetFilters[key] !== 'all').length);
    renderBudgetBreakdown(totalsByCategory, total, baseCurrency);
    renderBudgetLimits(totalsByCategory, total, baseCurrency, unconvertedCurrencies);
    const plannedElement = document.getElementById('budget-total-planned');
    if (plannedElement) plannedElement.innerText = formatCurrency(total, baseCurrency);
    document.getElementById('budget-total-paid').innerText = formatCurrency(paid, baseCurrency);
    document.getElementById('budget-total-remaining').innerText = formatCurrency(total - paid, baseCurrency);
    const rateNote = document.getElementById('budget-rate-note');
    if (rateNote) {
        rateNote.hidden = unconvertedCurrencies.length === 0;
        rateNote.innerHTML = rateNote.hidden ? '' : `<i class="fa-solid fa-triangle-exclamation" aria-hidden="true"></i><span>Total partiel : ${esc(describeUnconvertedExpenses(unconvertedCurrencies, 'comptée'))}.</span>`;
    }
    populateCurrencySelectors();
    const settlements = calculateBudgetSettlements(paidByPerson, sharedByPerson, appData.budgetPeople, baseCurrency);
    renderBudgetSplit(paidByPerson, settlements, unconvertedSplit);
    // Les mêmes chiffres servent au bilan du voyage : jamais deux calculs différents.
    budgetResult = { total, paid, baseCurrency, totalsByCategory, settlements, unconvertedCurrencies, unconvertedSplit, paidByPerson, sharedByPerson, converted };
    renderBudgetPeopleManageList();
    renderBudgetPeoplePicker();
    renderDashboardSummary();
}

// --- PLAFONDS (js/plafonds.js) ---
function renderBudgetLimits(totalsByCategory, total, baseCurrency, unconverted) {
    const section = document.getElementById('budget-limits');
    if (!section) return;
    const money = value => formatCurrency(value, baseCurrency);
    const hasLimits = Boolean(appData.budgetLimits);
    const rows = limitRows(convertLimits(appData.budgetLimits, baseCurrency, convertCurrency), total, totalsByCategory);
    const list = rows.map(row => `
        <li class="budget-limit is-${row.state}">
            <div class="budget-limit-top"><span class="budget-limit-name">${esc(row.name || 'Tout le séjour')}</span><span>${esc(money(row.spent))} sur ${esc(money(row.limit))}</span></div>
            <span class="ep-progress budget-limit-bar" role="progressbar" aria-label="${esc(`Plafond, ${row.name || 'tout le séjour'}`)}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.min(row.percent, 100)}" aria-valuetext="${esc(`${row.percent} %, ${limitText(row, money)}`)}"><span style="width:${Math.min(row.percent, 100)}%"></span></span>
            <div class="budget-limit-left">${row.state === 'ok' ? '' : '<i class="fa-solid fa-triangle-exclamation" aria-hidden="true"></i> '}${esc(limitText(row, money))}</div>
        </li>`).join('');
    section.innerHTML = `
        <div class="budget-limits-heading"><h3 id="budget-limits-title">Plafonds</h3><button type="button" class="ep-btn-tonal budget-limits-edit" data-action="openBudgetLimits">${hasLimits ? 'Modifier' : 'Fixer un plafond'}</button></div>
        ${rows.length ? `<ul class="budget-limits-list">${list}</ul>${unconverted.length ? `<div class="budget-limits-empty">Attention : ${esc(describeUnconvertedExpenses(unconverted, 'comptée'))}.</div>` : ''}` : `<div class="budget-limits-empty">${hasLimits ? 'Taux de change indisponible : tes plafonds sont gardés, mais on ne peut pas les comparer pour le moment.' : 'Un montant à ne pas dépasser, pour tout le séjour ou par catégorie. On te prévient quand tu t’en approches.'}</div>`}`;
}

// Devise de la fenêtre : celle de l'affichage, ou celle des plafonds si le taux manque, pour ne jamais les fausser.
let limitsCurrency = 'EUR';

function openBudgetLimits() {
    const baseCurrency = appData.budgetCurrency || 'EUR';
    const converted = convertLimits(appData.budgetLimits, baseCurrency, convertCurrency);
    const limits = converted || appData.budgetLimits || {};
    limitsCurrency = appData.budgetLimits && !converted ? appData.budgetLimits.currency || 'EUR' : baseCurrency;
    document.getElementById('limits-fields').innerHTML = [['', 'Tout le séjour'], ...LIMIT_CATEGORIES.map(name => [name, name])].map(([name, label], index) => `
        <div class="input-group limit-field${index ? '' : ' is-total'}"><label for="limit-${index}">${esc(label)}</label><span class="limit-input"><input type="number" inputmode="decimal" min="0" step="any" id="limit-${index}" data-limit="${esc(name)}" value="${esc((index ? limits.categories?.[name] : limits.total) ?? '')}" placeholder="Aucun" data-action="updateBudgetLimitsNote" data-action-event="input"><span aria-hidden="true">${esc(budgetCurrencySymbol(limitsCurrency))}</span></span></div>`).join('');
    updateBudgetLimitsNote();
    openModal('modal-limits');
}

const budgetLimitInputs = () => [...document.querySelectorAll('#limits-fields input')];

function readBudgetLimits() {
    const value = input => (input.value.trim() === '' ? null : Number(input.value));
    const [total, ...categories] = budgetLimitInputs();
    return { total: value(total), categories: Object.fromEntries(categories.map(input => [input.dataset.limit, value(input)])) };
}

function updateBudgetLimitsNote() {
    const sum = categoriesOverTotal(readBudgetLimits());
    document.getElementById('limits-note').textContent = sum ? `À savoir : tes catégories font ${formatCurrency(sum, limitsCurrency)}, plus que le plafond du séjour.` : '';
}

function saveBudgetLimits() {
    if (!requireEditor()) return;
    if (reportFieldErrors(budgetLimitInputs().map(input => [input, input.validity?.badInput || (input.value.trim() !== '' && !(Number(input.value) > 0)) ? 'Indique un montant au-dessus de 0, ou laisse vide.' : '']))) return;
    const limits = cleanLimits(readBudgetLimits(), limitsCurrency);
    if (limits) appData.budgetLimits = limits;
    else delete appData.budgetLimits;
    saveToLocalStorage();
    updateBudgetUI();
    closeModal('modal-limits');
}

// « Où part le budget » : un anneau et la liste des catégories,
// de la plus grosse à la plus petite (toutes dépenses, filtres ignorés).
function renderBudgetBreakdown(totalsByCategory, total, baseCurrency) {
    const section = document.getElementById('budget-breakdown');
    if (!section) return;
    const rows = budgetBreakdownRows(totalsByCategory, total);
    section.hidden = !(total > 0 && rows.length);
    if (section.hidden) {
        section.innerHTML = '';
        return;
    }
    section.innerHTML = `
        <h3 id="budget-breakdown-title">Où part le budget</h3>
        <div class="budget-breakdown-body">
            ${budgetDonutMarkup(rows, total, baseCurrency)}
            <ul class="budget-breakdown-list">${rows.map(row => `<li><span class="budget-breakdown-dot" style="background:${row.color}" aria-hidden="true"></span><span class="budget-breakdown-name">${esc(row.category)}</span><strong>${esc(formatCurrency(row.value, baseCurrency))}</strong><small>${row.percent} %</small></li>`).join('')}</ul>
        </div>
    `;
}

function updateBudgetFilter(control) {
    const key = control.dataset.budgetFilter;
    if (!['query', 'category', 'status'].includes(key)) return;
    currentBudgetFilters = { ...currentBudgetFilters, [key]: control.value };
    updateBudgetUI();
}

export function clearBudgetFilters() {
    currentBudgetFilters = { query: '', category: 'all', status: 'all' };
    const search = document.getElementById('budget-search');
    const category = document.getElementById('budget-category-filter');
    const status = document.getElementById('budget-status-filter');
    if (search) search.value = '';
    if (category) category.value = 'all';
    if (status) status.value = 'all';
}

function resetBudgetFilters() {
    clearBudgetFilters();
    updateBudgetUI();
}

// --- GESTION DES PRÉNOMS (pour attribuer/répartir les dépenses) ---
function renderBudgetPeopleManageList() {
    const container = document.getElementById('budget-people-list');
    if (!container) return;
    if (appData.budgetPeople.length === 0) {
        container.innerHTML = `<p class="budget-people-empty">Aucun prénom pour l'instant — ajoute-en un ci-dessous.</p>`;
        return;
    }
    container.innerHTML = appData.budgetPeople.map((name, i) => `
        <span class="people-chip">
            ${esc(name)}
            <button type="button" ${actionAttrs('removeBudgetPersonAt', [i])} aria-label="Retirer ${esc(name)}">✕</button>
        </span>
    `).join('');
}

function addBudgetPerson() {
    if (!requireEditor()) return;
    const input = document.getElementById('budget-people-input');
    const name = input.value.trim();
    // Même prénom à une majuscule ou un accent près : c'est la même personne (T82).
    const same = text => stripAccents(text).toLocaleLowerCase('fr-FR');
    const known = appData.budgetPeople.find(person => same(person) === same(name));
    if (reportFieldErrors([[input, !name ? 'Écris un prénom.' : known ? `${known} participe déjà.` : '']])) return;
    appData.budgetPeople.push(name);
    input.value = '';
    saveToLocalStorage();
    updateBudgetUI();
    updateCountdown();
}

// Retirer quelqu'un est immédiat, avec le bandeau « Annuler » (règle « supprimer = immédiat »).
// Ses paiements et ses parts partent avec lui : le bandeau dit combien de dépenses changent,
// et « Annuler » remet le prénom et toutes les dépenses comme avant.
function removeBudgetPersonAt(index) {
    if (!requireEditor()) return;
    const name = appData.budgetPeople[index];
    if (name === undefined) return;
    const touched = appData.budget.filter(exp => (Array.isArray(exp.payeurs) && exp.payeurs.includes(name))
        || (Array.isArray(exp.beneficiaires) && exp.beneficiaires.includes(name))
        || (exp.parts && Object.prototype.hasOwnProperty.call(exp.parts, name))).length;
    const plural = touched > 1 ? 's' : '';
    const message = touched ? `Retiré : ${name} · ${touched} dépense${plural} modifiée${plural}` : `Retiré : ${name}`;
    deleteWithUndo(message, ['budgetPeople', 'budget'], () => {
        appData.budgetPeople.splice(index, 1);
        appData.budget.forEach(exp => {
            if (exp.payeurs) exp.payeurs = exp.payeurs.filter(n => n !== name);
            if (Array.isArray(exp.beneficiaires)) {
                exp.beneficiaires = exp.beneficiaires.filter(n => n !== name);
                if (exp.beneficiaires.length === 0) exp.beneficiaires = appData.budgetPeople.slice();
            }
            if (exp.parts) delete exp.parts[name];
        });
        selectedPayeurs = selectedPayeurs.filter(n => n !== name);
        selectedBeneficiaires = selectedBeneficiaires.filter(n => n !== name);
        delete selectedShareParts[name];
    }, () => {
        updateBudgetUI();
        updateCountdown();
        // La puce qui avait le focus vient d'être redessinée : le focus reste dans « Qui participe ? ».
        document.getElementById('budget-people-list')?.focus({ preventScroll: true });
    });
}

// --- SÉLECTEUR MULTIPLE "PAYÉ PAR" DANS LE FORMULAIRE DE DÉPENSE ---
let selectedPayeurs = [];
let selectedBeneficiaires = [];
let selectedShareParts = {};

function renderBudgetPeoplePicker() {
    const picker = document.getElementById('bud-payeurs-picker');
    const hint = document.getElementById('bud-payeurs-hint');
    const beneficiariesPicker = document.getElementById('bud-beneficiaires-picker');
    const beneficiariesHint = document.getElementById('bud-beneficiaires-hint');
    if (!picker) return;
    hint.style.display = appData.budgetPeople.length === 0 ? 'block' : 'none';
    const splitHint = document.getElementById('bud-split-hint');
    if (splitHint) splitHint.hidden = selectedBeneficiaires.length < 2;
    // aria-pressed et un nom complet (T22) : le lecteur d'écran dit qui est choisi, et pour quoi.
    picker.innerHTML = appData.budgetPeople.map((name, i) => `
            <button type="button" class="payeur-toggle-chip ${selectedPayeurs.includes(name) ? 'selected' : ''}" ${actionAttrs('toggleBudPayeurAt', [i])} aria-pressed="${selectedPayeurs.includes(name)}" aria-label="Payé par ${esc(name)}">${esc(name)}</button>
    `).join('');
    if (beneficiariesPicker) {
        if (beneficiariesHint) beneficiariesHint.style.display = appData.budgetPeople.length === 0 ? 'block' : 'none';
        beneficiariesPicker.innerHTML = appData.budgetPeople.map((name, i) => `
            <div class="budget-beneficiary-option">
                <button type="button" class="payeur-toggle-chip ${selectedBeneficiaires.includes(name) ? 'selected' : ''}" ${actionAttrs('toggleBudBeneficiaryAt', [i])} aria-pressed="${selectedBeneficiaires.includes(name)}" aria-label="Partagé avec ${esc(name)}">${esc(name)}</button>
                ${selectedBeneficiaires.includes(name) && selectedBeneficiaires.length > 1 ? `<label><span>Parts</span><input type="number" inputmode="decimal" id="bud-share-${i}" min="0.01" step="0.01" value="${esc(getValidBudgetShare(selectedShareParts[name]))}" aria-label="Nombre de parts pour ${esc(name)}" ${actionAttrs('updateBudgetShare', [name], { event: 'input', target: true })}></label>` : ''}
            </div>
        `).join('');
    }
}

function toggleBudPayeurAt(index) {
    const name = appData.budgetPeople[index];
    const i = selectedPayeurs.indexOf(name);
    if (i === -1) selectedPayeurs.push(name); else selectedPayeurs.splice(i, 1);
    renderBudgetPeoplePicker();
}

function toggleBudBeneficiaryAt(index) {
    const name = appData.budgetPeople[index];
    const i = selectedBeneficiaires.indexOf(name);
    if (i === -1) {
        selectedBeneficiaires.push(name);
        if (!getValidBudgetShare(selectedShareParts[name])) selectedShareParts[name] = 1;
    }
    else if (selectedBeneficiaires.length > 1) selectedBeneficiaires.splice(i, 1);
    renderBudgetPeoplePicker();
}

function updateBudgetShare(name, input) {
    const share = Number(input.value);
    if (!Number.isFinite(share) || share <= 0) return; // refusé avec un message à l'enregistrement (T83)
    selectedShareParts[name] = share;
    clearFieldError(input);
}

// Répartit les dépenses réglées entre tous les participants et simplifie
// les remboursements en un nombre réduit de virements.
// Avances qu'on ne sait pas convertir (unconverted, voir addUnconvertedAdvance) : elles restent
// affichées dans leur devise d'origine, et les remboursements sont « à recalculer » au lieu
// d'un faux virement (T3).
function renderBudgetSplit(paidByPerson, settlements, unconverted = { advances: new Map(), currencies: [] }) {
    const card = document.getElementById('budget-split-card');
    const names = [...new Set([...Object.keys(paidByPerson), ...unconverted.advances.keys()])];
    const currency = appData.budgetCurrency || 'EUR';
    if (names.length === 0) {
        card.innerHTML = '';
        return;
    }

    const rowsHtml = names.map(name => {
        const amounts = Object.prototype.hasOwnProperty.call(paidByPerson, name) ? [formatCurrency(paidByPerson[name], currency)] : [];
        unconverted.advances.get(name)?.forEach((amount, code) => amounts.push(formatCurrency(amount, code)));
        return `<div class="budget-advance-row">
            <span>${esc(name)}</span>
            <strong>${esc(amounts.join(' + '))}</strong>
        </div>`;
    }).join('');

    const transferHtml = settlements.length
        ? settlements.map(settlement => `<div class="budget-settlement-row"><span>${esc(settlement.from)} rembourse ${esc(settlement.to)}</span><strong>${formatCurrency(settlement.amount, currency)}</strong></div>`).join('')
        : `<div class="budget-settlement-balanced">Comptes équilibrés 👌</div>`;
    const settlementHtml = unconverted.currencies.length
        ? `<div class="budget-rate-note"><i class="fa-solid fa-triangle-exclamation" aria-hidden="true"></i><span>Remboursements à recalculer : ${esc(describeUnconvertedExpenses(unconverted.currencies, 'convertie', 'payée'))}.</span></div>`
        : `<div class="budget-settlement-list" role="group" aria-label="Remboursements entre participants">${transferHtml}</div>`;

    card.innerHTML = `
        <div class="card budget-split">
            <div class="section-title">Avances payées</div>
            ${rowsHtml}
            ${settlementHtml}
        </div>
    `;
}

export function openAddBudgetModal() {
    document.getElementById('budget-modal-title').innerText = "Ajouter une dépense";
    setEditModalDeleteVisible('budget', false);
    document.getElementById('bud-edit-id').value = '';
    document.getElementById('bud-name').value = '';
    document.getElementById('bud-amount').value = '';
    document.getElementById('bud-currency').value = appData.budgetCurrency || 'EUR';
    document.getElementById('bud-cat').value = 'Autre';
    selectedPayeurs = [];
    selectedBeneficiaires = appData.budgetPeople.slice();
    selectedShareParts = Object.fromEntries(selectedBeneficiaires.map(name => [name, 1]));
    renderBudgetPeoplePicker();
    document.getElementById('bud-methode').value = '';
    document.getElementById('bud-paid').checked = false;
    openModal('modal-budget');
}

function openEditBudgetModal(id) {
    const exp = appData.budget.find(e => e.id === id);
    if (!exp) return;
    document.getElementById('budget-modal-title').innerText = "Modifier la dépense";
    setEditModalDeleteVisible('budget', true);
    document.getElementById('bud-edit-id').value = exp.id;
    document.getElementById('bud-name').value = exp.nom || '';
    document.getElementById('bud-amount').value = exp.amount ?? exp.eur;
    document.getElementById('bud-currency').value = exp.currency || 'EUR';
    document.getElementById('bud-cat').value = exp.categorie || 'Autre';
    selectedPayeurs = (exp.payeurs || []).slice();
    selectedBeneficiaires = getBudgetBeneficiaries(exp, appData.budgetPeople);
    selectedShareParts = getBudgetShareWeights(exp, selectedBeneficiaires);
    renderBudgetPeoplePicker();
    document.getElementById('bud-methode').value = exp.methode || '';
    document.getElementById('bud-paid').checked = !!exp.paid;
    openModal('modal-budget');
}

function toggleBudgetPaid(id) {
    if (!requireEditor()) return;
    const exp = appData.budget.find(e => e.id === id);
    if (!exp) return;
    exp.paid = !exp.paid;
    saveToLocalStorage();
    updateBudgetUI();
}

function saveBudget() {
    if (!requireEditor()) return;
    const editId = document.getElementById('bud-edit-id').value;
    const nom = document.getElementById('bud-name').value.trim();
    const amount = parseFloat(document.getElementById('bud-amount').value);
    const currency = document.getElementById('bud-currency').value || 'EUR';
    const categorie = document.getElementById('bud-cat').value;
    const payeurs = selectedPayeurs.slice();
    const beneficiaires = selectedBeneficiaires.slice();
    const parts = getBudgetShareWeights({ parts: selectedShareParts }, beneficiaires);
    const methode = document.getElementById('bud-methode').value;
    const paid = document.getElementById('bud-paid').checked;
    if (!nom || isNaN(amount) || amount < 0) {
        reportFieldErrors([
            [document.getElementById('bud-name'), nom ? '' : 'Indique le nom de la dépense.'],
            [document.getElementById('bud-amount'), isNaN(amount) ? 'Indique un montant.' : amount < 0 ? 'Le montant ne peut pas être négatif.' : '']
        ]);
        return;
    }
    // Une part vide ou à 0 était enregistrée à 1 sans le dire (T83).
    const shareInputs = [...(document.getElementById('bud-beneficiaires-picker')?.querySelectorAll?.('input') || [])];
    if (shareInputs.length && reportFieldErrors(shareInputs.map(input => [input, Number(input.value) > 0 ? '' : 'Indique une part au-dessus de 0, ou retire cette personne du partage.']))) return;

    if (editId) {
        const exp = appData.budget.find(e => e.id === parseInt(editId));
        if (exp) {
            const eur = budgetExpenseEur(amount, currency, exp);
            exp.nom = nom;
            exp.amount = amount;
            exp.currency = currency;
            exp.eur = eur;
            exp.categorie = categorie;
            exp.payeurs = payeurs;
            exp.beneficiaires = beneficiaires;
            exp.parts = parts;
            exp.methode = methode;
            exp.paid = paid;
        }
    } else {
        appData.budget.push({ id: newItemId(), nom, amount, currency, eur: budgetExpenseEur(amount, currency), categorie, payeurs, beneficiaires, parts, methode, paid });
    }
    saveToLocalStorage();
    updateBudgetUI();

    document.getElementById('bud-edit-id').value = '';
    document.getElementById('bud-name').value = '';
    document.getElementById('bud-amount').value = '';
    closeModal('modal-budget');
}

function handleBudgetPersonEnter(event) {
    if (event.key === 'Enter') {
        event.preventDefault();
        addBudgetPerson();
    } else clearFieldError(event.target);
}

// Mêmes chiffres que la page Budget. Appelé aussi depuis le bilan du voyage, avec sa propre ligne d'état.
export function budgetExportSummary() {
    if (!budgetResult) updateBudgetUI();
    const { baseCurrency, unconvertedCurrencies, unconvertedSplit } = budgetResult;
    return {
        ...budgetResult,
        minorUnits: currencyMinorUnits(baseCurrency),
        partialNote: unconvertedCurrencies.length ? describeUnconvertedExpenses(unconvertedCurrencies, 'comptée') : '',
        splitNote: unconvertedSplit.currencies.length ? describeUnconvertedExpenses(unconvertedSplit.currencies, 'convertie', 'payée') : '',
        unpaidNote: unpaidNote(appData.budget.filter(expense => !expense.paid).length),
        isForeign: appData.budget.some(expense => (expense.currency || 'EUR') !== baseCurrency)
    };
}

function exportBudgetCsv(statusId = 'budget-export-status') {
    const status = document.getElementById(statusId);
    if (!appData.budget.length) {
        if (status) status.textContent = 'Ajoute une dépense pour créer un fichier CSV.';
        return;
    }
    try {
        const blob = new Blob([buildBudgetCsv(appData.budget, appData.budgetPeople, budgetExportSummary())], { type: 'text/csv;charset=utf-8' });
        const objectUrl = URL.createObjectURL(blob);
        const link = document.createElement('a');
        const safeTitle = String(appData.tripTitle || 'sejour').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
            .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'sejour';
        link.href = objectUrl;
        link.download = `${safeTitle}-budget.csv`;
        document.body.appendChild(link);
        link.click();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
        if (status) status.textContent = `Bilan exporté : ${appData.budget.length} dépense${appData.budget.length > 1 ? 's' : ''}, totaux et remboursements.`;
    } catch {
        if (status) status.textContent = 'Le téléchargement a échoué. Réessaie depuis un autre navigateur.';
    }
}

// Boutons et champs de cette page (data-action), ajoutés à la liste ACTIONS d'app.js.
export const BUDGET_ACTIONS = {
    openBudgetLimits,
    updateBudgetLimitsNote,
    saveBudgetLimits,
    addBudgetPerson,
    handleBudgetPersonEnter,
    updateBudgetUI,
    removeBudgetPersonAt,
    toggleBudPayeurAt,
    toggleBudBeneficiaryAt,
    updateBudgetShare,
    updateBudgetFilter,
    resetBudgetFilters,
    openAddBudgetModal,
    openEditBudgetModal,
    toggleBudgetPaid,
    saveBudget,
    exportBudgetCsv
};
