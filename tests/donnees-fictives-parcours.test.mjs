// Parcours du VRAI js/firebase-sync.js avec le faux SDK du mode « données fictives » (sans réseau).
//
// Méthode (comme tests/emulator/aides/harnais-sync.mjs) : le script est évalué dans Node, enveloppé dans une fonction
// qui reçoit un faux navigateur (window, document, localStorage). Chaque appel crée un « onglet » indépendant.
// Une seule différence avec le navigateur : les trois import() du SDK (adresses dans vendor/ calculées à partir de
// FIREBASE_VERSION) passent par une fonction du test qui renvoie les faux modules, exactement comme l'import map
// ajoutée par le serveur local. Le démarrage (initializeFirebase) est le vrai.
// Plusieurs onglets d'un même navigateur partagent le même localStorage (base fictive et données de l'appli).
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

import * as appFictif from '../outils/donnees-fictives/firebase/firebase-app.mjs';
import * as authFictif from '../outils/donnees-fictives/firebase/firebase-auth.mjs';
import * as firestoreFictif from '../outils/donnees-fictives/firebase/firebase-firestore.mjs';
import { CLE_BASE, CLE_REGLAGES, NOM_META, creerMagasin, creerStockageMemoire } from '../outils/donnees-fictives/firebase/magasin.mjs';
import { INVITATIONS_FICTIVES, MOT_DE_PASSE_FICTIF } from '../outils/donnees-fictives/donnees.mjs';

const CHEMIN_SYNC = fileURLToPath(new URL('../js/firebase-sync.js', import.meta.url));
const attendre = ms => new Promise(resoudre => setTimeout(resoudre, ms));

const MESSAGES = {
    indisponible: 'Connexion impossible pour le moment. Vérifie ta connexion Internet, puis recharge la page.',
    deconnecte: 'Connecte-toi ou crée un compte pour ouvrir GetReady.',
    choix: 'Choisis la version à conserver.',
    refuseEcriture: 'Tes modifications ont été refusées en ligne. Elles sont gardées sur cet appareil.',
    refuseLecture: 'Tu n’as pas accès à ce séjour. Demande à la personne qui l’organise de t’inviter à nouveau.',
    synchro: 'Toutes les modifications sont synchronisées.',
    autresMembres: 'Séjour synchronisé · les changements des autres membres sont à jour.',
    partageCharge: 'Séjour partagé chargé. Les modifications sont synchronisées.',
    horsLigne: 'Hors connexion · séjour affiché depuis cet appareil.'
};

// --- Chargement du vrai script ---

let fabrique = null;
let correspondances = null;

async function chargerScript() {
    if (fabrique) return fabrique;
    let source = await readFile(CHEMIN_SYNC, 'utf8');
    const version = source.match(/const FIREBASE_VERSION = '([^']+)';/)?.[1];
    assert.ok(version, 'FIREBASE_VERSION introuvable dans js/firebase-sync.js');
    // Mêmes clés que l'import map du serveur local : les adresses de cette version, vues depuis js/.
    correspondances = new Map(['app', 'auth', 'firestore'].map(nom => [`../vendor/firebase-${version}/firebase-${nom}.js`, nom]));
    const motif = /import\((`\$\{FIREBASE_BASE\}\/firebase-(?:app|auth|firestore)\.js`)\)/g;
    assert.equal([...source.matchAll(motif)].length, 3, 'trois import() du SDK');
    source = source.replace(motif, '__importerFictif($1)');
    const crochets = `
return {
    etat() {
        return { utilisateur: activeUser?.uid ?? null, proprietaire: activeOwnerUid, sejour: activeTripId, syncReady, pendingCloudData, appDataContextKey };
    },
    soumettreConnexion() { return handleAuthSubmit({ preventDefault() {} }); },
    changerMode(mode) { setAuthMode(mode); },
    seDeconnecter() { return authSdk?.signOut(auth); },
    seDeconnecterDepuisReglages() { return signOutFromSettings(); },
    creerSejour() { return createPersonalTrip(); },
    verifierAdresse() { return recheckEmail(true); },
    demanderEmail() { return askForVerificationEmail(); },
    supprimerSejour() { return deleteOpenTrip(); },
    supprimerCompte() { return deleteAccount(); },
    oublierDernierControle() { lastEmailCheckAt = 0; },
    creerInvitation() { return createInvite(); },
    retirerMembre(uid) { return removeTripMember(uid); },
    chargerMembres() { return loadTripMembers(); },
    choisirVersionDistante() { return loadRemoteData(); },
    changerSejour(ownerUid, tripId) { return changeActiveTrip({ target: { value: JSON.stringify([ownerUid, tripId]) } }); }
};`;
    const enveloppe = `(function (window, document, localStorage, CustomEvent, console, __importerFictif) { 'use strict';\n${source}\n${crochets}\n})`;
    fabrique = vm.runInThisContext(enveloppe, { filename: CHEMIN_SYNC, lineOffset: -1 });
    return fabrique;
}

class EvenementPersonnalise {
    constructor(type, init = {}) {
        this.type = type;
        this.detail = init.detail;
    }
}

// --- Un faux navigateur et ses onglets ---

// Séjour vide : mêmes champs que createEmptyTripData() de js/app.js.
const VIDE = { tripTitle: 'Mon séjour', tripStart: '', tripEnd: '', tripType: 'Vacances', tripGroup: 'Autre', budgetCurrency: 'EUR', budgetPeople: [], vols: [], programme: [], checklist: [], checklistsJour: {}, budget: [], infos: [], transports: [], billets: [], preferences: {} };

function creerNavigateur() {
    return { stockage: creerStockageMemoire() };
}

function creerElement(id, messages) {
    let texte = '';
    const classes = new Set();
    const element = {
        id, dataset: {}, style: {}, attributs: {}, value: '', innerHTML: '', hidden: false, disabled: false, inert: false,
        type: '', required: false, autocomplete: '', options: [],
        classList: {
            add: (...noms) => noms.forEach(nom => classes.add(nom)),
            remove: (...noms) => noms.forEach(nom => classes.delete(nom)),
            toggle: (nom, force) => ((force ?? !classes.has(nom)) ? classes.add(nom) : classes.delete(nom)),
            contains: nom => classes.has(nom)
        },
        setAttribute(nom, valeur) { this.attributs[nom] = String(valeur); },
        getAttribute(nom) { return this.attributs[nom] ?? null; },
        removeAttribute(nom) { delete this.attributs[nom]; },
        checkValidity() { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(this.value); },
        focus() {}, select() {}, append() {}, prepend() {}, after() {}, addEventListener() {},
        contains() { return false; },
        querySelector() { return null; }
    };
    Object.defineProperty(element, 'textContent', {
        get: () => texte,
        set: valeur => {
            texte = String(valeur);
            if (id === 'cloud-sync-status') messages.push(texte);
        }
    });
    return element;
}

