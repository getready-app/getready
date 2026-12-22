// GetReady ajouté à l'écran d'accueil (demande de Mohamed, 19/12/2026) : écran d'ouverture à la taille de l'appareil, fond
// de l'appli dès le départ, vrai haut de l'écran visible en mode fictif.
import assert from 'node:assert/strict';
import { readFile } from './aides/lire-site.mjs';
import test from 'node:test';
import vm from 'node:vm';

const read = path => readFile(new URL(`../${path}`, import.meta.url), 'utf8');
const [pwa, html, css, server, app] = await Promise.all(['js/pwa.js', 'index.html', 'css/epure.css', 'outils/donnees-fictives/serveur.mjs', 'js/app.js'].map(read));

async function open({ userAgent, standalone = false, platform = 'iPhone', maxTouchPoints = 5 }) {
    const links = [], canvases = [], loads = [], classes = [];
    const context = new Proxy({}, { get: (target, name) => (name in target ? target[name] : () => {}), set: (target, name, value) => ((target[name] = value), true) });
    const run = vm.createContext({
        navigator: { userAgent, standalone, platform, maxTouchPoints },
        screen: { width: 402, height: 874 }, setTimeout: resolve => resolve(), requestAnimationFrame: paint => paint(),
        window: { devicePixelRatio: 3, addEventListener: (name, handler) => name === 'load' && loads.push(handler) },
        Image: class { decode() { return Promise.resolve(); } },
        document: {
            documentElement: { classList: { add: name => classes.push(name) } },
            head: { append: link => links.push(link) },
            createElement: tag => (tag === 'canvas' ? (canvases.push({ getContext: () => context, toDataURL: () => 'data:image/png;base64,x' }), canvases.at(-1)) : {})
        }
    });
    vm.runInContext(pwa, run);
    for (const load of loads) await load();
    return { links, canvases, classes };
}
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) Safari/604.1';

test('iPhone : quatre images d’ouverture, à la taille exacte de l’écran (deux sens, clair et sombre)', async () => {
    const { links, canvases } = await open({ userAgent: IPHONE });
    assert.deepEqual(canvases.map(canvas => [canvas.width, canvas.height]), [[1206, 2622], [1206, 2622], [2622, 1206], [2622, 1206]]);
    assert.ok(links.every(link => link.rel === 'apple-touch-startup-image' && link.href.startsWith('data:image/png')));
    assert.equal(links[0].media, '(device-width: 402px) and (device-height: 874px) and (-webkit-device-pixel-ratio: 3) and (orientation: portrait) and (prefers-color-scheme: light)');
    assert.equal(new Set(links.map(link => link.media)).size, 4);
});

test('rien à dessiner sur ordinateur, sur Android, ni dans l’appli déjà installée', async () => {
    assert.equal((await open({ userAgent: 'Mozilla/5.0 (Windows NT 10.0)', platform: 'Win32', maxTouchPoints: 0 })).links.length, 0);
    assert.equal((await open({ userAgent: 'Mozilla/5.0 (Linux; Android 15)', platform: 'Linux armv8l' })).links.length, 0);
    assert.equal((await open({ userAgent: IPHONE, standalone: true })).links.length, 0);
    assert.equal((await open({ userAgent: 'Mozilla/5.0 (Macintosh) Safari', platform: 'MacIntel' })).links.length, 4, 'iPad, qui se présente comme un Mac');
});

