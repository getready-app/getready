// Carte du séjour (page Itinéraire) : étapes et activités placées, filtre par étape, « Placer sur la carte ».
// La carte elle-même (MapLibre) et le calcul des lieux sont dans js/carte.js.
import { directionsUrl, placeInMapsLink } from '../aujourdhui.js?v=314';
import { createTripMap, formatPosition, mapView, searchPlaces, suggestedQuery, tripPlaces } from '../carte.js?v=314';
import { actionAttrs, esc } from '../appli/textes.js?v=314';
import { appData } from '../appli/etat.js?v=314';
import { itineraryDayText, timeSortKey } from '../appli/dates.js?v=314';
import { extractLatLng, findCityCoords } from '../appli/liens-cartes.js?v=314';
import { closeModal, openModal, renderProgramme, renderTodayCard, requireEditor, saveToLocalStorage, shouldReduceMotion } from '../appli/appels.js?v=314';

// --- CARTE DU SÉJOUR (js/carte.js) : toutes les étapes et activités dont la position est connue ---
// position (« lat,lng ») est ajoutée à une étape ou une activité par « Placer sur la carte ». Sinon, la position du lien.
let itineraryView = 'list';
let tripMap = null;         // carte affichée, ou null
let tripMapOpening = null;  // ouverture en cours
let tripMapDark = false;
let tripMapStage = '';      // étape choisie, vide : tout le séjour
let tripMapSelected = '';
let tripMapDrawn = '';      // lieux et étape déjà dessinés : la carte ne bouge que s'ils changent
let placeTarget = null;     // lieu que la fenêtre « Placer sur la carte » modifie
let stopPlacePicking = null;

function tripMapPlaces() {
    return tripPlaces(appData.programme, {
        dateText: itineraryDayText,
        locate: (item, type) => item.position || extractLatLng(type === 'stage' ? item.maps : item.lien) || (type === 'stage' ? findCityCoords(item.ville)?.join(',') : ''),
        sortKey: activity => timeSortKey(activity.heure)
    });
}

const isAppDark = () => document.documentElement.dataset.colorMode === 'dark' || (!document.documentElement.dataset.colorMode && window.matchMedia('(prefers-color-scheme: dark)').matches);

export function setItineraryView(view) {
    itineraryView = view === 'map' ? 'map' : 'list';
    renderTripMap();
}

export function renderTripMap() {
    const panel = document.getElementById('trip-map-panel');
    const list = document.getElementById('programme-list');
    const hasStages = (appData.programme || []).length > 0;
    document.getElementById('itinerary-view-switch').hidden = !hasStages;
    const isMap = hasStages && itineraryView === 'map';
    document.querySelectorAll('#itinerary-view-switch button').forEach(button => button.setAttribute('aria-pressed', String((button.id === 'itinerary-view-map') === isMap)));
    panel.hidden = !isMap;
    list.hidden = isMap;
    if (!isMap) { stopPlacePicking?.(); return; }

    const places = tripMapPlaces();
    const stages = places.filter(place => place.type === 'stage');
    if (!stages.some(stage => String(stage.id) === tripMapStage)) tripMapStage = '';
    document.getElementById('trip-map-filter').innerHTML = `<option value="">Tout le séjour</option>${stages.map(stage => `<option value="${esc(stage.id)}"${String(stage.id) === tripMapStage ? ' selected' : ''}>${stage.number} · ${esc(stage.name)}</option>`).join('')}`;
    const view = mapView(places, tripMapStage);
    renderTripMapSelected(view.shown);
    const missing = document.getElementById('trip-map-missing');
    missing.hidden = !view.missing.length;
    document.getElementById('trip-map-missing-count').textContent = `À placer sur la carte (${view.missing.length})`;
    document.getElementById('trip-map-missing-list').innerHTML = view.missing.map(place => `
        <li><span class="trip-map-missing-copy"><strong>${esc(place.name)}</strong><small>${esc([place.city, place.dateText, place.time].filter(Boolean).join(' · '))}</small></span>
        <button type="button" class="ep-btn-tonal trip-map-button" ${actionAttrs('openPlaceModal', [place.key])} aria-label="${esc(`Placer sur la carte : ${place.name}`)}">Placer</button></li>`).join('');
    void drawTripMap(view);
}

