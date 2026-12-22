// T6 (tour complet du 18/12/2026) : changer les dates d'une étape ou du séjour ne déplaçait pas les journées
// ni les activités, et ne prévenait pas.
// Avant : Bretagne > Rennes (22 – 23 janv.) passée au 28 – 29 janv. : la carte disait « 28 – 29 janv. » mais les
// journées restaient le 22 et le 23. Séjour passé au 5 – 8 févr. : aucun message, journées en janvier.
// Attendu, sans jamais rien perdre :
// a) étape qui a déjà des journées : même durée → question « Décaler aussi… ? » (Décaler / Garder les journées) ;
//    autre durée → on garde les journées, on ajoute les nouvelles, et on prévient pour celles qui tombent dehors ;
// b) séjour : on signale les journées hors des nouvelles dates (message + repère dans l'itinéraire), sans rien déplacer.
// Les vraies fonctions de app.js sont découpées par leur texte et tournent dans vm, avec une horloge figée au
// 18/12/2026 (jour du tour complet) et un faux DOM minimal.
import assert from 'node:assert/strict';
import { readFile } from './aides/lire-site.mjs';
import test from 'node:test';
import vm from 'node:vm';
import { endAfterStart, followTripDates } from '../js/dates-itineraire.js';

const appSource = await readFile(new URL('../js/app.js', import.meta.url), 'utf8');
const epureCss = await readFile(new URL('../css/epure.css', import.meta.url), 'utf8');
const epureForceCss = await readFile(new URL('../css/epure-force.css', import.meta.url), 'utf8');

function slice(startMarker, endMarker) {
    const start = appSource.indexOf(startMarker);
    const end = appSource.indexOf(endMarker, start + startMarker.length);
    assert.ok(start >= 0 && end > start, `${startMarker} introuvable dans app.js`);
    return appSource.slice(start, end);
}

const source = [
    slice('function esc(', '\n// N\'autorise que les liens http(s)'),
    // Lecture des dates et des heures, message sous un champ (T5).
    slice('function stripAccents(', '\nfunction timeSortKey('),
    // Étapes : journées entre deux dates, enregistrement de l'étape (et ce qui l'entoure).
    slice('function itineraryDatesBetween(', '\nfunction initializeApp('),
    // Séjour : « Modifier le séjour » et calendrier de l'accueil.
    slice('function timeSortKey(', '\nfunction isSameDay('),
    slice('let pendingTravelBackground', '\nfunction setTravelBackground('),
    slice('function savePendingTravelBackground(', '\nfunction '),
    slice('function saveTripDates(', '\nfunction closeModal('),
    slice('function shortCalendarLabel(', '\nfunction cancelCalendarPick('),
    // Affichage de l'itinéraire : journées d'une étape, et fenêtre « Gérer l'itinéraire ».
    slice('function sortedItineraryDays(', '\nfunction focusInitialItineraryDay('),
    slice('function pluralActivities(', '\nfunction openAddProgrammeFromEditor('),
    slice('function itineraryFullDate(', '\nfunction renderProgramme('),
    slice('function actionAttrs(', '\nfunction handleBudgetPersonEnter(')
].join('\n');

// « Aujourd'hui » = vendredi 18 déc. 2026 à 10 h.
function fixedClock(year = 2026, monthIndex = 11, day = 18) {
    const now = new Date(year, monthIndex, day, 10, 0).getTime();
    return class extends Date {
        constructor(...args) { if (args.length) super(...args); else super(now); }
        static now() { return now; }
    };
}

// Séjour « Road trip en Bretagne (fictif) » des données fictives vu le 18/12/2026 (du 17 au 23 janv. 2027),
// avec une 3e activité à Rennes : 2 journées et 3 activités, comme dans l'exemple attendu.
function bretagne() {
    return {
        tripTitle: 'Road trip en Bretagne (fictif)', tripStart: '2027-01-17', tripEnd: '2027-01-23', tripType: 'Road trip', tripGroup: 'Amis',
        programme: [
            {
                id: 3101, ville: 'Saint-Malo', hotel: 'Chambre d’hôtes fictive', dateStart: '17 janv.', dateEnd: '19 janv.', maps: '',
                jours: ['17 janv.', '18 janv.', '19 janv.'],
                activites: [
                    { id: 31011, date: '17 janv.', heure: '17:30', texte: 'Tour des remparts', lien: '' },
                    { id: 31012, date: '18 janv.', heure: '10:00', texte: 'Marée basse : le Grand Bé', lien: '' },
                    { id: 31013, date: '19 janv.', heure: '09:30', texte: 'Route vers Cancale', lien: '' }
                ]
            },
            {
                id: 3102, ville: 'Quimper', hotel: 'Hôtel fictif', dateStart: '20 janv.', dateEnd: '21 janv.', maps: '',
                jours: ['20 janv.', '21 janv.'],
                activites: [
                    { id: 31021, date: '20 janv.', heure: '11:00', texte: 'Cathédrale Saint-Corentin', lien: '' },
                    { id: 31022, date: '21 janv.', heure: '10:00', texte: 'Pointe du Raz', lien: '' }
                ]
            },
            {
                id: 3103, ville: 'Rennes', hotel: 'Près de la gare', dateStart: '22 janv.', dateEnd: '23 janv.', maps: '',
                jours: ['22 janv.', '23 janv.'],
                activites: [
                    { id: 31031, date: '22 janv.', heure: '18:00', texte: 'Place des Lices', lien: '' },
                    { id: 31032, date: '23 janv.', heure: '11:00', texte: 'Rendre la voiture', lien: '' },
                    { id: 31033, date: '23 janv.', heure: '08:30', texte: 'Marché des Lices', lien: '' }
                ]
            }
        ]
    };
}