test('fond de l’appli dès le départ, mêmes couleurs que les vrais styles, qui gardent la main', () => {
    const inline = html.match(/<style>(.*?)<\/style>/)[1];
    assert.match(inline, /^@layer epure-force, legacy, epure;/, 'même ordre de couches que css/app.css');
    const [light, dark] = [...css.matchAll(/--ep-bg: (#[0-9A-F]{6})/g)].map(match => match[1]);
    assert.ok(inline.includes(`html { background: ${light}; }`) && inline.includes(`html { background: ${dark}; }`));
    for (const color of [light, dark]) assert.ok(pwa.includes(`'${color}'`), color);
});

test('mode fictif installé : le bandeau descend au-dessus des onglets et laisse voir le haut de l’écran', () => {
    assert.match(server, /@media \(display-mode: standalone\) and \(max-width: 1079px\) \{\s*:root \{ --getready-fictif-hauteur: 0px !important; \}/);
});

const phone = css.slice(css.indexOf('Comme une application'));
test('téléphone : plus de barre en haut ; « + » et Réglages sur la ligne du titre, 44 px au doigt', () => {
    assert.match(phone, /\.app-topbar \{\s*position: absolute;/);
    assert.match(phone, /\.app-topbar-context \{ display: none; \}/);
    assert.match(phone, /:is\(\.app-topbar-add, \.app-topbar-settings\) \{[^}]*width: 44px;[^}]*height: 44px;[^}]*border: 4px solid transparent;/);
    assert.match(phone, /body::before \{[^}]*height: env\(safe-area-inset-top, 0px\);/, 'l’heure reste lisible quand la page défile');
});

test('changer de séjour : bouton sur la carte, seulement s’il y a plusieurs séjours', () => {
    assert.match(html, /id="hero-switch-trip" data-action="openTripSwitcherOrEdit" aria-haspopup="dialog" aria-label="Changer de séjour" hidden>/);
    assert.match(app, /if \(switchButton\) switchButton\.hidden = !canSwitchTrips;/);
});

test('déjà connecté : le logo seul pendant l’ouverture, jamais avec une invitation, ni quand le formulaire est nécessaire', () => {
    const script = html.match(/<script>([\s\S]*?)<\/script>/)[1];
    const classes = (saved, search, broken = false) => {
        const list = [];
        vm.runInNewContext(script, { document: { documentElement: { classList: { add: name => list.push(name) } } }, location: { search }, localStorage: { getItem(key) { if (broken) throw new Error('bloqué'); return key === 'getready_local_data_context' ? saved : null; } } });
        return list.join();
    };
    assert.equal(classes('lea:lea', ''), 'auth-required,is-returning');
    assert.equal(classes(null, ''), 'auth-required');
    assert.equal(classes('lea:lea', '?invite=abc'), 'auth-required');
    assert.equal(classes('lea:lea', '', true), 'auth-required', 'mémoire bloquée : la page s’ouvre quand même');
    assert.match(css, /\.is-returning \.auth-gate:not\(:has\(#cloud-auth-form:not\(\[hidden\]\)\)\)/);
    // Les messages d'attente arrivent après 2,5 s ; ils ne sont jamais masqués, et une erreur se voit tout de suite.
    assert.match(phone, /:is\(\.auth-gate-loading, \.auth-gate-status:not\(\[data-state="error"\]\)\) \{ animation: launch-message \.3s ease 2\.5s both; \}/);
    assert.doesNotMatch(phone, /is-returning[^{]*(auth-gate-status|auth-gate-loading)[^{]*\{ display: none/);
});

test('clavier ouvert dans l’appli installée : la fenêtre ne passe pas sous l’heure, sans vide sous les boutons', () => {
    assert.match(css, /:root\[data-keyboard\] \.modal-content \{ max-height: calc\(100dvh - var\(--ep-view-top, 0px\) - var\(--ep-keyboard, 0px\) - env\(safe-area-inset-top, 0px\) - 12px\); \}/);
    assert.match(css, /:root\[data-keyboard\] \.modal:not\([^)]*\) > \.modal-content > \.modal-buttons:last-of-type \{ padding-bottom: 14px; \}/);
});

test('appli installée : ouverture animée d’au moins 2 secondes, jamais dans un navigateur, et rien ne l’attend', async () => {
    assert.match(html, /<div class="opening" aria-hidden="true">/);
    assert.doesNotMatch(app + await read('js/firebase-sync.js'), /\bopening-/, 'l’appli ne dépend pas de l’animation');
    assert.deepEqual((await open({ userAgent: IPHONE, standalone: true })).classes, ['opening-started'], 'navigateur ancien : elle démarre quand même');
    assert.match(pwa, /getEntriesByName\('first-contentful-paint'\)/, 'elle attend que le logo soit affiché');
    const safety = Number(css.match(/\.opening \{ position: fixed;[^}]*animation: opening-safety \.4s ease (\d+)s both;/)[1]);
    assert.ok(safety > 3 && safety <= 8, 'sans signal, elle s’efface seule');
    const start = css.indexOf('.opening { display: none; }');
    const media = css.indexOf('@media (display-mode: standalone) {', start);
    assert.ok(start > 0 && media > start && media - start < 60, 'cachée partout, montrée seulement dans l’appli installée');
    const [, duration, delay] = css.match(/animation: opening-out ([\d.]+)s ease ([\d.]+)s both;/).map(Number);
    assert.ok(delay >= 2 && delay + duration <= 3, `visible ${delay} s, effacée en ${duration} s`);
    assert.match(css, /@keyframes opening-out \{ to \{ opacity: 0; visibility: hidden; \} \}/, 'ne bloque plus l’écran ensuite');
    for (const [, frames] of css.matchAll(/@keyframes opening-\w+ \{([\s\S]*?)\n?\}\n/g)) assert.doesNotMatch(frames, /\b(top|left|width|height|margin|filter)\s*:/, 'transform et opacity seulement');
    assert.match(css, /prefers-reduced-motion: reduce\) \{ \.opening-started \.opening [^}]*animation: none;/);
    // Tant que la connexion n'est pas faite, le reste de la page est caché : pas l'ouverture.
    assert.match(await read('css/base.css'), /html\.auth-required body > :not\(#auth-gate\):not\(#app-dialog\):not\(\.opening\) \{ visibility: hidden !important;/);
    assert.match(css, /\.auth-gate-card \{[^}]*backdrop-filter: none;[^}]*animation: none; \}/, 'logo d’attente à la même place');
});
