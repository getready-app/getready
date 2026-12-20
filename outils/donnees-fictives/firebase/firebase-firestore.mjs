// Faux module « firebase-firestore » (mode données fictives). Voir magasin.mjs pour le principe.
//
// Il imite les fonctions du SDK 10 utilisées par js/firebase-sync.js, avec les mêmes chemins de documents et le même
// ordre d'événements que le vrai SDK (vérifié à l'émulateur par tests/emulator/firestore-sdk-echo.test.mjs) :
// 1. écriture : « écho local » tout de suite (metadata.hasPendingWrites = true, serverTimestamp() encore à null) ;
// 2. après la latence, réponse du « serveur » :
//    - acceptée : la promesse de setDoc se résout, puis un instantané confirmé arrive (hasPendingWrites = false),
//      seulement si les données ont changé (l'heure du serveur remplace null) ;
//    - refusée (refus forcé) : la promesse est rejetée (permission-denied), puis un instantané revient à la version
//      du serveur, sans erreur d'écoute.
// Transaction (runTransaction) : lecture puis écriture sur le « serveur », sans écho local ; rejouée si le document lu a
// changé entre-temps ; « unavailable » hors connexion.
// Hors connexion : les autres écritures attendent (écho local seulement) et partent au retour du réseau ; les lectures
// viennent du cache de l'onglet (metadata.fromCache = true) ou échouent avec « unavailable ».
// Un autre onglet qui modifie la base est vu ici grâce à l'événement « storage » du navigateur.
//
// AUCUNE règle d'accès n'est simulée : voir magasin.mjs.

import {
    FieldValue,
    FirebaseError,
    Timestamp,
    appelerSansBloquer,
    attendre,
    decoder,
    encoder,
    erreurFirestore,
    plusTard,
    texteStable
} from './magasin.mjs';

export { Timestamp, FieldValue, FirebaseError };

const TAILLE_MAX_DOCUMENT = 1048487;

// --- Références : document, collection, requête ---

function decouper(segments, fonction) {
    const morceaux = [];
    for (const segment of segments) {
        if (typeof segment !== 'string' || !segment) {
            throw erreurFirestore('invalid-argument', `Function ${fonction}() cannot be called with an empty path.`);
        }
        for (const morceau of segment.split('/')) {
            if (!morceau) throw erreurFirestore('invalid-argument', `Invalid path (${segments.join('/')}). Paths must not contain // in them.`);
            morceaux.push(morceau);
        }
    }
    return morceaux;
}

// Requête : une collection (chemin) ou un groupe de collections (nom), avec des filtres where('==').
export class Query {
    constructor(firestore, cible, filtres = []) {
        this.firestore = firestore;
        this.type = 'query';
        this._cible = cible; // { collection: 'a/b/c' } ou { groupe: 'members' }
        this._filtres = filtres;
    }
}

export class CollectionReference extends Query {
    constructor(firestore, segments) {
        super(firestore, { collection: segments.join('/') });
        this.type = 'collection';
        this._segments = segments;
    }
    get id() { return this._segments.at(-1); }
    get path() { return this._segments.join('/'); }
    get parent() { return this._segments.length > 1 ? new DocumentReference(this.firestore, this._segments.slice(0, -1)) : null; }
}

export class DocumentReference {
    constructor(firestore, segments) {
        this.firestore = firestore;
        this.type = 'document';
        this._segments = segments;
    }
    get id() { return this._segments.at(-1); }
    get path() { return this._segments.join('/'); }
    get parent() { return new CollectionReference(this.firestore, this._segments.slice(0, -1)); }
}

function idAuHasard() {
    const lettres = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
    let id = '';
    for (let index = 0; index < 20; index += 1) id += lettres[Math.floor(Math.random() * lettres.length)];
    return id;
}