// Ouvre un onglet sur l'adresse donnée et démarre le vrai js/firebase-sync.js.
async function ouvrirOnglet(navigateur, { adresse = 'http://127.0.0.1:8010/', meta = true, latence = 0, reglages = null, reponses = {}, panne = null } = {}) {
    const creerApp = await chargerScript();
    const localStorage = navigateur.stockage.onglet();
    const sessionStorage = creerStockageMemoire().onglet();
    if (reglages) sessionStorage.setItem(CLE_REGLAGES, JSON.stringify(reglages));
    const messages = [];
    const evenements = [];
    const questions = [];
    const fenetres = [];
    const erreursConsole = [];
    const vraiesErreurs = [];
    const elements = new Map();
    const element = id => {
        if (!elements.has(id)) elements.set(id, creerElement(id, messages));
        return elements.get(id);
    };
    let href = adresse;
    const location = {
        get href() { return href; },
        set href(valeur) { href = String(valeur); },
        get hostname() { return new URL(href).hostname; },
        get search() { return new URL(href).search; },
        reload() {},
        replace(valeur) { href = new URL(valeur, href).toString(); }
    };
    const ecouteurs = new Map();
    const documentFictif = {
        documentElement: { dataset: {}, classList: element('html').classList },
        getElementById: element,
        querySelector(selecteur) {
            if (meta && selecteur === `meta[name="${NOM_META}"]`) return { getAttribute: nom => (nom === 'content' ? '1' : null) };
            return null;
        },
        querySelectorAll() { return []; }
    };
    const fenetre = {
        // Comme js/app.js au premier lancement : un séjour vide (createEmptyTripData).
        appData: JSON.parse(JSON.stringify(VIDE)),
        location,
        history: { state: null, replaceState(_etat, _titre, url) { href = new URL(String(url), href).toString(); } },
        getReadyDialogs: {
            async askConfirm(options) { questions.push(options.title); fenetres.push(options); return reponses.confirmer ?? true; },
            async showMessage(options) { fenetres.push(options); },
            async askText(options) { questions.push(options.title); return reponses.texte ?? null; }
        },
        createEmptyTripData() { return JSON.parse(JSON.stringify(VIDE)); },
        resetAppDataForSyncContext() { this.appData = JSON.parse(JSON.stringify(VIDE)); },
        addEventListener(type, rappel) { if (!ecouteurs.has(type)) ecouteurs.set(type, []); ecouteurs.get(type).push(rappel); },
        removeEventListener() {},
        dispatchEvent(evenement) {
            evenements.push(evenement);
            for (const rappel of ecouteurs.get(evenement.type) || []) rappel(evenement);
            return true;
        }
    };
    const consoleOnglet = {
        log() {}, info() {}, debug() {},
        warn: (...args) => erreursConsole.push(args.map(String).join(' ')),
        error: (...args) => { erreursConsole.push(args.map(String).join(' ')); vraiesErreurs.push(args.map(String).join(' ')); }
    };
    // Le magasin est créé au premier import, comme le module magasin.mjs dans le navigateur : si la garde refuse,
    // l'import échoue (et l'appli doit afficher « Connexion impossible pour le moment »).
    let magasin = null;
    const importerFictif = async url => {
        const nom = correspondances.get(url);
        if (!nom) throw new Error(`Adresse de module inattendue : ${url}`);
        if (panne?.active) throw new TypeError('Failed to fetch dynamically imported module');
        magasin ??= creerMagasin({ stockage: localStorage, stockageSession: sessionStorage, location, document: documentFictif, fenetre, latence, console: consoleOnglet });
        if (nom === 'app') return { ...appFictif, initializeApp: config => appFictif.initializeApp(config, { magasin }) };
        return nom === 'auth' ? authFictif : firestoreFictif;
    };
    const app = creerApp(fenetre, documentFictif, localStorage, EvenementPersonnalise, consoleOnglet, importerFictif);
    const onglet = {
        app, fenetre, document: documentFictif, element, messages, evenements, questions, fenetres, erreursConsole, vraiesErreurs, localStorage,
        get magasin() { return magasin; },
        get adresse() { return href; },
        statut: () => element('cloud-sync-status').textContent,
        sejoursPublies: () => evenements.filter(evenement => evenement.type === 'getready:trips').at(-1)?.detail ?? null,
        base: () => JSON.parse(localStorage.getItem(CLE_BASE)),
        async attendreMessage(attendu, delai = 4000) {
            await attendreQue(`message « ${attendu} »`, () => messages.some(message => (attendu instanceof RegExp ? attendu.test(message) : message === attendu)), onglet, delai);
        },
        async connecter(email, motDePasse = MOT_DE_PASSE_FICTIF, mode = 'signin') {
            onglet.app.changerMode(mode);
            element('cloud-auth-email').value = email;
            element('cloud-auth-password').value = motDePasse;
            await onglet.app.soumettreConnexion();
        },
        // Comme une saisie dans l'appli : copie locale puis envoi (saveToLocalStorage de js/app.js).
        modifier(changement) {
            fenetre.appData = { ...JSON.parse(JSON.stringify(fenetre.appData)), ...changement };
            fenetre.saveToCloud(JSON.parse(JSON.stringify(fenetre.appData)));
        }
    };
    return onglet;
}

async function attendreQue(description, condition, onglet = null, delai = 4000) {
    const limite = Date.now() + delai;
    while (!(await condition())) {
        if (Date.now() > limite) {
            throw new Error(`Délai dépassé : ${description}${onglet ? `\nMessages : ${onglet.messages.join(' | ')}\nConsole : ${onglet.erreursConsole.join(' | ')}` : ''}`);
        }
        await attendre(10);
    }
}

// Léa se connecte : sur un appareil neuf, son séjour en ligne s'ouvre sans question (T39).
async function connecterLea(navigateur, options = {}) {
    const onglet = await ouvrirOnglet(navigateur, options);
    await onglet.attendreMessage(MESSAGES.deconnecte);
    await onglet.connecter('lea@exemple.test');
    await attendreQue('séjour A synchronisé', () => onglet.app.etat().syncReady && onglet.fenetre.appData.tripTitle === 'Road trip en Bretagne (fictif)', onglet);
    return onglet;
}

// --- Parcours ---

test('Léa se connecte : signal « prêt », ses 4 séjours sont publiés, le séjour en Bretagne s’ouvre', async () => {
    const onglet = await ouvrirOnglet(creerNavigateur());
    await onglet.attendreMessage(MESSAGES.deconnecte);
    assert.equal(onglet.document.documentElement.dataset.fictif, 'pret');
    assert.equal(onglet.sejoursPublies().signedOut, true);
    assert.equal(typeof onglet.fenetre.getreadyFictif?.horsLigne, 'function', 'outil de la console installé');

    await onglet.connecter('lea@exemple.test');
    assert.ok(onglet.messages.includes('Compte connecté. Préparation du séjour…'));
    await attendreQue('séjours publiés', () => onglet.sejoursPublies()?.trips.length === 4 && !onglet.sejoursPublies().loading, onglet);
    const publies = onglet.sejoursPublies();
    assert.deepEqual(publies.trips.map(sejour => sejour.title).sort(), [
        'Anniversaire à Marseille (fictif)', 'Hiver à Montréal (fictif)', 'Idées pour l’été (fictif)', 'Road trip en Bretagne (fictif)'
    ]);
    assert.equal(publies.complete, true);
    assert.deepEqual(publies.selected, { ownerUid: 'fictif-lea', tripId: 'legacy' });
    const marseille = publies.trips.find(sejour => sejour.tripId === 'fictif-marseille');
    assert.equal(marseille.isOwner, false);
    assert.equal(marseille.destination, 'Marseille');
    assert.equal(publies.trips.find(sejour => sejour.tripId === 'fictif-montreal').destination, 'Montréal');

    // Premier lancement sur cet appareil, encore vide : le séjour en ligne s'ouvre sans question (T39).
    await onglet.attendreMessage('Séjour chargé. Tout est à jour.');
    assert.equal(onglet.messages.includes(MESSAGES.choix), false);
    assert.equal(onglet.fenetre.appData.tripTitle, 'Road trip en Bretagne (fictif)');
    assert.equal(onglet.fenetre.appData.budgetPeople.join(','), 'Léa,Yanis');
    await onglet.app.chargerMembres();
    assert.equal(onglet.element('cloud-members-status').textContent, '2 personnes ont accès à ce séjour.');
    assert.match(onglet.element('cloud-members-list').innerHTML, /yanis@exemple\.test/);
    assert.equal(onglet.element('cloud-share-tools').hidden, false, 'Partager visible pour l’organisatrice');
});

test('création d’un séjour : lot d’écritures, fiche « owner », 5 séjours et le nouveau séjour ouvert', async () => {
    const navigateur = creerNavigateur();
    const onglet = await connecterLea(navigateur, { reponses: { texte: 'Week-end improvisé (fictif)' } });
    onglet.questions.length = 0;
    await onglet.app.creerSejour();
    assert.deepEqual(onglet.questions, ['Nouveau séjour']);
    await onglet.attendreMessage('Le séjour « Week-end improvisé (fictif) » est prêt.');
    const { sejour, proprietaire } = onglet.app.etat();
    assert.equal(proprietaire, 'fictif-lea');
    const documents = onglet.base().documents;
    const cree = documents[`userTrips/fictif-lea/trips/${sejour}`];
    assert.equal(cree.tripTitle, 'Week-end improvisé (fictif)');
    assert.equal(cree.data.tripTitle, 'Week-end improvisé (fictif)');
    assert.equal(cree.createdAt.__type, 'Timestamp', 'heure du serveur enregistrée');
    assert.equal(documents[`userTrips/fictif-lea/trips/${sejour}/members/fictif-lea`].role, 'owner');
    assert.equal(onglet.sejoursPublies().trips.length, 5);
    await attendreQue('nouveau séjour affiché', () => onglet.fenetre.appData.tripTitle === 'Week-end improvisé (fictif)' && onglet.app.etat().syncReady, onglet);
});

test('invitation : Léa crée un lien, Sami l’ouvre dans un autre onglet (?fictif-compte=sami) et rejoint le séjour', async () => {
    const navigateur = creerNavigateur();
    const lea = await connecterLea(navigateur);
    lea.element('cloud-invite-email').value = 'Sami@exemple.test';
    await lea.app.creerInvitation();
    assert.equal(lea.element('cloud-invite-status').textContent, 'Invitation créée pour sami@exemple.test. Envoie le lien en privé.');
    const lien = new URL(lea.element('cloud-invite-link').value);
    assert.equal(lien.origin, 'http://127.0.0.1:8010');
    assert.equal([...lien.searchParams.keys()].join(','), 'invite', 'aucun paramètre fictif-* dans le lien');
    const jeton = lien.searchParams.get('invite');
    const invitation = lea.base().documents[`tripInvites/${jeton}`];
    assert.equal(invitation.inviteeEmail, 'sami@exemple.test');
    assert.equal(invitation.tripTitle, 'Road trip en Bretagne (fictif)');
    assert.ok(invitation.expiresAt.seconds * 1000 > Date.now() + 6 * 24 * 3600 * 1000, 'valable 7 jours');

    lien.searchParams.set('fictif-compte', 'sami');
    const sami = await ouvrirOnglet(navigateur, { adresse: lien.toString() });
    await sami.attendreMessage(MESSAGES.partageCharge);
    assert.deepEqual(sami.questions, ['Rejoindre ce séjour ?']);
    assert.equal(sami.app.etat().utilisateur, 'fictif-sami');
    assert.equal(sami.fenetre.appData.tripTitle, 'Road trip en Bretagne (fictif)');
    assert.equal(sami.adresse, 'http://127.0.0.1:8010/', 'invitation et compte retirés de l’adresse');
    const fiche = sami.base().documents['userTrips/fictif-lea/members/fictif-sami'];
    assert.deepEqual({ role: fiche.role, email: fiche.email, inviteId: fiche.inviteId, tripId: fiche.tripId }, { role: 'editor', email: 'sami@exemple.test', inviteId: jeton, tripId: 'legacy' });
    assert.equal(sami.element('cloud-share-tools').hidden, true, 'pas de panneau Partager pour un membre');

    // L'onglet de Léa garde sa propre session et voit maintenant trois personnes.
    assert.equal(lea.app.etat().utilisateur, 'fictif-lea');
    await lea.app.chargerMembres();
    assert.equal(lea.element('cloud-members-status').textContent, '3 personnes ont accès à ce séjour.');
    assert.match(lea.element('cloud-members-list').innerHTML, /sami@exemple\.test/);
});