// Faux champ : ce qu'utilisent les vérifications de T5 (pas d'erreur attendue dans ces tests).
function field(id, value = '') {
    return {
        id, value, attributes: new Map(),
        getAttribute(name) { return this.attributes.has(name) ? this.attributes.get(name) : null; },
        setAttribute(name, val) { this.attributes.set(name, String(val)); },
        removeAttribute(name) { this.attributes.delete(name); },
        closest: () => null, after() {}, focus() {}
    };
}

function setup(appData = bretagne(), { answer = true, duringQuestion = null } = {}) {
    const elements = new Map();
    const calls = { saved: 0, closed: [], questions: [], messages: [], toasts: [], undo: null, renders: 0 };
    const context = {
        appData, Date: fixedClock(), Intl, console, endAfterStart, followTripDates,
        document: {
            getElementById: id => elements.get(id) || null,
            createElement: () => field('')
        },
        window: { setTimeout: fn => fn() },
        requestAnimationFrame() {},
        shouldReduceMotion: () => true,
        requireEditor: () => true,
        safeId: value => String(value).replace(/[^a-zA-Z0-9]/g, '_'),
        saveToLocalStorage() { calls.saved += 1; },
        renderProgramme() { calls.renders += 1; },
        renderItineraryEditor() {}, renderDashboardSummary() {}, buildChecklistSelector() {}, updateCountdown() {}, renderDashboardMiniCalendar() {},
        mapsOpenLink: () => '', commentBadgeHtml: () => '', buildDayDirectionsUrl: () => '', extractLatLng: () => null, parsePosition: () => null, timeToPickerValue: () => '', dayAlerts: () => ({ between: [], busy: '', hasAlert: false }),
        closeModal(id) { calls.closed.push(id); },
        async askConfirm(options) {
            calls.questions.push(options);
            if (duringQuestion) duringQuestion(context);
            return answer;
        },
        showMessage(options) { calls.messages.push(options); return Promise.resolve(); },
        showUndoToast(message, undo, keys) { calls.toasts.push(message); calls.undo = undo; calls.toastKeys = keys; }
    };
    vm.createContext(context);
    vm.runInContext(`let selectedItineraryProgrammeId = null; let editingDay = null; let editingActivite = null; let calendarPendingStart = null;
        const selectedItineraryDayByProgramme = {}; const selectedItineraryRouteModeByDay = {};
        ${source}`, context);
    const run = code => vm.runInContext(code, context);
    const add = (id, value) => { const element = field(id, value); elements.set(id, element); return element; };
    const container = id => { const element = { id, innerHTML: '', querySelector: () => null, querySelectorAll: () => [] }; elements.set(id, element); return element; };
    return { context, calls, run, add, container, get appData() { return context.appData; } };
}

// Fenêtre « Modifier la destination » remplie pour une étape, puis « Enregistrer ».
async function editStep(app, id, start, end) {
    const step = app.appData.programme.find(item => item.id === id);
    app.add('prog-edit-id', String(id));
    app.add('prog-ville', step.ville);
    app.add('prog-hotel', step.hotel);
    app.add('prog-maps', step.maps || '');
    app.add('prog-date-start', start);
    app.add('prog-date-end', end);
    await app.run('saveProgramme()');
    return app.appData.programme.find(item => item.id === id);
}

const copy = value => JSON.parse(JSON.stringify(value));
const activityDates = step => Object.fromEntries(step.activites.map(activity => [activity.id, activity.date]));
// Rien n'est perdu : mêmes activités (id, heure, texte, lien), seule la date peut changer.
function sameActivities(after, before) {
    const strip = list => list.map(({ date, ...rest }) => rest).sort((a, b) => a.id - b.id);
    assert.deepEqual(strip(copy(after)), strip(copy(before)));
}

