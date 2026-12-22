import {
    configureCurrency,
    convertCurrency,
    currencyOptionsHTML,
    formatCurrency,
    updateCurrencyConverter,
    swapCurrencies,
    setBudgetBaseCurrency,
    fetchExchangeRate,
    populateCurrencySelectors
} from './currency.js?v=308';
// Fenêtres de l'appli (M9) : chargées avant ./firebase-sync.js, qui les trouve dans window.getReadyDialogs.
import { askConfirm, askText, showMessage } from './dialogs.js?v=308';
import { describeFocus, findFocus, isFocusLost, isReachable, keepFocus, regionHeading } from './focus.js?v=308';
import { addPieces, configurePieces, forgetPieces, openPiece, pickPiece, pieceMarkHtml, piecesHtml, preparePieceEditor, refreshPieces, removePiece, savePieceDraft, sharePiece } from './pieces.js?v=308';
import { dayPlan, directionsUrl, findPhone, placeInMapsLink, todayHtml, tripDay, whenText } from './aujourdhui.js?v=308';
import { createTripMap, formatPosition, mapView, parsePosition, searchPlaces, suggestedQuery, tripPlaces, walkEstimate } from './carte.js?v=308';
import { dayAlerts } from './alertes.js?v=308';
import { addComment, cleanComment, commentCount, commentsOf, removeComment, retarget, timeLabel, toggleThumb, withoutTarget } from './commentaires.js?v=308';
import { cleanWish, placeWish, wishesForVote, WISH_MAX } from './envies.js?v=308';
import { castBallot, cleanVoteDraft, closeVote, removeBallot, VOTE_LIMITS, voteResults, waitingVotes } from './votes.js?v=308';
import { tripReminders } from './rappels.js?v=308';
import { GROUP_EVENTS_MAX, groupEvents, groupItemKeys, isChannelToken, keyBytes, newDeviceId, pushReminders, pushSupport } from './notifications.js?v=308';
import { budgetReportHtml, tripBookHtml } from './carnet-pdf.js?v=308';
import { copyTitle, copyTrip, groupTrips, nextThing } from './mes-sejours.js?v=308';
import { DOCUMENT_TYPES, documentRows, documentTitle, isExpiryDay, looksLikeNumber, rowsToCheck } from './documents-voyage.js?v=308';
import { alertText, categoriesOverTotal, cleanLimits, convertLimits, LIMIT_CATEGORIES, limitAlerts, limitRows, limitText } from './plafonds.js?v=308';
import { addDays, buildNewTrip, checkNewTrip, MAX_STOPS, nextArrival, splitPeople, suggestedTasks } from './nouveau-sejour.js?v=308';
import { isFarFromFrance, isOutsideEurope, tripIdeas, tripWeather } from './idees-preparatifs.js?v=308';
import { activitiesLine, reviewDays, reviewFacts, reviewMoment, settlementText, unpaidNote } from './bilan.js?v=308';
import { CHECKED, COUNTRIES, countryNames, countrySources, countryTimes, isOutdated, plugText, tripCountries } from './pays.js?v=308';
import { findModel, MODELS, modelExpenses, modelHint, modelNotes, modelTasks } from './modeles-sejour.js?v=308';
import { readProfile, writeProfile } from './profil.js?v=308';
import { calendarInstant, deviceShift, durationLabel, instant, placeZone, sureZone, travelTimes } from './fuseaux.js?v=308';
import { moveActivityTo, startActivityDrag } from './deplacement.js?v=308';
import { pickLoginPhoto, resetLoginPhoto, restoreLoginPhoto, setLoginPhoto } from './photo-connexion.js?v=308';
import { lignesEtat, repond, texteAide } from './etat-service.js?v=308';
import { alerteDate, lireConfirmation, TYPES as IMPORT_TYPES } from './import-reservation.js?v=308';
import { convertItinerary, alignVersions, endAfterStart, followTripDates, FULL_DATES, fullDatesOpen } from './dates-itineraire.js?v=308';
import { countAdditions, OLD_DEMO_KEY, readOldDemo, setAsideOldDemo } from './ancienne-demo.js?v=308';
import './lien-lecture.js?v=308'; // avant firebase-sync.js : window.getReadyReadLinks
import './firebase-sync.js?v=308';

/**
 * Cap Commun — client application module.
 * State, rendering and actions live here. UI interactions use delegated events.
 */
// Échappe les caractères HTML pour éviter l'injection de scripts (XSS) via les données saisies
function esc(str) {
    if (str === null || str === undefined) return '';
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

// N'autorise que les liens http(s) — bloque javascript: et autres schémas dangereux dans les href
// Lien tapé sans « https:// » : complété ; autre chose qu'une adresse web : null, à signaler (T97).
function completeLink(value) {
    const link = String(value || '').trim();
    if (!link || /^https?:\/\/[^\s]+$/i.test(link)) return link;
    return /^[\p{L}\d-]+(\.[\p{L}\d-]+)+([:/?#]\S*)?$/u.test(link) ? `https://${link}` : null;
}

function safeUrl(url) {
    if (!url) return '';
    const trimmed = String(url).trim();
    if (/^https?:\/\//i.test(trimmed)) return esc(trimmed);
    return '';
}

// Affiche une date "31 août" sous forme de pastille jour/mois empilés
function dateBadgeHtml(dateStr) {
    if (!dateStr) return '<span class="card-date"></span>';
    const spaceIndex = dateStr.indexOf(' ');
    const day = spaceIndex === -1 ? dateStr : dateStr.slice(0, spaceIndex);
    const month = spaceIndex === -1 ? '' : dateStr.slice(spaceIndex + 1);
    return `
        <div class="date-badge">
            <span class="date-badge-day">${esc(day)}</span>
            ${month ? `<span class="date-badge-month">${esc(month)}</span>` : ''}
        </div>
    `;
}

// --- CARTE "AUJOURD'HUI" (Accueil) : convertit les dates en texte libre
// ("31 août", "1er sept.") en vraies dates pour trouver ce qui se passe
// aujourd'hui (ou le prochain événement) parmi vols/trains/activités.
function stripAccents(str) {
    return String(str).normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

const FR_MONTHS = [
    ['janv', 0], ['fevr', 1], ['mars', 2], ['avr', 3], ['mai', 4],
    ['juin', 5], ['juil', 6], ['aout', 7], ['sept', 8], ['oct', 9], ['nov', 10], ['dec', 11]
];

function parseFrenchDayMonth(dateStr) {
    if (!dateStr) return null;
    const cleaned = stripAccents(String(dateStr).toLowerCase()).replace(/[^a-z0-9\s]/g, ' ');
    const m = cleaned.match(/(\d{1,2})\s*(?:er)?\s+([a-z]+)(?:\s+(\d{4}))?/);
    if (!m) return null;
    const day = parseInt(m[1], 10);
    const monthWord = m[2];
    const found = FR_MONTHS.find(([prefix]) => monthWord.startsWith(prefix) || prefix.startsWith(monthWord));
    if (!found || day < 1 || day > 31) return null;
    return { day, month: found[1], year: m[3] ? parseInt(m[3], 10) : null };
}

// Construit une date locale en refusant les dates impossibles (31 févr., 31 avr.…).
function buildCalendarDate(year, monthIndex, day) {
    const date = new Date(year, monthIndex, day);
    return date.getFullYear() === year && date.getMonth() === monthIndex && date.getDate() === day ? date : null;
}

// Date complète sans ambiguïté : « 2027-01-02 » ou « 02/01/2027 ».
function parseExactDate(value) {
    const text = String(value || '').trim();
    const iso = text.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (iso) return buildCalendarDate(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3]));
    const numeric = text.match(/^(\d{1,2})[/. -](\d{1,2})[/. -](\d{4})$/);
    if (numeric) return buildCalendarDate(Number(numeric[3]), Number(numeric[2]) - 1, Number(numeric[1]));
    return null;
}

// Sans dates de séjour, une date sans année est la prochaine fois que ce jour
// revient : cette année si elle est à venir, sinon l'an prochain (vu le 18 déc.
// 2026, « 1er août » est le 1er août 2027). Une date passée depuis 30 jours au
// plus reste dans l'année en cours : le séjour est sans doute en cours, et ses
// journées doivent rester dans l'ordre. Lecture seulement : le texte enregistré
// (« 1 août ») ne change pas. On cherche jusqu'à 4 ans plus loin : le 29 février
// prend le prochain 29 février qui existe (vu le 18 déc. 2026 : 29 févr. 2028).
// Les autres dates s'arrêtent à la première année trouvée, comme avant.
const RECENT_PAST_DAYS = 30;

function upcomingDate(day, monthIndex) {
    const now = new Date();
    const oldestKept = new Date(now.getFullYear(), now.getMonth(), now.getDate() - RECENT_PAST_DAYS);
    for (let year = now.getFullYear() - 1; year <= now.getFullYear() + 4; year++) {
        const date = buildCalendarDate(year, monthIndex, day);
        if (date && date >= oldestKept) return date;
    }
    return null;
}

// Une date « jour + mois » sans année prend l'année qui la place pendant le
// séjour : pour un séjour du 28 déc. 2026 au 3 janv. 2027, « 2 janv. » est le
// 2 janvier 2027. Hors du séjour, on garde l'année la plus proche des dates du
// séjour ; sans dates de séjour, la prochaine occurrence (upcomingDate).
function inferTripDate(day, monthIndex, data) {
    const start = parseExactDate(data?.tripStart);
    const end = parseExactDate(data?.tripEnd);
    if (!start && !end) return upcomingDate(day, monthIndex);
    const from = start || end;
    const to = end && end >= from ? end : from;
    const years = [...new Set([from.getFullYear() - 1, from.getFullYear(), to.getFullYear(), to.getFullYear() + 1])];
    const candidates = years.map(year => buildCalendarDate(year, monthIndex, day)).filter(Boolean);
    // Une date qui n'existe pendant aucune année du séjour (29 févr. hors année
    // bissextile) est refusée plutôt que déplacée dans une autre année.
    if (!candidates.some(date => date.getFullYear() >= from.getFullYear() && date.getFullYear() <= to.getFullYear())) return null;
    const inside = candidates.find(date => date >= from && date <= to);
    if (inside) return inside;
    const distance = date => date < from ? from - date : date - to;
    return candidates.reduce((best, date) => distance(date) < distance(best) ? date : best);
}

// Point d'entrée unique pour lire une date saisie dans un séjour.
function resolveTripDate(value, data = typeof appData === 'undefined' ? null : appData) {
    const text = String(value || '').trim();
    if (!text) return null;
    if (/^\d{4}-\d{2}-\d{2}$/.test(text) || /^\d{1,2}[/. -]\d{1,2}[/. -]\d{4}$/.test(text)) return parseExactDate(text);
    const numeric = text.match(/^(\d{1,2})[/. -](\d{1,2})$/);
    if (numeric) return inferTripDate(Number(numeric[1]), Number(numeric[2]) - 1, data);
    const parts = parseFrenchDayMonth(text);
    if (!parts) return null;
    return parts.year ? buildCalendarDate(parts.year, parts.month, parts.day) : inferTripDate(parts.day, parts.month, data);
}

function parsePickerDate(value) {
    return resolveTripDate(value);
}

function dateToPickerValue(date) {
    if (!date) return '';
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}

function dateToStoredValue(value) {
    const date = parsePickerDate(value);
    return date ? date.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }) : String(value || '').trim();
}

// Itinéraire, deux formats (js/dates-itineraire.js) : « 5 janv. » (1) ou « 2028-01-05 » (2), selon le séjour. Une étape,
// ses journées et ses activités sont reliées par ce texte exact : toute écriture passe par ici, tout affichage par
// itineraryDayText (l'année n'est montrée que si elle serait mal devinée).
function usesFullDates() {
    return typeof appData !== 'undefined' && appData?.schemaVersion >= 2;
}

function dateToItineraryValue(value, full = usesFullDates()) {
    const date = full ? parsePickerDate(value) : null;
    return date ? dateToPickerValue(date) : dateToStoredValue(value);
}

function itineraryDayText(value) {
    const text = String(value ?? '').trim();
    return /^\d{4}-\d{2}-\d{2}$/.test(text) ? dateToBookingValue(text) : text;
}

// Date d'un vol, d'un trajet ou d'une réservation. Un billet a une vraie année : on l'écrit (« 5 janv. 2028 ») dès que
// la date courte serait relue dans une autre année, ou si le séjour n'a pas encore de dates (l'année devinée changerait
// avec le temps). Sinon la date reste courte (« 2 janv. »), comme avant. Une date déjà enregistrée et non retouchée
// n'est jamais réécrite : son année devinée n'est pas sûre. L'itinéraire a sa propre règle, juste au-dessus.
const BOOKING_DATE_FIELDS = ['vol-date', 'transport-date', 'billet-date'];

function dateToBookingValue(value, previous = '') {
    const text = String(value || '').trim();
    if (text && text === String(previous || '').trim()) return text;
    const short = dateToStoredValue(value);
    const date = parsePickerDate(value);
    if (!date) return short;
    const hasTripDates = parseExactDate(appData?.tripStart) || parseExactDate(appData?.tripEnd);
    if (hasTripDates && dateToPickerValue(parsePickerDate(short)) === dateToPickerValue(date)) return short;
    return `${short} ${date.getFullYear()}`;
}

function syncDateText(input) {
    clearFieldError(input);
    clearRangeErrorAfterStartChange(input);
    const picker = document.getElementById(input.dataset.datePicker);
    if (picker) picker.value = dateToPickerValue(parsePickerDate(input.value));
}

function syncDatePicker(picker) {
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

// « 14:30 », « 14h30 », « 9h » ou « 9 h 30 » → « 09:30 » ; '' si ce n'est pas une heure.
function timeToPickerValue(value) {
    const match = String(value || '').trim().match(/^(\d{1,2})\s*(?::\s*(\d{2})|h\s*(\d{2})?)(?!\d)/i);
    if (!match) return '';
    const hours = Number(match[1]), minutes = Number(match[2] ?? match[3] ?? 0);
    if (hours > 23 || minutes > 59) return '';
    return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
}

function syncTimeText(input) {
    clearFieldError(input);
    const picker = document.getElementById(input.dataset.timePicker);
    if (picker) picker.value = timeToPickerValue(input.value);
}

function syncTimePicker(picker) {
    const input = document.getElementById(picker.dataset.timeText);
    if (input) {
        input.value = picker.value;
        clearFieldError(input);
    }
}

function syncPickerControls(root = document) {
    root.querySelectorAll('[data-date-picker]').forEach(syncDateText);
    root.querySelectorAll('[data-time-picker]').forEach(syncTimeText);
}

// --- Message sous un champ (T5) ---
// Comme le champ des fenêtres de l'appli (js/dialogs.js) : bordure rouge (aria-invalid),
// texte relié au champ (aria-describedby) et lu aussitôt (role="alert"). Le message se
// place sous la paire champ + « Choisir », et disparaît dès qu'on corrige le champ.
// Une <div> et pas un <p> : en mode sombre, l'ancien CSS force la couleur des <p> de la page.
function showFieldError(input, message) {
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

function clearFieldError(input) {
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
function reportFieldErrors(entries) {
    entries.forEach(([input, message]) => (message ? showFieldError(input, message) : clearFieldError(input)));
    const first = entries.find(([, message]) => message);
    first?.[0]?.focus();
    return Boolean(first);
}

// Dès que la personne corrige le champ, son message disparaît. Seulement les messages de showFieldError :
// js/dialogs.js gère celui de ses propres fenêtres.
function clearFieldErrorOnEdit(input) {
    if (!input?.id) return;
    if (document.getElementById(`${input.id}-error`)?.classList.contains('field-error')) clearFieldError(input);
    // Départ et retour du séjour se vérifient ensemble : corriger l'un efface aussi le message de l'autre.
    if (input.id === 'edit-trip-start') clearFieldError(document.getElementById('edit-trip-end'));
    if (input.id === 'edit-trip-end') clearFieldError(document.getElementById('edit-trip-start'));
}

// Champs remplis par l'appli (recherche de vol, e-mail analysé) : aucun événement de saisie n'efface leur message.
function clearFilledFieldErrors(root) {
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
const ITINERARY_RANGE_ERROR = 'La fin est avant le début.';

function itineraryFieldError(input, kind, missingMessage, storedValue = null) {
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

// « 09:30 – 11:00 », ou seulement le début.
function activityTimeLabel(activity) {
    return [activity.heure, activity.heureFin].filter(Boolean).join(' – ');
}

function setActivityEnd(activity, end) {
    if (end) activity.heureFin = end;
    else delete activity.heureFin;
}

function reportActivityErrors(timeInput, nameInput, storedTime = null, endInput = null) {
    const timeError = itineraryFieldError(timeInput, 'time', 'Indique l’heure, par exemple 14:30.', storedTime);
    return reportFieldErrors([
        [timeInput, timeError],
        ...(endInput ? [[endInput, timeError ? '' : activityEndError(timeInput.value, endInput.value)]] : []),
        [nameInput, nameInput?.value.trim() ? '' : 'Indique le nom de l’activité.']
    ]);
}

function timeSortKey(str) {
    // « 9h », « 9h30 », « 9:05 » : heure puis minutes. Sans cela, « 9h » valait 00:09 (T107).
    const parts = String(str || '').match(/(\d{1,2})\s*[h:.]\s*(\d{1,2})?/i);
    if (parts) return parts[1].padStart(2, '0') + (parts[2] || '').padStart(2, '0');
    const digits = String(str || '').replace(/\D/g, '');
    if (!digits) return '9999';
    if (digits.length <= 2) return `${digits.padStart(2, '0')}00`;
    return digits.length <= 3 ? ('0' + digits).slice(-4) : digits.slice(0, 4);
}

function isSameDay(a, b) {
    return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

function collectScheduleItems() {
    const items = [];
    (appData.vols || []).forEach(v => {
        const d = resolveTripDate(v.date);
        if (d) items.push({ date: d, time: v.depTime || '', sortKey: timeSortKey(v.depTime), icon: 'fa-plane', label: `${v.depCity || ''} → ${v.arrCity || ''}`, sub: [`Vol ${v.num1 || ''}`.trim(), arrivalText(flightTimes(v), v.arrTime)].filter(Boolean).join(' · '), id: v.id, piece: 'vols', where: { code: v.dep, city: v.depCity, isDeparture: true }, place: v.depAirportName || v.depCity || '', reference: v.pnr || '', ticketLink: v.ticketLink || '' });
    });
    (appData.transports || []).forEach(t => {
        const d = resolveTripDate(t.date);
        if (d) items.push({ date: d, time: t.depTime || '', sortKey: timeSortKey(t.depTime), icon: 'fa-train', label: `${t.depStation || ''} → ${t.arrStation || ''}`, sub: [t.train || t.type || '', arrivalText(transportTimes(t), t.arrTime)].filter(Boolean).join(' · '), id: t.id, piece: 'transports', where: { city: t.depStation, isDeparture: true }, place: t.depStation || '' });
    });
    (appData.programme || []).forEach(prog => {
        (prog.activites || []).forEach(act => {
            const d = resolveTripDate(act.date);
            if (d) items.push({ date: d, time: act.heure || '', sortKey: timeSortKey(act.heure), icon: 'fa-location-dot', label: act.texte || '', sub: prog.ville || '', type: 'activity', end: act.heureFin || '', programmeId: prog.id, activityDate: act.date, id: act.id, where: { city: prog.ville }, mapsLink: act.position || act.lien || '' });
        });
    });
    (appData.billets || []).forEach(billet => {
        const status = getBilletStatus(billet);
        if (status === 'annule') return;
        const d = resolveTripDate(billet.date);
        if (!d) return;
        const details = [getBilletStatusLabel(status), billet.lieu, billet.reference && `Réf. ${billet.reference}`].filter(Boolean);
        items.push({
            date: d,
            time: timeToPickerValue(billet.heure),
            sortKey: timeSortKey(billet.heure),
            icon: 'fa-ticket',
            label: billet.nom || 'Réservation',
            sub: details.length ? `Billet · ${details.join(' · ')}` : 'Billet réservé',
            id: billet.id, piece: 'billets', where: { city: billet.lieu, orStage: true }, place: billet.lieu || '', reference: billet.reference || '', ticketLink: billet.lien || '', notes: billet.notes || ''
        });
    });
    return items;
}

// La température actuelle n'est utile que pendant une étape en cours.
// Pour une destination future, mieux vaut ne pas afficher la météo du jour.
function getCurrentDestination() {
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    let current = null;
    (appData.programme || []).forEach(prog => {
        const start = resolveTripDate(prog.dateStart);
        const end = resolveTripDate(prog.dateEnd);
        if (!start || !end) return;
        const startDay = new Date(start.getFullYear(), start.getMonth(), start.getDate());
        const endDay = new Date(end.getFullYear(), end.getMonth(), end.getDate());
        if (today >= startDay && today <= endDay) current = prog;
    });
    return current;
}

function renderTodayCard() {
    const container = document.getElementById('today-card-container');
    if (!container) return;
    const items = collectScheduleItems();
    const now = new Date();
    // Pendant le séjour, la journée est en haut de l'accueil : cette carte montre alors la suivante.
    const todayMode = renderTodayMode(items, now);
    if (items.length === 0) { container.innerHTML = ''; return; }

    const todayItems = items.filter(i => isSameDay(i.date, now)).sort((a, b) => a.sortKey.localeCompare(b.sortKey));

    let title, subtitle, showItems, displayedDate;
    if (todayItems.length > 0 && !todayMode) {
        title = "Aujourd'hui";
        displayedDate = now;
        subtitle = now.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
        showItems = todayItems;
    } else {
        const todayMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        const future = items.filter(i => i.date.getTime() > todayMidnight.getTime()).sort((a, b) => a.date - b.date || a.sortKey.localeCompare(b.sortKey));
        if (future.length === 0) { container.innerHTML = ''; return; }
        const nextDate = future[0].date;
        displayedDate = nextDate;
        showItems = future.filter(i => isSameDay(i.date, nextDate)).sort((a, b) => a.sortKey.localeCompare(b.sortKey));
        const diffDays = Math.round((new Date(nextDate.getFullYear(), nextDate.getMonth(), nextDate.getDate()) - todayMidnight) / 86400000);
        title = diffDays === 1 ? "Demain" : `Dans ${diffDays} jours`;
        subtitle = nextDate.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
    }

    const itemsHtml = showItems.map(i => {
        const isActivity = i.type === 'activity';
        const tag = isActivity ? 'button' : 'div';
        const action = isActivity ? actionAttrs('openDashboardActivity', [i.programmeId, i.activityDate]) : '';
        return `
        <${tag} class="today-item${isActivity ? ' today-item-action' : ''}" ${action}>
            <div class="today-item-icon" aria-hidden="true"><i class="fa-solid ${i.icon}"></i></div>
            <div class="today-item-body">
                <div class="today-item-label">${esc(i.label)}</div>
                ${i.sub ? `<div class="today-item-sub">${esc(i.sub)}</div>` : ''}
            </div>
            ${i.time ? `<div class="today-item-time">${esc(i.time)}</div>` : ''}
            ${isActivity ? '<span class="visually-hidden"> · ouvrir dans l’itinéraire</span>' : ''}
        </${tag}>
    `;
    }).join('');

    container.innerHTML = `
        <div class="card today-card" data-date="${dateToPickerValue(displayedDate)}">
            <div class="today-card-header">
                <div>
                    <div class="today-card-title">${esc(title)}</div>
                    <div class="today-card-subtitle">${esc(subtitle)}</div>
                </div>
                ${todayMode ? '' : '<div class="today-card-weather" id="today-card-weather" style="display:none;"></div>'}
            </div>
            ${itemsHtml}
        </div>
    `;

    if (!todayMode) fetchAndShowWeather();
}

// Mode « Aujourd'hui » (js/aujourdhui.js). Rend vrai s'il est affiché. Chaque minute, seul « Dans 45 min » change : le
// reste n'est redessiné que s'il est différent, pour ne pas fermer un détail ouvert ni perdre le focus.
let todayModeHtml = '';

function renderTodayMode(items, now) {
    const section = document.getElementById('today-mode');
    const trip = section && appData.tripStart && tripDay(resolveTripDate(appData.tripStart), resolveTripDate(appData.tripEnd || appData.tripStart), now);
    if (!trip) {
        if (section) { section.hidden = true; section.innerHTML = todayModeHtml = ''; }
        return false;
    }
    const travels = tripTravels();
    const plan = dayPlan(items.filter(item => isSameDay(item.date, now)).map(item => {
        const clock = timeToPickerValue(item.time), day = dateToPickerValue(item.date);
        return { ...item, clock, clockEnd: timeToPickerValue(item.end), shift: deviceShift(day, clock, appointmentZone(day, clock, item.where, travels)) };
    }), now);
    if (plan.next) {
        const { mapsLink, place, notes } = plan.next;
        const target = extractLatLng(mapsLink) || placeInMapsLink(mapsLink) || place;
        plan.next.directions = target ? directionsUrl(target) : /^https?:/i.test(mapsLink || '') ? mapsLink : '';
        plan.next.phone = findPhone(notes);
    }
    const stage = getCurrentDestination();
    const stay = stage?.hotel ? { id: stage.id, name: stage.hotel, city: stage.ville || '', isLastDay: trip.day === trip.total } : null;
    const html = todayHtml({ plan, now, trip, stay }, { esc, safeUrl, actionAttrs, piecesHtml });
    section.hidden = false;
    if (html !== todayModeHtml) {
        section.innerHTML = todayModeHtml = html;
        fetchAndShowWeather();
    }
    const when = section.querySelector('[data-today-when]');
    const text = plan.next ? whenText(plan.next.clock, now, plan.next.clockEnd, plan.next.shift) : '';
    if (when && when.textContent !== text) when.textContent = text;
    return true;
}

// L'heure avance pendant que l'accueil est ouvert, ou pendant que le téléphone est dans la poche.
let todayShown = new Date().toDateString();

function refreshTodayMode() {
    if (document.hidden || document.body.dataset.page !== 'accueil') return;
    const today = new Date().toDateString();
    if (today === todayShown) return void renderTodayMode(collectScheduleItems(), new Date());
    todayShown = today;
    updateCountdown();
    renderTodayCard();
    renderReviewCard();
    renderDashboardSummary();
}

// L'adresse en très grand, à montrer à un taxi.
function showStayAddress(progId) {
    const stage = (appData.programme || []).find(item => String(item.id) === String(progId));
    if (!stage) return;
    document.getElementById('address-view-name').textContent = stage.hotel || '';
    document.getElementById('address-view-city').textContent = stage.ville || '';
    openModal('modal-address');
}

// --- MÉTÉO DU JOUR (sans clé API — Open-Meteo) ---
const WEATHER_ICONS = {
    0: '☀️', 1: '🌤️', 2: '⛅', 3: '☁️',
    45: '🌫️', 48: '🌫️',
    51: '🌦️', 53: '🌦️', 55: '🌦️', 56: '🌧️', 57: '🌧️',
    61: '🌧️', 63: '🌧️', 65: '🌧️', 66: '🌧️', 67: '🌧️',
    71: '🌨️', 73: '🌨️', 75: '🌨️', 77: '🌨️',
    80: '🌦️', 81: '🌦️', 82: '🌧️', 85: '🌨️', 86: '🌨️',
    95: '⛈️', 96: '⛈️', 99: '⛈️'
};

const CITY_COORDS = {
    'lisbonne': [38.7223, -9.1393],
    'lisbon': [38.7223, -9.1393],
    'sintra': [38.8029, -9.3817],
    'cascais': [38.6969, -9.4215],
    'porto': [41.1579, -8.6291],
    'baixa': [38.7139, -9.1394],
    'alfama': [38.7110, -9.1290],
    'belem': [38.6979, -9.2066],
    'tokyo': [35.6762, 139.6503],
    'osaka': [34.6937, 135.5023],
    'kyoto': [35.0116, 135.7681],
    'nara': [34.6851, 135.8048],
    'hiroshima': [34.3853, 132.4553],
    'fukuoka': [33.5904, 130.4017],
    'sapporo': [43.0618, 141.3545],
    'nagoya': [35.1815, 136.9066],
    'yokohama': [35.4437, 139.6380],
    'kobe': [34.6901, 135.1955],
    'kanazawa': [36.5613, 136.6562],
    'nikko': [36.7199, 139.6982],
    'hakone': [35.2325, 139.1069],
    'kamakura': [35.3193, 139.5466],
    'nagano': [36.6513, 138.1810],
    'takayama': [36.1461, 137.2521],
    'naha': [26.2124, 127.6809],
    'okinawa': [26.2124, 127.6809],
    'beppu': [33.2846, 131.4914],
    'kumamoto': [32.7898, 130.7417],
    'nagasaki': [32.7503, 129.8779],
    'sendai': [38.2682, 140.8694],
    'himeji': [34.8394, 134.6939],
    // Quartiers/zones fréquents : rattachés aux coordonnées de leur ville,
    // au cas où "ville" contient un nom de quartier plutôt que la ville
    'shinjuku': [35.6762, 139.6503], 'shibuya': [35.6762, 139.6503],
    'asakusa': [35.6762, 139.6503], 'ginza': [35.6762, 139.6503],
    'akihabara': [35.6762, 139.6503], 'roppongi': [35.6762, 139.6503],
    'ueno': [35.6762, 139.6503], 'harajuku': [35.6762, 139.6503],
    'namba': [34.6937, 135.5023], 'dotonbori': [34.6937, 135.5023],
    'umeda': [34.6937, 135.5023], 'shinsaibashi': [34.6937, 135.5023],
    'gion': [35.0116, 135.7681], 'arashiyama': [35.0116, 135.7681],
    'higashiyama': [35.0116, 135.7681], 'fushimi': [35.0116, 135.7681],
    'kawaramachi': [35.0116, 135.7681]
};

const weatherCache = {};

function findCityCoords(ville) {
    if (!ville) return null;
    const key = stripAccents(String(ville).toLowerCase().trim());
    if (CITY_COORDS[key]) return CITY_COORDS[key];
    const found = Object.keys(CITY_COORDS).find(k => key.includes(k) || k.includes(key));
    return found ? CITY_COORDS[found] : null;
}

function showWeatherBadge(badge, weather, city = '') {
    if (!document.body.contains(badge)) return;
    if (!weather) {
        badge.innerHTML = `<span aria-hidden="true">🌤️</span><span>Météo indisponible${city ? ` à ${esc(city)}` : ''}</span>`;
        badge.setAttribute('aria-label', `Météo de la destination indisponible${city ? ` à ${city}` : ''}`);
        badge.style.display = '';
        return;
    }
    const icon = WEATHER_ICONS[weather.code] || '🌡️';
    badge.innerHTML = `<span aria-hidden="true">${icon}</span><span>${city ? `${esc(city)} · ` : ''}<span class="today-card-weather-temp">${weather.temp}°C</span></span>`;
    badge.setAttribute('aria-label', `Conditions météo actuelles${city ? ` à ${city}` : ''} : ${weather.temp} degrés`);
    badge.style.display = '';
}

async function fetchAndShowWeather() {
    const badge = document.getElementById('today-card-weather');
    if (!badge) return;
    const dest = getCurrentDestination();
    if (!dest) return;
    const city = String(dest?.ville || '').trim();
    const exactCoordinates = extractLatLng(dest?.position || dest?.maps || dest?.mapUrl || dest?.lienMaps || '');
    const coords = exactCoordinates
        ? exactCoordinates.split(',').map(Number)
        : (city ? findCityCoords(city) : null);
    if (!coords || coords.length !== 2 || !coords.every(Number.isFinite)) {
        showWeatherBadge(badge, null, city);
        return;
    }
    if (!document.body.contains(badge)) return;

    const cacheKey = coords.join(',');
    if (cacheKey in weatherCache) {
        showWeatherBadge(badge, weatherCache[cacheKey], city);
        return;
    }
    try {
        const [lat, lon] = coords;
        const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,weather_code&timezone=auto`;
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 6000);
        const res = await fetch(url, { signal: controller.signal });
        clearTimeout(timeout);
        if (!res.ok) throw new Error('weather error');
        const data = await res.json();
        if (!data.current) throw new Error('no data');
        const weather = { temp: Math.round(data.current.temperature_2m), code: data.current.weather_code };
        weatherCache[cacheKey] = weather;
        if (getCurrentDestination()?.ville === dest.ville) showWeatherBadge(badge, weather, city);
    } catch (e) {
        weatherCache[cacheKey] = null;
        if (getCurrentDestination()?.ville === dest.ville) showWeatherBadge(badge, null, city);
    }
}

const demoUrl = new URL(window.location.href);
// Une seule démonstration publique : le Japon (demande de Mohamed, 06/12/2026). Les anciens liens
// ?demo=lisbonne et ?demo=newyork, peut-être déjà partagés, y mènent aussi.
const DEMO_ALIASES = { japon: 'japon', lisbonne: 'japon', newyork: 'japon' };
const DEMO_SCENARIO = DEMO_ALIASES[demoUrl.searchParams.get('demo')] || null;
const DEMO_PREVIEW = DEMO_SCENARIO === 'japon';
const DEMO_STORAGE_KEYS = {
    japon: 'getready_demo_japon_v1'
};
// Les anciennes démos (Lisbonne, New York) n'existent plus : leurs données fictives sont effacées des navigateurs.
['cap_commun_demo_lisbonne', 'cap_commun_demo_lisbonne_v2', 'cap_commun_demo_newyork_v1'].forEach(key => {
    try { localStorage.removeItem(key); } catch {}
});
if (DEMO_PREVIEW && demoUrl.searchParams.get('demo') !== DEMO_SCENARIO) {
    demoUrl.searchParams.set('demo', DEMO_SCENARIO);
    window.history.replaceState(window.history.state, '', demoUrl);
}
const RESET_DEMO_PREVIEW = DEMO_PREVIEW && demoUrl.searchParams.get('reset') === '1';
// Lien de lecture sans compte (?lien=…, js/lien-lecture.js) : le séjour d'un autre, lu une fois, en lecture seule.
// Rien n'est gardé ni envoyé ; les séjours de cet appareil ne sont jamais montrés à la place.
const READ_LINK_VIEW = !DEMO_PREVIEW && /^[0-9a-f]{32}$/.test(demoUrl.searchParams.get('lien') || '');
if (RESET_DEMO_PREVIEW) {
    localStorage.removeItem(DEMO_STORAGE_KEYS[DEMO_SCENARIO]);
    demoUrl.searchParams.delete('reset');
    window.history.replaceState(window.history.state, '', demoUrl);
}

// Seule démonstration publique (demande de Mohamed, 06/12/2026) : un séjour FICTIF au Japon, inspiré de son
// propre voyage (Osaka, Kyoto, Tokyo) mais sans aucune donnée personnelle. Voyageurs, hébergements, vols et
// montants sont inventés ; les lieux cités sont publics. Rien n'est réservé.
const japanDemoData = {
    tripTitle: "Printemps au Japon 🌸",
    tripStart: "2027-03-29",
    tripEnd: "2027-04-09",
    tripType: "Vacances",
    tripGroup: "Amis",
    budgetCurrency: "EUR",
    budgetPeople: ["Léa", "Yanis"],
    vols: [],
    programme: [
        {
            id: 2701, ville: "Osaka", hotel: "Namba · hébergement à choisir", dateStart: "29 mars", dateEnd: "31 mars",
            maps: "https://maps.google.com/?q=Namba+Osaka", jours: ["29 mars", "30 mars", "31 mars"],
            activites: [
                { id: 27101, date: "29 mars", heure: "17:00", texte: "Arrivée à l’aéroport du Kansai · transfert vers Namba à organiser", lien: "https://maps.google.com/?q=Kansai+International+Airport" },
                { id: 27102, date: "29 mars", heure: "19:30", texte: "Première balade le long du canal de Dōtonbori", lien: "https://maps.google.com/?q=Dotonbori+Osaka" },
                { id: 27103, date: "30 mars", heure: "09:30", texte: "Château d’Osaka et parc Nishinomaru · cerisiers selon la floraison", lien: "https://maps.google.com/?q=Osaka+Castle" },
                { id: 27104, date: "30 mars", heure: "13:00", texte: "Déjeuner au marché Kuromon", lien: "https://maps.google.com/?q=Kuromon+Market+Osaka" },
                { id: 27105, date: "31 mars", heure: "09:00", texte: "Excursion à Nara : parc aux daims et temple Tōdai-ji · trajet en train à vérifier", lien: "https://maps.google.com/?q=Todai-ji+Nara" }
            ]
        },
        {
            id: 2702, ville: "Kyoto", hotel: "Gion · ryokan à choisir", dateStart: "1 avr.", dateEnd: "4 avr.",
            maps: "https://maps.google.com/?q=Gion+Kyoto", jours: ["1 avr.", "2 avr.", "3 avr.", "4 avr."],
            activites: [
                { id: 27201, date: "1 avr.", heure: "10:00", texte: "Trajet Osaka → Kyoto en train · environ 15 min en Shinkansen, ou train local", lien: "https://maps.google.com/?q=Kyoto+Station" },
                { id: 27202, date: "1 avr.", heure: "17:00", texte: "Quartier de Gion et ruelle Hanamikōji en fin de journée", lien: "https://maps.google.com/?q=Hanamikoji+Kyoto" },
                { id: 27203, date: "2 avr.", heure: "07:30", texte: "Sanctuaire Fushimi Inari tôt le matin, pour éviter la foule", lien: "https://maps.google.com/?q=Fushimi+Inari+Taisha" },
                { id: 27204, date: "2 avr.", heure: "14:00", texte: "Temple Kiyomizu-dera et ruelles de Higashiyama", lien: "https://maps.google.com/?q=Kiyomizu-dera" },
                { id: 27205, date: "3 avr.", heure: "08:30", texte: "Forêt de bambous d’Arashiyama et pont Togetsukyō", lien: "https://maps.google.com/?q=Arashiyama+Bamboo+Grove" },
                { id: 27206, date: "3 avr.", heure: "16:00", texte: "Chemin de la Philosophie sous les cerisiers", lien: "https://maps.google.com/?q=Philosopher%27s+Path+Kyoto" },
                { id: 27207, date: "4 avr.", heure: "10:00", texte: "Pavillon d’or (Kinkaku-ji) · horaires à vérifier", lien: "https://maps.google.com/?q=Kinkaku-ji" }
            ]
        },
        {
            id: 2703, ville: "Tokyo", hotel: "Shinjuku · hôtel à choisir", dateStart: "5 avr.", dateEnd: "9 avr.",
            maps: "https://maps.google.com/?q=Shinjuku+Tokyo", jours: ["5 avr.", "6 avr.", "7 avr.", "8 avr.", "9 avr."],
            activites: [
                { id: 27301, date: "5 avr.", heure: "10:00", texte: "Trajet Kyoto → Tokyo en Shinkansen · environ 2 h 15, places à réserver", lien: "https://maps.google.com/?q=Tokyo+Station" },
                { id: 27302, date: "5 avr.", heure: "17:30", texte: "Carrefour de Shibuya à la tombée de la nuit", lien: "https://maps.google.com/?q=Shibuya+Crossing" },
                { id: 27303, date: "6 avr.", heure: "09:00", texte: "Temple Sensō-ji et quartier d’Asakusa", lien: "https://maps.google.com/?q=Senso-ji+Asakusa" },
                { id: 27304, date: "6 avr.", heure: "15:00", texte: "Hanami au parc d’Ueno · selon la floraison", lien: "https://maps.google.com/?q=Ueno+Park+Tokyo" },
                { id: 27305, date: "7 avr.", heure: "10:00", texte: "Sanctuaire Meiji-jingū puis rue Takeshita à Harajuku", lien: "https://maps.google.com/?q=Meiji+Jingu" },
                { id: 27306, date: "7 avr.", heure: "15:30", texte: "Jardin national Shinjuku Gyoen · entrée payante, horaires à vérifier", lien: "https://maps.google.com/?q=Shinjuku+Gyoen" },
                { id: 27307, date: "8 avr.", heure: "10:00", texte: "Journée libre : Akihabara, un musée ou une excursion à choisir", lien: "https://maps.google.com/?q=Akihabara+Tokyo" },
                { id: 27308, date: "9 avr.", heure: "11:00", texte: "Départ de Tokyo · vol et transfert vers l’aéroport à confirmer", lien: "https://maps.google.com/?q=Haneda+Airport" }
            ]
        }
    ],
    checklist: [
        { id: 1, categorie: "PAPIERS & RÉSERVATIONS", texte: "Vérifier la validité du passeport et les formalités pour sa nationalité", checked: true },
        { id: 2, categorie: "PAPIERS & RÉSERVATIONS", texte: "Comparer puis réserver les vols aller-retour", checked: false },
        { id: 3, categorie: "PAPIERS & RÉSERVATIONS", texte: "Réserver les hébergements : Osaka, Kyoto (ryokan), Tokyo", checked: false },
        { id: 4, categorie: "PAPIERS & RÉSERVATIONS", texte: "Choisir entre JR Pass et billets à l’unité selon les trajets", checked: false },
        { id: 5, categorie: "PAPIERS & RÉSERVATIONS", texte: "Souscrire une assurance voyage", checked: false },
        { id: 6, categorie: "À GLISSER DANS LE SAC", texte: "Adaptateur de prise type A (100 V)", checked: true },
        { id: 7, categorie: "À GLISSER DANS LE SAC", texte: "Batterie externe", checked: false },
        { id: 8, categorie: "À GLISSER DANS LE SAC", texte: "Chaussures confortables pour marcher toute la journée", checked: false },
        { id: 9, categorie: "SUR PLACE", texte: "Carte IC (Suica, ICOCA) ou équivalent sur téléphone · disponibilité à vérifier", checked: false },
        { id: 10, categorie: "SUR PLACE", texte: "eSIM ou Pocket Wi-Fi", checked: false },
        { id: 11, categorie: "SUR PLACE", texte: "Un peu d’espèces en yens : certains lieux n’acceptent pas la carte", checked: false },
        { id: 12, categorie: "PETITS PLAISIRS", texte: "Liste des spécialités à goûter : okonomiyaki, takoyaki, matcha…", checked: true }
    ],
    checklistsJour: {
        2701: [{ id: 1, texte: "Vérifier les prévisions de floraison des cerisiers", checked: false }],
        2702: [{ id: 2, texte: "Demander au ryokan si le dîner est compris", checked: false }],
        2703: [{ id: 3, texte: "Réserver les places du Shinkansen Kyoto → Tokyo", checked: false }]
    },
    budget: [
        { id: 27801, nom: "Vols aller-retour · estimation pour deux", amount: 1800, currency: "EUR", eur: 1800, categorie: "Transport", payeurs: [], methode: "", paid: false },
        { id: 27802, nom: "Hébergements · 11 nuits · estimation", amount: 1900, currency: "EUR", eur: 1900, categorie: "Hébergement", payeurs: [], methode: "", paid: false },
        { id: 27803, nom: "Trains (Shinkansen et lignes locales) · estimation", amount: 550, currency: "EUR", eur: 550, categorie: "Transport", payeurs: [], methode: "", paid: false },
        { id: 27804, nom: "Repas et pauses · estimation", amount: 650, currency: "EUR", eur: 650, categorie: "Nourriture", payeurs: [], methode: "", paid: false },
        { id: 27805, nom: "Visites et activités · estimation", amount: 200, currency: "EUR", eur: 200, categorie: "Activités & Billets", payeurs: [], methode: "", paid: false },
        { id: 27806, nom: "Marge pour imprévus · estimation", amount: 100, currency: "EUR", eur: 100, categorie: "Autre", payeurs: [], methode: "", paid: false }
    ],
    infos: [
        {
            id: 27901,
            titre: "Japon au printemps · repères",
            desc: "Séjour fictif du 29 mars au 9 avril 2027 pour deux voyageurs. Les créneaux sont des suggestions, pas des horaires confirmés : ouvertures, prix et trajets restent à vérifier avant le départ. La floraison des cerisiers change chaque année.",
            sources: [
                { label: "Office national du tourisme japonais (JNTO)", url: "https://www.japan.travel/fr/" },
                { label: "France Diplomatie · conseils aux voyageurs", url: "https://www.diplomatie.gouv.fr/fr/conseils-aux-voyageurs/" },
                { label: "Ambassade de France au Japon", url: "https://jp.ambafrance.org/" },
                { label: "Japan Rail Pass · site officiel", url: "https://japanrailpass.net/" }
            ]
        },
        { id: 27902, titre: "Numéros utiles", desc: "Police : 110\nAmbulance et pompiers : 119\nAmbassade de France à Tokyo : coordonnées sur jp.ambafrance.org" },
        { id: 27903, titre: "Hébergements · à réserver", desc: "Namba (Osaka), Gion (Kyoto) et Shinjuku (Tokyo) servent seulement de quartiers repères. Aucun établissement ni aucune nuit ne sont réservés." },
        { id: 27904, titre: "Budget · 5 200 € indicatifs", desc: "Les lignes totalisent 5 200 € pour deux personnes : ce sont des enveloppes fictives, pas des devis ni des achats. Remplace-les par les tarifs réellement trouvés." },
        { id: 27905, titre: "Voyageurs 🌸", desc: "Léa et Yanis sont les voyageurs fictifs de cette démonstration. Les dates, le programme et les montants peuvent être modifiés dans les pages GetReady." }
    ],
    transports: [
        { id: 27701, type: "Train", train: "Shin-Osaka → Kyoto · Shinkansen ou train local", date: "1 avr.", depStation: "Shin-Osaka", depTime: "", depPlatform: "À vérifier", arrStation: "Kyoto", arrTime: "", arrPlatform: "À vérifier", seat: "—", notes: "Trajet court. Billet à l’unité ou JR Pass à décider. Aucun billet n’est acheté." },
        { id: 27702, type: "Train", train: "Kyoto → Tokyo · Shinkansen", date: "5 avr.", depStation: "Kyoto", depTime: "", depPlatform: "À vérifier", arrStation: "Tokyo", arrTime: "", arrPlatform: "À vérifier", seat: "À réserver", notes: "Environ 2 h 15 selon le train. Réserver les places, surtout pendant la floraison. Aucun billet n’est acheté." }
    ],
    billets: [
        { id: 27911, nom: "Vols aller-retour · à choisir", date: "29 mars 2027", statut: "a-reserver", lien: "", notes: "Arrivée prévue à Osaka (Kansai), retour depuis Tokyo le 9 avril 2027. Aucune compagnie, aucun horaire ni tarif n’est renseigné." },
        { id: 27912, nom: "Nuit en ryokan à Kyoto · à réserver", date: "1 avr. 2027", statut: "a-reserver", lien: "", notes: "Auberge traditionnelle, souvent avec dîner et petit-déjeuner. Établissement à choisir." },
        { id: 27913, nom: "Musée Ghibli · optionnel", date: "8 avr. 2027", statut: "a-reserver", lien: "https://www.ghibli-museum.jp/en/", notes: "Billets à horaire fixe, mis en vente longtemps à l’avance. Vérifier les conditions sur le site officiel." }
    ]
};

const STORAGE_KEY = DEMO_PREVIEW ? DEMO_STORAGE_KEYS[DEMO_SCENARIO] : READ_LINK_VIEW ? 'getready_read_link_view' : 'voyage_data';
if (!DEMO_PREVIEW && !READ_LINK_VIEW) setAsideOldDemo(localStorage); // avant toute lecture et toute synchronisation (M14)
function createEmptyTripData() {
    return {
        tripTitle: 'Mon séjour',
        tripStart: '',
        tripEnd: '',
        tripType: 'Vacances',
        tripGroup: 'Autre',
        budgetCurrency: 'EUR',
        budgetPeople: [],
        vols: [],
        programme: [],
        checklist: [],
        checklistsJour: {},
        budget: [],
        infos: [],
        transports: [],
        billets: [],
        preferences: {}
    };
}
if (typeof window !== 'undefined') window.createEmptyTripData = createEmptyTripData;

// Identifiant d'un nouvel élément : l'heure en millisecondes ne suffit pas, deux personnes (ou deux ajouts à la suite)
// pouvaient recevoir le même (F5). On ajoute trois chiffres au hasard, et il augmente toujours sur cet appareil. Il reste
// un nombre exact (moins de 2^53) : les anciens identifiants, plus petits, restent valables.
let lastItemId = 0;
function newItemId() {
    lastItemId = Math.max(lastItemId + 1, Date.now() * 1000 + Math.floor(Math.random() * 1000));
    return lastItemId;
}

function createInitialTripData(isDemoPreview, savedData, demoSeed = japanDemoData) {
    if (savedData) {
        const parsed = JSON.parse(savedData);
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) return parsed;
    }
    return isDemoPreview ? JSON.parse(JSON.stringify(demoSeed)) : createEmptyTripData();
}

const savedTripData = READ_LINK_VIEW ? null : localStorage.getItem(STORAGE_KEY)
    || (!DEMO_PREVIEW ? localStorage.getItem('voyage_japon_data') : null);
let appData = createInitialTripData(DEMO_PREVIEW, savedTripData, japanDemoData);
Object.defineProperty(window, 'appData', { configurable: true, get: () => appData, set: value => { appData = value; } });

// Rétrocompatibilité : complète les champs manquants sur d'anciennes
// données (locales OU reçues du cloud). Doit être appelée à chaque fois
// qu'un nouveau jeu de données remplace appData en entier — pas
// seulement au chargement initial — sinon un document Firestore créé
// avant l'ajout d'une fonctionnalité (ex: billets) fait planter les
// actions qui y touchent (ex: "Enregistrer" un billet) après une sync.
function ensureDataShape() {
    if (!appData.tripTitle) appData.tripTitle = 'Mon séjour';
    if (appData.tripStart === undefined) appData.tripStart = '';
    if (appData.tripEnd === undefined) appData.tripEnd = '';
    if (!appData.tripType) appData.tripType = 'Vacances';
    if (!appData.tripGroup) appData.tripGroup = 'Autre';
    if (!appData.vols) appData.vols = [];
    if (!appData.programme) appData.programme = [];
    if (!appData.checklist) appData.checklist = [];
    if (!appData.budget) appData.budget = [];
    if (!appData.infos) appData.infos = [];
    if (!appData.transports) appData.transports = [];
    if (!appData.billets) appData.billets = [];
    if (!appData.checklistsJour) appData.checklistsJour = {};
    if (!appData.budgetPeople) appData.budgetPeople = [];
    if (!appData.budgetCurrency) appData.budgetCurrency = 'EUR';
    if (!appData.preferences || typeof appData.preferences !== 'object' || Array.isArray(appData.preferences)) appData.preferences = {};
    appData.budget.forEach(exp => {
        if (!exp.payeurs) exp.payeurs = exp.payeur ? [exp.payeur] : [];
        if (exp.amount === undefined) exp.amount = Number(exp.eur) || 0;
        if (!exp.currency) exp.currency = 'EUR';
    });
}
window.ensureDataShape = ensureDataShape;
ensureDataShape();
configureCurrency({
    getAppData: () => appData,
    requireEditor,
    saveAppData: saveToLocalStorage,
    refreshBudget: updateBudgetUI,
    refreshDashboard: renderDashboardSummary
});

// Compte et séjour affichés, pour ranger les photos et fichiers joints : js/firebase-sync.js note le séjour enregistré
// sur l'appareil. Pendant un changement de séjour, les deux repères diffèrent : on ne montre alors aucun fichier.
function pieceScope() {
    if (DEMO_PREVIEW) return `demo:${DEMO_SCENARIO}`;
    if (typeof READ_LINK_VIEW !== 'undefined' && READ_LINK_VIEW) return 'lien:lecture'; // aucune pièce jointe : elles restent sur l'appareil de leur auteur
    try {
        const [owner, trip] = JSON.parse(currentTripMark() || '[]');
        const context = localStorage.getItem('getready_local_data_context') || '';
        const shown = trip === 'legacy' ? owner : `${owner}:${trip}`;
        return owner && context.slice(context.indexOf(':') + 1) === shown ? context : null;
    } catch {
        return null;
    }
}

function pieceItemId(category) {
    const value = document.getElementById(EDIT_MODAL_DELETE[category].input)?.value ?? '';
    if (value === '') return null;
    return EDIT_MODAL_DELETE[category].removeAt ? appData[category]?.[Number(value)]?.id : Number(value);
}

void restoreLoginPhoto();

setInterval(refreshTodayMode, 60000);
document.getElementById('place-query').addEventListener('keydown', event => { if (event.key === 'Enter') { event.preventDefault(); void searchPlace(); } });
document.addEventListener('visibilitychange', refreshTodayMode);

configurePieces({
    getScope: pieceScope,
    isTripShown: () => !document.getElementById('main-content')?.classList.contains('is-trip-waiting'),
    hasItem: key => {
        const [category, id] = key.split(':');
        return (appData[category] || []).some(entry => String(entry.id) === id);
    },
    getItemId: pieceItemId,
    openModal,
    showMessage
});

// L'édition est toujours disponible. Aucun compte éditeur n'est requis.
window.isEditor = true;

// Rôle lecteur (js/firebase-sync.js, règles n° 3) : le séjour ouvert se voit, sans rien modifier.
let isReadOnlyTrip = false;

function requireEditor() {
    if (!isReadOnlyTrip) return true;
    showReadOnlyMessage();
    return false;
}

function showReadOnlyMessage() {
    void window.getReadyDialogs?.showMessage?.({
        title: 'Lecture seule',
        message: 'Tu peux tout voir dans ce séjour, sans le modifier. Pour modifier, demande à la personne qui l’organise de te passer en « Peut modifier ».'
    });
}

// Migre l'ancien format (une entrée par jour) vers le nouveau format
// (une entrée par ville avec une plage de dates), en regroupant les
// anciennes entrées par ville et en conservant leurs activités et
// la liste des jours (une entrée = un jour, avec ou sans activité).
function migrateLegacyProgramme() {
    const isLegacy = appData.programme.some(p => p.dateStart === undefined);
    if (isLegacy && appData.programme.length > 0) {
        const groups = [];
        const groupByVille = {};
        appData.programme.forEach(prog => {
            if (!groupByVille[prog.ville]) {
                const group = { id: prog.id, ville: prog.ville, hotel: prog.hotel, maps: prog.maps || '', activites: [], jours: [], firstDate: prog.date, lastDate: prog.date };
                groupByVille[prog.ville] = group;
                groups.push(group);
            }
            const group = groupByVille[prog.ville];
            group.lastDate = prog.date;
            if (!group.jours.includes(prog.date)) group.jours.push(prog.date);
            (prog.activites || []).forEach(act => {
                group.activites.push({ id: act.id || newItemId(), date: prog.date, heure: act.heure, texte: act.texte, lien: act.lien || '' });
            });
        });

        appData.programme = groups.map(g => ({
            id: g.id,
            ville: g.ville,
            dateStart: g.firstDate,
            dateEnd: g.lastDate,
            hotel: g.hotel,
            maps: g.maps,
            jours: g.jours,
            activites: g.activites
        }));
    }

    // Complète le champ "jours" pour les destinations qui n'ont pas encore
    // ce champ (déjà passées au format "une carte par destination" avant
    // que la programmation jour par jour n'existe).
    let changed = isLegacy;
    appData.programme.forEach(prog => {
        if (!prog.jours) {
            const joursSet = [];
            (prog.activites || []).forEach(act => {
                if (!joursSet.includes(act.date)) joursSet.push(act.date);
            });
            prog.jours = joursSet;
            changed = true;
        }
    });

    if (changed) saveToLocalStorage();
}
migrateLegacyProgramme();
window.migrateLegacyProgramme = migrateLegacyProgramme;

function saveToLocalStorage() {
    if (typeof READ_LINK_VIEW !== 'undefined' && READ_LINK_VIEW) return; // lecture par lien : rien n'est gardé ni envoyé
    // Toute nouvelle modification rend caduque l'annulation de la dernière suppression.
    if (typeof hideUndoToast === 'function') hideUndoToast();
    if (typeof clearExportMessages === 'function') clearExportMessages();
    const serialized = JSON.stringify(appData);
    localStorage.setItem(STORAGE_KEY, serialized);
    if (!DEMO_PREVIEW) localStorage.setItem('voyage_japon_data', serialized); // compatibilité avec l'ancienne version
    if (!DEMO_PREVIEW && typeof window.saveToCloud === 'function') {
        // Send a point-in-time snapshot matching the local copy, never the
        // mutable appData object that later edits may continue to change.
        window.saveToCloud(JSON.parse(serialized));
    }
    // Pendant le chargement d'un autre séjour, l'écran montre un séjour vide d'attente : on ne recopie pas son nom.
    if (!document.getElementById('main-content')?.classList?.contains('is-trip-waiting')) refreshOpenTripEntry();
    renderNoTripState();
    if (typeof schedulePushSync === 'function') schedulePushSync();
    if (typeof notifyGroupOfAdditions === 'function') notifyGroupOfAdditions();
}

// Compte sans séjour (T11) : l'accueil ne montre que « Créer mon premier séjour », pas un faux séjour « Mon séjour ».
// Seulement si la liste a vraiment été lue en entier, en ligne, et si rien n'a été saisi sur cet appareil : des données
// pas encore enregistrées en ligne restent toujours visibles.
function isBlankTrip(data) {
    const lists = ['vols', 'programme', 'checklist', 'budget', 'budgetPeople', 'infos', 'transports', 'billets', 'travelDocuments', 'souvenirs', 'pays'];
    return ['', 'Mon séjour'].includes(String(data?.tripTitle || '').trim())
        && !data?.tripStart && !data?.tripEnd && !data?.preferences?.background && !data?.budgetLimits
        && lists.every(key => !(data?.[key] || []).length)
        && Object.values(data?.checklistsJour || {}).every(items => !(items || []).length);
}

function hasNoTrip() {
    const { trips, complete, signedOut, loading, missing } = dashboardTripsSnapshot;
    // Séjour partagé qui n'existe plus (T1) : le serveur l'a confirmé, même si la personne a d'autres séjours.
    if (typeof READ_LINK_VIEW !== 'undefined' && READ_LINK_VIEW) return false;
    if (missing) return !DEMO_PREVIEW && !signedOut && !loading && isBlankTrip(appData);
    return !DEMO_PREVIEW && navigator.onLine !== false && complete && !signedOut && !loading && !trips.length && isBlankTrip(appData);
}

function renderNoTripState() {
    const none = hasNoTrip();
    const card = document.getElementById('no-trip-card');
    if (card) {
        card.hidden = !none;
        const { missing = false, trips } = dashboardTripsSnapshot;
        document.getElementById('no-trip-title').textContent = missing ? 'Ce séjour n’existe plus' : 'Prépare ton premier voyage';
        document.getElementById('no-trip-copy').textContent = missing
            ? 'Le séjour partagé avec toi a été supprimé. Tu peux créer le tien.'
            : 'Indique où et quand : les journées et une liste de préparatifs se créent toutes seules.';
        document.getElementById('no-trip-create-label').textContent = missing ? 'Créer un séjour' : 'Créer mon premier séjour';
        document.getElementById('no-trip-switch').hidden = !missing || trips.length < 2;
    }
    document.body.classList.toggle('has-no-trip', none);
    const title = document.getElementById('app-topbar-trip-title');
    if (title) title.textContent = none ? 'Aucun séjour' : appData.tripTitle || 'Mon séjour';
    updateTripButtonLabel();
    renderShareTitle();
}

// Réglages : le panneau de partage nomme le séjour, pour ne pas inviter quelqu'un au mauvais voyage (T12). Le panneau
// est créé par firebase-sync.js, qui le masque tant que le séjour affiché n'est pas celui que l'on partage.
function renderShareTitle() {
    const heading = document.getElementById('firebase-share-title');
    if (!heading) return;
    const name = String(appData.tripTitle || '').trim();
    heading.textContent = name && name !== 'Mon séjour' ? `Partager «\u00a0${name}\u00a0»` : 'Partager le séjour';
}

// « Mes séjours » et « Changer de séjour » viennent de la liste lue à la connexion (js/firebase-sync.js). La fiche du
// séjour ouvert suit ce qui est affiché : nom, dates, première destination (T8). Elle est modifiée sur place, car
// firebase-sync.js republie ces mêmes fiches quand on change de séjour.
function refreshOpenTripEntry() {
    const { trips, selected, loading, signedOut } = dashboardTripsSnapshot;
    if (!selected || loading || signedOut) return;
    const entry = trips.find(trip => trip.ownerUid === selected.ownerUid && (trip.tripId || 'legacy') === (selected.tripId || 'legacy'));
    if (!entry) return;
    const shown = {
        title: appData.tripTitle || 'Mon séjour',
        tripStart: appData.tripStart || '',
        tripEnd: appData.tripEnd || '',
        destination: (appData.programme || []).find(item => item?.ville)?.ville || ''
    };
    if (Object.keys(shown).every(key => (entry[key] || '') === shown[key])) return;
    Object.assign(entry, shown);
    renderDashboardTrips(dashboardTripsSnapshot);
    if (document.getElementById('modal-trip-switcher')?.classList.contains('active')) renderTripSwitcher();
}

// Photos en WebP (E3) : mêmes dimensions que les originaux .jpg gardés à côté, trois à quatre fois plus légères ; « mini » sert
// aux petites vignettes du choix de l'image ; « moyen » (1 200 px, 21/12/2026) à la grande photo de l'accueil sur téléphone,
// où elle mesure environ 330 × 250 points : quatre fois moins lourde, l'accueil s'affiche plus vite.
const PHOTO_TELEPHONE = '(max-width: 700px)';
const TRAVEL_BACKGROUNDS = {
    lisbon: { image: 'images/travel/lisbon.webp', moyen: 'images/travel/lisbon-moyen.webp', mini: 'images/travel/lisbon-mini.webp', label: 'Lisbonne' },
    tokyo: { image: 'images/travel/tokyo.webp', moyen: 'images/travel/tokyo-moyen.webp', mini: 'images/travel/tokyo-mini.webp', label: 'Tokyo' },
    coast: { image: 'images/travel/coast.webp', moyen: 'images/travel/coast-moyen.webp', mini: 'images/travel/coast-mini.webp', label: 'une côte ensoleillée' },
    journey: { image: 'images/travel/journey.webp', moyen: 'images/travel/journey-moyen.webp', mini: 'images/travel/journey-mini.webp', label: 'ta destination' }
};

function getAutomaticTravelBackground(data = appData) {
    const flights = Array.isArray(data.vols) ? data.vols : [];
    const itineraryDestination = getNamedTripDestinations(data)[0]?.ville;
    const outboundFlight = flights.find(flight => !/retour|return/i.test(String(flight.type || '')) && (flight.arrCity || flight.arr)) || flights.find(flight => flight.arrCity || flight.arr);
    const destination = String(itineraryDestination || outboundFlight?.arrCity || outboundFlight?.arr || '').trim();
    const normalized = stripAccents(destination).toLowerCase();
    let key = 'journey';
    if (/\b(lis|lisbon|lisbonne|portugal)\b/.test(normalized)) key = 'lisbon';
    else if (/\b(hnd|nrt|tokyo|japon|japan|osaka|kyoto)\b/.test(normalized)) key = 'tokyo';
    else if (/\b(nce|muc|bcn|nap|nice|marseille|barcelone|barcelona|mediterranee|mediterranean|cote)\b/.test(normalized)) key = 'coast';
    return { key, destination: destination || 'Ta prochaine destination' };
}

// Mode d'affichage et animations : propres à cet appareil (T9). Avant, ils étaient enregistrés dans le séjour : ils
// changeaient avec le séjour ouvert et partaient chez les autres membres. La photo, elle, reste dans le séjour.
const APPEARANCE_STORAGE_KEY = 'getready_appearance';
let deviceAppearance = null;

function cleanAppearance(value) {
    return {
        colorMode: ['light', 'dark', 'auto'].includes(value?.colorMode) ? value.colorMode : 'auto',
        motion: value?.motion === 'reduced' || value?.reduceMotion ? 'reduced' : 'system'
    };
}

// Premier démarrage avec cette version : on reprend ce que cet appareil affichait, lu dans la copie locale du séjour.
// Ensuite, les anciennes valeurs restées dans les séjours ne comptent plus (elles n'y sont pas effacées).
function readDeviceAppearance() {
    if (deviceAppearance) return deviceAppearance;
    let saved = null;
    try { saved = JSON.parse(localStorage.getItem(APPEARANCE_STORAGE_KEY)); } catch {}
    deviceAppearance = cleanAppearance(saved || appData.preferences);
    // La démo ne décide pas à la place du vrai séjour.
    if (!saved && !DEMO_PREVIEW) storeDeviceAppearance();
    return deviceAppearance;
}

function storeDeviceAppearance() {
    try { localStorage.setItem(APPEARANCE_STORAGE_KEY, JSON.stringify(deviceAppearance)); } catch {}
}

function changeDeviceAppearance(values) {
    deviceAppearance = cleanAppearance({ ...readDeviceAppearance(), ...values });
    storeDeviceAppearance();
    applyAppearancePreferences();
}

// Autre onglet ouvert sur le même appareil : même affichage.
window.addEventListener('storage', event => {
    if (event.key !== APPEARANCE_STORAGE_KEY || !event.newValue) return;
    deviceAppearance = null;
    applyAppearancePreferences();
});

function applyAppearancePreferences() {
    const preferences = appData.preferences || {};
    const { colorMode: colorPreference, motion } = readDeviceAppearance();
    // Identité violette unique : l'ancien choix de palette n'est plus proposé.
    const theme = 'sun';
    // « auto » suit le thème clair/sombre du système ; c'est le choix par défaut.
    const systemPrefersDark = typeof window.matchMedia === 'function' && window.matchMedia('(prefers-color-scheme: dark)').matches;
    const colorMode = colorPreference === 'auto' ? (systemPrefersDark ? 'dark' : 'light') : colorPreference;
    const selectedBackground = ['auto', ...Object.keys(TRAVEL_BACKGROUNDS)].includes(preferences.background) ? preferences.background : 'auto';
    const automatic = getAutomaticTravelBackground();
    const backgroundKey = selectedBackground === 'auto' ? automatic.key : selectedBackground;
    const background = TRAVEL_BACKGROUNDS[backgroundKey] || TRAVEL_BACKGROUNDS.journey;
    const hero = document.querySelector('.home-header');
    const showTravelPhoto = true;

    document.documentElement.dataset.theme = theme;
    document.documentElement.dataset.colorMode = colorMode;
    document.documentElement.dataset.colorPreference = colorPreference;
    try { document.body.classList.toggle('sidebar-collapsed', localStorage.getItem('getready_sidebar_collapsed') === 'true'); } catch {}
    labelSidebarButton();
    const themeMeta = document.querySelector('meta[name="theme-color"]');
    if (themeMeta) themeMeta.content = colorMode === 'dark' ? '#0B0B0F' : '#F5F5FA';
    document.body.classList.toggle('reduce-motion', motion === 'reduced');
    document.body.dataset.travelBackground = backgroundKey;
    // Design épuré : la photo du voyage est montrée seule dans la carte du
    // voyage, l'en-tête de l'accueil reste neutre.
    if (hero) hero.style.backgroundImage = 'none';
    const heroOrbit = document.querySelector('.hero-orbit');
    if (heroOrbit && showTravelPhoto) {
        // Voile violet → bleu sur la photo : le titre blanc reste lisible (référence visuelle).
        const photo = window.matchMedia?.(PHOTO_TELEPHONE).matches ? background.moyen : background.image;
        heroOrbit.style.backgroundImage = `var(--ep-gradient-photo),url("${photo}")`;
        heroOrbit.style.backgroundPosition = 'center 65%';
        heroOrbit.style.backgroundSize = 'cover';
    }

    markTravelBackground(pendingTravelBackground || selectedBackground);
    const autoPreview = document.querySelector('[data-background-preview="auto"]');
    if (autoPreview) autoPreview.style.backgroundImage = `linear-gradient(180deg,rgba(26,49,46,.12),rgba(26,49,46,.44)),url("${TRAVEL_BACKGROUNDS[automatic.key].mini}")`;
    document.querySelectorAll('[data-color-mode-choice]').forEach(button => {
        const selected = button.dataset.colorModeChoice === colorPreference;
        button.classList.toggle('is-selected', selected);
        button.setAttribute('aria-pressed', String(selected));
    });
    const autoDestination = document.getElementById('settings-auto-destination');
    if (autoDestination) autoDestination.textContent = automatic.destination;
    // Interrupteur « Animations » : allumé = suit l'appareil, éteint = réduites.
    const motionSwitch = document.getElementById('settings-motion-switch');
    if (motionSwitch) motionSwitch.checked = motion !== 'reduced';
    const motionHint = document.getElementById('settings-motion-hint');
    if (motionHint) motionHint.textContent = motion === 'reduced' ? 'Réduites sur cet appareil.' : 'Activées, elles suivent le réglage de ton appareil.';
}

// Photo choisie dans « Modifier le séjour » : gardée dans la fenêtre, écrite seulement avec « Enregistrer » (T54).
let pendingTravelBackground = null;
function setTravelBackground(background) {
    if (!['auto', ...Object.keys(TRAVEL_BACKGROUNDS)].includes(background)) return;
    pendingTravelBackground = background;
    markTravelBackground(background);
}

function markTravelBackground(background) {
    document.querySelectorAll('[data-background]').forEach(button => {
        const selected = button.dataset.background === background;
        button.classList.toggle('is-selected', selected);
        button.setAttribute('aria-pressed', String(selected));
    });
}

function savePendingTravelBackground() {
    const background = pendingTravelBackground;
    pendingTravelBackground = null;
    if (!background || background === (appData.preferences?.background || 'auto')) return false;
    appData.preferences = { ...appData.preferences, background };
    return true;
}

function shouldReduceMotion() {
    return document.body.classList.contains('reduce-motion') || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function animateTravelBackgroundChange() {
    const hero = document.querySelector('.home-header');
    if (!hero || shouldReduceMotion()) return;
    hero.classList.remove('is-changing-background');
    void hero.offsetWidth;
    hero.classList.add('is-changing-background');
    window.setTimeout(() => hero.classList.remove('is-changing-background'), 650);
}

function setColorMode(mode) {
    if (!['light', 'dark', 'auto'].includes(mode)) return;
    changeDeviceAppearance({ colorMode: mode });
}

// Le nom du bouton suit l'état du menu, au clic comme après un rechargement (T59).
function labelSidebarButton() {
    const collapsed = document.body.classList.contains('sidebar-collapsed');
    const button = document.querySelector('.nav-collapse-button');
    button?.setAttribute('aria-expanded', String(!collapsed));
    button?.setAttribute('aria-label', collapsed ? 'Développer le menu' : 'Réduire le menu');
}

function toggleSidebar() {
    const collapsed = document.body.classList.toggle('sidebar-collapsed');
    labelSidebarButton();
    try { localStorage.setItem('getready_sidebar_collapsed', String(collapsed)); } catch {}
}

function setMotionPreference(mode) {
    if (!['system', 'reduced'].includes(mode)) return;
    changeDeviceAppearance({ motion: mode });
}

function toggleMotionPreference(input) {
    setMotionPreference(input?.checked ? 'system' : 'reduced');
}

function resetAppearance() {
    // L'appareil seulement : la photo, choisie dans « Modifier le séjour », est la même pour tous les membres.
    changeDeviceAppearance({ colorMode: 'auto', motion: 'system' });
}

function setTripBackupFeedback(message, state = '') {
    const feedback = document.getElementById('trip-backup-feedback');
    if (!feedback) return;
    feedback.textContent = message;
    feedback.dataset.state = state;
}

function escapeICalendarText(value) {
    return String(value ?? '')
        .replace(/\\/g, '\\\\')
        .replace(/\r?\n/g, '\\n')
        .replace(/,/g, '\\,')
        .replace(/;/g, '\\;');
}

function foldICalendarLine(line) {
    let result = '';
    let currentLength = 0;
    for (const character of Array.from(line)) {
        const byteLength = new TextEncoder().encode(character).length;
        if (currentLength + byteLength > 75) {
            result += '\r\n ';
            currentLength = 1;
        }
        result += character;
        currentLength += byteLength;
    }
    return result;
}

function calendarDurationBetween(startTime, endTime) {
    if (!startTime || !endTime) return '';
    const [startHours, startMinutes] = startTime.split(':').map(Number);
    const [endHours, endMinutes] = endTime.split(':').map(Number);
    let minutes = endHours * 60 + endMinutes - (startHours * 60 + startMinutes);
    if (minutes <= 0) minutes += 24 * 60;
    const hours = Math.floor(minutes / 60);
    const remainder = minutes % 60;
    return `PT${hours ? `${hours}H` : ''}${remainder ? `${remainder}M` : ''}`;
}

// Durée réelle quand les deux fuseaux sont connus : Paris 10:00 – Londres 10:30 dure 1 h 30, pas 30 min.
const calendarMinutes = minutes => (minutes ? `PT${Math.floor(minutes / 60) ? `${Math.floor(minutes / 60)}H` : ''}${minutes % 60 ? `${minutes % 60}M` : ''}` : '');

function buildItineraryCalendar(events, tripTitle, generatedAt = new Date()) {
    const stamp = generatedAt.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
    const lines = [
        'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//GetReady//Itinerary//FR',
        'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', `X-WR-CALNAME:${escapeICalendarText(tripTitle || 'Séjour GetReady')}`
    ];
    events.forEach((event, index) => {
        lines.push('BEGIN:VEVENT');
        lines.push(`UID:${escapeICalendarText(event.uid || `getready-${index}@getready.local`)}`);
        lines.push(`DTSTAMP:${stamp}`);
        lines.push(`SUMMARY:${escapeICalendarText(event.title)}`);
        if (event.time) {
            lines.push(`DTSTART:${event.instant || `${event.date}T${event.time.replace(':', '')}00`}`);
            if (event.duration) lines.push(`DURATION:${event.duration}`);
        } else {
            lines.push(`DTSTART;VALUE=DATE:${event.date}`);
            lines.push('DURATION:P1D');
        }
        if (event.location) lines.push(`LOCATION:${escapeICalendarText(event.location)}`);
        if (event.description) lines.push(`DESCRIPTION:${escapeICalendarText(event.description)}`);
        lines.push('END:VEVENT');
    });
    lines.push('END:VCALENDAR');
    return `${lines.map(foldICalendarLine).join('\r\n')}\r\n`;
}

function exportItineraryCalendar() {
    const status = document.getElementById('calendar-export-status');
    const events = [];
    (appData.programme || []).forEach((destination, destinationIndex) => {
        (destination.activites || []).forEach((activity, activityIndex) => {
            const date = resolveTripDate(activity.date);
            if (!date) return;
            const dateValue = `${date.getFullYear()}${String(date.getMonth() + 1).padStart(2, '0')}${String(date.getDate()).padStart(2, '0')}`;
            events.push({
                uid: `activity-${activity.id ?? `${destinationIndex}-${activityIndex}`}@getready.local`,
                date: dateValue,
                time: timeToPickerValue(activity.heure),
                duration: calendarDurationBetween(timeToPickerValue(activity.heure), timeToPickerValue(activity.heureFin)) || 'PT1H',
                title: activity.texte || destination.ville || 'Activité du séjour',
                location: destination.ville || '',
                description: activity.lien ? `Lien utile : ${activity.lien}` : '',
                where: { city: destination.ville }
            });
        });
    });
    (appData.vols || []).forEach((flight, index) => {
        const date = resolveTripDate(flight.date);
        if (!date) return;
        const dateValue = `${date.getFullYear()}${String(date.getMonth() + 1).padStart(2, '0')}${String(date.getDate()).padStart(2, '0')}`;
        const route = [flight.depCity || flight.dep, flight.arrCity || flight.arr].filter(Boolean).join(' → ');
        const details = [flight.compagnie, flight.num1 && `Vol ${flight.num1}`, route && `Trajet : ${route}`, arrivalText(flightTimes(flight), flight.arrTime).replace(/^a/, 'A')].filter(Boolean);
        events.push({
            uid: `flight-${flight.id ?? index}@getready.local`,
            date: dateValue,
            time: timeToPickerValue(flight.depTime),
            duration: calendarMinutes(flightTimes(flight)?.minutes),
            title: `${flight.type || 'Vol'}${route ? ` · ${route}` : ''}`,
            location: [flight.depCity, flight.dep].filter(Boolean).join(' · '),
            where: { code: flight.dep, city: flight.depCity, isDeparture: true },
            description: details.join('\n')
        });
    });
    (appData.transports || []).forEach((transport, index) => {
        const date = resolveTripDate(transport.date);
        if (!date) return;
        const dateValue = `${date.getFullYear()}${String(date.getMonth() + 1).padStart(2, '0')}${String(date.getDate()).padStart(2, '0')}`;
        const time = timeToPickerValue(transport.depTime);
        const arrivalTime = timeToPickerValue(transport.arrTime);
        const duration = calendarMinutes(transportTimes(transport)?.minutes) || calendarDurationBetween(time, arrivalTime);
        const details = [];
        if (transport.arrStation) details.push(`Arrivée : ${transport.arrStation}${arrivalTime ? ` à ${arrivalTime}` : ''}`);
        if (transport.notes) details.push(transport.notes);
        events.push({
            uid: `transport-${transport.id ?? index}@getready.local`,
            date: dateValue,
            time,
            duration,
            title: transport.train || transport.type || 'Déplacement du séjour',
            location: transport.depStation || '',
            where: { city: transport.depStation, isDeparture: true },
            description: details.join('\n')
        });
    });
    (appData.billets || []).forEach((billet, index) => {
        const status = getBilletStatus(billet);
        if (status === 'annule') return;
        const date = resolveTripDate(billet.date);
        if (!date) return;
        const dateValue = `${date.getFullYear()}${String(date.getMonth() + 1).padStart(2, '0')}${String(date.getDate()).padStart(2, '0')}`;
        const details = [
            `Statut : ${getBilletStatusLabel(status)}`,
            billet.reference && `Référence : ${billet.reference}`,
            billet.lien && `Billet : ${billet.lien}`,
            billet.notes
        ].filter(Boolean);
        events.push({
            uid: `billet-${billet.id ?? index}@getready.local`,
            date: dateValue,
            time: timeToPickerValue(billet.heure),
            title: `Billet · ${billet.nom || 'Réservation'}`,
            location: billet.lieu || '',
            where: { city: billet.lieu, orStage: true },
            description: details.join('\n')
        });
    });
    // Heure du lieu, puis heure universelle : sans cela, un agenda en ligne prenait 10:00 à Tokyo pour 10:00 à Paris. Lieu pas
    // reconnu : l'heure est écrite telle quelle, comme avant.
    const travels = tripTravels();
    let isAbroad = false, unknownCount = 0;
    events.filter(event => event.time).forEach(event => {
        const day = event.date.replace(/(\d{4})(\d\d)(\d\d)/, '$1-$2-$3');
        const zone = appointmentZone(day, event.time, event.where, travels);
        if (!zone) return void (unknownCount += 1);
        event.instant = calendarInstant(day, event.time, zone);
        if (!deviceShift(day, event.time, zone)) return;
        isAbroad = true;
        event.description = [`Heure locale : ${event.time}`, event.description].filter(Boolean).join('\n');
    });
    if (!events.length) {
        if (status) status.textContent = 'Aucun élément daté à exporter. Ajoute une activité, un trajet, un vol ou une réservation.';
        return;
    }
    try {
        const blob = new Blob([buildItineraryCalendar(events, appData.tripTitle)], { type: 'text/calendar;charset=utf-8' });
        const objectUrl = URL.createObjectURL(blob);
        const link = document.createElement('a');
        const safeTitle = String(appData.tripTitle || 'sejour').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
            .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'sejour';
        link.href = objectUrl;
        link.download = `${safeTitle}-itineraire.ics`;
        document.body.appendChild(link);
        link.click();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
        if (status) status.textContent = `${events.length} élément${events.length > 1 ? 's exportés' : ' exporté'} dans le calendrier.${isAbroad && unknownCount ? ` Lieu pas reconnu pour ${unknownCount} : vérifie ${unknownCount > 1 ? 'leur' : 'son'} heure.` : ''}`;
    } catch {
        if (status) status.textContent = 'Le téléchargement a échoué. Réessaie depuis un autre navigateur.';
    }
}

function escapeCsvCell(value, protectFormula = true) {
    let text = String(value ?? '');
    // eslint-disable-next-line no-control-regex -- caractères de contrôle cherchés exprès
    if (protectFormula && /^[\u0000-\u0020]*[=+\-@]/.test(text)) text = `'${text}`;
    return `"${text.replace(/"/g, '""')}"`;
}

// Nombre pour un tableur français : virgule décimale, sans espace ni symbole, « - » pour un négatif.
const csvAmount = (value, digits = 20) => (Number.isFinite(value) ? new Intl.NumberFormat('fr-FR', { useGrouping: false, maximumFractionDigits: digits }).format(value) : '');

// Bilan sous la liste : les chiffres de la page Budget (budgetResult), jamais un second calcul.
// Total partiel ou remboursements incertains : on le dit au lieu d'écrire un chiffre faux (T3).
function budgetSummaryCsvRows(summary, people) {
    const { baseCurrency: base, total, paid, totalsByCategory, paidByPerson, sharedByPerson, settlements, partialNote, splitNote, unpaidNote, isForeign } = summary;
    const digits = Math.round(Math.log10(summary.minorUnits || 100));
    const money = value => csvAmount(Math.round(value * 10 ** digits) / 10 ** digits, digits);
    const participants = [...new Set(people || [])];
    const rows = [[], ['Bilan du budget', `Montants en ${base}`], ['Total prévu', money(total)], ['Déjà payé', money(paid)], ['Reste à payer', money(total - paid)]];
    if (partialNote) rows.push(['Attention', `Total partiel : ${partialNote}.`]);
    const categories = Object.entries(totalsByCategory).filter(([, value]) => value > 0).sort((a, b) => b[1] - a[1]);
    if (categories.length) rows.push([], ['Par catégorie', `Montant (${base})`, 'Part du total'], ...categories.map(([name, value]) => [name, money(value), `${total > 0 ? Math.round(value / total * 100) : 0} %`]));
    rows.push([], ['Qui doit quoi']);
    if (participants.length < 2) rows.push(['Ajoute au moins deux participants dans Budget pour savoir qui doit quoi.']);
    else if (splitNote) rows.push(['Attention', `Remboursements à recalculer : ${splitNote}.`]);
    else {
        rows.push(['Personne', `A payé (${base})`, `Sa part (${base})`, 'Solde (+ à recevoir, - à rendre)'],
            ...participants.map(name => [name, money(paidByPerson[name] || 0), money(sharedByPerson[name] || 0), money((paidByPerson[name] || 0) - (sharedByPerson[name] || 0))]));
        rows.push([]);
        if (settlements.length) rows.push(['De', 'À', `Montant (${base})`], ...settlements.map(({ from, to, amount }) => [from, to, money(amount)]));
        else rows.push([paid > 0 ? 'Les comptes sont équilibrés : personne ne doit rien.' : 'Aucune dépense payée pour l’instant.']);
        if (isForeign && settlements.length) rows.push(['Note', 'Calculé avec les taux de change du moment : les montants peuvent bouger un peu.']);
    }
    if (unpaidNote) rows.push(['Note', unpaidNote]);
    return rows.map(row => row.map(cell => escapeCsvCell(cell, !/^-?\d+(,\d+)?$/.test(cell))));
}

// summary (facultatif) : ajoute le montant converti de chaque dépense et le bilan dessous.
function buildBudgetCsv(expenses, people, summary = null) {
    const headers = ['Dépense', 'Montant', 'Devise', ...(summary ? [`Montant en ${summary.baseCurrency}`] : []), 'Catégorie', 'Statut', 'Payé par', 'Partagé entre', 'Parts', 'Moyen de paiement'];
    const rows = expenses.map((expense, index) => {
        const amount = Number(expense.amount ?? expense.eur);
        const beneficiaries = Array.isArray(expense.beneficiaires) ? expense.beneficiaires : (Array.isArray(people) ? people : []);
        const parts = beneficiaries.map(name => `${name}: ${getValidBudgetShare(expense.parts?.[name])}`).join(', ');
        const payers = Array.isArray(expense.payeurs) ? expense.payeurs : [];
        return [
            escapeCsvCell(expense.nom),
            escapeCsvCell(Number.isFinite(amount) ? new Intl.NumberFormat('fr-FR', { useGrouping: false, maximumFractionDigits: 20 }).format(amount) : '', false),
            escapeCsvCell(expense.currency || 'EUR'),
            ...(summary ? [escapeCsvCell(summary.converted[index] === null ? 'taux indisponible' : csvAmount(summary.converted[index], 2), false)] : []),
            escapeCsvCell(expense.categorie || 'Autre'),
            escapeCsvCell(expense.paid ? 'Payée' : 'À payer'),
            escapeCsvCell(payers.join(', ')),
            escapeCsvCell(beneficiaries.join(', ')),
            escapeCsvCell(parts),
            escapeCsvCell(expense.methode || '')
        ];
    });
    const all = [headers.map(cell => escapeCsvCell(cell)), ...rows, ...(summary ? budgetSummaryCsvRows(summary, people) : [])];
    return `\uFEFF${all.map(row => row.join(';')).join('\r\n')}\r\n`;
}

// Mêmes chiffres que la page Budget. Appelé aussi depuis le bilan du voyage, avec sa propre ligne d'état.
function budgetExportSummary() {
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

function buildBilletsCsv(billets) {
    const headers = ['Réservation', 'Date', 'Heure', 'Lieu', 'Référence', 'Statut', 'Lien', 'Notes'];
    const rows = billets.map(billet => [
        escapeCsvCell(billet.nom),
        escapeCsvCell(billet.date),
        escapeCsvCell(timeToPickerValue(billet.heure)),
        escapeCsvCell(billet.lieu),
        escapeCsvCell(billet.reference),
        escapeCsvCell(getBilletStatusLabel(getBilletStatus(billet))),
        escapeCsvCell(billet.lien),
        escapeCsvCell(billet.notes)
    ]);
    return `\uFEFF${[headers, ...rows].map(row => row.join(';')).join('\r\n')}\r\n`;
}

function exportBilletsCsv() {
    const billets = appData.billets || [];
    const status = document.getElementById('billet-export-status');
    if (!billets.length) {
        if (status) status.textContent = 'Ajoute une réservation pour créer un fichier CSV.';
        return;
    }
    try {
        const blob = new Blob([buildBilletsCsv(billets)], { type: 'text/csv;charset=utf-8' });
        const objectUrl = URL.createObjectURL(blob);
        const link = document.createElement('a');
        const safeTitle = String(appData.tripTitle || 'sejour').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
            .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'sejour';
        link.href = objectUrl;
        link.download = `${safeTitle}-reservations.csv`;
        document.body.appendChild(link);
        link.click();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
        if (status) status.textContent = `${billets.length} réservation${billets.length > 1 ? 's exportées' : ' exportée'} au format CSV.`;
    } catch {
        if (status) status.textContent = 'Le téléchargement a échoué. Réessaie depuis un autre navigateur.';
    }
}

function exportTripBackup(data = appData) {
    try {
        const backup = {
            format: 'cap-commun-backup',
            version: 1,
            exportedAt: new Date().toISOString(),
            data
        };
        const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
        const objectUrl = URL.createObjectURL(blob);
        const link = document.createElement('a');
        const safeTitle = String(data.tripTitle || 'sejour')
            .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
            .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'sejour';
        link.href = objectUrl;
        link.download = `${safeTitle}-getready.json`;
        document.body.appendChild(link);
        link.click();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
        setTripBackupFeedback('Copie téléchargée. Tu pourras la réimporter sur un autre appareil.', 'success');
        return true;
    } catch {
        setTripBackupFeedback('Le téléchargement a échoué. Réessaie depuis un autre navigateur.', 'error');
        return false;
    }
}

// Ancienne démo « Lisbonne » mise de côté (js/ancienne-demo.js) : proposer de l'effacer, une fois par ouverture, quand
// l'appli est affichée et qu'aucune autre fenêtre n'est ouverte.
let oldDemoAsked = false;
async function offerToEraseOldDemo() {
    if (oldDemoAsked || DEMO_PREVIEW || READ_LINK_VIEW || document.documentElement.classList.contains('auth-required')
        || document.querySelector('dialog[open], .modal.active')) return;
    const demo = readOldDemo(localStorage);
    if (!demo) return;
    oldDemoAsked = true;
    const added = countAdditions(demo);
    const answer = await askConfirm({
        title: 'Effacer l’ancienne démo ?',
        message: `Ce navigateur gardait « ${demo.tripTitle || 'Lisbonne entre copines'} », un exemple inventé d’une ancienne version. Il est mis de côté : il ne sera pas envoyé en ligne.${added ? ` Tu y avais ajouté ${added} élément${added > 1 ? 's' : ''}.` : ''}`,
        confirmLabel: 'Effacer la démo',
        cancelLabel: 'Plus tard',
        danger: true,
        checkbox: 'Télécharger une copie avant',
        checkboxHint: 'Utile si tu l’avais complétée avec de vraies informations.'
    });
    if (!answer) return;
    if (answer.checked && !exportTripBackup(demo)) {
        showMessage({ title: 'Rien n’a été effacé', message: 'La copie n’a pas pu être téléchargée. L’ancienne démo reste de côté : la question reviendra à la prochaine ouverture.' });
        return;
    }
    localStorage.removeItem(OLD_DEMO_KEY);
}
window.addEventListener('getready:sync-status', () => { if (!oldDemoAsked) window.setTimeout(offerToEraseOldDemo, 800); });

function importTripBackup(fileInput) {
    const file = fileInput.files?.[0];
    if (!file) return;
    (async () => {
        try {
            if (file.size > 5 * 1024 * 1024) throw new Error('Le fichier dépasse la limite de 5 Mo.');
            const backup = JSON.parse(await file.text());
            const data = backup?.format === 'cap-commun-backup' && backup?.version === 1 ? backup.data : null;
            const requiredLists = ['vols', 'programme', 'checklist', 'budget', 'transports', 'billets', 'infos'];
            if (!data || typeof data !== 'object' || Array.isArray(data) || typeof data.tripTitle !== 'string' ||
                requiredLists.some(key => !Array.isArray(data[key]))) {
                throw new Error('Ce fichier n’est pas une copie GetReady valide.');
            }
            // La question ne bloque plus la page (M9) : pendant qu'elle est ouverte, une mise à jour peut arriver, ou
            // le séjour et le compte peuvent changer (autre onglet). On n'importe que si le séjour affiché est le même.
            const shownData = appData;
            const confirmed = await askConfirm({
                title: 'Importer cette copie ?',
                message: `« ${data.tripTitle} » remplacera le séjour affiché. S’il est enregistré en ligne, la version en ligne sera aussi remplacée, pour toutes les personnes du séjour.`,
                confirmLabel: 'Importer et remplacer',
                danger: true
            });
            if (!confirmed) {
                setTripBackupFeedback('Import annulé. Tes données actuelles n’ont pas été remplacées.');
                return;
            }
            if (appData !== shownData) {
                setTripBackupFeedback('Le séjour affiché a changé pendant la question (mise à jour reçue, autre séjour ou autre compte) : rien n’a été importé. Recommence l’import si besoin.', 'error');
                return;
            }

            // Le séjour actuel est mis de côté d'abord : sans cette copie, on n'importe pas.
            if (!keepTripBeforeImport()) throw new Error('Pas assez de place pour garder ton séjour actuel : rien n’a été importé. Télécharge d’abord une copie, puis recommence.');
            replaceShownTrip(data);
            setTripBackupFeedback(`« ${appData.tripTitle} » a été importé. Tu peux revenir à la version d’avant, juste au-dessus.`, 'success');
        } catch (error) {
            setTripBackupFeedback(error.message || 'Import impossible. Vérifie le fichier et réessaie.', 'error');
        } finally {
            fileInput.value = '';
        }
    })();
}

// Séjour affiché remplacé d'un coup (import, retour à la version d'avant) : enregistré, puis tout est redessiné.
function replaceShownTrip(data) {
    const previousData = appData;
    appData = data;
    try {
        ensureDataShape();
        migrateLegacyProgramme();
        saveToLocalStorage();
    } catch (error) {
        appData = previousData;
        throw error;
    }
    selectedItineraryProgrammeId = null;
    Object.keys(selectedItineraryDayByProgramme).forEach(key => delete selectedItineraryDayByProgramme[key]);
    Object.keys(selectedItineraryRouteModeByDay).forEach(key => delete selectedItineraryRouteModeByDay[key]);
    currentChecklistScope = 'voyage';
    currentChecklistFilter = 'all';
    currentChecklistSearch = '';
    collapsedChecklistCategories.clear();
    [expandedVols, expandedTransports].forEach(open => Object.keys(open).forEach(key => delete open[key]));
    refreshAllUI();
}

// Version d'avant (E7) : celle que remplace un import, ou celle qui n'est pas choisie entre deux versions d'un séjour. Une
// par séjour, gardée sur cet appareil. L'ancienne clé, sans séjour, est encore lue.
function beforeImportKey(mark = currentTripMark()) {
    return `${STORAGE_KEY}_before_import${mark ? `:${mark}` : ''}`;
}

// Appelée par js/firebase-sync.js avant de remplacer une version. false : plus de place sur l'appareil.
function keepReplacedTrip(mark, data) {
    try {
        localStorage.setItem(beforeImportKey(mark), JSON.stringify({ trip: mark, savedAt: new Date().toISOString(), data }));
        renderTripBeforeImport();
        return true;
    } catch {
        return false;
    }
}
if (typeof window !== 'undefined') window.keepReplacedTrip = keepReplacedTrip;
if (typeof window !== 'undefined') Object.assign(window, { exportTripBackup, forgetPieces }); // suppression d'un séjour (js/firebase-sync.js)

function keepTripBeforeImport() {
    try {
        localStorage.setItem(beforeImportKey(), JSON.stringify({ trip: currentTripMark(), savedAt: new Date().toISOString(), data: appData }));
        return true;
    } catch {
        return false;
    }
}

function readTripBeforeImport() {
    try {
        const copy = JSON.parse(localStorage.getItem(beforeImportKey()) || localStorage.getItem(beforeImportKey(null)) || 'null');
        return copy?.data && copy.trip === currentTripMark() ? copy : null;
    } catch {
        return null;
    }
}

function renderTripBeforeImport() {
    const block = document.getElementById('trip-before-import');
    if (!block) return;
    const copy = readTripBeforeImport();
    block.hidden = !copy;
    const label = document.getElementById('trip-before-import-label');
    if (copy && label) label.textContent = `Version d’avant : « ${copy.data.tripTitle || 'Mon séjour'} », gardée le ${new Date(copy.savedAt).toLocaleString('fr-FR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })}.`;
}

async function restoreTripBeforeImport() {
    const copy = readTripBeforeImport();
    if (!copy) return;
    const shownData = appData;
    const confirmed = await askConfirm({
        title: 'Revenir à la version d’avant ?',
        message: `« ${copy.data.tripTitle || 'Mon séjour'} » remplacera le séjour affiché, aussi en ligne et pour toutes les personnes du séjour. La version affichée maintenant sera gardée à sa place.`,
        confirmLabel: 'Revenir à cette version',
        danger: true
    });
    if (!confirmed) return;
    if (appData !== shownData) {
        setTripBackupFeedback('Le séjour affiché a changé pendant la question : rien n’a été remplacé. Recommence si besoin.', 'error');
        return;
    }
    try {
        // Échange des deux versions : on peut toujours revenir en arrière, rien n'est perdu.
        if (!keepTripBeforeImport()) throw new Error('Pas assez de place sur cet appareil : rien n’a été remplacé.');
        replaceShownTrip(copy.data);
        setTripBackupFeedback(`« ${appData.tripTitle} » est de nouveau affiché.`, 'success');
    } catch (error) {
        setTripBackupFeedback(error.message || 'Retour impossible. Réessaie.', 'error');
    }
}

// Dates complètes (js/dates-itineraire.js) : même chemin que l'import d'une copie, donc la version d'avant est gardée et
// « Revenir à cette version » l'annule. Proposé seulement si l'interrupteur est allumé.
function renderFullDatesTool() {
    const block = document.getElementById('trip-full-dates');
    if (block) block.hidden = !fullDatesOpen() || isReadOnlyTrip || usesFullDates() || !(appData.programme || []).length;
}

async function convertTripDates() {
    if (!requireEditor() || !fullDatesOpen() || usesFullDates()) return;
    const shownData = appData;
    const { reason, unread } = convertItinerary(appData, resolveTripDate);
    if (reason) {
        setTripBackupFeedback(reason === 'no-dates'
            ? 'Indique d’abord les dates du séjour : sans elles, l’année des journées n’est pas sûre. Rien n’a changé.'
            : 'Les dates de ce séjour ne peuvent pas être converties sans risque. Rien n’a changé.', 'error');
        return;
    }
    const confirmed = await askConfirm({
        title: 'Enregistrer l’année des journées ?',
        message: `Chaque journée de l’itinéraire garde le jour affiché aujourd’hui, avec son année, pour toutes les personnes du séjour.${unread.length ? ` ${unread.length > 1 ? 'Dates illisibles, gardées telles quelles' : 'Date illisible, gardée telle quelle'} : ${unread.join(', ')}.` : ''} La version d’avant est gardée sur cet appareil : tu pourras y revenir ici.`,
        confirmLabel: 'Enregistrer l’année'
    });
    if (!confirmed) return;
    if (appData !== shownData) {
        setTripBackupFeedback('Le séjour affiché a changé pendant la question : rien n’a été converti. Recommence si besoin.', 'error');
        return;
    }
    try {
        const result = convertItinerary(appData, resolveTripDate);
        if (result.reason) throw new Error('Les dates ont changé pendant la question : rien n’a été converti.');
        if (!keepTripBeforeImport()) throw new Error('Pas assez de place pour garder ton séjour actuel : rien n’a été converti.');
        replaceShownTrip(result.data);
        setTripBackupFeedback('L’année des journées est enregistrée. Tu peux revenir à la version d’avant, juste au-dessus.', 'success');
    } catch (error) {
        setTripBackupFeedback(error.message || 'Conversion impossible. Rien n’a changé.', 'error');
    }
}
if (typeof window !== 'undefined') window.getReadyItineraryDates = { align: versions => alignVersions(versions, resolveTripDate) };

// Recalcule tout l'affichage - appelée au chargement ET quand une donnée arrive de l'autre téléphone
// « 3 réservations exportées… » devient faux dès que le séjour change (T42).
function clearExportMessages() {
    for (const id of ['calendar-export-status', 'budget-export-status', 'billet-export-status', 'billet-share-status']) {
        const status = document.getElementById(id);
        if (status?.textContent) status.textContent = '';
    }
}

function refreshAllUI() {
    hideStaleUndoToast();
    clearExportMessages();
    renderTripBeforeImport();
    renderFullDatesTool();
    applyAppearancePreferences();
    buildChecklistSelector();
    updateCountdown();
    renderTodayCard();
    renderVols();
    renderTransports();
    renderProgramme();
    renderChecklist();
    updateBudgetUI();
    renderInfos();
    renderVotes();
    renderWishlist();
    renderTravelDocuments();
    renderCountries();
    renderReviewCard();
    if (document.body.dataset.page === 'bilan') renderTripReview();
    renderBillets();
    renderDashboardSummary();
    renderNoTripState();
    void refreshPieces();
    // Rappels du téléphone (js/notifications.js) : ils suivent toute nouvelle version du séjour affiché.
    if (typeof schedulePushSync === 'function') {
        renderPushPanel();
        schedulePushSync();
    }
}
// Appelé aussi quand une version arrive d'un autre appareil : la personne garde sa place (T18).
window.refreshAllUI = () => { keepFocus(() => { refreshAllUI(); refreshOpenTripEntry(); }); };
// Version reçue d'ailleurs (ou autre séjour) : ce qu'elle contient n'est jamais annoncé au groupe par cet appareil.
const refreshFromSync = window.refreshAllUI;
window.refreshAllUI = () => {
    refreshFromSync();
    if (typeof markGroupSeen === 'function') markGroupSeen();
};
// Version reçue d'ailleurs, ou autre séjour ouvert : les rappels du téléphone suivent (js/notifications.js).
window.addEventListener('getready:trips', () => { if (typeof renderPushPanel === 'function') renderPushPanel(); });
// js/firebase-sync.js (lien de lecture créé ou coupé) : enregistré comme une modification de l'écran.
window.saveTripFromSync = () => { saveToLocalStorage(); };

// Do not leave the previous account or trip visible while its cloud document
// is being loaded. The sync layer restores a matching local draft when one exists.
window.resetAppDataForSyncContext = function resetAppDataForSyncContext() {
    appData = createEmptyTripData();
    currentBudgetFilters = { query: '', category: 'all', status: 'all' };
    const budgetSearch = document.getElementById('budget-search');
    const budgetCategory = document.getElementById('budget-category-filter');
    const budgetStatus = document.getElementById('budget-status-filter');
    if (budgetSearch) budgetSearch.value = '';
    if (budgetCategory) budgetCategory.value = 'all';
    if (budgetStatus) budgetStatus.value = 'all';
    currentBilletFilters = { query: '', status: 'all', sort: 'date' };
    const billetSearch = document.getElementById('billet-search');
    const billetStatus = document.getElementById('billet-status-filter');
    const billetSort = document.getElementById('billet-sort-filter');
    if (billetSearch) billetSearch.value = '';
    if (billetStatus) billetStatus.value = 'all';
    if (billetSort) billetSort.value = 'date';
    ensureDataShape();
    refreshAllUI();
};

function getDashboardChecklistProgress(data) {
    const seen = new Set();
    let total = 0;
    let completed = 0;
    const addScope = (items, scope) => {
        if (!Array.isArray(items)) return;
        items.forEach((item, index) => {
            const key = item?.id === undefined || item?.id === null ? `${scope}:index:${index}` : `${scope}:id:${item.id}`;
            if (seen.has(key)) return;
            seen.add(key);
            total += 1;
            if (item?.checked) completed += 1;
        });
    };
    addScope(data.checklist, 'trip');
    const daily = data.checklistsJour || {};
    const destinations = Array.isArray(data.programme) ? data.programme : [];
    const visitedDestinations = new Set();
    destinations.forEach(destination => {
        if (!destination?.id) return;
        const scope = String(destination.id);
        if (visitedDestinations.has(scope)) return;
        visitedDestinations.add(scope);
        addScope(daily[destination.id], `destination:${scope}`);
    });
    return { total, completed, remaining: total - completed };
}

let dashboardSyncState = 'ready';
let dashboardTripsSnapshot = { trips: [], selected: null, complete: false, signedOut: false, loading: true };
let dashboardUserName = '';
let profileOwner = ''; // compte connecté : le profil (js/profil.js) est rangé par compte

function renderDashboardReservationSummary() {
    const element = document.getElementById('dashboard-reservations');
    if (!element) return;
    const detail = document.getElementById('dashboard-reservations-detail');
    if (dashboardSyncState === 'loading') {
        element.textContent = 'Chargement…';
        element.title = 'Mise à jour des réservations du séjour.';
        element.setAttribute('aria-label', 'Chargement des réservations du séjour.');
        if (detail) detail.textContent = 'Mise à jour du carnet';
        return;
    }
    const reservations = (appData.billets || []).filter(item => getBilletStatus(item) !== 'annule');
    const pendingCount = reservations.filter(item => getBilletStatus(item) === 'a-reserver').length;
    const confirmedCount = reservations.length - pendingCount;
    if (detail) {
        detail.textContent = reservations.length
            ? `${confirmedCount} confirmée${confirmedCount > 1 ? 's' : ''} sur ${reservations.length}`
            : 'Rien d’enregistré';
    }
    if (pendingCount) {
        element.textContent = `${pendingCount} à réserver`;
        element.title = `${pendingCount} réservation${pendingCount > 1 ? 's' : ''} à effectuer.`;
        element.setAttribute('aria-label', `${pendingCount} réservation${pendingCount > 1 ? 's' : ''} à effectuer. Ouvrir le Carnet.`);
    } else if (reservations.length) {
        element.textContent = 'À jour';
        element.title = 'Aucune réservation à effectuer.';
        element.setAttribute('aria-label', `${reservations.length} réservation${reservations.length > 1 ? 's' : ''} enregistrée${reservations.length > 1 ? 's' : ''}, aucune à réserver. Ouvrir le Carnet.`);
    } else {
        element.textContent = 'Aucune';
        element.title = 'Aucune réservation enregistrée pour ce séjour.';
        element.setAttribute('aria-label', 'Aucune réservation enregistrée. Ouvrir le Carnet pour en ajouter.');
    }
}

function getNamedTripDestinations(data) {
    return (Array.isArray(data?.programme) ? data.programme : [])
        .filter(destination => String(destination?.ville || '').trim());
}

// Réservations encore à faire et vols du séjour, pour « À ne pas oublier » et pour les rappels du téléphone.
function reminderLists(day) {
    return {
        bookings: (appData.billets || []).filter(item => getBilletStatus(item) === 'a-reserver').map(item => ({ name: item.nom || 'Réservation', day: day(item.date) })),
        flights: (appData.vols || []).map(item => ({ name: item.num1 ? `Vol ${item.num1}` : `Vol ${[item.depCity || item.dep, item.arrCity || item.arr].filter(Boolean).join(' → ')}`.trim(), day: day(item.date), time: timeToPickerValue(item.depTime) }))
    };
}

// « À ne pas oublier » (js/rappels.js) : recalculé à chaque mise à jour de l'accueil, avec les mêmes calculs que les pages.
function renderDashboardReminders() {
    const section = document.getElementById('dashboard-reminders');
    const list = document.getElementById('dashboard-reminders-list');
    if (!section || !list) return;
    const day = value => dateToPickerValue(parsePickerDate(value));
    const now = new Date();
    const reminders = dashboardSyncState === 'loading' || hasNoTrip() ? [] : tripReminders({
        today: dateToPickerValue(now),
        clock: `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`,
        start: day(appData.tripStart),
        end: day(appData.tripEnd),
        documents: travelDocumentRows(),
        ...reminderLists(day),
        checklist: getDashboardChecklistProgress(appData),
        unpaid: (appData.budget || []).filter(item => !item.paid && Number(item.amount ?? item.eur) > 0).length,
        votes: waitingVotes(appData.votes, appData.voteBallots, currentVoter())
    }, shortDayLabel);
    section.hidden = !reminders.length;
    list.innerHTML = reminders.map(item => `<li><button type="button" class="reminder-row is-${item.level}" ${actionAttrs(item.action, item.args)}>
        <span class="reminder-icon" aria-hidden="true"><i class="fa-solid ${item.icon}"></i></span><span class="reminder-text">${item.level === 'alert' ? '<span class="visually-hidden">Urgent : </span>' : ''}${esc(item.text)}</span>
        <i class="fa-solid fa-chevron-right reminder-arrow" aria-hidden="true"></i></button></li>`).join('');
}

function renderDashboardSummary() {
    renderDashboardTripShell();
    renderDashboardReminders();
    const destinations = getNamedTripDestinations(appData);
    const programmeEntries = Array.isArray(appData.programme) ? appData.programme : [];
    const destinationCount = destinations.length;
    const activityCount = programmeEntries.reduce((sum, destination) =>
        sum + (Array.isArray(destination?.activites) ? destination.activites.length : 0), 0);
    const baseCurrency = appData.budgetCurrency || 'EUR';
    const isLoading = dashboardSyncState === 'loading';
    let budgetConversionUnavailable = false;
    let paidBudget = 0;
    const plannedBudget = (appData.budget || []).reduce((sum, expense) => {
        const converted = convertCurrency(Number(expense.amount ?? expense.eur) || 0, expense.currency || 'EUR', baseCurrency);
        if (converted === null) {
            budgetConversionUnavailable = true;
            return sum;
        }
        if (expense.paid) paidBudget += converted;
        return sum + converted;
    }, 0);
    const preparation = getDashboardChecklistProgress(appData);
    const hasBudgetEntries = (appData.budget || []).length > 0;
    const preparationPercent = preparation.total ? Math.round((preparation.completed / preparation.total) * 100) : 0;
    const activityElement = document.getElementById('dashboard-activities');
    if (activityElement) activityElement.textContent = isLoading ? 'Chargement…' : activityCount;
    const activityDetail = document.getElementById('dashboard-activities-detail');
    if (activityDetail) activityDetail.textContent = isLoading ? 'Mise à jour du séjour' : `${destinationCount} étape${destinationCount === 1 ? '' : 's'}`;
    renderDashboardReservationSummary();
    const budgetElement = document.getElementById('dashboard-budget');
    budgetElement.textContent = isLoading ? 'Chargement…' : !hasBudgetEntries ? 'À renseigner' : budgetConversionUnavailable ? 'Indisponible' : formatCurrency(plannedBudget, baseCurrency);
    budgetElement.title = isLoading ? 'Mise à jour du budget du séjour.' : !hasBudgetEntries
        ? 'Ajoute une dépense pour commencer à suivre le budget.'
        : budgetConversionUnavailable ? 'Total indisponible : certains taux de conversion ne sont pas disponibles.' : '';
    budgetElement.setAttribute('aria-label', isLoading ? 'Chargement du budget du séjour.' : !hasBudgetEntries
        ? 'Budget non renseigné. Ouvrir la section Budget pour ajouter une dépense.'
        : budgetConversionUnavailable
            ? 'Budget prévu indisponible, certains taux de conversion manquent.'
            : `Budget prévu : ${formatCurrency(plannedBudget, baseCurrency)}, dont ${formatCurrency(paidBudget, baseCurrency)} payé et ${formatCurrency(Math.max(plannedBudget - paidBudget, 0), baseCurrency)} restant.`);
    const budgetDetail = document.getElementById('dashboard-budget-detail');
    if (budgetDetail) {
        budgetDetail.textContent = isLoading ? 'Mise à jour du budget'
            : !hasBudgetEntries ? 'Aucune dépense'
                : budgetConversionUnavailable ? 'Taux indisponible'
                    : `${formatCurrency(paidBudget, baseCurrency)} payé · ${formatCurrency(Math.max(plannedBudget - paidBudget, 0), baseCurrency)} restant`;
    }
    const checklistElement = document.getElementById('dashboard-checklist');
    if (checklistElement) checklistElement.textContent = isLoading ? 'Chargement…' : preparation.total ? `${preparation.remaining} à faire` : 'Aucun préparatif';
    const preparationProgress = document.getElementById('dashboard-prep-progress');
    if (preparationProgress) preparationProgress.textContent = isLoading ? 'Mise à jour du séjour' : preparation.total ? `${preparation.completed} sur ${preparation.total} terminée${preparation.total > 1 ? 's' : ''}` : 'Listes encore vides';
    const mainPreparationLabel = document.getElementById('dashboard-main-progress-label');
    if (mainPreparationLabel) mainPreparationLabel.textContent = isLoading
        ? 'Mise à jour des préparatifs…'
        : preparation.total ? 'Préparatifs' : 'Listes à compléter';
    const mainPreparationTrack = document.getElementById('dashboard-main-progress');
    if (mainPreparationTrack) {
        mainPreparationTrack.setAttribute('aria-valuenow', isLoading ? '0' : String(preparationPercent));
        mainPreparationTrack.setAttribute('aria-valuetext', isLoading
            ? 'Chargement des préparatifs.'
            : preparation.total ? `${preparationPercent} % des préparatifs terminés.` : 'Aucun préparatif enregistré.');
        mainPreparationTrack.setAttribute('aria-busy', String(isLoading));
        mainPreparationTrack.classList.toggle('is-loading', isLoading);
    }
    const mainPreparationPercent = document.getElementById('dashboard-main-progress-percent');
    if (mainPreparationPercent) mainPreparationPercent.textContent = !isLoading && preparation.total ? `${preparationPercent} %` : '';
    const mainPreparationBar = document.getElementById('dashboard-main-progress-bar');
    if (mainPreparationBar) mainPreparationBar.style.width = isLoading ? '0%' : `${preparationPercent}%`;
    renderDashboardBudgetCard(isLoading);
    renderDashboardPriorities();
    renderDashboardUpcomingActivities();

    const setupState = getFirstTripSetupState(appData);
    const setupGuide = document.getElementById('first-trip-guide');
    if (setupGuide) setupGuide.hidden = dashboardSyncState === 'loading' || setupState.complete;
    // Tant que le guide est affiché, il passe avant la carte du séjour sur téléphone.
    document.getElementById('page-accueil')?.classList.toggle('is-first-setup', Boolean(setupGuide && !setupGuide.hidden));
    const detailsStatus = document.getElementById('first-trip-details-status');
    if (detailsStatus) detailsStatus.textContent = setupState.detailsComplete ? 'Terminé' : 'À faire';
    const destinationStatus = document.getElementById('first-trip-destination-status');
    if (destinationStatus) destinationStatus.textContent = setupState.hasDestination ? 'Terminé' : 'À faire';
    const progress = document.getElementById('first-trip-progress');
    if (progress) {
        const completedSteps = Number(setupState.detailsComplete) + Number(setupState.hasDestination);
        progress.textContent = `${completedSteps} repère${completedSteps > 1 ? 's' : ''} sur 2 prêt${completedSteps > 1 ? 's' : ''}`;
    }
}

// --- CARTE BUDGET DE L'ACCUEIL ---
// L'anneau des dépenses, les 3 plus grosses catégories et ce qui reste à
// payer. Sans dépense : un seul bouton pour en ajouter une.
function renderDashboardBudgetCard(isLoading) {
    const body = document.getElementById('dashboard-budget-body');
    if (!body) return;
    if (isLoading) {
        body.innerHTML = '<p class="dashboard-budget-empty-text">Chargement du budget…</p>';
        return;
    }
    const baseCurrency = appData.budgetCurrency || 'EUR';
    const totalsByCategory = {};
    let total = 0;
    let paid = 0;
    // Dépenses qu'on ne sait pas convertir (taux indisponible) : une devise par dépense, pour dire la même chose
    // que la page Budget (« Total partiel : 3 dépenses en $CA ne sont pas comptées »).
    const unconvertedCurrencies = [];
    (appData.budget || []).forEach(expense => {
        const currency = expense.currency || 'EUR';
        const converted = convertCurrency(Number(expense.amount ?? expense.eur) || 0, currency, baseCurrency);
        if (converted === null) {
            unconvertedCurrencies.push(currency);
            return;
        }
        const category = budgetCategoryTiles[expense.categorie] ? expense.categorie : 'Autre';
        totalsByCategory[category] = (totalsByCategory[category] || 0) + converted;
        total += converted;
        if (expense.paid) paid += converted;
    });
    const rows = budgetBreakdownRows(totalsByCategory, total);
    if (!total && unconvertedCurrencies.length) {
        // Des dépenses existent, mais aucune n'est convertible : surtout pas « Aucune dépense » (T110).
        body.innerHTML = `
            <div class="dashboard-budget-empty">
                <span class="dashboard-budget-empty-ring" aria-hidden="true"></span>
                <div><strong>Total indisponible</strong><p class="dashboard-budget-empty-text">${esc(describeUnconvertedExpenses(unconvertedCurrencies, 'comptée'))}.</p>
                <button type="button" class="ep-btn-tonal dashboard-budget-add" ${actionAttrs('switchDashboardTab', ['budget'])}>Voir les dépenses</button></div>
            </div>`;
        return;
    }
    if (!(total > 0 && rows.length)) {
        body.innerHTML = `
            <div class="dashboard-budget-empty">
                <span class="dashboard-budget-empty-ring" aria-hidden="true"></span>
                <div><strong>Aucune dépense</strong><p class="dashboard-budget-empty-text">Note un premier prix pour voir où part ton budget.</p>
                <button type="button" class="ep-btn-tonal dashboard-budget-add" ${actionAttrs('quickAdd', ['depense'])}><i class="fa-solid fa-plus" aria-hidden="true"></i> Ajouter une dépense</button></div>
            </div>`;
        return;
    }
    const alerts = limitAlerts(limitRows(convertLimits(appData.budgetLimits, baseCurrency, convertCurrency), total, totalsByCategory));
    const shown = rows.slice(0, 3);
    const others = rows.slice(3).reduce((sum, row) => sum + row.value, 0);
    const legend = shown.map(row => `<li><span class="budget-breakdown-dot" style="background:${row.color}" aria-hidden="true"></span><span>${esc(row.category)}</span><strong>${row.percent} %</strong></li>`);
    if (others > 0) legend.push(`<li><span class="budget-breakdown-dot" style="background:${BUDGET_CHART_COLORS.Autre}" aria-hidden="true"></span><span>Autres</span><strong>${Math.round(others / total * 100)} %</strong></li>`);
    const remaining = Math.max(total - paid, 0);
    const paidPercent = Math.round(paid / total * 100);
    // Sur l'accueil, des montants arrondis se lisent d'un coup d'œil.
    const rounded = (value, currency) => {
        try {
            return new Intl.NumberFormat('fr-FR', { style: 'currency', currency, maximumFractionDigits: 0, minimumFractionDigits: 0 }).format(value);
        } catch {
            return formatCurrency(value, currency);
        }
    };
    body.innerHTML = `
        <div class="dashboard-budget-chart">
            ${budgetDonutMarkup(rows, total, baseCurrency, rounded)}
            <ul class="dashboard-budget-legend">${legend.join('')}</ul>
        </div>
        <div class="dashboard-budget-paid">
            <div class="dashboard-budget-paid-row"><span>Payé <strong>${esc(rounded(paid, baseCurrency))}</strong></span><span>Reste <strong>${esc(rounded(remaining, baseCurrency))}</strong></span></div>
            <span class="ep-progress dashboard-budget-progress" role="progressbar" aria-label="Part du budget déjà payée" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${paidPercent}" aria-valuetext="${paidPercent} % payé"><span style="width:${paidPercent}%"></span></span>
            ${alerts.length ? `<button type="button" class="dashboard-budget-alert is-${alerts[0].state}" ${actionAttrs('switchDashboardTab', ['budget'])}><i class="fa-solid fa-triangle-exclamation" aria-hidden="true"></i><span>${esc(alertText(alerts[0], value => formatCurrency(value, baseCurrency)))}${alerts.length > 1 ? `<small>et ${alerts.length - 1} autre${alerts.length > 2 ? 's' : ''} plafond${alerts.length > 2 ? 's' : ''} à surveiller</small>` : ''}</span></button>` : ''}
            ${unconvertedCurrencies.length ? `<div class="dashboard-budget-note">Total partiel : ${esc(describeUnconvertedExpenses(unconvertedCurrencies, 'comptée'))}.</div>` : ''}
        </div>`;
}

// --- CALENDRIER DE L'ACCUEIL ---
// Toujours ouvert. Flèches : mois précédent / suivant (‹ ›) et année (« »).
// Toucher deux jours change les dates du séjour (départ puis retour) ; un
// bandeau « Annuler » permet de revenir aux dates d'avant.
let dashboardCalendarMonth = null;
let dashboardCalendarKey = '';
let calendarPendingStart = null;

// Le mois affiché suit les dates du séjour : si elles changent (autre séjour,
// nouvelles dates), le calendrier revient sur le mois du départ.
function dashboardCalendarAnchor() {
    const key = `${appData.tripStart || ''}|${appData.tripEnd || ''}`;
    if (key !== dashboardCalendarKey) {
        dashboardCalendarKey = key;
        dashboardCalendarMonth = null;
        calendarPendingStart = null;
    }
    if (dashboardCalendarMonth) return dashboardCalendarMonth;
    const base = parsePickerDate(appData.tripStart) || parsePickerDate(appData.tripEnd) || new Date();
    return new Date(base.getFullYear(), base.getMonth(), 1);
}

// Un seul jour du calendrier est un arrêt de Tab (35 avant, T18) ; les flèches passent d'un jour à l'autre.
let calendarFocusValue = null;

function moveCalendarFocus(event) {
    const current = event.target.closest?.('#dashboard-mini-calendar [data-calendar-date]');
    if (!current || event.altKey || event.ctrlKey || event.metaKey) return;
    const date = parsePickerDate(current.dataset.calendarDate);
    const weekday = (date.getDay() + 6) % 7;
    const days = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7, Home: -weekday, End: 6 - weekday }[event.key];
    const months = { PageUp: -1, PageDown: 1 }[event.key];
    if (days === undefined && months === undefined) return;
    event.preventDefault();
    let next;
    if (months) {
        // 31 janvier + un mois = 28 ou 29 février, pas le 3 mars.
        const lastDay = new Date(date.getFullYear(), date.getMonth() + months + 1, 0).getDate();
        next = new Date(date.getFullYear(), date.getMonth() + months, Math.min(date.getDate(), lastDay));
    } else next = new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
    calendarFocusValue = dateToPickerValue(next);
    dashboardCalendarMonth = new Date(next.getFullYear(), next.getMonth(), 1);
    renderDashboardMiniCalendar();
    document.querySelector(`#dashboard-mini-calendar [data-calendar-date="${calendarFocusValue}"]`)?.focus();
}

function shiftDashboardCalendar(months) {
    const anchor = dashboardCalendarAnchor();
    dashboardCalendarMonth = new Date(anchor.getFullYear(), anchor.getMonth() + (Number(months) || 0), 1);
    renderDashboardMiniCalendar();
}

function shortCalendarLabel(date) {
    return date ? date.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }) : '';
}

function pickCalendarDate(value) {
    if (!requireEditor()) return;
    const picked = parsePickerDate(value);
    if (!picked) return;
    calendarFocusValue = dateToPickerValue(picked);
    if (!calendarPendingStart) {
        calendarPendingStart = dateToPickerValue(picked);
        renderDashboardMiniCalendar();
        return;
    }
    let first = calendarPendingStart;
    let last = dateToPickerValue(picked);
    if (last < first) [first, last] = [last, first];
    calendarPendingStart = null;
    const previous = { tripStart: appData.tripStart, tripEnd: appData.tripEnd };
    const refresh = () => {
        saveToLocalStorage();
        updateCountdown();
        // Repères « hors des dates du séjour » de l'itinéraire (T6).
        renderProgramme();
        renderDashboardSummary();
    };
    const stages = JSON.stringify(appData.programme);
    appData.tripStart = first;
    appData.tripEnd = last;
    const moved = followTripDates(appData, resolveTripDate);
    refresh();
    // Dates courtes (« 10 – 12 févr. ») : sur téléphone, le bandeau est le seul avertissement du calendrier.
    const label = shortItineraryRange(shortCalendarLabel(parsePickerDate(first)), shortCalendarLabel(parsePickerDate(last)));
    // T6 : rien n'est déplacé ; le bandeau dit d'abord combien de journées tombent hors des nouvelles dates.
    const outside = itineraryDaysOutsideTrip();
    const message = outside.days
        ? `${outside.days} journée${outside.days > 1 ? 's' : ''} hors du séjour · nouvelles dates : ${label}`
        : `Nouvelles dates : ${label}`;
    showUndoToast(message, () => {
        appData.tripStart = previous.tripStart;
        appData.tripEnd = previous.tripEnd;
        if (moved) appData.programme = JSON.parse(stages);
        refresh();
    }, moved ? ['tripStart', 'tripEnd', 'programme'] : ['tripStart', 'tripEnd']);
}

function cancelCalendarPick() {
    calendarPendingStart = null;
    renderDashboardMiniCalendar();
}

function renderDashboardMiniCalendar() {
    const calendar = document.getElementById('dashboard-mini-calendar');
    const monthLabel = document.getElementById('dashboard-mini-calendar-title');
    const rangeLabel = document.getElementById('dashboard-calendar-range');
    if (!calendar || !monthLabel || !rangeLabel) return;

    const monthStart = dashboardCalendarAnchor();
    const start = parsePickerDate(appData.tripStart);
    const end = parsePickerDate(appData.tripEnd);
    const pending = calendarPendingStart ? parsePickerDate(calendarPendingStart) : null;
    const today = new Date();
    const monthEnd = new Date(monthStart.getFullYear(), monthStart.getMonth() + 1, 0);
    const gridStart = new Date(monthStart);
    gridStart.setDate(1 - ((monthStart.getDay() + 6) % 7));
    const gridEnd = new Date(monthEnd);
    // La grille s'arrête le dimanche qui termine la dernière semaine du mois.
    gridEnd.setDate(monthEnd.getDate() + 6 - ((monthEnd.getDay() + 6) % 7));
    const sameDay = (a, b) => Boolean(a && b) && a.getFullYear() === b.getFullYear()
        && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
    const inTrip = date => Boolean(start && end && date >= start && date <= end);

    monthLabel.textContent = monthStart.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
    if (start && end) {
        rangeLabel.textContent = sameDay(start, end) ? shortCalendarLabel(start) : `${shortCalendarLabel(start)} – ${shortCalendarLabel(end)}`;
    } else if (start) {
        rangeLabel.textContent = `À partir du ${shortCalendarLabel(start)}`;
    } else if (end) {
        rangeLabel.textContent = `Jusqu’au ${shortCalendarLabel(end)}`;
    } else {
        rangeLabel.textContent = 'À choisir';
    }
    const hint = document.getElementById('dashboard-calendar-hint');
    const cancel = document.getElementById('dashboard-calendar-cancel');
    if (hint) hint.textContent = pending ? `Départ le ${shortCalendarLabel(pending)} · choisis le retour` : (start || end ? 'Touche deux jours pour changer les dates.' : 'Touche le départ puis le retour.');
    if (cancel) cancel.hidden = !pending;
    document.querySelector('.dashboard-calendar-panel')?.classList.toggle('is-picking', Boolean(pending));

    // Le jour atteint par Tab : le dernier utilisé, sinon le départ, sinon aujourd'hui, sinon le 1er du mois affiché.
    const inMonth = date => Boolean(date) && date.getFullYear() === monthStart.getFullYear() && date.getMonth() === monthStart.getMonth();
    const remembered = calendarFocusValue ? parsePickerDate(calendarFocusValue) : null;
    const tabStop = [remembered, start, today].find(inMonth) || monthStart;

    const cells = [];
    for (const cursor = new Date(gridStart); cursor <= gridEnd; cursor.setDate(cursor.getDate() + 1)) {
        const date = new Date(cursor);
        const isCurrentMonth = date.getMonth() === monthStart.getMonth();
        const classes = ['dashboard-calendar-day'];
        if (!isCurrentMonth) classes.push('is-outside-month');
        if (inTrip(date)) classes.push('is-trip');
        if (sameDay(date, start)) classes.push('is-trip-start');
        if (sameDay(date, end)) classes.push('is-trip-end');
        if (sameDay(date, today)) classes.push('is-today');
        if (sameDay(date, pending)) classes.push('is-pending');
        const label = date.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
        const value = dateToPickerValue(date);
        cells.push(`<button type="button" class="${classes.join(' ')}" data-action="pickCalendarDate" data-action-args='["${value}"]' data-calendar-date="${value}" tabindex="${sameDay(date, tabStop) ? 0 : -1}" aria-label="${label}${inTrip(date) ? ', dates du séjour' : ''}"${sameDay(date, today) ? ' aria-current="date"' : ''}>${date.getDate()}</button>`);
    }
    calendar.innerHTML = cells.join('');
}

function renderDashboardTripShell() {
    const start = parsePickerDate(appData.tripStart);
    const end = parsePickerDate(appData.tripEnd);
    const startLabel = start ? start.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }) : '';
    const endLabel = end ? end.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
    const dateLabel = startLabel && endLabel ? tripRangeLabel(startLabel, endLabel, appData.tripStart === appData.tripEnd)
        : startLabel ? `À partir du ${startLabel}`
            : endLabel ? `Jusqu’au ${endLabel}` : 'Dates à définir';
    const title = document.getElementById('app-topbar-trip-title');
    const date = document.getElementById('app-topbar-trip-date');
    if (title) title.textContent = hasNoTrip() ? 'Aucun séjour' : appData.tripTitle || 'Mon séjour';
    if (date) date.textContent = dateLabel;
    updateTripButtonLabel();
    renderDashboardMiniCalendar();
}

function renderDashboardPriorities() {
    const list = document.getElementById('dashboard-priority-list');
    const count = document.getElementById('dashboard-priority-count');
    if (!list || !count) return;
    if (dashboardSyncState === 'loading') {
        list.setAttribute('aria-busy', 'true');
        list.innerHTML = '<p class="dashboard-priority-empty">Mise à jour des actions du séjour…</p>';
        count.textContent = 'Mise à jour…';
        return;
    }
    list.setAttribute('aria-busy', 'false');

    const tickets = sortBillets((appData.billets || []).filter(item => getBilletStatus(item) === 'a-reserver'), 'date');
    const pending = [];
    // Un document qui expire passe avant tout : le refaire peut prendre des semaines.
    const documents = rowsToCheck(travelDocumentRows());
    if (documents.length) {
        const others = documents.length - 1;
        pending.push({
            icon: documents[0].icon,
            type: 'Document',
            title: documents[0].title,
            detail: documents[0].text + (others ? ` · ${others} autre${others > 1 ? 's' : ''} à vérifier` : ''),
            action: 'switchDashboardTab',
            args: ['infos', 'documents']
        });
    }
    if (tickets.length) {
        const first = tickets[0];
        pending.push({
            icon: 'fa-ticket',
            type: 'Réservation',
            title: first.nom || first.lieu || 'Finaliser une réservation',
            detail: `${tickets.length} réservation${tickets.length > 1 ? 's' : ''} à effectuer`,
            action: 'switchDashboardTab',
            args: ['infos', 'billets']
        });
    }

    const pendingPreparations = [];
    const seenPreparationKeys = new Set();
    const addPendingPreparations = (items, scope, place) => {
        if (!Array.isArray(items)) return;
        items.forEach((item, index) => {
            if (!item || item.checked) return;
            const scopeKey = String(scope);
            const key = item.id === undefined || item.id === null ? scopeKey + ':index:' + index : scopeKey + ':id:' + item.id;
            if (seenPreparationKeys.has(key)) return;
            seenPreparationKeys.add(key);
            pendingPreparations.push({ item, scope, place });
        });
    };
    addPendingPreparations(appData.checklist, 'voyage', 'Tout le séjour');
    const destinations = getNamedTripDestinations(appData);
    const programmeEntries = Array.isArray(appData.programme) ? appData.programme : [];
    programmeEntries.forEach(destination => {
        addPendingPreparations(appData.checklistsJour?.[destination.id], destination.id, destination.ville || 'Cette étape');
    });
    pendingPreparations.slice(0, tickets.length ? 2 : 3).forEach(({ item, scope, place }) => {
        pending.push({
            icon: 'fa-list-check',
            type: 'Préparatifs · ' + place,
            title: item.texte || 'Terminer un préparatif',
            detail: 'Encore à faire',
            action: 'openDashboardChecklist',
            args: [scope]
        });
    });

    if (!pending.length && destinations.length && !programmeEntries.some(destination =>
        (Array.isArray(destination?.activites) ? destination.activites : []).length)) {
        pending.push({
            icon: 'fa-calendar-plus',
            type: 'Itinéraire',
            title: 'Planifier une première activité',
            detail: 'Ajoute une idée à ton programme',
            action: 'switchDashboardTab',
            args: ['programme', 'day']
        });
    }

    const visible = pending.slice(0, 3);
    const setupIncomplete = !getFirstTripSetupState(appData).complete;
    count.textContent = visible.length
        ? `${visible.length} priorité${visible.length > 1 ? 's' : ''} affichée${visible.length > 1 ? 's' : ''}`
        : setupIncomplete ? 'Séjour à compléter' : 'Tout est à jour';
    if (!visible.length) {
        list.innerHTML = setupIncomplete
            ? '<p class="dashboard-priority-empty">Termine le guide de démarrage pour finaliser ton séjour.</p>'
            : '<p class="dashboard-priority-empty"><i class="fa-solid fa-circle-check" aria-hidden="true"></i> Aucune action prioritaire pour le moment.</p>';
        return;
    }
    list.innerHTML = visible.map(item => `
        <button type="button" class="dashboard-priority-item" ${actionAttrs(item.action, item.args)}>
            <span class="dashboard-priority-icon"><i class="fa-solid ${item.icon}" aria-hidden="true"></i></span>
            <span class="dashboard-priority-copy"><strong>${esc(item.title)}</strong><small>${esc(item.detail)}</small></span>
            <i class="fa-solid fa-arrow-right dashboard-priority-arrow" aria-hidden="true"></i>
        </button>
    `).join('');
}

function renderDashboardUpcomingActivities() {
    const list = document.getElementById('dashboard-upcoming-list');
    const status = document.getElementById('dashboard-upcoming-status');
    const allButton = document.getElementById('dashboard-upcoming-all');
    if (!list || !status) return;
    if (dashboardSyncState === 'loading') {
        if (allButton) allButton.hidden = true;
        list.setAttribute('aria-busy', 'true');
        list.innerHTML = '<p class="dashboard-upcoming-empty">Mise à jour des activités du séjour…</p>';
        status.textContent = 'Mise à jour…';
        return;
    }
    list.setAttribute('aria-busy', 'false');
    if (allButton) allButton.hidden = true;
    const todayCardDate = document.querySelector('.today-card')?.dataset.date || '';
    // Avec la carte de la prochaine journée, la section porte son nom ; la
    // suite du programme reste dans l'Itinéraire (bouton « Tout l'itinéraire »).
    const upcomingTitle = document.getElementById('dashboard-upcoming-title');
    if (upcomingTitle) {
        const todayKey = dateToPickerValue(new Date());
        upcomingTitle.textContent = !todayCardDate ? 'À venir' : todayCardDate === todayKey ? 'Aujourd’hui' : 'Prochaine journée';
    }
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const currentMinutes = now.getHours() * 60 + now.getMinutes();
    const datedActivities = collectScheduleItems()
        .filter(item => item.type === 'activity' && item.date instanceof Date && !Number.isNaN(item.date.getTime()))
        .sort((a, b) => a.date - b.date || a.sortKey.localeCompare(b.sortKey));
    const upcomingActivities = datedActivities.filter(item => {
        const activityDay = new Date(item.date.getFullYear(), item.date.getMonth(), item.date.getDate());
        if (activityDay < today) return false;
        if (activityDay.getTime() === today.getTime() && item.time) {
            const time = timeToPickerValue(item.time);
            if (time) {
                const activityMinutes = Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));
                if (activityMinutes < currentMinutes) return false;
            }
        }
        return true;
    });
    const isTodayShown = document.getElementById('today-mode')?.hidden === false;
    const visible = upcomingActivities
        .filter(item => dateToPickerValue(item.date) !== todayCardDate && !(isTodayShown && isSameDay(item.date, now)))
        .slice(0, 3);
    if (!visible.length) {
        if (upcomingActivities.length && todayCardDate) {
            status.textContent = 'Prochaine activité affichée ci-dessus';
            list.innerHTML = '<p class="dashboard-upcoming-empty">La prochaine activité est déjà mise en avant dans le résumé du programme.</p>';
            return;
        }
        const destinations = getNamedTripDestinations(appData);
        const programmeEntries = Array.isArray(appData.programme) ? appData.programme : [];
        const hasActivities = programmeEntries.some(destination => Array.isArray(destination?.activites) && destination.activites.length);
        const hasUndatedActivities = programmeEntries.some(destination =>
            (Array.isArray(destination?.activites) ? destination.activites : [])
                .some(activity => !resolveTripDate(activity.date))
        );
        const message = !hasActivities
            ? 'Aucune activité planifiée pour le moment.'
            : hasUndatedActivities
                ? 'Ajoute une date à tes activités pour les afficher ici.'
                : 'Aucune activité à venir. Ajoute la suite de ton programme.';
        const focus = destinations.length ? 'day' : 'city';
        status.textContent = hasActivities ? 'À compléter' : 'Aucune activité';
        list.innerHTML = '<div class="dashboard-upcoming-empty"><span>' + esc(message) + '</span><button type="button" ' + actionAttrs('switchDashboardTab', ['programme', focus]) + '>Voir l’itinéraire</button></div>';
        return;
    }
    if (allButton) allButton.hidden = false;
    status.textContent = upcomingActivities.length > visible.length
        ? visible.length + ' affichées · ' + upcomingActivities.length + ' à venir'
        : upcomingActivities.length + ' prochaine' + (upcomingActivities.length > 1 ? 's' : '') + ' activité' + (upcomingActivities.length > 1 ? 's' : '');
    list.innerHTML = visible.map(item => {
        const date = item.date.toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' }).replace(/\.$/, '');
        const time = timeToPickerValue(item.time);
        const place = item.sub || 'Lieu à préciser';
        const label = item.label || 'Activité du séjour';
        // Le nom du séjour est déjà en haut de l'écran : on ne le répète pas sur chaque ligne.
        const placeLine = place;
        const timeLabel = time ? ' · ' + esc(time) : '';
        return '<button type="button" class="dashboard-upcoming-item" ' +
            actionAttrs('openDashboardActivity', [item.programmeId, item.activityDate]) +
            '>' +
            '<span class="dashboard-upcoming-icon"><i class="fa-solid fa-location-dot" aria-hidden="true"></i></span>' +
            '<span class="dashboard-upcoming-copy"><small>' + esc(date) + timeLabel + '</small>' +
            '<strong>' + esc(label) + '</strong><span>' + esc(placeLine) + '</span></span>' +
            '<span class="visually-hidden"> · ouvrir dans l’itinéraire</span>' +
            '<i class="fa-solid fa-arrow-right dashboard-upcoming-arrow" aria-hidden="true"></i></button>';
    }).join('');
}

// Nom du bouton du séjour actif : il commence par le titre affiché (WCAG 2.5.3), puis dit ce que fait le bouton.
function updateTripButtonLabel() {
    const tripButton = document.getElementById('app-topbar-trip');
    if (!tripButton) return;
    const shownTitle = document.getElementById('app-topbar-trip-title')?.textContent?.trim() || 'Mon séjour';
    const action = typeof READ_LINK_VIEW !== 'undefined' && READ_LINK_VIEW ? 'séjour partagé par lien, en lecture seule'
        : tripButton.dataset.switchable === 'true' ? 'changer de séjour actif' : hasNoTrip() ? 'créer un séjour' : 'modifier le séjour actif';
    tripButton.setAttribute('aria-label', `${shownTitle} · ${action}`);
}

function renderDashboardTrips({ trips = [], selected = null, complete = true, signedOut = false, loading = false, missing = false } = {}) {
    dashboardTripsSnapshot = { trips: Array.isArray(trips) ? trips : [], selected, complete, signedOut, loading, missing };
    const tripButton = document.querySelector('.app-topbar-trip');
    const canSwitchTrips = !DEMO_PREVIEW && dashboardTripsSnapshot.trips.length > 1;
    // Téléphone et tablette : la barre du haut n'existe plus, on change de séjour depuis sa carte.
    const switchButton = document.getElementById('hero-switch-trip');
    if (switchButton) switchButton.hidden = !canSwitchTrips;
    if (tripButton) {
        tripButton.dataset.switchable = String(canSwitchTrips);
        updateTripButtonLabel();
        tripButton.setAttribute('aria-expanded', 'false');
        if (canSwitchTrips) {
            tripButton.setAttribute('aria-haspopup', 'dialog');
            tripButton.setAttribute('aria-controls', 'modal-trip-switcher');
            tripButton.title = 'Changer de séjour';
        } else {
            tripButton.removeAttribute('aria-haspopup');
            tripButton.removeAttribute('aria-controls');
            tripButton.title = 'Modifier le séjour actif';
        }
    }
    const grid = document.getElementById('dashboard-trips-grid');
    const status = document.getElementById('dashboard-trips-status');
    if (!grid || !status) return;
    grid.setAttribute('aria-busy', 'false');
    // Avec un seul séjour, la carte répéterait la grande carte du haut : la section
    // n'apparaît que lorsqu'il y a un choix à faire (ou un problème à signaler).
    const section = grid.closest?.('.dashboard-trips');
    if (section) section.hidden = loading || (complete && !signedOut && trips.length === 1);
    if (loading) {
        grid.setAttribute('aria-busy', 'true');
        grid.innerHTML = '<p class="dashboard-trips-empty">Récupération des séjours associés à ce compte…</p>';
        status.textContent = 'Chargement…';
        return;
    }
    if (signedOut) {
        grid.innerHTML = '<p class="dashboard-trips-empty">Connecte-toi pour retrouver tes séjours.</p>';
        status.textContent = 'Compte non connecté';
        return;
    }
    if (!trips.length) {
        grid.innerHTML = complete
            ? `<div class="dashboard-trips-empty is-actionable"><p class="dashboard-trips-empty-copy">Aucun séjour enregistré pour ce compte. Commence par lui donner un nom.</p><button type="button" class="dashboard-trips-empty-action" ${actionAttrs('startNewTrip', [])}>Créer mon premier séjour</button></div>`
            : `<div class="dashboard-trips-empty is-actionable" role="status"><p class="dashboard-trips-empty-copy">Impossible de récupérer la liste des séjours. Vérifie la connexion ou l’accès à ton compte.</p><button type="button" class="dashboard-trips-empty-action" ${actionAttrs('switchDashboardTab', ['settings'])}>Voir les réglages</button></div>`;
        status.textContent = complete ? 'Aucun séjour' : 'Chargement impossible';
        return;
    }
    grid.innerHTML = trips.filter(isListedTrip).map(trip => {
        const isSelected = selected && trip.ownerUid === selected.ownerUid && trip.tripId === selected.tripId;
        const args = esc(JSON.stringify([trip.ownerUid, trip.tripId]));
        const formatTripDate = (value, options) => {
            if (!value) return null;
            const date = new Date(`${String(value).slice(0, 10)}T00:00:00`);
            return Number.isNaN(date.getTime()) ? null : date.toLocaleDateString('fr-FR', options);
        };
        const startDate = formatTripDate(trip.tripStart, { day: 'numeric', month: 'short' });
        const endDate = formatTripDate(trip.tripEnd, { day: 'numeric', month: 'short', year: 'numeric' });
        const dates = startDate && endDate ? tripRangeLabel(startDate, endDate, trip.tripStart === trip.tripEnd) : 'Dates à définir';
        const destination = trip.destination ? `<span><i class="fa-solid fa-location-dot" aria-hidden="true"></i>${esc(trip.destination)}</span>` : '';
        const accessLabel = trip.demo ? 'Démonstration locale' : trip.isOwner ? 'Créé par toi' : trip.role === 'viewer' ? 'Séjour partagé · lecture seule' : 'Séjour partagé';
        const staticCard = trip.demo || isSelected;
        const tag = staticCard ? 'article' : 'button type="button" data-action="openDashboardTrip"';
        const actionArgs = staticCard ? '' : `data-action-args='${args}'`;
        const openLabel = trip.demo ? 'Aperçu fictif · données sur cet appareil' : isSelected ? 'Ouvert' : 'Ouvrir le séjour';
        return `<${tag} class="dashboard-trip-card${isSelected ? ' is-current' : ''}${trip.demo ? ' is-demo' : ''}" ${actionArgs} aria-current="${isSelected ? 'true' : 'false'}"><span class="dashboard-trip-card-top"><i class="fa-solid fa-suitcase-rolling" aria-hidden="true"></i><b>${accessLabel}</b></span><strong>${esc(trip.title || 'Mon séjour')}</strong><span class="dashboard-trip-card-meta"><span><i class="fa-regular fa-calendar" aria-hidden="true"></i>${esc(dates)}</span>${destination}</span><span class="dashboard-trip-card-open">${openLabel}${staticCard ? '' : ' <i class="fa-solid fa-arrow-right" aria-hidden="true"></i>'}</span></${staticCard ? 'article' : 'button'}>`;
    }).join('');
    status.textContent = complete ? `${trips.length} séjour${trips.length === 1 ? '' : 's'} accessible${trips.length === 1 ? '' : 's'}` : `Liste partielle · ${trips.length} séjour${trips.length === 1 ? '' : 's'} chargé${trips.length === 1 ? '' : 's'}`;
}

// Le texte est celui du statut de Réglages : une phrase par situation (T100).
function renderDashboardSyncNotice(state, message = '') {
    if (state === 'offline') state = 'pending';
    dashboardSyncState = ['loading', 'saving', 'pending', 'error'].includes(state) ? state : 'ready';
    const note = document.getElementById('dashboard-sync-note');
    if (!note || DEMO_PREVIEW) return;
    // « checking » : le séjour de l'appareil est déjà affiché, seule la vérification en ligne est en cours.
    if (state === 'loading' || state === 'checking') {
        note.hidden = false;
        note.dataset.state = 'loading';
        note.setAttribute('aria-busy', 'true');
        note.textContent = 'Mise à jour des informations du séjour…';
        renderDashboardSummary();
        return;
    }
    if (state === 'saving') {
        note.hidden = false;
        note.dataset.state = 'saving';
        note.setAttribute('aria-busy', 'true');
        note.textContent = 'Enregistrement de tes modifications en ligne…';
        renderDashboardSummary();
        return;
    }
    note.setAttribute('aria-busy', 'false');
    if (state === 'pending') {
        note.hidden = false;
        note.dataset.state = 'pending';
        const offline = message.startsWith('Hors connexion');
        note.innerHTML = `${esc(message || 'Un choix t’attend dans Réglages.')} Rien n’est perdu : tes données restent sur cet appareil.${offline ? '' : ` <button type="button" class="dashboard-sync-action" ${actionAttrs('switchDashboardTab', ['settings'])}>Voir les réglages</button>`}`;
        renderDashboardSummary();
        return;
    }
    if (state === 'error') {
        note.hidden = false;
        note.dataset.state = 'error';
        note.innerHTML = `${esc(message || 'Le séjour n’est pas à jour avec la version en ligne.')} <button type="button" class="dashboard-sync-action" ${actionAttrs('switchDashboardTab', ['settings'])}>Voir les réglages</button>`;
        renderDashboardSummary();
        return;
    }
    note.hidden = true;
    note.textContent = '';
    renderDashboardSummary();
}

window.addEventListener('getready:trips', event => {
    setReadOnlyTrip(event.detail?.readOnly);
    keepFocus(() => { renderDashboardTrips(event.detail); renderNoTripState(); renderTripsPage(); });
    if (event.detail?.loading) renderDashboardSyncNotice('loading');
    if (event.detail?.signedOut) renderDashboardSyncNotice('');
});
// Ces affichages se refont tout seuls (synchronisation, liste des séjours) : la personne garde sa place (T18).
window.addEventListener('getready:sync-status', event => { keepFocus(() => { renderDashboardSyncNotice(event.detail?.state || '', event.detail?.message || ''); renderNoTripState(); }); void refreshPieces({ onlyIfTripChanged: true }); });

// Pastille d'état de la synchronisation (lot 1f, demande de Mohamed du 21/12/2026) : toujours visible dans la barre
// d'outils, sur toutes les pages ; un toucher ouvre la phrase complète, et « Réessayer maintenant » quand des
// modifications attendent. La démo le dit : rien n'y est envoyé.
const SYNC_PILL = {
    ready: { icon: 'fa-circle-check', label: 'Enregistré', title: 'Tout est enregistré', text: 'Tes modifications sont enregistrées en ligne et gardées sur cet appareil.' },
    current: { icon: 'fa-circle-check', label: 'À jour', title: 'Séjour à jour', text: 'Tu vois la dernière version du séjour.' },
    sending: { icon: 'fa-arrows-rotate', label: 'Envoi…', title: 'Envoi en cours', text: 'Tes modifications partent en ligne.' },
    checking: { icon: 'fa-arrows-rotate', label: 'Mise à jour…', title: 'Mise à jour en cours', text: 'Le séjour est comparé à la version en ligne.' },
    offline: { icon: 'fa-cloud', label: 'Hors ligne', title: 'Hors connexion', text: 'Pas de réseau pour le moment. Tu peux continuer : tout est gardé sur cet appareil.' },
    waiting: { icon: 'fa-cloud-arrow-up', label: 'En attente', title: 'Modifications en attente', text: 'Hors connexion : tes modifications partiront au retour du réseau.' },
    attention: { icon: 'fa-triangle-exclamation', label: 'À vérifier', title: 'À vérifier', text: 'Le séjour n’est pas à jour avec la version en ligne.' },
    demo: { icon: 'fa-flask', label: 'Démo', title: 'Démo', text: 'Données fictives : rien n’est envoyé ni enregistré en ligne.' }
};
let syncPill = { state: DEMO_PREVIEW ? 'demo' : 'ready', message: '', pending: false };
let syncPillTrouble = false; // hors ligne ou à vérifier depuis le dernier « Enregistré » : son retour est annoncé

function syncPillState(state, message, pending) {
    if (DEMO_PREVIEW) return 'demo';
    if (state === 'saving') return 'sending';
    if (state === 'loading' || state === 'checking') return 'checking';
    if (state === 'offline' || (state === 'pending' && /^Hors connexion/.test(message))) return pending ? 'waiting' : 'offline';
    if (state === 'pending' || state === 'error') return 'attention';
    if (window.navigator?.onLine === false) return pending ? 'waiting' : 'offline';
    return 'ready';
}

function renderSyncPill(next) {
    const button = document.getElementById('app-sync-pill');
    if (!button) return;
    const previous = syncPill.state;
    syncPill = { ...syncPill, ...next };
    const shown = syncPill.state === 'ready' && isReadOnlyTrip ? 'current' : syncPill.state;
    const pill = SYNC_PILL[shown];
    button.hidden = Boolean(typeof READ_LINK_VIEW !== 'undefined' && READ_LINK_VIEW);
    button.dataset.state = shown;
    button.querySelector('i').className = `fa-solid ${pill.icon}`;
    button.querySelector('.app-sync-pill-label').textContent = pill.label;
    button.setAttribute('aria-label', `${pill.label} · état de l’enregistrement`);
    button.setAttribute('aria-busy', String(shown === 'sending' || shown === 'checking'));
    renderServicePanel();
    // Lu une fois, seulement quand l'état change vraiment : pas à chaque enregistrement réussi.
    const live = document.getElementById('app-sync-live');
    if (live && previous !== syncPill.state) {
        if (['offline', 'waiting', 'attention'].includes(syncPill.state)) {
            syncPillTrouble = true;
            live.textContent = syncPill.message || pill.text;
        } else if (syncPill.state === 'ready' && syncPillTrouble) {
            syncPillTrouble = false;
            live.textContent = 'Connexion revenue : tout est enregistré.';
        }
    }
}

async function openSyncStatus() {
    const shown = syncPill.state === 'ready' && isReadOnlyTrip ? 'current' : syncPill.state;
    const pill = SYNC_PILL[shown];
    const message = ['sending', 'checking', 'waiting', 'attention'].includes(shown) && syncPill.message ? syncPill.message : pill.text;
    const safe = ['offline', 'waiting', 'attention'].includes(shown) ? ' Rien n’est perdu : tes données restent sur cet appareil.' : '';
    const full = `${message}${safe && !message.includes('Rien n’est perdu') ? safe : ''}`;
    if (shown === 'waiting') {
        if (await askConfirm({ title: pill.title, message: full, confirmLabel: 'Réessayer maintenant', cancelLabel: 'Fermer' })) {
            window.dispatchEvent(new CustomEvent('getready:sync-retry'));
        }
        return;
    }
    if (shown === 'attention') {
        if (await askConfirm({ title: pill.title, message: full, confirmLabel: 'Voir les réglages', cancelLabel: 'Fermer' })) switchDashboardTab('settings');
        return;
    }
    if (shown === 'demo') { await showMessage({ title: pill.title, message: full }); return; }
    if (await askConfirm({ title: pill.title, message: full, confirmLabel: 'État du service', cancelLabel: 'Fermer' })) openServicePanel();
}

// ---------- État du service (Réglages, lot 1f, 22/12/2026) ----------
// Les faits sont lus ici, les phrases viennent de js/etat-service.js. Rien n'est demandé aux services sans « Vérifier ».
let serviceChecks = null;
let lastSyncOk = 0;
let newVersionReady = false;
const appVersion = () => document.querySelector('script[src*="js/pwa.js?v="]')?.getAttribute('src').split('?v=')[1] || '';

function serviceLines() {
    const shown = syncPill.state === 'ready' && isReadOnlyTrip ? 'current' : syncPill.state;
    const pill = SYNC_PILL[shown];
    let sejours = 0;
    try { sejours = Object.keys(localStorage).filter(key => key.startsWith('getready_local_trip_data_')).length; } catch { /* stockage refusé */ }
    return lignesEtat({
        demo: DEMO_PREVIEW, enLigne: window.navigator?.onLine !== false, confirme: lastSyncOk, sejours, services: serviceChecks, version: appVersion(), nouvelle: newVersionReady,
        horsLigne: Boolean(window.navigator?.serviceWorker?.controller),
        pastille: { etat: shown, titre: pill.title, phrase: ['waiting', 'attention'].includes(shown) && syncPill.message ? syncPill.message : pill.text }
    });
}

function renderServicePanel() {
    const rows = document.getElementById('service-rows');
    if (!rows) return;
    rows.innerHTML = serviceLines().map(({ cle, nom, niveau, valeur, detail }) =>
        `<div class="service-row" data-service="${cle}" data-level="${niveau}"><dt>${esc(nom)}</dt><dd><strong>${esc(valeur)}</strong>${detail ? `<small>${esc(detail)}</small>` : ''}</dd></div>`).join('');
    document.getElementById('service-check').hidden = DEMO_PREVIEW;
    document.getElementById('service-reload').hidden = !newVersionReady;
}

function openServicePanel() {
    switchDashboardTab('settings');
    requestAnimationFrame(() => {
        const panel = document.getElementById('service-panel');
        panel?.scrollIntoView({ block: 'center' });
        panel?.focus({ preventScroll: true });
    });
}

async function checkService() {
    if (DEMO_PREVIEW || serviceChecks === 'encours') return;
    const feedback = document.getElementById('service-feedback');
    if (window.navigator?.onLine === false) {
        serviceChecks = null;
        renderServicePanel();
        feedback.textContent = 'Pas de réseau pour le moment : la vérification se fera à son retour.';
        return;
    }
    serviceChecks = 'encours';
    renderServicePanel();
    feedback.textContent = '';
    const demander = (...args) => window.fetch(...args);
    const relais = String(window.CAP_COMMUN_FLIGHT_API_URL || '').trim();
    const [base, connexion, repondRelais] = await Promise.all([
        repond('https://firestore.googleapis.com/', demander),
        repond('https://identitytoolkit.googleapis.com/', demander),
        relais ? repond(relais, demander) : true,
        window.navigator.serviceWorker?.getRegistration?.().then(registration => registration?.update()).catch(() => { /* prochaine ouverture */ })
    ]);
    serviceChecks = { base, connexion, relais: repondRelais };
    renderServicePanel();
    if (syncPill.pending) window.dispatchEvent(new CustomEvent('getready:sync-retry'));
    feedback.textContent = base && connexion && repondRelais ? 'Vérifié : tout répond.' : 'Vérifié : un service ne répond pas.';
}

async function copyServiceInfo() {
    const feedback = document.getElementById('service-feedback');
    try {
        await navigator.clipboard.writeText(texteAide(serviceLines(), { navigateur: navigator.userAgent }));
        feedback.textContent = 'Copié. Colle ce texte dans ton message.';
    } catch {
        feedback.textContent = 'Copie impossible ici. Fais une capture d’écran de cette partie.';
    }
}

function reloadForUpdate() { window.location.reload(); }

// Un nouveau service worker prend la main pendant que la page est ouverte : une version plus récente est prête. À la
// toute première ouverture, il n'y en avait aucun : ce n'est pas une mise à jour.
if (window.navigator?.serviceWorker?.controller) {
    window.navigator.serviceWorker.addEventListener('controllerchange', () => { newVersionReady = true; renderServicePanel(); });
} else {
    window.navigator?.serviceWorker?.addEventListener?.('controllerchange', () => renderServicePanel(), { once: true });
}
for (const type of ['online', 'offline']) window.addEventListener(type, () => { serviceChecks = null; renderServicePanel(); });

window.addEventListener('getready:sync-status', event => {
    const { state = '', message = '', pending = false } = event.detail || {};
    if (state === 'success') lastSyncOk = Date.now();
    renderSyncPill({ state: syncPillState(state, message, pending), message, pending });
});
window.addEventListener('offline', () => {
    if (['ready', 'checking', 'sending'].includes(syncPill.state)) renderSyncPill({ state: syncPill.pending ? 'waiting' : 'offline', message: '' });
});
window.addEventListener('online', () => {
    if (syncPill.state === 'offline') renderSyncPill({ state: 'ready', message: '' });
});

function openDashboardTrip(ownerUid, tripId) {
    const select = document.getElementById('cloud-trip-select');
    if (!select || select.disabled) {
        const status = document.getElementById('trip-switcher-status');
        if (status) status.textContent = 'La sélection des séjours est indisponible. Ouvre Réglages pour vérifier ta connexion.';
        return;
    }
    const value = JSON.stringify([ownerUid, tripId || 'legacy']);
    if (![...select.options].some(option => option.value === value)) {
        const status = document.getElementById('trip-switcher-status');
        if (status) status.textContent = 'Ce séjour n’est plus accessible. Actualise la liste puis réessaie.';
        return;
    }
    if (select.value === value) return;
    select.value = value;
    select.dispatchEvent(new Event('change', { bubbles: true }));
    if (document.getElementById('modal-trip-switcher')?.classList.contains('active')) closeModal('modal-trip-switcher');
    // La carte touchée n'est plus un bouton (c'est le séjour ouvert) : le focus va sur le titre, pas sur un autre séjour.
    else regionHeading()?.focus({ preventScroll: true });
}

// --- PAGE « MES SÉJOURS » (js/mes-sejours.js) ---
// Résumé d'un séjour, demandé par js/firebase-sync.js en lisant la liste : rien de plus n'est téléchargé.
function summarizeTrip(data) {
    try {
        const progress = getDashboardChecklistProgress(data);
        const chosen = data.preferences?.background;
        return { done: progress.completed, total: progress.total, next: nextThing(data), background: TRAVEL_BACKGROUNDS[chosen] ? chosen : getAutomaticTravelBackground(data).key };
    } catch { return null; } // séjour abîmé : il reste dans la liste, sans résumé
}
if (typeof window !== 'undefined') window.summarizeTrip = summarizeTrip;

const isOpenTrip = trip => {
    const { selected } = dashboardTripsSnapshot;
    return Boolean(selected && trip.ownerUid === selected.ownerUid && (trip.tripId || 'legacy') === (selected.tripId || 'legacy'));
};
const isTripReady = () => !document.getElementById('main-content')?.classList.contains('is-trip-waiting');
// Le séjour ouvert se range sans disparaître des autres écrans : il faut pouvoir continuer à le voir.
const isListedTrip = trip => !trip.isArchived || isOpenTrip(trip);

function tripsForPage() {
    return dashboardTripsSnapshot.trips.map(trip => (isOpenTrip(trip) && isTripReady()
        ? { ...trip, title: appData.tripTitle || trip.title, tripStart: appData.tripStart || '', tripEnd: appData.tripEnd || '', summary: summarizeTrip(appData) }
        : trip));
}

function tripCardHtml({ trip, when, group }) {
    const args = [trip.ownerUid, trip.tripId || 'legacy'];
    const isOpen = isOpenTrip(trip);
    const day = (value, options) => new Date(`${String(value).slice(0, 10)}T00:00:00`).toLocaleDateString('fr-FR', options);
    const dates = when === 'Dates à définir' ? '' : tripRangeLabel(day(trip.tripStart, { day: 'numeric', month: 'short' }), day(trip.tripEnd, { day: 'numeric', month: 'short', year: 'numeric' }), trip.tripStart === trip.tripEnd);
    const { done = 0, total = 0, next = '', background } = trip.summary || {};
    const percent = total ? Math.round(done / total * 100) : 0;
    const name = trip.title || 'Mon séjour';
    const button = (action, label) => `<button type="button" class="ep-btn-tonal trip-card-button" ${actionAttrs(action, args)} aria-label="${esc(`${label} « ${name} »`)}">${esc(label)}</button>`;
    return `
        <li class="trip-card${isOpen ? ' is-current' : ''}">
            <div class="trip-card-photo" style="background-image:url(${(TRAVEL_BACKGROUNDS[background] || TRAVEL_BACKGROUNDS.journey).mini})" aria-hidden="true"></div>
            <div class="trip-card-body">
                <div class="trip-card-tags"><span class="trip-card-when">${esc(when)}</span>${isOpen ? '<span class="trip-card-tag">Ouvert</span>' : ''}${trip.isOwner === false ? `<span class="trip-card-tag is-shared">${trip.role === 'viewer' ? 'Partagé · lecture seule' : 'Partagé avec toi'}</span>` : ''}</div>
                <h3>${esc(name)}</h3>
                ${dates || trip.destination ? `<div class="trip-card-details">${esc([dates, trip.destination].filter(Boolean).join(' · '))}</div>` : ''}
                ${total ? `<div class="trip-card-progress"><span>Préparatifs</span><span>${done} sur ${total}</span></div><span class="ep-progress trip-card-bar" role="progressbar" aria-label="${esc(`Préparatifs de « ${name} »`)}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${percent}"><span style="width:${percent}%"></span></span>` : ''}
                ${next && group !== 'past' ? `<div class="trip-card-next"><i class="fa-solid fa-arrow-right" aria-hidden="true"></i><span>${esc(next)}</span></div>` : ''}
                <div class="trip-card-actions">${button('openTripFromPage', isOpen ? 'Voir' : 'Ouvrir')}${DEMO_PREVIEW ? '' : `${button('openCopyTrip', 'Dupliquer')}${button('toggleTripArchive', trip.isArchived ? 'Ressortir' : 'Archiver')}`}</div>
            </div>
        </li>`;
}

function renderTripsPage() {
    const list = document.getElementById('trips-groups');
    if (!list) return;
    const { trips, complete, signedOut, loading } = dashboardTripsSnapshot;
    const note = document.getElementById('trips-note');
    if (!trips.length) {
        list.innerHTML = '';
        note.textContent = loading ? 'Chargement de tes séjours…' : signedOut ? 'Connecte-toi pour retrouver tes séjours.' : complete ? 'Aucun séjour pour le moment.' : 'Impossible de lire la liste. Vérifie ta connexion, puis rouvre cette page.';
        return;
    }
    note.textContent = complete ? '' : 'Liste partielle : certains séjours n’ont pas pu être lus. Vérifie ta connexion.';
    const wasOpen = document.getElementById('trips-archived')?.open;
    list.innerHTML = groupTrips(tripsForPage(), dateToPickerValue(new Date())).map(({ key, title, items }) => {
        const cards = `<ul class="trip-cards">${items.map(item => tripCardHtml({ ...item, group: key === 'archived' ? 'past' : key })).join('')}</ul>`;
        return key === 'archived'
            ? `<details class="trips-group" id="trips-archived"${wasOpen ? ' open' : ''}><summary><h2>${title} (${items.length})</h2><i class="fa-solid fa-chevron-down" aria-hidden="true"></i></summary>${cards}</details>`
            : `<section class="trips-group" aria-label="${title}"><h2>${title}</h2>${cards}</section>`;
    }).join('');
}

function showTripsPage() {
    if (document.querySelector('.modal.active')) replaceModal('modal-trip-switcher', () => switchDashboardTab('sejours'));
    else switchDashboardTab('sejours');
}

function openTripFromPage(ownerUid, tripId) {
    if (!isOpenTrip({ ownerUid, tripId })) openDashboardTrip(ownerUid, tripId);
    switchDashboardTab('accueil');
}

const setTripsStatus = text => { document.getElementById('trips-status').textContent = text; };
let isTripActionBusy = false;

// Archiver : une marque personnelle dans le séjour. Rien n'est supprimé, et les autres membres le gardent dans leur liste.
async function toggleTripArchive(ownerUid, tripId) {
    const trip = dashboardTripsSnapshot.trips.find(item => item.ownerUid === ownerUid && (item.tripId || 'legacy') === tripId);
    const cloud = window.getReadyTrips;
    if (!trip || !cloud || isTripActionBusy) return;
    const isArchived = !trip.isArchived;
    if (isOpenTrip(trip)) {
        if (!isTripReady()) { setTripsStatus('Le séjour se charge encore. Réessaie dans un instant.'); return; }
        const marks = { ...appData.archivedBy, [cloud.archiveKey()]: true };
        if (!isArchived) delete marks[cloud.archiveKey()];
        if (Object.keys(marks).length) appData.archivedBy = marks;
        else delete appData.archivedBy;
        cloud.noteChange();
        saveToLocalStorage();
    } else {
        isTripActionBusy = true;
        setTripsStatus(isArchived ? 'Archivage…' : 'Un instant…');
        let problem = 'Impossible pour le moment. Rien n’a changé.';
        try { problem = await cloud.setArchived(ownerUid, tripId, isArchived); }
        finally { isTripActionBusy = false; setTripsStatus(problem); }
        if (problem) return;
    }
    trip.isArchived = isArchived;
    keepFocus(() => { renderDashboardTrips(dashboardTripsSnapshot); renderTripsPage(); });
    setTripsStatus(isArchived ? `« ${trip.title} » est archivé. Tu le retrouves tout en bas.` : `« ${trip.title} » est de retour dans ta liste.`);
}

let copySource = null; // { ownerUid, tripId }
function openCopyTrip(ownerUid, tripId) {
    const trip = tripsForPage().find(item => item.ownerUid === ownerUid && (item.tripId || 'legacy') === tripId);
    if (!trip) return;
    copySource = { ownerUid, tripId };
    document.getElementById('copy-title').value = copyTitle(trip.title);
    for (const [name, checked] of [['tasks', true], ['stages', true], ['people', false], ['limits', false]]) document.getElementById(`copy-${name}`).checked = checked;
    document.getElementById('copy-status').textContent = '';
    openModal('modal-copy-trip');
}

async function createTripCopy() {
    const titleInput = document.getElementById('copy-title');
    if (isTripActionBusy || !copySource || reportFieldErrors([[titleInput, titleInput.value.trim() ? '' : 'Indique le nom du nouveau séjour.']])) return;
    const isChecked = name => document.getElementById(`copy-${name}`).checked;
    const choices = { title: titleInput.value, withTasks: isChecked('tasks'), withStages: isChecked('stages'), withPeople: isChecked('people'), withLimits: isChecked('limits') };
    const build = data => copyTrip(data, choices, newItemId);
    // Le séjour ouvert : tel qu'il est à l'écran, même si un changement vient d'être fait.
    const opened = isOpenTrip(copySource) && isTripReady() ? JSON.parse(JSON.stringify(appData)) : null;
    const status = document.getElementById('copy-status');
    const button = document.getElementById('copy-create');
    isTripActionBusy = button.disabled = true;
    status.textContent = 'Création de la copie…';
    let problem = 'Impossible de créer la copie. L’ancien séjour n’a pas changé.';
    try { problem = await window.getReadyTrips.duplicate(copySource.ownerUid, copySource.tripId, build, opened); }
    finally { isTripActionBusy = button.disabled = false; status.textContent = problem; }
    if (problem) return;
    closeModal('modal-copy-trip');
    switchDashboardTab('accueil');
}

function renderTripSwitcher() {
    const list = document.getElementById('trip-switcher-list');
    const status = document.getElementById('trip-switcher-status');
    if (!list || !status) return;
    const { trips, selected } = dashboardTripsSnapshot;
    const formatDate = (value, options) => {
        if (!value) return '';
        const date = new Date(`${String(value).slice(0, 10)}T00:00:00`);
        return Number.isNaN(date.getTime()) ? '' : date.toLocaleDateString('fr-FR', options);
    };
    list.innerHTML = trips.filter(isListedTrip).map(trip => {
        const selectedTripId = selected?.tripId || 'legacy';
        const tripId = trip.tripId || 'legacy';
        const isCurrent = Boolean(selected && trip.ownerUid === selected.ownerUid && tripId === selectedTripId);
        const start = formatDate(trip.tripStart, { day: 'numeric', month: 'short' });
        const end = formatDate(trip.tripEnd, { day: 'numeric', month: 'short', year: 'numeric' });
        const dateLabel = start && end ? tripRangeLabel(start, end, trip.tripStart === trip.tripEnd) : start || end || 'Dates à définir';
        const details = [trip.isOwner === false ? (trip.role === 'viewer' ? 'Partagé · lecture seule' : 'Séjour partagé') : '', dateLabel, trip.destination].filter(Boolean).join(' · ');
        const args = esc(JSON.stringify([trip.ownerUid, tripId]));
        const tag = isCurrent ? 'article' : `button type="button" data-action="openDashboardTrip" data-action-args='${args}'`;
        return `<${tag} class="trip-switcher-option${isCurrent ? ' is-current' : ''}"${isCurrent ? ' aria-current="true"' : ''}>
            <span class="trip-switcher-icon" aria-hidden="true"><i class="fa-solid fa-suitcase-rolling"></i></span>
            <span class="trip-switcher-main"><strong>${esc(trip.title || 'Mon séjour')}</strong><small>${esc(details)}</small></span>
            <span class="trip-switcher-state">${isCurrent ? '<i class="fa-solid fa-check" aria-hidden="true"></i><span>Ouvert</span>' : '<i class="fa-solid fa-arrow-right" aria-hidden="true"></i>'}</span>
        </${isCurrent ? 'article' : 'button'}>`;
    }).join('');
    status.textContent = dashboardTripsSnapshot.complete
        ? `${trips.length} séjours accessibles`
        : `Liste partielle · ${trips.length} séjours chargés`;
}

function openTripSwitcherOrEdit() {
    if (!DEMO_PREVIEW && dashboardTripsSnapshot.trips.length > 1) {
        renderTripSwitcher();
        document.querySelector('.app-topbar-trip')?.setAttribute('aria-expanded', 'true');
        openModal('modal-trip-switcher');
        return;
    }
    if (hasNoTrip()) { void startNewTrip(); return; }
    openEditTripModal();
}

async function resetDemoScenario() {
    if (!DEMO_PREVIEW) return;
    const confirmed = await askConfirm({
        title: 'Restaurer la démo ?',
        message: 'La simulation revient à son état de départ : tes essais dans la démo seront effacés. Tes séjours personnels ne sont pas touchés.',
        confirmLabel: 'Restaurer la démo',
        danger: true
    });
    if (!confirmed) return;
    const resetUrl = new URL(window.location.href);
    resetUrl.searchParams.set('reset', '1');
    window.location.assign(resetUrl.href);
}

function openDashboardReservations() {
    const pending = (appData.billets || []).some(item => getBilletStatus(item) === 'a-reserver');
    if (pending) {
        switchDashboardTab('infos', 'billets');
        return;
    }
    resetBilletFilters();
    switchDashboardTab('infos', 'reservations');
}

function openDashboardChecklist(scope) {
    currentChecklistFilter = 'todo';
    currentChecklistSearch = '';
    const destination = (appData.programme || []).find(item => String(item.id) === String(scope));
    currentChecklistScope = scope === 'voyage' ? 'voyage' : (destination?.id ?? 'voyage');
    switchDashboardTab('checklist');
    renderChecklist();
}

function openDashboardActivity(programmeId, date) {
    const destination = (appData.programme || []).find(item => String(item.id) === String(programmeId));
    if (!destination) return;
    selectedItineraryProgrammeId = destination.id;
    selectedItineraryDayByProgramme[destination.id] = date;
    renderProgramme();
    setItineraryView('list'); // la journée est dans le planning, pas sur la carte
    switchDashboardTab('programme', 'day');
}

function switchDashboardTab(tabId, itineraryFocus = null) {
    const navItem = document.querySelector(`.nav-item[data-tab="${tabId}"]`);
    if (navItem) switchTab(tabId, navItem);
    const behavior = shouldReduceMotion() ? 'auto' : 'smooth';
    if (tabId === 'programme' && ['city', 'day'].includes(itineraryFocus)) {
        requestAnimationFrame(() => requestAnimationFrame(() => {
            const targetId = itineraryFocus === 'day' ? 'itinerary-day-choice' : 'itinerary-city-choice';
            const target = document.getElementById(targetId) || document.querySelector('#programme-list .empty-state');
            if (!target) return;
            target.scrollIntoView({ block: 'start', behavior });
            target.classList.remove('shortcut-arrival');
            void target.offsetWidth;
            target.classList.add('shortcut-arrival');
            window.setTimeout(() => target.classList.remove('shortcut-arrival'), 1100);
        }));
        return;
    }
    if (tabId === 'infos' && ['billets', 'reservations'].includes(itineraryFocus)) {
        switchNotebookTab('reservations');
        if (itineraryFocus === 'billets') showBilletsToBook();
        requestAnimationFrame(() => requestAnimationFrame(() => {
            const target = document.getElementById('billets-list');
            if (target) target.scrollIntoView({ block: 'start', behavior });
        }));
        return;
    }
    if (tabId === 'infos' && itineraryFocus === 'documents') switchNotebookTab('infos');
    if (tabId === 'infos' && itineraryFocus === 'vols') switchNotebookTab('vols');
    if (tabId === 'infos' && itineraryFocus === 'votes') switchNotebookTab('votes');
    const pageNavigationBehavior = window.matchMedia('(max-width: 1079px)').matches ? 'auto' : behavior;
    window.scrollTo({ top: 0, behavior: pageNavigationBehavior });
}

const pageEntranceTimers = new WeakMap();

function animatePageEntrance(page) {
    if (!page || shouldReduceMotion()) return;
    const previousTimer = pageEntranceTimers.get(page);
    if (previousTimer) clearTimeout(previousTimer);
    page.classList.remove('page-entering');
    void page.offsetWidth;
    page.classList.add('page-entering');
    pageEntranceTimers.set(page, window.setTimeout(() => {
        page.classList.remove('page-entering');
        pageEntranceTimers.delete(page);
    }, 900));
}

function switchTab(tabId, el) {
    const nextPage = document.getElementById('page-' + tabId);
    if (!nextPage) return;
    const wasActive = nextPage.classList.contains('active');
    // La carte du Carnet liste les étapes et les activités : relues ici, sinon un lien ajouté dans l'itinéraire y manquait.
    if (tabId === 'infos') {
        renderTravelDocuments();
        renderCountries();
    }
    if (tabId === 'infos' && !wasActive) {
        populateHotelMapSelect();
        populateItineraryMapSelect();
    }

    document.querySelectorAll('.page').forEach(page => {
        page.classList.remove('active');
        if (page !== nextPage) {
            page.classList.remove('page-entering');
            const timer = pageEntranceTimers.get(page);
            if (timer) clearTimeout(timer);
            pageEntranceTimers.delete(page);
        }
    });
    document.querySelectorAll('.nav-item').forEach(item => {
        item.classList.remove('active');
        item.removeAttribute('aria-current');
    });

    nextPage.classList.add('active');
    if (el) { el.classList.add('active'); el.setAttribute('aria-current', 'page'); }
    document.body.dataset.page = tabId;
    if (tabId === 'accueil') {
        applyAppearancePreferences();
        renderReviewCard();
        // Une activité ajoutée ailleurs se voit tout de suite sur l'accueil (T108).
        renderTodayCard();
        renderDashboardSummary();
    }
    if (!wasActive) {
        window.scrollTo({ top:0, behavior:'auto' });
        animatePageEntrance(nextPage);
    }

    if (tabId === 'budget') {
        updateBudgetUI();
    }
    if (tabId === 'settings' && !wasActive) {
        document.getElementById('profile-status').textContent = '';
        renderProfile();
    }
    if (tabId === 'infos') refreshMapEmbed();
    if (tabId === 'bilan') {
        window.clearTimeout(memoryReturnTimer); // page quittée puis rouverte : elle reste où elle s'ouvre
        setReviewStatus('');
        updateBudgetUI();
        renderTripReview();
    }
    if (tabId === 'sejours') {
        setTripsStatus('');
        renderTripsPage();
        if (!wasActive) void window.getReadyTrips?.refresh(); // les autres séjours ont pu changer ailleurs
    }
}

// Nom du compte : seulement le premier mot. Prénom du profil : en entier (« Marie Anne »).
function getDashboardGreeting(now = new Date(), name = '', chosen = '') {
    const firstName = chosen || String(name || '').trim().split(/\s+/)[0] || '';
    const salutation = now.getHours() >= 18 || now.getHours() < 5 ? 'Bonsoir' : 'Bonjour';
    return firstName ? `${salutation} ${firstName} !` : `${salutation} !`;
}

function renderDashboardGreeting() {
    const title = document.getElementById('dashboard-intro-title');
    if (title) title.textContent = getDashboardGreeting(new Date(), dashboardUserName, readProfile(profileOwner).prenom);
}

// --- PROFIL (js/profil.js) : Réglages, enregistré tout seul sur cet appareil ---
const profileField = name => document.getElementById(`profile-${name}`);

function renderProfile() {
    renderPushPanel();
    const panel = document.getElementById('profile-panel');
    if (!panel) return;
    panel.hidden = !profileOwner;
    if (!profileOwner) return;
    const profile = readProfile(profileOwner);
    profileField('prenom').value = profile.prenom;
    profileField('ville').value = profile.ville;
    profileField('devise').innerHTML = currencyOptionsHTML();
    profileField('devise').value = profile.devise;
}

function saveProfile() {
    const isSaved = writeProfile(profileOwner, { prenom: profileField('prenom').value, devise: profileField('devise').value, ville: profileField('ville').value });
    document.getElementById('profile-status').textContent = isSaved ? 'Enregistré sur cet appareil.' : 'Cet appareil refuse l’enregistrement. Vérifie l’espace libre ou la navigation privée.';
    // Ce qui est gardé (espaces en trop retirés) est ce qu'on voit.
    if (isSaved) renderProfile();
    renderDashboardGreeting();
}

// Premier vol ou trajet du séjour : il part en général de chez soi.
const usualDeparture = () => (appData.vols?.length || appData.transports?.length ? '' : readProfile(profileOwner).ville);

window.addEventListener('getready:user', event => {
    dashboardUserName = String(event.detail?.displayName || '').trim();
    const previousOwner = profileOwner;
    profileOwner = event.detail?.uid || '';
    if (previousOwner && previousOwner !== profileOwner) void forgetPushFor(previousOwner);
    document.getElementById('profile-status').textContent = '';
    renderProfile();
    renderDashboardGreeting();
});

async function startNewTrip() {
    if (DEMO_PREVIEW) {
        const confirmed = await askConfirm({
            title: 'Créer ton propre séjour ?',
            message: 'La démonstration ne crée pas de vrai séjour. Connecte-toi pour créer le tien.',
            confirmLabel: 'Me connecter',
            cancelLabel: 'Rester dans la démo'
        });
        if (confirmed) window.location.href = window.location.pathname;
        return;
    }
    const createButton = document.getElementById('cloud-create-trip');
    if (createButton && !createButton.disabled) {
        createButton.click();
        return;
    }
    switchDashboardTab('settings');
}

// --- NOUVEAU SÉJOUR EN TROIS ÉCRANS (js/nouveau-sejour.js) ---
// Ouvert par js/firebase-sync.js, qui donne create(séjour) : '' si c'est créé, sinon le message à montrer.
let tripWizard = null; // { owner, create, step, stops, removedTasks, isBusy }

const wizardField = name => document.getElementById(`new-trip-${name}`);
const wizardChoice = name => document.querySelector(`input[name="new-trip-${name}"]:checked`)?.value || '';

window.openTripWizard = ({ owner, firstName = '', create }) => {
    // Fenêtre fermée puis rouverte : la saisie est gardée, mais jamais pour un autre compte.
    if (tripWizard?.owner !== owner) resetTripWizard(owner, firstName);
    tripWizard.create = create;
    showTripWizardStep(1);
    openModal('modal-new-trip');
};

function resetTripWizard(owner, firstName = '') {
    tripWizard = { owner, step: 1, stops: [{ city: '', arrival: '' }], removedTasks: new Set(), isBusy: false };
    for (const name of ['title', 'start', 'end']) wizardField(name).value = '';
    wizardField('people').value = readProfile(owner).prenom || firstName;
    wizardField('model').innerHTML = `<option value="">Aucun modèle</option>${MODELS.map(({ id, name }) => `<option value="${id}">${esc(name)}</option>`).join('')}`;
    wizardField('model').value = '';
    wizardField('model-hint').textContent = modelHint(null);
    document.querySelector('input[name="new-trip-type"][value="Vacances"]').checked = true;
    document.querySelector('input[name="new-trip-group"][value="Amis"]').checked = true;
}

const wizardModel = () => findModel(wizardField('model').value);
const wizardTasks = () => modelTasks(wizardModel(), suggestedTasks(wizardChoice('type'), wizardChoice('group')));

// Le modèle règle le type et le groupe ; la personne peut encore les changer aux écrans suivants.
function chooseTripModel() {
    const model = wizardModel();
    for (const name of model ? ['type', 'group'] : []) {
        const choice = model[name] && document.querySelector(`input[name="new-trip-${name}"][value="${CSS.escape(model[name])}"]`);
        if (choice) choice.checked = true;
    }
    wizardField('model-hint').textContent = modelHint(model);
}

// « expense: » et « note: » devant le nom : « Hébergement » peut être une dépense et un préparatif.
function renderTripWizardExtras() {
    const model = wizardModel();
    const lists = [['expenses', 'expense', modelExpenses(model).map(({ nom, categorie }) => [nom, `${categorie}, montant à chiffrer`])], ['notes', 'note', modelNotes(model).map(({ titre, desc }) => [titre, desc])]];
    for (const [field, kind, items] of lists) {
        wizardField(`${field}-group`).hidden = !items.length;
        wizardField(field).innerHTML = items.map(([name, detail]) => {
            const key = `${kind}:${name}`;
            return `<label class="book-option"><input type="checkbox" value="${esc(key)}"${tripWizard.removedTasks.has(key) ? '' : ' checked'} ${actionAttrs('toggleTripWizardTask', [], { event: 'change', target: true })}><span>${esc(name)}<small>${esc(detail)}</small></span></label>`;
        }).join('');
    }
}

function renderTripWizardStops() {
    const { stops } = tripWizard;
    const [start, end] = [wizardField('start').value, wizardField('end').value];
    const hasDates = Boolean(start && end);
    // Safari ne montre rien dans une date vide : css/epure.css y écrit « Choisir ».
    for (const name of ['start', 'end']) wizardField(name).classList.toggle('is-empty', !wizardField(name).value);
    wizardField('stops').innerHTML = stops.map((stop, index) => `
        <div class="new-trip-stop${index && hasDates ? ' has-arrival' : ''}">
            <input type="text" id="new-trip-city-${index}" value="${esc(stop.city)}" maxlength="80" placeholder="${index ? 'Ville suivante' : 'Ex. : Lisbonne'}" aria-label="Ville ${index + 1}" autocomplete="off" ${actionAttrs('setTripWizardStop', [index, 'city'], { event: 'input', value: true })}>
            ${index && hasDates ? `<label class="new-trip-arrival"><span>Arrivée</span><input type="date"${stop.arrival ? '' : ' class="is-empty"'} id="new-trip-arrival-${index}" value="${esc(stop.arrival)}" min="${esc(addDays(start, 1))}" max="${esc(end)}" aria-label="Jour d’arrivée, ville ${index + 1}" ${actionAttrs('setTripWizardStop', [index, 'arrival'], { event: 'change', value: true })}></label>` : ''}
            ${index ? `<button type="button" class="new-trip-remove" ${actionAttrs('removeTripWizardStop', [index])} aria-label="Retirer la ville ${index + 1}"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button>` : ''}
        </div>`).join('');
    wizardField('stops-hint').textContent = hasDates && stops.length > 1
        ? 'Chaque ville dure jusqu’à l’arrivée dans la suivante. Les journées seront créées toutes seules.'
        : hasDates ? 'Les journées seront créées toutes seules.' : 'Tu pourras ajouter les dates plus tard.';
    wizardField('add-stop').hidden = stops.length >= MAX_STOPS;
}

function setTripWizardStop(index, name, value) {
    if (tripWizard?.stops[index]) tripWizard.stops[index][name] = value;
    const field = document.getElementById(`new-trip-${name}-${index}`);
    if (name === 'arrival') field?.classList.toggle('is-empty', !value);
    clearFieldError(field);
}

function addTripWizardStop() {
    const { stops } = tripWizard;
    if (stops.length >= MAX_STOPS) return;
    stops.push({ city: '', arrival: nextArrival(stops.slice(1), wizardField('start').value, wizardField('end').value) });
    renderTripWizardStops();
    document.getElementById(`new-trip-city-${stops.length - 1}`)?.focus();
}

function removeTripWizardStop(index) {
    tripWizard.stops.splice(index, 1);
    renderTripWizardStops();
    document.getElementById(`new-trip-city-${index - 1}`)?.focus();
}

// Dates changées : les arrivées qui ne tombent plus dans le voyage sont reproposées.
function updateTripWizardDates() {
    const [start, end] = [wizardField('start').value, wizardField('end').value];
    tripWizard.stops.forEach((stop, index) => {
        if (!index) return;
        const before = tripWizard.stops.slice(1, index);
        if (!stop.arrival || stop.arrival <= start || stop.arrival > end) stop.arrival = nextArrival(before, start, end);
    });
    for (const name of ['start', 'end']) clearFieldError(wizardField(name));
    renderTripWizardStops();
}

function readTripWizard() {
    return { title: wizardField('title').value, start: wizardField('start').value, end: wizardField('end').value, stops: tripWizard.stops };
}

function checkTripWizard() {
    const errors = checkNewTrip(readTripWizard());
    const broken = name => (wizardField(name).validity?.badInput ? 'Complète cette date, ou efface-la.' : errors[name]);
    return !reportFieldErrors([
        [wizardField('title'), errors.title], [wizardField('start'), broken('start')], [wizardField('end'), broken('end')],
        ...errors.stops.flatMap((stop, index) => [[document.getElementById(`new-trip-city-${index}`), stop.city], [document.getElementById(`new-trip-arrival-${index}`), stop.arrival]])
    ]);
}

function renderTripWizardTasks() {
    wizardField('tasks').innerHTML = wizardTasks().map((task, index) => `
        <label class="book-option"><input type="checkbox" id="new-trip-task-${index}" value="${esc(task.texte)}"${tripWizard.removedTasks.has(task.texte) ? '' : ' checked'} ${actionAttrs('toggleTripWizardTask', [], { event: 'change', target: true })}><span>${esc(task.texte)}</span></label>`).join('');
    updateTripWizardTasksButton();
}

const tripWizardTaskBoxes = () => [...wizardField('tasks').querySelectorAll('input')];

function updateTripWizardTasksButton() {
    wizardField('tasks-all').textContent = tripWizardTaskBoxes().some(box => box.checked) ? 'Tout décocher' : 'Tout cocher';
}

function toggleTripWizardTask(box) {
    if (box.checked) tripWizard.removedTasks.delete(box.value);
    else tripWizard.removedTasks.add(box.value);
    updateTripWizardTasksButton();
}

function toggleAllTripWizardTasks() {
    const isOn = !tripWizardTaskBoxes().some(box => box.checked);
    tripWizardTaskBoxes().forEach(box => { box.checked = isOn; toggleTripWizardTask(box); });
}

function showTripWizardStep(step) {
    tripWizard.step = step;
    document.querySelectorAll('[data-new-trip-step]').forEach(part => { part.hidden = Number(part.dataset.newTripStep) !== step; });
    wizardField('progress').textContent = `${step} sur 3`;
    wizardField('bar').style.width = `${Math.round(step / 3 * 100)}%`;
    wizardField('status').textContent = '';
    wizardField('back').textContent = step === 1 ? 'Annuler' : 'Retour';
    wizardField('next').textContent = step === 3 ? 'Créer' : 'Suivant';
    if (step === 1) renderTripWizardStops();
    if (step === 3) {
        renderTripWizardTasks();
        renderTripWizardExtras();
    }
    document.querySelector('#modal-new-trip .modal-content').scrollTop = 0;
}

function previousTripWizardStep() {
    if (tripWizard.isBusy) return;
    if (tripWizard.step === 1) { closeModal('modal-new-trip'); return; }
    showTripWizardStep(tripWizard.step - 1);
    document.querySelector(`[data-new-trip-step="${tripWizard.step}"] h4`).focus();
}

async function nextTripWizardStep() {
    const wizard = tripWizard;
    if (wizard.isBusy) return;
    if (wizard.step === 1 && !checkTripWizard()) return;
    if (wizard.step < 3) {
        showTripWizardStep(wizard.step + 1);
        document.querySelector(`[data-new-trip-step="${wizard.step}"] h4`).focus();
        return;
    }
    const fullDates = fullDatesOpen(); // pas le format du séjour affiché derrière la fenêtre
    const trip = buildNewTrip({
        ...readTripWizard(), type: wizardChoice('type'), group: wizardChoice('group'), people: splitPeople(wizardField('people').value),
        tasks: wizardTasks().filter(task => !wizard.removedTasks.has(task.texte)),
        expenses: modelExpenses(wizardModel()).filter(({ nom }) => !wizard.removedTasks.has(`expense:${nom}`)),
        notes: modelNotes(wizardModel()).filter(({ titre }) => !wizard.removedTasks.has(`note:${titre}`)),
        currency: readProfile(wizard.owner).devise
    }, {
        newId: newItemId, storedDate: value => dateToItineraryValue(value, fullDates),
        datesBetween: (from, until) => itineraryDatesBetween(from, until, fullDates)
    });
    if (fullDates) trip.schemaVersion = FULL_DATES;
    wizard.isBusy = true;
    wizardField('next').disabled = true;
    wizardField('status').textContent = 'Création du séjour…';
    let problem = 'Impossible de créer ce séjour. Réessaie : ta saisie est gardée.';
    try { problem = await wizard.create(trip); }
    finally {
        wizard.isBusy = false;
        wizardField('next').disabled = false;
        wizardField('status').textContent = problem;
    }
    if (problem) return;
    closeModal('modal-new-trip');
    tripWizard = null;
    switchDashboardTab('accueil');
}

// --- GESTION DES DATES & COMPTE À REBOURS ---
// Séjour d'un seul jour : « 12 janv. 2027 », pas « 12 janv. — 12 janv. 2027 » (T65).
function tripRangeLabel(start, end, oneDay) {
    return oneDay ? end : `${start} — ${end}`;
}

function updateCountdown() {
    const dateDepart = parsePickerDate(appData.tripStart);
    const dateFin = parsePickerDate(appData.tripEnd);
    const now = new Date();
    const aujourdhui = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const jourUTC = date => Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
    const aujourdHuiUTC = jourUTC(aujourdhui);
    const jourMs = 24 * 60 * 60 * 1000;
    const joursAvantDepart = dateDepart ? Math.round((jourUTC(dateDepart) - aujourdHuiUTC) / jourMs) : null;
    const joursAvantFin = dateFin ? Math.round((jourUTC(dateFin) - aujourdHuiUTC) / jourMs) : null;
    let countdownValue = '—';
    let countdownText = 'dates à planifier';
    let countdownLabel = 'CHOISIS LES DATES';
    let countdownBadge = '';

    if (dateDepart && joursAvantDepart > 0) {
        countdownValue = String(joursAvantDepart);
        countdownText = `${joursAvantDepart === 1 ? 'jour' : 'jours'} avant le départ`;
        countdownLabel = 'ON Y EST DANS';
        countdownBadge = `J-${joursAvantDepart}`;
    } else if (dateDepart && joursAvantDepart === 0) {
        countdownValue = '0';
        countdownText = 'départ aujourd’hui';
        countdownLabel = 'DÉPART AUJOURD’HUI';
        countdownBadge = 'Jour J';
    } else if (dateDepart && dateFin && joursAvantFin >= 0) {
        countdownValue = String(joursAvantFin);
        countdownText = joursAvantFin === 0 ? 'dernier jour' : `${joursAvantFin === 1 ? 'jour' : 'jours'} restants`;
        countdownLabel = 'SÉJOUR EN COURS';
        countdownBadge = joursAvantFin === 0 ? 'Dernier jour' : `Encore ${joursAvantFin} j`;
    } else if (dateDepart && dateFin) {
        countdownValue = '✓';
        countdownText = 'séjour terminé';
        countdownLabel = 'BON RETOUR';
        countdownBadge = 'Terminé';
    } else if (dateDepart) {
        countdownText = 'fin du séjour à préciser';
        countdownLabel = 'DATES À ACTUALISER';
    }

    document.getElementById('days-count').innerText = countdownValue;
    // Sans date de départ, le compte à rebours n'a rien à montrer : la carte le cache.
    document.getElementById('page-accueil')?.classList.toggle('has-no-countdown', !dateDepart);
    document.querySelector('.countdown-text').innerText = countdownText;
    document.querySelector('.hero-countdown-label').innerText = countdownLabel;
    // Badge « J-29 » posé sur la photo du séjour ; le texte complet reste lu à voix haute.
    const countdownBadgeElement = document.getElementById('hero-countdown-badge');
    if (countdownBadgeElement) {
        countdownBadgeElement.textContent = countdownBadge;
        countdownBadgeElement.hidden = !countdownBadge;
        countdownBadgeElement.setAttribute('aria-label', countdownValue === '—' ? countdownText : `${countdownValue} ${countdownText}`);
    }

    const startOpt = { day: 'numeric', month: 'short' };
    const endOpt = { day: 'numeric', month: 'short', year: 'numeric' };
    const startDate = dateDepart ? dateDepart.toLocaleDateString('fr-FR', startOpt) : '';
    const endDate = dateFin ? dateFin.toLocaleDateString('fr-FR', endOpt) : '';
    const tripDatesLabel = startDate && endDate ? tripRangeLabel(startDate, endDate, appData.tripStart === appData.tripEnd)
        : startDate ? `À partir du ${startDate}`
            : endDate ? `Jusqu’au ${endDate}` : 'Dates à définir';

    document.getElementById('display-trip-title').textContent = appData.tripTitle;
    document.getElementById('display-trip-dates').innerText = tripDatesLabel;
    renderDashboardTripShell();
    const groupDescription = appData.tripGroup === 'Solo' ? 'En solo'
        : appData.tripGroup === 'Couple' ? 'En couple'
            : appData.tripGroup === 'Amis' ? 'Entre amis'
                : appData.tripGroup === 'Famille' ? 'En famille'
                    : appData.tripGroup === 'Équipe' ? 'En équipe' : 'En groupe';
    const participantCount = new Set((Array.isArray(appData.budgetPeople) ? appData.budgetPeople : [])
        .map(name => String(name || '').trim())
        .filter(Boolean)).size;
    const tripContextParts = [appData.tripType || 'Séjour', groupDescription];
    if (participantCount) tripContextParts.push(participantCount + ' participant' + (participantCount === 1 ? '' : 's'));
    // Une puce par information (type, groupe, participants), comme sur la carte de référence.
    document.getElementById('trip-context-label').innerHTML = tripContextParts.map(part => `<span>${esc(part)}</span>`).join('');
    const primaryDestination = (appData.programme || []).find(destination => String(destination?.ville || '').trim())?.ville || '';
    const destinationLabel = primaryDestination || 'Étape à ajouter';
    const destinationElement = document.getElementById('dashboard-main-destination');
    if (destinationElement) destinationElement.textContent = destinationLabel;
    const heroLocation = document.getElementById('dashboard-hero-location');
    if (heroLocation) heroLocation.textContent = primaryDestination || 'Ton séjour';

    const groupLabels = {
        Solo: 'TON CARNET DE VOYAGE', Couple: 'TON CARNET À DEUX', Amis: 'TON CARNET ENTRE AMIS',
        Famille: 'TON CARNET DE FAMILLE', Équipe: 'TON CARNET D’ÉQUIPE', Autre: 'TON CARNET DE SÉJOUR'
    };
    document.getElementById('dashboard-overline').textContent = groupLabels[appData.tripGroup] || groupLabels.Autre;
    renderDashboardGreeting();
    let introCopy = 'Voici où en est ton prochain voyage.';
    if (!dateDepart && !dateFin) {
        introCopy = 'Commence par choisir les dates et une première étape.';
    } else if (!dateDepart || !dateFin) {
        introCopy = 'Complète les dates de ton séjour pour en suivre l’avancement.';
    } else if (joursAvantDepart === 0) {
        introCopy = 'Le départ, c’est aujourd’hui. Retrouve ton programme et tes réservations.';
    } else if (joursAvantDepart < 0 && joursAvantFin >= 0) {
        introCopy = 'Ton séjour est en cours. Retrouve le programme et les informations utiles du jour.';
    } else if (joursAvantFin < 0) {
        introCopy = 'Ton séjour est terminé. Retrouve son itinéraire et les informations enregistrées.';
    }
    document.getElementById('dashboard-intro-copy').textContent = introCopy;

    const primaryAction = document.getElementById('dashboard-primary-action');
    const primaryActionLabel = document.getElementById('dashboard-primary-action-label');
    if (primaryAction && primaryActionLabel) {
        const setupState = getFirstTripSetupState(appData);
        const destinations = getNamedTripDestinations(appData);
        const hasActivities = destinations.some(destination => Array.isArray(destination.activites) && destination.activites.length > 0);
        let action = 'switchDashboardTab';
        let args = ['programme'];
        let label = 'Explorer l’itinéraire';
        if (!setupState.detailsComplete) {
            action = 'openEditTripModal';
            args = [];
            label = 'Définir mon séjour';
        } else if (!destinations.length) {
            action = 'openItineraryEditor';
            args = [];
            label = 'Ajouter une étape';
        } else if (!hasActivities) {
            action = 'openItineraryEditor';
            args = [];
            label = 'Planifier les journées';
        } else if (dateDepart && dateFin && joursAvantDepart <= 0 && joursAvantFin >= 0) {
            label = 'Voir le programme du jour';
        } else if (dateDepart && dateFin && joursAvantFin < 0) {
            label = 'Revoir l’itinéraire';
        }
        primaryAction.dataset.action = action;
        primaryAction.dataset.actionArgs = JSON.stringify(args);
        primaryActionLabel.textContent = label;
    }

}

function getFirstTripSetupState(data) {
    const tripTitle = String(data.tripTitle || '').trim();
    const hasTitle = Boolean(tripTitle) && tripTitle !== 'Mon séjour';
    const hasDates = Boolean(data.tripStart && data.tripEnd && data.tripStart <= data.tripEnd);
    const hasDestination = getNamedTripDestinations(data).length > 0;
    const detailsComplete = hasTitle && hasDates;
    return { detailsComplete, hasDestination, complete: detailsComplete && hasDestination };
}

function openEditTripModal() {
    // Sans séjour, « modifier » le séjour vide de l'écran ne l'enregistrerait pas en ligne : on en crée un vrai.
    if (hasNoTrip()) { void startNewTrip(); return; }
    if (!requireEditor()) return;
    pendingTravelBackground = null;
    markTravelBackground(appData.preferences?.background || 'auto');
    document.getElementById('edit-trip-title').value = appData.tripTitle;
    document.getElementById('edit-trip-type').value = appData.tripType || 'Vacances';
    document.getElementById('edit-trip-group').value = appData.tripGroup || 'Amis';
    document.getElementById('edit-trip-start').value = appData.tripStart;
    document.getElementById('edit-trip-end').value = appData.tripEnd;
    openModal('modal-edit-trip');
}

function saveTripDates() {
    if (!requireEditor()) return;
    const titleInput = document.getElementById('edit-trip-title');
    const startInput = document.getElementById('edit-trip-start');
    const endInput = document.getElementById('edit-trip-end');
    const title = titleInput.value.trim();
    const start = startInput.value;
    const end = endInput.value;
    const tripType = document.getElementById('edit-trip-type').value;
    const tripGroup = document.getElementById('edit-trip-group').value;

    // Une date commencée puis laissée incomplète a une valeur vide (badInput) : sans message, elle effacerait les dates.
    let startError = '', endError = '';
    if (startInput.validity?.badInput) startError = 'Complète cette date, ou efface-la.';
    else if (!start && end) startError = 'Indique aussi la date de départ.';
    if (endInput.validity?.badInput) endError = 'Complète cette date, ou efface-la.';
    else if (start && !end) endError = 'Indique aussi la date de retour.';
    else if (start && end && start > end) endError = 'Le retour est avant le départ.';
    if (reportFieldErrors([
        [titleInput, title ? '' : 'Indique le nom du séjour.'],
        [startInput, startError],
        [endInput, endError]
    ])) return;

    const datesChanged = start !== (appData.tripStart || '') || end !== (appData.tripEnd || '');
    appData.tripTitle = title;
    appData.tripStart = start;
    appData.tripEnd = end;
    if (datesChanged) followTripDates(appData, resolveTripDate);
    appData.tripType = tripType;
    appData.tripGroup = tripGroup;
    const photoChanged = savePendingTravelBackground();
    saveToLocalStorage();
    if (photoChanged) {
        applyAppearancePreferences();
        animateTravelBackgroundChange();
    }
    updateCountdown();
    // Les dates du séjour changent la lecture des journées (année, repères « hors des dates ») : on redessine.
    if (datesChanged) renderProgramme();
    renderDashboardSummary();
    closeModal('modal-edit-trip');
    // T6 : rien n'est déplacé ; on dit quelles journées tombent hors des nouvelles dates.
    const outside = datesChanged ? itineraryDaysOutsideTrip() : null;
    if (outside?.days) showMessageAfterModal(itineraryTripOutsideMessage(outside));
}

// Fenêtres : de vrais <dialog> (lot 1e, 22/12/2026). showModal() les met au-dessus de tout et rend le reste de la page
// inatteignable ; à la fermeture, close() part tout de suite et la classe « is-closing » garde la fenêtre visible le temps
// de l'animation. Sur un navigateur sans <dialog>, la classe « active » suffit à l'afficher, comme avant.
function showNatively(modal) {
    if (typeof modal.showModal !== 'function' || modal.open || !modal.isConnected) return;
    modal.showModal();
}

function closeNatively(modal) {
    if (!modal.open) return;
    // close() rend le focus au bouton d'ouverture : « Annuler » du bandeau le garde s'il l'avait.
    const kept = undoToastHasFocus() ? document.activeElement : null;
    modal.close();
    if (kept) { placeUndoToast(); kept.focus({ preventScroll: true }); }
}

// Le bandeau « Supprimé · Annuler » vit dans la fenêtre ouverte : ailleurs, il serait caché dessous et inatteignable.
function placeUndoToast() {
    const toast = document.getElementById('undo-toast');
    const host = document.querySelector('.modal.active:not(.is-closing)') || document.body;
    if (!toast || !host || toast.parentElement === host) return;
    const focused = toast.contains(document.activeElement) ? document.activeElement : null;
    host.append(toast);
    focused?.focus({ preventScroll: true });
}

// Fenêtre ouverte : la page derrière n'est plus atteignable, ni au clavier ni par un lecteur d'écran (T74). Dès que la
// fenêtre commence à se fermer, la page redevient libre : le focus peut y retourner.
function lockPageBehindModal() {
    const open = Boolean(document.querySelector('.modal.active:not(.is-closing)'));
    for (const area of [document.getElementById('main-content'), document.querySelector('.nav-bar')]) {
        if (area) area.inert = open;
    }
    placeUndoToast();
}

// iPhone : le clavier passe par-dessus la page sans la réduire, et cachait « Annuler / Enregistrer ». On mesure la place
// qu'il prend (--ep-keyboard) et le décalage de l'écran (--ep-view-top) : les fenêtres tiennent dans la partie visible.
const KEYBOARD_MIN_HEIGHT = 120;
function followKeyboard() {
    const view = window.visualViewport;
    const root = document.documentElement;
    if (!view) return;
    const top = Math.max(0, Math.round(view.offsetTop));
    const keyboard = Math.round(window.innerHeight - view.height - view.offsetTop);
    // Page agrandie avec deux doigts, ou simple barre du navigateur : ce n'est pas un clavier.
    const open = view.scale < 1.05 && window.innerHeight - view.height > KEYBOARD_MIN_HEIGHT;
    if (!open) {
        root.removeAttribute('data-keyboard');
        root.style.removeProperty('--ep-keyboard');
        root.style.removeProperty('--ep-view-top');
        return;
    }
    const justOpened = !root.hasAttribute('data-keyboard');
    // « serre » : téléphone couché, trop peu de place pour garder les boutons collés en bas.
    const tight = view.height < 280;
    root.setAttribute('data-keyboard', tight ? 'serre' : 'ouvert');
    root.style.setProperty('--ep-keyboard', `${Math.max(0, keyboard)}px`);
    root.style.setProperty('--ep-view-top', `${top}px`);
    const field = document.activeElement;
    if (justOpened && field?.closest?.('.modal, .app-dialog')) field.scrollIntoView({ block: tight ? 'start' : 'nearest' });
}

function watchKeyboard() {
    window.visualViewport?.addEventListener('resize', followKeyboard);
    window.visualViewport?.addEventListener('scroll', followKeyboard);
}

function closeModal(modalId) {
    if (modalId === 'modal-book') clearTripBook();
    const modal = document.getElementById(modalId);
    if (!modal) return;
    if (modalId === 'modal-trip-switcher') document.querySelector('.app-topbar-trip')?.setAttribute('aria-expanded', 'false');
    if (!modal.classList.contains('active') || modal.classList.contains('is-closing')) return;
    closeNatively(modal);
    const finishClose = () => {
        window.clearTimeout(modal.closeTimer);
        modal.closeTimer = null;
        modal.classList.remove('active', 'is-closing');
        lockPageBehindModal();
        if (!modal.returnFocusElement) return;
        // Le bouton d'ouverture a pu être redessiné ou supprimé par « Enregistrer » : on prend son équivalent (T18).
        const target = isReachable(modal.returnFocusElement) ? modal.returnFocusElement : findFocus(modal.returnFocusPlace);
        if (undoToastHasFocus()) pendingUndo.returnFocus = describeFocus(target);
        else target?.focus({ preventScroll: true });
    };
    if (shouldReduceMotion()) {
        finishClose();
        return;
    }
    modal.classList.add('is-closing');
    lockPageBehindModal();
    modal.closeTimer = window.setTimeout(finishClose, 220);
}

function populateChecklistScopeSelector() {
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

function updateChecklistScopeVisibility() {
    const scopeSelect = document.getElementById('check-scope');
    const catGroup = document.getElementById('check-cat-group');
    if (scopeSelect && catGroup) catGroup.style.display = scopeSelect.value === 'voyage' ? '' : 'none';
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

function openModal(modalId) {
    if (modalId === 'modal-checklist') {
        populateChecklistScopeSelector();
        const scopeSelect = document.getElementById('check-scope');
        if (scopeSelect && [...scopeSelect.options].some(option => option.value === String(currentChecklistScope))) {
            scopeSelect.value = String(currentChecklistScope);
            updateChecklistScopeVisibility();
        }
    }
    const modal = document.getElementById(modalId);
    if (!modal) return;
    // Fenêtre fermée avec un message puis rouverte : on repart sans erreur.
    modal.querySelectorAll('[aria-invalid="true"]').forEach(clearFieldError);
    preparePieceEditor(modal);
    window.clearTimeout(modal.closeTimer);
    modal.closeTimer = null;
    modal.returnFocusElement = document.activeElement;
    modal.returnFocusPlace = describeFocus(document.activeElement);
    modal.classList.remove('is-closing');
    modal.classList.add('active');
    lockPageBehindModal();
    showNatively(modal);
    const nativeFocus = document.activeElement; // choisi par le navigateur : remplacé par le bon champ juste après
    requestAnimationFrame(() => {
        syncPickerControls(modal);
        // Un champ précis a déjà reçu le focus (« Ajouter une activité ce jour ») : sur un appareil lent, on le lui laisse.
        if (modal.contains(document.activeElement) && document.activeElement !== nativeFocus) return;
        const preferredControl = modalId === 'modal-checklist' ? modal.querySelector('#check-text') : null;
        (preferredControl || modal.querySelector('input:not([type="hidden"]), select, textarea, button'))?.focus();
    });
}


// --- ANNULER UNE SUPPRESSION ---
// Plutôt qu'une fenêtre « Supprimer… ? » du navigateur, la suppression est
// immédiate et un bandeau propose « Annuler » pendant quelques secondes.
// On ne garde une copie que des parties du séjour touchées par la suppression.
const UNDO_DELAY_MS = 7000;
let pendingUndo = null;

function hideUndoToast() {
    if (!pendingUndo) return;
    window.clearTimeout(pendingUndo.timer);
    const returnFocus = pendingUndo.returnFocus && undoToastHasFocus() ? pendingUndo.returnFocus : null;
    pendingUndo = null;
    const toast = document.getElementById('undo-toast');
    if (toast) toast.hidden = true;
    if (returnFocus) findFocus(returnFocus)?.focus({ preventScroll: true });
}

function undoToastHasFocus() {
    return Boolean(pendingUndo) && Boolean(document.activeElement?.closest?.('#undo-toast'));
}

// Suppression faite au clavier (T18) : « Annuler » était le dernier arrêt de Tab, hors d'atteinte en 7 s. Il reçoit le
// focus, et le bandeau attend tant qu'il l'a. Tab ou Échap ramènent là où on était.
function focusUndoToast() {
    const button = document.querySelector('#undo-toast .undo-toast-button');
    if (!button || !pendingUndo) return;
    pendingUndo.returnFocus = describeFocus(document.activeElement);
    window.clearTimeout(pendingUndo.timer);
    button.focus({ preventScroll: true });
}

// Quitter « Annuler » relance les 7 s.
function restartUndoTimer(event) {
    if (!pendingUndo || !event.target.closest?.('#undo-toast')) return;
    window.clearTimeout(pendingUndo.timer);
    pendingUndo.timer = window.setTimeout(hideUndoToast, UNDO_DELAY_MS);
}

// Rend true si la touche a été traitée.
function handleUndoToastKey(event) {
    if (!undoToastHasFocus()) return false;
    if (event.key === 'Enter' && event.repeat) {
        // Entrée gardée enfoncée sur « Supprimer » : ne pas annuler aussitôt.
        event.preventDefault();
        return true;
    }
    if (event.key === 'Escape') {
        event.preventDefault();
        hideUndoToast();
        return true;
    }
    if (event.key !== 'Tab') return false;
    const target = findFocus(pendingUndo.returnFocus);
    if (!target) return false;
    event.preventDefault();
    target.focus();
    return true;
}

// Texte JSON aux clés triées : deux copies du même contenu donnent le même texte, même si les champs
// arrivent dans un autre ordre (Firestore renvoie les champs dans son propre ordre).
function sortedJson(value) {
    return JSON.stringify(value, (key, item) => (item && typeof item === 'object' && !Array.isArray(item)
        ? Object.fromEntries(Object.keys(item).sort().map(name => [name, item[name]]))
        : item));
}

// Repère du séjour ouvert dans cet onglet : la valeur du sélecteur « Séjour ouvert » (Réglages). Elle change dès
// qu'on choisit un autre séjour (aussi depuis l'accueil), avant même l'arrivée de ses données. null sans compte (démo).
function currentTripMark() {
    return document.getElementById('cloud-trip-select')?.value || null;
}

// keys : les parties du séjour que « Annuler » remet (['budget'], ['tripStart', 'tripEnd']…).
function showUndoToast(message, undo, keys = []) {
    const toast = document.getElementById('undo-toast');
    if (!toast) return;
    hideUndoToast();
    // Le séjour affiché au moment du changement (objet, repère, nom) et l'état des parties touchées juste après :
    // « Annuler » ne vaut que pour ce séjour, et seulement si personne d'autre n'a touché à ces parties.
    pendingUndo = {
        undo,
        tripData: appData,
        tripMark: currentTripMark(),
        title: appData?.tripTitle,
        keys,
        after: Object.fromEntries(keys.map(key => [key, sortedJson(appData?.[key])])),
        timer: window.setTimeout(hideUndoToast, UNDO_DELAY_MS)
    };
    const text = toast.querySelector('.undo-toast-message');
    if (text) text.textContent = message;
    toast.hidden = false;
}

// Une version reçue d'un autre appareil (ou d'un autre onglet) remplace appData par un nouvel objet, même pour le
// même séjour. « Annuler » reste possible si c'est le même séjour (même repère, même nom) et si les parties à remettre
// n'ont pas changé : la modification de l'autre, faite ailleurs dans le séjour, est gardée. Autre séjour ouvert,
// import, ou parties modifiées par quelqu'un d'autre : « Annuler » ne remet rien (on n'écrase rien, on n'écrit
// jamais dans un autre séjour).
function undoStillApplies(pending) {
    if (pending.tripData === appData) return true;
    if (!pending.tripMark || pending.tripMark !== currentTripMark()) return false;
    if (!appData || pending.title !== appData.tripTitle || !pending.keys.length) return false;
    return pending.keys.every(key => sortedJson(appData[key]) === pending.after[key]);
}

// Appelé à chaque nouvel affichage complet (autre séjour, version reçue, import) : on retire le bandeau
// quand « Annuler » ne vaut plus.
function hideStaleUndoToast() {
    if (pendingUndo && !undoStillApplies(pendingUndo)) hideUndoToast();
}

function undoLastDelete() {
    const current = pendingUndo;
    if (!current) return;
    hideUndoToast();
    if (!undoStillApplies(current)) return;
    current.undo();
}

function deleteWithUndo(message, keys, remove, refresh) {
    const snapshot = Object.fromEntries(keys.map(key => [key, appData[key] === undefined ? undefined : JSON.parse(JSON.stringify(appData[key]))]));
    remove();
    saveToLocalStorage();
    refresh();
    showUndoToast(message, () => {
        keys.forEach(key => {
            if (snapshot[key] === undefined) delete appData[key];
            else appData[key] = snapshot[key];
        });
        saveToLocalStorage();
        refresh();
    }, keys);
}

// Ajout de plusieurs éléments d'un coup : même bandeau « Annuler ».
const addWithUndo = deleteWithUndo;

function deletedLabel(item, fallback) {
    const name = String(item?.nom || item?.texte || item?.titre || item?.ville || '').trim();
    return name ? `Supprimé : « ${name.length > 40 ? `${name.slice(0, 39)}…` : name} »` : fallback;
}

function refreshItineraryViews() {
    renderProgramme();
    renderWishlist();
    renderDashboardSummary();
    if (document.getElementById('modal-itinerary-editor')?.classList.contains('active')) renderItineraryEditor();
}

// --- APERÇU ET EDITION DES VOLS ---
let expandedVols = {};
const FLIGHT_STATUS_LABELS = { Expected: 'Programmé', EnRoute: 'En vol', CheckIn: 'Enregistrement ouvert', Boarding: 'Embarquement', GateClosed: 'Porte fermée', Departed: 'Parti', Delayed: 'Retardé', Approaching: 'En approche', Arrived: 'Arrivé', Canceled: 'Annulé', Diverted: 'Dérouté', Unknown: 'État inconnu' };

// Titre d'une carte de vol ou de trajet : un vrai bouton (T21), pour ouvrir le détail au clavier et dire s'il est
// ouvert. Toucher le reste de la carte fait la même chose. Le trajet complète le nom lu par le lecteur d'écran.
function travelCardToggleHtml(action, index, detailsId, isExpanded, title, from, to) {
    const route = [from, to].filter(Boolean).join(' vers ');
    return `<button type="button" class="card-title travel-card-toggle" ${actionAttrs(action, [index])} aria-expanded="${isExpanded}" aria-controls="${detailsId}" aria-label="${esc([title, route].filter(Boolean).join(', '))}">${esc(title)}</button>`;
}

function toggleVolExpand(index) {
    expandedVols[index] = !expandedVols[index];
    const card = document.querySelector(`#vols-list [data-vol-index="${index}"]`);
    const details = card?.querySelector('.travel-card-details');
    if (!card || !details) return;
    details.style.display = expandedVols[index] ? 'block' : 'none';
    details.innerHTML = expandedVols[index] ? buildVolDetailHtml(appData.vols[index], index) : '';
    details.classList.toggle('is-expanded', expandedVols[index]);
    card.classList.toggle('is-expanded', expandedVols[index]);
    card.querySelector('.travel-card-toggle')?.setAttribute('aria-expanded', String(expandedVols[index]));
    const chevron = card.querySelector('.travel-card-chevron');
    if (chevron) chevron.className = 'fa-solid fa-chevron-down travel-card-chevron';
}

// « Terminal 2E » enregistré par une ancienne analyse d'e-mail s'affichait « Terminal Terminal 2E » (T93).
function terminalLabel(value) {
    const name = String(value || '').replace(/^\s*terminal\s*/i, '').trim();
    return name ? `Terminal ${name}` : '';
}

// --- FUSEAUX DES VOLS ET TRAJETS (js/fuseaux.js) ---
// Les heures saisies sont celles du billet : l'heure locale de chaque lieu. null : lieu pas reconnu, rien n'est affiché.
function flightTimes(vol) {
    const day = dateToPickerValue(resolveTripDate(vol.date));
    const stops = vol.layoverCode ? [{ zone: placeZone({ code: vol.layoverCode, city: vol.layoverCode }), arrive: timeToPickerValue(vol.layoverArrTime), depart: timeToPickerValue(vol.layoverDepTime) }] : [];
    return travelTimes({ day, from: placeZone({ code: vol.dep, city: vol.depCity }), to: placeZone({ code: vol.arr, city: vol.arrCity }), depart: timeToPickerValue(vol.depTime), arrive: timeToPickerValue(vol.arrTime), stops });
}

function transportTimes(transport) {
    const day = dateToPickerValue(resolveTripDate(transport.date));
    return travelTimes({ day, from: placeZone({ city: transport.depStation }), to: placeZone({ city: transport.arrStation }), depart: timeToPickerValue(transport.depTime), arrive: timeToPickerValue(transport.arrTime) });
}

// Vols et trajets, pour savoir où l'on est à une heure donnée (sureZone).
function tripTravels() {
    const travel = (item, times, from, to, isFlight) => {
        const day = dateToPickerValue(resolveTripDate(item.date)), depart = timeToPickerValue(item.depTime);
        const start = day && depart && from ? instant(day, depart, from) : 0;
        return { day, from, to, start, end: start && times?.minutes ? start + times.minutes * 60000 : 0, isFlight };
    };
    return [
        ...(appData.vols || []).map(vol => travel(vol, flightTimes(vol), placeZone({ code: vol.dep, city: vol.depCity }), placeZone({ code: vol.arr, city: vol.arrCity }), true)),
        ...(appData.transports || []).map(item => travel(item, transportTimes(item), placeZone({ city: item.depStation }), placeZone({ city: item.arrStation }), false))
    ].filter(item => item.day);
}

// Fuseau des étapes de ce jour-là, seulement si elles ont toutes le même.
function stageZone(day) {
    const stages = (appData.programme || []).filter(stage => {
        const start = dateToPickerValue(resolveTripDate(stage.dateStart));
        return start && start <= day && day <= (dateToPickerValue(resolveTripDate(stage.dateEnd)) || start);
    });
    const zones = new Set(stages.map(stage => placeZone({ city: stage.ville })));
    return zones.size === 1 ? [...zones][0] : '';
}

// where : { code, city } du lieu ; isDeparture : l'heure est celle du départ ; orStage : à défaut, l'étape du jour. Vide : pas sûr.
function appointmentZone(day, clock, where, travels) {
    if (!where || !clock) return '';
    const zone = placeZone(where) || (where.orStage ? stageZone(day) : '');
    return where.isDeparture ? zone : sureZone({ day, clock, zone, travels });
}

// Carte fermée : seulement s'il y a un décalage ou un autre jour d'arrivée.
function travelNoteHtml(times) {
    const text = !times ? '' : times.hasShift ? `Heures locales · ${times.offset} à l’arrivée${times.when && `, ${times.when.replaceAll(' ', '\u00a0')}`}` : times.when && `Arrivée ${times.when}`;
    return text ? `<div class="travel-zone-note"><i class="fa-regular fa-clock" aria-hidden="true"></i> ${esc(text)}</div>` : '';
}

function travelTimePillsHtml(times) {
    const pill = (label, value) => `<div class="flight-meta-pill"><span>${label}</span><span>${esc(value)}</span></div>`;
    return !times ? '' : `${times.hasShift ? pill('Décalage à l’arrivée', times.offset) : ''}${times.minutes ? pill('Durée du trajet', durationLabel(times.minutes)) : ''}`;
}

// « 09:30 », puis « heure locale » et « le lendemain » dessous, quand elles ne sont pas dans le même fuseau.
const travelClockHtml = (clock, times, when = '') => `<span class="travel-clock">${esc(clock || '')}${clock ? [times?.hasShift && 'heure locale', when].filter(Boolean).map(text => `<small>${esc(text)}</small>`).join('') : ''}</span>`;

// Pour l'accueil et le carnet PDF : « arrivée 09:30 le lendemain, heure locale ».
function arrivalText(times, clock) {
    if (!times || !clock || !(times.hasShift || times.when)) return '';
    return `arrivée ${clock}${times.when ? ` ${times.when}` : ''}${times.hasShift ? ', heure locale' : ''}`;
}

function buildVolDetailHtml(vol, index) {
    const times = flightTimes(vol);
    const pnrHtml = vol.pnr ? `<div class="flight-meta-pill"><span>Réservation (PNR)</span><span>${esc(vol.pnr)}</span></div>` : '';
    const seatsHtml = vol.seats ? `<div class="flight-meta-pill"><span>Sièges</span><span>${esc(vol.seats)}</span></div>` : '';
    const ticketUrl = safeUrl(vol.ticketLink);
    const ticketHtml = ticketUrl ? `<div class="flight-meta-pill"><span>Billet électronique</span><span><a href="${ticketUrl}" target="_blank" rel="noopener" style="color: var(--ep-accent-text); text-decoration: underline;">Ouvrir</a></span></div>` : '';

    const flightStatusHtml = vol.flightStatus
        ? `<div class="flight-meta-pill"><span>État du vol</span><span>${esc(FLIGHT_STATUS_LABELS[vol.flightStatus] || vol.flightStatus)}${vol.flightLastUpdated ? ` · actualisé ${esc(vol.flightLastUpdated)}` : ''}</span></div>`
        : '';
    const flightQualityHtml = vol.flightQuality ? `<div class="flight-meta-pill"><span>Source des horaires</span><span>${esc(vol.flightQuality)}</span></div>` : '';
    const departureInfo = [
        vol.depAirportName,
        terminalLabel(vol.depTerminal),
        vol.depGate && `Porte ${vol.depGate}`,
        vol.depCheckInDesk && `Enregistrement ${vol.depCheckInDesk}`
    ].filter(Boolean).join(' · ');
    const arrivalInfo = [
        vol.arrAirportName,
        terminalLabel(vol.arrTerminal),
        vol.arrGate && `Porte ${vol.arrGate}`,
        vol.arrBaggageBelt && `Bagages ${vol.arrBaggageBelt}`
    ].filter(Boolean).join(' · ');

    let html = `
        <div class="flight-detail-segment">
            <div class="segment-dot"></div>
            <div class="segment-head">
                <span>${esc(vol.depCity)} (${esc(vol.dep)})</span>
                ${travelClockHtml(vol.depTime, times)}
            </div>
            <div class="segment-info">
                ${esc([departureInfo, vol.num1 && `Vol ${vol.num1}`].filter(Boolean).join(' · '))}
            </div>
        </div>
    `;

    if (vol.layoverCode) {
        const layoverTimesHtml = (vol.layoverArrTime || vol.layoverDepTime)
            ? `<div class="segment-info">Arrivée ${esc(vol.layoverArrTime || '—')} · Départ ${esc(vol.layoverDepTime || '—')}</div>`
            : '';
        html += `
            <div class="layover-card">
                <i class="fa-solid fa-clock"></i>
                <div>
                    <span>Escale à ${esc(vol.layoverCode)}${vol.layoverDuration ? ` (${esc(vol.layoverDuration)})` : ''}</span>
                    ${layoverTimesHtml}
                </div>
            </div>
        `;
    }

    html += `
        <div class="flight-detail-segment">
            <div class="segment-dot"></div>
            <div class="segment-head">
                <span>${esc(vol.arrCity)} (${esc(vol.arr)})</span>
                ${travelClockHtml(vol.arrTime, times, times?.when)}
            </div>
            <div class="segment-info">
                ${esc([arrivalInfo, vol.num2 && `Vol ${vol.num2}`].filter(Boolean).join(' · '))}
            </div>
        </div>
    `;

    const aircraftHtml = vol.aircraft
        ? `<div class="section-title" style="margin: 15px 0 8px 5px;">Appareils</div>
           <div class="aircraft-chips">
               ${vol.aircraft.split('&').map(a => a.trim()).filter(Boolean).map(a => `<span class="aircraft-chip"><i class="fa-solid fa-plane"></i> ${esc(a)}</span>`).join('')}
           </div>`
        : `<div class="flight-meta-pill"><span>Appareils</span><span>Non renseigné</span></div>`;

    html += `
        ${travelTimePillsHtml(times)}
        ${aircraftHtml}
        ${vol.aircraftRegistration ? `<div class="flight-meta-pill"><span>Immatriculation</span><span>${esc(vol.aircraftRegistration)}</span></div>` : ''}
        ${flightStatusHtml}
        ${flightQualityHtml}
        ${pnrHtml}
        ${seatsHtml}
        ${ticketHtml}
        ${piecesHtml('vols', vol.id)}
        <div style="text-align:right; margin-top: 10px;">
            <button ${actionAttrs('openEditVolModal', [index])} class="edit-action" aria-label="Modifier ce vol" title="Modifier ce vol">
                <i class="fa-solid fa-pen-to-square" aria-hidden="true"></i>
            </button>
        </div>
    `;
    return html;
}

function openAddVolModal() {
    hideImportNote(document.getElementById('modal-vol'));
    document.getElementById('vol-modal-title').innerText = "Ajouter un vol";
    document.getElementById('vol-edit-index').value = "";
    setEditModalDeleteVisible('vols', false);
    ['vol-type', 'vol-compagnie', 'vol-date', 'vol-dep', 'vol-dep-city', 'vol-dep-airport', 'vol-dep-terminal', 'vol-dep-gate', 'vol-dep-checkin', 'vol-dep-time',
     'vol-num-1', 'vol-layover-code', 'vol-layover-duration', 'vol-layover-arr-time', 'vol-layover-dep-time',
     'vol-arr', 'vol-arr-city', 'vol-arr-airport', 'vol-arr-terminal', 'vol-arr-gate', 'vol-arr-baggage',
     'vol-arr-time', 'vol-num-2', 'vol-aircraft', 'vol-aircraft-registration', 'vol-status', 'vol-status-updated', 'vol-data-quality', 'vol-seats', 'vol-pnr', 'vol-ticket-link', 'vol-paste-text'
    ].forEach(id => { document.getElementById(id).value = ''; });
    document.getElementById('vol-dep-city').value = usualDeparture();
    document.getElementById('vol-paste-feedback').textContent = '';
    document.getElementById('vol-lookup-number').value = '';
    flightLookupResults = [];
    renderFlightLookupResults();
    setFlightLookupFeedback('');
    syncPickerControls(document.getElementById('modal-vol'));
    openModal('modal-vol');
}

function openEditVolModal(index) {
    hideImportNote(document.getElementById('modal-vol'));
    const vol = appData.vols[index];
    if (vol) {
        document.getElementById('vol-paste-text').value = '';
        document.getElementById('vol-paste-feedback').textContent = '';
        document.getElementById('vol-modal-title').innerText = "Modifier le vol";
        document.getElementById('vol-edit-index').value = index;
        setEditModalDeleteVisible('vols', true, vol);
        document.getElementById('vol-type').value = vol.type || '';
        document.getElementById('vol-compagnie').value = vol.compagnie || '';
        document.getElementById('vol-date').value = vol.date || '';

        document.getElementById('vol-dep').value = vol.dep || '';
        document.getElementById('vol-dep-city').value = vol.depCity || '';
        document.getElementById('vol-dep-airport').value = vol.depAirportName || '';
        document.getElementById('vol-dep-terminal').value = vol.depTerminal || '';
        document.getElementById('vol-dep-gate').value = vol.depGate || '';
        document.getElementById('vol-dep-checkin').value = vol.depCheckInDesk || '';
        document.getElementById('vol-dep-time').value = vol.depTime || '';
        document.getElementById('vol-num-1').value = vol.num1 || '';

        document.getElementById('vol-layover-code').value = vol.layoverCode || '';
        document.getElementById('vol-layover-duration').value = vol.layoverDuration || '';
        document.getElementById('vol-layover-arr-time').value = vol.layoverArrTime || '';
        document.getElementById('vol-layover-dep-time').value = vol.layoverDepTime || '';

        document.getElementById('vol-arr').value = vol.arr || '';
        document.getElementById('vol-arr-city').value = vol.arrCity || '';
        document.getElementById('vol-arr-airport').value = vol.arrAirportName || '';
        document.getElementById('vol-arr-terminal').value = vol.arrTerminal || '';
        document.getElementById('vol-arr-gate').value = vol.arrGate || '';
        document.getElementById('vol-arr-baggage').value = vol.arrBaggageBelt || '';
        document.getElementById('vol-arr-time').value = vol.arrTime || '';
        document.getElementById('vol-num-2').value = vol.num2 || '';

        document.getElementById('vol-aircraft').value = vol.aircraft || '';
        document.getElementById('vol-aircraft-registration').value = vol.aircraftRegistration || '';
        document.getElementById('vol-status').value = vol.flightStatus || '';
        document.getElementById('vol-status-updated').value = vol.flightLastUpdated || '';
        document.getElementById('vol-data-quality').value = vol.flightQuality || '';
        document.getElementById('vol-seats').value = vol.seats || '';
        document.getElementById('vol-pnr').value = vol.pnr || '';
        document.getElementById('vol-ticket-link').value = vol.ticketLink || '';
        document.getElementById('vol-lookup-number').value = vol.num1 || '';
        flightLookupResults = [];
        document.getElementById('vol-lookup-results').innerHTML = '';
        setFlightLookupFeedback('');
        syncPickerControls(document.getElementById('modal-vol'));

        openModal('modal-vol');
    }
}

let flightLookupResults = [];

function setFlightLookupFeedback(message, state = '') {
    const feedback = document.getElementById('vol-lookup-feedback');
    if (!feedback) return;
    feedback.textContent = message;
    feedback.dataset.state = state;
}

function renderFlightLookupResults() {
    const container = document.getElementById('vol-lookup-results');
    if (!container) return;
    container.innerHTML = flightLookupResults.map((flight, index) => {
        const departure = flight.departure || {};
        const arrival = flight.arrival || {};
        const route = `${departure.code || 'Départ ?'} → ${arrival.code || 'Arrivée ?'}`;
        const times = [departure.time, arrival.time].filter(Boolean).join(' → ');
        const status = FLIGHT_STATUS_LABELS[flight.status] || flight.status;
        const airline = [flight.airline, flight.airlineCode && `(${flight.airlineCode})`].filter(Boolean).join(' ');
        const details = [airline, times, status].filter(Boolean).join(' · ');
        const timeDetails = [
            departure.scheduledTime && `Départ prévu ${departure.scheduledTime}`,
            departure.revisedTime && departure.revisedTime !== departure.scheduledTime && `estimé ${departure.revisedTime}`,
            arrival.scheduledTime && `Arrivée prévue ${arrival.scheduledTime}`,
            arrival.revisedTime && arrival.revisedTime !== arrival.scheduledTime && `estimée ${arrival.revisedTime}`
        ].filter(Boolean).join(' · ');
        const airportNames = [departure.name, arrival.name].filter(Boolean).join(' → ');
        const operational = [
            departure.terminal && `Départ · terminal ${departure.terminal}`,
            departure.gate && `porte ${departure.gate}`,
            departure.checkInDesk && `comptoir ${departure.checkInDesk}`,
            arrival.terminal && `Arrivée · terminal ${arrival.terminal}`,
            arrival.gate && `porte ${arrival.gate}`,
            arrival.baggageBelt && `bagages ${arrival.baggageBelt}`
        ].filter(Boolean).join(' · ');
        const aircraft = [flight.aircraft, flight.aircraftRegistration].filter(Boolean).join(' · ');
        const qualityLabels = { Basic: 'Horaires programmés', Live: 'Informations en direct', Approximate: 'Estimation' };
        const quality = (flight.quality || []).map(value => qualityLabels[value] || value).join(' · ');
        return `<button type="button" class="flight-lookup-result" ${actionAttrs('selectFlightLookupResult', [index])}>
            <span class="flight-lookup-result-plane"><i class="fa-solid fa-plane" aria-hidden="true"></i></span>
            <span class="flight-lookup-result-copy"><strong>${esc(flight.number || '')} · ${esc(route)}</strong><small>${esc(details || 'Détails à vérifier')}</small>
                ${airportNames ? `<small>${esc(airportNames)}</small>` : ''}
                ${timeDetails ? `<small>${esc(timeDetails)}</small>` : ''}
                ${operational ? `<small>${esc(operational)}</small>` : ''}
                ${aircraft ? `<small>Appareil : ${esc(aircraft)}</small>` : ''}
                ${quality ? `<small>${esc(quality)}</small>` : ''}
            </span>
            <i class="fa-solid fa-arrow-right flight-lookup-result-arrow" aria-hidden="true"></i>
        </button>`;
    }).join('');
}

// Démo publique (décision 0002, accord de Mohamed du 17/12/2026) : « Rechercher le vol » n'appelle pas le relais
// de vols (pas de quota RapidAPI consommé, aucun vrai vol présenté dans la démo). On fabrique ici, sans réseau,
// un exemple FICTIF avec exactement les mêmes champs qu'une réponse du relais (mapFlight dans flight-api/src/index.js).
// Il passe donc par le même affichage (renderFlightLookupResults) et le même « Choisir » (selectFlightLookupResult).
// Tout y est marqué comme inventé : la compagnie, les villes et les aéroports.
const DEMO_FLIGHT_LOOKUP_LABEL = 'Exemple fictif (démo)';

function buildDemoFlightLookupResult(flightNumber) {
    // Un côté du trajet (départ ou arrivée), avec les mêmes champs que le relais ; les champs vides ne remplissent rien.
    const side = (code, city, name, terminal, time) => ({
        code, city, name, terminal, gate: '', checkInDesk: '', baggageBelt: '',
        time, scheduledTime: time, revisedTime: '', runwayTime: '', quality: []
    });
    return {
        number: flightNumber, // le numéro tapé, déjà nettoyé (majuscules, sans espace ni tiret)
        airline: 'Compagnie fictive (démo)',
        airlineCode: '',
        status: '', // aucun état inventé (« Programmé », « En vol »…)
        lastUpdatedUtc: '', // aucune fausse date de mise à jour
        callSign: '',
        codeshareStatus: '',
        aircraft: '',
        aircraftRegistration: '',
        departure: side('ZZA', 'Valombre (fictif)', 'Aéroport de Valombre (fictif)', '1', '09:40'),
        arrival: side('ZZB', 'Port-Lumière (fictif)', 'Aéroport de Port-Lumière (fictif)', '2', '13:15'),
        // Affiché dans le résultat, puis copié dans « Source des horaires » par « Choisir » :
        // la mention suit le vol jusque dans sa fiche, une fois enregistré.
        quality: [DEMO_FLIGHT_LOOKUP_LABEL]
    };
}

async function searchFlightByNumber() {
    const rawNumber = document.getElementById('vol-lookup-number')?.value || '';
    const flightNumber = rawNumber.toUpperCase().replace(/[\s-]+/g, '');
    const date = parsePickerDate(document.getElementById('vol-date')?.value);
    const endpoint = String(window.CAP_COMMUN_FLIGHT_API_URL || '').trim().replace(/\/$/, '');
    const button = document.getElementById('vol-flight-search');

    flightLookupResults = [];
    renderFlightLookupResults();
    if (!/^[A-Z0-9]{3,10}$/.test(flightNumber)) {
        setFlightLookupFeedback('Saisis un numéro de vol valide, par exemple AF1234.', 'error');
        return;
    }
    if (!date) {
        setFlightLookupFeedback('Choisis d’abord la date de départ du vol.', 'error');
        return;
    }
    if (DEMO_PREVIEW) {
        // Démo : aucun appel réseau (ni fetch, ni relais). L'exemple fictif est affiché comme un vrai résultat,
        // avec une mention visible (le message est écrit avec textContent, le résultat avec esc()).
        flightLookupResults = [buildDemoFlightLookupResult(flightNumber)];
        renderFlightLookupResults();
        const dateLabel = date.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
        setFlightLookupFeedback(`${DEMO_FLIGHT_LOOKUP_LABEL} — aucun vol réel n’est recherché. Trajet inventé pour le vol ${flightNumber} du ${dateLabel} : choisis-le pour voir comment le formulaire se remplit.`, 'demo');
        return;
    }
    if (!endpoint) {
        setFlightLookupFeedback('Le formulaire est prêt. Il reste à connecter le service sécurisé de recherche (clé API et URL du Worker).', 'setup');
        return;
    }

    if (button) { button.disabled = true; button.setAttribute('aria-busy', 'true'); }
    setFlightLookupFeedback('Recherche du vol en cours…', 'loading');
    try {
        const response = await fetch(`${endpoint}/api/flight-search`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ flightNumber, date: dateToPickerValue(date) })
        });
        const payload = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error([payload.error, payload.detail].filter(Boolean).join(' — ') || 'La recherche du vol a échoué. Réessaie dans un instant.');
        flightLookupResults = Array.isArray(payload.results) ? payload.results : [];
        if (!flightLookupResults.length) {
            setFlightLookupFeedback(payload.message || 'Aucun vol trouvé pour ce numéro et cette date. Vérifie les informations ou essaie avec le numéro de la compagnie opératrice.', 'empty');
            return;
        }
        renderFlightLookupResults();
        setFlightLookupFeedback(`${flightLookupResults.length} résultat${flightLookupResults.length > 1 ? 's' : ''}. Sélectionne le bon trajet pour préremplir le formulaire.`, 'success');
    } catch (error) {
        setFlightLookupFeedback(error.message || 'Connexion au service impossible. Tu peux toujours remplir les champs manuellement.', 'error');
    } finally {
        if (button) { button.disabled = false; button.removeAttribute('aria-busy'); }
    }
}

function selectFlightLookupResult(index) {
    const flight = flightLookupResults[index];
    if (!flight) return;
    const put = (id, value) => { if (value) document.getElementById(id).value = value; };
    const departure = flight.departure || {};
    const arrival = flight.arrival || {};

    put('vol-num-1', flight.number || document.getElementById('vol-lookup-number').value.toUpperCase().replace(/[\s-]+/g, ''));
    put('vol-compagnie', [flight.airline, flight.airlineCode && `(${flight.airlineCode})`].filter(Boolean).join(' '));
    put('vol-type', document.getElementById('vol-type').value || 'Aller');
    put('vol-dep', departure.code);
    put('vol-dep-city', departure.city);
    put('vol-dep-airport', departure.name);
    put('vol-dep-terminal', departure.terminal);
    put('vol-dep-gate', departure.gate);
    put('vol-dep-checkin', departure.checkInDesk);
    put('vol-dep-time', departure.time);
    put('vol-arr', arrival.code);
    put('vol-arr-city', arrival.city);
    put('vol-arr-airport', arrival.name);
    put('vol-arr-terminal', arrival.terminal);
    put('vol-arr-gate', arrival.gate);
    put('vol-arr-baggage', arrival.baggageBelt);
    put('vol-arr-time', arrival.time);
    put('vol-aircraft', flight.aircraft);
    put('vol-aircraft-registration', flight.aircraftRegistration);
    put('vol-status', flight.status);
    put('vol-status-updated', flight.lastUpdatedUtc ? new Date(flight.lastUpdatedUtc).toLocaleString('fr-FR') : '');
    put('vol-data-quality', (flight.quality || []).map(value => ({ Basic: 'Horaires programmés', Live: 'Informations en direct', Approximate: 'Estimations' }[value] || value)).join(' · '));
    syncPickerControls(document.getElementById('modal-vol'));
    clearFilledFieldErrors(document.getElementById('modal-vol'));
    setFlightLookupFeedback('Vol ajouté au formulaire. Vérifie les horaires et les aéroports avant de l’enregistrer.', 'success');
}

function saveVol() {
    if (!requireEditor()) return;
    const index = document.getElementById('vol-edit-index').value;
    const volData = {
        type: document.getElementById('vol-type').value,
        compagnie: document.getElementById('vol-compagnie').value,
        date: dateToBookingValue(document.getElementById('vol-date').value, index === '' ? '' : appData.vols?.[parseInt(index)]?.date),

        dep: document.getElementById('vol-dep').value,
        depCity: document.getElementById('vol-dep-city').value,
        depAirportName: document.getElementById('vol-dep-airport').value,
        depTerminal: document.getElementById('vol-dep-terminal').value,
        depGate: document.getElementById('vol-dep-gate').value,
        depCheckInDesk: document.getElementById('vol-dep-checkin').value,
        depTime: document.getElementById('vol-dep-time').value,
        num1: document.getElementById('vol-num-1').value,

        layoverCode: document.getElementById('vol-layover-code').value,
        layoverDuration: document.getElementById('vol-layover-duration').value,
        layoverArrTime: document.getElementById('vol-layover-arr-time').value,
        layoverDepTime: document.getElementById('vol-layover-dep-time').value,

        arr: document.getElementById('vol-arr').value,
        arrCity: document.getElementById('vol-arr-city').value,
        arrAirportName: document.getElementById('vol-arr-airport').value,
        arrTerminal: document.getElementById('vol-arr-terminal').value,
        arrGate: document.getElementById('vol-arr-gate').value,
        arrBaggageBelt: document.getElementById('vol-arr-baggage').value,
        arrTime: document.getElementById('vol-arr-time').value,
        num2: document.getElementById('vol-num-2').value,

        aircraft: document.getElementById('vol-aircraft').value,
        aircraftRegistration: document.getElementById('vol-aircraft-registration').value,
        flightStatus: document.getElementById('vol-status').value,
        flightLastUpdated: document.getElementById('vol-status-updated').value,
        flightQuality: document.getElementById('vol-data-quality').value,
        seats: document.getElementById('vol-seats').value,
        pnr: document.getElementById('vol-pnr').value,
        ticketLink: completeLink(document.getElementById('vol-ticket-link').value)
    };

    if (!volData.date || !volData.dep.trim() || !volData.arr.trim() || volData.ticketLink === null) {
        reportFieldErrors([
            [document.getElementById('vol-date'), volData.date ? '' : 'Indique la date du vol.'],
            [document.getElementById('vol-dep'), volData.dep.trim() ? '' : 'Indique le code de l’aéroport de départ, par exemple CDG.'],
            [document.getElementById('vol-arr'), volData.arr.trim() ? '' : 'Indique le code de l’aéroport d’arrivée, par exemple LIS.'],
            [document.getElementById('vol-ticket-link'), volData.ticketLink === null ? 'Lien non valide. Ex. : https://exemple.fr/billet' : '']
        ]);
        return;
    }

    // Identifiant du vol : il relie la photo ou le PDF du billet, gardés sur l'appareil.
    volData.id = (index !== "" && appData.vols[parseInt(index)]?.id) || newItemId();
    if (index !== "") {
        appData.vols[parseInt(index)] = volData;
    } else {
        appData.vols.push(volData);
    }

    saveToLocalStorage();
    renderVols();
    applyAppearancePreferences();
    void savePieceDraft('vols', volData.id);
    closeModal('modal-vol');
}

// --- ANALYSE AUTOMATIQUE D'UN EMAIL DE CONFIRMATION DE VOL ---
// Best-effort : extrait ce qu'elle reconnaît (aéroports, horaires,
// numéros de vol, terminaux, avion, escale, PNR, sièges) à partir du
// texte collé, et pré-remplit le formulaire. Ne devine jamais un champ
// qu'elle ne trouve pas — l'utilisateur reste maître de la relecture.
const FLIGHT_PASTE_MONTHS = {
    jan: 0, janv: 0, january: 0, janvier: 0,
    feb: 1, fev: 1, fevr: 1, february: 1, fevrier: 1,
    mar: 2, mars: 2, march: 2,
    apr: 3, avr: 3, april: 3, avril: 3,
    may: 4, mai: 4,
    jun: 5, juin: 5, june: 5,
    jul: 6, juil: 6, july: 6, juillet: 6,
    aug: 7, aout: 7, august: 7,
    sep: 8, sept: 8, september: 8, septembre: 8,
    oct: 9, october: 9, octobre: 9,
    nov: 10, november: 10, novembre: 10,
    dec: 11, dece: 11, december: 11, decembre: 11
};
const FLIGHT_PASTE_MONTH_DISPLAY = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
const FLIGHT_PASTE_AIRLINES = ['TAP Air Portugal', 'easyJet', 'Transavia', 'Vueling', 'Qatar Airways', 'Air France', 'ANA', 'JAL', 'Japan Airlines', 'Emirates', 'Turkish Airlines', 'Lufthansa', 'KLM', 'Singapore Airlines', 'Cathay Pacific', 'British Airways'];

function dedupeKeepOrder(arr) {
    return arr.filter((v, i) => arr.indexOf(v) === i);
}

function parseFlightPasteDates(text) {
    const found = [];
    const patterns = [
        /\b(\d{1,2})\s+([A-Za-zÀ-ÿ]{3,12})\.?\s+(\d{4})\b/g,
        /\b(\d{4})-(\d{2})-(\d{2})\b/g,
        /\b(\d{1,2})[/.](\d{1,2})[/.](\d{2,4})\b/g
    ];
    let m;
    while ((m = patterns[0].exec(text))) {
        const monthKey = stripAccents(m[2].toLowerCase());
        const monthIdx = FLIGHT_PASTE_MONTHS[monthKey];
        if (monthIdx !== undefined) found.push({ day: parseInt(m[1], 10), month: monthIdx, year: parseInt(m[3], 10) });
    }
    while ((m = patterns[1].exec(text))) {
        found.push({ day: parseInt(m[3], 10), month: parseInt(m[2], 10) - 1, year: parseInt(m[1], 10) });
    }
    while ((m = patterns[2].exec(text))) {
        const month = parseInt(m[2], 10) - 1;
        const year = parseInt(m[3], 10);
        if (month >= 0 && month <= 11) found.push({ day: parseInt(m[1], 10), month, year: year < 100 ? 2000 + year : year });
    }
    return found;
}

function parseVolPasteText() {
    const text = document.getElementById('vol-paste-text').value;
    const feedback = document.getElementById('vol-paste-feedback');
    if (!text.trim()) {
        feedback.textContent = "Colle d'abord le texte de ta confirmation de vol ci-dessus.";
        return;
    }

    const setIfFound = (id, value) => {
        if (value) document.getElementById(id).value = value;
    };
    const found = [];
    const missing = [];

    // Compagnie
    const airline = FLIGHT_PASTE_AIRLINES.find(a => text.toLowerCase().includes(a.toLowerCase()));
    if (airline) { setIfFound('vol-compagnie', airline); found.push('compagnie'); }

    // Numéros de vol (ex: QR040, QR 813)
    const flightNumbers = dedupeKeepOrder(
        [...text.matchAll(/\b([A-Z]{2})\s?(\d{2,4})\b/g)].map(m => m[1] + m[2])
    );
    if (flightNumbers[0]) { setIfFound('vol-num-1', flightNumbers[0]); found.push('n° de vol 1'); } else { missing.push('numéros de vol'); }

    // Aéroports : "Ville (XXX)" — l'ordre d'apparition donne dép → escale → arrivée
    const airportMatches = [...text.matchAll(/([A-Za-zÀ-ÿ][A-Za-zÀ-ÿ.\-'\s]{1,35}?)\s*\(([A-Z]{3})\)/g)];
    const seenCodes = [];
    const cityByCode = {};
    airportMatches.forEach(m => {
        const city = m[1].trim().replace(/\s{2,}/g, ' ');
        const code = m[2];
        if (!seenCodes.includes(code)) { seenCodes.push(code); cityByCode[code] = city; }
    });
    const hasLayover = seenCodes.length >= 3;
    if (seenCodes.length >= 2) {
        setIfFound('vol-dep', seenCodes[0]);
        setIfFound('vol-dep-city', cityByCode[seenCodes[0]]);
        const arrCode = seenCodes[seenCodes.length - 1];
        setIfFound('vol-arr', arrCode);
        setIfFound('vol-arr-city', cityByCode[arrCode]);
        found.push('aéroports');
        if (hasLayover) {
            setIfFound('vol-layover-code', seenCodes[1]);
            if (flightNumbers[1]) setIfFound('vol-num-2', flightNumbers[1]);
        }
    } else {
        missing.push('aéroports (codes à 3 lettres)');
    }

    // Horaires (HH:MM), dans l'ordre d'apparition dans le texte
    const times = [...text.matchAll(/\b([01]?\d|2[0-3]):([0-5]\d)\b/g)].map(m => `${m[1].padStart(2, '0')}:${m[2]}`);
    if (times.length) {
        setIfFound('vol-dep-time', times[0]);
        if (hasLayover && times.length >= 4) {
            setIfFound('vol-layover-arr-time', times[1]);
            setIfFound('vol-layover-dep-time', times[2]);
            setIfFound('vol-arr-time', times[3]);
        } else if (hasLayover && times.length === 3) {
            setIfFound('vol-layover-arr-time', times[1]);
            setIfFound('vol-arr-time', times[2]);
        } else if (times.length >= 2) {
            setIfFound('vol-arr-time', times[times.length - 1]);
        }
        found.push('horaires');
    } else {
        missing.push('horaires');
    }

    // Terminaux (pas de dédoublonnage : "Terminal 1" peut désigner deux
    // terminaux différents selon l'aéroport, dédoublonner fausserait l'ordre)
    const terminals = [...text.matchAll(/Terminal\s*([A-Za-z0-9]{1,3})/gi)].map(m => m[1].toUpperCase());
    if (terminals.length) {
        setIfFound('vol-dep-terminal', terminals[0]);
        if (terminals.length >= 2) setIfFound('vol-arr-terminal', terminals[terminals.length - 1]);
        found.push('terminaux');
    } else {
        missing.push('terminaux');
    }

    // Avion
    const aircraftMatches = dedupeKeepOrder(
        [...text.matchAll(/(Airbus\s*A\d{3}(?:-\d{2,3}[A-Z]{0,3})?|Boeing\s*7\d{2}(?:-\d{2,3}[A-Z]{0,3})?|Embraer\s*E?\d{3}|ATR\s*\d{2,3})/gi)].map(m => m[0].trim())
    );
    if (aircraftMatches.length) { setIfFound('vol-aircraft', aircraftMatches.join(' & ')); found.push('avion'); } else { missing.push('type d\'avion'); }

    // Durée d'escale (proche du mot "escale"/"layover"/"connection")
    const layoverDurationMatch = text.match(/(?:escale|layover|connect(?:ing|ion))[^\d]{0,20}(\d{1,2}\s?h(?:\s?\d{1,2}\s?m?)?)/i);
    if (hasLayover && layoverDurationMatch) { setIfFound('vol-layover-duration', layoverDurationMatch[1].replace(/\s+/g, ' ').trim()); found.push('durée escale'); } else if (hasLayover) { missing.push('durée escale'); }

    // PNR / référence de réservation
    const pnrMatch = text.match(/(?:PNR|Booking reference|R[ée]f[ée]rence(?:\s+de\s+r[ée]servation)?|Confirmation number|Record locator)[^A-Za-z0-9]{0,5}([A-Z0-9]{5,8})\b/i);
    if (pnrMatch) { setIfFound('vol-pnr', pnrMatch[1]); found.push('PNR'); } else { missing.push('PNR'); }

    // Sièges
    const seatsMatch = text.match(/(?:Si[eè]ges?|Seats?)\s*[:-]?\s*([0-9]{1,3}[A-Za-z](?:\s*,\s*[0-9]{1,3}[A-Za-z])*)/i);
    if (seatsMatch) { setIfFound('vol-seats', seatsMatch[1]); found.push('sièges'); } else { missing.push('sièges'); }

    // Date générale + suffixe (+1j) si l'arrivée est un autre jour que le départ
    const dates = parseFlightPasteDates(text);
    if (dates.length) {
        const d0 = dates[0];
        document.getElementById('vol-date').value = dateToBookingValue(`${d0.day} ${FLIGHT_PASTE_MONTH_DISPLAY[d0.month]} ${d0.year}`);
        syncDateText(document.getElementById('vol-date'));
        found.push('date');
        const dLast = dates[dates.length - 1];
        if (dLast && (dLast.day !== d0.day || dLast.month !== d0.month)) {
            const arrTimeInput = document.getElementById('vol-arr-time');
            if (arrTimeInput.value && !arrTimeInput.value.includes('+1j')) {
                arrTimeInput.value += ' (+1j)';
            }
        }
    } else {
        missing.push('date');
    }

    clearFilledFieldErrors(document.getElementById('modal-vol'));
    feedback.innerHTML = `Trouvé automatiquement : ${found.length ? esc(found.join(', ')) : 'rien'}.` +
        (missing.length ? `<br>À vérifier ou compléter à la main : ${esc(missing.join(', '))}.` : '<br>Relis quand même les champs avant d\'enregistrer.');
}

// Import d'une réservation en collant l'e-mail de confirmation (lot 5, demande de Mohamed du 22/12/2026) : le texte
// est lu sur l'appareil (js/import-reservation.js) ; le formulaire du vol, du trajet ou de la réservation s'ouvre
// prérempli, et rien n'est enregistré avant « Enregistrer ». Le texte collé est effacé dès qu'il a servi.
const IMPORT_FORMS = {
    vol: { tab: 'infos', notebook: 'vols', modal: 'modal-vol', open: () => openAddVolModal(), fields: {
        compagnie: 'vol-compagnie', num1: 'vol-num-1', dep: 'vol-dep', depCity: 'vol-dep-city', arr: 'vol-arr', arrCity: 'vol-arr-city',
        depTime: 'vol-dep-time', arrTime: 'vol-arr-time', depTerminal: 'vol-dep-terminal', arrTerminal: 'vol-arr-terminal', layoverCode: 'vol-layover-code',
        num2: 'vol-num-2', layoverArrTime: 'vol-layover-arr-time', layoverDepTime: 'vol-layover-dep-time', seats: 'vol-seats', pnr: 'vol-pnr', date: 'vol-date' } },
    train: { tab: 'infos', notebook: 'vols', modal: 'modal-transport', open: () => openAddTransportModal(), fields: {
        type: 'transport-type', train: 'transport-nom', date: 'transport-date', depStation: 'transport-dep-gare', depTime: 'transport-dep-heure',
        depPlatform: 'transport-dep-voie', arrStation: 'transport-arr-gare', arrTime: 'transport-arr-heure', seat: 'transport-siege', notes: 'transport-notes' } },
    hebergement: { tab: 'infos', notebook: 'reservations', modal: 'modal-billet', open: () => openAddBilletModal(), fields: {
        nom: 'billet-nom', lieu: 'billet-lieu', date: 'billet-date', heure: 'billet-heure', statut: 'billet-statut', reference: 'billet-reference', notes: 'billet-notes' } }
};
IMPORT_FORMS.billet = IMPORT_FORMS.hebergement;

function openImportReservation() {
    document.getElementById('import-texte').value = '';
    document.getElementById('import-result').textContent = '';
    document.getElementById('import-type-group').hidden = true;
    document.getElementById('import-type').value = '';
    document.getElementById('import-open').disabled = true;
    openModal('modal-import');
}

// Un billet d'un autre voyage (ou d'une autre année) se voit avant d'être enregistré.
function importDateWarning(lecture, show) {
    const alerte = alerteDate(lecture.jour, appData.tripStart, appData.tripEnd);
    return alerte ? show(alerte) : '';
}

function renderImportResult(lecture) {
    const result = document.getElementById('import-result');
    const typeGroup = document.getElementById('import-type-group');
    typeGroup.hidden = false;
    document.getElementById('import-type').value = lecture.type || '';
    document.getElementById('import-open').disabled = !lecture.type;
    if (!lecture.type) {
        result.dataset.state = 'none';
        result.textContent = 'Je n’ai reconnu ni vol, ni train, ni hébergement, ni billet. Choisis le type ci-dessous pour essayer quand même, ou remplis le formulaire à la main.';
        return;
    }
    result.dataset.state = 'found';
    result.innerHTML = `<strong>${esc(IMPORT_TYPES[lecture.type])}${lecture.resume ? ` : ${esc(lecture.resume)}` : ''}</strong>`
        + `<span>Trouvé : ${lecture.trouves.length ? esc(lecture.trouves.join(', ')) : 'presque rien'}.</span>`
        + (lecture.aVerifier.length ? `<span>À compléter : ${esc(lecture.aVerifier.join(', '))}.</span>` : '')
        + importDateWarning(lecture, alerte => `<span class="import-warning">${esc(alerte)}</span>`)
        + '<span>Le formulaire s’ouvre prérempli : relis-le avant d’enregistrer.</span>';
}

function lireEmailReservation() {
    const texte = document.getElementById('import-texte').value;
    if (!texte.trim()) {
        const result = document.getElementById('import-result');
        result.dataset.state = 'none';
        result.textContent = 'Colle d’abord le texte de l’e-mail de confirmation.';
        document.getElementById('import-texte').focus();
        return;
    }
    renderImportResult(lireConfirmation(texte));
}

function choisirTypeImport(type) {
    const texte = document.getElementById('import-texte').value;
    if (!type) { document.getElementById('import-open').disabled = true; return; }
    renderImportResult(lireConfirmation(texte, type));
}

function ouvrirImportReservation() {
    const type = document.getElementById('import-type').value;
    const form = IMPORT_FORMS[type];
    if (!form) return;
    const lecture = lireConfirmation(document.getElementById('import-texte').value, type);
    document.getElementById('import-texte').value = '';
    replaceModal('modal-import', () => {
        switchDashboardTab(form.tab);
        switchNotebookTab(form.notebook);
        form.open();
        const modal = document.getElementById(form.modal);
        for (const [key, id] of Object.entries(form.fields)) {
            const input = document.getElementById(id);
            if (input && lecture.champs[key]) input.value = lecture.champs[key];
        }
        // L'année lue dans l'e-mail est gardée quand la date courte serait relue dans une autre année.
        if (lecture.jour && form.fields.date) document.getElementById(form.fields.date).value = dateToBookingValue(lecture.jour);
        syncPickerControls(modal);
        clearFilledFieldErrors(modal);
        showImportNote(modal, lecture);
    });
}

// Rappel en haut du formulaire prérempli ; retiré à la prochaine ouverture du formulaire.
function showImportNote(modal, lecture) {
    hideImportNote(modal);
    const note = document.createElement('p');
    note.className = 'import-note';
    note.setAttribute('role', 'status');
    note.textContent = `Prérempli depuis l’e-mail${lecture.aVerifier.length ? ` (à compléter : ${lecture.aVerifier.join(', ')})` : ''}. ${importDateWarning(lecture, alerte => `${alerte} `)}Relis avant d’enregistrer.`;
    modal.querySelector('h3')?.after(note);
}

function hideImportNote(modal) {
    modal?.querySelectorAll('.import-note').forEach(note => note.remove());
}

// Les cartes ouvertes sont rangées par position : sans ce calcul, supprimer un vol ouvrait la carte suivante. « Annuler »
// remet aussi les cartes comme avant.
function openCardsAfterDelete(expanded, index, count) {
    const before = { ...expanded };
    const after = {};
    Object.entries(before).forEach(([key, open]) => {
        const position = Number(key);
        if (position !== index) after[position > index ? position - 1 : position] = open;
    });
    return length => {
        Object.keys(expanded).forEach(key => delete expanded[key]);
        Object.assign(expanded, length < count ? after : before);
    };
}

function deleteVol(index) {
    if (!requireEditor()) return;
    const vol = appData.vols?.[index];
    if (!vol) return;
    const syncOpenCards = openCardsAfterDelete(expandedVols, index, appData.vols.length);
    deleteWithUndo(`Supprimé : vol ${vol.num1 || [vol.dep, vol.arr].filter(Boolean).join(' → ')}`.trim(), ['vols'], () => appData.vols.splice(index, 1), () => {
        syncOpenCards(appData.vols.length);
        renderVols();
        applyAppearancePreferences();
    });
}

function renderVols() {
    const list = document.getElementById('vols-list');
    list.innerHTML = '';
    if (!appData.vols.length) {
        list.innerHTML = `<p>Aucun vol enregistré. Ajoute les trajets réservés pour les retrouver facilement.</p>`;
        return;
    }
    let html = '';
    appData.vols.forEach((vol, index) => {
        const isExpanded = !!expandedVols[index];
        html += `
                <div class="card clickable flight-card${isExpanded ? ' is-expanded' : ''}" data-vol-index="${index}" ${actionAttrs('toggleVolExpand', [index])}>
                <div class="card-header-row">
                    <div class="card-title-group">
                        <div class="card-icon"><i class="fa-solid fa-plane"></i></div>
                        <div>
                            ${travelCardToggleHtml('toggleVolExpand', index, `vol-details-${index}`, isExpanded, [vol.type, vol.compagnie].map(part => String(part || '').trim()).filter(Boolean).join(' — ') || 'Vol', vol.depCity || vol.dep, vol.arrCity || vol.arr)}
                            <div class="card-subtitle">${esc([vol.num1, vol.num2].filter(Boolean).join(' & '))} ${pieceMarkHtml('vols', vol.id)}</div>
                        </div>
                    </div>
                    ${dateBadgeHtml(vol.date)}
                </div>
                <div class="flight-route">
                    <div class="flight-airport">
                        <div class="airport-code">${esc(vol.dep)}</div>
                        <div class="airport-city">${esc(vol.depCity)}</div>
                    </div>
                    <div class="flight-line-container">
                        <div class="flight-line"></div>
                        <i class="fa-solid fa-plane flight-icon-center"></i>
                    </div>
                    <div class="flight-airport right">
                        <div class="airport-code">${esc(vol.arr)}</div>
                        <div class="airport-city">${esc(vol.arrCity)}</div>
                    </div>
                </div>
                ${travelNoteHtml(flightTimes(vol))}
                <div class="travel-card-details" id="vol-details-${index}" style="display: ${isExpanded ? 'block' : 'none'}; margin-top: 16px; padding-top: 14px; border-top: 1.5px dashed var(--ep-line-strong);">
                    ${isExpanded ? buildVolDetailHtml(vol, index) : ''}
                </div>
                <div style="text-align: center; margin-top: 8px; color: #ccc;">
                    <i class="fa-solid fa-chevron-down travel-card-chevron"></i>
                </div>
            </div>
        `;
    });
    list.innerHTML = html;
}

// --- TRANSPORTS ---
const transportIcons = {
    "Train": "fa-train",
    "Shinkansen": "fa-train",
    "Limited Express": "fa-train-subway",
    "Train Local": "fa-train-subway",
    "Métro": "fa-train-subway",
    "Bus": "fa-bus",
    "Voiture": "fa-car",
    "Bateau": "fa-ship",
    "Autre": "fa-route"
};

let expandedTransports = {};

function toggleTransportExpand(index) {
    expandedTransports[index] = !expandedTransports[index];
    const card = document.querySelector(`#transports-list [data-transport-index="${index}"]`);
    const details = card?.querySelector('.travel-card-details');
    if (!card || !details) return;
    details.style.display = expandedTransports[index] ? 'block' : 'none';
    details.innerHTML = expandedTransports[index] ? buildTransportDetailHtml(appData.transports[index], index) : '';
    details.classList.toggle('is-expanded', expandedTransports[index]);
    card.classList.toggle('is-expanded', expandedTransports[index]);
    card.querySelector('.travel-card-toggle')?.setAttribute('aria-expanded', String(expandedTransports[index]));
    const chevron = card.querySelector('.travel-card-chevron');
    if (chevron) chevron.className = 'fa-solid fa-chevron-down travel-card-chevron';
}

function buildTransportDetailHtml(t, index) {
    const times = transportTimes(t);
    const depVoieHtml = t.depPlatform ? `<div class="flight-meta-pill"><span>Voie de départ</span><span>${esc(t.depPlatform)}</span></div>` : '';
    const arrVoieHtml = t.arrPlatform ? `<div class="flight-meta-pill"><span>Voie d'arrivée</span><span>${esc(t.arrPlatform)}</span></div>` : '';
    const seatHtml = t.seat ? `<div class="flight-meta-pill"><span>Siège / Voiture</span><span>${esc(t.seat)}</span></div>` : '';
    const notesHtml = t.notes ? `<div class="flight-meta-pill"><span>Notes</span><span>${esc(t.notes)}</span></div>` : '';

    return `
        <div class="flight-detail-segment">
            <div class="segment-dot"></div>
            <div class="segment-head">
                <span>${esc(t.depStation)}</span>
                ${travelClockHtml(t.depTime, times)}
            </div>
        </div>
        <div class="flight-detail-segment">
            <div class="segment-dot"></div>
            <div class="segment-head">
                <span>${esc(t.arrStation)}</span>
                ${travelClockHtml(t.arrTime, times, times?.when)}
            </div>
        </div>
        ${travelTimePillsHtml(times)}
        ${depVoieHtml}
        ${arrVoieHtml}
        ${seatHtml}
        ${notesHtml}
        ${piecesHtml('transports', t.id)}
        <div style="text-align:right; margin-top: 10px;">
            <button ${actionAttrs('openEditTransportModal', [index])} class="edit-action" aria-label="Modifier ce transport" title="Modifier ce transport">
                <i class="fa-solid fa-pen-to-square" aria-hidden="true"></i>
            </button>
        </div>
    `;
}

function renderTransports() {
    const list = document.getElementById('transports-list');
    if (!list) return;
    list.innerHTML = '';

    if (!appData.transports || appData.transports.length === 0) {
        list.innerHTML = `<p>Aucun trajet pour le moment.</p>`;
        return;
    }

    let html = '';
    appData.transports.forEach((t, index) => {
        const icon = transportIcons[t.type] || 'fa-train';
        const isExpanded = !!expandedTransports[index];
        html += `
                <div class="card clickable transport-card${isExpanded ? ' is-expanded' : ''}" data-transport-index="${index}" ${actionAttrs('toggleTransportExpand', [index])}>
                <div class="card-header-row">
                    <div class="card-title-group">
                        <div class="card-icon"><i class="fa-solid ${icon}"></i></div>
                        <div>
                            ${travelCardToggleHtml('toggleTransportExpand', index, `transport-details-${index}`, isExpanded, t.train || t.type || '', t.depStation, t.arrStation)}
                            <div class="card-subtitle">${t.train && t.type ? esc(t.type) : ''} ${pieceMarkHtml('transports', t.id)}</div>
                        </div>
                    </div>
                    ${dateBadgeHtml(t.date)}
                </div>
                <div class="flight-route">
                    <div class="flight-airport">
                        <div class="airport-code is-name">${esc(t.depStation)}</div>
                        <div class="airport-city">${esc(t.depTime || '')}</div>
                    </div>
                    <div class="flight-line-container">
                        <div class="flight-line"></div>
                        <i class="fa-solid ${icon} flight-icon-center"></i>
                    </div>
                    <div class="flight-airport right">
                        <div class="airport-code is-name">${esc(t.arrStation)}</div>
                        <div class="airport-city">${esc(t.arrTime || '')}</div>
                    </div>
                </div>
                ${travelNoteHtml(transportTimes(t))}
                <div class="travel-card-details" id="transport-details-${index}" style="display: ${isExpanded ? 'block' : 'none'}; margin-top: 16px; padding-top: 14px; border-top: 1.5px dashed var(--ep-line-strong);">
                    ${isExpanded ? buildTransportDetailHtml(t, index) : ''}
                </div>
                <div style="text-align: center; margin-top: 8px; color: #ccc;">
                    <i class="fa-solid fa-chevron-down travel-card-chevron"></i>
                </div>
            </div>
        `;
    });
    list.innerHTML = html;
}

function openAddTransportModal() {
    hideImportNote(document.getElementById('modal-transport'));
    document.getElementById('transport-modal-title').innerText = "Ajouter un trajet";
    document.getElementById('transport-edit-id').value = "";
    setEditModalDeleteVisible('transports', false);
    document.getElementById('transport-type').value = "Train";
    document.getElementById('transport-nom').value = "";
    document.getElementById('transport-date').value = "";
    document.getElementById('transport-dep-gare').value = usualDeparture();
    document.getElementById('transport-dep-heure').value = "";
    document.getElementById('transport-dep-voie').value = "";
    document.getElementById('transport-arr-gare').value = "";
    document.getElementById('transport-arr-heure').value = "";
    document.getElementById('transport-arr-voie').value = "";
    document.getElementById('transport-siege').value = "";
    document.getElementById('transport-notes').value = "";
    openModal('modal-transport');
}

function openEditTransportModal(index) {
    hideImportNote(document.getElementById('modal-transport'));
    const t = appData.transports[index];
    if (!t) return;
    document.getElementById('transport-modal-title').innerText = "Modifier le trajet";
    document.getElementById('transport-edit-id').value = index;
    setEditModalDeleteVisible('transports', true, t);
    document.getElementById('transport-type').value = t.type || "Train";
    document.getElementById('transport-nom').value = t.train || "";
    document.getElementById('transport-date').value = t.date || "";
    document.getElementById('transport-dep-gare').value = t.depStation || "";
    document.getElementById('transport-dep-heure').value = t.depTime || "";
    document.getElementById('transport-dep-voie').value = t.depPlatform || "";
    document.getElementById('transport-arr-gare').value = t.arrStation || "";
    document.getElementById('transport-arr-heure').value = t.arrTime || "";
    document.getElementById('transport-arr-voie').value = t.arrPlatform || "";
    document.getElementById('transport-siege').value = t.seat || "";
    document.getElementById('transport-notes').value = t.notes || "";
    openModal('modal-transport');
}

function saveTransport() {
    if (!requireEditor()) return;
    const editIndex = document.getElementById('transport-edit-id').value;
    const type = document.getElementById('transport-type').value;
    const train = document.getElementById('transport-nom').value.trim();
    const date = dateToBookingValue(document.getElementById('transport-date').value, editIndex === '' ? '' : appData.transports?.[parseInt(editIndex)]?.date);
    const depStation = document.getElementById('transport-dep-gare').value.trim();
    const depTime = document.getElementById('transport-dep-heure').value.trim();
    const depPlatform = document.getElementById('transport-dep-voie').value.trim();
    const arrStation = document.getElementById('transport-arr-gare').value.trim();
    const arrTime = document.getElementById('transport-arr-heure').value.trim();
    const arrPlatform = document.getElementById('transport-arr-voie').value.trim();
    const seat = document.getElementById('transport-siege').value.trim();
    const notes = document.getElementById('transport-notes').value.trim();

    if (!date || !depStation || !arrStation) {
        reportFieldErrors([
            [document.getElementById('transport-date'), date ? '' : 'Indique la date du trajet.'],
            [document.getElementById('transport-dep-gare'), depStation ? '' : 'Indique le lieu de départ.'],
            [document.getElementById('transport-arr-gare'), arrStation ? '' : 'Indique le lieu d’arrivée.']
        ]);
        return;
    }

    if (!appData.transports) appData.transports = [];

    const id = (editIndex !== "" && appData.transports[parseInt(editIndex)]?.id) || newItemId();
    if (editIndex !== "") {
        const i = parseInt(editIndex);
        appData.transports[i] = { ...appData.transports[i], id, type, train, date, depStation, depTime, depPlatform, arrStation, arrTime, arrPlatform, seat, notes };
    } else {
        appData.transports.push({ id, type, train, date, depStation, depTime, depPlatform, arrStation, arrTime, arrPlatform, seat, notes });
    }

    saveToLocalStorage();
    renderTransports();
    void savePieceDraft('transports', id);
    closeModal('modal-transport');
}

function deleteTransport(index) {
    if (!requireEditor()) return;
    const transport = appData.transports?.[index];
    if (!transport) return;
    const syncOpenCards = openCardsAfterDelete(expandedTransports, index, appData.transports.length);
    deleteWithUndo(`Supprimé : trajet ${[transport.depStation, transport.arrStation].filter(Boolean).join(' → ')}`.trim(), ['transports'], () => appData.transports.splice(index, 1), () => {
        syncOpenCards(appData.transports.length);
        renderTransports();
    });
}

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

let selectedItineraryProgrammeId = null;
const selectedItineraryDayByProgramme = {};
const selectedItineraryRouteModeByDay = {};
let itineraryInitialFocusSet = false;

function sortedItineraryDays(prog) {
    return (prog.jours || []).slice().sort((a, b) => {
        const da = resolveTripDate(a);
        const db = resolveTripDate(b);
        if (da && db) return da - db;
        if (da) return -1;
        if (db) return 1;
        return a.localeCompare(b);
    });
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

// --- PAYS DU VOYAGE (js/pays.js) ---
// Reconnus dans les étapes tant que la personne n'a rien choisi ; rien n'est enregistré avant « Enregistrer ».
const shownCountries = () => tripCountries(appData.pays, (appData.programme || []).map(stage => stage.ville));

function renderCountries() {
    const list = document.getElementById('countries-list');
    if (!list) return;
    const codes = shownCountries();
    const opened = new Set([...list.querySelectorAll('details[open]')].map(item => item.dataset.country));
    const now = new Date();
    const start = parsePickerDate(appData.tripStart);
    const at = start && start > now ? start : now;
    // Numéro à toucher seulement pendant le voyage : composé d'ailleurs, il appellerait un autre service.
    const canCall = reviewNow() === 'during';
    const number = value => (canCall ? `<a href="tel:${esc(value)}">${esc(value)}</a>` : `<strong>${esc(value)}</strong>`);
    const base = appData.budgetCurrency || 'EUR';
    const checked = new Date(`${CHECKED}T00:00:00`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
    list.innerHTML = codes.map(code => {
        const country = COUNTRIES[code];
        const times = countryTimes(code, now, at, -at.getTimezoneOffset());
        const rate = country.currency === base ? null : convertCurrency(1, base, country.currency);
        const currencyName = new Intl.DisplayNames('fr', { type: 'currency' }).of(country.currency);
        const row = (icon, label, content) => `<div class="country-row"><dt><i class="fa-solid ${icon}" aria-hidden="true"></i> ${label}</dt><dd>${content}</dd></div>`;
        return `
        <details class="notebook-row country-row-item" data-country="${code}"${opened.has(code) || codes.length === 1 ? ' open' : ''}>
            <summary>
                <span class="notebook-row-icon is-blue" aria-hidden="true"><i class="fa-solid fa-earth-europe"></i></span>
                <span class="notebook-row-copy"><strong>${esc(country.name)}</strong><small>Urgences : ${esc([...new Set(country.emergency.map(([, value]) => value))].join(' · '))}</small></span>
                <i class="fa-solid fa-chevron-down notebook-row-chevron" aria-hidden="true"></i>
            </summary>
            <dl class="country-details">
                ${row('fa-phone', 'Urgences', `<ul class="country-emergency">${country.emergency.map(([label, value]) => `<li><span>${esc(label)}</span>${number(value)}</li>`).join('')}</ul>${country.note ? `<div class="country-note">${esc(country.note)}</div>` : ''}`)}
                ${row('fa-clock', 'Heure', `<ul class="country-times">${times.map(({ place, clock, offset }) => `<li>${place ? `<span>${esc(place)}</span>` : ''}<strong>${esc(clock)}</strong> <small>${esc(offset)}</small></li>`).join('')}</ul><div class="country-note">Par rapport à l’heure de cet appareil${at === now ? '' : ', au départ du voyage'}.</div>`)}
                ${row('fa-plug', 'Prises', esc(plugText(country)))}
                ${row('fa-coins', 'Monnaie', `${esc(currencyName.charAt(0).toLocaleUpperCase('fr-FR') + currencyName.slice(1))} (${esc(country.currency)})${Number.isFinite(rate) && rate > 0 ? `<div class="country-note">${esc(`${formatCurrency(1, base)} ≈ ${formatCurrency(rate, country.currency)}`)}</div>` : ''}`)}
                ${row('fa-hand-holding-dollar', 'Pourboire', esc(country.tip ? country.tip[0] : 'Pas de source officielle trouvée : demande sur place.'))}
            </dl>
            <div class="country-sources">${isOutdated(now) ? '<b>Vérifié il y a plus d’un an : contrôle ces informations avant de partir.</b> ' : ''}Vérifié le ${esc(checked)}. Sources : ${countrySources(country).map(([label, url]) => `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(label)}</a>`).join(', ')}. Prises : Wikipédia et WorldStandards.</div>
        </details>`;
    }).join('') || '<div class="documents-empty">Numéros d’urgence, heure locale, prises et monnaie : choisis le pays de ton voyage.</div>';
    document.getElementById('countries-open').innerHTML = `<i class="fa-solid fa-earth-europe" aria-hidden="true"></i> ${codes.length ? 'Changer les pays' : 'Choisir un pays'}`;
}

function openCountryChoice() {
    if (!requireEditor()) return;
    const codes = shownCountries();
    document.getElementById('countries-choice').innerHTML = countryNames().map(({ code, name }) => `<label class="book-option"><input type="checkbox" value="${code}"${codes.includes(code) ? ' checked' : ''}><span>${esc(name)}</span></label>`).join('');
    openModal('modal-countries');
}

function saveCountryChoice() {
    if (!requireEditor()) return;
    const chosen = [...document.querySelectorAll('#countries-choice input')].filter(box => box.checked).map(box => box.value);
    const before = shownCountries();
    // L'ordre du voyage est gardé ; les nouveaux viennent après.
    appData.pays = [...before.filter(code => chosen.includes(code)), ...chosen.filter(code => !before.includes(code))];
    saveToLocalStorage();
    renderCountries();
    closeModal('modal-countries');
}

// --- BILAN DU VOYAGE ET SOUVENIRS (js/bilan.js) ---
// Ouvert depuis l'accueil dès le premier jour. Les remboursements viennent de updateBudgetUI : mêmes chiffres que Budget.
const reviewIso = value => dateToPickerValue(parsePickerDate(value));
const reviewNow = () => reviewMoment(reviewIso(appData.tripStart), reviewIso(appData.tripEnd), dateToPickerValue(new Date()));

let memoryReturnTimer = null; // retour à la journée après l'enregistrement d'un souvenir

function renderReviewCard() {
    const card = document.getElementById('trip-review-card');
    if (!card) return;
    const moment = reviewNow();
    card.hidden = !moment;
    document.getElementById('trip-review-title').textContent = moment === 'after' ? 'Ton voyage est terminé' : 'Garde un souvenir';
    document.getElementById('trip-review-copy').textContent = moment === 'after' ? 'Qui doit quoi, et un souvenir pour chaque journée.' : 'Écris un mot sur ta journée, pendant que c’est frais.';
    document.getElementById('trip-review-open').textContent = moment === 'after' ? 'Voir le bilan' : 'Mes souvenirs';
}

function openTripReview() {
    switchTab('bilan');
    if (reviewNow() !== 'during') return;
    // Pendant le voyage, « Mes souvenirs » mène aux souvenirs, pas aux dépenses. Après la mise en place de la page.
    requestAnimationFrame(() => requestAnimationFrame(() => document.querySelector('.review-memories')?.scrollIntoView({ block: 'start', behavior: 'auto' })));
}

function setReviewStatus(text) {
    document.getElementById('review-status').textContent = text;
}

function reviewDaysOfTrip() {
    return reviewDays(appData, reviewIso, timeSortKey);
}

function renderTripReview() {
    const days = reviewDaysOfTrip();
    const [start, end] = [reviewIso(appData.tripStart), reviewIso(appData.tripEnd)];
    const isInside = iso => !start || !end || (iso >= start && iso <= end);
    document.getElementById('review-intro').textContent = [appData.tripTitle || 'Mon séjour', reviewNow() === 'during' ? 'voyage en cours, le bilan change encore' : ''].filter(Boolean).join(' · ');
    document.getElementById('review-facts').innerHTML = reviewFacts(appData, days, isInside).map(({ count, label }) => `<li><strong>${count}</strong><span>${esc(label)}</span></li>`).join('');
    renderReviewMoney(days.filter(day => isInside(day.iso)).length);
    document.getElementById('review-days').innerHTML = days.map(day => `
        <li class="review-day" data-review-day="${esc(day.iso)}">
            <h3>${esc(itineraryFullDate(day.iso))}${day.cities.length ? ` <span>${esc(day.cities.join(', '))}</span>` : ''}</h3>
            ${day.activities.length ? `<div class="review-activities">${esc(activitiesLine(day.activities))}</div>` : ''}
            ${day.memories.map(memory => `<div class="review-memory"><div class="review-memory-text">${esc(memory.texte)}</div>${piecesHtml('souvenirs', memory.id)}
                <button type="button" class="review-memory-edit" ${actionAttrs('openMemory', [day.iso, memory.id])} aria-label="${esc(`Modifier le souvenir : ${memory.texte.slice(0, 40)}`)}"><i class="fa-solid fa-pen" aria-hidden="true"></i></button></div>`).join('')}
            <button type="button" class="ep-btn-tonal review-add" ${actionAttrs('openMemory', [day.iso])} aria-haspopup="dialog" aria-label="${esc(`Ajouter un souvenir, ${itineraryFullDate(day.iso)}`)}"><i class="fa-solid fa-plus" aria-hidden="true"></i> Souvenir</button>
        </li>`).join('') || '<li class="documents-empty">Ajoute les dates du séjour pour écrire un souvenir par journée.</li>';
}

function renderReviewMoney(dayCount) {
    const card = document.getElementById('review-money');
    const split = document.getElementById('review-split');
    const expenses = appData.budget || [];
    const toBudget = label => `<button type="button" class="ep-btn-tonal" ${actionAttrs('switchDashboardTab', ['budget'])}>${esc(label)}</button>`;
    split.hidden = !expenses.length;
    if (!expenses.length || !budgetResult) {
        card.innerHTML = `<h2>Dépenses</h2><div class="review-note">Aucune dépense notée pour ce voyage.</div>${toBudget('Ajouter une dépense')}`;
        return;
    }
    const { total, baseCurrency, totalsByCategory, settlements, unconvertedCurrencies, unconvertedSplit } = budgetResult;
    const money = value => formatCurrency(value, baseCurrency);
    const people = [...new Set(appData.budgetPeople || [])];
    // Total partiel : une moyenne serait fausse.
    const averages = unconvertedCurrencies.length ? '' : [dayCount > 1 && total > 0 && `${money(total / dayCount)} par jour`, people.length > 1 && total > 0 && `${money(total / people.length)} par personne en moyenne`].filter(Boolean).join(' · ');
    card.innerHTML = `<h2>Dépenses</h2><div class="review-total">${esc(money(total))}</div>${averages ? `<div class="review-note">${esc(averages)}</div>` : ''}
        <ul class="review-categories">${budgetBreakdownRows(totalsByCategory, total).slice(0, 4).map(row => `<li><span class="budget-breakdown-dot" style="background:${row.color}" aria-hidden="true"></span><span>${esc(row.category)}</span><strong>${esc(money(row.value))}</strong></li>`).join('')}</ul>
        ${unconvertedCurrencies.length ? `<div class="review-note is-warning">Total partiel : ${esc(describeUnconvertedExpenses(unconvertedCurrencies, 'comptée'))}.</div>` : ''}${toBudget('Voir le budget')}`;

    const unpaid = unpaidNote(expenses.filter(expense => !expense.paid).length);
    const isPartial = unconvertedSplit.currencies.length > 0;
    const isForeign = expenses.some(expense => (expense.currency || 'EUR') !== baseCurrency);
    const result = people.length < 2 ? '<div class="review-note">Ajoute les participants dans Budget pour savoir qui doit quoi.</div>'
        : isPartial ? `<div class="review-note is-warning">Remboursements à recalculer : ${esc(describeUnconvertedExpenses(unconvertedSplit.currencies, 'convertie', 'payée'))}.</div>`
            : settlements.length ? `<ul class="review-debts">${settlements.map(({ from, to, amount }) => `<li><span><b>${esc(from)}</b> doit à <b>${esc(to)}</b></span><strong>${esc(money(amount))}</strong></li>`).join('')}</ul>`
                : expenses.some(expense => expense.paid) ? '<div class="review-note">Les comptes sont équilibrés : personne ne doit rien.</div>' : '';
    split.innerHTML = `<h2>Qui doit quoi</h2>${result}${unpaid ? `<div class="review-note">${esc(unpaid)}</div>` : ''}
        ${isForeign && settlements.length && !isPartial ? '<div class="review-note">Calculé avec les taux de change du moment : les montants peuvent bouger un peu.</div>' : ''}
        <div class="review-export">${settlements.length && !isPartial ? `<button type="button" class="ep-btn-tonal" data-action="shareSettlements"><i class="fa-solid fa-share-nodes" aria-hidden="true"></i> Envoyer aux autres</button>` : ''}
            <button type="button" class="ep-btn-tonal" ${actionAttrs('createBudgetReport', ['review-export-status'])}><i class="fa-solid fa-file-pdf" aria-hidden="true"></i> Bilan en PDF</button>
            <button type="button" class="ep-btn-tonal" ${actionAttrs('exportBudgetCsv', ['review-export-status'])}><i class="fa-solid fa-file-csv" aria-hidden="true"></i> Bilan en CSV</button>
            <span class="review-note" id="review-export-status" role="status" aria-live="polite"></span></div>`;
}

async function shareSettlements() {
    if (!budgetResult?.settlements.length) return;
    const { total, settlements, baseCurrency } = budgetResult;
    const text = settlementText(appData.tripTitle, total, settlements, value => formatCurrency(value, baseCurrency));
    try {
        if (typeof navigator.share === 'function') {
            await navigator.share({ title: appData.tripTitle || 'Bilan du voyage', text });
            setReviewStatus('Le bilan a été partagé.');
            return;
        }
        await navigator.clipboard.writeText(text);
        setReviewStatus('Le bilan est copié : colle-le dans un message.');
    } catch (error) {
        if (error?.name !== 'AbortError') setReviewStatus('Le partage a échoué. Réessaie.');
    }
}

function openMemory(iso, id = null) {
    if (!requireEditor()) return;
    const memory = id === null ? null : (appData.souvenirs || []).find(item => item.id === id);
    if (id !== null && !memory) return;
    window.clearTimeout(memoryReturnTimer);
    document.getElementById('memory-title').textContent = memory ? 'Modifier le souvenir' : 'Un souvenir';
    document.getElementById('memory-day').textContent = itineraryFullDate(iso);
    document.getElementById('memory-date').value = iso;
    document.getElementById('memory-edit-id').value = memory?.id ?? '';
    const text = document.getElementById('memory-text');
    text.value = memory?.texte || '';
    clearFieldError(text);
    setEditModalDeleteVisible('souvenirs', Boolean(memory));
    openModal('modal-memory');
}

function saveMemory() {
    if (!requireEditor()) return;
    const input = document.getElementById('memory-text');
    const texte = input.value.trim();
    if (reportFieldErrors([[input, texte ? '' : 'Écris quelques mots.']])) return;
    const editId = document.getElementById('memory-edit-id').value;
    const memories = Array.isArray(appData.souvenirs) ? appData.souvenirs : (appData.souvenirs = []);
    const index = editId ? memories.findIndex(item => String(item.id) === editId) : -1;
    const memory = { id: editId ? Number(editId) : newItemId(), date: document.getElementById('memory-date').value, texte };
    // Supprimé par quelqu'un d'autre pendant la modification : ce qui vient d'être écrit est gardé.
    if (index < 0) memories.push(memory);
    else memories[index] = memory;
    saveToLocalStorage();
    renderTripReview();
    void savePieceDraft('souvenirs', memory.id);
    closeModal('modal-memory');
    // Sur iPhone, le clavier qui se ferme fait glisser la page : on revient à la journée, si elle n'est plus visible.
    window.clearTimeout(memoryReturnTimer);
    memoryReturnTimer = window.setTimeout(() => document.querySelector(`[data-review-day="${CSS.escape(memory.date)}"]`)?.scrollIntoView({ block: 'nearest', behavior: 'auto' }), 450);
}

// --- CARNET EN PDF (js/carnet-pdf.js) : le document est construit ici, puis la fenêtre d'impression de l'appareil l'enregistre ---
let titleBeforeBook = '';

function clearTripBook() {
    document.getElementById('trip-book')?.remove();
    document.body.classList.remove('has-trip-book');
    if (titleBeforeBook) document.title = titleBeforeBook;
    titleBeforeBook = '';
}

const isAppleDevice = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

function openTripBook() {
    clearTripBook();
    document.getElementById('book-status').textContent = '';
    document.getElementById('book-how').textContent = isAppleDevice()
        ? 'Ensuite, touche le bouton Partager en haut, puis « Enregistrer dans Fichiers ».'
        : 'Ensuite, choisis « Enregistrer au format PDF » à la place de l’imprimante.';
    // Nom du fichier PDF. Dès maintenant : au moment d'imprimer, Safari a déjà lu l'ancien titre.
    const hasMemories = Boolean(appData.souvenirs?.length);
    document.getElementById('book-memories').checked = hasMemories;
    document.getElementById('book-memories').closest('label').hidden = !hasMemories;
    titleBeforeBook = document.title;
    document.title = `Carnet - ${appData.tripTitle || 'Mon séjour'}`;
    updateTripBookChoices();
    openModal('modal-book');
}

// Sans informations privées : les infos utiles (codes, adresses) ne sont pas reprises.
function updateTripBookChoices() {
    for (const name of ['infos', 'memories']) document.getElementById(`book-${name}`).disabled = document.getElementById('book-private').checked;
}

function createTripBook() {
    document.getElementById('trip-book')?.remove();
    const isChecked = name => document.getElementById(`book-${name}`).checked;
    const positionOf = activity => parsePosition(activity.position || extractLatLng(activity.lien));
    const book = document.createElement('div');
    book.id = 'trip-book';
    book.innerHTML = tripBookHtml(appData, {
        show: Object.fromEntries(['travel', 'bookings', 'infos', 'checklist', 'budget', 'memories'].map(name => [name, isChecked(name)])),
        summary: appData.budget?.length ? budgetExportSummary() : null,
        isPrivate: isChecked('private'),
        isExample: DEMO_PREVIEW
    }, {
        esc, safeUrl, toDate: value => resolveTripDate(value), sameDay: isSameDay, fullDate: itineraryFullDate, dateText: itineraryDayText, clock: timeToPickerValue, sortKey: timeSortKey, days: sortedItineraryDays,
        step: (before, after) => walkEstimate(positionOf(before), positionOf(after))?.label || '',
        arrival: item => { const times = 'depStation' in item ? transportTimes(item) : flightTimes(item); return !times ? '' : [times.when, times.hasShift && `heure locale, ${times.offset}`].filter(Boolean).join(', '); },
        category: value => checklistCategoryLabel(checklistCategoryGroup(value))
    });
    document.body.append(book);
    document.body.classList.add('has-trip-book');
    const status = document.getElementById('book-status');
    status.textContent = 'Ton carnet est prêt.';
    try { window.print(); }
    catch { status.textContent = 'Ce navigateur ne sait pas imprimer. Ouvre GetReady dans Safari ou Chrome, puis réessaie.'; }
}

// Bilan du budget seul, sans fenêtre de choix (page Budget et bilan du voyage). Retiré après l'impression.
function createBudgetReport(statusId = 'budget-export-status') {
    const status = document.getElementById(statusId);
    if (!appData.budget.length) {
        if (status) status.textContent = 'Ajoute une dépense pour créer le bilan.';
        return;
    }
    clearTripBook();
    titleBeforeBook = document.title;
    document.title = `Bilan - ${appData.tripTitle || 'Mon séjour'}`;
    const book = document.createElement('div');
    book.id = 'trip-book';
    book.innerHTML = budgetReportHtml(appData, { summary: budgetExportSummary(), isExample: DEMO_PREVIEW }, { esc, toDate: value => resolveTripDate(value), sameDay: isSameDay, fullDate: itineraryFullDate });
    document.body.append(book);
    document.body.classList.add('has-trip-book');
    window.addEventListener('afterprint', () => { if (document.getElementById('trip-book') === book) clearTripBook(); }, { once: true });
    if (status) status.textContent = isAppleDevice() ? 'Bilan prêt : touche Partager, puis « Enregistrer dans Fichiers ».' : 'Bilan prêt : choisis « Enregistrer au format PDF » à la place de l’imprimante.';
    try { window.print(); }
    catch { if (status) status.textContent = 'Ce navigateur ne sait pas imprimer. Ouvre GetReady dans Safari ou Chrome, puis réessaie.'; }
}

// --- DÉPLACER UNE ACTIVITÉ (js/deplacement.js) : poignée à glisser sur une date, ou fenêtre avec toutes les journées ---
let movingActivity = null; // { stageId, activityId }

function shortDayLabel(date) {
    const parsed = resolveTripDate(date);
    return parsed ? parsed.toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' }) : String(date);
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
function dropBarDays(selector) {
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
    if (!handle || isReadOnlyTrip) return;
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

// Du planning à la carte du séjour, cadrée sur l'étape. L'activité touchée y est choisie ; sans position, on propose de la placer.
function showStageOnMap(progId, activityId = '') {
    const key = activityId ? `activity:${activityId}` : `stage:${progId}`;
    const place = tripMapPlaces().find(item => item.key === key);
    if (!place) return;
    tripMapStage = String(progId);
    tripMapSelected = place.position ? key : '';
    tripMapDrawn = ''; // la carte se recadre, même si on l'avait déplacée
    setItineraryView('map');
    const tab = document.getElementById('itinerary-view-map');
    tab.focus({ preventScroll: true }); // le planning est caché : le focus suit
    window.scrollTo({ top: 0, behavior: 'auto' });
    if (!place.position) openPlaceModal(key);
}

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

function openItineraryEditor() {
    if (!requireEditor()) return;
    renderItineraryEditor();
    openModal('modal-itinerary-editor');
}

function pluralActivities(count) {
    return count === 0 ? 'Aucune activité' : `${count} activité${count > 1 ? 's' : ''}`;
}

function renderItineraryEditor() {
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

function safeId(str) {
    return String(str).replace(/[^a-zA-Z0-9]/g, '_');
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

// « 25 déc. » → « Jeudi 25 décembre » (titre de la journée affichée).
function itineraryFullDate(value) {
    const parsed = resolveTripDate(value);
    if (!parsed) return String(value || '');
    const label = parsed.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }).replace(/ 1 /, ' 1er ');
    return label.charAt(0).toLocaleUpperCase('fr-FR') + label.slice(1);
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

// « 23 déc. » + « 25 déc. » → « 23 – 25 déc. » ; mois différents : « 30 déc. – 2 janv. ».
function shortItineraryRange(start, end) {
    const first = itineraryDayText(start);
    const last = itineraryDayText(end);
    if (!first && !last) return 'Dates à choisir';
    if (!first || !last || first === last) return first || last;
    const [firstDay, ...firstMonth] = first.split(/\s+/);
    const [lastDay, ...lastMonth] = last.split(/\s+/);
    return firstMonth.join(' ') === lastMonth.join(' ') && firstMonth.length ? `${firstDay} – ${lastDay} ${lastMonth.join(' ')}` : `${first} – ${last}`;
}

function renderProgramme() {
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

// --- CARTE DU SÉJOUR (js/carte.js) : toutes les étapes et activités dont la position est connue ---
// position (« lat,lng ») est ajoutée à une étape ou une activité par « Placer sur la carte ». Sinon, la position du lien.
let itineraryView = 'list';
let tripMap = null;         // carte affichée, ou null
let tripMapOpening = null;  // ouverture en cours
let tripMapDark = false;
let tripMapStage = '';      // étape choisie, vide : tout le séjour
let tripMapSelected = '';
let tripMapDrawn = '';      // lieux et étape déjà dessinés : la carte ne bouge que s'ils changent
let placeTarget = null;     // lieu que la fenêtre « Placer sur la carte » modifie
let stopPlacePicking = null;

function tripMapPlaces() {
    return tripPlaces(appData.programme, {
        dateText: itineraryDayText,
        locate: (item, type) => item.position || extractLatLng(type === 'stage' ? item.maps : item.lien) || (type === 'stage' ? findCityCoords(item.ville)?.join(',') : ''),
        sortKey: activity => timeSortKey(activity.heure)
    });
}

const isAppDark = () => document.documentElement.dataset.colorMode === 'dark' || (!document.documentElement.dataset.colorMode && window.matchMedia('(prefers-color-scheme: dark)').matches);

function setItineraryView(view) {
    itineraryView = view === 'map' ? 'map' : 'list';
    renderTripMap();
}

function renderTripMap() {
    const panel = document.getElementById('trip-map-panel');
    const list = document.getElementById('programme-list');
    const hasStages = (appData.programme || []).length > 0;
    document.getElementById('itinerary-view-switch').hidden = !hasStages;
    const isMap = hasStages && itineraryView === 'map';
    document.querySelectorAll('#itinerary-view-switch button').forEach(button => button.setAttribute('aria-pressed', String((button.id === 'itinerary-view-map') === isMap)));
    panel.hidden = !isMap;
    list.hidden = isMap;
    if (!isMap) { stopPlacePicking?.(); return; }

    const places = tripMapPlaces();
    const stages = places.filter(place => place.type === 'stage');
    if (!stages.some(stage => String(stage.id) === tripMapStage)) tripMapStage = '';
    document.getElementById('trip-map-filter').innerHTML = `<option value="">Tout le séjour</option>${stages.map(stage => `<option value="${esc(stage.id)}"${String(stage.id) === tripMapStage ? ' selected' : ''}>${stage.number} · ${esc(stage.name)}</option>`).join('')}`;
    const view = mapView(places, tripMapStage);
    renderTripMapSelected(view.shown);
    const missing = document.getElementById('trip-map-missing');
    missing.hidden = !view.missing.length;
    document.getElementById('trip-map-missing-count').textContent = `À placer sur la carte (${view.missing.length})`;
    document.getElementById('trip-map-missing-list').innerHTML = view.missing.map(place => `
        <li><span class="trip-map-missing-copy"><strong>${esc(place.name)}</strong><small>${esc([place.city, place.dateText, place.time].filter(Boolean).join(' · '))}</small></span>
        <button type="button" class="ep-btn-tonal trip-map-button" ${actionAttrs('openPlaceModal', [place.key])} aria-label="${esc(`Placer sur la carte : ${place.name}`)}">Placer</button></li>`).join('');
    void drawTripMap(view);
}

async function drawTripMap(view) {
    const message = document.getElementById('trip-map-message');
    const retry = document.getElementById('trip-map-retry');
    const dark = isAppDark();
    if (tripMap && dark !== tripMapDark) { tripMap.destroy(); tripMap = null; tripMapDrawn = ''; }
    if (!tripMap) {
        if (tripMapOpening) return;
        message.textContent = 'Ouverture de la carte…';
        message.hidden = false;
        retry.hidden = true;
        try {
            tripMapOpening = createTripMap(document.getElementById('trip-map'), { dark, still: shouldReduceMotion(), onSelect: selectTripMapPlace });
            tripMap = await tripMapOpening;
            tripMapDark = dark;
        } catch (error) {
            console.warn('Carte indisponible :', error);
            message.textContent = navigator.onLine === false ? 'La carte a besoin d’Internet. Ton planning reste disponible.' : 'La carte ne s’affiche pas pour le moment. Ton planning reste disponible.';
            retry.hidden = false;
            return;
        } finally {
            tripMapOpening = null;
        }
        if (itineraryView === 'map') renderTripMap(); // le séjour a pu changer pendant l'ouverture
        return;
    }
    message.hidden = true;
    retry.hidden = true;
    const drawn = JSON.stringify([tripMapStage, view.shown, view.line]);
    if (drawn !== tripMapDrawn) {
        const [stage] = JSON.parse(tripMapDrawn || '[null]');
        const isOnePlaceMoved = stage === tripMapStage && Boolean(tripMapSelected);
        tripMapDrawn = drawn;
        tripMap.show(view, { recenter: !isOnePlaceMoved });
    }
    tripMap.select(tripMapSelected);
}

function renderTripMapSelected(shown) {
    const card = document.getElementById('trip-map-selected');
    const place = shown.find(item => item.key === tripMapSelected);
    card.hidden = !place;
    if (!place) { tripMapSelected = ''; card.innerHTML = ''; return; }
    const details = [place.city, place.dateText, place.time].filter(Boolean).join(' · ');
    const day = place.type === 'activity' && place.date ? `<button type="button" class="ep-btn-tonal trip-map-button" ${actionAttrs('openDashboardActivity', [place.stageId, place.date])}>Voir la journée</button>` : '';
    card.innerHTML = `<h2>${esc(place.name)}</h2>${details ? `<p>${esc(details)}</p>` : ''}<div class="trip-map-actions">
        <a class="ep-btn-primary trip-map-button" href="${esc(directionsUrl(formatPosition(place.position)))}" target="_blank" rel="noopener noreferrer"><i class="fa-solid fa-route" aria-hidden="true"></i> Itinéraire</a>${day}
        <button type="button" class="ep-btn-tonal trip-map-button" ${actionAttrs('openPlaceModal', [place.key])}>Changer la position</button></div>`;
}

function selectTripMapPlace(key) {
    tripMapSelected = key;
    renderTripMapSelected(mapView(tripMapPlaces(), tripMapStage).shown);
    tripMap?.select(key);
}

function filterTripMap(stageId) {
    tripMapStage = String(stageId || '');
    tripMapSelected = '';
    renderTripMap();
}

// --- Placer un lieu : par son nom (recherche demandée par la personne), ou en touchant la carte ---
function openPlaceModal(key) {
    if (!requireEditor()) return;
    const place = tripMapPlaces().find(item => item.key === key);
    if (!place) return;
    stopPlacePicking?.();
    placeTarget = place;
    document.getElementById('place-modal-name').textContent = place.name;
    const stage = appData.programme.find(entry => entry.id === place.stageId);
    const link = place.type === 'stage' ? stage?.maps : stage?.activites?.find(entry => entry.id === place.id)?.lien;
    document.getElementById('place-query').value = suggestedQuery(place, placeInMapsLink(link));
    document.getElementById('place-status').textContent = '';
    document.getElementById('place-results').innerHTML = '';
    openModal('modal-place');
}

let placeSearchTurn = 0;
let placeFound = [];

async function searchPlace() {
    const query = document.getElementById('place-query').value.trim();
    const status = document.getElementById('place-status');
    const results = document.getElementById('place-results');
    const turn = ++placeSearchTurn;
    results.innerHTML = '';
    if (query.length < 2) { status.textContent = 'Écris le nom du lieu.'; return; }
    status.textContent = 'Recherche…';
    const stage = tripMapPlaces().find(item => item.type === 'stage' && item.stageId === placeTarget?.stageId);
    try {
        placeFound = await searchPlaces(query, stage?.position);
    } catch (error) {
        console.warn('Recherche de lieu impossible :', error);
        if (turn === placeSearchTurn) status.textContent = 'Recherche impossible pour le moment. Tu peux placer le lieu à la main.';
        return;
    }
    if (turn !== placeSearchTurn) return;
    status.textContent = placeFound.length ? 'Touche le bon lieu :' : 'Aucun lieu trouvé. Essaie un nom plus court, ou place-le à la main.';
    results.innerHTML = placeFound.map((place, index) => `<li><button type="button" ${actionAttrs('choosePlace', [index])}><strong>${esc(place.name)}</strong>${place.detail ? `<small>${esc(place.detail)}</small>` : ''}</button></li>`).join('');
}

function choosePlace(index) {
    const place = placeFound[index];
    if (!place || !placeTarget) return;
    savePlacePosition(placeTarget.key, place.position);
    closeModal('modal-place');
}

function placeByHand() {
    const target = placeTarget;
    if (!target || !tripMap) return;
    closeModal('modal-place');
    document.getElementById('trip-map-picking-name').textContent = target.name;
    const banner = document.getElementById('trip-map-picking');
    banner.hidden = false;
    const stop = tripMap.pickPoint(position => { finish(); savePlacePosition(target.key, position); });
    const finish = () => { banner.hidden = true; stopPlacePicking = null; };
    stopPlacePicking = () => { stop(); finish(); };
    document.getElementById('trip-map').scrollIntoView({ block: 'center', behavior: shouldReduceMotion() ? 'auto' : 'smooth' });
}

function cancelPlaceByHand() {
    stopPlacePicking?.();
}

function savePlacePosition(key, position) {
    const [type, id] = key.split(':');
    const items = (appData.programme || []).flatMap(stage => (type === 'stage' ? [stage] : stage.activites || []));
    const item = items.find(entry => String(entry.id) === id);
    if (!item) return;
    item.position = formatPosition(position);
    tripMapSelected = key;
    saveToLocalStorage();
    renderProgramme();
    renderTodayCard();
}

// --- CHECKLIST ---
let currentChecklistScope = 'voyage'; // 'voyage' or a programme id number
let currentChecklistFilter = 'all';
let currentChecklistSearch = '';
const collapsedChecklistCategories = new Set();

function renderChecklist() {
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
function checklistCategoryGroup(category) {
    const name = String(category || 'AUTRE').trim();
    const key = name.toLocaleUpperCase('fr-FR');
    return CHECKLIST_CATEGORY_GROUPS[key] || (['AUTRE', 'PAPIERS & RÉSERVATIONS', 'BAGAGES & VÊTEMENTS', 'SANTÉ & BIEN-ÊTRE', 'TRANSPORTS', 'ÉLECTRONIQUE', 'PETITS PLAISIRS'].includes(key) ? key : name);
}

function checklistCategoryLabel(category) {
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

function buildChecklistSelector() {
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

    const category = item.categorie || 'AUTRE';
    if (currentChecklistScope === 'voyage') {
        const categoryCard = [...document.querySelectorAll('#checklist-categories .prep-category[data-category-label]')]
            .find(element => element.dataset.categoryLabel === category);
        if (categoryCard) {
            const items = (appData.checklist || []).filter(entry => (entry.categorie || 'AUTRE') === category);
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

// --- BUDGET ---
let currentBudgetFilters = { query: '', category: 'all', status: 'all' };

let budgetResult = null;

function updateBudgetUI() {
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

// Couleurs de l'anneau : famille violet / bleu de l'identité GetReady.
const BUDGET_CHART_COLORS = {
    'Hébergement': '#6352E0',
    'Transport': '#3F6CE0',
    'Activités & Billets': '#9B7CF2',
    'Nourriture': '#6FA0F2',
    'Shopping': '#C3B5FA',
    'Autre': '#B7C2D9'
};

// « Où part le budget » : un anneau et la liste des catégories,
// de la plus grosse à la plus petite (toutes dépenses, filtres ignorés).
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

// Catégories triées de la plus grosse à la plus petite, avec couleur et part.
function budgetBreakdownRows(totalsByCategory, total) {
    return Object.entries(totalsByCategory)
        .filter(([, value]) => value > 0)
        .sort((a, b) => b[1] - a[1])
        .map(([category, value]) => ({ category, value, color: BUDGET_CHART_COLORS[category] || BUDGET_CHART_COLORS.Autre, percent: total > 0 ? Math.round((value / total) * 100) : 0 }));
}

// Anneau : un arc par catégorie, de la plus grosse à la plus petite, en
// partant du haut ; un petit espace sépare les arcs. Total prévu au centre.
// Partagé par la page Budget et la carte Budget de l'accueil.
function budgetDonutMarkup(rows, total, baseCurrency, format = formatCurrency) {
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

function budgetExpenseMatchesFilters(expense, filters, people) {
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

function updateBudgetFilter(control) {
    const key = control.dataset.budgetFilter;
    if (!['query', 'category', 'status'].includes(key)) return;
    currentBudgetFilters = { ...currentBudgetFilters, [key]: control.value };
    updateBudgetUI();
}

function resetBudgetFilters() {
    currentBudgetFilters = { query: '', category: 'all', status: 'all' };
    const search = document.getElementById('budget-search');
    const category = document.getElementById('budget-category-filter');
    const status = document.getElementById('budget-status-filter');
    if (search) search.value = '';
    if (category) category.value = 'all';
    if (status) status.value = 'all';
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

function currencyMinorUnits(currency) {
    try {
        return 10 ** new Intl.NumberFormat('fr-FR', { style: 'currency', currency }).resolvedOptions().maximumFractionDigits;
    } catch { return 100; }
}

function getBudgetBeneficiaries(expense, participants) {
    const beneficiaries = Array.isArray(expense.beneficiaires) ? expense.beneficiaires : participants;
    return [...new Set(beneficiaries.filter(name => participants.includes(name)))];
}

function getValidBudgetShare(value) {
    const share = Number(value);
    return Number.isFinite(share) && share > 0 ? share : 1;
}

function getBudgetShareWeights(expense, beneficiaries) {
    return Object.fromEntries(beneficiaries.map(name => [name, getValidBudgetShare(expense.parts?.[name])]));
}

function allocateBudgetMinorUnits(totalUnits, people, weights = {}) {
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

function calculateBudgetSettlements(paidByPerson, sharedByPerson, people, currency) {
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

// Dépense payée dans une devise qu'on ne sait pas convertir : si elle compte dans les remboursements
// (payeurs et bénéficiaires connus), on note sa devise et la part avancée par chaque payeur, dans la
// devise d'origine. Map plutôt qu'objet : un prénom ne peut pas toucher au prototype.
function addUnconvertedAdvance(expense, amount, currency, split) {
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
function describeUnconvertedExpenses(currencies, participle, qualifier = '') {
    const count = currencies.length;
    const plural = count > 1 ? 's' : '';
    const symbols = [...new Set([...new Set(currencies)].map(budgetCurrencySymbol))];
    const list = symbols.length > 1 ? `${symbols.slice(0, -1).join(', ')} et ${symbols[symbols.length - 1]}` : symbols[0];
    const verb = count > 1 ? `ne sont pas ${participle}s` : `n’est pas ${participle}`;
    return `${count} dépense${plural}${qualifier ? ` ${qualifier}${plural}` : ''} en ${list} ${verb} (taux indisponible${symbols.length > 1 ? 's' : ''})`;
}

// Symbole d'une devise comme on l'écrit en français ($CA, £GB, €) ; le code tel quel si la devise est inconnue.
function budgetCurrencySymbol(code) {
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
function budgetExpenseEur(amount, currency, previous) {
    const converted = convertCurrency(amount, currency, 'EUR');
    if (converted !== null) return converted;
    const unchanged = Boolean(previous) && previous.amount === amount && previous.currency === currency;
    return unchanged && Number.isFinite(previous.eur) && (previous.eur !== 0 || amount === 0) ? previous.eur : null;
}

const budgetCategoryTiles = {
    'Transport': 'blue',
    'Hébergement': 'lavender',
    'Activités & Billets': 'teal',
    'Nourriture': 'coral',
    'Shopping': 'yellow',
    'Autre': 'gray'
};

const budgetCategoryIcons = {
    'Transport': 'fa-train',
    'Hébergement': 'fa-bed',
    'Activités & Billets': 'fa-ticket',
    'Nourriture': 'fa-utensils',
    'Shopping': 'fa-bag-shopping',
    'Autre': 'fa-circle-dot'
};

function openAddBudgetModal() {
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

// --- INFOS ---
function renderInfos() {
    const list = document.getElementById('infos-list');
    list.innerHTML = '';

    const iconsMap = {
        "urgence": '<i class="fa-solid fa-phone"></i>',
        "hôtel": '<i class="fa-solid fa-bed"></i>',
        "pass": '<i class="fa-solid fa-train"></i>',
        "wifi": '<i class="fa-solid fa-wifi"></i>'
    };

    let html = '';
    appData.infos.forEach(info => {
        let currentIcon = '<i class="fa-solid fa-circle-info"></i>';
        const lowerTitle = info.titre.toLowerCase();
        const link = safeUrl(info.lien);
        const sourcesHtml = (Array.isArray(info.sources) ? info.sources : []).map(source => {
            const href = safeUrl(source?.url);
            if (!href) return '';
            const label = esc(source?.label || 'Source officielle');
            return `<a class="info-source-link" href="${href}" target="_blank" rel="noopener noreferrer">${label}<i class="fa-solid fa-arrow-up-right-from-square" aria-hidden="true"></i></a>`;
        }).filter(Boolean).join('');

        for (const [key, icon] of Object.entries(iconsMap)) {
            if (lowerTitle.includes(key)) {
                currentIcon = icon;
                break;
            }
        }

        html += `
            <details class="notebook-row info-row">
                <summary>
                    <span class="notebook-row-icon is-blue" aria-hidden="true">${currentIcon}</span>
                    <span class="notebook-row-copy"><strong>${esc(info.titre)}</strong>${info.desc ? `<small>${esc(info.desc)}</small>` : ''}</span>
                    ${pieceMarkHtml('infos', info.id)}
                    <i class="fa-solid fa-chevron-down notebook-row-chevron" aria-hidden="true"></i>
                </summary>
                <div class="notebook-row-body">
                    ${info.desc ? `<p class="notebook-text">${esc(info.desc)}</p>` : ''}
                    ${sourcesHtml ? `<div class="info-source-list" role="group" aria-label="Sources officielles">${sourcesHtml}</div>` : ''}
                    ${piecesHtml('infos', info.id)}
                    <div class="notebook-row-actions">
                        ${link ? `<a href="${link}" target="_blank" rel="noopener noreferrer" class="billet-link">Ouvrir le lien</a>` : ''}
                        <button type="button" class="notebook-row-edit" ${actionAttrs('openEditInfoModal', [info.id])}><i class="fa-solid fa-pen" aria-hidden="true"></i> Modifier</button>
                    </div>
                </div>
            </details>
        `;
    });
    list.innerHTML = html || '<p>Aucune info pour le moment. Garde ici une adresse, un code ou un numéro utile.</p>';

    populateHotelMapSelect();
    populateItineraryMapSelect();
}

function openAddInfoModal() {
    document.getElementById('info-modal-title').innerText = "Ajouter une info utile";
    setEditModalDeleteVisible('infos', false);
    document.getElementById('info-edit-id').value = '';
    document.getElementById('info-title').value = '';
    document.getElementById('info-desc').value = '';
    document.getElementById('info-lien').value = '';
    openModal('modal-infos');
}

function openEditInfoModal(id) {
    const info = appData.infos.find(i => i.id === id);
    if (!info) return;
    document.getElementById('info-modal-title').innerText = "Modifier l'info";
    setEditModalDeleteVisible('infos', true);
    document.getElementById('info-edit-id').value = info.id;
    document.getElementById('info-title').value = info.titre || '';
    document.getElementById('info-desc').value = info.desc || '';
    document.getElementById('info-lien').value = info.lien || '';
    openModal('modal-infos');
}

// --- RAPPELS SUR CET APPAREIL (js/notifications.js ; relais flight-api/src/rappels.js) ---
// Avec l'accord de la personne, appareil par appareil et compte par compte. Le relais ne voit ni le compte, ni le séjour :
// seulement une empreinte du séjour, l'adresse d'envoi du navigateur, et l'heure, le titre et la phrase de chaque rappel.
const pushRelay = () => String(window.CAP_COMMUN_FLIGHT_API_URL || '').replace(/\/+$/, '');
const pushPublicKey = () => String(window.GETREADY_PUSH_PUBLIC_KEY || '');
const pushStorageKey = uid => `getready_push_${encodeURIComponent(uid)}`;
let pushBusy = false;
let pushTimer = null;

function readPushState(uid = profileOwner) {
    try { return uid ? JSON.parse(localStorage.getItem(pushStorageKey(uid))) : null; } catch { return null; }
}

function writePushState(uid, state) {
    try {
        if (state) localStorage.setItem(pushStorageKey(uid), JSON.stringify(state));
        else localStorage.removeItem(pushStorageKey(uid));
    } catch { /* stockage refusé : les rappels resteront désactivés */ }
}

function currentPushSupport() {
    const agent = navigator.userAgent || '';
    return pushSupport({
        hasServiceWorker: 'serviceWorker' in navigator,
        hasPushManager: 'PushManager' in window,
        hasNotification: 'Notification' in window,
        isIos: /iPad|iPhone|iPod/.test(agent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1),
        isStandalone: window.matchMedia?.('(display-mode: standalone)')?.matches === true || navigator.standalone === true,
        permission: window.Notification?.permission
    });
}

const pushAvailable = () => !DEMO_PREVIEW && !(typeof READ_LINK_VIEW !== 'undefined' && READ_LINK_VIEW) && Boolean(profileOwner);

async function postReminders(body) {
    const response = await fetch(`${pushRelay()}/api/reminders`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const answer = await response.json().catch(() => ({}));
    if (!response.ok) throw Object.assign(new Error(answer.error || `HTTP ${response.status}`), { userMessage: answer.error || '' });
    return answer;
}

// Empreinte du compte et du séjour : deux séjours ont des rappels séparés, sans que le relais sache lesquels.
async function pushTripKey() {
    const bytes = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`getready-rappels:${profileOwner}:${currentTripMark() || ''}`)));
    return [...bytes.slice(0, 16)].map(byte => byte.toString(16).padStart(2, '0')).join('');
}

function currentPushReminders() {
    if (hasNoTrip()) return [];
    const day = value => dateToPickerValue(parsePickerDate(value));
    return pushReminders({ title: appData.tripTitle, start: day(appData.tripStart), checklist: getDashboardChecklistProgress(appData), ...reminderLists(day) }, new Date(), shortDayLabel);
}

async function pushSubscription(createIfMissing) {
    const registration = await navigator.serviceWorker.ready;
    const existing = await registration.pushManager.getSubscription();
    if (existing || !createIfMissing) return existing;
    return registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(pushPublicKey()) });
}

// Envoie les rappels du séjour ouvert, seulement s'ils ont changé depuis le dernier envoi de cet appareil.
async function syncPushReminders({ force = false } = {}) {
    const owner = profileOwner;
    const state = readPushState(owner);
    if (!state?.deviceId || !pushAvailable() || !pushRelay() || !pushPublicKey() || navigator.onLine === false) return;
    if (currentPushSupport() !== 'ok' || window.Notification?.permission !== 'granted') return;
    if (document.getElementById('main-content')?.classList?.contains('is-trip-waiting')) return; // séjour en chargement
    const subscription = (await pushSubscription(true)).toJSON();
    const tripKey = await pushTripKey();
    const reminders = currentPushReminders();
    const channelToken = state.groupe !== false ? groupChannel(true) : null;
    const fingerprint = JSON.stringify([subscription.endpoint, reminders, channelToken]);
    if (!force && state.sent?.[tripKey] === fingerprint) return;
    await postReminders({ action: 'save', deviceId: state.deviceId, subscription: { endpoint: subscription.endpoint, keys: subscription.keys }, tripKey, reminders, channelToken });
    const latest = readPushState(owner);
    if (owner === profileOwner && latest?.deviceId === state.deviceId) writePushState(owner, { ...latest, sent: { ...(latest.sent || {}), [tripKey]: fingerprint } });
}

function schedulePushSync() {
    if (!readPushState()?.deviceId) return;
    clearTimeout(pushTimer);
    pushTimer = setTimeout(() => { void syncPushReminders().catch(error => console.warn('Rappels pas encore mis à jour :', error)); }, 4000);
}

async function forgetPushFor(uid) {
    const state = readPushState(uid);
    if (!state?.deviceId) return;
    writePushState(uid, null);
    try { await postReminders({ action: 'forget', deviceId: state.deviceId }); } catch (error) { console.warn('Rappels pas oubliés par le relais :', error); }
    try { await (await pushSubscription(false))?.unsubscribe(); } catch { /* déjà désabonné */ }
}

async function togglePushReminders() {
    if (pushBusy || !pushAvailable()) return;
    pushBusy = true;
    let message = '';
    renderPushPanel('Un instant…');
    try {
        if (readPushState()?.deviceId) {
            const state = readPushState();
            await postReminders({ action: 'forget', deviceId: state.deviceId });
            writePushState(profileOwner, null);
            try { await (await pushSubscription(false))?.unsubscribe(); } catch { /* déjà désabonné */ }
            message = 'Rappels arrêtés sur cet appareil.';
        } else {
            const permission = await window.Notification.requestPermission();
            if (permission !== 'granted') {
                message = permission === 'denied' ? '' : 'Rien n’a changé : il faut autoriser les notifications pour recevoir les rappels.';
                return;
            }
            writePushState(profileOwner, { deviceId: newDeviceId(), sent: {}, groupe: true });
            try {
                await syncPushReminders({ force: true });
                message = 'Rappels activés sur cet appareil.';
            } catch (error) {
                writePushState(profileOwner, null);
                try { await (await pushSubscription(false))?.unsubscribe(); } catch { /* rien à défaire */ }
                message = error?.userMessage || 'Impossible d’activer les rappels pour le moment. Vérifie ta connexion, puis réessaie.';
                console.warn('Rappels pas activés :', error);
            }
        }
    } catch (error) {
        message = error?.userMessage || 'Impossible pour le moment. Vérifie ta connexion, puis réessaie : rien n’a changé.';
        console.warn('Rappels :', error);
    } finally {
        pushBusy = false;
        renderPushPanel(message);
    }
}

// ---------- Activité du groupe ----------
// Code du canal, rangé dans le séjour (connu de ses seuls membres) ; créé par la première personne qui s'inscrit et peut
// modifier le séjour ; changé quand l'organisateur retire quelqu'un. Jamais dans la copie d'un lien de lecture.
// Dès le démarrage : ce que l'écran montre déjà n'est jamais annoncé comme nouveau.
let groupSeen = groupItemKeys(appData);

function groupChannel(createIfMissing) {
    if (isChannelToken(appData.canalNotif)) return appData.canalNotif;
    if (!createIfMissing || isReadOnlyTrip || hasNoTrip()) return null;
    appData = { ...appData, canalNotif: newDeviceId() };
    saveToLocalStorage();
    return appData.canalNotif;
}

function markGroupSeen() {
    groupSeen = groupItemKeys(appData);
}

window.rotateGroupChannel = () => {
    if (!isChannelToken(appData.canalNotif) || isReadOnlyTrip) return;
    appData = { ...appData, canalNotif: newDeviceId() };
    saveToLocalStorage();
};

function notifyGroupOfAdditions() {
    const events = groupEvents(appData, groupSeen, { me: commentAuthor(), voter: currentVoter(), label: shortDayLabel });
    groupSeen = groupItemKeys(appData);
    const channelToken = appData.canalNotif;
    if (!events.length || events.length > GROUP_EVENTS_MAX || !pushAvailable() || isReadOnlyTrip || !isChannelToken(channelToken) || !pushRelay() || navigator.onLine === false) return;
    const title = String(appData.tripTitle || 'Ton séjour').replace(/\s+/g, ' ').trim().slice(0, 80) || 'Ton séjour';
    const deviceId = readPushState()?.deviceId;
    events.forEach(body => {
        void postReminders({ action: 'notify', channelToken, title, body, ...(deviceId ? { deviceId } : {}) })
            .catch(error => console.warn('Groupe pas prévenu :', error));
    });
}

function togglePushGroup(control) {
    const checked = control?.checked === true;
    const state = readPushState();
    if (!state?.deviceId) return;
    writePushState(profileOwner, { ...state, groupe: Boolean(checked), sent: {} });
    void syncPushReminders({ force: true }).catch(error => console.warn('Activité du groupe pas mise à jour :', error));
    renderPushPanel(checked ? 'Tu seras prévenu de l’activité du groupe.' : 'Tu ne seras plus prévenu de l’activité du groupe.');
}

function renderPushPanel(feedback) {
    const panel = document.getElementById('push-panel');
    if (!panel) return;
    panel.hidden = !pushAvailable();
    if (panel.hidden) return;
    const status = document.getElementById('push-status');
    const button = document.getElementById('push-toggle');
    const next = document.getElementById('push-next');
    const enabled = Boolean(readPushState()?.deviceId);
    const support = currentPushSupport();
    const ready = Boolean(pushRelay() && pushPublicKey());
    const text = !ready ? 'Les rappels ne sont pas encore en service.'
        : support === 'ios-home' ? 'Sur iPhone, ajoute d’abord GetReady à l’écran d’accueil (bouton Partager, puis « Sur l’écran d’accueil »), puis ouvre-le depuis son icône.'
        : support === 'unsupported' ? 'Ce navigateur ne reçoit pas les notifications web.'
        : support === 'denied' ? 'Les notifications de GetReady sont bloquées dans les réglages du navigateur. Autorise-les là, puis reviens ici.'
        : enabled ? 'Activés sur cet appareil.' : 'Désactivés sur cet appareil.';
    status.textContent = text;
    button.hidden = !ready || (support !== 'ok' && !enabled);
    button.disabled = pushBusy;
    button.innerHTML = enabled ? '<i class="fa-solid fa-bell-slash" aria-hidden="true"></i> Arrêter les rappels' : '<i class="fa-solid fa-bell" aria-hidden="true"></i> Recevoir les rappels sur cet appareil';
    const upcoming = enabled && ready ? currentPushReminders().slice(0, 3) : [];
    next.hidden = !enabled || !ready;
    next.innerHTML = upcoming.length ? upcoming.map(item => {
        const at = new Date(item.at);
        return `<li><strong>${esc(shortDayLabel(dateToPickerValue(at)))}, ${at.getHours()}\u00a0h</strong> · ${esc(item.title)}</li>`;
    }).join('') : '<li>Aucun rappel à venir pour ce séjour.</li>';
    const group = document.getElementById('push-group');
    if (group) {
        group.closest('.check-row').hidden = !enabled || !ready;
        group.checked = readPushState()?.groupe !== false;
    }
    if (feedback !== undefined) document.getElementById('push-feedback').textContent = feedback;
}

// --- COMMENTAIRES ET 👍 (js/commentaires.js) ---
// Sur les envies et les votes (toujours), et sur l'activité née d'une envie placée (seulement s'il y a déjà des messages).
let openCommentTarget = '';

function commentAuthor() {
    if (DEMO_PREVIEW) return 'Toi';
    return readProfile(profileOwner).prenom || dashboardUserName.split(/\s+/)[0] || 'Un membre';
}

function commentTargetLabel(cible) {
    const [kind, id] = String(cible).split(':');
    const same = item => String(item?.id) === id;
    if (kind === 'envie') return (appData.envies || []).find(same)?.texte || '';
    if (kind === 'vote') return (appData.votes || []).find(same)?.question || '';
    return (appData.programme || []).flatMap(stage => stage.activites || []).find(same)?.texte || '';
}

// always : bulle même sans message. className : pour l'aligner sur les boutons voisins (votes).
function commentBadgeHtml(kind, id, label, always, className = '') {
    const { textes, pouces } = commentCount(appData.commentaires, `${kind}:${id}`);
    if (!always && !textes && !pouces) return '';
    const count = [textes && `${textes} message${textes > 1 ? 's' : ''}`, pouces && `${pouces} 👍`].filter(Boolean).join(', ') || 'aucun message';
    const inside = className ? `<i class="fa-regular fa-comment" aria-hidden="true"></i> Commentaires${textes || pouces ? ` (${textes + pouces})` : ''}`
        : `<i class="fa-regular fa-comment" aria-hidden="true"></i>${textes || pouces ? `<span>${textes + pouces}</span>` : ''}`;
    return `<button type="button" class="${className || 'comment-badge'}" ${actionAttrs('openComments', [kind, id])} aria-label="${esc(`Commentaires sur « ${label} » : ${count}`)}">${inside}</button>`;
}

function openComments(kind, id) {
    openCommentTarget = `${kind}:${id}`;
    const input = document.getElementById('comment-input');
    input.value = '';
    clearFieldError(input);
    renderComments();
    openModal('modal-comments');
}

function renderComments() {
    if (!openCommentTarget) return;
    const voter = currentVoter();
    const { textes, pouces, mine, names } = commentsOf(appData.commentaires, openCommentTarget, voter);
    document.getElementById('comments-target').textContent = commentTargetLabel(openCommentTarget) || 'Idée supprimée entre-temps';
    const thumb = document.getElementById('comments-thumb');
    thumb.setAttribute('aria-pressed', String(mine));
    thumb.disabled = !voter;
    thumb.textContent = `👍 ${mine ? 'Partant·e' : 'Je suis partant·e'}${pouces.length ? ` · ${pouces.length}` : ''}`;
    thumb.title = names.join(', ');
    const now = new Date();
    document.getElementById('comments-list').innerHTML = textes.length ? textes.map(item => `<li class="comment-item${item.isMine ? ' is-mine' : ''}">
        <div class="comment-body"><div class="comment-meta"><strong>${esc(item.auteur)}</strong>${timeLabel(item.at, now) ? ` · ${esc(timeLabel(item.at, now))}` : ''}</div><div class="comment-text">${esc(item.texte)}</div></div>
        ${item.isMine ? `<button type="button" class="comment-delete" ${actionAttrs('deleteComment', [item.id])} aria-label="Supprimer mon message"><i class="fa-solid fa-trash-can" aria-hidden="true"></i></button>` : ''}
    </li>`).join('') : '<li class="comments-empty">Pas encore de message. Écris le premier.</li>';
    // Sans prénom (un compte créé avec une adresse e-mail n'a pas de nom) : « Un membre », jamais l'adresse.
    const unnamed = !DEMO_PREVIEW && commentAuthor() === 'Un membre';
    document.getElementById('comments-who').textContent = isReadOnlyTrip ? 'Lecture seule : tu peux lire les messages, sans en écrire.' : voter
        ? `Signé « ${commentAuthor()} »${DEMO_PREVIEW ? ' (démo)' : ''}.${unnamed ? ' Ajoute ton prénom dans Réglages, « Profil », pour signer de ton prénom.' : ''}${names.length ? ` 👍 : ${names.join(', ')}.` : ''}`
        : 'Connecte-toi pour écrire un message.';
}

function refreshCommentViews() {
    renderComments();
    renderWishlist();
    renderVotes();
    renderProgramme();
}

function handleCommentEnter(event) {
    if (event.key === 'Enter') {
        event.preventDefault();
        sendComment();
    } else clearFieldError(event.target);
}

function sendComment() {
    const voter = currentVoter();
    if (!openCommentTarget || !voter || !requireEditor()) return;
    const input = document.getElementById('comment-input');
    const cleaned = cleanComment(input.value);
    if (cleaned.error) {
        reportFieldErrors([[input, cleaned.error]]);
        return;
    }
    appData.commentaires = addComment(appData.commentaires, { id: newItemId(), cible: openCommentTarget, texte: cleaned.texte, auteur: commentAuthor(), voter, at: new Date().toISOString() });
    input.value = '';
    clearFieldError(input);
    saveToLocalStorage();
    refreshCommentViews();
    input.focus();
}

function toggleCommentThumb() {
    const voter = currentVoter();
    if (!openCommentTarget || !voter || !requireEditor()) return;
    appData.commentaires = toggleThumb(appData.commentaires, { cible: openCommentTarget, auteur: commentAuthor(), voter, at: new Date().toISOString() });
    saveToLocalStorage();
    refreshCommentViews();
}

function deleteComment(commentId) {
    const voter = currentVoter();
    const item = (appData.commentaires || []).find(entry => String(entry?.id) === String(commentId) && entry.voter === voter);
    if (!item || !requireEditor()) return;
    deleteWithUndo(`Supprimé : « ${shortText(item.texte)} »`, ['commentaires'], () => {
        appData.commentaires = removeComment(appData.commentaires, commentId, voter);
    }, refreshCommentViews);
}

// --- LISTE D'ENVIES (js/envies.js) ---
// Idées sans date, puis placées dans une journée (bouton « Placer », ou glissées sur une date de l'itinéraire).
function renderWishlist() {
    const list = document.getElementById('wishlist-items');
    if (!list) return;
    const wishes = (appData.envies || []).filter(wish => wish && wish.texte);
    const vote = document.getElementById('wishlist-vote');
    if (vote) vote.hidden = wishes.length < 2;
    list.innerHTML = wishes.length ? wishes.map(wish => `<li class="wish-item">
        <span class="wish-drag" data-wish-id="${esc(wish.id)}" aria-hidden="true" title="Glisser sur une journée"><i class="fa-solid fa-grip-vertical"></i></span>
        <button type="button" class="wish-text" ${actionAttrs('editWish', [wish.id])} aria-label="${esc(`${wish.texte} · modifier`)}">${esc(wish.texte)}</button>
        ${commentBadgeHtml('envie', wish.id, wish.texte, true)}
        <button type="button" class="wish-place" ${actionAttrs('openPlaceWish', [wish.id])} aria-label="${esc(`Placer « ${wish.texte} » dans une journée`)}"><i class="fa-solid fa-calendar-plus" aria-hidden="true"></i><span class="wish-place-label"> Placer</span></button>
        <button type="button" class="wish-delete" ${actionAttrs('deleteWish', [wish.id])} aria-label="${esc(`Supprimer « ${wish.texte} »`)}"><i class="fa-solid fa-trash-can" aria-hidden="true"></i></button>
    </li>`).join('') : '<li class="wishlist-empty">Aucune envie pour l’instant.</li>';
}

function handleWishEnter(event) {
    if (event.key === 'Enter') {
        event.preventDefault();
        addWish();
    } else clearFieldError(event.target);
}

function addWish() {
    if (!requireEditor()) return;
    const input = document.getElementById('wish-input');
    const wish = cleanWish(input.value, appData.envies);
    if (wish.error) {
        reportFieldErrors([[input, wish.error]]);
        return;
    }
    appData.envies = [...(appData.envies || []), { id: newItemId(), texte: wish.texte, at: new Date().toISOString() }];
    input.value = '';
    clearFieldError(input);
    saveToLocalStorage();
    renderWishlist();
    input.focus();
}

const findWish = wishId => (appData.envies || []).find(wish => String(wish?.id) === String(wishId));
const shortText = text => (String(text).length > 40 ? `${String(text).slice(0, 39)}…` : String(text));

async function editWish(wishId) {
    const wish = findWish(wishId);
    if (!wish || !requireEditor()) return;
    const text = await askText({ title: 'Modifier l’envie', label: 'Envie', value: wish.texte, confirmLabel: 'Enregistrer', maxLength: WISH_MAX });
    if (text === null || !findWish(wishId)) return;
    const cleaned = cleanWish(text, appData.envies, wishId);
    if (cleaned.error) {
        await showMessage({ title: 'Pas enregistré', message: cleaned.error });
        return;
    }
    appData.envies = appData.envies.map(item => (String(item?.id) === String(wishId) ? { ...item, texte: cleaned.texte } : item));
    saveToLocalStorage();
    renderWishlist();
}

function deleteWish(wishId) {
    const wish = findWish(wishId);
    if (!wish || !requireEditor()) return;
    deleteWithUndo(`Supprimé : « ${shortText(wish.texte)} »`, ['envies', 'commentaires'], () => {
        appData.envies = (appData.envies || []).filter(item => String(item?.id) !== String(wishId));
        if (appData.commentaires) appData.commentaires = withoutTarget(appData.commentaires, `envie:${wishId}`);
    }, renderWishlist);
}

// Même fenêtre que « Déplacer l'activité » : la liste des journées de chaque étape.
function openPlaceWish(wishId) {
    const wish = findWish(wishId);
    if (!wish || !requireEditor()) return;
    movingActivity = { wishId: wish.id };
    document.getElementById('move-activity-title').textContent = 'Placer l’envie';
    document.getElementById('move-activity-name').textContent = wish.texte;
    const stages = (appData.programme || []).filter(item => item.jours?.length);
    document.getElementById('move-activity-hint').textContent = stages.length
        ? 'Choisis la journée. Tu pourras ajouter l’heure ensuite.'
        : 'Ajoute d’abord une étape et ses journées dans l’itinéraire.';
    document.getElementById('move-activity-days').innerHTML = stages.map(item => `
        <div class="move-stage" role="group" aria-label="${esc(item.ville || 'Étape')}">${stages.length > 1 ? `<h4>${esc(item.ville || 'Étape')}</h4>` : ''}<div class="move-days">${sortedItineraryDays(item).map(date => {
            const count = (item.activites || []).filter(entry => entry.date === date).length;
            return `<button type="button" class="move-day" ${actionAttrs('chooseActivityDay', [item.id, date])} aria-label="${esc(`${itineraryFullDate(date)}, ${pluralActivities(count)}`)}">${esc(shortDayLabel(date))}</button>`;
        }).join('')}</div></div>`).join('');
    openModal('modal-move');
}

// L'envie devient une activité sans heure de cette journée ; la journée s'affiche dans l'itinéraire. « Annuler » remet tout.
function placeWishOn(wishId, stageId, date) {
    movingActivity = null;
    const wish = findWish(wishId);
    if (!wish || !requireEditor()) return;
    const trial = { programme: JSON.parse(JSON.stringify(appData.programme || [])), envies: JSON.parse(JSON.stringify(appData.envies || [])) };
    if (!placeWish(trial, { wishId, stageId, date }, () => 0)) return;
    deleteWithUndo(`Placée au ${shortDayLabel(date)} : « ${shortText(wish.texte)} »`, ['programme', 'envies', 'commentaires'], () => {
        let activityId = null;
        placeWish(appData, { wishId, stageId, date }, () => (activityId = newItemId()));
        if (appData.commentaires && activityId !== null) appData.commentaires = retarget(appData.commentaires, `envie:${wishId}`, `activite:${activityId}`);
        selectedItineraryProgrammeId = (appData.programme || []).find(item => String(item.id) === String(stageId))?.id ?? selectedItineraryProgrammeId;
        selectedItineraryDayByProgramme[selectedItineraryProgrammeId] = date;
    }, refreshItineraryViews);
}

// Mettre au vote : la fenêtre « Nouveau vote », avec les envies comme choix (6 au plus).
function openVoteFromWishes() {
    const options = wishesForVote(appData.envies);
    if (options.length < 2) return;
    openAddVoteModal();
    document.getElementById('vote-question').value = 'Quelle envie choisir ?';
    document.getElementById('vote-options-fields').innerHTML = options.map((text, index) => voteOptionFieldHtml(index, text)).join('');
    document.getElementById('vote-option-add').hidden = options.length >= VOTE_LIMITS.maxOptions;
}

document.addEventListener('pointerdown', event => {
    const handle = event.target.closest?.('.wish-drag');
    if (!handle || isReadOnlyTrip) return;
    const wish = findWish(handle.dataset.wishId);
    const row = handle.closest('.wish-item');
    if (!wish || !row) return;
    startActivityDrag(event, {
        label: wish.texte,
        findTarget: (x, y) => document.elementFromPoint(x, y)?.closest('.itinerary-date-card') || null,
        dropDays: () => dropBarDays('.itinerary-date-card'),
        onStart: () => row.classList.add('is-moving'),
        onDrop: card => placeWishOn(wish.id, ...JSON.parse(card.dataset.actionArgs))
    });
    window.addEventListener('pointerup', () => row.classList.remove('is-moving'), { once: true });
    window.addEventListener('pointercancel', () => row.classList.remove('is-moving'), { once: true });
});

// --- VOTES DU GROUPE (js/votes.js) ---
// Chaque compte vote pour lui-même : son empreinte (jamais son nom ni son adresse). Démo : un seul votant, sur cet appareil.
function currentVoter() {
    return DEMO_PREVIEW ? 'demo' : (window.getReadyTrips?.archiveKey?.() || '');
}

function voteCardHtml(vote, voter) {
    const result = voteResults(vote, appData.voteBallots, voter);
    const canVote = Boolean(voter) && !result.isClosed;
    const winner = result.rows.find(row => String(row.id) === String(result.winner));
    const plural = (count, word) => `${count} ${word}${count > 1 ? 's' : ''}`;
    const state = result.isClosed ? `Terminé · choisi : ${winner?.texte || '—'}` : `Ouvert · ${plural(result.total, 'réponse')}`;
    const options = result.rows.map(row => {
        const isWinner = result.isClosed && String(row.id) === String(result.winner);
        const label = `${row.texte} : ${plural(row.count, 'voix')}${row.isMine ? ', ton choix' : ''}${isWinner ? ', choix gardé' : ''}`;
        return `<li><button type="button" class="vote-option${row.isMine ? ' is-mine' : ''}${isWinner ? ' is-winner' : ''}" ${canVote ? actionAttrs('castVote', [vote.id, row.id]) : 'disabled'} aria-pressed="${row.isMine}" aria-label="${esc(label)}">
            <span class="vote-bar" style="width: ${row.percent}%" aria-hidden="true"></span>
            <span class="vote-option-text">${isWinner ? '<i class="fa-solid fa-trophy" aria-hidden="true"></i> ' : row.isMine ? '<i class="fa-solid fa-check" aria-hidden="true"></i> ' : ''}${esc(row.texte)}</span>
            <span class="vote-option-count" aria-hidden="true">${row.count} · ${row.percent} %</span></button></li>`;
    }).join('');
    const actions = [
        result.mine !== null && !result.isClosed ? `<button type="button" class="vote-action" ${actionAttrs('removeMyVote', [vote.id])}>Retirer mon vote</button>` : '',
        `<button type="button" class="vote-action" ${actionAttrs('toggleVoteClosed', [vote.id])}>${result.isClosed ? 'Rouvrir le vote' : 'Terminer le vote'}</button>`,
        commentBadgeHtml('vote', vote.id, vote.question, true, 'vote-action'),
        `<button type="button" class="vote-action is-danger" ${actionAttrs('deleteVote', [vote.id])}>Supprimer</button>`
    ].join('');
    return `<article class="vote-card${result.isClosed ? ' is-closed' : ''}" data-vote-id="${esc(vote.id)}">
        <div class="vote-head"><h3>${esc(vote.question)}</h3><span class="vote-state">${esc(state)}</span></div>
        ${voter ? '' : '<div class="vote-note">Connecte-toi pour voter.</div>'}
        <ul class="vote-options">${options}</ul>
        <div class="vote-actions">${actions}</div>
    </article>`;
}

function renderVotes() {
    const list = document.getElementById('votes-list');
    if (!list) return;
    const votes = (appData.votes || []).filter(vote => vote && Array.isArray(vote.options));
    const voter = currentVoter();
    // Ouverts d'abord, puis les plus récents.
    const sorted = votes.slice().sort((a, b) => Number(Boolean(a.closed)) - Number(Boolean(b.closed)) || String(b.at || '').localeCompare(String(a.at || '')));
    list.innerHTML = sorted.length ? sorted.map(vote => voteCardHtml(vote, voter)).join('')
        : '<div class="empty-state votes-empty"><span class="empty-state-icon"><i class="fa-solid fa-square-poll-vertical" aria-hidden="true"></i></span><h3>Pas encore de vote</h3><div>Propose un choix au groupe : un restaurant, une activité, une date.</div></div>';
}

function voteOptionFieldHtml(index, value = '') {
    return `<div class="input-group vote-option-field"><label for="vote-option-${index}">Choix ${index + 1}</label><input type="text" id="vote-option-${index}" maxlength="${VOTE_LIMITS.option}" value="${esc(value)}" placeholder="${index ? 'Ex. : fruits de mer' : 'Ex. : crêperie du port'}"></div>`;
}

function voteOptionInputs() {
    return [...document.querySelectorAll('#vote-options-fields input')];
}

function openAddVoteModal() {
    if (!requireEditor()) return;
    const question = document.getElementById('vote-question');
    question.value = '';
    clearFieldError(question); // message d'un essai précédent
    document.getElementById('vote-options-fields').innerHTML = [0, 1].map(index => voteOptionFieldHtml(index)).join('');
    document.getElementById('vote-option-add').hidden = false;
    openModal('modal-vote');
}

function addVoteOptionField() {
    const inputs = voteOptionInputs();
    if (inputs.length >= VOTE_LIMITS.maxOptions) return;
    document.getElementById('vote-options-fields').insertAdjacentHTML('beforeend', voteOptionFieldHtml(inputs.length));
    document.getElementById('vote-option-add').hidden = inputs.length + 1 >= VOTE_LIMITS.maxOptions;
    document.getElementById(`vote-option-${inputs.length}`)?.focus();
}

function saveVote() {
    if (!requireEditor()) return;
    const question = document.getElementById('vote-question');
    const inputs = voteOptionInputs();
    const draft = cleanVoteDraft({ question: question.value, options: inputs.map(input => input.value) });
    if (draft.error) {
        const target = draft.field === 'question' ? question : (inputs.find(input => !input.value.trim()) || inputs[0]);
        reportFieldErrors([[target, draft.error]]);
        return;
    }
    appData.votes = [...(appData.votes || []), { id: newItemId(), question: draft.question, options: draft.options.map(texte => ({ id: newItemId(), texte })), at: new Date().toISOString() }];
    saveToLocalStorage();
    renderVotes();
    renderDashboardSummary();
    closeModal('modal-vote');
}

function findVote(voteId) {
    return (appData.votes || []).find(vote => String(vote?.id) === String(voteId));
}

function castVote(voteId, optionId) {
    const vote = findVote(voteId);
    const voter = currentVoter();
    if (!vote || !voter || vote.closed || !requireEditor()) return;
    appData.voteBallots = castBallot(appData.voteBallots, vote, voter, optionId);
    saveToLocalStorage();
    renderVotes();
    renderDashboardSummary();
}

function removeMyVote(voteId) {
    const vote = findVote(voteId);
    const voter = currentVoter();
    if (!vote || !voter || vote.closed || !requireEditor()) return;
    appData.voteBallots = removeBallot(appData.voteBallots, vote, voter);
    saveToLocalStorage();
    renderVotes();
    renderDashboardSummary();
}

async function toggleVoteClosed(voteId) {
    const vote = findVote(voteId);
    if (!vote || !requireEditor()) return;
    let next;
    if (vote.closed) {
        const { closed, ...open } = vote;
        next = open;
    } else {
        const done = closeVote(vote, appData.voteBallots, new Date().toISOString());
        if (done.error) {
            await showMessage({ title: 'Pas encore possible', message: done.error });
            return;
        }
        next = done.vote;
    }
    appData.votes = (appData.votes || []).map(item => (String(item?.id) === String(voteId) ? next : item));
    saveToLocalStorage();
    renderVotes();
    renderDashboardSummary();
}

async function deleteVote(voteId) {
    const vote = findVote(voteId);
    if (!vote || !requireEditor()) return;
    const isSure = await askConfirm({ title: 'Supprimer ce vote ?', message: `« ${vote.question} » et les réponses de tout le groupe seront effacés.`, confirmLabel: 'Supprimer', cancelLabel: 'Garder' });
    if (!isSure || !findVote(voteId)) return;
    appData.votes = (appData.votes || []).filter(item => String(item?.id) !== String(voteId));
    appData.voteBallots = (appData.voteBallots || []).filter(ballot => String(ballot?.vote) !== String(voteId));
    if (appData.commentaires) appData.commentaires = withoutTarget(appData.commentaires, `vote:${voteId}`);
    saveToLocalStorage();
    renderVotes();
    renderDashboardSummary();
}

// --- DOCUMENTS DE VOYAGE (js/documents-voyage.js) ---
// Type, personne et date de fin de validité. Jamais le numéro : le formulaire le refuse.
function travelDocumentRows() {
    const day = value => dateToPickerValue(parsePickerDate(value));
    return documentRows(appData.travelDocuments, { start: day(appData.tripStart), end: day(appData.tripEnd) }, dateToPickerValue(new Date()));
}

function renderTravelDocuments() {
    const list = document.getElementById('documents-list');
    if (!list) return;
    const rows = travelDocumentRows();
    const marks = { alert: 'fa-triangle-exclamation', warn: 'fa-triangle-exclamation', ok: 'fa-circle-check' };
    list.innerHTML = rows.map(({ doc, title, icon, level, text }) => {
        const until = isExpiryDay(doc.expire) ? `Jusqu’au ${parsePickerDate(doc.expire).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })}` : '';
        return `
        <button type="button" class="notebook-row document-row is-${level}" ${actionAttrs('openEditDocument', [doc.id])} aria-haspopup="dialog">
            <span class="notebook-row-icon is-blue" aria-hidden="true"><i class="fa-solid ${icon}"></i></span>
            <span class="notebook-row-copy"><strong>${esc(title)}</strong>${until ? `<small>${esc(until)}</small>` : ''}${text ? `<span class="document-state">${marks[level] ? `<i class="fa-solid ${marks[level]}" aria-hidden="true"></i> ` : ''}${esc(text)}</span>` : ''}</span>
            <i class="fa-solid fa-chevron-right notebook-row-chevron" aria-hidden="true"></i>
        </button>`;
    }).join('') || '<div class="documents-empty">Note la date de fin de ton passeport ou de ton visa : GetReady te prévient s’il expire avant la fin du voyage.</div>';
    document.getElementById('documents-margin').hidden = !rows.some(row => row.isMargin);
}

function openDocumentForm(doc = null) {
    document.getElementById('document-modal-title').textContent = doc ? 'Modifier le document' : 'Ajouter un document';
    document.getElementById('document-edit-id').value = doc?.id ?? '';
    const type = document.getElementById('document-type');
    type.innerHTML = DOCUMENT_TYPES.map(([key, label]) => `<option value="${key}">${esc(label)}</option>`).join('');
    type.value = DOCUMENT_TYPES.some(([key]) => key === doc?.type) ? doc.type : doc ? 'autre' : 'passeport';
    for (const [field, value] of [['name', doc?.nom], ['who', doc?.qui], ['expiry', doc?.expire]]) {
        const input = document.getElementById(`document-${field}`);
        input.value = value || '';
        clearFieldError(input);
    }
    document.getElementById('document-people').innerHTML = (appData.budgetPeople || []).map(name => `<option value="${esc(name)}"></option>`).join('');
    setEditModalDeleteVisible('travelDocuments', Boolean(doc));
    updateDocumentForm();
    openModal('modal-document');
}

function openAddDocument() {
    if (requireEditor()) openDocumentForm();
}

function openEditDocument(id) {
    const doc = (appData.travelDocuments || []).find(item => item.id === id);
    if (doc) openDocumentForm(doc);
}

function updateDocumentForm() {
    document.getElementById('document-name-group').hidden = document.getElementById('document-type').value !== 'autre';
    const expiry = document.getElementById('document-expiry');
    expiry.classList.toggle('is-empty', !expiry.value);
}

function saveTravelDocument() {
    if (!requireEditor()) return;
    const [typeInput, nameInput, whoInput, expiryInput] = ['type', 'name', 'who', 'expiry'].map(field => document.getElementById(`document-${field}`));
    const type = typeInput.value;
    const nom = type === 'autre' ? nameInput.value.trim() : '';
    const qui = whoInput.value.trim();
    const expire = expiryInput.value;
    const noNumber = value => (looksLikeNumber(value) ? 'N’écris pas le numéro du document ici.' : '');
    if (reportFieldErrors([
        [nameInput, type === 'autre' && !nom ? 'Indique le nom du document.' : noNumber(nom)],
        [whoInput, noNumber(qui)],
        [expiryInput, !expire ? 'Indique la date de fin de validité.' : isExpiryDay(expire) ? '' : 'Vérifie l’année.']
    ])) return;
    const editId = document.getElementById('document-edit-id').value;
    const documents = Array.isArray(appData.travelDocuments) ? appData.travelDocuments : (appData.travelDocuments = []);
    const index = editId ? documents.findIndex(item => String(item.id) === editId) : -1;
    const doc = { id: editId ? Number(editId) : newItemId(), type, ...(nom ? { nom } : {}), ...(qui ? { qui } : {}), expire };
    // Supprimé par quelqu'un d'autre pendant la modification : ce qui vient d'être saisi est gardé.
    if (index < 0) documents.push(doc);
    else documents[index] = doc;
    saveToLocalStorage();
    refreshAfterCategoryChange('travelDocuments');
    closeModal('modal-document');
}

// --- CARTE & ADRESSES (sans clé API — iframe Google Maps publique) ---
let mapOrigin = '';
let mapOriginLink = '';
let mapDestination = '';
let mapDestinationLink = '';

function buildMapEmbedUrl(query) {
    return `https://www.google.com/maps?q=${encodeURIComponent(query)}&output=embed`;
}

function buildRouteEmbedUrl(origin, destination) {
    // dirflg=w force l'affichage à pied plutôt qu'en voiture par défaut
    return `https://www.google.com/maps?saddr=${encodeURIComponent(origin)}&daddr=${encodeURIComponent(destination)}&dirflg=w&output=embed`;
}

function buildDirectionsUrl(destination, origin) {
    let url = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destination)}&travelmode=walking`;
    if (origin) url += `&origin=${encodeURIComponent(origin)}`;
    return url;
}

// Essaie d'extraire des coordonnées GPS d'un lien Google Maps déjà collé
// (ex: .../@34.6656,135.5006,17z/... ou !3d..!4d.. ou ?q=lat,lng), ou de
// coordonnées collées telles quelles (ex: copiées via "Copier les
// coordonnées" dans l'appli Maps), pour pointer sur le lieu exact plutôt
// que de re-chercher par son nom. Les liens raccourcis (maps.app.goo.gl)
// ne contiennent aucune coordonnée : voir resolveShortLink.
function extractLatLng(mapsUrl) {
    if (!mapsUrl) return null;
    const trimmed = String(mapsUrl).trim();
    const patterns = [
        /!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/, // le lieu ; « @ » n'est que le centre de l'écran au moment du partage
        /@(-?\d+\.\d+),(-?\d+\.\d+)/,
        /[?&]q=(-?\d+\.\d+),(-?\d+\.\d+)/,
        /^(-?\d{1,3}\.\d+),\s*(-?\d{1,3}\.\d+)$/
    ];
    for (const pattern of patterns) {
        const m = trimmed.match(pattern);
        const lat = m && parseFloat(m[1]);
        const lng = m && parseFloat(m[2]);
        if (m && Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180) {
            return `${m[1]},${m[2]}`;
        }
    }
    return null;
}

function buildDayDirectionsUrl(activities, city, mode = 'walking') {
    const places = (activities || []).map(activity => {
        const coordinates = extractLatLng(activity.lien);
        if (coordinates) return coordinates;
        return [String(activity.texte || '').trim(), String(city || '').trim()].filter(Boolean).join(', ');
    }).filter(Boolean);
    if (!places.length) return '';

    const url = new URL('https://www.google.com/maps/dir/');
    url.searchParams.set('api', '1');
    const supportedModes = ['walking', 'driving', 'bicycling', 'transit'];
    url.searchParams.set('travelmode', supportedModes.includes(mode) ? mode : 'walking');
    if (places.length > 1) url.searchParams.set('origin', places.shift());
    url.searchParams.set('destination', places.pop());
    if (places.length) url.searchParams.set('waypoints', places.join('|'));
    return url.toString();
}

// Construit un lien "ouvrir dans Maps" cliquable à partir d'un champ
// lien/coordonnées : un vrai lien collé est utilisé tel quel, des
// coordonnées collées (ex: 34.9671, 135.7727) sont transformées en lien
// d'itinéraire Google Maps valide plutôt que d'être ignorées.
function mapsOpenLink(value) {
    const url = safeUrl(value);
    if (url) return url;
    const coords = extractLatLng(value);
    return coords ? esc(buildDirectionsUrl(coords)) : '';
}

// Recalcule la carte : trajet si hôtel + destination sont choisis,
// sinon un simple point, sinon une carte de recherche neutre. Pour un
// point unique, le bouton "Itinéraire" ouvre le lien Maps exact
// enregistré plutôt qu'une recherche par nom, s'il existe.
function isShortMapsLink(url) {
    return /^https?:\/\/(maps\.app\.goo\.gl|goo\.gl\/maps)\//i.test(String(url || '').trim());
}

// Lieu exact d'un lien Google Maps court, demandé au relais de GetReady (flight-api/src/map-link.js) : des coordonnées, ou
// l'adresse écrite si Google ne donne qu'elle. Relais absent ou en panne : la carte garde la recherche par nom.
const resolvedLinkCache = {};
async function resolveShortLink(url) {
    const key = String(url || '').trim();
    const endpoint = String(window.CAP_COMMUN_FLIGHT_API_URL || '').trim().replace(/\/$/, '');
    if (!key || !endpoint || DEMO_PREVIEW) return null;
    if (key in resolvedLinkCache) return resolvedLinkCache[key];
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 6000);
    try {
        const response = await fetch(`${endpoint}/api/map-link`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ link: key }),
            signal: controller.signal
        });
        if (!response.ok) return null; // pas retenu : un nouvel essai reste possible
        const { place } = await response.json();
        resolvedLinkCache[key] = typeof place === 'string' && place.trim() ? place.trim().slice(0, 300) : null;
        return resolvedLinkCache[key];
    } catch {
        return null;
    } finally {
        clearTimeout(timeout);
    }
}

function setMapResolvingHint(visible) {
    const hint = document.getElementById('map-resolving-hint');
    if (hint) hint.style.display = visible ? '' : 'none';
}

function refreshMapEmbed() {
    const iframe = document.getElementById('map-embed-iframe');
    const link = document.getElementById('map-directions-link');
    if (!iframe) return;
    iframe.hidden = !mapOrigin && !mapDestination;
    if (link) link.hidden = iframe.hidden;

    let src = '';
    if (mapOrigin && mapDestination) {
        src = buildRouteEmbedUrl(mapOrigin, mapDestination);
        if (link) link.href = buildDirectionsUrl(mapDestination, mapOrigin);
    } else if (mapDestination) {
        src = buildMapEmbedUrl(mapDestination);
        if (link) link.href = mapDestinationLink || buildDirectionsUrl(mapDestination);
    } else if (mapOrigin) {
        src = buildMapEmbedUrl(mapOrigin);
        if (link) link.href = mapOriginLink || buildDirectionsUrl(mapOrigin);
    } else {
        // Aucun lieu choisi : ni carte vide, ni lien qui rouvrirait GetReady (T96).
        iframe.removeAttribute('src');
        link?.removeAttribute('href');
    }
    // Google ne reçoit le lieu que si la carte se voit : Carnet ouvert, rubrique « Infos ».
    if (src && iframe.getClientRects().length && iframe.getAttribute('src') !== src) iframe.src = src;
}

function updateMapFromHotelSelect() {
    const select = document.getElementById('map-hotel-select');
    const opt = select && select.selectedIndex >= 0 ? select.options[select.selectedIndex] : null;
    mapOrigin = select ? select.value : '';
    mapOriginLink = opt ? (opt.dataset.link || '') : '';
    refreshMapEmbed();
    resolveSelectedLinkIfNeeded(select, opt, coords => { mapOrigin = coords; refreshMapEmbed(); });
}

function updateMapFromItinerarySelect() {
    const select = document.getElementById('map-itinerary-select');
    const opt = select && select.selectedIndex >= 0 ? select.options[select.selectedIndex] : null;
    mapDestination = select ? select.value : '';
    mapDestinationLink = opt ? (opt.dataset.link || '') : '';
    refreshMapEmbed();
    resolveSelectedLinkIfNeeded(select, opt, coords => { mapDestination = coords; refreshMapEmbed(); });
}

// Si l'option choisie a un lien raccourci non résolu, tente de récupérer
// les coordonnées exactes en arrière-plan et met à jour la carte une fois
// trouvées (sans bloquer l'affichage immédiat par recherche de nom). Ignore
// le résultat si l'utilisateur a changé de sélection entre-temps.
function resolveSelectedLinkIfNeeded(select, opt, applyCoords) {
    if (!opt || !opt.dataset.link || !isShortMapsLink(opt.dataset.link)) return;
    if (extractLatLng(opt.dataset.link)) return;
    const key = opt.dataset.link.trim();
    const stillSelected = () => select && select.options[select.selectedIndex] === opt;
    if (key in resolvedLinkCache) {
        if (resolvedLinkCache[key] && stillSelected()) applyCoords(resolvedLinkCache[key]);
        return;
    }
    setMapResolvingHint(true);
    resolveShortLink(opt.dataset.link).then(coords => {
        setMapResolvingHint(false);
        if (coords && stillSelected()) applyCoords(coords);
    });
}

function populateHotelMapSelect() {
    const select = document.getElementById('map-hotel-select');
    if (!select) return;
    const previousProgId = select.selectedIndex >= 0 ? select.options[select.selectedIndex].dataset.progId : '';

    let html = '<option value="">Choisir une destination</option>';
    (appData.programme || []).forEach(prog => {
        const nameQuery = `${prog.hotel}, ${prog.ville}`;
        const query = extractLatLng(prog.maps) || nameQuery;
        const rawLink = safeUrl(prog.maps);
        html += `<option value="${esc(query)}" data-link="${rawLink}" data-prog-id="${prog.id}">${esc(prog.ville)} — ${esc(prog.hotel)}</option>`;
    });
    select.innerHTML = html;

    const matchIndex = [...select.options].findIndex(o => o.dataset.progId === previousProgId && previousProgId);
    if (matchIndex >= 0) {
        select.selectedIndex = matchIndex;
    } else if (!mapOrigin && appData.programme && appData.programme.length > 0) {
        select.selectedIndex = 1;
    }
    updateMapFromHotelSelect();
}

// Liste toutes les activités déjà renseignées dans Itinéraire (avec heure et
// journée) pour pouvoir choisir directement une destination sans la retaper.
// Utilise le lien Google Maps propre à l'activité quand il existe.
function populateItineraryMapSelect() {
    const select = document.getElementById('map-itinerary-select');
    if (!select) return;
    const previousValue = select.value;

    let html = '<option value="">-- Choisir une activité --</option>';
    (appData.programme || []).forEach(prog => {
        const activites = (prog.activites || [])
            .filter(act => mapsOpenLink(act.lien)) // uniquement les activités avec un lien Maps ou des coordonnées renseignés
            .slice().sort((a, b) => (a.date + ' ' + a.heure).localeCompare(b.date + ' ' + b.heure));
        activites.forEach(act => {
            const query = extractLatLng(act.lien) || `${act.texte}, ${prog.ville}`;
            const rawLink = safeUrl(act.lien);
            html += `<option value="${esc(query)}" data-link="${rawLink}">${esc(prog.ville)} · ${esc(itineraryDayText(act.date))} ${esc(act.heure)} — ${esc(act.texte)}</option>`;
        });
    });
    select.innerHTML = html;

    if (previousValue && [...select.options].some(o => o.value === previousValue)) {
        select.value = previousValue;
        mapDestinationLink = select.options[select.selectedIndex].dataset.link || '';
    }
}

// --- BILLETS & TICKETS ---
const BILLET_STATUS_LABELS = Object.freeze({
    'a-reserver': 'À réserver',
    confirme: 'Confirmée',
    annule: 'Annulée'
});

function getBilletStatus(billet) {
    return Object.prototype.hasOwnProperty.call(BILLET_STATUS_LABELS, billet?.statut) ? billet.statut : 'confirme';
}

function getBilletStatusLabel(status) {
    return BILLET_STATUS_LABELS[status] || BILLET_STATUS_LABELS.confirme;
}

function formatBilletShareText(billet) {
    const fields = [
        `Statut : ${getBilletStatusLabel(getBilletStatus(billet))}`,
        [billet.date, timeToPickerValue(billet.heure)].filter(Boolean).length
            ? `Date : ${[billet.date, timeToPickerValue(billet.heure)].filter(Boolean).join(' à ')}` : '',
        billet.lieu ? `Lieu : ${billet.lieu}` : '',
        billet.reference ? `Référence : ${billet.reference}` : '',
        billet.notes ? `Notes : ${billet.notes}` : ''
    ].filter(Boolean);
    let safeLink = '';
    try {
        const parsed = new URL(String(billet.lien || '').trim());
        if (parsed.protocol === 'http:' || parsed.protocol === 'https:') safeLink = parsed.href;
    } catch { /* Un lien invalide est simplement omis du partage. */ }
    if (safeLink) fields.push(`Lien : ${safeLink}`);
    return [billet.nom || 'Réservation', ...fields].join('\n');
}

async function shareBillet(id) {
    const billet = (appData.billets || []).find(item => String(item.id) === String(id));
    if (!billet) return;
    const text = formatBilletShareText(billet);
    const status = document.getElementById('billet-share-status');
    try {
        if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
            await navigator.share({ title: billet.nom || 'Réservation GetReady', text });
            if (status) status.textContent = 'La réservation a été partagée.';
            return;
        }
        if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
            await navigator.clipboard.writeText(text);
        } else {
            const field = document.createElement('textarea');
            field.value = text;
            field.setAttribute('readonly', '');
            field.style.position = 'fixed';
            field.style.opacity = '0';
            document.body.appendChild(field);
            field.select();
            const copied = document.execCommand('copy');
            field.remove();
            if (!copied) throw new Error('Copie indisponible');
        }
        if (status) status.textContent = 'Les détails de la réservation ont été copiés.';
    } catch (error) {
        if (error?.name === 'AbortError') return;
        if (status) status.textContent = 'Le partage a échoué. Réessaie ou copie les détails manuellement.';
    }
}

let currentBilletFilters = { query: '', status: 'all', sort: 'date' };

function billetMatchesFilters(billet, filters) {
    const status = getBilletStatus(billet);
    if (filters.status !== 'all' && status !== filters.status) return false;
    const searchable = [billet.nom, billet.date, timeToPickerValue(billet.heure), billet.lieu, billet.reference, billet.notes]
        .filter(Boolean).join(' ');
    return !filters.query || stripAccents(searchable).toLowerCase().includes(stripAccents(filters.query).trim().toLowerCase());
}

function updateBilletFilter(control) {
    const key = control.dataset.billetFilter;
    if (!['query', 'status', 'sort'].includes(key)) return;
    currentBilletFilters = { ...currentBilletFilters, [key]: control.value };
    renderBillets();
}

function resetBilletFilters() {
    currentBilletFilters = { query: '', status: 'all', sort: 'date' };
    const search = document.getElementById('billet-search');
    const status = document.getElementById('billet-status-filter');
    const sort = document.getElementById('billet-sort-filter');
    if (search) search.value = '';
    if (status) status.value = 'all';
    if (sort) sort.value = 'date';
    renderBillets();
}

function showBilletsToBook() {
    currentBilletFilters = { query: '', status: 'a-reserver', sort: 'date' };
    const search = document.getElementById('billet-search');
    const status = document.getElementById('billet-status-filter');
    const sort = document.getElementById('billet-sort-filter');
    if (search) search.value = '';
    if (status) status.value = 'a-reserver';
    if (sort) sort.value = 'date';
    renderBillets();
}

function billetDateForSort(value) {
    return resolveTripDate(value);
}

function sortBillets(billets, sort = 'date') {
    const collator = new Intl.Collator('fr', { sensitivity: 'base', numeric: true });
    return billets.map((billet, index) => ({ billet, index })).sort((a, b) => {
        if (sort === 'name') {
            return collator.compare(a.billet.nom || '', b.billet.nom || '') || a.index - b.index;
        }
        const dateA = billetDateForSort(a.billet.date)?.getTime() ?? Number.POSITIVE_INFINITY;
        const dateB = billetDateForSort(b.billet.date)?.getTime() ?? Number.POSITIVE_INFINITY;
        const timeA = timeToPickerValue(a.billet.heure);
        const timeB = timeToPickerValue(b.billet.heure);
        const minutesA = timeA ? Number(timeA.slice(0, 2)) * 60 + Number(timeA.slice(3, 5)) : Number.POSITIVE_INFINITY;
        const minutesB = timeB ? Number(timeB.slice(0, 2)) * 60 + Number(timeB.slice(3, 5)) : Number.POSITIVE_INFINITY;
        return dateA - dateB || minutesA - minutesB || collator.compare(a.billet.nom || '', b.billet.nom || '') || a.index - b.index;
    }).map(entry => entry.billet);
}

function renderBillets() {
    const list = document.getElementById('billets-list');
    if (!list) return;
    list.innerHTML = '';
    const count = document.getElementById('billet-filter-count');
    const billets = appData.billets || [];
    if (typeof syncFilterToggle === 'function') syncFilterToggle('billet-filter-toggle', currentBilletFilters.status && currentBilletFilters.status !== 'all' ? 1 : 0);

    if (billets.length === 0) {
        if (count) count.textContent = '0 réservation';
        list.innerHTML = `<p class="notebook-empty">Aucune réservation pour le moment.</p>`;
        return;
    }

    const visibleBillets = sortBillets(
        billets.filter(billet => billetMatchesFilters(billet, currentBilletFilters)),
        currentBilletFilters.sort
    );
    if (count) count.textContent = `${visibleBillets.length} sur ${billets.length} réservation${billets.length > 1 ? 's' : ''}`;
    if (visibleBillets.length === 0) {
        list.innerHTML = `<div class="billet-filter-empty" role="status" aria-live="polite"><i class="fa-solid fa-magnifying-glass" aria-hidden="true"></i><span>Aucune réservation ne correspond à ces critères.</span><button type="button" data-action="resetBilletFilters">Effacer les filtres</button></div>`;
        return;
    }

    let html = '';
    visibleBillets.forEach(billet => {
        const lienUrl = safeUrl(billet.lien);
        const lienHtml = lienUrl ? `<a href="${lienUrl}" target="_blank" rel="noopener" class="billet-link">Ouvrir le billet</a>` : '';
        const billetDateTime = [billet.date, timeToPickerValue(billet.heure)].filter(Boolean).join(' · ');
        const status = getBilletStatus(billet);
        // Une ligne par réservation : nom, date et lieu, statut. Le détail
        // (référence, notes, lien, partage, modification) s'ouvre en touchant.
        const meta = [billetDateTime, billet.lieu].filter(Boolean).join(' · ');
        html += `
            <details class="notebook-row billet-row">
                <summary>
                    <span class="notebook-row-icon is-lavender" aria-hidden="true"><i class="fa-solid fa-ticket"></i></span>
                    <span class="notebook-row-copy"><strong>${esc(billet.nom)}</strong>${meta ? `<small>${esc(meta)}</small>` : ''}</span>
                    ${pieceMarkHtml('billets', billet.id)}
                    <span class="billet-status-badge is-${status}">${esc(getBilletStatusLabel(status))}</span>
                    <i class="fa-solid fa-chevron-down notebook-row-chevron" aria-hidden="true"></i>
                </summary>
                <div class="notebook-row-body">
                    ${billet.reference ? `<p class="notebook-row-ref">Réf. ${esc(billet.reference)}</p>` : ''}
                    ${billet.notes ? `<p class="notebook-text">${esc(billet.notes)}</p>` : ''}
                    ${piecesHtml('billets', billet.id)}
                    <div class="notebook-row-actions">
                        ${lienHtml}
                        <button type="button" class="billet-share-button" ${actionAttrs('shareBillet', [billet.id])}><i class="fa-solid fa-share-nodes" aria-hidden="true"></i><span>Partager</span></button>
                        <button type="button" class="notebook-row-edit" ${actionAttrs('openEditBilletModal', [billet.id])}><i class="fa-solid fa-pen" aria-hidden="true"></i> Modifier</button>
                    </div>
                </div>
            </details>
        `;
    });
    list.innerHTML = html;
}

function openAddBilletModal() {
    hideImportNote(document.getElementById('modal-billet'));
    document.getElementById('billet-modal-title').innerText = "Ajouter une réservation";
    setEditModalDeleteVisible('billets', false);
    document.getElementById('billet-edit-id').value = '';
    document.getElementById('billet-nom').value = '';
    document.getElementById('billet-lieu').value = '';
    document.getElementById('billet-date').value = '';
    document.getElementById('billet-heure').value = '';
    document.getElementById('billet-statut').value = 'confirme';
    document.getElementById('billet-reference').value = '';
    document.getElementById('billet-lien').value = '';
    document.getElementById('billet-notes').value = '';
    openModal('modal-billet');
}

function openEditBilletModal(id) {
    hideImportNote(document.getElementById('modal-billet'));
    const billet = appData.billets.find(b => b.id === id);
    if (!billet) return;
    document.getElementById('billet-modal-title').innerText = "Modifier la réservation";
    setEditModalDeleteVisible('billets', true);
    document.getElementById('billet-edit-id').value = billet.id;
    document.getElementById('billet-nom').value = billet.nom || '';
    document.getElementById('billet-lieu').value = billet.lieu || '';
    document.getElementById('billet-date').value = billet.date || '';
    document.getElementById('billet-heure').value = timeToPickerValue(billet.heure);
    document.getElementById('billet-statut').value = getBilletStatus(billet);
    document.getElementById('billet-reference').value = billet.reference || '';
    document.getElementById('billet-lien').value = billet.lien || '';
    document.getElementById('billet-notes').value = billet.notes || '';
    openModal('modal-billet');
}

function saveBillet() {
    if (!requireEditor()) return;
    const editId = document.getElementById('billet-edit-id').value;
    const nom = document.getElementById('billet-nom').value.trim();
    const lieu = document.getElementById('billet-lieu').value.trim();
    const date = dateToBookingValue(document.getElementById('billet-date').value, editId ? appData.billets?.find(b => b.id === parseInt(editId))?.date : '');
    const heure = timeToPickerValue(document.getElementById('billet-heure').value);
    const statut = getBilletStatus({ statut: document.getElementById('billet-statut').value });
    const reference = document.getElementById('billet-reference').value.trim();
    const lien = completeLink(document.getElementById('billet-lien').value);
    const notes = document.getElementById('billet-notes').value.trim();
    if (!nom || lien === null) {
        reportFieldErrors([
            [document.getElementById('billet-nom'), nom ? '' : 'Indique le lieu ou l’activité.'],
            [document.getElementById('billet-lien'), lien === null ? 'Lien non valide. Ex. : https://exemple.fr/billet' : '']
        ]);
        return;
    }
    if (!appData.billets) appData.billets = [];

    const id = editId ? parseInt(editId) : newItemId();
    if (editId) {
        const billet = appData.billets.find(b => b.id === parseInt(editId));
        if (billet) {
            billet.nom = nom;
            billet.lieu = lieu;
            billet.date = date;
            billet.heure = heure;
            billet.statut = statut;
            billet.reference = reference;
            billet.lien = lien;
            billet.notes = notes;
        }
    } else {
        appData.billets.push({ id, nom: nom, lieu, date, heure, statut, reference, lien, notes });
    }

    saveToLocalStorage();
    renderBillets();
    renderDashboardSummary();
    void savePieceDraft('billets', id);
    closeModal('modal-billet');
}

function saveInfo() {
    if (!requireEditor()) return;
    const editId = document.getElementById('info-edit-id').value;
    const titre = document.getElementById('info-title').value.trim();
    const desc = document.getElementById('info-desc').value.trim();
    const lien = completeLink(document.getElementById('info-lien').value);
    if (!titre || lien === null) {
        reportFieldErrors([
            [document.getElementById('info-title'), titre ? '' : 'Indique un titre.'],
            [document.getElementById('info-lien'), lien === null ? 'Lien non valide. Ex. : https://exemple.fr' : '']
        ]);
        return;
    }

    const id = editId ? parseInt(editId) : newItemId();
    if (editId) {
        const info = appData.infos.find(i => i.id === parseInt(editId));
        if (info) {
            info.titre = titre;
            info.desc = desc;
            info.lien = lien;
        }
    } else {
        appData.infos.push({ id, titre: titre, desc: desc, lien });
    }
    saveToLocalStorage();
    renderInfos();
    void savePieceDraft('infos', id);
    closeModal('modal-infos');
}

function refreshAfterCategoryChange(category) {
    if (category === 'programme') {
        buildChecklistSelector();
        renderChecklist();
        renderProgramme();
    }
    if (category === 'checklist') renderChecklist();
    if (category === 'budget') updateBudgetUI();
    if (category === 'infos') renderInfos();
    if (category === 'souvenirs') renderTripReview();
    if (category === 'travelDocuments') {
        renderTravelDocuments();
        renderDashboardSummary();
    }
    if (category === 'billets') {
        renderBillets();
        renderDashboardSummary();
    }
}

function deleteItem(category, id) {
    if (!requireEditor()) return;
    const item = (appData[category] || []).find(entry => entry.id === id);
    if (!item) return;
    const keys = category === 'programme' ? ['programme', 'checklistsJour'] : [category];
    deleteWithUndo(category === 'travelDocuments' ? `Supprimé : « ${documentTitle(item)} »` : deletedLabel(item, 'Supprimé : élément'), keys, () => {
        appData[category] = appData[category].filter(entry => entry.id !== id);
        if (category === 'programme') {
            // La liste de préparatifs propre à cette étape part avec elle.
            if (appData.checklistsJour && appData.checklistsJour[id]) delete appData.checklistsJour[id];
            if (currentChecklistScope === id) {
                currentChecklistScope = 'voyage';
                currentChecklistFilter = 'all';
                currentChecklistSearch = '';
            }
        }
    }, () => refreshAfterCategoryChange(category));
}

// ================= SAVE ACTIONS =================

function itineraryDatesBetween(startValue, endValue, full = usesFullDates()) {
    const start = parsePickerDate(startValue);
    const end = parsePickerDate(endValue);
    if (!start || !end) return [];

    const first = new Date(start.getFullYear(), start.getMonth(), start.getDate());
    let last = new Date(end.getFullYear(), end.getMonth(), end.getDate());
    // Fin avant le début : soit l'étape passe le Nouvel An (« 30 déc. – 2 janv. »),
    // soit les deux dates sans année sont tombées dans deux années différentes
    // (« 15 nov. – 20 nov. » de part et d'autre de la limite des 30 jours). La fin
    // passe l'année suivante ; une vraie erreur (« 25 – 20 janv. ») dépasse alors
    // 60 jours et reste refusée.
    if (last < first) last.setFullYear(last.getFullYear() + 1);
    if (last < first || (last - first) / 86400000 > 60) return [];

    const dates = [];
    for (const day = new Date(first); day <= last; day.setDate(day.getDate() + 1)) {
        dates.push(dateToItineraryValue(dateToPickerValue(day), full));
    }
    return dates;
}

// Fin avant le début d'une étape (T5) : « 25 – 20 janv. ». Comme itineraryDatesBetween, on
// essaie d'abord la fin un an plus tard : « 30 déc. – 2 janv. » passe le Nouvel An et reste
// acceptée ; une vraie erreur dépasse alors 60 jours.
function itineraryEndBeforeStart(startValue, endValue) {
    const start = parsePickerDate(startValue);
    const end = parsePickerDate(endValue);
    if (!start || !end || end >= start) return false;
    const nextYear = new Date(end.getFullYear() + 1, end.getMonth(), end.getDate());
    return nextYear < start || (nextYear - start) / 86400000 > 60;
}

// --- Nouvelles dates d'une étape ou du séjour (T6) ---
// Changer des dates ne supprime jamais une journée ni une activité.
// Étape qui a déjà des journées : même durée → on propose de tout décaler du même nombre de jours ; sinon (ou si la
// personne garde ses journées) on garde les journées, on ajoute celles des nouvelles dates, et on signale celles
// qui tombent dehors. Séjour : on signale les journées hors des nouvelles dates, sans rien déplacer.
// Les dates restent enregistrées au format du séjour (dateToItineraryValue).

// Nombre de jours de « from » (une Date) jusqu'à « value » (« 22 janv. »). Une date sans année est prise dans l'année
// qui la rapproche le plus de « from » : une étape à cheval sur deux années se décale d'un seul bloc.
function itineraryDayOffset(value, from) {
    const date = parsePickerDate(value);
    if (!date || !from) return null;
    const origin = new Date(from.getFullYear(), from.getMonth(), from.getDate());
    if (/^\d{4}-/.test(String(value))) return Math.round((date - origin) / 86400000); // format 2 : l'année est sûre
    const nearest = [-1, 0, 1]
        .map(years => buildCalendarDate(date.getFullYear() + years, date.getMonth(), date.getDate()))
        .filter(Boolean)
        .reduce((best, candidate) => Math.abs(candidate - origin) < Math.abs(best - origin) ? candidate : best);
    return Math.round((nearest - origin) / 86400000);
}

// Ce que deviennent les journées d'une étape si ses dates deviennent newStart – newEnd. Ne modifie rien.
function itineraryStepDayPlan(prog, newStart, newEnd) {
    const days = Array.isArray(prog?.jours) ? prog.jours : [];
    const activities = Array.isArray(prog?.activites) ? prog.activites : [];
    const oldPeriod = itineraryDatesBetween(prog?.dateStart, prog?.dateEnd);
    const newPeriod = itineraryDatesBetween(newStart, newEnd);
    const readableDays = days.filter(day => parsePickerDate(day));
    const outsideDays = newPeriod.length ? readableDays.filter(day => !newPeriod.includes(dateToItineraryValue(day))) : [];
    const activitiesOn = list => activities.filter(activity => list.includes(activity.date)).length;
    const oldStart = parsePickerDate(prog?.dateStart);
    const shift = oldPeriod.length ? itineraryDayOffset(newStart, oldStart) : null;
    // Chaque journée lisible et sa nouvelle date si on décale (« 22 janv. » → « 28 janv. »).
    const moves = new Map();
    if (shift) {
        readableDays.forEach(day => {
            const offset = itineraryDayOffset(day, oldStart);
            if (offset === null) return;
            const moved = new Date(oldStart.getFullYear(), oldStart.getMonth(), oldStart.getDate() + offset + shift);
            moves.set(day, dateToItineraryValue(dateToPickerValue(moved)));
        });
    }
    return {
        oldPeriod, newPeriod, outsideDays, moves, shift,
        outsideActivities: activitiesOn(outsideDays),
        movedDays: moves.size,
        movedActivities: activitiesOn([...moves.keys()]),
        // Même durée : tout peut glisser d'un bloc. Inutile de demander si aucune journée ne sort des nouvelles dates.
        canShift: Boolean(shift) && oldPeriod.length === newPeriod.length && outsideDays.length > 0 && moves.size > 0
    };
}

// « Décaler » : chaque journée et les activités de cette journée prennent leur nouvelle date.
function applyItineraryDayMoves(prog, moves) {
    prog.jours = [...new Set((prog.jours || []).map(day => moves.get(day) ?? day))];
    (prog.activites || []).forEach(activity => {
        if (moves.has(activity.date)) activity.date = moves.get(activity.date);
    });
}

// Sans décalage : on garde toutes les journées et on ajoute celles des nouvelles dates. Une journée de l'ancienne
// période que la personne avait supprimée ne revient pas (comme pour T69).
function addNewItineraryDays(prog, plan) {
    const present = new Set((prog.jours || []).map(day => dateToItineraryValue(day)));
    const added = plan.newPeriod.filter(day => !plan.oldPeriod.includes(day) && !present.has(day));
    prog.jours = [...(prog.jours || []), ...added];
}

// « 1 journée et 2 activités » ; plural : faut-il accorder au pluriel (« sont », « elles ») ?
function itineraryCountPhrase(days, activities) {
    const dayText = `${days} journée${days > 1 ? 's' : ''}`;
    return {
        text: activities ? `${dayText} et ${activities} activité${activities > 1 ? 's' : ''}` : dayText,
        plural: days > 1 || activities > 0
    };
}

function itineraryShiftQuestion(prog, plan, newStart, newEnd) {
    const days = plan.movedDays;
    const activities = plan.movedActivities;
    const what = days === 1 ? 'la journée' : `les ${days} journées`;
    const their = activities ? ` et ${days === 1 ? 'ses' : 'leurs'} ${activities} activité${activities > 1 ? 's' : ''}` : '';
    const amount = Math.abs(plan.shift);
    const when = `${amount} jour${amount > 1 ? 's' : ''} plus ${plan.shift > 0 ? 'tard' : 'tôt'}`;
    // « 28 – 29 janv. » finit déjà par un point : pas de second point.
    const range = shortItineraryRange(newStart, newEnd);
    return {
        title: `Décaler aussi ${what}${their} ?`,
        message: `${prog.ville || 'L’étape'} passe au ${range}${range.endsWith('.') ? '' : '.'} Décaler : tout passe ${when}. Garder les journées : elles restent à leur date, et les journées qui manquent sont ajoutées. Rien n’est supprimé.`,
        confirmLabel: 'Décaler',
        cancelLabel: 'Garder les journées'
    };
}

function itineraryStepOutsideMessage(plan) {
    const { text, plural } = itineraryCountPhrase(plan.outsideDays.length, plan.outsideActivities);
    return {
        title: 'Journées hors des nouvelles dates',
        message: plural
            ? `${text} sont hors des nouvelles dates : elles sont gardées, tu peux les déplacer ou les supprimer. Elles sont signalées dans l’itinéraire.`
            : `${text} est hors des nouvelles dates : elle est gardée, tu peux la déplacer ou la supprimer. Elle est signalée dans l’itinéraire.`
    };
}

// Une journée hors des dates : 'trip' (hors des dates du séjour), 'step' (dans le séjour mais hors des dates de son
// étape) ou '' (dans les dates, ou date illisible : on ne peut pas savoir).
const ITINERARY_OUTSIDE_LABELS = { trip: 'hors des dates du séjour', step: 'hors des dates de l’étape' };

function itineraryDayOutside(prog, day, data = appData) {
    const date = resolveTripDate(day, data);
    if (!date) return '';
    const start = parseExactDate(data?.tripStart);
    const end = parseExactDate(data?.tripEnd);
    if ((start && date < start) || (end && date > end)) return 'trip';
    const period = itineraryDatesBetween(prog?.dateStart, prog?.dateEnd);
    return period.length && !period.includes(dateToItineraryValue(day)) ? 'step' : '';
}

// Journées et activités de l'itinéraire hors des dates du séjour, et les étapes concernées.
function itineraryDaysOutsideTrip(data = appData) {
    const result = { days: 0, activities: 0, steps: [] };
    (data?.programme || []).forEach(prog => {
        const outside = (prog.jours || []).filter(day => itineraryDayOutside(prog, day, data) === 'trip');
        if (!outside.length) return;
        result.days += outside.length;
        result.activities += (prog.activites || []).filter(activity => outside.includes(activity.date)).length;
        result.steps.push(prog.ville || 'Étape sans nom');
    });
    return result;
}

function itineraryTripOutsideMessage(outside) {
    const { text, plural } = itineraryCountPhrase(outside.days, outside.activities);
    return {
        title: 'Journées hors des dates du séjour',
        message: `${text} de l’itinéraire (${outside.steps.join(', ')}) ${plural ? 'sont' : 'est'} hors des nouvelles dates du séjour. Rien n’a été déplacé : tu peux ${plural ? 'les' : 'la'} déplacer ou ${plural ? 'les' : 'la'} supprimer dans l’itinéraire, où ${plural ? 'elles sont signalées' : 'elle est signalée'}.`
    };
}

// Message montré une fois la fenêtre refermée (fin de son animation) : le focus revient ensuite au bon endroit.
function showMessageAfterModal(options) {
    window.setTimeout(() => showMessage(options), shouldReduceMotion() ? 0 : 230);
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

function initializeApp() {
    document.body.dataset.page = 'accueil';
    document.body.classList.add('is-editor');
    applyAppearancePreferences();
    window.matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', () => {
        if (readDeviceAppearance().colorMode === 'auto') applyAppearancePreferences();
    });
    window.matchMedia('(min-width: 601px)').addEventListener('change', () => {
        if (document.body.dataset.page === 'accueil') applyAppearancePreferences();
    });
    if (DEMO_PREVIEW) {
        // Vols inventés : ne pas les attribuer à un vrai fournisseur.
        document.querySelectorAll('.flight-source').forEach(line => { line.hidden = true; });
        document.body.classList.add('demo-preview');
        document.getElementById('demo-banner')?.removeAttribute('hidden');
        // La démo n'est jamais enregistrée en ligne : on ne le laisse pas croire (Réglages → Copie de secours).
        const backupSummary = document.querySelector('.trip-backup-summary');
        if (backupSummary) backupSummary.textContent = 'Démo : rien n’est enregistré en ligne, tes essais restent dans ce navigateur.';
        renderDashboardTrips({
            trips: [{ ownerUid: 'demo-local', tripId: 'demo', title: appData.tripTitle, tripStart: appData.tripStart, tripEnd: appData.tripEnd, destination: appData.programme?.[0]?.ville || '', isOwner: true, demo: true }],
            selected: { ownerUid: 'demo-local', tripId: 'demo' },
            complete: true
        });
    }
    updateCountdown();
    renderTodayCard();
    renderVols();
    renderTransports();
    renderProgramme();
    buildChecklistSelector();
    renderChecklist();
    updateBudgetUI();
    renderDashboardSummary();
    renderInfos();
    renderVotes();
    renderWishlist();
    renderTravelDocuments();
    renderCountries();
    renderReviewCard();
    renderBillets();
    fetchExchangeRate();
    animatePageEntrance(document.getElementById('page-accueil'));
}

// Ordre du clavier et de lecture (T19) : menu à gauche sur ordinateur, donc avant le contenu ; barre du bas sur
// téléphone et tablette, donc après. Sa position à l'écran vient du CSS (position: fixed), elle ne change pas.
function placeNavigation(isWide) {
    const nav = document.querySelector('.nav-bar');
    const main = document.getElementById('main-content');
    if (!nav || !main) return;
    const focused = nav.contains(document.activeElement) ? document.activeElement : null;
    if (isWide) main.before(nav); else main.after(nav);
    focused?.focus({ preventScroll: true });
}

function watchNavigationPlace() {
    const wide = window.matchMedia('(min-width: 1080px)');
    placeNavigation(wide.matches);
    wide.addEventListener('change', event => placeNavigation(event.matches));
}

document.addEventListener('DOMContentLoaded', watchNavigationPlace, { once: true });
document.addEventListener('DOMContentLoaded', watchKeyboard, { once: true });
document.addEventListener('DOMContentLoaded', initializeApp, { once: true });
document.addEventListener('DOMContentLoaded', () => renderSyncPill({ state: syncPillState('', '', false) }), { once: true });

function actionAttrs(action, args = [], options = {}) {
    const attributes = [
        `data-action="${esc(action)}"`,
        `data-action-args="${esc(JSON.stringify(args))}"`
    ];
    if (options.event) attributes.push(`data-action-event="${esc(options.event)}"`);
    if (options.target) attributes.push('data-action-target');
    if (options.value) attributes.push('data-action-value');
    if (options.eventObject) attributes.push('data-action-event-object');
    if (options.preventDefault) attributes.push('data-action-prevent-default');
    return attributes.join(' ');
}

function datePickerPairHtml(id, value = '', placeholder = 'Ex. : 16 avr.') {
    const pickerId = `${id}-picker`;
    return `<div class="picker-pair date-picker-pair compact">
        <input type="text" id="${esc(id)}" value="${esc(value)}" placeholder="${esc(placeholder)}" aria-label="Saisir une date" data-action="syncDateText" data-action-event="input" data-action-target data-date-picker="${esc(pickerId)}">
        <label class="picker-companion"><span>Choisir</span><input type="date" id="${esc(pickerId)}" data-action="syncDatePicker" data-action-event="change" data-action-target data-date-text="${esc(id)}" aria-label="Choisir une date"></label>
    </div>`;
}

function timePickerPairHtml(id, value = '', placeholder = '09:15', required = false, label = 'Saisir une heure', caption = '') {
    const pickerId = `${id}-picker`;
    return `<div class="picker-pair time-picker-pair compact"${caption ? ` data-caption="${esc(caption)}"` : ''}>
        <input type="text" id="${esc(id)}" value="${esc(value)}" placeholder="${esc(placeholder)}" aria-label="${esc(label)}"${required ? ' aria-required="true"' : ''} data-action="syncTimeText" data-action-event="input" data-action-target data-time-picker="${esc(pickerId)}">
        <label class="picker-companion"><span>Choisir</span><input type="time" id="${esc(pickerId)}" data-action="syncTimePicker" data-action-event="change" data-action-target data-time-text="${esc(id)}" aria-label="Choisir une heure"></label>
    </div>`;
}

function handleBudgetPersonEnter(event) {
    if (event.key === 'Enter') {
        event.preventDefault();
        addBudgetPerson();
    } else clearFieldError(event.target);
}

function handleGlobalKeydown(event) {
    if (event.key !== 'Escape') return;
    // Une fenêtre de l'appli (question, message de js/dialogs.js) est ouverte par-dessus : Échap ne ferme qu'elle.
    // Elle est encore ouverte pendant ce keydown ; son événement « cancel » vient juste après.
    if (document.getElementById('app-dialog')?.open) return;
    const modal = document.querySelector('.modal.active');
    if (modal) closeModal(modal.id);
}

// Ferme une fenêtre de choix et ouvre la suivante. La fermeture étant animée,
// le focus revient d'abord sur le bouton d'origine : il ne quitte plus la
// nouvelle fenêtre 220 ms plus tard, et y reviendra quand elle se fermera.
function replaceModal(fromId, openNext) {
    const from = document.getElementById(fromId);
    const returnTo = from?.returnFocusElement;
    if (from) from.returnFocusElement = null;
    closeModal(fromId);
    if (returnTo?.isConnected) returnTo.focus({ preventScroll: true });
    openNext();
}

function chooseAddType(type) {
    replaceModal('modal-choose-type', () => {
        if (type === 'vol') openAddVolModal();
        else openAddTransportModal();
    });
}

function chooseAddInfoType(type) {
    replaceModal('modal-choose-info-type', () => {
        if (type === 'info') openAddInfoModal();
        else openAddBilletModal();
    });
}

// Bouton « Ajouter » de la barre du haut : un seul point d'entrée pour tout
// ajouter. On ouvre la page concernée, puis son formulaire, pour que la
// personne voie ensuite où son ajout a été rangé.
const QUICK_ADD_TARGETS = {
    activite: { tab: 'programme', open: () => openItineraryEditor() },
    preparatif: { tab: 'checklist', open: () => openModal('modal-checklist') },
    depense: { tab: 'budget', open: () => openAddBudgetModal() },
    billet: { tab: 'infos', notebook: 'reservations', open: () => openAddBilletModal() },
    info: { tab: 'infos', notebook: 'infos', open: () => openAddInfoModal() },
    trajet: { tab: 'infos', notebook: 'vols', open: () => openModal('modal-choose-type') },
    import: { tab: null, open: () => openImportReservation() },
    sejour: { tab: null, open: () => startNewTrip() }
};

function quickAdd(kind) {
    const target = QUICK_ADD_TARGETS[kind];
    if (!target) return;
    replaceModal('modal-quick-add', () => {
        if (target.tab) switchDashboardTab(target.tab);
        if (target.notebook) switchNotebookTab(target.notebook);
        target.open();
    });
}

// La suppression d'une dépense se fait depuis sa fenêtre de modification,
// comme sur iPhone : la liste reste lisible, sans croix sur chaque ligne.
const EDIT_MODAL_DELETE = {
    budget: { modal: 'modal-budget', input: 'bud-edit-id', button: 'bud-delete' },
    billets: { modal: 'modal-billet', input: 'billet-edit-id', button: 'billet-delete' },
    infos: { modal: 'modal-infos', input: 'info-edit-id', button: 'info-delete' },
    travelDocuments: { modal: 'modal-document', input: 'document-edit-id', button: 'document-delete' },
    souvenirs: { modal: 'modal-memory', input: 'memory-edit-id', button: 'memory-delete' },
    // Vols et trajets (choix de Mohamed, 19/12/2026) : rangés par position, sans identifiant pour les vols.
    vols: { modal: 'modal-vol', input: 'vol-edit-index', button: 'vol-delete', removeAt: deleteVol },
    transports: { modal: 'modal-transport', input: 'transport-edit-id', button: 'transport-delete', removeAt: deleteTransport }
};
let openedTravel = '';

function setEditModalDeleteVisible(category, visible, travel = null) {
    const button = document.getElementById(EDIT_MODAL_DELETE[category]?.button || '');
    if (button) button.hidden = !visible;
    openedTravel = travel ? JSON.stringify(travel) : '';
}

// Position du vol ou du trajet ouvert. La liste a pu changer pendant ce temps (séjour partagé) : on compare son contenu,
// pour ne jamais supprimer celui d'à côté.
function openedTravelIndex(category, value) {
    const list = appData[category] || [];
    const isOpened = entry => JSON.stringify(entry) === openedTravel;
    const index = value === '' ? -1 : Number(value);
    return isOpened(list[index]) ? index : list.findIndex(isOpened);
}

function reportTravelChanged(modalId) {
    closeModal(modalId);
    showMessageAfterModal({ title: 'Rien n’a été supprimé', message: 'Le séjour a changé pendant que cette fenêtre était ouverte. Rouvre la carte, puis réessaie.' });
}

function deleteFromEditModal(category) {
    const config = EDIT_MODAL_DELETE[category];
    if (!config) return;
    const value = document.getElementById(config.input)?.value;
    const index = config.removeAt ? openedTravelIndex(category, value) : -1;
    const item = config.removeAt ? appData[category]?.[index] : (appData[category] || []).find(entry => String(entry.id) === String(value));
    if (!item) {
        if (config.removeAt) reportTravelChanged(config.modal);
        return;
    }
    replaceModal(config.modal, () => {
        const place = keepFocus(() => (config.removeAt ? config.removeAt(index) : deleteItem(category, item.id)));
        if (pendingUndo) pendingUndo.origin = place;
    });
}

// Filtres repliés derrière un bouton ; le bouton indique combien sont actifs.
function toggleListFilters(button) {
    const panel = document.getElementById(button?.getAttribute('aria-controls') || '');
    if (!panel) return;
    panel.hidden = !panel.hidden;
    button.setAttribute('aria-expanded', String(!panel.hidden));
}

function syncFilterToggle(toggleId, activeCount) {
    const toggle = document.getElementById(toggleId);
    if (!toggle) return;
    const label = toggle.querySelector('span');
    if (label) label.textContent = activeCount ? `Filtres (${activeCount})` : 'Filtres';
    toggle.classList.toggle('is-active', activeCount > 0);
}

// Carnet : trois rubriques (réservations, vols et transports, infos utiles)
// affichées une à la fois, comme les onglets segmentés de la référence.
const NOTEBOOK_TABS = ['reservations', 'vols', 'infos', 'votes'];

function switchNotebookTab(tab) {
    const next = NOTEBOOK_TABS.includes(tab) ? tab : 'reservations';
    const page = document.getElementById('page-infos');
    if (page) page.dataset.notebookTab = next;
    document.querySelectorAll('[data-notebook-choice]').forEach(button => {
        button.setAttribute('aria-pressed', String(button.dataset.notebookChoice === next));
    });
    refreshMapEmbed();
}

function editTripFromSwitcher() {
    replaceModal('modal-trip-switcher', () => openEditTripModal());
}

// All UI actions are routed through one delegated listener. No HTML expression
// is evaluated; each action is looked up in this explicit allowlist.
const ACTIONS = {
    saveProfile,
    chooseTripModel,
    openCountryChoice,
    saveCountryChoice,
    openTripReview,
    openMemory,
    saveMemory,
    shareSettlements,
    openTripIdeas,
    renderTripIdeas,
    toggleTripIdea,
    toggleAllTripIdeas,
    addTripIdeas,
    openAddDocument,
    openEditDocument,
    updateDocumentForm,
    saveTravelDocument,
    setItineraryView,
    filterTripMap,
    openPlaceModal,
    searchPlace,
    choosePlace,
    placeByHand,
    cancelPlaceByHand,
    showStayAddress,
    updateCurrencyConverter,
    swapCurrencies,
    setBudgetBaseCurrency,
    setTravelBackground,
    setColorMode,
    toggleSidebar,
    setMotionPreference,
    toggleMotionPreference,
    resetAppearance,
    syncDateText,
    syncDatePicker,
    syncTimeText,
    syncTimePicker,
    // Shared navigation and dialogs
    switchDashboardTab,
    switchTab,
    openDashboardReservations,
    openTripSwitcherOrEdit,
    openSyncStatus,
    checkService,
    copyServiceInfo,
    reloadForUpdate,
    lireEmailReservation,
    choisirTypeImport,
    ouvrirImportReservation,
    startNewTrip,
    resetDemoScenario,
    openEditTripModal,
    saveTripDates,
    closeModal,
    saveChecklist,
    updateChecklistScopeVisibility,
    saveProgramme,
    openModal,
    chooseAddType,
    chooseAddInfoType,
    quickAdd,
    editTripFromSwitcher,
    shiftDashboardCalendar,
    pickCalendarDate,
    cancelCalendarPick,
    deleteFromEditModal,
    toggleListFilters,
    undoLastDelete,
    addChecklistInline,
    addActivityForDay,
    switchNotebookTab,
    parseVolPasteText,
    searchFlightByNumber,
    selectFlightLookupResult,
    addBudgetPerson,
    handleBudgetPersonEnter,
    updateMapFromHotelSelect,
    updateMapFromItinerarySelect,
    // Flights and other transport
    toggleVolExpand,
    openAddVolModal,
    openEditVolModal,
    saveVol,
    toggleTransportExpand,
    openAddTransportModal,
    openEditTransportModal,
    saveTransport,
    // Itinerary and checklists
    openDashboardTrip,
    openDashboardChecklist,
    openDashboardActivity,
    openAddProgrammeModal,
    openItineraryEditor,
    openAddProgrammeFromEditor,
    openEditProgrammeModal,
    selectItineraryDestination,
    selectItineraryDay,
    showStageOnMap,
    openTripBook,
    showTripsPage,
    openTripFromPage,
    toggleTripArchive,
    openCopyTrip,
    createTripCopy,
    openBudgetLimits,
    updateBudgetLimitsNote,
    saveBudgetLimits,
    renderTripWizardTasks,
    setTripWizardStop,
    addTripWizardStop,
    removeTripWizardStop,
    updateTripWizardDates,
    toggleTripWizardTask,
    toggleAllTripWizardTasks,
    previousTripWizardStep,
    nextTripWizardStep,
    updateTripBookChoices,
    createTripBook,
    createBudgetReport,
    openMoveActivity,
    chooseActivityDay,
    changeItineraryRouteMode,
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
    saveEditActivite,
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
    // Budget, notes and reservations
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
    openAddInfoModal,
    openAddVoteModal,
    openComments,
    togglePushReminders,
    togglePushGroup,
    sendComment,
    handleCommentEnter,
    deleteComment,
    toggleCommentThumb,
    addWish,
    handleWishEnter,
    editWish,
    deleteWish,
    openPlaceWish,
    openVoteFromWishes,
    addVoteOptionField,
    saveVote,
    castVote,
    removeMyVote,
    toggleVoteClosed,
    deleteVote,
    openEditInfoModal,
    openAddBilletModal,
    openEditBilletModal,
    saveBillet,
    updateBilletFilter,
    resetBilletFilters,
    shareBillet,
    sortBillets,
    exportBilletsCsv,
    saveInfo,
    exportTripBackup,
    exportItineraryCalendar,
    exportBudgetCsv,
    importTripBackup,
    restoreTripBeforeImport,
    convertTripDates,
    deleteItem,
    // Photos et fichiers joints (js/pieces.js)
    pickPiece,
    addPieces,
    removePiece,
    openPiece,
    sharePiece,
    // Photo de l'écran de connexion (js/photo-connexion.js)
    pickLoginPhoto,
    setLoginPhoto,
    resetLoginPhoto,
};

// --- LECTURE SEULE ---
// Seules ces actions restent permises : elles ne modifient pas le séjour ouvert (regarder, trier, exporter, réglages de
// l'appareil, créer ou copier un séjour à soi, ranger le séjour pour soi). Toute autre action, même ajoutée plus tard,
// est refusée et son bouton caché.
const READ_ONLY_ACTIONS = new Set([
    'saveProfile', 'chooseTripModel', 'openTripReview', 'shareSettlements', 'setItineraryView', 'filterTripMap',
    'showStayAddress', 'updateCurrencyConverter', 'swapCurrencies', 'setColorMode', 'toggleSidebar',
    'setMotionPreference', 'toggleMotionPreference', 'resetAppearance', 'syncDateText', 'syncDatePicker', 'syncTimeText',
    'syncTimePicker', 'switchDashboardTab', 'switchTab', 'openDashboardReservations', 'openTripSwitcherOrEdit', 'openSyncStatus',
    'checkService', 'copyServiceInfo', 'reloadForUpdate',
    'startNewTrip', 'resetDemoScenario', 'closeModal', 'shiftDashboardCalendar', 'pickCalendarDate', 'cancelCalendarPick',
    'toggleListFilters', 'switchNotebookTab', 'updateMapFromHotelSelect', 'updateMapFromItinerarySelect',
    'toggleVolExpand', 'toggleTransportExpand', 'openDashboardTrip', 'openDashboardChecklist', 'openDashboardActivity',
    'selectItineraryDestination', 'selectItineraryDay', 'showStageOnMap', 'openTripBook', 'showTripsPage',
    'openTripFromPage', 'toggleTripArchive', 'openCopyTrip', 'createTripCopy', 'renderTripWizardTasks',
    'setTripWizardStop', 'addTripWizardStop', 'removeTripWizardStop', 'updateTripWizardDates', 'toggleTripWizardTask',
    'toggleAllTripWizardTasks', 'previousTripWizardStep', 'nextTripWizardStep', 'updateTripBookChoices',
    'createTripBook', 'createBudgetReport', 'changeItineraryRouteMode', 'switchChecklistScope', 'switchChecklistFilter',
    'setChecklistSearch', 'resetChecklistFilters', 'toggleChecklistCategory', 'updateBudgetFilter', 'resetBudgetFilters',
    'openComments', 'updateBilletFilter', 'resetBilletFilters', 'shareBillet', 'sortBillets', 'exportBilletsCsv',
    'exportTripBackup', 'exportItineraryCalendar', 'exportBudgetCsv', 'openPiece', 'sharePiece', 'pickLoginPhoto',
    'setLoginPhoto', 'resetLoginPhoto', 'togglePushReminders', 'togglePushGroup'
]);

// Page d'un lien de lecture : pas de compte, donc ni autres séjours, ni copie, ni nouveau séjour.
const READ_LINK_BLOCKED = new Set(['startNewTrip', 'showTripsPage', 'openTripFromPage', 'openDashboardTrip', 'toggleTripArchive',
    'openCopyTrip', 'createTripCopy', 'openTripSwitcherOrEdit', 'resetDemoScenario', 'chooseTripModel', 'togglePushReminders', 'togglePushGroup']);

// Les boutons des actions refusées sont cachés ; les cases et listes restent visibles (on voit ce qui est coché),
// sans réagir. Règle écrite ici, à partir de la liste : une action ajoutée plus tard est cachée d'office.
(function addReadOnlyStyles() {
    const blocked = Object.keys(ACTIONS).filter(name => !READ_ONLY_ACTIONS.has(name)).map(name => `[data-action="${name}"]`).join(', ');
    const style = document.createElement('style');
    style.id = 'read-only-styles';
    const linkBlocked = [...READ_LINK_BLOCKED].map(name => `[data-action="${name}"]`).join(', ');
    style.textContent = `body.is-read-only :is(${blocked}):not(input, select, textarea) { display: none !important; }
body.is-read-only :is(${blocked}):is(input, select, textarea) { pointer-events: none; }
body.read-link-view :is(${linkBlocked}):not(.app-topbar-trip) { display: none !important; }`;
    document.head.append(style);
})();

function setReadOnlyTrip(value) {
    const next = (typeof READ_LINK_VIEW !== 'undefined' && READ_LINK_VIEW) || (Boolean(value) && !DEMO_PREVIEW);
    if (next === isReadOnlyTrip) return;
    isReadOnlyTrip = next;
    document.body.classList.toggle('is-read-only', next);
    const note = document.getElementById('read-only-note');
    if (note) note.hidden = !next;
    if (document.getElementById('modal-comments')?.classList.contains('active')) renderComments();
    renderSyncPill({});
}

// Page d'un lien de lecture : état de la lecture (js/firebase-sync.js), puis le séjour en lecture seule.
const READ_LINK_MESSAGES = {
    loading: ['Ouverture du séjour partagé…', ''],
    missing: ['Ce lien ne montre plus rien', 'La personne qui organise le séjour l’a coupé, ou il a expiré (30 jours après la fin du séjour). Demande-lui un nouveau lien.'],
    offline: ['Impossible d’ouvrir le séjour pour le moment', 'Il faut Internet pour ouvrir un séjour partagé par lien. Vérifie ta connexion, puis recharge la page.']
};
if (READ_LINK_VIEW) {
    document.body.classList.add('read-link-view');
    document.body.dataset.readLink = 'loading';
    const text = document.querySelector('#read-only-note span');
    if (text) text.innerHTML = '<strong>Séjour partagé par lien.</strong> Tu le vois sans compte, sans pouvoir le modifier.';
    setReadOnlyTrip(true);
    // Le nom du séjour reste en haut, sans rien ouvrir (pas d'autres séjours sans compte).
    document.getElementById('app-topbar-trip')?.setAttribute('aria-disabled', 'true');
    window.addEventListener('getready:read-link', event => {
        const state = event.detail?.state || 'missing';
        document.body.dataset.readLink = state;
        const box = document.getElementById('read-link-state');
        const [title, message] = READ_LINK_MESSAGES[state] || ['', ''];
        if (box) {
            box.hidden = state === 'ready';
            box.querySelector('h2').textContent = title;
            box.querySelector('div').textContent = message;
        }
        if (state === 'ready') {
            renderDashboardTrips({
                trips: [{ ownerUid: 'lien', tripId: 'lien', title: appData.tripTitle, tripStart: appData.tripStart, tripEnd: appData.tripEnd, destination: appData.programme?.[0]?.ville || '', isOwner: false, role: 'viewer' }],
                selected: { ownerUid: 'lien', tripId: 'lien' },
                complete: true
            });
        }
    });
}

function dispatchAction(event, control) {
    const handler = ACTIONS[control.dataset.action];
    if (typeof handler !== 'function') return;
    if ((typeof READ_LINK_VIEW !== 'undefined' && READ_LINK_VIEW) && READ_LINK_BLOCKED.has(control.dataset.action)) return;
    if (isReadOnlyTrip && !READ_ONLY_ACTIONS.has(control.dataset.action)) {
        if (control.type === 'checkbox' || control.type === 'radio') control.checked = !control.checked;
        if (event.type === 'click' || event.type === 'change' || (event.type === 'keydown' && event.key === 'Enter')) showReadOnlyMessage();
        return;
    }

    let args;
    try { args = JSON.parse(control.dataset.actionArgs || '[]'); }
    catch { return; }
    if (control.hasAttribute('data-action-target')) args.push(control);
    if (control.hasAttribute('data-action-value')) args.push(control.value);
    if (control.hasAttribute('data-action-event-object')) args.push(event);
    if (control.hasAttribute('data-action-prevent-default')) event.preventDefault();
    // Pendant la frappe, le champ reste en place : rien à retrouver.
    if (event.type === 'input') { handler(...args); return; }
    const before = describeFocus(document.activeElement);
    const undoBefore = pendingUndo;
    const keyboard = event.type === 'keydown' || (event.type === 'click' && event.detail === 0);
    const settle = () => settleFocus(before, undoBefore, keyboard);
    const result = handler(...args);
    settle();
    if (typeof result?.finally === 'function') void result.finally(settle);
}

// Après une action : le focus reste là où la personne travaille (T18).
function settleFocus(before, undoBefore, keyboard) {
    const undone = undoBefore && !pendingUndo && before?.element?.closest('#undo-toast');
    if (undone) {
        // « Annuler » : on revient sur l'élément remis, celui qui avait servi à supprimer.
        findFocus(undoBefore.origin)?.focus({ preventScroll: true });
        return;
    }
    // Une fenêtre qui se ferme rend elle-même le focus à la fin de son animation (closeModal).
    if (before && isFocusLost() && !document.querySelector('.modal.is-closing')) findFocus(before)?.focus({ preventScroll: !keyboard });
    if (pendingUndo && pendingUndo !== undoBefore) {
        if (!pendingUndo.origin) pendingUndo.origin = before;
        if (keyboard && !undoToastHasFocus()) focusUndoToast();
    }
}

for (const eventType of ['input', 'change']) {
    document.addEventListener(eventType, event => clearFieldErrorOnEdit(event.target));
}

for (const eventType of ['click', 'change', 'input', 'keydown']) {
    document.addEventListener(eventType, event => {
        const origin = event.target instanceof Element ? event.target : event.target?.parentElement;
        const control = origin?.closest('[data-action]');
        if (!control) return;
        if (event.type === 'keydown' && control.hasAttribute('data-action-keyboard')) {
            if (event.key !== 'Enter' && event.key !== ' ') return;
            event.preventDefault(); // Espace ferait aussi défiler la page (T58)
            dispatchAction(event, control);
            return;
        }
        if ((control.dataset.actionEvent || 'click') !== event.type) return;
        if (event.type === 'click') {
            // Double appui sur « Enregistrer » : la fenêtre qui se ferme (220 ms) ne doit pas enregistrer une seconde fois.
            const modal = control.closest('.modal');
            if (modal && (!modal.classList.contains('active') || modal.classList.contains('is-closing'))) return;
            const nestedInteractive = origin.closest('a, button, input, select, textarea, [contenteditable="true"]');
            if (nestedInteractive && nestedInteractive !== control && control.contains(nestedInteractive) && !nestedInteractive.hasAttribute('data-action')) return;
        }
        dispatchAction(event, control);
    });
}

// Les taux de change sont redemandés dès que la connexion revient (T111).
window.addEventListener('online', () => { fetchExchangeRate(); });

// Bouton calendrier ou horloge (T28) : le champ natif est transparent, sans sa petite icône ; on ouvre son sélecteur au
// clic, et avec Entrée ou Espace. Au doigt, le téléphone l'ouvre déjà tout seul.
function openNativePicker(input) {
    try { input.showPicker(); } catch { /* ancien navigateur : le champ texte reste utilisable */ }
}

document.addEventListener('click', event => {
    const input = event.target?.closest?.('.picker-companion > input');
    if (input && !window.matchMedia('(pointer: coarse)').matches) openNativePicker(input);
});

document.addEventListener('keydown', event => {
    const input = event.target?.closest?.('.picker-companion > input');
    if (!input || !['Enter', ' '].includes(event.key)) return;
    event.preventDefault();
    openNativePicker(input);
});

// Entrée valide le formulaire où l'on écrit, comme dans les fenêtres de l'appli (T41). Le champ « Numéro de vol » lance
// la recherche ; dans une zone de texte, Entrée passe à la ligne.
function enterButtonFor(input) {
    if (input.id === 'vol-lookup-number') return document.getElementById('vol-flight-search');
    if (input.id === 'cloud-invite-email') return document.getElementById('cloud-create-invite');
    const row = input.closest('.itinerary-editor-add-row, .itinerary-editor-add-activity, .itinerary-day-edit, .itinerary-activity-edit');
    if (row) return row.querySelector('button');
    return input.closest('.modal.active')?.querySelector('.btn-modal.save') || null;
}

document.addEventListener('keydown', event => {
    const input = event.target;
    if (event.key !== 'Enter' || event.isComposing || event.defaultPrevented || input?.tagName !== 'INPUT') return;
    if (['checkbox', 'radio', 'search', 'file', 'button'].includes(input.type) || input.form || input.dataset.actionEvent === 'keydown' || input.closest('.picker-companion')) return;
    const button = enterButtonFor(input);
    if (!button || button.disabled) return;
    event.preventDefault();
    button.click();
});

document.addEventListener('focusout', restartUndoTimer);
document.addEventListener('keydown', event => {
    if (handleUndoToastKey(event)) return;
    handleGlobalKeydown(event);
    moveCalendarFocus(event);
    if (event.key !== 'Tab') return;
    const modal = document.querySelector('.modal.active');
    // Une question de js/dialogs.js ouverte par-dessus garde elle-même le focus.
    if (!modal || document.getElementById('app-dialog')?.open) return;
    const focusable = [...modal.querySelectorAll('a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])')]
        .filter(element => element.getClientRects().length > 0);
    if (!focusable.length) { event.preventDefault(); modal.focus(); return; }
    const first = focusable[0], last = focusable[focusable.length - 1];
    // Focus sorti de la fenêtre (élément supprimé) : Tab l'y ramène au lieu de parcourir la page derrière.
    if (!modal.contains(document.activeElement)) { event.preventDefault(); (event.shiftKey ? last : first).focus(); }
    else if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
});
document.addEventListener('click', event => {
    if (event.target instanceof Element && event.target.classList.contains('modal')) closeModal(event.target.id);
});

// Fenêtres : une croix « Fermer » en haut à droite de chacune (référence
// visuelle). Elle est placée en fin de fenêtre dans le code pour que le
// premier champ reste celui qui reçoit le focus à l'ouverture.
function addModalCloseButtons(root = document) {
    root.querySelectorAll('.modal[id]').forEach(modal => {
        // Échap et le geste « retour » d'Android demandent la fermeture au navigateur : elle passe par la nôtre (animation,
        // focus). « cancel » vient aussi d'un choix de fichier abandonné : seul celui de la fenêtre compte.
        modal.addEventListener('cancel', event => {
            if (event.target !== modal) return;
            event.preventDefault();
            closeModal(modal.id);
        });
        modal.addEventListener('close', event => {
            if (event.target === modal && !modal.open) closeModal(modal.id);
        });
        const content = modal.querySelector('.modal-content');
        if (!content || content.querySelector('.modal-close, .itinerary-editor-close')) return;
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'modal-close';
        button.dataset.action = 'closeModal';
        button.dataset.actionArgs = JSON.stringify([modal.id]);
        button.setAttribute('aria-label', 'Fermer');
        button.innerHTML = '<i class="fa-solid fa-xmark" aria-hidden="true"></i>';
        content.append(button);
    });
}
if (typeof document !== 'undefined') addModalCloseButtons();
