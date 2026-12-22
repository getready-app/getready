// T4 (tour complet du 18/12/2026) : « Enregistrer » ne faisait rien quand un champ obligatoire manquait.
// Attendu : rien n'est enregistré, la fenêtre reste ouverte, un message sous chaque champ manquant
// (aria-invalid, aria-describedby, role="alert") et le focus sur le premier.
// Les vraies fonctions de app.js sont découpées par leur texte et tournent dans vm, avec un faux DOM minimal.
import assert from 'node:assert/strict';
import { readFile } from './aides/lire-site.mjs';
import test from 'node:test';
import vm from 'node:vm';
import { endAfterStart, followTripDates } from '../js/dates-itineraire.js';

const appSource = await readFile(new URL('../js/app.js', import.meta.url), 'utf8');
const htmlSource = await readFile(new URL('../index.html', import.meta.url), 'utf8');

function slice(startMarker, endMarker) {
    const start = appSource.indexOf(startMarker);
    const end = appSource.indexOf(endMarker, start + startMarker.length);
    assert.ok(start >= 0 && end > start, `${startMarker} introuvable dans app.js`);
    return appSource.slice(start, end);
}

const source = [
    slice('function stripAccents(', '\nfunction timeSortKey('),
    slice('let pendingTravelBackground', '\nfunction setTravelBackground('),
    slice('function savePendingTravelBackground(', '\nfunction '),
    slice('function saveTripDates(', '\nfunction closeModal('),
    slice('function saveChecklist(', '\n// --- ANNULER UNE SUPPRESSION ---'),
    slice('function saveVol(', '\n// --- ANALYSE AUTOMATIQUE'),
    slice('function saveTransport(', '\nfunction deleteTransport('),
    slice('function addManagedDay(', '\nfunction editManagedDay('),
    slice('function addManagedActivity(', '\nfunction editManagedActivity('),
    slice('function saveEditDay(', '\nfunction deleteDayActivite('),
    slice('function saveEditActivite(', '\n// « 25 déc. » → « Jeudi 25 décembre »'),
    slice('function saveBudget(', '\n// --- INFOS ---'),
    slice('function completeLink(', '\nfunction safeUrl('),
    slice('function saveBillet(', '\nfunction refreshAfterCategoryChange('),
    slice('function itineraryDatesBetween(', '\nfunction initializeApp(')
].join('\n');

function makeDom() {
    const byId = new Map();
    const doc = { activeElement: null };
    class FakeElement {
        constructor(tag) {
            this.tagName = tag.toUpperCase();
            this.attributes = new Map();
            this.children = [];
            this.parent = null;
            this.className = '';
            this.textContent = '';
            this.value = '';
            this.dataset = {};
            this._id = '';
            this.classList = { contains: name => this.className.split(/\s+/).includes(name) };
        }
        get id() { return this._id; }
        set id(value) { this._id = String(value); if (this.isConnected) byId.set(this._id, this); }
        get isConnected() { let node = this; while (node.parent) node = node.parent; return node === root; }
        setAttribute(name, value) { this.attributes.set(name, String(value)); }
        getAttribute(name) { return this.attributes.has(name) ? this.attributes.get(name) : null; }
        hasAttribute(name) { return this.attributes.has(name); }
        removeAttribute(name) { this.attributes.delete(name); }
        append(...nodes) { nodes.forEach(node => { node.parent = this; this.children.push(node); register(node); }); }
        after(...nodes) {
            const index = this.parent.children.indexOf(this);
            nodes.forEach(node => { node.parent = this.parent; register(node); });
            this.parent.children.splice(index + 1, 0, ...nodes);
        }
        remove() {
            if (!this.parent) return;
            this.parent.children = this.parent.children.filter(node => node !== this);
            this.parent = null;
            unregister(this);
        }
        closest(selector) {
            const className = selector.replace(/^\./, '');
            for (let node = this; node; node = node.parent) if (node.className.split(/\s+/).includes(className)) return node;
            return null;
        }
        focus() { doc.activeElement = this; }
        get nextSibling() { return this.parent ? this.parent.children[this.parent.children.indexOf(this) + 1] || null : null; }
    }
    function register(node) { if (node._id) byId.set(node._id, node); node.children.forEach(register); }
    function unregister(node) { if (byId.get(node._id) === node) byId.delete(node._id); node.children.forEach(unregister); }
    const root = new FakeElement('body');
    doc.body = root;
    doc.getElementById = id => byId.get(String(id)) || null;
    doc.createElement = tag => new FakeElement(tag);
    doc.querySelectorAll = () => [];
    doc.querySelector = () => null;

    // Champ texte + sélecteur dans un .picker-pair, comme datePickerPairHtml / timePickerPairHtml.
    function pickerField(id, value = '', kind = 'date') {
        const form = new FakeElement('div');
        const pair = new FakeElement('div');
        pair.className = `picker-pair ${kind}-picker-pair`;
        const input = new FakeElement('input');
        input.id = id;
        input.value = value;
        const picker = new FakeElement('input');
        picker.id = `${id}-picker`;
        if (kind === 'date') { input.dataset.datePicker = picker.id; picker.dataset.dateText = id; }
        else { input.dataset.timePicker = picker.id; picker.dataset.timeText = id; }
        pair.append(input, picker);
        form.append(pair);
        root.append(form);
        return input;
    }
    function textField(id, value = '') {
        const input = new FakeElement('input');
        input.id = id;
        input.value = value;
        root.append(input);
        return input;
    }
    return { doc, pickerField, textField };
}