test('étape, même durée : « Décaler aussi les 2 journées et leurs 3 activités ? » ; « Décaler » déplace journées et activités de 6 jours', async () => {
    const app = setup(bretagne(), { answer: true });
    const before = copy(app.appData.programme[2]);
    const rennes = await editStep(app, 3103, '28/01', '29/01');

    assert.equal(app.calls.questions.length, 1, 'une question est posée');
    const question = app.calls.questions[0];
    assert.equal(question.title, 'Décaler aussi les 2 journées et leurs 3 activités ?');
    assert.equal(question.confirmLabel, 'Décaler');
    assert.equal(question.cancelLabel, 'Garder les journées');
    assert.ok(!question.danger, 'rien n’est effacé : pas de bouton rouge');
    assert.equal(question.message, 'Rennes passe au 28 – 29 janv. Décaler : tout passe 6 jours plus tard. Garder les journées : elles restent à leur date, et les journées qui manquent sont ajoutées. Rien n’est supprimé.');

    assert.deepEqual([rennes.dateStart, rennes.dateEnd], ['28 janv.', '29 janv.'], 'format enregistré inchangé');
    assert.deepEqual(Array.from(rennes.jours), ['28 janv.', '29 janv.']);
    assert.deepEqual(activityDates(rennes), { 31031: '28 janv.', 31032: '29 janv.', 31033: '29 janv.' });
    sameActivities(rennes.activites, before.activites);
    assert.equal(app.calls.saved, 1);
    assert.deepEqual(app.calls.closed, ['modal-programme']);
    assert.deepEqual(app.calls.messages, [], 'pas d’autre message');
    // Les autres étapes ne bougent pas.
    assert.deepEqual(copy(app.appData.programme.slice(0, 2)), copy(bretagne().programme.slice(0, 2)));
});

test('étape, même durée : « Garder les journées » ne déplace rien et ajoute les journées des nouvelles dates', async () => {
    const app = setup(bretagne(), { answer: false });
    const before = copy(app.appData.programme[2]);
    const rennes = await editStep(app, 3103, '28 janv.', '29 janv.');

    assert.equal(app.calls.questions.length, 1);
    assert.deepEqual([rennes.dateStart, rennes.dateEnd], ['28 janv.', '29 janv.']);
    assert.deepEqual(Array.from(rennes.jours), ['22 janv.', '23 janv.', '28 janv.', '29 janv.']);
    assert.deepEqual(copy(rennes.activites), before.activites, 'activités intactes, à leur date');
    assert.equal(app.calls.saved, 1);
    assert.deepEqual(app.calls.closed, ['modal-programme']);
    assert.deepEqual(app.calls.messages, [], 'la question a déjà tout expliqué');
});

test('étape, autre durée : rien n’est supprimé, et un message dit ce qui est hors des nouvelles dates', async () => {
    // Rennes réduite au 22 janv. : le 23 (2 activités) tombe dehors.
    let app = setup();
    let before = copy(app.appData.programme[2]);
    let rennes = await editStep(app, 3103, '22/01', '22/01');
    assert.equal(app.calls.questions.length, 0, 'pas de question : la durée change');
    assert.deepEqual(Array.from(rennes.jours), ['22 janv.', '23 janv.'], 'le 23 janv. est gardé');
    assert.deepEqual(copy(rennes.activites), before.activites);
    assert.deepEqual([rennes.dateStart, rennes.dateEnd], ['22 janv.', '22 janv.']);
    assert.equal(app.calls.messages.length, 1);
    assert.equal(app.calls.messages[0].title, 'Journées hors des nouvelles dates');
    assert.equal(app.calls.messages[0].message, '1 journée et 2 activités sont hors des nouvelles dates : elles sont gardées, tu peux les déplacer ou les supprimer. Elles sont signalées dans l’itinéraire.');
    assert.deepEqual(app.calls.closed, ['modal-programme']);

    // Rennes passée au 23 – 25 janv. : on garde le 22 (1 activité) et le 23, on ajoute le 24 et le 25.
    app = setup();
    before = copy(app.appData.programme[2]);
    rennes = await editStep(app, 3103, '23 janv.', '25 janv.');
    assert.equal(app.calls.questions.length, 0);
    assert.deepEqual(Array.from(rennes.jours), ['22 janv.', '23 janv.', '24 janv.', '25 janv.']);
    assert.deepEqual(copy(rennes.activites), before.activites);
    assert.equal(app.calls.messages[0].message, '1 journée et 1 activité sont hors des nouvelles dates : elles sont gardées, tu peux les déplacer ou les supprimer. Elles sont signalées dans l’itinéraire.');

    // Une journée sans activité : accord au singulier.
    app = setup();
    app.appData.programme[2].activites = app.appData.programme[2].activites.filter(activity => activity.date !== '23 janv.');
    await editStep(app, 3103, '22/01', '22/01');
    assert.equal(app.calls.messages[0].message, '1 journée est hors des nouvelles dates : elle est gardée, tu peux la déplacer ou la supprimer. Elle est signalée dans l’itinéraire.');
});

test('étape prolongée : les nouvelles journées sont ajoutées, sans question ni message ; une journée supprimée ne revient pas', async () => {
    let app = setup();
    let rennes = await editStep(app, 3103, '22 janv.', '24 janv.');
    assert.deepEqual(Array.from(rennes.jours), ['22 janv.', '23 janv.', '24 janv.']);
    assert.deepEqual([app.calls.questions.length, app.calls.messages.length], [0, 0]);
    assert.equal(rennes.activites.length, 3);

    // La personne avait supprimé le 23 janv. : prolonger l'étape au 24 n'ajoute que le 24.
    const data = bretagne();
    data.programme[2].jours = ['22 janv.'];
    data.programme[2].activites = data.programme[2].activites.filter(activity => activity.date === '22 janv.');
    app = setup(data);
    rennes = await editStep(app, 3103, '22 janv.', '24 janv.');
    assert.deepEqual(Array.from(rennes.jours), ['22 janv.', '24 janv.']);
});

