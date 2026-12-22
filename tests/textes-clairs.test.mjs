// T32, T33, T50, T51, T98, T99, T100 (tour complet du 18/12/2026) : aucun mot technique à l'écran, et des textes qui disent
// la situation et quoi faire.
import assert from 'node:assert/strict';
import { readFile } from './aides/lire-site.mjs';
import test from 'node:test';
import vm from 'node:vm';

const read = path => readFile(new URL(`../${path}`, import.meta.url), 'utf8');
const [app, sync, html] = await Promise.all(['js/app.js', 'js/firebase-sync.js', 'index.html'].map(read));
function body(source, name) {
    const start = source.indexOf(`function ${name}(`);
    assert.ok(start >= 0, name);
    return source.slice(start, source.indexOf('\n}\n', start) + 3);
}

test('aucun mot technique dans les textes affichés : Firebase, Firestore, cloud, nom du projet', () => {
    const shown = source => source.split('\n')
        .filter(line => !/^\s*(\/\/|\*|\/\*)/.test(line) && !/console\.(error|warn|info|log)/.test(line))
        .flatMap(line => [...line.matchAll(/'((?:[^'\\]|\\.)*)'|`([^`]*)`|>([^<>{}]+)</g)].map(match => match[1] ?? match[2] ?? match[3]))
        .filter(text => /\s/.test(text) && /[a-zà-ÿ]{3}/i.test(text));
    const technical = [...shown(sync), ...shown(app)].filter(text => /\b(Firebase|Firestore|firestore\.rules|getready-77e40)\b|(^|[^-\w])cloud(?![-\w])/.test(text));
    assert.deepEqual(technical, []);
    assert.doesNotMatch(html.replace(/<!--[\s\S]*?-->|<script[\s\S]*?<\/script>|<[^>]+>/g, ' '), /Firebase|Firestore/);
});

test('deux versions : les boutons disent ce que l’on garde, et le texte dit ce que l’on perd (T33)', () => {
    const elements = Object.fromEntries(['cloud-sync-choice', 'cloud-sync-choice-copy', 'cloud-load-remote', 'cloud-upload-local'].map(id => [id, { hidden: true, textContent: '' }]));
    const context = vm.createContext({ document: { getElementById: id => elements[id] } });
    vm.runInContext(body(sync, 'showSyncChoice'), context);
    vm.runInContext("showSyncChoice('texte', true, 'Garder mes changements')", context);
    assert.deepEqual([elements['cloud-upload-local'].textContent, elements['cloud-load-remote'].hidden], ['Garder mes changements', false]);
    vm.runInContext("showSyncChoice('texte', true)", context);
    assert.equal(elements['cloud-upload-local'].textContent, 'Garder la version de cet appareil');
    vm.runInContext("showSyncChoice('texte', false)", context);
    assert.deepEqual([elements['cloud-upload-local'].textContent, elements['cloud-load-remote'].hidden], ['Enregistrer ce séjour en ligne', true]);
    assert.match(sync, /Garder tes changements remplace la version en ligne pour tout le monde\. Prendre la version en ligne écarte tes changements\.', true, 'Garder mes changements'\)/);
});

test('note de l’accueil : la phrase de la situation, et pas de renvoi vers Réglages hors connexion (T100)', () => {
    const note = { hidden: true, dataset: {}, setAttribute() {}, innerHTML: '', textContent: '' };
    const context = vm.createContext({ DEMO_PREVIEW: false, document: { getElementById: () => note }, renderDashboardSummary() {}, actionAttrs: () => '', esc: String, dashboardSyncState: '' });
    vm.runInContext(body(app, 'renderDashboardSyncNotice'), context);
    vm.runInContext("renderDashboardSyncNotice('pending', 'Deux versions du séjour : choisis celle à garder.')", context);
    assert.match(note.innerHTML, /^Deux versions du séjour : choisis celle à garder\..*Voir les réglages/);
    vm.runInContext("renderDashboardSyncNotice('pending', 'Hors connexion · séjour affiché depuis cet appareil.')", context);
    assert.doesNotMatch(note.innerHTML, /Voir les réglages/);
    vm.runInContext("renderDashboardSyncNotice('error', 'Tes modifications ont été refusées en ligne.')", context);
    assert.match(note.innerHTML, /^Tes modifications ont été refusées en ligne\./);
});

test('séjour déjà sur l’appareil : l’accueil montre ses chiffres pendant la vérification en ligne, sans « Chargement… »', () => {
    const note = { hidden: true, dataset: {}, setAttribute() {}, textContent: '' };
    const context = vm.createContext({ DEMO_PREVIEW: false, document: { getElementById: () => note }, renderDashboardSummary() {}, dashboardSyncState: '' });
    vm.runInContext(body(app, 'renderDashboardSyncNotice'), context);
    vm.runInContext("renderDashboardSyncNotice('loading')", context);
    assert.equal(context.dashboardSyncState, 'loading', 'rien à montrer : on attend');
    vm.runInContext("renderDashboardSyncNotice('checking')", context);
    assert.equal(context.dashboardSyncState, 'ready');
    assert.deepEqual([note.hidden, note.textContent], [false, 'Mise à jour des informations du séjour…']);
    assert.match(sync, /if \(savedDraft \|\| restoredFromCache\) setSyncStatus\('Vérification du séjour en ligne…', 'checking'\);/);
});

test('un lien d’invitation change le texte de connexion (T98)', () => {
    for (const [href, expected] of [['https://exemple.test/?invite=abc', /invité·e.*adresse qui a reçu l’invitation/], ['https://exemple.test/', /retrouver tes séjours/]]) {
        const text = vm.runInNewContext(`${body(sync, 'isInviteLink')}${body(sync, 'signInDescription')}signInDescription()`, { URL, window: { location: { href } } });
        assert.match(text, expected);
    }
});
