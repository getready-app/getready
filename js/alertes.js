// Alertes d'une journée du planning. L'heure de fin est facultative : on ne signale que ce qui est sûr.
import { walkEstimate } from './carte.js?v=304';

const BUSY_ACTIVITIES = 7;
const BUSY_WALK = 120;     // minutes de marche dans la journée
const FAR_KM_PER_MINUTE = 1; // trop loin à pied : même à 60 km/h de moyenne, il faudrait ce temps

const minutesOf = clock => (/^\d\d:\d\d$/.test(clock || '') ? Number(clock.slice(0, 2)) * 60 + Number(clock.slice(3)) : null);
const duration = minutes => (minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} h${minutes % 60 ? ` ${String(minutes % 60).padStart(2, '0')}` : ''}`);

const short = name => { const text = String(name || 'l’activité précédente').trim(); return text.length > 40 ? `${text.slice(0, 39)}…` : text; };

// activities : celles du jour, dans l'ordre, { clock et end : « 09:30 » ou vide, name, position: { lat, lng } ou null }.
// between[i] : ce qui s'écrit avant l'activité i. busy : phrase sous le titre de la journée, ou vide.
export function dayAlerts(activities) {
    let walked = 0;
    // Fin de chaque activité en minutes ; après minuit si elle est plus petite que le début. null : pas connue.
    const ends = activities.map(({ clock, end }) => {
        const [from, to] = [minutesOf(clock), minutesOf(end)];
        return from === null || to === null ? null : to > from ? to : to + 1440;
    });
    const between = activities.map((activity, index) => {
        if (!index) return null;
        const before = activities[index - 1];
        const [start, end] = [minutesOf(before.clock), minutesOf(activity.clock)];
        const gap = start === null || end === null ? null : end - (ends[index - 1] ?? start);
        // La plus proche avant elle qui n'est pas finie : pas forcément la précédente.
        const running = end === null ? -1 : ends.findLastIndex((finish, place) => place < index && finish !== null && finish > end);
        const walk = walkEstimate(before.position, activity.position);
        if (walk && !walk.isFar) walked += walk.minutes;
        if (start !== null && start === end) return { text: 'même heure que l’activité précédente', isAlert: true };
        if (running >= 0) return { text: `commence avant la fin de «\u00a0${short(activities[running].name)}\u00a0»`, isAlert: true };
        if (!walk) return null;
        const needed = walk.isFar ? walk.km / FAR_KM_PER_MINUTE : walk.minutes;
        if (gap !== null && needed > gap) return { text: `${walk.label}, mais ${gap ? `seulement ${duration(gap)}` : 'aucun temps'} entre les deux`, isAlert: true };
        return { text: walk.label, isAlert: false };
    });
    const reasons = [
        activities.length >= BUSY_ACTIVITIES && `${activities.length} activités`,
        walked >= BUSY_WALK && `environ ${duration(Math.round(walked / 10) * 10)} de marche`
    ].filter(Boolean);
    return { between, busy: reasons.length ? `Journée chargée : ${reasons.join(' et ')}.` : '', hasAlert: Boolean(reasons.length) || between.some(item => item?.isAlert) };
}
