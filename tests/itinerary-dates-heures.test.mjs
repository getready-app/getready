// T5 (tour complet du 18/12/2026) : dates et heures d'itinéraire illisibles acceptées sans message.
// Avant : journée « abc » ajoutée à Saint-Malo, étape « abc – demain » ou « 25 – 20 janv. » enregistrée sans journée,
// activité à l'heure « demain » rangée après 17:30 et exportée sans heure. Aucun message.
// Attendu : rien n'est enregistré, un message en français sous le champ (aria-invalid, texte relié par
// aria-describedby, role="alert", comme le champ des fenêtres de js/dialogs.js) et le focus sur ce champ.
// Les vraies fonctions de app.js sont découpées par leur texte et tournent dans vm, avec un faux DOM minimal
// et une horloge figée au 18/12/2026 (jour du tour complet).
import assert from 'node:assert/strict';
import { readFile } from './aides/lire-site.mjs';
import test from 'node:test';
import vm from 'node:vm';

const appSource = await readFile(new URL('../js/app.js', import.meta.url), 'utf8');
const epureCss = await readFile(new URL('../css/epure.css', import.meta.url), 'utf8');
const epureForceCss = await readFile(new URL('../css/epure-force.css', import.meta.url), 'utf8');

function slice(startMarker, endMarker) {
    const start = appSource.indexOf(startMarker);
    const end = appSource.indexOf(endMarker, start + startMarker.length);
    assert.ok(start >= 0 && end > start, `${startMarker} introuvable dans app.js`);
    return appSource.slice(start, end);
}

// Lecture des dates et des heures, synchronisation des champs « Choisir » (et, après la correction,
// le message sous le champ) : tout ce qui se trouve entre stripAccents et timeSortKey.
const pickerHelpers = slice('function stripAccents(', '\nfunction timeSortKey(');
const itinerarySource = [
    slice('function addManagedDay(', '\nfunction editManagedDay('),
    slice('function addManagedActivity(', '\nfunction editManagedActivity('),
    slice('function addDayToDestination(', '\nfunction deleteDay('),
    slice('function saveEditDay(', '\nfunction deleteDayActivite('),
    slice('function saveEditActivite(', '\n// « 25 déc. » → « Jeudi 25 décembre »'),
    slice('function itineraryDatesBetween(', '\nfunction initializeApp(')
].join('\n');

const DATE_ERROR = 'Date non reconnue : écris 24/01 ou 24 janv.';
const TIME_ERROR = 'Heure non reconnue : écris 14:30';
const RANGE_ERROR = 'La fin est avant le début.';

// « Aujourd'hui » = vendredi 18 déc. 2026 à 10 h.
function fixedClock(year = 2026, monthIndex = 11, day = 18) {
    const now = new Date(year, monthIndex, day, 10, 0).getTime();
    return class extends Date {
        constructor(...args) { if (args.length) super(...args); else super(now); }
        static now() { return now; }
    };
}

// Faux DOM : juste ce que les fonctions utilisent (getElementById, createElement, closest, after, remove,
// attributs, dataset, focus). Un champ de date ou d'heure est rangé, comme dans l'appli, dans un
// .picker-pair avec son sélecteur « Choisir ».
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

// Séjour « Road trip en Bretagne (fictif) » des données fictives, du 17 au 23 janv. 2027.
function bretagne() {
    return {
        tripTitle: 'Road trip en Bretagne (fictif)', tripStart: '2027-01-17', tripEnd: '2027-01-23',
        programme: [{
            id: 3101, ville: 'Saint-Malo', hotel: 'Chambre d’hôtes fictive', dateStart: '17 janv.', dateEnd: '19 janv.', maps: '',
            jours: ['17 janv.', '18 janv.', '19 janv.'],
            activites: [{ id: 31011, date: '17 janv.', heure: '17:30', texte: 'Tour des remparts', lien: '' }]
        }]
    };
}

