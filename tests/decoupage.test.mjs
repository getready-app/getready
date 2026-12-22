// Découpage de l'appli (lot 1b, docs/decisions/0008-decoupage.md) : js/appli/ est la base de js/app.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { codeAppli, elements } from './aides/lire-site.mjs';

const lire = chemin => readFile(new URL(`../${chemin}`, import.meta.url), 'utf8');
const principal = await lire('js/app.js');
const fichiers = (await readdir(new URL('../js/appli/', import.meta.url))).filter(nom => nom.endsWith('.js'));
const codes = new Map(await Promise.all(fichiers.map(async nom => [nom, await lire(`js/appli/${nom}`)])));
const importes = code => [...code.matchAll(/^import .*'([^']+?)(?:\?v=\d+)?';$/gm)].map(([, adresse]) => adresse);

test('la base ne dépend jamais de js/app.js ni de la synchronisation', () => {
    for (const [nom, code] of codes) {
        for (const adresse of importes(code)) assert.doesNotMatch(adresse, /\.\.\/(?:app|firebase-sync)\.js$/, nom);
    }
});

test('aucune boucle : chaque fichier de la base ne se sert que de fichiers plus simples', () => {
    const vus = new Map();
    const visiter = (nom, chemin = []) => {
        assert.ok(!chemin.includes(nom), `boucle : ${[...chemin, nom].join(' → ')}`);
        if (vus.has(nom)) return;
        for (const adresse of importes(codes.get(nom))) if (adresse.startsWith('./')) visiter(adresse.slice(2), [...chemin, nom]);
        vus.set(nom, true);
    };
    fichiers.forEach(nom => visiter(nom));
    assert.equal(vus.size, fichiers.length);
});

test('chaque fichier de la base sert vraiment, commence par une explication, et est gardé hors ligne', async () => {
    const sw = await lire('sw.js');
    const demandes = [...importes(principal).filter(adresse => adresse.startsWith('./appli/')).map(adresse => adresse.slice(8)), ...[...codes.values()].flatMap(importes).filter(adresse => adresse.startsWith('./')).map(adresse => adresse.slice(2))];
    for (const [nom, code] of codes) {
        assert.ok(demandes.includes(nom), `${nom} n’est demandé par personne`);
        assert.match(code, /^\/\/ \S/, nom);
        assert.match(sw, new RegExp(`'\\./js/appli/${nom.replace('.', '\\.')}\\?v=\\d+'`), nom);
    }
});

test('un nom n’existe qu’à un seul endroit, et le séjour affiché ne se remplace que dans etat.js', async () => {
    const noms = [principal, ...codes.values()].flatMap(code => elements(code).liste.map(({ nom }) => nom)).filter(nom => /^[\w$]+$/.test(nom));
    assert.deepEqual(noms.filter((nom, index) => noms.indexOf(nom) !== index), []);
    assert.equal([...(await codeAppli()).matchAll(/(?<![\w.])appData = /g)].length, 2, 'la première lecture, puis setAppData');
    assert.equal([...codes.get('etat.js').matchAll(/(?<![\w.])appData = /g)].length, 2);
});
