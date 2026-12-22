// Recherche de vol par numéro (js/app.js, searchFlightByNumber) — décision 0002 acceptée par Mohamed le 17/12/2026.
// Dans la démo publique (?demo=japon), « Rechercher le vol » ne doit appeler ni le relais de vols ni aucun autre
// service : un exemple FICTIF, fabriqué sur place, passe par le même affichage et le même « Choisir ».
// Hors démo, rien ne change : on le prouve en faisant tourner la vraie fonction avec un faux fetch.
// Comme les autres tests de app.js, on découpe les fonctions par leur texte et on les fait tourner dans vm.
import assert from 'node:assert/strict';
import { readFile } from './aides/lire-site.mjs';
import test from 'node:test';
import vm from 'node:vm';

const appSource = await readFile(new URL('../js/app.js', import.meta.url), 'utf8');
const workerSource = await readFile(new URL('../flight-api/src/index.js', import.meta.url), 'utf8');

// Découpe le texte de app.js entre deux repères (le début est inclus, la fin non).
function sliceBetween(source, startMarker, endMarker, label) {
    const start = source.indexOf(startMarker);
    const end = source.indexOf(endMarker, start + startMarker.length);
    assert.ok(start >= 0 && end > start, `${label} introuvable dans le code`);
    return source.slice(start, end);
}

// La recherche de vol, son affichage et « Choisir » (de la liste des résultats jusqu'à saveVol).
const lookupSource = sliceBetween(appSource, 'let flightLookupResults = [];', '\nfunction saveVol() {', 'la recherche de vol');
// Les vraies petites fonctions dont elles ont besoin : esc(), actionAttrs(), les dates et les libellés d'état.
const helpersSource = [
    sliceBetween(appSource, 'function esc(str) {', '\n// N', 'esc()'),
    sliceBetween(appSource, 'function actionAttrs(', '\nfunction datePickerPairHtml(', 'actionAttrs()'),
    sliceBetween(appSource, 'function stripAccents(', '\nfunction dateToStoredValue(', 'les fonctions de date'),
    appSource.match(/^const FLIGHT_STATUS_LABELS = .*;$/m)?.[0] || assert.fail('FLIGHT_STATUS_LABELS introuvable')
].join('\n');

// Faux formulaire : chaque getElementById rend un petit objet qui garde valeur, texte, HTML et attributs.
function makeForm(values) {
    const elements = new Map();
    const element = id => {
        if (!elements.has(id)) {
            elements.set(id, {
                id, value: '', textContent: '', innerHTML: '', dataset: {}, disabled: false, attributes: new Map(),
                setAttribute(name, value) { this.attributes.set(name, String(value)); },
                removeAttribute(name) { this.attributes.delete(name); },
                getAttribute(name) { return this.attributes.has(name) ? this.attributes.get(name) : null; }
            });
        }
        return elements.get(id);
    };
    for (const [id, value] of Object.entries(values)) element(id).value = value;
    return { element, document: { getElementById: element } };
}

// Charge la recherche de vol comme dans la page, en mode démo ou non, avec un faux fetch qui note chaque appel.
function loadFlightLookup({ demo, endpoint = 'https://relais-vols.example', respond = null, form = {} }) {
    const { element, document } = makeForm({ 'vol-lookup-number': 'af-1234', 'vol-date': '16/04/2027', ...form });
    const fetchCalls = [];
    const sandbox = {
        window: { CAP_COMMUN_FLIGHT_API_URL: endpoint },
        document,
        async fetch(url, options) {
            fetchCalls.push({ url: String(url), options });
            if (!respond) throw new Error('aucun appel réseau n’était attendu');
            return respond(url, options);
        },
        syncPickerControls() {},
        clearFilledFieldErrors() {}
    };
    const api = vm.runInNewContext(`const DEMO_PREVIEW = ${demo === true};
${helpersSource}
${lookupSource}
({ search: searchFlightByNumber, select: selectFlightLookupResult, resultsJson: () => JSON.stringify(flightLookupResults) })`, sandbox);
    // Copie JSON relue ici : les tableaux créés dans le contexte vm ne sont pas comparables avec deepEqual.
    api.results = () => JSON.parse(api.resultsJson());
    const feedback = () => ({ text: element('vol-lookup-feedback').textContent, state: element('vol-lookup-feedback').dataset.state });
    return { api, element, fetchCalls, feedback };
}

