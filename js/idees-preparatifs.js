// Idées de préparatifs tirées du séjour. Seulement les calculs : rien n'est envoyé, ni ajouté sans que la personne le demande.
import { typeTasks } from './nouveau-sejour.js?v=297';

const plain = text => String(text || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/’/g, '\'').toLowerCase();

// Temps le plus courant ce mois-là (1 à 12), d'après la latitude : une estimation, que la personne corrige.
// Ni l'altitude ni la mer ne sont connues.
export function usualWeather(latitude, month) {
    const height = Math.abs(latitude);
    const season = latitude < 0 ? (month + 5) % 12 + 1 : month;
    if (height < 23.5) return 'chaud';
    const [cold, hot] = height < 35 ? [[], [5, 6, 7, 8, 9, 10]] : height < 45 ? [[12, 1, 2], [6, 7, 8, 9]]
        : height < 55 ? [[11, 12, 1, 2, 3], [6, 7, 8]] : height < 66 ? [[10, 11, 12, 1, 2, 3, 4], []] : [[9, 10, 11, 12, 1, 2, 3, 4, 5], []];
    return cold.includes(season) ? 'froid' : hot.includes(season) ? 'chaud' : 'doux';
}

// stages : [{ position: { lat, lng } ou null, months: [1, 2] }]. Vide : aucune position ou aucune date connue.
export const tripWeather = stages => ['froid', 'doux', 'chaud'].filter(kind => stages.some(({ position, months }) => position && months.some(month => usualWeather(position.lat, month) === kind)));

// Loin de la France : à l'étranger. Près ou dans le pays : on ne devine pas, les pays voisins sont dans le même rectangle.
export const isFarFromFrance = stages => stages.some(({ position }) => position && (position.lat < 41.2 || position.lat > 51.3 || position.lng < -5.5 || position.lng > 9.7));

// Toutes les étapes sont placées, et aucune n'est en Europe.
export const isOutsideEurope = stages => stages.length > 0 && stages.every(({ position }) => position && (position.lat < 34 || position.lat > 72 || position.lng < -25 || position.lng > 35));

// activities : textes du planning. Le premier qui correspond sert d'explication.
const short = text => (text.length > 60 ? `${text.slice(0, 60).replace(/[\s,;:·–-]+\S*$/, '')}…` : text);
const planned = (trip, pattern) => { const found = trip.activities.find(text => pattern.test(plain(text))); return found ? `Dans ton planning : ${short(found)}` : ''; };
const weather = (trip, kinds, reason) => (kinds.some(kind => trip.weather.includes(kind)) ? reason : '');
const abroad = trip => (trip.isAbroad ? 'Voyage à l’étranger' : '');
const always = () => 'Utile pour tout voyage';