test('étape : dates inchangées (seul l’hébergement change) ou étape sans journée : comme avant', async () => {
    const app = setup();
    app.add('prog-edit-id', '3103');
    app.add('prog-ville', 'Rennes');
    app.add('prog-hotel', 'Autre hôtel');
    app.add('prog-maps', '');
    app.add('prog-date-start', '22 janv.');
    app.add('prog-date-end', '23 janv.');
    await app.run('saveProgramme()');
    const rennes = app.appData.programme[2];
    assert.equal(rennes.hotel, 'Autre hôtel');
    assert.deepEqual(copy(rennes.jours), ['22 janv.', '23 janv.']);
    assert.deepEqual(copy(rennes.activites), bretagne().programme[2].activites);
    assert.deepEqual([app.calls.questions.length, app.calls.messages.length, app.calls.saved], [0, 0, 1]);

    const data = bretagne();
    data.programme[1].jours = [];
    data.programme[1].activites = [];
    const empty = setup(data);
    const quimper = await editStep(empty, 3102, '20/01', '22/01');
    assert.deepEqual(Array.from(quimper.jours), ['20 janv.', '21 janv.', '22 janv.']);
    assert.deepEqual([empty.calls.questions.length, empty.calls.messages.length], [0, 0]);
});

test('décalage au passage de l’année (30 déc. – 2 janv. → 6 – 9 janv.) et dans un séjour sans dates (15 – 20 nov., vu le 18 déc.)', async () => {
    const newYear = {
        tripTitle: 'Nouvel An (fictif)', tripStart: '2026-12-28', tripEnd: '2027-01-12',
        programme: [{
            id: 1, ville: 'Lisbonne', hotel: 'Hôtel fictif', dateStart: '30 déc.', dateEnd: '2 janv.', maps: '',
            jours: ['30 déc.', '31 déc.', '1 janv.', '2 janv.'],
            activites: [{ id: 11, date: '31 déc.', heure: '22:00', texte: 'Réveillon', lien: '' }, { id: 12, date: '2 janv.', heure: '10:00', texte: 'Musée', lien: '' }]
        }]
    };
    let app = setup(newYear);
    let step = await editStep(app, 1, '6 janv.', '9 janv.');
    assert.equal(app.calls.questions[0].title, 'Décaler aussi les 4 journées et leurs 2 activités ?');
    assert.match(app.calls.questions[0].message, /7 jours plus tard/);
    assert.deepEqual(Array.from(step.jours), ['6 janv.', '7 janv.', '8 janv.', '9 janv.']);
    assert.deepEqual(activityDates(step), { 11: '7 janv.', 12: '9 janv.' });

    // Sans dates de séjour, vu le 18 déc. 2026 : 15, 16 et 17 nov. sont lus en 2027, 18, 19 et 20 nov. en 2026 (T7).
    // Le décalage doit quand même garder l'ordre des journées.
    const noDates = {
        tripTitle: 'Idées (fictif)', tripStart: '', tripEnd: '',
        programme: [{
            id: 2, ville: 'Porto', hotel: 'Hôtel fictif', dateStart: '15 nov.', dateEnd: '20 nov.', maps: '',
            jours: ['15 nov.', '16 nov.', '17 nov.', '18 nov.', '19 nov.', '20 nov.'],
            activites: [{ id: 21, date: '15 nov.', heure: '09:00', texte: 'Arrivée', lien: '' }, { id: 22, date: '18 nov.', heure: '15:00', texte: 'Caves', lien: '' }]
        }]
    };
    app = setup(noDates);
    step = await editStep(app, 2, '22 nov.', '27 nov.');
    assert.match(app.calls.questions[0].message, /7 jours plus tard/);
    assert.deepEqual(Array.from(step.jours), ['22 nov.', '23 nov.', '24 nov.', '25 nov.', '26 nov.', '27 nov.']);
    assert.deepEqual(activityDates(step), { 21: '22 nov.', 22: '25 nov.' });

    // Plus tôt : Rennes avancée de 2 jours.
    app = setup();
    await editStep(app, 3103, '20 janv.', '21 janv.');
    assert.match(app.calls.questions[0].message, /^Rennes passe au 20 – 21 janv\. Décaler : tout passe 2 jours plus tôt\./);
    // Une date sans point final (« mars ») reçoit le point de la phrase.
    const march = setup({ tripTitle: 'Printemps (fictif)', tripStart: '2027-03-01', tripEnd: '2027-03-31', programme: [{ id: 3, ville: 'Osaka', hotel: 'Hôtel fictif', dateStart: '2 mars', dateEnd: '3 mars', maps: '', jours: ['2 mars', '3 mars'], activites: [] }] });
    await editStep(march, 3, '5 mars', '6 mars');
    assert.equal(march.calls.questions[0].title, 'Décaler aussi les 2 journées ?');
    assert.match(march.calls.questions[0].message, /^Osaka passe au 5 – 6 mars\. Décaler : tout passe 3 jours plus tard\./);
});

