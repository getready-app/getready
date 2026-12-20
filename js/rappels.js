// Rappels de l'accueil (« À ne pas oublier ») : ce qui demande une action avant ou pendant le séjour.
// Calculés sur l'appareil à chaque affichage, rien n'est envoyé ni enregistré. Un rappel disparaît tout seul
// quand sa cause est réglée : document mis à jour, réservation faite, case cochée, dépense payée, vol passé.
// RÈGLE : ne rien affirmer qu'on ne sait pas (l'heure d'ouverture de l'enregistrement dépend de la compagnie).

const DAY = 86400000;
const daysBetween = (from, to) => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY);
const isDay = value => /^\d{4}-\d\d-\d\d$/.test(value || '');
const plural = (count, word) => `${count} ${word}${count > 1 ? 's' : ''}`;
const dayWord = days => (days === 0 ? 'aujourd’hui' : days === 1 ? 'demain' : days === 2 ? 'après-demain' : `dans ${days} jours`);
const BOOKING_LEAD = 30; // jours avant le départ
const BOOKING_SOON = 14; // jours avant la réservation elle-même
const CHECKLIST_LEAD = 7;
const FLIGHT_LEAD = 2;
const SHOWN = 2; // par sorte, au-delà : une ligne qui les regroupe

// today, clock : « 2027-03-12 », « 09:30 ». start, end : dates du séjour (vide si inconnues).
// documents : lignes de documentRows (js/documents-voyage.js). bookings : [{ name, day }] encore à réserver.
// checklist : { total, completed }. flights : [{ name, day, time }]. unpaid : nombre de dépenses « à payer ».
// votes : nombre de votes du groupe encore ouverts où cette personne n'a pas répondu.
// label(jour) : « mer. 20 janv. ». Retour : [{ key, level: alert | warn, icon, text, action, args }], les plus urgents d'abord.
export function tripReminders({ today, clock = '', start = '', end = '', documents = [], bookings = [], checklist = { total: 0, completed: 0 }, flights = [], unpaid = 0, votes = 0 }, label = day => day) {
    if (!isDay(today) || !isDay(start) || (isDay(end) && end < today)) return [];
    const toStart = daysBetween(today, start);
    const isBefore = toStart > 0;
    const reminders = [];
    const add = (key, level, soon, icon, text, action, args) => reminders.push({ key, level, soon, icon, text, action, args });
    const group = (rows, make, rest) => {
        rows.slice(0, SHOWN).forEach(make);
        if (rows.length > SHOWN) rest(rows.length - SHOWN, rows[SHOWN]);
    };

    // Documents : à refaire (alerte) toujours ; à vérifier (marge du passeport, date manquante) avant le départ.
    const documentsToSee = documents.filter(row => row.level === 'alert' || (row.level === 'warn' && toStart >= 0 && (row.isMargin || toStart <= 60)));
    group(documentsToSee,
        row => add(`document:${row.title}`, row.level, -1, row.icon || 'fa-passport', `${row.title} : ${row.text === 'Date à compléter' ? 'date de fin à compléter' : row.text.charAt(0).toLocaleLowerCase('fr-FR') + row.text.slice(1)}`, 'switchDashboardTab', ['infos', 'documents']),
        (count, first) => add('document:autres', first.level, -1, 'fa-passport', `${plural(count, 'autre document')} à vérifier`, 'switchDashboardTab', ['infos', 'documents']));

    // Réservations : à l'approche du départ, ou de leur propre date. Une date passée n'est plus un rappel.
    const toBook = bookings.map(item => ({ ...item, in: isDay(item.day) ? daysBetween(today, item.day) : null }))
        .filter(item => (item.in === null || item.in >= 0) && (toStart <= BOOKING_LEAD || (item.in !== null && item.in <= BOOKING_SOON)))
        .sort((a, b) => (a.in ?? Infinity) - (b.in ?? Infinity));
    group(toBook,
        item => add(`reservation:${item.name}:${item.day}`, item.in !== null && item.in <= 3 ? 'alert' : 'warn', item.in ?? toStart, 'fa-ticket', `${item.name} : encore à réserver${item.in !== null ? ` (${label(item.day)})` : ''}`, 'openDashboardReservations', []),
        count => add('reservation:autres', 'warn', toStart, 'fa-ticket', `${plural(count, 'autre réservation')} encore à faire`, 'openDashboardReservations', []));

    // Préparatifs : la dernière semaine avant le départ.
    const left = Math.max((checklist.total || 0) - (checklist.completed || 0), 0);
    if (toStart >= 0 && toStart <= CHECKLIST_LEAD && left) {
        add('preparatifs', toStart <= 1 ? 'alert' : 'warn', toStart, 'fa-list-check', `Départ ${dayWord(toStart)} : ${plural(left, 'préparatif')} à cocher`, 'switchDashboardTab', ['checklist']);
    }

    // Vols dans les 2 jours, pas encore partis : l'enregistrement en ligne se fait souvent avant, selon la compagnie.
    flights.filter(item => isDay(item.day)).map(item => ({ ...item, in: daysBetween(today, item.day) }))
        .filter(item => item.in >= 0 && item.in <= FLIGHT_LEAD && !(item.in === 0 && item.time && clock && item.time <= clock))
        .sort((a, b) => a.in - b.in || String(a.time).localeCompare(String(b.time)))
        .forEach(item => add(`vol:${item.name}:${item.day}`, 'warn', item.in, 'fa-plane-departure', `${item.name} ${dayWord(item.in)}${item.time ? ` à ${item.time}` : ''} : vérifie l’enregistrement en ligne auprès de la compagnie`, 'switchDashboardTab', ['infos', 'vols']));

    // Pendant le séjour : ce qui reste marqué « à payer ».
    if (!isBefore && unpaid > 0) add('depenses', 'warn', 0, 'fa-wallet', `${plural(unpaid, 'dépense')} encore « à payer » : marque-${unpaid > 1 ? 'les' : 'la'} quand c’est réglé`, 'switchDashboardTab', ['budget']);

    // Votes du groupe : la réponse de chacun compte, avant comme pendant le séjour.
    if (votes > 0) add('votes', 'warn', toStart, 'fa-square-poll-vertical', `${plural(votes, 'vote')} du groupe ${votes > 1 ? 'attendent' : 'attend'} ta réponse`, 'switchDashboardTab', ['infos', 'votes']);

    const order = { alert: 0, warn: 1 };
    return reminders.sort((a, b) => order[a.level] - order[b.level] || a.soon - b.soon).map(({ soon, ...item }) => item);
}
