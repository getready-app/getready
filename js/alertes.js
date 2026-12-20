// Alertes d'une journée du planning. Les activités n'ont qu'une heure de début : on ne signale que ce qui est sûr.
import { walkEstimate } from './carte.js?v=204';

const BUSY_ACTIVITIES = 7;
const BUSY_WALK = 120;     // minutes de marche dans la journée
const FAR_KM_PER_MINUTE = 1; // trop loin à pied : même à 60 km/h de moyenne, il faudrait ce temps

const minutesOf = clock => (/^\d\d:\d\d$/.test(clock || '') ? Number(clock.slice(0, 2)) * 60 + Number(clock.slice(3)) : null);
const duration = minutes => (minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} h${minutes % 60 ? ` ${String(minutes % 60).padStart(2, '0')}` : ''}`);

// activities : celles du jour, dans l'ordre, { clock: « 09:30 » ou vide, position: { lat, lng } ou null }.
// between[i] : ce qui s'écrit avant l'activité i. busy : phrase sous le titre de la journée, ou vide.
export function dayAlerts(activities) {
    let walked = 0;
    const between = activities.map((activity, index) => {
        if (!index) return null;
        const before = activities[index - 1];
        const [start, end] = [minutesOf(before.clock), minutesOf(activity.clock)];
        const gap = start === null || end === null ? null : end - start;
        const walk = walkEstimate(before.position, activity.position);
        if (walk && !walk.isFar) walked += walk.minutes;
        if (gap === 0) return { text: 'même heure que l’activité précédente', isAlert: true };
        if (!walk) return null;
        const needed = walk.isFar ? walk.km / FAR_KM_PER_MINUTE : walk.minutes;
        if (gap > 0 && needed > gap) return { text: `${walk.label}, mais seulement ${duration(gap)} entre les deux`, isAlert: true };
        return { text: walk.label, isAlert: false };
    });
    const reasons = [
        activities.length >= BUSY_ACTIVITIES && `${activities.length} activités`,
        walked >= BUSY_WALK && `environ ${duration(Math.round(walked / 10) * 10)} de marche`
    ].filter(Boolean);
    return { between, busy: reasons.length ? `Journée chargée : ${reasons.join(' et ')}.` : '', hasAlert: Boolean(reasons.length) || between.some(item => item?.isAlert) };
}