// Reprise après relecture (interface-R1) : Échap ou un toucher sur le fond de la question donnaient la même réponse
// que « Garder les journées » : nouvelles dates enregistrées, journées ajoutées, fenêtre de l'étape fermée.
// Maintenant : retour à la fenêtre de l'étape, avec la saisie, sans rien enregistrer.
test('Échap ou le fond sur « Décaler aussi… ? » : rien n’est enregistré, la fenêtre de l’étape reste ouverte avec la saisie', async () => {
    // askConfirm répond dismissValue (null) pour Échap et pour le fond.
    const app = setup(bretagne(), { answer: null });
    const rennes = await editStep(app, 3103, '28/01', '29/01');
    assert.equal(app.calls.questions.length, 1);
    assert.equal(app.calls.questions[0].dismissValue, null, 'la question distingue Échap de « Garder les journées »');
    assert.ok('dismissValue' in app.calls.questions[0]);
    assert.deepEqual([rennes.dateStart, rennes.dateEnd], ['22 janv.', '23 janv.'], 'l’étape garde ses dates');
    assert.deepEqual(copy(rennes.jours), ['22 janv.', '23 janv.'], 'aucune journée ajoutée');
    assert.deepEqual(copy(rennes.activites), bretagne().programme[2].activites);
    assert.equal(app.calls.saved, 0);
    assert.deepEqual(app.calls.closed, [], 'la fenêtre de l’étape reste ouverte');
    assert.deepEqual(app.calls.messages, []);
    assert.equal(app.run(`document.getElementById('prog-date-start').value`), '28/01', 'la saisie est gardée');
});

test('Échap pendant une fenêtre de l’appli (question, message) ne ferme pas la fenêtre de l’étape en dessous', () => {
    const closed = [];
    const dialog = { open: true };
    const context = vm.createContext({
        document: {
            querySelector: selector => (selector === '.modal.active' ? { id: 'modal-programme' } : null),
            getElementById: id => (id === 'app-dialog' ? dialog : null)
        },
        closeModal(id) { closed.push(id); }
    });
    vm.runInContext(slice('function handleGlobalKeydown(', '\n// Ferme une fenêtre de choix'), context);
    // La fenêtre de js/dialogs.js est encore ouverte pendant le keydown : c'est elle seule qu'Échap ferme.
    vm.runInContext(`handleGlobalKeydown({ key: 'Escape' })`, context);
    assert.deepEqual(closed, []);
    // Sans fenêtre de l'appli ouverte, Échap ferme la fenêtre comme avant.
    dialog.open = false;
    vm.runInContext(`handleGlobalKeydown({ key: 'Escape' })`, context);
    assert.deepEqual(closed, ['modal-programme']);
    vm.runInContext(`handleGlobalKeydown({ key: 'Enter' })`, context);
    assert.deepEqual(closed, ['modal-programme']);
});

test('séjour remplacé pendant la question (mise à jour reçue, autre séjour) : rien n’est enregistré, la fenêtre reste ouverte', async () => {
    const other = bretagne();
    other.tripTitle = 'Version reçue d’un autre appareil';
    const app = setup(bretagne(), { answer: true, duringQuestion: context => { context.appData = other; } });
    const shown = app.appData;
    await editStep(app, 3103, '28/01', '29/01');
    assert.deepEqual(copy(shown.programme), bretagne().programme, 'le séjour d’avant n’a pas bougé');
    assert.deepEqual(copy(other.programme), bretagne().programme, 'le séjour reçu non plus');
    assert.equal(app.calls.saved, 0);
    assert.deepEqual(app.calls.closed, [], 'la fenêtre reste ouverte, la saisie est gardée');
    assert.equal(app.calls.messages.length, 1);
    assert.equal(app.calls.messages[0].title, 'Rien n’a été enregistré');
});

