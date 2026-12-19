// T10 (tour complet du 18/12/2026) : un display posé dans epure.css l'emportait sur l'attribut hidden. Le bouton
// « Charger le séjour depuis le cloud » restait visible et sans effet, et le formulaire de connexion restait actif
// pendant « Préparation de la connexion sécurisée… ».
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const read = path => readFile(new URL(`../${path}`, import.meta.url), 'utf8');
const [appCss, force, sync] = await Promise.all(['css/app.css', 'css/epure-force.css', 'js/firebase-sync.js'].map(read));

test('hidden masque toujours : règle générale, dans la couche qui a le dernier mot', () => {
    assert.match(force, /\n\[hidden\] \{ display: none !important; \}/);
    // Pour les déclarations !important, la première couche déclarée gagne.
    assert.match(appCss, /@layer epure-force, legacy, epure;/);
    assert.doesNotMatch(force, /\[hidden\][^{]*\{[^}]*display:\s*(?!\s|none)/, 'aucune exception');
});

test('le bouton n’apparaît que si une version en ligne existe, le formulaire qu’à la connexion', () => {
    assert.match(sync, /loadButton\.hidden = !hasRemote/);
    assert.match(sync, /form\.hidden = state !== 'login'/);
});
