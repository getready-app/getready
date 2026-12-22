// Le vrai Firebase du site (vendor/firebase-…), dans Chrome, contre les émulateurs de connexion et de base de données :
//     npm run test:firebase-reel
// Les autres parcours utilisent un faux Firebase : ici, connexion, enregistrement, deux appareils, déconnexion et mauvais mot
// de passe passent par le vrai code de Google. Projet de démonstration : aucun compte réel, rien ne part sur Internet.
// ANCIEN=<dossier> : commence avec une ancienne version du SDK sur le même site, puis passe à la nouvelle, puis revient :
// la personne doit rester connectée et retrouver son séjour.
import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fabriquer, RACINE } from '../../outils/firebase/fabriquer.mjs';

const PROJET = 'demo-getready', AUTH = 'http://127.0.0.1:9099', BASE = 'http://127.0.0.1:8080';
const CHROME = process.env.CHROME || (process.platform === 'darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : 'google-chrome');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png', '.woff2': 'font/woff2' };
const dossier = await mkdtemp(path.join(tmpdir(), 'getready-reel-'));
const EMULATEURS = { auth: ['connectAuthEmulator'], firestore: ['connectFirestoreEmulator'] };
await fabriquer(path.join(dossier, 'sdk'), EMULATEURS);
let sdk = process.env.ANCIEN || path.join(dossier, 'sdk');

