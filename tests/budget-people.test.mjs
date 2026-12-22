// Budget > « Qui participe ? » (T2 du tour complet) : retirer un participant est immédiat, avec le bandeau
// « Annuler » de 7 s. « Annuler » remet le prénom, les payeurs, les bénéficiaires et les parts de toutes
// les dépenses ; le bandeau dit combien de dépenses sont touchées ; le focus ne retombe pas sur la page.
// Garde-fou de toutes les annulations : si un autre séjour est affiché pendant les 7 s, « Annuler » ne remet rien.
// Mais une version du même séjour reçue d'un autre appareil ne supprime plus « Annuler » si elle ne touche pas
// aux parties à remettre (reprise après relecture, donnees-R1).
// Les fonctions sont découpées dans js/app.js par leur texte et tournent dans vm avec un faux DOM minimal.
import assert from 'node:assert/strict';
import { readFile } from './aides/lire-site.mjs';
import test from 'node:test';
import vm from 'node:vm';

const appSource = await readFile(new URL('../js/app.js', import.meta.url), 'utf8');
const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');

function slice(startMarker, endMarker) {
    const start = appSource.indexOf(startMarker);
    const end = appSource.indexOf(endMarker, start);
    assert.ok(start >= 0 && end > start, `${startMarker} doit être présent dans js/app.js`);
    return appSource.slice(start, end);
}

const undoSource = slice('const UNDO_DELAY_MS', '\nfunction refreshItineraryViews(');
const peopleSource = slice('// --- GESTION DES PRÉNOMS', '\n// --- SÉLECTEUR MULTIPLE');

// Séjour inspiré de « Hiver à Montréal (fictif) », avec une troisième personne.
function montrealBudget() {
    return {
        budgetPeople: ['Léa', 'Nora', 'Sami', 'Zoé'],
        budget: [
            { id: 32801, nom: 'Vols ZZ1234 et ZZ1235 (fictifs)', amount: 780, currency: 'EUR', eur: 780, categorie: 'Transport', payeurs: ['Léa'], beneficiaires: ['Léa', 'Nora'], parts: { Léa: 1, Nora: 1 }, methode: 'Carte bleue', paid: true },
            { id: 32802, nom: 'Appartement au Plateau · 7 nuits', amount: 910, currency: 'CAD', eur: 609.7, categorie: 'Hébergement', payeurs: ['Nora'], beneficiaires: ['Léa', 'Nora'], parts: { Léa: 1, Nora: 2 }, methode: 'Carte bleue', paid: true },
            { id: 32803, nom: 'Carte de transport hebdomadaire', amount: 32, currency: 'CAD', eur: 21.44, categorie: 'Transport', payeurs: ['Léa'], methode: 'Espèces', paid: true },
            { id: 32804, nom: 'Billet de hockey (fictif)', amount: 95, currency: 'CAD', eur: 63.65, categorie: 'Activités & Billets', payeurs: [], methode: '', paid: false },
            { id: 32806, nom: 'Cadeau pour Nora', amount: 40, currency: 'EUR', eur: 40, categorie: 'Autre', payeurs: ['Sami'], beneficiaires: ['Nora'], parts: { Nora: 1 }, methode: '', paid: true }
        ]
    };
}

// Faux DOM : le bandeau, la liste des prénoms et l'élément qui a le focus. tripSelect : le sélecteur
// « Séjour ouvert » des Réglages (js/firebase-sync.js), absent en démo.
function makeApp(appData = montrealBudget(), { tripSelect = null } = {}) {
    const body = { tagName: 'BODY' };
    const doc = { body, activeElement: body };
    const message = { textContent: '' };
    const toast = { hidden: true, querySelector: selector => (selector === '.undo-toast-message' ? message : null) };
    const list = {
        id: 'budget-people-list',
        tagName: 'DIV',
        focus(options) { doc.activeElement = list; list.focusOptions = options; }
    };
    doc.getElementById = id => ({ 'undo-toast': toast, 'budget-people-list': list, 'cloud-trip-select': tripSelect }[id] || null);
    const calls = { saves: 0, renders: 0, countdowns: 0 };
    const context = vm.createContext({
        appData,
        document: doc,
        window: { setTimeout: () => 1, clearTimeout() {} },
        requireEditor: () => true,
        saveToLocalStorage() { calls.saves += 1; },
        // Le vrai updateBudgetUI réécrit la liste : le bouton qui avait le focus disparaît.
        updateBudgetUI() { calls.renders += 1; doc.activeElement = body; },
        updateCountdown() { calls.countdowns += 1; },
        selectedPayeurs: ['Nora', 'Léa'],
        selectedBeneficiaires: ['Léa', 'Nora'],
        selectedShareParts: { Léa: 1, Nora: 2 },
        esc: value => String(value),
        actionAttrs: () => ''
    });
    vm.runInContext(`${undoSource}\n${peopleSource}`, context);
    const run = code => vm.runInContext(code, context);
    const data = () => JSON.parse(JSON.stringify({ budgetPeople: context.appData.budgetPeople, budget: context.appData.budget }));
    return { context, run, data, doc, toast, message, list, calls };
}

