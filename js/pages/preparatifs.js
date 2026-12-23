// Page Préparatifs : liste du séjour et de chaque étape, filtres, cases à cocher, idées pour compléter la liste.
// Les idées proposées sont calculées dans js/idees-preparatifs.js.
import { parsePosition } from '../carte.js?v=314';
import { isFarFromFrance, isOutsideEurope, tripIdeas, tripWeather } from '../idees-preparatifs.js?v=314';
import { actionAttrs, esc, stripAccents } from '../appli/textes.js?v=314';
import { appData, newItemId } from '../appli/etat.js?v=314';
import { dateToPickerValue, parsePickerDate } from '../appli/dates.js?v=314';
import { reportFieldErrors } from '../appli/champs.js?v=314';
import { extractLatLng, findCityCoords } from '../appli/liens-cartes.js?v=314';
import { addWithUndo, closeModal, deletedLabel, deleteWithUndo, openModal, renderDashboardSummary, requireEditor, saveToLocalStorage } from '../appli/appels.js?v=314';

// --- CHECKLIST ---
export let currentChecklistScope = 'voyage'; // 'voyage' or a programme id number
let currentChecklistFilter = 'all';
let currentChecklistSearch = '';
export const collapsedChecklistCategories = new Set();

// Liste à montrer au prochain affichage : tout le séjour ou une étape, sans recherche.
export function showChecklist(scope = 'voyage', filter = 'all') {
    currentChecklistScope = scope;
    currentChecklistFilter = filter;
    currentChecklistSearch = '';
}

export function renderChecklist() {
    const container = document.getElementById('checklist-categories');
    if (!container) return;
    container.innerHTML = '';

    if (currentChecklistScope === 'voyage') {
        renderGeneralChecklist(container);
    } else {
        renderDayChecklist(container, currentChecklistScope);
    }
    updateTripIdeasButton();
    updateChecklistProgress();
    updateChecklistSelectorState();
    renderDashboardSummary();
}

function checklistItemsForCurrentScope() {
    if (currentChecklistScope === 'voyage') return appData.checklist || [];
    return (appData.checklistsJour?.[currentChecklistScope] || []);
}

function checklistItemMatches(item) {
    const matchesFilter = currentChecklistFilter === 'all' ||
        (currentChecklistFilter === 'todo' && !item.checked) ||
        (currentChecklistFilter === 'done' && item.checked);
    const query = stripAccents(currentChecklistSearch).trim().toLowerCase();
    const searchable = stripAccents(`${item.texte || ''} ${item.categorie || ''}`).toLowerCase();
    return matchesFilter && (!query || searchable.includes(query));
}

function updateChecklistProgress() {
    const items = checklistItemsForCurrentScope();
    const completed = items.filter(item => item.checked).length;
    const remaining = items.length - completed;
    const percentage = items.length ? Math.round((completed / items.length) * 100) : 0;
    const progress = document.getElementById('checklist-progress');
    const percent = document.getElementById('checklist-progress-percent');
    const bar = document.getElementById('checklist-progress-bar');
    const track = document.getElementById('checklist-progress-track');
    const caption = document.getElementById('checklist-progress-caption');
    const plural = items.length > 1 ? 's' : '';
    const checkedText = `${completed} sur ${items.length} préparatif${plural} terminé${plural}`;

    if (progress) progress.textContent = checkedText;
    if (percent) percent.textContent = `${percentage} %`;
    if (bar) bar.style.width = `${percentage}%`;
    if (track) track.setAttribute('aria-valuenow', String(percentage));
    if (caption) {
        caption.textContent = !items.length ? 'Ajoute un premier préparatif.' : remaining === 0 ? 'Tout est prêt pour le départ ! 🎉' : `Encore ${remaining} préparatif${remaining > 1 ? 's' : ''} à cocher`;
    }

    const counts = {
        all: items.length,
        todo: remaining,
        done: completed
    };
    document.querySelectorAll('[data-filter]').forEach(button => {
        const filter = button.dataset.filter;
        const selected = filter === currentChecklistFilter;
        button.classList.toggle('is-active', selected);
        button.setAttribute('aria-pressed', String(selected));
        const count = button.querySelector('b');
        if (count) count.textContent = counts[filter] ?? 0;
    });

    const search = document.getElementById('checklist-search');
    if (search && search.value !== currentChecklistSearch) search.value = currentChecklistSearch;
}

