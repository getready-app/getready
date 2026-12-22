// T14 (tour complet du 18/12/2026) : des blocs gardaient un fond clair en mode sombre, textes à 1,01:1.
// Ces blocs ne doivent utiliser que les jetons --ep-*, et chaque couple texte / fond doit atteindre 4,5:1
// en clair comme en sombre (WCAG AA). Les pages entières se mesurent dans le navigateur.
import assert from 'node:assert/strict';
import { readFile } from './aides/lire-site.mjs';
import test from 'node:test';

const css = (await readFile(new URL('../css/epure.css', import.meta.url), 'utf8')).replace(/\/\*[\s\S]*?\*\//g, '');
const appSource = await readFile(new URL('../js/app.js', import.meta.url), 'utf8');

const block = start => css.slice(css.indexOf('{', css.indexOf(start)) + 1, css.indexOf('}', css.indexOf(start)));
const readTokens = text => Object.fromEntries([...text.matchAll(/(--ep-[\w-]+):\s*(#[\da-f]{6}|rgba?\([^)]+\))/gi)].map(match => [match[1], match[2]]));
const light = readTokens(block(':root {'));
const dark = { ...light, ...readTokens(block(':root[data-color-mode="dark"] {')) };

function rgba(value) {
    if (value.startsWith('#')) return [1, 3, 5].map(i => parseInt(value.slice(i, i + 2), 16)).concat(1);
    const parts = value.match(/[\d.]+/g).map(Number);
    return parts.length === 4 ? parts : [...parts, 1];
}
const over = (top, under) => [0, 1, 2].map(i => top[i] * top[3] + under[i] * (1 - top[3])).concat(1);
function luminance(color) {
    const [r, g, b] = color.map(v => v / 255).map(v => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrast(tokens, ink, background) {
    const under = over(rgba(tokens[background]), rgba(tokens['--ep-surface']));
    const [high, low] = [luminance(over(rgba(tokens[ink]), under)), luminance(under)].sort((a, b) => b - a);
    return (high + 0.05) / (low + 0.05);
}

// Valeur de la dernière règle de epure.css dont un sélecteur, :is() développé, est exactement celui demandé.
function declared(selector, property) {
    let value = null;
    for (const [, selectors, body] of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
        const text = selectors.trim();
        const group = text.match(/^:is\(([^()]*)\)(.*)$/);
        const names = group ? group[1].split(',').map(name => name.trim() + group[2]) : text.split(',').map(name => name.trim());
        if (!names.includes(selector)) continue;
        const found = body.match(new RegExp(`(?:^|[;\\s])${property}:\\s*([^;]+)`));
        if (found) value = found[1].trim();
    }
    return value;
}

// [texte, fond] : sélecteurs dont on lit color et background.
const PAIRS = [
    ['.cloud-sync-choice p', '.cloud-sync-choice'],
    ['.cloud-member-identity strong', '.cloud-member-row'],
    ['.cloud-member-identity small', '.cloud-member-row'],
    ['.cloud-text-button.is-danger', '.cloud-member-row'],
    ['.flight-meta-pill span:first-child', '.flight-meta-pill'],
    ['.flight-meta-pill span:last-child', '.flight-meta-pill'],
    ['.aircraft-chip', '.aircraft-chip'],
    ['.layover-card', '.layover-card'],
    ['.itinerary-editor-empty strong', '.itinerary-editor-empty'],
    ['.itinerary-editor-empty p', '.itinerary-editor-empty']
];

for (const [ink, background] of PAIRS) {
    test(`${ink} : couleurs du thème, contraste d’au moins 4,5:1 en clair et en sombre`, () => {
        const tokens = [declared(ink, 'color'), declared(background, 'background')].map(value => value?.match(/^var\((--ep-[\w-]+)\)$/)?.[1]);
        assert.ok(tokens[0] && tokens[1], `jetons --ep-* attendus : ${tokens}`);
        for (const [mode, values] of [['clair', light], ['sombre', dark]]) {
            const ratio = contrast(values, ...tokens);
            assert.ok(ratio >= 4.5, `${mode} : ${ratio.toFixed(2)}:1 (${tokens.join(' sur ')})`);
        }
    });
}

// T17 : erreur, réussite et attente avaient le même gris que les messages neutres.
test('messages d’état : une couleur et une icône par état, lisibles en clair et en sombre', async () => {
    const force = await readFile(new URL('../css/epure-force.css', import.meta.url), 'utf8');
    assert.match(force, /\.cloud-sync-status:not\(\[data-state="error"\], \[data-state="success"\], \[data-state="pending"\]\) \{/, 'le gris forcé ne vise que l’état neutre');
    for (const [state, ink, soft] of [['error', '--ep-danger', '--ep-danger-soft'], ['success', '--ep-success', '--ep-success-soft'], ['pending', '--ep-warning-ink', '--ep-warning-soft']]) {
        assert.equal(declared(`.cloud-sync-status[data-state="${state}"]`, 'background'), `var(${soft})`);
        assert.ok(force.includes(`[data-state="${state}"] { color: var(${ink}) !important; }`), `${state} : l’ancien CSS impose le gris en mode sombre`);
        assert.match(declared(`[data-state="${state}"]`, '--ep-status-icon'), /^url\(/);
        for (const [mode, values] of [['clair', light], ['sombre', dark]]) {
            const ratio = contrast(values, ink, soft);
            assert.ok(ratio >= 4.5, `${state}, ${mode} : ${ratio.toFixed(2)}:1`);
        }
    }
});

// T20 : des champs sans contour, puis des contours à 1,4 ou 2,3:1 pour 3:1 attendus (WCAG 1.4.11 et 2.4.7).
test('focus clavier : une seule couleur, au moins 3:1 sur chaque fond, en clair et en sombre', () => {
    const focusToken = mode => [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter(([, selector, body]) => selector.trim() === mode && body.includes('--ep-focus:')).at(-1)?.[2].match(/--ep-focus:\s*var\((--ep-[\w-]+)\)/)?.[1];
    for (const [mode, values, selector] of [['clair', light, ':root'], ['sombre', dark, ':root[data-color-mode="dark"]']]) {
        const token = focusToken(selector);
        assert.ok(token, mode);
        for (const background of ['--ep-bg', '--ep-surface', '--ep-surface-2', '--ep-fill']) {
            const ratio = contrast(values, token, background);
            assert.ok(ratio >= 3, `${mode} : ${token} sur ${background} = ${ratio.toFixed(2)}:1`);
        }
    }
    assert.match(css, /\n:focus-visible \{\s*outline: 2px solid var\(--ep-focus\)/);
    const pale = [...css.matchAll(/([^{}]*:focus[^{}]*)\{([^{}]*)\}/g)].filter(([, , body]) => /(outline|box-shadow):[^;]*(color-mix|rgba)/.test(body)).map(match => match[1].trim());
    assert.deepEqual(pale, [], 'pas de contour translucide');
});

test('textes des listes vides : encre secondaire du thème, lisible sur une carte', () => {
    for (const selector of ['.empty-state p', '.prep-empty-state p']) assert.equal(declared(selector, 'color'), 'var(--ep-ink-2)');
    for (const values of [light, dark]) assert.ok(contrast(values, '--ep-ink-2', '--ep-surface') >= 4.5);
});

test('détail d’un vol ou d’un trajet : les heures prennent le violet « texte » du thème', () => {
    assert.doesNotMatch(appSource, /<span style="color: var\(--accent-primary\)/);
    assert.equal(appSource.match(/\$\{travelClockHtml\((vol|t)\.(dep|arr)Time, times/g).length, 4);
    assert.match(block('.travel-clock {'), /color: var\(--ep-accent-text\)/);
    for (const values of [light, dark]) assert.ok(contrast(values, '--ep-accent-text', '--ep-surface') >= 4.5);
});
