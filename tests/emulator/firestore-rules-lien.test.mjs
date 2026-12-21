// Règles n° 4 (firestore.rules) : lien de lecture sans compte. Lisible sans compte avec le jeton exact et avant
// l'expiration ; jamais listé ; seulement les parties choisies ; créé et coupé par l'organisateur ; mis à jour par
// l'organisateur ou par qui peut modifier le séjour (jamais par un lecteur).
import { readFile } from 'node:fs/promises';
import { after, before, describe, test } from 'node:test';
import { assertFails, assertSucceeds, initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { collection, deleteDoc, doc, getDoc, getDocs, serverTimestamp, setDoc, Timestamp } from 'firebase/firestore';

const OWNER = 'orga';
const TOKEN = 'a'.repeat(32);
const TOKEN_LEGACY = 'b'.repeat(32);
const EXPIRED = 'c'.repeat(32);
const DAY = 86_400_000;

describe('Lien de lecture sans compte', () => {
    let env;
    const account = uid => env.authenticatedContext(uid, { email: `${uid}@example.test`, email_verified: true }).firestore();
    const anonymous = () => env.unauthenticatedContext().firestore();
    const link = (tripId = 'trip-1', data = {}, extra = {}) => ({
        ownerUid: OWNER, tripId, data: { tripTitle: 'Bretagne', programme: [{ id: 1, ville: 'Saint-Malo' }], budget: [], ...data },
        updatedAt: serverTimestamp(), expiresAt: Timestamp.fromMillis(Date.now() + 30 * DAY), ...extra
    });

    before(async () => {
        env = await initializeTestEnvironment({ projectId: 'demo-getready-lien', firestore: { rules: await readFile(new URL('../../firestore.rules', import.meta.url), 'utf8') } });
        await env.withSecurityRulesDisabled(async context => {
            const admin = context.firestore();
            for (const [root, tripId] of [[`userTrips/${OWNER}`, 'legacy'], [`userTrips/${OWNER}/trips/trip-1`, 'trip-1']]) {
                await setDoc(doc(admin, root), { ownerUid: OWNER, tripId, data: { tripTitle: 'Bretagne' } });
                await setDoc(doc(admin, `${root}/members/editeur`), { uid: 'editeur', ownerUid: OWNER, tripId, role: 'editor' });
                await setDoc(doc(admin, `${root}/members/ancien`), { uid: 'ancien', ownerUid: OWNER, tripId });
                await setDoc(doc(admin, `${root}/members/lecteur`), { uid: 'lecteur', ownerUid: OWNER, tripId, role: 'viewer' });
            }
            await setDoc(doc(admin, `readLinks/${EXPIRED}`), { ownerUid: OWNER, tripId: 'trip-1', data: { tripTitle: 'Vieux' }, expiresAt: Timestamp.fromMillis(Date.now() - DAY) });
        });
    });
    after(() => env?.cleanup());

    test('l’organisateur crée le lien ; personne d’autre', async () => {
        await assertFails(setDoc(doc(account('editeur'), `readLinks/${TOKEN}`), { ...link(), ownerUid: OWNER }));
        await assertFails(setDoc(doc(anonymous(), `readLinks/${TOKEN}`), link()));
        await assertFails(setDoc(doc(account(OWNER), 'readLinks/court'), link()));
        await assertFails(setDoc(doc(account(OWNER), `readLinks/${'A'.repeat(32)}`), link()));
        await assertSucceeds(setDoc(doc(account(OWNER), `readLinks/${TOKEN}`), link()));
        await assertSucceeds(setDoc(doc(account(OWNER), `readLinks/${TOKEN_LEGACY}`), link('legacy')));
    });

    test('sans compte : lisible avec le jeton exact, jamais listé ; expiré : illisible', async () => {
        await assertSucceeds(getDoc(doc(anonymous(), `readLinks/${TOKEN}`)));
        await assertFails(getDocs(collection(anonymous(), 'readLinks')));
        await assertFails(getDocs(collection(account(OWNER), 'readLinks')));
        await assertFails(getDoc(doc(anonymous(), `readLinks/${EXPIRED}`)));
        await assertFails(getDoc(doc(anonymous(), `readLinks/${'d'.repeat(32)}`)));
    });

    test('seulement les parties choisies, une date de fin bornée, aucun champ en trop', async () => {
        const owner = account(OWNER);
        const refused = {
            'réservations du carnet': link('trip-1', { billets: [] }),
            'infos utiles': link('trip-1', { infos: [] }),
            'votes': link('trip-1', { votes: [] }),
            'commentaires': link('trip-1', { commentaires: [] }),
            'documents': link('trip-1', { travelDocuments: [] }),
            'champ en trop': link('trip-1', {}, { createdBy: OWNER }),
            'sans fin': { ...link(), expiresAt: null },
            'fin trop lointaine': link('trip-1', {}, { expiresAt: Timestamp.fromMillis(Date.now() + 900 * DAY) }),
            'fin déjà passée': link('trip-1', {}, { expiresAt: Timestamp.fromMillis(Date.now() - DAY) }),
            'fausse date d’enregistrement': link('trip-1', {}, { updatedAt: Timestamp.fromMillis(0) }),
            'liste remplacée par un texte': link('trip-1', { programme: 'abîmé' })
        };
        for (const [name, value] of Object.entries(refused)) {
            await assertFails(setDoc(doc(owner, `readLinks/${TOKEN}`), value)).catch(() => { throw new Error(`accepté : ${name}`); });
        }
    });

    test('mise à jour : l’organisateur et qui peut modifier ; jamais un lecteur, ni un inconnu, ni un autre séjour', async () => {
        for (const [token, tripId] of [[TOKEN, 'trip-1'], [TOKEN_LEGACY, 'legacy']]) {
            for (const uid of [OWNER, 'editeur', 'ancien']) await assertSucceeds(setDoc(doc(account(uid), `readLinks/${token}`), link(tripId, { tripTitle: uid })));
            for (const uid of ['lecteur', 'inconnu']) await assertFails(setDoc(doc(account(uid), `readLinks/${token}`), link(tripId)));
            await assertFails(setDoc(doc(account('editeur'), `readLinks/${token}`), link(tripId === 'legacy' ? 'trip-1' : 'legacy')));
            await assertFails(setDoc(doc(account('editeur'), `readLinks/${token}`), { ...link(tripId), ownerUid: 'editeur' }));
        }
    });

    test('couper le lien : l’organisateur seulement ; ensuite, plus rien à lire', async () => {
        for (const uid of ['editeur', 'lecteur']) await assertFails(deleteDoc(doc(account(uid), `readLinks/${TOKEN}`)));
        await assertFails(deleteDoc(doc(anonymous(), `readLinks/${TOKEN}`)));
        await assertSucceeds(deleteDoc(doc(account(OWNER), `readLinks/${TOKEN}`)));
        await assertFails(getDoc(doc(anonymous(), `readLinks/${TOKEN}`)));
        // Une mise à jour ne recrée pas un lien coupé (l'éditeur n'a pas le droit de créer).
        await assertFails(setDoc(doc(account('editeur'), `readLinks/${TOKEN}`), link()));
    });
});
