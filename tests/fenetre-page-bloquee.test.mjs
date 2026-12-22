// T74 (tour complet du 18/12/2026) : derrière une fenêtre ouverte, la page restait atteignable au clavier et au lecteur
// d'écran. Elle devient inerte, et redevient libre dès que la fenêtre commence à se fermer.
import assert from 'node:assert/strict';
import { readFile } from './aides/lire-site.mjs';
import test from 'node:test';
import vm from 'node:vm';

const app = await readFile(new URL('../js/app.js', import.meta.url), 'utf8');
function body(name) {
    const start = app.indexOf(`function ${name}(`);
    assert.ok(start >= 0, name);
    return app.slice(start, app.indexOf('\n}\n', start) + 3);
}

test('page et menu inertes tant qu’une fenêtre est ouverte, libres ensuite', () => {
    const main = { inert: false }, menu = { inert: false };
    let open = null;
    const context = vm.createContext({ placeUndoToast() {}, document: { getElementById: () => main, querySelector: selector => (selector === '.nav-bar' ? menu : open) } });
    vm.runInContext(body('lockPageBehindModal'), context);
    open = {};
    vm.runInContext('lockPageBehindModal()', context);
    assert.deepEqual([main.inert, menu.inert], [true, true]);
    open = null;
    vm.runInContext('lockPageBehindModal()', context);
    assert.deepEqual([main.inert, menu.inert], [false, false]);
});

test('le verrou suit l’ouverture, le début et la fin de la fermeture, avant de rendre le focus', () => {
    assert.match(body('openModal'), /classList\.add\('active'\);\s*lockPageBehindModal\(\);/);
    const close = body('closeModal');
    assert.match(close, /classList\.add\('is-closing'\);\s*lockPageBehindModal\(\);/);
    assert.ok(close.indexOf('lockPageBehindModal()') < close.indexOf('returnFocusElement'), 'page libre avant le retour du focus');
    assert.match(body('lockPageBehindModal'), /\.modal\.active:not\(\.is-closing\)/);
});

test('double appui : une fenêtre fermée ou en train de se fermer n’enregistre pas une seconde fois', () => {
    const start = app.indexOf("for (const eventType of ['click', 'change', 'input', 'keydown'])");
    const listeners = {};
    const done = [];
    class Element {
        constructor(classes) { this.dataset = { action: 'save' }; this.modal = classes && { classList: { contains: name => classes.includes(name) } }; }
        closest(selector) { return selector === '.modal' ? this.modal : this; }
        contains() { return true; }
        hasAttribute() { return true; }
    }
    vm.runInNewContext(app.slice(start, app.indexOf('\n}\n', start) + 2), {
        Element, document: { addEventListener(type, listener) { listeners[type] = listener; } }, dispatchAction(event) { done.push(event.name); }
    });
    for (const [name, classes] of [['page', null], ['ouverte', ['active']], ['se ferme', ['active', 'is-closing']], ['fermée', []]]) listeners.click({ type: 'click', name, target: new Element(classes) });
    assert.deepEqual(done, ['page', 'ouverte']);
});

// Lot 1e (22/12/2026) : les fenêtres sont de vrais <dialog>.
const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');

test('28 fenêtres <dialog>, chacune nommée ; plus aucune fausse fenêtre en <div>', () => {
    const fenetres = [...html.matchAll(/<dialog class="modal" id="(modal-[a-z-]+)"([^>]*)>/g)];
    assert.equal(fenetres.length, 28);
    assert.equal((html.match(/<\/dialog>/g) || []).length, 28);
    for (const [, id, attributs] of fenetres) {
        const titre = attributs.match(/aria-labelledby="([^"]+)"/)?.[1];
        assert.ok(titre && html.includes(`id="${titre}"`), id);
    }
    assert.doesNotMatch(html, /class="modal"[^>]*role="dialog"|<div class="modal"/);
});

test('ouverture et fermeture par le navigateur : une seule fois, et sans <dialog> la classe suffit', () => {
    const context = vm.createContext({ undoToastHasFocus: () => false, document: { activeElement: null } });
    vm.runInContext(body('showNatively') + body('closeNatively'), context);
    const appels = [];
    const modal = { open: false, isConnected: true, showModal() { appels.push('ouvre'); this.open = true; }, close() { appels.push('ferme'); this.open = false; } };
    context.modal = modal; context.ancien = { isConnected: true };
    vm.runInContext('showNatively(modal); showNatively(modal); closeNatively(modal); closeNatively(modal); showNatively(ancien); closeNatively(ancien);', context);
    assert.deepEqual(appels, ['ouvre', 'ferme']);
    assert.match(body('openModal'), /lockPageBehindModal\(\);\s*showNatively\(modal\);/);
    assert.ok(body('closeModal').indexOf('closeNatively(modal)') < body('closeModal').indexOf("classList.add('is-closing')"), 'le navigateur libère la page dès le début de la fermeture');
});

test('bandeau « Annuler » : dans la fenêtre ouverte, puis de retour dans la page, sans perdre le focus', () => {
    const page = { nom: 'page', append(x) { x.parentElement = this; } }, fenetre = { nom: 'fenêtre', append(x) { x.parentElement = this; } };
    const bouton = { focus() { this.n = (this.n || 0) + 1; } };
    const toast = { parentElement: page, contains: x => x === bouton };
    let ouverte = fenetre;
    const context = vm.createContext({ document: { activeElement: bouton, body: page, getElementById: () => toast, querySelector: () => ouverte } });
    vm.runInContext(body('placeUndoToast'), context);
    vm.runInContext('placeUndoToast(); placeUndoToast();', context);
    assert.equal(toast.parentElement, fenetre);
    assert.equal(bouton.n, 1, 'déplacé une seule fois, focus rendu');
    ouverte = null;
    vm.runInContext('placeUndoToast()', context);
    assert.equal(toast.parentElement, page);
});

test('Échap et geste « retour » : fermés par l’appli, jamais pour un choix de fichier abandonné', () => {
    const ajout = body('addModalCloseButtons');
    assert.match(ajout, /addEventListener\('cancel', event => \{\s*if \(event\.target !== modal\) return;\s*event\.preventDefault\(\);\s*closeModal\(modal\.id\);/);
    assert.match(ajout, /addEventListener\('close', event => \{\s*if \(event\.target === modal && !modal\.open\) closeModal\(modal\.id\);/);
});
