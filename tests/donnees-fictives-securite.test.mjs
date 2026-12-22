// Garde-fous du mode « données fictives » (décision 0002, acceptée le 17/12/2026).
//
// Le mode fictif ne doit exister QUE dans la page servie par outils/donnees-fictives/serveur.mjs
// (npm run fictif, http://127.0.0.1:8010). Le site publié (index.html, sw.js, js/) ne doit rien en savoir,
// et le vrai chemin vers Firebase doit rester intact. Ces tests lisent seulement des fichiers du dépôt :
// aucun réseau, aucun serveur.
import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const RACINE = fileURLToPath(new URL('..', import.meta.url));
const lire = chemin => readFile(path.join(RACINE, chemin), 'utf8');

// Mots qui trahiraient le mode fictif dans le site publié.
const MOTS_DU_MODE_FICTIF = ['__fictif', 'donnees-fictives', 'getreadyFictif', 'exemple.test', 'fictif-lea', 'outils/'];

// Retire les commentaires JavaScript (/* … */ et // … en début de ligne ou après un espace),
// pour ne juger que le code. Une adresse comme « https://… » n'est pas touchée (« // » suit « : »).
function sansCommentaires(code) {
    return code.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, '$1');
}

test('index.html du dépôt : ni import map, ni balise du mode fictif, et toujours un seul script en ligne', async () => {
    const html = await lire('index.html');
    assert.doesNotMatch(html, /type\s*=\s*["']?importmap/i, 'l’import map est ajoutée seulement par le serveur local');
    assert.ok(!html.includes('getready-donnees-fictives'), 'la balise du mode fictif est ajoutée seulement par le serveur local');
    for (const mot of MOTS_DU_MODE_FICTIF) assert.ok(!html.includes(mot), `index.html ne doit pas contenir ${mot}`);
    // La CSP du mode fictif est placée après le script en ligne de <head> : s'il en apparaît un autre,
    // il faut revérifier preparerPage (et la règle « aucun JavaScript dans le HTML »).
    const enLigne = [...html.matchAll(/<script\b([^>]*)>/gi)].filter(m => !/\bsrc\s*=/i.test(m[1]));
    assert.equal(enLigne.length, 1, 'exactement un script en ligne dans index.html');
    assert.ok(enLigne[0].index < html.indexOf('</head>'), 'ce script en ligne est dans <head>');
});

test('sw.js : le précache ne contient rien du mode fictif', async () => {
    const sw = await lire('sw.js');
    const liste = sw.match(/const PRECACHE_URLS = \[([\s\S]*?)\];/)?.[1];
    assert.ok(liste, 'PRECACHE_URLS introuvable dans sw.js');
    const adresses = [...liste.matchAll(/'([^']+)'/g)].map(m => m[1]);
    assert.ok(adresses.length > 5, 'liste de précache bien lue');
    for (const adresse of adresses) {
        assert.ok(!adresse.includes('outils/') && !adresse.includes('__fictif'), `précache interdit : ${adresse}`);
    }
    for (const mot of MOTS_DU_MODE_FICTIF) assert.ok(!sw.includes(mot), `sw.js ne doit pas contenir ${mot}`);
});

test('js/ : aucun fichier du site ne parle du mode fictif', async () => {
    const fichiers = (await readdir(path.join(RACINE, 'js'), { recursive: true })).filter(nom => /\.m?js$/.test(nom));
    assert.ok(fichiers.includes('app.js') && fichiers.includes('firebase-sync.js'));
    for (const nom of fichiers) {
        const code = await lire(path.join('js', nom));
        for (const mot of MOTS_DU_MODE_FICTIF) assert.ok(!code.includes(mot), `js/${nom} ne doit pas contenir ${mot}`);
    }
});

test('js/firebase-sync.js garde son chemin vers le vrai Firebase', async () => {
    const source = await lire('js/firebase-sync.js');
    assert.match(source, /projectId:\s*["']getready-77e40["']/);
    assert.match(source, /^const FIREBASE_VERSION = '\d+\.\d+\.\d+';$/m);
    assert.match(source, /^const FIREBASE_BASE = `\.\.\/vendor\/firebase-\$\{FIREBASE_VERSION\}`;$/m);
    // Les trois chargements du SDK, et aucun autre import() : sinon l'import map du serveur local
    // ne couvrirait plus tout, et il faudrait revoir outils/donnees-fictives/serveur.mjs.
    const imports = [...source.matchAll(/import\(([^)]*)\)/g)].map(m => m[1]);
    assert.deepEqual(imports.sort(), [
        '`${FIREBASE_BASE}/firebase-app.js`',
        '`${FIREBASE_BASE}/firebase-auth.js`',
        '`${FIREBASE_BASE}/firebase-firestore.js`'
    ]);
    // Le bloc de démarrage qui choisit entre démo et vrai Firebase est toujours là.
    assert.ok(source.includes("if (isDemoPreviewUrl(window.location.href)) {\n    // The demo uses isolated local data and never needs an account or Firebase.\n    setAuthGate('open');\n} else {\n    createAccountPanel();\n    setAuthGate('loading');\n    initializeFirebase();\n}"));
});

test('faux modules Firebase : ils ne peuvent rien envoyer sur le réseau', async t => {
    const dossier = path.join(RACINE, 'outils/donnees-fictives/firebase');
    let fichiers;
    try {
        fichiers = (await readdir(dossier)).filter(nom => nom.endsWith('.mjs'));
    } catch {
        t.skip('outils/donnees-fictives/firebase/ n’existe pas encore');
        return;
    }
    if (!fichiers.length) { t.skip('aucun faux module pour l’instant'); return; }
    for (const nom of fichiers) {
        const brut = await lire(path.join('outils/donnees-fictives/firebase', nom));
        const code = sansCommentaires(brut);
        for (const [motif, explication] of [
            [/\bfetch\s*\(/, 'fetch('],
            [/\bXMLHttpRequest\b/, 'XMLHttpRequest'],
            [/\bWebSocket\b/, 'WebSocket'],
            [/\bsendBeacon\b/, 'sendBeacon'],
            [/\bEventSource\b/, 'EventSource'],
            [/\bimportScripts\b/, 'importScripts']
        ]) {
            assert.doesNotMatch(code, motif, `${nom} ne doit pas utiliser ${explication}`);
        }
        // Aucune adresse http(s) vers l'extérieur dans le code (les commentaires peuvent en citer).
        for (const [adresse] of code.matchAll(/https?:\/\/[^\s'"`)]+/g)) {
            let hote = '';
            try { hote = new URL(adresse).hostname; } catch { assert.fail(`${nom} : adresse illisible ${adresse}`); }
            assert.ok(['127.0.0.1', 'localhost', '[::1]'].includes(hote), `${nom} : adresse externe interdite ${adresse}`);
        }
        // Les imports restent dans le dossier (pas de module chargé d'ailleurs).
        for (const [, cible] of code.matchAll(/\bfrom\s+['"]([^'"]+)['"]/g)) {
            assert.ok(cible.startsWith('./') || cible.startsWith('../'), `${nom} : import interdit ${cible}`);
        }
        for (const [, cible] of code.matchAll(/\bimport\s*\(\s*['"`]([^'"`]+)['"`]/g)) {
            assert.ok(cible.startsWith('./') || cible.startsWith('../'), `${nom} : import() interdit ${cible}`);
        }
    }
});

test('serveur et vols fictifs : seulement des modules intégrés à Node, aucun appel vers l’extérieur', async () => {
    for (const nom of ['serveur.mjs', 'vols.mjs']) {
        const code = sansCommentaires(await lire(path.join('outils/donnees-fictives', nom)));
        for (const [, cible] of code.matchAll(/\bfrom\s+['"]([^'"]+)['"]/g)) {
            assert.ok(cible.startsWith('node:') || cible.startsWith('./'), `${nom} : import interdit ${cible}`);
        }
        // Un vrai appel import( … ), pas le texte « import(` » cherché dans js/firebase-sync.js (entre guillemets).
        assert.doesNotMatch(code, /(^|[^'"`\w])import\s*\(/m, `${nom} : pas d’import() à la demande`);
        assert.doesNotMatch(code, /node:(https|net|tls|dgram|child_process)/, `${nom} : pas d’autre accès réseau ou programme`);
        assert.doesNotMatch(code, /\bfetch\s*\(/, `${nom} : pas de fetch`);
        assert.doesNotMatch(code, /0\.0\.0\.0|'::'/, `${nom} : jamais d’écoute sur toutes les interfaces`);
    }
});

test('package.json : le site ne dépend d’aucun paquet ; outils de travail seulement (tests, et Vite pour la construction)', async () => {
    const paquet = JSON.parse(await lire('package.json'));
    assert.equal(paquet.scripts.fictif, 'node outils/donnees-fictives/serveur.mjs');
    assert.equal(paquet.dependencies, undefined, 'le site ne dépend d’aucun paquet');
    assert.deepEqual(Object.keys(paquet.devDependencies).sort(), ['@eslint/js', '@firebase/rules-unit-testing', 'eslint', 'firebase', 'globals', 'vite']);
    for (const [nom, version] of Object.entries(paquet.devDependencies)) assert.match(version, /^\d+\.\d+\.\d+$/, `${nom} : version exacte`);
});

test('mode d’emploi et serveur : aucun vrai prénom, aucune vraie destination', async () => {
    for (const chemin of ['outils/donnees-fictives/serveur.mjs', 'outils/donnees-fictives/vols.mjs', 'outils/donnees-fictives/LISEZMOI.md']) {
        const texte = await lire(chemin);
        assert.doesNotMatch(texte, /\b(Mohamed|Camille|Elea|Japon\w*|Lisbonne)\b|Éléa|notre-voyage/i, chemin);
        assert.doesNotMatch(texte, /AIza/, `${chemin} : aucune clé`);
    }
});
