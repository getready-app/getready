// Serveur local du mode « données fictives » (décision 0002, acceptée le 17/12/2026).
// Fichiers testés : outils/donnees-fictives/serveur.mjs et outils/donnees-fictives/vols.mjs.
//
// Ce que ces tests prouvent :
// - la page servie reçoit, au bon endroit, la balise du mode fictif, l'import map (qui remplace le vrai
//   SDK Firebase par les faux modules), la règle de sécurité CSP, le titre et le bandeau ;
// - le serveur ne sert que les fichiers du dépôt, jamais un fichier caché, node_modules ou un fichier
//   placé à côté du dépôt ;
// - il refuse les ports du vrai mode (8000, 5500 et ceux autorisés par le Worker de vols) et n'écoute
//   que sur 127.0.0.1 ;
// - la recherche de vol répond au même format que le vrai Worker, avec des vols inventés.
// Les tests démarrent le vrai serveur sur un port libre choisi par le système (port 0).
// Aucun appel ne sort de la machine.
import assert from 'node:assert/strict';
import http from 'node:http';
import { access, copyFile, mkdir, mkdtemp, readFile, rm, symlink, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test, { after } from 'node:test';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

import {
    creerServeur,
    lireArguments,
    lirePortsInterdits,
    lireVersionFirebase,
    preparerPage,
    FAUX_MODULES,
    TEXTE_BANDEAU,
    URL_VOLS_FICTIFS
} from '../outils/donnees-fictives/serveur.mjs';
import { codeAppli } from './aides/lire-site.mjs';
import { rechercherVolFictif } from '../outils/donnees-fictives/vols.mjs';

const RACINE = fileURLToPath(new URL('..', import.meta.url));
const lire = chemin => readFile(path.join(RACINE, chemin), 'utf8');

const indexHtml = await lire('index.html');
const sourceSync = await lire('js/firebase-sync.js');
const sourceApp = await codeAppli();
const sourceCurrency = await lire('js/currency.js');
const sourceWorker = await lire('flight-api/src/index.js');
const wrangler = await lire('flight-api/wrangler.toml');
const vraiSw = await lire('sw.js');

// La version du SDK lue directement dans js/firebase-sync.js (rien n'est recopié à la main).
const VERSION = sourceSync.match(/const FIREBASE_VERSION = '([^']+)'/)?.[1];
assert.ok(VERSION, 'FIREBASE_VERSION introuvable dans js/firebase-sync.js');
const BASE_SDK = `/vendor/firebase-${VERSION}`;
const TEXTE_BANDEAU_ATTENDU = "Données fictives — rien n'est enregistré en ligne";

// ---------- Petits outils de lecture du HTML ----------

