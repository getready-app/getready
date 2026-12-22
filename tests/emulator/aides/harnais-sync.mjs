// Harnais de bout en bout de la synchronisation : le VRAI js/firebase-sync.js, le VRAI SDK Firestore (paquet npm
// firebase 13.4.0 ; le site charge la même version depuis vendor/) et l'émulateur Firestore. Seul le navigateur est
// simulé (window, document, localStorage), comme dans tests/firebase-sync.test.mjs ; app.js n'est pas chargé.
//
// Chargement du script :
// - il est évalué dans le contexte PRINCIPAL de Node (vm.runInThisContext). Dans un bac à sable
//   (vm.runInNewContext), ses objets viendraient d'un autre « realm » et le SDK les refuserait (setDoc n'accepte
//   que des objets simples) ;
// - il est enveloppé dans une fonction en mode strict : dans le navigateur, c'est un module ES (js/app.js:11 l'importe),
//   donc strict et avec ses propres variables. Chaque appel de cette fonction crée une instance indépendante de
//   l'appli, un « appareil », avec son window, son document, son localStorage et sa propre instance du SDK : deux
//   appareils peuvent tourner dans le même test (C1), et rien ne déborde sur les variables globales de Node.
//
// Banc d'essai : GETREADY_SYNC_SOURCE=/chemin/vers/une-variante.js fait tourner les mêmes tests sur une autre version
// du script (par exemple celle d'avant une correction, extraite avec git show), pour vérifier qu'ils la détectent.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import * as firestore from 'firebase/firestore';

const SOURCE_PATH = process.env.GETREADY_SYNC_SOURCE || fileURLToPath(new URL('../../../js/firebase-sync.js', import.meta.url));

// Même chaîne que tests/firebase-sync.test.mjs (l. 7) : le démarrage navigateur (SDK chargé depuis vendor/, configuration
// du vrai projet getready-77e40) est retiré. Le test fournit lui-même le SDK et la base de l'émulateur (configure).
const BOOTSTRAP = "\nif (isDemoPreviewUrl(window.location.href)) {\n    // The demo uses isolated local data and never needs an account or Firebase.\n    setAuthGate('open');\n} else {\n    createAccountPanel();\n    setAuthGate('loading');\n    initializeFirebase();\n}";

// Crochets de test ajoutés à la fin du script (mêmes noms que dans tests/firebase-sync.test.mjs).
const HOOKS = `
return {
    configure(sdk, database) { firestoreSdk = sdk; db = database; },
    handleUserState(user) { return handleUserState(user); },
    loadRemoteData() { return loadRemoteData(); },
    uploadLocalData() { return uploadLocalData(); },
    createTrip() { return createPersonalTrip(); },
    deleteTrip() { return deleteOpenTrip(); },
    // Changement de séjour, comme le menu « Séjour » du panneau compte.
    changeActiveTrip(ownerUid, tripId) { return changeActiveTrip({ target: { value: JSON.stringify([ownerUid, tripId]) } }); },
    getState() {
        return {
            activeUserUid: activeUser?.uid ?? null,
            activeOwnerUid,
            activeTripId,
            syncReady,
            appDataContextKey,
            pendingCloudSaves,
            pendingCloudData,
            cloudWriteChains,
            remoteVersionChoices,
            // Absents des versions d'avant la correction de C2/M11 (banc d'essai).
            lastKnownServerJson: typeof lastKnownServerJson === 'undefined' ? null : lastKnownServerJson,
            stableJson: typeof stableJson === 'undefined' ? null : stableJson
        };
    }
};`;

// Cache du SDK : par défaut, le paquet 13.4.0 garde les documents (LRU) et livre au retour une copie périmée, ce qui
// masque des défauts. GETREADY_FIRESTORE_GC=eager les oublie dès qu'ils ne sont plus écoutés, comme le cache mémoire
// par défaut de certaines versions du SDK (npm run test:emulator:eager). Les deux réglages doivent passer.
export const CACHE_MODE = process.env.GETREADY_FIRESTORE_GC === 'eager' ? 'eager' : 'lru';
const FIRESTORE_SETTINGS = CACHE_MODE === 'eager'
    ? { localCache: firestore.memoryLocalCache({ garbageCollector: firestore.memoryEagerGarbageCollector() }) }
    : undefined;

let createAppInstance = null;

