// Publication de la version construite (.github/workflows/publier.yml) : une demande de fusion vérifie (tests,
// construction) sans jamais publier ; seule la branche main publie dist/.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const flux = await readFile(new URL('../.github/workflows/publier.yml', import.meta.url), 'utf8');

test('déclencheurs : demande de fusion vers main, fusion dans main, lancement à la main', () => {
    assert.match(flux, /on:\n {2}pull_request:\n {4}branches: \[main\]\n {2}push:\n {4}branches: \[main\]\n {2}workflow_dispatch:/);
    assert.match(flux, /^permissions:\n {2}contents: read$/m, 'droits minimaux par défaut');
});

test('construire : installation exacte, tests, construction, puis dist/ envoyé', () => {
    const etapes = flux.slice(flux.indexOf('  construire:'), flux.indexOf('  publier:'));
    const ordre = ['actions/checkout@v4', 'actions/setup-node@v4', 'run: npm ci', 'run: npm test', 'run: npm run build', 'actions/upload-pages-artifact@v3'].map(x => etapes.indexOf(x));
    assert.ok(ordre.every(i => i > 0) && ordre.every((i, k) => k === 0 || i > ordre[k - 1]), String(ordre));
    assert.match(etapes, /path: dist/);
});

test('publier : jamais pour une demande de fusion, seulement main, droits de Pages limités à cette étape', () => {
    const publier = flux.slice(flux.indexOf('  publier:'));
    assert.match(publier, /if: github\.event_name != 'pull_request' && github\.ref == 'refs\/heads\/main'/);
    assert.match(publier, /needs: construire/);
    assert.match(publier, /permissions:\n {6}pages: write\n {6}id-token: write/);
    assert.match(publier, /uses: actions\/deploy-pages@v4/);
});
