// Mise en ligne d'une nouvelle version : un appareil déjà utilisé ne doit jamais mélanger ses anciens fichiers et les nouveaux.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import vm from 'node:vm';
import { ADRESSE, fichiersDuSite } from '../outils/versions.mjs';

const lire = chemin => readFile(new URL(`../${chemin}`, import.meta.url), 'utf8');
const fichiers = await Promise.all((await fichiersDuSite()).map(async nom => [nom, await lire(nom)]));

test('tous les scripts et styles du site portent le même numéro : npm run versions après un changement', () => {
    const numeros = new Set();
    let total = 0;
    for (const [, contenu] of fichiers) for (const [, , numero] of contenu.matchAll(ADRESSE)) { numeros.add(numero); total += 1; }
    assert.equal(numeros.size, 1, `numéros trouvés : ${[...numeros].join(', ')}`);
    assert.ok(total >= 26, `${total} adresses lues`);
});

test('aucun script ni style appelé sans numéro : il pourrait venir de l’ancien cache', () => {
    for (const [nom, contenu] of fichiers) {
        const oublis = [
            ...contenu.matchAll(/(?:from|import)\s+['"](\.\/[^'"?]+\.js)['"]/g), ...contenu.matchAll(/@import url\("([^"?]+)"\)/g),
            ...contenu.matchAll(/(?:src|href)="((?:js|css)\/[^"?]+)"/g), ...contenu.matchAll(/'(\.\/(?:js|css)\/[^'?]+)'/g)
        ].map(trouvee => trouvee[1]).filter(adresse => adresse !== './css/confidentialite.css');
        assert.deepEqual(oublis, [], nom);
    }
});

test('la page d’accueil est toujours redemandée au site, jamais prise dans le cache du navigateur', async () => {
    const appels = [];
    const gestionnaires = {};
    vm.runInNewContext(await lire('sw.js'), {
        self: { location: { origin: 'https://getready.example' }, addEventListener(type, gestionnaire) { gestionnaires[type] = gestionnaire; } },
        caches: { open: async () => ({ put() {} }), match: async () => undefined }, URL,
        fetch: async (demande, options) => { appels.push(options?.cache); return { ok: true, clone() { return this; } }; }
    });
    let reponse;
    gestionnaires.fetch({ request: { method: 'GET', mode: 'navigate', url: 'https://getready.example/getready/' }, respondWith(promesse) { reponse = promesse; } });
    await reponse;
    assert.deepEqual(appels, ['no-cache']);
});
