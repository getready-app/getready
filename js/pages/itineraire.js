// Page Itinéraire : étapes, journées et activités, planning affiché, éditeur du planning, déplacement d’une activité.
// La carte du séjour est dans carte-sejour.js ; le calcul des dates d’étape dans js/appli/dates-etapes.js.
import { askConfirm, showMessage } from '../dialogs.js?v=315';
import { parsePosition } from '../carte.js?v=315';
import { dayAlerts } from '../alertes.js?v=315';
import { moveActivityTo, startActivityDrag } from '../deplacement.js?v=315';
import { endAfterStart } from '../dates-itineraire.js?v=315';
import { actionAttrs, esc, safeId } from '../appli/textes.js?v=315';
import { appData, newItemId } from '../appli/etat.js?v=315';
import { activityTimeLabel, dateToItineraryValue, dateToStoredValue, itineraryDatesBetween, itineraryDayText, itineraryEndBeforeStart, itineraryFullDate, resolveTripDate, shortDayLabel, shortItineraryRange, sortedItineraryDays, timeSortKey, timeToPickerValue, usesFullDates } from '../appli/dates.js?v=315';
import { datePickerPairHtml, ITINERARY_RANGE_ERROR, itineraryFieldError, reportActivityErrors, reportFieldErrors, setActivityEnd, showFieldError, syncPickerControls, timePickerPairHtml } from '../appli/champs.js?v=315';
import { buildDayDirectionsUrl, extractLatLng, mapsOpenLink } from '../appli/liens-cartes.js?v=315';
import { addNewItineraryDays, applyItineraryDayMoves, ITINERARY_OUTSIDE_LABELS, itineraryDayOutside, itineraryShiftQuestion, itineraryStepDayPlan, itineraryStepOutsideMessage } from '../appli/dates-etapes.js?v=315';
import { buildChecklistSelector } from './preparatifs.js?v=315';
import { renderTripMap } from './carte-sejour.js?v=315';
import { closeModal, commentBadgeHtml, deletedLabel, deleteWithUndo, isTripReadOnly, openModal, placeWishOn, refreshItineraryViews, renderDashboardSummary, requireEditor, saveToLocalStorage, shouldReduceMotion, showMessageAfterModal } from '../appli/appels.js?v=315';

// --- PROGRAMME ---
function openAddProgrammeModal() {
    document.getElementById('prog-modal-title').innerText = "Ajouter une étape";
    document.getElementById('prog-edit-id').value = "";
    document.getElementById('prog-ville').value = "";
    document.getElementById('prog-hotel').value = "";
    document.getElementById('prog-date-start').value = "";
    document.getElementById('prog-date-end').value = "";
    document.getElementById('prog-maps').value = "";
    syncPickerControls(document.getElementById('modal-programme'));
    openModal('modal-programme');
}

function openEditProgrammeModal(id) {
    const item = appData.programme.find(p => p.id === id);
    if (item) {
        document.getElementById('prog-modal-title').innerText = "Modifier l’étape";
        document.getElementById('prog-edit-id').value = item.id;
        document.getElementById('prog-ville').value = item.ville;
        document.getElementById('prog-hotel').value = item.hotel;
        document.getElementById('prog-date-start').value = itineraryDayText(item.dateStart);
        document.getElementById('prog-date-end').value = itineraryDayText(item.dateEnd);
        document.getElementById('prog-maps').value = item.maps || "";
        syncPickerControls(document.getElementById('modal-programme'));
        openModal('modal-programme');
    }
}

export let selectedItineraryProgrammeId = null;
const selectedItineraryDayByProgramme = {};
const selectedItineraryRouteModeByDay = {};
let itineraryInitialFocusSet = false;

// Étape et journée à montrer au prochain affichage du planning.
export function showItineraryDay(stageId, date) {
    selectedItineraryProgrammeId = stageId;
    selectedItineraryDayByProgramme[stageId] = date;
}

// Autre séjour affiché : l'étape, les journées et les modes de trajet choisis ne sont plus les siens.
export function forgetItineraryChoices() {
    selectedItineraryProgrammeId = null;
    Object.keys(selectedItineraryDayByProgramme).forEach(key => delete selectedItineraryDayByProgramme[key]);
    Object.keys(selectedItineraryRouteModeByDay).forEach(key => delete selectedItineraryRouteModeByDay[key]);
}

function bestItineraryDay(prog) {
    const days = sortedItineraryDays(prog);
    if (!days.length) return '';
    const today = new Date();
    const todayDate = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    return days.find(day => {
        const parsed = resolveTripDate(day);
        return parsed && new Date(parsed.getFullYear(), parsed.getMonth(), parsed.getDate()).getTime() === todayDate.getTime();
    }) || days.find(day => {
        const parsed = resolveTripDate(day);
        return parsed && parsed >= todayDate;
    }) || days[0];
}

function focusInitialItineraryDay() {
    const programmes = appData.programme || [];
    if (!programmes.length) return;
    if (!programmes.some(prog => prog.id === selectedItineraryProgrammeId)) {
        selectedItineraryProgrammeId = programmes[0].id;
    }
    if (itineraryInitialFocusSet) return;

    const allDays = programmes.flatMap(prog => sortedItineraryDays(prog).map(date => ({ prog, date })));
    if (!allDays.length) {
        itineraryInitialFocusSet = true;
        return;
    }

    const today = new Date();
    const todayDate = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    allDays.sort((a, b) => {
        const da = resolveTripDate(a.date);
        const db = resolveTripDate(b.date);
        return (da || 0) - (db || 0);
    });
    const initial = allDays.find(({ date }) => {
        const parsed = resolveTripDate(date);
        return parsed && new Date(parsed.getFullYear(), parsed.getMonth(), parsed.getDate()).getTime() === todayDate.getTime();
    }) || allDays.find(({ date }) => {
        const parsed = resolveTripDate(date);
        return parsed && parsed >= todayDate;
    }) || allDays[0];

    selectedItineraryProgrammeId = initial.prog.id;
    selectedItineraryDayByProgramme[initial.prog.id] = initial.date;
    itineraryInitialFocusSet = true;
}

function selectItineraryDestination(progId) {
    const prog = (appData.programme || []).find(item => item.id === progId);
    if (!prog) return;
    selectedItineraryProgrammeId = progId;
    if (!(progId in selectedItineraryDayByProgramme)) {
        selectedItineraryDayByProgramme[progId] = bestItineraryDay(prog);
    }
    document.querySelectorAll('[data-itinerary-destination]').forEach(button => {
        const active = String(button.dataset.itineraryDestination) === String(progId);
        button.setAttribute('aria-pressed', String(active));
        button.closest('.itinerary-city-slide')?.classList.toggle('is-active', active);
    });
    renderDestinationDayBar(progId);
}

function selectItineraryDay(progId, date) {
    // Jour déjà affiché : rien à redessiner (T73).
    if (selectedItineraryProgrammeId === progId && selectedItineraryDayByProgramme[progId] === date && !editingDay) return;
    selectedItineraryProgrammeId = progId;
    selectedItineraryDayByProgramme[progId] = date;
    renderDestinationDayBar(progId);
}

