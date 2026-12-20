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
    mergeTripVersions(base, mine, theirs) { return mergeTripVersions(base, mine, theirs); },
    async uploadLocalData() { return uploadLocalData(); },
    async loadMembers() { return loadTripMembers(); },
    async createTrip() { return createPersonalTrip(); },
    async removeMember(uid) { return removeTripMember(uid); },
    tripCopiesOnDevice(user) { return tripCopiesOnDevice(user); },
    forgetTripsOnDevice(user, suffixes) { return forgetTripsOnDevice(user, suffixes); },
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
    // Hors ligne pour getDocFromServer (le vrai SDK la rejette avec « unavailable » quand le serveur est injoignable).
    setServerReachable(reachable) { firestoreSdk.serverUnreachable = !reachable; },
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
    // Message de synchronisation montré à l’utilisateur (#cloud-sync-status, écrit par setStatus).
    const syncStatus = { textContent: '', dataset: {} };
    // Zone principale et pages du séjour (écran d’attente, setTripScreenState).
    const mainContent = {
        dataset: {}, attributes: {}, classes: new Set(),
        classList: { toggle(name, on) { if (on) mainContent.classes.add(name); else mainContent.classes.delete(name); } },
        setAttribute(name, value) { this.attributes[name] = value; },
        removeAttribute(name) { delete this.attributes[name]; }
    };
    const tripPages = new Map(['page-accueil', 'page-programme', 'page-checklist', 'page-budget', 'page-infos'].map(id => [id, { inert: false }]));
    const memberDocs = options.memberDocs || new Map();
    const deletedDocs = [];
    const windowListeners = new Map();
    const dispatchedEvents = [];
    const fakeLocalStorage = {
        getItem(key) { return storage.has(key) ? storage.get(key) : null; },
        setItem(key, value) { storage.set(String(key), String(value)); },
        removeItem(key) { storage.delete(String(key)); },
        key(index) { return [...storage.keys()][index] ?? null; },
        get length() { return storage.size; }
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
        // Comme le vrai SDK (tests/emulator/firestore-sdk-echo.test.mjs) : lecture sur le serveur, écriture, pas d'écho local ;
        // rejouée si le document a changé entre la lecture et l'écriture. L'écriture est notée dès qu'elle part.
        async runTransaction(_db, action) {
            for (;;) {
                if (firestoreSdk.serverUnreachable) throw Object.assign(new Error('offline'), { code: 'unavailable' });
                const reads = new Map();
                const operations = [];
                const result = await action({
                    async get(ref) {
                        const saved = cloudDocuments.get(ref.path);
                        reads.set(ref.path, JSON.stringify(saved));
                        const copy = saved && structuredClone(saved);
                        return { exists: () => !!copy, data: () => copy };
                    },
                    set(ref, data) { operations.push({ ref, data: structuredClone(data) }); }
                });
                if (!operations.length) return result;
                writes.push(...operations);
                const gate = firestoreSdk.writeGate;
                if (gate) await gate;
                if ([...reads].some(([path, text]) => JSON.stringify(cloudDocuments.get(path)) !== text)) {
                    operations.forEach(operation => writes.splice(writes.indexOf(operation), 1));
                    continue;
                }
                operations.forEach(operation => cloudDocuments.set(operation.ref.path, structuredClone(operation.data)));
                return result;
            }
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
            const parent = ref.path.split('/').slice(0, -1).join('/');
            const saved = cloudDocuments.get(ref.path) || (memberDocs.get(parent) || []).find(entry => entry.id === ref.path.split('/').at(-1))?.data;
            return { exists: () => !!saved, data: () => saved || {} };
        },
        async getDocFromServer(ref) {
            if (firestoreSdk.serverUnreachable) throw Object.assign(new Error('offline'), { code: 'unavailable' });
            const saved = cloudDocuments.get(ref.path);
            return { exists: () => !!saved, data: () => saved || {}, metadata: { hasPendingWrites: false, fromCache: false } };
        },
        async setDocForTests() {}
    };
    const document = {
        getElementById(id) {
            if (id === 'cloud-share-tools') return cloudPanelStatus;
            if (id === 'cloud-trip-select') return tripSelect;
            if (id === 'cloud-members-list') return memberList;
            if (id === 'cloud-members-status') return memberStatus;
            if (id === 'cloud-sync-status') return syncStatus;
            if (id === 'main-content') return mainContent;
            if (tripPages.has(id)) return tripPages.get(id);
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
    sandbox.__syncStatus = syncStatus;
    sandbox.__mainContent = mainContent;
    sandbox.__tripPages = tripPages;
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

    assert.equal(h.__syncTestHooks.shouldBypassFirebaseForDemo('https://getready.example/?demo=japon'), true);
    // Anciens liens des démos retirées : ils mènent à la démo Japon, toujours sans Firebase.
    assert.equal(h.__syncTestHooks.shouldBypassFirebaseForDemo('https://getready.example/?demo=lisbonne'), true);
    assert.equal(h.__syncTestHooks.shouldBypassFirebaseForDemo('https://getready.example/?demo=newyork'), true);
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

    // Depuis C1, l'enregistrement relit le serveur : la version écartée n'est même plus écrite.
    assert.equal(h.window.appData.tripTitle, 'Version distante choisie');
    assert.equal(h.__writes.length, 0);
    assert.equal(h.__syncTestHooks.getCloudData('user-a').data.tripTitle, 'Version distante choisie');
});