test('changer de séjour efface l’adresse, le lien et les messages du séjour précédent (T12)', async () => {
    const lea = await connecterLea(creerNavigateur());
    lea.element('cloud-invite-email').value = 'nora@exemple.test';
    await lea.app.creerInvitation();
    assert.equal(lea.element('cloud-invite-result').hidden, false);
    assert.match(lea.element('cloud-invite-link').value, /invite=/);
    await lea.app.changerSejour('fictif-lea', 'fictif-montreal');
    assert.equal(lea.element('cloud-invite-result').hidden, true);
    for (const id of ['cloud-invite-link', 'cloud-invite-email']) assert.equal(lea.element(id).value, '', id);
    for (const id of ['cloud-invite-status', 'cloud-members-feedback']) assert.equal(lea.element(id).textContent, '', id);
});

test('retirer Yanis : sa fiche et le lien qu’il a utilisé sont supprimés', async () => {
    const lea = await connecterLea(creerNavigateur());
    assert.ok(lea.base().documents[`tripInvites/${INVITATIONS_FICTIVES.utiliseeParYanis}`]);
    await lea.app.retirerMembre('fictif-yanis');
    assert.ok(lea.questions.includes('Retirer cette personne\u00a0?'));
    assert.equal(lea.element('cloud-members-feedback').textContent, 'Accès au séjour retiré et lien utilisé invalidé.');
    const documents = lea.base().documents;
    assert.equal(documents['userTrips/fictif-lea/members/fictif-yanis'], undefined);
    assert.equal(documents[`tripInvites/${INVITATIONS_FICTIVES.utiliseeParYanis}`], undefined);
    assert.equal(lea.element('cloud-members-status').textContent, '1 personne a accès à ce séjour.');
});

test('refus forcés : écriture, lecture et invitation refusées affichent les vrais messages de l’appli', async () => {
    const lea = await connecterLea(creerNavigateur());
    const outil = lea.fenetre.getreadyFictif;

    outil.refuser({ chemin: 'userTrips/fictif-lea', operation: 'setDoc' });
    lea.modifier({ tripTitle: 'Bretagne refusée (fictif)' });
    await lea.attendreMessage(MESSAGES.refuseEcriture);
    assert.equal(lea.base().documents['userTrips/fictif-lea'].tripTitle, 'Road trip en Bretagne (fictif)', 'rien n’est enregistré');
    assert.equal(lea.fenetre.appData.tripTitle, 'Bretagne refusée (fictif)', 'la saisie reste sur l’appareil');
    outil.toutAccepter();

    outil.refuser({ chemin: 'tripInvites/*', operation: 'setDoc' });
    lea.element('cloud-invite-email').value = 'nora@exemple.test';
    await lea.app.creerInvitation();
    assert.equal(lea.element('cloud-invite-status').textContent, 'Tu n’as pas l’autorisation d’inviter quelqu’un à ce séjour.');
    outil.toutAccepter();

    outil.refuser({ chemin: 'userTrips/fictif-lea/trips/fictif-montreal', operation: 'onSnapshot' });
    await lea.app.changerSejour('fictif-lea', 'fictif-montreal');
    await lea.attendreMessage(MESSAGES.refuseLecture);
});

test('erreurs de connexion et de création de compte : chaque message de l’écran de connexion', async () => {
    const onglet = await ouvrirOnglet(creerNavigateur());
    await onglet.attendreMessage(MESSAGES.deconnecte);
    const cas = [
        ['signin', 'lea@exemple.test', 'mauvais-mot', 'Adresse e-mail ou mot de passe incorrect.'],
        ['signin', 'inconnu@exemple.test', MOT_DE_PASSE_FICTIF, 'Adresse e-mail ou mot de passe incorrect.'],
        ['signin', 'lea@exemple.org', MOT_DE_PASSE_FICTIF, 'Cette adresse e-mail ne semble pas valide.'],
        ['signin', 'bloque@exemple.test', MOT_DE_PASSE_FICTIF, 'Trop de tentatives. Réessaie un peu plus tard.'],
        ['signin', 'reseau@exemple.test', MOT_DE_PASSE_FICTIF, 'Connexion Internet indisponible. Vérifie le réseau puis réessaie.'],
        ['signup', 'lea@exemple.test', MOT_DE_PASSE_FICTIF, 'Cette adresse possède déjà un compte. Connecte-toi plutôt.'],
        ['signup', 'nora@exemple.test', '12345', 'Choisis un mot de passe d’au moins 6 caractères.'],
        ['reset', 'lea@exemple.test', '', 'Si un compte GetReady utilise cette adresse, un lien de réinitialisation vient d’être envoyé.']
    ];
    for (const [mode, email, motDePasse, attendu] of cas) {
        await onglet.connecter(email, motDePasse, mode);
        assert.equal(onglet.statut(), attendu, `${mode} ${email}`);
    }
    assert.equal(onglet.app.etat().utilisateur, null, 'personne n’est connecté');
});

const revenirDansLAppli = onglet => onglet.fenetre.dispatchEvent({ type: 'focus' });
const TITRE_CONFIRMER = 'Confirme ton adresse e-mail';

test('M2 — Nora crée son compte avec son lien d’invitation : e-mail envoyé, rien n’est ouvert avant la confirmation, puis elle rejoint le séjour', async () => {
    const onglet = await ouvrirOnglet(creerNavigateur(), { adresse: `http://127.0.0.1:8010/?invite=${INVITATIONS_FICTIVES.nora}` });
    await onglet.attendreMessage(MESSAGES.deconnecte);
    await onglet.connecter('nora@exemple.test', 'nouveau-mot', 'signup');
    assert.ok(onglet.messages.includes('Compte créé. Tu es connecté·e à GetReady.'));
    await attendreQue('fenêtre', () => onglet.fenetres.length === 1, onglet);
    assert.equal(onglet.fenetres[0].title, TITRE_CONFIRMER);
    assert.match(onglet.fenetres[0].message, /Un e-mail est parti à nora@exemple\.test/);
    const fiche = () => onglet.base().documents['userTrips/fictif-lea/members/fictif-nora'];
    assert.equal(fiche(), undefined);
    assert.ok(onglet.adresse.includes('invite='), 'le lien attend');
    assert.equal(onglet.element('cloud-email-check').hidden, false);

    await onglet.app.verifierAdresse();
    assert.match(onglet.element('cloud-email-check-status').textContent, /Pas encore confirmée/);
    assert.equal(fiche(), undefined);

    onglet.fenetre.getreadyFictif.confirmerEmail('nora');
    onglet.app.oublierDernierControle();
    revenirDansLAppli(onglet);
    await onglet.attendreMessage(MESSAGES.partageCharge);
    assert.equal(onglet.app.etat().utilisateur, 'fictif-nora');
    assert.equal(fiche().inviteId, INVITATIONS_FICTIVES.nora);
    assert.equal(onglet.fenetre.appData.tripTitle, 'Road trip en Bretagne (fictif)');
    assert.equal(onglet.element('cloud-email-check').hidden, true);
    assert.equal((await onglet.magasin.moteurAuth.utilisateur.getIdTokenResult()).claims.email_verified, true, 'jeton renouvelé pour les règles');
});

test('M2 — compte ancien pas confirmé et invitation : l’e-mail n’est envoyé que si la personne le demande ; un refus est expliqué', async () => {
    for (const cas of ['plus tard', 'recevoir', 'refus']) {
        const navigateur = creerNavigateur();
        const onglet = await ouvrirOnglet(navigateur, { adresse: `http://127.0.0.1:8010/?invite=${INVITATIONS_FICTIVES.valide}`, reponses: { confirmer: cas !== 'plus tard' } });
        await onglet.attendreMessage(MESSAGES.deconnecte);
        onglet.fenetre.getreadyFictif.confirmerEmail('sami', false);
        if (cas === 'refus') onglet.fenetre.getreadyFictif.refuser({ operation: 'sendEmailVerification', code: 'auth/too-many-requests' });
        await onglet.connecter('sami@exemple.test');
        await attendreQue(cas, () => onglet.fenetres.length === (cas === 'plus tard' ? 1 : 2), onglet);
        assert.equal(onglet.fenetres[0].confirmLabel, 'Recevoir l’e-mail');
        if (cas === 'recevoir') assert.match(onglet.fenetres[1].message, /Un e-mail est parti à sami@exemple\.test/);
        if (cas === 'refus') {
            assert.equal(onglet.fenetres[1].title, 'E-mail pas envoyé');
            assert.match(onglet.fenetres[1].message, /Trop de tentatives/);
        }
        assert.ok(onglet.adresse.includes('invite='));
        assert.equal(onglet.questions.includes('Rejoindre ce séjour ?'), false);
    }
});

