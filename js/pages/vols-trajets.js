// Vols et trajets du Carnet : cartes, détail, formulaires, recherche d’un vol par son numéro.
// Le texte d’un vol collé est lu dans js/appli/lecture-vol.js ; l’e-mail de confirmation dans import-email.js.
import { pieceMarkHtml, piecesHtml, savePieceDraft } from '../pieces.js?v=317';
import { actionAttrs, completeLink, esc, safeUrl } from '../appli/textes.js?v=317';
import { appData, DEMO_PREVIEW, newItemId } from '../appli/etat.js?v=317';
import { dateBadgeHtml, dateToBookingValue, dateToPickerValue, parsePickerDate } from '../appli/dates.js?v=317';
import { clearFilledFieldErrors, reportFieldErrors, syncPickerControls } from '../appli/champs.js?v=317';
import { FLIGHT_STATUS_LABELS, flightTimes, terminalLabel, transportTimes, travelClockHtml, travelNoteHtml, travelTimePillsHtml } from '../appli/trajets.js?v=317';
import { parseVolPasteText } from '../appli/lecture-vol.js?v=317';
import { applyAppearancePreferences, closeModal, deleteWithUndo, hideImportNote, openModal, requireEditor, saveToLocalStorage, setEditModalDeleteVisible, usualDeparture } from '../appli/appels.js?v=317';

// --- APERÇU ET EDITION DES VOLS ---
export let expandedVols = {};

// Titre d'une carte de vol ou de trajet : un vrai bouton (T21), pour ouvrir le détail au clavier et dire s'il est
// ouvert. Toucher le reste de la carte fait la même chose. Le trajet complète le nom lu par le lecteur d'écran.
function travelCardToggleHtml(action, index, detailsId, isExpanded, title, from, to) {
    const route = [from, to].filter(Boolean).join(' vers ');
    return `<button type="button" class="card-title travel-card-toggle" ${actionAttrs(action, [index])} aria-expanded="${isExpanded}" aria-controls="${detailsId}" aria-label="${esc([title, route].filter(Boolean).join(', '))}">${esc(title)}</button>`;
}

function toggleVolExpand(index) {
    expandedVols[index] = !expandedVols[index];
    const card = document.querySelector(`#vols-list [data-vol-index="${index}"]`);
    const details = card?.querySelector('.travel-card-details');
    if (!card || !details) return;
    details.style.display = expandedVols[index] ? 'block' : 'none';
    details.innerHTML = expandedVols[index] ? buildVolDetailHtml(appData.vols[index], index) : '';
    details.classList.toggle('is-expanded', expandedVols[index]);
    card.classList.toggle('is-expanded', expandedVols[index]);
    card.querySelector('.travel-card-toggle')?.setAttribute('aria-expanded', String(expandedVols[index]));
    const chevron = card.querySelector('.travel-card-chevron');
    if (chevron) chevron.className = 'fa-solid fa-chevron-down travel-card-chevron';
}

