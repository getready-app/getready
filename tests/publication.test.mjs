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
    const ordre = ['actions/checkout@v4', 'actions/setup-node@v4', 'run: npm ci', 'run: npm run lint', 'run: npm test', 'run: npm run build', 'actions/upload-pages-artifact@v3'].map(x => etapes.indexOf(x));
    assert.ok(ordre.every(i => i > 0) && ordre.every((i, k) => k === 0 || i > ordre[k - 1]), String(ordre));
    assert.match(etapes, /path: dist/);
});

test('publier : jamais pour une demande de fusion, seulement main, droits de Pages limités à cette étape', () => {
    const publier = flux.slice(flux.indexOf('  publier:'));
    assert.match(publier, /if: github\.event_name != 'pull_request' && github\.ref == 'refs\/heads\/main'/);
    assert.match(publier, /needs: \[construire, base-simulee, parcours, vitesse\]/, 'publié seulement si tout passe');
    assert.match(publier, /permissions:\n {6}pages: write\n {6}id-token: write/);
    assert.match(publier, /uses: actions\/deploy-pages@v4/);
});

test('base simulée : Java 21, firebase-tools figé, émulateur dans les deux modes', () => {
    const base = flux.slice(flux.indexOf('  base-simulee:'), flux.indexOf('  parcours:'));
    assert.match(base, /uses: actions\/setup-java@v4\n {8}with:\n {10}distribution: temurin\n {10}java-version: 21/);
    assert.match(base, /run: npm install --global firebase-tools@\d+\.\d+\.\d+\n/);
    assert.ok(base.indexOf('run: npm run test:emulator\n') > 0 && base.indexOf('run: npm run test:emulator:eager') > 0);
    assert.ok(base.indexOf('run: npm run test:firebase-reel') > 0, 'le vrai Firebase du site, dans Chrome');
});

test('parcours : site tel quel et version construite, tous les parcours, captures gardées en cas d’échec', () => {
    const parcours = flux.slice(flux.indexOf('  parcours:'), flux.indexOf('  vitesse:'));
    assert.match(parcours, /version: \[tel-quel, construit\]/);
    assert.match(parcours, /fail-fast: false/);
    assert.match(parcours, /apt-get install -y -q fonts-inter/, 'police proche de celle du Mac');
    assert.match(parcours, /run: npm run build\n {8}if: matrix\.version == 'construit'/);
    assert.match(parcours, /run: node tests\/navigateur\/lancer\.mjs\n/, 'tous les parcours, sans liste à tenir');
    assert.match(parcours, /uses: actions\/upload-artifact@v4\n {8}if: failure\(\)/);
});

test('vitesse : Lighthouse figé, sur la version construite', () => {
    const vitesse = flux.slice(flux.indexOf('  vitesse:'), flux.indexOf('  publier:'));
    assert.match(vitesse, /run: npm install --global lighthouse@\d+\.\d+\.\d+\n/);
    assert.ok(vitesse.indexOf('run: npm run build') > 0 && vitesse.indexOf('run: npm run vitesse') > vitesse.indexOf('run: npm run build'));
});