// doc(db, 'userTrips', uid), doc(db, 'userTrips/uid/trips', id), doc(collectionRef, id) ou doc(collectionRef).
export function doc(parent, ...segments) {
    const firestore = firestoreDe(parent);
    let base = [];
    if (parent instanceof CollectionReference || parent instanceof DocumentReference) base = parent._segments;
    if (parent instanceof CollectionReference && segments.length === 0) segments = [idAuHasard()];
    const chemin = [...base, ...decouper(segments, 'doc')];
    if (chemin.length % 2 !== 0) {
        throw erreurFirestore('invalid-argument', `Invalid document reference. Document references must have an even number of segments, but ${chemin.join('/')} has ${chemin.length}.`);
    }
    return new DocumentReference(firestore, chemin);
}

export function collection(parent, ...segments) {
    const firestore = firestoreDe(parent);
    const base = parent instanceof DocumentReference || parent instanceof CollectionReference ? parent._segments : [];
    const chemin = [...base, ...decouper(segments, 'collection')];
    if (chemin.length % 2 !== 1) {
        throw erreurFirestore('invalid-argument', `Invalid collection reference. Collection references must have an odd number of segments, but ${chemin.join('/')} has ${chemin.length}.`);
    }
    return new CollectionReference(firestore, chemin);
}

export function collectionGroup(firestore, nom) {
    firestoreDe(firestore);
    if (typeof nom !== 'string' || !nom || nom.includes('/')) {
        throw erreurFirestore('invalid-argument', `Invalid collection ID '${nom}' passed to function collectionGroup(). Collection IDs must not contain '/'.`);
    }
    return new Query(firestore, { groupe: nom });
}

// Seul « == » est utilisé par GetReady : les autres opérateurs ne sont pas imités.
export function where(champ, operateur, valeur) {
    if (operateur !== '==') {
        throw new FirebaseError('unimplemented', `[Données fictives] where('${champ}', '${operateur}', …) n’est pas imité : seul « == » est utilisé par GetReady.`);
    }
    return { type: 'where', champ: String(champ), valeur };
}

export function query(requete, ...contraintes) {
    if (!(requete instanceof Query)) throw erreurFirestore('invalid-argument', 'Function query() requires its first argument to be of type Query.');
    for (const contrainte of contraintes) {
        if (contrainte?.type !== 'where') throw new FirebaseError('unimplemented', '[Données fictives] Seule la contrainte where() est imitée.');
    }
    return new Query(requete.firestore, requete._cible, [...requete._filtres, ...contraintes]);
}

// Le document (chemin) appartient-il à la requête ? D'abord sa place, puis les filtres.
function dansLePerimetre(requete, chemin) {
    const morceaux = chemin.split('/');
    if (requete._cible.groupe) return morceaux.length % 2 === 0 && morceaux.at(-2) === requete._cible.groupe;
    return morceaux.slice(0, -1).join('/') === requete._cible.collection;
}

function lireChamp(donnees, champ) {
    let valeur = donnees;
    for (const morceau of champ.split('.')) {
        if (valeur === null || typeof valeur !== 'object' || Array.isArray(valeur)) return undefined;
        valeur = valeur[morceau];
    }
    return valeur;
}

function correspond(requete, chemin, texte) {
    if (texte === null || texte === undefined || !dansLePerimetre(requete, chemin)) return false;
    const donnees = JSON.parse(texte);
    return requete._filtres.every(filtre => {
        const valeur = lireChamp(donnees, filtre.champ);
        return valeur !== undefined && texteStable(valeur) === texteStable(encoder(filtre.valeur));
    });
}

function nomCible(requete) {
    return requete._cible.groupe || requete._cible.collection;
}

// --- Instantanés (ce que reçoit l'appli) ---

export class SnapshotMetadata {
    constructor(hasPendingWrites, fromCache) {
        this.hasPendingWrites = hasPendingWrites;
        this.fromCache = fromCache;
    }
    isEqual(autre) { return autre?.hasPendingWrites === this.hasPendingWrites && autre?.fromCache === this.fromCache; }
}

