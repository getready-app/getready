// Synchronisation de bout en bout : le VRAI js/firebase-sync.js + le VRAI SDK Firestore + l'émulateur.
// Seul le navigateur est simulé (voir tests/emulator/aides/harnais-sync.mjs). Lancer : npm run test:emulator.
//
// Ces tests vérifient dans les conditions réelles ce que tests/firebase-sync.test.mjs vérifie avec un faux SDK :
// les corrections de C2, M11 et M13 (commit 56441ea), puis C1, encore ouvert (« échec attendu », étape 3 du lot 0.5).
// Chaque test a son propre compte : ses documents ne croisent pas ceux des autres tests.
// Pour suivre chaque étape : E2E_TRACE=1 npm run test:emulator
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { after, before, describe, test } from 'node:test';
import { initializeTestEnvironment } from '@firebase/rules-unit-testing';
import * as firestore from 'firebase/firestore';
import {
    clone,
    createDevice,
    createEmptyTripData,
    nameVersion,
    readServerDoc,
    realisticTrip,
    seedOwnTrip,
    signInAndSync,
    waitForQuiet,
    waitUntil
} from './aides/harnais-sync.mjs';

// Les refus attendus sont des réussites de test : on n'affiche pas les avertissements du SDK.
firestore.setLogLevel(process.env.FIRESTORE_DEBUG ? 'debug' : 'error');

// Projets fictifs propres à ce fichier : l'émulateur charge les règles par projet, et les autres fichiers de
// tests/emulator tournent en même temps avec leurs propres règles.
const PROJECT_ID = 'demo-getready-e2e';
const REAL_RULES_PROJECT_ID = 'demo-getready-e2e-regles';
const REFUSED_TITLE = 'Refusée par le serveur';
// Règles de test (pas firestore.rules) : tout compte connecté lit et écrit les séjours et leurs membres, sauf une
// version du séjour dont data.tripTitle vaut REFUSED_TITLE, que le serveur refuse (permission-denied).
const TEST_RULES = `rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /userTrips/{document=**} {
      allow read, delete: if request.auth != null;
      allow create, update: if request.auth != null
        && request.resource.data.get('data', {}).get('tripTitle', '') != '${REFUSED_TITLE}';
    }
    // Requête collectionGroup('members') de loadMemberships().
    match /{chemin=**}/members/{memberUid} {
      allow read: if request.auth != null;
    }
  }
}`;

// Versions du séjour utilisées par les scénarios (nommées dans les déroulés).
const INITIAL = nameVersion(realisticTrip(), 'version initiale');
const HOTEL = { id: 17802, nom: 'Hôtel à Alfama', amount: 320, currency: 'EUR', eur: 320, categorie: 'Hébergement', payeurs: ['Éléa'], methode: '', paid: false };
const FROM_LAPTOP = nameVersion({ ...clone(INITIAL), budget: [...INITIAL.budget, HOTEL] }, 'version de l’ordinateur (+ hôtel)');

let testEnv;
// Règles n° 1 (retour en arrière possible) et règles en ligne (firestore.rules) : l'appli doit marcher avec les deux.
const RULES_FILES = ['docs/firebase/regles-publiees-2026-12-20.rules', 'firestore.rules'];
const realRulesEnvs = {};
const devices = [];

before(async () => {
    testEnv = await initializeTestEnvironment({ projectId: PROJECT_ID, firestore: { rules: TEST_RULES } });
    for (const [index, file] of RULES_FILES.entries()) {
        const rules = await readFile(new URL(`../../${file}`, import.meta.url), 'utf8');
        realRulesEnvs[file] = await initializeTestEnvironment({ projectId: `${REAL_RULES_PROJECT_ID}-${index + 1}`, firestore: { rules } });
        await realRulesEnvs[file].clearFirestore();
    }
    await testEnv.clearFirestore();
});

after(async () => {
    for (const device of devices) await device.signOut().catch(() => {});
    await testEnv?.cleanup();
    for (const env of Object.values(realRulesEnvs)) await env.cleanup();
});

function account(uid) {
    return { uid, email: `${uid}@example.test` };
}

async function newDevice(env, name, user, appData, origin, storage = [], tripName = null) {
    const device = await createDevice(env, { name, user, appData, origin, storage, tripName });
    devices.push(device);
    return device;
}

// Un compte, son séjour historique en ligne (INITIAL, avec la fiche owner) et un ou plusieurs appareils déjà
// synchronisés dessus (première connexion : les données locales sont identiques à celles du serveur).
async function setUp(uid, deviceNames = ['téléphone']) {
    const user = account(uid);
    await seedOwnTrip(testEnv, user, INITIAL);
    const origin = Date.now();
    const created = [];
    for (const name of deviceNames) {
        const device = await newDevice(testEnv, name, user, INITIAL, origin);
        await signInAndSync(device);
        assert.equal(device.lastMessage(), 'Séjour à jour.', `${name} : départ sur la version du serveur`);
        created.push(device);
    }
    return { user, devices: created };
}

// Déroulé observé (une ligne par appareil), affiché dans le rapport de node:test.
function report(t, list, marks = []) {
    list.forEach((device, index) => t.diagnostic(device.summary(marks[index])));
}

const isFromServer = (snapshot, data) => !snapshot.hasPendingWrites && JSON.stringify(snapshot.data) === JSON.stringify(data);