function checklistCategoryIcon(category) {
    const value = stripAccents(String(category || '')).toLowerCase();
    if (/papier|reserv|administr|billet/.test(value)) return 'fa-passport';
    if (/bagage|vetement|sac|chauss/.test(value)) return 'fa-suitcase-rolling';
    if (/sante|bien-etre|medic|pharm/.test(value)) return 'fa-heart-pulse';
    if (/transport|trajet|vol/.test(value)) return 'fa-plane';
    if (/electron|tech|chargeur|numer/.test(value)) return 'fa-plug';
    if (/plaisir|loisir|sortie/.test(value)) return 'fa-wand-magic-sparkles';
    return 'fa-list-check';
}

// Anciennes catégories proches d'une nouvelle : une seule carte à l'écran ; la valeur enregistrée ne change pas (T78).
const CHECKLIST_CATEGORY_GROUPS = {
    ADMINISTRATIF: 'PAPIERS & RÉSERVATIONS', PAPIERS: 'PAPIERS & RÉSERVATIONS',
    VÊTEMENTS: 'BAGAGES & VÊTEMENTS', BAGAGES: 'BAGAGES & VÊTEMENTS', SANTÉ: 'SANTÉ & BIEN-ÊTRE', TRANSPORT: 'TRANSPORTS'
};
export function checklistCategoryGroup(category) {
    const name = String(category || 'AUTRE').trim();
    const key = name.toLocaleUpperCase('fr-FR');
    return CHECKLIST_CATEGORY_GROUPS[key] || (['AUTRE', 'PAPIERS & RÉSERVATIONS', 'BAGAGES & VÊTEMENTS', 'SANTÉ & BIEN-ÊTRE', 'TRANSPORTS', 'ÉLECTRONIQUE', 'PETITS PLAISIRS'].includes(key) ? key : name);
}

export function checklistCategoryLabel(category) {
    const label = String(category || 'Autre').trim().toLocaleLowerCase('fr-FR');
    return label ? label[0].toLocaleUpperCase('fr-FR') + label.slice(1) : 'Autre';
}

function checklistTaskHtml(item, dayScope = false, programmeId = null) {
    const toggleAction = dayScope ? 'toggleCheckJour' : 'toggleCheck';
    const toggleArgs = dayScope ? [programmeId, item.id] : [item.id];
    const deleteAction = dayScope ? 'deleteItemJour' : 'deleteItem';
    const deleteArgs = dayScope ? [programmeId, item.id] : ['checklist', item.id];
    return `<div class="checklist-item prep-task${item.checked ? ' checked' : ''}" data-checklist-item-id="${esc(item.id)}">
        <label class="checklist-main"><input type="checkbox" class="checkbox-round" ${item.checked ? 'checked' : ''} aria-label="${esc(item.texte)}" ${actionAttrs(toggleAction, toggleArgs, { event: 'change' })}><span class="checklist-label">${esc(item.texte)}</span></label>
        <button type="button" class="prep-task-delete" ${actionAttrs(deleteAction, deleteArgs)} aria-label="Supprimer : ${esc(item.texte)}"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button>
    </div>`;
}

function checklistEmptyState(container, message, description = 'Essaie un autre mot-clé ou affiche toute ta liste.', action = 'resetChecklistFilters', actionArgs = []) {
    container.innerHTML = `<div class="prep-empty-state"><span class="prep-empty-icon"><i class="fa-solid ${action === 'openModal' ? 'fa-list-check' : 'fa-magnifying-glass'}" aria-hidden="true"></i></span><h2>${esc(message)}</h2><p>${esc(description)}</p><button type="button" data-action="${esc(action)}" data-action-args="${esc(JSON.stringify(actionArgs))}">${action === 'openModal' ? 'Ajouter un préparatif' : 'Tout afficher'}</button></div>`;
}

