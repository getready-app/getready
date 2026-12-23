// Vols et trajets : fuseaux, durée réelle, heure d’arrivée. Le calcul est dans js/fuseaux.js.
import { durationLabel, instant, placeZone, sureZone, travelTimes } from '../fuseaux.js?v=314';
import { esc } from './textes.js?v=314';
import { appData } from './etat.js?v=314';
import { dateToPickerValue, resolveTripDate, timeToPickerValue } from './dates.js?v=314';

export const FLIGHT_STATUS_LABELS = { Expected: 'Programmé', EnRoute: 'En vol', CheckIn: 'Enregistrement ouvert', Boarding: 'Embarquement', GateClosed: 'Porte fermée', Departed: 'Parti', Delayed: 'Retardé', Approaching: 'En approche', Arrived: 'Arrivé', Canceled: 'Annulé', Diverted: 'Dérouté', Unknown: 'État inconnu' };

// « Terminal 2E » enregistré par une ancienne analyse d'e-mail s'affichait « Terminal Terminal 2E » (T93).
export function terminalLabel(value) {
    const name = String(value || '').replace(/^\s*terminal\s*/i, '').trim();
    return name ? `Terminal ${name}` : '';
}

// --- FUSEAUX DES VOLS ET TRAJETS (js/fuseaux.js) ---
// Les heures saisies sont celles du billet : l'heure locale de chaque lieu. null : lieu pas reconnu, rien n'est affiché.
export function flightTimes(vol) {
    const day = dateToPickerValue(resolveTripDate(vol.date));
    const stops = vol.layoverCode ? [{ zone: placeZone({ code: vol.layoverCode, city: vol.layoverCode }), arrive: timeToPickerValue(vol.layoverArrTime), depart: timeToPickerValue(vol.layoverDepTime) }] : [];
    return travelTimes({ day, from: placeZone({ code: vol.dep, city: vol.depCity }), to: placeZone({ code: vol.arr, city: vol.arrCity }), depart: timeToPickerValue(vol.depTime), arrive: timeToPickerValue(vol.arrTime), stops });
}

export function transportTimes(transport) {
    const day = dateToPickerValue(resolveTripDate(transport.date));
    return travelTimes({ day, from: placeZone({ city: transport.depStation }), to: placeZone({ city: transport.arrStation }), depart: timeToPickerValue(transport.depTime), arrive: timeToPickerValue(transport.arrTime) });
}

// Vols et trajets, pour savoir où l'on est à une heure donnée (sureZone).
export function tripTravels() {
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
export function appointmentZone(day, clock, where, travels) {
    if (!where || !clock) return '';
    const zone = placeZone(where) || (where.orStage ? stageZone(day) : '');
    return where.isDeparture ? zone : sureZone({ day, clock, zone, travels });
}

// Carte fermée : seulement s'il y a un décalage ou un autre jour d'arrivée.
export function travelNoteHtml(times) {
    const text = !times ? '' : times.hasShift ? `Heures locales · ${times.offset} à l’arrivée${times.when && `, ${times.when.replaceAll(' ', '\u00a0')}`}` : times.when && `Arrivée ${times.when}`;
    return text ? `<div class="travel-zone-note"><i class="fa-regular fa-clock" aria-hidden="true"></i> ${esc(text)}</div>` : '';
}

export function travelTimePillsHtml(times) {
    const pill = (label, value) => `<div class="flight-meta-pill"><span>${label}</span><span>${esc(value)}</span></div>`;
    return !times ? '' : `${times.hasShift ? pill('Décalage à l’arrivée', times.offset) : ''}${times.minutes ? pill('Durée du trajet', durationLabel(times.minutes)) : ''}`;
}

// « 09:30 », puis « heure locale » et « le lendemain » dessous, quand elles ne sont pas dans le même fuseau.
export const travelClockHtml = (clock, times, when = '') => `<span class="travel-clock">${esc(clock || '')}${clock ? [times?.hasShift && 'heure locale', when].filter(Boolean).map(text => `<small>${esc(text)}</small>`).join('') : ''}</span>`;

// Pour l'accueil et le carnet PDF : « arrivée 09:30 le lendemain, heure locale ».
export function arrivalText(times, clock) {
    if (!times || !clock || !(times.hasShift || times.when)) return '';
    return `arrivée ${clock}${times.when ? ` ${times.when}` : ''}${times.hasShift ? ', heure locale' : ''}`;
}
