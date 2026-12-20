// Magasin du faux SDK Firebase (mode « données fictives », décision docs/decisions/0002-donnees-fictives.md).
//
// À quoi il sert : les trois faux modules (firebase-app.mjs, firebase-auth.mjs, firebase-firestore.mjs) remplacent
// le vrai SDK Firebase quand la page est servie par outils/donnees-fictives/serveur.mjs. Ils partagent ce magasin :
// - la base fictive (comptes et documents), gardée dans le localStorage du navigateur ;
// - la session (qui est connecté), partagée entre onglets comme le vrai Firebase, ou propre à un onglet ;
// - les réglages pour provoquer des cas difficiles : lenteur, hors connexion, refus forcés, panne ;
// - l'outil window.getreadyFictif, à utiliser dans la console du navigateur.
//
// IMPORTANT : AUCUNE RÈGLE D'ACCÈS n'est simulée (firestore.rules n'est pas lu). Avec ce faux SDK, tout compte peut
// lire et écrire n'importe quel document. Il sert au design et aux parcours, jamais à prouver la sécurité : cette
// preuve reste aux tests de l'émulateur (npm run test:emulator). Seul refuser() permet d'afficher les vrais
// messages de refus de l'appli.
//
// Ce fichier n'envoie rien sur le réseau : aucune requête, aucune adresse Internet.

import { ADRESSES_ERREURS, VERSION_BASE, creerBaseFictive } from '../donnees.mjs';

export const CLE_BASE = 'getready_fictif_base_v1';
export const CLE_SESSION = 'getready_fictif_session_v1';
// Réglages propres à l'onglet (sessionStorage) : latence et hors connexion.
export const CLE_REGLAGES = 'getready_fictif_reglages_v1';
export const LATENCE_PAR_DEFAUT = 150;
export const HOTES_LOCAUX = Object.freeze(['127.0.0.1', 'localhost', '[::1]', '::1']);
export const NOM_META = 'getready-donnees-fictives';
// Mode téléphone : le serveur écrit dans la page l'adresse Wi-Fi exacte qu'il a ouverte.
export const NOM_META_TELEPHONE = 'getready-telephone';
const ADRESSE_PRIVEE = /^(10\.\d{1,3}|172\.(1[6-9]|2\d|3[01])|192\.168)\.\d{1,3}\.\d{1,3}$/;
// Clés de l'appli effacées par reinitialiser() (toutes commencent par l'un de ces préfixes).
const PREFIXES_APPLI = ['getready_', 'voyage_', 'cap_commun_'];
const PREFIXE_CONSOLE = '[Données fictives]';

// --- Erreurs, dates Firestore et marqueur « heure du serveur » ---

// Même forme que les erreurs du vrai SDK : l'appli lit error.code ('permission-denied', 'auth/…').
export class FirebaseError extends Error {
    constructor(code, message) {
        super(message);
        this.name = 'FirebaseError';
        this.code = code;
    }
}

// Messages anglais du vrai SDK, pour que la console ressemble à celle du site en ligne.
const MESSAGES_FIRESTORE = {
    'permission-denied': 'Missing or insufficient permissions.',
    unavailable: 'Failed to get document because the client is offline.',
    'invalid-argument': 'Invalid argument.'
};

export function erreurFirestore(code, message = MESSAGES_FIRESTORE[code] || code) {
    return new FirebaseError(code, message);
}

// Date Firestore, comme Timestamp du vrai SDK (l'appli appelle expiresAt.toDate()).
export class Timestamp {
    constructor(seconds, nanoseconds) {
        if (!Number.isInteger(seconds) || !Number.isInteger(nanoseconds) || nanoseconds < 0 || nanoseconds >= 1e9) {
            throw erreurFirestore('invalid-argument', `Timestamp invalide : (${seconds}, ${nanoseconds}).`);
        }
        this.seconds = seconds;
        this.nanoseconds = nanoseconds;
    }

    static now() { return Timestamp.fromMillis(Date.now()); }
    static fromDate(date) { return Timestamp.fromMillis(date.getTime()); }
    static fromMillis(millisecondes) {
        const seconds = Math.floor(millisecondes / 1000);
        return new Timestamp(seconds, Math.floor((millisecondes - seconds * 1000) * 1e6));
    }

