// Le SDK Firebase est rangé avec le site (vendor/) : fabriqué à partir du paquet npm officiel, allégé, et gardé hors ligne.
import assert from 'node:assert/strict';
import { mkdtemp, readFile, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { gzipSync } from 'node:zlib';
import { fabriquer, FONCTIONS } from '../outils/firebase/fabriquer.mjs';

const lire = chemin => readFile(new URL(`../${chemin}`, import.meta.url), 'utf8');
const sync = await lire('js/firebase-sync.js');
const version = sync.match(/^const FIREBASE_VERSION = '([^']+)';/m)[1];
const DOSSIER = `vendor/firebase-${version}`;
const NOMS = ['app', 'auth', 'firestore'];

test('les trois fichiers sont exactement ceux que le script fabrique à partir du paquet npm, dans la version du site', async () => {
    const dossier = await mkdtemp(path.join(tmpdir(), 'getready-fb-'));
    try {
        const fabrique = await fabriquer(dossier);
        assert.equal(fabrique.version, version);
        assert.deepEqual(fabrique.fichiers, NOMS.map(nom => `firebase-${nom}.js`));
        for (const nom of NOMS) assert.equal(await lire(`${DOSSIER}/firebase-${nom}.js`), await readFile(path.join(dossier, `firebase-${nom}.js`), 'utf8'), `firebase-${nom}.js : relancer outils/firebase/fabriquer.mjs`);
    } finally { await rm(dossier, { recursive: true, force: true }); }
    assert.equal(JSON.parse(await lire('package.json')).devDependencies.firebase, version);
    assert.match(await lire(`${DOSSIER}/LICENSE.txt`), /Apache License\s+Version 2\.0/);
    assert.deepEqual((await readdir(new URL('../vendor/', import.meta.url))).filter(nom => nom.startsWith('firebase-')), [`firebase-${version}`], 'une seule version dans le projet');
});

test('allégé : les fonctions utilisées, ni plus ni moins ; poids surveillé ; fichiers demandés en une fois', async () => {
    const utilisees = objets => [...new Set([...sync.matchAll(new RegExp(`\\b(?:${objets})\\??\\.(\\w+)`, 'g'))].map(trouvee => trouvee[1]))].sort();
    assert.deepEqual(utilisees('appSdk'), FONCTIONS.app);
    assert.deepEqual(utilisees('authSdk|loadedAuthSdk'), [...FONCTIONS.auth].sort());
    assert.deepEqual(utilisees('firestoreSdk'), [...FONCTIONS.firestore].sort());
    for (const [nom, maximum] of [['app', 14], ['auth', 24], ['firestore', 110]]) {
        const poids = gzipSync(await lire(`${DOSSIER}/firebase-${nom}.js`)).length / 1024;
        assert.ok(poids < maximum, `firebase-${nom}.js : ${Math.round(poids)} Ko compressés`);
    }
    assert.doesNotMatch(await lire(`${DOSSIER}/firebase-app.js`), /\bfrom\s*["']/, 'firebase-app.js ne dépend de rien');
    for (const nom of ['auth', 'firestore']) assert.deepEqual([...(await lire(`${DOSSIER}/firebase-${nom}.js`)).matchAll(/\bfrom\s*"([^"]+)"/g)].map(trouvee => trouvee[1]), ['./firebase-app.js']);
});

test('aucun script du site ne vient plus de gstatic, et les trois fichiers sont précachés sous l’adresse demandée', async () => {
    const sw = await lire('sw.js');
    for (const nom of NOMS) {
        assert.ok(sync.includes('import(`${FIREBASE_BASE}/firebase-' + nom + '.js`)'));
        assert.equal(new URL(`../${DOSSIER}/firebase-${nom}.js`, 'https://exemple.test/GetReady/js/firebase-sync.js').pathname, `/GetReady/${DOSSIER}/firebase-${nom}.js`);
        assert.ok(sw.includes(`'./${DOSSIER}/firebase-${nom}.js'`));
        assert.doesNotMatch(await lire(`${DOSSIER}/firebase-${nom}.js`), /(?:from|import)\s*\(?["']https?:/);
    }
    for (const fichier of ['index.html', ...(await readdir(new URL('../js/', import.meta.url), { recursive: true })).filter(nom => nom.endsWith('.js')).map(nom => `js/${nom}`)]) {
        assert.doesNotMatch(await lire(fichier), /gstatic\.com/, fichier);
    }
});
