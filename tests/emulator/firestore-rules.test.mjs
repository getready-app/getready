// Règles Firestore testées dans l'émulateur, sans toucher au vrai projet : ici les règles n° 1 (retour en arrière possible) ;
// firestore-rules-2.test.mjs relance ces tests sur firestore.rules.
// Lancer : npm run test:emulator (Java 21 et firebase-tools sont nécessaires, voir AGENTS.md).
//
// Un défaut connu et pas encore corrigé se note avec « expectFailure » et le message prévu : le test compte alors comme
// réussi, et devient rouge dès que le défaut est corrigé ; la correction retire le marqueur dans le même commit (fait
// pour E6 et M12 le 19/12/2026). Les autres tests sont des garde-fous : ils doivent toujours passer.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { after, before, beforeEach, describe, test } from 'node:test';
import { assertFails, assertSucceeds, initializeTestEnvironment } from '@firebase/rules-unit-testing';
import {
    collection,
    collectionGroup,
    deleteDoc,
    doc,
    getDoc,
    getDocs,
    query,
    serverTimestamp,
    setDoc,
    setLogLevel,
    Timestamp,
    where,
    writeBatch
} from 'firebase/firestore';

// Les refus attendus sont des réussites de test : on n'affiche pas les avertissements du SDK.
// Pour voir le détail d'évaluation des règles : FIRESTORE_DEBUG=1 npm run test:emulator
setLogLevel(process.env.FIRESTORE_DEBUG ? 'debug' : 'error');

// Projet fictif. Rien ne sort de la machine : rules-unit-testing ne parle qu'à l'émulateur et s'arrête
// s'il est absent ; les identifiants demo-* ne correspondent à aucun vrai projet. L'émulateur, lui,
// accepte n'importe quel identifiant.
// Un identifiant par fichier : l'émulateur charge les règles par projet, et l'autre fichier de tests
// tourne en même temps avec ses propres règles.
// firestore-rules-2.test.mjs relance ces mêmes tests avec les règles de la 2e publication (M2).
const RULES_FILE = globalThis.getreadyRulesFile ?? 'docs/firebase/regles-publiees-2026-12-20.rules';
const PROJECT_ID = RULES_FILE === 'firestore.rules' ? 'demo-getready-rules-2' : 'demo-getready-rules';
const rules = await readFile(new URL(`../../${RULES_FILE}`, import.meta.url), 'utf8');

const OWNER = { uid: 'owner-a', email: 'a@example.test' };
const INVITEE = { uid: 'invitee-b', email: 'b@example.test' };
const STRANGER = { uid: 'stranger-c', email: 'c@example.test' };
const IN_ONE_WEEK = () => Timestamp.fromDate(new Date(Date.now() + 7 * 24 * 60 * 60 * 1000));
const YESTERDAY = () => Timestamp.fromDate(new Date(Date.now() - 24 * 60 * 60 * 1000));

let testEnv;

function dbFor(user) {
    return testEnv.authenticatedContext(user.uid, { email: user.email, email_verified: user.verified ?? true }).firestore();
}

// Même contenu que l'invitation écrite par createInvite() dans js/firebase-sync.js :
// ownerUid = propriétaire du séjour actif, createdBy = compte connecté.
function invite(tripId, overrides = {}) {
    const data = {
        ownerUid: OWNER.uid,
        tripId,
        createdBy: OWNER.uid,
        inviteeEmail: INVITEE.email,
        tripTitle: 'Séjour de test',
        createdAt: serverTimestamp(),
        expiresAt: IN_ONE_WEEK(),
        ...overrides
    };
    if (tripId === undefined) delete data.tripId;
    return data;
}

// Même contenu que l'adhésion écrite par redeemPendingInvite() dans js/firebase-sync.js.
function membership(user, tripId, inviteId) {
    const data = {
        uid: user.uid,
        ownerUid: OWNER.uid,
        tripId,
        role: 'editor',
        email: user.email,
        inviteId,
        joinedAt: serverTimestamp()
    };
    if (tripId === undefined) delete data.tripId;
    return data;
}