    toDate() { return new Date(this.toMillis()); }
    toMillis() { return this.seconds * 1000 + this.nanoseconds / 1e6; }
    isEqual(autre) { return autre instanceof Timestamp && autre.seconds === this.seconds && autre.nanoseconds === this.nanoseconds; }
    valueOf() { return `${String(this.seconds + 62135596800).padStart(12, '0')}.${String(this.nanoseconds).padStart(9, '0')}`; }
    toJSON() { return { seconds: this.seconds, nanoseconds: this.nanoseconds }; }
    toString() { return `Timestamp(seconds=${this.seconds}, nanoseconds=${this.nanoseconds})`; }
}

// Valeur spéciale renvoyée par serverTimestamp() : « mets ici l'heure du serveur au moment de l'écriture ».
export class FieldValue {
    constructor(methode) { this._methode = methode; }
    isEqual(autre) { return autre instanceof FieldValue && autre._methode === this._methode; }
}

// --- Conversion des données (appli → base JSON → appli) ---
//
// La base est du JSON simple. Trois valeurs y sont marquées :
// - { __type: 'Timestamp', seconds, nanoseconds } : une date Firestore ;
// - { __type: 'serverTimestamp' } : heure du serveur pas encore connue (écriture en attente) ;
// - { __type: 'Nombre', valeur: 'NaN' } : NaN ou Infinity, que JSON ne sait pas écrire.

function estObjetSimple(valeur) {
    return valeur !== null && typeof valeur === 'object' && !Array.isArray(valeur);
}

function estDate(valeur) {
    return Object.prototype.toString.call(valeur) === '[object Date]' && typeof valeur.getTime === 'function';
}

function donneeInvalide(message) {
    return erreurFirestore('invalid-argument', `Function setDoc() called with invalid data. ${message}`);
}

// Vérifie et convertit ce que l'appli écrit, comme le vrai SDK (qui refuse undefined et les tableaux dans un tableau).
export function encoder(valeur, chemin = '', { parentTableau = false, dansTableau = false } = {}) {
    if (valeur === null) return null;
    const type = typeof valeur;
    if (type === 'undefined') throw donneeInvalide(`Unsupported field value: undefined (found in field ${chemin || 'document'})`);
    if (type === 'string' || type === 'boolean') return valeur;
    if (type === 'number') return Number.isFinite(valeur) ? valeur : { __type: 'Nombre', valeur: String(valeur) };
    if (type === 'function' || type === 'symbol' || type === 'bigint') {
        throw donneeInvalide(`Unsupported field value: a ${type} (found in field ${chemin || 'document'})`);
    }
    if (valeur instanceof Timestamp) return { __type: 'Timestamp', seconds: valeur.seconds, nanoseconds: valeur.nanoseconds };
    if (valeur instanceof FieldValue) {
        if (dansTableau) throw donneeInvalide(`serverTimestamp() is not currently supported inside arrays (found in field ${chemin})`);
        return { __type: 'serverTimestamp' };
    }
    if (estDate(valeur)) return encoder(Timestamp.fromDate(valeur), chemin);
    if (Array.isArray(valeur)) {
        if (parentTableau) throw donneeInvalide(`Nested arrays are not supported (found in field ${chemin})`);
        return valeur.map((element, index) => encoder(element, `${chemin}[${index}]`, { parentTableau: true, dansTableau: true }));
    }
    const resultat = {};
    for (const cle of Object.keys(valeur)) {
        if (!cle) throw donneeInvalide(`Empty field name (found in field ${chemin || 'document'})`);
        resultat[cle] = encoder(valeur[cle], chemin ? `${chemin}.${cle}` : cle, { parentTableau: false, dansTableau });
    }
    return resultat;
}

// Reconstruit ce que l'appli lit : vraies dates Timestamp, null pour une heure du serveur encore inconnue,
// et clés triées, comme le site en ligne (Firestore ne garde pas l'ordre d'écriture des clés, M11).
// Chaque appel crée de nouveaux objets : l'appli peut modifier ce qu'elle reçoit sans toucher à la base.
export function decoder(valeur) {
    if (Array.isArray(valeur)) return valeur.map(decoder);
    if (estObjetSimple(valeur)) {
        if (valeur.__type === 'Timestamp') return new Timestamp(valeur.seconds, valeur.nanoseconds);
        if (valeur.__type === 'serverTimestamp') return null;
        if (valeur.__type === 'Nombre') return Number(valeur.valeur);
        const resultat = {};
        for (const cle of Object.keys(valeur).sort()) resultat[cle] = decoder(valeur[cle]);
        return resultat;
    }
    return valeur;
}

