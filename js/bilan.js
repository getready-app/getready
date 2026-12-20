// Bilan du voyage : journées, chiffres et texte à partager. Seulement les calculs : rien n'est lu ni enregistré ici.
// Souvenirs enregistrés dans le séjour : souvenirs = [{ id, date: « 2026-09-03 », texte }]. Rangés par vraie date, à part
// des étapes : déplacer ou supprimer une étape n'efface jamais un souvenir.
const MAX_DAYS = 400;
const isDay = value => /^\d{4}-\d\d-\d\d$/.test(value || '');
const toNumber = iso => Date.parse(`${iso}T00:00:00Z`) / 86400000;
const toIso = number => new Date(number * 86400000).toISOString().slice(0, 10);
const list = value => (Array.isArray(value) ? value : []).filter(item => item && typeof item === 'object');
const plural = (count, word) => `${count} ${word}${count > 1 ? 's' : ''}`;

// isoOf(date enregistrée) : « 3 sept. » → « 2026-09-03 », ou ''. sortKey(heure) : pour ranger les activités.
// Chaque journée du voyage, plus celles qui ont une activité ou un souvenir en dehors des dates : rien n'est caché.
export function reviewDays(trip, isoOf, sortKey) {
    const days = new Map();
    const dayOf = iso => { if (!days.has(iso)) days.set(iso, { iso, cities: [], activities: [], memories: [] }); return days.get(iso); };
    const [start, end] = [isoOf(trip.tripStart), isoOf(trip.tripEnd)];
    if (isDay(start) && isDay(end) && end >= start) for (let day = toNumber(start); day <= Math.min(toNumber(end), toNumber(start) + MAX_DAYS); day += 1) dayOf(toIso(day));
    for (const stage of list(trip.programme)) {
        const city = String(stage.ville || '').trim();
        for (const date of stage.jours || []) {
            const iso = isoOf(date);
            if (isDay(iso) && city && !dayOf(iso).cities.includes(city)) dayOf(iso).cities.push(city);
        }
        for (const activity of list(stage.activites)) {
            const iso = isoOf(activity.date);
            if (isDay(iso) && activity.texte) dayOf(iso).activities.push({ text: activity.texte, order: sortKey(activity.heure) });
        }
    }
    for (const memory of list(trip.souvenirs)) if (isDay(memory.date)) dayOf(memory.date).memories.push(memory);
    return [...days.values()].sort((a, b) => a.iso.localeCompare(b.iso))
        .map(day => ({ ...day, activities: day.activities.sort((a, b) => a.order.localeCompare(b.order)).map(item => item.text) }));
}

// Avant le départ : ''. Pendant, puis après.
export function reviewMoment(start, end, today) {
    if (!isDay(start) || !isDay(end) || today < start) return '';
    return today > end ? 'after' : 'during';
}

export function reviewFacts(trip, days, isInside) {
    const cities = new Set(list(trip.programme).map(stage => String(stage.ville || '').trim().toLocaleLowerCase('fr-FR')).filter(Boolean));
    const facts = [[days.filter(day => isInside(day.iso)).length, 'jour'], [cities.size, 'étape'], [days.reduce((sum, day) => sum + day.activities.length, 0), 'activité']];
    return facts.map(([count, word]) => ({ count, label: `${word}${count > 1 ? 's' : ''}` }));
}

// « Musée, marché et 3 autres activités » : assez pour se souvenir de la journée.
export function activitiesLine(activities, shown = 3) {
    if (activities.length <= shown + 1) return activities.join(' · ');
    return `${activities.slice(0, shown).join(' · ')} · et ${activities.length - shown} autres`;
}

// Texte à envoyer aux autres. money(montant) : écrit dans la devise du séjour.
export function settlementText(title, total, settlements, money) {
    return [`${title || 'Voyage'} : bilan des dépenses`, `Total : ${money(total)}`, '',
        ...(settlements.length ? settlements.map(({ from, to, amount }) => `${from} doit ${money(amount)} à ${to}`) : ['Les comptes sont équilibrés.'])].join('\n');
}

export const unpaidNote = count => (count ? `${plural(count, 'dépense')} ${count > 1 ? 'ne sont pas marquées payées : elles ne comptent' : 'n’est pas marquée payée : elle ne compte'} pas ici.` : '');
