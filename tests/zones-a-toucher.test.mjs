// T23 (tour complet du 18/12/2026) : beaucoup de boutons et de champs faisaient moins de 44 px au doigt (règle
// d'AGENTS.md). La vraie taille se mesure dans le navigateur ; ici, on garde la règle et les cas particuliers. T30 aussi.
import assert from 'node:assert/strict';
import { readFile } from './aides/lire-site.mjs';
import test from 'node:test';

const read = path => readFile(new URL(`../${path}`, import.meta.url), 'utf8');
const [html, css, appSource] = await Promise.all(['index.html', 'css/epure.css', 'js/app.js'].map(read));

test('44 px sur téléphone, tablette et grand écran tactile, y compris les boutons oubliés du tour', () => {
    const touch = css.split('@media (max-width: 1079px), (pointer: coarse) {').slice(1).join('\n');
    for (const selector of ['.cloud-text-button', '.cloud-action-button', '.payeur-toggle-chip', '.first-trip-step button', '.dashboard-sync-action', '.itinerary-editor-day-select', '.itinerary-editor-close', '.cloud-password-toggle', '.itinerary-editor-row-actions button', '.ep-segmented', '.prep-filter-bar', '.budget-search-field', '.ep-switch::after', '.itinerary-stage-map-link']) {
        assert.ok(touch.includes(selector), selector);
    }
});

test('onglets du bas : texte de 11 px et graisse normale, malgré l’ancien CSS (T24)', async () => {
    const force = await read('css/epure-force.css');
    assert.match(force, /@media \(max-width: 1079px\) \{\s*\.nav-item \{ font-size: 11px !important; font-weight: 500 !important;/);
    assert.match(force, /\.nav-item \.nav-label-compact \{ font-size: inherit !important; font-weight: inherit !important;/);
});

test('« Déjà payé » : la case est dans son étiquette, toute la ligne la coche', () => {
    assert.match(html, /<label class="check-row"><input type="checkbox" id="bud-paid"><span>Déjà payé<\/span><\/label>/);
    assert.match(css, /\.check-row \{[^}]*min-height: 44px/);
});

test('préparatifs d’une étape : bouton rond sans mot qui déborde, au nom clair (T30)', () => {
    const button = appSource.match(/addJourCheckItemGlobal', \[progId\]\)\} aria-label="Ajouter le préparatif"[^>]*>(.*?)<\/button>/);
    assert.ok(button, 'bouton trouvé');
    assert.equal(button[1], '<i class="fa-solid fa-plus" aria-hidden="true"></i>');
});