// Toutes les balises <script …> avec leur position et leurs attributs.
function scripts(html) {
    return [...html.matchAll(/<script\b([^>]*)>/gi)].map(m => ({ index: m.index, attributs: m[1] }));
}
const estEnLigne = s => !/\bsrc\s*=/i.test(s.attributs);
const estImportMap = s => /type\s*=\s*["']importmap["']/i.test(s.attributs);
const estModule = s => /type\s*=\s*["']module["']/i.test(s.attributs);

// Lit la balise CSP du mode fictif, la dernière (la première est celle du site, dans index.html) : sa position, son texte et ses directives (nom -> liste de valeurs).
function lireCsp(page) {
    const trouvees = [...page.matchAll(/<meta http-equiv="Content-Security-Policy" content="([^"]+)">/g)];
    assert.equal(trouvees.length, 2, 'celle du site, puis celle du mode fictif');
    assert.match(trouvees[0][1], /sha256-/);
    const directives = new Map();
    for (const partie of trouvees[1][1].split(';')) {
        const [nom, ...valeurs] = partie.trim().split(/\s+/);
        if (nom) directives.set(nom, valeurs);
    }
    return { index: trouvees[1].index, indexSite: trouvees[0].index, texte: trouvees[1][1], directives };
}

function lireImportMap(page) {
    const m = page.match(/<script type="importmap">([\s\S]*?)<\/script>/);
    assert.ok(m, 'import map introuvable');
    return JSON.parse(m[1]);
}

const pagePreparee = () => preparerPage(indexHtml, { versionFirebase: VERSION });

// ---------- preparerPage ----------

test('preparerPage : la balise du mode fictif et l’import map arrivent avant le premier module', () => {
    const page = pagePreparee();
    const premierModule = scripts(page).find(estModule);
    assert.ok(premierModule, 'la page charge bien un module (js/app.js)');
    const debutHead = page.search(/<head[\s>]/i);
    const finHead = page.indexOf('</head>');
    const meta = page.indexOf('<meta name="getready-donnees-fictives" content="1">');
    const importMaps = scripts(page).filter(estImportMap);

    assert.equal(page.split('name="getready-donnees-fictives"').length - 1, 1, 'une seule balise du mode fictif');
    assert.ok(meta > debutHead && meta < finHead, 'la balise du mode fictif est dans <head>');
    assert.ok(meta < premierModule.index);
    assert.equal(importMaps.length, 1, 'une seule import map');
    assert.ok(importMaps[0].index > debutHead && importMaps[0].index < finHead, 'l’import map est dans <head>');
    assert.ok(importMaps[0].index < premierModule.index, 'l’import map doit être lue avant le premier module');
});

test('preparerPage : les 3 adresses du SDK dans js/firebase-sync.js mènent aux faux modules', () => {
    const carte = lireImportMap(pagePreparee());
    assert.deepEqual(carte, {
        imports: {
            [`${BASE_SDK}/firebase-app.js`]: '/outils/donnees-fictives/firebase/firebase-app.mjs',
            [`${BASE_SDK}/firebase-auth.js`]: '/outils/donnees-fictives/firebase/firebase-auth.mjs',
            [`${BASE_SDK}/firebase-firestore.js`]: '/outils/donnees-fictives/firebase/firebase-firestore.mjs'
        }
    });
    assert.deepEqual(Object.values(carte.imports), Object.values(FAUX_MODULES));
    // Chaque import() du vrai fichier tombe exactement sur une clé de l'import map.
    const imports = [...sourceSync.matchAll(/import\(`\$\{FIREBASE_BASE\}(\/[^`]+)`\)/g)].map(m => BASE_SDK + m[1]);
    assert.equal(imports.length, 3);
    assert.deepEqual(imports.sort(), Object.keys(carte.imports).sort());
});

test('preparerPage : la CSP vient après l’import map et le script en ligne existant, avant </head>', () => {
    const page = pagePreparee();
    const csp = lireCsp(page);
    const finHead = page.indexOf('</head>');
    const tous = scripts(page);
    const importMap = tous.find(estImportMap);
    const enLigneDansHead = tous.filter(s => estEnLigne(s) && !estImportMap(s) && s.index < finHead);

    assert.ok(enLigneDansHead.length >= 1, 'le petit script en ligne d’index.html est bien dans <head>');
    assert.ok(csp.index > importMap.index && csp.indexSite > importMap.index, 'les deux CSP après l’import map (sinon elles la bloqueraient)');
    for (const s of enLigneDansHead) assert.ok(csp.index > s.index, 'CSP après le script en ligne (sinon il serait bloqué)');
    assert.ok(csp.index < finHead, 'une CSP en <meta> n’est lue que dans <head>');
});

test('preparerPage : la CSP n’autorise que les scripts du site et les services gratuits prévus', () => {
    const { texte, directives } = lireCsp(pagePreparee());
    assert.deepEqual(directives.get('script-src'), ["'self'"], 'script-src vaut exactement \'self\'');
    assert.deepEqual(new Set(directives.get('connect-src')), new Set(["'self'", 'https://api.open-meteo.com', 'https://tiles.openfreemap.org', 'https://photon.komoot.io', 'https://open.er-api.com']));
    assert.deepEqual(new Set(directives.get('frame-src')), new Set(['https://www.google.com', 'https://maps.google.com']));
    for (const interdit of ['gstatic', 'googleapis', 'firebaseio', 'firebase', 'workers.dev', 'allorigins', 'rapidapi', "'unsafe-inline'", "'unsafe-eval'", ' * ', 'http:']) {
        assert.ok(!texte.includes(interdit), `la CSP ne doit pas contenir ${interdit}`);
    }
});

test('preparerPage : la CSP suit les vrais appels du code (météo, taux, cartes)', () => {
    const { directives } = lireCsp(pagePreparee());
    const connect = directives.get('connect-src');
    const frame = directives.get('frame-src');
    // Météo : adresse écrite dans js/app.js.
    const meteo = sourceApp.match(/`(https:\/\/api\.open-meteo\.com)\//)?.[1];
    assert.ok(meteo, 'appel météo introuvable dans js/app.js');
    assert.ok(connect.includes(meteo));
    // Taux de change : adresse écrite dans js/currency.js.
    const taux = sourceCurrency.match(/RATES_URL = '([^']+)'/)?.[1];
    assert.ok(taux, 'RATES_URL introuvable dans js/currency.js');
    assert.ok(connect.includes(new URL(taux).origin));
    // Cartes : adresses des iframes construites par js/app.js.
    const cartes = [...sourceApp.matchAll(/`(https:\/\/[^/`$]+)\/maps\?/g)].map(m => m[1]);
    assert.ok(cartes.length >= 1, 'adresse des cartes introuvable dans js/app.js');
    for (const origine of cartes) assert.ok(frame.includes(origine), `${origine} doit être permis dans frame-src`);
});

test('preparerPage : option sans externe, tout appel ou cadre vers l’extérieur est bloqué', () => {
    const page = preparerPage(indexHtml, { versionFirebase: VERSION, sansExterne: true });
    const { directives } = lireCsp(page);
    assert.deepEqual(directives.get('script-src'), ["'self'"]);
    assert.deepEqual(directives.get('connect-src'), ["'self'"]);
    assert.deepEqual(directives.get('frame-src'), ["'self'"]);
    assert.equal(scripts(page).filter(estImportMap).length, 1, 'l’import map reste là');
});

test('preparerPage : option sans import map, la page garde la CSP pour échouer « fermé »', () => {
    const page = preparerPage(indexHtml, { sansImportmap: true });
    assert.equal(scripts(page).filter(estImportMap).length, 0);
    assert.ok(page.includes('<meta name="getready-donnees-fictives" content="1">'));
    assert.deepEqual(lireCsp(page).directives.get('script-src'), ["'self'"], 'scripts du site seulement');
    assert.ok(page.includes(TEXTE_BANDEAU_ATTENDU));
});

test('preparerPage : titre préfixé « [Données fictives] »', () => {
    const titreOriginal = indexHtml.match(/<title>([\s\S]*?)<\/title>/)[1];
    const titres = [...pagePreparee().matchAll(/<title>([\s\S]*?)<\/title>/g)].map(m => m[1]);
    assert.deepEqual(titres, [`[Données fictives] ${titreOriginal}`]);
});

