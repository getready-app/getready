// Le SDK Firebase est rangé avec le site (vendor/) : fichiers officiels, une seule modification, et gardés hors ligne.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile, readdir } from 'node:fs/promises';
import test from 'node:test';

const lire = chemin => readFile(new URL(`../${chemin}`, import.meta.url), 'utf8');
const sync = await lire('js/firebase-sync.js');
const version = sync.match(/^const FIREBASE_VERSION = '([^']+)';/m)[1];
const DOSSIER = `vendor/firebase-${version}`;
const NOMS = ['app', 'auth', 'firestore'];

test('les trois fichiers sont ceux de Google : seule l’adresse de firebase-app.js a changé', async () => {
    const notice = await lire(`${DOSSIER}/LISEZMOI.md`);
    for (const nom of NOMS) {
        let texte = await lire(`${DOSSIER}/firebase-${nom}.js`);
        if (nom !== 'app') {
            const finNote = texte.indexOf('\n') + 1;
            assert.match(texte.slice(0, finNote), /^\/\* Modifié pour GetReady .+\*\/\n$/);
            texte = texte.slice(finNote);
            assert.equal(texte.split('"./firebase-app.js"').length, 2);
            texte = texte.replace('"./firebase-app.js"', `"https://www.gstatic.com/firebasejs/${version}/firebase-app.js"`);
        }
        const empreinte = createHash('sha256').update(texte).digest('hex');
        assert.ok(notice.includes(`| \`firebase-${nom}.js\` | \`${empreinte}\` |`), `firebase-${nom}.js a été modifié`);
    }
    assert.match(await lire(`${DOSSIER}/LICENSE.txt`), /Apache License\s+Version 2\.0/);
});

test('aucun script du site ne vient plus de gstatic, et les trois fichiers sont précachés sous l’adresse demandée', async () => {
    const sw = await lire('sw.js');
    for (const nom of NOMS) {
        assert.ok(sync.includes('import(`${FIREBASE_BASE}/firebase-' + nom + '.js`)'));
        assert.equal(new URL(`../${DOSSIER}/firebase-${nom}.js`, 'https://exemple.test/GetReady/js/firebase-sync.js').pathname, `/GetReady/${DOSSIER}/firebase-${nom}.js`);
        assert.ok(sw.includes(`'./${DOSSIER}/firebase-${nom}.js'`));
        assert.doesNotMatch(await lire(`${DOSSIER}/firebase-${nom}.js`), /(?:from|import)\s*\(?["']https?:/);
    }
    for (const fichier of ['index.html', ...(await readdir(new URL('../js/', import.meta.url))).filter(nom => nom.endsWith('.js')).map(nom => `js/${nom}`)]) {
        assert.doesNotMatch(await lire(fichier), /gstatic\.com/, fichier);
    }
});