// Adhésion écrite par l'ancienne appli (commit 2ad28e8), encore en cache chez certains : ni tripId ni email.
function oldAppMembership(user, inviteId) {
    return { uid: user.uid, ownerUid: OWNER.uid, role: 'editor', inviteId, joinedAt: serverTimestamp() };
}

// Fiche du propriétaire écrite par uploadLocalData() et createPersonalTrip() (loadMemberships() l'écrit sans tripId).
function ownerMembership(user, tripId) {
    return { uid: user.uid, ownerUid: user.uid, tripId, role: 'owner', email: user.email, joinedAt: serverTimestamp() };
}

// Même contenu que l'enregistrement d'un séjour par enqueueCloudWrite() dans js/firebase-sync.js.
function tripWrite(ownerUid, tripId, tripTitle) {
    return { ownerUid, tripId, tripTitle, data: { tripTitle }, updatedAt: serverTimestamp() };
}

// INVITEE rejoint des séjours du propriétaire par le vrai chemin (règles actives), comme redeemPendingInvite() :
// 'legacy' avec invite-legacy, 'trip-1' avec invite-trip-1.
async function joinAsInvitee(...tripIds) {
    const db = dbFor(INVITEE);
    for (const tripId of tripIds) {
        const memberRef = tripId === 'legacy'
            ? doc(db, 'userTrips', OWNER.uid, 'members', INVITEE.uid)
            : doc(db, 'userTrips', OWNER.uid, 'trips', tripId, 'members', INVITEE.uid);
        await assertSucceeds(setDoc(memberRef, membership(INVITEE, tripId, `invite-${tripId}`)));
    }
    return db;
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
            ownerUid: OWNER.uid, tripId: 'legacy', tripTitle: 'Modifié', data: { tripTitle: 'Modifié' }, updatedAt: serverTimestamp()
        }));
    });

    test('une personne extérieure ne peut ni lire ni modifier le séjour historique', async () => {
        const db = dbFor(STRANGER);
        await assertFails(getDoc(doc(db, 'userTrips', OWNER.uid)));
        await assertFails(setDoc(doc(db, 'userTrips', OWNER.uid), {
            ownerUid: OWNER.uid, tripId: 'legacy', data: { tripTitle: 'Piraté' }, updatedAt: serverTimestamp()
        }));
    });

    test('personne ne peut lister tous les séjours', async () => {
        await assertFails(getDocs(collection(dbFor(OWNER), 'userTrips')));
    });

    test('le propriétaire lui-même ne peut pas changer le champ ownerUid de son séjour historique', async () => {
        const db = dbFor(OWNER);
        await assertFails(setDoc(doc(db, 'userTrips', OWNER.uid), {
            ownerUid: STRANGER.uid, tripId: 'legacy', data: { tripTitle: 'Donné' }, updatedAt: serverTimestamp()
        }));
    });

    test('un membre éditeur ne peut pas changer le propriétaire (ownerUid) du séjour historique', async () => {
        const db = await joinAsInvitee('legacy');
        await assertFails(setDoc(doc(db, 'userTrips', OWNER.uid), tripWrite(STRANGER.uid, 'legacy', 'Donné')));
    });
});

