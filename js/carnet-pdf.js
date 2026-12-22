// Carnet de voyage à imprimer ou à enregistrer en PDF. Ici, seulement le contenu : js/app.js l'ouvre dans la fenêtre
// d'impression de l'appareil. Rien n'est envoyé, et rien n'est disponible ailleurs que sur cet appareil.

const join = (...parts) => parts.map(part => String(part ?? '').trim()).filter(Boolean).join(' · ');
const known = value => (/^\s*[-–—]?\s*$/.test(String(value ?? '')) ? '' : value); // « — » : pas encore connu
const plural = (count, word) => `${count} ${word}${count > 1 ? 's' : ''}`;

function money(amount, currency) {
    try { return new Intl.NumberFormat('fr-FR', { style: 'currency', currency: currency || 'EUR' }).format(amount); }
    catch { return `${amount} ${currency || ''}`.trim(); }
}

// Bilan du budget : les chiffres de la page Budget (budgetExportSummary dans js/app.js), jamais un second calcul.
// Taux manquant : « total partiel » et « remboursements à recalculer », pas un chiffre faux (T3).
function budgetBlocks(trip, summary, esc) {
    const { baseCurrency: base, total, paid, totalsByCategory, paidByPerson, sharedByPerson, settlements, converted, partialNote, splitNote, unpaidNote, isForeign } = summary;
    const amount = value => money(value, base);
    const cell = (value, isNumber) => `<td${isNumber ? ' class="book-num"' : ''}>${esc(value)}</td>`;
    const table = (head, rows, totalRow) => `<table class="book-budget">${head ? `<thead><tr>${head.map((title, index) => `<th${index ? ' class="book-num"' : ''}>${esc(title)}</th>`).join('')}</tr></thead>` : ''}<tbody>${
        rows.map(row => `<tr${row === totalRow ? ' class="book-total"' : ''}>${row.map((value, index) => cell(value, index > 0 && index === row.length - 1 || (head && index > 0))).join('')}</tr>`).join('')}</tbody></table>`;
    const block = (title, ...parts) => `<div class="book-keep"><h3 class="book-subtitle">${esc(title)}</h3>${parts.filter(Boolean).join('')}</div>`;
    const note = (text, isWarning) => (text ? `<p class="${isWarning ? 'book-warning' : 'book-note'}">${esc(text)}</p>` : '');
    const people = [...new Set(trip.budgetPeople || [])];
    const expenses = trip.budget || [];

    const totals = block('En résumé', table(null, [['Total prévu', amount(total)], ['Déjà payé', amount(paid)], ['Reste à payer', amount(total - paid)]]),
        note(partialNote && `Total partiel : ${partialNote}.`, true));
    const categories = Object.entries(totalsByCategory).filter(([, value]) => value > 0).sort((a, b) => b[1] - a[1]);
    const byCategory = categories.length ? block('Par catégorie', table(['Catégorie', 'Montant', 'Part'], categories.map(([name, value]) => [name, amount(value), `${total > 0 ? Math.round(value / total * 100) : 0} %`]))) : '';
    const signed = value => `${value > 0.004 ? '+' : ''}${amount(Math.abs(value) < 0.005 ? 0 : value)}`;
    const split = people.length < 2 ? block('Qui doit quoi', note('Ajoute au moins deux participants dans Budget pour savoir qui doit quoi.'))
        : splitNote ? block('Qui doit quoi', note(`Remboursements à recalculer : ${splitNote}.`, true), note(unpaidNote))
            : block('Qui doit quoi',
                table(['Personne', 'A payé', 'Sa part', 'Solde'], people.map(name => [name, amount(paidByPerson[name] || 0), amount(sharedByPerson[name] || 0), signed((paidByPerson[name] || 0) - (sharedByPerson[name] || 0))])),
                note('Solde : + à recevoir, − à rendre.'),
                settlements.length ? `<ul class="book-debts">${settlements.map(({ from, to, amount: value }) => `<li><b>${esc(from)}</b> doit <b>${esc(amount(value))}</b> à <b>${esc(to)}</b></li>`).join('')}</ul>`
                    : note(paid > 0 ? 'Les comptes sont équilibrés : personne ne doit rien.' : 'Aucune dépense payée pour l’instant.'),
                note(isForeign && settlements.length ? 'Calculé avec les taux de change du moment : les montants peuvent bouger un peu.' : ''), note(unpaidNote));
    const detail = expenses.length ? block('Détail des dépenses', table(null, expenses.map((item, index) => {
        const currency = item.currency || 'EUR';
        const value = money(Number(item.amount ?? item.eur) || 0, currency);
        const inBase = currency === base ? '' : converted?.[index] == null ? ' (taux indisponible)' : ` (≈ ${amount(converted[index])})`;
        return [item.nom || 'Dépense', [item.categorie || 'Autre', item.paid ? 'payé' : 'à payer', (item.payeurs || []).length ? `par ${item.payeurs.join(' + ')}` : ''].filter(Boolean).join(' · '), `${value}${inBase}`];
    }))) : '';
    return [totals, byCategory, split, detail].filter(Boolean);
}

