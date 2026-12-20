// Scénarios de la contre-relecture de l'étape 2 du lot 0.5 (constats 1 à 5 du 06/12/2026) : changements de séjour,
// choix non tranchés, saisies faites sur place comme dans js/app.js, hors connexion. Le VRAI js/firebase-sync.js, le
// VRAI SDK Firestore et l'émulateur (voir tests/emulator/aides/harnais-sync.mjs).
// Lancer : npm run test:emulator (cache LRU) et npm run test:emulator:eager (cache vidé dès qu'un document n'est plus
// écouté) : certains défauts ne se voient qu'avec l'un des deux.
import assert from 'node:assert/strict';
import { after, before, describe, test } from 'node:test';
import { initializeTestEnvironment } from '@firebase/rules-unit-testing';
import * as firestore from 'firebase/firestore';
import {
    CACHE_MODE, clone, createDevice, createEmptyTripData, nameVersion, readServerDoc, realisticTrip, seedOwnTrip, signInAndSync, sleep, waitForQuiet, waitUntil
} from './aides/harnais-sync.mjs';

firestore.setLogLevel(process.env.FIRESTORE_DEBUG ? 'debug' : 'error');

const VARIANT = `${process.env.GETREADY_SYNC_SOURCE?.split('/').at(-1) ?? 'js/firebase-sync.js'}, cache ${CACHE_MODE === 'eager' ? 'vidé dès la fin de l’écoute (eager)' : 'LRU (défaut du SDK 13.4.0)'}`;
const PROJECT_ID = 'demo-getready-scenarios';
const TEST_RULES = `rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /userTrips/{document=**} {
      allow read, delete: if request.auth != null;
      allow create, update: if request.auth != null;
    }
    match /{chemin=**}/members/{memberUid} {
      allow read: if request.auth != null;
    }
  }
}`;

const INITIAL = nameVersion(realisticTrip(), 'version initiale (A)');
const HOTEL = { id: 17802, nom: 'Hôtel à Alfama', amount: 320, currency: 'EUR', eur: 320, categorie: 'Hébergement', payeurs: ['Éléa'], methode: '', paid: false };
const TRIP_B = nameVersion({ ...realisticTrip(), tripTitle: 'Séjour B à Porto', programme: [] }, 'séjour B');

let testEnv;
const devices = [];

before(async () => {
    testEnv = await initializeTestEnvironment({ projectId: PROJECT_ID, firestore: { rules: TEST_RULES } });
    await testEnv.clearFirestore();
});

after(async () => {
    for (const device of devices) await device.signOut().catch(() => {});
    await testEnv?.cleanup();
});

function account(uid) {
    return { uid, email: `${uid}@example.test` };
}

async function newDevice(name, user, appData, origin, storage = []) {
    const device = await createDevice(testEnv, { name, user, appData, origin, storage });
    devices.push(device);
    return device;
}

// Deuxième séjour du même compte : userTrips/{uid}/trips/trip-b (+ fiche owner).
async function seedTripB(user) {
    await testEnv.withSecurityRulesDisabled(async context => {
        const db = context.firestore();
        await firestore.setDoc(firestore.doc(db, 'userTrips', user.uid, 'trips', 'trip-b'), {
            ownerUid: user.uid, tripId: 'trip-b', tripTitle: TRIP_B.tripTitle, data: TRIP_B, updatedAt: firestore.serverTimestamp()
        });
        await firestore.setDoc(firestore.doc(db, 'userTrips', user.uid, 'trips', 'trip-b', 'members', user.uid), {
            uid: user.uid, ownerUid: user.uid, tripId: 'trip-b', role: 'owner', email: user.email, joinedAt: firestore.serverTimestamp()
        });
    });
}

// Comme saveToLocalStorage() de js/app.js : l'appli modifie appData SUR PLACE (push, affectation), puis envoie une
// copie à saveToCloud(). Le harnais (device.edit) remplace au contraire window.appData par un nouvel objet.
function editInPlace(device, mutate) {
    mutate(device.window.appData);
    const serialized = JSON.stringify(device.window.appData);
    device.storage.set('voyage_data', serialized);
    device.storage.set('voyage_japon_data', serialized);
    device.window.saveToCloud(JSON.parse(serialized));
}

