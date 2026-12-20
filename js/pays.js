// Infos pratiques par pays : urgences, heure, prises, monnaie, pourboire. Lisibles sans réseau : tout est dans ce fichier.
// RÈGLE : un numéro d'urgence n'entre ici que si au moins deux gouvernements l'indiquent (Royaume-Uni, Canada, France).
// Prises : types donnés par deux tableaux indépendants. Pourboire : seulement avec une source relue, sinon on le dit.
// Changer une donnée : revérifier les sources, puis CHECKED. Relevé du 20/12/2026 : docs/JOURNAL.md.
export const CHECKED = '2026-12-20';
const MAX_AGE_DAYS = 365;

const all = number => [['Toutes les urgences', number]];
const rescue = 'Ambulance et pompiers';

// uk, ca, fr : fin de l'adresse de la fiche officielle. zones : [fuseau, lieu]. cities : villes reconnues dans les étapes.
export const COUNTRIES = {
    DE: { name: 'Allemagne', emergency: [['Police', '110'], [rescue, '112']], zones: [['Europe/Berlin']], currency: 'EUR', plugs: 'C F', volts: 230, uk: 'germany', ca: 'allemagne', fr: 'allemagne', cities: 'berlin, munich, hambourg, cologne, francfort, dresde' },
    BE: { name: 'Belgique', emergency: [['Toutes les urgences', '112'], ['Police', '101']], zones: [['Europe/Brussels']], currency: 'EUR', plugs: 'C E', volts: 230, uk: 'belgium', ca: 'belgique', fr: 'belgique', cities: 'bruxelles, bruges, gand, anvers, liege' },
    CA: { name: 'Canada', emergency: all('911'), zones: [['America/Halifax', 'Halifax'], ['America/Toronto', 'Montréal, Toronto'], ['America/Winnipeg', 'Winnipeg'], ['America/Edmonton', 'Calgary'], ['America/Vancouver', 'Vancouver']], currency: 'CAD', plugs: 'A B', volts: 120, uk: 'canada', fr: 'canada', cities: 'montreal, toronto, vancouver, quebec, ottawa, calgary, halifax' },
    KR: { name: 'Corée du Sud', emergency: [['Police', '112'], [rescue, '119']], zones: [['Asia/Seoul']], currency: 'KRW', plugs: 'C F', volts: 220, uk: 'south-korea', ca: 'coree-sud', fr: 'coree-du-sud', cities: 'seoul, busan, jeju, incheon' },
    EG: { name: 'Égypte', emergency: [['Police', '122'], ['Ambulance', '123'], ['Pompiers', '180'], ['Police touristique', '126']], zones: [['Africa/Cairo']], currency: 'EGP', plugs: 'C F', volts: 220, uk: 'egypt', ca: 'egypte', fr: 'egypte', cities: 'caire, louxor, assouan, hurghada, alexandrie' },
    AE: { name: 'Émirats arabes unis', emergency: [['Police', '999'], ['Ambulance', '998'], ['Pompiers', '997']], zones: [['Asia/Dubai']], currency: 'AED', plugs: 'G', volts: 230, uk: 'united-arab-emirates', ca: 'emirats-arabes-unis', fr: 'emirats-arabes-unis', cities: 'abou dhabi, abu dhabi, dubai' },
    ES: { name: 'Espagne', emergency: all('112'), zones: [['Europe/Madrid', 'Madrid, Barcelone'], ['Atlantic/Canary', 'Canaries']], currency: 'EUR', plugs: 'C F', volts: 230, uk: 'spain', ca: 'espagne', fr: 'espagne', cities: 'madrid, barcelone, seville, grenade, malaga, bilbao, ibiza, majorque, tenerife',
        tip: ['Pas obligatoire : le service est compris. En laisser un reste courant au restaurant, à l’hôtel et en taxi.', 'Office du tourisme d’Espagne', 'https://www.spain.info/en/travel-tips/coins-banknotes/'] },
    US: { name: 'États-Unis', emergency: all('911'), zones: [['America/New_York', 'New York'], ['America/Chicago', 'Chicago'], ['America/Denver', 'Denver'], ['America/Los_Angeles', 'Los Angeles'], ['Pacific/Honolulu', 'Hawaï']], currency: 'USD', plugs: 'A B', volts: 120, uk: 'usa', ca: 'etats-unis', cities: 'new york, los angeles, san francisco, las vegas, miami, chicago, washington, boston, hawai',
        tip: ['Attendu au restaurant avec service à table : 15 % au minimum, souvent 18 à 20 %.', 'Pew Research Center, 2023', 'https://www.pewresearch.org/2023/11/09/services-americans-do-and-dont-tip-for-and-how-much/'] },
    FR: { name: 'France', emergency: [['Toutes les urgences', '112'], ['Police', '17']], zones: [['Europe/Paris', 'France métropolitaine']], currency: 'EUR', plugs: 'C E', volts: 230, uk: 'france', ca: 'france', cities: '' },
    GR: { name: 'Grèce', emergency: all('112'), zones: [['Europe/Athens']], currency: 'EUR', plugs: 'C F', volts: 230, uk: 'greece', ca: 'grece', fr: 'grece', cities: 'athenes, santorin, mykonos, crete, heraklion, corfou, rhodes, thessalonique',
        tip: ['Pas obligatoire. 5 à 10 % sont appréciés au restaurant si le service est bon.', 'Office du tourisme de Grèce', 'https://www.visitgreece.gr/en/did-you-know'] },
    ID: { name: 'Indonésie', emergency: [['Police', '110']], note: 'Ambulance et pompiers : les sources officielles ne sont pas d’accord. Demande le bon numéro à ton hébergement en arrivant.', zones: [['Asia/Jakarta', 'Jakarta'], ['Asia/Makassar', 'Bali'], ['Asia/Jayapura', 'Papouasie']], currency: 'IDR', plugs: 'C F', volts: 230, uk: 'indonesia', ca: 'indonesie', fr: 'indonesie', cities: 'jakarta, bali, ubud, yogyakarta, lombok, denpasar' },
    IE: { name: 'Irlande', emergency: [['Toutes les urgences', '112'], ['Toutes les urgences', '999']], zones: [['Europe/Dublin']], currency: 'EUR', plugs: 'G', volts: 230, uk: 'ireland', ca: 'irlande', fr: 'irlande', cities: 'dublin, galway, cork' },
    IS: { name: 'Islande', emergency: all('112'), zones: [['Atlantic/Reykjavik']], currency: 'ISK', plugs: 'C F', volts: 230, uk: 'iceland', ca: 'islande', fr: 'islande', cities: 'reykjavik, akureyri' },
    IT: { name: 'Italie', emergency: all('112'), zones: [['Europe/Rome']], currency: 'EUR', plugs: 'C F L', volts: 230, uk: 'italy', ca: 'italie', fr: 'italie', cities: 'rome, milan, venise, florence, naples, turin, palerme, bologne, pise' },
    JP: { name: 'Japon', emergency: [['Police', '110'], [rescue, '119']], zones: [['Asia/Tokyo']], currency: 'JPY', plugs: 'A B', volts: 100, uk: 'japan', ca: 'japon', fr: 'japon', cities: 'tokyo, osaka, kyoto, nara, hiroshima, fukuoka, sapporo, nagoya, yokohama, kobe, kanazawa, nikko, hakone, okinawa',
        tip: ['Pas dans les habitudes, ni au restaurant, ni en taxi, ni à l’hôtel.', 'Office du tourisme du Japon', 'https://www.japan.travel/en/plan/tipping-in-japan/'] },
    MA: { name: 'Maroc', emergency: [['Police', '190'], [rescue, '150']], note: 'France Diplomatie indique aussi le 19 pour la police en ville et le 15 pour les pompiers.', zones: [['Africa/Casablanca']], currency: 'MAD', plugs: 'C E', volts: 220, uk: 'morocco', ca: 'maroc', fr: 'maroc', cities: 'marrakech, casablanca, rabat, fes, tanger, agadir, essaouira, chefchaouen, ouarzazate' },
    MX: { name: 'Mexique', emergency: all('911'), zones: [['America/Mexico_City', 'Mexico'], ['America/Cancun', 'Cancún'], ['America/Tijuana', 'Tijuana']], currency: 'MXN', plugs: 'A B', volts: 127, uk: 'mexico', ca: 'mexique', fr: 'mexique', cities: 'mexico, cancun, tulum, oaxaca, merida' },
    NL: { name: 'Pays-Bas', emergency: all('112'), zones: [['Europe/Amsterdam']], currency: 'EUR', plugs: 'C F', volts: 230, uk: 'netherlands', ca: 'pays-bas', fr: 'pays-bas', cities: 'la haye, amsterdam, rotterdam, utrecht, delft' },
    PT: { name: 'Portugal', emergency: all('112'), zones: [['Europe/Lisbon', 'Lisbonne, Madère'], ['Atlantic/Azores', 'Açores']], currency: 'EUR', plugs: 'C F', volts: 230, uk: 'portugal', ca: 'portugal', fr: 'portugal', cities: 'lisbonne, porto, sintra, cascais, faro, funchal, madere' },
    GB: { name: 'Royaume-Uni', emergency: all('999'), zones: [['Europe/London']], currency: 'GBP', plugs: 'G', volts: 230, ca: 'royaume-uni', fr: 'royaume-uni', cities: 'londres, london, edimbourg, manchester, liverpool, glasgow, oxford, cardiff, belfast' },
    CH: { name: 'Suisse', emergency: [['Toutes les urgences', '112'], ['Police', '117'], ['Ambulance', '144'], ['Pompiers', '118']], zones: [['Europe/Zurich']], currency: 'CHF', plugs: 'C J', volts: 230, uk: 'switzerland', ca: 'suisse', fr: 'suisse', cities: 'geneve, zurich, lausanne, berne, lucerne, zermatt, interlaken',
        tip: ['Pas obligatoire. Au restaurant, l’usage est d’arrondir ou de laisser environ 10 %.', 'Suisse Tourisme', 'https://www.myswitzerland.com/en-us/planning/about-switzerland/general-facts/money-and-shopping/tipping/'] },
    TH: { name: 'Thaïlande', emergency: [['Police', '191'], ['Ambulance', '1669'], ['Pompiers', '199'], ['Police touristique', '1155']], zones: [['Asia/Bangkok']], currency: 'THB', plugs: 'A B C O', volts: 230, uk: 'thailand', ca: 'thailande', fr: 'thailande', cities: 'chiang mai, koh samui, bangkok, phuket, krabi, pattaya' },
    TN: { name: 'Tunisie', emergency: [['Police', '197'], ['Ambulance', '190'], ['Pompiers', '198']], zones: [['Africa/Tunis']], currency: 'TND', plugs: 'C E', volts: 230, uk: 'tunisia', ca: 'tunisie', fr: 'tunisie', cities: 'tunis, djerba, hammamet, sousse, monastir' },
    TR: { name: 'Turquie', emergency: all('112'), zones: [['Europe/Istanbul']], currency: 'TRY', plugs: 'C F', volts: 230, uk: 'turkey', ca: 'turquie', fr: 'turquie', cities: 'istanbul, ankara, antalya, izmir, bodrum, cappadoce, goreme' },
    VN: { name: 'Vietnam', emergency: [['Police', '113'], ['Ambulance', '115'], ['Pompiers', '114']], zones: [['Asia/Ho_Chi_Minh']], currency: 'VND', plugs: 'A B C', volts: 220, uk: 'vietnam', ca: 'vietnam', fr: 'vietnam', cities: 'hoi an, ho chi minh, da nang, ha long, hanoi, saigon, hue',
        tip: ['Pas dans les habitudes, mais apprécié au restaurant ou avec un guide privé.', 'Office du tourisme du Vietnam', 'https://vietnam.travel/things-to-do/currency-and-payments-vietnam/'] }
};