test('retirer un participant puis « Annuler » remet exactement l’état d’avant', () => {
    const app = makeApp();
    const before = app.data();
    app.doc.activeElement = { tagName: 'BUTTON' }; // la croix de la puce « Nora »
    app.run('removeBudgetPersonAt(1)');

    // Le retrait est immédiat et fait toujours la même chose qu'avant.
    const after = app.data();
    assert.deepEqual(after.budgetPeople, ['Léa', 'Sami', 'Zoé']);
    const appartement = after.budget.find(exp => exp.id === 32802);
    assert.deepEqual(appartement.payeurs, []);
    assert.deepEqual(appartement.beneficiaires, ['Léa']);
    assert.deepEqual(appartement.parts, { Léa: 1 });
    const cadeau = after.budget.find(exp => exp.id === 32806);
    assert.deepEqual(cadeau.beneficiaires, ['Léa', 'Sami', 'Zoé'], 'une dépense sans bénéficiaire restant est partagée entre tous');
    assert.deepEqual(cadeau.parts, {});
    assert.deepEqual([...app.context.selectedPayeurs], ['Léa']);
    assert.deepEqual([...app.context.selectedBeneficiaires], ['Léa']);
    assert.equal('Nora' in app.context.selectedShareParts, false);

    // Le bandeau « Annuler » est affiché.
    assert.equal(app.toast.hidden, false, 'le bandeau « Annuler » doit apparaître');

    // « Annuler » remet le prénom à sa place et toutes les dépenses telles qu'elles étaient.
    app.doc.activeElement = app.doc.body; // le bandeau se cache, le bouton « Annuler » perd le focus
    app.run('undoLastDelete()');
    assert.deepEqual(app.data(), before);
    assert.equal(app.toast.hidden, true);
    assert.equal(app.calls.saves, 2, 'le retrait puis l’annulation sont enregistrés');
});

test('le bandeau dit « Retiré : <prénom> » et combien de dépenses sont touchées', () => {
    const cases = [
        [1, 'Retiré : Nora · 3 dépenses modifiées'],
        [2, 'Retiré : Sami · 1 dépense modifiée'],
        [3, 'Retiré : Zoé']
    ];
    for (const [index, expected] of cases) {
        const app = makeApp();
        app.run(`removeBudgetPersonAt(${index})`);
        assert.equal(app.message.textContent, expected);
    }
});

test('après le retrait et après « Annuler », le focus va sur la liste des participants, pas sur la page', () => {
    const app = makeApp();
    app.doc.activeElement = { tagName: 'BUTTON' };
    app.run('removeBudgetPersonAt(1)');
    assert.equal(app.doc.activeElement, app.list, `focus après le retrait : ${app.doc.activeElement.tagName}`);
    assert.equal(app.list.focusOptions?.preventScroll, true, 'la page ne saute pas');

    app.doc.activeElement = app.doc.body;
    app.run('undoLastDelete()');
    assert.equal(app.doc.activeElement, app.list, `focus après « Annuler » : ${app.doc.activeElement.tagName}`);

    // Une simple <div> ne prend le focus qu'avec tabindex="-1" ; elle a un nom lu par les lecteurs d'écran.
    const listTag = html.match(/<div[^>]*id="budget-people-list"[^>]*>/)?.[0] || '';
    assert.match(listTag, /tabindex="-1"/);
    assert.match(listTag, /role="group"/);
    assert.match(listTag, /aria-labelledby="budget-people-title"/);
    assert.match(html, /id="budget-people-title"[^>]*>Qui participe \?</);
});

