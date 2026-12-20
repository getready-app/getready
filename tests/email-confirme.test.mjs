// M2 (adresse e-mail confirmée) et M3 (contenu contrôlé) : les règles de la 2e publication, comparées à la 1re.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import vm from 'node:vm';

const lire = chemin => readFile(new URL(`../${chemin}`, import.meta.url), 'utf8');

test('règles en ligne : celles de la 1re publication, plus l’adresse confirmée et le contrôle du contenu et le droit d’effacer ses données, rien d’autre', async () => {
    const premiere = await lire('docs/firebase/regles-publiees-2026-12-20.rules');
    const deuxieme = await lire('firestore.rules');
    assert.match(deuxieme, /^rules_version = '2';/);
    assert.doesNotMatch(premiere, /email_verified/);
    const sansM2 = deuxieme
        .replace(/ {4}\/\/ --- Contenu accepté \(M3\)[\s\S]*?\/\/ --- fin M3 ---\n\n/, '')
        .replace(/^ +&& .* \/\/ M3\n/gm, '')
        .replace(/^ +allow (?:delete|list): .* \/\/ RGPD\n/gm, '')
        .replace(/ {4}\/\/ Adresse e-mail prouvée[\s\S]*?\n {4}\}\n\n/, '')
        .replaceAll('hasVerifiedEmail()', 'signedIn()');
    assert.equal(sansM2, premiere);
    assert.equal(deuxieme.split('hasVerifiedEmail()').length - 1, 4, 'la fonction, les deux invitations et leur lecture');
    assert.equal(deuxieme.match(/ \/\/ M3$/gm).length, 9, 'chaque écriture est contrôlée');
    assert.equal(deuxieme.match(/ \/\/ RGPD$/gm).length, 3, 'effacer sa fiche de membre (deux endroits), lister ses invitations');
});

test('le guide publie firestore.rules, et dit quel fichier remettre en cas de problème', async () => {
    const guide = await lire('docs/PUBLIER-LES-REGLES.md');
    assert.match(guide, /pbcopy < \S+\/firestore\.rules/);
    assert.match(guide, /regles-publiees-2026-12-20\.rules/);
    assert.doesNotMatch(guide, /regles-publication-2/);
});

test('M3 — l’appli et les règles ont les mêmes limites ; un séjour hors limites est expliqué avant l’envoi', async () => {
    const regles = await lire('firestore.rules');
    const sync = await lire('js/firebase-sync.js');
    const debut = sync.indexOf('function findOnlineLimit(');
    const limites = sync.match(/const ONLINE_LIMITS = [^\n]+/)[0];
    const probleme = vm.runInNewContext(`${limites}\n${sync.slice(debut, sync.indexOf('\n}\n', debut) + 3)}; findOnlineLimit`);
    const { title, list, bytes } = vm.runInNewContext(`${limites} ONLINE_LIMITS`);
    assert.ok(regles.includes(`isText(data, 'tripTitle', ${title})`) && regles.includes(`size() <= ${list}`) && bytes < 1048576);

    const liste = taille => Array.from({ length: taille }, () => 0);
    for (const bon of [{}, { tripTitle: 'x'.repeat(title), checklist: liste(list), preferences: {} }, { infos: ['x'.repeat(800000)], budget: null }]) assert.equal(probleme(bon), null);
    assert.match(probleme({ tripTitle: 'x'.repeat(title + 1) }), /nom du séjour est trop long/);
    for (const gros of [{ checklist: liste(list + 1) }, { infos: ['x'.repeat(bytes)] }, { infos: ['é'.repeat(bytes / 3 + 1)] }]) assert.match(probleme(gros), /trop gros/);
});
