// Étape 8 (design unifié) : une seule échelle de textes, de graisses et d'arrondis dans le design épuré. Avant : 29 tailles
// de texte affichées, 9 graisses et 6 arrondis de cartes.
import assert from 'node:assert/strict';
import { readFile } from './aides/lire-site.mjs';
import test from 'node:test';

const read = async path => (await readFile(new URL(`../${path}`, import.meta.url), 'utf8')).replace(/\/\*[\s\S]*?\*\//g, '');
const [css, force, app, html] = await Promise.all(['css/epure.css', 'css/epure-force.css', 'js/app.js', 'index.html'].map(read));
const all = (source, pattern) => [...source.matchAll(pattern)].map(match => Number(match[1]));

test('tailles de texte : seulement celles de l’échelle (11 px : onglets du bas, T24)', () => {
    const scale = new Set([0, 12, 13, 14, 15, 16, 17, 20, 22, 28, 30, 34]);
    const outside = all(css, /font-size:\s*([\d.]+)px/g).filter(size => size < 35 && !scale.has(size));
    assert.deepEqual([...new Set(outside)], []);
    assert.deepEqual([...new Set(all(force, /font-size:\s*([\d.]+)px/g).filter(size => size < 35 && !scale.has(size)))], [11]);
});

test('graisses : 400, 500, 600, 700', () => {
    const weights = new Set(all(`${css}\n${force}`, /font-weight:\s*(\d+)/g));
    assert.deepEqual([...weights].filter(weight => ![400, 500, 600, 700].includes(weight)), []);
});

test('aucune taille ni graisse écrite en dur dans la page ou dans le code', () => {
    assert.doesNotMatch(html, /style="[^"]*font-(size|weight)/);
    assert.doesNotMatch(app, /style="[^"]*font-(size|weight)/);
});