const SUFFIX = '1_17_janv_';

// Tous les champs lus par les formulaires existent, vides ; values remplit ceux du test.
function setup(values = {}) {
    const dom = makeDom();
    const calls = { saved: 0, closed: [] };
    const inputs = {};
    const pairs = ['prog-date-start', 'prog-date-end', 'transport-date', 'vol-date', 'managed-new-day-1', `managed-activity-time-${SUFFIX}`, `edit-day-date-${SUFFIX}`, 'edit-act-heure-11'];
    const ids = new Set([...source.matchAll(/getElementById\('([\w-]+)'\)/g)].map(match => match[1]).filter(id => !id.startsWith('modal-')));
    [`managed-activity-name-${SUFFIX}`, `managed-activity-link-${SUFFIX}`, 'edit-act-texte-11', 'edit-act-lien-11', ...pairs].forEach(id => ids.add(id));
    ids.forEach(id => {
        const value = values[id] ?? { 'check-scope': 'voyage', 'bud-currency': 'EUR' }[id] ?? '';
        inputs[id] = pairs.includes(id) ? dom.pickerField(id, value) : dom.textField(id, value);
    });
    const appData = {
        tripTitle: 'Bretagne (fictif)', tripStart: '2027-01-17', tripEnd: '2027-01-23', budgetPeople: [],
        programme: [{ id: 1, ville: 'Saint-Malo', hotel: 'Gîte fictif', dateStart: '17 janv.', dateEnd: '17 janv.', maps: '', jours: ['17 janv.'], activites: [{ id: 11, date: '17 janv.', heure: '17:30', texte: 'Remparts', lien: '' }] }],
        checklist: [], vols: [], transports: [], budget: [], billets: [], infos: []
    };
    const noop = () => {};
    const context = {
        appData, newItemId: () => 1, document: dom.doc, window: { clearTimeout: noop, setTimeout: noop }, requestAnimationFrame: noop,
        requireEditor: () => true, savePieceDraft() {}, preparePieceEditor() {}, safeId: value => String(value).replace(/[^a-zA-Z0-9]/g, '_'),
        saveToLocalStorage() { calls.saved += 1; }, closeModal(id) { calls.closed.push(id); },
        getBudgetShareWeights: () => ({}), budgetExpenseEur: amount => amount, getBilletStatus: () => 'confirme',
        selectedPayeurs: [], selectedBeneficiaires: [], selectedShareParts: {}, itineraryDaysOutsideTrip: () => null, showMessage: noop,
        describeFocus: () => null, shouldReduceMotion: () => true, bestItineraryDay: prog => prog.jours[0] || ''
    };
    for (const name of ['updateCountdown', 'renderProgramme', 'renderDashboardSummary', 'renderChecklist', 'renderVols', 'applyAppearancePreferences', 'renderTransports', 'renderItineraryEditor', 'renderDestinationDayBar', 'focusSelectedItineraryDay', 'updateBudgetUI', 'renderBillets', 'renderInfos', 'buildChecklistSelector']) context[name] = noop;
    Object.assign(context, { endAfterStart, followTripDates });
    vm.createContext(context);
    vm.runInContext(`let selectedItineraryProgrammeId = null; let editingDay = null; let editingActivite = null; let currentChecklistScope = 'voyage';
        const selectedItineraryDayByProgramme = {};\n${source}`, context);
    return { ...dom, appData, calls, inputs, run: code => vm.runInContext(code, context) };
}

function shownErrors(app) {
    return Object.fromEntries(Object.entries(app.inputs).filter(([, input]) => input.getAttribute('aria-invalid') === 'true').map(([id, input]) => {
        const message = app.doc.getElementById(input.getAttribute('aria-describedby'));
        assert.equal(message.getAttribute('role'), 'alert', id);
        assert.equal((input.closest('.picker-pair') || input).nextSibling, message, `${id} : message juste sous le champ`);
        return [id, message.textContent];
    }));
}

