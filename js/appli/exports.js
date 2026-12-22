// Fichiers à télécharger : calendrier (.ics), tableaux (.csv), copie de secours du séjour.
import { calendarInstant, deviceShift } from '../fuseaux.js?v=309';
import { appData } from './etat.js?v=309';
import { resolveTripDate, timeToPickerValue } from './dates.js?v=309';
import { appointmentZone, arrivalText, flightTimes, transportTimes, tripTravels } from './trajets.js?v=309';
import { getBilletStatus, getBilletStatusLabel } from './reservations-statut.js?v=309';
import { getValidBudgetShare } from './calculs-budget.js?v=309';

export function setTripBackupFeedback(message, state = '') {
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

export function exportItineraryCalendar() {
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
export function buildBudgetCsv(expenses, people, summary = null) {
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

export function exportBilletsCsv() {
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

export function exportTripBackup(data = appData) {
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

// Recalcule tout l'affichage - appelée au chargement ET quand une donnée arrive de l'autre téléphone
// « 3 réservations exportées… » devient faux dès que le séjour change (T42).
export function clearExportMessages() {
    for (const id of ['calendar-export-status', 'budget-export-status', 'billet-export-status', 'billet-share-status']) {
        const status = document.getElementById(id);
        if (status?.textContent) status.textContent = '';
    }
}
