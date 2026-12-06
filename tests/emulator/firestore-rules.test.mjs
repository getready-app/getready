// Règles Firestore (firestore.rules) testées dans l'émulateur, sans toucher au vrai projet.
// Lancer : npm run test:emulator (Java 21 et firebase-tools sont nécessaires, voir AGENTS.md).
//
// Les tests marqués « todo » reproduisent une faille connue de l'audit du 06/12/2026 :
// ils échouent aujourd'hui sans faire échouer la suite, et passeront quand la faille sera corrigée
// (on retirera alors le « todo »).
import { readFile } from 'node:fs/promises';
import { after, before, beforeEach, describe, test } from 'node:test';
import { assertFails, assertSucceeds, initializeTestEnvironment } from '@firebase/rules-unit-testing';
import {
    collection,
    collectionGroup,
    doc,
    getDoc,
    getDocs,
    query,
    serverTimestamp,
    setDoc,
    setLogLevel,
    Timestamp,
    where
} from 'firebase/firestore';

// Projet de démonstration : l'émulateur refuse tout accès à un vrai projet Firebase.
// Les refus attendus sont des réussites de test : on n'affiche pas les avertissements du SDK.
// Pour voir le détail d'évaluation des règles : FIRESTORE_DEBUG=1 npm run test:emulator
setLogLevel(process.env.FIRESTORE_DEBUG ? 'debug' : 'error');

const PROJECT_ID = 'demo-getready-rules';
const rules = await readFile(new URL('../../firestore.rules', import.meta.url), 'utf8');

const OWNER = { uid: 'owner-a', email: 'a@example.test' };
const INVITEE = { uid: 'invitee-b', email: 'b@example.test' };
const STRANGER = { uid: 'stranger-c', email: 'c@example.test' };
const IN_ONE_WEEK = () => Timestamp.fromDate(new Date(Date.now() + 7 * 24 * 60 * 60 * 1000));
const YESTERDAY = () => Timestamp.fromDate(new Date(Date.now() - 24 * 60 * 60 * 1000));

let testEnv;

function dbFor(user) {
    return testEnv.authenticatedContext(user.uid, { email: user.email }).firestore();
}

// Même contenu que l'invitation écrite par createInvite() dans js/firebase-sync.js.
function invite(tripId, overrides = {}) {
    const data = {
        ownerUid: OWNER.uid,
        tripId,
        createdBy: OWNER.uid,
        inviteeEmail: INVITEE.email,
        tripTitle: 'Séjour de test',
        createdAt: Timestamp.now(),
        expiresAt: IN_ONE_WEEK(),
        ...overrides
    };
    if (tripId === undefined) delete data.tripId;
    return data;
}

// Même contenu que l'adhésion écrite par redeemPendingInvite() dans js/firebase-sync.js.
function membership(user, tripId, inviteId) {
    return {
        uid: user.uid,
        ownerUid: OWNER.uid,
        tripId,
        role: 'editor',
        email: user.email,
        inviteId,
        joinedAt: serverTimestamp()
    };
}

async function seed() {
    await testEnv.withSecurityRulesDisabled(async context => {
        const db = context.firestore();
        await setDoc(doc(db, 'userTrips', OWNER.uid), {
            ownerUid: OWNER.uid, tripId: 'legacy', tripTitle: 'Séjour historique', data: { tripTitle: 'Séjour historique' }
        });
        await setDoc(doc(db, 'userTrips', OWNER.uid, 'members', OWNER.uid), {
            uid: OWNER.uid, ownerUid: OWNER.uid, role: 'owner', email: OWNER.email
        });
        for (const tripId of ['trip-1', 'trip-2']) {
            await setDoc(doc(db, 'userTrips', OWNER.uid, 'trips', tripId), {
                ownerUid: OWNER.uid, tripId, tripTitle: tripId, data: { tripTitle: tripId }
            });
            await setDoc(doc(db, 'userTrips', OWNER.uid, 'trips', tripId, 'members', OWNER.uid), {
                uid: OWNER.uid, ownerUid: OWNER.uid, tripId, role: 'owner', email: OWNER.email
            });
        }
        await setDoc(doc(db, 'tripInvites', 'invite-trip-1'), invite('trip-1'));
        await setDoc(doc(db, 'tripInvites', 'invite-legacy'), invite('legacy'));
        // Les invitations créées avant le 17/11/2026 n'avaient pas de champ tripId.
        await setDoc(doc(db, 'tripInvites', 'invite-sans-tripid'), invite(undefined));
        await setDoc(doc(db, 'tripInvites', 'invite-expiree'), invite('legacy', { expiresAt: YESTERDAY() }));
    });
}

