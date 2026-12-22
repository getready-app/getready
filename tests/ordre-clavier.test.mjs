// T19 (tour complet du 18/12/2026) : Tab suivait le HTML, alors que le CSS (order) affichait les blocs autrement.
// Le HTML est maintenant dans l'ordre affiché. Les positions à l'écran se comparent dans le navigateur.
import assert from 'node:assert/strict';
import { readFile } from './aides/lire-site.mjs';
import test from 'node:test';
import vm from 'node:vm';

const read = path => readFile(new URL(`../${path}`, import.meta.url), 'utf8');
const [html, css, appSource, syncSource] = await Promise.all(['index.html', 'css/epure.css', 'js/app.js', 'js/firebase-sync.js'].map(read));

function assertOrder(source, markers, name) {
    const positions = markers.map(marker => {
        assert.equal(source.split(marker).length, 2, `${name} : ${marker} doit être présent une seule fois`);
        return source.indexOf(marker);
    });
    assert.deepEqual(positions, [...positions].sort((a, b) => a - b), `${name} : ${markers.join(' → ')}`);
}

test('le HTML suit l’ordre affiché : menu, accueil, budget, carnet, réglages, connexion', () => {
    assertOrder(html, ['class="skip-link"', 'class="nav-bar"', '<main id="main-content">'], 'menu avant le contenu');
    assertOrder(html, ['class="nav-collapse-button"', 'data-tab="accueil"', 'data-tab="settings"', 'class="nav-new-trip"'], 'menu');
    assertOrder(html, ['class="hero-main"', 'id="demo-banner"', 'class="dashboard-stats"', 'class="dashboard-budget-card"', 'class="dashboard-calendar-panel"', 'class="dashboard-upcoming"', 'class="dashboard-home-modules"', 'class="dashboard-trips"'], 'accueil');
    assertOrder(html, ['class="budget-summary-row"', 'id="budget-rate-note"', 'id="budget-breakdown"', 'class="budget-filter-toolbar"', 'id="expenses-list"', 'class="budget-export-row"', 'id="budget-split-card"', 'class="card budget-people-card"', 'class="card budget-currency-setting"', 'class="card currency-tool"'], 'budget');
    assertOrder(html, ['class="billet-filter-toolbar"', 'id="billets-list"', 'class="billet-export-row"', 'id="infos-list"', 'class="card notebook-map-card"'], 'carnet');
    assertOrder(syncSource, ['<button class="cloud-action-button is-primary" id="cloud-auth-submit"', '<button class="cloud-text-button" id="cloud-auth-reset"', '<button class="cloud-text-button" id="cloud-auth-back"', '<button class="cloud-text-button" id="cloud-auth-toggle"'], 'connexion');
});

test('le CSS ne déplace plus les blocs du budget, du carnet et des réglages', () => {
    const moved = [...css.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^{}]*)\}/g)]
        .filter(([, selector, body]) => /(^|[;\s])order:/.test(body) && /#page-(budget|infos) > \.content-container >|#page-settings|\.nav-new-trip/.test(selector));
    assert.deepEqual(moved.map(match => match[1].trim()), []);
});

test('menu avant le contenu sur ordinateur, après sur téléphone ; le focus du menu est gardé', () => {
    const start = appSource.indexOf('function placeNavigation(');
    const source = appSource.slice(start, appSource.indexOf("\ndocument.addEventListener('DOMContentLoaded', watchNavigationPlace", start));
    const moves = [];
    const item = { focus() { moves.push('focus'); } };
    const nav = { contains: element => element === item };
    const main = { before: node => moves.push(node === nav && 'avant'), after: node => moves.push(node === nav && 'après') };
    let onChange = null;
    const document = { activeElement: item, querySelector: () => nav, getElementById: () => main };
    const window = { matchMedia(query) { assert.equal(query, '(min-width: 1080px)'); return { matches: true, addEventListener(type, listener) { onChange = listener; } }; } };
    vm.runInNewContext(`${source}\nwatchNavigationPlace();`, { document, window });
    document.activeElement = null;
    onChange({ matches: false });
    assert.deepEqual(moves, ['avant', 'focus', 'après']);
    assert.match(css, /@media \(min-width: 1080px\) \{\s*#main-content \{ margin-left: var\(--ep-sidebar\)/, 'même largeur que le menu de gauche');
});
