// Construction (vite.config.mjs, lot 1a étape 1) : la liste hors ligne du service worker construit garde ce qui existe
// encore tel quel dans dist/ et reçoit les fichiers construits ; son numéro de cache suit le contenu.
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { preparerServiceWorker } from '../vite.config.mjs';

async function dossierConstruit(contenuApp) {
    const dist = await mkdtemp(path.join(tmpdir(), 'getready-dist-'));
    await mkdir(path.join(dist, 'assets'));
    await mkdir(path.join(dist, 'js'));
    await writeFile(path.join(dist, 'sw.js'), `const CACHE_VERSION = 'v1';\nconst PRECACHE_URLS = [\n    './',\n    './index.html',\n    './js/app.js?v=3',\n    './js/pwa.js?v=3',\n    './images/absente.png'\n];\nself.x = 1;\n`);
    await writeFile(path.join(dist, 'index.html'), '<!doctype html>');
    await writeFile(path.join(dist, 'js', 'pwa.js'), 'pwa');
    await writeFile(path.join(dist, 'assets', 'index-abc.js'), contenuApp);
    await writeFile(path.join(dist, 'assets', 'index-def.css'), 'css');
    return dist;
}

test('liste hors ligne : fichiers recopiés gardés (avec ?v=), fondus ou absents retirés, fichiers construits ajoutés', async () => {
    const dist = await dossierConstruit('app');
    try {
        const { liste, version } = await preparerServiceWorker(dist);
        assert.deepEqual(liste, ['./', './index.html', './js/pwa.js?v=3', './assets/index-abc.js', './assets/index-def.css']);
        assert.match(version, /^b[0-9a-f]{12}$/);
        const sw = await readFile(path.join(dist, 'sw.js'), 'utf8');
        assert.match(sw, new RegExp(`const CACHE_VERSION = '${version}';`));
        assert.match(sw, /"\.\/assets\/index-abc\.js"/);
        assert.match(sw, /self\.x = 1;/, 'le reste du service worker est inchangé');
    } finally { await rm(dist, { recursive: true, force: true }); }
});

test('numéro de cache : change quand un fichier change, pas sinon', async () => {
    const versions = [];
    for (const contenu of ['app', 'app', 'app modifiée']) {
        const dist = await dossierConstruit(contenu);
        try { versions.push((await preparerServiceWorker(dist)).version); } finally { await rm(dist, { recursive: true, force: true }); }
    }
    assert.equal(versions[0], versions[1]);
    assert.notEqual(versions[0], versions[2]);
});

test('configuration : construction relative au dossier du site, styles fondus avec leurs couches, site publié inchangé', async () => {
    const config = await readFile(new URL('../vite.config.mjs', import.meta.url), 'utf8');
    assert.match(config, /base: '\.\/',/);
    assert.match(config, /css: \{ transformer: 'lightningcss' \}/);
    assert.match(config, /index: path\.join\(RACINE, 'index\.html'\),\n\s+confidentialite: path\.join\(RACINE, 'confidentialite\.html'\)/);
    const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
    assert.match(html, /<script type="module" src="js\/app\.js\?v=\d+"><\/script>/, 'le site publié charge toujours les fichiers tels quels');
});

test('serveur de test : --construit sert dist/, le faux Firebase et les données inventées restant dans le dépôt', async () => {
    const { lireArguments } = await import('../outils/donnees-fictives/serveur.mjs');
    assert.equal(lireArguments(['--construit']).construit, true);
    assert.equal(lireArguments([]).construit, undefined);
    const serveur = await readFile(new URL('../outils/donnees-fictives/serveur.mjs', import.meta.url), 'utf8');
    assert.match(serveur, /options\.construit && racine === RACINE_DEPOT \? path\.join\(RACINE_DEPOT, 'dist'\) : racine/);
    assert.match(serveur, /const fictif = contexte\.construit && segments\[0\] === 'outils' && segments\[1\] === 'donnees-fictives';/);
});

test('carte : l’import de MapLibre reste tel quel dans la version construite ; garde-fou à la construction', async () => {
    const carte = await readFile(new URL('../js/carte.js', import.meta.url), 'utf8');
    assert.match(carte, /import\(\/\* @vite-ignore \*\/ `\.\.\/\$\{MAP_FOLDER\}\/maplibre-gl\.mjs`\)/);
    const { verifierImportsVariables } = await import('../vite.config.mjs');
    const dist = await mkdtemp(path.join(tmpdir(), 'getready-dist-'));
    try {
        await mkdir(path.join(dist, 'assets'));
        await writeFile(path.join(dist, 'assets', 'bon.js'), 'import(`../${x}/a.mjs`)');
        await verifierImportsVariables(dist);
        await writeFile(path.join(dist, 'assets', 'mauvais.js'), 'reject(new Error("Unknown variable dynamic import: x"))');
        await assert.rejects(verifierImportsVariables(dist), /mauvais\.js : import à chemin variable/);
    } finally { await rm(dist, { recursive: true, force: true }); }
});
