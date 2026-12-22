// Contrôle le site publié : node outils/controler-en-ligne.mjs (après « npm run build » sur la version publiée).
// 1. chaque fichier de dist/ est identique en ligne ; 2. dans Chrome, profil neuf : écran de connexion, démo (toutes les
// pages, sans débordement ni erreur), mode hors connexion, démo rouverte sans réseau. Aucune connexion à un compte.
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtempSync, readFileSync, readdirSync, rmSync, statSync } from 'node:fs';
import net from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SITE = 'https://getready-app.github.io/getready/';
const DIST = fileURLToPath(new URL('../dist/', import.meta.url));
const CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const dors = ms => new Promise(resolve => setTimeout(resolve, ms));
let rates = 0;
const controle = (nom, bon, detail = '') => {
    if (!bon) rates++;
    console.log(`${bon ? '✔' : '✖ RATÉ'} ${nom}${bon || detail === '' ? '' : ` -> ${JSON.stringify(detail)}`}`);
};
async function jusqua(essai, ms = 20000) {
    for (const fin = Date.now() + ms; Date.now() < fin; await dors(150)) {
        const valeur = await essai().catch(() => null);
        if (valeur) return valeur;
    }
    return null;
}

const fichiers = readdirSync(DIST, { recursive: true }).map(String).filter(nom => statSync(DIST + nom).isFile() && !path.basename(nom).startsWith('.'));
const empreinte = donnees => createHash('sha256').update(donnees).digest('hex');
const differents = [];
for (let i = 0; i < fichiers.length; i += 8) {
    await Promise.all(fichiers.slice(i, i + 8).map(async nom => {
        const reponse = await fetch(`${SITE + nom}?controle=${Date.now()}`, { cache: 'no-store' });
        if (!reponse.ok || empreinte(Buffer.from(await reponse.arrayBuffer())) !== empreinte(readFileSync(DIST + nom))) differents.push(nom);
    }));
}
controle(`${fichiers.length} fichiers identiques en ligne`, !differents.length, differents);

const port = await new Promise(resolve => { const s = net.createServer().listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => resolve(p)); }); });
const profil = mkdtempSync(path.join(tmpdir(), 'getready-ligne-'));
const chrome = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${profil}`, '--no-first-run', '--window-size=390,844', 'about:blank'], { stdio: 'ignore' });
try {
    const onglet = await jusqua(async () => (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(cible => cible.type === 'page'));
    const ws = new WebSocket(onglet.webSocketDebuggerUrl);
    await new Promise(resolve => { ws.onopen = resolve; });
    const attentes = new Map(), erreurs = [];
    let numero = 0;
    ws.onmessage = evenement => {
        const message = JSON.parse(evenement.data);
        if (message.id) attentes.get(message.id)(message.result);
        else if (message.method === 'Runtime.exceptionThrown') erreurs.push(message.params.exceptionDetails.exception?.description || message.params.exceptionDetails.text);
    };
    const envoyer = (method, params = {}) => new Promise(resolve => { attentes.set(++numero, resolve); ws.send(JSON.stringify({ id: numero, method, params })); });
    const js = async code => (await envoyer('Runtime.evaluate', { expression: code, awaitPromise: true, returnByValue: true }))?.result?.value;
    const ouvrir = async adresse => { await js('window.ancienne=1'); await envoyer('Page.navigate', { url: adresse }); return jusqua(() => js(`!window.ancienne&&document.readyState==='complete'`)); };
    await envoyer('Runtime.enable'); await envoyer('Page.enable'); await envoyer('Network.enable');
    await envoyer('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });

    await ouvrir(SITE);
    controle('écran de connexion affiché', await jusqua(() => js(`(e=>!!e&&e.getClientRects().length>0)(document.getElementById('cloud-auth-email'))`)));
    controle('mode hors connexion prêt', await jusqua(() => js('!!navigator.serviceWorker.controller'), 45000));
    controle('fichiers gardés hors connexion', await js(`caches.keys().then(async k=>k.length===1&&(await (await caches.open(k[0])).keys()).length>=40)`));

    const demo = `document.readyState==='complete'&&!document.getElementById('demo-banner').hidden&&window.appData?.programme?.length>0`;
    await ouvrir(`${SITE}?demo=japon`);
    controle('démo ouverte', await jusqua(() => js(demo)));
    for (const page of ['programme', 'checklist', 'budget', 'infos', 'settings', 'accueil']) {
        await js(`document.querySelector('.nav-item[data-tab="${page}"]').click()`); await dors(500);
        controle(`page « ${page} » affichée, sans débordement`, await js(`document.getElementById('page-${page}').getClientRects().length>0&&document.documentElement.scrollWidth<=innerWidth`));
    }
    // Interrupteur de la décision 0007 : éteint en ligne, même avec le réglage d'essai. À retirer quand on l'allumera.
    controle('conversion des dates non proposée', await js(`localStorage.setItem('getready_essai_dates','1');refreshAllUI();document.getElementById('trip-full-dates').hidden`));
    await envoyer('Network.emulateNetworkConditions', { offline: true, latency: 0, downloadThroughput: 0, uploadThroughput: 0 });
    await ouvrir(`${SITE}?demo=japon`);
    controle('démo rouverte sans réseau', await jusqua(() => js(demo)));
    controle('aucune erreur', !erreurs.length, erreurs.slice(0, 3));
    ws.close();
} finally {
    chrome.kill(); await dors(500);
    rmSync(profil, { recursive: true, force: true, maxRetries: 5 });
}
console.log(rates ? `${rates} contrôle(s) raté(s).` : 'Site en ligne : tout est bon.');
process.exitCode = rates ? 1 : 0;