test('preparerPage : bandeau visible, même sur l’écran de connexion', () => {
    const page = pagePreparee();
    assert.equal(TEXTE_BANDEAU, TEXTE_BANDEAU_ATTENDU);
    // Le bandeau est le premier élément de <body>.
    const body = page.match(/<body[^>]*>\s*(<(\w+)[^>]*class="getready-fictif-bandeau"[^>]*>([\s\S]*?)<\/\2>)/);
    assert.ok(body, 'le bandeau doit suivre directement <body>');
    assert.equal(body[3].trim(), TEXTE_BANDEAU_ATTENDU);
    // Son style est dans <head>, entièrement dans la couche epure-force : ses !important l'emportent sur
    // « html.auth-required body > :not(#auth-gate) { visibility:hidden!important } » de css/base.css.
    const styles = [...page.matchAll(/<style>([\s\S]*?)<\/style>/g)].filter(style => style[1].includes('getready-fictif-bandeau'));
    assert.equal(styles.length, 1);
    assert.ok(styles[0].index < page.indexOf('</head>'));
    const css = styles[0][1].trim();
    assert.ok(css.startsWith('@layer epure-force {') && css.endsWith('}'), 'tout le CSS du bandeau est dans @layer epure-force');
    const regle = css.match(/\.getready-fictif-bandeau \{([^}]*)\}/)?.[1];
    assert.ok(regle, 'règle du bandeau introuvable');
    assert.match(regle, /visibility: visible !important;/);
    const zIndex = Number(regle.match(/z-index: (\d+) !important;/)?.[1]);
    assert.ok(zIndex > 10000, 'au-dessus de l’écran de connexion (z-index 10000)');
    // Place prévue : le bandeau prend sa propre place en haut ; l'écran de connexion et la barre du haut
    // commencent sous lui ; il ne touche pas à la barre de navigation du bas.
    assert.match(css, /\.auth-gate \{ top: var\(--getready-fictif-hauteur\) !important; \}/);
    assert.match(css, /\.app-topbar \{ top: var\(--getready-fictif-hauteur\) !important; \}/);
    // Seule exception : le site ajouté à l'écran d'accueil, où il flotte au-dessus des onglets pour montrer le vrai haut.
    const [ordinaire, installe] = css.split('@media (display-mode: standalone)');
    assert.ok(!/(^|[^-\w])bottom\s*:/.test(ordinaire), 'le bandeau ne se place jamais en bas (barre de navigation)');
    assert.match(installe, /bottom: calc\(68px \+ env\(safe-area-inset-bottom, 0px\)\) !important/);
});

test('preparerPage : rien d’autre ne change dans la page, et aucun JavaScript n’est ajouté', () => {
    const page = pagePreparee();
    // Tout ce qui suit <body> est identique (le bandeau est seulement ajouté au début).
    const finBody = indexHtml.slice(indexHtml.indexOf('<body>') + '<body>'.length);
    assert.ok(page.endsWith(finBody));
    // Chaque ligne de <head> est conservée (seul le titre change).
    const headOriginal = indexHtml.slice(0, indexHtml.indexOf('</head>'));
    for (const ligne of headOriginal.split('\n').map(l => l.trim()).filter(Boolean)) {
        if (ligne.startsWith('<title>')) continue;
        assert.ok(page.includes(ligne), `ligne perdue : ${ligne}`);
    }
    // Même nombre de scripts en ligne exécutables qu'avant (l'import map est du JSON, pas du JavaScript).
    const enLigne = html => scripts(html).filter(s => estEnLigne(s) && !estImportMap(s)).length;
    assert.equal(enLigne(page), enLigne(indexHtml));
    assert.equal(preparerPage(indexHtml, { versionFirebase: VERSION }), page, 'même entrée, même sortie');
});

test('preparerPage : refuse une version absente, une import map déjà présente ou une page sans <head>', () => {
    assert.throws(() => preparerPage(indexHtml, {}), /FIREBASE_VERSION/);
    assert.throws(() => preparerPage(indexHtml, { versionFirebase: '10.12' }), /FIREBASE_VERSION/);
    const avecImportMap = indexHtml.replace('</head>', '<script type="importmap">{"imports":{}}</script></head>');
    assert.throws(() => preparerPage(avecImportMap, { versionFirebase: VERSION }), /import map/);
    assert.throws(() => preparerPage('<!DOCTYPE html><html><body></body></html>', { versionFirebase: VERSION }), /<head>/);
});

test('lireVersionFirebase : lit la version de js/firebase-sync.js et refuse un chargement qui aurait changé', () => {
    assert.equal(lireVersionFirebase(sourceSync), VERSION);
    assert.throws(() => lireVersionFirebase(sourceSync.replace(/const FIREBASE_VERSION = [^\n]+\n/, '')), /FIREBASE_VERSION/);
    assert.throws(() => lireVersionFirebase(sourceSync.replace('`../vendor/firebase-', '`https://cdn.exemple.invalid/')), /FIREBASE_BASE/);
    assert.throws(() => lireVersionFirebase(sourceSync.replace('/firebase-auth.js`', '/firebase-auth-compat.js`')), /firebase-auth\.js/);
});

// ---------- Vols fictifs (vols.mjs) ----------

// Clés renvoyées par mapFlight() dans le vrai Worker, lues dans flight-api/src/index.js.
function clesDuWorker() {
    const debut = sourceWorker.indexOf('function mapFlight');
    const fin = sourceWorker.indexOf('function localTime');
    assert.ok(debut > 0 && fin > debut, 'mapFlight introuvable dans le Worker');
    const corps = sourceWorker.slice(debut, fin);
    const debutAeroport = corps.indexOf('return {');
    const blocAeroport = corps.slice(debutAeroport, corps.indexOf('};', debutAeroport));
    const blocVol = corps.slice(corps.lastIndexOf('return {'));
    return {
        vol: [...blocVol.matchAll(/^ {4}(\w+):/gm)].map(m => m[1]).sort(),
        aeroport: [...blocAeroport.matchAll(/^ {6}(\w+):/gm)].map(m => m[1]).sort()
    };
}

