// Bout en bout du mode « données fictives », sans navigateur (décision docs/decisions/0002-donnees-fictives.md).
//
// Les autres fichiers tests/donnees-fictives-*.test.mjs vérifient chaque morceau à part : le serveur, le faux SDK,
// les données, les vols. Celui-ci vérifie que les morceaux s'emboîtent, en suivant le même chemin que le navigateur :
// 1. le serveur (outils/donnees-fictives/serveur.mjs) sert la page préparée ;
// 2. l'import map de CETTE page dit où trouver le SDK : chaque fichier indiqué est servi, ses propres imports aussi,
//    et il exporte tout ce que js/firebase-sync.js utilise ;
// 3. le VRAI js/firebase-sync.js démarre avec ces modules, chargés comme le ferait le navigateur (d'abord l'import
//    map, puis la règle CSP de la page), et Léa se connecte ;
// 4. sans import map, le serveur refuse le vrai SDK : « Connexion impossible pour le moment », aucun appel extérieur ;
// 5. la recherche de vol suit l'adresse du fichier de remplacement et renvoie les vols du séjour à Montréal ;
// 6. le mode d'emploi (LISEZMOI.md) dit la même chose que le code.
//
// Seuls appels réseau : vers le serveur de test, sur 127.0.0.1 (port choisi par le système).
// Node ne sait pas importer un module par http : chaque module est d'abord demandé au serveur (on vérifie la
// réponse), puis le MÊME fichier est importé depuis le disque.
import assert from 'node:assert/strict';
import { readdir } from 'node:fs/promises';
import { readFile } from './aides/lire-site.mjs';
import path from 'node:path';
import test, { after } from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import vm from 'node:vm';

import {
    ADRESSES_ERREURS,
    COMPTES_FICTIFS,
    INVITATIONS_FICTIVES,
    MOT_DE_PASSE_FICTIF,
    creerBaseFictive
} from '../outils/donnees-fictives/donnees.mjs';
import { PORT_PAR_DEFAUT, creerServeur, lireArguments } from '../outils/donnees-fictives/serveur.mjs';
import { MESSAGE_PANNE } from '../outils/donnees-fictives/vols.mjs';

const RACINE = fileURLToPath(new URL('..', import.meta.url));
const lire = chemin => readFile(path.join(RACINE, chemin), 'utf8');
const attendre = ms => new Promise(resoudre => setTimeout(resoudre, ms));

const MESSAGES = {
    deconnecte: 'Connecte-toi ou crée un compte pour ouvrir GetReady.',
    connecte: 'Compte connecté. Préparation du séjour…',
    indisponible: 'Connexion impossible pour le moment. Vérifie ta connexion Internet, puis recharge la page.'
};

const sourceSync = await lire('js/firebase-sync.js');
const sourceApp = await lire('js/app.js');

// Noms du SDK utilisés par js/firebase-sync.js (appSdk.X, authSdk.X, authSdk?.X…), relevés dans son texte.
const NOMS_UTILISES = { app: new Set(), auth: new Set(), firestore: new Set() };
for (const [, sdk, nom] of sourceSync.matchAll(/\b(appSdk|authSdk|firestoreSdk)\??\.([A-Za-z]+)/g)) {
    NOMS_UTILISES[sdk.replace('Sdk', '')].add(nom);
}
const VERSION = sourceSync.match(/^const FIREBASE_VERSION = '([^']+)';/m)?.[1];
assert.ok(VERSION, 'FIREBASE_VERSION introuvable dans js/firebase-sync.js');
// Écrite depuis js/firebase-sync.js, puis telle que l'import map la connaît (adresse dans le site).
const ADRESSE_SDK = nom => `../vendor/firebase-${VERSION}/firebase-${nom}.js`;
const cheminDansLeSite = specificateur => new URL(specificateur, 'http://site.test/js/firebase-sync.js').pathname;

// ---------- Lecture de la page servie ----------

function lireImportMap(page) {
    const trouvee = page.match(/<script type="importmap">([\s\S]*?)<\/script>/);
    return trouvee ? JSON.parse(trouvee[1]).imports : {};
}