function setup(appData = bretagne()) {
    const dom = makeDom();
    const calls = { saved: 0, closed: [], messages: [] };
    const context = {
        appData, newItemId: () => 1, Date: fixedClock(), Intl, document: dom.doc,
        requireEditor: () => true,
        safeId: value => String(value).replace(/[^a-zA-Z0-9]/g, '_'),
        saveToLocalStorage() { calls.saved += 1; },
        renderProgramme() {}, renderItineraryEditor() {}, renderDestinationDayBar() {}, renderDashboardSummary() {}, buildChecklistSelector() {},
        focusSelectedItineraryDay() {},
        bestItineraryDay: prog => (prog.jours || [])[0] || '',
        closeModal(id) { calls.closed.push(id); },
        showMessage(options) { calls.messages.push(options.title); }
    };
    vm.createContext(context);
    vm.runInContext(`let selectedItineraryProgrammeId = null; let editingDay = null; let editingActivite = null;
        const selectedItineraryDayByProgramme = {};\n${pickerHelpers}\n${itinerarySource}`, context);
    const run = code => vm.runInContext(code, context);
    return { ...dom, appData, calls, run };
}

// Ce que voit et entend la personne pour un champ : bordure rouge (aria-invalid), message lu (role=alert),
// relié au champ (aria-describedby), placé juste sous la paire champ + « Choisir ».
function fieldState(dom, input) {
    const describedBy = input.getAttribute('aria-describedby');
    const message = describedBy ? dom.doc.getElementById(describedBy) : null;
    return {
        invalid: input.getAttribute('aria-invalid'),
        message: message?.textContent ?? null,
        role: message?.getAttribute('role') ?? null,
        tag: message?.tagName ?? null,
        underField: message ? (input.closest('.picker-pair') || input).nextSibling === message : null,
        focused: dom.doc.activeElement === input
    };
}

const noError = { invalid: null, message: null, role: null, tag: null, underField: null };
const withoutFocus = ({ focused, ...state }) => state;

test('« Ajouter une date » (Gérer l’itinéraire) refuse « abc » avec un message sous le champ ; « 20/01 » est enregistré comme avant', () => {
    const app = setup();
    const input = app.pickerField('managed-new-day-3101', 'abc');
    app.run('addManagedDay(3101)');
    assert.deepEqual(Array.from(app.appData.programme[0].jours), ['17 janv.', '18 janv.', '19 janv.'], 'aucune journée « abc »');
    assert.equal(app.calls.saved, 0);
    assert.deepEqual(fieldState(app, input), { invalid: 'true', message: DATE_ERROR, role: 'alert', tag: 'DIV', underField: true, focused: true });

    // Dès qu'on corrige le champ, le message disparaît.
    input.value = '20/0';
    app.run(`syncDateText(document.getElementById('managed-new-day-3101'))`);
    assert.deepEqual(withoutFocus(fieldState(app, input)), noError);
    assert.equal(app.doc.getElementById('managed-new-day-3101-error'), null);

    input.value = '20/01';
    app.run('addManagedDay(3101)');
    assert.deepEqual(Array.from(app.appData.programme[0].jours), ['17 janv.', '18 janv.', '19 janv.', '20 janv.'], 'format enregistré inchangé');
    assert.equal(app.calls.saved, 1);
    assert.deepEqual(withoutFocus(fieldState(app, input)), noError);
});

test('« Ajouter une destination » : « abc – demain » refusé, un message sous chaque date, focus sur la première', () => {
    const app = setup();
    app.textField('prog-edit-id', '');
    app.textField('prog-ville', 'Dinan');
    app.textField('prog-hotel', 'Gîte fictif');
    app.textField('prog-maps', '');
    const start = app.pickerField('prog-date-start', 'abc');
    const end = app.pickerField('prog-date-end', 'demain');
    app.run('saveProgramme()');
    assert.equal(app.appData.programme.length, 1, 'aucune étape ajoutée');
    assert.equal(app.calls.saved, 0);
    assert.deepEqual(app.calls.closed, [], 'la fenêtre reste ouverte');
    assert.deepEqual(fieldState(app, start), { invalid: 'true', message: DATE_ERROR, role: 'alert', tag: 'DIV', underField: true, focused: true });
    assert.deepEqual(fieldState(app, end), { invalid: 'true', message: DATE_ERROR, role: 'alert', tag: 'DIV', underField: true, focused: false });
});

