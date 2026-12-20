// Contrat du faux SDK Firebase (mode données fictives, outils/donnees-fictives/firebase/).
//
// Les MÊMES scénarios tournent deux fois :
// - contre le faux SDK, dans `npm test` (tests/donnees-fictives-sdk.test.mjs importe `scenariosContrat`) ;
// - contre le VRAI SDK (paquet npm firebase 13.4.0) et l'émulateur Firestore, ici, avec `npm run test:emulator`.
// Si un scénario passe d'un côté et pas de l'autre, le faux s'est éloigné du vrai : il faut corriger le faux.
//
// Chaque scénario reçoit un « contexte » :
// - sdk : le module Firestore (faux ou vrai) ; db : la base vue par un compte connecté ;
// - preparer(chemin, donnees) : écrit directement sur le serveur, sans passer par le compte ;
// - lireServeur(chemin) : relit la vérité sur le serveur (données, ou null si absent) ;
// - couperReseau() / retablirReseau() : comme une coupure du Wi-Fi.
// Les écritures dans « contrat/refuse » sont refusées par le serveur (règles ici, refuser() pour le faux).
//
// Ce fichier n'enregistre ses tests que s'il est lancé directement (npm run test:emulator) : importé par npm test,
// il ne fait que fournir les scénarios, sans charger le SDK ni demander l'émulateur.
import assert from 'node:assert/strict';
import { after, before, beforeEach, test } from 'node:test';
import { pathToFileURL } from 'node:url';

export const CHEMIN_REFUSE = 'contrat/refuse';

const attendre = ms => new Promise(resoudre => setTimeout(resoudre, ms));

// Note chaque instantané reçu par une écoute (et les erreurs d'écoute), comme firestore-sdk-echo.test.mjs.
function enregistrer(sdk, ref, options = null) {
    const evenements = [];
    const surInstantane = instantane => evenements.push({
        type: 'instantane',
        titre: instantane.data()?.data?.tripTitle ?? null,
        existe: instantane.exists(),
        enAttente: instantane.metadata.hasPendingWrites,
        depuisCache: instantane.metadata.fromCache,
        heureConnue: !!instantane.data()?.updatedAt
    });
    const surErreur = erreur => evenements.push({ type: 'erreur-ecoute', code: erreur.code });
    const arreter = options ? sdk.onSnapshot(ref, options, surInstantane, surErreur) : sdk.onSnapshot(ref, surInstantane, surErreur);
    return {
        evenements,
        arreter,
        noter(type, details = {}) { evenements.push({ type, ...details }); },
        instantanes() { return evenements.filter(evenement => evenement.type === 'instantane'); },
        async attendre(condition, delai = 10000) {
            const limite = Date.now() + delai;
            while (!condition(this.instantanes())) {
                if (Date.now() > limite) throw new Error(`Instantané attendu non reçu. Reçus : ${JSON.stringify(evenements)}`);
                await attendre(10);
            }
        }
    };
}

function resume(evenements) {
    return evenements.map(evenement => (evenement.type === 'instantane'
        ? `instantané(${evenement.titre}, enAttente=${evenement.enAttente})`
        : evenement.type)).join(' → ');
}

