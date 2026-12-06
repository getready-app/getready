// Contrat : comment le vrai SDK Firestore signale une écriture, vérifié dans l'émulateur.
// La simulation de tests/firebase-sync.test.mjs (sans réseau) en imite l'essentiel : hasPendingWrites et
// l'ordre écho → promesse → instantané ; updatedAt n'est pas simulé (l'appli ne le lit pas).
// Si ces tests changent, la simulation doit changer aussi.
// Lancer : npm run test:emulator.
//
// Remarque : le site charge le SDK 10.12.2 depuis gstatic ; ces tests utilisent le paquet npm 13.4.0.
// Le principe vérifié ici (écho local puis confirmation ou annulation) est le même depuis le SDK 9.
import assert from 'node:assert/strict';
import { after, before, beforeEach, test } from 'node:test';
import { initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { doc, onSnapshot, serverTimestamp, setDoc, setLogLevel } from 'firebase/firestore';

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