describe('séjours multiples userTrips/{ownerUid}/trips/{tripId}', () => {
    test('le propriétaire crée un séjour dont le tripId correspond au chemin', async () => {
        const db = dbFor(OWNER);
        await assertSucceeds(setDoc(doc(db, 'userTrips', OWNER.uid, 'trips', 'trip-3'), {
            ownerUid: OWNER.uid, tripId: 'trip-3', tripTitle: 'Nouveau', data: { tripTitle: 'Nouveau' }, updatedAt: serverTimestamp()
        }));
        await assertFails(setDoc(doc(db, 'userTrips', OWNER.uid, 'trips', 'trip-4'), {
            ownerUid: OWNER.uid, tripId: 'autre-id', data: { tripTitle: 'Incohérent' }, updatedAt: serverTimestamp()
        }));
    });

    test('une personne extérieure ne peut ni lire ni créer de séjour chez le propriétaire', async () => {
        const db = dbFor(STRANGER);
        await assertFails(getDoc(doc(db, 'userTrips', OWNER.uid, 'trips', 'trip-1')));
        await assertFails(setDoc(doc(db, 'userTrips', OWNER.uid, 'trips', 'trip-9'), {
            ownerUid: OWNER.uid, tripId: 'trip-9', data: {}, updatedAt: serverTimestamp()
        }));
    });

    test('un membre éditeur ne peut changer ni le tripId ni le propriétaire (ownerUid) d’un séjour', async () => {
        const db = await joinAsInvitee('trip-1');
        const tripRef = doc(db, 'userTrips', OWNER.uid, 'trips', 'trip-1');
        await assertFails(setDoc(tripRef, tripWrite(OWNER.uid, 'autre', 'Déplacé')));
        await assertFails(setDoc(tripRef, tripWrite(STRANGER.uid, 'trip-1', 'Donné')));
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
});

// E6 (corrigé le 19/12/2026) : une invitation à n'importe quel séjour du propriétaire ouvrait son séjour historique.
// La règle s'appuie sur le chemin et sur l'invitation : le séjour historique exige une invitation 'legacy' ou sans tripId
// (anciennes invitations). Jamais sur request.resource.data.tripId : l'attaquant écrit ce qu'il veut dans sa fiche (un test
// par forme d'attaque ci-dessous), et l'ancienne appli (2ad28e8) écrit cette fiche sans tripId.
// Ce que la fiche ouvre (lecture et écriture) est montré par un garde-fou à part.
describe('E6 : une invitation à un séjour ne doit pas ouvrir le séjour historique', () => {
    test('E6 — une invitation à un séjour n’ouvre pas le séjour historique du propriétaire (fiche avec tripId « legacy »)', async () => {
        const db = dbFor(INVITEE);
        // Invitée seulement au séjour trip-1, la personne tente de s'ajouter au séjour historique.
        await assertFails(setDoc(doc(db, 'userTrips', OWNER.uid, 'members', INVITEE.uid), membership(INVITEE, 'legacy', 'invite-trip-1')));
    });

    test('E6 — une invitation à un séjour n’ouvre pas le séjour historique du propriétaire (fiche avec tripId « trip-1 »)', async () => {
        const db = dbFor(INVITEE);
        // Même chemin, mais la fiche recopie le tripId de l'invitation : une règle qui comparerait l'invitation
        // au tripId de la fiche laisserait passer cette forme.
        await assertFails(setDoc(doc(db, 'userTrips', OWNER.uid, 'members', INVITEE.uid), membership(INVITEE, 'trip-1', 'invite-trip-1')));
    });

    test('E6 — une invitation à un séjour n’ouvre pas le séjour historique du propriétaire (fiche sans tripId)', async () => {
        const db = dbFor(INVITEE);
        // Fiche sans tripId : l'ancienne appli (2ad28e8) n'en écrit pas non plus quand elle suit un lien vers trip-1.
        await assertFails(setDoc(doc(db, 'userTrips', OWNER.uid, 'members', INVITEE.uid), membership(INVITEE, undefined, 'invite-trip-1')));
    });

    test('une fiche dans userTrips/{owner}/members suffit pour lire et modifier le séjour historique (ce que l’adhésion ouvre)', async () => {
        const db = dbFor(INVITEE);
        await assertFails(getDoc(doc(db, 'userTrips', OWNER.uid)));
        // Fiche créée règles désactivées, comme les adhésions déjà obtenues grâce à E6 en production :
        // corriger les règles ne les effacera pas.
        await testEnv.withSecurityRulesDisabled(async context => {
            await setDoc(doc(context.firestore(), 'userTrips', OWNER.uid, 'members', INVITEE.uid), membership(INVITEE, 'legacy', 'invite-trip-1'));
        });
        await assertSucceeds(getDoc(doc(db, 'userTrips', OWNER.uid)));
        await assertSucceeds(setDoc(doc(db, 'userTrips', OWNER.uid), tripWrite(OWNER.uid, 'legacy', 'Modifié par l’invitée')));
    });

    test('une ancienne invitation sans tripId ne permet pas de rejoindre un séjour de trips/', async () => {
        // Refusé aujourd'hui seulement parce que le champ manque : l'émulateur répond « Property tripId is
        // undefined on object » (L32). Une fusion de hasValidInvite et hasValidTripInvite qui garderait
        // « pas de tripId = accepté » ouvrirait tous les séjours.
        const db = dbFor(INVITEE);
        await assertFails(setDoc(doc(db, 'userTrips', OWNER.uid, 'trips', 'trip-1', 'members', INVITEE.uid), membership(INVITEE, 'trip-1', 'invite-sans-tripid')));
    });

    test('une invitation au séjour historique ne permet pas de rejoindre un séjour de trips/', async () => {
        const db = dbFor(INVITEE);
        await assertFails(setDoc(doc(db, 'userTrips', OWNER.uid, 'trips', 'trip-1', 'members', INVITEE.uid), membership(INVITEE, 'trip-1', 'invite-legacy')));
    });

    // Garde-fous contre une correction fondée sur request.resource.data.tripId : l'ancienne appli n'en écrit pas.
    test('l’ancienne appli (fiche sans tripId ni e-mail) rejoint encore le séjour historique avec une invitation « legacy »', async () => {
        const db = dbFor(INVITEE);
        await assertSucceeds(setDoc(doc(db, 'userTrips', OWNER.uid, 'members', INVITEE.uid), oldAppMembership(INVITEE, 'invite-legacy')));
    });

    test('l’ancienne appli (fiche sans tripId ni e-mail) rejoint encore le séjour historique avec une ancienne invitation sans tripId', async () => {
        const db = dbFor(INVITEE);
        await assertSucceeds(setDoc(doc(db, 'userTrips', OWNER.uid, 'members', INVITEE.uid), oldAppMembership(INVITEE, 'invite-sans-tripid')));
    });

    // N'importe quel compte peut créer une invitation à son nom pour sa propre adresse (L118-126 :
    // isTripMember(request.auth.uid) est toujours vrai). Seules L20 et L31 (l'invitation doit venir du
    // propriétaire du chemin) l'empêchent de s'en servir chez quelqu'un d'autre : à garder si l'étape 4
    // réécrit ou fusionne hasValidInvite et hasValidTripInvite.
    test('une invitation créée par un autre compte, à son nom, n’ouvre pas le séjour historique du propriétaire', async () => {
        const db = dbFor(STRANGER);
        await assertSucceeds(setDoc(doc(db, 'tripInvites', 'invite-pirate'), invite('legacy', {
            ownerUid: STRANGER.uid, createdBy: STRANGER.uid, inviteeEmail: STRANGER.email
        })));
        await assertFails(setDoc(doc(db, 'userTrips', OWNER.uid, 'members', STRANGER.uid), membership(STRANGER, 'legacy', 'invite-pirate')));
    });

    test('une invitation créée par un autre compte, à son nom, n’ouvre pas un séjour de trips/ du propriétaire', async () => {
        const db = dbFor(STRANGER);
        await assertSucceeds(setDoc(doc(db, 'tripInvites', 'invite-pirate'), invite('trip-1', {
            ownerUid: STRANGER.uid, createdBy: STRANGER.uid, inviteeEmail: STRANGER.email
        })));
        await assertFails(setDoc(doc(db, 'userTrips', OWNER.uid, 'trips', 'trip-1', 'members', STRANGER.uid), membership(STRANGER, 'trip-1', 'invite-pirate')));
    });
});

describe('invitations : règles tripInvites', () => {
    test('le propriétaire crée une invitation au séjour historique et à un séjour, avec les champs de createInvite', async () => {
        const db = dbFor(OWNER);
        await assertSucceeds(setDoc(doc(db, 'tripInvites', 'nouvelle-legacy'), invite('legacy', { inviteeEmail: STRANGER.email })));
        await assertSucceeds(setDoc(doc(db, 'tripInvites', 'nouvelle-trip-1'), invite('trip-1', { inviteeEmail: STRANGER.email })));
    });

    test('une invitation dont la date d’expiration est passée est refusée à la création', async () => {
        await assertFails(setDoc(doc(dbFor(OWNER), 'tripInvites', 'nouvelle-expiree'), invite('legacy', {
            inviteeEmail: STRANGER.email, expiresAt: YESTERDAY()
        })));
    });

    test('un membre éditeur ne peut pas créer d’invitation au nom du propriétaire', async () => {
        const db = await joinAsInvitee('trip-1');
        // createInvite() écrit ownerUid = propriétaire du séjour actif et createdBy = compte connecté.
        await assertFails(setDoc(doc(db, 'tripInvites', 'par-un-editeur'), invite('trip-1', {
            createdBy: INVITEE.uid, inviteeEmail: STRANGER.email
        })));
    });

    test('la personne invitée lit son invitation, comme redeemPendingInvite', async () => {
        await assertSucceeds(getDoc(doc(dbFor(INVITEE), 'tripInvites', 'invite-trip-1')));
    });

    test('une autre personne ne lit pas l’invitation, et une invitation expirée n’est plus lisible', async () => {
        await assertFails(getDoc(doc(dbFor(STRANGER), 'tripInvites', 'invite-trip-1')));
        await assertFails(getDoc(doc(dbFor(INVITEE), 'tripInvites', 'invite-expiree')));
    });

    test('personne ne peut lister les invitations, pas même le propriétaire', async () => {
        await assertFails(getDocs(collection(dbFor(OWNER), 'tripInvites')));
    });

    test('le propriétaire supprime une invitation, comme removeTripMember', async () => {
        await assertSucceeds(deleteDoc(doc(dbFor(OWNER), 'tripInvites', 'invite-trip-1')));
    });

    test('la personne invitée ne peut pas supprimer l’invitation', async () => {
        await assertFails(deleteDoc(doc(dbFor(INVITEE), 'tripInvites', 'invite-trip-1')));
    });
});

describe('retrait d’un membre (removeTripMember)', () => {
    test('après le retrait, la personne perd l’accès et ne peut pas revenir avec le même lien', async () => {
        const invitee = await joinAsInvitee('legacy');
        await assertSucceeds(getDoc(doc(invitee, 'userTrips', OWNER.uid)));

        // Même ordre que removeTripMember() : lire la fiche, supprimer l'invitation qu'elle cite, puis la fiche.
        const owner = dbFor(OWNER);
        const memberRef = doc(owner, 'userTrips', OWNER.uid, 'members', INVITEE.uid);
        const member = await assertSucceeds(getDoc(memberRef));
        assert.equal(member.data().inviteId, 'invite-legacy');
        await assertSucceeds(deleteDoc(doc(owner, 'tripInvites', member.data().inviteId)));
        await assertSucceeds(deleteDoc(memberRef));

        // Nouvelle connexion de la personne retirée. Revenir avec un autre lien encore valide relève de E6.
        const removed = dbFor(INVITEE);
        await assertFails(getDoc(doc(removed, 'userTrips', OWNER.uid)));
        await assertFails(setDoc(doc(removed, 'userTrips', OWNER.uid), tripWrite(OWNER.uid, 'legacy', 'Après le retrait')));
        await assertFails(setDoc(doc(removed, 'userTrips', OWNER.uid, 'members', INVITEE.uid), membership(INVITEE, 'legacy', 'invite-legacy')));
    });

    // Le bloc trips/ sera publié pour la première fois à l'étape 4 : sans ce test, une erreur en L101 casserait
    // « Retirer » sur tous les séjours autres que l'historique sans qu'aucun test ne passe au rouge.
    test('après le retrait d’un séjour de trips/, la personne perd l’accès et ne peut pas revenir avec le même lien', async () => {
        await joinAsInvitee('trip-1');
        const owner = dbFor(OWNER);
        const memberRef = doc(owner, 'userTrips', OWNER.uid, 'trips', 'trip-1', 'members', INVITEE.uid);
        const member = await assertSucceeds(getDoc(memberRef));
        await assertSucceeds(deleteDoc(doc(owner, 'tripInvites', member.data().inviteId)));
        await assertSucceeds(deleteDoc(memberRef));

        const removed = dbFor(INVITEE);
        await assertFails(getDoc(doc(removed, 'userTrips', OWNER.uid, 'trips', 'trip-1')));
        await assertFails(setDoc(doc(removed, 'userTrips', OWNER.uid, 'trips', 'trip-1'), tripWrite(OWNER.uid, 'trip-1', 'Après le retrait')));
        await assertFails(setDoc(doc(removed, 'userTrips', OWNER.uid, 'trips', 'trip-1', 'members', INVITEE.uid), membership(INVITEE, 'trip-1', 'invite-trip-1')));
    });

    test('un membre éditeur ne peut supprimer ni la fiche d’un autre membre ni l’invitation', async () => {
        await testEnv.withSecurityRulesDisabled(async context => {
            const db = context.firestore();
            await setDoc(doc(db, 'userTrips', OWNER.uid, 'members', STRANGER.uid), membership(STRANGER, 'legacy', 'invite-de-c'));
            await setDoc(doc(db, 'userTrips', OWNER.uid, 'trips', 'trip-1', 'members', STRANGER.uid), membership(STRANGER, 'trip-1', 'invite-de-c'));
        });
        const db = await joinAsInvitee('legacy', 'trip-1');
        await assertFails(deleteDoc(doc(db, 'userTrips', OWNER.uid, 'members', STRANGER.uid)));
        await assertFails(deleteDoc(doc(db, 'userTrips', OWNER.uid, 'trips', 'trip-1', 'members', STRANGER.uid)));
        await assertFails(deleteDoc(doc(db, 'tripInvites', 'invite-legacy')));
    });

    test('M12 — le propriétaire peut supprimer une invitation déjà absente (sinon le bouton Retirer échoue)', async () => {
        // removeTripMember() supprime l'invitation citée par la fiche avant la fiche elle-même. Si l'invitation
        // n'existe plus (même lien utilisé pour deux séjours grâce à E6, page fermée entre les deux suppressions,
        // nettoyage dans la console), la règle lisait resource.data alors que resource vaut null : refus, et la fiche
        // restait. Supprimer un document absent ne fait rien : la règle l'accepte (corrigé le 19/12/2026).
        await assertSucceeds(deleteDoc(doc(dbFor(OWNER), 'tripInvites', 'inexistante')));
    });

    test('M12 — cette tolérance ne laisse ni supprimer l’invitation d’une autre personne, ni agir sans compte', async () => {
        await assertFails(deleteDoc(doc(dbFor(STRANGER), 'tripInvites', 'invite-trip-1')));
        await assertFails(deleteDoc(doc(testEnv.unauthenticatedContext().firestore(), 'tripInvites', 'inexistante')));
        await assertFails(deleteDoc(doc(testEnv.unauthenticatedContext().firestore(), 'tripInvites', 'invite-trip-1')));
    });
});

// M13 (corrigé à l'étape 2 du lot 0.5, côté code) : uploadLocalData() ne crée la fiche du propriétaire que si elle
// manque, comme loadMemberships. Si elle existe déjà (créée par loadMemberships, createPersonalTrip ou un envoi
// précédent), un setDoc serait une mise à jour, que L59-61 et L95-97 refusent (memberUid != ownerUid) : avant la
// correction, le séjour était bien écrit, mais l'appli affichait le faux message « Firebase refuse l’accès :
// publie firestore.rules… ». La règle n'est pas élargie : ces deux tests figent ce contrat.
describe('fiches des propriétaires (contrat de M13)', () => {
    test('le propriétaire ne peut pas réécrire sa fiche owner existante (setDoc d’un document existant = mise à jour)', async () => {
        const db = dbFor(OWNER);
        await assertFails(setDoc(doc(db, 'userTrips', OWNER.uid, 'members', OWNER.uid), ownerMembership(OWNER, 'legacy')));
        await assertFails(setDoc(doc(db, 'userTrips', OWNER.uid, 'trips', 'trip-1', 'members', OWNER.uid), ownerMembership(OWNER, 'trip-1')));
    });

    test('le propriétaire crée sa fiche owner quand elle est absente', async () => {
        await testEnv.withSecurityRulesDisabled(async context => {
            const db = context.firestore();
            await deleteDoc(doc(db, 'userTrips', OWNER.uid, 'members', OWNER.uid));
            await deleteDoc(doc(db, 'userTrips', OWNER.uid, 'trips', 'trip-1', 'members', OWNER.uid));
        });
        const db = dbFor(OWNER);
        await assertSucceeds(setDoc(doc(db, 'userTrips', OWNER.uid, 'members', OWNER.uid), ownerMembership(OWNER, 'legacy')));
        await assertSucceeds(setDoc(doc(db, 'userTrips', OWNER.uid, 'trips', 'trip-1', 'members', OWNER.uid), ownerMembership(OWNER, 'trip-1')));
    });
});

describe('parcours réels de l’appli', () => {
    test('un nouveau compte crée son séjour historique puis sa fiche owner sans tripId, comme loadMemberships', async () => {
        const db = dbFor(STRANGER);
        await assertSucceeds(setDoc(doc(db, 'userTrips', STRANGER.uid), tripWrite(STRANGER.uid, 'legacy', 'Mon séjour')));
        const absent = await assertSucceeds(getDoc(doc(db, 'userTrips', STRANGER.uid, 'members', STRANGER.uid)));
        assert.equal(absent.exists(), false);
        await assertSucceeds(setDoc(doc(db, 'userTrips', STRANGER.uid, 'members', STRANGER.uid), {
            uid: STRANGER.uid, ownerUid: STRANGER.uid, role: 'owner', email: STRANGER.email, joinedAt: serverTimestamp()
        }));
    });

    test('le propriétaire crée un séjour et sa fiche owner dans un même lot, comme createPersonalTrip', async () => {
        const db = dbFor(OWNER);
        const batch = writeBatch(db);
        batch.set(doc(db, 'userTrips', OWNER.uid, 'trips', 'trip-3'), {
            ownerUid: OWNER.uid,
            tripId: 'trip-3',
            tripTitle: 'Nouveau séjour',
            data: { tripTitle: 'Nouveau séjour' },
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp()
        });
        batch.set(doc(db, 'userTrips', OWNER.uid, 'trips', 'trip-3', 'members', OWNER.uid), ownerMembership(OWNER, 'trip-3'));
        await assertSucceeds(batch.commit());
    });

    test('un membre éditeur enregistre le séjour historique et trip-1, comme enqueueCloudWrite', async () => {
        const db = await joinAsInvitee('legacy', 'trip-1');
        await assertSucceeds(setDoc(doc(db, 'userTrips', OWNER.uid), tripWrite(OWNER.uid, 'legacy', 'Modifié par l’invitée')));
        await assertSucceeds(setDoc(doc(db, 'userTrips', OWNER.uid, 'trips', 'trip-1'), tripWrite(OWNER.uid, 'trip-1', 'Modifié par l’invitée')));
    });

    // La liste des séjours (L71) est la requête refusée aujourd'hui en ligne (E5) : la publication de l'étape 4
    // doit la réparer. La liste des membres (L51, L86) affiche les boutons « Retirer ».
    test('le propriétaire liste ses séjours (loadMemberships) et ses membres (loadTripMembers), pas un membre', async () => {
        const db = dbFor(OWNER);
        await assertSucceeds(getDocs(collection(db, 'userTrips', OWNER.uid, 'trips')));
        await assertSucceeds(getDocs(collection(db, 'userTrips', OWNER.uid, 'members')));
        await assertSucceeds(getDocs(collection(db, 'userTrips', OWNER.uid, 'trips', 'trip-1', 'members')));
        const invitee = await joinAsInvitee('legacy', 'trip-1');
        await assertFails(getDocs(collection(invitee, 'userTrips', OWNER.uid, 'trips')));
        await assertFails(getDocs(collection(invitee, 'userTrips', OWNER.uid, 'members')));
        await assertFails(getDocs(collection(invitee, 'userTrips', OWNER.uid, 'trips', 'trip-1', 'members')));
    });

    test('la personne invitée lit sa fiche encore absente avant d’adhérer, comme redeemPendingInvite', async () => {
        const db = dbFor(INVITEE);
        for (const memberRef of [
            doc(db, 'userTrips', OWNER.uid, 'trips', 'trip-1', 'members', INVITEE.uid),
            doc(db, 'userTrips', OWNER.uid, 'members', INVITEE.uid)
        ]) {
            const absent = await assertSucceeds(getDoc(memberRef));
            assert.equal(absent.exists(), false);
        }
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

// Dernier contrôle avant la publication des règles (guide : docs/PUBLIER-LES-REGLES.md).
describe('visiteur sans compte : rien ne s’ouvre', () => {
    const visitor = () => testEnv.unauthenticatedContext().firestore();

    test('il ne lit aucun séjour, aucun membre et aucune invitation, même avec le bon lien', async () => {
        const db = visitor();
        for (const path of [
            ['userTrips', OWNER.uid], ['userTrips', OWNER.uid, 'members', OWNER.uid],
            ['userTrips', OWNER.uid, 'trips', 'trip-1'], ['userTrips', OWNER.uid, 'trips', 'trip-1', 'members', OWNER.uid],
            ['tripInvites', 'invite-trip-1'], ['tripInvites', 'inexistante'], ['userTrips', 'inexistant']
        ]) await assertFails(getDoc(doc(db, ...path)));
    });

    test('il ne liste rien', async () => {
        const db = visitor();
        for (const path of [['userTrips'], ['tripInvites'], ['userTrips', OWNER.uid, 'trips'], ['userTrips', OWNER.uid, 'members'], ['userTrips', OWNER.uid, 'trips', 'trip-1', 'members']]) {
            await assertFails(getDocs(collection(db, ...path)));
        }
        await assertFails(getDocs(query(collectionGroup(db, 'members'), where('uid', '==', OWNER.uid))));
    });

    test('il n’écrit et ne supprime rien', async () => {
        const db = visitor();
        await assertFails(setDoc(doc(db, 'userTrips', OWNER.uid), tripWrite(OWNER.uid, 'legacy', 'Piraté')));
        await assertFails(setDoc(doc(db, 'userTrips', 'nouveau'), tripWrite('nouveau', 'legacy', 'Piraté')));
        await assertFails(setDoc(doc(db, 'userTrips', OWNER.uid, 'trips', 'trip-1'), tripWrite(OWNER.uid, 'trip-1', 'Piraté')));
        await assertFails(setDoc(doc(db, 'userTrips', OWNER.uid, 'members', INVITEE.uid), membership(INVITEE, 'legacy', 'invite-legacy')));
        await assertFails(setDoc(doc(db, 'tripInvites', 'pirate'), invite('trip-1')));
        for (const path of [['userTrips', OWNER.uid], ['userTrips', OWNER.uid, 'trips', 'trip-1'], ['userTrips', OWNER.uid, 'members', OWNER.uid]]) await assertFails(deleteDoc(doc(db, ...path)));
    });
});
