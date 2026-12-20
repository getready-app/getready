// Règles de la 2e publication (docs/firebase/regles-publication-2.rules) : mêmes tests que firestore.rules, plus M2, M3 et le droit d'effacer ses données.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { after, before, describe, test } from 'node:test';
import { assertFails, assertSucceeds, initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { collection, deleteDoc, doc, getDoc, getDocs, query, serverTimestamp, setDoc, Timestamp, updateDoc, where } from 'firebase/firestore';
import { creerBaseFictive } from '../../outils/donnees-fictives/donnees.mjs';

const FILE = 'docs/firebase/regles-publication-2.rules';
globalThis.getreadyRulesFile = FILE;
await import('./firestore-rules.test.mjs');

describe('M2 — accepter une invitation demande une adresse confirmée', () => {
    let env;
    const db = (uid, email, claims) => env.authenticatedContext(uid, { email, ...claims }).firestore();
    const member = (uid, tripId, inviteId) => ({ uid, ownerUid: 'owner-a', tripId, role: 'editor', email: 'b@example.test', inviteId, joinedAt: Timestamp.now() });
    before(async () => {
        env = await initializeTestEnvironment({ projectId: 'demo-getready-m2', firestore: { rules: await readFile(new URL(`../../${FILE}`, import.meta.url), 'utf8') } });
        await env.withSecurityRulesDisabled(async context => {
            const admin = context.firestore();
            await setDoc(doc(admin, 'userTrips/owner-a'), { ownerUid: 'owner-a', tripId: 'legacy' });
            await setDoc(doc(admin, 'userTrips/owner-a/trips/trip-1'), { ownerUid: 'owner-a', tripId: 'trip-1' });
            for (const tripId of ['legacy', 'trip-1']) await setDoc(doc(admin, 'tripInvites', `i-${tripId}`), { ownerUid: 'owner-a', tripId, inviteeEmail: 'b@example.test', expiresAt: Timestamp.fromMillis(Date.now() + 86_400_000) });
            await setDoc(doc(admin, 'userTrips/owner-a/members/ancien'), { uid: 'ancien', ownerUid: 'owner-a', role: 'editor' });
        });
    });
    after(() => env?.cleanup());

    const paths = { legacy: uid => `userTrips/owner-a/members/${uid}`, 'trip-1': uid => `userTrips/owner-a/trips/trip-1/members/${uid}` };

    test('compte créé avec l’adresse de l’invité, sans la prouver : ni lecture de l’invitation, ni entrée dans le séjour', async () => {
        for (const claims of [{ email_verified: false }, { email_verified: null }, { email_verified: 'true' }]) {
            const usurper = db('usurpateur', 'b@example.test', claims);
            for (const tripId of ['legacy', 'trip-1']) {
                await assertFails(getDoc(doc(usurper, 'tripInvites', `i-${tripId}`)));
                await assertFails(setDoc(doc(usurper, paths[tripId]('usurpateur')), member('usurpateur', tripId, `i-${tripId}`)));
            }
        }
    });

    test('adresse confirmée : l’invitation s’ouvre ; confirmée mais différente : refusée', async () => {
        const invited = db('invite', 'b@example.test', { email_verified: true });
        const other = db('autre', 'c@example.test', { email_verified: true });
        for (const tripId of ['legacy', 'trip-1']) {
            await assertFails(setDoc(doc(other, paths[tripId]('autre')), member('autre', tripId, `i-${tripId}`)));
            await assertSucceeds(getDoc(doc(invited, 'tripInvites', `i-${tripId}`)));
            await assertSucceeds(setDoc(doc(invited, paths[tripId]('invite')), member('invite', tripId, `i-${tripId}`)));
        }
    });

    test('rien ne change pour les autres : membre déjà entré et organisateur, sans adresse confirmée', async () => {
        const trip = { ownerUid: 'owner-a', tripId: 'legacy', tripTitle: 'Modifié', data: {}, updatedAt: serverTimestamp() };
        for (const uid of ['ancien', 'owner-a']) {
            const account = db(uid, `${uid}@example.test`, { email_verified: false });
            await assertSucceeds(getDoc(doc(account, 'userTrips/owner-a')));
            await assertSucceeds(setDoc(doc(account, 'userTrips/owner-a'), trip));
        }
        const newcomer = db('nouveau', 'n@example.test', { email_verified: false });
        await assertSucceeds(setDoc(doc(newcomer, 'userTrips/nouveau'), { ownerUid: 'nouveau', tripId: 'legacy', data: {}, updatedAt: serverTimestamp() }));
        await assertSucceeds(setDoc(doc(newcomer, 'userTrips/nouveau/members/nouveau'), { uid: 'nouveau', ownerUid: 'nouveau', role: 'owner' }));
    });
});

describe('M3 — le contenu enregistré est contrôlé', () => {
    let env;
    const OWNER = 'owner-m3';
    const TRIP = `userTrips/${OWNER}/trips/trip-1`;
    const account = (uid, email = `${uid}@example.test`) => env.authenticatedContext(uid, { email, email_verified: true }).firestore();
    const trip = (data = {}, extra = {}) => ({ ownerUid: OWNER, tripId: 'trip-1', tripTitle: 'Séjour', data: { tripTitle: 'Séjour', ...data }, updatedAt: serverTimestamp(), ...extra });
    const without = (object, key) => Object.fromEntries(Object.entries(object).filter(([name]) => name !== key));
    const items = count => Array.from({ length: count }, (_, id) => ({ id }));
    before(async () => {
        env = await initializeTestEnvironment({ projectId: 'demo-getready-m3', firestore: { rules: await readFile(new URL(`../../${FILE}`, import.meta.url), 'utf8') } });
        await env.withSecurityRulesDisabled(async context => {
            const admin = context.firestore();
            await setDoc(doc(admin, TRIP), { ownerUid: OWNER, tripId: 'trip-1', tripTitle: 'Séjour', data: { tripTitle: 'Séjour' } });
            await setDoc(doc(admin, `${TRIP}/members/editeur`), { uid: 'editeur', ownerUid: OWNER, tripId: 'trip-1', role: 'editor', email: 'editeur@example.test' });
            await setDoc(doc(admin, 'tripInvites/invitation'), { ownerUid: OWNER, tripId: 'trip-1', inviteeEmail: 'invite@example.test', expiresAt: Timestamp.fromMillis(Date.now() + 86_400_000) });
        });
    });
    after(() => env?.cleanup());

    test('tous les séjours d’essai sont acceptés, créés puis modifiés, comme l’appli les enregistre', async () => {
        const documents = Object.entries(creerBaseFictive(new Date()).documents).filter(([, value]) => value.data);
        assert.ok(documents.length >= 4);
        for (const [path, value] of documents) {
            const owner = account(value.ownerUid);
            const write = () => ({ ownerUid: value.ownerUid, tripId: value.tripId, tripTitle: value.data.tripTitle, data: value.data, updatedAt: serverTimestamp() });
            await assertSucceeds(setDoc(doc(owner, path), { ...write(), createdAt: serverTimestamp() }));
            await assertSucceeds(setDoc(doc(owner, path), write()));
        }
    });

    test('ancien séjour : champs absents, dates vides et champ inconnu restent acceptés', async () => {
        const editor = account('editeur');
        await assertSucceeds(setDoc(doc(editor, TRIP), trip({ tripStart: null, tripEnd: '', champFutur: { a: 1 } })));
        await assertSucceeds(setDoc(doc(editor, TRIP), trip({ checklist: items(2000), tripTitle: 'é'.repeat(500) })));
    });

    test('contenu abîmé, trop gros ou champ en trop : refusé, même pour un membre du séjour', async () => {
        const refused = {
            'données absentes': without(trip(), 'data'),
            'données en texte': trip({}, { data: 'abîmé' }),
            'données en liste': trip({}, { data: [] }),
            'liste remplacée par un texte': trip({ programme: 'abîmé' }),
            'liste remplacée par rien': trip({ budget: null }),
            'texte remplacé par une liste': trip({ tripTitle: ['x'] }),
            'réglages en liste': trip({ preferences: [] }),
            'préparatifs du jour en texte': trip({ checklistsJour: 'x' }),
            'liste trop longue': trip({ checklist: items(2001) }),
            'nom trop long': trip({ tripTitle: 'x'.repeat(501) }),
            'nom du document trop long': trip({}, { tripTitle: 'x'.repeat(501) }),
            'trop de champs': trip(Object.fromEntries(items(41).map(({ id }) => [`c${id}`, 1]))),
            'champ en trop dans le document': trip({}, { admin: true }),
            'fausse date d’enregistrement': trip({}, { updatedAt: Timestamp.fromMillis(Date.now() + 86_400_000) }),
            'date d’enregistrement absente': without(trip(), 'updatedAt'),
            'date de création en texte': trip({}, { createdAt: 'hier' })
        };
        for (const [name, value] of Object.entries(refused)) {
            for (const uid of ['editeur', OWNER]) await assertFails(setDoc(doc(account(uid), TRIP), value)).catch(() => assert.fail(`accepté : ${name} (${uid})`));
            await assertFails(setDoc(doc(account('nouveau'), 'userTrips/nouveau'), { ...value, ownerUid: 'nouveau', tripId: 'legacy' })).catch(() => assert.fail(`création acceptée : ${name}`));
        }
        await assertFails(setDoc(doc(account('nouveau'), 'userTrips/nouveau'), trip({}, { ownerUid: 'nouveau', tripId: 'autre' })));
        await assertFails(updateDoc(doc(account('editeur'), TRIP), { 'data.programme': 'abîmé', updatedAt: serverTimestamp() }));
    });

    test('fiche de membre : la vraie adresse, aucun champ en trop, et plus aucun changement ensuite', async () => {
        const invited = account('invite');
        const path = `${TRIP}/members/invite`;
        const member = { uid: 'invite', ownerUid: OWNER, tripId: 'trip-1', role: 'editor', email: 'invite@example.test', inviteId: 'invitation', joinedAt: serverTimestamp() };
        for (const value of [{ ...member, email: 'quelqu-un@example.test' }, { ...member, email: 12 }, { ...member, admin: true }, { ...member, joinedAt: 'hier' }, without(member, 'tripId')]) {
            await assertFails(setDoc(doc(invited, path), value));
        }
        await assertSucceeds(setDoc(doc(invited, path), { ...member, email: 'Invite@example.test' }));
        await assertFails(updateDoc(doc(account(OWNER), path), { email: 'faux@example.test' }));
        assert.equal((await assertSucceeds(getDocs(collection(account(OWNER), `${TRIP}/members`)))).size, 2);
    });

    test('invitation : vraie forme d’adresse, une semaine au plus, aucun champ en trop', async () => {
        const owner = account(OWNER);
        const invite = { ownerUid: OWNER, tripId: 'trip-1', createdBy: OWNER, inviteeEmail: 'ami@example.test', tripTitle: 'Séjour', createdAt: serverTimestamp(), expiresAt: Timestamp.fromMillis(Date.now() + 7 * 86_400_000) };
        await assertSucceeds(setDoc(doc(owner, 'tripInvites/bonne'), invite));
        const refused = [
            { ...invite, inviteeEmail: 'pas une adresse' }, { ...invite, inviteeEmail: 'Ami@example.test' }, { ...invite, inviteeEmail: `${'a'.repeat(320)}@example.test` },
            { ...invite, tripTitle: 'x'.repeat(501) }, { ...invite, admin: true }, { ...invite, createdAt: Timestamp.fromMillis(0) },
            { ...invite, expiresAt: Timestamp.fromMillis(Date.now() + 365 * 86_400_000) }
        ];
        for (const [index, value] of refused.entries()) await assertFails(setDoc(doc(owner, `tripInvites/refusee-${index}`), value));
    });
});

describe('RGPD — chacun peut effacer ce qui le concerne, et rien d’autre', () => {
    let env;
    const account = uid => env.authenticatedContext(uid, { email: `${uid}@example.test`, email_verified: true }).firestore();
    const ROOTS = ['userTrips/orga', 'userTrips/orga/trips/t1'];
    before(async () => {
        env = await initializeTestEnvironment({ projectId: 'demo-getready-rgpd', firestore: { rules: await readFile(new URL(`../../${FILE}`, import.meta.url), 'utf8') } });
        await env.withSecurityRulesDisabled(async context => {
            const admin = context.firestore();
            for (const root of ROOTS) {
                await setDoc(doc(admin, root), { ownerUid: 'orga', data: {} });
                for (const uid of ['orga', 'membre', 'autre']) await setDoc(doc(admin, `${root}/members/${uid}`), { uid, ownerUid: 'orga', role: uid === 'orga' ? 'owner' : 'editor' });
            }
            for (const [id, ownerUid] of [['a', 'orga'], ['b', 'orga'], ['c', 'membre']]) await setDoc(doc(admin, 'tripInvites', id), { ownerUid, inviteeEmail: 'x@example.test' });
        });
    });
    after(() => env?.cleanup());

    test('quitter : sa propre fiche seulement, puis le séjour n’est plus lisible', async () => {
        for (const root of ROOTS) {
            const member = account('membre');
            for (const uid of ['autre', 'orga']) await assertFails(deleteDoc(doc(member, `${root}/members/${uid}`)));
            await assertFails(deleteDoc(doc(account('inconnu'), `${root}/members/membre`)));
            await assertFails(deleteDoc(doc(env.unauthenticatedContext().firestore(), `${root}/members/membre`)));
            await assertFails(deleteDoc(doc(member, root)));
            await assertSucceeds(getDoc(doc(member, root)));
            await assertSucceeds(deleteDoc(doc(member, `${root}/members/membre`)));
            await assertFails(getDoc(doc(member, root)));
            await assertSucceeds(deleteDoc(doc(account('orga'), `${root}/members/orga`)));
            await assertSucceeds(getDoc(doc(account('orga'), root)));
        }
    });

    test('invitations : chacun liste les siennes, jamais celles des autres', async () => {
        const invites = uid => query(collection(account(uid), 'tripInvites'), where('ownerUid', '==', 'orga'));
        assert.equal((await assertSucceeds(getDocs(invites('orga')))).size, 2);
        await assertFails(getDocs(invites('membre')));
        await assertFails(getDocs(query(collection(account('x'), 'tripInvites'), where('inviteeEmail', '==', 'x@example.test'))));
    });
});