function renderGeneralChecklist(container) {
    const categories = new Map();
    (appData.checklist || []).forEach(item => {
        const category = checklistCategoryGroup(item.categorie);
        if (!categories.has(category)) categories.set(category, []);
        categories.get(category).push(item);
    });
    const visibleGroups = [...categories.entries()].map(([category, allItems]) => ({
        category,
        allItems,
        items: allItems.filter(checklistItemMatches)
    })).filter(group => group.items.length);

    if (!visibleGroups.length) {
        if (appData.checklist.length) checklistEmptyState(container, 'Aucun résultat dans cette liste');
        else checklistEmptyState(container, 'Ta liste est encore vide', 'Ajoute les premiers préparatifs à ne pas oublier avant le départ.', 'openModal', ['modal-checklist']);
        return;
    }

    container.innerHTML = visibleGroups.map(({ category, allItems, items }) => {
        const completed = allItems.filter(item => item.checked).length;
        const percentage = allItems.length ? Math.round((completed / allItems.length) * 100) : 0;
        const key = `voyage:${category}`;
        const collapsed = collapsedChecklistCategories.has(key);
        return `<section class="prep-category${collapsed ? ' is-collapsed' : ''}" data-category-label="${esc(category)}">
            <button type="button" class="prep-category-heading" data-category-label="${esc(category)}" data-action="toggleChecklistCategory" data-action-args='${esc(JSON.stringify([category]))}' data-action-target aria-expanded="${!collapsed}">
                <span class="prep-category-icon"><i class="fa-solid ${checklistCategoryIcon(category)}" aria-hidden="true"></i></span>
                <span class="prep-category-name"><strong>${esc(checklistCategoryLabel(category))}</strong><small>${completed} / ${allItems.length} terminés</small></span>
                <span class="prep-category-meter"><span><i style="width:${percentage}%"></i></span><b>${percentage} %</b></span>
                <i class="fa-solid fa-chevron-down prep-category-chevron" aria-hidden="true"></i>
            </button>
            <div class="prep-category-items" ${collapsed ? 'hidden' : ''}>${items.map(item => checklistTaskHtml(item)).join('')}
                <label class="prep-inline-add"><i class="fa-solid fa-plus" aria-hidden="true"></i><input type="text" class="prep-inline-input" placeholder="Ajouter un préparatif" enterkeyhint="done" aria-label="${esc(`Nouveau préparatif dans ${checklistCategoryLabel(category)}`)}" data-category="${esc(category)}" data-action="addChecklistInline" data-action-event="change" data-action-target></label>
            </div>
        </section>`;
    }).join('');
}

function renderDayChecklist(container, progId) {
    if (!appData.checklistsJour) appData.checklistsJour = {};
    if (!appData.checklistsJour[progId]) appData.checklistsJour[progId] = [];
    const items = appData.checklistsJour[progId];
    const prog = appData.programme.find(p => p.id === progId);
    const visibleItems = items.filter(checklistItemMatches);
    if (items.length && !visibleItems.length) checklistEmptyState(container, 'Aucun résultat dans cette liste');
    else if (!items.length) container.innerHTML = `<div class="prep-empty-state"><span class="prep-empty-icon"><i class="fa-solid fa-suitcase" aria-hidden="true"></i></span><h2>Rien à préparer ici, pour l’instant</h2><p>Ajoute les petits essentiels à ne pas oublier pour ${esc(prog?.ville || 'cette étape')}.</p></div>`;
    else container.innerHTML = `<section class="prep-category prep-day-category"><div class="prep-day-heading"><span class="prep-category-icon"><i class="fa-solid fa-location-dot" aria-hidden="true"></i></span><span><strong>${esc(prog?.ville || 'Cette étape')}</strong><small>Les essentiels de cette étape</small></span></div><div class="prep-category-items">${visibleItems.map(item => checklistTaskHtml(item, true, progId)).join('')}</div></section>`;

    const addRow = document.createElement('div');
    addRow.className = 'prep-day-add-row';
    addRow.innerHTML = `<input type="text" id="jour-checklist-add-input" placeholder="Ajouter un préparatif…" aria-label="Nouveau préparatif pour ${esc(prog?.ville || 'cette étape')}" data-action="handleChecklistEnter" data-action-event="keydown" data-action-event-object><button type="button" ${actionAttrs('addJourCheckItemGlobal', [progId])} aria-label="Ajouter le préparatif" title="Ajouter le préparatif"><i class="fa-solid fa-plus" aria-hidden="true"></i></button>`;
    container.appendChild(addRow);
}

