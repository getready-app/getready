// Données de départ du mode « données fictives » (décision docs/decisions/0002-donnees-fictives.md).
//
// TOUT est inventé :
// - prénoms : seulement Léa, Yanis, Sami, Jules et Nora ;
// - adresses : domaine exemple.test, réservé aux essais (il n'existe pas sur Internet) ;
// - identifiants de compte (uid) : « fictif-… » ;
// - chaque titre de séjour contient « (fictif) » ;
// - références de réservation « FICTIF-… », vols de la compagnie inventée « ZZ ».
// Rien ne vient d'un vrai voyage.
//
// Les dates sont calculées à partir du jour J où la base est créée : le séjour à Montréal est donc toujours
// « en cours », la Bretagne toujours « à venir », et le séjour d'idées n'a pas de dates.
//
// Les chemins des documents sont exactement ceux que lit et écrit js/firebase-sync.js :
// - userTrips/{uid}                          séjour historique (« legacy ») d'un compte ;
// - userTrips/{uid}/trips/{tripId}           autres séjours du compte ;
// - …/members/{uid}                          personnes qui ont accès à un séjour ;
// - tripInvites/{jeton}                      liens d'invitation.

// Version du format de la base enregistrée dans le navigateur : si elle change, la base est recréée.
export const VERSION_BASE = 1;

export const PRENOMS_AUTORISES = Object.freeze(['Léa', 'Yanis', 'Sami', 'Jules', 'Nora']);

export const DOMAINE_FICTIF = 'exemple.test';

// Mot de passe commun à tous les comptes fictifs (valeur de test, pas un secret).
// Il n'est écrit qu'ici et dans le mode d'emploi LISEZMOI.md.
export const MOT_DE_PASSE_FICTIF = 'voyage-fictif-26';

// Comptes de départ, sans mot de passe (pour l'affichage et les tests).
export const COMPTES_FICTIFS = Object.freeze([
    Object.freeze({ uid: 'fictif-lea', email: 'lea@exemple.test', prenom: 'Léa' }),
    Object.freeze({ uid: 'fictif-yanis', email: 'yanis@exemple.test', prenom: 'Yanis' }),
    Object.freeze({ uid: 'fictif-sami', email: 'sami@exemple.test', prenom: 'Sami' }),
    Object.freeze({ uid: 'fictif-jules', email: 'jules@exemple.test', prenom: 'Jules' })
]);

// Adresses qui provoquent une erreur de connexion, pour voir chaque message de l'écran de connexion.
export const ADRESSES_ERREURS = Object.freeze({
    'reseau@exemple.test': 'auth/network-request-failed',
    'bloque@exemple.test': 'auth/too-many-requests'
});

// Identifiants des invitations de départ (liens http://127.0.0.1:8010/?invite=…).
export const INVITATIONS_FICTIVES = Object.freeze({
    valide: 'invitation-fictive-valide',
    expiree: 'invitation-fictive-expiree',
    nora: 'invitation-fictive-nora',
    utiliseeParYanis: 'invitation-fictive-yanis',
    utiliseeParLea: 'invitation-fictive-lea'
});

// --- Petits outils de dates ---

const UN_JOUR = 24 * 60 * 60 * 1000;
// Mêmes abréviations que toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }), le format
// qu'enregistre l'appli (dateToStoredValue dans js/app.js) : « 1 janv. », « 17 déc. ».
const MOIS_COURTS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];

// Jour J + n, à midi (heure locale) : midi évite les surprises des changements d'heure.
function jourDecale(jour, n) {
    return new Date(jour.getFullYear(), jour.getMonth(), jour.getDate() + n, 12, 0, 0);
}

// « 2027-01-16 » : format de tripStart et tripEnd.
function dateIso(date) {
    const mois = String(date.getMonth() + 1).padStart(2, '0');
    const jourDuMois = String(date.getDate()).padStart(2, '0');
    return `${date.getFullYear()}-${mois}-${jourDuMois}`;
}

