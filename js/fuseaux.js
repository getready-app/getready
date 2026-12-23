// Fuseaux horaires des vols et des trajets : décalage, jour d'arrivée et durée réelle. Calculés sur l'appareil.
// RÈGLE : un lieu qui n'est pas reconnu, ou qui peut en désigner deux, ne donne rien. On ne devine jamais une heure.
// Codes d'aéroport vérifiés le 20/12/2026 avec deux bases publiques (OpenFlights, mwgg/Airports) : docs/JOURNAL.md.
import { COUNTRIES, ELSEWHERE, offsetLabel, plain, zoneOffset } from './pays.js?v=312';

const AIRPORTS = {
    'Europe/Paris': 'CDG ORY BVA LYS MRS NCE TLS BOD NTE LIL SXB MPL RNS BES BIA AJA',
    'Europe/London': 'LHR LGW STN LTN LCY MAN EDI BHX GLA BRS LPL BFS',
    'Europe/Dublin': 'DUB ORK SNN',
    'Europe/Madrid': 'MAD BCN AGP PMI VLC SVQ BIO ALC IBZ',
    'Atlantic/Canary': 'TFS TFN LPA ACE FUE',
    'Europe/Lisbon': 'LIS OPO FAO',
    'Atlantic/Madeira': 'FNC',
    'Atlantic/Azores': 'PDL',
    'Europe/Rome': 'FCO CIA MXP LIN BGY VCE NAP TRN BLQ PSA FLR CTA PMO BRI CAG',
    'Europe/Athens': 'ATH SKG HER JTR JMK RHO CFU CHQ',
    'Europe/Berlin': 'MUC FRA HAM DUS CGN STR BER',
    'Europe/Brussels': 'BRU CRL',
    'Europe/Amsterdam': 'AMS EIN RTM',
    'Europe/Zurich': 'ZRH GVA',
    'Africa/Casablanca': 'CMN RAK AGA FEZ TNG RBA OUD',
    'Africa/Tunis': 'TUN DJE MIR NBE',
    'Europe/Istanbul': 'IST SAW AYT ADB ESB DLM BJV',
    'Atlantic/Reykjavik': 'KEF',
    'Africa/Cairo': 'CAI HRG SSH LXR',
    'Asia/Dubai': 'DXB AUH SHJ DWC',
    'Asia/Tokyo': 'HND NRT KIX ITM CTS FUK NGO OKA',
    'Asia/Seoul': 'ICN GMP PUS CJU',
    'Asia/Bangkok': 'BKK DMK HKT CNX USM KBV',
    'Asia/Ho_Chi_Minh': 'SGN HAN DAD',
    'Asia/Jakarta': 'CGK YIA',
    'Asia/Makassar': 'DPS LOP',
    'America/New_York': 'JFK EWR LGA BOS MIA FLL MCO IAD DCA PHL ATL CLT',
    'America/Chicago': 'ORD MDW DFW IAH MSP MSY AUS',
    'America/Denver': 'DEN SLC',
    'America/Phoenix': 'PHX',
    'America/Los_Angeles': 'LAX SFO SAN SEA LAS PDX SJC OAK',
    'Pacific/Honolulu': 'HNL OGG',
    'America/Toronto': 'YUL YYZ YOW YQB',
    'America/Halifax': 'YHZ',
    'America/Winnipeg': 'YWG',
    'America/Edmonton': 'YYC YEG',
    'America/Vancouver': 'YVR',
    'America/Mexico_City': 'MEX GDL',
    'America/Cancun': 'CUN',
    'America/Tijuana': 'TIJ',
    'Asia/Qatar': 'DOH',
    'Asia/Singapore': 'SIN',
    'Asia/Hong_Kong': 'HKG',
    'Asia/Shanghai': 'PEK PVG PKX CAN',
    'Asia/Taipei': 'TPE',
    'Asia/Kuala_Lumpur': 'KUL',
    'Asia/Kolkata': 'DEL BOM',
    'Africa/Johannesburg': 'JNB CPT',
    'Africa/Nairobi': 'NBO',
    'Africa/Addis_Ababa': 'ADD',
    'Africa/Dakar': 'DSS',
    'Africa/Abidjan': 'ABJ',
    'Africa/Algiers': 'ALG ORN CZL',
    'Europe/Vienna': 'VIE',
    'Europe/Prague': 'PRG',
    'Europe/Warsaw': 'WAW KRK',
    'Europe/Budapest': 'BUD',
    'Europe/Copenhagen': 'CPH',
    'Europe/Oslo': 'OSL',
    'Europe/Stockholm': 'ARN',
    'Europe/Helsinki': 'HEL',
    'Australia/Sydney': 'SYD',
    'Australia/Melbourne': 'MEL',
    'Pacific/Auckland': 'AKL',
    'America/Sao_Paulo': 'GRU GIG',
    'America/Argentina/Buenos_Aires': 'EZE',
    'America/Santiago': 'SCL',
    'America/Bogota': 'BOG',
    'America/Lima': 'LIM',
    'America/Guadeloupe': 'PTP',
    'America/Martinique': 'FDF',
    'Indian/Reunion': 'RUN',
    'Indian/Mauritius': 'MRU'
};
const airportZones = new Map(Object.entries(AIRPORTS).flatMap(([zone, codes]) => codes.split(' ').map(code => [code, zone])));