export class DocumentSnapshot {
    constructor(ref, texte, metadata) {
        this.ref = ref;
        this.metadata = metadata;
        this._texte = texte ?? null;
    }
    get id() { return this.ref.id; }
    exists() { return this._texte !== null; }
    // Nouvel objet à chaque appel ; undefined si le document n'existe pas (comme le vrai SDK).
    data() { return this._texte === null ? undefined : decoder(JSON.parse(this._texte)); }
    get(champ) { return this._texte === null ? undefined : lireChamp(this.data(), String(champ)); }
}

export class QueryDocumentSnapshot extends DocumentSnapshot {}

export class QuerySnapshot {
    constructor(requete, documents, metadata, changements) {
        this.query = requete;
        this.metadata = metadata;
        this._documents = documents;
        this._changements = changements;
    }
    get docs() { return [...this._documents]; }
    get size() { return this._documents.length; }
    get empty() { return this._documents.length === 0; }
    forEach(rappel, thisArg) { this._documents.forEach(document => rappel.call(thisArg, document)); }
    docChanges() { return [...this._changements]; }
}

// --- Le moteur : cache de l'onglet, écritures en attente, écoutes ---

class MoteurFirestore {
    constructor(magasin) {
        this.magasin = magasin;
        // Ce que l'onglet sait du serveur : chemin → texte JSON du document, ou null (absence connue).
        this.cache = new Map();
        // Écritures pas encore confirmées par le « serveur », dans l'ordre.
        this.file = [];
        this.envoiEnCours = false;
        this.ecoutes = new Set();
        magasin.surEvenement('base', () => this.surChangementServeur());
        magasin.surEvenement('reseau', enLigne => { if (enLigne) this.surRetourDuReseau(); });
    }

    // Version d'un document vue par l'onglet : serveur (ou cache), puis écritures en attente par-dessus.
    // texte : JSON (clés triées), null si absent, undefined si l'onglet ne sait rien de ce document.
    vueDocument(chemin, depuisLeServeur) {
        let texte;
        if (depuisLeServeur) {
            texte = this.magasin.documentServeur(chemin);
            this.cache.set(chemin, texte);
        } else {
            texte = this.cache.has(chemin) ? this.cache.get(chemin) : undefined;
        }
        let enAttente = false;
        for (const ecriture of this.file) {
            for (const operation of ecriture.operations) {
                if (operation.chemin !== chemin) continue;
                enAttente = true;
                texte = appliquer(texte ?? null, operation, null);
            }
        }
        return { texte, enAttente };
    }

    // Résultat d'une requête : liste [chemin, texte] triée par chemin, écritures en attente comprises.
    vueRequete(requete, depuisLeServeur) {
        const resultat = new Map();
        if (depuisLeServeur) {
            const documents = this.magasin.lireBase().documents;
            for (const chemin of Object.keys(documents)) {
                if (!dansLePerimetre(requete, chemin)) continue;
                const texte = texteStable(documents[chemin]);
                this.cache.set(chemin, texte);
                if (correspond(requete, chemin, texte)) resultat.set(chemin, texte);
            }
            for (const chemin of this.cache.keys()) {
                if (dansLePerimetre(requete, chemin) && documents[chemin] === undefined) this.cache.set(chemin, null);
            }
        } else {
            for (const [chemin, texte] of this.cache) if (correspond(requete, chemin, texte)) resultat.set(chemin, texte);
        }
        let enAttente = false;
        for (const ecriture of this.file) {
            for (const operation of ecriture.operations) {
                if (!dansLePerimetre(requete, operation.chemin)) continue;
                const avant = resultat.has(operation.chemin) ? resultat.get(operation.chemin)
                    : (depuisLeServeur ? this.magasin.documentServeur(operation.chemin) : this.cache.get(operation.chemin) ?? null);
                const apres = appliquer(avant, operation, null);
                if (correspond(requete, operation.chemin, apres)) {
                    resultat.set(operation.chemin, apres);
                    enAttente = true;
                } else if (resultat.delete(operation.chemin)) {
                    enAttente = true;
                }
            }
        }
        const liste = [...resultat.entries()].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
        return { liste, texte: JSON.stringify(liste), enAttente };
    }