// « 16 janv. » : format des étapes, activités, vols, trajets et billets.
function dateCourte(date) {
    return `${date.getDate()} ${MOIS_COURTS[date.getMonth()]}`;
}

// Liste des jours d'une étape, du jour J + debut au jour J + fin (compris).
function joursEntre(jour, debut, fin) {
    const jours = [];
    for (let n = debut; n <= fin; n += 1) jours.push(dateCourte(jourDecale(jour, n)));
    return jours;
}

// Une date Firestore (Timestamp) écrite sous une forme JSON reconnaissable. Le faux SDK la retransforme en
// vrai objet Timestamp (avec toDate() et toMillis()) quand l'appli lit le document.
export function horodatage(date) {
    const millisecondes = date.getTime();
    const seconds = Math.floor(millisecondes / 1000);
    return { __type: 'Timestamp', seconds, nanoseconds: (millisecondes - seconds * 1000) * 1000000 };
}

// Séjour vide : mêmes champs, dans le même ordre, que createEmptyTripData() de js/app.js.
function sejourVide(titre) {
    return {
        tripTitle: titre,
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

// Lien Google Maps vers un lieu (recherche par nom) : aucune donnée personnelle.
function carte(lieu) {
    return `https://maps.google.com/?q=${encodeURIComponent(lieu).replace(/%20/g, '+')}`;
}

// --- Séjour A : « Road trip en Bretagne (fictif) », à venir (J+30 à J+36), partagé avec Yanis ---
function sejourBretagne(jour) {
    const c = n => dateCourte(jourDecale(jour, n));
    return {
        ...sejourVide('Road trip en Bretagne (fictif)'),
        tripStart: dateIso(jourDecale(jour, 30)),
        tripEnd: dateIso(jourDecale(jour, 36)),
        tripType: 'Road trip',
        tripGroup: 'Amis',
        budgetPeople: ['Léa', 'Yanis'],
        programme: [
            {
                id: 3101, ville: 'Saint-Malo', hotel: 'Intra-muros · chambre d’hôtes fictive', dateStart: c(30), dateEnd: c(32),
                maps: carte('Saint-Malo'), jours: joursEntre(jour, 30, 32),
                activites: [
                    { id: 31011, date: c(30), heure: '17:30', texte: 'Tour des remparts au coucher du soleil', lien: carte('Remparts de Saint-Malo') },
                    { id: 31012, date: c(31), heure: '10:00', texte: 'Marée basse : marcher jusqu’au Grand Bé (horaire des marées à vérifier)', lien: carte('Grand Bé Saint-Malo') },
                    { id: 31013, date: c(32), heure: '09:30', texte: 'Route vers Cancale et ses parcs à huîtres', lien: carte('Port de Cancale') }
                ]
            },
            {
                id: 3102, ville: 'Quimper', hotel: 'Centre historique · hôtel fictif', dateStart: c(33), dateEnd: c(34),
                maps: carte('Quimper'), jours: joursEntre(jour, 33, 34),
                activites: [
                    { id: 31021, date: c(33), heure: '11:00', texte: 'Cathédrale Saint-Corentin et vieille ville', lien: carte('Cathédrale Saint-Corentin Quimper') },
                    { id: 31022, date: c(34), heure: '10:00', texte: 'Excursion à la pointe du Raz', lien: carte('Pointe du Raz') }
                ]
            },
            {
                id: 3103, ville: 'Rennes', hotel: 'Près de la gare · hébergement à choisir', dateStart: c(35), dateEnd: c(36),
                maps: carte('Rennes'), jours: joursEntre(jour, 35, 36),
                activites: [
                    { id: 31031, date: c(35), heure: '18:00', texte: 'Balade place des Lices et rue Saint-Michel', lien: carte('Place des Lices Rennes') },
                    { id: 31032, date: c(36), heure: '11:00', texte: 'Rendre la voiture de location avant le train du retour', lien: '' }
                ]
            }
        ],
        checklist: [
            { id: 1, categorie: 'ADMINISTRATIF', texte: 'Permis de conduire de Léa et de Yanis', checked: true },
            { id: 2, categorie: 'ADMINISTRATIF', texte: 'Confirmation de la voiture de location (fictive)', checked: false },
            { id: 3, categorie: 'ADMINISTRATIF', texte: 'Vérifier l’assurance de la location', checked: false },
            { id: 4, categorie: 'VÊTEMENTS', texte: 'Coupe-vent imperméable', checked: true },
            { id: 5, categorie: 'VÊTEMENTS', texte: 'Chaussures pour marcher sur les rochers', checked: false },
            { id: 6, categorie: 'VÊTEMENTS', texte: 'Pull chaud pour les soirées', checked: false },
            { id: 7, categorie: 'ÉLECTRONIQUE', texte: 'Chargeur de voiture USB', checked: true },
            { id: 8, categorie: 'ÉLECTRONIQUE', texte: 'Batterie externe', checked: false }
        ],
        checklistsJour: {
            3101: [{ id: 1, texte: 'Regarder l’horaire des marées la veille', checked: false }]
        },
        // Léa a avancé 2 dépenses, Yanis 1 : « Avances payées » et les remboursements apparaissent.
        budget: [
            { id: 31801, nom: 'Train Paris → Saint-Malo (fictif)', amount: 96, currency: 'EUR', eur: 96, categorie: 'Transport', payeurs: ['Léa'], beneficiaires: ['Léa', 'Yanis'], parts: { Léa: 1, Yanis: 1 }, methode: 'Carte bleue', paid: true },
            { id: 31802, nom: 'Location de voiture · 5 jours', amount: 210, currency: 'EUR', eur: 210, categorie: 'Transport', payeurs: ['Léa'], beneficiaires: ['Léa', 'Yanis'], parts: { Léa: 1, Yanis: 1 }, methode: 'Carte bleue', paid: true },
            { id: 31803, nom: 'Chambre d’hôtes à Saint-Malo · 2 nuits', amount: 180, currency: 'EUR', eur: 180, categorie: 'Hébergement', payeurs: ['Yanis'], beneficiaires: ['Léa', 'Yanis'], parts: { Léa: 1, Yanis: 1 }, methode: 'Carte bleue', paid: true },
            // Dépense en devise étrangère (livres sterling), convertie avec un taux inventé.
            { id: 31804, nom: 'Traversée vers Jersey · estimation', amount: 45, currency: 'GBP', eur: 52.65, categorie: 'Activités & Billets', payeurs: [], methode: '', paid: false },
            { id: 31805, nom: 'Crêperies et marchés · estimation', amount: 150, currency: 'EUR', eur: 150, categorie: 'Nourriture', payeurs: [], methode: '', paid: false },
            { id: 31806, nom: 'Carburant · estimation', amount: 80, currency: 'EUR', eur: 80, categorie: 'Transport', payeurs: [], methode: '', paid: false }
        ],
        infos: [
            { id: 31951, titre: 'Bretagne · repères (fictif)', desc: 'Séjour inventé pour essayer GetReady. Les horaires et les prix sont des exemples.', sources: [{ label: 'Exemple de lien (site réservé aux essais)', url: 'https://www.example.org/bretagne' }] },
            { id: 31952, titre: 'Numéros utiles', desc: 'Urgences : 112\nSamu : 15\nPompiers : 18' },
            { id: 31953, titre: 'Marées', desc: 'À Saint-Malo, la mer monte vite : vérifier l’horaire avant d’aller au Grand Bé.' },
            { id: 31954, titre: 'Voyageurs', desc: 'Léa et Yanis sont des voyageurs fictifs. Rien n’est réservé pour de vrai.' }
        ],
        transports: [
            { id: 31701, type: 'Train', train: 'Train fictif Paris → Saint-Malo', date: c(30), depStation: 'Paris Montparnasse', depTime: '08:05', depPlatform: 'À vérifier', arrStation: 'Saint-Malo', arrTime: '10:50', arrPlatform: '—', seat: 'Voiture 12', notes: 'Trajet inventé pour les essais.' },
            { id: 31702, type: 'Voiture', train: 'Location FICTIF-LOC-002', date: c(30), depStation: 'Agence de la gare de Saint-Malo', depTime: '11:30', depPlatform: '', arrStation: 'Gare de Rennes', arrTime: '', arrPlatform: '', seat: '', notes: 'Restitution le dernier jour, avant le train du retour.' }
        ],
        billets: [
            { id: 31901, nom: 'Chambre d’hôtes à Saint-Malo', lieu: 'Saint-Malo', date: c(30), heure: '16:00', statut: 'confirme', reference: 'FICTIF-BZH-001', lien: '', notes: 'Réservation inventée : aucune chambre n’est retenue.' },
            { id: 31902, nom: 'Traversée vers Jersey', lieu: 'Gare maritime de Saint-Malo', date: c(31), heure: '08:00', statut: 'a-reserver', reference: '', lien: '', notes: 'Pièce d’identité obligatoire. Horaires à vérifier.' },
            { id: 31903, nom: 'Visite guidée de Quimper', lieu: 'Quimper', date: c(33), heure: '14:30', statut: 'annule', reference: 'FICTIF-BZH-003', lien: '', notes: 'Exemple de réservation annulée.' }
        ]
    };
}

// --- Séjour B : « Hiver à Montréal (fictif) », en cours (J-2 à J+5), avec deux vols ZZ et des dépenses en CAD ---
function sejourMontreal(jour) {
    const c = n => dateCourte(jourDecale(jour, n));
    // Champs d'un vol, dans l'ordre de saveVol() (js/app.js).
    const vol = (champs) => ({
        type: '', compagnie: 'Compagnie fictive (ZZ)', date: '',
        dep: '', depCity: '', depAirportName: '', depTerminal: '', depGate: '', depCheckInDesk: '', depTime: '', num1: '',
        layoverCode: '', layoverDuration: '', layoverArrTime: '', layoverDepTime: '',
        arr: '', arrCity: '', arrAirportName: '', arrTerminal: '', arrGate: '', arrBaggageBelt: '', arrTime: '', num2: '',
        aircraft: '', aircraftRegistration: '', flightStatus: '', flightLastUpdated: '', flightQuality: '',
        seats: '', pnr: '', ticketLink: '',
        ...champs
    });
    return {
        ...sejourVide('Hiver à Montréal (fictif)'),
        tripStart: dateIso(jourDecale(jour, -2)),
        tripEnd: dateIso(jourDecale(jour, 5)),
        tripType: 'Vacances',
        tripGroup: 'Amis',
        budgetPeople: ['Léa', 'Nora'],
        vols: [
            vol({ type: 'Aller', date: c(-2), dep: 'CDG', depCity: 'Paris', depAirportName: 'Paris-Charles-de-Gaulle', depTerminal: '2', depTime: '10:15', num1: 'ZZ1234', arr: 'YUL', arrCity: 'Montréal', arrAirportName: 'Montréal-Trudeau', arrTime: '12:05', aircraft: 'Avion fictif', seats: '24A, 24B', pnr: 'FICTIF-ZZ1' }),
            vol({ type: 'Retour', date: c(5), dep: 'YUL', depCity: 'Montréal', depAirportName: 'Montréal-Trudeau', depTime: '18:40', num1: 'ZZ1235', arr: 'CDG', arrCity: 'Paris', arrAirportName: 'Paris-Charles-de-Gaulle', arrTerminal: '2', arrTime: '07:30', aircraft: 'Avion fictif', seats: '31C, 31D', pnr: 'FICTIF-ZZ1' })
        ],
        programme: [
            {
                // position : lieux publics, pour la carte du séjour. Le belvédère n'en a pas : il reste « à placer ».
                // Coordonnées dans le lien : la météo du jour et la carte marchent sans connaître le nom de la ville.
                id: 3201, ville: 'Montréal', hotel: 'Plateau-Mont-Royal · appartement fictif', dateStart: c(-2), dateEnd: c(5),
                maps: 'https://maps.google.com/?q=45.5017,-73.5673', jours: joursEntre(jour, -2, 5),
                activites: [
                    { id: 32011, date: c(-2), heure: '14:00', texte: 'Arrivée à Montréal-Trudeau · navette 747 vers le centre', lien: carte('Aéroport Montréal-Trudeau'), position: '45.45770,-73.74970' },
                    { id: 32012, date: c(-1), heure: '10:00', texte: 'Vieux-Montréal et basilique Notre-Dame', lien: carte('Basilique Notre-Dame de Montréal'), position: '45.50460,-73.55610' },
                    { id: 32013, date: c(0), heure: '09:30', texte: 'Patin à glace au Vieux-Port', lien: carte('Patinoire du Vieux-Port de Montréal'), position: '45.50860,-73.55030' },
                    { id: 32014, date: c(0), heure: '14:00', texte: 'Montée au belvédère du mont Royal (prévoir des crampons)', lien: carte('Belvédère Kondiaronk') },
                    { id: 32015, date: c(1), heure: '11:00', texte: 'Marché Jean-Talon', lien: carte('Marché Jean-Talon'), position: '45.53630,-73.61460' },
                    { id: 32016, date: c(3), heure: '19:00', texte: 'Match de hockey (billet fictif)', lien: '' },
                    { id: 32017, date: c(5), heure: '15:00', texte: 'Départ vers l’aéroport', lien: '' }
                ]
            }
        ],
        checklist: [
            { id: 1, categorie: 'VÊTEMENTS', texte: 'Manteau d’hiver, bonnet et gants', checked: true },
            { id: 2, categorie: 'VÊTEMENTS', texte: 'Crampons pour chaussures', checked: false },
            { id: 3, categorie: 'ADMINISTRATIF', texte: 'Formalités d’entrée au Canada · à vérifier', checked: true },
            { id: 4, categorie: 'ÉLECTRONIQUE', texte: 'Adaptateur de prise type A', checked: false },
            { id: 5, categorie: 'AUTRE', texte: 'Quelques dollars canadiens en espèces', checked: false }
        ],
        checklistsJour: {
            3201: [{ id: 1, texte: 'Recharger la carte de transport', checked: false }]
        },
        // 3 dépenses en dollars canadiens (CAD), converties avec un taux inventé : convertisseur et taux visibles.
        budget: [
            { id: 32801, nom: 'Vols ZZ1234 et ZZ1235 (fictifs)', amount: 780, currency: 'EUR', eur: 780, categorie: 'Transport', payeurs: ['Léa'], beneficiaires: ['Léa', 'Nora'], parts: { Léa: 1, Nora: 1 }, methode: 'Carte bleue', paid: true },
            { id: 32802, nom: 'Appartement au Plateau · 7 nuits', amount: 910, currency: 'CAD', eur: 609.7, categorie: 'Hébergement', payeurs: ['Nora'], beneficiaires: ['Léa', 'Nora'], parts: { Léa: 1, Nora: 1 }, methode: 'Carte bleue', paid: true },
            { id: 32803, nom: 'Carte de transport hebdomadaire', amount: 32, currency: 'CAD', eur: 21.44, categorie: 'Transport', payeurs: ['Léa'], methode: 'Espèces', paid: true },
            { id: 32804, nom: 'Billet de hockey (fictif)', amount: 95, currency: 'CAD', eur: 63.65, categorie: 'Activités & Billets', payeurs: [], methode: '', paid: false },
            { id: 32805, nom: 'Repas et cafés · estimation', amount: 150, currency: 'EUR', eur: 150, categorie: 'Nourriture', payeurs: [], methode: '', paid: false }
        ],
        infos: [
            { id: 32951, titre: 'Montréal en hiver (fictif)', desc: 'Séjour inventé pour essayer GetReady. Il fait souvent -10 °C : prévoir plusieurs couches.' },
            { id: 32952, titre: 'Numéros utiles', desc: 'Urgences au Canada : 911' }
        ],
        transports: [
            { id: 32701, type: 'Bus', train: 'Navette 747 aéroport → centre-ville', date: c(-2), depStation: 'Aéroport Montréal-Trudeau', depTime: '13:00', depPlatform: '', arrStation: 'Station Berri-UQAM', arrTime: '13:45', arrPlatform: '', seat: '', notes: 'Trajet inventé pour les essais.' }
        ],
        billets: [
            // Ce soir, avec un numéro de téléphone inventé (plage 555-01xx, jamais attribuée) : mode « Aujourd'hui ».
            { id: 32903, nom: 'Dîner sur le Plateau', lieu: 'Avenue du Mont-Royal, Montréal', date: c(0), heure: '19:30', statut: 'confirme', reference: 'FICTIF-MTL-003', lien: '', notes: 'Table inventée pour deux. Téléphone : +1 514 555 0142.' },
            { id: 32901, nom: 'Match de hockey', lieu: 'Centre-ville de Montréal', date: c(3), heure: '19:00', statut: 'confirme', reference: 'FICTIF-MTL-001', lien: '', notes: 'Billet inventé pour les essais.' },
            { id: 32902, nom: 'Musée des beaux-arts', lieu: 'Rue Sherbrooke', date: c(2), heure: '10:00', statut: 'a-reserver', reference: '', lien: '', notes: '' }
        ]
    };
}

// --- Séjour C : « Idées pour l’été (fictif) », sans dates et vide (guide « Pour bien démarrer », états vides) ---
function sejourIdees() {
    return sejourVide('Idées pour l’été (fictif)');
}

// --- Séjour D : « Anniversaire à Marseille (fictif) », séjour de Yanis partagé avec Léa (J+90 à J+92) ---
function sejourMarseille(jour) {
    const c = n => dateCourte(jourDecale(jour, n));
    return {
        ...sejourVide('Anniversaire à Marseille (fictif)'),
        tripStart: dateIso(jourDecale(jour, 90)),
        tripEnd: dateIso(jourDecale(jour, 92)),
        tripType: 'Week-end',
        tripGroup: 'Amis',
        budgetPeople: ['Yanis', 'Léa', 'Jules'],
        programme: [
            {
                id: 3401, ville: 'Marseille', hotel: 'Vieux-Port · hôtel fictif', dateStart: c(90), dateEnd: c(92),
                maps: carte('Vieux-Port Marseille'), jours: joursEntre(jour, 90, 92),
                activites: [
                    { id: 34011, date: c(90), heure: '17:00', texte: 'Montée à Notre-Dame-de-la-Garde', lien: carte('Notre-Dame-de-la-Garde') },
                    { id: 34012, date: c(91), heure: '09:00', texte: 'Randonnée dans la calanque de Sormiou (accès à vérifier)', lien: carte('Calanque de Sormiou') },
                    { id: 34013, date: c(91), heure: '20:30', texte: 'Dîner d’anniversaire · restaurant à choisir', lien: '' }
                ]
            }
        ],
        checklist: [
            { id: 1, categorie: 'AUTRE', texte: 'Cadeau commun pour l’anniversaire', checked: false },
            { id: 2, categorie: 'VÊTEMENTS', texte: 'Chaussures de randonnée', checked: false },
            { id: 3, categorie: 'ADMINISTRATIF', texte: 'Billets de train aller-retour', checked: true }
        ],
        budget: [
            { id: 34801, nom: 'Train aller-retour · 3 personnes', amount: 270, currency: 'EUR', eur: 270, categorie: 'Transport', payeurs: ['Yanis'], beneficiaires: ['Yanis', 'Léa', 'Jules'], parts: { Yanis: 1, Léa: 1, Jules: 1 }, methode: 'Carte bleue', paid: true },
            { id: 34802, nom: 'Hôtel · 2 nuits · estimation', amount: 320, currency: 'EUR', eur: 320, categorie: 'Hébergement', payeurs: [], methode: '', paid: false },
            { id: 34803, nom: 'Dîner d’anniversaire · estimation', amount: 180, currency: 'EUR', eur: 180, categorie: 'Nourriture', payeurs: [], methode: '', paid: false }
        ],
        infos: [
            { id: 34951, titre: 'Anniversaire (fictif)', desc: 'Séjour de Yanis, partagé avec Léa. Tout est inventé pour les essais.' }
        ],
        transports: [
            { id: 34701, type: 'Train', train: 'Train fictif Paris → Marseille', date: c(90), depStation: 'Paris Gare de Lyon', depTime: '09:07', depPlatform: '', arrStation: 'Marseille Saint-Charles', arrTime: '12:20', arrPlatform: '', seat: '', notes: '' }
        ],
        billets: [
            { id: 34901, nom: 'Bateau pour les calanques', lieu: 'Vieux-Port', date: c(91), heure: '14:00', statut: 'a-reserver', reference: '', lien: '', notes: 'Selon la météo.' }
        ]
    };
}

// Document d'un séjour, avec les mêmes champs que ceux écrits par js/firebase-sync.js (setDoc et writeBatch).
function documentSejour(ownerUid, tripId, data, creeLe, modifieLe) {
    const document = { ownerUid, tripId, tripTitle: data.tripTitle, data, updatedAt: horodatage(modifieLe) };
    // Les séjours de la sous-collection trips/ ont aussi createdAt (createPersonalTrip).
    if (tripId !== 'legacy') document.createdAt = horodatage(creeLe);
    return document;
}

// Fiche d'une personne qui a accès à un séjour (mêmes champs que redeemPendingInvite et createPersonalTrip).
function ficheMembre(uid, ownerUid, tripId, role, email, rejointLe, inviteId = '') {
    const fiche = { uid, ownerUid, tripId, role, email, joinedAt: horodatage(rejointLe) };
    if (inviteId) fiche.inviteId = inviteId;
    return fiche;
}

// Invitation (mêmes champs que createInvite).
function invitation(ownerUid, tripId, createdBy, inviteeEmail, tripTitle, creeeLe, expireLe) {
    return { ownerUid, tripId, createdBy, inviteeEmail, tripTitle, createdAt: horodatage(creeeLe), expiresAt: horodatage(expireLe) };
}

// Crée la base fictive complète, prête à être enregistrée (objet JSON simple).
// jour : le jour J à partir duquel toutes les dates sont calculées.
export function creerBaseFictive(jour = new Date()) {
    const J = new Date(jour.getTime());
    const avant = nombreDeJours => new Date(J.getTime() - nombreDeJours * UN_JOUR);
    const apres = nombreDeJours => new Date(J.getTime() + nombreDeJours * UN_JOUR);

    const bretagne = sejourBretagne(J);
    const montreal = sejourMontreal(J);
    const idees = sejourIdees();
    const marseille = sejourMarseille(J);

    const comptes = {};
    for (const compte of COMPTES_FICTIFS) {
        // displayName vaut null, comme pour un vrai compte créé avec une adresse e-mail.
        comptes[compte.uid] = { email: compte.email, motDePasse: MOT_DE_PASSE_FICTIF, displayName: null };
    }

    const documents = {
        // A. Séjour historique de Léa, partagé avec Yanis.
        'userTrips/fictif-lea': documentSejour('fictif-lea', 'legacy', bretagne, avant(60), avant(3)),
        'userTrips/fictif-lea/members/fictif-lea': ficheMembre('fictif-lea', 'fictif-lea', 'legacy', 'owner', 'lea@exemple.test', avant(60)),
        'userTrips/fictif-lea/members/fictif-yanis': ficheMembre('fictif-yanis', 'fictif-lea', 'legacy', 'editor', 'yanis@exemple.test', avant(20), INVITATIONS_FICTIVES.utiliseeParYanis),

        // B. Séjour en cours de Léa.
        'userTrips/fictif-lea/trips/fictif-montreal': documentSejour('fictif-lea', 'fictif-montreal', montreal, avant(40), avant(1)),
        'userTrips/fictif-lea/trips/fictif-montreal/members/fictif-lea': ficheMembre('fictif-lea', 'fictif-lea', 'fictif-montreal', 'owner', 'lea@exemple.test', avant(40)),

        // C. Séjour vide, sans dates.
        'userTrips/fictif-lea/trips/fictif-idees': documentSejour('fictif-lea', 'fictif-idees', idees, avant(5), avant(5)),
        'userTrips/fictif-lea/trips/fictif-idees/members/fictif-lea': ficheMembre('fictif-lea', 'fictif-lea', 'fictif-idees', 'owner', 'lea@exemple.test', avant(5)),

        // D. Séjour de Yanis, partagé avec Léa (pour Léa : séjour partagé, pas de panneau Partager).
        'userTrips/fictif-yanis/trips/fictif-marseille': documentSejour('fictif-yanis', 'fictif-marseille', marseille, avant(15), avant(2)),
        'userTrips/fictif-yanis/trips/fictif-marseille/members/fictif-yanis': ficheMembre('fictif-yanis', 'fictif-yanis', 'fictif-marseille', 'owner', 'yanis@exemple.test', avant(15)),
        'userTrips/fictif-yanis/trips/fictif-marseille/members/fictif-lea': ficheMembre('fictif-lea', 'fictif-yanis', 'fictif-marseille', 'editor', 'lea@exemple.test', avant(10), INVITATIONS_FICTIVES.utiliseeParLea),

        // E. Jules est membre d'un séjour dont le document n'existe pas (volontairement absent) :
        // l'appli affiche « Le séjour partagé est introuvable ».
        'userTrips/fictif-yanis/trips/fictif-supprime/members/fictif-jules': ficheMembre('fictif-jules', 'fictif-yanis', 'fictif-supprime', 'editor', 'jules@exemple.test', avant(30)),

        // Invitations.
        // Valide : Léa invite Sami sur le séjour A.
        [`tripInvites/${INVITATIONS_FICTIVES.valide}`]: invitation('fictif-lea', 'legacy', 'fictif-lea', 'sami@exemple.test', bretagne.tripTitle, avant(1), apres(7)),
        // Expirée hier : Léa avait invité Sami sur le séjour B.
        [`tripInvites/${INVITATIONS_FICTIVES.expiree}`]: invitation('fictif-lea', 'fictif-montreal', 'fictif-lea', 'sami@exemple.test', montreal.tripTitle, avant(8), avant(1)),
        // Pour Nora, qui n'a pas encore de compte : ouverte avec un autre compte, l'appli demande la bonne adresse.
        [`tripInvites/${INVITATIONS_FICTIVES.nora}`]: invitation('fictif-lea', 'legacy', 'fictif-lea', 'nora@exemple.test', bretagne.tripTitle, avant(1), apres(7)),
        // Déjà utilisées : « Retirer » une personne invalide aussi le lien qu'elle a utilisé.
        [`tripInvites/${INVITATIONS_FICTIVES.utiliseeParYanis}`]: invitation('fictif-lea', 'legacy', 'fictif-lea', 'yanis@exemple.test', bretagne.tripTitle, avant(21), avant(14)),
        [`tripInvites/${INVITATIONS_FICTIVES.utiliseeParLea}`]: invitation('fictif-yanis', 'fictif-marseille', 'fictif-yanis', 'lea@exemple.test', marseille.tripTitle, avant(11), avant(4))
    };

    return {
        version: VERSION_BASE,
        creeLe: J.toISOString(),
        comptes,
        documents
    };
}
