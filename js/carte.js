// Carte interactive du séjour (lot 3). MapLibre est hébergé avec le site et chargé seulement ici, à l'ouverture de la carte ;
// le fond vient d'OpenFreeMap. js/app.js donne les lieux et enregistre les positions : ce fichier ne lit pas le séjour.
export const MAP_VERSION = '6.20.0';
const MAP_FOLDER = `vendor/maplibre-gl-${MAP_VERSION}`;
const MAP_STYLES = { light: 'https://tiles.openfreemap.org/styles/liberty', dark: 'https://tiles.openfreemap.org/styles/dark' };
const PLACE_SEARCH_URL = 'https://photon.komoot.io/api/';
const MAP_WORDS = {
    'Map.Title': 'Carte du séjour', 'NavigationControl.ZoomIn': 'Zoomer', 'NavigationControl.ZoomOut': 'Dézoomer',
    'CooperativeGesturesHandler.MobileHelpText': 'Déplace la carte avec deux doigts',
    'CooperativeGesturesHandler.MacHelpText': '⌘ + molette pour zoomer', 'CooperativeGesturesHandler.WindowsHelpText': 'Ctrl + molette pour zoomer',
    'AttributionControl.ToggleAttribution': 'Afficher les sources de la carte', 'Marker.Title': 'Lieu du séjour'
};

// « 45.5017,-73.5673 » : la forme enregistrée dans le séjour.
export function parsePosition(text) {
    const found = String(text ?? '').match(/^\s*(-?\d{1,3}(?:\.\d+)?)\s*,\s*(-?\d{1,3}(?:\.\d+)?)\s*$/);
    const [lat, lng] = found ? [Number(found[1]), Number(found[2])] : [NaN, NaN];
    return Math.abs(lat) <= 90 && Math.abs(lng) <= 180 ? { lat, lng } : null;
}
export const formatPosition = ({ lat, lng }) => `${Number(lat).toFixed(5)},${Number(((lng + 540) % 360) - 180).toFixed(5)}`;

// Les étapes et leurs activités, dans l'ordre du voyage. locate(item, type) rend « lat,lng », ou rien si la position est inconnue.
export function tripPlaces(programmes, { locate, sortKey = () => '', dateText = value => value }) {
    return (programmes || []).flatMap((stage, index) => {
        const days = new Map((stage.jours || []).map((day, order) => [day, order]));
        const activities = (stage.activites || []).map(activity => ({
            type: 'activity', key: `activity:${activity.id}`, id: activity.id, stageId: stage.id, name: activity.texte || 'Activité', city: stage.ville || '',
            date: activity.date || '', dateText: dateText(activity.date || ''), time: activity.heure || '', order: [days.get(activity.date) ?? 9999, sortKey(activity)], position: parsePosition(locate(activity, 'activity'))
        })).sort((a, b) => a.order[0] - b.order[0] || a.order[1].localeCompare(b.order[1]));
        return [{ type: 'stage', key: `stage:${stage.id}`, id: stage.id, stageId: stage.id, number: index + 1, name: stage.ville || 'Étape', city: '',
            dateText: [stage.dateStart, stage.dateEnd].filter(Boolean).map(value => dateText(value)).join(' – '), time: '', position: parsePosition(locate(stage, 'stage')) }, ...activities];
    });
}

// stageId vide : tout le séjour. La ligne relie les étapes entre elles, ou les activités d'une étape.
// Trajet à pied entre deux positions, estimé sur l'appareil : rien n'est envoyé, et cela marche sans réseau.
// Réglages mesurés le 20/12/2026 sur 12 vrais trajets en ville (docs/JOURNAL.md) : écart médian 7 %, pire 15 %.
// Une rivière ou une voie ferrée à contourner ne se voit pas, d'où « environ ».
const WALK_DETOUR = 1.23;      // le chemin réel par rapport à la ligne droite
const WALK_METERS_PER_MINUTE = 75; // 4,5 km/h

