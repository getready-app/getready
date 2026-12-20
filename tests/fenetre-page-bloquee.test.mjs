// T74 (tour complet du 18/12/2026) : derrière une fenêtre ouverte, la page restait atteignable au clavier et au lecteur
// d'écran. Elle devient inerte, et redevient libre dès que la fenêtre commence à se fermer.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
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
    const context = vm.createContext({ document: { getElementById: () => main, querySelector: selector => (selector === '.nav-bar' ? menu : open) } });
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
