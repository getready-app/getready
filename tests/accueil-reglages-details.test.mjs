// Petits défauts de l'accueil, du carnet et des réglages (tour complet du 18/12/2026).
import assert from 'node:assert/strict';
import { readFile } from './aides/lire-site.mjs';
import test from 'node:test';
import vm from 'node:vm';

const read = path => readFile(new URL(`../${path}`, import.meta.url), 'utf8');
const [app, html, css] = await Promise.all(['js/app.js', 'index.html', 'css/epure.css'].map(read));
function body(name) {
    const start = app.indexOf(`function ${name}(`);
    assert.ok(start >= 0, name);
    return app.slice(start, app.indexOf('\n}\n', start) + 3);
}

test('photo du séjour : « Annuler » ne change rien, « Enregistrer » l’applique une fois (T54)', () => {
    const context = vm.createContext({ TRAVEL_BACKGROUNDS: { tokyo: {}, coast: {} }, appData: { preferences: { background: 'auto' } }, document: { querySelectorAll: () => [] } });
    vm.runInContext(`let pendingTravelBackground = null;${['setTravelBackground', 'markTravelBackground', 'savePendingTravelBackground'].map(body).join('')}`, context);
    vm.runInContext("setTravelBackground('tokyo')", context);
    assert.equal(context.appData.preferences.background, 'auto', 'choisir ne suffit pas');
    assert.equal(vm.runInContext('savePendingTravelBackground()', context), true);
    assert.equal(context.appData.preferences.background, 'tokyo');
    assert.equal(vm.runInContext('savePendingTravelBackground()', context), false, 'rien à refaire');
    vm.runInContext("setTravelBackground('inconnue')", context);
    assert.equal(vm.runInContext('savePendingTravelBackground()', context), false);
    assert.match(body('openEditTripModal'), /pendingTravelBackground = null;/, 'rouvrir oublie un choix annulé');
});

test('séjour d’un jour : une seule date (T65)', () => {
    const label = vm.runInNewContext(`${body('tripRangeLabel')}tripRangeLabel`);
    assert.equal(label('12 janv.', '12 janv. 2027', true), '12 janv. 2027');
    assert.equal(label('12 janv.', '14 janv. 2027', false), '12 janv. — 14 janv. 2027');
});

test('suppressions : une seule forme, « Supprimé : … » (T43)', () => {
    const messages = [...app.matchAll(/deleteWithUndo\((?!message,|message, )([^\n]*?), (?:\[|keys)/g)].map(match => match[1]).filter(text => !text.startsWith('message'));
    assert.ok(messages.length >= 8, String(messages.length));
    // « Déplacé au … » et « Placée au … » (une envie mise dans une journée) annulent un déplacement, pas une suppression.
    for (const message of messages.filter(text => !text.startsWith('`Déplacé au ') && !text.startsWith('`Placée au '))) assert.match(message, /Supprimé : /, message);
});

test('messages d’export vidés dès que le séjour change ou est modifié (T42)', () => {
    const texts = { 'calendar-export-status': { textContent: '12 éléments exportés' }, 'billet-export-status': { textContent: '3 réservations exportées' } };
    vm.runInNewContext(`${body('clearExportMessages')}clearExportMessages()`, { document: { getElementById: id => texts[id] || null } });
    assert.deepEqual(Object.values(texts).map(item => item.textContent), ['', '']);
    for (const name of ['saveToLocalStorage', 'refreshAllUI']) assert.match(body(name), /clearExportMessages\(\)/, name);
});

test('carnet : un bouton d’ajout dans Réservations et dans Infos utiles, et une phrase quand c’est vide (T44)', () => {
    assert.match(html, /data-notebook-panel="reservations" data-action="openAddBilletModal"/);
    assert.match(html, /data-notebook-panel="infos" data-action="openAddInfoModal"/);
    assert.match(body('renderInfos'), /Aucune info pour le moment/);
});

test('copie de secours : nom GetReady, anciennes copies toujours lisibles (T62)', () => {
    assert.match(app, /\$\{safeTitle\}-getready\.json/);
    assert.doesNotMatch(app, /sauvegarde Cap Commun/);
    assert.match(app, /backup\?\.format === 'cap-commun-backup'/);
});

test('écran de connexion : la marque n’est plus un lien vide (T53) ; écran d’attente : pas de pastille dans Réglages (T52)', () => {
    assert.match(html, /<div class="brand-lockup auth-gate-brand" role="img"/);
    assert.match(css, /body\[data-page="settings"\] #main-content\.is-trip-waiting::before \{ display: none; \}/);
    assert.match(html, /<meta name="mobile-web-app-capable" content="yes">/);
});
