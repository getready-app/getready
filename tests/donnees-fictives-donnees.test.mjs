// Données de départ du mode « données fictives » (outils/donnees-fictives/donnees.mjs et fichiers/*.json) :
// tout est inventé et reconnaissable, les chemins et les champs sont ceux de js/firebase-sync.js, et chaque séjour
// a la forme attendue par js/app.js. Sans réseau.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

import {
    COMPTES_FICTIFS,
    INVITATIONS_FICTIVES,
    MOT_DE_PASSE_FICTIF,
    PRENOMS_AUTORISES,
    creerBaseFictive
} from '../outils/donnees-fictives/donnees.mjs';

const lire = chemin => readFile(new URL(chemin, import.meta.url), 'utf8');
const appSource = await lire('../js/app.js');
const syncSource = await lire('../js/firebase-sync.js');
const htmlSource = await lire('../index.html');
const copieFictive = JSON.parse(await lire('../outils/donnees-fictives/fichiers/copie-fictive.json'));
const copieInvalide = JSON.parse(await lire('../outils/donnees-fictives/fichiers/copie-invalide.json'));

// Jour J de référence (et deux autres, pour vérifier les calculs de dates, dont un passage d'année).
const J = new Date(2026, 11, 17, 9, 30);
const base = creerBaseFictive(J);
const documents = base.documents;
const INTERDIT = /Mohamed|Mélissa|Melissa|Inès|Japon|Lisbonne|AIza/i;