// Texte JSON aux clés triées : deux versions identiques donnent toujours le même texte.
export function texteStable(valeur) {
    return JSON.stringify(valeur, (_cle, element) => (estObjetSimple(element)
        ? Object.fromEntries(Object.keys(element).sort().map(cle => [cle, element[cle]]))
        : element));
}

// --- Garde : le faux SDK ne démarre que dans la page servie par le serveur local ---

export function verifierEnvironnement({ location, document } = {}) {
    const hote = location?.hostname;
    const telephone = document?.querySelector?.(`meta[name="${NOM_META_TELEPHONE}"]`);
    const hoteTelephone = telephone?.getAttribute?.('content') ?? telephone?.content;
    const surTelephone = Boolean(hote) && hote === hoteTelephone && ADRESSE_PRIVEE.test(hote);
    if (!HOTES_LOCAUX.includes(hote) && !surTelephone) {
        throw new Error(`${PREFIXE_CONSOLE} Démarrage refusé : le faux Firebase ne marche que sur 127.0.0.1, localhost ou [::1] (adresse actuelle : « ${hote ?? 'inconnue'} »).`);
    }
    const meta = document?.querySelector?.(`meta[name="${NOM_META}"]`);
    const contenu = meta?.getAttribute?.('content') ?? meta?.content;
    if (contenu !== '1') {
        throw new Error(`${PREFIXE_CONSOLE} Démarrage refusé : la page n’a pas été servie par le serveur des données fictives (balise meta « ${NOM_META} » absente).`);
    }
}

// En Wi-Fi simple (http), les navigateurs cachent crypto.randomUUID : sans lui, l'appli ne peut créer ni séjour ni
// invitation. Remplacé ici, dans le faux Firebase seulement : le vrai site est en https, où la fonction existe.
export function ajouterRandomUUID(crypto = globalThis.crypto) {
    if (!crypto?.getRandomValues || crypto.randomUUID) return;
    crypto.randomUUID = () => {
        const octets = crypto.getRandomValues(new Uint8Array(16));
        octets[6] = (octets[6] & 0x0f) | 0x40;
        octets[8] = (octets[8] & 0x3f) | 0x80;
        const texte = [...octets].map(octet => octet.toString(16).padStart(2, '0')).join('');
        return `${texte.slice(0, 8)}-${texte.slice(8, 12)}-${texte.slice(12, 16)}-${texte.slice(16, 20)}-${texte.slice(20)}`;
    };
}

// --- Stockage en mémoire, pour les tests Node (même interface que localStorage) ---
//
// creerStockageMemoire() imite le localStorage d'un navigateur : chaque onglet() en est une vue. Comme dans un vrai
// navigateur, une modification faite dans un onglet est signalée aux AUTRES onglets (événement « storage »).
export function creerStockageMemoire() {
    const valeurs = new Map();
    const vues = new Set();
    function signaler(auteur, cle) {
        for (const vue of vues) if (vue !== auteur) for (const rappel of vue._abonnes) rappel(cle);
    }
    function onglet() {
        const vue = {
            _abonnes: new Set(),
            get length() { return valeurs.size; },
            key(index) { return [...valeurs.keys()][index] ?? null; },
            getItem(cle) { return valeurs.has(String(cle)) ? valeurs.get(String(cle)) : null; },
            setItem(cle, valeur) { valeurs.set(String(cle), String(valeur)); signaler(vue, String(cle)); },
            removeItem(cle) { if (valeurs.delete(String(cle))) signaler(vue, String(cle)); },
            clear() { valeurs.clear(); signaler(vue, null); },
            surChangement(rappel) { vue._abonnes.add(rappel); return () => vue._abonnes.delete(rappel); }
        };
        vues.add(vue);
        return vue;
    }
    return { onglet, valeurs };
}

