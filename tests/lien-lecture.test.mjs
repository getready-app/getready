// Lien de lecture sans compte (js/lien-lecture.js, règles n° 4) : ce que la copie garde, sa fin, le jeton, et le branchement.
import assert from 'node:assert/strict';
import { readFile } from './aides/lire-site.mjs';
import test from 'node:test';
import { isLinkToken, LINK_PARTS, linkCopy, linkExpiry, linkUrl, newLinkToken } from '../js/lien-lecture.js';

const lire = name => readFile(new URL(`../${name}`, import.meta.url), 'utf8');
const sejour = {
    tripTitle: 'Bretagne', tripStart: '2027-01-20', tripEnd: '2027-01-26', tripType: 'Road trip', tripGroup: 'Amis', budgetCurrency: 'EUR',
    budgetPeople: ['Léa', 'Yanis'], budgetLimits: { total: 900 }, budget: [{ id: 1, montant: 20 }],
    programme: [{ id: 1, ville: 'Saint-Malo', hotel: 'Chambre d’hôtes', activites: [{ id: 2, texte: 'Remparts' }] }],
    vols: [{ id: 3, num1: 'ZZ1234', dep: 'CDG', arr: 'RNS', pnr: 'ABC123', seats: '12A, 12B', depTime: '08:00' }],
    transports: [{ id: 4, depStation: 'Rennes', arrStation: 'Saint-Malo', seat: 'Voiture 3', notes: 'Code de retrait XY12' }],
    checklist: [{ id: 5, texte: 'Crème solaire' }], checklistsJour: { 1: [{ id: 6, texte: 'Marée' }] },
    preferences: { background: 'mer', autreReglage: true },
    billets: [{ id: 7, reference: 'REF-9' }], infos: [{ id: 8, titre: 'Wi-Fi', texte: 'code secret' }], travelDocuments: [{ id: 9 }],
    souvenirs: [{ id: 10 }], votes: [{ id: 11 }], voteBallots: [{ id: 12 }], commentaires: [{ id: 13 }], envies: [{ id: 14 }],
    archivedBy: { cle: true }, lienLecture: { id: 'a'.repeat(32) }, pays: ['FR']
};

test('copie : seulement les parties choisies par Mohamed, rien d’autre', () => {
    const copy = linkCopy(sejour);
    assert.deepEqual(Object.keys(copy).sort(), [...LINK_PARTS].sort());
    for (const never of ['billets', 'infos', 'travelDocuments', 'souvenirs', 'votes', 'voteBallots', 'commentaires', 'envies', 'archivedBy', 'lienLecture', 'pays']) {
        assert.ok(!(never in copy), never);
    }
    assert.deepEqual(copy.programme, sejour.programme);
    assert.deepEqual(copy.budget, sejour.budget);
    assert.deepEqual(copy.checklistsJour, sejour.checklistsJour);
});

test('vols et trajets : horaires et lieux, sans PNR, places ni notes ; réglages : le fond seulement', () => {
    const copy = linkCopy(sejour);
    assert.deepEqual(copy.vols, [{ id: 3, num1: 'ZZ1234', dep: 'CDG', arr: 'RNS', depTime: '08:00' }]);
    assert.deepEqual(copy.transports, [{ id: 4, depStation: 'Rennes', arrStation: 'Saint-Malo' }]);
    assert.deepEqual(copy.preferences, { background: 'mer' });
    assert.ok(!('preferences' in linkCopy({ preferences: { autre: 1 } })));
    // La copie est indépendante du séjour.
    copy.programme[0].ville = 'Autre';
    assert.equal(sejour.programme[0].ville, 'Saint-Malo');
});

test('fin du lien : 30 jours après la fin du séjour ; sans date, 90 jours ; toujours dans la limite des règles', () => {
    const now = new Date('2027-01-01T10:00:00Z');
    assert.equal(linkExpiry('2027-01-26', now).toISOString(), '2027-02-25T23:59:59.000Z');
    assert.equal(linkExpiry('', now).toISOString(), '2027-04-01T10:00:00.000Z');
    assert.equal(linkExpiry('pas une date', now).toISOString(), '2027-04-01T10:00:00.000Z');
    // Séjour déjà fini depuis longtemps : un jour au moins (les règles refusent une fin passée).
    assert.equal(linkExpiry('2020-01-01', now).toISOString(), '2027-01-02T10:00:00.000Z');
    // Séjour très lointain : 790 jours au plus (les règles refusent au-delà de 800).
    assert.ok(linkExpiry('2035-01-01', now).getTime() <= now.getTime() + 790 * 86_400_000);
});

test('jeton : 32 caractères hexadécimaux, tirés au hasard ; adresse sans rien d’autre que le jeton', () => {
    const first = newLinkToken();
    assert.ok(isLinkToken(first));
    assert.notEqual(first, newLinkToken());
    for (const bad of ['', 'a'.repeat(31), 'A'.repeat(32), 'g'.repeat(32), `${'a'.repeat(32)}x`, null]) assert.ok(!isLinkToken(bad));
    assert.equal(linkUrl('https://getready-app.github.io/getready/?demo=japon&invite=x#carte', 'b'.repeat(32)), `https://getready-app.github.io/getready/?lien=${'b'.repeat(32)}`);
});

test('mêmes parties dans l’appli et dans les règles', async () => {
    const rules = await lire('firestore.rules');
    const listed = rules.match(/link\.data\.keys\(\)\.hasOnly\(\[([\s\S]*?)\]\)/)[1].match(/'(\w+)'/g).map(name => name.slice(1, -1));
    assert.deepEqual(listed.sort(), [...LINK_PARTS].sort());
});

test('branché : copie après chaque enregistrement (jamais recréée), suppression avec le séjour, page sans compte', async () => {
    const [sync, app, html, worker, privacy] = await Promise.all(['js/firebase-sync.js', 'js/app.js', 'index.html', 'sw.js', 'confidentialite.html'].map(lire));
    assert.match(sync, /function adoptWrittenVersion\(context, outcome, sentJson\) \{\n {4}lastKnownServerJson\.set\(context\.key, outcome\.json\);\n {4}try \{ refreshReadLink\(context, JSON\.parse\(outcome\.json\)\); \}/);
    assert.match(sync, /const current = await transaction\.get\(ref\);\n {16}if \(!current\.exists\(\)\) return;/);
    assert.match(sync, /\.\.\.\(link \? \[readLinkRef\(link\.id\)\] : \[\]\),\n {8}tripDocumentRef\(user\.uid, tripId\)/);
    // Le lien d'un autre séjour (sauvegarde réimportée) n'est jamais mis à jour.
    assert.match(sync, /link\.ownerUid === context\?\.ownerUid && \(link\.tripId \|\| LEGACY_TRIP_ID\) === context\?\.tripId/);
    assert.match(sync, /if \(readLinkTokenOf\(href\)\) return true;/);
    assert.match(app, /if \(typeof READ_LINK_VIEW !== 'undefined' && READ_LINK_VIEW\) return; \/\/ lecture par lien : rien n'est gardé ni envoyé/);
    assert.match(app, /const savedTripData = READ_LINK_VIEW \? null :/);
    assert.match(app, /import '\.\/lien-lecture\.js\?v=\d+'; \/\/ avant firebase-sync\.js/);
    assert.match(html, /<section class="read-link-state" id="read-link-state" role="status" hidden>/);
    assert.match(worker, /'\.\/js\/lien-lecture\.js\?v=\d+'/);
    assert.match(privacy, /lien de lecture/);
});