// Ajout direct en bas d'une liste, comme dans Rappels : on tape, on valide,
// et le champ reste prêt pour l'élément suivant.
function addChecklistInline(input) {
    if (!requireEditor()) return;
    const texte = String(input?.value || '').trim();
    const category = input?.dataset.category;
    if (!texte || !category) return;
    appData.checklist.push({ id: newItemId(), categorie: category, texte, checked: false });
    input.value = '';
    saveToLocalStorage();
    renderChecklist();
    const next = [...document.querySelectorAll('.prep-inline-input')].find(field => field.dataset.category === category);
    next?.focus({ preventScroll: true });
}

function addJourCheckItemGlobal(progId) {
    if (!requireEditor()) return;
    const input = document.getElementById('jour-checklist-add-input');
    if (!input) return;
    const texte = input.value.trim();
    if (reportFieldErrors([[input, texte ? '' : 'Écris un préparatif.']])) return;
    if (!appData.checklistsJour[progId]) appData.checklistsJour[progId] = [];
    appData.checklistsJour[progId].push({
        id: newItemId(),
        texte: texte,
        checked: false
    });
    input.value = '';
    saveToLocalStorage();
    renderChecklist();
}

export function buildChecklistSelector() {
    const bar = document.getElementById('checklist-selector-bar');
    if (!bar) return;
    const tripChecked = appData.checklist.filter(item => item.checked).length;
    let html = `<span class="selector-label">MES LISTES</span>`;
    html += `<button type="button" class="checklist-selector-btn ${currentChecklistScope === 'voyage' ? 'active' : ''}" data-checklist-scope="voyage" ${actionAttrs('switchChecklistScope', ['voyage'])} aria-pressed="${currentChecklistScope === 'voyage'}"><i class="fa-solid fa-suitcase" aria-hidden="true"></i><span>Tout le séjour</span><small>${tripChecked}/${appData.checklist.length}</small></button>`;
    appData.programme.forEach(prog => {
        const isActive = currentChecklistScope === prog.id;
        const dayItems = appData.checklistsJour?.[prog.id] || [];
        const checked = dayItems.filter(item => item.checked).length;
        html += `<button type="button" class="checklist-selector-btn ${isActive ? 'active' : ''}" data-checklist-scope="${esc(prog.id)}" ${actionAttrs('switchChecklistScope', [prog.id])} aria-pressed="${isActive}"><i class="fa-solid fa-location-dot" aria-hidden="true"></i><span>${esc(prog.ville)}</span><small>${checked}/${dayItems.length}</small></button>`;
    });
    bar.innerHTML = html;
}

function updateChecklistSelectorState() {
    document.querySelectorAll('.checklist-selector-btn[data-checklist-scope]').forEach(button => {
        const scope = button.dataset.checklistScope;
        const isActive = String(currentChecklistScope) === scope;
        button.classList.toggle('active', isActive);
        button.setAttribute('aria-pressed', String(isActive));
        let items;
        if (scope === 'voyage') items = appData.checklist || [];
        else items = appData.checklistsJour?.[scope] || [];
        const count = button.querySelector('small');
        if (count) count.textContent = `${items.filter(item => item.checked).length}/${items.length}`;
    });
}

function switchChecklistScope(scope) {
    currentChecklistScope = scope === 'voyage' ? 'voyage' : Number(scope);
    currentChecklistSearch = '';
    renderChecklist();
}

function switchChecklistFilter(filter) {
    if (!['all', 'todo', 'done'].includes(filter)) return;
    currentChecklistFilter = filter;
    renderChecklist();
}

function setChecklistSearch(input) {
    const selection = [input?.selectionStart, input?.selectionEnd];
    currentChecklistSearch = input?.value || '';
    renderChecklist();
    const search = document.getElementById('checklist-search');
    search?.focus({ preventScroll: true });
    if (search && selection[0] !== null && selection[1] !== null) search.setSelectionRange(selection[0], selection[1]);
}

