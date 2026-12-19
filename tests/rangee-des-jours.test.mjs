// T13 (tour complet du 18/12/2026) : le texte masqué « N activités » (position: absolute) n'avait aucun parent positionné
// dans la rangée des jours. Il échappait à son défilement : page de 700 px sur un écran de 375 avec un séjour de 8 jours.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const css = await readFile(new URL('../css/epure.css', import.meta.url), 'utf8');

test('le texte masqué reste dans sa carte, et la rangée défile dans son cadre', () => {
    assert.match(css, /#page-programme \.itinerary-date-activity-count \{ position: absolute;/);
    assert.match(css, /#page-programme \.itinerary-date-card \{[^}]*position: relative;/);
    assert.match(css, /\n\.itinerary-date-rail \{[^}]*overflow-x: auto;/);
});