// Environnement complet en mémoire (adresse, balise meta, stockages, fenêtre) pour les tests Node.
export function creerEnvironnementMemoire({ adresse = 'http://127.0.0.1:8010/', meta = true, stockage, stockageSession, latence = 0, fenetre } = {}) {
    let href = adresse;
    const location = {
        get href() { return href; },
        set href(valeur) { href = String(valeur); },
        get hostname() { return new URL(href).hostname; },
        get search() { return new URL(href).search; },
        reload() {}
    };
    const ecouteurs = new Map();
    const fenetreMemoire = fenetre || {
        location,
        history: { state: null, replaceState(_etat, _titre, url) { href = new URL(String(url), href).toString(); } },
        addEventListener(type, rappel) { if (!ecouteurs.has(type)) ecouteurs.set(type, []); ecouteurs.get(type).push(rappel); },
        dispatchEvent(evenement) { for (const rappel of ecouteurs.get(evenement.type) || []) rappel(evenement); return true; }
    };
    const document = {
        documentElement: { dataset: {} },
        querySelector(selecteur) {
            return meta && selecteur === `meta[name="${NOM_META}"]` ? { getAttribute: nom => (nom === 'content' ? '1' : null) } : null;
        }
    };
    return {
        location: fenetre?.location || location,
        document,
        fenetre: fenetreMemoire,
        stockage: stockage || creerStockageMemoire().onglet(),
        stockageSession: stockageSession || creerStockageMemoire().onglet(),
        latence
    };
}

// --- Petits outils ---

export function attendre(millisecondes) {
    return new Promise(resoudre => setTimeout(resoudre, millisecondes));
}

// Lance une fonction juste après le code en cours (après les promesses déjà résolues).
export function plusTard(fonction) {
    setTimeout(fonction, 0);
}

// Erreur dans un écouteur de l'appli : elle est relancée à part, pour ne pas bloquer les autres écouteurs.
export function appelerSansBloquer(fonction, ...args) {
    try {
        fonction?.(...args);
    } catch (erreur) {
        queueMicrotask(() => { throw erreur; });
    }
}

function sansAccents(texte) {
    return String(texte).normalize('NFD').replace(/[̀-ͯ]/g, '');
}

function lireJson(stockage, cle) {
    try {
        return JSON.parse(stockage?.getItem(cle) ?? 'null');
    } catch {
        return null;
    }
}

function baseValide(base) {
    return estObjetSimple(base) && base.version === VERSION_BASE && estObjetSimple(base.comptes) && estObjetSimple(base.documents);
}

// Efface les clés de l'appli et la base fictive, puis écrit une base neuve (comme au premier lancement).
export function reinitialiserStockage(stockage, stockageSession, jour = new Date()) {
    const cles = [];
    for (let index = 0; index < stockage.length; index += 1) cles.push(stockage.key(index));
    for (const cle of cles) if (cle && PREFIXES_APPLI.some(prefixe => cle.startsWith(prefixe))) stockage.removeItem(cle);
    stockageSession?.removeItem?.(CLE_SESSION);
    stockageSession?.removeItem?.(CLE_REGLAGES);
    stockage.setItem(CLE_BASE, JSON.stringify(creerBaseFictive(jour)));
}

// --- Le magasin ---

