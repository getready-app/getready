// Page « Mes séjours » : ranger, résumer et copier des séjours. Seulement les calculs : rien n'est lu ni enregistré ici.
const isDay = value => /^\d{4}-\d\d-\d\d/.test(value || '');
const dayOf = value => String(value).slice(0, 10);
const number = iso => Date.parse(`${iso}T00:00:00Z`) / 86400000;
const plural = (count, word) => `${count} ${word}${count > 1 ? 's' : ''}`;

// today : « 2026-12-20 ». when : phrase courte. Un séjour sans dates complètes est « à venir ».
export function tripMoment(trip, today) {
    if (!isDay(trip.tripStart) || !isDay(trip.tripEnd)) return { group: 'upcoming', when: 'Dates à définir', order: Infinity };
    const [start, end] = [dayOf(trip.tripStart), dayOf(trip.tripEnd)];
    if (end < today) return { group: 'past', when: 'Terminé', order: -number(end) };
    if (start > today) {
        const days = number(start) - number(today);
        return { group: 'upcoming', when: days === 1 ? 'Demain' : `Dans ${plural(days, 'jour')}`, order: days };
    }
    return { group: 'current', when: `Jour ${number(today) - number(start) + 1} sur ${number(end) - number(start) + 1}`, order: number(end) };
}

const GROUPS = [['current', 'En cours'], ['upcoming', 'À venir'], ['past', 'Passés'], ['archived', 'Archivés']];

// Groupes non vides, dans l'ordre. Le plus proche en premier ; pour les passés, le plus récent.
export function groupTrips(trips, today) {
    const placed = trips.map(trip => ({ trip, ...tripMoment(trip, today) }));
    return GROUPS.map(([key, title]) => ({
        key, title,
        items: placed.filter(item => (item.trip.isArchived ? 'archived' : item.group) === key)
            .sort((a, b) => (a.order === b.order ? 0 : a.order - b.order) || String(a.trip.title).localeCompare(String(b.trip.title), 'fr'))
    })).filter(group => group.items.length);
}

// La prochaine chose à faire : une réservation, sinon un préparatif. '' : plus rien.
export function nextThing(data) {
    const ticket = (data.billets || []).find(item => item?.statut === 'a-reserver');
    if (ticket) return `Réserver : ${ticket.nom || ticket.lieu || 'une réservation'}`;
    const lists = [data.checklist, ...(data.programme || []).map(stage => data.checklistsJour?.[stage?.id])];
    return lists.flatMap(list => (Array.isArray(list) ? list : [])).find(item => item && !item.checked)?.texte || '';
}

export const copyTitle = title => `Copie de ${String(title || 'Mon séjour').trim()}`.slice(0, 80).trim();

// Un nouveau séjour à partir d'un ancien. Seulement ce qui est demandé : jamais de date, d'activité, de vol, de réservation,
// de dépense, d'info utile ni de pièce jointe. Préparatifs tous à refaire, identifiants tous nouveaux.
export function copyTrip(data, { title, withTasks, withStages, withPeople, withLimits }, newId) {
    const tasks = list => (Array.isArray(list) ? list : []).filter(item => item?.texte).map(({ categorie, texte }) => ({ id: newId(), ...(categorie ? { categorie } : {}), texte, checked: false }));
    const stages = (Array.isArray(data.programme) ? data.programme : []).filter(stage => String(stage?.ville || '').trim());
    const checklist = withTasks ? tasks(data.checklist) : [];
    const checklistsJour = {};
    const programme = !withStages ? [] : stages.map(stage => {
        const id = newId();
        const own = withTasks ? tasks(data.checklistsJour?.[stage.id]) : [];
        if (own.length) checklistsJour[id] = own;
        return { id, ville: stage.ville, hotel: '', maps: stage.maps || '', ...(stage.position ? { position: stage.position } : {}), dateStart: '', dateEnd: '', jours: [], activites: [] };
    });
    // Sans les villes, leurs préparatifs rejoignent la liste générale : rien n'est oublié.
    if (withTasks && !withStages) stages.forEach(stage => checklist.push(...tasks(data.checklistsJour?.[stage.id]).map(task => ({ ...task, categorie: 'AUTRE' }))));
    const background = data.preferences?.background;
    return {
        tripTitle: String(title || '').trim().slice(0, 80) || copyTitle(data.tripTitle),
        tripStart: '', tripEnd: '', tripType: data.tripType || 'Vacances', tripGroup: data.tripGroup || 'Autre', budgetCurrency: data.budgetCurrency || 'EUR',
        budgetPeople: withPeople ? [...(data.budgetPeople || [])] : [], programme, checklist, checklistsJour,
        preferences: background ? { background } : {},
        ...(withLimits && data.budgetLimits ? { budgetLimits: JSON.parse(JSON.stringify(data.budgetLimits)) } : {})
    };
}
