// Vitesse sur téléphone (E3, accord de Mohamed du 19/12/2026) : les quatre images de voyage pesaient 2,4 Mo, et la fenêtre
// « Modifier le séjour » les chargeait en entier pour des vignettes.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const root = new URL('../', import.meta.url);
const read = path => readFile(new URL(path, root), 'utf8');
const names = ['lisbon', 'tokyo', 'coast', 'journey'];
const [app, base, worker, html, ...sheets] = await Promise.all(['js/app.js', 'css/base.css', 'sw.js', 'index.html', 'css/epure.css', 'css/epure-force.css'].map(read));

// Taille d'une image WebP étendue (« VP8X », avec son profil de couleurs), lue dans son en-tête.
async function webp(path) {
    const bytes = await readFile(new URL(path, root));
    assert.equal(`${bytes.toString('latin1', 0, 4)}${bytes.toString('latin1', 8, 16)}`, 'RIFFWEBPVP8X', path);
    return { size: bytes.length, width: bytes.readUIntLE(24, 3) + 1, height: bytes.readUIntLE(27, 3) + 1 };
}

test('images de voyage : en WebP, mêmes dimensions qu’avant, moins de 230 Ko chacune et 720 Ko en tout', async () => {
    const files = await Promise.all(names.map(name => webp(`images/travel/${name}.webp`)));
    for (const [index, file] of files.entries()) {
        assert.deepEqual([file.width, file.height], [1800, 1013], names[index]);
        assert.ok(file.size < 230 * 1024, `${names[index]} : ${file.size}`);
    }
    assert.ok(files.reduce((total, file) => total + file.size, 0) < 720 * 1024);
});

test('vignettes : petites versions de moins de 20 Ko, utilisées par le choix de l’image', async () => {
    for (const name of names) {
        const mini = await webp(`images/travel/${name}-mini.webp`);
        assert.ok(mini.width === 400 && mini.size < 20 * 1024, name);
        assert.match(base, new RegExp(`\\.art-${name} \\{ background-image: url\\("\\.\\./images/travel/${name}-mini\\.webp"\\)`));
    }
    assert.match(app, /TRAVEL_BACKGROUNDS\[automatic\.key\]\.mini/);
});

test('les lourds fichiers .jpg ne sont plus jamais chargés par le site', () => {
    for (const source of [app, base, worker, html, ...sheets]) assert.doesNotMatch(source, /images\/travel\/[\w-]+\.jpe?g/);
});