async function loadSyncScript() {
    if (createAppInstance) return createAppInstance;
    let source = await readFile(SOURCE_PATH, 'utf8');
    assert.ok(source.includes(BOOTSTRAP), `démarrage navigateur introuvable dans ${SOURCE_PATH}`);
    source = source.replace(BOOTSTRAP, '');
    const wrapped = `(function (window, document, localStorage, CustomEvent, console) { 'use strict';\n${source}\n${HOOKS}\n})`;
    // lineOffset : les numéros de ligne des erreurs restent ceux de js/firebase-sync.js.
    createAppInstance = vm.runInThisContext(wrapped, { filename: SOURCE_PATH, lineOffset: -1 });
    return createAppInstance;
}

export const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

export function clone(value) {
    return JSON.parse(JSON.stringify(value));
}

// Même contenu que createEmptyTripData() (js/app.js:639), mêmes clés dans le même ordre.
export function createEmptyTripData() {
    return {
        tripTitle: 'Mon séjour',
        tripStart: '',
        tripEnd: '',
        tripType: 'Vacances',
        tripGroup: 'Autre',
        budgetCurrency: 'EUR',
        budgetPeople: [],
        vols: [],
        programme: [],
        checklist: [],
        checklistsJour: {},
        budget: [],
        infos: [],
        transports: [],
        billets: [],
        preferences: {}
    };
}

// Séjour réaliste : clés de createEmptyTripData(), entrées au format de l'appli (démo New York de js/app.js), déjà
// complétées comme le ferait ensureDataShape() (js/app.js:680), qui n'est pas chargé ici. Les comparaisons de
// l'appli se font sur JSON.stringify : l'ordre des clés compte, et l'émulateur le conserve.
export function realisticTrip() {
    return {
        ...createEmptyTripData(),
        tripTitle: 'Week-end à Lisbonne',
        tripStart: '2027-04-16',
        tripEnd: '2027-04-19',
        tripGroup: 'Amis',
        budgetPeople: ['Mohamed', 'Inès'],
        programme: [{
            id: 1701, ville: 'Lisbonne', hotel: 'Alfama · à réserver', dateStart: '16 avr.', dateEnd: '19 avr.',
            maps: 'https://maps.google.com/?q=Alfama+Lisbonne', jours: ['16 avr.', '17 avr.', '18 avr.', '19 avr.'],
            activites: [{ id: 17101, date: '17 avr.', heure: '10:00', texte: 'Tram 28 jusqu’au château Saint-Georges', lien: '' }]
        }],
        checklist: [{ id: 1, categorie: 'PAPIERS & RÉSERVATIONS', texte: 'Carte d’identité', checked: false }],
        checklistsJour: { 1701: [{ id: 1, texte: 'Vérifier la météo', checked: false }] },
        budget: [{ id: 17801, nom: 'Vols aller-retour', amount: 180, currency: 'EUR', eur: 180, categorie: 'Transport', payeurs: ['Mohamed'], methode: '', paid: false }]
    };
}

// Document du séjour historique et fiche owner, écrits règles désactivées, comme les aurait laissés un premier envoi.
export async function seedOwnTrip(testEnv, user, data) {
    await testEnv.withSecurityRulesDisabled(async context => {
        const db = context.firestore();
        await firestore.setDoc(firestore.doc(db, 'userTrips', user.uid), {
            ownerUid: user.uid, tripId: 'legacy', tripTitle: data.tripTitle, data, updatedAt: firestore.serverTimestamp()
        });
        await firestore.setDoc(firestore.doc(db, 'userTrips', user.uid, 'members', user.uid), {
            uid: user.uid, ownerUid: user.uid, tripId: 'legacy', role: 'owner', email: user.email, joinedAt: firestore.serverTimestamp()
        });
    });
}

// Lecture de vérité sur le serveur : nouvelle instance du SDK, règles désactivées, sans cache.
export async function readServerDoc(testEnv, ...path) {
    let result = null;
    await testEnv.withSecurityRulesDisabled(async context => {
        const snapshot = await firestore.getDoc(firestore.doc(context.firestore(), ...path));
        result = snapshot.exists() ? snapshot.data() : null;
    });
    return result;
}

// Attend qu'une condition soit vraie (vrais minuteurs : le SDK s'en sert). En cas de dépassement, le message contient
// le déroulé des appareils pour comprendre où la séquence s'est arrêtée.
export async function waitUntil(description, predicate, { devices = [], timeoutMs = 15000 } = {}) {
    const deadline = Date.now() + timeoutMs;
    while (!(await predicate())) {
        if (Date.now() > deadline) {
            throw new Error(`Délai dépassé (${timeoutMs} ms) : ${description}\n${devices.map(device => device.trace()).join('\n')}`);
        }
        await sleep(25);
    }
}

