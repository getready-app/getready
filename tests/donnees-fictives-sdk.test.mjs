// Faux SDK Firebase du mode « données fictives » (outils/donnees-fictives/firebase/) : couverture des fonctions
// utilisées par js/firebase-sync.js, garde-fous, connexion, Firestore et contrat partagé avec l'émulateur.
// Sans réseau : tout tourne en mémoire.
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import test from 'node:test';

import * as appFictif from '../outils/donnees-fictives/firebase/firebase-app.mjs';
import * as authFictif from '../outils/donnees-fictives/firebase/firebase-auth.mjs';
import * as firestoreFictif from '../outils/donnees-fictives/firebase/firebase-firestore.mjs';
import {
    CLE_BASE,
    CLE_REGLAGES,
    CLE_SESSION,
    LATENCE_PAR_DEFAUT,
    creerEnvironnementMemoire,
    creerMagasin,
    creerStockageMemoire,
    decoder,
    encoder,
    verifierEnvironnement
} from '../outils/donnees-fictives/firebase/magasin.mjs';
import { MOT_DE_PASSE_FICTIF } from '../outils/donnees-fictives/donnees.mjs';
import { CHEMIN_REFUSE, scenariosContrat } from './emulator/contrat-faux-sdk.test.mjs';

const syncSource = await readFile(new URL('../js/firebase-sync.js', import.meta.url), 'utf8');
const DOSSIER_FAUX = new URL('../outils/donnees-fictives/firebase/', import.meta.url);
const attendre = ms => new Promise(resoudre => setTimeout(resoudre, ms));

async function attendreQue(description, condition, delai = 3000) {
    const limite = Date.now() + delai;
    while (!(await condition())) {
        if (Date.now() > limite) throw new Error(`Délai dépassé : ${description}`);
        await attendre(5);
    }
}

// Un onglet : un magasin, avec les faux modules branchés dessus.
function ouvrirOnglet({ stockage = creerStockageMemoire().onglet(), latence = 0, adresse, console: consoleOnglet } = {}) {
    const environnement = creerEnvironnementMemoire({ stockage, latence, adresse });
    if (consoleOnglet) environnement.console = consoleOnglet;
    const magasin = creerMagasin(environnement);
    const app = appFictif.initializeApp({ projectId: 'ignore' }, { magasin });
    return { environnement, magasin, app, auth: authFictif.getAuth(app), db: firestoreFictif.getFirestore(app) };
}

// --- Couverture : tout ce que js/firebase-sync.js appelle existe dans le faux ---

test('chaque fonction du SDK appelée par js/firebase-sync.js existe dans le faux module correspondant', () => {
    const modules = { appSdk: appFictif, authSdk: authFictif, firestoreSdk: firestoreFictif };
    const utilises = new Set([...syncSource.matchAll(/\b(appSdk|authSdk|firestoreSdk)\??\.([A-Za-z_$][\w$]*)/g)].map(m => `${m[1]}.${m[2]}`));
    assert.ok(utilises.size >= 22, `au moins 22 fonctions relevées (trouvées : ${utilises.size})`);
    for (const nom of ['authSdk.signOut', 'firestoreSdk.Timestamp', 'firestoreSdk.writeBatch', 'firestoreSdk.getDocFromServer']) {
        assert.ok(utilises.has(nom), `${nom} est bien relevé`);
    }
    const manquants = [...utilises].filter(nom => {
        const [module, fonction] = nom.split('.');
        return typeof modules[module][fonction] !== 'function';
    });
    assert.deepEqual(manquants, [], 'fonctions à ajouter au faux SDK (par exemple runTransaction en phase 2)');
    // Le chargement du SDK passe par trois import() vers vendor/, que l'import map du serveur redirige.
    assert.equal([...syncSource.matchAll(/import\(`\$\{FIREBASE_BASE\}\/firebase-(app|auth|firestore)\.js`\)/g)].length, 3);
});