// Directives de la CSP de la page (nom -> liste de valeurs), ou null si la page n'en a pas.
function lireCsp(page) {
    const contenu = [...page.matchAll(/<meta http-equiv="Content-Security-Policy" content="([^"]+)">/g)].at(-1)?.[1]; // la plus sévère : celle du mode fictif
    if (!contenu) return null;
    return new Map(contenu.split(';').map(partie => partie.trim().split(/\s+/)).filter(([nom]) => nom).map(([nom, ...valeurs]) => [nom, valeurs]));
}

// Balises <meta name="…" content="…"> de la page.
function lireMetas(page) {
    return new Map([...page.matchAll(/<meta\s+name="([^"]+)"\s+content="([^"]*)"\s*\/?>/g)].map(trouvee => [trouvee[1], trouvee[2]]));
}

// ---------- Serveur de test ----------

const serveur = await creerServeur({ port: 0 });
const serveurSansImportmap = await creerServeur({ port: 0, options: { sansImportmap: true } });
after(async () => {
    await serveur.fermer();
    await serveurSansImportmap.fermer();
});
const page = await (await fetch(`${serveur.url}/`)).text();
const pageSansImportmap = await (await fetch(`${serveurSansImportmap.url}/`)).text();

// ---------- Faux navigateur (juste ce que lisent firebase-sync.js et le faux SDK) ----------

function creerStockage() {
    const valeurs = new Map();
    return {
        get length() { return valeurs.size; },
        key: index => [...valeurs.keys()][index] ?? null,
        getItem: cle => (valeurs.has(String(cle)) ? valeurs.get(String(cle)) : null),
        setItem: (cle, valeur) => { valeurs.set(String(cle), String(valeur)); },
        removeItem: cle => { valeurs.delete(String(cle)); },
        clear: () => valeurs.clear()
    };
}

function creerClasses() {
    const classes = new Set();
    return {
        add: (...noms) => noms.forEach(nom => classes.add(nom)),
        remove: (...noms) => noms.forEach(nom => classes.delete(nom)),
        toggle: (nom, force) => ((force ?? !classes.has(nom)) ? classes.add(nom) : classes.delete(nom)),
        contains: nom => classes.has(nom)
    };
}

// Un élément quelconque de la page. Les messages écrits dans #cloud-sync-status sont notés.
function creerElement(id, messages) {
    let texte = '';
    const element = {
        id, dataset: {}, style: {}, value: '', innerHTML: '', hidden: false, disabled: false, inert: false, options: [],
        classList: creerClasses(),
        setAttribute() {}, getAttribute() { return null; }, removeAttribute() {},
        focus() {}, select() {}, append() {}, prepend() {}, after() {}, addEventListener() {},
        contains() { return false; }, querySelector() { return null; }, querySelectorAll() { return []; },
        checkValidity() { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(this.value); }
    };
    Object.defineProperty(element, 'textContent', {
        get: () => texte,
        set: valeur => {
            texte = String(valeur);
            if (id === 'cloud-sync-status') messages.push(texte);
        }
    });
    return element;
}

// Un onglet ouvert sur « adresse », avec la page servie « pageServie » (ses balises meta comptent pour la garde).
function creerNavigateur(pageServie, adresse) {
    const messages = [];
    const evenements = [];
    const erreursConsole = [];
    const elements = new Map();
    const element = id => {
        if (!elements.has(id)) elements.set(id, creerElement(id, messages));
        return elements.get(id);
    };
    const metas = lireMetas(pageServie);
    let href = adresse;
    const location = {
        get href() { return href; },
        get hostname() { return new URL(href).hostname; },
        get search() { return new URL(href).search; },
        reload() {},
        replace(valeur) { href = new URL(valeur, href).toString(); }
    };
    const document = {
        documentElement: { dataset: {}, classList: creerClasses() },
        getElementById: element,
        createElement: () => creerElement('', messages),
        querySelector(selecteur) {
            const nom = selecteur.match(/^meta\[name="([^"]+)"\]$/)?.[1];
            if (!nom || !metas.has(nom)) return null;
            const content = metas.get(nom);
            return { content, getAttribute: attribut => (attribut === 'content' ? content : null) };
        },
        querySelectorAll() { return []; }
    };
    const ecouteurs = new Map();
    const vide = () => ({ tripTitle: 'Mon séjour', tripStart: '', tripEnd: '', tripType: 'Vacances', tripGroup: 'Autre', budgetCurrency: 'EUR', budgetPeople: [], vols: [], programme: [], checklist: [], checklistsJour: {}, budget: [], infos: [], transports: [], billets: [], preferences: {} });
    const window = {
        document,
        location,
        localStorage: creerStockage(),
        sessionStorage: creerStockage(),
        history: { state: null, replaceState(_etat, _titre, url) { href = new URL(String(url), href).toString(); } },
        // Comme js/app.js au premier lancement : un séjour vide.
        appData: vide(),
        createEmptyTripData: vide,
        resetAppDataForSyncContext() { this.appData = vide(); },
        addEventListener(type, rappel) { if (!ecouteurs.has(type)) ecouteurs.set(type, []); ecouteurs.get(type).push(rappel); },
        removeEventListener() {},
        dispatchEvent(evenement) {
            evenements.push(evenement);
            for (const rappel of ecouteurs.get(evenement.type) || []) rappel(evenement);
            return true;
        }
    };
    const console = {
        log() {}, info() {}, debug() {},
        warn: (...args) => erreursConsole.push(args.map(String).join(' ')),
        error: (...args) => erreursConsole.push(args.map(String).join(' '))
    };
    return {
        window, document, console, messages, evenements, erreursConsole,
        get adresse() { return href; },
        sejoursPublies: () => evenements.filter(evenement => evenement.type === 'getready:trips').at(-1)?.detail ?? null
    };
}

