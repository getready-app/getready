// Rien ne défile sur les côtés (demande de Mohamed, 19/12/2026) : pages et fenêtres défilent de haut en bas seulement.
// Dans Safari, le champ date invisible (131 px) du petit bouton calendrier (44 px) faisait glisser six fenêtres ; Chrome ne
// le montrait pas. Les mesures réelles sont faites dans Chrome et dans Safari (voir docs/JOURNAL.md).
import assert from 'node:assert/strict';
import { readFile } from './aides/lire-site.mjs';
import test from 'node:test';

const [epure, base, force, app] = await Promise.all(['css/epure.css', 'css/base.css', 'css/epure-force.css', 'js/app.js'].map(path => readFile(new URL(`../${path}`, import.meta.url), 'utf8')));

test('T13 — le texte masqué « N activités » reste dans sa carte', () => {
    assert.match(epure, /#page-programme \.itinerary-date-activity-count \{ position: absolute;/);
    assert.match(epure, /#page-programme \.itinerary-date-card \{[^}]*position: relative;/);
});

test('étapes, jours et listes de préparatifs passent à la ligne au lieu de défiler', () => {
    for (const rule of [/\n\.itinerary-city-carousel \{[^}]*flex-wrap: wrap;/, /\n\.itinerary-date-rail \{[^}]*flex-wrap: wrap;/, /\n#page-checklist \.checklist-selector-bar \{[^}]*flex-wrap: wrap;/]) assert.match(epure, rule);
});

test('aucune zone n’est faite pour défiler sur les côtés', () => {
    for (const css of [epure, base, force]) {
        assert.doesNotMatch(css, /overflow-x:\s*(auto|scroll)|scroll-snap-type|flex-wrap: nowrap/);
    }
    assert.doesNotMatch(app, /inline: 'center'|scrollTo\(\{\s*left/);
});

test('fenêtres : l’axe horizontal est fermé, et les champs date et heure de Safari restent dans leur bouton', () => {
    assert.match(epure, /:is\(\.modal, \.modal-content, \.modal-scroll-body, \.app-dialog, \.auth-gate\) \{ overflow-x: hidden; \}/);
    assert.match(epure, /\.picker-pair \.picker-companion \{[^}]*overflow: hidden;/);
    assert.match(epure, /input:is\(\[type="date"\], \[type="time"\]\) \{[^}]*appearance: none; min-width: 0; max-width: 100%; \}/);
});