// Attend que les appareils n'aient plus rien fait pendant quietMs : aucun événement noté, aucune écriture en cours,
// aucun envoi programmé. quietMs dépasse le délai de 350 ms de schedulePendingSave : un envoi en retard serait vu.
export async function waitForQuiet(devices, { quietMs = 800, timeoutMs = 15000 } = {}) {
    const deadline = Date.now() + timeoutMs;
    let lastCount = -1;
    let lastChange = Date.now();
    for (;;) {
        const count = devices.reduce((sum, device) => sum + device.timeline.length, 0);
        const busy = devices.some(device => device.isBusy());
        if (count !== lastCount || busy) {
            lastCount = count;
            lastChange = Date.now();
        } else if (Date.now() - lastChange >= quietMs) {
            return;
        }
        if (Date.now() > deadline) {
            throw new Error(`Les appareils ne se calment pas (${timeoutMs} ms)\n${devices.map(device => device.trace()).join('\n')}`);
        }
        await sleep(25);
    }
}

// Noms lisibles des versions du séjour dans les déroulés (sinon : leur titre).
const versionNames = new Map();
export function nameVersion(data, name) {
    versionNames.set(JSON.stringify(data), name);
    return data;
}

function describeData(data) {
    if (!data) return '(absent)';
    return `« ${versionNames.get(JSON.stringify(data)) ?? data.tripTitle} »`;
}

