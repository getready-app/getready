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

const FIREBASE_VERSION = '10.12.2';
const FIREBASE_BASE = `https://www.gstatic.com/firebasejs/${FIREBASE_VERSION}`;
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
let activeTripRef = null;
let stopTripListener = null;
let syncReady = false;
let applyingCloudData = false;
let pendingCloudData = null;
let activeSyncContext = null;
let syncContextGeneration = 0;
let pendingCloudSaves = new Map();
let cloudWriteChains = new Map();
// Dernière version du séjour que l'on sait présente sur le serveur (texte de stableJson), par séjour
// (context.key). Mise à jour par chaque instantané du serveur et par chaque réponse positive de setDoc ;
// oubliée dès qu'un conflit est proposé. Elle permet de reconnaître un instantané qui n'apporte rien de
// nouveau pendant qu'une modification locale attend (C2, M11).
let lastKnownServerJson = new Map();
// Le séjour actif est absent du cache de cet appareil et le serveur n'a pas encore confirmé cette absence (hors
// ligne, ou vérification en cours) : rien n'est proposé à l'envoi. Au retour de la connexion, l'écoute est relancée.
let missingFromCache = false;
// L'écran montre le séjour vide affiché en attendant un séjour (D2) : il n'appartient à aucun séjour et ne doit jamais
// être pris pour les données locales d'un autre séjour.
let placeholderOnScreen = false;
// Refus définitifs du serveur : réessayer la même version donnerait le même refus.
const PERMANENT_WRITE_ERRORS = new Set(['permission-denied', 'invalid-argument', 'failed-precondition', 'out-of-range', 'unauthenticated']);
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
            missing: Boolean(missingSharedTrip) && missingSharedTrip.ownerUid === selectedOwnerUid && missingSharedTrip.tripId === (selectedTripId || LEGACY_TRIP_ID),
            complete,
            signedOut,
            loading
        }
    }));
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
            <div><h2 id="firebase-account-title">Compte</h2><p>Ton compte et tes séjours.</p></div>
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
            <label class="cloud-trip-label" for="cloud-trip-select">Séjour ouvert</label>
            <select class="cloud-trip-select" id="cloud-trip-select"></select>
            <button class="cloud-text-button" id="cloud-create-trip" type="button">Créer un autre séjour</button>
            <div class="cloud-sync-choice" id="cloud-sync-choice" hidden>
                <p id="cloud-sync-choice-copy"></p>
                <button class="cloud-action-button is-primary" id="cloud-upload-local" type="button">Enregistrer ce séjour en ligne</button>
                <button class="cloud-action-button" id="cloud-load-remote" type="button" hidden>Prendre la version en ligne</button>
            </div>
            <div class="cloud-share-tools" id="cloud-share-tools" hidden>
                <label for="cloud-invite-email">Inviter une personne par e-mail</label>
                <input id="cloud-invite-email" type="email" autocomplete="off" placeholder="ami@exemple.fr">
                <p class="cloud-share-note">Elle devra créer ou utiliser son compte avec cette adresse. Le lien est valable 7 jours.</p>
                <button class="cloud-action-button is-primary" id="cloud-create-invite" type="button">Créer un lien d’invitation</button>
                <div class="cloud-invite-result" id="cloud-invite-result" hidden>
                    <input id="cloud-invite-link" type="url" readonly aria-label="Lien d’invitation">
                    <button class="cloud-action-button" id="cloud-copy-invite" type="button">Copier le lien</button>
                </div>
                <div class="cloud-share-status" id="cloud-invite-status" role="status"></div>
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
    panel.querySelector('#cloud-sign-out').addEventListener('click', () => authSdk?.signOut(auth));
    panel.querySelector('#cloud-upload-local').addEventListener('click', uploadLocalData);
    panel.querySelector('#cloud-load-remote').addEventListener('click', loadRemoteData);
    panel.querySelector('#cloud-trip-select').addEventListener('change', changeActiveTrip);
    panel.querySelector('#cloud-create-trip').addEventListener('click', createPersonalTrip);
    inPanels('#cloud-create-invite').addEventListener('click', createInvite);
    inPanels('#cloud-copy-invite').addEventListener('click', copyInviteLink);
    inPanels('#cloud-invite-email').addEventListener('input', () => setInviteStatus(''));
    inPanels('#cloud-members-refresh').addEventListener('click', () => loadTripMembers());
    inPanels('#cloud-members-list').addEventListener('click', event => {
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
    setInviteStatus('');
    setShareStatus('cloud-members-feedback', '');
}

function setSyncStatus(message, state = '') {
    setStatus(message, state);
    if (typeof window.dispatchEvent === 'function' && typeof CustomEvent === 'function') {
        window.dispatchEvent(new CustomEvent('getready:sync-status', { detail: { state, message } }));
    }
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

function isDemoPreviewUrl(href) {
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
    const tripSelect = document.getElementById('cloud-trip-select');
    if (tripSelect) tripSelect.disabled = !user;
    const shareTools = document.getElementById('cloud-share-tools');
    if (shareTools && !user) shareTools.hidden = true;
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

function renderTripSelect(trips, selectedOwnerUid, selectedTripId = LEGACY_TRIP_ID) {
    const select = document.getElementById('cloud-trip-select');
    if (!select) return;
    const options = trips.map(trip => `<option value="${escapeHtml(tripSelectionValue(trip))}">${escapeHtml(trip.title)}</option>`).join('');
    select.innerHTML = options || `<option value="${escapeHtml(tripSelectionValue({ ownerUid: activeUser.uid, tripId: LEGACY_TRIP_ID }))}">Mon séjour</option>`;
    const selected = trips.find(trip => trip.ownerUid === selectedOwnerUid && (trip.tripId || LEGACY_TRIP_ID) === selectedTripId);
    const createButton = document.getElementById('cloud-create-trip');
    if (createButton) createButton.textContent = trips.length ? 'Créer un autre séjour' : 'Créer un séjour';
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
        return `<li class="cloud-member-row"><span class="cloud-member-identity"><strong>${escapeHtml(label)}</strong><small>${isOwner ? 'Organisateur' : 'Membre'}</small></span>${isOwner ? '' : `<button class="cloud-text-button is-danger" type="button" data-member-uid="${escapeHtml(member.uid)}" aria-label="Retirer ${escapeHtml(label)} du séjour">Retirer</button>`}</li>`;
    }).join('');
    status.textContent = visibleMembers.length
        ? `${visibleMembers.length} ${visibleMembers.length > 1 ? 'personnes ont' : 'personne a'} accès à ce séjour.`
        : 'Aucun membre enregistré pour le moment.';
}

async function loadTripMembers(context = activeSyncContext) {
    if (!context || context.userUid !== context.ownerUid || !isCurrentSyncContext(context)) return;
    const status = document.getElementById('cloud-members-status');
    if (status) status.textContent = 'Chargement des membres…';
    try {
        const snapshot = await firestoreSdk.getDocs(tripMembersCollection(context.ownerUid, context.tripId));
        if (!isCurrentSyncContext(context)) return;
        const members = [];
        snapshot.forEach(doc => {
            const data = doc.data();
            members.push({
                uid: data.uid || doc.id,
                ownerUid: data.ownerUid,
                email: data.email || '',
                role: data.role || 'editor'
            });
        });
        renderTripMembers(members, context);
    } catch (error) {
        if (!isCurrentSyncContext(context)) return;
        if (status) status.textContent = 'Impossible de charger la liste des personnes. Vérifie ta connexion, puis actualise.';
        console.error('Lecture des membres impossible :', error);
    }
}

// Fenêtres de l'appli (js/dialogs.js, chargé par app.js avant ce module, M9). Repli sur celles du navigateur si
// elles manquent (pages de test). Une question reste ouverte le temps que la personne réponde : le séjour, le compte
// ou la version en ligne peuvent changer entre-temps, d'où les vérifications faites après chaque réponse.
function askConfirmDialog(options) {
    const dialogs = window.getReadyDialogs;
    return dialogs?.askConfirm ? dialogs.askConfirm(options) : Promise.resolve(window.confirm(options.message));
}

function askTextDialog(options) {
    const dialogs = window.getReadyDialogs;
    if (dialogs?.askText) return dialogs.askText(options);
    const answer = window.prompt(options.label || options.title || '', options.value || '');
    return Promise.resolve(answer === null ? null : (String(answer).trim() || null));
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
        const inviteId = memberSnapshot.exists() ? memberSnapshot.data()?.inviteId : '';
        if (inviteId) {
            await firestoreSdk.deleteDoc(firestoreSdk.doc(db, 'tripInvites', inviteId));
            inviteRevoked = true;
        }
        await firestoreSdk.deleteDoc(memberRef);
        if (!isCurrentSyncContext(context)) return;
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
            await authSdk.createUserWithEmailAndPassword(auth, email, password);
            setAuthMode('signin');
            setStatus('Compte créé. Tu es connecté·e à GetReady.', 'success');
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
        tripRef: tripDocumentRef(ownerUid, tripId),
        generation,
        key: tripId === LEGACY_TRIP_ID ? `${user.uid}:${ownerUid}` : `${user.uid}:${ownerUid}:${tripId}`
    };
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
    try {
        const storageKey = pendingSaveStorageKey(save.context);
        const previous = JSON.parse(localStorage.getItem(storageKey) || 'null');
        if (previous?.mutationId && previous.mutationId !== save.mutationId
            && previous.disposition === 'remote-selected') {
            if (!archivePendingSave(save.context, previous)) return;
        }
        localStorage.setItem(storageKey, JSON.stringify({
            mutationId: save.mutationId,
            userUid: save.context.userUid,
            ownerUid: save.context.ownerUid,
            tripId: save.context.tripId,
            data: save.data,
            queuedAt: save.queuedAt,
            disposition: 'pending'
        }));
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
            localStorage.setItem(storageKey, JSON.stringify({ ...saved, disposition: 'synced' }));
        }
    } catch (error) {
        console.warn('Impossible de nettoyer le brouillon cloud local :', error);
    }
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
        setSyncStatus('Synchronisation des modifications…', 'saving');
        save.sending = true;
        try {
            const written = await enqueueCloudWrite(save.context, save.data, () =>
                isCurrentSyncContext(save.context)
                && syncReady
                && pendingCloudSaves.get(save.context.key)?.mutationId === save.mutationId
            );
            // Seule la réponse du serveur (la promesse de setDoc) confirme l'écriture, jamais l'écho local (C2).
            // Réglé d'après son identifiant, même si l'on a changé de séjour pendant l'envoi : sinon il serait
            // repris au retour comme s'il attendait encore, d'où un faux choix (contre-relecture, constat 4).
            if (written && pendingCloudSaves.get(save.context.key)?.mutationId === save.mutationId) {
                clearPendingSave(save);
                if (isCurrentSyncContext(save.context)) setSyncStatus('Toutes les modifications sont synchronisées.', 'success');
            }
        } catch (error) {
            // Refus du serveur (C2). La version refusée reste en attente sur cet appareil (journal « pending »)
            // et n'est pas renvoyée telle quelle : elle repartira avec la prochaine modification (setDoc envoie
            // tout le séjour). Sans nouvelle saisie, au prochain démarrage, le choix entre les deux versions est
            // proposé. Le refus est signalé même si une saisie plus récente attend, et même après un
            // aller-retour vers un autre séjour (nouveau contexte pour le même séjour).
            // Seul un refus définitif (droits, données invalides) bloque les nouveaux essais automatiques ;
            // une autre erreur sera réessayée au retour de la connexion.
            const current = pendingCloudSaves.get(save.context.key);
            if (PERMANENT_WRITE_ERRORS.has(error?.code)) {
                save.refused = true;
                if (current?.mutationId === save.mutationId) current.refused = true;
            }
            if (current && activeSyncContext?.key === save.context.key) {
                setSyncStatus(error?.code === 'permission-denied'
                    ? 'Tes modifications ont été refusées en ligne. Elles sont gardées sur cet appareil.'
                    : 'La synchronisation a échoué. Tes modifications sont gardées sur cet appareil.', 'error');
            }
            console.error('Erreur de synchronisation Firebase :', error);
        } finally {
            save.sending = false;
            const newerSave = pendingCloudSaves.get(save.context.key);
            if (newerSave && newerSave.mutationId !== save.mutationId && isCurrentSyncContext(newerSave.context) && syncReady) {
                schedulePendingSave(newerSave);
            }
        }
    }, 350);
}

