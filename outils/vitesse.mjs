// Vitesse et qualité de la version construite, avec Lighthouse (22/12/2026) : npm run build, puis npm run vitesse.
// Sert dist/ compressé comme GitHub Pages, mesure la démo et la page de connexion sur un téléphone simulé, et échoue si un
// plancher n'est pas tenu. Les notes de vitesse varient d'une machine à l'autre : le plancher est bas ; le poids, lui, ne
// varie pas et donne l'alerte. Lighthouse n'est pas dans le projet : LIGHTHOUSE=chemin, ou la commande « lighthouse ».
import { spawn } from 'node:child_process';
import { mkdtemp, readFile, rm, stat } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';

const DIST = fileURLToPath(new URL('../dist', import.meta.url));
const PORT = 8000; // le seul port local, avec 5500, admis par la clé Firebase
const PASSAGES = 3;
const PAGES = [
    { nom: 'démo', chemin: '/?demo=japon', poidsMax: 520 },
    { nom: 'connexion', chemin: '/', poidsMax: 540 }
];
const PLANCHERS = { performance: 70, accessibility: 100, 'best-practices': 100, seo: 100 };
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8' };

const serveur = createServer(async (requete, reponse) => {
    const chemin = decodeURIComponent(new URL(requete.url, 'http://local').pathname);
    const fichier = path.join(DIST, chemin.endsWith('/') ? `${chemin}index.html` : chemin);
    try {
        if (!fichier.startsWith(DIST + path.sep) || !(await stat(fichier)).isFile()) throw new Error('absent');
        let contenu = await readFile(fichier);
        const type = TYPES[path.extname(fichier)] || 'application/octet-stream';
        const entetes = { 'content-type': type, 'cache-control': 'max-age=600' };
        if (/text|json|svg/.test(type)) { contenu = gzipSync(contenu); entetes['content-encoding'] = 'gzip'; }
        reponse.writeHead(200, entetes);
        reponse.end(contenu);
    } catch {
        reponse.writeHead(404);
        reponse.end();
    }
});

const dossier = await mkdtemp(path.join(tmpdir(), 'getready-vitesse-'));
async function mesurer(adresse, sortie) {
    const options = ['--quiet', '--output=json', `--output-path=${sortie}`, `--only-categories=${Object.keys(PLANCHERS).join(',')}`, `--chrome-flags=--headless=new${process.env.CI ? ' --no-sandbox' : ''}`];
    await new Promise(resolve => spawn(process.env.LIGHTHOUSE || 'lighthouse', [adresse, ...options], { stdio: 'inherit', timeout: 120000 }).on('error', resolve).on('close', resolve));
    const rapport = JSON.parse(await readFile(sortie, 'utf8').catch(() => 'null'));
    if (!rapport || rapport.runtimeError || Object.keys(PLANCHERS).some(cle => rapport.categories[cle]?.score == null)) return null;
    const requetes = rapport.audits['network-requests'].details.items;
    return {
        ...Object.fromEntries(Object.keys(PLANCHERS).map(cle => [cle, Math.round(rapport.categories[cle].score * 100)])),
        poids: Math.round(requetes.filter(({ url }) => new URL(url).host === `localhost:${PORT}`).reduce((total, { transferSize = 0 }) => total + transferSize, 0) / 1024),
        affichage: rapport.audits['largest-contentful-paint'].numericValue / 1000
    };
}

const problemes = [];
try {
    await stat(path.join(DIST, 'index.html')).catch(() => { throw new Error('dist/ absent : lance « npm run build » d’abord.'); });
    await new Promise((resolve, reject) => { serveur.on('error', reject); serveur.listen(PORT, '127.0.0.1', resolve); });
    for (const { nom, chemin, poidsMax } of PAGES) {
        const mesures = [];
        // Une mesure sans résultat (Chrome trop lent à démarrer) est refaite, deux fois au plus.
        for (let essai = 0; mesures.length < PASSAGES && essai < PASSAGES + 2; essai++) {
            const mesure = await mesurer(`http://localhost:${PORT}${chemin}`, path.join(dossier, `${essai}-${nom}.json`));
            if (mesure) mesures.push(mesure);
        }
        if (mesures.length < PASSAGES) { problemes.push(`${nom} : mesure impossible`); continue; }
        const mediane = cle => mesures.map(mesure => mesure[cle]).sort((a, b) => a - b)[Math.floor(PASSAGES / 2)];
        console.log(`${nom} : vitesse ${mediane('performance')} (${mesures.map(m => m.performance).join(', ')}), plus grand élément ${mediane('affichage').toFixed(1)} s, accessibilité ${mediane('accessibility')}, bonnes pratiques ${mediane('best-practices')}, référencement ${mediane('seo')}, poids ${mediane('poids')} Ko`);
        for (const [cle, plancher] of Object.entries(PLANCHERS)) if (mediane(cle) < plancher) problemes.push(`${nom} : ${cle} ${mediane(cle)}, au moins ${plancher} attendu`);
        if (mediane('poids') > poidsMax) problemes.push(`${nom} : ${mediane('poids')} Ko, au plus ${poidsMax} attendus`);
    }
} catch (erreur) {
    problemes.push(erreur.message);
} finally {
    serveur.close();
    serveur.closeAllConnections();
    await rm(dossier, { recursive: true, force: true });
}
for (const probleme of problemes) console.error(`✖ ${probleme}`);
if (!problemes.length) console.log('✔ Tous les planchers sont tenus.');
process.exitCode = problemes.length ? 1 : 0;
