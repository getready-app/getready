// Mode « Aujourd'hui » (lot 3, choisi par Mohamed le 20/12/2026) : pendant le séjour, l'accueil commence par la journée.
// Ici, seulement le calcul et le HTML, sans rien lire dans la page : js/app.js donne les événements du jour et l'heure.
// Rien n'est enregistré, et aucune nouvelle information n'est demandée.

// Un rendez-vous reste « prochain » 20 minutes après son heure : on peut être en retard.
export const LATE_MINUTES = 20;

const minutesOf = clock => (/^\d{2}:\d{2}$/.test(clock || '') ? Number(clock.slice(0, 2)) * 60 + Number(clock.slice(3)) : null);
// shift : minutes entre l'heure du lieu et celle de l'appareil (js/fuseaux.js). Sans lui, les deux sont la même.
const startOf = item => minutesOf(item.clock) + (item.shift || 0);
const dayStart = date => new Date(date.getFullYear(), date.getMonth(), date.getDate());
const dayGap = (from, to) => Math.round((dayStart(to) - dayStart(from)) / 86400000);

// Jour du séjour : { day: 3, total: 8 }, ou null hors du séjour.
export function tripDay(start, end, now) {
    if (!start || !end || dayGap(start, now) < 0 || dayGap(now, end) < 0) return null;
    return { day: dayGap(start, now) + 1, total: dayGap(start, end) + 1 };
}

// Événements du jour : déjà passés, le prochain, ensuite, et sans heure.
// Fin en minutes ; après minuit si elle est plus petite que le début. null : pas connue.
function endOf(clock, clockEnd) {
    const end = minutesOf(clockEnd);
    return end === null ? null : end > minutesOf(clock) ? end : end + 1440;
}

export function dayPlan(items, now) {
    const clock = now.getHours() * 60 + now.getMinutes();
    const timed = items.filter(item => minutesOf(item.clock) !== null).sort((a, b) => startOf(a) - startOf(b));
    // Avec une heure de fin, l'activité reste affichée tant qu'elle n'est pas finie.
    const isOver = item => startOf(item) < clock - LATE_MINUTES && !(item.clockEnd && endOf(item.clock, item.clockEnd) + (item.shift || 0) > clock);
    const index = timed.findIndex(item => !isOver(item));
    return {
        past: index < 0 ? timed : timed.slice(0, index),
        next: index < 0 ? null : timed[index],
        later: index < 0 ? [] : timed.slice(index + 1),
        untimed: items.filter(item => minutesOf(item.clock) === null)
    };
}

export function whenText(clock, now, clockEnd = '', shift = 0) {
    const gap = minutesOf(clock) + shift - (now.getHours() * 60 + now.getMinutes());
    if (gap < 0 && endOf(clock, clockEnd) > minutesOf(clock) - gap) return `En cours, jusqu’à ${clockEnd}`;
    if (gap < 0) return `Prévu il y a ${-gap} min`;
    if (gap === 0) return 'C’est maintenant';
    if (gap < 60) return `Dans ${gap} min`;
    return `Dans ${Math.floor(gap / 60)} h${gap % 60 ? ` ${String(gap % 60).padStart(2, '0')}` : ''}`;
}

