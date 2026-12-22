// Liens Google Maps et coordonnées des villes.
import { esc, safeUrl, stripAccents } from './textes.js?v=309';
import { DEMO_PREVIEW } from './etat.js?v=309';

const CITY_COORDS = {
    'lisbonne': [38.7223, -9.1393],
    'lisbon': [38.7223, -9.1393],
    'sintra': [38.8029, -9.3817],
    'cascais': [38.6969, -9.4215],
    'porto': [41.1579, -8.6291],
    'baixa': [38.7139, -9.1394],
    'alfama': [38.7110, -9.1290],
    'belem': [38.6979, -9.2066],
    'tokyo': [35.6762, 139.6503],
    'osaka': [34.6937, 135.5023],
    'kyoto': [35.0116, 135.7681],
    'nara': [34.6851, 135.8048],
    'hiroshima': [34.3853, 132.4553],
    'fukuoka': [33.5904, 130.4017],
    'sapporo': [43.0618, 141.3545],
    'nagoya': [35.1815, 136.9066],
    'yokohama': [35.4437, 139.6380],
    'kobe': [34.6901, 135.1955],
    'kanazawa': [36.5613, 136.6562],
    'nikko': [36.7199, 139.6982],
    'hakone': [35.2325, 139.1069],
    'kamakura': [35.3193, 139.5466],
    'nagano': [36.6513, 138.1810],
    'takayama': [36.1461, 137.2521],
    'naha': [26.2124, 127.6809],
    'okinawa': [26.2124, 127.6809],
    'beppu': [33.2846, 131.4914],
    'kumamoto': [32.7898, 130.7417],
    'nagasaki': [32.7503, 129.8779],
    'sendai': [38.2682, 140.8694],
    'himeji': [34.8394, 134.6939],
    // Quartiers/zones fréquents : rattachés aux coordonnées de leur ville,
    // au cas où "ville" contient un nom de quartier plutôt que la ville
    'shinjuku': [35.6762, 139.6503], 'shibuya': [35.6762, 139.6503],
    'asakusa': [35.6762, 139.6503], 'ginza': [35.6762, 139.6503],
    'akihabara': [35.6762, 139.6503], 'roppongi': [35.6762, 139.6503],
    'ueno': [35.6762, 139.6503], 'harajuku': [35.6762, 139.6503],
    'namba': [34.6937, 135.5023], 'dotonbori': [34.6937, 135.5023],
    'umeda': [34.6937, 135.5023], 'shinsaibashi': [34.6937, 135.5023],
    'gion': [35.0116, 135.7681], 'arashiyama': [35.0116, 135.7681],
    'higashiyama': [35.0116, 135.7681], 'fushimi': [35.0116, 135.7681],
    'kawaramachi': [35.0116, 135.7681]
};

export function findCityCoords(ville) {
    if (!ville) return null;
    const key = stripAccents(String(ville).toLowerCase().trim());
    if (CITY_COORDS[key]) return CITY_COORDS[key];
    const found = Object.keys(CITY_COORDS).find(k => key.includes(k) || k.includes(key));
    return found ? CITY_COORDS[found] : null;
}

export function buildMapEmbedUrl(query) {
    return `https://www.google.com/maps?q=${encodeURIComponent(query)}&output=embed`;
}

export function buildRouteEmbedUrl(origin, destination) {
    // dirflg=w force l'affichage à pied plutôt qu'en voiture par défaut
    return `https://www.google.com/maps?saddr=${encodeURIComponent(origin)}&daddr=${encodeURIComponent(destination)}&dirflg=w&output=embed`;
}