test('M2 — sans invitation : rien ne bloque, le bloc de Réglages suit l’état, et un compte confirmé ne voit rien', async () => {
    const onglet = await ouvrirOnglet(creerNavigateur());
    await onglet.attendreMessage(MESSAGES.deconnecte);
    onglet.fenetre.getreadyFictif.confirmerEmail('lea', false);
    await onglet.connecter('lea@exemple.test');
    await attendreQue('séjour ouvert', () => onglet.app.etat().syncReady, onglet);
    assert.deepEqual([onglet.element('cloud-email-check').hidden, onglet.element('cloud-email-check-done').hidden, onglet.fenetres.length], [false, true, 0]);
    await onglet.app.demanderEmail();
    assert.equal(onglet.element('cloud-email-check-done').hidden, false);
    assert.equal(onglet.element('cloud-email-check-send').textContent, 'Renvoyer l’e-mail');
    onglet.fenetre.getreadyFictif.horsLigne(true);
    await onglet.app.verifierAdresse();
    assert.match(onglet.element('cloud-email-check-status').textContent, /Vérification impossible/);
    onglet.fenetre.getreadyFictif.horsLigne(false);
    onglet.fenetre.getreadyFictif.confirmerEmail('lea');
    await onglet.app.verifierAdresse();
    assert.equal(onglet.element('cloud-email-check').hidden, true);
    assert.equal(onglet.fenetres.at(-1).title, 'Adresse confirmée');
    const confirme = await connecterLea(creerNavigateur());
    assert.equal(confirme.element('cloud-email-check').hidden, true);
});

// T34 : en ligne, firestore.rules refuse de lire une invitation expirée, destinée à une autre adresse ou absente ; le code
// donne la même réponse quand la lecture passe (le faux SDK ne simule aucune règle).
test('T34 — lien d’invitation inutilisable : une fenêtre le dit, propose de changer de compte, et le lien est oublié si l’on reste', async () => {
    for (const jeton of [INVITATIONS_FICTIVES.expiree, INVITATIONS_FICTIVES.nora, 'invitation-inconnue']) {
        for (const commeEnLigne of [false, true]) {
            const onglet = await ouvrirOnglet(creerNavigateur(), { adresse: `http://127.0.0.1:8010/?invite=${jeton}`, reponses: { confirmer: false } });
            await onglet.attendreMessage(MESSAGES.deconnecte);
            if (commeEnLigne) onglet.fenetre.getreadyFictif.refuser({ chemin: 'tripInvites/*', operation: 'getDoc' });
            await onglet.connecter('sami@exemple.test');
            await attendreQue('fenêtre', () => onglet.fenetres.length === 1, onglet);
            const [fenetre] = onglet.fenetres;
            assert.equal(fenetre.title, 'Ce lien ne marche pas ici');
            assert.match(fenetre.message, /expiré, ou elle est pour une autre adresse que sami@exemple\.test/);
            assert.doesNotMatch(fenetre.message, /permission|nora@/i, 'ni message technique, ni adresse d’une autre personne');
            assert.equal(fenetre.confirmLabel, 'Changer de compte');
            await attendreQue('lien oublié', () => !onglet.adresse.includes('invite='), onglet);
            await onglet.attendreMessage('Compte prêt · séjour encore local.');
            assert.equal(onglet.base().documents['userTrips/fictif-lea/members/fictif-sami'], undefined, 'Sami n’a rejoint aucun séjour');
        }
    }
});

test('T34 — « Changer de compte » garde le lien : Nora se connecte ensuite et rejoint le séjour', async () => {
    const onglet = await ouvrirOnglet(creerNavigateur(), { adresse: `http://127.0.0.1:8010/?invite=${INVITATIONS_FICTIVES.nora}` });
    await onglet.attendreMessage(MESSAGES.deconnecte);
    await onglet.connecter('sami@exemple.test');
    await attendreQue('Sami déconnecté', () => onglet.fenetres.length === 1 && onglet.app.etat().utilisateur === null, onglet);
    assert.ok(onglet.adresse.includes(`invite=${INVITATIONS_FICTIVES.nora}`));
    await onglet.connecter('nora@exemple.test', 'nouveau-mot', 'signup');
    await attendreQue('adresse à confirmer', () => onglet.fenetres.at(-1).title === TITRE_CONFIRMER, onglet);
    onglet.fenetre.getreadyFictif.confirmerEmail('nora');
    await onglet.app.verifierAdresse();
    await attendreQue('séjour rejoint', () => onglet.fenetre.appData.tripTitle === 'Road trip en Bretagne (fictif)', onglet);
});

test('T34 — sans réseau ou « Pas maintenant » : message clair ; le lien n’est gardé que s’il faut réessayer', async () => {
    const panne = await ouvrirOnglet(creerNavigateur(), { adresse: `http://127.0.0.1:8010/?invite=${INVITATIONS_FICTIVES.valide}` });
    await panne.attendreMessage(MESSAGES.deconnecte);
    panne.fenetre.getreadyFictif.refuser({ chemin: 'tripInvites/*', operation: 'getDoc', code: 'unavailable' });
    await panne.connecter('sami@exemple.test');
    await attendreQue('fenêtre', () => panne.fenetres.length === 1, panne);
    assert.equal(panne.fenetres[0].title, 'Invitation pas encore vérifiée');
    assert.ok(panne.adresse.includes('invite='));

    const refus = await ouvrirOnglet(creerNavigateur(), { adresse: `http://127.0.0.1:8010/?invite=${INVITATIONS_FICTIVES.valide}`, reponses: { confirmer: false } });
    await refus.attendreMessage(MESSAGES.deconnecte);
    await refus.connecter('sami@exemple.test');
    await attendreQue('fenêtres', () => refus.fenetres.length === 2, refus);
    assert.deepEqual(refus.fenetres.map(fenetre => fenetre.title), ['Rejoindre ce séjour ?', 'Invitation laissée de côté']);
    assert.equal(refus.adresse.includes('invite='), false);
});

test('T102 — déconnexion depuis Réglages : garder, effacer ou annuler', async () => {
    const traces = stockage => Array.from({ length: stockage.length }, (_, i) => stockage.key(i)).filter(cle => /fictif-lea_|^voyage_|data_context/.test(cle));
    const garder = await connecterLea(creerNavigateur());
    await attendreQue('copie enregistrée', () => traces(garder.localStorage).some(cle => cle.includes('_synced_')), garder);
    garder.fenetre.getReadyDialogs.askConfirm = async options => { garder.fenetres.push(options); return false; };
    await garder.app.seDeconnecterDepuisReglages();
    assert.equal(garder.app.etat().utilisateur, 'fictif-lea', 'Annuler : toujours connectée');
    assert.match(garder.fenetres.at(-1).checkbox, /Effacer aussi mes séjours/);
    assert.match(garder.fenetres.at(-1).checkboxHint, /photos et PDF joints.*ne sont pas effacés/);
    garder.fenetre.getReadyDialogs.askConfirm = async () => ({ checked: false });
    await garder.app.seDeconnecterDepuisReglages();
    await garder.attendreMessage(MESSAGES.deconnecte);
    assert.ok(traces(garder.localStorage).length > 0, 'sans la case : les copies restent, lisibles sans réseau');

    const navigateur = creerNavigateur();
    const effacer = await connecterLea(navigateur);
    await attendreQue('copie enregistrée', () => traces(effacer.localStorage).some(cle => cle.includes('_synced_')), effacer);
    effacer.fenetre.getReadyDialogs.askConfirm = async () => ({ checked: true });
    await effacer.app.seDeconnecterDepuisReglages();
    await attendreQue('déconnectée', () => effacer.app.etat().utilisateur === null, effacer);
    assert.deepEqual(traces(effacer.localStorage), []);
    assert.equal(effacer.fenetre.appData.tripTitle, 'Mon séjour', 'plus rien à l’écran non plus');
    assert.ok(effacer.base().documents['userTrips/fictif-lea'].data.programme.length, 'le séjour en ligne est intact');
    const retour = await connecterLea(navigateur);
    assert.equal(retour.messages.includes(MESSAGES.choix), false, 'à la reconnexion, tout revient sans question');
});

test('T103 — ouverture hors connexion : des avertissements, aucune erreur dans la console', async () => {
    const onglet = await ouvrirOnglet(creerNavigateur(), { adresse: 'http://127.0.0.1:8010/?fictif-compte=lea', reglages: { latence: 0, horsLigne: true } });
    await onglet.attendreMessage(MESSAGES.horsLigne);
    assert.deepEqual(onglet.vraiesErreurs, []);
});