test('vols : ZZ1234 et ZZ1235 renvoient un résultat au format exact du Worker', () => {
    const cles = clesDuWorker();
    assert.ok(cles.vol.length >= 10 && cles.aeroport.length >= 10, 'clés du Worker bien relevées');
    for (const numero of ['ZZ1234', 'ZZ1235']) {
        const { statut, corps } = rechercherVolFictif({ numero, date: '2026-12-15' });
        assert.equal(statut, 200);
        assert.deepEqual(Object.keys(corps), ['results'], 'comme le Worker : pas de message quand un vol est trouvé');
        assert.equal(corps.results.length, 1);
        const vol = corps.results[0];
        assert.deepEqual(Object.keys(vol).sort(), cles.vol);
        assert.deepEqual(Object.keys(vol.departure).sort(), cles.aeroport);
        assert.deepEqual(Object.keys(vol.arrival).sort(), cles.aeroport);
        assert.equal(vol.number, numero);
        // Affiché par app.js : nom de la compagnie puis code entre parenthèses.
        assert.equal([vol.airline, vol.airlineCode && `(${vol.airlineCode})`].filter(Boolean).join(' '), 'Compagnie fictive (ZZ)');
        assert.ok(Array.isArray(vol.quality) && Array.isArray(vol.departure.quality));
        for (const cote of [vol.departure, vol.arrival]) {
            assert.match(cote.time, /^\d{2}:\d{2}$/);
            assert.match(cote.code, /^[A-Z]{3}$/);
        }
    }
    const aller = rechercherVolFictif({ numero: 'ZZ1234', date: '2026-12-15' }).corps.results[0];
    const retour = rechercherVolFictif({ numero: 'ZZ1235', date: '2026-12-22' }).corps.results[0];
    assert.equal(aller.arrival.code, retour.departure.code, 'ZZ1235 est le retour de ZZ1234');
    assert.equal(aller.departure.code, retour.arrival.code);
});

test('vols : ZZ0000 et tout autre numéro ne trouvent rien, ZZ9999 simule une panne', () => {
    for (const numero of ['ZZ0000', 'AF1234', 'ABC', '', undefined]) {
        const { statut, corps } = rechercherVolFictif({ numero, date: '2026-12-15' });
        assert.equal(statut, 200);
        assert.deepEqual(corps.results, []);
        assert.equal(typeof corps.message, 'string');
        assert.ok(corps.message.length > 0);
    }
    assert.deepEqual(rechercherVolFictif({ numero: 'ZZ9999', date: '2026-12-15' }), {
        statut: 503,
        corps: { error: 'Service de vol fictif indisponible' }
    });
});

test('vols : le numéro est lu comme le fait le Worker (majuscules, sans espace ni tiret)', () => {
    for (const numero of ['zz1234', 'ZZ 1234', 'zz-1234']) {
        assert.equal(rechercherVolFictif({ numero, date: '2026-12-15' }).corps.results.length, 1);
    }
    assert.equal(rechercherVolFictif({ numero: 'zz 9999' }).statut, 503);
});

test('vols : uniquement des données inventées', () => {
    const tout = JSON.stringify(['ZZ1234', 'ZZ1235', 'ZZ0000', 'ZZ9999', 'AF1234'].map(numero => rechercherVolFictif({ numero, date: '2026-12-15' })));
    assert.doesNotMatch(tout, /Mohamed|Camille|Éléa|Japon|Lisbonne|Tokyo|Osaka|Kyoto/i);
    assert.match(tout, /Compagnie fictive/);
});

// ---------- Serveur HTTP ----------

const serveursOuverts = [];
after(async () => { await Promise.all(serveursOuverts.map(s => s.fermer())); });

async function demarrer(options = {}, racine = RACINE) {
    const serveur = await creerServeur({ port: 0, racine, options });
    serveursOuverts.push(serveur);
    return serveur;
}

let serveurParDefaut;
const serveurNormal = async () => (serveurParDefaut ??= await demarrer());

// Requête HTTP « brute » : le chemin est envoyé tel quel (Node ne retire ni « .. » ni « %2e »).
function requete(serveur, chemin, { methode = 'GET', entetes = {}, corps } = {}) {
    return new Promise((resolve, reject) => {
        const req = http.request({ host: '127.0.0.1', port: serveur.port, path: chemin, method: methode, headers: entetes, agent: false }, res => {
            const morceaux = [];
            res.on('data', morceau => morceaux.push(morceau));
            res.on('end', () => resolve({ statut: res.statusCode, entetes: res.headers, texte: Buffer.concat(morceaux).toString('utf8') }));
        });
        req.on('error', reject);
        if (corps !== undefined) req.write(corps);
        req.end();
    });
}

test('serveur : écoute seulement sur 127.0.0.1', async () => {
    const serveur = await serveurNormal();
    const adresse = serveur.serveur.address();
    assert.equal(adresse.address, '127.0.0.1');
    assert.equal(adresse.family, 'IPv4');
    assert.equal(serveur.url, `http://127.0.0.1:${serveur.port}`);
});

test('serveur : / et /index.html renvoient la page préparée', async () => {
    const serveur = await serveurNormal();
    const attendu = preparerPage(await lire('index.html'), { versionFirebase: VERSION });
    for (const chemin of ['/', '/index.html', '/?demo=japon', '/?invite=invitation-fictive-valide']) {
        const reponse = await requete(serveur, chemin);
        assert.equal(reponse.statut, 200, chemin);
        assert.equal(reponse.entetes['content-type'], 'text/html; charset=utf-8');
        assert.equal(reponse.texte, attendu, chemin);
    }
    const tete = await requete(serveur, '/', { methode: 'HEAD' });
    assert.equal(tete.statut, 200);
    assert.equal(tete.texte, '');
});

test('serveur : sert les fichiers du dépôt avec le bon type, .mjs et .js en text/javascript', async () => {
    const serveur = await serveurNormal();
    const attendus = [
        ['/js/firebase-sync.js', 'text/javascript; charset=utf-8'],
        ['/js/app.js?v=1', 'text/javascript; charset=utf-8'],
        ['/outils/donnees-fictives/vols.mjs', 'text/javascript; charset=utf-8'],
        ['/css/app.css?v=1', 'text/css; charset=utf-8'],
        ['/manifest.json', 'application/json; charset=utf-8'],
        ['/images/icon-192.png', 'image/png'],
        ['/vendor/fontawesome-free-6.4.0/webfonts/fa-solid-900.woff2', 'font/woff2']
    ];
    // Les faux modules (écrits par un autre agent) : seulement s'ils existent déjà.
    for (const chemin of Object.values(FAUX_MODULES)) {
        try { await access(path.join(RACINE, chemin)); attendus.push([chemin, 'text/javascript; charset=utf-8']); } catch { /* pas encore écrit */ }
    }
    for (const [chemin, type] of attendus) {
        const reponse = await requete(serveur, chemin);
        assert.equal(reponse.statut, 200, chemin);
        assert.equal(reponse.entetes['content-type'], type, chemin);
    }
    const sync = await requete(serveur, '/js/firebase-sync.js');
    assert.equal(sync.texte, sourceSync, 'les fichiers du site sont servis sans changement');
});