test('A bis — version écartée déjà enregistrée au moment du choix : le choix est réécrit par-dessus', async () => {
    const h = await makeHarness();
    await connectAndReady(h, { uid: 'user-a', email: 'a@example.test' });
    const server = deferred();
    h.__syncTestHooks.setWriteGate(server.promise);
    const localEdit = { tripTitle: 'Écriture locale déjà partie' };
    h.window.appData = localEdit;
    const localWrite = h.__syncTestHooks.runTimer(saveAndGetTimer(h, localEdit));
    await flushMicrotasks();
    // La version d'un autre membre a été vue, mais l'écriture de cet appareil est passée juste après elle.
    h.__syncTestHooks.emitSnapshot('user-a', { tripTitle: 'Version distante choisie' }, true, false);
    h.__syncTestHooks.loadRemoteData();
    h.__syncTestHooks.setWriteGate(null);
    server.resolve();
    await localWrite;
    await flushMicrotasks();
    await flushMicrotasks();
    assert.equal(h.window.appData.tripTitle, 'Version distante choisie');
    assert.deepEqual(h.__writes.map(write => write.data.data.tripTitle), ['Écriture locale déjà partie', 'Version distante choisie']);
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

// D2 (corrigé à l’étape 2 du lot 0.5) : pendant le chargement de B, l’écran montre un séjour vide qui n’appartient à
// aucun séjour. Une saisie faite dessus ne doit jamais remplacer le brouillon non envoyé de A.
test('C — une saisie sur l’écran vide d’un séjour en chargement ne remplace pas le brouillon du séjour précédent', async () => {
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
    assert.equal(h.__syncTestHooks.getState().pendingCloudSaves.get('user-a:user-a')?.data.tripTitle, 'Brouillon du séjour A', 'le brouillon de A est intact');
    assert.equal(JSON.parse(h.__localStorageMap.get('getready_pending_cloud_save_user-a_user-a')).data.tripTitle, 'Brouillon du séjour A', 'son journal aussi');
    assert.equal(h.__syncTestHooks.getState().pendingCloudSaves.has('user-a:owner-b'), false);
});

test('D — un instantané du serveur portant l’ancien brouillon ne le réintroduit pas après le choix distant', async () => {
    const h = await makeHarness();
    await connectAndReady(h, { uid: 'user-a', email: 'a@example.test' });
    const localEdit = { tripTitle: 'Ancien brouillon local' };
    h.window.appData = localEdit;
    saveAndGetTimer(h, localEdit);
    h.__syncTestHooks.emitSnapshot('user-a', { tripTitle: 'Version distante validée' });
    h.__syncTestHooks.loadRemoteData();

    // Instantané du serveur (pas un écho local, que l’écoute ignore dès sa première ligne).
    h.__syncTestHooks.emitSnapshot('user-a', { tripTitle: 'Ancien brouillon local' }, true, false, 'legacy', FROM_SERVER);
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
// Écoute qui (re)démarre pendant qu’une écriture de cet appareil attend encore le serveur (retour sur un séjour,
// reconnexion) : son premier instantané vient du cache et contient l’écriture en attente. Hors ligne, un document
// jamais lu sur cet appareil est d’abord annoncé « inexistant », depuis le cache. Vérifié avec le vrai SDK 13.4.0,
// réseau coupé (aucun serveur ni émulateur).
const CACHE_WITH_PENDING_WRITE = { hasPendingWrites: true, fromCache: true };
const FROM_CACHE = { hasPendingWrites: false, fromCache: true };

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

// Vide les minuteurs, y compris ceux que leurs envois programment à leur tour.
async function drainTimers(harness) {
    for (let i = 0; i < 5 && harness.timers.size > 0; i++) {
        await runPendingTimers(harness);
        await flushMicrotasks();
    }
}

// Instantané du serveur une fois ses réponses données : la dernière version du séjour qu’il a enregistrée.
function emitServerVersion(harness) {
    harness.__syncTestHooks.emitSnapshot('user-a', harness.__syncTestHooks.getCloudData('user-a').data, true, false, 'legacy', FROM_SERVER);
}

// Écritures du séjour historique de USER_A (sans la fiche owner), dans l’ordre d’envoi.
function tripWrites(harness) {
    return harness.__writes.filter(write => write.ref.path === 'userTrips/user-a').map(write => write.data.data);
}

const OWNER_RECORD_PATH = 'userTrips/user-a/members/user-a';

// Règles réelles (M13) : le propriétaire ne peut pas réécrire sa fiche owner existante (setDoc = mise à jour refusée).
function refuseOwnerRecordRewrite(harness) {
    const sdk = harness.__fakeFirestore;
    const setDoc = sdk.setDoc;
    sdk.setDoc = async function (ref, data) {
        if (ref.path.includes('/members/') && harness.__cloudDocuments.has(ref.path)) {
            harness.__writes.push({ ref, data: structuredClone(data), refused: true });
            throw permissionDenied();
        }
        return setDoc.call(this, ref, data);
    };
}

// La lecture de la fiche owner par « Enregistrer ce séjour en ligne » prend un aller-retour réseau : elle attend
// `gate` (et échoue ensuite si `fails`). Pendant ce temps, l’écoute peut livrer des instantanés.
function delayOwnerRecordRead(harness, gate, { fails = false } = {}) {
    const sdk = harness.__fakeFirestore;
    const getDoc = sdk.getDoc;
    sdk.getDoc = async function (ref) {
        if (ref.path === OWNER_RECORD_PATH) {
            await gate;
            if (fails) throw Object.assign(new Error('Failed to get document because the client is offline.'), { code: 'unavailable' });
        }
        return getDoc.call(this, ref);
    };
}

// Mêmes données, clés de chaque objet dans un autre ordre (triées) : en production, Firestore renvoie les clés dans
// son propre ordre (constaté sur le site en ligne le 06/12/2026 : contenu identique, texte différent). L’émulateur,
// lui, garde l’ordre d’écriture : seule la simulation peut reproduire ce cas.
function withSortedKeys(value) {
    if (Array.isArray(value)) return value.map(withSortedKeys);
    if (value && typeof value === 'object') {
        return Object.fromEntries(Object.keys(value).sort().map(key => [key, withSortedKeys(value[key])]));
    }
    return value;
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
    assert.equal(h.__syncStatus.textContent, 'Tes modifications ont été refusées en ligne. Elles sont gardées sur cet appareil.', 'le message du refus reste affiché');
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

// Garde-fou : il empêche une correction de C2 qui ignorerait tout instantané après un refus.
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
    // Juste après l’écho, aucun minuteur n’existe : l’écho est ignoré et l’envoi est en cours. Le réseau revient
    // alors (événement « online ») : sans la garde save.sending, il programmerait un second envoi de la même version.
    h.__syncTestHooks.dispatchOnline();

    // Le serveur met plus de 350 ms à refuser : un minuteur programmé entre-temps aurait expiré avant sa réponse.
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

// Garde-fou : seul un refus définitif (droits, données invalides) bloque les nouveaux essais automatiques. Une erreur
// passagère, elle, est réessayée au retour de la connexion (test « une sauvegarde échouée est réessayée… »).
test('C2 — une modification refusée définitivement n’est pas renvoyée au retour de la connexion', async () => {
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
    h.__syncTestHooks.emitSnapshot('user-a', { tripTitle: 'Version enregistrée' }, true, false, 'legacy', FROM_SERVER);
    h.__syncTestHooks.setWriteGate(null);

    h.__syncTestHooks.dispatchOnline();
    await drainTimers(h);

    assert.equal(h.__writes.length, 1, 'la version refusée n’est pas renvoyée');
    assert.equal(syncStates(h).at(-1), 'error', 'le refus reste affiché');
    assert.equal(pendingJournal(h).disposition, 'pending', 'la modification reste gardée sur l’appareil');
});

// Garde-fou : la fin de l’envoi de la saisie 1 relance la saisie suivante (finally de schedulePendingSave). Si
// celle-ci est déjà en cours d’envoi, la garde save.sending empêche de la programmer une seconde fois.
test('C2 — une saisie déjà en cours d’envoi n’est pas reprogrammée, et n’est envoyée qu’une fois si elle est refusée', async () => {
    const h = await makeHarness();
    h.window.appData = { tripTitle: 'Version enregistrée' };
    await connectAndReady(h, USER_A);
    const server = deferred();
    h.__syncTestHooks.setWriteGate(server.promise);
    const sending = h.__syncTestHooks.runTimer(editLikeApp(h, { tripTitle: 'Saisie 1' }));
    await flushMicrotasks();
    // Le délai de la saisie 2 expire avant la réponse du serveur : son écriture attend dans la file.
    const sendingSecond = h.__syncTestHooks.runTimer(editLikeApp(h, { tripTitle: 'Saisie 2' }));
    await flushMicrotasks();
    const secondServer = deferred();
    h.__syncTestHooks.setWriteGate(secondServer.promise);

    server.resolve();
    await sending;
    await flushMicrotasks();
    assert.equal(h.timers.size, 0, 'rien n’est reprogrammé pendant l’envoi de la saisie 2');
    secondServer.reject(permissionDenied());
    await sendingSecond;
    h.__syncTestHooks.setWriteGate(null);
    await drainTimers(h);

    assert.deepEqual(tripWrites(h).map(data => data.tripTitle), ['Saisie 1', 'Saisie 2'], 'la saisie 2 refusée n’est envoyée qu’une fois');
});

// La saisie 1 est acceptée, mais sa confirmation est masquée par l’écho de la saisie 2 (partie juste derrière) ; un
// autre membre revient alors exactement à la version de départ, puis la saisie 2 est refusée. Le contenu ne dit pas
// qui a écrit : cette version, déjà vue, est un vrai changement de l’autre membre.
test('C2 — après un refus, si un autre membre est revenu exactement à une version déjà vue, le conflit est proposé', async () => {
    const h = await makeHarness();
    const initial = { tripTitle: 'Séjour', checklist: ['Passeport'] };
    h.window.appData = structuredClone(initial);
    await connectAndReady(h, USER_A);
    const firstServer = deferred();
    h.__syncTestHooks.setWriteGate(firstServer.promise);

    const firstInput = { tripTitle: 'Séjour', checklist: ['Passeport', 'Visa'] };
    const sendingFirst = h.__syncTestHooks.runTimer(editLikeApp(h, firstInput));
    await flushMicrotasks();
    h.__syncTestHooks.emitSnapshot('user-a', firstInput, true, false, 'legacy', LOCAL_ECHO);
    // Le délai de la saisie 2 expire avant la réponse du serveur : son écriture attend dans la file.
    const secondInput = { tripTitle: 'Séjour', checklist: ['Passeport', 'Visa'], notes: 'refusée par les règles' };
    const sendingSecond = h.__syncTestHooks.runTimer(editLikeApp(h, secondInput));
    const secondServer = deferred();
    h.__syncTestHooks.setWriteGate(secondServer.promise);

    // Le serveur accepte la saisie 1 ; setDoc(saisie 2) part aussitôt et son écho masque la confirmation de la saisie 1.
    firstServer.resolve();
    await sendingFirst;
    await flushMicrotasks();
    assert.equal(h.__writes.length, 2, 'la saisie 2 part dès la réponse à la saisie 1');
    h.__syncTestHooks.emitSnapshot('user-a', secondInput, true, false, 'legacy', LOCAL_ECHO);

    // Pendant l’envoi de la saisie 2, un autre membre retire « Visa » : le séjour redevient exactement la version de départ.
    h.__cloudDocuments.set('userTrips/user-a', { data: structuredClone(initial) });
    secondServer.reject(permissionDenied());
    await sendingSecond;
    // Annulation : le SDK revient à la version du serveur, celle de l’autre membre.
    h.__syncTestHooks.emitSnapshot('user-a', initial, true, false, 'legacy', FROM_SERVER);
    h.__syncTestHooks.setWriteGate(null);

    assert.deepEqual(h.window.appData, secondInput, 'la saisie refusée reste affichée');
    assert.deepEqual(h.__syncTestHooks.getState().pendingCloudData?.data, initial, 'le changement de l’autre membre est proposé comme conflit');
    await drainTimers(h);
    assert.equal(h.__writes.length, 2, 'rien n’écrase la version de l’autre membre');
});

test('C2 — aller-retour de séjour pendant un envoi refusé : le refus reste affiché, sans faux « Deux versions… » ni nouvel envoi', async () => {
    const h = await makeHarness();
    h.window.appData = { tripTitle: 'Version enregistrée' };
    await connectAndReady(h, USER_A);
    const server = deferred();
    h.__syncTestHooks.setWriteGate(server.promise);
    const edit = { tripTitle: 'Modification refusée' };
    const sending = h.__syncTestHooks.runTimer(editLikeApp(h, edit));
    await flushMicrotasks();
    h.__syncTestHooks.emitSnapshot('user-a', edit, true, false, 'legacy', LOCAL_ECHO);

    // Pendant l’envoi, l’utilisateur ouvre un autre séjour, puis revient.
    await h.__syncTestHooks.changeActiveTrip('owner-b');
    h.__syncTestHooks.emitSnapshot('owner-b', { tripTitle: 'Séjour B' }, true, true, 'legacy', FROM_SERVER);
    await h.__syncTestHooks.changeActiveTrip('user-a');
    assert.deepEqual(h.window.appData, edit, 'la modification est réaffichée au retour');
    h.__syncTestHooks.emitSnapshot('user-a', edit, true, false, 'legacy', CACHE_WITH_PENDING_WRITE);

    // Le serveur refuse, puis le SDK revient à sa version.
    server.reject(permissionDenied());
    await sending;
    h.__syncTestHooks.emitSnapshot('user-a', { tripTitle: 'Version enregistrée' }, true, false, 'legacy', FROM_SERVER);
    h.__syncTestHooks.setWriteGate(null);
    await drainTimers(h);

    assert.deepEqual(h.window.appData, edit, 'la modification refusée reste affichée');
    assert.equal(pendingJournal(h).disposition, 'pending', 'elle reste à synchroniser');
    assert.equal(syncStates(h).at(-1), 'error', 'le refus reste affiché');
    assert.equal(h.__syncStatus.textContent, 'Tes modifications ont été refusées en ligne. Elles sont gardées sur cet appareil.');
    assert.equal(h.__syncTestHooks.getState().pendingCloudData, null, 'aucun faux choix « Deux versions… »');
    assert.equal(tripWrites(h).length, 1, 'la modification refusée n’est pas renvoyée');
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

test('M11 — après « Prendre la version en ligne » au redémarrage, la modification d’un autre membre est appliquée', async () => {
    // 1) Une modification reste en brouillon (journal « pending ») quand l’onglet est fermé.
    const first = await makeHarness();
    first.window.appData = { tripTitle: 'Version enregistrée' };
    await connectAndReady(first, USER_A);
    const draft = { tripTitle: 'Brouillon repris au redémarrage' };
    editLikeApp(first, draft);

    // 2) Au redémarrage, le serveur a une autre version : l’appli demande de choisir, et l’utilisateur
    //    clique sur « Prendre la version en ligne ».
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

// Retour sur un séjour pendant qu’une écriture attend le serveur (réseau lent ou coupé) : la nouvelle écoute reçoit
// d’abord son cache, avec l’écriture en attente. Quand le serveur répond, c’est la saisie 1 de cet appareil qu’il
// confirme : rien de nouveau, la saisie faite entre-temps part sans question.
test('M11 — retour sur un séjour pendant un envoi, puis saisie : aucune question, la saisie part ensuite', async () => {
    for (const tripBLoaded of [true, false]) {
        const variant = tripBLoaded ? 'séjour B chargé' : 'séjour B encore vide (hors ligne)';
        const h = await makeHarness();
        h.window.appData = { tripTitle: 'Version enregistrée' };
        await connectAndReady(h, USER_A);
        const server = deferred();
        h.__syncTestHooks.setWriteGate(server.promise);
        const firstInput = { tripTitle: 'Saisie 1 en attente du serveur' };
        const sending = h.__syncTestHooks.runTimer(editLikeApp(h, firstInput));
        await flushMicrotasks();
        h.__syncTestHooks.emitSnapshot('user-a', firstInput, true, false, 'legacy', LOCAL_ECHO);

        // L’utilisateur ouvre un autre de ses séjours, puis revient.
        await h.__syncTestHooks.changeActiveTrip('user-a', 'trip-b');
        if (tripBLoaded) h.__syncTestHooks.emitSnapshot('user-a', { tripTitle: 'Séjour B' }, true, true, 'trip-b', FROM_SERVER);
        else h.__syncTestHooks.emitSnapshot('user-a', null, false, false, 'trip-b', FROM_CACHE);
        await h.__syncTestHooks.changeActiveTrip('user-a');
        assert.deepEqual(h.window.appData, firstInput, `${variant} : la saisie 1 est réaffichée au retour`);
        const statesAfterReturn = syncStates(h).length;
        h.__syncTestHooks.emitSnapshot('user-a', firstInput, true, false, 'legacy', CACHE_WITH_PENDING_WRITE);

        // Saisie 2 pendant l’attente, faite à partir de l’écran ; le délai de 350 ms s’écoule (sans attendre la fin
        // d’un envoi qu’il lancerait : il attendrait lui-même la réponse à la saisie 1).
        const secondInput = { ...h.window.appData, notes: 'Saisie 2 après le retour' };
        editLikeApp(h, secondInput);
        const expiredTimers = runPendingTimers(h);
        await flushMicrotasks();

        // Le réseau revient : le serveur accepte la saisie 1, puis la confirme.
        server.resolve();
        await sending;
        await expiredTimers;
        await flushMicrotasks();
        h.__syncTestHooks.setWriteGate(null);
        emitServerVersion(h);
        assert.equal(h.__syncTestHooks.getState().pendingCloudData, null, `${variant} : aucune question face à sa propre saisie 1`);
        assert.equal(h.__syncTestHooks.getState().syncReady, true, `${variant} : la synchronisation reprend`);

        // La saisie 2 part ensuite, puis le serveur la confirme.
        await drainTimers(h);
        emitServerVersion(h);
        assert.deepEqual(tripWrites(h), [firstInput, secondInput], `${variant} : la saisie 2 est envoyée une fois, après la saisie 1`);
        assert.equal(syncStates(h).slice(statesAfterReturn).includes('pending'), false, `${variant} : aucun choix « Deux versions… », même bref`);
        assert.equal(pendingJournal(h).disposition, 'synced', `${variant} : la saisie 2 est réglée`);
        assert.equal(syncStates(h).at(-1), 'success', `${variant} : l’appli annonce « synchronisé »`);
    }
});

test('M11 — séjour encore vide puis retour pendant un envoi : le brouillon est réaffiché, la saisie suivante n’envoie jamais de données neutres', async () => {
    const h = await makeHarness();
    h.window.appData = { tripTitle: 'Version enregistrée' };
    await connectAndReady(h, USER_A);
    const server = deferred();
    h.__syncTestHooks.setWriteGate(server.promise);
    const firstInput = { tripTitle: 'Saisie 1 envoyée hors ligne', checklist: ['Passeport'] };
    const sending = h.__syncTestHooks.runTimer(editLikeApp(h, firstInput));
    await flushMicrotasks();
    h.__syncTestHooks.emitSnapshot('user-a', firstInput, true, false, 'legacy', LOCAL_ECHO);

    // Hors ligne, l’utilisateur ouvre un séjour B jamais ouvert sur cet appareil : l’écran montre un séjour vide.
    await h.__syncTestHooks.changeActiveTrip('user-a', 'trip-b');
    h.__syncTestHooks.emitSnapshot('user-a', null, false, false, 'trip-b', FROM_CACHE);
    assert.equal(h.window.appData.tripTitle, 'Données neutres');
    // De retour sur A, l’écran doit montrer le brouillon de A : la saisie suivante part de ce qui est affiché.
    await h.__syncTestHooks.changeActiveTrip('user-a');
    assert.deepEqual(h.window.appData, firstInput, 'au retour sur A, le brouillon de A est affiché');
    h.__syncTestHooks.emitSnapshot('user-a', firstInput, true, false, 'legacy', CACHE_WITH_PENDING_WRITE);

    // Le réseau revient : le serveur accepte la saisie 1 et la confirme.
    server.resolve();
    await sending;
    await flushMicrotasks();
    h.__syncTestHooks.setWriteGate(null);
    emitServerVersion(h);
    assert.equal(h.__syncTestHooks.getState().pendingCloudData, null, 'aucune question');
    assert.equal(syncStates(h).at(-1), 'success', 'le séjour est synchronisé');

    // L’utilisateur modifie ce qu’il voit (saveToLocalStorage de js/app.js envoie tout le séjour affiché).
    const edited = { ...h.window.appData, notes: 'ajout après le retour du réseau' };
    await h.__syncTestHooks.runTimer(editLikeApp(h, edited));
    assert.deepEqual(h.__syncTestHooks.getCloudData('user-a').data, edited, 'le serveur reçoit le séjour A modifié');
    assert.equal(h.__writes.some(write => write.data.data?.tripTitle === 'Données neutres'), false, 'aucune écriture ne porte les données neutres');
});

test('M11 — déconnexion puis reconnexion du même compte pendant un envoi, puis saisie : aucune question', async () => {
    // Fiche owner déjà présente : sinon loadMemberships() la crée à la reconnexion et attend la réponse du serveur.
    const h = await makeHarness({ cloudDocuments: new Map([[OWNER_RECORD_PATH, { uid: 'user-a', ownerUid: 'user-a', role: 'owner' }]]) });
    h.window.appData = { tripTitle: 'Version enregistrée' };
    await connectAndReady(h, USER_A);
    const server = deferred();
    h.__syncTestHooks.setWriteGate(server.promise);
    const firstInput = { tripTitle: 'Saisie 1 en attente du serveur' };
    const sending = h.__syncTestHooks.runTimer(editLikeApp(h, firstInput));
    await flushMicrotasks();
    h.__syncTestHooks.emitSnapshot('user-a', firstInput, true, false, 'legacy', LOCAL_ECHO);

    await h.__syncTestHooks.handleUserState(null);
    await h.__syncTestHooks.handleUserState(USER_A);
    // Le SDK garde les écritures en attente de chaque compte et les réapplique quand ce compte revient.
    h.__syncTestHooks.emitSnapshot('user-a', firstInput, true, false, 'legacy', CACHE_WITH_PENDING_WRITE);
    // Saisie 2 pendant l’attente ; le délai de 350 ms s’écoule (sans attendre la fin d’un envoi qu’il lancerait).
    const secondInput = { tripTitle: 'Saisie 2 après la reconnexion' };
    editLikeApp(h, secondInput);
    const expiredTimers = runPendingTimers(h);
    await flushMicrotasks();

    server.resolve();
    await sending;
    await expiredTimers;
    await flushMicrotasks();
    h.__syncTestHooks.setWriteGate(null);
    emitServerVersion(h);
    assert.deepEqual(h.window.appData, secondInput, 'la saisie 2 reste affichée');
    assert.equal(h.__syncTestHooks.getState().pendingCloudData, null, 'aucune question face à sa propre saisie 1');

    await drainTimers(h);
    emitServerVersion(h);
    assert.deepEqual(tripWrites(h), [firstInput, secondInput], 'la saisie 2 part ensuite');
    assert.equal(syncStates(h).at(-1), 'success');
});

// Garde-fou : la « dernière version connue du serveur » est oubliée quand un choix est proposé. Sinon, au retour sur
// le séjour, le premier instantané (la version proposée, inchangée) passerait pour « rien de nouveau », et la
// version de l’appareil partirait sans que l’utilisateur ait choisi.
test('M11 — un choix non tranché n’est pas réglé par un aller-retour de séjour : il est reproposé, rien n’est envoyé', async () => {
    const serverVersion = { tripTitle: 'Version d’un autre membre' };
    for (const choice of ['Deux versions…', 'Choisis la version…']) {
        let h;
        if (choice === 'Deux versions…') {
            // Une modification locale attend quand la version d’un autre membre arrive.
            h = await makeHarness();
            h.window.appData = { tripTitle: 'Version enregistrée' };
            await connectAndReady(h, USER_A);
            editLikeApp(h, { tripTitle: 'Brouillon local' });
            h.__syncTestHooks.emitSnapshot('user-a', serverVersion, true, true, 'legacy', FROM_SERVER);
        } else {
            // Au premier instantané, le séjour de l’appareil et celui du serveur diffèrent ; l’utilisateur continue à
            // modifier son séjour sans avoir choisi.
            h = await makeHarness({ cloudDocuments: new Map([['userTrips/user-a', { ownerUid: 'user-a', data: structuredClone(serverVersion) }]]) });
            h.window.appData = { tripTitle: 'Version de cet appareil' };
            await h.__syncTestHooks.handleUserState(USER_A);
            h.__syncTestHooks.emitSnapshot('user-a', serverVersion, true, false, 'legacy', FROM_SERVER);
            editLikeApp(h, { tripTitle: 'Version de cet appareil, modifiée pendant le choix' });
        }
        assert.deepEqual(h.__syncTestHooks.getState().pendingCloudData?.data, serverVersion, `${choice} : le choix est proposé`);

        // L’utilisateur ouvre un autre séjour sans avoir choisi, puis revient : le serveur n’a pas changé.
        await h.__syncTestHooks.changeActiveTrip('owner-b');
        h.__syncTestHooks.emitSnapshot('owner-b', { tripTitle: 'Séjour B' }, true, true, 'legacy', FROM_SERVER);
        await h.__syncTestHooks.changeActiveTrip('user-a');
        h.__syncTestHooks.emitSnapshot('user-a', serverVersion, true, false, 'legacy', FROM_SERVER);
        await drainTimers(h);

        assert.deepEqual(h.__syncTestHooks.getState().pendingCloudData?.data, serverVersion, `${choice} : le choix est reproposé`);
        assert.equal(tripWrites(h).length, 0, `${choice} : rien n’est envoyé sans choix`);
        assert.deepEqual(h.__syncTestHooks.getCloudData('user-a').data, serverVersion, `${choice} : la version du serveur reste intacte`);
    }
});

// Garde-fou (D2) : une saisie faite sur l’écran vide affiché pendant le chargement d’un autre séjour n’est rattachée
// à aucun séjour. Au retour sur A, rien n’est envoyé, aucune question n’est posée et A reste intact.
test('M11 — une saisie sur l’écran vide pendant le chargement d’un autre séjour n’est rattachée à aucun séjour', async () => {
    const savedTrip = { tripTitle: 'Séjour A enregistré', checklist: ['Passeport'] };
    const h = await makeHarness();
    h.window.appData = structuredClone(savedTrip);
    await connectAndReady(h, USER_A);

    await h.__syncTestHooks.changeActiveTrip('owner-b');
    assert.equal(h.window.appData.tripTitle, 'Données neutres');
    editLikeApp(h, { ...h.window.appData, notes: 'saisie pendant le chargement de B' });
    assert.equal(h.__syncTestHooks.getState().pendingCloudSaves.size, 0, 'aucun brouillon n’est créé');
    h.__syncTestHooks.emitSnapshot('owner-b', { tripTitle: 'Séjour B' }, true, true, 'legacy', FROM_SERVER);

    await h.__syncTestHooks.changeActiveTrip('user-a');
    h.__syncTestHooks.emitSnapshot('user-a', savedTrip, true, false, 'legacy', FROM_SERVER);
    await drainTimers(h);

    assert.deepEqual(h.window.appData, savedTrip, 'le séjour A est réaffiché tel qu’enregistré');
    assert.equal(h.__syncTestHooks.getState().pendingCloudData, null, 'aucune question');
    assert.equal(tripWrites(h).length, 0, 'rien n’est envoyé');
    assert.deepEqual(h.__syncTestHooks.getCloudData('user-a').data, savedTrip, 'le séjour A reste intact sur le serveur');
});

// Le contenu ne dit pas qui a écrit : un autre membre qui revient exactement à une version que cet appareil a
// envoyée plus tôt fait un vrai changement. Il doit être proposé, et la saisie suivante ne doit pas l’écraser.
test('C1 — un autre membre décoche ce que l’on vient de cocher : son changement et la saisie suivante sont réunis', async () => {
    const h = await makeHarness();
    const item = (id, checked) => ({ id, categorie: 'Documents', texte: `Objet ${id}`, checked });
    const initial = { tripTitle: 'Séjour', checklist: [item(1, false), item(2, false), item(3, false)] };
    const checkedOne = { tripTitle: 'Séjour', checklist: [item(1, true), item(2, false), item(3, false)] };
    const checkedTwo = { tripTitle: 'Séjour', checklist: [item(1, true), item(2, true), item(3, false)] };
    const checkedThree = { tripTitle: 'Séjour', checklist: [item(1, true), item(2, true), item(3, true)] };
    h.window.appData = structuredClone(initial);
    await connectAndReady(h, USER_A);

    // L’utilisateur coche l’objet 1 (envoyé), puis l’objet 2 pendant l’envoi : le serveur confirme l’objet 1.
    const firstServer = deferred();
    h.__syncTestHooks.setWriteGate(firstServer.promise);
    const sendingFirst = h.__syncTestHooks.runTimer(editLikeApp(h, checkedOne));
    await flushMicrotasks();
    h.__syncTestHooks.emitSnapshot('user-a', checkedOne, true, false, 'legacy', LOCAL_ECHO);
    editLikeApp(h, checkedTwo);
    firstServer.resolve();
    await sendingFirst;
    await flushMicrotasks();
    h.__syncTestHooks.emitSnapshot('user-a', checkedOne, true, true, 'legacy', FROM_SERVER);

    // L’objet 2 part ; l’utilisateur coche l’objet 3 pendant l’envoi : le serveur confirme l’objet 2.
    const secondServer = deferred();
    h.__syncTestHooks.setWriteGate(secondServer.promise);
    const sendingSecond = h.__syncTestHooks.runTimer(h.__syncTestHooks.latestTimer());
    await flushMicrotasks();
    h.__syncTestHooks.emitSnapshot('user-a', checkedTwo, true, false, 'legacy', LOCAL_ECHO);
    editLikeApp(h, checkedThree);
    secondServer.resolve();
    await sendingSecond;
    await flushMicrotasks();
    h.__syncTestHooks.setWriteGate(null);
    h.__syncTestHooks.emitSnapshot('user-a', checkedTwo, true, true, 'legacy', FROM_SERVER);
    assert.equal(h.__syncTestHooks.getState().pendingCloudData, null, 'ses propres confirmations ne créent pas de conflit');

    // Un autre membre, qui voit l’objet 2 coché, le décoche : le séjour redevient exactement la version « objet 1 coché ».
    h.__syncTestHooks.emitSnapshot('user-a', structuredClone(checkedOne), true, true, 'legacy', FROM_SERVER);
    const both = { tripTitle: 'Séjour', checklist: [item(1, true), item(2, false), item(3, true)] };
    assert.equal(h.__syncTestHooks.getState().pendingCloudData, null, 'deux objets différents : aucune question');
    assert.deepEqual(JSON.parse(JSON.stringify(h.window.appData)), both, 'objet 2 décoché par l’autre, objet 3 coché ici');
    await drainTimers(h);
    assert.deepEqual(h.__syncTestHooks.getCloudData('user-a').data, both);
});

test('C1 — l’« Annuler » d’un autre membre sur les dates est respecté, et le titre retouché ici est gardé', async () => {
    const h = await makeHarness();
    const base = { tripTitle: 'Lisbonne', tripStart: '2027-05-01', tripEnd: '2027-05-05' };
    h.window.appData = { ...base };
    await connectAndReady(h, USER_A);
    const server = deferred();
    h.__syncTestHooks.setWriteGate(server.promise);

    // Saisie 1 envoyée, saisie 2 tapée avant la réponse du serveur : la confirmation de la saisie 1 est la sienne.
    const firstInput = { ...base, tripTitle: 'Lisbonne en mai' };
    const sending = h.__syncTestHooks.runTimer(editLikeApp(h, firstInput));
    await flushMicrotasks();
    h.__syncTestHooks.emitSnapshot('user-a', firstInput, true, false, 'legacy', LOCAL_ECHO);
    editLikeApp(h, { ...firstInput, tripTitle: 'Lisbonne en mai, avec Inès' });
    server.resolve();
    await sending;
    h.__syncTestHooks.setWriteGate(null);
    h.__syncTestHooks.emitSnapshot('user-a', firstInput, true, true, 'legacy', FROM_SERVER);
    assert.equal(h.__syncTestHooks.getState().pendingCloudData, null, 'sa propre confirmation ne crée pas de conflit');

    // Un autre membre décale les dates pendant que le titre attend ici : les deux changements sont réunis.
    const fromOtherMember = { ...firstInput, tripStart: '2027-05-02', tripEnd: '2027-05-06' };
    h.__syncTestHooks.emitSnapshot('user-a', fromOtherMember, true, true, 'legacy', FROM_SERVER);
    assert.equal(h.__syncTestHooks.getState().pendingCloudData, null);
    assert.deepEqual(JSON.parse(JSON.stringify(h.window.appData)), { ...fromOtherMember, tripTitle: 'Lisbonne en mai, avec Inès' });
    await drainTimers(h);

    // L’utilisateur retouche le titre (envoi prévu dans 350 ms)… pendant que l’autre membre clique « Annuler » : le
    // séjour redevient exactement la saisie 1, une version que cet appareil a envoyée plus tôt.
    editLikeApp(h, { ...h.window.appData, tripTitle: 'Lisbonne en mai (retouché)' });
    h.__syncTestHooks.emitSnapshot('user-a', { ...base, tripTitle: 'Lisbonne en mai, avec Inès' }, true, true, 'legacy', FROM_SERVER);
    await drainTimers(h);
    assert.deepEqual(h.__syncTestHooks.getCloudData('user-a').data, { ...base, tripTitle: 'Lisbonne en mai (retouché)' }, 'dates d’origine et nouveau titre');
});

test('M11 — mêmes données, clés dans un autre ordre : aucune question au rechargement, aucun faux conflit pendant une saisie rapide', async () => {
    // 1) Le séjour est synchronisé, puis la page est rechargée : la copie locale du séjour est reprise.
    const first = await makeHarness();
    first.window.appData = { tripTitle: 'Séjour' };
    await connectAndReady(first, USER_A);
    const trip = { tripTitle: 'Lisbonne', tripStart: '2027-05-01', checklist: [{ id: 1, texte: 'Passeport', categorie: 'Papiers', checked: false }] };
    await first.__syncTestHooks.runTimer(editLikeApp(first, trip));
    assert.equal(pendingJournal(first).disposition, 'synced');

    const second = await makeHarness({ storage: first.__localStorageMap });
    second.window.appData = JSON.parse(first.__localStorageMap.get('voyage_data'));
    await second.__syncTestHooks.handleUserState(USER_A);
    const fromServer = withSortedKeys(trip);
    assert.notEqual(JSON.stringify(fromServer), JSON.stringify(second.window.appData), 'même contenu, texte différent');
    second.__syncTestHooks.emitSnapshot('user-a', fromServer, true, true, 'legacy', FROM_SERVER);
    assert.equal(second.__syncTestHooks.getState().pendingCloudData, null, 'aucun « Choisis la version à conserver » au rechargement');
    assert.equal(second.__syncTestHooks.getState().syncReady, true);
    assert.equal(syncStates(second).at(-1), 'success');

    // 2) Saisie rapide : la saisie 2 est tapée avant la réponse du serveur à la saisie 1.
    const server = deferred();
    second.__syncTestHooks.setWriteGate(server.promise);
    const firstInput = { ...trip, checklist: [{ ...trip.checklist[0], checked: true }] };
    const sending = second.__syncTestHooks.runTimer(editLikeApp(second, firstInput));
    await flushMicrotasks();
    second.__syncTestHooks.emitSnapshot('user-a', firstInput, true, false, 'legacy', LOCAL_ECHO);
    const secondInput = { ...firstInput, tripEnd: '2027-05-05' };
    editLikeApp(second, secondInput);
    server.resolve();
    await sending;
    second.__syncTestHooks.setWriteGate(null);
    second.__syncTestHooks.emitSnapshot('user-a', withSortedKeys(firstInput), true, true, 'legacy', FROM_SERVER);
    assert.equal(second.__syncTestHooks.getState().pendingCloudData, null, 'aucun faux conflit entre ses propres saisies');
    assert.equal(second.__syncTestHooks.getState().syncReady, true);

    // La saisie 2 part, puis le serveur la confirme, clés triées : tout est réglé.
    await drainTimers(second);
    second.__syncTestHooks.emitSnapshot('user-a', withSortedKeys(secondInput), true, true, 'legacy', FROM_SERVER);
    assert.deepEqual(second.window.appData, secondInput, 'la saisie 2 reste affichée');
    assert.equal(pendingJournal(second).disposition, 'synced');
    assert.equal(syncStates(second).at(-1), 'success');
});

test('M11 — au redémarrage, un brouillon que le serveur a déjà, renvoyé avec les clés dans un autre ordre, est réglé sans question', async () => {
    // L’onglet est fermé avant la réponse du serveur : le journal du brouillon est resté « pending ».
    const first = await makeHarness();
    first.window.appData = { tripTitle: 'Séjour', checklist: [] };
    await connectAndReady(first, USER_A);
    const draft = { tripTitle: 'Séjour', checklist: [{ id: 1, categorie: 'PAPIERS', texte: 'Passeport', checked: false }] };
    editLikeApp(first, draft);

    const second = await makeHarness({ storage: first.__localStorageMap });
    await second.__syncTestHooks.handleUserState(USER_A);
    second.__syncTestHooks.emitSnapshot('user-a', withSortedKeys(draft), true, true, 'legacy', FROM_SERVER);

    assert.equal(second.__syncTestHooks.getState().pendingCloudData, null, 'aucun choix « Deux versions… » au démarrage');
    assert.equal(second.__syncTestHooks.getState().pendingCloudSaves.has('user-a:user-a'), false, 'le brouillon est réglé');
    assert.equal(pendingJournal(second).disposition, 'synced');
    assert.equal(syncStates(second).at(-1), 'success');
});

// ——— Lot 0.5 · M13 : « Enregistrer ce séjour en ligne » ———
// Les règles refusent de réécrire la fiche owner (mise à jour) : uploadLocalData() ne doit la créer que si elle
// manque, sinon l’appli affichait « Tu n’as pas accès » alors que le séjour était bien enregistré.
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

test('M13 — si la lecture de la fiche owner échoue, le séjour est sauvegardé et la synchronisation continue', async () => {
    const h = await makeHarness({ cloudDocuments: new Map([
        ['userTrips/user-a', { ownerUid: 'user-a', tripId: 'legacy', data: { tripTitle: 'Version du serveur' } }],
        [OWNER_RECORD_PATH, { uid: 'user-a', ownerUid: 'user-a', role: 'owner' }]
    ]) });
    refuseOwnerRecordRewrite(h);
    h.window.appData = { tripTitle: 'Version de cet appareil' };
    await h.__syncTestHooks.handleUserState(USER_A);
    h.__syncTestHooks.emitSnapshot('user-a', { tripTitle: 'Version du serveur' }, true, false, 'legacy', FROM_SERVER);
    assert.ok(h.__syncTestHooks.getState().pendingCloudData, 'le choix entre les deux versions est proposé');

    // Le réseau tombe juste après l’envoi du séjour : la lecture de la fiche owner échoue.
    const ownerRecordRead = deferred();
    delayOwnerRecordRead(h, ownerRecordRead.promise, { fails: true });
    const statesBeforeClick = syncStates(h).length;
    const upload = h.__syncTestHooks.uploadLocalData();
    await flushMicrotasks();
    emitServerVersion(h); // confirmation de l’envoi, reçue pendant la lecture de la fiche
    ownerRecordRead.resolve();
    await upload;

    assert.equal(h.__syncTestHooks.getCloudData('user-a').data.tripTitle, 'Version de cet appareil', 'le séjour est enregistré');
    assert.equal(syncStates(h).slice(statesBeforeClick).includes('error'), false, 'aucun faux message d’échec');
    assert.equal(syncStates(h).at(-1), 'success');
    assert.equal(h.__syncTestHooks.getState().pendingCloudData, null);
    assert.equal(h.__syncTestHooks.getState().syncReady, true);

    // La synchronisation continue : la modification suivante part.
    await h.__syncTestHooks.runTimer(editLikeApp(h, { tripTitle: 'Modification suivante' }));
    assert.equal(h.__syncTestHooks.getCloudData('user-a').data.tripTitle, 'Modification suivante');
});

// ——— Lot 0.5 · « Enregistrer ce séjour en ligne » pendant que l’utilisateur continue ———
// uploadLocalData() ne règle que la version envoyée : une saisie faite pendant l’envoi part juste après, une autre
// version arrivée entre-temps reste proposée, et un refus reste affiché.

test('« Enregistrer ce séjour en ligne » — séjour encore local : une saisie faite pendant le premier envoi part ensuite', async () => {
    const h = await harnessWithLocalTripOnly(new Map());
    const uploaded = structuredClone(h.window.appData);
    const server = deferred();
    h.__syncTestHooks.setWriteGate(server.promise);
    const upload = h.__syncTestHooks.uploadLocalData();
    await flushMicrotasks();
    h.__syncTestHooks.emitSnapshot('user-a', uploaded, true, false, 'legacy', LOCAL_ECHO);

    // Pendant l’envoi, l’utilisateur ajoute un élément.
    const typed = { ...uploaded, checklist: ['Ajouté pendant l’envoi'] };
    editLikeApp(h, typed);
    server.resolve();
    await upload;
    h.__syncTestHooks.setWriteGate(null);
    assert.equal(pendingJournal(h).disposition, 'pending', 'la saisie n’est pas réglée sans avoir été envoyée');
    emitServerVersion(h); // le serveur confirme le séjour envoyé
    assert.deepEqual(h.window.appData, typed, 'la saisie reste affichée');

    await drainTimers(h);
    emitServerVersion(h);
    assert.deepEqual(tripWrites(h), [uploaded, typed], 'la saisie part juste après l’envoi');
    assert.deepEqual(h.window.appData, typed);
    assert.equal(pendingJournal(h).disposition, 'synced');
    assert.equal(syncStates(h).at(-1), 'success');
});

test('« Enregistrer ce séjour en ligne » — choix affiché : une saisie faite pendant l’envoi part ensuite et survit au changement suivant d’un autre membre', async () => {
    for (const confirmedDuringOwnerRecordRead of [true, false]) {
        const variant = confirmedDuringOwnerRecordRead ? 'confirmation pendant la lecture de la fiche owner' : 'confirmation après la fin de l’envoi';
        const h = await makeHarness({ cloudDocuments: new Map([[OWNER_RECORD_PATH, { uid: 'user-a', ownerUid: 'user-a', role: 'owner' }]]) });
        refuseOwnerRecordRewrite(h);
        h.window.appData = { tripTitle: 'Version enregistrée' };
        await connectAndReady(h, USER_A);
        const ownerRecordRead = deferred();
        delayOwnerRecordRead(h, ownerRecordRead.promise);

        // Un brouillon local et la version d’un autre membre : choix « Deux versions… ».
        const draft = { tripTitle: 'Brouillon local' };
        editLikeApp(h, draft);
        h.__syncTestHooks.emitSnapshot('user-a', { tripTitle: 'Version d’un autre membre' }, true, true, 'legacy', FROM_SERVER);
        assert.ok(h.__syncTestHooks.getState().pendingCloudData, `${variant} : le choix est proposé`);

        // Clic sur « Enregistrer ce séjour en ligne » ; réseau lent.
        const server = deferred();
        h.__syncTestHooks.setWriteGate(server.promise);
        const upload = h.__syncTestHooks.uploadLocalData();
        await flushMicrotasks();
        h.__syncTestHooks.emitSnapshot('user-a', draft, true, false, 'legacy', LOCAL_ECHO);
        // Pendant l’envoi, l’utilisateur ajoute un élément ; le délai de 350 ms s’écoule (sans attendre la fin d’un
        // envoi qu’il lancerait : il attendrait lui-même la réponse au séjour envoyé).
        const typed = { ...draft, checklist: ['Ajouté pendant l’envoi'] };
        editLikeApp(h, typed);
        const expiredTimers = runPendingTimers(h);
        await flushMicrotasks();

        // Le serveur accepte le séjour envoyé ; uploadLocalData() lit ensuite la fiche owner.
        server.resolve();
        await flushMicrotasks();
        h.__syncTestHooks.setWriteGate(null);
        if (confirmedDuringOwnerRecordRead) emitServerVersion(h);
        ownerRecordRead.resolve();
        await upload;
        await expiredTimers;
        if (!confirmedDuringOwnerRecordRead) emitServerVersion(h);
        assert.equal(h.__syncTestHooks.getState().pendingCloudData, null, `${variant} : plus de choix à faire`);
        assert.deepEqual(h.window.appData, typed, `${variant} : la saisie reste affichée`);

        // La saisie part ensuite, puis le serveur la confirme.
        await drainTimers(h);
        emitServerVersion(h);
        assert.deepEqual(tripWrites(h), [draft, typed], `${variant} : la saisie faite pendant l’envoi est envoyée juste après`);
        assert.equal(pendingJournal(h).disposition, 'synced', `${variant} : elle est réglée une fois envoyée`);
        assert.equal(h.__writes.some(write => write.refused), false, `${variant} : la fiche owner existante n’est pas réécrite (M13)`);
        assert.equal(syncStates(h).at(-1), 'success', `${variant} : l’appli annonce « synchronisé »`);

        // Plus tard, un autre membre modifie un autre champ, à partir de la version du serveur.
        const fromOtherMember = { ...typed, tripStart: '2027-05-01' };
        h.__syncTestHooks.emitSnapshot('user-a', fromOtherMember, true, true, 'legacy', FROM_SERVER);
        assert.deepEqual(h.window.appData, fromOtherMember, `${variant} : son changement est appliqué sans effacer la saisie`);
    }
});

test('« Enregistrer ce séjour en ligne » — la version d’un autre membre reçue pendant la lecture de la fiche owner est réunie avec la saisie', async () => {
    const h = await makeHarness({ cloudDocuments: new Map([[OWNER_RECORD_PATH, { uid: 'user-a', ownerUid: 'user-a', role: 'owner' }]]) });
    refuseOwnerRecordRewrite(h);
    h.window.appData = { tripTitle: 'Version enregistrée' };
    await connectAndReady(h, USER_A);
    const ownerRecordRead = deferred();
    delayOwnerRecordRead(h, ownerRecordRead.promise);
    const draft = { tripTitle: 'Brouillon local' };
    editLikeApp(h, draft);
    h.__syncTestHooks.emitSnapshot('user-a', { tripTitle: 'Version d’un autre membre' }, true, true, 'legacy', FROM_SERVER);

    const server = deferred();
    h.__syncTestHooks.setWriteGate(server.promise);
    const upload = h.__syncTestHooks.uploadLocalData();
    await flushMicrotasks();
    h.__syncTestHooks.emitSnapshot('user-a', draft, true, false, 'legacy', LOCAL_ECHO);
    const typed = { ...draft, checklist: ['Ajouté pendant l’envoi'] };
    editLikeApp(h, typed);
    server.resolve();
    await flushMicrotasks();
    h.__syncTestHooks.setWriteGate(null);

    // Pendant la lecture de la fiche owner, un autre membre écrit par-dessus le séjour envoyé.
    const fromOtherMember = { ...draft, notes: 'ajout d’un autre membre après l’envoi' };
    h.__syncTestHooks.emitSnapshot('user-a', fromOtherMember, true, true, 'legacy', FROM_SERVER);
    ownerRecordRead.resolve();
    await upload;
    await drainTimers(h);

    const both = { ...fromOtherMember, checklist: typed.checklist };
    assert.deepEqual(JSON.parse(JSON.stringify(h.window.appData)), both);
    assert.deepEqual(h.__syncTestHooks.getCloudData('user-a').data, both, 'rien n’est écrasé');
    assert.equal(h.__syncTestHooks.getState().pendingCloudData, null);
});

test('« Enregistrer ce séjour en ligne » — après un refus et un rechargement, le nouveau refus reste affiché', async () => {
    // 1) Une modification est refusée par le serveur ; elle reste en attente sur l’appareil.
    const first = await makeHarness();
    first.window.appData = { tripTitle: 'Version enregistrée' };
    await connectAndReady(first, USER_A);
    const server = deferred();
    first.__syncTestHooks.setWriteGate(server.promise);
    const edit = { tripTitle: 'Modification refusée' };
    const sending = first.__syncTestHooks.runTimer(editLikeApp(first, edit));
    await flushMicrotasks();
    first.__syncTestHooks.emitSnapshot('user-a', edit, true, false, 'legacy', LOCAL_ECHO);
    server.reject(permissionDenied());
    await sending;
    first.__syncTestHooks.emitSnapshot('user-a', { tripTitle: 'Version enregistrée' }, true, false, 'legacy', FROM_SERVER);

    // 2) Rechargement : la modification est reprise, le choix entre les deux versions est proposé.
    const second = await makeHarness({ storage: first.__localStorageMap, cloudDocuments: first.__cloudDocuments });
    await second.__syncTestHooks.handleUserState(USER_A);
    second.__syncTestHooks.emitSnapshot('user-a', { tripTitle: 'Version enregistrée' }, true, false, 'legacy', FROM_SERVER);
    assert.equal(second.__syncTestHooks.getState().pendingCloudData?.data.tripTitle, 'Version enregistrée', 'le choix est proposé');

    // 3) « Enregistrer ce séjour en ligne » : le serveur refuse encore, puis le SDK revient à sa version.
    const retry = deferred();
    second.__syncTestHooks.setWriteGate(retry.promise);
    const upload = second.__syncTestHooks.uploadLocalData();
    await flushMicrotasks();
    second.__syncTestHooks.emitSnapshot('user-a', edit, true, false, 'legacy', LOCAL_ECHO);
    retry.reject(permissionDenied());
    await upload;
    second.__syncTestHooks.setWriteGate(null);
    second.__syncTestHooks.emitSnapshot('user-a', { tripTitle: 'Version enregistrée' }, true, false, 'legacy', FROM_SERVER);

    assert.equal(syncStates(second).at(-1), 'error', 'le refus reste affiché');
    assert.deepEqual(second.window.appData, edit, 'la modification reste affichée');
    assert.equal(pendingJournal(second).disposition, 'pending', 'elle reste à synchroniser');
    assert.equal(second.__syncTestHooks.getState().pendingCloudData?.data.tripTitle, 'Version enregistrée', 'le choix reste proposé');
});

test('« Enregistrer ce séjour en ligne » — séjour encore local : le refus du premier envoi reste affiché', async () => {
    const h = await harnessWithLocalTripOnly(new Map());
    const server = deferred();
    h.__syncTestHooks.setWriteGate(server.promise);
    const upload = h.__syncTestHooks.uploadLocalData();
    await flushMicrotasks();
    h.__syncTestHooks.emitSnapshot('user-a', h.window.appData, true, false, 'legacy', LOCAL_ECHO);
    server.reject(permissionDenied());
    await upload;
    h.__syncTestHooks.setWriteGate(null);
    // Annulation : pour le serveur, le document n’existe toujours pas.
    h.__syncTestHooks.emitSnapshot('user-a', null, false, false, 'legacy', FROM_SERVER);

    assert.equal(syncStates(h).at(-1), 'error', 'le refus n’est pas remplacé par « séjour encore local »');
    assert.equal(h.window.appData.tripTitle, 'Séjour encore local', 'le séjour reste affiché');
    assert.equal(h.__writes.length, 1, 'rien n’est renvoyé tout seul');
});

// ——— Contrôles : parcours voisins, qui doivent continuer à marcher ———

test('contrôle — invitation acceptée : le séjour partagé remplace les données locales, puis la modification d’un autre membre est appliquée', async () => {
    const USER_B = { uid: 'user-b', email: 'b@example.test' };
    const h = await makeHarness({ cloudDocuments: new Map([
        ['tripInvites/invitation-porto', { ownerUid: 'owner-o', tripId: 'legacy', inviteeEmail: 'b@example.test', tripTitle: 'Porto', expiresAt: { toDate: () => new Date(Date.now() + 86_400_000) } }],
        ['userTrips/owner-o', { ownerUid: 'owner-o', data: { tripTitle: 'Porto' } }]
    ]) });
    h.window.location.href = 'https://getready.example/?invite=invitation-porto';
    h.window.appData = { tripTitle: 'Ancienne démo restée dans le navigateur' };
    await h.__syncTestHooks.handleUserState(USER_B);
    assert.equal(h.__syncTestHooks.getState().activeOwnerUid, 'owner-o');
    assert.ok(h.__cloudDocuments.has('userTrips/owner-o/members/user-b'), 'la fiche de membre est créée');

    h.__syncTestHooks.emitSnapshot('owner-o', { tripTitle: 'Porto' }, true, false, 'legacy', FROM_SERVER);
    assert.equal(h.window.appData.tripTitle, 'Porto', 'le séjour partagé remplace les données locales');
    assert.equal(h.__syncTestHooks.getState().syncReady, true);
    h.__syncTestHooks.emitSnapshot('owner-o', { tripTitle: 'Porto modifié' }, true, true, 'legacy', FROM_SERVER);
    assert.equal(h.window.appData.tripTitle, 'Porto modifié', 'la modification de l’autre membre est appliquée');
    assert.equal(h.__syncTestHooks.getState().pendingCloudData, null);
    assert.equal(h.__writes.some(write => write.ref.path === 'userTrips/owner-o'), false, 'rien n’est écrit dans le séjour partagé');
});

test('contrôle — retour de la connexion pendant un envoi accepté : pas de second envoi, puis « synchronisé »', async () => {
    const h = await makeHarness();
    h.window.appData = { tripTitle: 'Version enregistrée' };
    await connectAndReady(h, USER_A);
    const server = deferred();
    h.__syncTestHooks.setWriteGate(server.promise);
    const edit = { tripTitle: 'Envoyée sur un réseau lent' };
    const sending = h.__syncTestHooks.runTimer(editLikeApp(h, edit));
    await flushMicrotasks();
    h.__syncTestHooks.emitSnapshot('user-a', edit, true, false, 'legacy', LOCAL_ECHO);
    h.__syncTestHooks.dispatchOnline();
    const expiredTimers = runPendingTimers(h);
    server.resolve();
    await sending;
    await expiredTimers;
    await flushMicrotasks();
    h.__syncTestHooks.setWriteGate(null);
    emitServerVersion(h);

    assert.equal(h.__writes.length, 1, 'un seul envoi');
    assert.equal(h.__syncTestHooks.getState().pendingCloudSaves.size, 0);
    assert.equal(pendingJournal(h).disposition, 'synced');
    assert.equal(syncStates(h).at(-1), 'success');
});

// ——— Lot 0.5 · défauts D1, D2, D3 trouvés pendant le portage des scénarios (corrigés à l’étape 2) ———
// État résumé de la synchronisation, pour des assertions lisibles.
function stateOf(h) {
    const s = h.__syncTestHooks.getState();
    return {
        écran: JSON.stringify(h.window.appData),
        syncReady: s.syncReady,
        choix: s.pendingCloudData ? JSON.stringify(s.pendingCloudData.data) : null,
        brouillon: s.pendingCloudSaves.get('user-a:user-a')?.data ? JSON.stringify(s.pendingCloudSaves.get('user-a:user-a').data) : null,
        journal: (() => { try { return pendingJournal(h).disposition; } catch { return null; } })(),
        serveur: JSON.stringify(h.__syncTestHooks.getCloudData('user-a')?.data ?? null),
        écritures: tripWrites(h).map(d => d.tripTitle).join(' | '),
        états: syncStates(h).slice(-5).join(' → '),
        message: h.__syncStatus.textContent
    };
}

// D1-a : conflit non tranché, un instantané identique arrive (autre membre qui réécrit la même version), puis aller-retour.
test('D1 — un choix non tranché n’est pas réglé par un instantané identique suivi d’un aller-retour de séjour', async () => {
    const h = await makeHarness();
    h.window.appData = { tripTitle: 'Version enregistrée' };
    await connectAndReady(h, USER_A);
    const draft = { tripTitle: 'Brouillon local' };
    editLikeApp(h, draft);
    const fromOtherMember = { tripTitle: 'Version d’un autre membre' };
    h.__syncTestHooks.emitSnapshot('user-a', fromOtherMember, true, true, 'legacy', FROM_SERVER);
    assert.ok(h.__syncTestHooks.getState().pendingCloudData, 'choix proposé');
    // Même contenu, autre instantané (par exemple l’autre membre réenregistre la même version : updatedAt change).
    h.__syncTestHooks.emitSnapshot('user-a', fromOtherMember, true, true, 'legacy', FROM_SERVER);
    // L’utilisateur ouvre un autre séjour sans avoir choisi, puis revient.
    await h.__syncTestHooks.changeActiveTrip('owner-b');
    h.__syncTestHooks.emitSnapshot('owner-b', { tripTitle: 'Séjour B' }, true, true, 'legacy', FROM_SERVER);
    await h.__syncTestHooks.changeActiveTrip('user-a');
    h.__syncTestHooks.emitSnapshot('user-a', fromOtherMember, true, false, 'legacy', FROM_SERVER);
    const auRetour = stateOf(h);
    await drainTimers(h);
    const fin = stateOf(h);

    assert.ok(auRetour.choix, 'le choix entre les deux versions est reproposé');
    assert.equal(fin.serveur, JSON.stringify(fromOtherMember), 'la version de l’autre membre n’est pas écrasée sans choix');
});

// D1-b : « Sauvegarder » refusé (l’erreur reste affichée), puis aller-retour : le brouillon refusé repart-il tout seul ?
test('D1 — après un « Sauvegarder » refusé et un aller-retour de séjour, la version refusée ne repart pas toute seule', async () => {
    const h = await makeHarness();
    h.window.appData = { tripTitle: 'Version enregistrée' };
    await connectAndReady(h, USER_A);
    const draft = { tripTitle: 'Brouillon refusé' };
    editLikeApp(h, draft);
    const fromOtherMember = { tripTitle: 'Version d’un autre membre' };
    h.__syncTestHooks.emitSnapshot('user-a', fromOtherMember, true, true, 'legacy', FROM_SERVER);
    const server = deferred();
    h.__syncTestHooks.setWriteGate(server.promise);
    const upload = h.__syncTestHooks.uploadLocalData();
    await flushMicrotasks();
    h.__syncTestHooks.emitSnapshot('user-a', draft, true, false, 'legacy', LOCAL_ECHO);
    server.reject(permissionDenied());
    await upload;
    h.__syncTestHooks.setWriteGate(null);
    h.__syncTestHooks.emitSnapshot('user-a', fromOtherMember, true, false, 'legacy', FROM_SERVER);
    await h.__syncTestHooks.changeActiveTrip('owner-b');
    h.__syncTestHooks.emitSnapshot('owner-b', { tripTitle: 'Séjour B' }, true, true, 'legacy', FROM_SERVER);
    await h.__syncTestHooks.changeActiveTrip('user-a');
    // Les règles refusent toujours cette version.
    const again = deferred();
    again.promise.catch(() => {}); // refus prêt, même si aucune écriture ne l’attend
    h.__syncTestHooks.setWriteGate(again.promise);
    h.__syncTestHooks.emitSnapshot('user-a', fromOtherMember, true, false, 'legacy', FROM_SERVER);
    const auRetour = stateOf(h);
    const timersDone = runPendingTimers(h);
    await flushMicrotasks();
    again.reject(permissionDenied());
    await timersDone;
    await flushMicrotasks();
    h.__syncTestHooks.setWriteGate(null);
    h.__syncTestHooks.emitSnapshot('user-a', fromOtherMember, true, false, 'legacy', FROM_SERVER);
    const fin = stateOf(h);

    assert.ok(fin.choix, 'le choix entre les deux versions reste proposé');
    assert.equal(tripWrites(h).length, 1, 'la version refusée n’est pas renvoyée sans action');
});

// D1-c : même chose via « Choisis la version » (aucun brouillon au premier instantané), saisie pendant le choix.
test('D1 — « Choisis la version » non tranché, saisie pendant le choix, instantané identique, aller-retour : le choix est reproposé', async () => {
    const h = await makeHarness({ cloudDocuments: new Map([['userTrips/user-a', { ownerUid: 'user-a', data: { tripTitle: 'Version du serveur' } }]]) });
    h.window.appData = { tripTitle: 'Version de cet appareil' };
    await h.__syncTestHooks.handleUserState(USER_A);
    h.__syncTestHooks.emitSnapshot('user-a', { tripTitle: 'Version du serveur' }, true, false, 'legacy', FROM_SERVER);
    assert.ok(h.__syncTestHooks.getState().pendingCloudData);
    editLikeApp(h, { tripTitle: 'Version de cet appareil, retouchée pendant le choix' });
    h.__syncTestHooks.emitSnapshot('user-a', { tripTitle: 'Version du serveur' }, true, false, 'legacy', FROM_SERVER);
    await h.__syncTestHooks.changeActiveTrip('owner-b');
    h.__syncTestHooks.emitSnapshot('owner-b', { tripTitle: 'Séjour B' }, true, true, 'legacy', FROM_SERVER);
    await h.__syncTestHooks.changeActiveTrip('user-a');
    h.__syncTestHooks.emitSnapshot('user-a', { tripTitle: 'Version du serveur' }, true, false, 'legacy', FROM_SERVER);
    await drainTimers(h);
    const fin = stateOf(h);

    assert.ok(fin.choix, 'le choix est reproposé');
    assert.equal(JSON.parse(fin.serveur).tripTitle, 'Version du serveur', 'la version du serveur n’est pas écrasée sans choix');
});
// D2 : saisie sur l’écran vide d’un séjour B en cours de chargement (ou vide hors ligne), juste après une saisie sur A
// encore non envoyée (changement de séjour moins de 350 ms après la saisie, ou hors ligne).
test('D2 — une saisie sur l’écran vide de B ne fait pas disparaître le brouillon non envoyé de A', async () => {
    const h = await makeHarness();
    const savedTrip = { tripTitle: 'Séjour A', checklist: ['Passeport'] };
    h.window.appData = structuredClone(savedTrip);
    await connectAndReady(h, USER_A);
    // Saisie S1 sur A ; l’utilisateur change de séjour avant la fin du délai de 350 ms.
    const s1 = { ...savedTrip, checklist: ['Passeport', 'Visa (S1)'] };
    editLikeApp(h, s1);
    await h.__syncTestHooks.changeActiveTrip('user-a', 'trip-b');
    // Hors ligne, B n’a jamais été ouvert ici : écran vide, message « appartiennent à un autre séjour ».
    h.__syncTestHooks.emitSnapshot('user-a', null, false, false, 'trip-b', FROM_CACHE);
    editLikeApp(h, { ...h.window.appData, checklist: ['Ajouté sur B'] });
    // Retour sur A.
    await h.__syncTestHooks.changeActiveTrip('user-a');
    h.__syncTestHooks.emitSnapshot('user-a', savedTrip, true, false, 'legacy', FROM_SERVER);
    const s = h.__syncTestHooks.getState();
    const s1Quelquepart = [...h.__localStorageMap.values()].some(v => v.includes('Visa (S1)')) || tripWrites(h).some(d => JSON.stringify(d).includes('Visa (S1)'));

    assert.ok(s1Quelquepart, 'la saisie S1 de A existe encore quelque part');
});
// D3 : copie locale du séjour (getready_local_trip_data_*) restée à une ancienne version, sans aucun brouillon en
// attente ; le serveur a reçu entre-temps la modification d’un autre membre.
// Limite voulue de D3 : après un rechargement, la version connue du serveur est perdue (gardée en mémoire seulement).
// Une copie locale écrite par l’ancienne version du site peut contenir une saisie jamais envoyée (C2) : on demande.
test('T37 — au rechargement, sans modification en attente : la version plus récente d’un autre membre s’affiche sans question', async () => {
    const first = await makeHarness();
    first.window.appData = { tripTitle: 'Séjour' };
    await connectAndReady(first, USER_A);
    await first.__syncTestHooks.runTimer(editLikeApp(first, { tripTitle: 'Séjour', notes: 'v1' }));
    const second = await makeHarness({ storage: first.__localStorageMap });
    second.window.appData = JSON.parse(first.__localStorageMap.get('voyage_data'));
    await second.__syncTestHooks.handleUserState(USER_A);
    second.__syncTestHooks.emitSnapshot('user-a', { tripTitle: 'Séjour', notes: 'v2 écrite par un autre membre' }, true, true, 'legacy', FROM_SERVER);
    const state = second.__syncTestHooks.getState();
    assert.deepEqual([state.pendingCloudData, state.syncReady], [null, true]);
    assert.equal(second.window.appData.notes, 'v2 écrite par un autre membre');
    assert.equal(second.__writes.length, 0);
});

test('D3 — au rechargement, copie écrite par l’ancienne version du site (sans empreinte) : le choix reste proposé', async () => {
    const first = await makeHarness();
    first.window.appData = { tripTitle: 'Séjour' };
    await connectAndReady(first, USER_A);
    const v1 = { tripTitle: 'Séjour', notes: 'v1' };
    await first.__syncTestHooks.runTimer(editLikeApp(first, v1));
    assert.equal(pendingJournal(first).disposition, 'synced');
    assert.ok(first.__localStorageMap.delete('getready_local_trip_synced_user-a_user-a'), 'empreinte posée par cette version du site');
    const second = await makeHarness({ storage: first.__localStorageMap });
    second.window.appData = JSON.parse(first.__localStorageMap.get('voyage_data'));
    await second.__syncTestHooks.handleUserState(USER_A);
    const v2 = { tripTitle: 'Séjour', notes: 'v2 écrite par un autre membre' };
    second.__syncTestHooks.emitSnapshot('user-a', v2, true, true, 'legacy', FROM_SERVER);
    const s = second.__syncTestHooks.getState();

    assert.equal(s.pendingCloudData?.data.notes, 'v2 écrite par un autre membre', 'la question est posée');
    assert.equal(second.window.appData.notes, 'v1', 'la copie de cet appareil reste affichée');
    assert.equal(second.__writes.length, 0, 'rien n’est envoyé');
});

test('D3 — après un aller-retour de séjour, la modification d’un autre membre s’applique sans question si rien n’attend', async () => {
    const h = await makeHarness();
    h.window.appData = { tripTitle: 'Séjour' };
    await connectAndReady(h, USER_A);
    await h.__syncTestHooks.runTimer(editLikeApp(h, { tripTitle: 'Séjour', notes: 'v1' }));
    await h.__syncTestHooks.changeActiveTrip('owner-b');
    h.__syncTestHooks.emitSnapshot('owner-b', { tripTitle: 'Séjour B' }, true, true, 'legacy', FROM_SERVER);
    await h.__syncTestHooks.changeActiveTrip('user-a');
    const v2 = { tripTitle: 'Séjour', notes: 'v2 écrite par un autre membre' };
    h.__syncTestHooks.emitSnapshot('user-a', v2, true, true, 'legacy', FROM_SERVER);
    const s = h.__syncTestHooks.getState();

    assert.equal(s.pendingCloudData, null, 'pas de question : aucune modification locale n’attend');
});

// ——— Lot 0.5 · constats de la contre-relecture (corrigés à l’étape 2) ———

// Constat 4 : un envoi confirmé pendant que l’on est sur un autre séjour est réglé. Au retour, si un autre membre a
// écrit après lui, sa version s’applique sans faux choix.
test('M11 — un envoi confirmé pendant que l’on est sur un autre séjour est réglé : aucun faux choix au retour', async () => {
    const h = await makeHarness();
    h.window.appData = { tripTitle: 'Séjour A', notes: 'v0' };
    await connectAndReady(h, USER_A);
    const server = deferred();
    h.__syncTestHooks.setWriteGate(server.promise);
    const v1 = { tripTitle: 'Séjour A', notes: 'v1 de cet appareil' };
    const sending = h.__syncTestHooks.runTimer(editLikeApp(h, v1));
    await flushMicrotasks();
    h.__syncTestHooks.emitSnapshot('user-a', v1, true, false, 'legacy', LOCAL_ECHO);

    await h.__syncTestHooks.changeActiveTrip('owner-b');
    h.__syncTestHooks.emitSnapshot('owner-b', { tripTitle: 'Séjour B' }, true, true, 'legacy', FROM_SERVER);
    server.resolve(); // le serveur confirme v1 pendant que l’on est sur B
    await sending;
    h.__syncTestHooks.setWriteGate(null);
    assert.equal(pendingJournal(h).disposition, 'synced', 'v1 est réglée dès la réponse du serveur');

    const v2 = { tripTitle: 'Séjour A', notes: 'v2 d’un autre membre' };
    await h.__syncTestHooks.changeActiveTrip('user-a');
    h.__syncTestHooks.emitSnapshot('user-a', v2, true, true, 'legacy', FROM_SERVER);
    await drainTimers(h);

    assert.equal(h.__syncTestHooks.getState().pendingCloudData, null, 'aucune question');
    assert.deepEqual(h.window.appData, v2, 'la version de l’autre membre s’applique');
    assert.equal(tripWrites(h).length, 1, 'rien n’est renvoyé');
});

// Constat 3 : app.js modifie le séjour affiché sur place. Au retour sur un séjour pendant un envoi, l’écran ne doit
// pas partager l’objet en cours d’envoi, sinon la « version connue » devient la saisie suivante (faux choix).
test('M11 — retour sur un séjour pendant un envoi, puis saisie faite sur place comme app.js : aucune question', async () => {
    const h = await makeHarness();
    const saved = { tripTitle: 'Séjour A', budget: [] };
    h.window.appData = structuredClone(saved);
    await connectAndReady(h, USER_A);
    const server = deferred();
    h.__syncTestHooks.setWriteGate(server.promise);
    const v1 = { tripTitle: 'Séjour A', budget: [{ id: 1, nom: 'Musée' }] };
    const sending = h.__syncTestHooks.runTimer(editLikeApp(h, v1));
    await flushMicrotasks();
    h.__syncTestHooks.emitSnapshot('user-a', v1, true, false, 'legacy', LOCAL_ECHO);

    await h.__syncTestHooks.changeActiveTrip('owner-b');
    h.__syncTestHooks.emitSnapshot('owner-b', { tripTitle: 'Séjour B' }, true, true, 'legacy', FROM_SERVER);
    await h.__syncTestHooks.changeActiveTrip('user-a');
    h.__syncTestHooks.emitSnapshot('user-a', v1, true, false, 'legacy', CACHE_WITH_PENDING_WRITE);
    // Comme app.js : modification sur place, puis copie envoyée à saveToCloud.
    h.window.appData.budget.push({ id: 2, nom: 'Taxi' });
    h.__syncTestHooks.save(JSON.parse(JSON.stringify(h.window.appData)));

    server.resolve();
    await sending;
    h.__syncTestHooks.setWriteGate(null);
    h.__syncTestHooks.emitSnapshot('user-a', v1, true, true, 'legacy', FROM_SERVER);
    await drainTimers(h);

    assert.equal(h.__syncTestHooks.getState().pendingCloudData, null, 'aucun faux choix entre ses propres saisies');
    assert.deepEqual(h.__syncTestHooks.getCloudData('user-a').data.budget.map(item => item.nom), ['Musée', 'Taxi'], 'la saisie faite sur place part ensuite');
});

// Constat 5 : hors ligne, un séjour absent du cache n’est pas « encore local ». Rien n’est proposé à l’envoi ; au retour
// de la connexion, l’écoute est relancée et la version du serveur s’applique.
test('hors ligne, un séjour absent du cache n’est pas présenté comme « encore local » ; au retour de la connexion, il est vérifié', async () => {
    const h = await makeHarness();
    h.window.appData = { tripTitle: 'Séjour A', notes: 'v0' };
    await connectAndReady(h, USER_A);
    await h.__syncTestHooks.runTimer(editLikeApp(h, { tripTitle: 'Séjour A', notes: 'v1' }));
    await h.__syncTestHooks.changeActiveTrip('owner-b');
    h.__syncTestHooks.emitSnapshot('owner-b', { tripTitle: 'Séjour B' }, true, true, 'legacy', FROM_SERVER);

    // Retour sur A hors ligne : le SDK n’a plus le document en cache, et le serveur est injoignable.
    h.__syncTestHooks.setServerReachable(false);
    await h.__syncTestHooks.changeActiveTrip('user-a');
    h.__syncTestHooks.emitSnapshot('user-a', null, false, false, 'legacy', FROM_CACHE);
    await flushMicrotasks();
    assert.doesNotMatch(h.__syncStatus.textContent, /encore local/, 'pas de « séjour encore local »');
    assert.match(h.__syncStatus.textContent, /Hors connexion/);
    assert.equal(h.window.appData.notes, 'v1', 'les données de l’appareil restent affichées');
    // « Enregistrer ce séjour en ligne » n’envoie rien tant que le serveur n’a pas pu être consulté.
    await h.__syncTestHooks.uploadLocalData();
    assert.equal(tripWrites(h).length, 1, 'aucun envoi hors ligne par-dessus la version en ligne');
    assert.match(h.__syncStatus.textContent, /Rien n’est envoyé/);

    // Retour du réseau : l’écoute est relancée (après un court délai), le serveur a une version plus récente.
    h.__syncTestHooks.setServerReachable(true);
    h.__syncTestHooks.dispatchOnline();
    await drainTimers(h);
    const v2 = { tripTitle: 'Séjour A', notes: 'v2 d’un autre membre' };
    h.__syncTestHooks.emitSnapshot('user-a', v2, true, true, 'legacy', FROM_SERVER);
    await drainTimers(h);
    assert.deepEqual(h.window.appData, v2);
    assert.equal(h.__syncTestHooks.getState().pendingCloudData, null);
    assert.equal(tripWrites(h).length, 1, 'rien n’est envoyé par-dessus la version en ligne');
});

// Constat 5, en ligne : avec le cache du SDK (LRU), une absence déjà vue est relue dans le cache (fromCache), même en
// ligne, et le serveur ne renvoie pas d’instantané identique. L’appli lui demande donc confirmation avant de conclure.
test('absence lue dans le cache alors que l’on est en ligne : confirmée par le serveur, l’envoi est proposé', async () => {
    const h = await makeHarness();
    h.window.appData = { tripTitle: 'Séjour encore local' };
    await h.__syncTestHooks.handleUserState(USER_A);
    h.__syncTestHooks.emitSnapshot('user-a', null, false, false, 'legacy', FROM_CACHE);
    assert.match(h.__syncStatus.textContent, /Vérification/, 'rien n’est conclu avant la réponse du serveur');
    await flushMicrotasks();
    assert.match(h.__syncStatus.textContent, /séjour encore local/);
    await h.__syncTestHooks.uploadLocalData();
    assert.deepEqual(tripWrites(h), [{ tripTitle: 'Séjour encore local' }], 'le séjour de l’appareil peut être envoyé');
});

test('absence lue dans le cache, mais le serveur a le séjour : rien n’est conclu, sa version arrive par l’écoute', async () => {
    const cloudDocuments = new Map([['userTrips/user-a', { data: { tripTitle: 'Séjour en ligne' } }]]);
    const h = await makeHarness({ cloudDocuments });
    h.window.appData = { tripTitle: 'Copie de cet appareil' };
    await h.__syncTestHooks.handleUserState(USER_A);
    h.__syncTestHooks.emitSnapshot('user-a', null, false, false, 'legacy', FROM_CACHE);
    await flushMicrotasks();
    assert.doesNotMatch(h.__syncStatus.textContent, /encore local|Hors connexion/, 'ni « encore local » ni « hors connexion »');
    await h.__syncTestHooks.uploadLocalData();
    // (La fiche owner du séjour existant est créée à la connexion : seul l’envoi du séjour compte ici.)
    assert.equal(tripWrites(h).length, 0, 'aucun envoi du séjour tant que la version du serveur n’est pas arrivée');

    h.__syncTestHooks.emitSnapshot('user-a', { tripTitle: 'Séjour en ligne' }, true, false, 'legacy', FROM_SERVER);
    assert.ok(h.__syncTestHooks.getState().pendingCloudData, 'la vraie question est posée, avec la version en ligne');
    assert.equal(h.__syncTestHooks.getState().pendingCloudData.data.tripTitle, 'Séjour en ligne');
});

// Garde-fou (protection que la relecture des tests n’attrapait pas) : après « Prendre la version en ligne », la
// version chargée devient la version connue du serveur. Au retour sur le séjour, un changement d’un autre membre
// s’applique donc sans fausse question.
test('après « Prendre la version en ligne », un changement d’un autre membre s’applique sans question au retour sur le séjour', async () => {
    const h = await makeHarness();
    h.window.appData = { tripTitle: 'Ancienne copie de cet appareil' };
    await h.__syncTestHooks.handleUserState(USER_A);
    h.__syncTestHooks.emitSnapshot('user-a', { tripTitle: 'Version en ligne' }, true, true, 'legacy', FROM_SERVER);
    assert.ok(h.__syncTestHooks.getState().pendingCloudData, 'le choix est proposé à la première connexion');
    await h.__syncTestHooks.loadRemoteData();
    await drainTimers(h);

    await h.__syncTestHooks.changeActiveTrip('owner-b');
    h.__syncTestHooks.emitSnapshot('owner-b', { tripTitle: 'Séjour B' }, true, true, 'legacy', FROM_SERVER);
    await h.__syncTestHooks.changeActiveTrip('user-a');
    const v2 = { tripTitle: 'Version en ligne', notes: 'ajout d’un autre membre' };
    h.__syncTestHooks.emitSnapshot('user-a', v2, true, true, 'legacy', FROM_SERVER);

    assert.equal(h.__syncTestHooks.getState().pendingCloudData, null, 'aucune question');
    assert.deepEqual(h.window.appData, v2);
    assert.equal(tripWrites(h).length, 0, 'rien n’est envoyé');
});

// Écran d’attente (suite de D2) : pendant le chargement d’un séjour sans copie sur cet appareil, l’écran vide
// n’appartient à aucun séjour. Les pages du séjour sont inertes (aucune saisie ne peut s’y perdre) et un message
// l’annonce ; tout redevient normal dès que les données du séjour sont affichées.
function waitingState(h) {
    const pages = [...h.__tripPages.values()];
    return {
        inert: pages.every(page => page.inert) ? 'toutes' : pages.some(page => page.inert) ? 'certaines' : 'aucune',
        waiting: h.__mainContent.classes.has('is-trip-waiting'),
        message: h.__mainContent.dataset.tripScreen || null,
        busy: h.__mainContent.attributes['aria-busy'] || null
    };
}

test('écran d’attente : séjour sans copie sur l’appareil, pages inertes jusqu’à l’arrivée de ses données', async () => {
    const h = await makeHarness();
    await connectAndReady(h, USER_A);
    assert.deepEqual(waitingState(h), { inert: 'aucune', waiting: false, message: null, busy: null }, 'séjour A affiché');

    await h.__syncTestHooks.changeActiveTrip('owner-b');
    assert.deepEqual(waitingState(h), { inert: 'toutes', waiting: true, message: 'Chargement du séjour…', busy: 'true' });

    h.__syncTestHooks.emitSnapshot('owner-b', { tripTitle: 'Séjour B' }, true, true, 'legacy', FROM_SERVER);
    assert.deepEqual(waitingState(h), { inert: 'aucune', waiting: false, message: null, busy: null }, 'données de B affichées');
});

test('écran d’attente : un séjour qui a une copie sur l’appareil s’affiche tout de suite, sans attente', async () => {
    const h = await makeHarness();
    h.window.appData = { tripTitle: 'Séjour A' };
    await connectAndReady(h, USER_A);
    // Une saisie confirmée : l’appareil garde une copie de A.
    await h.__syncTestHooks.runTimer(editLikeApp(h, { tripTitle: 'Séjour A', notes: 'v1' }));
    await h.__syncTestHooks.changeActiveTrip('owner-b');
    h.__syncTestHooks.emitSnapshot('owner-b', { tripTitle: 'Séjour B' }, true, true, 'legacy', FROM_SERVER);
    await h.__syncTestHooks.changeActiveTrip('user-a');
    assert.equal(waitingState(h).waiting, false, 'la copie locale de A est affichée');
    assert.equal(h.window.appData.notes, 'v1');
});

test('écran d’attente : séjour vide confirmé par le serveur, puis hors connexion', async () => {
    const h = await makeHarness();
    await connectAndReady(h, USER_A);
    await h.__syncTestHooks.changeActiveTrip('user-a', 'trip-b');
    h.__syncTestHooks.emitSnapshot('user-a', null, false, false, 'trip-b', FROM_SERVER);
    assert.deepEqual(waitingState(h), { inert: 'toutes', waiting: true, message: 'Ce séjour est vide. Tu peux l’initialiser depuis Réglages ou choisir un autre séjour.', busy: 'false' });

    h.__syncTestHooks.setServerReachable(false);
    await h.__syncTestHooks.changeActiveTrip('owner-c');
    h.__syncTestHooks.emitSnapshot('owner-c', null, false, false, 'legacy', FROM_CACHE);
    await flushMicrotasks();
    assert.deepEqual(waitingState(h), { inert: 'toutes', waiting: true, message: 'Hors connexion : ce séjour n’est pas encore sur cet appareil.', busy: 'false' });
});

// L’écran vide affiché en attendant un séjour B n’est jamais pris pour la version locale d’un séjour C ouvert ensuite
// (sinon « Choisis la version à conserver » proposerait d’écraser C avec un séjour vide).
test('un écran vide affiché en attendant un séjour n’est jamais proposé comme version locale du séjour suivant', async () => {
    const h = await makeHarness();
    await connectAndReady(h, USER_A);
    await h.__syncTestHooks.changeActiveTrip('owner-b');
    await h.__syncTestHooks.changeActiveTrip('owner-c');
    h.__syncTestHooks.emitSnapshot('owner-c', { tripTitle: 'Séjour C', notes: 'programme complet' }, true, true, 'legacy', FROM_SERVER);
    const s = h.__syncTestHooks.getState();
    assert.equal(s.pendingCloudData, null, 'aucune question');
    assert.equal(h.window.appData.tripTitle, 'Séjour C', 'C s’affiche');
    assert.equal(h.__writes.filter(write => write.ref.path === 'userTrips/owner-c').length, 0, 'C n’est jamais réécrit');
});


// ——— T39 : appareil neuf, ou appli tout juste ajoutée à l’écran d’accueil ———
const ONLINE_TRIP = { tripTitle: 'Road trip', programme: [{ id: 1, ville: 'Saint-Malo' }], budget: [{ id: 2, amount: 80 }] };
async function newDeviceWith(localData) {
    const h = await makeHarness({ cloudDocuments: new Map([['userTrips/user-a', { ownerUid: 'user-a', data: ONLINE_TRIP }]]) });
    h.window.appData = localData(h);
    await h.__syncTestHooks.handleUserState(USER_A);
    return h;
}
const receiveOnlineTrip = h => h.__syncTestHooks.emitSnapshot('user-a', ONLINE_TRIP, true, false, 'legacy', FROM_SERVER);

test('T39 — appareil neuf : le séjour en ligne s’ouvre sans question, et rien n’est écrit en ligne', async () => {
    const h = await newDeviceWith(device => device.window.createEmptyTripData());
    receiveOnlineTrip(h);
    await drainTimers(h);
    const state = h.__syncTestHooks.getState();
    assert.equal(h.window.appData.tripTitle, 'Road trip');
    assert.equal(state.syncReady, true);
    assert.equal(state.pendingCloudData, null, 'aucune question');
    assert.equal(tripWrites(h).length, 0, 'le séjour en ligne n’est pas réécrit');
});

test('T39 — appareil neuf, puis une modification : elle part du vrai séjour et le complète', async () => {
    const h = await newDeviceWith(device => device.window.createEmptyTripData());
    receiveOnlineTrip(h);
    editLikeApp(h, { ...h.window.appData, checklist: ['Passeport'] });
    await drainTimers(h);
    assert.equal(tripWrites(h).length, 1);
    const sent = tripWrites(h)[0];
    assert.equal(sent.tripTitle, 'Road trip');
    assert.equal(sent.budget.length, 1, 'le budget en ligne est toujours là');
    assert.deepEqual([...sent.checklist], ['Passeport']);
});

test('T39 — à la moindre différence sur l’appareil, la question reste posée et rien n’est remplacé', async () => {
    const changes = {
        titre: { tripTitle: 'Week-end' }, 'une seule entrée': { checklist: ['Passeport'] }, 'champ inconnu': { notes: 'Code du portail' },
        'valeur différente': { budget: null }
    };
    for (const [name, change] of Object.entries(changes)) {
        const h = await newDeviceWith(device => ({ ...device.window.createEmptyTripData(), ...change }));
        receiveOnlineTrip(h);
        await drainTimers(h);
        assert.ok(h.__syncTestHooks.getState().pendingCloudData, `${name} : choix proposé`);
        assert.deepEqual(JSON.parse(JSON.stringify(h.window.appData)), { ...JSON.parse(JSON.stringify(h.window.createEmptyTripData())), ...change }, `${name} : l’écran ne change pas`);
        assert.equal(tripWrites(h).length, 0, `${name} : rien n’est écrit`);
    }
});

test('T39 — saisie faite sur l’écran vide pendant la connexion : jamais écrasée sans question', async () => {
    const h = await newDeviceWith(device => device.window.createEmptyTripData());
    editLikeApp(h, { ...h.window.createEmptyTripData(), checklist: ['Ajouté avant la réponse du serveur'] });
    receiveOnlineTrip(h);
    await drainTimers(h);
    assert.ok(h.__syncTestHooks.getState().pendingCloudData, 'choix proposé');
    assert.deepEqual([...h.window.appData.checklist], ['Ajouté avant la réponse du serveur']);
    assert.equal(tripWrites(h).length, 0);
});

test('T39 — modèle du séjour vide absent : par prudence, la question reste posée', async () => {
    const h = await newDeviceWith(device => device.window.createEmptyTripData());
    delete h.window.createEmptyTripData;
    receiveOnlineTrip(h);
    assert.ok(h.__syncTestHooks.getState().pendingCloudData);
});


// ——— T1 et T35 : créer son séjour depuis celui de quelqu’un d’autre, séjour partagé supprimé ———
const ownTripWrites = h => h.__writes.filter(write => /^userTrips\/user-a\/trips\/[^/]+$/.test(write.ref.path));
const foreignWrites = h => h.__writes.filter(write => write.ref.path.startsWith('userTrips/owner-b'));

test('T1 — « Nouveau séjour » pendant que le séjour de quelqu’un d’autre est ouvert : créé chez soi, puis ouvert', async () => {
    const h = await makeHarness({ tripName: 'Mon week-end' });
    await connectAndReady(h, USER_A);
    await h.__syncTestHooks.changeActiveTrip('owner-b');
    h.__syncTestHooks.emitSnapshot('owner-b', { tripTitle: 'Séjour B', budget: [{ id: 1 }] }, true, true, 'legacy', FROM_SERVER);
    await h.__syncTestHooks.createTrip();
    const [created] = ownTripWrites(h);
    assert.equal(created.data.ownerUid, 'user-a');
    assert.equal(created.data.data.tripTitle, 'Mon week-end');
    assert.equal(created.data.data.budget.length, 0, 'rien du séjour de B n’est copié');
    assert.equal(h.__writes.some(write => write.ref.path === `${created.ref.path}/members/user-a` && write.data.role === 'owner'), true);
    assert.equal(foreignWrites(h).length, 0, 'le séjour de B n’est pas touché');
    const state = h.__syncTestHooks.getState();
    assert.deepEqual([state.activeOwnerUid, state.activeTripId], ['user-a', created.data.tripId]);
});

test('T1 — déconnexion pendant l’enregistrement du nouveau séjour : rien ne s’ouvre, il sera là à la prochaine connexion', async () => {
    const h = await makeHarness({ tripName: 'Mon week-end' });
    await connectAndReady(h, USER_A);
    const gate = deferred();
    h.__syncTestHooks.setWriteGate(gate.promise);
    const creation = h.__syncTestHooks.createTrip();
    await flushMicrotasks();
    await h.__syncTestHooks.handleUserState(null);
    gate.resolve();
    await creation;
    assert.equal(h.__syncTestHooks.getState().activeOwnerUid, null, 'aucun séjour ouvert après la déconnexion');
    assert.deepEqual(JSON.parse(h.__localStorageMap.get('getready_active_trip_user-a')), ['user-a', ownTripWrites(h)[0].data.tripId]);
});

test('T35 — séjour partagé supprimé : signalé, jamais recréé chez l’autre ; l’accueil reste utilisable pour créer le sien', async () => {
    const h = await makeHarness({ tripName: 'Mon week-end' });
    await connectAndReady(h, USER_A);
    await h.__syncTestHooks.changeActiveTrip('owner-b');
    h.__syncTestHooks.emitSnapshot('owner-b', null, false, false, 'legacy', FROM_SERVER);
    assert.equal(h.__syncTestHooks.publishedDashboardTrips().missing, true);
    assert.equal(h.__tripPages.get('page-accueil').inert, false);
    assert.equal(h.__tripPages.get('page-budget').inert, true, 'aucune saisie perdue dans un séjour qui n’existe plus');
    await h.__syncTestHooks.uploadLocalData();
    assert.equal(foreignWrites(h).length, 0);
    await h.__syncTestHooks.createTrip();
    assert.equal(ownTripWrites(h).length, 1);
    assert.equal(h.__syncTestHooks.publishedDashboardTrips().missing, false, 'le nouveau séjour n’est pas signalé comme disparu');
});

test('T35 — séjour partagé supprimé pendant qu’il est ouvert : la copie reste affichée, les saisies sont gardées sans partir', async () => {
    const h = await makeHarness();
    await connectAndReady(h, USER_A);
    await h.__syncTestHooks.changeActiveTrip('owner-b');
    const shared = { tripTitle: 'Séjour B', checklist: ['Passeport'] };
    h.__syncTestHooks.emitSnapshot('owner-b', shared, true, true, 'legacy', FROM_SERVER);
    h.__syncTestHooks.emitSnapshot('owner-b', null, false, false, 'legacy', FROM_SERVER);
    assert.equal(h.window.appData.tripTitle, 'Séjour B');
    assert.equal(waitingState(h).waiting, false);
    editLikeApp(h, { ...shared, checklist: ['Passeport', 'Visa'] });
    await drainTimers(h);
    assert.equal(foreignWrites(h).length, 0, 'rien n’est envoyé');
    assert.ok([...h.__localStorageMap].some(([key, value]) => key.startsWith('getready_local_trip_data_') && key.includes('owner-b') && value.includes('Visa')), 'la saisie est gardée sur l’appareil');
    // Le séjour revient en ligne (restauré) : il n'est plus signalé, et la saisie n'écrase rien sans question.
    h.__syncTestHooks.emitSnapshot('owner-b', shared, true, false, 'legacy', FROM_SERVER);
    assert.equal(h.__syncTestHooks.publishedDashboardTrips().missing, false);
    assert.ok(h.__syncTestHooks.getState().pendingCloudData, 'choix proposé');
});


// ——— Fenêtres de l’appli (M9) ———
// Les questions passent par window.getReadyDialogs (js/dialogs.js). Contrairement aux fenêtres du navigateur, elles ne
// bloquent pas la page : pendant qu’une question attend, la version en ligne, le séjour ou le compte peuvent changer.
// Chaque réponse est donc revérifiée avant d’écrire.
function controlledDialogs(harness) {
    const questions = [];
    const ask = kind => options => {
        const answer = deferred();
        questions.push({ kind, options, answer });
        return answer.promise;
    };
    harness.window.getReadyDialogs = { askConfirm: ask('confirm'), askText: ask('text'), showMessage: ask('message') };
    return questions;
}

async function withPendingChoice() {
    const h = await makeHarness();
    h.window.appData = { tripTitle: 'Version enregistrée' };
    await connectAndReady(h, USER_A);
    editLikeApp(h, { tripTitle: 'Brouillon local' });
    h.__syncTestHooks.emitSnapshot('user-a', { tripTitle: 'Version d’un autre membre' }, true, true, 'legacy', FROM_SERVER);
    assert.ok(h.__syncTestHooks.getState().pendingCloudData, 'le choix « Deux versions… » est proposé');
    return h;
}

test('fenêtres de l’appli — « Remplacer la version en ligne ? » : une autre version arrivée pendant la question n’est jamais écrasée', async () => {
    const h = await withPendingChoice();
    const questions = controlledDialogs(h);
    const writesBefore = tripWrites(h).length;
    const upload = h.__syncTestHooks.uploadLocalData();
    await flushMicrotasks();
    assert.equal(questions.length, 1);
    assert.equal(questions[0].options.title, 'Remplacer la version en ligne ?');
    assert.equal(questions[0].options.danger, true, 'action qui remplace des données : bouton rouge');

    // Pendant la question, un autre membre enregistre encore une autre version.
    h.__syncTestHooks.emitSnapshot('user-a', { tripTitle: 'Nouvelle version d’un autre membre' }, true, true, 'legacy', FROM_SERVER);
    questions[0].answer.resolve(true);
    await upload;

    assert.equal(tripWrites(h).length, writesBefore, 'rien n’est envoyé');
    assert.equal(h.__syncTestHooks.getState().pendingCloudData.data.tripTitle, 'Nouvelle version d’un autre membre', 'la nouvelle version est proposée');
    assert.match(h.__syncStatus.textContent, /Une nouvelle version est arrivée pendant ta réponse/);
    assert.equal(pendingJournal(h).data.tripTitle, 'Brouillon local', 'le brouillon reste intact');
});

test('fenêtres de l’appli — la même version renvoyée pendant la question ne bloque pas le remplacement ; « Annuler » n’envoie rien', async () => {
    const h = await withPendingChoice();
    const questions = controlledDialogs(h);
    const writesBefore = tripWrites(h).length;
    const cancelled = h.__syncTestHooks.uploadLocalData();
    await flushMicrotasks();
    questions[0].answer.resolve(false);
    await cancelled;
    assert.equal(tripWrites(h).length, writesBefore, '« Annuler » : rien n’est envoyé');

    const upload = h.__syncTestHooks.uploadLocalData();
    await flushMicrotasks();
    h.__syncTestHooks.emitSnapshot('user-a', { tripTitle: 'Version d’un autre membre' }, true, false, 'legacy', FROM_SERVER);
    questions[1].answer.resolve(true);
    await upload;
    assert.deepEqual(tripWrites(h).slice(writesBefore), [{ tripTitle: 'Brouillon local' }], 'la version de cet appareil part une fois');
});

test('fenêtres de l’appli — retirer une personne : rien n’est supprimé si l’on change de séjour pendant la question', async () => {
    const people = () => new Map([['userTrips/user-a/members', [
        { id: 'user-a', data: { uid: 'user-a', ownerUid: 'user-a', role: 'owner', email: 'owner@example.test' } },
        { id: 'member-b', data: { uid: 'member-b', ownerUid: 'user-a', role: 'editor', email: 'ami@example.test' } }
    ]]]);
    const h = await makeHarness({ memberDocs: people() });
    await connectAndReady(h, { uid: 'user-a', email: 'owner@example.test' });
    const questions = controlledDialogs(h);
    const removal = h.__syncTestHooks.removeMember('member-b');
    await flushMicrotasks();
    assert.equal(questions[0].options.title, 'Retirer cette personne\u00a0?');
    assert.equal(questions[0].options.danger, true);
    await h.__syncTestHooks.changeActiveTrip('owner-b');
    questions[0].answer.resolve(true);
    await removal;
    assert.deepEqual(h.__deletedMemberDocs, [], 'aucune suppression sur un séjour qui n’est plus ouvert');

    const confirmed = await makeHarness({ memberDocs: people() });
    await connectAndReady(confirmed, { uid: 'user-a', email: 'owner@example.test' });
    const asked = controlledDialogs(confirmed);
    const done = confirmed.__syncTestHooks.removeMember('member-b');
    await flushMicrotasks();
    asked[0].answer.resolve(true);
    await done;
    assert.deepEqual(confirmed.__deletedMemberDocs, ['userTrips/user-a/members/member-b']);
});

test('fenêtres de l’appli — nouveau séjour : nom demandé dans la fenêtre ; rien n’est créé après une déconnexion ou « Annuler »', async () => {
    const created = h => h.__writes.filter(write => write.ref.path.startsWith('userTrips/user-a/trips/'));
    const h = await makeHarness();
    await connectAndReady(h, USER_A);
    const questions = controlledDialogs(h);
    const creation = h.__syncTestHooks.createTrip();
    await flushMicrotasks();
    assert.equal(questions[0].kind, 'text');
    assert.equal(questions[0].options.label, 'Nom du séjour');
    assert.equal(questions[0].options.confirmLabel, 'Créer le séjour');
    await h.__syncTestHooks.handleUserState(null);
    questions[0].answer.resolve('Voyage de printemps');
    await creation;
    assert.equal(created(h).length, 0, 'déconnexion pendant la question : aucun séjour créé');

    const other = await makeHarness();
    await connectAndReady(other, USER_A);
    const asked = controlledDialogs(other);
    const cancelled = other.__syncTestHooks.createTrip();
    await flushMicrotasks();
    asked[0].answer.resolve(null);
    await cancelled;
    assert.equal(created(other).length, 0, '« Annuler » : aucun séjour créé');
    const accepted = other.__syncTestHooks.createTrip();
    await flushMicrotasks();
    asked[1].answer.resolve('Kyoto en avril');
    await accepted;
    assert.equal(created(other).find(write => !write.ref.path.includes('/members/'))?.data.tripTitle, 'Kyoto en avril');
});

test('fenêtres de l’appli — rejoindre un séjour : rien n’est écrit après une déconnexion pendant la question ni après « Pas maintenant »', async () => {
    const invite = { inviteeEmail: 'a@example.test', ownerUid: 'owner-b', tripId: 'legacy', tripTitle: 'Séjour de B' };
    const memberPath = 'userTrips/owner-b/members/user-a';
    for (const scenario of ['déconnexion', 'pas maintenant', 'rejoindre']) {
        const h = await makeHarness({ cloudDocuments: new Map([['tripInvites/jeton-1', invite]]) });
        h.window.location.href = 'https://getready.example/?invite=jeton-1';
        const questions = controlledDialogs(h);
        const signIn = h.__syncTestHooks.handleUserState(USER_A);
        for (let i = 0; i < 5 && !questions.length; i++) await flushMicrotasks();
        assert.equal(questions[0]?.options.title, 'Rejoindre ce séjour ?', scenario);
        assert.match(questions[0].options.message, /« Séjour de B » avec l’adresse a@example\.test/);
        if (scenario === 'déconnexion') await h.__syncTestHooks.handleUserState(null);
        questions[0].answer.resolve(scenario !== 'pas maintenant');
        await signIn;
        const wrote = h.__writes.some(write => write.ref.path === memberPath);
        assert.equal(wrote, scenario === 'rejoindre', scenario);
    }
});

test('fenêtres de l’appli — copier les données affichées dans un séjour vide : rien n’est copié si l’on change de séjour pendant la question', async () => {
    const h = await makeHarness();
    h.window.appData = { tripTitle: 'Séjour A' };
    await connectAndReady(h, USER_A);
    await h.__syncTestHooks.changeActiveTrip('user-a', 'trip-b');
    h.__syncTestHooks.emitSnapshot('user-a', null, false, false, 'trip-b', FROM_SERVER);
    const questions = controlledDialogs(h);
    const upload = h.__syncTestHooks.uploadLocalData();
    await flushMicrotasks();
    assert.equal(questions[0].options.title, 'Initialiser ce séjour avec ces données ?');
    await h.__syncTestHooks.changeActiveTrip('user-a');
    questions[0].answer.resolve(true);
    await upload;
    assert.equal(h.__writes.some(write => write.ref.path === 'userTrips/user-a/trips/trip-b'), false);
});

test('fenêtres de l’appli — copie : passage à un autre séjour lui aussi vide pendant la question, rien n’est copié nulle part', async () => {
    const h = await makeHarness();
    h.window.appData = { tripTitle: 'Séjour A' };
    await connectAndReady(h, USER_A);
    await h.__syncTestHooks.changeActiveTrip('user-a', 'trip-b');
    h.__syncTestHooks.emitSnapshot('user-a', null, false, false, 'trip-b', FROM_SERVER);
    const questions = controlledDialogs(h);
    const upload = h.__syncTestHooks.uploadLocalData();
    await flushMicrotasks();
    // Le séjour C n’a pas de copie sur l’appareil : l’écran reste un séjour vide, comme pour B.
    await h.__syncTestHooks.changeActiveTrip('user-a', 'trip-c');
    questions[0].answer.resolve(true);
    await upload;
    assert.equal(h.__writes.some(write => ['userTrips/user-a/trips/trip-b', 'userTrips/user-a/trips/trip-c'].includes(write.ref.path)), false);
});

test('fenêtres de l’appli — copie demandée pendant le chargement : si les données du séjour arrivent entre-temps, rien n’est copié', async () => {
    const h = await makeHarness();
    h.window.appData = { tripTitle: 'Séjour A' };
    await connectAndReady(h, USER_A);
    await h.__syncTestHooks.changeActiveTrip('owner-b');
    const questions = controlledDialogs(h);
    const upload = h.__syncTestHooks.uploadLocalData();
    await flushMicrotasks();
    assert.equal(questions[0].options.title, 'Initialiser ce séjour avec ces données ?');
    // Les données de B arrivent pendant la question : l’écran les affiche.
    h.__syncTestHooks.emitSnapshot('owner-b', { tripTitle: 'Séjour B en ligne' }, true, false, 'legacy', FROM_SERVER);
    assert.equal(h.window.appData.tripTitle, 'Séjour B en ligne');
    questions[0].answer.resolve(true);
    await upload;
    assert.equal(h.__writes.some(write => write.ref.path === 'userTrips/owner-b'), false, 'rien n’est réécrit');
});


// ——— C1 et T37 : réunir deux versions, ne jamais écraser sans prévenir ———
const plain = value => (value === undefined ? undefined : JSON.parse(JSON.stringify(value)));
const TRIP = {
    tripTitle: 'Voyage', tripStart: '2027-05-01', tripEnd: '2027-05-05', budgetCurrency: 'EUR', budgetPeople: ['Léa', 'Yanis'],
    vols: [], checklist: [{ id: 1, texte: 'Passeport', checked: false }, { id: 2, texte: 'Visa', checked: false }],
    checklistsJour: { 10: [{ id: 5, texte: 'Plan du métro', checked: false }] },
    budget: [{ id: 1, nom: 'Hôtel', amount: 80, payeurs: ['Léa'] }], infos: [], transports: [], billets: [], preferences: {},
    programme: [{ id: 10, ville: 'Lisbonne', hotel: '', jours: ['1 mai', '2 mai'], activites: [{ id: 100, date: '1 mai', texte: 'Tram' }] }]
};
const changed = change => { const trip = structuredClone(TRIP); change(trip); return trip; };
const mergeHarness = makeHarness();
const merge = async (mine, theirs, base = TRIP) => plain((await mergeHarness).__syncTestHooks.mergeTripVersions(base, changed(mine), changed(theirs)));

test('C1 — activité déplacée par deux personnes : jamais perdue, jamais en double', async () => {
    const base = structuredClone(TRIP);
    base.programme.push({ id: 11, ville: 'Porto', jours: ['3 mai'], activites: [] }, { id: 12, ville: 'Braga', jours: ['4 mai'], activites: [] });
    const hooks = (await mergeHarness).__syncTestHooks;
    const version = change => { const trip = structuredClone(base); change(trip.programme); return trip; };
    const to = (index, date) => version(stages => { const [activity] = stages[0].activites.splice(0, 1); stages[index].activites.push({ ...activity, date }); });
    const sameStage = version(stages => { stages[0].activites[0].date = '2 mai'; });
    const renamed = version(stages => { stages[0].activites[0].texte = 'Tram 28'; });
    for (const [mine, theirs] of [[to(1, '3 mai'), to(2, '4 mai')], [to(1, '3 mai'), sameStage], [to(1, '3 mai'), renamed], [sameStage, renamed]]) {
        assert.equal(hooks.mergeTripVersions(base, mine, theirs), null, 'la personne choisit');
        assert.equal(hooks.mergeTripVersions(base, theirs, mine), null);
    }
    for (const theirs of [to(1, '3 mai'), base]) {
        const result = plain(hooks.mergeTripVersions(base, to(1, '3 mai'), theirs));
        assert.deepEqual(result.programme.map(stage => stage.activites.length), [0, 1, 0]);
    }
});

test('pays du voyage : deux personnes en choisissent un chacune, les deux sont gardés', async () => {
    const choose = (...codes) => trip => { trip.pays = codes; };
    assert.deepEqual((await merge(choose('JP'), choose('KR'))).pays.sort(), ['JP', 'KR']);
    assert.deepEqual((await merge(choose('JP'), () => {})).pays, ['JP']);
});

test('documents de voyage : deux personnes ajoutent chacune le premier, les deux sont gardés ; même document changé : choix', async () => {
    const add = (id, expire = '2031-01-01') => trip => { trip.travelDocuments = [...(trip.travelDocuments || []).filter(doc => doc.id !== id), { id, type: 'passeport', expire }]; };
    assert.deepEqual((await merge(add(1), add(2))).travelDocuments.map(doc => doc.id).sort(), [1, 2]);
    const base = { ...structuredClone(TRIP), travelDocuments: [{ id: 1, type: 'passeport', expire: '2030-01-01' }, { id: 2, type: 'visa', expire: '2030-01-01' }] };
    const drop = trip => { trip.travelDocuments = trip.travelDocuments.filter(doc => doc.id !== 2); };
    const { mergeTripVersions } = (await mergeHarness).__syncTestHooks;
    const changed = edit => { const trip = structuredClone(base); edit(trip); return trip; };
    assert.deepEqual(plain(mergeTripVersions(base, changed(add(1)), changed(drop))).travelDocuments, [{ id: 1, type: 'passeport', expire: '2031-01-01' }]);
    assert.equal(mergeTripVersions(base, changed(add(1)), changed(add(1, '2032-01-01'))), null);
});

test('C1 — archivage : deux membres rangent le même séjour en même temps, sans question', async () => {
    const archive = key => trip => { trip.archivedBy = { ...trip.archivedBy, [key]: true }; };
    assert.deepEqual((await merge(archive('a'), archive('b'))).archivedBy, { a: true, b: true });
    const base = { ...structuredClone(TRIP), archivedBy: { a: true, b: true } };
    const hooks = (await mergeHarness).__syncTestHooks;
    const without = key => { const trip = structuredClone(base); delete trip.archivedBy[key]; return trip; };
    assert.deepEqual(plain(hooks.mergeTripVersions(base, without('a'), structuredClone(base))).archivedBy, { b: true });
    assert.deepEqual(plain(hooks.mergeTripVersions(base, structuredClone(base), without('a'))).archivedBy, { b: true });
});

test('C1 — plafonds du budget : gardés avec la dépense de l’autre ; changés par les deux, la personne choisit', async () => {
    const limits = total => trip => { trip.budgetLimits = { currency: 'EUR', total }; };
    const spend = trip => { trip.budget.push({ id: 7, nom: 'Train', amount: 20, payeurs: ['Léa'] }); };
    for (const result of [await merge(limits(500), spend), await merge(spend, limits(500))]) {
        assert.deepEqual(result.budgetLimits, { currency: 'EUR', total: 500 });
        assert.deepEqual(result.budget.map(item => item.id).sort(), [1, 7]);
    }
    assert.equal(await merge(limits(500), limits(600)), null);
});

test('C1 — réunir : chacun a touché à une chose différente, tout est gardé', async () => {
    const mine = trip => {
        trip.checklist[0].checked = true;
        trip.budget.push({ id: 7, nom: 'Train', amount: 20, payeurs: ['Léa'] });
        trip.programme[0].activites.push({ id: 101, date: '2 mai', texte: 'Musée' });
        trip.tripTitle = 'Lisbonne à deux';
        trip.budgetPeople.push('Sami');
    };
    const theirs = trip => {
        trip.checklist.splice(1, 1);
        trip.checklist.push({ id: 9, texte: 'Crème solaire', checked: false });
        trip.budget.push({ id: 8, nom: 'Dîner', amount: 45, payeurs: ['Yanis'] });
        trip.programme[0].hotel = 'Alfama';
        trip.programme[0].jours.push('3 mai');
        trip.programme.push({ id: 11, ville: 'Porto', jours: [], activites: [] });
        trip.tripEnd = '2027-05-06';
        trip.checklistsJour[10][0].checked = true;
        trip.preferences.background = 'lisbon';
    };
    for (const result of [await merge(mine, theirs), await merge(theirs, mine)]) {
        assert.deepEqual(result.checklist, [{ id: 1, texte: 'Passeport', checked: true }, { id: 9, texte: 'Crème solaire', checked: false }]);
        assert.deepEqual(result.budget.map(item => item.id).sort(), [1, 7, 8]);
        assert.deepEqual([result.tripTitle, result.tripStart, result.tripEnd], ['Lisbonne à deux', '2027-05-01', '2027-05-06']);
        assert.deepEqual(result.budgetPeople, ['Léa', 'Yanis', 'Sami']);
        assert.deepEqual([result.programme[0].hotel, result.programme[0].jours, result.programme[0].activites.map(item => item.id)], ['Alfama', ['1 mai', '2 mai', '3 mai'], [100, 101]]);
        assert.equal(result.programme[1].ville, 'Porto');
        assert.equal(result.checklistsJour[10][0].checked, true);
        assert.deepEqual(result.preferences, { background: 'lisbon' });
    }
});

test('C1 — réunir : même changement des deux côtés, ou un seul côté modifié', async () => {
    const check = trip => { trip.checklist[0].checked = true; };
    assert.deepEqual(await merge(check, check), changed(check));
    assert.deepEqual(await merge(check, () => {}), changed(check));
    assert.deepEqual(await merge(() => {}, check), changed(check));
});

test('C1 — même chose changée, ou résultat qui n’aurait pas de sens : null, la personne choisit', async () => {
    const cases = {
        'même titre': [trip => { trip.tripTitle = 'A'; }, trip => { trip.tripTitle = 'B'; }],
        'même dépense, deux champs': [trip => { trip.budget[0].amount = 90; }, trip => { trip.budget[0].currency = 'USD'; }],
        'dépense supprimée et modifiée': [trip => { trip.budget = []; }, trip => { trip.budget[0].amount = 90; }],
        'départ de l’un, retour de l’autre': [trip => { trip.tripStart = '2027-05-05'; }, trip => { trip.tripEnd = '2027-05-02'; }],
        'étape supprimée, activité ajoutée': [trip => { trip.programme = []; }, trip => { trip.programme[0].activites.push({ id: 102, date: '1 mai', texte: 'Fado' }); }],
        'étape supprimée, préparatif ajouté': [trip => { trip.programme = []; delete trip.checklistsJour[10]; }, trip => { trip.checklistsJour[10].push({ id: 6, texte: 'Parapluie', checked: false }); }],
        'journée supprimée, activité ajoutée dessus': [trip => { trip.programme[0].jours = ['1 mai']; }, trip => { trip.programme[0].activites.push({ id: 103, date: '2 mai', texte: 'Plage' }); }],
        'personne retirée, dépense ajoutée pour elle': [trip => { trip.budgetPeople = ['Léa']; }, trip => { trip.budget.push({ id: 12, nom: 'Taxi', amount: 9, payeurs: ['Yanis'] }); }],
        'deux ajouts avec le même identifiant': [trip => { trip.infos.push({ id: 3, titre: 'A' }); }, trip => { trip.infos.push({ id: 3, titre: 'B' }); }]
    };
    for (const [name, [mine, theirs]] of Object.entries(cases)) {
        assert.equal(await merge(mine, theirs), null, name);
        assert.equal(await merge(theirs, mine), null, `${name} (dans l’autre sens)`);
    }
    // Étape supprimée alors que sa liste de préparatifs n'existait pas encore au départ.
    const noList = changed(trip => { trip.checklistsJour = {}; });
    const hooks = (await mergeHarness).__syncTestHooks;
    const deleted = structuredClone(noList); deleted.programme = [];
    const added = structuredClone(noList); added.checklistsJour = { 10: [{ id: 6, texte: 'Parapluie', checked: false }] };
    assert.equal(hooks.mergeTripVersions(noList, deleted, added), null);
    // Anciens vols sans identifiant, modifiés des deux côtés : on ne devine pas lequel est lequel.
    const flights = changed(trip => { trip.vols = [{ numero: 'TP1' }]; });
    const withFlight = numero => { const trip = structuredClone(flights); trip.vols.push({ numero }); return trip; };
    assert.equal(hooks.mergeTripVersions(flights, withFlight('TP2'), withFlight('TP3')), null);
});

test('C1 — réunir : 4 000 paires de modifications tirées au hasard, aucun changement perdu ni inventé', async () => {
    const hooks = (await mergeHarness).__syncTestHooks;
    let seed = 20261219;
    const random = max => { seed = (seed * 48271) % 2147483647; return seed % max; };
    const LISTS = ['checklist', 'budget', 'infos', 'billets'];
    const base = changed(trip => { for (const key of LISTS) trip[key] = [1, 2, 3, 4].map(id => ({ id, texte: `${key} ${id}` })); });
    let nextId = 1000;
    const edit = author => {
        const trip = structuredClone(base);
        for (let i = random(4); i >= 0; i -= 1) {
            const list = trip[LISTS[random(LISTS.length)]];
            const action = random(4);
            if (action === 0) list.push({ id: nextId += 1, texte: `ajout de ${author}` });
            else if (action === 1 && list.length) list.splice(random(list.length), 1);
            else if (action === 2 && list.length) list[random(list.length)].texte = `changé par ${author} ${random(3)}`;
            else if (action === 3 && list.length > 1) list.unshift(list.pop());
        }
        return trip;
    };
    const text = item => JSON.stringify(item);
    let merged = 0;
    for (let round = 0; round < 4000; round += 1) {
        const [mine, theirs] = [edit('A'), edit('B')];
        const before = JSON.stringify([base, mine, theirs]);
        const result = plain(hooks.mergeTripVersions(base, mine, theirs));
        assert.equal(JSON.stringify([base, mine, theirs]), before, 'les versions de départ ne sont pas modifiées');
        const reverse = plain(hooks.mergeTripVersions(base, theirs, mine));
        assert.equal(result === null, reverse === null, 'même réponse dans les deux sens');
        let realConflict = false;
        for (const key of LISTS) {
            const find = (trip, id) => text(trip[key].find(item => item.id === id));
            const ids = new Set([base, mine, theirs].flatMap(trip => trip[key].map(item => item.id)));
            for (const id of ids) {
                const [b, m, t] = [base, mine, theirs].map(trip => find(trip, id));
                if (m !== t && m !== b && t !== b) realConflict = true;
                else if (result) {
                    assert.equal(find(result, id), m === b ? t : m, `${key} ${id}`);
                    assert.equal(find(reverse, id), m === b ? t : m, `${key} ${id} (autre sens)`);
                }
            }
            if (result) assert.equal(new Set(result[key].map(item => item.id)).size, result[key].length, 'aucun doublon');
        }
        if (realConflict) assert.equal(result, null, 'même élément changé différemment : jamais deviné');
        if (result) merged += 1;
    }
    assert.ok(merged > 1000 && merged < 4000, `les deux cas sont couverts (${merged} réunies)`);
});

async function reloadedWith(first, { before = () => {} } = {}) {
    const second = await makeHarness({ storage: first.__localStorageMap, cloudDocuments: first.__cloudDocuments });
    second.window.appData = JSON.parse(first.__localStorageMap.get('voyage_data'));
    before(second);
    await second.__syncTestHooks.handleUserState(USER_A);
    return second;
}
const serverTrip = h => h.__syncTestHooks.getCloudData('user-a').data;

test('T37 — page rechargée avant la fin de l’enregistrement : la modification part sans question', async () => {
    const first = await makeHarness();
    first.window.appData = structuredClone(TRIP);
    await connectAndReady(first, USER_A);
    const edited = changed(trip => { trip.checklist[0].checked = true; });
    editLikeApp(first, edited);
    const second = await reloadedWith(first);
    emitServerVersion(second);
    assert.equal(second.__syncTestHooks.getState().pendingCloudData, null);
    await drainTimers(second);
    assert.deepEqual(serverTrip(second), edited);
    assert.equal(syncStates(second).includes('pending'), false, 'aucune question, même brève');
});

test('T37 et C1 — pendant que l’appli était fermée, un autre a ajouté autre chose : les deux sont gardés', async () => {
    const first = await makeHarness();
    first.window.appData = structuredClone(TRIP);
    await connectAndReady(first, USER_A);
    editLikeApp(first, changed(trip => { trip.checklist[0].checked = true; }));
    first.__cloudDocuments.set('userTrips/user-a', { data: changed(trip => { trip.infos.push({ id: 4, titre: 'Wifi' }); }) });
    const second = await reloadedWith(first);
    emitServerVersion(second);
    await drainTimers(second);
    for (const trip of [serverTrip(second), plain(second.window.appData)]) assert.deepEqual([trip.checklist[0].checked, trip.infos.length], [true, 1]);
});

test('C1 — l’autre version n’est pas encore arrivée ici : l’enregistrement la relit et réunit les deux, à l’écran aussi', async () => {
    const h = await makeHarness();
    h.window.appData = structuredClone(TRIP);
    await connectAndReady(h, USER_A);
    h.__cloudDocuments.set('userTrips/user-a', { data: changed(trip => { trip.budget.push({ id: 8, nom: 'Dîner', amount: 45, payeurs: ['Yanis'] }); }) });
    editLikeApp(h, changed(trip => { trip.checklist[0].checked = true; }));
    await drainTimers(h);
    for (const trip of [serverTrip(h), plain(h.window.appData), JSON.parse(h.__localStorageMap.get('voyage_data'))]) {
        assert.deepEqual([trip.budget.length, trip.checklist[0].checked], [2, true]);
    }
    assert.equal(pendingJournal(h).disposition, 'synced');
    assert.equal(h.__syncStatus.textContent, 'Tes modifications et celles des autres membres sont réunies.');
});

test('C1 — même élément changé ailleurs, pas encore reçu ici : rien n’est écrit, la question est posée, « Garder » puis « Prendre » marchent', async () => {
    for (const keep of [true, false]) {
        const h = await makeHarness();
        h.window.appData = structuredClone(TRIP);
        await connectAndReady(h, USER_A);
        const theirs = changed(trip => { trip.budget[0].amount = 100; });
        const mine = changed(trip => { trip.budget[0].amount = 90; });
        h.__cloudDocuments.set('userTrips/user-a', { data: structuredClone(theirs) });
        editLikeApp(h, mine);
        await drainTimers(h);
        assert.equal(tripWrites(h).length, 0);
        assert.deepEqual(plain(h.__syncTestHooks.getState().pendingCloudData.data), theirs);
        assert.equal(pendingJournal(h).disposition, 'pending');
        assert.deepEqual(plain(h.window.appData), mine);
        if (keep) await h.__syncTestHooks.uploadLocalData();
        else h.__syncTestHooks.loadRemoteData();
        await drainTimers(h);
        assert.deepEqual(serverTrip(h), keep ? mine : theirs);
        assert.deepEqual(plain(h.window.appData), keep ? mine : theirs);
        assert.equal(h.__syncTestHooks.getState().syncReady, true);
    }
});

test('C1 — « Garder mes changements » ne remplace que la version vue : si une troisième arrive, la question est reposée', async () => {
    const h = await makeHarness();
    h.window.appData = structuredClone(TRIP);
    await connectAndReady(h, USER_A);
    h.__cloudDocuments.set('userTrips/user-a', { data: changed(trip => { trip.budget[0].amount = 100; }) });
    editLikeApp(h, changed(trip => { trip.budget[0].amount = 90; }));
    await drainTimers(h);
    const third = changed(trip => { trip.budget[0].amount = 110; });
    h.__cloudDocuments.set('userTrips/user-a', { data: structuredClone(third) });
    await h.__syncTestHooks.uploadLocalData();
    assert.equal(tripWrites(h).length, 0);
    assert.deepEqual(plain(h.__syncTestHooks.getState().pendingCloudData.data), third);
});

test('C1 — saisie pendant un envoi qui réunit deux versions : rien n’est perdu des trois changements', async () => {
    const h = await makeHarness();
    h.window.appData = structuredClone(TRIP);
    await connectAndReady(h, USER_A);
    h.__cloudDocuments.set('userTrips/user-a', { data: changed(trip => { trip.infos.push({ id: 4, titre: 'Wifi' }); }) });
    const server = deferred();
    h.__syncTestHooks.setWriteGate(server.promise);
    const sending = h.__syncTestHooks.runTimer(editLikeApp(h, changed(trip => { trip.checklist[0].checked = true; })));
    await flushMicrotasks();
    editLikeApp(h, changed(trip => { trip.checklist[0].checked = true; trip.checklist[1].checked = true; }));
    // L'instantané de notre enregistrement arrive avant la réponse (ordre possible avec le vrai SDK).
    h.__syncTestHooks.emitSnapshot('user-a', tripWrites(h)[0], true, false, 'legacy', FROM_SERVER);
    assert.equal(h.__syncTestHooks.getState().pendingCloudData, null, 'reconnu comme le nôtre');
    server.resolve();
    h.__syncTestHooks.setWriteGate(null);
    await sending;
    await drainTimers(h);
    for (const trip of [serverTrip(h), plain(h.window.appData)]) {
        assert.deepEqual([trip.infos.length, trip.checklist.map(item => item.checked)], [1, [true, true]]);
    }
    assert.equal(syncStates(h).includes('pending'), false);
});

test('T36 — serveur injoignable : message « Hors connexion », nouvel essai tout seul, puis enregistrement', async () => {
    const h = await makeHarness();
    h.window.appData = structuredClone(TRIP);
    await connectAndReady(h, USER_A);
    h.__syncTestHooks.setServerReachable(false);
    const edited = changed(trip => { trip.checklist[0].checked = true; });
    await h.__syncTestHooks.runTimer(editLikeApp(h, edited));
    assert.equal(h.__syncStatus.textContent, 'Hors connexion : tes modifications partiront au retour du réseau.');
    assert.equal(syncStates(h).at(-1), 'offline');
    assert.equal(h.timers.size, 1, 'un nouvel essai est prévu, même si le navigateur ne signale pas le retour du réseau');
    assert.equal(pendingJournal(h).disposition, 'pending');
    h.__syncTestHooks.setServerReachable(true);
    h.__syncTestHooks.dispatchOnline();
    await drainTimers(h);
    assert.deepEqual(serverTrip(h), edited);
    assert.equal(syncStates(h).at(-1), 'success');
});

test('C1 — réponse du serveur perdue en route : le nouvel essai voit que c’est déjà enregistré et n’écrit pas deux fois', async () => {
    const h = await makeHarness();
    h.window.appData = structuredClone(TRIP);
    await connectAndReady(h, USER_A);
    const sdk = h.__fakeFirestore;
    const runTransaction = sdk.runTransaction;
    sdk.runTransaction = async function (...args) {
        await runTransaction.apply(this, args);
        sdk.runTransaction = runTransaction;
        throw Object.assign(new Error('réponse perdue'), { code: 'unavailable' });
    };
    const edited = changed(trip => { trip.checklist[0].checked = true; });
    editLikeApp(h, edited);
    await drainTimers(h);
    assert.equal(tripWrites(h).length, 1);
    assert.deepEqual(serverTrip(h), edited);
    assert.equal(pendingJournal(h).disposition, 'synced');
});

test('T37 — plus assez de place pour garder le point de départ : la modification est gardée quand même', async () => {
    const h = await makeHarness();
    h.window.appData = structuredClone(TRIP);
    await connectAndReady(h, USER_A);
    const storage = h.__localStorageMap;
    const set = storage.set.bind(storage);
    storage.set = (key, value) => {
        if (key.startsWith('getready_pending_cloud_save_') && value.includes('baseJson')) throw new Error('QuotaExceededError');
        return set(key, value);
    };
    editLikeApp(h, changed(trip => { trip.checklist[0].checked = true; }));
    assert.equal(pendingJournal(h).data.checklist[0].checked, true);
    assert.equal(pendingJournal(h).disposition, 'pending');
});

// ——— Derniers défauts de la phase 2 : membres (T104, T105), appareil partagé (T102), premier envoi (T101) ———
const PEOPLE = () => [
    { id: 'user-a', data: { uid: 'user-a', ownerUid: 'user-a', role: 'owner', email: 'a@example.test' } },
    { id: 'member-b', data: { uid: 'member-b', ownerUid: 'user-a', role: 'editor', email: 'ami@example.test' } }
];

test('T104 — après « Prendre la version en ligne », la liste des personnes se charge seule', async () => {
    const h = await makeHarness({ memberDocs: new Map([['userTrips/user-a/members', PEOPLE()]]) });
    h.window.appData = { tripTitle: 'Copie de cet appareil' };
    await h.__syncTestHooks.handleUserState(USER_A);
    h.__syncTestHooks.emitSnapshot('user-a', { tripTitle: 'Version en ligne' }, true, true, 'legacy', FROM_SERVER);
    assert.ok(h.__syncTestHooks.getState().pendingCloudData);
    h.__syncTestHooks.loadRemoteData();
    await flushMicrotasks();
    assert.equal(h.__memberStatus.textContent, '2 personnes ont accès à ce séjour.');
});

test('T105 — autre séjour ou lecture impossible : la liste précédente disparaît', async () => {
    const h = await makeHarness({ memberDocs: new Map([['userTrips/user-a/members', PEOPLE()]]) });
    await connectAndReady(h, USER_A);
    await h.__syncTestHooks.loadMembers();
    assert.match(h.__memberList.innerHTML, /ami@example/);
    await h.__syncTestHooks.changeActiveTrip('user-a', 'trip-b');
    assert.equal(h.__memberList.innerHTML, '', 'vidée dès l’ouverture de l’autre séjour');

    await h.__syncTestHooks.changeActiveTrip('user-a');
    h.__syncTestHooks.emitSnapshot('user-a', h.window.appData, true, false, 'legacy', FROM_SERVER);
    await h.__syncTestHooks.loadMembers();
    h.__fakeFirestore.getDocs = async () => { throw permissionDenied(); };
    await h.__syncTestHooks.loadMembers();
    assert.equal(h.__memberList.innerHTML, '');
    assert.match(h.__memberStatus.textContent, /Impossible de charger/);
});

test('T101 — premier envoi d’un séjour : il entre tout de suite dans « Mes séjours »', async () => {
    const h = await makeHarness();
    h.window.appData = { tripTitle: 'Mon premier voyage' };
    await h.__syncTestHooks.handleUserState(USER_A);
    h.__syncTestHooks.emitSnapshot('user-a', null, false, false, 'legacy', FROM_SERVER);
    assert.equal(h.__syncTestHooks.publishedDashboardTrips().trips.length, 0);
    await h.__syncTestHooks.uploadLocalData();
    const published = h.__syncTestHooks.publishedDashboardTrips();
    assert.deepEqual(plain(published.trips.map(trip => [trip.title, trip.ownerUid])), [['Mon premier voyage', 'user-a']]);
    assert.deepEqual([published.selected.ownerUid, published.selected.tripId], ['user-a', 'legacy']);
});

test('T102 — effacer les séjours de l’appareil : seulement les copies enregistrées en ligne, et seulement celles du compte', async () => {
    const h = await makeHarness();
    h.window.appData = { tripTitle: 'Séjour principal' };
    await connectAndReady(h, USER_A);
    await h.__syncTestHooks.runTimer(editLikeApp(h, { tripTitle: 'Séjour principal', notes: 'enregistré' }));
    await h.__syncTestHooks.changeActiveTrip('owner-b', 'trip_b');
    h.__syncTestHooks.emitSnapshot('owner-b', { tripTitle: 'Séjour de B' }, true, true, 'trip_b', FROM_SERVER);
    h.__syncTestHooks.setServerReachable(false);
    await h.__syncTestHooks.runTimer(editLikeApp(h, { tripTitle: 'Séjour de B', notes: 'pas encore parti' }));
    const others = { 'getready_local_trip_data_user-z_user-z': '{"tripTitle":"Autre compte"}', getready_appearance: '{}', 'getready_local_trip_data_user-a_ancien': '{"tripTitle":"Copie de l’ancien site"}' };
    for (const [key, value] of Object.entries(others)) h.__localStorageMap.set(key, value);

    const copies = plain(h.__syncTestHooks.tripCopiesOnDevice(USER_A)).sort((a, b) => a.suffix.localeCompare(b.suffix));
    assert.deepEqual(copies, [{ suffix: 'ancien', isSafe: false }, { suffix: 'owner-b_trip_b', isSafe: false }, { suffix: 'user-a', isSafe: true }]);
    h.__syncTestHooks.forgetTripsOnDevice(USER_A, ['user-a']);
    assert.equal([...h.__localStorageMap.keys()].some(key => /_user-a_user-a(_|$)/.test(key)), false, 'plus rien du séjour principal');
    assert.match(h.__localStorageMap.get('getready_pending_cloud_save_user-a_owner-b_trip_b'), /pas encore parti/, 'la modification pas encore partie est gardée');
    assert.match(h.__localStorageMap.get('voyage_data'), /pas encore parti/, 'le séjour affiché n’est pas celui qu’on efface');
    for (const [key, value] of Object.entries(others)) assert.equal(h.__localStorageMap.get(key), value);
});

test('T102 — copie d’un séjour partagé supprimé en ligne : jamais considérée comme effaçable', async () => {
    const h = await makeHarness();
    await connectAndReady(h, USER_A);
    await h.__syncTestHooks.changeActiveTrip('owner-b');
    h.__syncTestHooks.emitSnapshot('owner-b', { tripTitle: 'Séjour B' }, true, true, 'legacy', FROM_SERVER);
    const ofB = () => plain(h.__syncTestHooks.tripCopiesOnDevice(USER_A)).find(copy => copy.suffix === 'owner-b').isSafe;
    assert.equal(ofB(), true);
    h.__syncTestHooks.emitSnapshot('owner-b', null, false, false, 'legacy', FROM_SERVER);
    assert.equal(ofB(), false, 'c’est peut-être la dernière copie');
});

// ——— E7 : la version qui n'est pas choisie est gardée sur l'appareil ———
async function choiceWithCopies({ full = false } = {}) {
    const h = await withPendingChoice();
    const copies = [];
    h.window.keepReplacedTrip = (mark, data) => { if (!full) copies.push([mark, data.tripTitle]); return !full; };
    return { h, copies };
}
const MARK_A = JSON.stringify(['user-a', 'legacy']);

test('E7 — « Garder mes changements » garde la version en ligne, « Prendre la version en ligne » garde celle de l’appareil', async () => {
    const mine = await choiceWithCopies();
    await mine.h.__syncTestHooks.uploadLocalData();
    assert.deepEqual(mine.copies, [[MARK_A, 'Version d’un autre membre']]);
    assert.equal(serverTrip(mine.h).tripTitle, 'Brouillon local');
    assert.match(mine.h.__syncStatus.textContent, /gardée dans « Copie de secours »/);

    const theirs = await choiceWithCopies();
    theirs.h.__syncTestHooks.loadRemoteData();
    assert.deepEqual(theirs.copies, [[MARK_A, 'Brouillon local']]);
    assert.equal(theirs.h.window.appData.tripTitle, 'Version d’un autre membre');
});

test('E7 — plus de place pour la copie : rien n’est remplacé sans un deuxième accord', async () => {
    for (const choice of ['uploadLocalData', 'loadRemoteData']) {
        for (const accept of [false, true]) {
            const { h } = await choiceWithCopies({ full: true });
            const questions = controlledDialogs(h);
            const done = h.__syncTestHooks[choice]();
            await flushMicrotasks();
            if (choice === 'uploadLocalData') {
                questions.shift().answer.resolve(true);
                await flushMicrotasks();
            }
            assert.equal(questions[0].options.title, 'Continuer sans copie ?');
            assert.equal(questions[0].options.danger, true);
            questions[0].answer.resolve(accept);
            await done;
            await flushMicrotasks();
            const shown = h.window.appData.tripTitle;
            const online = serverTrip(h).tripTitle;
            if (!accept) {
                assert.deepEqual([shown, online], ['Brouillon local', 'Version d’un autre membre'], choice);
                assert.ok(h.__syncTestHooks.getState().pendingCloudData, 'le choix reste proposé');
            } else assert.equal(shown, online, choice);
        }
    }
});