// Délai avant de relancer l'écoute d'un séjour resté invérifiable hors ligne : le SDK doit d'abord rétablir sa
// connexion, sinon la nouvelle écoute ne relirait que son cache.
const RECHECK_AFTER_ONLINE_MS = 1500;

function retryPendingSaveOnReconnect() {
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

function enqueueCloudWrite(context, data, isStillValid = () => isCurrentSyncContext(context)) {
    const writeKey = `${context.ownerUid}:${context.tripId}`;
    const previousWrite = cloudWriteChains.get(writeKey) || Promise.resolve();
    const write = previousWrite.catch(() => {}).then(async () => {
        if (!isStillValid() || !isCurrentSyncContext(context)) return false;
        // Texte de la version envoyée, figé avant l'envoi : app.js modifie l'objet affiché sur place, et cet
        // objet peut être celui que l'on envoie (contre-relecture, constat 3).
        const sentJson = stableJson(data);
        await firestoreSdk.setDoc(context.tripRef, {
            ownerUid: context.ownerUid,
            tripId: context.tripId,
            tripTitle: data?.tripTitle || 'Séjour GetReady',
            data,
            updatedAt: firestoreSdk.serverTimestamp()
        });
        // Réponse positive du serveur : il a maintenant cette version. L'instantané qui la confirme (livré
        // juste après par l'écoute) ne sera pas pris pour une nouveauté, même si une saisie plus récente
        // attend déjà (M11). Les écritures d'un même séjour partent une par une.
        lastKnownServerJson.set(context.key, sentJson);
        return true;
    });
    cloudWriteChains.set(writeKey, write);
    write.then(() => {
        if (cloudWriteChains.get(writeKey) === write) cloudWriteChains.delete(writeKey);
    }, () => {
        if (cloudWriteChains.get(writeKey) === write) cloudWriteChains.delete(writeKey);
    });
    return write;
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
        && remoteVersionChoices.get(choice.context.key)?.token === choice.token
    ).then(written => {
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

async function redeemPendingInvite(user) {
    const url = new URL(window.location.href);
    const token = url.searchParams.get('invite');
    if (!token) return null;
    if (!user.email) {
        setStatus('Connecte-toi avec l’adresse e-mail invitée pour rejoindre ce séjour.', 'error');
        return null;
    }
    try {
        const inviteRef = firestoreSdk.doc(db, 'tripInvites', token);
        const inviteSnap = await firestoreSdk.getDoc(inviteRef);
        if (!inviteSnap.exists()) throw new Error('Cette invitation n’existe plus ou le lien est invalide.');
        const invite = inviteSnap.data();
        if (invite.inviteeEmail !== user.email.toLowerCase()) {
            throw new Error(`Connecte-toi avec l’adresse ${invite.inviteeEmail} pour accepter cette invitation.`);
        }
        if (invite.expiresAt?.toDate && invite.expiresAt.toDate().getTime() < Date.now()) {
            throw new Error('Ce lien d’invitation a expiré. Demande-en un nouveau à la personne qui organise le séjour.');
        }
        const tripId = invite.tripId || LEGACY_TRIP_ID;
        const memberRef = tripMemberRef(invite.ownerUid, tripId, user.uid);
        const memberSnap = await firestoreSdk.getDoc(memberRef);
        if (!memberSnap.exists()) {
            const accepted = await askConfirmDialog({
                title: 'Rejoindre ce séjour ?',
                message: `Tu vas rejoindre « ${invite.tripTitle || 'ce séjour GetReady'} » avec l’adresse ${user.email}.`,
                confirmLabel: 'Rejoindre',
                cancelLabel: 'Pas maintenant'
            });
            // Pendant la question, on a pu se déconnecter ou changer de compte : rien n'est écrit pour un autre compte.
            if (activeUser?.uid !== user.uid) return null;
            if (!accepted) {
                setStatus('Invitation laissée de côté. Rouvre le même lien pour rejoindre ce séjour plus tard.', 'ready');
                return null;
            }
            await firestoreSdk.setDoc(memberRef, {
                uid: user.uid,
                ownerUid: invite.ownerUid,
                tripId,
                role: 'editor',
                email: user.email.toLowerCase(),
                inviteId: token,
                joinedAt: firestoreSdk.serverTimestamp()
            });
        }
        url.searchParams.delete('invite');
        window.history.replaceState({}, '', url);
        setStatus('Invitation acceptée. Chargement du séjour partagé…', 'success');
        return { ownerUid: invite.ownerUid, tripId };
    } catch (error) {
        setStatus(error.message || 'Impossible d’accepter cette invitation. Vérifie que tu es connecté·e avec la bonne adresse.', 'error');
        return null;
    }
}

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
            tripsByKey.set(key, { ownerUid: data.ownerUid, tripId, title: data.tripTitle || (data.ownerUid === user.uid ? 'Mon séjour' : 'Séjour partagé') });
        });
    } catch (error) {
        complete = false;
        console.error('Lecture des séjours associés impossible :', error);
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
        console.error('Lecture du séjour propriétaire impossible :', error);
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
        console.error('Lecture des séjours personnels impossible :', error);
    }

    tripsByKey.set(`${user.uid}:${LEGACY_TRIP_ID}`, tripsByKey.get(`${user.uid}:${LEGACY_TRIP_ID}`) || { ownerUid: user.uid, tripId: LEGACY_TRIP_ID, title: 'Mon séjour', fallback: true });
    const trips = [];
    for (const trip of tripsByKey.values()) {
        const { ownerUid, tripId, title: fallbackTitle } = trip;
        try {
            const snapshot = await firestoreSdk.getDoc(tripDocumentRef(ownerUid, tripId));
            if (!snapshot.exists() && trip.fallback) continue;
            const documentData = snapshot.exists() ? snapshot.data() || {} : {};
            const tripData = documentData.data || {};
            const title = documentData.tripTitle || tripData.tripTitle || fallbackTitle;
            trips.push({
                ownerUid,
                tripId,
                title,
                isOwner: ownerUid === user.uid,
                tripStart: tripData.tripStart || '',
                tripEnd: tripData.tripEnd || '',
                destination: Array.isArray(tripData.programme) ? (tripData.programme.find(item => item?.ville)?.ville || '') : ''
            });
        } catch {
            complete = false;
            trips.push({ ownerUid, tripId, title: fallbackTitle, isOwner: ownerUid === user.uid, tripStart: '', tripEnd: '', destination: '' });
        }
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
        activeTripRef = null;
        activeOwnerUid = null;
        activeTripId = LEGACY_TRIP_ID;
        pendingCloudData = null;
    }
    activeUser = user;
    renderAccount(user);
    window.dispatchEvent(new CustomEvent('getready:user', { detail: { displayName: user?.displayName || '' } }));
    if (userChanged && user) setAuthGate('loading', user);
    if (!user) {
        invalidateActiveSyncContext();
        pendingCloudData = null;
        activeOwnerUid = null;
        activeTripId = LEGACY_TRIP_ID;
        activeTripRef = null;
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
}

