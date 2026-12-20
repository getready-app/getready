import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import vm from 'node:vm';

const source = await readFile(new URL('../sw.js', import.meta.url), 'utf8');
const version = source.match(/const CACHE_VERSION = 'v(\d+)'/)?.[1];
assert.ok(version, 'expected the service-worker cache version to be present');
const currentCacheName = `cap-commun-cache-v${version}`;
const oldCacheNames = Array.from({ length: Math.max(0, Number(version) - 61) }, (_, index) => `cap-commun-cache-v${index + 61}`);

function makeServiceWorker({ fetchImpl = async () => ({ ok: true, clone() { return this; } }), cachedResponse = null } = {}) {
    const handlers = new Map();
    const openedCaches = [];
    const deletedCaches = [];
    const assetsAdded = [];
    const putRequests = [];
    const cache = {
        async addAll(requests) { assetsAdded.push(...Array.from(requests)); },
        async put(request) { putRequests.push(request); },
        async match() { return cachedResponse; }
    };
    const caches = {
        async open(name) { openedCaches.push(name); return cache; },
        async match() { return cachedResponse; },
        async keys() { return [...oldCacheNames, currentCacheName, 'unrelated-cache']; },
        async delete(name) { deletedCaches.push(name); return true; }
    };
    const self = {
        location: new URL('https://getready.example/sw.js'),
        clients: { async claim() {} },
        addEventListener(name, handler) { handlers.set(name, handler); },
        async skipWaiting() {}
    };
    class Request { constructor(url, init = {}) { this.url = url; this.cache = init.cache; } }
    vm.runInNewContext(source, { self, caches, fetch: fetchImpl, URL, Request });
    return { handlers, openedCaches, deletedCaches, assetsAdded, putRequests };
}

test('l’installation met en cache la coquille et les modules essentiels', async () => {
    const sw = makeServiceWorker();
    let completion;
    sw.handlers.get('install')({ waitUntil(promise) { completion = promise; } });
    await completion;

    assert.equal(sw.openedCaches.at(-1), currentCacheName);
    const urls = sw.assetsAdded.map(request => request.url);
    assert.ok(urls.includes('./index.html'));
    assert.ok(urls.some(url => /^\.\/js\/app\.js\?v=\d+$/.test(url)));
    assert.ok(urls.some(url => /^\.\/js\/firebase-sync\.js\?v=\d+$/.test(url)));
    // Icônes hors connexion (E1).
    assert.ok(urls.includes('./vendor/fontawesome-free-6.4.0/css/all.min.css'));
    assert.ok(urls.includes('./vendor/fontawesome-free-6.4.0/webfonts/fa-solid-900.woff2'));
    assert.ok(urls.includes('./vendor/fontawesome-free-6.4.0/webfonts/fa-regular-400.woff2'));
    assert.ok(sw.assetsAdded.every(request => request.cache === 'reload'), 'fichiers frais du réseau, jamais du cache HTTP');
});

test('l’activation supprime l’ancienne version du cache', async () => {
    const sw = makeServiceWorker();
    let completion;
    sw.handlers.get('activate')({ waitUntil(promise) { completion = promise; } });
    await completion;

    assert.deepEqual(sw.deletedCaches, [...oldCacheNames, 'unrelated-cache']);
});

test('hors ligne, la navigation utilise la page conservée en cache', async () => {
    const cachedShell = { source: 'cache' };
    const sw = makeServiceWorker({ fetchImpl: async () => { throw new Error('offline'); }, cachedResponse: cachedShell });
    let responsePromise;
    sw.handlers.get('fetch')({
        request: { method: 'GET', mode: 'navigate', url: 'https://getready.example/?demo=japon' },
        respondWith(promise) { responsePromise = promise; }
    });

    assert.equal(await responsePromise, cachedShell);
});

test('les ressources locales utilisent le cache avant le réseau et les domaines externes restent hors cache', async () => {
    const cachedScript = { source: 'cache' };
    const sw = makeServiceWorker({ cachedResponse: cachedScript });
    let localResponse;
    sw.handlers.get('fetch')({
        request: { method: 'GET', mode: 'cors', url: 'https://getready.example/js/app.js' },
        respondWith(promise) { localResponse = promise; }
    });
    assert.equal(await localResponse, cachedScript);

    let externalIntercepted = false;
    sw.handlers.get('fetch')({
        request: { method: 'GET', mode: 'cors', url: 'https://api.example/weather' },
        respondWith() { externalIntercepted = true; }
    });
    assert.equal(externalIntercepted, false);
});

