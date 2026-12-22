// Essai dans Safari sur iPhone (19/12/2026) : le clavier cachait « Enregistrer », les listes faisaient 28 px de haut, le
// montant ouvrait un clavier de symboles et les coins du bas des fenêtres laissaient voir le fond.
import assert from 'node:assert/strict';
import { readFile } from './aides/lire-site.mjs';
import test from 'node:test';
import vm from 'node:vm';

const read = path => readFile(new URL(`../${path}`, import.meta.url), 'utf8');
const [app, html, css, force] = await Promise.all(['js/app.js', 'index.html', 'css/epure.css', 'css/epure-force.css'].map(read));
const start = app.indexOf('const KEYBOARD_MIN_HEIGHT');
const code = app.slice(start, app.indexOf('\nfunction watchKeyboard', start));

function phone(innerHeight = 720) {
    const attributes = new Map(), styles = new Map(), scrolled = [];
    const root = {
        hasAttribute: name => attributes.has(name), setAttribute: (name, value) => attributes.set(name, value), removeAttribute: name => attributes.delete(name),
        style: { setProperty: (name, value) => styles.set(name, value), removeProperty: name => styles.delete(name) }
    };
    const view = { height: innerHeight, offsetTop: 0, scale: 1 };
    const field = { closest: () => ({}), scrollIntoView: options => scrolled.push(options.block) };
    const context = vm.createContext({ window: { innerHeight, visualViewport: view }, document: { documentElement: root, activeElement: field } });
    vm.runInContext(code, context);
    return { view, attributes, styles, scrolled, follow: () => vm.runInContext('followKeyboard()', context) };
}

test('clavier ouvert : sa hauteur et le décalage de l’écran sont mesurés, le champ reste visible', () => {
    const p = phone();
    p.view.height = 400; p.follow();
    assert.deepEqual([p.attributes.get('data-keyboard'), p.styles.get('--ep-keyboard'), p.styles.get('--ep-view-top')], ['ouvert', '320px', '0px']);
    p.view.offsetTop = 40; p.follow();
    assert.deepEqual([p.styles.get('--ep-keyboard'), p.styles.get('--ep-view-top')], ['280px', '40px']);
    assert.deepEqual(p.scrolled, ['nearest'], 'une seule fois, à l’ouverture');
});

test('clavier fermé : tout est remis à zéro', () => {
    const p = phone();
    p.view.height = 400; p.follow();
    p.view.height = 720; p.follow();
    assert.equal(p.attributes.size + p.styles.size, 0);
});

test('barre du navigateur ou page agrandie avec deux doigts : pas pris pour un clavier', () => {
    const p = phone();
    p.view.height = 640; p.follow();
    assert.equal(p.attributes.size, 0);
    p.view.height = 360; p.view.scale = 2; p.follow();
    assert.equal(p.attributes.size, 0);
});

test('téléphone couché : les boutons ne restent pas collés, le champ garde la place', () => {
    const p = phone(390);
    p.view.height = 160; p.follow();
    assert.equal(p.attributes.get('data-keyboard'), 'serre');
    assert.deepEqual(p.scrolled, ['start'], 'le champ se place en haut du peu de place qui reste');
    assert.match(css, /data-keyboard="serre"\][^{]*\.modal-buttons:last-of-type \{ position: static; \}/);
});

test('navigateur sans visualViewport : aucune erreur', () => {
    const context = vm.createContext({ window: {}, document: {} });
    vm.runInContext(`${code}; followKeyboard()`, context);
});

test('listes déroulantes : dessinées par l’appli, donc à la bonne hauteur dans Safari', () => {
    const rule = force.match(/\nselect \{[^}]*\}/)?.[0] || '';
    for (const part of [/-webkit-appearance: none !important/, /[^-]appearance: none !important/, /background-image: url\(/, /padding-right: 34px/]) assert.match(rule, part);
});

test('montants et parts : pavé de chiffres', () => {
    for (const source of [html, app]) {
        for (const [field] of source.matchAll(/<input type="number"[^>]*>?/g)) assert.match(field, /inputmode="decimal"/, field);
    }
});

test('feuille du bas : coins du bas droits sur téléphone', () => {
    const last = css.lastIndexOf('.modal-content { border-radius: 24px 24px 0 0; }');
    assert.ok(last > css.lastIndexOf('padding: 22px 22px 20px; border-radius: 24px; }'));
});

test('clavier ouvert : la feuille continue derrière, rien de la page ne se voit entre les deux', () => {
    assert.match(css, /:root\[data-keyboard\] \.modal-content \{ box-shadow: 0 100vh 0 0 var\(--ep-surface\); \}/);
    assert.match(css, /:root\[data-keyboard\] body:has\(\.modal\.active\) #main-content \{ visibility: hidden; \}/);
    assert.doesNotMatch(html.slice(html.indexOf('id="main-content"'), html.indexOf('</main>')), /class="modal[" ]/, 'aucune fenêtre dans la page effacée');
});

test('notes : chaque grande zone de texte a sa hauteur et ses marges', () => {
    for (const [, id] of html.matchAll(/<textarea id="([^"]+)"/g)) assert.match(css, new RegExp(`#${id}[^{]*\\{ min-height: 88px`), id);
});

test('liste « Mode » de l’itinéraire : 16 px au doigt, sinon Safari agrandit la page', () => {
    assert.match(css, /@media \(max-width: 1079px\), \(pointer: coarse\) \{ #page-programme \.itinerary-route-mode \{ font-size: 16px; \} \}/);
});

test('téléphone couché : pages hors de l’encoche, fenêtres pas plus hautes que la partie visible', () => {
    for (const side of ['left', 'right']) assert.match(css, new RegExp(`\\n    padding-${side}: max\\(0px, calc\\(env\\(safe-area-inset-${side}`));
    assert.match(css, /\(min-width: 601px\) \{ \.modal-content \{ max-height: min\(88vh, 860px, calc\(100dvh - 36px\)\); \} \}/);
});