// Une réponse du relais au format de flight-api/src/index.js (mapFlight).
function workerFlight(overrides = {}) {
    return {
        number: 'AF 1234', airline: 'Air Exemple', airlineCode: 'AF', status: 'Expected', lastUpdatedUtc: '',
        callSign: '', codeshareStatus: '', aircraft: 'Airbus A320', aircraftRegistration: '',
        departure: { code: 'CDG', city: 'Paris', name: 'Charles de Gaulle', terminal: '2F', gate: '', checkInDesk: '', baggageBelt: '', time: '10:05', scheduledTime: '10:05', revisedTime: '', runwayTime: '', quality: ['Basic'] },
        arrival: { code: 'NCE', city: 'Nice', name: 'Côte d’Azur', terminal: '2', gate: '', checkInDesk: '', baggageBelt: '', time: '11:40', scheduledTime: '11:40', revisedTime: '', runwayTime: '', quality: ['Basic'] },
        quality: ['Basic'],
        ...overrides
    };
}

function jsonResponse(payload, status = 200) {
    return { ok: status >= 200 && status < 300, status, async json() { return payload; } };
}

// --- Démo publique : aucun appel réseau, un exemple fictif clairement marqué ---

test('démo : « Rechercher le vol » n’appelle ni le relais de vols ni aucun autre service', async () => {
    const page = loadFlightLookup({ demo: true });
    await page.api.search();

    assert.deepEqual(page.fetchCalls, [], 'aucun fetch en démo');
    assert.equal(page.api.results().length, 1, 'un seul exemple fictif');
});

test('démo : l’exemple reprend le numéro tapé et la date choisie, et le dit fictif de façon visible', async () => {
    const page = loadFlightLookup({ demo: true, form: { 'vol-lookup-number': ' af-1234 ' } });
    await page.api.search();

    const [flight] = page.api.results();
    assert.equal(flight.number, 'AF1234', 'le numéro tapé, nettoyé comme pour une vraie recherche');
    assert.equal(flight.airline, 'Compagnie fictive (démo)');
    const { text, state } = page.feedback();
    assert.match(text, /^Exemple fictif \(démo\) — aucun vol réel n’est recherché\./, 'mention visible en tête du message');
    assert.match(text, /AF1234/);
    assert.match(text, /16 avril 2027/, 'la date choisie');
    assert.equal(state, 'demo');
});

test('démo : l’exemple a exactement le format d’une réponse du relais de vols', async () => {
    // On fait tourner la vraie fonction mapFlight du relais (flight-api/src/index.js) sur un vol quelconque,
    // pour comparer la liste des champs avec celle de l'exemple fictif.
    const mapFlightSource = workerSource.slice(workerSource.indexOf('function mapFlight('));
    const reference = JSON.parse(JSON.stringify(vm.runInNewContext(`${mapFlightSource}
mapFlight({ number: 'XX1', departure: { airport: { iata: 'AAA' } }, arrival: { airport: { iata: 'BBB' } } }, 'XX1')`)));
    const page = loadFlightLookup({ demo: true });
    await page.api.search();
    const [flight] = page.api.results();

    const keys = object => Object.keys(object).sort();
    assert.deepEqual(keys(flight), keys(reference));
    assert.deepEqual(keys(flight.departure), keys(reference.departure));
    assert.deepEqual(keys(flight.arrival), keys(reference.arrival));
    for (const side of [flight.departure, flight.arrival]) {
        assert.match(side.code, /^[A-Z]{3}$/, 'un code à trois lettres, comme un vrai aéroport');
        assert.match(side.time, /^\d{2}:\d{2}$/, 'une heure HH:MM, comme le relais');
        assert.match(side.city, /\(fictif\)/, 'la ville est marquée fictive');
        assert.match(side.name, /\(fictif\)/, 'l’aéroport est marqué fictif');
    }
    assert.ok(Array.isArray(flight.quality) && flight.quality.includes('Exemple fictif (démo)'));
});

test('démo : l’exemple ne contient aucune donnée réelle ni rien du mode local de données fictives', async () => {
    const page = loadFlightLookup({ demo: true });
    await page.api.search();
    const text = JSON.stringify(page.api.results());

    assert.doesNotMatch(text, /Mohamed|Camille|Éléa|Japon|Lisbonne|@/i, 'ni nom réel, ni ancienne démo, ni adresse');
    assert.equal(page.api.results()[0].status, '', 'aucun état de vol inventé (« Programmé », « En vol »…)');
    assert.equal(page.api.results()[0].lastUpdatedUtc, '', 'aucune fausse date de mise à jour');
    // Le site publié ne doit rien savoir du mode local de données fictives (outils/donnees-fictives).
    for (const forbidden of ['__fictif', 'donnees-fictives', 'getreadyFictif', 'exemple.test', 'fictif-lea', 'outils/']) {
        assert.ok(!appSource.includes(forbidden), `js/app.js ne contient pas « ${forbidden} »`);
    }
});