    // --- Lectures ---

    async lireDocument(ref, operation) {
        const chemin = ref.path;
        if (!this.magasin.horsLigne || operation === 'getDocFromServer') await attendre(this.magasin.latenceActuelle);
        if (this.magasin.horsLigne) {
            if (operation === 'getDocFromServer') throw erreurFirestore('unavailable', 'Failed to get document from server. (However, this document may exist in the local cache. Run again without setting source to "server" to retrieve the cached document.)');
            const vue = this.vueDocument(chemin, false);
            if (vue.texte === undefined || (vue.texte === null && !vue.enAttente)) throw erreurFirestore('unavailable');
            return new DocumentSnapshot(ref, vue.texte, new SnapshotMetadata(vue.enAttente, true));
        }
        const refus = this.magasin.refusPour(chemin, operation, 'lecture');
        if (refus) throw erreurFirestore(refus.code);
        const vue = this.vueDocument(chemin, true);
        return new DocumentSnapshot(ref, vue.texte, new SnapshotMetadata(vue.enAttente, false));
    }

    async lireRequete(requete) {
        if (!this.magasin.horsLigne) await attendre(this.magasin.latenceActuelle);
        const enLigne = !this.magasin.horsLigne;
        if (enLigne) {
            const refus = this.magasin.refusPour(nomCible(requete), 'getDocs', 'lecture');
            if (refus) throw erreurFirestore(refus.code);
        }
        const vue = this.vueRequete(requete, enLigne);
        return this.instantaneRequete(requete, vue, [], !enLigne);
    }

    instantaneRequete(requete, vue, listePrecedente, fromCache) {
        const enAttente = new Set(this.file.flatMap(ecriture => ecriture.operations.map(operation => operation.chemin)));
        const documents = vue.liste.map(([chemin, texte]) => new QueryDocumentSnapshot(
            doc(requete.firestore, chemin), texte, new SnapshotMetadata(enAttente.has(chemin), fromCache)));
        // Changements depuis l'instantané précédent (docChanges()).
        const avant = new Map(listePrecedente.map(([chemin, texte], index) => [chemin, { texte, index }]));
        const changements = [];
        documents.forEach((document, index) => {
            const precedent = avant.get(document.ref.path);
            if (!precedent) changements.push({ type: 'added', doc: document, oldIndex: -1, newIndex: index });
            else if (precedent.texte !== document._texte) changements.push({ type: 'modified', doc: document, oldIndex: precedent.index, newIndex: index });
        });
        for (const [chemin, precedent] of avant) {
            if (!vue.liste.some(([cheminActuel]) => cheminActuel === chemin)) {
                changements.push({ type: 'removed', doc: new QueryDocumentSnapshot(doc(requete.firestore, chemin), precedent.texte, new SnapshotMetadata(false, fromCache)), oldIndex: precedent.index, newIndex: -1 });
            }
        }
        return new QuerySnapshot(requete, documents, new SnapshotMetadata(vue.enAttente, fromCache), changements);
    }

    // --- Écritures ---

    ecrire(nomOperation, operations) {
        return new Promise((resoudre, rejeter) => {
            this.file.push({ nomOperation, operations, resoudre, rejeter });
            // Écho local : les écoutes voient tout de suite la nouvelle version (hasPendingWrites).
            plusTard(() => this.rafraichir(operations));
            this.envoyerLaSuite();
        });
    }

