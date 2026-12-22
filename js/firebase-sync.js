// Comptes GetReady, synchronisation Firestore et invitations privées.
// Les SDK Firebase sont chargés à la demande pour garder le mode local
// disponible si le réseau est absent.

const firebaseConfig = {
    apiKey: "AIzaSyAAYnerdNzV3OF6FWuq9GoMukM61_yqPUA",
    authDomain: "getready-77e40.firebaseapp.com",
    projectId: "getready-77e40",
    storageBucket: "getready-77e40.firebasestorage.app",
    messagingSenderId: "886930373642",
    appId: "1:886930373642:web:c452e44f6ef15e77bbf3f3"
};

const FIREBASE_VERSION = '13.4.0';
// Rangé avec le site (vendor/) et gardé sur l'appareil par sw.js : l'appli s'ouvre sans attendre le réseau.
const FIREBASE_BASE = `../vendor/firebase-${FIREBASE_VERSION}`;
let auth = null;
let db = null;
let authSdk = null;
let firestoreSdk = null;
let activeUser = null;
let activeOwnerUid = null;
// Séjour partagé ouvert dont le serveur confirme l'absence (T1, T35) : { ownerUid, tripId }, ou null.
let missingSharedTrip = null;
const LEGACY_TRIP_ID = 'legacy';
let activeTripId = LEGACY_TRIP_ID;
let stopTripListener = null;
// Rôle de la personne dans le séjour ouvert (lecteur ou non), suivi en direct : l'organisateur peut le changer.
let stopRoleListener = null;
let syncReady = false;
let applyingCloudData = false;
let pendingCloudData = null;
let activeSyncContext = null;
let syncContextGeneration = 0;
let pendingCloudSaves = new Map();
let cloudWriteChains = new Map();
// Dernière version du séjour que l'on sait présente sur le serveur (texte de stableJson), par séjour
// (context.key). Mise à jour par chaque instantané du serveur et par chaque enregistrement accepté ;
// oubliée dès qu'un conflit est proposé. C'est le point de départ des modifications faites sur cet appareil : elle
// permet de reconnaître un instantané qui n'apporte rien de nouveau (C2, M11) et de réunir deux versions (C1).
let lastKnownServerJson = new Map();
// Version en cours d'enregistrement, par séjour : { json, sourceJson }. L'instantané du serveur peut arriver avant la
// réponse de la transaction : on le reconnaît comme le nôtre. sourceJson diffère de json si deux versions sont réunies.
let cloudWritesInFlight = new Map();
// Le séjour actif est absent du cache de cet appareil et le serveur n'a pas encore confirmé cette absence (hors
// ligne, ou vérification en cours) : rien n'est proposé à l'envoi. Au retour de la connexion, l'écoute est relancée.
let missingFromCache = false;
// L'écran montre le séjour vide affiché en attendant un séjour (D2) : il n'appartient à aucun séjour et ne doit jamais
// être pris pour les données locales d'un autre séjour.
let placeholderOnScreen = false;
// Refus définitifs du serveur : réessayer la même version donnerait le même refus. « failed-precondition » n'en est pas un :
// une transaction le renvoie quand trop d'écritures se croisent.
// Mêmes limites que les règles d'accès (M3, firestore.rules), et un peu moins que le million
// d'octets accepté par document : l'appli explique le problème au lieu d'un refus du serveur.
const ONLINE_LIMITS = { title: 500, list: 2000, bytes: 900000 };
const PERMANENT_WRITE_ERRORS = new Set(['permission-denied', 'invalid-argument', 'out-of-range', 'unauthenticated']);
// Compte connecté sur cet appareil (uid) : sans Firebase, l'appli ne s'ouvre que pour lui, jamais après une déconnexion (E2).
const SIGNED_IN_KEY = 'getready_signed_in';
// Attente de la connexion avant d'ouvrir l'appli avec les données de l'appareil.
const OPEN_FROM_DEVICE_AFTER_MS = 6000;
const RETRY_FIREBASE_MS = 30000;
let openFromDeviceTimer = null;
let retryFirebaseTimer = null;
// L'appli est ouverte sans Firebase : les modifications attendent sur l'appareil.
let isDeviceOnly = false;
const OFFLINE_SAVE_MESSAGE = 'Hors connexion : tes modifications partiront au retour du réseau.';
let remoteVersionChoices = new Map();
let appDataContextKey = null;
let appDataSyncContext = null;
let saveMutationSequence = 0;
let authRun = 0;
let forceCloudLoadForOwner = null;
let mode = 'signin';
let dashboardAccessibleTrips = [];
let dashboardMembershipsComplete = true;

function publishDashboardTrips(trips, selectedOwnerUid, selectedTripId, complete = true, signedOut = false, loading = false) {
    dashboardAccessibleTrips = trips || [];
    dashboardMembershipsComplete = complete;
    if (typeof CustomEvent !== 'function' || typeof window.dispatchEvent !== 'function') return;
    window.dispatchEvent(new CustomEvent('getready:trips', {
        detail: {
            trips: dashboardAccessibleTrips,
            selected: selectedOwnerUid ? { ownerUid: selectedOwnerUid, tripId: selectedTripId || LEGACY_TRIP_ID } : null,
            // Séjour ouvert en lecture seule (js/app.js cache alors tout ce qui modifie).
            readOnly: Boolean(selectedOwnerUid) && tripRole(selectedOwnerUid, selectedTripId) === 'viewer',
            missing: Boolean(missingSharedTrip) && missingSharedTrip.ownerUid === selectedOwnerUid && missingSharedTrip.tripId === (selectedTripId || LEGACY_TRIP_ID),
            complete,
            signedOut,
            loading
        }
    }));
}

// ---------- Rôle lecteur (règles n° 3) ----------
// owner : organisateur ; editor : peut modifier (aussi une ancienne fiche sans rôle) ; viewer : peut seulement voir.
// Gardé sur l'appareil pour les lecteurs, pour rester en lecture seule sans réseau ; effacé avec les autres clés du compte.
const roleOf = (data, isOwner) => (isOwner ? 'owner' : data?.role === 'viewer' ? 'viewer' : 'editor');
const roleStorageKey = (user, trip) => `getready_trip_role_${encodeURIComponent(user.uid)}_${tripSuffix(trip)}`;

function rememberTripRole(user, trip, role) {
    try {
        if (role === 'viewer') localStorage.setItem(roleStorageKey(user, trip), 'viewer');
        else localStorage.removeItem(roleStorageKey(user, trip));
    } catch { /* stockage refusé : le rôle sera relu en ligne */ }
}

function rememberedTripRole(user, trip) {
    try { return localStorage.getItem(roleStorageKey(user, trip)) === 'viewer' ? 'viewer' : ''; }
    catch { return ''; }
}

function tripRole(ownerUid, tripId = LEGACY_TRIP_ID) {
    if (!activeUser) return '';
    if (ownerUid === activeUser.uid) return 'owner';
    const listed = dashboardAccessibleTrips.find(trip => trip.ownerUid === ownerUid && (trip.tripId || LEGACY_TRIP_ID) === (tripId || LEGACY_TRIP_ID));
    return listed?.role || rememberedTripRole(activeUser, { ownerUid, tripId }) || 'editor';
}

// Rôle lu en direct (fiche de membre) : la liste et l'écran suivent sans recharger.
function noteTripRole(user, trip, role) {
    if (activeUser !== user) return;
    rememberTripRole(user, trip, role);
    const same = item => item.ownerUid === trip.ownerUid && (item.tripId || LEGACY_TRIP_ID) === trip.tripId;
    const before = tripRole(trip.ownerUid, trip.tripId);
    dashboardAccessibleTrips = dashboardAccessibleTrips.map(item => (same(item) ? { ...item, role } : item));
    if (before !== role) publishDashboardTrips(dashboardAccessibleTrips, activeOwnerUid, activeTripId, dashboardMembershipsComplete);
}

function watchOwnRole(user, context) {
    if (!firestoreSdk?.onSnapshot || context.ownerUid === user.uid || isDeviceOnly) return;
    try {
        stopRoleListener = firestoreSdk.onSnapshot(tripMemberRef(context.ownerUid, context.tripId, user.uid), snapshot => {
            if (!isCurrentSyncContext(context) || !snapshot.exists()) return;
            noteTripRole(user, { ownerUid: context.ownerUid, tripId: context.tripId }, roleOf(snapshot.data(), false));
        }, () => { /* fiche illisible : le rôle de la liste reste valable */ });
    } catch { stopRoleListener = null; }
}

function createAccountPanel() {
    const sideColumn = document.querySelector('.settings-side-column');
    if (!sideColumn || document.getElementById('firebase-account-panel')) return;

    const panel = document.createElement('section');
    panel.id = 'firebase-account-panel';
    panel.className = 'settings-panel settings-account-panel';
    panel.setAttribute('aria-labelledby', 'firebase-account-title');
    panel.innerHTML = `
        <div class="settings-panel-heading">
            <span class="settings-panel-icon"><i class="fa-solid fa-user" aria-hidden="true"></i></span>
            <div><h2 id="firebase-account-title" tabindex="-1">Compte</h2><p>Ton compte et tes séjours.</p></div>
        </div>
        <p class="cloud-sync-status" id="cloud-sync-status" role="status" aria-live="polite">Connexion au service…</p>
        <form id="cloud-auth-form" class="cloud-auth-form">
            <label for="cloud-auth-email">Adresse e-mail</label>
            <input id="cloud-auth-email" name="email" type="email" autocomplete="email" required placeholder="toi@exemple.fr">
            <label id="cloud-auth-password-label" for="cloud-auth-password">Mot de passe</label>
            <div class="cloud-password-field" id="cloud-auth-password-field">
                <input id="cloud-auth-password" name="password" type="password" autocomplete="current-password" minlength="6" required placeholder="6 caractères min.">
                <button class="cloud-password-toggle" id="cloud-auth-password-toggle" type="button" aria-label="Afficher le mot de passe" aria-pressed="false"><i class="fa-regular fa-eye" aria-hidden="true"></i></button>
            </div>
            <button class="cloud-action-button is-primary" id="cloud-auth-submit" type="submit">Se connecter</button>
            <button class="cloud-text-button" id="cloud-auth-reset" type="button">Mot de passe oublié ?</button>
            <button class="cloud-text-button" id="cloud-auth-back" type="button" hidden>Retour à la connexion</button>
            <button class="cloud-text-button" id="cloud-auth-toggle" type="button">Créer un compte</button>
        </form>
        <div id="cloud-account-connected" hidden>
            <p class="cloud-account-email" id="cloud-account-email"></p>
            <div class="cloud-sync-choice cloud-email-check" id="cloud-email-check" hidden>
                <p id="cloud-email-check-copy" tabindex="-1"></p>
                <button class="cloud-action-button is-primary" id="cloud-email-check-done" type="button" hidden>J’ai confirmé mon adresse</button>
                <button class="cloud-action-button" id="cloud-email-check-send" type="button">Recevoir l’e-mail</button>
                <p class="cloud-share-status" id="cloud-email-check-status" role="status"></p>
            </div>
            <label class="cloud-trip-label" for="cloud-trip-select">Séjour ouvert</label>
            <select class="cloud-trip-select" id="cloud-trip-select"></select>
            <button class="cloud-text-button" id="cloud-create-trip" type="button">Créer un autre séjour</button>
            <button class="cloud-text-button is-danger" id="cloud-delete-trip" type="button" hidden>Supprimer ce séjour</button>
            <div class="cloud-sync-choice" id="cloud-sync-choice" hidden>
                <p id="cloud-sync-choice-copy"></p>
                <button class="cloud-action-button is-primary" id="cloud-upload-local" type="button">Enregistrer ce séjour en ligne</button>
                <button class="cloud-action-button" id="cloud-load-remote" type="button" hidden>Prendre la version en ligne</button>
            </div>
            <div class="cloud-share-tools" id="cloud-share-tools" hidden>
                <label for="cloud-invite-email">Inviter une personne par e-mail</label>
                <input id="cloud-invite-email" type="email" autocomplete="off" placeholder="ami@exemple.fr">
                <fieldset class="cloud-invite-role">
                    <legend>Elle pourra</legend>
                    <label><input type="radio" name="cloud-invite-role" id="cloud-invite-role-editor" value="editor" checked> Modifier le séjour</label>
                    <label><input type="radio" name="cloud-invite-role" id="cloud-invite-role-viewer" value="viewer"> Seulement le voir</label>
                </fieldset>
                <p class="cloud-share-note">Elle devra créer ou utiliser son compte avec cette adresse, et la confirmer. Le lien est valable 7 jours.</p>
                <button class="cloud-action-button is-primary" id="cloud-create-invite" type="button">Créer un lien d’invitation</button>
                <div class="cloud-invite-result" id="cloud-invite-result" hidden>
                    <input id="cloud-invite-link" type="url" readonly aria-label="Lien d’invitation">
                    <button class="cloud-action-button" id="cloud-copy-invite" type="button">Copier le lien</button>
                </div>
                <div class="cloud-share-status" id="cloud-invite-status" role="status"></div>
                <div class="cloud-read-link" id="cloud-read-link">
                    <h3 id="cloud-read-link-title">Lien de lecture sans compte</h3>
                    <p class="cloud-share-note">Toute personne qui a ce lien voit le séjour, sans compte et sans rien pouvoir modifier : itinéraire et carte, vols et trajets, préparatifs, budget. Jamais les pièces jointes, les codes de réservation, les réservations du carnet, les infos utiles ni les commentaires. Il suit tes modifications, et s’arrête 30 jours après la fin du séjour.</p>
                    <button class="cloud-action-button" id="cloud-read-link-create" type="button">Créer un lien de lecture</button>
                    <div class="cloud-invite-result" id="cloud-read-link-result" hidden>
                        <input id="cloud-read-link-url" type="url" readonly aria-label="Lien de lecture">
                        <button class="cloud-action-button" id="cloud-read-link-copy" type="button">Copier le lien</button>
                    </div>
                    <button class="cloud-text-button is-danger" id="cloud-read-link-cut" type="button" hidden>Couper le lien</button>
                    <div class="cloud-share-status" id="cloud-read-link-status" role="status"></div>
                </div>
                <div class="cloud-members">
                    <div class="cloud-members-heading">
                        <h3 id="cloud-members-title">Personnes qui partagent ce séjour</h3>
                        <button class="cloud-text-button" id="cloud-members-refresh" type="button">Actualiser</button>
                    </div>
                    <p class="cloud-members-status" id="cloud-members-status" role="status" aria-live="polite">La liste apparaîtra ici.</p>
                    <ul class="cloud-members-list" id="cloud-members-list" tabindex="-1" aria-labelledby="cloud-members-title"></ul>
                    <div class="cloud-share-status" id="cloud-members-feedback" role="status"></div>
                </div>
            </div>
            <button class="cloud-action-button is-secondary" id="cloud-sign-out" type="button">Se déconnecter</button>
            <button class="cloud-text-button is-danger" id="cloud-delete-account" type="button">Supprimer mon compte</button>
        </div>
    `;
    sideColumn.prepend(panel);

    // « Partager le séjour » : une section à part, sous le compte. Elle reste
    // masquée tant que les outils de partage ne sont pas disponibles.
    const sharePanel = document.createElement('section');
    sharePanel.id = 'firebase-share-panel';
    sharePanel.className = 'settings-panel settings-share-panel';
    sharePanel.setAttribute('aria-labelledby', 'firebase-share-title');
    sharePanel.innerHTML = `
        <div class="settings-panel-heading">
            <span class="settings-panel-icon"><i class="fa-solid fa-user-group" aria-hidden="true"></i></span>
            <div><h2 id="firebase-share-title">Partager le séjour</h2><p>Invite les personnes qui partent avec toi : elles pourront voir et modifier le séjour.</p></div>
        </div>
    `;
    const shareTools = panel.querySelector('#cloud-share-tools');
    if (shareTools) sharePanel.append(shareTools);
    panel.after(sharePanel);
    // Les outils de partage vivent désormais dans leur propre section : on les
    // cherche dans les deux panneaux, sinon le script s'arrêtait ici et la
    // connexion ne démarrait jamais.
    const inPanels = selector => panel.querySelector(selector) || sharePanel.querySelector(selector);

    const authForm = panel.querySelector('#cloud-auth-form');
    document.getElementById('auth-gate-form-slot')?.append(authForm);
    authForm.addEventListener('submit', handleAuthSubmit);
    document.getElementById('cloud-auth-toggle').addEventListener('click', toggleAuthMode);
    document.getElementById('cloud-auth-reset').addEventListener('click', showPasswordReset);
    document.getElementById('cloud-auth-back').addEventListener('click', () => setAuthMode('signin'));
    document.getElementById('cloud-auth-password-toggle').addEventListener('click', togglePasswordVisibility);
    document.getElementById('auth-gate-signout')?.addEventListener('click', () => authSdk?.signOut(auth));
    panel.querySelector('#cloud-sign-out').addEventListener('click', () => { void signOutFromSettings(); });
    panel.querySelector('#cloud-email-check-done').addEventListener('click', () => { void recheckEmail(true); });
    panel.querySelector('#cloud-email-check-send').addEventListener('click', () => { void askForVerificationEmail(); });
    panel.querySelector('#cloud-upload-local').addEventListener('click', uploadLocalData);
    panel.querySelector('#cloud-load-remote').addEventListener('click', loadRemoteData);
    panel.querySelector('#cloud-trip-select').addEventListener('change', changeActiveTrip);
    panel.querySelector('#cloud-create-trip').addEventListener('click', createPersonalTrip);
    panel.querySelector('#cloud-delete-trip').addEventListener('click', event => { void deleteOpenTrip(event.currentTarget); });
    panel.querySelector('#cloud-delete-account').addEventListener('click', event => { void deleteAccount(event.currentTarget); });
    inPanels('#cloud-create-invite').addEventListener('click', createInvite);
    inPanels('#cloud-copy-invite').addEventListener('click', copyInviteLink);
    inPanels('#cloud-invite-email').addEventListener('input', () => setInviteStatus(''));
    inPanels('#cloud-members-refresh').addEventListener('click', () => loadTripMembers());
    inPanels('#cloud-read-link-create').addEventListener('click', event => { void createReadLink(event.currentTarget); });
    inPanels('#cloud-read-link-copy').addEventListener('click', copyReadLink);
    inPanels('#cloud-read-link-cut').addEventListener('click', event => { void cutReadLink(event.currentTarget); });
    inPanels('#cloud-members-list').addEventListener('click', event => {
        const roleButton = event.target.closest('button[data-role-uid]');
        if (roleButton) return void changeMemberRole(roleButton.dataset.roleUid, roleButton.dataset.nextRole, roleButton);
        const button = event.target.closest('button[data-member-uid]');
        if (button) removeTripMember(button.dataset.memberUid, button);
    });
}

// fieldId : champ de l'écran de connexion à corriger (T15) ; il reprend le focus, perdu quand le bouton est désactivé.
function setStatus(message, state = '', fieldId = '') {
    const status = document.getElementById('cloud-sync-status');
    if (status) {
        status.textContent = message;
        status.dataset.state = state;
    }
    const gateStatus = document.getElementById('auth-gate-status');
    if (gateStatus) {
        gateStatus.textContent = message;
        gateStatus.dataset.state = state;
        showAuthError(gateStatus, state === 'error' ? fieldId : '', state === 'error');
    }
}

// Affichage seulement : le message d'erreur est amené à l'écran et relié au champ concerné.
function showAuthError(gateStatus, fieldId, isError) {
    for (const id of ['cloud-auth-email', 'cloud-auth-password']) {
        const input = document.getElementById(id);
        if (id === fieldId) input?.setAttribute('aria-describedby', 'auth-gate-status');
        else input?.removeAttribute('aria-describedby');
    }
    if (!isError || document.getElementById('auth-gate')?.hidden) return;
    const field = fieldId ? document.getElementById(fieldId) : null;
    field?.focus({ preventScroll: true });
    field?.scrollIntoView?.({ block: 'nearest' });
    gateStatus.scrollIntoView?.({ block: 'nearest' });
}

// Partager le séjour (T16) : la réponse s'affiche près du bouton touché, pas dans le panneau Compte, hors de l'écran.
function setShareStatus(id, message, state = '') {
    const area = document.getElementById(id);
    if (!area) {
        if (message) setStatus(message, state);
        return;
    }
    area.textContent = message;
    area.dataset.state = state;
    if (message) area.scrollIntoView?.({ block: 'nearest' });
}

// invalid : l'adresse saisie est en cause ; le champ est marqué en erreur et reprend le focus.
function setInviteStatus(message, state = '', invalid = false) {
    const input = document.getElementById('cloud-invite-email');
    if (invalid) {
        input?.setAttribute('aria-invalid', 'true');
        input?.setAttribute('aria-describedby', 'cloud-invite-status');
        input?.focus();
    } else {
        input?.removeAttribute('aria-invalid');
        input?.removeAttribute('aria-describedby');
    }
    setShareStatus('cloud-invite-status', message, state);
}

// Un bouton désactivé ou retiré de la page perd le focus : on le place à la suite, sauf si la personne est déjà ailleurs.
function moveFocusFrom(button, target) {
    const focused = document.activeElement;
    if (!focused || focused === document.body || focused === button) target?.focus?.();
}

// Autre séjour ouvert : le lien affiché invitait au précédent (T12).
let shareToolsTripKey = null;
function resetShareToolsForTrip(tripKey) {
    if (tripKey === shareToolsTripKey) return;
    shareToolsTripKey = tripKey;
    for (const id of ['cloud-invite-email', 'cloud-invite-link']) {
        const input = document.getElementById(id);
        if (input) input.value = '';
    }
    const result = document.getElementById('cloud-invite-result');
    if (result) result.hidden = true;
    const editorChoice = document.getElementById('cloud-invite-role-editor');
    if (editorChoice) editorChoice.checked = true;
    setInviteStatus('');
    setShareStatus('cloud-read-link-status', '');
    renderReadLink();
    setShareStatus('cloud-members-feedback', '');
    clearTripMembers('La liste apparaîtra ici.');
}

// Jamais la liste d'un autre séjour, ni une liste qu'on n'a pas pu relire : « Retirer » agirait au mauvais endroit (T105).
function clearTripMembers(message) {
    const list = document.getElementById('cloud-members-list');
    const status = document.getElementById('cloud-members-status');
    if (list) list.innerHTML = '';
    if (status) status.textContent = message;
}

// state « offline » : rien à choisir ni à corriger, la modification attend le réseau. Même couleur que « pending ».
function setSyncStatus(message, state = '') {
    setStatus(message, state === 'offline' ? 'pending' : state === 'checking' ? 'loading' : state);
    if (typeof window.dispatchEvent === 'function' && typeof CustomEvent === 'function') {
        // pending : des modifications du séjour ouvert attendent d'être envoyées (pastille d'état, js/app.js).
        const pending = Boolean(activeSyncContext && pendingCloudSaves.has(activeSyncContext.key));
        window.dispatchEvent(new CustomEvent('getready:sync-status', { detail: { state, message, pending } }));
    }
}

// Être hors connexion est une situation normale : un avertissement dans la console, pas une erreur (T103).
function logSyncProblem(label, error) {
    const isOffline = error?.code === 'unavailable' || window.navigator?.onLine === false;
    (isOffline ? console.warn : console.error)(label, error);
}

// Arrivée par un lien d'invitation : l'écran le dit, et avec quelle adresse entrer (T98).
function isInviteLink() {
    try { return new URL(window.location.href).searchParams.has('invite'); } catch { return false; }
}
function signInDescription() {
    return isInviteLink()
        ? 'Tu es invité·e à rejoindre un séjour. Connecte-toi, ou crée ton compte avec l’adresse qui a reçu l’invitation.'
        : 'Connecte-toi pour retrouver tes séjours, du premier plan jusqu’au retour.';
}

