// Photo de l'écran de connexion au choix (demande de Mohamed, 19/12/2026) : le Fuji par défaut, une photo personnelle
// gardée dans l'appareil. Le vrai parcours est vérifié dans Chrome et dans Safari.
import assert from 'node:assert/strict';
import { readFile } from './aides/lire-site.mjs';
import test, { beforeEach } from 'node:test';

const read = path => readFile(new URL(`../${path}`, import.meta.url), 'utf8');
const [html, css, app, source] = await Promise.all(['index.html', 'css/epure.css', 'js/app.js', 'js/photo-connexion.js'].map(read));

// --- Faux navigateur, réduit à ce que lit js/photo-connexion.js ---
const stored = new Map();
const marks = new Map();
let failWrites = false;
let beforeCommit = null;
const classes = new Set();
const styles = new Map();
const makeButton = () => ({ hidden: true, disabled: false, focused: 0, setAttribute() {}, focus() { this.focused += 1; } });
let picks, resets;

globalThis.localStorage = { getItem: key => marks.get(key) ?? null, setItem: (key, value) => marks.set(key, value), removeItem: key => marks.delete(key) };
globalThis.document = {
    documentElement: {
        classList: { toggle: (name, on) => (on ? classes.add(name) : classes.delete(name)) },
        style: { setProperty: (name, value) => styles.set(name, value), removeProperty: name => styles.delete(name) }
    },
    querySelectorAll: selector => (selector.includes('reset') ? resets : picks),
    getElementById: () => null
};
globalThis.Image = class { naturalWidth = 800; naturalHeight = 600; async decode() { if (this.broken) throw new Error('illisible'); } };
globalThis.indexedDB = {
    open() {
        const request = {};
        queueMicrotask(() => {
            request.result = {
                close() {},
                transaction() {
                    const current = {};
                    const done = value => { const r = { result: value }; queueMicrotask(() => { beforeCommit?.(); failWrites ? current.onabort() : current.oncomplete(); }); return r; };
                    current.objectStore = () => ({
                        get: key => done(stored.get(key)),
                        put: (value, key) => { if (!failWrites) stored.set(key, value); return done(); },
                        delete: key => { stored.delete(key); return done(); }
                    });
                    return current;
                }
            };
            request.onsuccess();
        });
        return request;
    }
};
const messages = [];
globalThis.window = { alert: text => messages.push(text) }; // js/dialogs.js sans <dialog> : message du navigateur
const { resetLoginPhoto, restoreLoginPhoto, setLoginPhoto } = await import('../js/photo-connexion.js');
const choose = (name = 'plage.png', type = 'image/png') => ({ value: name, files: [new File(['octets'], name, { type })] });

beforeEach(() => {
    stored.clear(); marks.clear(); classes.clear(); styles.clear(); messages.length = 0;
    failWrites = false; beforeCommit = null;
    picks = [makeButton(), makeButton()];
    resets = [makeButton(), makeButton()];
});

test('photo choisie : affichée, gardée dans l’appareil et retrouvée au démarrage suivant', async () => {
    const input = choose();
    await setLoginPhoto(input);
    assert.equal(input.value, '', 'la même photo peut être choisie de nouveau');
    assert.ok(classes.has('has-login-photo') && /^url\("blob:/.test(styles.get('--login-photo')));
    assert.ok(resets.every(button => !button.hidden), '« Photo d’origine » proposée sur les deux écrans');
    assert.ok(picks.every(button => !button.disabled));

    const firstUrl = styles.get('--login-photo');
    styles.clear();
    await restoreLoginPhoto();
    assert.match(styles.get('--login-photo'), /^url\("blob:/);
    assert.notEqual(styles.get('--login-photo'), firstUrl);
    assert.equal(Buffer.from(stored.get('connexion').data).toString(), 'octets');
});

test('photo d’origine : le Fuji revient, plus rien n’est gardé, le focus ne se perd pas', async () => {
    await setLoginPhoto(choose());
    const neighbour = makeButton();
    await resetLoginPhoto({ parentElement: { querySelector: () => neighbour } });
    assert.equal(neighbour.focused, 1);
    assert.equal(classes.size + styles.size + marks.size + stored.size, 0);
    assert.ok(resets.every(button => button.hidden));
});

test('photo d’origine remise pendant l’enregistrement d’une autre : c’est elle qui reste', async () => {
    let asked = false;
    beforeCommit = () => { if (!asked) { asked = true; void resetLoginPhoto(); } };
    await setLoginPhoto(choose());
    assert.equal(classes.has('has-login-photo'), false);
    assert.equal(marks.size, 0, 'pas de retour au prochain démarrage');
});

test('photo effacée par le navigateur : retour au Fuji ; simple panne de lecture : le choix n’est pas oublié', async () => {
    marks.set('getready_login_photo', '1');
    classes.add('has-login-photo');
    failWrites = true;
    await restoreLoginPhoto();
    assert.equal(classes.size, 0, 'jamais un cadre vide');
    assert.equal(marks.size, 1);
    failWrites = false;
    await restoreLoginPhoto();
    assert.equal(marks.size, 0);
});

test('fichier refusé ou appareil plein : la photo affichée avant ne change pas', async () => {
    await setLoginPhoto(choose());
    const before = styles.get('--login-photo');
    await setLoginPhoto(choose('billet.pdf', 'application/pdf'));
    failWrites = true;
    await setLoginPhoto(choose('autre.png'));
    assert.equal(styles.get('--login-photo'), before);
    assert.ok(picks.every(button => !button.disabled), 'on peut réessayer');
    assert.equal(messages.length, 2);
    assert.match(messages[0], /Choisis une image/);
    assert.match(messages[1], /n’a pas pu garder la photo/);
});

test('rien ne part en ligne, et aucun compte n’est concerné', () => {
    assert.doesNotMatch(source, /\bfetch\(|XMLHttpRequest|sendBeacon|https?:\/\/|firebase|appData|saveToCloud|saveToLocalStorage/i);
});

test('boutons sur l’écran de connexion et dans Réglages ; le Fuji reste la photo par défaut', () => {
    const gate = html.slice(html.indexOf('id="auth-gate"'), html.indexOf('</section>'));
    const settings = html.slice(html.indexOf('settings-login-photo'), html.indexOf('data-action="resetAppearance"'));
    for (const part of [gate, settings]) {
        assert.match(part, /data-action="pickLoginPhoto"/);
        assert.match(part, /data-action="resetLoginPhoto"[^>]* hidden>/);
    }
    assert.match(settings, /Gardée sur cet appareil\. Toute personne qui ouvre GetReady ici peut la voir\./);
    assert.match(html, /<input type="file" id="login-photo-input" accept="image\/\*"[^>]*data-action="setLoginPhoto" data-action-event="change" data-action-target hidden>/);
    for (const action of ['pickLoginPhoto', 'setLoginPhoto', 'resetLoginPhoto']) assert.ok(app.includes(`\n    ${action},`), action);
    assert.match(css, /\.auth-gate-visual \{[^}]*fuji-sakura\.webp/);
    assert.ok(html.indexOf('getready_login_photo') < html.indexOf('<link rel="stylesheet"'), 'repère lu avant l’affichage : pas de Fuji en attendant la photo');
});
