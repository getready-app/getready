// T25 (tour complet du 18/12/2026) : Font Awesome est chargé hors couche, donc son « display » bat celui d'epure.css.
// Les icônes posées elles-mêmes sur une pastille étaient collées en haut à gauche.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const css = (await readFile(new URL('../css/epure.css', import.meta.url), 'utf8')).replace(/\/\*[\s\S]*?\*\//g, '');
const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(([, selector, body]) => ({ selector: selector.trim().replace(/\s+/g, ' '), body }));

test('les pastilles <i> sont centrées par la variable de Font Awesome', () => {
    const fixed = rules.filter(rule => /--fa-display:\s*(inline-)?grid/.test(rule.body)).map(rule => rule.selector).join(' , ');
    for (const name of ['.nav-item', '.dashboard-trip-card-top', '.prep-inline-add', '.settings-reset-button', '.itinerary-place-copy > div', '.currency-tool-heading', '.expense-info p', '#modal-choose-type', '#modal-choose-info-type', '.itinerary-editor-empty']) {
        assert.ok(fixed.includes(name), name);
    }
});

test('aucune autre pastille <i> ne compte sur un « display » que Font Awesome écrase', () => {
    const known = /\.nav-item i|\.dashboard-trip-card-top i|\.prep-inline-add > i|\.settings-reset-button > i|\.itinerary-place-copy > div i|\.currency-tool-heading > i|\.expense-info p i|#modal-choose-(info-)?type/;
    const forgotten = rules.filter(({ selector, body }) => /(^|[\s>])i$/.test(selector) && /place-items:\s*center/.test(body) && !/--fa-display/.test(body) && !known.test(selector));
    assert.deepEqual(forgotten.map(rule => rule.selector), []);
});

test('la coche de la photo choisie garde sa taille : l’ancien « bottom » ne l’étire plus (T55)', () => {
    assert.match(css, /\.settings-choice-check \{ position: absolute; top: 6px; right: 6px; bottom: auto;/);
});

test('« Réinitialiser l’affichage » n’est plus en rouge, même en sombre (T64)', async () => {
    const force = await readFile(new URL('../css/epure-force.css', import.meta.url), 'utf8');
    assert.match(force, /\n#page-settings \.settings-reset-button > i \{ color: var\(--ep-accent-text\) !important; background: var\(--ep-accent-soft\) !important; \}/);
});
