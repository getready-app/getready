// Construction du site (lot 1a, étape 1) : « npm run build » fabrique dist/, une version compressée du site.
// Le site publié aujourd'hui (GitHub Pages, branche main) reste celui des fichiers tels quels : le code doit toujours
// marcher sans construction (docs/decisions/0001-architecture.md, règle 2). dist/ n'est pas publié (étape 2, plus tard).
//
// Ce que fait la construction :
// - index.html et confidentialite.html : leurs scripts en modules et leurs styles sont réunis, compressés, et reçoivent
//   un nom qui change avec leur contenu (dist/assets/) : plus besoin des « ?v= » pour la version construite ;
// - recopiés tels quels, car le code les appelle par leur chemin : vendor/ (Firebase, Font Awesome, MapLibre), images/,
//   manifest.json, et les deux scripts classiques js/flight-api-config.js et js/pwa.js ;
// - sw.js : la même logique, avec la liste des fichiers à garder hors ligne refaite pour dist/ (voir serviceWorker()).
import { createHash } from 'node:crypto';
import { cp, readdir, readFile, rm, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { defineConfig } from 'vite';

const RACINE = path.dirname(new URL(import.meta.url).pathname);
const SORTIE = path.join(RACINE, 'dist');
// Font Awesome est réuni dans les styles construits (polices comprises) : seule sa licence est recopiée.
const RECOPIES = ['vendor/firebase-10.12.2', 'vendor/maplibre-gl-6.20.0', 'vendor/fontawesome-free-6.4.0/LICENSE.txt', 'images', 'manifest.json',
    'js/flight-api-config.js', 'js/pwa.js', 'sw.js'];

async function fichiers(dossier) {
    const liste = [];
    for (const entree of await readdir(dossier, { withFileTypes: true })) {
        const chemin = path.join(dossier, entree.name);
        if (entree.isDirectory()) liste.push(...await fichiers(chemin));
        else liste.push(chemin);
    }
    return liste;
}

const existe = async chemin => stat(chemin).then(infos => infos.isFile(), () => false);

// Les « ?v= » des @import de css/app.css servent au site publié sans construction (cache du navigateur) ; dans la
// version construite, le nom des fichiers change déjà avec leur contenu. Lightning CSS les prendrait pour une partie du
// nom de fichier : ils sont retirés, dans la construction seulement (le fichier source ne change pas).
function versionsCss() {
    return {
        name: 'getready-versions-css',
        enforce: 'pre',
        transform(code, id) {
            if (!/\.css(\?|$)/.test(id)) return null;
            return { code: code.replace(/(@import\s+url\(["']?[^"')?]+)\?v=\d+/g, '$1'), map: null };
        }
    };
}

// Recopie ce que le code appelle par son chemin (voir RECOPIES).
function recopier() {
    return {
        name: 'getready-recopier',
        apply: 'build',
        async closeBundle() {
            // Sans les fichiers cachés (.DS_Store de macOS, etc.).
            for (const element of RECOPIES) await cp(path.join(RACINE, element), path.join(SORTIE, element), { recursive: true, filter: source => !path.basename(source).startsWith('.') });
            // Le manifeste reste à la racine : ses chemins (icônes, page de départ) sont relatifs à lui.
            const page = path.join(SORTIE, 'index.html');
            const html = await readFile(page, 'utf8');
            const deplace = html.match(/<link rel="manifest" href="\.\/(assets\/manifest-[^"]+\.json)">/);
            if (deplace) {
                await writeFile(page, html.replace(deplace[0], '<link rel="manifest" href="manifest.json">'));
                await rm(path.join(SORTIE, deplace[1]));
            } else if (!html.includes('<link rel="manifest" href="manifest.json">')) {
                throw new Error('index.html construit : lien du manifeste introuvable');
            }
            // La compression retire les commentaires : la mention de licence de Font Awesome est remise en tête des styles.
            const licence = (await readFile(path.join(RACINE, 'vendor/fontawesome-free-6.4.0/css/all.min.css'), 'utf8')).match(/^\/\*![\s\S]*?\*\//)?.[0];
            if (!licence) throw new Error('Font Awesome : mention de licence introuvable');
            for (const fichier of (await readdir(path.join(SORTIE, 'assets'))).filter(nom => /^index-.*\.css$/.test(nom))) {
                const chemin = path.join(SORTIE, 'assets', fichier);
                const css = await readFile(chemin, 'utf8');
                if (!css.includes('Font Awesome Free')) await writeFile(chemin, `${licence}\n${css}`);
            }
        }
    };
}

// Service worker de la version construite : la liste « PRECACHE_URLS » de sw.js garde chaque adresse dont le fichier
// existe encore tel quel dans dist/ (Firebase, images, scripts classiques, avec leur « ?v= ») et reçoit tous les fichiers
// construits (dist/assets/). Son numéro de cache devient une empreinte du contenu : un changement l'efface.
export async function preparerServiceWorker(sortie = SORTIE) {
    const source = await readFile(path.join(sortie, 'sw.js'), 'utf8');
    const bloc = source.match(/const PRECACHE_URLS = \[([\s\S]*?)\];/);
    if (!bloc) throw new Error('sw.js : liste PRECACHE_URLS introuvable');
    const anciennes = [...bloc[1].matchAll(/'(\.\/[^']*)'/g)].map(m => m[1]);
    const gardees = [];
    for (const adresse of anciennes) {
        const fichier = adresse.replace(/^\.\//, '').split('?')[0];
        if (fichier === '' || await existe(path.join(sortie, fichier))) gardees.push(adresse);
    }
    const construites = (await fichiers(path.join(sortie, 'assets'))).map(chemin => `./${path.relative(sortie, chemin).split(path.sep).join('/')}`).sort();
    const liste = [...new Set([...gardees, ...construites])];
    const empreinte = createHash('sha256');
    for (const adresse of liste) {
        const fichier = adresse.replace(/^\.\//, '').split('?')[0] || 'index.html';
        empreinte.update(adresse).update(await readFile(path.join(sortie, fichier)));
    }
    const version = `b${empreinte.digest('hex').slice(0, 12)}`;
    const resultat = source
        .replace(bloc[0], `const PRECACHE_URLS = ${JSON.stringify(liste, null, 4)};`)
        .replace(/const CACHE_VERSION = '[^']*';/, `const CACHE_VERSION = '${version}';`);
    if (!resultat.includes(`'${version}'`)) throw new Error('sw.js : CACHE_VERSION introuvable');
    await writeFile(path.join(sortie, 'sw.js'), resultat);
    return { liste, version };
}

// Garde-fou (21/12/2026) : Vite remplace un « import(`…${variable}…`) » qu'il ne sait pas lire par un aiguillage vers
// une liste de fichiers ; vide, il échoue toujours (la carte était cassée en ligne). Ces imports doivent porter
// « /* @vite-ignore */ » ; sinon, la construction s'arrête ici.
export async function verifierImportsVariables(sortie = SORTIE) {
    for (const fichier of (await fichiers(path.join(sortie, 'assets'))).filter(chemin => chemin.endsWith('.js'))) {
        if ((await readFile(fichier, 'utf8')).includes('Unknown variable dynamic import')) {
            throw new Error(`${path.basename(fichier)} : import à chemin variable remplacé par Vite (ajouter /* @vite-ignore */)`);
        }
    }
}

function serviceWorker() {
    return {
        name: 'getready-service-worker',
        apply: 'build',
        enforce: 'post',
        async closeBundle() {
            await verifierImportsVariables();
            const { liste, version } = await preparerServiceWorker();
            this.info?.(`sw.js : ${liste.length} fichiers gardés hors ligne, cache ${version}`);
        }
    };
}

export default defineConfig({
    root: RACINE,
    // Le site vit dans un sous-dossier (getready-app.github.io/getready/) : des adresses relatives partout.
    base: './',
    publicDir: false,
    // Lightning CSS sait fondre les « @import … layer(…) » de css/app.css dans un seul fichier, couches comprises.
    css: { transformer: 'lightningcss' },
    server: { port: 8000, strictPort: true },
    preview: { port: 8000, strictPort: true },
    build: {
        outDir: SORTIE,
        emptyOutDir: true,
        // Les images restent des fichiers (la page de sécurité du site accepte data:, mais on garde le cache simple).
        assetsInlineLimit: 0,
        modulePreload: { polyfill: false },
        rollupOptions: {
            input: {
                index: path.join(RACINE, 'index.html'),
                confidentialite: path.join(RACINE, 'confidentialite.html')
            }
        }
    },
    plugins: [versionsCss(), recopier(), serviceWorker()]
});