// --- DÉPLACER UNE ACTIVITÉ (js/deplacement.js) : poignée à glisser sur une date, ou fenêtre avec toutes les journées ---
let movingActivity = null; // { stageId, activityId }

// La même fenêtre sert à placer une envie (js/envies.js) ; null : plus rien à placer.
export function setMovingWish(wishId) {
    movingActivity = wishId === null ? null : { wishId };
}

function openMoveActivity(progId, activityId) {
    if (!requireEditor()) return;
    document.getElementById('move-activity-title').textContent = 'Déplacer l’activité';
    const stage = appData.programme.find(item => String(item.id) === String(progId));
    const activity = stage?.activites?.find(item => String(item.id) === String(activityId));
    if (!activity) return;
    movingActivity = { stageId: stage.id, activityId: activity.id };
    document.getElementById('move-activity-name').textContent = [activity.texte, activityTimeLabel(activity)].filter(Boolean).join(' · ');
    const stages = appData.programme.filter(item => item.jours?.length);
    const isOnlyDay = stages.length === 1 && stages[0].jours.length === 1;
    document.getElementById('move-activity-hint').textContent = isOnlyDay ? 'Ce séjour n’a qu’une journée. Ajoute d’abord une journée à ton étape.' : 'Choisis la nouvelle journée. L’heure ne change pas.';
    document.getElementById('move-activity-days').innerHTML = stages.map(item => `
        <div class="move-stage" role="group" aria-label="${esc(item.ville || 'Étape')}">${stages.length > 1 ? `<h4>${esc(item.ville || 'Étape')}</h4>` : ''}<div class="move-days">${sortedItineraryDays(item).map(date => {
            const isCurrent = item === stage && date === activity.date;
            const count = (item.activites || []).filter(entry => entry.date === date).length;
            return `<button type="button" class="move-day" ${actionAttrs('chooseActivityDay', [item.id, date])} aria-label="${esc(`${itineraryFullDate(date)}, ${pluralActivities(count)}${isCurrent ? ', journée actuelle' : ''}`)}"${isCurrent ? ' disabled' : ''}>${esc(shortDayLabel(date))}</button>`;
        }).join('')}</div></div>`).join('');
    openModal('modal-move');
}

function chooseActivityDay(toStageId, date) {
    const moving = movingActivity;
    if (!moving) return;
    if (moving.wishId !== undefined) {
        closeModal('modal-move');
        placeWishOn(moving.wishId, toStageId, date);
        return;
    }
    moveActivity(moving.stageId, moving.activityId, toStageId, date);
    // L'activité a quitté la journée affichée : le focus revient sur la date choisie dans le planning.
    const modal = document.getElementById('modal-move');
    modal.returnFocusElement = document.querySelector('.itinerary-date-card.is-selected') || modal.returnFocusElement;
    closeModal('modal-move');
}

function moveActivity(fromStageId, activityId, toStageId, date) {
    if (!requireEditor()) return;
    movingActivity = null;
    const place = { fromStageId, activityId, toStageId, date };
    // Essai sur une copie : activité supprimée ou journée retirée entre-temps, ou même journée, rien n'est enregistré.
    if (!moveActivityTo(JSON.parse(JSON.stringify(appData.programme || [])), place)) return;
    const name = String(appData.programme.flatMap(stage => stage.activites || []).find(item => String(item.id) === String(activityId))?.texte || 'Activité').trim();
    deleteWithUndo(`Déplacé au ${shortDayLabel(date)} : « ${name.length > 40 ? `${name.slice(0, 39)}…` : name} »`, ['programme'], () => moveActivityTo(appData.programme, place), refreshItineraryViews);
}

// Journées de la barre du bas pendant un glisser (js/deplacement.js) : les mêmes que les cartes visées, au-dessus du menu.
export function dropBarDays(selector) {
    const nav = document.querySelector('.nav-bar');
    const box = nav?.getBoundingClientRect();
    const navHeight = box && getComputedStyle(nav).position === 'fixed' && box.top > window.innerHeight / 2 ? window.innerHeight - box.top : 0;
    document.documentElement.style.setProperty('--drop-bar-bottom', `${Math.round(navHeight) + 10}px`);
    return [...document.querySelectorAll(`#page-programme ${selector}`)].map(card => ({
        args: card.dataset.actionArgs,
        weekday: card.querySelector('.itinerary-date-weekday')?.textContent.trim() || '',
        day: card.querySelector('.itinerary-date-main strong')?.textContent.trim() || '',
        month: card.querySelector('.itinerary-date-main span')?.textContent.trim() || ''
    })).filter(day => day.args);
}

document.addEventListener('pointerdown', event => {
    const handle = event.target.closest?.('.itinerary-activity-move');
    if (!handle || isTripReadOnly()) return;
    const [stageId, activityId] = JSON.parse(handle.dataset.actionArgs);
    const row = handle.closest('.itinerary-activity');
    startActivityDrag(event, {
        label: row.querySelector('.itinerary-activity-text').textContent,
        findTarget: (x, y) => document.elementFromPoint(x, y)?.closest('.itinerary-date-card:not(.is-selected)') || null,
        dropDays: () => dropBarDays('.itinerary-date-card:not(.is-selected)'),
        onStart: () => row.classList.add('is-moving'),
        onDrop: card => moveActivity(stageId, activityId, ...JSON.parse(card.dataset.actionArgs))
    });
    window.addEventListener('pointerup', () => row.classList.remove('is-moving'), { once: true });
    window.addEventListener('pointercancel', () => row.classList.remove('is-moving'), { once: true });
});

function changeItineraryRouteMode(progId, mode) {
    const programme = (appData.programme || []).find(item => String(item.id) === String(progId));
    const date = selectedItineraryDayByProgramme[progId];
    if (!programme || !date) return;
    const activities = (programme.activites || []).filter(activity => activity.date === date)
        .sort((a, b) => timeSortKey(a.heure).localeCompare(timeSortKey(b.heure)));
    const supportedModes = ['walking', 'driving', 'bicycling', 'transit'];
    const modeKey = `${progId}|${date}`;
    selectedItineraryRouteModeByDay[modeKey] = supportedModes.includes(mode) ? mode : 'walking';
    const link = document.getElementById(`itinerary-day-route-link-${safeId(progId)}`);
    if (link) link.href = buildDayDirectionsUrl(activities, programme.ville, selectedItineraryRouteModeByDay[modeKey]);
}

// Raccourci depuis le planning affiché : ouvre l'éditeur directement sur ce
// jour, le curseur dans le nom de la nouvelle activité.
function addActivityForDay(progId, date) {
    if (!requireEditor()) return;
    selectedItineraryProgrammeId = progId;
    selectedItineraryDayByProgramme[progId] = date;
    openItineraryEditor();
    window.setTimeout(() => {
        const field = document.getElementById(`managed-activity-name-${progId}_${safeId(date)}`);
        if (!field) return;
        field.scrollIntoView({ block: 'center', behavior: shouldReduceMotion() ? 'auto' : 'smooth' });
        field.focus({ preventScroll: true });
    }, 80);
}