function buildVolDetailHtml(vol, index) {
    const times = flightTimes(vol);
    const pnrHtml = vol.pnr ? `<div class="flight-meta-pill"><span>Réservation (PNR)</span><span>${esc(vol.pnr)}</span></div>` : '';
    const seatsHtml = vol.seats ? `<div class="flight-meta-pill"><span>Sièges</span><span>${esc(vol.seats)}</span></div>` : '';
    const ticketUrl = safeUrl(vol.ticketLink);
    const ticketHtml = ticketUrl ? `<div class="flight-meta-pill"><span>Billet électronique</span><span><a href="${ticketUrl}" target="_blank" rel="noopener" style="color: var(--ep-accent-text); text-decoration: underline;">Ouvrir</a></span></div>` : '';

    const flightStatusHtml = vol.flightStatus
        ? `<div class="flight-meta-pill"><span>État du vol</span><span>${esc(FLIGHT_STATUS_LABELS[vol.flightStatus] || vol.flightStatus)}${vol.flightLastUpdated ? ` · actualisé ${esc(vol.flightLastUpdated)}` : ''}</span></div>`
        : '';
    const flightQualityHtml = vol.flightQuality ? `<div class="flight-meta-pill"><span>Source des horaires</span><span>${esc(vol.flightQuality)}</span></div>` : '';
    const departureInfo = [
        vol.depAirportName,
        terminalLabel(vol.depTerminal),
        vol.depGate && `Porte ${vol.depGate}`,
        vol.depCheckInDesk && `Enregistrement ${vol.depCheckInDesk}`
    ].filter(Boolean).join(' · ');
    const arrivalInfo = [
        vol.arrAirportName,
        terminalLabel(vol.arrTerminal),
        vol.arrGate && `Porte ${vol.arrGate}`,
        vol.arrBaggageBelt && `Bagages ${vol.arrBaggageBelt}`
    ].filter(Boolean).join(' · ');

    let html = `
        <div class="flight-detail-segment">
            <div class="segment-dot"></div>
            <div class="segment-head">
                <span>${esc(vol.depCity)} (${esc(vol.dep)})</span>
                ${travelClockHtml(vol.depTime, times)}
            </div>
            <div class="segment-info">
                ${esc([departureInfo, vol.num1 && `Vol ${vol.num1}`].filter(Boolean).join(' · '))}
            </div>
        </div>
    `;

    if (vol.layoverCode) {
        const layoverTimesHtml = (vol.layoverArrTime || vol.layoverDepTime)
            ? `<div class="segment-info">Arrivée ${esc(vol.layoverArrTime || '—')} · Départ ${esc(vol.layoverDepTime || '—')}</div>`
            : '';
        html += `
            <div class="layover-card">
                <i class="fa-solid fa-clock"></i>
                <div>
                    <span>Escale à ${esc(vol.layoverCode)}${vol.layoverDuration ? ` (${esc(vol.layoverDuration)})` : ''}</span>
                    ${layoverTimesHtml}
                </div>
            </div>
        `;
    }

    html += `
        <div class="flight-detail-segment">
            <div class="segment-dot"></div>
            <div class="segment-head">
                <span>${esc(vol.arrCity)} (${esc(vol.arr)})</span>
                ${travelClockHtml(vol.arrTime, times, times?.when)}
            </div>
            <div class="segment-info">
                ${esc([arrivalInfo, vol.num2 && `Vol ${vol.num2}`].filter(Boolean).join(' · '))}
            </div>
        </div>
    `;

    const aircraftHtml = vol.aircraft
        ? `<div class="section-title" style="margin: 15px 0 8px 5px;">Appareils</div>
           <div class="aircraft-chips">
               ${vol.aircraft.split('&').map(a => a.trim()).filter(Boolean).map(a => `<span class="aircraft-chip"><i class="fa-solid fa-plane"></i> ${esc(a)}</span>`).join('')}
           </div>`
        : `<div class="flight-meta-pill"><span>Appareils</span><span>Non renseigné</span></div>`;

    html += `
        ${travelTimePillsHtml(times)}
        ${aircraftHtml}
        ${vol.aircraftRegistration ? `<div class="flight-meta-pill"><span>Immatriculation</span><span>${esc(vol.aircraftRegistration)}</span></div>` : ''}
        ${flightStatusHtml}
        ${flightQualityHtml}
        ${pnrHtml}
        ${seatsHtml}
        ${ticketHtml}
        ${piecesHtml('vols', vol.id)}
        <div style="text-align:right; margin-top: 10px;">
            <button ${actionAttrs('openEditVolModal', [index])} class="edit-action" aria-label="Modifier ce vol" title="Modifier ce vol">
                <i class="fa-solid fa-pen-to-square" aria-hidden="true"></i>
            </button>
        </div>
    `;
    return html;
}

export function openAddVolModal() {
    hideImportNote(document.getElementById('modal-vol'));
    document.getElementById('vol-modal-title').innerText = "Ajouter un vol";
    document.getElementById('vol-edit-index').value = "";
    setEditModalDeleteVisible('vols', false);
    ['vol-type', 'vol-compagnie', 'vol-date', 'vol-dep', 'vol-dep-city', 'vol-dep-airport', 'vol-dep-terminal', 'vol-dep-gate', 'vol-dep-checkin', 'vol-dep-time',
     'vol-num-1', 'vol-layover-code', 'vol-layover-duration', 'vol-layover-arr-time', 'vol-layover-dep-time',
     'vol-arr', 'vol-arr-city', 'vol-arr-airport', 'vol-arr-terminal', 'vol-arr-gate', 'vol-arr-baggage',
     'vol-arr-time', 'vol-num-2', 'vol-aircraft', 'vol-aircraft-registration', 'vol-status', 'vol-status-updated', 'vol-data-quality', 'vol-seats', 'vol-pnr', 'vol-ticket-link', 'vol-paste-text'
    ].forEach(id => { document.getElementById(id).value = ''; });
    document.getElementById('vol-dep-city').value = usualDeparture();
    document.getElementById('vol-paste-feedback').textContent = '';
    document.getElementById('vol-lookup-number').value = '';
    flightLookupResults = [];
    renderFlightLookupResults();
    setFlightLookupFeedback('');
    syncPickerControls(document.getElementById('modal-vol'));
    openModal('modal-vol');
}

