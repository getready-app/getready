// Champs des formulaires : dates et heures à saisir, messages d’erreur sous un champ.
import { esc } from './textes.js?v=310';
import { BOOKING_DATE_FIELDS, dateToBookingValue, dateToPickerValue, dateToStoredValue, parsePickerDate, timeToPickerValue, usesFullDates } from './dates.js?v=310';

export function syncDateText(input) {
    clearFieldError(input);
    clearRangeErrorAfterStartChange(input);
    const picker = document.getElementById(input.dataset.datePicker);
    if (picker) picker.value = dateToPickerValue(parsePickerDate(input.value));
}

export function syncDatePicker(picker) {
    const input = document.getElementById(picker.dataset.dateText);
    if (input && picker.value) {
        input.value = BOOKING_DATE_FIELDS.includes(input.id) || usesFullDates() ? dateToBookingValue(picker.value) : dateToStoredValue(picker.value);
        clearFieldError(input);
        clearRangeErrorAfterStartChange(input);
    }
}

// « La fin est avant le début. » est écrit sous la date de fin, mais l'erreur venait souvent de la date de début :
// la corriger efface aussi ce message (le prochain « Enregistrer » revérifie). Une date de fin illisible reste signalée.
function clearRangeErrorAfterStartChange(input) {
    if (input?.id !== 'prog-date-start') return;
    if (document.getElementById('prog-date-end-error')?.textContent === ITINERARY_RANGE_ERROR) {
        clearFieldError(document.getElementById('prog-date-end'));
    }
}

export function syncTimeText(input) {
    clearFieldError(input);
    const picker = document.getElementById(input.dataset.timePicker);
    if (picker) picker.value = timeToPickerValue(input.value);
}

export function syncTimePicker(picker) {
    const input = document.getElementById(picker.dataset.timeText);
    if (input) {
        input.value = picker.value;
        clearFieldError(input);
    }
}

export function syncPickerControls(root = document) {
    root.querySelectorAll('[data-date-picker]').forEach(syncDateText);
    root.querySelectorAll('[data-time-picker]').forEach(syncTimeText);
}

// --- Message sous un champ (T5) ---
// Comme le champ des fenêtres de l'appli (js/dialogs.js) : bordure rouge (aria-invalid),
// texte relié au champ (aria-describedby) et lu aussitôt (role="alert"). Le message se
// place sous la paire champ + « Choisir », et disparaît dès qu'on corrige le champ.
// Une <div> et pas un <p> : en mode sombre, l'ancien CSS force la couleur des <p> de la page.
export function showFieldError(input, message) {
    if (!input) return;
    clearFieldError(input);
    const error = document.createElement('div');
    error.className = 'field-error';
    error.setAttribute('role', 'alert');
    error.textContent = message;
    (input.closest('.picker-pair') || input.closest('.budget-amount-row') || input.closest('.budget-beneficiary-option') || input).after(error);
    error.id = `${input.id}-error`;
    const describedBy = (input.getAttribute('aria-describedby') || '').split(/\s+/).filter(Boolean);
    input.setAttribute('aria-describedby', [...describedBy, error.id].join(' '));
    input.setAttribute('aria-invalid', 'true');
}

export function clearFieldError(input) {
    if (!input?.id) return;
    const errorId = `${input.id}-error`;
    document.getElementById(errorId)?.remove();
    input.removeAttribute('aria-invalid');
    const describedBy = (input.getAttribute('aria-describedby') || '').split(/\s+/).filter(token => token && token !== errorId);
    if (describedBy.length) input.setAttribute('aria-describedby', describedBy.join(' '));
    else input.removeAttribute('aria-describedby');
}

// --- Champ obligatoire vide (T4) ---
// « Enregistrer » ne s'arrête plus en silence. entries : [champ, message] dans l'ordre de la fenêtre, message vide
// si le champ est bon. Tous les messages sont affichés, le focus va sur le premier champ à corriger.
export function reportFieldErrors(entries) {
    entries.forEach(([input, message]) => (message ? showFieldError(input, message) : clearFieldError(input)));
    const first = entries.find(([, message]) => message);
    first?.[0]?.focus();
    return Boolean(first);
}

// Dès que la personne corrige le champ, son message disparaît. Seulement les messages de showFieldError :
// js/dialogs.js gère celui de ses propres fenêtres.
export function clearFieldErrorOnEdit(input) {
    if (!input?.id) return;
    if (document.getElementById(`${input.id}-error`)?.classList.contains('field-error')) clearFieldError(input);
    // Départ et retour du séjour se vérifient ensemble : corriger l'un efface aussi le message de l'autre.
    if (input.id === 'edit-trip-start') clearFieldError(document.getElementById('edit-trip-end'));
    if (input.id === 'edit-trip-end') clearFieldError(document.getElementById('edit-trip-start'));
}