export function openItineraryEditor() {
    if (!requireEditor()) return;
    renderItineraryEditor();
    openModal('modal-itinerary-editor');
}

export function pluralActivities(count) {
    return count === 0 ? 'Aucune activité' : `${count} activité${count > 1 ? 's' : ''}`;
}

export function renderItineraryEditor() {
    const content = document.getElementById('itinerary-editor-content');
    if (!content) return;
    const programmes = appData.programme || [];
    const selectedProgramme = programmes.find(item => item.id === selectedItineraryProgrammeId) || programmes[0];
    if (!selectedProgramme) {
        content.innerHTML = `<div class="itinerary-editor-empty"><i class="fa-solid fa-map-location-dot" aria-hidden="true"></i><strong>Aucune étape pour le moment</strong><p>Ajoute une étape pour commencer à préparer tes journées.</p><button class="cloud-action-button is-primary" ${actionAttrs('openAddProgrammeFromEditor')}><i class="fa-solid fa-plus" aria-hidden="true"></i> Ajouter une étape</button></div>`;
        return;
    }
    selectedItineraryProgrammeId = selectedProgramme.id;
    if (!(selectedProgramme.id in selectedItineraryDayByProgramme)) selectedItineraryDayByProgramme[selectedProgramme.id] = bestItineraryDay(selectedProgramme);
    const selectedDate = selectedItineraryDayByProgramme[selectedProgramme.id] || '';
    const days = sortedItineraryDays(selectedProgramme);
    const activities = (selectedProgramme.activites || []).filter(item => item.date === selectedDate).slice().sort((a, b) => timeSortKey(a.heure).localeCompare(timeSortKey(b.heure)));
    const destinationsHtml = programmes.map((item, index) => `
        <article class="itinerary-editor-destination${item.id === selectedProgramme.id ? ' is-current' : ''}">
            <button type="button" class="itinerary-editor-destination-select" ${actionAttrs('selectManagedDestination', [item.id])} aria-pressed="${item.id === selectedProgramme.id}">
                <span class="itinerary-editor-destination-index">${String(index + 1).padStart(2, '0')}</span><span><strong>${esc(item.ville)}</strong><small>${esc(itineraryDayText(item.dateStart) || 'Dates à définir')} · ${(item.jours || []).length} jour${(item.jours || []).length === 1 ? '' : 's'}</small></span>
            </button>
            <div class="itinerary-editor-row-actions">
                <button type="button" ${actionAttrs('editManagedDestination', [item.id])} aria-label="Modifier ${esc(item.ville)}" title="Modifier"><i class="fa-solid fa-pen-to-square" aria-hidden="true"></i></button>
                <button type="button" ${actionAttrs('deleteManagedDestination', [item.id])} aria-label="Supprimer ${esc(item.ville)}" title="Supprimer"><i class="fa-solid fa-trash-can" aria-hidden="true"></i></button>
            </div>
        </article>
    `).join('');
    // Journée hors des dates du séjour ou de l'étape (T6) : signalée sous le nombre d'activités.
    const outsideTag = date => {
        const outside = itineraryDayOutside(selectedProgramme, date);
        return outside ? `<span class="itinerary-outside-tag">${esc(ITINERARY_OUTSIDE_LABELS[outside])}</span>` : '';
    };
    const daysHtml = days.length ? days.map(date => `
        <div class="itinerary-editor-day${date === selectedDate ? ' is-current' : ''}">
            <button type="button" class="itinerary-editor-day-select" ${actionAttrs('selectManagedDay', [selectedProgramme.id, date])} aria-pressed="${date === selectedDate}"><i class="fa-regular fa-calendar" aria-hidden="true"></i><span>${esc(itineraryDayText(date))}</span><small>${pluralActivities((selectedProgramme.activites || []).filter(item => item.date === date).length)}${outsideTag(date)}</small></button>
            <button type="button" ${actionAttrs('editManagedDay', [selectedProgramme.id, date])} aria-label="Modifier la journée du ${esc(itineraryDayText(date))}" title="Modifier cette date"><i class="fa-solid fa-pen-to-square" aria-hidden="true"></i></button>
            <button type="button" ${actionAttrs('deleteManagedDay', [selectedProgramme.id, date])} aria-label="Supprimer la journée du ${esc(itineraryDayText(date))}" title="Supprimer cette journée"><i class="fa-solid fa-trash-can" aria-hidden="true"></i></button>
        </div>
    `).join('') : `<p class="itinerary-editor-note">Aucune journée prévue pour cette étape. Ajoute une date ci-dessous.</p>`;
    const activitiesHtml = activities.length ? activities.map(item => `
        <article class="itinerary-editor-activity"><div><time>${esc(activityTimeLabel(item) || '—')}</time><strong>${esc(item.texte)}</strong>${item.lien ? `<small><i class="fa-solid fa-location-dot" aria-hidden="true"></i> Lieu renseigné</small>` : ''}</div><div class="itinerary-editor-row-actions"><button type="button" ${actionAttrs('editManagedActivity', [selectedProgramme.id, item.id])} aria-label="Modifier ${esc(item.texte)}" title="Modifier"><i class="fa-solid fa-pen-to-square" aria-hidden="true"></i></button><button type="button" ${actionAttrs('deleteManagedActivity', [selectedProgramme.id, selectedDate, item.id])} aria-label="Supprimer ${esc(item.texte)}" title="Supprimer"><i class="fa-solid fa-trash-can" aria-hidden="true"></i></button></div></article>
    `).join('') : `<p class="itinerary-editor-note">${selectedDate ? 'Aucune activité ce jour-là pour l’instant.' : 'Choisis d’abord une journée ci-dessus.'}</p>`;
    const activitySuffix = `${selectedProgramme.id}_${safeId(selectedDate || 'new')}`;
    content.innerHTML = `
        <section class="itinerary-editor-section"><div class="itinerary-editor-section-heading"><h4>Étapes du voyage</h4><button type="button" class="itinerary-editor-add" ${actionAttrs('openAddProgrammeFromEditor')}><i class="fa-solid fa-plus" aria-hidden="true"></i> Ajouter une étape</button></div><div class="itinerary-editor-destination-list">${destinationsHtml}</div></section>
        <section class="itinerary-editor-section"><div class="itinerary-editor-section-heading"><h4>Journées à ${esc(selectedProgramme.ville)}</h4></div><div class="itinerary-editor-day-list">${daysHtml}</div><div class="itinerary-editor-add-row">${datePickerPairHtml(`managed-new-day-${selectedProgramme.id}`, '', 'Ajouter une date')}<button type="button" ${actionAttrs('addManagedDay', [selectedProgramme.id])}><i class="fa-solid fa-plus" aria-hidden="true"></i> Ajouter</button></div></section>
        <section class="itinerary-editor-section"><div class="itinerary-editor-section-heading"><h4>${selectedDate ? `Activités du ${esc(itineraryDayText(selectedDate))}` : 'Activités'}</h4></div><div class="itinerary-editor-activity-list">${activitiesHtml}</div>${selectedDate ? `<div class="field-required-note">Heure et nom obligatoires</div><div class="itinerary-editor-add-activity">${timePickerPairHtml(`managed-activity-time-${activitySuffix}`, '', 'Heure', true, 'Heure de début', 'Début')}${timePickerPairHtml(`managed-activity-end-${activitySuffix}`, '', 'Facultatif', false, 'Heure de fin, facultative', 'Fin')}<input type="text" id="managed-activity-name-${activitySuffix}" placeholder="Nom de l’activité" aria-label="Nom de l’activité" aria-required="true"><input type="text" id="managed-activity-link-${activitySuffix}" placeholder="Lien Maps (facultatif)" aria-label="Lien Maps facultatif"><button type="button" ${actionAttrs('addManagedActivity', [selectedProgramme.id, selectedDate])}><i class="fa-solid fa-plus" aria-hidden="true"></i> Ajouter l’activité</button></div>` : ''}</section>
    `;
    syncPickerControls(content);
}