function setAuthGate(state, user = null) {
    const gate = document.getElementById('auth-gate');
    const form = document.getElementById('cloud-auth-form');
    const loading = document.getElementById('auth-gate-loading');
    const title = document.getElementById('auth-gate-title');
    const description = document.querySelector('.auth-gate-description');
    const email = document.getElementById('auth-gate-email');
    if (state !== 'loading') clearTimeout(openFromDeviceTimer);
    if (!gate) return;

    if (state === 'open') {
        gate.hidden = true;
        document.documentElement.classList.remove('auth-required');
        if (focusAppAfterLogin) {
            const heading = document.querySelector('.page.active h1');
            focusHeading(heading);
            // Page encore en attente du séjour (inert) : le focus viendra à la fin de l'attente.
            if (heading && document.activeElement !== heading) focusAfterTripScreen = true;
        }
        focusAppAfterLogin = false;
        return;
    }
    const reopened = gate.hidden;
    gate.hidden = false;
    document.documentElement.classList.add('auth-required');
    if (loading) loading.hidden = state !== 'loading';
    if (form) form.hidden = state !== 'login';
    if (title) title.textContent = 'Bon voyage avec GetReady';
    if (description) description.textContent = signInDescription();
    if (loading) loading.textContent = 'Préparation de la connexion sécurisée…';
    // Connexion réussie : l'écran ne demande plus de se connecter (T50).
    if (state === 'loading' && user) {
        if (title) title.textContent = 'Connexion réussie';
        if (description) description.textContent = 'Tes séjours s’ouvrent dans un instant.';
        if (loading) loading.textContent = 'Ouverture de tes séjours…';
    }
    if (email) email.textContent = user?.email || '';
    // Déconnexion : l'écran se rouvre en haut, focus sur son titre (T18, T49).
    if (reopened && state === 'login') {
        gate.scrollTop = 0;
        focusHeading(title);
    }
}

// Affichage seulement : l'écran qui avait le focus vient de disparaître.
let focusAppAfterLogin = false;
let focusAfterTripScreen = false;
function focusHeading(heading) {
    if (!heading) return;
    heading.setAttribute('tabindex', '-1');
    heading.focus({ preventScroll: true });
}

// Page sans compte : la démo, ou un lien de lecture (?lien=…), dont la copie est lue sans se connecter.
function isDemoPreviewUrl(href) {
    if (readLinkTokenOf(href)) return true;
    try {
        // La démo Japon, et les anciens liens des démos retirées qui y mènent.
        return ['japon', 'lisbonne', 'newyork'].includes(new URL(href).searchParams.get('demo'));
    } catch {
        return false;
    }
}

function renderAccount(user = activeUser) {
    const form = document.getElementById('cloud-auth-form');
    const connected = document.getElementById('cloud-account-connected');
    if (!form || !connected) return;
    form.hidden = !!user;
    connected.hidden = !user;
    const email = document.getElementById('cloud-account-email');
    if (email) email.textContent = user ? `Connecté·e avec ${user.email || 'ton compte GetReady'}` : '';
    setEmailCheckStatus('');
    renderEmailCheck(user);
    const tripSelect = document.getElementById('cloud-trip-select');
    if (tripSelect) tripSelect.disabled = !user;
    const shareTools = document.getElementById('cloud-share-tools');
    if (shareTools && !user) shareTools.hidden = true;
}

// ---------- Adresse e-mail confirmée (M2) ----------
// Un compte peut être créé avec l'adresse de quelqu'un d'autre : accepter une invitation demande donc une adresse confirmée
// par un lien reçu par e-mail. Les règles d'accès le vérifient aussi (firestore.rules).
const EMAIL_RECHECK_MS = 5000;
let verificationSentTo = null; // compte à qui cette page a envoyé l'e-mail
let signupEmailSending = null; // envoi en cours juste après une création de compte
let lastEmailCheckAt = 0;

function setEmailCheckStatus(message, state = '') {
    const status = document.getElementById('cloud-email-check-status');
    if (!status) return;
    status.textContent = message;
    status.dataset.state = state;
}

function renderEmailCheck(user = activeUser) {
    const box = document.getElementById('cloud-email-check');
    if (!box) return;
    const isUnconfirmed = Boolean(user) && user.emailVerified === false;
    const wasSent = verificationSentTo === user?.uid;
    box.hidden = !isUnconfirmed;
    if (!isUnconfirmed) return;
    document.getElementById('cloud-email-check-copy').textContent = wasSent
        ? `E-mail envoyé à ${user.email}. Touche le lien qu’il contient, puis «\u00a0Terminer la validation\u00a0», et reviens ici. Pense à regarder dans les indésirables.`
        : 'Ton adresse e-mail n’est pas encore confirmée. Il faut la confirmer pour rejoindre le séjour de quelqu’un d’autre.';
    document.getElementById('cloud-email-check-done').hidden = !wasSent;
    document.getElementById('cloud-email-check-send').textContent = wasSent ? 'Renvoyer l’e-mail' : 'Recevoir l’e-mail';
}

// Rend l'erreur, ou null si l'e-mail est parti.
async function sendVerificationEmail(user) {
    try {
        await authSdk.sendEmailVerification(user);
        verificationSentTo = user.uid;
        return null;
    } catch (error) {
        console.warn('Envoi de l’e-mail de confirmation impossible :', error?.code || error);
        return error;
    } finally {
        if (activeUser?.uid === user.uid) renderEmailCheck(activeUser);
    }
}

async function askForVerificationEmail() {
    const user = activeUser;
    if (!user) return;
    if (!authSdk) return setEmailCheckStatus('Il faut une connexion pour recevoir l’e-mail.', 'error');
    const button = document.getElementById('cloud-email-check-send');
    if (button) button.disabled = true;
    setEmailCheckStatus('Envoi…');
    const error = await sendVerificationEmail(user);
    if (button) button.disabled = false;
    if (activeUser !== user) return;
    setEmailCheckStatus(error ? friendlyAuthError(error) : 'E-mail envoyé.', error ? 'error' : 'success');
}

// Vrai si l'adresse est confirmée. Les règles lisent le jeton de connexion, gardé jusqu'à une heure : il est renouvelé
// s'il date d'avant la confirmation, sinon l'invitation serait encore refusée.
async function isEmailConfirmed(user) {
    if (user.emailVerified === false) await user.reload();
    if (user.emailVerified === false) return false;
    if (user.emailVerified && user.getIdTokenResult) {
        const { claims } = await user.getIdTokenResult();
        if (!claims?.email_verified) await user.getIdToken(true);
    }
    return true;
}

// Au retour dans l'appli, ou avec le bouton (asked) : l'adresse vient peut-être d'être confirmée dans la boîte mail.
async function recheckEmail(asked = false) {
    const user = activeUser;
    if (!authSdk || !user || user.emailVerified !== false) return;
    if (!asked && Date.now() - lastEmailCheckAt < EMAIL_RECHECK_MS) return;
    lastEmailCheckAt = Date.now();
    if (asked) setEmailCheckStatus('Vérification…');
    let isConfirmed;
    try {
        isConfirmed = await isEmailConfirmed(user);
    } catch (error) {
        logSyncProblem('Vérification de l’adresse impossible :', error);
        if (asked && activeUser === user) setEmailCheckStatus('Vérification impossible. Réessaie quand le réseau est revenu.', 'error');
        return;
    }
    if (activeUser !== user) return;
    if (!isConfirmed) {
        if (asked) setEmailCheckStatus('Pas encore confirmée. Touche le lien reçu par e-mail, puis «\u00a0Terminer la validation\u00a0».', 'error');
        return;
    }
    const hadFocus = document.getElementById('cloud-email-check')?.contains?.(document.activeElement);
    renderEmailCheck(user);
    if (hadFocus) document.getElementById('firebase-account-title')?.focus?.();
    // Le lien d'invitation attendait dans l'adresse de la page : on reprend là où la personne s'était arrêtée.
    if (isInviteLink()) await handleUserState(user);
    else await showMessageDialog({ title: 'Adresse confirmée', message: 'C’est bon : tu peux rejoindre les séjours auxquels on t’invite.' });
}

function tripSelectionValue(trip) {
    return JSON.stringify([trip.ownerUid, trip.tripId || LEGACY_TRIP_ID]);
}

function parseTripSelection(value) {
    try {
        const parsed = JSON.parse(value);
        if (Array.isArray(parsed) && typeof parsed[0] === 'string' && typeof parsed[1] === 'string') {
            return { ownerUid: parsed[0], tripId: parsed[1] };
        }
    } catch {}
    // Older integrations and saved selections used only the owner UID.
    return typeof value === 'string' && value ? { ownerUid: value, tripId: LEGACY_TRIP_ID } : null;
}

// Son séjour se supprime ; celui de quelqu'un d'autre se quitte. Rien à proposer pour un séjour absent de la liste.
function renderDeleteTripButton(trips, ownerUid, tripId) {
    const button = document.getElementById('cloud-delete-trip');
    if (!button) return;
    button.hidden = !trips.some(trip => trip.ownerUid === ownerUid && (trip.tripId || LEGACY_TRIP_ID) === tripId);
    button.textContent = ownerUid === activeUser?.uid ? 'Supprimer ce séjour' : 'Quitter ce séjour';
}

function renderTripSelect(trips, selectedOwnerUid, selectedTripId = LEGACY_TRIP_ID) {
    const select = document.getElementById('cloud-trip-select');
    if (!select) return;
    const options = trips.map(trip => `<option value="${escapeHtml(tripSelectionValue(trip))}">${escapeHtml(trip.title)}</option>`).join('');
    select.innerHTML = options || `<option value="${escapeHtml(tripSelectionValue({ ownerUid: activeUser.uid, tripId: LEGACY_TRIP_ID }))}">Mon séjour</option>`;
    const selected = trips.find(trip => trip.ownerUid === selectedOwnerUid && (trip.tripId || LEGACY_TRIP_ID) === selectedTripId);
    const createButton = document.getElementById('cloud-create-trip');
    if (createButton) createButton.textContent = trips.length ? 'Créer un autre séjour' : 'Créer un séjour';
    renderDeleteTripButton(trips, selectedOwnerUid, selectedTripId);
    select.value = tripSelectionValue(selected || trips[0] || { ownerUid: activeUser.uid, tripId: LEGACY_TRIP_ID });
}

function updateTripSelectTitle(context, title) {
    const select = document.getElementById('cloud-trip-select');
    if (!select || !title) return;
    const value = tripSelectionValue(context);
    const option = Array.from(select.options || []).find(item => item.value === value);
    if (option) option.textContent = title;
}

function tripDocumentRef(ownerUid, tripId = LEGACY_TRIP_ID) {
    return tripId === LEGACY_TRIP_ID
        ? firestoreSdk.doc(db, 'userTrips', ownerUid)
        : firestoreSdk.doc(db, 'userTrips', ownerUid, 'trips', tripId);
}

function tripMembersCollection(ownerUid, tripId = LEGACY_TRIP_ID) {
    return tripId === LEGACY_TRIP_ID
        ? firestoreSdk.collection(db, 'userTrips', ownerUid, 'members')
        : firestoreSdk.collection(db, 'userTrips', ownerUid, 'trips', tripId, 'members');
}

function tripMemberRef(ownerUid, tripId, memberUid) {
    return tripId === LEGACY_TRIP_ID
        ? firestoreSdk.doc(db, 'userTrips', ownerUid, 'members', memberUid)
        : firestoreSdk.doc(db, 'userTrips', ownerUid, 'trips', tripId, 'members', memberUid);
}

function escapeHtml(value) {
    return String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
}

function renderTripMembers(members, context) {
    if (!isCurrentSyncContext(context)) return;
    const list = document.getElementById('cloud-members-list');
    const status = document.getElementById('cloud-members-status');
    if (!list || !status) return;
    const visibleMembers = members.filter(member => member.ownerUid === context.ownerUid);
    list.innerHTML = visibleMembers.map(member => {
        const isOwner = member.uid === context.ownerUid;
        const label = member.email || `Membre · ${String(member.uid).slice(0, 8)}`;
        const isViewer = member.role === 'viewer';
        const roleLabel = isOwner ? 'Organisateur' : isViewer ? 'Peut seulement voir' : 'Peut modifier';
        const roleButton = `<button class="cloud-text-button" type="button" data-role-uid="${escapeHtml(member.uid)}" data-next-role="${isViewer ? 'editor' : 'viewer'}" aria-label="${escapeHtml(`${isViewer ? 'Autoriser à modifier' : 'Lecture seule'} : ${label}`)}">${isViewer ? 'Autoriser à modifier' : 'Lecture seule'}</button>`;
        return `<li class="cloud-member-row"><span class="cloud-member-identity"><strong>${escapeHtml(label)}</strong><small>${roleLabel}</small></span>${isOwner ? '' : `<span class="cloud-member-actions">${roleButton}<button class="cloud-text-button is-danger" type="button" data-member-uid="${escapeHtml(member.uid)}" aria-label="Retirer ${escapeHtml(label)} du séjour">Retirer</button></span>`}</li>`;
    }).join('');
    status.textContent = visibleMembers.length
        ? `${visibleMembers.length} ${visibleMembers.length > 1 ? 'personnes ont' : 'personne a'} accès à ce séjour.`
        : 'Aucun membre enregistré pour le moment.';
}

// needsServer : avant d'effacer, une liste lue dans le cache ne suffit pas, elle peut être incomplète.
async function readTripMembers(context, { needsServer = false } = {}) {
    const snapshot = await firestoreSdk.getDocs(tripMembersCollection(context.ownerUid, context.tripId));
    if (needsServer && snapshot.metadata?.fromCache) throw Object.assign(new Error('Serveur injoignable'), { code: 'unavailable' });
    const members = [];
    snapshot.forEach(doc => {
        const data = doc.data();
        members.push({
            uid: data.uid || doc.id,
            ownerUid: data.ownerUid,
            email: data.email || '',
            role: roleOf(data, (data.uid || doc.id) === context.ownerUid),
            inviteId: data.inviteId || ''
        });
    });
    return members;
}

async function loadTripMembers(context = activeSyncContext) {
    if (!context || context.userUid !== context.ownerUid || !isCurrentSyncContext(context)) return;
    const status = document.getElementById('cloud-members-status');
    if (status) status.textContent = 'Chargement des membres…';
    try {
        renderTripMembers(await readTripMembers(context), context);
    } catch (error) {
        if (!isCurrentSyncContext(context)) return;
        clearTripMembers('Impossible de charger la liste des personnes. Vérifie ta connexion, puis actualise.');
        logSyncProblem('Lecture des membres impossible :', error);
    }
}

// Fenêtres de l'appli (js/dialogs.js, chargé par app.js avant ce module, M9). Repli sur celles du navigateur si
// elles manquent (pages de test). Une question reste ouverte le temps que la personne réponde : le séjour, le compte
// ou la version en ligne peuvent changer entre-temps, d'où les vérifications faites après chaque réponse.
function askConfirmDialog(options) {
    const dialogs = window.getReadyDialogs;
    return dialogs?.askConfirm ? dialogs.askConfirm(options) : Promise.resolve(window.confirm(options.message));
}

function showMessageDialog(options) {
    const dialogs = window.getReadyDialogs;
    return dialogs?.showMessage ? dialogs.showMessage(options) : Promise.resolve(window.alert?.(options.message));
}

function askTextDialog(options) {
    const dialogs = window.getReadyDialogs;
    if (dialogs?.askText) return dialogs.askText(options);
    const answer = window.prompt(options.label || options.title || '', options.value || '');
    return Promise.resolve(answer === null ? null : (String(answer).trim() || null));
}

// Seul l'organisateur, et seul le rôle change (règles n° 3). La fiche est relue puis réécrite à l'identique, sauf le rôle.
async function changeMemberRole(memberUid, nextRole, button = null) {
    const context = activeSyncContext;
    if (!context || context.userUid !== context.ownerUid || memberUid === context.ownerUid || !isCurrentSyncContext(context)) return;
    if (!['editor', 'viewer'].includes(nextRole)) return;
    const who = button?.closest?.('.cloud-member-row')?.querySelector?.('strong')?.textContent || 'Cette personne';
    if (button) button.disabled = true;
    try {
        const roleRef = tripMemberRef(context.ownerUid, context.tripId, memberUid);
        const snapshot = await firestoreSdk.getDoc(roleRef);
        if (!isCurrentSyncContext(context)) return;
        if (!snapshot.exists()) {
            setShareStatus('cloud-members-feedback', 'Cette personne n’avait déjà plus accès à ce séjour.');
        } else {
            await firestoreSdk.setDoc(roleRef, { ...snapshot.data(), role: nextRole });
            if (!isCurrentSyncContext(context)) return;
            setShareStatus('cloud-members-feedback', nextRole === 'viewer'
                ? `${who} peut maintenant seulement voir le séjour.`
                : `${who} peut maintenant modifier le séjour.`, 'success');
        }
        await loadTripMembers(context);
        if (isCurrentSyncContext(context)) [...(document.getElementById('cloud-members-list')?.querySelectorAll('button[data-role-uid]') || [])].find(item => item.dataset.roleUid === memberUid)?.focus();
    } catch (error) {
        if (button) button.disabled = false;
        if (isCurrentSyncContext(context)) setShareStatus('cloud-members-feedback', error?.code === 'permission-denied'
            ? 'Pas encore possible : les nouvelles règles d’accès ne sont pas publiées. Rien n’a changé.'
            : 'Impossible de changer le rôle. Vérifie la connexion puis réessaie : rien n’a changé.', 'error');
        console.error('Changement de rôle impossible :', error);
    }
}

// ---------- Lien de lecture sans compte (règles n° 4, js/lien-lecture.js) ----------
// Le jeton est rangé dans le séjour (lienLecture), avec l'identité du séjour : chaque personne qui peut modifier met
// la copie à jour après ses enregistrements. Une sauvegarde réimportée dans un autre séjour ne touche jamais ce lien.
// Calculs : js/lien-lecture.js, chargé par app.js avant ce module (window.getReadyReadLinks).
const readLinkTools = () => window.getReadyReadLinks || null;
const isLinkToken = value => /^[0-9a-f]{32}$/.test(String(value || ''));
const readLinkRef = id => firestoreSdk.doc(db, 'readLinks', id);
const readLinkOf = (data, context) => {
    const link = data?.lienLecture;
    return isLinkToken(link?.id) && link.ownerUid === context?.ownerUid && (link.tripId || LEGACY_TRIP_ID) === context?.tripId ? link : null;
};
const readLinkDocument = (context, data) => ({
    ownerUid: context.ownerUid,
    tripId: context.tripId,
    data: readLinkTools().linkCopy(data),
    updatedAt: firestoreSdk.serverTimestamp(),
    expiresAt: firestoreSdk.Timestamp.fromDate(readLinkTools().linkExpiry(data?.tripEnd))
});

function renderReadLink() {
    const context = activeSyncContext;
    const link = readLinkOf(window.appData, context);
    const create = document.getElementById('cloud-read-link-create');
    const result = document.getElementById('cloud-read-link-result');
    const cut = document.getElementById('cloud-read-link-cut');
    if (!create || !result || !cut) return;
    create.hidden = Boolean(link);
    result.hidden = !link;
    cut.hidden = !link;
    const input = document.getElementById('cloud-read-link-url');
    if (input) input.value = link && readLinkTools() ? readLinkTools().linkUrl(window.location.href, link.id) : '';
}

// Enregistre le séjour avec (ou sans) le lien, comme une modification ordinaire de l'écran.
function saveTripWithLink(link) {
    const data = JSON.parse(JSON.stringify(window.appData || {}));
    if (link) data.lienLecture = link;
    else delete data.lienLecture;
    window.appData = data;
    window.saveTripFromSync?.();
    renderReadLink();
}

async function createReadLink(button = null) {
    const context = activeSyncContext;
    if (!context || context.userUid !== context.ownerUid || !isCurrentSyncContext(context) || !readLinkTools()) return;
    if (!canErase()) return setShareStatus('cloud-read-link-status', 'Il faut une connexion pour créer le lien. Réessaie quand le réseau est revenu.', 'error');
    if (button) button.disabled = true;
    try {
        const id = readLinkTools().newLinkToken();
        await firestoreSdk.setDoc(readLinkRef(id), readLinkDocument(context, window.appData));
        if (!isCurrentSyncContext(context)) return;
        saveTripWithLink({ id, ownerUid: context.ownerUid, tripId: context.tripId });
        setShareStatus('cloud-read-link-status', 'Lien de lecture créé. Envoie-le seulement aux personnes à qui tu veux montrer le séjour.', 'success');
        document.getElementById('cloud-read-link-copy')?.focus();
    } catch (error) {
        if (isCurrentSyncContext(context)) setShareStatus('cloud-read-link-status', error?.code === 'permission-denied'
            ? 'Pas encore possible : les nouvelles règles d’accès ne sont pas publiées. Rien n’a changé.'
            : 'Impossible de créer le lien. Vérifie la connexion puis réessaie : rien n’a changé.', 'error');
        console.error('Création du lien de lecture impossible :', error);
    } finally {
        if (button) button.disabled = false;
    }
}

async function copyReadLink() {
    const input = document.getElementById('cloud-read-link-url');
    if (!input?.value) return;
    try {
        await navigator.clipboard.writeText(input.value);
        setShareStatus('cloud-read-link-status', 'Lien copié.', 'success');
    } catch {
        input.focus();
        input.select();
        setShareStatus('cloud-read-link-status', 'Lien sélectionné : copie-le puis envoie-le.', 'ready');
    }
}

async function cutReadLink(button = null) {
    const context = activeSyncContext;
    const link = readLinkOf(window.appData, context);
    if (!link || context.userUid !== context.ownerUid || !isCurrentSyncContext(context)) return;
    if (!canErase()) return setShareStatus('cloud-read-link-status', 'Il faut une connexion pour couper le lien. Réessaie quand le réseau est revenu.', 'error');
    const confirmed = await askConfirmDialog({
        title: 'Couper le lien de lecture\u00a0?',
        message: 'Les personnes qui l’ont ne verront plus le séjour. Tu pourras créer un nouveau lien, différent.',
        confirmLabel: 'Couper le lien',
        danger: true
    });
    if (!confirmed || !isCurrentSyncContext(context)) return;
    if (button) button.disabled = true;
    try {
        await firestoreSdk.deleteDoc(readLinkRef(link.id));
        if (!isCurrentSyncContext(context)) return;
        saveTripWithLink(null);
        setShareStatus('cloud-read-link-status', 'Lien coupé : il ne montre plus rien.', 'success');
        document.getElementById('cloud-read-link-create')?.focus();
    } catch (error) {
        if (isCurrentSyncContext(context)) setShareStatus('cloud-read-link-status', 'Impossible de couper le lien. Vérifie la connexion puis réessaie : il marche encore.', 'error');
        console.error('Coupure du lien de lecture impossible :', error);
    } finally {
        if (button) button.disabled = false;
    }
}

// Après un enregistrement réussi : la copie suit, si elle existe encore (un lien coupé n'est jamais recréé).
const readLinkTimers = new Map();
function refreshReadLink(context, data) {
    const link = readLinkOf(data, context);
    if (!link || !firestoreSdk || !readLinkTools() || isDeviceOnly || tripRole(context.ownerUid, context.tripId) === 'viewer') return;
    clearTimeout(readLinkTimers.get(link.id));
    readLinkTimers.set(link.id, setTimeout(async () => {
        readLinkTimers.delete(link.id);
        try {
            await firestoreSdk.runTransaction(db, async transaction => {
                const ref = readLinkRef(link.id);
                const current = await transaction.get(ref);
                if (!current.exists()) return;
                transaction.set(ref, readLinkDocument(context, data));
            });
        } catch (error) {
            logSyncProblem('Copie du lien de lecture pas mise à jour :', error);
        }
    }, 1500));
}