// Pays à plusieurs fuseaux : ville par ville. Les autres viennent de js/pays.js.
const CITIES = {
    'Europe/Paris': 'paris, lyon, marseille, nice, toulouse, bordeaux, nantes, lille, strasbourg, montpellier, rennes, saint malo, brest, grenoble, dijon',
    'America/New_York': 'new york, boston, miami, washington', 'America/Chicago': 'chicago', 'America/Los_Angeles': 'los angeles, san francisco, las vegas', 'Pacific/Honolulu': 'hawai, honolulu',
    'America/Toronto': 'montreal, toronto, quebec, ottawa', 'America/Halifax': 'halifax', 'America/Edmonton': 'calgary', 'America/Vancouver': 'vancouver',
    'America/Mexico_City': 'mexico, oaxaca', 'America/Cancun': 'cancun, tulum', 'Asia/Jakarta': 'jakarta, yogyakarta', 'Asia/Makassar': 'bali, ubud, denpasar, lombok',
    'Europe/Madrid': 'madrid, barcelone, seville, grenade, malaga, bilbao, ibiza, majorque', 'Atlantic/Canary': 'tenerife', 'Europe/Lisbon': 'lisbonne, porto, sintra, cascais, faro, funchal, madere'
};
const cityZones = [
    ...Object.entries(CITIES).flatMap(([zone, names]) => names.split(', ').map(name => [name, zone])),
    ...Object.values(COUNTRIES).filter(({ zones }) => zones.length === 1).flatMap(({ name, cities, zones }) => [plain(name), ...cities.split(', ').filter(Boolean)].map(city => [city, zones[0][0]]))
];

// « Gare de Londres, Paris » nomme deux fuseaux : rien.
export function placeZone({ code = '', city = '' }) {
    const airport = airportZones.get(String(code).trim().toUpperCase());
    if (airport) return airport;
    const text = ` ${plain(city)} `;
    if (ELSEWHERE.test(text)) return '';
    const zones = new Set(cityZones.filter(([name]) => text.includes(` ${name} `)).map(([, zone]) => zone));
    return zones.size === 1 ? [...zones][0] : '';
}

const DAY = 86400000;
const isClock = value => /^([01]\d|2[0-3]):[0-5]\d$/.test(value || '');
const isDay = value => /^\d{4}-\d\d-\d\d$/.test(value || '');

// L'instant où il est cette heure-là, ce jour-là, dans ce fuseau.
export function instant(day, clock, zone) {
    const local = Date.parse(`${day}T${clock}:00Z`);
    const first = local - zoneOffset(zone, new Date(local)) * 60000;
    return local - zoneOffset(zone, new Date(first)) * 60000; // changement d'heure entre les deux
}
const localDay = (time, zone) => new Date(time + zoneOffset(zone, new Date(time)) * 60000).toISOString().slice(0, 10);

