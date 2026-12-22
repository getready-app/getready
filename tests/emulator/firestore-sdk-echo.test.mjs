// Contrat : comment le vrai SDK Firestore signale une écriture, vérifié dans l'émulateur.
// La simulation de tests/firebase-sync.test.mjs (sans réseau) en imite l'essentiel : hasPendingWrites et
// l'ordre écho → promesse → instantané ; updatedAt n'est pas simulé (l'appli ne le lit pas).
// Si ces tests changent, la simulation doit changer aussi.
// Lancer : npm run test:emulator.
//
// Remarque : le site charge le SDK 13.4.0 depuis vendor/, fabriqué à partir du paquet npm que ces tests utilisent.
// Le principe vérifié ici (écho local puis confirmation ou annulation) est le même depuis le SDK 9.
import assert from 'node:assert/strict';
import { after, before, beforeEach, test } from 'node:test';
import { initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { disableNetwork, doc, onSnapshot, runTransaction, serverTimestamp, setDoc, setLogLevel } from 'firebase/firestore';

// Les refus attendus sont des réussites de test : on n'affiche pas les avertissements du SDK.
// Pour voir le détail d'évaluation des règles : FIRESTORE_DEBUG=1 npm run test:emulator
setLogLevel(process.env.FIRESTORE_DEBUG ? 'debug' : 'error');

// Projet fictif, distinct de celui de firestore-rules.test.mjs : l'émulateur charge les règles par projet,
// et les deux fichiers tournent en même temps avec des règles différentes.
const PROJECT_ID = 'demo-getready-sdk';
const REFUSED_TITLE = 'Refusée par le serveur';
// Règles de test : tout le monde connecté peut lire et écrire, sauf un titre précis que le serveur refuse.
const RULES = `rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /trips/{tripId} {
      allow read: if request.auth != null;
      allow write: if request.auth != null && request.resource.data.data.tripTitle != '${REFUSED_TITLE}';
    }
  }
}`;

let testEnv;

before(async () => {
    testEnv = await initializeTestEnvironment({ projectId: PROJECT_ID, firestore: { rules: RULES } });
});

after(async () => {
    await testEnv?.cleanup();
});

beforeEach(async () => {
    await testEnv.clearFirestore();
    await testEnv.withSecurityRulesDisabled(async context => {
        await setDoc(doc(context.firestore(), 'trips', 'trip-1'), { data: { tripTitle: 'Version du serveur' }, updatedAt: null });
    });
});

// Enregistre chaque instantané reçu, comme le fait l'écouteur de startTripSync() (sans includeMetadataChanges).
function recordSnapshots(ref, options = {}) {
    const events = [];
    const stop = onSnapshot(ref, options, snapshot => {
        events.push({
            type: 'snapshot',
            title: snapshot.data()?.data?.tripTitle,
            hasPendingWrites: snapshot.metadata.hasPendingWrites,
            updatedAtSet: !!snapshot.data()?.updatedAt
        });
    }, error => events.push({ type: 'listen-error', code: error.code }));
    return {
        events,
        stop,
        snapshots: () => events.filter(event => event.type === 'snapshot'),
        async waitFor(predicate, timeoutMs = 10000) {
            const deadline = Date.now() + timeoutMs;
            while (!predicate(this.snapshots())) {
                if (Date.now() > deadline) throw new Error(`Instantané attendu non reçu. Reçus : ${JSON.stringify(events)}`);
                await new Promise(resolve => setTimeout(resolve, 20));
            }
        }
    };
}

// Résumé lisible de la suite d'événements, pour t.diagnostic.
function describeEvents(events) {
    return events.map(event => event.type === 'snapshot'
        ? `instantané(${event.title}, enAttente=${event.hasPendingWrites})`
        : event.type).join(' → ');
}

function tripRef() {
    return doc(testEnv.authenticatedContext('user-a').firestore(), 'trips', 'trip-1');
}

test('écriture acceptée : écho local (hasPendingWrites) puis instantané confirmé par le serveur', async t => {
    const ref = tripRef();
    const recorder = recordSnapshots(ref);
    await recorder.waitFor(snapshots => snapshots.some(s => s.title === 'Version du serveur'));

    await setDoc(ref, { data: { tripTitle: 'Version locale' }, updatedAt: serverTimestamp() })
        .then(() => recorder.events.push({ type: 'write-resolved' }));
    await recorder.waitFor(snapshots => snapshots.some(s => s.title === 'Version locale' && !s.hasPendingWrites));
    recorder.stop();

    const snapshots = recorder.snapshots();
    const echoIndex = snapshots.findIndex(s => s.title === 'Version locale' && s.hasPendingWrites);
    const confirmedIndex = snapshots.findIndex(s => s.title === 'Version locale' && !s.hasPendingWrites);
    assert.ok(echoIndex > 0, `l'écho local arrive avant la réponse du serveur : ${JSON.stringify(snapshots)}`);
    assert.equal(snapshots[echoIndex].updatedAtSet, false, 'dans l’écho local, serverTimestamp() vaut encore null');
    assert.ok(confirmedIndex > echoIndex, 'la confirmation arrive après l’écho');
    assert.equal(snapshots[confirmedIndex].updatedAtSet, true, 'la confirmation porte l’heure du serveur');
    // Ordre promesse / instantané confirmé noté pour information, sans assertion.
    t.diagnostic(`ordre observé : ${describeEvents(recorder.events)}`);
});

test('écriture refusée : écho local, promesse rejetée, puis retour à la version du serveur', async t => {
    const ref = tripRef();
    const recorder = recordSnapshots(ref);
    await recorder.waitFor(snapshots => snapshots.some(s => s.title === 'Version du serveur'));

    const write = setDoc(ref, { data: { tripTitle: REFUSED_TITLE }, updatedAt: serverTimestamp() });
    await assert.rejects(write, error => {
        recorder.events.push({ type: 'write-rejected', code: error.code });
        return error.code === 'permission-denied';
    });
    await recorder.waitFor(snapshots => {
        const echoIndex = snapshots.findIndex(s => s.title === REFUSED_TITLE && s.hasPendingWrites);
        return echoIndex > 0 && snapshots.slice(echoIndex + 1).some(s => s.title === 'Version du serveur' && !s.hasPendingWrites);
    });
    recorder.stop();

    const snapshots = recorder.snapshots();
    const echo = snapshots.find(s => s.title === REFUSED_TITLE);
    assert.equal(echo.hasPendingWrites, true, 'l’écho local de l’écriture refusée a bien été affiché');
    assert.equal(snapshots.at(-1).title, 'Version du serveur', 'le SDK annule l’écho et revient à la version du serveur');
    assert.equal(snapshots.at(-1).hasPendingWrites, false);
    assert.equal(recorder.events.some(event => event.type === 'listen-error'), false, 'l’écouteur ne reçoit aucune erreur : seule la promesse de setDoc échoue');
    t.diagnostic(`ordre observé : ${describeEvents(recorder.events)}`);
});

test('sans changement de données, la confirmation du serveur n’émet aucun instantané (options par défaut)', async () => {
    const ref = tripRef();
    const recorder = recordSnapshots(ref);
    const withMetadata = recordSnapshots(ref, { includeMetadataChanges: true });
    await recorder.waitFor(snapshots => snapshots.some(s => s.title === 'Version du serveur'));
    await withMetadata.waitFor(snapshots => snapshots.some(s => s.title === 'Version du serveur' && !s.hasPendingWrites));

    // Sans serverTimestamp(), la version confirmée est identique à l'écho : seules les métadonnées changent.
    await setDoc(ref, { data: { tripTitle: 'Sans horodatage' }, updatedAt: null });
    await withMetadata.waitFor(snapshots => snapshots.some(s => s.title === 'Sans horodatage' && !s.hasPendingWrites));
    await new Promise(resolve => setTimeout(resolve, 300));
    recorder.stop();
    withMetadata.stop();

    const defaults = recorder.snapshots().filter(s => s.title === 'Sans horodatage');
    assert.deepEqual(defaults.map(s => s.hasPendingWrites), [true],
        'avec les options par défaut, seul l’écho local est reçu : la promesse de setDoc est le seul signal fiable de confirmation');
});

// --- runTransaction : l'enregistrement d'un séjour lit la version du serveur et écrit dans la même opération (C1) ---

const writeVersion = (ref, title, onRead = () => {}) => runTransaction(ref.firestore, async transaction => {
    const current = await transaction.get(ref);
    await onRead(current);
    transaction.set(ref, { data: { tripTitle: title }, updatedAt: serverTimestamp() });
    return current.data()?.data?.tripTitle;
});

test('transaction acceptée : aucun écho local, l’instantané du serveur suffit ; l’ordre avec la promesse n’est pas garanti', async t => {
    const ref = tripRef();
    const recorder = recordSnapshots(ref);
    await recorder.waitFor(snapshots => snapshots.some(s => s.title === 'Version du serveur'));
    const read = await writeVersion(ref, 'Version locale');
    recorder.events.push({ type: 'write-resolved' });
    await recorder.waitFor(snapshots => snapshots.some(s => s.title === 'Version locale'));
    recorder.stop();
    assert.equal(read, 'Version du serveur', 'la version lue vient du serveur');
    assert.deepEqual(recorder.snapshots().filter(s => s.title === 'Version locale').map(s => s.hasPendingWrites), [false]);
    t.diagnostic(`ordre observé : ${describeEvents(recorder.events)}`);
});

test('transaction croisée : si quelqu’un écrit entre la lecture et l’écriture, elle relit la nouvelle version avant d’écrire', async () => {
    const ref = tripRef();
    const other = doc(testEnv.authenticatedContext('user-b').firestore(), 'trips', 'trip-1');
    const reads = [];
    let pending = null;
    await writeVersion(ref, 'Version de A', current => {
        reads.push(current.data().data.tripTitle);
        // L'émulateur verrouille le document pendant une transaction : l'écriture de B est lancée, sans l'attendre.
        if (reads.length === 1) pending = setDoc(other, { data: { tripTitle: 'Version de B' }, updatedAt: serverTimestamp() });
    });
    await pending;
    assert.ok(reads.length >= 1);
    assert.equal(reads[0], 'Version du serveur');
    if (reads.length > 1) assert.equal(reads.at(-1), 'Version de B', 'relue, jamais écrasée à l’aveugle');
});

test('transaction refusée par les règles : promesse rejetée, aucun instantané à annuler', async () => {
    const ref = tripRef();
    const recorder = recordSnapshots(ref);
    await recorder.waitFor(snapshots => snapshots.some(s => s.title === 'Version du serveur'));
    await assert.rejects(writeVersion(ref, REFUSED_TITLE), error => error.code === 'permission-denied');
    await new Promise(resolve => setTimeout(resolve, 200));
    recorder.stop();
    assert.equal(recorder.snapshots().some(s => s.title === REFUSED_TITLE), false);
});

test('disableNetwork ne coupe pas les transactions : le harnais doit simuler la coupure lui-même', async t => {
    const ref = tripRef();
    await disableNetwork(ref.firestore);
    const outcome = await Promise.race([
        writeVersion(ref, 'Pendant la coupure').then(() => 'acceptée', error => error.code),
        new Promise(resolve => setTimeout(() => resolve('en attente'), 4000))
    ]);
    t.diagnostic(`transaction après disableNetwork : ${outcome}`);
    assert.equal(outcome, 'acceptée');
});