    // Envoie la première écriture en attente au « serveur » (une à la fois, dans l'ordre).
    envoyerLaSuite() {
        if (this.envoiEnCours || this.magasin.horsLigne || this.file.length === 0) return;
        this.envoiEnCours = true;
        const ecriture = this.file[0];
        setTimeout(() => {
            this.envoiEnCours = false;
            // Coupure pendant l'envoi : l'écriture attend le retour du réseau.
            if (this.magasin.horsLigne || this.file[0] !== ecriture) return this.envoyerLaSuite();
            this.file.shift();
            // Tout ou rien : un lot d'écritures (writeBatch) est refusé en entier si une seule de ses opérations l'est.
            const refus = ecriture.operations.map(operation => this.magasin.refusPour(operation.chemin, ecriture.nomOperation, 'ecriture')).find(Boolean);
            if (refus) {
                ecriture.rejeter(erreurFirestore(refus.code));
            } else {
                const heureDuServeur = encoder(Timestamp.now());
                this.magasin.modifierBase(base => {
                    for (const operation of ecriture.operations) {
                        const avant = base.documents[operation.chemin] === undefined ? null : JSON.stringify(base.documents[operation.chemin]);
                        const apres = appliquer(avant, operation, heureDuServeur);
                        if (apres === null) delete base.documents[operation.chemin];
                        else base.documents[operation.chemin] = JSON.parse(apres);
                    }
                });
                for (const operation of ecriture.operations) this.cache.set(operation.chemin, this.magasin.documentServeur(operation.chemin));
                ecriture.resoudre();
            }
            // L'instantané (confirmation ou retour à la version du serveur) arrive après la réponse.
            plusTard(() => this.rafraichir(ecriture.operations));
            this.envoyerLaSuite();
        }, this.magasin.latenceActuelle);
    }

    // Lecture puis écriture en une opération, comme runTransaction : rien n'est mis en attente ni montré avant la réponse.
    async transaction(action) {
        const surLeServeur = async () => {
            await attendre(this.magasin.latenceActuelle);
            if (this.magasin.horsLigne) throw erreurFirestore('unavailable');
        };
        for (let essai = 1; essai <= 5; essai += 1) {
            const lus = new Map();
            const operations = [];
            const transaction = {
                get: async ref => {
                    verifierDocument(ref, 'Transaction.get');
                    if (operations.length) throw erreurFirestore('invalid-argument', 'Firestore transactions require all reads to be executed before all writes.');
                    await surLeServeur();
                    const refus = this.magasin.refusPour(ref.path, 'runTransaction', 'lecture');
                    if (refus) throw erreurFirestore(refus.code);
                    lus.set(ref.path, this.magasin.documentServeur(ref.path));
                    return new DocumentSnapshot(ref, lus.get(ref.path), new SnapshotMetadata(false, false));
                },
                set(ref, donnees, options) {
                    verifierDocument(ref, 'Transaction.set');
                    operations.push({ chemin: ref.path, type: 'set', donnees: encoderDocument(donnees, 'Transaction.set'), fusion: options?.merge === true });
                    return transaction;
                },
                delete(ref) {
                    verifierDocument(ref, 'Transaction.delete');
                    operations.push({ chemin: ref.path, type: 'delete' });
                    return transaction;
                }
            };
            const resultat = await action(transaction);
            if (!operations.length) return resultat;
            await surLeServeur();
            if ([...lus].some(([chemin, texte]) => this.magasin.documentServeur(chemin) !== texte)) continue;
            // Même nom que l'écriture simple : les recettes de refuser() du mode d'emploi restent valables.
            const refus = operations.map(operation => this.magasin.refusPour(operation.chemin, operation.type === 'delete' ? 'deleteDoc' : 'setDoc', 'ecriture')).find(Boolean);
            if (refus) throw erreurFirestore(refus.code);
            const heureDuServeur = encoder(Timestamp.now());
            this.magasin.modifierBase(base => {
                for (const operation of operations) {
                    const avant = base.documents[operation.chemin] === undefined ? null : JSON.stringify(base.documents[operation.chemin]);
                    const apres = appliquer(avant, operation, heureDuServeur);
                    if (apres === null) delete base.documents[operation.chemin];
                    else base.documents[operation.chemin] = JSON.parse(apres);
                }
            });
            for (const operation of operations) this.cache.set(operation.chemin, this.magasin.documentServeur(operation.chemin));
            plusTard(() => this.rafraichir(operations));
            return resultat;
        }
        throw erreurFirestore('failed-precondition', 'Trop d’écritures se croisent.');
    }