test('serveur : Cache-Control: no-store et nosniff sur toutes les réponses', async () => {
    const serveur = await serveurNormal();
    const reponses = await Promise.all([
        requete(serveur, '/'),
        requete(serveur, '/js/app.js'),
        requete(serveur, '/sw.js'),
        requete(serveur, '/js/flight-api-config.js'),
        requete(serveur, '/js/inexistant.js'),
        requete(serveur, '/.git/config'),
        requete(serveur, '/__fictif/reinitialiser'),
        requete(serveur, `${URL_VOLS_FICTIFS}/api/flight-search`, { methode: 'POST', entetes: { 'Content-Type': 'application/json' }, corps: JSON.stringify({ flightNumber: 'ZZ1234', date: '2026-12-15' }) })
    ]);
    for (const reponse of reponses) {
        assert.equal(reponse.entetes['cache-control'], 'no-store');
        assert.equal(reponse.entetes['x-content-type-options'], 'nosniff');
    }
    assert.equal(reponses[4].statut, 404);
});

test('serveur : refuse « .. », les chemins encodés, absolus, cachés, node_modules et les types non prévus', async () => {
    const serveur = await serveurNormal();
    const vraieCopie = 'notre-voyage-au-japon-cap-commun.json'; // rangée à côté du dépôt : ne doit jamais sortir
    const refuses = [
        `/../${vraieCopie}`,
        `/js/../../${vraieCopie}`,
        `/%2e%2e/${vraieCopie}`,
        `/%2E%2E/${vraieCopie}`,
        `/js/%2e%2e/%2e%2e/${vraieCopie}`,
        `/.%2e/${vraieCopie}`,
        `/..%2f${vraieCopie}`,
        `/..%5c${vraieCopie}`,
        `/js/..\\..\\${vraieCopie}`,
        `//${vraieCopie}`,
        '//etc/passwd',
        '/%2fetc%2fpasswd',
        `http://127.0.0.1/../${vraieCopie}`,
        '/.git/config',
        '/.git/HEAD',
        '/.env',
        '/.gitignore',
        '/.claude/settings.local.json',
        '/flight-api/.dev.vars',
        '/flight-api/.wrangler/state.json',
        '/node_modules/firebase/package.json',
        '/js/%00.js',
        '/firestore-debug.log',
        '/flight-api/wrangler.toml'
    ];
    for (const chemin of refuses) {
        const reponse = await requete(serveur, chemin);
        assert.ok([400, 403, 404].includes(reponse.statut), `${chemin} doit être refusé (reçu ${reponse.statut})`);
        assert.ok(reponse.texte.length < 200, `${chemin} : seulement un court message`);
        assert.equal(reponse.entetes['content-type'], 'text/plain; charset=utf-8', chemin);
    }
    for (const chemin of [`/../${vraieCopie}`, `/%2e%2e/${vraieCopie}`, '/.git/config', '/.env', '/node_modules/firebase/package.json']) {
        assert.equal((await requete(serveur, chemin)).statut, 403, `${chemin} : refus explicite`);
    }
});

test('serveur : la page d’accueil n’est jamais servie brute (elle chargerait le vrai Firebase)', async () => {
    // Le disque du Mac ne distingue pas majuscules et minuscules : /INDEX.HTML désigne le même fichier.
    // Il ramène aussi certains caractères spéciaux à des lettres simples : « ﬂ » (%EF%AC%82, une seule lettre
    // pour « fl ») ou « ſ » (%C5%BF, un ancien « s »). Une barre finale (« sw.js/ ») désigne aussi le fichier.
    // Ces adresses ne doivent jamais donner la vraie configuration du Worker ni le vrai sw.js (constat securite-F1).
    const serveur = await serveurNormal();
    const brute = await lire('index.html');
    const variantes = [
        '/INDEX.HTML', '/Index.html', '/index.html/', '/index.htm', '/index.html%20', '/docs/maquettes/accueil-epure.html',
        '/SW.JS', '/JS/FLIGHT-API-CONFIG.JS',
        '/js/flight-api-config.js/', '/js/%EF%AC%82ight-api-config.js', '/JS/%EF%AC%82IGHT-API-CONFIG.JS',
        '/sw.js/', '/%C5%BFw.js', '/%C5%BFW.JS'
    ];
    for (const chemin of variantes) {
        const reponse = await requete(serveur, chemin);
        assert.notEqual(reponse.texte, brute, chemin);
        if (reponse.statut === 200 && reponse.entetes['content-type'].startsWith('text/html')) {
            assert.ok(reponse.texte.includes('<meta name="getready-donnees-fictives" content="1">'), `${chemin} : page préparée`);
        }
        // La règle du site (CSP) cite l'adresse du Worker ; celle du mode fictif, ajoutée ensuite, la bloque.
        const sansRegle = reponse.texte.replace(/<meta http-equiv="Content-Security-Policy"[^>]*>/g, '');
        assert.ok(!sansRegle.includes('workers.dev'), `${chemin} : jamais la vraie configuration du Worker`);
        assert.ok(!reponse.texte.includes('PRECACHE_URLS'), `${chemin} : jamais le vrai sw.js par défaut`);
    }
});