export const scenariosContrat = [
    {
        nom: 'écriture acceptée : écho local (hasPendingWrites, heure encore nulle), promesse résolue, puis instantané confirmé',
        async executer({ sdk, db, preparer }) {
            await preparer('contrat/sejour', { data: { tripTitle: 'Version du serveur' }, updatedAt: null });
            const ref = sdk.doc(db, 'contrat', 'sejour');
            const journal = enregistrer(sdk, ref);
            await journal.attendre(instantanes => instantanes.some(i => i.titre === 'Version du serveur'));
            await sdk.setDoc(ref, { data: { tripTitle: 'Version locale' }, updatedAt: sdk.serverTimestamp() })
                .then(() => journal.noter('promesse-resolue'));
            await journal.attendre(instantanes => instantanes.some(i => i.titre === 'Version locale' && !i.enAttente));
            journal.arreter();
            const ordre = journal.evenements.map(e => (e.type === 'instantane' ? `${e.titre}:${e.enAttente}:${e.heureConnue}` : e.type));
            const echo = ordre.indexOf('Version locale:true:false');
            const promesse = ordre.indexOf('promesse-resolue');
            const confirme = ordre.indexOf('Version locale:false:true');
            assert.ok(echo > 0, `écho local avant la réponse du serveur : ${resume(journal.evenements)}`);
            assert.ok(promesse > echo, `promesse résolue après l'écho : ${resume(journal.evenements)}`);
            assert.ok(confirme > promesse, `instantané confirmé (avec l'heure du serveur) après la promesse : ${resume(journal.evenements)}`);
        }
    },
    {
        nom: 'écriture refusée : écho local, promesse rejetée (permission-denied), puis retour à la version du serveur, sans erreur d’écoute',
        async executer({ sdk, db, preparer }) {
            await preparer(CHEMIN_REFUSE, { data: { tripTitle: 'Version du serveur' }, updatedAt: null });
            const ref = sdk.doc(db, CHEMIN_REFUSE);
            const journal = enregistrer(sdk, ref);
            await journal.attendre(instantanes => instantanes.some(i => i.titre === 'Version du serveur'));
            await assert.rejects(sdk.setDoc(ref, { data: { tripTitle: 'Refusée' }, updatedAt: sdk.serverTimestamp() }), erreur => {
                journal.noter('promesse-rejetee', { code: erreur.code });
                return erreur.code === 'permission-denied';
            });
            await journal.attendre(instantanes => {
                const echo = instantanes.findIndex(i => i.titre === 'Refusée' && i.enAttente);
                return echo > 0 && instantanes.slice(echo + 1).some(i => i.titre === 'Version du serveur' && !i.enAttente);
            });
            journal.arreter();
            const types = journal.evenements.map(e => (e.type === 'instantane' ? e.titre : e.type));
            assert.ok(types.indexOf('Refusée') < types.indexOf('promesse-rejetee'), `écho avant le rejet : ${resume(journal.evenements)}`);
            assert.ok(types.lastIndexOf('Version du serveur') > types.indexOf('promesse-rejetee'), `retour à la version du serveur après le rejet : ${resume(journal.evenements)}`);
            assert.equal(journal.evenements.some(e => e.type === 'erreur-ecoute'), false, 'seule la promesse échoue, pas l’écoute');
        }
    },
    {
        nom: 'sans changement de données, la confirmation n’est livrée qu’avec includeMetadataChanges',
        async executer({ sdk, db, preparer }) {
            await preparer('contrat/meta', { data: { tripTitle: 'Version du serveur' }, updatedAt: null });
            const ref = sdk.doc(db, 'contrat', 'meta');
            const parDefaut = enregistrer(sdk, ref);
            const avecMeta = enregistrer(sdk, ref, { includeMetadataChanges: true });
            await parDefaut.attendre(instantanes => instantanes.some(i => i.titre === 'Version du serveur'));
            await avecMeta.attendre(instantanes => instantanes.some(i => i.titre === 'Version du serveur' && !i.enAttente && !i.depuisCache));
            await sdk.setDoc(ref, { data: { tripTitle: 'Sans horodatage' }, updatedAt: null });
            await avecMeta.attendre(instantanes => instantanes.some(i => i.titre === 'Sans horodatage' && !i.enAttente));
            await attendre(300);
            parDefaut.arreter();
            avecMeta.arreter();
            assert.deepEqual(parDefaut.instantanes().filter(i => i.titre === 'Sans horodatage').map(i => i.enAttente), [true],
                'options par défaut : seul l’écho arrive, la promesse de setDoc est le seul signal de confirmation');
        }
    },
    {
        nom: 'écoute arrêtée (fonction renvoyée par onSnapshot) : plus aucun instantané, même pour une écriture de cet onglet',
        async executer({ sdk, db, preparer, lireServeur }) {
            // firebase-sync.js arrête l'écoute d'un séjour quand on en ouvre un autre : l'ancienne écoute ne doit
            // plus rien recevoir, sinon elle afficherait les données d'un séjour qui n'est plus à l'écran.
            await preparer('contrat/arret', { data: { tripTitle: 'Version du serveur' }, updatedAt: null });
            const ref = sdk.doc(db, 'contrat', 'arret');
            const journal = enregistrer(sdk, ref);
            await journal.attendre(instantanes => instantanes.some(i => i.titre === 'Version du serveur' && !i.depuisCache));
            journal.arreter();
            const avant = journal.evenements.length;
            await sdk.setDoc(ref, { data: { tripTitle: 'Après l’arrêt' }, updatedAt: sdk.serverTimestamp() });
            await attendre(300);
            assert.equal(journal.evenements.length, avant, `rien après l’arrêt : ${resume(journal.evenements)}`);
            assert.equal((await lireServeur('contrat/arret')).data.tripTitle, 'Après l’arrêt', 'l’écriture est bien partie');
        }
    },
    {
        nom: 'writeBatch : tout ou rien, et la même heure du serveur pour tout le lot',
        async executer({ sdk, db, lireServeur }) {
            const refuse = sdk.writeBatch(db);
            refuse.set(sdk.doc(db, 'contrat', 'lot-a'), { titre: 'A', creeLe: sdk.serverTimestamp() });
            refuse.set(sdk.doc(db, CHEMIN_REFUSE), { titre: 'refusé' });
            await assert.rejects(refuse.commit(), erreur => erreur.code === 'permission-denied');
            assert.equal(await lireServeur('contrat/lot-a'), null, 'rien du lot refusé n’est enregistré');

            const accepte = sdk.writeBatch(db);
            accepte.set(sdk.doc(db, 'contrat', 'lot-a'), { titre: 'A', creeLe: sdk.serverTimestamp() });
            accepte.set(sdk.doc(db, 'contrat', 'lot-b'), { titre: 'B', creeLe: sdk.serverTimestamp() });
            await accepte.commit();
            const a = await lireServeur('contrat/lot-a');
            const b = await lireServeur('contrat/lot-b');
            assert.equal(a.titre, 'A');
            assert.equal(b.titre, 'B');
            assert.ok(a.creeLe instanceof sdk.Timestamp);
            assert.equal(a.creeLe.toMillis(), b.creeLe.toMillis(), 'une seule heure du serveur pour le lot');
            assert.throws(() => accepte.set(sdk.doc(db, 'contrat', 'lot-c'), { titre: 'C' }), 'un lot envoyé ne sert plus');
        }
    },
    {
        nom: 'collectionGroup + where(« uid », « == ») : seulement les fiches demandées, avec leur chemin complet',
        async executer({ sdk, db, preparer }) {
            await preparer('contrat/g1/membres/u1', { uid: 'u1', role: 'owner' });
            await preparer('contrat/g2/sejours/s1/membres/u1', { uid: 'u1', role: 'editor' });
            await preparer('contrat/g1/membres/u2', { uid: 'u2', role: 'editor' });
            await preparer('contrat/g1/autres/u1', { uid: 'u1', role: 'autre' });
            const resultat = await sdk.getDocs(sdk.query(sdk.collectionGroup(db, 'membres'), sdk.where('uid', '==', 'u1')));
            assert.equal(resultat.size, 2);
            assert.deepEqual(resultat.docs.map(document => document.ref.path).sort(), ['contrat/g1/membres/u1', 'contrat/g2/sejours/s1/membres/u1']);
            const segments = resultat.docs.map(document => document.ref.path.split('/')).find(morceaux => morceaux.length === 6);
            assert.equal(segments[2], 'sejours', 'le chemin se découpe comme dans loadMemberships');
            let compte = 0;
            resultat.forEach(document => { compte += 1; assert.equal(document.data().uid, 'u1'); assert.equal(document.id, 'u1'); });
            assert.equal(compte, 2);
        }
    },
    {
        nom: 'dates : un Timestamp ou une Date écrits sont relus comme Timestamp identiques ; serverTimestamp devient un Timestamp',
        async executer({ sdk, db }) {
            const quand = new Date('2027-01-02T03:04:05.678Z');
            const ref = sdk.doc(db, 'contrat', 'dates');
            await sdk.setDoc(ref, { expiresAt: sdk.Timestamp.fromDate(quand), date: quand, createdAt: sdk.serverTimestamp() });
            const lu = (await sdk.getDoc(ref)).data();
            assert.ok(lu.expiresAt instanceof sdk.Timestamp);
            assert.equal(lu.expiresAt.toDate().getTime(), quand.getTime());
            assert.equal(lu.expiresAt.toMillis(), quand.getTime());
            assert.ok(lu.date instanceof sdk.Timestamp, 'une Date devient un Timestamp');
            assert.equal(lu.date.toMillis(), quand.getTime());
            assert.ok(lu.createdAt instanceof sdk.Timestamp);
            assert.ok(Math.abs(lu.createdAt.toMillis() - Date.now()) < 60000, 'heure du serveur proche de maintenant');
        }
    },
    {
        nom: 'document absent : exists() faux et data() undefined ; supprimer un document absent réussit',
        async executer({ sdk, db, lireServeur, preparer }) {
            const ref = sdk.doc(db, 'contrat', 'absent');
            const instantane = await sdk.getDoc(ref);
            assert.equal(instantane.exists(), false);
            assert.equal(instantane.data(), undefined);
            assert.equal(instantane.id, 'absent');
            assert.equal(instantane.ref.path, 'contrat/absent');
            await sdk.deleteDoc(ref);
            await preparer('contrat/a-supprimer', { titre: 'bientôt supprimé' });
            await sdk.deleteDoc(sdk.doc(db, 'contrat/a-supprimer'));
            assert.equal(await lireServeur('contrat/a-supprimer'), null);
        }
    },
    {
        nom: 'getDocs sur une collection : les documents de cette collection seulement, triés par identifiant',
        async executer({ sdk, db, preparer }) {
            await preparer('contrat/liste/elements/b', { n: 2 });
            await preparer('contrat/liste/elements/a', { n: 1 });
            await preparer('contrat/liste/elements/a/sous/x', { n: 9 });
            await preparer('contrat/liste/autres/c', { n: 3 });
            const resultat = await sdk.getDocs(sdk.collection(db, 'contrat', 'liste', 'elements'));
            assert.deepEqual(resultat.docs.map(document => document.id), ['a', 'b']);
            assert.deepEqual(resultat.docs.map(document => document.data().n), [1, 2]);
            assert.equal(resultat.empty, false);
        }
    },
    {
        nom: 'données invalides (undefined, tableau dans un tableau) : invalid-argument, rien n’est écrit',
        async executer({ sdk, db, lireServeur }) {
            const ref = sdk.doc(db, 'contrat', 'invalide');
            await assert.rejects(async () => sdk.setDoc(ref, { titre: undefined }), erreur => erreur.code === 'invalid-argument');
            await assert.rejects(async () => sdk.setDoc(ref, { grille: [[1, 2]] }), erreur => erreur.code === 'invalid-argument');
            assert.throws(() => sdk.doc(db, 'contrat'), 'une référence de document a un nombre pair de segments');
            assert.equal(await lireServeur('contrat/invalide'), null);
        }
    },
    {
        nom: 'hors connexion : écriture en attente (écho), getDocFromServer « unavailable », envoi au retour du réseau',
        async executer({ sdk, db, preparer, lireServeur, couperReseau, retablirReseau }) {
            await preparer('contrat/reseau', { data: { tripTitle: 'Version du serveur' }, updatedAt: null });
            const ref = sdk.doc(db, 'contrat', 'reseau');
            const journal = enregistrer(sdk, ref);
            await journal.attendre(instantanes => instantanes.some(i => i.titre === 'Version du serveur'));
            await couperReseau();
            let resolue = false;
            const ecriture = sdk.setDoc(ref, { data: { tripTitle: 'Saisie hors ligne' }, updatedAt: sdk.serverTimestamp() }).then(() => { resolue = true; });
            await journal.attendre(instantanes => instantanes.some(i => i.titre === 'Saisie hors ligne' && i.enAttente));
            await assert.rejects(sdk.getDocFromServer(ref), erreur => erreur.code === 'unavailable');
            const depuisLeCache = await sdk.getDoc(ref);
            assert.equal(depuisLeCache.metadata.fromCache, true);
            assert.equal(depuisLeCache.metadata.hasPendingWrites, true);
            assert.equal(depuisLeCache.data().data.tripTitle, 'Saisie hors ligne');
            await attendre(300);
            assert.equal(resolue, false, 'hors connexion, la promesse attend');
            assert.equal((await lireServeur('contrat/reseau')).data.tripTitle, 'Version du serveur');
            await retablirReseau();
            await ecriture;
            await journal.attendre(instantanes => instantanes.some(i => i.titre === 'Saisie hors ligne' && !i.enAttente));
            journal.arreter();
            assert.equal((await lireServeur('contrat/reseau')).data.tripTitle, 'Saisie hors ligne');
        }
    }
];