// createEmptyTripData() de js/app.js, découpée par son texte (comme les autres tests).
const createEmptyTripData = new Function(`${appSource.match(/function createEmptyTripData\(\) \{[\s\S]*?\n\}/)[0]}; return createEmptyTripData;`)();
// Listes obligatoires de importTripBackup() (js/app.js).
const LISTES_IMPORT = JSON.parse(appSource.match(/const requiredLists = (\[[^\]]*\]);/)[1].replace(/'/g, '"'));

function validerCopie(copie) {
    const data = copie?.format === 'cap-commun-backup' && copie?.version === 1 ? copie.data : null;
    return !!data && typeof data === 'object' && !Array.isArray(data) && typeof data.tripTitle === 'string'
        && LISTES_IMPORT.every(cle => Array.isArray(data[cle]));
}

// Valeurs des <option> d'un <select id="…"> d'index.html.
function options(id) {
    const bloc = htmlSource.match(new RegExp(`<select id="${id}"[^>]*>([\\s\\S]*?)</select>`))[1];
    return [...bloc.matchAll(/<option value="([^"]*)"/g)].map(m => m[1]);
}

// Noms des champs d'un objet écrit par js/firebase-sync.js, par exemple setDoc(inviteRef, { … }).
function champsEcrits(motif) {
    const corps = syncSource.match(motif)?.[1];
    assert.ok(corps, `écriture introuvable dans js/firebase-sync.js : ${motif}`);
    return [...corps.matchAll(/^\s*(\w+)(?=[:,\s])/gm)].map(m => m[1]).sort();
}

const sejours = Object.entries(documents).filter(([chemin]) => /^userTrips\/[^/]+(\/trips\/[^/]+)?$/.test(chemin));
const fiches = Object.entries(documents).filter(([chemin]) => chemin.split('/').at(-2) === 'members');
const invitations = Object.entries(documents).filter(([chemin]) => chemin.startsWith('tripInvites/'));
const estHorodatage = valeur => valeur?.__type === 'Timestamp' && Number.isInteger(valeur.seconds) && Number.isInteger(valeur.nanoseconds);
const enDate = valeur => new Date(valeur.seconds * 1000 + valeur.nanoseconds / 1e6);
const sejour = chemin => documents[chemin].data;

function toutesLesChaines(valeur, resultat = []) {
    if (typeof valeur === 'string') resultat.push(valeur);
    else if (Array.isArray(valeur)) valeur.forEach(element => toutesLesChaines(element, resultat));
    else if (valeur && typeof valeur === 'object') for (const [cle, element] of Object.entries(valeur)) { resultat.push(cle); toutesLesChaines(element, resultat); }
    return resultat;
}

test('aucune donnée réelle : ni nom, ni Japon, ni Lisbonne, ni clé, dans la base, les copies et les fichiers du faux SDK', async () => {
    assert.doesNotMatch(JSON.stringify(base), INTERDIT);
    assert.doesNotMatch(JSON.stringify(copieFictive), INTERDIT);
    assert.doesNotMatch(JSON.stringify(copieInvalide), INTERDIT);
    for (const fichier of ['donnees.mjs', 'firebase/magasin.mjs', 'firebase/firebase-app.mjs', 'firebase/firebase-auth.mjs', 'firebase/firebase-firestore.mjs']) {
        assert.doesNotMatch(await lire(`../outils/donnees-fictives/${fichier}`), INTERDIT, fichier);
    }
    // Le jour de création reste lisible, et la base est du JSON simple.
    assert.deepEqual(JSON.parse(JSON.stringify(base)), base);
    assert.deepEqual(creerBaseFictive(J), base, 'même jour J, même base');
});

test('comptes et adresses : uid « fictif-… », adresses @exemple.test, displayName null, mot de passe de test seulement dans la base', () => {
    assert.deepEqual(Object.keys(base.comptes).sort(), ['fictif-jules', 'fictif-lea', 'fictif-sami', 'fictif-yanis']);
    assert.deepEqual(COMPTES_FICTIFS.map(compte => compte.uid).sort(), Object.keys(base.comptes).sort());
    for (const compte of COMPTES_FICTIFS) {
        assert.equal('motDePasse' in compte, false, 'la liste publique n’a pas de mot de passe');
        assert.ok(PRENOMS_AUTORISES.includes(compte.prenom));
        assert.deepEqual(base.comptes[compte.uid], { email: compte.email, motDePasse: MOT_DE_PASSE_FICTIF, displayName: null });
    }
    assert.ok(MOT_DE_PASSE_FICTIF.length >= 6, 'accepté par le formulaire (6 caractères minimum)');
    const adresses = toutesLesChaines(base).flatMap(texte => texte.match(/[^\s"'<>()@]+@[^\s"'<>()@]+/g) || []);
    assert.ok(adresses.length > 10);
    for (const adresse of adresses) assert.match(adresse, /^[a-z]+@exemple\.test$/, adresse);
    for (const [chemin, donnees] of Object.entries(documents)) {
        for (const segment of chemin.split('/').filter((_s, index) => index % 2 === 1)) {
            assert.match(segment, /^(fictif-|invitation-fictive-)[a-z-]+$/, `identifiant de ${chemin}`);
        }
        for (const champ of ['uid', 'ownerUid', 'createdBy']) {
            if (donnees[champ] !== undefined) assert.match(donnees[champ], /^fictif-[a-z]+$/, `${chemin}.${champ}`);
        }
    }
});

test('chaque séjour, invitation et copie porte « (fictif) » dans son titre', () => {
    assert.equal(sejours.length, 4);
    for (const [chemin, document] of sejours) {
        assert.match(document.tripTitle, /\(fictif\)$/, chemin);
        assert.equal(document.data.tripTitle, document.tripTitle, `${chemin} : même titre dedans et dehors`);
    }
    for (const [chemin, invitation] of invitations) assert.match(invitation.tripTitle, /\(fictif\)$/, chemin);
    assert.match(copieFictive.data.tripTitle, /\(fictif\)$/);
    assert.match(copieInvalide.data.tripTitle, /\(fictif\)$/);
});

test('prénoms : seulement Léa, Yanis, Sami, Jules et Nora (participants, payeurs, parts, textes)', () => {
    for (const data of [...sejours.map(([, document]) => document.data), copieFictive.data]) {
        const noms = [...data.budgetPeople];
        for (const depense of data.budget) noms.push(...depense.payeurs, ...(depense.beneficiaires || []), ...Object.keys(depense.parts || {}));
        for (const nom of noms) assert.ok(PRENOMS_AUTORISES.includes(nom), `${data.tripTitle} : prénom « ${nom} »`);
        for (const depense of data.budget) for (const nom of [...depense.payeurs, ...(depense.beneficiaires || [])]) {
            assert.ok(data.budgetPeople.includes(nom), `${data.tripTitle} : ${nom} fait partie des participants`);
        }
    }
    // Dans les textes : les personnes citées (« X et Y sont des voyageurs fictifs », « Séjour de X ») sont de la liste.
    const textes = toutesLesChaines([base.documents, copieFictive]).join('\n');
    const cites = [
        ...[...textes.matchAll(/(\p{Lu}\p{Ll}+) et (\p{Lu}\p{Ll}+) sont des voyageurs fictifs/gu)].flatMap(m => [m[1], m[2]]),
        ...[...textes.matchAll(/Séjour de (\p{Lu}\p{Ll}+)/gu)].map(m => m[1]),
        ...[...textes.matchAll(/partagé avec (\p{Lu}\p{Ll}+)/gu)].map(m => m[1]),
        ...[...textes.matchAll(/[Pp]ermis de conduire de (\p{Lu}\p{Ll}+) et de (\p{Lu}\p{Ll}+)/gu)].flatMap(m => [m[1], m[2]])
    ];
    assert.ok(cites.length >= 6, `personnes citées dans les textes : ${cites.join(', ')}`);
    for (const prenom of cites) assert.ok(PRENOMS_AUTORISES.includes(prenom), `prénom cité : ${prenom}`);
});

test('réservations « FICTIF-… », vols ZZ de la « Compagnie fictive (ZZ) » ; Montréal a ZZ1234 (aller) et ZZ1235 (retour)', () => {
    for (const [, document] of sejours) {
        for (const billet of document.data.billets) if (billet.reference) assert.match(billet.reference, /^FICTIF-/, billet.nom);
        for (const vol of document.data.vols) {
            assert.match(vol.num1, /^ZZ\d{4}$/);
            assert.equal(vol.compagnie, 'Compagnie fictive (ZZ)');
            assert.match(vol.pnr, /^FICTIF-/);
        }
    }
    const vols = sejour('userTrips/fictif-lea/trips/fictif-montreal').vols;
    assert.deepEqual(vols.map(vol => [vol.num1, vol.type, vol.dep, vol.arr]), [['ZZ1234', 'Aller', 'CDG', 'YUL'], ['ZZ1235', 'Retour', 'YUL', 'CDG']]);
});

test('chemins identiques à ceux que lit et écrit js/firebase-sync.js', () => {
    for (const morceau of [
        "firestoreSdk.doc(db, 'userTrips', ownerUid)",
        "firestoreSdk.doc(db, 'userTrips', ownerUid, 'trips', tripId)",
        "firestoreSdk.doc(db, 'userTrips', ownerUid, 'members', memberUid)",
        "firestoreSdk.doc(db, 'userTrips', ownerUid, 'trips', tripId, 'members', memberUid)",
        "firestoreSdk.doc(db, 'tripInvites', token)",
        "firestoreSdk.collectionGroup(db, 'members')",
        "firestoreSdk.where('uid', '==', user.uid)"
    ]) assert.ok(syncSource.includes(morceau), `js/firebase-sync.js utilise toujours ${morceau}`);
    const formes = [
        /^userTrips\/fictif-[a-z]+$/,
        /^userTrips\/fictif-[a-z]+\/members\/fictif-[a-z]+$/,
        /^userTrips\/fictif-[a-z]+\/trips\/fictif-[a-z]+$/,
        /^userTrips\/fictif-[a-z]+\/trips\/fictif-[a-z]+\/members\/fictif-[a-z]+$/,
        /^tripInvites\/invitation-fictive-[a-z]+$/
    ];
    for (const chemin of Object.keys(documents)) assert.ok(formes.some(forme => forme.test(chemin)), chemin);
});

test('documents avec les mêmes champs que ceux écrits par js/firebase-sync.js', () => {
    const champsSejour = champsEcrits(/firestoreSdk\.setDoc\(context\.tripRef, \{([\s\S]*?)\}\);/);
    const champsCreation = champsEcrits(/batch\.set\(ref, \{([\s\S]*?)\}\);/);
    const champsMembre = champsEcrits(/firestoreSdk\.setDoc\(memberRef, \{([\s\S]*?)\}\);\n\s*\}\n\s*url\.searchParams/);
    const champsInvitation = champsEcrits(/firestoreSdk\.setDoc\(inviteRef, \{([\s\S]*?)\}\);/);
    for (const [chemin, document] of sejours) {
        const segments = chemin.split('/');
        const historique = segments.length === 2;
        assert.deepEqual(Object.keys(document).sort(), historique ? champsSejour : champsCreation, chemin);
        assert.equal(document.ownerUid, segments[1]);
        assert.equal(document.tripId, historique ? 'legacy' : segments[3]);
        assert.ok(estHorodatage(document.updatedAt));
    }
    for (const [chemin, fiche] of fiches) {
        const segments = chemin.split('/');
        const attendus = fiche.inviteId ? champsMembre : champsMembre.filter(champ => champ !== 'inviteId');
        assert.deepEqual(Object.keys(fiche).sort(), attendus, chemin);
        assert.equal(fiche.uid, segments.at(-1));
        assert.equal(fiche.ownerUid, segments[1]);
        assert.equal(fiche.tripId, segments.length === 6 ? segments[3] : 'legacy');
        assert.ok(['owner', 'editor'].includes(fiche.role));
        assert.equal(fiche.role === 'owner', fiche.uid === fiche.ownerUid, `${chemin} : seul l’organisateur est owner`);
        assert.equal(fiche.email, base.comptes[fiche.uid].email);
        assert.ok(estHorodatage(fiche.joinedAt));
        if (fiche.inviteId) {
            const invitation = documents[`tripInvites/${fiche.inviteId}`];
            assert.ok(invitation, `${chemin} : invitation utilisée présente (« Retirer » l’invalide)`);
            assert.equal(invitation.inviteeEmail, fiche.email);
            assert.equal(invitation.ownerUid, fiche.ownerUid);
            assert.equal(invitation.tripId, fiche.tripId);
        }
    }
    for (const [chemin, invitation] of invitations) {
        assert.deepEqual(Object.keys(invitation).sort(), champsInvitation, chemin);
        assert.ok(estHorodatage(invitation.createdAt) && estHorodatage(invitation.expiresAt));
        assert.equal(invitation.createdBy, invitation.ownerUid);
        const cheminSejour = invitation.tripId === 'legacy' ? `userTrips/${invitation.ownerUid}` : `userTrips/${invitation.ownerUid}/trips/${invitation.tripId}`;
        assert.equal(invitation.tripTitle, documents[cheminSejour].tripTitle, `${chemin} : séjour existant`);
    }
    // Chaque séjour existant a sa fiche « owner ».
    for (const [chemin, document] of sejours) assert.equal(documents[`${chemin}/members/${document.ownerUid}`]?.role, 'owner', chemin);
});

test('chaque séjour a la forme attendue par js/app.js et passe la validation d’import', () => {
    const cles = Object.keys(createEmptyTripData());
    const valeurs = {
        tripType: options('edit-trip-type'), tripGroup: options('edit-trip-group'), categorie: options('bud-cat'),
        methode: options('bud-methode'), statut: options('billet-statut'), type: options('transport-type'), checklist: options('check-cat')
    };
    for (const data of [...sejours.map(([, document]) => document.data), copieFictive.data]) {
        const nom = data.tripTitle;
        for (const cle of cles) assert.ok(cle in data, `${nom} : champ ${cle}`);
        assert.ok(validerCopie({ format: 'cap-commun-backup', version: 1, data }), `${nom} : importable`);
        assert.ok(valeurs.tripType.includes(data.tripType), `${nom} : type ${data.tripType}`);
        assert.ok(valeurs.tripGroup.includes(data.tripGroup), `${nom} : groupe ${data.tripGroup}`);
        for (const etape of data.programme) {
            for (const champ of ['id', 'ville', 'hotel', 'dateStart', 'dateEnd', 'maps', 'jours', 'activites']) assert.ok(champ in etape, `${nom} : étape.${champ}`);
            for (const activite of etape.activites) {
                for (const champ of ['id', 'date', 'heure', 'texte', 'lien']) assert.ok(champ in activite, `${nom} : activité.${champ}`);
                assert.ok(etape.jours.includes(activite.date), `${nom} : « ${activite.texte} » tombe un jour de l’étape`);
            }
        }
        for (const element of data.checklist) assert.ok(valeurs.checklist.includes(element.categorie), `${nom} : catégorie ${element.categorie}`);
        for (const depense of data.budget) {
            for (const champ of ['id', 'nom', 'amount', 'currency', 'eur', 'categorie', 'payeurs', 'methode', 'paid']) assert.ok(champ in depense, `${nom} : dépense.${champ}`);
            assert.ok(valeurs.categorie.includes(depense.categorie), `${nom} : catégorie ${depense.categorie}`);
            assert.ok(valeurs.methode.includes(depense.methode), `${nom} : moyen ${depense.methode}`);
            assert.ok(!depense.paid || depense.payeurs.length > 0, `${nom} : une dépense payée a un payeur`);
        }
        for (const billet of data.billets) assert.ok(valeurs.statut.includes(billet.statut), `${nom} : statut ${billet.statut}`);
        for (const trajet of data.transports) assert.ok(valeurs.type.includes(trajet.type), `${nom} : transport ${trajet.type}`);
        for (const info of data.infos) for (const source of info.sources || []) assert.match(source.url, /^https:\/\/www\.example\.org\//, 'lien d’exemple seulement');
        const identifiants = [...data.programme, ...data.budget, ...data.billets, ...data.transports, ...data.infos].map(element => element.id);
        assert.equal(new Set(identifiants).size, identifiants.length, `${nom} : identifiants uniques`);
    }
});

test('dates calculées à partir du jour J, au format de l’appli (« 17 déc. »), y compris au passage d’une année', () => {
    const format = date => date.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
    const iso = date => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
    const decale = (jour, n) => new Date(jour.getFullYear(), jour.getMonth(), jour.getDate() + n, 12);
    for (const jour of [J, new Date(2026, 11, 30, 23, 50), new Date(2027, 1, 28, 0, 10)]) {
        const donnees = creerBaseFictive(jour).documents;
        const attendu = { 'userTrips/fictif-lea': [30, 36], 'userTrips/fictif-lea/trips/fictif-montreal': [-2, 5], 'userTrips/fictif-yanis/trips/fictif-marseille': [90, 92] };
        for (const [chemin, [debut, fin]] of Object.entries(attendu)) {
            const data = donnees[chemin].data;
            assert.equal(data.tripStart, iso(decale(jour, debut)), `${chemin} début`);
            assert.equal(data.tripEnd, iso(decale(jour, fin)), `${chemin} fin`);
            // Toutes les dates courtes tombent pendant le séjour et s'écrivent comme dateToStoredValue() de js/app.js.
            const permises = new Set();
            for (let n = debut; n <= fin; n += 1) permises.add(format(decale(jour, n)));
            const courtes = [
                ...data.programme.flatMap(etape => [etape.dateStart, etape.dateEnd, ...etape.jours, ...etape.activites.map(activite => activite.date)]),
                ...data.vols.map(vol => vol.date), ...data.transports.map(trajet => trajet.date), ...data.billets.map(billet => billet.date)
            ];
            for (const date of courtes) assert.ok(permises.has(date), `${chemin} : « ${date} » (jour J = ${jour.toISOString()})`);
            for (const etape of data.programme) {
                assert.equal(etape.jours[0], etape.dateStart);
                assert.equal(etape.jours.at(-1), etape.dateEnd);
                assert.equal(new Set(etape.jours).size, etape.jours.length);
            }
        }
        // Montréal : séjour en cours, avec des activités aujourd'hui (carte « Aujourd'hui » de l'accueil).
        const montreal = donnees['userTrips/fictif-lea/trips/fictif-montreal'].data;
        assert.ok(montreal.tripStart <= iso(jour) && iso(jour) <= montreal.tripEnd);
        assert.ok(montreal.programme[0].activites.filter(activite => activite.date === format(decale(jour, 0))).length >= 2);
        // Idées : sans dates.
        const idees = donnees['userTrips/fictif-lea/trips/fictif-idees'].data;
        assert.equal(idees.tripStart, '');
        assert.equal(idees.tripEnd, '');
        // Invitations : la valide expire après J, l'expirée avant J.
        assert.ok(enDate(donnees[`tripInvites/${INVITATIONS_FICTIVES.valide}`].expiresAt) > jour);
        assert.ok(enDate(donnees[`tripInvites/${INVITATIONS_FICTIVES.nora}`].expiresAt) > jour);
        assert.ok(enDate(donnees[`tripInvites/${INVITATIONS_FICTIVES.expiree}`].expiresAt) < jour);
    }
});

test('le jeu couvre les écrans : 4 séjours pour Léa, aucun pour Sami, séjour introuvable pour Jules, Nora sans compte', () => {
    const sejoursDe = uid => fiches.filter(([, fiche]) => fiche.uid === uid).map(([chemin]) => chemin.split('/').slice(0, -2).join('/'));
    assert.equal(sejoursDe('fictif-lea').length, 4, 'le sélecteur de séjours s’affiche (plus d’un séjour)');
    assert.deepEqual(sejoursDe('fictif-sami'), []);
    assert.deepEqual(sejoursDe('fictif-jules'), ['userTrips/fictif-yanis/trips/fictif-supprime']);
    assert.equal(documents['userTrips/fictif-yanis/trips/fictif-supprime'], undefined, 'document absent volontairement (séjour E)');
    assert.equal(Object.values(base.comptes).some(compte => compte.email === 'nora@exemple.test'), false);
    assert.equal(documents['userTrips/fictif-yanis/trips/fictif-marseille/members/fictif-lea'].role, 'editor', 'séjour de Yanis partagé avec Léa');
    assert.equal(documents['userTrips/fictif-lea/members/fictif-yanis'].role, 'editor', 'séjour A partagé avec Yanis');

    const sami = invitations.filter(([, invitation]) => invitation.inviteeEmail === 'sami@exemple.test').map(([chemin]) => chemin);
    assert.deepEqual(sami.sort(), [`tripInvites/${INVITATIONS_FICTIVES.expiree}`, `tripInvites/${INVITATIONS_FICTIVES.valide}`]);
    assert.equal(documents[`tripInvites/${INVITATIONS_FICTIVES.nora}`].inviteeEmail, 'nora@exemple.test');

    const bretagne = sejour('userTrips/fictif-lea');
    const payees = bretagne.budget.filter(depense => depense.paid);
    assert.equal(payees.length, 3);
    assert.deepEqual(payees.flatMap(depense => depense.payeurs).sort(), ['Léa', 'Léa', 'Yanis'], 'avances de Léa (2) et de Yanis (1)');
    assert.ok(bretagne.budget.some(depense => depense.currency !== 'EUR'), 'une dépense en devise étrangère');
    assert.deepEqual(bretagne.billets.map(billet => billet.statut).sort(), ['a-reserver', 'annule', 'confirme']);
    assert.equal(bretagne.programme.length, 3);
    assert.equal(bretagne.checklist.length, 8);
    assert.equal(bretagne.checklist.filter(element => element.checked).length, 3);
    assert.equal(new Set(bretagne.checklist.map(element => element.categorie)).size, 3);
    assert.equal(bretagne.transports.length, 2);
    assert.equal(bretagne.infos.length, 4);

    const montreal = sejour('userTrips/fictif-lea/trips/fictif-montreal');
    assert.equal(montreal.budget.filter(depense => depense.currency === 'CAD').length, 3);
    assert.equal(montreal.budgetCurrency, 'EUR');
    assert.match(montreal.programme[0].maps, /[?&]q=-?\d+\.\d+,-?\d+\.\d+$/, 'coordonnées dans le lien (météo et carte)');

    const idees = sejour('userTrips/fictif-lea/trips/fictif-idees');
    for (const cle of LISTES_IMPORT) assert.deepEqual(idees[cle], [], `Idées : ${cle} vide`);
    assert.deepEqual(idees, { ...createEmptyTripData(), tripTitle: idees.tripTitle });
});

test('copie-fictive.json passe la validation d’import ; copie-invalide.json est refusée', () => {
    assert.equal(validerCopie(copieFictive), true);
    assert.equal(copieFictive.data.tripTitle, 'Week-end à Annecy (fictif)');
    assert.equal(validerCopie(copieInvalide), false);
    assert.doesNotMatch(JSON.stringify(copieFictive), /@/, 'aucune adresse e-mail dans la copie');
});