test('« Ajouter une destination » : une fin avant le début (« 25 – 20 janv. ») est refusée, message sous la date de fin', () => {
    for (const [first, last] of [['25/01', '20/01'], ['25 janv.', '20 janv.'], ['25/01/2027', '20/01/2027']]) {
        const app = setup();
        app.textField('prog-edit-id', '');
        app.textField('prog-ville', 'Dinan');
        app.textField('prog-hotel', 'Gîte fictif');
        app.textField('prog-maps', '');
        const start = app.pickerField('prog-date-start', first);
        const end = app.pickerField('prog-date-end', last);
        app.run('saveProgramme()');
        assert.equal(app.appData.programme.length, 1, `${first} – ${last} : aucune étape ajoutée`);
        assert.deepEqual(withoutFocus(fieldState(app, start)), noError, `${first} est une date lisible`);
        assert.deepEqual(fieldState(app, end), { invalid: 'true', message: RANGE_ERROR, role: 'alert', tag: 'DIV', underField: true, focused: true });
    }
});

test('« Ajouter une destination » : des dates lisibles sont enregistrées comme avant, Nouvel An compris', () => {
    for (const [first, last, jours] of [
        ['20/01', '22/01', ['20 janv.', '21 janv.', '22 janv.']],
        ['30 déc.', '2 janv.', ['30 déc.', '31 déc.', '1 janv.', '2 janv.']]
    ]) {
        const app = setup();
        app.textField('prog-edit-id', '');
        app.textField('prog-ville', 'Dinan');
        app.textField('prog-hotel', 'Gîte fictif');
        app.textField('prog-maps', '');
        app.pickerField('prog-date-start', first);
        app.pickerField('prog-date-end', last);
        app.run('saveProgramme()');
        const added = app.appData.programme[1];
        assert.ok(added, `${first} – ${last} : étape ajoutée`);
        assert.equal(added.dateStart, jours[0]);
        assert.equal(added.dateEnd, jours[jours.length - 1]);
        assert.deepEqual(Array.from(added.jours), jours);
        assert.deepEqual(app.calls.closed, ['modal-programme']);
    }
});

test('séjour sans dates (T7) : « 15 – 20 nov. » et « 30 déc. – 2 janv. » restent acceptés, « 25 – 20 janv. » est refusé', () => {
    for (const [first, last, accepted] of [['15 nov.', '20 nov.', true], ['30 déc.', '2 janv.', true], ['25 janv.', '20 janv.', false]]) {
        const app = setup({ tripTitle: 'Idées pour l’été (fictif)', tripStart: '', tripEnd: '', programme: [] });
        app.textField('prog-edit-id', '');
        app.textField('prog-ville', 'Lisbonne (fictif)');
        app.textField('prog-hotel', 'Hôtel fictif');
        app.textField('prog-maps', '');
        app.pickerField('prog-date-start', first);
        const end = app.pickerField('prog-date-end', last);
        app.run('saveProgramme()');
        assert.equal(app.appData.programme.length, accepted ? 1 : 0, `${first} – ${last}`);
        assert.equal(end.getAttribute('aria-invalid'), accepted ? null : 'true', `${first} – ${last}`);
    }
});