async function removeTripMember(memberUid, button = null) {
    const context = activeSyncContext;
    if (!context || context.userUid !== context.ownerUid || memberUid === context.ownerUid || !isCurrentSyncContext(context)) return;
    const who = button?.closest?.('.cloud-member-row')?.querySelector?.('strong')?.textContent || 'cette personne';
    const confirmed = await askConfirmDialog({
        title: `Retirer ${who}\u00a0?`,
        message: 'Elle n’aura plus accès au séjour, et le lien qu’elle a utilisé pour le rejoindre ne marchera plus.',
        confirmLabel: 'Retirer',
        danger: true
    });
    if (!confirmed || !isCurrentSyncContext(context)) return;
    if (button) button.disabled = true;
    let inviteRevoked = false;
    try {
        const memberRef = tripMemberRef(context.ownerUid, context.tripId, memberUid);
        const memberSnapshot = await firestoreSdk.getDoc(memberRef);
        if (!memberSnapshot.exists()) {
            // Retirée entre-temps, sur un autre appareil : on ne prétend pas l'avoir fait (T105).
            if (!isCurrentSyncContext(context)) return;
            setShareStatus('cloud-members-feedback', 'Cette personne n’avait déjà plus accès à ce séjour.');
            await loadTripMembers(context);
            if (isCurrentSyncContext(context)) moveFocusFrom(button, document.getElementById('cloud-members-list'));
            return;
        }
        const inviteId = memberSnapshot.data()?.inviteId;
        if (inviteId) {
            await firestoreSdk.deleteDoc(firestoreSdk.doc(db, 'tripInvites', inviteId));
            inviteRevoked = true;
        }
        await firestoreSdk.deleteDoc(memberRef);
        if (!isCurrentSyncContext(context)) return;
        window.rotateGroupChannel?.();
        setShareStatus('cloud-members-feedback', inviteRevoked
            ? 'Accès au séjour retiré et lien utilisé invalidé.'
            : 'Accès au séjour retiré.', 'success');
        await loadTripMembers(context);
        if (isCurrentSyncContext(context)) moveFocusFrom(button, document.getElementById('cloud-members-list'));
    } catch (error) {
        if (button) button.disabled = false;
        if (isCurrentSyncContext(context)) {
            moveFocusFrom(button, button);
            setShareStatus('cloud-members-feedback', inviteRevoked
                ? 'Le lien d’invitation est invalidé, mais l’accès n’a pas pu être retiré. Réessaie.'
                : error?.code === 'permission-denied'
                    ? 'Tu n’as pas l’autorisation de retirer cette personne.'
                    : 'Impossible de retirer cette personne. Vérifie la connexion puis réessaie.', 'error');
        }
        console.error('Suppression du membre impossible :', error);
    }
}

function setAuthMode(nextMode) {
    mode = nextMode;
    const submit = document.getElementById('cloud-auth-submit');
    const toggle = document.getElementById('cloud-auth-toggle');
    const reset = document.getElementById('cloud-auth-reset');
    const back = document.getElementById('cloud-auth-back');
    const password = document.getElementById('cloud-auth-password');
    const passwordLabel = document.getElementById('cloud-auth-password-label');
    const passwordField = document.getElementById('cloud-auth-password-field');
    const title = document.getElementById('auth-gate-title');
    const description = document.querySelector('.auth-gate-description');
    const form = document.getElementById('cloud-auth-form');
    const isSignup = mode === 'signup';
    const isReset = mode === 'reset';

    if (submit) submit.textContent = isSignup ? 'Créer mon compte' : isReset ? 'Envoyer le lien' : 'Se connecter';
    if (toggle) {
        toggle.textContent = isSignup ? 'J’ai déjà un compte' : 'Créer un compte';
        toggle.hidden = isReset;
    }
    if (reset) reset.hidden = isSignup || isReset;
    if (back) back.hidden = !isReset;
    if (passwordLabel) passwordLabel.hidden = isReset;
    if (passwordField) passwordField.hidden = isReset;
    if (password) {
        password.autocomplete = isSignup ? 'new-password' : 'current-password';
        password.required = !isReset;
        if (isReset) password.value = '';
    }
    if (title) title.textContent = isSignup ? 'Crée ton compte GetReady' : isReset ? 'Réinitialise ton mot de passe' : 'Bon voyage avec GetReady';
    if (description) description.textContent = isSignup
        ? (isInviteLink() ? 'Utilise l’adresse qui a reçu l’invitation pour rejoindre le séjour.' : 'Crée ton espace personnel pour retrouver et partager tes séjours.')
        : isReset
            ? 'Saisis l’adresse e-mail de ton compte. Nous t’enverrons un lien pour choisir un nouveau mot de passe.'
            : signInDescription();
    if (form && document.getElementById('auth-gate')?.contains(form)) {
        form.classList.remove('auth-view-transition');
        void form.offsetWidth;
        form.classList.add('auth-view-transition');
    }
    setStatus(isSignup ? 'Quelques secondes suffisent pour commencer.' : isReset ? 'Le lien sera envoyé à l’adresse indiquée.' : 'Ravi·e de te revoir. Connecte-toi à ton compte.');
}

function toggleAuthMode() {
    setAuthMode(mode === 'signup' ? 'signin' : 'signup');
}

function showPasswordReset() {
    setAuthMode('reset');
    document.getElementById('cloud-auth-email')?.focus();
}

function togglePasswordVisibility() {
    const password = document.getElementById('cloud-auth-password');
    const button = document.getElementById('cloud-auth-password-toggle');
    if (!password || !button) return;
    const reveal = password.type === 'password';
    password.type = reveal ? 'text' : 'password';
    button.setAttribute('aria-pressed', String(reveal));
    button.setAttribute('aria-label', reveal ? 'Masquer le mot de passe' : 'Afficher le mot de passe');
    button.innerHTML = `<i class="fa-regular ${reveal ? 'fa-eye-slash' : 'fa-eye'}" aria-hidden="true"></i>`;
}

function friendlyAuthError(error) {
    const messages = {
        'auth/email-already-in-use': 'Cette adresse possède déjà un compte. Connecte-toi plutôt.',
        'auth/invalid-email': 'Cette adresse e-mail ne semble pas valide.',
        'auth/weak-password': 'Choisis un mot de passe d’au moins 6 caractères.',
        'auth/invalid-credential': 'Adresse e-mail ou mot de passe incorrect.',
        'auth/user-not-found': 'Aucun compte ne correspond à cette adresse.',
        'auth/wrong-password': 'Mot de passe incorrect.',
        'auth/too-many-requests': 'Trop de tentatives. Réessaie un peu plus tard.',
        'auth/operation-not-allowed': 'La création de compte n’est pas disponible pour le moment.',
        'auth/admin-restricted-operation': 'La création de compte n’est pas disponible pour le moment.',
        'auth/unauthorized-domain': 'La connexion n’est pas possible depuis cette adresse web.',
        'auth/invalid-api-key': 'La connexion n’est pas disponible pour le moment. Réessaie plus tard.',
        'auth/network-request-failed': 'Connexion Internet indisponible. Vérifie le réseau puis réessaie.'
    };
    // Le détail technique va dans la console, jamais à l'écran (T32).
    if (!/invalid-credential|user-not-found|wrong-password|already-in-use|invalid-email|weak-password/.test(error?.code || '')) console.error('Connexion :', error?.code || error);
    return messages[error?.code] || 'Une erreur est survenue. Réessaie dans un instant.';
}

// Champ à corriger après un refus : l'adresse, sinon le mot de passe (masqué en mode « mot de passe oublié »).
function authErrorField(error) {
    const emailErrors = ['auth/email-already-in-use', 'auth/invalid-email', 'auth/user-not-found'];
    return mode === 'reset' || emailErrors.includes(error?.code) ? 'cloud-auth-email' : 'cloud-auth-password';
}

async function handleAuthSubmit(event) {
    event.preventDefault();
    if (!authSdk || !auth) return setStatus('Le service de connexion ne répond pas pour le moment. Réessaie dans un instant.', 'error');
    if (mode === 'reset') return resetPassword();
    const email = document.getElementById('cloud-auth-email')?.value.trim();
    const password = document.getElementById('cloud-auth-password')?.value;
    const button = document.getElementById('cloud-auth-submit');
    if (button) button.disabled = true;
    setStatus(mode === 'signup' ? 'Création du compte…' : 'Connexion…');
    focusAppAfterLogin = true;
    try {
        if (mode === 'signup') {
            // L'invitation attend cet envoi pour dire si l'e-mail est parti (redeemPendingInvite).
            let finishSending;
            signupEmailSending = new Promise(resolve => { finishSending = resolve; });
            try {
                const { user } = await authSdk.createUserWithEmailAndPassword(auth, email, password);
                setAuthMode('signin');
                setStatus('Compte créé. Tu es connecté·e à GetReady.', 'success');
                await sendVerificationEmail(user);
            } finally {
                signupEmailSending = null;
                finishSending();
            }
        } else {
            await authSdk.signInWithEmailAndPassword(auth, email, password);
            setStatus('Compte connecté. Préparation du séjour…', 'success');
        }
        document.getElementById('cloud-auth-password').value = '';
    } catch (error) {
        focusAppAfterLogin = false;
        setStatus(friendlyAuthError(error), 'error', authErrorField(error));
    } finally {
        if (button) button.disabled = false;
    }
}

async function resetPassword() {
    const email = document.getElementById('cloud-auth-email')?.value.trim();
    if (!authSdk || !auth) return setStatus('Le service de connexion ne répond pas pour le moment. Réessaie dans un instant.', 'error');
    if (!email) {
        setStatus('Saisis l’adresse e-mail de ton compte pour recevoir le lien.', 'error');
        document.getElementById('cloud-auth-email')?.focus();
        return;
    }
    const button = document.getElementById('cloud-auth-submit');
    if (button) { button.disabled = true; button.textContent = 'Envoi…'; }
    try {
        await authSdk.sendPasswordResetEmail(auth, email);
        setStatus('Si un compte GetReady utilise cette adresse, un lien de réinitialisation vient d’être envoyé.', 'success');
    } catch (error) {
        setStatus(friendlyAuthError(error), 'error', authErrorField(error));
    } finally {
        if (button) { button.disabled = false; button.textContent = 'Envoyer le lien'; }
    }
}

// « Garder… » dit ce que l'on garde ; sans version en ligne, il s'agit d'un premier enregistrement (T33).
function showSyncChoice(copy, hasRemote, keepLabel = 'Garder la version de cet appareil') {
    const choice = document.getElementById('cloud-sync-choice');
    const description = document.getElementById('cloud-sync-choice-copy');
    const loadButton = document.getElementById('cloud-load-remote');
    if (choice) choice.hidden = false;
    if (description) description.textContent = copy;
    if (loadButton) loadButton.hidden = !hasRemote;
    const keepButton = document.getElementById('cloud-upload-local');
    if (keepButton) keepButton.textContent = hasRemote ? keepLabel : 'Enregistrer ce séjour en ligne';
}

function clearSyncChoice() {
    const choice = document.getElementById('cloud-sync-choice');
    if (choice) choice.hidden = true;
}

function makeSyncContext(user, ownerUid, tripId = LEGACY_TRIP_ID) {
    const generation = ++syncContextGeneration;
    return {
        userUid: user.uid,
        ownerUid,
        tripId,
        tripRef: firestoreSdk ? tripDocumentRef(ownerUid, tripId) : null,
        generation,
        key: tripId === LEGACY_TRIP_ID ? `${user.uid}:${ownerUid}` : `${user.uid}:${ownerUid}:${tripId}`
    };
}

// Seulement de quoi retrouver les clés d'un séjour sur l'appareil, sans l'ouvrir.
function makeTripKeyContext(user, { ownerUid, tripId }) {
    return { userUid: user.uid, ownerUid, tripId: tripId || LEGACY_TRIP_ID };
}

function isCurrentSyncContext(context) {
    return !!context
        && activeSyncContext === context
        && context.generation === syncContextGeneration
        && activeUser?.uid === context.userUid
        && activeOwnerUid === context.ownerUid
        && activeTripId === context.tripId;
}

function pendingSaveStorageKey(context) {
    const tripSuffix = context.tripId === LEGACY_TRIP_ID ? '' : `_${encodeURIComponent(context.tripId)}`;
    return `getready_pending_cloud_save_${encodeURIComponent(context.userUid)}_${encodeURIComponent(context.ownerUid)}${tripSuffix}`;
}

function localTripDataStorageKey(context) {
    const tripSuffix = context.tripId === LEGACY_TRIP_ID ? '' : `_${encodeURIComponent(context.tripId)}`;
    return `getready_local_trip_data_${encodeURIComponent(context.userUid)}_${encodeURIComponent(context.ownerUid)}${tripSuffix}`;
}

function legacyStorageKey(key, context) {
    if (context.tripId !== LEGACY_TRIP_ID) return null;
    return key.replace(`_${encodeURIComponent(context.tripId)}`, '');
}

function readLocalTripData(context) {
    try {
        const key = localTripDataStorageKey(context);
        const data = JSON.parse(localStorage.getItem(key) || localStorage.getItem(legacyStorageKey(key, context)) || 'null');
        return data && typeof data === 'object' && !Array.isArray(data) ? data : null;
    } catch {
        return null;
    }
}

// Empreinte courte d'un texte (cyrb53), pour reconnaître une copie sans la garder deux fois.
function textFingerprint(text) {
    let a = 0xdeadbeef;
    let b = 0x41c6ce57;
    for (let i = 0; i < text.length; i += 1) {
        const code = text.charCodeAt(i);
        a = Math.imul(a ^ code, 2654435761);
        b = Math.imul(b ^ code, 1597334677);
    }
    a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
    b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
    return `${text.length}-${(4294967296 * (2097151 & b) + (a >>> 0)).toString(36)}`;
}

function syncedCopyStorageKey(context) {
    return localTripDataStorageKey(context).replace('getready_local_trip_data_', 'getready_local_trip_synced_');
}

// L'écran montre la version du serveur et rien n'attend : on marque la copie de l'appareil. Au prochain démarrage, si elle
// n'a pas bougé, une version en ligne plus récente s'affiche sans question (T37). Une copie modifiée depuis, ou écrite par
// l'ancienne version du site, n'a pas la bonne empreinte : la question reste posée.
function markLocalCopySynced(context) {
    if (pendingCloudSaves.has(context.key) || appDataContextKey !== context.key) return;
    try {
        localStorage.setItem(syncedCopyStorageKey(context), textFingerprint(stableJson(window.appData)));
    } catch { /* simple repère : sans lui, la question est posée au prochain démarrage */ }
    keepTripsReadOnDevice();
}

function isLocalCopySynced(context, data) {
    try { return localStorage.getItem(syncedCopyStorageKey(context)) === textFingerprint(stableJson(data)); } catch { return false; }
}

function archivePendingSave(context, saved) {
    if (!saved?.mutationId) return false;
    try {
        localStorage.setItem(
            `getready_cloud_save_archive_${encodeURIComponent(context.userUid)}_${encodeURIComponent(context.ownerUid)}${context.tripId === LEGACY_TRIP_ID ? '' : `_${encodeURIComponent(context.tripId)}`}_${encodeURIComponent(saved.mutationId)}`,
            JSON.stringify(saved)
        );
        return true;
    } catch (error) {
        console.warn('Impossible d’archiver un ancien brouillon cloud :', error);
        return false;
    }
}

function persistPendingSave(save) {
    // Version du serveur dont part cette modification : après un rechargement, elle dit si quelqu'un d'autre a changé le
    // séjour entre-temps (T37). Une saisie rattachée à un autre séjour n'en a pas : la question reste posée.
    save.baseJson = save.foreignContext ? undefined : lastKnownServerJson.get(save.context.key);
    try {
        const storageKey = pendingSaveStorageKey(save.context);
        const previous = JSON.parse(localStorage.getItem(storageKey) || 'null');
        if (previous?.mutationId && previous.mutationId !== save.mutationId
            && previous.disposition === 'remote-selected') {
            if (!archivePendingSave(save.context, previous)) return;
        }
        const record = {
            mutationId: save.mutationId,
            userUid: save.context.userUid,
            ownerUid: save.context.ownerUid,
            tripId: save.context.tripId,
            data: save.data,
            queuedAt: save.queuedAt,
            refused: save.refused || undefined,
            disposition: 'pending'
        };
        try {
            localStorage.setItem(storageKey, JSON.stringify({ ...record, baseJson: save.baseJson }));
        } catch {
            // Plus assez de place : la modification compte plus que son point de départ.
            localStorage.setItem(storageKey, JSON.stringify(record));
        }
    } catch (error) {
        // app.js has already stored the working data locally. The cloud journal
        // is an additional recovery copy, so a quota error must not break edits.
        console.warn('Impossible de conserver le brouillon cloud local :', error);
    }
}

function readPendingSave(context) {
    try {
        const key = pendingSaveStorageKey(context);
        const saved = JSON.parse(localStorage.getItem(key) || localStorage.getItem(legacyStorageKey(key, context)) || 'null');
        if (saved?.userUid !== context.userUid || saved?.ownerUid !== context.ownerUid
            || (saved.tripId && saved.tripId !== context.tripId) || !saved.data || typeof saved.data !== 'object') return null;
        if (saved.disposition && saved.disposition !== 'pending') return null;
        return { ...saved, context, timer: null, sending: false };
    } catch {
        return null;
    }
}

function clearPendingSave(save) {
    if (pendingCloudSaves.get(save.context.key)?.mutationId === save.mutationId) {
        pendingCloudSaves.delete(save.context.key);
    }
    try {
        const storageKey = pendingSaveStorageKey(save.context);
        const saved = JSON.parse(localStorage.getItem(storageKey) || 'null');
        if (saved?.mutationId === save.mutationId) {
            localStorage.setItem(storageKey, JSON.stringify({ ...saved, baseJson: undefined, disposition: 'synced' }));
        }
    } catch (error) {
        console.warn('Impossible de nettoyer le brouillon cloud local :', error);
    }
}

// Remplace le contenu d'une modification en attente (versions réunies) : nouvel identifiant, pour que la fin d'un envoi
// plus ancien ne la règle pas par erreur.
function replacePendingSave(save, data, context = save.context) {
    if (save.timer) clearTimeout(save.timer);
    const replacement = {
        ...save,
        context,
        mutationId: `${context.generation}-${Date.now()}-${++saveMutationSequence}`,
        data,
        timer: null,
        sending: false
    };
    pendingCloudSaves.set(context.key, replacement);
    persistPendingSave(replacement);
    return replacement;
}

function markPendingSaveSuperseded(save) {
    try {
        const storageKey = pendingSaveStorageKey(save.context);
        const saved = JSON.parse(localStorage.getItem(storageKey) || 'null');
        const record = saved?.mutationId === save.mutationId
            ? saved
            : {
                mutationId: save.mutationId,
                userUid: save.context.userUid,
                ownerUid: save.context.ownerUid,
                data: save.data,
                queuedAt: save.queuedAt
            };
        localStorage.setItem(storageKey, JSON.stringify({ ...record, disposition: 'remote-selected' }));
    } catch (error) {
        console.warn('Impossible de marquer le brouillon cloud comme écarté :', error);
    }
}

function invalidateActiveSyncContext() {
    if (stopRoleListener) {
        stopRoleListener();
        stopRoleListener = null;
    }
    if (activeSyncContext) {
        const queued = pendingCloudSaves.get(activeSyncContext.key);
        if (queued?.timer) {
            clearTimeout(queued.timer);
            queued.timer = null;
        }
    }
    activeSyncContext = null;
    syncContextGeneration += 1;
    syncReady = false;
}

function schedulePendingSave(save) {
    if (!isCurrentSyncContext(save.context) || !syncReady) return;
    // Déjà en cours d'envoi : la fin de cet envoi décidera de la suite (pas de second envoi identique).
    // Déjà refusée par le serveur : pas de nouvel essai automatique de la même version (C2).
    if (save.sending || save.refused) return;
    if (save.timer) clearTimeout(save.timer);
    save.timer = setTimeout(async () => {
        save.timer = null;
        if (!isCurrentSyncContext(save.context) || !syncReady) return;
        if (pendingCloudSaves.get(save.context.key)?.mutationId !== save.mutationId) return;
        // Pas de réseau : rien ne part, retryPendingSaveOnReconnect s'en charge au retour (T36).
        if (window.navigator?.onLine === false) {
            setSyncStatus(OFFLINE_SAVE_MESSAGE, 'offline');
            return;
        }
        setSyncStatus('Synchronisation des modifications…', 'saving');
        save.sending = true;
        let retry = false;
        try {
            const written = await enqueueCloudWrite(save.context, save.data, () =>
                isCurrentSyncContext(save.context)
                && syncReady
                && pendingCloudSaves.get(save.context.key)?.mutationId === save.mutationId
            );
            if (written && 'conflict' in written) {
                // Quelqu'un a modifié la même chose entre-temps : rien n'est écrit, la personne choisit (C1). null : le séjour
                // a été supprimé en ligne ; la modification reste en attente, au lieu d'être annoncée « synchronisée ».
                if (isCurrentSyncContext(save.context)) {
                    if (written.conflict) showVersionConflict(save.context, written.conflict);
                    else if (save.context.ownerUid === save.context.userUid) showOwnTripGone();
                }
                return;
            }
            // Seule la réponse du serveur confirme l'écriture (C2).
            // Réglé d'après son identifiant, même si l'on a changé de séjour pendant l'envoi : sinon il serait
            // repris au retour comme s'il attendait encore, d'où un faux choix (contre-relecture, constat 4).
            if (written && pendingCloudSaves.get(save.context.key)?.mutationId === save.mutationId) {
                clearPendingSave(save);
                markLocalCopySynced(save.context);
                if (isCurrentSyncContext(save.context)) {
                    setSyncStatus(written.merged
                        ? 'Tes modifications et celles des autres membres sont réunies.'
                        : 'Toutes les modifications sont synchronisées.', 'success');
                }
            }
        } catch (error) {
            // Refus du serveur (C2). La version refusée reste en attente sur cet appareil (journal « pending »)
            // et n'est pas renvoyée telle quelle : elle repartira avec la prochaine modification (on envoie
            // tout le séjour). Sans nouvelle saisie, au prochain démarrage, le choix entre les deux versions est
            // proposé. Le refus est signalé même si une saisie plus récente attend, et même après un
            // aller-retour vers un autre séjour (nouveau contexte pour le même séjour).
            // Seul un refus définitif (droits, données invalides) bloque les nouveaux essais automatiques ;
            // une autre erreur est réessayée toute seule, de moins en moins souvent, et au retour de la connexion.
            const current = pendingCloudSaves.get(save.context.key);
            const unreachable = error?.code === 'unavailable' || window.navigator?.onLine === false;
            if (PERMANENT_WRITE_ERRORS.has(error?.code)) {
                save.refused = true;
                if (current?.mutationId === save.mutationId) {
                    current.refused = true;
                    persistPendingSave(current);
                }
            } else {
                retry = true;
            }
            if (current && activeSyncContext?.key === save.context.key) {
                setSyncStatus(unreachable ? OFFLINE_SAVE_MESSAGE
                    : error?.onlineLimit ? error.onlineLimit
                    : error?.code === 'permission-denied'
                        ? 'Tes modifications ont été refusées en ligne. Elles sont gardées sur cet appareil.'
                        : 'La synchronisation a échoué. Tes modifications sont gardées sur cet appareil.', unreachable ? 'offline' : 'error');
            }
            if (unreachable) console.warn('Séjour pas encore enregistré, serveur injoignable :', error);
            else console.error('Erreur de synchronisation Firebase :', error);
        } finally {
            save.sending = false;
            const newerSave = pendingCloudSaves.get(save.context.key);
            if (newerSave && newerSave.mutationId !== save.mutationId && isCurrentSyncContext(newerSave.context) && syncReady) {
                schedulePendingSave(newerSave);
            } else if (retry && newerSave === save) {
                save.retries = (save.retries || 0) + 1;
                save.timer = setTimeout(() => {
                    save.timer = null;
                    schedulePendingSave(save);
                }, Math.min(60000, 2500 * 2 ** save.retries));
            }
        }
    }, 350);
}

