import assert from 'node:assert/strict';
import { readFile } from './aides/lire-site.mjs';
import test from 'node:test';
import vm from 'node:vm';

const source = await readFile(new URL('../sw.js', import.meta.url), 'utf8');
const version = source.match(/const CACHE_VERSION = 'v(\d+)'/)?.[1];
assert.ok(version, 'expected the service-worker cache version to be present');
const currentCacheName = `cap-commun-cache-v${version}`;
const oldCacheNames = Array.from({ length: Math.max(0, Number(version) - 61) }, (_, index) => `cap-commun-cache-v${index + 61}`);

function makeServiceWorker({ fetchImpl = async () => ({ ok: true, clone() { return this; } }), cachedResponse = null, failures = 0 } = {}) {
    const waits = [];
    const handlers = new Map();
    const openedCaches = [];
    const deletedCaches = [];
    const assetsAdded = [];
    const putRequests = [];
    const cache = {
        async add(request) {
            if (/icon-192/.test(request.url) && failures > 0) { failures -= 1; throw new TypeError('réseau'); }
            assetsAdded.push(request);
        },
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
    vm.runInNewContext(source, { self, caches, fetch: fetchImpl, URL, Request, setTimeout: (run, delay) => { waits.push(delay); run(); } });
    return { waits, handlers, openedCaches, deletedCaches, assetsAdded, putRequests };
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
    assert.ok(urls.includes('./vendor/icones-getready/icones.css'));
    assert.ok(urls.includes('./vendor/icones-getready/icones-pleines.woff2'));
    assert.ok(urls.includes('./vendor/icones-getready/icones-contour.woff2'));
    assert.ok(sw.assetsAdded.every(request => request.cache === 'reload'), 'fichiers frais du réseau, jamais du cache HTTP');
});

async function install(options) {
    const sw = makeServiceWorker(options);
    let completion;
    sw.handlers.get('install')({ waitUntil(promise) { completion = promise; } });
    const result = await completion.then(() => 'installé', () => 'échec');
    return { ...sw, result };
}

test('un fichier qui rate est redemandé deux fois, sans redemander les autres', async () => {
    const reference = (await install()).assetsAdded.length;
    for (const [failures, result, waits] of [[1, 'installé', [1000]], [2, 'installé', [1000, 4000]], [3, 'échec', [1000, 4000]]]) {
        const sw = await install({ failures });
        assert.equal(sw.result, result);
        assert.deepEqual(sw.waits, waits);
        assert.equal(sw.assetsAdded.length, result === 'échec' ? reference - 1 : reference);
    }
});

// js/pwa.js : si l'installation échoue quand même, la page la retente (trois fois au plus), ou attend le réseau.
const pwaSource = await readFile(new URL('../js/pwa.js', import.meta.url), 'utf8');
function openPage({ onLine = true, active = null, controller = null } = {}) {
    const messages = [];
    const listeners = new Map(), timers = [], workers = [];
    const window = { addEventListener(name, run) { listeners.set(name, [...(listeners.get(name) || []), run]); } };
    const navigator = {
        onLine, userAgent: 'test', platform: 'test', maxTouchPoints: 0,
        serviceWorker: {
            controller,
            ready: active ? Promise.resolve({ active: { postMessage: message => messages.push(message) } }) : new Promise(() => {}),
            async register() {
                const worker = { state: 'installing', addEventListener(_, run) { this.changed = run; }, become(state) { this.state = state; this.changed?.(); } };
                workers.push(worker);
                return { installing: worker, active };
            }
        }
    };
    const document = { documentElement: { classList: { add() {} } } };
    vm.runInNewContext(pwaSource, { window, navigator, document, requestAnimationFrame() {}, setTimeout: (run, delay) => timers.push([run, delay]) });
    listeners.get('load')[0]();
    return { messages, workers, timers, listeners, settle: () => new Promise(resolve => setImmediate(resolve)) };
}

test('installation échouée : retentée trois fois au plus, de plus en plus tard', async () => {
    const page = openPage();
    for (let attempt = 0; attempt < 4; attempt++) {
        await page.settle();
        page.workers[attempt].become('redundant');
        page.timers[attempt]?.[0]();
    }
    await page.settle();
    assert.equal(page.workers.length, 4);
    assert.deepEqual(page.timers.map(([, delay]) => delay), [15000, 60000, 180000]);
});

test('sans réseau : on attend son retour ; installation réussie ou version déjà en place : rien n’est retenté', async () => {
    const offline = openPage({ onLine: false });
    await offline.settle();
    offline.workers[0].become('redundant');
    assert.equal(offline.timers.length, 0);
    offline.listeners.get('online')[0]();
    await offline.settle();
    assert.equal(offline.workers.length, 2);

    const done = openPage();
    await done.settle();
    done.workers[0].become('installed');
    done.workers[0].become('redundant');
    assert.equal(done.timers.length, 0);

    const updating = openPage({ active: {} });
    await updating.settle();
    updating.workers[0].become('redundant');
    assert.equal(updating.timers.length, 0);
});

test('page oubliée à l’activation : elle demande à être reliée, et le service worker la relie', async () => {
    const forgotten = openPage({ active: {} });
    await forgotten.settle();
    assert.deepEqual(forgotten.messages, ['relier']);
    const linked = openPage({ active: {}, controller: {} });
    await linked.settle();
    assert.deepEqual(linked.messages, []);

    const sw = makeServiceWorker();
    const claims = data => {
        let promise = null;
        sw.handlers.get('message')({ data, waitUntil(value) { promise = value; } });
        return promise !== null;
    };
    assert.equal(claims('relier'), true);
    assert.equal(claims('autre'), false);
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
// (paramètre ?v= compris) ; un fichier absent du dépôt ferait échouer toute l’installation.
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
    for (const name of (await readdir(new URL('../js/', import.meta.url), { recursive: true })).filter(file => file.endsWith('.js'))) {
        const js = await readFile(new URL(`../js/${name}`, import.meta.url), 'utf8');
        for (const [, path] of js.matchAll(/['"`](images\/[\w./-]+\.(?:jpe?g|png|webp|svg|gif|avif))['"`]/g)) needed.add(path);
        // Modules importés (import … from './x.js' ou import './x.js') : chargés avec leur ?v=, depuis le dossier du fichier.
        for (const [, path] of js.matchAll(/^\s*import\s+(?:[^'"]*?\s+from\s+)?['"](\.\.?\/[\w./-]+\.js(?:\?v=\d+)?)['"]/gm)) {
            const target = new URL(path, `https://getready.example/js/${name}`);
            needed.add(target.pathname.slice(1) + target.search);
        }
    }
    const isNeeded = start => [...needed].some(address => address.startsWith(start));
    assert.ok(['images/fuji-sakura.webp', 'css/epure.css?v=', 'js/dialogs.js?v=', 'js/firebase-sync.js?v='].every(isNeeded),
        'les adresses des feuilles, des images et des modules sont bien lues');
    assert.deepEqual([...needed].filter(path => !precached.has(path)), []);
});

