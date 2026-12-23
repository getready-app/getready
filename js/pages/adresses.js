// Carte & adresses du Carnet : hébergement de départ, activité d’arrivée, carte Google Maps publique et lien d’itinéraire.
import { esc, safeUrl } from '../appli/textes.js?v=313';
import { appData } from '../appli/etat.js?v=313';
import { itineraryDayText } from '../appli/dates.js?v=313';
import { buildDirectionsUrl, buildMapEmbedUrl, buildRouteEmbedUrl, extractLatLng, isShortMapsLink, mapsOpenLink, resolvedLinkCache, resolveShortLink } from '../appli/liens-cartes.js?v=313';

// --- CARTE & ADRESSES (sans clé API — iframe Google Maps publique) ---
let mapOrigin = '';
let mapOriginLink = '';
let mapDestination = '';
let mapDestinationLink = '';

function setMapResolvingHint(visible) {
    const hint = document.getElementById('map-resolving-hint');
    if (hint) hint.style.display = visible ? '' : 'none';
}

export function refreshMapEmbed() {
    const iframe = document.getElementById('map-embed-iframe');
    const link = document.getElementById('map-directions-link');
    if (!iframe) return;
    iframe.hidden = !mapOrigin && !mapDestination;
    if (link) link.hidden = iframe.hidden;

    let src = '';
    if (mapOrigin && mapDestination) {
        src = buildRouteEmbedUrl(mapOrigin, mapDestination);
        if (link) link.href = buildDirectionsUrl(mapDestination, mapOrigin);
    } else if (mapDestination) {
        src = buildMapEmbedUrl(mapDestination);
        if (link) link.href = mapDestinationLink || buildDirectionsUrl(mapDestination);
    } else if (mapOrigin) {
        src = buildMapEmbedUrl(mapOrigin);
        if (link) link.href = mapOriginLink || buildDirectionsUrl(mapOrigin);
    } else {
        // Aucun lieu choisi : ni carte vide, ni lien qui rouvrirait GetReady (T96).
        iframe.removeAttribute('src');
        link?.removeAttribute('href');
    }
    // Google ne reçoit le lieu que si la carte se voit : Carnet ouvert, rubrique « Infos ».
    if (src && iframe.getClientRects().length && iframe.getAttribute('src') !== src) iframe.src = src;
}

function updateMapFromHotelSelect() {
    const select = document.getElementById('map-hotel-select');
    const opt = select && select.selectedIndex >= 0 ? select.options[select.selectedIndex] : null;
    mapOrigin = select ? select.value : '';
    mapOriginLink = opt ? (opt.dataset.link || '') : '';
    refreshMapEmbed();
    resolveSelectedLinkIfNeeded(select, opt, coords => { mapOrigin = coords; refreshMapEmbed(); });
}

function updateMapFromItinerarySelect() {
    const select = document.getElementById('map-itinerary-select');
    const opt = select && select.selectedIndex >= 0 ? select.options[select.selectedIndex] : null;
    mapDestination = select ? select.value : '';
    mapDestinationLink = opt ? (opt.dataset.link || '') : '';
    refreshMapEmbed();
    resolveSelectedLinkIfNeeded(select, opt, coords => { mapDestination = coords; refreshMapEmbed(); });
}

// Si l'option choisie a un lien raccourci non résolu, tente de récupérer
// les coordonnées exactes en arrière-plan et met à jour la carte une fois
// trouvées (sans bloquer l'affichage immédiat par recherche de nom). Ignore
// le résultat si l'utilisateur a changé de sélection entre-temps.
function resolveSelectedLinkIfNeeded(select, opt, applyCoords) {
    if (!opt || !opt.dataset.link || !isShortMapsLink(opt.dataset.link)) return;
    if (extractLatLng(opt.dataset.link)) return;
    const key = opt.dataset.link.trim();
    const stillSelected = () => select && select.options[select.selectedIndex] === opt;
    if (key in resolvedLinkCache) {
        if (resolvedLinkCache[key] && stillSelected()) applyCoords(resolvedLinkCache[key]);
        return;
    }
    setMapResolvingHint(true);
    resolveShortLink(opt.dataset.link).then(coords => {
        setMapResolvingHint(false);
        if (coords && stillSelected()) applyCoords(coords);
    });
}

export function populateHotelMapSelect() {
    const select = document.getElementById('map-hotel-select');
    if (!select) return;
    const previousProgId = select.selectedIndex >= 0 ? select.options[select.selectedIndex].dataset.progId : '';

    let html = '<option value="">Choisir une destination</option>';
    (appData.programme || []).forEach(prog => {
        const nameQuery = `${prog.hotel}, ${prog.ville}`;
        const query = extractLatLng(prog.maps) || nameQuery;
        const rawLink = safeUrl(prog.maps);
        html += `<option value="${esc(query)}" data-link="${rawLink}" data-prog-id="${prog.id}">${esc(prog.ville)} — ${esc(prog.hotel)}</option>`;
    });
    select.innerHTML = html;

    const matchIndex = [...select.options].findIndex(o => o.dataset.progId === previousProgId && previousProgId);
    if (matchIndex >= 0) {
        select.selectedIndex = matchIndex;
    } else if (!mapOrigin && appData.programme && appData.programme.length > 0) {
        select.selectedIndex = 1;
    }
    updateMapFromHotelSelect();
}

// Liste toutes les activités déjà renseignées dans Itinéraire (avec heure et
// journée) pour pouvoir choisir directement une destination sans la retaper.
// Utilise le lien Google Maps propre à l'activité quand il existe.
export function populateItineraryMapSelect() {
    const select = document.getElementById('map-itinerary-select');
    if (!select) return;
    const previousValue = select.value;

    let html = '<option value="">-- Choisir une activité --</option>';
    (appData.programme || []).forEach(prog => {
        const activites = (prog.activites || [])
            .filter(act => mapsOpenLink(act.lien)) // uniquement les activités avec un lien Maps ou des coordonnées renseignés
            .slice().sort((a, b) => (a.date + ' ' + a.heure).localeCompare(b.date + ' ' + b.heure));
        activites.forEach(act => {
            const query = extractLatLng(act.lien) || `${act.texte}, ${prog.ville}`;
            const rawLink = safeUrl(act.lien);
            html += `<option value="${esc(query)}" data-link="${rawLink}">${esc(prog.ville)} · ${esc(itineraryDayText(act.date))} ${esc(act.heure)} — ${esc(act.texte)}</option>`;
        });
    });
    select.innerHTML = html;

    if (previousValue && [...select.options].some(o => o.value === previousValue)) {
        select.value = previousValue;
        mapDestinationLink = select.options[select.selectedIndex].dataset.link || '';
    }
}

// Boutons et champs de cette page (data-action), ajoutés à la liste ACTIONS d'app.js.
export const ADRESSES_ACTIONS = {
    updateMapFromHotelSelect,
    updateMapFromItinerarySelect
};