export class Magasin {
    constructor(environnement) {
        verifierEnvironnement(environnement);
        this.environnement = environnement;
        this.stockage = environnement.stockage;
        this.stockageSession = environnement.stockageSession;
        this.location = environnement.location;
        this.document = environnement.document;
        this.fenetre = environnement.fenetre;
        this.console = environnement.console || console;
        this.regles = [];
        this.abonnes = new Map();
        this._texteBase = null;
        this._base = null;

        const url = new URL(this.location.href);
        const parametres = url.searchParams;
        // ?fictif-panne=sdk : le SDK « ne se charge pas », pour voir l'écran « Connexion impossible pour le moment ».
        if (parametres.get('fictif-panne') === 'sdk') {
            throw new Error(`${PREFIXE_CONSOLE} Panne du SDK simulée (?fictif-panne=sdk).`);
        }
        if (parametres.get('fictif-reset') === '1') reinitialiserStockage(this.stockage, this.stockageSession);

        const reglages = lireJson(this.stockageSession, CLE_REGLAGES) || {};
        this._latence = Number.isFinite(reglages.latence) ? reglages.latence
            : Number.isFinite(environnement.latence) ? environnement.latence : LATENCE_PAR_DEFAUT;
        this._horsLigne = reglages.horsLigne === true;
        const latenceDemandee = parametres.get('fictif-latence');
        if (latenceDemandee !== null && Number.isFinite(Number(latenceDemandee))) this.latence(Number(latenceDemandee));

        // Base absente ou d'un ancien format : on la crée.
        this.lireBase();

        // ?fictif-compte=yanis : cet onglet a sa propre session (sessionStorage), pour avoir deux personnes dans
        // deux onglets. Sans ce paramètre, la session est partagée entre onglets, comme avec le vrai Firebase.
        const compteDemande = parametres.get('fictif-compte');
        if (compteDemande !== null) {
            const uid = this.trouverCompte(compteDemande);
            if (!uid) this.console.warn(`${PREFIXE_CONSOLE} Compte « ${compteDemande} » introuvable : l’onglet démarre déconnecté.`);
            this.stockageSession.setItem(CLE_SESSION, JSON.stringify({ uid: uid || null }));
        }

        // ?fictif-confirmer=nora : comme si Nora touchait le lien de l'e-mail de confirmation.
        if (parametres.has('fictif-confirmer')) this.confirmerEmail(parametres.get('fictif-confirmer'));

        // Les paramètres fictif-* sont retirés de l'adresse : un lien d'invitation copié ne doit pas les contenir.
        let adresseModifiee = false;
        for (const nom of ['fictif-compte', 'fictif-confirmer', 'fictif-latence', 'fictif-reset']) {
            if (parametres.has(nom)) { parametres.delete(nom); adresseModifiee = true; }
        }
        if (adresseModifiee) this.fenetre?.history?.replaceState?.(this.fenetre.history.state ?? null, '', url.toString());

        // Modifications faites par un autre onglet (événement « storage » du navigateur).
        const surStockage = cle => {
            if (cle === CLE_BASE || cle === null) this.emettre('base');
            if ((cle === CLE_SESSION || cle === null) && !this.sessionPropreAOnglet()) this.emettre('session');
        };
        if (typeof environnement.ecouterStockage === 'function') environnement.ecouterStockage(surStockage);
        else this.stockage.surChangement?.(surStockage);

        if (this.fenetre) this.fenetre.getreadyFictif = this.creerOutil();
    }

    // Petit système d'événements interne : 'base' (documents changés ailleurs), 'session', 'reseau'.
    surEvenement(nom, rappel) {
        if (!this.abonnes.has(nom)) this.abonnes.set(nom, new Set());
        this.abonnes.get(nom).add(rappel);
        return () => this.abonnes.get(nom).delete(rappel);
    }

    emettre(nom, valeur) {
        for (const rappel of this.abonnes.get(nom) || []) appelerSansBloquer(rappel, valeur);
    }

    // --- Base (comptes et documents) ---

    lireBase() {
        const texte = this.stockage.getItem(CLE_BASE);
        if (texte !== null && texte === this._texteBase) return this._base;
        let base = null;
        try { base = JSON.parse(texte ?? 'null'); } catch { base = null; }
        if (!baseValide(base)) {
            base = creerBaseFictive(new Date());
            this.stockage.setItem(CLE_BASE, JSON.stringify(base));
        }
        this._texteBase = this.stockage.getItem(CLE_BASE);
        this._base = base;
        return base;
    }

    // modifier(base) change la base sur place ; elle est relue juste avant pour garder les écritures des autres onglets.
    modifierBase(modifier) {
        this._texteBase = null;
        const base = JSON.parse(JSON.stringify(this.lireBase()));
        modifier(base);
        this.stockage.setItem(CLE_BASE, JSON.stringify(base));
        this._texteBase = null;
        return this.lireBase();
    }

    // Texte JSON (clés triées) d'un document du serveur, ou null s'il n'existe pas.
    documentServeur(chemin) {
        const donnees = this.lireBase().documents[chemin];
        return donnees === undefined ? null : texteStable(donnees);
    }

    trouverCompte(texte) {
        const comptes = this.lireBase().comptes;
        const valeur = String(texte || '').trim();
        if (comptes[valeur]) return valeur;
        const simple = sansAccents(valeur).toLowerCase();
        if (comptes[`fictif-${simple}`]) return `fictif-${simple}`;
        return Object.keys(comptes).find(uid => comptes[uid].email.split('@')[0] === simple || comptes[uid].email === simple) || null;
    }

    confirmerEmail(texte, confirmee = true) {
        const uid = this.trouverCompte(texte);
        if (!uid) return `Compte « ${texte} » introuvable.`;
        this.modifierBase(base => { base.comptes[uid].emailVerifie = confirmee; });
        return `Adresse de ${this.lireBase().comptes[uid].email} ${confirmee ? 'confirmée' : 'pas confirmée'}.`;
    }