before(async () => {
    testEnv = await initializeTestEnvironment({ projectId: PROJECT_ID, firestore: { rules } });
});

after(async () => {
    await testEnv?.cleanup();
});

beforeEach(async () => {
    await testEnv.clearFirestore();
    await seed();
});

describe('séjour historique userTrips/{ownerUid}', () => {
    test('le propriétaire lit et modifie son séjour historique', async () => {
        const db = dbFor(OWNER);
        await assertSucceeds(getDoc(doc(db, 'userTrips', OWNER.uid)));
        await assertSucceeds(setDoc(doc(db, 'userTrips', OWNER.uid), {
            ownerUid: OWNER.uid, tripId: 'legacy', tripTitle: 'Modifié', data: { tripTitle: 'Modifié' }
        }));
    });

    test('une personne extérieure ne peut ni lire ni modifier le séjour historique', async () => {
        const db = dbFor(STRANGER);
        await assertFails(getDoc(doc(db, 'userTrips', OWNER.uid)));
        await assertFails(setDoc(doc(db, 'userTrips', OWNER.uid), {
            ownerUid: OWNER.uid, tripId: 'legacy', data: { tripTitle: 'Piraté' }
        }));
    });

    test('personne ne peut lister tous les séjours', async () => {
        await assertFails(getDocs(collection(dbFor(OWNER), 'userTrips')));
    });

    test('même un membre ne peut pas changer le propriétaire du séjour', async () => {
        const db = dbFor(OWNER);
        await assertFails(setDoc(doc(db, 'userTrips', OWNER.uid), {
            ownerUid: STRANGER.uid, tripId: 'legacy', data: { tripTitle: 'Donné' }
        }));
    });
});

describe('séjours multiples userTrips/{ownerUid}/trips/{tripId}', () => {
    test('le propriétaire crée un séjour dont le tripId correspond au chemin', async () => {
        const db = dbFor(OWNER);
        await assertSucceeds(setDoc(doc(db, 'userTrips', OWNER.uid, 'trips', 'trip-3'), {
            ownerUid: OWNER.uid, tripId: 'trip-3', tripTitle: 'Nouveau', data: { tripTitle: 'Nouveau' }
        }));
        await assertFails(setDoc(doc(db, 'userTrips', OWNER.uid, 'trips', 'trip-4'), {
            ownerUid: OWNER.uid, tripId: 'autre-id', data: { tripTitle: 'Incohérent' }
        }));
    });

    test('une personne extérieure ne peut ni lire ni créer de séjour chez le propriétaire', async () => {
        const db = dbFor(STRANGER);
        await assertFails(getDoc(doc(db, 'userTrips', OWNER.uid, 'trips', 'trip-1')));
        await assertFails(setDoc(doc(db, 'userTrips', OWNER.uid, 'trips', 'trip-9'), {
            ownerUid: OWNER.uid, tripId: 'trip-9', data: {}
        }));
    });
});