test('séjour (« Modifier le séjour ») : nouvelles dates enregistrées sans rien déplacer, et un message pour les journées hors des dates', () => {
    const app = setup();
    const before = copy(app.appData.programme);
    const fill = (title, start, end) => {
        app.add('edit-trip-title', title);
        app.add('edit-trip-start', start);
        app.add('edit-trip-end', end);
        app.add('edit-trip-type', 'Road trip');
        app.add('edit-trip-group', 'Amis');
    };
    fill('Road trip en Bretagne (fictif)', '2027-02-05', '2027-02-08');
    app.run('saveTripDates()');
    assert.deepEqual([app.appData.tripStart, app.appData.tripEnd], ['2027-02-05', '2027-02-08']);
    assert.deepEqual(copy(app.appData.programme), before, 'rien n’est déplacé ni supprimé');
    assert.deepEqual(app.calls.closed, ['modal-edit-trip']);
    assert.equal(app.calls.messages.length, 1);
    assert.equal(app.calls.messages[0].title, 'Journées hors des dates du séjour');
    assert.equal(app.calls.messages[0].message, '7 journées et 8 activités de l’itinéraire (Saint-Malo, Quimper, Rennes) sont hors des nouvelles dates du séjour. Rien n’a été déplacé : tu peux les déplacer ou les supprimer dans l’itinéraire, où elles sont signalées.');
    assert.ok(app.calls.renders >= 1, 'l’itinéraire est redessiné (repères)');

    // Un seul jour dehors (17 janv., Saint-Malo, 1 activité).
    fill('Road trip en Bretagne (fictif)', '2027-01-18', '2027-01-23');
    app.run('saveTripDates()');
    assert.equal(app.calls.messages.length, 2);
    assert.equal(app.calls.messages[1].message, '1 journée et 1 activité de l’itinéraire (Saint-Malo) sont hors des nouvelles dates du séjour. Rien n’a été déplacé : tu peux les déplacer ou les supprimer dans l’itinéraire, où elles sont signalées.');

    // Seul le nom change : pas de message, même s'il reste une journée dehors.
    fill('Bretagne entre amis (fictif)', '2027-01-18', '2027-01-23');
    app.run('saveTripDates()');
    assert.equal(app.appData.tripTitle, 'Bretagne entre amis (fictif)');
    assert.equal(app.calls.messages.length, 2);

    // Toutes les journées dans les nouvelles dates : pas de message.
    fill('Bretagne entre amis (fictif)', '2027-01-16', '2027-01-24');
    app.run('saveTripDates()');
    assert.equal(app.calls.messages.length, 2);
    assert.deepEqual(copy(app.appData.programme), before);
});

test('séjour (calendrier de l’accueil) : le bandeau dit combien de journées sont hors du séjour, « Annuler » remet les dates', () => {
    const app = setup();
    const before = copy(app.appData.programme);
    app.run(`pickCalendarDate('2027-02-05'); pickCalendarDate('2027-02-08');`);
    assert.deepEqual([app.appData.tripStart, app.appData.tripEnd], ['2027-02-05', '2027-02-08']);
    // Reprise après relecture (interface-R2) : le compte d'abord, dates courtes, pour qu'il reste lisible à 320 px.
    assert.deepEqual(app.calls.toasts, ['7 journées hors du séjour · nouvelles dates : 5 – 8 févr.']);
    // Reprise après relecture (donnees-R1) : le bandeau sait quelles parties du séjour « Annuler » remet.
    assert.deepEqual(Array.from(app.calls.toastKeys || []), ['tripStart', 'tripEnd']);
    assert.deepEqual(copy(app.appData.programme), before, 'rien n’est déplacé');
    assert.ok(app.calls.renders >= 1, 'l’itinéraire est redessiné (repères)');
    app.calls.undo();
    assert.deepEqual([app.appData.tripStart, app.appData.tripEnd], ['2027-01-17', '2027-01-23']);

    // Dates qui couvrent tout l'itinéraire : pas de compte. Une seule journée hors du séjour : au singulier.
    app.run(`pickCalendarDate('2027-01-16'); pickCalendarDate('2027-01-25');`);
    assert.equal(app.calls.toasts[1], 'Nouvelles dates : 16 – 25 janv.');
    app.run(`pickCalendarDate('2027-01-18'); pickCalendarDate('2027-01-18');`);
    assert.equal(app.calls.toasts[2], '6 journées hors du séjour · nouvelles dates : 18 janv.');
    app.run(`pickCalendarDate('2026-12-28'); pickCalendarDate('2027-01-22');`);
    assert.equal(app.calls.toasts[3], '1 journée hors du séjour · nouvelles dates : 28 déc. – 22 janv.');
});

test('à 400 px et moins, le texte du bandeau peut prendre 3 lignes (interface-R2 : « … 7 journées… » coupé à 320 px)', () => {
    const rules = [...epureCss.matchAll(/@media \(max-width: (\d+)px\) \{\s*\.undo-toast-message \{([^}]*)\}\s*\}/g)];
    const phone = rules.find(rule => Number(rule[1]) >= 400);
    assert.ok(phone, 'règle @media (max-width: 400px) pour .undo-toast-message dans css/epure.css');
    assert.match(phone[2], /-webkit-line-clamp:\s*3/);
    assert.match(phone[2], /line-clamp:\s*3/);
});