// Champs remplis par l'appli (recherche de vol, e-mail analysé) : aucun événement de saisie n'efface leur message.
export function clearFilledFieldErrors(root) {
    root?.querySelectorAll?.('[aria-invalid="true"]').forEach(input => {
        if (String(input.value || '').trim()) clearFieldError(input);
    });
}

// --- Dates et heures de l'itinéraire (T5) ---
// Une date ou une heure que l'appli ne sait pas lire n'est plus enregistrée telle quelle
// (journée « abc », activité à « demain ») : message sous le champ, rien n'est enregistré.
// Un champ vide reçoit le message missingMessage (T4). Une valeur déjà enregistrée et non
// modifiée est gardée telle quelle, même illisible : on ne touche pas aux anciennes données.
const ITINERARY_DATE_ERROR = 'Date non reconnue : écris 24/01 ou 24 janv.';
const ITINERARY_TIME_ERROR = 'Heure non reconnue : écris 14:30';
export const ITINERARY_RANGE_ERROR = 'La fin est avant le début.';

export function itineraryFieldError(input, kind, missingMessage, storedValue = null) {
    const value = String(input?.value || '').trim();
    if (!value) return missingMessage;
    if (storedValue !== null && storedValue !== undefined && value === String(storedValue).trim()) return '';
    if (kind === 'time' ? timeToPickerValue(value) : parsePickerDate(value)) return '';
    return kind === 'time' ? ITINERARY_TIME_ERROR : ITINERARY_DATE_ERROR;
}

// Formulaires d'activité (Gérer l'itinéraire et page) : l'heure et le nom sont obligatoires.
// Heure de fin, facultative : après le début, ou dans la nuit pour une soirée (22:00 – 01:00).
function activityEndError(start, end) {
    if (!String(end || '').trim()) return '';
    const [from, to] = [timeToPickerValue(start), timeToPickerValue(end)];
    if (!to) return ITINERARY_TIME_ERROR;
    return !from || to > from || (from >= '18:00' && to <= '06:00') ? '' : 'L’heure de fin doit être après l’heure de début.';
}

export function setActivityEnd(activity, end) {
    if (end) activity.heureFin = end;
    else delete activity.heureFin;
}

export function reportActivityErrors(timeInput, nameInput, storedTime = null, endInput = null) {
    const timeError = itineraryFieldError(timeInput, 'time', 'Indique l’heure, par exemple 14:30.', storedTime);
    return reportFieldErrors([
        [timeInput, timeError],
        ...(endInput ? [[endInput, timeError ? '' : activityEndError(timeInput.value, endInput.value)]] : []),
        [nameInput, nameInput?.value.trim() ? '' : 'Indique le nom de l’activité.']
    ]);
}

export function datePickerPairHtml(id, value = '', placeholder = 'Ex. : 16 avr.') {
    const pickerId = `${id}-picker`;
    return `<div class="picker-pair date-picker-pair compact">
        <input type="text" id="${esc(id)}" value="${esc(value)}" placeholder="${esc(placeholder)}" aria-label="Saisir une date" data-action="syncDateText" data-action-event="input" data-action-target data-date-picker="${esc(pickerId)}">
        <label class="picker-companion"><span>Choisir</span><input type="date" id="${esc(pickerId)}" data-action="syncDatePicker" data-action-event="change" data-action-target data-date-text="${esc(id)}" aria-label="Choisir une date"></label>
    </div>`;
}

export function timePickerPairHtml(id, value = '', placeholder = '09:15', required = false, label = 'Saisir une heure', caption = '') {
    const pickerId = `${id}-picker`;
    return `<div class="picker-pair time-picker-pair compact"${caption ? ` data-caption="${esc(caption)}"` : ''}>
        <input type="text" id="${esc(id)}" value="${esc(value)}" placeholder="${esc(placeholder)}" aria-label="${esc(label)}"${required ? ' aria-required="true"' : ''} data-action="syncTimeText" data-action-event="input" data-action-target data-time-picker="${esc(pickerId)}">
        <label class="picker-companion"><span>Choisir</span><input type="time" id="${esc(pickerId)}" data-action="syncTimePicker" data-action-event="change" data-action-target data-time-text="${esc(id)}" aria-label="Choisir une heure"></label>
    </div>`;
}