test('démo : l’exemple passe par le même affichage, texte échappé, avec le même bouton « Choisir »', async () => {
    const page = loadFlightLookup({ demo: true });
    await page.api.search();
    const html = page.element('vol-lookup-results').innerHTML;

    assert.match(html, /class="flight-lookup-result"/);
    assert.match(html, /data-action="selectFlightLookupResult" data-action-args="\[0\]"/);
    assert.match(html, /<strong>AF1234 · [A-Z]{3} → [A-Z]{3}<\/strong>/);
    assert.match(html, /Compagnie fictive \(démo\)/);
    assert.match(html, /<small>Exemple fictif \(démo\)<\/small>/, 'la mention est aussi dans le résultat');
    assert.doesNotMatch(html, /onclick|<script/i);
});

test('démo : « Choisir » remplit le formulaire comme d’habitude, et la mention fictive suit le vol', async () => {
    const page = loadFlightLookup({ demo: true });
    await page.api.search();
    page.api.select(0);
    const value = id => page.element(id).value;
    const [flight] = page.api.results();

    assert.equal(value('vol-num-1'), 'AF1234');
    assert.equal(value('vol-compagnie'), 'Compagnie fictive (démo)');
    assert.equal(value('vol-type'), 'Aller', 'type par défaut, comme pour une vraie recherche');
    assert.equal(value('vol-dep'), flight.departure.code);
    assert.equal(value('vol-dep-city'), flight.departure.city);
    assert.equal(value('vol-dep-airport'), flight.departure.name);
    assert.equal(value('vol-dep-time'), flight.departure.time);
    assert.equal(value('vol-arr'), flight.arrival.code);
    assert.equal(value('vol-arr-city'), flight.arrival.city);
    assert.equal(value('vol-arr-airport'), flight.arrival.name);
    assert.equal(value('vol-arr-time'), flight.arrival.time);
    assert.equal(value('vol-data-quality'), 'Exemple fictif (démo)', '« Source des horaires » garde la mention une fois enregistré');
    assert.equal(value('vol-status'), '', 'aucun état de vol inventé');
    assert.equal(page.feedback().text, 'Vol ajouté au formulaire. Vérifie les horaires et les aéroports avant de l’enregistrer.');
    assert.deepEqual(page.fetchCalls, []);
});

test('démo : l’exemple marche aussi sans adresse de relais configurée', async () => {
    const page = loadFlightLookup({ demo: true, endpoint: '' });
    await page.api.search();

    assert.equal(page.api.results().length, 1);
    assert.equal(page.feedback().state, 'demo', 'pas le message « il reste à connecter le service »');
    assert.deepEqual(page.fetchCalls, []);
});

test('démo : un numéro invalide ou une date manquante donnent les mêmes messages qu’hors démo, sans exemple', async () => {
    const badNumber = loadFlightLookup({ demo: true, form: { 'vol-lookup-number': 'A1' } });
    await badNumber.api.search();
    assert.deepEqual(badNumber.feedback(), { text: 'Saisis un numéro de vol valide, par exemple AF1234.', state: 'error' });
    assert.deepEqual(badNumber.api.results(), []);

    const noDate = loadFlightLookup({ demo: true, form: { 'vol-date': '' } });
    await noDate.api.search();
    assert.deepEqual(noDate.feedback(), { text: 'Choisis d’abord la date de départ du vol.', state: 'error' });
    assert.deepEqual(noDate.api.results(), []);
    assert.deepEqual([...badNumber.fetchCalls, ...noDate.fetchCalls], []);
});

test('« Rechercher le vol » reste une action déjà connue (aucune nouvelle action ajoutée)', () => {
    const actions = sliceBetween(appSource, 'const ACTIONS = {', '\n};', 'la liste ACTIONS');
    assert.match(actions, /\bsearchFlightByNumber,/);
    assert.match(actions, /\bselectFlightLookupResult,/);
});

// --- Hors démo : comportement strictement inchangé (vrai relais, simulé ici par un faux fetch) ---