function resetChecklistFilters() {
    currentChecklistFilter = 'all';
    currentChecklistSearch = '';
    renderChecklist();
}

function toggleChecklistCategory(category, button) {
    const key = `${currentChecklistScope}:${category}`;
    if (collapsedChecklistCategories.has(key)) collapsedChecklistCategories.delete(key);
    else collapsedChecklistCategories.add(key);
    renderChecklist();
    const label = button?.dataset.categoryLabel || category;
    [...document.querySelectorAll('.prep-category-heading')]
        .find(heading => heading.dataset.categoryLabel === label)
        ?.focus({ preventScroll: true });
}

function handleChecklistEnter(event) {
    if (event.key === 'Enter') {
        event.preventDefault();
        addJourCheckItemGlobal(currentChecklistScope);
    }
}

function toggleCheck(id) {
    if (!requireEditor()) { renderChecklist(); return; }
    const item = appData.checklist.find(i => i.id === id);
    if (item) {
        item.checked = !item.checked;
        saveToLocalStorage();
        if (currentChecklistScope === 'voyage' && currentChecklistFilter === 'all' && !currentChecklistSearch.trim()) {
            updateChecklistTaskInPlace(item);
        } else {
            renderChecklist();
        }
    }
}

function toggleCheckJour(progId, itemId) {
    if (!requireEditor()) { if (currentChecklistScope === progId) renderChecklist(); return; }
    if (!appData.checklistsJour[progId]) return;
    const items = appData.checklistsJour[progId];
    const item = items.find(i => i.id === itemId);
    if (item) {
        item.checked = !item.checked;
        saveToLocalStorage();
        if (currentChecklistScope === progId && currentChecklistFilter === 'all' && !currentChecklistSearch.trim()) updateChecklistTaskInPlace(item);
        else if (currentChecklistScope === progId) renderChecklist();
        else buildChecklistSelector();
    }
}

function updateChecklistTaskInPlace(item) {
    const row = [...document.querySelectorAll('#checklist-categories [data-checklist-item-id]')]
        .find(element => element.dataset.checklistItemId === String(item.id));
    if (row) row.classList.toggle('checked', Boolean(item.checked));

    const category = checklistCategoryGroup(item.categorie); // la carte à l'écran regroupe les anciennes catégories (T78)
    if (currentChecklistScope === 'voyage') {
        const categoryCard = [...document.querySelectorAll('#checklist-categories .prep-category[data-category-label]')]
            .find(element => element.dataset.categoryLabel === category);
        if (categoryCard) {
            const items = (appData.checklist || []).filter(entry => checklistCategoryGroup(entry.categorie) === category);
            const completed = items.filter(entry => entry.checked).length;
            const percentage = items.length ? Math.round((completed / items.length) * 100) : 0;
            const small = categoryCard.querySelector('.prep-category-name small');
            const meter = categoryCard.querySelector('.prep-category-meter i');
            const percent = categoryCard.querySelector('.prep-category-meter b');
            if (small) small.textContent = `${completed} / ${items.length} terminés`;
            if (meter) meter.style.width = `${percentage}%`;
            if (percent) percent.textContent = `${percentage} %`;
        }
    }
    updateChecklistProgress();
    updateChecklistSelectorState();
    renderDashboardSummary();
}

function deleteItemJour(progId, itemId) {
    if (!requireEditor()) return;
    if (!appData.checklistsJour[progId]) return;
    const item = appData.checklistsJour[progId].find(i => i.id === itemId);
    if (!item) return;
    deleteWithUndo(deletedLabel(item, 'Supprimé : préparatif'), ['checklistsJour'], () => {
        appData.checklistsJour[progId] = appData.checklistsJour[progId].filter(i => i.id !== itemId);
    }, () => {
        if (currentChecklistScope === progId) renderChecklist();
        else buildChecklistSelector();
    });
}