async function drawTripMap(view) {
    const message = document.getElementById('trip-map-message');
    const retry = document.getElementById('trip-map-retry');
    const dark = isAppDark();
    if (tripMap && dark !== tripMapDark) { tripMap.destroy(); tripMap = null; tripMapDrawn = ''; }
    if (!tripMap) {
        if (tripMapOpening) return;
        message.textContent = 'Ouverture de la carte…';
        message.hidden = false;
        retry.hidden = true;
        try {
            tripMapOpening = createTripMap(document.getElementById('trip-map'), { dark, still: shouldReduceMotion(), onSelect: selectTripMapPlace });
            tripMap = await tripMapOpening;
            tripMapDark = dark;
        } catch (error) {
            console.warn('Carte indisponible :', error);
            message.textContent = navigator.onLine === false ? 'La carte a besoin d’Internet. Ton planning reste disponible.' : 'La carte ne s’affiche pas pour le moment. Ton planning reste disponible.';
            retry.hidden = false;
            return;
        } finally {
            tripMapOpening = null;
        }
        if (itineraryView === 'map') renderTripMap(); // le séjour a pu changer pendant l'ouverture
        return;
    }
    message.hidden = true;
    retry.hidden = true;
    const drawn = JSON.stringify([tripMapStage, view.shown, view.line]);
    if (drawn !== tripMapDrawn) {
        const [stage] = JSON.parse(tripMapDrawn || '[null]');
        const isOnePlaceMoved = stage === tripMapStage && Boolean(tripMapSelected);
        tripMapDrawn = drawn;
        tripMap.show(view, { recenter: !isOnePlaceMoved });
    }
    tripMap.select(tripMapSelected);
}

function renderTripMapSelected(shown) {
    const card = document.getElementById('trip-map-selected');
    const place = shown.find(item => item.key === tripMapSelected);
    card.hidden = !place;
    if (!place) { tripMapSelected = ''; card.innerHTML = ''; return; }
    const details = [place.city, place.dateText, place.time].filter(Boolean).join(' · ');
    const day = place.type === 'activity' && place.date ? `<button type="button" class="ep-btn-tonal trip-map-button" ${actionAttrs('openDashboardActivity', [place.stageId, place.date])}>Voir la journée</button>` : '';
    card.innerHTML = `<h2>${esc(place.name)}</h2>${details ? `<p>${esc(details)}</p>` : ''}<div class="trip-map-actions">
        <a class="ep-btn-primary trip-map-button" href="${esc(directionsUrl(formatPosition(place.position)))}" target="_blank" rel="noopener noreferrer"><i class="fa-solid fa-route" aria-hidden="true"></i> Itinéraire</a>${day}
        <button type="button" class="ep-btn-tonal trip-map-button" ${actionAttrs('openPlaceModal', [place.key])}>Changer la position</button></div>`;
}

function selectTripMapPlace(key) {
    tripMapSelected = key;
    renderTripMapSelected(mapView(tripMapPlaces(), tripMapStage).shown);
    tripMap?.select(key);
}

function filterTripMap(stageId) {
    tripMapStage = String(stageId || '');
    tripMapSelected = '';
    renderTripMap();
}

// Du planning à la carte du séjour, cadrée sur l'étape. L'activité touchée y est choisie ; sans position, on propose de la placer.
function showStageOnMap(progId, activityId = '') {
    const key = activityId ? `activity:${activityId}` : `stage:${progId}`;
    const place = tripMapPlaces().find(item => item.key === key);
    if (!place) return;
    tripMapStage = String(progId);
    tripMapSelected = place.position ? key : '';
    tripMapDrawn = ''; // la carte se recadre, même si on l'avait déplacée
    setItineraryView('map');
    const tab = document.getElementById('itinerary-view-map');
    tab.focus({ preventScroll: true }); // le planning est caché : le focus suit
    window.scrollTo({ top: 0, behavior: 'auto' });
    if (!place.position) openPlaceModal(key);
}

