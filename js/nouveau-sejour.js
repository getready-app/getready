// Création guidée d'un séjour : vérifications, étapes avec leurs journées et préparatifs proposés. Rien n'est lu ni
// enregistré ici : js/app.js montre les trois écrans, js/firebase-sync.js crée le séjour.
export const MAX_STOPS = 20;
const MAX_STAGE_DAYS = 60;

const toDay = iso => Date.parse(`${iso}T00:00:00Z`) / 86400000;
export const addDays = (iso, count) => new Date((toDay(iso) + count) * 86400000).toISOString().slice(0, 10);
const named = stops => stops.filter(stop => stop.city.trim());

// Date d'arrivée proposée pour une ville ajoutée : au milieu de ce qui reste. Vide : pas de dates, ou plus de place.
export function nextArrival(stops, start, end) {
    if (!start || !end) return '';
    const last = [start, ...stops.map(stop => stop.arrival).filter(Boolean)].sort().at(-1);
    return last < end ? addDays(last, Math.ceil((toDay(end) - toDay(last)) / 2)) : '';
}

// { title, start, end, stops: [{ city, arrival }] } ; la première ville commence le jour du départ. Rend les messages, par champ.
export function checkNewTrip({ title, start, end, stops }) {
    const errors = { title: '', start: '', end: '', stops: stops.map(() => ({ city: '', arrival: '' })) };
    const cities = named(stops);
    if (!title.trim() && !cities.length) errors.title = 'Donne un nom au séjour, ou indique une ville.';
    if (!start && end) errors.start = 'Indique aussi la date de départ.';
    if (start && !end) errors.end = 'Indique aussi la date de retour.';
    if (start && end && start > end) errors.end = 'Le retour est avant le départ.';
    if (start && end && start <= end) {
        let before = start;
        cities.forEach((stop, index) => {
            const place = errors.stops[stops.indexOf(stop)];
            if (index && !stop.arrival) place.arrival = 'Indique le jour d’arrivée.';
            else if (index && stop.arrival <= before) place.arrival = 'L’arrivée doit être après celle de la ville d’avant.';
            else if (index && stop.arrival > end) place.arrival = 'L’arrivée est après le retour.';
            else if (index) before = stop.arrival;
            const from = index ? stop.arrival : start;
            const until = cities[index + 1]?.arrival || end;
            if (from && toDay(until) - toDay(from) > MAX_STAGE_DAYS) place.city = `Une étape ne peut pas dépasser ${MAX_STAGE_DAYS} jours : ajoute une ville, ou change les dates.`;
        });
    }
    return { ...errors, isValid: ![errors.title, errors.start, errors.end, ...errors.stops.flatMap(Object.values)].some(Boolean) };
}

// « Léa, nora, léa » : chaque prénom une fois, sans tenir compte des majuscules ni des accents.
export function splitPeople(text) {
    const same = name => name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    const people = String(text || '').split(/[,;\n]/).map(name => name.trim().slice(0, 40)).filter(Boolean);
    return people.filter((name, index) => people.findIndex(other => same(other) === same(name)) === index);
}

const TASKS = {
    all: [['ADMINISTRATIF', 'Vérifier les pièces d’identité et leur date de validité'], ['ADMINISTRATIF', 'Réserver l’hébergement'], ['TRANSPORT', 'Réserver le transport'],
        ['VÊTEMENTS', 'Préparer les vêtements selon la météo'], ['ÉLECTRONIQUE', 'Chargeurs et batterie externe'], ['SANTÉ', 'Médicaments et petite trousse de secours']],
    Vacances: [['ADMINISTRATIF', 'Vérifier l’assurance voyage'], ['ÉLECTRONIQUE', 'Adaptateur de prise, si besoin']],
    'Week-end': [['VÊTEMENTS', 'Un seul sac pour tout le week-end']],
    'Voyage professionnel': [['ÉLECTRONIQUE', 'Ordinateur et chargeur'], ['VÊTEMENTS', 'Tenue pour les rendez-vous'], ['ADMINISTRATIF', 'Garder les justificatifs de dépenses']],
    'Événement': [['ADMINISTRATIF', 'Billet ou invitation'], ['VÊTEMENTS', 'Tenue pour l’événement'], ['AUTRE', 'Cadeau ou participation']],
    'Road trip': [['ADMINISTRATIF', 'Permis de conduire et papiers du véhicule'], ['TRANSPORT', 'Vérifier les pneus et les niveaux'], ['AUTRE', 'Prévoir les pauses et les pleins']],
    Famille: [['ADMINISTRATIF', 'Papiers des enfants'], ['AUTRE', 'Jeux et goûters pour le trajet']]
};
export const suggestedTasks = (type, group) => [...TASKS.all, ...(TASKS[type] || []), ...(group === 'Famille' ? TASKS.Famille : [])].map(([categorie, texte]) => ({ categorie, texte }));

// Seulement ce qui est propre au type et au groupe (js/idees-preparatifs.js). « Vacances » y est traité au cas par cas.
export const typeTasks = (type, group) => [...(type === 'Vacances' ? [] : TASKS[type] || []), ...(group === 'Famille' ? TASKS.Famille : [])].map(([categorie, texte]) => ({ categorie, texte }));

// Le contenu du nouveau séjour. newId, storedDate et datesBetween viennent de js/app.js : mêmes formats que partout ailleurs.
// expenses et notes viennent d'un modèle (js/modeles-sejour.js) : dépenses sans montant, fiches à compléter.
export function buildNewTrip({ title, start, end, stops, type, group, people, tasks, expenses = [], notes = [], currency = 'EUR' }, { newId, storedDate, datesBetween }) {
    const cities = named(stops);
    const names = cities.map(stop => stop.city.trim());
    const hasDates = Boolean(start && end);
    return {
        tripTitle: (title.trim() || [names.slice(0, -1).join(', '), names.at(-1)].filter(Boolean).join(' et ')).slice(0, 80),
        tripStart: start, tripEnd: end, tripType: type, tripGroup: group, budgetPeople: people,
        ...(currency === 'EUR' ? {} : { budgetCurrency: currency }),
        programme: cities.map((stop, index) => {
            const from = index ? stop.arrival : start;
            const until = index + 1 < cities.length ? hasDates && addDays(cities[index + 1].arrival, -1) : end;
            return {
                id: newId(), ville: stop.city.trim(), hotel: '', maps: '', activites: [],
                dateStart: hasDates ? storedDate(from) : '', dateEnd: hasDates ? storedDate(until) : '', jours: hasDates ? datesBetween(from, until) : []
            };
        }),
        checklist: tasks.map(task => ({ id: newId(), ...task, checked: false })),
        ...(expenses.length ? { budget: expenses.map(expense => ({ id: newId(), ...expense, amount: 0, currency, payeurs: [], methode: '', paid: false })) } : {}),
        ...(notes.length ? { infos: notes.map(note => ({ id: newId(), ...note, lien: '' })) } : {})
    };
}