test('même navigateur : après Léa, Jules et Sami voient leurs vrais états, comme après une remise à zéro', async () => {
    const navigateur = creerNavigateur();
    const lea = await connecterLea(navigateur);
    lea.app.seDeconnecter();
    await lea.attendreMessage(MESSAGES.deconnecte);

    const julesApresLea = await ouvrirOnglet(navigateur, { adresse: 'http://127.0.0.1:8010/?fictif-compte=jules' });
    // Jules : son séjour partagé n'existe plus, le message est le même sur un appareil neuf ou non (T1, T35).
    await julesApresLea.attendreMessage('Ce séjour partagé n’existe plus.');
    const samiApresLea = await ouvrirOnglet(navigateur, { adresse: 'http://127.0.0.1:8010/?fictif-compte=sami' });
    // Sami, sans séjour : même accueil que sur un appareil neuf, jamais « Les données affichées appartiennent… » (T102).
    await samiApresLea.attendreMessage('Compte prêt · séjour encore local.');
    assert.equal(samiApresLea.messages.includes('Séjour en attente de données locales.'), false);
    assert.equal(samiApresLea.fenetre.appData.tripTitle, 'Mon séjour', 'rien du séjour de Léa');

    // http://127.0.0.1:8010/__fictif/reinitialiser renvoie vers ?fictif-reset=1 : on repart d'un appareil neuf.
    const jules = await ouvrirOnglet(navigateur, { adresse: 'http://127.0.0.1:8010/?fictif-reset=1&fictif-compte=jules' });
    await jules.attendreMessage('Ce séjour partagé n’existe plus.');
    assert.equal(navigateur.stockage.onglet().getItem('getready_local_data_context'), null, 'aucun séjour local après la remise à zéro');
    // Jules n'ouvre aucun séjour existant : Sami, ensuite dans le même navigateur, voit encore l'état d'un appareil neuf.
    const sami = await ouvrirOnglet(navigateur, { adresse: 'http://127.0.0.1:8010/?fictif-compte=sami' });
    await sami.attendreMessage('Compte prêt · séjour encore local.');
});

test('écran « Impossible de charger ce séjour » : recette du mode d’emploi (refus de toutes les lectures de trips/* avant la connexion)', async () => {
    // Constat fidelite-F3 : refuser seulement l'écoute d'un séjour ne suffit pas, car les lectures de la connexion
    // (loadMemberships) l'ont déjà mis dans le cache de l'onglet. Il faut refuser toutes ses lectures AVANT de se connecter.
    const onglet = await ouvrirOnglet(creerNavigateur());
    await onglet.attendreMessage(MESSAGES.deconnecte);
    onglet.fenetre.getreadyFictif.refuser({ chemin: 'userTrips/fictif-lea/trips/*' });
    await onglet.connecter('lea@exemple.test');
    await attendreQue('séjour A synchronisé', () => onglet.app.etat().syncReady, onglet);
    // Effet visible à connaître : sans la lecture de leur document, Montréal et Idées s'appellent « Mon séjour ».
    const titres = onglet.sejoursPublies().trips.map(sejour => sejour.title);
    assert.equal(titres.filter(titre => titre === 'Mon séjour').length, 2, titres.join(', '));
    await onglet.app.changerSejour('fictif-lea', 'fictif-montreal');
    await onglet.attendreMessage(MESSAGES.refuseLecture);
    assert.equal(onglet.element('main-content').dataset.tripScreen, 'Impossible de charger ce séjour pour l’instant.');
});

test('constat (cache du faux SDK) : hors connexion, un séjour déjà lu à la connexion s’ouvre « depuis Firebase »', async () => {
    // Constat fidelite-F4 : le faux garde dans le cache de l'onglet chaque document lu (comme un cache « LRU »).
    // Le SDK 10.12.2 du site vide peut-être ce cache dès qu'un document n'est plus écouté (mode « eager », non
    // vérifié) : en ligne, ce changement de séjour hors connexion donnerait alors « Hors connexion · séjour affiché
    // depuis cet appareil. » ou l'écran « Hors connexion ». Ce test fixe l'écart, écrit dans le mode d'emploi.
    const lea = await connecterLea(creerNavigateur());
    lea.fenetre.getreadyFictif.horsLigne(true);
    await lea.app.changerSejour('fictif-lea', 'fictif-montreal');
    await attendreQue('Montréal affiché', () => lea.fenetre.appData.tripTitle === 'Hiver à Montréal (fictif)', lea);
    // Depuis le 20/12/2026, la copie de Montréal est gardée sur l'appareil dès la connexion (hors ligne complet) :
    // elle s'affiche d'abord (« Vérification du séjour en ligne… »), puis le cache du faux confirme.
    await attendreQue('à jour', () => /^Séjour (chargé\. Tout est à jour|à jour)\.$/.test(lea.messages.at(-1)), lea);
    assert.equal(lea.messages.includes(MESSAGES.horsLigne), false);
});

test('M3 — séjour trop gros : rien n’est envoyé, le message l’explique, et l’enregistrement reprend dès qu’il a maigri', async () => {
    const lea = await connecterLea(creerNavigateur());
    const enLigne = () => lea.base().documents['userTrips/fictif-lea'].data;
    lea.modifier({ infos: [{ id: 1, texte: 'x'.repeat(950000) }] });
    await lea.attendreMessage(/^Ce séjour est trop gros pour être enregistré en ligne\./);
    assert.notEqual(enLigne().infos.length, 1);
    lea.modifier({ infos: [{ id: 1, texte: 'court' }] });
    await attendreQue('enregistré', () => enLigne().infos[0]?.texte === 'court', lea);
    // L'état, pas la phrase : « … synchronisées. » est aussitôt remplacée par « Séjour à jour. ».
    await attendreQue('synchronisé', () => lea.element('cloud-sync-status').dataset.state === 'success', lea);
});

// --- RGPD : supprimer ou quitter un séjour, supprimer son compte ---

const BRETAGNE = 'userTrips/fictif-lea';
const clesDe = (onglet, texte) => Array.from({ length: onglet.localStorage.length }, (_, i) => onglet.localStorage.key(i)).filter(cle => cle.includes(texte));
const titres = onglet => onglet.fenetres.map(fenetre => fenetre.title);
function suivreFichiers(onglet, resultat = true) {
    const appels = [];
    onglet.fenetre.forgetPieces = async (...args) => { appels.push(args); return resultat; };
    return appels;
}

test('RGPD — Léa supprime la Bretagne : séjour, membres et invitations effacés, rien d’autre ; un autre séjour s’ouvre', async () => {
    const lea = await connecterLea(creerNavigateur());
    const fichiers = suivreFichiers(lea);
    await attendreQue('copie enregistrée', () => clesDe(lea, 'getready_local_trip_data_fictif-lea_fictif-lea').length > 0, lea);
    const avant = lea.base().documents;
    const invitations = documents => Object.entries(documents).filter(([chemin, valeur]) => chemin.startsWith('tripInvites/') && valeur.ownerUid === 'fictif-lea' && (valeur.tripId || 'legacy') === 'legacy');
    assert.ok(invitations(avant).length >= 2);
    await lea.app.supprimerSejour();
    const apres = lea.base().documents;
    const effaces = Object.keys(avant).filter(chemin => !(chemin in apres)).sort();
    assert.deepEqual(effaces, [BRETAGNE, `${BRETAGNE}/members/fictif-lea`, `${BRETAGNE}/members/fictif-yanis`, ...invitations(avant).map(([chemin]) => chemin)].sort());
    for (const chemin of Object.keys(apres)) assert.deepEqual(apres[chemin], avant[chemin], `${chemin} intact`);
    assert.match(lea.fenetres[0].message, /1 autre personne n’y aura plus accès/);
    assert.deepEqual([lea.fenetres[0].danger, titres(lea).at(-1)], [true, 'Séjour supprimé']);
    assert.deepEqual(fichiers, [['fictif-lea:fictif-lea', undefined]]);
    assert.equal(clesDe(lea, 'getready_local_trip_data_fictif-lea_fictif-lea').filter(cle => cle.endsWith('fictif-lea_fictif-lea')).length, 0);
    await attendreQue('autre séjour', () => lea.app.etat().syncReady && lea.fenetre.appData.tripTitle !== 'Road trip en Bretagne (fictif)', lea);
    assert.equal(lea.sejoursPublies().trips.length, 3);
    assert.equal(lea.sejoursPublies().trips.some(sejour => sejour.tripId === 'legacy'), false, 'pas de séjour fantôme');
});

test('RGPD — annuler, hors connexion ou refus en ligne : rien n’est perdu et le séjour reste ouvert', async () => {
    for (const cas of ['annuler', 'hors connexion', 'refus']) {
        const lea = await connecterLea(creerNavigateur(), { reponses: { confirmer: cas !== 'annuler' } });
        const fichiers = suivreFichiers(lea);
        const avant = JSON.stringify(lea.base().documents);
        if (cas === 'hors connexion') lea.fenetre.getreadyFictif.horsLigne(true);
        if (cas === 'refus') lea.fenetre.getreadyFictif.refuser({ operation: 'deleteDoc' });
        await lea.app.supprimerSejour();
        assert.equal(JSON.stringify(lea.base().documents), avant, cas);
        assert.equal(lea.fenetre.appData.tripTitle, 'Road trip en Bretagne (fictif)', cas);
        assert.deepEqual(fichiers, [], cas);
        if (cas !== 'annuler') assert.equal(titres(lea).at(-1), 'Séjour pas supprimé');
        lea.fenetre.getreadyFictif.horsLigne(false);
        lea.fenetre.getreadyFictif.toutAccepter();
        lea.modifier({ tripGroup: 'Famille' });
        await attendreQue('enregistrement repris', () => lea.base().documents[BRETAGNE].data.tripGroup === 'Famille', lea);
    }
});

