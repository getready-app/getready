// Vitesse sur téléphone (21/12/2026) : Font Awesome Free 6.4.0 réduit aux icônes utilisées par le site
// (outils/icones/reduire-icones.py) : 2 452 icônes → une centaine ; polices de 150 + 25 Ko → environ 9 + 3 Ko.
import assert from 'node:assert/strict';
import { readdir, readFile, stat } from 'node:fs/promises';
import test from 'node:test';

const root = new URL('../', import.meta.url);
const read = path => readFile(new URL(path, root), 'utf8');
const reduit = JSON.parse(await read('vendor/icones-getready/icones.json'));
const feuille = await read('vendor/icones-getready/icones.css');
const complete = await read('vendor/fontawesome-free-6.4.0/css/all.min.css');

// Même relevé que l'outil : index.html, confidentialite.html, js/ et css/.
async function sourcesDuSite() {
    const fichiers = ['index.html', 'confidentialite.html'];
    for (const dossier of ['js', 'css']) {
        fichiers.push(...(await readdir(new URL(`${dossier}/`, root), { recursive: true })).filter(nom => nom.endsWith(`.${dossier}`)).sort().map(nom => `${dossier}/${nom}`));
    }
    return (await Promise.all(fichiers.map(read))).join('\n');
}
const codeDe = (css, nom) => css.match(new RegExp(`\\.fa-${nom}:before[^{]*\\{content:"\\\\([0-9a-f]+)"\\}`))?.[1];

test('chaque icône écrite dans le code est dans la version réduite (sinon : relancer outils/icones/reduire-icones.py)', async () => {
    const source = await sourcesDuSite();
    const noms = [...new Set(source.match(/fa-[a-z0-9]+(?:-[a-z0-9]+)*/g))].filter(nom => codeDe(complete, nom.slice(3)));
    assert.ok(noms.length > 90, `${noms.length} icônes relevées`);
    assert.deepEqual(noms.filter(nom => !reduit.icones.includes(nom)), [], 'icônes absentes de la version réduite');
    for (const nom of noms) assert.equal(codeDe(feuille, nom.slice(3)), codeDe(complete, nom.slice(3)), nom);
    const directs = [...new Set([...source].filter(c => c.codePointAt(0) >= 0xf000 && c.codePointAt(0) <= 0xf8ff).map(c => c.codePointAt(0).toString(16)))];
    assert.deepEqual(directs.filter(code => !reduit.points.includes(code)), [], 'codes posés directement dans les styles');
});

test('feuille réduite : licence gardée, police renommée (nom réservé « Font Awesome »), seulement les deux polices réduites', () => {
    assert.match(feuille, /^\/\*!\n \* Font Awesome Free 6\.4\.0 by @fontawesome - https:\/\/fontawesome\.com\n \* License - https:\/\/fontawesome\.com\/license\/free/);
    assert.doesNotMatch(feuille, /"Font Awesome [56] (?:Free|Brands)"|"FontAwesome"|webfonts\//);
    const polices = [...feuille.matchAll(/@font-face\{([^}]*)\}/g)].map(m => m[1]);
    assert.equal(polices.length, 2);
    for (const police of polices) assert.match(police, /font-family:"GetReady Icones";.*src:url\(\.\/icones-(?:pleines|contour)\.woff2\) format\("woff2"\)$/);
    assert.ok(feuille.length < 25 * 1024, `${feuille.length} octets`);
});

test('polices réduites : présentes, légères, licence à côté ; le site ne demande plus Font Awesome complet', async () => {
    for (const [fichier, maximum] of [['icones-pleines.woff2', 20], ['icones-contour.woff2', 10]]) {
        const { size } = await stat(new URL(`vendor/icones-getready/${fichier}`, root));
        assert.ok(size < maximum * 1024, `${fichier} : ${size}`);
    }
    assert.match(await read('vendor/icones-getready/LICENSE.txt'), /SIL OFL 1\.1/);
    for (const fichier of ['index.html', 'sw.js', 'css/base.css']) assert.doesNotMatch(await read(fichier), /fontawesome-free|"Font Awesome [56] Free"/, fichier);
    assert.match(await read('css/base.css'), /font-family: "GetReady Icones"; font-weight: 900;/);
});