describe('invitations', () => {
    test('une invitation au séjour historique permet de le rejoindre puis de le lire', async () => {
        const db = dbFor(INVITEE);
        await assertSucceeds(setDoc(doc(db, 'userTrips', OWNER.uid, 'members', INVITEE.uid), membership(INVITEE, 'legacy', 'invite-legacy')));
        await assertSucceeds(getDoc(doc(db, 'userTrips', OWNER.uid)));
    });

    test('une ancienne invitation sans tripId permet encore de rejoindre le séjour historique', async () => {
        const db = dbFor(INVITEE);
        await assertSucceeds(setDoc(doc(db, 'userTrips', OWNER.uid, 'members', INVITEE.uid), membership(INVITEE, 'legacy', 'invite-sans-tripid')));
    });

    test('une invitation à un séjour permet de rejoindre ce séjour puis de le lire', async () => {
        const db = dbFor(INVITEE);
        await assertSucceeds(setDoc(doc(db, 'userTrips', OWNER.uid, 'trips', 'trip-1', 'members', INVITEE.uid), membership(INVITEE, 'trip-1', 'invite-trip-1')));
        await assertSucceeds(getDoc(doc(db, 'userTrips', OWNER.uid, 'trips', 'trip-1')));
    });

    test('une invitation à un séjour ne permet pas de rejoindre un autre séjour du propriétaire', async () => {
        const db = dbFor(INVITEE);
        await assertFails(setDoc(doc(db, 'userTrips', OWNER.uid, 'trips', 'trip-2', 'members', INVITEE.uid), membership(INVITEE, 'trip-2', 'invite-trip-1')));
        await assertFails(getDoc(doc(db, 'userTrips', OWNER.uid, 'trips', 'trip-2')));
    });

    test('une invitation adressée à une autre adresse e-mail est refusée', async () => {
        const db = dbFor(STRANGER);
        await assertFails(setDoc(doc(db, 'userTrips', OWNER.uid, 'trips', 'trip-1', 'members', STRANGER.uid), membership(STRANGER, 'trip-1', 'invite-trip-1')));
        await assertFails(setDoc(doc(db, 'userTrips', OWNER.uid, 'members', STRANGER.uid), membership(STRANGER, 'legacy', 'invite-legacy')));
    });

    test('une invitation expirée est refusée', async () => {
        const db = dbFor(INVITEE);
        await assertFails(setDoc(doc(db, 'userTrips', OWNER.uid, 'members', INVITEE.uid), membership(INVITEE, 'legacy', 'invite-expiree')));
    });

    test('on ne peut pas se déclarer propriétaire du séjour de quelqu’un d’autre', async () => {
        const db = dbFor(INVITEE);
        await assertFails(setDoc(doc(db, 'userTrips', OWNER.uid, 'members', INVITEE.uid), {
            ...membership(INVITEE, 'legacy', 'invite-legacy'), role: 'owner'
        }));
    });

    test('E6 — une invitation à un séjour n’ouvre pas le séjour historique du propriétaire', {
        todo: 'faille E6 reproduite (audit du 06/12/2026) : à corriger à l’étape 4 du lot 0.5'
    }, async () => {
        const db = dbFor(INVITEE);
        // Invitée seulement au séjour trip-1, la personne tente de s'ajouter au séjour historique.
        await assertFails(setDoc(doc(db, 'userTrips', OWNER.uid, 'members', INVITEE.uid), membership(INVITEE, 'legacy', 'invite-trip-1')));
        // Conséquence de la faille : elle pourrait ensuite lire (et modifier) le séjour historique.
        await assertFails(getDoc(doc(db, 'userTrips', OWNER.uid)));
    });
});

describe('appartenances (requête collectionGroup sur members)', () => {
    test('chacun retrouve ses propres appartenances avec une requête filtrée sur son UID', async () => {
        await testEnv.withSecurityRulesDisabled(async context => {
            await setDoc(doc(context.firestore(), 'userTrips', OWNER.uid, 'trips', 'trip-1', 'members', INVITEE.uid), {
                uid: INVITEE.uid, ownerUid: OWNER.uid, tripId: 'trip-1', role: 'editor', email: INVITEE.email
            });
        });
        const db = dbFor(INVITEE);
        await assertSucceeds(getDocs(query(collectionGroup(db, 'members'), where('uid', '==', INVITEE.uid))));
    });

    test('lire les appartenances d’une autre personne est refusé', async () => {
        const db = dbFor(INVITEE);
        await assertFails(getDocs(query(collectionGroup(db, 'members'), where('uid', '==', OWNER.uid))));
    });
});