    // --- Session ---

    sessionPropreAOnglet() {
        return this.stockageSession?.getItem(CLE_SESSION) != null;
    }

    lireSession() {
        const session = lireJson(this.sessionPropreAOnglet() ? this.stockageSession : this.stockage, CLE_SESSION);
        const uid = typeof session?.uid === 'string' ? session.uid : null;
        return uid && this.lireBase().comptes[uid] ? uid : null;
    }

    ecrireSession(uid) {
        if (this.sessionPropreAOnglet()) {
            this.stockageSession.setItem(CLE_SESSION, JSON.stringify({ uid: uid || null }));
        } else if (uid) {
            this.stockage.setItem(CLE_SESSION, JSON.stringify({ uid }));
        } else {
            this.stockage.removeItem(CLE_SESSION);
        }
    }

    // --- Réglages : latence, hors connexion, refus forcés ---

    get horsLigne() { return this._horsLigne; }
    get latenceActuelle() { return this._latence; }

    enregistrerReglages() {
        try {
            this.stockageSession?.setItem(CLE_REGLAGES, JSON.stringify({ latence: this._latence, horsLigne: this._horsLigne }));
        } catch {
            // Réglages non enregistrés : ils restent valables jusqu'au rechargement de la page.
        }
    }

    latence(millisecondes) {
        if (millisecondes !== undefined) {
            const valeur = Number(millisecondes);
            if (!Number.isFinite(valeur) || valeur < 0) throw new Error(`${PREFIXE_CONSOLE} latence(ms) attend un nombre positif.`);
            this._latence = Math.min(Math.round(valeur), 30000);
            this.enregistrerReglages();
        }
        return this._latence;
    }

    definirHorsLigne(actif = true) {
        const avant = this._horsLigne;
        this._horsLigne = !!actif;
        this.enregistrerReglages();
        if (avant !== this._horsLigne) {
            // Le faux SDK réagit d'abord (écritures en attente envoyées), puis le navigateur prévient la page,
            // comme quand le Wi-Fi revient (firebase-sync.js écoute « online »). navigator.onLine ne change pas.
            this.emettre('reseau', !this._horsLigne);
            const Evenement = globalThis.Event;
            if (this.fenetre?.dispatchEvent && typeof Evenement === 'function') {
                this.fenetre.dispatchEvent(new Evenement(this._horsLigne ? 'offline' : 'online'));
            }
        }
        return this._horsLigne;
    }

    // Refus forcé d'une opération, pour afficher les vrais messages d'erreur de l'appli.
    // - chemin : chemin exact d'un document (« userTrips/fictif-lea »), ou « …/* » pour tout ce qui est dessous ;
    //   pour une requête : le chemin de la collection, ou le nom du groupe (« members ») ; absent : partout ;
    // - operation : nom d'une fonction du SDK (« setDoc », « onSnapshot »…), ou « lecture » / « ecriture » ;
    //   absent : toutes les lectures et écritures (les fonctions de connexion ne sont refusées que si on les nomme) ;
    // - code : code d'erreur renvoyé (par défaut « permission-denied ») ;
    // - fois : nombre de refus avant de revenir à la normale (par défaut : jusqu'à toutAccepter()).
    refuser({ chemin, operation, code = 'permission-denied', fois } = {}) {
        const regle = { chemin: chemin || null, operation: operation || null, code, fois: Number.isInteger(fois) && fois > 0 ? fois : Infinity };
        this.regles.push(regle);
        return () => { this.regles = this.regles.filter(element => element !== regle); };
    }

    toutAccepter() {
        this.regles = [];
    }

    // Renvoie la règle qui refuse cette opération (et la compte), ou null.
    // famille : 'lecture', 'ecriture' ou 'auth'.
    refusPour(chemin, operation, famille) {
        for (const regle of this.regles) {
            const operationVisee = famille === 'auth'
                ? regle.operation === operation
                : !regle.operation || regle.operation === operation || regle.operation === famille;
            if (!operationVisee) continue;
            if (regle.chemin) {
                if (!chemin) continue;
                const sousArbre = regle.chemin.endsWith('/*') ? regle.chemin.slice(0, -2) : null;
                if (sousArbre ? !(chemin === sousArbre || chemin.startsWith(`${sousArbre}/`)) : chemin !== regle.chemin) continue;
            }
            regle.fois -= 1;
            if (regle.fois <= 0) this.regles = this.regles.filter(element => element !== regle);
            return regle;
        }
        return null;
    }