test('hors démo : la recherche appelle le relais en POST avec le numéro et la date, et affiche ses résultats', async () => {
    const page = loadFlightLookup({ demo: false, endpoint: 'https://relais-vols.example/', respond: () => jsonResponse({ results: [workerFlight()] }) });
    await page.api.search();

    assert.equal(page.fetchCalls.length, 1);
    const [{ url, options }] = page.fetchCalls;
    assert.equal(url, 'https://relais-vols.example/api/flight-search', 'barre finale retirée, chemin du relais');
    assert.equal(options.method, 'POST');
    assert.equal(options.headers['Content-Type'], 'application/json');
    assert.deepEqual(JSON.parse(options.body), { flightNumber: 'AF1234', date: '2027-04-16' });
    assert.deepEqual(page.feedback(), { text: '1 résultat. Sélectionne le bon trajet pour préremplir le formulaire.', state: 'success' });
    assert.equal(page.api.results()[0].airline, 'Air Exemple');
    assert.match(page.element('vol-lookup-results').innerHTML, /Air Exemple \(AF\)/);
    assert.doesNotMatch(page.feedback().text + page.element('vol-lookup-results').innerHTML, /fictif|démo/i, 'aucune mention de démo hors démo');
    assert.equal(page.element('vol-flight-search').disabled, false, 'le bouton est réactivé');
    assert.equal(page.element('vol-flight-search').getAttribute('aria-busy'), null);
});

test('hors démo : plusieurs résultats, puis « Choisir » remplit le formulaire avec le vrai vol', async () => {
    const second = workerFlight({ number: 'AF1234', departure: { ...workerFlight().departure, code: 'ORY', time: '18:20' } });
    const page = loadFlightLookup({ demo: false, respond: () => jsonResponse({ results: [workerFlight(), second] }) });
    await page.api.search();
    assert.equal(page.feedback().text, '2 résultats. Sélectionne le bon trajet pour préremplir le formulaire.');

    page.api.select(1);
    assert.equal(page.element('vol-dep').value, 'ORY');
    assert.equal(page.element('vol-dep-time').value, '18:20');
    assert.equal(page.element('vol-compagnie').value, 'Air Exemple (AF)');
    assert.equal(page.element('vol-status').value, 'Expected');
    assert.equal(page.element('vol-data-quality').value, 'Horaires programmés');
});

test('hors démo : aucun résultat, le message du relais est affiché', async () => {
    const page = loadFlightLookup({ demo: false, respond: () => jsonResponse({ results: [], message: 'Aucun vol trouvé pour cette date.' }) });
    await page.api.search();

    assert.deepEqual(page.feedback(), { text: 'Aucun vol trouvé pour cette date.', state: 'empty' });
    assert.deepEqual(page.api.results(), []);
});

test('hors démo : une erreur du relais affiche son message et son détail', async () => {
    const page = loadFlightLookup({ demo: false, respond: () => jsonResponse({ error: 'La limite de recherches RapidAPI est atteinte.', detail: 'HTTP 429' }, 429) });
    await page.api.search();

    assert.deepEqual(page.feedback(), { text: 'La limite de recherches RapidAPI est atteinte. — HTTP 429', state: 'error' });
    assert.equal(page.element('vol-flight-search').disabled, false);
});

test('hors démo : sans réseau, le message d’erreur est affiché', async () => {
    const page = loadFlightLookup({ demo: false, respond: () => { throw new Error('Failed to fetch'); } });
    await page.api.search();

    assert.deepEqual(page.feedback(), { text: 'Failed to fetch', state: 'error' });
});

test('hors démo : sans adresse de relais, aucun appel et le message de configuration', async () => {
    const page = loadFlightLookup({ demo: false, endpoint: '   ' });
    await page.api.search();

    assert.deepEqual(page.fetchCalls, []);
    assert.equal(page.feedback().state, 'setup');
    assert.equal(page.feedback().text, 'Le formulaire est prêt. Il reste à connecter le service sécurisé de recherche (clé API et URL du Worker).');
});

test('hors démo : un numéro invalide est refusé sans appel', async () => {
    const page = loadFlightLookup({ demo: false, form: { 'vol-lookup-number': 'AF<1234>' } });
    await page.api.search();

    assert.deepEqual(page.fetchCalls, []);
    assert.deepEqual(page.feedback(), { text: 'Saisis un numéro de vol valide, par exemple AF1234.', state: 'error' });
});
