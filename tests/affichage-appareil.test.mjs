// T9 (tour complet du 18/12/2026) : le mode sombre et les animations étaient enregistrés dans le séjour. Ils changeaient
// avec le séjour ouvert et partaient chez les autres membres. Attendu : un choix propre à l'appareil.
import assert from 'node:assert/strict';
import { readFile } from './aides/lire-site.mjs';
import test from 'node:test';
import vm from 'node:vm';

const read = path => readFile(new URL(`../${path}`, import.meta.url), 'utf8');
const [appSource, epure, force] = await Promise.all(['js/app.js', 'css/epure.css', 'css/epure-force.css'].map(read));
const KEY = 'getready_appearance';

function setup({ preferences = {}, stored = null, demo = false, brokenStorage = false } = {}) {
    const storage = new Map(stored ? [[KEY, typeof stored === 'string' ? stored : JSON.stringify(stored)]] : []);
    const listeners = {}, html = { dataset: {} }, classes = new Set(), saves = [];
    const hint = {}, motionSwitch = {};
    const context = vm.createContext({
        appData: { preferences: { background: 'tokyo', ...preferences } }, DEMO_PREVIEW: demo, TRAVEL_BACKGROUNDS: { tokyo: {}, journey: {} },
        getAutomaticTravelBackground: () => ({ key: 'journey', destination: '' }), saveToLocalStorage: () => saves.push(1),
        localStorage: {
            getItem(key) { if (brokenStorage) throw new Error('bloqué'); return storage.get(key) ?? null; },
            setItem(key, value) { if (brokenStorage) throw new Error('bloqué'); storage.set(key, value); }
        },
        window: { matchMedia: () => ({ matches: false }), addEventListener(type, listener) { listeners[type] = listener; } },
        document: {
            documentElement: html, body: { dataset: {}, classList: { toggle(name, on) { if (on) classes.add(name); else classes.delete(name); }, contains: name => classes.has(name) } },
            querySelector: () => null, querySelectorAll: () => [], getElementById: id => ({ 'settings-motion-hint': hint, 'settings-motion-switch': motionSwitch })[id] || null
        }
    });
    const part = (from, to) => appSource.slice(appSource.indexOf(from), appSource.indexOf(to, appSource.indexOf(from)));
    vm.runInContext([part('const APPEARANCE_STORAGE_KEY', '\nfunction setTravelBackground('), part('function markTravelBackground(', '\nfunction savePendingTravelBackground('), part('function setColorMode(', '\nfunction toggleSidebar('), part('function setMotionPreference(', '\nfunction setTripBackupFeedback(')].join('\n'), context);
    const run = code => vm.runInContext(code, context);
    const open = (next = {}) => { context.appData = { preferences: next }; run('applyAppearancePreferences()'); };
    const shown = () => [html.dataset.colorPreference, classes.has('reduce-motion') ? 'réduites' : 'activées'];
    run('applyAppearancePreferences()');
    return { context, storage, listeners, saves, hint, motionSwitch, run, open, shown, device: () => JSON.parse(storage.get(KEY) ?? 'null') };
}

test('le choix reste le même quand on change de séjour, et n’est jamais écrit dans le séjour', () => {
    const app = setup();
    app.run(`setColorMode('dark'); toggleMotionPreference({ checked: false })`);
    assert.deepEqual(app.shown(), ['dark', 'réduites']);
    assert.deepEqual(JSON.parse(JSON.stringify(app.context.appData.preferences)), { background: 'tokyo' }, 'séjour inchangé');
    assert.deepEqual(app.saves, [], 'rien à envoyer aux autres membres');
    app.open({ colorMode: 'light', motion: 'system' }); // séjour d'un membre resté sur l'ancienne version
    assert.deepEqual(app.shown(), ['dark', 'réduites']);
    assert.deepEqual(app.device(), { colorMode: 'dark', motion: 'reduced' });
});

test('premier démarrage : l’appareil garde ce qu’il affichait, une seule fois ; l’ancienne valeur reste dans le séjour', () => {
    const app = setup({ preferences: { colorMode: 'dark', reduceMotion: true } });
    assert.deepEqual(app.shown(), ['dark', 'réduites']);
    assert.deepEqual(app.device(), { colorMode: 'dark', motion: 'reduced' });
    assert.equal(app.context.appData.preferences.colorMode, 'dark');

    const fresh = setup();
    assert.deepEqual(fresh.device(), { colorMode: 'auto', motion: 'system' });
    fresh.open({ colorMode: 'dark' });
    assert.deepEqual(fresh.shown(), ['auto', 'activées'], 'le séjour ouvert ensuite n’impose rien');
});

test('démo, stockage bloqué ou abîmé : l’appli s’affiche, et la démo n’enregistre rien d’elle-même', () => {
    assert.equal(setup({ demo: true }).device(), null);
    const blocked = setup({ brokenStorage: true });
    blocked.run(`setColorMode('dark')`);
    assert.deepEqual(blocked.shown(), ['dark', 'activées'], 'valable jusqu’au rechargement');
    assert.deepEqual(setup({ stored: '{abîmé' }).shown(), ['auto', 'activées']);
    assert.deepEqual(setup({ stored: { colorMode: 'violet' } }).shown(), ['auto', 'activées']);
});

test('réinitialiser l’affichage ne touche pas à la photo du séjour ; un autre onglet suit le changement', () => {
    const app = setup({ stored: { colorMode: 'dark', motion: 'reduced' } });
    app.run('resetAppearance()');
    assert.deepEqual(app.shown(), ['auto', 'activées']);
    assert.equal(app.context.appData.preferences.background, 'tokyo');
    assert.deepEqual(app.saves, []);
    app.storage.set(KEY, JSON.stringify({ colorMode: 'light', motion: 'system' }));
    app.listeners.storage({ key: KEY, newValue: app.storage.get(KEY) });
    assert.deepEqual(app.shown(), ['light', 'activées']);
});

test('le texte sous « Animations » suit l’interrupteur (T63) ; « Réinitialiser » n’est plus en rouge (T64)', () => {
    const app = setup();
    assert.match(app.hint.textContent, /^Activées/);
    app.run('toggleMotionPreference({ checked: false })');
    assert.deepEqual([app.hint.textContent, app.motionSwitch.checked], ['Réduites sur cet appareil.', false]);
    for (const css of [epure, force]) assert.doesNotMatch(css, /\.settings-reset-button[^{]*\{[^}]*--ep-danger/);
});