test('serveur : un lien qui sort du dépôt n’est jamais suivi', async t => {
    // Faux dépôt dans un dossier temporaire, avec un « secret » à côté et un lien qui pointe vers lui.
    const dossier = await mkdtemp(path.join(os.tmpdir(), 'getready-fictif-'));
    t.after(() => rm(dossier, { recursive: true, force: true }));
    const depot = path.join(dossier, 'depot');
    await mkdir(path.join(depot, 'js'), { recursive: true });
    await mkdir(path.join(depot, 'flight-api'), { recursive: true });
    await copyFile(path.join(RACINE, 'index.html'), path.join(depot, 'index.html'));
    await copyFile(path.join(RACINE, 'js/firebase-sync.js'), path.join(depot, 'js/firebase-sync.js'));
    await copyFile(path.join(RACINE, 'flight-api/wrangler.toml'), path.join(depot, 'flight-api/wrangler.toml'));
    await writeFile(path.join(dossier, 'secret.json'), '{"secret":"ne-doit-pas-sortir"}');
    await symlink(path.join(dossier, 'secret.json'), path.join(depot, 'lien.json'));
    await symlink(dossier, path.join(depot, 'dossier-lien'));

    const serveur = await demarrer({}, depot);
    for (const chemin of ['/lien.json', '/dossier-lien/secret.json', '/../secret.json', '/%2e%2e/secret.json']) {
        const reponse = await requete(serveur, chemin);
        assert.ok([403, 404].includes(reponse.statut), `${chemin} (reçu ${reponse.statut})`);
        assert.ok(!reponse.texte.includes('ne-doit-pas-sortir'), chemin);
    }
    assert.equal((await requete(serveur, '/')).statut, 200, 'le faux dépôt fonctionne par ailleurs');
});

test('serveur : le vrai SDK Firebase (vendor/firebase-…) n’est jamais servi, quelle que soit l’adresse ou l’option', async () => {
    for (const serveur of [await serveurNormal(), await demarrer({ sansImportmap: true }), await demarrer({ avecSw: true })]) {
        for (const nom of ['app', 'auth', 'firestore']) {
            for (const chemin of [`${BASE_SDK}/firebase-${nom}.js`, `${BASE_SDK}/firebase-${nom}.js?x=1`, `/VENDOR/Firebase-${VERSION}/FIREBASE-${nom}.JS`, `/vendor/%66irebase-${VERSION}/firebase-${nom}.js`]) {
                const reponse = await requete(serveur, chemin);
                assert.ok(reponse.texte.length < 400, `${chemin} : pas le vrai fichier`);
                if (reponse.statut === 200) assert.match(reponse.texte, /^throw new Error\('Mode données fictives : le vrai SDK est refusé\.'\);$/m, chemin);
            }
            assert.equal((await requete(serveur, `${BASE_SDK}/firebase-${nom}.js`)).statut, 200, 'le vrai sw.js peut s’installer');
        }
    }
    assert.equal((await requete(await serveurNormal(), '/vendor/fontawesome-free-6.4.0/css/all.min.css')).statut, 200, 'les icônes restent servies');
});

test('serveur : un autre chemin vers la configuration du Worker ou vers sw.js donne toujours le remplacement', async t => {
    // Le remplacement est décidé sur le VRAI fichier visé (après realpath), pas sur le texte de l'adresse :
    // un lien placé dans le dépôt qui pointe vers ces fichiers ne doit pas servir les vrais (constat securite-F1).
    // Ce test marche sur tous les disques, même ceux qui distinguent majuscules et minuscules.
    const dossier = await mkdtemp(path.join(os.tmpdir(), 'getready-fictif-'));
    t.after(() => rm(dossier, { recursive: true, force: true }));
    const depot = path.join(dossier, 'depot');
    await mkdir(path.join(depot, 'js'), { recursive: true });
    await mkdir(path.join(depot, 'flight-api'), { recursive: true });
    await copyFile(path.join(RACINE, 'index.html'), path.join(depot, 'index.html'));
    await copyFile(path.join(RACINE, 'js/firebase-sync.js'), path.join(depot, 'js/firebase-sync.js'));
    await copyFile(path.join(RACINE, 'flight-api/wrangler.toml'), path.join(depot, 'flight-api/wrangler.toml'));
    // Faux « vrais » fichiers, reconnaissables à leur contenu.
    await writeFile(path.join(depot, 'js/flight-api-config.js'), "window.CAP_COMMUN_FLIGHT_API_URL = 'https://vrai-worker.workers.dev';\n");
    await writeFile(path.join(depot, 'sw.js'), "const PRECACHE_URLS = ['./'];\n");
    await symlink(path.join(depot, 'js/flight-api-config.js'), path.join(depot, 'js/autre-config.js'));
    await symlink(path.join(depot, 'sw.js'), path.join(depot, 'autre-sw.js'));
    await symlink(path.join(depot, 'js'), path.join(depot, 'scripts'));

    const serveur = await demarrer({}, depot);
    for (const chemin of ['/js/flight-api-config.js', '/js/autre-config.js', '/scripts/flight-api-config.js', '/scripts/autre-config.js', '/js/flight-api-config.js/']) {
        const reponse = await requete(serveur, chemin);
        assert.ok(!reponse.texte.includes('workers.dev'), `${chemin} : jamais la vraie configuration du Worker (reçu ${reponse.statut})`);
        if (reponse.statut === 200) assert.match(reponse.texte, /CAP_COMMUN_FLIGHT_API_URL = '\/__fictif\/vols'/, `${chemin} : configuration fictive`);
    }
    for (const chemin of ['/sw.js', '/autre-sw.js', '/sw.js/']) {
        const reponse = await requete(serveur, chemin);
        assert.ok(!reponse.texte.includes('PRECACHE_URLS'), `${chemin} : jamais le vrai sw.js par défaut (reçu ${reponse.statut})`);
        if (reponse.statut === 200) assert.match(reponse.texte, /registration\.unregister\(\)/, `${chemin} : service worker neutre`);
    }
    // Avec --avec-sw, le vrai sw.js est voulu : il est servi, quel que soit le chemin.
    const avecSw = await demarrer({ avecSw: true }, depot);
    assert.match((await requete(avecSw, '/autre-sw.js')).texte, /PRECACHE_URLS/);
    assert.match((await requete(avecSw, '/sw.js')).texte, /PRECACHE_URLS/);
    assert.ok(!(await requete(avecSw, '/js/autre-config.js')).texte.includes('workers.dev'), 'la configuration du Worker reste remplacée');
});