    // --- Écoutes (onSnapshot) ---

    ecouter(cible, options, observateur) {
        const ecoute = { cible, options, observateur, actif: true, synchronisee: false, dernierTexte: null, derniereMeta: null, derniereListe: [] };
        this.ecoutes.add(ecoute);
        // Premier instantané depuis le cache de l'onglet s'il contient quelque chose (ou hors connexion)…
        plusTard(() => this.evaluer(ecoute));
        // … puis la réponse du « serveur » après la latence.
        this.synchroniser(ecoute);
        return () => {
            ecoute.actif = false;
            this.ecoutes.delete(ecoute);
        };
    }

    async synchroniser(ecoute) {
        if (this.magasin.horsLigne) return;
        await attendre(this.magasin.latenceActuelle);
        if (!ecoute.actif || this.magasin.horsLigne) return;
        const chemin = ecoute.cible instanceof DocumentReference ? ecoute.cible.path : nomCible(ecoute.cible);
        const refus = this.magasin.refusPour(chemin, 'onSnapshot', 'lecture');
        if (refus) {
            // Comme le vrai SDK : une écoute refusée s'arrête et reçoit une seule erreur.
            ecoute.actif = false;
            this.ecoutes.delete(ecoute);
            appelerSansBloquer(ecoute.observateur.error, erreurFirestore(refus.code));
            return;
        }
        ecoute.synchronisee = true;
        this.evaluer(ecoute);
    }

    // Calcule ce que voit l'écoute et ne prévient l'appli que si les données ont changé (comme le vrai SDK avec
    // les options par défaut : un changement des seules métadonnées n'est livré qu'avec includeMetadataChanges).
    evaluer(ecoute) {
        if (!ecoute.actif) return;
        const horsLigne = this.magasin.horsLigne;
        const depuisLeServeur = ecoute.synchronisee && !horsLigne;
        const fromCache = !depuisLeServeur;
        const estDocument = ecoute.cible instanceof DocumentReference;
        const vue = estDocument ? this.vueDocument(ecoute.cible.path, depuisLeServeur) : this.vueRequete(ecoute.cible, depuisLeServeur);
        const texte = estDocument ? (vue.texte ?? null) : vue.texte;
        const vide = estDocument ? texte === null : vue.liste.length === 0;
        // En ligne, sans rien dans le cache : on attend la réponse du serveur.
        if (fromCache && !horsLigne && vide) return;
        const meta = new SnapshotMetadata(vue.enAttente, fromCache);
        const premier = ecoute.derniereMeta === null;
        const donneesChangees = premier || texte !== ecoute.dernierTexte;
        const metaChangees = !premier && !meta.isEqual(ecoute.derniereMeta);
        ecoute.derniereMeta = meta;
        if (!donneesChangees && !(metaChangees && ecoute.options.includeMetadataChanges)) return;
        ecoute.dernierTexte = texte;
        let instantane;
        if (estDocument) {
            instantane = new DocumentSnapshot(ecoute.cible, texte, meta);
        } else {
            instantane = this.instantaneRequete(ecoute.cible, vue, ecoute.derniereListe, fromCache);
            ecoute.derniereListe = vue.liste;
        }
        appelerSansBloquer(ecoute.observateur.next, instantane);
    }

    rafraichir(operations) {
        const chemins = new Set(operations.map(operation => operation.chemin));
        for (const ecoute of [...this.ecoutes]) {
            if (!(ecoute.cible instanceof DocumentReference) || chemins.has(ecoute.cible.path)) this.evaluer(ecoute);
        }
    }