// [nom, action, valeurs saisies, messages attendus (dans l'ordre), valeurs qui corrigent tout]
const FORMS = [
    ['Modifier le séjour : nom vide', 'saveTripDates()', {}, { 'edit-trip-title': 'Indique le nom du séjour.' }, { 'edit-trip-title': 'Été' }],
    ['Modifier le séjour : nom fait d’espaces', 'saveTripDates()', { 'edit-trip-title': '   ' }, { 'edit-trip-title': 'Indique le nom du séjour.' }, { 'edit-trip-title': 'Été' }],
    ['Modifier le séjour : départ seul', 'saveTripDates()', { 'edit-trip-title': 'Été', 'edit-trip-start': '2027-07-01' }, { 'edit-trip-end': 'Indique aussi la date de retour.' }, { 'edit-trip-end': '2027-07-03' }],
    ['Modifier le séjour : retour seul', 'saveTripDates()', { 'edit-trip-title': 'Été', 'edit-trip-end': '2027-07-01' }, { 'edit-trip-start': 'Indique aussi la date de départ.' }, { 'edit-trip-start': '2027-07-01' }],
    ['Modifier le séjour : retour avant départ', 'saveTripDates()', { 'edit-trip-title': 'Été', 'edit-trip-start': '2027-07-05', 'edit-trip-end': '2027-07-01' }, { 'edit-trip-end': 'Le retour est avant le départ.' }, { 'edit-trip-end': '2027-07-06' }],
    ['Destination : seulement « Dinan »', 'saveProgramme()', { 'prog-ville': 'Dinan' }, { 'prog-hotel': 'Indique l’hébergement ou une adresse.', 'prog-date-start': 'Indique la date de début.', 'prog-date-end': 'Indique la date de fin.' }, { 'prog-hotel': 'Gîte', 'prog-date-start': '20/01', 'prog-date-end': '21/01' }],
    ['Destination : lieu vide et date illisible', 'saveProgramme()', { 'prog-hotel': 'Gîte', 'prog-date-start': 'abc', 'prog-date-end': '21/01' }, { 'prog-ville': 'Indique la ville ou le lieu.', 'prog-date-start': 'Date non reconnue : écris 24/01 ou 24 janv.' }, { 'prog-ville': 'Dinan', 'prog-date-start': '20/01' }],
    ['Gérer l’itinéraire : date vide', 'addManagedDay(1)', {}, { 'managed-new-day-1': 'Indique une date, par exemple 24/01.' }, { 'managed-new-day-1': '18/01' }],
    ['Gérer l’itinéraire : activité vide', `addManagedActivity(1, '17 janv.')`, {}, { [`managed-activity-time-${SUFFIX}`]: 'Indique l’heure, par exemple 14:30.', [`managed-activity-name-${SUFFIX}`]: 'Indique le nom de l’activité.' }, { [`managed-activity-time-${SUFFIX}`]: '14:30', [`managed-activity-name-${SUFFIX}`]: 'Crêperie' }],
    ['Page Itinéraire : date de la journée vidée', `saveEditDay(1, '17 janv.')`, {}, { [`edit-day-date-${SUFFIX}`]: 'Indique une date, par exemple 24/01.' }, { [`edit-day-date-${SUFFIX}`]: '18/01' }],
    ['Page Itinéraire : activité vidée', 'saveEditActivite(1, 11)', { 'edit-act-heure-11': '17:30' }, { 'edit-act-texte-11': 'Indique le nom de l’activité.' }, { 'edit-act-texte-11': 'Remparts' }],
    ['Préparatif sans nom', 'saveChecklist()', {}, { 'check-text': 'Indique le nom du préparatif.' }, { 'check-text': 'Chargeur' }],
    ['Dépense vide', 'saveBudget()', {}, { 'bud-name': 'Indique le nom de la dépense.', 'bud-amount': 'Indique un montant.' }, { 'bud-name': 'Musée', 'bud-amount': '12' }],
    ['Dépense négative', 'saveBudget()', { 'bud-name': 'Musée', 'bud-amount': '-5' }, { 'bud-amount': 'Le montant ne peut pas être négatif.' }, { 'bud-amount': '0' }],
    ['Vol vide', 'saveVol()', {}, { 'vol-date': 'Indique la date du vol.', 'vol-dep': 'Indique le code de l’aéroport de départ, par exemple CDG.', 'vol-arr': 'Indique le code de l’aéroport d’arrivée, par exemple LIS.' }, { 'vol-date': '17/01', 'vol-dep': 'CDG', 'vol-arr': 'LIS' }],
    ['Trajet vide', 'saveTransport()', {}, { 'transport-date': 'Indique la date du trajet.', 'transport-dep-gare': 'Indique le lieu de départ.', 'transport-arr-gare': 'Indique le lieu d’arrivée.' }, { 'transport-date': '17/01', 'transport-dep-gare': 'Rennes', 'transport-arr-gare': 'Dinan' }],
    ['Billet sans nom', 'saveBillet()', {}, { 'billet-nom': 'Indique le lieu ou l’activité.' }, { 'billet-nom': 'Musée' }],
    ['Info sans titre', 'saveInfo()', {}, { 'info-title': 'Indique un titre.' }, { 'info-title': 'Adresse' }]
];