test('RGPD — Yanis quitte la Bretagne : seule sa fiche disparaît ; Jules se débarrasse d’un séjour qui n’existe plus', async () => {
    for (const [compte, fiche] of [['yanis', `${BRETAGNE}/members/fictif-yanis`], ['jules', 'userTrips/fictif-yanis/trips/fictif-supprime/members/fictif-jules']]) {
        const onglet = await ouvrirOnglet(creerNavigateur(), { adresse: `http://127.0.0.1:8010/?fictif-compte=${compte}` });
        await attendreQue('connecté', () => onglet.sejoursPublies()?.trips.length && !onglet.sejoursPublies().loading, onglet);
        if (compte === 'yanis') {
            await onglet.app.changerSejour('fictif-lea', 'legacy');
            await attendreQue('Bretagne', () => onglet.app.etat().syncReady && onglet.fenetre.appData.tripTitle.includes('Bretagne'), onglet);
            await onglet.app.changerSejour('fictif-yanis', 'fictif-marseille');
            assert.equal(onglet.element('cloud-delete-trip').textContent, 'Supprimer ce séjour');
            await onglet.app.changerSejour('fictif-lea', 'legacy');
            await attendreQue('retour en Bretagne', () => onglet.app.etat().syncReady && onglet.fenetre.appData.tripTitle.includes('Bretagne'), onglet);
        }
        assert.deepEqual([onglet.element('cloud-delete-trip').hidden, onglet.element('cloud-delete-trip').textContent], [false, 'Quitter ce séjour']);
        const avant = onglet.base().documents;
        await onglet.app.supprimerSejour();
        assert.deepEqual(Object.keys(avant).filter(chemin => !(chemin in onglet.base().documents)), [fiche]);
        assert.match(onglet.fenetres[0].title, /^Quitter/);
        assert.equal(titres(onglet).at(-1), 'Séjour quitté');
        assert.equal(onglet.sejoursPublies().missing, false);
    }
});

test('RGPD — séjour supprimé depuis un autre appareil : signalé, jamais recréé, et la modification n’est pas dite enregistrée', async () => {
    const navigateur = creerNavigateur();
    const telephone = await connecterLea(navigateur);
    const ordinateur = await ouvrirOnglet(navigateur);
    await attendreQue('ordinateur prêt', () => ordinateur.app.etat().syncReady, ordinateur);
    const debut = ordinateur.messages.length;
    ordinateur.modifier({ tripGroup: 'Famille' });
    ordinateur.magasin.modifierBase(base => { delete base.documents[BRETAGNE]; });
    await ordinateur.attendreMessage('Ce séjour n’est plus en ligne.');
    await attendre(600);
    assert.equal(ordinateur.base().documents[BRETAGNE], undefined);
    assert.equal(ordinateur.messages.slice(debut).some(message => /synchronisées|à jour/.test(message)), false);
    assert.equal(ordinateur.fenetre.appData.tripGroup, 'Famille', 'la copie de l’appareil reste');
    assert.equal(telephone.base().documents[BRETAGNE], undefined);
});

test('RGPD — compte : mauvais mot de passe ou refus des règles, rien n’est effacé', async () => {
    for (const cas of ['sans réponse', 'mauvais mot de passe', 'refus']) {
        const lea = await connecterLea(creerNavigateur(), { reponses: { texte: { 'sans réponse': null, 'mauvais mot de passe': 'pas le bon', refus: MOT_DE_PASSE_FICTIF }[cas] } });
        const avant = JSON.stringify(lea.base());
        if (cas === 'refus') lea.fenetre.getreadyFictif.refuser({ operation: 'deleteDoc' });
        await lea.app.supprimerCompte();
        assert.equal(JSON.stringify(lea.base()), avant, cas);
        assert.equal(lea.app.etat().utilisateur, 'fictif-lea');
        if (cas !== 'sans réponse') assert.match(lea.fenetres.at(-1).message, /Rien n’a été supprimé\./);
        if (cas === 'mauvais mot de passe') assert.match(lea.fenetres.at(-1).message, /^Mot de passe incorrect\./);
        assert.ok(clesDe(lea, 'fictif-lea').length > 0);
    }
});

test('RGPD — compte supprimé : plus rien de Léa en ligne ni sur l’appareil, les séjours des autres restent', async () => {
    const lea = await connecterLea(creerNavigateur(), { reponses: { texte: MOT_DE_PASSE_FICTIF } });
    const fichiers = suivreFichiers(lea);
    await attendreQue('copie enregistrée', () => clesDe(lea, '_synced_').length > 0, lea);
    const avant = lea.base().documents;
    await lea.app.supprimerCompte();
    const { comptes, documents } = lea.base();
    assert.equal(comptes['fictif-lea'], undefined);
    assert.deepEqual(Object.keys(documents).filter(chemin => /fictif-lea/.test(chemin)), []);
    assert.deepEqual(Object.entries(documents).filter(([, valeur]) => valeur.ownerUid === 'fictif-lea').map(([chemin]) => chemin), []);
    const marseille = 'userTrips/fictif-yanis/trips/fictif-marseille';
    assert.deepEqual(documents[marseille], avant[marseille], 'le séjour de Yanis est intact');
    assert.match(lea.fenetres[0].message, /3 séjours seront effacés.*\n1 séjour partagé restera aux autres personnes, sans toi : Anniversaire à Marseille/);
    assert.deepEqual(fichiers, [['fictif-lea', { wholeAccount: true }]]);
    assert.deepEqual(clesDe(lea, 'fictif-lea').concat(clesDe(lea, 'voyage_')), []);
    assert.equal(lea.app.etat().utilisateur, null);
    assert.equal(titres(lea).at(-1), 'Compte supprimé');
    await lea.connecter('lea@exemple.test');
    assert.match(lea.statut(), /incorrect/);
});

test('RGPD — compte : coupure au milieu, la personne recommence et tout est effacé', async () => {
    const lea = await connecterLea(creerNavigateur(), { reponses: { texte: MOT_DE_PASSE_FICTIF } });
    lea.fenetre.getreadyFictif.refuser({ operation: 'deleteUser', fois: 1 });
    await lea.app.supprimerCompte();
    assert.equal(titres(lea).at(-1), 'Suppression pas terminée');
    assert.equal(lea.app.etat().utilisateur, 'fictif-lea');
    await lea.app.supprimerCompte();
    assert.equal(titres(lea).at(-1), 'Compte supprimé');
    assert.equal(lea.base().comptes['fictif-lea'], undefined);
    assert.deepEqual(Object.keys(lea.base().documents).filter(chemin => /fictif-lea/.test(chemin)), []);
});

// --- E2 : le service en ligne ne répond pas ---

const SANS_SERVICE = 'Hors connexion : tu vois la dernière version gardée sur cet appareil.';

test('E2 — service injoignable, compte connecté : le dernier séjour s’ouvre ; la modification part toute seule ensuite', async () => {
    const navigateur = creerNavigateur();
    const lea = await connecterLea(navigateur);
    await lea.app.changerSejour('fictif-lea', 'fictif-montreal');
    await attendreQue('Montréal ouvert', () => lea.app.etat().syncReady && lea.fenetre.appData.tripTitle.includes('Montréal'), lea);

    const panne = { active: true };
    const onglet = await ouvrirOnglet(navigateur, { panne });
    await onglet.attendreMessage(SANS_SERVICE);
    assert.equal(onglet.fenetre.appData.tripTitle, 'Hiver à Montréal (fictif)', 'le dernier séjour ouvert, pas le séjour principal');
    assert.equal(onglet.element('auth-gate').hidden, true);
    assert.deepEqual(onglet.vraiesErreurs, []);
    onglet.modifier({ tripGroup: 'Famille' });
    await onglet.attendreMessage('Hors connexion : tes modifications partiront au retour du réseau.');
    await onglet.app.creerSejour();
    await onglet.app.seDeconnecterDepuisReglages();
    assert.deepEqual(onglet.fenetres.map(fenetre => fenetre.title), ['Pas encore possible', 'Pas encore possible']);

    panne.active = false;
    onglet.fenetre.dispatchEvent({ type: 'online' });
    await attendreQue('modification enregistrée', () => onglet.base().documents['userTrips/fictif-lea/trips/fictif-montreal'].data.tripGroup === 'Famille', onglet);
    await attendreQue('synchronisé', () => onglet.app.etat().syncReady && onglet.sejoursPublies().trips.length === 4, onglet);
    assert.equal(onglet.messages.some(message => /Deux versions|Choisis/.test(message)), false, 'aucune question');
});

test('E2 — après une déconnexion, ou avec un lien d’invitation : l’appli reste fermée, même avec des copies sur l’appareil', async () => {
    const navigateur = creerNavigateur();
    const lea = await connecterLea(navigateur);
    const avecInvitation = await ouvrirOnglet(navigateur, { adresse: 'http://127.0.0.1:8010/?invite=jeton', panne: { active: true } });
    await avecInvitation.attendreMessage(MESSAGES.indisponible);
    assert.equal(avecInvitation.element('auth-gate').hidden, false);

    await lea.app.seDeconnecter();
    await lea.attendreMessage(MESSAGES.deconnecte);
    assert.ok(lea.localStorage.getItem('getready_local_data_context'), 'les copies sont toujours là');
    const ferme = await ouvrirOnglet(navigateur, { panne: { active: true } });
    await ferme.attendreMessage(MESSAGES.indisponible);
    assert.equal(ferme.element('auth-gate').hidden, false);
    assert.equal(ferme.app.etat().utilisateur, null);
});