    // Un autre onglet a modifié la base.
    surChangementServeur() {
        if (this.magasin.horsLigne) return;
        for (const ecoute of [...this.ecoutes]) if (ecoute.synchronisee) this.evaluer(ecoute);
    }

    surRetourDuReseau() {
        this.envoyerLaSuite();
        for (const ecoute of [...this.ecoutes]) {
            if (ecoute.synchronisee) this.evaluer(ecoute);
            else this.synchroniser(ecoute);
        }
    }
}

// Applique une opération à un document (texte JSON ou null) et renvoie le nouveau texte (ou null).
// heureDuServeur : valeur qui remplace serverTimestamp() ; null pour l'écho local (le vrai SDK y met null aussi).
function appliquer(texte, operation, heureDuServeur) {
    if (operation.type === 'delete') return null;
    let donnees = operation.donnees;
    if (operation.fusion && texte) donnees = fusionner(JSON.parse(texte), donnees);
    return texteStable(remplacerHeureServeur(donnees, heureDuServeur));
}

function estMarque(valeur) {
    return valeur !== null && typeof valeur === 'object' && !Array.isArray(valeur) && typeof valeur.__type === 'string';
}

// setDoc(…, { merge: true }) : les champs absents sont gardés, les sous-objets sont fusionnés.
function fusionner(ancien, nouveau) {
    const resultat = { ...ancien };
    for (const cle of Object.keys(nouveau)) {
        const a = resultat[cle];
        const b = nouveau[cle];
        const deuxObjets = a && b && typeof a === 'object' && typeof b === 'object' && !Array.isArray(a) && !Array.isArray(b) && !estMarque(a) && !estMarque(b);
        resultat[cle] = deuxObjets ? fusionner(a, b) : b;
    }
    return resultat;
}

function remplacerHeureServeur(valeur, heureDuServeur) {
    if (Array.isArray(valeur)) return valeur.map(element => remplacerHeureServeur(element, heureDuServeur));
    if (valeur && typeof valeur === 'object') {
        if (valeur.__type === 'serverTimestamp') return heureDuServeur;
        if (estMarque(valeur)) return valeur;
        return Object.fromEntries(Object.entries(valeur).map(([cle, element]) => [cle, remplacerHeureServeur(element, heureDuServeur)]));
    }
    return valeur;
}

// --- Fonctions du SDK ---

function firestoreDe(objet) {
    const firestore = objet?.type === 'firestore' ? objet : objet?.firestore;
    if (!firestore?._moteur) {
        throw erreurFirestore('invalid-argument', 'Expected first argument to be a Firestore instance, a DocumentReference or a CollectionReference.');
    }
    return firestore;
}

function moteurDe(objet) {
    return firestoreDe(objet)._moteur;
}

function verifierDocument(ref, fonction) {
    if (!(ref instanceof DocumentReference)) {
        throw erreurFirestore('invalid-argument', `Function ${fonction}() requires its first argument to be of type DocumentReference.`);
    }
}

function encoderDocument(donnees, fonction) {
    if (donnees === null || typeof donnees !== 'object' || Array.isArray(donnees)) {
        throw erreurFirestore('invalid-argument', `Function ${fonction}() called with invalid data. Data must be an object.`);
    }
    const encodees = encoder(donnees);
    if (JSON.stringify(encodees).length > TAILLE_MAX_DOCUMENT) {
        throw erreurFirestore('invalid-argument', `Function ${fonction}() called with a document larger than 1 MiB.`);
    }
    return encodees;
}

export function getFirestore(app) {
    const magasin = app?._magasin;
    if (!magasin) throw erreurFirestore('invalid-argument', 'getFirestore() attend l’application renvoyée par initializeApp().');
    if (!magasin.moteurFirestore) magasin.moteurFirestore = new MoteurFirestore(magasin);
    if (!magasin.instanceFirestore) {
        magasin.instanceFirestore = { type: 'firestore', app, toJSON() { return { app: app.name }; } };
        Object.defineProperty(magasin.instanceFirestore, '_moteur', { value: magasin.moteurFirestore });
    }
    return magasin.instanceFirestore;
}

