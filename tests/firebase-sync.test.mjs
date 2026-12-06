import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import vm from 'node:vm';

const sourceUrl = new URL('../js/firebase-sync.js', import.meta.url);
const bootstrap = "\nif (isDemoPreviewUrl(window.location.href)) {\n    // The demo uses isolated local data and never needs an account or Firebase.\n    setAuthGate('open');\n} else {\n    createAccountPanel();\n    setAuthGate('loading');\n    initializeFirebase();\n}";

async function makeHarness(options = {}) {
    let source = await readFile(sourceUrl, 'utf8');
    assert.ok(source.includes(bootstrap), 'expected Firebase browser bootstrap to be present');
    source = source.replace(bootstrap, '');
    source += `
globalThis.__syncTestHooks = {
    shouldBypassFirebaseForDemo(href) { return isDemoPreviewUrl(href); },
    async handleUserState(user) { return handleUserState(user); },
    async changeActiveTrip(ownerUid, tripId = 'legacy') { return changeActiveTrip({ target: { value: tripId === 'legacy' ? ownerUid : JSON.stringify([ownerUid, tripId]) } }); },
    loadRemoteData() { return loadRemoteData(); },
    async uploadLocalData() { return uploadLocalData(); },
    async loadMembers() { return loadTripMembers(); },
    async createTrip() { return createPersonalTrip(); },
    async removeMember(uid) { return removeTripMember(uid); },
    // metadata imite snapshot.metadata du vrai SDK : hasPendingWrites vaut true pour l'écho local d'une
    // écriture pas encore confirmée par le serveur (vérifié dans tests/emulator/firestore-sdk-echo.test.mjs).
    // data() ne renvoie que { data }, le seul champ que lit le code testé : updatedAt, tripTitle et ownerUid
    // ne sont pas simulés.
    emitSnapshot(ownerUid, data, exists = true, updateCloud = true, tripId = 'legacy', metadata = { hasPendingWrites: false, fromCache: false }) {
        const path = tripId === 'legacy' ? 'userTrips/' + ownerUid : 'userTrips/' + ownerUid + '/trips/' + tripId;
        const listener = listeners.findLast(item => item.ref.path === path);
        if (!listener) throw new Error('No listener for ' + path);
        if (exists && updateCloud) cloudDocuments.set(listener.ref.path, { data: structuredClone(data) });
        listener.next({ exists: () => exists, data: () => ({ data }), metadata });
    },
    getState() {
        return {
            activeUserUid: activeUser?.uid || null,
            activeOwnerUid,
            activeTripId,
            activeSyncContext,
            syncReady,
            appDataContextKey,
            pendingCloudSaves,
            pendingCloudData,
            cloudWriteChains
        };
    },
    publishedDashboardTrips() { return globalThis.__dispatchedEvents.filter(event => event.type === 'getready:trips').at(-1)?.detail || null; },
    runTimer(id) {
        const callback = timerCallbacks.get(id);
        timers.delete(id);
        return callback?.();
    },
    dispatchOnline() { window.dispatchEvent({ type: 'online' }); },
    latestTimer() { return [...timers.keys()].at(-1); },
    save(data) { window.saveToCloud(data); },
    setWriteGate(gate) { firestoreSdk.writeGate = gate; },
    getCloudData(ownerUid) { return cloudDocuments.get('userTrips/' + ownerUid) || null; }
};`;

    const timers = new Map();
    const timerCallbacks = new Map();
    const clearedTimers = new Set();
    let nextTimerId = 1;
    const storage = options.storage || new Map();
    const listeners = [];
    const writes = [];
    const cloudDocuments = options.cloudDocuments || new Map();
    const cloudPanelStatus = { hidden: false };
    const tripSelect = { innerHTML: '', value: '', options: [] };
    const memberList = { innerHTML: '' };
    const memberStatus = { textContent: '' };
    const memberDocs = options.memberDocs || new Map();
    const deletedDocs = [];
    const windowListeners = new Map();
    const dispatchedEvents = [];
    const fakeLocalStorage = {
        getItem(key) { return storage.has(key) ? storage.get(key) : null; },
        setItem(key, value) { storage.set(String(key), String(value)); },
        removeItem(key) { storage.delete(String(key)); }
    };
    const firestoreSdk = {
        doc(_db, ...path) { return { path: path.join('/') }; },
        onSnapshot(ref, next, error) {
            const listener = { ref, next, error, stopped: false };
            listeners.push(listener);
            return () => { listener.stopped = true; };
        },
        writeBatch() {
            const operations = [];
            return {
                set(ref, data) { operations.push({ ref, data: structuredClone(data) }); return this; },
                async commit() {
                    const gate = firestoreSdk.writeGate;
                    if (gate) await gate;
                    operations.forEach(operation => {
                        writes.push(operation);
                        cloudDocuments.set(operation.ref.path, structuredClone(operation.data));
                    });
                }
            };
        },
        async setDoc(ref, data) {
            writes.push({ ref, data: structuredClone(data) });
            const gate = this.writeGate;
            if (gate) await gate;
            cloudDocuments.set(ref.path, structuredClone(data));
        },
        serverTimestamp() { return 'server-time'; },
        collectionGroup() { return { path: '__collectionGroup__:members' }; },
        query(ref) { return ref; },
        where() { return {}; },
        collection(_db, ...path) { return { path: path.join('/') }; },
        async getDocs(ref) {
            if (ref.path?.endsWith('/trips')) {
                const trips = [...(options.ownedTrips || [])];
                for (const [path, trip] of cloudDocuments) {
                    const prefix = ref.path + '/';
                    if (path.startsWith(prefix) && path.slice(prefix.length).indexOf('/') === -1) {
                        const id = path.slice(prefix.length);
                        if (!trips.some(entry => entry.id === id)) trips.push({ id, data: trip });
                    }
                }
                return { forEach(callback) { trips.forEach(entry => callback({ id: entry.id, data: () => entry.data })); } };
            }
            const entries = memberDocs.get(ref.path) || [];
            return { forEach(callback) { entries.forEach(entry => callback({ id: entry.id, ref: entry.ref, data: () => entry.data })); } };
        },
        async deleteDoc(ref) {
            deletedDocs.push(ref.path);
            const collectionPath = ref.path.split('/').slice(0, -1).join('/');
            memberDocs.set(collectionPath, (memberDocs.get(collectionPath) || []).filter(entry => entry.id !== ref.path.split('/').at(-1)));
        },
        async getDoc(ref) {
            const saved = cloudDocuments.get(ref.path);
            return { exists: () => !!saved, data: () => saved || {} };
        },
        async setDocForTests() {}
    };
    const document = {
        getElementById(id) {
            if (id === 'cloud-share-tools') return cloudPanelStatus;
            if (id === 'cloud-trip-select') return tripSelect;
            if (id === 'cloud-members-list') return memberList;
            if (id === 'cloud-members-status') return memberStatus;
            return null;
        },
        querySelector() { return null; }
    };
    const window = {
        appData: { tripTitle: 'Local initial' },
        createEmptyTripData() { return { tripTitle: 'Mon séjour', programme: [], vols: [], budget: [], billets: [], checklist: [] }; },
        resetAppDataForSyncContext() { this.appData = { tripTitle: 'Données neutres' }; },
        location: { href: 'https://getready.example/' },
        history: { replaceState() {} },
        confirm() { return options.confirmResult ?? true; },
        prompt() { return options.tripName || null; },
        addEventListener(type, callback) {
            if (!windowListeners.has(type)) windowListeners.set(type, []);
            windowListeners.get(type).push(callback);
        },
        dispatchEvent(event) {
            dispatchedEvents.push(event);
            for (const callback of windowListeners.get(event.type) || []) callback(event);
        }
    };
    const sandbox = {
        console,
        CustomEvent: class CustomEvent { constructor(type, init = {}) { this.type = type; this.detail = init.detail; } },
        document,
        window,
        localStorage: fakeLocalStorage,
        URL,
        Date,
        JSON,
        Map,
        Promise,
        structuredClone,
        setTimeout(callback) {
            const id = nextTimerId++;
            timers.set(id, callback);
            timerCallbacks.set(id, callback);
            return id;
        },
        clearTimeout(id) {
            clearedTimers.add(id);
            timers.delete(id);
        },
        crypto: { randomUUID: () => 'test-token' },
        listeners,
        timers,
        timerCallbacks,
        cloudDocuments
    };
    vm.runInNewContext(source, sandbox, { filename: sourceUrl.pathname });
    sandbox.__syncTestHooks.configure = () => {
        // Test-only setup emulates the Firebase SDK having initialized.
        vm.runInNewContext('firestoreSdk = globalThis.__fakeFirestore; db = {};', sandbox);
    };
    sandbox.__fakeFirestore = firestoreSdk;
    sandbox.__localStorageMap = storage;
    sandbox.__writes = writes;
    sandbox.__cloudDocuments = cloudDocuments;
    sandbox.__listeners = listeners;
    sandbox.__clearedTimers = clearedTimers;
    sandbox.__memberList = memberList;
    sandbox.__memberStatus = memberStatus;
    sandbox.__tripSelect = tripSelect;
    sandbox.__dispatchedEvents = dispatchedEvents;
    sandbox.__deletedMemberDocs = deletedDocs;
    await sandbox.__syncTestHooks.configure();
    return sandbox;
}

