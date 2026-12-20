// Carnet de voyage à imprimer ou à enregistrer en PDF. Ici, seulement le contenu : js/app.js l'ouvre dans la fenêtre
// d'impression de l'appareil. Rien n'est envoyé, et rien n'est disponible ailleurs que sur cet appareil.

const join = (...parts) => parts.map(part => String(part ?? '').trim()).filter(Boolean).join(' · ');
const known = value => (/^\s*[-–—]?\s*$/.test(String(value ?? '')) ? '' : value); // « — » : pas encore connu
const plural = (count, word) => `${count} ${word}${count > 1 ? 's' : ''}`;

function money(amount, currency) {
    try { return new Intl.NumberFormat('fr-FR', { style: 'currency', currency: currency || 'EUR' }).format(amount); }
    catch { return `${amount} ${currency || ''}`.trim(); }
}

// show : { travel, bookings, infos, checklist, budget, memories }. isPrivate : sans références, places, notes, souvenirs ni infos utiles.
// helpers (js/app.js) : esc, safeUrl, toDate, sameDay, fullDate, clock, sortKey, days(étape), step(avant, après), arrival(vol ou trajet), category, total.
export function tripBookHtml(trip, { show, isPrivate = false, isExample = false, today = new Date() }, helpers) {
    const { esc, safeUrl, toDate, sameDay, fullDate, clock, sortKey, days, step, arrival = () => '', category, total } = helpers;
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
            lost.length ? `<div class="book-day"><h4>Sans journée</h4><ul>${lost.map(activity => line({ activity, time: activity.heure, text: join(activity.texte, activity.date) })).join('')}</ul></div>` : ''}</div>`;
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

    const expenses = show.budget ? trip.budget || [] : [];
    const sum = expenses.length ? total(expenses) : null;
    const budget = expenses.length ? [`<table class="book-budget"><tbody>${expenses.map(item => `<tr><td>${esc(item.nom)}</td><td>${esc(item.paid ? 'payé' : 'à payer')}</td><td>${esc(money(Number(item.amount ?? item.eur) || 0, item.currency))}</td></tr>`).join('')}${
        sum ? `<tr class="book-total"><td>Total</td><td></td><td>${esc(money(sum.amount, sum.currency))}</td></tr>` : ''}</tbody></table>${sum ? '' : '<p class="book-empty">Total non calculé : il manque un taux de change.</p>'}`] : [];

    const start = trip.tripStart && toDate(trip.tripStart);
    const end = trip.tripEnd && toDate(trip.tripEnd);
    const range = start && end && !sameDay(start, end) ? `Du ${fullDate(trip.tripStart).toLowerCase()} au ${fullDate(trip.tripEnd).toLowerCase()} ${end.getFullYear()}` : start ? `${fullDate(trip.tripStart)} ${start.getFullYear()}` : 'Dates à choisir';
    const people = (trip.budgetPeople || []).join(', ');
    return `<header class="book-cover"><p class="book-brand">GetReady · Carnet de voyage</p><h1>${esc(trip.tripTitle || 'Mon séjour')}</h1><p>${esc(range)}</p>${people ? `<p>${esc(`Avec ${people}`)}</p>` : ''}${
        isExample ? '<p class="book-example">Voyage d’exemple : toutes les informations sont inventées.</p>' : ''}${
        stages.length ? `<ol class="book-stages">${stages.map(stage => `<li><b>${esc(stage.ville || 'Étape')}</b> ${esc(join([stage.dateStart, stage.dateEnd].filter(Boolean).join(' – '), plural(days(stage).length, 'jour')))}</li>`).join('')}</ol>` : ''}</header>${
        planning ? `<section class="book-section">${planning}</section>` : section('Planning jour par jour', ['<p class="book-empty">Pas encore d’étape dans ce voyage.</p>'])}${
        section(planning ? 'Autres souvenirs' : 'Souvenirs', otherMemories)}${section('Vols et trajets', travel)}${section('Réservations', bookingCards)}${section('Infos utiles', infos)}${section('Préparatifs', checklist)}${section('Budget', budget)}<footer class="book-footer">${
        esc(`Créé le ${today.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })} avec GetReady. Vérifie les horaires avant de partir : ce document ne se met pas à jour.`)}</footer>`;
}