// Les tests d'un même groupe tournent en parallèle : chacun a son compte, ses appareils et ses documents, et toutes les
// attentes portent sur ses propres appareils.
describe('règles de test : une version précise est refusée par le serveur', { concurrency: true }, () => {
    test('bout en bout — écriture acceptée : le serveur la reçoit, le brouillon est réglé, l’appli annonce « synchronisé »', async t => {
        const { user, devices: [phone] } = await setUp('e2e-acceptee');
        const mark = phone.mark();
        const edit = nameVersion({
            ...clone(INITIAL),
            tripTitle: 'Week-end à Lisbonne et Sintra',
            checklist: [...INITIAL.checklist, { id: 2, categorie: 'À GLISSER DANS LE SAC', texte: 'Adaptateur', checked: false }]
        }, 'saisie acceptée');

        phone.edit(edit);
        await waitUntil('écriture acceptée puis confirmée par un instantané du serveur', () =>
            phone.tripWrites()[0]?.outcome === 'acceptée' && phone.snapshotsSince(mark).some(s => isFromServer(s, edit)), { devices: [phone] });
        await waitForQuiet([phone]);
        report(t, [phone], [mark]);

        const server = await readServerDoc(testEnv, 'userTrips', user.uid);
        assert.deepEqual(server.data, edit, 'le document du serveur porte la modification, à l’identique');
        assert.equal(server.tripTitle, edit.tripTitle);
        assert.equal(server.ownerUid, user.uid);
        assert.ok(server.updatedAt?.toMillis() > 0, 'updatedAt reçoit l’heure du serveur');

        const journal = phone.journal();
        assert.equal(journal.disposition, 'synced', 'le brouillon (getready_pending_cloud_save_*) est réglé');
        assert.deepEqual(journal.data, edit);
        assert.equal(phone.lastState(), 'success', 'dernier état : synchronisé');
        const states = phone.statesSince(mark);
        assert.ok(states.includes('saving'), `envoi annoncé (états : ${states.join(', ')})`);
        assert.equal(states.includes('error'), false, `aucune erreur (états : ${states.join(', ')})`);
        assert.equal(states.includes('pending'), false, `aucun choix de versions (états : ${states.join(', ')})`);
        assert.ok(phone.states.some(s => s.message === 'Toutes les modifications sont synchronisées.'), 'la réponse du serveur a réglé le brouillon');

        // C2 : une transaction n'a pas d'écho local, seule la réponse du serveur règle le brouillon.
        assert.equal(phone.snapshotsSince(mark).some(s => s.hasPendingWrites), false);

        const state = phone.state();
        assert.equal(state.pendingCloudSaves.size, 0, 'plus aucun brouillon en mémoire');
        assert.equal(state.pendingCloudData, null);
        assert.equal(state.syncReady, true);
        assert.equal(state.lastKnownServerJson?.get(phone.contextKey), state.stableJson?.(state.pendingCloudSaves.get(phone.contextKey)?.data ?? phone.window.appData), 'la version connue du serveur est celle affichée');
        assert.deepEqual(phone.window.appData, edit, 'la modification reste affichée');
        assert.equal(phone.writes.length, 1, 'un seul envoi : le séjour (la fiche owner existe déjà)');
        assert.equal(phone.choiceVisible(), false);
        assert.deepEqual(phone.consoleErrors, []);
    });

    test('C2 de bout en bout — écriture refusée : la modification reste sur l’appareil et en attente, l’erreur reste affichée, sans faux « Deux versions… » ni second envoi', async t => {
        const { user, devices: [phone] } = await setUp('e2e-refusee');
        const mark = phone.mark();
        const edit = nameVersion({ ...clone(INITIAL), tripTitle: REFUSED_TITLE, infos: [{ id: 1, titre: 'À ne pas perdre', desc: 'Code de la boîte à clés : 1234' }] }, 'saisie refusée');

        phone.edit(edit);
        await waitUntil('refus du serveur', () => phone.tripWrites()[0]?.outcome === 'permission-denied', { devices: [phone] });
        // Plus de trois fois le délai de 350 ms : un renvoi automatique aurait le temps de partir.
        await waitForQuiet([phone], { quietMs: 1200 });
        report(t, [phone], [mark]);

        assert.deepEqual(phone.window.appData, edit, 'la modification refusée reste affichée');
        assert.deepEqual(JSON.parse(phone.storage.get('voyage_data')), edit, 'voyage_data n’est pas écrasé');
        assert.deepEqual(phone.localTripCopy(), edit, 'la copie locale du séjour (getready_local_trip_data_*) n’est pas écrasée');
        const journal = phone.journal();
        assert.equal(journal.disposition, 'pending', 'le brouillon reste à synchroniser, même après un rechargement');
        assert.deepEqual(journal.data, edit);

        const states = phone.statesSince(mark);
        assert.ok(states.includes('error'), `le refus est signalé (états : ${states.join(', ')})`);
        assert.equal(phone.lastState(), 'error', 'l’erreur reste affichée après le retour du SDK à la version du serveur');
        assert.equal(phone.lastMessage(), 'Tes modifications ont été refusées en ligne. Elles sont gardées sur cet appareil.');
        assert.equal(states.includes('pending'), false, `aucun faux choix « Deux versions… » (états : ${states.join(', ')})`);
        assert.equal(phone.state().pendingCloudData, null, 'aucune version distante proposée');
        assert.equal(phone.choiceVisible(), false);

        assert.equal(phone.snapshotsSince(mark).length, 0, 'transaction refusée : ni écho, ni retour en arrière à l’écran');

        const server = await readServerDoc(testEnv, 'userTrips', user.uid);
        assert.deepEqual(server.data, INITIAL, 'le document du serveur est inchangé');
        assert.deepEqual(phone.tripWrites().map(write => write.outcome), ['permission-denied'], 'un seul envoi : la modification refusée n’est pas renvoyée');
        assert.deepEqual(phone.consoleErrors, [{ message: 'Erreur de synchronisation Firebase :', code: 'permission-denied' }]);
        const state = phone.state();
        assert.deepEqual(state.pendingCloudSaves.get(phone.contextKey)?.data, edit, 'le brouillon reste en mémoire');
        assert.notEqual(state.lastKnownServerJson?.get(phone.contextKey), state.stableJson?.(edit), 'la version refusée ne passe pas pour celle du serveur');
    });

    test('C1 de bout en bout — même titre changé des deux côtés, dont un hors ligne : le vrai conflit est proposé, rien n’est écrasé', async t => {
        const { user, devices: [phone, laptop] } = await setUp('e2e-conflit', ['téléphone', 'ordinateur']);
        const marks = [phone.mark(), laptop.mark()];
        const refused = nameVersion({ ...clone(INITIAL), tripTitle: 'Titre du téléphone' }, 'saisie du téléphone');
        const fromLaptop = nameVersion({ ...clone(FROM_LAPTOP), tripTitle: 'Titre de l’ordinateur' }, 'version de l’ordinateur (titre + hôtel)');

        await phone.goOffline();
        phone.edit(refused);
        await waitUntil('téléphone : modification en attente du réseau', () => phone.lastState() === 'offline', { devices: [phone] });
        // Pendant ce temps, l'ordinateur enregistre une autre version.
        laptop.edit(fromLaptop);
        await waitUntil('version de l’ordinateur acceptée', () => laptop.journal()?.disposition === 'synced', { devices: [laptop] });

        await phone.goOnline();
        await waitUntil('conflit proposé sur le téléphone', () => phone.state().pendingCloudData !== null, { devices: [phone, laptop] });
        await waitForQuiet([phone, laptop]);
        report(t, [phone, laptop], marks);

        const server = await readServerDoc(testEnv, 'userTrips', user.uid);
        assert.deepEqual(server.data, fromLaptop, 'la version de l’ordinateur reste sur le serveur');
        assert.deepEqual(phone.tripWrites(), [], 'le téléphone n’a rien écrit');
        assert.equal(phone.lastState(), 'pending', 'le vrai conflit est proposé');
        assert.equal(phone.lastMessage(), 'Deux versions du séjour : choisis celle à garder.');
        assert.equal(phone.choiceVisible(), true, 'le choix des versions est affiché');
        assert.deepEqual(phone.state().pendingCloudData.data, fromLaptop, 'la version proposée est celle de l’ordinateur');
        assert.equal(phone.state().syncReady, false, 'plus aucun envoi automatique tant que le choix n’est pas fait');
        assert.deepEqual(phone.window.appData, refused, 'la modification du téléphone reste affichée');
        assert.equal(phone.journal().disposition, 'pending');
        assert.deepEqual(phone.journal().data, refused);

        // Le téléphone choisit « Prendre la version en ligne » : il prend la version de l'ordinateur, sans écrire.
        const choice = phone.mark();
        phone.app.loadRemoteData();
        assert.deepEqual(phone.window.appData, fromLaptop, 'la version du cloud est affichée');
        assert.equal(phone.journal().disposition, 'remote-selected', 'le brouillon écarté est marqué comme tel');
        assert.equal(phone.lastMessage(), 'Version en ligne chargée sur cet appareil.');
        assert.equal(phone.state().syncReady, true);

        // Ensuite, une nouvelle modification de l'ordinateur arrive sur le téléphone sans faux conflit (M11).
        const second = nameVersion({ ...clone(fromLaptop), tripEnd: '2027-04-20' }, 'nouvelle version de l’ordinateur');
        laptop.edit(second);
        await waitUntil('nouvelle version de l’ordinateur appliquée sur le téléphone', () =>
            JSON.stringify(phone.window.appData) === JSON.stringify(second), { devices: [phone, laptop] });
        await waitForQuiet([phone, laptop]);
        assert.equal(phone.statesSince(choice).includes('pending'), false, 'aucun faux conflit après le choix du cloud');
        assert.equal(phone.lastState(), 'success');
        assert.equal(phone.tripWrites().length, 0, 'le téléphone n’a toujours rien écrit');
        assert.deepEqual((await readServerDoc(testEnv, 'userTrips', user.uid)).data, second);
    });

    // Garde-fou n° 1 (aucune perte de données) : la page est rechargée après un refus. Le brouillon refusé est repris ;
    // l'appli propose le choix des versions, sans rien envoyer ni rien perdre : c'est la sortie quand le serveur refuse.
    test('C2 de bout en bout — après un refus, la page est rechargée : la modification refusée n’est pas perdue, rien n’est envoyé, le choix est proposé', async t => {
        const { user, devices: [phone] } = await setUp('e2e-refus-rechargement');
        const edit = nameVersion({ ...clone(INITIAL), tripTitle: REFUSED_TITLE, tripGroup: 'Famille' }, 'saisie refusée, avant rechargement');
        phone.edit(edit);
        await waitUntil('refus du serveur', () => phone.tripWrites()[0]?.outcome === 'permission-denied' && phone.lastState() === 'error', { devices: [phone] });
        await waitForQuiet([phone]);
        await phone.signOut();

        const reloaded = await newDevice(testEnv, 'téléphone rechargé', user, edit, Date.now(), [...phone.storage]);
        const mark = reloaded.mark();
        await reloaded.signIn();
        await waitUntil('premier instantané traité', () => reloaded.snapshotsSince(mark).some(s => !s.hasPendingWrites) && reloaded.lastState() !== 'loading', { devices: [reloaded] });
        await waitForQuiet([reloaded]);
        report(t, [reloaded], [mark]);

        assert.deepEqual(reloaded.window.appData, edit, 'la modification refusée est toujours affichée');
        assert.equal(reloaded.journal().disposition, 'pending', 'et toujours à synchroniser');
        assert.deepEqual(reloaded.journal().data, edit);
        assert.equal(reloaded.writes.length, 0, 'rien n’est renvoyé automatiquement');
        assert.deepEqual((await readServerDoc(testEnv, 'userTrips', user.uid)).data, INITIAL, 'le serveur est inchangé');
        assert.equal(reloaded.lastState(), 'pending');
        assert.equal(reloaded.lastMessage(), 'Deux versions du séjour : choisis celle à garder.');
        assert.deepEqual(reloaded.state().pendingCloudData?.data, INITIAL, 'la version du serveur est proposée à côté');
        assert.equal(reloaded.choiceVisible(), true);
    });

    // Au retour du réseau, le navigateur envoie l'événement « online » (retryPendingSaveOnReconnect) pendant que l'envoi
    // fait hors ligne attend encore la réponse du serveur : il ne doit pas être relancé une seconde fois.
    test('C2 de bout en bout — refus au retour du réseau : un seul envoi malgré l’événement « online », l’erreur reste affichée', async t => {
        const { user, devices: [phone] } = await setUp('e2e-refus-hors-ligne');
        const mark = phone.mark();
        const refused = nameVersion({ ...clone(INITIAL), tripTitle: REFUSED_TITLE, tripEnd: '2027-04-21' }, 'saisie hors ligne, refusée');

        await phone.goOffline();
        phone.edit(refused);
        await waitUntil('modification en attente du réseau', () => phone.lastState() === 'offline', { devices: [phone] });
        await phone.goOnline();
        await waitUntil('refus du serveur', () => phone.tripWrites()[0]?.outcome === 'permission-denied', { devices: [phone] });
        await waitForQuiet([phone], { quietMs: 1200 });
        report(t, [phone], [mark]);

        assert.deepEqual(phone.tripWrites().map(write => write.outcome), ['permission-denied'], 'un seul envoi, même si le retour du réseau et le nouvel essai automatique se croisent');
        assert.equal(phone.lastState(), 'error', 'l’erreur reste affichée');
        assert.equal(phone.lastMessage(), 'Tes modifications ont été refusées en ligne. Elles sont gardées sur cet appareil.');
        const states = phone.statesSince(mark);
        assert.equal(states.includes('pending'), false, `aucun faux choix « Deux versions… » (états : ${states.join(', ')})`);
        assert.equal(phone.state().pendingCloudData, null);
        assert.deepEqual(phone.window.appData, refused, 'la modification reste affichée');
        assert.equal(phone.journal().disposition, 'pending');
        assert.deepEqual(phone.journal().data, refused);
        assert.deepEqual((await readServerDoc(testEnv, 'userTrips', user.uid)).data, INITIAL, 'le serveur est inchangé');
    });

    // Décision du responsable du projet : un refus s'affiche même si une saisie plus récente attend déjà son tour.
    // Cette saisie part ensuite normalement (elle ne contient plus ce que le serveur refusait).
    test('C2 de bout en bout — refus d’une saisie alors qu’une saisie plus récente attend : le refus est signalé, puis la saisie récente passe', async t => {
        const { user, devices: [phone] } = await setUp('e2e-refus-puis-saisie');
        const mark = phone.mark();
        const refused = nameVersion({ ...clone(INITIAL), tripTitle: REFUSED_TITLE, tripType: 'Week-end' }, 'saisie 1, refusée');
        const corrected = nameVersion({ ...clone(refused), tripTitle: 'Week-end à Lisbonne (titre corrigé)' }, 'saisie 2, titre corrigé');

        const release = phone.holdReplies();
        phone.edit(refused);
        await waitUntil('saisie 1 partie, réponse en route', () => phone.tripWrites().length === 1, { devices: [phone] });
        phone.edit(corrected);
        const online = phone.mark();
        release();
        await waitUntil('saisie 2 confirmée par le serveur', () =>
            phone.journal()?.disposition === 'synced' && phone.snapshotsSince(mark).some(s => isFromServer(s, corrected)), { devices: [phone] });
        await waitForQuiet([phone]);
        report(t, [phone], [mark]);

        const states = phone.statesSince(online);
        assert.ok(states.includes('error'), `le refus de la saisie 1 est signalé (états : ${states.join(', ')})`);
        assert.ok(states.lastIndexOf('success') > states.indexOf('error'), `puis la saisie 2 est synchronisée (états : ${states.join(', ')})`);
        assert.equal(states.includes('pending'), false, `aucun faux choix « Deux versions… » (états : ${states.join(', ')})`);
        assert.deepEqual(phone.tripWrites().map(write => [write.data.tripTitle, write.outcome]),
            [[REFUSED_TITLE, 'permission-denied'], [corrected.tripTitle, 'acceptée']], 'la saisie 1 une fois (refusée), puis la saisie 2 une fois');
        assert.deepEqual((await readServerDoc(testEnv, 'userTrips', user.uid)).data, corrected);
        assert.deepEqual(phone.journal().data, corrected);
        assert.equal(phone.lastState(), 'success');
        assert.deepEqual(phone.window.appData, corrected);
        assert.equal(phone.state().pendingCloudData, null);
        assert.deepEqual(phone.consoleErrors, [{ message: 'Erreur de synchronisation Firebase :', code: 'permission-denied' }]);
    });

    // M11 : deux saisies de suite. Hors ligne : seule la dernière part au retour du réseau. Réseau lent : la saisie 1 est
    // enregistrée et son instantané arrive avant la réponse, pendant que la saisie 2 attend.
    const FIRST_INPUT = nameVersion({ ...clone(INITIAL), tripTitle: 'Week-end à Lisbonne (saisie 1)' }, 'saisie 1');
    const SECOND_INPUT = nameVersion({
        ...clone(FIRST_INPUT),
        tripTitle: 'Week-end à Lisbonne (saisie 2)',
        checklist: [...INITIAL.checklist, { id: 2, categorie: 'PAPIERS & RÉSERVATIONS', texte: 'Réserver le palais de Pena', checked: false }]
    }, 'saisie 2');

    async function twoInputsScenario(t, uid, { slowNetwork }) {
        const { user, devices: [phone] } = await setUp(uid);
        const mark = phone.mark();

        const release = slowNetwork ? phone.holdReplies() : await phone.goOffline();
        phone.edit(FIRST_INPUT);
        if (slowNetwork) await waitUntil('saisie 1 enregistrée, réponse en route', () => phone.tripWrites().length === 1, { devices: [phone] });
        else await waitUntil('saisie 1 en attente du réseau', () => phone.lastState() === 'offline', { devices: [phone] });
        assert.equal(phone.journal().disposition, 'pending', 'rien n’est réglé sans la réponse du serveur');

        phone.edit(SECOND_INPUT);
        if (slowNetwork) {
            await waitUntil('instantané de la saisie 1 reçu avant sa réponse', () => phone.snapshotsSince(mark).some(s => isFromServer(s, FIRST_INPUT)), { devices: [phone] });
            await waitUntil('la saisie 2 attend dans la file, derrière la saisie 1', () =>
                phone.state().pendingCloudSaves.get(phone.contextKey)?.sending === true, { devices: [phone] });
            assert.equal(phone.tripWrites().length, 1);
            release();
        } else await phone.goOnline();
        await waitUntil('saisie 2 confirmée par le serveur', () =>
            phone.journal()?.disposition === 'synced' && phone.snapshotsSince(mark).some(s => isFromServer(s, SECOND_INPUT)), { devices: [phone] });
        await waitForQuiet([phone]);
        report(t, [phone], [mark]);

        if (slowNetwork) {
            const { journal, syncReady, conflict } = phone.snapshotsSince(mark).find(s => isFromServer(s, FIRST_INPUT)).after;
            assert.deepEqual({ journal, syncReady, conflict }, { journal: 'pending', syncReady: true, conflict: false },
                'cette confirmation est reconnue comme la nôtre : pas de conflit, la saisie 2 reste à envoyer');
        }

        const states = phone.statesSince(mark);
        assert.equal(states.includes('pending'), false, `aucun faux choix « Deux versions… », même bref (états : ${states.join(', ')})`);
        assert.equal(states.includes('error'), false, `aucune erreur (états : ${states.join(', ')})`);
        assert.equal(phone.choiceVisible(), false);
        const server = await readServerDoc(testEnv, 'userTrips', user.uid);
        assert.deepEqual(server.data, SECOND_INPUT, 'le serveur a la saisie 2');
        assert.deepEqual(phone.tripWrites().map(write => [write.data.tripTitle, write.outcome]),
            [...(slowNetwork ? [[FIRST_INPUT.tripTitle, 'acceptée']] : []), [SECOND_INPUT.tripTitle, 'acceptée']], 'aucun envoi en double');
        assert.equal(phone.journal().disposition, 'synced');
        assert.deepEqual(phone.journal().data, SECOND_INPUT);
        assert.equal(phone.lastState(), 'success', 'état final : synchronisé');
        const state = phone.state();
        assert.equal(state.syncReady, true);
        assert.equal(state.pendingCloudData, null);
        assert.equal(state.pendingCloudSaves.size, 0);
        assert.equal(state.lastKnownServerJson?.get(phone.contextKey), state.stableJson?.(state.pendingCloudSaves.get(phone.contextKey)?.data ?? phone.window.appData), 'la version connue du serveur est celle affichée');
        assert.deepEqual(phone.window.appData, SECOND_INPUT, 'la saisie la plus récente reste affichée');
        assert.deepEqual(phone.consoleErrors, []);
    }

    test('M11 de bout en bout — hors ligne, saisie 1 puis saisie 2 : une seule version part au retour du réseau, aucun faux conflit', async t => {
        await twoInputsScenario(t, 'e2e-hors-ligne-1', { slowNetwork: false });
    });

    test('M11 de bout en bout — réseau lent, la saisie 2 attend derrière la saisie 1 : aucun faux conflit', async t => {
        await twoInputsScenario(t, 'e2e-hors-ligne-2', { slowNetwork: true });
    });

    // M11 : la page est rechargée alors que le brouillon d'une modification déjà enregistrée par le serveur est resté
    // « pending » (onglet fermé avant la réponse). Au rechargement, il est repris puis réglé par le premier instantané ;
    // ensuite, la modification de l'autre appareil s'applique sans faux conflit (pas de repli sur l'ancienne copie).
    test('M11 de bout en bout — rechargement avec un brouillon déjà enregistré : réglé au premier instantané, puis l’autre appareil se synchronise sans faux conflit', async t => {
        const { user, devices: [phone, laptop] } = await setUp('e2e-rechargement', ['téléphone', 'ordinateur']);
        const draft = nameVersion({ ...clone(INITIAL), tripStart: '2027-04-15' }, 'brouillon du téléphone');
        phone.edit(draft);
        const storageAtClose = [...phone.storage];
        assert.equal(JSON.parse(phone.storage.get(phone.journalKey)).disposition, 'pending', 'onglet fermé : le brouillon est encore « pending »');
        await waitUntil('le serveur a pourtant reçu la modification', () => phone.tripWrites()[0]?.outcome === 'acceptée', { devices: [phone] });
        await phone.signOut();

        const reloaded = await newDevice(testEnv, 'téléphone rechargé', user, draft, Date.now(), storageAtClose);
        const marks = [reloaded.mark(), laptop.mark()];
        await signInAndSync(reloaded);
        assert.equal(reloaded.journal().disposition, 'synced', 'le brouillon repris est réglé : le serveur a déjà cette version');
        assert.equal(reloaded.state().pendingCloudSaves.size, 0);
        assert.deepEqual(reloaded.window.appData, draft);

        const fromLaptop = nameVersion({ ...clone(draft), budget: [...draft.budget, HOTEL] }, 'version de l’ordinateur après le brouillon');
        laptop.edit(fromLaptop);
        await waitUntil('modification de l’ordinateur appliquée sur le téléphone rechargé', () =>
            JSON.stringify(reloaded.window.appData) === JSON.stringify(fromLaptop), { devices: [reloaded, laptop] });
        await waitForQuiet([reloaded, laptop]);
        report(t, [reloaded, laptop], marks);

        const states = reloaded.statesSince(marks[0]);
        assert.equal(states.includes('pending'), false, `aucun faux choix « Deux versions… » (états : ${states.join(', ')})`);
        assert.equal(reloaded.lastMessage(), 'Séjour synchronisé · les changements des autres membres sont à jour.');
        assert.equal(reloaded.state().pendingCloudData, null);
        assert.equal(reloaded.state().syncReady, true);
        assert.equal(reloaded.writes.length, 0, 'le téléphone rechargé n’a rien renvoyé');
        assert.deepEqual((await readServerDoc(testEnv, 'userTrips', user.uid)).data, fromLaptop);
    });

    // C1 : deux appareils du même compte. Le téléphone, hors ligne, modifie le séjour ; l'ordinateur ajoute une dépense.
    // Avant le 19/12/2026, le retour du réseau réécrivait tout le document : la dépense de l'ordinateur disparaissait, sans
    // message, des deux côtés.
    test('C1 de bout en bout — l’envoi d’un appareil revenu en ligne n’efface pas la modification de l’autre', async t => {
        const { user, devices: [phone, laptop] } = await setUp('e2e-c1', ['téléphone', 'ordinateur']);
        const marks = [phone.mark(), laptop.mark()];
        const swimsuit = { id: 2, categorie: 'À GLISSER DANS LE SAC', texte: 'Maillot de bain', checked: false };
        const fromPhone = nameVersion({ ...clone(INITIAL), checklist: [...INITIAL.checklist, swimsuit] }, 'version du téléphone (+ maillot)');

        await phone.goOffline();
        phone.edit(fromPhone);
        await waitUntil('envoi du téléphone commencé hors ligne', () => phone.statesSince(marks[0]).includes('saving'), { devices: [phone] });
        laptop.edit(FROM_LAPTOP);
        await waitUntil('dépense de l’ordinateur enregistrée', () => laptop.journal()?.disposition === 'synced', { devices: [laptop] });
        assert.deepEqual((await readServerDoc(testEnv, 'userTrips', user.uid)).data, FROM_LAPTOP, 'la dépense est sur le serveur avant le retour du téléphone');

        await phone.goOnline();
        await waitForQuiet([phone, laptop], { quietMs: 1200 });
        report(t, [phone, laptop], marks);

        const server = (await readServerDoc(testEnv, 'userTrips', user.uid)).data;
        assert.ok(server.budget.some(expense => expense.id === HOTEL.id),
            'C1 : la dépense ajoutée sur l’ordinateur a été effacée du serveur par l’envoi du téléphone revenu en ligne, sans aucun avertissement');
        // Deux choses différentes : les deux sont réunies, partout, sans question.
        assert.ok(server.checklist.some(item => item.texte === swimsuit.texte), 'la modification du téléphone est là aussi');
        for (const device of [phone, laptop]) {
            assert.deepEqual(device.window.appData, server, `${device.name} affiche la version réunie`);
            assert.equal(device.statesSince(marks[0]).includes('pending'), false, 'aucune question');
        }
        assert.deepEqual([phone.journal().disposition, phone.state().pendingCloudSaves.size], ['synced', 0]);
    });

    test('T37 de bout en bout — page rechargée avant l’envoi : la modification part sans question ; sans rien en attente, la version d’un autre s’affiche', async t => {
        const { user, devices: [phone, laptop] } = await setUp('e2e-t37', ['téléphone', 'ordinateur']);
        const edit = nameVersion({ ...clone(INITIAL), tripGroup: 'Famille' }, 'saisie avant rechargement');
        phone.edit(edit);
        await phone.signOut();
        const reloaded = await newDevice(testEnv, 'téléphone rechargé', user, edit, Date.now(), [...phone.storage]);
        await reloaded.signIn();
        await waitUntil('saisie enregistrée', () => reloaded.journal()?.disposition === 'synced' && reloaded.tripWrites()[0]?.outcome === 'acceptée', { devices: [reloaded] });
        await waitForQuiet([reloaded, laptop]);
        assert.deepEqual((await readServerDoc(testEnv, 'userTrips', user.uid)).data, edit);
        assert.equal(reloaded.states.some(entry => entry.state === 'pending'), false);

        await reloaded.signOut();
        const fromLaptop = nameVersion({ ...clone(edit), budget: [...edit.budget, HOTEL] }, 'ordinateur, téléphone fermé');
        laptop.edit(fromLaptop);
        await waitUntil('ordinateur synchronisé', () => laptop.journal()?.disposition === 'synced' && laptop.tripWrites().length === 1, { devices: [laptop] });
        const reopened = await newDevice(testEnv, 'téléphone rouvert', user, edit, Date.now(), [...reloaded.storage]);
        await reopened.signIn();
        await waitUntil('version de l’ordinateur affichée', () => JSON.stringify(reopened.window.appData) === JSON.stringify(fromLaptop), { devices: [reopened] });
        await waitForQuiet([reopened]);
        report(t, [reloaded, reopened]);
        assert.equal(reopened.states.some(entry => entry.state === 'pending'), false, 'aucune question');
        assert.deepEqual(reopened.writes, []);
    });
});