export function serverTimestamp() {
    return new FieldValue('serverTimestamp');
}

export function getDoc(ref) {
    verifierDocument(ref, 'getDoc');
    return moteurDe(ref).lireDocument(ref, 'getDoc');
}

// Toujours le serveur : hors connexion, rejet avec « unavailable » (comme le vrai SDK).
export function getDocFromServer(ref) {
    verifierDocument(ref, 'getDocFromServer');
    return moteurDe(ref).lireDocument(ref, 'getDocFromServer');
}

export function getDocs(requete) {
    if (!(requete instanceof Query)) throw erreurFirestore('invalid-argument', 'Function getDocs() requires its first argument to be of type Query.');
    return moteurDe(requete).lireRequete(requete);
}

// Remplace tout le document (ou fusionne avec { merge: true }). Les données invalides sont refusées tout de suite.
export function setDoc(ref, donnees, options) {
    verifierDocument(ref, 'setDoc');
    const operation = { chemin: ref.path, type: 'set', donnees: encoderDocument(donnees, 'setDoc'), fusion: options?.merge === true };
    return moteurDe(ref).ecrire('setDoc', [operation]);
}

// Supprimer un document absent réussit, comme avec le vrai SDK.
export function deleteDoc(ref) {
    verifierDocument(ref, 'deleteDoc');
    return moteurDe(ref).ecrire('deleteDoc', [{ chemin: ref.path, type: 'delete' }]);
}

export function runTransaction(firestore, action) {
    return moteurDe(firestore).transaction(action);
}

// Lot d'écritures : tout est enregistré, ou rien.
export function writeBatch(firestore) {
    const moteur = moteurDe(firestore);
    const operations = [];
    let envoye = false;
    const verifierPasEnvoye = () => {
        if (envoye) throw erreurFirestore('failed-precondition', 'A write batch can no longer be used after commit() has been called.');
    };
    const lot = {
        set(ref, donnees, options) {
            verifierPasEnvoye();
            verifierDocument(ref, 'WriteBatch.set');
            operations.push({ chemin: ref.path, type: 'set', donnees: encoderDocument(donnees, 'WriteBatch.set'), fusion: options?.merge === true });
            return lot;
        },
        delete(ref) {
            verifierPasEnvoye();
            verifierDocument(ref, 'WriteBatch.delete');
            operations.push({ chemin: ref.path, type: 'delete' });
            return lot;
        },
        commit() {
            verifierPasEnvoye();
            envoye = true;
            return operations.length ? moteur.ecrire('writeBatch', operations) : Promise.resolve();
        }
    };
    return lot;
}

// onSnapshot(ref, suivant, erreur), onSnapshot(ref, options, suivant, erreur) ou avec un objet { next, error }.
// Marche pour un document et pour une requête. Renvoie la fonction qui arrête l'écoute.
export function onSnapshot(cible, ...args) {
    if (!(cible instanceof DocumentReference) && !(cible instanceof Query)) {
        throw erreurFirestore('invalid-argument', 'Function onSnapshot() requires its first argument to be a DocumentReference or a Query.');
    }
    const estObservateur = valeur => valeur && typeof valeur === 'object'
        && ['next', 'error', 'complete'].some(nom => typeof valeur[nom] === 'function');
    let options = {};
    if (args[0] && typeof args[0] === 'object' && !estObservateur(args[0])) options = args.shift();
    const observateur = typeof args[0] === 'function'
        ? { next: args[0], error: args[1], complete: args[2] }
        : { next: args[0]?.next?.bind(args[0]), error: args[0]?.error?.bind(args[0]), complete: args[0]?.complete?.bind(args[0]) };
    return moteurDe(cible).ecouter(cible, options, observateur);
}