function openEditVolModal(index) {
    hideImportNote(document.getElementById('modal-vol'));
    const vol = appData.vols[index];
    if (vol) {
        document.getElementById('vol-paste-text').value = '';
        document.getElementById('vol-paste-feedback').textContent = '';
        document.getElementById('vol-modal-title').innerText = "Modifier le vol";
        document.getElementById('vol-edit-index').value = index;
        setEditModalDeleteVisible('vols', true, vol);
        document.getElementById('vol-type').value = vol.type || '';
        document.getElementById('vol-compagnie').value = vol.compagnie || '';
        document.getElementById('vol-date').value = vol.date || '';

        document.getElementById('vol-dep').value = vol.dep || '';
        document.getElementById('vol-dep-city').value = vol.depCity || '';
        document.getElementById('vol-dep-airport').value = vol.depAirportName || '';
        document.getElementById('vol-dep-terminal').value = vol.depTerminal || '';
        document.getElementById('vol-dep-gate').value = vol.depGate || '';
        document.getElementById('vol-dep-checkin').value = vol.depCheckInDesk || '';
        document.getElementById('vol-dep-time').value = vol.depTime || '';
        document.getElementById('vol-num-1').value = vol.num1 || '';

        document.getElementById('vol-layover-code').value = vol.layoverCode || '';
        document.getElementById('vol-layover-duration').value = vol.layoverDuration || '';
        document.getElementById('vol-layover-arr-time').value = vol.layoverArrTime || '';
        document.getElementById('vol-layover-dep-time').value = vol.layoverDepTime || '';

        document.getElementById('vol-arr').value = vol.arr || '';
        document.getElementById('vol-arr-city').value = vol.arrCity || '';
        document.getElementById('vol-arr-airport').value = vol.arrAirportName || '';
        document.getElementById('vol-arr-terminal').value = vol.arrTerminal || '';
        document.getElementById('vol-arr-gate').value = vol.arrGate || '';
        document.getElementById('vol-arr-baggage').value = vol.arrBaggageBelt || '';
        document.getElementById('vol-arr-time').value = vol.arrTime || '';
        document.getElementById('vol-num-2').value = vol.num2 || '';

        document.getElementById('vol-aircraft').value = vol.aircraft || '';
        document.getElementById('vol-aircraft-registration').value = vol.aircraftRegistration || '';
        document.getElementById('vol-status').value = vol.flightStatus || '';
        document.getElementById('vol-status-updated').value = vol.flightLastUpdated || '';
        document.getElementById('vol-data-quality').value = vol.flightQuality || '';
        document.getElementById('vol-seats').value = vol.seats || '';
        document.getElementById('vol-pnr').value = vol.pnr || '';
        document.getElementById('vol-ticket-link').value = vol.ticketLink || '';
        document.getElementById('vol-lookup-number').value = vol.num1 || '';
        flightLookupResults = [];
        document.getElementById('vol-lookup-results').innerHTML = '';
        setFlightLookupFeedback('');
        syncPickerControls(document.getElementById('modal-vol'));

        openModal('modal-vol');
    }
}

let flightLookupResults = [];

function setFlightLookupFeedback(message, state = '') {
    const feedback = document.getElementById('vol-lookup-feedback');
    if (!feedback) return;
    feedback.textContent = message;
    feedback.dataset.state = state;
}

function renderFlightLookupResults() {
    const container = document.getElementById('vol-lookup-results');
    if (!container) return;
    container.innerHTML = flightLookupResults.map((flight, index) => {
        const departure = flight.departure || {};
        const arrival = flight.arrival || {};
        const route = `${departure.code || 'Départ ?'} → ${arrival.code || 'Arrivée ?'}`;
        const times = [departure.time, arrival.time].filter(Boolean).join(' → ');
        const status = FLIGHT_STATUS_LABELS[flight.status] || flight.status;
        const airline = [flight.airline, flight.airlineCode && `(${flight.airlineCode})`].filter(Boolean).join(' ');
        const details = [airline, times, status].filter(Boolean).join(' · ');
        const timeDetails = [
            departure.scheduledTime && `Départ prévu ${departure.scheduledTime}`,
            departure.revisedTime && departure.revisedTime !== departure.scheduledTime && `estimé ${departure.revisedTime}`,
            arrival.scheduledTime && `Arrivée prévue ${arrival.scheduledTime}`,
            arrival.revisedTime && arrival.revisedTime !== arrival.scheduledTime && `estimée ${arrival.revisedTime}`
        ].filter(Boolean).join(' · ');
        const airportNames = [departure.name, arrival.name].filter(Boolean).join(' → ');
        const operational = [
            departure.terminal && `Départ · terminal ${departure.terminal}`,
            departure.gate && `porte ${departure.gate}`,
            departure.checkInDesk && `comptoir ${departure.checkInDesk}`,
            arrival.terminal && `Arrivée · terminal ${arrival.terminal}`,
            arrival.gate && `porte ${arrival.gate}`,
            arrival.baggageBelt && `bagages ${arrival.baggageBelt}`
        ].filter(Boolean).join(' · ');
        const aircraft = [flight.aircraft, flight.aircraftRegistration].filter(Boolean).join(' · ');
        const qualityLabels = { Basic: 'Horaires programmés', Live: 'Informations en direct', Approximate: 'Estimation' };
        const quality = (flight.quality || []).map(value => qualityLabels[value] || value).join(' · ');
        return `<button type="button" class="flight-lookup-result" ${actionAttrs('selectFlightLookupResult', [index])}>
            <span class="flight-lookup-result-plane"><i class="fa-solid fa-plane" aria-hidden="true"></i></span>
            <span class="flight-lookup-result-copy"><strong>${esc(flight.number || '')} · ${esc(route)}</strong><small>${esc(details || 'Détails à vérifier')}</small>
                ${airportNames ? `<small>${esc(airportNames)}</small>` : ''}
                ${timeDetails ? `<small>${esc(timeDetails)}</small>` : ''}
                ${operational ? `<small>${esc(operational)}</small>` : ''}
                ${aircraft ? `<small>Appareil : ${esc(aircraft)}</small>` : ''}
                ${quality ? `<small>${esc(quality)}</small>` : ''}
            </span>
            <i class="fa-solid fa-arrow-right flight-lookup-result-arrow" aria-hidden="true"></i>
        </button>`;
    }).join('');
}