// Reprise après relecture (donnees-R2) : dans un séjour sans dates, le 29/02/2028 choisi dans le sélecteur devenait
// « 29 févr. », relu comme illisible, et refusé avec « Date non reconnue ».
test('séjour sans dates : le 29/02/2028 choisi dans le sélecteur est accepté par « Ajouter une date » (vu le 18/12/2026)', () => {
    const app = setup({ tripTitle: 'Idées pour l’été (fictif)', tripStart: '', tripEnd: '', programme: [{ id: 3401, ville: 'Lisbonne (fictif)', hotel: 'Hôtel fictif', dateStart: '', dateEnd: '', maps: '', jours: [], activites: [] }] });
    const input = app.pickerField('managed-new-day-3401', '');
    const picker = app.doc.getElementById('managed-new-day-3401-picker');
    picker.value = '2028-02-29';
    app.run(`syncDatePicker(document.getElementById('managed-new-day-3401-picker'))`);
    assert.equal(input.value, '29 févr.');
    app.run('addManagedDay(3401)');
    assert.deepEqual(withoutFocus(fieldState(app, input)), noError, 'pas de « Date non reconnue »');
    assert.deepEqual(Array.from(app.appData.programme[0].jours), ['29 févr.'], 'format enregistré inchangé');
    assert.equal(app.calls.saved, 1);
    // Tapé à la main : « 29/02 » aussi.
    input.value = '29/02';
    app.appData.programme[0].jours = [];
    app.run('addManagedDay(3401)');
    assert.deepEqual(Array.from(app.appData.programme[0].jours), ['29 févr.']);
});

// Reprise après relecture (interface-R3) : « La fin est avant le début. » restait sous la date de fin (avec
// aria-invalid) quand on corrigeait la date de début, souvent la vraie erreur.
test('« La fin est avant le début » disparaît aussi quand on corrige la date de début (champ ou sélecteur)', () => {
    for (const how of ['texte', 'sélecteur']) {
        const app = setup();
        app.textField('prog-edit-id', '');
        app.textField('prog-ville', 'Dinan (essai)');
        app.textField('prog-hotel', 'Gîte fictif');
        app.textField('prog-maps', '');
        const start = app.pickerField('prog-date-start', '25/01');
        const end = app.pickerField('prog-date-end', '20/01');
        app.run('saveProgramme()');
        assert.equal(fieldState(app, end).message, RANGE_ERROR, how);
        if (how === 'texte') {
            start.value = '19/01';
            app.run(`syncDateText(document.getElementById('prog-date-start'))`);
        } else {
            app.doc.getElementById('prog-date-start-picker').value = '2027-01-19';
            app.run(`syncDatePicker(document.getElementById('prog-date-start-picker'))`);
        }
        assert.deepEqual(withoutFocus(fieldState(app, end)), noError, `${how} : plus d’erreur affichée sur la date de fin`);
        assert.deepEqual(withoutFocus(fieldState(app, start)), noError, how);
        app.run('saveProgramme()');
        assert.equal(app.appData.programme.length, 2, `${how} : l’étape 19 – 20 janv. est enregistrée`);
    }

    // Une date de fin illisible reste signalée : corriger le début n'y change rien.
    const app = setup();
    app.textField('prog-edit-id', '');
    app.textField('prog-ville', 'Dinan (essai)');
    app.textField('prog-hotel', 'Gîte fictif');
    app.textField('prog-maps', '');
    const start = app.pickerField('prog-date-start', '25/01');
    const end = app.pickerField('prog-date-end', 'abc');
    app.run('saveProgramme()');
    start.value = '19/01';
    app.run(`syncDateText(document.getElementById('prog-date-start'))`);
    assert.equal(fieldState(app, end).message, DATE_ERROR);
    assert.equal(end.getAttribute('aria-invalid'), 'true');
});

test('modifier une étape : date illisible ou fin avant le début refusées ; l’étape garde ses dates', () => {
    for (const [first, last, field, message] of [['17 janv.', 'abc', 'end', DATE_ERROR], ['25/01', '19 janv.', 'end', RANGE_ERROR], ['demain', '19 janv.', 'start', DATE_ERROR]]) {
        const app = setup();
        app.textField('prog-edit-id', '3101');
        app.textField('prog-ville', 'Saint-Malo');
        app.textField('prog-hotel', 'Autre hôtel');
        app.textField('prog-maps', '');
        const inputs = { start: app.pickerField('prog-date-start', first), end: app.pickerField('prog-date-end', last) };
        app.run('saveProgramme()');
        const step = app.appData.programme[0];
        assert.deepEqual([step.hotel, step.dateStart, step.dateEnd], ['Chambre d’hôtes fictive', '17 janv.', '19 janv.'], `${first} – ${last}`);
        assert.equal(app.calls.saved, 0);
        assert.deepEqual(fieldState(app, inputs[field]), { invalid: 'true', message, role: 'alert', tag: 'DIV', underField: true, focused: true });
    }
});