    // Adresses réservées aux erreurs de connexion (reseau@, bloque@).
    codeAdresseReservee(email) {
        return ADRESSES_ERREURS[email] || null;
    }

    // --- Remise à zéro ---

    reinitialiser() {
        reinitialiserStockage(this.stockage, this.stockageSession);
        this._texteBase = null;
        this.regles = [];
        this._latence = Number.isFinite(this.environnement.latence) ? this.environnement.latence : LATENCE_PAR_DEFAUT;
        this._horsLigne = false;
        // Ce que l'onglet croyait savoir du serveur est périmé.
        this.moteurFirestore?.cache?.clear();
        this.emettre('base');
        this.emettre('session');
    }

    // --- Outil de la console : window.getreadyFictif ---

    creerOutil() {
        const magasin = this;
        return Object.freeze({
            // Remet la base fictive et les données de l'appli comme au premier lancement, puis recharge la page.
            reinitialiser() {
                magasin.reinitialiser();
                magasin.location?.reload?.();
                return 'Base fictive remise à zéro.';
            },
            horsLigne(actif = true) { return magasin.definirHorsLigne(actif); },
            latence(millisecondes) { return magasin.latence(millisecondes); },
            refuser(regle) { return magasin.refuser(regle); },
            toutAccepter() { magasin.toutAccepter(); return 'Plus aucun refus forcé.'; },
            confirmerEmail(compte, confirmee = true) { return magasin.confirmerEmail(compte, confirmee); },
            compteActif() {
                const uid = magasin.lireSession();
                return uid ? { uid, email: magasin.lireBase().comptes[uid].email } : null;
            },
            etat() {
                return { latence: magasin._latence, horsLigne: magasin._horsLigne, refusForces: magasin.regles.length, sessionPropreAOnglet: magasin.sessionPropreAOnglet() };
            }
        });
    }
}

export function creerMagasin(environnement) {
    return new Magasin(environnement);
}

// --- Dans le navigateur : un seul magasin pour la page ---

let magasinNavigateur = null;

function environnementDuNavigateur() {
    return {
        stockage: window.localStorage,
        stockageSession: window.sessionStorage,
        location: window.location,
        document: window.document,
        fenetre: window,
        console,
        ecouterStockage(rappel) {
            window.addEventListener('storage', evenement => {
                if (evenement.storageArea === window.localStorage) rappel(evenement.key);
            });
        }
    };
}

export function magasinDuNavigateur() {
    if (!magasinNavigateur) {
        if (typeof window !== 'object' || !window?.localStorage) {
            throw new Error(`${PREFIXE_CONSOLE} Aucun navigateur : passe un magasin à initializeApp() dans les tests.`);
        }
        magasinNavigateur = new Magasin(environnementDuNavigateur());
        console.info(`${PREFIXE_CONSOLE} Faux Firebase actif : rien n’est envoyé en ligne. Outils : getreadyFictif.horsLigne(true), .latence(ms), .refuser({ operation: 'setDoc' }), .toutAccepter(), .reinitialiser().`);
    }
    return magasinNavigateur;
}

// Au chargement dans le navigateur : la garde passe tout de suite. Si elle refuse, ce module ne se charge pas,
// l'import du SDK échoue et l'appli affiche « Connexion impossible pour le moment » (elle ne retombe jamais sur le vrai).
if (typeof window === 'object' && window && typeof document === 'object' && window.document === document) {
    const adresse = new URL(window.location.href);
    if (adresse.searchParams.get('fictif-reset') === '1') {
        // ?fictif-reset=1 : base neuve, puis rechargement sans ce paramètre. Le chargement en cours n'est jamais
        // terminé (promesse sans fin) : l'appli ne démarre pas avec les anciennes données encore en mémoire.
        verifierEnvironnement(environnementDuNavigateur());
        reinitialiserStockage(window.localStorage, window.sessionStorage);
        adresse.searchParams.delete('fictif-reset');
        window.location.replace(adresse.toString());
        await new Promise(() => {});
    }
    magasinDuNavigateur();
    ajouterRandomUUID();
}