// Deux personnes ont changé la même chose : la modification de cet appareil reste affichée et attend un choix.
// Tant que l'utilisateur n'a pas choisi, on ne prétend pas savoir quelle version fait foi.
// Séjour de la personne, connu en ligne, qui n'y est plus : supprimé depuis un autre appareil. Rien n'est renvoyé sans elle.
function showOwnTripGone() {
    syncReady = false;
    pendingCloudData = null;
    showSyncChoice('Ce séjour a été supprimé en ligne, peut-être depuis un autre appareil. La copie de cet appareil est encore là : tu peux l’enregistrer de nouveau, ou la supprimer.', false);
    setSyncStatus('Ce séjour n’est plus en ligne.', 'pending');
}

function showVersionConflict(context, remoteData) {
    lastKnownServerJson.delete(context.key);
    syncReady = false;
    pendingCloudData = { context, data: remoteData };
    showSyncChoice('Le séjour a été modifié ailleurs pendant que tes changements attendaient. Garder tes changements remplace la version en ligne pour tout le monde. Prendre la version en ligne écarte tes changements.', true, 'Garder mes changements');
    setSyncStatus('Deux versions du séjour : choisis celle à garder.', 'pending');
}

// Délai avant de relancer l'écoute d'un séjour resté invérifiable hors ligne : le SDK doit d'abord rétablir sa
// connexion, sinon la nouvelle écoute ne relirait que son cache.
const RECHECK_AFTER_ONLINE_MS = 1500;

// Modifications faites hors connexion sur un séjour que l'on a quitté depuis : elles partent aussi au retour du réseau.
// L'enregistrement vérifie la version en ligne ; en cas de conflit, la question est posée quand on rouvre ce séjour.
function sendDraftsOfOtherTrips() {
    for (const save of pendingCloudSaves.values()) {
        const { context } = save;
        const isStillWaiting = () => activeUser?.uid === context.userUid && pendingCloudSaves.get(context.key)?.mutationId === save.mutationId;
        if (context.key === activeSyncContext?.key || save.foreignContext || save.refused || !lastKnownServerJson.has(context.key) || !isStillWaiting()) continue;
        enqueueCloudWrite(context, save.data, isStillWaiting, { needsOpenTrip: false }).then(written => {
            if (written && !('conflict' in written) && isStillWaiting()) clearPendingSave(save);
        }).catch(error => console.warn('Modification d’un autre séjour pas encore enregistrée :', error));
    }
}

// La liste des séjours n'avait pas pu être lue en entier (ouverture hors connexion) : on la relit au retour du réseau.
async function refreshTripList() {
    const user = activeUser;
    const context = activeSyncContext;
    if (!user || !context) return;
    const { trips, complete } = await loadMemberships(user);
    if (activeUser !== user || activeSyncContext?.key !== context.key || (!complete && dashboardAccessibleTrips.length)) return;
    renderTripSelect(trips, context.ownerUid, context.tripId);
    publishDashboardTrips(trips, context.ownerUid, context.tripId, complete);
}

function retryPendingSaveOnReconnect() {
    if (isDeviceOnly) {
        void initializeFirebase();
        return;
    }
    sendDraftsOfOtherTrips();
    if (!dashboardMembershipsComplete) setTimeout(() => { void refreshTripList(); }, RECHECK_AFTER_ONLINE_MS);
    const context = activeSyncContext;
    if (context && missingFromCache && activeUser && isCurrentSyncContext(context)) {
        const user = activeUser;
        setTimeout(() => {
            if (!missingFromCache || activeUser !== user || !isCurrentSyncContext(context)) return;
            void startTripSync(user, context.ownerUid, context.tripId);
        }, RECHECK_AFTER_ONLINE_MS);
        return;
    }
    if (!context || !syncReady || !isCurrentSyncContext(context)) return;
    const save = pendingCloudSaves.get(context.key);
    if (save) schedulePendingSave(save);
}

// Séjour trop gros pour être enregistré en ligne : la phrase à montrer, sinon null (M3).
function findOnlineLimit(data) {
    if (String(data?.tripTitle || '').length > ONLINE_LIMITS.title) {
        return 'Le nom du séjour est trop long pour être enregistré en ligne. Raccourcis-le. En attendant, tout est gardé sur cet appareil.';
    }
    const json = JSON.stringify(data);
    // eslint-disable-next-line no-control-regex -- caractères de contrôle cherchés exprès
    const bytes = json.length + 2 * (json.match(/[^\x00-\x7f]/g)?.length || 0); // un accent ou un emoji compte pour trois au plus
    const isTooLong = Object.values(data || {}).some(value => (Array.isArray(value) ? value : Object.keys(Object(value))).length > ONLINE_LIMITS.list && typeof value === 'object');
    return bytes > ONLINE_LIMITS.bytes || isTooLong
        ? 'Ce séjour est trop gros pour être enregistré en ligne. Supprime ce qui ne sert plus. En attendant, tout est gardé sur cet appareil.'
        : null;
}

// Enregistre le séjour en une seule opération indivisible : lire la version du serveur, puis écrire seulement si elle n'a
// pas changé depuis le point de départ de cet appareil. Sinon, réunir les deux versions ; si c'est impossible, ne rien
// écrire (C1). expected : versions que la personne a vues et accepte de remplacer (texte de stableJson, ou null pour
// « aucun document ») ; sans lui, le point de départ est lastKnownServerJson.
// Renvoie false (envoi abandonné), { conflict: version du serveur } ou { data, json, merged }.
function enqueueCloudWrite(context, data, isStillValid = () => isCurrentSyncContext(context), { expected = null, needsOpenTrip = true } = {}) {
    const writeKey = `${context.ownerUid}:${context.tripId}`;
    const previousWrite = cloudWriteChains.get(writeKey) || Promise.resolve();
    const write = previousWrite.catch(() => {}).then(async () => {
        if (!isStillValid() || (needsOpenTrip && !isCurrentSyncContext(context))) return false;
        // Version envoyée, figée avant l'envoi : app.js modifie l'objet affiché sur place, et cet
        // objet peut être celui que l'on envoie (contre-relecture, constat 3).
        const sentData = JSON.parse(JSON.stringify(data));
        const sentJson = stableJson(sentData);
        const baseJson = lastKnownServerJson.get(context.key);
        const choiceAtStart = remoteVersionChoices.get(context.key)?.token;
        let outcome;
        try {
            // Le SDK peut rejouer cette fonction si une autre écriture passe entre la lecture et l'écriture.
            outcome = await firestoreSdk.runTransaction(db, async transaction => {
                cloudWritesInFlight.delete(context.key);
                const snapshot = await transaction.get(context.tripRef);
                // La personne a choisi l'autre version pendant la lecture : la sienne ne doit plus partir.
                if (remoteVersionChoices.get(context.key)?.token !== choiceAtStart) return false;
                const serverData = snapshot.exists() ? snapshot.data()?.data ?? null : null;
                const serverJson = serverData ? stableJson(serverData) : null;
                let result = sentData;
                const isExpected = expected ? expected.includes(serverJson) : serverJson === (baseJson ?? null);
                if (serverJson !== sentJson && !isExpected) {
                    result = !expected && baseJson && serverData ? mergeTripVersions(JSON.parse(baseJson), sentData, serverData) : null;
                    if (!result) return { conflict: serverData };
                }
                const json = stableJson(result);
                // Déjà enregistré (réponse perdue en route, ou quelqu'un a fait le même changement) : rien à écrire.
                if (json !== serverJson) {
                    const onlineLimit = findOnlineLimit(result);
                    if (onlineLimit) throw Object.assign(new Error('Séjour hors limites'), { code: 'invalid-argument', onlineLimit });
                    cloudWritesInFlight.set(context.key, { json, sourceJson: sentJson });
                    transaction.set(context.tripRef, {
                        ownerUid: context.ownerUid,
                        tripId: context.tripId,
                        tripTitle: result?.tripTitle || 'Séjour GetReady',
                        data: result,
                        updatedAt: firestoreSdk.serverTimestamp()
                    });
                }
                return { data: result, json, merged: json !== sentJson };
            });
        } finally {
            cloudWritesInFlight.delete(context.key);
        }
        if (outcome && outcome.conflict === undefined) adoptWrittenVersion(context, outcome, sentJson);
        return outcome;
    });
    cloudWriteChains.set(writeKey, write);
    write.then(() => {
        if (cloudWriteChains.get(writeKey) === write) cloudWriteChains.delete(writeKey);
    }, () => {
        if (cloudWriteChains.get(writeKey) === write) cloudWriteChains.delete(writeKey);
    });
    return write;
}

// Le serveur a maintenant cette version : elle devient le point de départ. L'instantané qui la confirme ne sera pas pris
// pour une nouveauté, même si une saisie plus récente attend déjà (M11). Si elle réunit deux versions, l'écran et la
// saisie plus récente reçoivent aussi les changements des autres.
function adoptWrittenVersion(context, outcome, sentJson) {
    lastKnownServerJson.set(context.key, outcome.json);
    try { refreshReadLink(context, JSON.parse(outcome.json)); } catch { /* copie du lien : au prochain enregistrement */ }
    const queued = pendingCloudSaves.get(context.key);
    const hasNewerEdit = !!queued && stableJson(queued.data) !== sentJson;
    if (!outcome.merged) {
        if (hasNewerEdit) persistPendingSave(queued);
        return;
    }
    let shown = outcome.data;
    if (hasNewerEdit) {
        const merged = queued.foreignContext ? null : mergeTripVersions(JSON.parse(sentJson), queued.data, outcome.data);
        if (!merged) {
            // La saisie plus récente touche la même chose que les autres : son point de départ reste la version envoyée,
            // et son envoi proposera le choix.
            lastKnownServerJson.set(context.key, sentJson);
            return;
        }
        shown = merged;
        if (stableJson(merged) === outcome.json) clearPendingSave(queued);
        else replacePendingSave(queued, merged);
    }
    const copy = JSON.parse(JSON.stringify(shown));
    if (activeSyncContext?.key === context.key && appDataContextKey === context.key) applyRemoteData(copy, activeSyncContext);
    else {
        try { localStorage.setItem(localTripDataStorageKey(context), JSON.stringify(copy)); } catch { /* relue en ligne au retour */ }
    }
}

// ---------- Réunir deux versions d'un séjour (C1) ----------
// base : version dont les deux sont parties. Ce qu'une seule personne a changé est gardé. Si les deux ont changé la même
// chose, ou si le résultat n'aurait pas de sens, la fonction renvoie null et la personne choisit : on ne devine jamais.
const MERGE_CONFLICT = {};
const TRIP_LISTS = ['vols', 'checklist', 'budget', 'infos', 'transports', 'billets', 'travelDocuments', 'souvenirs', 'votes', 'voteBallots', 'envies', 'commentaires'];
const itemKey = item => (item && typeof item === 'object' && item.id !== undefined && item.id !== null ? String(item.id) : undefined);
const textKey = item => (typeof item === 'string' ? item : undefined);
const sameValue = (a, b) => stableJson(a) === stableJson(b);

// Une valeur, ou un élément entier de liste (une dépense, un vol) : jamais un mélange de champs. undefined : absent.
function mergeValue(base, mine, theirs) {
    if (sameValue(mine, theirs) || sameValue(theirs, base)) return mine;
    if (sameValue(mine, base)) return theirs;
    throw MERGE_CONFLICT;
}

function mergeList(base, mine, theirs, keyOf, mergeItem = mergeValue) {
    const maps = [base, mine, theirs].map(list => {
        if (list !== undefined && !Array.isArray(list)) return null;
        const map = new Map((list || []).map(item => [keyOf(item), item]));
        return map.has(undefined) || map.size !== (list || []).length ? null : map;
    });
    // Éléments sans identifiant, ou en double : la liste entière compte pour une seule valeur.
    if (maps.some(map => !map) || (mine === undefined) !== (theirs === undefined)) return mergeValue(base, mine, theirs);
    if (mine === undefined) return undefined;
    const [baseMap, mineMap, theirsMap] = maps;
    const keepsOrder = map => sameValue([...map.keys()].filter(key => baseMap.has(key)), [...baseMap.keys()].filter(key => map.has(key)));
    const theirsKeepsOrder = keepsOrder(theirsMap);
    if (!theirsKeepsOrder && !keepsOrder(mineMap) && !sameValue([...mineMap.keys()], [...theirsMap.keys()])) throw MERGE_CONFLICT;
    const order = [...(theirsKeepsOrder ? mineMap : theirsMap).keys()];
    const others = [...(theirsKeepsOrder ? theirsMap : mineMap).keys()];
    others.forEach((key, index) => {
        if (order.includes(key)) return;
        let place = 0;
        for (let i = index - 1; i >= 0 && !place; i -= 1) place = order.indexOf(others[i]) + 1;
        order.splice(place, 0, key);
    });
    return order.map(key => mergeItem(baseMap.get(key), mineMap.get(key), theirsMap.get(key))).filter(item => item !== undefined);
}

// Une étape : ses activités une par une, ses jours un par un, le reste (ville, dates, hébergement) d'un seul bloc.
function mergeStage(base, mine, theirs) {
    if (!base || !mine || !theirs) return mergeValue(base, mine, theirs);
    const rest = ({ activites, jours, ...others }) => others;
    const merged = { ...mergeValue(rest(base), rest(mine), rest(theirs)) };
    const jours = mergeList(base.jours, mine.jours, theirs.jours, textKey);
    const activites = mergeList(base.activites, mine.activites, theirs.activites, itemKey);
    if (jours !== undefined) merged.jours = jours;
    if (activites !== undefined) merged.activites = activites;
    // Une activité ajoutée sur une journée que l'autre a supprimée ou déplacée disparaîtrait de l'écran.
    const lost = (activites || []).some(activity => !(jours || []).includes(activity.date)
        && [mine, theirs].some(stage => (stage.activites || []).some(item => itemKey(item) === itemKey(activity)) && (stage.jours || []).includes(activity.date)));
    if (lost) throw MERGE_CONFLICT;
    return merged;
}

function mergeObject(base, mine, theirs, mergeEntry) {
    const isPlain = value => value && typeof value === 'object' && !Array.isArray(value);
    if (![base, mine, theirs].every(isPlain)) return mergeValue(base, mine, theirs);
    const merged = {};
    for (const key of new Set([...Object.keys(theirs), ...Object.keys(mine)])) {
        const value = mergeEntry(base[key], mine[key], theirs[key], key);
        if (value !== undefined) merged[key] = value;
    }
    return merged;
}

function mergeTripVersions(base, mine, theirs) {
    // Itinéraire à deux formats de date (js/dates-itineraire.js) : les trois versions au même format, sinon on choisit.
    const formats = globalThis.getReadyItineraryDates;
    const aligned = formats ? formats.align([base, mine, theirs]) : [base, mine, theirs];
    if (!aligned) return null;
    [base, mine, theirs] = aligned;
    try {
        // Départ et retour vont ensemble : le départ de l'un avec le retour de l'autre donnerait un séjour à l'envers.
        const dates = trip => [trip.tripStart ?? null, trip.tripEnd ?? null];
        mergeValue(dates(base), dates(mine), dates(theirs));
        const merged = mergeObject(base, mine, theirs, (before, ours, others, key) => {
            if (key === 'programme') return mergeList(before, ours, others, itemKey, mergeStage);
            if (['budgetPeople', 'pays'].includes(key)) return mergeList(before, ours, others, textKey);
            if (TRIP_LISTS.includes(key)) return mergeList(before, ours, others, itemKey);
            if (key === 'checklistsJour') return mergeObject(before, ours, others, (a, b, c) => mergeList(a, b, c, itemKey));
            if (key === 'preferences') return mergeObject(before, ours, others, mergeValue);
            // Une marque par personne : deux membres peuvent archiver en même temps.
            if (key === 'archivedBy') return mergeObject(before || {}, ours || {}, others || {}, mergeValue);
            // Canal des notifications du groupe : créé deux fois en même temps, le même est gardé partout (le plus petit).
            if (key === 'canalNotif') {
                try { return mergeValue(before, ours, others); } catch { return [ours, others].filter(value => typeof value === 'string').sort()[0] ?? ours; }
            }
            return mergeValue(before, ours, others);
        });
        // Même activité déplacée par les deux vers deux étapes différentes : elle apparaîtrait deux fois.
        const copies = (trip, key) => (trip.programme || []).filter(stage => (stage.activites || []).some(item => itemKey(item) === key)).length;
        const activities = new Set((merged.programme || []).flatMap(stage => (stage.activites || []).map(itemKey)).filter(Boolean));
        if ([...activities].some(key => copies(merged, key) > Math.max(1, copies(mine, key), copies(theirs, key)))) return null;
        // Liste de préparatifs d'une étape que l'autre a supprimée : elle ne s'afficherait plus nulle part.
        const stages = new Set((merged.programme || []).map(itemKey));
        for (const [stage, items] of Object.entries(merged.checklistsJour || {})) {
            const hadStage = [mine, theirs].some(trip => (trip.programme || []).some(item => itemKey(item) === stage));
            if (items?.length && hadStage && !stages.has(stage)) return null;
        }
        // Dépense ajoutée ou changée pour une personne que l'autre a retirée du budget : les remboursements seraient faux.
        for (const side of [mine, theirs]) {
            for (const name of (base.budgetPeople || []).filter(person => !(side.budgetPeople || []).includes(person))) {
                const unknown = (merged.budget || []).some(expense => JSON.stringify(expense).includes(JSON.stringify(name))
                    && !(side.budget || []).some(item => sameValue(item, expense)));
                if (unknown) return null;
            }
        }
        return merged;
    } catch (error) {
        if (error === MERGE_CONFLICT) return null;
        throw error;
    }
}

// Texte JSON aux clés triées, pour comparer deux versions du séjour. Firestore ne renvoie pas les clés dans
// l'ordre où elles ont été écrites (constaté sur le site en ligne le 06/12/2026) : deux versions identiques
// donnaient deux textes différents, d'où de faux conflits (M11). Sert uniquement à comparer ;
// l'enregistrement local garde JSON.stringify.
function stableJson(value) {
    return JSON.stringify(value, (_key, entry) => (entry && typeof entry === 'object' && !Array.isArray(entry)
        ? Object.fromEntries(Object.keys(entry).sort().map(key => [key, entry[key]]))
        : entry));
}

// Appareil neuf, ou appli tout juste ajoutée à l'écran d'accueil : il ne contient que le séjour vide d'origine (T39).
// Comparaison stricte avec le modèle de js/app.js : au moindre mot, réglage ou champ en plus, la réponse est non.
function isUntouchedLocalTrip(data) {
    const empty = window.createEmptyTripData?.();
    if (!empty || !data || typeof data !== 'object' || Array.isArray(data)) return false;
    return Object.keys(data).every(key => key in empty && stableJson(data[key]) === stableJson(empty[key]));
}

function persistRemoteChoice(choice) {
    if (!isCurrentSyncContext(choice.context) || choice.writePending) return;
    choice.needsPersistence = true;
    choice.writePending = true;
    setSyncStatus('Version en ligne chargée. Confirmation en cours…', 'saving');
    void enqueueCloudWrite(choice.context, choice.data, () =>
        isCurrentSyncContext(choice.context)
        && remoteVersionChoices.get(choice.context.key)?.token === choice.token,
    // Seule la version écartée peut être remplacée. Si quelqu'un a encore modifié le séjour, sa version reste : l'écoute
    // l'affichera.
    { expected: [choice.dataJson, choice.discardedLocalJson].filter(Boolean) }).then(written => {
        if (remoteVersionChoices.get(choice.context.key)?.token !== choice.token || !isCurrentSyncContext(choice.context)) return;
        choice.writePending = false;
        if (!written) return;
        choice.needsPersistence = false;
        setSyncStatus('Version en ligne chargée. Séjour à jour.', 'success');
    }).catch(error => {
        if (remoteVersionChoices.get(choice.context.key)?.token !== choice.token || !isCurrentSyncContext(choice.context)) return;
        choice.writePending = false;
        choice.needsPersistence = true;
        pendingCloudData = { context: choice.context, data: choice.data };
        showSyncChoice('La version en ligne est affichée, mais pas encore confirmée. Réessaie de la prendre.', true);
        setSyncStatus('Version en ligne affichée, pas encore confirmée.', 'error');
        console.error('Restauration de la version distante impossible :', error);
    });
}

// Résultat d'un lien d'invitation, montré dans une fenêtre une fois l'appli ouverte : dans la ligne d'état, il était
// remplacé au bout d'une demi-seconde (T34). canSwitchAccount : le lien peut marcher avec une autre adresse.
let inviteNotice = null;

function forgetInviteLink() {
    const url = new URL(window.location.href);
    url.searchParams.delete('invite');
    window.history.replaceState({}, '', url);
}

// Invitation reçue, mais adresse pas encore confirmée (M2).
async function showConfirmEmailNotice() {
    const user = activeUser;
    const title = 'Confirme ton adresse e-mail';
    if (verificationSentTo !== user.uid) {
        const wantsEmail = await askConfirmDialog({
            title,
            message: `Pour rejoindre ce séjour, il faut montrer que ${user.email} est bien ton adresse. On t’envoie un e-mail avec un lien à toucher.`,
            confirmLabel: 'Recevoir l’e-mail',
            cancelLabel: 'Plus tard'
        });
        if (!wantsEmail || activeUser !== user) return;
        const error = await sendVerificationEmail(user);
        if (activeUser !== user) return;
        if (error) {
            await showMessageDialog({ title: 'E-mail pas envoyé', message: `${friendlyAuthError(error)} Tu peux aussi le demander dans Réglages, « Compte ».` });
            return;
        }
    }
    await showMessageDialog({ title, message: `Un e-mail est parti à ${user.email}. Touche le lien qu’il contient, puis «\u00a0Terminer la validation\u00a0», et reviens ici : l’invitation s’ouvrira. Pense à regarder dans les indésirables.` });
}

async function showInviteNotice(notice, hasTrips) {
    if (notice.needsEmail) return showConfirmEmailNotice();
    const message = `${notice.message}${hasTrips && notice.canSwitchAccount ? ' Si tu as déjà rejoint ce séjour, il est dans ta liste de séjours.' : ''}`;
    if (!notice.canSwitchAccount) {
        await showMessageDialog({ title: notice.title, message });
        return;
    }
    const user = activeUser;
    const switchAccount = await askConfirmDialog({ title: notice.title, message, confirmLabel: 'Changer de compte', cancelLabel: 'Rester ici' });
    if (activeUser !== user) return;
    // Le lien reste dans l'adresse pour l'autre compte. Sinon il est oublié : chaque rechargement refaisait l'essai.
    if (switchAccount) await authSdk?.signOut(auth);
    else forgetInviteLink();
}

// ---------- Séjours gardés sur l'appareil (hors ligne complet, 20/12/2026) ----------
// Les copies ont les mêmes clés que celles du séjour ouvert : la déconnexion avec « Effacer aussi mes séjours de cet
// appareil » les efface de la même façon (SIGN_OUT_KEYS).
const KEPT_COPIES_MAX_CHARS = 2000000; // le navigateur en garde environ 5 millions : de la place reste pour le séjour ouvert