// « 20:00 sur cet appareil » quand il n'est pas à l'heure du lieu ; vide sinon.
export function deviceClock({ clock, shift }) {
    if (!shift || minutesOf(clock) === null) return '';
    const total = minutesOf(clock) + shift, minutes = (total + 2880) % 1440;
    const day = total < 0 ? ' la veille' : total >= 1440 ? ' le lendemain' : '';
    return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}${day} sur cet appareil`;
}

// Numéro écrit dans les notes d'une réservation. Prudent : « + » et l'indicatif, ou un numéro français à 10 chiffres ; une
// référence de billet n'est jamais prise pour un numéro.
export function findPhone(text) {
    const found = String(text || '').match(/(?<![\w+])(?:\+\d(?:[\s.()-]{0,2}\d){7,13}|0[1-9](?:[\s.-]?\d{2}){4})(?![\w-])/);
    return found ? { label: found[0].trim(), dial: found[0].replace(/[^\d+]/g, '') } : null;
}

// Trajet jusqu'à un lieu, sans choisir le mode : Google Maps propose le plus adapté.
export const directionsUrl = place => `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(place)}`;

// « ?q=Belvédère+Kondiaronk » dans un lien Google Maps : le nom du lieu suffit pour le trajet.
export function placeInMapsLink(link) {
    try {
        const url = new URL(link);
        return /(^|\.)google\.(com|[a-z]{2}|com?\.[a-z]{2})$/.test(url.hostname) ? (url.searchParams.get('q') || url.searchParams.get('query') || '').trim() : '';
    } catch {
        return '';
    }
}

const externalLink = (href, icon, label, look) => `<a class="${look} today-mode-button" href="${href}" target="_blank" rel="noopener noreferrer"><i class="fa-solid ${icon}" aria-hidden="true"></i><span>${label}</span></a>`;

// tools : { esc, safeUrl, actionAttrs, piecesHtml }
export function todayHtml({ plan, now, trip, stay }, { esc, safeUrl, actionAttrs, piecesHtml }) {
    const { next, later, untimed, past } = plan;
    const row = (item, isPast = false) => {
        const isActivity = item.type === 'activity';
        const tag = isActivity ? 'button' : 'div';
        return `<li><${tag} class="today-item${isActivity ? ' today-item-action' : ''}${isPast ? ' is-past' : ''}"${isActivity ? ` type="button" ${actionAttrs('openDashboardActivity', [item.programmeId, item.activityDate])}` : ''}>
            <span class="today-item-icon" aria-hidden="true"><i class="fa-solid ${item.icon}"></i></span>
            <span class="today-item-body"><span class="today-item-label">${esc(item.label)}</span>${item.sub ? `<span class="today-item-sub">${esc(item.sub)}</span>` : ''}</span>
            ${item.clock ? `<span class="today-item-time">${esc(item.clock)}${item.shift ? '<small>heure locale</small>' : ''}</span>` : ''}
            ${isActivity ? '<span class="visually-hidden"> · ouvrir dans l’itinéraire</span>' : ''}
        </${tag}></li>`;
    };
    const block = (title, items) => (items.length ? `<h3 class="today-mode-subtitle">${title}</h3><ul class="today-mode-list">${items.map(item => row(item)).join('')}</ul>` : '');

    const ticketLink = next ? safeUrl(next.ticketLink) : '';
    const nextHtml = next ? `
        <article class="today-mode-next" aria-labelledby="today-mode-next-label">
            <p class="today-mode-when"><strong>${esc(next.clock)}</strong><span data-today-when></span></p>
            ${next.shift ? `<p class="today-mode-detail">Heure locale · ${esc(deviceClock(next))}</p>` : ''}
            <h3 id="today-mode-next-label">${esc(next.label)}</h3>
            ${next.sub ? `<p class="today-mode-detail">${esc(next.sub)}</p>` : ''}
            ${next.reference && !String(next.sub).includes(next.reference) ? `<p class="today-mode-detail">Réf. ${esc(next.reference)}</p>` : ''}
            <div class="today-mode-actions">
                ${next.directions ? externalLink(esc(next.directions), 'fa-route', 'Itinéraire', 'ep-btn-primary') : ''}
                ${next.phone ? `<a class="ep-btn-tonal today-mode-button" href="tel:${esc(next.phone.dial)}" aria-label="Appeler le ${esc(next.phone.label)}"><i class="fa-solid fa-phone" aria-hidden="true"></i><span>Appeler</span></a>` : ''}
                ${ticketLink ? externalLink(ticketLink, 'fa-ticket', 'Ouvrir le billet', 'ep-btn-tonal') : ''}
            </div>
            ${next.piece ? piecesHtml(next.piece, next.id) : ''}
        </article>` : `
        <div class="today-mode-next is-free">
            <h3>${past.length || untimed.length ? 'Plus rien à heure fixe aujourd’hui' : 'Rien de prévu aujourd’hui'}</h3>
            <button type="button" class="ep-btn-tonal today-mode-button" ${actionAttrs('switchDashboardTab', ['programme', 'day'])}><i class="fa-solid fa-map-location-dot" aria-hidden="true"></i><span>Voir l’itinéraire</span></button>
        </div>`;

    const stayHtml = stay ? `
        <div class="today-mode-stay">
            <span class="today-item-icon" aria-hidden="true"><i class="fa-solid fa-bed"></i></span>
            <p><small>${stay.isLastDay ? 'Hébergement' : 'Ce soir'}</small><strong>${esc(stay.name)}</strong><span>${esc(stay.city)}</span></p>
            <div class="today-mode-actions">
                <button type="button" class="ep-btn-tonal today-mode-button" ${actionAttrs('showStayAddress', [stay.id])}><i class="fa-solid fa-taxi" aria-hidden="true"></i><span>Montrer l’adresse</span></button>
                ${externalLink(esc(directionsUrl(`${stay.name}, ${stay.city}`)), 'fa-route', 'Itinéraire', 'ep-btn-tonal')}
            </div>
        </div>` : '';

    return `
        <div class="today-mode-heading">
            <div>
                <h2 id="today-mode-title">Aujourd’hui</h2>
                <p>${esc(now.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }))} · jour ${trip.day} sur ${trip.total}</p>
            </div>
            <div class="today-card-weather" id="today-card-weather" style="display:none;"></div>
        </div>
        ${nextHtml}
        ${block('Ensuite', later)}
        ${block('Dans la journée, sans heure', untimed)}
        ${past.length ? `<details class="today-mode-past"><summary>Déjà passé (${past.length})<i class="fa-solid fa-chevron-down" aria-hidden="true"></i></summary><ul class="today-mode-list">${past.map(item => row(item, true)).join('')}</ul></details>` : ''}
        ${stayHtml}
        <button type="button" class="ep-btn-secondary today-mode-button today-mode-expense" data-action="openAddBudgetModal"><i class="fa-solid fa-wallet" aria-hidden="true"></i><span>Ajouter une dépense</span></button>
    `;
}
