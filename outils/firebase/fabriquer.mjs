// Fabrique vendor/firebase-<version>/ à partir du paquet npm « firebase » (devDependencies, version exacte) :
//     node outils/firebase/fabriquer.mjs
// Seules les fonctions que js/firebase-sync.js utilise sont gardées. Le site charge ces fichiers tels quels, avec ou sans
// construction. Après un changement de version : relancer, puis mettre FIREBASE_VERSION (js/firebase-sync.js), les adresses
// de sw.js et RECOPIES (vite.config.mjs) à jour ; tests/firebase-heberge.test.mjs vérifie que tout concorde.
import { copyFile, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { rolldown } from 'rolldown';

export const RACINE = fileURLToPath(new URL('../../', import.meta.url));
export const FONCTIONS = {
    app: ['initializeApp'],
    auth: ['EmailAuthProvider', 'browserLocalPersistence', 'browserSessionPersistence', 'createUserWithEmailAndPassword', 'deleteUser', 'indexedDBLocalPersistence',
        'initializeAuth', 'onAuthStateChanged', 'reauthenticateWithCredential', 'sendEmailVerification', 'sendPasswordResetEmail', 'signInWithEmailAndPassword', 'signOut'],
    firestore: ['Timestamp', 'collection', 'collectionGroup', 'deleteDoc', 'doc', 'getDoc', 'getDocFromServer', 'getDocs', 'getFirestore', 'onSnapshot',
        'query', 'runTransaction', 'serverTimestamp', 'setDoc', 'where', 'writeBatch']
};

// re2js (moteur d'expressions régulières, un quart du poids de Firestore) ne sert qu'aux « pipelines », des requêtes avancées
// que GetReady n'utilise pas : remplacé par une fonction qui le dirait si on l'appelait un jour.
const SANS_RE2JS = '\0sans-re2js';

// Le code partagé par les trois modules est mis dans firebase-app.js, demandé en même temps que firebase-auth.js : laissé dans
// un quatrième fichier, il ne serait découvert qu'après eux, un aller-retour réseau plus tard.
function fondreCommun(code) {
    const [, noms, corps, exporte] = code['firebase-app.js'].trim().match(/^import\{([^}]+)\}from"\.\/firebase-commun\.js";(.*)export\{(\w+) as initializeApp\};?$/s) || [];
    if (!noms || Object.keys(code).length !== 4) throw new Error('Forme inattendue des fichiers fabriqués : revoir fondreCommun().');
    // Nom dans firebase-app.js → nom de la même chose à l'intérieur du code commun.
    const paires = noms.split(',').map(nom => {
        const [interne, ici = interne] = nom.trim().split(' as ');
        const local = code['firebase-commun.js'].match(new RegExp(`[{,]([\\w$]+) as ${interne}[,}]`))?.[1];
        if (!local) throw new Error(`« ${interne} » introuvable dans le code commun.`);
        return [ici, local];
    });
    const local = Object.fromEntries(paires)[exporte];
    code['firebase-app.js'] = `${code['firebase-commun.js'].trimEnd()}\n((${paires.map(([ici]) => ici).join(',')})=>{${corps}})(${paires.map(([, nom]) => nom).join(',')});export{${local} as initializeApp};\n`;
    delete code['firebase-commun.js'];
    for (const nom of ['firebase-auth.js', 'firebase-firestore.js']) code[nom] = code[nom].replaceAll('"./firebase-commun.js"', '"./firebase-app.js"');
}

// en plus : fonctions ajoutées pour les essais contre l'émulateur (outils/firebase/essai-reel.mjs), jamais pour le site.
export async function fabriquer(sortie, enPlus = {}) {
    const entrees = Object.fromEntries(Object.entries(FONCTIONS).map(([module, noms]) => [`firebase-${module}`, `\0entree:${module}:${[...noms, ...(enPlus[module] || [])].join(',')}`]));
    const paquet = await rolldown({
        cwd: RACINE,
        platform: 'browser',
        input: entrees,
        plugins: [{
            name: 'entrees',
            resolveId: id => (id.startsWith('\0entree:') ? id : id === 're2js' ? SANS_RE2JS : null),
            load(id) {
                if (id === SANS_RE2JS) return "export const RE2JS = { compile() { throw new Error('Expressions régulières des « pipelines » Firestore : pas dans ce fichier (outils/firebase/fabriquer.mjs).'); }, matches() { return RE2JS.compile(); } };";
                if (!id.startsWith('\0entree:')) return null;
                const [, module, noms] = id.slice(1).split(':');
                return `export { ${noms.split(',').join(', ')} } from 'firebase/${module}';`;
            }
        }]
    });
    const { output } = await paquet.generate({ format: 'es', minify: true, comments: { legal: false }, entryFileNames: '[name].js', chunkFileNames: 'firebase-commun.js' });
    await paquet.close();
    const { version } = JSON.parse(await readFile(path.join(RACINE, 'node_modules/firebase/package.json'), 'utf8'));
    await rm(sortie, { recursive: true, force: true });
    await mkdir(sortie, { recursive: true });
    const code = Object.fromEntries(output.map(morceau => [morceau.fileName, morceau.code]));
    fondreCommun(code);
    for (const [nom, texte] of Object.entries(code)) {
        await writeFile(path.join(sortie, nom), `/*! Firebase JS SDK ${version}, Google LLC, licence Apache 2.0 (LICENSE.txt). Fabriqué par outils/firebase/fabriquer.mjs : ne pas modifier à la main. */\n${texte}`);
    }
    return { version, fichiers: Object.keys(code).sort() };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
    const { version } = JSON.parse(await readFile(path.join(RACINE, 'node_modules/firebase/package.json'), 'utf8'));
    const sortie = path.join(RACINE, `vendor/firebase-${version}`);
    const { fichiers } = await fabriquer(sortie);
    await copyFile(new URL('./LICENSE.txt', import.meta.url), path.join(sortie, 'LICENSE.txt'));
    await writeFile(path.join(sortie, 'LISEZMOI.md'), `# SDK Firebase ${version}, allégé et hébergé avec le site

Le « SDK » est le code de Google qui permet à l'appli de se connecter et d'enregistrer les séjours en ligne. Rangé ici, il est
gardé sur l'appareil par \`sw.js\` : l'appli s'ouvre sans attendre le réseau.

- **Source** : paquet npm \`firebase\` ${version} (version exacte de \`package.json\`, empreintes dans \`package-lock.json\`).
- **Fabrication** : \`node outils/firebase/fabriquer.mjs\`. Seules les fonctions utilisées par \`js/firebase-sync.js\` sont gardées, et le
  moteur d'expressions régulières des « pipelines » Firestore, jamais utilisé, est écarté. \`tests/firebase-heberge.test.mjs\` refait la
  fabrication et compare.
- **Licence** : Apache 2.0 (\`LICENSE.txt\`), copyright Google LLC. Gratuit.
- **Ces fichiers ne contiennent aucune clé.** Ne jamais les modifier à la main.
`);
    console.log(`vendor/firebase-${version} : ${fichiers.join(', ')}`);
}