// Démo publique (décision 0002, accord de Mohamed du 17/12/2026) : « Rechercher le vol » n'appelle pas le relais
// de vols (pas de quota RapidAPI consommé, aucun vrai vol présenté dans la démo). On fabrique ici, sans réseau,
// un exemple FICTIF avec exactement les mêmes champs qu'une réponse du relais (mapFlight dans flight-api/src/index.js).
// Il passe donc par le même affichage (renderFlightLookupResults) et le même « Choisir » (selectFlightLookupResult).
// Tout y est marqué comme inventé : la compagnie, les villes et les aéroports.
const DEMO_FLIGHT_LOOKUP_LABEL = 'Exemple fictif (démo)';

function buildDemoFlightLookupResult(flightNumber) {
    // Un côté du trajet (départ ou arrivée), avec les mêmes champs que le relais ; les champs vides ne remplissent rien.
    const side = (code, city, name, terminal, time) => ({
        code, city, name, terminal, gate: '', checkInDesk: '', baggageBelt: '',
        time, scheduledTime: time, revisedTime: '', runwayTime: '', quality: []
    });
    return {
        number: flightNumber, // le numéro tapé, déjà nettoyé (majuscules, sans espace ni tiret)
        airline: 'Compagnie fictive (démo)',
        airlineCode: '',
        status: '', // aucun état inventé (« Programmé », « En vol »…)
        lastUpdatedUtc: '', // aucune fausse date de mise à jour
        callSign: '',
        codeshareStatus: '',
        aircraft: '',
        aircraftRegistration: '',
        departure: side('ZZA', 'Valombre (fictif)', 'Aéroport de Valombre (fictif)', '1', '09:40'),
        arrival: side('ZZB', 'Port-Lumière (fictif)', 'Aéroport de Port-Lumière (fictif)', '2', '13:15'),
        // Affiché dans le résultat, puis copié dans « Source des horaires » par « Choisir » :
        // la mention suit le vol jusque dans sa fiche, une fois enregistré.
        quality: [DEMO_FLIGHT_LOOKUP_LABEL]
    };
}

async function searchFlightByNumber() {
    const rawNumber = document.getElementById('vol-lookup-number')?.value || '';
    const flightNumber = rawNumber.toUpperCase().replace(/[\s-]+/g, '');
    const date = parsePickerDate(document.getElementById('vol-date')?.value);
    const endpoint = String(window.CAP_COMMUN_FLIGHT_API_URL || '').trim().replace(/\/$/, '');
    const button = document.getElementById('vol-flight-search');

    flightLookupResults = [];
    renderFlightLookupResults();
    if (!/^[A-Z0-9]{3,10}$/.test(flightNumber)) {
        setFlightLookupFeedback('Saisis un numéro de vol valide, par exemple AF1234.', 'error');
        return;
    }
    if (!date) {
        setFlightLookupFeedback('Choisis d’abord la date de départ du vol.', 'error');
        return;
    }
    if (DEMO_PREVIEW) {
        // Démo : aucun appel réseau (ni fetch, ni relais). L'exemple fictif est affiché comme un vrai résultat,
        // avec une mention visible (le message est écrit avec textContent, le résultat avec esc()).
        flightLookupResults = [buildDemoFlightLookupResult(flightNumber)];
        renderFlightLookupResults();
        const dateLabel = date.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
        setFlightLookupFeedback(`${DEMO_FLIGHT_LOOKUP_LABEL} — aucun vol réel n’est recherché. Trajet inventé pour le vol ${flightNumber} du ${dateLabel} : choisis-le pour voir comment le formulaire se remplit.`, 'demo');
        return;
    }
    if (!endpoint) {
        setFlightLookupFeedback('Le formulaire est prêt. Il reste à connecter le service sécurisé de recherche (clé API et URL du Worker).', 'setup');
        return;
    }

    if (button) { button.disabled = true; button.setAttribute('aria-busy', 'true'); }
    setFlightLookupFeedback('Recherche du vol en cours…', 'loading');
    try {
        const response = await fetch(`${endpoint}/api/flight-search`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ flightNumber, date: dateToPickerValue(date) })
        });
        const payload = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error([payload.error, payload.detail].filter(Boolean).join(' — ') || 'La recherche du vol a échoué. Réessaie dans un instant.');
        flightLookupResults = Array.isArray(payload.results) ? payload.results : [];
        if (!flightLookupResults.length) {
            setFlightLookupFeedback(payload.message || 'Aucun vol trouvé pour ce numéro et cette date. Vérifie les informations ou essaie avec le numéro de la compagnie opératrice.', 'empty');
            return;
        }
        renderFlightLookupResults();
        setFlightLookupFeedback(`${flightLookupResults.length} résultat${flightLookupResults.length > 1 ? 's' : ''}. Sélectionne le bon trajet pour préremplir le formulaire.`, 'success');
    } catch (error) {
        setFlightLookupFeedback(error.message || 'Connexion au service impossible. Tu peux toujours remplir les champs manuellement.', 'error');
    } finally {
        if (button) { button.disabled = false; button.removeAttribute('aria-busy'); }
    }
}