for (const [name, action, values, expected, fix] of FORMS) {
    test(`${name} : message sous le champ, focus, rien d’enregistré ; corrigé, c’est enregistré`, async () => {
        const app = setup(values);
        const before = JSON.stringify(app.appData);
        await app.run(action);
        assert.deepEqual(shownErrors(app), expected);
        assert.equal(app.doc.activeElement.id, Object.keys(expected)[0], 'focus sur le premier champ à corriger');
        assert.equal(JSON.stringify(app.appData), before);
        assert.equal(app.calls.saved, 0);
        assert.deepEqual(app.calls.closed, [], 'la fenêtre reste ouverte');

        Object.entries(fix).forEach(([id, value]) => { app.inputs[id].value = value; app.run(`clearFieldErrorOnEdit(document.getElementById('${id}'))`); });
        assert.deepEqual(shownErrors(app), {}, 'les messages disparaissent dès la correction');
        await app.run(action);
        assert.deepEqual(shownErrors(app), {});
        assert.equal(app.calls.saved, 1);
    });
}

test('Modifier le séjour : une date laissée incomplète ne vide pas les dates enregistrées', () => {
    const app = setup({ 'edit-trip-title': 'Été' });
    app.inputs['edit-trip-start'].validity = { badInput: true };
    app.inputs['edit-trip-end'].validity = { badInput: true };
    app.run('saveTripDates()');
    assert.deepEqual(shownErrors(app), { 'edit-trip-start': 'Complète cette date, ou efface-la.', 'edit-trip-end': 'Complète cette date, ou efface-la.' });
    assert.equal(app.appData.tripStart, '2027-01-17');
    assert.equal(app.calls.saved, 0);
});

test('Modifier le séjour : corriger le départ efface « Le retour est avant le départ. » sous le retour', () => {
    const app = setup({ 'edit-trip-title': 'Été', 'edit-trip-start': '2027-07-05', 'edit-trip-end': '2027-07-01' });
    app.run('saveTripDates()');
    app.inputs['edit-trip-start'].value = '2027-06-30';
    app.run(`clearFieldErrorOnEdit(document.getElementById('edit-trip-start'))`);
    assert.deepEqual(shownErrors(app), {});
});

test('vol rempli par la recherche ou l’e-mail : seuls les messages des champs remplis disparaissent', () => {
    const app = setup();
    app.run('saveVol()');
    app.inputs['vol-dep'].value = 'CDG';
    const invalid = Object.values(app.inputs).filter(input => input.getAttribute('aria-invalid'));
    app.run('clearFilledFieldErrors')({ querySelectorAll: () => invalid });
    assert.deepEqual(Object.keys(shownErrors(app)).sort(), ['vol-arr', 'vol-date']);
    for (const name of ['selectFlightLookupResult', 'parseVolPasteText']) {
        assert.match(slice(`function ${name}(`, '\n}\n'), /clearFilledFieldErrors\(/, name);
    }
});

test('rouvrir une fenêtre repart sans message d’erreur', () => {
    const app = setup();
    app.run('saveInfo()');
    assert.deepEqual(shownErrors(app), { 'info-title': 'Indique un titre.' });
    const modal = app.textField('modal-infos');
    modal.querySelectorAll = () => [app.inputs['info-title']];
    modal.classList = { add() {}, remove() {} };
    app.run('placeUndoToast = () => {}'); // le bandeau « Annuler » a son essai dans tests/fenetre-page-bloquee.test.mjs
    app.run(`openModal('modal-infos')`);
    assert.deepEqual(shownErrors(app), {});
});

test('les champs obligatoires sont signalés dans leur étiquette et par aria-required', () => {
    for (const id of ['edit-trip-title', 'prog-ville', 'prog-hotel', 'prog-date-start', 'prog-date-end', 'check-text', 'bud-name', 'bud-amount', 'vol-date', 'vol-dep', 'vol-arr', 'transport-date', 'transport-dep-gare', 'transport-arr-gare', 'billet-nom', 'info-title']) {
        const field = htmlSource.indexOf(`id="${id}"`);
        assert.match(htmlSource.slice(field, htmlSource.indexOf('>', field)), /aria-required="true"/, id);
        assert.match(htmlSource.slice(htmlSource.lastIndexOf('<label', field), field), /\(obligatoire\)/, id);
    }
    // Formulaires d'activité sans étiquette visible : une phrase au-dessus des champs.
    assert.equal(appSource.match(/Heure et nom obligatoires/g).length, 2);
});