test('itinéraire : repère sur les journées hors des dates du séjour ou de l’étape, avec « Changer la date » et « Supprimer »', () => {
    // Séjour passé au 5 – 8 févr. : les deux journées de Rennes sont hors du séjour.
    const data = bretagne();
    Object.assign(data, { tripStart: '2027-02-05', tripEnd: '2027-02-08' });
    let app = setup(data);
    let stage = app.container('itinerary-selected-stage');
    app.run(`selectedItineraryDayByProgramme[3103] = '22 janv.'; renderDestinationDayBar(3103)`);
    let cards = stage.innerHTML.match(/<button[^>]*class="itinerary-date-card[^"]*"[\s\S]*?<\/button>/g);
    assert.equal(cards.length, 2);
    for (const card of cards) {
        assert.match(card, /class="itinerary-date-card[^"]*\bis-outside\b/);
        assert.match(card, /<span class="itinerary-date-activity-count">\d activités?, hors des dates du séjour<\/span>/);
        assert.match(card, /<i class="fa-solid fa-triangle-exclamation itinerary-date-outside-icon" aria-hidden="true"><\/i>/);
    }
    assert.match(stage.innerHTML, /<div class="itinerary-outside-note"[^>]*>[\s\S]*Cette journée est hors des dates du séjour \(5 – 8 févr\.\)\./);
    // Texte court (les deux boutons tiennent sur une ligne sur téléphone), nom lu complet qui commence par ce texte.
    assert.match(stage.innerHTML, /data-action="startEditDay" data-action-args="\[3103,&quot;22 janv\.&quot;\]" aria-label="Changer la date du 22 janv\.">Changer la date</);
    assert.match(stage.innerHTML, /data-action="deleteDay" data-action-args="\[3103,&quot;22 janv\.&quot;\]" aria-label="Supprimer la journée du 22 janv\.">Supprimer</);

    // Étape réduite au 22 janv. (dans le séjour) : seul le 23 est hors des dates de l'étape.
    const reduced = bretagne();
    Object.assign(reduced.programme[2], { dateEnd: '22 janv.' });
    app = setup(reduced);
    stage = app.container('itinerary-selected-stage');
    app.run(`selectedItineraryDayByProgramme[3103] = '23 janv.'; renderDestinationDayBar(3103)`);
    cards = stage.innerHTML.match(/<button[^>]*class="itinerary-date-card[^"]*"[\s\S]*?<\/button>/g);
    assert.doesNotMatch(cards[0], /is-outside/);
    assert.match(cards[1], /is-outside[\s\S]*>2 activités, hors des dates de l’étape</);
    assert.match(stage.innerHTML, /Cette journée est hors des dates de l’étape \(22 janv\.\)\./);
    // Gérer l'itinéraire : la journée est aussi signalée dans la liste.
    const editor = app.container('itinerary-editor-content');
    app.run(`selectedItineraryProgrammeId = 3103; renderItineraryEditor()`);
    assert.match(editor.innerHTML, /<span>23 janv\.<\/span><small>2 activités<span class="itinerary-outside-tag">hors des dates de l’étape<\/span><\/small>/);
    assert.match(editor.innerHTML, /<span>22 janv\.<\/span><small>1 activité<\/small>/);

    // Tout est dans les dates : aucun repère.
    app = setup();
    stage = app.container('itinerary-selected-stage');
    app.run(`renderDestinationDayBar(3103)`);
    assert.doesNotMatch(stage.innerHTML, /is-outside|itinerary-outside-note/);
});

test('le repère a son style dans epure.css : couleur « attention », boutons de 44 px au moins', () => {
    const note = epureCss.match(/\.itinerary-outside-note\s*\{([^}]*)\}/);
    assert.ok(note, 'règle .itinerary-outside-note dans css/epure.css');
    assert.match(note[1], /color:\s*var\(--ep-warning-ink\)/);
    assert.match(note[1], /background:\s*var\(--ep-warning-soft\)/);
    const buttons = epureCss.match(/\.itinerary-outside-actions button\s*\{([^}]*)\}/);
    assert.ok(buttons, 'règle des boutons de la note');
    assert.match(buttons[1], /min-height:\s*44px/);
    // Contour de la pastille : la bordure des pastilles est imposée par epure-force.css (!important), seule une règle
    // de cette couche peut la colorer.
    assert.match(epureForceCss, /\n\.itinerary-date-card\.is-outside:not\(\.is-selected\) \{ border-color: var\(--ep-warning-ink\) !important; \}/);
    assert.match(epureCss, /\.itinerary-date-outside-icon \{ color: var\(--ep-warning-ink\)/);
});