function selectFlightLookupResult(index) {
    const flight = flightLookupResults[index];
    if (!flight) return;
    const put = (id, value) => { if (value) document.getElementById(id).value = value; };
    const departure = flight.departure || {};
    const arrival = flight.arrival || {};

    put('vol-num-1', flight.number || document.getElementById('vol-lookup-number').value.toUpperCase().replace(/[\s-]+/g, ''));
    put('vol-compagnie', [flight.airline, flight.airlineCode && `(${flight.airlineCode})`].filter(Boolean).join(' '));
    put('vol-type', document.getElementById('vol-type').value || 'Aller');
    put('vol-dep', departure.code);
    put('vol-dep-city', departure.city);
    put('vol-dep-airport', departure.name);
    put('vol-dep-terminal', departure.terminal);
    put('vol-dep-gate', departure.gate);
    put('vol-dep-checkin', departure.checkInDesk);
    put('vol-dep-time', departure.time);
    put('vol-arr', arrival.code);
    put('vol-arr-city', arrival.city);
    put('vol-arr-airport', arrival.name);
    put('vol-arr-terminal', arrival.terminal);
    put('vol-arr-gate', arrival.gate);
    put('vol-arr-baggage', arrival.baggageBelt);
    put('vol-arr-time', arrival.time);
    put('vol-aircraft', flight.aircraft);
    put('vol-aircraft-registration', flight.aircraftRegistration);
    put('vol-status', flight.status);
    put('vol-status-updated', flight.lastUpdatedUtc ? new Date(flight.lastUpdatedUtc).toLocaleString('fr-FR') : '');
    put('vol-data-quality', (flight.quality || []).map(value => ({ Basic: 'Horaires programmés', Live: 'Informations en direct', Approximate: 'Estimations' }[value] || value)).join(' · '));
    syncPickerControls(document.getElementById('modal-vol'));
    clearFilledFieldErrors(document.getElementById('modal-vol'));
    setFlightLookupFeedback('Vol ajouté au formulaire. Vérifie les horaires et les aéroports avant de l’enregistrer.', 'success');
}

function saveVol() {
    if (!requireEditor()) return;
    const index = document.getElementById('vol-edit-index').value;
    const volData = {
        type: document.getElementById('vol-type').value,
        compagnie: document.getElementById('vol-compagnie').value,
        date: dateToBookingValue(document.getElementById('vol-date').value, index === '' ? '' : appData.vols?.[parseInt(index)]?.date),

        dep: document.getElementById('vol-dep').value,
        depCity: document.getElementById('vol-dep-city').value,
        depAirportName: document.getElementById('vol-dep-airport').value,
        depTerminal: document.getElementById('vol-dep-terminal').value,
        depGate: document.getElementById('vol-dep-gate').value,
        depCheckInDesk: document.getElementById('vol-dep-checkin').value,
        depTime: document.getElementById('vol-dep-time').value,
        num1: document.getElementById('vol-num-1').value,

        layoverCode: document.getElementById('vol-layover-code').value,
        layoverDuration: document.getElementById('vol-layover-duration').value,
        layoverArrTime: document.getElementById('vol-layover-arr-time').value,
        layoverDepTime: document.getElementById('vol-layover-dep-time').value,

        arr: document.getElementById('vol-arr').value,
        arrCity: document.getElementById('vol-arr-city').value,
        arrAirportName: document.getElementById('vol-arr-airport').value,
        arrTerminal: document.getElementById('vol-arr-terminal').value,
        arrGate: document.getElementById('vol-arr-gate').value,
        arrBaggageBelt: document.getElementById('vol-arr-baggage').value,
        arrTime: document.getElementById('vol-arr-time').value,
        num2: document.getElementById('vol-num-2').value,

        aircraft: document.getElementById('vol-aircraft').value,
        aircraftRegistration: document.getElementById('vol-aircraft-registration').value,
        flightStatus: document.getElementById('vol-status').value,
        flightLastUpdated: document.getElementById('vol-status-updated').value,
        flightQuality: document.getElementById('vol-data-quality').value,
        seats: document.getElementById('vol-seats').value,
        pnr: document.getElementById('vol-pnr').value,
        ticketLink: completeLink(document.getElementById('vol-ticket-link').value)
    };

    if (!volData.date || !volData.dep.trim() || !volData.arr.trim() || volData.ticketLink === null) {
        reportFieldErrors([
            [document.getElementById('vol-date'), volData.date ? '' : 'Indique la date du vol.'],
            [document.getElementById('vol-dep'), volData.dep.trim() ? '' : 'Indique le code de l’aéroport de départ, par exemple CDG.'],
            [document.getElementById('vol-arr'), volData.arr.trim() ? '' : 'Indique le code de l’aéroport d’arrivée, par exemple LIS.'],
            [document.getElementById('vol-ticket-link'), volData.ticketLink === null ? 'Lien non valide. Ex. : https://exemple.fr/billet' : '']
        ]);
        return;
    }

    // Identifiant du vol : il relie la photo ou le PDF du billet, gardés sur l'appareil.
    volData.id = (index !== "" && appData.vols[parseInt(index)]?.id) || newItemId();
    if (index !== "") {
        appData.vols[parseInt(index)] = volData;
    } else {
        appData.vols.push(volData);
    }

    saveToLocalStorage();
    renderVols();
    applyAppearancePreferences();
    void savePieceDraft('vols', volData.id);
    closeModal('modal-vol');
}