async function changeActiveTrip(event) {
    if (!activeUser) return;
    const user = activeUser;
    const selected = parseTripSelection(event.target.value);
    if (!selected || (selected.ownerUid === activeOwnerUid && selected.tripId === activeTripId)) return;
    // La carte touchée sur l'accueil disparaît : si le focus est perdu, il ira sur le titre une fois le séjour affiché.
    focusAfterTripScreen = Boolean(document.activeElement && document.activeElement !== document.body);
    localStorage.setItem(`getready_active_trip_${user.uid}`, tripSelectionValue(selected));
    publishDashboardTrips(dashboardAccessibleTrips, selected.ownerUid, selected.tripId, dashboardMembershipsComplete);
    forceCloudLoadForOwner = null;
    await startTripSync(user, selected.ownerUid, selected.tripId);
}

async function createPersonalTrip() {
    // Le séjour ouvert peut être celui de quelqu'un d'autre, ou ne plus exister : le nouveau va toujours dans l'espace
    // de la personne connectée (T1).
    if (!activeUser) return;
    const user = activeUser;
    const title = await askTextDialog({
        title: 'Nouveau séjour',
        label: 'Nom du séjour',
        placeholder: 'Ex. : Printemps au Japon',
        confirmLabel: 'Créer le séjour',
        maxLength: 80
    });
    // Pendant la question, on a pu se déconnecter ou changer de compte.
    if (!title || activeUser !== user) return;
    const tripId = crypto.randomUUID();
    const trip = { ...(window.createEmptyTripData?.() || { tripTitle: title }), tripTitle: title };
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
        const membershipState = await loadMemberships(user);
        // Déconnexion ou autre compte pendant l'enregistrement : le séjour existe, il s'ouvrira à la prochaine connexion.
        localStorage.setItem(`getready_active_trip_${user.uid}`, tripSelectionValue({ ownerUid: user.uid, tripId }));
        if (activeUser !== user) return;
        const trips = membershipState.trips;
        renderTripSelect(trips, user.uid, tripId);
        publishDashboardTrips(trips, user.uid, tripId, membershipState.complete);
        forceCloudLoadForOwner = null;
        await startTripSync(user, user.uid, tripId);
        setStatus(`Le séjour « ${title} » est prêt.`, 'success');
    } catch (error) {
        if (activeUser !== user) return;
        setStatus(error?.code === 'permission-denied'
            ? 'Tu n’as pas l’autorisation de créer un séjour avec ce compte.'
            : 'Impossible de créer ce séjour. Vérifie la connexion puis réessaie.', 'error');
        console.error('Création du séjour impossible :', error);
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
    resetShareToolsForTrip(activeSyncContext.key);
    const context = activeSyncContext;
    activeTripRef = context.tripRef;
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
        // Réafficher le brouillon dès que l'écran ne le montre pas, par exemple après un passage par un
        // séjour encore vide : sinon la saisie suivante partirait des données affichées par erreur.
        if (appDataContextKey !== context.key || stableJson(window.appData) !== stableJson(resumedSave.data)) {
            // Une copie : l'écran ne doit jamais partager l'objet du brouillon en cours d'envoi.
            applyRemoteData(JSON.parse(JSON.stringify(resumedSave.data)), context);
        }
    } else {
        const localTripData = readLocalTripData(context);
        if (localTripData) {
            applyRemoteData(localTripData, context);
            restoredFromCache = true;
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

    // Nombre d'instantanés reçus par cette écoute : la réponse d'une vérification auprès du serveur n'est utilisée
    // que si aucun instantané plus récent n'est arrivé entre-temps.
    let snapshotCount = 0;
    const handleTripSnapshot = snapshot => {
        if (!isCurrentSyncContext(context)) return;
        snapshotCount += 1;
        // Écho local d'une de nos écritures que le serveur n'a pas encore confirmée (hasPendingWrites) :
        // ce n'est ni une confirmation ni une nouveauté venue du serveur. Seule la réponse de setDoc
        // confirme une écriture ; un refus est suivi d'un instantané du serveur (C2).
        if (snapshot.metadata?.hasPendingWrites) {
            if (firstSnapshot) setSyncStatus('Synchronisation des modifications…', 'saving');
            return;
        }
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
            lastKnownServerJson.delete(context.key);
            // Toujours aucun document (par exemple après le refus d'un premier envoi) : rien de nouveau, on
            // garde l'affichage, et donc un éventuel message d'erreur.
            if (lastSnapshotMissing && !firstSnapshot) return;
            lastSnapshotMissing = true;
            pendingCloudData = null;
            const isDataForTrip = appDataContextKey === context.key;
            if (ownerUid !== user.uid) {
                showMissingSharedTrip(context, isDataForTrip);
                if (firstSnapshot) forceCloudLoadForOwner = null;
                firstSnapshot = false;
                return;
            }
            setTripScreenState(isDataForTrip ? null : 'empty');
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
        const knownServerJson = lastKnownServerJson.get(context.key);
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
            // s'applique sans question (D3). Après un rechargement, la version connue est perdue (elle n'est gardée
            // qu'en mémoire) et le choix reste proposé, par prudence : une copie locale écrite par l'ancienne
            // version du site peut contenir une saisie jamais envoyée (C2).
            applyRemoteData(remoteData, context);
            syncReady = true;
            clearSyncChoice();
            setSyncStatus('Séjour mis à jour avec la version en ligne.', 'success');
        } else if (currentLocalSave && remoteJson !== localJson) {
            // Preserve the local draft and stop its timer until the user chooses
            // which version to keep. This is a guard, not an automatic merge.
            // Tant que l'utilisateur n'a pas choisi, on ne prétend pas savoir quelle version fait foi.
            lastKnownServerJson.delete(context.key);
            syncReady = false;
            pendingCloudData = { context, data: remoteData };
            showSyncChoice('Le séjour a été modifié ailleurs pendant que tes changements attendaient. Garder tes changements remplace la version en ligne pour tout le monde. Prendre la version en ligne écarte tes changements.', true, 'Garder mes changements');
            setSyncStatus('Deux versions du séjour : choisis celle à garder.', 'pending');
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
            setSyncStatus('Hors connexion · séjour affiché depuis cet appareil.', 'pending');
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
        try { localStorage.setItem(localTripDataStorageKey(context), JSON.stringify(window.appData)); } catch (error) {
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
    if (remoteAtClick) {
        const replace = await askConfirmDialog({
            title: 'Remplacer la version en ligne ?',
            message: 'La version enregistrée en ligne sera remplacée par celle de cet appareil, sur tous les appareils et pour toutes les personnes du séjour.',
            confirmLabel: 'Remplacer',
            danger: true
        });
        if (!replace || !isCurrentSyncContext(context)) return;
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
        const written = await enqueueCloudWrite(context, data, () => isCurrentSyncContext(context));
        if (!written) return;
        if (!isCurrentSyncContext(context)) return;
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
        clearSyncChoice();
        const shareTools = document.getElementById('cloud-share-tools');
        if (shareTools) shareTools.hidden = context.userUid !== context.ownerUid;
        setSyncStatus('Séjour sauvegardé. La synchronisation est active.', 'success');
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
    } catch (error) {
        // Refus définitif : la version envoyée ne repartira pas toute seule (même après un aller-retour, D1).
        const queued = pendingCloudSaves.get(context.key);
        if (PERMANENT_WRITE_ERRORS.has(error?.code) && queued && sentJson && stableJson(queued.data) === sentJson) queued.refused = true;
        console.error('Erreur de sauvegarde Firebase :', error);
        if (!isCurrentSyncContext(context)) return;
        setSyncStatus(error?.code === 'permission-denied'
            ? 'Tes modifications ont été refusées en ligne. Elles sont gardées sur cet appareil.'
            : 'La sauvegarde a échoué. Vérifie ta connexion et réessaie.', 'error');
    } finally {
        if (button) button.disabled = false;
    }
}

function loadRemoteData() {
    const pending = pendingCloudData;
    if (!pending || !isCurrentSyncContext(pending.context)) return;
    const context = pending.context;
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
        : 'Version en ligne chargée sur cet appareil.', choice.needsPersistence ? 'pending' : 'success');
    if (choice.needsPersistence) persistRemoteChoice(choice);
}

async function createInvite() {
    const emailInput = document.getElementById('cloud-invite-email');
    const email = emailInput?.value.trim().toLowerCase();
    if (!emailInput?.checkValidity() || !email) return setInviteStatus('Saisis une adresse e-mail valide pour l’invitation.', 'error', true);
    if (email === activeUser?.email?.toLowerCase()) return setInviteStatus('Tu es déjà membre de ton séjour.', 'error', true);
    const button = document.getElementById('cloud-create-invite');
    const tripKey = activeSyncContext?.key;
    setInviteStatus('');
    if (button) button.disabled = true;
    try {
        const token = crypto.randomUUID();
        const inviteRef = firestoreSdk.doc(db, 'tripInvites', token);
        await firestoreSdk.setDoc(inviteRef, {
            ownerUid: activeOwnerUid,
            tripId: activeTripId,
            createdBy: activeUser.uid,
            inviteeEmail: email,
            tripTitle: window.appData?.tripTitle || 'Séjour GetReady',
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
        setInviteStatus(`Invitation créée pour ${email}. Envoie le lien en privé.`, 'success');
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
};

async function initializeFirebase() {
    createAccountPanel();
    try {
        const [appSdk, loadedAuthSdk, loadedFirestoreSdk] = await Promise.all([
            import(`${FIREBASE_BASE}/firebase-app.js`),
            import(`${FIREBASE_BASE}/firebase-auth.js`),
            import(`${FIREBASE_BASE}/firebase-firestore.js`)
        ]);
        authSdk = loadedAuthSdk;
        firestoreSdk = loadedFirestoreSdk;
        const app = appSdk.initializeApp(firebaseConfig);
        auth = authSdk.getAuth(app);
        db = firestoreSdk.getFirestore(app);
        const loading = document.getElementById('auth-gate-loading');
        if (loading) loading.hidden = true;
        authSdk.onAuthStateChanged(auth, user => { void handleUserState(user); });
    } catch (error) {
        const loading = document.getElementById('auth-gate-loading');
        if (loading) loading.hidden = true;
        setAuthGate('login');
        setSyncStatus('Connexion impossible pour le moment. Vérifie ta connexion Internet, puis recharge la page.', 'error');
        console.error('Initialisation Firebase impossible :', error);
    }
}

window.addEventListener('online', retryPendingSaveOnReconnect);

if (isDemoPreviewUrl(window.location.href)) {
    // The demo uses isolated local data and never needs an account or Firebase.
    setAuthGate('open');
} else {
    createAccountPanel();
    setAuthGate('loading');
    initializeFirebase();
}
