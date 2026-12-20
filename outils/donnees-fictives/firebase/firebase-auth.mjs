// Faux module « firebase-auth » (mode données fictives). Voir magasin.mjs pour le principe.
//
// Fonctions utilisées par js/firebase-sync.js : initializeAuth (et ses trois mémoires de connexion), onAuthStateChanged, signInWithEmailAndPassword,
// createUserWithEmailAndPassword, sendEmailVerification, sendPasswordResetEmail, signOut.
// Les comptes sont ceux de la base fictive (outils/donnees-fictives/donnees.mjs). Les erreurs ont les mêmes codes
// que le SDK 10 : l'appli affiche donc ses vrais messages (friendlyAuthError dans js/firebase-sync.js).
// Aucun e-mail n'est jamais envoyé. Aucune vraie adresse n'est acceptée : seulement @exemple.test.

import { DOMAINE_FICTIF } from '../donnees.mjs';
import { FirebaseError, appelerSansBloquer, attendre } from './magasin.mjs';

const FORMAT_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function erreurAuth(code) {
    return new FirebaseError(code, `Firebase: Error (${code}).`);
}

// Objet « utilisateur », avec les champs que lit l'appli (uid, email, displayName, emailVerified). Comme avec le vrai SDK,
// emailVerified ne change qu'après reload(), et le jeton garde l'ancienne valeur jusqu'à getIdToken(true).
const moteurs = new WeakMap();
const estConfirmee = compte => compte?.emailVerifie !== false; // comptes de départ, et bases créées avant M2

function creerUtilisateur(uid, compte, moteur) {
    let jetonConfirme = estConfirmee(compte);
    const utilisateur = {
        uid,
        email: compte.email,
        // null comme pour un vrai compte créé avec une adresse e-mail (lu par l'événement getready:user).
        displayName: compte.displayName ?? null,
        emailVerified: estConfirmee(compte),
        isAnonymous: false,
        photoURL: null,
        phoneNumber: null,
        providerId: 'firebase',
        tenantId: null,
        providerData: [{ providerId: 'password', uid: compte.email, email: compte.email, displayName: null, photoURL: null, phoneNumber: null }],
        async reload() {
            await moteur.verifier('reload', compte.email);
            utilisateur.emailVerified = estConfirmee(moteur.magasin.lireBase().comptes[uid]);
        },
        async getIdTokenResult() { return { claims: { email: compte.email, email_verified: jetonConfirme } }; },
        async getIdToken(renouveler = false) {
            if (renouveler) {
                await moteur.verifier('getIdToken', compte.email);
                jetonConfirme = estConfirmee(moteur.magasin.lireBase().comptes[uid]);
            }
            return `jeton-fictif-${uid}`;
        },
        toJSON() { return { uid, email: compte.email, displayName: compte.displayName ?? null }; }
    };
    moteurs.set(utilisateur, moteur);
    return utilisateur;
}

// Un « moteur » d'authentification par magasin (donc par onglet).
class MoteurAuth {
    constructor(magasin) {
        this.magasin = magasin;
        this.ecouteurs = new Set();
        this.utilisateur = this.lireUtilisateur();
        this.pretSignale = false;
        // Connexion ou déconnexion faite dans un autre onglet (session partagée, comme le vrai Firebase).
        magasin.surEvenement('session', () => this.relireSession());
        // Base remise à zéro : un compte créé pendant les essais peut avoir disparu.
        magasin.surEvenement('base', () => this.relireSession());
    }

    lireUtilisateur() {
        const uid = this.magasin.lireSession();
        return uid ? creerUtilisateur(uid, this.magasin.lireBase().comptes[uid], this) : null;
    }

    relireSession() {
        const uid = this.magasin.lireSession();
        if (uid !== (this.utilisateur?.uid ?? null)) this.changer(this.lireUtilisateur());
    }

    changer(utilisateur) {
        this.utilisateur = utilisateur;
        for (const ecouteur of [...this.ecouteurs]) appelerSansBloquer(ecouteur, utilisateur);
    }

    // Signal pour les tests du navigateur (Playwright) : html[data-fictif="pret"].
    signalerPret() {
        if (this.pretSignale) return;
        this.pretSignale = true;
        const racine = this.magasin.document?.documentElement;
        if (racine?.dataset) racine.dataset.fictif = 'pret';
    }