// Les cartes ouvertes sont rangées par position : sans ce calcul, supprimer un vol ouvrait la carte suivante. « Annuler »
// remet aussi les cartes comme avant.
function openCardsAfterDelete(expanded, index, count) {
    const before = { ...expanded };
    const after = {};
    Object.entries(before).forEach(([key, open]) => {
        const position = Number(key);
        if (position !== index) after[position > index ? position - 1 : position] = open;
    });
    return length => {
        Object.keys(expanded).forEach(key => delete expanded[key]);
        Object.assign(expanded, length < count ? after : before);
    };
}

export function deleteVol(index) {
    if (!requireEditor()) return;
    const vol = appData.vols?.[index];
    if (!vol) return;
    const syncOpenCards = openCardsAfterDelete(expandedVols, index, appData.vols.length);
    deleteWithUndo(`Supprimé : vol ${vol.num1 || [vol.dep, vol.arr].filter(Boolean).join(' → ')}`.trim(), ['vols'], () => appData.vols.splice(index, 1), () => {
        syncOpenCards(appData.vols.length);
        renderVols();
        applyAppearancePreferences();
    });
}

export function renderVols() {
    const list = document.getElementById('vols-list');
    list.innerHTML = '';
    if (!appData.vols.length) {
        list.innerHTML = `<p>Aucun vol enregistré. Ajoute les trajets réservés pour les retrouver facilement.</p>`;
        return;
    }
    let html = '';
    appData.vols.forEach((vol, index) => {
        const isExpanded = !!expandedVols[index];
        html += `
                <div class="card clickable flight-card${isExpanded ? ' is-expanded' : ''}" data-vol-index="${index}" ${actionAttrs('toggleVolExpand', [index])}>
                <div class="card-header-row">
                    <div class="card-title-group">
                        <div class="card-icon"><i class="fa-solid fa-plane"></i></div>
                        <div>
                            ${travelCardToggleHtml('toggleVolExpand', index, `vol-details-${index}`, isExpanded, [vol.type, vol.compagnie].map(part => String(part || '').trim()).filter(Boolean).join(' — ') || 'Vol', vol.depCity || vol.dep, vol.arrCity || vol.arr)}
                            <div class="card-subtitle">${esc([vol.num1, vol.num2].filter(Boolean).join(' & '))} ${pieceMarkHtml('vols', vol.id)}</div>
                        </div>
                    </div>
                    ${dateBadgeHtml(vol.date)}
                </div>
                <div class="flight-route">
                    <div class="flight-airport">
                        <div class="airport-code">${esc(vol.dep)}</div>
                        <div class="airport-city">${esc(vol.depCity)}</div>
                    </div>
                    <div class="flight-line-container">
                        <div class="flight-line"></div>
                        <i class="fa-solid fa-plane flight-icon-center"></i>
                    </div>
                    <div class="flight-airport right">
                        <div class="airport-code">${esc(vol.arr)}</div>
                        <div class="airport-city">${esc(vol.arrCity)}</div>
                    </div>
                </div>
                ${travelNoteHtml(flightTimes(vol))}
                <div class="travel-card-details" id="vol-details-${index}" style="display: ${isExpanded ? 'block' : 'none'}; margin-top: 16px; padding-top: 14px; border-top: 1.5px dashed var(--ep-line-strong);">
                    ${isExpanded ? buildVolDetailHtml(vol, index) : ''}
                </div>
                <div style="text-align: center; margin-top: 8px; color: #ccc;">
                    <i class="fa-solid fa-chevron-down travel-card-chevron"></i>
                </div>
            </div>
        `;
    });
    list.innerHTML = html;
}

// --- TRANSPORTS ---
const transportIcons = {
    "Train": "fa-train",
    "Shinkansen": "fa-train",
    "Limited Express": "fa-train-subway",
    "Train Local": "fa-train-subway",
    "Métro": "fa-train-subway",
    "Bus": "fa-bus",
    "Voiture": "fa-car",
    "Bateau": "fa-ship",
    "Autre": "fa-route"
};