// Lus pour la liste des séjours, copiés seulement une fois le séjour affiché confirmé par le serveur
// (markLocalCopySynced) : au démarrage, la liste est lue avant de savoir quel séjour s'ouvre, et sa copie à lui ne
// doit jamais être remplacée ici (la question « quelle version garder ? » en dépend).
const tripsReadForDevice = new Map();
function keepTripsReadOnDevice() {
    const read = [...tripsReadForDevice.values()];
    tripsReadForDevice.clear();
    if (!read.length || read[0].user !== activeUser) return;
    sendWaitingDraftsOfListedTrips(activeUser, read.map(item => item.trip));
    read.forEach(({ user, trip, data }) => keepTripOnDevice(user, trip, data));
}

// Modification faite sans réseau dans un séjour qui n'est pas affiché (ouvert depuis l'appareil, puis quitté) : elle part
// dès que le réseau est revenu, sans attendre qu'on rouvre ce séjour. Même chemin que sendDraftsOfOtherTrips : réunie
// avec les changements des autres si c'est possible, sinon gardée, et la question sera posée à l'ouverture du séjour.
function sendWaitingDraftsOfListedTrips(user, trips) {
    if (!firestoreSdk || window.navigator?.onLine === false) return;
    for (const trip of trips) {
        const keys = makeTripKeyContext(user, trip);
        const key = keys.tripId === LEGACY_TRIP_ID ? `${user.uid}:${keys.ownerUid}` : `${user.uid}:${keys.ownerUid}:${keys.tripId}`;
        const known = pendingCloudSaves.get(key);
        if (key === activeSyncContext?.key || known?.context?.tripRef) continue;
        const draft = known || readPendingSave(keys);
        const baseJson = lastKnownServerJson.get(key) ?? draft?.baseJson;
        if (!draft || draft.foreignContext || draft.refused || typeof baseJson !== 'string') continue;
        const context = { userUid: user.uid, ownerUid: keys.ownerUid, tripId: keys.tripId, tripRef: tripDocumentRef(keys.ownerUid, keys.tripId), generation: -1, key };
        lastKnownServerJson.set(key, baseJson);
        pendingCloudSaves.set(key, { ...draft, context, timer: null, sending: false });
    }
    sendDraftsOfOtherTrips();
}

function deviceStorageChars() {
    let total = 0;
    for (let i = 0; i < localStorage.length; i += 1) {
        const key = localStorage.key(i);
        total += (key?.length || 0) + (localStorage.getItem(key)?.length || 0);
    }
    return total;
}

// Jamais à la place de ce qui pourrait ne pas être en ligne : séjour affiché, modification en attente, ou copie de
// l'appareil qui n'est pas exactement une version enregistrée (la question « quelle version garder ? » reste posée).
function keepTripOnDevice(user, trip, data) {
    if (!data || typeof data !== 'object' || Array.isArray(data) || activeUser !== user) return;
    const keys = makeTripKeyContext(user, trip);
    const contextKey = keys.tripId === LEGACY_TRIP_ID ? `${user.uid}:${keys.ownerUid}` : `${user.uid}:${keys.ownerUid}:${keys.tripId}`;
    if (contextKey === activeSyncContext?.key || contextKey === appDataContextKey || pendingCloudSaves.has(contextKey) || readPendingSave(keys)) return;
    try {
        const previous = readLocalTripData(keys);
        if (previous && !isLocalCopySynced(keys, previous)) return;
        const text = JSON.stringify(data);
        const key = localTripDataStorageKey(keys);
        if (deviceStorageChars() - (localStorage.getItem(key)?.length || 0) + text.length > KEPT_COPIES_MAX_CHARS) return;
        localStorage.setItem(key, text);
        try { localStorage.setItem(syncedCopyStorageKey(keys), textFingerprint(stableJson(data))); }
        catch { localStorage.removeItem(key); } // sans son repère, la copie ferait poser une question inutile
    } catch { /* stockage plein ou refusé : ce séjour se lira en ligne */ }
}

// Séjours qu'on peut ouvrir sans réseau : une copie, ou une modification en attente, est sur l'appareil.
function tripsOnDevice(user) {
    return tripCopiesOnDevice(user).map(({ suffix }) => {
        const [ownerUid, tripId = LEGACY_TRIP_ID] = suffix.split('_').map(decodeURIComponent);
        const keys = makeTripKeyContext(user, { ownerUid, tripId });
        const data = readPendingSave(keys)?.data || readLocalTripData(keys);
        return data && {
            ownerUid, tripId, title: data.tripTitle || 'Mon séjour', isOwner: ownerUid === user.uid,
            role: ownerUid === user.uid ? 'owner' : rememberedTripRole(user, { ownerUid, tripId }) || 'editor',
            tripStart: data.tripStart || '', tripEnd: data.tripEnd || '',
            destination: Array.isArray(data.programme) ? (data.programme.find(item => item?.ville)?.ville || '') : '',
            ...(window.summarizeTrip ? { summary: window.summarizeTrip(data), isArchived: data.archivedBy?.[archiveKey(user)] === true } : {})
        };
    }).filter(Boolean).sort((a, b) => a.title.localeCompare(b.title, 'fr'));
}

// ---------- Déconnexion et appareil partagé (T102) ----------
const SIGN_OUT_KEYS = ['getready_local_trip_data_', 'getready_local_trip_synced_', 'getready_pending_cloud_save_', 'getready_cloud_save_archive_', 'getready_trip_role_'];

// Séjours de ce compte gardés sur l'appareil. isSafe : la copie est exactement celle enregistrée en ligne et rien n'attend
// d'être envoyé. suffix : fin des clés de ce séjour (organisateur, puis séjour).
function tripCopiesOnDevice(user) {
    const account = `${encodeURIComponent(user.uid)}_`;
    const copies = new Map();
    for (let i = 0; i < localStorage.length; i += 1) {
        const key = localStorage.key(i);
        const prefix = [SIGN_OUT_KEYS[0], SIGN_OUT_KEYS[2], SIGN_OUT_KEYS[4]].find(start => key?.startsWith(start + account));
        if (!prefix) continue;
        const suffix = key.slice(prefix.length + account.length);
        // Rôle seul (lecteur) : rien à perdre, mais effacé avec le reste.
        if (prefix === SIGN_OUT_KEYS[4]) {
            copies.set(suffix, copies.get(suffix) ?? true);
            continue;
        }
        let isSafe = false;
        try {
            const saved = JSON.parse(localStorage.getItem(key));
            isSafe = prefix === SIGN_OUT_KEYS[0]
                ? localStorage.getItem(SIGN_OUT_KEYS[1] + account + suffix) === textFingerprint(stableJson(saved))
                : Boolean(saved?.disposition) && saved.disposition !== 'pending';
        } catch { /* illisible : on la garde */ }
        copies.set(suffix, (copies.get(suffix) ?? true) && isSafe);
    }
    return [...copies].map(([suffix, isSafe]) => ({ suffix, isSafe }));
}

function forgetTripsOnDevice(user, suffixes) {
    const account = `${encodeURIComponent(user.uid)}_`;
    // Après le séjour, il ne reste que le numéro de la modification : sinon, c'est l'archive d'un autre séjour.
    const isArchiveOf = (key, start) => key.startsWith(start) && !key.slice(start.length).includes('_');
    const contextKeyOf = suffix => [user.uid, ...suffix.split('_').map(decodeURIComponent)].join(':');
    const keys = Array.from({ length: localStorage.length }, (_, i) => localStorage.key(i));
    for (const suffix of suffixes) {
        for (const key of keys) {
            if ([...SIGN_OUT_KEYS.slice(0, 3), SIGN_OUT_KEYS[4]].some(start => key === start + account + suffix)
                || isArchiveOf(key, `${SIGN_OUT_KEYS[3]}${account}${suffix}_`)) localStorage.removeItem(key);
        }
        const contextKey = contextKeyOf(suffix);
        const [ownerUid, tripId = LEGACY_TRIP_ID] = suffix.split('_').map(decodeURIComponent);
        localStorage.removeItem(`voyage_data_before_import:${tripSelectionValue({ ownerUid, tripId })}`);
        lastKnownServerJson.delete(contextKey);
        remoteVersionChoices.delete(contextKey);
        // Séjour affiché : sa copie générale et l'écran repartent de zéro, comme sur un appareil neuf.
        if (localStorage.getItem('getready_local_data_context') === contextKey) {
            for (const key of ['getready_local_data_context', 'voyage_data', 'voyage_japon_data', 'voyage_data_before_import']) localStorage.removeItem(key);
            window.resetAppDataForSyncContext?.();
            appDataContextKey = null;
            appDataSyncContext = null;
            placeholderOnScreen = false;
        }
    }
}

async function signOutFromSettings() {
    const user = activeUser;
    if (!user) return;
    if (!authSdk) {
        await showMessageDialog({ title: 'Pas encore possible', message: 'Il faut une connexion pour te déconnecter. Réessaie quand le réseau est revenu.' });
        return;
    }
    const copies = tripCopiesOnDevice(user);
    const hasSafeCopy = copies.some(copy => copy.isSafe);
    const answer = await askConfirmDialog({
        title: 'Se déconnecter ?',
        message: [
            'Tes séjours restent en ligne : tu les retrouves à ta prochaine connexion.',
            copies.some(copy => !copy.isSafe) ? 'Un séjour pas encore enregistré en ligne restera sur cet appareil, pour ne rien perdre.' : ''
        ].filter(Boolean).join('\n'),
        confirmLabel: 'Me déconnecter',
        ...(hasSafeCopy ? {
            checkbox: 'Effacer aussi mes séjours de cet appareil',
            checkboxHint: 'À cocher sur un appareil partagé. Les photos et PDF joints, gardés seulement ici, ne sont pas effacés.'
        } : {})
    });
    if (!answer || activeUser !== user) return;
    await authSdk?.signOut(auth);
    if (!answer.checked) return;
    try { localStorage.removeItem(`getready_profile_${encodeURIComponent(user.uid)}`); } catch { /* stockage refusé : rien n'y était */ }
    // Plus rien ne doit réécrire ces copies. L'état est relu : une modification a pu être faite pendant la question.
    if (activeUser === user) invalidateActiveSyncContext();
    forgetTripsOnDevice(user, tripCopiesOnDevice(user).filter(copy => copy.isSafe).map(copy => copy.suffix));
    localStorage.removeItem('getready_ancienne_demo'); // js/ancienne-demo.js
}

async function redeemPendingInvite(user) {
    inviteNotice = null;
    const url = new URL(window.location.href);
    const token = url.searchParams.get('invite');
    if (!token) return null;
    if (!user.email) {
        inviteNotice = { title: 'Invitation pas acceptée', message: 'Connecte-toi avec l’adresse e-mail qui a reçu l’invitation.', canSwitchAccount: true };
        return null;
    }
    try {
        await signupEmailSending;
        if (!(await isEmailConfirmed(user))) {
            // Le lien d'invitation reste dans l'adresse : recheckEmail le reprend dès que l'adresse est confirmée.
            inviteNotice = { needsEmail: true };
            return null;
        }
        const inviteRef = firestoreSdk.doc(db, 'tripInvites', token);
        const inviteSnap = await firestoreSdk.getDoc(inviteRef);
        const invite = inviteSnap.exists() ? inviteSnap.data() : null;
        // Les règles refusent déjà de lire ces invitations (« permission-denied ») : même réponse dans les deux cas.
        if (!invite || invite.inviteeEmail !== user.email.toLowerCase()
            || (invite.expiresAt?.toDate && invite.expiresAt.toDate().getTime() < Date.now())) {
            throw Object.assign(new Error('Invitation inutilisable avec ce compte'), { code: 'permission-denied' });
        }
        const tripId = invite.tripId || LEGACY_TRIP_ID;
        const memberRef = tripMemberRef(invite.ownerUid, tripId, user.uid);
        const memberSnap = await firestoreSdk.getDoc(memberRef);
        const role = invite.role === 'viewer' ? 'viewer' : 'editor';
        if (!memberSnap.exists()) {
            const accepted = await askConfirmDialog({
                title: 'Rejoindre ce séjour ?',
                message: `Tu vas rejoindre « ${invite.tripTitle || 'ce séjour GetReady'} » avec l’adresse ${user.email}.${role === 'viewer' ? ' Tu pourras tout voir, sans modifier.' : ''}`,
                confirmLabel: 'Rejoindre',
                cancelLabel: 'Pas maintenant'
            });
            // Pendant la question, on a pu se déconnecter ou changer de compte : rien n'est écrit pour un autre compte.
            if (activeUser?.uid !== user.uid) return null;
            if (!accepted) {
                forgetInviteLink();
                inviteNotice = { title: 'Invitation laissée de côté', message: 'Rouvre le même lien pour rejoindre ce séjour plus tard.' };
                return null;
            }
            await firestoreSdk.setDoc(memberRef, {
                uid: user.uid,
                ownerUid: invite.ownerUid,
                tripId,
                role,
                email: user.email.toLowerCase(),
                inviteId: token,
                joinedAt: firestoreSdk.serverTimestamp()
            });
        }
        forgetInviteLink();
        setStatus('Invitation acceptée. Chargement du séjour partagé…', 'success');
        return { ownerUid: invite.ownerUid, tripId };
    } catch (error) {
        const isRefused = error?.code === 'permission-denied';
        if (!isRefused) logSyncProblem('Lecture de l’invitation impossible :', error);
        inviteNotice = isRefused ? {
            title: 'Ce lien ne marche pas ici',
            message: `L’invitation a expiré, ou elle est pour une autre adresse que ${user.email}. Demande un nouveau lien à la personne qui organise le séjour, ou change de compte.`,
            canSwitchAccount: true
        } : {
            // Le lien reste dans l'adresse : recharger la page suffit pour réessayer.
            title: 'Invitation pas encore vérifiée',
            message: 'La connexion n’a pas permis de vérifier ton invitation. Recharge la page quand le réseau est revenu.'
        };
        return null;
    }
}

// ---------- Supprimer ou quitter un séjour, supprimer son compte (RGPD) ----------
// Effacer un séjour en ligne n'efface ni les fiches de ses membres ni ses invitations, qui contiennent des adresses e-mail :
// l'appli les efface aussi. Chaque étape peut être refaite sans risque si la précédente a été coupée.
const ERASE_BATCH = 400; // le service accepte 500 écritures par lot
const NEEDS_NETWORK = { title: 'Pas encore possible', message: 'Il faut une connexion pour supprimer en ligne. Réessaie quand le réseau est revenu.' };
const canErase = () => Boolean(firestoreSdk) && !isDeviceOnly && window.navigator?.onLine !== false;
const tripSuffix = ({ ownerUid, tripId }) => `${encodeURIComponent(ownerUid)}${(tripId || LEGACY_TRIP_ID) === LEGACY_TRIP_ID ? '' : `_${encodeURIComponent(tripId)}`}`;
const plural = (count, one, many) => `${count} ${count > 1 ? many : one}`;

// Tout ou rien. Une transaction échoue franchement sans réseau ; un lot ordinaire attendrait, l'écran bloqué, et l'effacement
// partirait plus tard, sans prévenir.
async function eraseDocs(refs) {
    for (let start = 0; start < refs.length; start += ERASE_BATCH) {
        await firestoreSdk.runTransaction(db, async transaction => {
            refs.slice(start, start + ERASE_BATCH).forEach(ref => transaction.delete(ref));
        });
    }
}

// Invitations créées par cette personne, même jamais utilisées. Avec les règles de la 1re publication, la liste est refusée :
// il reste celles notées dans les fiches des membres.
async function readOwnInvites(user) {
    try {
        const found = await firestoreSdk.getDocs(firestoreSdk.query(firestoreSdk.collection(db, 'tripInvites'), firestoreSdk.where('ownerUid', '==', user.uid)));
        const invites = [];
        found.forEach(invite => invites.push({ id: invite.id, tripId: invite.data().tripId || LEGACY_TRIP_ID }));
        return invites;
    } catch (error) {
        if (error?.code !== 'permission-denied') throw error;
        console.warn('Liste des invitations refusée : seules celles des membres seront effacées.');
        return [];
    }
}

async function eraseOwnTrip(user, tripId, invites) {
    const trip = { ownerUid: user.uid, tripId };
    // Un enregistrement déjà parti se termine d'abord : il ne doit pas recréer le séjour.
    await cloudWriteChains.get(`${user.uid}:${tripId}`)?.catch(() => {});
    const members = await readTripMembers(trip, { needsServer: true });
    // Lien de lecture du séjour : supprimé avec lui, sinon la copie resterait lisible jusqu'à son expiration.
    const saved = await firestoreSdk.getDoc(tripDocumentRef(user.uid, tripId)).catch(() => null);
    const link = readLinkOf(saved?.exists?.() ? saved.data()?.data : null, trip);
    const inviteIds = new Set([...members.map(member => member.inviteId), ...invites.filter(invite => invite.tripId === tripId).map(invite => invite.id)].filter(Boolean));
    // Le séjour en dernier : coupée avant, la suppression peut être relancée depuis la liste des séjours.
    await eraseDocs([
        ...[...inviteIds].map(id => firestoreSdk.doc(db, 'tripInvites', id)),
        ...members.filter(member => member.uid !== user.uid).map(member => tripMemberRef(user.uid, tripId, member.uid)),
        ...(link ? [readLinkRef(link.id)] : []),
        tripDocumentRef(user.uid, tripId)
    ]);
}

// Plus aucun envoi pour ces séjours. Les brouillons restent dans l'appareil : si la suppression échoue, ils sont repris.
function stopSavesOf(trips) {
    const isOpenTrip = trips.some(trip => trip.ownerUid === activeOwnerUid && (trip.tripId || LEGACY_TRIP_ID) === activeTripId);
    if (isOpenTrip) {
        invalidateActiveSyncContext();
        if (stopTripListener) stopTripListener();
        stopTripListener = null;
        pendingCloudData = null;
    }
    for (const [key, save] of pendingCloudSaves) {
        if (!trips.some(trip => trip.ownerUid === save.context.ownerUid && (trip.tripId || LEGACY_TRIP_ID) === save.context.tripId)) continue;
        if (save.timer) clearTimeout(save.timer);
        pendingCloudSaves.delete(key);
    }
}

async function deleteOpenTrip(button = null) {
    const user = activeUser;
    const trip = dashboardAccessibleTrips.find(item => item.ownerUid === activeOwnerUid && (item.tripId || LEGACY_TRIP_ID) === activeTripId);
    if (!user || !trip) return;
    if (!canErase()) return showMessageDialog(NEEDS_NETWORK);
    const { ownerUid } = trip;
    const tripId = trip.tripId || LEGACY_TRIP_ID;
    const isStillOpen = () => activeUser === user && activeOwnerUid === ownerUid && activeTripId === tripId;
    const key = tripId === LEGACY_TRIP_ID ? `${user.uid}:${ownerUid}` : `${user.uid}:${ownerUid}:${tripId}`;
    const isShown = appDataContextKey === key;
    const isOwner = ownerUid === user.uid;
    const title = (isShown && window.appData?.tripTitle) || trip.title || 'Mon séjour';
    const failed = reason => showMessageDialog({ title: isOwner ? 'Séjour pas supprimé' : 'Séjour pas quitté', message: reason });
    if (button) button.disabled = true;
    try {
        let others = 0;
        try {
            if (isOwner) others = (await readTripMembers({ ownerUid, tripId }, { needsServer: true })).filter(member => member.uid !== user.uid).length;
        } catch (error) {
            logSyncProblem('Lecture des membres impossible :', error);
            return await failed('Impossible de vérifier qui partage ce séjour. Vérifie ta connexion, puis réessaie.');
        }
        if (!isStillOpen()) return;
        const answer = await askConfirmDialog({
            title: isOwner ? `Supprimer «\u00a0${title}\u00a0»\u00a0?` : `Quitter «\u00a0${title}\u00a0»\u00a0?`,
            message: isOwner
                ? ['Le séjour sera effacé en ligne et sur cet appareil, avec ses photos et PDF joints. C’est définitif.',
                    others ? `${plural(others, 'autre personne n’y aura', 'autres personnes n’y auront')} plus accès.` : ''].filter(Boolean).join('\n')
                : 'Tu n’y auras plus accès, et il sera effacé de cet appareil avec tes photos et PDF joints. Les autres personnes le gardent. Pour revenir, il faudra une nouvelle invitation.',
            confirmLabel: isOwner ? 'Supprimer le séjour' : 'Quitter le séjour',
            danger: true,
            ...(isShown && window.exportTripBackup && !isUntouchedLocalTrip(window.appData)
                ? { checkbox: 'Télécharger une copie avant', checkboxHint: 'Le fichier pourra être importé dans un autre séjour. Les photos et PDF joints n’y sont pas.' } : {})
        });
        if (!answer || !isStillOpen()) return;
        if (answer.checked) window.exportTripBackup();
        stopSavesOf([trip]);
        setSyncStatus(isOwner ? 'Suppression du séjour…' : 'Tu quittes le séjour…', 'loading');
        try {
            if (isOwner) {
                await eraseOwnTrip(user, tripId, await readOwnInvites(user));
                // Refusé par les règles de la 1re publication : sans séjour, cette fiche n'ouvre plus rien.
                await eraseDocs([tripMemberRef(ownerUid, tripId, user.uid)]).catch(error => console.warn('Fiche personnelle pas effacée :', error?.code || error));
            } else await eraseDocs([tripMemberRef(ownerUid, tripId, user.uid)]);
        } catch (error) {
            console.error('Suppression du séjour impossible :', error);
            if (activeUser === user) await handleUserState(user);
            return await failed('La suppression n’a pas pu se faire en ligne. Ton séjour est toujours sur cet appareil. Réessaie dans un instant.');
        }
        forgetTripsOnDevice(user, [tripSuffix(trip)]);
        missingSharedTrip = null;
        try { localStorage.removeItem(`getready_active_trip_${user.uid}`); } catch { /* relu sans effet : ce séjour n'est plus dans la liste */ }
        const filesGone = await forgetJoinedFiles(key);
        if (activeUser !== user) return;
        await handleUserState(user);
        await showMessageDialog({
            title: isOwner ? 'Séjour supprimé' : 'Séjour quitté',
            message: [isOwner ? `«\u00a0${title}\u00a0» est effacé.` : `Tu as quitté «\u00a0${title}\u00a0».`, filesGone ? '' : FILES_LEFT].filter(Boolean).join('\n')
        });
    } finally {
        if (button) button.disabled = false;
    }
}

const FILES_LEFT = 'Les photos et PDF joints n’ont pas pu être effacés de cet appareil. Pour les enlever, efface les données du site dans les réglages du navigateur.';
async function forgetJoinedFiles(scope, options) {
    return window.forgetPieces ? window.forgetPieces(scope, options) : true;
}