export const plain = text => String(text || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z]+/g, ' ').trim();
const namesOf = country => [plain(country.name), ...country.cities.split(', ').filter(Boolean)];
export const ELSEWHERE = /\bporto (?:vecchio|cristo|cervo)\b/; // Corse, Baléares, Sardaigne : pas le Portugal

// Pays reconnus dans les étapes, dans l'ordre du voyage. Jamais la France : à choisir soi-même.
export function countriesOf(cities) {
    const codes = cities.filter(city => !ELSEWHERE.test(plain(city))).map(city => Object.keys(COUNTRIES).find(code => code !== 'FR' && namesOf(COUNTRIES[code]).some(name => ` ${plain(city)} `.includes(` ${name} `))));
    return [...new Set(codes.filter(Boolean))];
}
// Choix enregistré, sinon ceux des étapes. Un choix vide est un choix.
export const tripCountries = (saved, cities) => (Array.isArray(saved) ? [...new Set(saved)].filter(code => Object.hasOwn(COUNTRIES, code)) : countriesOf(cities));
export const countryNames = () => Object.entries(COUNTRIES).map(([code, { name }]) => ({ code, name })).sort((a, b) => a.name.localeCompare(b.name, 'fr'));

// Décalage du fuseau avec l'heure universelle, en minutes, ce jour-là (heure d'été comprise).
export function zoneOffset(zone, date) {
    const parts = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: zone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' }).formatToParts(date).map(part => [part.type, Number(part.value)]));
    return Math.round((Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute) - Math.floor(date.getTime() / 60000) * 60000) / 60000);
}

