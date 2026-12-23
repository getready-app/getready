// Changer les dates d’une étape : journées à déplacer, à ajouter ou restées en dehors du séjour.
import { appData } from './etat.js?v=313';
import { buildCalendarDate, dateToItineraryValue, dateToPickerValue, itineraryDatesBetween, parseExactDate, parsePickerDate, resolveTripDate, shortItineraryRange } from './dates.js?v=313';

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
export function itineraryStepDayPlan(prog, newStart, newEnd) {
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
export function applyItineraryDayMoves(prog, moves) {
    prog.jours = [...new Set((prog.jours || []).map(day => moves.get(day) ?? day))];
    (prog.activites || []).forEach(activity => {
        if (moves.has(activity.date)) activity.date = moves.get(activity.date);
    });
}

// Sans décalage : on garde toutes les journées et on ajoute celles des nouvelles dates. Une journée de l'ancienne
// période que la personne avait supprimée ne revient pas (comme pour T69).
export function addNewItineraryDays(prog, plan) {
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

export function itineraryShiftQuestion(prog, plan, newStart, newEnd) {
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

export function itineraryStepOutsideMessage(plan) {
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
export const ITINERARY_OUTSIDE_LABELS = { trip: 'hors des dates du séjour', step: 'hors des dates de l’étape' };

export function itineraryDayOutside(prog, day, data = appData) {
    const date = resolveTripDate(day, data);
    if (!date) return '';
    const start = parseExactDate(data?.tripStart);
    const end = parseExactDate(data?.tripEnd);
    if ((start && date < start) || (end && date > end)) return 'trip';
    const period = itineraryDatesBetween(prog?.dateStart, prog?.dateEnd);
    return period.length && !period.includes(dateToItineraryValue(day)) ? 'step' : '';
}

// Journées et activités de l'itinéraire hors des dates du séjour, et les étapes concernées.
export function itineraryDaysOutsideTrip(data = appData) {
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

export function itineraryTripOutsideMessage(outside) {
    const { text, plural } = itineraryCountPhrase(outside.days, outside.activities);
    return {
        title: 'Journées hors des dates du séjour',
        message: `${text} de l’itinéraire (${outside.steps.join(', ')}) ${plural ? 'sont' : 'est'} hors des nouvelles dates du séjour. Rien n’a été déplacé : tu peux ${plural ? 'les' : 'la'} déplacer ou ${plural ? 'les' : 'la'} supprimer dans l’itinéraire, où ${plural ? 'elles sont signalées' : 'elle est signalée'}.`
    };
}