function openAddProgrammeFromEditor() {
    closeModal('modal-itinerary-editor');
    window.setTimeout(openAddProgrammeModal, shouldReduceMotion() ? 0 : 230);
}

function selectManagedDestination(progId) {
    selectItineraryDestination(progId);
    renderItineraryEditor();
}

function selectManagedDay(progId, date) {
    selectItineraryDay(progId, date);
    renderItineraryEditor();
}

function editManagedDestination(progId) {
    closeModal('modal-itinerary-editor');
    window.setTimeout(() => openEditProgrammeModal(progId), shouldReduceMotion() ? 0 : 230);
}

function deleteManagedDestination(progId) {
    const destination = (appData.programme || []).find(item => item.id === progId);
    if (!destination) return;
    deleteWithUndo(deletedLabel(destination, 'Supprimé : étape'), ['programme'], () => {
        appData.programme = appData.programme.filter(item => item.id !== progId);
        if (selectedItineraryProgrammeId === progId) selectedItineraryProgrammeId = appData.programme[0]?.id || null;
        delete selectedItineraryDayByProgramme[progId];
        Object.keys(selectedItineraryRouteModeByDay).forEach(key => {
            if (key.startsWith(`${progId}|`)) delete selectedItineraryRouteModeByDay[key];
        });
    }, refreshItineraryViews);
}

function addManagedDay(progId) {
    if (!requireEditor()) return;
    const input = document.getElementById(`managed-new-day-${progId}`);
    if (reportFieldErrors([[input, itineraryFieldError(input, 'date', 'Indique une date, par exemple 24/01.')]])) return;
    const date = dateToItineraryValue(input?.value || '');
    const destination = (appData.programme || []).find(item => item.id === progId);
    if (!destination || !date) return;
    if (!destination.jours) destination.jours = [];
    if (!destination.jours.includes(date)) destination.jours.push(date);
    selectedItineraryProgrammeId = progId;
    selectedItineraryDayByProgramme[progId] = date;
    saveToLocalStorage();
    renderProgramme();
    renderItineraryEditor();
}

function editManagedDay(progId, date) {
    // La fenêtre se ferme sans rendre le focus à son bouton d'ouverture : il va dans le champ de date (startEditDay).
    const editor = document.getElementById('modal-itinerary-editor');
    if (editor) editor.returnFocusElement = null;
    closeModal('modal-itinerary-editor');
    selectedItineraryProgrammeId = progId;
    selectedItineraryDayByProgramme[progId] = date;
    renderProgramme();
    startEditDay(progId, date);
    document.getElementById('itinerary-selected-stage')?.scrollIntoView({ behavior: shouldReduceMotion() ? 'auto' : 'smooth', block: 'center' });
}

function deleteManagedDay(progId, date) {
    deleteDay(progId, date);
}

function addManagedActivity(progId, date) {
    if (!requireEditor()) return;
    const suffix = `${progId}_${safeId(date)}`;
    const timeInput = document.getElementById(`managed-activity-time-${suffix}`);
    const nameInput = document.getElementById(`managed-activity-name-${suffix}`);
    const endInput = document.getElementById(`managed-activity-end-${suffix}`);
    if (reportActivityErrors(timeInput, nameInput, null, endInput)) return;
    const heure = timeInput?.value.trim();
    const texte = nameInput?.value.trim();
    const lien = document.getElementById(`managed-activity-link-${suffix}`)?.value.trim() || '';
    const destination = (appData.programme || []).find(item => item.id === progId);
    if (!destination || !heure || !texte) return;
    if (!destination.activites) destination.activites = [];
    const activity = { id: newItemId(), date, heure, texte, lien };
    setActivityEnd(activity, endInput?.value.trim());
    destination.activites.push(activity);
    selectedItineraryProgrammeId = progId;
    selectedItineraryDayByProgramme[progId] = date;
    saveToLocalStorage();
    renderProgramme();
    renderItineraryEditor();
}

function editManagedActivity(progId, activityId) {
    const activity = (appData.programme || []).find(item => item.id === progId)?.activites?.find(item => item.id === activityId);
    if (!activity) return;
    // Comme editManagedDay : le focus va dans le formulaire ouvert sur la page, pas sur le bouton d'ouverture.
    const editor = document.getElementById('modal-itinerary-editor');
    if (editor) editor.returnFocusElement = null;
    closeModal('modal-itinerary-editor');
    selectedItineraryProgrammeId = progId;
    selectedItineraryDayByProgramme[progId] = activity.date;
    renderProgramme();
    startEditActivite(progId, activityId);
    document.getElementById('itinerary-selected-stage')?.scrollIntoView({ behavior: shouldReduceMotion() ? 'auto' : 'smooth', block: 'center' });
}

function deleteManagedActivity(progId, date, activityId) {
    const destination = (appData.programme || []).find(item => item.id === progId);
    const activity = destination?.activites?.find(item => item.id === activityId);
    if (!destination || !activity) return;
    selectedItineraryProgrammeId = progId;
    selectedItineraryDayByProgramme[progId] = date;
    deleteWithUndo(deletedLabel(activity, 'Supprimé : activité'), ['programme'], () => {
        const target = (appData.programme || []).find(item => item.id === progId);
        if (target) target.activites = (target.activites || []).filter(item => item.id !== activityId);
    }, refreshItineraryViews);
}

function addDayToDestination(progId) {
    if (!requireEditor()) return;
    const input = document.getElementById('new-day-date-' + progId);
    if (!input) return;
    if (reportFieldErrors([[input, itineraryFieldError(input, 'date', 'Indique une date, par exemple 24/01.')]])) return;
    const date = dateToItineraryValue(input.value);
    if (!date) return;
    const prog = appData.programme.find(p => p.id === progId);
    if (!prog) return;
    if (!prog.jours) prog.jours = [];
    if (!prog.jours.includes(date)) {
        prog.jours.push(date);
        saveToLocalStorage();
    }
    input.value = '';
    selectedItineraryProgrammeId = progId;
    selectedItineraryDayByProgramme[progId] = date;
    renderProgramme();
}