test('E2 — ouverture hors connexion : le dernier séjour ouvert reste affiché, et la liste se complète au retour du réseau', async () => {
    const navigateur = creerNavigateur();
    const lea = await connecterLea(navigateur);
    await lea.app.changerSejour('fictif-lea', 'fictif-montreal');
    await attendreQue('Montréal ouvert', () => lea.app.etat().syncReady && lea.fenetre.appData.tripTitle.includes('Montréal'), lea);
    const onglet = await ouvrirOnglet(navigateur, { reglages: { latence: 0, horsLigne: true } });
    await onglet.attendreMessage(MESSAGES.horsLigne);
    assert.equal(onglet.fenetre.appData.tripTitle, 'Hiver à Montréal (fictif)');
    assert.equal(onglet.app.etat().sejour, 'fictif-montreal');
    onglet.modifier({ tripGroup: 'Ajout sans réseau' });
    await onglet.attendreMessage('Hors connexion : tes modifications partiront au retour du réseau.');
    onglet.fenetre.getreadyFictif.horsLigne(false);
    onglet.fenetre.dispatchEvent({ type: 'online' });
    await attendreQue('ajout enregistré', () => onglet.base().documents['userTrips/fictif-lea/trips/fictif-montreal'].data.tripGroup === 'Ajout sans réseau', onglet);
    await attendreQue('liste complète', () => onglet.sejoursPublies().trips.length === 4 && onglet.sejoursPublies().complete, onglet);
    await attendreQue('synchronisé', () => onglet.app.etat().syncReady, onglet);
});

// --- Hors ligne complet (20/12/2026) : tous les séjours gardés sur l'appareil, et on passe de l'un à l'autre sans réseau ---

const COPIE = (proprietaire, sejour) => `getready_local_trip_data_fictif-lea_${proprietaire}${sejour === 'legacy' ? '' : `_${sejour}`}`;
const AUTRES = [['fictif-lea', 'fictif-montreal'], ['fictif-lea', 'fictif-idees'], ['fictif-yanis', 'fictif-marseille']];
const enLigne = (onglet, chemin) => onglet.base().documents[chemin].data;

async function leaAvecCopies(navigateur) {
    const lea = await connecterLea(navigateur);
    await attendreQue('les autres séjours gardés sur l’appareil', () => AUTRES.every(([proprietaire, sejour]) => lea.localStorage.getItem(COPIE(proprietaire, sejour))), lea);
    return lea;
}

test('hors ligne complet — dès la connexion, les séjours non ouverts sont gardés sur l’appareil, identiques et marqués « à jour »', async () => {
    const lea = await leaAvecCopies(creerNavigateur());
    for (const [proprietaire, sejour] of AUTRES) {
        const copie = JSON.parse(lea.localStorage.getItem(COPIE(proprietaire, sejour)));
        assert.deepEqual(copie, enLigne(lea, `userTrips/${proprietaire}/trips/${sejour}`), sejour);
        assert.ok(lea.localStorage.getItem(COPIE(proprietaire, sejour).replace('_local_trip_data_', '_local_trip_synced_')), `${sejour} marqué à jour`);
    }
    assert.deepEqual(lea.vraiesErreurs, []);
});

test('hors ligne complet — une copie de l’appareil différente, jamais confirmée en ligne, n’est pas remplacée', async () => {
    const navigateur = creerNavigateur();
    const avant = await ouvrirOnglet(navigateur);
    await avant.attendreMessage(MESSAGES.deconnecte);
    const ancienne = { tripTitle: 'Montréal, version gardée ici (fictif)', budgetPeople: ['Léa'] };
    avant.localStorage.setItem(COPIE('fictif-lea', 'fictif-montreal'), JSON.stringify(ancienne));
    const lea = await connecterLea(navigateur);
    await attendreQue('les autres copies', () => lea.localStorage.getItem(COPIE('fictif-yanis', 'fictif-marseille')), lea);
    assert.deepEqual(JSON.parse(lea.localStorage.getItem(COPIE('fictif-lea', 'fictif-montreal'))), ancienne, 'la question sera posée à l’ouverture');
});

test('hors ligne complet — serveur injoignable : tous les séjours gardés sont proposés ; deux séjours modifiés partent au retour du réseau', async () => {
    const navigateur = creerNavigateur();
    await leaAvecCopies(navigateur);
    const onglet = await ouvrirOnglet(navigateur, { reglages: { latence: 0, horsLigne: true } });
    await onglet.attendreMessage(MESSAGES.horsLigne);
    await attendreQue('4 séjours proposés', () => onglet.sejoursPublies()?.trips.length === 4, onglet);
    await onglet.app.changerSejour('fictif-yanis', 'fictif-marseille');
    await attendreQue('Marseille ouvert', () => onglet.fenetre.appData.tripTitle === 'Anniversaire à Marseille (fictif)', onglet);
    onglet.modifier({ tripGroup: 'Marseille sans réseau' });
    await onglet.app.changerSejour('fictif-lea', 'fictif-montreal');
    await attendreQue('Montréal ouvert', () => onglet.fenetre.appData.tripTitle === 'Hiver à Montréal (fictif)', onglet);
    onglet.modifier({ tripGroup: 'Montréal sans réseau' });
    assert.equal(enLigne(onglet, 'userTrips/fictif-lea/trips/fictif-montreal').tripGroup === 'Montréal sans réseau', false, 'rien n’est parti');
    onglet.fenetre.getreadyFictif.horsLigne(false);
    onglet.fenetre.dispatchEvent({ type: 'online' });
    await attendreQue('Montréal enregistré', () => enLigne(onglet, 'userTrips/fictif-lea/trips/fictif-montreal').tripGroup === 'Montréal sans réseau', onglet, 8000);
    await attendreQue('Marseille enregistré', () => enLigne(onglet, 'userTrips/fictif-yanis/trips/fictif-marseille').tripGroup === 'Marseille sans réseau', onglet, 8000);
    assert.equal(onglet.messages.some(message => /Deux versions|Choisis/.test(message)), false, 'aucune question');
});

test('hors ligne complet — Firebase ne se charge pas : on passe d’un séjour gardé à l’autre ; un séjour absent est refusé clairement', async () => {
    const navigateur = creerNavigateur();
    const lea = await leaAvecCopies(navigateur);
    for (const cle of [COPIE('fictif-lea', 'fictif-idees'), COPIE('fictif-lea', 'fictif-idees').replace('_local_trip_data_', '_local_trip_synced_')]) lea.localStorage.removeItem(cle);
    const panne = { active: true };
    const onglet = await ouvrirOnglet(navigateur, { panne });
    await onglet.attendreMessage(SANS_SERVICE);
    assert.deepEqual(onglet.sejoursPublies().trips.map(sejour => sejour.title).sort(), ['Anniversaire à Marseille (fictif)', 'Hiver à Montréal (fictif)', 'Road trip en Bretagne (fictif)']);
    await onglet.app.changerSejour('fictif-yanis', 'fictif-marseille');
    assert.equal(onglet.fenetre.appData.tripTitle, 'Anniversaire à Marseille (fictif)');
    onglet.modifier({ tripGroup: 'Marseille sans Firebase' });
    await onglet.attendreMessage('Hors connexion : tes modifications partiront au retour du réseau.');
    await onglet.app.changerSejour('fictif-lea', 'fictif-montreal');
    assert.equal(onglet.fenetre.appData.tripTitle, 'Hiver à Montréal (fictif)');
    onglet.modifier({ tripGroup: 'Montréal sans Firebase' });
    await onglet.app.changerSejour('fictif-lea', 'fictif-idees');
    assert.equal(onglet.fenetres.at(-1).title, 'Pas disponible sans réseau');
    assert.equal(onglet.fenetre.appData.tripTitle, 'Hiver à Montréal (fictif)', 'le séjour affiché ne change pas');
    // Rouvert sans réseau : le dernier séjour choisi revient.
    const encore = await ouvrirOnglet(navigateur, { panne });
    await encore.attendreMessage('Hors connexion : tes modifications partiront au retour du réseau.'); // une modification attend
    assert.equal(encore.fenetre.appData.tripTitle, 'Hiver à Montréal (fictif)');
    assert.equal(encore.fenetre.appData.tripGroup, 'Montréal sans Firebase');
    panne.active = false;
    encore.fenetre.dispatchEvent({ type: 'online' });
    await attendreQue('Montréal enregistré', () => enLigne(encore, 'userTrips/fictif-lea/trips/fictif-montreal').tripGroup === 'Montréal sans Firebase', encore, 8000);
    await attendreQue('Marseille enregistré', () => enLigne(encore, 'userTrips/fictif-yanis/trips/fictif-marseille').tripGroup === 'Marseille sans Firebase', encore, 8000);
    assert.equal(encore.messages.some(message => /Deux versions|Choisis/.test(message)), false, 'aucune question');
});

