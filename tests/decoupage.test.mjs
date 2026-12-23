// Découpage de l'appli (lot 1b, docs/decisions/0008-decoupage.md) : js/appli/ est la base, js/pages/ les pages, js/app.js le reste.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { codeAppli, elements } from './aides/lire-site.mjs';

const lire = chemin => readFile(new URL(`../${chemin}`, import.meta.url), 'utf8');
const lister = async dossier => (await readdir(new URL(`../js/${dossier}/`, import.meta.url))).filter(nom => nom.endsWith('.js')).map(nom => `${dossier}/${nom}`);
const principal = await lire('js/app.js');
const fichiers = [...await lister('appli'), ...await lister('pages')];
const codes = new Map(await Promise.all(fichiers.map(async nom => [nom, await lire(`js/${nom}`)])));
// Fichiers demandés, écrits depuis js/ : « appli/dates.js », « currency.js »…
const importes = (code, depuis = '') => [...code.matchAll(/^import .*'([^']+?)(?:\?v=\d+)?';$/gm)].map(([, adresse]) => new URL(adresse, `https://x/${depuis}`).pathname.slice(1));

test('la base ne dépend ni des pages, ni d’app.js, ni de la synchronisation ; une page ne dépend jamais d’app.js', () => {
    for (const [nom, code] of codes) {
        for (const adresse of importes(code, nom)) {
            assert.ok(!['app.js', 'firebase-sync.js'].includes(adresse), `${nom} demande ${adresse}`);
            if (nom.startsWith('appli/')) assert.ok(!adresse.startsWith('pages/'), `${nom} demande ${adresse}`);
        }
    }
});

test('aucune boucle : chaque fichier ne se sert que de fichiers plus simples', () => {
    const vus = new Set();
    const visiter = (nom, chemin = []) => {
        assert.ok(!chemin.includes(nom), `boucle : ${[...chemin, nom].join(' → ')}`);
        if (vus.has(nom)) return;
        for (const adresse of importes(codes.get(nom), nom)) if (codes.has(adresse)) visiter(adresse, [...chemin, nom]);
        vus.add(nom);
    };
    fichiers.forEach(nom => visiter(nom));
    assert.equal(vus.size, fichiers.length);
});

test('chaque fichier sert vraiment, commence par une explication, et est gardé hors ligne', async () => {
    const sw = await lire('sw.js');
    const demandes = [...importes(principal), ...[...codes].flatMap(([nom, code]) => importes(code, nom))];
    for (const [nom, code] of codes) {
        assert.ok(demandes.includes(nom), `${nom} n’est demandé par personne`);
        assert.match(code, /^\/\/ \S/, nom);
        assert.match(sw, new RegExp(`'\\./js/${nom.replace('.', '\\.')}\\?v=\\d+'`), nom);
    }
});

test('un nom n’existe qu’à un seul endroit, et le séjour affiché ne se remplace que dans etat.js', async () => {
    const noms = [principal, ...[...codes].filter(([nom]) => nom !== 'appli/appels.js').map(([, code]) => code)].flatMap(code => elements(code).liste.map(({ nom }) => nom)).filter(nom => /^[\w$]+$/.test(nom));
    assert.deepEqual(noms.filter((nom, index) => noms.indexOf(nom) !== index), []);
    assert.equal([...(await codeAppli()).matchAll(/(?<![\w.])appData = /g)].length, 2, 'la première lecture, puis setAppData');
    assert.equal([...codes.get('appli/etat.js').matchAll(/(?<![\w.])appData = /g)].length, 2);
});

test('appels.js : chaque appel transmis est branché par app.js à une vraie fonction, et sert à une page', () => {
    const appels = [...codes.get('appli/appels.js').matchAll(/^export const (\w+) = \(\.\.\.args\) => fonctions\.(\w+)\(\.\.\.args\);$/gm)];
    const branches = principal.match(/^brancher\(\{ (.+) \}\);$/m)[1].split(', ');
    assert.deepEqual(appels.map(([, nom]) => nom).sort(), [...branches].sort());
    const pages = [...codes].filter(([nom]) => nom.startsWith('pages/')).map(([, code]) => code.match(/^import \{ (.+) \} from '\.\.\/appli\/appels\.js/m)?.[1].split(', ') || []).flat();
    for (const [, nom, transmis] of appels) {
        assert.equal(nom, transmis);
        // Une vraie fonction d'app.js, ou d'une page qu'app.js importe (la carte redemande ainsi le planning, sans boucle).
        const estFonction = code => new RegExp(`^(?:export )?(?:async )?function ${nom}\\(`, 'm').test(code);
        const dePage = [...principal.matchAll(/^import \{ (.+) \} from '\.\/(pages\/\w[\w-]*\.js)/gm)].find(([, noms]) => noms.split(', ').includes(nom));
        assert.ok(estFonction(dePage ? codes.get(dePage[2]) : principal), nom);
        assert.ok(pages.includes(nom), `${nom} ne sert à aucune page`);
    }
});

test('les boutons de chaque page sont dans la liste ACTIONS, une seule fois', async () => {
    const debut = principal.indexOf('const ACTIONS = {');
    const liste = principal.slice(debut, principal.indexOf('\n};', debut));
    for (const [nom, code] of codes) {
        const boutons = code.match(/^export const (\w+_ACTIONS) = \{/m)?.[1];
        if (nom.startsWith('pages/')) assert.ok(boutons && liste.includes(`\n    ...${boutons},\n`), nom);
    }
    const tout = await codeAppli(), i = tout.indexOf('const ACTIONS = {');
    const noms = [...tout.slice(i, tout.indexOf('\n};', i)).matchAll(/^ {4}([\w.]+),?$/gm)].map(([, nom]) => nom);
    assert.ok(noms.includes('saveBudget') && !noms.some(nom => nom.includes('.')), 'les boutons du Budget sont lus par les contrôles');
    assert.deepEqual(noms.filter((nom, index) => noms.indexOf(nom) !== index), []);
});