// --- Placer un lieu : par son nom (recherche demandée par la personne), ou en touchant la carte ---
function openPlaceModal(key) {
    if (!requireEditor()) return;
    const place = tripMapPlaces().find(item => item.key === key);
    if (!place) return;
    stopPlacePicking?.();
    placeTarget = place;
    document.getElementById('place-modal-name').textContent = place.name;
    const stage = appData.programme.find(entry => entry.id === place.stageId);
    const link = place.type === 'stage' ? stage?.maps : stage?.activites?.find(entry => entry.id === place.id)?.lien;
    document.getElementById('place-query').value = suggestedQuery(place, placeInMapsLink(link));
    document.getElementById('place-status').textContent = '';
    document.getElementById('place-results').innerHTML = '';
    openModal('modal-place');
}

let placeSearchTurn = 0;
let placeFound = [];

export async function searchPlace() {
    const query = document.getElementById('place-query').value.trim();
    const status = document.getElementById('place-status');
    const results = document.getElementById('place-results');
    const turn = ++placeSearchTurn;
    results.innerHTML = '';
    if (query.length < 2) { status.textContent = 'Écris le nom du lieu.'; return; }
    status.textContent = 'Recherche…';
    const stage = tripMapPlaces().find(item => item.type === 'stage' && item.stageId === placeTarget?.stageId);
    try {
        placeFound = await searchPlaces(query, stage?.position);
    } catch (error) {
        console.warn('Recherche de lieu impossible :', error);
        if (turn === placeSearchTurn) status.textContent = 'Recherche impossible pour le moment. Tu peux placer le lieu à la main.';
        return;
    }
    if (turn !== placeSearchTurn) return;
    status.textContent = placeFound.length ? 'Touche le bon lieu :' : 'Aucun lieu trouvé. Essaie un nom plus court, ou place-le à la main.';
    results.innerHTML = placeFound.map((place, index) => `<li><button type="button" ${actionAttrs('choosePlace', [index])}><strong>${esc(place.name)}</strong>${place.detail ? `<small>${esc(place.detail)}</small>` : ''}</button></li>`).join('');
}

function choosePlace(index) {
    const place = placeFound[index];
    if (!place || !placeTarget) return;
    savePlacePosition(placeTarget.key, place.position);
    closeModal('modal-place');
}

function placeByHand() {
    const target = placeTarget;
    if (!target || !tripMap) return;
    closeModal('modal-place');
    document.getElementById('trip-map-picking-name').textContent = target.name;
    const banner = document.getElementById('trip-map-picking');
    banner.hidden = false;
    const stop = tripMap.pickPoint(position => { finish(); savePlacePosition(target.key, position); });
    const finish = () => { banner.hidden = true; stopPlacePicking = null; };
    stopPlacePicking = () => { stop(); finish(); };
    document.getElementById('trip-map').scrollIntoView({ block: 'center', behavior: shouldReduceMotion() ? 'auto' : 'smooth' });
}

function cancelPlaceByHand() {
    stopPlacePicking?.();
}

function savePlacePosition(key, position) {
    const [type, id] = key.split(':');
    const items = (appData.programme || []).flatMap(stage => (type === 'stage' ? [stage] : stage.activites || []));
    const item = items.find(entry => String(entry.id) === id);
    if (!item) return;
    item.position = formatPosition(position);
    tripMapSelected = key;
    saveToLocalStorage();
    renderProgramme();
    renderTodayCard();
}

// Boutons et champs de cette page (data-action), ajoutés à la liste ACTIONS d'app.js.
export const CARTE_SEJOUR_ACTIONS = {
    setItineraryView,
    filterTripMap,
    showStageOnMap,
    openPlaceModal,
    searchPlace,
    choosePlace,
    placeByHand,
    cancelPlaceByHand
};