function deleteDay(progId, date) {
    if (!requireEditor()) return;
    if (!appData.programme.some(p => p.id === progId)) return;
    deleteWithUndo(`Supprimé : journée du ${itineraryDayText(date)}`, ['programme'], () => {
        const prog = appData.programme.find(p => p.id === progId);
        prog.jours = (prog.jours || []).filter(d => d !== date);
        prog.activites = (prog.activites || []).filter(a => a.date !== date);
        selectedItineraryDayByProgramme[progId] = prog.jours.includes(selectedItineraryDayByProgramme[progId])
            ? selectedItineraryDayByProgramme[progId]
            : bestItineraryDay(prog);
    }, () => {
        refreshItineraryViews();
        focusSelectedItineraryDay(progId);
    });
}

let editingDay = null; // "progId|date" de la journée en cours de modification, ou null

// La barre des journées vient d'être redessinée : le bouton qui avait le focus a disparu. Le focus va sur la
// pastille de la journée choisie au lieu de retomber sur la page (T18). Pas quand « Gérer l'itinéraire » est
// ouverte : le focus doit rester dans la fenêtre, pas sur la page derrière.
function focusSelectedItineraryDay(progId) {
    if (document.getElementById('modal-itinerary-editor')?.classList.contains('active')) return;
    const date = selectedItineraryDayByProgramme[progId];
    if (date) document.getElementById(`itinerary-day-${progId}-${safeId(date)}`)?.focus({ preventScroll: true });
}

function startEditDay(progId, date) {
    if (!requireEditor()) return;
    editingDay = progId + '|' + date;
    renderDestinationDayBar(progId);
    // Le champ de date remplace le bouton « Changer la date » ou « Modifier la journée » : on y va directement.
    document.getElementById(`edit-day-date-${progId}_${safeId(date)}`)?.focus();
}

function cancelEditDay(progId) {
    editingDay = null;
    renderDestinationDayBar(progId);
    focusSelectedItineraryDay(progId);
}

function saveEditDay(progId, oldDate) {
    if (!requireEditor()) return;
    const idSuffix = progId + '_' + safeId(oldDate);
    const input = document.getElementById('edit-day-date-' + idSuffix);
    if (!input) return;
    if (reportFieldErrors([[input, itineraryFieldError(input, 'date', 'Indique une date, par exemple 24/01.', itineraryDayText(oldDate))]])) return;
    const newDate = dateToItineraryValue(input.value);
    if (!newDate) return;
    const prog = appData.programme.find(p => p.id === progId);
    if (!prog) return;

    if (newDate !== oldDate) {
        if ((prog.jours || []).includes(newDate)) {
            showMessage({ title: 'Date déjà utilisée', message: 'Cette date existe déjà pour cette étape. Choisis-en une autre.' });
            return;
        }
        prog.jours = (prog.jours || []).map(d => d === oldDate ? newDate : d);
        (prog.activites || []).forEach(a => { if (a.date === oldDate) a.date = newDate; });
        if (selectedItineraryDayByProgramme[progId] === oldDate) selectedItineraryDayByProgramme[progId] = newDate;
    }
    saveToLocalStorage();
    editingDay = null;
    renderDestinationDayBar(progId);
    focusSelectedItineraryDay(progId);
}

function addInlineDayActivite(progId, date) {
    if (!requireEditor()) return;
    const idSuffix = progId + '_' + safeId(date);
    const timeInput = document.getElementById('inline-act-heure-' + idSuffix);
    const nameInput = document.getElementById('inline-act-texte-' + idSuffix);
    if (reportActivityErrors(timeInput, nameInput)) return;
    const heure = timeInput.value.trim();
    const texte = nameInput.value.trim();
    const lien = document.getElementById('inline-act-lien-' + idSuffix).value.trim();
    if (!heure || !texte) return;
    const prog = appData.programme.find(p => p.id === progId);
    if (!prog) return;
    if (!prog.activites) prog.activites = [];
    prog.activites.push({ id: newItemId(), date: date, heure: heure, texte: texte, lien: lien });
    saveToLocalStorage();
    renderProgramme();
    renderDashboardSummary();
}

function deleteDayActivite(progId, date, activiteId) {
    if (!requireEditor()) return;
    const prog = appData.programme.find(p => p.id === progId);
    const activity = prog?.activites?.find(a => a.id === activiteId);
    if (!activity) return;
    deleteWithUndo(deletedLabel(activity, 'Supprimé : activité'), ['programme'], () => {
        const target = appData.programme.find(p => p.id === progId);
        target.activites = (target.activites || []).filter(a => a.id !== activiteId);
    }, refreshItineraryViews);
}

let editingActivite = null; // id de l'activité en cours de modification, ou null

function startEditActivite(progId, activiteId) {
    editingActivite = activiteId;
    renderDestinationDayBar(progId);
    document.getElementById(`edit-act-heure-${activiteId}`)?.focus();
}

function cancelEditActivite(progId) {
    const activiteId = editingActivite;
    editingActivite = null;
    renderDestinationDayBar(progId);
    focusItineraryActivity(activiteId);
}

function saveEditActivite(progId, activiteId) {
    if (!requireEditor()) return;
    const prog = appData.programme.find(p => p.id === progId);
    const act = (prog?.activites || []).find(a => a.id === activiteId);
    const timeInput = document.getElementById('edit-act-heure-' + activiteId);
    const nameInput = document.getElementById('edit-act-texte-' + activiteId);
    const endInput = document.getElementById('edit-act-fin-' + activiteId);
    if (reportActivityErrors(timeInput, nameInput, act?.heure, endInput)) return;
    const heure = timeInput.value.trim();
    const texte = nameInput.value.trim();
    const lien = document.getElementById('edit-act-lien-' + activiteId).value.trim();
    if (!heure || !texte) return;
    if (!prog || !act) return;
    if (act.lien !== lien) delete act.position; // autre lien, autre lieu
    act.heure = heure;
    if (endInput) setActivityEnd(act, endInput.value.trim());
    act.texte = texte;
    act.lien = lien;
    saveToLocalStorage();
    editingActivite = null;
    renderDestinationDayBar(progId);
    focusItineraryActivity(activiteId);
}

// Après « Enregistrer » ou « Annuler », le focus va sur l'activité (T18).
function focusItineraryActivity(activiteId) {
    [...document.querySelectorAll('[data-itinerary-map-activity]')]
        .find(button => button.dataset.itineraryMapActivity === String(activiteId))?.focus({ preventScroll: true });
}