test('serveur : une barre finale après un nom de fichier est refusée, comme sur un serveur ordinaire', async () => {
    const serveur = await serveurNormal();
    for (const chemin of ['/js/app.js/', '/sw.js/', '/js/flight-api-config.js/', '/manifest.json/']) {
        const reponse = await requete(serveur, chemin);
        assert.equal(reponse.statut, 404, chemin);
        assert.equal(reponse.entetes['content-type'], 'text/plain; charset=utf-8', chemin);
    }
    assert.equal((await requete(serveur, '/js/app.js')).statut, 200, 'sans la barre, le fichier est servi');
});

test('serveur : refuse un autre nom d’hôte (protection contre le « DNS rebinding ») et les méthodes inutiles', async () => {
    const serveur = await serveurNormal();
    assert.equal((await requete(serveur, '/', { entetes: { host: `site-pirate.exemple:${serveur.port}` } })).statut, 403);
    assert.equal((await requete(serveur, '/', { entetes: { host: `localhost:${serveur.port}` } })).statut, 200);
    for (const methode of ['PUT', 'DELETE', 'POST']) {
        assert.equal((await requete(serveur, '/', { methode })).statut, 405, methode);
    }
});

test('serveur : refuse de démarrer sur 8000, 5500 et chaque port autorisé par le Worker de vols', async () => {
    // Ports lus dans flight-api/wrangler.toml (les noms d'hôte ne sont pas recopiés ici).
    const origines = wrangler.match(/ALLOWED_ORIGINS\s*=\s*"([^"]*)"/)?.[1].split(',').map(o => o.trim()).filter(Boolean);
    assert.ok(origines?.length, 'ALLOWED_ORIGINS introuvable');
    const ports = origines.map(origine => {
        const url = new URL(origine);
        return Number(url.port || (url.protocol === 'https:' ? 443 : 80));
    });
    const interdits = lirePortsInterdits(wrangler);
    for (const port of new Set([8000, 5500, ...ports])) {
        assert.ok(interdits.has(port), `port ${port} dans la liste des ports interdits`);
        await assert.rejects(creerServeur({ port, racine: RACINE }), /port/i, `port ${port}`);
    }
    assert.throws(() => lirePortsInterdits('name = "sans liste"'), /ALLOWED_ORIGINS/);
});

test('serveur : refuse de démarrer si FIREBASE_VERSION est introuvable', async t => {
    const dossier = await mkdtemp(path.join(os.tmpdir(), 'getready-fictif-'));
    t.after(() => rm(dossier, { recursive: true, force: true }));
    await mkdir(path.join(dossier, 'js'), { recursive: true });
    await mkdir(path.join(dossier, 'flight-api'), { recursive: true });
    await copyFile(path.join(RACINE, 'index.html'), path.join(dossier, 'index.html'));
    await copyFile(path.join(RACINE, 'flight-api/wrangler.toml'), path.join(dossier, 'flight-api/wrangler.toml'));
    await writeFile(path.join(dossier, 'js/firebase-sync.js'), sourceSync.replace(/const FIREBASE_VERSION = [^\n]+\n/, ''));
    await assert.rejects(creerServeur({ port: 0, racine: dossier }), /FIREBASE_VERSION/);
});

test('serveur : options sans import map et sans externe', async () => {
    const sansMap = await demarrer({ sansImportmap: true });
    const pageSansMap = (await requete(sansMap, '/')).texte;
    assert.ok(!pageSansMap.includes('importmap'));
    assert.deepEqual(lireCsp(pageSansMap).directives.get('script-src'), ["'self'"]);

    const sansExterne = await demarrer({ sansExterne: true });
    const { directives } = lireCsp((await requete(sansExterne, '/')).texte);
    assert.deepEqual(directives.get('connect-src'), ["'self'"]);
    assert.deepEqual(directives.get('frame-src'), ["'self'"]);
});