// null : une position manque. minutes : arrondies comme dans le texte, pour que les deux ne se contredisent jamais.
export function walkEstimate(from, to) {
    if (!from || !to) return null;
    const rad = Math.PI / 180;
    const half = Math.sin((to.lat - from.lat) * rad / 2) ** 2 + Math.cos(from.lat * rad) * Math.cos(to.lat * rad) * Math.sin((to.lng - from.lng) * rad / 2) ** 2;
    const straight = 2 * 6371000 * Math.asin(Math.min(1, Math.sqrt(half)));
    const meters = straight * WALK_DETOUR;
    const exact = meters / WALK_METERS_PER_MINUTE;
    const rounded = (value, limit) => (value < limit ? Math.round(value) : Math.round(value / 5) * 5);
    const estimate = { minutes: rounded(exact, 10), km: rounded(meters / 1000, 10), isFar: exact > 62 };
    if (straight < 50) return { ...estimate, minutes: 0, label: 'au même endroit' };
    if (exact < 5) return { ...estimate, label: 'moins de 5 min à pied' };
    return { ...estimate, label: estimate.isFar ? `environ ${estimate.km} km, loin à pied` : `environ ${estimate.minutes} min à pied` };
}

export function mapView(places, stageId = '') {
    const inView = places.filter(place => !stageId || String(place.stageId) === String(stageId));
    const shown = inView.filter(place => place.position);
    const line = shown.filter(place => place.type === (stageId ? 'activity' : 'stage')).map(({ position }) => [position.lng, position.lat]);
    return { shown, missing: inView.filter(place => !place.position), line: line.length > 1 ? line : [] };
}

// Recherche d'un lieu : seulement quand la personne touche « Chercher ». near : l'étape, pour préférer les lieux proches.
export function placeSearchUrl(query, near) {
    const url = new URL(PLACE_SEARCH_URL);
    url.searchParams.set('q', query.trim().slice(0, 200));
    url.searchParams.set('limit', '6');
    url.searchParams.set('lang', 'fr');
    if (near) {
        url.searchParams.set('lat', near.lat.toFixed(1));
        url.searchParams.set('lon', near.lng.toFixed(1));
    }
    return url.href;
}

// Texte proposé : le nom lu dans le lien Google Maps s'il y en a un ; sinon le titre sans ses parenthèses ni sa deuxième partie,
// avec la ville. « Montée au belvédère (prévoir des crampons) » ne se trouve sur aucune carte.
export function suggestedQuery({ name, city }, linkName = '') {
    const title = String(name || '').replace(/\([^)]*\)/g, ' ').split(' · ')[0].replace(/\s+/g, ' ').trim();
    return (linkName || [title, city].filter(Boolean).join(', ')).slice(0, 200);
}

export function readPlaces(answer) {
    const seen = new Set();
    return (Array.isArray(answer?.features) ? answer.features : []).flatMap(({ geometry, properties: p = {} } = {}) => {
        const [lng, lat] = geometry?.coordinates || [];
        const position = parsePosition(`${lat},${lng}`);
        const street = [p.housenumber, p.street].filter(Boolean).join(' ');
        const name = String(p.name || street || '').slice(0, 120);
        const detail = [...new Set([p.name ? street : '', p.district, p.city, p.state, p.country].filter(part => part && part !== name))].join(', ').slice(0, 200);
        if (!position || !name || seen.has(`${name}|${detail}`)) return [];
        seen.add(`${name}|${detail}`);
        return [{ name, detail, position }];
    });
}

export async function searchPlaces(query, near) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);
    try {
        const response = await fetch(placeSearchUrl(query, near), { signal: controller.signal, referrerPolicy: 'no-referrer' });
        if (!response.ok) throw new Error(`Recherche de lieu : ${response.status}`);
        return readPlaces(await response.json());
    } finally {
        clearTimeout(timeout);
    }
}