test('une réponse en erreur n’est jamais mise en cache (M6)', async () => {
    const failing = { ok: false, status: 404, clone() { return this; } };
    const sw = makeServiceWorker({ fetchImpl: async () => failing });
    for (const request of [
        { method: 'GET', mode: 'navigate', url: 'https://getready.example/' },
        { method: 'GET', mode: 'no-cors', url: 'https://getready.example/css/inconnu.css' }
    ]) {
        let responsePromise;
        sw.handlers.get('fetch')({ request, respondWith(promise) { responsePromise = promise; } });
        assert.equal(await responsePromise, failing, 'la réponse est rendue telle quelle');
    }
    await new Promise(resolve => setTimeout(resolve, 0));
    assert.deepEqual(sw.putRequests, []);
});

// Hors connexion, la page ne retrouve un fichier dans le cache que sous l’adresse exacte qu’elle demande
// (paramètre ?v= compris) ; un fichier absent du dépôt ferait échouer toute l’installation (cache.addAll).
async function precachedUrls() {
    const sw = makeServiceWorker();
    let completion;
    sw.handlers.get('install')({ waitUntil(promise) { completion = promise; } });
    await completion;
    return sw.assetsAdded.map(request => request.url);
}

// Casse exacte, dossier par dossier : GitHub Pages distingue les majuscules, le disque d’un Mac non.
async function existsWithExactCase(relativePath) {
    const { readdir } = await import('node:fs/promises');
    let directory = new URL('../', import.meta.url);
    const parts = relativePath.split('/');
    for (const [index, part] of parts.entries()) {
        const names = await readdir(directory).catch(() => []);
        if (!names.includes(part)) return false;
        directory = new URL(part + (index < parts.length - 1 ? '/' : ''), directory);
    }
    return true;
}

test('chaque fichier du précache existe dans le dépôt, casse comprise (sinon l’installation entière échoue)', async () => {
    const missing = [];
    for (const url of await precachedUrls()) {
        const path = url.replace(/^\.\//, '').replace(/\?.*$/, '') || 'index.html';
        if (!(await existsWithExactCase(path))) missing.push(url);
    }
    assert.deepEqual(missing, []);
});

test('chaque fichier du site demandé par index.html est précaché sous la même adresse', async () => {
    const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
    const requested = [...html.matchAll(/<(?:link|script)\b[^>]*?\b(?:href|src)="([^"]+)"/g)]
        .map(match => match[1])
        .filter(url => !/^(?:[a-z]+:)?\/\//i.test(url) && !url.startsWith('#'));
    assert.ok(requested.some(url => /^js\/app\.js\?v=\d+$/.test(url)), 'la page charge bien app.js avec son ?v=');
    const precached = new Set((await precachedUrls()).map(url => url.replace(/^\.\//, '')));
    assert.deepEqual(requested.filter(url => !precached.has(url)), []);
});

test('chaque fichier appelé par les feuilles de style et les scripts du site est précaché sous la même adresse', async () => {
    const { readdir } = await import('node:fs/promises');
    const precached = new Set((await precachedUrls()).map(url => url.replace(/^\.\//, '')));
    const needed = new Set();
    for (const name of (await readdir(new URL('../css/', import.meta.url))).filter(file => file.endsWith('.css'))) {
        const css = await readFile(new URL(`../css/${name}`, import.meta.url), 'utf8');
        for (const [, address] of css.matchAll(/url\(\s*["']?([^"')]+)["']?\s*\)/g)) {
            if (/^(?:data:|[a-z]+:|\/\/|#)/i.test(address)) continue;
            const target = new URL(address, `https://getready.example/css/${name}`);
            needed.add(target.pathname.slice(1) + target.search);
        }
    }
    for (const name of (await readdir(new URL('../js/', import.meta.url))).filter(file => file.endsWith('.js'))) {
        const js = await readFile(new URL(`../js/${name}`, import.meta.url), 'utf8');
        for (const [, path] of js.matchAll(/['"`](images\/[\w./-]+\.(?:jpe?g|png|webp|svg|gif|avif))['"`]/g)) needed.add(path);
        // Modules importés (import … from './x.js' ou import './x.js') : chargés avec leur ?v=, depuis js/.
        for (const [, path] of js.matchAll(/^\s*import\s+(?:[^'"]*?\s+from\s+)?['"](\.\/[\w./-]+\.js(?:\?v=\d+)?)['"]/gm)) {
            const target = new URL(path, 'https://getready.example/js/');
            needed.add(target.pathname.slice(1) + target.search);
        }
    }
    const isNeeded = start => [...needed].some(address => address.startsWith(start));
    assert.ok(['images/fuji-sakura.webp', 'css/epure.css?v=', 'js/dialogs.js?v=', 'js/firebase-sync.js?v='].every(isNeeded),
        'les adresses des feuilles, des images et des modules sont bien lues');
    assert.deepEqual([...needed].filter(path => !precached.has(path)), []);
});