function coverHtml(trip, brand, isExample, { esc, toDate, sameDay, fullDate }, extra = '') {
    const start = trip.tripStart && toDate(trip.tripStart);
    const end = trip.tripEnd && toDate(trip.tripEnd);
    const range = start && end && !sameDay(start, end) ? `Du ${fullDate(trip.tripStart).toLowerCase()} au ${fullDate(trip.tripEnd).toLowerCase()} ${end.getFullYear()}` : start ? `${fullDate(trip.tripStart)} ${start.getFullYear()}` : 'Dates à choisir';
    const people = (trip.budgetPeople || []).join(', ');
    return `<header class="book-cover"><p class="book-brand">${esc(brand)}</p><h1>${esc(trip.tripTitle || 'Mon séjour')}</h1><p>${esc(range)}</p>${people ? `<p>${esc(`Avec ${people}`)}</p>` : ''}${
        isExample ? '<p class="book-example">Voyage d’exemple : toutes les informations sont inventées.</p>' : ''}${extra}</header>`;
}
const footerHtml = (esc, today, text) => `<footer class="book-footer">${esc(`Créé le ${today.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })} avec GetReady. ${text}`)}</footer>`;

// Bilan du budget seul (boutons « Bilan en PDF ») : summary comme pour le carnet. helpers : esc, toDate, sameDay, fullDate.
export function budgetReportHtml(trip, { summary, isExample = false, today = new Date() }, helpers) {
    const { esc } = helpers;
    const blocks = budgetBlocks(trip, summary, esc);
    return `${coverHtml(trip, 'GetReady · Bilan du budget', isExample, helpers)}<section class="book-section">${blocks.join('')}</section>${
        footerHtml(esc, today, 'Ce document ne se met pas à jour : refais-le après une nouvelle dépense.')}`;
}

