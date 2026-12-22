// T11 (tour complet du 18/12/2026) : un compte sans séjour voyait un faux séjour « Mon séjour », et « Créer mon premier
// séjour » tout en bas (y=2108 sur téléphone). Attendu : le bouton en haut, sans faux séjour, et jamais de données cachées.
import assert from 'node:assert/strict';
import { readFile } from './aides/lire-site.mjs';
import test from 'node:test';
import vm from 'node:vm';

const read = path => readFile(new URL(`../${path}`, import.meta.url), 'utf8');
const [appSource, html, force] = await Promise.all(['js/app.js', 'index.html', 'css/epure-force.css'].map(read));
function body(name) {
    const start = appSource.search(new RegExp(`(async )?function ${name}\\(`));
    assert.ok(start >= 0, name);
    return appSource.slice(start, appSource.indexOf('\n}\n', start) + 3);
}
const BLANK = { tripTitle: 'Mon séjour', tripStart: '', tripEnd: '', vols: [], programme: [], checklist: [], budget: [], budgetPeople: [], infos: [], transports: [], billets: [], checklistsJour: {}, preferences: {} };

function setup({ data = {}, snapshot = {}, demo = false, onLine = true } = {}) {
    const classes = new Set(), calls = [];
    const elements = { 'no-trip-card': { hidden: true }, 'app-topbar-trip-title': { textContent: '' }, 'no-trip-title': {}, 'no-trip-copy': {}, 'no-trip-create-label': {}, 'no-trip-switch': { hidden: true } };
    const context = vm.createContext({
        DEMO_PREVIEW: demo, navigator: { onLine }, appData: { ...BLANK, ...data },
        dashboardTripsSnapshot: { trips: [], complete: true, signedOut: false, loading: false, ...snapshot },
        document: { getElementById: id => elements[id] || null, querySelector: () => null, body: { classList: { toggle(name, on) { if (on) classes.add(name); else classes.delete(name); } } } },
        renderTripSwitcher() {}, updateTripButtonLabel() {}, renderShareTitle() {}, startNewTrip() { calls.push('créer'); }, openModal(id) { calls.push(id); }, openEditTripModal() { calls.push('modifier'); }
    });
    vm.runInContext(['isBlankTrip', 'hasNoTrip', 'renderNoTripState', 'openTripSwitcherOrEdit'].map(body).join('\n'), context);
    vm.runInContext('renderNoTripState()', context);
    return { shown: !elements['no-trip-card'].hidden && classes.has('has-no-trip'), title: elements['app-topbar-trip-title'].textContent, elements, run: code => vm.runInContext(code, context), calls };
}

test('compte sans séjour : la carte « premier séjour » remplace l’accueil, la barre du haut propose de créer', () => {
    const app = setup();
    assert.deepEqual([app.shown, app.title], [true, 'Aucun séjour']);
    app.run('openTripSwitcherOrEdit()');
    assert.deepEqual(app.calls, ['créer']);
});

test('T1 — séjour partagé supprimé : l’accueil le dit et propose d’en créer un, ou d’en ouvrir un autre s’il y en a', () => {
    const alone = setup({ snapshot: { missing: true, trips: [{}] } });
    assert.equal(alone.shown, true);
    assert.equal(alone.elements['no-trip-title'].textContent, 'Ce séjour n’existe plus');
    assert.equal(alone.elements['no-trip-create-label'].textContent, 'Créer un séjour');
    assert.equal(alone.elements['no-trip-switch'].hidden, true);
    const several = setup({ snapshot: { missing: true, trips: [{}, {}] } });
    assert.equal(several.elements['no-trip-switch'].hidden, false);
    several.run('openTripSwitcherOrEdit()');
    assert.deepEqual(several.calls, ['modal-trip-switcher']);
    assert.equal(setup({ data: { tripTitle: 'Copie gardée' }, snapshot: { missing: true, trips: [{}] } }).shown, false, 'une vraie copie reste visible');
    assert.equal(setup().elements['no-trip-title'].textContent, 'Prépare ton premier voyage');
});

test('des données saisies sur l’appareil ne sont jamais cachées', () => {
    for (const data of [{ tripTitle: 'Week-end' }, { tripStart: '2027-01-01' }, { tripEnd: '2027-01-02' }, { preferences: { background: 'photo.jpg' } }, { programme: [{ ville: 'Rome' }] }, { vols: [{}] }, { checklist: [{}] }, { budget: [{}] }, { budgetPeople: ['Léa'] }, { infos: [{}] }, { transports: [{}] }, { billets: [{}] }, { checklistsJour: { 1: [{}] } }]) {
        assert.equal(setup({ data }).shown, false, JSON.stringify(data));
    }
});

test('liste en cours, incomplète, déconnexion, hors connexion, démo ou séjour existant : accueil habituel', () => {
    for (const snapshot of [{ loading: true }, { complete: false }, { signedOut: true }, { trips: [{ title: 'Bretagne' }] }]) assert.equal(setup({ snapshot }).shown, false, JSON.stringify(snapshot));
    assert.equal(setup({ onLine: false }).shown, false);
    assert.equal(setup({ demo: true }).shown, false);
});

test('changer de page ne réaffiche pas « Mon séjour » dans la barre du haut', () => {
    const writes = appSource.match(/title\.textContent = .*appData\.tripTitle \|\| 'Mon séjour';/g);
    assert.equal(writes.length, 2);
    for (const line of writes) assert.match(line, /'Aucun séjour'/);
});

test('la carte est la première du contenu, masquée au départ ; le reste de l’accueil disparaît avec elle', () => {
    assert.match(html, /<div class="content-container dashboard-content">\s*<section class="no-trip-card" id="no-trip-card"[^>]* hidden>/);
    assert.match(html, /class="ep-btn-primary no-trip-action" data-action="startNewTrip"/);
    assert.match(force, /html\[data-color-mode="dark"\] :is\(body, #main-content, \.page:not\(#page-accueil\)\) \{ background: var\(--ep-bg\) !important; \}/);
    const rule = force.match(/\.has-no-trip #page-accueil :is\(([^)]*)\)/)[1];
    for (const name of ['.hero-main', '.first-trip-guide', '.dashboard-sync-note', '.dashboard-stats', '.dashboard-budget-card', '.dashboard-calendar-panel', '.dashboard-upcoming', '.dashboard-content-more']) assert.ok(rule.includes(name), name);
});
