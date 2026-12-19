// Accessibilité (E4 de l'audit du 06/12/2026) : champs reliés à leur étiquette, noms accessibles qui contiennent le
// texte visible (WCAG 2.5.3), groupes nommés, pastille des taux dans la bonne couleur (F3).
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
const app = await readFile(new URL('../js/app.js', import.meta.url), 'utf8');
const currency = await readFile(new URL('../js/currency.js', import.meta.url), 'utf8');
const shellCss = await readFile(new URL('../css/getready-shell.css', import.meta.url), 'utf8');
const forceCss = await readFile(new URL('../css/epure-force.css', import.meta.url), 'utf8');
const epureCss = await readFile(new URL('../css/epure.css', import.meta.url), 'utf8');

test('une étiquette suivie de son champ lui est reliée (for = id du champ)', () => {
    const unlinked = [...html.matchAll(/<label>((?:(?!<\/label>).)*?)<\/label>\s*(?:<div[^>]*>)?<(?:input|select|textarea)\b[^>]*\bid="([^"]+)"/gs)]
        .map(match => `${match[2]} (« ${match[1].replace(/<[^>]+>/g, '').trim()} »)`);
    assert.deepEqual(unlinked, [], 'étiquettes à relier avec for="…"');
});

test('chaque étiquette for="…" vise un champ qui existe', () => {
    const ids = new Set([...html.matchAll(/\bid="([^"]+)"/g)].map(match => match[1]));
    const broken = [...html.matchAll(/<label[^>]*\bfor="([^"]+)"/g)].map(match => match[1]).filter(id => !ids.has(id));
    assert.deepEqual(broken, []);
});

test('les fenêtres principales ont leurs champs étiquetés', () => {
    for (const id of ['edit-trip-title', 'edit-trip-start', 'vol-compagnie', 'vol-pnr', 'transport-type', 'check-scope', 'check-cat', 'bud-cat', 'bud-methode', 'billet-nom', 'info-desc', 'prog-ville']) {
        assert.match(html, new RegExp(`<label[^>]*for="${id}"`), id);
    }
});

test('un aria-label n’est jamais posé sur un simple div sans rôle (il serait ignoré)', () => {
    const offenders = [...`${html}\n${app}`.matchAll(/<div\b[^>]*\baria-label="[^"]*"[^>]*>/g)]
        .map(match => match[0])
        .filter(tag => !/\brole="/.test(tag));
    assert.deepEqual(offenders, []);
});

test('les noms accessibles contiennent le texte visible (WCAG 2.5.3)', () => {
    assert.match(html, /class="dashboard-upcoming-all"[^>]*aria-label="Détails du budget">Détails/);
    assert.match(html, /data-tab="accueil" aria-label="Accueil · vue d’ensemble"/);
    assert.doesNotMatch(app, /aria-label="Ouvrir \$\{esc\(i\.label\)\} dans l’itinéraire"/, 'activité du jour : nom = texte visible + suffixe');
    assert.doesNotMatch(app, /class="expense-row-main" \$\{actionAttrs\('openEditBudgetModal', \[exp\.id\]\)\} aria-label=/, 'ligne de dépense : nom = texte visible + suffixe');
    assert.match(app, /<span class="visually-hidden"> · modifier la dépense<\/span>/);
    assert.match(app, /<span class="visually-hidden"> · ouvrir dans l’itinéraire<\/span>/);
    assert.match(epureCss, /\.visually-hidden \{/);
});

test('le bouton du séjour actif commence par le titre affiché', () => {
    assert.match(app, /function updateTripButtonLabel\(\)/);
    assert.match(app, /tripButton\.setAttribute\('aria-label', `\$\{shownTitle\} · \$\{action\}`\)/);
    assert.match(html, /class="app-topbar-trip" id="app-topbar-trip"/);
});

test('F3 — pastille des taux : orange en cache, rouge si indisponibles, plus de couleur en ligne écrasée', () => {
    assert.doesNotMatch(currency, /dot\.style\.backgroundColor/);
    assert.match(currency, /dot\.dataset\.state = updatedAt \? 'cache' : 'error';/);
    // La couche epure-force passe devant l'ancien style : c'est elle qui donne la couleur affichée (T77).
    assert.match(forceCss, /#page-budget > \.page-header \.live-dot\[data-state="error"\] \{ background: var\(--ep-danger\) !important; \}/);
    assert.match(forceCss, /#page-budget > \.page-header \.live-dot\[data-state="cache"\] \{ background: var\(--ep-warning-ink\) !important; \}/);
    assert.match(shellCss, /\.live-dot\[data-state="error"\] \{ background: var\(--ep-danger, #C9302C\) !important; \}/);
    assert.match(shellCss, /\.live-dot\[data-state="cache"\] \{ background: var\(--ep-warning-ink, #8A5A00\) !important; \}/);
});

test('calendrier de l’accueil : un groupe de boutons nommés (pas de grille incomplète), jours hors du mois lisibles', () => {
    assert.match(html, /id="dashboard-mini-calendar" role="group" aria-label="Calendrier : choisis le départ puis le retour. Flèches du clavier pour changer de jour."/);
    assert.doesNotMatch(app, /role="gridcell"/);
    assert.match(epureCss, /#page-accueil \.dashboard-calendar-day\.is-outside-month \{ color: var\(--ep-ink-3\); \}/, 'sans opacité : contraste ≥ 4,5:1');
});

test('écran d’attente d’un séjour : message lisible et voile sur les pages, Réglages reste utilisable', () => {
    assert.match(epureCss, /#main-content\.is-trip-waiting::before \{\s*content: attr\(data-trip-screen\);/);
    assert.match(epureCss, /#main-content\.is-trip-waiting::after \{\s*content: ""; position: fixed; inset: 0; z-index: 30; pointer-events: none;/);
    assert.match(epureCss, /body\[data-page="settings"\] #main-content\.is-trip-waiting::after \{ display: none; \}/);
});

test('itinéraire sur téléphone : le texte de l’activité récupère la place de la tuile décorative', () => {
    assert.match(epureCss, /@media \(max-width: 480px\) \{\s*#page-programme \.itinerary-activity-main \{ grid-template-columns: 44px 14px minmax\(0, 1fr\); gap: 0 10px; \}\s*#page-programme \.itinerary-activity-tile \{ display: none; \}/);
    assert.match(app, /<span class="itinerary-activity-tile" aria-hidden="true"><i class="fa-solid fa-location-dot"><\/i><\/span>/, 'la tuile reste purement décorative');
});
