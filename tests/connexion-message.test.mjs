// T15 (tour complet du 18/12/2026) : le message d'erreur de connexion s'affichait sous le lien de la démo, souvent
// hors de l'écran, et le focus retombait sur la page. Attendu : message juste sous le bouton, amené à l'écran,
// focus dans le champ à corriger. Vraies fonctions de js/firebase-sync.js, faux DOM minimal, aucun appel à Firebase.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import vm from 'node:vm';

const read = path => readFile(new URL(`../${path}`, import.meta.url), 'utf8');
const [syncSource, htmlSource, css] = await Promise.all(['js/firebase-sync.js', 'index.html', 'css/epure.css'].map(read));

function slice(startMarker, endMarker) {
    const start = syncSource.indexOf(startMarker);
    const end = syncSource.indexOf(endMarker, start + startMarker.length);
    assert.ok(start >= 0 && end > start, `${startMarker} introuvable`);
    return syncSource.slice(start, end);
}

function setup({ mode = 'signin', code = null, gateHidden = false } = {}) {
    const doc = { activeElement: null };
    const shown = [];
    const elements = new Map(['cloud-sync-status', 'auth-gate-status', 'auth-gate', 'cloud-auth-email', 'cloud-auth-password', 'cloud-auth-submit'].map(id => [id, {
        id, value: 'x', textContent: '', dataset: {}, attributes: {}, hidden: false, disabled: false,
        setAttribute(name, value) { this.attributes[name] = value; },
        removeAttribute(name) { delete this.attributes[name]; },
        focus() { if (!this.disabled) doc.activeElement = this; },
        scrollIntoView() { shown.push(id); }
    }]));
    elements.get('auth-gate').hidden = gateHidden;
    doc.getElementById = id => elements.get(id) ?? null;
    const answer = async () => { if (code) throw { code }; };
    const context = vm.createContext({
        document: doc, window: {}, mode, auth: {}, setAuthMode() {},
        authSdk: { signInWithEmailAndPassword: answer, createUserWithEmailAndPassword: answer, sendPasswordResetEmail: answer }
    });
    vm.runInContext(`${slice('function setStatus(', '\nfunction setAuthGate(')}\n${slice('function friendlyAuthError(', '\nfunction showSyncChoice(')}`, context);
    const get = id => elements.get(id);
    return { doc, shown, get, run: source => vm.runInContext(source, context), submit: () => vm.runInContext('handleAuthSubmit({ preventDefault() {} })', context) };
}

for (const [name, options, field] of [
    ['mauvais mot de passe', { code: 'auth/invalid-credential' }, 'cloud-auth-password'],
    ['réseau coupé', { code: 'auth/network-request-failed' }, 'cloud-auth-password'],
    ['création : adresse déjà prise', { mode: 'signup', code: 'auth/email-already-in-use' }, 'cloud-auth-email'],
    ['création : mot de passe trop court', { mode: 'signup', code: 'auth/weak-password' }, 'cloud-auth-password'],
    ['mot de passe oublié : trop de tentatives', { mode: 'reset', code: 'auth/too-many-requests' }, 'cloud-auth-email']
]) {
    test(`${name} : message en erreur amené à l’écran, focus et description sur le bon champ`, async () => {
        const app = setup(options);
        app.get('cloud-auth-submit').focus();
        await app.submit();
        assert.ok(app.get('auth-gate-status').textContent);
        assert.equal(app.get('auth-gate-status').dataset.state, 'error');
        assert.equal(app.doc.activeElement.id, field);
        assert.equal(app.get(field).attributes['aria-describedby'], 'auth-gate-status');
        assert.equal(app.shown.at(-1), 'auth-gate-status');
        assert.equal(app.get('cloud-auth-submit').disabled, false);

        app.run(`setStatus('Connexion…')`);
        assert.equal(app.get('auth-gate-status').dataset.state, '');
        assert.deepEqual(app.get(field).attributes, {}, 'le champ n’est plus décrit par l’ancien message');
    });
}

test('connexion réussie : aucun focus ni défilement imposé', async () => {
    const app = setup();
    await app.submit();
    assert.deepEqual([app.doc.activeElement, app.shown], [null, []]);
});

test('panne au démarrage : le message est amené à l’écran, sans déplacer le focus', () => {
    const app = setup();
    app.run(`setStatus('Firebase est indisponible.', 'error')`);
    assert.deepEqual([app.doc.activeElement, app.shown], [null, ['auth-gate-status']]);
});

test('erreur de synchronisation une fois connecté : l’écran de connexion masqué ne bouge pas', () => {
    const app = setup({ gateHidden: true });
    app.run(`setStatus('Refusé.', 'error')`);
    assert.deepEqual([app.doc.activeElement, app.shown], [null, []]);
});

test('le champ actif garde son contour : la règle :focus est aussi précise que celle du champ', () => {
    const clean = css.replace(/\/\*[\s\S]*?\*\//g, '');
    const rules = [...clean.matchAll(/:is\(\.modal, \.app-dialog, \.auth-gate, #firebase-account-panel[^{]*\{[^}]*\}/g)].map(match => match[0].replace(/\s+/g, ' '));
    const base = rules.find(rule => /box-shadow: none/.test(rule)), focus = rules.find(rule => /:focus \{/.test(rule));
    assert.equal(focus.split(':focus {')[0], base.split(' {')[0]);
    assert.match(focus, /box-shadow: var\(--ep-ring\)/);
});

test('le message est dans la colonne du formulaire, juste sous le bouton principal', () => {
    const slot = htmlSource.slice(htmlSource.indexOf('id="auth-gate-form-slot"'), htmlSource.indexOf('class="auth-gate-or"'));
    assert.match(slot, /id="auth-gate-status" role="status" aria-live="polite"/);
    assert.equal(htmlSource.match(/id="auth-gate-status"/g).length, 1);
    const order = selector => Number(css.slice(css.indexOf(selector)).match(/order:\s*(\d+)/)[1]);
    assert.ok(order('.auth-gate #cloud-auth-submit {') < order('.auth-gate-status { order'));
    // Même rang que « Mot de passe oublié ? » : le message, premier dans le HTML, passe devant.
    assert.equal(order('.auth-gate-status { order'), order('.auth-gate #cloud-auth-back {'));
    assert.match(css, /\.auth-gate \.cloud-auth-form:not\(\[hidden\]\) \{ display: contents; \}/);
    assert.match(css, /\.auth-gate-status \{[^}]*scroll-margin-block: 16px 44px;/, 'un message sur deux lignes reste entier à l’écran');
});