    // Contrôles communs, après le « temps réseau » : hors connexion, refus forcé, adresse invalide ou réservée.
    async verifier(operation, email) {
        await attendre(this.magasin.latenceActuelle);
        if (this.magasin.horsLigne) throw erreurAuth('auth/network-request-failed');
        const refus = this.magasin.refusPour(null, operation, 'auth');
        if (refus) throw erreurAuth(refus.code.startsWith('auth/') ? refus.code : `auth/${refus.code}`);
        if (!email) throw erreurAuth(operation === 'sendPasswordResetEmail' ? 'auth/missing-email' : 'auth/invalid-email');
        // Seul le domaine réservé aux essais est accepté : on ne tape jamais une vraie adresse ici.
        if (!FORMAT_EMAIL.test(email) || !email.endsWith(`@${DOMAINE_FICTIF}`)) throw erreurAuth('auth/invalid-email');
        const codeReserve = this.magasin.codeAdresseReservee(email);
        if (codeReserve) throw erreurAuth(codeReserve);
    }

    trouverUid(email) {
        const comptes = this.magasin.lireBase().comptes;
        return Object.keys(comptes).find(uid => comptes[uid].email === email) || null;
    }

    // Identifiant lisible et unique : nora@exemple.test → « fictif-nora » (puis « fictif-nora-2 »…).
    nouvelUid(email) {
        const comptes = this.magasin.lireBase().comptes;
        const nom = email.split('@')[0].normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
            .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'compte';
        let uid = `fictif-${nom}`;
        for (let numero = 2; comptes[uid]; numero += 1) uid = `fictif-${nom}-${numero}`;
        return uid;
    }

    connecterCompte(uid) {
        this.magasin.ecrireSession(uid);
        const utilisateur = this.lireUtilisateur();
        this.changer(utilisateur);
        return utilisateur;
    }
}

function moteurDe(auth) {
    if (!auth?._moteur) throw new FirebaseError('auth/argument-error', 'Firebase: Error (auth/argument-error).');
    return auth._moteur;
}

function normaliserEmail(email) {
    return String(email ?? '').trim().toLowerCase();
}

export function getAuth(app) {
    const magasin = app?._magasin;
    if (!magasin) throw new FirebaseError('auth/invalid-api-key', 'Firebase: Error (auth/invalid-api-key).');
    if (!magasin.moteurAuth) magasin.moteurAuth = new MoteurAuth(magasin);
    if (!magasin.instanceAuth) {
        const moteur = magasin.moteurAuth;
        magasin.instanceAuth = {
            app,
            name: app.name,
            languageCode: null,
            tenantId: null,
            settings: { appVerificationDisabledForTesting: false },
            get currentUser() { return moteur.utilisateur; }
        };
        Object.defineProperty(magasin.instanceAuth, '_moteur', { value: moteur });
    }
    return magasin.instanceAuth;
}

// Les trois mémoires de connexion du vrai SDK (des classes, là aussi). Ici, la session est gardée par magasin.mjs.
export class indexedDBLocalPersistence { static type = 'LOCAL'; }
export class browserLocalPersistence { static type = 'LOCAL'; }
export class browserSessionPersistence { static type = 'SESSION'; }

export function initializeAuth(app, _options) {
    return getAuth(app);
}

// Appelle « suivant » une première fois (un peu plus tard, comme le vrai SDK qui lit sa session),
// puis à chaque connexion ou déconnexion. Renvoie la fonction qui arrête l'écoute.
export function onAuthStateChanged(auth, suivantOuObservateur, _erreur, _fin) {
    const moteur = moteurDe(auth);
    const suivant = typeof suivantOuObservateur === 'function'
        ? suivantOuObservateur
        : suivantOuObservateur?.next?.bind(suivantOuObservateur);
    let actif = true;
    const ecouteur = utilisateur => { if (actif) suivant?.(utilisateur); };
    setTimeout(() => {
        if (!actif) return;
        appelerSansBloquer(suivant, moteur.utilisateur);
        moteur.ecouteurs.add(ecouteur);
        moteur.signalerPret();
    }, 0);
    return () => {
        actif = false;
        moteur.ecouteurs.delete(ecouteur);
    };
}