// --- Reprise après relecture (interface-R4, défaut T18) ---
// Les boutons de la note « Cette journée est hors des dates… » (T6) faisaient retomber le focus sur la page (BODY) :
// « Changer la date » affichait le champ sans le focus ; « Annuler », « Enregistrer » et « Supprimer » aussi.
// Faux DOM : chaque élément enregistré peut prendre le focus ; la barre des journées est redessinée (les anciens
// boutons disparaissent, le focus tombe sur BODY), puis les nouveaux éléments sont là.
function focusSetup({ editorOpen = false } = {}) {
    const body = { id: 'BODY' };
    const doc = { activeElement: body, body };
    const elements = new Map();
    const element = id => {
        const node = {
            id, value: '', attributes: new Map(), classList: { contains: () => false },
            getAttribute(name) { return this.attributes.has(name) ? this.attributes.get(name) : null; },
            setAttribute(name, val) { this.attributes.set(name, String(val)); },
            removeAttribute(name) { this.attributes.delete(name); },
            closest: () => null, after() {},
            focus(options) { doc.activeElement = node; node.focusOptions = options; }
        };
        elements.set(id, node);
        return node;
    };
    const editor = { id: 'modal-itinerary-editor', returnFocusElement: { id: 'opener' }, classList: { contains: name => name === 'active' && editorOpen } };
    elements.set('modal-itinerary-editor', editor);
    doc.getElementById = id => elements.get(id) || null;
    const calls = { renders: 0, toasts: [], undo: null };
    const context = vm.createContext({
        appData: bretagne(), Date: fixedClock(), Intl, document: doc,
        requireEditor: () => true,
        safeId: value => String(value).replace(/[^a-zA-Z0-9]/g, '_'),
        saveToLocalStorage() {},
        // Nouvel affichage : le focus est perdu, puis les pastilles et le champ de modification existent de nouveau.
        renderDestinationDayBar(progId) {
            calls.renders += 1;
            doc.activeElement = body;
            for (const day of context.appData.programme.find(item => item.id === progId).jours) {
                element(`itinerary-day-${progId}-${context.safeId(day)}`);
                element(`edit-day-date-${progId}_${context.safeId(day)}`);
            }
        },
        refreshItineraryViews() { context.renderDestinationDayBar(3103); },
        renderProgramme() {},
        bestItineraryDay: prog => (prog.jours || [])[0] || '',
        closeModal() {},
        shouldReduceMotion: () => true,
        showMessage() {},
        showUndoToast(message, undo) { calls.toasts.push(message); calls.undo = undo; }
    });
    vm.runInContext(`let selectedItineraryProgrammeId = null; let editingActivite = null;
        const selectedItineraryDayByProgramme = {};
        ${slice('function stripAccents(', '\nfunction timeSortKey(')}
        ${slice('function deleteWithUndo(', '\nfunction deletedLabel(')}
        ${slice('function editManagedDay(', '\nfunction deleteManagedDay(')}
        ${slice('function deleteDay(', '\nfunction addInlineDayActivite(')}`, context);
    context.renderDestinationDayBar(3103);
    return { context, doc, calls, editor, run: code => vm.runInContext(code, context), focused: () => doc.activeElement.id };
}

test('note « hors des dates » : « Changer la date » met le focus dans le champ, « Annuler » et « Enregistrer » sur la journée', () => {
    let app = focusSetup();
    app.run(`selectedItineraryDayByProgramme[3103] = '22 janv.'; startEditDay(3103, '22 janv.')`);
    assert.equal(app.focused(), 'edit-day-date-3103_22_janv_', 'focus dans le champ de date');
    app.run('cancelEditDay(3103)');
    assert.equal(app.focused(), 'itinerary-day-3103-22_janv_', 'focus sur la pastille de la journée');
    assert.equal(app.doc.activeElement.focusOptions?.preventScroll, true, 'la page ne saute pas');

    app = focusSetup();
    app.run(`selectedItineraryDayByProgramme[3103] = '22 janv.'; startEditDay(3103, '22 janv.')`);
    app.doc.getElementById('edit-day-date-3103_22_janv_').value = '24/01';
    app.run(`saveEditDay(3103, '22 janv.')`);
    assert.deepEqual(Array.from(app.context.appData.programme[2].jours), ['24 janv.', '23 janv.']);
    assert.equal(app.focused(), 'itinerary-day-3103-24_janv_', 'focus sur la journée déplacée');
});

test('note « hors des dates » : après « Supprimer » puis après « Annuler » du bandeau, le focus va sur une journée de l’étape', () => {
    const app = focusSetup();
    app.run(`selectedItineraryDayByProgramme[3103] = '22 janv.'; deleteDay(3103, '22 janv.')`);
    assert.deepEqual(Array.from(app.context.appData.programme[2].jours), ['23 janv.']);
    assert.equal(app.focused(), 'itinerary-day-3103-23_janv_', 'focus sur la journée qui reste');
    app.calls.undo();
    assert.deepEqual(Array.from(app.context.appData.programme[2].jours), ['22 janv.', '23 janv.']);
    assert.notEqual(app.focused(), 'BODY', 'après « Annuler », le focus ne retombe pas sur la page');
});

test('« Gérer l’itinéraire » ouverte : supprimer une journée ne sort pas le focus de la fenêtre ; « Modifier la journée » garde le focus dans le champ', () => {
    const app = focusSetup({ editorOpen: true });
    app.run(`selectedItineraryDayByProgramme[3103] = '22 janv.'; deleteDay(3103, '22 janv.')`);
    assert.equal(app.focused(), 'BODY', 'aucune pastille de la page derrière la fenêtre ne prend le focus');

    // « Modifier la journée » de la fenêtre : elle se ferme, et ne rend pas le focus à son bouton d'ouverture
    // (ce qui l'enlèverait du champ 220 ms plus tard).
    const managed = focusSetup({ editorOpen: true });
    managed.run(`editManagedDay(3103, '23 janv.')`);
    assert.equal(managed.focused(), 'edit-day-date-3103_23_janv_');
    assert.equal(managed.editor.returnFocusElement, null);
});