// show : { travel, bookings, infos, checklist, budget, memories }. isPrivate : sans références, places, notes, souvenirs ni infos utiles.
// summary : chiffres de la page Budget, pour la rubrique Budget.
// helpers (js/app.js) : esc, safeUrl, toDate, sameDay, fullDate, clock, sortKey, days(étape), step(avant, après), arrival(vol ou trajet), category, dateText(journée).
export function tripBookHtml(trip, { show, summary = null, isPrivate = false, isExample = false, today = new Date() }, helpers) {
    const { esc, safeUrl, toDate, sameDay, fullDate, clock, sortKey, days, step, arrival = () => '', category, dateText = value => value } = helpers;
    const secret = value => (isPrivate ? '' : value);
    const time = value => clock(value) || String(value || '').trim();
    // Le titre reste avec son premier bloc : Safari ignore « break-after: avoid », le titre finissait seul en bas de page.
    const keep = (...blocks) => `<div class="book-keep">${blocks.join('')}</div>`;
    const section = (title, blocks) => (blocks.length ? `<section class="book-section">${keep(`<h2>${esc(title)}</h2>`, blocks[0])}${blocks.slice(1).join('')}</section>` : '');
    const card = (title, ...lines) => `<div class="book-card"><h3>${esc(title)}</h3>${lines.filter(Boolean).map(line => `<p>${esc(line)}</p>`).join('')}</div>`;
    const byDate = (a, b) => ((toDate(a.date)?.getTime() ?? Infinity) - (toDate(b.date)?.getTime() ?? Infinity) || 0) || sortKey(a.time).localeCompare(sortKey(b.time));
    const arrivalClock = item => `${time(item.arrTime)}${arrival(item) ? ` (${arrival(item)})` : ''}`;
    const dateLabel = value => (toDate(value) ? fullDate(value) : String(value || '').trim());

    const flights = show.travel ? trip.vols || [] : [];
    const transports = show.travel ? trip.transports || [] : [];
    const bookings = show.bookings ? (trip.billets || []).filter(item => item.statut !== 'annule') : [];
    const stages = trip.programme || [];
    const flightPlace = (flight, side) => {
        const city = flight[`${side}City`] || flight[`${side}AirportName`] || '';
        return [city, flight[side] && flight[side] !== city ? `(${flight[side]})` : ''].filter(Boolean).join(' ');
    };
    const bookingState = item => (item.statut === 'a-reserver' ? 'à réserver' : '');

    // Tout ce qui a une date, pour le placer dans la bonne journée.
    const dated = [
        ...flights.map(item => ({ date: item.date, time: item.depTime, tag: 'Vol', text: join(`${flightPlace(item, 'dep')} → ${flightPlace(item, 'arr')}`, item.num1) })),
        ...transports.map(item => ({ date: item.date, time: item.depTime, tag: item.type || 'Trajet', text: join(`${item.depStation || ''} → ${item.arrStation || ''}`, secret(item.train)) })), // le nom d'un trajet peut contenir une référence
        ...bookings.map(item => ({ date: item.date, time: item.heure, tag: 'Réservation', text: join(item.nom, item.lieu, bookingState(item)) }))
    ];
    const placed = new Set();
    const memories = show.memories && !isPrivate ? trip.souvenirs || [] : [];
    const line = item => {
        const href = item.activity && safeUrl(item.activity.lien);
        const text = esc(item.text);
        return `<li><span class="book-time">${esc(time(item.time) || '—')}</span><span class="book-what">${item.tag ? `<b>${esc(item.tag)}</b> ` : ''}${href ? `<a href="${href}">${text}</a>` : text}${item.end ? ` ${esc(`(jusqu’à ${time(item.end)})`)}` : ''}</span></li>`;
    };
    const dayHtml = (stage, date) => {
        const day = toDate(date);
        const others = dated.filter(item => !placed.has(item) && day && toDate(item.date) && sameDay(toDate(item.date), day));
        others.forEach(item => placed.add(item));
        const items = [
            ...(stage.activites || []).filter(activity => activity.date === date).map(activity => ({ activity, time: activity.heure, end: activity.heureFin, text: activity.texte || 'Activité' })),
            ...others
        ].sort((a, b) => sortKey(a.time).localeCompare(sortKey(b.time)));
        const rows = items.map((item, index) => {
            const walk = index && item.activity && items[index - 1].activity ? step(items[index - 1].activity, item.activity) : '';
            return `${walk ? `<li class="book-walk">${esc(walk)}</li>` : ''}${line(item)}`;
        }).join('');
        const notes = memories.filter(memory => !placed.has(memory) && day && toDate(memory.date) && sameDay(toDate(memory.date), day));
        notes.forEach(memory => placed.add(memory));
        return `<div class="book-day"><h4>${esc(dateLabel(date))}</h4>${rows ? `<ul>${rows}</ul>` : notes.length ? '' : '<p class="book-empty">Rien de prévu pour l’instant.</p>'}${notes.map(memory => `<p class="book-memory">${esc(memory.texte)}</p>`).join('')}</div>`;
    };
    const stageHtml = (stage, index) => {
        const list = days(stage);
        const lost = (stage.activites || []).filter(activity => !list.includes(activity.date));
        const heading = `${index ? '' : '<h2>Planning jour par jour</h2>'}<h3>${esc(stage.ville || 'Étape')}</h3>${stage.hotel ? `<p>${esc(`Hébergement : ${stage.hotel}`)}</p>` : ''}`;
        const [first = '', ...others] = list.map(date => dayHtml(stage, date));
        return `<div class="book-stage">${keep(heading, first)}${others.join('')}${
            lost.length ? `<div class="book-day"><h4>Sans journée</h4><ul>${lost.map(activity => line({ activity, time: activity.heure, text: join(activity.texte, dateText(activity.date)) })).join('')}</ul></div>` : ''}</div>`;
    };
    const planning = stages.map(stageHtml).join('');
    // Journées sans étape : leurs souvenirs sont gardés aussi.
    const otherMemories = memories.filter(memory => !placed.has(memory)).sort(byDate).map(memory => card(dateLabel(memory.date), memory.texte));

    const flightCard = item => card(join(item.type, `${flightPlace(item, 'dep')} → ${flightPlace(item, 'arr')}`),
        join(dateLabel(item.date), item.compagnie, item.num1),
        join(item.depTime && `Départ ${time(item.depTime)}`, item.depAirportName, known(item.depTerminal) && `terminal ${item.depTerminal}`, known(item.depGate) && `porte ${item.depGate}`),
        item.layoverCode && join(`Escale ${item.layoverCode}`, item.layoverDuration, item.num2),
        join(item.arrTime && `Arrivée ${arrivalClock(item)}`, item.arrAirportName, known(item.arrTerminal) && `terminal ${item.arrTerminal}`),
        secret(join(known(item.pnr) && `Référence ${item.pnr}`, known(item.seats) && `Places ${item.seats}`)));
    const transportCard = item => card(join(item.type, `${item.depStation || ''} → ${item.arrStation || ''}`),
        join(dateLabel(item.date), secret(item.train)),
        join(item.depTime && `Départ ${time(item.depTime)}`, known(item.depPlatform) && `quai ${item.depPlatform}`, item.arrTime && `arrivée ${arrivalClock(item)}`, known(item.arrPlatform) && `quai ${item.arrPlatform}`),
        secret(known(item.seat) && `Place ${item.seat}`), secret(item.notes));
    const travel = [...flights.map(item => ({ date: item.date, time: item.depTime, html: flightCard(item) })), ...transports.map(item => ({ date: item.date, time: item.depTime, html: transportCard(item) }))]
        .sort(byDate).map(item => item.html);
    const bookingCards = bookings.map(item => ({ item, date: item.date, time: item.heure })).sort(byDate)
        .map(({ item }) => card(item.nom || 'Réservation', join(dateLabel(item.date), time(item.heure), bookingState(item)), item.lieu, secret(known(item.reference) && `Référence ${item.reference}`), secret(item.notes)));
    const infos = show.infos && !isPrivate ? (trip.infos || []).map(item => card(item.titre || 'Info', item.desc)) : [];

    const tasks = !show.checklist ? [] : [...(trip.checklist || []).map(item => ({ ...item, group: category(item.categorie) })),
        ...stages.flatMap(stage => (trip.checklistsJour?.[stage.id] || []).map(item => ({ ...item, group: stage.ville || 'Étape' })))];
    const groups = [...new Set(tasks.map(item => item.group))];
    const checklist = groups.map(group => `<div class="book-card"><h3>${esc(group)}</h3><ul class="book-tasks">${tasks.filter(item => item.group === group)
        .map(item => `<li>${item.checked ? '☑' : '☐'} ${esc(item.texte)}</li>`).join('')}</ul></div>`);

    const budget = show.budget && summary && (trip.budget || []).length ? budgetBlocks(trip, summary, esc) : [];

    const stageList = stages.length ? `<ol class="book-stages">${stages.map(stage => `<li><b>${esc(stage.ville || 'Étape')}</b> ${esc(join([stage.dateStart, stage.dateEnd].filter(Boolean).map(value => dateText(value)).join(' – '), plural(days(stage).length, 'jour')))}</li>`).join('')}</ol>` : '';
    return `${coverHtml(trip, 'GetReady · Carnet de voyage', isExample, helpers, stageList)}${
        planning ? `<section class="book-section">${planning}</section>` : section('Planning jour par jour', ['<p class="book-empty">Pas encore d’étape dans ce voyage.</p>'])}${
        section(planning ? 'Autres souvenirs' : 'Souvenirs', otherMemories)}${section('Vols et trajets', travel)}${section('Réservations', bookingCards)}${section('Infos utiles', infos)}${section('Préparatifs', checklist)}${section('Budget', budget)}${footerHtml(esc, today, 'Vérifie les horaires avant de partir : ce document ne se met pas à jour.')}`;
}