// Affiche les dates de la ville choisie puis le planning de la date sélectionnée.
function renderDestinationDayBar(progId) {
    const container = document.getElementById('itinerary-selected-stage');
    if (!container) return;
    const prog = appData.programme.find(p => p.id === progId);
    if (!prog) return;

    // Seulement pour une ancienne étape qui n'a jamais eu de liste : une journée supprimée ne doit pas revenir (T69).
    if (!Array.isArray(prog.jours) && prog.dateStart && prog.dateEnd) {
        const generatedDays = itineraryDatesBetween(prog.dateStart, prog.dateEnd);
        if (generatedDays.length) {
            prog.jours = generatedDays;
            saveToLocalStorage();
        }
    }
    const jours = sortedItineraryDays(prog);
    if (!jours.includes(selectedItineraryDayByProgramme[progId])) {
        selectedItineraryDayByProgramme[progId] = bestItineraryDay(prog);
    }
    const selectedDate = selectedItineraryDayByProgramme[progId] || '';
    const selectedSuffix = selectedDate ? `${progId}_${safeId(selectedDate)}` : '';
    const progMapsUrl = mapsOpenLink(prog.maps);
    const activitiesOf = date => (prog.activites || []).filter(activity => activity.date === date).sort((a, b) => timeSortKey(a.heure).localeCompare(timeSortKey(b.heure)));
    const checksOf = activities => dayAlerts(activities.map(activity => ({ clock: timeToPickerValue(activity.heure), end: timeToPickerValue(activity.heureFin), name: activity.texte, position: parsePosition(activity.position || extractLatLng(activity.lien)) })));
    let dayChecks = checksOf([]);

    const daysHtml = jours.length ? jours.map((date, index) => {
        const parsed = resolveTripDate(date);
        const weekday = parsed ? parsed.toLocaleDateString('fr-FR', { weekday: 'short' }).replace('.', '') : 'jour';
        const dayNumber = parsed ? parsed.toLocaleDateString('fr-FR', { day: '2-digit' }) : String(index + 1).padStart(2, '0');
        const month = parsed ? parsed.toLocaleDateString('fr-FR', { month: 'short' }).replace('.', '') : date;
        const dayActivities = activitiesOf(date);
        const activityCount = dayActivities.length;
        const needsCheck = checksOf(dayActivities).hasAlert;
        const chosen = date === selectedDate;
        // Journée hors des dates du séjour ou de l'étape (T6) : icône visible ; le texte rejoint le nombre d'activités,
        // déjà lu par les lecteurs d'écran et caché à l'écran sur la page Itinéraire.
        const outside = itineraryDayOutside(prog, date);
        return `
            <button type="button" id="itinerary-day-${progId}-${safeId(date)}" class="itinerary-date-card${chosen ? ' is-selected' : ''}${outside ? ' is-outside' : ''}" ${actionAttrs('selectItineraryDay', [progId, date])} aria-pressed="${chosen}">
                <span class="itinerary-date-weekday">${esc(weekday)}</span>
                <span class="itinerary-date-main"><strong>${esc(dayNumber)}</strong><span>${esc(month)}</span></span>
                <span class="itinerary-date-activity-count">${activityCount} activité${activityCount === 1 ? '' : 's'}${outside ? `, ${esc(ITINERARY_OUTSIDE_LABELS[outside])}` : ''}${needsCheck ? ', horaires à vérifier' : ''}</span>
                ${outside || needsCheck ? '<i class="fa-solid fa-triangle-exclamation itinerary-date-outside-icon" aria-hidden="true"></i>' : ''}
            </button>
        `;
    }).join('') : '';

    let activitiesHtml = '';
    let selectedDayActivities = [];
    if (selectedDate) {
        selectedDayActivities = activitiesOf(selectedDate);
        dayChecks = checksOf(selectedDayActivities);
        selectedDayActivities.forEach((activity, index) => {
            if (editingActivite === activity.id) {
                activitiesHtml += `
                    <div class="itinerary-activity-edit">
                        <div class="field-required-note">Heure et nom obligatoires</div>
                        ${timePickerPairHtml(`edit-act-heure-${activity.id}`, activity.heure, 'Heure', true, 'Heure de début', 'Début')}
                        ${timePickerPairHtml(`edit-act-fin-${activity.id}`, activity.heureFin || '', 'Facultatif', false, 'Heure de fin, facultative', 'Fin')}
                        <input type="text" id="edit-act-texte-${activity.id}" value="${esc(activity.texte)}" placeholder="Nom de l’activité" aria-label="Nom de l’activité" aria-required="true">
                        <input type="text" id="edit-act-lien-${activity.id}" value="${esc(activity.lien || '')}" placeholder="Lien Maps ou coordonnées" aria-label="Lien Maps ou coordonnées, facultatif">
                        <div class="itinerary-edit-actions">
                            <button ${actionAttrs('saveEditActivite', [progId, activity.id])}>Enregistrer</button>
                            <button ${actionAttrs('cancelEditActivite', [progId])}>Annuler</button>
                        </div>
                    </div>
                `;
                return;
            }
            const activityMapUrl = mapsOpenLink(activity.lien);
            const step = dayChecks.between[index]; // <div> et pas <p> : en mode sombre, l'ancien CSS force la couleur des <p>
            // Toucher l'activité la montre sur la carte du séjour ; une seule icône ouvre Google Maps.
            activitiesHtml += `${step ? `<div class="itinerary-walk${step.isAlert ? ' is-alert' : ''}"><i class="fa-solid ${step.isAlert ? 'fa-triangle-exclamation' : 'fa-person-walking'}" aria-hidden="true"></i>${esc(step.text)}</div>` : ''}
                <article class="itinerary-activity">
                    <button type="button" class="itinerary-activity-main" ${actionAttrs('showStageOnMap', [progId, activity.id])} data-itinerary-map-activity="${esc(activity.id)}" title="Voir sur la carte">
                        <time class="itinerary-activity-time">${esc(activity.heure || '—')}${activity.heureFin ? `<small> – ${esc(activity.heureFin)}</small>` : ''}</time>
                        <span class="itinerary-activity-dot" aria-hidden="true"></span>
                        <span class="itinerary-activity-tile" aria-hidden="true"><i class="fa-solid fa-location-dot"></i></span>
                        <span class="itinerary-activity-text">${esc(activity.texte)}</span>
                    </button>
                    ${commentBadgeHtml('activite', activity.id, activity.texte, false)}
                    ${activityMapUrl ? `<a href="${activityMapUrl}" target="_blank" rel="noopener" class="activity-link-btn" aria-label="${esc(`Ouvrir « ${activity.texte} » dans Google Maps`)}" title="Ouvrir dans Google Maps"><i class="fa-solid fa-arrow-up-right-from-square" aria-hidden="true"></i></a>` : ''}
                    <button type="button" class="itinerary-activity-move" ${actionAttrs('openMoveActivity', [progId, activity.id])} aria-label="${esc(`Déplacer « ${activity.texte} » à un autre jour`)}" title="Déplacer : touche, ou fais glisser sur une date"><i class="fa-solid fa-grip-vertical" aria-hidden="true"></i></button>
                </article>
            `;
        });
        if (!activitiesHtml) activitiesHtml = `<p class="itinerary-empty-activity">Aucune activité prévue. Ajoute une idée à ton planning.</p>`;
    } else {
        activitiesHtml = `<div class="itinerary-plan-empty"><span class="itinerary-empty-icon"><i class="fa-solid fa-wand-magic-sparkles" aria-hidden="true"></i></span><strong>Aucune journée pour cette étape</strong><p>Ajoute une journée pour y noter tes activités.</p><button type="button" class="ep-btn-tonal" ${actionAttrs('openItineraryEditor')}>Ajouter une journée</button></div>`;
    }

    // Journée choisie hors des dates (T6) : on le dit sous son titre, avec de quoi la déplacer ou la supprimer.
    // Une <div> et pas un <p> : en mode sombre, l'ancien CSS force la couleur des <p> de la page.
    const selectedOutside = selectedDate ? itineraryDayOutside(prog, selectedDate) : '';
    const outsideRange = selectedOutside === 'trip'
        ? shortItineraryRange(dateToStoredValue(appData.tripStart), dateToStoredValue(appData.tripEnd))
        : shortItineraryRange(prog.dateStart, prog.dateEnd);
    const outsideNote = selectedOutside ? `
        <div class="itinerary-outside-note">
            <i class="fa-solid fa-triangle-exclamation" aria-hidden="true"></i>
            <span class="itinerary-outside-text">Cette journée est ${esc(ITINERARY_OUTSIDE_LABELS[selectedOutside])} (${esc(outsideRange)}).</span>
            <span class="itinerary-outside-actions">
                <button type="button" ${actionAttrs('startEditDay', [progId, selectedDate])} aria-label="${esc(`Changer la date du ${itineraryDayText(selectedDate)}`)}">Changer la date</button>
                <button type="button" ${actionAttrs('deleteDay', [progId, selectedDate])} aria-label="${esc(`Supprimer la journée du ${itineraryDayText(selectedDate)}`)}">Supprimer</button>
            </span>
        </div>` : '';
    const routeModeKey = `${progId}|${selectedDate}`;
    const selectedRouteMode = selectedItineraryRouteModeByDay[routeModeKey] || 'walking';
    const dayTools = selectedDate ? (editingDay === `${progId}|${selectedDate}` ? `
        <div class="itinerary-day-edit">
            ${datePickerPairHtml(`edit-day-date-${selectedSuffix}`, itineraryDayText(selectedDate), 'Choisir une date')}
            <button ${actionAttrs('saveEditDay', [progId, selectedDate])}>Enregistrer</button>
            <button ${actionAttrs('cancelEditDay', [progId])}>Annuler</button>
        </div>
    ` : `
        <div class="itinerary-plan-heading">
            <div><h3>${esc(itineraryFullDate(selectedDate))}</h3><p class="itinerary-plan-stay"><i class="fa-solid fa-bed" aria-hidden="true"></i>${esc(prog.hotel || 'Hébergement à choisir')}</p></div>
            ${buildDayDirectionsUrl(selectedDayActivities, prog.ville, selectedRouteMode) ? `<div class="itinerary-route-controls"><label class="itinerary-route-mode-label" for="itinerary-route-mode-${safeId(progId)}"><span>Mode</span><select id="itinerary-route-mode-${safeId(progId)}" class="itinerary-route-mode" ${actionAttrs('changeItineraryRouteMode', [progId], { event: 'change', value: true })}><option value="walking" ${selectedRouteMode === 'walking' ? 'selected' : ''}>À pied</option><option value="driving" ${selectedRouteMode === 'driving' ? 'selected' : ''}>Voiture</option><option value="bicycling" ${selectedRouteMode === 'bicycling' ? 'selected' : ''}>Vélo</option><option value="transit" ${selectedRouteMode === 'transit' ? 'selected' : ''}>Transports</option></select></label><a id="itinerary-day-route-link-${safeId(progId)}" class="itinerary-day-map-link" title="Ouvrir le trajet dans Google Maps" href="${esc(buildDayDirectionsUrl(selectedDayActivities, prog.ville, selectedRouteMode))}" target="_blank" rel="noopener noreferrer"><i class="fa-solid fa-route" aria-hidden="true"></i><span>Trajet du jour</span></a></div>` : ''}
        </div>
        ${outsideNote}
        ${dayChecks.busy ? `<div class="itinerary-outside-note"><i class="fa-solid fa-triangle-exclamation" aria-hidden="true"></i><span class="itinerary-outside-text">${esc(dayChecks.busy)}</span></div>` : ''}
    `) : '';

    container.innerHTML = `
        <section class="itinerary-day-picker-section" id="itinerary-day-choice">
            <div class="itinerary-section-title"><div><h2>Choisis ta journée</h2></div><span class="itinerary-day-total">${jours.length} jour${jours.length > 1 ? 's' : ''}${progMapsUrl ? ` · <a class="itinerary-stage-map-link" href="${progMapsUrl}" target="_blank" rel="noopener" aria-label="${esc(`Carte de l’étape ${prog.ville || ''} · Google Maps`)}">Carte de l’étape</a>` : ''}</span></div>
            <div class="itinerary-date-rail" role="group" aria-label="Dates de cette étape">${daysHtml}</div>
        </section>
        <section class="itinerary-day-plan">
            ${dayTools}
            <div class="itinerary-activities">${activitiesHtml}<div class="itinerary-day-actions">${selectedDate ? `<button type="button" class="itinerary-add-activity" ${actionAttrs('addActivityForDay', [progId, selectedDate])}><i class="fa-solid fa-plus" aria-hidden="true"></i> Ajouter une activité ce jour</button>` : ''}<button type="button" class="itinerary-add-activity" ${actionAttrs('showStageOnMap', [progId])}><i class="fa-solid fa-map" aria-hidden="true"></i> Voir sur la carte</button></div></div>
        </section>
    `;
    syncPickerControls(container);
}