async function attendreQue(description, condition, navigateur, delai = 4000) {
    const limite = Date.now() + delai;
    while (!condition()) {
        if (Date.now() > limite) {
            throw new Error(`Délai dépassé : ${description}\nMessages : ${navigateur.messages.join(' | ')}\nConsole : ${navigateur.erreursConsole.join(' | ')}`);
        }
        await attendre(10);
    }
}

// ---------- Chargement d'un module « comme le navigateur » ----------

const appelsVersLExterieur = [];

// L'adresse est-elle permise par une directive CSP (ici seulement 'self' et des origines https) ?
function permisParCsp(valeurs, adresse, origineDeLaPage) {
    return valeurs.some(valeur => (valeur === "'self'"
        ? adresse.origin === origineDeLaPage
        : /^https:\/\//.test(valeur) && adresse.origin === new URL(valeur).origin));
}

// Comme import() dans la page servie : l'import map de la page d'abord, puis la règle script-src de sa CSP.
// Le module doit être servi par le serveur (200, text/javascript), et ce qu'il sert est le fichier du disque.
async function importerCommeLeNavigateur(pageServie, origineDeLaPage, specificateur) {
    const adresse = new URL(lireImportMap(pageServie)[cheminDansLeSite(specificateur)] ?? specificateur, `${origineDeLaPage}/js/firebase-sync.js`);
    const scriptSrc = lireCsp(pageServie)?.get('script-src');
    if (scriptSrc && !permisParCsp(scriptSrc, adresse, origineDeLaPage)) {
        throw new TypeError(`Chargement bloqué par la CSP (script-src) : ${adresse.href}`);
    }
    if (adresse.origin !== origineDeLaPage) {
        // Le vrai navigateur partirait sur Internet : c'est exactement ce que le mode fictif doit empêcher.
        appelsVersLExterieur.push(adresse.href);
        throw new Error(`Appel vers l’extérieur refusé par le test : ${adresse.href}`);
    }
    const reponse = await fetch(adresse);
    const refuse = (await reponse.clone().text()).match(/^throw new Error\('([^']+)'\);$/m);
    if (refuse) throw new Error(refuse[1]);
    assert.equal(reponse.status, 200, adresse.href);
    assert.match(reponse.headers.get('content-type'), /^text\/javascript/, adresse.href);
    const fichier = path.join(RACINE, decodeURIComponent(adresse.pathname));
    assert.equal(await reponse.text(), await readFile(fichier, 'utf8'), `${adresse.pathname} : le serveur sert le fichier du dépôt`);
    return import(pathToFileURL(fichier).href);
}

// Lance le VRAI js/firebase-sync.js dans un onglet du faux navigateur. Seule différence avec le navigateur : ses trois
// import() passent par « importer » (Node ne sait pas les faire lui-même), qui suit l'import map et la CSP de la page.
function demarrerFirebaseSync(navigateur, importer) {
    const motif = /import\((`\$\{FIREBASE_BASE\}\/firebase-(?:app|auth|firestore)\.js`)\)/g;
    assert.equal([...sourceSync.matchAll(motif)].length, 3, 'trois import() du SDK dans js/firebase-sync.js');
    const source = sourceSync.replace(motif, '__importer($1)');
    const crochets = `
return {
    utilisateur: () => activeUser?.uid ?? null,
    changerMode(mode) { setAuthMode(mode); },
    soumettreConnexion() { return handleAuthSubmit({ preventDefault() {} }); }
};`;
    const enveloppe = `(function (window, document, localStorage, CustomEvent, console, __importer) { 'use strict';\n${source}\n${crochets}\n})`;
    const fabrique = vm.runInThisContext(enveloppe, { filename: path.join(RACINE, 'js/firebase-sync.js'), lineOffset: -1 });
    return fabrique(navigateur.window, navigateur.document, navigateur.window.localStorage, CustomEvent, navigateur.console, importer);
}

// Onglet principal : la page servie normalement, ouverte avec ?fictif-latence=0 (paramètre lu par le faux SDK).
// Le faux SDK lit window et document au chargement de magasin.mjs : ils sont posés AVANT tout import des faux modules.
const onglet = creerNavigateur(page, `${serveur.url}/?fictif-latence=0`);
globalThis.window = onglet.window;
globalThis.document = onglet.document;

// Les modules déjà chargés par la carte de la page, par adresse du SDK.
const modulesCharges = new Map();
async function importerPourOnglet(specificateur) {
    if (!modulesCharges.has(specificateur)) {
        // Le faux SDK écrit une ligne d'accueil dans la console au premier chargement : on la garde hors du rapport.
        const info = console.info;
        console.info = () => {};
        try {
            modulesCharges.set(specificateur, await importerCommeLeNavigateur(page, serveur.url, specificateur));
        } finally {
            console.info = info;
        }
    }
    return modulesCharges.get(specificateur);
}

// ---------- Tests ----------

test('page servie : chaque adresse du SDK mène, par l’import map, à un faux module servi, complet et sans import extérieur', async () => {
    const carte = lireImportMap(page);
    for (const nom of ['app', 'auth', 'firestore']) {
        const cible = carte[cheminDansLeSite(ADRESSE_SDK(nom))];
        assert.ok(cible, `l’import map remplace ${ADRESSE_SDK(nom)}`);

        // Tout le graphe d'imports (import … from '…') est servi par le même serveur, dans outils/donnees-fictives/.
        const aVisiter = [new URL(cible, `${serveur.url}/`)];
        const vus = new Set();
        while (aVisiter.length) {
            const adresse = aVisiter.pop();
            if (vus.has(adresse.href)) continue;
            vus.add(adresse.href);
            assert.equal(adresse.origin, serveur.url, `${adresse.href} : même site`);
            assert.match(adresse.pathname, /^\/outils\/donnees-fictives\/[\w/-]+\.mjs$/, adresse.pathname);
            const reponse = await fetch(adresse);
            assert.equal(reponse.status, 200, adresse.pathname);
            assert.match(reponse.headers.get('content-type'), /^text\/javascript/, adresse.pathname);
            const texte = await reponse.text();
            assert.doesNotMatch(texte, /\bimport\s*\(/, `${adresse.pathname} : aucun import() dynamique`);
            for (const [, specificateur] of texte.matchAll(/^\s*(?:import|export)\b[^'"]*?\bfrom\s+['"]([^'"]+)['"]/gm)) {
                assert.match(specificateur, /^\.\.?\//, `${adresse.pathname} : import relatif seulement (${specificateur})`);
                aVisiter.push(new URL(specificateur, adresse));
            }
        }

        // Le module (le fichier servi) exporte tous les noms que js/firebase-sync.js lui demande.
        const module = await importerPourOnglet(ADRESSE_SDK(nom));
        assert.ok(NOMS_UTILISES[nom].size > 0, `noms relevés pour ${nom}`);
        for (const utilise of NOMS_UTILISES[nom]) assert.ok(utilise in module, `${cible} exporte ${utilise}`);
    }
    assert.equal(Object.values(NOMS_UTILISES).reduce((total, noms) => total + noms.size, 0), 30, '30 fonctions du SDK, signOut compris');

    // En chargeant magasin.mjs, le faux SDK a lu la page : garde passée (127.0.0.1 + balise meta), outil installé,
    // latence lue dans l'adresse, puis paramètre retiré de l'adresse.
    assert.equal(typeof onglet.window.getreadyFictif?.compteActif, 'function', 'window.getreadyFictif installé');
    assert.equal(onglet.window.getreadyFictif.etat().latence, 0);
    assert.equal(onglet.adresse, `${serveur.url}/`, '?fictif-latence retiré de l’adresse');
    assert.deepEqual(appelsVersLExterieur, []);
});

test('bout en bout : le vrai firebase-sync.js démarre avec les modules de la page servie, puis Léa se connecte', async () => {
    const demandes = [];
    const app = demarrerFirebaseSync(onglet, specificateur => { demandes.push(specificateur); return importerPourOnglet(specificateur); });
    await attendreQue('écran de connexion', () => onglet.messages.includes(MESSAGES.deconnecte), onglet);
    // Vitesse (21/12/2026) : l'écran de connexion n'a demandé que app et auth ; Firestore viendra une fois connecté.
    assert.deepEqual([...demandes].sort(), ['app', 'auth'].map(ADRESSE_SDK).sort());
    assert.equal(onglet.document.documentElement.dataset.fictif, 'pret', 'signal pour les tests du navigateur');
    assert.equal(onglet.sejoursPublies()?.signedOut, true);

    // L'outil de la console a toutes les fonctions prévues.
    const outil = onglet.window.getreadyFictif;
    for (const fonction of ['reinitialiser', 'horsLigne', 'latence', 'refuser', 'compteActif']) {
        assert.equal(typeof outil[fonction], 'function', `getreadyFictif.${fonction}()`);
    }
    assert.equal(outil.compteActif(), null, 'personne n’est connecté au départ');

    // Connexion par le vrai formulaire, avec le mot de passe de test de donnees.mjs.
    app.changerMode('signin');
    onglet.document.getElementById('cloud-auth-email').value = 'lea@exemple.test';
    onglet.document.getElementById('cloud-auth-password').value = MOT_DE_PASSE_FICTIF;
    await app.soumettreConnexion();
    assert.ok(onglet.messages.includes(MESSAGES.connecte), onglet.messages.join(' | '));
    await attendreQue('4 séjours publiés', () => onglet.sejoursPublies()?.trips.length === 4 && !onglet.sejoursPublies().loading, onglet);
    const titres = onglet.sejoursPublies().trips.map(sejour => sejour.title);
    assert.ok(titres.every(titre => titre.includes('(fictif)')), titres.join(', '));
    assert.ok(titres.includes('Hiver à Montréal (fictif)'));
    assert.equal(app.utilisateur(), 'fictif-lea');
    assert.ok(demandes.includes(ADRESSE_SDK('firestore')), 'Firestore chargé une fois connecté');
    assert.deepEqual(outil.compteActif(), { uid: 'fictif-lea', email: 'lea@exemple.test' });

    // La base et la session sont dans le stockage du navigateur, aux clés prévues (session partagée entre onglets).
    assert.ok(onglet.window.localStorage.getItem('getready_fictif_base_v1'));
    assert.equal(JSON.parse(onglet.window.localStorage.getItem('getready_fictif_session_v1')).uid, 'fictif-lea');
    assert.deepEqual(appelsVersLExterieur, [], 'aucun appel vers l’extérieur');
    assert.deepEqual(onglet.erreursConsole, []);
});

test('bout en bout, sans import map : le serveur refuse le vrai SDK, l’appli échoue « fermée »', async () => {
    assert.deepEqual(lireImportMap(pageSansImportmap), {}, 'page servie sans import map');
    const navigateur = creerNavigateur(pageSansImportmap, `${serveurSansImportmap.url}/`);
    const tentatives = [];
    demarrerFirebaseSync(navigateur, specificateur => {
        tentatives.push(specificateur);
        return importerCommeLeNavigateur(pageSansImportmap, serveurSansImportmap.url, specificateur);
    });
    await attendreQue('« Connexion impossible pour le moment »', () => navigateur.messages.includes(MESSAGES.indisponible), navigateur);
    // Firestore n'est demandé qu'une fois connecté (21/12/2026) : ici, seuls app et auth le sont, et refusés.
    assert.deepEqual(tentatives.sort(), ['app', 'auth'].map(ADRESSE_SDK).sort(), 'les 2 adresses du SDK du démarrage sont demandées');
    assert.ok(navigateur.erreursConsole.some(ligne => ligne.includes('Initialisation Firebase impossible') && ligne.includes('le vrai SDK est refusé')), navigateur.erreursConsole.join(' | '));
    assert.deepEqual(appelsVersLExterieur, [], 'rien ne part vers l’extérieur');
});

test('bout en bout, recherche de vol : l’adresse du fichier de remplacement renvoie les vols du séjour à Montréal', async () => {
    // L'adresse que la page donne à js/app.js (fichier js/flight-api-config.js servi par le serveur).
    const fenetre = {};
    vm.runInNewContext(await (await fetch(`${serveur.url}/js/flight-api-config.js`)).text(), { window: fenetre });
    const base = String(fenetre.CAP_COMMUN_FLIGHT_API_URL).trim().replace(/\/$/, '');
    // Le chemin et la méthode que js/app.js ajoute à cette adresse (searchFlightByNumber).
    const appel = sourceApp.match(/fetch\(`\$\{endpoint\}(\/[^`]+)`,\s*\{\s*method:\s*'([A-Z]+)'/);
    assert.ok(appel, 'appel fetch de searchFlightByNumber introuvable dans js/app.js');
    const [, chemin, methode] = appel;
    const adresse = new URL(`${base}${chemin}`, `${serveur.url}/`);
    assert.equal(adresse.origin, serveur.url, 'la recherche de vol reste sur le serveur local');

    const rechercher = async flightNumber => {
        const reponse = await fetch(adresse, { method: methode, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ flightNumber, date: '2027-01-15' }) });
        return { statut: reponse.status, corps: await reponse.json() };
    };

    // Les deux vols enregistrés dans le séjour « Hiver à Montréal (fictif) » sont retrouvés à l'identique.
    const montreal = creerBaseFictive(new Date(2026, 11, 17)).documents['userTrips/fictif-lea/trips/fictif-montreal'].data;
    assert.equal(montreal.vols.length, 2);
    for (const vol of montreal.vols) {
        const { statut, corps } = await rechercher(vol.num1);
        assert.equal(statut, 200, vol.num1);
        assert.equal(corps.results.length, 1, vol.num1);
        const [trouve] = corps.results;
        // Mêmes calculs que selectFlightLookupResult (js/app.js) pour remplir le formulaire.
        assert.equal(trouve.number, vol.num1);
        assert.equal([trouve.airline, trouve.airlineCode && `(${trouve.airlineCode})`].filter(Boolean).join(' '), vol.compagnie);
        assert.equal(trouve.aircraft, vol.aircraft);
        for (const [cote, prefixe] of [['departure', 'dep'], ['arrival', 'arr']]) {
            assert.equal(trouve[cote].code, vol[prefixe], `${vol.num1} ${cote}.code`);
            assert.equal(trouve[cote].city, vol[`${prefixe}City`], `${vol.num1} ${cote}.city`);
            assert.equal(trouve[cote].name, vol[`${prefixe}AirportName`], `${vol.num1} ${cote}.name`);
            assert.equal(trouve[cote].terminal, vol[`${prefixe}Terminal`], `${vol.num1} ${cote}.terminal`);
            assert.equal(trouve[cote].time, vol[`${prefixe}Time`], `${vol.num1} ${cote}.time`);
        }
    }
    // Les cas prévus par le contrat : aucun résultat, panne.
    assert.deepEqual((await rechercher('ZZ0000')).corps.results, []);
    assert.deepEqual(await rechercher('ZZ9999'), { statut: 503, corps: { error: MESSAGE_PANNE } });
});

test('mode d’emploi (LISEZMOI.md) : comptes, invitations, interrupteurs, options et fichiers sont ceux du code', async () => {
    const lisezmoi = await lire('outils/donnees-fictives/LISEZMOI.md');
    const magasin = await lire('outils/donnees-fictives/firebase/magasin.mjs');

    // Le mot de passe de test (lu dans donnees.mjs, jamais recopié dans ce test), les comptes, les invitations.
    assert.ok(lisezmoi.includes(MOT_DE_PASSE_FICTIF), 'le mot de passe de test de donnees.mjs');
    for (const { email } of COMPTES_FICTIFS) assert.ok(lisezmoi.includes(email), email);
    for (const email of Object.keys(ADRESSES_ERREURS)) assert.ok(lisezmoi.includes(email), email);
    for (const jeton of Object.values(INVITATIONS_FICTIVES)) assert.ok(lisezmoi.includes(jeton), jeton);
    assert.ok(lisezmoi.includes('nora@exemple.test'));

    // Adresse et options du serveur : chaque option citée est acceptée par serveur.mjs.
    assert.ok(lisezmoi.includes(`http://127.0.0.1:${PORT_PAR_DEFAUT}`));
    const options = [...new Set(lisezmoi.match(/--[a-z][a-z-]+/g))];
    assert.ok(options.length >= 5, options.join(' '));
    for (const option of options) {
        assert.doesNotThrow(() => lireArguments(option === '--port' ? [option, '8011'] : [option]), option);
    }

    // Paramètres d'adresse ?fictif-… : chacun est lu par le faux SDK.
    const parametres = [...new Set(lisezmoi.match(/fictif-(?:compte|latence|panne|reset)\b/g))];
    assert.deepEqual(parametres.sort(), ['fictif-compte', 'fictif-latence', 'fictif-panne', 'fictif-reset']);
    for (const parametre of parametres) assert.ok(magasin.includes(`'${parametre}'`), parametre);

    // Fonctions de l'outil de la console citées : chacune existe dans window.getreadyFictif.
    const fonctions = [...new Set([...lisezmoi.matchAll(/getreadyFictif\.(\w+)\(/g)].map(trouvee => trouvee[1]))];
    assert.ok(fonctions.length >= 5, fonctions.join(', '));
    for (const fonction of fonctions) assert.equal(typeof onglet.window.getreadyFictif[fonction], 'function', `getreadyFictif.${fonction}()`);

    // Vols : le message de panne affiché est celui de vols.mjs.
    assert.ok(lisezmoi.includes(MESSAGE_PANNE));

    // Chaque copie d'import fictive du dossier fichiers/ est citée.
    for (const fichier of await readdir(path.join(RACINE, 'outils/donnees-fictives/fichiers'))) {
        assert.ok(lisezmoi.includes(fichier), `fichiers/${fichier} cité dans LISEZMOI.md`);
    }
});

test('mode d’emploi (LISEZMOI.md) : il dit ce que le site en ligne affiche vraiment (relecture de fidélité du 17/12)', async () => {
    const lisezmoi = await lire('outils/donnees-fictives/LISEZMOI.md');

    // fidelite-F1 et T34 : les règles refusent la lecture des trois invitations impossibles ; l'appli donne la même réponse
    // claire en ligne et en mode fictif.
    const lignes = lisezmoi.split('\n').filter(ligne => ligne.startsWith('|')
        && /\?invite=(invitation-fictive-expiree|invitation-fictive-nora|invitation-inconnue)\b/.test(ligne));
    assert.equal(lignes.length, 3, 'une ligne par invitation impossible');
    for (const ligne of lignes) assert.match(ligne, /Ce lien ne marche pas ici.*\| pareil \|$/, ligne);
    assert.ok(lisezmoi.includes("getreadyFictif.refuser({ chemin: 'tripInvites/*', operation: 'getDoc' })"), 'recette du refus des règles');

    // fidelite-F3 : ce qui reste actif ou se perd au rechargement ;
    // recette vérifiée de l'écran « Impossible de charger ce séjour ».
    assert.match(lisezmoi, /les refus de `refuser\(\)` sont \*\*perdus\*\*/);
    assert.match(lisezmoi, /`\?fictif-latence` reste actif dans l'onglet/);
    assert.doesNotMatch(lisezmoi, /jusqu'à toutAccepter\)/, 'les refus ne durent pas « jusqu’à toutAccepter » seulement');
    assert.ok(lisezmoi.includes("getreadyFictif.refuser({ chemin: 'userTrips/fictif-lea/trips/*' })"), 'recette de l’écran « erreur »');
    assert.ok(lisezmoi.includes('Impossible de charger ce séjour pour l\'instant.'));

    // fidelite-F4 : l'écart de cache avec le SDK du site est écrit dans « Ce que le mode fictif ne prouve PAS ».
    const limites = lisezmoi.slice(lisezmoi.indexOf('## Ce que le mode fictif ne prouve PAS'), lisezmoi.indexOf('## Consignes'));
    assert.match(limites, /\*\*Le cache du SDK\*\*/);
    assert.match(limites, /eager/);
    assert.match(limites, /coupe le réseau \*\*avant\*\* d'ouvrir l'onglet/);
});