export let expandedTransports = {};

function toggleTransportExpand(index) {
    expandedTransports[index] = !expandedTransports[index];
    const card = document.querySelector(`#transports-list [data-transport-index="${index}"]`);
    const details = card?.querySelector('.travel-card-details');
    if (!card || !details) return;
    details.style.display = expandedTransports[index] ? 'block' : 'none';
    details.innerHTML = expandedTransports[index] ? buildTransportDetailHtml(appData.transports[index], index) : '';
    details.classList.toggle('is-expanded', expandedTransports[index]);
    card.classList.toggle('is-expanded', expandedTransports[index]);
    card.querySelector('.travel-card-toggle')?.setAttribute('aria-expanded', String(expandedTransports[index]));
    const chevron = card.querySelector('.travel-card-chevron');
    if (chevron) chevron.className = 'fa-solid fa-chevron-down travel-card-chevron';
}

function buildTransportDetailHtml(t, index) {
    const times = transportTimes(t);
    const depVoieHtml = t.depPlatform ? `<div class="flight-meta-pill"><span>Voie de départ</span><span>${esc(t.depPlatform)}</span></div>` : '';
    const arrVoieHtml = t.arrPlatform ? `<div class="flight-meta-pill"><span>Voie d'arrivée</span><span>${esc(t.arrPlatform)}</span></div>` : '';
    const seatHtml = t.seat ? `<div class="flight-meta-pill"><span>Siège / Voiture</span><span>${esc(t.seat)}</span></div>` : '';
    const notesHtml = t.notes ? `<div class="flight-meta-pill"><span>Notes</span><span>${esc(t.notes)}</span></div>` : '';

    return `
        <div class="flight-detail-segment">
            <div class="segment-dot"></div>
            <div class="segment-head">
                <span>${esc(t.depStation)}</span>
                ${travelClockHtml(t.depTime, times)}
            </div>
        </div>
        <div class="flight-detail-segment">
            <div class="segment-dot"></div>
            <div class="segment-head">
                <span>${esc(t.arrStation)}</span>
                ${travelClockHtml(t.arrTime, times, times?.when)}
            </div>
        </div>
        ${travelTimePillsHtml(times)}
        ${depVoieHtml}
        ${arrVoieHtml}
        ${seatHtml}
        ${notesHtml}
        ${piecesHtml('transports', t.id)}
        <div style="text-align:right; margin-top: 10px;">
            <button ${actionAttrs('openEditTransportModal', [index])} class="edit-action" aria-label="Modifier ce transport" title="Modifier ce transport">
                <i class="fa-solid fa-pen-to-square" aria-hidden="true"></i>
            </button>
        </div>
    `;
}

export function renderTransports() {
    const list = document.getElementById('transports-list');
    if (!list) return;
    list.innerHTML = '';

    if (!appData.transports || appData.transports.length === 0) {
        list.innerHTML = `<p>Aucun trajet pour le moment.</p>`;
        return;
    }

    let html = '';
    appData.transports.forEach((t, index) => {
        const icon = transportIcons[t.type] || 'fa-train';
        const isExpanded = !!expandedTransports[index];
        html += `
                <div class="card clickable transport-card${isExpanded ? ' is-expanded' : ''}" data-transport-index="${index}" ${actionAttrs('toggleTransportExpand', [index])}>
                <div class="card-header-row">
                    <div class="card-title-group">
                        <div class="card-icon"><i class="fa-solid ${icon}"></i></div>
                        <div>
                            ${travelCardToggleHtml('toggleTransportExpand', index, `transport-details-${index}`, isExpanded, t.train || t.type || '', t.depStation, t.arrStation)}
                            <div class="card-subtitle">${t.train && t.type ? esc(t.type) : ''} ${pieceMarkHtml('transports', t.id)}</div>
                        </div>
                    </div>
                    ${dateBadgeHtml(t.date)}
                </div>
                <div class="flight-route">
                    <div class="flight-airport">
                        <div class="airport-code is-name">${esc(t.depStation)}</div>
                        <div class="airport-city">${esc(t.depTime || '')}</div>
                    </div>
                    <div class="flight-line-container">
                        <div class="flight-line"></div>
                        <i class="fa-solid ${icon} flight-icon-center"></i>
                    </div>
                    <div class="flight-airport right">
                        <div class="airport-code is-name">${esc(t.arrStation)}</div>
                        <div class="airport-city">${esc(t.arrTime || '')}</div>
                    </div>
                </div>
                ${travelNoteHtml(transportTimes(t))}
                <div class="travel-card-details" id="transport-details-${index}" style="display: ${isExpanded ? 'block' : 'none'}; margin-top: 16px; padding-top: 14px; border-top: 1.5px dashed var(--ep-line-strong);">
                    ${isExpanded ? buildTransportDetailHtml(t, index) : ''}
                </div>
                <div style="text-align: center; margin-top: 8px; color: #ccc;">
                    <i class="fa-solid fa-chevron-down travel-card-chevron"></i>
                </div>
            </div>
        `;
    });
    list.innerHTML = html;
}

