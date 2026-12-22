// Défauts trouvés par axe-core le 21/12/2026 (docs/mesures/2026-12-21-accessibilite-rapidite.md), corrigés : ils ne
// doivent pas revenir.
import assert from 'node:assert/strict';
import { readFile } from './aides/lire-site.mjs';
import test from 'node:test';

const lire = name => readFile(new URL(`../${name}`, import.meta.url), 'utf8');

test('WCAG 2.5.3 : le nom d’un bouton commence par son texte visible (commande à la voix)', async () => {
    const [html, sync] = await Promise.all([lire('index.html'), lire('js/firebase-sync.js')]);
    assert.match(html, /data-color-mode-choice="auto"[^>]*aria-label="Auto, comme ton appareil">[^<]*<i[^>]*><\/i> Auto<\/button>/);
    assert.match(sync, /aria-label="\$\{escapeHtml\(`\$\{isViewer \? 'Autoriser à modifier' : 'Lecture seule'\} : \$\{label\}`\)\}">\$\{isViewer \? 'Autoriser à modifier' : 'Lecture seule'\}<\/button>/);
});

test('titres sans niveau sauté : « Choisis ta journée » en niveau 2 sous le titre de la page', async () => {
    const app = await lire('js/app.js');
    assert.match(app, /<div class="itinerary-section-title"><div><h2>Choisis ta journée<\/h2><\/div>/);
});

test('le lien « Aller au contenu » est dans une zone (navigation d’accès rapide), toujours en premier', async () => {
    const html = await lire('index.html');
    assert.match(html, /<nav class="skip-nav" aria-label="Accès rapide"><a class="skip-link" href="#main-content">Aller au contenu<\/a><\/nav>/);
    assert.ok(html.indexOf('class="skip-nav"') < html.indexOf('class="nav-bar"'));
});