test('les faux modules n’utilisent aucun moyen d’envoyer des données sur le réseau', async () => {
    const fichiers = (await readdir(DOSSIER_FAUX)).filter(nom => nom.endsWith('.mjs'));
    assert.deepEqual(fichiers.sort(), ['firebase-app.mjs', 'firebase-auth.mjs', 'firebase-firestore.mjs', 'magasin.mjs']);
    for (const fichier of fichiers) {
        const texte = await readFile(new URL(fichier, DOSSIER_FAUX), 'utf8');
        assert.doesNotMatch(texte, /\bfetch\s*\(|XMLHttpRequest|WebSocket|sendBeacon|EventSource|importScripts/, `${fichier} : aucune requête réseau`);
        assert.doesNotMatch(texte, /https?:\/\/(?!127\.0\.0\.1[:/]|localhost[:/]|\[::1\])/, `${fichier} : aucune adresse Internet`);
        assert.doesNotMatch(texte, /\bimport\s*\(/, `${fichier} : aucun chargement dynamique`);
        assert.doesNotMatch(texte, /firebaseio|googleapis|gstatic\.com|workers\.dev|allorigins/, `${fichier} : aucun service en ligne`);
    }
});

// --- Garde : le faux ne démarre que sur la page du serveur local ---

test('la garde refuse tout hôte non local, y compris ceux du Worker de vols, et une page sans la balise meta', async () => {
    const wrangler = await readFile(new URL('../flight-api/wrangler.toml', import.meta.url), 'utf8');
    const origines = wrangler.match(/ALLOWED_ORIGINS\s*=\s*"([^"]*)"/)[1].split(',').map(origine => new URL(origine.trim()).hostname);
    const hotesEnLigne = origines.filter(hote => !['localhost', '127.0.0.1'].includes(hote));
    assert.ok(hotesEnLigne.length >= 2, 'les hôtes publics du Worker sont bien relevés');
    for (const hote of [...hotesEnLigne, 'getready-app.github.io', '192.168.1.10', 'localhost.exemple.com', '127.0.0.2', '0.0.0.0', 'exemple.test']) {
        const environnement = creerEnvironnementMemoire({ adresse: `http://${hote}:8010/` });
        assert.throws(() => creerMagasin(environnement), /Démarrage refusé/, `hôte refusé : ${hote}`);
        assert.equal(environnement.fenetre.getreadyFictif, undefined, 'aucun outil installé');
    }
    for (const adresse of ['http://127.0.0.1:8010/', 'http://localhost:8010/', 'http://[::1]:8010/']) {
        assert.doesNotThrow(() => verifierEnvironnement(creerEnvironnementMemoire({ adresse })), adresse);
        assert.throws(() => creerMagasin(creerEnvironnementMemoire({ adresse, meta: false })), /balise meta/, `${adresse} sans la balise meta`);
    }
    assert.throws(() => appFictif.initializeApp({}), /navigateur|Démarrage refusé/, 'sans magasin ni navigateur, rien ne démarre');
});

test('?fictif-panne=sdk fait échouer le démarrage ; ?fictif-latence et ?fictif-compte sont lus puis retirés de l’adresse', () => {
    assert.throws(() => creerMagasin(creerEnvironnementMemoire({ adresse: 'http://127.0.0.1:8010/?fictif-panne=sdk' })), /Panne du SDK simulée/);
    const environnement = creerEnvironnementMemoire({ adresse: 'http://127.0.0.1:8010/?invite=abc&fictif-latence=40&fictif-compte=L%C3%A9a' });
    const magasin = creerMagasin(environnement);
    assert.equal(magasin.latenceActuelle, 40);
    assert.equal(environnement.fenetre.getreadyFictif.compteActif().uid, 'fictif-lea', 'prénom avec accent reconnu');
    assert.equal(environnement.location.href, 'http://127.0.0.1:8010/?invite=abc', 'seuls les paramètres fictif-* sont retirés');
    assert.equal(JSON.parse(environnement.stockageSession.getItem(CLE_REGLAGES)).latence, 40, 'latence gardée pour l’onglet');
    assert.equal(environnement.stockage.getItem(CLE_SESSION), null, 'session propre à l’onglet (sessionStorage)');
    assert.equal(creerMagasin(creerEnvironnementMemoire()).latenceActuelle, 0, 'latence de l’environnement de test');
    assert.equal(LATENCE_PAR_DEFAUT, 150);
});

// --- Base et outils ---

test('la base est créée au premier démarrage, et ?fictif-reset=1 la remet à zéro avec les données de l’appli', () => {
    const stockage = creerStockageMemoire().onglet();
    const { magasin } = ouvrirOnglet({ stockage });
    const base = JSON.parse(stockage.getItem(CLE_BASE));
    assert.equal(base.version, 1);
    assert.ok(base.documents['userTrips/fictif-lea']);
    magasin.modifierBase(b => { delete b.documents['userTrips/fictif-lea']; });
    stockage.setItem('voyage_data', '{}');
    stockage.setItem('getready_active_trip_fictif-lea', '"x"');
    stockage.setItem('autre_cle', 'gardée');
    ouvrirOnglet({ stockage, adresse: 'http://127.0.0.1:8010/?fictif-reset=1' });
    assert.ok(JSON.parse(stockage.getItem(CLE_BASE)).documents['userTrips/fictif-lea'], 'séjour revenu');
    assert.equal(stockage.getItem('voyage_data'), null);
    assert.equal(stockage.getItem('getready_active_trip_fictif-lea'), null);
    assert.equal(stockage.getItem('autre_cle'), 'gardée', 'seules les clés de l’appli sont effacées');
    stockage.setItem(CLE_BASE, '{"version":0}');
    ouvrirOnglet({ stockage });
    assert.equal(JSON.parse(stockage.getItem(CLE_BASE)).version, 1, 'une base d’un ancien format est recréée');
});

test('window.getreadyFictif : latence, hors ligne, refus, compte actif, état et remise à zéro', async () => {
    const onglet = ouvrirOnglet();
    const outil = onglet.environnement.fenetre.getreadyFictif;
    assert.equal(Object.isFrozen(outil), true);
    assert.equal(outil.latence(25), 25);
    assert.throws(() => outil.latence(-1));
    const evenements = [];
    onglet.environnement.fenetre.addEventListener('online', () => evenements.push('online'));
    onglet.environnement.fenetre.addEventListener('offline', () => evenements.push('offline'));
    assert.equal(outil.horsLigne(true), true);
    assert.equal(outil.horsLigne(false), false);
    assert.deepEqual(evenements, ['offline', 'online']);
    assert.equal(outil.compteActif(), null);
    await authFictif.signInWithEmailAndPassword(onglet.auth, 'yanis@exemple.test', MOT_DE_PASSE_FICTIF);
    assert.deepEqual(outil.compteActif(), { uid: 'fictif-yanis', email: 'yanis@exemple.test' });
    const annuler = outil.refuser({ operation: 'getDoc' });
    assert.equal(outil.etat().refusForces, 1);
    annuler();
    assert.equal(outil.etat().refusForces, 0);
    onglet.magasin.modifierBase(base => { base.documents['contrat/temporaire'] = { a: 1 }; });
    assert.equal(outil.reinitialiser(), 'Base fictive remise à zéro.');
    assert.equal(onglet.magasin.documentServeur('contrat/temporaire'), null);
    assert.equal(outil.compteActif(), null, 'après remise à zéro, personne n’est connecté');
});

test('rechargement de l’onglet : latence et hors connexion restent actifs, les refus forcés sont perdus', () => {
    // Ce que dit le mode d'emploi (constat fidelite-F3) : latence et hors connexion sont gardés dans le
    // sessionStorage de l'onglet ; les règles de refuser() vivent seulement en mémoire.
    const stockage = creerStockageMemoire().onglet();
    const stockageSession = creerStockageMemoire().onglet();
    const premier = creerMagasin(creerEnvironnementMemoire({ adresse: 'http://127.0.0.1:8010/?fictif-latence=3000', stockage, stockageSession }));
    premier.definirHorsLigne(true);
    premier.refuser({ operation: 'setDoc' });
    assert.equal(premier.environnement.fenetre.getreadyFictif.etat().refusForces, 1);

    // Même onglet rechargé, sans le paramètre dans l'adresse.
    const recharge = creerMagasin(creerEnvironnementMemoire({ adresse: 'http://127.0.0.1:8010/', stockage, stockageSession }));
    assert.deepEqual(recharge.environnement.fenetre.getreadyFictif.etat(), { latence: 3000, horsLigne: true, refusForces: 0, sessionPropreAOnglet: false });
    // Pour revenir à la normale sans remise à zéro : latence(150) et horsLigne(false).
    recharge.environnement.fenetre.getreadyFictif.latence(LATENCE_PAR_DEFAUT);
    recharge.environnement.fenetre.getreadyFictif.horsLigne(false);
    const encore = creerMagasin(creerEnvironnementMemoire({ adresse: 'http://127.0.0.1:8010/', stockage, stockageSession }));
    assert.equal(encore.latenceActuelle, LATENCE_PAR_DEFAUT);
    assert.equal(encore.horsLigne, false);
});

test('les dates (Timestamp) passent par la base JSON et reviennent en vrais Timestamp ; les clés sont triées', () => {
    const quand = new Date('2027-03-04T05:06:07.089Z');
    const encode = encoder({ z: 1, a: { y: firestoreFictif.Timestamp.fromDate(quand), b: [1, { c: null }] }, n: Number.NaN });
    const texte = JSON.stringify(encode);
    const relu = decoder(JSON.parse(texte));
    assert.deepEqual(Object.keys(relu), ['a', 'n', 'z']);
    assert.ok(relu.a.y instanceof firestoreFictif.Timestamp);
    assert.equal(relu.a.y.toMillis(), quand.getTime());
    assert.equal(relu.a.y.toDate().toISOString(), quand.toISOString());
    assert.ok(Number.isNaN(relu.n), 'NaN survit au JSON');
    assert.throws(() => encoder({ a: undefined }), error => error.code === 'invalid-argument');
    assert.throws(() => encoder({ liste: [firestoreFictif.serverTimestamp()] }), error => error.code === 'invalid-argument');
    assert.doesNotThrow(() => encoder({ liste: [{ sous: [1, 2] }] }), 'un tableau dans un objet dans un tableau est permis');
});

// --- Connexion (faux Auth) ---

test('connexion : codes d’erreur du SDK 10 pour chaque cas, puis réussite', async () => {
    const { auth, magasin } = ouvrirOnglet();
    const cas = [
        ['lea@exemple.test', 'mauvais', 'auth/invalid-credential'],
        ['inconnu@exemple.test', MOT_DE_PASSE_FICTIF, 'auth/invalid-credential'],
        ['pas-une-adresse', MOT_DE_PASSE_FICTIF, 'auth/invalid-email'],
        ['lea@exemple.org', MOT_DE_PASSE_FICTIF, 'auth/invalid-email'],
        ['', MOT_DE_PASSE_FICTIF, 'auth/invalid-email'],
        ['lea@exemple.test', '', 'auth/missing-password'],
        ['reseau@exemple.test', MOT_DE_PASSE_FICTIF, 'auth/network-request-failed'],
        ['bloque@exemple.test', MOT_DE_PASSE_FICTIF, 'auth/too-many-requests']
    ];
    for (const [email, motDePasse, code] of cas) {
        await assert.rejects(authFictif.signInWithEmailAndPassword(auth, email, motDePasse), erreur => erreur.code === code && erreur.name === 'FirebaseError', `${email} → ${code}`);
    }
    magasin.definirHorsLigne(true);
    await assert.rejects(authFictif.signInWithEmailAndPassword(auth, 'lea@exemple.test', MOT_DE_PASSE_FICTIF), erreur => erreur.code === 'auth/network-request-failed');
    magasin.definirHorsLigne(false);
    const resultat = await authFictif.signInWithEmailAndPassword(auth, '  LEA@exemple.test ', MOT_DE_PASSE_FICTIF);
    assert.equal(resultat.user.uid, 'fictif-lea');
    assert.equal(resultat.user.email, 'lea@exemple.test');
    assert.equal(resultat.user.displayName, null);
    assert.equal(auth.currentUser, resultat.user);
});

test('création de compte : adresse @exemple.test seulement, mot de passe de 6 caractères, adresse déjà utilisée', async () => {
    const { auth, magasin } = ouvrirOnglet();
    await assert.rejects(authFictif.createUserWithEmailAndPassword(auth, 'nora@gmail.com', MOT_DE_PASSE_FICTIF), e => e.code === 'auth/invalid-email', 'jamais une vraie adresse');
    await assert.rejects(authFictif.createUserWithEmailAndPassword(auth, 'nora@exemple.test', '12345'), e => e.code === 'auth/weak-password');
    await assert.rejects(authFictif.createUserWithEmailAndPassword(auth, 'lea@exemple.test', MOT_DE_PASSE_FICTIF), e => e.code === 'auth/email-already-in-use');
    await assert.rejects(authFictif.createUserWithEmailAndPassword(auth, 'bloque@exemple.test', MOT_DE_PASSE_FICTIF), e => e.code === 'auth/too-many-requests');
    const { user } = await authFictif.createUserWithEmailAndPassword(auth, 'Nora@exemple.test', '123456');
    assert.equal(user.uid, 'fictif-nora');
    assert.equal(user.email, 'nora@exemple.test');
    assert.deepEqual(magasin.lireBase().comptes['fictif-nora'], { email: 'nora@exemple.test', motDePasse: '123456', displayName: null, emailVerifie: false });
    await authFictif.signOut(auth);
    const { user: autre } = await authFictif.createUserWithEmailAndPassword(auth, 'nora.bis@exemple.test', '123456');
    assert.equal(autre.uid, 'fictif-nora-bis');
    await authFictif.signOut(auth);
    await authFictif.signInWithEmailAndPassword(auth, 'nora@exemple.test', '123456');
    assert.equal(auth.currentUser.uid, 'fictif-nora');
});

test('mot de passe oublié : rien n’est envoyé (une ligne dans la console), mêmes erreurs d’adresse', async () => {
    const lignes = [];
    const consoleOnglet = { info: (...args) => lignes.push(args.join(' ')), warn() {}, error() {}, log() {} };
    const { auth } = ouvrirOnglet({ console: consoleOnglet });
    await authFictif.sendPasswordResetEmail(auth, 'lea@exemple.test');
    await authFictif.sendPasswordResetEmail(auth, 'inconnu@exemple.test');
    assert.equal(lignes.length, 2);
    assert.match(lignes[0], /aucun e-mail n’est envoyé/);
    await assert.rejects(authFictif.sendPasswordResetEmail(auth, 'lea@exemple.org'), e => e.code === 'auth/invalid-email');
    await assert.rejects(authFictif.sendPasswordResetEmail(auth, ''), e => e.code === 'auth/missing-email');
    await assert.rejects(authFictif.sendPasswordResetEmail(auth, 'reseau@exemple.test'), e => e.code === 'auth/network-request-failed');
});

test('onAuthStateChanged : premier rappel un peu plus tard, signal « prêt », connexion et déconnexion annoncées', async () => {
    const { auth, environnement } = ouvrirOnglet();
    const recus = [];
    const arreter = authFictif.onAuthStateChanged(auth, utilisateur => recus.push(utilisateur?.uid ?? null));
    assert.deepEqual(recus, [], 'jamais pendant l’appel');
    assert.equal(environnement.document.documentElement.dataset.fictif, undefined);
    await attendreQue('premier rappel', () => recus.length === 1);
    assert.equal(environnement.document.documentElement.dataset.fictif, 'pret');
    await authFictif.signInWithEmailAndPassword(auth, 'sami@exemple.test', MOT_DE_PASSE_FICTIF);
    await authFictif.signOut(auth);
    assert.deepEqual(recus, [null, 'fictif-sami', null]);
    arreter();
    await authFictif.signInWithEmailAndPassword(auth, 'sami@exemple.test', MOT_DE_PASSE_FICTIF);
    assert.equal(recus.length, 3, 'plus rien après l’arrêt de l’écoute');
});

test('session : retrouvée au rechargement et partagée entre onglets ; ?fictif-compte donne une session à l’onglet', async () => {
    const navigateur = creerStockageMemoire();
    const premier = ouvrirOnglet({ stockage: navigateur.onglet() });
    await authFictif.signInWithEmailAndPassword(premier.auth, 'lea@exemple.test', MOT_DE_PASSE_FICTIF);

    // Rechargement (même stockage) : Léa est toujours connectée.
    const recharge = ouvrirOnglet({ stockage: navigateur.onglet() });
    assert.equal(recharge.auth.currentUser.uid, 'fictif-lea');

    // Onglet avec sa propre session : Yanis.
    const ongletYanis = ouvrirOnglet({ stockage: navigateur.onglet(), adresse: 'http://127.0.0.1:8010/?fictif-compte=yanis' });
    assert.equal(ongletYanis.auth.currentUser.uid, 'fictif-yanis');
    const vuParYanis = [];
    authFictif.onAuthStateChanged(ongletYanis.auth, u => vuParYanis.push(u?.uid ?? null));
    const vuParLeRecharge = [];
    authFictif.onAuthStateChanged(recharge.auth, u => vuParLeRecharge.push(u?.uid ?? null));
    await attendreQue('premiers rappels', () => vuParYanis.length === 1 && vuParLeRecharge.length === 1);

    // Déconnexion dans le premier onglet : l'onglet rechargé (session partagée) le voit, pas celui de Yanis.
    await authFictif.signOut(premier.auth);
    await attendreQue('déconnexion vue par l’autre onglet', () => vuParLeRecharge.at(-1) === null);
    assert.deepEqual(vuParYanis, ['fictif-yanis']);
    assert.equal(ongletYanis.auth.currentUser.uid, 'fictif-yanis');

    // Compte inconnu : l'onglet démarre déconnecté, avec sa propre session.
    const avertissements = [];
    const environnement = creerEnvironnementMemoire({ stockage: navigateur.onglet(), adresse: 'http://127.0.0.1:8010/?fictif-compte=personne' });
    environnement.console = { warn: message => avertissements.push(message), info() {}, error() {}, log() {} };
    const magasin = creerMagasin(environnement);
    assert.equal(magasin.lireSession(), null);
    assert.equal(magasin.sessionPropreAOnglet(), true);
    assert.match(avertissements[0], /introuvable/);
});

// --- Firestore ---

test('chemins identiques aux vrais : doc, collection, collectionGroup ; segments vides ou impairs refusés', () => {
    const { db } = ouvrirOnglet();
    const ref = firestoreFictif.doc(db, 'userTrips', 'fictif-lea', 'trips', 'fictif-montreal');
    assert.equal(ref.path, 'userTrips/fictif-lea/trips/fictif-montreal');
    assert.equal(ref.id, 'fictif-montreal');
    assert.equal(ref.parent.path, 'userTrips/fictif-lea/trips');
    assert.equal(firestoreFictif.doc(db, 'tripInvites/abc').path, 'tripInvites/abc');
    assert.equal(firestoreFictif.collection(db, 'userTrips', 'fictif-lea', 'members').path, 'userTrips/fictif-lea/members');
    assert.equal(firestoreFictif.doc(firestoreFictif.collection(db, 'tripInvites')).id.length, 20, 'identifiant au hasard');
    assert.throws(() => firestoreFictif.doc(db, 'userTrips', ''), e => e.code === 'invalid-argument');
    assert.throws(() => firestoreFictif.doc(db, 'userTrips', undefined), e => e.code === 'invalid-argument');
    assert.throws(() => firestoreFictif.collection(db, 'userTrips', 'fictif-lea'), e => e.code === 'invalid-argument');
    assert.throws(() => firestoreFictif.where('uid', '>=', 'a'), e => e.code === 'unimplemented');
    assert.throws(() => firestoreFictif.collectionGroup(db, 'a/b'), e => e.code === 'invalid-argument');
});

test('séjours de Léa trouvés comme dans loadMemberships (collectionGroup members, chemins découpés)', async () => {
    const { db } = ouvrirOnglet();
    const fiches = await firestoreFictif.getDocs(firestoreFictif.query(
        firestoreFictif.collectionGroup(db, 'members'),
        firestoreFictif.where('uid', '==', 'fictif-lea')
    ));
    const sejours = [];
    fiches.forEach(fiche => {
        const segments = fiche.ref.path.split('/');
        sejours.push(`${fiche.data().ownerUid}:${segments.length >= 6 && segments[2] === 'trips' ? segments[3] : 'legacy'}`);
    });
    assert.deepEqual(sejours.sort(), ['fictif-lea:fictif-idees', 'fictif-lea:fictif-montreal', 'fictif-lea:legacy', 'fictif-yanis:fictif-marseille']);
    const invitation = await firestoreFictif.getDoc(firestoreFictif.doc(db, 'tripInvites', 'invitation-fictive-expiree'));
    assert.ok(invitation.data().expiresAt.toDate().getTime() < Date.now(), 'invitation expirée lue avec toDate()');
});

test('setDoc avec { merge: true } garde les autres champs et fusionne les sous-objets', async () => {
    const { db, magasin } = ouvrirOnglet();
    const ref = firestoreFictif.doc(db, 'contrat', 'fusion');
    await firestoreFictif.setDoc(ref, { a: 1, sous: { x: 1, y: 2 } });
    await firestoreFictif.setDoc(ref, { b: 2, sous: { y: 3 } }, { merge: true });
    assert.deepEqual(decoder(JSON.parse(magasin.documentServeur('contrat/fusion'))), { a: 1, b: 2, sous: { x: 1, y: 3 } });
    await firestoreFictif.setDoc(ref, { c: 3 });
    assert.deepEqual(decoder(JSON.parse(magasin.documentServeur('contrat/fusion'))), { c: 3 }, 'sans merge : tout est remplacé');
});

test('écoute refusée (refuser onSnapshot) : une seule erreur permission-denied, puis plus rien', async () => {
    const { db, magasin } = ouvrirOnglet({ latence: 2 });
    magasin.refuser({ chemin: 'userTrips/fictif-lea', operation: 'onSnapshot', fois: 1 });
    const evenements = [];
    firestoreFictif.onSnapshot(firestoreFictif.doc(db, 'userTrips', 'fictif-lea'), () => evenements.push('instantané'), erreur => evenements.push(erreur.code));
    await attendreQue('erreur d’écoute', () => evenements.length > 0);
    await attendre(20);
    assert.deepEqual(evenements, ['permission-denied']);
    // Comme le vrai SDK : l'écoute refusée est terminée. Une écriture de cet onglet sur le même document ne lui
    // envoie plus rien (sinon firebase-sync.js passerait de l'erreur à « synchronisé » ; constat fidelite-F2).
    await firestoreFictif.setDoc(firestoreFictif.doc(db, 'userTrips', 'fictif-lea'), { tripTitle: 'Après le refus (fictif)', data: {} });
    await attendre(20);
    assert.deepEqual(evenements, ['permission-denied'], 'rien après l’erreur, même l’écho d’une écriture');
    // fois: 1 : la règle a servi une fois, l'écoute suivante marche.
    firestoreFictif.onSnapshot(firestoreFictif.doc(db, 'userTrips', 'fictif-lea'), () => evenements.push('instantané'));
    await attendreQue('nouvelle écoute acceptée', () => evenements.includes('instantané'));
});

test('lectures refusées et chemins « …/* » : getDoc, getDocs, deleteDoc', async () => {
    const { db, magasin } = ouvrirOnglet();
    const annuler = magasin.refuser({ chemin: 'userTrips/fictif-lea/*', operation: 'lecture' });
    await assert.rejects(firestoreFictif.getDoc(firestoreFictif.doc(db, 'userTrips', 'fictif-lea')), e => e.code === 'permission-denied');
    await assert.rejects(firestoreFictif.getDoc(firestoreFictif.doc(db, 'userTrips', 'fictif-lea', 'members', 'fictif-lea')), e => e.code === 'permission-denied');
    assert.equal((await firestoreFictif.getDoc(firestoreFictif.doc(db, 'userTrips', 'fictif-yanis', 'trips', 'fictif-marseille'))).exists(), true);
    await assert.rejects(firestoreFictif.getDocs(firestoreFictif.collection(db, 'userTrips', 'fictif-lea', 'trips')), e => e.code === 'permission-denied');
    annuler();
    magasin.refuser({ operation: 'deleteDoc', code: 'unavailable' });
    await assert.rejects(firestoreFictif.deleteDoc(firestoreFictif.doc(db, 'tripInvites', 'invitation-fictive-valide')), e => e.code === 'unavailable');
    assert.ok(magasin.documentServeur('tripInvites/invitation-fictive-valide'), 'rien n’est supprimé');
});

test('hors ligne au démarrage : écoute depuis le cache (absent, fromCache), puis la vraie version au retour du réseau', async () => {
    const { db, magasin } = ouvrirOnglet({ latence: 2 });
    magasin.definirHorsLigne(true);
    await assert.rejects(firestoreFictif.getDoc(firestoreFictif.doc(db, 'userTrips', 'fictif-lea')), e => e.code === 'unavailable');
    const vide = await firestoreFictif.getDocs(firestoreFictif.collection(db, 'userTrips', 'fictif-lea', 'trips'));
    assert.equal(vide.size, 0);
    assert.equal(vide.metadata.fromCache, true);
    const recus = [];
    firestoreFictif.onSnapshot(firestoreFictif.doc(db, 'userTrips', 'fictif-lea'), instantane => recus.push({ existe: instantane.exists(), cache: instantane.metadata.fromCache }));
    await attendreQue('instantané hors ligne', () => recus.length === 1);
    assert.deepEqual(recus[0], { existe: false, cache: true });
    magasin.definirHorsLigne(false);
    await attendreQue('instantané du serveur', () => recus.length === 2);
    assert.deepEqual(recus[1], { existe: true, cache: false });
});

test('deux onglets : une écriture dans l’un arrive dans l’autre (événement storage), sauf hors ligne', async () => {
    const navigateur = creerStockageMemoire();
    const a = ouvrirOnglet({ stockage: navigateur.onglet(), latence: 2 });
    const b = ouvrirOnglet({ stockage: navigateur.onglet(), latence: 2 });
    const titres = [];
    firestoreFictif.onSnapshot(firestoreFictif.doc(b.db, 'userTrips', 'fictif-lea'), instantane => titres.push(instantane.data().tripTitle));
    await attendreQue('premier instantané', () => titres.length === 1);
    await firestoreFictif.setDoc(firestoreFictif.doc(a.db, 'userTrips', 'fictif-lea'), { tripTitle: 'Changé dans l’onglet A (fictif)', data: {} });
    await attendreQue('changement reçu', () => titres.at(-1) === 'Changé dans l’onglet A (fictif)');
    b.magasin.definirHorsLigne(true);
    await firestoreFictif.setDoc(firestoreFictif.doc(a.db, 'userTrips', 'fictif-lea'), { tripTitle: 'Pendant la coupure (fictif)', data: {} });
    await attendre(20);
    assert.equal(titres.at(-1), 'Changé dans l’onglet A (fictif)', 'hors ligne, rien n’arrive');
    b.magasin.definirHorsLigne(false);
    await attendreQue('rattrapage au retour du réseau', () => titres.at(-1) === 'Pendant la coupure (fictif)');
});

test('écoute d’une requête : docChanges ajoutés, modifiés, supprimés', async () => {
    const { db } = ouvrirOnglet({ latence: 1 });
    const membres = firestoreFictif.collection(db, 'userTrips', 'fictif-lea', 'members');
    const recus = [];
    firestoreFictif.onSnapshot(membres, instantane => recus.push(instantane.docChanges().map(c => `${c.type}:${c.doc.id}`).sort()));
    await attendreQue('premier instantané', () => recus.length === 1);
    assert.deepEqual(recus[0], ['added:fictif-lea', 'added:fictif-yanis']);
    await firestoreFictif.setDoc(firestoreFictif.doc(membres, 'fictif-sami'), { uid: 'fictif-sami', role: 'editor' });
    await firestoreFictif.deleteDoc(firestoreFictif.doc(membres, 'fictif-yanis'));
    await attendreQue('changements reçus', () => recus.flat().includes('removed:fictif-yanis'));
    assert.ok(recus.flat().includes('added:fictif-sami'));
});

test('latence : par défaut 150 ms, réglable ; l’écho local reste immédiat', async () => {
    const { db, magasin } = ouvrirOnglet({ latence: 120 });
    const ref = firestoreFictif.doc(db, 'contrat', 'lent');
    const recus = [];
    firestoreFictif.onSnapshot(ref, instantane => recus.push({ existe: instantane.exists(), enAttente: instantane.metadata.hasPendingWrites, t: Date.now() }));
    const debut = Date.now();
    const ecriture = firestoreFictif.setDoc(ref, { a: 1 });
    await attendreQue('écho', () => recus.length === 1);
    assert.equal(recus[0].enAttente, true);
    assert.ok(recus[0].t - debut < 60, 'écho sans attendre la latence');
    await ecriture;
    assert.ok(Date.now() - debut >= 110, 'la réponse du serveur attend la latence');
    assert.equal(magasin.latence(0), 0);
});

// --- Contrat partagé avec le vrai SDK (tests/emulator/contrat-faux-sdk.test.mjs) ---

for (const scenario of scenariosContrat) {
    test(`contrat (faux SDK) : ${scenario.nom}`, async () => {
        const onglet = ouvrirOnglet({ latence: 3 });
        onglet.magasin.refuser({ chemin: CHEMIN_REFUSE, operation: 'ecriture' });
        await scenario.executer({
            sdk: firestoreFictif,
            db: onglet.db,
            async preparer(chemin, donnees) {
                onglet.magasin.modifierBase(base => { base.documents[chemin] = encoder(donnees); });
            },
            async lireServeur(chemin) {
                const texte = onglet.magasin.documentServeur(chemin);
                return texte === null ? null : decoder(JSON.parse(texte));
            },
            async couperReseau() { onglet.magasin.definirHorsLigne(true); },
            async retablirReseau() { onglet.magasin.definirHorsLigne(false); }
        });
    });
}
