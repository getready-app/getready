// M2 (adresse e-mail confirmée) et M3 (contenu contrôlé) : les règles de la 2e publication, comparées à la 1re.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import vm from 'node:vm';

const lire = chemin => readFile(new URL(`../${chemin}`, import.meta.url), 'utf8');

test('règles n° 2 (publiées le 20/12) : celles de la 1re publication, plus l’adresse confirmée et le contrôle du contenu et le droit d’effacer ses données, rien d’autre', async () => {
    const premiere = await lire('docs/firebase/regles-publiees-2026-12-20.rules');
    const deuxieme = await lire('docs/firebase/regles-n2-publiees-2026-12-20.rules');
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

test('règles n° 3 (publiées le 21/12) : celles du n° 2, plus le rôle lecteur, rien d’autre (aucune nouvelle autorisation)', async () => {
    const deuxieme = (await lire('docs/firebase/regles-n2-publiees-2026-12-20.rules')).split('\n');
    const troisieme = (await lire('docs/firebase/regles-n3-publiees-2026-12-21.rules')).split('\n');
    const retirees = deuxieme.filter(ligne => !troisieme.includes(ligne));
    const ajoutees = troisieme.filter(ligne => !deuxieme.includes(ligne));
    // Seules les lignes sur les rôles, l'invitation et le droit de modifier changent.
    for (const ligne of retirees) assert.match(ligne, /role|hasValid(?:Trip)?Invite\(|affectedKeys\(\)\.size\(\) == 0|allow update: if isTripMember\(ownerUid\)|members\/\$\(request\.auth\.uid\)\)\)$|invite\.keys\(\)/, `ligne retirée : ${ligne}`);
    for (const ligne of ajoutees) assert.match(ligne, /^\s*$|^\s*\}$|^\s*\/\/|role|viewer|canEditAsMember|onlyArchiveChanged|archivedBy|affectedKeys|request\.auth\.uid == ownerUid$|allow update: if signedIn\(\)$|\|\| \(exists\(|&& onlyArchiveChanged\(\)\)\)$/, `ligne ajoutée : ${ligne}`);
    // Aucune nouvelle règle « allow », et toujours le même contrôle du contenu.
    const allows = texte => texte.filter(ligne => /^\s*allow /.test(ligne)).length;
    assert.equal(allows(troisieme), allows(deuxieme));
    assert.equal(troisieme.join('\n').match(/ \/\/ M3/g).length, deuxieme.join('\n').match(/ \/\/ M3/g).length);
});

test('règles n° 4 : celles du n° 3, plus le seul bloc du lien de lecture', async () => {
    const troisieme = await lire('docs/firebase/regles-n3-publiees-2026-12-21.rules');
    const quatrieme = await lire('firestore.rules');
    const bloc = /\n\n {4}\/\/ --- Lien de lecture sans compte \(règles n° 4\) ---[\s\S]*?\/\/ --- fin lien de lecture ---/;
    assert.match(quatrieme, bloc);
    assert.equal(quatrieme.replace(bloc, ''), troisieme);
    // Dans le bloc : une seule lecture sans compte (get), jamais de liste.
    const texte = quatrieme.match(bloc)[0];
    assert.equal(texte.match(/allow get:/g).length, 1);
    assert.match(texte, /allow list: if false;/);
    assert.doesNotMatch(texte, /allow (?:create|update|delete): if (?!signedIn\(\))/);
});

test('le guide publie firestore.rules, et dit quel fichier remettre en cas de problème', async () => {
    const guide = await lire('docs/PUBLIER-LES-REGLES.md');
    assert.match(guide, /pbcopy < \S+\/firestore\.rules/);
    assert.match(guide, /pbcopy < \S+\/docs\/firebase\/regles-n3-publiees-2026-12-21\.rules/, 'retour en arrière : les règles en ligne avant (n° 3)');
    assert.match(guide, new RegExp(`il y a \\*\\*${(await lire('firestore.rules')).trimEnd().split('\n').length} lignes\\*\\*`), 'nombre de lignes juste');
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