async function deleteAccount(button = null) {
    const user = activeUser;
    if (!user) return;
    if (!canErase()) return showMessageDialog(NEEDS_NETWORK);
    if (button) button.disabled = true;
    const nothingDone = message => showMessageDialog({ title: 'Compte pas supprimé', message: `${message} Rien n’a été supprimé.` });
    try {
        const { trips, complete } = await loadMemberships(user);
        if (activeUser !== user) return;
        if (!complete) return await nothingDone('Impossible de lire la liste de tes séjours. Vérifie ta connexion, puis réessaie.');
        const own = trips.filter(trip => trip.ownerUid === user.uid);
        const shared = trips.filter(trip => trip.ownerUid !== user.uid);
        const confirmed = await askConfirmDialog({
            title: 'Supprimer ton compte\u00a0?',
            message: [
                'C’est définitif, en ligne et sur cet appareil.',
                own.length ? `${plural(own.length, 'séjour sera effacé, aussi pour les personnes qui le partagent', 'séjours seront effacés, aussi pour les personnes qui les partagent')} : ${own.map(trip => trip.title).join(', ')}.` : '',
                shared.length ? `${plural(shared.length, 'séjour partagé restera', 'séjours partagés resteront')} aux autres personnes, sans toi : ${shared.map(trip => trip.title).join(', ')}.` : '',
                'Pour garder un séjour, ouvre-le et télécharge une copie avant (« Copie de secours »). Sur tes autres appareils, déconnecte-toi d’abord en effaçant les séjours.'
            ].filter(Boolean).join('\n'),
            confirmLabel: 'Continuer',
            danger: true
        });
        if (!confirmed || activeUser !== user) return;
        const password = await askTextDialog({
            title: 'Confirme avec ton mot de passe',
            message: 'Dernière étape : après, rien ne pourra être retrouvé.',
            label: 'Mot de passe',
            inputType: 'password',
            requiredMessage: 'Saisis ton mot de passe.',
            confirmLabel: 'Supprimer mon compte',
            danger: true
        });
        if (!password || activeUser !== user) return;
        try {
            await authSdk.reauthenticateWithCredential(user, authSdk.EmailAuthProvider.credential(user.email, password));
        } catch (error) {
            return await nothingDone(/invalid-credential|wrong-password/.test(error?.code || '') ? 'Mot de passe incorrect.' : friendlyAuthError(error));
        }
        if (activeUser !== user) return;
        stopSavesOf(trips);
        setSyncStatus('Suppression du compte…', 'loading');
        let hasStarted = false;
        try {
            // D'abord toutes ses fiches de membre, en un seul lot quand c'est possible : si les règles le refusent, rien n'est
            // encore effacé.
            await eraseDocs(trips.map(trip => tripMemberRef(trip.ownerUid, trip.tripId, user.uid)));
            hasStarted = true;
            const invites = await readOwnInvites(user);
            for (const trip of own) await eraseOwnTrip(user, trip.tripId, invites);
            await eraseDocs(invites.map(invite => firestoreSdk.doc(db, 'tripInvites', invite.id)));
            await authSdk.deleteUser(user);
        } catch (error) {
            console.error('Suppression du compte impossible :', error);
            if (activeUser === user) await handleUserState(user);
            if (!hasStarted) return await nothingDone('La suppression n’est pas possible pour le moment. Réessaie plus tard.');
            return await showMessageDialog({ title: 'Suppression pas terminée', message: 'Une partie est déjà effacée, mais ton compte existe encore. Recommence : ce qui reste sera effacé.' });
        }
        forgetTripsOnDevice(user, [...new Set([...tripCopiesOnDevice(user).map(copy => copy.suffix), ...trips.map(tripSuffix)])]);
        const owner = encodeURIComponent(user.uid);
        for (const key of Array.from({ length: localStorage.length }, (_, i) => localStorage.key(i))) {
            if (key?.startsWith('getready_') && key.split('_').includes(owner)) localStorage.removeItem(key);
        }
        const filesGone = await forgetJoinedFiles(user.uid, { wholeAccount: true });
        await showMessageDialog({ title: 'Compte supprimé', message: ['Ton compte et tes séjours sont effacés. Merci d’avoir utilisé GetReady.', filesGone ? '' : FILES_LEFT].filter(Boolean).join('\n') });
    } finally {
        if (button) button.disabled = false;
    }
}

// Marque d'archivage : une empreinte du compte, pas son identifiant. Dans un séjour partagé, chacun range pour soi.
const archiveKey = user => textFingerprint(user.uid);

// Page « Mes séjours » de js/app.js. Chaque action rend '' si c'est fait, sinon le message à montrer.
const OFFLINE_TRIP_ACTION = 'Il faut une connexion. Réessaie quand le réseau est revenu : rien n’a changé.';
// Un archivage fini pendant une relecture de la liste : cette lecture est déjà périmée, elle ne s'affiche pas.
let tripListChanges = 0;
window.getReadyTrips = {
    noteChange() { tripListChanges += 1; },
    archiveKey: () => (activeUser ? archiveKey(activeUser) : ''),

    async refresh() {
        const user = activeUser;
        if (!user || !firestoreSdk || navigator.onLine === false) return;
        const changesBefore = tripListChanges;
        const { trips, complete } = await loadMemberships(user);
        // Compte changé, lecture périmée ou ratée : la liste déjà affichée vaut mieux.
        if (activeUser !== user || tripListChanges !== changesBefore || (!complete && dashboardMembershipsComplete)) return;
        renderTripSelect(trips, activeOwnerUid, activeTripId);
        publishDashboardTrips(trips, activeOwnerUid, activeTripId, complete);
    },

    // Séjour qui n'est pas ouvert : relu puis réécrit en une seule opération, pour ne rien perdre de ce que d'autres écrivent.
    async setArchived(ownerUid, tripId, isArchived) {
        const user = activeUser;
        if (!user || !firestoreSdk || navigator.onLine === false) return OFFLINE_TRIP_ACTION;
        const ref = tripDocumentRef(ownerUid, tripId);
        tripListChanges += 1;
        try {
            const isDone = await firestoreSdk.runTransaction(db, async transaction => {
                const snapshot = await transaction.get(ref);
                const saved = snapshot.exists() ? snapshot.data() : null;
                if (!saved?.data) return false;
                const { archivedBy = {}, ...data } = saved.data;
                const marks = { ...archivedBy };
                if (isArchived) marks[archiveKey(user)] = true;
                else delete marks[archiveKey(user)];
                transaction.set(ref, {
                    ...saved,
                    data: Object.keys(marks).length ? { ...data, archivedBy: marks } : data,
                    updatedAt: firestoreSdk.serverTimestamp()
                });
                return true;
            });
            tripListChanges += 1;
            return isDone ? '' : 'Ce séjour n’existe plus. Rouvre cette page pour actualiser la liste.';
        } catch (error) {
            logSyncProblem('Archivage du séjour impossible :', error);
            return 'Impossible pour le moment. Rien n’a changé.';
        }
    },

    // opened : le séjour affiché, s'il s'agit de lui. Sinon il est relu en ligne. L'original n'est jamais écrit.
    async duplicate(ownerUid, tripId, build, opened) {
        const user = activeUser;
        if (!user || !firestoreSdk || navigator.onLine === false) return OFFLINE_TRIP_ACTION;
        let data = opened;
        try {
            if (!data) data = (await firestoreSdk.getDoc(tripDocumentRef(ownerUid, tripId))).data()?.data;
        } catch (error) { logSyncProblem('Lecture du séjour à copier impossible :', error); }
        if (!data) return 'Impossible de lire ce séjour. Réessaie dans un instant.';
        if (activeUser !== user) return 'Le compte a changé. Ferme cette fenêtre, puis recommence.';
        return writeNewTrip(user, build(data));
    }
};

async function loadMemberships(user) {
    const tripsByKey = new Map();
    let complete = true;
    try {
        const memberships = await firestoreSdk.getDocs(
            firestoreSdk.query(
                firestoreSdk.collectionGroup(db, 'members'),
                firestoreSdk.where('uid', '==', user.uid)
            )
        );
        memberships.forEach(member => {
            const data = member.data();
            if (!data.ownerUid) return;
            const segments = member.ref?.path?.split('/') || [];
            const tripId = segments.length >= 6 && segments[2] === 'trips' ? segments[3] : (data.tripId || LEGACY_TRIP_ID);
            const key = `${data.ownerUid}:${tripId}`;
            const role = roleOf(data, data.ownerUid === user.uid);
            rememberTripRole(user, { ownerUid: data.ownerUid, tripId }, role);
            tripsByKey.set(key, { ownerUid: data.ownerUid, tripId, role, title: data.tripTitle || (data.ownerUid === user.uid ? 'Mon séjour' : 'Séjour partagé') });
        });
    } catch (error) {
        complete = false;
        logSyncProblem('Lecture des séjours associés impossible :', error);
    }

    // Le document racine reste le séjour historique (legacy) du compte.
    const ownTripRef = firestoreSdk.doc(db, 'userTrips', user.uid);
    try {
        const ownTrip = await firestoreSdk.getDoc(ownTripRef);
        if (ownTrip.exists()) {
            const memberRef = firestoreSdk.doc(db, 'userTrips', user.uid, 'members', user.uid);
            const member = await firestoreSdk.getDoc(memberRef);
            if (!member.exists()) {
                await firestoreSdk.setDoc(memberRef, { uid: user.uid, ownerUid: user.uid, role: 'owner', email: user.email || '', joinedAt: firestoreSdk.serverTimestamp() });
            }
            tripsByKey.set(`${user.uid}:${LEGACY_TRIP_ID}`, { ownerUid: user.uid, tripId: LEGACY_TRIP_ID, title: ownTrip.data()?.data?.tripTitle || 'Mon séjour' });
        }
    } catch (error) {
        complete = false;
        logSyncProblem('Lecture du séjour propriétaire impossible :', error);
    }

    // Les séjours personnels récents vivent dans la sous-collection trips.
    try {
        const ownTrips = await firestoreSdk.getDocs(firestoreSdk.collection(db, 'userTrips', user.uid, 'trips'));
        ownTrips.forEach(doc => {
            const data = doc.data();
            tripsByKey.set(`${user.uid}:${doc.id}`, { ownerUid: user.uid, tripId: doc.id, title: data.tripTitle || data.data?.tripTitle || 'Nouveau séjour' });
        });
    } catch (error) {
        complete = false;
        logSyncProblem('Lecture des séjours personnels impossible :', error);
    }

    tripsByKey.set(`${user.uid}:${LEGACY_TRIP_ID}`, tripsByKey.get(`${user.uid}:${LEGACY_TRIP_ID}`) || { ownerUid: user.uid, tripId: LEGACY_TRIP_ID, title: 'Mon séjour', fallback: true });
    const trips = [];
    for (const trip of tripsByKey.values()) {
        const { ownerUid, tripId, title: fallbackTitle } = trip;
        const role = ownerUid === user.uid ? 'owner' : trip.role || rememberedTripRole(user, trip) || 'editor';
        try {
            const snapshot = await firestoreSdk.getDoc(tripDocumentRef(ownerUid, tripId));
            // Séjour à soi qui n'existe pas, ou plus : une fiche de membre oubliée ne doit pas le faire réapparaître.
            if (!snapshot.exists() && (trip.fallback || ownerUid === user.uid)) continue;
            const documentData = snapshot.exists() ? snapshot.data() || {} : {};
            const tripData = documentData.data || {};
            const title = documentData.tripTitle || tripData.tripTitle || fallbackTitle;
            // Lu sur le serveur : gardé sur l'appareil pour l'ouvrir sans réseau (en avion), sans lecture en plus.
            if (snapshot.exists() && snapshot.metadata?.fromCache !== true) tripsReadForDevice.set(`${ownerUid}:${tripId}`, { user, trip: { ownerUid, tripId }, data: documentData.data });
            trips.push({
                ownerUid,
                tripId,
                title,
                isOwner: ownerUid === user.uid,
                role,
                tripStart: tripData.tripStart || '',
                tripEnd: tripData.tripEnd || '',
                destination: Array.isArray(tripData.programme) ? (tripData.programme.find(item => item?.ville)?.ville || '') : '',
                // Page « Mes séjours » (js/app.js) : avancement, photo, et rangé ou non par cette personne.
                ...(window.summarizeTrip ? { summary: window.summarizeTrip(tripData), isArchived: tripData.archivedBy?.[archiveKey(user)] === true } : {})
            });
        } catch {
            complete = false;
            trips.push({ ownerUid, tripId, title: fallbackTitle, isOwner: ownerUid === user.uid, role, tripStart: '', tripEnd: '', destination: '' });
        }
    }
    // Serveur injoignable : les séjours gardés sur l'appareil restent proposés (hors ligne complet). La liste reste
    // « incomplète » et sera relue au retour du réseau.
    if (!complete) {
        const listed = new Set(trips.map(trip => `${trip.ownerUid}:${trip.tripId}`));
        tripsOnDevice(user).forEach(trip => { if (!listed.has(`${trip.ownerUid}:${trip.tripId}`)) trips.push(trip); });
    }
    return { trips, complete };
}

async function handleUserState(user) {
    const run = ++authRun;
    const userChanged = activeUser?.uid !== user?.uid;
    if (userChanged) {
        publishDashboardTrips([], null, null, false, false, true);
        invalidateActiveSyncContext();
        if (stopTripListener) stopTripListener();
        stopTripListener = null;
        activeOwnerUid = null;
        activeTripId = LEGACY_TRIP_ID;
        pendingCloudData = null;
    }
    activeUser = user;
    isDeviceOnly = false;
    try {
        if (user) localStorage.setItem(SIGNED_IN_KEY, user.uid);
        else localStorage.removeItem(SIGNED_IN_KEY);
    } catch { /* stockage refusé : pas d'ouverture sans connexion */ }
    renderAccount(user);
    window.dispatchEvent(new CustomEvent('getready:user', { detail: { displayName: user?.displayName || '', uid: user?.uid || '' } }));
    if (userChanged && user) setAuthGate('loading', user);
    if (!user) {
        invalidateActiveSyncContext();
        pendingCloudData = null;
        activeOwnerUid = null;
        activeTripId = LEGACY_TRIP_ID;
        if (stopTripListener) stopTripListener();
        stopTripListener = null;
        publishDashboardTrips([], null, null, true, true);
        document.getElementById('cloud-share-tools').hidden = true;
        setAuthGate('login');
        setStatus('Connecte-toi ou crée un compte pour ouvrir GetReady.');
        return;
    }

    setStatus('Recherche des séjours associés au compte…', 'loading');
    const invitedTrip = await redeemPendingInvite(user);
    if (run !== authRun) return;
    const membershipState = await loadMemberships(user);
    const { trips } = membershipState;
    if (run !== authRun) return;
    let storedTrip = null;
    try { storedTrip = parseTripSelection(localStorage.getItem(`getready_active_trip_${user.uid}`)); } catch {}
    const hasTrip = selection => selection && trips.some(trip => trip.ownerUid === selection.ownerUid && trip.tripId === selection.tripId);
    // Liste incomplète (hors connexion) : le dernier séjour ouvert n'y est peut-être pas, mais il est sur l'appareil. Avant,
    // l'appli ouvrait à sa place le séjour principal (E2).
    if (storedTrip && !membershipState.complete && !hasTrip(storedTrip)) {
        const title = readLocalTripData(makeTripKeyContext(user, storedTrip))?.tripTitle;
        if (title) trips.push({ ...storedTrip, title, isOwner: storedTrip.ownerUid === user.uid, tripStart: '', tripEnd: '', destination: '' });
    }
    const selectedTrip = invitedTrip || (hasTrip(storedTrip) ? storedTrip : null)
        || trips.find(trip => trip.ownerUid === user.uid && trip.tripId === LEGACY_TRIP_ID)
        || trips.find(trip => trip.ownerUid === user.uid)
        || trips[0]
        || { ownerUid: user.uid, tripId: LEGACY_TRIP_ID };
    activeOwnerUid = selectedTrip.ownerUid;
    activeTripId = selectedTrip.tripId || LEGACY_TRIP_ID;
    if (invitedTrip) forceCloudLoadForOwner = invitedTrip.ownerUid;
    localStorage.setItem(`getready_active_trip_${user.uid}`, tripSelectionValue(selectedTrip));
    renderTripSelect(trips, activeOwnerUid, activeTripId);
    publishDashboardTrips(trips, activeOwnerUid, activeTripId, membershipState.complete);
    startTripSync(user, activeOwnerUid, activeTripId);
    // Unlock editing only after an explicit account/trip context exists.
    setAuthGate('open');
    if (inviteNotice) {
        const notice = inviteNotice;
        inviteNotice = null;
        void showInviteNotice(notice, trips.length > 0);
    }
}

async function changeActiveTrip(event) {
    if (!activeUser) return;
    const user = activeUser;
    const selected = parseTripSelection(event.target.value);
    if (!selected || (selected.ownerUid === activeOwnerUid && selected.tripId === activeTripId)) return;
    // La carte touchée sur l'accueil disparaît : si le focus est perdu, il ira sur le titre une fois le séjour affiché.
    focusAfterTripScreen = Boolean(document.activeElement && document.activeElement !== document.body);
    // Ouvert sans réseau : seulement les séjours gardés sur l'appareil. Les modifications de chacun attendent le réseau.
    if (isDeviceOnly) {
        if (openFromDevice(selected)) return;
        renderTripSelect(tripsOnDevice(user), activeOwnerUid, activeTripId);
        await showMessageDialog({ title: 'Pas disponible sans réseau', message: 'Ce séjour n’est pas encore sur cet appareil. Il s’ouvrira quand le réseau sera revenu.' });
        return;
    }
    localStorage.setItem(`getready_active_trip_${user.uid}`, tripSelectionValue(selected));
    publishDashboardTrips(dashboardAccessibleTrips, selected.ownerUid, selected.tripId, dashboardMembershipsComplete);
    forceCloudLoadForOwner = null;
    await startTripSync(user, selected.ownerUid, selected.tripId);
}

async function createPersonalTrip() {
    if (!firestoreSdk) {
        await showMessageDialog({ title: 'Pas encore possible', message: 'Il faut une connexion pour créer un séjour. Réessaie quand le réseau est revenu.' });
        return;
    }
    // Le séjour ouvert peut être celui de quelqu'un d'autre, ou ne plus exister : le nouveau va toujours dans l'espace
    // de la personne connectée (T1).
    if (!activeUser) return;
    const user = activeUser;
    // Les trois écrans de js/app.js. Ils restent ouverts avec la saisie si la création échoue.
    if (window.openTripWizard) {
        window.openTripWizard({
            owner: user.uid,
            firstName: String(user.displayName || '').trim().split(/\s+/)[0] || '',
            create: draft => {
                if (activeUser !== user) return 'Le compte a changé. Ferme cette fenêtre, puis recommence.';
                if (navigator.onLine === false) return 'Il faut une connexion pour créer un séjour. Réessaie quand le réseau est revenu : ta saisie est gardée.';
                return writeNewTrip(user, draft);
            }
        });
        return;
    }
    const title = await askTextDialog({
        title: 'Nouveau séjour',
        label: 'Nom du séjour',
        placeholder: 'Ex. : Printemps au Japon',
        confirmLabel: 'Créer le séjour',
        maxLength: 80
    });
    // Pendant la question, on a pu se déconnecter ou changer de compte.
    if (!title || activeUser !== user) return;
    await writeNewTrip(user, { tripTitle: title });
}

// Toujours un nouvel identifiant, dans l'espace de la personne : aucun séjour existant ne peut être remplacé.
// Rend '' si le séjour existe en ligne, sinon le message à montrer.
async function writeNewTrip(user, draft) {
    const tripId = crypto.randomUUID();
    const title = draft.tripTitle;
    const trip = { ...(window.createEmptyTripData?.() || {}), ...draft };
    let isCreated = false;
    const ref = tripDocumentRef(user.uid, tripId);
    const button = document.getElementById('cloud-create-trip');
    if (button) button.disabled = true;
    try {
        const batch = firestoreSdk.writeBatch(db);
        batch.set(ref, {
            ownerUid: user.uid,
            tripId,
            tripTitle: title,
            data: trip,
            createdAt: firestoreSdk.serverTimestamp(),
            updatedAt: firestoreSdk.serverTimestamp()
        });
        batch.set(tripMemberRef(user.uid, tripId, user.uid), {
            uid: user.uid,
            ownerUid: user.uid,
            tripId,
            role: 'owner',
            email: user.email || '',
            joinedAt: firestoreSdk.serverTimestamp()
        });
        await batch.commit();
        isCreated = true;
        const membershipState = await loadMemberships(user);
        // Déconnexion ou autre compte pendant l'enregistrement : le séjour existe, il s'ouvrira à la prochaine connexion.
        localStorage.setItem(`getready_active_trip_${user.uid}`, tripSelectionValue({ ownerUid: user.uid, tripId }));
        if (activeUser !== user) return '';
        const trips = membershipState.trips;
        renderTripSelect(trips, user.uid, tripId);
        publishDashboardTrips(trips, user.uid, tripId, membershipState.complete);
        forceCloudLoadForOwner = null;
        await startTripSync(user, user.uid, tripId);
        setStatus(`Le séjour « ${title} » est prêt.`, 'success');
        return '';
    } catch (error) {
        if (activeUser !== user) return '';
        const message = error?.code === 'permission-denied'
            ? 'Tu n’as pas l’autorisation de créer un séjour avec ce compte.'
            : 'Impossible de créer ce séjour. Vérifie la connexion puis réessaie.';
        setStatus(message, 'error');
        console.error('Création du séjour impossible :', error);
        // Créé, mais pas ouvert : recommencer en ferait un deuxième.
        return isCreated ? '' : message;
    } finally {
        if (button) button.disabled = false;
    }
}