test('modifier une étape enregistrée avec d’anciennes dates illisibles : on peut changer l’hébergement, les dates restent telles quelles', () => {
    const appData = bretagne();
    Object.assign(appData.programme[0], { dateStart: 'abc', dateEnd: 'demain' });
    const app = setup(appData);
    app.textField('prog-edit-id', '3101');
    app.textField('prog-ville', 'Saint-Malo');
    app.textField('prog-hotel', 'Autre hôtel');
    app.textField('prog-maps', '');
    const start = app.pickerField('prog-date-start', 'abc');
    app.pickerField('prog-date-end', 'demain');
    app.run('saveProgramme()');
    const step = app.appData.programme[0];
    assert.deepEqual([step.hotel, step.dateStart, step.dateEnd], ['Autre hôtel', 'abc', 'demain']);
    assert.deepEqual(Array.from(step.jours), ['17 janv.', '18 janv.', '19 janv.']);
    assert.equal(app.calls.saved, 1);
    assert.deepEqual(withoutFocus(fieldState(app, start)), noError);
});

test('ajouter une activité à l’heure « demain » est refusé ; « 14:30 », « 14h30 » et « 9h » sont acceptés, enregistrés tels quels', () => {
    const app = setup();
    const suffix = '3101_17_janv_';
    const time = app.pickerField(`managed-activity-time-${suffix}`, 'demain', 'time');
    const name = app.textField(`managed-activity-name-${suffix}`, 'Crêperie');
    app.textField(`managed-activity-link-${suffix}`, '');
    app.run(`addManagedActivity(3101, '17 janv.')`);
    assert.equal(app.appData.programme[0].activites.length, 1, 'aucune activité ajoutée');
    assert.equal(app.calls.saved, 0);
    assert.deepEqual(fieldState(app, time), { invalid: 'true', message: TIME_ERROR, role: 'alert', tag: 'DIV', underField: true, focused: true });

    for (const heure of ['14:30', '14h30', '9h']) {
        time.value = heure;
        name.value = `Crêperie ${heure}`;
        app.run(`addManagedActivity(3101, '17 janv.')`);
        assert.equal(app.appData.programme[0].activites.at(-1).heure, heure);
        assert.deepEqual(withoutFocus(fieldState(app, time)), noError);
    }
    assert.equal(app.appData.programme[0].activites.length, 4);
});

test('modifier une activité : l’heure « demain » est refusée ; une ancienne heure illisible non modifiée est gardée', () => {
    const app = setup();
    const time = app.pickerField('edit-act-heure-31011', 'demain', 'time');
    const name = app.textField('edit-act-texte-31011', 'Tour des remparts');
    app.textField('edit-act-lien-31011', '');
    app.run(`editingActivite = 31011; saveEditActivite(3101, 31011)`);
    assert.equal(app.appData.programme[0].activites[0].heure, '17:30');
    assert.equal(app.calls.saved, 0);
    assert.equal(app.run('editingActivite'), 31011, 'le formulaire reste ouvert');
    assert.deepEqual(fieldState(app, time), { invalid: 'true', message: TIME_ERROR, role: 'alert', tag: 'DIV', underField: true, focused: true });

    // Ancienne donnée : « Matin » (illisible) déjà enregistrée. On renomme l'activité sans toucher à l'heure.
    app.appData.programme[0].activites[0].heure = 'Matin';
    time.value = 'Matin';
    name.value = 'Tour des remparts au lever du soleil';
    app.run('saveEditActivite(3101, 31011)');
    assert.deepEqual([app.appData.programme[0].activites[0].heure, app.appData.programme[0].activites[0].texte], ['Matin', 'Tour des remparts au lever du soleil']);
    assert.equal(app.calls.saved, 1);
    assert.deepEqual(withoutFocus(fieldState(app, time)), noError);
});

