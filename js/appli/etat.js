// État de l’appli : le séjour ouvert (appData), et ce que dit l’adresse de la page (démo, lien de lecture).
// Lu partout, remplacé seulement ici (setAppData). Lancé après js/firebase-sync.js, comme avant le découpage.
import { setAsideOldDemo } from '../ancienne-demo.js?v=312';
import { japanDemoData } from './demo-japon.js?v=312';

const demoUrl = new URL(window.location.href);
// Une seule démonstration publique : le Japon (demande de Mohamed, 06/12/2026). Les anciens liens
// ?demo=lisbonne et ?demo=newyork, peut-être déjà partagés, y mènent aussi.
const DEMO_ALIASES = { japon: 'japon', lisbonne: 'japon', newyork: 'japon' };
export const DEMO_SCENARIO = DEMO_ALIASES[demoUrl.searchParams.get('demo')] || null;
export const DEMO_PREVIEW = DEMO_SCENARIO === 'japon';
const DEMO_STORAGE_KEYS = {
    japon: 'getready_demo_japon_v1'
};
// Les anciennes démos (Lisbonne, New York) n'existent plus : leurs données fictives sont effacées des navigateurs.
['cap_commun_demo_lisbonne', 'cap_commun_demo_lisbonne_v2', 'cap_commun_demo_newyork_v1'].forEach(key => {
    try { localStorage.removeItem(key); } catch {}
});
if (DEMO_PREVIEW && demoUrl.searchParams.get('demo') !== DEMO_SCENARIO) {
    demoUrl.searchParams.set('demo', DEMO_SCENARIO);
    window.history.replaceState(window.history.state, '', demoUrl);
}
const RESET_DEMO_PREVIEW = DEMO_PREVIEW && demoUrl.searchParams.get('reset') === '1';
// Lien de lecture sans compte (?lien=…, js/lien-lecture.js) : le séjour d'un autre, lu une fois, en lecture seule.
// Rien n'est gardé ni envoyé ; les séjours de cet appareil ne sont jamais montrés à la place.
export const READ_LINK_VIEW = !DEMO_PREVIEW && /^[0-9a-f]{32}$/.test(demoUrl.searchParams.get('lien') || '');
if (RESET_DEMO_PREVIEW) {
    localStorage.removeItem(DEMO_STORAGE_KEYS[DEMO_SCENARIO]);
    demoUrl.searchParams.delete('reset');
    window.history.replaceState(window.history.state, '', demoUrl);
}

export const STORAGE_KEY = DEMO_PREVIEW ? DEMO_STORAGE_KEYS[DEMO_SCENARIO] : READ_LINK_VIEW ? 'getready_read_link_view' : 'voyage_data';
if (!DEMO_PREVIEW && !READ_LINK_VIEW) setAsideOldDemo(localStorage); // avant toute lecture et toute synchronisation (M14)
export function createEmptyTripData() {
    return {
        tripTitle: 'Mon séjour',
        tripStart: '',
        tripEnd: '',
        tripType: 'Vacances',
        tripGroup: 'Autre',
        budgetCurrency: 'EUR',
        budgetPeople: [],
        vols: [],
        programme: [],
        checklist: [],
        checklistsJour: {},
        budget: [],
        infos: [],
        transports: [],
        billets: [],
        preferences: {}
    };
}
if (typeof window !== 'undefined') window.createEmptyTripData = createEmptyTripData;

// Identifiant d'un nouvel élément : l'heure en millisecondes ne suffit pas, deux personnes (ou deux ajouts à la suite)
// pouvaient recevoir le même (F5). On ajoute trois chiffres au hasard, et il augmente toujours sur cet appareil. Il reste
// un nombre exact (moins de 2^53) : les anciens identifiants, plus petits, restent valables.
let lastItemId = 0;
export function newItemId() {
    lastItemId = Math.max(lastItemId + 1, Date.now() * 1000 + Math.floor(Math.random() * 1000));
    return lastItemId;
}

function createInitialTripData(isDemoPreview, savedData, demoSeed = japanDemoData) {
    if (savedData) {
        const parsed = JSON.parse(savedData);
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) return parsed;
    }
    return isDemoPreview ? JSON.parse(JSON.stringify(demoSeed)) : createEmptyTripData();
}

const savedTripData = READ_LINK_VIEW ? null : localStorage.getItem(STORAGE_KEY)
    || (!DEMO_PREVIEW ? localStorage.getItem('voyage_japon_data') : null);
export let appData = createInitialTripData(DEMO_PREVIEW, savedTripData, japanDemoData);
// Un autre module lit appData directement, mais seul celui-ci peut le remplacer.
export function setAppData(data) {
    appData = data;
}
Object.defineProperty(window, 'appData', { configurable: true, get: () => appData, set: setAppData });

// Rétrocompatibilité : complète les champs manquants sur d'anciennes
// données (locales OU reçues du cloud). Doit être appelée à chaque fois
// qu'un nouveau jeu de données remplace appData en entier — pas
// seulement au chargement initial — sinon un document Firestore créé
// avant l'ajout d'une fonctionnalité (ex: billets) fait planter les
// actions qui y touchent (ex: "Enregistrer" un billet) après une sync.
export function ensureDataShape() {
    if (!appData.tripTitle) appData.tripTitle = 'Mon séjour';
    if (appData.tripStart === undefined) appData.tripStart = '';
    if (appData.tripEnd === undefined) appData.tripEnd = '';
    if (!appData.tripType) appData.tripType = 'Vacances';
    if (!appData.tripGroup) appData.tripGroup = 'Autre';
    if (!appData.vols) appData.vols = [];
    if (!appData.programme) appData.programme = [];
    if (!appData.checklist) appData.checklist = [];
    if (!appData.budget) appData.budget = [];
    if (!appData.infos) appData.infos = [];
    if (!appData.transports) appData.transports = [];
    if (!appData.billets) appData.billets = [];
    if (!appData.checklistsJour) appData.checklistsJour = {};
    if (!appData.budgetPeople) appData.budgetPeople = [];
    if (!appData.budgetCurrency) appData.budgetCurrency = 'EUR';
    if (!appData.preferences || typeof appData.preferences !== 'object' || Array.isArray(appData.preferences)) appData.preferences = {};
    appData.budget.forEach(exp => {
        if (!exp.payeurs) exp.payeurs = exp.payeur ? [exp.payeur] : [];
        if (exp.amount === undefined) exp.amount = Number(exp.eur) || 0;
        if (!exp.currency) exp.currency = 'EUR';
    });
}
window.ensureDataShape = ensureDataShape;
ensureDataShape();
