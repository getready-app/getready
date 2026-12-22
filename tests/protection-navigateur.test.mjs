// Protection dans le navigateur (CSP, F2) : la liste d'index.html correspond exactement à ce que fait le code.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile, readdir } from 'node:fs/promises';
import test from 'node:test';

const lire = chemin => readFile(new URL(`../${chemin}`, import.meta.url), 'utf8');
const html = await lire('index.html');
const balises = [...html.matchAll(/<meta http-equiv="Content-Security-Policy" content="([^"]+)">/g)];
const regle = new Map(balises[0][1].split(';').map(partie => { const [nom, ...valeurs] = partie.trim().split(/\s+/); return [nom, valeurs]; }));
const scripts = await Promise.all((await readdir(new URL('../js/', import.meta.url), { recursive: true })).filter(nom => nom.endsWith('.js')).map(nom => lire(`js/${nom}`)));
const code = scripts.join('\n').replace(/^\s*\/\/.*$/gm, '');

test('une seule règle, placée avant tout script et toute feuille de style', () => {
    assert.equal(balises.length, 1);
    assert.ok(balises[0].index < html.search(/<(?:script|style|link)\b/));
});

test('scripts : ceux du site et le petit script de la page, reconnu à son empreinte ; jamais de script écrit dans la page', () => {
    const [, contenu] = html.match(/<script>([\s\S]*?)<\/script>/);
    const empreinte = createHash('sha256').update(contenu).digest('base64');
    assert.deepEqual(regle.get('script-src'), ["'self'", `'sha256-${empreinte}'`], 'script de la page modifié : mettre à jour son empreinte');
    assert.doesNotMatch(html + code, /<[a-z][^>]*\son[a-z]+\s*=\s*["']/i, 'aucun onclick="…"');
    assert.doesNotMatch(code, /\beval\(|new Function\(|javascript:/);
    for (const [, adresse] of html.matchAll(/<script\b[^>]*\bsrc="([^"]+)"/g)) assert.doesNotMatch(adresse, /^(?:https?:)?\/\//);
});

test('appels : chaque adresse appelée par le code est dans la liste, et la liste ne contient rien d’autre', () => {
    const appelees = [
        ...code.matchAll(/CAP_COMMUN_FLIGHT_API_URL = '(https:\/\/[^/']+)/g), ...code.matchAll(/RATES_URL = '(https:\/\/[^/']+)/g),
        ...code.matchAll(/(https:\/\/api\.[\w.-]+)\//g),
        ...code.matchAll(/'(https:\/\/(?:tiles\.openfreemap\.org|photon\.komoot\.io))\//g)
    ].map(trouvee => trouvee[1]);
    assert.equal(new Set(appelees).size, 5, 'relais (vols et liens courts), taux, météo, fond de carte, recherche de lieux');
    const firebase = ['firestore', 'identitytoolkit', 'securetoken'].map(nom => `https://${nom}.googleapis.com`);
    assert.deepEqual([...regle.get('connect-src')].sort(), ["'self'", ...new Set(appelees), ...firebase].sort());
    // 6e : les rappels du téléphone, vers le relais (même adresse que les vols, déjà dans la liste).
    // 7e : « État du service » (Réglages) demande si la base, la connexion et le relais répondent (adresses de la liste).
    assert.deepEqual([...code.matchAll(/repond\('(https:\/\/[^/']+)\/'/g)].map(trouvee => trouvee[1]), ['https://firestore.googleapis.com', 'https://identitytoolkit.googleapis.com']);
    assert.match(code, /const relais = String\(window\.CAP_COMMUN_FLIGHT_API_URL/);
    assert.equal((code.match(/\bfetch\(/g) || []).length, 7, 'nouvel appel : vérifier que son adresse est dans connect-src, puis changer ce nombre');
    assert.match(code, /fetch\(`\$\{pushRelay\(\)\}\/api\/reminders`/);
});

test('cartes, images et le reste : le strict nécessaire', async () => {
    assert.deepEqual(regle.get('frame-src'), ['https://www.google.com', 'https://maps.google.com']);
    for (const [, adresse] of code.matchAll(/`(https:\/\/[^`]*output=embed)`/g)) assert.ok(regle.get('frame-src').includes(new URL(adresse.replace(/\$\{[^}]*\}/g, 'x')).origin));
    assert.deepEqual(regle.get('default-src'), ["'self'"]);
    assert.deepEqual(regle.get('img-src'), ["'self'", 'data:', 'blob:']);
    assert.deepEqual([regle.get('object-src'), regle.get('base-uri')], [["'none'"], ["'none'"]]);
    assert.ok(![...regle.values()].flat().some(valeur => valeur === '*' || valeur === 'https:' || valeur === "'unsafe-eval'"));
    for (const nom of await readdir(new URL('../css/', import.meta.url))) {
        for (const [, adresse] of (await lire(`css/${nom}`)).matchAll(/url\(\s*["']?([^"')]+)/g)) assert.doesNotMatch(adresse, /^(?:https?:)?\/\//, nom);
    }
});

test('connexion : pas de fenêtre Google, et la même mémoire de connexion que getAuth (personne n’est déconnecté)', async () => {
    const sync = await lire('js/firebase-sync.js');
    assert.doesNotMatch(sync, /authSdk\.getAuth\(|PopupRedirectResolver|signInWithPopup|signInWithRedirect/);
    const ordre = [...sync.match(/persistence: \[([^\]]+)\]/)[1].matchAll(/authSdk\.(\w+)/g)].map(trouvee => trouvee[1]);
    // L'ordre par défaut de Google, lu dans le paquet npm dont vendor/ est tiré.
    const sources = (await readdir(new URL('../node_modules/@firebase/auth/dist/esm/', import.meta.url))).filter(nom => nom.endsWith('.js'));
    const parDefaut = (await Promise.all(sources.map(nom => lire(`node_modules/@firebase/auth/dist/esm/${nom}`)))).join('\n').match(/popupRedirectResolver: browserPopupRedirectResolver,\s*persistence: \[([^\]]+)\]/);
    assert.deepEqual(ordre, parDefaut[1].split(',').map(nom => nom.trim()).filter(Boolean));
});