// Même code que le site, branché sur les émulateurs dès la création de la connexion et de la base.
const BRANCHES = {
    'firebase-auth.js': `export * from './reel-firebase-auth.js'; import { initializeAuth as creer, connectAuthEmulator } from './reel-firebase-auth.js';
export function initializeAuth(app, options) { const auth = creer(app, options); connectAuthEmulator(auth, '${AUTH}', { disableWarnings: true }); return auth; }`,
    'firebase-firestore.js': `export * from './reel-firebase-firestore.js'; import { getFirestore as creer, connectFirestoreEmulator } from './reel-firebase-firestore.js';
export function getFirestore(app) { const db = creer(app); connectFirestoreEmulator(db, '127.0.0.1', 8080); return db; }`
};
const serveur = createServer(async (requete, reponse) => {
    const chemin = decodeURIComponent(new URL(requete.url, 'http://local').pathname);
    const nom = path.basename(chemin);
    try {
        if (nom === 'sw.js') throw new Error('sans service worker');
        let contenu;
        if (chemin.startsWith('/vendor/firebase-')) contenu = BRANCHES[nom] ?? await readFile(path.join(sdk, nom.replace(/^reel-/, '')));
        else {
            const fichier = path.join(RACINE, chemin === '/' ? 'index.html' : chemin);
            if (!fichier.startsWith(RACINE)) throw new Error('dehors');
            contenu = await readFile(fichier);
            if (nom === 'firebase-sync.js') contenu = contenu.toString().replaceAll('getready-77e40', PROJET);
            if (nom === 'flight-api-config.js') contenu = 'window.CAP_COMMUN_FLIGHT_API_URL = ""; window.GETREADY_PUSH_PUBLIC_KEY = "";';
            if (chemin === '/') contenu = contenu.toString().replace(/connect-src [^;"]+/, `connect-src 'self' ${AUTH} ${BASE}`);
        }
        reponse.writeHead(200, { 'content-type': TYPES[path.extname(nom)] || (chemin === '/' ? 'text/html' : 'application/octet-stream'), 'cache-control': 'no-store' });
        reponse.end(contenu);
    } catch { reponse.writeHead(404); reponse.end(); }
});
await new Promise(resolve => serveur.listen(0, '127.0.0.1', resolve));
const SITE = `http://127.0.0.1:${serveur.address().port}/`;

const attendre = async (faire, quoi, ms = 20000) => {
    for (const debut = Date.now(); ;) {
        try { const valeur = await faire(); if (valeur) return valeur; } catch { /* page en cours de chargement */ }
        if (Date.now() - debut > ms) throw new Error(`délai : ${quoi}`);
        await new Promise(resolve => setTimeout(resolve, 80));
    }
};
const navigateurs = [];
async function appareil(nom) {
    const profil = await mkdtemp(path.join(dossier, `${nom}-`));
    const chrome = spawn(CHROME, ['--headless=new', ...(process.env.CI ? ['--no-sandbox'] : []), '--remote-debugging-port=0', `--user-data-dir=${profil}`, '--no-first-run', '--window-size=1280,900', 'about:blank'], { stdio: 'ignore' });
    navigateurs.push(chrome);
    const port = await attendre(async () => (await readFile(path.join(profil, 'DevToolsActivePort'), 'utf8')).split('\n')[0], 'Chrome');
    const page = await attendre(async () => (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(cible => cible.type === 'page'), 'page');
    const ws = new WebSocket(page.webSocketDebuggerUrl);
    await new Promise(resolve => { ws.onopen = resolve; });
    let numero = 0;
    const attentes = new Map(), exceptions = [];
    ws.onmessage = ({ data }) => {
        const message = JSON.parse(data);
        if (message.id) { attentes.get(message.id)?.(message); attentes.delete(message.id); }
        else if (message.method === 'Runtime.exceptionThrown') exceptions.push(message.params.exceptionDetails.exception?.description?.split('\n')[0] || message.params.exceptionDetails.text);
    };
    const envoyer = (method, params = {}) => new Promise(resolve => { attentes.set(++numero, resolve); ws.send(JSON.stringify({ id: numero, method, params })); });
    const js = async expression => {
        const { result } = await envoyer('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true, userGesture: true });
        if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description || result.exceptionDetails.text);
        return result.result.value;
    };
    await envoyer('Runtime.enable');
    await envoyer('Page.enable');
    const ouvrir = async () => { await js('window.ancienne = 1'); await envoyer('Page.navigate', { url: SITE }); await attendre(() => js("!window.ancienne && document.readyState === 'complete' && !!window.appData"), 'page ouverte'); };
    return { js, ouvrir, exceptions };
}

let bons = 0;
const rates = [];
const verifier = (texte, bon, detail) => { if (bon) { bons++; console.log(`✔ ${texte}`); } else { rates.push(texte); console.log(`✖ ${texte}${detail === undefined ? '' : ` → ${JSON.stringify(detail)}`}`); } };
const etat = a => a.js("({ porte: document.getElementById('auth-gate').hidden ? 'ouverte' : 'connexion', statut: document.getElementById('cloud-sync-status')?.dataset.state, titre: window.appData?.tripTitle, message: document.getElementById('auth-gate-status')?.textContent })");
const connecte = a => attendre(async () => { const x = await etat(a); return x.porte === 'ouverte' && x.statut === 'success' && x; }, 'connecté');
const formulaire = a => attendre(() => a.js("!document.getElementById('auth-gate').hidden && !document.getElementById('cloud-auth-form').hidden"), 'formulaire');
const saisir = (a, email, motDePasse) => a.js(`document.getElementById('cloud-auth-email').value=${JSON.stringify(email)};document.getElementById('cloud-auth-password').value=${JSON.stringify(motDePasse)};document.getElementById('cloud-auth-submit').click()`);
const admin = (adresse, options = {}) => fetch(adresse, { ...options, headers: { authorization: 'Bearer owner', 'content-type': 'application/json' } }).then(reponse => reponse.json());
const enLigne = async () => JSON.stringify(await admin(`${BASE}/v1/projects/${PROJET}/databases/(default)/documents/userTrips/essai-lea/trips?pageSize=20`)) + JSON.stringify(await admin(`${BASE}/v1/projects/${PROJET}/databases/(default)/documents/userTrips/essai-lea`));
const ajouterPersonne = (a, nom) => a.js(`document.querySelector('.nav-item[data-tab="budget"]').click();document.getElementById('budget-people-input').value=${JSON.stringify(nom)};document.querySelector('[data-action="addBudgetPerson"]').click()`);

try {
    const EMAIL = 'lea@exemple.test', MOT_DE_PASSE = randomBytes(12).toString('hex');
    const cree = await admin(`${AUTH}/identitytoolkit.googleapis.com/v1/projects/${PROJET}/accounts`, { method: 'POST', body: JSON.stringify({ localId: 'essai-lea', email: EMAIL, password: MOT_DE_PASSE, emailVerified: true }) });
    if (cree.localId !== 'essai-lea') throw new Error(`compte d'essai : ${JSON.stringify(cree)}`);
    const a = await appareil('a');
    await a.ouvrir(); await formulaire(a);
    if (process.env.ANCIEN) console.log('— ancienne version du SDK');
    await saisir(a, EMAIL, 'mauvais-mot-de-passe');
    await attendre(async () => (await a.js("document.getElementById('auth-gate-status').dataset.state")) === 'error', 'refus');
    verifier('mauvais mot de passe : refusé, avec un message en français', /mot de passe|adresse/i.test((await etat(a)).message), (await etat(a)).message);
    await saisir(a, EMAIL, MOT_DE_PASSE);
    await attendre(() => a.js("document.getElementById('auth-gate').hidden && !document.getElementById('no-trip-card').hidden"), 'premier séjour');
    verifier('connexion : compte neuf, « premier séjour » proposé', true);
    await a.js("document.querySelector('#no-trip-card .no-trip-action').click()");
    await attendre(() => a.js("document.getElementById('modal-new-trip').classList.contains('active')"), 'fenêtre');
    await a.js("document.getElementById('new-trip-title').value='Essai réel'");
    for (let i = 0; i < 3; i++) { await a.js("document.getElementById('new-trip-next').click()"); await new Promise(resolve => setTimeout(resolve, 120)); }
    await attendre(async () => { const x = await etat(a); return x.titre === 'Essai réel' && x.statut === 'success'; }, 'séjour créé');
    verifier('séjour créé et enregistré dans la base', (await enLigne()).includes('Essai réel'));
    if (process.env.ANCIEN) {
        sdk = path.join(dossier, 'sdk');
        console.log('— passage à la nouvelle version');
        await a.ouvrir();
        const x = await connecte(a);
        verifier('toujours connectée, même séjour', x.titre === 'Essai réel', x);
    }
    await ajouterPersonne(a, 'Camille');
    await attendre(async () => (await enLigne()).includes('Camille'), 'modification en ligne');
    verifier('modification enregistrée dans la base', true);
    await a.ouvrir();
    verifier('page rechargée : toujours connectée, modification gardée', (await connecte(a)).titre === 'Essai réel' && await a.js("(appData.budgetPeople || []).includes('Camille')"));
    const b = await appareil('b');
    await b.ouvrir(); await formulaire(b); await saisir(b, EMAIL, MOT_DE_PASSE); await connecte(b);
    verifier('deuxième appareil : même séjour, même modification', await b.js("appData.tripTitle === 'Essai réel' && appData.budgetPeople.includes('Camille')"));
    await ajouterPersonne(b, 'Dominique');
    await attendre(() => a.js("(appData.budgetPeople || []).includes('Dominique')"), 'arrivée sur le premier appareil');
    verifier('changement du deuxième appareil : arrive tout seul sur le premier', true);
    if (process.env.ANCIEN) {
        sdk = process.env.ANCIEN;
        console.log('— retour à l’ancienne version');
        await a.ouvrir();
        verifier('retour en arrière : toujours connectée, même séjour', (await connecte(a)).titre === 'Essai réel');
        sdk = path.join(dossier, 'sdk');
        await a.ouvrir(); await connecte(a);
    }
    await a.js("document.querySelector('.nav-item[data-tab=\"settings\"], .app-topbar-settings').click();document.getElementById('cloud-sign-out').click()");
    await attendre(async () => { if (await a.js("document.getElementById('app-dialog')?.open === true")) await a.js("document.querySelector('.app-dialog-confirm').click()"); return (await etat(a)).porte === 'connexion'; }, 'déconnexion');
    await a.ouvrir(); await formulaire(a);
    verifier('déconnexion : l’écran de connexion revient, même après un rechargement', (await etat(a)).porte === 'connexion');
    verifier('aucune erreur dans les pages', !a.exceptions.length && !b.exceptions.length, [...a.exceptions, ...b.exceptions].slice(0, 4));
} catch (erreur) {
    rates.push(erreur.message);
    console.log(`✖ ${erreur.stack.split('\n').slice(0, 3).join(' | ')}`);
} finally {
    for (const chrome of navigateurs) { chrome.kill(); await new Promise(resolve => chrome.on('exit', resolve)); }
    serveur.close(); serveur.closeAllConnections();
    await rm(dossier, { recursive: true, force: true, maxRetries: 5 });
}
console.log(`TOTAL ${bons} bons, ${rates.length} ratés`);
process.exit(rates.length ? 1 : 0);