test('modifier une journée : « abc » est refusé ; une ancienne journée illisible non modifiée ne bloque pas', () => {
    const app = setup();
    const input = app.pickerField('edit-day-date-3101_18_janv_', 'abc');
    app.run(`editingDay = '3101|18 janv.'; saveEditDay(3101, '18 janv.')`);
    assert.deepEqual(Array.from(app.appData.programme[0].jours), ['17 janv.', '18 janv.', '19 janv.']);
    assert.equal(app.calls.saved, 0);
    assert.equal(app.run('editingDay'), '3101|18 janv.', 'le formulaire reste ouvert');
    assert.deepEqual(fieldState(app, input), { invalid: 'true', message: DATE_ERROR, role: 'alert', tag: 'DIV', underField: true, focused: true });

    const appData = bretagne();
    appData.programme[0].jours.push('abc');
    const old = setup(appData);
    const oldInput = old.pickerField('edit-day-date-3101_abc', 'abc');
    old.run(`editingDay = '3101|abc'; saveEditDay(3101, 'abc')`);
    assert.equal(old.run('editingDay'), null, 'Enregistrer ferme le formulaire');
    assert.deepEqual(Array.from(old.appData.programme[0].jours), ['17 janv.', '18 janv.', '19 janv.', 'abc']);
    assert.deepEqual(withoutFocus(fieldState(old, oldInput)), noError);
});

test('les anciens formulaires de la page (ajout de journée et d’activité) refusent aussi « abc » et « demain »', () => {
    const app = setup();
    const day = app.pickerField('new-day-date-3101', 'abc');
    app.run('addDayToDestination(3101)');
    assert.equal(app.appData.programme[0].jours.length, 3);
    assert.deepEqual(withoutFocus(fieldState(app, day)), { invalid: 'true', message: DATE_ERROR, role: 'alert', tag: 'DIV', underField: true });

    const time = app.pickerField('inline-act-heure-3101_17_janv_', 'demain', 'time');
    app.textField('inline-act-texte-3101_17_janv_', 'Crêperie');
    app.textField('inline-act-lien-3101_17_janv_', '');
    app.run(`addInlineDayActivite(3101, '17 janv.')`);
    assert.equal(app.appData.programme[0].activites.length, 1);
    assert.deepEqual(withoutFocus(fieldState(app, time)), { invalid: 'true', message: TIME_ERROR, role: 'alert', tag: 'DIV', underField: true });
    assert.equal(app.calls.saved, 0);
});

test('une heure se lit « 14:30 », « 14h30 », « 9h » ou « 9 h 30 » ; « demain », « 25:00 » ou « 14:3 » ne sont pas des heures', () => {
    const { run } = setup();
    const read = value => run(`timeToPickerValue(${JSON.stringify(value)})`);
    assert.deepEqual(['14:30', '14h30', '9h', '9 h 30', '09:15', '0h', '23h59'].map(read), ['14:30', '14:30', '09:00', '09:30', '09:15', '00:00', '23:59']);
    assert.deepEqual(['demain', '25:00', '14:3', '14h300', 'abc', '', 'h30', '12:60'].map(read), ['', '', '', '', '', '', '', '']);
});

test('le message d’erreur a son style dans epure.css (couleur « danger », lisible en mode sombre)', () => {
    const rule = epureCss.match(/\.field-error\s*\{([^}]*)\}/);
    assert.ok(rule, 'règle .field-error dans css/epure.css');
    assert.match(rule[1], /color:\s*var\(--ep-danger\)/);
    // En mode sombre, l'ancien CSS (couche legacy) impose la bordure de tous les champs avec !important :
    // seule la couche epure-force peut remettre le rouge sur les champs de la page Itinéraire.
    assert.match(epureForceCss, /\n:is\(input, select, textarea\)\[aria-invalid="true"\] \{ border-color: var\(--ep-danger\) !important; \}/);
});
