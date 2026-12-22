// Dates et heures : lire ce qui est saisi (« 5 janv. », « 24/01 », « 2028-01-05 »), retrouver l’année, écrire en français.
import { esc, stripAccents } from './textes.js?v=309';
import { appData } from './etat.js?v=309';

// Affiche une date "31 août" sous forme de pastille jour/mois empilés
export function dateBadgeHtml(dateStr) {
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
export function buildCalendarDate(year, monthIndex, day) {
    const date = new Date(year, monthIndex, day);
    return date.getFullYear() === year && date.getMonth() === monthIndex && date.getDate() === day ? date : null;
}

// Date complète sans ambiguïté : « 2027-01-02 » ou « 02/01/2027 ».
export function parseExactDate(value) {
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
export function resolveTripDate(value, data = typeof appData === 'undefined' ? null : appData) {
    const text = String(value || '').trim();
    if (!text) return null;
    if (/^\d{4}-\d{2}-\d{2}$/.test(text) || /^\d{1,2}[/. -]\d{1,2}[/. -]\d{4}$/.test(text)) return parseExactDate(text);
    const numeric = text.match(/^(\d{1,2})[/. -](\d{1,2})$/);
    if (numeric) return inferTripDate(Number(numeric[1]), Number(numeric[2]) - 1, data);
    const parts = parseFrenchDayMonth(text);
    if (!parts) return null;
    return parts.year ? buildCalendarDate(parts.year, parts.month, parts.day) : inferTripDate(parts.day, parts.month, data);
}

export function parsePickerDate(value) {
    return resolveTripDate(value);
}

export function dateToPickerValue(date) {
    if (!date) return '';
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}

export function dateToStoredValue(value) {
    const date = parsePickerDate(value);
    return date ? date.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }) : String(value || '').trim();
}

// Itinéraire, deux formats (js/dates-itineraire.js) : « 5 janv. » (1) ou « 2028-01-05 » (2), selon le séjour. Une étape,
// ses journées et ses activités sont reliées par ce texte exact : toute écriture passe par ici, tout affichage par
// itineraryDayText (l'année n'est montrée que si elle serait mal devinée).
export function usesFullDates() {
    return typeof appData !== 'undefined' && appData?.schemaVersion >= 2;
}

export function dateToItineraryValue(value, full = usesFullDates()) {
    const date = full ? parsePickerDate(value) : null;
    return date ? dateToPickerValue(date) : dateToStoredValue(value);
}

export function itineraryDayText(value) {
    const text = String(value ?? '').trim();
    return /^\d{4}-\d{2}-\d{2}$/.test(text) ? dateToBookingValue(text) : text;
}

// Date d'un vol, d'un trajet ou d'une réservation. Un billet a une vraie année : on l'écrit (« 5 janv. 2028 ») dès que
// la date courte serait relue dans une autre année, ou si le séjour n'a pas encore de dates (l'année devinée changerait
// avec le temps). Sinon la date reste courte (« 2 janv. »), comme avant. Une date déjà enregistrée et non retouchée
// n'est jamais réécrite : son année devinée n'est pas sûre. L'itinéraire a sa propre règle, juste au-dessus.
export const BOOKING_DATE_FIELDS = ['vol-date', 'transport-date', 'billet-date'];

export function dateToBookingValue(value, previous = '') {
    const text = String(value || '').trim();
    if (text && text === String(previous || '').trim()) return text;
    const short = dateToStoredValue(value);
    const date = parsePickerDate(value);
    if (!date) return short;
    const hasTripDates = parseExactDate(appData?.tripStart) || parseExactDate(appData?.tripEnd);
    if (hasTripDates && dateToPickerValue(parsePickerDate(short)) === dateToPickerValue(date)) return short;
    return `${short} ${date.getFullYear()}`;
}

// « 14:30 », « 14h30 », « 9h » ou « 9 h 30 » → « 09:30 » ; '' si ce n'est pas une heure.
export function timeToPickerValue(value) {
    const match = String(value || '').trim().match(/^(\d{1,2})\s*(?::\s*(\d{2})|h\s*(\d{2})?)(?!\d)/i);
    if (!match) return '';
    const hours = Number(match[1]), minutes = Number(match[2] ?? match[3] ?? 0);
    if (hours > 23 || minutes > 59) return '';
    return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
}

// « 09:30 – 11:00 », ou seulement le début.
export function activityTimeLabel(activity) {
    return [activity.heure, activity.heureFin].filter(Boolean).join(' – ');
}

export function timeSortKey(str) {
    // « 9h », « 9h30 », « 9:05 » : heure puis minutes. Sans cela, « 9h » valait 00:09 (T107).
    const parts = String(str || '').match(/(\d{1,2})\s*[h:.]\s*(\d{1,2})?/i);
    if (parts) return parts[1].padStart(2, '0') + (parts[2] || '').padStart(2, '0');
    const digits = String(str || '').replace(/\D/g, '');
    if (!digits) return '9999';
    if (digits.length <= 2) return `${digits.padStart(2, '0')}00`;
    return digits.length <= 3 ? ('0' + digits).slice(-4) : digits.slice(0, 4);
}

export function isSameDay(a, b) {
    return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

export function shortCalendarLabel(date) {
    return date ? date.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }) : '';
}

// --- GESTION DES DATES & COMPTE À REBOURS ---
// Séjour d'un seul jour : « 12 janv. 2027 », pas « 12 janv. — 12 janv. 2027 » (T65).
export function tripRangeLabel(start, end, oneDay) {
    return oneDay ? end : `${start} — ${end}`;
}

export function sortedItineraryDays(prog) {
    return (prog.jours || []).slice().sort((a, b) => {
        const da = resolveTripDate(a);
        const db = resolveTripDate(b);
        if (da && db) return da - db;
        if (da) return -1;
        if (db) return 1;
        return a.localeCompare(b);
    });
}

export function shortDayLabel(date) {
    const parsed = resolveTripDate(date);
    return parsed ? parsed.toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' }) : String(date);
}

// « 25 déc. » → « Jeudi 25 décembre » (titre de la journée affichée).
export function itineraryFullDate(value) {
    const parsed = resolveTripDate(value);
    if (!parsed) return String(value || '');
    const label = parsed.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }).replace(/ 1 /, ' 1er ');
    return label.charAt(0).toLocaleUpperCase('fr-FR') + label.slice(1);
}

// « 23 déc. » + « 25 déc. » → « 23 – 25 déc. » ; mois différents : « 30 déc. – 2 janv. ».
export function shortItineraryRange(start, end) {
    const first = itineraryDayText(start);
    const last = itineraryDayText(end);
    if (!first && !last) return 'Dates à choisir';
    if (!first || !last || first === last) return first || last;
    const [firstDay, ...firstMonth] = first.split(/\s+/);
    const [lastDay, ...lastMonth] = last.split(/\s+/);
    return firstMonth.join(' ') === lastMonth.join(' ') && firstMonth.length ? `${firstDay} – ${lastDay} ${lastMonth.join(' ')}` : `${first} – ${last}`;
}

export function itineraryDatesBetween(startValue, endValue, full = usesFullDates()) {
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
export function itineraryEndBeforeStart(startValue, endValue) {
    const start = parsePickerDate(startValue);
    const end = parsePickerDate(endValue);
    if (!start || !end || end >= start) return false;
    const nextYear = new Date(end.getFullYear() + 1, end.getMonth(), end.getDate());
    return nextYear < start || (nextYear - start) / 86400000 > 60;
}
