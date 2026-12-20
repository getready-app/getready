// M2 : accepter une invitation demande une adresse e-mail confirmée.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const lire = chemin => readFile(new URL(`../${chemin}`, import.meta.url), 'utf8');

test('règles de la 2e publication : celles de firestore.rules, plus l’adresse confirmée, rien d’autre', async () => {
    const premiere = await lire('firestore.rules');
    const deuxieme = await lire('docs/firebase/regles-publication-2.rules');
    assert.match(deuxieme, /^\/\/ NE PAS PUBLIER MAINTENANT/);
    assert.doesNotMatch(premiere, /email_verified/, 'la 1re publication doit marcher avec le site en ligne, qui n’envoie pas d’e-mail');
    const sansM2 = deuxieme
        .replace(/^\/\/ NE PAS PUBLIER[^\n]*\n/, '')
        .replace(/ {4}\/\/ Adresse e-mail prouvée[\s\S]*?\n {4}\}\n\n/, '')
        .replaceAll('hasVerifiedEmail()', 'signedIn()');
    assert.equal(sansM2, premiere);
    assert.equal(deuxieme.split('hasVerifiedEmail()').length - 1, 4, 'la fonction, les deux invitations et leur lecture');
});

test('le guide ne fait publier que firestore.rules, et explique quand publier la suite', async () => {
    const guide = await lire('docs/PUBLIER-LES-REGLES.md');
    for (const commande of guide.matchAll(/pbcopy < (\S+)/g)) assert.doesNotMatch(commande[1], /regles-publication-2/);
    assert.match(guide, /regles-publication-2\.rules/);
});