test('serveur : js/flight-api-config.js de remplacement, vers une adresse du même site', async () => {
    const serveur = await serveurNormal();
    const reponse = await requete(serveur, '/js/flight-api-config.js');
    assert.equal(reponse.statut, 200);
    assert.equal(reponse.entetes['content-type'], 'text/javascript; charset=utf-8');
    assert.ok(!/workers\.dev|https?:\/\//.test(reponse.texte.replace(/^\s*\/\/.*$/gm, '')), 'aucune adresse externe');
    const window = {};
    vm.runInNewContext(reponse.texte, { window });
    assert.equal(window.CAP_COMMUN_FLIGHT_API_URL, '/__fictif/vols');
    assert.equal(URL_VOLS_FICTIFS, '/__fictif/vols');
});

// Chemin et méthode de la recherche de vol, lus dans js/app.js et dans le vrai Worker.
function appelDeVol() {
    const m = sourceApp.match(/fetch\(`\$\{endpoint\}(\/[^`]+)`,\s*\{\s*method:\s*'([A-Z]+)'/);
    assert.ok(m, 'appel au service de vols introuvable dans js/app.js');
    const [, suffixe, methode] = m;
    assert.ok(sourceWorker.includes(`url.pathname !== "${suffixe}"`), 'même chemin que le Worker');
    assert.ok(sourceWorker.includes(`request.method !== "${methode}"`), 'même méthode que le Worker');
    return { chemin: URL_VOLS_FICTIFS + suffixe, methode };
}

test('serveur : la recherche de vol répond comme le Worker, avec les vols fictifs', async () => {
    const serveur = await serveurNormal();
    const { chemin, methode } = appelDeVol();
    const chercher = corps => requete(serveur, chemin, { methode, entetes: { 'Content-Type': 'application/json' }, corps });

    const trouve = await chercher(JSON.stringify({ flightNumber: 'ZZ1234', date: '2026-12-15' }));
    assert.equal(trouve.statut, 200);
    assert.equal(trouve.entetes['content-type'], 'application/json; charset=utf-8');
    assert.deepEqual(JSON.parse(trouve.texte), rechercherVolFictif({ numero: 'ZZ1234', date: '2026-12-15' }).corps);

    const vide = JSON.parse((await chercher(JSON.stringify({ flightNumber: 'ZZ0000', date: '2026-12-15' }))).texte);
    assert.deepEqual(vide.results, []);
    assert.ok(vide.message);

    const panne = await chercher(JSON.stringify({ flightNumber: 'ZZ9999', date: '2026-12-15' }));
    assert.equal(panne.statut, 503);
    assert.deepEqual(JSON.parse(panne.texte), { error: 'Service de vol fictif indisponible' });

    // Mêmes contrôles d'entrée que le Worker.
    const invalide = await chercher('pas du json');
    assert.equal(invalide.statut, 400);
    assert.deepEqual(JSON.parse(invalide.texte), { error: 'Requête invalide.' });
    const mauvaiseDate = await chercher(JSON.stringify({ flightNumber: 'ZZ1234', date: '15/12/2026' }));
    assert.equal(mauvaiseDate.statut, 400);
    assert.deepEqual(JSON.parse(mauvaiseDate.texte), { error: 'Indique un numéro de vol et une date valides.' });
    const tropGros = await chercher(JSON.stringify({ flightNumber: 'ZZ1234', date: '2026-12-15', bourrage: 'x'.repeat(20000) }));
    assert.equal(tropGros.statut, 413);

    const mauvaiseMethode = await requete(serveur, chemin, { methode: 'GET' });
    assert.equal(mauvaiseMethode.statut, 404);
    assert.deepEqual(JSON.parse(mauvaiseMethode.texte), { error: 'Adresse introuvable.' });
});

// Fait tourner un service worker dans vm, avec de faux caches, clients et inscription.
async function simulerServiceWorker(code) {
    const ecouteurs = new Map();
    const cachesSupprimes = [];
    const pagesRechargees = [];
    let desinscrit = false;
    const self = {
        addEventListener(nom, fonction) { ecouteurs.set(nom, fonction); },
        async skipWaiting() {},
        registration: { async unregister() { desinscrit = true; return true; } },
        clients: { async matchAll() { return [{ url: 'http://127.0.0.1:8010/', async navigate(url) { pagesRechargees.push(url); } }]; }, async claim() {} }
    };
    const caches = {
        async keys() { return ['cap-commun-cache-v173', 'autre-cache']; },
        async delete(nom) { cachesSupprimes.push(nom); return true; }
    };
    vm.runInNewContext(code, { self, caches, URL, Promise });
    for (const nom of ['install', 'activate']) {
        let attente = Promise.resolve();
        ecouteurs.get(nom)?.({ waitUntil(promesse) { attente = promesse; } });
        await attente;
    }
    return { ecouteurs, cachesSupprimes, pagesRechargees, desinscrit: () => desinscrit };
}

test('serveur : sw.js neutre par défaut (se désinscrit et vide les caches), le vrai avec --avec-sw', async () => {
    const serveur = await serveurNormal();
    const neutre = await requete(serveur, '/sw.js');
    assert.equal(neutre.statut, 200);
    assert.equal(neutre.entetes['content-type'], 'text/javascript; charset=utf-8');
    assert.notEqual(neutre.texte, vraiSw);
    const sw = await simulerServiceWorker(neutre.texte);
    assert.ok(!sw.ecouteurs.has('fetch'), 'le service worker neutre ne sert aucun fichier');
    assert.deepEqual(sw.cachesSupprimes.sort(), ['autre-cache', 'cap-commun-cache-v173']);
    assert.ok(sw.desinscrit(), 'il se désinscrit');
    assert.deepEqual(sw.pagesRechargees, ['http://127.0.0.1:8010/'], 'les onglets qu’il contrôlait sont rechargés');

    const avecSw = await demarrer({ avecSw: true });
    const vrai = await requete(avecSw, '/sw.js');
    assert.equal(vrai.statut, 200);
    assert.equal(vrai.texte, vraiSw);
});

test('serveur : /__fictif/reinitialiser renvoie vers ?fictif-reset=1, les autres adresses /__fictif/ n’existent pas', async () => {
    const serveur = await serveurNormal();
    const reponse = await requete(serveur, '/__fictif/reinitialiser');
    assert.equal(reponse.statut, 302);
    assert.equal(reponse.entetes.location, '/?fictif-reset=1');
    assert.equal((await requete(serveur, '/__fictif/autre')).statut, 404);
});

test('lireArguments : options de la ligne de commande', () => {
    assert.deepEqual(lireArguments([]), { port: 8010, sansExterne: false, sansImportmap: false, avecSw: false, telephone: false, aide: false });
    assert.deepEqual(lireArguments(['--port', '8123', '--sans-externe']), { port: 8123, sansExterne: true, sansImportmap: false, avecSw: false, telephone: false, aide: false });
    assert.equal(lireArguments(['--port=8124']).port, 8124);
    assert.equal(lireArguments(['--sans-importmap']).sansImportmap, true);
    assert.equal(lireArguments(['--avec-sw']).avecSw, true);
    assert.equal(lireArguments(['--aide']).aide, true);
    assert.throws(() => lireArguments(['--port', 'abc']), /port/i);
    assert.throws(() => lireArguments(['--port']), /port/i);
    assert.throws(() => lireArguments(['--host', '0.0.0.0']), /--host/);
});

test('site ajouté à l’écran d’accueil : s’ouvre sur le compte fictif de Léa, le reste du manifeste ne change pas', async () => {
    const { url, fermer } = await creerServeur({ port: 0 });
    try {
        const servi = await (await fetch(new URL('/manifest.json', url))).json();
        const vrai = JSON.parse(await lire('manifest.json'));
        assert.equal(servi.start_url, './index.html?fictif-compte=lea');
        assert.equal(vrai.start_url, './index.html', 'le vrai site n’est pas touché');
        assert.deepEqual({ ...servi, start_url: vrai.start_url }, vrai);
    } finally {
        await fermer();
    }
});