export function populateChecklistScopeSelector() {
    const scopeSelect = document.getElementById('check-scope');
    if (!scopeSelect) return;
    let html = `<option value="voyage">Tout le séjour</option>`;
    appData.programme.forEach(prog => {
        html += `<option value="${prog.id}">${esc(prog.ville)}</option>`;
    });
    scopeSelect.innerHTML = html;
    const categorySelect = document.getElementById('check-cat');
    if (categorySelect) {
        const defaults = ['PAPIERS & RÉSERVATIONS', 'BAGAGES & VÊTEMENTS', 'SANTÉ & BIEN-ÊTRE', 'TRANSPORTS', 'ÉLECTRONIQUE', 'PETITS PLAISIRS', 'AUTRE'];
        const categories = [...new Set([...defaults, ...appData.checklist.map(item => checklistCategoryGroup(item.categorie))])];
        categorySelect.innerHTML = categories.map(category => `<option value="${esc(category)}">${esc(checklistCategoryLabel(category))}</option>`).join('');
    }
    updateChecklistScopeVisibility();
}

export function updateChecklistScopeVisibility() {
    const scopeSelect = document.getElementById('check-scope');
    const catGroup = document.getElementById('check-cat-group');
    if (scopeSelect && catGroup) catGroup.style.display = scopeSelect.value === 'voyage' ? '' : 'none';
}

function saveChecklist() {
    if (!requireEditor()) return;
    const scope = document.getElementById('check-scope').value;
    const texte = document.getElementById('check-text').value.trim();
    if (!texte) {
        reportFieldErrors([[document.getElementById('check-text'), 'Indique le nom du préparatif.']]);
        return;
    }
    if (scope === 'voyage') {
        const cat = document.getElementById('check-cat').value;
        appData.checklist.push({ id: newItemId(), categorie: cat, texte: texte, checked: false });
        saveToLocalStorage();
        renderChecklist();
    } else {
        const progId = parseInt(scope);
        if (!appData.checklistsJour) appData.checklistsJour = {};
        if (!appData.checklistsJour[progId]) appData.checklistsJour[progId] = [];
        appData.checklistsJour[progId].push({ id: newItemId(), texte: texte, checked: false });
        saveToLocalStorage();
        if (currentChecklistScope === progId) renderChecklist();
        else updateChecklistSelectorState();
    }
    document.getElementById('check-text').value = '';
    closeModal('modal-checklist');
}

// --- IDÉES POUR LA LISTE (js/idees-preparatifs.js) ---
// Tirées du séjour, sur l'appareil. Rien n'est ajouté avant « Ajouter », et « Annuler » retire tout.
let refusedIdeas = new Set();

function updateTripIdeasButton() {
    const button = document.getElementById('trip-ideas-open');
    if (!button) return;
    const end = dateToPickerValue(parsePickerDate(appData.tripEnd));
    button.hidden = currentChecklistScope !== 'voyage' || Boolean(end && end < dateToPickerValue(new Date()));
}

function tripIdeasContext() {
    const [start, end] = [parsePickerDate(appData.tripStart), parsePickerDate(appData.tripEnd)];
    const stages = (appData.programme || []).map(stage => {
        const dates = [parsePickerDate(stage.dateStart) || start, parsePickerDate(stage.dateEnd) || end].filter(Boolean);
        return { position: parsePosition(stage.position || extractLatLng(stage.maps) || findCityCoords(stage.ville)?.join(',')), months: dates.map(date => date.getMonth() + 1) };
    });
    const lists = [appData.checklist, ...Object.values(appData.checklistsJour || {})];
    return {
        stages,
        trip: {
            type: appData.tripType, group: appData.tripGroup, days: start && end && end >= start ? Math.round((end - start) / 86400000) + 1 : 0,
            activities: (appData.programme || []).flatMap(stage => (stage.activites || []).map(activity => activity.texte || '')),
            isOutsideEurope: isOutsideEurope(stages), hasFlight: Boolean(appData.vols?.length), hasTransport: Boolean(appData.vols?.length || appData.transports?.length),
            needsStay: (appData.programme || []).some(stage => !String(stage.hotel || '').trim()), hasDocuments: Boolean(appData.travelDocuments?.length),
            existing: lists.flatMap(list => (Array.isArray(list) ? list : []).map(item => item?.texte || ''))
        }
    };
}

