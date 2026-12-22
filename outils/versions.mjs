// À lancer après chaque changement du site : npm run versions
// Donne un nouveau numéro à tous les scripts et styles du site (« ?v= »), et au cache du service worker. Les fichiers appelés
// entre eux le portent aussi : sinon, un appareil déjà utilisé mélangeait ses anciens fichiers et les nouveaux.
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const racine = new URL('../', import.meta.url);
export const ADRESSE = /((?:\.\.?\/|\bjs\/|\bcss\/)?[\w./-]+\.(?:js|css))\?v=(\d+)/g;
export const fichiersDuSite = async () => ['index.html', 'sw.js', 'css/app.css', ...(await readdir(new URL('js/', racine), { recursive: true })).filter(nom => nom.endsWith('.js')).map(nom => `js/${nom}`)];

if (process.argv[1] === fileURLToPath(import.meta.url)) {
    const actuelle = Number((await readFile(new URL('index.html', racine), 'utf8')).match(/js\/app\.js\?v=(\d+)/)[1]);
    for (const fichier of await fichiersDuSite()) {
        const avant = await readFile(new URL(fichier, racine), 'utf8');
        let apres = avant.replace(ADRESSE, `$1?v=${actuelle + 1}`);
        if (fichier === 'sw.js') apres = apres.replace(/const CACHE_VERSION = 'v(\d+)';/, (_, numero) => `const CACHE_VERSION = 'v${Number(numero) + 1}';`);
        if (apres !== avant) await writeFile(new URL(fichier, racine), apres);
    }
    console.log(`Version ${actuelle + 1}.`);
}