export function openAddTransportModal() {
    hideImportNote(document.getElementById('modal-transport'));
    document.getElementById('transport-modal-title').innerText = "Ajouter un trajet";
    document.getElementById('transport-edit-id').value = "";
    setEditModalDeleteVisible('transports', false);
    document.getElementById('transport-type').value = "Train";
    document.getElementById('transport-nom').value = "";
    document.getElementById('transport-date').value = "";
    document.getElementById('transport-dep-gare').value = usualDeparture();
    document.getElementById('transport-dep-heure').value = "";
    document.getElementById('transport-dep-voie').value = "";
    document.getElementById('transport-arr-gare').value = "";
    document.getElementById('transport-arr-heure').value = "";
    document.getElementById('transport-arr-voie').value = "";
    document.getElementById('transport-siege').value = "";
    document.getElementById('transport-notes').value = "";
    openModal('modal-transport');
}

function openEditTransportModal(index) {
    hideImportNote(document.getElementById('modal-transport'));
    const t = appData.transports[index];
    if (!t) return;
    document.getElementById('transport-modal-title').innerText = "Modifier le trajet";
    document.getElementById('transport-edit-id').value = index;
    setEditModalDeleteVisible('transports', true, t);
    document.getElementById('transport-type').value = t.type || "Train";
    document.getElementById('transport-nom').value = t.train || "";
    document.getElementById('transport-date').value = t.date || "";
    document.getElementById('transport-dep-gare').value = t.depStation || "";
    document.getElementById('transport-dep-heure').value = t.depTime || "";
    document.getElementById('transport-dep-voie').value = t.depPlatform || "";
    document.getElementById('transport-arr-gare').value = t.arrStation || "";
    document.getElementById('transport-arr-heure').value = t.arrTime || "";
    document.getElementById('transport-arr-voie').value = t.arrPlatform || "";
    document.getElementById('transport-siege').value = t.seat || "";
    document.getElementById('transport-notes').value = t.notes || "";
    openModal('modal-transport');
}

function saveTransport() {
    if (!requireEditor()) return;
    const editIndex = document.getElementById('transport-edit-id').value;
    const type = document.getElementById('transport-type').value;
    const train = document.getElementById('transport-nom').value.trim();
    const date = dateToBookingValue(document.getElementById('transport-date').value, editIndex === '' ? '' : appData.transports?.[parseInt(editIndex)]?.date);
    const depStation = document.getElementById('transport-dep-gare').value.trim();
    const depTime = document.getElementById('transport-dep-heure').value.trim();
    const depPlatform = document.getElementById('transport-dep-voie').value.trim();
    const arrStation = document.getElementById('transport-arr-gare').value.trim();
    const arrTime = document.getElementById('transport-arr-heure').value.trim();
    const arrPlatform = document.getElementById('transport-arr-voie').value.trim();
    const seat = document.getElementById('transport-siege').value.trim();
    const notes = document.getElementById('transport-notes').value.trim();

    if (!date || !depStation || !arrStation) {
        reportFieldErrors([
            [document.getElementById('transport-date'), date ? '' : 'Indique la date du trajet.'],
            [document.getElementById('transport-dep-gare'), depStation ? '' : 'Indique le lieu de départ.'],
            [document.getElementById('transport-arr-gare'), arrStation ? '' : 'Indique le lieu d’arrivée.']
        ]);
        return;
    }

    if (!appData.transports) appData.transports = [];

    const id = (editIndex !== "" && appData.transports[parseInt(editIndex)]?.id) || newItemId();
    if (editIndex !== "") {
        const i = parseInt(editIndex);
        appData.transports[i] = { ...appData.transports[i], id, type, train, date, depStation, depTime, depPlatform, arrStation, arrTime, arrPlatform, seat, notes };
    } else {
        appData.transports.push({ id, type, train, date, depStation, depTime, depPlatform, arrStation, arrTime, arrPlatform, seat, notes });
    }

    saveToLocalStorage();
    renderTransports();
    void savePieceDraft('transports', id);
    closeModal('modal-transport');
}

export function deleteTransport(index) {
    if (!requireEditor()) return;
    const transport = appData.transports?.[index];
    if (!transport) return;
    const syncOpenCards = openCardsAfterDelete(expandedTransports, index, appData.transports.length);
    deleteWithUndo(`Supprimé : trajet ${[transport.depStation, transport.arrStation].filter(Boolean).join(' → ')}`.trim(), ['transports'], () => appData.transports.splice(index, 1), () => {
        syncOpenCards(appData.transports.length);
        renderTransports();
    });
}

// Boutons et champs de cette page (data-action), ajoutés à la liste ACTIONS d'app.js.
export const VOLS_TRAJETS_ACTIONS = {
    toggleVolExpand,
    openAddVolModal,
    openEditVolModal,
    parseVolPasteText,
    searchFlightByNumber,
    selectFlightLookupResult,
    saveVol,
    toggleTransportExpand,
    openAddTransportModal,
    openEditTransportModal,
    saveTransport
};
