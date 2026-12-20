// Règles de la 2e publication (docs/firebase/regles-publication-2.rules) : mêmes tests que firestore.rules, plus M2.
import { readFile } from 'node:fs/promises';
import { after, before, describe, test } from 'node:test';
import { assertFails, assertSucceeds, initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc, Timestamp } from 'firebase/firestore';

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
        const trip = { ownerUid: 'owner-a', tripId: 'legacy', tripTitle: 'Modifié' };
        for (const uid of ['ancien', 'owner-a']) {
            const account = db(uid, `${uid}@example.test`, { email_verified: false });
            await assertSucceeds(getDoc(doc(account, 'userTrips/owner-a')));
            await assertSucceeds(setDoc(doc(account, 'userTrips/owner-a'), trip));
        }
        const newcomer = db('nouveau', 'n@example.test', { email_verified: false });
        await assertSucceeds(setDoc(doc(newcomer, 'userTrips/nouveau'), { ownerUid: 'nouveau', tripId: 'legacy' }));
        await assertSucceeds(setDoc(doc(newcomer, 'userTrips/nouveau/members/nouveau'), { uid: 'nouveau', ownerUid: 'nouveau', role: 'owner' }));
    });
});