// La prochaine fois qu'il est cette heure-là, au moins un quart d'heure après. Un trajet direct dure moins d'un jour.
function next(after, clock, zone) {
    const base = Date.parse(`${localDay(after, zone)}T00:00:00Z`);
    return [-1, 0, 1, 2].map(shift => instant(new Date(base + shift * DAY).toISOString().slice(0, 10), clock, zone)).find(time => time >= after + 15 * 60000);
}

export function durationLabel(minutes) {
    const [hours, rest] = [Math.floor(minutes / 60), minutes % 60];
    return hours ? `${hours} h${rest ? ` ${String(rest).padStart(2, '0')}` : ''}` : `${rest} min`;
}
const SHIFTS = { '-1': 'la veille', 1: 'le lendemain', 2: 'deux jours après' };

// from, to : fuseaux. stops : escales { zone, arrive, depart }. Heures locales « 09:30 ». null : un des deux lieux est inconnu.
// offset : « +8 h » ou « même heure ». when : « le lendemain » ou vide. minutes : 0 si la durée n'est pas sûre.
export function travelTimes({ day, from, to, depart, arrive, stops = [] }) {
    if (!from || !to || !isDay(day)) return null;
    const noon = new Date(instant(day, '12:00', from));
    const difference = zoneOffset(to, noon) - zoneOffset(from, noon);
    const result = { hasShift: difference !== 0, offset: offsetLabel(difference), when: '', minutes: 0 };
    if (!isClock(depart) || !isClock(arrive) || stops.some(stop => !stop.zone || !isClock(stop.arrive) || !isClock(stop.depart))) return result;
    const start = instant(day, depart, from);
    let time = start;
    for (const stop of stops) time = next(next(time, stop.arrive, stop.zone), stop.depart, stop.zone);
    const end = next(time, arrive, to);
    const shift = Math.round((Date.parse(localDay(end, to)) - Date.parse(day)) / DAY);
    return { ...result, minutes: Math.round((end - start) / 60000), when: shift ? SHIFTS[shift] || `${shift} jours après` : '' };
}

// Fuseau d'un rendez-vous, ou vide si on n'en est pas sûr. zone : celui de son lieu ou de son étape. Le jour d'un vol, une
// étape peut mentir : « Rendez-vous à l'aéroport, 7 h » rangé dans l'étape Tokyo est à l'heure de Paris. On vérifie donc qu'on
// peut y être à ce moment-là. travels : [{ day, from, to, start, end, isFlight }], start et end en millisecondes, 0 si inconnus.
export function sureZone({ day, clock, zone, travels = [] }) {
    if (!zone || !isDay(day) || !isClock(clock)) return '';
    const time = instant(day, clock, zone);
    const isElsewhere = travels.some(({ day: travelDay, from, to, start, end, isFlight }) => {
        if (from && from === to) return false;
        if (!from || !to) return isFlight && travelDay === day; // trajet en ville, gare pas reconnue : aucun doute
        if (from !== zone && to !== zone) return travelDay === day;
        if (!start || !end) return travelDay === day;
        if (Math.abs(time - start) > DAY && Math.abs(time - end) > DAY) return false;
        return to === zone ? time < end : time > start;
    });
    return isElsewhere ? '' : zone;
}

// Minutes à ajouter à l'heure du lieu pour avoir celle de cet appareil : 14:00 à Montréal, 20:00 à Paris, donc 360.
export function deviceShift(day, clock, zone) {
    if (!zone || !isDay(day) || !isClock(clock)) return 0;
    const time = new Date(instant(day, clock, zone));
    return -time.getTimezoneOffset() - zoneOffset(zone, time);
}

// « 20270416T061000Z » : l'heure universelle, que chaque agenda affiche à l'heure du lieu où l'on se trouve.
export const calendarInstant = (day, clock, zone) => `${new Date(instant(day, clock, zone)).toISOString().slice(0, 19).replace(/[-:]/g, '')}Z`;