export function renderProgramme() {
    const list = document.getElementById('programme-list');
    renderTripMap(); // ici : le choix Planning / Carte suit aussi l'ouverture du site et la première étape ajoutée
    focusInitialItineraryDay();
    const programmes = appData.programme || [];
    if (!programmes.length) {
        list.innerHTML = `<div class="empty-state"><span class="empty-state-icon"><i class="fa-solid fa-map-location-dot"></i></span><h3>Le séjour commence ici</h3><p>Ajoute ta première étape, choisis tes dates, puis construis le planning journée par journée.</p><button ${actionAttrs('openAddProgrammeModal')}>Ajouter ma première étape</button></div>`;
        renderDashboardSummary();
        return;
    }

    const selectedProgramme = programmes.find(prog => prog.id === selectedItineraryProgrammeId) || programmes[0];
    selectedItineraryProgrammeId = selectedProgramme.id;
    // Étapes en onglets (référence visuelle) : la ville et ses dates ; l'étape
    // choisie passe en violet. Le nombre de jours et d'activités reste annoncé.
    const cityCards = programmes.map((prog, index) => {
        const active = prog.id === selectedProgramme.id;
        const dateRange = shortItineraryRange(prog.dateStart, prog.dateEnd);
        const dayCount = (prog.jours || []).length;
        const activityCount = (prog.activites || []).length;
        const summary = `Étape ${index + 1} : ${prog.ville}, ${dateRange} · ${dayCount} jour${dayCount === 1 ? '' : 's'} · ${activityCount} activité${activityCount === 1 ? '' : 's'}`;
        return `
            <article class="itinerary-city-slide${active ? ' is-active' : ''}">
                <button type="button" class="itinerary-city-card" data-itinerary-destination="${esc(prog.id)}" ${actionAttrs('selectItineraryDestination', [prog.id])} aria-pressed="${active}" aria-label="${esc(summary)}">
                    <strong>${esc(prog.ville)}</strong>
                    <span class="itinerary-city-dates">${esc(dateRange)}</span>
                </button>
            </article>
        `;
    }).join('');

    list.innerHTML = `
        <div class="itinerary-planner">
            <div class="itinerary-city-carousel" id="itinerary-city-choice" role="group" aria-label="Étapes du voyage">${cityCards}</div>
            <div id="itinerary-selected-stage" class="itinerary-selected-stage"></div>
        </div>
    `;
    renderDestinationDayBar(selectedProgramme.id);
    renderDashboardSummary();
}