test('« Annuler » n’écrit jamais dans un autre séjour ouvert pendant les 7 s', () => {
    const app = makeApp();
    app.run('removeBudgetPersonAt(1)');
    const montrealAfter = app.data();
    // Léa ouvre la Bretagne pendant que le bandeau est encore là (ou une version arrive d'un autre appareil).
    const bretagne = { budgetPeople: ['Léa', 'Yanis'], budget: [{ id: 31801, nom: 'Train Paris → Saint-Malo (fictif)', payeurs: ['Léa'], beneficiaires: ['Léa', 'Yanis'], parts: { Léa: 1, Yanis: 1 } }] };
    const bretagneBefore = JSON.parse(JSON.stringify(bretagne));
    const montreal = app.context.appData;
    app.context.appData = bretagne;
    app.run('undoLastDelete()');
    assert.deepEqual(JSON.parse(JSON.stringify(bretagne)), bretagneBefore, 'la Bretagne garde ses participants et ses dépenses');
    assert.deepEqual(JSON.parse(JSON.stringify({ budgetPeople: montreal.budgetPeople, budget: montreal.budget })), montrealAfter);
    assert.equal(app.toast.hidden, true);
    assert.equal(app.calls.saves, 1, 'rien n’est enregistré par « Annuler »');
});

test('le bandeau disparaît dès que le séjour affiché est remplacé', () => {
    const app = makeApp();
    app.run('removeBudgetPersonAt(1)');
    app.run('hideStaleUndoToast()');
    assert.equal(app.toast.hidden, false, 'même séjour : « Annuler » reste proposé');
    app.context.appData = { budgetPeople: [], budget: [] };
    app.run('hideStaleUndoToast()');
    assert.equal(app.toast.hidden, true);
    // refreshAllUI est appelé après un changement de séjour, une version reçue ou un import.
    const refreshAll = slice('function refreshAllUI(', '\n}\n');
    assert.match(refreshAll, /hideStaleUndoToast\(\);/);
});

test('sur téléphone, le texte du bandeau passe sur 2 lignes au lieu d’être coupé', async () => {
    const epure = await readFile(new URL('../css/epure.css', import.meta.url), 'utf8');
    const rule = epure.match(/\.undo-toast-message\s*\{([^}]*)\}/)?.[1] || '';
    assert.doesNotMatch(rule, /white-space:\s*nowrap/);
    assert.match(rule, /-webkit-line-clamp:\s*2/);
});