export async function signInWithEmailAndPassword(auth, email, motDePasse) {
    const moteur = moteurDe(auth);
    const adresse = normaliserEmail(email);
    await moteur.verifier('signInWithEmailAndPassword', adresse);
    if (!motDePasse) throw erreurAuth('auth/missing-password');
    const uid = moteur.trouverUid(adresse);
    // Adresse inconnue ou mauvais mot de passe : même code, comme le SDK 10 (protection contre l'énumération).
    if (!uid || moteur.magasin.lireBase().comptes[uid].motDePasse !== motDePasse) throw erreurAuth('auth/invalid-credential');
    const user = moteur.connecterCompte(uid);
    return { user, providerId: null, operationType: 'signIn' };
}

export async function createUserWithEmailAndPassword(auth, email, motDePasse) {
    const moteur = moteurDe(auth);
    const adresse = normaliserEmail(email);
    await moteur.verifier('createUserWithEmailAndPassword', adresse);
    if (!motDePasse) throw erreurAuth('auth/missing-password');
    if (String(motDePasse).length < 6) throw erreurAuth('auth/weak-password');
    if (moteur.trouverUid(adresse)) throw erreurAuth('auth/email-already-in-use');
    const uid = moteur.nouvelUid(adresse);
    moteur.magasin.modifierBase(base => {
        base.comptes[uid] = { email: adresse, motDePasse: String(motDePasse), displayName: null, emailVerifie: false };
    });
    const user = moteur.connecterCompte(uid);
    return { user, providerId: null, operationType: 'signIn' };
}

// Ne fait rien d'autre qu'attendre : aucun e-mail n'est envoyé (une ligne dans la console le rappelle).
// Comme le SDK 10, la réponse est la même que l'adresse ait un compte ou non.
export async function sendPasswordResetEmail(auth, email) {
    const moteur = moteurDe(auth);
    const adresse = normaliserEmail(email);
    await moteur.verifier('sendPasswordResetEmail', adresse);
    moteur.magasin.console.info(`[Données fictives] Mot de passe oublié pour ${adresse} : aucun e-mail n’est envoyé, rien n’est changé.`);
}

// Aucun e-mail n'est envoyé : la console donne l'adresse à ouvrir pour faire comme si on touchait le lien reçu.
export async function sendEmailVerification(utilisateur) {
    const moteur = moteurs.get(utilisateur);
    if (!moteur) throw erreurAuth('auth/argument-error');
    await moteur.verifier('sendEmailVerification', utilisateur.email);
    const nom = encodeURIComponent(utilisateur.email.split('@')[0]);
    moteur.magasin.console.info(`[Données fictives] Confirmation de ${utilisateur.email} : aucun e-mail n’est envoyé. Pour faire comme si : ouvre /?fictif-confirmer=${nom} dans un autre onglet, ou tape getreadyFictif.confirmerEmail('${nom}').`);
}

// Suppression du compte : mot de passe redemandé, puis compte effacé de la base fictive et session fermée.
export class EmailAuthProvider {
    static credential(email, motDePasse) { return { providerId: 'password', email: normaliserEmail(email), motDePasse }; }
}

export async function reauthenticateWithCredential(utilisateur, justificatif) {
    const moteur = moteurs.get(utilisateur);
    if (!moteur) throw erreurAuth('auth/argument-error');
    await moteur.verifier('reauthenticateWithCredential', justificatif.email);
    const compte = moteur.magasin.lireBase().comptes[utilisateur.uid];
    if (!compte || compte.email !== justificatif.email || compte.motDePasse !== justificatif.motDePasse) throw erreurAuth('auth/invalid-credential');
    return { user: utilisateur, providerId: null, operationType: 'reauthenticate' };
}

export async function deleteUser(utilisateur) {
    const moteur = moteurs.get(utilisateur);
    if (!moteur) throw erreurAuth('auth/argument-error');
    await moteur.verifier('deleteUser', utilisateur.email);
    moteur.magasin.modifierBase(base => { delete base.comptes[utilisateur.uid]; });
    moteur.magasin.ecrireSession(null);
    moteur.changer(null);
}

export async function signOut(auth) {
    const moteur = moteurDe(auth);
    moteur.magasin.ecrireSession(null);
    moteur.changer(null);
}