async function connectAndReady(harness, user) {
    await harness.__syncTestHooks.handleUserState(user);
    const { activeOwnerUid } = harness.__syncTestHooks.getState();
    harness.__syncTestHooks.emitSnapshot(activeOwnerUid, harness.window.appData);
    assert.equal(harness.__syncTestHooks.getState().syncReady, true);
    return activeOwnerUid;
}

function saveAndGetTimer(harness, data) {
    harness.__syncTestHooks.save(data);
    return harness.__syncTestHooks.latestTimer();
}

test('le mode démo ouvre l’application sans lancer Firebase', async () => {
    const h = await makeHarness();
    const source = await readFile(sourceUrl, 'utf8');

    assert.equal(h.__syncTestHooks.shouldBypassFirebaseForDemo('https://getready.example/?demo=lisbonne'), true);
    assert.equal(h.__syncTestHooks.shouldBypassFirebaseForDemo('https://getready.example/?demo=autre'), false);
    assert.equal(h.__syncTestHooks.shouldBypassFirebaseForDemo('https://getready.example/'), false);
    assert.match(source, /if \(isDemoPreviewUrl\(window\.location\.href\)\) \{[\s\S]*?setAuthGate\('open'\);\s*\} else \{[\s\S]*?initializeFirebase\(\);/);
});

test('une sauvegarde du séjour A est invalidée lors du passage au séjour B', async () => {
    const h = await makeHarness();
    await connectAndReady(h, { uid: 'user-a', email: 'a@example.test' });
    const localEdit = { tripTitle: 'Séjour A modifié' };
    const timerId = saveAndGetTimer(h, localEdit);

    await h.__syncTestHooks.changeActiveTrip('owner-b');
    assert.ok(h.__clearedTimers.has(timerId));
    h.__syncTestHooks.runTimer(timerId); // simulate an already queued callback
    assert.equal(h.__writes.length, 0);
    assert.equal(h.__syncTestHooks.getState().activeOwnerUid, 'owner-b');
    assert.equal(h.__syncTestHooks.getState().pendingCloudSaves.get('user-a:user-a')?.data.tripTitle, 'Séjour A modifié');
});

test('deux séjours du même compte ont des contextes, brouillons et écritures séparés', async () => {
    const h = await makeHarness();
    await connectAndReady(h, { uid: 'user-a', email: 'a@example.test' });
    const legacyKey = h.__syncTestHooks.getState().activeSyncContext.key;
    await h.__syncTestHooks.changeActiveTrip('user-a', 'trip-new');
    const context = h.__syncTestHooks.getState().activeSyncContext;
    assert.notEqual(context.key, legacyKey);
    assert.equal(context.tripId, 'trip-new');
    assert.equal(context.tripRef.path, 'userTrips/user-a/trips/trip-new');
    h.__syncTestHooks.emitSnapshot('user-a', { tripTitle: 'Nouveau séjour' }, true, true, 'trip-new');
    const timerId = saveAndGetTimer(h, { tripTitle: 'Brouillon du nouveau séjour' });
    await h.__syncTestHooks.runTimer(timerId);

    assert.equal(h.__writes.at(-1).ref.path, 'userTrips/user-a/trips/trip-new');
    assert.ok(h.__localStorageMap.has('getready_local_trip_data_user-a_user-a_trip-new'));
    assert.equal(h.__localStorageMap.has('getready_local_trip_data_user-a_user-a'), false);
});

test('le séjour actif et ses données sont restaurés après rechargement', async () => {
    const first = await makeHarness();
    await connectAndReady(first, { uid: 'user-a', email: 'a@example.test' });
    await first.__syncTestHooks.changeActiveTrip('user-a', 'trip-saved');
    const savedData = { tripTitle: 'Mon séjour personnel' };
    first.__syncTestHooks.emitSnapshot('user-a', savedData, true, true, 'trip-saved');
    const storage = first.__localStorageMap;
    assert.equal(JSON.parse(storage.get('getready_active_trip_user-a'))[1], 'trip-saved');

    const cloudDocuments = new Map([['userTrips/user-a/trips/trip-saved', {
        ownerUid: 'user-a', tripId: 'trip-saved', tripTitle: savedData.tripTitle, data: savedData
    }]]);
    const reloaded = await makeHarness({
        storage,
        cloudDocuments,
        ownedTrips: [{ id: 'trip-saved', data: { tripTitle: savedData.tripTitle } }]
    });
    await reloaded.__syncTestHooks.handleUserState({ uid: 'user-a', email: 'a@example.test' });
    assert.equal(reloaded.__syncTestHooks.getState().activeTripId, 'trip-saved');
    assert.equal(reloaded.__syncTestHooks.getState().activeSyncContext.tripRef.path, 'userTrips/user-a/trips/trip-saved');
    reloaded.__syncTestHooks.emitSnapshot('user-a', savedData, true, false, 'trip-saved');
    assert.equal(reloaded.window.appData.tripTitle, savedData.tripTitle);
});

test('la création ajoute un séjour personnel vide sous son propre identifiant', async () => {
    const h = await makeHarness({ tripName: 'Voyage de printemps' });
    await connectAndReady(h, { uid: 'user-a', email: 'a@example.test' });
    await h.__syncTestHooks.createTrip();
    const tripWrite = h.__writes.find(write => write.ref.path.startsWith('userTrips/user-a/trips/'));
    const memberWrite = h.__writes.find(write => write.ref.path === tripWrite?.ref.path + '/members/user-a');
    assert.ok(tripWrite);
    assert.equal(tripWrite.data.tripTitle, 'Voyage de printemps');
    assert.equal(tripWrite.data.data.tripTitle, 'Voyage de printemps');
    assert.deepEqual(tripWrite.data.data.programme, []);
    assert.ok(memberWrite);
    assert.equal(memberWrite.data.tripId, tripWrite.data.tripId);
    assert.equal(h.__syncTestHooks.getState().activeTripId, tripWrite.data.tripId);
});

test('le nom modifié du séjour actualise immédiatement le sélecteur du compte', async () => {
    const h = await makeHarness();
    await connectAndReady(h, { uid: 'user-a', email: 'a@example.test' });
    h.__tripSelect.options = [{ value: JSON.stringify(['user-a', 'legacy']), textContent: 'Mon séjour' }];

    h.__syncTestHooks.save({ tripTitle: 'Séjour à Montréal' });

    assert.equal(h.__tripSelect.options[0].textContent, 'Séjour à Montréal');
});

test('une sauvegarde en attente ne part pas après déconnexion', async () => {
    const h = await makeHarness();
    await connectAndReady(h, { uid: 'user-a', email: 'a@example.test' });
    const timerId = saveAndGetTimer(h, { tripTitle: 'À conserver localement' });

    await h.__syncTestHooks.handleUserState(null);
    h.__syncTestHooks.runTimer(timerId);
    assert.equal(h.__writes.length, 0);
    assert.equal(h.__syncTestHooks.getState().activeUserUid, null);
    assert.equal(h.__syncTestHooks.getState().pendingCloudSaves.get('user-a:user-a')?.data.tripTitle, 'À conserver localement');
});

test('une sauvegarde du compte A ne cible pas le compte B après reconnexion', async () => {
    const h = await makeHarness();
    await connectAndReady(h, { uid: 'user-a', email: 'a@example.test' });
    const timerId = saveAndGetTimer(h, { tripTitle: 'Données du compte A' });

    await connectAndReady(h, { uid: 'user-b', email: 'b@example.test' });
    h.__syncTestHooks.runTimer(timerId);
    assert.equal(h.__writes.length, 0);
    assert.equal(h.__syncTestHooks.getState().activeUserUid, 'user-b');
    assert.ok(h.__syncTestHooks.getState().pendingCloudSaves.has('user-a:user-a'));
});

test('un ancien snapshot ne remplace pas les données après changement de séjour', async () => {
    const h = await makeHarness();
    await connectAndReady(h, { uid: 'user-a', email: 'a@example.test' });
    const oldListener = h.__listeners.find(item => item.ref.path === 'userTrips/user-a');

    await h.__syncTestHooks.changeActiveTrip('owner-b');
    h.__syncTestHooks.emitSnapshot('owner-b', { tripTitle: 'Séjour B distant' });
    assert.equal(h.window.appData.tripTitle, 'Séjour B distant');

    oldListener.next({ exists: () => true, data: () => ({ data: { tripTitle: 'Ancien séjour A' } }), metadata: { hasPendingWrites: false, fromCache: false } });
    assert.equal(h.window.appData.tripTitle, 'Séjour B distant');
});

test('un snapshot distant pendant une sauvegarde locale conserve le brouillon', async () => {
    const h = await makeHarness();
    await connectAndReady(h, { uid: 'user-a', email: 'a@example.test' });
    const localEdit = { tripTitle: 'Modification locale récente' };
    h.window.appData = localEdit;
    saveAndGetTimer(h, localEdit);

    h.__syncTestHooks.emitSnapshot('user-a', { tripTitle: 'Modification distante' });
    assert.equal(h.window.appData.tripTitle, 'Modification locale récente');
    assert.equal(h.__syncTestHooks.getState().syncReady, false);
    assert.equal(h.__syncTestHooks.getState().pendingCloudSaves.get('user-a:user-a')?.data.tripTitle, 'Modification locale récente');
});

test('deux sauvegardes du même séjour sont envoyées en série', async () => {
    const h = await makeHarness();
    await connectAndReady(h, { uid: 'user-a', email: 'a@example.test' });
    let releaseFirstWrite;
    h.__syncTestHooks.setWriteGate(new Promise(resolve => { releaseFirstWrite = resolve; }));

    const firstTimer = saveAndGetTimer(h, { tripTitle: 'Version une' });
    const firstWrite = h.__syncTestHooks.runTimer(firstTimer);
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(h.__writes.length, 1);

    const secondTimer = saveAndGetTimer(h, { tripTitle: 'Version deux' });
    const secondWrite = h.__syncTestHooks.runTimer(secondTimer);
    assert.equal(h.__writes.length, 1);

    releaseFirstWrite();
    await Promise.all([firstWrite, secondWrite]);
    h.__syncTestHooks.setWriteGate(null);
    assert.equal(h.__writes.length, 2);
    assert.equal(h.__writes[0].data.data.tripTitle, 'Version une');
    assert.equal(h.__writes[1].data.data.tripTitle, 'Version deux');
});

test('un brouillon local invalidé reste récupérable pour le même compte et séjour', async () => {
    const h = await makeHarness();
    await connectAndReady(h, { uid: 'user-a', email: 'a@example.test' });
    const localEdit = { tripTitle: 'Brouillon A à récupérer', notes: ['garder'] };
    const timerId = saveAndGetTimer(h, localEdit);

    await h.__syncTestHooks.changeActiveTrip('owner-b');
    h.__syncTestHooks.emitSnapshot('owner-b', { tripTitle: 'Séjour B' });
    await h.__syncTestHooks.changeActiveTrip('user-a');

    assert.equal(h.window.appData.tripTitle, 'Brouillon A à récupérer');
    assert.deepEqual(h.window.appData.notes, ['garder']);
    assert.ok(h.__clearedTimers.has(timerId));
    assert.ok(h.__localStorageMap.has('getready_pending_cloud_save_user-a_user-a'));
});

test('A — choisir le cloud invalide le minuteur local et conserve la version distante', async () => {
    const h = await makeHarness();
    await connectAndReady(h, { uid: 'user-a', email: 'a@example.test' });
    const localEdit = { tripTitle: 'Brouillon local obsolète' };
    h.window.appData = localEdit;
    const timerId = saveAndGetTimer(h, localEdit);

    h.__syncTestHooks.emitSnapshot('user-a', { tripTitle: 'Version distante choisie' });
    assert.equal(h.__syncTestHooks.getState().syncReady, false);
    assert.ok(h.__syncTestHooks.getState().pendingCloudData);

    h.__syncTestHooks.loadRemoteData();
    assert.equal(h.window.appData.tripTitle, 'Version distante choisie');
    h.__syncTestHooks.runTimer(timerId);
    await new Promise(resolve => setImmediate(resolve));

    assert.equal(h.__writes.length, 0);
    assert.equal(h.window.appData.tripTitle, 'Version distante choisie');
    assert.equal(h.__syncTestHooks.getState().pendingCloudSaves.has('user-a:user-a'), false);
    const archivedCandidate = JSON.parse(h.__localStorageMap.get('getready_pending_cloud_save_user-a_user-a'));
    assert.equal(archivedCandidate.disposition, 'remote-selected');
    assert.equal(archivedCandidate.data.tripTitle, 'Brouillon local obsolète');
    assert.equal(h.__syncTestHooks.getCloudData('user-a').data.tripTitle, 'Version distante choisie');
});

test('A bis — le choix distant est réécrit après une sauvegarde locale déjà partie', async () => {
    const h = await makeHarness();
    await connectAndReady(h, { uid: 'user-a', email: 'a@example.test' });
    let finishLocalWrite;
    h.__syncTestHooks.setWriteGate(new Promise(resolve => { finishLocalWrite = resolve; }));
    const localEdit = { tripTitle: 'Écriture locale déjà partie' };
    h.window.appData = localEdit;
    const timerId = saveAndGetTimer(h, localEdit);
    const localWrite = h.__syncTestHooks.runTimer(timerId);
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(h.__writes.length, 1);

    h.__syncTestHooks.emitSnapshot('user-a', { tripTitle: 'Version distante choisie' });
    h.__syncTestHooks.loadRemoteData();
    h.__syncTestHooks.setWriteGate(null);
    finishLocalWrite();
    await localWrite;
    await new Promise(resolve => setImmediate(resolve));
    await new Promise(resolve => setImmediate(resolve));

    assert.equal(h.window.appData.tripTitle, 'Version distante choisie');
    assert.equal(h.__writes.length, 2);
    assert.equal(h.__writes[0].data.data.tripTitle, 'Écriture locale déjà partie');
    assert.equal(h.__writes[1].data.data.tripTitle, 'Version distante choisie');
    assert.equal(h.__syncTestHooks.getCloudData('user-a').data.tripTitle, 'Version distante choisie');
});

test('B — une édition avant le snapshot initial reste locale et déclenche le choix de versions', async () => {
    const h = await makeHarness();
    await h.__syncTestHooks.handleUserState({ uid: 'user-a', email: 'a@example.test' });
    assert.equal(h.__syncTestHooks.getState().syncReady, false);

    const localEdit = { tripTitle: 'Édition avant synchronisation' };
    h.window.appData = localEdit;
    const timerId = saveAndGetTimer(h, localEdit);
    assert.equal(timerId, undefined); // recorded, deliberately not scheduled

    h.__syncTestHooks.emitSnapshot('user-a', { tripTitle: 'Version distante initiale' });
    assert.equal(h.window.appData.tripTitle, 'Édition avant synchronisation');
    assert.equal(h.__syncTestHooks.getState().syncReady, false);
    assert.equal(h.__syncTestHooks.getState().pendingCloudData.data.tripTitle, 'Version distante initiale');
    assert.equal(h.__writes.length, 0);
    assert.equal(h.__syncTestHooks.getState().pendingCloudSaves.get('user-a:user-a')?.data.tripTitle, 'Édition avant synchronisation');
    assert.equal(JSON.parse(h.__localStorageMap.get('getready_pending_cloud_save_user-a_user-a')).data.tripTitle, 'Édition avant synchronisation');
});

test('C — une édition initiale reste associée au séjour A après le passage au séjour B', async () => {
    const h = await makeHarness();
    await h.__syncTestHooks.handleUserState({ uid: 'user-a', email: 'a@example.test' });
    h.window.appData = { tripTitle: 'Brouillon du séjour A' };
    saveAndGetTimer(h, h.window.appData);

    await h.__syncTestHooks.changeActiveTrip('owner-b');
    h.window.appData = { tripTitle: 'Autre édition pendant le chargement de B' };
    saveAndGetTimer(h, h.window.appData);
    h.__syncTestHooks.emitSnapshot('owner-b', { tripTitle: 'Séjour B distant' });

    assert.equal(h.window.appData.tripTitle, 'Séjour B distant');
    assert.equal(h.__writes.length, 0);
    assert.equal(h.__syncTestHooks.getState().pendingCloudSaves.get('user-a:user-a')?.data.tripTitle, 'Autre édition pendant le chargement de B');
    assert.equal(h.__syncTestHooks.getState().pendingCloudSaves.has('user-a:owner-b'), false);
});

test('D — un snapshot local retardé ne réintroduit pas le brouillon après le choix distant', async () => {
    const h = await makeHarness();
    await connectAndReady(h, { uid: 'user-a', email: 'a@example.test' });
    const localEdit = { tripTitle: 'Ancien brouillon local' };
    h.window.appData = localEdit;
    saveAndGetTimer(h, localEdit);
    h.__syncTestHooks.emitSnapshot('user-a', { tripTitle: 'Version distante validée' });
    h.__syncTestHooks.loadRemoteData();

    h.__syncTestHooks.emitSnapshot('user-a', { tripTitle: 'Ancien brouillon local' }, true, false);
    assert.equal(h.window.appData.tripTitle, 'Version distante validée');
    assert.equal(h.__syncTestHooks.getState().syncReady, true);
    assert.equal(h.__syncTestHooks.getCloudData('user-a').data.tripTitle, 'Version distante validée');
});

test('un brouillon pending est restauré après un redémarrage', async () => {
    const first = await makeHarness();
    await connectAndReady(first, { uid: 'user-a', email: 'a@example.test' });

    const localEdit = {
        tripTitle: 'Brouillon restauré après redémarrage',
        notes: ['ne pas perdre']
    };

    saveAndGetTimer(first, localEdit);

    const storage = first.__localStorageMap;
    assert.ok(storage.has('getready_pending_cloud_save_user-a_user-a'));

    const second = await makeHarness({ storage });
    await second.__syncTestHooks.handleUserState({ uid: 'user-a', email: 'a@example.test' });

    const ownerUid = second.__syncTestHooks.getState().activeOwnerUid;
    second.__syncTestHooks.emitSnapshot(ownerUid, { tripTitle: 'Version distante différente' });

    assert.equal(second.window.appData.tripTitle, localEdit.tripTitle);
    assert.deepEqual(second.window.appData.notes, ['ne pas perdre']);
    assert.equal(second.__syncTestHooks.getState().pendingCloudSaves.get('user-a:user-a')?.data.tripTitle, localEdit.tripTitle);
    assert.equal(second.__syncTestHooks.getState().syncReady, false);
    assert.ok(second.__syncTestHooks.getState().pendingCloudData);
});

test('un brouillon remote-selected ne réapparaît pas après un redémarrage', async () => {
    const first = await makeHarness();
    await connectAndReady(first, { uid: 'user-a', email: 'a@example.test' });

    const localEdit = { tripTitle: 'Brouillon local écarté' };
    saveAndGetTimer(first, localEdit);

    first.__syncTestHooks.emitSnapshot('user-a', {
        tripTitle: 'Version distante à conserver'
    });
    first.__syncTestHooks.loadRemoteData();

    const storage = first.__localStorageMap;
    const cloudDocuments = first.__cloudDocuments;
    const saved = JSON.parse(storage.get('getready_pending_cloud_save_user-a_user-a'));

    assert.equal(saved.disposition, 'remote-selected');

    const second = await makeHarness({ storage, cloudDocuments });
    second.window.appData = JSON.parse(storage.get('voyage_data'));
    await second.__syncTestHooks.handleUserState({ uid: 'user-a', email: 'a@example.test' });

    const ownerUid = second.__syncTestHooks.getState().activeOwnerUid;
    second.__syncTestHooks.emitSnapshot(ownerUid, {
        tripTitle: 'Version distante à conserver'
    });

    assert.equal(second.window.appData.tripTitle, 'Version distante à conserver');
    assert.equal(second.__syncTestHooks.getState().pendingCloudSaves.has('user-a:user-a'), false);
});

test('une sauvegarde échouée est réessayée au retour de la connexion', async () => {
    const h = await makeHarness();
    await connectAndReady(h, { uid: 'user-a', email: 'a@example.test' });
    const localEdit = { tripTitle: 'À synchroniser après reconnexion' };
    h.__syncTestHooks.setWriteGate(Promise.reject(new Error('offline')));
    const firstTimer = saveAndGetTimer(h, localEdit);

    await h.__syncTestHooks.runTimer(firstTimer);
    assert.equal(h.__writes.length, 1);
    assert.equal(h.__syncTestHooks.getState().pendingCloudSaves.get('user-a:user-a')?.data.tripTitle, localEdit.tripTitle);

    h.__syncTestHooks.setWriteGate(null);
    h.__syncTestHooks.dispatchOnline();
    const retryTimer = h.__syncTestHooks.latestTimer();
    assert.ok(retryTimer);
    await h.__syncTestHooks.runTimer(retryTimer);

    assert.equal(h.__writes.length, 2);
    assert.equal(h.__syncTestHooks.getCloudData('user-a').data.tripTitle, localEdit.tripTitle);
    assert.equal(h.__syncTestHooks.getState().pendingCloudSaves.has('user-a:user-a'), false);
});

test('le retour de la connexion ne contourne pas le choix local/cloud en attente', async () => {
    const h = await makeHarness();
    await connectAndReady(h, { uid: 'user-a', email: 'a@example.test' });
    const localEdit = { tripTitle: 'Brouillon à faire choisir' };
    const saveTimer = saveAndGetTimer(h, localEdit);
    h.__syncTestHooks.emitSnapshot('user-a', { tripTitle: 'Version distante' });
    assert.equal(h.__syncTestHooks.getState().syncReady, false);

    h.__syncTestHooks.dispatchOnline();
    assert.equal(h.__syncTestHooks.latestTimer(), saveTimer);
    h.__syncTestHooks.runTimer(saveTimer);
    await new Promise(resolve => setImmediate(resolve));

    assert.equal(h.__writes.length, 0);
    assert.equal(h.__syncTestHooks.getState().pendingCloudSaves.get('user-a:user-a')?.data.tripTitle, localEdit.tripTitle);
});

test('les données locales d’un compte ne sont pas réutilisées par un autre après rechargement', async () => {
    const first = await makeHarness();
    await connectAndReady(first, { uid: 'user-a', email: 'a@example.test' });
    first.window.appData = { tripTitle: 'Données privées du compte A' };
    first.__syncTestHooks.save(first.window.appData);

    const second = await makeHarness({ storage: first.__localStorageMap });
    second.window.appData = { tripTitle: 'Données privées du compte A' };
    await second.__syncTestHooks.handleUserState({ uid: 'user-b', email: 'b@example.test' });

    assert.equal(second.window.appData.tripTitle, 'Données neutres');
    assert.equal(second.__syncTestHooks.getState().appDataContextKey, null);
});

test('les données locales d’un même séjour sont restaurées après rechargement', async () => {
    const first = await makeHarness();
    await connectAndReady(first, { uid: 'user-a', email: 'a@example.test' });
    const localEdit = { tripTitle: 'Brouillon local du séjour A' };
    first.window.appData = localEdit;
    first.__syncTestHooks.save(localEdit);

    const second = await makeHarness({ storage: first.__localStorageMap });
    second.window.appData = { tripTitle: 'Ancienne valeur globale' };
    await second.__syncTestHooks.handleUserState({ uid: 'user-a', email: 'a@example.test' });

    assert.equal(second.window.appData.tripTitle, localEdit.tripTitle);
    assert.equal(second.__syncTestHooks.getState().appDataContextKey, 'user-a:user-a');
});

test('le changement de séjour masque les données précédentes et restaure la copie du séjour choisi', async () => {
    const h = await makeHarness();
    await connectAndReady(h, { uid: 'user-a', email: 'a@example.test' });
    const tripAData = { tripTitle: 'Brouillon local du séjour A' };
    h.window.appData = tripAData;
    h.__syncTestHooks.save(tripAData);

    await h.__syncTestHooks.changeActiveTrip('owner-b');
    assert.equal(h.window.appData.tripTitle, 'Données neutres');
    h.__syncTestHooks.emitSnapshot('owner-b', { tripTitle: 'Séjour B distant' });
    assert.equal(h.window.appData.tripTitle, 'Séjour B distant');

    await h.__syncTestHooks.changeActiveTrip('user-a');
    assert.equal(h.window.appData.tripTitle, tripAData.tripTitle);
});

test('le Dashboard reçoit uniquement les séjours du compte courant renvoyés par les memberships', async () => {
    const sharedPath = 'userTrips/owner-b/trips/trip-b';
    const h = await makeHarness({
        memberDocs: new Map([['__collectionGroup__:members', [
            { id: 'member-a', ref: { path: `${sharedPath}/members/user-a` }, data: { uid: 'user-a', ownerUid: 'owner-b', tripId: 'trip-b', tripTitle: 'Porto partagé' } }
        ]]]),
        cloudDocuments: new Map([[sharedPath, {
            ownerUid: 'owner-b', tripId: 'trip-b', tripTitle: 'Porto en famille',
            data: { tripTitle: 'Porto en famille', tripStart: '2027-06-01', tripEnd: '2027-06-04', programme: [{ ville: 'Porto' }] }
        }]])
    });

    await h.__syncTestHooks.handleUserState({ uid: 'user-a', email: 'a@example.test' });
    const dashboard = h.__syncTestHooks.publishedDashboardTrips();
    const sharedTrip = dashboard.trips.find(trip => trip.ownerUid === 'owner-b' && trip.tripId === 'trip-b');

    assert.ok(sharedTrip);
    assert.equal(sharedTrip.title, 'Porto en famille');
    assert.equal(sharedTrip.tripStart, '2027-06-01');
    assert.equal(sharedTrip.tripEnd, '2027-06-04');
    assert.equal(sharedTrip.destination, 'Porto');
    assert.equal(sharedTrip.isOwner, false);
    assert.equal(dashboard.selected.ownerUid, 'owner-b');
    assert.equal(dashboard.trips.some(trip => trip.ownerUid === 'unrelated-user'), false);
    assert.equal(dashboard.trips.some(trip => trip.ownerUid === 'user-a' && trip.tripId === 'legacy'), false);
});

test('la liste des membres affiche des libellés échappés et permet de retirer un membre', async () => {
    const memberDocs = new Map([['userTrips/user-a/members', [
        { id: 'user-a', data: { uid: 'user-a', ownerUid: 'user-a', role: 'owner', email: 'owner@example.test' } },
        { id: 'member-b', data: { uid: 'member-b', ownerUid: 'user-a', role: 'editor', email: '<ami@example.test>' } }
    ]]]);
    const h = await makeHarness({ memberDocs });
    await connectAndReady(h, { uid: 'user-a', email: 'owner@example.test' });
    await h.__syncTestHooks.loadMembers();

    assert.match(h.__memberList.innerHTML, /owner@example\.test/);
    assert.match(h.__memberList.innerHTML, /&lt;ami@example\.test&gt;/);
    assert.match(h.__memberList.innerHTML, /Organisateur/);
    assert.doesNotMatch(h.__memberList.innerHTML, /data-member-uid="user-a"/);

    await h.__syncTestHooks.removeMember('member-b');
    assert.deepEqual(h.__deletedMemberDocs, ['userTrips/user-a/members/member-b']);
    await h.__syncTestHooks.loadMembers();
    assert.doesNotMatch(h.__memberList.innerHTML, /member-b/);
});

test('un membre ne peut pas retirer d’autres membres depuis son propre contexte', async () => {
    const h = await makeHarness();
    await connectAndReady(h, { uid: 'user-a', email: 'a@example.test' });
    await h.__syncTestHooks.changeActiveTrip('owner-b');

    await h.__syncTestHooks.removeMember('member-c');

    assert.deepEqual(h.__deletedMemberDocs, []);
});

test('les outils de partage déplacés dans « Partager le séjour » restent branchés sans bloquer la connexion', async () => {
    const syncSource = await readFile(sourceUrl, 'utf8');
    const start = syncSource.indexOf('function createAccountPanel() {');
    const end = syncSource.indexOf('\nfunction setStatus(', start);
    const body = syncSource.slice(start, end);
    const moved = body.indexOf('sharePanel.append(shareTools)');
    assert.ok(moved > 0, 'la section de partage reçoit les outils');
    // Après le déplacement, ces boutons ne sont plus dans `panel` : les y chercher renvoyait null et
    // arrêtait le script avant initializeFirebase().
    for (const id of ['cloud-share-tools', 'cloud-create-invite', 'cloud-copy-invite', 'cloud-members-refresh', 'cloud-members-list', 'cloud-invite-email']) {
        assert.doesNotMatch(body.slice(moved), new RegExp(`panel\\.querySelector\\('#${id}'\\)`), id);
    }
    assert.match(body, /inPanels\('#cloud-create-invite'\)\.addEventListener\('click', createInvite\)/);
});

// ——— Lot 0.5 · C2 et M11 (audit du 06/12/2026) ———
// Ces tests ont d’abord reproduit les bugs (marqués « expectFailure » à l’étape 1 du lot 0.5), puis sont
// passés au vert avec la correction de l’étape 2 : ce sont désormais des tests de non-régression ordinaires.
// Les garde-fous empêchent une correction qui perdrait la version d’un autre membre ou renverrait en boucle
// une modification refusée.
// La séquence d’instantanés imite le vrai SDK. Refus, vérifié dans l’émulateur
// (tests/emulator/firestore-sdk-echo.test.mjs) : écho local, promesse rejetée, retour à la version du serveur.
// Écriture acceptée : écho local, promesse résolue, puis instantané confirmé par le serveur.

const USER_A = { uid: 'user-a', email: 'a@example.test' };
const LOCAL_ECHO = { hasPendingWrites: true, fromCache: false };
const FROM_SERVER = { hasPendingWrites: false, fromCache: false };

function deferred() {
    let resolve;
    let reject;
    const promise = new Promise((res, rej) => { resolve = res; reject = rej; });
    return { promise, resolve, reject };
}

function flushMicrotasks() {
    return new Promise(resolve => setImmediate(resolve));
}

function syncStates(harness) {
    return harness.__dispatchedEvents.filter(event => event.type === 'getready:sync-status').map(event => event.detail.state);
}

// Journal local du brouillon cloud (getready_pending_cloud_save_*) du séjour historique de USER_A.
function pendingJournal(harness) {
    return JSON.parse(harness.__localStorageMap.get('getready_pending_cloud_save_user-a_user-a'));
}

// Refus définitif du serveur, tel que le renvoie le vrai SDK quand les règles bloquent l’écriture.
function permissionDenied() {
    return Object.assign(new Error('Missing or insufficient permissions.'), { code: 'permission-denied' });
}

// Lance tous les minuteurs en attente (délai de 350 ms écoulé) ; la promesse se résout quand leurs envois sont finis.
function runPendingTimers(harness) {
    return Promise.all([...harness.timers.keys()].map(id => harness.__syncTestHooks.runTimer(id)));
}

// Reproduit saveToLocalStorage() de js/app.js : copie locale, puis envoi d’une copie à saveToCloud().
function editLikeApp(harness, data) {
    const serialized = JSON.stringify(data);
    harness.window.appData = JSON.parse(serialized);
    harness.__localStorageMap.set('voyage_data', serialized);
    harness.__localStorageMap.set('voyage_japon_data', serialized);
    harness.__syncTestHooks.save(JSON.parse(serialized));
    return harness.__syncTestHooks.latestTimer();
}

test('C2 — une écriture refusée par Firebase ne fait pas disparaître la modification', async () => {
    const h = await makeHarness();
    h.window.appData = { tripTitle: 'Version enregistrée' };
    await connectAndReady(h, USER_A);
    const server = deferred();
    h.__syncTestHooks.setWriteGate(server.promise);

    const edit = { tripTitle: 'Modification que le serveur va refuser', notes: ['à ne pas perdre'] };
    const sending = h.__syncTestHooks.runTimer(editLikeApp(h, edit));
    await flushMicrotasks();
    assert.equal(h.__writes.length, 1, 'l’écriture est partie');

    // Comme le vrai SDK : 1) écho local, 2) promesse rejetée, 3) retour à la version du serveur.
    h.__syncTestHooks.emitSnapshot('user-a', edit, true, false, 'legacy', LOCAL_ECHO);
    // Hors ligne, le vrai SDK livre l’écho tout de suite alors que la promesse de setDoc reste en attente :
    // tant que le serveur n’a pas répondu, rien n’est réglé ni annoncé comme synchronisé.
    assert.equal(pendingJournal(h).disposition, 'pending', 'l’écho local ne règle pas le brouillon');
    assert.ok(h.__syncTestHooks.getState().pendingCloudSaves.has('user-a:user-a'), 'le brouillon reste en mémoire jusqu’à la réponse du serveur');
    assert.notEqual(syncStates(h).at(-1), 'success', 'l’écho local n’affiche pas « synchronisé »');
    const statesBeforeRejection = syncStates(h).length;
    server.reject(permissionDenied());
    await sending;
    h.__syncTestHooks.emitSnapshot('user-a', { tripTitle: 'Version enregistrée' }, true, false, 'legacy', FROM_SERVER);
    h.__syncTestHooks.setWriteGate(null);

    assert.equal(h.window.appData.tripTitle, edit.tripTitle, 'la modification non confirmée reste affichée');
    assert.equal(JSON.parse(h.__localStorageMap.get('voyage_data')).tripTitle, edit.tripTitle, 'voyage_data n’est pas écrasé');
    assert.equal(JSON.parse(h.__localStorageMap.get('getready_local_trip_data_user-a_user-a')).tripTitle, edit.tripTitle, 'la copie locale du séjour n’est pas écrasée');
    const journal = pendingJournal(h);
    assert.equal(journal.disposition, 'pending', 'le brouillon reste à synchroniser, même après un rechargement');
    assert.equal(journal.data.tripTitle, edit.tripTitle);
    assert.ok(syncStates(h).slice(statesBeforeRejection).includes('error'), 'le refus du serveur est signalé');
    // Décision du responsable du projet : l’erreur reste affichée. Ici, l’instantané d’annulation est identique
    // à la dernière version déjà reçue du serveur : il est obsolète, donc pas de faux choix « Deux versions… ».
    // S’il portait une version écrite entre-temps par un autre membre (le SDK relit son cache, tenu à jour par
    // l’écoute), ce serait un vrai conflit : voir les tests « … si l’annulation porte la version d’un autre membre ».
    assert.equal(syncStates(h).at(-1), 'error', 'l’erreur reste affichée après le retour à la version du serveur');
    assert.equal(h.__syncTestHooks.getState().pendingCloudData, null, 'aucun faux choix « Deux versions… » après un refus');
});

test('C2 — un refus est signalé même si une nouvelle saisie a été tapée entre-temps', async () => {
    const h = await makeHarness();
    h.window.appData = { tripTitle: 'Version enregistrée' };
    await connectAndReady(h, USER_A);
    const server = deferred();
    h.__syncTestHooks.setWriteGate(server.promise);

    // Saisie 1 : envoyée, puis refusée par le serveur.
    const firstInput = { tripTitle: 'Saisie 1 refusée' };
    const sending = h.__syncTestHooks.runTimer(editLikeApp(h, firstInput));
    await flushMicrotasks();
    h.__syncTestHooks.emitSnapshot('user-a', firstInput, true, false, 'legacy', LOCAL_ECHO);

    // Saisie 2 : tapée avant le refus de la saisie 1 (son envoi attend le délai de 350 ms).
    const secondInput = { tripTitle: 'Saisie 2 tapée avant le refus' };
    editLikeApp(h, secondInput);

    const statesBeforeRejection = syncStates(h).length;
    server.reject(permissionDenied());
    await sending;
    h.__syncTestHooks.emitSnapshot('user-a', { tripTitle: 'Version enregistrée' }, true, false, 'legacy', FROM_SERVER);
    h.__syncTestHooks.setWriteGate(null);

    assert.ok(syncStates(h).slice(statesBeforeRejection).includes('error'), 'le refus de la saisie 1 est signalé');
    assert.equal(h.window.appData.tripTitle, secondInput.tripTitle, 'la saisie 2 reste affichée');
    const journal = pendingJournal(h);
    assert.equal(journal.disposition, 'pending', 'la saisie 2 reste à synchroniser');
    assert.equal(journal.data.tripTitle, secondInput.tripTitle);
    assert.equal(h.__syncTestHooks.getState().pendingCloudData, null, 'aucun faux choix « Deux versions… » après le refus');
    assert.notEqual(syncStates(h).at(-1), 'success', 'l’appli n’affiche pas « synchronisé » après un refus');
});

// Garde-fou (passe aujourd’hui) : il empêche une correction de C2 qui ignorerait tout instantané après un refus.
// Au refus, le SDK relit le document depuis son cache, que l’écoute a tenu à jour : si un autre membre a écrit
// pendant l’envoi refusé, l’instantané d’annulation porte SA version. L’ignorer, puis envoyer la saisie 2
// (setDoc réécrit tout le document), effacerait sa modification sans bruit.
test('C2 — après un refus, si l’annulation porte la version d’un autre membre, le conflit est proposé', async () => {
    const h = await makeHarness();
    h.window.appData = { tripTitle: 'Version enregistrée' };
    await connectAndReady(h, USER_A);
    const server = deferred();
    h.__syncTestHooks.setWriteGate(server.promise);

    const firstInput = { tripTitle: 'Saisie 1 refusée' };
    const sending = h.__syncTestHooks.runTimer(editLikeApp(h, firstInput));
    await flushMicrotasks();
    h.__syncTestHooks.emitSnapshot('user-a', firstInput, true, false, 'legacy', LOCAL_ECHO);
    const secondInput = { tripTitle: 'Saisie 2 tapée avant le refus' };
    editLikeApp(h, secondInput);
    server.reject(permissionDenied());
    await sending;

    const fromOtherMember = { tripTitle: 'Modification d’un autre membre' };
    h.__syncTestHooks.emitSnapshot('user-a', fromOtherMember, true, true, 'legacy', FROM_SERVER);
    h.__syncTestHooks.setWriteGate(null);

    assert.equal(h.window.appData.tripTitle, secondInput.tripTitle, 'la saisie 2 reste affichée');
    assert.equal(h.__syncTestHooks.getState().pendingCloudData?.data.tripTitle, fromOtherMember.tripTitle, 'le vrai conflit avec l’autre membre est proposé');
    await runPendingTimers(h);
    await flushMicrotasks();
    assert.equal(h.__writes.length, 1, 'aucune écriture n’écrase la version de l’autre membre');
});

test('C2 — refus sans nouvelle saisie : si l’annulation porte la version d’un autre membre, le conflit est proposé', async () => {
    const h = await makeHarness();
    h.window.appData = { tripTitle: 'Version enregistrée' };
    await connectAndReady(h, USER_A);
    const server = deferred();
    h.__syncTestHooks.setWriteGate(server.promise);

    const edit = { tripTitle: 'Modification refusée' };
    const sending = h.__syncTestHooks.runTimer(editLikeApp(h, edit));
    await flushMicrotasks();
    h.__syncTestHooks.emitSnapshot('user-a', edit, true, false, 'legacy', LOCAL_ECHO);
    server.reject(permissionDenied());
    await sending;
    const fromOtherMember = { tripTitle: 'Modification d’un autre membre' };
    h.__syncTestHooks.emitSnapshot('user-a', fromOtherMember, true, true, 'legacy', FROM_SERVER);
    h.__syncTestHooks.setWriteGate(null);

    assert.equal(h.window.appData.tripTitle, edit.tripTitle, 'la modification refusée reste affichée face à la version de l’autre membre');
    assert.equal(h.__syncTestHooks.getState().pendingCloudData?.data.tripTitle, fromOtherMember.tripTitle, 'le vrai conflit avec l’autre membre est proposé');
});

test('C2 — si le délai de 350 ms expire avant le refus, la modification refusée n’est pas renvoyée', async () => {
    const h = await makeHarness();
    h.window.appData = { tripTitle: 'Version enregistrée' };
    await connectAndReady(h, USER_A);
    const server = deferred();
    h.__syncTestHooks.setWriteGate(server.promise);

    const edit = { tripTitle: 'Modification refusée lentement' };
    const sending = h.__syncTestHooks.runTimer(editLikeApp(h, edit));
    await flushMicrotasks();
    h.__syncTestHooks.emitSnapshot('user-a', edit, true, false, 'legacy', LOCAL_ECHO);

    // Le serveur met plus de 350 ms à refuser : les minuteurs en attente expirent avant sa réponse.
    const expiredTimers = runPendingTimers(h);
    await flushMicrotasks();
    server.reject(permissionDenied());
    await sending;
    await expiredTimers;
    await flushMicrotasks();
    h.__syncTestHooks.emitSnapshot('user-a', { tripTitle: 'Version enregistrée' }, true, false, 'legacy', FROM_SERVER);
    h.__syncTestHooks.setWriteGate(null);
    // Un refus définitif ne se réessaie pas tout seul : rien n’est reprogrammé après le retour à la version du serveur,
    // même en plusieurs temps (minuteur d’attente puis délai de 350 ms) : on vide les minuteurs plusieurs fois.
    for (let i = 0; i < 5 && h.timers.size > 0; i++) {
        await runPendingTimers(h);
        await flushMicrotasks();
    }

    assert.equal(h.__writes.length, 1, 'la modification refusée n’est envoyée qu’une fois');
});

test('M11 — après la reprise d’un brouillon, la modification d’un autre membre ne crée pas de faux conflit', async () => {
    // 1) Cas réel : la modification a été envoyée et enregistrée par le serveur, mais l’onglet a été fermé
    //    avant la confirmation. Son journal est donc resté « pending » (l’envoi lui-même n’est pas simulé).
    const first = await makeHarness();
    first.window.appData = { tripTitle: 'Version enregistrée' };
    await connectAndReady(first, USER_A);
    const draft = { tripTitle: 'Brouillon repris au redémarrage' };
    editLikeApp(first, draft);

    // 2) Au redémarrage, le brouillon est repris ; le serveur a déjà cette version, il est donc réglé.
    const second = await makeHarness({ storage: first.__localStorageMap });
    await second.__syncTestHooks.handleUserState(USER_A);
    assert.equal(second.window.appData.tripTitle, draft.tripTitle);
    second.__syncTestHooks.emitSnapshot('user-a', draft, true, true, 'legacy', FROM_SERVER);
    assert.equal(second.__syncTestHooks.getState().syncReady, true);
    assert.equal(second.__syncTestHooks.getState().pendingCloudSaves.has('user-a:user-a'), false, 'le brouillon est réglé');

    // 3) Un autre membre modifie ensuite le séjour.
    const fromOtherMember = { tripTitle: 'Modification d’un autre membre' };
    second.__syncTestHooks.emitSnapshot('user-a', fromOtherMember, true, true, 'legacy', FROM_SERVER);

    assert.equal(second.window.appData.tripTitle, fromOtherMember.tripTitle, 'la modification de l’autre membre est appliquée');
    assert.equal(second.__syncTestHooks.getState().syncReady, true, 'la synchronisation reste active');
    assert.equal(second.__syncTestHooks.getState().pendingCloudData, null, 'aucun choix « Deux versions… » n’est demandé');
});

test('M11 — après « Charger le séjour depuis le cloud » au redémarrage, la modification d’un autre membre est appliquée', async () => {
    // 1) Une modification reste en brouillon (journal « pending ») quand l’onglet est fermé.
    const first = await makeHarness();
    first.window.appData = { tripTitle: 'Version enregistrée' };
    await connectAndReady(first, USER_A);
    const draft = { tripTitle: 'Brouillon repris au redémarrage' };
    editLikeApp(first, draft);

    // 2) Au redémarrage, le serveur a une autre version : l’appli demande de choisir, et l’utilisateur
    //    clique sur « Charger le séjour depuis le cloud ».
    const second = await makeHarness({ storage: first.__localStorageMap });
    await second.__syncTestHooks.handleUserState(USER_A);
    assert.equal(second.window.appData.tripTitle, draft.tripTitle);
    const serverVersion = { tripTitle: 'Version du serveur, différente' };
    second.__syncTestHooks.emitSnapshot('user-a', serverVersion, true, true, 'legacy', FROM_SERVER);
    assert.ok(second.__syncTestHooks.getState().pendingCloudData, 'le choix entre les deux versions est proposé');
    second.__syncTestHooks.loadRemoteData();
    assert.equal(second.window.appData.tripTitle, serverVersion.tripTitle, 'la version du cloud est chargée');

    // 3) Un autre membre modifie ensuite le séjour.
    const fromOtherMember = { tripTitle: 'Modification d’un autre membre' };
    second.__syncTestHooks.emitSnapshot('user-a', fromOtherMember, true, true, 'legacy', FROM_SERVER);

    assert.equal(second.window.appData.tripTitle, fromOtherMember.tripTitle, 'après le choix du cloud, la modification de l’autre membre est appliquée');
    assert.equal(second.__syncTestHooks.getState().pendingCloudData, null, 'aucun choix « Deux versions… » n’est demandé');
    assert.equal(second.__syncTestHooks.getState().syncReady, true, 'la synchronisation reste active');
});

test('M11 — pendant une saisie rapide, la confirmation de l’écriture précédente ne crée pas de faux conflit', async () => {
    const h = await makeHarness();
    h.window.appData = { tripTitle: 'Version enregistrée' };
    await connectAndReady(h, USER_A);
    const server = deferred();
    h.__syncTestHooks.setWriteGate(server.promise);

    // Saisie 1 : envoyée, en attente de la réponse du serveur.
    const firstInput = { tripTitle: 'Saisie 1' };
    const sending = h.__syncTestHooks.runTimer(editLikeApp(h, firstInput));
    await flushMicrotasks();
    h.__syncTestHooks.emitSnapshot('user-a', firstInput, true, false, 'legacy', LOCAL_ECHO);

    // Saisie 2 : tapée avant la réponse du serveur (son envoi attend le délai de 350 ms).
    const secondInput = { tripTitle: 'Saisie 2' };
    editLikeApp(h, secondInput);

    // Le serveur confirme la saisie 1. Dans le vrai SDK, updatedAt (null dans l’écho) reçoit alors l’heure du
    // serveur, d’où un nouvel instantané. updatedAt n’est pas simulé ici : l’appli ne le lit jamais.
    server.resolve();
    await sending;
    h.__syncTestHooks.emitSnapshot('user-a', firstInput, true, true, 'legacy', FROM_SERVER);
    h.__syncTestHooks.setWriteGate(null);

    const state = h.__syncTestHooks.getState();
    assert.equal(h.window.appData.tripTitle, secondInput.tripTitle, 'la saisie la plus récente reste affichée');
    assert.equal(state.syncReady, true, 'la synchronisation n’est pas bloquée');
    assert.equal(state.pendingCloudData, null, 'aucun choix « Deux versions… » entre ses propres saisies');
    assert.equal(state.pendingCloudSaves.get('user-a:user-a')?.data.tripTitle, secondInput.tripTitle, 'la saisie 2 reste à envoyer');

    // La saisie 2 part ensuite réellement, puis le serveur la confirme.
    const secondTimer = h.__syncTestHooks.latestTimer();
    assert.ok(secondTimer, 'l’envoi de la saisie 2 est programmé');
    const secondServer = deferred();
    h.__syncTestHooks.setWriteGate(secondServer.promise);
    const sendingSecond = h.__syncTestHooks.runTimer(secondTimer);
    await flushMicrotasks();
    assert.equal(h.__writes.length, 2, 'la saisie 2 est envoyée');
    assert.equal(h.__writes.at(-1).data.data.tripTitle, secondInput.tripTitle, 'la dernière écriture porte la saisie 2');
    h.__syncTestHooks.emitSnapshot('user-a', secondInput, true, false, 'legacy', LOCAL_ECHO);
    secondServer.resolve();
    await sendingSecond;
    h.__syncTestHooks.emitSnapshot('user-a', secondInput, true, true, 'legacy', FROM_SERVER);
    h.__syncTestHooks.setWriteGate(null);

    assert.equal(pendingJournal(h).disposition, 'synced', 'la saisie 2 est réglée une fois confirmée');
    assert.equal(h.__syncTestHooks.getState().pendingCloudSaves.size, 0, 'plus aucun brouillon en attente');
    assert.equal(syncStates(h).at(-1), 'success', 'l’appli annonce « synchronisé » une fois la saisie 2 confirmée');
});

test('M11 — la saisie 2 part avant la confirmation de la saisie 1 (réseau lent, retour du réseau) : aucun faux conflit', async () => {
    const h = await makeHarness();
    h.window.appData = { tripTitle: 'Version enregistrée' };
    await connectAndReady(h, USER_A);
    const statesBeforeInputs = syncStates(h).length;
    const server = deferred();
    h.__syncTestHooks.setWriteGate(server.promise);

    // Saisie 1 : envoyée, en attente de la réponse du serveur.
    const firstInput = { tripTitle: 'Saisie 1' };
    const sending = h.__syncTestHooks.runTimer(editLikeApp(h, firstInput));
    await flushMicrotasks();
    h.__syncTestHooks.emitSnapshot('user-a', firstInput, true, false, 'legacy', LOCAL_ECHO);

    // Saisie 2 : son délai de 350 ms expire avant la réponse du serveur, son écriture attend dans la file.
    const secondInput = { tripTitle: 'Saisie 2' };
    const sendingSecond = h.__syncTestHooks.runTimer(editLikeApp(h, secondInput));
    await flushMicrotasks();
    assert.equal(h.__writes.length, 1, 'la saisie 2 attend la réponse du serveur à la saisie 1');
    const secondServer = deferred();
    h.__syncTestHooks.setWriteGate(secondServer.promise);

    // Comme le vrai SDK : la promesse de la saisie 1 est résolue, la file appelle aussitôt setDoc(saisie 2),
    // puis arrivent la confirmation de la saisie 1 et l’écho de la saisie 2 (instantanés livrés plus tard).
    server.resolve();
    await sending;
    await flushMicrotasks();
    assert.equal(h.__writes.length, 2, 'la saisie 2 part dès la réponse du serveur à la saisie 1');
    h.__syncTestHooks.emitSnapshot('user-a', firstInput, true, true, 'legacy', FROM_SERVER);
    h.__syncTestHooks.emitSnapshot('user-a', secondInput, true, false, 'legacy', LOCAL_ECHO);
    secondServer.resolve();
    await sendingSecond;
    h.__syncTestHooks.emitSnapshot('user-a', secondInput, true, true, 'legacy', FROM_SERVER);
    h.__syncTestHooks.setWriteGate(null);

    const statesDuringInputs = syncStates(h).slice(statesBeforeInputs);
    assert.equal(statesDuringInputs.includes('pending'), false, `aucun choix « Deux versions… », même bref (états : ${statesDuringInputs.join(', ')})`);
    assert.equal(h.__syncTestHooks.getState().syncReady, true, 'la synchronisation n’est pas bloquée');
    assert.equal(h.window.appData.tripTitle, secondInput.tripTitle, 'la saisie la plus récente reste affichée');
});

test('M11 — un vrai changement d’un autre membre juste après la confirmation reste un conflit', async () => {
    const h = await makeHarness();
    h.window.appData = { tripTitle: 'Version enregistrée' };
    await connectAndReady(h, USER_A);
    const server = deferred();
    h.__syncTestHooks.setWriteGate(server.promise);

    const firstInput = { tripTitle: 'Saisie 1' };
    const sending = h.__syncTestHooks.runTimer(editLikeApp(h, firstInput));
    await flushMicrotasks();
    h.__syncTestHooks.emitSnapshot('user-a', firstInput, true, false, 'legacy', LOCAL_ECHO);
    const secondInput = { tripTitle: 'Saisie 2' };
    editLikeApp(h, secondInput);

    // Le serveur confirme la saisie 1, mais l’instantané suivant porte déjà la version d’un autre membre.
    server.resolve();
    await sending;
    const fromOtherMember = { tripTitle: 'Modification d’un autre membre' };
    h.__syncTestHooks.emitSnapshot('user-a', fromOtherMember, true, true, 'legacy', FROM_SERVER);
    h.__syncTestHooks.setWriteGate(null);

    assert.equal(h.window.appData.tripTitle, secondInput.tripTitle, 'la saisie locale reste affichée');
    assert.equal(h.__syncTestHooks.getState().pendingCloudData?.data.tripTitle, fromOtherMember.tripTitle, 'le vrai conflit reste proposé');

    // Tant que l’utilisateur n’a pas choisi, aucun envoi programmé n’écrase la version de l’autre membre.
    await runPendingTimers(h);
    await flushMicrotasks();
    assert.equal(h.__writes.length, 1, 'la saisie 2 n’écrase pas la version de l’autre membre');
    assert.equal(h.__syncTestHooks.getCloudData('user-a').data.tripTitle, fromOtherMember.tripTitle, 'le serveur garde la version de l’autre membre');
});

// ——— Lot 0.5 · M13 : « Sauvegarder ce séjour sur Firebase » ———
// Les règles refusent de réécrire la fiche owner (mise à jour) : uploadLocalData() ne doit la créer que si elle
// manque, sinon l’appli affichait « Firebase refuse l’accès » alors que le séjour était bien enregistré.
async function harnessWithLocalTripOnly(cloudDocuments) {
    const h = await makeHarness({ cloudDocuments });
    await h.__syncTestHooks.handleUserState(USER_A);
    h.__syncTestHooks.emitSnapshot('user-a', null, false); // aucun séjour en ligne : « séjour encore local »
    h.window.appData = { tripTitle: 'Séjour encore local' };
    return h;
}

test('M13 — l’envoi du séjour ne réécrit pas la fiche owner existante', async () => {
    const memberPath = 'userTrips/user-a/members/user-a';
    const h = await harnessWithLocalTripOnly(new Map([[memberPath, { uid: 'user-a', ownerUid: 'user-a', role: 'owner' }]]));

    await h.__syncTestHooks.uploadLocalData();

    assert.deepEqual(h.__writes.map(write => write.ref.path), ['userTrips/user-a'], 'seul le séjour est écrit');
    assert.equal(syncStates(h).at(-1), 'success', 'aucun faux message de refus');
    assert.equal(h.__syncTestHooks.getState().syncReady, true);
});

test('M13 — l’envoi du séjour crée la fiche owner quand elle manque', async () => {
    const h = await harnessWithLocalTripOnly(new Map());

    await h.__syncTestHooks.uploadLocalData();

    assert.deepEqual(h.__writes.map(write => write.ref.path), ['userTrips/user-a', 'userTrips/user-a/members/user-a']);
    assert.equal(h.__writes[1].data.role, 'owner');
    assert.equal(syncStates(h).at(-1), 'success');
});
