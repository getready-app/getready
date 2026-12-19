// T27 (tour complet du 18/12/2026) : des restes de l'ancienne palette verte, et un bleu-vert en mode sombre, étaient encore
// affichés. Le relevé complet se fait dans Chrome ; ces tests gardent les règles qui les remplacent.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const read = async path => (await readFile(new URL(`../${path}`, import.meta.url), 'utf8')).replace(/\/\*[\s\S]*?\*\//g, '');
const [css, force] = await Promise.all(['css/epure.css', 'css/epure-force.css'].map(read));

test('les éléments autrefois verts utilisent les couleurs du thème', () => {
    for (const name of ['.flight-line', '.flight-lookup-submit', '.flight-lookup-result', '.flight-lookup-result-plane', '.flight-lookup-result-copy strong', '.itinerary-editor-day-select > i', '.first-trip-progress', '.info-source-link']) {
        assert.match(css, new RegExp(`\\n${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')} \\{[^}]*var\\(--ep-`), name);
    }
});

test('aucun vert ni bleu-vert écrit en dur dans le design épuré, hors couleurs de réussite', () => {
    const allowed = new Set(['#18794E', '#4CC38A', '#3CCB7F', '#22A35D']);
    const greens = [...`${css}\n${force}`.matchAll(/#[0-9a-f]{6}\b/gi)].map(match => match[0].toUpperCase()).filter(hex => {
        const [r, g, b] = [1, 3, 5].map(index => parseInt(hex.slice(index, index + 2), 16));
        return g > r + 12 && g >= b && !allowed.has(hex);
    });
    assert.deepEqual([...new Set(greens)], []);
});

test('modifier une journée ou une activité sur la page : champs aux couleurs du thème', () => {
    assert.match(force, /:where\(\.itinerary-day-edit, \.itinerary-activity-edit\) :where\(input\) \{ border-color: var\(--ep-line-strong\) !important; color: var\(--ep-ink\) !important; \}/);
});

test('en sombre, champs et cartes prennent le gris du thème, sans passer devant un champ en erreur', () => {
    assert.match(force, /:where\(html\[data-color-mode="dark"\]\) :where\(input[^{]*select, textarea\) \{[^}]*background-color: var\(--ep-surface-2\) !important;/);
    assert.match(force, /:where\(html\[data-color-mode="dark"\]\) :where\(\.card,[^{]*\{[^}]*background-color: var\(--ep-surface\) !important;/);
});