async function startTripSync(user, ownerUid, tripId = LEGACY_TRIP_ID) {
    invalidateActiveSyncContext();
    if (stopTripListener) stopTripListener();
    stopTripListener = null;
    activeOwnerUid = ownerUid;
    activeTripId = tripId;
    activeSyncContext = makeSyncContext(user, ownerUid, tripId);
    watchOwnRole(user, activeSyncContext);
    resetShareToolsForTrip(activeSyncContext.key);
    renderDeleteTripButton(dashboardAccessibleTrips, ownerUid, tripId);
    const context = activeSyncContext;
    syncReady = false;
    pendingCloudData = null;
    missingSharedTrip = null;
    clearSyncChoice();
    const shareTools = document.getElementById('cloud-share-tools');
    if (shareTools) shareTools.hidden = true;
    setSyncStatus('Vérification du séjour en ligne…', 'loading');
    missingFromCache = false;
    let firstSnapshot = true;
    // Le dernier instantané reçu disait « aucun document » (pour ne pas réafficher le même état).
    let lastSnapshotMissing = false;

    // Restore an interrupted local cloud save only for the exact same account
    // and trip. It remains a local candidate until the normal initial choice.
    // Copie locale reprise sans brouillon en attente : simple cache d'une version du serveur (D3).
    let restoredFromCache = false;
    const savedDraft = pendingCloudSaves.get(context.key) || readPendingSave(context);
    if (savedDraft) {
        // Copie rattachée au nouveau contexte. Elle n'est pas en cours d'envoi ici : un envoi lancé par
        // l'ancien contexte se termine sur l'ancien objet (sending: false).
        const resumedSave = { ...savedDraft, context, timer: null, sending: false };
        pendingCloudSaves.set(context.key, resumedSave);
        // Point de départ gardé avec la modification : sans lui, tout rechargement donnait un faux « Deux versions » (T37).
        // Modification refusée par le serveur avant le rechargement : le choix est proposé, sinon elle resterait bloquée.
        if (!lastKnownServerJson.has(context.key) && !resumedSave.refused && typeof resumedSave.baseJson === 'string' && !resumedSave.foreignContext) {
            lastKnownServerJson.set(context.key, resumedSave.baseJson);
        }
        // Réafficher le brouillon dès que l'écran ne le montre pas, par exemple après un passage par un
        // séjour encore vide : sinon la saisie suivante partirait des données affichées par erreur.
        if (appDataContextKey !== context.key || stableJson(window.appData) !== stableJson(resumedSave.data)) {
            // Une copie : l'écran ne doit jamais partager l'objet du brouillon en cours d'envoi.
            applyRemoteData(JSON.parse(JSON.stringify(resumedSave.data)), context);
        }
    } else {
        const localTripData = readLocalTripData(context);
        if (localTripData) {
            const isSynced = isLocalCopySynced(context, localTripData);
            applyRemoteData(localTripData, context);
            restoredFromCache = true;
            if (isSynced && !lastKnownServerJson.has(context.key)) lastKnownServerJson.set(context.key, stableJson(window.appData));
        } else if (appDataContextKey === null && !placeholderOnScreen && !localStorage.getItem('getready_local_data_context')) {
            // On the first authenticated session, existing local data is the
            // user's candidate for this trip. Later trip changes are never treated
            // as belonging to the newly selected trip automatically.
            appDataContextKey = context.key;
            appDataSyncContext = context;
        } else if (appDataContextKey !== context.key) {
            if (window.resetAppDataForSyncContext) window.resetAppDataForSyncContext();
            placeholderOnScreen = true;
            // L'écran vide affiché en attendant ce séjour n'appartient à aucun séjour : une saisie faite dessus
            // ne doit jamais remplacer le brouillon non envoyé du séjour précédent (D2).
            appDataContextKey = null;
            appDataSyncContext = null;
        }
    }
    setTripScreenState(appDataContextKey === null ? 'loading' : null);
    // Le séjour gardé sur l'appareil est déjà à l'écran : l'accueil montre ses chiffres pendant la vérification en ligne,
    // au lieu de « Chargement… » (plusieurs secondes sans réseau).
    if (savedDraft || restoredFromCache) setSyncStatus('Vérification du séjour en ligne…', 'checking');

    // Nombre d'instantanés reçus par cette écoute : la réponse d'une vérification auprès du serveur n'est utilisée
    // que si aucun instantané plus récent n'est arrivé entre-temps.
    let snapshotCount = 0;
    const handleTripSnapshot = snapshot => {
        if (!isCurrentSyncContext(context)) return;
        snapshotCount += 1;
        // Écho local d'une de nos écritures que le serveur n'a pas encore confirmée (hasPendingWrites) :
        // ce n'est ni une confirmation ni une nouveauté venue du serveur. Seule la réponse du serveur
        // confirme une écriture (C2). Les séjours s'enregistrent par transaction, sans écho ; les créations en ont un.
        if (snapshot.metadata?.hasPendingWrites) {
            if (firstSnapshot) setSyncStatus('Synchronisation des modifications…', 'saving');
            return;
        }
        if (!snapshot.metadata?.fromCache) context.unreachable = false;
        if (!snapshot.exists() && snapshot.metadata?.fromCache) {
            // Absence lue dans le cache de cet appareil : elle peut être ancienne, ou venir d'une coupure réseau.
            // On ne conclut rien sans le serveur, et l'envoi n'est pas proposé : il écraserait la version en
            // ligne au retour du réseau (contre-relecture, constat 5).
            missingFromCache = true;
            const uploadButton = document.getElementById('cloud-upload-local');
            if (uploadButton) uploadButton.hidden = true;
            void confirmMissingTripOnServer(snapshotCount);
            return;
        }
        missingFromCache = false;
        const uploadButton = document.getElementById('cloud-upload-local');
        if (uploadButton) uploadButton.hidden = false;
        if (!snapshot.exists()) {
            const wasOnline = lastKnownServerJson.has(context.key);
            lastKnownServerJson.delete(context.key);
            // Toujours aucun document (par exemple après le refus d'un premier envoi) : rien de nouveau, on
            // garde l'affichage, et donc un éventuel message d'erreur.
            if (lastSnapshotMissing && !firstSnapshot) return;
            lastSnapshotMissing = true;
            pendingCloudData = null;
            let isDataForTrip = appDataContextKey === context.key;
            if (ownerUid !== user.uid) {
                showMissingSharedTrip(context, isDataForTrip);
                if (firstSnapshot) forceCloudLoadForOwner = null;
                firstSnapshot = false;
                return;
            }
            // Compte sans séjour, après un autre compte sur le même appareil : l'écran vide est le sien, comme sur un
            // appareil neuf. Avant, il lisait « Ce séjour est vide… » et « Les données appartiennent à un autre séjour » (T102).
            if (!isDataForTrip && tripId === LEGACY_TRIP_ID && isUntouchedLocalTrip(window.appData)) {
                appDataContextKey = context.key;
                appDataSyncContext = context;
                placeholderOnScreen = false;
                isDataForTrip = true;
            }
            setTripScreenState(isDataForTrip ? null : 'empty');
            if (wasOnline && isDataForTrip) {
                showOwnTripGone();
                if (firstSnapshot) forceCloudLoadForOwner = null;
                firstSnapshot = false;
                return;
            }
            showSyncChoice(isDataForTrip
                ? 'Aucun séjour n’est encore sauvegardé ici. Tu peux envoyer celui de cet appareil.'
                : 'Ce séjour ne contient pas encore de données. Les données affichées appartiennent à un autre séjour.', false);
            setSyncStatus(isDataForTrip
                ? 'Compte prêt · séjour encore local.'
                : 'Séjour en attente de données locales.', 'pending');
            if (firstSnapshot) forceCloudLoadForOwner = null;
            firstSnapshot = false;
            return;
        }

        const remoteData = snapshot.data()?.data;
        if (!remoteData || typeof remoteData !== 'object') {
            setSyncStatus('Ce séjour ne peut pas être lu en ligne. Tes données restent sur cet appareil.', 'error');
            firstSnapshot = false;
            return;
        }

        lastSnapshotMissing = false;
        if (missingSharedTrip) {
            missingSharedTrip = null;
            publishDashboardTrips(dashboardAccessibleTrips, ownerUid, tripId, dashboardMembershipsComplete);
        }
        // Comparaisons sur le texte aux clés triées : Firestore renvoie les clés dans son propre ordre.
        const remoteJson = stableJson(remoteData);
        const localJson = stableJson(window.appData);
        const inFlight = cloudWritesInFlight.get(context.key);
        const isOwnWrite = inFlight?.json === remoteJson;
        // Notre propre enregistrement, vu avant sa réponse : adoptWrittenVersion s'occupe de la suite.
        if (isOwnWrite && !firstSnapshot) return;
        const knownServerJson = isOwnWrite ? inFlight.sourceJson : lastKnownServerJson.get(context.key);
        lastKnownServerJson.set(context.key, remoteJson);
        // Toujours relire pendingCloudSaves, la seule liste à jour : le brouillon repris au démarrage y est
        // déjà, et il en sort dès qu'il est réglé (M11).
        const currentLocalSave = pendingCloudSaves.get(context.key);
        const remoteChoice = remoteVersionChoices.get(context.key);
        if (remoteChoice && remoteJson === remoteChoice.discardedLocalJson && remoteJson !== remoteChoice.dataJson) {
            // Instantané du serveur portant le brouillon écarté (par exemple la confirmation tardive d'une
            // écriture partie avant le choix de la version distante ; les échos locaux sont ignorés plus haut) :
            // on réaffiche la version choisie et on la réécrit si besoin.
            if (stableJson(window.appData) !== remoteChoice.dataJson) applyRemoteData(remoteChoice.data, context);
            if (remoteChoice.needsPersistence) persistRemoteChoice(remoteChoice);
            firstSnapshot = false;
            return;
        }
        if (remoteChoice && remoteJson !== remoteChoice.dataJson && remoteJson !== remoteChoice.discardedLocalJson) {
            remoteVersionChoices.delete(context.key);
        }

        // Rien de nouveau à distance : le serveur a exactement la version que l'on savait déjà chez lui
        // (retour à la version connue après un refus, C2 ; confirmation de notre propre écriture alors qu'une
        // saisie plus récente attend, M11). La modification locale reste affichée et en attente. Toute autre
        // version distante reste un vrai conflit (branches plus bas).
        const localEditWaiting = !!currentLocalSave && remoteJson !== localJson;
        const nothingNewOnServer = knownServerJson !== undefined && remoteJson === knownServerJson;
        if (localEditWaiting && nothingNewOnServer && !firstSnapshot && syncReady) return;
        if (localEditWaiting && nothingNewOnServer && firstSnapshot && !currentLocalSave.foreignContext) {
            // Premier instantané après un retour sur ce séjour (changement de séjour, reconnexion) pendant
            // un envoi : le serveur n'a rien reçu d'autre que ce que l'on connaissait, et le brouillon a été
            // tapé sur ce séjour. La synchronisation reprend sans poser de question.
            firstSnapshot = false;
            syncReady = true;
            pendingCloudData = null;
            clearSyncChoice();
            if (currentLocalSave.refused) {
                setSyncStatus('Tes modifications ont été refusées en ligne. Elles sont gardées sur cet appareil.', 'error');
            } else {
                setSyncStatus('Synchronisation des modifications…', 'saving');
                schedulePendingSave(currentLocalSave);
            }
            if (shareTools) shareTools.hidden = ownerUid !== user.uid;
            if (ownerUid === user.uid) loadTripMembers(context);
            return;
        }
        // Le même choix est déjà affiché pour cette version : on ne touche pas à l'affichage (un message
        // d'erreur, par exemple après un envoi refusé, reste visible).
        if (!firstSnapshot && !syncReady && pendingCloudData && remoteJson !== localJson
            && stableJson(pendingCloudData.data) === remoteJson) {
            // Le choix n'est pas tranché : cette version ne devient pas « connue », sinon un aller-retour de
            // séjour réglerait le choix tout seul en faveur de cet appareil (D1).
            lastKnownServerJson.delete(context.key);
            return;
        }

        const forcedCloudLoad = firstSnapshot && forceCloudLoadForOwner === ownerUid && !currentLocalSave;
        if (forcedCloudLoad) {
            applyRemoteData(remoteData, context);
            syncReady = true;
            forceCloudLoadForOwner = null;
            clearSyncChoice();
            setSyncStatus('Séjour partagé chargé. Les modifications sont synchronisées.', 'success');
        } else if (firstSnapshot && appDataContextKey !== context.key && !currentLocalSave) {
            // Never compare or upload the previous trip's in-memory data as if
            // it belonged to the newly selected trip.
            applyRemoteData(remoteData, context);
            syncReady = true;
            clearSyncChoice();
            setSyncStatus('Séjour chargé. Tout est à jour.', 'success');
        } else if (firstSnapshot && restoredFromCache && !currentLocalSave && remoteJson !== localJson
            && knownServerJson !== undefined && localJson === knownServerJson) {
            // Rien n'attend sur cet appareil, et l'écran montre exactement la dernière version connue du serveur :
            // celle reçue est simplement plus récente (par exemple modifiée entre-temps par un autre membre). Elle
            // s'applique sans question (D3), aussi après un rechargement si la copie porte la bonne empreinte
            // (markLocalCopySynced). Sinon le choix reste proposé, par prudence : une copie locale écrite par l'ancienne
            // version du site peut contenir une saisie jamais envoyée (C2).
            applyRemoteData(remoteData, context);
            syncReady = true;
            clearSyncChoice();
            setSyncStatus('Séjour mis à jour avec la version en ligne.', 'success');
        } else if (currentLocalSave && remoteJson !== localJson) {
            // Changements des deux côtés : réunis s'ils ne touchent pas la même chose, sinon la personne choisit (C1).
            const merged = knownServerJson !== undefined && !currentLocalSave.foreignContext && !currentLocalSave.refused
                ? mergeTripVersions(JSON.parse(knownServerJson), currentLocalSave.data, remoteData)
                : null;
            if (merged) {
                const isAlreadyOnline = stableJson(merged) === remoteJson;
                if (isAlreadyOnline) clearPendingSave(currentLocalSave);
                else replacePendingSave(currentLocalSave, merged, context);
                applyRemoteData(JSON.parse(JSON.stringify(merged)), context);
                syncReady = true;
                pendingCloudData = null;
                clearSyncChoice();
                setSyncStatus(isAlreadyOnline ? 'Séjour à jour.' : 'Synchronisation des modifications…', isAlreadyOnline ? 'success' : 'saving');
            } else {
                showVersionConflict(context, remoteData);
            }
        } else if (syncReady && remoteJson !== localJson) {
            applyRemoteData(remoteData, context);
            setSyncStatus('Séjour synchronisé · les changements des autres membres sont à jour.', 'success');
        } else if (remoteJson === localJson) {
            syncReady = true;
            pendingCloudData = null;
            if (currentLocalSave && !remoteChoice) clearPendingSave(currentLocalSave);
            clearSyncChoice();
            setSyncStatus('Séjour à jour.', 'success');
        } else if (!currentLocalSave && isUntouchedLocalTrip(window.appData)) {
            // Rien à perdre sur cet appareil : le séjour en ligne s'ouvre sans question. Avant, l'accueil montrait un
            // séjour vide, et le bouton mis en avant aurait remplacé le vrai séjour par ce vide (T39).
            applyRemoteData(remoteData, context);
            syncReady = true;
            pendingCloudData = null;
            clearSyncChoice();
            setSyncStatus('Séjour chargé. Tout est à jour.', 'success');
        } else {
            lastKnownServerJson.delete(context.key);
            syncReady = false;
            pendingCloudData = { context, data: remoteData };
            showSyncChoice('Ce séjour existe déjà en ligne, et cet appareil contient autre chose. La version que tu ne choisis pas sera remplacée.', true);
            setSyncStatus('Choisis la version à conserver.', 'pending');
        }
        if (shareTools) shareTools.hidden = !(syncReady && ownerUid === user.uid);
        if (syncReady && ownerUid === user.uid) loadTripMembers(context);
        const latestLocalSave = pendingCloudSaves.get(context.key);
        if (syncReady && !forcedCloudLoad && latestLocalSave) {
            schedulePendingSave(latestLocalSave);
        }
        if (syncReady) markLocalCopySynced(context);
        firstSnapshot = false;
    };

    const confirmMissingTripOnServer = async checkedCount => {
        let serverSnapshot;
        try {
            serverSnapshot = await firestoreSdk.getDocFromServer(context.tripRef);
        } catch (error) {
            if (!isCurrentSyncContext(context) || snapshotCount !== checkedCount) return;
            // Serveur injoignable : on attend le retour de la connexion (retryPendingSaveOnReconnect).
            if (appDataContextKey === null) setTripScreenState('offline');
            showSyncChoice('Hors connexion : impossible de vérifier ce séjour en ligne. Tes données restent sur cet appareil.', false);
            context.unreachable = true;
            setSyncStatus(pendingCloudSaves.has(context.key) ? OFFLINE_SAVE_MESSAGE : 'Hors connexion · séjour affiché depuis cet appareil.', 'offline');
            console.warn('Vérification du séjour auprès de Firebase impossible :', error);
            return;
        }
        if (!isCurrentSyncContext(context) || snapshotCount !== checkedCount) return;
        // Absence confirmée par le serveur : traitée comme un instantané du serveur. Un document présent est livré
        // par l'écoute elle-même, juste avant cette réponse.
        if (!serverSnapshot.exists()) handleTripSnapshot(serverSnapshot);
    };

    stopTripListener = firestoreSdk.onSnapshot(context.tripRef, handleTripSnapshot, error => {
        if (!isCurrentSyncContext(context)) return;
        syncReady = false;
        if (appDataContextKey === null) setTripScreenState('error');
        const permissionDenied = error?.code === 'permission-denied';
        setSyncStatus(permissionDenied
            ? 'Tu n’as pas accès à ce séjour. Demande à la personne qui l’organise de t’inviter à nouveau.'
            : 'Impossible de lire ce séjour en ligne. Vérifie ta connexion, puis réessaie.', 'error');
        console.error('Erreur Firestore GetReady :', error);
    });
}

// Le serveur confirme que le séjour partagé ouvert n'existe plus. On ne propose jamais de le recréer chez la personne qui
// l'organisait (T35) : l'accueil propose d'en créer un à soi ou d'en ouvrir un autre (T1). Une vraie copie gardée sur cet
// appareil reste affichée, et les saisies y sont gardées sans partir en ligne.
function showMissingSharedTrip(context, isDataForTrip) {
    syncReady = false;
    missingSharedTrip = { ownerUid: context.ownerUid, tripId: context.tripId };
    const hasLocalCopy = isDataForTrip && !isUntouchedLocalTrip(window.appData);
    if (hasLocalCopy) {
        // Cette copie est peut-être la dernière : sans empreinte, une déconnexion ne l'effacera pas (T102).
        try {
            localStorage.setItem(localTripDataStorageKey(context), JSON.stringify(window.appData));
            localStorage.removeItem(syncedCopyStorageKey(context));
        } catch (error) {
            console.warn('Impossible de conserver une copie locale associée au séjour :', error);
        }
    }
    setTripScreenState(hasLocalCopy ? null : 'gone');
    const uploadButton = document.getElementById('cloud-upload-local');
    if (uploadButton) uploadButton.hidden = true;
    const shareTools = document.getElementById('cloud-share-tools');
    if (shareTools) shareTools.hidden = true;
    showSyncChoice(hasLocalCopy
        ? 'Ce séjour partagé n’existe plus en ligne. La copie de cet appareil est gardée, mais elle n’est plus partagée.'
        : 'Ce séjour partagé n’existe plus en ligne. Ouvre un autre séjour, ou crée le tien.', false);
    publishDashboardTrips(dashboardAccessibleTrips, context.ownerUid, context.tripId, dashboardMembershipsComplete);
    setSyncStatus('Ce séjour partagé n’existe plus.', 'error');
}

// Pages qui montrent les données du séjour (Réglages reste utilisable) et boutons qui ajoutent au séjour.
const TRIP_PAGE_IDS = ['page-accueil', 'page-programme', 'page-checklist', 'page-budget', 'page-infos'];
const TRIP_SCREEN_LABELS = {
    loading: 'Chargement du séjour…',
    empty: 'Ce séjour est vide. Tu peux l’initialiser depuis Réglages ou choisir un autre séjour.',
    gone: 'Ce séjour partagé n’existe plus.',
    offline: 'Hors connexion : ce séjour n’est pas encore sur cet appareil.',
    error: 'Impossible de charger ce séjour pour l’instant.'
};

// Écran d'attente (D2) : pendant le chargement d'un séjour dont l'appareil n'a aucune copie, l'écran vide n'appartient
// à aucun séjour. Il est atténué, annoncé comme occupé et rendu inerte : aucune saisie ne peut s'y perdre.
function setTripScreenState(state) {
    const waiting = state !== null;
    let focusInTripPage = false;
    for (const id of TRIP_PAGE_IDS) {
        const page = document.getElementById(id);
        if (!page) continue;
        // inert retire le focus de la page : on le rendra à la fin de l'attente (T18).
        if (document.activeElement && page.contains?.(document.activeElement)) focusInTripPage = true;
        // Séjour partagé disparu : l'accueil reste utilisable, il porte les boutons pour en créer ou en ouvrir un autre.
        page.inert = waiting && !(state === 'gone' && id === 'page-accueil');
    }
    if (waiting && focusInTripPage) focusAfterTripScreen = true;
    if (!waiting && focusAfterTripScreen) {
        focusAfterTripScreen = false;
        // Attente très courte : l'ancien élément a encore le focus, mais il montrait le séjour d'avant.
        if (focusInTripPage || !document.activeElement || document.activeElement === document.body) focusHeading(document.querySelector('.page.active h1'));
    }
    (document.querySelectorAll?.('.app-topbar-add, .app-topbar-edit') || []).forEach(button => { button.inert = waiting; });
    const main = document.getElementById('main-content');
    if (!main) return;
    main.classList?.toggle('is-trip-waiting', waiting);
    if (waiting) {
        main.setAttribute?.('aria-busy', state === 'loading' ? 'true' : 'false');
        main.dataset.tripScreen = TRIP_SCREEN_LABELS[state];
    } else {
        main.removeAttribute?.('aria-busy');
        delete main.dataset.tripScreen;
    }
}

function applyRemoteData(data, context = activeSyncContext) {
    if (context && !isCurrentSyncContext(context)) return false;
    applyingCloudData = true;
    try {
        window.appData = data;
        if (window.ensureDataShape) window.ensureDataShape();
        if (window.migrateLegacyProgramme) window.migrateLegacyProgramme();
        if (window.refreshAllUI) window.refreshAllUI();
        renderReadLink();
        localStorage.setItem('voyage_data', JSON.stringify(window.appData));
        localStorage.setItem('voyage_japon_data', JSON.stringify(window.appData));
        if (context) {
            appDataContextKey = context.key;
            appDataSyncContext = context;
            const serialized = JSON.stringify(window.appData);
            localStorage.setItem(localTripDataStorageKey(context), serialized);
            localStorage.setItem('getready_local_data_context', context.key);
            updateTripSelectTitle(context, window.appData?.tripTitle);
            placeholderOnScreen = false;
            setTripScreenState(null);
        }
    } finally {
        applyingCloudData = false;
    }
    return true;
}

// Garde sur cet appareil la version qui va être remplacée (E7) : Réglages, « Copie de secours », « Revenir à cette version ».
// Plus de place : la personne décide en le sachant. Renvoie 'kept', 'lost' (accepté) ou null (on ne remplace rien).
async function keepVersionBeforeReplacing(context, data) {
    if (isUntouchedLocalTrip(data)) return 'lost';
    if (!window.keepReplacedTrip) return 'lost';
    if (window.keepReplacedTrip(tripSelectionValue(context), JSON.parse(JSON.stringify(data)))) return 'kept';
    const goOn = await askConfirmDialog({
        title: 'Continuer sans copie ?',
        message: 'Il n’y a plus assez de place sur cet appareil pour garder une copie de l’autre version : elle sera perdue.',
        confirmLabel: 'Continuer sans copie',
        danger: true
    });
    return goOn ? 'lost' : null;
}