for (const rulesFile of RULES_FILES) {
    const realEnv = () => realRulesEnvs[rulesFile];

    test(`« Mes séjours » — archiver et dupliquer un séjour fermé (${rulesFile})`, async () => {
        const [owner, guest, stranger] = ['archive-organise', 'archive-invitee', 'archive-inconnue'].map(account);
        const path = ['userTrips', owner.uid, 'trips', 'partage'];
        for (const user of [owner, guest, stranger]) await seedOwnTrip(realEnv(), user, INITIAL);
        await realEnv().withSecurityRulesDisabled(async context => {
            const db = context.firestore();
            await firestore.setDoc(firestore.doc(db, ...path), { ownerUid: owner.uid, tripId: 'partage', tripTitle: INITIAL.tripTitle, data: INITIAL, updatedAt: firestore.serverTimestamp() });
            for (const [user, role] of [[owner, 'owner'], [guest, 'editor']]) {
                await firestore.setDoc(firestore.doc(db, ...path, 'members', user.uid), { uid: user.uid, ownerUid: owner.uid, tripId: 'partage', role, email: user.email, joinedAt: firestore.serverTimestamp() });
            }
        });
        const trips = {};
        for (const user of [owner, guest, stranger]) {
            const device = await newDevice(realEnv(), user.uid, user, INITIAL, Date.now());
            await signInAndSync(device);
            trips[user.uid] = device.window.getReadyTrips;
        }
        const saved = async () => { const { archivedBy = {}, ...data } = (await readServerDoc(realEnv(), ...path)).data; return { marks: Object.keys(archivedBy).sort(), data }; };
        const keys = [owner, guest].map(user => trips[user.uid].archiveKey());

        // Les deux en même temps : chacun sa marque, et rien d'autre ne bouge.
        assert.deepEqual(await Promise.all([owner, guest].map(user => trips[user.uid].setArchived(owner.uid, 'partage', true))), ['', '']);
        assert.deepEqual(await saved(), { marks: [...keys].sort(), data: INITIAL });
        assert.ok(keys.every(key => !key.includes('archive-')), 'empreinte, pas l’identifiant du compte');
        assert.equal(await trips[guest.uid].setArchived(owner.uid, 'partage', false), '');
        assert.deepEqual((await saved()).marks, [keys[0]]);
        // Une personne qui n'est pas membre : refus du serveur, rien n'est écrit.
        assert.match(await trips[stranger.uid].setArchived(owner.uid, 'partage', true), /Rien n’a changé/);
        assert.match(await trips[stranger.uid].duplicate(owner.uid, 'partage', data => data, null), /Impossible de lire/);
        assert.match(await trips[owner.uid].setArchived(owner.uid, 'disparu', true), /n’existe plus/);
        assert.equal(await readServerDoc(realEnv(), 'userTrips', owner.uid, 'trips', 'disparu'), null, 'un séjour supprimé ne réapparaît pas');

        // La copie va dans l'espace de la personne invitée ; l'original ne change pas.
        const before = await readServerDoc(realEnv(), ...path);
        assert.equal(await trips[guest.uid].duplicate(owner.uid, 'partage', data => ({ ...createEmptyTripData(), tripTitle: `Copie de ${data.tripTitle}` }), null), '');
        assert.deepEqual(await readServerDoc(realEnv(), ...path), before);
        await realEnv().withSecurityRulesDisabled(async context => {
            const copies = await firestore.getDocs(firestore.collection(context.firestore(), 'userTrips', guest.uid, 'trips'));
            assert.deepEqual(copies.docs.map(copy => [copy.data().ownerUid, copy.data().data.tripTitle]), [[guest.uid, `Copie de ${INITIAL.tripTitle}`]]);
        });
    });

    // M13 avec les vraies règles du dépôt (firestore.rules, lues sans être modifiées) : elles refusent de réécrire une
    // fiche owner existante. « Enregistrer ce séjour en ligne » (uploadLocalData) ne doit la créer que si elle manque.
    describe(`vraies règles (${rulesFile}) : « Enregistrer ce séjour en ligne » (M13)`, { concurrency: true }, () => {
        const LOCAL_VERSION = nameVersion({ ...clone(INITIAL), tripTitle: 'Week-end à Lisbonne (version de cet appareil)' }, 'version de cet appareil');

        test('M13 de bout en bout — garder la version de l’appareil face à celle du serveur : séjour enregistré, fiche owner existante intacte, aucun faux refus', async t => {
            const user = account('e2e-m13-conflit');
            await seedOwnTrip(realEnv(), user, INITIAL);
            const memberBefore = await readServerDoc(realEnv(), 'userTrips', user.uid, 'members', user.uid);
            const phone = await newDevice(realEnv(), 'téléphone', user, LOCAL_VERSION);
            await phone.signIn();
            await waitUntil('choix entre la version de l’appareil et celle du serveur', () => phone.lastState() === 'pending', { devices: [phone] });
            assert.equal(phone.lastMessage(), 'Choisis la version à conserver.');
            assert.deepEqual(phone.state().pendingCloudData?.data, INITIAL);
            const mark = phone.mark();

            await phone.app.uploadLocalData();
            await waitUntil('version de l’appareil confirmée par le serveur', () => phone.snapshotsSince(mark).some(s => isFromServer(s, LOCAL_VERSION)), { devices: [phone] });
            await waitForQuiet([phone]);
            report(t, [phone], [mark]);

            assert.ok(phone.timeline.some(entry => entry.kind === 'confirm' && entry.text === 'La version enregistrée en ligne sera remplacée par celle de cet appareil, sur tous les appareils et pour toutes les personnes du séjour.'), 'l’appli demande confirmation avant de remplacer la version du serveur');
            assert.deepEqual((await readServerDoc(realEnv(), 'userTrips', user.uid)).data, LOCAL_VERSION, 'le séjour est enregistré');
            assert.deepEqual(await readServerDoc(realEnv(), 'userTrips', user.uid, 'members', user.uid), memberBefore, 'la fiche owner est intacte');
            assert.deepEqual(phone.writes.map(write => [write.path, write.outcome]), [[`userTrips/${user.uid}`, 'acceptée']], 'seul le séjour est écrit');
            const states = phone.statesSince(mark);
            assert.equal(states.includes('error'), false, `aucun faux « Tu n’as pas accès » (états : ${states.join(', ')})`);
            assert.ok(phone.states.some(s => s.message === 'Séjour sauvegardé. La synchronisation est active.'));
            assert.equal(phone.lastState(), 'success');
            assert.equal(phone.state().syncReady, true);
            assert.equal(phone.state().pendingCloudData, null);
            assert.equal(phone.choiceVisible(), false);
            assert.deepEqual(phone.consoleErrors, []);
        });

        test('M13 de bout en bout — premier envoi d’un séjour encore local : séjour et fiche owner créés', async t => {
            const user = account('e2e-m13-local');
            const phone = await newDevice(realEnv(), 'téléphone', user, LOCAL_VERSION);
            await phone.signIn();
            await waitUntil('séjour encore local', () => phone.lastMessage() === 'Compte prêt · séjour encore local.', { devices: [phone] });
            const mark = phone.mark();

            await phone.app.uploadLocalData();
            await waitUntil('version de l’appareil confirmée par le serveur', () => phone.snapshotsSince(mark).some(s => isFromServer(s, LOCAL_VERSION)), { devices: [phone] });
            await waitForQuiet([phone]);
            report(t, [phone], [mark]);

            assert.deepEqual((await readServerDoc(realEnv(), 'userTrips', user.uid)).data, LOCAL_VERSION, 'le séjour est enregistré');
            const member = await readServerDoc(realEnv(), 'userTrips', user.uid, 'members', user.uid);
            assert.deepEqual({ ...member, joinedAt: null }, { uid: user.uid, ownerUid: user.uid, tripId: 'legacy', role: 'owner', email: user.email, joinedAt: null }, 'la fiche owner est créée');
            assert.deepEqual(phone.writes.map(write => [write.path, write.outcome]),
                [[`userTrips/${user.uid}`, 'acceptée'], [`userTrips/${user.uid}/members/${user.uid}`, 'acceptée']]);
            assert.equal(phone.timeline.some(entry => entry.kind === 'confirm'), false, 'rien à remplacer : aucune confirmation demandée');
            assert.equal(phone.statesSince(mark).includes('error'), false);
            assert.equal(phone.lastState(), 'success');
            assert.deepEqual(phone.consoleErrors, []);
        });
    });

    // T1 et T35 avec les vraies règles : le séjour partagé de Jules a été supprimé, il ne lui reste que sa fiche de membre.
    describe(`vraies règles (${rulesFile}) : créer son séjour depuis celui de quelqu’un d’autre (T1, T35)`, { concurrency: true }, () => {
        async function seedSharedTrip(owner, member, data) {
            await realEnv().withSecurityRulesDisabled(async context => {
                const db = context.firestore();
                const trip = ['userTrips', owner.uid, 'trips', 'partage'];
                if (data) await firestore.setDoc(firestore.doc(db, ...trip), { ownerUid: owner.uid, tripId: 'partage', tripTitle: data.tripTitle, data });
                await firestore.setDoc(firestore.doc(db, ...trip, 'members', member.uid), { uid: member.uid, ownerUid: owner.uid, tripId: 'partage', role: 'editor', email: member.email });
            });
        }
        async function createOwnTrip(t, phone, user, owner) {
            const mark = phone.mark();
            await phone.app.createTrip();
            await waitUntil('nouveau séjour ouvert', () => phone.state().syncReady && phone.window.appData.tripTitle === 'Mon séjour à moi', { devices: [phone] });
            await waitForQuiet([phone]);
            report(t, [phone], [mark]);
            const { activeOwnerUid, activeTripId } = phone.state();
            assert.equal(activeOwnerUid, user.uid);
            assert.equal((await readServerDoc(realEnv(), 'userTrips', user.uid, 'trips', activeTripId)).data.tripTitle, 'Mon séjour à moi');
            assert.equal((await readServerDoc(realEnv(), 'userTrips', user.uid, 'trips', activeTripId, 'members', user.uid)).role, 'owner');
            assert.equal(phone.writes.some(write => write.path.startsWith(`userTrips/${owner.uid}`)), false, 'rien n’est écrit chez l’autre personne');
            assert.deepEqual(phone.consoleErrors, []);
        }
        const newcomer = (name, user) => newDevice(realEnv(), name, user, createEmptyTripData(), undefined, [], 'Mon séjour à moi');

        test('T35 puis T1 — séjour partagé supprimé : signalé, jamais recréé chez l’autre, puis création du sien', async t => {
            const owner = account('e2e-t35-proprietaire');
            const jules = account('e2e-t35-membre');
            await seedSharedTrip(owner, jules, null);
            const phone = await newcomer('téléphone de Jules', jules);
            await phone.signIn();
            await waitUntil('séjour disparu signalé', () => phone.lastMessage() === 'Ce séjour partagé n’existe plus.', { devices: [phone] });
            await phone.app.uploadLocalData();
            await waitForQuiet([phone]);
            assert.deepEqual(phone.writes, []);
            await createOwnTrip(t, phone, jules, owner);
            assert.equal(await readServerDoc(realEnv(), 'userTrips', owner.uid, 'trips', 'partage'), null);
        });

        test('T1 — séjour partagé ouvert et bien présent : création du sien, le séjour partagé ne change pas', async t => {
            const owner = account('e2e-t1-proprietaire');
            const sami = account('e2e-t1-membre');
            await seedSharedTrip(owner, sami, INITIAL);
            const phone = await newcomer('téléphone de Sami', sami);
            await phone.signIn();
            await waitUntil('séjour partagé affiché', () => phone.state().syncReady && phone.window.appData.tripTitle === INITIAL.tripTitle, { devices: [phone] });
            await createOwnTrip(t, phone, sami, owner);
            assert.deepEqual((await readServerDoc(realEnv(), 'userTrips', owner.uid, 'trips', 'partage')).data, INITIAL);
        });
    });

    describe(`vraies règles (${rulesFile}) : supprimer un séjour (RGPD)`, { concurrency: true }, () => {
        test('supprimé depuis le téléphone : plus rien en ligne, pas de séjour fantôme, et l’ordinateur ne le recrée pas', async () => {
            const user = account('e2e-rgpd');
            await seedOwnTrip(realEnv(), user, INITIAL);
            await realEnv().withSecurityRulesDisabled(async context => {
                const db = context.firestore();
                await firestore.setDoc(firestore.doc(db, 'userTrips', user.uid, 'members', 'ami'), { uid: 'ami', ownerUid: user.uid, role: 'editor', email: 'ami@example.test', inviteId: 'rgpd-invitation' });
                await firestore.setDoc(firestore.doc(db, 'tripInvites', 'rgpd-invitation'), { ownerUid: user.uid, tripId: 'legacy', inviteeEmail: 'ami@example.test' });
            });
            const phone = await newDevice(realEnv(), 'téléphone', user, clone(INITIAL));
            const laptop = await newDevice(realEnv(), 'ordinateur', user, clone(INITIAL));
            for (const device of [phone, laptop]) {
                await device.signIn();
                await waitUntil(`${device.name} prêt`, () => device.state().syncReady, { devices: [device] });
            }
            await phone.app.deleteTrip();
            await waitUntil('ordinateur prévenu', () => laptop.lastMessage() === 'Ce séjour n’est plus en ligne.', { devices: [laptop] });
            await waitForQuiet([phone, laptop]);
            assert.equal(await readServerDoc(realEnv(), 'userTrips', user.uid), null);
            assert.equal(await readServerDoc(realEnv(), 'userTrips', user.uid, 'members', 'ami'), null);
            assert.equal(await readServerDoc(realEnv(), 'tripInvites', 'rgpd-invitation'), null);
            // Règles de la 1re publication : la fiche de l'organisateur ne peut pas être effacée, mais elle n'ouvre plus rien.
            assert.equal(await readServerDoc(realEnv(), 'userTrips', user.uid, 'members', user.uid) === null, rulesFile === 'firestore.rules');
            assert.deepEqual(phone.consoleErrors, []);
        });
    });
}