// Sauvegarde « à l'identique » par l'ancienne version du site, encore en ligne : mêmes données, updatedAt neuf. La version
// actuelle n'écrit plus rien dans ce cas.
async function resaveSameTrip(user, data) {
    await testEnv.withSecurityRulesDisabled(context => firestore.setDoc(firestore.doc(context.firestore(), 'userTrips', user.uid), {
        ownerUid: user.uid, tripId: 'legacy', tripTitle: data.tripTitle, data, updatedAt: firestore.serverTimestamp()
    }));
}

const isFromServer = (snapshot, data) => !snapshot.hasPendingWrites && JSON.stringify(snapshot.data) === JSON.stringify(data);

function report(t, list, marks = []) {
    t.diagnostic(`variante : ${VARIANT}`);
    list.forEach((device, index) => t.diagnostic(device.summary(marks[index])));
}

describe(`scénarios de la contre-relecture (${VARIANT})`, { concurrency: true }, () => {
    // F1 : un instantané « sans nouveauté » reçu PENDANT un conflit non résolu réarme lastKnownServerJson ; au retour
    // sur le séjour, la règle du premier instantané envoie le brouillon sans rien demander et écrase l'autre version.
    test('F1 — conflit affiché, sauvegarde « à l’identique » de l’ordinateur, aller-retour vers un autre séjour : la version de l’ordinateur n’est pas écrasée sans choix', async t => {
        const user = account('contre-f1');
        await seedOwnTrip(testEnv, user, INITIAL);
        await seedTripB(user);
        const origin = Date.now();
        const phone = await newDevice('téléphone', user, INITIAL, origin);
        await signInAndSync(phone);
        const laptop = await newDevice('ordinateur', user, INITIAL, origin);
        await signInAndSync(laptop);

        // 1) Téléphone : brouillon tapé, onglet fermé avant l'envoi (le journal reste « pending »).
        const draft = nameVersion({ ...clone(INITIAL), tripStart: '2027-04-15', tripTitle: 'Lisbonne (brouillon du téléphone)' }, 'brouillon du téléphone');
        phone.edit(draft);
        await phone.signOut();
        const storageAtClose = [...phone.storage];
        // 2) Ordinateur : vraie modification, qui touche aussi au titre.
        const fromLaptop = nameVersion({ ...clone(INITIAL), tripTitle: 'Lisbonne (ordinateur)', budget: [...INITIAL.budget, HOTEL] }, 'version de l’ordinateur (+ hôtel)');
        laptop.edit(fromLaptop);
        await waitUntil('ordinateur synchronisé', () => laptop.journal()?.disposition === 'synced', { devices: [laptop] });

        // 3) Téléphone rechargé : brouillon repris, vrai conflit proposé (comportement attendu).
        const reloaded = await newDevice('téléphone rechargé', user, draft, Date.now(), storageAtClose);
        const marks = [reloaded.mark(), laptop.mark()];
        await reloaded.signIn();
        await waitUntil('conflit proposé', () => reloaded.lastState() === 'pending', { devices: [reloaded] });
        assert.deepEqual(reloaded.state().pendingCloudData?.data, fromLaptop);

        // 4) Ordinateur : sauvegarde sans changement (ex. « Enregistrer » sans rien modifier) → même data, updatedAt neuf.
        const beforeNoop = reloaded.mark();
        await resaveSameTrip(user, clone(fromLaptop));
        await waitUntil('instantané identique reçu par le téléphone', () => reloaded.snapshotsSince(beforeNoop).some(s => isFromServer(s, fromLaptop)), { devices: [reloaded, laptop] });
        await waitForQuiet([reloaded, laptop]);
        assert.equal(reloaded.choiceVisible(), true, 'le choix est toujours affiché');
        const armed = reloaded.app.getState().lastKnownServerJson?.get(reloaded.contextKey);
        t.diagnostic(`lastKnownServerJson pendant le conflit : ${armed === undefined || armed === null ? '(vide)' : (armed === reloaded.state().stableJson?.(fromLaptop) ? 'version de l’ordinateur (réarmé)' : 'autre')}`);

        // 5) Téléphone : passage au séjour B, puis retour au séjour A (sans rien choisir).
        await reloaded.app.changeActiveTrip(user.uid, 'trip-b');
        await waitUntil('séjour B affiché', () => reloaded.window.appData?.tripTitle === TRIP_B.tripTitle, { devices: [reloaded] });
        const back = reloaded.mark();
        await reloaded.app.changeActiveTrip(user.uid, 'legacy');
        await waitUntil('premier instantané du retour traité', () => reloaded.snapshotsSince(back).some(s => !s.hasPendingWrites), { devices: [reloaded] });
        await waitForQuiet([reloaded, laptop], { quietMs: 1200 });
        report(t, [reloaded, laptop], marks);

        const server = await readServerDoc(testEnv, 'userTrips', user.uid);
        assert.deepEqual(server.data, fromLaptop, 'PERTE : la version de l’ordinateur (+ hôtel) a été écrasée par le brouillon du téléphone, sans aucun choix');
        assert.equal(reloaded.choiceVisible(), true, 'le conflit doit rester proposé au retour');
    });

    // F2 : le brouillon repris est affiché par applyRemoteData(resumedSave.data) : window.appData EST l'objet data de
    // l'envoi en cours. Une saisie faite sur place (comme app.js) modifie cet objet ; à la réponse de setDoc,
    // lastKnownServerJson reçoit la saisie récente au lieu de la version réellement écrite → faux conflit (M11).
    async function returnDuringSendScenario(t, uid, inPlace) {
        const user = account(uid);
        await seedOwnTrip(testEnv, user, INITIAL);
        await seedTripB(user);
        const phone = await newDevice('téléphone', user, INITIAL, Date.now());
        await signInAndSync(phone);
        const mark = phone.mark();

        // 1) Hors ligne : saisie 1, en attente du réseau.
        await phone.goOffline();
        const first = nameVersion({ ...clone(INITIAL), tripTitle: 'Lisbonne (saisie 1)' }, 'saisie 1');
        phone.edit(first);
        await waitUntil('saisie 1 en attente du réseau', () => phone.lastState() === 'offline', { devices: [phone] });
        // 2) Aller-retour vers le séjour B pendant cet envoi.
        await phone.app.changeActiveTrip(user.uid, 'trip-b');
        await sleep(300);
        const back = phone.mark();
        await phone.app.changeActiveTrip(user.uid, 'legacy');
        await waitUntil('premier instantané du retour (cache)', () => phone.snapshotsSince(back).length > 0, { devices: [phone] });
        assert.deepEqual(phone.window.appData, first, 'le brouillon est réaffiché');
        // 3) Saisie 2 sur le séjour A, avant la réponse du serveur.
        const second = nameVersion({ ...clone(first), budget: [...first.budget, HOTEL] }, 'saisie 2 (+ hôtel)');
        if (inPlace) editInPlace(phone, data => data.budget.push(clone(HOTEL)));
        else phone.edit(second);
        assert.deepEqual(phone.window.appData, second);
        // 4) Retour du réseau.
        await phone.goOnline();
        await waitUntil('saisie acceptée', () => phone.tripWrites()[0]?.outcome === 'acceptée', { devices: [phone] });
        await waitForQuiet([phone], { quietMs: 1200 });
        report(t, [phone], [mark]);

        const states = phone.statesSince(back);
        assert.equal(states.includes('pending'), false, `faux choix « Deux versions… » entre ses propres saisies, après le retour sur A (états : ${states.join(', ')})`);
        assert.deepEqual((await readServerDoc(testEnv, 'userTrips', user.uid)).data, second, 'la saisie 2 est envoyée sans question');
    }

    test('F2 — retour sur le séjour pendant un envoi, saisie faite SUR PLACE comme app.js : pas de faux conflit', async t => {
        await returnDuringSendScenario(t, 'contre-f2', true);
    });

    test('F2 témoin — même séquence avec device.edit (nouvel objet, comme le harnais)', async t => {
        await returnDuringSendScenario(t, 'contre-f2-temoin', false);
    });

    // F3 : la réponse positive arrive pendant qu'on est sur un autre séjour : le brouillon n'est pas réglé
    // (isCurrentSyncContext) ; au retour, si l'ordinateur a écrit entre-temps, faux « Deux versions… ».
    test('F3 — envoi accepté pendant qu’on est sur un autre séjour, puis l’ordinateur modifie : pas de faux conflit au retour', async t => {
        const user = account('contre-f3');
        await seedOwnTrip(testEnv, user, INITIAL);
        await seedTripB(user);
        const origin = Date.now();
        const phone = await newDevice('téléphone', user, INITIAL, origin);
        await signInAndSync(phone);
        const laptop = await newDevice('ordinateur', user, INITIAL, origin);
        await signInAndSync(laptop);
        const marks = [phone.mark(), laptop.mark()];

        await phone.goOffline();
        const first = nameVersion({ ...clone(INITIAL), tripTitle: 'Lisbonne (saisie du téléphone)' }, 'saisie du téléphone');
        phone.edit(first);
        await waitUntil('saisie en attente du réseau', () => phone.lastState() === 'offline', { devices: [phone] });
        await phone.app.changeActiveTrip(user.uid, 'trip-b');
        await sleep(300);
        await phone.goOnline();
        await waitUntil('saisie du téléphone acceptée (le téléphone est sur B)', () => phone.tripWrites()[0]?.outcome === 'acceptée', { devices: [phone] });
        await waitUntil('l’ordinateur reçoit la saisie du téléphone', () => JSON.stringify(laptop.window.appData) === JSON.stringify(first), { devices: [laptop] });
        const fromLaptop = nameVersion({ ...clone(first), budget: [...first.budget, HOTEL] }, 'ordinateur : saisie du téléphone + hôtel');
        laptop.edit(fromLaptop);
        await waitUntil('ordinateur synchronisé', () => laptop.journal()?.disposition === 'synced', { devices: [laptop] });
        t.diagnostic(`journal du téléphone pour A, sur B : ${phone.journal()?.disposition}`);

        const back = phone.mark();
        await phone.app.changeActiveTrip(user.uid, 'legacy');
        await waitUntil('premier instantané du retour traité', () => phone.snapshotsSince(back).some(s => !s.hasPendingWrites), { devices: [phone] });
        await waitForQuiet([phone, laptop]);
        report(t, [phone, laptop], marks);

        const states = phone.statesSince(back);
        assert.equal(states.includes('pending'), false, `faux « Deux versions… » : la saisie du téléphone est déjà sur le serveur et la version de l’ordinateur la contient (états : ${states.join(', ')})`);
        assert.deepEqual(phone.window.appData, fromLaptop, 'le téléphone affiche la version de l’ordinateur');
    });

    // F4 : saisie faite pendant le chargement de B (rattachée à A, foreignContext: true), puis retour sur A et nouvelle
    // saisie avant le premier instantané : la nouvelle saisie n'hérite pas du drapeau → envoyée sans question.
    test('F4 — saisie pendant le chargement de B, puis saisie au retour sur A avant son premier instantané : A n’est pas remplacé par des données neutres', async t => {
        const user = account('contre-f4');
        await seedOwnTrip(testEnv, user, INITIAL);
        await seedTripB(user);
        const phone = await newDevice('téléphone', user, INITIAL, Date.now());
        await signInAndSync(phone);
        // Depuis le 20/12/2026, B est gardé sur l'appareil dès la connexion (hors ligne complet). Le cas visé ici reste
        // possible pour un séjour jamais gardé (appareil plein, séjour ajouté entre-temps) : on retire sa copie.
        for (const key of [...phone.storage.keys()]) if (key.includes('trip-b') && /getready_local_trip_(data|synced)_/.test(key)) phone.storage.delete(key);
        const mark = phone.mark();

        await phone.app.changeActiveTrip(user.uid, 'trip-b');
        // Écran neutre pendant le chargement de B (aucune copie locale de B sur ce téléphone) : la saisie est rattachée à A.
        assert.equal(phone.window.appData.tripTitle, 'Mon séjour', 'données neutres affichées pendant le chargement');
        editInPlace(phone, data => data.checklist.push({ id: 9, categorie: 'PAPIERS & RÉSERVATIONS', texte: 'Acheter une carte SIM', checked: false }));
        const foreign = phone.app.getState().pendingCloudSaves.get(phone.contextKey);
        t.diagnostic(`brouillon rattaché à A : foreignContext=${foreign?.foreignContext}`);
        await waitUntil('séjour B affiché', () => phone.window.appData?.tripTitle === TRIP_B.tripTitle, { devices: [phone] });

        await phone.app.changeActiveTrip(user.uid, 'legacy');
        // Le brouillon neutre est réaffiché sur A ; l'utilisateur ajoute un élément avant le premier instantané de A.
        editInPlace(phone, data => data.checklist.push({ id: 10, categorie: 'PAPIERS & RÉSERVATIONS', texte: 'Réserver le taxi', checked: false }));
        t.diagnostic(`nouvelle saisie sur A : foreignContext=${phone.app.getState().pendingCloudSaves.get(phone.contextKey)?.foreignContext}`);
        await waitForQuiet([phone], { quietMs: 1200 });
        report(t, [phone], [mark]);

        const server = await readServerDoc(testEnv, 'userTrips', user.uid);
        assert.deepEqual(server.data.programme, INITIAL.programme, 'PERTE : le programme du séjour A a été remplacé par des données neutres, sans aucun choix');
        assert.deepEqual(server.data, INITIAL, 'le séjour A est intact sur le serveur');
    });
    // F4 bis (20/12/2026) : B gardé sur l'appareil dès la connexion. Il s'affiche tout de suite, sans écran neutre ;
    // la saisie va à B, et A reste intact sur le serveur.
    test('F4 bis — séjour B gardé sur l’appareil : il s’affiche aussitôt, la saisie va à B, A n’est jamais touché', async t => {
        const user = account('contre-f4-bis');
        await seedOwnTrip(testEnv, user, INITIAL);
        await seedTripB(user);
        const phone = await newDevice('téléphone', user, INITIAL, Date.now());
        await signInAndSync(phone);
        await waitUntil('copie de B gardée', () => [...phone.storage.keys()].some(key => key.includes('trip-b') && key.startsWith('getready_local_trip_data_')), { devices: [phone] });
        const mark = phone.mark();
        await phone.app.changeActiveTrip(user.uid, 'trip-b');
        assert.equal(phone.window.appData.tripTitle, TRIP_B.tripTitle, 'B affiché aussitôt, depuis sa copie');
        editInPlace(phone, data => data.checklist.push({ id: 11, categorie: 'PAPIERS & RÉSERVATIONS', texte: 'Acheter une carte SIM', checked: false }));
        await waitForQuiet([phone], { quietMs: 1200 });
        report(t, [phone], [mark]);
        assert.deepEqual(await readServerDoc(testEnv, 'userTrips', user.uid).then(doc => doc.data), INITIAL, 'A intact sur le serveur');
        const tripB = await readServerDoc(testEnv, 'userTrips', user.uid, 'trips', 'trip-b');
        assert.ok(tripB.data.checklist.some(item => item.texte === 'Acheter une carte SIM'), 'la saisie est arrivée dans B');
        assert.equal(tripB.data.tripTitle, TRIP_B.tripTitle);
    });
    // F1 bis : même mécanisme, déclenché par une déconnexion puis reconnexion du même compte (sans changer de séjour).
    test('F1 bis — conflit affiché, sauvegarde « à l’identique » de l’ordinateur, déconnexion puis reconnexion : pas d’écrasement sans choix', async t => {
        const user = account('contre-f1-bis');
        await seedOwnTrip(testEnv, user, INITIAL);
        const origin = Date.now();
        const phone = await newDevice('téléphone', user, INITIAL, origin);
        await signInAndSync(phone);
        const laptop = await newDevice('ordinateur', user, INITIAL, origin);
        await signInAndSync(laptop);
        const draft = nameVersion({ ...clone(INITIAL), tripTitle: 'Lisbonne (brouillon du téléphone, bis)' }, 'brouillon du téléphone (bis)');
        phone.edit(draft);
        await phone.signOut();
        const storageAtClose = [...phone.storage];
        const fromLaptop = nameVersion({ ...clone(INITIAL), tripTitle: 'Lisbonne (ordinateur, bis)', budget: [...INITIAL.budget, HOTEL], tripEnd: '2027-04-20' }, 'version de l’ordinateur (bis)');
        laptop.edit(fromLaptop);
        await waitUntil('ordinateur synchronisé', () => laptop.journal()?.disposition === 'synced', { devices: [laptop] });
        const reloaded = await newDevice('téléphone rechargé', user, draft, Date.now(), storageAtClose);
        const marks = [reloaded.mark(), laptop.mark()];
        await reloaded.signIn();
        await waitUntil('conflit proposé', () => reloaded.lastState() === 'pending', { devices: [reloaded] });
        const beforeNoop = reloaded.mark();
        await resaveSameTrip(user, clone(fromLaptop));
        await waitUntil('instantané identique reçu', () => reloaded.snapshotsSince(beforeNoop).some(s => isFromServer(s, fromLaptop)), { devices: [reloaded, laptop] });
        await waitForQuiet([reloaded, laptop]);
        await reloaded.signOut();
        await reloaded.signIn();
        await waitForQuiet([reloaded, laptop], { quietMs: 1200 });
        report(t, [reloaded, laptop], marks);
        assert.deepEqual((await readServerDoc(testEnv, 'userTrips', user.uid)).data, fromLaptop, 'PERTE : version de l’ordinateur écrasée après déconnexion/reconnexion, sans choix');
    });

    // F1 ter : première connexion d'un appareil qui garde une vieille copie locale (« Choisis la version à conserver »),
    // saisie pendant ce choix, sauvegarde « à l'identique » de l'ordinateur, aller-retour vers B : la vieille copie
    // (+ saisie) remplace tout le séjour du serveur.
    test('F1 ter — première connexion avec une vieille copie locale, saisie pendant le choix, aller-retour : le séjour du serveur n’est pas remplacé sans choix', async t => {
        const user = account('contre-f1-ter');
        await seedOwnTrip(testEnv, user, INITIAL);
        await seedTripB(user);
        const origin = Date.now();
        const laptop = await newDevice('ordinateur', user, INITIAL, origin);
        await signInAndSync(laptop);
        const oldCopy = nameVersion({ ...clone(INITIAL), tripTitle: 'Vieille copie locale', programme: [], budget: [] }, 'vieille copie locale du téléphone');
        const phone = await newDevice('téléphone (1re connexion)', user, oldCopy, origin);
        const marks = [phone.mark(), laptop.mark()];
        await phone.signIn();
        await waitUntil('choix proposé', () => phone.lastState() === 'pending', { devices: [phone] });
        assert.equal(phone.lastMessage(), 'Choisis la version à conserver.');
        editInPlace(phone, data => data.checklist.push({ id: 11, categorie: 'PAPIERS & RÉSERVATIONS', texte: 'Imprimer les billets', checked: false }));
        const beforeNoop = phone.mark();
        await resaveSameTrip(user, clone(INITIAL));
        await waitUntil('instantané identique reçu', () => phone.snapshotsSince(beforeNoop).some(s => isFromServer(s, INITIAL)), { devices: [phone, laptop] });
        await waitForQuiet([phone, laptop]);
        await phone.app.changeActiveTrip(user.uid, 'trip-b');
        await waitUntil('séjour B affiché', () => phone.window.appData?.tripTitle === TRIP_B.tripTitle, { devices: [phone] });
        await phone.app.changeActiveTrip(user.uid, 'legacy');
        await waitForQuiet([phone, laptop], { quietMs: 1200 });
        report(t, [phone, laptop], marks);
        const server = (await readServerDoc(testEnv, 'userTrips', user.uid)).data;
        assert.deepEqual(server.programme, INITIAL.programme, 'PERTE : le programme du serveur a été remplacé par la vieille copie locale du téléphone, sans choix');
    });
    // T39 : appli tout juste ajoutée à l'écran d'accueil (ou navigateur neuf). L'appareil n'a que le séjour vide d'origine.
    test('T39 — appareil neuf : le séjour du serveur s’ouvre sans question, sans aucune écriture, puis les modifications se synchronisent', async t => {
        const user = account('t39-neuf');
        await seedOwnTrip(testEnv, user, INITIAL);
        const origin = Date.now();
        const laptop = await newDevice('ordinateur', user, INITIAL, origin);
        await signInAndSync(laptop);
        const phone = await newDevice('appli installée', user, createEmptyTripData(), origin);
        const marks = [phone.mark(), laptop.mark()];
        await phone.signIn();
        await waitUntil('séjour affiché', () => phone.window.appData?.tripTitle === INITIAL.tripTitle && phone.state().syncReady, { devices: [phone] });
        await waitForQuiet([phone, laptop]);
        assert.equal(phone.choiceVisible(), false, 'aucune question');
        assert.deepEqual(phone.writes, [], 'rien n’est écrit en ligne');
        assert.deepEqual((await readServerDoc(testEnv, 'userTrips', user.uid)).data, INITIAL, 'le séjour du serveur est intact');

        editInPlace(phone, data => data.budget.push(clone(HOTEL)));
        await waitUntil('dépense reçue par l’ordinateur', () => laptop.window.appData.budget.some(expense => expense.id === HOTEL.id), { devices: [phone, laptop] });
        await waitForQuiet([phone, laptop]);
        report(t, [phone, laptop], marks);
        const server = (await readServerDoc(testEnv, 'userTrips', user.uid)).data;
        assert.deepEqual(server.programme, INITIAL.programme, 'l’itinéraire est toujours là');
        assert.equal(server.budget.length, INITIAL.budget.length + 1);
    });

    test('T39 — appareil neuf, préparatif saisi pendant la connexion : la question est posée, rien n’est perdu ni d’un côté ni de l’autre', async t => {
        const user = account('t39-saisie');
        await seedOwnTrip(testEnv, user, INITIAL);
        const phone = await newDevice('appli installée', user, createEmptyTripData(), Date.now());
        const marks = [phone.mark()];
        // La connexion rend la main dès que l'écoute du séjour commence : le serveur n'a pas encore répondu.
        await phone.signIn();
        assert.equal(phone.snapshots.length, 0, 'la saisie doit avoir lieu avant la première réponse du serveur');
        editInPlace(phone, data => data.checklist.push({ id: 21, categorie: 'AUTRE', texte: 'Saisi pendant la connexion', checked: false }));
        await waitUntil('choix proposé', () => phone.choiceVisible(), { devices: [phone] });
        await waitForQuiet([phone], { quietMs: 1200 });
        report(t, [phone], marks);
        assert.ok(phone.window.appData.checklist.some(item => item.id === 21), 'la saisie est toujours à l’écran');
        assert.deepEqual((await readServerDoc(testEnv, 'userTrips', user.uid)).data, INITIAL, 'le séjour du serveur est intact');
    });

    // F5 : retour simple sur un séjour modifié par l'ordinateur pendant l'absence (aucun brouillon, aucun envoi).
    test('F5 — retour sur un séjour modifié par l’ordinateur pendant l’absence : la nouvelle version s’affiche sans « Choisis la version à conserver »', async t => {
        const user = account('contre-f5');
        await seedOwnTrip(testEnv, user, INITIAL);
        await seedTripB(user);
        const origin = Date.now();
        const phone = await newDevice('téléphone', user, INITIAL, origin);
        await signInAndSync(phone);
        const laptop = await newDevice('ordinateur', user, INITIAL, origin);
        await signInAndSync(laptop);
        const marks = [phone.mark(), laptop.mark()];
        // Une saisie ordinaire du téléphone, envoyée et confirmée (elle écrit la copie locale getready_local_trip_data_*).
        const phoneEdit = nameVersion({ ...clone(INITIAL), tripGroup: 'Famille' }, 'saisie confirmée du téléphone');
        phone.edit(phoneEdit);
        await waitUntil('saisie du téléphone confirmée', () => phone.journal()?.disposition === 'synced' && JSON.stringify(laptop.window.appData) === JSON.stringify(phoneEdit), { devices: [phone, laptop] });
        await waitForQuiet([phone, laptop]);
        await phone.app.changeActiveTrip(user.uid, 'trip-b');
        await waitUntil('séjour B affiché', () => phone.window.appData?.tripTitle === TRIP_B.tripTitle, { devices: [phone] });
        const fromLaptop = nameVersion({ ...clone(phoneEdit), budget: [...INITIAL.budget, HOTEL] }, 'version de l’ordinateur (+ hôtel)');
        laptop.edit(fromLaptop);
        await waitUntil('version de l’ordinateur sur le serveur', async () => JSON.stringify((await readServerDoc(testEnv, 'userTrips', user.uid))?.data) === JSON.stringify(fromLaptop), { devices: [laptop] });
        await waitForQuiet([phone, laptop]);
        const back = phone.mark();
        await phone.app.changeActiveTrip(user.uid, 'legacy');
        await waitForQuiet([phone, laptop]);
        report(t, [phone, laptop], marks);
        const states = phone.statesSince(back);
        assert.equal(states.includes('pending'), false, `faux choix au retour (états : ${states.join(', ')} ; message : ${phone.lastMessage()})`);
        assert.deepEqual(phone.window.appData, fromLaptop);
    });
    // F6 : hors ligne, retour sur un séjour dont le document n'est plus dans le cache du SDK : le premier instantané
    // (fromCache, exists() faux) est pris pour « aucun séjour en ligne » ; l'appli propose d'envoyer la copie locale.
    test('F6 — hors ligne, retour sur A : pas de faux « séjour encore local » qui invite à écraser la version de l’ordinateur', async t => {
        const user = account('contre-f6');
        await seedOwnTrip(testEnv, user, INITIAL);
        await seedTripB(user);
        const origin = Date.now();
        const phone = await newDevice('téléphone', user, INITIAL, origin);
        await signInAndSync(phone);
        const laptop = await newDevice('ordinateur', user, INITIAL, origin);
        await signInAndSync(laptop);
        const marks = [phone.mark(), laptop.mark()];
        // Une saisie ordinaire, confirmée : elle écrit la copie locale du séjour A sur le téléphone.
        const phoneEdit = nameVersion({ ...clone(INITIAL), tripGroup: 'Famille' }, 'saisie confirmée du téléphone');
        phone.edit(phoneEdit);
        await waitUntil('saisie confirmée', async () => phone.journal()?.disposition === 'synced'
            && JSON.stringify((await readServerDoc(testEnv, 'userTrips', user.uid))?.data) === JSON.stringify(phoneEdit), { devices: [phone] });
        await waitForQuiet([phone, laptop]);
        await phone.app.changeActiveTrip(user.uid, 'trip-b');
        await waitUntil('séjour B affiché', () => phone.window.appData?.tripTitle === TRIP_B.tripTitle, { devices: [phone] });
        await phone.goOffline();
        const fromLaptop = nameVersion({ ...clone(phoneEdit), budget: [...INITIAL.budget, HOTEL] }, 'version de l’ordinateur (+ hôtel)');
        laptop.edit(fromLaptop);
        await waitUntil('version de l’ordinateur sur le serveur', async () => JSON.stringify((await readServerDoc(testEnv, 'userTrips', user.uid))?.data) === JSON.stringify(fromLaptop), { devices: [laptop] });
        const back = phone.mark();
        await phone.app.changeActiveTrip(user.uid, 'legacy');
        await waitUntil('premier instantané du retour', () => phone.snapshotsSince(back).length > 0, { devices: [phone] });
        await waitForQuiet([phone]);
        const messageOffline = phone.lastMessage();
        const choiceOffline = phone.choiceVisible() ? phone.choiceCopy() : null;
        t.diagnostic(`hors ligne, au retour sur A : « ${messageOffline} » / choix : « ${choiceOffline ?? '(aucun)'} »`);
        // Comme un utilisateur : il ne clique sur « Enregistrer ce séjour en ligne » que si le bouton est proposé.
        let clicked = false;
        if (choiceOffline) {
            clicked = true;
            const upload = phone.app.uploadLocalData();
            await sleep(200);
            await phone.goOnline();
            await upload;
        } else {
            await phone.goOnline();
        }
        await waitForQuiet([phone, laptop], { quietMs: 1200 });
        report(t, [phone, laptop], marks);
        const confirmAsked = phone.timeline.some(entry => entry.kind === 'confirm');
        const server = (await readServerDoc(testEnv, 'userTrips', user.uid)).data;
        assert.equal(messageOffline === 'Compte prêt · séjour encore local.', false, `faux état hors ligne : « ${messageOffline} » / « ${choiceOffline} »`);
        assert.ok(!clicked || confirmAsked || JSON.stringify(server) === JSON.stringify(fromLaptop), 'PERTE : la version de l’ordinateur a été remplacée sans confirmation');
    });
});