// [catégorie, texte, déjà dans la liste si un préparatif contient…, raison ou vide]
const IDEAS = [
    ['ADMINISTRATIF', 'Vérifier les pièces d’identité et leur date de validité', /passeport|identite/, trip => (trip.hasDocuments ? '' : always())],
    ['ADMINISTRATIF', 'Vérifier si un visa ou une autorisation d’entrée est demandé', /visa|formalite|\besta\b|autorisation d/, abroad],
    ['ADMINISTRATIF', 'Vérifier l’assurance voyage', /assurance (?:voyage|annulation)|assistance/, abroad],
    ['ADMINISTRATIF', 'Prévenir la banque et vérifier les frais de carte', /banque|carte bancaire|frais de carte/, abroad],
    ['ADMINISTRATIF', 'Réserver l’hébergement', /hebergement|hotel|logement|ryokan/, trip => (trip.needsStay ? 'Une étape n’a pas encore d’hébergement' : '')],
    ['ADMINISTRATIF', 'Donner ton itinéraire à un proche', /proche/, trip => (trip.group === 'Solo' ? 'Tu pars en solo' : '')],
    ['TRANSPORT', 'Réserver le transport', /(?:reserver|billets?).*(?:transport|train|vols?|avion|bus|voiture)/, trip => (trip.hasTransport || trip.type === 'Road trip' ? '' : 'Aucun vol ni trajet dans ton séjour')],
    ['TRANSPORT', 'S’enregistrer en ligne pour le vol', /enregistre/, trip => (trip.hasFlight ? 'Tu as un vol' : '')],
    ['TRANSPORT', 'Vérifier la taille et le poids des bagages autorisés', /(?:taille|poids).*bagage|bagage.*(?:taille|poids|cabine)/, trip => (trip.hasFlight ? 'Tu as un vol' : '')],
    ['VÊTEMENTS', 'Manteau chaud, bonnet et gants', /manteau|bonnet|gants/, trip => weather(trip, ['froid'], 'Temps froid')],
    ['VÊTEMENTS', 'Pulls et sous-vêtements chauds', /\bpulls?\b|thermique|sous-vetements chauds/, trip => weather(trip, ['froid'], 'Temps froid')],
    ['VÊTEMENTS', 'Veste légère et vêtements à superposer', /veste|superposer/, trip => weather(trip, ['doux'], 'Temps doux')],
    ['VÊTEMENTS', 'Parapluie ou vêtement de pluie', /parapluie|pluie|impermeable|k-?way/, trip => weather(trip, ['froid', 'doux'], 'Pluie possible')],
    ['VÊTEMENTS', 'Vêtements légers', /vetements legers|\bshorts?\b/, trip => weather(trip, ['chaud'], 'Temps chaud')],
    ['VÊTEMENTS', 'Chapeau ou casquette, et lunettes de soleil', /chapeau|casquette|lunettes de soleil/, trip => weather(trip, ['chaud'], 'Temps chaud')],
    ['VÊTEMENTS', 'Maillot de bain et serviette', /maillot/, trip => planned(trip, /\b(?:plages?|baignade|piscine|snorkeling|plongee|calanques?|lagon|kayak|surf|onsen)\b/)],
    ['VÊTEMENTS', 'Chaussures de marche confortables', /chaussures/, trip => planned(trip, /\b(?:randonnees?|rando|trek|volcan|sentiers?|montagne)\b/)],
    ['VÊTEMENTS', 'Tenue qui couvre les épaules et les genoux', /epaules|tenue couvrante/, trip => planned(trip, /\b(?:temples?|mosquees?|basilique|monasteres?|pagode)\b/)],
    ['SANTÉ', 'Médicaments et petite trousse de secours', /medicament|trousse de secours|pharmacie/, always],
    ['SANTÉ', 'Trousse de toilette', /toilette/, always],
    ['SANTÉ', 'Crème solaire', /solaire/, trip => weather(trip, ['chaud'], 'Temps chaud')],
    ['SANTÉ', 'Gourde', /gourde|bouteille d'eau/, trip => weather(trip, ['chaud'], 'Temps chaud')],
    ['SANTÉ', 'Carte européenne d’assurance maladie, si tu vas dans un pays d’Europe', /assurance maladie|carte europeenne/, trip => (trip.isOutsideEurope ? '' : abroad(trip))],
    ['ÉLECTRONIQUE', 'Chargeurs et batterie externe', /chargeur|batterie/, always],
    ['ÉLECTRONIQUE', 'Adaptateur de prise, si besoin', /adaptateur|\bprises?\b/, abroad],
    ['ÉLECTRONIQUE', 'Forfait de téléphone ou eSIM pour l’étranger', /\be?sim\b|forfait|roaming|itinerance|wi-?fi/, abroad],
    ['ÉLECTRONIQUE', 'Garder les billets et les cartes hors connexion', /hors (?:connexion|ligne)/, always],
    ['AUTRE', 'Location du matériel de ski', /\bskis?\b/, trip => planned(trip, /(?<!jet[ -])\b(?:skis?|snowboard)\b/)],
    ['AUTRE', 'Faire garder le logement, les plantes et le courrier', /plantes|courrier/, trip => (trip.days >= 10 ? `Tu pars ${trip.days} jours` : '')]
];
// Préparatifs propres au type de séjour, notés autrement : « Permis de conduire de Léa » suffit.
const TYPE_WORDS = [/permis/, /pneus|niveaux/, /pleins|pauses/, /ordinateur/, /justificatifs/, /rendez-vous/, /invitation/, /cadeau/, /enfants/, /jeux|gouters/, /seul sac/];
const CATEGORIES = ['ADMINISTRATIF', 'TRANSPORT', 'VÊTEMENTS', 'SANTÉ', 'ÉLECTRONIQUE', 'AUTRE'];

// trip : { type, group, days, weather, isAbroad, isOutsideEurope, activities, hasFlight, hasTransport, needsStay, hasDocuments, existing: textes déjà notés }.
export function tripIdeas(trip) {
    const existing = trip.existing.map(plain);
    const has = pattern => existing.some(text => pattern.test(text));
    const ideas = IDEAS.filter(([, , known, reason]) => reason(trip) && !has(known)).map(([categorie, texte, , reason]) => ({ categorie, texte, reason: reason(trip) }));
    const add = (categorie, texte, reason) => { if (!existing.includes(plain(texte)) && !TYPE_WORDS.some(words => words.test(plain(texte)) && has(words)) && !ideas.some(idea => plain(idea.texte) === plain(texte))) ideas.push({ categorie, texte, reason }); };
    if (trip.days > 1 && !has(/vetements pour|lessive/)) {
        add('VÊTEMENTS', trip.days > 7 ? 'Vêtements pour 7 jours, et de quoi faire une lessive' : `Vêtements pour ${trip.days} jours`, `Tu pars ${trip.days} jours`);
    }
    for (const { categorie, texte } of typeTasks(trip.type, '')) add(categorie, texte, `Type de séjour : ${trip.type}`);
    for (const { categorie, texte } of typeTasks('', trip.group)) add(categorie, texte, 'Voyage en famille');
    return ideas.sort((a, b) => CATEGORIES.indexOf(a.categorie) - CATEGORIES.indexOf(b.categorie));
}