async function uploadLocalData() {
    const context = activeSyncContext;
    if (!context || !isCurrentSyncContext(context) || missingSharedTrip) return;
    if (missingFromCache) {
        // Le serveur n'a pas pu être consulté : un envoi maintenant pourrait écraser la version en ligne.
        setSyncStatus('Hors connexion : impossible de vérifier ce séjour en ligne. Rien n’est envoyé pour l’instant.', 'pending');
        return;
    }
    if (appDataContextKey !== context.key) {
        const screenKey = appDataContextKey;
        const copy = !pendingCloudData && await askConfirmDialog({
            title: 'Initialiser ce séjour avec ces données ?',
            message: 'Les données affichées viennent d’un autre séjour. Elles seront copiées dans le séjour sélectionné ; l’autre séjour ne change pas.',
            confirmLabel: 'Copier les données'
        });
        // Pendant la question, l'écran ou le séjour ont pu changer (données du séjour arrivées, autre séjour ouvert) :
        // on ne copie que ce qui a été vu.
        if (!copy || !isCurrentSyncContext(context) || pendingCloudData || appDataContextKey !== screenKey) {
            return setStatus('Aucune donnée n’a été transférée vers ce séjour.', 'ready');
        }
    }
    const remoteAtClick = pendingCloudData;
    let replacedVersion = 'lost';
    if (remoteAtClick) {
        const replace = await askConfirmDialog({
            title: 'Remplacer la version en ligne ?',
            message: 'La version enregistrée en ligne sera remplacée par celle de cet appareil, sur tous les appareils et pour toutes les personnes du séjour.'
                + (window.keepReplacedTrip ? '\nUne copie en sera gardée ici, dans « Copie de secours ».' : ''),
            confirmLabel: 'Remplacer',
            danger: true
        });
        if (!replace || !isCurrentSyncContext(context)) return;
        if (pendingCloudData === remoteAtClick) replacedVersion = await keepVersionBeforeReplacing(context, remoteAtClick.data);
        if (!replacedVersion || !isCurrentSyncContext(context)) return;
        // Une autre version est arrivée pendant la question (ou le choix a été réglé) : on ne remplace jamais une
        // version que la personne n'a pas vue.
        if (pendingCloudData !== remoteAtClick) {
            setSyncStatus('Une nouvelle version est arrivée pendant ta réponse : regarde-la avant de choisir.', 'pending');
            return;
        }
    }
    if (missingFromCache) {
        setSyncStatus('Hors connexion : impossible de vérifier ce séjour en ligne. Rien n’est envoyé pour l’instant.', 'pending');
        return;
    }
    const button = document.getElementById('cloud-upload-local');
    if (button) button.disabled = true;
    setSyncStatus('Enregistrement du séjour en ligne…', 'saving');
    let sentJson = null;
    try {
        const data = JSON.parse(JSON.stringify(window.appData));
        sentJson = stableJson(data);
        // On ne remplace que la version que la personne a vue (ou l'absence de séjour en ligne).
        const expected = remoteAtClick ? [stableJson(remoteAtClick.data), null] : [null, lastKnownServerJson.get(context.key)];
        const written = await enqueueCloudWrite(context, data, () => isCurrentSyncContext(context), { expected });
        if (!written) return;
        if (!isCurrentSyncContext(context)) return;
        if (written.conflict) {
            showVersionConflict(context, written.conflict);
            setSyncStatus('Une nouvelle version est arrivée pendant ta réponse : regarde-la avant de choisir.', 'pending');
            return;
        }
        // Une autre version est arrivée pendant l'envoi (vrai conflit affiché par l'écoute) : on ne la masque
        // pas, le choix reste proposé et rien n'est réglé.
        if (pendingCloudData && stableJson(pendingCloudData.data) !== sentJson
            && (!remoteAtClick || stableJson(pendingCloudData.data) !== stableJson(remoteAtClick.data))) {
            setSyncStatus('Séjour envoyé, mais une autre version est arrivée entre-temps. Choisis laquelle conserver.', 'pending');
            return;
        }
        // Le serveur a la version envoyée : la synchronisation reprend. Seul le brouillon réellement envoyé est
        // réglé ; une saisie faite pendant l'envoi reste en attente et part juste après.
        pendingCloudData = null;
        syncReady = true;
        appDataContextKey = context.key;
        appDataSyncContext = context;
        placeholderOnScreen = false;
        setTripScreenState(null);
        const queued = pendingCloudSaves.get(context.key);
        if (queued && stableJson(queued.data) === sentJson) clearPendingSave(queued);
        markLocalCopySynced(context);
        clearSyncChoice();
        const shareTools = document.getElementById('cloud-share-tools');
        if (shareTools) shareTools.hidden = context.userUid !== context.ownerUid;
        setSyncStatus(replacedVersion === 'kept'
            ? 'Séjour sauvegardé. L’autre version est gardée dans « Copie de secours ».'
            : 'Séjour sauvegardé. La synchronisation est active.', 'success');
        const newerSave = pendingCloudSaves.get(context.key);
        if (newerSave) schedulePendingSave(newerSave);
        if (context.userUid === context.ownerUid) {
            // La fiche owner n'est créée que si elle manque : les règles refusent de la réécrire, ce qui
            // affichait un faux « Firebase refuse l'accès » alors que le séjour était enregistré (M13).
            // Le séjour est déjà enregistré : un échec ici ne remet pas en cause la synchronisation.
            try {
                const memberRef = tripMemberRef(context.ownerUid, context.tripId, context.userUid);
                const member = await firestoreSdk.getDoc(memberRef);
                if (!member.exists()) {
                    await firestoreSdk.setDoc(memberRef, { uid: context.userUid, ownerUid: context.ownerUid, tripId: context.tripId, role: 'owner', email: activeUser?.email || '', joinedAt: firestoreSdk.serverTimestamp() });
                }
            } catch (memberError) {
                console.error('Création de la fiche owner impossible :', memberError);
            }
            if (isCurrentSyncContext(context)) loadTripMembers(context);
        }
        // Premier envoi : « Mes séjours » doit le montrer tout de suite, sans reconnexion (T101).
        const isListed = dashboardAccessibleTrips.some(trip => trip.ownerUid === context.ownerUid && (trip.tripId || LEGACY_TRIP_ID) === context.tripId);
        if (!isListed && isCurrentSyncContext(context)) {
            const { trips, complete } = await loadMemberships(activeUser);
            if (!isCurrentSyncContext(context)) return;
            renderTripSelect(trips, context.ownerUid, context.tripId);
            publishDashboardTrips(trips, context.ownerUid, context.tripId, complete);
        }
    } catch (error) {
        // Refus définitif : la version envoyée ne repartira pas toute seule (même après un aller-retour, D1).
        const queued = pendingCloudSaves.get(context.key);
        if (PERMANENT_WRITE_ERRORS.has(error?.code) && queued && sentJson && stableJson(queued.data) === sentJson) queued.refused = true;
        console.error('Erreur de sauvegarde Firebase :', error);
        if (!isCurrentSyncContext(context)) return;
        setSyncStatus(error?.onlineLimit ? error.onlineLimit : error?.code === 'permission-denied'
            ? 'Tes modifications ont été refusées en ligne. Elles sont gardées sur cet appareil.'
            : 'La sauvegarde a échoué. Vérifie ta connexion et réessaie.', 'error');
    } finally {
        if (button) button.disabled = false;
    }
}

function loadRemoteData({ withoutCopy = false } = {}) {
    const pending = pendingCloudData;
    if (!pending || !isCurrentSyncContext(pending.context)) return;
    const context = pending.context;
    // La version de cet appareil va quitter l'écran : on en garde une copie (E7).
    let isKept = false;
    if (!withoutCopy && window.keepReplacedTrip && appDataContextKey === context.key && !isUntouchedLocalTrip(window.appData)) {
        isKept = window.keepReplacedTrip(tripSelectionValue(context), JSON.parse(JSON.stringify(window.appData)));
        if (!isKept) {
            void keepVersionBeforeReplacing(context, window.appData).then(answer => {
                if (answer && pendingCloudData === pending) loadRemoteData({ withoutCopy: true });
            });
            return;
        }
    }
    const localSave = pendingCloudSaves.get(context.key);
    const previousChoice = remoteVersionChoices.get(context.key);
    const selectedData = JSON.parse(JSON.stringify(pending.data));
    if (localSave?.timer) {
        clearTimeout(localSave.timer);
        localSave.timer = null;
    }
    if (localSave && pendingCloudSaves.get(context.key)?.mutationId === localSave.mutationId) {
        pendingCloudSaves.delete(context.key);
        markPendingSaveSuperseded(localSave);
    }

    const choice = {
        context,
        token: `${context.generation}-${Date.now()}-${++saveMutationSequence}`,
        data: selectedData,
        dataJson: stableJson(selectedData),
        discardedLocalJson: localSave?.data ? stableJson(localSave.data) : previousChoice?.discardedLocalJson || null,
        needsPersistence: cloudWriteChains.has(`${context.ownerUid}:${context.tripId}`) || !!previousChoice?.needsPersistence,
        writePending: false
    };
    remoteVersionChoices.set(context.key, choice);
    // Sans écriture locale en vol, le serveur a la version choisie : elle redevient la version connue.
    if (!choice.needsPersistence) lastKnownServerJson.set(context.key, choice.dataJson);
    // Une copie : l'objet réécrit par persistRemoteChoice ne doit pas être modifié par les saisies suivantes.
    if (!applyRemoteData(JSON.parse(JSON.stringify(selectedData)), context)) return;
    pendingCloudData = null;
    syncReady = true;
    clearSyncChoice();
    const shareTools = document.getElementById('cloud-share-tools');
    if (shareTools) shareTools.hidden = context.userUid !== context.ownerUid;
    setSyncStatus(choice.needsPersistence
        ? 'Version en ligne chargée. Confirmation en cours…'
        : isKept ? 'Version en ligne chargée. L’autre version est gardée dans « Copie de secours ».'
            : 'Version en ligne chargée sur cet appareil.', choice.needsPersistence ? 'pending' : 'success');
    if (choice.needsPersistence) persistRemoteChoice(choice);
    else markLocalCopySynced(context);
    if (context.userUid === context.ownerUid) loadTripMembers(context); // T104
}

async function createInvite() {
    const emailInput = document.getElementById('cloud-invite-email');
    const email = emailInput?.value.trim().toLowerCase();
    if (!emailInput?.checkValidity() || !email) return setInviteStatus('Saisis une adresse e-mail valide pour l’invitation.', 'error', true);
    if (email === activeUser?.email?.toLowerCase()) return setInviteStatus('Tu es déjà membre de ton séjour.', 'error', true);
    const button = document.getElementById('cloud-create-invite');
    const context = activeSyncContext;
    const tripKey = context?.key;
    setInviteStatus('');
    if (button) button.disabled = true;
    try {
        // Personne déjà membre : pas de lien inutile (T106). Liste illisible : on ne bloque pas l'invitation.
        const members = await readTripMembers(context).catch(() => []);
        if (activeSyncContext?.key !== tripKey) return;
        if (members.some(member => member.email.toLowerCase() === email)) {
            setInviteStatus(`${email} a déjà accès à ce séjour.`, 'error', true);
            return;
        }
        const token = crypto.randomUUID();
        const inviteRef = firestoreSdk.doc(db, 'tripInvites', token);
        const isViewer = document.getElementById('cloud-invite-role-viewer')?.checked === true;
        await firestoreSdk.setDoc(inviteRef, {
            ownerUid: activeOwnerUid,
            tripId: activeTripId,
            createdBy: activeUser.uid,
            inviteeEmail: email,
            tripTitle: window.appData?.tripTitle || 'Séjour GetReady',
            ...(isViewer ? { role: 'viewer' } : {}),
            createdAt: firestoreSdk.serverTimestamp(),
            expiresAt: firestoreSdk.Timestamp.fromDate(new Date(Date.now() + 7 * 24 * 60 * 60 * 1000))
        });
        // Autre séjour ouvert pendant l'enregistrement : on n'affiche pas ce lien sous le mauvais séjour.
        if (activeSyncContext?.key !== tripKey) return;
        const inviteUrl = new URL(window.location.href);
        inviteUrl.searchParams.set('invite', token);
        const input = document.getElementById('cloud-invite-link');
        const result = document.getElementById('cloud-invite-result');
        input.value = inviteUrl.toString();
        result.hidden = false;
        setInviteStatus(`Invitation ${isViewer ? 'en lecture seule ' : ''}créée pour ${email}. Envoie le lien en privé.`, 'success');
        moveFocusFrom(button, document.getElementById('cloud-copy-invite'));
    } catch (error) {
        if (activeSyncContext?.key === tripKey) setInviteStatus(error?.code === 'permission-denied'
            ? 'Tu n’as pas l’autorisation d’inviter quelqu’un à ce séjour.'
            : 'Impossible de créer le lien. Vérifie ta connexion, puis réessaie.', 'error');
        console.error('Création de lien impossible :', error);
    } finally {
        if (button) {
            button.disabled = false;
            moveFocusFrom(button, button);
        }
    }
}

async function copyInviteLink() {
    const input = document.getElementById('cloud-invite-link');
    if (!input?.value) return;
    try {
        await navigator.clipboard.writeText(input.value);
        setInviteStatus('Lien copié. Tu peux l’envoyer à la personne invitée.', 'success');
        const button = document.getElementById('cloud-copy-invite');
        if (button) {
            button.textContent = 'Copié';
            setTimeout(() => { button.textContent = 'Copier le lien'; }, 2500);
        }
    } catch {
        input.focus();
        input.select();
        setInviteStatus('Lien sélectionné : copie-le puis envoie-le en privé.', 'ready');
    }
}

window.saveToCloud = function (data) {
    if (applyingCloudData) return;
    const activeContext = activeSyncContext;
    const context = activeContext && isCurrentSyncContext(activeContext) && appDataContextKey === activeContext.key
        ? activeContext
        : appDataSyncContext;
    if (!context) return;
    if (tripRole(context.ownerUid, context.tripId) === 'viewer') return;

    let safeData;
    try {
        // Capture an independent snapshot at edit time, before the debounce.
        safeData = JSON.parse(JSON.stringify(data));
    } catch (error) {
        setSyncStatus('Tes données sont gardées sur cet appareil, mais pas encore enregistrées en ligne.', 'error');
        console.error('Préparation de la sauvegarde Firebase impossible :', error);
        return;
    }
    updateTripSelectTitle(context, safeData.tripTitle);

    const save = {
        context,
        mutationId: `${context.generation}-${Date.now()}-${++saveMutationSequence}`,
        data: safeData,
        queuedAt: new Date().toISOString(),
        timer: null,
        sending: false,
        // Saisie rattachée au séjour précédent pendant le chargement d'un autre séjour (l'écran ne montrait
        // pas ce séjour-là) : elle ne repartira jamais sans le choix de l'utilisateur.
        foreignContext: context !== activeContext || !!pendingCloudSaves.get(context.key)?.foreignContext
    };
    const previous = pendingCloudSaves.get(context.key);
    if (previous?.timer) clearTimeout(previous.timer);
    remoteVersionChoices.delete(context.key);
    pendingCloudSaves.set(context.key, save);
    persistPendingSave(save);
    try {
        localStorage.setItem(localTripDataStorageKey(context), JSON.stringify(safeData));
        localStorage.setItem('getready_local_data_context', context.key);
    } catch (error) {
        console.warn('Impossible de conserver une copie locale associée au séjour :', error);
    }
    if (isCurrentSyncContext(context) && syncReady) schedulePendingSave(save);
    // Ouvert sans réseau : on dit tout de suite que cette modification attend.
    else if (isDeviceOnly || (context === activeContext && context.unreachable)) setSyncStatus(OFFLINE_SAVE_MESSAGE, 'offline');
};

// Firebase ne répond pas (panne, réseau très lent, appli ouverte hors connexion) : le dernier séjour ouvert s'affiche avec
// les données de l'appareil (E2). Les modifications sont gardées avec leur point de départ et partiront à la connexion.
// selection : un autre séjour gardé sur l'appareil, choisi sans réseau. Sans lui : le dernier séjour ouvert.
function openFromDevice(selection = null) {
    const [userUid, savedOwnerUid, savedTripId = LEGACY_TRIP_ID] = (localStorage.getItem('getready_local_data_context') || '').split(':');
    const ownerUid = selection ? selection.ownerUid : savedOwnerUid;
    const tripId = selection ? selection.tripId || LEGACY_TRIP_ID : savedTripId;
    if (!ownerUid || isInviteLink() || localStorage.getItem(SIGNED_IN_KEY) !== userUid || (activeUser && activeUser.uid !== userUid)) return false;
    const user = activeUser || { uid: userUid, email: '' };
    const keys = makeTripKeyContext(user, { ownerUid, tripId });
    const draft = readPendingSave(keys);
    const data = draft?.data || readLocalTripData(keys);
    if (!data) return false;

    activeUser = user;
    activeOwnerUid = ownerUid;
    activeTripId = tripId;
    activeSyncContext = makeSyncContext(user, ownerUid, tripId);
    const context = activeSyncContext;
    const isSynced = !draft && isLocalCopySynced(context, data);
    if (draft) {
        pendingCloudSaves.set(context.key, { ...draft, context });
        if (typeof draft.baseJson === 'string' && !draft.refused) lastKnownServerJson.set(context.key, draft.baseJson);
    }
    applyRemoteData(JSON.parse(JSON.stringify(data)), context);
    if (isSynced) lastKnownServerJson.set(context.key, stableJson(window.appData));
    isDeviceOnly = true;
    syncReady = false;
    if (selection) {
        try {
            localStorage.setItem('getready_local_data_context', context.key);
            localStorage.setItem(`getready_active_trip_${user.uid}`, tripSelectionValue({ ownerUid, tripId }));
        } catch { /* simple repère pour la prochaine ouverture */ }
    }
    const shown = { ownerUid, tripId, title: window.appData?.tripTitle || 'Mon séjour', isOwner: ownerUid === userUid, tripStart: window.appData?.tripStart || '', tripEnd: window.appData?.tripEnd || '', destination: '' };
    const onDevice = tripsOnDevice(user).filter(trip => trip.ownerUid !== ownerUid || trip.tripId !== tripId);
    const trips = [shown, ...onDevice];
    renderAccount(user);
    renderTripSelect(trips, ownerUid, tripId);
    publishDashboardTrips(trips, ownerUid, tripId, true);
    clearSyncChoice();
    const shareTools = document.getElementById('cloud-share-tools');
    if (shareTools) shareTools.hidden = true;
    setAuthGate('open');
    setSyncStatus(draft ? OFFLINE_SAVE_MESSAGE : 'Hors connexion : tu vois la dernière version gardée sur cet appareil.', 'offline');
    return true;
}

function loadFirebaseSdk() {
    return Promise.all([
        import(`${FIREBASE_BASE}/firebase-app.js`),
        import(`${FIREBASE_BASE}/firebase-auth.js`)
    ]);
}

// Vitesse sur téléphone (21/12/2026) : Firestore (environ 110 Ko compressés) n'est plus chargé avec la page de connexion,
// seulement quand il sert : une personne connectée, un lien de lecture, ou dès qu'on touche au formulaire de connexion
// (préchargement, pour ne pas attendre après « Se connecter »).
let firebaseApp = null;
let firestoreLoading = null;
function loadFirestoreSdk() {
    return import(`${FIREBASE_BASE}/firebase-firestore.js`);
}
function ensureFirestore() {
    if (firestoreSdk && db) return Promise.resolve();
    firestoreLoading ??= loadFirestoreSdk().then(loaded => {
        firestoreSdk = loaded;
        db = firestoreSdk.getFirestore(firebaseApp);
    }).catch(error => {
        firestoreLoading = null;
        throw error;
    });
    return firestoreLoading;
}
function preloadFirestore() {
    if (firebaseApp) ensureFirestore().catch(() => { /* réessayé à la connexion */ });
}
let authStateOrder = Promise.resolve();
// Les changements de compte sont traités dans l'ordre où Firebase les annonce, une fois Firestore prêt s'il faut.
function onAuthUser(user) {
    authStateOrder = authStateOrder
        .then(() => (user ? ensureFirestore() : null))
        .then(() => { void handleUserState(user); }, error => {
            if (isDeviceOnly || openFromDevice()) {
                logSyncProblem('Service injoignable, appli ouverte avec les données de l’appareil :', Object.assign(error, { code: error?.code || 'unavailable' }));
                clearTimeout(retryFirebaseTimer);
                retryFirebaseTimer = setTimeout(() => { if (auth?.currentUser?.uid === user.uid) onAuthUser(user); }, RETRY_FIREBASE_MS);
                return;
            }
            setAuthGate('login');
            setSyncStatus('Connexion impossible pour le moment. Vérifie ta connexion Internet, puis recharge la page.', 'error');
            console.error('Chargement de Firestore impossible :', error);
        });
}

async function initializeFirebase() {
    createAccountPanel();
    clearTimeout(retryFirebaseTimer);
    if (!isDeviceOnly) openFromDeviceTimer = setTimeout(() => { openFromDevice(); }, OPEN_FROM_DEVICE_AFTER_MS);
    try {
        const [appSdk, loadedAuthSdk] = await loadFirebaseSdk();
        authSdk = loadedAuthSdk;
        const app = appSdk.initializeApp(firebaseConfig);
        firebaseApp = app;
        // Comme getAuth, avec la même mémoire de connexion, mais sans les fenêtres de connexion Google, inutiles ici : sur
        // iPhone et Safari, elles chargeaient un script de Google avant d'ouvrir l'appli, et la page le bloque (F2).
        auth = authSdk.initializeAuth(app, {
            persistence: [authSdk.indexedDBLocalPersistence, authSdk.browserLocalPersistence, authSdk.browserSessionPersistence]
        });
        auth.languageCode = 'fr'; // e-mails de confirmation et de mot de passe en français
        const loading = document.getElementById('auth-gate-loading');
        if (loading) loading.hidden = true;
        for (const type of ['focusin', 'pointerdown']) document.getElementById('cloud-auth-form')?.addEventListener(type, preloadFirestore, { once: true });
        authSdk.onAuthStateChanged(auth, onAuthUser);
    } catch (error) {
        const loading = document.getElementById('auth-gate-loading');
        if (loading) loading.hidden = true;
        // Ouverte avec les données de l'appareil : on réessaie toutes les 30 secondes et au retour du réseau.
        if (isDeviceOnly || openFromDevice()) {
            logSyncProblem('Service injoignable, appli ouverte avec les données de l’appareil :', Object.assign(error, { code: error?.code || 'unavailable' }));
            retryFirebaseTimer = setTimeout(() => { void initializeFirebase(); }, RETRY_FIREBASE_MS);
            return;
        }
        setAuthGate('login');
        setSyncStatus('Connexion impossible pour le moment. Vérifie ta connexion Internet, puis recharge la page.', 'error');
        console.error('Initialisation Firebase impossible :', error);
    }
}

window.addEventListener('online', retryPendingSaveOnReconnect);
// « Réessayer maintenant » dans la fenêtre de la pastille d'état (js/app.js).
window.addEventListener('getready:sync-retry', retryPendingSaveOnReconnect);
// Retour de la boîte mail : « focus » sur ordinateur, « visibilitychange » sur téléphone.
window.addEventListener('focus', () => { void recheckEmail(); });
document.addEventListener?.('visibilitychange', () => { if (document.visibilityState === 'visible') void recheckEmail(); });
// Coupure pendant qu'une modification attend : on le dit tout de suite, au lieu d'un « Enregistrement… » sans fin (T36).
window.addEventListener('offline', () => {
    if (activeSyncContext && syncReady && pendingCloudSaves.has(activeSyncContext.key)) setSyncStatus(OFFLINE_SAVE_MESSAGE, 'offline');
});

// Lien de lecture (?lien=…) : la copie est lue une fois, sans compte ; rien n'est enregistré, ni en ligne ni sur l'appareil.
function readLinkTokenOf(href) {
    try {
        const token = new URL(href).searchParams.get('lien');
        return /^[0-9a-f]{32}$/.test(String(token || '')) ? token : null;
    } catch {
        return null;
    }
}

async function openReadLinkView(token) {
    const announce = (state, detail = {}) => window.dispatchEvent(new CustomEvent('getready:read-link', { detail: { state, ...detail } }));
    announce('loading');
    try {
        const [appSdk] = await loadFirebaseSdk();
        firebaseApp ??= appSdk.initializeApp(firebaseConfig);
        await ensureFirestore();
        const snapshot = await firestoreSdk.getDoc(readLinkRef(token));
        const link = snapshot.exists() ? snapshot.data() : null;
        if (!link?.data) return announce('missing');
        window.appData = JSON.parse(JSON.stringify(link.data));
        if (window.ensureDataShape) window.ensureDataShape();
        if (window.migrateLegacyProgramme) window.migrateLegacyProgramme();
        announce('ready', { expiresAt: link.expiresAt?.toDate?.()?.toISOString?.() || '' });
        if (window.refreshAllUI) window.refreshAllUI();
    } catch (error) {
        // Coupé ou expiré : les règles refusent la lecture. Autre chose (réseau, service) : on peut réessayer.
        const refused = error?.code === 'permission-denied';
        announce(refused ? 'missing' : 'offline');
        if (!refused) console.warn('Lien de lecture pas ouvert pour le moment :', error);
    }
}

const READ_LINK_TOKEN = readLinkTokenOf(window.location.href);
if (READ_LINK_TOKEN) void openReadLinkView(READ_LINK_TOKEN);

if (isDemoPreviewUrl(window.location.href)) {
    // The demo uses isolated local data and never needs an account or Firebase.
    setAuthGate('open');
} else {
    createAccountPanel();
    setAuthGate('loading');
    initializeFirebase();
}