export function buildDirectionsUrl(destination, origin) {
    let url = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destination)}&travelmode=walking`;
    if (origin) url += `&origin=${encodeURIComponent(origin)}`;
    return url;
}

// Essaie d'extraire des coordonnées GPS d'un lien Google Maps déjà collé
// (ex: .../@34.6656,135.5006,17z/... ou !3d..!4d.. ou ?q=lat,lng), ou de
// coordonnées collées telles quelles (ex: copiées via "Copier les
// coordonnées" dans l'appli Maps), pour pointer sur le lieu exact plutôt
// que de re-chercher par son nom. Les liens raccourcis (maps.app.goo.gl)
// ne contiennent aucune coordonnée : voir resolveShortLink.
export function extractLatLng(mapsUrl) {
    if (!mapsUrl) return null;
    const trimmed = String(mapsUrl).trim();
    const patterns = [
        /!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/, // le lieu ; « @ » n'est que le centre de l'écran au moment du partage
        /@(-?\d+\.\d+),(-?\d+\.\d+)/,
        /[?&]q=(-?\d+\.\d+),(-?\d+\.\d+)/,
        /^(-?\d{1,3}\.\d+),\s*(-?\d{1,3}\.\d+)$/
    ];
    for (const pattern of patterns) {
        const m = trimmed.match(pattern);
        const lat = m && parseFloat(m[1]);
        const lng = m && parseFloat(m[2]);
        if (m && Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180) {
            return `${m[1]},${m[2]}`;
        }
    }
    return null;
}

export function buildDayDirectionsUrl(activities, city, mode = 'walking') {
    const places = (activities || []).map(activity => {
        const coordinates = extractLatLng(activity.lien);
        if (coordinates) return coordinates;
        return [String(activity.texte || '').trim(), String(city || '').trim()].filter(Boolean).join(', ');
    }).filter(Boolean);
    if (!places.length) return '';

    const url = new URL('https://www.google.com/maps/dir/');
    url.searchParams.set('api', '1');
    const supportedModes = ['walking', 'driving', 'bicycling', 'transit'];
    url.searchParams.set('travelmode', supportedModes.includes(mode) ? mode : 'walking');
    if (places.length > 1) url.searchParams.set('origin', places.shift());
    url.searchParams.set('destination', places.pop());
    if (places.length) url.searchParams.set('waypoints', places.join('|'));
    return url.toString();
}

// Construit un lien "ouvrir dans Maps" cliquable à partir d'un champ
// lien/coordonnées : un vrai lien collé est utilisé tel quel, des
// coordonnées collées (ex: 34.9671, 135.7727) sont transformées en lien
// d'itinéraire Google Maps valide plutôt que d'être ignorées.
export function mapsOpenLink(value) {
    const url = safeUrl(value);
    if (url) return url;
    const coords = extractLatLng(value);
    return coords ? esc(buildDirectionsUrl(coords)) : '';
}

// Recalcule la carte : trajet si hôtel + destination sont choisis,
// sinon un simple point, sinon une carte de recherche neutre. Pour un
// point unique, le bouton "Itinéraire" ouvre le lien Maps exact
// enregistré plutôt qu'une recherche par nom, s'il existe.
export function isShortMapsLink(url) {
    return /^https?:\/\/(maps\.app\.goo\.gl|goo\.gl\/maps)\//i.test(String(url || '').trim());
}

// Lieu exact d'un lien Google Maps court, demandé au relais de GetReady (flight-api/src/map-link.js) : des coordonnées, ou
// l'adresse écrite si Google ne donne qu'elle. Relais absent ou en panne : la carte garde la recherche par nom.
export const resolvedLinkCache = {};
export async function resolveShortLink(url) {
    const key = String(url || '').trim();
    const endpoint = String(window.CAP_COMMUN_FLIGHT_API_URL || '').trim().replace(/\/$/, '');
    if (!key || !endpoint || DEMO_PREVIEW) return null;
    if (key in resolvedLinkCache) return resolvedLinkCache[key];
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 6000);
    try {
        const response = await fetch(`${endpoint}/api/map-link`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ link: key }),
            signal: controller.signal
        });
        if (!response.ok) return null; // pas retenu : un nouvel essai reste possible
        const { place } = await response.json();
        resolvedLinkCache[key] = typeof place === 'string' && place.trim() ? place.trim().slice(0, 300) : null;
        return resolvedLinkCache[key];
    } catch {
        return null;
    } finally {
        clearTimeout(timeout);
    }
}