async function saveProgramme() {
    if (!requireEditor()) return;
    const editId = document.getElementById('prog-edit-id').value;
    const villeInput = document.getElementById('prog-ville');
    const hotelInput = document.getElementById('prog-hotel');
    const ville = villeInput.value.trim();
    const hotel = hotelInput.value.trim();
    const startInput = document.getElementById('prog-date-start');
    const endInput = document.getElementById('prog-date-end');
    // Champ vide (T4), dates illisibles ou fin avant le début (T5) : message sous le champ, rien n'est enregistré.
    // En modification, une date déjà enregistrée et non modifiée est gardée telle quelle.
    const saved = editId ? appData.programme.find(p => p.id === parseInt(editId)) : null;
    if (reportFieldErrors([
        [villeInput, ville ? '' : 'Indique la ville ou le lieu.'],
        [hotelInput, hotel ? '' : 'Indique l’hébergement ou une adresse.'],
        [startInput, itineraryFieldError(startInput, 'date', 'Indique la date de début.', saved && itineraryDayText(saved.dateStart))],
        [endInput, itineraryFieldError(endInput, 'date', 'Indique la date de fin.', saved && itineraryDayText(saved.dateEnd))]
    ])) return;
    const datesChanged = !saved || startInput.value.trim() !== itineraryDayText(saved.dateStart) || endInput.value.trim() !== itineraryDayText(saved.dateEnd);
    if (datesChanged && itineraryEndBeforeStart(startInput.value, endInput.value)) {
        showFieldError(endInput, ITINERARY_RANGE_ERROR);
        endInput.focus();
        return;
    }
    const dateStart = dateToItineraryValue(startInput.value);
    const dateEnd = usesFullDates() ? endAfterStart(dateStart, dateToItineraryValue(endInput.value)) : dateToItineraryValue(endInput.value);
    const maps = document.getElementById('prog-maps').value;

    // Nouvelles dates d'une étape qui a déjà des journées (T6) : rien n'est supprimé. Même durée : on propose de tout
    // décaler ; sinon on garde les journées, on ajoute les nouvelles, et on signale celles qui tombent dehors.
    let dayPlan = null;
    let shiftDays = false;
    if (ville && hotel && dateStart && dateEnd && saved && (saved.jours || []).length && (dateStart !== saved.dateStart || dateEnd !== saved.dateEnd)) {
        dayPlan = itineraryStepDayPlan(saved, dateStart, dateEnd);
        if (dayPlan.canShift) {
            const shownData = appData;
            // Échap ou un toucher sur le fond : retour à la fenêtre de l'étape, avec la saisie, sans rien enregistrer
            // (« Garder les journées » est un vrai choix, pas une façon de fermer la question).
            shiftDays = await askConfirm({ ...itineraryShiftQuestion(saved, dayPlan, dateStart, dateEnd), dismissValue: null });
            if (shiftDays === null) return;
            // Pendant la question, une mise à jour peut arriver ou un autre séjour s'ouvrir : on n'enregistre rien,
            // et la fenêtre reste ouverte avec la saisie.
            if (appData !== shownData || !appData.programme.includes(saved)) {
                showMessage({ title: 'Rien n’a été enregistré', message: 'Le séjour affiché a changé pendant la question (mise à jour reçue ou autre séjour). Vérifie l’étape, puis enregistre de nouveau.' });
                return;
            }
        }
    }

    if (ville && hotel && dateStart && dateEnd) {
        if (editId) {
            const item = appData.programme.find(p => p.id === parseInt(editId));
            if (item) {
                if (item.ville !== ville || (item.maps || '') !== maps) delete item.position; // autre ville, autre lieu
                item.ville = ville;
                item.hotel = hotel;
                item.dateStart = dateStart;
                item.dateEnd = dateEnd;
                item.maps = maps;
                if (!(item.jours || []).length) item.jours = itineraryDatesBetween(dateStart, dateEnd);
                else if (dayPlan && shiftDays) {
                    applyItineraryDayMoves(item, dayPlan.moves);
                    const selectedDay = selectedItineraryDayByProgramme[item.id];
                    if (dayPlan.moves.has(selectedDay)) selectedItineraryDayByProgramme[item.id] = dayPlan.moves.get(selectedDay);
                } else if (dayPlan) addNewItineraryDays(item, dayPlan);
            }
        } else {
            const jours = itineraryDatesBetween(dateStart, dateEnd);
            appData.programme.push({
                id: newItemId(),
                ville: ville,
                hotel: hotel,
                dateStart: dateStart,
                dateEnd: dateEnd,
                maps: maps,
                jours,
                activites: []
            });
        }

        saveToLocalStorage();
        const savedProgramme = editId ? appData.programme.find(item => item.id === parseInt(editId)) : appData.programme[appData.programme.length - 1];
        if (savedProgramme) {
            selectedItineraryProgrammeId = savedProgramme.id;
            if (!(savedProgramme.id in selectedItineraryDayByProgramme)) {
                selectedItineraryDayByProgramme[savedProgramme.id] = bestItineraryDay(savedProgramme);
            }
        }
        buildChecklistSelector();
        renderProgramme();
        renderDashboardSummary();
        closeModal('modal-programme');
        if (dayPlan && !dayPlan.canShift && dayPlan.outsideDays.length) showMessageAfterModal(itineraryStepOutsideMessage(dayPlan));
    }
}

// Boutons et champs de cette page (data-action), ajoutés à la liste ACTIONS d'app.js.
export const ITINERAIRE_ACTIONS = {
    openAddProgrammeModal,
    openEditProgrammeModal,
    saveProgramme,
    selectItineraryDestination,
    selectItineraryDay,
    changeItineraryRouteMode,
    openMoveActivity,
    chooseActivityDay,
    addActivityForDay,
    openItineraryEditor,
    openAddProgrammeFromEditor,
    selectManagedDestination,
    selectManagedDay,
    editManagedDestination,
    deleteManagedDestination,
    addManagedDay,
    editManagedDay,
    deleteManagedDay,
    addManagedActivity,
    editManagedActivity,
    deleteManagedActivity,
    addDayToDestination,
    deleteDay,
    startEditDay,
    cancelEditDay,
    saveEditDay,
    addInlineDayActivite,
    deleteDayActivite,
    startEditActivite,
    cancelEditActivite,
    saveEditActivite
};
