// Icônes hors connexion (E1) : Font Awesome Free 6.4.0 est hébergé dans le projet et gardé par le service worker.
// Les fichiers sont ceux du paquet npm officiel @fortawesome/fontawesome-free@6.4.0 : empreintes vérifiées au
// téléchargement (06/12/2026) contre celles publiées par jsDelivr pour ce paquet, puis figées ici.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readdir, readFile } from 'node:fs/promises';
import test from 'node:test';
import vm from 'node:vm';

const root = new URL('../', import.meta.url);
const vendor = new URL('vendor/fontawesome-free-6.4.0/', root);
const html = await readFile(new URL('index.html', root), 'utf8');
const sw = await readFile(new URL('sw.js', root), 'utf8');
const css = await readFile(new URL('css/all.min.css', vendor), 'utf8');

// Adresses réellement précachées : sw.js est exécuté comme à l’installation (et non lu comme du texte).
async function precachedUrls() {
    const handlers = new Map();
    const added = [];
    const self = { location: new URL('https://getready.example/sw.js'), clients: { async claim() {} }, addEventListener(name, handler) { handlers.set(name, handler); }, async skipWaiting() {} };
    const caches = { async open() { return { async addAll(requests) { added.push(...requests); } }; } };
    class Request { constructor(url) { this.url = url; } }
    vm.runInNewContext(sw, { self, caches, fetch: async () => ({}), URL, Request });
    let completion;
    handlers.get('install')({ waitUntil(promise) { completion = promise; } });
    await completion;
    return added.map(request => request.url);
}

const OFFICIAL_SHA256 = {
    'css/all.min.css': '1edb1725a9ea8ca4dcf2f5508cee183218aa1685e47c1b23056717f754f58ebf',
    'webfonts/fa-solid-900.woff2': '7152a6933ee3d690ec2af3d09da9d701723d16aa3410a6d80f28ff8866f3b880',
    'webfonts/fa-regular-400.woff2': '8e7e5ea1b15f62ab14dbd41768e8fbcd21cc859a4ea5da812457ee714299fb35',
    'webfonts/fa-brands-400.woff2': '748332090c4b8e20f95d0ff59f0be20fa9c889359d3b36d4b886d73376054207',
    'webfonts/fa-v4compatibility.woff2': '694a17c3d9d6c05f8aac63c544615552a4b220e9a4de863d87341a6bcfc1bc8d',
    'LICENSE.txt': '0aa8f86525273b2efa4f40f4272a188e187704252170e979dc06879adf68d43c'
};

test('les fichiers de Font Awesome sont exactement ceux du paquet officiel 6.4.0', async () => {
    for (const [file, expected] of Object.entries(OFFICIAL_SHA256)) {
        const digest = createHash('sha256').update(await readFile(new URL(file, vendor))).digest('hex');
        assert.equal(digest, expected, file);
    }
    assert.match(css, /^\/\*!\n \* Font Awesome Free 6\.4\.0 by @fontawesome - https:\/\/fontawesome\.com\n \* License - https:\/\/fontawesome\.com\/license\/free/, 'attribution de la licence gardée');
});

test('la page charge les icônes depuis le projet, et aucune feuille ni aucun script d’une autre origine', () => {
    // Le service worker ne garde jamais une autre origine : une feuille ou un script venu d’ailleurs disparaîtrait
    // hors connexion (le bug E1). Règle générale plutôt qu’une liste de CDN interdits.
    const external = [...html.matchAll(/<(?:link|script)\b[^>]*?\b(?:href|src)="([^"]+)"/g)]
        .map(match => match[1])
        .filter(url => /^(?:[a-z]+:)?\/\//i.test(url));
    assert.deepEqual(external, []);
    assert.match(html, /<link rel="stylesheet" href="vendor\/fontawesome-free-6\.4\.0\/css\/all\.min\.css">/);
    // Plus de préchargement de la police (21/12/2026) : sur téléphone, ses 150 Ko passaient avant la feuille de style et la
    // photo d'accueil ; la police reste demandée dès que la feuille l'utilise (mesuré avec Lighthouse).
    assert.doesNotMatch(html, /rel="preload"[^>]*fa-solid-900/);
    assert.ok(html.indexOf('fontawesome-free-6.4.0/css/all.min.css') < html.indexOf('css/app.css'),
        'Font Awesome reste chargé avant les feuilles de l’appli, hors couches, comme avant');
});

test('la feuille de Font Awesome ne demande que des polices présentes dans le projet', async () => {
    const urls = [...css.matchAll(/url\(([^)]+)\)/g)].map(match => match[1]);
    assert.ok(urls.length > 0);
    assert.ok(urls.every(url => url.startsWith('../webfonts/')), 'aucune adresse extérieure');
    const present = new Set(await readdir(new URL('webfonts/', vendor)));
    const woff2 = [...new Set(urls.filter(url => url.endsWith('.woff2')).map(url => url.slice('../webfonts/'.length)))];
    assert.deepEqual(woff2.filter(name => !present.has(name)), [], 'chaque police woff2 citée existe');
    // Les .ttf ne sont jamais demandés : tous les navigateurs capables de faire tourner l’appli lisent le woff2,
    // cité en premier dans chaque @font-face.
    assert.ok([...css.matchAll(/src:url\(([^)]+)\)/g)].every(match => match[1].endsWith('.woff2')));
});

test('le service worker garde la feuille et toutes les polices de Font Awesome', async () => {
    // Toutes les polices woff2 : une icône ajoutée plus tard (brands, ancien nom FontAwesome…) marche aussi hors
    // ligne, sans dépendre d’une détection des familles utilisées.
    const precached = new Set(await precachedUrls());
    assert.ok(precached.has('./vendor/fontawesome-free-6.4.0/css/all.min.css'));
    const fonts = (await readdir(new URL('webfonts/', vendor))).filter(name => name.endsWith('.woff2'));
    assert.equal(fonts.length, 4);
    assert.deepEqual(fonts.filter(name => !precached.has(`./vendor/fontawesome-free-6.4.0/webfonts/${name}`)), []);
});