// « +8 h », « −5 h 30 » ou « même heure ».
export function offsetLabel(minutes) {
    if (!minutes) return 'même heure';
    const [hours, rest] = [Math.floor(Math.abs(minutes) / 60), Math.abs(minutes) % 60];
    return `${minutes > 0 ? '+' : '−'}${hours ? `${hours} h` : ''}${rest ? `${hours ? ' ' : ''}${rest}${hours ? '' : ' min'}` : ''}`;
}

// now : l'heure affichée. at : jour du voyage, pour le décalage. home : décalage de l'appareil ce jour-là, en minutes.
export function countryTimes(code, now, at, home) {
    return COUNTRIES[code].zones.map(([zone, place = '']) => ({
        place, clock: new Intl.DateTimeFormat('fr-FR', { timeZone: zone, hour: '2-digit', minute: '2-digit' }).format(now), offset: offsetLabel(zoneOffset(zone, at) - home)
    }));
}

// Fiche française (types E et F) : elle entre dans les prises E et F.
export function plugText({ plugs, volts }) {
    const types = plugs.split(' ');
    const fits = types.includes('L') ? 'Une fiche française ne va pas partout : prévois un adaptateur.' : types.some(type => 'EF'.includes(type)) ? 'Une fiche française convient.' : 'Prévois un adaptateur pour une fiche française.';
    const label = types.length > 1 ? `Types ${types.slice(0, -1).join(', ')} et ${types.at(-1)}` : `Type ${types[0]}`;
    return `${label}, ${volts} V. ${fits}${volts < 200 ? ' Vérifie que tes appareils acceptent cette tension (« 100-240 V » sur le chargeur).' : ''}`;
}

export function countrySources({ uk, ca, fr, tip }) {
    return [uk && ['Gouvernement britannique', `https://www.gov.uk/foreign-travel-advice/${uk}/getting-help`], ca && ['Gouvernement du Canada', `https://voyage.gc.ca/destinations/${ca}`],
        fr && ['France Diplomatie', `https://www.diplomatie.gouv.fr/fr/information-par-pays/${fr}/conseils-aux-voyageurs-contacts-utiles`], tip && [tip[1], tip[2]]].filter(Boolean);
}

export const isOutdated = now => (now - new Date(`${CHECKED}T00:00:00`)) / 86400000 > MAX_AGE_DAYS;