test('retirer un participant ne demande rien et passe par deleteWithUndo', () => {
    const body = slice('function removeBudgetPersonAt(', '\n}\n');
    assert.doesNotMatch(body, /\b(confirm|askConfirm|prompt|alert)\(/);
    assert.match(body, /deleteWithUndo\(/);
    assert.match(body, /\['budgetPeople', 'budget'\]/);
});

test('un index qui ne correspond à personne ne touche à rien', () => {
    const app = makeApp();
    const before = app.data();
    app.run('removeBudgetPersonAt(9)');
    assert.deepEqual(app.data(), before);
    assert.equal(app.toast.hidden, true);
    assert.equal(app.calls.saves, 0);
});

// --- Reprise après relecture (donnees-R1) ---
// Le garde-fou ci-dessus comparait seulement l'objet appData. Or applyRemoteData (js/firebase-sync.js) remplace
// appData par un nouvel objet à chaque version reçue d'un autre appareil ou d'un autre onglet, même pour le même
// séjour : le bandeau disparaissait et la suppression devenait définitive dès que quelqu'un enregistrait autre chose.

// Valeur du sélecteur « Séjour ouvert » pour Montréal (même forme que tripSelectionValue de firebase-sync.js).
const MONTREAL_MARK = JSON.stringify(['uid-lea-fictif', 'hiver-montreal']);
const BRETAGNE_MARK = JSON.stringify(['uid-lea-fictif', 'bretagne']);

function montrealTrip() {
    return {
        tripTitle: 'Hiver à Montréal (fictif)',
        checklist: [{ id: 1, texte: 'Passeport (fictif)', fait: true }, { id: 2, texte: 'Gants', fait: false }],
        ...montrealBudget()
    };
}

// Ce que fait applyRemoteData quand une version arrive : un nouvel objet, et Firestore renvoie les champs dans
// son propre ordre (ici : à l'envers).
function receivedCopy(data, change = () => {}) {
    const reorder = value => Array.isArray(value) ? value.map(reorder)
        : value && typeof value === 'object' ? Object.fromEntries(Object.entries(value).reverse().map(([key, item]) => [key, reorder(item)]))
            : value;
    const copy = reorder(JSON.parse(JSON.stringify(data)));
    change(copy);
    return copy;
}

// Léa supprime « Billet de hockey (fictif) » (comme deleteItem('budget', 32804)).
const deleteHockey = `deleteWithUndo('Supprimé : « Billet de hockey (fictif) »', ['budget'], () => { appData.budget = appData.budget.filter(exp => exp.id !== 32804); }, () => updateBudgetUI())`;
const expenseIds = data => Array.from(data.budget, exp => exp.id);

test('version du même séjour reçue pendant les 7 s (autre appareil, autre onglet) : « Annuler » remet la dépense et garde la modification de l’autre', () => {
    const app = makeApp(montrealTrip(), { tripSelect: { value: MONTREAL_MARK } });
    app.run(deleteHockey);
    assert.deepEqual(expenseIds(app.context.appData), [32801, 32802, 32803, 32806]);
    // 0,7 s plus tard, l'autre onglet décoche « Passeport » : applyRemoteData remplace appData, puis refreshAllUI.
    app.context.appData = receivedCopy(app.context.appData, copy => { copy.checklist[0].fait = false; });
    app.run('hideStaleUndoToast()');
    assert.equal(app.toast.hidden, false, 'même séjour, budget inchangé : « Annuler » reste proposé');

    app.run('undoLastDelete()');
    const data = app.context.appData;
    assert.deepEqual(expenseIds(data), [32801, 32802, 32803, 32804, 32806], 'la dépense revient');
    assert.deepEqual(JSON.parse(JSON.stringify(data.budget)), montrealBudget().budget);
    assert.equal(data.checklist[0].fait, false, 'la coche de l’autre onglet est gardée');
    assert.equal(app.toast.hidden, true);
    assert.equal(app.calls.saves, 2, 'la suppression puis l’annulation sont enregistrées');
});

test('« Annuler » ne remet rien si l’autre appareil a touché au budget ou au nom, ou si un autre séjour est ouvert', () => {
    const cases = {
        'budget modifié ailleurs': app => { app.context.appData = receivedCopy(app.context.appData, copy => { copy.budget[0].amount = 800; }); },
        'nom du séjour changé': app => { app.context.appData = receivedCopy(app.context.appData, copy => { copy.tripTitle = 'Montréal en famille (fictif)'; }); },
        // Même contenu, mais l'onglet a ouvert un autre séjour (la valeur du sélecteur a changé).
        'autre séjour ouvert': app => { app.select.value = BRETAGNE_MARK; app.context.appData = receivedCopy(app.context.appData); }
    };
    for (const [name, change] of Object.entries(cases)) {
        // a) Le bandeau disparaît au nouvel affichage (refreshAllUI).
        let select = { value: MONTREAL_MARK };
        let app = makeApp(montrealTrip(), { tripSelect: select });
        app.select = select;
        app.run(deleteHockey);
        change(app);
        app.run('hideStaleUndoToast()');
        assert.equal(app.toast.hidden, true, `${name} : bandeau retiré`);

        // b) Et « Annuler » lui-même refuse, même si le bandeau était encore là.
        select = { value: MONTREAL_MARK };
        app = makeApp(montrealTrip(), { tripSelect: select });
        app.select = select;
        app.run(deleteHockey);
        change(app);
        const before = JSON.parse(JSON.stringify(app.context.appData));
        app.run('undoLastDelete()');
        assert.deepEqual(JSON.parse(JSON.stringify(app.context.appData)), before, `${name} : rien n’est remis`);
        assert.equal(app.calls.saves, 1, `${name} : rien n’est enregistré par « Annuler »`);
        assert.equal(app.toast.hidden, true);
    }
});

test('sans sélecteur de séjour (démo) : seul le même objet compte, comme avant', () => {
    const app = makeApp(montrealTrip());
    app.run(deleteHockey);
    app.context.appData = receivedCopy(app.context.appData, copy => { copy.checklist[0].fait = false; });
    app.run('undoLastDelete()');
    assert.deepEqual(expenseIds(app.context.appData), [32801, 32802, 32803, 32806]);
    assert.equal(app.calls.saves, 1);

    // Même objet (une modification faite dans cet onglet) : « Annuler » marche toujours.
    const same = makeApp(montrealTrip());
    same.run(deleteHockey);
    same.context.appData.checklist[0].fait = false;
    same.run('hideStaleUndoToast()');
    assert.equal(same.toast.hidden, false);
    same.run('undoLastDelete()');
    assert.deepEqual(expenseIds(same.context.appData), [32801, 32802, 32803, 32804, 32806]);
});