function openTripIdeas() {
    if (!requireEditor()) return;
    const { stages } = tripIdeasContext();
    const weather = tripWeather(stages);
    refusedIdeas = new Set();
    document.querySelectorAll('[name="ideas-weather"]').forEach(box => { box.checked = weather.includes(box.value); });
    document.getElementById('ideas-abroad').checked = isFarFromFrance(stages);
    document.getElementById('ideas-weather').dataset.estimated = String(weather.length > 0);
    renderTripIdeas();
    openModal('modal-ideas');
}

function shownTripIdeas() {
    const weather = [...document.querySelectorAll('[name="ideas-weather"]')].filter(box => box.checked).map(box => box.value);
    return tripIdeas({ ...tripIdeasContext().trip, weather, isAbroad: document.getElementById('ideas-abroad').checked });
}

function renderTripIdeas() {
    const ideas = shownTripIdeas();
    const isEstimated = document.getElementById('ideas-weather').dataset.estimated === 'true';
    const isChosen = [...document.querySelectorAll('[name="ideas-weather"]')].some(box => box.checked);
    document.getElementById('ideas-weather-hint').textContent = !isChosen ? 'Choisis le temps attendu pour compléter les idées.' : isEstimated ? 'Estimé avec le lieu et le mois : corrige si besoin.' : 'Tu peux en choisir plusieurs.';
    let category = '';
    document.getElementById('ideas-list').innerHTML = ideas.map(({ categorie, texte, reason }, index) => {
        const heading = categorie === category ? '' : `<h4>${esc(checklistCategoryLabel(checklistCategoryGroup(categorie)))}</h4>`;
        category = categorie;
        return `${heading}<label class="book-option"><input type="checkbox" id="idea-${index}" value="${esc(texte)}"${refusedIdeas.has(texte) ? '' : ' checked'} ${actionAttrs('toggleTripIdea', [], { event: 'change', target: true })}><span>${esc(texte)}<small>${esc(reason)}</small></span></label>`;
    }).join('') || '<div class="documents-empty">Ta liste contient déjà l’essentiel pour ce voyage.</div>';
    updateTripIdeasCount();
}

function updateTripIdeasCount() {
    const boxes = [...document.querySelectorAll('#ideas-list input')];
    const count = boxes.filter(box => box.checked).length;
    const all = document.getElementById('ideas-all');
    all.hidden = !boxes.length;
    all.textContent = count ? 'Tout décocher' : 'Tout cocher';
    const add = document.getElementById('ideas-add');
    add.disabled = !count;
    add.textContent = count ? `Ajouter (${count})` : 'Ajouter';
}

function toggleTripIdea(box) {
    if (box.checked) refusedIdeas.delete(box.value);
    else refusedIdeas.add(box.value);
    updateTripIdeasCount();
}

function toggleAllTripIdeas() {
    const boxes = [...document.querySelectorAll('#ideas-list input')];
    const check = !boxes.some(box => box.checked);
    boxes.forEach(box => { box.checked = check; toggleTripIdea(box); });
}

function addTripIdeas() {
    if (!requireEditor()) return;
    const ideas = shownTripIdeas().filter(idea => !refusedIdeas.has(idea.texte));
    if (!ideas.length) return;
    closeModal('modal-ideas');
    const plural = ideas.length > 1 ? 's' : '';
    addWithUndo(`${ideas.length} préparatif${plural} ajouté${plural}`, ['checklist'], () => {
        appData.checklist = [...(appData.checklist || []), ...ideas.map(({ categorie, texte }) => ({ id: newItemId(), categorie, texte, checked: false }))];
    }, renderChecklist);
}

// Boutons et champs de cette page (data-action), ajoutés à la liste ACTIONS d'app.js.
export const PREPARATIFS_ACTIONS = {
    saveChecklist,
    updateChecklistScopeVisibility,
    addChecklistInline,
    addJourCheckItemGlobal,
    switchChecklistScope,
    switchChecklistFilter,
    setChecklistSearch,
    resetChecklistFilters,
    toggleChecklistCategory,
    handleChecklistEnter,
    toggleCheck,
    toggleCheckJour,
    deleteItemJour,
    openTripIdeas,
    renderTripIdeas,
    toggleTripIdea,
    toggleAllTripIdeas,
    addTripIdeas
};