// --- Exécution contre le vrai SDK, seulement quand ce fichier est lancé directement ---

const lanceDirectement = Boolean(process.argv[1]) && import.meta.url === pathToFileURL(process.argv[1]).href;

if (lanceDirectement && !process.env.FIRESTORE_EMULATOR_HOST) {
    test('contrat du faux SDK contre le vrai SDK', { skip: 'à lancer avec npm run test:emulator (émulateur Firestore)' }, () => {});
} else if (lanceDirectement) {
    const { initializeTestEnvironment } = await import('@firebase/rules-unit-testing');
    const firestore = await import('firebase/firestore');
    firestore.setLogLevel(process.env.FIRESTORE_DEBUG ? 'debug' : 'error');

    // Projet distinct des autres fichiers de l'émulateur (chacun a ses règles).
    const PROJECT_ID = 'demo-getready-contrat';
    const RULES = `rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /contrat/{docId} {
      allow read: if request.auth != null;
      allow write: if request.auth != null && docId != 'refuse';
    }
    // Sous-collections de contrat/… : au moins un segment de plus (un joker « ** » seul accepterait aussi zéro
    // segment, donc contrat/refuse lui-même, et le refus ne s'appliquerait plus).
    match /contrat/{docId}/{sousCollection}/{reste=**} {
      allow read, write: if request.auth != null;
    }
    // Requête collectionGroup('membres') : la règle doit commencer par un joker récursif.
    match /{chemin=**}/membres/{membre} {
      allow read: if request.auth != null;
    }
  }
}`;

    let testEnv;
    before(async () => {
        testEnv = await initializeTestEnvironment({ projectId: PROJECT_ID, firestore: { rules: RULES } });
    });
    after(async () => {
        await testEnv?.cleanup();
    });
    beforeEach(async () => {
        await testEnv.clearFirestore();
    });

    let numero = 0;
    for (const scenario of scenariosContrat) {
        test(`contrat (vrai SDK) : ${scenario.nom}`, async () => {
            numero += 1;
            const db = testEnv.authenticatedContext(`compte-contrat-${numero}`, { email: `contrat-${numero}@exemple.test` }).firestore();
            await scenario.executer({
                sdk: firestore,
                db,
                async preparer(chemin, donnees) {
                    await testEnv.withSecurityRulesDisabled(async contexte => {
                        await firestore.setDoc(firestore.doc(contexte.firestore(), chemin), donnees);
                    });
                },
                async lireServeur(chemin) {
                    let resultat = null;
                    await testEnv.withSecurityRulesDisabled(async contexte => {
                        const instantane = await firestore.getDoc(firestore.doc(contexte.firestore(), chemin));
                        resultat = instantane.exists() ? instantane.data() : null;
                    });
                    return resultat;
                },
                couperReseau: () => firestore.disableNetwork(db),
                retablirReseau: () => firestore.enableNetwork(db)
            });
        });
    }
}