// Un appareil : une instance de js/firebase-sync.js, connectée à l'émulateur avec le compte `user`.
// storage : contenu du localStorage au démarrage (page rechargée : copie de celui d'un appareil précédent).
export async function createDevice(testEnv, { name, user, appData, storage: savedStorage = [], origin = Date.now(), tripName = null }) {
    const createApp = await loadSyncScript();
    const storage = new Map(savedStorage);
    const timeline = [];
    const states = [];
    const writes = [];
    const snapshots = [];
    const consoleErrors = [];
    const ownerUid = user.uid;
    const journalKey = `getready_pending_cloud_save_${encodeURIComponent(user.uid)}_${encodeURIComponent(ownerUid)}`;

    const note = (kind, text) => {
        const entry = { t: Date.now() - origin, kind, text };
        timeline.push(entry);
        if (process.env.E2E_TRACE) process.stderr.write(`[${name}] ${entry.t} ms · ${kind} · ${text}\n`);
        return entry;
    };
    const readJournal = () => {
        const saved = storage.get(journalKey);
        return saved ? JSON.parse(saved) : null;
    };

    // --- document : seulement les éléments du panneau Compte que lit le code testé ---
    function element(id, initiallyHidden = false) {
        let text = '';
        let hidden = initiallyHidden;
        const item = { id, dataset: {}, options: [], value: '', innerHTML: '', disabled: false, focus() {}, select() {} };
        Object.defineProperty(item, 'textContent', { enumerable: true, get: () => text, set: value => { text = String(value); } });
        Object.defineProperty(item, 'hidden', {
            enumerable: true,
            get: () => hidden,
            set: value => {
                const next = !!value;
                if (id === 'cloud-sync-choice' && next !== hidden) note('choix', next ? 'choix des versions masqué' : 'choix des versions AFFICHÉ');
                hidden = next;
            }
        });
        return item;
    }
    const elements = new Map([
        ['cloud-sync-status', element('cloud-sync-status')],
        ['cloud-share-tools', element('cloud-share-tools', true)],
        ['cloud-sync-choice', element('cloud-sync-choice', true)],
        ['cloud-sync-choice-copy', element('cloud-sync-choice-copy')],
        ['cloud-load-remote', element('cloud-load-remote', true)],
        ['cloud-upload-local', element('cloud-upload-local')],
        ['cloud-members-status', element('cloud-members-status')],
        ['cloud-members-list', element('cloud-members-list')]
    ]);
    // L'écran de connexion (#auth-gate), le formulaire et le sélecteur de séjours sont absents : le code les ignore.
    const document = {
        getElementById: id => elements.get(id) || null,
        querySelector: () => null
    };

    // --- window : ce que js/app.js fournit à js/firebase-sync.js ---
    const windowListeners = new Map();
    const window = {
        appData: clone(appData),
        createEmptyTripData,
        resetAppDataForSyncContext() { this.appData = createEmptyTripData(); },
        location: { href: 'http://localhost:8000/' },
        history: { replaceState() {} },
        confirm(message) { note('confirm', message); return true; },
        prompt() { return tripName; },
        addEventListener(type, callback) {
            if (!windowListeners.has(type)) windowListeners.set(type, []);
            windowListeners.get(type).push(callback);
        },
        removeEventListener() {},
        dispatchEvent(event) {
            if (event.type === 'getready:sync-status') {
                const message = elements.get('cloud-sync-status').textContent;
                states.push({ state: event.detail.state, message });
                note('état', `${event.detail.state} · ${message}`);
            } else if (event.type === 'online') {
                note('réseau', 'événement « online » du navigateur');
            }
            for (const callback of windowListeners.get(event.type) || []) callback(event);
            return true;
        }
    };

    const localStorage = {
        getItem: key => (storage.has(key) ? storage.get(key) : null),
        setItem: (key, value) => { storage.set(String(key), String(value)); },
        removeItem: key => { storage.delete(String(key)); }
    };

    const deviceConsole = {
        log() {},
        info() {},
        debug() {},
        warn: (...args) => note('console.warn', args.map(String).join(' ')),
        error: (message, error) => {
            consoleErrors.push({ message, code: error?.code ?? null });
            note('console.error', `${message} ${error?.code ?? error?.message ?? ''}`);
        }
    };

    // --- SDK : le vrai module 'firebase/firestore', avec setDoc et onSnapshot observés (la promesse rendue à l'appli
    // est celle du SDK, sans étape de plus) ---
    let offline = false;
    // Réponse lente : le serveur a traité l'enregistrement, mais sa réponse n'est pas encore arrivée (holdReplies).
    let replies = null;
    const sdk = {
        ...firestore,
        setDoc(ref, data, ...rest) {
            const entry = { path: ref.path, data: data?.data ? clone(data.data) : null, outcome: 'en attente' };
            writes.push(entry);
            const target = ref.path === `userTrips/${ownerUid}` ? `séjour ${describeData(entry.data)}` : ref.path;
            note('envoi', `setDoc ${target}`);
            const promise = firestore.setDoc(ref, data, ...rest);
            promise.then(() => {
                entry.outcome = 'acceptée';
                note('réponse', `acceptée : ${target}`);
            }, error => {
                entry.outcome = error?.code || String(error);
                note('réponse', `REFUSÉE (${entry.outcome}) : ${target}`);
            });
            return promise;
        },
        // Enregistrement d'un séjour : une seule entrée par transaction, celle du dernier essai. disableNetwork ne coupe pas
        // les transactions (tests/emulator/firestore-sdk-echo.test.mjs) : la coupure est simulée ici, comme un vrai réseau.
        async runTransaction(database, action) {
            let entry = null;
            if (offline) {
                note('envoi', 'transaction impossible, réseau coupé');
                throw Object.assign(new Error('The service is currently unavailable.'), { code: 'unavailable' });
            }
            const target = data => `séjour ${describeData(data)}`;
            try {
                const result = await firestore.runTransaction(database, async transaction => {
                    if (entry) writes.splice(writes.indexOf(entry), 1);
                    entry = null;
                    return action({
                        get: ref => transaction.get(ref),
                        set(ref, data) {
                            entry = { path: ref.path, data: data?.data ? clone(data.data) : null, outcome: 'en attente' };
                            writes.push(entry);
                            note('envoi', `transaction ${target(entry.data)}`);
                            transaction.set(ref, data);
                        },
                        delete(ref) {
                            note('envoi', `effacement de ${ref.path}`);
                            transaction.delete(ref);
                        }
                    });
                });
                if (replies) await replies;
                if (entry) {
                    entry.outcome = 'acceptée';
                    note('réponse', `acceptée : ${target(entry.data)}`);
                }
                return result;
            } catch (error) {
                if (replies) await replies;
                if (entry) {
                    entry.outcome = error?.code || String(error);
                    note('réponse', `REFUSÉE (${entry.outcome}) : ${target(entry.data)}`);
                }
                throw error;
            }
        },
        onSnapshot(ref, next, onError) {
            return firestore.onSnapshot(ref, snapshot => {
                const entry = {
                    path: ref.path,
                    data: snapshot.exists() ? clone(snapshot.data()?.data ?? null) : null,
                    hasPendingWrites: snapshot.metadata.hasPendingWrites,
                    fromCache: snapshot.metadata.fromCache
                };
                snapshots.push(entry);
                note('instantané', `${describeData(entry.data)}${entry.hasPendingWrites ? ' [écho local, en attente]' : ' [serveur]'}${entry.fromCache ? ' [cache]' : ''}`);
                next(snapshot);
                // Ce que l'appli en a fait : état juste après le traitement de cet instantané.
                const after = app.getState();
                entry.after = {
                    journal: readJournal()?.disposition ?? null,
                    syncReady: after.syncReady,
                    conflict: after.pendingCloudData !== null,
                    state: states.at(-1)?.state ?? null
                };
            }, error => {
                note('erreur d’écoute', error?.code || String(error));
                onError?.(error);
            });
        }
    };

    const db = testEnv.authenticatedContext(user.uid, { email: user.email }).firestore(FIRESTORE_SETTINGS);
    const app = createApp(window, document, localStorage, CustomEvent, deviceConsole);
    app.configure(sdk, db);

    const device = {
        name,
        user,
        db,
        app,
        window,
        storage,
        timeline,
        states,
        writes,
        snapshots,
        consoleErrors,
        elements,
        state: () => app.getState(),
        contextKey: `${user.uid}:${ownerUid}`,
        journalKey,
        writeKey: `${ownerUid}:legacy`,
        async signIn() {
            note('compte', `connexion de ${user.uid}`);
            await app.handleUserState(user);
        },
        async signOut() {
            await app.handleUserState(null);
        },
        // Comme saveToLocalStorage() (js/app.js:775) : copie locale, puis une copie indépendante à saveToCloud().
        edit(data) {
            const serialized = JSON.stringify(data);
            note('saisie', describeData(data));
            window.appData = JSON.parse(serialized);
            storage.set('voyage_data', serialized);
            storage.set('voyage_japon_data', serialized);
            window.saveToCloud(JSON.parse(serialized));
        },
        holdReplies() {
            let release;
            replies = new Promise(resolve => { release = resolve; });
            return () => { replies = null; release(); };
        },
        async goOffline() {
            offline = true;
            await firestore.disableNetwork(db);
            note('réseau', 'coupé (disableNetwork)');
        },
        // Le SDK se reconnecte, puis le navigateur signale le retour du réseau à l'appli.
        async goOnline() {
            offline = false;
            await firestore.enableNetwork(db);
            note('réseau', 'rétabli (enableNetwork)');
            window.dispatchEvent(new Event('online'));
        },
        journal: readJournal,
        localTripCopy() {
            const saved = storage.get(`getready_local_trip_data_${encodeURIComponent(user.uid)}_${encodeURIComponent(ownerUid)}`);
            return saved ? JSON.parse(saved) : null;
        },
        tripWrites() { return writes.filter(write => write.path === `userTrips/${ownerUid}`); },
        lastState() { return states.at(-1)?.state ?? null; },
        lastMessage() { return states.at(-1)?.message ?? null; },
        choiceVisible() { return !elements.get('cloud-sync-choice').hidden; },
        choiceCopy() { return elements.get('cloud-sync-choice-copy').textContent; },
        // Repère pour ne regarder que ce qui suit une étape du scénario.
        mark() { return { states: states.length, writes: writes.length, snapshots: snapshots.length, timeline: timeline.length }; },
        statesSince(mark) { return states.slice(mark.states).map(entry => entry.state); },
        snapshotsSince(mark) { return snapshots.slice(mark.snapshots); },
        isBusy() {
            const state = app.getState();
            return state.cloudWriteChains.size > 0
                || [...state.pendingCloudSaves.values()].some(save => save.timer || save.sending);
        },
        trace(mark = null) {
            return [`— ${name} :`, ...timeline.slice(mark?.timeline ?? 0).map(entry => `  ${entry.t} ms · ${entry.kind} · ${entry.text}`)].join('\n');
        },
        // Résumé d'une ligne pour t.diagnostic : ce qui suit `mark`.
        summary(mark = null) {
            const keep = new Set(['saisie', 'instantané', 'envoi', 'réponse', 'état', 'réseau', 'choix']);
            return `${name} : ${timeline.slice(mark?.timeline ?? 0)
                .filter(entry => keep.has(entry.kind))
                .map(entry => `${entry.kind === 'saisie' || entry.kind === 'instantané' ? `${entry.kind} ` : ''}${entry.text}`)
                .join(' → ')}`;
        }
    };
    return device;
}

// Connecte l'appareil et attend le traitement du premier instantané : séjour identique des deux côtés, synchronisation
// active. Avec le vrai SDK, ce premier instantané vient de son cache (fromCache) : loadMemberships vient de lire le
// même document ; l'appli ne regarde que hasPendingWrites.
export async function signInAndSync(device) {
    await device.signIn();
    await waitUntil(`${device.name} : premier instantané traité, synchronisation active`,
        () => device.state().syncReady && device.lastState() === 'success', { devices: [device] });
}