test('hors ligne complet — déconnexion avec « Effacer aussi mes séjours » : les copies gardées partent aussi', async () => {
    const lea = await leaAvecCopies(creerNavigateur());
    lea.fenetre.getReadyDialogs.askConfirm = async options => { lea.fenetres.push(options); return { checked: true }; };
    await lea.app.seDeconnecterDepuisReglages();
    await attendreQue('copies effacées', () => !AUTRES.some(([proprietaire, sejour]) => lea.localStorage.getItem(COPIE(proprietaire, sejour))), lea);
});

// --- Votes du groupe (20/12/2026) : deux bulletins posés en même temps sont réunis, sans question ---

test('votes — Léa et Yanis votent au même moment sur la Bretagne : les deux bulletins arrivent en ligne, sans question', async () => {
    const navigateur = creerNavigateur();
    const lea = await connecterLea(navigateur);
    const vote = { id: 'vote-diner', question: 'Dîner du samedi (fictif)', options: [{ id: 'a', texte: 'Crêperie du port' }, { id: 'b', texte: 'Fruits de mer' }], at: '2026-12-20T10:00:00.000Z' };
    lea.modifier({ votes: [vote], voteBallots: [] });
    await attendreQue('vote en ligne', () => enLigne(lea, 'userTrips/fictif-lea').votes?.length === 1, lea);
    const yanis = await ouvrirOnglet(navigateur, { adresse: 'http://127.0.0.1:8010/?fictif-compte=yanis' });
    await attendreQue('Yanis connecté', () => yanis.sejoursPublies()?.trips.length === 2 && !yanis.sejoursPublies().loading, yanis);
    await yanis.app.changerSejour('fictif-lea', 'legacy');
    await attendreQue('vote reçu chez Yanis', () => yanis.app.etat().syncReady && yanis.fenetre.appData.votes?.length === 1, yanis);
    const [cleLea, cleYanis] = [lea, yanis].map(onglet => onglet.fenetre.getReadyTrips.archiveKey());
    assert.ok(cleLea && cleYanis && cleLea !== cleYanis, 'une empreinte par compte');
    assert.doesNotMatch(cleLea + cleYanis, /lea|yanis|@/, 'ni nom ni adresse');
    const bulletin = (cle, option) => ({ id: `vote-diner:${cle}`, vote: 'vote-diner', voter: cle, option });
    lea.modifier({ voteBallots: [...(lea.fenetre.appData.voteBallots || []), bulletin(cleLea, 'a')] });
    yanis.modifier({ voteBallots: [...(yanis.fenetre.appData.voteBallots || []), bulletin(cleYanis, 'b')] });
    await attendreQue('les deux bulletins en ligne', () => enLigne(lea, 'userTrips/fictif-lea').voteBallots?.length === 2, lea, 8000);
    assert.deepEqual(enLigne(lea, 'userTrips/fictif-lea').voteBallots.map(item => item.option).sort(), ['a', 'b']);
    await attendreQue('Léa voit les deux', () => lea.fenetre.appData.voteBallots?.length === 2, lea, 8000);
    for (const onglet of [lea, yanis]) assert.equal(onglet.messages.some(message => /Deux versions|Choisis/.test(message)), false, 'aucune question');
});

test('Jules : le séjour partagé dont le document n’existe plus est signalé', async () => {
    const onglet = await ouvrirOnglet(creerNavigateur(), { adresse: 'http://127.0.0.1:8010/?fictif-compte=jules' });
    await onglet.attendreMessage('Ce séjour partagé n’existe plus.');
    assert.deepEqual(onglet.sejoursPublies().selected, { ownerUid: 'fictif-yanis', tripId: 'fictif-supprime' });
    assert.equal(onglet.sejoursPublies().missing, true);
    assert.equal(onglet.element('cloud-upload-local').hidden, true, 'on ne propose pas de le recréer (T35)');
});

test('T1 — Jules, dont le seul séjour a été supprimé, crée le sien', async () => {
    const onglet = await ouvrirOnglet(creerNavigateur(), { adresse: 'http://127.0.0.1:8010/?fictif-compte=jules', reponses: { texte: 'Mon voyage (fictif)' } });
    await onglet.attendreMessage('Ce séjour partagé n’existe plus.');
    await onglet.app.creerSejour();
    await attendreQue('séjour de Jules ouvert', () => onglet.app.etat().syncReady && onglet.fenetre.appData.tripTitle === 'Mon voyage (fictif)', onglet);
    assert.equal(onglet.app.etat().proprietaire, 'fictif-jules');
    assert.equal(onglet.base().documents['userTrips/fictif-yanis/trips/fictif-supprime'], undefined, 'rien n’est recréé chez Yanis');
});

test('deux onglets : Yanis modifie le séjour A, Léa reçoit la nouvelle version', async () => {
    const navigateur = creerNavigateur();
    const lea = await connecterLea(navigateur);
    const yanis = await ouvrirOnglet(navigateur, { adresse: 'http://127.0.0.1:8010/?fictif-compte=yanis' });
    await attendreQue('Yanis connecté', () => yanis.sejoursPublies()?.trips.length === 2 && !yanis.sejoursPublies().loading, yanis);
    await yanis.app.changerSejour('fictif-lea', 'legacy');
    await attendreQue('séjour A chez Yanis', () => yanis.app.etat().syncReady && yanis.fenetre.appData.tripTitle === 'Road trip en Bretagne (fictif)', yanis);
    yanis.modifier({ tripTitle: 'Road trip en Bretagne, version de Yanis (fictif)' });
    await yanis.attendreMessage(MESSAGES.synchro);
    await lea.attendreMessage(MESSAGES.autresMembres);
    assert.equal(lea.fenetre.appData.tripTitle, 'Road trip en Bretagne, version de Yanis (fictif)');
    assert.equal(lea.app.etat().utilisateur, 'fictif-lea');
});

test('hors connexion : la modification attend sur l’appareil, puis part au retour du réseau', async () => {
    const lea = await connecterLea(creerNavigateur());
    lea.fenetre.getreadyFictif.horsLigne(true);
    lea.modifier({ tripTitle: 'Bretagne hors ligne (fictif)' });
    await lea.attendreMessage('Synchronisation des modifications…');
    await attendre(150);
    assert.equal(lea.base().documents['userTrips/fictif-lea'].tripTitle, 'Road trip en Bretagne (fictif)', 'rien n’est parti');
    assert.equal(lea.messages.includes(MESSAGES.synchro), false);
    lea.fenetre.getreadyFictif.horsLigne(false);
    await lea.attendreMessage(MESSAGES.synchro);
    assert.equal(lea.base().documents['userTrips/fictif-lea'].tripTitle, 'Bretagne hors ligne (fictif)');
});

test('hors connexion dès l’ouverture : écran « Hors connexion », puis le séjour arrive au retour du réseau', async () => {
    const navigateur = creerNavigateur();
    const premier = await connecterLea(navigateur);
    premier.app.seDeconnecter();
    await premier.attendreMessage(MESSAGES.deconnecte);
    // Nouvel onglet de Léa, réseau coupé dès le départ : le séjour n'est pas dans le cache du SDK de cet onglet.
    const onglet = await ouvrirOnglet(navigateur, { adresse: 'http://127.0.0.1:8010/?fictif-compte=lea', reglages: { latence: 0, horsLigne: true } });
    await onglet.attendreMessage(MESSAGES.horsLigne);
    assert.equal(onglet.sejoursPublies().complete, false, 'liste des séjours incomplète hors connexion');
    assert.equal(onglet.app.etat().syncReady, false);
    onglet.fenetre.getreadyFictif.horsLigne(false);
    await attendreQue('séjour chargé au retour du réseau', () => onglet.app.etat().syncReady && onglet.statut() !== MESSAGES.horsLigne, onglet, 6000);
    assert.equal(onglet.fenetre.appData.tripTitle, 'Road trip en Bretagne (fictif)');
});

test('garde : sans la balise meta, sur un autre hôte ou avec ?fictif-panne=sdk, l’appli affiche « Connexion impossible pour le moment »', async () => {
    const adresses = [
        ['http://getready-app.github.io/', true],
        ['http://192.168.1.10:8010/', true],
        ['http://localhost.exemple.com:8010/', true],
        ['http://127.0.0.1:8010/', false],
        ['http://127.0.0.1:8010/?fictif-panne=sdk', true]
    ];
    for (const [adresse, meta] of adresses) {
        const onglet = await ouvrirOnglet(creerNavigateur(), { adresse, meta });
        await onglet.attendreMessage(MESSAGES.indisponible);
        assert.equal(onglet.magasin, null, `${adresse} : aucun magasin`);
        assert.equal(onglet.fenetre.getreadyFictif, undefined, `${adresse} : aucun outil`);
        assert.equal(onglet.localStorage.getItem(CLE_BASE), null, `${adresse} : aucune base créée`);
        assert.ok(onglet.erreursConsole.some(ligne => /Initialisation Firebase impossible/.test(ligne)));
    }
});

test('e-mail de confirmation : le site annonce aussi « Terminer la validation », demandé par la page de Firebase', async () => {
    const source = await readFile(new URL('../js/firebase-sync.js', import.meta.url), 'utf8');
    const consignes = source.match(/Touche le lien [^`']*/g) || [];
    assert.equal(consignes.length, 3);
    for (const consigne of consignes) assert.match(consigne, /Terminer la validation/);
});
