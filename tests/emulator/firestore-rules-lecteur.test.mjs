// Règles n° 3 (firestore.rules) : rôle lecteur. Il voit le séjour, n'y enregistre rien (sauf sa marque « rangé »),
// l'invitation fixe le rôle, et seul l'organisateur passe quelqu'un de « Peut modifier » à « Peut seulement voir ».
import { readFile } from 'node:fs/promises';
import { after, before, describe, test } from 'node:test';
import { assertFails, assertSucceeds, initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { deleteDoc, doc, getDoc, serverTimestamp, setDoc, Timestamp, updateDoc } from 'firebase/firestore';

const OWNER = 'orga';
const ROOTS = { legacy: `userTrips/${OWNER}`, 'trip-1': `userTrips/${OWNER}/trips/trip-1` };

describe('Rôle lecteur', () => {
    let env;
    const account = (uid, email = `${uid}@example.test`) => env.authenticatedContext(uid, { email, email_verified: true }).firestore();
    const trip = (tripId, data = {}) => ({ ownerUid: OWNER, tripId, tripTitle: 'Bretagne', data: { tripTitle: 'Bretagne', programme: [], ...data }, updatedAt: serverTimestamp() });
    const member = (uid, tripId, role, inviteId) => ({ uid, ownerUid: OWNER, tripId, role, email: `${uid}@example.test`, inviteId, joinedAt: serverTimestamp() });
    const later = () => Timestamp.fromMillis(Date.now() + 86_400_000);

    before(async () => {
        env = await initializeTestEnvironment({ projectId: 'demo-getready-lecteur', firestore: { rules: await readFile(new URL('../../firestore.rules', import.meta.url), 'utf8') } });
        await env.withSecurityRulesDisabled(async context => {
            const admin = context.firestore();
            for (const [tripId, root] of Object.entries(ROOTS)) {
                await setDoc(doc(admin, root), { ownerUid: OWNER, tripId, tripTitle: 'Bretagne', data: { tripTitle: 'Bretagne', programme: [] }, createdAt: Timestamp.now() });
                await setDoc(doc(admin, `${root}/members/${OWNER}`), { uid: OWNER, ownerUid: OWNER, tripId, role: 'owner' });
                await setDoc(doc(admin, `${root}/members/lecteur`), { uid: 'lecteur', ownerUid: OWNER, tripId, role: 'viewer', email: 'lecteur@example.test' });
                await setDoc(doc(admin, `${root}/members/editeur`), { uid: 'editeur', ownerUid: OWNER, tripId, role: 'editor', email: 'editeur@example.test' });
                await setDoc(doc(admin, `${root}/members/ancien`), { uid: 'ancien', ownerUid: OWNER, tripId }); // fiche sans rôle
                await setDoc(doc(admin, `${root}/members/promu`), { uid: 'promu', ownerUid: OWNER, tripId, role: 'editor', email: 'promu@example.test' });
                for (const role of ['viewer', 'editor', 'none']) {
                    await setDoc(doc(admin, 'tripInvites', `${tripId}-${role}`), {
                        ownerUid: OWNER, tripId, inviteeEmail: `${role}@example.test`, expiresAt: later(), ...(role === 'none' ? {} : { role })
                    });
                }
            }
        });
    });
    after(() => env?.cleanup());

    test('le lecteur voit le séjour, mais ne peut rien y enregistrer', async () => {
        for (const [tripId, root] of Object.entries(ROOTS)) {
            const reader = account('lecteur');
            await assertSucceeds(getDoc(doc(reader, root)));
            await assertFails(setDoc(doc(reader, root), trip(tripId, { programme: [{ id: 1 }] })));
            await assertFails(updateDoc(doc(reader, root), { 'data.programme': [{ id: 1 }], updatedAt: serverTimestamp() }));
            await assertFails(updateDoc(doc(reader, root), { 'data.votes': [{ id: 1 }], updatedAt: serverTimestamp() }));
            await assertFails(updateDoc(doc(reader, root), { 'data.archivedBy': { x: true }, tripTitle: 'Autre nom', updatedAt: serverTimestamp() }));
            await assertFails(updateDoc(doc(reader, root), { 'data.archivedBy': { x: true }, 'data.tripTitle': 'Autre nom', updatedAt: serverTimestamp() }));
            await assertFails(deleteDoc(doc(reader, root)));
        }
    });

    test('le lecteur peut ranger le séjour dans « Mes séjours », et rien d’autre en même temps', async () => {
        for (const root of Object.values(ROOTS)) {
            await assertSucceeds(updateDoc(doc(account('lecteur'), root), { 'data.archivedBy': { cle: true }, updatedAt: serverTimestamp() }));
            await assertSucceeds(updateDoc(doc(account('lecteur'), root), { 'data.archivedBy': {}, updatedAt: serverTimestamp() }));
            await assertFails(updateDoc(doc(account('inconnu'), root), { 'data.archivedBy': { cle: true }, updatedAt: serverTimestamp() }));
        }
    });

    test('rien ne change pour l’organisateur, les éditeurs, et les anciennes fiches sans rôle', async () => {
        for (const [tripId, root] of Object.entries(ROOTS)) {
            for (const uid of [OWNER, 'editeur', 'ancien']) {
                await assertSucceeds(setDoc(doc(account(uid), root), trip(tripId, { programme: [{ id: uid }] })));
                await assertSucceeds(updateDoc(doc(account(uid), root), { 'data.archivedBy': { [uid]: true }, updatedAt: serverTimestamp() }));
            }
        }
    });

    test('l’invitation fixe le rôle : « lecteur » n’ouvre jamais la modification', async () => {
        for (const [tripId, root] of Object.entries(ROOTS)) {
            const viewer = account(`v-${tripId}`, 'viewer@example.test');
            await assertFails(setDoc(doc(viewer, `${root}/members/v-${tripId}`), { ...member(`v-${tripId}`, tripId, 'editor', `${tripId}-viewer`), email: 'viewer@example.test' }));
            await assertFails(setDoc(doc(viewer, `${root}/members/v-${tripId}`), { ...member(`v-${tripId}`, tripId, 'owner', `${tripId}-viewer`), email: 'viewer@example.test' }));
            await assertSucceeds(setDoc(doc(viewer, `${root}/members/v-${tripId}`), { ...member(`v-${tripId}`, tripId, 'viewer', `${tripId}-viewer`), email: 'viewer@example.test' }));
            await assertFails(setDoc(doc(viewer, root), trip(tripId)));
            // Invitation d'éditeur, ou ancienne invitation sans rôle : éditeur seulement.
            for (const kind of ['editor', 'none']) {
                const uid = `${kind}-${tripId}`;
                const invited = account(uid, `${kind}@example.test`);
                await assertFails(setDoc(doc(invited, `${root}/members/${uid}`), { ...member(uid, tripId, 'viewer', `${tripId}-${kind}`), email: `${kind}@example.test` }));
                await assertFails(setDoc(doc(invited, `${root}/members/${uid}`), { ...member(uid, tripId, 'admin', `${tripId}-${kind}`), email: `${kind}@example.test` }));
                await assertSucceeds(setDoc(doc(invited, `${root}/members/${uid}`), { ...member(uid, tripId, 'editor', `${tripId}-${kind}`), email: `${kind}@example.test` }));
                await assertSucceeds(setDoc(doc(invited, root), trip(tripId, { programme: [{ id: uid }] })));
            }
        }
    });

    test('créer une invitation : rôle éditeur ou lecteur seulement, et par l’organisateur', async () => {
        const invite = role => ({ ownerUid: OWNER, tripId: 'trip-1', createdBy: OWNER, inviteeEmail: 'ami@example.test', tripTitle: 'Bretagne', createdAt: serverTimestamp(), expiresAt: Timestamp.fromMillis(Date.now() + 6 * 86_400_000), ...(role ? { role } : {}) });
        await assertSucceeds(setDoc(doc(account(OWNER), 'tripInvites/lecture'), invite('viewer')));
        await assertSucceeds(setDoc(doc(account(OWNER), 'tripInvites/modif'), invite('editor')));
        await assertSucceeds(setDoc(doc(account(OWNER), 'tripInvites/sans-role'), invite(null)));
        for (const role of ['owner', 'admin', 1]) await assertFails(setDoc(doc(account(OWNER), `tripInvites/r-${role}`), invite(role)));
        // Un lecteur (ou un éditeur) n'invite personne dans le séjour de l'organisateur.
        for (const uid of ['lecteur', 'editeur']) {
            await assertFails(setDoc(doc(account(uid), `tripInvites/par-${uid}`), { ...invite('editor'), createdBy: uid }));
        }
    });

    test('changer un rôle : l’organisateur seulement, éditeur ou lecteur, et rien d’autre en même temps', async () => {
        for (const [tripId, root] of Object.entries(ROOTS)) {
            const path = `${root}/members/promu`;
            await assertFails(updateDoc(doc(account('promu'), path), { role: 'viewer' }));
            await assertFails(updateDoc(doc(account('editeur'), path), { role: 'viewer' }));
            await assertFails(updateDoc(doc(account('lecteur'), `${root}/members/lecteur`), { role: 'editor' }));
            await assertFails(updateDoc(doc(account(OWNER), path), { role: 'owner' }));
            await assertFails(updateDoc(doc(account(OWNER), path), { role: 'viewer', email: 'autre@example.test' }));
            await assertFails(updateDoc(doc(account(OWNER), `${root}/members/${OWNER}`), { role: 'viewer' }));
            await assertSucceeds(updateDoc(doc(account(OWNER), path), { role: 'viewer' }));
            await assertFails(setDoc(doc(account('promu'), root), trip(tripId, { programme: [{ id: 'promu' }] })));
            await assertSucceeds(updateDoc(doc(account(OWNER), path), { role: 'editor' }));
            await assertSucceeds(setDoc(doc(account('promu'), root), trip(tripId, { programme: [{ id: 'promu' }] })));
            await assertSucceeds(updateDoc(doc(account(OWNER), `${root}/members/ancien`), { role: 'viewer' }));
            await assertFails(setDoc(doc(account('ancien'), root), trip(tripId)));
        }
    });

    test('le lecteur peut quitter le séjour (RGPD)', async () => {
        for (const root of Object.values(ROOTS)) {
            await assertSucceeds(deleteDoc(doc(account('lecteur'), `${root}/members/lecteur`)));
            await assertFails(getDoc(doc(account('lecteur'), root)));
        }
    });
});