let library = null;
function loadLibrary() {
    library ??= new Promise((resolve, reject) => {
        const styles = Object.assign(document.createElement('link'), { rel: 'stylesheet', href: `${MAP_FOLDER}/maplibre-gl.css` });
        // @vite-ignore : sans lui, la version construite remplaçait cet import par une liste vide (carte cassée en ligne, 21/12).
        styles.addEventListener('load', () => import(/* @vite-ignore */ `../${MAP_FOLDER}/maplibre-gl.mjs`).then(resolve, reject));
        styles.addEventListener('error', () => reject(new Error('Styles de la carte indisponibles')));
        document.head.append(styles);
    }).catch(error => {
        library = null; // un nouvel essai reste possible
        throw error;
    });
    return library;
}

// Une carte dans son cadre : { show(view), select(key), pickPoint(callback), destroy() }. Rejette si elle ne peut pas s'afficher.
export async function createTripMap(container, { dark = false, still = false, onSelect }) {
    const maplibre = await loadLibrary();
    const map = new maplibre.Map({
        container, style: MAP_STYLES[dark ? 'dark' : 'light'], center: [2.35, 46.6], zoom: 3, maxPitch: 0, dragRotate: false, locale: MAP_WORDS,
        cooperativeGestures: true, attributionControl: { compact: false }, fadeDuration: still ? 0 : 200
    });
    map.touchZoomRotate.disableRotation();
    map.addControl(new maplibre.NavigationControl({ showCompass: false }), 'top-right');
    try {
        await new Promise((resolve, reject) => {
            map.once('load', resolve);
            // Une tuile manquante n'empêche rien ; sans le style, il n'y a pas de carte.
            map.on('error', event => { if (!map.isStyleLoaded() && !map.getStyle()) reject(event.error || new Error('Carte indisponible')); });
        });
    } catch (error) {
        map.remove();
        throw error;
    }
    map.addSource('trip-line', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
    map.addLayer({ id: 'trip-line', type: 'line', source: 'trip-line', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': dark ? '#A99DFF' : '#6352E0', 'line-width': 3, 'line-dasharray': [0.1, 2] } });

    let pins = new Map();
    let stopPicking = null;
    let isPlaced = false; // première fois : directement au bon endroit, sans traverser le monde depuis l'Europe
    const move = positions => {
        if (!positions.length) return;
        const bounds = positions.reduce((box, { lng, lat }) => box.extend([lng, lat]), new maplibre.LngLatBounds());
        map.fitBounds(bounds, { padding: { top: 56, right: 56, bottom: 48, left: 44 }, maxZoom: 13, animate: isPlaced && !still });
        isPlaced = true;
    };
    return {
        show({ shown, line }, { recenter = true } = {}) {
            pins.forEach(pin => pin.remove());
            pins = new Map(shown.map(place => {
                const element = Object.assign(document.createElement('button'), { type: 'button', className: `map-pin is-${place.type}`, textContent: place.type === 'stage' ? place.number : '' });
                element.setAttribute('aria-label', [place.type === 'stage' ? `Étape ${place.number} : ${place.name}` : place.name, place.dateText, place.time].filter(Boolean).join(', '));
                element.addEventListener('click', event => { event.stopPropagation(); if (!stopPicking) onSelect(place.key); });
                return [place.key, new maplibre.Marker({ element }).setLngLat([place.position.lng, place.position.lat]).addTo(map)];
            }));
            map.getSource('trip-line').setData({ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: line } });
            if (recenter) move(shown.map(place => place.position));
        },
        select(key) {
            pins.forEach((pin, pinKey) => pin.getElement().setAttribute('aria-pressed', String(pinKey === key)));
        },
        // La personne touche l'endroit elle-même ; rend de quoi annuler.
        pickPoint(callback) {
            stopPicking?.();
            const pick = event => { stopPicking(); callback({ lat: event.lngLat.lat, lng: event.lngLat.lng }); };
            map.on('click', pick);
            container.classList.add('is-picking');
            stopPicking = () => { map.off('click', pick); container.classList.remove('is-picking'); stopPicking = null; };
            return () => stopPicking?.();
        },
        destroy() {
            stopPicking?.();
            map.remove();
        }
    };
}
